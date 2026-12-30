# Salt Command: engineering guide

Salt Command is **private: a live simulation run by beta testers** (his word of 26 Dec 2026) of an embeddable ordering, pricing and ledger system on
Cloudflare: the Desk (`/desk`), Salt Counter and Salt Admin. The names, places, products, purchases, orders and figures are the simulation's own, but the
testers are real people using live Workers, a live Book and live accounts: **every record, boundary and check is held to production standard**, their
sign-ins, chats and orders are private, and no write is harmless.

- **Docs.** `docs/DESK.md` (the Desk, pricing, the chain), `docs/STATEMENTS.md` (Counter and Admin), `docs/PRODUCTS.md`, `docs/DESIGN.md` (Ambient),
  `docs/WORKING.md` (landing, the suite, sessions, instruments that lie), `docs/BACKUP.md`, `docs/CLOUD_FOLD.md`, and `docs/TRAPS.md`: grep it before a
  tool's first use here. The dated record is `master/changelog.json`, never here.
- **Current facts.** Before the first action read `MEMORY.md` down to `## Known red in the suite`, list its headings (`grep -n '^## ' MEMORY.md`), read
  each section the task touches, and grep it for any name, id or version the task mentions.
- **There is no laptop** (lost 17 Dec 2026): he works from his phone. Never hand him a command or a script; do it here, or give steps that work in a phone's
  browser. Where a rule or a doc says "the laptop", nothing runs there until he has a computer again.
- **Voice.** British English, terse, no flourish, no em or en dash, and never the word the suite bans (write "costly" or the figure), in files, code and
  copy. A claim is labelled verified, estimate, assumption or unverified. His word in the session leads, then the nearest file, then the newer rule.
- **THE HARD RULE NUMBERS ARE LOAD BEARING.** Rules 1 to 8 are cited by number from code, the suite and the `update-names-id` skill. Reorganise within a
  rule; grep `rule [0-9]` before touching the list.

## Hard rules

1. **One master, and generated blocks.**
   - The master is `master/salt_command.html`. **Never hand-edit `public/desk.html`**, a committed build output.
   - Four blocks in the master are GENERATED, and CI fails if one differs from its source. Edit the source, sync, then `npm run build`:

     | Block | Source | Sync |
     |---|---|---|
     | `ENGINE` | `engine-rs/` and `engine/rules.mjs`, compiled first by `node tools/wasm.mjs --build`; `engine/names.mjs`, `qr.mjs` and the rest of the page's own modules | `node tools/engine.mjs --sync` |
     | `BOOK` | `ledger/book.json` | `node tools/booksync.mjs --sync` |
     | `GEO` | `geo/*.json` | `node tools/geosync.mjs --sync` |
     | `DESIGN` | `design/ambient/`, then `design/desk/*.css`, `base` first | `node tools/designsync.mjs --sync` |

   - **`evolution` holds ONE entry, the current version, and a bump replaces it.** `tools/changelog.mjs` copies `evolution[0]` to `master/changelog.json`
     first, and the gate refuses a master whose version the changelog lacks.
   - **A fold edits `ledger/book.json`, never rows in the master**: write it with `writeBookFile` (one row per line), then `node tools/booksync.mjs --sync`
     and `node tools/ledger.mjs`, in that order (the extract reads the master).
   - **One pricing engine.** It is `engine-rs/`, compiled, the same for the Worker, the tools, the folds and the page, and nothing else prices or books
     anything: two engines drift. A rule is changed in `engine-rs/src/port`, a pricing table in `engine/rules.mjs` (`docs/engine-port/engine-rs.md`). A view
     never changes a pricing rule; report it.

2. **Plaintext names never reach the cloud or the repo; the encrypted vault may.**
   - `/bio` is refused and stores nothing. `/vault` syncs only the AES-GCM envelope `{v,salt,iv,ct}`.
   - `salt_bio.json`, `salt_addr.json`, the vault pair, the slip and backup keys and the queue files stay on the laptop, in the data home (`DATA_DIR` in
     `tools/book.mjs`), and `statements/_secrets.json` stays there too, gitignored: lose its key and every account is re-issued.
   - The suite searches the public desk, comments and version notes included, for every directory name and place, and every tracked file for a local path:
     illustrate with codes and invented words.

3. **The project is private, and nothing real is committed** (his word of 26 Dec 2026). The repository itself is public on GitHub since 29 Dec 2026, for
   free Actions minutes (his word that day), its run logs and pull requests with it: read its setting (`gh api repos/maakmal97/salt-command --jq
   .visibility`) before relying on it. Either way no real name, key or password, and nothing that points to a tester, is ever committed, in any form,
   hashed included.

4. **No third-party loads at runtime.** Inline CSS and JS, no CDN; the build fails on an external `src`, `url(` or `@import`. CSP is self-only. No surface
   carries a font: Ambient draws in each device's own face.

5. **Copy, units and price.**
   - **Amounts are bare: no symbol, code or currency word.** The goods are in units, and new identifiers say `Units`, never kg.
   - The goods are **inventory** in copy; **Stock** is the rail's destination, `Stock cover` and the `Stock count:` line. Noun-phrase headings, the number
     first.
   - Dated records (the Journal, sealed issues) are never corrected in place. The price mechanics: `docs/DESK.md`, "Pricing" and "Copy and price".

6. **The look is Ambient, applied as a layer.** In full: `docs/DESIGN.md`, "Hard rule 6 in full".
   - Every surface draws only Ambient's parts. **Each person chooses the theme** (his word of 27 Dec 2026): Lagoon, Flare, Dusk or Slate, and Light, Dark or
     System, asked once on the Counter, Salt Admin and the Desk, kept, and changed under Account, Settings or the Desk's Theme. It stands on `<html>` alone
     (`data-mood`, `data-theme`), so no shell or sheet names a mood but the pages at rest, which stay Slate; the market's heat is said, never painted.
     `engine/look.mjs` is the one copy; with none chosen the Desk is Slate, the rest Lagoon, following the device.
   - `design/site.css` (Salt Admin and the Counter) and `design/desk/*.css` (the Desk) carry tokens and layout, never a colour literal; `tools/designsync.mjs
     --check` refuses one. The one place the Desk names colours is the printed price board's own style in the master.
   - **THE PARTS ARE USED, NOT RESTATED.** A part Ambient lacks is added in `ambient-ds`, then pulled: `node tools/ambientsync.mjs --pull`, then
     `stmt-style.mjs`, `ordersync.mjs` and `designsync.mjs`, each `--sync`. **A design change he gives goes to Ambient, unasked**, then reaches every Salt
     surface and Money QR (`qr-command`) in the same piece of work.
   - Charts and the map read Ambient's tokens (`tcol`); a book's hue is Ambient's kind, by its family's place in `PROD_ORDER`, 1 to 6.
   - Text holds 4.5:1. **A tap target is 44px in both dimensions** (`--amb-tap`), settled by a hit test.
   - Night, Tide, the `salt-look` store, their choice sheet and the four times of day are retired and stay so: the suite fails if any returns.

7. **Git: never from a mounted sandbox**: it leaves `.git/*.lock` and `tmp_obj_*` behind and silently blocks every later commit. A native session may run
   git. After committing, verify `git rev-list --count origin/master..HEAD` and that no lock file remains (`node tools/update.mjs` does both). To clean up:
   `Get-ChildItem .git -Recurse -Include *.lock,tmp_obj_* -Force | Remove-Item -Force`.

8. **Two deployers, and only the Actions job does the whole job.** In full: `docs/DESK.md`, "The deployers in full".
   - **`cloud-commit.yml`** gates, deploys the Desk, proves the phone serves the build, marks the folded rows committed, re-seeds the D1 mirror, publishes
     the statements and deploys the Counter. It runs only on a push touching `public/rev.json` or the statements paths, on a dispatch, or on its
     own schedule, four a day. The deploy never waits for the suite, and the statements publish stands down when none of its inputs has moved
     (`levelCheck`).
   - **Every desk deploy deploys the Counter.** A change to the master, `src/*.js`, a `stmt/` file the order book imports, `engine/*.mjs`,
     `engine-rs/pkg/salt_engine.wasm` or `stmt/place.js` moves `rev.json`'s id, so it carries the rebuilt `public/`, or the gate refuses it.
   - **Cloudflare Workers Builds is disconnected** (his word of 27 Dec 2026) and stays so. A push that moves neither `rev.json`'s id nor a statements path
     (`wrangler.jsonc` or `public/_headers` alone) deploys nothing, and a dispatch alone does not ship it: it rides the next version.
   - **`tools/update.mjs`** is the laptop half and publishes no statements. Never point anything at `salt_sync.ps1`: a third deployer.
   - **A change to `cloud-commit.yml` never tests itself**: dispatch a run by hand and read the step list, since a skipped step is green too. After any push
     read the run's annotation: a billing refusal looks like an ordinary red run.

## The chain: tap to deploy

Step by step, with what the Desk shows, names, and the two Access locks: `docs/DESK.md`, the sections headed "Moved from CLAUDE.md". Endpoints and switches:
`MEMORY.md`.

- **Every task starts level with GitHub.** `git fetch` and fast-forward to `origin/master`; wait out any Actions run in progress or queued (`gh run list`)
  and any approved row not yet folded (`node tools/drafts.mjs --approved`); fetch again. Look for another session on this checkout, the GitHub Copilot app
  included, and work in a worktree (`docs/WORKING.md` 6). Uncommitted files may be his or a peer's: ask, never sweep them; stage explicit paths, never
  `git add -A`.
- **A version asks about the queue first**: `node tools/drain.mjs --status`, `node tools/drafts.mjs --list` and `--approved`, and a staged `_to_fold.json`.
  Ask him one line per pending item; never approve for him. **Take the number last**: the work finished and its sections green, then fetch, bump off origin's
  tip, changelog, build, gate and push within a minute, because a phone approval folds as the next version.
- **One quiet version at the bottom right of every screen** (`stmt/version.js`, `tools/version.mjs`). The bump's notes say `kind`: `major` for a new look or
  a new way of working, `minor` for something new he can use, `fix` for a repair, and `tools/bump.mjs` raises it. A phone fold never moves it. The build's
  own number stays in the changelog and `rev.json`, and no screen shows it.
- **"Update" means `node tools/update.mjs`, the whole chain, with no step left for him** (`docs/DESK.md`, "Sync and proof"). It never folds, cannot finish
  from a worktree, and **refuses at once while D1 `book_source` reads `book`**: commit by explicit path, run the check the change's kind needs, and push;
  rule 8's deployers ship it.
- **Every tap that books money checks what its row can still take** (`rowRoom` in `src/orders.js`), **and the fold's `payFault` is the last check**. A new
  road for money reads both: `docs/STATEMENTS.md`. Nothing writes to `entry`.
- **The `draft` table's CHECK lists every collection by name.** A collection the drafter newly returns needs a migration rebuilding the table, applied to the
  live D1 BEFORE the deploy and as that file alone; how, and the indexes a rebuild drops: `MEMORY.md`, Migrations. The drafter reads its queue's ids by
  primary key, never the whole table.

## Statements site

`stmt/worker.js` and `stmt/page.js`: a second Worker with its own address, KV store and order book, config `wrangler.stmt.jsonc`, every command taking `-c`.
Mechanism: `docs/STATEMENTS.md`.

- Nothing under `stmt/` imports from `src/`, `tools/` or a node builtin; the suite checks.
- `stmt/page.js` `CLIENT_JS`, `stmt/owner.js` and the send sheet in `tools/stmt-send.mjs` ship inside template literals: no lone backslash
  (a pair, or a `\u` escape of four hex digits, is allowed: `test/template-escapes.mjs`), use `[+]` and `[/]`, and no backtick, even in a comment.
- **A change to `stmt/orderbook.js` or any file it imports reaches `src/ob/`**: `node tools/ordersync.mjs --sync`, then `npm run build`.
- **A change to the statements Worker covers Salt Counter and Salt Admin together**: every batch maps each item onto `stmt/owner.js` too, or says why it has
  none.
- **The site address is never in the public desk.** No address, no QR drawn.
- **No brand on the customer's page, and no product word either.** Nothing under `stmt/` names Salt Command. A product is a mark (`PSYM`),
  with no letter or figure, named by its shape alone (`PSHAPE`: Cube, Droplet), drawn beside it since his yes of 27 Dec 2026, never by its own word. **The one name on the site is the app's, `Salt Counter`.**
  **A customer never sees a level**, named or marked, and no name is used because none exists there (rule 2).

## Files that carry a rule

The ones a session breaks most easily. Every one: `docs/DESK.md`, "Files that carry a rule".

| Path | Rule |
|---|---|
| `engine/qr.mjs` to `stmt/qr.js` | The ONE QR encoder; the copy is GENERATED by `tools/qrsync.mjs --sync`. `qrRectSvg` draws RECTANGLES: a stroked symbol does not scan |
| `engine/device.mjs` to `stmt/device.js` | The ONE reading of a device and browser; the copy is GENERATED by `tools/devicesite.mjs --sync` |
| `engine/look.mjs` to `stmt/look.js` | The ONE theme choice, its sheet, its ask and its two copies; the copy is GENERATED by `tools/looksite.mjs --sync`. No backtick, no backslash |
| `engine/links.mjs` to `stmt/links.js` | The ONE reading of a link: said short, whole behind, never cut, nothing fetched; the copy is GENERATED by `tools/linksite.mjs --sync`. No backtick, no backslash |
| `engine/tally.mjs` to `stmt/tally.js` | The ONE count of what is opened and tapped, with nobody in it: a control is named off the code, never by a value or a word on screen; the copy is GENERATED by `tools/tallysite.mjs --sync`. No backtick, no backslash |
| `engine/backup-open.mjs` to `stmt/backup-open.js` | The ONE seal and opener of a sealed copy; the copy is GENERATED by `tools/backupsite.mjs --sync`. No backtick, no backslash |
| `src/statement.js`, `engine/stmt-seal.mjs` | The ONE set of rules, and the ONE seal, of a customer's live statement, for the publish and the Desk alike; `stmt/stmt-seal.js` is GENERATED by `tools/sealsite.mjs --sync` |
| `stmt/orderbook.js` to `src/ob/*.js` | GENERATED by `tools/ordersync.mjs --sync`, after the syncs that write `stmt/` files; only `src/book.js` and `src/stmt-live.js` import them |
| `src/door.js` | `OrdersDoor`: an operation's name to `/o/<op>`, the ping and the live-site socket; never a dump, restore or hash |
| `stmt/wire.js` | The headers a secret travels in, named so Cloudflare's logs hide them; a new secret's header goes here or holds key, token or auth |
| `stmt/staff.js` | The staff page's five acts, an allowlist through `staffDesk`; never imports `handleMaker`, never widened without his word |
| `stmt/words.js` | Every word the Counter shows, English only (`WORDS = { en: EN }`); a refusal is `{error, code}` |
| `tools/d1json.mjs` | The one reader of `wrangler d1 execute --json`, failing closed |
| `test/door-differs.json` | The checks the order tests may fail through the Desk's door, exact both ways: a named check that passes again is refused |

## Working on it

```bash
npm install               # once
npm run build             # master -> public/desk.html, after any master edit
node tools/wasm.mjs --build   # after any edit to engine-rs/ or engine/rules.mjs, then engine.mjs --sync and the build
npm run dev               # build, then wrangler dev: IT BINDS THE LIVE KV
node tools/section.mjs "<title>"   # one section: WHAT A SESSION RUNS
npm test                  # the full run, in shards (tools/suite-split.mjs): GITHUB'S, never a session's
npm run test:serial       # one process, only to rule out a cross-process fault
node tools/gate.mjs       # the gate every deploy passes
node tools/standing.mjs   # the closing table (--offline skips Cloudflare and the fetch)
```

- **Close every task with the seven-line standing-state table**, printed by `node tools/standing.mjs`, never made by hand.
- Each build patch is anchored on one unique line; a moved anchor aborts.
- Never pipe the gate, the suite or `update.mjs` into `tail` or `grep` inside an `&&` chain: the exit becomes the pager's. Redirect to a file and check `$?`.
- **An instrument is proved red by mutation before its green is trusted**, each mutation on its own (`docs/WORKING.md` 2 and 3). Grep
  `test/*.mutations.json` for a changed line of code or prose: a needle that no longer matches fails the suite.
- Write the maintenance guard's time as `YYYY-MM-DDTHH:MM:SSZ`, no milliseconds.
- **Before landing, archiving, handing him a command, updating the board or writing to him, read `docs/WORKING.md` 7**; how a piece of work is sized is its
  section 8.
- **Lean on testing** (his standing word, 25 Dec 2026; in full, `docs/WORKING.md` 2, "The lean run"). A session runs only the sections that cover its change;
  GitHub's run is the one full run. Finish the code, tests, docs and review fixes, then push once and open the pull request. A red run: read every failure,
  fix them all, run those sections here, push once more. Merge when the checks are green on the final commit and watch the live deploy. **Message him only
  when it is live, something is blocked, or a decision is his.** Never skip or weaken a test to save time.
- **Which check a push needs.** Read `git diff --name-only --no-renames origin/master...HEAD` and `git status --porcelain`; the highest kind any path asks
  wins, and an unlisted path or any doubt is Full. CI runs the same kinds: the Notes sections alone on a Notes push, nothing on a push of README.md alone,
  the suite on every other. **His standing yes covers the push, the merge and the deploy**: "Yes, you may merge and
  deploy without asking when the checks are green" (27 Dec 2026). A live switch whose row in `MEMORY.md` names his typed go or his yes still waits for it.
  - **Notes** (only `CLAUDE.md`, `MEMORY.md`, `README.md`, `docs/*.md`): `node tools/section.mjs` once each for "The word he banned", "Phase 7b: the pay
    sheet asks the bank first", "The Counter fetches the code" and "The repo is public: no tracked file spells a Windows user folder". `docs/STATEMENTS.md`
    adds "The monthly issue is retired", "Every mutation needle" and "Salt Admin: every control carries a stable data-act". No gate.
  - **Display-only** (markup and CSS of what a surface shows, touching nothing that prices, books, folds, routes or holds money): grep `test/` for every
    class, id and phrase the change moves, prove each new check red (`tools/section.mjs --mutations`), pass the touched sections and the gate. Measure a
    design fix on every surface at 390 (touch), 1180, 1440 and 1920. A Notes path in the same push adds the Notes sections.
  - **Full** (everything else: `engine/`, `engine-rs/`, `src/`, `stmt/`, `master/`, `ledger/`, `statements/`, `tools/`, `test/`, `.claude/`, `.github/`,
    `wrangler*.jsonc`, `public/_headers` and `package*.json` among them): every section that covers the change, older ones that rely on the same behaviour
    included, green here, and the gate. The full run is GitHub's.
