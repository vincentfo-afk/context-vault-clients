# Context Vault for Claude Code

Connects Claude Code to your Context Vault (CV), so every session knows your rules, your decisions and where your work stands.

## Install

You need Claude Code. The plugin already knows CV's address.

In a terminal:

1. `claude plugin marketplace add vincentfo-afk/context-vault-clients`
2. `claude plugin install context-vault@context-vault`
3. Start Claude Code, type `/mcp`, choose **plugin:context-vault:vault** and sign in. Your browser opens for this.

Connect once. Your AI tool then sees everything shared with you, in every account you belong to. It works in every folder, and you never connect again to switch.

Only if your business runs its own Context Vault and gave you its address (the business administrator finds it on the **Set up AI** page, in the form `https://mcp.contextvault.fournieradvisors.com/mcp/b/{business-address}`): add it as a second connector with `claude mcp add --transport http context-vault-harbor https://mcp.contextvault.fournieradvisors.com/mcp/b/{business-address}`, then sign in through `/mcp`. It shows only that business's work.

## What you will see

- **At the start:** it asks whose work this is, Personal or one of your businesses, then lists that business's initiatives by Workspace. Nothing is loaded until something is opened. For a small question it just answers.
- **To skip the menu:** name the place in your first message, for example `W-1042:I-3.2 fix the login page`. Copy the address from the page in Context Vault. A Workspace (`W-1042`) or a business's name lists its initiatives. A task with no place opens the initiative you used last, and says which.
- **After real work:** if several files changed and nothing was recorded, Claude is reminded once to suggest where things stand. Nothing is saved as yours until you approve it.

## Keep a folder to one business

If a folder is always for one business, set `cvStartupFilter` in its `.claude/settings.json`:

```json
{ "env": { "cvStartupFilter": "Acme" } }
```

Use the business's name as Context Vault shows it, or `personal`. Sessions there skip the first question and list only that business. You can still name another place yourself. A line `cvStartupFilter = Acme` in the folder's CLAUDE.md does the same.

## Commands

- **`/onboard-built-software`:** Bring built software into Context Vault, or catch up with code written since.
- **`/sign-off-built-work`:** Check stories and decisions against the code and mark what is really built as Implemented.
- **`/update-detailed-design`:** Refresh the graphs and Detailed designs of the parts you name. Onboarding does this too.
- **`/check-context-against-code`:** Check what Context Vault says against the code, statement by statement.
- **`/approve-suggestions`:** Go through what is waiting for your approval.
- **`/save-session-context`:** Save what this session learned, for your approval.
- **`/run-skill`:** Run any other skill published in Context Vault, by name, or list them.

As you type a command, Claude Code shows the options it takes. If you leave out one the skill needs, the skill asks you for it.

If another command already uses a short name, type it with the plugin's name, for example `/context-vault:approve-suggestions`. The old `cv-` names work until 2027-03-25.

## What it does on your computer

- The plugin holds no password or key. Claude Code keeps your sign-in.
- When a session starts in a git folder, it sends Context Vault the addresses of that folder's git remotes, with any sign-in part removed, and the name of the current branch, so Context Vault can tell you when a repository has no API graph yet. It sends no file, no file name and no folder path.
- When `cvStartupFilter` is set, that name is sent with the start.
- At every session start it also sends a folder key: 16 characters made from a hash of the folder's location, never the location itself, so the folder remembers the work last opened there.
- The reminder reads this session's record on your computer to count changed files. It sends nothing anywhere.
- After Claude compresses a long conversation, the plugin refuses every other tool until Context Vault's context is back. For that it keeps one small file for each session on your computer, with the address of the place that session has open, for two weeks. If the reload keeps failing, it asks Context Vault's address for any answer, sending nothing about you, and then lets the session go on.
- The reminder needs Node.js. Without it, Claude Code may show a hook error after a reply; everything else still works.

## Keep the graphs current on a merge (optional)

To refresh the API and data graphs whenever a merge lands on its default branch, copy the plugin's `hooks/post-merge` into that repository as `.git/hooks/post-merge` and make it executable (`chmod +x .git/hooks/post-merge`). After a merge on the default branch (what `origin/HEAD` names, else `main`), the hook runs `claude -p "/update-detailed-design graphs only"` in the background and writes its output to `.git/cv-graph-update.log`; if the `claude` command is not installed it prints one line telling you to run `/update-detailed-design graphs only` yourself. On any other branch it does nothing, it never blocks the merge, and it prints no secrets.

## Check, change or remove

- `claude mcp list` shows whether the vault is connected.
- `claude plugin update context-vault@context-vault` gets the newest version. Restart Claude Code after it.
- `claude plugin uninstall context-vault@context-vault` removes it. To end the connection as well, open **Set up AI** in CV and choose **Disconnect**. A connection stops within 15 minutes.
