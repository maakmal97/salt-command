# Working on the repo: landing, the suite, and instruments that lie

`CLAUDE.md` carries the rules; this file carries the practice behind them. Every item is a trap
that cost real time. Read section 3 before writing an assertion and section 4 before quoting a
measurement of the desk.

## 1. Landing and the shared tree

- **Master has three writers and no lock.** His laptop's sessions push through `tools/update.mjs`;
  the cloud fold pushes as `salt-command fold`; another clone or app of his pushes under a
  different author spelling and skips the sync tools. Branch protection and rulesets return 403 on
  his plan, so a pull-request gate would be a habit, not a lock.
- **A start-of-session `git status` is stale within minutes.** Tells of a peer: an untracked
  `master/_to_fold.json`, a `LAST_UPDATED` newer than HEAD, a file modified that was clean at the
  start (`stat -c '%y' <file>` against the clock). Before any version, `ListAgents` (CLI) or `list_sessions` (desktop app) for a
  running session on this checkout; if there is one, message it (`SendMessage` in the CLI, `send_message` in the desktop app) with two
  questions only: are these dirty files yours, and will you build, run the suite or push. A
  failure in code that is dirty in `git status` is a peer question first and a bug second.
- **Work in a worktree.** `git worktree add .claude/worktrees/<name> -b <branch> HEAD` (or
  `origin/master`, chosen on purpose: the `fresh` default branches off origin and drops local
  commits), then `New-Item -ItemType Junction -Path <wt>\node_modules -Target <repo>\node_modules`.
  After `ExitWorktree` every edit lands in the shared tree: before going quiet, `git switch -c
  <branch>`, commit explicit paths, `git switch master`. `update.mjs` cannot finish from a worktree
  (a bare `git push`, and it reads `.git` as a folder): copy the source files to the main checkout
  and run it there, or push by hand with `git push origin <branch>:master`.
- **Never `git add -A` in a shared tree, never `git reset --hard` to tidy.** If a peer's unfinished
  commit is on master, revert it forward. Merge `origin/master`, never the shared local master: an
  unpushed commit in a shared `.git` is not private, and its author may still be deciding about it.
- `.claude/launch.json` is tracked: never edit it in a worktree; restore it with `git checkout --`.
- **Removing a worktree:** unlink the junction first, since the PowerShell tool refuses `cmd /c
  rmdir`: `[System.IO.Directory]::Delete("<wt>\node_modules", $false)`. Check for uncommitted files
  and for a HEAD not in master (`git log -S` finds a superseded copy under another sha), then send the
  folder to the Recycle Bin (`[Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory` with
  `SendToRecycleBin`) and run `git worktree prune`. A lock naming a dead pid is stale: `git worktree
  unlock`.
- **Old branches:** only master remains since 14 Sep 2026; superseded tips are LOCAL `archive/*`
  tags, never pushed (`git tag -l 'archive/*'`), then `git log -S` on master.
- **Re-landing after origin took the number.** A phone approval folds within a minute as
  `evolution[0].v + 1`, and the fold wins. `drafts.mjs --list` does not show approved rows;
  `--approved` does. Keep patches as scripts of exact-string pairs, each `once()` throwing on a
  missing or doubled needle, and suite sections as files. To land: commit the worktree state to a
  WIP branch; `git checkout -B <branch> origin/master`; take untouched code files whole (`git
  checkout <sha> -- <files>`, after `git diff --stat <base> origin/master -- src stmt tools` shows
  origin did not touch them); re-run the needle scripts on the master; lift the suite sections by
  title; run the sections the move touched, with the red proofs it affects; then sync, bump under the next free number,
  `changelog.mjs`, build, gate, and push the branch to its pull request. Never a textual rebase of the master: its generated blocks,
  `evolution`, `LAST_UPDATED`, `changelog.json`, `ledger/*.json` and `public/` conflict every time
  (take the fold's side and regenerate; `src/ob/` too, by `node tools/ordersync.mjs --sync`). Refused at the push: `git reset --hard origin/master` on
  your own branch, `git diff <base> <commit> -- <files> | git apply --3way`, re-bump, gate, push.
  A running cloud job pushes again when it clears `_folded.json`: wait for it first. A run whose
  job `suite` alone is still going pushes nothing more; that job only reads the repository.
- **Another clone's push skips the sync tools.** When origin moves with a commit that is neither the
  laptop's nor the fold's, run the four checks first (`engine.mjs`, `booksync.mjs`, `geosync.mjs`,
  `designsync.mjs`, each without `--sync`) and `ordersync.mjs --check` and offer the sync as its own version: until it lands,
  the Fold step's gate refuses every approval. Read the committer with `gh api
  repos/maakmal97/salt-command/commits/<sha>`.
- **A Counter change can move the desk's build id** (One Object M2, 19 Dec 2026). The build id reads `src/ob/`, the copy of
  `stmt/orderbook.js` and every sibling it imports (`words.js`, `sw.js`, `statement-css.js` among them, so every Ambient release
  that reaches the site layer too): a change to any of them needs `node tools/ordersync.mjs --sync` then `npm run build`, moves
  `public/rev.json`, and runs the desk's Actions chain as a version, however Counter-only it is.
- **An engine change moves the desk's build id** (20 Dec 2026, after Rust R2 (a)). The build id reads every `engine/*.mjs` and the
  wasm binary's sha256, since the Worker bundles them and stages, apply, held and vault-check reach no page: an edit to any of them
  needs `npm run build`, moves `public/rev.json`, and runs the desk's Actions chain as a version; a binary from
  `node tools/wasm.mjs --pull` or `--build` is followed by `npm run build` too. **An edit to one of the engine's own modules is
  written in Rust as well** (27 Dec 2026): `node tools/rustgen.mjs --sync`, `node tools/wasm.mjs --build`, `node tools/engine.mjs
  --sync`, then `npm run build`, or the gate refuses it (`docs/engine-port/engine-rs.md`). `stmt/place.js`, which `src/worker.js` imports
  straight, is read the same way. Proved red by
  `test/build-id-engine.mutations.json` on the section "Build — patches, scripts, no externals".
- **Every order test runs twice** (One Object M3, 19 Dec 2026). `node tools/door-run.mjs` runs each section that builds an order
  book through `test/orderbook-harness.mjs` again with `test/door-register.mjs` loaded, which hands the harness the Desk's Book
  behind `OrdersDoor` (`test/door-book.mjs`); CI's job `door` runs it beside job `tests` on every change but Notes alone (about 90 s on three shards in
  the cloud container). A change to the order book, the Book's order routes or the door is checked by it as well as by `npm test`. A
  check that fails there by design is named in `test/door-differs.json` with its reason; the list is exact, so a fix that makes a
  named check pass again takes its entry out in the same change.
- **A finding expires when its branch moves.** Quote the commit you measured; re-run any
  "uncovered" claim, a peer's or your own, on current HEAD, assertions included. `git log -S
  "<assertion text>" -- test/verify.mjs` names the commit an assertion arrived in.
- **Parallel view passes** (one session per view, each in a worktree off one base, a fold session
  merging): views edit the master only; never `evolution`, `LAST_UPDATED`, `changelog.json` or
  `public/` (`git checkout -- public/` after every test run); never build, deploy or push; own port
  each; no invented version tags; merge master before each commit. Check an agent's commit did not
  sweep its scratch folder. After a fleet-wide kill, relaunch fresh agents rather than resuming
  them: a resumed agent can land in a sibling's worktree. Measure the coordinator's figures before
  acting on them. A figure lives once per VIEW: delete a restatement only when the other statement
  is in the same view, and reverse an edit a standing assertion contradicts.
- **`git stash` against the pristine tree** fails on the pop, because the suite rewrites
  `public/desk.html` and `public/rev.json`: `git checkout -- public/desk.html public/rev.json`,
  then pop. A worktree is better.
- **When Actions is refused** (billing: the run ends in seconds with no steps; `gh run view <id>`
  shows the annotation), nothing ships the desk since Workers Builds was disconnected (27 Dec 2026), and
  nothing re-seeds D1, marks rows, publishes or runs the suite. By hand from a checkout at the pushed
  tip: `node tools/gate.mjs && npx wrangler deploy`; `node tools/ledger.mjs &&
  node tools/d1.mjs --seed`; `STMT_KEY=<the key in statements/_secrets.json, read into the
  environment and never printed> node tools/stmt-publish.mjs --no-retire`; a `stmt/` change also
  needs `npx wrangler deploy -c wrangler.stmt.jsonc`. Once it clears: `drafts.mjs --approved`, then
  `gh workflow run cloud-commit.yml` to stage what the refused dispatches left. Billing is his.
- **`gh run list --commit <short sha>` matches nothing**, and a watcher on it exits 0: filter
  `headSha` with `startswith`, watch by run id, and treat an empty id as the watcher failing.

## 2. The suite

- **The lean run** (25 Dec 2026, his standing word). It says when tests run, when to push and when to write to him. An older line elsewhere that asks for
  a full run here first (the Copilot instructions, a tool's comment, a plan) gives way to it.
  1. **While working, run only the sections that cover the change** (`node tools/section.mjs "<title prefix>"`). Search `test/` for every function, class
     and phrase touched, and include older sections that rely on the same behaviour.
  2. **Prove each new check red once, when the code has settled.** After a later edit, prove again only the checks that edit affects.
  3. **No full run in a session.** GitHub's run on the pull request is the one full run.
  4. **Never push part-finished work.** Finish the code, tests, docs and any review fixes; then add the version, build and run the gate; then push once and
     open the pull request. A Notes push has no version, build or gate.
  5. **If GitHub's run fails, read every failure before fixing anything.** Fix them all, run those sections here, then push once more.
  6. **If a phone approval takes the number first**, take the next one, rebuild, run the gate and push again.
  7. **Merge when the checks are green on the final commit**, watch the live deploy, and tell him when it is live; for a Notes push, when it is merged.
  8. **Message him only when it is live, something is blocked, or a decision is his.** Actions refusing to run is a block: there is no full run without it.

  Never skip or weaken a test to save time.
- **Split, the default for a full run** (24 Sep 2026, his instruction). **It takes a slice of the laptop, never the whole of it** (30 Nov 2026, his word, reversing the whole machine of 16 Nov): unasked, four shards (the slice is four workers and about 7 GB a job, and a shard counts as 1.75 GB under its 2 GB heap, `HEAP_MB`; under the 4 GB heap it filled 3.4 GB and the slice was two), fewer when free memory is short (what is free less 4 GB, at 1.75 GB a shard), one setting whether he is away or active (his choice of 30 Nov 2026), at below-normal priority, so several runs go side by side, each in its own checkout, and none waits for another; `--jobs N` asks for another count, to the cores less one, only on his word for that run. CI asks its own count. `npm test` (`tools/suite-split.mjs`) runs the same sections in shards beside `test/verify.mjs`: the build and the `test/tmp` wipe first and alone, sections sharing a fixed `test/tmp` folder in one shard, the rest packed by last run's timings. A runner has none, so it packs by `test/suite-costs.json`, a runner's timings by section title, committed: each part of a run says its sections' times in its log, and `node tools/suite-split.mjs --write-costs --from-run <id>,<id>,<id>` reads each section's middle time back off several green CI runs: one run is not enough, since about half of GitHub's machines are 1.5 times slower than the rest, and a part that ends last once is a slow machine, in run after run an uneven cut; a section it lacks is costed by its length. CI runs four runners (29 Dec 2026, his yes; three from 05 Oct), each `--part i/4 --jobs 3`: the build phase, then one shard of the same four-way packing by the committed costs alone, in three processes. A public repo's runners are free and have four cores; a private one's have two and are billed, and the tool runs no more than the cores less one, so private again means three parts again. In `cloud-commit.yml` job `suite` is three parts and job `suite-notice` speaks to the phone once after them. Since 10 Oct 2026 (his yes) job `suite` stands down when chain's last step, `tools/suite-proved.mjs`, finds a ci.yml run that passed `verify` and every `tests` part on a commit with the tree chain proved, holding every parent of it: a pull request merged level with master is tested once, in CI. A fold, a merge master moved under, or any API doubt runs it as before; a stand-down clears a test notice as a pass does, and the run's summary names the CI run. About 1 min 45 s from 6 to 8 processes on this laptop; 12 is slower, the three heaviest sections (about 30 s each alone) stretching past 70 s under load. A section needing top-level state outside its own block would break it: keep every section self-contained.
- **The suite starts beside chain, and Notes run no suite** (01 Dec 2026, the build-speed lane). Where chain makes no commit (a push, or a dispatch with none of `stage_only`, `probe_key`, `export`), job `tip` in `cloud-commit.yml` reads master's tip (sha and rev) with no lock and asks `tools/suite-proved.mjs --job suite-early` of it; `early=1` starts job `suite-early`, the three parts on that sha, while chain deploys, and `early=0` means CI already proved that tree. Job `suite` runs after chain only on a sha `suite-early` did not test (master moved, or tip failed or stood down); `suite-notice` speaks once for the job that tested the sha chain proved, and a notice is cleared only when no suite of the run went red. The deploy never waits for the suite. On a version push chain took 6.8 min and the suite 7.2 after it (the Cloud commit of v1580); beside it the verdict is the later of the two. A change to `cloud-commit.yml` is not on its own push paths: dispatch a run and read every job. In `ci.yml`, a push or pull request touching only the four Notes paths (`CLAUDE.md`, `MEMORY.md`, `README.md`, `docs/*.md`) stands job `tests` down and runs job `notes` (`npm test -- --tier notes`, `TIERS.notes` in `tools/suite-split.mjs`, the sections CLAUDE.md names plus the one that holds them to it); 300 paths or more, a first push, a list the API will not give or any other path reads as the whole suite. A run that stood `tests` down passes no part of it, so `suite-proved` never counts it as the whole suite, and a tier is asked by `--tier` alone, never by the environment nor beside `--part`. **A merge is not tested a second time** (27 Dec 2026, his yes to cutting the repeated runs): on a push to master `verify` asks `tools/suite-proved.mjs --with door` whether a pull request's run passed `verify`, every `tests` part and `door` on this very tree, and jobs `tests` and `door` stand down when it did; a merge master moved under, a commit with no pull request, or any API doubt runs both as before. **A red pull request says so in its first minute** (29 Dec 2026): job `quick` runs the seven sections named in `QUICK` (`tools/suite-split.mjs`), which turned half the red pull requests of 24 to 28 Dec, on a runner of its own that nothing waits for; `tests` runs them again, and only `tests` is the suite. To prove the new jobs, dispatch after a push CI has not proved: a Notes-only push leaves the tree unproved, so tip reads `early=1`.
- **Before re-aiming a pin, `node tools/pins.mjs "<old text>"`** (01 Dec 2026): it names every check in `test/*.mjs` and every needle in a `test/` mutation manifest that holds the text, with the section that runs each, reading both sides as letters and digits so `[.]`, `\.`, a quote style or a wrapped line hides nothing. Give it the smallest piece the change moves; exit 1 when any line is held. A pin found is a thing to read, not always to change. Section `test/pins.mjs`.
- **The landing tools are in `tools/`** (01 Dec 2026, lifted from the landing-kit skill, A.2 to A.7): `tools/patch.mjs` applies exact-text pairs, each needle once or nothing written (`--make <base>` prints the pairs, `--ref` proves them on a ref); `tools/bump.mjs` writes the one version, its number read off origin's master, and raises the version every screen shows by the notes' `kind` (major, minor or fix; `tools/version.mjs`); `tools/land.mjs` runs the whole landing (fetch, level check, pairs, the four syncs, bump, extract, build, gate, one commit) and ends by printing the push guarded by origin's tip, never pushing. The work is finished and its sections green before it: the number, build and gate are taken last. Section `The landing tools`.
- **v824 reads the frozen book and a frozen clock through `test/frozen.mjs`, so a phone fold cannot turn it red** (checked 01 Dec 2026: a checkout mutation dropping one row of `ledger/book.json` under `tools/section.mjs "v824" --mutations` left every check green).
- **The suite shrinks as well as grows** (14 Oct 2026: 548 lines on 15 Aug, 55,049 and 794 sections on 14 Oct). A change
  that removes a feature removes its sections in the same commit, keeping at most one guard check that it stays gone (the
  Malay and times-of-day guards are the model). A new check that repeats an existing section's setup with other inputs goes
  into that section as a table of cases, not a new section. Removing a section names in its commit what it protected and
  which section still covers it, and the section count before and after, with the slowest `tests` part's time off GitHub's run. Budget: CI's slowest `tests`
  part under 5 min (about 4 on 13 Oct 2026); past it, prune by `test/suite-costs.json` before adding a part.
- **Shape.** `npm run test:serial` is `node --max-old-space-size=4096 test/verify.mjs`, 21 to 27 minutes on the laptop (measured 12 Nov 2026), the one-process road; `npm test`, the split, is the default full run (about 9 minutes on its four shards, 8.9 and 9.3 measured 30 Nov 2026; 6.7 on eight when asked). Each
  section body is `await (async () => { ... })();`, because a top-level block stays pinned for the
  whole run; `section()` closes every window in `payload.mjs`'s `opened` set synchronously, because
  the suite starves the event loop and a timer-based close never runs. A script using `openMaster`
  outside the suite must `opened.clear()`. A section driving the Workbench waits about 200 ms
  before `w.close()`, or the record's own save answers into a closed document. Probe the heap by
  forcing GC per section, never by reading `heapUsed` raw. jsdom never loads `assets/chart.umd.js`, so in a desk
  window with no `Chart` set `chartWait` keeps every render's part alive (61 MB a render on the map and ledger
  parts, 04 Dec 2026): a section that renders many times lets the waiters go, as `settle` in `test/desk-dashboard.mjs` does.
- The suite rewrites `public/desk.html` and `public/rev.json`: restore
  `public/` from HEAD afterwards.
- **One section on its own**, for red proofs in seconds: `node tools/section.mjs "<title prefix>"`
  runs the one section whose title starts so (none, or two, is refused) exactly as a shard of `npm
  test` runs it, through `readSuite` and `runShard` in `tools/suite-split.mjs`, prints its non-ok
  lines and exits with its status; `--master <file>` runs it on that master. Nothing is sliced by
  hand. In a section, restore an unset variable with `delete`, never `= undefined`, which stores the
  string. The full run is GitHub's (The lean run, above).
- **Mutations.** One mutation per run, but runs may overlap. Master mutations go to their own
  copies, run with `SALT_MASTER=<copy>`; a section that reads the master straight off disk will not
  see the copy, so read `process.env.SALT_MASTER ||` the checkout's path. Those copies run side by
  side, so a section writing fixed files (`test/.v420.*` until 28 Sep 2026) reads its twin's master
  and fails unmutated: write fixtures into a `mkdtempSync` folder. Checkout-file mutations (any
  other file) never edit the checkout (19 Oct 2026): each lane copies it into the temp folder
  (node_modules a junction, `.git` a file naming the git folder) and runs its share there, so many
  run at once, a killed run leaves nothing behind, and a live suite run stops nothing. Lanes: the
  slice of four (30 Nov 2026, his word; `--jobs N` asks for another count, more only on his word
  for that run), the cores less two, the free memory at 1.8 GB a run, the least, at below-normal
  priority; master copies run four at once the same way. 74 mutations on the order card took
  207 s on 8 lanes (19 Oct 2026, before the slice). A section that writes outside its own checkout (a fixed temp
  path) must not run two at once: give it a `mkdtempSync` folder. Check that each mutation actually changed the
  text. `tools/section.mjs "<prefix>" --mutations <file.json>` (`[{name, file?, find, replace}]`,
  no file meaning the master) does all of that and names the checks each one turns red, in the
  file's order; it exits 1 when a mutation turned none red, a crash included.
- **The suite reads a frozen book, not the live one** (S0, 14 Oct 2026). `test/frozen.mjs`, the first import of `verify.mjs` and `tools/section.mjs`, sets `SALT_BOOK` to `test/fixtures/book-frozen.json` (`ledger/book.json` at the sha in `book-frozen.sha`) and `SALT_MASTER` to a temp copy of the CURRENT master with only its BOOK block rendered from that fixture, rebuilt every run and never stored. A phone fold therefore cannot turn a check red. A read goes through `FROZEN_BOOK` / `FROZEN_MASTER`; a check that is about the live files (date order, master matches book, the extract, the gate) reads `LIVE_BOOK` / `LIVE_MASTER` or runs its child with `liveEnv()`. To refresh the fixture on purpose: copy `ledger/book.json` over it and write the new sha; expect checks pinned to older rows to need a look.
- **Attributing a red suite after a cloud fold:** swap only the book. Run the section on today's
  `ledger/book.json` and on `git show <last green>:ledger/book.json`, same code, same clock:
  `--book <last green>` runs it on that commit's master, refused unless the BOOK block, `evolution`
  and `LAST_UPDATED` are all that differ; a section reading `ledger/book.json` off disk is not
  swapped.
- **jsdom has no canvas**, so QR, PDF and JPEG output is proved in the Browser pane by reading the
  bytes back: QR modules read at their centres against `qrMatrix`; a PDF's `startxref` landing on
  `xref` and every table offset on its own `<n> 0 obj`; a JPEG's `FFD8` and `FFD9`. A screenshot
  proves nothing. From jsdom 30.1.0 a closed window keeps its document: prove `close()` by the
  timers it stops, with an open window as the control.
- **jsdom 31 answers media queries for a fixed 1024x768 window, fine pointer and hover** (04 Dec
  2026; pointer, hover and height stay a laptop's; redefining `innerWidth` changes nothing in CSS, but page scripts still
  read it, so every `openMaster` window is the Desk under 1080px; jsdom 30 applied no width query at all). To read a width, answer every width feature for
  it, a holding one as `(min-width: 0px)` and a failing one as `(max-width: 0px)` (`at` in the phone
  frame's section, `atWidth` in `test/counter-tablet.mjs`); turning only holding queries into `all`
  leaves `(max-width:1079.98px)` live at 1180 or 1440. jsdom 31 resolves `var()` and folds a rule's longhands into shorthands
  as Chromium does (`min-height:0;min-width:0` becomes a bogus `min-size: 0px`), so read a rule by its longhand. jsdom's cascade also lets a LATER shorthand beat
  an earlier, more specific longhand (`margin:0 0 8px` over `…:last-child{margin-bottom:0}`), which
  no browser does: undo a shorthand with a shorthand, or measure in the Browser pane.
- **Salt Admin shows one part at a time, and jsdom ignores `hidden` in `querySelector` and `click()`** (11 Oct 2026, the five places). A test that only needs a control finds it with `byAct` after entering its place (`enter()` in `test/maker-act.mjs`); a test of what a part SHOWS asks whether any ancestor up to `#roster` is `hidden` (`shown()` in `test/admin-places.mjs`), and of what it READS counts the fetches the entry made (`drawn()` logs them). A page that installs `fetch` after `new JSDOM(...)` and taps at once finds its own first read of the sheet still in flight and skipped: flush the microtasks first, never a `setTimeout` (the suite counts those). A history step is awaited by polling the address, never a pause, and a missing control is a failed check, never a crash.
- **Declaring things to the extract.** A new top-level object or array const in the master fails
  the extract until it is added to `NOT_LEDGER` (configuration) or `LEDGER_KEYS` (the book) in
  `tools/ledger.mjs`. A date field is drawn with `dateIn(id,val,attrs)`: the suite allows one
  `type="date"` writer. Area paths keep the `<path class="marea` prefix. A suite driver that types a
  place into Add ID or Amend ID sets `WB_GEO` first, or Record refuses; swap the gazetteer with
  `GAZ_INDEX=gazDecode(packed)` (`packed` is an object, a state at a time, since 22 Dec 2026). `tools/gazfetch.mjs` overwrites `geo/gazetteer.json` unless given
  `--out`.
- **A tool that gates a deploy asserts its own ok lines when run as a child.** Copy the `isMain`
  line from `tools/fold.mjs` (`pathToFileURL(process.argv[1]).href`): a hand-built `file:///` check
  is false on the Linux runner, and the tool silently does nothing and exits 0.
- **`tools/d1.mjs --verify` cries wolf**: `OPEN.at` is minted per extract (`PRICING.takenAt` was too, until S2b of 20 Oct 2026).
  Use `--status` (version, record count, seed time) and spot-check a value the fold changed. D1
  reads go by `--command`; `--file` returns a summary with no rows.

## 3. Instruments that lie

Each of these stayed green, or read clean, through a real fault.

- **An assertion that cannot fail.** A double-escaped entity (`&amp;amp;`); a regex built from a
  string across a shell boundary, where `'\b'` is a backspace; a pattern inserted by heredoc; an
  ordering check where `indexOf` returned -1 (anchor on something the same assertion proves present,
  and assert both indices are at least 0); `JSON.stringify(NaN)` crossing as `null` (ask inside the
  window, let only booleans cross, and carry a control). Build patterns from a regexp literal's
  `.source`. Run every new assertion against `git show HEAD:<file>` and the working copy, and see it
  red.
- **A page drawn from source when the Worker is bundled.** The Counter's page carries some Worker
  functions as their own text (`String(fn)`: `slotSpan`, `slotNext`, `openParts`, `haversineKm`).
  wrangler bundles the Worker with esbuild's keepNames, which writes `__name(f, "f")` inside any such
  function that declares a named function, and every check that draws `landingPage` from
  `stmt/page.js` sees source with no `__name` at all. So every delivery sheet threw at its windows on
  the live page while the suite stayed green (found 11 Nov 2026). `CLIENT_JS` now defines `__name`
  doing nothing, first in its scope; a new script that carries Worker source needs the same, and
  `test/bundled-page.mjs` draws the page from an esbuild bundle as wrangler builds it.
- **A guard for a page that has gone.** jsdom from 30.1.0 keeps a closed window's document and
  tells the page nothing, so `docLive()` (`!!document&&!!document.body`) read true after `close()`:
  removing any of its eleven guards left the four closed-page sections green, their only check being
  that nothing threw. The guards are gone (28 Sep 2026; a browser runs no script for a page that has
  gone); those sections wait with `pageWork(win).quiet()`, check the held answer landed, and are
  proved red by a landing that throws only after `close()` (a listener added before the await,
  dispatched after it: `close()` drops every listener). Prove a new closed-page check the same way.
- **The wrong position.** An effect assertion sited before the step that undoes the effect, or after
  a branch that skipped it, stays green: a KV key written, then deleted by the next workflow step
  keyed on a shared prefix; a diff against a base that a depth-1 checkout lacks, failing into
  `2>/dev/null` and answering "no". Site the assertion where the effect must survive; make an
  unreadable input fail safe by defaulting to the idempotent work. Prove workflow bash by running
  the extracted block with stubs. A stub counts on stderr, never in a file it rewrites from a
  subshell: under load such a counter lost one read of 31 (29 Sep 2026).
- **The wrong quantity in the right words.** A census that read only `under` reported "every price
  clears break-even" over a board printing its tiers the wrong way round. Worse than silence: it
  reassures.
- **Coupled to the calendar or the book.** A second calendar-driven red in one block means the
  assertion is over-specified: cut it back to its stated intent, and age a proposed fix forward
  (hold TODAY, move the rows). Force the state you prove inside the test rather than waiting for the
  book to supply it. Over the live book pin the rule, never a day's figures: name the rids a
  one-time restatement touched (read them off `git show <sha>:ledger/book.json`), and express a
  position as a difference (drop the row, recompute, assert what moved). The hourly runs run no
  suite, so such a red stays red until the next fold or push.
  The same for a hand-set salt drift (CS6-BS since v1075, a number in `TIER_OF`): a test of the drift takes the first customer with none (`driftOf(c, 'salt').hand == null`),
  never `tierCustomers()[0]`. The held-drift proof is run on a master copy holding more of them (`tools/section.mjs --master`).
- **A clock in the check** (28 Sep 2026, his instruction). Beside another session's suite, a
  stopwatch goes red with nothing wrong (v521's 10 s over a whole fold, the banner proof, S3 3.8,
  S3's lapse control), and a pause before an absence check goes green with nothing proved. Time only
  the interval the product enforces: v521's server times its own request and says who cut it, the
  fold at `SALT_FOLD_TIMEOUT_MS` (2 s) or the server's 10 s watchdog, the red line. A fake clock
  never reads the real one: bash's `SECONDS` counts real time until `unset SECONDS`. Bracket a stamp
  with the test's own clock (`t0` before the call, `t1` after), never a window around now. Wait for
  the effect, never a fixed time: a bounded poll on its state, or `pageWork(win).quiet()` (the
  suite's prelude), which counts a page's fetches and `crypto.subtle` calls; assert an absence only
  after that, with a positive sign that the flow ran (v693 now signs in before it looks). An effect
  that is microtasks alone, or one page timer armed before the pause and shorter than it (not a
  poll re-arming itself, nor a timer armed after a fetch or a key derivation), lands before the pause
  however busy the machine; work off the event loop can outlast it: `crypto.subtle` (PBKDF2 above
  all), a child process, a socket, the real Worker's round trip. `pageWork` counts a stub's
  `json()` too, since a stub may do its key work there, but never a timer: a step the page defers
  by `setTimeout` needs its own sign.
  A poll's cap is a hang guard, not a budget: 5 s held at six and a half times the load. Cap it in wall time, never in timer turns:
  200 zero-delay turns are about 3 s on Windows (15.6 ms timers) and a fifth of that where timers tick at 1 ms, so sealing slowed by
  load outran them (29 Nov 2026, `test/instant.mjs` I1 and I6, reproduced with a preload running zero-delay timers on `setImmediate`).
  A fetch stub must fail at once on a signal already aborted, as fetch does; one that only listened for a later abort hung past every
  bound (I2, I7). The suite
  counts its fixed pauses and the count may only fall ("The suite waits for what it checks"). Prove
  it under load, never committed: CPU burners at below-normal priority, so a peer's run keeps
  precedence, and a preload delaying every `deriveKey` and `deriveBits`
  (`NODE_OPTIONS=--import=<file URL>`). The new check is green there and red by its mutation.
  **A calendar date is a clock too** (12 Oct 2026: a hush `until` of 12 Oct went red at midnight; four checks on master and on every
  PR). A literal day that the Desk, the Worker or a page compares with the real clock (a snooze, an expected day, a lapse, a day
  "ahead of the clock") goes stale the day the calendar reaches it. Derive it from the clock the code under test reads (today in
  Kuala Lumpur plus n days, taken once in the section), or pin both the day and the moment the code reads to the test's own fixed
  clock (`at`, `T`, a frozen `now`). To find the rest, run the suite with the wall clock moved on in Node and in every jsdom window
  (a `--require` file patching `Date`, never committed) and read what turns red. A mutation manifest is code that moves under it:
  `test/mutation-needles.mjs` puts every `*.mutations.json` needle through `tools/section.mjs`'s own `mutate` in the suite, so a
  needle that finds nothing or finds two lines fails the day it goes stale.
- **Fixtures.** Bare `{date, customer, qty, total}` rows read as Pending under `txStat`: a completed
  fixture carries `cash: total, deliveredQty: qty`, and `pricedOrder` or the drafter's filter is
  never loosened to pass one. A fixture wider than production proves nothing: push tests used
  subscriptions with no topics while every real phone named one, and two of three wakes were dropped
  for five days under a green suite. Build a fixture from the shape the live store holds. A mutation
  that will not go red usually means the fixture shares the code's assumption.
- **What the code computed against what it wrote.** Drive real builds and compare bytes: an
  assertion on the printed build id passed while `rev.json` took a fresh timestamp on every build.
- **Counters.** A `/* */` comment inside a returned template literal renders as page text. A
  multiset figure delta hides a figure that left the page: diff the distinct figure sets.
  `innerText` is empty inside a closed `<details>`: use `(e.innerText||e.textContent)`, and re-run
  the probe on the pristine baseline before reporting a regression. `grep -v X | grep -n` numbers
  the filtered stream, not the file. gawk reads `\b` as a backspace. A reader map that skips a line
  range as "generated" is a hole.
- **v466 is a text heuristic**: any `overflow-x:auto` rule above the ledger's `.lcards` rules with
  no `@` between them fails "four-figure minimum width". Put such rules below the 560px phone block.
- **The units scan** fails any new identifier containing kg outside the five persisted keys
  (`settledKg`, `rebateKg`, `refKg`, `costPerKg`, `valueKg`).
- **The leak scan never prints the word it found**: find it by elimination, and measure hit counts
  only.

## 4. Measuring the desk

- **Serve the built desk**, or the master with `public/` as its asset root: Chart.js is vendored at
  `public/assets/chart.umd.js` and loaded lazily, so a bare master collapses every `.chartbox`
  (Today measured 488px low). Prime a charted part and confirm `typeof window.Chart === "function"`
  before quoting a height. Pass `--directory` explicitly to `python -m http.server`.
- **From a worktree the Browser pane serves the MAIN checkout**: `preview_start` runs the main
  `launch.json` with the main repo as its working folder. Add a temporary entry there with an
  absolute `--directory`, then restore the file from `git show HEAD:.claude/launch.json`; or prove
  the change in jsdom (`openMaster()`). A service worker on `localhost:8790` persists across
  sessions: unregister it and clear its caches. Assert that the served build id (`evolution[0].v`,
  `SALT_BUILD_ID`, `/rev.json`) is the one just built. `file:///` cannot open the full desk; a small
  probe under `test/tmp/` opens as a `data:` snapshot, so inline its styles and assert one known
  computed value first. `wrangler dev` fails while the compatibility date is newer than the
  installed binary's.
- **Geometry.** Use `offsetHeight`, `offsetWidth` and `getComputedStyle`: `getBoundingClientRect`
  under-reports in a pane that scales the viewport (a true 44 reads 41.4), so probe once with a known
  44px box. A census models a finger: filter to hittable elements (an `offsetParent`, pointer events,
  visible, opacity above 0), then measure both dimensions; settle a pseudo-extended hit area by
  scanning `elementFromPoint` outward from the centre (calibrated on `.vpill`, which reads 41). Set
  `scrollBehavior='auto'` before a scroll-then-measure probe; `elementFromPoint` reports controls on
  parts not on screen; a `<summary>` is never hidden by its own `<details>`. A full-width control
  inside a table is as wide as the table (`wrapTables`): put it below the card. Widening two adjacent
  inline targets overlaps them: `display:inline-block` plus `min-width`. Padding a control upwards
  does not capture taps.
- **Overflow.** `scrollWidth - clientWidth` misses up to 18px of spill into `.wrap`'s padding.
  Measure elements past `.main`'s right edge, skipping anything inside a scroller, at every width in
  1px steps, a fresh load per width, on a copy of `public/`.
- **Sticky cells** need a background at alpha 1, and a later rule can replace the fill: layer a wash
  as `linear-gradient(<wash>,<wash>), var(--panel)`. Find faults by a computed-style census over
  every sticky cell.
- **An entry animation** with `fill-mode:backwards` holds its from-state wherever the timeline does
  not advance (a hidden pane, capture tools): invisible and undersized, yet passing a hit test. The
  element's own style must be its resting state.
- **Emulated phones.** A fixed bar is only measured on a phone with `isMobile` and `hasTouch`: a plain
  viewport never grows its layout viewport for something wider than the phone, so the bar stays at the foot
  whatever overflows (12 Oct 2026, Salt Admin's bar). Read its bottom against `visualViewport.offsetTop +
  height` as well as `innerHeight`, which grows with the layout viewport. Playwright's `fullPage` screenshot turns `(pointer:coarse)` off for good:
  grow the viewport and take a plain shot. **The iPhone's saved app is not Safari and cannot be driven here**: a short document lifted a
  fixed bar there (20pt and 55pt on a 393x852 screen) and nowhere else, so a measured bar at the foot in Chromium proves nothing about it. The harness sets
  `navigator.standalone` as the phone does and measures the document's height; his phone is the proof. Browser-pane phone screenshots go black once scrolled:
  measure with script. The design layer stretches selects to 100%: set `width:auto` in a flex row.

## 5. Desk traps

- **The maintenance guard's time is `YYYY-MM-DDTHH:MM:SSZ`, no milliseconds** (17 Nov 2026). The guard parses any ISO time, but the
  section "Maintenance guard on both Workers" reads `wrangler.stmt.jsonc` against that exact form, so `2026-11-17T06:01:00.000Z`
  turned one suite part and CI red on v1528's run while the guard itself held. To put the statements Worker under the guard before a
  version: deploy the LIVE code (a clean checkout of origin's tip) with `npx wrangler deploy -c wrangler.stmt.jsonc --var
  MAINTENANCE_UNTIL:<time>`, write the same time into the version's `wrangler.stmt.jsonc` so the chain's deploy keeps it, and once the
  build is proved live set it back to `""`, deploy by hand and commit.
- **Charts fail silently four ways**: an empty inner `catch` inside the `ensureChart` callback; a
  draw scoped too wide (a bare `purchases` in a per-product block plots every book's lots; compare
  the product blocks against each other, since identical non-empty data is not something two books
  produce); an all-null series, which is a legend entry without data; and a canvas outside its own
  `.prodblock` after one unbalanced tag, so `blkEl` returns null and the draw never runs. The census
  is by hand, on every per-product part, before and after any markup move: count canvases and
  `<details>` with no `.closest('.prodblock')`, and expect zero. A probe that sets `DRAW_BLK` itself
  cannot find it: call `PART_DRAW[part]()`. A scoping fault found in one of the ten per-product draw
  functions sweeps the other nine the same hour.
- **Chart.js with no root `type`** takes its scale defaults from the first dataset: a scatter-led
  mixed chart gets a linear x axis and drops every string date without throwing. Read
  `ch.scales.x.type`.
- **`stripMethod`** cuts every `.insight` over 140 characters to its first sentence, folds included,
  and deletes standing `.dsc` blocks beyond one per `.prodblock` (exempt: inside a table, details,
  `.kpi`, `.act`, `.plan`, `.obs` or `.qfield`; holding a control, an id or a figure). Length is the
  template plus today's figures. The cull is a competition: adding or removing a block, or giving
  one a figure, can kill or resurrect a neighbour, so check both ways per part per book. A finding
  that must stand is one sentence in an `.insight`; detail goes in a `.dsc` inside `<details
  class="obsec">`; a fact beside a chart goes on the chart.
- **`perProduct` draws one book** since the one-product rule: a test that uses it as an iterator
  checks only the book in view. Loop `PROD_IDS` with `PROD=p; recompute()`.
- **`allActions`, `bookBand` and `approachSplit` answer from `sessionMemo`** (F1, 19 Oct 2026), kept BETWEEN renders
  against `badgeKey(true)` (every input, the book in view left out; `DATA_STAMP`, which `applyOverlay` moves, stands
  for the ledger lists) and the readers' identities; inside a render they also read `RENDER_MEMO` (`allActions` once a
  render, `approachSplit` once a book in view), dropped in a `finally`. A test that edits a ledger row in place must go
  through `applyOverlay()` (or push onto a list, which moves its length) or the kept answer stands; one that must see a
  fresh walk sets `SESSION_MEMO=null`. A probe that changes state from inside a builder, or from inside a bare
  `recompute()` or `eachBook()` (each holds `RENDER_MEMO` for its own length through `taskMemo` since 07 Dec 2026), and
  reads either again gets the first answer; read outside a render and outside those two. Count the work by wrapping `allActionsNow` and `approachSplitNow`, since a memo
  hit is a call, and expect none on a warm desk. No kept key holds a name: the vault term of `badgeKey` and a chart's
  signature carry `keyHash` of the names and of the config, and `lockVault` empties `SESSION_MEMO`, the rail's count
  and every kept chart.
- **Charts are kept with their canvas** (F2): `freshChart` puts the kept canvas where the render wrote an empty one when
  the look, the inputs and the whole config are as they were (`CHART_KEEP`, at most 60). A test with a recording `Chart`
  that draws twice and expects two constructions must clear `CHART_KEEP` or change the config. Design tokens are cached
  per look and `<html>`'s style attribute (`TOK`), so a stub set with `style.setProperty` is seen at once; the ledger's
  column widths per markup and window width (`LED_FIT`).
- **A tap paints its text first** (F3): `switchTab` calls `render(true)`, which writes the part and leaves the draw pass
  (`drawPass`: the charts and wiring), the table fades (`wrapTables()`) and the rail's count (`navCounts`) to `lateRun`, one
  task each after a painted frame; any later render takes a new `LATE_GEN` and cancels what is left. Every other
  `render()` does all of it at once. `tools/payload.mjs` opens a window with `SALT_SYNC_DRAW` set so the suite reads a part
  the moment `switchTab` returns; `openMaster(master, { late: true })` opens one as the browser has it, and `lateFlush()`
  runs what a tap left. The Desk learns it is the cloud after the first render, which moves the key of every kept read:
  `warmSoon` reads the rail's count 400 ms after the last such read, so the first tap finds it kept.
- **A tap on a place that stands draws nothing** (S1 of the speed plan, 25 Dec 2026): `switchTab` asks `placeStands`, and where every input is as it was
  when the place was drawn (`drawnKey`) it shows the place again and leaves only the part's own loads and the rail's count for after the paint
  (`placeBack`). A place holds the one part last shown in it. **Anything new a builder reads must either be followed by a `render()` that always runs, which
  raises `RENDER_SEQ`, or stand in `drawnKey`**; `test/desk-tap.mjs` T8 reads the builders' code and refuses a global that is neither, by name; its
  header lists what it cannot see (a write through another name, top-level code, the DOM, the clock), which go into the key by hand with a case in T3. A test that
  taps a place twice and expects it drawn twice calls `render()`, or sets `window.SALT_NO_KEEP`, which draws every tap afresh.
- **`evolution` sits in the middle of the master**, not at the end: `slice(0,
  indexOf("const evolution=["))` searches only the first third. Use `slice(0, evAt) +
  slice(stampAt)`.
- **A regex strip of JS comments breaks the master**: most `/*` sequences sit inside strings and
  template literals.

## 6. Before a task, and the number

- **Every task starts level with GitHub.** Before any task: `git fetch` and fast-forward to
  `origin/master`; wait out any Actions run in progress or queued (`gh run list`) and any approved
  row not yet folded (`node tools/drafts.mjs --approved`); fetch again. Check `ListAgents` (CLI) or `list_sessions`
  (desktop app) for another session on this checkout and work in a worktree (`docs/WORKING.md`). Uncommitted files
  may be his or a peer's: ask, never sweep them; stage explicit paths, never `git add -A`.
- **A version asks about the queue first.** Before any bump: `node tools/drain.mjs --status`,
  `node tools/drafts.mjs --list` and `--approved`, `git fetch` for a staged `_to_fold.json`. Ask
  him one line per pending item; never approve for him; fold anything approved into that version.
  **Take the number last**: the work finished and its sections green, then fetch, bump off origin's tip,
  changelog, build, gate and push within a minute, because a phone approval folds as the next
  version. Re-landing after origin moved: `docs/WORKING.md`.
- **One quiet version at the bottom right of every screen** (`stmt/version.js`, `tools/version.mjs`): the bump's notes say `kind`,
  `major` for a new look or a new way of working, `minor` for something new he can use, `fix` for a repair, and
  `tools/bump.mjs` raises it. A phone fold never moves it. The build's own number (`v1710`) stays in the changelog and
  `rev.json` and no screen shows it.
- Work here may have moved on in the GitHub Copilot app. Before a task, check
  `~\.copilot\session-state\*\workspace.yaml` for a session whose `cwd` is this repo or one of its
  worktrees and whose `updated_at` is newer than the latest Claude transcript here; if there is one,
  read its `events.jsonl` from the end (the last `user.message` and `assistant.message`) and its
  `plan.md` if present, say in one line what Copilot did, and carry on from there. Copilot's
  worktrees sit in `.worktrees\`, Claude's in `.claude\worktrees\`.

## 7. Sessions, landing and replies

- **Archiving**: when a lane lands all it carries, the moderator renames it to start with `999` and says ready to archive;
  never `archive_session` unless he asks for that session. The app's auto-archive on PR close is off.
- **Turn numbers**: a moderator prefixes each session title in its group with its place in the landing queue
  (`0` the moderator, `1` the turn holder, then the queue, then lanes with no landing); rename with `set_session_title` in the
  turn the queue changes.
- **One build at a time**; wholly independent builds may run at once, each in its own worktree. Fable plans each lane once
  and reviews each version's whole diff only where it touches money, payment data, the Worker's routes or the Desk master,
  security and Ambient page designs (his word of 01 Dec 2026); a fresh Opus reviews each part, at max only on a money, data,
  security, audit or legal one (his yes of 09 Dec 2026).
- **Re-merge only on overlap**: before merging, compare `git diff --name-only` of base..origin/master with
  base..head; no shared file and no version bump merges as built (`--match-head-commit`), a shared file or a bump re-merges once,
  when the moderator calls it. Phone folds touch only `ledger/*`, `master/*`, `public/desk.html` and `public/rev.json`.
- **No section run again for a clean merge**: when origin has moved since the change's sections last ran green on my tree, and
  the new commits touch no file my change touches (a Book export or a phone fold: `ledger/*`, `master/*`, `public/*`, `statements/*`) and
  bring no version bump, merge them, run `node tools/gate.mjs` on the merged tree and push; the sections are not run again, since CI runs the
  whole suite on the pushed sha. A shared file, a version bump or any doubt runs the check its kind needs.
- **Recycling a landed worktree** (his standing yes): `git status --porcelain` empty and either an empty
  `git diff --stat <branch> origin/master` or `git cherry origin/master <branch>` with no `+` line; unlink the `node_modules`
  junction with `[System.IO.Directory]::Delete(path, $false)`, recycle, `git worktree prune`, `git branch -D`, delete the remote
  branch. Anything with a diff goes to him.
- **CI stays not required** (he declined it; do not re-propose): the fold pushes straight to master. GitHub
  auto-merge cannot work here, so the session merges the pull request itself once its checks are green on the final commit; this repository allows squash, merge commits and rebase (read 27 Dec 2026).
- **Merge when no run of `cloud-commit.yml` is running or waiting, and watch the landing's own run to its end.** The chain's lock keeps one
  waiting run, the newest. An approval on the Desk starts one, which takes the place of a landing's run still waiting and deploys nothing that was
  not folded, so the version would stay unshipped until the next push or the day's export. Such a landing is dispatched by hand with nothing ticked.
- **After handing him a command, read his Terminal panel** with `read_terminal` and `wait_for_output_ms` in the same turn, and
  act on what it shows; polling origin or runs instead does not count.
- **A waiting session card is resent as is**: dismiss and re-propose it, same brief, as the last call of
  each turn, from the `card-<name>.json` saved beside the work when first proposed; stop once he starts or declines it.
- **Board updates ask nothing**: "update the board" means the one Salt board, the `moderator-board` skill's page kept in
  `System\Code\Artifacts\carrying-salt-lanes-board`. First read his saved answers: `db_list` of collection `answers` at `limit` 1000,
  its answer saved whole with the Write tool to `answers.read.txt` there, then `board.py "<folder>" --answers "<folder>\answers.read.txt"`;
  act on each verdict as the skill's SKILL.md says (a `DIFFERS` waits for a fresh `db_get` saved whole and `--confirm`, a `MISSING`
  refuses the read), never write to that store, and treat no saved answer as his yes for an ask-first action. Run `salt_facts.py`
  there (under a minute), edit `board.json` a line or two
  (a date that has passed, an ask he answered and a line that is settled come out), run the skill's `board.py` on the folder, clear
  its WARN lines, publish `board.artifact.html` from a scratchpad copy to the address `board.json` names as `artifact` (a stale
  refusal: publish again; never `mode: "replace"`, and `list_files` shows `ask.js` after), then `wrap_up` as a recap only, no ask, no buttons. A decision or to-do of his goes on the board as an ask (the skill's shape); any other finding that needs him is one plain line. The
  Book DO board and the lanes board's old address are retired: each says where the board went, and neither is updated.
- **Design fixes are tested on every surface and width**: Desk, Admin, Counter and QR where it shares
  the design, at 390 (touch), 1180, 1440 and 1920 in Chromium; measure the property on each and report the matrix.
- **A display-only push greps `test/`** for every class, id and phrase the change removes, renames or reuses, and runs each
  section that names one.
- **The closing table's exit says whether it reached origin**: `node tools/standing.mjs` exits 1 when a queue read failed, and also when the
  fetch failed or origin could not be read (the Tree line then says "as last fetched" or "origin not read"). A session closing with no network
  runs it with `--offline`, which reads neither and exits 0.
- **Its head says what moment its figures are good to.** They are the live Book's: git's copy with everything booked since replayed on it. Where the
  head says NOT CURRENT the figures are the night's, the tool exits 1, and nobody is told them as today's. After midnight MYT, `git pull` first.
- **PRs are named by number and title**: "#N (its title)", the title read with `gh pr view N --json title`. **A version
  update is told by what it changed**: the changelog entry's `n` as a short list in the closing message, with what is not
  yet live.

## 8. How a fold is sized

- **One version, many commits.** A piece of work ships as one version, one
  commit per part; a commit that cannot be described in one sentence is two.
- **Sweep the class before shipping a fix.** Grep the pattern across the whole file first.
- **A round points at the newest code.** Attack the fix; older code is regression only.
- **An instrument is proved red before its green is trusted**, each mutation on its own. Reading
  source text, or checking inputs computed by the code under test, does not count; a vacuous check
  and a true one are identical in a green run. Before writing an assertion or measuring the desk,
  read `docs/WORKING.md`.
- **Run independent steps in parallel**: sections in the background; master mutations at once on
  `SALT_MASTER` copies; tool-file mutations one at a time.
- Trap: a code line that a mutation needle names breaks "every mutation needle still finds"; grep `test/*.mutations.json`
  for a changed code line, not only the words.
- Trap, cause unverified: `tools/section.mjs "<title>" --mutations <file in the scratchpad>` can run its UNMUTATED pass
  against what reads as the mutated master and refuse. Keep a section's mutations file under `test/`, or prove by hand with
  `--master <mutated copy>` against a passing `--master <plain copy>`.
