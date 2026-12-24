# Salt Desk on the phone: the redesign plan

Picked by him on 24 Dec 2026, his three answers below. **Built: the shell and Today (v2.2.0) and every other
place (v3.0.0), 25 Dec 2026.** What holds is `docs/DESIGN.md`, "the Desk on a phone"; where a place was built otherwise than planned, its last line says so. For the engineer who builds it. The mock-ups'
bodies stand beside this file (`*.body.html`, written in Ambient's classes; `node ../ambient-ds/scripts/build-page.mjs
docs/desk-phone/today.body.html <out> "Today"` draws one). Figures are the live desk's of v1710. Line numbers are
`master/salt_command.html` at v1710. Its place in the build order: `docs/plan-combined.html`, step 3.

## Principles

1. A place answers one question: its title, one figure with one line on it, then rows. Under 960px a table is
   never drawn: a line of a table is a tall row (64px) that opens a sheet.
2. One status for every place: a kicker of words over the title (`Live 16:34. Supply tight.`), two glass
   circles in an app bar (Alerts, More), and the version alone at the foot, bottom right. 110px becomes 0.
3. A row wears its book as a ringed thumb in the book's kind; a party is a round thumb. The book is switched
   in one way, one Filter pill (`Book Salt`) at the head of the first list, and only on a part that shows one
   book at a time. A part that sums every book carries no switch.
4. The Desk is read only, so an action is a way somewhere: to Salt Admin, to a sheet, to copy a price. One
   filled pill a place at most, and none where the first rows are the action.
5. From 960px nothing changes: the phone look is a second set of builders chosen by the shell's width, reading
   the same engine figures, and the laptop's builders, CSS and bytes are not edited.

## The shell under 960px (every place)

| Now | Becomes | Ambient part |
|---|---|---|
| Hero title | Same title, lead hero, with the kicker over it | `amb-hero amb-hero--compact amb-hero--title amb-hero--lead amb-mesh` (as today) plus `<p class="amb-hero__kicker">` |
| Live dot, clock, heat flag | The kicker's words: `Live 16:34. Supply tight.` (40 letters at most; `Read only` and no time when not live, as built) | `amb-hero__kicker`; 0.7.69 already hides it from 960px in a working shell |
| `updated 23 Dec 2026, 06:50 KL` | First line of the More menu, not a control | `amb-menu` foot line (a disabled row is refused: write it as the menu's first row that opens the Noticed sheet, named `Updated 23 Dec, 06:50`) |
| `v1710` | `v2.0.0`, foot of every place, right, 12px, ink-3 | `data-amb-version` on the screen (built, Ambient 0.7.75) |
| Now 6 | The Today tab's count (already there) | `amb-tab__count` |
| Waiting 0, Approve 0 | Two rows of the More menu, each with its count; Approve is the link to Salt Admin | `amb-menu__item` |
| Bell | App bar circle, opens `deskAlerts` as today | `amb-circle` in `amb-appbar__group` |
| Key (Names and IDs) | Row of the More menu, opens `idPanel` as today | `amb-menu__item` with `#amb-key` |
| Parts strip (`.dparts`) | A segment straight under the hero, two or three choices | `amb-segment` in an `amb-stack` (today's `amb-head` holds it) |
| Book slider (`amb-segment--slide` of chips with revenue) | One Filter pill, only on one-book parts | `amb-filter` |
| Six tabs | Six tabs, unchanged (his answer 1) | `amb-tabbar` |

Mood, light and dark: untouched. The shell keeps whatever `deskMood()` (26822) sets; the mock-ups use the
`dusk` the live page carried when shot. Glass only on the app bar's circles, the dock and a sheet, as Ambient
0.7.74 draws them; lists, ledes and cards are grounds. Every control in the mock-ups measured 44px or more
each way, no text under 12px, no sideways scroll (the shoot's own audit, all 12 shots clean).

## Place by place

Lengths are the screen's scroll height at 390 by 844. "Laptop only" means the section is not drawn under 960px
and its figures are reachable in the row named.

### Today (3,136px now, 1,456px)

- Question: what needs me now, and how much rides on it. Figure: At stake now, 2,345. Line: 14 things to do, 6 are due.
- Acts: `Open Salt Admin` (link `admin`), since every move is made there.
- First screen: hero, lede, pill, the first five of Due now.
- Rows: Due now (6), This week (4), Watch (3). A row opens where its move is read: a Reorder row to Stock,
  Sourcing with that book chosen; a Chase row to the client sheet; a Reward row to Network, Associates.
- Where each section goes: Now, This week: as rows. Watch's four book rows: one row, `32 buyers past their
  habit`, to Network, Clients. `Where the desk stands` table: the row `Where each book stands` to Stock, On
  hand, which is that table as rows. Cash sentence: Money's lede. Cover chart: laptop only (Stock's rows carry
  each figure). Noticed (13): a row that opens a sheet of the same lines. Plans (`tabPlans`, 21688): rows of
  This week as today. `Every book` chip: gone, the place always sums.
- Feeds: `tabToday()` 17779, `tabPlans()` 21688, `drawTodayCharts`, `hushLoad`.
- As built, one change: a row opens the item in a sheet, its amount, book, whole why and each way there (Copy reminder, their rows, Stock, Salt
  Admin), where this plan sent the row straight to Stock or the client sheet and left the why behind.
- Reused: today's rows are already `amb-list--card` rows; add the thumb and move the chip's book into it.

### Money, Receivables (2,688px now, 1,206px)

- Question: who owes me, and what do I owe. Figure: Owed to you, 345 (gross: the ladder's 0 is the line, since
  a lede of 0 says nothing). No pill: the first rows are the chase.
- Rows: Owed to you (a party a row, its books summed, trail the sum and `Over cap` or `Late` in neg); You owe
  (goods owed out, trail the units and their worth); Agreed, nothing moved; Also (Ageing against the ladder,
  Written off 750, Suppliers 0).
- Where each section goes: four head tiles: the lede and the three card heads. Book slider and per-book tiles
  (Cash owed, Salt you owe, Refunds, Pending): the cards, every book at once, the thumb or the sub line naming
  the book. Ageing chart: a sheet from its row (the chart as drawn now, `drawRecvCharts`). The three tables:
  the three cards; a row opens the client sheet. Suppliers: the Also row, a sheet when anything is open.
- Feeds: `consoOrderBlock()` 26450, `tabReceivables()` 20768.
- As built: a party's row opens their one sheet (`owed:<code>`), the same one Clients, Rules and an order open.

### Money, Financials (5,783px now, 1,199px)

- Question: is trading making cash. Figure: Trading net, 26,810. Line: in, out, refunded.
- Book pill here (`Every book`, then a book for its own year).
- Rows: This year (Revenue, Gross margin, Collected, Spent on inventory, Lost to suppliers), each opening a
  sheet with the split by book that the tile's small print carries now; The next 30 days (Revenue, Left after
  costs), opening the Month ahead sheet with its two steppers, the running costs field and Reset (`amb-fields`,
  G21, already Ambient); Statements (Profit and loss, Cash lines, Cost of doing business).
- Where each section goes: Profit and loss in column groups: under 960px a sheet of one period at a time, a
  segment of `Dec`, `Nov`, `Oct`, `CY 2026` over a settings group of the lines (the wide statement is laptop
  only; his answer 3). Cash lines table: a sheet, a settings group. The year by month chart, cost of doing
  business charts: in their sheets.
- Feeds: `consoBlock` 26384, `consoCashBlock` 26473, `monthAhead` 26620, `tabFinancials` 20321.
- As built: the statement's period is chosen in its sheet, every month and year the laptop's has.

### Stock, On hand (3,916px now, 1,207px with every book)

- Question: what runs out first. Figure: Shortest cover, Oil, 1.5 days. Line: 4 books run dry by 29 Dec.
  Salt buying is overdue.
- Act: `What if you buy` (opens the what-if as a sheet; it books nothing).
- Rows: Books, shortest cover first (thumb, name, held and rate or owed out, trail the days and the dry date,
  neg under the reorder point). A book's row opens that book: the same screen with the book's own lede (`Salt
  cover, 2.9 days`), and cards Restock (Next lot 50 unit, 2,600 at 52 a unit; Reorder point 38.68 unit; Price
  break taken), Demand (Typical order, Next 7 days, Next 14 days), On the inventory (On hand, Free to sell,
  Value 828, Average cost 51.22), Losses (Non-revenue 141.34 unit; Reconciliation; Lots; Movement), each a row
  that opens a sheet. Back is the app bar's first circle.
- Where each section goes: Restock date fold: the Also row `Restock dates`, a sheet of one `amb-date` a book
  (it writes `/expected` as now). Buy card: the book's lede and Restock card. Buy size table, How it is
  measured, Shrinkage table, Reconciliation, Lots and sourcing, Movement: sheets from their rows.
- Feeds: `invHead` 19186, `tabInventory` 19192, `restockPlan` 9145, `expLoad`.
- As built: a book opens in the sheet, not as a screen of its own, and What if you buy and Restock dates are the lede's two pills.

### Stock, Next 30 days (2,854px now, about 1,300px; not mocked)

- Figure: First to run empty, Oil, 26 Dec. Act: `What if you buy` (sheet: the one-tap lots as rows, then the
  form). Segment of 14, 30, 60 days under the lede. Rows: a book a row (a day, empty on, out). The chart (a
  line a book in its kind, the owner's A11) stays, one chart under the rows; Cash day by day and What lands:
  rows that open sheets. Feeds: `tabForward` 17977.
- As built: the cash has its picture on the page too, under the inventory's.

### Stock, Sourcing (5,285px now, about 1,500px; not mocked)

- Book pill. Figure: cost a unit today (Salt, 36). Line: top supplier and what was lost to defaults.
- Rows: The current lot (12.5 unit, 22 Dec, SS6-CK); What each lot can still earn (gap 895), a lot a row;
  Who you buy from, a supplier a row (share, weighted cost, `clean` or `defaulted 1,850` in neg); What each
  tier is worth, a tier a row (rate, cash, profit). The mix table and the three charts: sheets.
- Feeds: `srcHead` 18191, `tabSourcing` 18193.
- As built: what was bought is a card of four figures, and each study is a row that opens its lines.

### Pricing, The board (13,258px now, 1,586px)

- Question: what do I quote for this size today. Figure: Salt, 1 unit today, 130. Line: floor, ceiling, and
  how many live prices are under the floor.
- Act: `Share the board` (today's `pbImage` and `pbCopy`, 25184, in a sheet of actions with Print).
- Book pill, then The board, Median Price: a size a row (sub: floor and ceiling; trail: the price and the
  rate a unit; a size off the board is `is-off`). A row opens the price sheet (mocked): a plate whose three
  values copy (Median Price, Ceiling, Floor), a settings group Cost to price (COGS, Lots and leak, Floor,
  Margin, Multiple), a group Today (Base, Demand, Stock, the limit), one block pill `Copy 130`.
- Behind the board: How the board is set (Anchor, Taper, Ceiling, Floor, Markup, Margin, Weighted), Median
  today (the day table), What the book earned (the earn charts): sheets.
- Where each section goes: Room before a price fails: the lede's line, and a sheet from a row when it is not
  `none`. The 12-size board table and From cost to the Median Price table: the rows and the price sheet (both
  tables are one line a size; the sheet shows that size's line of each). Long method paragraphs: laptop only
  (`stripMethod` already drops them).
- Feeds: `pxHead` 24748, `tabPricing` 25186, `tabProductQuote` 24701.
- As built: a size's sheet copies its Median Price alone, and Any other size is the last row, priced as it is typed.

### Pricing, Rules (2,882px now, 1,291px)

- Figure: Breaches, 7. Line: 6 more to watch. Nothing is blocked. Rows: Breached (party and rule, the book as
  the thumb, trail the amount and the age in neg), To watch, Held (Deferred deliveries, Supplier defaults).
  The caps paragraph: the More row `How the caps work`, a sheet. Feeds: `tabOverview` 17608.
- As built: a party is one row whatever number of rules it breaks, and a rule about no party one row whatever number of books it is on.

### Network, Clients (17,400px now, 2,067px)

- Question: who do I call next. Figure: Profit waiting, 7 buyers due, 1,089. Line: 2 owe first. 10 are
  lapsing, worth 1,695.
- Act: `All 80 clients` (a full sheet: `amb-search`, a Filter of Loyal, Regular, Dormant, then the database as
  rows, revenue as the trail, share and margin as the sub).
- Rows: Chase first (2), Due now (7), Lapsing (3 and `7 more lapsing`), Coming up (today's name, then `14 due
  in five weeks`, a sheet holding the `amb-agenda` drawn now), The book of buyers (Habit held, Carry 80%,
  Rewards, Bought once, Thin margin), each opening a sheet of its list.
- A client row opens the client sheet (mocked, CF7-KUC): what they owe and their month, a settings group
  Where they stand, one block pill `Open the account in Salt Admin`.
- Where each section goes: five tiles: the lede and The book of buyers. Who to approach next and the chip
  calendar: the three lists and Coming up. Tried once (28): under Bought once. Customer rewards table (80
  lines): the Rewards sheet, holders first. Their %: a row to Salt Admin. New buyers table, Regulars table:
  sheets from Bought once and Habit held. Where the book leans, the scatter: laptop only. The database: All
  80 clients. Feeds: `tabConcentration` 23723.
- As built: the search finds a code as it is typed; there is no filter of Loyal, Regular and Dormant.

### Network, Associates (3,540px now) and Coverage (3,112px now); not mocked

- Associates. Figure: Margin brought in, 10,942. Rows: an associate a row (role as the sub, `made you 8,462`
  as the trail, what earns the next unit in the sheet). The tree: a sheet (`amb-tree`). Feeds: `tabNetwork` 24097.
- Coverage. Figure: Kuala Lumpur, 84% of the revenue drawn. Act: `Open the map` (the map as drawn now, in a
  full sheet with one Filter for the measure). Rows: a district a meter row (`amb-row--meter`, parties and
  revenue). Play by month, the date range and the network lines: laptop only. Feeds: `tabMap` 18929.
- As built: the tree is a line a person, with their standing and rank; a district's row carries its share as words, not a meter, and opens its
  parties and its areas; the measure is the lede's second pill.

### Record, Ledger (9,523px now, 1,816px for seven days)

- Question: what happened to this order or this party. Figure: Written, 576 orders, 107,014. No pill: the
  find field is the action.
- `amb-search`, then `amb-filter-row` of State and Book with Clear (party is the find field; month is the
  Earlier card). Rows by day under quiet heads: thumb the book, title party and units, sub the E-number and
  state, trail the total and the margin or state; cancelled is `is-off`. A row opens its trail as a sheet
  (the steps the row unfolds now). Earlier: the rest of the seven days, then a month a row.
- Where each section goes: the intro paragraph: gone under 960px. Four selects: find field, two filters, the
  month rows. Five summary tiles: the lede and its line; Owed and Bought are Money's. Day by day chart: a row
  that opens it. The sortable table: laptop only (rows are newest first; sorting is the laptop's).
- Feeds: `tabLedger` 19757, `ledgerRow` 9320, `wireLedger` 19545, `ledFit` 20251.
- As built: every month is a row, whole, and what is found is shown sixty rows at a time; the day by day picture stands on the page.

### Record, Analysis (3,392px now, about 1,100px; not mocked)

- Book pill. Figure: Gross margin, 35,518. Rows: Non-revenue, Days with an empty inventory, Top three buyers;
  Potential corrections (5), a row each opening a sheet with `Delete warning`; five charts, a row each.
  Feeds: `anaHead` 18457, `tabAnalysis` 18489.
- As built: the four pictures stand on the page, and the corrections are one row that opens them all.

## Gaps in Ambient (close in ambient-ds first, then pull)

1. The app's version: built, Ambient 0.7.75 (`data-amb-version` on the screen).
2. A lede after a stack: `.amb-lede` has no margin above, so under a segment its label touches the segment
   (seen in the first shots). One rule, `.amb-screen > .amb-stack + .amb-lede, .amb-screen > .amb-lede +
   .amb-stack { margin-top: var(--amb-space-4) }`, and the guide's "straight after the hero" widened to "or
   after the place's segment". The mock-ups' pictures were drawn with it.
3. A seventh and eighth kind: Flour and Smiley have no hue (six kinds). The mock-ups ring Flour in the
   hairline. Already listed in ambient-ds as not had; the Desk's `PRODUCTS.accent` covers it today.
4. Not a part, a rule to settle: the tab bar's guide says two to five tabs; the Desk has six and the builder
   does not count. He keeps six, so the guide says six for a working shell.
5. Wanted, not blocking: a quiet head inside a sheet (a settings head is held to three words and upper case).

No new part is needed for rows, sheets, the filter, the menu, the plate or the lede.

## Keeping 960px and wider as it is

- `renderPart` (26774) picks `phoneBuilders[tab]` when `matchMedia('(max-width: 959.98px)')` holds, else
  `builders[tab]` (26653) exactly as now; on a change of the query it renders the part again. `builders`, the
  `tab*` functions' output and `design/desk/*.css` outside one new file are not edited.
- The app bar is created under 960px and removed above it (never `hidden`: `--amb-bar-room`, 0.7.38, reads
  the circles). The kicker is not drawn from 960px by Ambient itself.
- New CSS is one file, `design/desk/phone.css`, every rule inside `@container amb (max-width: 959.98px)`.
- Proof, each version: (a) for every part, `builders[tab]()` at 1180 hashed against the string v1710 gives
  (a golden file of 13 hashes); (b) pictures of every place at 1180, 1440 and 1920, light and dark, compared pixel
  for pixel with the shots of the version before (the clock masked); (c) the same at 390 after the last step.

## Build order (each ships alone and leaves the desk whole)

| Step | What | Size |
|---|---|---|
| 0 | ambient-ds: the lede's margin, the guide's wording; pull into salt-command | Small, 1 Ambient version |
| 1 | The shell: kicker, app bar with Alerts and More, version at the foot, status row not drawn under 960px; parts segment kept | Medium |
| 2 | The phone builders' frame (`phoneBuilders`, the width switch, the golden hashes) and Today | Medium |
| 3 | Money: Receivables, then Financials with its three sheets | Medium |
| 4 | The client sheet and Network, Clients (the sheet is shared by Today, Money and Rules) | Large |
| 5 | Pricing: the board, the price sheet, Share; then Rules | Large |
| 6 | Stock: On hand with the book record, then Next 30 days and Sourcing | Large |
| 7 | Record: Ledger rows and the trail sheet, then Analysis | Large |
| 8 | Network: Associates and Coverage; the 390 pixel baseline | Medium |

Until a part has a phone builder, `phoneBuilders[tab]` falls back to `builders[tab]`, so a half-built desk
shows the old part under the new shell.

## Tests to re-aim

Read with `grep -rlE` over `test/`:

- `test/desk-frame.mjs` and `desk-frame.mutations.json`: `deskStatus`, `deskEnd`, `deskHead`, `dlchip`,
  `verChip`, `dver`, `.dparts`, `.dpart`.
- `test/desk-bar-live.mjs` and its mutations: `deskEnd`, `deskHead`, the live pills.
- `test/desk-clock.mjs`: `deskClock` (the kicker carries the time under 960px).
- `test/verify.mjs`: `deskStatus`, `deskEnd`, `verChip`, `dver`, `idkey`, `.dparts`.
- `test/counter-c-desk-slider.mjs` and its mutations: the parts and book slider.
- `test/place-head.mjs`, `work-shell`, `work-bar` (27 files name `amb-status__`): read each for the Desk's
  status at phone width; the laptop assertions stay.
- `test/desk-today.mjs`, `desk-redesign.mjs`, `desk-dashboard.mjs`, `desk-customers.mjs`, `desk-wave1.mjs`,
  `ledger-plain.mjs`, `tide-off.mjs`: run each section after its step; any that measures at 390 re-aims.
- Every `*.mutations.json` whose needle is a line a step moves ("every mutation needle still finds").

Each step is Full (it touches `master/`): `npm test`, and each new check proved red on its own.

## Risks

- Two builders a part can drift. Hold it by reading the same computed objects: each `tab*` function is first
  split into a compute step and its laptop markup, with the golden hash proving the split changed nothing.
- `perProduct` (26356) draws every book's block and the slider chooses; the phone's `Every book` rows need
  the per-book figures gathered once, not eight renders.
- Charts drawn in a sheet must draw when the sheet opens, not on the part's draw pass (`PART_DRAW`, 26683).
- The client sheet needs figures from three builders (receivables, concentration, overview); it is the
  largest new piece and the names are sealed, so it shows codes until `idPanel` is unlocked, as now.
- The Ledger at 750 rows as tall rows is long: seven days first, then a month at a time, as it folds now.
- Six tabs measure 58px each at 390 and 47px at 320; `Network` is the widest word. Check 320.

## His answers, 24 Dec 2026

1. **Six tabs stay.** Each is a place he opens and the bar holds them at 390.
2. **Money leads with 345**, the gross owed, with the ladder's 0 as the line under it.
3. **The sortable ledger table, the profit and loss in column groups and the scatter are the laptop's alone.** On the phone
   the ledger is rows and the profit and loss is one period at a time; the scatter has no phone form.

## Not done, not verified

- Chromium only, at 320, 390 and 844 wide, light and dark. Not run: WebKit, Firefox, a real phone, 200% text, forced colours.
- The figures in the mock-ups' bodies are the mock's: some are invented, and none is the built page's.
