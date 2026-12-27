---
name: check-context-against-code
description: Check what Context Vault says against the code, statement by statement.
argument-hint: "[place] [focus: all]"
---

Use the tools of the Context Vault MCP server (`vault`).

1. Call `skill.run` with the name `check-context-against-code`. Pass any inputs the person gave as `name: value` pairs.
2. Follow what it returns.

If the server is not connected, say Context Vault is not connected and stop.
