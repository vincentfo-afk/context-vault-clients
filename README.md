# Context Vault for AI tools

Context Vault (CV) keeps your rules, your decisions and where your work stands, and gives them to the AI tools you use. You approve what it keeps, so every new session starts where the last one ended.

This repository holds the plugin for Claude Code and the setup files for Cursor and Codex. They connect a tool to your CV. The service itself is not here.

## Before you start

- **A CV account.** Ask the person who told you about CV to invite you. You get an email that says where to sign in. Enter your address there, and a sign-in link comes by email. There is no public sign-up.
- **No address to copy.** The Claude Code plugin, Cursor and Codex files already carry CV's address. For other tools, open **Set up AI** in CV; the address there ends in `/mcp`.
- **Claude Code**, tried with version 2.1.351, and Node.js for one small reminder. Without Node.js the rest still works.

## Claude Code

### Install

In a terminal:

```
claude plugin marketplace add vincentfo-afk/context-vault-clients
claude plugin install context-vault@context-vault
```

### Sign in

Start Claude Code, type `/mcp`, choose **plugin:context-vault:vault** and sign in. Your browser opens a page named **Approve an AI tool**. Check that it names Claude Code and shows your email address, then choose **Approve**.

Connect once. Your AI tool then sees everything shared with you, in every account you belong to. It works in every folder, and you never connect again to switch.

To join your company's business, open the Context Vault website, choose **Connect to a business**, enter your work email address and choose **Next**. Your company decides how you get in: its own sign-in, or a code sent to that address, and sometimes an administrator's approval. If your company is not on Context Vault yet, the page offers to create the business. If you cannot use your company's sign-in, ask an administrator for an invitation link.

Only if your business runs its own Context Vault and gave you its address (the business administrator finds it on the **Set up AI** page, in the form `https://mcp.contextvault.fournieradvisors.com/mcp/b/{business-address}`): add it as a second connector with `claude mcp add --transport http context-vault-harbor https://mcp.contextvault.fournieradvisors.com/mcp/b/{business-address}`, then sign in through `/mcp`. It shows only that business's work.

### Use it

Start Claude Code in any folder. Before you type, it says which work it is continuing, for example "Context Vault: continuing Home › Garden. Say so if you want something else.", or asks "What are you working on today?" the first time.

Claude suggests rules, notes, decisions and where your work stands as you go. Nothing is kept until you approve it. To see what is waiting, type:

```
/approve-suggestions
```

You see every suggestion and where it would go, with decisions marked. Approve all of it, one place, or single items. If another command already uses that name, type `/context-vault:approve-suggestions`.

### Commands

- **`/onboard-built-software`:** Bring built software into Context Vault, or catch up with code written since.
- **`/sign-off-built-work`:** Check stories and decisions against the code and mark what is really built as Implemented.
- **`/update-detailed-design`:** Refresh the graphs and Detailed designs of the parts you name. Onboarding does this too.
- **`/check-context-against-code`:** Check what Context Vault says against the code, statement by statement.
- **`/approve-suggestions`:** Go through what is waiting for your approval.
- **`/save-session-context`:** Save what this session learned, for your approval.
- **`/run-skill`:** Run any other skill published in Context Vault, by name, or list them.

The old `cv-` names work until 2027-03-25.

### Update

```
claude plugin marketplace update context-vault
claude plugin update context-vault@context-vault
```

Restart Claude Code afterwards.

### Uninstall

```
claude plugin uninstall context-vault@context-vault
claude plugin marketplace remove context-vault
```

This removes the plugin from your computer. To end the access as well, open **Set up AI** in CV and choose **Disconnect**. The tool stops within 15 minutes.

## Cursor

See [cursor/README.md](cursor/README.md). These files are written from Cursor's documentation and have not been tried in the app yet.

## Codex

See [codex/README.md](codex/README.md). It sets up Codex with a `config.toml` entry, a sign-in with `codex mcp login context-vault`, and an `AGENTS.md` that makes Codex open Context Vault first. These files are written from Codex's documentation and have not been tried in the app yet.

## Bringing in stories

To bring stories from Jira or Azure DevOps into CV, ask your AI tool to read them with its own Jira or Azure DevOps connection and save each one in CV with its key (for example PROJ-123). Saving the same key again updates that story instead of making a copy, and each new story notes where it came from. To get stories from your design document or from a file kept in CV, ask the tool to suggest stories from it; what it finds waits on the Approve page for you.

## If something does not work

- **Claude does not mention CV:** run `claude mcp list`. The line `plugin:context-vault:vault` should say **Connected**. If it says **Needs authentication**, sign in again.
- **Claude does not show the work of one of my businesses:** you connect once, and Claude then sees everything shared with you, in every account you belong to. To work in another Workspace, ask Claude to open it. Only a business that runs its own Context Vault is added as a second connection, with the address its administrator gave you (see **Sign in**).
- **Anything else:** open an issue in this repository. Leave out anything private from your CV.

## What runs on your computer

- **At the start of a session** the plugin prints a short text that tells Claude to use your CV.
- **When Claude finishes a reply** a small script counts the files changed in this session and may remind Claude, once, to record progress. It reads the session's record on your computer and sends nothing anywhere. It needs Node.js.
- **No password or key is in these files.** Claude Code keeps your sign-in.

## License

MIT. See [LICENSE](LICENSE). What changed: [CHANGELOG.md](CHANGELOG.md).
