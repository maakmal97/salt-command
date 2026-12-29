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
- `stmt-publish --dry` skips jsdom: a dry run proves nothing about jsdom. Prove the deploy chain by hashing outputs.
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
7. Prove the deploy chain's outputs byte-identical across versions: hash each tree's outputs, compare hashes; the chain's own compare steps after landing.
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

## 8. Follow-ups

- Retire `tools/jsdom-fast.mjs` and `test/jsdom-fast.mjs`: done 04 Dec 2026 (its import and `JSDOM_MODE` gone from `tools/payload.mjs`, its section and
  manifest removed). The deploy outputs hash identical with and without it: `ab-outputs.mjs`, 134 of 134, the main checkout at 1e132cf4 with the patch
  in place (`JSDOM_MODE` "fast") against this lane's tree without it, both on 31.0.1. Full suite on the one tree (1e132cf4), summed per-section CPU over 1,052
  sections: 1,671.9 s with the patch, 1,629.5 s without (-2.5%, n=1 each; about 70 s of another session's Edge shoot ran beside the run with it, 7 s beside the
  one without). Against the upgrade's quiet B1 (a93ac6b3) the run without it read +4.2%: that is v1584's larger tree, not the retirement.
- Repack the suite's costs (`node tools/suite-split.mjs --write-costs --from-run <id>`, off a green CI run): 31 moves per-section costs (Admin and Counter sections about a third cheaper), so shards are now unbalanced.
  Kept out of the upgrade so CI after differed from CI before by jsdom alone; done 04 Dec 2026 in the jsdom-fast lane, from a quiet full run after the retirement.
- `window.matchMedia` is still a stub in `tools/payload.mjs:77`; if jsdom adds it (the canary section's last check turns red), check the stub is not shadowing a better answer.
  It did: 31.1.0, 31.2.0 and 31.3.0 (read 25 Dec 2026) each have their own, answering for 1024x768, and the canary's last check is red on
  each. So jsdom stays at 31.0.1 until the windows the tests open (243 `new JSDOM(` in 116 files) are each given their own answer.
- The cloud-commit chain's after-figure: in 6.1 since 04 Dec 2026. No change shown: the publish steps fall in two groups on either version.
- The method of this upgrade is the Claude skill `dep-upgrade` since 04 Dec 2026, with `measure.mjs` generalised as its `ci-times.mjs`; this file stays the worked example.
