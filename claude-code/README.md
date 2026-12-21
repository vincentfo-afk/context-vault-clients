# Context Vault for Claude Code

Connects Claude Code to your Context Vault (CV), so every session knows your rules, your decisions and where your work stands.

## Install

You need Claude Code. The plugin already knows CV's address.

In a terminal:

1. `claude plugin marketplace add vincentfo-afk/context-vault-clients`
2. `claude plugin install context-vault@context-vault`
3. Start Claude Code, type `/mcp`, choose **plugin:context-vault:vault** and sign in. Your browser opens for this.

You do this once. It then works in every folder. At sign-in you choose which account Claude works in: your own, or a business you belong to. You never install it again to switch.

Only if your business runs its own connection and gave you its address (the business administrator finds it on the **Set up AI** page, in the form `https://mcp.contextvault.fournieradvisors.com/mcp/b/{business-address}`): add it as a second connector with `claude mcp add --transport http context-vault-harbor https://mcp.contextvault.fournieradvisors.com/mcp/b/{business-address}`, then sign in through `/mcp`. It shows only that business's work.

## What you will see

- **At the start:** before you type, it says which work it is continuing, or asks what you are working on today the first time. For a small question it just answers.
- **`/cv-approve`:** shows everything waiting for your approval, with decisions marked. You approve all of it, or pick items one by one. If the short form is taken by another command, type `/context-vault:cv-approve`.
- **`/cv-capture-session-context`:** Claude lists what this conversation settled that Context Vault does not hold yet. You strike what you do not want, then choose to create and approve it all, or create it as suggestions that wait for your approval.
- **After real work:** if several files changed and nothing was recorded, Claude is reminded once to suggest where things stand. Nothing is saved as yours until you approve it.

## What it does on your computer

- The plugin holds no password, key or token. Claude Code keeps your sign-in.
- The reminder reads this session's record on your computer to count changed files. It sends nothing anywhere.
- The reminder needs Node.js. Without it, Claude Code may show a hook error after a reply; everything else still works.

## Check, change or remove

- `claude mcp list` shows whether the vault is connected.
- `claude plugin update context-vault@context-vault` gets the newest version. Restart Claude Code after it.
- `claude plugin uninstall context-vault@context-vault` removes it. To end the connection as well, open **Set up AI** in CV and choose **Disconnect**. A connection stops within 15 minutes.
