---
name: cv-update-data-graph
description: Update the data graph of a database or Fabric semantic model in Context Vault (CV). Use when the person asks to update the data graph.
---

Use the `cv-update-data-graph` prompt of the Context Vault MCP server and pass the person's text as its argument. Follow what that prompt says.

If the server's prompt is not available, say Context Vault is not connected and stop.

If the person's text names a merged branch, pass that branch name to `graph.write` as `mergedBranch` when it is present. A data graph has no branch files, so Context Vault ignores it there.
