# The engine in Rust, as it stands

Stages R6 to R8 of `docs/plan-engine-rust.html`. All fourteen modules of the engine are in the crate, and since v1760 (29 Dec 2026) the compiled engine
answers alone: in the Desk's Worker, in the tools and the folds, and on the Desk's page. The JavaScript is still the source a rule is changed in until R9, and in a
Worker it stands behind the compiled engine for what cannot be handed over (below).

**The way back** is one word: `SALT_ENGINE` at `js` in `wrangler.jsonc`, then `node tools/engine.mjs --sync`, `npm run build` and the next version. The sync puts the
JavaScript back into the page and takes the word out of its policy.

## Where it is

| Path | What it is |
|---|---|
| `engine-rs/src/port/*.rs` | The engine's modules, each written from `engine/<module>.mjs` by `tools/rustgen.mjs` and laid out by `tools/rustform.mjs`, function for function under the same names. Never edited |
| `engine-rs/src/rt/` | JavaScript's values, lists, objects, texts, dates, Sets and patterns, which the port is written in; the call's memory (`heap.rs`, `settle.rs`, `sweep.rs`); how a call crosses (`hold.rs`) |
| `engine-rs/src/hand.rs` | The few functions written by hand, each named in `tools/rustgen.mjs` beside the JavaScript it answers for |
| `engine-rs/src/laws.rs` | What must always hold of a book, asked of books made up at random (below, "The proofs") |
| `engine-rs/src/jsnum.rs`, `jsdate.rs`, `v8sort.rs` | The language's figures, dates and sort, to the bit |
| `engine/wasm.mjs` | The switch, the comparison at `both`, the live shadow's allowance and its log |
| `engine/names.mjs` | A place's name as it is typed, and what the names' vault keeps: words and never a figure, which the Desk's page and Salt Admin's run as they stand. JavaScript's alone, as the QR encoder is |
| `engine/twins.mjs` | The JavaScript half of the crossing, one for the Workers, Node and the page |
| `engine-rs/pkg/salt_engine.wasm` | The binary of record for the Workers and Node: the whole engine |
| `engine-rs/pkg/salt_page.wasm` | The page's: position, pricing and snapshot alone |
| `tools/wasm.lock.json` | The lock that ties both to the crate's sources and compiler |
| `tools/engine-page.mjs` | The page's blocks on the compiled engine, which `tools/engine.mjs` writes while group B is at `wasm` |

## Changing a rule, until R9

Edit `engine/<module>.mjs` as before, then in this order, each a second or two but the build, which takes about a minute from nothing:

1. `node tools/rustgen.mjs --sync` writes the Rust. A form it does not know is refused with its file and line, never guessed at: write the line another way.
2. `node tools/wasm.mjs --build` builds both binaries and their lock (Linux, with the compiler `engine-rs/rust-toolchain.toml` names).
3. `node tools/engine.mjs --sync`, then `npm run build`.

The gate and CI refuse a step left out, by name.

A needle of `test/*.mutations.json` stays on the JavaScript's own line, and `tools/section.mjs` runs it on the JavaScript whatever the switch says. One that the
Desk's page must notice says `"page": true`: its section reads a page whose engine is the changed module, beside one whose engine is the module as it stands. A needle in
the crate is compiled into the Workers' binary, or with `"page": true` into the page's.

## What it is, and what it is not

The Rust is the JavaScript's own meaning in the JavaScript's own terms: every value is one of the language's values, and only what can be proved to be a
figure or a yes or no is held as one. So a name that is misspelt does not compile, a write to one of the engine's own tables is refused, the figures are
the same to the last bit, and it runs at compiled speed. It is not a set of typed records: a field's kind is not checked by the compiler. That is for after
R9, when the Rust is the source.

## What it asks of the runtime

The language leaves some answers to whoever runs it: the last digit of a power and of a logarithm, the time now, a date in an old form, the case and the accents of
letters. Those are asked of the runtime the engine is in (`engine-rs/src/rt/host.rs`, eight questions), so the answer is the one its JavaScript gives there. It matters:
Cloudflare's runtime, and not Node, ends one logarithm in ten in another digit, and a copy of Node's routine in the crate showed itself only when the recorded calls were
made inside Cloudflare's runtime (27 Dec 2026).

## How a call crosses

What is asked about stands on both sides, an object of the caller's and its twin in the engine's memory, and a call names the twins by where they lie. Nothing crosses
as text but a word met for the first time. An object handed in and handed back is the caller's own again, one the call changed is written back into the caller's own,
and one held in two places is one object in both. The road is the same for the Workers, for Node and for the page, so it is the road real orders were compared
on. The build at its end is the Workers' own; the page has another (below).

**In a Worker and in Node nothing is trusted.** Every object handed over is looked at, down to the last, at every call, and what has changed since is sent. What was sent
stands on for the next question. It is weighed when a stretch of work ends, and let go of where it has come to more than six megabytes; the live book takes two. A
question asked from inside another, by a function or a getter of the caller's, leaves the outer one to look again at whatever the two share.

**An order's question hands over what it reads.** The way back and Salt Admin's lists ask five things of the index of a whole book for each order: they hand over the few
places of that index the order's own keys name (the laws on the last lines of `engine/stages.mjs`), or a tap would send the whole index again for each.

**But a booking holds its book.** One booking asks the engine a handful of questions of the whole book, and the view of the open entries asks them for each entry. Nothing
in it writes into the book but the engine's own calls, so at `wasm` the Book names it (`holding`, `engine/wasm.mjs`): it is looked over once and taken as it stands to the
end of that booking or that replay. Salt Admin's catalogue and its offsets, which only read, name theirs the same way. With any group of the switch off the compiled engine
nothing is held, and a call the JavaScript has to answer ends the trust there and then. The suite takes the book as it stands too, and looks at it before every question
beside that: it throws where another hand has written.

**On the page the book is trusted, inside a render and nowhere else.** It is looked over whole when a render's cache opens and whenever `bookDirty()` has moved the book's
state. Between those looks a row of the book is taken as it stands, and what was asked of one row is not asked twice. A question asked with no render open trusts nothing.
So a writer that forgets `bookDirty()` costs no more than it does today: the next render reads the row as it is. What was asked of a word, or of two, is kept as well,
fifty thousand answers a function, so that a pass over every row of a long book is there for the next pass.

A render's cache is the page's, and the engine keeps its own beside it under the same words. One word was written by both, a book's cost (`pxCost|`), so the page asks
the engine for it: a cost reads the walk of the book in view, and whoever asks first must be the same on both. So nothing asked of a book that is not in view may strike
a cost: the status asks salt's heat under every book, and `marketHeat` reads the day's cover alone. A new word stays one side's own.

What it costs, in Node (27 and 28 Dec 2026): the live book of 4,262 objects takes 9 to 14 ms to send and half a millisecond to look over; a small call on a row of it takes under
a tenth of a microsecond in JavaScript, 0.8 at `wasm` and 1.9 at `both`. A view of twenty open entries takes 8 ms in JavaScript, 61 at `both` and 57 at `wasm`, a
booking 3, 26 and 14, each working out what the next section says.

## On the page

While group B is at `wasm`, `node tools/engine.mjs --sync` writes the loader, the page's binary and a face for each of the three modules in place of their
JavaScript, and `public/_headers` carries `'wasm-unsafe-eval'` in `script-src`, which lets the page compile WebAssembly and allows no `eval` (his Ask 2). All three follow
the one switch, and `node tools/engine.mjs --check`, in the gate, refuses any out of step. `test/engine-page.mjs` opens this page beside the same page on the
JavaScript and compares every place of the Desk, to the letter.

A browser that runs no WebAssembly (an iPhone in Lockdown Mode), that does not know the policy's word (before Firefox 102 or Safari 16, of 2022), or that will not
start an engine this large on a page's own thread (before Chrome or Edge 115, of July 2023, or Samsung Internet 23, of October 2023; the bound was 4 KB until then and
is 8 MB since) is told so in a sentence, in place of a page with nothing on it. That page goes on looking for a newer build, so a mended Desk comes to it by itself. No
log shows it: who meets it has to say so. A browser from before 2021 may not read even the script that says it, and then shows a Desk that does nothing.

**The page's own script stands in three parts** (28 Dec 2026): the engine, the book with the map, and the Desk's own code. A browser runs a part once it has come, so the
engine is unpacked and opened and the book is read while the rest is on its way. The parts share one scope, so no name may stand in two of them. One that throws
does not stop the next, so the third begins by naming the engine: where the engine was refused, nothing of the Desk runs. And no question is asked of a row before
`applyOverlay()` has laid the rows out anew (`deskHeat`), or the book would be handed over twice as the page opens.

## The memory of a call

Nothing in the engine's memory is collected: what a function made goes when it returns, but for its answer and for what something older points at.

**What an answer was made from goes as well**, on the page since the switch and in the Workers' build since v1761 (29 Dec 2026), so that both are one text and differ only
in the modules they answer for. A render keeps its answers in one cache, older than all of them, so all that was made on the way to an answer stood to the render's end,
and on a book fourteen months longer Pricing asked for more memory than an instance may have. So where such a function returns, what still counts is found, moved down to
where the function began, and the rest given back (`engine-rs/src/rt/sweep.rs`): where the function made a megabyte, and at every such end once a question
holds eight, since a question that asks a function for each customer leaves a little by each. The translator gives a function that only calls others one more such end,
where neither it nor anything it asks sets a name outside it, and so it does one that is handed to another of the engine's: what a kept answer was made from goes before
the answer is written where the render keeps it. A book twenty-eight months longer at today's pace is drawn within 16 MB, and one of 16,000 sales and 440 customers
within the 72 an instance may have.

## The switch, and `both`

`SALT_ENGINE` in `wrangler.jsonc` is `js`, `both` or `wasm`, for every group or for each (`A=both,B=js`). Node reads that same word where none is set for it, so the
tools, a fold, the suite and CI ask the engine that answers in the Worker; `both` is the Worker's alone, and Node reads it as `js`. A Worker's isolate that outlives a
deploy follows the word where it moves. The suite is strict in every shard: two engines that differ throw, and so does another hand's writing into a book that is held.

At `both` the JavaScript answers on the caller's own arguments, the Rust runs on them as they stood before the call, and the two answers are compared to the letter with
what each left of the arguments. The caller's own functions are called by the JavaScript alone, so a mint is never asked twice.

In the Worker the comparison is kept within bounds. An isolate may spend sixty thousandths of a second at a stretch, reckoned from what a call was handed, and earns
forty millionths back each thousandth; what is passed over is counted. A first booking is always compared whole, whatever has been spent. The calls of a replay are not
compared one by one.

**What goes on the record is worked out by both, whole, until R9** (`twice`, `engine/wasm.mjs`). A call compared by itself says nothing of the Rust answering many of
them in a row with a book held between, which is how it works once it answers alone. So a booking, and the Book's view of its open entries, are each worked out a second
time, on a copy of their own, and the two outcomes compared to the letter: at `both` the second time is the Rust's alone, and at `wasm` the JavaScript's. Where they
differ the JavaScript's is given, in either place, and the log says so. A tool's fold is not worked out twice: the Book is the source.

The Worker's log says:

| Line | When |
|---|---|
| `engine both: entry <id>: N compared, D differ, X not compared` | each first booking, by its entry's id: **this is what counts a real order** |
| `engine both: <export> differs at entry <id> (n in this isolate)` | a difference found in a booking |
| `engine both: <export> differs (n in this isolate)` | a difference found elsewhere, the first and each hundredth |
| `engine both: <export> not compared: <kind> (n in this isolate)` | a call that could not be handed over, the first of each export and each hundredth |
| `engine both: a booking by the Rust alone: the same, N of its calls by the JavaScript` | each first booking worked out a second time, by the Rust alone; the same for `a view of N open`. **A real order counts with both of its lines** |
| `engine both: a booking by the Rust alone: differs (n in this isolate)` | an error: the two outcomes are not the same, and the JavaScript's was given |
| `engine both: N compared, D differ, X not compared, P passed over (this isolate)` | at 1, 10, 100 and each thousandth |
| `engine wasm: entry <id>: booked by the Rust, N of its calls by the JavaScript` | at `wasm`, each first booking |
| `engine wasm: a booking by the JavaScript as well: the same (n in this isolate)` | at `wasm`, the first and each hundredth; the same for `a view of N open`; `differs from the JavaScript's, which is given` is an error |
| `engine: <export> answered by the JavaScript: <kind> (n in this isolate)` | at `wasm`, a call the Rust gave back and the kind of thing that could not be handed over, or what stopped the machine (`a fault of the engine's own: Maximum call stack size exceeded`), the first of each export and each hundredth. **None of these, and none that says `differs`, for fourteen days is what R9 waits for** |

A Worker asks the engine some two thousand things while it starts, where its log keeps nothing: those lines are said by its first request. Cloudflare keeps the log for
seven days and no longer, so the fourteen are read once a week, each reading written on R9's pull request.

No line ever says a value. **The wait was seven real orders with no difference** (his word of 27 Dec 2026: "No need for 7 days. 7 orders is enough"): seven
entries of the kind `sales` first booked after v1750 went live, the version whose engine is this one, each with both of its lines and nought in the first, and no
other line that says `differs`. It ended at seven orders, booked from 28 Dec 2026, 09:37 to 28 Dec 2026, 23:59.

## What is not carried

Some things cannot cross, or are not held by this engine: a list with a hole or a key of its own, an object of a class or with a hidden key, a symbol, a cycle, a
getter that throws, a name that every object inherits (`constructor`), a loop past its last turn, a memory past its line or one the runtime will not give. Nothing has
been written back by then, so in a Worker the JavaScript body answers, at `both` and at `wasm` alike, and the call is counted (`differences()`). At `both` in the suite
it is a failure, so no test makes one unnamed. The page has no JavaScript body behind it: there such a call is an error like another. A getter is read once, as its
object is handed over.

**A question of the page's that ends in a fault costs the page nothing it had** (since v1761). The instance is given up and another begun at the next question, and what
the render had already kept is handed over to the new one first, so a render ends on the figures it began with. A book that cannot be handed over at all is asked for
again whole at the next question, never answered out of what was kept of the one before.

**What the language refuses, the Rust refuses** (since v1761): a thing asked of nothing, a call of what is no function, a list too long. The words are the language's to the
letter where they are fixed (`Cannot read properties of null (reading 'rid')`); where the runtime quotes its source they name the thing alone (`forEach is not a function`,
not `recs.forEach`), and there the two are held alike by their kind. An object that will not be written in, being frozen or holding a key that is only read, is tried on a
stand-in first: the refusal is the runtime's own, and nothing of the caller's has been written, where the JavaScript leaves the half it had done.

Three belts hold the live Worker: the engine's memory stops at 72 MB of the 128 a Worker has, an instance that has grown past 48 answers no more calls and another is
opened, and a call's loops stop at seventeen million turns between them. Pricing the whole live book takes 7 MB and 323,000.

## The proofs

| Command | What it asks |
|---|---|
| `node tools/section.mjs "R7: the Desk's page"` | the compiled page against the same page on the JavaScript, place by place and call by call; that no figure is older than the book; the switch, the block and the policy in step |
| `node tools/section.mjs "Rust R8: a booking and a replay hold"` | a book held for a stretch: the JavaScript's own book to the letter, looked at once, and any other hand's writing caught |
| `node tools/section.mjs "Rust R7 and R8: the road"` | the crossing at its edges: a memory that moves at every call, that ends or cannot be had, a book that cannot cross, a word that outlasts its call, figures and keys of an odd kind |
| `node tools/section.mjs "Rust R6 to R8"` | the frozen book priced again and again on one instance, days of booking made up at random, every edge a review found, the two belts, and what the translator refuses |
| `node tools/engine-fuzz.mjs` | every export, on books changed at random and on recorded calls |
| `node tools/engine-days.mjs` | whole days of booking by the law itself, both ways, from a seed; with `--held 25`, that many entries one after another on a book held for all of them |
| `node tools/engine-workerd.mjs` | the recorded calls again, inside Cloudflare's own runtime, by the modules and the binary the Worker imports (in the suite too) |
| `npm run test:both` | the whole suite with every call of the engine compared, by hand before a cut-over |
| `node tools/rustgen.mjs --check`, `node tools/wasm.mjs --check` | the Rust is the JavaScript's, and the binaries are the Rust's (the gate) |
| `node tools/wasm.mjs --tests` | the crate's own tests, as it ships and with whatever is given back written over at once (CI): calls made up at random that make, sort, cut, copy and walk things, are handed to one another and refuse half way, each thing held beside a plain picture of it; that what many small functions make does not stand to a question's end; and the three laws |

Each break of `test/engine-twin.mutations.json`, `engine-r3`, `engine-r4`, `engine-r5`, `engine-wasm`, `engine-hold`, `engine-road` and `engine-page` turns its section
red, with the crate rebuilt where the line is Rust. The breaks of the engine's memory and of the three laws (`test/engine-crate.mutations.json`) turn the crate's own
tests red: `node tools/wasm.mjs --tests --breaks`, or those of a list of one's own after it.

**The three laws** (`engine-rs/src/laws.rs`) ask the booking law itself of books and entries made up at random, with a second book kept beside each on paper, in whole
hundredths, by plain rules that borrow nothing from the engine. After every batch the book says what the paper says of each shelf and of each row.

1. What stands on a shelf is what came in less what went out: sales and lots, what is restated, lent, lost and counted. It is never below nothing while nothing is
   handed out that is not there: the engine books a handover past the shelf, and it is the drafter that flags one. A batch leaves the book its entries leave one at a
   time, and what is left of the lots is the shelf.
2. An undo gives the same book back, the newest step first, and so does a cancellation taken back. What stays by design: a refund an undone step raised, which is his to
   close; and the two dates an undo clears and never brings back (paid in full, last handed over).
3. A payment goes no further than its row has room for. One measured before other money reached its row is refused where it no longer fits, with all of its batch; one
   that he approved past the room is booked, and the rest is owed back; one on a cancelled row is refused.

Each draws 300 books at a run; `SEED=1 SEEDS=3000` before the command draws more, and a failure names its seed.
