import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  ASK_AFTER_RELOAD,
  LET_GO,
  MAX_ROUNDS,
  SUMMARY_INSTRUCTIONS,
  UNSAVED_HEADING,
  afterCompaction,
  afterFailure,
  afterTool,
  beforeCompaction,
  beforeStop,
  beforeTool,
  readState,
} from "./claude-code/hooks/reload.mjs";

const VAULT = "mcp__plugin_context-vault_vault__";
const REFRESH = `${VAULT}refresh-context-after-compress`;
const folder = () => mkdtempSync(join(tmpdir(), "cv-reload-"));
const S = { session_id: "s-1" };
const HELPER = { session_id: "s-1", agent_id: "a-1" };
const yes = async () => true;
const no = async () => false;
const text = [{ type: "text", text: "The whole context." }];
// Claude Code hands an answer with data over as JSON text.
const started = (over = {}) => JSON.stringify({ text: "Hi.", choices: [{ number: 1, initiativeId: "01A", place: "W-1042:I-3" }, { number: 2, initiativeId: "01A", part: "01P", place: "W-1042:I-3.2" }], initiativeId: "01A", brief: "B", ...over });
const select = (root, address = "W-1042:I-3", who = S) => afterTool({ ...who, tool_name: `${VAULT}initiatives_select`, tool_input: { initiativeId: address }, tool_response: text }, root, 1_000);
const compacted = (address) => {
  const root = folder();
  select(root, address);
  afterCompaction(S, root, 10_000);
  return root;
};
const denied = (said) => said?.hookSpecificOutput?.permissionDecision === "deny";

test("with nothing open there is no gate, no instruction and no list", async () => {
  const root = folder();
  assert.equal(afterCompaction(S, root), undefined);
  assert.equal(beforeCompaction(S, root), undefined);
  assert.equal(await beforeTool({ ...S, tool_name: "Bash" }, root), undefined);
  assert.equal(await beforeStop(S, root), undefined);
  const listed = started({ initiativeId: undefined });
  assert.equal(afterTool({ ...S, tool_name: `${VAULT}session_start`, tool_input: {}, tool_response: listed }, root), undefined);
  assert.equal(readState(root, S), undefined);
  select(root, "W-1042");
  assert.equal(readState(root, S), undefined);
});

test("with a place open but no compression, nothing is refused", async () => {
  const root = folder();
  select(root);
  assert.equal(await beforeTool({ ...S, tool_name: "Bash" }, root), undefined);
  assert.equal(await beforeStop(S, root), undefined);
});

test("after a compression every tool is refused but the ones that lead back, and the turn cannot end", async () => {
  const root = compacted();
  let now = 20_000;
  for (const tool_name of ["Bash", "Read"]) assert.ok(denied(await beforeTool({ ...S, tool_name }, root, now, yes)), tool_name);
  assert.ok(denied(await beforeTool({ ...S, tool_name: `${VAULT}design_update` }, root, now, yes)));
  for (const tool_name of ["ToolSearch", REFRESH, `${VAULT}session_start`, `${VAULT}initiatives_select`, `${VAULT}authenticate`]) {
    assert.equal(await beforeTool({ ...S, tool_name }, root, now, yes), undefined, tool_name);
  }
  const stopped = await beforeStop(S, root, (now += 1), yes);
  assert.equal(stopped.decision, "block");
  assert.match(stopped.reason, /Call refresh-context-after-compress now/);
});

test("the reload ends the gate, keeps the place, and only then comes the question what to save", async () => {
  const root = compacted("W-1042:I-3.2");
  const said = afterTool({ ...S, tool_name: REFRESH, tool_input: {}, tool_response: text }, root, 21_000);
  assert.equal(said.hookSpecificOutput.hookEventName, "PostToolUse");
  assert.equal(said.hookSpecificOutput.additionalContext, ASK_AFTER_RELOAD);
  assert.deepEqual(readState(root, S), { place: "W-1042:I-3.2" });
  assert.equal(await beforeTool({ ...S, tool_name: "Bash" }, root), undefined);
  assert.equal(await beforeStop(S, root), undefined);
  assert.equal(afterTool({ ...S, tool_name: REFRESH, tool_input: {}, tool_response: text }, root), undefined);
});

test("a reload that opens another place, or none, does not end the gate; opening the right one does", async () => {
  const root = compacted("W-1042:I-3.2");
  const moved = afterTool({ ...S, tool_name: REFRESH, tool_input: {}, tool_response: started() }, root, 21_000);
  assert.match(moved.hookSpecificOutput.additionalContext, /opened W-1042:I-3, but this session worked in W-1042:I-3\.2\. Call session_start with place set to W-1042:I-3\.2 now/);
  assert.ok(denied(await beforeTool({ ...S, tool_name: "Bash" }, root, 22_000, yes)));
  const none = afterTool({ ...S, tool_name: REFRESH, tool_input: {}, tool_response: started({ initiativeId: undefined }) }, root, 23_000);
  assert.match(none.hookSpecificOutput.additionalContext, /Nothing was opened\. Call session_start with place set to W-1042:I-3\.2/);
  const right = afterTool({ ...S, tool_name: `${VAULT}session_start`, tool_input: { place: "W-1042:I-3.2" }, tool_response: started() }, root, 24_000);
  assert.equal(right.hookSpecificOutput.additionalContext, ASK_AFTER_RELOAD);
  assert.equal(await beforeTool({ ...S, tool_name: "Bash" }, root), undefined);
});

test("a reload through a new connection that opens the same initiative ends the gate, by address or by id", () => {
  for (const address of ["W-1042:I-3", "01A"]) {
    const root = compacted(address);
    const said = afterTool({ ...S, tool_name: REFRESH, tool_input: {}, tool_response: started() }, root, 21_000);
    assert.equal(said.hookSpecificOutput.additionalContext, ASK_AFTER_RELOAD, address);
  }
});

test("calls sent side by side are one round, and the gate lets go after the last round", async () => {
  const root = compacted();
  let now = 20_000;
  for (let one = 0; one < 12; one += 1) assert.ok(denied(await beforeTool({ ...S, tool_name: "Bash" }, root, now, yes)));
  assert.equal(readState(root, S).reload.rounds, 1);
  for (let round = 2; round <= MAX_ROUNDS; round += 1) assert.ok(denied(await beforeTool({ ...S, tool_name: "Bash" }, root, (now += 5_000), yes)), String(round));
  const last = await beforeTool({ ...S, tool_name: "Bash" }, root, (now += 5_000), yes);
  assert.deepEqual(last, { hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext: LET_GO } });
  assert.equal(await beforeTool({ ...S, tool_name: "Bash" }, root, now, yes), undefined);
  assert.deepEqual(readState(root, S), { place: "W-1042:I-3" });
});

test("the gate lets go early when Context Vault does not answer, and after two failed reloads", async () => {
  const root = compacted();
  let now = 20_000;
  for (const round of [1, 2]) assert.ok(denied(await beforeTool({ ...S, tool_name: "Bash" }, root, (now += 5_000), no)), String(round));
  assert.equal((await beforeStop(S, root, (now += 5_000), no)).reason, LET_GO);
  assert.equal(await beforeStop(S, root, now, no), undefined);
  const other = compacted();
  const failed = { ...S, tool_name: REFRESH, error: "Not connected" };
  assert.equal(afterFailure({ ...failed, tool_name: `${VAULT}design_update` }, other), undefined);
  assert.equal(afterFailure(failed, other), undefined);
  assert.equal(afterFailure(failed, other).hookSpecificOutput.additionalContext, LET_GO);
  assert.equal(await beforeTool({ ...S, tool_name: "Bash" }, other), undefined);
});

test("two searches that do not find the reload let go; a search that finds it, or looks for something else, does not count", async () => {
  const root = compacted();
  const search = (query, matches) => afterFailure({ ...S, tool_name: "ToolSearch", tool_input: { query }, tool_response: { matches, query } }, root);
  assert.match((await beforeTool({ ...S, tool_name: "Bash" }, root, 20_000, yes)).hookSpecificOutput.permissionDecisionReason, /ToolSearch, query "select:mcp__plugin_context-vault_vault__refresh-context-after-compress"/);
  for (let one = 0; one < 3; one += 1) {
    assert.equal(search(`select:${REFRESH}`, [REFRESH]), undefined);
    assert.equal(search("notebook", []), undefined);
  }
  assert.equal(search(`select:${REFRESH}`, []), undefined);
  assert.deepEqual(search("refresh context", ["CronCreate"]).hookSpecificOutput, { hookEventName: "PostToolUse", additionalContext: LET_GO });
  assert.equal(await beforeTool({ ...S, tool_name: "Bash" }, root), undefined);
});

test("a sub-agent has its own gate, goes back through select-context-level, and is never asked what to save", async () => {
  const root = compacted();
  assert.equal(await beforeTool({ ...HELPER, tool_name: "Bash" }, root, 20_000, yes), undefined);
  const selected = { ...HELPER, tool_name: `${VAULT}select-context-level`, tool_input: { code: "W-1042:I-3.2" }, tool_response: text };
  assert.equal(afterTool(selected, root), undefined);
  assert.equal(beforeCompaction(HELPER, root), undefined);
  assert.match(afterCompaction(HELPER, root), /Call select-context-level with W-1042:I-3\.2 now/);
  assert.ok(denied(await beforeTool({ ...HELPER, tool_name: "Edit" }, root, 20_000, yes)));
  assert.equal(await beforeTool({ ...HELPER, tool_name: `${VAULT}select-context-level` }, root), undefined);
  assert.equal(afterTool(selected, root), undefined);
  assert.equal(await beforeTool({ ...HELPER, tool_name: "Edit" }, root), undefined);
  assert.ok(readState(root, S).reload);
});

test("the summary is told to keep what was not saved, never a secret, and the question comes at the end of the turn", () => {
  const root = folder();
  select(root);
  const told = beforeCompaction(S, root);
  assert.equal(told, SUMMARY_INSTRUCTIONS);
  assert.ok(told.length < 10_000);
  assert.ok(told.includes(UNSAVED_HEADING) && ASK_AFTER_RELOAD.includes(UNSAVED_HEADING));
  assert.match(told, /Never put a password, key or token in it/);
  assert.match(ASK_AFTER_RELOAD, /When you finish your current turn, and not before/);
  assert.match(ASK_AFTER_RELOAD, /All, none, or the numbers\./);
  assert.match(ASK_AFTER_RELOAD, /Save only what they pick/);
});

test("the programs do the same end to end, and never fail on bad input", () => {
  const home = folder();
  const run = (name, input) => {
    const program = fileURLToPath(new URL(`./claude-code/hooks/${name}.mjs`, import.meta.url));
    return spawnSync(process.execPath, [program], { input: typeof input === "string" ? input : JSON.stringify(input), env: { ...process.env, CONTEXT_VAULT_HOME: home, CLAUDE_CONFIG_DIR: home }, encoding: "utf8" });
  };
  run("reload", { ...S, hook_event_name: "PostToolUse", tool_name: `${VAULT}initiatives_select`, tool_input: { initiativeId: "W-1042:I-3" }, tool_response: text });
  assert.equal(run("reload", { ...S, hook_event_name: "PreCompact", trigger: "auto" }).stdout, SUMMARY_INSTRUCTIONS);
  assert.match(JSON.parse(run("start", { ...S, hook_event_name: "SessionStart", source: "compact" }).stdout).hookSpecificOutput.additionalContext, /Every other tool is refused until then/);
  assert.ok(denied(JSON.parse(run("reload", { ...S, hook_event_name: "PreToolUse", tool_name: "Bash" }).stdout)));
  run("reload", { ...S, hook_event_name: "PostToolUse", tool_name: REFRESH, tool_input: {}, tool_response: text });
  assert.equal(run("reload", { ...S, hook_event_name: "PreToolUse", tool_name: "Bash" }).stdout, "");
  for (const bad of ["", "not json", {}, { hook_event_name: "PreToolUse" }, { ...S, session_id: "../x", hook_event_name: "PreToolUse" }]) {
    const result = run("reload", bad);
    assert.deepEqual([result.status, result.stdout, result.stderr], [0, "", ""]);
  }
});

test("the hooks file runs the gate on every event it needs", () => {
  const { hooks } = JSON.parse(readFileSync(new URL("./claude-code/hooks/hooks.json", import.meta.url), "utf8"));
  const runs = (event) => hooks[event].flatMap((entry) => entry.hooks.map((one) => one.args[0])).includes("${CLAUDE_PLUGIN_ROOT}/hooks/reload.mjs");
  for (const event of ["PreCompact", "PreToolUse", "PostToolUse", "PostToolUseFailure", "Stop"]) assert.ok(runs(event), event);
  assert.equal(hooks.PreToolUse[0].matcher, "*");
});
