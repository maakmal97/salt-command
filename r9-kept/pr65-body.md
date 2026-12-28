**Waits for seven clean orders. Not to be merged before they are counted.** Seven real orders must be booked at `both` with no difference between the two engines, counted from 27 Dec 2026, 19:00:18 UTC (v1750 live). His words: "No need for 7 days. 7 orders is enough" (27 Dec 2026). Then, asked on 28 Dec 2026 "Once seven real orders match with no difference, do you want the Rust engine switched on for the live Desk and order bookings, including that change to the Desk's security setting?", he answered "Yes." (01:36 UTC).

## What changes

`SALT_ENGINE` goes from `both` to `wasm` for all three groups: R6 to R8 of `docs/plan-engine-rust.html`, one switch and what follows from it.

- **The Rust answers alone**: in the Desk's Worker, in the tools, the folds and the suite, and on the Desk's page.
- `node tools/engine.mjs --sync` writes the compiled engine into the master in place of the JavaScript of position, pricing and snapshot, and `'wasm-unsafe-eval'` into the page's `script-src` in `public/_headers` (Ask 2). It lets the page compile WebAssembly and allows no `eval`.
- `MEMORY.md`, `docs/engine-port/engine-rs.md` and the plan page say what stands. Their dates and counts are open places, `{{V}}`, `{{DAY}}` and the like, filled in before this lands.
- The JavaScript stays in the repository until R9: the source a rule is changed in, the answer where a thing cannot be handed over, and the second opinion on every booking and on the Book's view.

## Live changes

- The Desk and, with it, Salt Counter are deployed. No migration, no binding, no secret.
- One policy change: `'wasm-unsafe-eval'` on the Desk's page. The Counter's and Salt Admin's policies are not touched.
- The Workers' binary is byte for byte the one the orders are counted on: `engine-rs/pkg/salt_engine.wasm`, sha256 beginning `536de80f4026`.
- No price, amount, count or order changes, and no word on a screen but the version's own notes.
- An iPhone in Lockdown Mode runs no WebAssembly: the Desk says so there in a sentence.
- A browser has to know the policy's word: Chrome 97, Firefox 102 or Safari 16, and later. The devices that take the Desk's notifications stand on the services of Apple, whose own needs iOS 16.4, Google, Mozilla and Windows (read 28 Dec 2026, by service alone).

## The branch's other commits

The commits of R9, and the scripts that land them (`r9-kept/STATE.md` at `275ea8c`), stand behind a merge on this branch, so that the work is not on one machine alone. That merge leaves the tree as it was, to the byte, so the files changed here are the switch's alone. **It lands by a squash, never by a rebase or a merge commit.**

## The way back

`SALT_ENGINE` at `js` in `wrangler.jsonc`, `node tools/engine.mjs --sync`, `npm run build`, the next version. The sync puts the page's JavaScript back and takes the word out of the policy. Nothing is stored in a new shape.

## Checks

- 123 sections that touch the engine or the page, strict, in a copy with this switch thrown: 2,819 checks green, none red. The whole suite is this pull request's own run, with the compiled engine answering.
- Every place of the Desk drawn by both engines and compared to the letter: the live book on a laptop and on a phone with every sheet opened, salt sold out, and a book fourteen months longer at both widths. 28.6 million answers, none different. Safari's engine (WebKitGTK 2.52.6) at 390 and 1180: the same.
- The phone's profile, against v1755: the 13 places in 4.8 s against 6.0 the first time and 4.2 against 5.2 the second, no place slower; the Desk ready as soon as before (3.48 s against 3.50, twenty openings of each in turn), the longest single block 1.46 s against 1.51. Nine openings of each had said 3.2 against 3.3: too few to tell so little. The page is 206 KB heavier to fetch, against a line of 300.
- What the JavaScript answers is on record for its removal, over 61,677 calls and 804 made-up entries (to come with R9). Asked of this version, its Workers' binary, the same with no JavaScript to fall back on, and its page's binary: none answered otherwise.
- Slower: the opening in Safari's own engine, 0.55 s against 0.51 at a desktop's speed; a new version's first open, about a tenth of a second at 10 Mbit/s for the heavier page; and with fourteen more months in the book the Desk's opening on a laptop, 2.0 s against 1.9.

<details><summary>How the orders are counted</summary>

Run in Cloudflare's API tool (`execute`). It reads kinds and times alone, never a row or a party.

```js
async () => {
  const FROM = "2026-12-27T19:00:18Z", from = Date.parse(FROM), to = Date.now();
  const q = async (needle, extra = []) => {
    const r = await cloudflare.request({ method: "POST", path: `/accounts/${accountId}/workers/observability/telemetry/query`, body: { queryId: "engine-both", timeframe: { from, to }, view: "events", limit: 1000,
      parameters: { datasets: ["cloudflare-workers"], filters: [{ key: "$workers.scriptName", operation: "eq", type: "string", value: "rhecyfkwwn3j" }, ...extra], ...(needle ? { needle: { value: needle, isRegex: false, matchCase: false } } : {}) } } });
    return ((r.result.events && r.result.events.events) || []).map((e) => ({ at: new Date(e.timestamp).toISOString(), text: String(e.source?.message || "") }));
  };
  const [entries, alone, differs, notCompared, totals, errors] = await Promise.all([q("engine both: entry"), q("by the Rust alone"), q("differs"), q("not compared:"), q("engine both:"),
    q(null, [{ key: "$metadata.level", operation: "eq", type: "string", value: "error" }])]);
  const dbs = await cloudflare.request({ method: "GET", path: `/accounts/${accountId}/d1/database`, query: { name: "salt_ledger" } });
  const d = await cloudflare.request({ method: "POST", path: `/accounts/${accountId}/d1/database/${dbs.result[0].uuid}/query`,
    body: { sql: `SELECT collection, COALESCE(amend_kind,'') AS kind, status, decided_at FROM draft WHERE decided_at >= '${FROM}' ORDER BY decided_at` } });
  /* the drafter's own report carries an empty list "differs":[], so only the engine's lines are read */
  const mine = (l) => l.filter((e) => e.text.startsWith("engine"));
  return { now: new Date(to).toISOString(), decided: d.result[0].results, entries: entries.map((e) => [e.at, e.text.replace(/entry \S+/, "entry #")]), alone: mine(alone).map((e) => [e.at, e.text.slice(0, 110)]),
    differs: mine(differs).map((e) => [e.at, e.text.slice(0, 120)]), notCompared: mine(notCompared).map((e) => [e.at, e.text.slice(0, 120)]), last: mine(totals).slice(0, 1), errors: errors.map((e) => [e.at, e.text.slice(0, 100)]) };
}
```

An order counts when its row in `decided` has the collection `sales`, no kind and the status `approved`, and the log has beside it, within a second or so of `decided_at`, `engine both: entry # : N compared, 0 differ, 0 not compared` and `engine both: a booking by the Rust alone: the same`. All seven clean means also: `differs` and `notCompared` are empty, `last` says 0 differ and 0 not compared, and no error names the engine. One difference stops this, and is looked into before anything else.

The count goes on over other versions while none changes `engine/`, `engine-rs/`, `src/book.js`, `src/maker-inputs.js` or `SALT_ENGINE`, and `sha256sum engine-rs/pkg/salt_engine.wasm` still begins `536de80f4026`. A version that changes a rule starts it again from its own deploy.

</details>

<details><summary>How it lands, once the seven are clean</summary>

1. `git fetch`, wait out any Actions run, read the queue (`node tools/drain.mjs --status`, `node tools/drafts.mjs --list` and `--approved`).
2. `git merge origin/master`, and commit the merge before the rest (`node tools/land.mjs` refuses a tree that does not hold origin/master). Conflicts in `public/desk.html` and `public/rev.json`: take master's side. One in the master's ENGINE blocks: take either, the sync below writes them. `sha256sum engine-rs/pkg/salt_engine.wasm` must still begin `536de80f4026`.
3. Fill the open places in `wrangler.jsonc`, `MEMORY.md`, `docs/engine-port/engine-rs.md` and `docs/plan-engine-rust.body.html`: `{{V}}` the version it takes (`v1756`, or whatever is then next), `{{DAY}}` the day (`28 Dec 2026`), `{{ORDERS}}` the count as a word that begins a sentence (`Seven`), `{{COUNT}}` the same in lower case, `{{FROM}}` and `{{TO}}` the first and last order's booking in Kuala Lumpur (`28 Dec 2026, 09:00`), `{{R9}}` fourteen days after `{{DAY}}`. `grep -rn "{{[A-Z]" MEMORY.md wrangler.jsonc docs` then finds nothing.
4. `node tools/engine.mjs --sync`, the plan page built again (in `ambient-ds`: `node scripts/build-page.mjs <salt-command>/docs/plan-engine-rust.body.html <salt-command>/docs/plan-engine-rust.html "Rust engine plan"`), `npm run build`.
5. `git add` those paths, then `node tools/land.mjs <notes.json>` with the notes below, their places filled the same way. It bumps, builds, gates and commits.
6. Push, wait for the checks, merge, watch `cloud-commit.yml` to "The phone is serving it", then read the Worker's log: `engine wasm: entry <id>: booked by the Rust, 0 of its calls by the JavaScript` on the next booking, and no line that says `answered by the JavaScript` or `differs`.

```json
{
 "t": "THE ENGINE IN RUST ANSWERS, ON THE SERVER AND ON THE DESK",
 "n": [
  "<b>The engine in Rust now works everything out:</b> every price, the book, each order and each fold, on the server and on the Desk itself. No figure and no word on a screen changes: every place of the Desk was drawn by both engines and compared to the letter.",
  "<b>{{ORDERS}} real orders were booked by both first,</b> whole, from {{FROM}} to {{TO}}, with no difference between the two.",
  "<b>Quicker from screen to screen.</b> On the test phone the Desk's 13 places open one after another in 4.8 s where they took 6.0. The Desk itself opens in the time it did before, and its page is 206 KB heavier to fetch, once a version.",
  "<b>It stays quick as the book grows.</b> With fourteen more months in it, on the laptop's test, Clients opens in 0.9 s where the old engine would take 1.3, and Pricing in 1.4 s where it would take 2.2. The Desk itself would then open a tenth of a second later.",
  "<b>The old engine still checks the new one</b> each time an order is booked, until it is taken out for good. One word puts it back."
 ],
 "kind": "minor",
 "s": "The engine in Rust answers, on the server and on the Desk",
 "body": "R6 to R8 of docs/plan-engine-rust.html. SALT_ENGINE goes from both to wasm for all three groups in one version, after {{COUNT}} real orders booked at both\nsince v1750 with no difference ({{FROM}} to {{TO}}). The Worker, the tools, the folds, the suite and the Desk's page follow that one word, and the page's policy\ngains 'wasm-unsafe-eval', which allows WebAssembly and no eval (Ask 2).\n\nOn the page the engine's memory is cleared as a screen is drawn (engine-rs/src/rt/sweep.rs), so a book fourteen months longer is drawn within the memory a\nphone allows; the Workers' binary is the one compared on the orders, byte for byte.\n\nUntil R9 a booking and the Book's view are still worked out by the JavaScript as well and compared before one goes on the record. The way back: SALT_ENGINE at\njs in wrangler.jsonc, node tools/engine.mjs --sync, a build and the next version.\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01WgyLGd4MG9DgYQVC4F9YRv"
}
```

</details>

---
_Generated by [Claude Code](https://claude.ai/code/session_01WgyLGd4MG9DgYQVC4F9YRv)_

