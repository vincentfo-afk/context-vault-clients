---
name: approve-suggestions
description: Go through what is waiting for your approval.
argument-hint: "[place] [mode: settle]"
---

Review what is waiting for the person's approval in CV, with the tools of the `vault` server. Say "waiting for your approval" to them; never call it a tray, and never say sealed or blob to them.

There are two ways to do this:
- With the person (the usual way): you show them what is waiting and they decide.
- Settle them: you decide every item you can, then tell them what is left. Take this way only when the person asked for it in their own words or wrote "mode: settle".

## With the person

1. Call `tray_list`. Then call it again with `detail: true`, following `nextCursor` until there is none: that gives each item's reason (`why`), the items it rests on with their current text, its fix, and what can be done with it (`canDo`). Match the two answers by id.
2. If nothing is waiting, say "Nothing is waiting for you." and stop.
3. Show them everything as a tree, in this order: them or their company, then the company's teams (`groups`), then Workspace, then initiative, then its components or areas. Use the word in the initiative's `levelLabel` for that last level, and never say "spec". One numbered line per item: its text, then who suggested it (`by`) and how long ago (`at`). Show each item's code (`code`) after its text. Do not merge items or leave any out. Each waiting item shows where it will apply; say so, and tell the person they may say "approve R-14 at the Workspace" to place it elsewhere.
4. Under each place keep three separate lists, each in the order it came, and leave out an empty one. First "Rules": items whose `target` is `note` (or `context`) and `kind` is `rule`. Then "Notes": the other items whose `target` is `note` (or `context`). Then "Decisions": items whose `target` is `design`.
5. Show the items under `mechanical` last, under "Tidy-ups", with "Tidying up. The meaning does not change."
6. An item whose `text` is null is still shown: give its reason and the items it rests on. When its fix is not written yet (`fixPending`), say so and offer to write it with `tray_fix`. Only when the detailed answer names something in `unreadable`, or has no words at all for the item, show it as "Content not available" and say "1 item cannot be read and is left out.", with the real count.
7. Number the items straight through, 1, 2, 3, across every place, so each item has one number. Then offer the choices as a numbered list that goes on after the last item, for example: "Type a number: 6. Approve everything shown 7. Approve everything for one place 8. Accept the tidy-ups", and say that typing an item's number lets them approve, edit or reject that item, or dismiss it or choose a side where the item allows that. A bare number is a full answer. "Everything shown" does not include the tidy-ups or the items that cannot be read, nor an item whose `canDo` has no `approve`.
8. Before approving more than one item, ask once and wait for their yes: "Approve 5 items? 2 of them are decisions." Use the real counts, and leave out the second sentence when there are no decisions.
9. Call `tray_decide`, only with an act the item's `canDo` allows.
   - For everything, one place or the tidy-ups: `action` is `approve-all` and `ids` is exactly the codes of the items they said yes to (the id for an item without a code, or whose code another waiting item has too), no more and no fewer.
   - For one item: its code as `itemId` (its id when it has none, or when another waiting item has the same code), and `action` is `approve`, `reject` or `modify`. Say "Edit" to them, never "modify". For `modify`, pass their new wording as `edit`.
   - To dismiss: `items: [{ id, action: "dismiss" }]`.
   - When two items disagree: `items: [{ id, action: "side", side: "first" or "second" }]` for the side that is right. Pass their corrected words for the other item as `edit`; without `edit`, show them the fix that comes back before it is approved.
10. Say what happened: "Approved 3 items." Then report every skipped item. ALREADY_DECIDED: "1 was already decided by someone else and is gone from the list." CHANGED: "1 changed since you read it and stays in the list." Any other reason: "1 could not be approved and stays in the list." Never say everything was approved when something was skipped.
11. A decision applies to the text they saw. If an item is CHANGED, call `tray_list` again, show them the new text, and ask them again. Never decide it on their old answer.

If they ask why something was suggested, tell them the reason (`why`) in plain words, with the words of the items it rests on.

Never approve anything they have not seen.

## Settle them

When a place is named (a code such as W-12 or I-3), pass it as `place`.

1. Before the first act, tell them in one line what you will leave alone: what they told you to leave, what the code cannot settle, anything touching money, privacy, security or access where the code is not plain, and anything that removes a place. Then go on.
2. Call `tray_list` with `detail: true`, following `nextCursor` until there is none. If nothing is waiting, say "Nothing is waiting for you." and stop.
3. Call `tray_fix` for every item with no fix written (`fixPending`), at most 12 ids a call, and read what comes back.
4. Read each item whole: its reason, the text of every item it rests on, the fix before and after, both sides. When a text is cut (`cut`), call `tray_get` with its id. When this session has the code, read the code that settles it.
5. Decide with `tray_decide`, many items a call in `items` (at most 50), mixing actions, each only with an act in its `canDo`:
   - A fix that is right: `approve`.
   - A fix that is wrong: `reject`, with one short sentence why in `reason`.
   - Two items that disagree: `side` with the one the code agrees with ("first" or "second"), and the other item's corrected text as `edit`, which also approves it. Without `edit`, read the fix that comes back, then approve or reject it.
   - A flag (`shape` is `flag`): `dismiss` when the item is right. When the item is wrong, correct the item itself first, with the tool that writes it, then `dismiss` the flag.
   - A true repeat or a tidy-up: `approve`.
   - Before you correct an item yourself (the item under a flag, or the other side's text): find every other place that states the same fact, the design section the story belongs to, the other stories of that section and the decisions under them, and correct them in the same step so they agree. Then read the design section again. List any place you could not reach.
   - After an approval that removes, merges or moves an item, or gives it another code: search every story, decision, note and design section for the old code and repoint each hit.
6. Leave, and list: what they excluded; what the code cannot settle; anything touching money, privacy, security or access where the code is not plain; anything that removes a place; and any item they may not decide or that cannot be read. With no code open, settle only repeats, tidy-ups and wording.
7. Never guess. Never decide an item you have not read whole. If a call or an item is refused, do not try it again with changed arguments; list the item.
8. End with the counts: approved, rejected, dismissed, sides chosen, left for them. Then one line for each item left: what it is and why. Do not end with "Approve all N?" here.

Each item may carry a code such as N-343 or I-14. Use a code only when pointing at an item, for example to approve it or to open it; never use codes in your own sentences otherwise. A person may answer with a code; pass it as the id.

Whenever you tell the person that items are waiting for their approval, end with "Approve all N? (yes / no / pick)" with the real count. "yes" approves exactly those N items with tray.decide; "pick" shows them as a numbered list; "no" leaves them waiting. Asked about themselves, their Workspaces or their initiatives, ask Context Vault first, before your own memory, and say where an answer came from when it is not from Context Vault.
