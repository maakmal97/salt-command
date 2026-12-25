# jsdom 31 in salt-command: notes for the next jsdom work or upgrade

Written 04 Dec 2026 (MYT) by the session "Upgrading Salt jsdom 31". For Claude sessions. Facts first; each figure says verified, estimate or assumption, and n.
Branch `claude/jsdom31`, one version, one commit a part, in order: the bump; nineteen checks re-aimed; the 7d check by shape; weak re-aims tightened;
hand proofs as manifests; comments and docs; these notes; the brass claim to Ambient's tokens; the exact pin and the canary section; S7 Rewards' 16px;
the brass claim against a Counter value for Ambient's tokens; env() and unanswered width queries; the brass claim against Ambient's accent; then the
measured result. Find them with `git log --oneline --grep=jsdom` (hashes are not kept here: a squash would change them).

## 1. What changed and why

- Dependency: jsdom 30.1.1 to 31.0.1 (package.json one line, package-lock.json 182 to 173 packages; verified).
- 31 drops `@asamuzakjp/dom-selector`, `css-tree`, `@asamuzakjp/css-color` and `@bramus/specificity` for its own CSS engine in `lib/jsdom/living/css`.
- `engines` identical in both: `^22.22.2 || ^24.15.0 || >=26`. Node: CI `node '24'`; Workers Builds 24.22.1 (read from its log, verified).
- Why: speed and fidelity. Selectors: a 12k-node page, 9 selectors, 110 ms on 30.1.1 vs 16.6 ms on 31.0.1 (another session's micro-benchmark;
  Fable's re-run of `qsa-bench` read 119.8 vs 16.1 ms, 7.4x; verified, n=1 each, different runs). 30.1.3 (dom-selector 10.0.8) was no better.
- Larger gain is fidelity: `getComputedStyle` now reads as Chromium. No app bug and no blocking jsdom bug was found; five of the six behaviour changes below
  agree with Chromium. The sixth, `env()` with no fallback, does not (2.1, item 6), and it made one check vacuous without a red.
- Origin of the lane: the session "Tracing Salt Suite Heap Crash" tried 31 as a speed lever after fixing a V8 heap crash (the Desk's `chartWait` queue;
  jsdom never loads `assets/chart.umd.js`, so each render's part stayed pinned; master 48d3939b; `settle` in `test/desk-dashboard.mjs` still matters because
  31 loads no subresource without `resources`). It bumped jsdom in a worktree with its own node_modules, found 19 checks red in 12 sections, re-aimed them,
  full suite green: 13,776 passed, 0 failed, 1,048 sections (verified), then handed over at about 16:15 MYT.
- `tools/jsdom-fast.mjs` still applies on 31 and buys nothing: 31 clears the named-element cache only when one of the five named elements
  (embed, form, iframe, img, object) enters or leaves (`Node-impl.js:147-186`); 30.1.1 cleared it on every insertion. Verified by reading the code;
  a timed with/without run (`SALT_JSDOM_STOCK=1`) read 12.0 s of CPU without it and 12.8 s with it (6.1). Kept in this version; retired with its section
  on 04 Dec 2026 in a lane of its own (section 8).
- jsdom reaches deploy outputs only through `openMaster` and `readBook`: `tools/ledger.mjs:179`, `foldcall.mjs:335`, `stmt-publish.mjs:440-470`, `standing.mjs:141`,
  `d1.mjs:254` (the D1 seed, `cloud-commit.yml:622`), `reward-open.mjs:59`, `pricelist.mjs:244`; `gate.mjs` through `ledger.mjs --check` (fail-closed).
  `make_statements` and `build` use none. No chain tool reads computed style, media or focus (Fable, verified by reading): the Desk's `setProd` is `PROD` plus `recompute`.

## 2. Traps

### 2.1 The five behaviour changes (symptom in a test, fix)

1. `getComputedStyle` resolves `var()`. Symptom: a check that compared token text (`var(--amb-radius-xl)`, a `calc` max-height) now sees `32px` or `744px`;
   a negated test (`!/brass/.test(fill)`) now passes always. Fix: set the token on the element to a sentinel (`rgb(1, 2, 3)`, `13px`) and require the read to follow it (5.2).
2. A zero length is written `0px`. Symptom: `=== "0"` red. Fix: `/^0(px)?$/` (as `test/desk-frame.mjs:48`) or compare `0px`.
3. A rule's `cssText` folds longhands into shorthands: `grid-area`, `overflow: hidden auto`, `all: unset` read as every longhand unset;
   `min-height:0;min-width:0` comes out as a bogus `min-size: 0px`. Symptom: a regex on `cssText` for a longhand finds nothing or finds the shorthand.
   Fix: read a rule by longhand, `style.getPropertyValue("grid-column-start")` (5.3).
4. Media queries are answered for a fixed 1024x768 window, fine pointer and hover. Symptom: at a phone width the 720px card stands in for the foot sheet;
   every `openMaster` window is the Desk under 1080px; tablet and phone sections read the wrong cascade. Redefining `innerWidth` changes nothing in CSS
   (page scripts still read it). Fix: answer every width feature for the width read, a holding one as `(min-width: 0px)`, a failing one as `(max-width: 0px)` (5.1).
   Turning only the holding queries into `all` leaves `(max-width:1079.98px)` live at 1180 or 1440.
5. `focus()` does nothing on an element that is not rendered (a hidden ancestor). Symptom: `document.activeElement` stays `body`. Fix: enter the place first, as a customer
   does (5.4).
6. NOT as Chromium: a declaration holding a fallback-less `env(safe-area-inset-*)` computes to its initial value: `calc(16px + env(safe-area-inset-left))` reads `0px`
   (Chromium 16px; 30.1.1 returned the text). Symptom: none, which is the danger: a 16px body gutter and a 24px door padding both read `0px`, so a "no gutter" check
   stayed green. Fix: give every bare `env(...)` a `, 0px` fallback in the rewritten CSS (`envAtZero` in `test/jsdom-answers.mjs`), as Chromium reads it at an inset of 0.

### 2.2 Still true on 31

- `window.matchMedia` is still undefined. The stub at `tools/payload.mjs:77` still answers page scripts; only CSS is evaluated, at 1024x768.
- No subresource loads without `resources`; `settle` in `test/desk-dashboard.mjs` still lets the chart waiters go.
- No sized `@container` rule ever applies, named or not (30.1.1 and 31.0.1 alike; `lib/jsdom/living/css/match/container.js` holds a container query only
  when it has none). The served sheets carry 54 (40 in AMB_CSS, 14 in SITE_CSS), so every read leaves Ambient's `@container amb (min-width: 960px)` and
  `(max-width: 959px)` layouts off where Chromium applies one. The width guard scans `@media` only for that reason; the canary pins it, and when it turns red
  the rewrites must answer `@container` too.

### 2.3 The vacuous-check trap (the most important lesson)

A check that was meaningful because jsdom 30 returned token text can stay green on 31 and prove nothing. Two found in 50 `getComputedStyle` sites walked:
- `test/verify.mjs:42148` "a chosen pill on the Counter is a brass hairline": `!/brass/.test(x.fill)` passes always once `var()` resolves to rgb; its two PAGE_CSS mutations had gone unnoticed.
- `test/counter-tablet.mjs:77` compared `var(--amb-radius-xl)` and a max-height calc as text; 31 resolves both, so a sheet restating `32px` literally would pass.
Fix ("moves"): set the token to a sentinel and read whether the computed value follows it; or read twice, with and without every `--amb-*` token moved, and require the reads to differ.
Each fix was proved red by its own mutation. Sweep for the class: negated token-name or `var(` tests on resolved values; two resolved values compared where 30 compared token text.
A green suite after an upgrade is not proof: every re-aimed or untouched check that reads computed style needs a mutation that turns it red.

### 2.4 Process traps

- Shared node_modules: worktrees whose `node_modules` is a junction to the main checkout's switch jsdom the moment `npm ci` runs there, and `npm ci` empties the
  folder under anything running from it. On 04 Dec 2026 seven linked (ambient-0749, desk-ambient-k, geist-face, partner-price, recursing-wing-770374, suite-trim,
  vendors-lane); two held their own 30.1.1 (change-sheet-send, flip-board-flipped) and need their own `npm ci` after merging master. List them first
  (`dir /AL` of each worktree), get an all-clear for each one in use, check no node, workerd or esbuild process runs from them, then `npm ci` and read back the version.
  A trial worktree gets its own node_modules, never a link.
- `stmt-publish --dry` skips jsdom: a dry run proves nothing about jsdom. Prove the deploy chain by hashing outputs (5.5).
- A JSON file under `docs/` makes a Notes push Full. Keep measured results in `docs/*.md` only.
- No run of ten digits in any tracked text file (the leak scan in "Phase 7b: the pay sheet asks the bank first" reads it as an account number): an Actions
  run id is eleven digits, so name a run by its sha or the last six digits. The scan reads tracked files only, so a new file passes until it is committed.
- Take a baseline over a wide window, never the last few runs: the chain's publish steps fall in two groups (fast and slow) on either jsdom, and a
  baseline of five slow runs showed a gain that was not there (6.1). Look at the spread before reading a median.
- Never time a red tree: the first 31 run's 403 s wall was with 19 sections failing (a failing section ends early).
- Wall time on a shared laptop is noisy: local A/B wall differed 0.7% (606.7 vs 611.1 s) while summed CPU differed 5.7%. Judge by per-section CPU
  (`SALT_SECTION_LOG`) and, on CI, the sum of the three Tests steps; wall is secondary.
- Moderated group: heavy jobs and the push only on the moderator's turn; a subagent waits on a gate file the session creates when the turn comes.
- `gh run list --commit <short sha>` matches nothing: filter `headSha`.
- Workers Builds: the MCP builds tool reports zero. Read through the Cloudflare API: `/accounts/{a}/builds/workers/e85618c353ad4fd6b009cf57e05f0842/builds`,
  logs at `/builds/builds/{uuid}/logs`. Watch paths exclude `docs/*` and `test/*` but not `package*.json`, so the jsdom push builds.
- Master moving under `verify.mjs` means re-merge and run Full again.
- `jsdom-fast` (retired 04 Dec 2026) failed safe on a jsdom it did not fit: a later upgrade no longer needs to check it.

## 3. Tips

- Read a width: `atWidth` (5.1), never `innerWidth`.
- Read a token: move it and see if the value follows; a resolved string alone proves nothing.
- Read a longhand with `getPropertyValue`, not `cssText`.
- Accept `0` and `0px` with `/^0(px)?$/`.
- Enter a place before focusing inside it.
- Put a manifest (`mkmut` style list of mutations, each needle red) next to a hand proof, so a later session can rerun it.
- Hash outputs, not logs, to prove a deploy chain unchanged.
- Cold open of the Desk master is about a minute on this laptop; run it once per tree, not per check.
- `gh api` through `measure.mjs` finds jobs by step name, not index; the workflow's steps move.
- State n for every timing and say "not resolved" when the effect sits inside the spread.
- A subagent that edits tests runs only the sections its change touches; the full suite is the session's, on its turn.

## 4. Best practice: the upgrade runbook

1. Trial worktree with its own node_modules. Bump the one dependency with `npm install --save-exact jsdom@<version>` there only (`npm ci` installs the lock as it is
   and bumps nothing). Commit the bump alone; check the lock diff moves only that package's tree.
2. Run the suite. List every red by section; never time this run.
3. Classify each red against Chromium (Browser pane or Playwright): jsdom bug, app bug or old jsdom quirk. Here all 19 were old quirks.
4. Re-aim each red to what the browser shows, and say in a dated comment what changed (04 Dec 2026, jsdom 31). Commit the re-aims apart from the bump.
5. Prove each re-aimed check red by its own mutation (a throwaway edit of the page, tokens or rule it guards); file the hand proofs as manifests so they re-run.
6. Sweep for vacuous checks: every `getComputedStyle`, `cssText` and `matchMedia`-shaped read, whether red or green. Fix by the "moves" pattern and prove red.
7. Prove the deploy chain's outputs byte-identical across versions: `ab-outputs.mjs` on each tree (5.5), compare hashes; the chain's own compare steps after landing.
8. Baseline before: CI runs by id (`measure.mjs`), the chain's jsdom steps, Workers Builds with its Node line, npm ci; plus a local per-section CPU log on the old version.
9. Measure on the same tree: the baseline tree and the upgraded tree differ by jsdom alone (no repack of suite costs, no other merge). Primary: CPU and the CI Tests sum. Secondary: wall.
10. Land on the moderator's turn: queue, merge master, full suite (Full: it touches test and the lock), push, PR, moderator merges.
11. After merge: list every worktree linking the main node_modules (2.4), get each all-clear, check no process runs from them, `npm ci` in the main checkout,
   read back the version; worktrees with their own modules run `npm ci` after merging master.
12. Measure after on named run ids (PR run, master push run, one dispatch; the next natural chain run), write the table in section 6 of this file in a Notes-only push, and register the result in the standing table.

## 5. Code templates

### 5.1 Answer every width query for a width (`test/counter-tablet.mjs:60`; the same in the Phone frame section of `test/verify.mjs`, there named `at`)

```js
const holds = (q, px) => q.split(",").some((one) => { const fs = one.split(/\band\b/).map((s) => s.trim()).filter(Boolean);
  return fs.length > 0 && fs.every((f) => { const x = /^\(\s*(min|max)-width\s*:\s*([\d.]+)px\s*\)$/.exec(f); return !!x && (x[1] === "min" ? px >= +x[2] : px <= +x[2]); }); });
const atWidth = (h, px) => h.replace(/@media\s*([^{]+)\{/g, (m, q) => (holds(q, px) ? "@media all{"
  : "@media " + q.replace(/\(\s*(min|max)-width\s*:\s*([\d.]+)px\s*\)/g, (f, k, v) => ((k === "min" ? px >= +v : px <= +v) ? "(min-width: 0px)" : "(max-width: 0px)")) + "{"));
const dom = new JSDOM(atWidth(html, 375));   // the cascade jsdom runs is now the page's own at 375
```

The rewrites in the suite also pass the page through `envAtZero` (a bare `env()` gains `, 0px`) and `answeredOnly` (both in `test/jsdom-answers.mjs`), which
throws on any width or height feature other than a plain px `(min|max)-width` or `(min|max)-height`, so a range query (`(width >= 720px)`), em or calc() width
turns the section red instead of being read at 1024. A plain height query, hover or pointer is left to jsdom's 1024x768 fine-pointer answer. Those answers are pinned
by `test/jsdom-answers.mjs` (section "jsdom 31's own answers"), with var(), a zero as `0px`, focus under a hidden ancestor and the
missing `matchMedia`, and jsdom is pinned at exactly 31.0.1 in `package.json`: a jsdom that answers otherwise turns that section red first.

### 5.2 The token move (sentinel): does the computed value follow the token

`test/verify.mjs` ghosts section (`moved`, near line 8179) and the Actions section (`moves`, near line 8131):

```js
const moved = (e, vars, read) => { for (const [n, v] of vars) e.style.setProperty(n, v); const got = read(wG.getComputedStyle(e)); for (const [n] of vars) e.style.removeProperty(n); return got; };
const rad = moved(g, [["--salt-radius-pill", "13px"]], (s) => s.borderRadius);
if (rad !== "13px") bad.push(`${c} radius ${rad} under a 13px token`);        // a rule restating 100px would read 100px, not 13px

const moves = (host, name, el, prop, to = /color$/i.test(prop) ? "rgb(1, 2, 3)" : "7px") => {
  const was = host.style.getPropertyValue(name); host.style.setProperty(name, to);
  const v = cs(el, prop); if (was) host.style.setProperty(name, was); else host.style.removeProperty(name); return v === to;
};
```

The chosen controls' fill (`test/verify.mjs`, "A chosen pill on the Counter"): move the token the fill must come FROM, never one it
must not. A first re-aim moved `--salt-brass` and required the fill not to follow it; the served Counter defines no brass token, so the sentinel
existed only as the check's own write and a literal `#c5a059` fill passed (the second review). Now each control's Ambient fill token, `--amb-well`
under the month's `.amb-input` and `--amb-pill` under the pressed `.amb-segment__opt`, is set on it to `rgb(1, 2, 3)` or `rgb(4, 5, 6)`, and its
`backgroundColor` must follow with `backgroundImage` `none`: a fill the Counter sets itself, a literal colour or any token not Ambient's, is red.
A token moved on the element hides any value the page gives that token above it (`#osheet{--amb-pill:#c5a059}` passed: the re-check), so the fill
before the move must also equal the same control's fill in a copy of the document with Ambient's sheet alone (every `<style>` emptied, no inline
style, `AMB_TOKENS` and `AMB_CSS` added, the `<html>` attributes kept). Without any sentinel, `!/brass/.test(fill)` is always true.

For a sheet's placement (`test/counter-tablet.mjs`): read twice, with and without every `--amb-*` token of the page set to a length nothing else uses
(`901 + i` px), and require the two reads to differ:

```js
const TOKENS = [...new Set([...html.matchAll(/(--amb-[\w-]+)\s*:/g)].map((m) => m[1]))];
const placedMoved = (win, el) => { TOKENS.forEach((n, i) => el.style.setProperty(n, (901 + i) + "px")); const v = placed(win, el); TOKENS.forEach((n) => el.style.removeProperty(n)); return v; };
```

### 5.3 Read a longhand

`test/desk-frame.mjs:48` (the column of the side frame; `val(Q, selector, prop)` reads the rule at a query):

```js
ok(colOf("grid-column-start") === "2" && colOf("align-self") === "stretch" && colOf("display") === "grid"
  && ONE.test(colOf("grid-template-rows")) && /^0(px)?$/.test(colOf("min-height")), "D1.2 ...");
```

A road to a column (`grid-area`, `grid-column`, `grid-column-start`) ends in the two column longhands (`test/verify.mjs` near 41442).

### 5.4 Enter the place before asking focus (`test/order-stream-v8-list.mjs`, 7c)

```js
p.d.querySelector('button[data-t="stmt"]').click(); await p.settle();   // Account is entered, as a customer does
const fb = p.d.getElementById("fsOpen");
fb.click(); await p.settle();
// only now: p.d.activeElement === fs
```

### 5.5 `ab-outputs.mjs`: the deploy chain's outputs, hashed per tree (whole; scratch, not in the repo)

Run it twice, once per tree, each tree with its own node_modules (book.mjs imported by file URL resolves jsdom from that tree). Compare the two `hashes` objects key by key.

```js
// ab-outputs.mjs <tree> <out.json>: open <tree>'s Desk master with <tree>'s own jsdom (tools/book.mjs by file URL)
// and hash every output the deploy chain takes from it: the ledger readBook gives (PRICING, OPEN, TERMS, REWARD,
// STOCK and every LEDGER key), supplySnapshot, associateSnapshot, each associateCard and each customerCard.
// `at` stamps (new Date()) are dropped before hashing. Writes {jsdom, hashes, dump} to <out.json>.
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const [tree, out] = process.argv.slice(2);
if (!tree || !out) { console.error("usage: node ab-outputs.mjs <tree> <out.json>"); process.exit(2); }
const req = createRequire(resolve(tree, "tools", "payload.mjs"));
const jsdomVersion = req("jsdom/package.json").version;
const book = await import(pathToFileURL(resolve(tree, "tools", "book.mjs")).href);

const strip = (v) => Array.isArray(v) ? v.map(strip)
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== "at").map(([k, x]) => [k, strip(x)]))
  : v;
const dump = {};
const put = (name, v) => { dump[name] = strip(v); };

const t0 = process.hrtime.bigint();
const rb = await book.readBook();
const tOpen = Number(process.hrtime.bigint() - t0) / 1e9;
for (const [k, v] of Object.entries(rb.ledger)) put("ledger." + k, v);
put("missing", rb.missing); put("version", rb.version);
put("supplySnapshot", book.supplySnapshot(rb.w));
const assoc = book.associateSnapshot(rb.w); put("associateSnapshot", assoc);
for (const prod of (assoc && assoc.products) || []) for (const row of prod.rows || []) {
  if (row && row.id && !dump["associateCard." + row.id]) put("associateCard." + row.id, book.associateCard(rb.w, row.id));
}
for (const code of rb.ledger.roster || []) put("customerCard." + code, book.customerCard(rb.w, code));
const hashes = Object.fromEntries(Object.entries(dump).map(([k, v]) =>
  [k, createHash("sha256").update(JSON.stringify(v) ?? "undefined").digest("hex").slice(0, 16)]));
writeFileSync(out, JSON.stringify({ tree, jsdom: jsdomVersion, openSeconds: +tOpen.toFixed(2), hashes, dump }, null, 1));
console.log(`${tree}: jsdom ${jsdomVersion}, ${Object.keys(hashes).length} outputs hashed, open ${tOpen.toFixed(1)} s`);
try { rb.w.close(); } catch {}
process.exit(0);
```

Result on 04 Dec 2026: 134 outputs, 134 of 134 equal across 30.1.1 and 31.0.1 (verified, n=1 pair). Cold open 67.5 s (30) vs 78.4 s (31), one run each on a shared laptop: not resolved.

### 5.6 `measure.mjs` (scratch, `gh api` only; run from the salt-command folder so `gh` resolves the repo)

```
node measure.mjs ci <runId>... [--json out.json]     # ci.yml runs by id: wall, verify, Tests 1 to 3, Tests sum, npm ci per job
node measure.mjs ci --last N                         # last N successful master push runs whose tests jobs ran (Notes-only runs skipped)
node measure.mjs chain <runId>... | --last N         # cloud-commit.yml job "chain": jsdom steps matched by name
```

The chain steps it matches (`stepSec`, by name regex): Fold; Export the Book to git; Gate; Extract the ledger from the master just shipped; Check the engine prices as the page did;
Export the Book to the checkout for the publish; Publish the statements, live. A skipped step reads null. Medians in code. The script is not filed in the repo; rebuild from this
description if the scratchpad is gone (`gh api repos/{owner}/{repo}/actions/runs/<id>/jobs`, `started_at` and `completed_at` per step).

### 5.7 `ab-compare.mjs` (scratch): per-section CPU from two logs

A suite run with `SALT_SECTION_LOG=<file>` writes one JSON line per section: `{t, wall, idle, active, cpu}` in ms. The comparison reads both files into maps by `t`,
sums `cpu` and `wall` over the sections present in both, sorts by cpu change, and sums the Salt Admin and Counter sections (`/Salt Admin|Counter/.test(t)`).

```js
const rd = (f) => { const m = new Map(); for (const l of readFileSync(f, "utf8").trim().split("\n")) { try { const r = JSON.parse(l); if (r.t) m.set(r.t, r); } catch (e) {} } return m; };
// node ab-compare.mjs cpu30.jsonl cpu31.jsonl   -> totals, ten biggest drops, six biggest rises, the Admin and Counter subset
```

### 5.8 `qsa-bench.cjs` (scratch): the selector micro-benchmark, trimmed

```js
const { JSDOM } = require(require.resolve("jsdom", { paths: [process.cwd()] }));   // run from the tree whose jsdom is measured
let h = "<div id=root>"; for (let i = 0; i < 3000; i++) h += `<section class="aparts" data-place="p${i % 5}"><button data-count="c${i % 7}" data-part="x"><span class=a>t</span></button></section>`; h += "</div>";
const d = new JSDOM("<!doctype html><html><body>" + h + "</body></html>").window.document;
const sels = ['[data-count="c1"]', "[data-count]", "button", "#root button", '.aparts[data-place="p1"] [data-part]', ":scope > div", "section:not(.x) > button:first-child"];
for (const s of sels) { let t = performance.now(); for (let i = 0; i < 30; i++) d.querySelectorAll(s); console.log(((performance.now() - t) / 30).toFixed(2), "ms", s); }
```

## 6. Measured result

All verified, 04 Dec 2026: jsdom 30.1.1 at ffb922b6 against jsdom 31.0.1 at cd99051c (landed 10:36 UTC). "Resolved" means the two ranges do not overlap.

### 6.1 The result

| Measure | 30.1.1 | 31.0.1 | Change | Verdict |
|---|---|---|---|---|
| CI ci.yml wall, median (range) | 422.5 s (359 to 473), n=10 | 335 s (324 to 340), n=3 | -20.7% | resolved |
| CI Tests, the three parts summed, median (range) | 987.5 s (798 to 1,078), n=10 | 701 s (686 to 721), n=3 | -29.0% | resolved |
| CI verify job, median | 23.5 s (18 to 28) | 18 s (18 to 31) | | not resolved |
| CI npm ci per job, median | 8 s (40 jobs) | 6.5 s (12 jobs) | -1.5 s | small |
| Local suite wall, quiet laptop, four shards | 632.1 s | 426.8 s | -32.5% | n=1 a side |
| Local per-section CPU, summed over 1,048 sections | 2,343 s | 1,561 s | -33.4% | n=1 a side |
| of which Salt Admin and Counter (243 sections) | 983 s | 520 s | -47.1% | n=1 a side |
| of which the other 805 sections | 1,360 s | 1,041 s | -23.5% | n=1 a side |
| Workers Builds build | 125.5 s (104 to 151), n=6 | 106 s, n=1 | -15.5% | not resolved |
| Workers Builds GATE OK | 95.7 s (77.4 to 117.2), n=6 | 81.3 s, n=1 | -15.0% | not resolved |
| Workers Builds npm ci | 10 s (8 to 14), 128 packages | 8 s, 119 packages | | n=1 |
| Chain "Export the Book" (publish), median (range) | 84 s (50 to 97), n=26 | 71 s (71 to 96), n=3 | | no change shown |
| Chain "Publish the statements", median (range) | 240.5 s (164 to 284), n=26 | 215 s (214 to 275), n=3 | | no change shown |
| Chain "Gate" (deploy-gated, push run) | no recent baseline | 70 s, n=1 | | n=1 |
| Selector micro-benchmark (12k nodes, 9 selectors) | 110 to 120 ms | 16 to 17 ms | 6.6x to 7.4x | n=1 a run |
| jsdom-fast on 31, one Desk section, CPU median | without the patch 12.0 s | with it 12.8 s | none | n=2 each: it buys nothing |
| Deploy-chain outputs hashed (`ab-outputs.mjs`) | 134 | 134 | identical | |
| `standing.mjs --offline` | | | identical but its tree line | |
| Full suite | 13,775 passed | 13,792 passed, 0 failed | +17 checks | |

Local runs (the quiet turn): A at ffb922b6 in a worktree on the main checkout's jsdom 30.1.1, B at the final tree in its own jsdom 31.0.1, B1 A1 A2 B2
one after another, a sampler logging every node, Chromium, Edge and Excel process every 20 s. A2 (992 s wall, 3,183 s CPU) and B2 (759 s, 2,760 s) are discounted:
another session's mutation lanes and suite shards ran beside them. A1 had about 9 s of other CPU beside it, B1 about 80 s (an Ambient shoot).
The chain rows (read 04 Dec 2026, 23:21 MYT, `measure.mjs chain --last 30`): before, the 26 of the 27 runs on 30.1.1 among those 30 that ran
both steps, at four shas, run 03 to 04 Dec 2026; after, three runs at 1e132cf4 on 31.0.1, the master push run (ending 125419) and two dispatches (ending 336249 and 809978; the
chain job holds one concurrency slot, so they did not overlap). On 30.1.1 the two steps fall in two groups whatever the tree: 12 fast runs (Export 50 to 72 s,
Publish 164 to 218 s) and 14 slow (82 to 97 s, 237 to 284 s). The three runs on 31.0.1 land in the same two groups (two fast, one slow). Verdict: no change
shown; the gap between the two groups is far wider than any jsdom effect these runs could show. The first reading of these rows took the last five dispatches before the upgrade as the baseline: all five
were slow, so it showed -22.8% and -15.4%. An Opus review caught it (2.4). "Engine prices as page" took 0 s on the push run. The deploy-gated steps (Fold, Gate, Extract the
ledger, Engine prices) still have no baseline: only one push run in the 40 before the upgrade succeeded.

### 6.2 Why the forecast was wrong, and the lesson

Fable forecast -5 to -8% CPU and -3 to -6% wall, from the other session's A/B on a loaded laptop (-5.7% CPU). On a quiet laptop the gain is -33%, and CI agrees
(-29% Tests, -21% wall). Under load the Desk's cold-open sections rose and hid the gain: per-section CPU time is steadier than wall time under contention,
but not immune (shared cores, cache and turbo inflate it; A2's and B2's CPU rose by a third beside another session's jobs). Take one quiet pair, with a sampler
proving it quiet, before forecasting from an A/B.

### 6.3 Before landing, on a loaded laptop (kept for 6.2)

The heap-crash session's figures, n=1 a side unless stated:

| Measure | 30.1.1 | 31.0.1 | Change |
|---|---|---|---|
| Local suite wall | 611.1 s | 606.7 s | -0.7% (inside noise) |
| Summed per-section CPU | 2,348 s | 2,214 s | -5.7% |
| Salt Admin and Counter sections (243), CPU | 966 s | 662 s | -31% |
| Desk cold-open section S1 1.12c, alone | 22.8 s | 22.4 s | equal (91% is the Desk's own code) |
| Selector micro-benchmark (12k nodes, 9 selectors) | 110 ms | 16.6 ms | 6.6x |
| Cold open of the Desk master (`ab-outputs.mjs`) | 67.5 s | 78.4 s | not resolved (one run each, shared laptop) |
| `npm ci` | 8 to 10 s | not measured | Fable expected under 1 s of change (assumption) |

Fable's expectation before measuring (estimate): suite CPU -5 to -8% on a quiet laptop, wall -3 to -6% of about 9 min; CI Tests sum -5 to -8%, wall 0 to -8%,
possibly unresolved against a runner spread of about 15%; deploy steps no change beyond 1 s a step. All of it was beaten (6.1, 6.2).

## 7. How this upgrade was run

The user's request: Fable plans, baseline first, a detailed action list carried by the most efficient model per step (Opus hard, Sonnet and Haiku easy), Fable reviews,
push, measure after, and record the whole session. The session started as one named for qr-command (which has no jsdom).

| Step | Who | Effort | Time, tokens |
|---|---|---|---|
| Plan | Fable 5.2, read-only Plan agent | high | 408 s, about 184k tokens; usage then Fable weekly 13%, all models 16% |
| Take over the branch: reword the trial commit, commit the re-aims without the new 7d hunk (`git apply --cached` of one hunk) | the session (Opus 5.5) | xhigh | not recorded |
| Baseline (`measure.mjs`, CI per job, Tests sum, npm ci, chain steps; medians in code) | Sonnet | high | 113 s |
| Deploy-chain identity (`ab-outputs.mjs`, 134 of 134) | the session | xhigh | not recorded |
| Review findings fixed and proved | Opus (one agent), heavy turn | xhigh | 1,088 s, about 290k tokens; heavy turn about 7 minutes |
| Words (stale comments, docs) | Sonnet | high | 96 s, about 123k tokens |
| This notes file | Sonnet | high | 131 s, about 150k tokens |
| Second Opus max review of the applied findings, the lock and the re-aims' leanings; two re-checks | Opus | max | 1,054 s, then 186 s and 84 s; about 351k tokens |
| Its findings and Fable's test-side findings applied, each mutation proved red | Opus (one agent, resumed) | xhigh | 834 s, 161 s, 479 s; about 333k tokens; heavy turns 2b and 2c |
| Fable's whole-diff review | Fable 5.2, read-only | high | 446 s, about 192k tokens; usage then Fable weekly 19%, all models 22% |
| Quiet turn: six manifests, full suite (the Full check), gate, standing on both trees, jsdom-fast four runs, A1 A2 B2 | the session (`turn3.sh`, a sampler) | | 51 minutes, after one restart: a range-syntax mutation crashed its section (a throw) and `tools/section.mjs` counts a crash as proving nothing, so the guard now fails a check |
| Landing: a fast-forward push of 18 commits on the moderator's turn; CI and Workers Builds read back; two CI dispatches after | the session | | push 10:36 UTC; CI green, Workers Builds GATE OK |
| The shared node_modules swap and these results (a Notes push) | the session | | after Building Partner Pricing's all-clear |

### Opus review (max) findings and how each was settled

The first Opus max review (the heap-crash session's) of the nineteen re-aims; settled in this session (verified from the commits):
- HIGH 1, the brass hairline check vacuous (`verify.mjs:42148`): re-aimed by the sentinel move, proved red by its two PAGE_CSS mutations (the tightening commit).
  The second review found that move vacuous too (the Counter defines no brass token; a literal `#c5a059` passed): re-aimed to Ambient's own fill
  tokens and proved red by a literal brass fill on each control (5.2).
- MEDIUM 2, Ghosts lost its radius proof (`.navlink.salt-ghost{border-radius:100px}` passed): radius read with `--salt-radius-pill` moved to 13px, G7 and G8 (the tightening commit).
- MEDIUM 3, `test/no-scrollbars.mjs:41` let `scrollbar-width:initial !important` through: unset/initial exempt only when not important (`getPropertyPriority`), B5 (the tightening commit).
- LOW 7, no-scrollbars B4.1 reads the overflow longhands (the tightening commit).
- Sweep of the reviewer's 50 `getComputedStyle` sites: one more weak check, `test/counter-tablet.mjs:77` (radius and max-height compared as resolved values), now read again
  with every `--amb-*` token moved (the tightening commit). Two vacuous checks in all.
- LOW 4: the hand proofs filed as manifests (the manifests commit): Actions A1 to A6, Ghosts G1 to G6, Tables T1 and T2, v684 V2 and V3, Home's pay foot tap heights, Account's column placement.
  12 manifests re-run, 161 mutations, all red; every-mutation-needle green.
- LOW 5 and 6, stale comments and docs (the words step). LOW 8, a quiet-laptop re-measure: section 6.
- Not a finding: the 7d check (a coin drawn with no letter) was added by the heap-crash session after a mutation there went unnoticed since about 22 Nov; its mutation of
  `yearMark`'s shape branch is red.

### Second Opus max review (this session's, fresh) of the applied findings, the lock and what the re-aims lean on

- HIGH: the brass fix still proved nothing: the Counter defines no brass token, so the `--salt-brass` sentinels only read back the check's own writes; a literal
  `#c5a059` fill passed. Re-aimed to Ambient's own fill tokens (`--amb-well` on the month's `.amb-input`, `--amb-pill` on the pressed `.amb-segment__opt`), moved
  to sentinels with the fill required to follow. Its re-check: still beatable, because a sentinel set on the control hides any value the Counter gives the token
  (`#osheet{--amb-pill:#c5a059}`, `:root{--amb-pill:#c5a059 !important}`, an inline style). Fixed by also requiring the unmoved fill to equal the same control's
  fill in a copy of the page with Ambient's sheet alone (every `<style>` emptied, inline styles dropped, `AMB_TOKENS` and `AMB_CSS` added, `<html>` kept).
  Re-check: settled, every beating case red. Lesson: a sentinel proves the read follows a token, not that the token holds the right value.
- MEDIUM: nothing pinned the jsdom 31 media answers the width rewrites lean on (height 768, fine pointer, hover): the canary section `test/jsdom-answers.mjs`
  and jsdom pinned at exactly 31.0.1. Settled.
- LOW: the S7 Rewards padding read was unproved (no mutation restating 16px as a literal) and the phone-frame manifest had not been re-run. Settled.
- Lock: only jsdom's tree moved (removed @asamuzakjp/css-color, @asamuzakjp/dom-selector, @bramus/specificity, six @csstools/*, bidi-js, css-tree, mdn-data,
  require-from-string, source-map-js and data-urls' nested whatwg-url; added bcp-47, bcp-47-match, is-alphabetical, is-alphanumerical, is-decimal,
  parse5-parser-stream; re-versioned jsdom, @exodus/bytes, data-urls 8, entities 9, lru-cache, parse5 8.1.1, tr46 7, whatwg-url 17.3); every entry has its
  registry URL and sha512 integrity.

### Fable's whole-diff review (once, the finished version)

No HIGH: nothing in the diff can change what the deploy chain produces. MEDIUM: `env()` (2.1, item 6) made one check vacuous, fixed with `envAtZero`, mutation
PF5 and a canary pin; seven worktrees, not one, link the main node_modules (2.4); the rollback is the whole merge, not the bump. LOW: the width rewrites now
throw on any width or height feature they leave unanswered (`answeredOnly`, range syntax proved red in four sections); the canary also pins colour scheme,
reduced motion, forced colours, print and `not all and (pointer: coarse)`; the brass claim also requires the fill to differ from Ambient's accent; these notes'
gaps (the tool list in section 1, the bump command, commit hashes, the `all: unset` line in `docs/TRAPS.md`).

### Fable's plan in brief

Keep jsdom-fast; baseline before; identity by hashes; fix the review findings with every mutation red; words; notes file with one MEMORY line; full `npm test` with `SALT_SECTION_LOG`,
the gate, a local ABBA; Fable reviews the whole diff with the identity hashes; land on the moderator's turn; PR, moderator merges; all-clear to the sharing worktrees, `npm ci` in the main
checkout, read back 31.0.1; measure after with Haiku on named run ids; record the result here (Notes push), the standing table, lane renamed 999.
Risks it named: ledger or statement drift (hashes; rollback, corrected by its own review: revert the whole merge, not the bump alone, which would leave the
re-aims and the canary red on 30.1.1, then `npm ci` with the same all-clear); the shared node_modules swap; a re-aim proving nothing; Workers Builds failing silently
(read its log by API); noise larger than the effect (say "not resolved"); master moving under `verify.mjs`; a later jsdom stopping the jsdom-fast patch applying (moot since its retirement on 04 Dec 2026).

## 8. Follow-ups

- Retire `tools/jsdom-fast.mjs` and `test/jsdom-fast.mjs`: done 04 Dec 2026 (its import and `JSDOM_MODE` gone from `tools/payload.mjs`, its section and
  manifest removed). The deploy outputs hash identical with and without it: `ab-outputs.mjs`, 134 of 134, the main checkout at 1e132cf4 with the patch
  in place (`JSDOM_MODE` "fast") against this lane's tree without it, both on 31.0.1. Full suite on the one tree (1e132cf4), summed per-section CPU over 1,052
  sections: 1,671.9 s with the patch, 1,629.5 s without (-2.5%, n=1 each; about 70 s of another session's Edge shoot ran beside the run with it, 7 s beside the
  one without). Against the upgrade's quiet B1 (a93ac6b3) the run without it read +4.2%: that is v1584's larger tree, not the retirement.
- Repack the suite's costs (`node tools/suite-split.mjs --write-costs`): 31 moves per-section costs (Admin and Counter sections about a third cheaper), so shards are now unbalanced.
  Kept out of the upgrade so CI after differed from CI before by jsdom alone; done 04 Dec 2026 in the jsdom-fast lane, from a quiet full run after the retirement.
- `window.matchMedia` is still a stub in `tools/payload.mjs:77`; if jsdom adds it (the canary section's last check turns red), check the stub is not shadowing a better answer.
  It did: 31.1.0, 31.2.0 and 31.3.0 (read 25 Dec 2026) each have their own, answering for 1024x768, and the canary's last check is red on
  each. So jsdom stays at 31.0.1 until the windows the tests open (243 `new JSDOM(` in 116 files) are each given their own answer.
- The cloud-commit chain's after-figure: in 6.1 since 04 Dec 2026. No change shown: the publish steps fall in two groups on either version.
- The method of this upgrade is the Claude skill `dep-upgrade` since 04 Dec 2026, with `measure.mjs` generalised as its `ci-times.mjs`; this file stays the worked example.
