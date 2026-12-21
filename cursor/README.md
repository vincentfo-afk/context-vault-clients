# Context Vault for Cursor

Connects Cursor to your Context Vault (CV), so its agent knows your rules, your decisions and where your work stands. Written from Cursor's own pages on 2026-12-17 and not yet tried in the app.

## Set up

1. Open the file `.cursor/mcp.json` in your home folder. If there is none, copy the one from here. If there is one, add the `context-vault` part to it. It already holds CV's address.
2. Copy `.cursor/rules/context-vault.mdc` into the `.cursor/rules` folder of each project where you want it.
3. Open **Customize** in the sidebar to see the server and turn it on or off. Cursor signs you in through your browser.

Connect once. Your AI tool then sees everything shared with you, in every account you belong to. You never set it up again to switch.

Only if your business runs its own Context Vault and gave you its address (the business administrator finds it on the **Set up AI** page, in the form `https://mcp.contextvault.fournieradvisors.com/mcp/b/{business-address}`): add it to `.cursor/mcp.json` as a second server named `context-vault-harbor` with that address. It shows only that business's work.

## Good to know

- The files hold no password, key or token.
- The rule works per project. For every project at once, open **Customize**, then **Rules**, and paste the text of the rule as a user rule.
- Cursor has no reminder after real work, as Claude Code does. The rule asks the agent to record progress by itself.
- The terminal version reads rules from `.grok/rules/` instead. Copy the rule there as `context-vault.md` if you use it.

Sources: https://docs.grok.com/build/agents-window/mcp and https://docs.grok.com/build/agents-window/rules, where Cursor's documentation address now leads.
