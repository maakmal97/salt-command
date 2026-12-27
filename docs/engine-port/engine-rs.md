# The engine in Rust, as it stands

Stages R6 to R8 of `docs/plan-engine-rust.html`, written 27 Dec 2026. All fourteen modules of the engine are in the crate, and all three groups run beside
their JavaScript in the Desk's Worker. The JavaScript is still the source and still answers. The Desk's page can carry the compiled engine too, and does
not yet: it goes over with group B.

## Where it is

| Path | What it is |
|---|---|
| `engine-rs/src/port/*.rs` | The engine's modules, each written from `engine/<module>.mjs` by `tools/rustgen.mjs`, function for function under the same names. Never edited |
| `engine-rs/src/rt/` | JavaScript's values, lists, objects, texts, dates, Sets and patterns, which the port is written in; the call's memory (`heap.rs`); how a call crosses (`hold.rs`) |
| `engine-rs/src/hand.rs` | The few functions written by hand, each named in `tools/rustgen.mjs` beside the JavaScript it answers for |
| `engine-rs/src/jsnum.rs`, `jsdate.rs`, `v8sort.rs` | The language's figures, dates and sort, to the bit |
| `engine/wasm.mjs` | The switch, the comparison at `both`, the live shadow's allowance and its log |
| `engine/twins.mjs` | The JavaScript half of the crossing, one for the Workers, Node and the page |
| `engine-rs/pkg/salt_engine.wasm` | The binary of record for the Workers and Node: the whole engine |
| `engine-rs/pkg/salt_page.wasm` | The page's: position, pricing and snapshot alone |
| `tools/wasm.lock.json` | The lock that ties both to the crate's sources and compiler |
| `tools/engine-page.mjs` | The page's blocks on the compiled engine, which `tools/engine.mjs` writes when group B is at `wasm` |

## Changing a rule, until R9

Edit `engine/<module>.mjs` as before, then in this order, each a second or two but the build, which takes about a minute from nothing:

1. `node tools/rustgen.mjs --sync` writes the Rust. A form it does not know is refused with its file and line, never guessed at: write the line another way.
2. `node tools/wasm.mjs --build` builds both binaries and their lock (Linux, with the compiler `engine-rs/rust-toolchain.toml` names).
3. `node tools/engine.mjs --sync`, then `npm run build`.

The gate and CI refuse a step left out, by name.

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
and one held in two places is one object in both. The road is the same for the Workers, for Node and for the page, so what is compared on real orders is what the
page will run (27 Dec 2026; until v1747 a call crossed as text).

**In a Worker and in Node nothing is trusted.** Every object handed over is looked at, down to the last, at every call, and what has changed since is sent. What stands is
let go of when the stretch of work it was handed over in ends, so nothing outlives a wait.

**But a booking holds its book.** One booking asks the engine a handful of questions of the whole book, and the view of the open entries asks them for each entry. Nothing
in it writes into the book but the engine's own calls, so at `wasm` the Book names it (`holding`, `engine/wasm.mjs`): it is looked over once and taken as it stands to the
end of that booking or that replay. With any group of the switch off the compiled engine nothing is held, and a call the JavaScript has to answer ends the trust there and
then. The suite looks all the same, at every call, and throws where another hand has written.

**On the page the book is trusted, inside a render and nowhere else.** It is looked over whole when a render's cache opens and whenever `bookDirty()` has moved the book's
state. Between those looks a row of the book is taken as it stands, and what was asked of one row is not asked twice. A question asked with no render open trusts nothing.
So a writer that forgets `bookDirty()` costs no more than it does today: the next render reads the row as it is.

What it costs, in Node (27 Dec 2026): the live book of 4,262 objects takes 14.5 ms to send and 1.2 ms to look over; a small call takes 0.04 to 0.10
microseconds in JavaScript, 0.19 to 0.41 at `wasm` and 1.5 to 2.4 at `both`.

## On the page

The page goes over with group B. `node tools/engine.mjs --sync` then writes the loader, the page's binary and a face for each of the three modules in place of their
JavaScript, and `public/_headers` gains `'wasm-unsafe-eval'` in `script-src`, which lets the page compile WebAssembly and allows no `eval` (his Ask 2). All three follow
the one switch, and `node tools/engine.mjs --check`, in the gate, refuses any out of step. Until then `test/engine-page.mjs` opens the compiled page and
compares every place of the Desk with today's, to the letter.

A browser that runs no WebAssembly (an iPhone in Lockdown Mode) is told so in a sentence, in place of a page with nothing on it.

## At `both`

`SALT_ENGINE` in `wrangler.jsonc` is `js`, `both` or `wasm`, for every group or for each (`A=both,B=js`). At `both` the JavaScript answers on the caller's own
arguments, the Rust runs on them as they stood before the call, and the two answers are compared to the letter with what each left of the arguments. The
caller's own functions are called by the JavaScript alone, so a mint is never asked twice.

In the Worker the comparison is kept within bounds. An isolate may spend sixty thousandths of a second at a stretch, reckoned from what a call was handed, and earns
forty millionths back each thousandth; what is passed over is counted. A first booking is always compared whole, whatever has been spent. A replay of an entry
already booked never is.

The Worker's log says:

| Line | When |
|---|---|
| `engine both: entry <id>: N compared, D differ, X not compared` | each first booking, by its entry's id: **this is what counts a real order** |
| `engine both: <export> differs at entry <id> (n in this isolate)` | a difference found in a booking |
| `engine both: <export> differs (n in this isolate)` | a difference found elsewhere, the first and each hundredth |
| `engine both: N compared, D differ, X not compared, P passed over (this isolate)` | at 1, 10, 100 and so on |

A difference never says a value. **The wait is seven real orders with no difference** (his word of 27 Dec 2026: "No need for 7 days. 7 orders is enough"): seven
entries of the kind `sales` first booked after the version went live, each with its own line at nought, and no other line that says `differs`.

## What is not carried

Some things cannot cross, or are not held by this engine: a list with a hole or a key of its own, an object of a class or with a hidden key, a symbol, a cycle, a
getter that throws, a frozen object that would be changed, a name that every object inherits (`constructor`), a loop past its last turn, a memory past its line, and the
runtime's own refusals, whose words quote the JavaScript's source. Nothing has been written back by then, so in a Worker the JavaScript body answers, at `both` and at
`wasm` alike, and the call is counted (`differences()`). At `both` in the suite it is a failure, so no test makes one unnamed. The page has no JavaScript body
behind it: there such a call is an error like another.

Three belts hold the live Worker: the engine's memory stops at 72 MB of the 128 a Worker has, an instance that has grown past 48 answers no more calls and another is
opened, and a call's loops stop at seventeen million turns between them. Pricing the whole live book takes 15 MB and 323,000.

## The proofs

| Command | What it asks |
|---|---|
| `node tools/section.mjs "R7: the Desk's page"` | the compiled page against today's, place by place and call by call; that no figure is older than the book; the switch, the block and the policy in step |
| `node tools/section.mjs "Rust R8: a booking and a replay hold"` | a book held for a stretch: the JavaScript's own book to the letter, looked at once, and any other hand's writing caught |
| `node tools/section.mjs "Rust R6 to R8"` | the frozen book priced again and again on one instance, days of booking made up at random, every edge a review found, the two belts, and what the translator refuses |
| `node tools/engine-fuzz.mjs` | every export, on books changed at random and on recorded calls |
| `node tools/engine-days.mjs` | whole days of booking by the law itself, both ways, from a seed |
| `node tools/engine-workerd.mjs` | the recorded calls again, inside Cloudflare's own runtime, by the modules and the binary the Worker imports (in the suite too) |
| `npm run test:both` | the whole suite with every call of the engine compared, by hand before a cut-over |
| `node tools/rustgen.mjs --check`, `node tools/wasm.mjs --check` | the Rust is the JavaScript's, and the binaries are the Rust's (the gate) |

Each break of `test/engine-twin.mutations.json`, `engine-r3`, `engine-r4`, `engine-r5`, `engine-wasm`, `engine-hold` and `engine-page` turns its section red, with the crate rebuilt where the line is Rust.
