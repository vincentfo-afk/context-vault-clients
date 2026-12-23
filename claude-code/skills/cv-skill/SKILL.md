---
name: cv-skill
description: Run a skill published in Context Vault (CV) by its name, or list the skills available. Use when the person types /cv-skill, with a skill name first and any inputs after it.
---

Use the tools of the Context Vault MCP server (`vault`).

1. The person's first word is the skill's name. Any inputs they gave after it are `name: value` pairs.
2. If they gave a name, call `skill.run` with that name and the inputs as `name: value` pairs. Follow what it returns.
3. If they gave no name, call `skill.list` and show the skills as a numbered list. A bare number picks that skill; then call `skill.run` with its name.

If the server is not connected, say Context Vault is not connected and stop.
