import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { REASON, decide, shouldRemind } from "./claude-code/hooks/stop.mjs";
import { hostname } from "node:os";
import { INSTRUCTIONS, SERVER, askLast, deviceName, folderKey, output, storedSignIn } from "./claude-code/hooks/start.mjs";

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
  const started = output({ text: "Hi Vince. You're in Alpha (Home).", brief: "THE BRIEF" });
  assert.equal(started.systemMessage, "Hi Vince. You're in Alpha (Home).");
  assert.match(started.hookSpecificOutput.additionalContext, /\n\nThe person was shown this at the start\.\nSTART TEXT \(show exactly\):\nHi Vince\. You're in Alpha \(Home\)\.\nEND OF START TEXT\n\nThe initiative was opened for this person at the start\. Its brief:\nTHE BRIEF$/);
  assert.ok(started.hookSpecificOutput.additionalContext.startsWith(INSTRUCTIONS));
  const asked = output({ text: "What are you working on today?" }).hookSpecificOutput.additionalContext;
  assert.match(asked, /START TEXT \(show exactly\):\nWhat are you working on today\?\nEND OF START TEXT$/);
  assert.doesNotMatch(asked, /was opened for this person/);
  assert.equal(output(undefined).hookSpecificOutput.additionalContext, INSTRUCTIONS);
  assert.equal(output(undefined).systemMessage, "Context Vault: what are you working on today?");
  assert.match(output(undefined).hookSpecificOutput.additionalContext, /bare number as a full answer/);
  const told = output(undefined).hookSpecificOutput;
  assert.equal(told.hookEventName, "SessionStart");
  assert.match(told.additionalContext, /call session_start first/);
  assert.match(told.additionalContext, /Never say role, master, worker, spec, brief, tray, scope, token, core, edge, MCP or an id/);
  assert.doesNotMatch(told.additionalContext, /leading it or working/);
  assert.match(told.additionalContext, /Approve all N\? \(yes \/ no \/ pick\)/);
  assert.match(told.additionalContext, /Ask Context Vault first/);
});

test("the first reply is the start text exactly, and the instruction comes first", () => {
  const text = "Hi Vince. You're in General (My Workspace).\n\nMy Workspace \u00b7 W-1\n1. I-1 General <- you are here\n\nType a number to switch, or just carry on.";
  const context = output({ text }).hookSpecificOutput.additionalContext;
  assert.ok(context.startsWith("Your first reply in this conversation, whatever the person typed (even \"hi\")"));
  assert.match(INSTRUCTIONS, /reproduced exactly, word for word and line for line, as one block/);
  assert.match(INSTRUCTIONS, /Write nothing before or after it, ask no question/);
  assert.match(INSTRUCTIONS, /never asked what they are working on/);
  assert.ok(context.includes(`START TEXT (show exactly):\n${text}\nEND OF START TEXT`));
  assert.ok(context.indexOf("Your first reply") < context.indexOf("This person uses Context Vault"));
  assert.ok(context.indexOf("Your first reply") < context.indexOf("START TEXT (show exactly):"));
});

test("saving names its place, and a code in the words names it outright", () => {
  assert.match(INSTRUCTIONS, /always give it the place it belongs to: the narrowest thing that is open \(the part, else the initiative\)/);
  assert.match(INSTRUCTIONS, /means them \(scope user\)/);
  assert.match(INSTRUCTIONS, /A code in the person's words names the place outright, whatever is open/);
  assert.match(INSTRUCTIONS, /"W-56 all services shall be async by default" saves the rule at Workspace W-56/);
  assert.match(INSTRUCTIONS, /"N-343 is wrong, my dog is Ronald" proposes a change to item N-343/);
  assert.match(INSTRUCTIONS, /If the person may not write to that place, say so in one plain sentence instead of proposing\./);
});

test("after a switch the model says where they are and stops", () => {
  assert.match(INSTRUCTIONS, /After a switch \(a number, a name or a code\), say where they are now, the Workspace first/);
  assert.match(INSTRUCTIONS, /You're now in Harbor App › Customer Success\./);
  assert.match(INSTRUCTIONS, /then stop; never ask what they are working on after a switch/);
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

test("the folder key is 16 hex characters of a hash, never the path", () => {
  const key = folderKey(process.cwd());
  assert.match(key, /^[0-9a-f]{16}$/);
  assert.ok(!key.includes(process.cwd()));
  assert.equal(folderKey(process.cwd()), key);
  assert.notEqual(folderKey(`${process.cwd()}-other`), key);
});

test("starting at the vault returns the start message and the brief, closes its own connection, and any failure means not known", async () => {
  const seen = [];
  let called;
  const reply = (body, headers = {}) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status: 200, headers });
  const fake = async (url, init) => {
    const body = init.body ? JSON.parse(init.body) : undefined;
    seen.push(init.method === "DELETE" ? "DELETE" : body.method);
    if (body?.method === "initialize") return reply({ jsonrpc: "2.0", id: 1, result: {} }, { "mcp-session-id": "s1" });
    if (body?.method === "tools/call") {
      called = body.params;
      const result = { structuredContent: { text: "Hi Vince. You're in Garden (Home).", brief: "THE BRIEF", sessionId: "s-1", meta: {} } };
      return reply(`event: message\ndata: ${JSON.stringify({ jsonrpc: "2.0", id: 2, result })}\n\n`);
    }
    return new Response("", { status: 202 });
  };
  const asked = await askLast({ token: "t", url: "https://x/mcp" }, fake);
  assert.deepEqual(asked, { text: "Hi Vince. You're in Garden (Home).", brief: "THE BRIEF", folder: asked.folder });
  assert.match(asked.folder, /^[0-9a-f]{16}$/);
  assert.match(output(asked).hookSpecificOutput.additionalContext, new RegExp(`pass \\{ "folder": "${asked.folder}" \\}`));
  assert.deepEqual(seen, ["initialize", "notifications/initialized", "tools/call", "DELETE"]);
  assert.equal(called.name, "session.start");
  assert.deepEqual(Object.keys(called.arguments), ["folder"]);
  assert.match(called.arguments.folder, /^[0-9a-f]{16}$/);
  assert.ok(!JSON.stringify(called).includes(process.cwd().replaceAll("\\", "\\\\")));
  assert.ok(!JSON.stringify(called).includes(process.cwd()));
  const textForm = async (url, init) => {
    const body = init.body ? JSON.parse(init.body) : undefined;
    if (body?.method === "tools/call") {
      const content = [{ type: "text", text: `${JSON.stringify({ text: "What are you working on today?", meta: {} })}\nmeta: 0 changes, tray 0` }];
      return reply({ jsonrpc: "2.0", id: 2, result: { content } });
    }
    return reply({ jsonrpc: "2.0", id: 1, result: {} });
  };
  assert.deepEqual(await askLast({ token: "t", url: "https://x/mcp" }, textForm), { text: "What are you working on today?", folder: asked.folder });
  assert.equal(await askLast({ token: "t", url: "https://x/mcp" }, async () => new Response("", { status: 401 })), undefined);
  assert.equal(await askLast({ token: "t", url: "https://x/mcp" }, async () => { throw new Error("offline"); }), undefined);
});

test("every request to the vault names this computer, one line of at most 64 characters", async () => {
  const sent = [];
  const fake = async (url, init) => {
    sent.push(init.headers);
    const body = init.body ? JSON.parse(init.body) : undefined;
    if (body?.method === "initialize") return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: {} }), { status: 200, headers: { "mcp-session-id": "s1" } });
    return new Response("", { status: 202 });
  };
  await askLast({ token: "t", url: "https://x/mcp" }, fake);
  assert.ok(sent.length >= 3);
  const name = deviceName();
  assert.equal(name, hostname().replace(/[\r\n]+/g, " ").trim().slice(0, 64).trim());
  assert.ok(name.length <= 64 && !/[\r\n]/.test(name));
  for (const headers of sent) {
    if (name) assert.equal(headers["x-cv-device"], name);
    else assert.equal("x-cv-device" in headers, false);
    assert.equal(headers.authorization, "Bearer t");
  }
});

test("the start program always answers, also with no sign-in at all", () => {
  const program = fileURLToPath(new URL("./claude-code/hooks/start.mjs", import.meta.url));
  const folder = mkdtempSync(join(tmpdir(), "cv-"));
  const run = spawnSync(process.execPath, [program], { env: { ...process.env, CLAUDE_CONFIG_DIR: folder }, encoding: "utf8" });
  assert.equal(run.status, 0);
  assert.equal(JSON.parse(run.stdout).systemMessage, "Context Vault: what are you working on today?");
});

test("the plugin ships Context Vault's own address and no token or key", () => {
  const mcp = JSON.parse(readFileSync(new URL("./claude-code/.mcp.json", import.meta.url), "utf8"));
  assert.deepEqual(mcp, { mcpServers: { vault: { type: "http", url: "https://mcp.contextvault.fournieradvisors.com/mcp" } } });
  const manifest = JSON.parse(readFileSync(new URL("./claude-code/.claude-plugin/plugin.json", import.meta.url), "utf8"));
  assert.equal(manifest.userConfig, undefined);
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

test("the instructions explain codes, and the plugin is at 0.7.13", () => {
  assert.match(INSTRUCTIONS, /Each item may carry a code such as N-343 or I-14\./);
  assert.match(INSTRUCTIONS, /pass it as the id\./);
  const manifest = JSON.parse(readFileSync(new URL("./claude-code/.claude-plugin/plugin.json", import.meta.url), "utf8"));
  assert.equal(manifest.version, "0.7.13");
  assert.match(INSTRUCTIONS, /A rule is one complete instruction on one subject that a reader can act on alone/);
  assert.match(INSTRUCTIONS, /pass appliesTo with those kinds/);
  assert.match(INSTRUCTIONS, /call recall with category/);
  assert.match(INSTRUCTIONS, /pass .pack rule 3. as the rule to compliance\.record/);
  assert.match(INSTRUCTIONS, /read the pack with packs\.get before you act/);
  assert.match(INSTRUCTIONS, /call compliance\.record with the rule's code/);
  assert.match(INSTRUCTIONS, /call move with its code and the place/);
  assert.match(INSTRUCTIONS, /only its administrators can delete, archive or hand it on/);
  assert.match(INSTRUCTIONS, /read it in full with recall and its code/);
  assert.match(INSTRUCTIONS, /Nothing is ever left out of the brief\./);
  assert.match(INSTRUCTIONS, /at most that many words, written to tell another AI what the full text is about/);
  assert.match(INSTRUCTIONS, /follow the one that replaced it, never the deprecated one/);
  assert.match(readFileSync(new URL("./CHANGELOG.md", import.meta.url), "utf8"), /^## 0\.5\.0$/m);
});

test("the instructions send connecting to the website and leave out the first-text and delete sentences", () => {
  assert.match(INSTRUCTIONS, /happen only on the Context Vault website\./);
  assert.match(INSTRUCTIONS, /Never ask them for connection details, and never repeat or keep them\./);
  assert.match(INSTRUCTIONS, /Connect on the Context Vault website; it shows your details once\./);
  assert.doesNotMatch(INSTRUCTIONS, /Type it, or give me the file\./);
  assert.doesNotMatch(INSTRUCTIONS, /Delete \{name\}/);
});

test("the README connects once for every account and keeps a business's own address for a second connector", () => {
  const readme = readFileSync(new URL("./README.md", import.meta.url), "utf8");
  assert.doesNotMatch(readme, /--config address/);
  assert.match(readme, /Connect once\. Your AI tool then sees everything shared with you, in every account you belong to\./);
  assert.doesNotMatch(readme, /you choose which account/);
  assert.match(readme, /add it as a second connector/);
  assert.match(INSTRUCTIONS, /Everything shared with them is already there, in every account they belong to/);
  assert.doesNotMatch(INSTRUCTIONS, /sign out there and sign in again/);
  assert.match(INSTRUCTIONS, /choose plugin:context-vault:vault and sign in/);
  assert.match(INSTRUCTIONS, /token, core, edge, MCP/);
});
