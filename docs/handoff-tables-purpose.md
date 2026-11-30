# Hand-over: Salt Admin's tables, purposeful redesign (Stage 2 redo), 01 Dec 2026

From the session "Fixing Stock by Book Cutoff" (local_66cf3deb), handed over at 548k of context (his 300k rule).

## The task and where it stands
His ask (01 Dec 2026): Stock by book on Salt Admin's Needs you is cut off on a laptop. Three stages, a pause for his go after each:
1. Show the problem on every device. DONE (page `docs/fix-stock-by-book.html`, artifact https://claude.ai/artifact/2RhyLjjb8ZDzCroTkXXEmm).
2. Propose the fix in canvas and in code; Fable plans at the start. DONE ONCE, now being REDONE on his three canvas comments (below).
3. Build, commit, push to deploy; Fable reviews at the end. Waits for his go after Stage 2.

Stage 2 as first proposed (still valid underneath): Ambient 0.7.47 adds `.amb-room` (a wrapper that re-declares the `amb` container, so a stack table lays out by the room it stands in), `.amb-room--late` (stacks 6rem sooner), the gap after any figure (G22 widened), a stacked meter centred on its label. Measured: nothing cut at any of nine sizes.

## His three comments on the canvas (reply in EACH thread when the redesign is drawn; leave them unresolved)
Canvas (Design type, Ambient installed): https://claude.ai/artifact/J3eL9LivPJophCYBdvRTSs (also addressed as https://claude.ai/code/artifact/8a09d9a8-accd-4a1e-93ca-46e073a72914). Use the ArtifactComments tool (load it with ToolSearch) to reply.
1. Thread `102d13cb-be11-415a-8040-525181c123aa`, on Stock by book's phone shot after the fix: "The phone's stock by books is relatively ugly and looks like reading a textbook. This monotonous design should not be the core principle of Ambient. The use of pills, buttons and bars are random, and the idea is purposeful design. What is being presented, what is the message, what is the best way to present it, and then how to design them so that it conveys its impact. These are the questions to be asked, when designing them. When you have the answer, redesign on all sizes."
2. Thread `c2f902a8-1865-4844-8c52-74f737ce3d1f`, on the associates at 960 after the fix (stacked lines): "Same comments as before."
3. Thread `14baf7bc-1c78-4697-b973-0a004444a035`, on the Ledger check after the fix: "The tables have the same exact column headers. Then, they should not have different widths, it does not make sense, and is not aligned. Remember, purposeful design. Applies throughout and entirely across Ambient."
Each thread already holds a short interim reply from the first session (the four answers and that the redesign follows).

## Fable's plan for the redesign (planned at high, read only; build this)

### A. Stock by book: a status list, one row a book, every size
Four answers: (1) five books, each with a state the Desk judged (`restockLight`, `engine/position.mjs` 1265-1273: cover 3 d or under amber, 7 d or under yellow), its count, its next lot. (2) Which book runs out before more arrives, so he buys, chases a lot, or stops promising; the Insight counts them, this section says which and when. (3) A status list worst first, not a table (nobody reads down five rows of columns); today's columns also mislead: served `free` is shelf less paid-ahead and `commit` is paid-ahead plus agreed (`tools/book.mjs` 268, `commitments`), so Shelf 7.5, Agreed 2.5, Free 7.5 reads as a failed sum. (4) One device per meaning: the state one toned word, the count the one large figure, time the one bar on a fixed four-week scale.
Row: Ambient's `amb-row amb-row--meter` in `amb-list amb-list--ruled`, the same Row and MarkThumb the Counter's Availability and Rewards draw (`hRow` page.js 6284, `markThumb` 6226, `hMeter` 6499; owner.js already calls `hRow`).
| Element | Means |
|---|---|
| Coin `amb-kind-N` (markThumb) | which book; the only hue |
| Title, ink | the book's name |
| Sub, first word toned (neg, warn, plain, pos) | the light, the Counter's words |
| Sub after the dot | why: `N promised` when commit is at or over the shelf, else `lasts N d` |
| Trail figure | on the shelf, units (the head keeps "Units · measured 01 Dec") |
| Trail caption | next lot `+units · day`; `None on order` unless green |
| Bar `amb-meter--goods` (second ink) | days of cover out of 28; untoned, the word carries the tone |
Today's five: Oil `Out of stock · 30 promised` 0 `+25 · 05 Dec` bar empty; Gas `Low on stock · 1 promised` 1 `+1 · 10 Dec` 2/28; Salt `Low on stock · lasts 3 d` 7.5 `+2.5 · 08 Dec` 3/28; Candy `Selling fast · lasts 9 d` 6 `None on order` 9/28; Rice `Available · 4 wk+` 30, bar full. Dropped: the book pill, the light pill, Free and Agreed, the agreed-of-shelf meter, labels on every line. About 76px a book against 205 (estimate).
Sizes: one list at every size; 768 and 844 held to the 640px column; 960 to 1920 the pane is 264 to 422px, a phone's width. At 264 and 282 the trail must drop under the text, which Ambient's narrow-row rule does only inside an `amb` container under 20rem (`ambient.css` ~2171): keep the `.amb-room` round the list (its rule widens from one stack table to one stack table or one list).
Cost: `drawStockBooks` about 25 lines; `design/site.css` `.nstock .amb-meter` rule goes; `test/admin-stock-light.mjs` `read()` re-aimed to `li[data-book]`, checks 1 and 4 keep, 2 and 3 rewritten, of 21 mutations about 7 retire, 10 re-aim, 4 new (28-day scale, promised rule, no lot on green, no chip). `admin-frame`, `admin-needs-pane`, `admin-needs`, `admin-ac-glance` read only `#nStock`'s id and place.

### B. Associates report card
Four answers: (1) per book, each associate's three streams (bought, sold through them, brought in), their share, the reward in units. (2) Who carries the book, and what reward he owes or soon will; the act is opening the account. (3) A register he compares down: a table where there is room; where not, a brief line a person, never nine labelled lines. (4) Six columns, not nine: counts ride under their money, standing under the code, rank is the order.
Wide table: `Associate | Bought | Sold | Brought in | Share | Reward, units`. Associate: the code as a plain accent control (44px box, no pill), sub `★★★ · Founder` or `Away`; `#rank` dropped (rows arrive in rank order; else sort). Sold sub `4 resales`; Brought in sub `3 people` (`amb-table__sub`); heads in the Counter's words (Brought in, not Introduced). Reward: the meter with `1.5 left · 62%`; earned and taken stay on the account card. ONE table for all books, a group row a book (its chip and count). Narrow (390, 768, and 960 at 680px): brief lines:
```
AB1-XYZ                                  34%
★★★ · Founder
Bought RM 1,240 · Sold RM 3,100 · Brought in RM 800
[bar] 1.5 left · 62%
```
From 1024: the six-column table (the late room probably not needed: measure). The reward bar is the Counter's `hMeter`. Cost: `assocTable`, `drawCards` (~40 lines); `test/admin-cust-assoc.mjs` and mutations, `red-fix-v691.mutations.json`, `counter-page-css` (`.ameter`, `.atable`), `test/verify.mjs` ~22017-22039, `test/admin-customers-v2.mjs` 108 re-aimed.

### C. Tables that share their heads are one table (Ambient-wide rule)
One `<table>`, one `<thead>`, a `<tbody>` a part opened by a G19 group row (`tr.amb-table__group > th[scope=rowgroup][colspan]`, on Ambient main): one head, one set of widths. Ambient gains (amend the 0.7.47 draft in the ambient-ds worktree):
1. Group rows opened to any `amb-table--stack` (the builder refuses them outside figures tables today, `scripts/build-page.mjs` ~182).
2. `tr.amb-table__none > td[colspan]`: an empty part's one line, second ink, exempt from `data-label`.
3. `amb-table--brief`: in a narrow room a line is a Row, not labelled lines:
```css
@container amb (max-width: 719px) {
  .amb-table--brief tr { grid-template-columns: minmax(0,1fr) auto; }
  .amb-table--brief th[scope=row] { grid-column: 1; }               /* title */
  .amb-table--brief td.amb-table__lead { grid-area: 1 / 2; }        /* the one figure */
  .amb-table--brief td:not(.amb-table__lead) { display: inline; }   /* "label value", joined by a dot */
  .amb-table--brief td:has(> .amb-meter) { display: grid; grid-column: 1 / -1; }
}
```
set in Row's type and hairline, so a brief line and a Row look alike.
4. `amb-table--even` for same-head tables other content must separate: `table-layout: fixed`, `th.is-num { width: 7rem }`, a day column 6.5rem, the rest shared.
5. Builder refusals: two sibling tables with the same heads in one stack ("one table, a group row a part"); the same heads apart on a page without `--even`; a brief line with no `th scope="row"` or not exactly one `__lead`.
6. Guide rule: "Tables that share their heads share their columns: one table where they follow each other, `--even` where they cannot."
7. `prove-rules` cases for each refusal; `specimen/audit.js` measures every column's left edge across same-head tables, failing past 1px.
Salt's tables are drawn by JS and never pass the builder: the suite gets the same probe (no two tables in one place with equal heads).
Ledger check (`stmt/page.js` 818-820, `stmt/owner.js` `drawLedger` ~2338): three sections become one room:
```html
<div class="amb-room amb-room--late"><table class="amb-table amb-table--stack amb-table--brief ledtable">
 <thead>nine heads</thead>
 <tbody id="led-open"><tr class="amb-table__group"><th id="led-open-h" scope="rowgroup" colspan="9">Open orders · 2</th></tr>…</tbody>
 <tbody id="led-pending">…group row, then <tr class="amb-table__none"><td colspan="9">No pending orders.</td></tr></tbody>
 <tbody id="led-recent">…</tbody></table></div>
```
`drawLedger` fills each `tbody`; brief line: Order and Customer the title, Owed the lead. Tests: `test/admin-ledger.mjs` line 50 holds, line 36 re-aims from `[role="region"]` to `tbody[id^="led-"]`, line 66's three wraps become one; `admin-flow`, `ledger-plain` read only `#led-tie`.
Sweep: Ledger (three tables, one with group rows); Associates (one a book, one with a group row a book); Stock by book (a list); the Counter's reward lines (`page.js` ~2623, one a book with a month select between: stays apart, takes `--even`); the statement (`worker.js` 1594, one table, months as rows: aligns already); Their % and Orders by month (single); Approve's Now and After (`owner.js` 6709, one a card: check whether cards repeat heads; `--even` if so); the Desk at its own move.

### Calls for his word (put on the canvas key and in the thread replies)
1. Stock rows drop Free and Agreed, showing `N promised` only when the shelf is all spoken for (recommended yes).
2. A stock row opening Record's buy form at that book (recommended no for now: a static row).
3. The Counter's Availability chip becomes the same toned word, so the two surfaces match (recommended yes, as a later Counter change).
4. Associates: rank dropped for the order, counts under their money (recommended yes).

## The state of the code
- Salt worktree `C:\Users\maakm\Claude\Code\salt-command\.claude\worktrees\stock-fit`, branch `claude/stock-by-book-fit`, commits `ab355268`, `ee500b1b` (Stage 1 page), `8322ce1a` (Stage 2: Stock by book in `div.amb-room`, associates in `div.amb-room.amb-room--late`, `design/site.css` lost the `.nstock` 720px padding and `.atable td:last-child` padding). Uncommitted on purpose: a PREVIEW pull of the Ambient branch (`design/ambient/*`, `stmt/statement-css.js`, `tools/ambient.lock.json`); re-pull after each Ambient edit with `AMBIENT_DS="C:/Users/maakm/Claude/Code/ambient-ds/.claude/worktrees/tables-fit" node tools/ambientsync.mjs --pull --preview` then `node tools/stmt-style.mjs --sync`. In Stage 3 pull from LANDED Ambient main instead (a preview never passes `--check`).
- Ambient worktree `C:\Users\maakm\Claude\Code\ambient-ds\.claude\worktrees\tables-fit`, branch `parts/tables-fit` off main `456004d` (package says 0.7.42; 0.7.43 and 0.7.44 belong to another session's unlanded `parts/land-0743`, the main checkout's branch: never touch it), commit `c9ae001` (the 0.7.47 draft). Number the version 0.7.47.
- TRAP (TOOLING.md 26 and 60): Python's text-mode write turns LF into CRLF; edit with `open(p,'rb')`/`'wb'`, check with `git ls-files --eol`.

## How to measure (Chromium; Playwright from `Code\salt-ds\.ds-sync\node_modules`)
Probes in `C:\Users\maakm\AppData\Local\Temp\stock-fit-probes\` (copies of the first session's scratchpad), each run from the Salt worktree with `node <probe> <repo> <outdir>`:
- `stock-section-probe.mjs`: Stock by book by its own box at each size (`WIDTHS='[["phone",390,844],...]'` env), reports anything past its edge, over the card at 1280x600, row heights, wraps, small targets; shoots the screen and the section. Use it for the new list.
- `tables-probe.mjs`: every table on five Salt Admin places (Needs you, Ledger check, Associates, Approve, an account's Their %) at nine sizes: form, cut, gaps between neighbouring cells' words on one line, meter offset; shoots each. Fixtures inside (invented codes `CX1-ZED`, `AX1-ZED`); run on `../../..` (the main checkout, master) for before and `.` for after.
- `counter-tables.mjs` with `CR=<dir>/counter-render-assoc.mjs PLACES=card` env and code `CS6-PER`: the Counter's Rewards place (an associate's card fixture) at nine sizes.
Nine sizes: 390x844, 844x390, 768x1024, 960x800, 1024x768, 1180x820, 1280x600, 1440x900, 1920x1080. Shots are dark (his laptop's look).
Add a check that same-head tables in one place share column left edges within 1px.

## The canvas (Design type)
Files: `C:\Users\maakm\AppData\Local\Temp\stock-fit-probes\canvas\project\` (`canvas.json`, `Main.dc.html` the proposal and code, `Stock.dc.html`, `Associates.dc.html`, `Ledger.dc.html`); images uploaded as assets (`/_blob/<id>`, ids in the board files). Re-read each file from the canvas (Artifact `read` with `path`) before editing; publish with `url` https://claude.ai/artifact/J3eL9LivPJophCYBdvRTSs, `root` the folder holding `project/`, only changed files; send `canvas.json` only when boards are added or moved. Upload new shots with `asset: true` and `file_paths`. Replace the after shots with the redesign's, add boards for the Counter's reward lines (`--even`) if changed, and rewrite Main's proposal, code and calls. Light theme for the boards' frames.

## Then
1. Fable (`model: "fable"`, high) reviews the redesign's design on the shots before it is shown (his rule: Fable reviews the design of every Ambient page before it ships); apply; the same reviewer re-checks.
2. Update the canvas, reply in each of the three threads (what changed and the calls for his word), leave them unresolved.
3. Update `docs/fix-stock-by-book.body.html` (Stage 2 sections), rebuild with `node "C:/Users/maakm/Claude/Code/ambient-ds/scripts/build-page.mjs" <body> <out> "Stock by Book Cutoff"` (`--artifact` into the scratchpad for the artifact), and republish to https://claude.ai/artifact/2RhyLjjb8ZDzCroTkXXEmm (read it first, then publish with `url`).
4. Commit on both branches (not pushed), update the memory note `stock-by-book-fit.md`, and pause for his go on Stage 3.
Stage 3 then: Ambient's builder refusals, prove cases, shoot audits, `npm run build` and `npm run check`, push main (his standing yes); Salt: pull landed Ambient, re-aim the tests named above, new checks proved red by mutation, full `npm test`, version v1580 by the repo's process, push and deploy, measure every width and surface, Fable's final review applied and re-checked.
