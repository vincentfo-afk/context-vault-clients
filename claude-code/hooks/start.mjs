import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir, hostname } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterCompaction } from "./reload.mjs";
import { MASTER_HEADER, localMaster, sessionsRoot } from "./sessions.mjs";

export const SERVER = "plugin:context-vault:vault";
export const ASK = "Context Vault: what are you working on today?";
export const TIME_LIMIT_MS = 6_000;

export const START_OPEN = "START TEXT (show exactly):";
export const START_CLOSE = "END OF START TEXT";

export const INSTRUCTIONS =
  "Nothing is open yet in Context Vault, and nothing is loaded until the person says what to work on. Their first message decides, before you answer it: " +
  "(1) It names an initiative or a component by its address, such as W-1042:I-3 or W-1042:I-3.2, with or without a task: call session_start with place set to it. It opens; do the task, and show no menu. " +
  "(2) It names a Workspace (W-1042) or a business, with or without a task: call session_start with place set to it. It lists the initiatives; show that list, wait for the choice, open it, then do the task already typed. " +
  "(3) It is a task and names no place: call session_start with resume: true. It opens the initiative used last; say in one line which one opened, then do the task. " +
  "(4) It is neither, such as \"hi\": your reply is the start text given below between START TEXT and END OF START TEXT, reproduced exactly, word for word and line for line, as one block: every number, every line, the last line included. Write nothing before or after it, add no question of your own, and do not summarize, reword, shorten or greet differently. Then wait for them. Any list session_start returns without opening something is shown the same way. " +
  "(5) It is a bare number from the start text: do what that number stands for. " +
  "A small question that needs no history is just answered. " +
  "A place named in your standing instructions, such as CLAUDE.md, counts as named in the first message. A line there such as cvStartupFilter = Acme names the business to stay in (or personal): call session_start with filter set to it, and use the text it returns in place of the start text. " +
  "When a list was shown and they go on without choosing, call session_start with resume: true, and with place set to the business or Workspace whose list it was. " +
  "Always write and pass the full address, W-<n>:I-<n>.<n>: a bare I-3.2 can exist in several Workspaces. " +
  "Only you, the main session, call session_start. A sub-agent never does, and never switches the initiative: when you hand work to one, give it the full address, and it calls select-context-level with that. " +
  "This person uses Context Vault (CV), which keeps their rules, decisions and progress between sessions. Its tools come from the server named vault. The Context Vault rules at the top of the brief say how to work with Context Vault; follow them. " +
  "Whenever you offer choices, number them, and take a bare number as a full answer. " +
  "When you call session_start, also pass repositories (the git remote URLs of the open folders, from git remote get-url origin or every remote) and branch (from git rev-parse --abbrev-ref HEAD), so Context Vault can say when a repository has no API graph yet. " +
  "What a bare number stands for is listed with the text it came from: when it has a place, call session_start with that place; when it has only an initiativeId, with place set to that id; somethingNew, ask what it is called and call initiatives_create. " +
  "In a Development Workspace a session may work against one infrastructure, such as Azure QA or Azure Prod: the setup it runs on, with its own rules, notes and files. The start text says which one this session works against, or asks which; show it as written. To work against another, or to answer the question, call session_start or initiatives_select again with infrastructure set to its name or code, or to none. Say nothing about infrastructure when the start text does not. " +
  "Later in the conversation, when they name another initiative, open it with initiatives_select and its full address. When something opens, read its brief before anything else. " +
  "A rule is one complete instruction on one subject that a reader can act on alone; never one sentence per item, never a line that only introduces what follows. A note is a fact or a finding, a decision is what was chosen and why, a story is what is to be built. " +
  "Nothing is ever left out of the brief. When it is long, some items show as their summary: \"[D-n] <summary> (summary; read D-n in full)\". Before you act on a summarized item that matters to the work, read it in full with recall and its code (recall with code \"D-17\"). A line at the top may say the context is over the limit set for the Workspace; tell the person once, plainly, if they ask why it is long. A decision marked Deprecated has been replaced: follow the one that replaced it, never the deprecated one. When the brief says \"Owned by\" a business, that business owns the Workspace: only its administrators can delete, archive or hand it on. A rule of the person's own, of a business or of a group can say which kinds of Workspace it applies to (Development, Business, Personal): when you save one, pass appliesTo with those kinds if the person said so; leave it out for all three. Every item has a category such as Testing; to find the items of one category, call recall with category, and files.list takes category too; when you save an item, pass a category only if the person named one. A pack rule marked \"Keep a record (pack rule 3):\" has no code: pass \"pack rule 3\" as the rule to compliance.record. A pack rule may show as its summary, marked \"(summary; the whole rule is in its pack)\": read the pack with packs.get before you act on that rule's details. Initiative and part codes name their Workspace too: W-12:I-3.2, or me:I-3 for their own. A story saved with no part open belongs to the whole initiative. " +
  "To bring their stories in from Jira or Azure DevOps, read them with that tool's own connector, then save each one with stories_write and its key as externalKey (for example PROJ-123), so a second import updates the same story instead of copying it. To get stories from the design document or from a kept file, call stories_suggest_from with doc set to true or with the file's code (a code may carry its account, such as me:F-3 or W-12:F-3); what it finds waits for their approval. " +
  "Connecting to a service, and getting its connection details, happen only on the Context Vault website. Never ask them for connection details, and never repeat or keep them. If they ask, say: \"Connect on the Context Vault website; it shows your details once.\" " +
  "If you work as a helper session of a master session (the person chose that at the start, or an answer says so), message that master session with Claude Code's own session messaging whenever a story is done or blocked: one line, either done or what blocks it. " +
  "If the vault tools are missing or ask for sign-in, tell them once to type /mcp, choose plugin:context-vault:vault and sign in, then carry on without it. Everything shared with them is already there, in every account they belong to; if they want to work somewhere else, open that Workspace, and never ask them to sign in again to switch.";

/** The one business (or "personal") this folder's sessions start in, from the environment; undefined when none is set. */
export function startupFilter(env = process.env) {
  const value = (env.cvStartupFilter ?? env.CVSTARTUPFILTER ?? env.CV_STARTUP_FILTER ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, 200);
  return value === "" ? undefined : value;
}

/** A short opaque key of a working folder; the path itself never leaves the machine. */
export function folderKey(path) {
  return createHash("sha256").update(path).digest("hex").slice(0, 16);
}

/** The sign-in Claude Code keeps for this plugin, when it is still good for a few seconds more. */
export function storedSignIn(credentials, now = Date.now()) {
  const entries = Object.entries(credentials?.mcpOAuth ?? {});
  for (const [key, value] of entries) {
    if (!key.startsWith(`${SERVER}|`)) continue;
    const token = value?.accessToken;
    const url = value?.serverUrl;
    const expires = Number(value?.expiresAt ?? 0);
    if (typeof token === "string" && token !== "" && typeof url === "string" && expires > now + 20_000) {
      return { token, url };
    }
  }
  return undefined;
}

/** This computer's name for the Set up AI page: one line, at most 64 characters, empty when unknown. */
export function deviceName() {
  try {
    return hostname().replace(/[\r\n]+/g, " ").trim().slice(0, 64).trim();
  } catch {
    return "";
  }
}

function git(args) {
  try {
    return execFileSync("git", args, { encoding: "utf8", timeout: 1_500, stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

/** A git remote address without any sign-in part (user, password or token). */
export function plainAddress(address) {
  return address.replace(/^([a-z][a-z0-9+.-]*:\/\/)[^/@]*@/i, "$1");
}

/** The git remote addresses and the current branch of the working folder; empty when it is not a git folder. */
export function openFolders() {
  const names = git(["remote"]).split(/\s+/).filter((name) => name !== "");
  const repositories = [];
  for (const name of names.slice(0, 10)) {
    const address = plainAddress(git(["remote", "get-url", name]));
    if (address !== "" && !repositories.includes(address)) repositories.push(address);
  }
  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]);
  return { ...(repositories.length > 0 ? { repositories } : {}), ...(branch !== "" && branch !== "HEAD" ? { branch } : {}) };
}

function messageOf(text) {
  for (const line of text.split("\n")) {
    if (line.startsWith("data:")) return JSON.parse(line.slice(5));
  }
  return JSON.parse(text);
}

async function call(fetchImpl, url, headers, body, signal) {
  const response = await fetchImpl(url, {
    method: "POST",
    headers: { ...headers, "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw new Error(String(response.status));
  return { response, text: await response.text() };
}

/** Asks the vault what to show at the start: whose work, or the filter's list. Nothing is opened; any failure means "not known". */
export async function askLast(signIn, fetchImpl = fetch, timeLimitMs = TIME_LIMIT_MS, master = undefined, open = openFolders(), filter = startupFilter()) {
  const signal = AbortSignal.timeout(timeLimitMs);
  let session;
  const device = deviceName();
  const auth = { authorization: `Bearer ${signIn.token}`, ...(device ? { "x-cv-device": device } : {}), ...(master ? { [MASTER_HEADER]: master } : {}) };
  try {
    const opened = await call(fetchImpl, signIn.url, auth, {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "context-vault-start", version: "1" } },
    }, signal);
    session = opened.response.headers.get("mcp-session-id") ?? undefined;
    const withSession = { ...auth, ...(session ? { "mcp-session-id": session } : {}) };
    await call(fetchImpl, signIn.url, withSession, { jsonrpc: "2.0", method: "notifications/initialized" }, signal).catch(() => undefined);
    const answer = await call(fetchImpl, signIn.url, withSession, {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "session.start", arguments: { folder: folderKey(process.cwd()), ...open, ...(filter ? { filter } : {}) } },
    }, signal);
    const result = messageOf(answer.text)?.result;
    if (!result || result.isError) return undefined;
    const shown = result.content?.[0]?.text ?? "";
    let started = result.structuredContent;
    if (!started) {
      try {
        started = JSON.parse(shown.split("\n")[0]);
      } catch {
        started = { text: shown };
      }
    }
    const data = started.result ?? started;
    if (typeof data?.text !== "string" || data.text === "") return undefined;
    return {
      text: data.text,
      ...(typeof data.brief === "string" && data.brief !== "" ? { brief: data.brief } : {}),
      ...(Array.isArray(data.choices) ? { choices: data.choices } : {}),
      folder: folderKey(process.cwd()),
      ...(filter ? { filter } : {}),
    };
  } catch {
    return undefined;
  } finally {
    if (session) {
      await fetchImpl(signIn.url, { method: "DELETE", headers: { ...auth, "mcp-session-id": session }, signal: AbortSignal.timeout(1_000) }).catch(() => undefined);
    }
  }
}

export function output(started) {
  const text = started?.text;
  const brief = started?.brief;
  return {
    systemMessage: text || ASK,
    hookSpecificOutput: {
      hookEventName: "SessionStart",
      additionalContext:
        INSTRUCTIONS +
        (text ? `\n\nThe person was shown this at the start.\n${START_OPEN}\n${text}\n${START_CLOSE}` : "") +
        (started?.choices ? `\n\nWhat each number stands for: ${JSON.stringify(started.choices)}` : "") +
        (started?.folder ? `\n\nWhen you call session_start, always pass ${JSON.stringify({ folder: started.folder, ...(started.filter ? { filter: started.filter } : {}) })}, so that this folder remembers its work${started.filter ? " and stays in its business" : ""}.` : "") +
        (brief ? `\n\nThe initiative was opened for this person at the start. Its brief:\n${brief}` : ""),
    },
  };
}

export const COMPACT_INSTRUCTION =
  "Your conversation was compressed. Call refresh-context-after-compress now and read the brief it returns before you go on.";

/** After a compaction the hook tells the model to bring the brief back: the model's own connection holds the open place. With a place open, reload.mjs then refuses everything else until it is back. */
export function compactOutput(told = COMPACT_INSTRUCTION) {
  return { hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: told } };
}

function readInput() {
  try {
    return JSON.parse(readFileSync(0, "utf8"));
  } catch {
    return {};
  }
}

function readCredentials() {
  const folder = process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");
  try {
    return JSON.parse(readFileSync(join(folder, ".credentials.json"), "utf8"));
  } catch {
    return undefined;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const input = readInput();
  if (input?.source === "compact") {
    let told;
    try {
      told = afterCompaction(input);
    } catch {
      told = undefined;
    }
    process.stdout.write(JSON.stringify(compactOutput(told)));
  } else {
    const signIn = storedSignIn(readCredentials());
    let master;
    try {
      master = localMaster(sessionsRoot(), { claudeSessionId: input?.session_id });
    } catch {
      master = undefined;
    }
    const started = signIn ? await askLast(signIn, fetch, TIME_LIMIT_MS, master).catch(() => undefined) : undefined;
    process.stdout.write(JSON.stringify(output(started)));
  }
}
