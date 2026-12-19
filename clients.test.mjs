import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const EXACT = "Show the start text exactly, word for word and line for line, as one block";
const files = {
  cursor: new URL("./cursor/.cursor/rules/context-vault.mdc", import.meta.url),
  codex: new URL("./codex/AGENTS.md", import.meta.url),
};

for (const [name, url] of Object.entries(files)) {
  test(`the ${name} instructions start with session_start and an exact copy`, () => {
    const text = readFileSync(url, "utf8");
    assert.match(text, /session_start/);
    assert.ok(text.includes(EXACT));
    assert.match(text, /never ask|never asked/i);
  });
}

test("the cursor rule keeps valid frontmatter", () => {
  const text = readFileSync(files.cursor, "utf8");
  assert.match(text, /^---\r?\n[\s\S]*alwaysApply: true\r?\n---\r?\n/);
});

test("the codex config and the cursor file name Context Vault's own address", () => {
  const text = readFileSync(new URL("./codex/config.toml", import.meta.url), "utf8");
  assert.match(text, /^\[mcp_servers\.context-vault\]\r?\nurl = /);
  assert.ok(text.includes('url = "https://mcp.contextvault.fournieradvisors.com/mcp"'));
  const cursor = JSON.parse(readFileSync(new URL("./cursor/.cursor/mcp.json", import.meta.url), "utf8"));
  assert.equal(cursor.mcpServers["context-vault"].url, "https://mcp.contextvault.fournieradvisors.com/mcp");
});
