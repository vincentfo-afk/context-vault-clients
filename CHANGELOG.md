# Changelog

## 0.7.25

- `/approve-suggestions mode: settle` corrects a fact in every place that states it, not only in the item in front of it, and after anything is removed, merged or moved it repoints what still named the old code.

## 0.7.24

- After Claude compresses a long conversation, the session must bring Context Vault's context back before it does anything else. Until then every other tool is refused and the turn cannot end. If Context Vault cannot be reached, the session tells you and goes on.
- Nothing worth keeping is lost in a compression. The summary keeps a list of decisions, rules, findings and open questions that were not saved yet. When its context is back, the session leaves out what Context Vault already holds, finishes its turn, and asks which of the rest to save: all, none, or by number.

## 0.7.23

- `/onboard-built-software` can be run again to catch up with code written since, and there is a new command, `/check-context-against-code`, which checks what Context Vault says against the code.

## 0.7.22

- A session no longer opens the last initiative before you choose. It asks "Personal or Business" first, then lists that business's initiatives by Workspace. Nothing is loaded until something is opened.
- Set `cvStartupFilter` for a solution, to a business's name or `personal`, and its sessions list only that business. In Claude Code it goes in the solution's settings: `"env": { "cvStartupFilter": "Acme" }`. A line `cvStartupFilter = Acme` in CLAUDE.md or a project's instructions does the same.
- Name a place in your first message to skip the menu. `W-1042:I-3.2` opens that component, `W-1042:I-3` that initiative; `W-1042` or a business's name lists its initiatives. A task with no place opens the initiative you used last, and says which.

## 0.7.21

- `/approve-suggestions` can settle what is waiting for you: add `mode: settle`. It reads each suggestion with its reason, checks the code, decides what it can, and lists what it left for you.

## 0.7.20

- Commands show the options they take as you type.

## 0.7.19

- The plugin has six commands, each named by what it does, with no `cv-` in front:
  - `/onboard-built-software`: Bring a product that is already built into Context Vault. Run once per platform.
  - `/sign-off-built-work`: Check stories and decisions against the code and mark what is really built as Implemented.
  - `/update-detailed-design`: Refresh the API and data graphs, then write or refresh each part's Detailed design from the code.
  - `/approve-suggestions`: Go through what is waiting for your approval.
  - `/save-session-context`: Save what this session learned, for your approval.
  - `/run-skill`: Run any other skill published in Context Vault, by name, or list them.
- The old `cv-` names work until 2027-03-25; each says the new name and runs it.
- The post-merge hook now runs `/update-detailed-design graphs only`. If you copied the hook into a repository, copy it again before 2027-03-25.

## 0.7.18

- The readme says what else the start hook sends: a folder key, 16 characters made from a hash of the folder's location (never the location itself), so the folder remembers the work last opened there. Nothing else changes.

## 0.7.17

- When a session starts, the addresses of the repositories in your open folders and the current branch are sent to Context Vault, so it can tell you when a repository has no API graph yet.
- After a merge, the post-merge hook names the merged branch, so Context Vault removes that branch's graph.
- A new generic command, `/cv-skill`, runs any skill published in Context Vault by name (or lists them when you give no name). The plugin holds no skill content; the skills stay in Context Vault.

## 0.7.16

- Two new commands, `/cv-update-api-graph` and `/cv-update-data-graph`, update the API graph and the data graph.

## 0.7.15

- After Claude compresses a long conversation, the plugin tells it to refresh Context Vault's context.

## 0.7.14

- Claude now takes its working instructions for Context Vault from Context Vault itself, so they stay current without a new plugin. Nothing else changes for you.

## 0.7.13

- Claude now writes each rule as one complete instruction on one subject that can be acted on alone, never one line per item and never a line that only introduces what follows.
- Claude keeps notes for facts and findings, decisions for what was chosen and why, and stories for what is to be built.

## 0.7.12

- Connect once. Your AI tool then sees everything shared with you, in every account you belong to. You no longer choose an account when you sign in, and you never sign in again to switch.
- To work in another Workspace, you just open it. Only a business that runs its own Context Vault is added as a second connection, with the address its administrator gave you.
- Claude no longer tells you to sign out and choose another account.

## 0.7.11

- New command /cv-capture-session-context: Claude looks through this conversation for rules, decisions, notes and stories that Context Vault does not hold yet, shows them as a list, and lets you strike any. You then choose to create and approve them all, or create them as suggestions that wait for your approval. Anything already kept is shown as "already kept" and is not made again.
- Where you may not approve, those items are kept as suggestions instead, and Claude says so.

## 0.7.10

- A summary Claude writes follows your Workspace's word line (50 words unless you changed it), no longer a fixed 40 words.
- /cv-verify-story-and-decision-status says that Dreaming may mark each waiting suggestion Agrees or Doubts, with its reason.
- Initiative and part codes can name their account too: me:I-3 is in one of your own Workspaces, W-12:I-3.2 in that Workspace; the same holds for a file code when Claude suggests stories from a file.

## 0.7.9

- New command /cv-verify-story-and-decision-status: Claude checks in your code and tests which decisions and stories are really done, and suggests their state for your approval.
- Claude can suggest stories and decisions from the initiative's design document or a file, and import stories from Jira or Azure DevOps through your own connection, keeping each one's key.
- A code can name its account: me:N-4 is yours, W-12:N-4 is that Workspace's; Claude says which account an item came from and when the same code is used elsewhere.
- Claude can edit the wording or summary of something waiting for approval before you approve it, and give a reason when you reject.
- Claude can say how an item is shown to it: in full, as its summary, or the default.

## 0.7.8

- Claude can save a rule for some kinds of Workspace only (Development, Business, Personal) when you say so.
- Claude can find the items of one category, such as Testing, and files by category.
- Claude records a "Keep a record" pack rule by its number, and reads the whole rule when it shows as a summary.
- Joining a business starts on the website with Connect to a business and your work email.

## 0.7.7

- Claude keeps a record when a rule marked "Keep a record" shapes its work.
- Claude can move a rule, note, decision or story to another initiative, part or Workspace, or to your own space, and tells you the new code; the old one still leads to it.
- Claude knows when a business owns a Workspace: only the business's administrators can delete, archive or hand it on.

## 0.7.6

- Nothing is left out of what Claude reads at the start any more; a long item may show as its short summary, and Claude reads it in full by its code before acting on it.
- When Claude saves a long rule, note, decision or story, it writes a short summary with it.
- Claude follows the decision that replaced an old one, never the old one.

## 0.7.5

- The start of each session is shorter: decisions already in place show on one line, and a section can say how many items it left out.
- Claude reads an item in full, by its code, before acting on one that matters to the work.

## 0.7.4

- Install once. When you sign in you choose which account Claude works in: your own, or a business you belong to. No address to copy.
- A business's own address is only for a second connection, when that business runs one.
- What Claude says to you uses plain everyday words, the same as the Context Vault website.
- A second Claude Code session in the same work can join the first as its helper; each says when its piece is done.

## 0.7.3

- When two rules disagree, Claude tells you, names both, and lets the administrator know.
- Each Claude Code connection still tells Context Vault which computer it is on, so the Set up AI page can show it.
- Notes, Decisions and Rules are named the same way everywhere.

## 0.7.2

- Claude no longer asks you to approve items that were already approved in another session or on the website: it checks what is waiting each time before asking.
- The Set up AI page can show which computer each Claude Code connection is on.

## 0.7.1

- Notes (N-31) replace context items, and decisions are called Decisions; the approval list shows Rules, Notes, then Decisions.

## 0.7.0

- Context Vault has its own address now, and the plugin knows it: you no longer copy or paste an address when you install.
- Cursor and Codex files carry the same address.

## 0.6.3

- Examples in the instructions use a made-up name.

## 0.6.2

- Cursor and Codex now open the same way as Claude Code.
- Each Workspace in the start list is its own heading, and the place is named Workspace first ("You're in My Workspace › General.").

## 0.6.1

- The first answer shows the full start list exactly, with codes.

## 0.6.0

- Give Claude a file (Word, PowerPoint, Excel, PDF or text) and Context Vault keeps it for you, with a short index of what is in it.
- Claude reads the index first and opens only the part it needs; you never have to paste a file in.

## 0.5.0

- Start something new from text you type or a file you give (Word, PDF or text), and add a part to an initiative the same way.
- Delete an initiative or a part after Claude asks you. You can undo it for 30 days on the website.
- Connecting to a service happens on the Context Vault website only. Claude never asks you for connection details.

## 0.4.0

- Items carry short codes such as C-343: you can approve or open something by its code.
- Lists of what waits, search results and notes show plain words.

## 0.3.2

- Each folder remembers its own work: Claude Code opens the initiative you last had open in that folder.
- What you see at the start is plain words only.

## 0.3.0

- The start opens your last work in one call and greets you: "Hi Vince. You're in Garden (Family).", with the numbered list of your Workspaces and initiatives and "<- you are here".
- When something waits for your approval, Claude asks "Approve all N? (yes / no / pick)".
- Claude asks Context Vault first about you and your work, and says where an answer came from when it is not from Context Vault.
- People read "Workspace" everywhere.

## 0.2.0

- Before you type, Claude Code says which work it is continuing, or asks what you are working on today. It opens your last work without asking, and never asks whether you lead it.
- Claude talks in plain words: no technical terms, no questions it can answer itself.

## 0.1.0

First version.

- Claude Code plugin: connects to your Context Vault (CV), opens each session with one question, reminds Claude to record progress, and adds `/cv-approve`.
- Cursor: server settings and a rule for the agent. Not tried in the app yet.
