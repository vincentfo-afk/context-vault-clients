# Context Vault for Claude Code

Connects Claude Code to your Context Vault (CV), so every session knows your rules, your decisions and where your work stands.

## Install

You need Claude Code and your CV address. Copy the address from **Connect an AI tool** in CV. It ends in `/mcp`.

In a terminal:

1. `claude plugin marketplace add vincentfo-afk/context-vault-clients`
2. `claude plugin install context-vault@context-vault --config address=<your address>`
3. Start Claude Code, type `/mcp`, choose **plugin:context-vault:vault** and sign in. Your browser opens for this.

You do this once. It then works in every folder.

## What you will see

- **At the start:** before you type, it says which work it is continuing, or asks what you are working on today the first time. For a small question it just answers.
- **`/cv-approve`:** shows everything waiting for your approval, with design changes marked. You approve all of it, or pick items one by one. If the short form is taken by another command, type `/context-vault:cv-approve`.
- **After real work:** if several files changed and nothing was recorded, Claude is reminded once to suggest where things stand. Nothing is saved as yours until you approve it.

## What it does on your computer

- The plugin holds no password, key or token. Claude Code keeps your sign-in.
- The reminder reads this session's record on your computer to count changed files. It sends nothing anywhere.
- The reminder needs Node.js. Without it, Claude Code may show a hook error after a reply; everything else still works.

## Check, change or remove

- `claude mcp list` shows whether the vault is connected.
- `claude plugin install context-vault@context-vault --config address=<new address>` changes the address. Restart Claude Code after it.
- `claude plugin uninstall context-vault@context-vault` removes it. To end the connection as well, open **Connect an AI tool** in CV and choose **Disconnect**. A connection stops within 15 minutes.
