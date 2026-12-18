import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { REASON, decide, shouldRemind } from "./claude-code/hooks/stop.mjs";
import { SERVER, askLast, menu, output, storedSignIn } from "./claude-code/hooks/start.mjs";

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

test("the start greets with the work last opened, or asks one plain question", () => {
  assert.equal(output("Context Vault: list").systemMessage, "Context Vault: list");
  assert.match(output("Context Vault: list").hookSpecificOutput.additionalContext, /shown this list at the start:\nContext Vault: list$/);
  assert.equal(output(undefined).systemMessage, "Context Vault: what are you working on today?");
  assert.match(output(undefined).hookSpecificOutput.additionalContext, /bare number as a full answer/);
  const told = output(undefined).hookSpecificOutput;
  assert.equal(told.hookEventName, "SessionStart");
  assert.match(told.additionalContext, /without asking/);
  assert.match(told.additionalContext, /Never say role, master, worker, spec, brief, tray, scope, token, MCP or an id/);
  assert.doesNotMatch(told.additionalContext, /leading it or working/);
  assert.match(told.additionalContext, /1\. The whole initiative/);
});

test("the stored sign-in is used only while it is good, and only for this plugin", () => {
  const now = 1_000_000;
  const entry = (over) => ({ mcpOAuth: { [`${SERVER}|abc`]: { accessToken: "t", serverUrl: "https://x/mcp", expiresAt: now + 60_000, ...over } } });
  assert.deepEqual(storedSignIn(entry({}), now), { token: "t", url: "https://x/mcp" });
  assert.equal(storedSignIn(entry({ expiresAt: now + 5_000 }), now), undefined);
  assert.equal(storedSignIn(entry({ accessToken: "" }), now), undefined);
  assert.equal(storedSignIn({ mcpOAuth: { "other|x": { accessToken: "t", serverUrl: "u", expiresAt: now * 2 } } }, now), undefined);
  assert.equal(storedSignIn(undefined, now), undefined);
});

test("the start list is numbered: the remembered one first, the others, then Something new", () => {
  const listed = { platforms: [
    { initiatives: [{ label: "Home › Garden", lastSelected: false }, { label: "Home › School", lastSelected: true }] },
    { initiatives: [{ label: "Shop › Orders", lastSelected: false }] },
  ] };
  assert.equal(menu(listed), [
    "Context Vault: type a number, or just start, and you carry on with Home › School.",
    "1. Continue with Home › School",
    "2. Home › Garden",
    "3. Shop › Orders",
    "4. Something new",
  ].join("\n"));
  assert.equal(menu({ initiatives: [{ label: "A › B", lastSelected: false }] }), "Context Vault: what are you working on today? Type a number.\n1. A › B\n2. Something new");
  assert.equal(menu({ initiatives: [] }), undefined);
});

test("asking the vault reads the list, closes its own connection, and any failure means not known", async () => {
  const seen = [];
  const reply = (body, headers = {}) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status: 200, headers });
  const fake = async (url, init) => {
    const body = init.body ? JSON.parse(init.body) : undefined;
    seen.push(init.method === "DELETE" ? "DELETE" : body.method);
    if (body?.method === "initialize") return reply({ jsonrpc: "2.0", id: 1, result: {} }, { "mcp-session-id": "s1" });
    if (body?.method === "tools/call") {
      const result = { structuredContent: { platforms: [{ initiatives: [{ label: "Home › Garden", lastSelected: true }] }], meta: {} } };
      return reply(`event: message\ndata: ${JSON.stringify({ jsonrpc: "2.0", id: 2, result })}\n\n`);
    }
    return new Response("", { status: 202 });
  };
  assert.equal(await askLast({ token: "t", url: "https://x/mcp" }, fake), "Context Vault: type a number, or just start, and you carry on with Home › Garden.\n1. Continue with Home › Garden\n2. Something new");
  assert.deepEqual(seen, ["initialize", "notifications/initialized", "tools/call", "DELETE"]);
  assert.equal(await askLast({ token: "t", url: "https://x/mcp" }, async () => new Response("", { status: 401 })), undefined);
  assert.equal(await askLast({ token: "t", url: "https://x/mcp" }, async () => { throw new Error("offline"); }), undefined);
});

test("the start program always answers, also with no sign-in at all", () => {
  const program = fileURLToPath(new URL("./claude-code/hooks/start.mjs", import.meta.url));
  const folder = mkdtempSync(join(tmpdir(), "cv-"));
  const run = spawnSync(process.execPath, [program], { env: { ...process.env, CLAUDE_CONFIG_DIR: folder }, encoding: "utf8" });
  assert.equal(run.status, 0);
  assert.equal(JSON.parse(run.stdout).systemMessage, "Context Vault: what are you working on today?");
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
    assert.doesNotMatch(text.replaceAll('never say "spec"', "").replace(/`?specs[._](open|write)`?/g, ""), /\bspecs?\b/i, name);
  }
});
