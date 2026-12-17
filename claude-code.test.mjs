import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { REASON, decide, shouldRemind } from "./claude-code/hooks/stop.mjs";

const VAULT = "mcp__plugin_context-vault_vault__";
const use = (...names) =>
  JSON.stringify({ type: "assistant", message: { content: names.map((name) => ({ type: "tool_use", name })) } });
const told = JSON.stringify({ type: "user", message: { content: REASON } });
const select = use(`${VAULT}initiatives_select`);
const record = use(`${VAULT}state_propose`);
const work = [use("Edit"), use("Write"), use("Edit")];
const lines = (...parts) => parts.flat().join("\n");

test("reminds after real work on a chosen initiative", () => {
  assert.equal(shouldRemind(lines(select, work)), true);
  assert.equal(shouldRemind(lines(select, use("Edit", "Write", "Edit"))), true);
});

test("stays quiet without an initiative, without enough work, or after reading only", () => {
  assert.equal(shouldRemind(lines(work)), false);
  assert.equal(shouldRemind(lines(select, work.slice(0, 2))), false);
  assert.equal(shouldRemind(lines(select, use("Read", "Grep", "Bash", "Read"))), false);
});

test("reminds once per stretch of work", () => {
  assert.equal(shouldRemind(lines(select, work, told, work)), false);
  assert.equal(shouldRemind(lines(select, work, told, record)), false);
  assert.equal(shouldRemind(lines(select, work, told, record, work)), true);
});

test("a tool name that a person or a file merely mentions does not count", () => {
  const mention = JSON.stringify({ type: "user", message: { content: `${VAULT}initiatives_select Edit Edit Edit` } });
  assert.equal(shouldRemind(lines(mention, work)), false);
});

test("never blocks twice in a row, and survives a broken transcript", () => {
  const read = () => lines(select, work);
  assert.deepEqual(decide({ transcript_path: "x" }, read), { decision: "block", reason: REASON });
  assert.equal(decide({ transcript_path: "x", stop_hook_active: true }, read), undefined);
  assert.equal(decide({}, read), undefined);
  assert.equal(shouldRemind("not json\n{\n\n"), false);
});

test("the program answers on stdout and never fails", () => {
  const program = fileURLToPath(new URL("./claude-code/hooks/stop.mjs", import.meta.url));
  const path = join(mkdtempSync(join(tmpdir(), "cv-")), "transcript.jsonl");
  writeFileSync(path, lines(select, work));
  const run = (input) => spawnSync(process.execPath, [program], { input, encoding: "utf8" });
  assert.equal(JSON.parse(run(JSON.stringify({ transcript_path: path })).stdout).decision, "block");
  for (const input of ["", "nonsense", JSON.stringify({ transcript_path: `${path}.missing` })]) {
    const result = run(input);
    assert.equal(result.status, 0);
    assert.equal(result.stdout, "");
    assert.equal(result.stderr, "");
  }
});

test("the start message is plain text that every shell prints unchanged", () => {
  const { hooks } = JSON.parse(readFileSync(new URL("./claude-code/hooks/hooks.json", import.meta.url), "utf8"));
  for (const group of hooks.SessionStart) {
    const [, text] = /^echo "([^"]*)"$/.exec(group.hooks[0].command);
    assert.doesNotMatch(text, /[$`\\!%\n]/);
    assert.ok(text.length < 10_000);
    assert.equal(spawnSync("sh", ["-c", group.hooks[0].command], { encoding: "utf8" }).stdout.trim(), text);
  }
});

test("no token, key or fixed address ships in the plugin", () => {
  const mcp = JSON.parse(readFileSync(new URL("./claude-code/.mcp.json", import.meta.url), "utf8"));
  assert.deepEqual(mcp, { mcpServers: { vault: { type: "http", url: "${user_config.address}" } } });
});

test("nothing here names an address of ours, and nothing a person or the model reads says spec", () => {
  const root = fileURLToPath(new URL(".", import.meta.url));
  const files = readdirSync(root, { recursive: true }).map(String).filter((name) => /\.(md|mdc|json)$/.test(name));
  assert.ok(files.length >= 8);
  for (const name of files) {
    const text = readFileSync(join(root, name), "utf8");
    assert.doesNotMatch(text, /azurecontainerapps|azurestaticapps|[\w.+-]+@[\w-]+\.\w/i, name);
    assert.doesNotMatch(text.replaceAll('never say "spec"', ""), /\bspecs?\b/i, name);
  }
});
