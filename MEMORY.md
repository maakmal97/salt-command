# Salt Command: operational memory

The project is private: a live simulation run by beta testers (his word of 26 Dec 2026). The repository is public on GitHub since
29 Dec 2026, for free Actions minutes (private from 27 Dec 2026 until then). Standing facts only: Workers, endpoints, migrations, switches and known
reds. What a version did is in `master/changelog.json`, how a thing works is in `docs/`, and the rules are in `CLAUDE.md`. **A live switch is read from
Cloudflare before it is acted on**: a value written here is the last one recorded.
Never store a real name, password, token, key or local user path in this file.

## Workers

| Surface | Config | Address | Lock |
|---|---|---|---|
| The Desk, `/desk` | `wrangler.jsonc` | `https://rhecyfkwwn3j.qyts8mh72kyg.workers.dev` | Cloudflare Access, then the Worker's own check (`REQUIRE_ACCESS` `"1"`) |
| Salt Counter | `wrangler.stmt.jsonc` | the Worker that file names; never in the public desk | an account's own sign-in, or its one-time link |
| Salt Admin, `/all` | `wrangler.stmt.jsonc` | the same Worker | the same Access application, the owner's exact email |
| Staff, `/staff` | `wrangler.stmt.jsonc` | the same Worker | a staff key alone |

- D1 is `salt_ledger`, the Desk's binding `SALT_LEDGER`. A second, `salt_tally` (binding `TALLY` in both Workers, since 27 Dec 2026), counts what is opened and
  tapped and nothing else; no page shows it. To read what is used: `SELECT app,place,name,SUM(n) FROM tally GROUP BY 1,2,3 ORDER BY 1,4 DESC` over Cloudflare's API. The Book is the Durable Object class `Book`, binding `BOOK`. The Counter's are
  `OrderBook` (`ORDERBOOK`, tag `v1`) and, since 27 Dec 2026, `SignIns` (`SIGNINS`, tag `v2`: what is spent once and each wrong try, `docs/STATEMENTS.md`).
  Its way back is the branch `claude/strictly-once-way-back`, one commit to carry onto master's tip and land as a version of its own, never a revert or a
  rollback; drop the branch after 10 Jan 2027 if it was never needed.

## Access
- One owner Access application covers the Desk's host and the Counter's `/all`; its team and audience are `ACCESS_TEAM` and `ACCESS_AUD` in both wrangler
  files. A hostname policy set outside the repo stands in front too: an unauthenticated `/rev` answers 302.
- The CI service token `salt-desk-ci` reaches `CI_ROUTES` in `src/worker.js` and nothing else.
- `ADMIN_DOOR` is empty: Salt Admin opens by Access alone. It is turned on only on his yes, once he has signed in at the door once.
- The maintenance guard is in both Workers and Money QR (`qr-command`): `MAINTENANCE_UNTIL`, `YYYY-MM-DDTHH:MM:SSZ`, empty is off. His own switch on Salt Admin holds
  the Counter alone, Counter KV `maint`; the later of the two holds.

## Fold and publish dispatch
- The workflow is `.github/workflows/cloud-commit.yml`. The Worker starts it on each approval as the GitHub App `salt-desk-dispatch-mk` (App ID 5222854,
  Actions read and write), which must be installed on this repository; `STAGE_REPO` in `src/worker.js` names it. Its key is the Worker secret
  `GH_APP_KEY`, PKCS#8 (GitHub's own download is PKCS#1). `SALT_GITHUB_TOKEN` is read only while that is unset. Proof of health: Worker log
  `stage dispatch: 204`. While it fails, every fold waits for GitHub's own schedule, four a day.
- The Desk's minute cron sends a `stage_only` run when KV `publish:wanted` is marked, five minutes apart at most, and once each Kuala Lumpur day between
  00:05 and 03:00 MYT.
- Counter KV `publish-level` holds the digests of the last good publish, and a run whose inputs match stands down. A hand repair of the Counter's store
  deletes it first: `npx wrangler kv key delete --remote --binding STMT publish-level -c wrangler.stmt.jsonc`.
- Repository secrets, by name only: `CLOUDFLARE_API_TOKEN`, `CF_ACCESS_CLIENT_ID`, `CF_ACCESS_CLIENT_SECRET`, `SALT_BOOK_KEY`, `SALT_PUSH_KEY`, `STMT_KEY`,
  `STMT_MASTER`, `ANTHROPIC_API_KEY`.
- `Salt fold (manual backup)` is `trig_01UrnjQMWA3f6GXN5R6Dzi4S`, disabled: the old fold, fired by hand only if the Fold step fails.

## Migrations
- **To apply one**: that file alone, to the live D1, BEFORE the deploy that needs it (`npx wrangler d1 execute salt_ledger --remote
  --file=migrations/<file>`), then read the schema and any flag back. Never re-run an older one: a rebuild copies through its narrower CHECK and drops the
  rows it refuses. A rebuild drops the table's indexes, so it makes them all again.
- A new table joins `BACKUP_TABLES` only once it is live: the nightly dump fails on a table the live D1 lacks.
- Applied: `0001` to `0027`, the newest file.

| File | What it did |
|---|---|
| `0001_ledger` | The shape of the book in D1 |
| `0002_draft`, `0003_refused` | The approval step between a queued entry and a row; the entries the drafter will not draft |
| `0004_amend`, `0005_bookkeeping`, `0007_loan`, `0008_rename`, `0009_place`, `0010_tier` | `draft` rebuilt to name each new kind of entry |
| `0006_clock` | The clock on every approval (`live_at`) |
| `0011_preapproval`, `0017_preapproval_amend` | His yes given before its row exists. `0017` is the newest rebuild of `preapproval`: its CHECK names `amend`; two indexes |
| `0012_draft_reads` | Two indexes, so the reads that run every minute do not read the whole of `draft` |
| `0013_maker_requests`, `0014_input_admission` | Salt Admin's requests, and what admits an entry |
| `0015_vault_pair`, `0016_vault_write_gate` | Names and places in D1 as ciphertext, and the gate on writing them |
| `0018_book_read` to `0023_book_source` | The Book's six switches, below |
| `0024_draft_edit` | The newest rebuild of `draft`: its CHECK names `edit`; four indexes, `draft_status`, `draft_amends`, `draft_committed`, `draft_status_committed` |
| `0025_sale_recovery`, `0026_own_yes` | Two more switches, below |
| `0027_stmt_road` | Which road a customer's statement takes, below |

## Known red in the suite
- None.
- Off the laptop some checks stand down and say so: the name scan with no `salt_bio.json`, and the pay store's leak scan.
- Not the suite but the chain: "Export the Book to the checkout for the publish" can fail with Access `401 not authenticated` in the minutes after a Desk
  deploy while `GET /rev` passes. Nothing moves on a refused call: `gh run rerun <id> --failed`.

## The Book and its switches
- The Book is the source of the ledger. Git's `ledger/book.json` is its daily export, D1's mirror stands still, and `drafts.mjs --approve`, `update.mjs` and
  `d1.mjs --seed` refuse (`tools/source-flag.mjs`, failing closed).
- Git's copy is a day old by midnight, so nothing reads it for today's figures: `tools/standing.mjs` replays on it what the Book has booked since (`drafts.mjs --open`), gives the moment, and says
  NOT CURRENT and exits 1 where it cannot.
- A Desk holding the write key keeps the last live book on its device (IndexedDB `salt-book`) and opens on it: `docs/DESK.md`, "The first look, and the book the device keeps".
- A load of the Book is an import only (`?import=1`, the `book-hand-edit` skill, lost with the computer: the tracked steps are
  `docs/DESK.md`, "A load is an import"). `SALT_BOOK_KEY` is one value on the Worker and in GitHub, with no laptop
  copy: an import from the laptop sets a fresh one in both.

| Switch | Where | Last recorded | Who moves it |
|---|---|---|---|
| `book_source`, `book_read` | D1, one row | `book` | **Never by hand**: back only together, by `tools/flip.mjs --back`, on his typed words |
| `book_tap`, `book_roster` | D1, one row | `on` | the same; with `book_tap` off nothing books at all |
| `book_page`, `book_outbox` | D1, one row | `on` | off with no deploy: `UPDATE <table> SET mode='off' WHERE one=1` |
| `sale_recovery` | D1, one row | shipped off | his to turn on: Salt Admin's sale with no order |
| `own_yes_mode` | D1, one row | shipped off | his to turn on: his own entries approved by their Send |
| `stmt_road` | D1, one row | `cloud`, everyone, since 27 Dec 2026, 09:00 UTC, his yes | `tools/stmt-road.mjs`: `--shadow` serves nobody, `--go` waits for 7 moves of the Book compared with no difference, `--back` is at once, and a failed comparison goes back by itself |
| `ORDER_HOME` | both wrangler files, the same word | `shadow` | `book` only on his typed go. Now the Counter's own store serves the orders and the Desk copies it nightly |

## The Rust engine
- **The Rust answers alone since v1760 (29 Dec 2026)**: in the Desk's Worker, in the tools, the folds and the suite, and on the Desk's page. Fourteen modules of `engine/`,
  all that prices and books, are in it (`engine-rs/`), written from the JavaScript by `tools/rustgen.mjs`; `measure.mjs`, the measures drawn from their answers, stays
  JavaScript. The JavaScript is still the source a rule is changed in, and answers for the few things that cannot be handed over. How it is made, crossed and proved:
  `docs/engine-port/engine-rs.md`.
- **After any edit to `engine/*.mjs`**: `node tools/rustgen.mjs --sync`, `node tools/wasm.mjs --build`, `node tools/engine.mjs --sync`, `npm run build`. The gate
  refuses a step left out.
- **The way back**: `SALT_ENGINE` at `js` in `wrangler.jsonc`, `node tools/engine.mjs --sync` (which puts the page's JavaScript back and takes its word out of
  `public/_headers`), a build and the next version. Node reads that same word, so the suite and the folds go back with it.
- His words: "No need for 7 days. 7 orders is enough" (27 Dec 2026); and on 28 Dec 2026, asked whether the Rust engine is switched on for the live Desk and order bookings,
  the Desk's security setting with it, once seven real orders match with no difference: "Yes." Seven real orders were booked at `both` with no difference (28 Dec 2026, 09:37
  to 28 Dec 2026, 23:59), then all three groups went over in one version.
- **R9's first half is v1761 (29 Dec 2026)**: the engine in the form that stays, its memory cleared as it works in the Workers' build too. Both binaries moved there. A change
  of the engine's after it moves them again, and the second half's work is then to be taken over that change first.
- **Left: R9's second half**, the JavaScript's own bodies taken out. It waits for the plan's fourteen quiet days, to 12 Jan 2027, which his words did not name. Quiet means no line
  of the engine's in the Desk Worker's log that says `differs` or `answered by the JavaScript`, and no page that says it cannot run: no log shows that one, so he is
  asked. The log keeps seven days, so it is read once a week and each reading written on R9's pull request. Each booking has its own line there: `engine wasm: entry <id>`.
- Until R9 a booking and the Book's view are worked out by both engines, whole, and compared before one goes on the record (`twice`, `engine/wasm.mjs`).

## S0b backup
- R2 `salt-d1-backup`: each night the D1 tables and the Book, each hour the Counter's orders, all sealed to `BACKUP_PUBLIC_JWK`. The key,
  `salt_backupkey.json`, is in the data home and opens with his passphrase; without it no copy opens. Mechanism, drill and check on the phone:
  `docs/BACKUP.md`.

## Counter maker
- `/all/maker/*` is Salt Admin's road, for a verified Access identity with the owner's exact email. The Desk answers it at `/_internal/maker/*` through the
  binding `DESK_MAKER`, with `COUNTER_MAKER_KEY`; names and places come back as ciphertext only.
- Names and places are the D1 vault pair (`VAULT_STORE` `pair`). The old KV copies are recovery material, never a rollback. The write gate is `0016`'s.

## Partner
- A take the book refuses is his to agree at the terms they took (`takeStuck` in `src/orders.js`, 26 Dec 2026); the known limit that left it to Decline is closed.

## The data home
- **On the laptop, which was lost on 17 Dec 2026.** Until he has a computer again nothing here can be read, and a tool marked laptop only cannot run.
- `%USERPROFILE%\Claude\System\Code\Vault\salt`, `DATA_DIR` in `tools/book.mjs` (`SALT_DATA` overrides): the directory, the places, the vault pair, the slip
  and backup keys, the queue files and the flip's way back. On the laptop a missing `salt_bio.json` refuses the gate's name check.

## The one Salt board
- The `moderator-board` skill's page, `System\Code\Artifacts\carrying-salt-lanes-board`: `docs/WORKING.md` 7, "Board updates ask nothing".
- **`.claude/skills` holds `update-names-id` alone.** `book-hand-edit`, `moderator-board`, `landing-kit` and `counter-render`, named in notes and tool
  headers, were lost with the computer on 17 Dec 2026. The Book's steps are tracked (`docs/DESK.md`, "A load is an import"); the board's are not, since
  its folder and scripts went too: asked to update it, say so.

## Endpoints

The Desk, keyed by `X-Salt-Key` unless it says otherwise:

| Road | What it is |
|---|---|
| `GET /desk`, `GET /rev` | The built Desk; the live build's id, which the phone polls |
| `POST /push/send`, `POST /book/load\|compact\|derived\|notes\|pitr`, `GET /book/window\|readcheck\|ledger\|roster` | With `/rev`, what CI's token passes Access for: the pushes under `SALT_PUSH_KEY`, the Book under `SALT_BOOK_KEY` |
| `GET /drafts?status=`, `POST /drafts/<id>/approve\|reject\|committed`, `POST /draft-now?dry=1` | The approvals |
| `GET /orders`, `POST /orders/<id>/preview` | The orders; the row an Accept would make, stored nowhere |
| `POST /orders/<id>/accept\|handed\|cash\|received\|notfound\|again\|offer\|withdraw` | One tap a stage |
| `POST /claims/<id>/preview\|received\|notfound` | A payment against the account |
| `GET /threads`, `POST /threads/<username>`, `GET /slips/<username>/<id>` | The conversations; a slip, as ciphertext |
| `GET\|POST /vault`, `GET\|POST /vault/addr`, `GET /vault/key`, `POST /geo/expand` | Names, places and the slip key, sealed (only `seed-vault.mjs --slip-key` writes the key); a map link read |
| `GET\|POST /hush`, `GET /expected`, `GET /targets` | The tips he snoozed or dismissed; the restock day (set on Salt Admin alone); the targets |
| `GET\|POST /look` | The theme chosen for the Desk, `{mood, mode}` in, KV `look` (`engine/look.mjs` `road`) |
| `POST /tally` | What was opened and tapped on the Desk, counted, behind Access with no key: D1 `salt_tally` (`engine/tally.mjs`) |
| `GET /stmt/rev` | The Counter alone, by `STMT_DESK_KEY` (`stmt/wire.js`); naming an account it answers with that account's sealed statement, when the road says so |
| `GET /book/statements?at=` | Every account's statement sealed as the Desk builds it, for the comparison after each publish, under `SALT_BOOK_KEY` |

The statements Worker:

| Who | Roads |
|---|---|
| Salt Admin, under `/all/maker/` | `orders/<id>/hold\|offer\|withdraw`, `inputs/*`, `turned`, `week`, `expected`, `staff`, `pools`, `pools/<id>/close`, `backups`, `backup/<kind>/<date>`, `maintenance`, `geo/open`, `geo/search` (Photon, then Geoapify by the Counter's secret `GEOAPIFY_KEY`) |
| A customer's session, and Salt Admin | `GET\|POST /account/look` and `/all/look`, the theme each person chose: Counter KV `look:<username>` and `look-admin:<username>` (no username while the admin door is off) |
| A customer's session, and Salt Admin | `POST /tally` and `/all/tally`, what was opened and tapped, counted: D1 `salt_tally`, nobody named |
| A customer's session | `POST /orders/<id>/amend`, `POST /place/search`, `GET /pools`, `POST /pools/<id>/join` |
| A staff key alone (`stmt/staff.js`) | `GET /staff`, `GET /staff/data`, `POST /staff/order/<id>/handed\|cash\|handpaid`, `POST /staff/chat/<code>`, `/staff/keep`, `/staff/leave` |

## Retired surfaces

Gone, and not to be made again.

| What | Now |
|---|---|
| The phone app `public/index.html`, `public/data.json` and the claude.ai mirror | `/desk` is the one surface |
| The laptop's Names page (`serve_desk.py`, `Open Salt Command.bat`) and the Names panel's laptop branch | A name is filed on the phone and reaches the laptop by `node tools/pull-vault.mjs` |
| `salt_sync.ps1` | Rule 8's deployers |
| The Worker's `/bio` and `/bye` | Unknown roads, refused, storing nothing |
| Night, Tide, the clock's picker and the four times of day | The theme each person chooses, light and dark following the device until then (rule 6) |
