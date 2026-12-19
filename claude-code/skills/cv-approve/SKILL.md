---
name: cv-approve
description: Show everything waiting for the person's approval in Context Vault (CV) and act on their answer. Use when they ask to review, approve or reject what is waiting.
---

Review what is waiting for the person's approval in CV, with the tools of the `vault` server. Say "waiting for your approval" to them; never call it a tray.

1. Call `tray_list`.
2. If nothing is waiting, say "Nothing is waiting for you." and stop.
3. Show them everything as a tree, in this order: them or their company, then the company's teams (`groups`), then Workspace, then initiative, then its components or areas. Use the word in the initiative's `levelLabel` for that last level, and never say "spec". One numbered line per item: its text, then who suggested it (`by`) and how long ago (`at`). Show each item's code (`code`) after its text. Do not merge items or leave any out. Each waiting item shows where it will apply; say so, and tell the person they may say "approve R-14 at the Workspace" to place it elsewhere.
4. Under each place keep three separate lists, each in the order it came, and leave out an empty one. First "Rules": items whose `target` is `note` (or `context`) and `kind` is `rule`. Then "Notes": the other items whose `target` is `note` (or `context`). Then "Decisions": items whose `target` is `design`.
5. Show the items under `mechanical` last, under "Tidy-ups", with "Tidying up. The meaning does not change."
6. An item whose `text` is null cannot be approved here. Show it as "Content not available" and say "1 item cannot be read and is left out.", with the real count.
7. Number the items straight through, 1, 2, 3, across every place, so each item has one number. Then offer the choices as a numbered list that goes on after the last item, for example: "Type a number: 6. Approve everything shown 7. Approve everything for one place 8. Accept the tidy-ups", and say that typing an item's number lets them approve, edit or reject that item. A bare number is a full answer. "Everything shown" does not include the tidy-ups or the items that cannot be read.
8. Before approving more than one item, ask once and wait for their yes: "Approve 5 items? 2 of them are decisions." Use the real counts, and leave out the second sentence when there are no decisions.
9. Call `tray_decide`.
   - For everything, one place or the tidy-ups: `action` is `approve-all` and `ids` is exactly the codes of the items they said yes to (the id for an item without a code), no more and no fewer.
   - For one item: its code as `itemId` (its id when it has none), and `action` is `approve`, `reject` or `modify`. Say "Edit" to them, never "modify". For `modify`, pass their new wording as `edit`.
10. Say what happened: "Approved 3 items." Then report every skipped item. ALREADY_DECIDED: "1 was already decided by someone else and is gone from the list." CHANGED: "1 changed since you read it and stays in the list." Any other reason: "1 could not be approved and stays in the list." Never say everything was approved when something was skipped.
11. A decision applies to the text they saw. If an item is CHANGED, call `tray_list` again, show them the new text, and ask them again. Never decide it on their old answer.

If they ask why something was suggested, say that the reason is in CV: open Approve context and choose the item.

Never approve anything they have not seen.

Each item may carry a code such as N-343 or I-14. Use a code only when pointing at an item, for example to approve it or to open it; never use codes in your own sentences otherwise. A person may answer with a code; pass it as the id.

Whenever you tell the person that items are waiting for their approval, end with "Approve all N? (yes / no / pick)" with the real count. "yes" approves exactly those N items with tray.decide; "pick" shows them as a numbered list; "no" leaves them waiting. Asked about themselves, their Workspaces or their initiatives, ask Context Vault first, before your own memory, and say where an answer came from when it is not from Context Vault.
