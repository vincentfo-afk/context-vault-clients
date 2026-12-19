# Context Vault for AI tools

Context Vault (CV) keeps your rules, your decisions and where your work stands, and gives them to the AI tools you use. You approve what it keeps, so every new session starts where the last one ended.

This repository holds the plugin for Claude Code and the setup files for Cursor and Codex. They connect a tool to your CV. The service itself is not here.

## Before you start

- **A CV account.** Ask the person who told you about CV to invite you. You get an email that says where to sign in. Enter your address there, and a sign-in link comes by email. There is no public sign-up.
- **Your address.** The Claude Code plugin, Cursor and Codex files already carry it. For other tools, open **Set up AI** in CV; the address there ends in `/mcp`.
- **Claude Code**, tried with version 2.1.351, and Node.js for one small reminder. Without Node.js the rest still works.

## Claude Code

### Install

In a terminal:

```
claude plugin marketplace add vincentfo-afk/context-vault-clients
claude plugin install context-vault@context-vault --config address=YOUR-ADDRESS
```

Put your own address in place of `YOUR-ADDRESS`.

### Sign in

```
claude mcp login plugin:context-vault:vault
```

Your browser opens a page named **Approve an AI tool**. Check that it names Claude Code and shows your email address, then choose **Approve**. You do this once.

### Use it

Start Claude Code in any folder. Before you type, it says which work it is continuing, for example "Context Vault: continuing Home › Garden. Say so if you want something else.", or asks "What are you working on today?" the first time.

Claude suggests rules, lessons and progress as you work. Nothing is kept until you approve it. To see what is waiting, type:

```
/cv-approve
```

You see every suggestion and where it would go, with changes to a design listed apart. Approve all of it, one place, or single items. If another command already uses that name, type `/context-vault:cv-approve`.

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

## If something does not work

- **Claude does not mention CV:** run `claude mcp list`. The line `plugin:context-vault:vault` should say **Connected**. If it says **Needs authentication**, sign in again.
- **The address was wrong or has changed:** run the install command again with the right address, then restart Claude Code.
- **Anything else:** open an issue in this repository. Leave out anything private from your CV.

## What runs on your computer

- **At the start of a session** the plugin prints a short text that tells Claude to use your CV.
- **When Claude finishes a reply** a small script counts the files changed in this session and may remind Claude, once, to record progress. It reads the session's record on your computer and sends nothing anywhere. It needs Node.js.
- **No password, key or token is in these files.** Claude Code keeps your sign-in.

## License

MIT. See [LICENSE](LICENSE). What changed: [CHANGELOG.md](CHANGELOG.md).
