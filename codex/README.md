# Context Vault for Codex

Connects Codex (OpenAI's coding agent, in the terminal or as an extension in your editor) to your Context Vault (CV), so it knows your rules, your decisions and where your work stands. Written from Codex's own pages on 2026-12-18 and not yet tried in the app.

## Set up

1. Open the file `config.toml` in the `.codex` folder of your home folder (`~/.codex/config.toml`). If there is none, create it. Add the lines of `config.toml` from here; they already hold CV's address.
2. Copy `AGENTS.md` from here into the same `.codex` folder as `AGENTS.md`. If you already have one there, add the text to the end of it. It tells Codex to open Context Vault first. To use it for one project only, put the file in that project's main folder instead.
3. Sign in. In a terminal type:

   ```
   codex mcp login context-vault
   ```

   Your browser opens a page named **Approve an AI tool**. Check that it names Codex and shows your email address, then choose **Approve**. You do this once. If the terminal has no browser, add `--no-browser` and follow what it prints.
4. Start Codex again. In the editor extension, open the gear menu, choose **MCP servers**, and choose **Authenticate** beside `context-vault` instead of step 3, then **Restart extension**.

You can also add the server from the terminal instead of step 1: `codex mcp add context-vault --url https://mcp.contextvault.fournieradvisors.com/mcp`.

Connect once. Your AI tool then sees everything shared with you, in every account you belong to. You never set it up again to switch.

Only if your business runs its own Context Vault and gave you its address (the business administrator finds it on the **Set up AI** page, in the form `https://mcp.contextvault.fournieradvisors.com/mcp/b/{business-address}`): add it as a second server with `codex mcp add context-vault-harbor --url https://mcp.contextvault.fournieradvisors.com/mcp/b/{business-address}` and sign in with `codex mcp login context-vault-harbor`. It shows only that business's work.

## Good to know

- The files hold no password, key or token. Sign-in is the default for a server with an address; no `auth` line is needed.
- Codex reads `AGENTS.md` once when it starts. After a change, start Codex again.
- Codex has no start hook, so the instructions in `AGENTS.md` make it open Context Vault on your first message. Without them Codex does not know about Context Vault.
- The editor extension, the terminal and the desktop app share the same `config.toml`.

Sources: https://learn.chatgpt.com/docs/extend/mcp?surface=cli (reached from https://developers.openai.com/codex/mcp) and https://learn.chatgpt.com/docs/agent-configuration/agents-md (reached from https://developers.openai.com/codex/guides/agents-md).
