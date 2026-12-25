---
name: sign-off-built-work
description: Check stories and decisions against the code and mark what is really built as Implemented.
argument-hint: "[place code, or item codes]"
---

Use the tools of the Context Vault MCP server (`vault`).

1. Call `skill.run` with the name `sign-off-built-work`. Pass any inputs the person gave as `name: value` pairs.
2. Follow what it returns.

If the server is not connected, say Context Vault is not connected and stop.
