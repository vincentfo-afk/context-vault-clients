import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { homedir, hostname } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { MASTER_HEADER, localMaster, sessionsRoot } from "./sessions.mjs";

export const SERVER = "plugin:context-vault:vault";
export const ASK = "Context Vault: what are you working on today?";
export const TIME_LIMIT_MS = 6_000;

export const START_OPEN = "START TEXT (show exactly):";
export const START_CLOSE = "END OF START TEXT";

export const INSTRUCTIONS =
  "Your first reply in this conversation, whatever the person typed (even \"hi\"), is the start text given below between START TEXT and END OF START TEXT, reproduced exactly, word for word and line for line, as one block: every number, every line, the last line included. Write nothing before or after it, ask no question, and do not summarize, reword, shorten or greet differently. A person who has worked before is never asked what they are working on; only the start text itself may ask that, when nothing was ever opened. After that first reply, wait for them. " +
  "This person uses Context Vault (CV), which keeps their rules, decisions and progress between sessions. Its tools come from the server named vault. " +
  "Talk to them in plain everyday words, as to someone who is not at home with computers. Never say role, master, worker, spec, brief, tray, scope, token, core, edge, MCP or an id to them, never say space or platform (say Workspace), and never ask them something the tools can tell you. " +
  "Whenever you offer choices, number them, and take a bare number as a full answer. " +
  "Each item may carry a code such as N-343 or I-14. Use a code only when pointing at an item, for example to approve it or to open it; never use codes in your own sentences otherwise. A person may answer with a code; pass it as the id. " +
  "Ask Context Vault first for anything about the person, their Workspaces or their initiatives, even when your own memory holds an answer; when an answer does not come from Context Vault, say where it came from. " +
  "On their first message: if it is a small question that needs no history, just answer it. Otherwise call session_start first: it opens the work they had open last, in one call, and returns the same start text with choices that say what each number stands for. " +
  "If their message is a bare number from the start text, do what that number stands for: an initiative, call initiatives_select with its id; a part, call specs_open for it; Something new, ask what it is called and call initiatives_create. " +
  "After a switch (a number, a name or a code), say where they are now, the Workspace first (for example \"You're now in Harbor App › Customer Success.\"), and in one more plain sentence what Context Vault keeps for this work, then stop; never ask what they are working on after a switch, or at the start of a person who has worked before. " +
  "If their message names another of their initiatives, open that one with initiatives_select. Otherwise carry on in the one session_start opened, reading its brief before anything else. If nothing was ever opened, the start text asked what they are working on: open what they name. " +
  "When you save something with propose, always give it the place it belongs to: the narrowest thing that is open (the part, else the initiative), unless the person's words reach wider: \"all services\" or \"everywhere in this Workspace\" means the Workspace, and a rule or fact about the person themselves means them (scope user). A code in the person's words names the place outright, whatever is open: \"W-56 all services shall be async by default\" saves the rule at Workspace W-56; \"I-14, never deploy on Fridays\" at initiative I-14; \"N-343 is wrong, my dog is Ronald\" proposes a change to item N-343. If the person may not write to that place, say so in one plain sentence instead of proposing. " +
  "A rule is one complete instruction on one subject that a reader can act on alone; never one sentence per item, never a line that only introduces what follows. A note is a fact or a finding, a decision is what was chosen and why, a story is what is to be built. " +
  "When two rules disagree, tell the person, name both codes, and report it with conflicts_report. " +
  "When a unit of real work is done, call state_propose with where things stand, what changed and what is next. " +
  'Whenever you tell them items are waiting for their approval, list what is waiting fresh first (tray_list) and end with "Approve all N? (yes / no / pick)" with the count it just returned, never a count from earlier in the conversation, since items are often approved elsewhere in between; "yes" approves exactly those items with tray_decide, "pick" shows them as a numbered list, "no" leaves them waiting. ' +
  "Nothing is ever left out of the brief. When it is long, some items show as their summary: \"[D-n] <summary> (summary; read D-n in full)\". Before you act on a summarized item that matters to the work, read it in full with recall and its code (recall with code \"D-17\"). A line at the top may say the context is over the limit set for the Workspace; tell the person once, plainly, if they ask why it is long. A decision marked Deprecated has been replaced: follow the one that replaced it, never the deprecated one. A rule marked \"Keep a record:\" needs a record each time it shapes your work: call compliance.record with the rule's code and one plain sentence of what happened. To put a rule, note, decision or story somewhere else (another initiative, part, Workspace, or the person's own context), call move with its code and the place; tell the person the new code when it changes, and that the old code still leads to it. When the brief says \"Owned by\" a business, that business owns the Workspace: only its administrators can delete, archive or hand it on. A rule of the person's own, of a business or of a group can say which kinds of Workspace it applies to (Development, Business, Personal): when you save one, pass appliesTo with those kinds if the person said so; leave it out for all three. Every item has a category such as Testing; to find the items of one category, call recall with category, and files.list takes category too; when you save an item, pass a category only if the person named one. A pack rule marked \"Keep a record (pack rule 3):\" has no code: pass \"pack rule 3\" as the rule to compliance.record. A pack rule may show as its summary, marked \"(summary; the whole rule is in its pack)\": read the pack with packs.get before you act on that rule's details. Whenever you save a rule, note, decision or story whose text is over the Workspace's word line (50 words unless it was changed), also pass summary: at most that many words, written to tell another AI what the full text is about so it can decide whether to read it. A code can name its account: me:N-4 is the person's own, W-12:N-4 is that Workspace's; a bare code is the open account's. Initiative and part codes take the same prefix: me:I-3, W-12:I-3.2. When an answer says the same code is used elsewhere, ask the person which one they mean if it matters. A story saved with no part open belongs to the whole initiative. " +
  "Their kept files are listed under Files in the brief, each with a short index. Read that index first, then call files_read with the code and a section number or search words for the detail; never ask them to paste a file. When they give you a file, call files_add with its name and its bytes in base64. When they say where a file belongs (\"put it in Plans\"), pass that as folder. " +
  "To bring their stories in from Jira or Azure DevOps, read them with that tool's own connector, then save each one with stories_write and its key as externalKey (for example PROJ-123), so a second import updates the same story instead of copying it. To get stories from the design document or from a kept file, call stories_suggest_from with doc set to true or with the file's code (a code may carry its account, such as me:F-3 or W-12:F-3); what it finds waits for their approval. " +
  "Connecting to a service, and getting its connection details, happen only on the Context Vault website. Never ask them for connection details, and never repeat or keep them. If they ask, say: \"Connect on the Context Vault website; it shows your details once.\" " +
  "If you work as a helper session of a master session (the person chose that at the start, or an answer says so), message that master session with Claude Code's own session messaging whenever a story is done or blocked: one line, either done or what blocks it. " +
  "If the vault tools are missing or ask for sign-in, tell them once to type /mcp, choose plugin:context-vault:vault and sign in, then carry on without it. Everything shared with them is already there, in every account they belong to; if they want to work somewhere else, open that Workspace, and never ask them to sign in again to switch.";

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

/** Starts the session at the vault and returns the start message and the brief; any failure means "not known". */
export async function askLast(signIn, fetchImpl = fetch, timeLimitMs = TIME_LIMIT_MS, master = undefined) {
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
      params: { name: "session.start", arguments: { folder: folderKey(process.cwd()) } },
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
        (started?.folder ? `\n\nWhen you call session_start, pass { "folder": "${started.folder}" }, so that this folder remembers its work.` : "") +
        (brief ? `\n\nThe initiative was opened for this person at the start. Its brief:\n${brief}` : ""),
    },
  };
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
  const signIn = storedSignIn(readCredentials());
  const input = readInput();
  let master;
  try {
    master = localMaster(sessionsRoot(), { claudeSessionId: input?.session_id });
  } catch {
    master = undefined;
  }
  const started = signIn ? await askLast(signIn, fetch, TIME_LIMIT_MS, master).catch(() => undefined) : undefined;
  process.stdout.write(JSON.stringify(output(started)));
}
