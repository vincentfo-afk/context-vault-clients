---
name: cv-update-api-graph
description: Update the API graph of the repositories the person has open in Context Vault (CV). Use when the person asks to update the api graph.
---

Use the `cv-update-api-graph` prompt of the Context Vault MCP server and pass the person's text as its argument. Follow what that prompt says.

If the server's prompt is not available, say Context Vault is not connected and stop.

If the person's text names a merged branch (for example "merged branch: feature/x"), pass that branch name to `graph.write` as `mergedBranch` when you write the main branch, so Context Vault removes that branch's graph file. Pass nothing when no merged branch is named.
