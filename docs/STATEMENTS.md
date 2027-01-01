# Monthly statements, in the cloud

## RETIRED, 21 Sep 2026, on his instruction

**There is no monthly statement any more.** The account is ONE LIVE DOCUMENT (v769): each publish
excludes a defaulted row's balance from Outstanding and sealed `owed`, while retaining its actual
cash, in-kind, goods and delivery history and marking it written off. A pending intention still
owes nothing; a part-paid ready order retains its full remaining balance, not merely `txAdvance`.
Previously sealed issues are not rewritten. Each publish
seals it into every real account record with the Desk build id both beside and inside the ciphertext.
Before serving it, the Counter reads the Desk's authenticated `/stmt/rev` route and requires the
published stamp to match. A mismatch says the statement is updating; an unavailable or invalid
revision withholds it and says it could not be verified. Updating is a plain notice, not a warning ("Your statement is being brought
up to date. It will show here in a minute.", 20 Dec 2026, his "Fix all four"): every account reads it for the three minutes or so between a
deploy and its publish, and the stamp poll brings the statement in by itself. **An account with no statement is `none`, not updating**
(the same day): the publish marks a record `liveNone` with the Desk build it publishes for, where its key is proved and the account has no
row, no refund, or is an admin code (`liveRecords`), and `customerLive` answers `none` for a record so marked for the live build with no live
document, so the page draws a new account's words ("Nothing on your account yet") where it said updating for ever. Like a live document's
stamp the mark holds for its own build only (the review's M1): after the next deploy (a first order folded, say) the account reads updating
until the publish runs again. A record with no mark (a publish with no key, the wrong one or no build id) still reads updating or
unavailable, never as an empty account (C15); a live document wins over a mark. The page opens on the whole account rather
than a month. A monthly issue adds nothing to that, and a strip of issues says there is something to
catch up on when there is not. Sealed issues and the invented test-account fixtures are unaffected.

**So nothing runs on the first of the month.** `tools/make_statements.mjs` refuses to seal a NEW
issue and says so; the routine below is kept because it is the only written account of how an issue
is made, and because a sealed issue is still a real thing for a dispute or a position on a day. When
he wants one, it is asked for in so many words:

```bash
node tools/make_statements.mjs statements/2026-10 2026-10-01 --new-issue
```

**Past statements are gone from the customer (15 Oct 2026, his instruction: "remove Past Statements from each user
account; there is only one live statement, and users can use the months or date ranges or products filter").** The page
stopped drawing an earlier statement in v1105 (14 Oct). From this version nothing a customer can reach carries one
either: `liveRecords` (`tools/make_statements.mjs`) seals each record's bundle again with **no statements** after it has
proved the key on the old one, and drops the clear `issues` list, so the store holds no monthly issue; the Worker no
longer sends `issues` on any open (`issued`, one date, stays for the owner's list and the publish read-back); the test
account's bundle is empty too and its one document is the live one. The page keeps its filter on the first statement
only as a cut for a record not yet republished. **How the existing sealed issues are left:** `statements/2026-08` and
`statements/2026-09` stay on disk exactly as issued (dated records, never rewritten) and the owner's page keeps them
at the foot; only the publish stops carrying them, so the old text a customer's record held is gone from the store at
the next publish, and a publish with no `STMT_KEY` (or a record the key does not open) leaves such a record as it was.
Still working: `--archive` of a past month, `--new-issue` for a dispute (its file is the owner's, never published to a
customer), and the LIVE statement with its month, range and product filters, the price list, the associate's card and
the account mint, on every publish as before.

## The gate, first and most important

**From 01 Sep 2026 the routine fires on the first of the month, not the first Sunday.** The
old schedule needed the gate because cron cannot express "first Sunday". The new one still
needs it, for a different reason: routine crons are UTC, midnight in Kuala Lumpur is 16:00 UTC
on the *previous* day, and which day that is changes with the length of the month. So the
trigger fires on the 28th to the 31st and the gate keeps exactly one run a month. Verified
against every month length, February and leap February included.

Establish the date in Asia/Kuala_Lumpur before anything else:

```bash
TZ=Asia/Kuala_Lumpur date '+%d'
```

- **Not 01:** stop immediately, produce nothing, write nothing, say in one line that no
  statements were due. Most fires stop here and that is the design working.
- **01:** continue. The issue date is that day, `YYYY-MM-01`.

There is no longer a weekday test. If you find one, it is left over from the Sunday schedule.
Folders issued before Sep 2026 are named by first-Sunday dates, because that is when they were
issued; they are not renamed.

## What to produce

```
statements/<YYYY-MM>/statement_<CODE>_<YYYY-MM-DD>.html   his copy, one per customer
statements/<YYYY-MM>/_review_<YYYY-MM-DD>.html            every account in one pass
statements/<YYYY-MM>/_kv/<username>.json                  verifier, wraps and ciphertext, for the site
statements/<YYYY-MM>/_passwords.json                      GITIGNORED, never committed
statements/_users.json                                    code -> username, for life; committed
statements/_secrets.json                                  GITIGNORED: the key and the master
```

**One statement per person, not per code (v609, his ruling of 13 Sep 2026).** An associate's
`<CODE>-R` bucket is theirs, so it is never a party: its rows print on the associate's statement
marked *on behalf of a friend* (v687; *for resale* until 18 Sep 2026), and its price history
feeds the associate's price list. From October no issue
makes a bucket file; the August and September bucket files stay as sent, and the publish leaves a
bucket's record out, which retires it from the site.

**The username is minted once and kept for life.** `_users.json` sits beside the month folders
because it belongs to every issue, not to one. A customer new to the roster gets a line the day the
fold registers them (v588; before, the first month a statement was made for them), and no line ever changes: a username is the address a
customer keeps, so re-keying one would strand everything they were ever sent. It is committed,
because an address is not a secret; the password beside it is, and that stays out.

**Spare accounts** (D15, his answer of 24 Sep 2026: accounts ready on day one). A spare is a record
in the newest issue's `_kv` marked `spare: true`, free while no code in `_users.json` holds its
username (`tools/stmt-pool.mjs`). The publish writes it like any record and so never retires it,
marks it `spare` in the clear as it marks `assoc`, and lists it nowhere: no sheet row, no roster line,
no count. The site's door answers a spare with its one refusal, his master included, until a code holds it.
**The laptop mints them**, never CI: `node tools/stmt-account.mjs --pool` tops the pool up to fifty free (ten until 17 Nov 2026)
(`--count N` for another figure, `--check` to write nothing) and, as `--mint` does, refuses without a
master that unwraps a record and a key that opens one that is not a spare, `$env:STMT_KEY` winning over
the file. Each is sealed as an account is, around an empty bundle, its password under the master as
`pwMaster` and in the clear under its USERNAME in `_passwords.json`, a spare having no code yet; once
bound it stays there, and a `make_statements` retry and Send look under the username after the code.
`tools/update.mjs` warns with that line when fewer than ten are free.
**Since 18 Dec 2026 the cloud tops them up** (the laptop was lost on 17 Dec; his pick "Accounts first"): the day's export in
`cloud-commit.yml` runs `node tools/stmt-account.mjs --pool --if-low` after its own commit, so no Add ID waits uncommitted, and
before the deploy and the publish, which carry the new spares in the same run. `--if-low` stands down while ten or more are free, so
a batch is minted about once a month. It needs `STMT_KEY` and `STMT_MASTER` both as repository secrets, the master saved by him in
the repo's settings; without the master the step says so and mints none, and Salt Admin's Accounts card stays. No
`_secrets.json` exists there and no plain password is written: each spare's password lives only as its `pwMaster`, which Salt Admin
opens. A failure puts the checkout back and never stops the run, so the run stays green and the step's annotation is the only word
of it: read the step list. A dispatch with `mint_pool` tops up at once, whatever the count (on the live Book only). The account
mint (`--mint`), which writes plain passwords for Send, refuses in the cloud.
**The fold binds them, never Salt Admin**: at Add ID a registration takes the next free spare as its
username (`registerAccounts` in `tools/fold.mjs`, one line in `_users.json`, no key needed), and the
publish in the same run seals the live statement and price list into it, so a walk-in signs in within
the fold's few minutes. With none free the fold mints a bare username as before; Salt Admin then reads
"Made at the next laptop update. Until then, show the price list link." (the one standing link, for strangers),
and `update.mjs` mints the account.
**A supplier gets an account too** (17 Dec 2026, his answer A, "Give suppliers a Counter account", after "customer can buy or sell, and
suppliers can sell or buy"): `ACCOUNT_KINDS` in `engine/apply.mjs` is the statement kinds and `supplier`, read by the fold's and the export's
`mintUsernames` and by `src/accounts-wanted.js`, so an S code's Add ID binds the next spare as a customer's does, and Order for them reaches it on
Salt Admin; `accountGaps` no longer skips an S code. The six suppliers on the roster that day were bound once, in git, to the LAST six free spares
(never the next one, which an Add ID booked and not yet exported may already hold in the published map, as CY4-KLC did). A supplier still takes no
starting % (`STATEMENT_KINDS` decides that); `tierCustomers` in the master cards it, so its salt is priced at the default lift.
**One username, one code**: the next spare is the same on every machine, so two folds from one base
take the same one and git merges their lines cleanly. The fold, the gate and the publish each refuse a
`_users.json` giving one username to two codes (`oneCodeEach`), before anything is written.

One per customer with anything to show, named by code so the folder sorts alphabetically, plus
a review sheet stitching every account together. **The review sheet is not for sending.** It puts
every account beside every other, which is exactly what a statement must never do, and it exists
so a whole run can be checked in one pass.

**The passwords in the clear are in `_passwords.json` and nowhere else.** They were briefly in a
column on the review sheet as well, which made the gitignore rule pointless: the review sheet is
committed, so the same passwords went into git anyway. One place, and that place is not the
repository. The suite asserts that no generated page contains one.

**Sealed under the master, they also ride with the record** (v688, his decision of 18 Sep 2026),
as `pwMaster`, so an account's card on Salt Admin can hand one over from his phone. That is
ciphertext under the passphrase that already unwraps every account, the publish keeps it out of
the record a customer fetches, and his page decrypts it in the browser straight to the clipboard.
`node tools/stmt-seal.mjs statements/<YYYY-MM> [--check]` sealed the issue that went out before
v688; it runs on the laptop, proves each password against the record's own verifier, and writes
nothing else.

**A PASSWORD FILED UNDER A NAME THAT HAS SINCE MOVED IS PAIRED BY ITS OWN VERIFIER** (v705, 18 Sep
2026). `_passwords.json` is keyed by the CODE AS IT WAS AT THE ISSUE, and Amend ID re-keys a code
wherever the book holds it. So a customer re-keyed after an issue has a password filed under a name
that no longer exists, `sheetParty` finds nothing, the account can never be sealed, and it reads
exactly like a password that was lost. Four accounts were in that state and not one was lost:
CA11-SEN to CA2-SEN, CA5-KER to CA5-BAN, CA7-JTR to CA7-AMP, CH5-OUG to CM3-OUG.

`tools/stmt-seal.mjs` now falls back to pairing by PROOF: a record with no password under its own
name is tested against the passwords whose code is **no longer on the roster**, and the one that
answers its own verifier IS its password. A verifier answers one password and no other, so this is
certainty rather than a guess. **Only orphaned passwords are tried**, so a password still filed under
a live code is never claimed by somebody else's record even when it would answer their verifier, and
**one password is one record**, so the second of two accounts issued the same password is reported
rather than handed one already claimed. Nothing is re-issued and no customer is moved off a password
they already hold. The run says which name each was filed under, because a code nobody recognises is
otherwise a puzzle.

**Check the folder before writing into it.** The generator overwrites silently and has no
re-run guard. If `statements/<YYYY-MM>` already holds a set: same issue date is a clean retry
and may be regenerated in place; a *different* issue date means a second issue in one month, so
stop and say so rather than overwriting what was already sent.

**Folders written under superseded code schemes stay as issued.** The customer codes have been
re-keyed before. Earlier folders carry the codes current at issue; do not rename, regenerate or
reconcile them.

## How to produce them

Do NOT write a new generator and do NOT reimplement the statement rules. They live in
`tools/make_statements.mjs` and nowhere else. Until v388 they lived in the desk and the tool
drove it headlessly; v388 removed the desk's statement panel and all five functions on his
instruction, so the module now carries the v387 text itself, proven byte-identical against the
v387 desk's own output when it moved (29 Aug 2026). Every figure still comes from
`ledger/book.json` and `engine/position.mjs`, the same book and engine the desk runs, so the
arithmetic cannot drift; what lives in the module alone is the statement's own law. If the desk
ever regains a statements panel, inline the module the way `tools/engine.mjs` inlines the
engines: one copy, wherever it lives.

```bash
node tools/make_statements.mjs statements/<YYYY-MM> <YYYY-MM-DD>
```

Plain node, no jsdom, no network, and the master is not an input. It is the v387 desk's
statement code, and `tools/qr.mjs` feeds it the QR.

**A BACK-DATED SET IS AN ARCHIVE, and it takes `--archive`.**

```bash
node tools/make_statements.mjs statements/<YYYY-MM> <YYYY-MM-DD> --archive
```

It writes the statements and the review sheet and nothing else: no QR, no password, no
encrypted record. The QR is the reason. The site opens whichever issue was published last, so
a code printed on a July statement asks for September's password and the reader is told his
was refused, on a document that looks perfectly current. A record of a past position is worth
keeping; a dead code on it is not. The publish step skips a folder with no `_kv`, so an archive
never becomes the live set. **It still reaches the customer**: every later issue reads the
archive back as history and carries it inside that month's record.

**The re-issue guard is in the tool, not in this file.** Same issue date is a clean retry and
regenerates in place, keeping the passwords already issued, because minting fresh ones would
invalidate every password already sent. A *different* issue date means a second issue in one
month and the tool refuses. Do not talk it out of that.

**A sealed issue is never written again by accident** (16 Nov 2026, the move to Ambient, place D). The live
document's markup moved to the system's parts that day, so a same-date re-run over a set already sealed would
redraw a past date's documents in today's code: the tool refuses it unless it is asked for in so many words,
`--retry`, which is the retry after a failure and keeps the passwords already issued. An `--archive` holds no
record and is not sealed, so it is let through. Proved red in test/publish-retry.mutations.json.

## How a customer reads it (03 Sep 2026, his instruction)

**Not bound to a month** (v690, his instruction of 18 Sep 2026). The live statement has always
carried every order from the start; the page filters it. Each dated row is tagged with its
month in `stmtDoc`, and ONE filter (S7 7.3) sits on the list it filters: All first and chosen (v769),
then the months the account has, newest first. Undated rows show whatever is chosen, and the account's
own position under the list does not move with the filter.

**Account** (S7 7.3, his "all recommended" of 24 Sep 2026). The live document's orders and refunds are
the system's Table (16 Nov 2026, the move to Ambient: `table.amb-table.amb-table--stack`, every `td` named by its
`data-label`, a row `tr` carrying the `data-m`, `data-d`, `data-g`, `data-dv` and `data-b` the Counter reads; the mark is the system's
thumb, `markThumbHtml` in `stmt/page.js`; the state is a chip; the foot and Still to collect are groups of settings), "units"
above one; an issue is a standalone file and keeps its table. **The account is the live
document or nothing** (C15 and C13, his yes of 29 Sep 2026): the sealed issues are off the Counter and out of every published record (15 Oct 2026), kept on disk
alone; a live document that will not open says so with Try again, one the
publish wrote none of says the account shows after the next update, and neither is ever an issue drawn in its place.
A re-read that meets either keeps the hold where it last stood; a first open has no last state, so the gate is open
until the document reads. A failed read of orders says so on Orders and Home with Try again (C14), and a fault's own
words never reach a customer: a 5xx is the site busy, a codeless body takes the page's words (C16). **The live document inside the Counter** (C2 to C11,
C21, C25, the same yes): an h2 under the place's h1, the header naming the username so the document names nobody; every fully
paid row says the day it was paid under its state word; the footer and the workings carry amount; units above one and at nought,
the workings included, and goods, never the product's word; a refund row carries its month, and the line under the filter
names what stays the whole account's; No orders yet, never a period; Refunds and Still to collect are h3; a book's day is
written from its digits, never a clock. An issue keeps every word it was sent with. The page prints money as amount and two
places, every date DD Mon YYYY with a weekday only before a due date, the bar is the Places landmark, and a guest page opens
on its h1 (C5, C17, C19, C21, C22). **This device** comes first, after Messages (and beside the statement from 1080px, `#thisDevice`, ONE compact card): notifications on or
off (where the bell's plain tap lands; Step 1b), the Look, **Sign out** (a tap and a tap again, below), the account's other devices (S9 9.9, below) and Saved as an app, whose heading is the card's own third level. The statement follows under its own `h2`, 28 px below the card (the `.acct` container's gap, never a margin). **Off is kept on the device** (`salt-push-off`): the
subscription is dropped there and the site told (`POST /push/unsubscribe`; a record it was not told of goes at the next
wake it cannot deliver, 404 or 410), and a sign-in files the phone again only once a Turn on has cleared it.
`drawAccount(el)` moves Account into a place and draws it.

**The statements live on their own site, away from the desk.** Until 03 Sep they were a route
on `salt-command` itself, which put the one address a customer ever holds one path segment from
an open ledger. They are a second Worker now, `stmt/worker.js` under `wrangler.stmt.jsonc`, with
a cryptic name that says nothing about salt, a KV store of its own, one Durable Object for its
orders (`stmt/orderbook.js`, S10), and no access to the queue,
the vault, D1 or the desk. Nothing a customer holds points at the desk's address, and the suite
checks that no statement does either.

**Never offered to a translator** (his decision D12, 24 Sep 2026): every page the site serves, a
guest's and Salt Admin's included, opens `<html lang="en" translate="no">` with Google's
`notranslate` meta (`DOC_OPEN` in `stmt/page.js`), because accepting Chrome's offer sends an
opened statement to a translation service. The Counter's script then sets `lang` to the language it reads (13.4).

**Every word by key** (his D12, the plan's 13.3): the Counter's page, its sheets and places, the banner
(`stmt/sw.js`) and every refusal read ONE table a language, `stmt/words.js`: English complete, and a key a
language lacks is English's, never its name. A figure, a date or a username is a `{n}` slot, and no sentence is
joined from translated halves. A refusal a customer can meet is `e.<code>` there: the Worker answers
`{error, code}` through `refusal()`, the order book passing the code and its slots on, and the page words the
code, the Worker's English standing for one it does not know. Salt Admin stays English and unkeyed; a guest's board
and a shut link are keyed but English only (no script); `stmt/send.js` is unkeyed.

**English only.** Malay was removed everywhere on 05 Oct 2026, the owner's decision, superseding D12, F7 and the kept `MS` table: `stmt/words.js` holds `EN` alone (`WORDS = { en: EN }`), the page draws no language switch and keeps nothing as `salt-lang`, writes no `/lang` to the Cache, and `stmt/sw.js` words the banner in English; the sign-in message (`stmt/send.js`) is English alone. Salt Admin is English on any phone. The suite asserts that no Malay table, switch or word list returns.

Each statement carries a QR code and prints the customer's **username**. The QR opens
`https://k7m3p2.qyts8mh72kyg.workers.dev/?u=<username>`, one landing page for every account,
with the username filled in; the password goes by a different channel. The page checks the
pair, decrypts in his own browser, and opens on **"Now"**, the live statement alone (no issue is listed; 15 Oct 2026). It stays signed in on that device while Keep me signed in is ticked, and Log out ends it (v692); until 18 Sep 2026 it locked after three minutes and asked for the password again, as often as
he likes.

**A passkey opens it too (Step 6, his decisions of 29 Sep 2026).** Signed in, This device offers **Save a passkey**; the
customer's own store keeps it under Salt Counter (NordPass, Apple, Google: any passkey works), and the door's **Open with
a passkey** signs them in with the face or finger that store asks for. The Worker (`stmt/passkey.js`) checks the client
data's type, challenge and origin, the authenticator data's relying party (this address) and its user-present and
user-verified flags, and the signature with the public key filed at saving (ES256, EdDSA, RS256); only then does it hand
back its share of the unlock key. The other half is 32 bytes the device keeps, or the secret the passkey returns where
its store gives one (PRF: Apple Passwords, Google Password Manager), which is the same on every device the passkey
reaches, so such a passkey opens the account anywhere. With neither on a device, the open answers `once` with no session:
the door fills the username, asks for the password once, and files that device's wrap after it (his decision: the password
once a new device, so the Worker still holds no key that opens an account). A device signed in by password first offers
**Use your passkey on this device** where the account has one. A passkey lasts a year from its last use; **Log out keeps
it** (the passkey still asks for the face), **Remove this passkey** ends it, and so do Sign out everywhere, Sign out other
devices and his own Sign out, with every device's wrap. The test accounts save and use passkeys as any account does; a
passkey is a credential, not fixture data, and counts nowhere.

**A phone with a passkey is locked (his pick of 19 Dec 2026, "Both apps lock each open"; `test/signin-lock.mjs`).** After a sign-in
by password, link or code, a phone that can keep a passkey is offered the lock in one Sheet (`lock.h`): **Turn on** saves a passkey, or
uses the account's own on this phone where it has one, and **Not now** leaves the phone as it was until the next such sign-in. A phone
that holds a passkey for its account (`salt-stmt-passkey` with its token and half) is locked: the remembered key goes (`pkLocked`, and
the site's copy is logged out), `remember()` keeps nothing for it, and each open, and each return after five minutes away, comes to the
door, which names the face or the finger on its passkey control (`door.lockGo`, `door.locked`) with the username in its field. The
password, a link and a code still sign in; a phone that cannot keep a passkey stays as it was. A lock whose passkey the site no longer
holds (removed from another phone) is let go at the next password sign-in (`pkGone`), so the phone is offered the lock again rather than
left with neither. **Salt Admin's door**: his own admin account's sign-in at `/admin` offers the lock the same way before it goes on to
`/all`. With `ADMIN_DOOR` on, a passkey session mints the key as a password session does. The key's record (`adm:`) lives twelve hours
(`ADMIN_TTL`), and a second record beside it (`admk:`, the liveness) lives five minutes (`ADMIN_IDLE`); the door opens only while both
stand, his page renews the liveness alone at `POST /all/keep` every two minutes while in view and once as it hides, never past twelve hours
from the sign-in (`withinDay`), and a keep that arrives after the liveness has lapsed files nothing back. Leave deletes both. The page
sends him back to the door on each open, on a return after five minutes away (`doorBack`, after Leave, or after three seconds where Leave
does not answer) and when a keep in view is refused. The door was on from 20 Dec 2026 (v1664, his answer "Yes, AA10-KUL signs in") and is OFF
again from 21 Dec 2026 on his word ("Ok rewind back for the Salt Admin second gate"): `ADMIN_DOOR` is `""` in `wrangler.stmt.jsonc`, so
Salt Admin keeps Cloudflare Access alone and none of this runs there; `"1"` turns it on again, the code unchanged. Left for later (Fable's review of 20 Dec 2026): a passkey
that syncs between phones signs in wherever it has synced, and the phone's passcode also counts as the face, so a passkey session is no
stronger than the phone's own lock. The test surface's shell (`/all/test`) keeps the key as his page does (since 20 Dec 2026, `KEEP_MS` in
`stmt/testsurface.js`): every two minutes while in view and once as it hides, since neither of its two views keeps it; five minutes away
still lets it go, and it never sends him to the door itself (a view refused then shows the refusal until he signs in again).

**"Now" is live (his instruction, 03 Sep 2026): every entry from the start to the minute it was
written.** The deploy rewrites it after every fold, so an approved row reaches the customer's
page in the same run that reaches the phone. Its heading names that minute in Kuala Lumpur
time. There are no dated issues beside it for a customer any more (15 Oct 2026); the sealed ones
stay on disk as sent and never change.

**The account closes in stages (V5, his answers of 29 Sep 2026).** Counted from the handover of the oldest part still
overdue (`since`), on the phone's own Kuala Lumpur day: past the term, day 2, no new order (the hold); from `pay.hide`
(`RULES.hideDays`, 3) the prices are hidden, Prices saying why (`pr.hidden`); from `pay.lock` (`RULES.lockDays`, 4) the
account is only for paying: To pay now and its Pay stay live, and the rest of Home and an associate's Rewards are seen but
greyed out and out of reach (`grey`: class `lockd` and `inert`; his answer of 29 Sep 2026). The handover is day 0. Each stage is said before it comes, under To pay now
(`stageNote`: `st.prices`, then `st.lock`, then `st.locked`), and the chase wakes them (tapered, below). A
claim of theirs waiting on him lifts every stage, as it lifts the hold (D9), whatever its figure. `payDue` seals `hide`
and `lock` read out of the master beside `term`; a master stating neither seals neither, and the page then stops at the
hold. The sales provisioning ladder (V5a, `docs/DESK.md`) reaches 100% on the day the account locks.

**What is to pay, sealed beside `owed`** (S6, his D9 of 24 Sep 2026, as his instruction of 28 Sep 2026
amends it). `liveStatement` carries `owed`, the footer's figure, and `pay` from `payDue` in
`tools/make_statements.mjs`: `{term, hide, lock, now: {rm, due, parts}, overdue: {rm, parts}, coming: {rm, parts}}`.
**To pay now** is the desk's receivable, `txAdvance`, row by row: goods handed over and not paid for.
**Overdue is counted from the day the goods were collected or delivered** (28 Sep 2026, in place of ten
days from the order date): a part's `since` is the engine's `txUnpaidSince`, the handover of the oldest
unit still unpaid, walking the unit steps in date order against the units the money covers, so money for
the first units starts no clock and a later handover restarts none (units with no step of their own went on
`deliveredOn`, else the row's date; since 28 Sep 2026 the fold writes the units a Correction moved on its step, so
a site handover in stages keeps each stage's day). `due` is `since` plus `term`, the desk's `RULES.holdDays` (1 since V5, 29 Sep 2026; it was 3) read out
of the master (a master stating none stops the publish): the last day it can be paid with ordering kept
open; `now.due` is the soonest. A part is `late`, and listed in **overdue**, once that day has passed,
whatever its amount (D9's 100 line is retired); an undated part is never overdue. The page also counts a part
late once its `due` day has passed on the phone's own Kuala Lumpur day (`lateNow`), since only the Actions chain
publishes, once a Kuala Lumpur day at least, soon after 00:05 MYT; it only ever adds, so a phone's date set back lifts no sealed late. The desk's Credit age
breach and its chase on Today count the same way (his answer of 28 Sep 2026): past the term from the handover the chase
is Now and carries the reminder, inside it This week, and the suite holds the desk's breaches to the parties `payDue`
seals overdue that day. The desk's pricing profile keeps `RULES.creditDays`, ten days from the order date, for its own
"late", since that moves prices, and the cash-in forecast expects a receivable at it.
**Coming up** is `txPendRM`: agreed, not handed over, money still to pay, an undated order dated by
`agreedOn`. A part carries `date`, `since`, `due`, `late`, `rm`, `whole` (goods and delivery), `product` (an
id, drawn as a mark), `qty`, `got`, `gotOn` (the last handover's day, one in stages included) and `resale`, and (pay terms V2,
28 Sep 2026) its invoice line: `goods` and `deliv` on the units handed over, `less` (what is paid, the engine's `txPaid`,
cash and in kind) and `rate` (the goods' rate), with `goods + deliv - less = rm` to 2 places, the delivery taking the worth
the goods leave and none on a row with no charge; a coming part `date`, `rm`, `product`,
`qty`, `toCome` and `resale`. A gift, a write-off and a row the statement has not reached (not agreed, and
dated after the day) count in none of them, so now plus coming is `owed` plus the
agreed orders it leaves out, less the write-off it still prints. The site draws them and
computes nothing.

**One live password a month, and it cannot be changed.** Each issue mints a fresh password per
customer and re-wraps their key under it, so last month's password stops opening anything the
moment the new issue publishes. There is no change-password control anywhere: a customer who
has lost his asks for it again, and it is read back from `_passwords.json`.

**Four things stand between an account and the public, and none is trusted alone:**

1. Everything a customer reads is AES-GCM ciphertext at rest under a **content key** of his
   own, derived from `STMT_KEY` and his username. The password's only job is to unwrap that
   key, and the wrap is made on the laptop, where the password is. That is what lets the deploy
   write a new live document in the cloud without ever holding a password. The site holds no
   key and could not read anything.
2. A PBKDF2 verifier decides whether the record is handed over at all.
3. Ten failed attempts lock a username for fifteen minutes. A username is random rather than
   a desk code, so it cannot be guessed from a roster, and an unknown username answers byte
   for byte as a wrong password does, so the list cannot be walked.
4. `STMT_MASTER`, a secret on the statements Worker, is his override. It opens any account,
   because each issue carries a second wrap of the key under it, made from the same passphrase in
   `_secrets.json`. The door is one field for each secret since S3 3.7 (his D3; two boxes and four
   from 16 Sep until then), and only the owner's page sends what is typed as a master, so the master
   still cannot be typed at a customer's door: the owner's list at `/all` fills it in for him.

### The secrets, and where each one lives

| Secret | Laptop | Cloud | What it does |
|---|---|---|---|
| `STMT_KEY` | `statements\_secrets.json`, `"key"` | GitHub Actions secret `STMT_KEY` | Derives every customer's content key. The same string in both places. **Lose it and every account is re-issued.** |
| `STMT_MASTER` | `statements\_secrets.json`, `"master"` | Cloudflare secret on the site; since 18 Dec 2026 also the GitHub Actions secret `STMT_MASTER`, saved by him, read only by the day's export to top up the spare accounts | His override. The Worker compares it; the laptop wraps the key under it at issue time, and the export wraps each new spare's key under it. |
| the passwords | `statements\<YYYY-MM>\_passwords.json` | sealed under `STMT_MASTER` as `pwMaster`, served only behind Access | One per customer, one live month. In the clear on the laptop alone (v688), and since v710 no message carries one at all. |
| a sign-in link | nowhere | KV `ot:<sha256(token)>`, 3 days (7 until his D1), one use | The content key wrapped under a token his page mints (v710). The token is stored nowhere, so the record opens only for whoever holds the link. Its page asks which account first (`peek`, spending nothing) and spends it on Continue; spent, the record answers the nonce of the page that spent it for two minutes (`RETRY_TTL`), its peek included, so a lost answer is tried again, from a reload of that tab too, and a second device is refused (S3 3.3). Continue also remembers the phone with the door's own split key, and the message says so and names the username (S3 3.4, his D1). |
| the theme a person chose | nowhere | KV `look:<username>`, and `look-admin:<username>` for Salt Admin | A colour's name, light, dark or system, and the moment; nothing of the account. Read and written on the session at `/account/look`, and under `/all` at `/all/look` |
| what is opened and tapped | nowhere | D1 `salt_tally`, table `tally` (binding `TALLY` in both Workers), 120 days | A Kuala Lumpur day, the app (`counter`, `admin`, `desk`), a place or a sheet, a control's name in the code and how many; a name of `''` is the place opened, nought a control that was there and not tapped. **No account, order, device, word or moment**, and none can be: a name is read off the code and a value never (`engine/tally.mjs`). Sent as the page is left to `/tally` on a session, `/all/tally` under Access and the Desk's `/tally`; read by no page, only by SQL. Test and practice pages count nothing |
| a remembered phone | nowhere | KV `rem:<sha256(token)>`, 30 days from the last open (S3 3.6; from the tick until then) | The content key wrapped under a key that never leaves that browser (v692). Filed under the token's hash since S3 3.1, so a copy of the store names no token; a record filed the old way is re-filed on its next open, keeping the end it had, thirty days from its tick, and never sliding, so a copy taken before then dies on time (S3 fix). |
| a passkey (Step 6) | nowhere | KV `pk:<sha256(credential id)>`, a year from its last use | A customer's passkey, saved on a session (his decisions of 29 Sep 2026): its public key and algorithm, the share of the unlock key the Worker hands back once the passkey's signature checks, and the roaming wrap once a device whose passkey gives a secret has made one. Listed with the account's devices through its `dev:` pointer; Log out keeps it; Remove, Sign out everywhere, Sign out other devices and his own Sign out end it with its devices' wraps. Nothing here opens an account: the share is half of the key. |
| a device's passkey wrap (Step 6) | nowhere | KV `pkd:<credential hash>:<sha256(device token)>`, a year from its last use | The content key wrapped under the share and 32 bytes that never leave that browser (`salt-stmt-passkey`), for a passkey whose store gives no secret (NordPass). A new device signs in by password once, after Open with a passkey answers `once`, and files its own. |
| a passkey challenge (Step 6) | nowhere | KV `pkc:<sha256(challenge)>`, five minutes, spent once | What a save, a link or an open is signed over; a session's names the account and the share a new passkey keeps. |
| where an account is signed in | nowhere | KV `dev:<username>:<sha256(key)>`, as long as what it names | A pointer per remembered phone (`rem:`) and per session an open mints (`sess:<sha256(token)>`, a session being filed under its token's hash since an S3 fix, as a phone is), with `how` it came, `at` and `last` (S3 3.2); since S9 9.4 also per sign-in link and hand-over not yet opened (`ot:`, `ho:` with its code's record as `pair`, dropped when spent), and a device's pointer carries its name in the site's words (`label`, `kind`, from `deviceOf`), a remembered phone's the sessions it opened (`sess`, `was`), so it is listed once. Listed by the prefix, it is an account's phones and computers (`devicesIn`) on his account screen and the customer's This device card (`POST /devices` on their session), and what signs them out: one (`POST /all/signout {u, id}`), its alerts with it, since a `push:` record names the session and the remembered phone it was filed from (`sess`, `dev`), the customer's others (`POST /devices/signout`, sparing this phone and its alerts), or everything (`{u, keep}`, which also burns every link and code not yet opened, bar the one his page made and still holds unsent, named by its hash, and drops every alert, answering how many devices, links and codes, and phones, a link counted only once his page has shared or copied it (`out`, set by `POST /all/out`), and never kept then; a link made before S9 9.4 carries no pointer and is not reached, lapsing within three days of that deploy), never the account's own `u:` record; it names hashes, so it opens nothing. |
| `STMT_HANDOVER_KEY` | nowhere | Cloudflare secret on the site, set by hand (S3 3.9) | Keys the hash a hand-over's code and key are filed under and seals the wrap beside them. Unset, the hand-over routes answer 503. Changing it only strands the codes alive at that moment. |
| a hand-over | nowhere | KV `ho:<HMAC(STMT_HANDOVER_KEY, code or key)>`, 15 minutes, one use | The content key wrapped under a key the signed-in page mints, filed under the code and the key, sealed. The contract is below. |

`_secrets.json` is gitignored and looks like
`{"key": "<64 hex characters>", "master": "<the passphrase>"}`. An environment variable of
either name overrides the file, which is how the deploy gets the key. A run that would mint a
record and has no key stops before writing anything.

**The monthly issue runs on the laptop, not in a cloud session.** It needs the key to wrap and
it writes the passwords, and a cloud session has neither the key nor anywhere to keep what it
mints: a September run in a cloud container on 02 Sep produced thirty-seven passwords that
died with the container. The routine's job on the 1st is to say the issue is due.

**What none of it does is stop a statement being forwarded.** A password shared is a password
shared, and an open page can be photographed. Log out is what ends a session on a phone left on a
table with an account on it. Nothing in the copy should promise more than that.

**The address shares the account's `workers.dev` subdomain with the desk**, which is the one
thing a curious customer could still notice. A custom domain on the statements Worker is the
fix: a `routes` block in `wrangler.stmt.jsonc`, and `SALT_BASE_URL` (or the default at the top
of `tools/make_statements.mjs`) changed to match before the next issue, since the QR carries it.

**EVERY GUEST LINK OPENS ONE BOARD, THE SET PRICE** (18 Oct 2026, his decision: the five price levels are gone). The
publish writes the one guest board under the KV key `guestboard` (`guestBoard(book, pricing, now)` in `tools/pricelist.mjs`:
the engine's `quoteAt` at a lift of nought, so salt's Median Price and a stated board's own price for oil, candy and rice),
and `handleGuest` reads that key for every link, whoever minted it and whatever its record carries. A record from before
(a `tier`, a `level`, a `standing` mark for a level) is read and ignored, so an id already handed out keeps opening the
board; the old keys `board:1`, `board:2`, `tboard:*`, `gboard:*` and `tiers` are left in the store and nothing reads them.
There is **one standing link, for strangers**: `ensureStanding` in `stmt/refs.js` makes it on Salt Admin's first read of
its links (adopting a standing link already held, whatever level it once carried, and never making one over it), so the
answer to "what are my links" always holds the link he shows a stranger. A link may still name its introducer, which is
only his note of who handed it out; it prices nothing. Nothing is published per link, so minting one can never be wrong,
and the one gap is the minutes between a deploy and its publish, when `guestboard` is not yet written (or holds no
product) and a link answers a page that says "Prices are being updated. Please check back shortly." (`board.none`), with no list,
size or note under it; `test/pricing-words.mjs` and the guest section of `test/verify.mjs` hold it.

**THE PUBLISH RUNS ON EVERY RUN BUT THE KEY PROBE** (v701, his question of 18 Sep 2026: can the
publish be on any trigger?). It can. It needs nothing the job produces: it reads `ledger/book.json`
and `master/salt_command.html` out of the checkout, never `public/`, so it depends on neither the
fold, the build nor the deploy, and the checkout, `setup-node` and `npm ci` above it are themselves
unconditional. `cloud-commit.yml`'s `plan` step carries a third output, `publish`, which is 1 unless
the run is a `probe_key` dispatch; the publish step reads it instead of `deploy`.

**WHAT ASKS FOR A PUBLISH (10 Oct 2026, his choice).** Every input a sealed statement, price list, board or card
reads, and what moves it:

| Input | Where it lives | What publishes it |
|---|---|---|
| The rows, roster, tiers and drifts held, `TERMS`, `RULES`, the ladder and boards, `_users.json` and the issue's `_kv` | git: `ledger/book.json`, the master, `statements/` | the push: a version moves `public/rev.json`, and a statements path is on the push paths |
| Site orders, claims and messages | the Counter's order book | nothing: none is sealed, and an order reaches a list once it is a row on the book, so through git |
| The restock date | the Counter's KV `expected`, written only through the desk's `setExpected`: by the Desk's `/expected` (the route stays until step E; no control on the Desk posts to it since 20 Dec 2026, item 4 step B), since 20 Dec 2026 by Salt Admin's Set a restock day (`/all/maker/expected` to `/_internal/maker/expected`), and since Vendors part 4 (05 Dec 2026) by an approval of a purchase that carries an expected day or a correction of one (`restockAfterApproval`) | the desk marks KV `publish:wanted`, and its minute cron dispatches |
| The day: the drift's days since the last order and oldest overdue, the restock date's lapse (`restockSupply`), the week line, `pay`'s `late` | the clock | the desk's minute cron asks once a Kuala Lumpur day, 00:05 to 03:00 MYT; the page counts `late` and the hold, hide and lock stages on its own day besides |
| A guest link minted or approved since the last publish | the Counter's KV `g:` | nothing: every link reads the one `guestboard` |

The desk Worker's `wantPublish` writes `publish:wanted` `{at, reason}`; `publishWanted`, on the minute cron, sends
one `stage_only` dispatch named `publish: <reason>` when the mark is newer than the last such dispatch
(`publish:dispatched`) and five minutes have passed since it, the dispatch mark written first. A `stage_only` run and
not a new mode, because it shares the chain's lock (`cloud-commit`, never cancelled), so no older checkout publishes
over a newer chain, which the Counter would then withhold on the build id. **It is never sent while a Cloud commit run
waits in the group** (`cloudCommitWaiting`: the workflow's runs, and the jobs of one in progress, since the lock is job `chain`'s): GitHub keeps one pending run and a newer one
replaces it, so a pending push run, which deploys, re-seeds and retires, would be lost to a run that does none of those;
the waiting run reads everything when it starts and publishes, so it covers the mark. GitHub unread, nothing is sent and
the next minute asks again. A failed dispatch is logged and not retried: the next write or
the four-a-day net publishes. **A new input outside git calls `wantPublish` at its write road, and
joins the level** (Counter A step 0.3; "Publishing", below): its key in `LEVEL_STORE_KEYS` in
`tools/stmt-publish.mjs` (or its file in `localParts`), its part in `LEVEL_PARTS`, recorded as the run used
it. One left out moves no part, so the run its own mark asks for reads nothing moved and stands down green,
and what it moved waits unpublished for something else to move, up to a Kuala Lumpur day. On the store's side
`test/publish-level.mjs` P4 is the tripwire: a priced run's every read of a store is a level input or a
non-input it names (a read-back of its own write, the `u:`, `fail:` and `sent:` lists, `stocklights` for the wake).

**The rule states what is EXCLUDED, not what it is on.** A list of events goes stale the moment a
trigger is added, and that is exactly how this broke: it was gated on `deploy` alone, a bare
scheduled tick sets `deploy` only when rows were actually folded, and so on a quiet day the sealed
lists were never refreshed at all while both this doc and his instruction said a price always
follows the desk. v699 added `schedule` beside `deploy`, which fixed that day and left the same
shape of bug standing for the next trigger. One exclusion cannot go stale. It is placed after the
fold and the deploy in the step list deliberately, so a run that folds publishes the NEW book. **A run that did not deploy passes `--no-retire`** (`planPublish`'s
`opts`): every sealed list, board, roster and report card is rewritten, and no account is retired,
because retiring one whose record the newest issue does not carry is a judgement about a deploy he
made, not about a clock or an approval, and a partial issue read would otherwise take accounts down
on every tick rather than once. `GET /all/refs` returns the
five in the LADDER's order, then everything else newest first. Links minted against a customer
(v658) still work, still follow their introducer, and sit below the five on the panel under their
own heading.

**A PRODUCT IS A MARK, NOT A WORD** (v695, his instruction of 18 Sep 2026). "The products are only
written as a symbol, the golden cube outline as salt and another one, golden water droplet outline"
for oil. `PSYM` in `stmt/page.js` holds both paths and `psymSvg` draws one; the client script gets
the table through `__PSYM__` and draws its own with `createElementNS`, so nothing is loaded and the
mark takes the ink it sits in (on a brass button it is the button's own, or a brass cube on brass is
no cube at all). A product with no mark of its own draws the **ring** rather than nothing. The order
form's product dropdown became a **segment of marks** (pressed ghosts in the order sheet since S4), because
an `<option>` carries text and no drawing. A control holding only a mark is named by its **shape** (`PSHAPE`: Cube, Droplet, Ring) and
never by its product, so a screen reader is told what is drawn rather than what it is.

**A letter of his in every mark, 20 px and over; it names nothing** (F8, his answers of 28 Sep 2026: "everywhere",
then "Yes everywhere", the statement and the guest board included; v913's letters on Prices alone are superseded).
`PLET` in `stmt/page.js`: I in the cube, G in the droplet, E in the lozenge, V in the capsule, none its book's initial
in English and together no product word. `psymSvg` and the page's `psym` draw it always (spliced to the page as
`__PLET__`); there is no switch. **No mark is drawn under 20 px**, where the letter, a third of the mark, is too small to
read: every smaller mark was raised, the statement's 13 px ones among them.

**In a card the mark is a button with its size under it** (his note on the sheet of the raised marks, 28 Sep
2026: a card never sets the glyph beside words or figures; then "number alone", and "It will be rendered cards in the
statement"). `mtileSvg` in `stmt/page.js` and the page's `mtile`: the mark at 28 px on the pressed ghost's edge and
glass, the caption in the mono face under it (the size in words, "2.5 units"), and a reader told the shape and the size in words, once. Check your order
leads with it and carries no What line; an order's row (Your orders, and Home's rows, which are the same row), an
order's own screen, Home's part rows under Coming up and the open orders at the limit take it; Order again's face is
itself the button, the mark and the caption stacked on it. The live statement's lines, its totals and its Still to
collect are cards too. A sentence (a part of an order, the pay sheet's note) keeps its mark beside the size, at 20 px;
a mark alone (Prices, Rewards, the guest board, the order sheet's choice of book and its heading) keeps its size; an
issue's table keeps its mark beside the size, at 20 px. Sealed issues and archives keep what they were issued with (an
archive draws no mark). **Every letter is the same size on
the same line** (`PLET_AT`: 8 in the 24 grid, its capitals centred on the mark's centre), and **every book's mark stands
2.6 to 21.4 about the centre**, on every surface (his redraw of 28 Sep 2026, "of the same ratio 1:1"): the lozenge made
square, the droplet rounder, the capsule turned to the diagonal so it is as wide as it is tall, the book's ring larger,
the cube as it was. The app's own ring on the door and the rail keeps the home-screen icon's proportion (`APP_RING`). Where a line of the mark would
cross its letter, `PLET_ROOM` gives it room: the cube's three inner edges stop at radius 5 and the capsule's seam gives
way. A book with no mark draws the Ring, bare, and the aria stays the shape (spare, the book that exercised it, became gas on 27 Oct 2026, which has its own mark). The letter's face is the class `.plet`, never a style attribute: the site's
style policy refuses one. The guest board carries it in the page's own styles, with the mono face its policy lets load.

**The one name on the site is the app's.** The manifest, the `<title>`, the iPhone app title, the
sign-in link's page and the Keep it on your Home Screen card all say **Salt Counter** (v704, his instruction of 18 Sep 2026; it went Order Salt,
then The Counter, then his own name for it). The icon on a customer's home screen has to say
something: it is the ONE place on this site where something is called something, and the product
word is his to spend there. Inside the page a product is still a mark and never a word. What never
appears is the DESK's name, nor his page's: the customer-page sweeps refuse Salt Command, Salt Desk (the desk as it
installs, his Q6 of 28 Sep 2026) and Salt Admin (`/all`, which was Salt Account from 28 Sep 2026 and is Salt Admin
again since 19 Oct 2026, his word: one name for the owner's app everywhere, ten characters). No name passes twelve characters, which is what iOS gives a home screen. The statement's letterhead, the last
place Salt Command appeared on a customer's page, is gone: `brand` is null for the live statement
and every new issue, and a statement with no brand carries no eyebrow rather than an empty one.
Issues already sealed keep the letterhead they were issued with until they are re-issued.

### A sign-in writes at once (27 Dec 2026, his "Yes, speed up sign-in")

A week of opens, read from Workers Logs, took about 3.0 s for a remembered phone, 3.9 s for a passkey and 2.8 s for a code, and under 10 ms of any was
work: each way in made seven to fifteen calls to the store one after another, a write about a third of a second. `letIn` (`stmt/worker.js`) is now the
open itself for all five:

- **What needs only the username is read beside the account** (`aheadOf`; a password's, beside its writes): the count of opens, the books turned off, a phone's own pointer. Six store
  calls at a time is all Cloudflare lets wait, so no way in writes more than six.
- **Every write goes at once, beside the question to the Desk, and all are done before the answer.** Nothing is left for after it. The writes begin
  only when every check has passed: a refusal writes what it spent, or the wrong try it counts, and nothing else.
- **What a way in spends** (a link, a code, a challenge) is asked for beside the account and answered before anything is written for the open, and KV's
  own copies go beside the open's writes, a refusal or a fault included (`spending`).
- **When the store refuses a write**: the session's own fails the open, and the page is given no token. A session that was not written may leave its own
  pointer, which lists a device that is not there for fifteen minutes, and the phone's naming it until the phone next opens; neither opens anything.
  A remembered phone past its thirty days is no longer counted as an open before it is refused. Any other write is best effort, as it was, and a count or
  a phone's pointer that did not read is not written over.
- A sign-out that lands while a sign-in is under way can lose to it: in one or two of its waits, where it was six.

A sign-in waits for the store four times, five for a code: the switch, the token, the account, the writes, and before a code's account the site's count, asked
once the address's has answered (`test/signin-fast.mjs`, F1).

### What opens once, and how many tries are wrong (27 Dec 2026, his "make one-time codes and links work strictly once")

KV has no lock and its copies lag. Two requests that used the same link, code or challenge at the very same instant both got in, and wrong tries sent at
once were counted as one. Both are now decided by a Durable Object, which does one thing at a time: `SignIns` (`stmt/signins.js`), binding `SIGNINS`,
asked through `stmt/once.js`. It holds what was spent and how many tries were wrong, and nothing that opens an account.

- **A link, a code with its key (one thing under the key's name) and a passkey's challenge open strictly once.** The record stays in KV under its hash and
  says whose it is; the object says whether it is still to use. The page that spent a link may ask again for two minutes, by its own nonce, if its answer
  was lost (S3 3.3). Everybody else is refused. A challenge is spent only by a signature that checks, so a stranger's made-up answers ask the object nothing.
- **A try is held against its limits before the password or the code is looked at**, so a hundred at once are weighed one by one and the tenth wrong one is
  the last. The limits are as they were: ten for an account from an address, thirty for an address, ten for his override from an address, ten codes from
  an address and a hundred across the site, each a quarter of an hour from the last. The override's is asked only for what could be the override, so
  customers' tries never hold it up. The site's hundred is asked only once the address has a try left, so one address takes ten of it at most.
- **Hanging up mid-try is a wrong try.** One never settled counts against the limit for its minute and as a wrong one after it, so a request dropped on
  purpose costs what a wrong guess does. Our own slowness costs nobody: a try whose holding went unheard is let go. What is left is a right answer whose
  settling was lost twice, a fault of ours and rare, which counts as one wrong try for fifteen minutes.
- **`fail:` in KV is told when an account is locked at an address**, for Salt Admin's list alone. It decides nothing.
- **If the object cannot be reached, nobody is let in**: 503, "Signing in could not be reached just now. Try again in a minute." (`signinOff`), with nothing
  written. It is asked twice, two and a half seconds each at most, as one request, so an answer lost on the way is not a link lost; and a request that gives
  up sends word that it has, so a link it had taken unheard is given back, unless that word is lost as well. A device kept signed in spends and counts
  nothing, so it opens without this at all.
- **The change-over.** What a version mints names the road it is spent on (`road` in the record, `ROAD` in `stmt/once.js`). A link, a code or a challenge without
  this one was made before this went live, and may have been spent a moment ago by the version before, which KV may not show for a minute: for two minutes from
  the version's own making (the `VERSION` binding), and a challenge for the five it lives, one of those is asked to wait, unspent. After that it opens, once. Wrong tries standing in KV that day are not carried over: ten more
  against sixteen random symbols are worth nothing, and the code to carry them would have outlived them by years. `VERSION` is when a version was MADE, so
  each deploy in the three days a link from before still lives makes it wait again, and going back to an older version by a Cloudflare rollback, never by a
  deploy, would open no wait: nothing here rolls back that way.
- **Who asks it.** The Counter's own ways in, and Salt Admin where it opens an account under the master (Send a sign-in link, Show a code, View as them, which are a
  try like any other: unreached, nothing is made and the card says so in the same words) and where a face opens its names. Making a link, the list of who is
  locked out and everything of the Desk's ask it nothing. Sign out everywhere asks once for each unopened link and goes on without the answer.
- **Sign out everywhere and Log out win**: a link or a code they end is spent in the object too, so a copy of KV that lags opens nothing.
- **Many objects, each for a share**: what is spent goes to one of 16 by a sum of its hash (`spent:0` to `spent:15`), tries to one of 32 by a sum of the address
  (`tries:0` to `tries:31`, a v6 address by its /64), the site's count of codes to one of its own (`tries:site`). No name holds a code, an account or an address, and
  a log line says which operation went unanswered and why, no more. A name used for the first time is looked up round the world, some hundreds of
  milliseconds, so there is not one for each link. Made near the customers (`apac-se`).
- **The first seconds after a class goes live answer 503.** The object is made on its first use, in a place that may not have the new version yet: on
  27 Dec 2026 the site's count answered "Worker not found" from four to six seconds after the deploy step ended and never since. The door failed closed, as it
  is meant to. A check straight after a deploy that adds a class is asked again a quarter of a minute later before it is believed.
- **Its rows clear themselves**: a sweep runs a quarter of an hour after a try, so an address is gone within half an hour of its last wrong one, and a
  spent link after four days, a day longer than one lives.
- **The way back is a commit of its own**, not a revert: Cloudflare refuses a deploy that no longer exports a class it holds, and no rollback goes behind a
  class's migration, so the binding, the class and its tag `v2` stay, and `stmt/once.js` alone changes: KV answers again, under a road of its own, so the same
  change-over holds the other way. KV's own copies are dropped before the answer, each tried twice, so that road finds a spent link spent. The one it cannot know of is a link whose
  copy KV refused twice (it is said in the log) or whose caller hung up between the two: it could open once more, inside its three days.

`test/strictly-once.mjs` holds all of it against a store that never catches up.

### The hand-over: a key and an eight-symbol code (S3 3.9, his decision D2 of 24 Sep 2026)

An iPhone's Home Screen app keeps its own storage, so what Safari remembers never reaches it. A page already
signed in (or Salt Admin, for a customer at his counter) hands the sign-in across: a long KEY for Paste and for
`/app#<key>`, and an eight-symbol CODE to type. Mechanism: `stmt/signin.js`; the door: `handleHandover` in
`stmt/worker.js`. **The contract the Counter codes to:**

| Route | Takes | Answers |
|---|---|---|
| `POST /handover` | a live session (`stmt/wire.js`) and JSON `{token, wrap}`: `token` a key the page mints (24 random bytes, base64url, the shape of a sign-in link's), `wrap` its content key wrapped under it exactly as `wrapUnder(new TextEncoder().encode(token), ck)` wraps | `{ok, code, token, exp, qr}`: `code` eight symbols of the username alphabet as `xxxx-xxxx`, `token` the key sent, `exp` ISO, fifteen minutes on, `qr` a data URI of `<site>/app#code` alone (S9 9.9), which opens the code screen in a browser's own words on any device. 401 with `session:false` with no session; 400 without a key of that shape and a wrap |
| `POST /handover/open` | JSON `{token}` or `{code}` (case, spaces and hyphens forgiven; `token` wins where both are sent); `tab: true` beside a token a browser tab found in its address, which opens only a key his `/all/handover` minted and refuses any other unspent | exactly what `POST /open-link` answers (`u`, `wrap`, `session`, `env`, `live`, `prices`, `card`, `assoc`, `issued`, `issues`, `remembered: true`) **plus `token`**: the page unwraps `wrap` under `token`, the one in the answer, whichever it typed. Both names are burnt. Every refusal is the door's one (401); a brake is the door's (429) |
| `POST /all/handover` | behind Access, JSON `{u, token, wrap}`: his page opens the account under the master and wraps as above | `{ok, code, token, exp, url, qr}`: `url` is `<site>/app#qr.<token>`, the QR's own form, `qr` its rows of `0` and `1`; the record is marked his |

- **Mint when the sheet opens, copy in a tap of its own**: the derivation and the fetch are never in the tap that
  copies or shares (the judges' must-not-ship list).
- **Keyed and sealed**: filed as `ho:<HMAC(STMT_HANDOVER_KEY, "code:" + code)>` and `ho:<HMAC(..., "key:" + token)>`,
  each holding the other's name, `exp`, and the username, key and wrap sealed under AES-GCM keyed from the same
  secret. Eight symbols are 39 bits: never a plain hash.
- **A code is braked** (`SignIns`, above) per address (`hofail:<address>`, a v6 address by its /64, ten misses) and site-wide (`hofail`, a
  hundred), fifteen minutes each. A miss is any refused code; a success clears nothing. A key is neither braked nor
  counted (192 bits, as a link's token is), so a flood shuts code sign-in for everyone for fifteen minutes and no other
  door, the key included (S3 fix). JSON only, as `/open`.
- **What the brakes are worth**: each try is weighed before it is looked at, one at a time (above), so ten wrong codes from an address and a hundred across
  the site are exact, whatever is sent at once. The space is 30 to the eighth, 6.6e11 codes (39 bits): a hundred a quarter of an hour find a given live
  code with odds of 1.5e-10.
- **Log out burns them**: `POST /logout` takes `handover`, the keys the page minted (ten at most), and deletes both
  records of each unopened, so a key left on a handed-on phone's clipboard or address opens nothing (S3 fix).
- **A code open is an open**: `seen:` says `code` or `key`, and its session leaves a pointer (`dev:`).
- As the link: a bearer credential inside its fifteen minutes, and one use, strictly.

### This device (S9 9.9, his D2)

Its first row is **Theme** (27 Dec 2026), what is set to now, opening the sheet that asked for it: `docs/DESIGN.md`, "The theme each person chooses".

Drawn by `drawDev` into Account's This device (its rows into the one list `#devRows` after the settings, Sign out last; `#devSlot` holds the line under the group; 17 Nov 2026, Fable's review), once signed in and never on his read-only view; its
Turn off (`drawDevice`) also sends `POST /push/unsubscribe {endpoint}`, which drops that phone's own record. Its
phones and computers (`POST /devices {token}` on the session, `token` this phone's own
remembered one, answering each device's name, `at`, `last`, `kept` and `here`, no id and no address), read in the background, so a lapse it meets
says Sign in again on the card and leaves the reopen to the next tap, and drawn again once
the phone is kept; **Sign out other devices** on a second tap (`POST /devices/signout {token, endpoint}`, sparing this
one, its sessions and its alerts); and **Sign in another device**, a Sheet that mints the hand-over as it opens, Copy
the code a tap of its own (a tap on the code copies it too, below), and a QR of `<site>/app#code` for the other device's camera, which opens on the code screen in a browser's own words on any device; closing the Sheet reads the list again. **The QR never carries the key**: a
key in an address signs a browser tab in only when his counter minted it (S3), so an address one customer sends
another never signs the other in; the other device opens Salt Counter from the QR and the code is typed there. **The account works in a browser or the saved app**: installation is optional. A signed-in browser opens the
account normally; Account > This device keeps the optional install steps and, on an iPhone, a hand-over code for a separately
stored Home Screen app. A browser can continue using the account without installing.

**A one-time code is copied by a tap on it** (27 Dec 2026, his "the one time code tap to copy"). The three fields that show one, Sign in another
device (`#devCode`), the Home Screen guide (`#keepCode`) and Salt Admin's Show a code (`#hoC`), carry Ambient's own copy part (`data-amb-copy`): a
tap puts the eight symbols alone on the clipboard, no space and no other word, and says Code copied. With no code drawn the field carries nothing to
copy (`codeShow`). Copy the code beside each is the same copy for a keyboard, but for the Home Screen guide's, which copies the key the saved app
takes and leaves it in the address, as before; the saved app's Paste takes either.

### A yes or no is a Sheet (Phase 7d part 1, 11 Oct 2026, his decision 4)

The customer's page calls no native `confirm()`, `alert()` or `prompt()`. The three questions it asked that way, **Cancel this order**, the same
Cancel in the order limit's list, and **Withdraw** a link, each open the system's Sheet over the page (`ynOpen` in `stmt/page.js`: the scrim, the
grabber, a title, a close orb, a body and a foot), built from the page's own nodes at the root of the body, last, and given its own stacking
(`#ynScrim` 72, `.ynsheet` 73, over the system's 70 and 71), because a later place in the page is not enough to lie over the order sheet at
the limit: its scrim sat under that sheet's body until it had a number of its own. It restates what goes:

- **An order**: its mark (the product's mark with his letter, the size under it, the shape and the size read aloud, never a product word), the
  order's own word (Placed, Confirmed), its figure (goods plus delivery, as the limit's list draws it) and the day it was placed; then what is
  lost (`yn.orderLost`) and the money: `yn.orderNone` where nothing is paid, or `yn.orderPaid` with the refund where something is.
- **A link**: the day it was made, its state (Open, Waiting) and what it has done (Opened 2 times, last 19 Sep 2026), then what is lost
  (`yn.linkLost`). Its address is never repeated.
- **Two answers.** One danger action, Ambient's danger pill (`amb-pill--danger`; the accent's where the step can be taken back),
  first; a quiet pill that keeps below it. Both are full width and 44 px; the close orb is the system's.

**The Sheet only replaces the yes or no in front of the call.** The danger action closes the Sheet and runs the call the confirm let through,
with the same path, the same body (an order's cancel sends the id alone, `ridFor(id:cancel)`, the same on every retry and dropped once recorded;
a link's revoke sends `{}`) and the same ways of answering. Nothing is sent before it. The ghost, the close orb, the scrim and Escape each close
it and send nothing, and the focus goes back to the control that opened it, found again by its `data-yn` (`cancel:<id>`, `limit:<id>`,
`link:<id>`) if a redraw replaced it while the Sheet was open. Focus starts in the Sheet and Tab stays in it, both ways, a Tab from outside pulled
in; the key handler is on `document` in the capture phase and runs only while the Sheet is open, so Escape at the limit shuts this Sheet and
leaves the order sheet under it open. **A lapse of the session or a log out takes it down** (`ynShut(true)` in `lapsed()` and `lock()`), so it is
never left over the signed-out Sheet or the door. The Sheet shows the order as it stood when it was opened; the Worker is still the check on what
can be cancelled, and a refusal is said beside the control as it was.

The words are keys (`yn.*`, `num.1` to `num.10`, `sh.limit` with its `{n}` slot); the three browser questions' keys (`ord.cancelAsk`,
`ord.cancelAskPaid`, `lnk.withdrawAsk`) are gone. Salt Admin (`stmt/owner.js`) keeps its own questions, another lane's.

**The test accounts show every Sheet**: they hold more than five open orders (the limit's list and each Cancel there), an order agreed and paid
before anything moved (`ex47`, so the Sheet names a refund), and an open and a waiting link (`tools/testfix.mjs` `FEATURES`). The suite section
"Cancelling and withdrawing ask in a Sheet that says what goes" (`test/counter-confirm-sheets.mjs`, its mutations in
`test/counter-confirm-sheets.mutations.json`) drives all three controls through the generated page in jsdom, with `confirm`, `alert` and
`prompt` made to throw and count. The 44 px and both themes are measured in a real browser and recorded in the pull request.

**One word per state, and a thing's name** (Phase 7c of the Salt Admin and Counter redesign, his decision 10 of 11 Oct 2026; the shape word it drew
beside the mark went by his word of 12 Oct 2026 and came back by his yes of 27 Dec 2026, below). The page named one step four ways (Sent, Acknowledged, agreed, your yes). Now an
order is one of six words and a claim of theirs has its own. **The record's states do not move** (`placed`, `acknowledged`, `ready`, `done`,
`declined`, `cancelled`; the fold, the drafter and the order book read them); **the keys of `stmt/words.js` do not move** (S13 13.3 reads the
table by key); only the customer's words do.

| Was | Now | Key |
|---|---|---|
| Sent | **Placed** | `st.placed`, `sh.lineSent`, `sh.sent` ("Order placed") |
| Acknowledged | **Confirmed** | `st.acknowledged`, `ow.confirmed`, `news.confirmed` and `news.confirmed-credit` ("Order confirmed") |
| Not taken | **Declined** | `st.declined`, `ow.declined`, `ow.declinedWhy`, `news.declined` ("Order declined") |
| Waiting to be acknowledged | **Waiting for us to confirm** (an order placed, and a claim of theirs) | `ow.placed`, `why.placed`, `hc.placed`, `om.waiting` |
| Expected by DD Mon | **More by DD Mon** (supply, yellow with a day) | `sup.by` |
| we acknowledge / acknowledged it | we confirm / confirmed it | `deliv`, `sh.setOnConfirm`, `om.set`, `om.placedAt`, `hp.closed`, `news.pool-closed.b`, the refusals `e.payEarly`, `e.methodEarly`, `e.cancelDeclined` |

Ready to collect or deliver, Collected or Delivered, Complete and the two cancellations are as they were, and a claim of theirs still reads
Waiting for us to confirm. No value of the table, and no markup or quoted string in the page's script, holds *acknowledg*, *Not taken* or
*Expected by* (`stmt/owner.js`, Salt Admin's own page, is another lane's and keeps its own words).

**Each mark is named by its shape** (his yes of 27 Dec 2026 to the pictures of the shorter Home, over his word of 12 Oct 2026, "Remove the shapes names in the Order page, and
anywhere", under which no shape word was drawn on the Counter from that day; "and even the name of the product" stands, and stands for Salt Admin, below). A size in a row's title is
led by its shape, "Cube, 1 unit" (`bookTitle`), and so is a sentence with no mark in it (`bookUnits`); a book's heading, a legend and a card of Rewards write the name beside the mark
(`shapeName`, class `pmark__name`). A variant's own name is drawn in its coin alone and told to a reader after the shape, "Capsule Jelly 100, 4 units". A mark in a card
(`mtile`, `mtileSvg`) keeps the size alone under it, a mark inside a sentence is followed by its name and a comma
(`markHtml`, so What this pays and Still to pay read as the rows do), and a mark that only opens a note under rows already named (`markLead`) is the mark. **A reader hears the shape once** (`PSHAPE`): a title that
opens with it carries `data-named`, so the row adds no hidden word of its own; a control holding only a mark is named by its shape, never its product.
**No shape word is a product's**: Cube, Droplet, Lozenge, Capsule and Ring name nothing, and the product-word and level-word scans (v695, v704, `siteWords`)
pass them and every sentence of the new words; the suite drives that both ways. The Desk never drew a shape word and keeps its book names.

**What follows on the Desk**: `toldOf` in `src/orders.js` (`CUSTOMER_SEES`) says what they see in these words, and the restock card says More by. The
practice accounts' feature labels follow (`tools/testfix.mjs`, the pool fixture), with no new `FEATURES` line.

The suite section "One word per state, and a thing's name" (`test/counter-state-words.mjs`, its mutations in
`test/counter-state-words.mutations.json`) drives the generated page in jsdom over an order in each state and reads the text it renders (each state's
chip, sentence, steps and history, the claim, Home, the order sheet and Place), builds each banner from the real wake through the service worker, sweeps
every word the page is served for the family, and checks that every mark on every screen has its shape as the reader's name, that a shape word is
drawn only as a thing's name (a row's title, a heading, a sentence after its mark) and told once, and that none is a product's.

### Account leads with this device, and the door names the app (Phase 7d part 2, 11 Oct 2026, his yes)

**Superseded in its order, 26 Dec 2026** (the polish, below): Account now ends with this device. **Account read Messages, This device, then the statement** (`drawAccount`, `stmt/page.js`), each its own child of `#acct`, a flex column with a 28 px gap
so a part not drawn leaves none (from 1080px a grid: the card in the second column beside Messages and the statement). Every control kept its id,
data attributes, request and behaviour; only the order and the grouping moved. The install guide's heading is now an `h3` inside the card, so Account
carries one second-level heading of its own, the statement's, and no stray first-level one. Measured in a real browser at 375 and 768, Night and Tide:
the gap between the card and the statement's heading is 28 px (it was 0), Sign out sits at y 434 of 5,113 (it was 4,876 of 5,017), no sideways scroll,
every control in the card 44 px tall.

**Sign out is a tap and a tap again, on the same control.** The first tap arms it and says so in its own words (`dev.outAsk`, "Tap again to confirm",
announced because the button is `aria-live=polite`) and sends nothing; a second within four seconds (`LOCK_MS`) signs out exactly as before; left alone
it lets go by itself. Never the browser's `confirm()` (7d part 1). His own page shares the control as Back to accounts and keeps one tap.

**The door names the app**: the ring and one eyebrow line, `door.app` (Salt Counter, the one name allowed), above Sign in; his own page carries none of it. The
help line (`door.help`) is a plain sentence, nothing bold, brass or linked; the door holds no link. D3's rules are unchanged.

**While any Sheet is open the page behind it is inert** (Fable's note on #133). `behind()` reads the DOM every time (a `[role=dialog][aria-modal=true]` that is not
hidden is open) and marks everything else at the root of the body `inert` with `data-behind`; the Sheet's own wrapper or scrim and body stay live, and a yes or no
over the order sheet shuts that sheet too. It is never a held flag, so no way of closing a Sheet can leave the page shut: every open and every close of the eight
Sheets calls it (the pay Sheet at both its openings, an order's Pay and the return from the bank), a close before focus goes back, and a lapse or a log out reaches it
through the closes they already make. A page that was shut by something else (Home's greyed stages) is left alone, since only `data-behind` is taken back. His page draws
Sheets of its own and is left as it was. **The yes or no's danger action is guarded**: its handler returns unless its own Sheet is still the open one, so a second tap
or a stale button cannot send a cancel twice. A device that has not chosen a look is asked at its first sign-in, so a test that reads `[inert]` stores a look first.

**Every Sheet gives the focus back to the control that opened it, through one road** (13 Oct 2026, the stress run's cosmetic finding; `test/counter-stress-fixes.mjs`, its
mutations in `test/counter-stress-fixes.mutations.json`): `focusBack(from, again)`, after `behind()`, focuses the opener, or, if a redraw replaced it, the control
`again` finds (`backFind(key)`: the control carries `data-back`, as the yes or no's opener carries `data-yn`). The order sheet, the yes or no, the pay Sheet (Home's Pay
`pay:now`, the overdue Pay `pay:od`, an order's `pay:<id>`), the signed-out Sheet (to Sign in on the bar), the bell, the look Sheet, the thread and Sign in another device
(`dev:another`, whose list is drawn again as it closes, so `drawDev` hands the focus to the new button) all end there. A lock, a sign-in done or another account passes
`quiet` (`=== true`; a close wired straight to an event gets the event and is not quiet) so focus is not sent to a page that is leaving. **A Pay radio chosen by the
keyboard keeps the focus**: `drawPay` rebuilds the sheet, so it reads the radio that holds focus (its name and value) before it clears the body and focuses the matching
one after. **The yes or no over the New order sheet closes alone** (`ynKeys` stops Escape, `ynOpen` shuts any question already open first): the stress run's "did not
close" on Cancel this order there was its runner counting the order sheet, which correctly stays beneath, as a Sheet that would not close; the page was not changed for it.

**Back closes the top Sheet** (13 Oct 2026, his yes: "Yes, Back closes the sheet"; stress triage R4; `test/counter-back-sheet.mjs`, its mutations in
`test/counter-back-sheet.mutations.json`). Opening a Sheet pushes one history entry at the same address (no new hash), marked in its state (`{sheet:n}`, n the depth), through
`bkOpen(name, close)` beside `behind()`; Back (a phone's button, a browser's swipe) is a `popstate` onto the entry below, which closes the top Sheet only through that Sheet's
own close, so the draft stays and the focus goes back to the opener by `focusBack`. A close that refuses is refused for Back too: the order sheet while Place is on its way
(`sheetDismiss` returns `false`), and the entry is pushed again. A Sheet closed by its own controls (the orb, the scrim, Escape, Keep it, an answer, a lapse or a lock) calls
`bkDrop(name)`, and the entry it pushed is given back by one `history.go(-n)` made once the current work is done (`bkOwe`, `bkGo`): a Sheet opened straight after a close takes
the entry over (the question opened twice, the signed-out Sheet a lapse draws after the order sheet it shuts), and Sheets that come down together go back once. After any open
and close the page is at the entry it was at and one Back leaves as it would have without the Sheet; the entry that was left is a forward entry (the history's length is one
more until the next push), and a Forward onto it is stepped off at once. A page that loads on an entry still marked (a reload with a Sheet open) clears the mark. **NOTHING IS
PUSHED AT AN ADDRESS THAT CARRIES A KEY OR A TOKEN** (`bkClean`): the path must be `/` or `/app` and the hash empty, a place, `#thread` or an order (`#o=<id>`, or `#o=<id>/<part>` since 11 Dec 2026), so `/s#<token>`,
`/app#<key>`, `/app#qr.<key>`, `/app#code` and anything else the hand-over or link road reads push nothing, and a Sheet there closes by its own controls alone (no entry was
pushed, so none is given back). Every Sheet the customer's page draws has a way out of its own (the orb, the scrim, Escape or a button), so none is left that Back cannot
close; the signed-out Sheet a lapse draws closes on Back too, and the page keeps its Continue line on the bar. The one Sheet whose own controls refuse is the order sheet while
Place is on its way, and Back is held to the same. A browser that skips a history entry pushed before the person has touched the page (Chrome's history manipulation
intervention) would let Back pass over a Sheet drawn on an untouched page, such as a lapse on a page left open (unverified: the test browser's Back ignores it). Salt Admin pushes nothing (`bkOpen` returns for `OWNER`, and the
`popstate` listener is the customer's alone), and the guest board, the shut page and the 404 run no script.

The suite section "Account leads with this device, and the door names the app" (`test/counter-account-door.mjs`, its mutations in
`test/counter-account-door.mutations.json`) drives all of it through the generated page in jsdom.

### Counter Batch A: the point, the order's own screen, Home and Account (18 Oct 2026, his "all recommended")

- **Collection points.** His list is Counter KV `maker:points`, edited on Salt Admin under Shop > Hours (`points.*` above). A collect
  Ready names its point (with two points or more it asks which; with one it sends that one in the tap, 19 Dec 2026) and is refused without one; a delivery needs none. The point is copied onto the order (`point`, `pointAt`), so a
  later edit of the list moves no order. Change point, while the order waits with goods owed, writes a `point` event ("point moved to A3"),
  wakes the customer (`point-moved`) and shows in their history as "We moved your collection point to Point A3". The customer is given
  `pointAt` only while the order waits ready to collect with goods still owed; the five Desk roads never carry it.
- **Orders** (16 Nov 2026, the move to Ambient) are the system's Rows, the same row as Home's (hRow, hSub: the book's mark thumb, the size, its state as a word and why it is here, the day and the figure; an order that can be ordered again is a row with Order again in its trail), under the system's four counted Filters, All, Open, To pay and Done, and a line saying what is to pay across them. The place is the shell's split of panes from 960px (#pOrder is the split, panes only while Orders is on show): the list first, the open order second, and with none open the lead and New order. An empty view is one sentence and one way on.
- **The rating** is the system's Rating (ieldset.amb-rating, five radios, each star 44px), once, then its five marks and Rated n of 5; a star's change sends what a star's tap always sent ({stars, rid}).
- **The shared order card** (oBandOf, oStepsOf, oBillOf, oThreadOf, oComposerOf, ubble) is drawn once for both readers in the system's Steps, read-only Settings, Thread and Compose; his side adds its parts in stmt/owner.js until it is redrawn. Pay is the record's Foot; the Message button went (the composer stands in view on every order); History is the system's Journal, the newest first. Earlier by month reads the live statement's own cells and draws Rows; the statement's markup (.salt-lines__row with data-m, data-d, data-g, data-dv, data-b) is what the statement's re-seal must keep, or arlierLines and arlierRow follow it.
- **An order's own screen** is a band (an "Order" eyebrow, a short reference derived from the id such as R9MB-7AK, the state as its heading,
  the mark, how it goes and, while it waits at a point, the point and its pin), the steps marked with their moments and Next, a receipt with
  one Paid row a payment, the composer in view on every stage (16 Nov 2026: the Message button went), and Details (ordered at, way, window, point, reference). Salt Admin shows the same reference.
- **A state is a word** (16 Nov 2026: the glyph before it went with the recipes): a Row says it as the first word of its second line, positive once confirmed, with them or complete, and the band's Chip carries a dot, warn while ready and not yet with them.
- **Home**: the Today card first (the time in Kuala Lumpur, Open until or Closed and when it opens off `/hours`, and the notice turning a line
  every six seconds with Pause; under reduced motion every line stands). Since 22 Nov 2026 Open or Closed and its time stand in the status row; the
  card keeps what that means for an order under a bold head of its own, Open or Closed as the notice's title, "Order now and we confirm it today."
  or "You can still order; we confirm it when we open." (20 Dec 2026: the line had stood headless above Notice, its "then" pointing to nothing). To pay now and the overdue gate still lead, then Needs you and Coming
  up. Their latest open order was one element of its own, a pill over the App bar, then a mini bar, until 27 Dec 2026 (now a row, below). An associate sees the nearest reward with its meter, in the card's words, never a level and never the units to
  go (a margin figure the card does not carry). This year counts this year's lines of the live statement, each mark's units on their own and a
  bar a month, a cancelled line not counted.
- **Account** opens on the glance: To pay now at Home's own figure with its due word and a link to its order, the thread, and the statement up
  to date as at its moment. Nothing in it names a roster code.
- **From 1080px** the rail is titled Salt Counter and says "Signed in as" with the username; the customer's Desk bar is gone.

### The polish of 26 Dec 2026: each place opens on its purpose (his "Yes. Begin with all as recommended")

What holds now, over the older lines of this part where they differ. The items are C1 to C7 of the polish's checklist.

- **One bar over the tabs on Home** held the Pay or the latest open order under 960px until 27 Dec 2026, when both went into the page (the next part): nothing stands over the tabs.
- **Open is said once**, over the title under 960px (the hero's kicker, `#cKick`, the status row's own words) and in the bar from 960px. The Today card's sentence has no
  head: "Order now and we confirm it today." or "You can still order; we confirm it when we open.", each naming its own moment, which is what the head of 20 Dec 2026 was for.
- **The username stands on Account alone**, the last row of the glance ("Signed in as"), where every place repeated it. The bell, when it asks, stands at the title's end.
- **Shop**: one line heads the list, the stamp and "Delivery is extra."; a tap opens how it is charged, when they are told and that cancelling then costs nothing
  (`.prfold`, the delivery sentence whole). A book's card is led by its price (the figure, the size it is for, their usual), then the stepper and Add on one row, then Prices
  by size. Two across from 720px, the cards of a row one height.
- **Orders leads with what is owed**: the figure, "to pay on N orders", and New order at the end of the line; with nothing owed it says so. How ordering goes is said only to
  who has no order yet. With no order open the list has the whole width; opening one gives the two panes.
- **The Pay sheet says the figure in its title and on the row that copies it**, nowhere else; what it is for is a line under the title.
- **Account runs** the glance, the statement, Help, then This device (it led with the device from 11 Oct 2026); from 960px the device is the second column. A value and what
  qualifies it are two lines ("100.00", "Due now"; "Up to date", "As at ...").
- **An upright tablet** has Home's two columns (`footPlace` turns at 720px, the Pay's place at 960px).
- Salt Admin's half of the same polish is its own list (`docs/DESIGN.md`); nothing here changes a route, a body, a price or what is sent. Checks: `test/counter-polish.mjs`.


### Home in four parts (27 Dec 2026, his yes to the picture)

A week's count said what Home was used for: paying, ordering, asking. So Home leads with those and folds the rest.

- **The order of it** (`#pHome`, two stacks): the notice, To pay now, Needs you, Order, Messages; then More (`#hMore`), which holds Coming up, How was your order, Availability, Group
  order, the reward and This year (`HMORE`). `morePlace` puts those six under More's one shut head in one column, and straight into the second stack with no fold from two columns
  (720px where the height is 640 or more, always from 960). The head names what it holds and how many wait there; a part with nothing is not named, and with none the head goes.
- **To pay now** is the figure, one line and one Pay (`payLine`, `payNowBtn`). The line names the one thing due and its day, or says how many and when the first is due, an overdue one first
  and in the loss colour; then what they sent that is off the figure already, and what paying in time keeps (`late.keep`). More sent than the lines carry is said whole below, never twice (`sentPast`).
- **Needs you** has no heading for the eye and a chevron a row: a reply, goods to collect with their point, goods with them unpaid. With none of those, their latest open order
  stands there with how far it has come (`homeLead`), and Coming up holds the others.
- **Order** is the newest size they can order again, with its Order again, then Something else, which opens Shop. A new account has its list's first sizes in place of both.
  When an order would be confirmed is said under Something else while the Counter is open (`todaySay`), and by the notice when it is shut or that row is not drawn: once either way.
- **Salt Admin has no twin of it.** Its Home is Now, a queue of his to answer, which this does not touch; what a customer sees is under Order for them and View as them.
- Tests: `test/home-pay-foot.mjs` (To pay now), `test/counter-fable-fixes.mjs` (the two stacks and More), `test/counter-b-start.mjs`, `test/counter-b-again.mjs` and `test/counter-home.mjs`.

### Counter Batch B: the basket, Order again, the way on Prices, the start tiles (his answers of 18 Oct 2026)

- **The way on Prices.** Under the stamp one line says how the next order reaches them, "Delivering to {place}" or "Collecting", with Change
  opening the order sheet at How it reaches you. It is `wayNow()`, the one read the sheet opens on too: what was chosen in a sheet on this page,
  else the newest order's way and place. No line before a first order; no Change under the overdue gate; nothing while prices are hidden.
- **Home's start tiles** (I will collect, Deliver to me) went on 27 Dec 2026: Something else, under Order again, opens Shop, and the sheet asks the way. None under the
  overdue gate or with nothing priced; greyed and inert on a locked account.
- **Order again** (`oAgainOk`): only an order handed over in full whose size is still on their list, never a withdrawn, declined or group
  order, nothing under the gate. A Pill and "{rm} today, same size, delivered" (or ", to collect") on the order's screen, a ghost beside its card in the list
  (`data-wrap` holds the pair; the card keeps `data-row`), and Home's one row by the same rule. A tap opens the existing check: one line at
  today's figure off the list, a fresh rid, no sheet id, no note, and no day, window or sheet id from an earlier sheet.
- **The basket.** A + beside each size on Prices; taps on one mark SUM into one line priced at the summed amount's own figure (two taps on 5
  units are 10 units at the 10-unit figure). A + greys where the sum has no price; with five orders open every + greys and the limit is said.
  The count beside a size is its taps; minus takes one off; Remove takes the mark out. The bar (a foot above the App bar on a phone, a card
  from 1080px) adds the list's figures for the goods alone, delivery his at confirmation, and Review copies the priced lines into the sheet
  and opens its check: one order a line, each its own rid, two or more under one sheet id, which counts once. A change in that sheet writes
  back to the basket; Remove on the check takes a line out while nothing is placed. It is page memory: lost on a reload and at sign-out.
- **Sent forgets what was placed** on every road (his answer 3, reversing V4b's keep): the next sheet does not offer a size just placed.

### A spot made simple, Shop, and the way always asked (11 Nov 2026)

- His word: "either enter their address (plain text or using links), or use exact location (GPS), and a label. That is it." Add a spot asks a
  **Name** (plain words, grey suggestion Home, Shop or Work, 2 to 24) and an **Address** (typed, 5 to 200, or a map link pasted into the same field,
  read by `pinRead`) **or Use my location**; a point taken stands in the address's place with Remove. No preset names, floor or unit, area, place
  search or Save box: a spot is kept by itself (three at most), or for this order alone on Order as them or when the store cannot be read. The name
  is the order's `place`, in the clear; the address is sealed (`salt-pin v1`, `{addr, src: 'addr', label}`) and read on the Desk and Salt Admin after
  the one unlock (Name, Address, Maps searching the words), never filed or measured. A spot kept before this day is read back with its floor and
  area as its address. Order is named **Shop** (`place.prices`); **every new order asks collect or deliver** (`formMiss`, `sh.whyWay`), Sent
  forgets the way, and Order again is the answer. Sections "Counter Batch C: spots on the phone" and "Shop and Orders".

### Where it is going, easy and hard to miss (21 Dec 2026)

- His word: the delivery's location (their phone's, or an address search later) will be a compulsory input of ordering by delivery, so it must be
  easy, not easily missed, and never only an error. **His pick of 22 Dec 2026, "Ask now, require with search"**: a typed address still goes through
  for him to place; the point becomes required once address search reaches the Counter (then `formMiss` refuses a delivery whose spot has no `pt`).
- Where to carries **Choose one** while no spot is picked and says why it is asked (`sh.whereNeed`, delivery is charged by distance). **Use my
  location is the filled pill while nothing is picked** and goes quiet once a spot is, so Review stays the one filled control; Review with no spot
  takes them to it (`sp.why`, focus `.ospots input,#spHere,#spAdd`). A saved spot with its address alone says `address only` on its row and,
  picked, how to make it exact (`sp.addPt`).
- **A refusal is never the end.** `geoRead` tells a page told no (`denied`, code 1) from a phone that could not place itself (`off`, codes 2 and 3)
  and from twenty seconds with no answer at all (`wait`: the phone's question most likely still open, since a read's own `timeout` leaves the
  question out); after `wait` the answer, when it comes, still lands, so an Allow tapped late fills the spot in. The sheet says which, then this
  device's own way to put it right, from the device engine (`engine/device.mjs` `locateWay` and `locateOff`; the Counter's words `loc.<code>`,
  Salt Admin's `LOCATE`). Each way names the layer under it too: iOS's Location Services and Safari's own per-site setting, Android's app
  permission and Location switch, the computer's own location setting; a Home Screen app on an iPhone (`iosApp`) is not sent to an address bar
  it has not. The device a line names is the engine's reading that chose it (`devLoc`, so a Galaxy tablet asking for the desktop site is told
  its tablet's steps). **Type the address or a map link** stands under it, in Add a spot's place, opening a new spot. A browser with no
  location says so at once.
- **A rough point** (a phone's fix wider than 300 m: Precise Location off on iOS, Chrome's Approximate or the app switch on Android, or a
  computer) is kept and said rough on its row (`sp.rough`, "within about 2.5 km", metres under a kilometre) and under it, with this device's
  switch that makes it exact (`locatePrecise`: `preciseIosSafari`, `preciseIos`, `precisePhone`, `preciseDesk`, an app's browser `inapp`). The
  spot's editor says the same, with Use my location again beside Remove (a refusal after it points at Remove, since no field is drawn). Salt
  Admin's Charge by distance to such a spot says "their phone placed it only roughly, within about ..."; its Delivery address says so too and
  offers no File as their place, where every later order would measure to it as their door. His own fix still counts as rough past 1 km
  (`HERE_ROUGH_M`), as since v1630.
- **An answer lands only where it was asked.** The delivery's read moves on (`hereTurn`) when a spot is picked, a spot's editor opens or a sheet
  opens, and is let go for good once it finds the sheet off the form or off Deliver, a silence (`wait`) on the check included, so an Allow tapped
  after Change never replaces the spot picked. The editor's read (`pinTurn`) moves on when another editor or sheet opens, its point is removed,
  or they type or paste in the address field (what they gave is their choice). A refusal said on the delivery goes once a spot's editor opens.
- An amendment that turns Collect into Deliver asks its area only, since a change carries no spot (`decideReplace` takes no pin): it says to
  send a map link in Messages, or that we ask at confirmation (`sh.amendNoPt`). A spot on a change is the Worker's, still to do. Order as them
  offers no location in the spot's editor either, and its line waiting for a spot says none (`sp.whyThem`).
- Salt Admin: Charge by distance, refused by his phone, measures from his base, says the phone did not share, and adds his device's way to allow
  it; twenty seconds with no answer says so too. His place field's Use my location says the same way on a refusal (a computer's own line alone).
- Tests: `test/delivery-pin.mjs` R1 to R12, H1, H1b, H3, M4, L3, L3b, B1, W1, W2, T1; `test/device-ways.mjs` L1, L2, W5, C1;
  `test/admin-fee-distance.mjs`; `test/admin-place.mjs` U5b; `test/counter-c-spots.mjs` 14; `test/order-as-them-page.mjs` B12b, B12c;
  `test/order-why-plain.mjs` W4.

### Where to leave it, and what a delivery costs (29 Dec 2026)

- His word: "Make sure Salt Counter users know when they put for delivery, they have to include where exactly to leave the delivered order, if not
  seen in person. Then the cost of purchase, is the quoted price + delivery charge (which is RM2/km, but 1.5x higher during peak hours), from where I
  am. Salt Admin, shall be allowed to use my location always." His answers: peak is weekdays 07:00 to 10:00 and 17:00 to 20:00; the distance is one way.
- **Where to leave it** (`leaveField`, `#oLeave`) stands under the spots on every new delivery of theirs, and Review waits for it (`sh.whyLeave`, two
  letters or more, 140 at most). It is kept with the saved spot on this phone at Review, so it is typed once a spot, and a spot never takes the line of
  the one picked before it. On the check it is `sh.leaveRow`. It says as much of a door as the address, so **it is sealed inside the pin** (`leave`),
  never in the clear: only Salt Admin's Delivery address says it, after the unlock ("Not said: ask them in Messages" on a pin without one), and the
  staff page, which opens no pin, never does. Order as them asks it and does not wait for it; a change carries no pin, so `sh.amendNoPt` asks for it in
  Messages. `PIN_MAX` is 6,144: the longest name, address and line at three bytes a letter.
- **The charge has one home, `stmt/fee.js`** (`FEE`, `feePeakFor`, `feeOf`): 2 a km one way, 3 at peak, by road, to 0.50. An order for a window is at
  peak if any part of the window inside the Counter's hours is; ASAP goes by the moment he agrees. The words a customer reads (`deliv`,
  `help.delivA`, `sh.plusDeliv`) say those figures, and the suite holds them to `FEE`. The figure itself is told when he confirms, as before, so
  neither side's location is shown to the other. `RULES.delivery`'s `rmPerKm`, `trips`, `roundTo`, `minRm` and `maxRm` are read by nothing since; its
  `roadFactor` still is. The review read carries the Counter's hours (`hours`), so a window is judged alike whichever screen he came from.
- **Salt Admin measures by itself** (`distWrap._auto`): a placed delivery's card, open with the vault unlocked and no charge chosen, reads where he is
  and fills the charge with no tap, between two exact points only (his fix to 300 m; never their area or a spot placed roughly, which wait for the
  button). It never fills from his base by itself, never over a charge of his own, and measures again after ten minutes or a changed address; the
  same figure leaves Agree standing. A link of theirs is measured to as soon as it opens, one that names only a plus code included, and one that would not
  open fills the charge when it later does; one that shows only an area or a street (`near`, `docs/DESK.md`, One place field) waits for the button, whose
  line then says about and why, and is never offered for filing. A point their phone read off a link is read off it again on Salt Admin (`adSpotOpen`), so a
  spot sealed before this is judged alike. Agree tapped on an older measurement, or on one whose figures failed, measures first. The charge follows the
  window he answers with, and where peak began or ended since, the tap on Agree sends nothing and shows the new charge first (`feeMoved`). A page cannot grant itself the location: his phone asks once, and he allows it.
- Tests: `test/admin-fee-distance.mjs`; `test/counter-c-spots.mjs` 15 to 18; `test/counter-c-pin-seal.mjs` 2b, 6; `test/admin-ac-spot.mjs` 3b, 5b;
  `test/bundled-page.mjs` 4; the hours on the read, `test/admin-trips.mjs`.

### Links in messages and locations (27 Dec 2026, his "I want location to allow link embed and link in messages are shortened and hyperlinked")

- **One reading, `engine/links.mjs`**, carried to `stmt/links.js` by `tools/linksite.mjs --sync` and into each page's script as its own source
  (`LINKS_JS` in `stmt/page.js`). The book, both relays, Salt Counter, Salt Admin and the staff page read a link nowhere else.
- **Said short, whole behind.** A link is http, https or www; it is said by its true site and the start of its path, 24 letters at most, and opens the
  whole address in a new tab with no referrer. No shortening service is asked, so nobody else learns of a customer's link. A long site keeps its end,
  which says whose it is. An address carrying a name or a password, any other scheme and a bare host stay words.
- **A link is never cut.** A message is still 200 letters, a link counting as 24 of them however long, and nothing passes 1,000 (`clip`, `fits`); before,
  a full Maps link was cut at 200 and opened nothing. The page's boxes hold to it as they are typed in (`hold`, in place of `maxlength`), the relays ask
  `fits`, and `cleanMsg` holds what the book keeps. A quote, a list's last line, Home's row and his banner say the link short (`plain`).
- **A map link draws one card** under the words: the place its address names, else Location, and which map it opens (Google Maps, Waze, Apple Maps, by
  the map's own host). It is read from the address alone: hard rule 4 lets the page fetch nothing, so there is no picture and no title off the site.
- A line with a link is a paragraph, since a link cannot be tapped inside a button; the button last in it opens its acts (Ambient's `amb-msg__open`), as
  a tap on its plain words does. Copy and Edit take the whole message.
- **A location.** A map link pasted in Add a spot is a row naming the place that opens it, there and under the spot picked; a point alone opens the
  phone's map. The link goes with the point, inside the seal (`pt.url`), never in the clear. Salt Admin, after the one unlock, says the Place and offers
  Their link beside Maps, and a map link pasted in any of its place fields draws the same row (data-act `<field>.map`). A spot sealed before has no link
  and reads as it did.
- **Its plus code** (30 Dec 2026, his word: "When they give a link ... auto get the plus code"). An opened spot with a point says Plus code, with Copy the
  plus code under it (`spot.plus`): ten digits worked out on the page from the point. In Kuala Lumpur, Putrajaya and Selangor within 0.4 degrees of the city it
  is said short, with the town the link itself names where its code is that very one, else the point's district and state (`makerGeo.town`); anywhere else
  whole, since a short code opens rightly only near the town beside it. A full Google link their phone could not read,
  kept whole as the address, is opened as a short one is. How a link with no figures gets its point: `docs/DESK.md`, One place field.
- Tests: `test/chat-links.mjs`; `test/admin-ac-spot.mjs` 13.

### Counter Batch C: saved spots, the sealed name and unit, the confirm time, Help, the sliders (his answers of 20 Oct 2026)

- **Saved spots** (item 18; his answers 3, 4, 12 and 13). A delivery's Where to is the spots kept on this phone for this account, localStorage
  `salt-spots:<username>`, three at most: a name (Shop, Store, Warehouse or typed, 24), the area words (60), a floor or unit (40) and, if
  shared, the exact point. **The sheet opens with none picked and Review waits** ("Pick where it is going, or add a spot."), so no last place is
  filled in, and Order again (Home's row and the order's own) opens the form at its size and way. Add a spot and Edit open the sheet's `spot`
  step; the area is required, a unit never stands in for it. Save on this phone off makes a spot for this order alone, stored nowhere. Remove
  drops one with no confirm; **Log out keeps them**; a new phone starts with none. A store that throws leaves the old sheet: the area field and
  the exact spot. Nothing of a spot is sent in the clear but its area words, which travel as `place` as before.
- **The seal carries the name and unit** (P6). `pinOf` builds what Place seals to the slip key under `salt-pin v1`: the point with `label`
  and `unit` beside it; a unit with no point as `{label?, unit, src: 'unit'}`; a spot with neither seals nothing. Cut on the phone, so the
  Worker's `pinShape` and `PIN_MAX` hold unchanged; an amendment still names no spot. The list asks for the slip key as it draws. The check
  and the order's Details read **Spot or unit: Sealed**, since the Worker cannot tell a point from a unit. The Desk opens it after the one
  unlock: the card names "Shop · Unit 12A" before the point's line; a unit alone says so, measures no fee and is never counted as a place to
  file (the Desk files no spot since 20 Dec 2026, item 4 step C; Salt Admin does). Salt Admin opens it too (his answer of 20 Oct 2026, reversing "Open it on the Desk"): the order
  card's **Delivery address**, a Sealed chip and Unlock until the one unlock, then the Address (the spot's name), its floor or unit and Maps at the point (a unit alone
  has none), read through `GET /all/maker/pins/<username>/<id>` off the Counter's own store with `readPin(..., keep = false)`, so his
  look never keeps a finished delivery's spot past its 30 days; the opened part carries `data-maker-pin` and the lock takes it off. A
  practice order's spot is never filed, so it offers nothing. Filing it as their place stays on the Desk.
- **The confirm time** (item 19, P3 and P4). `stmt/confirm.js` `confirmWithin`: the median, Place to his first Accept, of his last 30
  confirmations made in Counter hours (the weekly hours as they stand, the manual switch left out), the time between counted in open minutes
  alone from 20 Oct 2026 (his answer; `stmt/hours.js` `openMinutes`, so a closed night between a late Place and a morning Accept is not
  counted, and Salt Admin's waited meter counts the same way), up to the next quarter hour, 15 minutes
  at least; an order sent as an offer, with a price, a group order or a test account's is left out, and a replacement is measured from the
  root of its chain. Filed hourly at KV `confirm:within` (`{mins, n, at}`) by the site's cron and carried on `GET /hours` as `confirm`
  while under three hours old. A placed order with no price says "Usually confirmed within **45 min**. Measured from our last 30 orders, not
  a promise." only while the Counter is open and 10 to 30 were measured; while closed, "We confirm when the Counter opens. Opens at **09:00**,
  21 Oct 2026."; with no hours read, the plain placed line.
- **Help** (item 17, P2): under Account after This device, four questions as he approved them (paying, delivery, collecting, changing an
  order), each a row closed until tapped, 44px with its chevron. Not on his own page.

### Failures and public pages on brand (Phase 7d part 4, 12 Oct 2026, his yes of 11 Oct)

**A read that fails says when the page last read.** After the orders' read has worked once (`readAt`, stamped by `loadOrders` on a good answer), a read that
fails, being offline or one the site refused, leads Home with `read.since`, "Not updated since 10:42" (Kuala Lumpur, 24 hours; the day as DD Mon once the
last read was not today, by the Kuala Lumpur calendar), in place of the figure and the overdue sentence, and the pay foot, which holds the same figure,
goes with it (`staleNow`, `staleNode`, `payHeadNode`, `payFootNode`). The time is the last GOOD read's, never the latest try. The next good read clears the
line and brings the figure and its Pay back. A page that has not yet read once has nothing to date and keeps its figure and the orders' own line (`ord.unread`,
with Try again). Sign-out and a new sign-in forget the time. The test accounts need no case: it is not data, so `FEATURES` asks for none (airplane mode shows
it). `test/counter-offline-line.mjs`, its mutations in `test/counter-offline-line.mutations.json`.

**The maintenance page is the Counter's frame** (`stmt/maintenance.js`, which imports `stmt/words.js` and nothing else; `src/maintenance.js` is the Desk's,
a plain page with the same words). The app's ring inline over a heading (`maint.h`) and one sentence, Tide (the page runs no script), under the same closed
policy, `default-src 'none'; style-src 'unsafe-inline'`, so no face, image or script loads. The sentence is read from `MAINTENANCE_UNTIL` in Kuala Lumpur
(`backWords`): `maint.at`, "Back at 14:30", or `maint.on`, "Back on 13 Oct 2026 at 00:01" once that is not today there; a moment past the minute is
rounded up, so the page never promises a time before the guard lifts. `MAINTENANCE_TEXT`, when set, still replaces the sentence, trimmed and escaped. The old
default sentence is retired. The answer is unchanged: 503, `retry-after`, `no-store`, JSON for a request that is not HTML, the machine routes in `MACHINE` passing.
`test/counter-maintenance.mjs`, its mutations in `test/counter-maintenance.mutations.json`; the guard's own section is "Maintenance guard on both Workers".

**His maintenance switch** (17 Nov 2026, his word: one control on Salt Admin to put the Counter on and off maintenance at once, asking when it is back).
Shop > Hours carries a Maintenance group under Now: one Switch, Under maintenance. Turned on it asks Back at (a day and a time, Kuala Lumpur) and Put it
on sends `{until}` to `/all/maker/maintenance`, which files `{until}` (rounded up to the minute, no milliseconds, later than now,
`maintSet` in `stmt/maintenance.js`) on Counter KV `maint`, lapsing a day after; turned off it sends `{off: true}` and the key goes. No deploy and no
Desk hop: the Worker reads `maint` (`switchOf`) for every request but `/all`, the machine routes and the test surface's own roads. **IT IS A NOTICE AND A
SIGN-IN STOP, NOT A BLOCK** (his word of 18 Nov 2026: "they cannot sign in and notice is put outside, rather than complete block of the worker"); only
`MAINTENANCE_UNTIL`, set by a deploy, is the complete block, and it ignores the switch. Under the switch: (1) the door pages (`/`, `/app`, `/admin`, `/s`, `/s/<token>`) are served
as ever and the door and the link page carry the notice, Under maintenance with the maintenance page's "Back at ..." (`landingPage`'s `maint`); (2) no customer
signs in: `/open` (said only to a right password), `/remember/open`, `/passkey/open`, `/open-link` (the link is not spent, read by peek), `/handover/open` (the code
or key is read, not spent, `burnHandover`'s `keep`) and `POST /handover` answer the refusal `maint` (503, `e.maint`, `vars.back`), which the page shows as the notice
(`maintBack`, `maintNote`); an admin account (`adminTier` on its published record) signs in as normal, and `/admin`, `/admin/enter` and `/all` are untouched, his
`/open` override too; (3) a customer already signed in is left in: reads answer as usual and `GET /account` and `/account/stamp` carry `maint: true`, every write on a session
road (`handleCustomer`, `/my/refs`, `/my/joins`, `POST /handover`, a join request) is refused `maint` except Log out, and the page, told by the field, makes every control do nothing
and says nothing (`maintSet`: capture-phase listeners that swallow a tap, key, change and submit, not `inert`, which would stop Ambient's inner scroll), giving
them back when the field is gone; Log out is a control and does nothing too; (4) guest links, the service worker, manifest and icons are as ever. `MAINT_SW` in
`stmt/worker.js` carries the switch's time on the request. The hours read carries it as `maint`, so the bar's chip says Maintenance and Needs you carries its FYI card (`w:maint`) while it stands.
A switch that cannot be read (KV failing) is read as on for a minute (18 Nov 2026). **No customer is woken while it stands** (his word of 18 Nov 2026): the hourly cron sends no chase, rating ask or
reminder under the switch or `MAINTENANCE_UNTIL`, and marks nothing, so the first slot after it lifts wakes as usual. KV is read at the edge, so a phone elsewhere may take up to a minute to see a change. `test/admin-maintenance.mjs`, its mutations in `test/admin-maintenance.mutations.json`.

**The shut page and the site's 404 stand on one Ambient shell in Slate** (`onePage` in `stmt/page.js`: a hero holding one `h1` and one line, from
`shut.*` and `nf.*` in the table; the ring over them went on 16 Nov 2026 with the door's, see Place E below). Both follow the device and run no script, under the guest board's policy (`guestHtml`: `default-src 'none'`, styles by nonce,
`script-src 'none'`). **Every shut id still answers ONE page**, byte for byte the same but its nonce, status 404. The 404 is the plain `Not found` only for a request
that does not ask for a page: `notFound()` marks its answer, and the Worker's door (the last lines of `stmt/worker.js`) swaps a marked answer for `lost()`, the
styled page, when the request's Accept names `text/html` (a browser's address bar). A page's own fetch, a machine and a route that answers a 404 of its own in JSON keep
what they had. The 404 says one thing and echoes nothing of the path or the query; an unknown path past the `/all` check is the same 404 as any other. Neither page
names the app, a product, a shape or a level, in what it says or in its source. `test/counter-shut-404.mjs`, its mutations in `test/counter-shut-404.mutations.json`;
the shut kinds themselves are also held by "S8 8.2".

## The price list and the order book (06 Sep 2026, his instruction)

Three things sit behind the one password since v499: the statements, a **price list** for
the week, and an **order**. The page shows them in PLACES once the password has opened the record (S7 7.1, his
D11 of 24 Sep 2026; three tabs and a fourth until then): **Home**, which opens first, **Prices**, **Orders**, **Account**
(the statement and This device, whose Sign out is the one Log out) and **Rewards** for an associate. They sit on the system's App bar
at the foot of a phone and on its rail from 1080px. **Under 1080px the frame is equal** (his C2 of 28 Sep 2026): 16px on
every side, each safe area added, the App bar cleared by the same 16px, Home's sections one 24px gap apart and no row's
margin left after a list; Salt Admin's shell takes the same frame, its rule placed after the shell's own, which would
otherwise win. A place keeps its tab's id (`stmt`, `order`, `card`) and has an
address (`#home`, `#prices`, `#orders`, `#account`, `#rewards`): a tap writes it, over an empty address or a place's
and never over a key, and a sign-in opens the place it names once. `placeShow` is the one road between them; a
banner's `#o=<id>` still opens Orders at that order. **Home** reads To pay now (S6 6.2, `drawPayHead`; since pay terms
V2 of 28 Sep 2026 an INVOICE, `nowOf`: a line for each order at Ready still owing, read off the order itself so it is due
the moment he taps Ready, and a line for each sealed part no order at Ready accounts for, in `claimAlloc`'s order (goods
out oldest first, then the orders at Ready with nothing handed over), then Less sent, what was sent on those lines or
against the account, spread in that order; the figure is the Total and its one filled Pay opens the pay sheet on the same
invoice, drawn whole there with each line's rate, when, goods, delivery and paid, then the totals. Home draws a line a
row with its due in a word or three, his "less words, but maximum impact", until 27 Dec 2026. **Home leads with the one action** (Phase 7a,
his yes of 11 Oct 2026; since 27 Dec 2026 in the page and no longer a foot): the figure, one line (`payLine`) and its one filled Pay (`payNowBtn`),
straight under each other in `#payHead`; the rows are the pay sheet's What this pays. Where no Pay is drawn, with everything sent or in his read-only
view, no sheet can show them, so the rows stand there (`invHome`), three of them and the rest behind "N more" (`inv.more`, `invMore`, its open state kept across
redraws). At a closing stage To pay now is not greyed, since it is the one thing left live. Over the line the overdue amount first, the
hold reading the sealed parts alone, so an order at Ready is due and never overdue; Orders is then the payment page),
Needs you (a reply not yet shown on this device, goods ready to collect, goods with them unpaid) and Coming up (an order
agreed or sent and not handed over, an order at Ready still owing excepted while its row is drawn above, then any sealed part no order accounts for,
`comingParts`) and **Order again** (S7 7.4): the newest size, way and place they have
ordered, while the size is on their list, at today's price, whose tap opens the check with them, so the second tap places
it; a new account is offered its list's first sizes, and nothing is offered over the line. A new account opens on Welcome
and "Nothing on your account yet". Nothing about the statements changed.

**THE CUSTOMER SEES NO LEVEL** (S4 4.10, his D11 of 24 Sep 2026, reversing v659's "a very subtle tier
level, in symbol and colour"). Prices drew a glyph in the level's colour beside each product (`MARK`, v659
to S4); it is gone, and nothing on the page reads a level. There are no price levels since 18 Oct 2026, and the
sealed list carries none: a customer is quoted the Median Price lifted by their %, which the page never names. **Nor their own rate, nor a word that prices differ between customers** (his instruction of 27 Sep
2026): a product's pane is its mark and its sizes, the lead says nothing of history or of a week, and the
retired words are deleted from `stmt/words.js`, whose every word is served in the page's source. Since the
cap was retired the same day, the sealed list carries no `rate` or `orders`, and `basis` is `tier` or `board`;
the suite holds three lists differing only in history to the same Prices, to the character. The `basis` is `card` or `board`.

**AND THEY ARE GREETED AS PERSONALLY AS THIS SITE CAN** (v659, the same instruction). The hour is
theirs, off their own device, so Home's heading is Good morning, Good afternoon or Good evening
(S7 7.1; Prices opened with it until then), and under Prices' week line it says the month their first priced order falls in (`since` in
`tools/pricelist.mjs`, on the same rule the rate uses: a cancelled row, a defaulted one and an award
with no cash are not orders they placed at a price). **No customer's name is used, because none
exists anywhere this site can reach**: hard rule 2 keeps plaintext names off the cloud and
`tools/make_statements.mjs` builds every statement from codes alone. Sealing a name into the
customer's own ciphertext would be possible and is HIS DECISION TO MAKE, not one to drift into: it
would put names, encrypted, into the committed `_kv` records, where today there are none at all.

**The price list is a second sealed document beside the live statement.** The deploy writes
it in the same publish, under the same content key, so the site still holds nothing it can
read. `tools/pricelist.mjs` is the whole rule: since v651 (his decisions of 15 Sep 2026) each board
size is the customer's quote for that product: the Median Price lifted by their %, or a stated board's price, never under
the Floor and never over the Ceiling (18 Oct 2026): the engine's `cardPrice`, which the desk's
printed board calls too, and the suite holds the two equal. **The cap is retired** (his decision of
27 Sep 2026): until then the tier was a ceiling, lowered to the best unit rate of their last four orders
before the week's Monday (v655), rounded down to the ten (v660); now what they paid before lowers
nothing, and nothing on the list is weekly. The v510 draw toward the ask retired with v651. **A product with neither a Median Price nor a board is not priced**: the list carries it in `soon`,
the page says its price is coming soon, and the order sheet does not offer it. One
price per size, for the goods (v502): delivery is not on the list. It is a figure
he types **when he acknowledges the order** (v694; it was at ready until then, and the order becomes
a row at the acknowledgement, so the charge has to be settled there), the customer sees goods plus
delivery as the sum to pay, and the sale carries it as its own field, `delivery`, inside the total. Nothing outside the
engine prices: the publish opens the master in jsdom for the desk's PRICING inputs (the same the
drafter reads), which carry each customer's quotes, their % and the ladder, and calls `floorTotal` and
`cardPrice`. `node tools/pricelist.mjs --show <CODE>` prints what
a customer sees. `--no-prices` on the publish leaves the list out.
**The list's stamp is a digest of its figures** (S4 4.1), never `prices.at`, which the scheduled publish moves:
`priceDigest` in `tools/pricelist.mjs`, keyed under `STMT_KEY` over the username and each product's sizes and
prices, sealed inside the list and in the clear beside it as `prices.digest`. **Place carries the stamp of the
list the page opened** (4.2): one that differs from the record's is answered 409 `prices moved` with the record's
sealed list, after the request id and the order's own checks. The page sends the field on every Place,
empty included; a body with none is a page loaded before the stamp, which cannot re-quote, and places as it did. The
site compares stamps; it prices nothing.

**The order lives on the site, in its one Durable Object** (`stmt/orderbook.js`; S10, his answer
to D10 of 24 Sep 2026): every move an event appended under its id, the order the fold of its
events, and the shared and chase marks beside them, one transaction a move, so no writer can erase
another's. It was `order:<username>:<id>` in KV, read and written back whole by three writers, and
the study of 24 Sep played six erasures through that; the suite replays them against the book, where none
happens (S10 10.2). Plaintext,
and the reason is stated in `stmt/orders.js`: it is written at runtime by the customer and the site
holds no key to seal it with. It carries a size, a quoted total and a state; no name, no code.
`/open` mints a **session** on a correct password (fifteen minutes; the page forgets it when it
locks), and the order routes take that and nothing else. The states: placed (the customer),
acknowledged (the owner: agreed, the delivery charge set, and the row queued), ready to collect or
deliver (the owner), done (**neither side's tap**: what the record reads once both tracks are
complete), declined (the owner), cancelled (either side, at any stage until the goods move, and never while a claim of theirs waits on him). **A short
order he closes at what was handed over** (S11 11.9) is restated there: the size becomes the units handed
over, the goods' total follows at the agreed rate, the old figures kept as `closed`, and its row is a
Correction whose new total renames it.
**The customer reads them in their own words** (S5 5.3, his answer to D11; one word a state since 11 Oct 2026): Placed, Confirmed, Ready to
collect or deliver, Collected or Delivered once the goods are all with them, Complete, Declined,
Cancelled by you or by us; "units" above one; and every refusal of a move of theirs says it so. His
reason for a decline or a cancellation (S11 11.7) follows its word, on the order and in its history; a
close short says on the order and on its Goods line what was handed over of what was ordered.

**THE ORDER IS A SHEET** (S4 4.3, his "all recommended" of 24 Sep 2026). New order lays the system's Sheet
over the page: the product as its mark, the sizes as Option tiles with their prices, the size they order
most tagged *your usual* (read off their own orders on the page), the way and the place as last time, a
folded note, and the total with Review in the foot. **Review freezes one copy of the order** with its
request id: the check draws that copy and Place sends it, and while the check is open the sheet holds no
field, so nothing typed can reach the order unseen. Units above one, unit at one, a guest's board included (one `unitsOf`). A 409 `prices moved` (above;
S4 4.4) brings the account's list as it stands, sealed, which the page opens with the key it already holds
(`openList` keeps it on the list, unenumerable) and draws in the check: "This size is now X (was amount Y). Place at X?", one tap, a new request id; a list with nothing left to order, or none, is taken as a sign-in takes it, and the check says so with Place held. The page reads the figure off
the list; it compares and prices nothing. **Order placed answers in the sheet** (S4 4.5); since Step 1b the bell asks for notifications, on every view of the saved app until they are on, only from a tap (nothing is asked on the way in since S4, where v693 asked; a sign-in files a phone already on again); See the order
closes the sheet and opens the order's own screen (S5 5.2). New order stands above Your orders, stage 5's rows, at the head
of their column, so on a desk the open order beside it starts at the top of the place and the Notifications pane is left to
Account's This device (S7-R3); on a desk,
while it stands beside an open order, that order's Pay is the lit ghost, one filled control a screen, and Pay is filled
wherever nothing else is (the limit in New order's place, the payment page, a phone). **Five open orders are said before the form**, in words (S4 4.6; since 11 Oct 2026 "Five open orders is the most", the number's word read by key, `num.<n>`, off the code's own `MAX_OPEN` and never off the count open; `MAX_OPEN` is exported from
`stmt/orders.js` and carried into the page, the Worker still the one that refuses): the Order tab says so in place of
New order, and the sheet opens on the open orders, each in stage 5's word for it (goods handed over in part say so),
Cancel on each whose goods have not moved, going on to the form once
one is gone (each Cancel asks in a Sheet of its own, below); a refusal those orders explain turns the sheet to the same list. **Every size on Prices is one tap to
the sheet at that size** (S4 4.8, rows of the plain ledger), and the list says **"Prices as at 24 Sep 2026, 11:59" (C17: every Counter date DD Mon YYYY, a weekday only before a due date)**
in Kuala Lumpur off its own `at`; a list sealed without one keeps "For the week of". **One delivery sentence**
(`DELIVERY` in `stmt/page.js`, S4 4.9) wherever the charge is explained: Prices, a delivery's check and a guest's
board: the price shown plus delivery, its rate and peak hours, and that we tell them the charge when we confirm, before
they pay, when they can cancel at no cost (`deliv`, since 29 Dec 2026).

**A RETRY LANDS ONCE** (24 Sep 2026). Every move the page sends carries a request id it mints per
tap (per review, per payment, per line, per withdrawal, per rail; S10 10.4), kept with that move until
it is recorded. Every move is an event filed under its id for good (`stmt/orderbook.js`), so a repeat is
found for certain and answered with the order as it stands, changing nothing. The event, the order and the
shared marks (`last-placed`, `last-touched`, `last-said`, `last-theirs`) are one transaction, so a stored
move never answers as a failure and no mark is lost.

**ONE STORE, THE ORDER BOOK** (S10; the KV road retired by M1b on 07 Dec 2026, his word "Retire it then").
Orders, claims, threads, group orders and the chase mark are in the book alone: the site reads and writes no
order in KV, and the book reads no KV and sets no alarm. `ORDER_STORE` had been `object` since 04 Oct 2026
(10.5); M1b took the switch out with the KV road, the move-in and its minute's freeze, the write behind and its
`behind` table, the hourly check, the keyed store check and `tools/orders-kv.mjs`, since the old order keys
(`order:`, `aclaim:`, `thr:`, `rid:`, `chased:`, the `last-` marks and `orderbook:`) were read gone from live KV
on 07 Dec 2026 and nothing was left to move in or keep current. The book's constructor dropped `behind` (empty
live on 07 Dec 2026) until One Object M2's second version, and since then deletes the three `movein:*` marks
kept in `meta` meanwhile (his answers A1 and A2); a rollback to code from before M1b would move in again, a
minute of busy moves. With no book bound, a move that words its own refusal says so,
every other move answers busy and every read throws (`onBook`). The way back is the Desk's hourly sealed dump of
every table (`docs/BACKUP.md`), restored into a scratch book by `tools/backup-open.mjs --drill`; a road putting
one back into the live book is M6's (his answer A6). `test/kv-road-retired.mjs` proves each piece gone.
**THE ORDERS IN THE DESK'S BOOK, DORMANT** (One Object M3, 19 Dec 2026, `docs/plan-one-object.html`). The Desk's Book
(`src/book.js`) runs the order book's generated copy (`src/ob/orderbook.js`) on the book object alone, with the Desk's ties: the
ring goes back to this Worker's `/desk/owner-wake` over STMT_SITE on the shared key, carrying the order book's deadline as `ms`
(honoured up to `OWNER_WAKE_MS_MAX`, a minute; the Desk's own wake sends none and waits as before), and the ring lets go a second past
that deadline whatever the Counter does (`RING_GRACE_MS`); the nudge is the Desk's own
fetch of its nudge route; the customers' sockets are a fourth object of the class, live-site, told by the book object after each
write. The order tables are made in the book object's database beside the ledger's on its first order request, never when it
starts, by the copy's own statements; the class refuses to start where an order table would take one of its six names or its
other two (`BOOK_OTHER_NAMES`: an index and the live object's table). The Book
answers `/o/<op>` (the order book's operations, never the dump or a socket), `/orders/ping`, and the Desk's own `/orders/dump`,
`/orders/restore` (one transaction replacing the eight order tables, refusing any other set, columns or value (text in a text column, a whole number it carries exactly in an INTEGER one, or
null), and a body past 16 MiB in bytes, running none of
the dump's statements, leaving the ledger's tables and booked's count alone) and `/orders/hash` (the backup's SHA-256 a table).
`OrdersDoor` (`src/door.js`) is the only way in from this Worker, from M4; until then nothing calls any of it and no order table
exists in the live Book. `test/one-object-m3.mjs` holds each piece, and `tools/door-run.mjs` runs every order test through the
door, the differences by design named in `test/door-differs.json`.
**THE COUNTER'S DOOR, BOUND AND DORMANT** (One Object M4, 22 Dec 2026). This Worker binds `OrdersDoor` as the service `ORDERS_DOOR`
(`wrangler.stmt.jsonc`), and `home(env)` in `stmt/orders.js` is the one place an order request finds its object: the door while
`ORDER_HOME` is `book`, this Worker's own object under any other value (`site` ships, `shadow` is M5's, anything unread is `site`). Every
move, read and customer's socket goes through it by the same address the object took; `onBook` reads the home's own binding, so a home
with nothing bound is refused in words as an unbound store always was; the dump alone stays on this Worker's own object whatever the
switch says (D4). Until M6 nothing goes through the door but its ping: `doorPing` asks it to answer from the Book, from Salt Admin's
owner-only `GET /all/maker/orders-door` (503 with the reason when it does not) and once an hour from the cron, which logs it as one line,
`orders door: {...}`, read back from the Worker's logs. The suite refuses the binding's old name anywhere in shipped code but home's own
two lines, so M8's removal of it leaves no road to a 503. `test/one-object-m4.mjs` holds each piece.
**THE SHADOW: THE ORDERS COPIED EACH NIGHT AND READ TWICE** (One Object M5, 22 Dec 2026). Both Workers ship `ORDER_HOME` as `shadow`,
where this Worker's own object still holds and serves every order. Each night at 19:20 UTC (03:20 in Kuala Lumpur), on the order
export's own tick and after its hour's export, the Desk (`src/shadow.js`) takes this Worker's dump over `STMT_SITE` as the export does,
checks it as the export does, restores the eight order tables into the Book and reads the Book's hash of each against the dump's. Then
the parity read: `POST /desk/orders/parity` (the desk key, the binding's own host, POST only, never cached, this Worker's own object
whatever `ORDER_HOME` says) and the Book's own `/orders/parity` (never through `/o/` or the door) each answer the same fixed list
(`parityReads` in `stmt/orderbook.js`: every order, claim, thread and pool, then each account's own mine, thread and pools, the
accounts in code order), read inside the object in one pass, as a SHA-256 and a size in bytes an answer, with each table's hash as the
dump's. A Counter that moved after its dump is copied again, up to three tries; a table or a read that differs is the night's word, named
by the table or by the read's name and place in the list, never an account. One record a night in KV `orders:shadow` (the newest 14),
and one line in the 09:00 digest, `orders shadow digest: ...`, which rings when a night was not equal or did not run. Seven equal nights
in a row are the flip's first two gates (M6). The step also found that a whole list (every order, claim, thread or pool) gave rows of
one moment in the order they were written, which a copy does not keep: each now breaks such a tie by the account and the id, and one
account's own list by the id. `test/one-object-m5.mjs` holds each piece.
**The first four nights differed by a space** (23 to 26 Dec 2026): the live `fixture_thread` was made as `fixture_thread (u`, and the
code, with the Book's table made by it, said `fixture_thread(u`. A table's hash holds its CREATE statement, so every night stopped there,
its rows equal and the four tables after it (`meta`, `ord`, `pool`, `thr`) and the reads not compared. The code now says the live
words, and a restore makes again any order table whose own statement is not this build's, so the check stays exact. On his word of
26 Dec 2026 ("if not material, allow the count to start retrospectively") the four nights count towards the seven: each record in KV keeps
what it said that night under `was`. Read live that day: the table empty at both, and the last night's copy the Counter's in every event
and in every order, claim, thread and pool not moved since. The copies of the first three nights were replaced and cannot be read again.
**The customer is handed a view, not the record**: their order list and every answer to a move of
theirs carry `customerView` (`CUSTOMER_FIELDS`, a whitelist), never `ledgerKey`, `queued`, `sync` or `rateAsk`; `rowOn`, the day the
key names, is read off it so the page can tell which part of To pay now is the order's; `rating` (F10) travels.

**A DELIVERY SAYS ROUGHLY WHERE IT IS GOING** (v694, his instruction of 18 Sep 2026): `place`, one
line of at most sixty characters, a neighbourhood and not an address, refused empty on a delivery and
dropped on a collection. It is shown on his card and **never rides into the ledger row's note**: a
note reaches the committed book, and free text a customer typed is the one thing here that could
carry a street. **Nothing is placed on one tap**: the page reviews the order in words first.

**AND MAY SHARE THE EXACT SPOT, SEALED** (his decisions of 10 Oct 2026): under the area a delivery offers Use my location
(read once, fresh, `getCurrentPosition` with no cache) or Paste a map link (Google Maps or Waze, read on the phone by
`pinRead`; a `maps.app.goo.gl` short link is kept as the link). Only while the site serves his slip key, and not on an
amendment, which keeps the order's spot. The point is held as a name is held (rule 2): the page seals it to the slip key
with the slip's protocol under its own info, `salt-pin v1`, so a spot never opens as a slip nor a slip as a spot, and the
area may then be left empty. `takePin` (`stmt/pin.js`) swaps the envelope for its id before the order book is asked, so
the book's events hold the id alone; `keepPin` files the ciphertext at `pin:<username>:<id>` for 30 days ONLY ONCE THE
ORDER IS RECORDED AND NAMES IT, and each read by the desk files it for 30 more. A test account's is never filed. The
customer reads `pinned` and never the id; Salt Admin opens it after the one unlock from 20 Oct 2026 (above), reading it
without keeping it, and files it as their place on the order card since 17 Nov 2026 (`makerFileSpot`). **The desk opens it**:
Coverage's Spots to file card, with the vault open, reads it keyed (`GET /pins/<username>/<id>`, relayed from
`/desk/pins/...`, never cached by `sw.js`), opens it with the slip key the one unlock holds (`ordPinPoint`), measures the
fee to it ahead of `vault-addr` and `PLACED` (F15), names it and never its figures, and says whether it is their filed place
(never for a friend's order or a `-R` bucket). Until 20 Dec 2026 it also offered File as their place and, for every spot
whose customer had no point filed (`ordPinBatch`, his choice of 13 Oct 2026), File all, through the vault's own road; since
item 4 step C of the redundant steps review (his answer "Yes, as recommended" to making the Desk read only) the card reads
only, counts those customers and links to Salt Admin's open orders, where each order card's Delivery address files it. The
lock drops every spot opened (`ORD_PIN`).

**AN ORDER MAY BE WANTED BY A DAY** (29 Sep 2026, the plan's future-dated orders): the sheet asks When you want it, As
soon as it can already chosen, or By a day, a date from tomorrow to `WANT_DAYS` (60) days on in Kuala Lumpur. The Worker's
`wantByFault` (`stmt/orders.js`) is the check, a real YYYY-MM-DD in range or nothing; `wantBy` rides on the order, in
`CUSTOMER_FIELDS`, and a sheet's lines share it. **It is a day they asked for and nothing more**: the Pending row stays
dated at the acknowledgement under the same key, its note carrying ", wanted by YYYY-MM-DD" in fixed words
(`pendingEntry`, never their text), and the term and the chase count from the handover, so nothing that prices or chases
reads it.

**THE CLOCK OF A DELIVERY** (his words of 31 Dec 2026 and 1 Jan 2027; `stmt/window.js`, `START`; `test/delivery-clock.mjs`). The slot is an hour, no longer four. Any hour from the next one on may be asked for, on any order, with no lead
ahead of it; 60% of the goods is usually paid before anything is begun, and that moment starts the clock (`startedAt`: a transfer counts from when they
sent it, once received; their credit from the Accept); and three deliveries go out in an hour (`slotLoad`: a sheet is one, one out or ended none, and an ASAP one takes the first hour with
room after its clock). **THE CUSTOMER CHOOSES**, ASAP or an hour, before Review, neither preset; a change of a delivery shows what it has, and Order as them stands at ASAP. **EACH RULE WARNS AND NONE REFUSES** (his word of 31 Dec: "just need warning, and I will confirm. Sometimes I can get it ASAP. Also, I can choose to handover before
payment"). On Salt Counter ASAP says it may take longer at busy times; a busy hour (`GET /slots`, hours alone, nobody named) says it will be confirmed; and over 250 of goods (a sheet's lines together) says a large order may require a resupply run and that prompt payment may be necessary to fulfil it, in place of the six hours asked before.
On Salt Admin an order still to agree says what is out of the ordinary over Agree (`slotWarns`), and so does New sale over Book it; the tap is his yes. An hour is held while 60% is in before it
begins (`payBy`, `slotKept`), and always once he has made the order ready; money later than that is said on the card, with the first
hour with room, and **the order is never moved by itself**. Until 60% is in an agreed delivery, or an order paid in advance, stands at Payment first with Paid its pill, and the list heads it
They pay first; **Ready and Handed over stand under it, each asking once**, and what they owe stays on the order. A customer is offered no cash at the door before 60% is in (`cashStart`),
unless he made the order ready without waiting.

**NEW SALE** (31 Dec 2026: "most customers do not use Salt Counter, so I filled up for them, but way too many steps for me"; `saleSheet` in `stmt/owner.js`; `test/new-sale.mjs`). One sheet
from the head of Needs you, Orders and Customers and from an account's card: who (the eight latest, or a code), what (a size a book with its price beside it, Same as last time in one tap),
how it went (Collected or Delivered as last time, the charge and the area as last time; Yes, paid, Yes, owes or Not yet; the day), then Book it with the sum. Every figure is their own sealed
list's, opened with the master as View as them opens it; an associate's sale asks who it is for and reads the friend's figures. It sends Order for them's own request, a line a book under one
sheet, with two words more (`stmt/maker.js`, the `place` operation): **`delivery`**, the charge he chose, so a delivery is agreed in the same request, on a sheet's first line alone; and **`owes`**, the
goods handed over and no money taken. A sale not handed over follows THE CLOCK above: what is out of the ordinary about its time is said over Book it. **Nothing leaves for ten seconds**, so
Undo costs nothing; Next sale, Close and the page hidden or left send it at once. Each line keeps its request id, so Try again books nothing twice, and a sale that did not book says so in the
sheet and on the page's status line. A price of his own, a spot on the map or a size past the list is still Order for them.

**A DELIVERY ASKS ASAP, OR AN HOUR OF A DAY** (his decisions of 10 Oct 2026, by the hour since 31 Dec 2026, six four-hour windows before; the word ASAP his of 20 Oct 2026, for "as soon as it
can", on Salt Counter and Salt Admin): a delivery's When is ASAP or an hour of one of the next seven days whose start is ahead (`slotsOn`). An order placed before keeps the four hours its span says. One rule on page and Worker (`stmt/window.js`, its ES5 carried into the page as
text): a window the Counter's weekly Hours leave none of is not offered, and one they leave part of says "Delivery will be
between x and y", the part inside (`slotSpan`, manual override included). The hours are Salt Admin's own (`maker:hours`,
served with `GET /hours` as `config`, the weekly schedule and any override in the open, as the page already says them in
words); none set, every window is whole. The Worker's check at Place is `slotTake`: its end
ahead, its start at most eight days off, not wholly outside the hours read then; the order carries `slot`
(`YYYY-MM-DDTHH`) and `slotSpan` (`HH:MM-HH:MM`), a request he manages, never on the row. **His Accept may answer an
as-soon-as delivery with a window** (Q3), on the desk's card and Salt Admin's, a sheet's lines taking its first order's:
the desk's `slotOf` refuses one on a collection or on an order with its own window or day, which stand unchanged (Q2), and
one ended or more than a week off. The yes carries it in what he was shown (`shown.slot`), `ackOnApproval` sends it from
there, and `deskMove` cuts it to the hours read at that moment (`ackSlot`), his choice standing whole when they leave none
of it and left off when it has already passed, so an approved row never stalls. **The acknowledgement reminds them to pay
now, in words only** (Q4): "Please pay now if you can" on credit, "Please make your payment now" in advance, on the banner
and on the order while anything is owed; every term, the chase and the overdue gate stand.

**ITS FIRST HANDOVER REDATES THE ROW** (Step 2, 30 Sep 2026): on an order with a wanted day, the first handover on a later
day than the acknowledgement moves the row to the handover's day, so demand and revenue read from when the goods went.
`redateFrom` (`src/orders.js`) requires a wanted day, no earlier handover, and a row still on its acknowledgement's day.
The redate rides on that handover's Correction (or on the close if it is the first handover); the key moves with it,
later stages wait for it, and a rejection restores the old key. An order without a wanted day keeps its acknowledgement's
day. On the Counter, a part sealed before the redate is paired by its acknowledgement day until the next publish.

**AN ASSOCIATE SEES THEIR OWN CARD, BY MONTH, FROM THE START** (v706, his instruction of 18 Sep
2026). `associateCard(w, code)` in `tools/book.mjs` builds one associate's own document off the same
jsdom window the prices come from, so a card and a price can never be struck from different states of
the book. `liveRecords` seals it as `rec.card` under the same content key as the statement, and only
for an account the report card names; both doors hand it over, `/open` and `/remember/open`; the page
carries a fourth tab that appears only for an associate.

**Rewards opens on the links** (S8 8.1, his "all recommended" of 24 Sep 2026), then the card, each book's
reward first in units with the system's Meter. Each link says its state in a word in the system's chip
(Waiting, Open, Not approved, Withdrawn), when it was made and what it has done; only an open one shows its
address, **Share** and Show the QR. **Share is minted before the tap**: the address comes with the list
(`GET /my/refs`), so the tap hands it to the share sheet as its first act, nothing fetched between; with no
share sheet it is Copy link. Make a link says, before the tap, that the link stays shut until he approves it.
`drawRewards(el)` draws the place into el.

*It is a different document from his.* `associateSnapshot` is his view of EVERY associate and is
served only at `/all/assoc`, behind Access. Two functions rather than one, deliberately: the two
audiences differ, and the whitelist that guards his card would have had to widen to carry dated lines.

**Both cards carry every book's sales progress, and the reward on the tiered books alone** (F9, his answers
of 28 Sep 2026, revised the same day: "Rewards remains solely for salt", and associates "can see all but just
on the sales progress"). Both functions loop `PROD_ORDER` and fill `reward` only on a book the desk's
`tieredBooks()` names, salt where the window has none, null on every other whatever `networkStats` says. Each
page draws a book's reward block only where it is present, so a fixed board (oil, candy, rice)
shows the progress alone, on his card and theirs.

*What is left off, and why.* `share` is a ratio against the WHOLE book's revenue, so an associate
holding their own amounts and their own share can solve for his total; `stars` are bands of that same
share and give a range of it; `rank` is a position among other people. None of the three is theirs
to know and none is needed to tell them what they did. The reward is in UNITS, with the distance to
the next as a **share of one unit** drawn as a bar, because the unit itself is a margin figure. No
margin, no cost, no floor, no other party's name.

*A reward that later covers part of an order carries no amount either* (his decision of 27 Sep 2026,
"drop the amount"). `coverPlan` values a unit at cost, so the statement's order line and Home's parts
to pay only name that the reward paid part of it (`part.cover`, no amount); a figure would hand a
customer salt's own cost per unit.

*Every figure adds up to the list under it.* The lines are struck off `pricedSales`, the same basis
as the summary, and `onward` counts the onward LINES rather than `dsResell`, which counts every R2
row including the pending and the cancelled and read 14 above a list of 10. That is the v385 lesson:
a figure a reader can disprove by looking six lines down is worse than no figure.

*By month, from the start.* The lines are dated and the page filters them with a strip in the same
shape the statement's uses (v690): newest open, All one tap away, and the position above does not
move with the filter. The month pills are a real tap target now; `min-height` was `auto`, so every
month pill and every issue pill had been 29px tall since v690, on strips whose whole purpose is to
be tapped.

**AN ASSOCIATE TICKS AN ORDER AS ON BEHALF OF A FRIEND** (v703, his instruction of 18 Sep 2026).
Their own orders and the ones they place for somebody else can no longer be told apart by what they
buy, so they tick it; the words are his, and they replaced an earlier phrasing he rejected. The tick
is drawn only for an associate, rides the placement as `forFriend`, and is stored on the order. Since S4 4.7 it is the
order sheet's first question, **Who is it for? Me / A friend**, neither chosen and asked on every order: Review waits
for the answer.

*Who is an associate* is the desk's own answer, never a second one: `planPublish` reads the report
card snapshot's `products[].rows[].id` and marks that account's record `assoc: true`. The mark is
**in the clear**, beside `issued` and `issues` which already are, because the page must know whether
to draw the tick before a password has opened anything sealed, and what it says is that this account
MAY order for somebody else: not a figure, not a name, not a fact about the book. Both doors hand it
over, `/open` and `/remember/open`, or the tick would vanish the moment they stopped typing a
password.

*Where it books.* A ticked order goes to the associate's `<CODE>-R` bucket exactly as a
phone-entered downsell does. `pendingEntry` carries `stream: "R2"` and `assoc`, which is the shape
the drafter already takes, and **the engine's own `bookR2` does the booking**: a second copy of that
rule would put two kinds of downsell in the book. **The `orderKey` is built on the BUCKET**, because
that is the party the fold writes, so every later stage, a payment, a handover and a withdrawal,
finds the row; built on the associate's own code they would all miss it. The site checks nothing
here, holding no roster and knowing no codes: it records the claim and the desk decides, exactly as
it does with the quoted total. An associate with no bucket on the roster is refused by the drafter.

**MONEY AND GOODS ARE TWO TRACKS** (v694). `payments[]` is what the customer says they
sent and `paid` what he has received (S6), `moved` and `movedOn` what he says he handed over, and either may lead. Payment is offered
**from the acknowledgement**, in **one pay sheet for every Pay** (To pay now, an order, the held page;
S6 6.4, his D8 as amended, then Phase 7b of 11 Oct 2026, **reordered by his word of 20 Nov 2026**): **what is still to pay and what for** (the
figure and What this pays, the invoice's lines in a shut More); then **how much**, All or Part; then **the way**, Transfer, Scan a code and JomPAY,
Transfer chosen as it opens; then **which of his accounts**, Pay into, the system's Select of only the accounts `/pay/accounts` gave that way's details
(a suspended one never offered), Choose an account first and none chosen for them while there are several, the one there is chosen where there is
one; then that account's details. Each answer narrows the next question. (Phase 7b put his banks first, as Option tiles.)
**That is the whole sheet, a first payment's. From the second it opens SHORT, on the account they last sent to** (his yes of 27 Dec 2026 to the picture, over his
D8, under which no account was ever chosen for them): Pay into, one row naming the account and saying Last used; its details; then Pay another way and Pay part of it, a
row each, and What this pays, shut; I have paid is lit, and the steps, which they have taken before, are not told again. A row opens its question where it stands
and takes the focus there. Pay another way names only the ways offered now, Cash among them on an order that offers it (where it does not, its reason stands with the
ways); what they then choose is theirs and is no longer called the last used. `payLast()` reads it off their own claims, an order's `payments[]` and the account's, the
newest that waits or was received: never one he has not found, never a line he entered, never cash. It is applied once, when `/pay/accounts` has answered within the
minute and says that account can be drawn on that way (`payInto`), so an account suspended since, one that gives nothing now, a read that failed and a first payment all
open the whole sheet with nothing chosen. Until the answer comes the sheet says it is finding the account, and after four seconds it stands whole. The claim it sends,
Did you send it and the slip are the same on both. `test/pay-last.mjs` holds it.
**The customer never leaves the Counter and never learns where the details come from** (his rule of 06 Nov 2026):
no link, address or name of the pay site is served. The Counter's Worker reads the pay site's bundle (`/data.js`, anchored on
`self.QR_CODES = ... ;
self.QR_BUILD`, JSON.parse, never eval) through the service binding `QRCMD` (`stmt/paycodes.js`), keeps each account's
payload, number, bank, biller and Ref-1 for the keys `stmt/pay.js` names, drops a payload whose CRC fails (`stmt/paycrc.js`, GENERATED from the pay
site's `tools/store.js` by `tools/paycrcsync.mjs`, whose `--check` stands down where that repo is absent), and files the last good read in Counter KV
`paycodes`, answered when the binding fails only while under three days old. `GET /pay/accounts` on a customer's session (`no-store`, never on his
read-only view) answers `{ok, accounts: {<key>: {qr?, rows?, number?, bank?, biller?, ref1?}}, down?}`, each field only for a way the account runs:
the code's modules as `rows` (the page carries no encoder), the number and bank for Transfer, the biller code and Ref-1 for JomPAY. **Scan a code**
draws the code on the sheet in the QR recipe with Save the code (the PNG through the share sheet, else a download; the image itself saved by a
long press), since a phone cannot scan its own screen. **Transfer** shows the number in fours with Copy and the bank. **JomPAY** shows Biller code and
Ref-1 with Copy and Ref-2 "Leave it empty"; their username is never offered as a JomPAY reference (his B1), and the way shows only while an account
gives both, falling back to Transfer if it goes. Amount carries Copy on every way, their username the reference on Scan a code and Transfer. **An
account the pay site has under maintenance now is never offered** (his instruction of 17 Oct 2026): `down` is read fresh off its `/state.json` through
`QRCMD` (`stmt/paystate.js`), never from the KV copy, its word winning over the baked flag a key at a time, and filed in Counter KV `paydown`; unreadable, the baked flags stand OR'd with the last filed word under three days old, which may add a suspension and never lifts one (Fable's review of 06 Nov 2026). The binding's answers are refused over 1 MB. **A claim follows the sheet** (09 Nov 2026): the Worker refuses, ahead of the move, a rail choice or a claim whose body names an account those same flags have suspended (`railDownKey`, `e.railDown`, 409), on `/account/claim` and an order's `method` and `pay`; a claim naming no way takes the order's own, as before. The same flags ride on to the order book beside the body (`down`, `pickRail`, `isDown`), so an account opened since the last paysync is taken as it is offered (27 Dec 2026: it was offered and refused `railAccount`); while the live state is unreadable such an account is neither offered nor taken. **The
practice accounts are answered invented details from their fixture** (`pay` in `tools/testfix.mjs`, FIX_VERSION 19: an invented code passing the CRC,
number, biller and Ref-1) and never reach `payCodes`. The filled pill is I have paid on every way, straight to Did you send; Copy and Save mark the visit
away as the net, and Show again redraws the same details. The accounts the page may name are `stmt/pay.js`, generated by `node tools/paysync.mjs --sync`
with names and ways only (the suite holds `stmt/pay.js` to no run of five digits, and every tracked file free of every private value of the pay store,
count only; a number joined from parts is how a test invents one). `test/pay-leak.mjs` holds the served page, words, scripts, styles and every customer
answer free of the pay site's address, Worker name and name; `test/vendor/jsqr.js` (test only, Apache-2.0) decodes the drawn code. **The customer types
what they sent, and it is a CLAIM** (S6 6.5, his D7; the site takes no money and no rail tells it anything): an entry on
`payments[]` with `claim: "waiting"`, summed as `claimed`, never `paid`, until his Received (a `verdict` event naming the
claim by its moment) makes it paid. Claims accumulate; together with what is paid they may not pass what is owed; a claim
in cash is refused, cash being his to record. Each claim is queued as its own Fulfilment, flagged `claim` and stamped with the
claim's moment (`claimsToQueue`, `claimEntry`), and Approve neither approves nor rejects it: it is answered on its card.
**A claim against the ACCOUNT** (S6 6.6) is for money owed on rows he entered on the desk, which have no order to claim
on: `POST /account/claim` (or `/claims`) `{amount, method, account, rid}` on their session, its own record and never an
order (`acl` in the order book, id `a` and the moment), riding beside the orders on their `GET /orders` as `claims` (`claimView`: `state`, and `claim` holding the same
word) and on the desk's as its own list (`GET /desk/claims`). A waiting one pauses the chase on every order of theirs.
**A slip on a claim** (F13, 29 Sep 2026): either claim may carry `slip`, a sealed picture `{v: 1, epk, iv, ct}` made on
their phone (the page's `slipSeal`, to the public half the site serves on their session at `GET /slip/key` from KV
`slipkey`); `takeSlip` (`stmt/slip.js`) measures its shape, refuses one over `SLIP_MAX` or a body over `SLIP_BODY_MAX` by its
content-length (`e.slipBig`, 413) or of any other shape, a bare id included (`e.slipBad`), and hands the decide functions
the id alone (`slipOf`), the first 16 bytes of its SHA-256 in hex, so the payment entry or the `acl` record carries
`slip: <id>`; ONLY ONCE THE CLAIM IS RECORDED AND NAMES IT does `keepSlip` file the ciphertext at `slip:<username>:<id>` for
30 days, so a refused claim stores nothing. Only a claim carries one: on any other move no claim names it, so it is never filed. The desk reads
it keyed at `GET /desk/slips/<username>/<id>`, 404 once lapsed. Nothing on the site can open a slip, and nothing
deletes one: it lapses with its 30 days. Salt Admin draws one as a `blob:` URL, so the owner page's policy alone adds
`blob:` to its `img-src`; the customer page's stays `'self' data:`. The page says Slip sent on the order while its claim waits, and
Slip no longer kept after the 30 days.
**A photo in a conversation** (chat step 3, 20 Dec 2026, his pick "Customers to you first"; `test/chat-photo.mjs`, its mutations in
`test/chat-photo.mutations.json`): their say on an order or a line on their messages may carry `photo` in place of its words, sealed on their
phone to the same slip key under its own info, `salt-photo v1`, so a photo never opens as a slip or a spot nor either as a photo. `takePhoto`
(`stmt/photo.js`) refuses a body naming `pic` itself, a photo beside words or a quote (`e.photoAlone`), one of another shape (`e.photoBad`),
one over `SLIP_MAX` or a body over `SLIP_BODY_MAX` (`e.photoBig`, 413), and hands the book the id alone (`pic`, the first 16 bytes of the
ciphertext's SHA-256 in hex); the line is recorded with the words Photo, so every reader of words says Photo. ONLY ONCE THE LINE IS RECORDED
AND NAMES IT is the ciphertext filed at `pic:<username>:<id>` for 30 days; a practice account's never. A photo line is never edited
(`e.picEdit`); their delete inside its 15 minutes names the id, and the book hands it back as `unpic` where no line left in that
conversation names it, so the Worker deletes the picture. His roads refused `pic` in this step (his photo is step 4, below). Salt Admin reads it at
`GET /all/maker/pics/<username>/<id>` (behind /all's two locks, no Desk hop), shows Photo. Unlock to see it. while the vault is shut,
opens it with the slip key and draws it from a `blob:` URL, View opening it in a sheet; the lock revokes every URL. A 404 is Photo no
longer kept, unless the line is under 5 minutes old (still on its way into KV), which offers Open again. Their page cannot open what it
sealed: it draws its own photo from a small `data:` copy kept for the visit, then says Photo sent.
**His photo to them** (chat step 4, 20 Dec 2026, his "Proceed" on `/mnt/project-files/chat-step4/plan.md`; `test/chat-photo-out.mjs`, its
mutations in `test/chat-photo-out.mutations.json`): their page, signed in (never his view, Order as them or a practice account), makes its own
ECDH P-256 pair once a phone, the private half unexportable in IndexedDB (`salt-photo-keys`, by username), and files the public half
(`POST /photo/key`, `fileKey` in `stmt/photo.js`): `pkey:<username>` keeps the newest four, each named by its kid (the first 16 bytes of the
SHA-256 of the 65-byte point, in hex), 400 days, a kid filed within the day writing nothing; the page files again every 7 days and after a
refusal. Salt Admin reads them (`GET /all/maker/pkeys/<username>`, none for a practice account) beside his slip key's public half, and Add a
photo (Ambient 0.7.62's circle before the box) stands only when both are there; they are read again as a picture is chosen, so a phone filed
since the chat opened gets its wrap. The picture is re-encoded on his phone (1,600 px JPEG under
1.5 MB), sealed ONCE under a fresh AES-GCM-256 key, and that key wrapped for each of their phones and for him (`kid` "his") under
`salt-photo-out v1`: `{v: 2, iv, ct, to: [{kid, epk, iv, wk}]}`, two to five wraps, his exactly once. It goes alone beside its request id
(`{rid, photo}`) on their chat (`/all/maker/threads/<u>`) or by an order's move; `takeOutPhoto` swaps it for its id BEFORE the Desk is asked, so
the Desk and the book see `{pic, rid}` alone (`makerCommunicationFault`, `makerOrderFault`, `threadRelay`, `decideThread`, `decideDesk`), and
`keepPhotoOut` files it once the recorded line names it, at `opic:<username>:<id>`, apart from theirs at `pic:` (the review's M1: a customer
could otherwise send his sealed copy back as a photo of theirs under the same id, then delete their line and take his picture with it). A
store refusal answers 503 "The photo could not be filed just now."; the line is recorded, and the same request id sent again files the
picture and records nothing twice. Their page reads it at `GET /pics/<id>` (his v2 photo at `opic:` alone; theirs never comes back this
way), opens its own wrap and draws it from a `data:` copy: Our photo, then the time, with View; a phone first used after it was sent says Photo
sent to another phone beside the lock, a 404 under 5 minutes old is asked again five times then Photo no longer kept (with Open again while
the line is under 30 days old), any other failure offers Open again. Salt Admin opens his own photo line by his wrap after the unlock (Your
photo), read at `GET /all/maker/opics/<username>/<id>`. His delete inside the 15 minutes returns `unpic` on both his roads and the Worker
deletes his picture at `opic:`, never one of theirs. Then the words in his box go as the next line; a refusal keeps the photo ready under the
same request id and the words in the box. Left (the handover of 20 Dec 2026): the site does not hold the wraps against the filed keys, two
phones filing at once can lose one key (read, then write), and iOS may clear a page's IndexedDB, so a phone can need a fresh key.
**His answer reaches them** (S6 11.14): Received wakes them "Payment received" (or complete); **Not found** files the
claim's row rejected as `notfound` FIRST, under the id it has or will have, and drops it from every queue, then the site
takes it as ONE event of the order book: the claim leaves `claimed` and its entry's name leaves the claim together, paid
never having moved, and the wake says "Payment not found yet" (`notfound` in `NEWS`). A claim not found is never offered again,
and a Received on a claim whose row was filed not found is refused. **Received, on the book already** answers a claim
that money he recorded another way covers (more than the order still owes, or than the account's rows owe): filed as
`covered` the way Not found files it, one event, the claim received with paid unmoved, the wake Payment received. **A claim against the account is received row by
row** (S6 11.15, D6): the desk Worker drafts the engine's oldest-first allocation (`claimAlloc`: their rows and their
bucket's with goods out and money owed, by date, each to what it owes, less the money already on its way to it: a claim
on its order waiting or received, cash not folded, another account claim's booked row, a payment typed on the desk; and, since
pay terms V2 of 28 Sep 2026, an order at Ready being due at once, the rows of their orders he has made Ready, `ready`, which
the Worker names from the site's orders at `ready` with a `ledgerKey`, a cash-on-handover one included (his C1): each owes
all that is left on it, `txOwed - txPaid`, one with goods out in its place among the rows with goods out, then the Ready
rows with nothing handed over, oldest first; a Ready order whose row is not on the mirror yet leaves its share over, which
Received refuses on a tap until the fold lands it) as one Fulfilment a row, against the mirror and
stored nowhere (`POST /claims/<id>/preview`); the card draws it, and Received sends the digest of the rows drawn, which the
Worker approves only if the rows still stand, each with a yes of its own spent by the drafter (`madeBy` reads `claimId`),
then tells the site. More than the rows owe is never a tap. An order claim's Received is refused on a row an account claim
booked and no fold has landed, so no money is booked on a row twice. **Every tap that books money answers to what its row
can still take** (28 Sep 2026, after s210 took 210 twice, a claim against the account and then Cash received on its
order): Received, Cash received and a payment offered again are refused past the mirror's figure less every payment on
its way to the row by any road (`rowRoom` in `src/orders.js`), the tap's own entry left out. A row marked committed is on
its way until the mirror is re-seeded (`snapshot.at`), since the chain marks before it seeds. A claim of theirs refused so
is told its answer: Received, on the book already, or Not found, once the money is folded and its order has heard of it
(the return leg, the minute after the re-seed), and the refusal says which of those it is waiting on. **Cash on handover is withheld** from anyone holding an unpaid advance on any live
order, the one being paid included: settling that at the door is how one advance becomes two. It is an
order sheet's third way (S6 6.8), never To pay now's and never at Ready (pay terms V2, his C1: an order at Ready is due
now, cash on handover chosen or not, and says "Due now"), shown dashed with that reason where withheld;
choosing it sends no figure, because he records the cash when he takes it. **An order paid in advance** says "Before we hand it over" until
Ready makes it due now, and cash on handover is refused on it (`cashPrepay`, the tile dashed with its reason). V3's unit
cap per book (his point 4 of 28 Sep 2026), stamped at Place off caps written beside the list's stamp, retired in V5b2b
(his answer of 29 Sep 2026, "250 replaces"): Place stamps nothing and the stamp is the figures alone again.
**V5b2a (his answers of 29 Sep 2026): 250 OWED AT ONCE, EVERYONE, DECIDED AT ACCEPT.** The desk Worker decides
(`advanceOf` in `src/orders.js`, inside `previewAck`): what the customer owes on every row of theirs and their bucket
(the engine's `partyOwedRM`: goods and delivery less what is paid; a gift, a write-off or a cancelled row owes nothing),
plus their site orders agreed and not yet on the mirror, plus this order with its delivery, against `TERMS.ceiling`.
**A sheet is one verdict** (his answer of 29 Sep 2026; a price he sets at Accept on one line moves the figure the others
read, each line counting at the money it is agreed for): its lines, placed or agreed and not yet on the mirror, count
together at their goods with the sheet's charge left out, so every line reads the same figure and digest whichever is
accepted first (once the lead's row lands on the mirror it counts with its charge, so a sheet at the edge can read the
charge more between a fold and the next line's Accept, which is then refused as changed, as any row a fold moves is).
The orders read are the list `findOrder` found the order in; unread, nothing is decided (503). Offered
again, an order keeps the verdict it was agreed on. `TERMS.ceiling` is the master's `RULES.creditCeilingRM` in a state key of its own beside
`PRICING` (never inside it, whose digest marks preapprovals). Everything counts until it is paid. Over it, the entry
carries `prepay: true` and the ack digest includes it, so his yes covers it and `applyPre` matches only what he saw; the
order is moved with `prepay` and `decideDesk` sets or clears it, the desk's verdict being the order's from then on. The
card says "In advance" or "On credit" with the figure before Accept, and "Paid in advance: x is still to pay before
it is handed over" on an agreed order while it is unpaid. The phone decides nothing.
**V5b2b: the page forecasts it.** The publish seals `RULES.creditCeilingRM` into each list
as `ceiling` (`ceilingRM` in `tools/make_statements.mjs`), outside the stamp, so a moved ceiling is no re-quote. The
sheet adds the sealed To pay now and Coming up, their agreed orders whose row no sealed part is yet (`onStatement`: a now part by day, side and whole, a coming part by
day, side and product, so an order accepted since the last publish still counts), and the sheet's lines at their
goods, and over the ceiling says once under the sizes "Over 250 owed with this order: likely paid in advance."; the
check carries "Likely in advance" and that the desk confirms it when it accepts. Nothing is sent at Place.

**V5b2c: lateness joins the verdict**
(his decisions of 29 Sep and 05 Oct 2026). `advanceOf` also reads the engine's `lateOffer` over `payDelays` on the book's
rows (the one walk, its `late` and `run`, never a second): a customer with any delay in all history is in advance until
`RULES.lateResetRepeat` (3, sealed in `TERMS` with `lateWindowDays`) payments on time in a row follow the last. On time is within `holdDays`; a paid-in-advance order
counts on time once handed over; an amount open past the term is late today. The verdict is the party's, so a sheet reads
one; the card says "paid late before, N of 3 on time since". The Counter page does not forecast it (only the ceiling).

**One sheet takes several products** (pay terms V4b, his point 5 of 28 Sep 2026, his Q3: one order a product, sent
together). The form draws every product on their list, its sizes under its mark (the segment of marks went with the
one-product sheet), a size of each they want; a size tapped again comes off, one product on the list always keeps its
size, and a sheet opens on what was picked last, else their usual. Review freezes a line a product, each its own `rid`,
and two or more share a `sheet` id minted with them; the check has a row a line, a Total, and the likely in advance
forecast, one for the sheet, on each line. Place sends the lines in order, the note with the first; a line placed is marked Sent and never sent again,
so a Place tapped after a refusal sends only what is still to go, and a retry the Worker answers `sheetTwice` is placed.
Leaving a check with a line placed (`dropPlaced`) takes that product off the picks: Change sends the rest under the same
sheet id, the note not again; closed, they start afresh. A moved list is read again line by line. The Worker keeps the `sheet` on each order (`SHEET_RE`, in the customer's view),
refuses a product twice on one sheet (`sheetTwice`), and **counts a sheet once against `MAX_OPEN`** (`openCount`), so
a line joining a sheet already open is never the sixth; the page's `openN` counts the same way. On the desk (until 18 Oct 2026, when its order card left; Salt Admin's `sheetGroup` draws a sheet now) each order
keeps its own card, Accept and row; `ordSheetLine` names the others open on its sheet, each a tap to its card, and a
delivery still to agree says the trip is one, its charge on one order and 0 on the rest. **A sheet is agreed
together** (V4b.2, his word of 29 Sep 2026): while every order on it waits for his Accept (`ordSheetLead`, none with a
yes given or a refusal begun), its first order's card (by id, `ordSheetGroup`) carries one Accept for all, the charge
chosen there and every other order drafted and accepted at 0 (`ordPvDelivery`), each row drawn on that card and
Accept shut until every row is; the other cards keep Decline. While none has moved, the first card also makes the sheet
Ready and hands it over whole. The one tap is each order's own move in turn (`ordSheetAct` over `ordAct`), the plan of
charges fixed before the first move, stopping at the first refusal and saying how many went.
**The Salt Admin card takes the same charge rule** (`stmt/owner.js`, placed-order preview): 0, 10, 15 or Other, none chosen by default, and only a sheet's first order asks, the rest sending 0. The distance-based delivery offer is the Desk's alone: it needs the vault's places, which never reach the Counter.
The quote is the customer's claim
off his own list: the owner reads the rate against the party's usual on the phone before
acknowledging, and the drafter flags it again when the row is queued.

**The desk reads and moves orders through a service binding**, `STMT_SITE` in
`wrangler.jsonc`, sending `STMT_DESK_KEY`, a secret the same on both Workers. The direction is
desk to site for orders; the site's reverse `DESK` binding reads only `/stmt/rev` with the shared
key to verify live statements, never the ledger or an order. The
Site orders card under Order book (cloud desk) is the taps.

**AN ORDER REACHES THE BOOK IN STAGES, AND NO TAP WRITES** (v694, his instruction of 18 Sep 2026;
it reached it once, at the end, as a sale paid and delivered in full on the day). **Site orders moves
the ORDER; Approve lands the ROW** (since D6 a tap on the card can be that approval, below). The desk's
order pass runs `reconcileOrders`, and it is the ONE road that queues a stage the site makes (Accept's
pending row is the desk's own, below). The pass runs every minute and, since 18 Nov 2026, as soon as the
Counter records a customer's move (the desk nudge, below); his own tap runs the reconcile too. Passes can
meet, so a stage is never queued twice by its naming: its entry is stamped with the moment of its own
stage (`stageAt`), two passes make the same entry, and the queue and the drafter keep one:

| Stage | What is queued | Why that kind |
|---|---|---|
| Acknowledged | a `new` SELL, delivery inside the total, `cash` 0 and `kg` 0 | the row appears as **Pending**, which is the truth |
| A payment | an `amend` **Fulfilment**, the INCREMENT since the last one | a Fulfilment accumulates cash and units |
| A handover | an `amend` **Correction** stating the running total, `deliveredOn` and `handover` | only a Correction may set when and by whom, and it states rather than adds |
| Closed at what was handed over (S11 11.9) | an `amend` **Correction** stating size, total (the engine's `closeGoods`, which the desk states and the site only range-checks; the rate awaits his word), `deliveredQty`, `deliveredOn` and `handover`; `ledgerKey` then moves to the key the new total makes (`closedKey`); rejected, the close gives it back, and offered again moves it once more | one entry states the handover and the restated row together |
| Cancelled or declined | an `amend` **Cancellation** | the fold raises any refund itself |
| Accepted with their credit (27 Oct 2026) | the **Pending** row carries `credit` as cash | the order keeps `credit` apart from `paid`; the fold closes the refunds it spent |

**Which row a later stage amends.** A `rid` is minted at fold time and there is no route from the
desk back to the site, so the site can never learn it. The desk writes the other identifier the
drafter takes onto the order at the acknowledgement: `ledgerKey`, which is **the engine's own
`ovKey`**, `party|date|total`, the total as the row carries it (written with `toFixed(2)` it misses
every row by two noughts, which is what driving the chain end to end caught), and since V4a (28 Sep
2026) `|product` after it on any book but salt, so two lines of one sheet on one day for one figure
are two keys. An order acknowledged before V4a carries the old shape: the desk's minute gave it its
tail once (`rekeyOrders`, marked `orders:keyed`; the pass ran and was retired on 21 Nov 2026), and every road reads an order's key
through `ledgerKeyOf`, which still gives an old shape its tail. The fold's replay guard and the drafter's twin flag compare the
product too, so another book's row at the same figures is never a replay. A Linked step's `refKeys`
are spelt the same way and read through `ovKey`. The pass is one way: code from before V4a reads a
tailed key as no row's, so a rollback past V4a strips the tails first, and `tools/product.mjs
--rename` refuses a book with rows until `--orders-done` says no order, entry, draft or fold still
holds its keys. The site records what
has been told in `queued` (`ack`, `paid`, `moved`, `cancel`) and `orderWork` reads the difference;
that is the one place a stage is decided owed.

**An older sale is a site order, born told** (his yes of 20 Nov 2026). A row that never came by the site is taken into the order book once, by `POST /orders/import` on the Desk (`deskImport`, keyed, 20 rids a call, dry unless `dry: false`, refused unless the tie-out is clean) and the Counter's `/desk/import` (`import` and `unimport`, object road only, no wake, no ring, no nudge). The engine's `importOf` builds each order already level with its row: status done, `queued` matching what the row holds (never `closed`, `queued.close`, `redate` or `cancel`), `ack` on the row's day with no draft behind it, `rateAsk` set, `imported` and the row's `rid`. So `orderWork` owes nothing, and the pass finds an imported order's row by `rid` first (`isImported`, `rowOf`), its ack read as landed, so a Correction that moves the key moves the order. Its row's past undos are written into `orders:fixed` before it lands, and `undoFixes` skips any undo dated before `importedAt`. It refuses a fold gift, a cancelled, written-off or owing row, a test account, a shared key, a row an order names, a row with anything on its way, and a trip not whole. An imported order is changed on the book: the Desk refuses its amendment and Salt Admin draws no Change, Cash received or Handed over on it. The laptop's road is `tools/orders-import.mjs` (`--dry`, then `--run`).

**Every sale has its order** (21 Nov 2026, item 2 of docs/plan-ledger-simplify.html; the roads: docs/DESK.md "Every road that mints a sale"). The tie-out returns `orderless` beside `faults` and `waiting`: every live customer row no live order names, by `rid` or by its key's row as `rowIndex` reads it (the engine's `orderlessSales`), less the rows that need no order (`ORDER_NOT_NEEDED`: a gift or reward unit, cancelled, written off, nothing to carry) and the known ones (`ORDERLESS_KNOWN`, each with its reason). Each is said as who it is (`rowWho`: code, book, size, total, the day sold) and what cures it (`ORDERLESS_SAY`). It is never a fault: `clean` and the Ledger check's count leave it out, and `deskImport`'s clean gate reads only faults and waiting, so a settled orderless row is imported like any other. Salt Admin's Ledger check draws it under "Sales no order names". Salt Admin's `sale` road is refused 409 with "Order for them" unless the request carries `recovery: true` while D1 `sale_recovery` is on (migrations/0025, shipped off, his call to turn on for a Counter outage); such a sale's draft carries the drafter's `NO_ORDER_FLAG`, frozen with its flags.

**An amendment waits for its row.** The pending row reaches the book by the long road: queued,
drafted, approved, folded, mirror re-seeded. Until `OPEN.byKey` carries the key, the reconcile holds
the amendment rather than queueing one the drafter would refuse, so a customer paying early puts no
refusal on his phone. A mirror that cannot be read holds everything.

**ONE TAP A STAGE, ON AN EXACT MATCH** (S11, his decision D6 of 24 Sep 2026). The card's taps approve
the row they make, in the desk Worker, and only if the real draft equals what he was shown. His yes is
a row in `preapproval` (`migrations/0011`): the digest of what he saw (`stageDigest` in
`src/drafter.js`), spent by the drafter the moment the row is drafted (`preFor`, `applyPre`): equal, the
row is approved where it is drafted; different, it waits under Approve, marked "differs from what you
saw" with what he was shown beside it (`GET /drafts` carries it as `preapproval`), and a yes is spent
once. **A flag that says only how old a snapshot was is the read's, not the row's** (20 Nov 2026, his Received on a claim
stranded by a fold between the draft and his tap): every stage but the pending row leaves the pricing and open-order
snapshot-age flags out of its digest (`rowFlags`); every figure and every other flag still counts. **Accept** (`POST /orders/<id>/accept {delivery, hash}`) answers a preview (`POST
/orders/<id>/preview`, which drafts the row against the mirror and stores nothing): it drafts again,
refuses with the fresh preview if the digest moved, records the yes, queues the pending row itself and
runs the drafter; the digest covers every field of the row, every flag and the pricing version (the
snapshot's `v` and a digest of the rest). **Step 2 (his Q10 of 28 Sep 2026): the price at Accept.** Both take an
optional `total`, the goods for this one order, up or down: the row, its key and so the digest are drafted at it, and
under the floor at that size (`floorFor`) or at nothing it is refused, and so is any price on a size with no floor of its own
(none known, or only a carded size below it): it is accepted at theirs. The card has a Price field a line (a sheet's too),
filled with what they placed it at, the floor said under it. `ackOnApproval` sends it with the acknowledgement, the only
move the Counter takes a `total` on (`decideDesk`); the order keeps what they placed it at as `asked`, their Goods line
saying so, and the row's note says it. Offered again, the order keeps its own total. No pricing state moves: the board,
`TIER_OF` and `PRICE_SET` stand, and what they paid never lowers a card. **Only an approved row moves the order** (`ackOnApproval`:
the key and moment marked first, then acknowledged with the charge), so a row that differs leaves the
customer reading Placed, and his approval under Approve moves it then. That is the one stage the desk
queues itself, because the row must exist before the order moves; `deskPass`, beside the reconcile,
follows it up each minute: it spends a yes a fault left waiting on its drafted row, and tells an order
its approved row again until `acked_at` says it was told. His approval under Approve spends any yes behind the row.

**The later stages are one tap too** (S11 11.12): **Collected or Delivered** (`/handed {qty, close}`,
the running total, in the order's own mode; `close` under the size is 11.9's close, previewed as the one
Correction it makes, `closeEntry`, and offered again as Collected's; a close under what they have paid files its yes
like any other since 06 Oct 2026, the answer carrying `refund`, the difference opening as a `customerRefunds` row when
the Correction folds, the engine's `refundOnOverpay`), **Received** (`/received {amount}`, their recorded payment
in his bank; the site already counts it) and **Cash received** (`/cash {amount}`, money taken at the
counter: the site's `cash` event marks the order paid at once, in cash and as his, which stops the chase,
and moves the ledger's mark of the money by the same figure, because the Fulfilment is the desk's own
entry, `counter: true` and `by: "desk"`, queued by `deskPass` once the row is on the book; the bare move
route refuses `cash`, and the tap is refused while a payment of theirs still waits to be queued). Each builds its
entry as the reconcile will, drafts it now, or before the first row lands against the book as it will
stand (`withPending`), and records that digest; the drafter spends it when the real row is drafted, only
if the kind, party, target, date, figures and every flag are equal (no pricing version: the first row
landing is itself a fold). **Such a stage never waits silently**: the answer carries `waits` and "Booked
when the first row lands". A Received on a payment already drafted is tested at the tap.

**A rejected row is offered again** (S11 11.13). His Reject on a site-made draft is written onto the
order (`sync` rejected) and spends any yes waiting on it, and the move is offered again under a FRESH
entry, a new moment and so a new draft id, the rejected id being refused for good: the stage's own tap
(Accept on a pending row, against its preview and the charge the order already carries; Collected,
Received or Cash received at the rejected figure) or `POST /orders/<id>/again {stage}` (pay, cash, move,
cancel). Not needed (`{drop: true}`) files rejected stages as `covered` (`covered:<rid>` against the hand row that holds a paid order's cash, which one row can hold once), offering nothing again and drafting nothing: with no row on the book (his pending row rejected, no draft approved) it covers every rejected stage at once, refused while a payment claim is among them; with a row it covers one named cancel, move or amend, never pay, cash or a pending row; any live yes on a stage refuses all. The fresh entry keeps the move's figures and day, and is approved as it is drafted only if it
equals what he was shown. Cash offered again never raises the order twice. `GET /orders` carries `again`,
the stages each order has to offer, read off the drafts, and `yes` where his Accept is given and not yet spent
(`waiting` or `differs`), when the card offers no second Accept and says where it waits; a row dropped because they withdrew (11.10) is
not his rejection and offers nothing.

**A withdrawal before the row is approved drops it** (S11 11.10). The customer withdraws while the
pending row still waits under Approve, with nothing paid: `dropAck` rejects that draft as `withdrawn`
(filing it rejected first if it is not drafted yet, so no drafter part-way through a pass can draft it
after), takes it off every queue, and marks the withdrawal told, so no Cancellation waits behind a row
that will never land. **An approved row is never dropped**: its Cancellation follows it as before. Money
paid keeps the row too, the refund being the book's to carry, and a cancellation of his own keeps the old
road.

The username-to-code map the relay needs is written to the DESK's
KV as `stmt-users` by every publish; the site never holds it, and an order whose username the map
does not carry is reported as `unmapped` and waits rather than being guessed at. An Amend ID the Book
booked since that publish is followed at once (`usersMap`, `docs/DESK.md`, S5f-4).

**THE CHASE** (v700, his instruction of 18 Sep 2026; twice a day from S12 12.3, his decision D5 of 24 Sep 2026;
**every hour from 08:00 to 22:00 since V5**, his answer of 29 Sep 2026). This is the **first clock the statements Worker has ever
had**: until v700 it woke a phone only as a side effect of the desk touching an order.
`wrangler.stmt.jsonc` carries `"triggers": {"crons": ["0 * * * *"]}` and `stmt/worker.js` exports a
`scheduled()` handler beside `fetch`.

**Who is chased.** `isAdvance(o)` in `stmt/orders.js`: the order is agreed (`ROWED`) and its goods are
ahead of its money as the engine reads Open · Advance (24 Sep 2026): the share handed over above the
share of what is owed that is paid, the delivery charge in what is owed because that is what the
customer is asked for. The same test (`aheadOnGoods`) withholds cash on handover. A customer who has paid nothing on an order he has not touched yet is not
chased, because nothing of his is in their hands: **only goods received are chased**. `toChase(env, at)`
groups them by CUSTOMER, and leaves out an order inside its day's grace or with a claim waiting.

**When.** **Every hour from 08:00 to 22:00 in Kuala Lumpur** (`chaseSlot`, `CHASE_HOURS`; V5, his answer of 29 Sep 2026,
"hourly", in place of D5's 10:00 and 18:00) **for three days from the oldest unpaid handover, then at 10:00, 14:00 and
18:00** (`chaseDue`, `chaseDay`, `CHASE_LATE_HOURS`; his "taper" of the same day, the handover day 0): the cron stays hourly
and the code decides, so every other tick returns before it lists anything. **From the day after the
handover** (`graceOver`): `movedOn`, the Kuala Lumpur day of the last handover, must be before today,
so a customer paying cash at the counter is not asked again that evening; an order with no `movedOn`
is not chased. **Paused while a claim waits** (`claimWaits`): a claim of theirs he has not answered (S6). **Stopped** when what was received is paid, which is `isAdvance` going false,
his cash included once the return leg (v764) carries it to the order, and stage 11's Cash received when it lands.

**How often.** One wake a slot per customer, not per order: two unpaid advances are one person's
problem and one banner. The cap is the chase mark, `chased:<username>` in the order book's `meta`
(`markChased` reads and writes it in one step), holding the slot's **hour bucket** (`hourOf`,
whole hours since the epoch), so a tick that fires twice inside one hour cannot chase twice. It lapses
after two hours, so a customer who settles up leaves nothing behind and there is nothing to turn off.
The test account `0000-0000` is skipped, because it is counted nowhere. Until S12 12.3 it was every
hour, day and night, from the first top of the hour after the handover.

**What it sends.** `wakeCustomer` with its own kind, `due`: the banner reads **A payment is due**,
never "Your order has an update", and a tap opens the oldest order it is about. A phone filed before
its keys still gets the payload-free wake and the old fixed words (Notifications, below). The handler
logs its counts (`chase: {slot, woke, held, quiet}`)
because every push path on this site swallows its own failures, and a wake that reached nobody and a
wake that was not needed look identical from outside.

**AND THE ASK, HOW WAS YOUR ORDER** (F10, his Q9b of 28 Sep 2026), at the same slots. `toRate(env, at)` names each
order whose units are all handed over (`handedAll`, never a part handover or a cancelled order), not rated and never
asked, whose last handover (`movedOn`) is at least `RATE_AFTER` (2) days before today and under `RATE_UNTIL` (14), so an
order from before F10 is never asked about. `markRateAsk` writes the ask on the order first, as its own event
(`rateask`, one of the book's writes, folded as `rateAsk`), and only the call that
wrote it wakes: a tick firing twice asks once. One wake a customer a slot, kind `rate`, **How was your order?**,
opening the newest order it asks about; the test accounts are skipped, and so is a customer owed a chase that slot
(nothing written, so a later slot asks: the two banners share an order's tag and the later would replace "A payment is due"); the handler logs `rate: {slot, asked, quiet}`.
**AND THE REMINDER TO A LATE REGULAR** (the price band's version 3, his answers of 13 Nov 2026), once a day at 10:00 Kuala Lumpur, after the chase and the ask. The publish writes KV `remind` = `{username: last order day}` (`remindMap` in `tools/stmt-publish.mjs`) off the snapshot's salt habits: a regular the engine reads late or lapsed who owes nothing (the habit's `owes` and the live statement's owed), never a partner, a bucket, a party with a write-off (`writeOff`), one banned or departed (`peopleOut`, off the book), one with an order open on the book (`pend`, `toGet`), a code with no username or a practice account; no snapshot, no list, and the last one stands. `sendReminders` (`stmt/remind.js`) sends one wake of kind `remind`, **Time for more? Your usual is one tap away.** (`news.remind`; no product word, figure or name), sealed `{k, o}` with no order. A cycle is the last order day: `reminded:<username>` holds the day, written BEFORE the send (a tick firing twice sends once, for 120 days), and a new order moves the day, so the next cycle is reminded again. Skipped, and unmarked: a practice account, a customer the chase is waking this hour, and one with an order open on the Counter (placed, agreed or ready, read from the order book at the send). The banner's tap opens the Counter at `#again` (the service worker's `again`, also posted to an open page), and the page lands on Order at their usual (`goOrder` over `oUsual`), never on his view or where nothing can be ordered. The practice accounts show the tap's case (a size ordered more than once, still on the list). The handler logs `remind: {sent, quiet, held, open}`.

A phone with no push meets the same ask as Home's card (`homeRate`, the same two days and fortnight), and the order
itself asks for good once the two days are past (`oRate`). **The rating** is the customer's `rate` move, `POST
/orders/<id>/rate {stars}`: a whole number from one to five, once every unit is with them (`e.rateEarly`), once
(`e.rated`; a second is refused, never a change of mind), folded as `rating: {stars, at}`. It marks `last-theirs`
`|rate`, so his minute nudge says **A customer rated an order**, and its tap opens the order on Salt Admin. **What Salt Admin
shows of it** (v1725; nothing drew it until then): the order's card says Their rating over its steps, the five marks, the figure
and the day, or under them that they were asked and have not answered, never of an older sale (`ordRating`); its row under Done
carries the marks (`starsNode`); and the customer's page says Their ratings, the average and on how many orders
(`acctOrderCount`), never a practice order's. A rating in the last fortnight keeps its order on the Desk's
default list (`ratedSince`), and `GET /desk/orders?all=1` carries every one. **It prices nothing**:
no entry, row or note reads it, and a rating queues no stage (`orderWork`). A word about the order goes on its thread.

**WHAT EACH SALE MADE, AND SALT COUNTED EVERY OTHER SALE** (his words, 27 Dec 2026: "more useful to me is the gross margin from that sale",
"a salt count must be done every other sale, to ensure accuracy of such"). `GET /all/maker/margins`, relayed to the Desk's keyed
`/_internal/maker/margins` (`src/margins.js`), a read that writes nothing. A sale makes its goods less the cost stamped on its row, the
delivery charge apart, and **on salt less its share of the units its count found missing**: the units short at a count, shared over the units
sold since the count before, each at that sale's own cost. A surplus is no gain; units short with no sale between two counts are charged to no
sale (`last.unshared`); a gift, a reward, a loyalty unit, a rebate, a cancelled and a written-off row are no sale; a row with no cost states none.
The book holds a handover and a count by the day alone, so on a count's own day the moment decides: an approval's id is when its entry was sent
(`readMoments`, sixty days of the draft table by its primary key), and where that cannot be read the day stands (`byDay`). **What Salt Admin draws**
(`madeLoad`, asked when the orders move or five minutes on, never on the practice surface; a failed read leaves what stood): a row under Orders,
Done leads with the margin and says "margin of" its goods, or "uncounted, of" while a salt sale waits for a count (`madeTrail`), and a loss is
in the tone of a loss; the line over the list is what the sales shown made, of what they sold for, and how many wait; the order's card and a book
row's say how the margin is made up (`madeGroup`), or, with the goods still to go, what is expected at the trade reading's cost. **The count** is
asked for once two salt sales have gone out since the last (`COUNT_EVERY`), as a to-do on Needs you, Count the salt (`countNeed`, `need.count-due`),
which opens the Stock count form on salt and today and stands until a salt count waits under Approve. It holds no sale up. The Week's Gross
margin reads the stamped cost alone, so before the missing units; the Desk's Financials carry them inside the cost of goods, by the month.
`test/sale-margins.mjs`.

**ONE THREAD AN ACCOUNT** (Step 7, his Q5 of 28 Sep 2026): a question about no one order. `{id: "thread", u, kind: "thread",
at, msgs[], quiet?}`, folded in the order book from `tsay` and `tmark` events under oid `thread`, one row an account in
its own table `thr`. With no order book bound a line is refused (`e.threadOff`, 503) and the read is empty. Routes: `GET` and `POST /thread` on their session (a line
under its device-minted `rid`, so a retry lands once), and `GET /orders` carries `thread` beside the orders (the orders,
the claims and the thread read from the book in ONE round trip, the book's `mine` through `accountBook`, since 06 Oct 2026;
it was three, every ten seconds for every open page); `GET
/desk/threads` (every thread, newest first) and `POST /desk/threads/<u>` `{message}` or `{noReply: true}` on the desk key.
Theirs: 200 characters, 100 a Kuala Lumpur day (`e.threadCap`, 20 until 27 Dec 2026); his uncapped; the last 200 lines kept. A line of theirs marks
`last-said` and touches no order; his wakes them as kind `message` (`Counter says:` and his words in quotation marks, tag
`m-thread-<at>`, a push topic of its own), a tap opening `#thread`. The page opens it in a Sheet from Home's card and a
row on Account and reads it every `THREAD_POLL_MS` (2 seconds) only while the Sheet is open and the page showing. A test
account's thread lives in its fixture (`exampleThread`, `exampleSay`); the desk cannot write one.
**His side** (7b): the desk Worker's keyed `GET /threads` (each with its desk code) and `POST /threads/<username>`, which
sends on only `{message}`, past `siteWords`, or `{noReply: true}`; `GET /orders` carries `threads`, and `/push/summary`'s
lines take their thread lines too. On the desk a thread whose last line is theirs and not marked No reply needed counts in Waiting on you; Salt Admin reads its chat every 2 seconds (`chatMs`) only while one is
open and showing, and once a minute while the live socket is up. `public/sw.js` never caches `/threads` (`salt-shell-v7`).

**A CRON REACHES PRODUCTION ONLY THROUGH A DEPLOY OF THAT CONFIG.** `wrangler.stmt.jsonc` is on
`cloud-commit.yml`'s push paths (since 03 Sep 2026), so a push to master that touches it runs the job, and its
`Deploy the statements site` step deploys it. `public/rev.json`'s id does not cover it, so `tools/update.mjs`
reports the phone current and ships nothing: a laptop change not yet pushed, or a push whose Actions run was
refused, needs `npx wrangler deploy -c wrangler.stmt.jsonc`.

`wrangler.stmt.jsonc` sets `preview_urls` to `false` (09 Oct 2026, as the desk did on 03 Oct 2026), because a version's own preview address would sit outside the Access application that covers `/all` by hostname. Nothing used one (checked 09 Oct 2026: no reference in the repo or the workflows).

**AND A PAYMENT THAT COMPLETES AN ORDER WAKES THE PHONE** (v700). It is the one customer move worth
waking for, because it is the only one whose answer arrives after they have put the phone down;
every other move of theirs happens with the page in front of them. The page's own words are his:
"Your order is now complete. Thank you for your loyalty."

**HIS ALERT ON A NEW ORDER** (v675, 16 Sep 2026; silent before it, because the switch left with the
phone app at v387 and nothing had subscribed since). A placement writes `last-placed` in the site's
store; the desk's every-minute cron reads it through `/desk/orders/last?work=1`, one read that also
carries the orders the reconcile owes (`tickRead`, fold 5.6; a Counter answering the marks alone makes
the reconcile ask `/desk/orders?work=1` itself), and a moment newer
than `orders:nudged` wakes every desk subscription asking for `orders`, once. The switch is **Alert me
to new orders** on the cloud desk's Orders card, per device: it subscribes with `topics: ["orders"]`,
so a row he entered himself does not wake him, and hands the write key to the service worker, whose
banner then reads New customer order and opens `/desk#orders/newest`, the card of the newest act, which is the
one that woke him (the address carries nothing else). A subscription with no topics hears
everything, as at v321. On an iPhone the desk has to be opened from the Home Screen. **His wakes name
the kind of act and never a code, a username or an amount** (S11 11.16): New customer order, A customer
wrote, A customer says they paid (their word until he checks it), A customer cancelled (`NEWS_WORD` in
`src/orders.js`, carried in the summary while fresh); a placement clears older news, so a new order is
never titled by a payment's, and `public/sw.js` takes news as a title only in letters and spaces.

**Notifications.** The page polls the customer's orders every ten seconds while it is on screen;
a hidden page's tick reads nothing, and its return re-reads the account and the orders.
For a closed page the site has its own Web Push pair. **The banner is a plain sentence of its kind, in his words** (S12
12.2, his decision D4 of 24 Sep 2026; his sentences of 28 Sep 2026, Step 1b): each move sends `{k, o}`, a kind and the order's id (and its sheet's, `s`), with the case its body is chosen by (`v`, `payCase`: owed, waiting on his Received, or paid) and, on his line or his reason at Decline or Cancel, his text (`t`, cut to 200, checked by `siteWords` on the desk), derived
by `wakes` in `stmt/orders.js` off the event and the order it folded into, sealed
for that one phone by `sealFor` in `stmt/push.js` (RFC 8291 aes128gcm, WebCrypto, one record), and
the service worker at `/sw.js` shows the kind's title and body from `news.*` in `stmt/words.js`: confirmed (pay now on
an order paid in advance, `prepay`; on credit otherwise, due at Ready), ready to collect or on its way, his line (`Counter says:`,
his words in quotation marks), payment received or not found yet, payment due, delivered or collected (in part or in full),
complete, declined or cancelled with his reason. **Never an amount, a product or a name**; the suite reads every word.
One banner an order: the notification's tag and a sealed wake's push `Topic` are per order (the topic a
digest of the id), so news of one order never replaces another's on the lock screen or at the push service; a line
of his takes a tag and a `Topic` of its own (over the order and the line's moment), so none of his words is replaced
unseen. **Ready is his to tap again** while units are still owed on an order at ready (his 1.13 and 1.14), telling them
the rest is ready.
**11 Dec 2026 (his word: "make sure all notifications go to the right part of each apps"): A BANNER OPENS THE PART
ITS KIND IS ABOUT.** On the Counter a banner about an order opens it at `#o=<id>/<part>` (`stmt/sw.js` `PART_OF`): his line at its newest line, the rating at
Rate, his figure or the change that needs their yes at the price part, a payment, a payment due and a change to what it comes to at the Bill, and a kind whose
case says they owe (`payCase` owed) at the Bill too; every other kind at the order's top. The page brings that part into view after the order opens (a part not
drawn on the order leaves it at its top), and keeps it through a lapse as it keeps the order. On Salt Admin a wake that names an order carries, beside the
kind's place, the order's want (`stmt/admin-sw.js`): `#order/<id>` its card, `#money/<id>` its Money received, `#reply/<id>` its conversation in Messages with the box ready
(since v1621, `openOrderChat`), the first two opened once the orders are read, in the part the order is filed in (`stmt/owner.js` `ordWantSet`); a wake naming none opens the place (a cancellation Ended, a rating Done, rows
Approve), and a customer's line the newest line waiting on him (`#said/new`: an account's thread or an order's conversation, both in Customers, Messages). A Salt Admin page from
before the want reads the place alone, and a banner the old worker showed, tapped after the new one took over, is given the want its order and place name.
Something needs you opens Needs you. Needs you's order line opens its conversation and two payments at Money received. `test/notify-landing.mjs`.
**A TAP CLEARS WHAT IT ANSWERS** (his word of 30 Dec 2026), on Salt Counter and Salt Admin by one copy (`CLEAR_JS` in `stmt/sw.js`): the banner tapped, and every
other in the phone's list under its tag, about its order, about an order placed on the same sheet, or, on the Counter, about the account's thread. Anything else
stays. A wake carries the sheet's id (`s`, `onSheet` in `stmt/push.js`) sealed beside the order's; an order placed alone carries none. Where the wake names no
order (the Desk's minute pass, rows to approve, and on Salt Admin a customer's line on their thread or a claim on their account) the tag alone says what
goes with it, so two customers' lines go together on an iPhone, as they already share one banner on Android; Needs you lists each. An iPhone replaces no banner by its tag (WebKit bug 258922, open when read
on 30 Dec 2026), so banners of one order stack there, which is why a tap closes them all. The Desk's worker clears by tag alone, since its banners name no order. A
phone that cannot list its banners (an early iOS 16) closes the one tapped, as before. Not yet seen on a phone: verified in the workers' own handlers alone.
A tap opens the Counter at `#o=<id>`; a Counter page already open (never a guest board or Salt Admin in
another tab) is sent a message instead, re-reads its orders, patching only what changed, and opens that one,
or, its session lapsed, keeps it until the phone is back in (reopened from its memory, S3 3.5, or signed in
on the Sheet). A return to the page (S3 3.5) and a lapse reopened patch the orders the same way, so an open
order and a half-typed line survive; only a head of the tab the account now draws differently (the prices, the
payment page, the open orders reaching or leaving the limit) draws the tab again. Neither ever draws the order sheet or
its check; only the sheet's limit step, which holds nothing typed, follows the orders. A subscription filed before its keys gets a payload-free wake and the
fixed words (Order update), so nothing already subscribed went dark; the page re-files the keys at the next
sign-in. A notice keeps its own road: its wake carries no payload, and the service worker reads
the public `bulletin` (v761). The lines already up, set again, store nothing and wake nobody
(`unchanged` in the answer; Salt Admin says "That notice is already up. No phone was woken."),
and Salt Admin's Notice box empties once a notice is set (11 Oct 2026). On an
iPhone the page has to be on the Home Screen first; the copy says so. A subscription is filed at
`push:<username>:<endpoint hash>` with the phone's two keys, `p256dh` and `auth`, when the page sends
them (`pushKeys` in `stmt/push.js`); a pair that is not one is dropped and the record kept without it,
and a pair that passes the shape check but will not seal gets the payload-free wake.

**On stays on, and a test proves it** (28 Dec 2026, his "able to turn on notifications, but does not persist"). Salt Admin and the Desk read the
browser's subscription alone, so one the browser had dropped read as Off though he never turned it off, and Settings' line on Salt Admin was painted
before the phone had answered and kept saying Alerts off. Each now keeps the choice on the device (`salt-admin-push`, `salt-alerts`; the Counter had
`salt-push-off`): on opening, a dropped subscription is made and filed again while the browser's answer is still yes, once more on coming back to Salt
Admin until it is confirmed, and a browser that has since said no is named with its way back. Salt Admin's worker does the same on `pushsubscriptionchange`.
A likely cause, unverified on a phone: Salt Admin and Salt Counter share one address, and Android keeps one notification permission an address, so
turning one app's off drops both apps' subscriptions. **Send a test** stands on all three while they are on, and rings that one device: `POST
/all/push/test` and `/push/test {endpoint}` (`wakeTest` in `stmt/push.js`, `{k: "test"}` sealed to that record, one in five seconds), and the Desk's
`/push/send` with `endpoint`. A record the push service gave up on answers `gone`; the page subscribes again and asks once more.

**Alerts of his own** (28 Dec 2026, his picks: which alerts, the wording, the look; and "prioritised" by themselves). For Salt Admin alone: a customer's
banners are the Counter's own words and the Desk's say what the Desk knows, and he asked for neither. Settings, This device, **Alerts and wording**.
- **Priority is the kind's own** (`OWNER_LEVEL` in `stmt/push.js`, the one copy), and nothing sets it. First: a new order, a payment to check, rows to
  approve; a solid icon, and on a computer the banner stays until it is answered. Next: a message, a price accepted or refused, a cancelled order.
  Last: a rating, with no sound and at the push service's normal urgency. No page can set the order of a phone's own list, nor a sound: both are
  the phone's.
- **Which alerts**, a phone at a time: a kind turned off is on that phone's record as `off`, and `wakeOwner` sends it nothing. It counts as sent, or the
  Desk would ring for what he silenced; where another phone's send failed it does not, and the Desk rings as before. It still counts in Salt Admin.
- **His own words** stay on the phone, in its IndexedDB (`salt-admin-alerts`, `ALERT_STORE_JS`), read by the worker at the banner, so a name typed there
  never reaches the site (rule 2). A store that cannot be read, or says nothing for 1.5 s, shows the usual words.
- **An icon a kind** and Salt Admin's keyhole for the status bar: `/alert-<kind>.png`, `/alert-badge.png`, outside `/all`, drawn by Ambient
  (`tools/app-icons.mjs`), carried by `tools/stmt-icon.mjs`.

**No secret goes under a header Cloudflare's logs show** (27 Dec 2026, his yes). Workers Logs keep each request's headers and hide a value only where
the name is cookie or set-cookie or holds auth, jwt, key, secret or token, so the desk key and customers' sessions stood there in clear.
`stmt/wire.js` holds the names and reads the old ones too, for a page open since before; nothing else may name them. The live socket's
subprotocol cannot be hidden, so the page offers a word in place of its token: the token's hash, which finds the session, and a second hash only its
holder can make (`sessionOfSocket`), good for the socket alone and while the session lives, fifteen minutes. **To replace the desk key**:
`node tools/desk-key.mjs --replace`, about eight minutes, one run at a time in a quiet hour, neither Worker refusing the other at any step, no value
printed; open pages' sockets drop and come back; stopped, run it again. After a rollback of either Worker past a replacement, run it once more.

**Setup, once:** `node tools/stmt-setup.mjs` mints `STMT_DESK_KEY` onto both Workers and the
site's push pair (`STMT_VAPID_PRIVATE_JWK` as a secret, the public key written into
`wrangler.stmt.jsonc`), then commit that file and push. Until the desk key exists the desk's
`/orders` answers 503 and the site's `/desk/orders` refuses everything; until the push pair
exists the page says notifications are not switched on.

### Any quantity, and Negotiate (his decisions of 05 Oct 2026)

- **Any quantity at an automatic price.** Each book's `TIER_RULE` carries `grid`, {min, step, max}: salt 0.5 to 25 in
  quarters, oil 10 to 50 in tens, candy 1 to 30 and rice 1 to 10 in ones (his word of 15 Oct 2026: each book is ordered in its
  smallest unit step, and `step` is that setting, read by the page's field, the Worker's `onStep` and nothing else). The publish seals each customer's `grid`
  ({min, step, max, p[]}, the engine's `quoteGrid` at their %) beside the board's `sizes`, and writes the steps alone,
  no price, in the clear beside the stamp (`priceSteps`). The stamp covers the grid. The page reads every figure through one
  `priceAt(P, q)` and works nothing out. The Worker refuses a size off the step (`offStep`) or over the max (`overMax`,
  Negotiate's alone, and still a whole number of steps from the min: oil 60 is asked for, oil 55 is refused) and **a Place with no stamp** against a stamped list (as moved, 409 with the list). The desk Worker's
  card at any size is the engine's `quoteAt` on the snapshot's inputs and the % it carries per code (`lift`, read by `cardAt`).
- **Negotiate.** An order placed with `ask` (a figure of theirs optional, a number only) waits in `price` (asked). His offer
  is the goods alone (`POST /orders/<id>/offer`): drafted as Accept drafts it (never under the floor), filed as an ack
  pre-approval with no entry and `shown.offer`, digested on the row's figures and flags only (`offerDigest`), open 48 hours.
  Their Accept (`take`) is followed at once through the maker bridge and by the minute's `deskPass`; the row is drafted at
  the offer and his yes is spent only on an exact match, else it waits under Approve, marked. One live offer an order; an
  open offer freezes it (their amend and cancel, his decline and cancel: `offerOpen`); the lapse and the size are read at
  the take. Limits: two asks open an account, none while a claim of theirs waits, none for a friend (a `-R` bucket) or on a
  sheet; while the overdue gate is on the page closes the sheet, Negotiate with it (the Worker cannot read the sealed
  `pay`). Their view of it is `priceView`: {state, id, total, delivery: null, until}. Their Yes or No thanks names that `id`, and the order
  book refuses one naming an offer he has since replaced (`offerChanged`, 3 Nov 2026); a page from before names none and answers the
  open offer. The accepted price stays on that order.
- **His Accept, for their yes** (version 2, his decisions of 10 Oct 2026). `needsYes` decides it: goods above what they
  placed it at (to 2 places), or a window other than the one they chose. Never his first delivery charge, never a window on an
  order asked for ASAP, never a lower price. Accept with either is refused (409, `needsYes`), and the card, or
  Salt Admin's button, sends it instead as an offer of the whole order as he would agree it (`POST /orders/<id>/offer`
  with `slot`, the preview's `offerHash`): `{id, kind: "accept", total, delivery, slot, until}`, `until` from `acceptUntil`
  (48 hours, or the window's start when that is an hour or more ahead and sooner, else its end), the window cut to the hours
  as at an acknowledgement and refused once past. His yes is filed as an offer pre-approval and no row is queued. Their Yes
  is Negotiate's take, drafted and spent only on an exact match (D6), the acknowledgement carrying the offer's window
  (`slotShown`); their No thanks cancels the order at no cost; his Withdraw or the lapse (`acceptClosed`) leaves it placed,
  his to Accept at their terms, send again or Decline, and Accept then lets the old yes go. A sheet that would need their yes
  is refused (his Q7), and so is an offer with nothing to agree. Their view adds `from: "accept"`, the delivery and the
  window; it is never an ask (`askOpen`), and its push is `confirm`, words only.
- **The earlier move wins** (02 Nov 2026, his word; Fable's review of v1366). A void names the one offer it read
  (`voidOffers`, by `shown.offer.id`, in one conditional statement): a Withdraw lets go the yes of the offer the order book
  says it withdrew, the minute's pass the yes it read, and an Accept the yes of the offer it read as closed. So a newer
  offer's yes, filed between a read and its void and perhaps taken by their Yes already, stands and is followed to its row.
  A Withdraw their Yes beat, read so on the Desk or refused by the order book (`decideDesk`, so a practice order says it
  too), voids nothing and answers in words ("they said yes before your withdraw reached them: its row is drafted at your
  offer"), one plain sentence on Salt Admin. On a repeated
  request id the order book's answer at the move decides, never the read: a newer offer of his open or taken is refused as
  fresh, and one for their yes that has lapsed (`acceptClosed`) is not called open. `test/offer-race.mjs` drives each
  interleaving.
- **An offer they took that the book would not book is his to agree** (26 Dec 2026, his word). The book can refuse the row of a
  taken offer (a costlier lot since, a twin that day), with his yes waiting and tried again each minute or with none on file, or
  he rejects its row under Approve. The order is then placed, taken and with no row on its way (`takeStuck`: no yes with an
  entry, and the order marked waiting or rejected, or two minutes since the take). His Accept takes it at the terms they took and
  no others (`stuckTerms`): a price outside the band is asked his reason, unless the offer's yes kept one, and nothing is asked
  of them again. Offer and Withdraw say no row is drafted. Salt Admin draws those terms locked under Their yes, with Agree and
  Decline (`makerTakeStuck`). `test/taken-stuck.mjs`.

### Publishing, and the one-time setup

Statements reach the site through the two steps at the foot of job `chain` in
`cloud-commit.yml`. **`Deploy the statements site` uploads the site's CODE** and runs on a push
touching `statements/`, `stmt/`, `wrangler.stmt.jsonc` or the two tools, and on every fold.
**`Publish the statements, live` writes the site's CONTENT and runs on every run but the key probe**
(16 Sep 2026, on every deploy; every run since v701; what asks for one: "What asks for a publish", above): the content is the ledger and the master, so any version that moves a price makes a
published list stale, and v652, v654 and v655 each left the customers' pages on the lists sealed
at v651 while the desk quoted something else. Both run after every step the ledger needs, so a
fault in the statements can never leave a folded row unmarked. The publish is `tools/stmt-publish.mjs`: it
seals the live statement into each of the newest issue's records under the content key, stamps it
with `public/rev.json`'s Desk build id, puts
them all in **one bulk call**, retires every record the issue does not carry (so **issuing a
new set retires last month's**), and clears the attempt counters on a new issue only. **A failed
read of the store's `issue` is not a fresh store** (27 Sep 2026): only wrangler's 404 is absent, a
lapsed login is tried once more, and any other failure publishes as usual, clears no counter or
older tick, and says why in a warning in wrangler's words, his answer, since stopping would fail
the chain job and skip its suite. After the bulk write, every intended real account record is read back and compared in full. KV is
eventually consistent, so a record not yet read back is read again, alone, after 5, 10, 20 and 30
seconds (`ACCOUNT_READBACK_WAITS_MS`). A record that a later publish wrote over ours counts as
written (`supersedes`): the same username and issue, its live statement stamped strictly later.
The build id is not compared because a hash has no order, and the Counter withholds any stamp
the live Desk does not serve anyway. A record still missing or changed after the last read, or
one stamped earlier than ours, makes the publish fail before the Desk's account map is updated. The
Counter's `DESK` service binding and the Desk's `/stmt/rev` route use the existing `STMT_DESK_KEY`;
either missing configuration, a failed read, or an invalid id withholds the live document. The Desk
answers `GET /stmt/rev` before its human Access gate, since a service binding carries no owner JWT:
that one path alone, keyed and read-only, so `REQUIRE_ACCESS` "1" never withholds every statement. A change
to `wrangler.stmt.jsonc` deploys with the push that carries it (it is on the push paths); only one not yet
pushed needs the hand deploy. Without `STMT_KEY` in the cloud the records go up
as issued and "Now" is simply absent; the step warns.

**A run whose inputs did not move stands down** (Counter A step 0.3, his answer of 06 Dec 2026). Before any
work the publish reads the level of its last good run, the site's KV `publish-level` (nine digests, nothing of
any value), beside the level now: the build, the Book's revision and book, the day, the restock dates, the issue,
the test accounts, the statements, the code (every file it loads, found by its imports) and how it runs
(retiring, priced, and the key: none, or whether it opens the newest issue's first record). None moved: it says
so and stops, sealing and writing nothing. Otherwise it deletes the level before its first write and writes it
after its last, and only for a run that read back in full, read everything it publishes from and sealed under the
right key, so a run that stopped between leaves none and the next run publishes in full. Read back in full means
every key it wrote (Fable's review, 06 Dec 2026): every real account record as written, none of them a later
publish's (the store would then hold that run's content), and the keys beside them (the issue, `sheet`, `roster`,
`guestboard`, `assoc`, `remind`, `stocklights`, the fixtures), read once in one bulk read and each as written. One
that is not keeps the run green and records no level, so a key wrangler dropped while it exited 0 is written again
by the next run, not left until an input moves. The first run on a store with no level says
`no level is held from a good run`, then `recorded this run's level`. **A hand repair of the site's store
deletes `publish-level` first**, so the next run publishes in full over it:
```
npx wrangler kv key delete --remote --binding STMT publish-level -c wrangler.stmt.jsonc
```
Three things move with it. A wrong `STMT_KEY` set alone still turns the next run red, since the key is proved on
one record before a run may stand down (`keyOpens`), not left for the next run whose inputs moved. His test
accounts' fixtures, drawn relative to the run's time, are rebuilt only when an input moves, which the day does
once a Kuala Lumpur day: a case placed "55 minutes ago" can read up to about a day old, where the four-a-day net
kept it within about 6 hours (estimate). And the warnings a publish says of what it carries (a roster code with no
account and the `stmt-account.mjs --mint` to run, records with no username, a username with no code) are said on
every run that publishes, so at least once a Kuala Lumpur day, no longer on every run: a run that stands down stops
before them. A new input joins the level ("What asks for a publish", above).

**A read of the master holds the page's own memo** (`HOLD` and `heldRead` in `tools/book.mjs`, 27 Dec 2026). An approval's run reads the
master twice, in the export (`tools/ledger.mjs`) and in the publish (`readBook`). Each took 100 to 140 s of the run: a reader outside a
render keeps nothing, so 66 days of cover were worked out about 119,000 times. The snapshots that read a price, a restock plan or the day's
market (the open position, the market line and the observations in `pricingSnapshot`, stock, forecast and supply) now run inside the page's
`taskMemo`, which drops the memo when that read ends; `pricingSnapshot`'s readings of one book already shared one. A read takes 3 to 5 s
here, every document the same. A new snapshot of that kind goes through one of the two: `test/extract-held.mjs` counts the days worked out
and holds the figures equal to a read with no memo.

**A statement sealed as it is read** (27 Dec 2026, `docs/plan-statement-on-read.md`). The publish above seals every account after an approval and
the Counter withholds a copy the Book has moved past, so a customer waited a run. On the `cloud` road the Counter asks the Desk for the one
account in front of it, and the Desk builds it from the Book as it stands (`src/stmt-live.js`, the rules in `src/statement.js`) and seals it
to that account's public key. Nothing is stored.
- **The road** is D1's `stmt_road`, moved by `tools/stmt-road.mjs`: `kv`, everything above and nothing else; `shadow`, the same to the customer, the
  Desk also building the document on each real open, throwing it away and logging the time; `cloud`, served, to the usernames in `only_users` or to
  everyone. `--go` takes his words and waits for the gate, 7 moves of the Book in a row compared with no difference (his answer, 27 Dec 2026);
  `--back` takes neither and is one row.
- **The question** is `/stmt/rev` as before, naming the account in a header (`stmt/wire.js` `ACCOUNT`), and `X-Stmt-Head: 1` on an open page's poll, which wants no document.
  `X-Stmt-Have` says what copy the Counter holds, its stamp and its day: on the `cloud` road, while that is level, the Desk builds nothing and the copy is served.
  The answer adds `road`, `day` and one of `live`, `none`, `level`, `refuse`. A question naming nobody is answered as it always was.
- **The page says it can open one**: `X-Stmt-Can: 3` on every road that opens or re-reads an account. A page that does not say so gets the publish's copy.
- **What falls back to the publish's copy**: any other road, a refusal (`no account`, `not on the roster`, `moved`, `fault`), a Desk silent for 4 s, a
  document under a key that is not the record's, and more than thirty documents a minute for one account in one isolate. The copy is still held to its
  stamp and to the day, which a Desk too slow for the document is asked for alone (2 s); with that silent too, to the stamp, as on the old road.
- **`seen`** is what an open page compares, the stamp and the day. It is left out of an answer that is not level, so that page asks again.
- **The keys.** `sealPair` (`tools/stmt-crypto.mjs`) works an account's pair out of its content key, the same every run. The record carries `seal`, the
  private half under the content key; the Desk's KV `stmt-seal` holds the public halves (below).
- **The map** (`stmt-seal`, `keepSealKeys`) is one value: each account's code and public key, and what it was made with, `fx`, the last roster entry of the Book, and
  `voids`, how many the Book had taken back (`statements/_roster_export.json`, `markAfter`). **A code can be renamed away and given to someone else before the next publish**, and a map read then would
  hand the old holder the new one's statement (Fable's finding). So the Desk reads the map first and the Book after, asking it `?moved=<fx>.<voids>`:
  every code a registration or a rename named since and, where the count of those taken back has moved, every code of every one taken back (`movedCodes`),
  since a rename undone hands a code its old rows under the new holder. Such a code is refused, `moved`, until the publish files the map again. It is written only when it differs, which a
  sale never makes it; a failed write is a warning, and the run records no level, so the next one writes it.
- **The comparison** (`tools/stmt-compare.mjs`) runs in the chain right after the publish. It asks the Desk for every account at one moment, opens each with `STMT_KEY`
  and holds it to the one the checkout builds for that moment and that revision. A difference fails the run, puts the road back to `kv` when it was
  `cloud`, sends him a push under the tag `stmt` and starts the tally over. It compares whatever the road is; a Book that moved meanwhile is not compared, and
  it says so. An account the Desk had not heard of is asked about again after 65 s, since its map can be a minute old, and one still not there is on
  the old road: no difference, and no pass. While customers are on the new road, three runs in a row that could not compare, or a day with none, is red,
  wakes him and puts every customer back, as a difference does; `--go` then waits for a run that can compare. **It never fails the chain**, since the suite waits on the chain:
  its outcome leaves as `compared` and the job of that name turns the run red.
- **Salt Admin has no part in it**: it opens no customer's sealed statement, its credit is already the Desk's (`liveAcct`), and its account list stays
  the publish's.

`node tools/stmt-publish.mjs --dry <dir>` writes the bulk files and touches nothing. Each wrangler
call is a process, so it reads as little as it can (fold 5.5, 26 Sep 2026): the three lists that feed
only the retirement not at all under `--no-retire`, and no guest link, since every link reads the one
`guestboard` (18 Oct 2026). Every intended real account is verified by a separate bulk read, falling
back to individual reads with a warning if the bulk read fails or has an invalid shape. With up to a
hundred accounts, a scheduled run that publishes and records its level spawns seventeen processes (counted
off the code, 06 Dec 2026): the level's read, its clear and its write, the issue, the restock dates and the
last lights, the three test accounts' records, the bulk put, the real-account verification, the accounts'
public seal keys read (and written, the first time or after a new account), the desk's two keys put and read back, and the
keys beside the account records read back. One that stands down spawns one.

Both steps stand down while `wrangler.stmt.jsonc` still carries `PLACEHOLDER_STMT_KV_ID`, so
the site does not exist until the store does. The one-time setup, in **Command Prompt** from
the repo folder:

1. Create the store, and paste the printed `id` into `wrangler.stmt.jsonc` in place of the
   placeholder:
   ```
   cd /d %USERPROFILE%\Claude\Code\salt-command
   npx wrangler kv namespace create stmt -c wrangler.stmt.jsonc
   ```
2. Mint the key, once, and keep the printed line:
   ```
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
3. Write `statements\_secrets.json` in Notepad with the key and your master passphrase.
4. Set the master on the site, typing the same passphrase:
   ```
   npx wrangler secret put STMT_MASTER -c wrangler.stmt.jsonc
   ```
5. On GitHub: Settings, Secrets and variables, Actions, New repository secret. Name `STMT_KEY`,
   value the key from step 2.
6. Regenerate the current issue so its records carry the wraps, then commit and push. The push
   deploys the site and publishes, live.

Every wrangler command for this site takes `-c wrangler.stmt.jsonc`; without it, wrangler
addresses the desk.

**An open page follows a publish** (R1 of the Live and fast plan, 19 Oct 2026). The page's 10-second poll reads `GET /account/stamp`
beside the orders, the hours and the bulletin: on their session, the same check as `/account`, answering only the moments the publish stamped
in the clear (the live document's `at` and build id, the price list's `at` and digest, the associate card's `at`, the issue) and the
verdict `customerLive` gives (`current`, `updating`, `none`, `unavailable`, or `fixture` for a test account). No ciphertext, no figure, no name.
`openBeside` records the stamp each open was made from; when a poll's differs and the page is idle (no Sheet open, no field focused, no
field holding a line half typed), the page re-opens the sealed documents as a return does (`reread`), keeping the place and the scroll.
Otherwise it waits for the next poll; an unchanged stamp reads nothing more. A test account's stamp is its fixture's, on the plain road and
under `/all/test/c`. Tests: `test/counter-stamp-route.mjs` and `test/counter-stamp-follow.mjs`.

`REQUIRE_ACCESS` on the desk does not touch this site, and never will: the two share nothing.

## The master account at `/all`, guest links and printed boards

Moved from `CLAUDE.md` on 16 Sep 2026; the rules themselves stay there.

**17 Dec 2026, his word "Remove all links function. That is removed completely"**: the guest links, the associates' links, the join
links, the guest board (`/g/`), the join page (`/j/`), Salt Admin's Links part and every control that made, approved, copied or withdrew
a link are gone. A handed-out `/g/` or `/j/` address answers the shut page (404). The stored records (KV `g:`, `j:` and `guestboard`) were
left in place, since deleting live records waits on his yes. The sign-in links (`/s`, the one-time sign-in and the hand-over code) are not
these links and stay. What this section says below about guest links, joins and printed boards is history. In the same version every
conversation moved into Customers > Messages: an order's thread opens there from the order card's Messages row, which holds no box of its own.

- **No brand** (his instruction, 10 Sep 2026): nothing a customer holds may point at the
  ledger, and an eyebrow carrying the name undid that.
- **Needs you is a ranked inbox** (Phase 1b, 11 Oct 2026): every thing that waits on him is one card on the system's Action recipe
  (`salt-action`, coloured by its `--salt-sev`), headed Now, Soon or Watch, the oldest first in each. **Now** is a customer waiting:
  an order placed, a payment they say they sent (on an order, summed and as old as its oldest, or against the account), a message asked
  (an account's thread, or a question of theirs on an order, open or closed, that he has not answered and not marked No reply needed:
  the Worker's `awaitingAnswer`, kind Messages, `om:<order>`, which is also what marks that order Waiting on you in Orders), an account refused at an address. **Soon** is his own work: a Desk row to approve, an entry that did not get through (the drafter's
  refusal, a refused server-held entry), a stage he rejected under Approve, a guest link, an ID with no account, accounts nobody has been
  sent. **Watch** is the Desk's own count line, an override in force ("Closed until Fri 18:00") and a notice set. A card is its kind word,
  who (the code), what (book, units), its age (minutes under the hour, hours to two days, then days) and one **Open** that goes to the
  detail by `showPlace`: an order, a payment on an order or a question on an order to Orders, the stage it stands at (payments they say they sent to Payments), with that order's card open, a message to Customers > Messages with that thread open, an
  account beside the list on a desktop and on Accounts on a phone, a link to Customers > Links, a row or an entry to Orders > Approve, the
  hours and the notice to Shop; the Desk's line has none. **One filled pill, only where the page already has that exact action as a single
  tap**: (a Desk row to approve was listed here with its own Approve until 22 Oct 2026; since his multi-tick Approve, "no overlaps", it is on
  Orders > Approve alone and the glance's **To approve** tile counts the cards, linking there), and the guest link, the refused
  account and the accounts not sent keep the action they had. **A card is titled by what to do, verb first, then who, with the figure under it** (17 Oct 2026, "Agree CQ5-HAR's order", "Confirm CW4-FEL's 500.00", "Reply to CX7-LUM"); the kind word is a small eyebrow. **Its main button is on the card and reaches the same function the full card's button calls**, never a new road: Reply and Agree (which needs the delivery charge and the window) open the full card; a money tap asks once on the card, "Confirm 500.00 received from CW4-FEL?" with Yes and Cancel, and Yes calls `orderReceived` (an order with one payment waiting; several open the full card) or `sendClaimAnswer` (a payment against the account, after its rows are read as the card does; rows needing a look open the full card), under the one request id and busy flag the full card uses, so a second tap sends nothing. Practice accounts leave Now, Soon and Watch for one folded line at the foot, "Practice: N", which opens them in place, and are counted nowhere. The line under the title is "12 to do now · 11 soon", or "Nothing needs you"; **a failed read is named by its own banner**
  ("Couldn't read orders and rows and messages"), so a failed read is never taken for nothing waiting; the chips under it (All, Orders, Payments,
  Messages, Rows, Accounts) filter the one list and read nothing; they are drawn as the parts strip is (a `tablist` of `tab` pills, the one in
  force `aria-selected`), because the recipe draws a selected pill from `aria-selected` and `aria-pressed` is styled on a ghost alone. **Every item of the bars carries its count**: Needs you the Now, Orders
  the open orders (not ended or completed; only Needs you counts what waits on him), Customers the threads asked (the links waiting went with the links, 17 Dec 2026),
  Record and Shop none, the same on the rail and the bar and never a practice item. **It is read on entering and again every 5 seconds while it
  shows**, as Orders is: the orders and rows, the claims, the threads, the hours, the notice, and (after the page has read them once) the
  accounts and the links; a tick that finds the same answer, or the same failure, draws nothing (R4, 19 Oct 2026); the poll stops when another place shows or the page is hidden, and a page that comes back reads at once. **A tick reads
  nothing while an account is viewed as them**: the page hides his own then (`#roster` hidden), nobody is looking at it, and the read goes on the
  moment he is back (`tickPlace`). **It also stops
  when his Access sign-in ends**: the read that meets the lapse gives the page way to Sign in again (`ended()`), which clears the poll, and
  nothing sets it again on that page, so no further request goes to the login. No read
  starts while another of its kind is out (the newest review wins), a read that finds what it found last time draws nothing, and on
  Orders a poll leaves a part he has begun on (a field open, a claim opened, a slip open, cash held, a tap in flight) alone. **A tap inside
  Orders that redraws nothing (View slip, Close and lock slip) holds the Orders poll off that part until he leaves Orders or
  taps Refresh, and a claim's card opened holds the claims off until it is closed**: what it shows may be stale, and is never disrupted. No route,
  body, request id, retained send, vault or cash rule changed.
- **Salt Admin opens on Needs you** (S9 9.1, the plan's section 5): a card a thing that waits
  on him, its action on the card, the tap answered there. A card about an account opens it with its Open:
  from 1080px beside the list (the first such card's account until he picks one, the
  pane drawn again only when its account changes or the sheet is read), on a phone on Accounts. An associate's waiting link (Approve, the tier
  it quotes, Decline); an account refused at an address after ten wrong passwords, which may be anybody holding
  the username and never says the customer is shut out, read off the `fail:` brake by `lockedOut` (how
  many addresses and when it opens, never an address; the count off each key's listing metadata, which the
  brake writes, never a read a key, since anyone can mint `fail:` keys) with Send a sign-in link in two taps, one to make
  it and one to share it, so the share sheet never waits on the derivation; an ID with no account, which the
  fold leaves only when no spare was free (the standing link for strangers, and its Accounts row saying the
  same; Send off until the laptop mints it); and the accounts neither ticked sent
  nor ever opened, with **Send them in turn** (S9 9.6): each account's sign-in link is made as its turn
  opens, Share is a tap of its own, and a share that goes through ticks the account sent (the `sent:` tick
  both his devices read) before the next turn; a closed share ticks nothing and Skip leaves one for later. With
  no share sheet, Share copies the message and only his Sent it ticks. The refused card also carries stage 3's Show a
  code (`showHandover`), and every link a card or a turn makes is minted on `keyFor`, the one road Show a code takes too.
- **Each owner app counts the other's waiting items** (S9 9.8), a figure with no link and no name. **The figure
  is the desk's own Waiting on you** (the S9 9.8 fix): once its page has read both the orders and the drafts, and
  neither read failed, it sends `ordActs().length`, the count its Today row and Enter badge show (a new order, a
  question not marked No reply needed, cash to record, a payment they say they made), to the desk Worker's keyed
  `POST /orders/waiting`, and `tellWaiting` in `src/orders.js` relays it through the site's `POST /desk/waiting` into
  the clear key `desk-waiting` `{n, at}`; the first count of a load, every change after it, and the same figure again
  once its reading has moved on five minutes. `at` is the reading's own moment: the page sends its `age`, the older of
  its two reads (Approve polls the drafts alone), the site stamps now less that, and a reading a minute older than the
  one held never replaces it, so a desk left open elsewhere cannot overwrite a newer one. The cron no longer
  counts: its recount (placed, or their line last) missed cash and payments and ignored No reply needed. So the
  figure is as fresh as the desk's last read, and Needs you (a Watch card) says when: "N things wait on the desk, as at 14:06." Once
  an order has moved since that reading (the site's `touched` mark later than `at`, `moved` on the sheet's `desk`) it
  says so in the past tense: "Nothing waited on the desk as at 09:00, and an order has moved since." The
  desk's count of associate links waiting in Salt Admin went with the links (17 Dec 2026).
- **His places** (S9 9.2, made five on 11 Oct 2026): Needs you, Orders, Customers, Record and Shop; "Maker" is retired on
  screen. The system's App bar on a phone and its Desk rail from 1080px, a count beside a place that has something waiting
  (Needs you, Orders and Customers; Record and Shop have none; see Needs you above). Each place but Needs you has its parts as the system's tab strip, the first
  open with the place: **Orders**, drawn from 18 Oct 2026 as two strips of one list of parts: the six stages first, in the order an order moves (Received, Agreed, Ready, Delivered or paid, Completed, Ended, each with its count of what waits on him), then a smaller strip beneath for Approve, Payments, Group and Ledger; every part keeps its id, act, address and read, and `PARTS` is both strips together. A row is one line, the code, the mark with the size written once, the total, Deliver or Collect and the age. An order's card leads with the answer: at Received, **Agree** is the filled pill at the top with the terms it will send beside it in one line (`Delivery 10.00 · ASAP`, kept in step with the card's choices); until the figures are read it is a stand-in that sends nothing (`order.accept-wait`: it asks for the delivery charge and opens Change terms, else says it is reading). **Change terms** (the goods' price, the delivery charge and the time) and **Answer them** (the reply) are folded sections, shut until a tap (`order.terms`, `order.answer`; a question of theirs opens the reply); Decline stands apart at the card's end, in the flow and never sticky, as a ghost danger button (from 20 Oct 2026, on a placed order, Agree, Change terms and Decline stand in one row of three with the terms line under it, his canvas comment); the main action stands directly under the card's head, above Goods and Details, and each Orders strip is one row that scrolls sideways. The later stages lead the same way: Ready to collect or deliver, Handed over with its units and tiles, and their claim's Received and Not found stand at the top, Cancel at the foot. Nothing any button sends changed. The parts are (Placed, Confirmed, Ready, Done, Ended, Approve, Payments, Group, Ledger; Approve, from 17 Oct 2026 as the Desk's Order book holds it, is the Desk's rows waiting for him and the entries the server holds, and the old address `#record/approve` lands on it: the order review filtered by the customer's stages, an order in exactly one, and what waits on him a pill on its row and a count on its stage; opens on the first stage with something waiting; from 860px the first order of the stage opens in the detail column; the account
  **25 Oct 2026, on the Salt Commodities system (canvas Salt Admin Orders, his yes to Asks A to M):** the parts are two text tab rows on the Nav
  recipe, as Needs you's kinds: the stages **Placed, Agreed, Ready, Out or paid, Done, Ended** (was Received, Delivered or paid, Completed), each with the
  count of its orders waiting on him beside the word, then Payments, Group and Ledger; Approve's tab stays, hidden, the bar's Approve its road and
  `#orders/approve` its address. The line over the list is one Insight, the stage's money first (`ordLead`). An order is Needs you's card, 76px (80 from
  860): the way and the age, or why it waits in copper (asked, says sent, send again, their yes), the book's typed Product tag and the code, the stage's
  move as one filled pill (`order.move`: Agree, Withdraw, Ready, Handed, Received, Paid, Message; Withdraw, Ready to deliver, Handed and one Received ask once
  under the row and send what the order card sends, Agree, a collection's Ready, two payments and Message open the order, and Paid (11 Dec 2026) opens it
  with its Paid sheet over it) and the figure; the row is still
  the one button (`order.open`). From 1080px the list is a plain table, Book, Code, Way, Units, Waiting and Total under their names. A sheet's orders
  stand together under "Sheet" and the first order's reference, its delivery on the right. The open order's band names the book by its tag; on a
  placed order the terms stand in view (no Change terms, no fold), Agree and Decline in one row of two under them, Agree saying the one sum it sends;
  the reply's fold is **Answer**, its field Your line. Every book on Approve, Payments, Group and the Ledger is its typed tag (`bookTag`). What is below
  is the history of the earlier drawings; where it says otherwise, this paragraph is the page.
  **2 Nov 2026, the open order, both sides (his Orders canvas, page 2; his answer 4 of 31 Oct 2026 and "accept all asks as recommended"):** the open
  order is ONE card for two readers: the band, the Steps, the Bill as a settings list and the thread with its composer are drawn once, in `stmt/page.js`
  (`oBandOf`, `oStepsOf`, `oBillOf`, `oThreadOf`, `oComposerOf`), his page and the customer's passing their own words. No card around it on either
  side; its parts 24px apart on Shop's grid. His side, in Shop's order: the band and the Steps; the four figures (`salt-kpi--grid`); his decision as
  settings lists (Agree's Goods, Delivery and When; Ready; Handover; Money received) with the stage's ONE filled pill 16px under it and every other move a
  row (`asRow`); the Bill; the messages, every line of the order with his box in view (the fold Answer, `order.answer`, is gone: the box sends what its
  Send sent) and Save this line and No reply needed as rows; This customer (`order.customer`, opening their account) and the Order log (the History fold,
  its summary a row); and last, in ember and alone in its list, Decline the order, Cancel the order or Cancel the rest, each still asking on the Sheet.
  From 1180px two columns 24px apart (`data-ocol`: the decision left, the record right), at 1440 too. The customer keeps the mark, never a product word,
  what they owe in ember on the Bill's last row and one Pay under it. The open card is in its row's part (To do, Open, Done or Ended): until this version it
  carried the stage's name, which v1376's four parts no longer hold, and was swept hidden. **The open account** the same way: its head the band, where it
  stands a settings list, their waiting line a row (no longer a pill), Sign-in's rows with the one filled pill (Send a sign-in link) under them, Their %'s
  Send a row, and last Copy password and Sign out everywhere as ember rows, each asking on the Sheet first (Sign out everywhere's second tap retired).
  salt-ds 1.23.0 (#35): `salt-band--grid`, `salt-kpi--grid`, `salt-settings__value--due`, `salt-settings__row--total`, an action row's bare words.

  **2 Nov 2026, Orders on the canvas (his four answers of 31 Oct 2026; display and markup only):** the parts are ONE Segment of four, **To do, Open, Done,
  Ended** (`part.orders.todo`, `.open`, `.done`, `.ended`), To do carrying the count of what waits on him (`.salt-segment__count`). **To do is every order that
  waits on him, whatever its stage** (a placed one, a payment they say they sent, a stage he rejected, a question, a request to send again; a declined order
  with such a request stands there too); an order is in exactly one part (`ordPartFor`), and cash held for it marks it without moving it, so its card and its Undo
  stay. To do and Open list each **next step** under its own head (below, 30 Dec 2026), a month a head in Done and Ended, and each sheet (a sheet's
  orders at one step, two or more, stand under "Sheet", its reference, its delivery and the step, straight after that step's own head). **The More group is split up** (his answer D of 18 Nov 2026): Ledger check stands in every place's bar beside Approve (`bar.ledger`: a tick while the Desk's last tie-out was
  clean, the count of differences while it was not, read with the page and at most every ten minutes after, never a check of its own; `#orders/ledger` kept), Group orders is a
  part of Settings (`#shop/group`, the old `#orders/group` landing there), and Payments they sent has no row: its part and `#orders/payments` stay, opened by Needs you's payment
  cards, his alerts and the test surface's Payments place. From 960px a place's parts are underlined tabs (`amb-segment--tabs`) and every place's bar carries the live word, the
  time, the shop's state, Ledger check and Approve (while rows wait; Orders' always); a phone keeps the hero it had. **Approve has no control of its own**: the bar's Approve and the Desk's `/admin` land on `#orders/approve`, which still
  opens it, and the old stage addresses (`#orders/placed`, `/confirmed`, `/ready`, `/paid`) land on To do or Open (`PART_ALIAS`). The list has **no Refresh and no
  line under it**: the page polls and has the live socket, and a return to Orders reads again. The line over the list is one sentence, money first. A row is a
  settings row below 1080px (the book's typed tag, the first and a +N for an order of several books, the code, the second line saying what and how long, copper
  when it waits on him and ember when late, the total, the move as a lit ghost that asks once and sends what it sent) and, from 1080px, one plain table
  (Code, Book, Way, Units, Waiting, Total, move), drawn one at a time; the row's `aria-label` reads out every book. The Way is a word, never a row's id. The
  move is a ghost on a list; the one filled pill lives in the open order.
  **The next step heads the list (30 Dec 2026, his word: "Separate out or paid" and "make it easier for my brain to focus what to do next"):** Orders' To do and Open, and
  Needs you's To do, stand under one table of heads in one order, `STEPS` in `stmt/owner.js`: Confirm payment; Paid, hand over; Out, collect payment; New, agree or
  offer; Reply; Send again; Hand over; Get ready; Receive goods; Pay the vendor; Set records right; Sort accounts; then what waits on others (Offered, their yes; Waits under Approve; Out and
  paid; Ordered; On the way; Goods part received; Practice). `ordStep` reads an order, a row of the book, an order of several books, a same day and a purchase off its goods and
  its money; a card of Needs you names its own (`step`, else its kind's, `NEED_STEP`). Only a head with something under it is drawn, and none says a count. An order paid in full with goods to go is under Paid, hand over
  even while it is only agreed (its move is then Ready). A row of the book has no Ready, so it goes from agreed to Hand over. A row,
  order of several books or same day with a move waiting under Approve stands under Waits under Approve, never under Paid, hand over, since its payment is not yet approved; an offer they have asked about stands under Reply. Cash held for ten seconds moves no row. Within a step Orders
  puts the late first, then the longest waiting; Needs you the largest sum first, then the oldest. To do's purchases stand under their own steps, no longer ahead of the sales. Pending and FYI have no heads.
  The parts, the counts, the moves and what each sends are unchanged, and the Counter has none of it: a customer's order shows its own next step.
  **The counts (2 Dec 2026, his word):** To do and Open say how many orders they hold, Done and Ended carry no figure and are dimmed only while empty
  (`ordSegPaint`); the Orders count on the bar stays every open order (his rule of 3 Nov 2026) with the book's live rows, trips and same days, but a site order
  open by its status is counted only where the list files it, To do or Open (`ordFiled`, the part `drawMaker` files by): an order written off on the book is
  Ended and not counted. A closed order that waits on him (a question, a send again) is listed in To do and not counted, so the bar can read less than To do and Open.
  claims under Payments, the group orders under Group, Order for them at the head of the place), **Customers** (Accounts,
  Messages, Links, Associates: the list and the card, the chat, the guest links, the report card), **Record** (Entry,
  Customers, Pricing: the forms by the part they belong to; each waits for his approval under Orders > Approve) and
  **Shop** (Hours, Notice, Practice, This device: the operating hours, the notice, the three test accounts, and this device's unlock
  and notifications). `data-in` on a section, a card or a
  form names the places and parts it shows in (`orders` is every part of Orders, `orders.group` that part alone) and the owner's
  script hides the rest. **Each place reads only what it shows, on entering it, and a part on entering the part**: Orders reads the
  orders and the claims (the stages are one list, so moving between them reads nothing) and its Approve part the Desk's rows, Record the forms, and
  the parts of Customers and Shop each their own; entering Shop reads no order and entering Orders reads no form (Needs you reads what
  its cards are drawn from, and not again within 5 seconds of its last read). No route, body,
  request id or retained send changed. **The addresses**: `#needs`, `#orders`, `#customers`, `#record`, `#shop` and a part
  as `#orders/ready`; the old ones stay (`#maker` Orders, `#more` Shop, `#accounts` and `#links` those parts of Customers, `#cards`
  the associates' report card). A tap writes the address, so Back and Forward move between places, and a customer's place is never
  read off it. Every rule of the owner page in `PAGE_CSS` sits under `.adm`, the root of his page; the suite refuses one that does not.
- **Orders are a list and a detail** (Phase 1c, 11 Oct 2026, his decision 9): each part of Orders is a list of rows in `#makerOrderList`, the
  system's Inbox row (`orderRow`): the mark with its units, who by code, the pill Waiting on you when it waits on him (the stage is the part he is in)
  with what is asked of him beside it (Says sent, Offer again, Asked, Cash held, Practice), the units and delivery or collect, the age and the
  figure (goods and delivery). A row carries no preview, which is a read the Desk charges for. A row (`order.open`, key the order id) opens
  that order's card in `#makerReview`, **today's card with every control, request, request id and guard it had**, drawn for the order opened
  and for no other (`drawOrderPane`, from the read that stands; a tap that redraws keeps the order open). A closed order's card has its
  figures and nothing to move it by; one with a stage he rejected keeps its Offer again; one with a question of theirs he has not answered
  (the Worker's `awaitingAnswer`, read by `orderAsked`) has the reply and No reply needed alone, with no Decline, Cancel or reason; and cash
  held for an order keeps its Undo or Retry on a row of its own. An order with such a question is marked Waiting on you. Done and Ended each list at most fifty orders with nothing else asked of him, and every one that also waits on him (never dropped); its note counts what it shows against every closed order ("51 of 56 closed orders are shown."). **From 860px the
  list stands beside the card** (a grid of 280 to 360px and the rest, the card sticky and scrolling inside itself); **below it the card
  takes the list's place and has a way back** (`order.back`, the head of the card, which also returns him to the row he came from). Between
  860 and 1080px, where the App bar still stands, the page widens for Orders alone, the other places keep their 600px column, and the sticky card's height gives up the bar's (it was 40px under the fixed bar at 1024x768; now 24px clear). **Back,
  leaving the part, leaving the place, and the order leaving the part (agreed since) each close the card**; a read that finds the same
  leaves it, and tapping the part he is in does not redraw what he is typing in. A row tap takes him to the top only while the card's way back
  shows (below 860px); from 860px the list is the page's scroll and the card is sticky, so the page stays where it is and the card is brought into view. The ids `#makerReview`, `#makerClaims` and `#makerPools`
  ride on the moved containers, so the map's selectors and the maker tests find them. **The owner's script shares the customer page's scope**
  (`stmt/page.js` splices it in at the end of the page script), so a name it declares at the top must not be one the customer's code declares:
  `oOpen` was both, and View as them met "oOpen is not a function" until the owner's became `ordOpened`; `test/admin-orders.mjs` section 9 compares
  the two lists, every declarator of a `var` list included (the owner's `HOW`, which overwrote the customer's pay ways, is `HOW_IN`).
- **The pace** (30 Nov 2026, Ambient 0.7.45; `test/pace-admin-rows.mjs`, `test/pace-admin-card.mjs`, `test/pace-counter.mjs`). An agreed order that has moved part way draws Ambient's
  `amb-pace` under its second line, on his Orders rows and on the customer's Orders, Home and order-limit rows (one helper, `hRow`'s `pace` option): two slim lanes, goods handed over
  then money paid, from the first movement until both are complete (never both empty, never both complete). `paceOf` in `stmt/page.js` reads the surface's own owed figure (`ordDue`
  his, `dueOf` theirs), so a credit counts and a claim not yet received never fills the money lane. The row's name says each measure that is strictly part ("2.5 of 5 collected, 225
  of 450 paid"); the lanes are aria-hidden. The open order's Bill opens on two labelled meters (Collected or Delivered, and Paid) in place of its Handed line, from agreed until both
  are complete. Customers' lanes have no loss colour; his book rows, trips and practice orders draw none.
- **An agreed order's card leads with its progress and takes money in one block** (15 Oct 2026, `test/admin-order-card.mjs` section 5). The head of an
  Agreed, Ready or Done order is Owed, Paid and Handed (`moved` of `qty`), with Says sent beside them while a claim of theirs is waiting; the goods and the
  delivery charge, already in the title, stand in Details. A Placed, Declined or Cancelled order keeps Goods, since no figure is yet owed. **Money received** is
  one block under its own heading, in the order the money comes: their claim answered (Yes, I got, Not found), then one amount (`order.pay-amount`) over two
  tiles, Bank and Cash (`order.pay-by`), and one button (`order.pay`) that says the figure and the road once both are there (Record 25.00, bank). Cash is
  offered on a Ready order only and neither tile is chosen there until he chooses; an Agreed order has Bank alone, chosen (plan 5, 16 Oct 2026,
  `makerPayControl`). Bank sends the order's `received` and Cash is still held ten seconds with its Undo, each body the one the two buttons sent before it.
  The reply stands below the block with their last line above it (They wrote, the moment, their words):
  the card drew none before. Cash held shuts the whole card, the reply included, and leaves Undo or Retry live.
- **18 Nov 2026 (order-changes plan, version 4, his answers 5 and 6): TAKE-BACKS AND THE WINDOW.** What is paid or handed over comes down from the sheet with his reason: the Desk's `POST /orders/<id>/lower {paid?, moved?, why}` (engine `lowerTap`) drafts one Correction of the row for Approve (`cash`, `deliveredQty`, `paidOn` and `deliveredOn` cleared where they no longer hold, and `expect`, the row's figures it was measured on, which the drafter, the fold's plan and the booking law check again, `engine/expect.mjs`); only where row and order tie, never with money on its way, a claim waiting or an amendment in flight, and never leaving a refund already raised unowed (mark it paid instead). The order book's `lower` lowers the order and `queued` at the tap, told as changed (`changed.lower`, `wasPaid`, `wasMoved`; the Bill says what it showed), and opens a done order owing; the return leg holds its raise while an amendment of the order is on its way, so a rejected take-back heals by the raise. A take-back goes alone (or with a point or a window). A new window after Accept: earlier than theirs (or on or before the day they wanted) is the `window` event, told as changed; later, or any where they asked for none, is `winoffer`, their Yes (`take`) setting it and No thanks (`pass`) keeping theirs, voided by a change to collect, a full handover or a window moved since, lapsing in `OFFER_HOURS`, withdrawn by `winWithdraw`; read before the price's answer. Wake `confirm`. A change of way alone with nothing handed over and the row unchanged goes to the site alone, no row (`siteOnly`).
- **29 Dec 2026 (his "Try to solve in a new session"): FOUR OLDER FAULTS IN HOW AN ORDER IS CHANGED.** `test/order-change-faults.mjs` drives each the whole road.
  1. **The take-back's road.** `lower` is on the Counter's gate (`deskCall`) and on the Desk's own list, where it had been left out, so every one on a real order was refused 503.
  2. **A change on the day of the Accept.** The Counter is told an order's rid only once the fold has landed its Accept, so a tap (`acceptRid`) and the return leg (`acceptRids`) read
     the rid the Book wrote on the Accept's own draft (`row.rids`), by `queued.ack`, never by customer, day or figure. A finished order whose sale nothing names is refused at the tap
     (`UNTIED`), nothing filed and nobody told, where the entry waited for good.
  3. **The way goes back with the figures.** A Correction carries its change of way beside its fields (`payload.way`), the step keeps it, and an undo puts it back. The order holds the drafted
     change its way stands on (`wayHeld`, the Desk's bookkeeping, never the customer's); his own later choice takes it off and goods going out mark it. The return leg reads what became of that
     draft (`wayOwed`): rejected, the way before it; offered again and approved, the way it made. A row that charges a delivery is a delivery, whatever was rejected. A Reject of a change
     lets the return leg run at the next minute, and until it has, a change on that order is refused (`PUTTING_BACK`), five minutes at most.
  4. **Ready to collect is refused on a delivery that carries a charge** (`READY_CHARGED`), naming the Change sheet.
  A row's `handover` is read as a way only while something is out, and a take-back that leaves nothing out clears it.
- **17 Nov 2026 (order-changes plan, version 2): the amount, the units and the point are the Change sheet's** (`order.change-paid`, `order.change-by`, `order.change-handed`, `order.change-rest`, `order.change-point`, test/admin-change-sheet.mjs); the paragraphs below name the retired controls (`order.pay*`, `order.handed-units`, `order.handed-rest`, `order.point-change`) as they were.
- **11 Dec 2026 (his word: "for recording order paid by cash, it only appears as Message ... it should say, Paid"): PAID.** An order at Ready with every unit out and
  money owed, no claim of theirs waiting, no cash held, not an older sale, not written off on the book and with no stage he rejected offered again (`paidOffer`, `stmt/owner.js`; the last two
  from Fable's review: cash on a defaulted row, or a rejected cash sent again by a coinciding figure, records nothing true) says Paid as its row's move where it said Message, and its card's
  one pill is Paid (`order.paid`); either opens the Paid sheet (`paidOpen`), titled Paid in cash: the order restated, what it owes and what is paid, one field, Cash received, amount
  (`order.paid-amount`, from nought, filled with what is owed, so the whole or the balance is one tap), and a line under it saying what follows as he types. What it owes is the
  Desk's cash measure (`cashTap`): goods and delivery less what is paid, their credit and what they say they sent. The five cases: a part payment says what is still owed after it
  and the order stays Out or paid; the balance (something paid before) or paid in full settles the order; too much is taken, as Change's Cash takes it (his word of 27 Oct 2026),
  its excess opening as a refund to them once it folds, their credit at his next Agree, or marked paid under Refunds on their account once he hands it back; a refund is never
  typed here: a payment recorded in error is its Undo within the ten seconds, then Change's Paid so far with its reason. Record goes by the one cash road (`makerCashHold`, ten
  seconds with Undo, then `cash`), so no road is new; 0, another move on its way, or an order that no longer owes cash is refused in the Sheet's foot (ynOpen's `hold`), which
  stays with what he typed; so is the first Record after what it owes moved while the Sheet stood open (a read landed), which says the owed line afresh and fills the figure
  afresh where it still holds the one the Sheet was filled with, a figure he typed staying (Opus's review). An older sale, a written-off order and one with a stage offered again keep Message; units still to hand over keep Handed (cash then is the Change sheet's). `test/paid-sheet.mjs`.
- **19 Dec 2026 (his pick "Build 1 to 3" of the redundant steps review, item 2): HANDED OVER AND PAID, IN ONE TAP.** Goods handed over with their cash taken in the
  same moment were two taps, Handed over then Paid: two rows under one order, the handover's drafted first, so it said "an ADVANCE" of goods paid a minute later (74 of the 130
  handovers he made), and two wakes to the customer. An order at Ready with nothing handed over yet, told or not, and money owed (`handPaidOffer`: Paid's tests, not
  closed, and not a wanted-day order whose first handover would move its row's day) carries a
  row under the stage's Handed over pill, Handed over and paid, X (`order.handpaid`), the figure what it owes. A tap holds every unit and that figure ten seconds with its Undo
  as Paid's cash is (`makerCashHold` with the units, the card shut), then posts the Desk's one road `POST /_internal/maker/orders/<id>/handpaid {rid, amount, qty}` (the Counter's
  owner route and bridge name it; `makerOrderFault` asks its request id and both figures), kept on the device as a cash hold is and restored with its units. The Desk books ONE
  Fulfilment carrying the cash and every unit, with the handover's word (`handPaidTap`, engine/stages.mjs; the fold carries `pay.handover` onto the row as `handover`, and
  stamps the day it was paid and handed over), his yes filed at the cash stage, the desk's own entry (`counter`), so the drafter reads it as settling the order and says no
  ADVANCE. It refuses anything but exactly that, each the two taps: part of the units, another figure, any unit handed over already, told or not, or on the row (its entry
  adds units, where a handover's Correction states them, so an earlier handover under Approve would be counted twice or stranded; the review of 19 Dec 2026), a claim of
  theirs waiting, a payment of theirs not yet queued, nothing owed, a written-off, practice or older sale's order, and a first handover that would move the row's day (code
  `redate`). The site hears one step (`decideDesk`'s `decideHandPaid`, which refuses the same): the handover of every unit, the cash and the mark of the goods, three events
  the order book writes in one transaction under Salt Admin's request id, which the Desk carries on, so the reconcile owes no move, and the customer is woken once, Order
  complete. **A lost answer is asked again, never voided** (the review's H1): the Desk sends the step a second time under that id (the order book answers it once, `again`
  where the first landed), voids his yes only where the site surely refused (a 4xx) or never heard, and where the second answer is lost too keeps the yes and answers 503,
  code `unsure`; Salt Admin's Retry sends the same request, which finds the yes by its id (`yesUnder`) and sends the step it holds again (`handPaidAgain`): taken, the yes
  stands, put back to waiting only where this tap's own sure refusal voided it and every check of the tap still passes on the order as it stands (the re-check's M-A): a
  yes the tie-out retired (the book holds it already) or one whose queued row was rejected is never brought back, nothing is sent, and the tap answers code `split`, as
  does a first refusal that lands after deskPass queued the entry (L-A). A surely refused tap answers code `final` (or `redate`) and Salt Admin lets its hold go, saying to
  record Handed over, then Paid (the review's M2); `split` lets it go too and says to look at the order on the Desk (L-B), and another figure under the same id answers
  `named`, keeping the hold (L-F). **An unsure yes is booked once its step lands** (23 Dec 2026, in place of the re-check's M-B, which booked it at once): deskPass sends the step again
  under its request id before it queues the entry (`stepLanded`), so the Counter and the book hold the same thing; refused by the order book, the yes is let go and Retry says why. A practice order takes it in its fixture alone. A rejected one is offered again as a cash (its stage), which sends the same entry, handover and
  cash together; where its cash would now pay the row past what it owes, the handover is put right on the Desk by hand (left open by the review: rare once nothing may be out
  before). Discard hold reads its record as a cash's. `test/hand-paid.mjs`.
- **23 Dec 2026 (his "Fix that"): HIS OWN CASH AND HANDED OVER ARE RECORDED ONCE, THOUGH AN ANSWER IS LOST.** Until then the Desk took the request id off these two before the
  step went to the Counter: where the Counter applied it and its answer was lost, his yes was voided, the tap read as refused, and cash tapped again was taken twice. The id
  now travels with the step (`src/worker.js`), as handed over and paid's does: a lost answer is asked again under it, lost twice the tap answers 503 and his yes stands, and
  the same tap sent again (Retry cash, or Handed over tapped again, whose id Salt Admin keeps until it lands) is answered from that yes (`stepAgain`) and never applied twice.
  A cash yes under a request id is booked by the minute's pass only once the order book says its step landed (`stepLanded`). Units handed over by a tap whose order another
  tap has moved since answer 409 `fresh`: recorded already, nothing moved, the id let go. **His plain cash names what he saw owed** (the review of 23 Dec
  2026: `due`, beside `amount`; left out beside a payment they say they sent), and the order book holds the cash to it as it does a staff tap's `owed`: the same money recorded
  from another phone or by staff, while his was still not confirmed, is counted once. Where what they owe moved, the answer is 409 `moved` (`OWED_MOVED`), Salt Admin lets the hold
  go, reads the orders again and tells him to look before he records it. **A close sent again** whose order's total has changed since it was worked out, and that never landed,
  is 409 `fresh` and never made at the old figure. Of the Desk's codes, cash carries back `split` and `moved` alone, each letting the hold go. The order book is unchanged:
  it answered a repeated id, and held a figure owed, already. Handed over and paid now (`handedPaid`) sends `due` too. Checks T21 and T22 in `test/staff.mjs`, H9 in
  `test/hand-paid.mjs`. Left as it is: a hold kept from before this version names no figure, a rejected cash row offered again carries no
  request id, and cash beside a payment they say they sent names no figure, so the same money from a second phone beside a claim is still counted twice.
- **Plan 5 of the order card** (16 Oct 2026, `test/admin-card5.mjs`). Change the order (`order.amend`) stands under the head, opening the same Sheet and the
  same `restate`. The units field has one button: at the units ordered it is Handed over; fewer units show More to come and That is all
  (`order.handed-rest`, More to come chosen), and That is all turns it into Finish at n of the size, asked on the Sheet and sent as the close it was.
- **The order card reads its own preview** (Phase 2a, 12 Oct 2026, his decision 6 of 11 Oct; `test/admin-order-card.mjs`, its mutations in
  `test/admin-order-card.mutations.json`). **A placed order reads its preview when its detail is opened**, once, and again when an input is
  changed: choosing a delivery charge or a window reads at once, and the goods total reads when the field is finished (`change`), taking
  Accept away as it is typed. **The Preview button is retired** (`order.preview`, and `order.preview-again` on an order with a rejected pending
  row, which reads its Accept again on opening). A row of the list, and listing, read nothing: only the opened order draws a card, so the Desk is
  asked once for an order he opens, and again each time he opens it. A redraw of the card (a read that changed, a tap) keeps the figures it has
  (`makerQuotes`, held against the order as it stood) or waits on the read that is out (`makerPv`), and never asks twice for the same figures.
  A delivery with no charge chosen reads nothing and says to choose one. A read that fails leaves no Accept, says why, and offers Read the figures
  again (`order.reread`). Nothing the request carries has changed: the route, the body `{total, delivery}`, Accept's digest and its single flight.
  **A charge or a time that did not save is not shown as chosen** (13 Oct 2026, the stress run's High finding; `test/admin-stress-fixes.mjs`, its mutations in
  `test/admin-stress-fixes.mutations.json`): the card holds the choice the last good read stood on (`chip.kept`, `win.kept`), and a read that fails (a 500, no
  connection, a refusal) puts the radios, and the figure typed under Other, back to it, with the card's line saying "That charge did not save" (or "That time")
  and what is still chosen; Read the figures again then reads for the choice put back, and with none chosen there is nothing to read.
  **An answer stands beside the control that asked** (13 Oct 2026, the stress run's Medium finding; same test): Save on Shop's weekly hours answers in
  `#makerHoursSaved` under it (`hoursSaid('week', ...)`; Set it and Back keep `#makerHoursMessage` under theirs), Make a link in `#gmsg` under it (`linkSay`)
  with the new link scrolled into reach, (Refresh in `#makerRefreshSaid` under it until 2 Nov 2026, when the list lost its Refresh), and an order card's own line (the #120 status) stands under the delivery charge,
  above the time and the figures, so that it is not a screen below the radio that asked. Each is a polite status line and is brought into reach (`block:
  'nearest'`, clear of the bar by `.adm .osaid`'s scroll margin); an answer whose card has gone from the list scrolls the list's line instead. The page's one line
  at the foot of Customers keeps the rest.
  **For a friend is the tick Sent is** (13 Oct 2026, the stress run's Low finding; same test): the label draws the box beside the input (`tickbox`) and the rules
  are `.adm .atick` (a class only his page draws, which the suite requires of a rule under `.adm`), not `.adm .oacct .tick`, so its input is the 44px tap and its label measures 44px, `width:fit-content` so a tap beside the words toggles
  nothing. It was measured 102 by 19; the hit test in Chromium is in the pull request.
  **The stage foot** (Phase 2a): the moves of the card's stage stand together at its foot (`makerCardFoot`, `.maker-foot`), the filled one first and the
  quiet ones beside it, then the card's answer line: a placed order's Accept (Send for their yes, when the figures raise the price or change the
  window) and Decline, or Withdraw the offer while an offer is out; Accept again, with the stages he rejected offered again; Ready to collect and
  Ready to deliver, with Cancel order, on an agreed order; Record handover, with Cancel order, on a ready one. The fields stay in the body, with
  the claims, Received, Amend, the close at fewer units and the cash controls (`makerCashControls`, which is untouched). **Cash held for an
  order shuts the card's controls, the foot's too**; Undo opens them. A foot with moves is sticky, clear of the App bar on a phone and along the
  card's own foot from 860px, with a gutter at its right for the + orb; a closed order's foot is its answer line alone.
  **The card asks on the page's Sheet, never a native confirm** (his decision 4 of 11 Oct 2026): Decline, Cancel order, Close at these units and
  Offer the rejected stage again each open `ynOpen`, the Sheet the customer's Cancel and Withdraw use, restating the order by its mark, its code, its
  size and its figure and saying what follows. One action sends the request the confirm let through, the same route, body and request id; the
  ghost, the close control, the scrim and Escape send nothing (`order.ask-go`, `order.ask-keep`, `order.ask-close`), and focus goes back to the control
  that asked, found again by its `data-yn` if a redraw replaced it. Tab inside a sheet visits its tiles and its field as well as its buttons
  (`ynTabs`, which every yes or no sheet shares). **Decline and Cancel ask the
  reason on the sheet**: the Desk's lines as the system's Option tiles (`order.reason-price`, and `-place` on an order to be
  delivered only) and a field for his own words (`order.reason`); a tile fills the field and typing clears the pick, the reason is optional and
  rides as `note`, checked by `siteWords` on the Desk. The money taps (handover, cash, and Confirm received for another amount) are guarded once, as
  they were, with no sheet; **a claim's Received and Not found are not guarded once, they ask on the Sheet** (Phase 2b, below), and so do a Desk row's
  Approve and Reject (`approveDraft`, Phase 2c, below; replaced on 22 Oct 2026 by Salt Admin's choices, bar and Confirm).
  **An edit put back to what it was offers its read** (Phase 2b, Fable's follow-up to 2a): the total's `input` takes the quote and Accept away, and
  only a `change` reads again, which a value put back before the field is left never fires, so the card said the figures would be read when he
  finished and showed no control. From the moment the total, or the charge typed as Other, is edited, the card offers Read the figures again
  (`order.reread`, as after a read that failed), which reads the figures as they stand; a `change` still reads at once and takes the control away.
  **The Sent tick on an account card is a 44px target** (rule 6, measured on the control, which a hit test reads): it measured 18 by 18 inside a 44px
  label, so its input is now the `--salt-tap` token both ways, laid unseen over the 18px box drawn beside it (`.tickbox`, which shows ticked and
  unticked and takes the focus ring). A real click at each corner of the input toggles it, at 1280 and at 375 in Chromium; the suite, with no layout
  in jsdom, holds the CSS rules and the markup (`test/admin-order-card.mjs`, section 4).
- **The claim card reads its own rows, shows the slip, and asks on the Sheet** (Phase 2b, 12 Oct 2026, his decisions 3, 4 and 6 of 11 Oct;
  `test/admin-claim-card.mjs`, its mutations in `test/admin-claim-card.mutations.json`, and `test/maker-claims.mjs` for the slip's crypto). **A waiting
  account claim is a row** of the system's Inbox row (`claim.open`, key the username and the claim id): its code, that they say they sent it, a slip
  if one is attached, how long ago and how much; **the row opened is its card, under it, one at a time**, and a tap on the row open closes it.
  **The card reads the claim's rows when it is opened** (`makerClaimCard`, the Desk's preview through `/all/maker/claims/<u>/<id>/preview`, stored
  nowhere), never a row and never by listing, afresh each time it is drawn, and **the Preview rows button is retired** (`claim.preview`). Received
  and Received, on the book already, wait for the rows and open by what they say (`left` over the rows or not); Not found does not wait. A read that
  fails says why, leaves Received shut and offers Read the rows again (`claim.reread`). A poll leaves the claims alone while a card is open
  (`makerClaimOpen`), and leaving Payments, or Orders, draws them again with every card shut. No route, body or request id changed.
  **The slip is a thumbnail drawn only once the page holds the slip key**, which is the one unlock (Phase 4b, below). With the page locked the card says
  the slip is sealed and offers the one Unlock (`vault.unlock`, keyed by the claim), never a password field of its own; **no ciphertext is fetched that the
  page cannot open**. With the key held, a card opened draws its slip at once, from the key. The picture is a `blob:` URL on a button (`claim.slip`, the
  44px token both ways) that a tap enlarges in place and the next shrinks, as the Desk's View slip draws it whole. **The URL is revoked on the lock**
  (`vault.lock` on the card is the lock, which seals the card again) **and when the card closes**; a read held across any of them paints
  nothing (`makerSlipGeneration`). A slip that could not be opened offers Open the slip again (`claim.view-slip`). **The unlock is the page's, not Orders'**:
  it survives a move between the parts of Orders and leaving Orders, going only with the lock; leaving Payments lets the picture go and shuts the card,
  and a card opened again draws its slip from the key at once. A vault with no slip key filed still opens the names and places, and the card says no key is filed.
  **Received and Not found ask on the page's Sheet, never a native confirm** (his decision 4), on an account's claim and on an order's own claim
  (Receive claimed, Received on the book already, Not found, each a Sheet naming who and how much). An account claim's Sheet restates the claim as
  a line (`makerClaimAskRow`), lists the rows Received would settle and says what follows; one action (`claim.ask-go`) sends the request the confirm
  let through, the same route and body under the request id the claim keeps until it lands (`makerClaimRequests`), and the ghost, the close control,
  the scrim and Escape send nothing (`claim.ask-keep`, `claim.ask-close`). An answer sent again after a lost reply goes at once under the id it had,
  with no second question, as the confirm was not asked twice; a second tap on a Sheet already closed sends nothing, since the Sheet is shut before
  the request goes. An answered claim leaves the list and its line stands in its place ("Recorded. CX4-ABC is told."). An order's claim uses
  `makerAsk`, so its Sheet restates the order, and `makerTap` and `makerMove` still carry its request id and the Desk's single flight.
- **One unlock opens the names, the places and the slip key, every place reads it, and thirty minutes on it locks them all** (Phase 4b, 12 Oct 2026, his decision
  3 of 11 Oct: one unlock per page for names, places and the slip key, on the device only; the thirty minutes are his word of 30 Dec 2026, in place of locking on hide; `test/admin-one-unlock.mjs`, its mutations in
  `test/admin-one-unlock.mutations.json`). **One Sheet with one password field** (`#vaultSheet`; acts `vault.passphrase`, `vault.open`, `vault.cancel`,
  `vault.close`) opens all three envelopes through the roads that already read them (`GET /all/maker/vault`, `/vault/pair` or `/vault/addr`, and
  `/vault/key`): the names and places under the one password, then the slip key sealed under it. A wrong password opens none and leaves the page locked with
  the field emptied. The Sheet is a dialog, closes on Escape, its close control, Not now and the scrim, sends nothing when closed or empty, clears the field
  whenever it closes and keeps Tab inside. **Shop > This device holds the control that is always in reach** (`vault.unlock`, and `vault.lock` once open) with
  the state beside it. **What is held, in the page's memory and nowhere else:** the password as a PBKDF2 base key imported NON-EXTRACTABLE (it derives the key
  of any envelope from that envelope's own salt, so a newly salted seal needs no password string kept), the names and places as the vault opened them, and the
  slip key imported non-extractable for `deriveBits`. The password is read from its field, the field cleared, and the string never kept; every key the page
  derives is non-extractable and none is exported. **Nothing here is sent, logged or written** to localStorage, sessionStorage, IndexedDB or a cookie, and no
  request carries the password or a plaintext name or place: the unlock only reads ciphertext, and what Add ID, Amend ID and Place on the map send is what they
  sent (`makerVaultOpen` and `makerVaultSeal` now take the held base key where they took the password; the sealed device retries still take the master, as
  before). What a send keeps on the device for a retry is the ciphertext and codes `makerGeo.pendingOk` allows, as before.
  **Every place that asked for a password of its own reads the unlock** (`makerVaultGate`): Add ID, Amend ID, Place on the map, an unsent name or place (the
  Unsent entry, which carries the gate only when its body holds an envelope) and a claim's slip. Locked, each says Locked and offers the same Unlock
  (`vault.unlock`), never a field; open, each says names and places are open on this phone, and Place on the map adds whether a place is filed for the party
  chosen, from the held places, never where. A send from a locked page is refused where it stands ("Unlock names and places first."), before any request and
  with the form kept. **A Sheet whose Send reads free text against the vault draws one gate** (09 Dec 2026, his word: Handed over taken back to 0 with the reason "Returned" said "Open the vault to
  check the words. Nothing was sent.", and the Sheet had shut on the tap with what he typed gone and no way to open the vault): `wordsGate`, the notice Vault shut and its one Open the vault, which
  raises the vault's Sheet over this one; the Vendors note sheet's own is the same, with its act `vend.note-vault`. The Change sheet's take-back reason and the Reason sheet a one-off amendment asks
  (`vault.unlock`, keys `change:<order id>` and `amend:<order id>`) draw it above the field while the vault is shut; Send is not held (11 Dec 2026, his word: the vault opens when he presses Send), its `hold` (`sendAsksVault`) raises the vault's Sheet over the Sheet, which says to enter the vault password, and says in the Sheet's foot that nothing was sent, the Sheet standing with what he typed, the foot line going once the vault is open and the focus coming back on Send for a second tap (`test/contact-log.mjs` N10, W1 and N12); a lock
  or an unlock repaints every gate through `makerVaultNotify` (`data-words-gate`, its `_draw`), after the names are painted or taken off the page. Goods received's Note draws it too (`vault.unlock`, key
  `goods:<rid>`) while the vault is shut and the note holds a letter or a figure, which is what the check reads as words; its Send keeps its own refusal. The gate's Open the vault puts the vault's
  Sheet down first when it is up already, so it comes up on top of a Sheet that opened late over it (the points read). **The three places that said "Open the vault to check the words." with no way to open it
  carry it too** (09 Dec 2026, `test/contact-log.mjs` N11): the one-off's Reason on a placed order (key `oneoff:<order id>`) and the Market point's Reason (key `market`) draw `fieldGate` directly above the field before the
  tap, hidden while the vault is open or the field holds no letter or figure (`noteTokens`, as the check reads a word), and their buttons are not held, since the tap's own check answers in place; Approve's Confirm,
  which stops on a shut vault and keeps the picks, draws the same Open the vault on that one notice (key `approve`, `apShutGate`) and clears it, picks kept, once the vault opens, and no other notice of the bar has it.
  **A negative figure on the Change sheet is no take-back** (`lowerPaid` and `lowerMoved` need a figure from nought up): a Ready order with nothing handed over and nothing paid has no reason field, and Send had shut the Sheet
  on a negative handed-over figure and thrown at it. **A minus figure is refused by name, never dropped** (13 Dec 2026, the reviews of v1596): `negFigure`, in the hold and in the check inside Send, answers "Paid so far and Handed over are figures from nought up. Nothing was sent.", so a minus figure beside another change no longer lets that change go unmentioned (`test/contact-log.mjs` N11 and N13). The lines said on a tap while the vault was shut (the one-off's Let it stand, the Market point's Send) go once the vault opens, and Approve's pill returns the focus to the bar's Confirm. A change with nothing taken back needs no vault, and the check inside each Send stays as the backstop,
  unchanged (`test/contact-log.mjs` N8, N10 and W1, `test/orders-both.mjs` C6c).  **A refusal keeps the Sheet open** (09 Dec 2026, his yes): `ynOpen` takes an optional `hold`, asked on the tap BEFORE the Sheet shuts, which answers the plain words that keep it open
  or `''`; a refusal is said in the Sheet's foot (`#ynSay`, a warning notice above Send the change and Not now, role alert), nothing is sent, and everything he typed stays; the line goes at the next
  input or change inside the Sheet. A Sheet with no hold (the customer's Cancel and Withdraw, which share `ynOpen`, every other ask) shuts and acts as it always did; `yn.hold` is null for them. The Change sheet's hold
  (`amendOpen`) says every refusal of the check inside its Send, in its order and its words (a collection with no point, the point to choose, Back to Agreed, *Change a figure first.*, a take-back on its own, the reason,
  a name in it, Bank or Cash, a move on its way, money above what is owed); the Reason sheet's (`amendWhy`) says a name in the reason. The check inside each Send is unchanged and stays the backstop, so a
  tap that gets past the hold meets it as before and answers on the card (`test/sheet-hold.mjs`, which reads the hold, takes it off with `yn.hold=null` and reads the card, word for word).
  **A take-back's reasons are Option tiles** above its field (`makerWhy`, the component Decline and Cancel draw, with a `cfg` for the take-back: `TAKE_WHY`, `order.change-why-<key>`):
  Returned, Wrong item and Damaged for goods taken back, Paid twice and Refunded for money, and Other, which empties the field of a tile's words and leaves the cursor in it. A tile puts the page's own fixed
  words in the field (rule 2: a fixed string, never a name); a reason that is exactly one of them needs no vault (`reasonOwn`, read by `reasonWords`), so the gate stands only while the field holds
  words that are not a tile's own, and a take-back by a tile alone goes with the vault shut. Anything else typed, Other's words included, is read against the vault as before
  Approve reads a take-back's reason again (`draftWords`, the tail of the engine's note, which adds one full stop) and passes a tile's own words too, so a take-back by a tile alone is decided with the vault shut (`test/contact-log.mjs` N5). A tile picked and then no longer of the take-back (the money or the goods put back) lets go of its words; words he typed that equal a gone tile's are his and stay (`test/reason-tiles.mjs`). **A name takes its code's place**
  wherever the page draws one for an account (`data-who`, set by `whoTag` only on a value shaped like a
  code, and painted by `makerVaultPaint`, which a redraw reaches through an observer): the roster row, the account card, an order's row and head, a claim's row
  and head, a chat's list and head, and a Needs card. Since 19 Dec 2026 (his word: "can just show name (instead of name code), and do not put bracket, it should
  replace the name code itself") the name stands in place of the code, not beside it, and without the locality the vault keeps in brackets after it
  (`nameAlone`): the code's own nodes are wrapped in a hidden `.maker-code` and the name drawn after it in `.maker-name`, in the line's own face and colour; the
  lock unwraps the code again. A code the vault holds no name for shows alone, and codes are all there is once locked (`test/admin-one-unlock.mjs`).
  **Face or fingerprint opens the vault on this phone** (19 Dec 2026, his word: "allow for Salt Admin to use device biometric (fingerprint or face - on iPhone
  and Android) biometric, in place of the password to see the names and place"; `test/admin-bio-unlock.mjs`, its mutations in `test/admin-bio-unlock.mutations.json`).
  **One passkey** (21 Dec 2026, his words: "can it not be the same passkey saved to enter AA10-KUL Counter account?", then "I use Nordpass, but yes one passkey is
  better"; `stmt/adminbio.js`, `test/admin-bio-share.mjs`, its mutations in `test/admin-bio-share.mutations.json`): it opens with the passkey the owner's admin account
  (the roster's one admin code whose record is tier 1, `ownerOf` in `stmt/admins.js`) already saved on the Counter, and no passkey is made for names any more.
  Shop > This device > Face or fingerprint (`vault.bio-switch`, shown only where the browser has a built-in authenticator, or where one is saved) asks for the
  vault password once in the one Sheet (Next), and fetches that account's Counter passkeys and a challenge while it is typed (`POST /all/bio/challenge {counter: true}`:
  the credential ids of the account's `pk:` pointers and its code; none minted where it has none, and the Sheet then says, by the code, to save one on the Counter first).
  A right password opens the vault and leaves the Sheet with Save face or fingerprint (`vault.bio`), which asks those passkeys from inside the tap (user verification
  required, no PRF) to sign the challenge. The Worker (`/all/bio/link`) checks the signature with the public key the Counter filed for that passkey (`pk:`), that
  the record names that credential and the owner's account, that the account still lists it (its `pk:` pointer, which Remove and Sign out everywhere end), the
  client data's kind, challenge and origin, the site and the user present and verified, and gives this phone a token and a random share of 32 bytes of its own,
  filed as `abiop:<sha256 of the token>` (the credential id's hash, the hash of the passkey's algorithm and public key as the Counter filed them, the share, when
  saved and last used, for a year from its last use, renewed at most daily). The password is sealed here under two halves, 32 random bytes kept beside it and that share
  (HKDF-SHA-256 to AES-GCM, padded to a multiple of 64 bytes so its length says nothing, bound to the passkey's id as additional data), and kept in this phone's
  localStorage as `salt-admin-vault-bio` (`v: 3`: the passkey's id, the phone's token, this phone's half, the iv and the sealed bytes), never the password or a key.
  His passkey store gives no secret of its own (no PRF), so nothing can follow the passkey to another phone: **a new phone, or the app put on again, enters the
  password once** (his pick, "Yes, password once per phone"), and each phone's share is its own, so setting up a second phone never touches the first. Neither half
  opens anything alone, and the Worker files nothing named, no password and nothing sealed (rule 2). **The phone's own passcode opens it too**: a passkey store meets
  "face or finger required" with the passcode, so whoever knows the phone's passcode and holds it signed in opens names without the vault password; the Sheet says
  so when it is turned on. From then on Show names, every Unlock and the Sheet's Use face or fingerprint ask that passkey first, by its id alone, from the same
  tap, to sign a challenge the Worker minted for this alone (`/all/bio/challenge`, `pkc:`, five minutes, spent once, right or wrong); the page fetches one ahead
  only while names are locked (on load, on return, on Lock and after an open that did not open, each being a write) and uses it within three minutes, else fetches
  one at the tap. The share comes back (`/all/bio/open`, with the phone's token) only for that same passkey's signature, checked again against the Counter's record,
  its pointer and the owner's account, and only while the Counter's key for that passkey is still the one this phone was linked with (the review of 21 Dec 2026,
  M1: a key put under the credential later opens nothing, 404 `bioGone`), and the vault opens through `makerVaultUnlock` on the password it unseals, exactly as a typed one; turned down, the password's Sheet comes,
  Use beside it. A phone the Worker no longer knows, a passkey the Counter no longer keeps (Remove, Sign out everywhere, a year unused: 404, `bioGone`), an account
  no longer the owner's (403, `bioOwner`), a sealed password the vault refuses and a seal that will not open are forgotten with this phone's share
  (`/all/bio/remove {phone}`), and the Sheet says to turn it on again; a seal under two minutes old is kept on a 404, since the Worker's store can take a minute to
  reach every place, and the password is asked that once. A read of the roster or the account's pointers that fails is answered 503 (`bioTry`), never as a
  passkey gone or not the owner's, so the seal is kept and the password's Sheet comes with Use beside it (L1). Off forgets it the same way. **The passkey itself is the Counter's**: nothing here ever asks the passkey
  store to drop it. A refused link shows the Worker's words under Details, no answer to it is waited for past 15 seconds, and a share filed and never sealed under
  is dropped, the one a link files after the save stopped waiting included (L3). **The Counter's side** (`/passkey/save` in the statements
  Worker): a save under a credential id the account already keeps must carry the same public key and algorithm, or it is refused (`pkNot`), so a credential's key
  is never swapped in place. All the roads are under `/all`'s gate. **What it trades**: against someone who can read the statements Worker's store and also copy this phone's
  storage, the seal opens without the face; whoever holds the Cloudflare account can already serve a page that takes the typed password, so this is judged
  acceptable. A lost phone's seal is ended by removing the passkey on the Counter (Remove, or Sign out everywhere), which ends every phone's at once: an `abiop:`
  record names no phone, so one phone's cannot be told apart in the store. Opening names renews only the phone's own record; the Counter's record of the passkey
  keeps its own year, renewed by the Counter's own passkey sign-in (its lock asks it on each open), so a phone that signs in to the Counter only by password
  loses face or fingerprint for names a year after the passkey's last use there. **The phones that kept a passkey of their own for names** (`v: 1`, 19 Dec 2026, sealed under its PRF secret; `v: 2`, 20 Dec 2026, a share filed as
  `abio:<sha256 of the credential id>`) forget it as the page opens: that passkey is dropped (`signalUnknownCredential`, where the browser has it), a `v: 2` share
  is dropped from the Worker (`/all/bio/remove {id}`), and the next Sheet says why; the old save road is gone and no `abio:` record is opened any more.
  **The lock is the one unlock's**: the vault shuts thirty minutes after it opened and the next Unlock asks the face again, and a face that answers while the page is hidden opens
  nothing behind it. Between the password and Save the password is held in the page's memory alone, let go when the Sheet is closed or the page hides; a hide
  while the passkey itself is being asked (a phone's own passkey sheet can hide the page) brings the Sheet down but leaves that save to finish, since the passkey
  answers only after the face or the finger; a save so left that then ends without saving lets the password go and says so (L2), names asked again meanwhile
  included.
  **Backup check opens one sealed copy on this phone** (20 Dec 2026, his card pick "Build it on Salt Admin", after the laptop that opened one was lost on 17 Dec;
  `test/backup-phone.mjs`, its mutations in `test/backup-phone.mutations.json`; mechanism in `docs/BACKUP.md`, "On the phone"). Shop > This device > Backup
  check (`backup.sheet`, owner only, never on the test surface) opens a Sheet that lists the copies the Desk keeps (`GET /all/maker/backups`, through the keyed
  bridge to the Desk's `/_internal/maker/backups`: each kind's nights newest first, at most 30, with size and time, and the public key in service, never a
  private part). He picks a copy (`backup.kind`: Decisions, Book or Orders) and a night (`backup.night`; the hourly orders say their hour, Kuala Lumpur time),
  chooses `salt_backupkey.json` from the phone (`backup.pick` presses the hidden `backup.file`; 8 KB at most, a v1 key of the backup's shape, and the key in
  service, or it says which it is not), and Open and check (`backup.go`) opens the key file's private half with the one unlock (`makerVaultOpen` on
  `makerVaultBase()`; locked, it says Unlock names first and fetches nothing), fetches that copy still sealed (`GET /all/maker/backup/<kind>/<date>`, which
  the Counter relays from the Desk unread, `backupRelay` in `stmt/maker.js`), reads it with its size counted (past 24 MB the read is cancelled) and checks
  every table with `sealedVerdict` from `engine/backup-open.mjs`, carried into the page as text by `tools/backupsite.mjs` (`stmt/backup-open.js`). It draws
  each table's name, rows and one word (Count matches, Count differs, Missing, Not expected; Matches or Differs against the orders' sealed hashes; Counted
  for the Book's collections) and one line (`9 tables, 4,422 rows. Every count matches.`). **Nothing opened leaves the phone**: no request carries the key
  file, the private key or a row, nothing is kept in storage or written to the console, the private key is imported unextractable for one check and let go.
  The key file is held while the Sheet is open (a lock keeps it, since choosing a file can hide the page) and dropped when it closes (`backup.close`); the lock
  aborts a fetch still on its way, a copy already being opened finishes unseen, and a late answer draws nothing. A copy whose own day is not the night
  asked for says so before its line. A key file sealed under another password says "The names password does not open this key
  file."; a lapsed sign-in says to sign in again. There is no restore road here: the drill and a restore stay the laptop tool's.
  **The lock lets all of it go together** (`makerVaultLock`): the keys, the names and places, every slip picture (its `blob:` URL revoked, the image removed), the
  Sheet with whatever was typed in it, **the last pair Add ID, Amend ID and Place on the map prepared** (each lists its draft in `pairDrafts` and the lock clears
  them; Phase 4c, 12 Oct 2026, Fable's note on #146: a prepared pair carries the plain places map until the form strips it, and Place on the map, which asks the
  gazetteer for a locality after the pair is prepared, stripped it only on the way that reached the send, so it is stripped in a `finally` now;
  `test/admin-place-drafts.mjs`, its mutations in `test/admin-place-drafts.mutations.json`), and the gates, the Shop row and the card read Locked again. It fires **thirty minutes after the unlock** (`makerVaultLapse`, his word of 30 Dec
  2026: read off the clock every ten seconds and as the page is come back to, on screen or not; a page hidden inside them stays open and draws what it was still
  reading, while one hidden shut, or with an unlock still being read, locks at once, and what was typed in the Sheet goes either way), **on
  `ended()`** (Access has ended), **on a lapse** (`lapseHooks`, which `lapsed()` runs first: the customer's page holds an empty list and the owner's script adds the
  lock, so a customer's page names nothing of his) and **on Lock** (Shop, or the slip card's own). An unlock still being read when the lock comes lands on nothing
  (`makerVaultTurn`). The claim card's own unlock and lock (`claim.passphrase`, `claim.lock-slip`) and the password fields of Add ID, Amend ID, Place on the map
  and the unsent entry (`record.add-id.passphrase`, `record.amend-id.passphrase`, `record.place.passphrase`, `record.retained.passphrase`) are retired from the
  act table. No route, body or request id changed; the Desk's own vault code is untouched, and no route writes `vault-key`.
- **The approve card says the change, one card and one Approve an order** (16 Oct 2026;
  `test/admin-approve-card.mjs`, its mutations in `test/admin-approve-card.mutations.json`). The head is the customer's code (read off the
  draft, the entry or its payload, so a correction never reads "no code") and the book's mark; **the row's id and where the entry came from (Salt Admin by its `makerRequest`,
  the site by its `orderId` unless the Desk's own cash, the laptop by a bare payload, else the phone) and when stand in Details** (clarity part 4, 18 Oct 2026). Then one plain verb off the draft's kind, the
  fields it changes and which way (Take back a payment, Payment received, Handover, Change the price, Close the order, New sale, Fix a row ...); Correction and
  Fulfilment stand only in Details. **Now and After** (Paid, Owed, Handed over), only what changes marked, are the Desk's: `src/approve-figures.js` reads each
  pending sale's row off the mirror, applies the approved moves on that row not yet folded and then the pending ones in entry order, moved for the figure fields
  as the fold's `applyAmend` moves a sale (the Desk's `ovAmend` did too, until 21 Nov 2026), and reads them with the engine's `txPaid`, `txOwed` and `txEffDeliv`; `owedNow` and `owedAfter` are `partyOwedRM` for the bucket's
  owner against `TERMS.ceiling`. The Counter computes no money. **At most two lines that ask a decision**, in sentence case: over the ceiling (or, on a move on a
  booked row that raises what is owed, under it), then the drafter's flags for under the floor, a refund opening, stock below zero and a twin. Every flag, the
  drafter's note and the row (its id added where the drafted row leaves it off) stand in **Details**, its own control. **Drafts on one row (same `amends`), or
  one trip, are one card**; its Approve, which says the result ("Approve: s262 closed"), sends each draft's own approval in entry order and stops at the first
  refusal, naming it; a trip is still one request. A move left after a partial approval reads from the approved one and says Half approved. Needs you holds the
  same one card an order. The drafter, the fold, the preapproval (D6) and what one approval does are unchanged.
- **The rows to approve wear the approve card, the queue folds away, and no native confirm is left** (Phase 2c, 12 Oct 2026, his decision 4 of 11 Oct;
  `test/admin-approve-queue.mjs`, its mutations in `test/admin-approve-queue.mutations.json`). **A Desk row to approve is Ambient's task**
  (`amb-task`, restated nowhere). The head is the row's code and the entry as typed; the figures that decide it follow, **read off the draft
  and computed nowhere** (the row's total, its cost and margin); then the flags the row was drafted with as chips (they freeze at drafting), the drafter's
  reasoning and the row itself, folded. Approve is the one filled pill, first, and Reject the danger action, in the card's actions; a trip's rows stand in
  one card with one Approve and one Reject, as they did. What Approve approves, **the row as drafted, never recomputed**, and its route, empty body and single
  flight (`makerBusy`) are as they were; a decided row still answers 409. **The queue is the system's Plan fold, shut** (`#makerQueue`, its summary
  `record.queue-toggle`): titled Server-held queue and counted (the entries the server holds, drawn with them), opened by a tap and left as he set it by a
  redraw; its entries and their Withdraw stand inside it, unchanged.
  **No native confirm is left in `stmt/owner.js`**, and the suite scans for it. Every other yes or no is `ownerAsk`, over `ynOpen`: a promise that answers true on
  the one action and false on the ghost, the close control, the scrim, Escape or a lapse (`ynOpen`'s `shut` hook, told as the Sheet comes down and read after
  the action, which runs just after), so a flow that awaits it carries on as it did when the confirm said no; a second tap on the action finds the Sheet gone and
  sends nothing. Its controls are `ask.go`, `ask.keep` and `ask.close`, keyed by what is asked, and focus goes back to the control that asked, found by its
  `data-yn` if a redraw replaced it. **Salt Admin's vault Sheet may be raised over it** (a gate's Open the vault, 09 Dec 2026): a key pressed in that Sheet is its own, so `ynKeys` acts on none while
  `sheetOver()` says it is up (`sheetOver` is set by `stmt/owner.js` alone and stays null on the customer's page), and the vault's Escape is answered there (`preventDefault`), so Chromium has no close
  request left for the Sheet under it: probed in Chromium on 09 Dec 2026, the guard alone still closed the Sheet under it on the same Escape. It asks, in place of the confirm: a Desk row's Approve and Reject, and a trip's (every row listed; `approveDraft` and
  `rejectDraft`, retired 22 Oct 2026 for Salt Admin's choices, bar and Confirm, which shut nothing until his yes, so a no leaves the Needs you pill as it was); Withdraw server-held entry (Finish server withdrawal,
  begun already, asked nothing before and asks nothing now); the group order's Close; the notice's Set and Clear; a twin at entry (`makerSecond` for a loan or
  a gift, the trade's own); Cancel retained input, beside a form's button and on Record's retained input; Cancel reply retry on a chat; and the vault
  conflict. Every request, body and request id is as it was. `ended()` now takes a Sheet left open down with the page, as `lapsed()` and `lock()` do. A test that
  once stubbed `window.confirm` has each Sheet answered as it comes up (`answerSheets` in `test/maker-act.mjs`).
- **The page wears Ambient's parts and restates none, and every colour is a token** (`test/counter-page-css.mjs`, its mutations in
  `test/counter-page-css.mutations.json`; Phase 5 of 12 Oct 2026 held the same rule on salt-ds's recipes). `PAGE_CSS` is empty, and the site's layer,
  `design/site.css`, lays out on `--amb-*` tokens; `tools/stmt-style.mjs` refuses a colour literal in it. A form's label is Ambient's Field label
  (`amb-field__label`, on a field's span and a legend alike); the weekly hours are the week of spans (`amb-week`); the report card is Ambient's stacking
  table; an approve card's cost and margin are Ambient's stats; and a book named on a row of his page (a row to approve, a group order) wears Ambient's
  chip, its name in ink and its kind's hue on the dot. A customer's page draws a book's mark and never its word. The suite reads the served stylesheet
  for a restated part, for every text colour being an Ambient token, for a font under 12px and for a control under 44px, and draws Salt Admin on its
  busiest day to read every label, chip, table and figure.
- **Record is retired, and each of its forms is a sheet opened from its home** (the Vendors plan, Part 8, 06 Dec 2026, `test/record-retired.mjs`). Record was a place of
  three parts (Entry, Customers, Pricing), each a menu of forms with one form open beside it (Phase 1c, 11 Oct 2026, and the pane of Phase 4a), and the + orb opened it until 22 Nov 2026. None of that stands: no place, strip, part,
  menu, grid, way back or act of it (`part.record.*`, `record.form` are gone from the table), and the rail draws five places. **The forms are one copy each**, drawn once by the functions that always drew them
  (`loadMakerInputs`, `makerOtherInputs`, `makerForm`) into the **forms' sheet** (`formSheetBuild`: one native dialog, `#mfSheet`, on the body, its head the form's title and Close, its body `#makerInputs`), where `sweep`
  shows the one named by `fOpen` (a form's slug) and the entries kept on this phone for it (`data-formof`). A form is the node it was: what he typed, its retained send and its request ids survive Close and another form.
  The forms are read and drawn on the first tap that opens one (`formWake`, then `loadMakerInputs`, reading `/all/maker/inputs` once); every control of every form keeps its act and its key (the `record.*` names
  outlive the place, as `shop.*` outlived Shop), and every body goes to its route byte for byte (`test/record-retired.mjs` B). A form's title is its home's word (`FORM_TITLE`: Stock count, Gift, Loan, Repayment, Rewards, Offsets,
  Make an associate, Name or place, Map point, New customer or New vendor by its Role, Change a row, Correct a row, Reopen an order, Printed sizes, Desk reminders); its own heading is read aloud and not drawn; the line saying
  what it is for stands once under it (`FORM_WHAT`). Leaving the place, Close (`record.form-back`), the scrim and Escape shut it; an address that moves him shuts it.
  **Where each form opens** (`formFor(slug, fills)` fills what the home knows, a party's code, a loan, a row):
  - Stock count: Needs you, Stock by book, a button under the list, **Count the shelf** (`need.count`), which is a decision of this part, the plan naming "Count" for it.
  - Gift, Rewards, Offsets, Make an associate: the account card's group **Give and set**, folded shut since 27 Dec 2026 (`acct.give`; `acct.gift`, `acct.rewards`, `acct.offsets`, `acct.associate`, each keyed by the code); Offsets and Rewards list every holder and every offer, so
    they open whole, and Offsets stands on the customer's card alone, since an offset sets a customer's reward or units against an order (a decision of this part; a vendor has none).
  - Loan and Repayment: Loans on either page: **Lend or borrow** (`acct.loan`, `vend.loan`) and a loan's row (`acct.repay`, `vend.repay`).
  - Change a name or place, Place on the map: the end group of either page (`acct.rename`, `acct.place`, `vend.rename`, `vend.place`).
  - New customer: the head of Customers' list (`acct.new`); with its Role set to Vendor, **New vendor** at the head of Vendors' list (`vend.new`), titled New vendor. A vendor sent from it offers **Log a purchase** for its code
    (`vend.log-new`) at once, since its Add ID waits under Approve and Vendors' list reads the Book's roster (owed to this part by Part 6's review).
  - Printed sizes and Desk reminders: **Settings, Pricing** (`part.shop.pricing`, a part after Group orders; `shop.sizes`, `shop.reminders`), and a Noticed card's Hide (`tipFor`).
  - Change a row (the Sale or purchase form, which now only changes a row): a row's reference on Ledger check (`ledger.open`), `#row/<rid>`, an owed card with no site order, and **Other fields** on a purchase's Change sheet
    (`lot.other`), which shuts that sheet and opens it on the lot's row. Its **Other fields** (`record.trade.other`) open Correct a row. This is where a lowered Paid now (a Correction naming the cash it was read with, his answer of
    25 Nov 2026), a lot's day, book, vendor and day received are changed, which Part 7's review owed a home: one copy of the form, the money road unchanged. The form starts no entry: a new purchase is Log a purchase
    and a new sale is Order for them, so with no row chosen its pill (Record the change) says to choose a row. Its older new-sale controls (the price fill, the reward cover, the attribution) are latent code a person
    cannot reach, kept with their sections until a later part sweeps them.
  - Reopen an order: **Reopen the order** (`order.reopen`) on a cancelled row's card, or a purchase's cancelled with nothing paid or received, under Ended.
  **The old addresses land on the new homes**: `#record` and `#record/entry` on Vendors, `#record/customers` on Customers, `#record/pricing` on Settings, Pricing, `#record/approve` on Orders, Approve; `#row/<rid>` and
  `#tip/<id>` open Change a row and Desk reminders over the place he was on, replacing their own address with its.
  **An entry kept on this phone and not confirmed** (`RETAINED_FORM`, `retainedForm`) is drawn above its own form in the forms' sheet (`makerRecovery`, with Resend, Update and send and Discard) and opens there from the banner and
  the Soon card on Needs you (`unsentOpen`); with entries for more than one home the banner goes to Needs you, where each has a card. A customer's % (and Set back to 0), a partner, an order's payment and These are one order
  have no form of their own, so any kept route `RETAINED_FORM` does not name stands in the sheet's **Unsent** (`UNSENT_FORM`, a form of no field, titled Unsent): its cards, Resend and Discard (no Update and send, which holds no
  name to update), drawn afresh each time it opens so an entry kept after the forms were read has its card, and the sheet shuts when its last card goes, focus going to the banner's Open where one is drawn again (found by its act)
  and else to the place's head (`formBack`). Before round 1 of Part 8's review those four had no card anywhere, and every later send on their route was refused as half sent. **The card says what it offers**: one rule,
  `unsentNoUpdate` (a purchase, or an entry of no form, holding nothing sealed), decides the card's Update and send, the banner's sentence and the Soon card's, which say *Open it to send it again or discard it* where there is
  nothing to update (the banner over several says *update them* only when one of them can be updated); an order's payment and join read *Order payment* and *Order join* (`UNSENT_WORD`), and a payment shows its amount. A kept
  purchase opens Log a purchase.
  **The words**: one table, `WORD` (stmt/owner.js), holds the act's words both sides share (Money received and Money paid, Handed over and Goods received, Payment received and Payment made, Cancel the order, Never delivered, Paid now,
  Goods received now, Handover, Log a purchase, Vendor), and test/record-retired.mjs F5 holds that every word of it is read as `WORD.<key>` and stands as its own quoted literal nowhere else; Approve's `AP_WORD`, a purchase's pills,
  sheets and rows read it, so a card, a sheet and Approve say one act one way. **No screen says "supplier" in any case**: the Desk's words that
  reach a screen (a refusal's Details, an Approve flag) pass `noBook`, which says vendor, and the stored kind and the Desk's key stay `supplier`. Retired with Correct a row's purchase kinds: "Paid the supplier", Goods received as a
  choice and "Nothing arrived" (Payment, Receipt and Default are the purchase card's: Money paid, Goods received, Never delivered); Correct a row keeps Change the figures, Record goods or cash moved and Cancel the order. The five
  refusals that sent him to "Record, New customer" now send him to **New vendor, or New customer, at the head of its list**, and their Details, which is the Worker's own sentence ("under Salt Admin > Add ID"), says "with New customer or New vendor"
  (`noAddId`; the Worker's words in src/maker-inputs.js stay as they are, since every client of the Worker reads them, and a change of them is a Full-kind change of its own).
- **Record on the Salt Commodities system** (25 Oct 2026, his canvas Salt Admin Record and his answers to its Asks A to N, K declined;
  `test/admin-record-*.mjs`, each with its mutations). **The parts** are the Nav bar's text tab row (`ADMIN_NAVS`, never the slider), the count of what waits
  unsent on this phone in a part beside its word (`unsentParts`). **A form's row** is its name, one line saying what it is for (`FORM_WHAT`), a count where the
  read that drew the menu holds one (`menuCount`: loans, rewards to give, cancelled orders, the offsets once read) and the way in. **An unsent entry** is Needs
  you's card under Unsent on this phone: kind and age, the typed book and the code, one pill, Resend (spoken Send again), the figure; a tap on the card opens the
  sentence, the one unlock where it holds a name or place, Update and send and Discard. **Every form** is two columns at every width (a number, a date and the
  sale's Who beside the next), its books typed Product tags, three short choices on one row, a label one line, every figure mono and right, its one pill across
  the foot on a phone and at its right edge from 860px. **The sale** has its resale choice before Who (tiles No, Resells, Introduced, the full words spoken), its
  reading a ledger (cost a unit, goods a unit, margin over cost, the Floor, their usual; a loss in ember), its reward cover one row with its figure. **Correct a
  row** names a row by reference, who and when, stands the row chosen as a card, has What to do as tiles carrying their notes (`KINDD`) and the changes made
  ready as a ledger; Reopen does the same. **Rewards and Offsets** are cards with one short pill speaking its full words; Repayment says what is left on the loan.
  **New customer** shows the code it will get (`makerDerivedCode`, as it is sent) and Change a name or place the code after; Other % stays a fraction. **Pricing**
  leads with Their % (`PRICING_ORDER`, passing over a form not drawn). No route, body, request id or retained send changed.
  **The few, fixed choices of a form are the system's Option tiles** (Phase 4a, 12 Oct 2026, `test/admin-tiles.mjs`, its mutations in
  `test/admin-tiles.mutations.json`): where a form asked in a `<select>` for a book, a direction, a handover, a kind of entry, a role, a starting %, a
  stream or a time to hide a reminder, it asks in `makerTiles` (`stmt/owner.js`), a fieldset (`salt-options maker-tiles`) whose legend is the field's label and
  a real radio in each tile (`salt-option`, face 44px, the radio laid over the whole tile), so the group is one tab stop, the arrows move the choice and a
  tile is a 44px target in both dimensions. The group answers where the select did: `.value` is the tile chosen (`''` when none is), `.disabled` shuts every
  tile (a supplier has no starting %), the radios' `change` and `input` bubble to it, and `fill(items)` draws the tiles again, keeping the choice
  while it is still offered, else the first tile (the appointment's role starts with none chosen, as its select did). **Each radio keeps its select's act**,
  keyed by its value (`none` for the empty one) and, for a group drawn once for each book, by that book first (`record.add-id.role`'s were keyed so; the starting %, once tiles, is a slider since 18 Nov 2026), so the
  act table below and the audit are as they were. **What a form sends is the value it always sent**: no route, body, field, request id, retained send,
  timestamp or signature cache, completion hook or `entryFault` changed. A **party, a row, a loan, a field or a reminder, a list as long as the book, stays
  a select**, and so does a code in a correction.
  **The printed sizes are a grid of tiles** (Phase 4a, `test/admin-sizes-hours.mjs`, its mutations in `test/admin-sizes-hours.mutations.json`): a size is a tile of the
  same recipe, a checkbox in `salt-option` with its face saying the size in words, in a fieldset (`maker-sizes`, legend "Sizes to print") whose grid runs in as many
  columns of 88px or more as the pane holds, ticked while the size is printed. Each tick keeps `record.house.size`, keyed by the size, and the body is as it was: the
  book and the sizes left unticked as numbers (`hide`). **The weekly hours are a week chart** (Shop, Hours; 20 Oct 2026, canvas V63, replacing the table of 12 Oct): a 44px row a day,
  Monday first, a 00 to 24 track with the open span a brass bar, a span past midnight said "+1" and its tail hatched at the start of the next day's row; a tap
  opens the day below its row: Opens and Closes as quarter-hour pickers (a time filed off the quarter hour kept as its own choice), Closed or Open, Same as the day
  before, Copy to any days (a chip a day, its group, Monday to Friday or Saturday and Sunday, chosen at first, then Apply), Add hours and
  Remove (up to six spans, "2 spans" in the row), Open all day, and Done, which sends the week and its dates; a stretch running on into the
  next day's opening is said as one. Below it: what customers would see for the day being changed (a read), Discard changes while the week
  differs from the saved one, Undo for a minute after Done, and the dated days, a row each with Add a date and Remove this date (`test/admin-hours-week.mjs`). **Since 26 Oct 2026 (his word) every part of Hours is a list of settings**: Now (the state, the confirm time, Hold the
  shop as a Switch), the week and the dates a row a day, the open day under its list (beside the week from 860px) with Open and Open all day as
  switches, Opens and Closes rows, and rows for Add hours, Same as, Copy to other days, Remove this date and Discard changes; the points a
  row each, New point a Code and a Place row; Help a list. The override that holds the shop for now is Hold as, a Segment of Closed and Open
  (`hours.override-state`, keyed `false` and `true`), over a field that says **Closed until**, or Open until when Open is chosen, in Kuala Lumpur time. What is sent is what it was: `{schedule: {days}}`, then
  `{manual: {open, until}}` or `{clearManual: true}`. `tools/maker-forms-geometry.mjs` measured the pane, every form's tiles, the size grid and the hours table in a
  real browser at 1280 and 375px, and proved a 20px tile red; since 06 Dec 2026 (Vendors part 8) it measures the forms' sheet and each home's row at 390, 1180, 1440 and 1920 and proves a 20px control red, and the hours table is no longer read.
  **The bar of five places stands on the screen's foot** (12 Oct 2026, his iPhone report that on Record it did not; `test/admin-bar-foot.mjs`, its mutations in
  `test/admin-bar-foot.mutations.json`): the system's `.salt-appbar` is `position: fixed` against the screen's left, right and bottom, a child of the shell
  (`#roster`), and no rule of the page frames it, the shell, the body and the root carrying no transform, filter, perspective, containment, will-change or container.
  What moves it is not a rule of its own: **a fixed bar is laid out against the layout viewport and drawn on the visible one, and a phone's layout viewport grows to hold
  anything wider than the phone**, so the bar then stands off the foot (measured: a 1200px section at 375px puts it 1,822px below the screen). The weekly hours table
  was such a thing on a phone narrower than 356px until the week chart replaced it (20 Oct 2026); Record's menu and its seventeen forms are not, down to 260px.
  **In the iPhone's saved app a short document lifts it** (his screenshots, 12 Oct 2026, 393x852 pt, each page at its top, Safari never): Orders, a long page, had the bar on the
  screen's foot; Record with one short card had it 20pt above; Needs you ("Nothing here.") 55pt above, the page ground showing under it. The shorter the page, the higher the bar,
  so the fixed bar's frame there ends at the larger of the document and a layout viewport short of the screen. **So the document is the screen tall at least in the saved
  app** (`html[data-app] body{min-height:100vh;min-height:var(--app-h,100vh)}` under 1080px, in the shared PAGE_CSS, so the customer's page has it too): the head script
  (`LOOK_HEAD`) marks the root `data-app` when `navigator.standalone` is true (the iPhone's alone; Android's installed pages are not marked) and sets `--app-h` to the screen's
  height, the longer side upright and the shorter lying down, again on a turn; the viewport units are not used, none being known to reach the screen's foot there.
  The body is border-box, so its padding adds no scroll. **Unverified here (iOS is not reproducible on the laptop): his iPhone is the proof.** `tools/maker-forms-geometry.mjs` read the bar's
  bottom (until 06 Dec 2026, Vendors part 8, which dropped the reading, the Salt classes it read being gone) against the visible viewport on every place, Record's four parts and each of its forms, at 375 and 768, Night and Tide, as a browser and as the saved app (the
  phone's `navigator.standalone` set), with the page not scrolling sideways, the last control clear of the bar and, in the saved app, the document the screen tall and a short
  place scrolling by no more than a pixel, and proves a lifted bar, a page wider than the phone and a document shorter than the screen red.
- **The test accounts show every feature a customer sees** (29 Sep 2026, his instruction), so he can try any of them
  by signing in with the zeros, exactly as a customer sees it (his acceptance tests). There are three (his answer of 29
  Sep 2026, a second account rather than a switch; a third on 18 Oct 2026, the test surface): `0000-0000`, open, a claim
  of theirs waiting, which reopens ordering (his D9, amended) and lifts every stage of V5; `0000-0001`, locked, only for
  paying, its overdue part past the lock day and nothing of theirs waiting; and `0000-0002`, fresh, two orders open and
  the rest done, cancelled or declined, so it has room to order (the open-order limit counts every open order, as the
  page does). The same zeros open all three; a one and a two are outside the alphabet, as a zero is, and the door lets
  them through (`normUser`, the page's `shaped` and `unfit`). Their names are one list, `stmt/testusers.js`. Held and
  prices hidden are shown by neither and stay the suite's. `tools/testfix.mjs` `build(now, state, u)` makes an
  invented account: its orders driven through
  the order book's own `decidePlace`, `decideDesk`, `decideCustomer` and `applyEvent`, so their shape cannot drift;
  an invented book derived from those orders (each order on the book a row, dated its placing day, with two rows he
  entered on the desk, one on credit and one overdue), whose live statement is the real renderer's (`liveFor` in
  `tools/make_statements.mjs`, which swaps the book's two lists for the call and puts them back); an invented price
  list with a cap on salt and a book priced soon; account claims, guest links, an associate's card and a bulletin.
  Every publish (`tools/stmt-publish.mjs` `fixtureEntry`) reads each test account's `u:` record, opens its content
  key with the public zeros, seals the statement, the list and the card under it, with the statement bundle of an
  account minted today (no sealed issue), and puts the lot at KV `testfix:<username>`, stamped with the record's wrap
  salt; with no such account it writes nothing, and a read that fails warns and publishes the rest.
  **The Worker lays it over that test account alone** (`stmt/testfix.js`): `accountRecord` is the one read of a `u:`
  record on every customer road (open, re-read, remembered, link, hand-over, Place, links, his view of the account),
  and serves the fixture's documents and the associate mark only for the test account whose salt it carries;
  `GET /orders` adds its orders and claims, `/my/refs` its links, and `/bulletin`, asked on a test account's session,
  its notice while he has none set. **Nothing of it is written where an order, a claim or a link lives**, so the desk's
  reconcile, his lists, the chase and the report card cannot read it. **Every tap answers as it would a customer's**:
  a move on an example order (`-exNN`) is decided by `decideCustomer` and applied by `applyEvent`, a claim against the
  account by `decideAccountClaim`, and each is written back into that fixture, a retry under the same `rid` landing
  once as a customer's does; a link it makes waits on him inside the fixture (its id holds an `l`, which no real link's
  can), never a `g:` record, which would wait in Salt Admin and outlive the account, and a link it withdraws is
  withdrawn there. None of its slips is filed. **Until the first publish seals a fixture, nothing real is made**: the
  account is no associate, so Links answers the site's 404, and a claim is refused (`e.testSoon`). Its links are one KV
  value an account, read and written whole: a link may take a minute to show on another phone, and two at once may lose
  one, which the next publish puts right; every other tap is written into the order book's fixture rows (`fixture_account`,
  `fixture_thread`), and with no book bound it is refused (M1b, 07 Dec 2026). **Every order it places goes to its fixture** (`examplePlace`), on the customer's
  road and Salt Admin's, never the order book or `order:`; a stray real order from before is cleared by his Remove
  and Make (Ask 10). Making an account deletes its fixture, unmaking takes every account and every fixture, and the next
  publish seals new ones. **A feature a customer sees lands with its case**:
  `FEATURES` lists each with the test of its case, and the suite fails on a line with none; every state, way, rail
  offered and claim answer is asked for off the code (`derivedCases`), so a new one needs no line to be asked for.
  Step 1b, F10, F15, V4b.2, V5, F13 (a slip sent, and one no longer kept) and the delivery's window and spot (a window
  asked for, one partly inside the hours, a spot shared, and his window at Accept, 10 Oct 2026) and his Accept for their yes (a
  raise and another window waiting on them, one lapsed then agreed at their terms, 10 Oct 2026) have their cases; a feature that lands
  later is added by the lane that builds it.
- **The test accounts are wrapped on his page** (fold 2.7): Make the test accounts makes a key for each and wraps it
  under the zeros and under the master at 150,000 rounds (`testKeys` in `stmt/owner.js`, the page's own `wrapUnder`),
  and `POST /all/test` takes `{make: true, u, key, wrap, wrapMaster}` once per account, checks the name and their shape
  and seals under the key. The
  Worker never derives above 100,000: the production runtime refuses PBKDF2 above that and the local one does not,
  so only the suite's spy on SubtleCrypto sees it. A bare `{make: true}` answers 400 with a reason.
- **The test surface, `/all/test`** (his answers of 18 Oct 2026, Asks 1 to 10), inside `/all`'s gate, so the Access
  application and the Worker's own JWT and exact-email check hold every road under it; bare `/test` is a 302 to it and
  serves nothing. **The shell** (`stmt/testsurface.js` `testShell`) holds the two views as frames of this origin, side by
  side from 1080px and two tabs on a phone, the account they show (fresh first), Reset (asked once: a second tap within four
  seconds), Reset all, Start empty for `0000-0002` alone, and Make, a link to Salt Admin's Practice, for an account not
  made; it says when one is made and waiting for the publish. **The views are `landingPage` under a base**:
  `/all/test/c?u=<test username>`, the customer's page, which signs itself in with the test password, and
  `/all/test/admin`, Salt Admin with no master and no account list. On these pages alone a shim at the head of the
  script's scope (`TEST_SHIM` in `stmt/page.js`) puts every request under the base (Salt Admin's `/all/maker/` under
  `/all/test/maker/`, any other `/all` road refused), keeps storage under `salt-test:` (a sign-in here never clears a real
  phone's memory), registers no service worker, manifest, push or passkey and answers this phone's own roads (devices,
  remember, passkey, push, hand-over, slip) locally; the poll is 2 seconds, and a write that went through is told on the
  channel `salt-test`, so the other pane re-reads at once. A real page is the page it always was. Salt Admin there draws
  Needs you, Orders, Payments and Chat, and reads the examples' orders, payments and chats alone. **The roads**:
  `/all/test/c/*` runs the customer's own routes (open, logout, account, orders and an order's moves, pools and a join,
  thread, pay accounts, my refs, bulletin, hours) on a test account's session alone, marked inside the Worker so
  `GET /orders` reads the fixture alone; `/all/test/maker/*` is Salt Admin on example ids and test usernames alone, its
  reads from the fixtures with no Desk call and a thread reply written in-process, so no phone is woken; `POST
  /all/test/reset` takes `{u}`, `{all: true}` or `{u: "0000-0002", empty: true}`. **An example order's Admin moves**
  compose the body the Desk would and run it through `decideDesk` in the fixture (`exampleAction` in `stmt/maker.js`,
  one road on `/all` as well): Accept after its preview, with his Pay first switch, since the Desk decides pay-first off
  the real book; a raise or another window as an offer for their yes; Handed over, a close short at the goods the Desk's
  `closeGoods` states; Cash; Received. The Desk answers one stateless read, `/_internal/maker/fixture-check` (the word
  check, the yes rule, a close's goods), and the claim preview, and keeps nothing. **Reset** deletes the account's fixture
  rows (`fixture-reset`, never moving the real book in), and the next read reseeds them from the publication; Start empty
  writes an empty one for the fresh account. Links outlive a Reset.
- **Accounts** (S9 9.2) is one list for what Send and Review were: the system's Inbox row an account, chips
  for where it stands, when and how it was last opened, alerts on (the `push:` keys, counted by
  `alertsOn`), refused at an address and no account; a search and filters (Not sent, Not opened, Owes, Refused, No
  account) above it; a row opens the account, beside the list from 1080px.
- **An account** (S9 9.3, the plan's f13): its code, username, chips and totals; ONE filled **Send a sign-in link**.
  Looking makes no link (his decision 7 of 11 Oct 2026): the first tap makes it (`makeLink`, kept by username in
  `madeLink` with Needs you's, so a redraw keeps it) and the button says Share the link; the second tap shares it, the
  share sheet (or, with none, the clipboard) the tap's first act with no derivation or fetch before it; a share that goes
  through ticks the account sent. A link shared or copied from any card is dropped from the page (`retire`) and the next
  tap makes a fresh one, so the one Sign out everywhere spares has never left it. Beside it Show a code, in person; View as them; Copy password;
  Sign out everywhere, on a second tap. Then **How they got in** (`GET /all/account/<username>`): the last ten ways in
  (link; a code scanned from his counter's QR, `qr`, copied across from the customer's own Keep Sheet, `copy`, or typed, `code`; password), each with its moment and the device in the site's own words (`deviceOf`
  in `stmt/signin.js`, from the browser's description at that open: "iPhone, Safari", never an address or a version),
  kept by `markSeen` in `seen:<username>`'s `log`; a remembered phone coming back is not a way in. Share and Copy
  message, and the QR of the username's address, left with the Send card.
- **View as them** (S9 9.5) opens the account's own page under the master, read only: its orders and an
  associate's links come from `GET /all/orders/<username>` behind the prefix's Access check, and nothing on it
  places, pays or sends. The bar says "Viewing as <username>, read only" and its one control is Back to
  accounts, which returns to that account's card, never to a line about signing out.
- **The master account** (v687, his instruction of 18 Sep 2026): the list shows every account with where it stands, in one word
  from `reviewFlag`, and when it was last opened, from the `seen:` keys this Worker has written
  since v499 and nothing read until now. The list comes from `GET /all/sheet`, which merges those
  opens into `sheet`, written by `tools/stmt-publish.mjs` from each statement's own rows through
  `partyTotals`, so the laptop's review sheet and the phone cannot say different things. A bucket
  is never listed: `usersMap` maps it to nothing. It reads in two rounds (2.5): every head at once,
  then each account's `seen:` and `sent:` keys in KV's bulk form, `get(keys[])`, at most 100 keys a
  call (`getMany` in `stmt/refs.js`, which `listRefs` reads every guest link through, 5.3); each card's QR
  is encoded once an isolate (`cardQr`), and the read writes nothing.
- **`/all`** (v566) serves the customer's own page with the roster where the gate is; a tap
  fills the username and `STMT_MASTER` into that form and submits it, so everything past the
  door is the customer's own code. His decision: the gated route hands the master to the page,
  so nothing is typed, and the trade is that an Access session there reads every account. The
  intended Access application is "Salt statements owner" (`67280e0b-…`, one-time PIN, a
  week's session, 168h, by his D13 of 24 Sep 2026; it was 24h). Its policy must allow only
  `maakmal97@icloud.com`; the Worker independently checks that email on `/all` and every `/all/*`
  request. Customer routes outside `/all` keep their sign-in links, passkeys and one-time code.
  This workstream changes code only; it does not verify or change live Access configuration.
  **When the session lapses, Salt Admin
  says so** (S9 9.7): every request under `/all` is sent with `redirect: 'manual'`, so Access's redirect
  to its login reads as an opaque redirect rather than "Failed to fetch", and that or the Worker's own
  401 turns the page into "Your admin sign-in has ended" with Sign in again, a link to `/all`. A request
  that never went out says so and leaves the page. **Its own icon** (S9 9.7) is the Counter's ring with a
  keyhole for the dot, `ADMIN_ICON_PNG_B64` from `tools/stmt-icon.mjs`, served at `/icon-key.png` outside
  `/all`, since a home screen fetches an icon without the Access cookie. `stmt/access.js` reads the header or the `CF_Authorization` cookie.
  It keeps the team's public keys per issuer and key id for an hour, and a key id it lacks fetches the
  certs once; the signature, issuer, audience and expiry are checked on every request, and `/all/refs`
  takes the gate's verdict rather than verifying twice (the plan's 2.6). The verified identity's
  email is checked by the Worker; neither a customer account nor a caller-supplied email grants
  Admin access. `roster` (codes
  beside usernames, never names) is written by the publish.
- **Access on a `workers.dev` path, and how to prove it.** Zero Trust gates one path of a Worker
  with no custom domain; the precedent is QR Command's application, and the verifier to copy is
  `identity()` in `Code\qr-command\src\worker.js`: RS256 against the team's certs with issuer,
  audience and expiry, reading both the header and the cookie (the page's own fetches carry only
  the cookie), never throwing, every fault reading as nobody. A header check is not a gate: prove
  any Access gate with a token whose claims are right and whose signature is another key's.
  Applications, policies and `aud` tags are readable and writable through the Cloudflare API at
  `/accounts/{id}/access/apps`. A team rename moves the issuer: `ACCESS_TEAM` in
  `wrangler.stmt.jsonc` is a config edit, deployed by the push that carries it, and every device signs in again.
- **SIGN-IN LINK, ON EACH ACCOUNT'S CARD** (v710). **LOOKING MAKES NO LINK** (his decision 7 of 11 Oct 2026, replacing
  S9 9.3's making it as the account opened, which filed a live three-day record for every card drawn, and from 1080px
  for the account Needs you opens beside itself on every load). **The first tap makes it, the second shares it,
  everywhere**, as Needs you's Send a sign-in link does: the share sheet is never behind a derivation and a round trip
  (the plan's must-not-ship rule), and a card drawn, a share, a copy or a redraw sends nothing that writes. A link
  made and not shared lapses in three days or is burnt, uncounted, by Sign out everywhere. His
  page opens the account under the master, wraps the content key under a fresh token, and posts the
  token and the wrap to `POST /all/signin/<username>`, which refuses a username the roster does not
  carry and refuses to hand back a link it could not file. What comes back is the finished message
  from `stmt/send.js`, the one copy of those words, plus the QR; it goes to the share sheet, or to
  the clipboard where there is none. **The token is dropped from the page as soon as it is sent.**
  The words since 22 Dec 2026 (his "Warmer please"): what it is for, the link, the username, that it opens once within
  three days, and to ask for a new one. No site address and no Home Screen or passkey step: Account, This device holds
  those, and the lock is offered once they are in.
- **SHOW A CODE, IN PERSON** (S3 3.13, his decision D2). For a customer at his counter: the card's Show a code opens
  the system's Sheet and, as it opens, mints a hand-over through `POST /all/handover` (his page opens the account
  under the master and wraps as the Sign-in link does). It shows a QR of `<site>/app#qr.<key>`, drawn in rectangles,
  and the eight symbols in the Code field with when they stop working. A tap on the code, once it is shown, copies it, and
  nothing is shared, so no clipboard waits on the derivation and the fetch. Closing it does not spend the code. The camera opens the QR in
  a browser tab, which spends that form alone and marks it a tab's (`tab: true`), and the Worker opens a tab's key only
  where his route minted it, before the phone's memory, so Replace asks over another account. The plain `/app#<key>` a customer's own Keep Sheet writes is spent by the saved app alone,
  so an address one customer sends another signs nobody in (S3 fix). An app's own browser spends nothing.
- **Guest links `/g/<id>`** (v566) are minted inside `/all` and labelled: a board is what he prints
  and hands to strangers, and the link exists to say WHICH stranger. `stmt/refs.js` mints, lists,
  revokes and counts opens; it prices nothing, and neither does `tools/pricelist.mjs`, which reads
  the same engine the desk does.
- **A LINK MAY NAME ITS INTRODUCER** (v658; since 18 Oct 2026 only as his note). Minting takes the introducing
  customer's USERNAME, checked against the roster the publish writes; a username nobody holds is
  refused. The guest's level, two above the introducer's, went with the levels: every link opens the one
  `guestboard`, so no board is written per link and moving a customer moves nothing a link shows.
- **Print a board** (v564) saves HTML, PDF or JPG: crystal, sizes, username, then a QR to
  `<site>/?u=<username>`. The publish writes KV `stmt-site` and keyed `GET /stmt-users` returns
  it, so the laptop has no username and no QR.

## Salt Admin maker routes

The `/all/maker/*` routes are part of the Access-gated Salt Admin surface. The Counter Worker
passes the identity object returned by `identity(request, env)` to `handleMaker`; the handler also
requires the verified email to match `maakmal97@icloud.com`, trimmed and case-insensitive. No
client-supplied identity header is read.

The code that acted (21 Dec 2026, idea 6a of the AA10-KUL plan, his "All"): a Salt Admin call that writes (any method but GET and HEAD) names
the admin code that made it to the Desk in `X-Counter-Maker-By`, beside the maker key, which alone admits it (`actingCode` in `stmt/admins.js`:
with the door off, the roster's admin code whose published record is tier 1; with it on, the code of the account whose key opened `/all`).
The Desk (`src/acting.js`) files that code wherever it filed `Counter Admin`: a draft's `decided_by` under Approve, Reject and Approve all, a
preapproval's `tapped_by` (an offer, an accept, a stage tap, Hand over and paid, a claim's Received), so the drafter books those rows
`preapproved by <code>`, and his own yes's `tapped_by`, which its spend books as `preapproved by <code>`. A call naming none, or anything not
shaped as an admin code, is filed as `Counter Admin` as before. The Desk names the same code to the site in `X-Desk-Admin` on his line, his
move on an order and his verdict on a claim, and the order book files it as `admin` on that event alone, beside the body and outside the
request a retry is held to (a retry under the same id keeps the first code); no order, thread or view their page is handed holds it. A Hand
over and paid sent again goes under its yes's code. The Desk's own page routes (`/claims/<id>/received`, `/orders/<id>/<tap>`) keep the word a
tap names, but one shaped as an admin code is filed as `phone` (`phoneBy`), so only Salt Admin's call names a code to the site; the Desk's
draft decide keeps its body's word, since Salt Admin's Approve reaches it that way, and names nobody to the site. Each Salt Admin write reads
the roster and the admin records once to find its code (a KV read or three a tap, his taps alone). `stmt/admins.js` moves the Desk's build id
through its copy in `src/ob/`, and the suite fails a `stmt/` file the Worker imports straight that is neither carried there nor named in
`tools/build.mjs`. A code, never a name (rule 2); it books, checks and refuses nothing. Test: `test/admin-acting.mjs` (G1 to G14) and
`test/hand-paid.mjs` (H10, H11).

Staff accounts (22 Dec 2026, idea 6b of the AA10-KUL plan, his pick "Hand over, cash, chats"). `statements/_admins.json` names each admin code's
tier: 1 the owner, one code alone; 2 staff; 3 staff stopped (`ADMIN_TIERS` in `stmt/admins.js`). A tier 2 account signs in at the Counter's own
door like any other; `/admin/enter` then hands it a key of its own in the cookie `salt_stf`, sent on `/staff` alone, under the owner's key's rules
(`adm:` twelve hours from the sign-in, `admk:` five minutes away, Log out and Sign out everywhere end it), and the page goes on to `/staff`.
That page and its routes are `stmt/staff.js`: `GET /staff`, `GET /staff/data`, `POST /staff/order/<id>/handed|cash|handpaid`,
`POST /staff/chat/<code>`, `/staff/keep` and `/staff/leave`; every other address under it is not found. A staff key opens nothing under `/all`,
which still asks for the owner's Access first. Staff see open orders (code, mark, units, way, window, place, what is owed) and each customer's
messages in one thread, by code alone: never a username, a price, a cost, a sealed photo or a pin; what is owed is told at Ready alone, where on an
unpaid order it is the whole sum. An order of a supplier's (an S code) is not shown. A delivery's place is the customer's own words. A payment they
say they sent reads as not confirmed, never as paid. A hand-over only adds units and cash is never more than is owed; neither is taken before Ready, ahead of a prepayment, on an order a
claim or a row he rejected waits on, or on a figure that moved since it was drawn. The last holds in the order book itself: a staff tap carries what
it was measured on (`from` the units, `owed` the cash), and `decideDesk` refuses it where the order has moved or a claim has come (`MOVED_SAYS`), so
two staff at once, or one beside his own tap, land one. His own taps carry neither and are taken as before. The Desk is reached through `staffDesk`, an allowlist of
its own, under the staff code, so a row books `preapproved by <code>` and the event carries it as `admin`; a row the drafter reads otherwise still
waits under his Approve. A staff tap's request id goes on to the order book, which takes it once; sent again after a lost answer, the step its yes holds is sent as it was
(`stepAgain` in `src/orders.js`), and a yes surely refused is let go. **The Desk's minute pass books a staff yes only once the order book says its step landed**
(`staffLanded`): it sends the step again under its id, which is answered once, lets the yes go on the order book's own no
(400 or 409) and asks again a minute later on anything else; a yes let go while its step was landing waits again (`standAgain`), and one request id files one live yes. While a row he rejected
stands on the order the Desk refuses a staff tap itself (code `rejected`), so none ever offers that row again; and a yes lets go of the one before it only once
its own step has landed (`overOlder`). The page holds an act on the device until it is answered (`stf-held-<code>` in
`localStorage`, codes and figures alone; read again before each use, so two tabs
share it) and offers that act and nothing else on its order; held on an order that has left the list, it goes again by itself. No reply needed names the newest line it showed and is
refused where they have written since. Each act is filed before the Desk is asked at KV `stfr:<request>` (24 hours: the same request again is answered once)
and after it at `stfl:<newest first>:<request>` (90 days, codes and figures in the key's metadata). His side is Shop's Staff group: the cash each
code took since midnight in Kuala Lumpur, as tapped (a row he rejects later is still counted), and the last twenty acts, `GET /all/maker/staff` (`staffLog`),
short of an act whose answer was lost until that phone opens the page again (the ledger has it already), read only where the roster holds more
than one admin code. Giving and stopping: `node tools/staff-account.mjs --code <A code> [--stop]`, then commit and push; it takes the LAST free
spare, since a publish binds new customers to the first, and a stopped account keeps its line so its username never becomes a spare again. A stop
takes the door at the next publish, and a stopped account may still write to him. His maintenance switch leaves staff open; a deploy's block
(`MAINTENANCE_UNTIL`) shuts them with everyone. Staff get no notice of an order or a message: the page asks every fifteen seconds while it is open. Sign out everywhere on the account ends a key at once. No account is staff until he names a code. Test:
`test/staff.mjs` (T1 to T20) and `test/admin-door.mjs`.

His own entries are read before they are sent (19 Dec 2026, item 1 of the redundant steps review, his "Yes, as recommended"; mechanism in
docs/DESK.md, "His own entries approved by their Send"): `POST /all/maker/inputs/<op>/reading`, for the eleven operations of `OWN_YES_OPS` (units out, `nonrev`, the tenth since 21 Dec 2026; a new customer, `add-id`, the eleventh, the same day), is the
Counter's `input-reading` kind, sent on to the Desk's `/_internal/maker/inputs/<op>/reading`, which writes nothing. Salt Admin reads it only
while the inputs catalogue says `ownYes: true` (the switch, D1 `own_yes_mode`, shipped off), and only for a fresh entry in the scope (a half
sent one is sent as it stands). `makerButton`'s send puts the rows on the sheet "Book it now?" (each row's words, its flags and its fields,
as Approve's Details draw them); Send and book sends the entry with `yes`, held in memory beside the half sent entry and never in it (the
retained record's validator refuses any field it does not know); Not yet sends nothing ("Not sent. Nothing was recorded."). A Send the Desk
refuses as moved (`differs`, which `deskCall` now carries) clears the entry, so the next Send reads it again. Where every row comes back
`approved`, the status line's "waits under Approve" reads "is booked" (`ownBooked`); where the Desk's answer carries `own.why`, the line adds
"Not booked at Send:" and why. The switch off, out of the scope, or a reading that fails, the Send is what it was, and with the switch off
it goes in the same turn as the tap, with no reading. Every word is Salt Admin's own; the Counter's customers see nothing of it. Since 20 Dec
2026 the moves a lot card's sheets send (`lotPost`) and Hand over all on an order of several books (`tripHandover`, one sheet for every line,
`ownReadAll`) are read the same way; a Change of terms, or of goods and money together, waits under Approve whole. Since 21 Dec 2026
(AA10-KUL idea 5, his pick "Book New customer on its Send") the New customer sheet is read the same way for a customer with no introducer and no parent
(`add-id`, the eleventh of `OWN_YES_OPS`; `ownScope` in `stmt/owner.js` and `ownYesScope` on the Desk agree): the sheet shows the roster row,
"Registers <code> as a customer", Send and book writes the sealed pair and books the row, and the form's own line, not the vault gate's
status above it, says "Sent. <code> is booked, and can be chosen already."; a vendor, an associate or a customer of an associate is sent at once,
read for nothing, and waits under Approve. Their account is bound by the publish that approval asks, so they sign in some minutes later.

Orders (the Maker place until 11 Oct 2026) lists the open site orders by stage, and Orders' Approve the pending Desk rows. Order Accept uses the Desk's
existing preview-and-digest path; later handover, cash and Received actions use the existing
order-stage functions. Ready, Decline, Cancel, a reply, No reply needed and Not found are
`POST /all/maker/orders/<id>/move` (or `/notfound`) with an immutable `rid`: the Counter reads the
order book's `deskseen` first and answers a retry from it, then the Desk's private
`/_internal/maker/orders/<id>/move` runs `moveOrder` (every word through `siteWords`), and the order
book keeps the request under `d:<u>:<id>:rid:<rid>`, so a retry lands once and the same id with other
content is 409. A status move carries `maker: true` into `decideDesk`, which holds Ready to an
acknowledged order and Cancel (his decision of 05 Oct 2026) to one with nothing paid, beside the
Desk's own refusals for goods out or a claim waiting. An acceptance order moves in its fixture alone
(actor `deskorder`, the same `decideDesk`), marked `test` in the review. The Desk's `/order-again`
and `/words` private routes carry the Maker review's offered-again stages and the word check. Desk draft
decisions use `handleDraftDecide`, so double decisions and site-order effects retain the normal
checks. Typed inputs are `inputs/stock-count`, `inputs/sale`, `inputs/purchase`, `inputs/tier-set`, `inputs/house-sizes`, `inputs/hush`,
`inputs/loan`, `inputs/repay`, `inputs/gift`, `inputs/redeem`, `inputs/add-id`, `inputs/amend-id`
and `inputs/place`. On a book with a Median Price, `inputs/tier-set` accepts the existing `tierset` shape with a
numeric `0..2` (their %, 0% to 200%) like the Desk (zero is held) or `null` to set it back to 0; supplier codes
and resale buckets are excluded, and fixed books remain refused. Since 21 Dec 2026 the same route takes an align body, `tiers` by code in
place of `code` and `tier` (1 to 100 customers, each figure the mirror's own reading at that moment, one entry for Approve; `makerAlign`,
`docs/DESK.md`, Align). The Counter shows the % held and the engine's
suggestion, as a %, from the seeded snapshot and offers no control on fixed books. Add ID is separate: a book with a
Median Price offers Not set by default, the active rule's presets (salt's -50% to +50% with Median Price at 0) and another %,
`0..2`; a valid choice travels in the existing `addid`
entry and pair-vault route, while an invalid typed value is refused before vault preparation.
Not set leaves the % unheld, which is 0%, the Median Price. No pricing is done on either road. These inputs use the existing
Position Engine constructors and drafter checks, go
through the existing queue and wait for review. Loans and repayments retain their loan rows; gifts
use the goodwill sale shape; redemption derives reward balance on the Desk and offsets the oldest
eligible advance through a Correction before creating an in-kind redemption; IDs and placement use
the existing roster/rename/place entries. Request bodies are fixed field lists, never generic
entries or unchecked notes.
Trade refusals distinguish an unknown buyer, supplier, associate, referrer and end buyer, pointing
to Salt Admin > Add ID before selecting the code. An R2 end buyer may instead remain Not named;
an arbitrary code is never accepted. Date and inventory-cost requirements remain unchanged.
Each input button disables its controls while sending and persists the
whole request (including timestamp and ciphertext) before transport. A retained input must be
retried, reviewed or explicitly cancelled; editing the form does not replace that request.
Record count, Send their % for review, Hush tip and Send board sizes for review release their
timestamp/signature cache only on confirmed completion, including the button's direct retained
retry. A subsequent intentional action with the same values gets a fresh timestamp. Automatic
offsets use that same retained sender, not a date-keyed request rebuilt from the form: after a
lost answer, a changed date still retries the original full body. A 200 without `ok: true` is
uncertain, not completion. The offset device record carries only `at`, `code`, `rid` and `date`;
unsupported metadata is refused before transport. The generated device validator includes the
Desk's `TIP_ID` constant, so Hush can validate the tip and reach transport without weakening its
id check. These are device recovery rules, not changes to the Worker, drafter, fold or pricing.
Migration `0013_maker_requests.sql` adds durable request receipts: the
Desk compares a canonical operation/body digest, replays completed requests even after the mirror
moves, and refuses changed content under an old timestamp. An incomplete non-vault receipt
resumes its stored immutable entry to a matching real draft. Legacy KV vault receipts without
their draft still fail closed; they do not claim the input succeeded.
**The mini ledger** (Orders > Ledger, 16 Oct 2026) is one table of the folded book in three parts (three tables until 01 Dec 2026, when his canvas comment, that tables with the same heads should
share their widths, made them one: `drawLedger`, `#led-book`), in this order: Open orders, Pending orders and the latest 20 orders, every book. The parts are the `tbody`s `#led-open`, `#led-pending` and
`#led-recent`, each opened by a group row (`th#led-*-h`, "Open orders · 2") and an empty part says so in one line (`tr.amb-table__none.rnone`); the table is `amb-table--stack amb-table--brief` in an
`amb-room--late`, so below about 816px of room a row is a brief line: the order's reference (an `amb-ref` button, the row's heading) its title, what is owed the one figure, then the date, customer, book
and stage, then the total and what is handed over, units left out. `test/admin-ledger-one-table.mjs` holds the rules. `GET /all/maker/ledger`
reaches the Desk's `/_internal/maker/ledger`, which reads the mirror and answers `makerLedgerMini` (`src/maker-inputs.js`): the stage is the engine's `txStat` order word (Open is every word that
begins Open, Pending is Pending), owed is `txOwed` less `txPaid` (nothing on a cancelled or written-off order) with the `txAdvance` beside it, handed over is `txEffDeliv` of the units ordered, and
the order is date then order id, newest first, a row with no date last. The page draws what it is given: a book as its mark, a customer as its code. It reads the folded book only: a site order the
Counter holds but the fold has not yet put on the book is under Placed, not here.

**The associates' report card** (Customers > Associates, `assocTable`, since 01 Dec 2026; a table each book and a heading each before) is ONE table for every book, `amb-table--even` so that opening a folded book moves no column (fixed columns, measured 0px against 21 to 27px without), one head of six (Associate, Bought, Sold,
Brought in, Share, Reward in units) and a `tbody` a book opened by its group row ("Salt · 2 associates", with " · no reward on this book" where no row has a reward, and the name alone for a book with nobody). The code is an `amb-ref` button and
the row's heading, the stars and Founder or Away under it; the counts stand under their money (onward sales under Sold, people under Brought in); Share is the one figure a brief line trails; the reward is
Ambient's meter with "N left · P%". An empty book keeps its group row and says "Nobody on this book yet." (`tr.amb-table__none`). **A book with rows and no reward starts folded** (his word of 01 Dec 2026): its
group row is one `button.amb-table__toggle` (`data-act="assoc.fold"`, `aria-controls` the book's `tbody` `#assoc-<book>`, `aria-expanded` false), its rows kept in the page and hidden by Ambient's CSS while
folded; Ambient's own listener (ambient.js, 0.7.47) turns it, and the page's listener, whichever order they run in, takes the state from the books left open (`ASSOC_OPEN`) at once and sets `aria-expanded`
to it in a timer after the tap, so two turns never leave it shut; the books left open stay open across a redraw. A book with a reward or with nobody has no toggle. `test/admin-assoc-table.mjs` holds the rules.

**Tables that share their heads share their columns** (his word of 01 Dec 2026, Ambient-wide): they are one table where they follow each other (the Ledger check, the associates) and each takes
`amb-table--even` where something else stands between them (Approve's Now and After on each card, the Counter's reward lines of each book). The suite draws no layout engine, so `test/tables-even.mjs`
holds the structure (no two tables of one place share their heads unless each is even, read over Approve, the Counter's reward lines and the whole of Salt Admin drawn on its busiest day) and the columns' left edges are measured in Chromium outside it.

Counter notes are disabled because these specific paths cannot prove arbitrary prose is
free of names and places. `GET inputs` returns the active-book and roster catalog, including open
loans for repayment selection.

On **Amend a ledger row**, Cancellation hides and disables the movement fields and sends no
cash or units. Its After reading comes from the private input catalog: the Desk mirror's
Position Engine `txStat` / `poStat` on the cancelled row, and `refundOnCancel` for a sale's
refund payable. A paid, unmoved sale reads Refund due, Undelivered, Cancelled and names what
was paid; an unpaid pending sale reads Unpaid, Cancelled and names no refund. The browser
renders this reading without deriving a pay state or a refund. An unavailable preview is
explicit. This seeded preview authorizes nothing: sending re-reads the mirror through the
native amendment and drafter checks, so goods moved since that reading still stop Cancellation.

Salt Admin's Record cash holds the tapped amount on its card for ten seconds before any POST.
Undo cancels that hold and sends nothing. Hiding or leaving the page flushes every unsent hold
once with `keepalive`; expiry cannot send it again. The card disables other moves while cash is
held or sending. Once sent, Undo is gone: a lost or refused answer offers Retry cash with the
same immutable amount and `rid`, not another editable cash tap. Only a confirmed answer frees
the next tap to mint a new request **after a fresh review includes that cash**. A confirmed POST
with a failed or not-yet-incorporated review says **Recorded, refresh pending** and offers
Refresh cash, never another payment. Before POST, the exact request bytes, order id and prior
paid amount are retained in this device's local storage (non-vault trade metadata, as with
other retained inputs). Confirmation is retained separately from an uncertain answer. Reload
recovers an uncertain request as Retry cash with its original bytes and id, never Undo; a
confirmed receipt offers only Refresh cash until a read includes the amount. Storage failure
prevents transport, and an unreadable retained record gates new cash explicitly. These are
the Desk's twelve Cash Undo/flush parity behaviors,
not an approved difference; Desk inputs remain until owner acceptance.

**A hold away from Ready** (15 Dec 2026): a hold is made only at Ready, but its order can move on another
device or on the Desk. Wherever the hold sits on an open order's card (Agreed, placed, or under Agree again), the
card draws its Retry cash or Refresh cash as at Ready, Discard hold where the order is written off, and shuts every
other control; the placed figures' read does not start under it. The line a landed Retry leaves is drawn there
too. Check H8 in `test/cash-hold-stale.mjs`.

**Discard hold** (07 Dec 2026, his answer A27): a hold sent and kept on this device, on an order done,
cancelled, declined or written off, adds the row Discard hold (`order.cash-discard`) under Retry cash or Refresh cash.
It asks on the Sheet (Discard this cash hold?, the amount and whether it was confirmed, Discarding records
nothing., Discard it or Keep it), then sends `POST /all/maker/orders/<id>/hold {rid}` with the cash's own
request id. The Desk answers from `holdOrder` (`engine/stages.mjs` `holdStale`), read only as a preview is: it
writes nothing to D1, KV or the Book and books nothing. A hold is stale only when the order is closed and no
money is on its way by any road: nothing on its way to its row (`rowRoom`'s `on`, the row its rid names and the
key the order names; no row on the book reads as nought), nothing on its way that names the order by its id, whatever
row it finds (a cancelled row, or none; the review of 07 Dec 2026), no claim of theirs waiting or claimed, no yes of his
waiting or differing at pay or cash, and the cash's own request not mid-record (`maker_request` `order:<rid>` with
no answer, read by `orderRequestId`, the one key `makerOrderOnce` keeps it under, and only a cash's record). Then
`{ok, stale: true, recorded}` (recorded where that request holds its answer), and only then does
the device forget the hold, its kept copy and its entry: the card's controls and the Orders poll come back, and
the card says Discarded: x in cash, not recorded., or Discarded here. x is recorded already., or, where the
Desk says not recorded but the order as last read is paid to the hold's own figure (the cash landed and its record
did not), Discarded here. Check the order's paid figure. A refusal is
409 with a code (`open`, `onWay`, `recording`) or 503 (`unread`: a book that will not answer, or a mirror with no
snapshot, one being seeded; never stale), the code kept across the Counter's bridge for the hold alone, said
through the page's refusal table as Hold kept: ...; the hold and its Retry cash stay, as they do on a lost answer
or an ended sign-in. A declined order is closed too (his answer of 07 Dec 2026): its hold is stale under the same
test, and refused while money is on its way. A practice order's hold is answered on the Counter from its fixture (`exampleAction`, the
Desk's closed and claim tests copied by hand), recorded only where the order book refuses other content
under that id (the cash's receipt); any other refusal of the order book's answers 503 and the hold stands. The
customer's page has no such control: cash is his. Checks: `test/cash-hold-stale.mjs`, H1 to H7.

The only vault reads are the sealed name envelope (`GET /all/maker/vault`) and sealed places
envelope (`GET /all/maker/vault/addr`), through their exact Desk read routes. Add ID and Amend ID
derive codes and encrypt the name map on the device with the key the one unlock holds (Phase 4b); the bridge receives
only codes, role/parent metadata and `{v,salt,iv,ct}`. Amend ID opens both envelopes with the same
key and re-keys their matching code prefixes, including descendants, preserving exact
points and `_base` only inside a newly sealed `addrVault`. Both envelopes are filed before the
rename is queued. It does not change a filed address when locality text changes.
Map placement decrypts the places envelope
on the device and sends only code-to-point pairs rounded to 0.01 degrees. Addresses and plaintext
names are never sent to Counter or Desk. There is no generic entry writer or arbitrary queue
forwarding on this bridge.

Maker's Reward redemption lists the held balance and native eligible action per holder,
net of durable reservations. Departed balances stay visible without a spend; returning
restores the offer, and a customer's action needs one whole unit. An unpaid advance offers
Offset on its oldest row. Sale cover is an unticked choice on the first or extra book,
read from `POST /all/maker/trade-cover` and sent only as `cover: true`. The Desk rechecks
the shared engine decision against that customer's own card, shelf cost and available
reward; delivery is outside the gap. Covered batches use all-or-none durable admission
before queue transport, not an exception to the ordinary trade-batch resource refusal.
Within a batch, an identical timestamp reserves once; conflicting bytes at that timestamp
refuse the whole batch before insertion. A reseed releases only source ownership acquired
by that transaction, not an identical retry's retained source.
Native approval and fold remain required. No pricing rule, board or floor is changed,
and these controls do not establish owner acceptance or retire the Desk controls.

The Counter's `DESK_MAKER` binding and the Desk's `/_internal/maker/` routes form a dedicated
Counter-to-Desk capability. `COUNTER_MAKER_KEY` must be a high-entropy value of at least 32
characters provisioned as a Wrangler secret on both Workers; it is neither `STMT_DESK_KEY` nor
stored in config. The Desk matches the key in constant time, allowlists each method and path, and
handles the private prefix before asset fallthrough. No arbitrary proxy or direct D1 path is
available.

**The desk nudge** (18 Nov 2026, his answers A to C). After the order book commits a
customer's move (`place`, `replace`, `customer`, `aclaim`, `tsay`, `pjoin`: an order or a basket placed, their
change, I have sent it, a withdrawal, No thanks, a rating, a line, a claim on the account, a join), it sends ONE
`POST https://desk/_internal/maker/nudge` over `DESK_MAKER` with `X-Counter-Maker-Key`, its body the ids of the
orders moved and nothing else (`{o: [...]}`, from 19 Nov 2026, below): no query, figure, name or word
(`stmt/orderbook.js` `nudgesDesk`, `nudgeDesk`). The tap never waits for
it (`state.waitUntil`); while one is on its way another only marks and one more follows, so a burst is two calls;
a 404 (a Desk not yet carrying the route), a refusal or a failure is let go, and the Desk's minute is the net. Never
for the Desk's own writes (`desk`, `adesk`, `tdesk`, `popen`, `pclose`, a Place `by` desk), the site's marks
(`chase`, `rateask`), a practice account, a refusal, a retry, or their Yes to an offer (`take`, which keeps its own
call, `takeNudge`). The Desk answers 202 at once and runs its order pass behind (`src/worker.js` `ordersOnce` over
`ordersPass`: the site read, the banner, the reconcile, the desk pass, the drafter and the banner for Approve), one
pass per isolate at a time, a call during a pass asking for exactly one more, a pass over 30 s old let go (a
nudge's pass lives in its request's context, which ends 30 s after the 202); the minute's cron takes the same
road, waiting at most 20 s on a pass it did not start before it runs its own, so its later steps never wait on
a pass that was cut off. Passes in two isolates can meet: each stage is queued once by its naming, a yes
is spent only while it waits, a draft is inserted once, and a taken offer's row is queued only by the take that
claims its yes's entry (`takeOffer`). Their banner may buzz twice when two passes read the same news at once (his
answer C); the marks are read with KV's 30 s cache so one location's copy does not ring it again a minute later.

**The ring at the move** (19 Nov 2026, his answers "Both, one version" and "Counter rings, with
guards"). Measured on v1547, the banner took 5.8 s and the row 10.1 s, nearly all of it network waits. Now:
- **The order book rings Salt Admin itself** (`stmt/orderbook.js` the ring: `ringKinds`, `ringThen`, `rungAfter`). For any
  write that moves a banner mark (`last-placed`, `last-said`, `last-theirs`; a practice account never), the kinds are read
  off the marks before and after that write, by the Desk's rule (a placement `order`, the theirs word `pay`, `cancel`,
  `rate`, `take`, `pass`, a line `said`; a Place with a note both), and `wakeOwner` sends each with the order id, every
  send bounded at `RING_MS` (3 s, aborted past it). Only a kind a device took is written into meta `owner-rung`,
  max-merged (a mark never moves back; `last-theirs` in one millisecond takes only the value standing). While a ring is
  on its way, op `last` answers `pending` (stale after `RING_STALE_MS`). The nudge is sent after the ring.
- **The Desk rings only what was not rung** (`src/orders.js` `nudgeOrders`, reading `rung` and `pending` through
  `orderMarks`): a kind rung moves its mark and sends nothing, and keeps `admin:on`; a kind not rung while a ring is
  pending is held (no send, no mark moved); the rest rings as before, its fallback banner unchanged. A read that fell
  back carries no `rung`, so the Desk rings. The banner step runs beside the reconcile in `ordersPass`.
- **The nudge's pass reconciles the orders it names** and every order owing its pending row (`only`, read bounded by
  `nudgeIds`: order ids, at most 50; a missing or malformed body is a whole pass, an empty list a pass of none); a call
  during a pass adds its orders to the next (`passWant`), a whole call makes it whole. The minute stays whole. A nudge's
  pass logs `orders pass (nudge)` with each step's time.
- **Push sends go to every device at once** (`stmt/push.js`). The queue's own reads (`queueSale`, the reconcile's map and
  book) stay one after another: read together they moved the S10 10.2 instruments' races, so that saving was dropped.
- **A drafted row is told to an open Salt Admin** (`tellAdmin` over `/desk/owner-tell`, the order book's op `otell`):
  `{k: "approve"}` to the owner's sockets alone.
The Desk deploys before the Counter (rule 8), so an old Counter meets a new Desk, which rings as before; a new Counter
never meets an old Desk.

Operating hours are stored in the Counter KV under `maker:hours`, in Kuala Lumpur time. `/hours`
publishes only the open/closed status and timing; it contains no account data. A closed Counter
still accepts customer orders, while the order form says acknowledgement may be delayed. Manual
overrides expire within 14 days and may be cleared to resume the weekly schedule.

**Hours past midnight** (his word of 20 Oct 2026, canvas V63): a day's close earlier than its open is the next day's (Fri
09:00 to 02:00 is open until Sat 02:00), with no toggle and no new field, so every stored week keeps its meaning. One rule reads
it, `stmt/hours.js` `openParts(days, lo, hi)`: the open stretches between two moments, walking from the day before `lo`, touching
or overlapping spans merged so no minute counts twice. `openAt`, the next open and the next change (`hoursStatus`, so Salt Admin's
bar and the Counter's Today line), `openMinutes` (the confirm time and the waited meter) and `slotSpan` (the delivery windows) all
read it; it is ES5 and the page carries its source beside `slotSpan`. `validateWeeklyHours` refuses the same time to open and
close (never read as all day) and a day opening before the day before closes, Saturday into Sunday too (his answers 1 and 2);
touching is one stretch. A window holding two stretches is said from the first's start to the last's end (his answer 5).

**The most control over the hours** (his eight answers of 20 Oct 2026 to Fable's design): a day is null, one span (the object it
always was, so a page cached before reads it as it did) or a list of up to six (a break, a split shift); open all day is 00:00 to
24:00, a close of 24:00 the day's end; spans that touch or overlap are merged on the check and by `openParts`, no longer refused
(the refusal of a day opening before the day before closes is retired), and a stretch longer than a day is refused. Dated days
(`schedule.dates`, a Kuala Lumpur date to a day of the same form) stand in for their weekday whole: a holiday closed or a special
day's hours, written from today to 90 days ahead and 40 at most, read whatever their date and pruned once past on every read and
write. `GET /all/maker/hours?preview=<week>` answers what customers would see on a week not yet saved (`hoursPreview`: open or
closed and the next change, and for each of the next seven days its hours in words and the windows it offers) and stores
nothing. A page cached before these reads a list day or a 24:00 close as closed and does not know the dates; the Worker's
`slotTake` refuses a slot a date shuts.

**Order as them** (v1377, 02 Nov 2026, his answers A, C and D). Accounts > Order for them
opens the customer's own page by the master, as View as them does, with `act` set (`stmt/page.js`, `actWant` set by
`openAcct(a, true)`): Prices, the basket, Home's starts, Order again and the order sheet work as theirs, and their overdue hold
does not stop him (`setHold` clears it under `act`). Everything else stays read only: `ro()` (view and not act) is the test the
ordering guards read, and every other `view` guard is unchanged, so no Pay, claim, Cancel, amend, rating, thread line, device,
passkey or push. The sheet has no note and no Negotiate. Each line Places through `actPlace` (`stmt/owner.js`) to
`POST /all/maker/customers/<username>/orders`, which takes a customer's body (a sheet's line, a window, a sealed spot taken off
for its id and filed once the order names it, Order again, a day) and refuses a note, an ask, a figure and a group order; it
uses `placeOrder` with `by: desk`, so a moved list answers 409 with the list and the sheet re-quotes as theirs does. The spot is
sealed to the public half read at `GET /all/maker/slip/key` (kind `slip-pub`; the older `slip-key` kind is the sealed private
key, never on the practice surface). Once recorded, their phone is woken as `placed` ("Order placed for you"); their card says
Placed for you while it is placed, his Orders row You placed. On `/all/test` his Place is taken for a test account only. The
box of his own that stood here (a size, a way, a place) is gone. **His Place is his Accept** (plan version 2, his answer B): once recorded, the
same request runs the Desk's preview and its Accept on that digest with no price of his (`asPlaced` in `stmt/maker.js`, the pattern of a group
order's close), so the row drafts at the total the sheet showed and his yes approves it where it lands; the banner goes after, so it is the one
they keep. A delivery stays Placed, since its charge is his to choose and the sheet shows none; a row that differs waits under Approve; a Desk
refusal leaves it Placed; a practice account's waits; each says why on the sheet's Sent (`sh.actWaits`), and an agreed one says so (`sh.actAgreed`).
**Handed over and paid now** (plan version 3): his sheet, on a collected order, offers it as a switch (`#oNow`, a settings row), the check says
it before Place, and Place carries `now`. Once agreed, `handedPaid` reads the order as it stands (their credit at the Accept counted) and records
Cash received for exactly what it owes, first, then the handover of the whole order, each through the Desk bridge under a request id fixed by the
Place's (`<rid>-cash`, `<rid>-hand`), so a retry books nothing twice; a step refused stops there and Sent says why (`sh.actNotHanded`), done says
`sh.actDone`; a cash step that landed with a handover that did not says `sh.actPaidNotHanded`, and the Place again finishes it (the fixed ids
answer from their first answer). Their rows fold as every stage's do. **An equal order rowed today is refused at Accept** (the Desk's
`siteTwins` in `previewAck`, Fable's reviews, his answer of 03 Nov 2026): a row is named by its key (party, day, goods and delivery together,
book; no size and no order), and a key naming two rows sticks every later stage of both, so a site order whose account (and for-a-friend side)
has ANOTHER order rowed that Kuala Lumpur day under the same key answers 409 `twin` with the way on (change that order to the sum, as s218 and
s219 were joined; or, when that order ended today with its row, another size or tomorrow). One equal only under the fold's replay test (party,
book, day, size, goods; the delivery not in it) is keyed apart and marked `second`, which the preview names. Each twin's pending row is found by
its own draft, queued (`queued.ack`) or waiting under Approve after his yes (a live ack pre-approval's `entry_at`), and read for the day it is
dated (its payload's date, so a row offered again keeps its first); a twin whose pending draft was rejected has no row and stands aside. `findOrder` hands over every order on the site, so the account is matched. Before, it drafted and
stalled the fold as a replay.

**A message becomes an order** (27 Dec 2026, his yes to the picture; `test/msg-order.mjs`). In Salt Admin's chat a line of theirs that is words alone
offers **Make an order** (`chat.line-order`), first in its menu, wherever Order for them is offered. It opens their page as Order for them does
(`openAcct(a, true, msg)`, the message in `actMsg`), then `msgOpen` (`stmt/owner.js`) reads the line into the order sheet; nothing is kept, sent or placed
before Place, which is Order for them's own. **It reads and never guesses** (`msgRead`): a figure is a size only before a unit word (a unit with its figure after
it is an address), beside a shape's name, or as the whole line, with a variant's own name (which can hold a figure) and any link taken out first; a product is a shape they named, the one book their list
sells, or last time's; last time (their newest order before the message, never cancelled, a friend's, a group's or one of several placed together)
counts only when they say it (same as last time, as usual, macam biasa); and a question mark, a refusal, a second figure, a second shape or a
figure that begins at its point (.5) reads as nothing. A word that may speak of an order they already have (my, the, have) is not known, so it opens the form.
A line read whole, with collect said or as last time, opens at the check; one with a word it does not know, or no way, opens at the form with the way
unchosen (a delivery is never chosen for them, and an associate is always asked who it is for); one with no size opens their Shop, the words in the bar.
Over the form and the check (`msgHead`) stand what they wrote and, where so, that it was said on an order still open, that an order was placed since, and
that they are overdue, which Order as them does not otherwise stop. Closing the sheet, Sent's button and the bar all go back to the chat at that line; a sheet
opened from Shop closes to Shop. The words stay on his page: none of them travels with the order.

**The day of the sale and their customer** (plan version 4, parts 3c and 3e, Fable's F2). With Handed over and paid now on, his sheet asks
**Day of the sale** (`#oOn`: today by default, back 30 days and to 21 Oct 2026 at most); a day other than today rides Place as `on`, refused by
his route without `now`. The order book keeps `on` only from his road (`decidePlace`, by `desk`; a customer's Place naming one is refused) and
bounds it (`onFaultSite`, the engine's `onFault` held equal by the suite: not after today, at most `ON_DAYS` back, not before `ON_SINCE`). The
Desk's preview also holds it to the book's newest lot of that book (`cogsFor(...).basis.date`, the day it landed), so the cost and the Floor
on that day are today's, and to their own newest salt row (date or paid day), since the reward and loyalty walks read their rows in the
order paid. ONE DAY RIDES EVERY STAGE (`dayOf`): the pending row and its key, the payment (`payEntry`), the handover on the Desk
(`handoverTap`'s `movedOn`) and on the Counter (both events that write `movedOn`), so nothing reads late; twins are read on that day and the
refusal names it. **It holds only on the Kuala Lumpur day he placed it** (`onLive`, engine and Counter alike, Fable's review): an order left
Placed and agreed, paid or handed over on a later day is dated that day, and the preview checks no stale day. The rating ask reads the Place's
day for such an order, never a handover he dated back. **The preview also reads the book itself for twins** (every Accept, not only a dated
one; never the order's own row, offered again or agreed): a sale of theirs on the book that day under this row's key is refused with the way
on (add this order to that sale), one equal in size and goods with another delivery is marked `second`. On an associate's order for a friend his sheet asks **Their customer** (`#oBuyer`: Not named, or a code off the Desk's
catalogue less the resale accounts, owner.js `actParties`, Record's own list), sent as `buyer`, kept by the order book in a code's shape on an
order for a friend only, and checked by the Desk's preview against the roster (not the associate, not a resale account); the pending row
carries it as `downstream`, credited nothing (`bookR2`). Neither `on` nor `buyer` is in `CUSTOMER_FIELDS`: their own page never shows them.

**One sheet, one trip** (plan version 3, part 3d; his design of 05 Oct 2026, one delivery for a trip of several books). The delivered lines of one
sheet of theirs are one trip, its id named by the Desk from the sheet (`tripOf`: `t` and 16 digits, the same for every line, nothing stored on the
order). Its one delivery rides the sheet's first delivered line still standing, by id (`tripCarrier`, as Salt Admin's `sheetOf` reads it): the
preview refuses a charge on any other line with the way on, and Salt Admin asks the charge on that line alone, agreed or not. A line joins the
trip (`payload.trip`, the drafter's `row.trip`, held by the engine's `tripFault`) only when every sibling's row, on the book or pending (its draft's
day, `pendingDay`), is dated this row's day, a trip being one day's; else it stands as a row of its own, at no delivery all the same. **His Agree on
the first line agrees the others in the same request** (`stmt/maker.js` `sheetFollow`, on the order-action road): each still-Placed line through
the Desk's own preview and Accept at no delivery, in the window he chose where the line asked none; a line that does not agree says why
(`sheet` on the answer, said on his card) and stays Placed. A collected sheet is no trip. Fable's review: a line kept off the trip by another
day's row is a delivery of its own and its charge is taken (the refusal holds only for a line joining the trip), and Salt Admin asks the charge
again once the first line was agreed on another day; it reads the sheet off every order, as the Desk does. A site row on a trip is approved
on its own (`tripStmts` leaves `orderId` entries alone), its words say so, and a sheet agreed at no delivery raises no flag (`tripCheck`'s
`site`). Said, not changed: a first line cancelled after it was agreed takes the delivery with it, and the lines agreed at nought then carry
none (an Amend of one of them restores it); each line agreed wakes the customer once, so a sheet of three rings three times.

**Walk-in ready** (plan version 4, his answer E: everyone has an account, a walk-in account always ready). At the stall he adds the customer at
Add ID (name and locality, his passphrase); the fold binds the next free spare account (D15), the run's publish opens it, and Show a code signs
their phone in. The publish counts the free spares into the `sheet` record (`spares`, a number and no username), `/all/sheet` answers it, and
Salt Admin's Needs you shows one FYI card, Accounts, when fewer than `POOL_LOW` (10) are left; the fold says the same after a binding that leaves
fewer (`poolNote`), with the line that makes `POOL_SIZE` (50) again. **Record's new sale is retired** (his answer of 03 Nov 2026, "Remove it
now"): with no row chosen, Record's Sale or purchase form records a purchase alone and says a new sale is placed on their own page (Order for
them, with Handed over and paid now; since 05 Dec 2026, Vendors part 6, its pill is Log a purchase and opens that sheet for the vendor typed under Who, and Record draws no purchase field while no row is chosen); a sale's row still changes there; Gift, Redeem, loans and the stock count stay. The server's
`/inputs/sale` road stays, unreached from Salt Admin, as recovery, as the raw queue does.

**Join by link** (plan version 5, his answers E, E1 and E2 of 02 Nov 2026; `stmt/join.js`). An associate asks for a join link for one person
(`/my/joins`, associates only, a practice account none); he approves it on Salt Admin's links (shut until `approved === false` turns true,
Decline its own state, Withdraw while open). `/j/<id>` serves the referee's page while the link is approved, not withdrawn or declined, and not
spent; every other id and any longer path is the one shut page. In an app's own browser (the sign-in link's `INAPP` test) it sends nothing and
says to open it in Safari or Chrome. It asks a name or nickname and where they are, both required, seals them on the phone to his slip key
(`salt-join v1`, the pin's construction), and sends the seal once with the SHA-256 of a nonce it keeps (in the page and the phone's store); the
record holds the ciphertext alone, never a name. Needs you shows "New customer from <associate>"; Add them opens the seal behind his one
unlock and fills New customer (the name and place in page memory only, cleared by the lock); his Add ID tells the link its code (`/added`, the
code alone) and the seal is let go. Once the code's account is open, Salt Admin mints a hand-over as Show a code does and files it on the link
(`/all/joins/<id>/handover`), sealed under the hand-over secret (`sealToken`), for the page whose nonce matches; that page takes it once
(`/j/<id>/wait`), the record forgets it, and the page opens the account in its tab (`/app#qr.<key>`, the road a key he minted takes). A link
withdrawn while its key waits burns the key unspent; a second hand-over tap mints nothing; the public posts are bounded at 16 KB. The
username is the pool's (E1); the passkey is offered on the account as ever. The introducer is kept on the link (`by`) for version 6.

**One list** (plan version 7, his answers F and the plan's version 7 of 02 Nov 2026). The live statement's order lines carry `data-d` (the row's day),
`data-g` (goods), `data-dv` (delivery) and `data-b` (the book's index in the page's own mark table, `Object.keys(PSYM)` less `_`), and their list
`data-lines="orders"` (`tools/make_statements.mjs`; the table's `tbody > tr` since 16 Nov 2026, place D, which re-aimed `earlierLines`, `earlierRow` and Home's year at it); refund rows, the money rows and an issued statement carry none. The page (`stmt/page.js`
`earlierLines`, `oEarlier`) holds a line by a site order when book, day (`rowOn` or `ackDayOf`), goods (`total`, or `closed.total`) and delivery
agree, one to one, oldest order first; a cancelled order holds only its own cancelled line, a declined one nothing. Orders draws the site orders,
then Earlier: the lines no order holds, by month newest first, behind one fold, with a Month select over two months or more. Account
(`pickStmt`) draws the live document without its order lines and no filter, and Full statement opens the whole body in a Sheet (`fsOpen`, on his
own page too), the month filter inside it. The year card reads `data-b` (`yearRows`), the drawing only for an older line. With `/orders` unread,
Earlier is not drawn. Known, transient: an amendment approved but not published, or a row on his day of the sale before `rowOn` lands, shows its
card and an Earlier line until the next publish.

Customer amendments use the customer's session at `POST /orders/<id>/amend`, not an Admin route.
The replacement is checked against their own open order and carried over the private bridge to the
atomic order book; missing bridge configuration fails closed.

Desk Enter and Network remain available as decision-support surfaces. Counter now has the maker
forms for New order/on-behalf ordering, stock count, sale/purchase, held-tier changes, borrow/lend,
repayment, gift, reward redemption/oldest-advance offset, encrypted Add ID/Amend ID, and encrypted
map placement. Existing customer order amendments use the customer's session at
`POST /orders/<id>/amend`; the route is an atomic cancel-and-replace and refuses a lapsed session,
identity/price fields, an acknowledged or reserved order, a stale sealed-list digest, replay, or a
site with no order book bound. Admin order review remains one flow for site orders and Desk drafts. Pricing is
set only for one order at preview/Accept; no board price or `PRICE_SET` is written.
The bridge and matching secrets shipped with #30. Live owner-JWT acceptance is still unverified.
Maker Chat/No reply needed and Notice shipped in #33, v993, with the complete deploy/publish
chain and deployed-tree suite green. Immutable owner reply receipts, encrypted device reload
recovery and isolated serialized example threads are deployed. Desk controls remain.
`0013_maker_requests.sql`, `0014_input_admission.sql`, `0015_vault_pair.sql` and
`0016_vault_write_gate.sql` were applied individually on 03 Oct 2026 under explicit release
authorization, with schema readback after each. Neither admission migration rebuilds `draft`
or drops an index. Reviewed #32 deployed v992 with `VAULT_STORE=pair` after paused bootstrap
and matching ciphertext readback. D1 is now names/places authority; the gate reopened explicitly
at 13:13:22 MYT. Applied schema alone was not the storage-cutover proof.

Loan repayments and reward draws use `src/input-admission.js` on Maker, Desk queue, per-entry
order-queue and drafter roads. The server derives each resource and amount from the Position
Engine and current mirror, never a client-supplied resource key. A D1 conditional insertion
atomically records the receipt and claim only against that snapshot and available capacity,
netting accepted claims and legacy uncommitted drafts. Queue ownership references are inserted in
the same D1 batch. Same-id/content retries reuse that claim; changed content is refused.
Withdrawal removes only its road's reference and ends an undrafted claim only when no other road
holds it. Draft rejection ends that claim; a commit keeps consuming capacity on the old snapshot
until reseeding. Terminal receipts remain terminal. The dry run only reads; the fold checks its
accepted batch again. Reward margin and earning units are shared Position Engine helpers, also
read by Desk.

Draft rejection and commit marking update the admission lifecycle in the same D1 batch as the
draft decision. Withdrawal recovers its ownership from D1 even when the queue transport never
saved a KV copy. A mirror change after insertion releases only newly acquired ownership.
Resource-related direct laptop staging refuses rather than bypassing Worker admission; use
Desk or Counter to submit those inputs. Laptop commit marking maintains the same lifecycle.

The ledger editor posts typed inputs to `/all/maker/inputs/ledger-amend`, over the dedicated
Desk bridge. It derives identity, direction and row key from the RID. Correction uses
`checkCorrection` and the existing correctable fields; Fulfilment records cash or units;
Cancellation carries neither and refuses goods already moved or money pending a decision.
Sales and purchases use `rowRoom`, including positive cash corrections already on their way;
the fold's `payFault` remains the final stale-payment check. A named twin uses its own RID's
room, not another row sharing the order key. Every entry waits for review and fold.
Notes, settlement prose, order-code edits and cancelled/defaulted-row editing remain Desk-only.
Linked/Rewarded are explicitly refused on the shared cloud amendment builders; the drafter's
restriction is unchanged. Historical rows and readers are untouched.

The incumbent Desk's main trade/gift, loan/repayment, tier, redemption/automatic-offset,
Add ID, Amend ID and map-placement paths now use shared constructors, preserving their
existing notes and copy. Both legacy Add ID paths, the ledger update/editor and supported
Workbench amendment builders also use those constructors. Purchase Payment and Receipt
retain their incumbent semantics; Counter's ledger editor stays limited to Correction,
Fulfilment and Cancellation.

Counter Add/Amend ID and Network placement now select from official `placePicks` and the
hashed gazetteer. `tools/maker-geosync.mjs` generates `stmt/maker-geo.js` from the incumbent
master functions and data; `geosync` checks parity. Maps/Waze parsing happens on the device.
Only a short Maps link uses the exact owner/capability `geo/expand` bridge to the existing
one-redirect handler. Exact points and addresses remain encrypted; queued placement uses
the official locality point rounded to 0.01 degrees. Ambiguous or unlisted localities are
refused and directed to Desk. Amend ID preserves descendant place keys and `_base`, can file
a new encrypted address, and queues a placement when the code stays the same but its
official point changes.

**A collection point's place (26 Oct 2026, his answers).** Shop > Hours > New point reads a pasted Google Maps, Waze or Apple Maps
link on the device (`makerGeo.link`; `test/admin-place.mjs` holds every shape, the real Apple place link included). A short Google
link (`maps.app.goo.gl`, `goo.gl/maps`), Apple's short link (`maps.apple/p/...`) or an Apple link with only a place id is opened on
the Counter Worker, `POST /all/maker/geo/open {url}` (`stmt/place.js` `mapsOpen`): redirects followed manually, a hop at a time, only
Google's and Apple's hosts ever fetched, an Apple place page read for its `place:location` meta tags; his yes to Apple of 26 Oct 2026.
A Google page with no figures is asked of Google's embed page, one fetch more (30 Dec 2026).
Typing three letters or more in Place asks `POST /all/maker/geo/search {q}` (`placeSearch`), which sends only the words to Photon
(photon.komoot.io, OpenStreetMap; his choice of 26 Oct 2026), held to Malaysia and Singapore, and answers five places, each a name,
where it is and its point; a row tapped fills Place. Both routes are POST of the one field, behind `/all`'s two locks; nothing is kept.

**The search, made to hold (21 Dec 2026, his word: "make every input using this more durable and reliable").** Photon's public server
is a demo server with no promise to answer, and from the Counter Worker it turned 24 of 44 searches away in the week to 21 Dec 2026,
in runs of twenty to thirty seconds, each refusal back in under 200 ms (Workers observability, `k7m3p2`). `placeSearch` now tries a
busy answer (no answer, a 408, 429 or 5xx, words that are not JSON) three times, 300 ms then 900 ms apart (Photon's Retry-After waited
where it is 2 s or less), the round held to 6 s, which each try shares; a try cut for time is not tried again; a 403 is not tried
again but rests Photon too. A busy round rests Photon 12 s, or Retry-After up to a minute, each search meanwhile answered 503 with
how long is left (`after`); a rest another round set is never cut short. Where Photon fails or rests, Salt Admin's words go once to
Geoapify's autocomplete (his pick of 21 Dec 2026, "Yes, add Geoapify"; Malaysia and Singapore, 3 s), with the Worker's own secret
`GEOAPIFY_KEY` (a Worker secret on `k7m3p2`, never in the repo, trimmed; with none set, Geoapify is never asked), and its places come
back marked `from: "geoapify"`; Geoapify is never asked while Photon answers, even with nothing, and the key is never in an answer. A
refusal that will not pass (another 4xx) is answered 400 at once. Salt Admin's route alone holds the places found (never none) ten
minutes, 200 searches at most, in the isolate's own memory (never a store or a log). Every field of his place search sends to that
route, so what he types there, a customer's address in a delivery spot's Place it included, may go to Geoapify as it already goes to
Photon, and is held those ten minutes. A customer's own `POST /place/search` is never held and never sent to Geoapify. In Salt Admin
every place field (`placeAssist`: a point's place, Add ID, Amend ID, Place on the map, a delivery spot's Place it) holds the places it
found for its life (60 searches, never none); where the search was busy it says it will ask again, and does by itself 3, 8 and 16 s
on, never before the Worker's rest is over, while the words stand and the field is on the page, and Escape shuts that note and the
asking again with it; under Geoapify's places stand "Map data © OpenStreetMap contributors." and a link, Powered by Geoapify
(data-act `<field>.credit`), as its free plan and OpenStreetMap's licence ask; a refusal that will not pass is said at once and an ended sign-in is the page's to say. A pasted link
and Use my location work throughout. `test/admin-place.mjs` W7 to W10 and U10 to U18.

Add ID alone also accepts a blank locality, matching Desk and the laptop panel: the code
uses the deterministic `TBC` suffix (with the existing name-letter clash handling), and the
encrypted name says `(to be confirmed)`. No locality or approximate point is invented or
sent. An optional valid Maps/Waze point still goes only into the encrypted places envelope.
A supplied locality must still resolve officially; a supplied map link must still parse.
Amend ID and Network placement keep their existing locality requirements. Desk inputs remain.

Legacy KV mode has two non-atomic envelope writes. The pair
mode supplies all-writer CAS and a durable ID/place outbox. Its schema and code shipped in
the v991 preparatory release. Revision-1 bootstrap was read back under paused maintenance on
03 Oct 2026; #32's active production version and public revision discovery proved the pair-flag deployment.
Browser transport requests and encrypted conflict
intent now survive reload, with explicit retained-input recovery and vault unlock before
retry/review. No decrypted identity, address, passphrase or key is persisted. Non-vault
Maker receipts retain immutable server-built intent before admission and resume to a real
matching draft on the same request; changed content refuses and concurrent retries share
one admission/draft. Default-KV legacy vault interruptions still fail closed rather than
pretending two KV envelope writes are transactional.
The `0015_vault_pair.sql`/`src/vault-pair.js` kernel proves conditional names+places
CAS, whole-request receipts, transactional outbox insertion and fixed-id crash recovery
against SQLite. Opt-in Worker pair read/write and Counter owner pair read are now wired,
as are revision-aware seed/pull tools with shared three-way merge, explicit overlap review
and ciphertext transport receipts. Local bootstrap planning, rollback export and bounded
receipt pruning are available. Counter and Desk have explicit device overlap Apply/Cancel
and retained encrypted retries. Maker ID/place routes, Desk Workbench and legacy named ID
creation, rekey, Network placement and base edits now use the pair transaction. Nameless
buckets need no vault. The fixed-id outbox consumer resumes on request replay and cron,
requires a draft before completion, and refuses changed content. Scheduled recovery isolates
failed rows, logs safe IDs, rotates its bounded batch and continues incumbent cron stages.
Old unversioned named ID/rekey/place queue clients refuse with an upgrade state in pair mode, while default KV
behavior is unchanged. The Desk names/places unlock reads one revision; shared rekey moves
descendant exact points and preserves `_base`.

The maintained bootstrap and production readback are complete. Live owner-keyed acceptance
remains unverified, and Desk controls remain available. Never roll back to stale KV after
pair writes: export and reconcile the current pair under reviewed maintenance first. Laptop pull now
uses a recoverable roll-forward journal and exclusive lock across both files and their
baseline; seed/pull startup recovers before reading, and the ledger reader refuses an
unfinished transaction. Ordinary and retained seed completion journal both reconciled local
maps with the confirmed baseline: remote changes are imported and unsent partner edits stay
local until their own seed. Ciphertext retry records carry their original merge baseline;
older retained records lacking it explicitly refuse pending reviewed recovery.
This is not a filesystem multi-file atomic rename. External
editors cannot be forced to honor the lock; storage corruption and stale recovery guards
need explicit local repair. Removing browser storage loses that device's retry record,
not an already-committed server receipt/outbox. A retained immutable input that is no longer
valid against the book refuses explicitly. Counter's ledger
editor retains only typed Correction/Fulfilment/Cancellation; notes, settlement prose,
order-code and cancelled/defaulted editing stay on Desk, and Linked/Rewarded remain refused
by the cloud drafter. Protocol, compatibility and
privileged out-of-band writer requirements are in `docs/DESK.md`.
Desk Enter and Network must remain available. No board repricing is part of this work.
The next source-only coverage stage adds Maker's Chat and Notice through narrowly allowed
`/all/maker/threads`, `/all/maker/threads/<username>` and `/all/maker/bulletin` routes.
They use the existing authenticated Desk-to-Counter handlers and `siteWords`, not a
second message/bulletin writer. Replies and No reply needed retain immutable device
request IDs; the order book refuses changed content and retries never wake twice or
quiet a newer customer line. Typed replies remain in memory across reads/errors;
an attempted reply is saved before transport as ciphertext under the existing owner
master, with account/RID/original timestamp metadata only. Reload requires an explicit
open in the authenticated owner context, followed by retry; the ciphertext is bound to
its original account. Nothing saves the plaintext reply or key. Verified completion
or explicit cancellation alone clears its account/RID record, never another pending
record. Reopening an in-flight Chat keeps submits disabled. A lost confirmation says
the result may already be recorded, not that the reply is known unsent.
Polling runs only for an open, visible Chat.
Test-account conversations are explicitly labelled and excluded from incumbent counts.
With the existing OrderBook binding, all fixture-thread readers and customer/owner
writers share an isolated `fixture_thread` SQLite table.
Initialization is additive in the existing object's constructor; no D1 or Wrangler
class migration is needed. Restarts preserve state. Publication identity uses the
original account-wrap salt, publication time and ciphertext IV; newer publications
reset the fixture, delayed older writes refuse, and repeated reads never reset replies.
It has no real order/thread events or activity/chase marks. Receipts
are capped at 400 per fixture and retained until publication reset or account unmaking;
capacity refuses rather than forgetting replay identity. With no binding, a practice
account's move, change, claim and line are refused, as an owner's fixture write already
was, and its KV fixture is left as sealed (M1b, 07 Dec 2026).
Notice Set asks before notification and the server requires confirmation; Clear wakes
nobody. An ambiguous Notice result retains its original intended body and requires a
read before another explicit change, never an automatic transport replay. Readback
distinguishes matching content from another notice and keeps the prior notification
outcome explicitly unknown. This source stage has not been deployed or
accepted by the owner.

**Tell customers** (20 Dec 2026, his pick of 19 Dec 2026, "Door on, then Tell customers"). An announcement is one desk line
in each chosen customer's own chat, sent by Salt Admin's Customers > Messages > Tell customers: `POST /all/maker/threads/<username>`
with `{ann: true, message, rid}` and nothing else, one request a customer under one rid, through the Desk's relay to the book. The book
holds the limit, whatever sends it: a customer who turned announcements off (`annOff`), who had one that Kuala Lumpur day (`annToday`)
or two in seven days (`annWeek`) is refused with that code, which the relay and the Counter's desk route pass back, so the sheet
counts a skip apart from a failure. One he deletes still counts for its day and week (`annCut`, its moment, kept eight days), so a delete never
makes room for another. A run that leaves no failure ends: the same words sent again later are a new announcement under a new rid. A failure
keeps the Desk's own words under Details, and where the Desk refused the words for every customer the sheet asks for other words rather than
Send again. The line keeps its rid as `ann` and its view says `ann`, which draws Announcement in its meta on
both sides. A customer turns announcements off and on under This device on their page, `{annOff, rid}` on their own thread road
(`tann`), which moves no chat time and nudges no one. The sheet counts from `/all/maker/audience` (the Desk mirror's sales: each
customer code's last day, books and count, a bucket's sales under its owner's code) and the chats; nothing names a customer.

### Group orders, the pool (his plan of 05 Oct 2026)

He opens a group order for one product and size with a target in units; customers join at their own sealed list price for that
size; he closes it, and each joined order goes on to the acknowledgement as any other. Mechanism, in the order book only (with
no book bound it is refused, `POOL_NO_BOOK`, as the account's thread is):

- **Store.** `pool (u, oid, at, doc)` in the site's Durable Object, `u` empty, the oid a pool id `^p[0-9]{14}-[a-z0-9]{1,8}$`
  (`isPoolId`; `TABLE()` routes it). Events under the pool's id: `popen`, `pjoin`, `pclose` (`foldPool`). The doc is
  `{id, kind: "pool", at, product, q, target, closesOn?, state, closedAt?, closeLeft?, joins: [{u, oid, at}]}`. **The units in are
  never stored**: `poolUnits` reads them live off the joined orders, a cancelled or declined join leaving at once.
- **A join is one step.** `pjoin` runs `decidePoolJoin` (`poolTwice`, `poolClosed`, `poolNone`; the closing day is the card's
  promise alone, only his Close shuts a pool) and then, in one `transactionSync`, appends the placement (under the request id's own event, so a retry lands once) and
  the join. The order is `decidePlace` with the pool set: collect, one order, no sheet, at the customer's own sealed price, the list's
  digest checked as at Place (409 `pricesMoved` answers the sealed list). `decidePlace` without the pool refuses a body that names
  one, `decideReplace` refuses a pooled order (`amendClosed`), and `customerView` carries `pool` and nothing else new.
- **Customer routes** (`handleCustomer`, on a session): `GET /pools` (the open ones, and a closed one they joined in the last 14
  days; `poolView`: no joins, their own standing join as `joined`) and `POST /pools/<id>/join {q, total, unit, digest, rid,
  forFriend}`. An associate's Join asks Me / A friend first, as Place does; a friend's books to the `-R` bucket by the same
  `bookR2` road, since the order is an ordinary placement. A test account's pools are its fixture's (`examplePools`,
  `exampleJoin`, actor `pjoin` in `fixture-account`) and a real pool is never shown to one.
- **The page.** Home's `hPool`, between Needs you and Coming up: one row a pool, its mark and size, `hp.in`, `hp.closes`, and Join
  as the one action while it is open, they are not in, and their list sells the size; a row they are in opens their order; a
  closed one reads `hp.closed`. Join opens the order sheet's check on the pool's own product and size (`poolOpen`), a request id a
  review. **Opening a pool wakes no phone**: it is a card on Home. **Reaching the target closes nothing.**
- **Maker** (`stmt/maker.js`, the verified owner only): `GET|POST /all/maker/pools` (open: `product, q, target, closesOn`, any other
  field 400) and `POST /all/maker/pools/<id>/close` (an empty body). Close closes in the book first (`pclose`; each joiner who
  still stands is woken once, kind `pool-closed`, naming their own order, on a topic and tag of their own), then for each joined
  order at `placed` runs the Desk's own `/_internal/maker/orders/<id>/preview` and `/accept` with the preview's hash, in turn. A
  `differs` or any error is written on the pool as `closeLeft [{id, why}]` and the rest carry on; **Close again retries only
  those**, and clears them as they land. Closing under the target still accepts.
- **Banners at close, in order:** `pool-closed` ("Group order closed", "Your order is in. We confirm it next."), then the
  order's own `confirmed` from the Desk's accept.
- **Fixture** (`tools/testfix.mjs`): one pool open with the account joined, one closed whose order is acknowledged, each with
  invented others (`seedUnits`); sealed with the fixture (`pools`). The account is over the five-order limit in the fixture, so a
  join on it meets `openMax`.

**Remaining cutover inventory:** account claims preview/Received/Not found; slip viewing
and private-key unlock; order messages, reasons and omitted moves; tier proposal
Accept-all/Add-ID; remaining Network actions; safe notes, settlement prose, order-code
and cancelled/defaulted ledger editing. Unsupported amendments stay refused, not
simulated. Genuine owner authentication and keyed-vault acceptance remain release gates;
Desk input/decision controls are retained until replacements pass that acceptance.
Preparatory migration `0016_vault_write_gate.sql` adds a durable, default-open maintenance
gate across normal vault writers and named ID/place ingress. It drains accepted work before
pause; it is not a vault authority switch. A maintenance refusal retains the browser request.
Neither this release nor Access configuration alone proves owner acceptance or authorizes
removing an incumbent Desk control.

### Salt Admin's Customers on the system (25 and 26 Oct 2026)

His yes to Asks A to J (relayed by the moderator, 25 Oct 2026), canvas Salt Admin Customers. Owner only; the customer's page is untouched.

- **The parts** (Accounts, Messages, Links, Associates) are the slider, `salt-segment--tight` (salt-ds 1.16.0) so Associates fits at 390px.
- **Accounts**: an Insight leads (owed to him and how much is past its term, what he owes back, the sign-ins waiting); the filters are Needs you's text
  tab row with counts, No account in place of No account yet, an empty one dimmed; each account is Needs you's card (`needCard`) under To do, Pending and
  FYI, the largest sum first: the state and its age, the code and username, one way (Message, Send, Show, Open) and what is owed, a refund he owes in
  ember. A tap on the card opens the account. From 1080px each group is one plain table (`acctTable`), the cards hidden.
- **An account** leads with where it stands: the state, the code, the figure, a ledger of the standing (locked out, opened and how, marked sent,
  notifications) and their waiting line with Reply. Sign-in is its own card. **The Sent tick is gone** (Ask F): Mark as sent while it is not, a Marked sent
  line once it is; there is no unticking. From 1080px an open account fills the page in columns, two and three from 1440px, with its way back.
- **Their % and Make partner moved from Record > Pricing onto the account** (Ask A): a book a tab, the suggestion and why, a stepper in whole steps of 5
  from -30% to +30% (Ask G), their prices off `/all/maker/drift-preview`, Send at that % only once it differs, Use the suggestion, Set back to 0; Make
  partner asks once. Both send the same tier-set and partner inputs, for Approve. Record > Pricing keeps Printed sizes.
- **A partner on Salt Admin and the Counter** (his decision of 04 Dec 2026, `docs/DESK.md` "A partner pays his own schedule, never under COGS"): `tools/book.mjs` changes only the associates
  snapshot's row: `partner` joins `ASSOC_FIELDS` and each associate's row in `associateSnapshot`; `stmt/owner.js` marks "Partner" first in the sub-line of an associate's row in the associates table, and puts the chip "Partner" last on the account card's head line, after its
  state, age and username; its words read "their partner price" (a partner "pays their partner price") where a figure is under it (the two refusal regexes take both words, the Floor's and the
  partner's), the Accept card's Floor tile reads the preview's `held` (no ember when the quote meets his figure), and an order a partner's reward does not count, its total not over the Median stamped on
  it, wears the chip "Under the Median, not counted" (`order.under`). The Counter Worker's one-tap agree (`stmt/maker.js` `asPlaced`, `sheetFollow`) waits for him when the preview's `held.under` is
  true or the preview carries no `held`, never reading a flag's words.
  **The Counter carries nothing of it**: a customer never sees a level (D11), a partner's price reaches him only as a figure on the sealed list, and the reward stays "cross" or "given" with no figure.
  **A partner's order for a friend** (his decision of 05 Dec 2026): his sealed list carries, on each product, `friend: {sizes, grid}`, the middle price
  (`tools/pricelist.mjs`; the digest appends it as a fourth element only where present, so no other list's stamp moves), and the order sheet quotes and
  places those figures when he chooses a friend, his own otherwise, with no new word. Salt Admin reads "their friend price" in the refusals, the Floor tile
  and the ask, its Record reading sends `stream: 'R2'` on an R2 sale, and the Median chip's hint says a friend's order counts at or over the Median.
- **This customer and the associate reward on the account** (Ask B), read by the account's roster code: `GET /all/maker/customer-of/<code>` and
  `/all/maker/reward-of/<code>` (the Counter relays to the Desk's `/_internal/maker/customer-of|reward-of/<code>`, behind Access and the bridge key, GET
  only; `makerCustomerReadingOf`, `makerRewardReadingOf`). A code is one dash, so a bucket (-R) and a username are refused. Nothing prices from either. Since Vendors part 9 (07 Dec 2026) the customer reading also carries `notes`, the code's contacts rows of how note, newest first, which the account card's Notes group draws, on a customer and on a code that is none; the reward reading carries none.
- **The vendors' readings** (the Vendors plan, Part 2, 01 Dec 2026), by owner code: `GET /all/maker/vendors` (the list: each vendor, its open and recent lots, Compare, the
  totals) and `GET /all/maker/vendor-of/<code>` (one page), relayed to the Desk's `/_internal/maker/vendors` and `/_internal/maker/vendor-of/<code>`, behind Access and the
  bridge key, GET only, and never under `/all/test`. `vendorList` and `vendorReading` (`src/maker-inputs.js`, their shapes in the header above them) read the Book with the lots
  drafted and not yet approved carried as waiting (`withDraftLots`) and the contact log (`bookOf`, `withContacts`); a resale account's lot is its owner's, codes and figures
  only, no name or place, and each answer carries the Book's revision. Salt Admin draws them from Part 5. Shapes, in short (the header comment above `vendorList` is the whole of them): the list is `{version, today, vendors, lots, compare, totals}`, a vendor `{code, books, state, toPay, onWay, onOrder, owedBack, open, done, ended, late, waiting, lastBought, quiet, alsoCustomer}` and a lot `{rid, draft, code, book, qty, total, cash, recv, oweRM, oweUnits, expectedOn, receivedOn, rate, lead, short, onTime, closedOn, stage, word, waiting}`; a page is `{vendor: true, code, books, state, figure, stands, orders, prices, spend, deliveries, notes, loans, lots}`; a code that is no vendor answers `{vendor: false}`, and a code off the roster or a bucket is refused (400).
- **Log a purchase** (the Vendors plan, Part 6, 05 Dec 2026): the purchase half of Record's Sale or purchase form is a sheet, drawn by one function (`purchaseSheet`, `stmt/owner.js`),
  opened from a vendor's row pill, the vendor page's Orders group and its foot with the vendor filled in and fixed (and, since Part 8, from a sent New vendor), as Record's pill once did for the vendor typed under Who. Its fields are Record's in the canvas's order (Book, Units, Price, Freight, Paid now, Goods received now, Handover, Ordered on), each keeping the act it had, and Expected
  (`record.trade.expected`), drawn only while goods received now is less than the units (the drafter's own tolerance, 0.005 of a unit, decides when a lot is wholly received); an added book carries its own (`record.trade.extra-expected`). Send posts `/all/maker/inputs/purchase` with the
  body Record's form sent, key for key, plus `expectedOn` after `freight` (left out when empty or hidden), and keeps it on the phone under `saltMakerPending:/all/maker/inputs/purchase` until the Desk
  confirms it, as before, so an entry the old form kept sends from the sheet; a kept purchase's card, Resend and Discard, is drawn in the sheet (`makerRecovery` with a path filter; Update and send is not drawn there, since it reads a sealed name or place, which a purchase never holds) and
  Record's Entry draws and counts none, while the banner and the Soon card on Needs you open the sheet (the banner opens Needs you when a purchase and another kind are both kept, where each has its own card).
  A send the Desk refuses as half sent, because an older entry is kept, leaves no body of that tap behind in the button, so the next Send, once the older entry is discarded, sends what the sheet then holds. An expected day before the day ordered is refused on the sheet, since the drafter would skip the lot.
  Its reading is the trade reading's, the lot a unit against the book's cost now, a read that never holds Send. Nothing paid and nothing received books a purchase order, paid only books it on the way,
  goods received books it landed (the drafter's rule, unchanged). **Settled in Part 8** (06 Dec 2026): a vendor whose Add ID waits under Approve is not on the Vendors list, which reads the Book's roster, so New vendor's sent state offers Log a purchase for its code (`vend.log-new`);
  the catalogue's parties already hold a pending Add ID, so the sheet itself needed no change. **Blank is 0** (his word of 31 Dec 2026): Freight, Paid now and Goods received now left blank are sent as 0, an added book's too,
  and the Desk reads a purchase's blank ones so (`makerTradeEntry`), an entry an older page kept included; Freight cleared on a purchase's Change sheet is 0 too. Units and Price are asked for by name, since a price left out
  by mistake would book a free lot; a free lot is a typed 0. A purchase the Desk refuses for a figure (400) recorded nothing and is not kept half sent. Checks: `test/log-purchase.mjs`, `test/maker-inputs.mjs`.
- **Orders, both sides** (the Vendors plan, Part 7, 06 Dec 2026): Orders draws the lots of the vendors' list reading beside the sales, stored apart, and a purchase's card is the sale's own
  (`orderCard` given a lot by `lotOrder`), whose controls post only `/all/maker/inputs/ledger-amend` with the lot's rid or `/all/maker/inputs/edit` (the `lot.*` acts below). Review round 1
  (06 Dec 2026): To do files its purchases ahead of its sales, as the canvas OrdersPhone draws them; Done's line says the money its sales brought in as settled and its purchases apart, never adding
  the two; a lot with a move waiting under Approve (a pending row amending its rid, which the review read holds, since the inputs route drafts it before it answers) says Waits under Approve on its
  row and its card, offers no pill and no move, is not counted his to pay and draws no Needs you card, and (review round 2) its Change sheet holds Paid now and Goods received, drawing and
  sending neither until that move is decided, its terms still open, since nothing before Approve refuses a second Receipt on the same rid; a read of the purchases that fails is said after Orders' lead and on Needs you's banner, with
  its Retry, and forgotten by the next read that gets through; a log whose read failed is read again on Orders' tick. **Deviations from the canvas, recorded for him**: PurchasePhone and
  OrdersWide1180 draw the lot's own moves in its Order log (New purchase, Payment made), as a sale's log is its History, but the one read of a row's moves (`/all/maker/undo`, `makerUndo`) refuses
  a purchase's rid and the list reading carries none, so the log holds the delivery marks and the notes alone until a read serves a lot's moves; and the card's band says Ordered and the day where
  the canvas says Paid, since the reading carries no day paid. **Settled in Part 8** (06 Dec 2026, a decision of that part, the plan leaving it open): Correct a row's lowered cash paid (a Correction naming the cash it was read with, his answer of 25 Nov 2026) and its change of a lot's
  date, book, vendor or day received are Change a row's, one copy of the form, opened from the Change sheet's **Other fields** row (`lot.other`) on the lot's row; no new road for money. Checks: `test/orders-both.mjs`.
- **The contact log and the expected day, on the routes** (the Vendors plan, Parts 3 and 4, 01 and 05 Dec 2026). Two kinds of the existing `edit` entry go to `POST /all/maker/inputs/edit`, behind the same locks: `{kind: "partyNote", party, note, next?, at}` (a note on a roster code) and `{kind: "lotMark", party, lot, onTime?, quality?, short?, note?, at}` (a delivery mark on a purchase lot, by the lot's `rid` named as `lot` and the vendor's owner code as `party`). Each waits under Approve, where the Desk's own line names the party or the lot and never the note's words, while the card shows the words as sent (the mark's lot and what it says, the note's follow-up day and words), which are read against the vault again there (`draftWords`); each is filed by the fold as one row of the contact log (`contacts`, keyed by its `at`, never by a `rid`); one check, `contactFault`, runs in the Worker, the drafter and the fold, and its refusals are in `docs/DESK.md`, "The Vendors plan on the Desk". `POST /all/maker/inputs/purchase` accepts `expectedOn` (the day the goods are expected, a real date, optional; each added book carries its own) and `/all/maker/inputs/ledger-amend`'s Correction may set or clear it on a lot still to arrive; a sale carries none. Salt Admin sends a note through `sendEdit` after the name check on the device, on sending and again on Approve. A purchase's Goods received sheet may send a mark with its Receipt (`lot.goods-send`).
- **The party page, the Vendors place and the account card's mirror** (the Vendors plan, Parts 5a, 5b and 9, 05 to 07 Dec 2026; checks `test/party-lift.mjs`, `test/vendors-place.mjs`, `test/customers-mirror.mjs`). A party is a roster code seen from one side, and its page is drawn by one function, `partyPage(side, a)` in `stmt/owner.js`, the side being data in the `SIDES` table (`SIDES.customer`, `SIDES.vendor`: the words, tests, cases and groups it owns), never a copy: the list by `partyList`, a row by `partyRow`, a tap on a row by `partyOpen` (the page beside the list from 960px, in the list's place below it with its way back), a filter by `partyFilter`, a rate tile by `rateTile`. The head and the big figure come first (`partyFig`, the first case whose test holds), then each slot of the side's order, then the end group and the one pill at the foot. The shared slots are `PARTY_SLOT.stand` (Where it stands), `loans`, `orders`, `notes` and `also`; a side's own are in its `slots`. **A vendor's page** runs Where it stands, Orders, Prices, Deliveries, Notes, Loans, Also a customer, the end group, the foot; **the account card** runs Where it stands, their line waiting, Orders, Sign-in, what prices them (Their %, This customer, Partner), Notes, Loans and reward, Give and set, Sign-ins, Also a vendor, the end group, the foot (the canvas AccountPhone and AccountWide1180). **Vendors**, the rail's fourth place (Ambient's tag, in Record's old slot), has two parts, Vendors (the list from `GET /all/maker/vendors`) and Compare, with New vendor at the head of its list (the Add ID form with its Role Vendor) and New customer at the head of Customers'. A vendor is a code: its name is the vault's, shown on this device with Show names.
  **Orders, Notes and Also a are the three groups both pages draw**, one function each, the side saying what is in them. *Orders* holds the row (`ordersWord`: "2 open, 17 done"), which opens Orders found by the code (`ordersFor`: the find field set to the code and the side to the row's own, Sales from the card and Purchases from a vendor's page, in the first part holding one of its orders of that side; taken once the place is in view, since a draw while another place's part shows lets a filter go), and the way to start an order: Log a purchase on a vendor's page, **Order for them** on the card (`acct.order-for`, moved here from Sign-in in Part 9 with its act kept, off with its reason, No account yet, for an ID with no account; a practice account has no code to count against, so its group holds that action alone). The card's row counts the code's sales as Orders files them (`acctOrderCount`: the rail's rule of 3 Nov 2026, counted with no cut where Orders lists fifty of a closed stage; a practice order, another party's order and a purchase are never counted, and the code is compared whole: its resale account (-R) counts with its owner, and a code that merely begins with it never does) and says Not read yet until the orders are read; it is drawn again in place when they are (`acctLive`). *Notes* is Ambient's journal of the code's contacts rows, newest first (`journalRows`), and Add a note (`vend.note`, `acct.note`), which opens one sheet (`noteSheet`) and sends one `partyNote` edit through the one sender, refused on this device when the words hold a name or place from the vault, the answer standing on the page it was sent from only; a vendor's page draws the notes and delivery marks of its reading, the card the notes of This customer's reading (one read of `customer-of` serves both, and a read that failed is said where the journal stands; a resale account's card draws no Notes, since the Desk refuses to read or file a note under one and its words stand under its owner's code). *Also a* is one row under Both sides that opens the other page, one code and two pages: Also a customer on a vendor's page (`vend.also`) opens the account card, and Also a vendor on the card (`acct.also`) opens the vendor's page, drawn only for a code the vendors' list holds and put in, taken away or given its new figure in place when that list is read. **A canvas row left undrawn, for him to decide** (found in Part 9's review, 07 Dec 2026): AccountPhone, AccountWide1180, VendorsWide1180 and VendorsWide1440 draw an action, Offset what each owes, under Both sides. Neither page draws it: the plan's text and the Part 9 brief do not name it, and netting what each side owes the other would move money, so it needs its own form and the money road, which no part has asked for.
- **Messages**: a thread is a settings row (5 Nov 2026), Waiting under To do and Answered under FYI, Reply only on one waiting, the list a 640px column until a thread opens beside it; the open thread is the system's Thread and Bubble.
- **Links**: a link is Needs you's card under Waiting on you, Standing link, Made by associates and Older links, Opens in the figure's place; its address,
  QR and moves open under it.
- **Associates**: a book is its typed tag and how many; cards on a phone, one plain table from 860px; the reward the system's Meter; the code opens the account.
- **2 Nov 2026, Customers on his canvas (his words "beautiful and thoughtfully designed and consistent" and "accept all asks as recommended"; display and markup
  only, no route, body, price, booking or stored shape changed).** The parts are one Segment of four. **An account is a settings row below 1080px and a row of ONE
  plain table from 1080px**, drawn one at a time (`ordWide`), with the helpers Orders uses (`moveGhost`, `asMove`, `rowTail`, `rowsTable`, `tableGroup`): the code,
  or the practice account's name, over the state word and its age (copper when it waits on him, ember when late), what they owe, or what he owes back in ember, and
  its one way as a lit ghost, keeping its act and request (Message `acct.message`, Send `need.signin-link`, Show `acct.show-link`, Open `acct.open-card`). The row's
  text and the table's code are the one link that opens the account (`acct.open`); the table's own acts of the earlier drawing (`acct.open-row`, `acct.message-row`,
  `acct.open-row-way`) are gone, and its Send and Show now do what the card's did (the table's Send used to open the account). A group is a head over one list (To do,
  Pending, FYI), a move's answer or the guest list stands under its row. With nothing open the table takes the page's width (the column of 440px and its invitation
  are for an open account only). **The way back from an open record is one Orb** (`backOrb`, a chevron named for where it goes): All accounts (`acct.back`) and
  the Close of the forms' sheet (`record.form-back`, since Part 8; it was All forms); the open order has none of its own (canvas V35). The Accounts tab, tapped while an account is open, returns to the list. The
  line over the list is one sentence, money first. Associates' and Their %'s tables are the rows table with their word columns left.

### Salt Admin A to C (20 and 21 Oct 2026)

Salt Admin catches up with Counter Batches A to C, his side of each (canvas Salt Admin Batches A to C; his answers of 20 Oct 2026).

- **The order card is the Counter's band**: a status chip by stage (copper To agree, brass To deliver or To hand over, verdigris done) and the
  reference; the mark, the units and the code; the goods total; the way (a delivery's place, ASAP or its window and charge, or Collect at the
  point, which is itself the link to the point's pin); the placed time; on a placed order the waited meter, counted in Counter hours only
  ("Waited in hours", `openMinutes`), against the usual confirm time. No page title, no Details fold, no back link (the rail or the app bar is
  the way back). An order of a sheet says "Sheet 1 of 2", which opens the list of the sheet's orders, each by its size and its book ("3 units Salt"), the open one ticked; a tap opens that
  order in whichever part it stands. The lists hold no sheet: its orders stand each under its own stage (his word of 31 Dec 2026).
- **BACK IS THE WAY BACK AT THE TOP LEFT** (his word of 31 Dec 2026; `upList`, `recSync` and `recPop` in `stmt/owner.js`; `test/admin-back.mjs`). An order, a payment, an account, a chat or a
  vendor that takes the list's place, and a customer's page opened over it, each have one entry in the history at the same address (`{rec:n}`), so the phone's Back closes the top one; one closed
  by its own control hands its entry back, and an entry whose record has gone is stepped off as it is met. **A place's own tab, tapped again, goes up one page at a time**: what is open closes,
  then the place's first part shows, and a tap more reads it again. **See the order, after Order for them, opens his own card of it** (`seeOrder`), never the customer's page.
- **Steps with Paid**, the fifth step on Admin and the Counter alike, fourth in order: Placed, Agreed, Ready, Paid, Delivered or Collected; a
  part payment shows "40/70" as its moment, and Paid may light before the goods are out.
- **The Bill**: Goods (with what they cost, `POST /all/maker/trade-reading`, read once an order), Delivery cost (with the distance measured in
  his browser after the one unlock, `engine/geo.mjs` `haversineKm` through `stmt/geo.js`), Total, each payment, then Owed or Settled.
- **Delivery address**: their saved spot opened on Admin after the one unlock, nothing kept; filing it as their place stays on the Desk.
- **The sheet group** on Orders: a sheet's orders at one stage in one card, its delivery on the first; one Needs card for a sheet's placed orders.
- **Order again's tag** on an order placed again (`againOf`).
- **The bar's hours chip** (`bar.hours`): the shop's status, a tap to Shop > Hours.
- **The bar says what waits** (21 Oct 2026): Needs you, Orders and Customers with the rail's figures, and Approve with the rows to approve, each a tap to its place. **Since 22 Oct 2026 it says no where-you-are on Salt Admin** (his comment, "not required"; the rail and the App bar name the place), it is 12px all round, under 820px its chips sit two by two (salt-ds 1.13.0), and the shop's hours are a glowing status chip at its top right, a 44px button to Shop hours: verdigris Open, ember Closed, brass Paused (his override for now), each to its next change, its dot still under reduced motion. The quiet line keeps Live and the clock.
- **The Counter's header is the bar again** (21 Oct 2026, his word, reversing Batch A's no bar): the customer's place, then only what waits on them, To pay now with its figure, the orders that need them (the rail's count) and their messages while ours is unread, each a chip to where it is (`cBar` in `stmt/page.js`); never on his view of an account.
- **Needs you on the Salt Commodities system** (22 Oct 2026, his canvas Needs you, built as one version): **the lead is one Insight**, the money waiting on his tap (payments to confirm, orders to agree, off the cards), then the books that need stock off STOCK's lights; **the glance** is three one-line KPI tiles (`salt-kpi--line`): Ready, To approve and **Receivables** (was Owed to you, with the meter of what the agreed orders have paid of what they come to); **the kinds** are a text tab row on the Nav bar, the count beside the word, an empty kind dimmed, Jump to gone; **the groups** are **To do** (his to act), **Pending** (the customer's: money owed past its term, an offer waiting on their yes, whose Withdraw asks once on the card) and **FYI**, always open, no count, money first (the largest sum) and then the oldest; **a card** is one shape and one height (76px, 80px from 860px): the kind and age (ember when late), the code with a book's typed Product tag, one filled pill of one size, the figure last; its why, its clock and its second choice stand in **the open card**, which from 860px opens beside the list on a tap, level with the first card, over the order's own card (its terms in view, the Agree inputs two by two: Goods and Delivery, Choose until he chooses, then one When) or the account's; **Stock by book** stands under the cards, meter rows on a phone and a plain table (`salt-table--plain`) wide. Nothing wraps; an ellipsis at most. The paragraphs below are the record of what came before.
- **Needs you opens on the glance** (P7): Ready, the orders ready with goods to hand over, and Owed to you, what the agreed orders still owe,
  goods and delivery less what is paid; each tile opens Orders. Read off the orders the page holds; a practice order counts only on the test
  surface. **The kinds are one sliding row** (canvas V56), each with its count, practice apart, beside a fixed **Jump to** opening a menu of
  every kind with its count; a kind with nothing waiting is no pill and a line in mist that cannot be chosen; Escape or a tap outside closes it.
- **Under the glance, a card a section** (1 Jan 2027, his note that sections were drawn without due care). Ambient's dashboard grid (`amb-dash`)
  answers the room it stands in: one column on a phone, two from 720px, Stock by book and Turned away half each from 960px and the rest the full
  width. The cards in order: Stock by book (the book rows, then Count the shelf, Set a restock day and Units out, no sale), Turned away, the week,
  Forecast, Next 30 days. A figure is a tile or a table, never a run-on line; a chart is bars with its figures one tap under it; a form (the
  weekly target, his cash figures) stands in a sheet its card's head opens, never in the page a read redraws. On an upright tablet the queue and
  these stand in halves. `stmt/owner.js` `drawStockBooks`; its redraw signature holds every reading a card draws.
- **Stock cover and Next lot** (canvas V62, his word of 20 Oct 2026) follow Ready and Owed to you, four across from 1080px and two by two below,
  for the book with the least cover, one with nothing free first, its mark by the title. Stock cover: the shelf, then what is free (the shelf less
  what is owed out) and the days of cover, "0 d" with nothing free, "over 4 wk" with no cover figure. Next lot: the restock day he set (on Salt Admin since
  20 Dec 2026; Counter KV `expected`, today or later in Kuala Lumpur), then the units bought and not yet in, or "Nothing on the way yet". Not links. The
  figures are measured in the master's window at each version as the state key `STOCK` (`tools/book.mjs stockSnapshot`, seeded to the mirror
  and left out of the seed hash, `tools/d1.mjs SEED_UNDATED`), served by the Desk's keyed `GET /_internal/maker/stock` and relayed by
  `GET /all/maker/stock` (`stockWithDates`); nothing on either Worker measures. The day measured is the tile's title. Read once a page open; a
  failed read draws a dash; `/all/test` answers a fixed example. Never the word the plan bans.
- **Help on Shop > Hours** (P8): the customer's four answers, folded and read only, the same `help.*` keys.
- **The delivery charge is the slider** (P9): the same four radios (`makerFee-<id>`, values 0, 10, 15 and other, acts `order.fee-*`) drawn as
  the system's segment, the thumb hidden until one is chosen.
- **From 1080px the + is the rail's New entry** (P10, `rail.add`); the orb is the phone's alone.
- **From 1080px an open order fills the page** (canvas V39, his answer (a)): it takes the list's place, as on a phone, and the rail's Orders
  closes it; two columns at 1180 (the decision beside the record and the insight), three at 1440 (decision, record, insight, at 1.15, 1 and 0.9),
  the card's parts moved, never drawn again (`ordLayout`). From 860 to 1080px the list still stands beside the card. This reverses his split
  of 11 Oct 2026 at that width.
- **Not built in this release**: the associate reward card under an associate's order (V37, V52; its own build) and the This customer card (V38); both have since landed, the second with the loyalty unit (21 Oct 2026).

### Every Salt Admin control has a stable name: `data-act` (11 Oct 2026)

Salt Admin is redesigned in phases, and the third rewrites its words. So that no test and no code finds a control by its
label, its class or its place on the page, every control on the owner page carries `data-act="<place>.<thing>"`: lower case,
hyphens inside a part, named by **what the control does and never by what it says**. A label, a class, an id or the layout may
change; its act does not. A button, an input that is not hidden, a select, a textarea, a `summary`, a link and anything with
`role="button"` or `role="tab"` is a control.

- **Where.** The owner's shell (`landingPage`'s owner markup in `stmt/page.js`: the rail and bar, the parts strips, the filters, the
  way back, the ended screen) and everything `stmt/owner.js` draws. Not the customer's own shell (the door, its places, its
  sheets) that View as them reuses: it is the customer's page, and its controls stay as they are. `#lock`, the one control of
  his in that view, is named (`view.back`).
- **A card, and a list.** A control drawn once for each card shares its act with the same control on every other card and is told
  apart by its card. The card carries its key: `data-maker-card` (an order's id, a Desk row's `draft:<id>`; since the five places an order's card is drawn in `#makerReview` with its status line `#makerReviewStatus`, and a Desk row's and a refused entry's in `#makerDrafts` with `#makerDraftStatus`, so a map of the cards reads both roots), `data-u`,
  `data-need`, `data-link`, `data-acct`, or `data-key` (an account claim, `<username>:<claim id>`; a server-held entry; a
  group order; a retained input, by its route; an extra book, `extra<n>`; an offset, by its row; the open thread, by its
  username). A control drawn once for each item of a list (a quick reply, a weekday, a device, a house size, a claim waiting on an
  order) carries the item's own `data-key`. No two controls in one card share an act unless they are the same control drawn
  twice (the rail and the bar draw each place; one of them shows).
- **How it is written.** `actOn(node, act, key)` in `owner.js` sets it. The helpers that make controls (`ghost`,
  `makerButton`, `makerClaimButton`, `makerField`, `addSelect`, and the group order's `field`) take their label as
  `[words, act, key]`, so the words and the act sit side by side and a change of words moves nothing else. A control made by hand
  calls `actOn`; the owner's static markup in `page.js` carries the attribute itself.
- **The retained-input Cancel.** `makerButton` draws a hidden Cancel retained input beside every button, used by the forms of the forms' sheet
  (Record's forms until Part 8). Its act is its button's act and `.cancel-retained` (`record.loan.send.cancel-retained`). They are not tabulated below.
- **A test finds a control by** `byAct(root, act, key)` in `test/maker-act.mjs`: the control with that act, and with a key,
  inside the card or list item that carries it. Tests written before this still find controls by their words; the redesign's third
  phase moves them to acts.
- **The guard.** The suite's section "Salt Admin: every control carries a stable data-act" draws the owner page with the richest
  fixture the maker harness has (orders at every stage, an account claim with a slip, links waiting, an account card open, the hand-over sheet,
  every form of the forms' sheet, a chat, a group order, the notice, the hours, a turn of sending links) and fails on a control with no act, on
  two with one act in one card, and on this table naming an act the page does not draw or leaving out one it does (a window's hour is
  the one pattern: `order.window-<hh>`). A new control gets its act and its row here in the same change.

| Act | Where | What it does |
|---|---|---|
| `acct.back` | Accounts, an open card (an Orb named All accounts, on a phone and from 1080px) | Takes the card back to the list, as a tap on the Accounts tab does. |
| `assoc.open-row` | Associates table, the code (key: the code) | Opens that associate's account under Accounts. |
| `assoc.fold` | Associates table, a book's group row where no row has a reward (key: the book; 01 Dec 2026) | Folds or opens that book's rows. The book starts folded and, once opened, stays open across a redraw. Reads and sends nothing. |
| `acct.device-signout` | Account card, Phones and computers (key: the device id) | Signs that one device out. |
| `acct.filter.menu` | Show, the pull-down beside the find field at the head of the accounts (22 Nov 2026, the place head) | Opens or shuts the menu of filters. Reads and sends nothing. |
| `acct.filter-all` | Accounts, the Show menu beside the find field (the filter bar until 22 Nov 2026) | Shows every account. |
| `acct.filter-locked` | Accounts, the Show menu beside the find field (the filter bar until 22 Nov 2026) | Shows accounts with an address refused. |
| `acct.filter-none` | Accounts, the Show menu beside the find field (the filter bar until 22 Nov 2026) | Shows IDs with no account yet. |
| `acct.filter-owes` | Accounts, the Show menu beside the find field (the filter bar until 22 Nov 2026) | Shows accounts that owe or are owed goods. |
| `acct.filter-unopened` | Accounts, the Show menu beside the find field (the filter bar until 22 Nov 2026) | Shows accounts never opened. |
| `acct.filter-unsent` | Accounts, the Show menu beside the find field (the filter bar until 22 Nov 2026) | Shows accounts not yet sent a sign-in. |
| `acct.find` | Accounts | Finds an account by a code or a username. |
| `acct.message` | Accounts row for money owed (key: the username) | Opens their thread under Messages. |
| `acct.open` | Accounts, the row's text or the table's code, one each (key: a: and the username) | Opens that account's card. |
| `acct.open-card` | Accounts row with nothing to do but look (key: the username) | Opens that account's card, as a tap on the row does. |
| `acct.partner` | Account card, Partner (key: the code) | Makes them a partner on a second tap within four seconds: a name-free partner entry for review; a partner pays their partner price, their own schedule and never under COGS (since 04 Dec 2026, his decision). |
| `acct.pct.book` | Account card, Their % (key: the book) | Shows that book's %. |
| `acct.pct.clear` | Account card, Their % (key: the code) | Sends their % back to 0, the Median Price, for review. |
| `acct.pct.send` | Account card, Their % (key: the code) | Sends their % at the slider's figure for review; off while it is what is set. |
| `acct.pct.suggest` | Account card, Their % | Sets the slider to the engine's suggested %; it sends nothing. |
| `acct.pct.value` | Account card, Their % | The slider (Ambient 0.7.29, his word of 18 Nov 2026), the book's range in steps of 5, its figure said beside its label; their prices show once it rests; it sends nothing. |
| `acct.repay` | Account card, Loans (key: the loan rid) | Opens the Repayment form, in the forms' sheet, with that loan chosen. |
| `acct.loan` | Account card, Loans, Lend or borrow (key: the code), 06 Dec 2026 (Vendors part 8) | Opens the Loan form with this code in it. Drawn only for an associate or a partner (21 Dec 2026, his word: loans are for those alone). |
| `acct.loan-clear` | Account card, Loans, a cash loan's row, Clear x by their sales (key: the loan rid), 21 Dec 2026 | Opens the Repayment form with that loan chosen, Paid with on Their sales and the amount their sales have earned and not yet cleared; it sends nothing. |
| `acct.give` | Account card, Give and set (key: the code), 27 Dec 2026 | Opens and shuts the fold that holds Gift, Rewards, Offsets and Make an associate, and leaves it so on the next card. Reads and sends nothing. |
| `acct.gift` | Account card, Give and set, Gift (key: the code), 06 Dec 2026 (Vendors part 8) | Opens the Gift form with this code in it. |
| `acct.rewards` | Account card, Give and set, Rewards (key: the code), 06 Dec 2026 (Vendors part 8) | Opens the Rewards form, which lists who holds a reward and gives it or takes it off what they owe. |
| `acct.offsets` | Account card, Give and set, Offsets (key: the code), 06 Dec 2026 (Vendors part 8) | Opens the Offsets form, the units that can come off an order they already have. |
| `acct.associate` | Account card, Give and set, Make an associate (key: the code), 06 Dec 2026 (Vendors part 8) | Opens the Make an associate form with this customer chosen. |
| `acct.rename` | Account card, the end group (key: the code), 06 Dec 2026 (Vendors part 8) | Opens the Change a name or place form with this code chosen. |
| `acct.place` | Account card, the end group (key: the code), 06 Dec 2026 (Vendors part 8) | Opens the Place on the map form with this code chosen. |
| `acct.order-for` | Account card, Orders, the action row (key: the code, none for a practice account), 07 Dec 2026 (Vendors part 9: moved from Sign-in, its act kept) | Order for them: opens their own page by the master with ordering live, so New order, Review and Place are theirs, at their sealed prices. Disabled, saying No account yet, while the ID has no account. |
| `acct.sale` | Account card, Orders, the first action row (key: the code, none for a practice account), 31 Dec 2026 | New sale: opens the New sale sheet with this customer chosen. Disabled, saying No account yet, while the ID has no account. |
| `sale.new` | The head of Needs you, Orders and Customers, 31 Dec 2026 | Opens the New sale sheet. Sends nothing. |
| `sale.find` | New sale, Who | Finds a customer by code or username. |
| `sale.who` | New sale, Latest or Found (key: the username) | Chooses the customer, opens their price list and reads their last sale. |
| `sale.change` | New sale, beside the code | Lets the customer go and starts the sheet again. |
| `sale.reread` | New sale, when their prices could not be read | Reads them again. |
| `sale.friend` | New sale, Who is it for, an associate alone (key: `them` or `friend`) | Their own order, or one for their customer at the friend's figures. |
| `sale.same` | New sale, Same as last time | Picks their last sale's books and sizes at today's prices. |
| `sale.size` | New sale, a size of a book (key: the book and the size) | Picks that size; a second tap lets it go. |
| `sale.other` | New sale, Other, after a book's sizes (key: the book) | Opens a field for a size not among them. |
| `sale.other-units` | New sale, How many units (key: the book) | A size typed, priced off the same list; one the list does not price is refused. |
| `sale.others` | New sale, Show the others | Shows the books they did not buy last time. |
| `sale.way` | New sale, How they get it (key: `collect` or `deliver`) | Collected or delivered. |
| `sale.fee` | New sale, Delivery charge (key: the figure or `other`) | The charge of the whole delivery. |
| `sale.fee-other` | New sale, Another charge | A charge typed. |
| `sale.area` | New sale, Area | Where it goes, as last time until it is typed over. |
| `sale.gave` | New sale, Handed over (key: `paid`, `owes` or `later`) | Handed over and paid, handed over and owed, or agreed and still to go out. |
| `sale.day` | New sale, Day of the sale | The day it was handed over, today at first. |
| `sale.hour-day` | New sale, Day of the delivery, when it is not handed over yet | The day it goes out, or as soon as they have paid. |
| `sale.hour` | New sale, Hour, beside it | The hour it goes out, full hours marked. |
| `sale.book` | New sale, the foot | Books it: it leaves ten seconds on, or at once by Next sale, Close or leaving the page. |
| `sale.undo` | New sale, after Book it | Takes it back before it leaves; the sheet stands as it was. |
| `sale.next` | New sale, after Book it | Sends the one waiting and starts the next. |
| `sale.retry` | New sale, a sale that did not book (key: the sale) | Sends what did not land again, under the same request ids. |
| `sale.clear` | New sale, a sale that did not book (key: the sale) | Takes it off the list. |
| `acct.orders` | Account card, Orders, Their orders (key: the code), 07 Dec 2026 (Vendors part 9) | Opens Orders with the code in the find field and its side set to Sales (a side chosen on Orders is not kept), in the first part that holds one of its sales, as a vendor's `vend.orders` does with Purchases. The row says "1 open, 12 done" (open is To do and Open together), counted off the orders Orders reads with no cut, where Orders lists fifty a closed stage, the code compared whole (its resale account counted with it, a code that begins it never). |
| `acct.note` | Account card, Notes, Add a note (key: the code), 07 Dec 2026 (Vendors part 9) | Opens the sheet that writes a note on the account's code, the vendor page's own sheet (its controls are the `vend.note-*` acts below). |
| `acct.also` | Account card, Both sides, Also a vendor (key: the code), 07 Dec 2026 (Vendors part 9) | Opens that vendor's page under Vendors. Drawn only for a code the vendors' list holds (it was bought from, or added with the Vendor role); its figure is said again in place when that list is read and the lot has moved on. |
| `acct.password` | Account card | Asks on the Sheet (2 Nov 2026), then opens their sealed password straight to the clipboard, never into the page. |
| `acct.reply` | Account card, their waiting line (key: the username) | Opens their thread under Messages. |
| `acct.sent` | Account card | Mark as sent: marks the account sent, while it is not. |
| `acct.show-code` | Account card | Opens the sheet that shows a code for them in person. |
| `acct.signin-link` | Account card (key: data-acct, the username) | First tap makes their one-time sign-in link, the next shares it. |
| `acct.signout-all` | Account card | Asks on the Sheet, then signs them out everywhere (the second tap within four seconds until 2 Nov 2026). |
| `acct.view-as` | Account card | Opens their own page, read only. |
| `ask.close` | The Sheet every other yes or no asks on: a Desk row's Approve or Reject, a held entry's Withdraw, a group order's Close, the notice, a twin, a retained input's Cancel, a chat retry's Cancel and a vault conflict (key: what is asked, as `draft:<id>:approve`, `queue:<id>`, `pool:<id>`, `notice:set`, `twin:<what>`, `retained:<route>`, `chat:<username>:retry`, `vault:conflict`) | Closes it and sends nothing. |
| `ask.go` | Same sheet | Does what it asked, once: sends the request the confirm let through. |
| `ask.keep` | Same sheet | Keeps things as they were and sends nothing. |
| `chat.cancel-retry` | Open chat, Delete in the menu of an unsent reply (his line Not sent; 21 Dec 2026, chat step 5) | Asks on the Sheet, then deletes only the unsent copy kept on this device; a reply already sent stays sent, and any words opened go back in the box. |
| `chat.close` | Open chat, the back circle first in its head (21 Dec 2026, chat step 5) | Closes the chat, back to the list. |
| `chat.find` | Customers > Messages, the search over the list (18 Dec 2026) | Narrows the list to the customers whose code, order reference or words hold what is typed; a row then shows the line that matched. Reads nothing. |
| `chat.line` | Open chat, a line's words (key: the line's id, `c:` or `d:` and its moment, or `unsent` for his unsent reply; 19 Dec 2026, chat step 2a) | Opens the line's menu over the thread (Ambient 0.7.68, since 21 Dec 2026: under the line, or over it where the room under it is short; nothing under it moves), shutting any other open line; a second tap, or Escape, shuts it. Kept open across the read every 2 seconds. On a line holding a link it is the button last in the words (27 Dec 2026). Sends nothing. |
| `chat.line-copy` | Open chat, an open line (key: the line's id) | Copies the line's words to this device and says Copied. Sends nothing. |
| `chat.line-order` | Open chat, an open line of theirs that is words alone (key: the line's id; 27 Dec 2026) | Make an order, first of its rows after the reactions (and after Go to quote): opens their own page as Order for them does, with what the line says read into the order sheet and the line over it. Not drawn where Order for them is not offered. Sends nothing itself; Place is Order for them's. |
| `chat.line-quote` | Open chat, an open line whose quote answers a line drawn above it in the same conversation (key: the line's id; 20 Dec 2026, chat step 5) | Go to quote, first of its rows after the reactions: takes him to the line the quote answers, scrolled into view and marked for a moment (Ambient 0.7.65, `data-amb-to`), and shuts the open line; a tap on the quote itself does the same. Sends nothing. |
| `chat.line-reply` | Open chat, an open line (key: the line's id) | Makes the box answer that line: the box moves to the line's conversation first (their messages or the order), his words kept, and the line stands over the box. Send carries the line's id as `re`, and the book quotes the line from its own copy. While an unsent reply is kept on this device it says so and does nothing. |
| `chat.line-react` | Open chat, an open line's row of six reactions (key: the line's id, `#`, and the reaction's place, 1 to 6; 19 Dec 2026, chat step 2c) | Sets his one reaction on the line, or takes it back when it is the one already pressed; their line he reacts to counts as answered, as No reply needed does. Goes to the book through the Desk's lock, on the order's road or the account thread's. The line's Edit and Delete, on his own line within 15 minutes, are not drawn on the harness's busiest day, so they stand only in the chat's own section of the suite. |
| `chat.newest` | Open chat, the round down arrow floating over the box's end (18 Dec 2026; a circle since 21 Dec 2026, chat step 5) | Shown once he has scrolled up from the newest line, its count the lines that came since (99+ past 99, said in its name); takes him to the newest line. |
| `chat.order-open` | Open chat while its box answers an order, a row of More's menu (17 Dec 2026; in More since 21 Dec 2026) | Opens the order's card under Orders. Reads nothing of its own. |
| `chat.more` | Open chat, the More circle at the head's end (21 Dec 2026, chat step 5) | Opens its menu: Pin or Unpin, and Open the order while the box answers an order. Sends nothing. |
| `chat.pin` | Open chat, a row of More's menu (key: the username; 19 Dec 2026, chat step 2b) | Pin, or Unpin once pinned: the chat stands first in the list under Pinned, newest pin first, and leaves To do and FYI (a waiting one still says Waiting, with its count and Reply, and is still counted in the status line). Sends `{rid, pin}` on their messages, a plain request; says Pinned or Unpinned. A customer never sees it. |
| `chat.attach` | Open chat, the circle before the box (21 Dec 2026, chat step 5, files both ways; Ambient 0.7.72) | Opens its menu over the box, Photos and PDF. Shown only when the vault is open, his slip key's public half is read and at least one of their phones has filed a key; a practice account has none. Sends nothing. |
| `chat.photo-add` | Open chat, Photos in the Attach menu (20 Dec 2026, chat step 4; a row of that menu since 21 Dec 2026, chat step 5) | Opens this phone's picker for photos, up to ten. Sends nothing. |
| `chat.photo-file` | Open chat, the hidden picker Photos opens | Takes the chosen picture, reads their phones' keys again, re-encodes it (1,600 px JPEG) and seals it once, its key wrapped for each of their phones and for him; it stands over the box until Send, which sends it alone under its own request id, then the words. |
| `chat.file-add` | Open chat, PDF in the Attach menu (21 Dec 2026, chat step 5) | Opens this phone's picker for a PDF. Sends nothing. |
| `chat.file-file` | Open chat, the hidden picker PDF opens | Takes the chosen file, refused unless it begins as a PDF does and is 10 MB at most, reads their phones' keys again and seals its name and its bytes together once, its key wrapped for each of their phones and for him; it stands over the box as a tile until Send, which sends it alone under its own request id, then the words. |
| `chat.file-open` | Open chat, Open first in a PDF line's menu while the vault is open (key: the line's id; 21 Dec 2026, chat step 5) | A PDF not yet opened opens its sheet, which reads its sealed copy (theirs at `/all/maker/pics/<u>/<id>`, his own at `/all/maker/opics/<u>/<id>`) and opens it with the slip key; one opened already is handed to this device at once, as Open the PDF does. |
| `chat.file-give` | The PDF's sheet, Open the PDF, once it is opened | Hands the PDF to this device under its name: its share sheet where it takes files, else a download. Sends nothing. |
| `chat.file-close` | The PDF's sheet, the close circle | Closes the sheet; the PDF opened stays held until the vault locks. |
| `chat.voice-rec` | Open chat, the circle in Send's place while the box holds nothing to send (21 Dec 2026, chat step 5, voice notes; Ambient 0.7.73) | Asks this device for its microphone once and records; the recording line takes the box while it records. Shown only when his slip key's public half is read, at least one of their phones has filed a key, the box holds no words, nothing is ready and no reply waits unsent; a practice account has none. Sends nothing. |
| `chat.voice-bin` | Open chat, the first circle of the recording line | Throws the recording away; nothing is kept. Sends nothing. |
| `chat.voice-stop` | Open chat, the last circle of the recording line | Stops the recording (it stops by itself at 2 minutes, and when the page is put away or the chat shut), makes it one plain sound (16 kHz, one channel, WAV), reads their phones' keys again and seals it once, its key wrapped for each of their phones and for him; it stands ready in the reply line until Send, which sends it alone under its own request id, then the words. |
| `chat.voice-play` | Open chat, the circle that plays a voice note: first in a voice line's words (key: the line's id) or in the reply line while one stands ready (key: `ready`) | Plays it, or pauses it; one plays at a time. A note not yet opened is read (theirs at `/all/maker/pics/<u>/<id>`, his own at `/all/maker/opics/<u>/<id>`) and opened with the slip key on the first tap; one he sent this visit plays at once. Sends nothing. |
| `chat.no-reply` | Open chat while its box answers their messages; the tick circle in the chat's head since 21 Dec 2026 (chat step 5) | Records that no reply is needed on every conversation of theirs that waits, their messages and each order. |
| `chat.open` | Customers > Messages, one row a customer (key: the username; 18 Dec 2026, one chat a customer) | Opens that customer's one chat: their messages and every order's conversation in time order, each order's lines tagged with its reference. |
| `chat.reply-open` | Customers > Messages, a customer's row while a line of theirs waits (key: the username) | Opens their chat with the box on the conversation they last wrote in. |
| `chat.tell` | Customers > Messages, Tell customers under the notice (20 Dec 2026, his pick "Door on, then Tell customers") | Opens the Tell customers sheet and reads the Desk's audience (`/all/maker/audience`), the chats and the sheet's accounts. Sends nothing. |
| `chat.tell-who` | Tell customers sheet, Who (key: all, lately, quiet, book, pick) | Chooses who hears it: Everyone, Bought lately (30 days), Quiet, Bought a book or Pick, and counts them, saying who the book will skip. Sends nothing. |
| `chat.tell-book` | Tell customers sheet, Book, under Bought a book (key: the book) | Chooses the book whose buyers hear it. Sends nothing. |
| `chat.tell-pick` | Tell customers sheet, Pick (key: the username) | Puts a customer in or out of those who hear it. Sends nothing. |
| `chat.tell-message` | Tell customers sheet, the words (200 at most) | Holds the announcement's words; new words take a new request id. |
| `chat.tell-send` | Tell customers sheet, Send | The first tap arms it ("Tap again to send to N") for five seconds; the second posts one announcement a customer to `/all/maker/threads/<u>` with `ann:true`, three at a time, under one request id. The book refuses a customer who turned announcements off, had one that day or two in seven days (a deleted one still counting), by its code, and the sheet counts them; Send again goes under the same id to those not yet answered, and a run with no failure ends, so the same words later take a new id. |
| `chat.to` | Open chat, the line under the code in its head, On order (18 Dec 2026, Answers go on Order until 21 Dec 2026; a line of the head since 21 Dec 2026, chat step 5) | Opens the menu of where the box answers: their messages and each order of theirs. Shown when there is more than one. Sends nothing. |
| `chat.to-pick` | That menu, a choice (key: the order's id, or `acct` for their messages) | Moves the box there, the words typed kept; the choice that holds is pressed, with its tick. Sends nothing. |
| `chat.open-retained` | Open chat, Open in the menu of an unsent reply sealed on this device (his line Not sent; 21 Dec 2026, chat step 5) | Opens the reply kept encrypted on this device, only when he asks (a reload never opens or sends it); its words then stand in the line. |
| `chat.send-again` | Open chat, Send again in the menu of an unsent reply that is open (his line Not sent; 21 Dec 2026, chat step 5), a No reply needed that did not go included (its line says No reply needed) | Sends the same request again, under its own request id, so the book never takes it twice. |
| `chat.re-cancel` | Open chat, the line a reply answers, over the box (19 Dec 2026) | Takes the line away, so the reply answers no line. Held while a reply is sealed or sending. Sends nothing. |
| `chat.reply` | Open chat while its box answers their messages (key: the username) | The reply to send. |
| `chat.send` | Open chat while its box answers their messages | Sends the reply, or sends the same one again. |
| `claim.ask-close` | The Sheet a claim's Received or Not found asks on (key: the username and claim id) | Closes it and sends nothing. |
| `claim.ask-go` | Same sheet | Sends what it asked: Received, Received on the book already, or Not found. |
| `claim.ask-keep` | Same sheet | Keeps the claim waiting and sends nothing. |
| `claim.details` | The claim's card (key: the username and claim id) | Opens the claim's reference, when it was sent, whether a slip is attached and whether it is a practice account, as a list of names and values. |
| `claim.not-found` | Same card | Asks, on the Sheet, whether to answer the claim Not found. |
| `claim.open` | Account claims, a row for each waiting claim (key: the username and claim id) | Opens the claim's card under its row, which reads its rows; a tap on the row open closes it. |
| `claim.received` | Same card | Asks, on the Sheet, whether to confirm the amount and the rows shown. |
| `claim.received-booked` | Same card | Asks, on the Sheet, whether to confirm it when the money is on the book already. |
| `claim.reread` | Same card, after a read of the rows that failed | Reads the rows again. |
| `claim.slip` | Same card, once the slip is drawn | The thumbnail of the slip, which a tap enlarges in place and the next shrinks. |
| `claim.view-slip` | Same card, while its slip is being opened or could not be | Opens the sealed slip again with the slip key the page holds, on this device only. |
| `code.close` | Code sheet | Closes the sheet. |
| `code.copy` | Code sheet | Copies the eight symbols alone and says so. |
| `code.value` | Code sheet | The eight-symbol code, read only; a tap on it copies its eight symbols alone and says so. |
| `alerts.off` | Shop, This device, Notifications, once on | Tells the site to stop ringing this phone (`POST /all/push/subscribe`'s counterpart, `/all/push/unsubscribe`) and drops the phone's own subscription. |
| `alerts.on` | Shop, This device, Notifications | Asks the browser for notifications, registers Salt Admin's own worker (`/all/sw.js`, scope `/all`) and files the subscription at `opush:` through `/all/push/subscribe`. |
| `approve.to-payment` | Desk row card of a customer's claim (key: the draft id) | Opens that claim's payment card on Orders > Payments; sends nothing. The row's own Approve stays shut. |
| `draft.approve` | Desk row card (key: data-maker-card, draft:<id>) | Chooses Approve for the card (the row, or every row of the trip or order); a second tap lets it go. Nothing is sent until Confirm. |
| `draft.reject` | Same card | Chooses Reject for the card; a second tap lets it go. |
| `approve.all` | Head of Orders > Approve | Chooses Approve on every card that can go (not a refused one, never a claim). |
| `approve.clear` | The bar under the cards | Lets every choice go and hides the bar. |
| `approve.confirm` | The bar under the cards | Asks once on the sheet, listing every card to approve and to reject; its yes sends one decide-many. |
| `ended.sign-in` | Shown when the Access session has ended | Loads /all again, which is the Access login. |
| `hours.copy-apply` | The opened day's Copy to (key: the weekday) | Copies its hours to the days chosen. |
| `hours.copy-day` | Copy to, a row a day (key: the weekday) | Ticks or leaves that day; its group is ticked at first. |
| `hours.date` | Dates, a row a dated day (key: the date) | Opens or shuts that date's hours below its row. |
| `hours.date-add` | Dates | Opens or shuts the date field. |
| `hours.date-new` | Dates, the date field | Adds the date, closed, and opens it. |
| `hours.date-pick` | Dates | The date, today to 90 days ahead. |
| `hours.date-remove` | The opened date (key: the date) | Takes the date out; its weekday's hours stand again. |
| `hours.day-add` | The opened day (key: the weekday or date) | Adds a span after the last, up to six. |
| `hours.day-allday` | The opened day, Open all day (key: the weekday or date) | The Switch: on is 00:00 to 24:00; off goes back to 09:00 to 17:00. |
| `hours.day-remove` | A span of the opened day after the first (key: the day and its number) | Takes that span out. |
| `hours.discard` | Operating hours, while the week differs from the saved one | Puts the saved week back. |
| `hours.undo` | Operating hours, for a minute after Done | Sends back the week Done replaced. |
| `hours.day` | Operating hours' week chart, a row a weekday (key: the weekday) | Opens or shuts that day's Opens and Closes below its row. |
| `hours.day-closed` | The opened day, Open (key: the weekday or date) | The Switch: off closes the day; on opens a closed one at 09:00 to 17:00. |
| `hours.day-copy` | The opened day, Copy to other days (key: the weekday) | Opens or shuts the list of days to copy its hours to, its group ticked at first: Monday to Friday, or Saturday and Sunday. |
| `hours.day-from` | The opened day (key: the weekday) | The quarter hour it opens. |
| `hours.day-same` | The opened day (key: the weekday) | Takes the day before's hours. |
| `hours.day-to` | The opened day (key: the weekday) | The quarter hour it closes; earlier than the open is the next day. |
| `hours.hold` | Operating hours, Now, Hold the shop | The Switch: on shows Hold as, Until and Set it; off before Set it folds them; off while the shop is held goes back to the weekly hours (`clearManual`). |
| `hours.override-set` | Operating hours | Sets the temporary override. |
| `hours.override-state` | Operating hours, Hold as, a Segment (key: `false` for Closed, `true` for Open) | Whether the override holds the shop open or closed. |
| `hours.override-until` | Operating hours | When the override ends, Kuala Lumpur time. |
| `hours.save` | The opened day, Done (key: the weekday) | Saves the whole week and shuts the day. |
| `books.switch` | Shop, Hours, Books customers see under Now | Shows or hides one book on every customer's price list; the key is the book. |
| `maint.switch` | Shop, Hours, Maintenance under Now | Turns maintenance on or off; when turning it on, opens the return-time field. |
| `more.test-accounts` | Shop, Practice, Practice accounts | The Switch: on makes the missing test accounts; off deletes all three once its Sheet is answered Remove. |
| `more.test-password` | Shop, Practice, while any is made | Copies the test accounts' one password. |
| `presence.switch` | Shop, Hours, Their messages under Now | The Switch: on, the head of each customer's messages says Here now while Salt Admin shows and he has used it in the last 10 minutes, else his reply time while open, else when it opens; off, it says nothing and his pages tell the book nothing (`/all/maker/presence`). |
| `vault.switch` | Shop, This device, Show names | On asks for the password in the one Sheet; off locks names, places and slips again. |
| `vault.bio-switch` | Shop, This device, Face or fingerprint, where the browser has a built-in authenticator or one is saved | On asks for the vault password once and seals it under the owner's admin account's Counter passkey (21 Dec 2026); off forgets the sealed password and this phone's share, never the passkey. |
| `alerts.switch` | Shop, This device | Notifications on or off; it presses Turn on or Turn off, which stay hidden. |
| `alerts.test` | Shop, This device, while Notifications is on | Rings this phone alone with one test banner (`POST /all/push/test`) and says whether it was sent. |
| `alerts.choose` | Shop, This device, Alerts and wording, while Notifications is on | Opens the Alerts Sheet: which kinds ring this phone, and in what words. |
| `alerts.close` | The Alerts Sheet | Closes it. |
| `alerts.kind` | The Alerts Sheet, a Switch a kind (key: the kind) | On or off for this phone: kept on it, and filed with its subscription as `off` (`POST /all/push/subscribe`). |
| `alerts.word-kind` | The Alerts Sheet, Your own words | The kind whose words the two boxes hold. |
| `alerts.word-line` | The Alerts Sheet, Your own words | His own line under the title, to 120 letters; empty is the usual line. |
| `alerts.word-title` | The Alerts Sheet, Your own words | His own title, to 60 letters; empty is the usual title. |
| `alerts.word-save` | The Alerts Sheet, Save and show it | Keeps the words on this phone alone and has its worker show that banner. |
| `backup.sheet` | Shop, This device, Backup check | Opens the Backup check Sheet, reading the copies the Desk keeps. |
| `backup.close` | The Backup check Sheet | Closes it, dropping the key file and any verdict. |
| `backup.kind` | The Backup check Sheet, a Segment (key: `backup`, `bookexport` or `orderexport`) | The copy: Decisions, Book or Orders; the nights follow it. |
| `backup.night` | The Backup check Sheet | The night of that copy, newest first. |
| `backup.pick` | The Backup check Sheet, Choose key file | Opens the phone's file picker for `salt_backupkey.json`. |
| `backup.file` | The Backup check Sheet, hidden | The file input Choose key file presses; the file is read on the phone and checked. |
| `backup.go` | The Backup check Sheet, Open and check | Opens the key file with the one unlock, fetches the copy still sealed and checks every table. |
| `more.test-page` | Shop, Practice, while all three are made | The row that opens the test surface, `/all/test`. |
| `nav.customers` | The tab bar of his places, which stands up as the rail from 960px (one act each, drawn once since 15 Nov 2026) | Opens Customers, on its Accounts. Tapped again there, it goes up one page: the account or the chat open closes, then Accounts shows. |
| `nav.needs` | The tab bar of his places, which stands up as the rail from 960px (one act each, drawn once since 15 Nov 2026) | Opens Needs you. |
| `nav.orders` | The tab bar of his places, which stands up as the rail from 960px (one act each, drawn once since 15 Nov 2026) | Opens Orders, on the first stage with something waiting (Placed when none), reading the orders and the claims again. |
| `nav.vendors` | The tab bar of his places, which stands up as the rail from 960px (one act each, drawn once since 15 Nov 2026) | Opens Vendors, on its list, reading the vendors again. It took Record's slot and its tag on 05 Dec 2026; Record is retired (06 Dec 2026, Vendors part 8) and its address lands here. |
| `nav.shop` | The tab bar of his places, which stands up as the rail from 960px (one act each, drawn once since 15 Nov 2026) | Opens Shop, on Hours. |
| `part.vendors.vendors` | The strip under Vendors (tab: Vendors) | Shows the vendors' list, and the page of the one he opens beside it from 960px, in its place below that. |
| `part.vendors.compare` | The strip under Vendors (tab: Compare) | Shows a book's vendors side by side, a vendor a column. |
| `acct.new` | Customers, the head of the accounts' list, under the notice (05 Dec 2026, the twin of New vendor) | Opens the New customer sheet with its Role set to Customer. Sends nothing. |
| `vend.new` | Vendors, the head of the list, under the notice | Opens the New customer sheet (the Add ID form, titled New vendor) with its Role set to Vendor; the kind it stores stays supplier. Sends nothing. |
| `vend.find` | Vendors | Finds a vendor by a code, spaces ignored. It matches the code alone, as Customers' find matches a code or a username; a name is not searched. |
| `vend.filter.menu` | Show, the pull-down beside the find field at the head of Vendors | Opens or shuts the menu of filters. Reads and sends nothing. |
| `vend.filter-all` | Vendors, the Show menu beside the find field | Shows every vendor. |
| `vend.filter-topay` | Vendors, the Show menu beside the find field | Shows the vendors with a lot received and money still to pay. |
| `vend.filter-onorder` | Vendors, the Show menu beside the find field | Shows the vendors with goods on order or on the way. |
| `vend.filter-late` | Vendors, the Show menu beside the find field | Shows the vendors with a lot past its expected day and nothing received. |
| `vend.filter-quiet` | Vendors, the Show menu beside the find field | Shows the vendors nothing has been bought from in 30 days. |
| `vend.open` | Vendors, a row's text (key: a: and the code) | Opens that vendor's page beside the list from 960px, in the list's place below it. |
| `vend.back` | A vendor's page, the way back below 960px | Returns to the list, All vendors. |
| `vend.log` | Vendors, a row's pill and the foot of a vendor's page (key: the code) | Log a purchase from that vendor: opens the Log a purchase sheet with the vendor filled in and fixed. Sends nothing itself. |
| `vend.log-new` | The New vendor sheet, once its Add ID is sent: Log a purchase (key: the new code), 06 Dec 2026 (Vendors part 8) | Shuts the form and opens Log a purchase for that code, whose Add ID waits under Approve and is not yet on Vendors' list. Sends nothing itself. |
| `vend.orders` | A vendor's page, Orders, Their orders (key: the code) | Opens Orders, where Part 7 finds the vendor's orders by its code, with its side set to Purchases (a side chosen on Orders is not kept). Reads what Orders reads. |
| `vend.orders-log` | A vendor's page, Orders, the action row (key: the code) | Log a purchase, as the foot's pill does: the same sheet. |
| `vend.history` | A vendor's page, Prices, Price history (key: the code) | Opens the sheet of the last eight lots a book, a bar a lot. Reads nothing more. |
| `vend.history-book` | Price history, the book tabs (key: the book) | Draws that book's lots. |
| `vend.figures` | Price history, The figures | Shows or hides the table of the lots' figures beside the bars. |
| `vend.spend` | A vendor's page, Prices, Spend (key: the code) | Opens the sheet of what was bought by month, goods and freight apart, and this vendor's share of each book. |
| `vend.window` | A vendor's page, Deliveries, the segment (key: recent or all) | Reads the last 90 days or all time. |
| `vend.note` | A vendor's page, Notes, Add a note (key: the code) | Opens the sheet that writes a note on the vendor. |
| `vend.note-text` | Add a note, the sheet's Note field (key: the code) | The words of the note, read against the vault on this device as they are typed. |
| `vend.note-next` | Add a note, Follow up on (key: the code) | The day to follow up on, optional; it shows on the note. |
| `vend.note-vault` | Add a note, the Vault shut notice | Asks for the password in the one Sheet, so the words can be checked for names. |
| `vend.note-send` | Add a note, Send (key: the code) | Sends one partyNote edit to the Desk (the code, the words, the follow-up day), refused on this device if the words hold a name or place from the vault; it waits under Approve, where the words are checked again. |
| `vend.sheet-close` | Every sheet of Vendors | Closes the sheet, sending nothing, and gives focus back to what opened it. |
| `vend.repay` | A vendor's page, Loans, a loan with something left (key: the loan's rid) | Opens the Repayment form with that loan chosen. |
| `vend.loan` | A vendor's page, Loans, Lend or borrow (key: the code) | Opens the Loan form with the vendor chosen. |
| `vend.also` | A vendor's page, Both sides, Also a customer (key: the code) | Opens that customer's account card under Customers. |
| `vend.rename` | A vendor's page, the end group (key: the code) | Opens the Change a name or place form with the vendor chosen. |
| `vend.place` | A vendor's page, the end group (key: the code) | Opens the Place on the map form with the vendor chosen. |
| `vend.compare-book` | Vendors > Compare, the book tabs (key: the book) | Draws that book's vendors, a column each. |
| `lot.pill` | A purchase's card, the stage's one pill at its foot (key: the lot's rid), 06 Dec 2026 (Vendors part 7) | Goods received while goods are due, opening that sheet; Money paid once they are in and money is owed, opening that sheet. Sends nothing itself. |
| `lot.change` | A purchase's card, the stage's Change row (key: the rid) | Opens the one Change sheet. Sends nothing itself. |
| `lot.other` | A purchase's Change sheet, Other fields (key: the rid), 06 Dec 2026 (Vendors part 8) | Shuts the sheet and opens Change a row on the lot's row, where a lowered Paid now, the day, the book, the vendor or the day received is changed. Sends nothing itself. |
| `order.reopen` | A cancelled order's card under Ended: a row of the book, or a purchase cancelled with nothing paid or received (key: the rid), 06 Dec 2026 (Vendors part 8) | Opens the Reopen an order form with that row chosen. Sends nothing itself. |
| `lot.cancel` | A purchase's card, the ember rows at its end, while nothing has been received (key: the rid) | Cancel the order: asks on the Sheet, then posts `/all/maker/inputs/ledger-amend` {at, rid, kind Cancellation, date}; it waits under Approve. |
| `lot.never` | A purchase's card, the ember rows at its end, while nothing has been received (key: the rid) | Never delivered: asks on the Sheet, then posts `/all/maker/inputs/ledger-amend` {at, rid, kind Default, date}; it waits under Approve. |
| `lot.note` | A purchase's card, its Order log (key: the rid) | Add a note: opens the vendor page's note sheet for the lot's vendor (a partyNote with its follow-up day). |
| `lot.vendor` | A purchase's card, This vendor (key: the rid) | Opens the vendor's page under Vendors. |
| `lot.goods-units` | Goods received, the sheet (key: the rid) | Goods received now, all still to come at first. |
| `lot.goods-units.down` | Goods received | Steps the units received one size down. |
| `lot.goods-units.up` | Goods received | Steps the units received one size up. |
| `lot.goods-on` | Goods received | Goods received on, today at first. |
| `lot.goods-ontime` | Goods received, Rate the delivery (key: the rid and yes or no) | On time or Late, none chosen at first; optional. Not asked where the lot has an expected day: its two days time it (17 Dec 2026, Wave 1 W1-A). |
| `lot.goods-quality` | Goods received, Rate the delivery (key: the rid and the stars) | Quality, one to five stars, none chosen at first; optional. |
| `lot.goods-short` | Goods received, Rate the delivery (key: the rid) | Units short, nought at first; optional. |
| `lot.goods-short.down` | Goods received | Steps the units short one size down. |
| `lot.goods-short.up` | Goods received | Steps the units short one size up. |
| `lot.goods-note` | Goods received, Rate the delivery (key: the rid) | A line about the delivery, read against the vault on this device before it is sent; with the vault shut and words in it the Vault shut notice stands above it (09 Dec 2026). |
| `lot.goods-send` | Goods received, Send (key: the rid) | Posts the Receipt ({at, rid, kind Receipt, date, movedUnits}) to `/all/maker/inputs/ledger-amend`, then, once it has landed, a mark with anything in it to `/all/maker/inputs/edit` as a lotMark (its lot, never a rid), through the one sender and its name check; a line holding a vault name, or words with the vault shut, holds the whole Send. Once the Receipt has landed, Goods received now (its stepper with it) and the day are shut (Fable's whole-diff review, round 1). |
| `lot.pay-cash` | Money paid, the sheet (key: the rid) | Paid now, amount: what is to pay at first, the freight said beside it. |
| `lot.pay-on` | Money paid | Paid on, today at first. |
| `lot.pay-send` | Money paid, Send (key: the rid) | Posts a Payment ({at, rid, kind Payment, date, cash}) to `/all/maker/inputs/ledger-amend`; it waits under Approve. |
| `lot.change-paid` | Change, the sheet (key: the rid) | Paid now, empty at first: a Payment. Not drawn, and never sent, while a move on the lot waits under Approve (review round 2). |
| `lot.change-goods` | Change (key: the rid) | Goods received, of the lot's units: more is a Receipt of the difference, less a Correction of the units received naming the units it was read with (expect). Not drawn, and never sent, while a move on the lot waits under Approve (review round 2). |
| `lot.change-goods.down` | Change | Steps the units received one size down. |
| `lot.change-goods.up` | Change | Steps the units received one size up. |
| `lot.change-units` | Change (key: the rid) | Units: a Correction of qty. |
| `lot.change-units.down` | Change | Steps the units one size down. |
| `lot.change-units.up` | Change | Steps the units one size up. |
| `lot.change-total` | Change (key: the rid) | Price, the lot's total, freight apart: a Correction of total. |
| `lot.change-freight` | Change (key: the rid) | Freight, amount: a Correction of freight. |
| `lot.change-expected` | Change (key: the rid) | Expected, shown while the lot is not wholly received: a Correction of expectedOn, emptied to clear it. |
| `lot.change-send` | Change, Send (key: the rid) | Posts, in order and stopping at the first refused, a Correction of the terms changed, the goods (a Receipt or a Correction of units received) and a Payment, each to `/all/maker/inputs/ledger-amend` with the lot's rid; what landed is not sent again, and its fields are shut, steppers and all, so Send again sends the rest alone; units received refused as moved take the Desk's figure, so Send again sets them from it (Fable's whole-diff review, round 1). While a move on the lot waits under Approve it sends the terms alone (review round 2). |
| `need.agree` | Needs you card for an order placed | Opens that order's full card in Orders, where the delivery charge and the window are asked. Books nothing. |
| `need.reply` | Needs you card for a message asked | Opens that thread (an order's question, the order's card). Sends nothing. |
| `need.review` | Needs you card for an order with several payments waiting, or a step to send again | Opens that order's card. Books nothing. |
| `need.received` | Needs you card for a payment they say they sent (key: the order, or the user and claim) | Asks once on the card; the Yes (`need.ask-yes`) sends what the full card's Received sends, the same request id. |
| `need.ask-yes` | The ask on a Needs you payment card | Sends the answer once; both buttons are off while it is out. |
| `need.ask-no` | The ask on a Needs you payment card | Cancels the ask and sends nothing. |
| `need.withdraw` | Needs you's Pending card for an offer of his waiting on their yes (key: f:<order>) | Asks once on the card; Yes sends the order card's own withdraw with its request id (22 Oct 2026). |
| `need.fix` | Needs you card for an entry that did not get through | Opens Orders > Approve, where it is mended. Sends nothing. |
| `need.check` | Needs you card for queue keys the Desk could not read | Opens Orders > Approve. Sends nothing. |
| `need.unsent` | Needs you card for an entry kept on this phone and not confirmed | Opens the entry's own form in the forms' sheet, its card above the form, to send again, update or discard; a kept customer's %, partner, order payment or order join, which have no form, opens the sheet's Unsent with its card; a kept purchase opens Log a purchase. |
| `need.count` | Needs you, Stock by book, under its list: Count the shelf, 06 Dec 2026 (Vendors part 8) | Opens the Stock count form in the forms' sheet. Sends nothing itself. |
| `need.count-due` | Needs you, the to-do Count the salt, once two salt sales have gone out since the last count (27 Dec 2026) | Opens the Stock count form in the forms' sheet on salt and today. Sends nothing itself. |
| `need.restock` | Needs you, Stock by book, under its list beside Count the shelf: Set a restock day, 20 Dec 2026 (item 4 step A) | Opens the Restock day sheet: a block a book with its light, what customers read, the day (`need.restock-day`), Set (`need.restock-set`, `POST /all/maker/expected` `{product, on}`) and, while a day is held, Clear (`need.restock-clear`, `on: null`), the book in each control's arg. Sends nothing itself. |
| `need.nonrev` | Needs you, Stock by book, under its list beside Set a restock day: Units out, no sale, 21 Dec 2026 (his pick of 20 Dec 2026, "Yes, on Salt Admin") | Opens the Units out form in the forms' sheet. Sends nothing itself. |
| `need.hours` | Needs you's open card for an override of the hours (a Watch card has no control on the list) | Opens Shop > Hours. |
| `need.notice` | Needs you's open card for the notice set (a Watch card has no control on the list) | Opens Shop > Notice. |
| `need.owed-message` | Needs you's Pending card for money owed past term, the party having an account | Opens their thread under Customers > Messages. Sends nothing. |
| `need.claim-open` | The open card beside Needs you, for a payment against the account | Opens that claim on Orders > Payments, where Not found is asked. |
| `need.fold.practice` | The folded line at the foot of Needs you | Opens or shuts the practice accounts' cards in place. |
| `shop.help.pay` | Shop > Hours, Help (read only) | Opens or shuts the answer to Paying, as a customer reads it under Account. Reads and sends nothing. |
| `shop.help.deliv` | Shop > Hours, Help (read only) | Opens or shuts the answer to Delivery, as a customer reads it under Account. Reads and sends nothing. |
| `shop.help.coll` | Shop > Hours, Help (read only) | Opens or shuts the answer to Collecting, as a customer reads it under Account. Reads and sends nothing. |
| `shop.help.change` | Shop > Hours, Help (read only) | Opens or shuts the answer to Changing an order, as a customer reads it under Account. Reads and sends nothing. |
| `need.glance.ready` | The glance at the head of Needs you | Opens Orders at Ready: the orders ready with goods still to hand over, counted on the tile. Reads nothing of its own. |
| `need.glance.owed` | The glance at the head of Needs you | Opens Orders. The tile sums what the agreed orders still owe, goods and delivery less what is paid. Reads nothing of its own. |
| `need.glance.approve` | The glance at the head of Needs you | Opens Orders > Approve. The tile counts the cards waiting there (a trip or an order's moves one card). Reads nothing of its own. |
| `need.glance.ledger` | The glance of Needs you, its fourth row (21 Dec 2026, the phone look) | Opens Orders > Ledger check. The row says what the Desk's last tie-out said (Matches, the count of differences, or Not checked). Runs no check and reads nothing of its own. |
| `kick.hours` | Every place's hero, the kicker's one control (21 Dec 2026, the phone look; a phone draws it, the bar's `bar.hours` from 960px) | Goes to Shop hours, at the shop held for now, as `bar.hours` does. |
| `need.kind.menu` | Show, the pull-down at the head of Needs you's list (22 Nov 2026, the place head) | Opens or shuts the menu of kinds. Reads and sends nothing. |
| `need.kind.accounts` | Show, the menu at the head of Needs you's list (the chips under its title until 22 Nov 2026) | Shows only the cards about accounts (guest links until 17 Dec 2026). Reads nothing. |
| `need.kind.all` | Show, the menu at the head of Needs you's list (the chips under its title until 22 Nov 2026) | Shows every card again. Reads nothing. |
| `need.kind.messages` | Show, the menu at the head of Needs you's list (the chips under its title until 22 Nov 2026) | Shows only the messages asked. Reads nothing. |
| `need.kind.orders` | Show, the menu at the head of Needs you's list (the chips under its title until 22 Nov 2026) | Shows only the orders. Reads nothing. |
| `need.kind.purchases` | Show, the menu at the head of Needs you's list, 06 Dec 2026 (Vendors part 7) | Shows only the purchases that wait on him: Overdue, Due and To pay. Reads nothing. |
| `need.lot` | Needs you card for a purchase (key: lot: and the rid), 06 Dec 2026 (Vendors part 7) | The card's own pill: Goods received or Money paid, opening that sheet of the purchase's card. Sends nothing itself. |
| `need.kind.payments` | Show, the menu at the head of Needs you's list (the chips under its title until 22 Nov 2026) | Shows only the payments they say they sent. Reads nothing. |
| `need.kind.rows` | Show, the menu at the head of Needs you's list (the chips under its title until 22 Nov 2026) | Shows only the Desk rows, the entries that did not get through and the entries kept unsent on this phone. Reads nothing. |
| `need.owed-hand` | Needs you card for goods paid for and not handed over (key: the row's rid) | Opens that site order's card at its handover, or Change a row on that row as goods or cash moved. Books nothing. |
| `need.owed-pay` | Needs you card for money owed past term (key: the customer's code) | Opens the oldest such row's site order at Money received, or Change a row on that row as goods or cash moved. Books nothing. |
| `need.retry` | The banner over Needs you's title when a read failed | Reads every source again, the ones that failed among them; the banner goes once all get through. |
| `bar.hours` | Every place's hero, its glass hours chip (Needs you's alone on a phone; the bar's until 15 Nov 2026) | Goes to Shop hours, at the shop held for now (20 Oct 2026, his yes: no toggle in the bar). |
| `bar.approve` | Every place's hero, Approve (Orders' always; the others from 960px while rows wait; the bar's until 15 Nov 2026), named with the rows to approve | Goes to Orders > Approve; its name counts the rows as their cards do, a trip's as one. |
| `need.open` | Every Needs you card (key: the card's key) | Goes to the detail of what the card is about: Orders, the order's stage, with that order's card open, that thread in Customers > Messages, that account (beside the list on a desktop, on Accounts on a phone), Customers > Links, Orders > Approve, Record on the part an unsent entry belongs to, Shop. |
| `need.send-turn` | Needs you card for accounts nobody has been sent | Starts sending them their links one account at a time. |
| `order.winback` | Order card, Agree, the win-back line | Fills Goods with the win-back price the preview suggests for a lapsed regular and reads the figures again; nothing is sent until his Accept. |
| `need.show-code` | Same card | Shows a sign-in code for them in person. |
| `need.set-up` | Needs you card for an ID with no account yet (17 Dec 2026, the guest price list's Show gone with the links) | Opens the account under Customers > Accounts to set it up. Sends nothing. |
| `need.signin-link` | Needs you card for an account with an address refused | Makes their one-time sign-in link, then shares it. |
| `need.turn-done` | Same card, when every turn is over | Closes the card. |
| `need.turn-share` | Same card, mid-turn | Shares the link made for the account whose turn it is, then ticks it sent. |
| `need.turn-skip` | Same card, mid-turn | Leaves that account unticked and moves to the next. |
| `notice.clear` | Notice | Clears it, waking nothing. |
| `notice.read` | Notice | Reads the notice now up. |
| `notice.set` | Notice | Sets the notice and wakes every phone. |
| `notice.text` | Notice | The notice, one line a sentence. |
| `order.accept` | Order card (key: the order id), once its figures are read | Accepts the order at the price read. |
| `order.accept-again` | Same card, once its figures are read | Accepts again at the order's own price, with his reason where the Desk asked one. |
| `order.accept-wait` | Order card, placed, until its figures are read | Stands in for Agree and sends nothing: asks for the delivery charge (and takes him to it; the terms stand in view since 25 Oct 2026), or says the figures are being read. |
| `order.customer` | Order card (key: the order id), This customer | Opens their account on Customers (2 Nov 2026). |
| `order.customer.use` | Order card (key: the order id), This customer, a customer's salt order with a suggested % over theirs | Sends the suggested % as their % (tier-set), for review under Approve. |
| `order.again-amend` | Order card (key: the order id), a stage he rejected under Approve | Asks on a sheet, then offers the rejected amendment again. |
| `order.again-cancel` | Order card (key: the order id), a stage he rejected under Approve | Asks on a sheet, then offers the rejected cancellation again. |
| `order.again-cash` | Order card (key: the order id), a stage he rejected under Approve | Asks on a sheet, then offers the rejected cash again. |
| `order.again-drop` | Order card (key: the order id), his pending row rejected and no row on the book | Asks on a sheet, then files every rejected stage on the order as covered, never a payment; nothing is offered or drafted. |
| `order.again-drop-cancel` | Order card (key: the order id), a cancellation he rejected on an order with a row | Asks on a sheet, then files that cancellation as covered; nothing is offered or drafted. |
| `order.again-drop-move` | Order card (key: the order id), a handover he rejected on an order with a row | Asks on a sheet, then files that handover as covered; nothing is offered or drafted. |
| `order.again-drop-amend` | Order card (key: the order id), a amendment he rejected on an order with a row | Asks on a sheet, then files that amendment as covered; nothing is offered or drafted. |
| `order.again-move` | Order card (key: the order id), a stage he rejected under Approve | Asks on a sheet, then offers the rejected handover again. |
| `order.again-pay` | Order card (key: the order id), a stage he rejected under Approve | Asks on a sheet, then offers the rejected payment again. |
| `order.amend` | Order card, acknowledged, ready or done | The row "Change" (17 Nov 2026, was "Change the order"): opens the one Sheet for every change of an agreed order, Order (Way, Units, Price (goods), Delivery) and So far (Point, Handed over, The rest, Received now, Paid by). |
| `order.amend-delivery` | The Change the order Sheet (key: the order id) | The amended delivery charge,. |
| `order.amend-total` | Same sheet | The amended goods price,. |
| `order.amend-way` | Same sheet | Collect or Deliver (17 Nov 2026); on goods already out the Correction also restates the row's handover. Collect empties Delivery. |
| `order.amend-units` | Same sheet | The amended units. |
| `order.change-point` | The Change sheet, Ready with units left (key: the order id) | The collection point, moved by the order's move when it differs; on a delivery it shows with Collect and Save asks for one (18 Nov 2026). |
| `order.change-handed` | Same sheet, Ready with units left, or any stage with goods out | The units handed over so far; more than are out sends the handover, fewer is a take-back (18 Nov 2026). |
| `order.change-paid-so-far` | Same sheet, anything paid (18 Nov 2026) | What is paid so far,; lower is a take-back, sent as `lower`. |
| `order.change-why` | Same sheet, shown with a take-back | His reason, 3 to 120 characters, into the ledger note only. It is read against the vault on this phone, so with the vault shut and words in it that are not a tile's own the Vault shut notice stands above it, and Send, tapped, raises the vault's Sheet to enter the password, with the Sheet kept (11 Dec 2026). A refusal is said in the Sheet's foot and the Sheet stays (09 Dec 2026). |
| `order.change-why-returned` | Same sheet, the Option tile Returned above the reason, shown with goods taken back (09 Dec 2026) | Fills the reason with the page's own words, "Returned by them.", which need no vault (`reasonOwn`); typing clears the pick. |
| `order.change-why-wrong` | Same sheet, the Option tile Wrong item above the reason, shown with goods taken back (09 Dec 2026) | Fills the reason with the page's own words, "Wrong item sent.", which need no vault (`reasonOwn`); typing clears the pick. |
| `order.change-why-damaged` | Same sheet, the Option tile Damaged above the reason, shown with goods taken back (09 Dec 2026) | Fills the reason with the page's own words, "Arrived damaged.", which need no vault (`reasonOwn`); typing clears the pick. |
| `order.change-why-twice` | Same sheet, the Option tile Paid twice above the reason, shown with money taken back (09 Dec 2026) | Fills the reason with the page's own words, "Paid twice.", which need no vault (`reasonOwn`); typing clears the pick. |
| `order.change-why-refunded` | Same sheet, the Option tile Refunded above the reason, shown with money taken back (09 Dec 2026) | Fills the reason with the page's own words, "Refunded to them.", which need no vault (`reasonOwn`); typing clears the pick. |
| `order.change-why-other` | Same sheet, the Option tile Other above the reason, shown with any take-back (09 Dec 2026) | Empties the reason of a tile's words and puts the cursor in it; what he types is read against the vault. |
| `order.change-window-day` | Same sheet, before the hour (31 Dec 2026) | When: the day the hour is chosen on; it takes that day's first open hour with room. |
| `order.change-window` | Same sheet, a delivery agreed or ready with goods to come (18 Nov 2026) | Hour: earlier than theirs is told; later (or any, where they asked for none) is asked of them. Sent last, as a `move` with `slot`. |
| `order.change-win-withdraw` | Same sheet, a later window waiting on them | Withdraws the ask (`move` with `winWithdraw`); theirs stands. |
| `order.change-stage` | Same sheet, Ready with nothing handed over (18 Nov 2026, his answer) | Back to Agreed (`move` with `back`), told as changed; goes with terms or a bank payment alone. |
| `order.change-rest` | Same sheet, a part handover typed (key: more or all) | More to come, or That is all (the handover then sends `close`). |
| `order.change-paid` | Same sheet, acknowledged or ready | The amount received now,. |
| `order.change-by` | Same sheet (key: bank or cash) | Bank sends the order's received; Cash (Ready alone) is held ten seconds with its Undo. |
| `order.ask-close` | The sheet an order card asks on (key: the order id) | Closes the sheet, sending nothing. |
| `order.ask-go` | Same sheet | Sends what it asked: the Decline, the Cancel, the close, the offer again, a claim's Received or Not found, or the change to the order for approval. |
| `order.ask-keep` | Same sheet | Leaves the order as it was, sending nothing. |
| `order.cancel` | Order card (key: the order id), acknowledged or ready | Asks on a sheet, with a reason, then cancels the order. The tile picked sends its key as `why`, typed words send `own` (18 Dec 2026, Wave 1 W1-B). |
| `order.cash-retry` | Order card (key: the order id), when the answer was lost | Sends the same cash again, or refreshes the card. |
| `order.cash-discard` | Order card (key: the order id), cash sent and held on an order done, cancelled, declined or written off (07 Dec 2026, his answer A27) | Discard hold: asks on a sheet, then asks the Desk whether the hold is stale (`hold`, read only) and forgets it on this device only on its yes. Records nothing. |
| `order.cash-undo` | Order card (key: the order id), while the cash is held | Undoes it, sending nothing. |
| `order.claim-not-found` | Same card | Asks, on the Sheet, whether to answer that claim Not found. |
| `order.claim-received` | Order card (key: the order id), one for each claim waiting (key: the claim's moment) | Asks, on the Sheet, whether to confirm the money they say they sent. |
| `order.decline` | Order card (key: the order id), placed | Asks on a sheet, with a reason, then declines the order. The tile picked sends its key as `why`, typed words send `own` (18 Dec 2026, Wave 1 W1-B). |
| `order.cancel-rest` | An agreed or ready order with goods out and some left | Asks, then closes the order at what was handed over, as Finish at fewer units does; anything paid above it opens as a refund. |
| `order.fee` | Order card (key: the order id), placed for delivery | The delivery charge, one select beside Goods (22 Oct 2026): Choose (nothing chosen, nothing sent), 0, 10, 15 or Other. A choice reads the figures again. |
| `order.fee-other-amount` | Order card (key: the order id), placed for delivery | His own delivery charge,, shown once Other is chosen. |
| `order.fee-distance` | Order card (key: the order id), placed for delivery | Charge by distance (19 Dec 2026; one way, and half as much again at peak, since 29 Dec 2026): reads where his phone is, once and fresh (else his filed base), measures by road to their spot, filed place or area, and fills Other with `stmt/fee.js`'s charge, to 0.50. The card does it by itself from his own location, so the tap measures again. Its line says the distance and the rate, never a point; nothing is sent until Agree. |
| `order.window-day` | Order card (key: the order id), placed for delivery (31 Dec 2026) | When: theirs first (ASAP, or the hour they chose), then each day ahead; a day takes its first open hour with room. |
| `order.window` | Same, beside the day | Hour: that day's hours, each saying how many deliveries it holds and which are full; a choice other than theirs goes to them for their yes. |
| `order.handed` | Order card (key: the order id), ready | Records the handover of every unit left (the full quantity). Part of them, or a finish at fewer, is the Change sheet's. |
| `order.handpaid` | Order card (key: the order id), Ready with nothing handed over yet, told or not, and money owed, as Paid is offered, and not an order whose first handover would move its row's day (19 Dec 2026, his pick of the redundant steps review) | Handed over and paid, X: holds every unit and exactly what the order owes ten seconds with its Undo, as Paid's cash is, then sends both to the Desk's one road (`handpaid`), which books one row that settles the order and wakes them once, Order complete. Any other figure is Handed over, then Paid. |
| `order.paid` | Order card (key: the order id), Ready with every unit out and money owed, no claim of theirs waiting, no cash held, not an older sale, not written off, no stage offered again (11 Dec 2026, his word) | Paid, the stage's one pill: opens the Paid sheet (Paid in cash). |
| `order.paid-amount` | The Paid sheet (key: the order id) | Cash received, from nought, filled with what is owed (goods and delivery less what is paid, their credit and what they say they sent). The line under it says a part payment and what is left after it, the balance or paid in full, or too much and the refund to them it opens; Record holds the cash ten seconds with its Undo and sends it as `cash`, as the Change sheet's Cash does. 0, or a first Record after what it owes moved, is refused in the Sheet's foot, which stays (the figure filled afresh unless he typed his own). |
| `order.no-reply` | Open chat while its box answers an order (key: the order id; on the order card until 17 Dec 2026; the tick circle in the chat's head since 21 Dec 2026) | Records that no reply is needed on every conversation of theirs that waits, this order first. |
| `order.messages` | Order card's Messages row (key: the order id), 17 Dec 2026 | Opens the customer's chat in Customers > Messages with its box on this order: their last line, or No messages yet, says what waits. The card holds no box of its own. |
| `order.open` | A row of the list in Orders (key: the order id) | Opens that order's card beside the list from 860px, in its place below it. Reads nothing. |
| `order.back` | The pill All orders over an open order or claim, below 960px (16 Nov 2026, the move to Ambient; `data-back` orders; hidden where the two panes stand side by side) | Closes the open order, as the Orders tab does, and returns to the list. Sends nothing. |
| `claim.back` | The pill All payments over an open claim's card, below 960px (16 Nov 2026; `data-back` claims) | Closes the claim's card and shows the list again. Reads nothing. |
| `order.move` | The pill on a row of the list in Orders (key: the order id), 25 Oct 2026 | The stage's move. Withdraw, Ready (to deliver), Handed (the order's units) and Received (one payment) ask once under the row; Agree, a collection's Ready, two payments and Message (its Answer open) open the order; Paid (11 Dec 2026: Ready, every unit out, money owed, not an older sale, which keeps Message) opens the order and its Paid sheet. |
| `order.move-yes` | Under a row that asks (key: the order id) | Sends what the order card sends for that move: withdraw, move to ready by delivery, handed, received, each under its own request id. |
| `order.move-no` | Under a row that asks (key: the order id) | Not now: takes the ask away and sends nothing. |
| `order.qty` | Order card (key: the order id), placed | The units, as the order is to be agreed (18 Nov 2026, Order change version 3); a changed size with no price typed refills the goods at their price for it. |
| `order.mode` | Order card (key: the order id), placed | The way, collect or deliver, as the order is to be agreed (18 Nov 2026, Order change version 3); either change goes to them for their yes. |
| `order.ready-collect` | Order card (key: the order id), acknowledged | Marks the order ready to collect. |
| `order.point` | The sheet Ready to collect and Change point ask on, one for each of his points (key: the point code); Ready to collect asks only with two points or more, and with one it sends that point in the tap (19 Dec 2026) | Chooses that point: the order is marked ready to collect there, or moved to it. |
| `order.ready-deliver` | Order card (key: the order id), acknowledged | Marks the order ready to deliver. |
| `order.reason` | The sheet a Decline or a Cancel asks on (key: the order id) | The reason sent to the customer, in his words. |
| `order.reason-place` | Same sheet, an order to be delivered | Picks the place line as the reason. |
| `order.reason-price` | Same sheet | Picks the price line as the reason. |
| `order.reply` | Open chat while its box answers an order (key: the order id; on the order card until 17 Dec 2026) | Sends the reply on that order. |
| `order.reply-text` | Open chat while its box answers an order (key: the order id; on the order card until 17 Dec 2026) | The reply to the customer. |
| `order.reread` | Order card (key: the order id), placed or with a rejected pending row, after a read that failed, and on a placed order from the moment its total or charge is edited until the figures are read | Reads the figures again. |
| `order.send-yes` | Order card (key: the order id), once its figures are read, when they raise the price or change the window | Sends it to them for their yes instead. |
| `order.total` | Order card (key: the order id), placed | The order total,; finishing a change reads the figures again. |
| `order.withdraw-offer` | Order card (key: the order id), with an offer out | Withdraws the offer. |
| `part.customers.accounts` | The strip under Customers (tab: Accounts) | Shows the accounts: the list, and the card of the one he opens. |
| `part.customers.messages` | The strip under Customers (tab: Messages) | Shows the account conversations, reading the threads. |
| `part.customers.associates` | The strip under Customers (tab: Associates) | Shows the associates' report card, reading it once. |
| `part.needs.todo` | The head under Needs you (tab: To do, with its count; 22 Nov 2026, the place head, his answer 1) | Shows the To do group: his own work. Reads nothing; the address is `#needs`. |
| `part.needs.pending` | The head under Needs you (tab: Pending, with its count) | Shows the Pending group: what the customer owes or must answer. Reads nothing; address `#needs/pending`. |
| `part.needs.fyi` | The head under Needs you (tab: FYI, with its count) | Shows the FYI group: notices with nothing to tap. Reads nothing; address `#needs/fyi`. |
| `part.orders.todo` | The Segment under Orders (tab: To do, with its count) | Shows every order that waits on him: a placed one, a payment they say they sent, a stage he rejected, a question of theirs, a request to send again. |
| `part.orders.open` | The Segment under Orders (tab: Open) | Shows the live orders that wait on nothing, each under the head of its next step (`STEPS`), and every row of the book with them. |
| `part.orders.done` | The Segment under Orders (tab: Done) | Shows the orders handed over and closed, a month to a head. |
| `part.orders.ended` | The Segment under Orders (tab: Ended) | Shows the declined, cancelled and written-off orders that wait on nothing, a month to a head. |
| `bar.ledger` | Every place's hero, Ledger check, beside Approve (Orders' alone on a phone), with a tick while the Desk's last tie-out was clean and the count of differences while it was not | Goes to Orders > Ledger check (`#orders/ledger`), the mini ledger: Open orders, Pending orders, the latest 20 orders and Check now. It runs no check itself. |
| `shop.back` | Settings, the head of each part's page | Returns to Settings' list. |
| `shop.rare` | Settings' list, Rarely used (27 Dec 2026) | Opens and shuts the fold that holds Calendar, Group orders, Pricing and Practice. Reads and sends nothing; each address opens its part as before. |
| `part.shop.hours` | Settings' list, Shop hours | Shows the shop held for now, the week and its dated days, reading the hours and the points. |
| `part.shop.points` | Settings' list, Collection points | Shows the collection points, reading them. |
| `part.shop.seen` | Settings' list, What customers see | Shows maintenance, the books customers see, whether they see him here, and the staff's day, reading each. |
| `part.shop.help` | Settings' list, Their help | Shows the customer's four answers, read only, reading nothing. |
| `part.shop.market` | Settings' list, Market | Shows the market move, its switch, the Median points and the re-anchor form, reading the catalogue (11 Nov 2026, the price band version 2); under the points, on a book that aligns, the Align list (21 Dec 2026): each customer's Their % read off their newest order, a tick a customer (`market.align-pick`, key: the code), Tick all (`market.align-all`) and one Send (`market.align-send`) that posts one tier-set of the ticked codes for Approve; while the readings trail a booking the moves are drawn to read, with no tick and no Send. Mechanism: `docs/DESK.md`, Align. |
| `part.shop.calendar` | Settings' list, Calendar | Shows his calendar of marks and the form that adds one, reading the Counter's list (13 Nov 2026, the price band version 3). |
| `calendar.name` | Shop > Calendar, Add a mark | The mark's name, 2 to 30 characters. |
| `calendar.from` | Shop > Calendar, Add a mark | The mark's first day. |
| `calendar.to` | Shop > Calendar, Add a mark | The mark's last day, on or after the first and within a year of today. |
| `calendar.add` | Shop > Calendar, Add a mark | Adds the mark at once (`POST /all/maker/calendar {add}`); nothing waits under Approve, since a mark prices nothing. |
| `calendar.remove` | Shop > Calendar, a mark's row | Removes that mark at once (`POST /all/maker/calendar {remove: id}`). |
| `part.shop.notice` | Settings' list, Notice | Shows the notice, reading it. |
| `part.shop.group` | The strip under Settings (tab: Group orders; under Orders' More until 18 Nov 2026, and `#orders/group` still lands here) | Shows the group orders, reading them. |
| `part.shop.pricing` | The strip under Settings (tab: Pricing), 06 Dec 2026 (Vendors part 8; Record's Pricing part, and `#record/pricing` lands here) | Shows the two forms that were Record's Pricing part, one row each, reading nothing. |
| `shop.sizes` | Settings > Pricing, Printed sizes | Opens the Printed sizes form in the forms' sheet. Sends nothing itself. |
| `shop.reminders` | Settings > Pricing, Desk reminders | Opens the Desk reminders form in the forms' sheet. Sends nothing itself. |
| `part.shop.practice` | Settings' list, Practice | Shows the two practice accounts. |
| `part.shop.device` | Settings' list, This device | Shows this device's unlock and its notifications, reading nothing. |
| `shop.theme` | Settings' list, Theme (27 Dec 2026) | Opens the theme's sheet over the list, on what is set now: four colours, Light, Dark or System, and Done, which keeps it on this device and at `/all/look`. The sheet's own controls are `engine/look.mjs`'s, on every surface alike. |
| `points.add` | Collection points, New point, Add point | Adds the point typed to the list, unsaved. |
| `points.code` | Collection points | The point code: one capital letter and one or two digits, such as A2. |
| `points.place` | Collection points, New point, Place | Its place: words searched on OpenStreetMap as he types, a Google Maps, Waze or Apple Maps link (a short one opened on the Worker), or two figures. |
| `points.found` | Collection points, under Place (key: its row) | A place the search found: puts its point in Place and names it under the list. |
| `points.here` | Collection points, under Place | Use my location: this phone's point, read once and fresh, put in Place as two figures (4 Nov 2026, one place field on every surface). |
| `points.remove` | Collection points (key: the point code) | Takes the point off the list, unsaved. |
| `points.save` | Collection points | Saves the list. |
| `pool.close` | Group order card (key: the pool id) | Closes it and sends each joined order for acknowledgement, or sends the ones left again. |
| `pool.closes-on` | Group orders | The day it closes, optional. |
| `pool.open` | Group orders | Opens the group order. |
| `pool.product` | Group orders | The product the group order is for. |
| `pool.size` | Group orders | The size each joiner takes, in units. |
| `pool.target` | Group orders | The target, in units. |
| `queue.details` | Server-held entry card (key: the entry id) | Opens the entry's reference, when it was sent and its state, as a list of names and values. |
| `queue.withdraw` | Server-held entry card (key: the entry id) | Withdraws the uploaded entry, or finishes a withdrawal begun. |
| `record.add-id.drift` | New customer sheet (New vendor when its Role is Vendor; from Customers' list or Vendors' list), one for each book with a Median Price (key: the book) | The starting % (18 Nov 2026, his word): a slider over the book's own range in steps of 5, a preset's name said where it rests on one; disabled while it is not set. |
| `record.add-id.drift-on` | New customer sheet (New vendor when its Role is Vendor; from Customers' list or Vendors' list), one for each book with a Median Price (key: the book) | Set a starting %: a switch, off for Not set. |
| `record.add-id.link` | New customer sheet (New vendor when its Role is Vendor; from Customers' list or Vendors' list) | The one place field: words searched on OpenStreetMap, a Google Maps, Waze or Apple Maps link, or two figures, read on this device (a short link opened on the Worker). |
| `record.add-id.link.here` | New customer sheet (New vendor when its Role is Vendor; from Customers' list or Vendors' list), under the map link | Use my location: this phone's point put in the field as two figures. |
| `record.add-id.name` | New customer sheet (New vendor when its Role is Vendor; from Customers' list or Vendors' list) | The name, which never leaves this device in the clear. |
| `record.add-id.parent` | New customer sheet (New vendor when its Role is Vendor; from Customers' list or Vendors' list) | The parent or associate, for a downstream buyer or a resale account. |
| `record.add-id.place` | New customer sheet (New vendor when its Role is Vendor; from Customers' list or Vendors' list) | The locality, from the official list. |
| `record.add-id.role` | New customer sheet (New vendor when its Role is Vendor; from Customers' list or Vendors' list) | Customer, Vendor, Associate who resells, Associate who introduces, Customer of an associate or Associate’s resale account (the stored kind of Vendor stays supplier). |
| `record.add-id.send` | New customer sheet (New vendor when its Role is Vendor; from Customers' list or Vendors' list) | Encrypts on this device and sends the ID for review. |
| `record.amend-id.link` | Name or place sheet (from the end group of an account card or a vendor page) | The one place field: a search, a Google Maps, Waze or Apple Maps link, or two figures. |
| `record.amend-id.link.here` | Name or place sheet (from the end group of an account card or a vendor page), under the map link | Use my location: this phone's point put in the field as two figures. |
| `record.amend-id.name` | Name or place sheet (from the end group of an account card or a vendor page) | The new name, kept on this device. |
| `record.amend-id.party` | Name or place sheet (from the end group of an account card or a vendor page) | The party to re-key. |
| `record.amend-id.place` | Name or place sheet (from the end group of an account card or a vendor page) | The new locality. |
| `record.amend-id.send` | Name or place sheet (from the end group of an account card or a vendor page) | Encrypts on this device and sends the re-key for review. |
| `record.amend.add-change` | Correct a row sheet (from Other fields in Change a row) | Adds that field change to the request. |
| `record.amend.cash` | Correct a row sheet (from Other fields in Change a row) | The amount moved. |
| `record.amend.clear-field` | Correct a row sheet (from Other fields in Change a row) | Clears an optional field in the request. |
| `record.amend.date` | Correct a row sheet (from Other fields in Change a row) | The day recorded. |
| `record.amend.field` | Correct a row sheet (from Other fields in Change a row) | The field a Correction changes. Never cash, Settled amount or units handed over: those change in Change a row (a payment or a handover adds, Undo takes back, a lot's cash is set lower in Change a row with the cash it was read with), and the Desk refuses them on this road (25 Nov 2026, his answers). A lot's units received stay here, a lot having no Undo, and go with the units the row was read with (`expect {receivedQty}`, read as `poRecvUnits` reads them: a lot stored with none has received its whole qty unless in transit, so a clear is refused), which the Desk, the drafter, the fold's plan and the writer check, so a Receipt approved while it waits refuses it, and the Desk holds it while a Receipt waits on the lot, and a Receipt while it waits (`makerAmendmentRoom`; engine/expect.mjs `recvOf`, 25 Nov 2026). A lot paid in full with no cash figure keeps what it paid as its cash when its price moves, either way, and keeps its paid day; the payment that makes a lot paid in full again stamps that day (engine/apply.mjs). |
| `record.amend.kind` | Correct a row sheet (from Other fields in Change a row) | Correction, Fulfilment or Cancellation (a lot's payment, receipt and default are not offered here: they are the purchase card's Money paid, Goods received and Never delivered; since Part 8, 06 Dec 2026). |
| `record.amend.row` | Correct a row sheet (from Other fields in Change a row) | The ledger row. |
| `record.amend.send` | Correct a row sheet (from Other fields in Change a row) | Sends the amendment for review. |
| `record.amend.units` | Correct a row sheet (from Other fields in Change a row) | The units moved. |
| `record.amend.value` | Correct a row sheet (from Other fields in Change a row) | The value it is set to. |
| `record.appoint.customer` | Make an associate sheet (from Give and set on a customer's card) | The existing customer. |
| `record.appoint.role` | Make an associate sheet (from Give and set on a customer's card) | The appointment role. |
| `record.appoint.send` | Make an associate sheet (from Give and set on a customer's card) | Sends the appointment for review. |
| `record.count.book` | Stock count sheet (from Count the shelf on Needs you) | The book counted. |
| `record.count.date` | Stock count sheet (from Count the shelf on Needs you) | The day counted. |
| `record.count.send` | Stock count sheet (from Count the shelf on Needs you) | Records the count. |
| `record.count.units` | Stock count sheet (from Count the shelf on Needs you) | The units counted. |
| `record.form-back` | The head of the forms' sheet (the circle named Close) | Closes the sheet and gives focus back to the row that opened it. Nothing typed is lost: the form is the node it was and is shown again as it was. |
| `record.nonrev.book` | Units out form (from Units out, no sale under Stock by book) | The book. |
| `record.nonrev.date` | Units out form (from Units out, no sale under Stock by book) | The day the units left, today or earlier (`max` today). |
| `record.nonrev.note` | Units out form (from Units out, no sale under Stock by book) | What it was (own use, a sample, spillage, a short delivery), 300 characters at most, read against the vault on this phone before anything leaves or is kept. |
| `record.nonrev.send` | Units out form (from Units out, no sale under Stock by book) | Sends `POST /all/maker/inputs/nonrev` `{at, product, date, kg, note}` for review, a loss with the one word non-revenue; nothing takes it back here. |
| `record.nonrev.units` | Units out form (from Units out, no sale under Stock by book) | The units. |
| `record.gift.book` | Gift sheet (from Give and set on a customer's card) | The book. |
| `record.gift.date` | Gift sheet (from Give and set on a customer's card) | The date. |
| `record.gift.handover` | Gift sheet (from Give and set on a customer's card) | Not stated, collected or delivered. |
| `record.gift.party` | Gift sheet (from Give and set on a customer's card) | The party. |
| `record.gift.send` | Gift sheet (from Give and set on a customer's card) | Sends the gift for review. |
| `record.gift.units` | Gift sheet (from Give and set on a customer's card) | The units. |
| `record.house.book` | Printed sizes sheet (from Settings, Pricing) | The book. |
| `record.house.send` | Printed sizes sheet (from Settings, Pricing) | Sends the sizes for review. |
| `record.house.size` | Printed sizes sheet (from Settings, Pricing; key: the size) | Ticks a size tile the board prints. |
| `record.loan.amount` | Loan sheet (from Lend or borrow on an account card or a vendor page) | The units or amount. |
| `record.loan.book` | Loan sheet (from Lend or borrow on an account card or a vendor page) | The book, for an in-kind loan. |
| `record.loan.date` | Loan sheet (from Lend or borrow on an account card or a vendor page) | The date. |
| `record.loan.direction` | Loan sheet (from Lend or borrow on an account card or a vendor page) | Borrow or lend. |
| `record.loan.form` | Loan sheet (from Lend or borrow on an account card or a vendor page) | In kind or cash. |
| `record.loan.party` | Loan sheet (from Lend or borrow on an account card or a vendor page) | The party. |
| `record.loan.send` | Loan sheet (from Lend or borrow on an account card or a vendor page) | Sends the loan for review. |
| `record.offset.date` | Offsets sheet (from Give and set on a customer's card) | The date. |
| `record.offset.send` | Offsets sheet (from Give and set on a customer's card), one for each offer (key: the row id) | Sends that offset for review. |
| `record.place.link` | Map point sheet (from the end group of an account card or a vendor page) | The one place field for a new point: a search, a map link, or two figures. |
| `record.place.link.here` | Map point sheet (from the end group of an account card or a vendor page), under the map link | Use my location: this phone's point put in the field as two figures. |
| `record.place.locality` | Map point sheet (from the end group of an account card or a vendor page) | The locality. |
| `record.place.party` | Map point sheet (from the end group of an account card or a vendor page) | The party with a filed point. |
| `record.place.send` | Map point sheet (from the end group of an account card or a vendor page) | Queues the placement. |
| `record.queue-toggle` | Orders > Approve, the summary of the server-held queue, which is shut until it is tapped and carries its count | Opens or shuts the queue of entries the server holds. |
| `record.redeem.date` | Rewards sheet (from Give and set on a customer's card) | The date. |
| `record.redeem.read` | Rewards sheet (from Give and set on a customer's card) | Reads the reward offers again. |
| `record.redeem.send` | Rewards sheet (from Give and set on a customer's card), one for each holder (key: data-reward-holder) | Redeems or offsets that holder's reward for review. |
| `record.repay.by` | Repayment sheet, Paid with (key: cash or sales), 21 Dec 2026 | Cash, or Their sales for a cash loan to an associate or a partner: the clearing moves no cash and takes no more than their margin has earned at three for one owed. |
| `record.repay.amount` | Repayment sheet (from a loan's row on an account card or a vendor page) | The amount. |
| `record.repay.date` | Repayment sheet (from a loan's row on an account card or a vendor page) | The date. |
| `record.repay.loan` | Repayment sheet (from a loan's row on an account card or a vendor page) | The open loan. |
| `record.repay.send` | Repayment sheet (from a loan's row on an account card or a vendor page) | Sends the repayment for review. |
| `record.retained.cancel` | The forms' sheet, an unsent entry's card above its own form (or in Unsent, for a route with no form) | Cancels the retained request on this device. |
| `record.retained.open` | The forms' sheet and Unsent, an unsent entry's card (key: its route's last word) | Opens or shuts the card: the sentence, the one unlock where it holds a name or place, Update and send and Discard. Sends nothing. |
| `record.retained.retry` | The forms' sheet, an unsent entry's card above its own form (or in Unsent, for a route with no form) | Sends the retained request unchanged. |
| `record.retained.review` | The forms' sheet, an unsent entry's card above its own form (or in Unsent, for a route with no form) | Starts a new request on the vault as it stands. |
| `record.retry` | The forms' sheet, when the Desk could not be read | Reads the inputs again. |
| `record.revive.date` | Reopen an order sheet (from Reopen the order on a cancelled row or a cancelled purchase) | The day recorded. |
| `record.revive.row` | Reopen an order sheet (from Reopen the order on a cancelled row or a cancelled purchase) | The cancelled row. |
| `record.revive.send` | Reopen an order sheet (from Reopen the order on a cancelled row or a cancelled purchase) | Sends the revival for review. |
| `record.tip.for` | Desk reminders sheet (from Settings, Pricing or a Noticed card's Hide) | How long: seven or thirty days, or dismiss. |
| `record.tip.send` | Desk reminders sheet (from Settings, Pricing or a Noticed card's Hide) | Hushes the tip. |
| `record.tip.tip` | Desk reminders sheet (from Settings, Pricing or a Noticed card's Hide) | The tip to hush. |
| `week.target.open` | Needs you, the week's card, its head: Set target | Opens the Weekly target sheet. Sends nothing itself. |
| `week.target.book` | Weekly target sheet | The book the target is for, or All books (18 Dec 2026, Wave 1 W1-C). |
| `week.target.rm` | Weekly target sheet | The weekly gross margin ; blank clears it. |
| `week.target.save` | Weekly target sheet | Saves the target in the Desk's KV, approving nothing. |
| `week.figures` | Needs you, the week's card, under its chart: The figures | Opens or shuts the eight weeks' table. Sends nothing. |
| `turned.each` | Needs you, the Turned away card: Each order, newest first | Opens or shuts the orders turned away. Sends nothing. |
| `cash.plan.open` | Needs you, the Next 30 days card, its head: Set figures | Opens the Your figures sheet. Sends nothing itself. |
| `cash.plan.cash` | Your figures sheet | Cash today; blank clears it. |
| `cash.plan.run` | Your figures sheet | Running costs a month; blank clears them. |
| `cash.plan.loan` | Your figures sheet, while a cash loan is open | The loan to give a day. |
| `cash.plan.loan-day` | Your figures sheet, while a cash loan is open | The day that loan moves; blank clears it. |
| `cash.plan.save` | Your figures sheet | Saves his figures in the Desk's KV, approving nothing. |
| `cash.days` | Needs you, the Next 30 days card: Each day that moves money | Opens or shuts the days' table. Sends nothing. |
| `record.trade.add-book` | Log a purchase sheet (from Vendors' list or a vendor's page) | Adds another book to the same purchase (its own units, price, paid now, goods received now and Expected). |
| `record.trade.associate` | Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | The associate. |
| `record.trade.book` | Log a purchase sheet (from Vendors' list or a vendor's page); Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | The book. |
| `record.trade.cash` | Log a purchase sheet (Paid now, amount; from Vendors' list or a vendor's page); Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | The cash recorded,. With a row open, more than the book holds goes as a Fulfilment of the difference; less is refused on a sale (Undo under History) and, on a purchase lot, asked first and sent as a Correction of `cash`, which the Desk holds while money is on its way to the lot (`makerAmendmentRoom`, 25 Nov 2026). |
| `record.trade.cover` | Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | Takes the reward cover offered on this book. |
| `record.trade.cover-retry` | Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | Reads the cover again after a failed read. |
| `record.trade.date` | Log a purchase sheet (Ordered on; from Vendors' list or a vendor's page); Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | The date. |
| `record.trade.delivery` | Log a purchase sheet (Freight, amount; from Vendors' list or a vendor's page); Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | The delivery charge, or the freight on a purchase. |
| `record.trade.direction` | Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | Sale or purchase. |
| `record.trade.end-customer` | Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | The end customer on an R2 sale, optional. |
| `record.trade.expected` | Log a purchase sheet (from Vendors' list or a vendor's page) | Expected: the day the goods are expected, optional; drawn only while goods received now is less than the units, and sent as `expectedOn` (left out when empty or hidden). |
| `record.trade.extra-book` | Log a purchase sheet (from Vendors' list or a vendor's page), an extra book (key: extra<n>) | The extra book. |
| `record.trade.extra-cash` | Log a purchase sheet (from Vendors' list or a vendor's page), an extra book (key: extra<n>) | Its paid now,. |
| `record.trade.extra-expected` | Log a purchase sheet (from Vendors' list or a vendor's page), an extra book (key: extra<n>) | Its Expected day, drawn while its goods received now is less than its units. |
| `record.trade.extra-moved` | Log a purchase sheet (from Vendors' list or a vendor's page), an extra book (key: extra<n>) | Its goods received now. |
| `record.trade.extra-moved.down` | Log a purchase sheet (from Vendors' list or a vendor's page), an extra book (key: extra<n>) | Steps its goods received now one size down. |
| `record.trade.extra-moved.up` | Log a purchase sheet (from Vendors' list or a vendor's page), an extra book (key: extra<n>) | Steps its goods received now one size up. |
| `record.trade.extra-total` | Log a purchase sheet (from Vendors' list or a vendor's page), an extra book (key: extra<n>) | Its goods total,. |
| `record.trade.extra-units` | Log a purchase sheet (from Vendors' list or a vendor's page), an extra book (key: extra<n>) | Its units. |
| `record.trade.extra-units.down` | Log a purchase sheet (from Vendors' list or a vendor's page), an extra book (key: extra<n>) | Steps its units one size down. |
| `record.trade.extra-units.up` | Log a purchase sheet (from Vendors' list or a vendor's page), an extra book (key: extra<n>) | Steps its units one size up. |
| `record.trade.handover` | Log a purchase sheet (from Vendors' list or a vendor's page); Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | Collected or delivered. |
| `record.trade.moved` | Log a purchase sheet (Goods received now; from Vendors' list or a vendor's page); Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | The units moved. |
| `record.trade.moved.down` | Log a purchase sheet (from Vendors' list or a vendor's page); Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | Steps the units moved one size down. |
| `record.trade.moved.up` | Log a purchase sheet (from Vendors' list or a vendor's page); Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | Steps the units moved one size up. |
| `record.trade.party` | Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | The party. |
| `record.trade.remove-book` | Log a purchase sheet (from Vendors' list or a vendor's page), an extra book (key: extra<n>) | Removes the extra book. |
| `record.trade.send` | Log a purchase sheet (from Vendors' list or a vendor's page); Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | In Change a row it is Record the change, which sends what differs as a Correction and what moved since as a Fulfilment, or Reopen this sale on a cancelled row; with no row chosen it sends nothing and says to choose one (Part 8, 06 Dec 2026: the form starts no entry). In the Log a purchase sheet it is Send: posts `/all/maker/inputs/purchase`, kept on the phone until the Desk confirms it. |
| `record.trade.edit` | Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | Row: a recorded row, which fills the form to change it (27 Oct 2026; since Part 8 its first choice is Choose a row, which starts nothing, a new purchase being Log a purchase and a new sale Order for them). The row is read again as it opens, and filled again if it moved since the page opened while nothing has been typed; Change a row reads it again before sending and sends nothing on a row that moved, and its Fulfilment names the paid and moved figures it was worked out on (`expect {cash, movedUnits}`), which the Desk refuses on a row that moved, a kept retry included (`makerFreshRows`, `makerLedgerAmendment`; his answer "Re-read rows", 25 Nov 2026). Correct a row reads its row again when one is chosen or opened from Needs you. |
| `record.trade.find` | Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | Find: narrows Row to the rows whose reference, code, book or date holds what is typed, says how many, and opens a reference typed whole or the one row left (25 Nov 2026). |
| `record.trade.other` | Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | Other fields, with a row open: opens Correct a row on it, at a Correction. |
| `record.trade.cancel` | Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | Cancel this sale, with a row open; asks once, then sends a Cancellation. |
| `ledger.open` | Orders > Ledger | A row's reference: opens the row in Change a row, in the forms' sheet. |
| `record.trade.stream` | Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | No associate, R2 resell or R3 refer. |
| `record.trade.total` | Log a purchase sheet (Price, amount; from Vendors' list or a vendor's page); Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | The goods total,. |
| `record.trade.units` | Log a purchase sheet (from Vendors' list or a vendor's page); Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | The units. |
| `record.trade.units.down` | Log a purchase sheet (from Vendors' list or a vendor's page); Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | Steps the units one size down. |
| `record.trade.units.up` | Log a purchase sheet (from Vendors' list or a vendor's page); Change a row sheet (from Orders > Ledger, an owed card or a purchase's Other fields) | Steps the units one size up. |
| `refusal.details` | Under any refusal the Counter or the Desk gave in its own words | Opens the server's own words under the plain sentence. |
| `row.proposed` | Any card showing a row, one for each (key: the row's id, or preview) | Opens the row's reference (a Desk row's) and its figures as a list of names and values, never JSON. |
| `row.details` | A row of the book as an order under Orders (key: row:<rid>) | Opens the row and its day, and the order of several books it rides on. |
| `row.hand-units` | A row of the book as an order (key: the row) | The units to hand over; what is left by default, fewer for a part. |
| `row.handover` | A row of the book as an order (key: the row) | Sends a handover of those units through the ledger-amend input (`/all/maker/inputs/ledger-amend`), a Fulfilment for approval. |
| `row.pay-amount` | A row of the book as an order (key: the row) | What they paid, cash or bank,; what is owed by default. |
| `row.pay` | A row of the book as an order (key: the row) | Sends the payment through the ledger-amend input (`/all/maker/inputs/ledger-amend`), a Fulfilment for approval. |
| `row.cancel-rest` | A row of the book as an order with goods out and some left (key: the row) | Asks, then sends one Correction closing it at what was handed over, at the Desk's figure for that; anything paid above it opens as a refund. |
| `row.change-units` | A row of the book as an order (key: the row) | The order's units, to change. |
| `row.change-total` | A row of the book as an order (key: the row) | The goods' price, to change. |
| `row.change-delivery` | A row of the book as an order not on a trip (key: the row) | The delivery charge, to change; a trip's is changed by hand. |
| `row.change` | A row of the book as an order (key: the row) | Sends what changed as one Correction for approval. |
| `row.cancel` | A row of the book as an order, nothing handed over (key: the row) | Asks, then sends a Cancellation for approval; anything paid opens as a refund. |
| `ledger.tieout` | Orders > Ledger, under Order and book | Check now: asks the Desk to tie every site order to its row again, and shows what it found. |
| `orders.more` | Under Done or Ended, past fifty orders (key: the stage) | Shows fifty more. |
| `orders.find` | Orders, the find field at the head of the list, 06 Dec 2026 (Vendors part 7) | Finds an order by a code on either side, a customer's or a vendor's, case and spaces aside. Reads nothing. |
| `orders.side.menu` | Show, the pull-down beside Orders' find field | Opens or shuts the menu of sides. Reads and sends nothing. |
| `orders.side-all` | Orders, the Show menu | Shows both sides, counted for the part in view. |
| `orders.side-sales` | Orders, the Show menu | Shows the sales alone, counted for the part in view. |
| `orders.side-purchases` | Orders, the Show menu | Shows the purchases alone, counted for the part in view. |
| `trip.details` | An order of several books, or a buyer's same-day rows, under Orders (key: trip:<id> or day:<rows>) | Opens the order's id, day and rows. |
| `trip.hand-units` | An order of several books (key: the row) | The units of that line to hand over; full by default, fewer for a part. |
| `trip.handover` | An order of several books (key: the trip) | Sends one handover a line through the ledger-amend input, each line its own request; a line the Desk refuses holds only itself. |
| `trip.join` | A buyer's same-day rows with no trip (key: their rows) | These are one order: one Correction a row setting one trip, the delivery left on its row. |
| `trip.pay` | An order of several books, once the split is read (key: the trip) | Sends the payment with the split he was shown; the Desk refuses it whole if the split moved or a share is past what its row can take. |
| `trip.pay-amount` | An order of several books (key: the trip) | What they paid for the order, cash or bank,. |
| `trip.pay-split` | An order of several books (key: the trip) | Asks the Desk to split the payment oldest first, and shows the split. |
| `undo.history` | An agreed order's card, each line of an order of several books, and Correct a row (key: order:<id>, line:<row> or row:<row>) | Reads the sale's History from the Desk, its booked moves newest first (plan 4). Once read, the newest move carries Undo, when nothing waits on the row: it asks on the page's Sheet, with Now and After, then sends the undo, a Correction naming the step, or a site order's own restate for a change of its terms. |
| `undo.fold` | The same cards, the head of their History fold, What happened, step by step (key: as `undo.history`) | Opens or shuts the fold, the customer order screen's own; opening it the first time reads the History, as `undo.history` does. |
| `unsent.open` | The banner over every place, while an entry waits unconfirmed on this phone | Opens the form of the oldest such entry in the forms' sheet, its Unsent entry section above the form; with entries for more than one home it goes to Needs you, where each has its own card. |
| `vault.bio` | The one unlock's Sheet | Use face or fingerprint: asks the owner's admin account's Counter passkey and opens the vault on the password it unseals; while turning it on, Save face or fingerprint seals the password under it. |
| `vault.cancel` | The one unlock's Sheet | Closes it and sends nothing; whatever was typed is cleared. |
| `vault.show` | The one unlock's Sheet, in the password's box | The eye: shows what was typed, and hides it again. Sends nothing; the Sheet hides it as it closes. |
| `vault.close` | Same Sheet | Closes it, as Not now does. |
| `vault.lock` | Shop, This device, Names and places, once open; a claim card's slip, once drawn (key: the username and claim id) | Locks the one unlock: every key, name, place and slip picture is let go. |
| `vault.open` | The one unlock's Sheet | Opens the names, the places and the slip key together on the password typed. |
| `vault.passphrase` | Same Sheet | The password for names and places, typed on this phone and cleared when read; never kept. |
| `vault.unlock` | Shop, This device, Names and places; Add ID, Amend ID, Place on the map and an unsent name or place while locked; a claim card's slip while locked (key: the username and claim id); the Vault shut notice of the Change sheet's take-back (key `change:<order id>`), of the Reason sheet a one-off amendment asks (key `amend:<order id>`), of Goods received's Note while it has words (key `goods:<rid>`), of the one-off's Reason on a placed order (key `oneoff:<order id>`) and of the Market point's Reason (key `market`) while each has words, and the pill on Approve's shut notice (key `approve`) | Opens the one unlock's Sheet. |
| `view.back` | Bar over an account viewed as them | Takes him back to Accounts. |


### Salt Admin speaks plainly (Phase 3, 12 Oct 2026, the redesign glossary of 11 Oct 2026)

Every word on Salt Admin is the glossary's (`System\Code\Artifacts\counter-redesign\review\fable-review.md` section 5.2): the number first, a plain
noun for a heading, no engine word where a person's word exists (a sale, a purchase, a correction; not SELL, BUY, AMEND). The words live in `stmt/owner.js` and the
owner-only strings of `stmt/page.js`; **nothing is added to `stmt/words.js` and the customer's words are untouched**. Three helpers print a day, a size and a
sum, so no card prints one its own way: `fmtWhen` (a day is `10 Oct 2026`, a moment `10 Oct 2026, 17:20`, Kuala Lumpur, 24 hours, never ISO or UTC),
`units` (`1 unit`, `2.5 units`) and `rm` (`1,234.50`); they are the page's own, so a new card calls them and does not format. How they signed in
names a code once, *Code*, with the road it took (typed in, copied across, scanned at the counter) under its date, and an account's chip says *by code*.

**A refusal is a plain sentence, the server's own words one tap away.** The Counter and the Desk refuse a move in their own words (`stmt/maker.js`,
`src/maker-inputs.js`, `stmt/hours.js`, `src/orders.js`). `refs()` raises the plain sentence as the Error's message, the server's words in `.raw` and the
status and answer in `.status` and `.detail` (the code that reads a twin or a 409 reads those, never the message), and `refusal(node, error, lead, tail)`
draws the sentence with a Details control (act `refusal.details`) that opens the words. **The map is `REFUSALS` in `stmt/owner.js`, between its two marker
comments: the server's sentence to a plain one, for the ones a person can act on.** Any other message, and an answer with no reason, is *The Counter could
not do that. Try again.* with the words behind Details: a refusal is never nothing and never only the server's words. To plain a new message, add one line to
the table; the suite (`test/admin-words.mjs`) walks every message of the map's source list. The page's own refusals (a connection that failed, a sign-in that
ended) are its own sentences and carry no Details. **A note the page keeps in state** (a link that could not be made, a share whose tick did not save, a
tier pinned on a link) holds the Error beside its text (`m.err`, `t.whyErr`, `linkSaid.err`) and is drawn through `withDetails`, so it has Details too; the
text is redrawn from state, so the next tap that clears the note clears them with it.

**A book has no name here: its mark stands alone.** His word of 12 Oct 2026 ("and even the name of the product") took back decision 5 of 11 Oct, which had Salt
Account say the Desk's name beside the mark. Where this page shows a book it draws the book's mark, his letter in it, and no word for it: not the Desk's name
(`salt`, `oil`, `candy`, `rice`) and not the shape (Cube, Droplet, Lozenge, Capsule, Ring). **A reader is told the shape**, as on the customer's page, through
a hidden `.sr` or an `aria-label` (`pshape`), never the product. An order's tile is the mark with *2 units* under it (`bookTile`, the customer's `mtile`), a
heading the mark alone (`pmarkHead`, the associates' report card), a row's Product tag the dot and the mark (`bookTag`), a legend or a field about a book ends in the
mark (a fourth label element, `[words, act, key, book]`), a tile of a form is the mark alone (`bookItem`), and a select, which cannot hold a mark, says the book's
letter in brackets (`optionBook`, `[I] `). A sentence the Desk or the Counter wrote that names a book reads *the book* (`noBook`: whole words, *The book* at a sentence
start, the apps' own names *Salt Admin*, *Salt Counter*, *Salt Command*, *Salt Desk* left alone), and a Details value that is only a book's name is left out. **The
Desk keeps its book names; this page does not.** `test/admin-words.mjs` draws the whole page and fails on any book of `ledger/book.json` PRODUCTS in a word, an aria
name or a title, and on any drawn shape word.

**One word for one thing, on the Desk and here** (18 Oct 2026, his yes). Where the two surfaces name
the same thing, this table is the word; a new card takes its word from here, and a word that differs between them is put to him, never changed unasked.

| Thing | Desk | Salt Admin |
|---|---|---|
| An order placed, not yet answered | Pending | Placed (stage, since 25 Oct 2026) |
| His yes to an order | Accept | Agree (button), Agreed (stage) |
| Goods ready | Ready to deliver, Ready to collect | Ready |
| Goods out | Handed over | Handed over |
| Money in | Received | Received (button), Paid, hand over (step) |
| A drafted row his to decide | Approve, under Order book | Approve, under Orders |
| What waits on him | Waiting on you | Needs you |

**Settled 25 Oct 2026 (his yes to Ask A of the Orders canvas):** the first stage is *Placed*, so *Received* is money in alone on both surfaces.
Still open: his yes is *Accept* on the Desk, *Agree* here.

### Unsent entries say so, and every id and row keeps its detail behind Details (Phase 4c, 12 Oct 2026)

**An entry sent from this phone and not confirmed says so on every place.** `makerButton` keeps a retained send whole in the phone's storage
(`saltMakerPending:<route>`) until the Desk confirms it or he discards it; it used to be found only by opening Record. Now one banner (`#unsentBar`, over every
place, the Action recipe at Soon, act `unsent.open`) says how many (*1 unsent entry*, *3 unsent entries*) and opens them, and each is a Soon card on Needs you under
the Rows chip (key `u:<route>`, counted in the line under the title, who by code when the entry names a customer and *This phone* when it names nobody). Both
sentences are the plan's: *A loan you sent on 10 Oct 2026, 16:00 was not confirmed. Open it to send it again, update it or discard it.*, the day in Kuala Lumpur
time; the entry's own card in the forms' sheet says the same, then *Send it again, or update it first*, or *Send it again, or discard it* where there is nothing to update (a purchase, and an entry of no form of its own that holds no sealed name or place); its figure is an amount, an entry's total or an order's payment, and a loan's or a repayment's amount, which may be units, draws none. **Open goes to the form of the oldest entry in the forms' sheet**
(`unsentOpen`; Record is retired, 06 Dec 2026), where its Unsent entry card stands with Resend, Update and send and Discard. **Both only read the phone's
storage and send nothing**; `makerButton`'s send, its caches and completion hooks, `vaultPendingOk` and `makerBusy` are untouched. A record that will not read is
still one entry he can see and discard. The banner repaints when a place is shown and when an entry is cleared (`makerClear`), the cards at each draw of Needs
you. `test/admin-unsent.mjs`.

**An id is for quoting, not for reading: it stands behind Details.** An order's card no longer carries a grey *Reference* line; a claim's card, a Desk row's card and a
held entry's card each have one Details control, shut, that opens a list of names and values (`detailBox`, the system's plain Ledger list, wrapping a long value):
`order.details` (Reference, Placed, Way), `claim.details` (Reference, Sent, whether a slip is attached, Practice), `row.proposed` (the draft's Reference, then the
row) and `queue.details` (Reference, Sent, State). **A row's Details are never JSON** (`rowPairs`): a name through `rowKey` (the page's `FIELDW`, a few of its own, else
the identifier spaced out), a value through `rowValue` (a size in units, a sum , a day as DD Mon YYYY, a yes as Yes or No, a list on one line, a figure inside a
figure as *Price: 5.00*), and a claim row's flag that is not a sentence is worded the same way. Opening one reads and sends nothing; no request, body or request
id of any card changed. `test/admin-details.mjs`.

**Change the order is a Sheet.** An agreed or ready order's card has one control, Change the order (`order.amend`), in place of the three fields and the Send the change
button down the card. It opens the page's Sheet (`amendOpen`, through `makerAsk`, so the order is restated at its head by its mark, code, size and figure) with Units,
Price (goods) and Delivery as they stand, its one action Send the change and the other Not now. **The action sends what Send the change sent**: `POST /all/maker/orders/<id>/restate`,
only the figures changed, the goods' price with a new size, under the request id that route minted until it lands; nothing changed says *Change a figure first.* in the Sheet's foot (09 Dec 2026: the Sheet stays open, `hold`; the card says it only past the hold, the backstop). What was typed is kept
while the change has not landed (`amendMemo`, forgotten once it has), so a lost reply is opened again as he left it and retried as the same request. `test/maker-amend.mjs`.

### The associate reward on an order (20 Oct 2026)

An order carries one word of the reward, `rwd` in `CUSTOMER_FIELDS`: "cross" from his Accept (the order takes them over to their next reward;
`decideDesk` takes it on the acknowledgement only), "given" from the book's mark on the return leg (terminal), and a mark of null clears a cross.
The page adds "This order brings you over to the next reward. Pay now to receive them together with your reward." (`ow.rwdCross`) beside pay now
while an acknowledged order is still to pay, and on a given order a line "Reward · 1 unit", "No charge", with the product's mark and no amount
(`om.rwd`, `om.rwdFree`). No figure of it, `rwdStep`, `listRM` or `listQty`, travels. Salt Admin's order card draws the Associate reward card under
the Bill (`stmt/owner.js` `rewardCard`): placed off the preview's `reward`, agreed off `GET /all/maker/reward/<ledgerKey>`. The practice accounts
show both (`FIX_VERSION` 13: ex48 crossing, ex05 given).

### The loyalty unit, for a customer (21 Oct 2026)

A customer's card (`card.products[].loyal.next`, sealed at publish by `customerCard`) is a share of one unit and nothing else. Home draws
"Your next reward" (`hr.hLoyal`) for a customer whose card carries it: the mark, "70% of the way to your next unit", the meter, nothing to tap
and no Rewards tab, which stays an associate's. An order that takes them to the next unit carries the same "cross" and "given" as the
associate's (`ow.rwdCross`, `om.rwd`); `rwdLoyal` stays on the book's row. Salt Admin's order card draws This customer under the Bill
(`stmt/owner.js` `customerCard`, in the insight column): the last six rates as a line, a unit now, the highest, how often they order and when the
next is due, the loyalty meter, the note, and the suggested % with its two halves at their median size for 20 units, said only when they are not
paused and on cadence; Use it (`order.customer.use`) sends the suggestion as tier-set for Approve. 0000-0002 is a plain customer with a share of
0.7 and a ready salt order carrying cross (`FIX_VERSION` 14); `accountRecord` and `sealFixture` read the fixture's own `assoc`.

### Live sockets (L2, Speed Wave 2, 21 Oct 2026)

An open page holds one WebSocket to the order book (`GET /live` for a customer, `GET /all/live` for Salt Admin; the hibernation API, so the object sleeps between messages). Both answer 404 with no order book bound, 426 without `Upgrade: websocket` and 403 unless `Origin` is the site's own, all before the book is asked. **Proof is at the handshake**: the customer's page offers the subprotocols `["stmt", <session>]`, the Worker reads that session as every route does (`sessionOfToken`, shared with `sessionUser`) and gives the book only the username, so the book never reads KV for a socket; the 101 echoes `stmt`. Salt Admin's proof is Access plus the exact owner email, as every `/all` road. Caps: 400 sockets, 8 an account (the oldest closed), 4 for the owner. After a move commits the book tells **kinds and ids only** (`order`, `claim`, `thread`, `pool`; the owner also gets `u`) to that account's sockets and the owner's, never another account's; a retry (`again`) and a no-op (`none`) tell nothing, and a socket past its session's life is closed at the next tell. A message from a socket only asks: the ping is answered, any other is a strike, and the third closes it 1008; nothing it sends reaches `run`. Log out, `/devices/signout` and both forms of `/all/signout` call op `unlive`, closing every socket of the account (a live device reconnects with the session it holds). The pages (`liveSocket` in `stmt/page.js`, used by `stmt/owner.js`): on hello the orders, thread, Needs you and Chat polls fall to a minute and stay as the net; an event re-reads once (debounced 250 ms, never two at once); on loss the polls return to 10 s, 2 s and 5 s and the socket is remade after 1, 2, 4 ... 30 s, three attempts without hello stopping until the page is shown; a ping every 45 s needs its pong within 5 s. The test surface keeps its 2 s poll and opens none. CSP stays `connect-src 'self'`. Tests: `test/live-counter.mjs`.

### Salt Admin's polish (26 Dec 2026, his yes to the pictures)

Held sideways, the first head of Accounts, Messages and Vendors is a reader's alone, so one whole row stands over the bar. Under 380px of height the rooms
between the lines are drawn in, and under 340px the title's line goes, the bar naming the place, so the row stands clear on the smallest phone.
The list is `docs/POLISH.md` A1 to A7; checks `test/admin-polish.mjs`.

- **Every place leads with one figure** (`aSay`, `ledeSay`): the sentence it said, its first figure large, and its one or two actions at the end of the line. An answer
  or a part's name is words alone. Orders' Ledger and Approve are the bar's own two, moved beside the figure below 960px (`ordActsPut`), never drawn twice.
- **Rows stand on cards.** A product is its shape on Needs you as on Orders (this changes his answer of 22 Oct 2026, the typed tag, for that list); a party is a round
  thumb of its code's first two letters. An order's second line says what was asked for and how long, whole; only a purchase says its side, and the link says both.
- **An open record is a screen of its own on a phone**: its head is the way back and who it is, and the place's title, parts, lede and filters give way. A placed order
  shows its figures before its steps, since they decide the yes.
- **Settings is a list** (`aSettings`), three groups, a row a part with what it is set to (`shopPaint`), read off what the page holds: the list reads the hours and the
  points and nothing more. `#shop` is the list and a tap on Settings returns to it. Shop hours was split: Collection points, What customers see and Their help are rows.
- **Approve's pill is filled** until Reject is chosen, a new row names its book once, on its line; ticking and Confirm are unchanged.
- **With nothing open the list has the width** (Ambient's `amb-split--alone`), and Needs you's second column holds the glance and the stock (`glancePut`). Nothing opens
  by itself. An upright tablet stands two side by side; a phone held sideways gives the record the screen, as an upright one does.

## Before committing

**Statements carry desk CODES and never a real name.** That is checked, not assumed: the
generator reads only the book and the engine, and neither holds a name. A scan of a full run
against the plaintext directory on 20 Aug found nothing, once `sans-serif` in the font stack
was excluded from the crude substring test that first flagged it, and since 29 Aug the suite's
statements section builds a full run and greps every statement for the seller's vocabulary,
for any other party's code and for the ledger's own notes.

Commit the folder and push. `_passwords.json` is gitignored; confirm `git status` does not
offer it. The `_kv` records are ciphertext and a verifier, and those ARE committed, because the
deploy is what uploads them; so is `statements/_users.json`, which the run may have added a
line to. Nothing touches the ledger: this task reads `ledger/book.json` and writes files beside
it.

## What this task must never do

- **Never edit the master or the book.** Both are read-only here.
- **Never commit `_passwords.json`, and never `_secrets.json`.**
- **Never send anything.** He sends these himself, so they must be right before they are sent.
- **Never regenerate a past month** to match a later code scheme.
- **Never change a line in `_users.json`.** A username is an address a customer keeps.

## Multi-tick Approve (22 Oct 2026, his suggestion and answers, canvas Salt Admin Approve)

- **A card is ticked, not decided.** On Orders > Approve each card's Approve and Reject choose (one or the other, the card whole: a trip's rows,
  or every move on one order); **Approve all**, shown from two cards, chooses Approve on every card that can go; the bar counts "to approve" and "to reject" with **Clear** and **Confirm**.
  A payment they say they sent is never ticked: it is answered on its order, until his Received has been given for it and its row came out
  other than he saw (`preapproval` differs), when it is a row like any other, ticked here (20 Nov 2026; the Desk's `decideDraft` already took it). A pick is kept by the card's first draft and let go when it leaves.
- **Confirm sends approvals at once; it asks only when a Reject is among them** (12 Nov 2026, his Approve review: the tick and Confirm are already the
  second look; a rejected row a site order made is written onto its order, so that is asked: the page's Sheet, "Decide N cards?", the rows under
  "to approve" and "to reject"). Either way ONE
  `POST /all/maker/drafts/decide-many` `{approve, reject}` (every draft id of each card, 1 to 50 in all, none twice), relayed to the Desk's
  `/_internal/maker/drafts/decide-many`, which runs each card's own one-tap decision (`decideDraft`) in the order entered with the dispatch and the
  live tell held, carries on past a refusal, and answers `{decided, refused: [{id, error, fix}]}`; one dispatch follows if anything was approved
  (also on doubt, when a card threw after its write), so the batch folds as one version. A trip's row ticked the other way is refused as its trip's.
- **After it**, the list heads with what was decided, and a refused card stays with **Refused**, why, and how to fix it (`refusalFix`).
- **A card says what it approves** (12 Nov 2026): a Their % card draws each book's tag and the figure as the stepper says it (and what it was, off the
  drafter's "moves from" flag), its Approve naming the figure; an entry with no size and no sum draws the first sentence of the drafter's reading, never
  0.00. The list's head counts the cards (the lead no longer counts rows), and the drafter's queue fold is not drawn while nothing is sent.
- **No overlaps**: Needs you no longer lists rows to approve; the glance's fifth tile, **To approve**, counts the cards and opens Approve.
- The Desk's one-tap `/drafts/<id>/approve|reject` and the bridge's `/_internal/maker/drafts/<id>/approve|reject` stand unchanged; Salt Admin no
  longer calls the second.


## Place D, the Counter's Account, statement, This device, pay and Sheets on Ambient (16 Nov 2026)

- **Drawn in the system's parts**: Account is one stack (the glance, the thread row, This device, Help, the statement); This device is a group of settings
  (a Switch is the native checkbox, Sign out the system's danger action, its own list at the foot of the card); Help is the system's disclosure rows,
  one open at a time by a name of its own (`account-help`; Salt Admin's is `shop-help`); the door is one shell (a hero naming the app, the lock screen's form);
  every Sheet is a native `dialog.amb-sheet` the page's HTML carries (`ambSheet`), put up and away by `sheetUp` and `sheetDown` (`hidden` stays the page's word
  for shut), its backdrop the scrim; the pay sheet is Options, a Tile, a Segment, a Field, a Plate (a row a detail, itself the copy control) and the code frame.
- **Acts and ids kept**: every `data-act`, every id the page's script or a check reads, and every request body. Gone with the scrims: `outScrim`, `payScrim`, `devScrim`,
  `bellScrim`, `thScrim`, `fsScrim`, `vaultScrim` (the dialog's own backdrop took their place). Salt Admin's names Sheet (`vaultSheet`) is the same dialog.
- **Said, not drawn**: the pay ways' lead glyphs (the Options part has no lead slot); the door's ring (its one name is a glass chip in the hero).

## Place E, the Counter's small pages and the test surface on Ambient (16 Nov 2026)

- **Drawn in the system's parts, no class of the older layer**: every page a guest or a stranger sees is `guestPage(mood, hero, inner, nonce, title)`, one `amb-shell` with its hero first,
  carrying `SITE_STYLE` alone (no `PAGE_CSS`, no coins' CSS) and no script of the system's. **The guest board** (`boardPage`): the heading over the week in the hero, one notice for
  what the prices cover, a settings list a book headed by the book's mark as the system's thumb (`markThumbHtml`, named by its shape, no product word), each size a row and its price
  the row's value, side by side where the screen has room (`.gboard`), and the one next step as the last notice. **The shut page and the 404** (`onePage`): a hero in Slate. **The join page**
  (`joinPage`): a hero, a form of two `amb-field`s, one solid Send, and a notice holding what the script says (`#jm`, drawn only while it holds words).
- **The screens between the door and the account** are shells like the door: the sign-in link page (`#link`: its hero, a settings list of what is inside, a warning notice for an app's own
  browser, a quiet Copy, one solid Continue), the one-step code screen (`#codeBox`: one solid Paste, the system's one-time code field `amb-input--code`, the other way in a quiet pill, the
  help a basis line) and the remembered phone's opening (`#opening`: the app's name a glass chip over its one line). In the signed-out Sheet the code screen gives up its hero and its
  screen height (site.css), so the Sheet's title stands above the form alone. The system takes spaces and hyphens out of the field as a code is typed, so the eight symbols show unspaced.
- **The test surface** (`/all/test`, `stmt/testsurface.js`): one shell in Slate; the account is a wrapping Segment, the moves are quiet pills, the two views are the real `landingPage` in
  frames, side by side from 1080px and two tabs (a Segment) under it. The script listens to `amb:change` for an account and a view.
- **Acts and ids kept**: every id a script or a check reads (`jf`, `jn`, `jp`, `js`, `jm`, `jw`, `link`, `linkGo`, `linkCopy`, `linkInapp`, `inappIos`, `inappDroid`, `linkLead`, `linkMsg`,
  `linkOnce`, `codeBox`, `codeIn`, `codePaste`, `codeDoor`, `codeHelp`, `codeH`, `codeLead`, `codeHint`, `codeMsg`, `opening`, `tsC`, `tsA`, `tsReset`, `tsAll`, `tsEmpty`, `tsMake`, `tsSay`).
  No `data-act` changed. **Gone**: the app's ring (`.appmark`) on the shut page, the 404, the join page, the link page, the code screen and the opening; the `.gate` rules; `.gh`, `.pane`
  and the board's table on the guest board; `.panel h2` and `.gs`.

## Moved from CLAUDE.md, 19 Nov 2026: Statements site (Salt Admin layout and live sockets)

- **On Salt Admin an open order, card or account stands beside its list** (his word of 18 Nov 2026, "Keep the panes", retiring his answer of
  20 Oct 2026 that an open order fill the page from 1080px): Ambient's panes since v1528, the list beside what is open from 960px of the
  container's width; narrower, what is open takes the page.
- **Live sockets are a hint, never the record** (Speed Wave 2 L2, 21 Oct 2026): `/live` and `/all/live` upgrade to the order book's WebSocket, proof at the handshake (the subprotocol carries the session; the book is given the username and reads no KV), kinds and ids only (no figure, name or word), a socket message never moves the book, and the polls stay as the net at a minute. Log out, device sign out and Sign out everywhere close the account's sockets (`unlive`). Mechanism: `docs/STATEMENTS.md`.
- **On Salt Admin a book is its typed Product tag**, its name in its hue (his answer of 22 Oct 2026, reversing his word of 12 Oct for Salt Admin alone);
  the Counter keeps its marks and no product word. Needs you groups are **To do, Pending and FYI**, To do under the next step's heads (`STEPS`), money first within each; a card is one shape with one pill, its
  why and second choice in the open card beside the list from 860px; **no text wraps on Salt Admin's Needs you** (an ellipsis at most).

## Moved from CLAUDE.md, 19 Nov 2026: Statements site (the order's stages to the last publish)

- **AN ORDER REACHES THE BOOK IN STAGES.** The desk's every-minute
  `reconcileOrders` is the one road that queues what the site makes (Accept and Cash received queue
  their own): the acknowledgement a **Pending** row (delivery beside its total), each claim of theirs ("I have sent it",
  never paid until his Received, S6; one against the account, for desk rows, is its own record, never an order,
  `acl` in the book) a **Fulfilment** that Approve cannot decide, a
  handover a **Correction** stating the running total (rolling the shelf by the difference), a close at
  what was handed over a **Correction** restating size and total, a withdrawal a **Cancellation** (theirs,
  nothing paid, while the pending row is unapproved: the row dropped instead; an approved row never). The
  row is named by `ledgerKey`, **the engine's `ovKey` to the character**, which a close moves (a rejected close gives it back); an amendment
  waits until `OPEN.byKey` carries that key. Each entry is stamped with its stage's own moment (`stageAt`). A move of his
  runs the reconcile at once; the return leg carries what he records on the desk back to the order
  and only ever raises. Cash on handover is withheld while that customer holds an unpaid advance, and on an
  order paid in advance (`prepay`: decided at Accept by the desk Worker, `advanceOf` in `src/orders.js`, when what the
  customer owes at once across every book with this order, the engine's `partyOwedRM` plus their agreed site orders not
  on the book, is over `RULES.creditCeilingRM` read from `TERMS`; the verdict rides on the entry and in the ack digest; V5b2c: a customer who ever paid late is in advance too, until three payments on time in a row;
  Place stamps nothing, V3's unit cap retired in V5b2b, and the page only forecasts it off the ceiling sealed with
  its list, outside the stamp). A
  delivery's location never reaches a ledger note. The customer reads a whitelisted view of an order,
  never `ledgerKey`, `queued` or `sync`. **Every move is an event in the site's one Durable Object**
  (`stmt/orderbook.js`) under a device-minted id, so a retry lands once and no writer erases another's.
  **It is the one store**: the KV road, its switch `ORDER_STORE` and the move-in were retired by M1b on 07 Dec 2026,
  the old order keys read gone from live KV that day, and the way back is the Desk's hourly sealed dump
  (`docs/BACKUP.md`).
  Rejecting a draft a site order made is asked first and written onto that order, and its move is
  offered again under a fresh entry (the stage's own tap, or `/again`; `again` on `GET /orders`).
- **An older sale is a site order, born told** (his yes of 20 Nov 2026): taken in once by `tools/orders-import.mjs` over the Desk's keyed `/orders/import`, dry first and on a clean tie-out only, already level with its row so nothing is booked twice and nobody is woken; found by its row's `rid`, changed on the book alone. Mechanism: `docs/STATEMENTS.md`.
- **A customer writes on an order, and he answers**: one `msgs[]` thread per order, on any order at
  any stage; theirs capped at 100 an order (20 until 27 Dec 2026, when one customer was refused 24 times over; at the cap the refusal sends them to
  Messages on Home), his uncapped. **It never rides into a ledger note.** His answer is
  checked by `siteWords` on the desk; every line is escaped on both surfaces. `siteWords` reads
  English off the lists in `src/orders.js`; the Desk sends no line and keeps no word check;
  the suite pins the lists to the book's names and drives every word through it:
  a new book goes on the lists, and `LEVEL_WORDS` stays as a guard against a level word ever reaching a customer. **Malay is removed everywhere** (his decision of 05 Oct 2026): no table, switch or
  Malay list; the suite asserts none returns.
- **And one thread an account** (Step 7, his Q5): Home's card and a row on Account open it in a Sheet; theirs 100 a
  Kuala Lumpur day, his uncapped, the last 200 kept. **In the order book only** (`thr`, oid `thread`). Read every 2 seconds only while open and
  showing; his line wakes them as `message`, a tap opening `#thread`. The same rules as an order's: never a ledger note,
  his words through `siteWords`, every line escaped; a test account's lives in its fixture. **His Chat** is Salt Admin's:
  a thread whose last line is theirs counts in the desk's Waiting on you row, read with the orders.
- **How was your order, asked once** (F10, his Q9b): at the first chase slot two days after the last handover of an
  order all handed over, and under two weeks after it, the ask written on the order first (`rateask`, one of the book's
  writes) so a tick firing twice asks once; one wake a customer a slot, and Home's card for a phone with no push. One
  rating an order, one to five stars, never changed; his nudge and his card read it. **It prices nothing**: no entry,
  row or note reads it.
- **A slip rides on a claim, sealed on their phone** (F13): Did you send offers Attach a slip once the Counter's KV
  `slipkey` holds his public half (`GET /slip/key`); the page draws the picture at 1,600 px JPEG and seals it to that key
  before it leaves, and the Worker files the ciphertext at `slip:<username>:<id>` for 30 days (`stmt/slip.js`, the id the
  first 16 bytes of its SHA-256), once the claim is recorded and names it, and any other `slip` refused. **Only the desk opens one**: View slip on
  the claim card, through the keyed `GET /slips/<username>/<id>` and the slip key the one unlock holds, drawn as a
  `blob:` URL and let go on the lock. Pictures only; their page says Slip sent and can never open it again.
- **With any amount past its term (`pay.overdue`, or a part late on the phone's own day; his D9, amended 28 Sep 2026),
  Home leads with the overdue amount and Orders is the payment page**: the page's gate, not the Worker's. It shows each part's due date, and a
  claim waiting on him reopens ordering, his acknowledgement still the check. **Then it closes in stages (V5, his answers of 29 Sep
  2026)**, from the handover of the oldest part overdue: prices hidden from `pay.hide` (`RULES.hideDays`, 3) and from `pay.lock`
  (`RULES.lockDays`, 4) only To pay now live, the rest of Home and Rewards seen but greyed out (`grey`), each said before it comes, the handover day 0; the same waiting claim lifts every stage; what he received since the statement was
  written comes off the overdue figure. Beside `owed` the live document seals `pay` (`payDue`): to pay now
  (`txAdvance`), overdue and coming up (`txPendRM`), each part overdue from the day its goods were collected or
  delivered (the engine's `txUnpaidSince`) and past its term `RULES.holdDays` (1) day later, read from the master;
  the pricing profile keeps `RULES.creditDays`. To pay now heads Home, with one filled
  Pay; every Pay opens one sheet (the account they last sent to chosen, and none on a first payment; the username the reference on Scan a code and Transfer),
  **which draws the code, the number or the JomPAY details itself: no link, address or name of QR Command is ever served**
  (his rule of 06 Nov 2026; the Worker reads them through `QRCMD`, `stmt/paycodes.js`, and a practice account gets invented
  ones), and I have paid asks once, Did you send it: a claim reads "sent, waiting for
  us to confirm" until his answer (D7); a claim or a rail naming an account QR Command has suspended now, read as the sheet reads it, is refused
  (`railDownKey`, 09 Nov 2026). **The bulletin** is KV `bulletin`, set through the desk's keyed `/bulletin` and
  checked by `siteWords`: in Home's Today card, one line at a time, the next every six seconds with Pause, every line standing
  under reduced motion and never a live region (Counter Batch A, his decision of 18 Oct 2026, reversing D14's still card), and a
  Set asks before it wakes every phone.
- **An associate is asked who an order is for, first (Me / A friend)**: a friend's books to their `-R` bucket
  through the engine's `bookR2`, and the `orderKey` is built on the bucket. **A bucket is not its
  own person**: `ownsCode` reads the code and the bucket together; a bucket has no statement and no
  published username.
- **`/all` IS THE MASTER ACCOUNT, behind Access with two locks, neither trusted alone**: the Access
  application and `stmt/access.js` verifying the JWT (RS256, issuer, audience, expiry), followed by
  an exact `maakmal97@icloud.com` email check in the Worker. Empty `ACCESS_TEAM` or `ACCESS_AUD`,
  an invalid token or any other email closes `/all`. Customer sign-in routes outside `/all` are not
  Admin routes. **`stmt/owner.js` travels only there.**
- **An account's card on Salt Admin hands over the password from his phone** (`pwMaster` under `STMT_MASTER`, in
  `sheet` behind Access, decrypted to the clipboard). The plain password stays laptop-only in
  `_passwords.json`, and no message ever carries it.
- **A passkey opens the account** (Step 6, his decisions of 29 Sep 2026): saved on This device, any store; the Worker
  checks its signature and hands back only its share of the key (`stmt/passkey.js`), the other half the device's own bytes
  or the passkey's PRF secret, so the password is typed once on a new device and the Worker still opens nothing. A year
  from its last use; Log out keeps it; Remove, Sign out everywhere and his own Sign out end it. Detail: `docs/STATEMENTS.md`.
- **The shared link signs them in, once, and keeps the phone signed in** (his D1: the door's split key,
  three days to use, the message naming the username): the password is never in it. A link
  inside its window is a bearer credential, and it opens strictly once. **The link is `/s#<token>`**
  (27 Dec 2026): what follows the `#` stays in the browser, so the site is asked for `/s` alone and no log of an
  address holds a token; the page posts it to `/open-link` in the body. A link sent before that is `/s/<token>`,
  still opens, and is rewritten to the new form as the page opens; that route is gated on the token's SHAPE.
  No old link lives past three days; the route stays so a dead one lands on the door and not a 404. `/s` with
  no whole token lands on the door, which says part of the link is missing. A Worker rolled back to a version
  before this answers `/s` with a 404, so the links made since would open nothing: make them again. A spent
  link and an invented one serve the same door. **It is spent
  only on Continue** (asking which account spends nothing), and a spent record answers the page that
  spent it, by its nonce, for two minutes; an app's own browser is sent to Safari or Chrome first.
- **The hand-over** (his decision D2): a signed-in page, or Salt Admin's Show a code, hands the sign-in to
  another app or phone as a key and an eight-symbol code, one use in fifteen minutes, filed under a hash keyed by
  `STMT_HANDOVER_KEY` with the wrap sealed, the code braked per address and site-wide; unset, `/handover` answers 503.
- **The door** (his D3): one username field and one password field a password manager fills, Show, a
  paste that keeps only the password, an alphabet check on the device, the help line, and the site's
  one refusal; only his page sends a master, so it cannot be typed at a customer's door. Keep me signed
  in (a device key in the browser, the wrapped content key at `rem:<sha256(token)>`, neither opening anything
  alone, thirty days from the last open), log out, which also drops that wrap, this phone's
  notifications and every hand-over the page minted. Salt Admin's **Sign out everywhere** (`POST /all/signout`) ends
  every device, unused link and code, and alert on an account, never its `u:` record: the answer to a forwarded link or a
  lost phone. An account's phones and computers are named from the browser (`deviceOf`), never an address. Nothing says phone on a computer. **A lapsed session reopens itself from the remembered
  phone and repeats the request once** (his D1), **only when the phone remembers the account on screen**;
  otherwise a Sheet says so over the page, carrying the door and keeping the draft. The page re-reads on every return (`GET /account` on its session, never a
  wrap), and a remembered phone draws "Opening your account", never the door. Kept as an app:
  manifest and icon served by the Worker, no brand; notifications are asked only from a tap. **The account works in a
  browser or the saved app**: installation is optional. A signed-in browser opens the account normally; Account > This
  device keeps the optional install steps and, on an iPhone, a hand-over code for a separately stored Home Screen app.
  The link and the door sign in on either. **A bell asks for notifications on every view of the saved app until they are on**, its call beside it; refused, its tap
  opens that phone's Settings steps. **The saved app starts at `/app`** (the manifest's `start_url`): with
  nothing remembered, an iPhone opens on One step to finish, the key by Paste or the eight symbols typed
  (`POST /handover/open`), and the app is remembered. A key in the address (`/app#<key>`) is spent by the saved app
  alone; a browser tab spends only Salt Admin's QR (`/app#qr.<key>`), as `{token, tab: true}`, which the Worker
  opens only for a key his `/all/handover` minted; an app's own browser spends nothing.
  Salt Admin links its own manifest with credentials, is titled Salt Admin (ten characters, within the twelve iOS shows;
  his word of 19 Oct 2026, one name for the owner's app everywhere; it was Salt Account from 28 Sep 2026), has its own icon
  (the ring with a keyhole, `/icon-key.png`) and turns into Sign in again when Access lapses.
- **A customer's banner is a plain sentence of its kind, in his words** (Step 1b, `news.*` in `stmt/words.js`), never an
  amount, a product or a name: `{k, o}` sealed for the one phone (`sealFor`, RFC 8291) under the keys its subscription
  filed, with the case its body is chosen by (`v`, `payCase` in `stmt/orders.js`: owed, waiting on his Received, or paid) and, where the kind carries it, his own text
  (`t`): his line on an order in quotation marks, under a tag and push `Topic` of its own so none is replaced unseen, and his
  reason at Decline or Cancel as the body, both checked by `siteWords` before they leave the desk. The acknowledgement is
  pay-now on an order paid in advance (`prepay`), else on credit. A record with no keys gets the payload-free wake
  and the fixed words. A tap opens that order (`#o=<id>`), and a page already open re-reads first.
- **A delivery's window and exact spot** (his decisions of 10 Oct 2026): ASAP or one hour of a day, its clock started by 60% paid; a near or busy hour, and ASAP over 250, are asked for and confirmed (31 Dec 2026, THE CLOCK above),
  one rule on page and Worker (`stmt/window.js`) over Salt Admin's weekly Hours (a close earlier than the open is the next day's, up to six spans a day, 00:00 to 24:00 all day, overlaps merged and dated days standing in for their weekday, one rule wherever the hours are read, `stmt/hours.js` `openParts`; his word and answers of 20 Oct 2026), its span the part inside; his Accept may
  answer an as-soon-as delivery with a window, and reminds them to pay now in words only. **A raise or another window than
  theirs is never his Accept's alone** (`needsYes`): it goes to them as an offer of the whole order, their Yes the take, their
  No thanks a cancellation, a lapse or his Withdraw leaving it placed; never on a sheet (`docs/STATEMENTS.md`). The spot is
  sealed on their phone to the slip key under `salt-pin v1` (`stmt/pin.js`), ciphertext alone on the Counter for 30 days,
  opened on the Desk with the one unlock, the fee's point ahead of `vault-addr`, **and on Salt Admin too** (his answer of 20 Oct 2026,
  reversing the Desk's alone of 10 Oct): `GET /all/maker/pins/<u>/<id>` off the Counter's store, read with `keep` false so looking never
  keeps it past its 30 days, opened in his browser behind the one unlock, nothing stored; filing it as their place is the Desk's and, from 17 Nov 2026, Salt
  Admin's (`makerFileSpot`, for his Approve; the one place field plan, D4). **Saved spots stay on the phone** (Counter Batch C, his
  answers of 20 Oct 2026): three an account in localStorage, none picked when the sheet opens, kept through Log out. **A spot is a name and EITHER its address
  (typed, or a map link pasted) OR Use my location** (his word of 11 Nov 2026): the name alone travels in the clear, as the order's place; the seal carries
  the name beside the point, or the typed address alone (`src: 'addr'`; an older seal's `src: 'unit'`), which the Desk and Salt Admin show. **Nothing they
  type is refused for its form** (the one place field plan, his yes of 17 Nov 2026): the name comes filled as Home (D2), a
  link no reader takes is kept whole as the address, up to 1,000 characters (D1), and Salt Admin's card places an address with no point once (Place it,
  D3), which measures that order's distance and may be filed as their place. **Every
  new order asks collect or deliver**, never preset from an earlier order (his answer of 11 Nov 2026); Order again is the answer, and so is a message he makes into an order that says collect, or that it is to be as last time where last time was collected (27 Dec 2026). The point is filed as their place only on his tap: on Salt Admin's order card since 20 Dec 2026 (the Desk's card, or its File all
  for every customer with no point, his choice of 13 Oct 2026, until then); never filed without one.
- **The confirm time is measured, never promised** (Counter Batch C, his answer of 20 Oct 2026): the median of his last 30 Accepts made in
  Counter hours, the time counted in open minutes only (his answer of 20 Oct 2026, `openMinutes`), up to the quarter hour (`stmt/confirm.js`, KV `confirm:within` filed hourly), said on a placed order only while open and
  with 10 or more measured; closed, when it opens.
- **A collection point** (Counter Batch A, his decisions of 18 Oct 2026): his points are Counter KV `maker:points`
  (`{v:1, list:[{code, lat, lng}]}`, a code one capital and one or two digits, so never a roster code's shape), kept on Salt
  Admin under Settings > Hours (the place read Shop until 18 Nov 2026, his answer; its id, hash and acts stay `shop`, and older docs say Shop). **A collect Ready names one and is refused without**; the order keeps the point as a snapshot
  (`pointAt`), so editing the list moves no order, and Change point moves one on purpose (a `point` event, its wake
  `point-moved`). The customer reads `pointAt` only while the order waits ready to collect with goods still owed
  (`customerView`); `deskOrderView` strips it on every Desk road. Their pin opens Apple Maps, the phone's `geo:` or Google Maps.
- **The basket is page memory and one sheet** (Counter Batch B, his answers of 18 Oct 2026): taps on one mark SUM into one line at the
  summed amount's own list figure (`priceAt`), the bar adds list figures for the goods alone, and Review places through the existing sheet,
  one order a line under one sheet id, counted once against the five; at five open every + greys and nothing is refused at Place. Nothing is
  kept on the device. **Order again** stands only on an order handed over in full whose size is still listed (`oAgainOk`), never a
  withdrawn, declined or group order. **Sent forgets every size placed** on every road, reversing V4b's keep.
- **The restock light, four steps** (F4, his decision of 05 Oct 2026; four steps his rule of 04 Nov 2026): per book, the engine's `restockLight` over the shelf, `commitments().commitUnits` and the book's measured demand (`restockFor`'s `coverDays` and median order), the worst step that holds: **red, Out of stock**, nothing free (the shelf empty or every unit paid for ahead); **amber, Low on stock**, what is agreed (nothing moved) taking it under one usual order or to nothing, or 3 days of cover or fewer; **an agreed order never makes a book red** (his word of 04 Nov 2026: it would deter people from ordering); **yellow, Selling fast**, 7 days of cover or fewer (`LIGHT_DAYS`); **green, Available**, otherwise or with no demand measured. Only amber and red ask for a restock date and wake the Desk. Sealed in each customer's price list (`supply`, outside the stamp) at publish and drawn as a dot and its word beside the coin, and on Home as Availability, a row a book, never a figure (the word stock allowed, his word of 22 Oct 2026); Salt Admin's Stock by book on Needs you carries the same light from `STOCK` with the units (`docs/DESK.md`); any light but green carries "More by DD Mon" from the desk's `expected` date (KV `expected`, set on Stock through `/expected`, never named restock). Ordering is never refused.
- **Their credit** (27 Oct 2026, his answers): every open refund of theirs, sealed in their price list outside the stamp (`credit`, and
  `creditRows`, the rows that spent some, so an order not yet folded is taken off once); Prices keeps its prices and says it once at
  the top, the basket, the Place sheet and the order card take it off down to 0. His Accept spends it; `docs/DESK.md`.
- **The chase, tapered** (his decision D5, hours amended by V5 on 29 Sep 2026): the site's hourly cron (`wrangler.stmt.jsonc`) wakes a
  customer holding goods unpaid (`isAdvance`) every hour from 08:00 to 22:00 Kuala Lumpur (`chaseSlot`) for three days from
  their oldest unpaid handover, then at 10:00, 14:00 and 18:00 (`chaseDue`), from
  the day after the handover (`graceOver`), paused while a claim of theirs waits (`claimWaits`), in its own words (`due`); one wake a slot per customer, capped by the chase
  mark (`markChased`: `chased:<username>` in the order book); the test accounts are
  skipped. The config ships with the job's push paths; an unpushed laptop change needs `npx wrangler
  deploy -c wrangler.stmt.jsonc`.
- **A group order (the pool) is collect only and the Maker's tap closes it**: one product and size, a target in units,
  in the order book only. A join is one atomic step, an ordinary placement at the customer's own
  sealed price plus the join (`pjoin`); the units in are read live off the joined orders, never stored. Opening wakes no
  phone, a card on Home only; reaching the target closes nothing. Close (`/all/maker/pools/<id>/close`) wakes each joiner
  once (`pool-closed`) and runs the Desk's own preview and accept on each order, a failure kept as `closeLeft`. The page
  says "group order", never a level. Detail: `docs/STATEMENTS.md`.
- **An associate's own card** (`rec.card`), every book's sales progress; the reward on the tiered books
  only: `share`, `stars` and `rank` never travel, and every figure adds up to the list under it. **The
  associates report card** (`/all/assoc`, whitelist `ASSOC_FIELDS`), every book's sales progress; the
  reward on the tiered books only: no margin crosses.
- **One live document, no monthly statement**: every order from the start, the page filtering by
  month and opening on the whole account. The publish stamps the encrypted document with the Desk
  build id, and the Counter serves it only after its authenticated Desk revision read matches;
  stale or unverifiable statements are withheld with an explicit state. The publisher reads every
  intended real account record back after its bulk write. `make_statements` refuses to seal a new issue without
  `--new-issue`; sealed issues are untouched. A question goes on an order, or on the account's thread. The account line shows
  the customer's username, never the roster code.
- **The test accounts** `0000-0000` (open), `0000-0001` (locked) and `0000-0002` (fresh, room to order),
  password `0000-0000-0000-0000` for all, count nowhere, and are made and unmade together. **Every
  move of theirs, a Place included, lands in their fixture alone** (`fixture_account`), never the
  order book, `order:`, `aclaim:` or `g:`; one list, `stmt/testusers.js`. **Between them they show every
  feature a customer sees**: the publish seals an invented account for each (`tools/testfix.mjs`, a case of each) at
  KV `testfix:<username>`, and the Worker lays it over that account alone (`stmt/testfix.js` `accountRecord`, the one
  read of a `u:` record on a customer road), never under `order:`, `aclaim:` or `g:`, so no count reads it. **They are
  for his acceptance tests, so every tap answers as it would a customer's**: a move on an example order, a claim, a
  link made or withdrawn, each by the order book's own rules, a retry once, written into the fixture alone; with no
  fixture yet nothing real is made. Held and prices hidden are the suite's alone. **A feature a customer sees lands with
  its case**: a line in `FEATURES` and the case in `build()`, or the suite is red; states, ways, rails and claim answers
  are asked for off the code itself.
- **`/all/test` is his test surface**: inside `/all`'s gate, so both locks hold it. It shows one
  `landingPage` as both views under a base (`__BASE__`, `__TEST__`), and Salt Admin moves example
  orders by composing the Desk's bodies into `decideDesk` with no Desk state. One stateless read,
  `fixture-check` (words, `needsYes`, `closeGoods`), and the claim preview stay on the Desk, and
  nothing is copied out of it. Reset deletes the account's fixture rows, and the next read reseeds
  them from the publication.
- **Guest links `/g/<id>`**: one board, `script-src 'none'`. **The id IS the credential**
  (rejection sampling, never `byte % 30`) and boards are NOT sealed. Every shut id (unknown,
  malformed, withdrawn, declined, waiting), and any longer path under `/g/`, answers ONE styled 404
  page, `shutPage`, the same words for all; a board ends with how to order. **Every link reads the one `guestboard`, the Median Price**
  (the levels are gone, 18 Oct 2026); an old record's `tier` or `level` is ignored. **One standing link, for strangers**, ensured on Salt Admin's first
  read of its links and kept for good. **Between a deploy and the next publish `guestboard` can be missing, and the page then says "Prices are being updated" and draws no list.** **An associate may mint
  their own, shut until he approves: the test is `approved === false`, NEVER `!approved`.** Decline
  is its own state, `declined`: shut like a withdrawn link, and Not approved to the associate. A link
  may name its introducer, as his note only.
- **What a customer sees is as fresh as the last publish**: price lists are sealed at publish time. A new input
  to a sealed document that lives outside git calls `wantPublish` at its write road and joins the publish's level
  (`LEVEL_STORE_KEYS`), or the lists go stale.
