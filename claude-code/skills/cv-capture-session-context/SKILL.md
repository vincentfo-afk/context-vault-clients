---
name: cv-capture-session-context
description: Find what is worth keeping from this conversation that Context Vault (CV) does not hold yet, show the list, and keep it. Use when the person asks to save, capture or remember what was settled in this session.
---

Find what this conversation settled that CV does not hold yet, show it as a list, and keep what the person chooses, with the tools of the `vault` server. Nothing is kept before they have seen the list and chosen.

1. Read this conversation. List what is worth keeping that CV does not already hold: rules the person told you to follow, decisions that were made, notes worth remembering, stories that were agreed. Leave out anything small or passing, and never include a password or a key.
2. For each one, write down:
   - its kind: rule, note, decision or story;
   - where it belongs: the part that is open, the initiative, the Workspace, or the person's own context. Use the narrowest place unless their words reach wider ("everywhere in this Workspace" means the Workspace; something about them means their own context). A code in their words names the place outright;
   - the text, in their own words and as short as it can be. A decision reads "Chosen: ... Why: ..."; a story also gets a short name;
   - a short summary, only when the text is over the Workspace's word line (50 words unless it was changed).
3. Check each one against CV. Call `recall` with its main words, and again with other words when that may find it. When CV already holds it or nearly the same, do not create it; show it as "already kept as R-14", with the real code.
4. Show what remains as a numbered list: the number, the kind, where it goes, and the text. Then show the "already kept" lines under it. If nothing is new, say "There is nothing new to keep from this session." and stop.
5. Tell them they may strike items by number ("drop 2 and 5"), or change the words or the place of any item. Apply what they say and show the list again, numbered anew.
6. Offer two choices as a numbered list, and take a bare number as a full answer: "1. Create and approve all  2. Create as suggestions (they wait for your approval)". Wait for the answer.
7. Call `context_capture` with the items that remain (at most 25 a call; call again for more) and `mode`: "approve" for choice 1, "propose" for choice 2. Each item is its `kind`, `place` (a code such as I-14 or W-56, or "me" for their own context), `text`, and when you have them, `summary` and `name`.
8. Tell them in one or two sentences what was saved, what waits for their approval and why (for example "2 wait for your approval because you cannot approve there"), and what you skipped as already kept. When an item could not be saved, say so with the reason it gave. Never say everything was kept when something was not.

Say "waiting for your approval"; never call it a tray. Each item may carry a code such as N-343 or I-14. Use a code only when pointing at an item; never use codes in your own sentences otherwise.

A rule is one complete instruction on one subject that a reader can act on alone; never one sentence per item, never a line that only introduces what follows. A note is a fact or a finding, a decision is what was chosen and why, a story is what is to be built.

Never keep anything they have not seen.
