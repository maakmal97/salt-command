# Hand-over: Salt Admin's tables, purposeful redesign (Stage 2 redo), 01 Dec 2026

From the session "Fixing Stock by Book Cutoff" (local_66cf3deb), handed over at 548k of context (his 300k rule).

## UPDATE, session 4, landed (01 Dec 2026): v1581 pushed
- Ambient 0.7.47 is live on ambient-ds main (`b79fa78`, MEMORY `3b1abcc`); the Design System artifact is at versions 83 and 84.
- Salt v1581 pushed as `ea74eddc` off `43918933` (full suite 13,643/0 on that tree). Fable "ship" on the Ambient side (13 findings applied) and the Salt side (its Lows applied, the associates register made `--even`).
- Step 4 probes: `%TEMP%\stock-fit-probes\step4` (`run-step4.ps1`, `compare.mjs`, `fold-probe.mjs`, `earlier-probe.mjs`), 0 flags at 390, 1180, 1440 and 1920.
- Owed to Ambient, three items: MEMORY.md, "Owed to Ambient from v1581".

## UPDATE, session 4 (01 Dec 2026): Stage 3, the suite follows the redesign
- Commits on `claude/stock-by-book-fit` after `b5039aa9`, one a part: Stock by book (`admin-stock-light.mjs` re-aimed, `admin-stock-rows.mjs` new, 27 mutations proved red); Ambient 0.7.47 carried from `3b1abcc`; the associates (`admin-assoc-table.mjs`, 33 mutations, the fold turned once a tap in `stmt/owner.js`, six older checks re-aimed); the Ledger check (`admin-ledger-one-table.mjs`, 19 mutations); Approve, the Counter's reward lines and the same-heads rule (`tables-even.mjs`, 17 mutations, `admin-approve-card`, `admin-undo` and the S7 polish check re-aimed).
- Mutation proofs of parts 2 to 4 and a green run of every touched section are the heavy turn that follows (`tools/section.mjs "<section>" --mutations test/<name>.mutations.json` for each manifest named in the commit messages); the full `npm test` last.
- The first full run found 19 failures in three shards and a crash of shard 0 in P7 (an unguarded `TypeError`, which hid its totals); each is a check this redesign moves, as the list above says, plus the design-system lock while the preview pull stood.
- Not done: a same-head left-edge check in the suite (the suite drives no real browser; it stays a Chromium probe); `test/suite-costs.json` lacks the four new sections (refresh with `node tools/suite-split.mjs --write-costs` after a full run).
- His 22 Oct rule that a book's name is drawn only in its typed Product tag is let through in two places by `admin-words.mjs`: the associates' group row and a Stock by book row's title, where the book is the row itself.

## UPDATE, session 3 (01 Dec 2026): shown to him; Stage 2 is complete and waits on his Stage 3 go
- Canvas https://claude.ai/artifact/J3eL9LivPJophCYBdvRTSs version 11: six boards in a row (Main 1280 wide; Stock, Associates, Ledger, Approve 4016 by 8880, before and after at all nine sizes; Counter 2368 by 5160, three sizes), light frames, 78 shots uploaded as assets. Generator `boards.mjs` and the asset ids live in the session scratchpad only; the shots stay in `%TEMP%\stock-fit-probes\shots-redesign`.
- Replies posted in threads 102d13cb, c2f902a8 and 14baf7bc with what changed and the four calls; all three left open.
- Plan page https://claude.ai/artifact/2RhyLjjb8ZDzCroTkXXEmm version 4: Stage 2 sections rewritten (his comments, the redesign, measured, Fable's review as findings, the code, the four calls, Stage 3); `docs/fix-stock-by-book.body.html` and `.html` committed.
- A measuring note: the stock probe's "past its edge" (32 to 50px) is the section's box; the columns cut are Stage 1's figure (two to five of eight, 341px at 960). The boards and the page use the second.
- Next: his answers to the four calls and his Stage 3 go; then "Stage 3 additions" below.

## UPDATE, session 2 (01 Dec 2026): the redesign is built, measured and Fable-cleared; the canvas, threads, plan page and memory are left
Read this section first; the sections under it are the plan it built.

### Built (committed on both branches, nothing pushed)
- Ambient `parts/tables-fit` `f7f473c` (on the room draft `c9ae001`): group rows in any table, a register's group row a part's title (subhead 600, ink, no uppercase; G19's caption type kept for figures tables); `amb-table__none`; `amb-table--even` (fixed layout, `th.is-num` 7rem, `th.is-day` 6.5rem); `amb-ref` (accent words, 44px box, negative block margin so its words sit level); `amb-table--brief` (title th, `td.amb-table__lead` trailing as "label value", a line of `amb-table__bare` cells with dots, a forced break, a line of labelled cells 16px apart with no dot, the meter cell last; `amb-table__spare` hidden; a chip is its dot and word; bare words at 400, labelled values 500, labels 400 ink-2); `.amb-room > .amb-list`; a meter row's stacked trail keeps three columns under 20rem (figure top right, caption its own line, meter last) and stands level with the title at every width. The guide line for the book is in the brief comment: the coin where the book is a row's subject, the chip where it is named on another record, plain words in a heading or a brief line.
- Salt `claude/stock-by-book-fit` `5bbce054`: `drawStockBooks` (meter rows: coin, name, toned word and why, `N promised` only when nothing is free else `lasts N d` or `lasts 4 wk+`, shelf figure with hidden "units on the shelf", caption `+25 due 05 Dec` / `Lot due 08 Dec` / `None on order` unless green, `amb-meter--goods` on 28 days, note `Units · 01 Dec`); `assocTable(products)` one table, group row `Salt · 2 associates` (`· no reward on this book` when untiered), th = `amb-ref` code + `★★ · Founder`/`Away`, Share the lead, reward meter with `4 left · 62%`; `drawLedger` one table in `#led-book` (page.js), tbodies `#led-open|pending|recent` with group rows `#led-*-h`, `tr.amb-table__none.rnone`, th = `amb-ref.lopen`, Date/Customer/Book/Stage bare, Units spare, Owed lead, Handed over a figure; `nowAfter` `amb-table--even`, row `Handed over` with `, units` in `amb-vh`, cells `2.5 of 12.5`; the Counter's reward lines `amb-table--stack amb-table--even amb-table--brief`, What the row th, RM lead+bare, Date `is-day` bare, Size bare. site.css lost `.nstock .amb-meter`, `.ameter`, `.aprodhead`, `.ledtable .amb-pill`. The preview pull (design/ambient/*, stmt/statement-css.js, tools/ambient.lock.json) stays uncommitted on purpose, pulled from `f7f473c`'s tree.

### Measured, nine sizes (Chromium, dark)
| Measure | Master | Redesign |
|---|---|---|
| Stock row on a phone | 205px (section 1,062px) | 72px (399px); 92px in the 264 and 282px panes |
| Stock past the pane's edge, 960 to 1920 | 32 to 50px | 0 |
| Ledger, same heads, worst column edge apart | 25 to 61px (768 up) | one table, 0 |
| Approve's Now and After, two cards | 4 to 14px | 0 |
| Counter's reward lines, two books | 18 to 30px | 0 |
| Anything cut, past its pane or sideways | Stock and associates cut | none |
| `.amb-ref` under 44px or overlapping | n/a | none, 18 scene-sizes |
| Least gap between neighbouring cells | 0 (touching) | 16px |

### Fable (high, read only): reviewed, 10 findings applied, re-checked: "File as a proposal to the owner. Nothing further is owed from this review."
Departure Fable accepted: the labelled line has no dot (16px gaps), since it may wrap and CSS cannot know where. Trap met: `:has()` inside `:has()` is invalid and voids the whole rule. Fable's two lines for him, both older than this work: the Counter's reward lines print ISO dates (2026-11-24) against `24 Nov 2026` on Admin; at 1440 the Counter's lines table runs 1096px wide under a 576px card.

### Shots and logs (durable copy): `C:\Users\maakm\AppData\Local\Temp\stock-fit-probes\shots-redesign\`
- `after\tables\<scene>-<device>-<width>.png` (scenes `needs-stock`, `orders-ledger`, `customers-associates`, `orders-approve`, `account-their-pct`; devices phone 390, phone-landscape 844, tablet-portrait 768, just-wide 960, small-laptop 1024, tablet-landscape 1180, short-window 1280, laptop 1440, desktop 1920); `after\stock9\<device>-<width>-section.png` and `-screen.png`; `after\counter-lines-<device>-<width>.png` (390, 960, 1440).
- Before: `before\tables\` (Stock, Ledger, Their %), `before\tables2\` (associates and Approve on the final fixture: reward 62% and 30%, a second card at RM 12,345.50), `before\stock9\`, `before\counter-lines-*`.
- Logs `before-*.log`, `after-*.log`, `align.json` in each tables folder. Probes and `cshot.mjs` beside; the probes now check same-head left edges (ALIGN) and `.amb-ref` boxes (REFS).

### Calls for his word (canvas key and each thread reply)
1. Stock rows drop Free and Agreed; a row says `N promised` only when nothing is free, else how long it lasts (recommended yes).
2. A stock row opening Record's buy form at that book (recommended no for now: a static row).
3. The Counter's Availability chip becomes the same toned word (recommended yes, a later Counter change).
4. Associates: rank dropped for the order, the counts under their money (recommended yes).
Plus, for his note: the two older Counter lines above; Approve's row says `Handed over` with the unit hidden.

### Left for session 3, in order
1. Canvas https://claude.ai/artifact/J3eL9LivPJophCYBdvRTSs: read each file first (`Artifact` read with `paths`, it has a newer version than the local copy); upload the shots (`asset: true`, `file_paths`, 25 a call); rewrite Main (the four answers a piece, the devices, the measures above, the Ambient code, the four calls), Stock (before and after at all nine sizes), Associates, Ledger, and add boards for Approve and the Counter's reward lines (`--even`, brief); `canvas.json` when boards are added. Light frames.
2. Reply in threads `102d13cb-be11-415a-8040-525181c123aa`, `c2f902a8-1865-4844-8c52-74f737ce3d1f`, `14baf7bc-1c78-4697-b973-0a004444a035` (`ArtifactComments` reply) with what changed and the four calls; leave them unresolved.
3. `docs/fix-stock-by-book.body.html` Stage 2 sections, rebuild with `node "C:/Users/maakm/Claude/Code/ambient-ds/scripts/build-page.mjs" <body> <out> "Stock by Book Cutoff" --artifact` (out in the scratchpad), Read the live artifact https://claude.ai/artifact/2RhyLjjb8ZDzCroTkXXEmm whole first (4,048 lines), then publish with `url`; commit the body on the Salt branch.
4. Memory note `stock-by-book-fit.md`; then wrap up asking him for the Stage 3 go.

### Stage 3 additions to the list below
Ambient: open group rows to any table in `scripts/build-page.mjs` (~182); refusals for a brief line (no `th scope=row`, not exactly one lead), for same-head sibling tables in one stack, for same heads apart without `--even`; `amb-ref` in the builder's control rules; prove cases; `specimen/audit.js` same-head left edges within 1px. Salt tests to re-aim: `test/admin-stock-light.mjs` (reads `li[data-book]` now; words `N promised`, `lasts N d`, `due`), `test/admin-cust-assoc.mjs` and `red-fix-v691.mutations.json`, `counter-page-css` (`.ameter`, `.atable`), `test/verify.mjs` ~22017-22039, `test/admin-customers-v2.mjs` 108, `test/admin-ledger.mjs` 36 and 66 (and Handed over now `is-num`, Order a row th), `test/admin-approve-card.mjs` 146 and 149 (`2 of 2 units` becomes `2 of 2`), anything reading `#led-open table`, `[role="region"]`, `.aprodhead`, `nfree--neg` or the Ledger's `amb-pill lopen`; grep `test/*.mutations.json` for every changed code line. The probes' ALIGN and REFS checks become suite checks.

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
