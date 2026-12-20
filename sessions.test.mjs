import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { STALE_MS, liveEntries, localMaster, refreshHeartbeat, sessionFromAnswer, writeSession } from "./claude-code/hooks/sessions.mjs";
import { track } from "./claude-code/hooks/track.mjs";
import { INSTRUCTIONS, askLast } from "./claude-code/hooks/start.mjs";

const root = () => mkdtempSync(join(tmpdir(), "cv-sessions-"));
const alive = () => true;
const master = (over = {}) => ({ cvSessionId: "cv-m", claudeSessionId: "cc-m", sessionName: "Platform", role: "master", initiativeId: "I-9", pid: 100, ...over });
const path = (dir, initiativeId, key) => join(dir, initiativeId, `${key}.json`);

test("a session file holds only ids, role, name, process and time", () => {
  const dir = root();
  writeSession(dir, { ...master(), partId: "I-9.1", secret: "x", text: "y" }, 1000);
  const entry = JSON.parse(readFileSync(path(dir, "I-9", "cv-m"), "utf8"));
  assert.deepEqual(Object.keys(entry).sort(), ["claudeSessionId", "cvSessionId", "heartbeatAt", "initiativeId", "partId", "pid", "role", "sessionName"]);
  assert.equal(entry.heartbeatAt, 1000);
  assert.equal(entry.role, "master");
  assert.equal(writeSession(dir, master({ initiativeId: "../x" }), 1), undefined);
  assert.equal(writeSession(dir, master({ sessionName: "  " }), 1).sessionName, null);
});

test("the heartbeat is refreshed for the session's own files only", () => {
  const dir = root();
  writeSession(dir, master(), 1000);
  writeSession(dir, master({ cvSessionId: "cv-p", claudeSessionId: "cc-p", role: "part" }), 1000);
  assert.equal(refreshHeartbeat(dir, "cc-m", 5000), 1);
  assert.equal(JSON.parse(readFileSync(path(dir, "I-9", "cv-m"), "utf8")).heartbeatAt, 5000);
  assert.equal(JSON.parse(readFileSync(path(dir, "I-9", "cv-p"), "utf8")).heartbeatAt, 1000);
  assert.equal(refreshHeartbeat(dir, "unknown", 9000), 0);
});

test("a file with a stale heartbeat or a dead process is ignored and deleted", () => {
  const dir = root();
  writeSession(dir, master({ cvSessionId: "fresh" }), 1_000_000);
  writeSession(dir, master({ cvSessionId: "old" }), 1_000_000 - STALE_MS - 1);
  writeSession(dir, master({ cvSessionId: "dead", pid: 7 }), 1_000_000);
  const live = liveEntries(dir, 1_000_000, (pid) => pid !== 7);
  assert.deepEqual(live.map((entry) => entry.cvSessionId), ["fresh"]);
  assert.deepEqual(readdirSync(join(dir, "I-9")), ["fresh.json"]);
  assert.equal(existsSync(path(dir, "I-9", "old")), false);
  assert.deepEqual(liveEntries(join(dir, "missing"), 1, alive), []);
});

test("the master header needs a live master of the same initiative, never the master itself", () => {
  const dir = root();
  const now = 1_000_000;
  writeSession(dir, master(), now);
  assert.equal(localMaster(dir, { claudeSessionId: "cc-new", initiativeId: "I-9" }, now, alive), "cv-m");
  assert.equal(localMaster(dir, { claudeSessionId: "cc-m", initiativeId: "I-9" }, now, alive), undefined);
  assert.equal(localMaster(dir, { cvSessionId: "cv-m" }, now, alive), undefined);
  assert.equal(localMaster(dir, { claudeSessionId: "cc-new", initiativeId: "I-5" }, now, alive), undefined);
  assert.equal(localMaster(dir, { claudeSessionId: "cc-new" }, now + STALE_MS + 1, alive), undefined);
  assert.equal(localMaster(dir, { claudeSessionId: "cc-new" }, now, () => false), undefined);
  assert.equal(localMaster(root(), { claudeSessionId: "cc-new" }, now, alive), undefined);
});

test("a part session is never offered as a master", () => {
  const dir = root();
  writeSession(dir, master({ role: "part" }), 1000);
  assert.equal(localMaster(dir, { claudeSessionId: "cc-new" }, 1000, alive), undefined);
});

test("the tool answer names the initiative, part, session and role", () => {
  const answer = { initiativeId: "I-9", partId: "I-9.1", sessionId: "cv-1", role: "part" };
  assert.deepEqual(sessionFromAnswer({ structuredContent: answer }), { initiativeId: "I-9", cvSessionId: "cv-1", partId: "I-9.1", role: "part" });
  const shown = { content: [{ type: "text", text: JSON.stringify({ result: { initiativeId: "I-9", cvSessionId: "cv-2" } }) }] };
  assert.deepEqual(sessionFromAnswer(shown), { initiativeId: "I-9", cvSessionId: "cv-2", partId: undefined, role: "master" });
  assert.equal(sessionFromAnswer({ initiativeId: "I-9", parentSessionId: "cv-m" }).role, "part");
  assert.equal(sessionFromAnswer({ content: [{ type: "text", text: "nothing" }] }), undefined);
  assert.equal(sessionFromAnswer(undefined), undefined);
});

test("the hook writes on an opening tool answer and refreshes on every other run", () => {
  const dir = root();
  const opened = {
    hook_event_name: "PostToolUse",
    session_id: "cc-m",
    tool_name: "mcp__plugin_context-vault_vault__initiatives_select",
    tool_response: { structuredContent: { initiativeId: "I-9", sessionId: "cv-m", role: "master" } },
  };
  track(opened, dir, 1000, 4242, { CLAUDE_SESSION_NAME: "Platform" });
  const entry = JSON.parse(readFileSync(path(dir, "I-9", "cv-m"), "utf8"));
  assert.equal(entry.pid, 4242);
  assert.equal(entry.sessionName, "Platform");
  track({ hook_event_name: "UserPromptSubmit", session_id: "cc-m" }, dir, 8000, 4242, {});
  assert.equal(JSON.parse(readFileSync(path(dir, "I-9", "cv-m"), "utf8")).heartbeatAt, 8000);
  track({ hook_event_name: "PostToolUse", session_id: "cc-m", tool_name: "other__tool", tool_response: {} }, dir, 9000, 4242, {});
  assert.equal(JSON.parse(readFileSync(path(dir, "I-9", "cv-m"), "utf8")).heartbeatAt, 9000);
  track({}, dir, 1, 1, {});
});

test("the start call carries X-CV-Local-Master only when a master is given", async () => {
  const sent = [];
  const fake = async (url, init) => {
    sent.push(init.headers);
    const body = init.body ? JSON.parse(init.body) : undefined;
    const result = body?.method === "tools/call" ? { content: [{ type: "text", text: JSON.stringify({ text: "Hi" }) }] } : {};
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }), { status: 200 });
  };
  await askLast({ token: "t", url: "https://x/mcp" }, fake, 1000, "cv-m");
  assert.ok(sent.length > 0);
  assert.ok(sent.every((headers) => headers["x-cv-local-master"] === "cv-m"));
  sent.length = 0;
  await askLast({ token: "t", url: "https://x/mcp" }, fake, 1000);
  assert.ok(sent.every((headers) => !("x-cv-local-master" in headers)));
});

test("the instructions tell a helper session to message its master when a story is done or blocked", () => {
  assert.match(INSTRUCTIONS, /helper session of a master session/);
  assert.match(INSTRUCTIONS, /session messaging whenever a story is done or blocked: one line, either done or what blocks it/);
});
