# Plan: a statement sealed as it is read

His words, 27 Dec 2026: "Can it be as fast as instant?" and "I want the fastest and the safest." For the statement this replaces Versions B to D of
`docs/plan-counter-instant.html` (05 Dec 2026). That plan's Versions E to G are not touched. Fable reviewed this plan before it was built, and its
findings are in it; it then reviewed the build, and those are at the end.

## Where it stood

- An approval books on the Desk's Book at once. The customer's statement waited for a GitHub run (`cloud-commit.yml`), which rebuilds and seals every
  account. The stamp is the build id and the Book's revision, one for all, so every account read "updating" until the run ended.
- **Part 1, the run itself**, live 27 Dec 2026: its two reads of the master fell from about 270 s to 11 s, and the whole run from 5 min 20 s to
  1 min 10 s, asked to published (`docs/STATEMENTS.md`, "A read of the master holds the page's own memo").
- **Part 2, this plan**: the statement stops waiting for a run at all.

## The idea

The Desk builds and seals ONE account's statement when that account is read, from the Book as it stands at that moment. Nothing is stored, so nothing
can be out of date: no rounds, no due marks, no new Durable Object class, no signature, no message that can be lost.

    phone -> Counter (session) -> Desk /stmt/rev, naming the account, over the service binding and STMT_DESK_KEY
    Desk: the Book's view and its revision in one read -> the one account's document -> sealed to that account's public key -> back
    phone: its content key opens the account's private key, which opens the document; the stamp inside must be the stamp outside

**The copy first, while it is level** (27 Dec 2026, from the trial). The first real open in shadow took 1.8 s, nearly all of it waiting on stores: the
Book's view is read whole. An open that waited for that every time would be slower than today's for a statement that has not changed. So the Counter says
what it holds, `X-Stmt-Have`: the stamp and the Kuala Lumpur day of the publish's copy. While that is level the Desk, asking the Book its revision
alone, answers the stamp and the day and builds nothing, and the copy is served as it always was. It builds only when something has moved since: the
minute or so until the publish lands, and after midnight until the night's. An account with no statement yet is always asked in full: its record keeps
no day, and a row dated tomorrow makes it one at midnight.

The old plan kept sealed copies in a new object, `Sealed`, and all the rest of it existed to keep those copies level.

## What each piece does

| Piece | Where | What |
|---|---|---|
| One set of rules | `src/statement.js` | `stmtRows` to `liveStatement`, word for word out of `tools/make_statements.mjs`, a function of (book, rules, drawing). The tool and the Desk's Worker call the one file |
| The marks | `stmt/marks.js`, copied to `src/ob/` | The marks as markup, out of `stmt/page.js`, which hands them on |
| The key pair | `sealPair` in `tools/stmt-crypto.mjs` | Worked out from the account's content key under a label of its own, the same every run. The private half goes in the record sealed under the content key (`seal`); the public half in the Desk's KV `stmt-seal`. Nobody is re-issued, and `STMT_KEY` never reaches Cloudflare (his answer of 19 Nov 2026) |
| The seal | `engine/stmt-seal.mjs`, carried to the page as `stmt/stmt-seal.js` | An ephemeral P-256 pair, ECDH, HKDF-SHA-256, AES-GCM-256, label `salt-statement v1`, the stamp and the day bound in |
| The Desk | `src/stmt-live.js`, `handleStmtRev` in `src/worker.js` | The question the Counter always asked, now naming the account. It answers `live`, `none`, or `refuse` and a word |
| The Counter | `liveVerdict` in `stmt/worker.js` | Asks for a page that says it can open one (`X-Stmt-Can`) and a record with its seal key. **Anything else at all is the old road, unchanged** |
| The switch | D1 `stmt_road` (`migrations/0027`), `tools/stmt-road.mjs` | `kv`, `shadow`, `cloud`, and a few usernames to keep `cloud` to while it is tried. Back is one row, no deploy, no words |
| The comparison | `tools/stmt-compare.mjs`, after the publish in `cloud-commit.yml`'s chain | After each publish, every account's statement as the Desk builds it is opened and held to the one the checkout builds for the same moment |

## What keeps it safe

- **Never a wrong "none", and never another's figures.** A rename moves the rows at the tap, and the map of accounts follows only with the publish. A code
  the roster does not hold is refused, and so is any code a registration or a rename has named since the map was made: it may be somebody else's by now.
- **Never worse than today.** A refusal, a fault, a Desk silent for 4 s, a key that is not the record's, an older page or an older Desk: each is served
  as it was. On the cloud road a copy made yesterday is not level once the day has turned.
- **The Counter believes nothing about its own copy.** Told it is level, it still holds the copy to the stamp and the day in that answer.
- **An open page neither misses a move nor re-reads for ever.** On the cloud road the poll compares `seen`, the stamp and the Kuala Lumpur day, never a moment.
- **A fault is not quiet.** A difference makes the run red, wakes him, puts every customer back on the old road by itself and starts the tally again. A
  check that cannot be made is not a pass: three in a row, or a day with none, does the same.
- **A brake**: thirty documents a minute an account in one isolate, then the old road for the rest of that minute.
- The publish goes on writing the Counter's copies after every approval, so the way back is level within one run.

## What a breach exposes

No new way to open an account. The Desk gains public keys alone; the Counter relays a document it cannot open. Someone who could write the Desk's KV could
swap a public key, but that takes the Cloudflare account, which can already deploy a hostile Counter.

## The gate

His words, 27 Dec 2026, answering a trial of seven days with a switch only on his go: "No. I don't want to wait 7 days. 7 instance is good enough".
So `tools/stmt-road.mjs` holds 7 moves of the Book in a row, each compared with no difference; the same revision compared twice is one. A difference
starts the count again, and a run on `kv` counts for nothing. At 7 a session switches it for everyone, with the Desk's own times on real opens read first, and
tells him; `--only` can keep it to a few accounts and `--early` goes sooner, on his word.
What the comparison cannot prove, the rules, was proved by the lift: every account on two books at four moments, 4,056 documents and totals, byte for byte
before and after, and 376 documents built in Cloudflare's own runtime the same as Node's.

**Switched 27 Dec 2026, 09:00 UTC**, for everyone, on his yes ("Yes, switch it on once the seventh check passes"): 7 moves, none different; the first run
on `cloud` compared 97 accounts, none different.

## What still waits for the run (about a minute after an approval)

The price list, the board, stock lights and cards (served without a stamp, so never withheld), Salt Admin's account list, a new Add ID's binding, the
drafter's own documents, git's export. Each is a later plan if he wants it.

## Known limits

- A sealed read costs one read of the Book's view (about 1.2 MB) and one document. The Desk logs its time, and `level` where none was made; in shadow it
  builds every time and says `level` where on the cloud road it would not have. Read both before the switch.
- With the Desk not answering, the statement is withheld, as before.
- A Book put back to an earlier point by Cloudflare's own restore could reach an old revision's number again with other rows, and a copy of that number and
  that day would read as level until the next publish, on either road. Run the publish straight after a restore.
- An approval that moves no order of theirs reaches an open page at its next poll: 10 s, or a minute with the socket up. One that moves an order tells the
  page at once.
- An entry the tap cannot book is the fold's, and one that is stuck is left out of the view: both reach the statement as they always did.
- The price list carries the customer's credit and stays on the run, so a refund can show on the statement a minute before the credit does.
- What 7 moves may not include: a rename, a new account, a Kuala Lumpur midnight. Each has a check of its own in `test/stmt-on-read.mjs`.
- The chain reads the roster's entries and then the book, a second or two apart, on both roads: a rename and a registration of the freed code both landing
  between the two would build one account's copy from the other's code. Not this plan's, and not seen; the fix is to hold the two reads to one revision. In the same way an entry taken
  back in the seconds between the day's export and its compaction stays in git's files, and both roads then read those.
- An import of the Book by hand can change its roster with no entry to say so (`book-hand-edit`); its run publishes at once after. A Book put back to an
  earlier point counts its entries again from there: put the road back first (`--back`), and forward once a publish has run.

## What Fable's review of the build found, and what was done

- **A code renamed away and registered again** showed its old holder the new one's statement until the next publish, on the cloud road. The map now says
  what it was made with and the Book says what has moved since; the case is played through on the Book in `test/stmt-on-read.mjs`, R5.
- **A red comparison skipped the suite on the live build**, on any road. It is a job of its own now and never fails the chain.
- The comparison could go blind without a word, and a new account could make it falsely red: both above.
- A parse error could quote a store's text into the Actions log: a fixed word instead.
- Over the brake, or behind a slow Desk, yesterday's copy could read as current: the Desk is still asked for the day.
- A second and a third read of the fixes found that a rename taken back after its code was given away reopened the first hole, in whatever order the two
  were taken back. The map now also says how many the Book had taken back, and a count that has moved refuses every code they named. They also had the blind
  check put customers back, and a tally that does not read never written over.
