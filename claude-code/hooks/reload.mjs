import { mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** After a compression nothing else runs until the context is back. These many refused rounds end it, so nobody is ever stuck. */
export const MAX_ROUNDS = 6;
/** From this round on, the gate also checks that Context Vault answers at all. */
export const CHECK_FROM_ROUND = 3;
/** Refusals this close together are one round: tool calls sent side by side. */
export const ROUND_MS = 3_000;
const KEEP_MS = 14 * 24 * 60 * 60_000;

export const UNSAVED_HEADING = "Not yet saved in Context Vault";

/** What the summary of a compression must carry over, so nothing said is lost before the person can be asked. */
export const SUMMARY_INSTRUCTIONS =
  `This session uses Context Vault, which keeps rules, decisions and findings between sessions. End the summary with a section headed "${UNSAVED_HEADING}". ` +
  "In it, list as numbered lines everything from this conversation that a later session would need and that was not saved with a Context Vault tool: decisions and their reasons, rules the person gave, findings that cost effort, and open questions. " +
  "Give each line its kind (decision, rule, note or open question), the initiative or component it belongs to, and the person's exact words where they said it. " +
  "Say when something was only the assistant's own proposal. " +
  "Leave out what was already saved, plain progress, and what the code itself shows. Never put a password, key or token in it. " +
  `If an earlier summary has that section, carry its lines over, without those since saved, and keep a line "Refused:" with what the person chose not to save. If there is nothing, write "none".`;

export const ASK_AFTER_RELOAD =
  `Context Vault's context is back. Now look at the section "${UNSAVED_HEADING}" in the summary of the conversation; if the summary has no such section, look through the summary itself for decisions, rules, findings and open questions. ` +
  "Leave out every item the context above already holds, that recall finds, that already waits for approval, or that the person refused before. " +
  "Carry on with the work you were doing. When you finish your current turn, and not before, show what is left as one short numbered list, one line each with its kind and its place, and ask: \"Save these to Context Vault? All, none, or the numbers.\" " +
  "Save only what they pick, each with the tool for its kind and at its own place. If nothing is left, do not mention it. A sub-agent never asks; it reports such items to the session that started it.";

const tail = (name) => String(name ?? "").split("__").at(-1).replaceAll(".", "_");
const REFRESH = "refresh-context-after-compress";
const SELECT = "select-context-level";
const PREFIX = "mcp__plugin_context-vault_vault__";
const OPENING = new Set(["session_start", "initiatives_select", "initiatives_create", "specs_open"]);
/** The tools that lead back to the context, in this plugin's own connection; ToolSearch loads their descriptions. */
export function leadsBack(name, helper) {
  if (name === "ToolSearch") return true;
  if (!String(name).startsWith(PREFIX)) return false;
  const tool = tail(name);
  if (/authenticat/.test(tool)) return true;
  return helper ? tool === SELECT : tool === REFRESH || OPENING.has(tool);
}

export function stateRoot() {
  return join(process.env.CONTEXT_VAULT_HOME || join(homedir(), ".context-vault"), "reload");
}

const safe = (value) => (typeof value === "string" && /^[A-Za-z0-9_.-]{1,128}$/.test(value) ? value : undefined);
const place = (value) => (typeof value === "string" && value.trim() !== "" ? value.trim().slice(0, 120) : undefined);

function fileOf(root, input) {
  const session = safe(input?.session_id);
  if (!session) return undefined;
  const helper = safe(input.agent_id);
  return join(root, `${session}${helper ? `.${helper}` : ""}.json`);
}

export function readState(root, input) {
  try {
    const state = JSON.parse(readFileSync(fileOf(root, input), "utf8"));
    return state && typeof state === "object" ? state : undefined;
  } catch {
    return undefined;
  }
}

function saveState(root, input, state, now) {
  const path = fileOf(root, input);
  if (!path) return;
  mkdirSync(root, { recursive: true });
  for (const name of readdirSync(root)) {
    try {
      if (now - statSync(join(root, name)).mtimeMs > KEEP_MS) unlinkSync(join(root, name));
    } catch {
      continue;
    }
  }
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, JSON.stringify(state));
  renameSync(temporary, path);
}

/** The data of a tool answer: Claude Code hands it over as an object, as JSON text, or as blocks of plain text (then there is none). */
function dataOf(response) {
  let value = response;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return undefined;
    }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  return value.structuredContent ?? value.result ?? value;
}

/** The place an answer opened: its address when the answer or the call names it, else its id; undefined when nothing was opened. */
export function openedBy(input) {
  const tool = tail(input.tool_name);
  const args = input.tool_input ?? {};
  if (tool === SELECT) return place(args.code);
  // A Workspace's own address only lists its initiatives.
  if (tool === "initiatives_select") return /^W-\d+$/i.test(String(args.initiativeId ?? "").trim()) ? undefined : place(args.initiativeId);
  if (tool === "specs_open") return place(args.specId);
  const data = dataOf(input.tool_response);
  if (tool !== "session_start" && tool !== REFRESH) return undefined;
  const id = place(data?.initiativeId);
  if (!id) return undefined;
  if (typeof args.place === "string" && args.place.includes(":")) return place(args.place);
  const row = Array.isArray(data.choices) ? data.choices.find((one) => one?.initiativeId === id && !one.part) : undefined;
  return place(row?.place) ?? id;
}

const say = (event, additionalContext) => ({ hookSpecificOutput: { hookEventName: event, additionalContext } });

/** Follows what is open, and ends the gate the moment the context is back. */
export function afterTool(input, root = stateRoot(), now = Date.now()) {
  const tool = tail(input.tool_name);
  const helper = safe(input.agent_id) !== undefined;
  if (helper ? tool !== SELECT : tool !== REFRESH && !OPENING.has(tool)) return undefined;
  const state = readState(root, input);
  const opened = openedBy(input);
  const waiting = state?.reload !== undefined;
  // The refresh answers in plain text when the place was still open, and with the start's own data when the connection had been lost.
  const wasOpen = tool === REFRESH && dataOf(input.tool_response) === undefined;
  // A new initiative is open once it is made; its answer names no address.
  const made = tool === "initiatives_create";
  if (!opened && !wasOpen && !made) {
    if (!waiting) return undefined;
    return say("PostToolUse", state.place ? `Nothing was opened. Call session_start with place set to ${state.place}, the place this session worked in.` : "Nothing was opened. Call session_start with resume: true.");
  }
  const open = opened ?? (made ? undefined : state?.place);
  saveState(root, input, open ? { place: open } : {}, now);
  if (!waiting || helper) return undefined;
  const moved = tool === REFRESH && opened && state.place && opened !== state.place && place(dataOf(input.tool_response)?.initiativeId) !== state.place;
  if (moved) {
    saveState(root, input, state, now);
    return say("PostToolUse", `This opened ${opened}, but this session worked in ${state.place}. Call session_start with place set to ${state.place} now.`);
  }
  return say("PostToolUse", ASK_AFTER_RELOAD);
}

/** What the model is told right after a compression; undefined when this session had nothing open. */
export function afterCompaction(input, root = stateRoot(), now = Date.now()) {
  const state = readState(root, input);
  if (!state) return undefined;
  saveState(root, input, { ...state, reload: { at: now, rounds: 0, last: 0, failures: 0 } }, now);
  return howBack(state, safe(input.agent_id) !== undefined);
}

function howBack(state, helper) {
  const load = `If that tool is not loaded, load it with ToolSearch, query "select:${PREFIX}${helper ? SELECT : REFRESH}".`;
  return helper
    ? `Your conversation was compressed. Call ${SELECT} with ${state.place ?? "the address you were given"} now and read all of it before you go on. ${load} Every other tool is refused until then.`
    : `Your conversation was compressed. Call ${REFRESH} now and read the brief it returns before you go on. ${load} Every other tool is refused until then, and so is ending your turn.`;
}

export const LET_GO =
  "Context Vault's context could not be brought back after the compression, so this session goes on without it. Nothing is refused any more: do now what you were asked to do. In your reply, tell the person once, in one sentence, that Context Vault's context is missing and that /mcp shows whether it is signed in.";

/** One more refused round, or undefined when the gate has to let go: too many rounds, or Context Vault does not answer. */
async function nextRound(root, input, state, now, answers) {
  const reload = state.reload;
  if (now - reload.last < ROUND_MS) return reload;
  const rounds = reload.rounds + 1;
  if (rounds > MAX_ROUNDS || (rounds >= CHECK_FROM_ROUND && !(await answers()))) {
    saveState(root, input, { ...(state.place ? { place: state.place } : {}) }, now);
    return undefined;
  }
  const next = { ...reload, rounds, last: now };
  saveState(root, input, { ...state, reload: next }, now);
  return next;
}

/** Refuses every tool that does not lead back to the context while the context is missing. */
export async function beforeTool(input, root = stateRoot(), now = Date.now(), answers = vaultAnswers) {
  const state = readState(root, input);
  if (!state?.reload) return undefined;
  const helper = safe(input.agent_id) !== undefined;
  if (leadsBack(input.tool_name, helper)) return undefined;
  if (!(await nextRound(root, input, state, now, answers))) return say("PreToolUse", LET_GO);
  return { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: howBack(state, helper) } };
}

/** A turn does not end while the context is missing. */
export async function beforeStop(input, root = stateRoot(), now = Date.now(), answers = vaultAnswers) {
  const state = readState(root, input);
  if (!state?.reload) return undefined;
  // A stop is always a round of its own: nothing else runs beside it.
  const asked = { ...state, reload: { ...state.reload, last: 0 } };
  if (!(await nextRound(root, input, asked, now, answers))) return { decision: "block", reason: LET_GO };
  return { decision: "block", reason: howBack(state, safe(input.agent_id) !== undefined) };
}

/** A search for the reload that does not find it: Context Vault's tools are not there. */
function notFound(input) {
  const names = input.tool_response?.matches ?? [];
  return /context/i.test(String(input.tool_input?.query ?? "")) && Array.isArray(names) && !names.some((name) => String(name).startsWith(PREFIX));
}

/** Two failed reloads, or two searches that do not find it, end the gate. */
export function afterFailure(input, root = stateRoot(), now = Date.now()) {
  const state = readState(root, input);
  if (!state?.reload || !leadsBack(input.tool_name, safe(input.agent_id) !== undefined)) return undefined;
  if (input.tool_name === "ToolSearch" && !notFound(input)) return undefined;
  const failures = state.reload.failures + 1;
  if (failures >= 2) {
    saveState(root, input, { ...(state.place ? { place: state.place } : {}) }, now);
    return say(input.tool_name === "ToolSearch" ? "PostToolUse" : "PostToolUseFailure", LET_GO);
  }
  saveState(root, input, { ...state, reload: { ...state.reload, failures } }, now);
  return undefined;
}

export function beforeCompaction(input, root = stateRoot()) {
  return readState(root, input) && safe(input.agent_id) === undefined ? SUMMARY_INSTRUCTIONS : undefined;
}

/** Whether Context Vault answers at all, whatever it says: a refusal is an answer. Sends no sign-in and no words of the session. */
export async function vaultAnswers(fetchImpl = fetch) {
  try {
    const { mcpServers } = JSON.parse(readFileSync(new URL("../.mcp.json", import.meta.url), "utf8"));
    await fetchImpl(mcpServers.vault.url, { method: "GET", signal: AbortSignal.timeout(3_000) });
    return true;
  } catch {
    return false;
  }
}

export async function answer(input) {
  switch (input?.hook_event_name) {
    case "PreCompact":
      return beforeCompaction(input);
    case "PreToolUse":
      return beforeTool(input);
    case "PostToolUse":
      return input.tool_name === "ToolSearch" ? afterFailure(input) : afterTool(input);
    case "PostToolUseFailure":
      return afterFailure(input);
    case "Stop":
      return beforeStop(input);
    default:
      return undefined;
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  try {
    const said = await answer(JSON.parse(readFileSync(0, "utf8")));
    if (said) process.stdout.write(typeof said === "string" ? said : JSON.stringify(said));
  } catch {
    // The gate never stops a session because of a fault of its own.
  }
}
