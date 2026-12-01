# Wave 0, session 1: the baseline, the 404 probe and item 3B's gate fix

You are the one build session of Wave 0 in the order of three plans for Salt Command (Desk speed, orders into the
Book's object, the engine in Rust). His word of 01 Dec 2026 started Wave 0 as the sequence page's brief says, and
asked that every wave session be given its model, its effort and a full brief before it starts. This is that brief.

Model and effort were set for you: **Opus 5.5 at xhigh**. Why: one version across about six files, touching the Desk
master, a Worker route and the order code, ending in a push to production under his standing yes. Not max: the gate
fix changes only what a health record counts, on no money road (MEMORY.md, "Item 3B's gate"). If the work turns out
to need a money road, stop and ask him (section 4.4).

## 0. Before anything (about five minutes)

1. Name this session "Building Wave 0: Baseline, 404, Gate" (`set_session_title`).
2. `get_session` "self": your worktree must be a NEW folder under
   `C:\Users\maakm\Claude\Code\salt-command\.claude\worktrees\`, on a branch of its own cut from
   `claude/plans-speed-do-rust`. If your folder is `plans-speed-do-rust`, `desk-ambient-k` or
   `reverent-bouman-f331cb`, stop and tell the session that started you (`parent`). Never run git in another
   lane's folder; use `git -C` for anything outside your own.
3. Level with GitHub (repo `CLAUDE.md`, "The chain"): `git fetch`; your branch already holds origin/master at
   `815957d5` plus the plan pages; if origin has moved, `git merge origin/master` (never rebase). `gh run list -L 5`
   shows nothing in progress or queued; `node tools/drafts.mjs --approved` shows nothing waiting. Check
   `list_sessions` for another session on this checkout.
4. The Copilot check the repo `CLAUDE.md` asks for (its last paragraph but one).
5. `node_modules`: link a junction to the main checkout's as `docs/WORKING.md` and `docs/TRAPS.md` say. Never
   `npm ci` through it. Unlink with `[System.IO.Directory]::Delete(path, $false)` before the worktree is removed.
6. Start the two Sonnet agents of section 3 now, in the background; they share no file with you.

## 1. Read first, and only these

- `docs/plan-sequence.body.html`: Wave 0, "The brief for Wave 0", the clash table.
- `docs/plan-desk-speed.body.html`: steps S0 and S8, and its Asks.
- `CLAUDE.md` (loaded for you) and `MEMORY.md` from the top down to `## Known red in the suite`; then its sections
  `## Item 3B's gate: the stamp fix (v1576) and what still resets it (30 Nov 2026)` and
  `## The suite on a slice of the laptop (30 Nov 2026)`. Grep the rest for any name or version you meet.
- `docs/WORKING.md` before writing any assertion or measuring the Desk. Grep `docs/TRAPS.md` before a tool's
  first use in this repo; grep root `TOOLING.md` before a tool's first use in the session.
- The master is 2.8 MB: grep it, never read it whole. `plan-one-object` and `plan-engine-rust` are for the agents,
  not for you.

## 2. The map (read off master at `815957d5` on 01 Dec 2026; re-grep, lines move)

| What | Where |
|---|---|
| `function recompute(){` | `master/salt_command.html:14485` |
| `function render(late){RENDER_MEMO={};try{renderNow(late===true);}finally{...}` | `master/salt_command.html:24517` |
| `function renderNow`, `function switchTab`, `function wrapTables` (do not touch) | `:24575`, `:24615`, `:24649` |
| `"the desk is not built"` in the `/desk` branch | `src/worker.js:3250` |
| `stampable` (reads `ackFate(env, o, bound)` for `{status, landed}`, and `orderInFlight`) | `src/orders.js:2707` |
| `tieOutKept`, which calls `keepRidGate(env, tie, tie.ridFallbackAll)` | `src/orders.js:2742`, `:2747` |
| `keepRidGate`, `RIDGATE_KEY` (`orders:ridgate`), `RIDGATE_DAYS`, `ridGateDue` | `src/orders.js:2755` to `:2777` |
| The gate's checks | `test/rid-gate.mjs`; `test/order-rid-follow.mjs` (R11 near line 254) |
| The baseline tool and the last baseline | `tools/perf-baseline.mjs`; `docs/perf/baseline-2026-10-19.json`; `docs/perf-baseline.html` |
| The heavy wrapper | `node "C:\Users\maakm\Claude\System\Code\Setup\heavy.mjs" run -- <command>` (root `TOOLING.md` section 12) |
| The landing moderator | "Moving Salt Desk to Ambient", `local_5e896838-32d8-459d-836b-b7d6de82a183` (name `moderator-3`), sidebar group "Salt and QR Command" |
| The session that started you, which reviews your work after Fable | `parent` |

## 3. Who does what (fixed here; do not change the models)

| Piece | Who | Model, effort | Writes |
|---|---|---|---|
| S0, S8, G, the version, the landing | you | Opus 5.5, xhigh | code, tests, docs |
| M0's four lists (Plan 2) | one subagent, background, from the start | Sonnet 5.5 (`model: "sonnet"`), high | `docs/one-object/m0-lists.json` only |
| R1's Data and Hard spots tables (Plan 3) | one subagent, background, from the start | Sonnet 5.5 (`model: "sonnet"`), high | `docs/engine-port/census.json` only |
| The version's review | one fresh subagent, read-only, on the final diff | Fable 5.2 (`model: "fable"`), high | nothing |
| The re-check of what its findings changed | the SAME Fable agent, resumed with `SendMessage` | Fable 5.2, high | nothing |

No Haiku piece; no fork. Before the Fable call, read `get_usage`: under 80% on Fable and 90% on all models, Fable
reviews; past either, or on a refusal, Opus at max stands in and the Fable pass is owed (root `CLAUDE.md` section 2).
Each agent returns a short result for you to check: open its file and check it before you commit it.

### 3.1 Brief for the M0 agent (send as written, your worktree path filled in)

```
Read-only on code. Never print secrets, keys or real names; codes like CK4-SEN are fine.
Work in <worktree>. Produce the four lists of Plan 2's step M0 (docs/plan-one-object.body.html, step M0) and write
them as ONE file, docs/one-object/m0-lists.json, and nothing else:
(a) imports: every file stmt/orderbook.js imports, followed to the end (path, the names it imports);
(b) operations: every operation the OrderBook object answers, each marked read or write, with every caller in stmt/
    and, through the relay, in src/ (file:line);
(c) effects: every use, inside OrderBook and the files it imports, of alarm, WebSockets, this.env, the move-in
    (constructor load, blockConcurrencyWhile), Date.now() and random ids (crypto.randomUUID, Math.random), file:line;
(d) pinned tests: every check in test/orderbook-harness.mjs, test/book-*.mjs, test/order-rid-follow.mjs and the
    S10 sections of test/verify.mjs that pins today's shape: file, section, check name, what it pins.
Grep, and read only the lines you need. master/salt_command.html is out of scope.
Return in under 200 words: the file written, a count per list, anything you could not settle.
```

### 3.2 Brief for the R1 agent

```
Read-only on code. Never print secrets, keys or real names; codes like CK4-SEN are fine.
Work in <worktree>. Build two of the four tables of Plan 3's census (docs/plan-engine-rust.body.html, step R1) into
docs/engine-port/census.json, with the keys "data" and "hardSpots" only, and "waits": "calls and proofs wait for the
Wave 5 decision". Write nothing else in the repo.
data: every key of every collection across every version of ledger/book.json in git history and in every fixture
under test/ that holds a book, with the types seen per key, and every place a number field holds text, null or
nothing (version or fixture, collection, key). KEYS AND TYPES ONLY: never write a value, a name or a code from a book.
Walking history is heavy: write the script in your scratchpad, never the repo; parse each distinct blob once (take
blob shas from git log --raw); run it as
  node "C:\Users\maakm\Claude\System\Code\Setup\heavy.mjs" run -- node <script>
hardSpots, by file:line, over the engine/ modules (list them): every new Date, Date.parse, localeCompare, sort,
regular expression, JSON.stringify and thrown message. The plan counted 53, 16, 7, 71, 49, 14 and 19: give your
counts beside those and say where and why they differ.
Return in under 200 words: the file written, the counts, the differences from the plan.
```

### 3.3 Brief for the Fable reviewer (once the version is complete and the suite green)

```
Read-only. Never print secrets, keys or real names. Read git objects only (git show <sha>:<path>, git diff
<base>..<tip>) in <worktree>; never the worktree's files.
Review Wave 0 of salt-command, <base>..<tip>, three parts:
S0: a timer, SALT_PERF, in master/salt_command.html around render() and recompute(), and tools/perf-baseline.mjs;
S8: a diagnostic in src/worker.js's /desk branch (the store's status in the 404 body, one console.warn);
G: item 3B's gate in src/orders.js keepRidGate, with its checks in test/rid-gate.mjs.
Named risks:
1. The timer changes what render() or recompute() do or return, can throw, grows past its ring of 50, or draws,
   stores or sends anything; it must cost nothing measurable.
2. S8 puts anything in the body beyond a status number, or changes what a 200 or 304 answers.
3. The gate leaves out of `repeat` an order that should count (its Accept landed, rejected or pending), so the
   record reads healthy when it is not and item 3B deletes the key roads early; or its fate read costs a D1 or KV
   read per order per minute; or the change reaches stampable, the tie-out's faults, rowRoom or payFault.
4. A new check that is vacuous: does its named mutation turn it red?
Answer briefly: "Ship", or the faults by severity, each with file:line and the fix.
```

## 4. The build: one version, one commit a part, in this order

### 4.1 S0, part one: the tool and the baseline (no Desk change)

1. Extend `tools/perf-baseline.mjs`, not a new tool, with: (a) a processor profile of the open and of each tap
   through CDP `Profiler`, the top 40 functions by inclusive time, kept in the JSON; (b) each place tapped twice,
   the first and the repeat timings kept apart. Keep its existing fields so the 19 Oct file still compares.
2. Check nothing heavy is running (root `TOOLING.md` section 12). Then three runs through `heavy.mjs`, on the
   unchanged master's build, at laptop speed and at the phone profile (390 px, processor slowed four times, as the
   speed plan measured). File `docs/perf/baseline-2026-12-01.json`: the three runs and their medians.
3. Commit the tool and the baseline before any Desk change. Two commits if one sentence cannot say both.

### 4.2 S0, part two: the timer in the master (display only)

1. About 40 lines, `SALT_PERF`: one `PerformanceObserver` for long tasks (guarded where the browser lacks it),
   `performance.now()` around `render()` and `recompute()`, a count of renders with the caller's reason, a ring of
   the last 50 entries, and `saltPerf()` returning them as plain text. It draws nothing, stores nothing, sends
   nothing. Measure the reason's cost: no stack walk per render if it costs more than 0.1 ms.
2. Wrap `render()` and `recompute()`, never `renderNow`: K2 on the Ambient branch left `renderNow` and `switchTab`
   final, and `render()` is the same on both branches, so the move's merge meets only small hunks.
3. **Ask 1 of the speed plan is not answered.** Once the baseline is filed, ask him once with AskUserQuestion:
   "How will you read the Desk's timer on your phone?", options "/desk#perf as text to copy (Recommended)" and
   "The laptop's console only". Build `#perf` only on the first: plain text in the Desk's existing parts (the Desk
   is still on salt-ds until its move), no new CSS rule, no style attribute, no colour literal, any control 44 px.
4. Checks, registered as a section (`docs/WORKING.md` says how): `saltPerf` returns text; the ring never holds more
   than 50; a render and a recompute each add one timed entry; the timer leaves the page's DOM as it was (and, if
   built, `#perf` shows the ring). Each proved red by its own mutation, each on its own, with
   `tools/section.mjs --mutations` and the mutations file under `test/` (the repo `CLAUDE.md` trap).
5. One more run of the baseline tool after the timer, filed beside the baseline, to show it costs nothing measurable.

### 4.3 S8: the first-open 404 (a Worker route, so the full suite)

1. At `src/worker.js:3250` the `/desk` branch answers `{"ok":false,"error":"the desk is not built"}` whenever the
   asset store answers anything but 200 or 304. Add the store's own status to that body (`{ok:false, error,
   store: <status>}`) and one `console.warn` carrying it. Nothing else in the body.
2. Before the deploy, try to make live answer 404, with the CI service token (MEMORY.md, "Access"; never print it):
   a `HEAD`, a `Range` request, `/desk?fresh=1`, a conditional request with a stale `ETag`, and the service worker's
   own background refresh. Note what each answered. After the deploy, repeat the ones that failed and read `store`.
   Fix what is found; if nothing reproduces, leave the diagnostic in and say so.
3. One check in `test/verify.mjs` (the body carries `store`, and the warning fires), proved red.

### 4.4 G: item 3B's gate fix (`src/orders.js`)

1. The fault (MEMORY.md, "Item 3B's gate", cause two): an order accepted by the tap is stamped only once its
   Accept draft has `committed_at`, set by the day's compaction (the export, about 16:05Z). Until then each
   minute's tie-out reads it by key, `ridFallbackAll` lists it, and two kept tie-outs count it in `repeat`, so any
   trading day with a new order and one more Book move resets `since`. Seen 30 Nov on order
   `20261130063540-ykzyaa`, row s454.
2. The fix, his recommendation: `keepRidGate` leaves out of `repeat` an order whose Accept is approved and not yet
   landed. Read that fate the way `stampable` does (`ackFate`: `status === "approved"` and `landed` false), never a
   new reading. Read it only for orders already in the repeat set (the ids in both `cur` and the prior `last`), so a
   minute costs at most a few reads; measure what `ackFate` reads. The order still counts in `count` and `last`;
   only `repeat` leaves it out. A new field saying how many were left out (for example `landing: N`) is allowed;
   keep `v: 1` and every existing field.
3. An order whose Accept landed and still falls back twice, and a rejected or pending one, reset the run as today.
4. Checks in `test/rid-gate.mjs`: an approved, not-landed order on two passes keeps the run; the same order once
   landed and still falling back resets it; a rejected one and a pending one reset it. Each proved red by its own
   mutation (the exclusion dropped; landed orders excluded too; every approved order excluded).
5. A dated comment above the change saying why, in the file's style.
6. If the fix turns out to need a change to `stampable`, the tie-out's faults, `rowRoom`, `payFault` or any money
   check, stop and ask him: that is a money road and changes this session's effort and review.

### 4.5 The version and the landing (repo `CLAUDE.md`, "The chain" and "How a fold is sized")

1. Every new check proved red by its own mutation, each on its own; the sections touched pass; the gate is OK.
2. Take in the two agents' files: well-formed JSON, keys and types only, no value from a book, no name. One commit
   each (`M0: ...`, `R1: ...`); they ride in the version as docs.
3. Rule 2 over everything the branch adds under `docs/` (the three plans, their decks, the sequence page, this
   brief, the lists, the census): no directory name, no place, no real name. Use the suite's own reader of those
   names; print counts only, never a name.
4. `npm test` (four shards, about nine minutes) on the unbumped tree, in the background, redirected to a file; read
   the exit. Known reds: MEMORY.md "Known red in the suite" only.
5. Fable reviews (3.3); apply; the same agent re-checks; re-run what the fixes touch, and the full suite again if a
   fix touches code.
6. The queue first: `node tools/drain.mjs --status`, `node tools/drafts.mjs --list` and `--approved`, `git fetch`
   for a staged `_to_fold.json`. One line to him for each pending item; never approve for him.
7. The landing turn: `SendMessage` to `local_5e896838-32d8-459d-836b-b7d6de82a183`, one yes-or-no question: "Wave 0
   (a timer in render() and recompute(), a diagnostic in the /desk route, item 3B's gate in src/orders.js, and docs)
   is green and Fable-cleared. May it land on master now?" Its yes is the turn. On a no or a wait, wait. With no
   answer in 30 minutes, ask him with AskUserQuestion.
8. Take the number last: fetch; merge origin if it moved (the suite again only on a shared file, "Re-merge only on
   overlap"); bump off origin's tip, `node tools/changelog.mjs`, build, gate, push, within a minute. The changelog's
   `n` says what changed and what he will see (nothing on the Desk unless `#perf` was chosen).
9. After the push: the Cloud commit run's step list and annotations (a skipped step is green too; a billing refusal
   looks like an ordinary red run), CI, and live `/rev` equal to the build.
10. After the next minute's tie-out, read `orders:ridgate` (never printing a key): `since` not reset by cause two.
    If it reset for another reason, say which.
11. Then one line to him: schedule `salt-ledger-3b-2` for eight days after the first healthy check? Only on his yes
    typed in this session, after reading root `AUTOMATION.md`; never on a relayed yes.
12. `node tools/standing.mjs`: the seven-line table.
13. Records: MEMORY.md ("Item 3B's gate": the fix live with its version; one line of the baseline's medians), the
    auto-memory note `three-plans-30-nov.md` (Wave 0 live), one dated line at the top of root `JOURNAL.md`, and the
    moderator told what landed in the master (small hunks in `render()` and `recompute()`) so the Desk lane merges it.
14. Leave the worktree in place; it is recycled on his word.

## 5. Do not

- Touch `switchTab`, `renderNow`, `wrapTables`, `qInit`, `expLoad`, `hushLoad`, the Pricing builders, anything under
  `engine/`, or `public/sw.js`; hand-edit `public/desk.html`.
- Schedule `salt-ledger-3b-2`, install anything, or push before the suite is green on the very tree pushed and the
  moderator has given the turn.
- Start Wave 1. When Wave 0 is live, report and stop: the session that started you writes Wave 1's brief.
- Print any secret, key, token or real name. British English, no em dashes, never the word the suite bans.

## 6. Done means

The version live and proved by `/rev`; the baseline filed (three runs, medians) and the after-run; Ask 1 answered and
built as answered; S8's finding; the gate's next check read; the two lists filed; Fable's findings applied and
re-checked; the standing table printed; the records written.

## 7. Report back

Your closing message and `wrap_up` recap, short: the version and its sha; the Cloud commit and CI runs and results;
the suite's counts; each Fable finding and what was done; the baseline's medians (the open and the slowest repeat
tap, laptop and phone profile) beside 19 Oct; what S8 found; the gate record as read; what is left. The session that
started you reviews it after Fable.
