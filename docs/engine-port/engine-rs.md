# The engine in Rust, as it stands

Stages R6 to R8 of `docs/plan-engine-rust.html`, written 27 Dec 2026. All fourteen modules of the engine are in the crate, and all three groups run beside
their JavaScript in the Desk's Worker. The JavaScript is still the source and still answers.

## Where it is

| Path | What it is |
|---|---|
| `engine-rs/src/port/*.rs` | The engine's modules, each written from `engine/<module>.mjs` by `tools/rustgen.mjs`, function for function under the same names. Never edited |
| `engine-rs/src/rt/` | JavaScript's values, lists, objects, texts, dates, Sets and patterns, which the port is written in; the call's memory (`heap.rs`); how a call crosses (`wire.rs`) |
| `engine-rs/src/hand.rs` | The few functions written by hand, each named in `tools/rustgen.mjs` beside the JavaScript it answers for |
| `engine-rs/src/jsnum.rs`, `jsdate.rs`, `v8sort.rs` | The language's figures, dates and sort, to the bit |
| `engine/wasm.mjs` | The switch, the comparison at `both`, the live shadow's allowance and its log |
| `engine/wire.mjs` | The JavaScript half of the crossing |
| `engine-rs/pkg/salt_engine.wasm`, `tools/wasm.lock.json` | The binary of record, and the lock that ties it to the crate's sources and compiler |

## Changing a rule, until R9

Edit `engine/<module>.mjs` as before, then in this order, each a second or two but the build, which takes about ten:

1. `node tools/rustgen.mjs --sync` writes the Rust. A form it does not know is refused with its file and line, never guessed at: write the line another way.
2. `node tools/wasm.mjs --build` builds the binary and its lock (Linux, with the compiler `engine-rs/rust-toolchain.toml` names).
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

## At `both`

`SALT_ENGINE` in `wrangler.jsonc` is `js`, `both` or `wasm`, for every group or for each (`A=both,B=js`). At `both` the JavaScript answers on the caller's own
arguments, the Rust runs on the arguments as they crossed before the call, and the two answers are compared as text with what each left of the arguments. The
caller's own functions are called by the JavaScript alone, so a mint is never asked twice.

In the Worker the comparison is kept within bounds. An isolate may spend six million characters at a stretch and earns four thousand back each millisecond; what is
passed over is counted. A first booking is always compared whole, whatever has been spent. A replay of an entry already booked never is.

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

Some things cannot cross, or are not held by this engine: a list with a hole, a frozen object that would be changed, a name that every object inherits
(`constructor`), a loop past its last turn, a memory past its line, and the runtime's own refusals, whose words quote the JavaScript's source. Nothing has been
written back by then, so the JavaScript body answers, at `both` and at `wasm` alike, and the call is counted (`differences()`). At `both` in the suite
it is a failure, so no test makes one unnamed.

Two belts hold the live Worker: the engine's memory stops at 72 MB of the 128 a Worker has, and a call's loops at seventeen million turns between them. Pricing
the whole live book takes 15 MB and 323,000.

## The proofs

| Command | What it asks |
|---|---|
| `node tools/section.mjs "Rust R6 to R8"` | the frozen book priced again and again on one instance, days of booking made up at random, every edge a review found, the two belts, and what the translator refuses |
| `node tools/engine-fuzz.mjs` | every export, on books changed at random and on recorded calls |
| `node tools/engine-days.mjs` | whole days of booking by the law itself, both ways, from a seed |
| `node tools/engine-workerd.mjs` | the recorded calls again, inside Cloudflare's own runtime, by the modules and the binary the Worker imports (in the suite too) |
| `npm run test:both` | the whole suite with every call of the engine compared, by hand before a cut-over |
| `node tools/rustgen.mjs --check`, `node tools/wasm.mjs --check` | the Rust is the JavaScript's, and the binary is the Rust's (the gate) |

Each break of `test/engine-twin.mutations.json`, `engine-r3`, `engine-r4`, `engine-r5` and `engine-wasm` turns its section red, with the crate rebuilt where the line is Rust.
