---
name: cv-verify-story-and-decision-status
description: Check in the code which decisions and stories in Context Vault (CV) are really done, and suggest their state. Use when the person asks to verify, check or update the status of stories and decisions.
---

Check which decisions and stories of the open initiative are really built, with the tools of the `vault` server, and suggest their state. Nothing changes until the person approves your suggestions.

1. Call `verify_story_and_decision_status` with no verdicts. It hands out up to 25 decisions and stories that are not yet Implemented, each with its full text. If the person named a level, pass its code as `scope` (for example I-14 or I-14.2; me:I-14 for one of their own Workspaces, W-12:I-14.2 for another Workspace). If they named items, pass them as `codes`. Add `includeSignedOff: true` only when they ask to recheck items already marked done.
2. For each item, read the code and the tests that should carry it. Search the repository by the item's words, names and acceptance lines; open the files you find; run nothing that changes anything.
3. Decide one verdict per item:
   - Implemented: the code does what the item says, and a test proves it.
   - Partly: some of it is built, or it is built without a test.
   - Not found: you found nothing that does it.
   - Contradicted: the code does something else than the item says.
4. Call `verify_story_and_decision_status` again with `verdicts` (at most 25): for each item its code, the verdict, the evidence (file paths with line numbers, test names) and one plain sentence of what you found. Never give a verdict on an item you did not check.
5. When the answer gives a cursor, call again with that cursor for the next items, and repeat until none remain or the person says stop.
6. Tell the person, in plain words: how many items you checked, how many of each verdict, and that your suggestions wait for their approval on the Approve page. Name the Contradicted and Not found items by code with your sentence; they matter most. After the next Dreaming run each waiting suggestion may also carry Dreaming's mark, Agrees or Doubts, with one sentence of why; the person can filter the Approve page by it. A mark is an opinion, never a decision.

Never say an item is done because its text sounds finished. The code and its tests decide.
