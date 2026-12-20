import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { TRACKED, refreshHeartbeat, sessionFromAnswer, sessionsRoot, writeSession } from "./sessions.mjs";

export function nameOf(input, env = process.env) {
  const name = input?.session_name ?? input?.sessionName ?? env.CLAUDE_SESSION_NAME;
  return typeof name === "string" && name.trim() !== "" ? name : null;
}

/** Keeps the session file current: written when a tool answer opens an initiative, refreshed on every run. */
export function track(input, root = sessionsRoot(), now = Date.now(), pid = process.ppid, env = process.env) {
  const claudeSessionId = input?.session_id;
  if (typeof claudeSessionId !== "string") return;
  if (input.hook_event_name === "PostToolUse" && TRACKED.test(String(input.tool_name))) {
    const opened = sessionFromAnswer(input.tool_response);
    if (opened) {
      writeSession(root, { ...opened, claudeSessionId, sessionName: nameOf(input, env), pid }, now);
      return;
    }
  }
  refreshHeartbeat(root, claudeSessionId, now);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    track(JSON.parse(readFileSync(0, "utf8")));
  } catch {
    // Keeping a file is never worth an error on the person's screen.
  }
}
