# Products: what is keyed by product, and what is not

Set 22 Sep 2026, on his instruction to state every product-specific variable, everywhere, and
then every product-agnostic one. Written because the desk has traded two products since v228
and has never added a third: oil did not arrive through a workflow, it pre-dated the repo and
was carried in at v339 when the book left the desk, so there is no precedent commit to copy.

This is the reference. It cites NAMES and files, not line numbers, because the work that
follows it moves every line. Rules live in `CLAUDE.md`; mechanism lives in `DESK.md`; this
file answers one question only, which is what a new product touches.

## 1. The registry

Three things name the set of products, and everything else derives from them.

| Name | Where | What |
|---|---|---|
| `PRODUCTS` | `ledger/book.json`, generated into the master's BOOK block | `{id, name, unit, accent, since, note}` per product. The registry. |
| `PROD_ORDER` | the same | the order they appear in, wherever two are shown apart |
| `PROD_IDS` | the master, derived | `PROD_ORDER.filter(p => PRODUCTS[p])`. **This is what code iterates**, not either of the above. |

`DEFAULT_PROD` is `salt` and `PROD` is the one book in view, set only through `setProdView`
(`CLAUDE.md`, the one surface). `setProd` is the lower-level scoping used by `perProduct` and
`parityScan` to walk the books without touching storage or triggering a render.

## 2. Product-specific: the book

**True `{product: value}` maps.** A new product is a data entry and nothing else:
`PRODUCTS`, `PROD_OPENING`, `COUNT_ON`, `PRICE_SET`, `COST_RULE`, and `TIER_OF`, which is
nested customer to product to their % (salt alone, -0.3 to +0.3 since 21 Oct 2026).

**Rows that carry a `product` field:** `sales`, `purchases`, `loans`, `COUNTS`, `selfUseLog`,
`lostDemand`. The field is optional; see section 6.

**`COST_RULE` is the model the rest should follow.** It is keyed by product, each entry
carrying a `kind` and a dated note: `latestCogs` on every book since 05 Oct 2026 (COGS off the
latest purchase, no leak), with `stack`, `landed` and the retired `buyPlusPct` kept in the engine
for a book that states one. `tools/product.mjs` opens a new book on `latestCogs`. The engine reads
the `kind` and never the product's name, so a new rule needs no code.
**The fewest units a cost is read over is not in the book** (25 Nov 2026): `COST_MIN` in `engine/rules.mjs`, keyed by product
like `COST_RULE` but a rule a version sets, his figures typed per book. Under it `latestCogs` blends the newest lots
(`docs/DESK.md`, "A small lot no longer sets the Floor"); a book it does not name prices off its latest lot alone.

**The one structural outlier: quotes.** `supplierQuote` (salt, implicitly, carrying no
`product` field) and `oilQuote` are two separate top-level keys NAMED AFTER THEIR PRODUCTS,
where every other per-product thing is a map. `NOTES` inherits the same split. This is the
only place in the book where a third product needs a code change rather than a data entry.

**Legacy, salt-only, and not keyed at all:** `opening` (`{qty, costPerKg}`) and `STATED_STOCK`
(a bare number). Both are superseded by `PROD_OPENING` and neither was removed.

**Not product-keyed, despite sitting beside things that are:** `AWARDS` is keyed by customer
code; `NOTES` is keyed by book-field name; `contacts`, `roster`, `associates`,
`supplierReceivable`, `customerRefunds`, `INTRODUCTIONS`, `PLACED`, `PEOPLE`, `ONE_OFFS`,
`QUEUE_COMMITTED` and `CASH_COUNT_RETIRED` have nothing to do with product.

## 3. Product-specific: the master

Per-product configuration, all driven off `PROD_IDS`:

| Name | What |
|---|---|
| `stockCostFor(p)` | the inventory rate per product, **derived from that product's lots** since 26 Sep 2026: the walk's `stockCost` (engine `stockBasis`), the stock allocated newest-first onto the received lots at their goods rate, the opening beyond them. `PROD_STOCK_COST` and salt's `STOCK_COST` are gone; nothing is typed. |
| `QUOTES` | product to a function over the two quote globals; see section 8 |
| `LADDER_BY` | per-product overrides merged onto the base `LADDER`, read by `ladderFor` |
| `TIER_RULE` | the pricing rule per product: salt's Median Price (`drift`, `points`, `ceilingX`, `suggest`, `presets`) or a stated board (`fixed`, `rungs`, `grid`, `ceilingX`), and on every book `partner`, a partner's schedule (`partner.rates`, `[[size, a unit], ...]`, read by the engine's `partnerTotal`; his decision of 04 Dec 2026), which the suite requires of every entry. There are no price levels and no `TIER_NAMES` (18 Oct 2026). |
| `RULES.creditUnits` | retail and associate credit caps per product, read by `creditCapFor` |
| `RULES.reorderUnits` | the typed reorder point, now only the fallback for a book with no demand; `reorderFor` reads the measured one from `restockFor` (24 Sep 2026) |
| `PRICE_ENGINE.anchors` | the cost-ladder anchor prices per product, with a derive-from-default fallback in `anchorsFor` |
| `PRICE_ENGINE.sizesBy` | the size ladder per product, read by `sizesFor` |
| `PRICE_ENGINE.boardBy` | which sizes print per product; empty today |
| `PRICE_ENGINE.markupCurve` | salt only, and **dead**: `tierFloorMarkup` has no callers |
| `PRICE_LOCK` | the frozen cost snapshot per product, read by `priceLockState` |

Helpers: `prodOf(row)` maps a row to a product, `inProd(row, p)` tests one, `perProduct` is
the render-once-per-product wrapper that also draws the switch, and `consoBlock` and
`consoOrderBlock` are the whole-book views that add every product together.

`PROFILE_RULE` and `VIEWS` are **not** per-product: one shared set of buyer-profile
thresholds, and seven destinations that do not vary by book.

**Which pages are per-product.** Wrapped in `perProduct`, so they draw the switch and one
book's detail: Receivables, Financials, Inventory, Sourcing, Pricing, Analysis. Scoped to the
active book with a badge only: Today, Rules, Forward, Coverage. **Genuinely cross-product,
reading the whole book with no filter:** Clients and Associates. **Product-blind:** Journal,
Approve, Site orders, and the Ledger by default, which carries an optional product filter
built from `PROD_IDS`. The Whiteboard walks every book in turn.

**The entry form enumerates the registry.** `#wbProd` is built from `PROD_IDS` every time
rather than typed, so declaring a product is the whole of the work; changing it calls
`setProdView`, so it is the same road as the switch. Its own comment says so, and
`parityScan` rule 4 checks it.

## 4. Product-specific: the Counter

`PSYM` maps a product id to an SVG path, and `PSHAPE` maps it to a shape word used for the
aria-label (the reader's name for a mark; it is never drawn, his word of 12 Oct 2026), both in `stmt/page.js`. `PLET` gives a book the letter drawn inside its mark wherever it is
drawn (F8), no mark under 20 px, every letter at `PLET_AT`, one size on one line; `PLET_ROOM` redraws a mark
only where a line of it would cross its letter. In a card the mark is a button with its size under it
(`mtileSvg`, the page's `mtile`). Every mark in `PSYM` stands 2.6 to 21.4 about the centre (his redraw
of 28 Sep 2026), and the suite measures each one; a book with no letter draws its plain mark there. **A product with no mark gets the Ring**, deliberately,
because a blank reads as a fault rather than as an omission. Everything else under `stmt/` is
data-driven: the price list, the guest board, the order form's segment, the order history and
the associate's card all loop over whatever the published data carries. The associates' two
cards carry every book's sales progress and the reward on the tiered books alone (F9 revised, 28 Sep 2026:
`associateSnapshot` and `associateCard` in `tools/book.mjs` loop `PROD_ORDER` and fill `reward` only on the
desk's `tieredBooks()`), so a new book reaches them at once, and its reward only with a Median Price. There is no
hard-coded list of two anywhere in `stmt/page.js`, `stmt/orders.js`, `stmt/refs.js` or
`stmt/send.js`.

The one hard-coded pair is the CSS: `stmt/statement-css.js` declares exactly two product
hues, and it is generated, so a new hue is added upstream and synced.

## 5. Product-agnostic: what a new product never touches

- **`engine/pricing.mjs` and `engine/position.mjs` contain one product string literal between
  them**, `KEY_PLAIN` in the row key (V4a, 28 Sep 2026): salt's keys predate products, so a salt
  row keys as it always did, named or not, and every other book's key ends `|product` with
  nothing added for it; so `tools/product.mjs --rename` moves every key of a book with rows, and
  refuses one until `--orders-done` says no order, entry, draft or fold still holds them. Every other function takes a cost stack `C`, a policy `P` or a row the
  caller already resolved for one product; the engine never asks which product it is pricing.
  The single embedded rule is `walk()`'s `isSalt` gate, which excludes loans and the supplier
  receivable, and the caller sets it as `PROD === DEFAULT_PROD`, so a new book correctly
  inherits neither.
- **`engine/qr.mjs`, `stmt/qr.js`, `stmt/refs.js`, `stmt/send.js`**: no product logic at all.
- **`src/worker.js` and `src/orders.js`**: the reconcile, the nudge, `queueSale`, `ledgerKey`
  and `ovKey` (code, date, total and, off salt, the product, all through the engine's `ovKey`),
  the order thread and the bulletin all pass a product through opaquely. `siteWords` refuses
  the desk's name, a roster code's shape and a pricing word (`LEVEL_WORDS`, a guard), in English, and
  deliberately does not refuse a product's name; the desk has no word check, since it sends no line.
- **Push topics.** `ALERT_TOPICS` is `orders`, `approve` and `salt`, where that last one names
  the morning round and the system's own news, not the product. No topic is per-product. An
  inform (`folded`, `fold-refused`, `suite-red`, `stock`) is kept as KV `inform:last` under its
  own kind and wakes as `salt` (14 Nov 2026): sent under its own name it reached no Desk device
  from 19 Oct 2026, since `sendPush` drops a device whose topics lack the tag. A new wake for the
  Desk goes as one of the three, never a new topic.
- **D1.** `product` is unconstrained `TEXT` on both `entry` and `draft`, and no `CHECK`
  anywhere names a product. **A new product needs no migration.**
- **The roster and the geography.** Parties, places, constituencies and the whole Coverage map
  are party-level. A party is a party on any book.

## 6. The storage convention: an absent product means salt

`row.product` is optional. Absent means salt, because salt is the original book and everything
before v228 is salt whether or not it says so; `PRODUCTS.salt.note` states it and
`migrations/0001_ledger.sql` repeats it in a comment. Today the field is present on 13 of 188
sales and 6 of 26 purchases.

The write side is `if (product !== "salt") row.product = product`, so salt is the omitted
value. The read side is `row.product || "salt"`, which appears 58 times across the master, the
drafter, the fold and the tools.

**This pair is coherent and stays correct at five products.** Salt remains the omitted
default, so every row on a new book always carries its field. It is not a fix list.

What is worth watching is the narrow set of places where that default is applied to INPUT
rather than to stored history, where a missing product means nobody chose rather than this is
salt: `pendingEntry` in `src/orders.js`, where a site order with no product books to salt, and
the asymmetric inserts in `src/drafter.js` and `src/worker.js` where a sale defaults to salt
but a purchase defaults to null.

## 7. Adding a product

**Data, in `ledger/book.json`:**

1. `PRODUCTS.<id>` with `id`, `name`, `unit`, `accent`, `since` and a `note`
2. `PROD_ORDER`, appended. Salt leads, always: `tools/d1.mjs` fails otherwise.
3. `PROD_OPENING.<id>`. Required before the first roll: the fold only rolls a product whose
   `stated` is not null, and otherwise records moves as `uncounted` and updates nothing.
4. `COST_RULE.<id>` with a `kind`. Technically optional, since a product with no rule takes
   the stack, but it is stated deliberately, as salt's and oil's are.
5. `PRICE_SET.<id>` as `{prices: {}, hide: []}`
6. A quote entry
7. `TIER_OF` and `AWARDS` need nothing: both are created per customer on demand.

**The rules, in a version:**

- `COST_MIN.<id>` in `engine/rules.mjs`, the fewest units its cost is read over, his figure. Until a version names it the
  book prices off its latest lot alone, however small, and `tools/product.mjs` says so when it opens the book (his answer
  of 25 Nov 2026).

**The look:**

8. A hue upstream in the design system, then `designsync --pull` and `--sync`, plus its
   `.salt-product--<id>` and `.salt-producttag--<id>` pairs, and the generated
   `stmt/statement-css.js`. Miss that last one and the product's statement rows silently lose
   their accent, because an undefined `var()` with no fallback resolves to nothing.
9. A `PSYM` path standing 2.6 to 21.4 about the centre like the others (the suite measures it) and a
   `PSHAPE` word, or accept the Ring. A `PLET`
   letter only if he gives one, with a `PLET_ROOM` drawing if a line of the mark crosses it: never the book's
   initial in English. The F8 section holds each book's words and
   goes red until the new book's are added there, lettered or not. The Ring carries no letter.
10. Its name in `PRODUCT_WORDS` (`src/orders.js`).
    The suite fails until both carry the book's name, and holds the desk to every word on the
    list.

**Then** `booksync --sync`, build, and read the Whiteboard: see section 8.

**With the Book as the source** (17 Dec 2026, flour): the version carries the registry in git, and once it is live a dispatch of
`cloud-commit.yml` with `open_book: <id>` opens it on the live Book: the registry taken before the day's export, the export, the Book's
base checked against it, the registry put back, `--import`, one commit (`tools/book-open.mjs`). A second dispatch is held and imports
nothing. Until then the next export drops the registry from git again, so dispatch it the same day the version lands.

**The fold enforces this.** `fold.mjs` refuses a row whose product is not in `PRODUCTS`, and
its refusal names the steps. Its own comment calls this the third-product bootstrap path, so
the case was anticipated.

## 8. The traps

- **The quote lookup returns null rather than failing.** `tools/foldcall.mjs` reads
  `({salt: book.supplierQuote, oil: book.oilQuote})[prod]`, so an unregistered product yields
  `undefined || null` and the purchase folds with no quote comparison in its dossier. Nothing
  errors; the note is merely worse. The master's `QUOTES` and `tools/book.mjs` carry the same
  two-entry shape.
- **`PROD_ORDER` is stated twice.** `tools/book.mjs` hard-codes its own copy, and
  `tools/d1.mjs` fails if the two disagree. They must be edited together.
- **`parityScan` is the instrument, not the documentation.** Written at v275, its header says
  the point is product three. It walks `PROD_IDS` and reports unscoped reads on the
  Whiteboard. Rule 1 catches two books reporting an identical commitment, which is the
  signature of a whole-book read presented as one product's. **Rule 2, a book with no orders
  reporting commitments or receivables, could not fire while every book had orders**, so from
  v275 to v779 it had never once run in anger. Opening three empty books at v780 armed it, and
  it reported neither rule 1 nor rule 2: every empty book reads zero revenue, zero receivable,
  zero inventory and zero promised out, so **the unfinished product split of v228 is clean**.
  Rules 3 and 5, never counted and declared but empty, fire on a new book and are not faults.

- **The suite held two-product assumptions of its own, and they only showed at three.** Opening
  the books turned thirteen assertions red, none of them a fault in the desk: a board section
  that guessed which product it was walking from `boardSizes[0] === 0.5 ? "salt" : "oil"` and so
  reported three books as salt; a guest-link check that excluded the book NAMED oil rather than
  books with no ladder; a monthly reconciliation whose own `reduce` over a book with no months
  gave NaN while the desk returned clean zeros; and a page check that expected every switch to
  list every book, when Sourcing skips an empty one by design. A fixture wider than production
  hides this class; only a real third book finds it.
- **`--salt-product-salt` is used as a generic pale hue**, not as salt's product colour, by
  about a dozen ordinary selectors in `design/desk.css` (`.mono`, `.sell`, `.breg`, `.apchip`
  and others). Renaming that token to free it up would recolour half the desk. Oil's hue has
  no such leakage. Note also that `--salt-product-oil` and `--salt-brass` are the same value,
  so oil's product colour is already indistinguishable from ordinary furniture, and that
  `--salt-salt` is the brand ink, one character from `--salt-product-salt`.
- **A new book inherits salt's limits, and the desk now says so.** `creditCapFor` falls back to
  `RULES[...][DEFAULT_PROD]` when a product has no entry of its own (`reorderFor` does so only for a
  book with no demand; any book with a priced sale gets its own measured point from `restockFor`), which is what keeps the breach arithmetic working on a book nobody has set a policy for.
  Printed book by book, that borrowed figure stated salt's 1 unit as candy's own the moment
  three books were opened, under a sentence beginning *Credit caps are per book*. Since v780 the
  sentence names the books that HAVE a cap and then says which ones borrow one. `anchorsFor`
  does the same for the cost ladder's anchors. State the credit cap per product when a book goes live.
- **`Both books` is hard-coded copy** on Financials and Receivables. It states a count, and at
  three products it states a wrong one.
- **The reward is salt-only by string comparison**, in five places in the master and two in
  `src/drafter.js`. That is a real business decision, but as written no new product can ever
  earn without a code edit.
- **`form: "salt"` on a loan row means not cash**, and is not the commodity; the loan's real
  product travels separately in `product`. Every reader only ever tests `=== "cash"`, so it is
  inert, but a reader that tested `=== "salt"` to mean a salt loan would be wrong for every
  oil loan on the book today.
- **A customer's statement no longer blends products** (v782). `tools/make_statements.mjs`
  filtered by party and never by product, the row shape carried none, and the footer summed
  quantities across books: CS6-BS read 117.5 unit over 47.5 of one and 70 of the other. Six
  accounts hold more than one book. Each row now draws its book's mark beside the quantity and
  the footer prints one figure a book, in the book's own order, salt first. The money still
  adds. **An archive gets no mark**, because a back-issue is rebuilt to say what was issued and
  a dated record is not corrected in place; the suite pins that a back-issue carries no `<svg>`
  at all, a rule written for the QR that catches this too.
- **The settlement prose still prints the word salt** regardless of the row's product
  (`make_statements.mjs`, the in-kind settlement lines). Dormant only because no sale on any
  other book has been settled in kind yet, so the first one prints a wrong word to a customer.
- **The Associates page mixes scopes.** Its R1, R2 and R3 totals read the whole book across
  every product, while the reward figures beside them read the one book in view, with nothing
  on screen saying so.

## 9. The order step (his word of 15 Oct 2026)

A customer orders each book in its smallest unit step: **oil 10 to 50 in tens, candy 1 to 50, rice 1 to 100 and gas 1 to 20 in ones**
(his words of 27 Oct 2026 for the last three; they were 1 to 30, 1 to 10 and new). **Two books name their sizes instead of a step**
(27 Oct 2026): salt's grid carries `only`, the halves from 0.5 to 5 then 6.25, 12.5, 25, 50 and 100, no other size to 100, over a grid
that keeps its quarter step so the walk and every priced point are unchanged; PrEP's carried `multiples` [12, 30], any 12N or 30N pills,
over a grid of 12 to 120 in sixes (the book removed 10 Nov 2026; the mechanism stays, no book uses it). Both are read by the engine (`gridOf`, `onGrid`), the price list (`priceSteps` carries them), the Worker
(`sizeAllowed` in `onStep`) and the page (`sizeOk`); `only` cuts only up to the max, and past it Negotiate takes any point of the step. There is one setting, the `grid` of the book's `TIER_RULE` in the master, `{min, step, max}`: `min` is the
smallest order, `step` the order step, `max` where Negotiate begins. The publish carries it in the clear beside the stamp
(`priceSteps`); the page's field takes `min` and `step` from it, and the Worker's `onStep` (`stmt/orders.js`, from `checkPlacement`,
which Place, a customer's amendment and Negotiate all pass through) refuses a size under `min` or off the step with `offStep`. Past
`max` the size is Negotiate's, and still a whole number of steps from `min`. A list from before the grid carries no steps and takes any size.
Salt Admin's own forms (a trade, an amended order) type what was really handed over and are not held to it.

**The step is also the pricing walk's resolution, so it is not free to move.** The engine walks every grid point beneath a size so the
rate never rises across the grid (`walkSizes`). Salt's step moved from 0.25 to 0.5 would drop the points between and raise 1,484 of
2,100 checked salt prices, up to 290 (2 units 220 to 230), so salt stays at a quarter (his answer of 15 Oct 2026). Oil's step
moved from 1 to 10 changes no price: its five points are its five typed rungs, a stated board. **Every board size must be a point of
its grid**, or a listed tile could not be ordered; salt's 6.25 rung is one only because the step is a quarter. The suite holds each of
these (`test/any-quantity.mjs`).

## 10. Gas and PrEP (27 Oct 2026)

The fifth book, `spare`, opened on 22 Sep 2026 to prove that adding a book is a command and retired on 15 Oct 2026, became `gas` on his
word of 27 Oct 2026: `node tools/product.mjs --rename spare gas` (it held no row, so the tool allowed it), then `--add prep --name PrEP`.
Both are live and empty, so the fold refuses a first sale until a lot is entered by hand. **Gas** (named Aroma on 27 Oct 2026 and Gas again on 28 Oct, the id kept) is a twelve-point starburst lettered P (POP until his word of 25 Nov 2026), his choice of an explosion over a diffuser flask; **PrEP** is a
heart-shaped pill lettered PrEP, the one word in a mark: `pletSize` in `stmt/page.js` sets a longer letter so its width stays inside
the heart. Their hues are salt-ds 1.20.0's `--salt-product-gas` (flame) and `--salt-product-prep` (magenta), which replaced the spare hue.
Their names join `PRODUCT_WORDS`, the position engine's word list and the Admin's book-name pattern. The suite section is
`test/gas-prep-books.mjs`.

**PrEP was removed entirely on his word of 10 Nov 2026 (v1499)**, with the one road for it, `node tools/product.mjs --remove prep --with-rows`:
every map key, `PROD_ORDER`, every customer's % on it and its own NOTES lines, and its one row, the count of 02 Nov 2026 (25 units), deleted
with it on his answer "delete the count too", so no write-off is recorded. `--remove` refuses salt, any book with a sale, a lot or a loan
(revenue, cost or cash in every total: his word on that history first), stock rows without `--with-rows`, and a note naming another book.
The hue, the mark, the shape, the letter and the word lists left by their own roads (salt-ds 1.31.0, `stmt/page.js`, `src/orders.js`,
`engine/position.mjs`, `stmt/owner.js`), and the pricing rules (`TIER_RULE`, `sizesBy`, `LADDER_BY`). **With the Book as the source the
book edit is an import**: the day's export (dispatch `cloud-commit.yml` with `export`, which compacts so nothing is open), the command on
that export, `node tools/ledger.mjs`, then `node tools/book-load.mjs --import` with `SALT_BOOK_KEY` and `SALT_ACCESS_JWT`; then the code version. Since 27 Dec 2026 the chain does
all of it for a book with no sale and no lot: a dispatch with `close_book: <id>` (`tools/book-close.mjs`).
The suite's frozen book and `pricing-before-s1c.json` take the same removal, or every pricing section reads the old book.

## 11. Variants: rice's Black 200 and Jelly 100 (18 Dec 2026)

His word of 18 Dec 2026: some products have variants, each with its own cost and price, and customers must buy them with confidence. **A
variant is a book of its own** (its own cost lot, Floor, board, stock, partner rate and ledger rows) in a **family**: `PRODUCTS.<id>.family`
names the family's first book (the first book names itself) and `.variant` is the name a customer reads. Rice is the first family: `rice`,
the book as it was with every row it had, is **Black 200**, and `ricejelly` is **Jelly 100** (20 for 1 unit, 75 for 4, 100 for 7,
ordered at 1, 4, 7 and then in sevens to 70; bought 7 at a time at 70 from SM4-KEP, rice's supplier; a partner 14 a unit until he names
a rate).

- **The Desk** names each in full, the family's word and the variant (`Rice Black 200`, `Rice Jelly 100`), in the family's hue: `prodKind`
  counts families only (`prodFam`), so a variant never moves a later book's hue (gas stays kind 5, flour kind 6).
- **The Counter** draws a variant as its family's mark, letter and hue (`PFAM` in `stmt/page.js`) and writes the variant's name beside the
  mark wherever a line is drawn (`PVAR`): a Prices head (`Black 200`, `Jelly 100`), an order's title (`Jelly 100, 4 units`, `bookUnits`), a
  card's caption, Home's light, the mini bar, the amend legend and a sentence's mark (`markHtml`, `markLead`). The family's word stays the
  mark: no product word is drawn. A reader hears the shape and the name. The statement names it under the size (outside `.stm-size`,
  which the Counter reads as a figure) and gives each variant its own `data-b` after the marks (`BOOK_INDEX`, the page's `BOOKIX`).
- **Salt Admin** names a book's chip as the Desk does (`bookWord`), and a Desk sentence's `Rice Jelly 100` or `ricejelly` is said as
  `Jelly 100` (`noVariant`) before the family's word is taken out.
- **Opening one**: `node tools/product.mjs --label <family> "<name>"` names the family's first book once, then `node tools/product.mjs --add
  <id> --of <family> --variant "<name>"` opens the next one after it, named and coloured from its family; it refuses a name the family
  already has, a family never labelled, and removing a family's first book while it has a variant. Then PFAM and PVAR in `stmt/page.js`
  (the suite holds them to the registry both ways), the book's pricing rules, its quote, and `open_book: <id>` on the day the version
  lands: `tools/book-open.mjs` carries the family's names (`KIN_KEYS`: name, family, variant) with the new book, since the label renamed
  a book the Book already holds. The id joins `QUOTE_BOOKS` and the position engine's word list; `PRODUCT_WORDS` keeps the family's word
  once. The suite section is `test/rice-variants.mjs`.

## 12. Smiley, the seventh book (21 Dec 2026; named Happy until 22 Dec 2026)

His word of 21 Dec 2026: a round smiley with his figure 5 as its nose (`PSYM.happy`, `PLET.happy` "5", the only
letter that is a figure, `PSHAPE.happy` "Grin"). **Named Smiley on his word of 22 Dec 2026; its key stays `happy`** on every row, map and mark, so the
name is held where a page says one: `PRODUCTS.happy.name`, `BOOK_SAY` in `stmt/owner.js` and `src/orders.js`, and `PRODUCT_WORDS`. A name changed in git
reaches the live Book by the same dispatch that opens one (`open_book: happy`; `tools/book-open.mjs` carries a changed name or note onto the export). 25 for 1 unit, 100 for 5, 150 for 10, ordered at 1 to 5, 10 and then in tens to 100
(his cards: 1, 5, 10 and tens in the morning, 2 to 4 added that evening for a sale of 3), walking on past 10 at 15 a unit; bought 100 at a time at 800 from SM4-KEP (`COST_MIN` 100); a partner 9 a unit,
his word of 22 Dec 2026 ("10% margin to the whole number", on 8 a unit). Five came free from CM4-TO: a lot logged at 0 is a gift and
sets no cost (`latestCogs` and the snapshot's `latestLot` pass it over), so the Floor stays on what is paid for, and a sale off it costs 0 until a paid lot lands. The face is drawn one way round and its eyes and grin the other, so the filled coin cuts them out as
it cuts the letter (`test/happy-book.mjs` reads each subpath's signed area). **No hue is left for it**: Ambient has six kinds and every one
is a family's (salt, oil, candy, rice, gas, flour), and no seventh seed passes Ambient's colour-blind rules beside the six (a sweep of hue,
chroma and rung on 21 Dec 2026 found none that clears rose for a protanope in light), so Smiley's coin, chip and chart line wear the plain
ring and the steel series (`prodKind`, `markThumbHtml` and `kindChip` stop at kind 6). A hue for it needs Ambient to move a kind or relax a
rule: his call. A live statement line's book is its place in `BOOK_INDEX` (`stmt/page.js`), which only ever grows (Fable's review of
21 Dec 2026): Jelly 100 keeps `data-b` 6 and Smiley takes 7, so a page sealed before this version still reads every line as the book it was.

## 13. A book customers see, or do not (22 Dec 2026)

His word: "turn a book on or off, so that whether customer can see them or not". Salt Admin, Shop, Now holds **Books customers see**, one Switch a
book. The list of books off is KV `books:off` on the Counter's store (`stmt/books.js`), written whole by `POST /all/maker/books`; before his first tap
it reads as Smiley off and every other on. While a book is off:

- the customer's page cuts it out of the price list, the books coming back, Order again and the associate's card (`booksCut` in `stmt/page.js`). Every
  answer that opens or reads an account carries `off` beside the live verdict (`customerLive`), and `/account/stamp` carries it, so an open page follows
  on its ten-second poll. The sealed list still holds the book: it is off the page, not out of the envelope;
- an order, a change to an order or a join a customer sends for it is refused `bookOff` by the order book (`decidePlace`), a page left open included;
- a group order on it is left off every page but that of a customer already in it;
- he can still place an order for them (Order for them holds every book), and what they already ordered, their statement and their messages stay;
- the practice account follows it too. A store that cannot be read hides and refuses nothing.
