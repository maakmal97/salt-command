# The look of the Salt surfaces: Ambient

## Now: the Desk on Ambient (17 Dec 2026, K1 to K13)

The Desk moved to Ambient on 17 Dec 2026 (the plan of 22 Nov 2026, K1 to K13; his A1 to A12, "Accept all", and his
"Yes" to landing on stand-ins). The Desk no
longer carries salt-ds, `design/desk.css`, the faces or Night and Tide. What it carries now:

| Block in the master | File | What it is |
|---|---|---|
| `DESIGN tokens` | `design/ambient/app.css` (its tokens block) | Ambient's tokens, every mood, light and dark. |
| `DESIGN desk base` | `design/desk/base.css` | What the Desk's older CSS, salt-ds and `design/desk.css` still drew, carried onto Ambient's tokens (K12). Before Ambient's parts, so a part still wins. |
| `DESIGN ambient` | `design/ambient/ambient.css` | Ambient's parts. |
| `DESIGN desk <name>` | `design/desk/<name>.css` | A file a place (today, money, stock, price, people, book, kit, names), and `phone` for what a phone alone draws, after the parts. |
| `DESIGN ambient js`, `DESIGN icons` | `design/ambient/ambient.js`, `icons.svg` | Ambient's script and glyphs. |

- `node tools/designsync.mjs --sync` writes them, `--check` (gate and CI) proves each is its file, refuses a colour
  literal in a layer file, and refuses a retired salt-ds block or `public/fonts/` back.
- The shell is Ambient's working shell in the theme chosen (`THEME`, below), Slate and following the device until one is; the two
  theme-color metas carry Slate's base for each mode as served and the ground on screen once a theme is on, and the manifest Slate's light base.
- No face is served: Ambient draws in the device's own. salt-ds and its faces are gone from this repository: a statement made
  as a page of its own, its review sheet and the send sheet wear Ambient too (`tools/stmt-style.mjs`).
- Charts and the map read Ambient's tokens through `tcol` (K11), which resolves the on-light and on-dark switch itself.
- The printed price board keeps its own dark look (his A8): the one style the master names colours in.
- Contrast is Ambient's to measure (ambient-ds `scripts/build-tokens.mjs`); a layer file names tokens only.

### 25 Dec 2026: the Desk on a phone (v2.2.0 the shell and Today, v3.0.0 every other place)

The plan is `docs/desk-phone/plan.md`, with what was built under each place; what holds now:

- **Under 960px a part is drawn by `phoneBuilders[part]`** and from 960px by the laptop's `builders[part]`
  (`renderPart`). A phone's builder reads the figures the laptop's reads and prices nothing. The width is the shell's (`deskPhone()`), and a
  turned phone or a resized window draws the part again.
- **From 960px a part is tidied after its builder has drawn it** (`deskTidy`, `design/desk/laptop.css`; D1, 26 Dec 2026): the books on one row, a tile's word
  plain unless something is lost, what is studied folded, a long table eight rows and a pill, Today in two columns. No figure leaves a page
  (`test/desk-laptop.mjs`), and the phone never comes there.
- **The laptop's builders are not touched.** `test/desk-phone-today.mjs` T6.2 holds Today to the letter; each place's own test holds it the same way; before a version ships, every part is also
  compared picture by picture with the page before it, at 1180, 1440 and 1920.
- **One sheet, `#phSheet`.** A row names what fills it in `data-ph` (`act:<key>`, `noticed`) and opens it with `data-amb-open`; `PH[name]` returns
  its title and body. A row is named by what it is about, never by its place in a list: `phKey` for an item of Today. `phFill` fills it under a memo of its own: without one, Noticed read the whole book again for every figure and took half
  a minute. The sheet stands outside the shell and names no mood, so it wears the page's theme, and `switchTab` shuts it.
- **An open sheet follows the book.** `renderNow` calls `phAgain`, which says the open sheet again, or shuts it where what it said is gone; a sheet
  that shuts with its row redrawn gives the focus to the row as it now stands. A width crossed shuts it, and a lock empties it (`phForget`).
- **The pieces** are `phLede`, `phList`, `phRow`, `phMark` and `phSet`, each Ambient's own part. `design/desk/phone.css` holds one container query
  and nothing outside it.
- **The status row is not drawn under 960px.** Its words are the hero's kicker (`deskKick`; the time only while live, since beside `Read only` it reads as the time it stopped), its controls the bell and More (`deskBar`), which are
  made on a phone and taken away above it, never hidden.
- **Nothing the laptop says is lost.** `lost()` in `test/desk-phone-kit.mjs` draws the laptop's part, opens every sheet of the phone's, and names
  each figure of the first that the second does not say. A new figure on a laptop page is on the phone too, or that check is red.
- **What the laptop studies is read, not written again.** `phCut(tab, book)` takes the laptop's own page, cuts it at its heads and gives each
  section as lines (`phSay`: a tile and a table's row are a line each, `phTab`), so a section added there is a row here the same day. Its
  tiles are `phTiles`, its pictures `phPics` (`PH.pics` draws them in a sheet, by the laptop's own passes). No phone builder holds a formula. `phPage(tab, book)` is that page, worked out once a
  render however many ask.
- **Every way opens something.** W1 in `test/desk-phone-network.mjs` opens each row and pill of the thirteen parts and of the sheets under them. A
  tap that finds nothing to say opens nothing and leaves no Back; `phStandWay` draws the way to a party's sheet only where there is one.
- **Amounts that go opposite ways are never one sum.** What is bought from a party and what they buy are two rows, and so are cash and goods lent.
- **A row in a sheet opens in the same sheet**, and Back returns to where it was (`phTrail`, `phBack`). `phOpen(say)` opens the sheet on something
  no row names: an E-code (`goEnt`) and a row's id (`goRid`) open that order's sheet on a phone, where the laptop scrolls to its row.
- **The map is drawn to the sheet that holds it** (`phMapW`), its names at 12px, and its attribution goes with it: that is a condition of drawing it.
- An item of `actions()` may carry `say`: its short title, what of it, and whether the book's name joins the title. An item with none shows its
  own title.

### 19 Dec 2026: the Desk redrawn on its parts (v1634)

His word of 19 Dec 2026, that the Desk read badly on Ambient. The move had kept the older layer's voice over Ambient's
parts; the redraw takes it out. What holds now, each held by `test/desk-redesign.mjs` (R1 to R13) or `test/one-look.mjs`:

- **One voice.** Headings, labels, figures and charts are the device's own face in sentence case; a table's figure is
  that face with tabular numbers. The mono face is for codes alone (an E-number, a party's code). This retires, on the
  Desk, the labels of 20 Oct 2026 (600 at 0.18em, in capitals): his to put back with one rule in `design/desk/base.css`.
- **Every page-level card wears `amb-pane` beside its hook** (`card`, `chartbox`, `pend`): one corner, one padding, and
  no padding or shadow of the Desk's own. In a work screen Ambient gives a pane no shadow, so none is cast. A card
  inside a card draws no frame. A heading carries no rule span.
- **Financials' statement** is `amb-table--figures` in a pane that is its own container (`finstmt`): wherever it is
  narrower than 1160px the Months, Quarters and Halves switch shows and each choice leaves its own group and the year.
  Its four results are `amb-table__subtotal`. Its group rows are still the Desk's (`tr.grp td.l`).
- **The ledger** has three shapes by its own width: stacked under 480px, four tracks to 831px, eight above.
- **The book switch** is `amb-segment--wrap` from 960px of the window and `amb-segment--slide` under it, redrawn on
  the crossing. The run of other books on a single-book page wraps inside its row.
- Still restated, to move onto Ambient's parts: `.viewsw` (a segment) and `.nnode` (a pane).
- A layout fault is found in Chromium, not jsdom: after a change, measure each place at 390, 1180, 1440 and 1920 for
  a screen wider than itself, text past the screen's edge and text clipped in its own box. All three read 0 at v1634.

## Hard rule 6 in full

**The look is Ambient, applied as a layer.** Every surface draws only Ambient's parts, in the theme each person chose
("The theme each person chooses", below). Salt Admin and the Counter add the site layer `design/site.css` (tokens only); the Desk adds its layer files
`design/desk/*.css` (`base.css`, what its older CSS still draws, carried onto Ambient's tokens, standing before
Ambient's parts; then a file a place, after them), in which `tools/designsync.mjs --check` refuses a colour literal.
The Desk's shell is Ambient's working shell. Night, Tide, the `salt-look` store, their choice sheet,
the four times of day, `salt-time.js` and the clock's picker are retired and stay so (`test/tide-off.mjs`,
`test/desk-frame.mjs`; the suite fails if any returns). The one place the Desk names colours itself is the printed
price board's own style in the master. A statement made as a page of its own, its review sheet and the send sheet wear
Ambient's tokens and a few of its rules through `tools/stmt-style.mjs`, Slate, light or dark by the device. Ambient is carried in `design/ambient/` by
`tools/ambientsync.mjs` (`--pull` from a clean, pushed ambient-ds main; `--check` against `tools/ambient.lock.json`, in
the gate and CI: pull, then `node tools/stmt-style.mjs --sync`, `node tools/ordersync.mjs --sync` and `node
tools/designsync.mjs --sync`); a part Ambient lacks is added there, never drawn here. **A design change he gives goes
to Ambient, unasked**, then reaches every Salt surface and Money QR (`qr-command`) in the same piece of work. **THE PARTS ARE USED,
NOT RESTATED**: markup carries Ambient's class beside the surface's own hook, and no layer restates what a part draws.
A colour is an Ambient token, never a literal; chart series and the map read Ambient's tokens (`tcol`), and a book's
hue is Ambient's kind, by its family's place in `PROD_ORDER`, 1 to 6. Every text colour holds 4.5:1, measured in ambient-ds
(`docs/DESIGN.md`). **A tap target is 44px in both dimensions** (`--amb-tap`), settled by a hit test.

## The move to Ambient, part 1 (carried, nothing drawn)

His answers of 14 Nov 2026: each device's own light or dark, five book hues on marks only, Salt Admin
first, a fresh Opus reviewer may gate the first version while Fable is rate-limited, and Selling fast drawn plain with its word.

- **The carrier.** `tools/ambientsync.mjs` is Code/ambient-ds's `consumer/designsync.mjs` with this repo's paths: `--pull` writes
  the token block between the DESIGN tokens markers in `design/ambient/app.css` and copies `ambient.css`, `ambient.js` and
  `icons.svg` beside it, with `tools/ambient.lock.json` (the version, ambient-ds's commit, a SHA-256 of each); `--check` compares the
  copies with the lock (CI has no ambient-ds) and, on a laptop with a clean ambient-ds main beside it, fails once that main has moved on.
  A carried file is never edited here.
- **The icons (27 Dec 2026, his word: one colour per group).** Ambient draws every app's icon from one recipe (its
  `scripts/app-icons.mjs`), and the three Salt apps are one group, on Flare. `tools/app-icons.mjs` asks for them, by hand, since CI has no
  browser; then `node tools/stmt-icon.mjs --sync` and a bump of `CACHE` in `public/sw.js`, which serves them cache first.
- **To the Worker.** `tools/stmt-style.mjs` writes the four as JSON strings into `stmt/statement-css.js` (`AMB_TOKENS`, `AMB_CSS`,
  `AMB_JS`, `AMB_ICONS`) with the site's own layer `design/site.css` (`SITE_CSS`, tokens only; the generator refuses a colour; it was
  Salt Admin's `design/admin.css` until 15 Nov 2026), the browser bar's two colours `AMB_THEME` (Lagoon's base in light and dark, read
  out of the tokens) and the maintenance page's rules `AMB_MAINT_CSS` (cut whole out of ambient.css). The page interpolates them and
  never pastes them into a template literal, where a backslash in `ambient.js` would be eaten.
- **The head and the shell (15 Nov 2026, the kit).** Every page of the statements site opens on one head (`stmt/page.js` `DOC_OPEN`,
  `SITE_STYLE`, `BODY_OPEN`, `ambScript`): no `data-theme`, light and dark following the device, Ambient's rules served without
  their notes (they name Salt QR and Salt Admin). Salt Admin and the Counter each stand in one `.amb-shell.amb-shell--rail` (app
  bar, a hero a place, one dock that stands up as the rail from 960px). Night and Tide, the Aurora, the faces and the salt-ds
  recipes are no longer served there. The guide for the place builders is the kit's notes (kit.md).
- **Counter Shop, the order sheet and spots (16 Nov 2026, place B).** Shop is a stack of the system's parts: a plain line, the way as one
  setting row (`#pWay`, opening the sheet), each book a pane whose heading is the mark thumb (`markThumb`, the one drawing of a mark
  standing alone; the old coin is gone) beside the light's chip (`hLight`, the one function Home and Shop share: Out of stock negative,
  Low on stock warning, Available positive, Selling fast plain), the system's Stepper over the book's walk (`data-amb-values`, the
  list `stepWalk` supplies; a grid walked freely is typed into the same field and read on change, one with only or multiples is read
  only), Add, the basket's line, and the sizes behind the system's More. The basket's figure is a Stat and its one Continue the
  system's foot. The order sheet is a native dialog (`sheetNode`, `sheetShow`; modal, Escape and a tap outside go through the page's
  own dismissal, which waits while Place is on its way); its questions are Segments (the delivery's windows the wrapping Segment), its
  check Rows and Settings, its spots the system's Choice with Edit and Add as pills. The yes or no (`ynOpen`) is the same dialog,
  lying over it: its ids `ynSheet`, `ynGo`, `ynKeep`, `ynX` stay, `ynWrap` and `ynScrim` are gone. No act changed.
- **The heat.** The snapshot engine's `marketHeat` reads the day's supply step of the salt market move: tight at 7 days of cover or
  under, soft past 14, neutral between, and neutral switched off, before the rule's since and on a book with no market. The stock
  document (`STOCK.books[p].heat`) carries it to Salt Admin, which polls it already. It prices nothing.
- Checks: section "The move to Ambient, part 1" (`test/ambient-carry.mjs`, 7 checks, 8 mutations, each red).

## 27 Dec 2026: the theme each person chooses

His word: on Salt Admin, the Desk and Salt Counter, the next time a person uses it they are asked for a colour, Lagoon, Flare, Dusk or Slate, and for
Light, Dark or System; the choice stays, and is changed under Account or Settings. It takes the place of three older rules: the mood as the market's
heat (Dusk while salt is tight, Slate on Shop and on a Desk not live), no Flare on a Salt surface, and nothing asked about light and dark.

- **One engine, `engine/look.mjs`.** Inlined into the master (`node tools/engine.mjs --sync`) and carried to the site as `stmt/look.js`
  (`node tools/looksite.mjs --sync`), each checked by the gate. The sheet is Ambient's own part (`amb-looks`, `amb-look`, 0.7.88).
- **Where it stands.** `data-mood` and `data-theme` on `<html>`, no `data-theme` being System. No shell or sheet names a mood, so all wear it; the
  pages at rest (ended, shut, the 404, a guest's, maintenance, the test surface's shell) name Slate and stay so. The browser's bar takes the ground on
  screen. With none chosen: the Counter and Salt Admin in Lagoon, the Desk in Slate, following the device.
- **Before the first paint.** The head puts on this device's copy: `salt-theme`, `salt-admin-theme` or `salt-desk-theme` in localStorage,
  `{mood, mode, at, who, due}`.
- **The account's copy.** `/account/look`, `/all/look` and the Desk's `/look` keep `{mood, mode, at}`, the moment the server's. `turn` holds the two
  together: a choice that never got through goes up, a newer one comes down, neither asks, and a read that failed never asks. A Desk with no write key
  keeps its own.
- **The ask** comes once a person is in, over a page with no other sheet up, and never on the owner's view of a customer, on the test surface, or on
  the door that goes on to Salt Admin. A tap shows the theme at once; shut without Done it goes back, and the next open asks again.
- **Changed from** Account, This device, Theme; Settings, This app, Theme; and on the Desk the sun at the end of the status, or More on a phone.
- **Log out** keeps the colours on the device and takes the name off them, so the next person to sign in is asked for their own.
- **The heat is said.** Supply tight stands in the status and over the title as before; no colour moves with it. The Desk's charts and map read the
  tokens, so they are drawn again once, as the sheet shuts.
- Checks: section "The theme each person chooses" (`test/theme.mjs`, `test/theme.mutations.json`), and Salt Admin's road in `test/admin-door.mjs`.

## 17 Nov 2026: the move to Ambient, part 2, Salt Admin and Salt Counter (v1528)

His answers of 14, 15 and 16 Nov 2026, and of 17 Nov 2026: Salt Admin and the Counter together, the Desk
later; light and dark follow each device; Salt Admin's mood is the market's heat (Dusk with a "Supply tight" chip while salt is tight; Flare until 21 Dec 2026, his word of 20 Dec: no red mood on a Salt surface,
Lagoon otherwise, Slate on Shop, at rest and signed out), the Counter Lagoon and never Flare, a statement page never Flare; panes 14px apart,
from 1080px the bar beside a full-height rail and what scrolls sliding under it to the screen's foot (20px of room, the rail 24px above the
foot, 20px from its column), the cap above the bar once the page moves; no drop shadow behind a card, pane, rail or bar (v1523), floats
keep theirs; one list with filters; History newest first; nothing opens by itself; the message box stays in view.

- **Everything is Ambient's part.** Every place of Salt Admin and the Counter draws only `amb-*` classes and the site layer's own
  (`design/site.css`, tokens only). `PAGE_CSS` is empty. A record's one main action is `amb-foot` at its pane's foot; splits are
  `amb-split--panes`; places nest as `amb-place` (display: contents) so the pane split is the screen's last child; a hidden mini bar keeps
  no room (Ambient 0.7.15, R27b; the site's 36px stand-in left with it). The parts the move asked for were added to Ambient first (0.7.2 to
  0.7.15: the stepper over values, the week of spans, the mark thumb, the rating, tab counts, the disclosure row, the toast, the savebar,
  panes that scroll on their own), never drawn here.
- **The coin.** A mark standing alone is Ambient's mark thumb (`markThumb`, `markThumbHtml`), ringed in the book's hue (`amb-kind-N`, N the
  book's index in `PSYM` less `_`). His word of 22 Nov 2026 ("the letter inside the glyphs could work too", then "Every coin size"; Ambient
  0.7.34): his letter stands INSIDE the shape, a `text.amb-thumb__letter` on the shape's 24 grid cut out in the coin's ground, and the shape
  takes the coin (24, 32, 40 and 52px in the 36, 44, 56 and 72px coins); no word stands under a shape. It retires his answer of 17 Nov 2026,
  the 44px coin as the shape alone. Ambient draws no letter under 12px, so two cases stay the shape alone: every 36px coin, and three
  letters at 44px (none today: gas is P since his word of 25 Nov 2026, POP before). The one rule is `coinLetter` in `stmt/page.js`, the page's `markThumb` its twin, the suite holding the two to one
  svg; the letter's middle is the grid's but in the droplet (`COIN_CY`). A plain mark of 20px and over keeps its letter as before. The year
  card reads an older line's book by its shape when no letter is drawn (`yearMark`).
- **The toast.** Ambient's one toast (`[data-amb-toast]`, a popover) stands after the Counter's shell, as Ambient's guide places it, never
  inside a shell that hides; Copy link answers in it.
- **The live statement.** Drawn in Ambient (`tools/make_statements.mjs`); a sealed issue is never written again, and a same-date re-run over a
  sealed set is refused unless it says `--retry`.
- **The maintenance page.** One Ambient shell at rest (Slate), its hero the heading and "Back at" sentence, no script, the policy closed.
- **v1527's Change sheet** came in on the old markup and is drawn in Ambient's fields (`sField`, `sSelect`); every act and road as v1527 sent it.
- **How the move was proved.** Seven regressions of the redraw were restored (an account's Phones and computers heading, Record's steppers'
  acts, a name declared twice on each page, Copy link's answer, three Counter words, a link's state said twice) and about 75 sections and
  64 mutation needles re-aimed, each dated and proved red. Every section was run on its own (a throw ends its own process only) before the
  full split suite, which hides what follows a throw.

## 27 Dec 2026: every password has the eye

His word: "Everywhere where password is used on Ambient". The door's password, Salt Admin's password for names and places, the Desk's
passphrase and its write key each stand in Ambient's `amb-peek` (0.7.83): an eye at the end of the box, which ambient.js turns, and which never takes
the focus, so the phone's keyboard stays up. No control of ours shows or hides one. A field that is emptied, used or left is hidden again:
`eyeShut(field)` in `stmt/page.js`, for Salt Admin too; the Desk draws its boxes afresh. Its label is tied by `for`, never round it, and an error is
marked on `.closest('.amb-field')`, since the box's parent is now the eye's. `test/password-eye.mutations.json` holds the door's section red on a box with
no eye.

## Traps in the layer

- A book's hue is its family's place in `PROD_ORDER`, so reordering it repaints books; the site reads the order of the marks
  (`stmt/marks.js`), and the suite holds the two together. `PROD_ORDER` sits inside the generated BOOK block: edit
  `ledger/book.json`, never the master, then `node tools/ledger.mjs`.
- The recolour regex `#[0-9a-f]{6}\b` misses 8-digit hex: sweep for the 6-digit prefix without the
  boundary. A regex over the whole master also matches the rendered DESIGN block: edit only above
  the `DESIGN base` marker.
- Retirement folds are proved with `tools/renderdiff.mjs` (baseline from the committed build, edit,
  build, shoot, compare; `--parts a,b` to re-shoot two). The compare ignores deltas of two or less,
  which is compositing rounding. After any type change probe `document.documentElement.scrollWidth`
  per part at 375px.
