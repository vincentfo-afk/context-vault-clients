import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { REASON, decide, shouldRemind } from "./claude-code/hooks/stop.mjs";
import { hostname } from "node:os";
import { COMPACT_INSTRUCTION, INSTRUCTIONS, SERVER, compactOutput, askLast, deviceName, folderKey, output, plainAddress, startupFilter, storedSignIn } from "./claude-code/hooks/start.mjs";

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

test("the start shows what the vault answered, or asks one plain question", () => {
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
  assert.match(told.additionalContext, /call session_start with resume: true/);
  assert.doesNotMatch(told.additionalContext, /leading it or working/);
  assert.match(told.additionalContext, /The Context Vault rules at the top of the brief say how to work with Context Vault; follow them\./);
});

test("the first message decides what opens, and a bare greeting gets the start text exactly", () => {
  const text = "Hi Vince. You're in General (My Workspace).\n\nMy Workspace \u00b7 W-1\n1. I-1 General <- you are here\n\nType a number to switch, or just carry on.";
  const context = output({ text }).hookSpecificOutput.additionalContext;
  assert.ok(context.startsWith("Nothing is open yet in Context Vault, and nothing is loaded until the person says what to work on."));
  assert.match(INSTRUCTIONS, /reproduced exactly, word for word and line for line, as one block/);
  assert.match(INSTRUCTIONS, /Write nothing before or after it, add no question of your own/);
  assert.match(INSTRUCTIONS, /such as W-1042:I-3 or W-1042:I-3\.2, with or without a task: call session_start with place set to it\. It opens/);
  assert.match(INSTRUCTIONS, /names a Workspace \(W-1042\) or a business, with or without a task: call session_start with place set to it\. It lists the initiatives/);
  assert.match(INSTRUCTIONS, /a task and names no place: call session_start with resume: true/);
  assert.match(INSTRUCTIONS, /A line there such as cvStartupFilter = Acme/);
  assert.match(INSTRUCTIONS, /Only you, the main session, call session_start\. A sub-agent never does/);
  assert.match(INSTRUCTIONS, /Always write and pass the full address/);
  assert.doesNotMatch(INSTRUCTIONS, /it opens the work they had open last/);
  assert.ok(context.includes(`START TEXT (show exactly):\n${text}\nEND OF START TEXT`));
  assert.ok(context.indexOf("Nothing is open yet") < context.indexOf("This person uses Context Vault"));
  assert.ok(context.indexOf("Nothing is open yet") < context.indexOf("START TEXT (show exactly):"));
});

test("the working instructions come from the Context Vault rules of the brief, never twice", () => {
  assert.match(INSTRUCTIONS, /The Context Vault rules at the top of the brief say how to work with Context Vault; follow them\./);
  for (const gone of [
    /always give it the place it belongs to/,
    /After a switch \(a number, a name or a code\)/,
    /Talk to them in plain everyday words/,
    /Each item may carry a code such as N-343/,
    /Ask Context Vault first/,
    /conflicts_report/,
    /state_propose/,
    /Approve all N\?/,
    /Keep a record:/,
    /call move with its code and the place/,
    /pass summary: at most that many words/,
    /me:N-4 is the person's own/,
    /files_read/,
    /deps_outline/,
  ]) {
    assert.doesNotMatch(INSTRUCTIONS, gone);
  }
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
  const asked = await askLast({ token: "t", url: "https://x/mcp" }, fake, 6000, undefined, {}, undefined);
  assert.deepEqual(asked, { text: "Hi Vince. You're in Garden (Home).", brief: "THE BRIEF", folder: asked.folder });
  assert.match(asked.folder, /^[0-9a-f]{16}$/);
  assert.match(output(asked).hookSpecificOutput.additionalContext, new RegExp(`pass \\{"folder":"${asked.folder}"\\}`));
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

test("the start sends the open folders' repository addresses (without sign-in parts) and branch to session.start", async () => {
  let called;
  const fake = async (url, init) => {
    const body = init.body ? JSON.parse(init.body) : undefined;
    if (body?.method === "tools/call") {
      called = body.params;
      return new Response(JSON.stringify({ jsonrpc: "2.0", id: 2, result: { structuredContent: { text: "Hi." } } }), { status: 200 });
    }
    if (body?.method === "initialize") return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: {} }), { status: 200 });
    return new Response("", { status: 202 });
  };
  await askLast({ token: "t", url: "https://x/mcp" }, fake, 6000, undefined, { repositories: ["https://example.com/a/b.git"], branch: "feature/x" });
  assert.deepEqual(called.arguments.repositories, ["https://example.com/a/b.git"]);
  assert.equal(called.arguments.branch, "feature/x");
  assert.equal(plainAddress("https://user:secret@example.com/a/b.git"), "https://example.com/a/b.git");
  assert.equal(plainAddress("git@example.com:a/b.git"), "git@example.com:a/b.git");
  assert.match(INSTRUCTIONS, /pass repositories \(the git remote URLs of the open folders.*and branch/);
});

test("cvStartupFilter goes to the server with the start and to the model with the folder; without it nothing is sent", async () => {
  assert.equal(startupFilter({}), undefined);
  assert.equal(startupFilter({ cvStartupFilter: "  " }), undefined);
  assert.equal(startupFilter({ cvStartupFilter: " Acme Tools " }), "Acme Tools");
  assert.equal(startupFilter({ CVSTARTUPFILTER: "personal" }), "personal");
  assert.equal(startupFilter({ CV_STARTUP_FILTER: "Acme" }), "Acme");
  let called;
  const fake = async (url, init) => {
    const body = init.body ? JSON.parse(init.body) : undefined;
    if (body?.method === "tools/call") {
      called = body.params;
      return new Response(JSON.stringify({ jsonrpc: "2.0", id: 2, result: { structuredContent: { text: "A list." } } }), { status: 200 });
    }
    if (body?.method === "initialize") return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: {} }), { status: 200 });
    return new Response("", { status: 202 });
  };
  const started = await askLast({ token: "t", url: "https://x/mcp" }, fake, 6000, undefined, {}, "Acme Tools");
  assert.equal(called.arguments.filter, "Acme Tools");
  assert.equal(called.arguments.resume, undefined);
  assert.match(output(started).hookSpecificOutput.additionalContext, /"filter":"Acme Tools"\}, so that this folder remembers its work and stays in its business\./);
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

test("the instructions keep what only the plugin says, and the plugin is at 0.7.23", () => {
  const manifest = JSON.parse(readFileSync(new URL("./claude-code/.claude-plugin/plugin.json", import.meta.url), "utf8"));
  assert.equal(manifest.version, "0.7.23");
  assert.match(readFileSync(new URL("./CHANGELOG.md", import.meta.url), "utf8"), /^## 0\.7\.15\n\n- After Claude compresses a long conversation, the plugin tells it to refresh Context Vault's context\.$/m);
  const generic = readFileSync(new URL("./claude-code/skills/run-skill/SKILL.md", import.meta.url), "utf8");
  assert.match(generic, /^name: run-skill$/m);
  assert.match(generic, /`skill\.run`/);
  assert.match(generic, /`skill\.list`/);
  assert.match(INSTRUCTIONS, /A rule is one complete instruction on one subject that a reader can act on alone/);
  assert.match(INSTRUCTIONS, /pass appliesTo with those kinds/);
  assert.match(INSTRUCTIONS, /call recall with category/);
  assert.match(INSTRUCTIONS, /pass .pack rule 3. as the rule to compliance\.record/);
  assert.match(INSTRUCTIONS, /read the pack with packs\.get before you act/);
  assert.match(INSTRUCTIONS, /only its administrators can delete, archive or hand it on/);
  assert.match(INSTRUCTIONS, /read it in full with recall and its code/);
  assert.match(INSTRUCTIONS, /Nothing is ever left out of the brief\./);
  assert.match(INSTRUCTIONS, /Initiative and part codes name their Workspace too: W-12:I-3\.2, or me:I-3 for their own\./);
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
});

test("after a compaction the hook only tells the model to call refresh-context-after-compress, and does not start again", () => {
  const told = compactOutput();
  assert.deepEqual(told, {
    hookSpecificOutput: {
      hookEventName: "SessionStart",
      additionalContext: "Your conversation was compressed. Call refresh-context-after-compress now and read the brief it returns before you go on.",
    },
  });
  assert.equal(told.systemMessage, undefined);
  assert.equal(told.hookSpecificOutput.additionalContext, COMPACT_INSTRUCTION);
  const program = fileURLToPath(new URL("./claude-code/hooks/start.mjs", import.meta.url));
  const folder = mkdtempSync(join(tmpdir(), "cv-"));
  const run = (input) => spawnSync(process.execPath, [program], { input, env: { ...process.env, CLAUDE_CONFIG_DIR: folder }, encoding: "utf8" });
  const compact = run(JSON.stringify({ source: "compact", session_id: "c-1" }));
  assert.equal(compact.status, 0);
  assert.deepEqual(JSON.parse(compact.stdout), told);
  assert.ok(!compact.stdout.includes("START TEXT"));
  const startup = run(JSON.stringify({ source: "startup" }));
  assert.equal(startup.status, 0);
  assert.equal(JSON.parse(startup.stdout).systemMessage, "Context Vault: what are you working on today?");
  assert.ok(JSON.parse(startup.stdout).hookSpecificOutput.additionalContext.startsWith(INSTRUCTIONS));
});

test("the hooks file starts the hook on startup, clear and compact", () => {
  const hooks = JSON.parse(readFileSync(new URL("./claude-code/hooks/hooks.json", import.meta.url), "utf8"));
  const matchers = hooks.hooks.SessionStart.map((entry) => entry.matcher).sort();
  assert.deepEqual(matchers, ["clear", "compact", "startup"]);
  for (const entry of hooks.hooks.SessionStart) {
    assert.deepEqual(entry.hooks[0].args, ["${CLAUDE_PLUGIN_ROOT}/hooks/start.mjs"]);
  }
});

test("the start instructions tell how a session works against an infrastructure", () => {
  assert.match(INSTRUCTIONS, /may work against one infrastructure/);
  assert.match(INSTRUCTIONS, /call session_start or initiatives_select again with infrastructure set to its name or code, or to none/);
  assert.match(INSTRUCTIONS, /Say nothing about infrastructure when the start text does not/);
});

test("the post-merge hook passes the merged branch name to the command, from the merge subject or the second parent", () => {
  const hook = readFileSync(new URL("./claude-code/hooks/post-merge", import.meta.url), "utf8");
  assert.match(hook, /Merge branch '\\\(\[\^'\]\*\\\)'/);
  assert.match(hook, /git name-rev --name-only --no-undefined HEAD\^2/);
  assert.match(hook, /ask="\/update-detailed-design graphs only merged branch: \$merged"/);
  assert.match(hook, /claude -p "\$ask"/);
  const skill = readFileSync(new URL("./claude-code/skills/update-detailed-design/SKILL.md", import.meta.url), "utf8");
  assert.match(skill, /`mergedBranch`/);
});

test("the readme names everything the start hook sends off the computer", () => {
  const here = fileURLToPath(new URL(".", import.meta.url));
  const hook = readFileSync(join(here, "claude-code", "hooks", "start.mjs"), "utf8");
  const readme = readFileSync(join(here, "claude-code", "README.md"), "utf8");
  // Each field the hook puts in session.start's arguments, and the words the readme must use for it.
  const said = { folder: /folder key/i, repositories: /git remotes/i, branch: /current branch/i };
  const sent = new Set([...hook.matchAll(/\b(folder|repositories|branch)\b(?=\s*[:,}])/g)].map((m) => m[1]));
  assert.ok(sent.size > 0, "the hook sends something");
  for (const field of sent) {
    assert.ok(field in said, `the hook sends ${field}, which this check does not know: name it in the readme and here`);
    assert.match(readme, said[field], `the readme must say the hook sends ${field}`);
  }
  assert.match(readme, /no file, no file name and no folder path/i);
});

const COMMANDS = new URL("../contracts/src/commands.ts", import.meta.url);
const STUBS = {
  "cv-approve": "approve-suggestions",
  "cv-capture-session-context": "save-session-context",
  "cv-skill": "run-skill",
  "cv-verify-story-and-decision-status": "sign-off-built-work",
  "cv-update-api-graph": "update-detailed-design",
  "cv-update-data-graph": "update-detailed-design",
};

// The published copy of this folder, and its image, do not carry the contracts.
test("the plugin's commands and their lines are the ones in the one source", { skip: !existsSync(COMMANDS) }, () => {
  const source = readFileSync(COMMANDS, "utf8");
  const commands = [...source.matchAll(/name: "([^"]+)",\s*line: "([^"]+)"(?:,\s*hint: "([^"]+)")?/g)].map(([, name, line, hint]) => ({ name, line, hint }));
  assert.equal(commands.length, 7);
  const skills = new URL("./claude-code/skills/", import.meta.url);
  assert.deepEqual(readdirSync(skills).sort(), [...commands.map(({ name }) => name), ...Object.keys(STUBS)].sort());
  const read = (folder) => {
    const text = readFileSync(new URL(`${folder}/SKILL.md`, skills), "utf8");
    const [, name, description, hint, body] = text.match(/^---\r?\nname: (.*?)\r?\ndescription: (.*?)\r?\n(?:argument-hint: "(.*?)"\r?\n)?---\r?\n([\s\S]*)$/);
    return { name, description, hint, body };
  };
  const readmes = ["./README.md", "./claude-code/README.md"].map((file) => readFileSync(new URL(file, import.meta.url), "utf8"));
  for (const { name, line } of commands) {
    assert.ok(!name.startsWith("cv-"), name);
    assert.equal(read(name).name, name);
    assert.equal(read(name).description, line, name);
    assert.equal(read(name).hint, commands.find((command) => command.name === name).hint, name);
    for (const readme of readmes) assert.ok(readme.includes(`- **\`/${name}\`:** ${line}`), name);
  }
  for (const [old, now] of Object.entries(STUBS)) {
    const stub = read(old);
    assert.equal(stub.name, old);
    assert.equal(stub.description, `"Old name, kept until 2027-03-25: use ${now} instead."`, old);
    assert.ok(stub.body.includes(`Say "This command is now ${now}."`), old);
  }
});
