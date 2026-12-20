import { mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const STALE_MS = 10 * 60_000;
export const MASTER_HEADER = "x-cv-local-master";

export function sessionsRoot() {
  return join(process.env.CONTEXT_VAULT_HOME || join(homedir(), ".context-vault"), "sessions");
}

const safe = (value) => (typeof value === "string" && /^[A-Za-z0-9_.-]{1,128}$/.test(value) ? value : undefined);
const text = (value) => (typeof value === "string" && value.trim() !== "" ? value.trim().slice(0, 200) : undefined);

export function isAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error?.code === "EPERM";
  }
}

function fileOf(root, initiativeId, key) {
  return join(root, initiativeId, `${key}.json`);
}

function listFiles(root) {
  const found = [];
  let folders = [];
  try {
    folders = readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory());
  } catch {
    return found;
  }
  for (const folder of folders) {
    let names = [];
    try {
      names = readdirSync(join(root, folder.name));
    } catch {
      continue;
    }
    for (const name of names) if (name.endsWith(".json")) found.push(join(root, folder.name, name));
  }
  return found;
}

function readEntry(path) {
  try {
    const entry = JSON.parse(readFileSync(path, "utf8"));
    return entry && typeof entry === "object" ? entry : undefined;
  } catch {
    return undefined;
  }
}

function save(path, entry) {
  mkdirSync(join(path, ".."), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, JSON.stringify(entry));
  renameSync(temporary, path);
}

/** Writes this session's file: ids, role, name, process and time only. */
export function writeSession(root, info, now = Date.now()) {
  const initiativeId = safe(info.initiativeId);
  const key = safe(info.cvSessionId) ?? (safe(info.claudeSessionId) ? `claude-${info.claudeSessionId}` : undefined);
  if (!initiativeId || !key) return undefined;
  const entry = {
    cvSessionId: safe(info.cvSessionId) ?? null,
    claudeSessionId: safe(info.claudeSessionId) ?? null,
    sessionName: text(info.sessionName) ?? null,
    role: info.role === "master" ? "master" : "part",
    initiativeId,
    ...(safe(info.partId) ? { partId: info.partId } : {}),
    pid: Number.isInteger(info.pid) ? info.pid : null,
    heartbeatAt: now,
  };
  save(fileOf(root, initiativeId, key), entry);
  return entry;
}

/** Sets a fresh heartbeat on every file this Claude Code session wrote. */
export function refreshHeartbeat(root, claudeSessionId, now = Date.now()) {
  if (!safe(claudeSessionId)) return 0;
  let refreshed = 0;
  for (const path of listFiles(root)) {
    const entry = readEntry(path);
    if (entry?.claudeSessionId !== claudeSessionId) continue;
    try {
      save(path, { ...entry, heartbeatAt: now });
      refreshed += 1;
    } catch {
      continue;
    }
  }
  return refreshed;
}

/** The files of live sessions; a file whose process is gone or whose heartbeat is stale is removed. */
export function liveEntries(root, now = Date.now(), alive = isAlive) {
  const live = [];
  for (const path of listFiles(root)) {
    const entry = readEntry(path);
    const fresh = entry && Number.isFinite(entry.heartbeatAt) && now - entry.heartbeatAt <= STALE_MS;
    if (fresh && alive(entry.pid)) {
      live.push(entry);
      continue;
    }
    try {
      unlinkSync(path);
    } catch {
      continue;
    }
  }
  return live;
}

/** The cvSessionId of the live master on this computer that this session may join, or undefined. */
export function localMaster(root, own = {}, now = Date.now(), alive = isAlive) {
  const masters = liveEntries(root, now, alive).filter(
    (entry) =>
      entry.role === "master" &&
      safe(entry.cvSessionId) &&
      (!own.claudeSessionId || entry.claudeSessionId !== own.claudeSessionId) &&
      (!own.cvSessionId || entry.cvSessionId !== own.cvSessionId) &&
      (!own.initiativeId || entry.initiativeId === own.initiativeId),
  );
  masters.sort((a, b) => b.heartbeatAt - a.heartbeatAt);
  return masters[0]?.cvSessionId;
}

function candidates(response) {
  const found = [];
  const push = (value) => {
    if (value && typeof value === "object") found.push(value);
  };
  const parts = Array.isArray(response) ? response : [response];
  for (const part of parts) {
    push(part);
    push(part?.structuredContent);
    push(part?.result);
    push(part?.structuredContent?.result);
    const blocks = Array.isArray(part?.content) ? part.content : Array.isArray(part) ? part : [];
    for (const block of blocks) {
      if (typeof block?.text !== "string") continue;
      for (const piece of [block.text, block.text.split("\n")[0]]) {
        try {
          const parsed = JSON.parse(piece);
          push(parsed);
          push(parsed?.result);
          break;
        } catch {
          continue;
        }
      }
    }
  }
  return found;
}

const first = (objects, ...keys) => {
  for (const object of objects) for (const key of keys) if (safe(object[key])) return object[key];
  return undefined;
};

/** What a tool answer says about the session: ids, part and role. Undefined when it names no initiative. */
export function sessionFromAnswer(response) {
  const objects = candidates(response);
  const initiativeId = first(objects, "initiativeId", "initiative_id");
  if (!initiativeId) return undefined;
  const role = first(objects, "role", "sessionRole");
  const parent = first(objects, "parentSessionId");
  return {
    initiativeId,
    cvSessionId: first(objects, "cvSessionId", "sessionId"),
    partId: first(objects, "partId", "part_id"),
    role: role === "master" || (!role && !parent) ? "master" : "part",
  };
}

export const TRACKED = /(?:^|__)(?:session_start|initiatives_select|initiatives_create|specs_open)$/;
