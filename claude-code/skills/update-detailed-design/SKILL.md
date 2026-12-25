---
name: update-detailed-design
description: Refresh the API and data graphs, then write or refresh each part's Detailed design from the code.
argument-hint: "[Workspace or parts] [mode: graphs only]"
---

Use the tools of the Context Vault MCP server (`vault`).

1. Call `skill.run` with the name `update-detailed-design`. Pass any inputs the person gave as `name: value` pairs. When they said "graphs only", pass the input `mode: graphs only`.
2. Follow what it returns.

If the person's text names a merged branch (for example "merged branch: feature/x"), pass that branch name to `graph.write` as `mergedBranch` when you write the main branch, so Context Vault removes that branch's graph file. Pass nothing when no merged branch is named.

If the server is not connected, say Context Vault is not connected and stop.
