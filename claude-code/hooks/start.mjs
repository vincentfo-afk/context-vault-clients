import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const SERVER = "plugin:context-vault:vault";
export const ASK = "Context Vault: what are you working on today?";
export const TIME_LIMIT_MS = 6_000;

export const INSTRUCTIONS =
  "This person uses Context Vault (CV), which keeps their rules, decisions and progress between sessions. Its tools come from the server named vault. " +
  "Talk to them in plain everyday words, as to someone who is not at home with computers. Never say role, master, worker, spec, brief, tray, scope, token, MCP or an id to them, and never ask them something the tools can tell you. " +
  "Whenever you offer choices, number them, and take a bare number as a full answer. " +
  "On their first message: if it is a small question that needs no history, just answer it. Otherwise call initiatives_list first. " +
  "If they were shown a numbered list at the start (below), a bare number picks from it; Something new means call initiatives_create after asking what it is called. " +
  "If their message names one of their initiatives, open that one. Else, if one is marked lastSelected, open it without asking. Else show their initiatives as a numbered list by label, grouped by platform when there are several, with Something new last, and let them pick. " +
  "Open an initiative by calling initiatives_select with its id and nothing else. If what it returns lists parts of the initiative (its components or areas, named by the initiative's levelLabel), show one numbered list and let them pick: 1. The whole initiative, then each part as label word and name, for example Component: Order page. The whole initiative: carry on as opened. A part: call specs_open with that part. If it lists no parts, go straight in without a question. If the list from initiatives_list names the only parts they may work on, show those parts the same way and open the one they pick. " +
  "Then tell them in one plain sentence what you opened, read what it returns before anything else, and do what they asked. " +
  "When a unit of real work is done, call state_propose with where things stand, what changed and what is next. When something waits for their approval, say so once and mention /cv-approve. " +
  "If the vault tools are missing or ask for sign-in, tell them once to type /mcp, choose vault and sign in, then carry on without it.";

/** The numbered start list: the remembered initiative first, the others by platform, then Something new. */
export function menu(listed) {
  const all = [
    ...(listed?.initiatives ?? []),
    ...(listed?.platforms ?? []).flatMap((platform) => platform?.initiatives ?? []),
  ].filter((item) => typeof item?.label === "string");
  if (all.length === 0) return undefined;
  const last = all.find((item) => item.lastSelected === true);
  const others = all.filter((item) => item !== last).map((item) => item.label);
  const lines = [...(last ? [`Continue with ${last.label}`] : []), ...others, "Something new"].map((text, index) => `${index + 1}. ${text}`);
  const head = last
    ? `Context Vault: type a number, or just start, and you carry on with ${last.label}.`
    : "Context Vault: what are you working on today? Type a number.";
  return [head, ...lines].join("\n");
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

/** Asks the vault which initiative was open last; any failure means "not known". */
export async function askLast(signIn, fetchImpl = fetch, timeLimitMs = TIME_LIMIT_MS) {
  const signal = AbortSignal.timeout(timeLimitMs);
  let session;
  const auth = { authorization: `Bearer ${signIn.token}` };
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
      params: { name: "initiatives.list", arguments: {} },
    }, signal);
    const result = messageOf(answer.text)?.result;
    if (!result || result.isError) return undefined;
    const listed = result.structuredContent ?? JSON.parse(result.content?.[0]?.text ?? "{}");
    return menu(listed.result ?? listed);
  } catch {
    return undefined;
  } finally {
    if (session) {
      await fetchImpl(signIn.url, { method: "DELETE", headers: { ...auth, "mcp-session-id": session }, signal: AbortSignal.timeout(1_000) }).catch(() => undefined);
    }
  }
}

export function output(shown) {
  return {
    systemMessage: shown ?? ASK,
    hookSpecificOutput: {
      hookEventName: "SessionStart",
      additionalContext: shown ? `${INSTRUCTIONS}\n\nThe person was shown this list at the start:\n${shown}` : INSTRUCTIONS,
    },
  };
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
  const shown = signIn ? await askLast(signIn).catch(() => undefined) : undefined;
  process.stdout.write(JSON.stringify(output(shown)));
}
