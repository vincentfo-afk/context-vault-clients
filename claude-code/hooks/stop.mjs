import { closeSync, fstatSync, openSync, readFileSync, readSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const CHANGES_WORTH_RECORDING = 3;
export const REASON =
  "Context Vault: this session changed files since the state was last recorded. " +
  "If a piece of work is finished, call state_propose with where things stand, what changed and what is next, in plain everyday words, then stop. " +
  "If it is not finished, stop now without recording.";

const CHANGING = new Set(["Edit", "Write", "NotebookEdit"]);
const TAIL_BYTES = 8 * 1024 * 1024;

function toolNames(line) {
  let entry;
  try {
    entry = JSON.parse(line);
  } catch {
    return [];
  }
  const content = entry?.message?.content;
  if (entry?.type !== "assistant" || !Array.isArray(content)) return [];
  return content.filter((part) => part?.type === "tool_use").map((part) => String(part.name));
}

// Reminds once per stretch of work: only with an initiative chosen, and not again until a new state is recorded.
export function shouldRemind(transcript) {
  let chosen = false;
  let reminded = false;
  let changes = 0;
  for (const line of transcript.split("\n")) {
    if (line.includes("Context Vault: this session changed files since")) reminded = true;
    for (const name of toolNames(line)) {
      if (/__initiatives_(select|create)$/.test(name)) chosen = true;
      else if (/__state_propose$/.test(name)) {
        changes = 0;
        reminded = false;
      } else if (CHANGING.has(name)) changes += 1;
    }
  }
  return chosen && !reminded && changes >= CHANGES_WORTH_RECORDING;
}

export function decide(input, read) {
  if (input?.stop_hook_active || typeof input?.transcript_path !== "string") return undefined;
  return shouldRemind(read(input.transcript_path)) ? { decision: "block", reason: REASON } : undefined;
}

function readTail(path) {
  const file = openSync(path, "r");
  try {
    const { size } = fstatSync(file);
    const length = Math.min(size, TAIL_BYTES);
    const buffer = Buffer.alloc(length);
    readSync(file, buffer, 0, length, size - length);
    return buffer.toString("utf8");
  } finally {
    closeSync(file);
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const answer = decide(JSON.parse(readFileSync(0, "utf8")), readTail);
    if (answer) process.stdout.write(JSON.stringify(answer));
  } catch {
    // A reminder is never worth an error on the person's screen.
  }
}
