# The nightly backup of D1's decisions (S0b)

**Live since v1251 (25 Oct 2026)**: `src/backup.js`, `tools/backup-key.mjs`, `tools/backup-open.mjs`, tests `backup*.mjs`. The bucket `salt-d1-backup`, the key
and the cron below were set up that day, each on his yes; the first backup was filed by hand that morning and the cron's first night is 02:30 on 26 Oct.
With no bucket or no public key bound the job does nothing, which is also how a rebuild on a fresh account starts.

## What it does

Once a night, at 18:30 UTC (02:30 in Kuala Lumpur), the Desk Worker reads ten D1 tables in one batch (one transaction): `draft`,
`refused`, `preapproval`, `maker_request`, `input_admission`, `input_admission_source`, `vault_pair`, `vault_receipt`, `vault_outbox`,
and since 20 Dec 2026 `own_yes`, his yeses given at Send (its switch, `own_yes_mode`, is a flag and stays out).
It seals them to a public key it holds and files the ciphertext in R2 as `backup/<Kuala Lumpur date>.json`. The newest 30 stay.
The private half is on his laptop, sealed under the vault passphrase, so nothing on Cloudflare can open a backup. Not backed up:
`entry`, `state` and `snapshot` (the mirror of git's book, re-seeded at every fold) and the vault's write-gate flags (a restored
flag would lock the database).

The object is read back for its size before the night counts. The result, good or bad, is KV `backup:last` on the Desk's namespace,
and the 09:00 digest pushes when the last backup failed, never ran, or is more than 36 hours old. It stays silent until a bucket is
bound.

## How it was turned on (his terminal, in this order; the same for a rebuild)

1. The bucket. `npx wrangler r2 bucket create salt-d1-backup`. If R2 is not enabled on the account, wrangler says so first.
2. The key. `node tools/backup-key.mjs` asks for the vault passphrase (hidden, twice), writes the data home's `salt_backupkey.json` and prints
   the public half as one quoted line. Keep a copy of that file off the laptop's disk: it is ciphertext, and without it or the
   passphrase no backup can be opened.
3. The config, in `wrangler.jsonc`, all three together (a test pins that the cron and the bucket arrive as a pair):

   ```
   "r2_buckets": [{ "binding": "BACKUP", "bucket_name": "salt-d1-backup" }],
   "triggers": { "crons": ["* * * * *", "0 1 * * *", "30 18 * * *"] },
   "vars": { ... "BACKUP_PUBLIC_JWK": "<the quoted line from step 2>" }
   ```

4. Deploy the Desk Worker (a `wrangler.jsonc` change does not move `rev.json`'s id): `npx wrangler deploy`.
5. Prove it. After 02:30, or from the dashboard's cron trigger test:
   `npx wrangler kv key get backup:last --binding SALT_QUEUE --remote` must say `"ok":true` with a key and a byte count.

## The drill (do it once before trusting it, and again after any change to the tables)

```
npx wrangler r2 object get salt-d1-backup/backup/<date>.json --file <backup.json> --remote
node tools/backup-open.mjs <backup.json> --sql <restore.sql>
```

The first line fetches one night; the second asks for the passphrase, prints each table's row count and writes a restore script of
INSERT statements, parents before children. Both outputs are plaintext decisions: write them under `test\tmp` or `%TEMP%`, never into
the repo, and delete them afterwards. Run the script into a scratch D1 or a local copy first and compare it with the live tables
(`npx wrangler d1 execute <db> --file <restore.sql>`). Without `--replace` it only inserts, so it stops at the first row that
already exists; with `--replace` it deletes the ten tables first, children first, and is destructive by design. A night filed before
a table joined `BACKUP_TABLES` (`own_yes` joined on 20 Dec 2026; `LATE` in `tools/backup-open.mjs`) still opens: its envelope names the
tables it held, so a late table it does not name is printed as not in this backup, comes back empty, and the script's first lines say so
(with `--replace`, that it is emptied); any other table the sealed dump lacks is still refused by name. A restore into the live database is a decision of his, never a routine. The suite runs the same drill against a real SQLite on every run
(`test/backup-tools.mjs`).

## On the phone (Salt Admin, 20 Dec 2026)

The laptop that held the key file and ran `tools/backup-open.mjs` was lost on 17 Dec 2026. His card pick of 20 Dec 2026, "Build it on Salt
Admin", put the check on his phone: Shop > This device > Backup check (`test/backup-phone.mjs`; the page side in `docs/STATEMENTS.md`).

- **What it needs**: the key file `salt_backupkey.json` on the phone (he has a copy off the laptop; keep a second one), and the names password,
  under which `tools/backup-key.mjs` sealed the private half. The page opens it with the one unlock's key, so a key file sealed under an older
  names password says "The names password does not open this key file." and opens nothing.
- **What it reads**: `GET /all/maker/backups` lists each kind's nights (`backup/`, `bookexport/`, `orderexport/`), newest first, at most 30, with
  size and upload time, and the public key in service (`backupList` in `src/backup.js`). `GET /all/maker/backup/<kind>/<date>` answers one copy
  as it was filed, still sealed (`backupFetch`): the key is made from the kind's prefix and a `YYYY-MM-DD` date, so no word of the request becomes a
  path; GET only; a copy over 32 MB is refused unread (the largest of 20 Dec 2026 is 9.2 MB). The Counter passes both through the keyed bridge,
  owner only, and relays the copy unread (`backupRelay` in `stmt/maker.js`). Nothing on either Worker opens or writes a copy.
- **What it checks**, with `sealedVerdict` in `engine/backup-open.mjs`, the one copy of the seal, the opener and the laptop's three openers
  (`src/backup.js` and `tools/backup-open.mjs` import it; `tools/backupsite.mjs` carries it into Salt Admin as text, `stmt/backup-open.js`, checked
  by the gate and CI): the decisions' nine tables, each counted against the clear header (Count matches, Count differs, Missing, Not expected);
  the Book's event log against the header's count, its revision against the header's, and each collection of its base counted; the orders' tables
  against the hash sealed beside them (Matches or Differs) and the header's count, and any table the hashes name that the dump lacks (Missing). A copy
  sealed to another key, a thing that is no sealed copy and a copy that opens but is not whole are each said in their own sentence. The check
  proves the copy opens with this key and is whole; the clear header it counts against is not sealed, and the public key is public, so it does
  not prove who filed the copy (true of the laptop tool too). A copy whose own day is not the night asked for says so.
- **Its limits on the phone**: the page reads at most 24 MB of a copy (the Desk serves up to 32 MB), since opening holds it about four times over;
  the opener decodes base64 with a plain loop, not `Uint8Array.from` over the string, which cost about 220 MB for a 9 MB copy (review of 20 Dec 2026).
- **A gap it shares**: the build id reads `src/` and `src/ob/`, not `engine/`, so an edit to `engine/backup-open.mjs` alone does not move
  `rev.json`; the gate makes `stmt/backup-open.js` follow it, and a `stmt/` change starts Actions, so it still ships (as with `engine/apply.mjs`).
- **What it shows**: names, counts and words, never a row. The copies of 20 Dec 2026 read: Decisions 9,182,073 bytes, 9 tables, 4,422 rows; Book
  4,968,595 bytes, 1,358 entries, revision 1,632; Orders 3,746,969 bytes, 8 tables, 6,600 rows.
- **What it does not do**: no restore and no drill (those stay `tools/backup-open.mjs --sql` and `--drill`, on a computer); no plaintext is written
  anywhere; nothing opened is sent, kept in storage or logged. Checking the decisions and the Book by count, not by a hash of each table, is a choice
  of this version: their seals carry no per-table hash, and adding one is a change to the nightly job.

## Losing the key

A new key (`node tools/backup-key.mjs --force`) leaves every backup sealed to the old one unreadable, so it is refused unasked and the
old file is kept aside. If the file and the passphrase are both lost, the backups are noise; the D1 decisions themselves are
unaffected.

## The Book's own export (S5a, 28 Oct 2026)

The same job, the same bucket, the same public key and private half. After the D1 dump the Worker asks the Book for its export (the base, the whole event log of tapped entries, the revision, the last 30 loads) and files it sealed as `bookexport/<date>.json` (the newest 30 nights stay), `app: "salt-book-export"`. Open it with `node tools/backup-open.mjs <file>`; `--out` writes the plaintext. Its night is KV `bookexport:last`, and the morning digest says when it did not run. It carries codes and ledger rows, never a name. It is a copy for a rebuild after S5, not a restore script: restoring the Book from it is a load of its base and a replay of its open entries, written when S5f is.

## The Counter's orders, hourly (M1, 02 Dec 2026)

Built 02 Dec 2026; it runs from the version that carries it. `src/backup.js` (`runOrderExport`, `orderExportAlarm`), the dump in
`stmt/orderbook.js` (`dumpAnswer`), the relay in `stmt/worker.js`, `tools/backup-open.mjs`; tests `orderbook-dump.mjs` and `backup*.mjs`.

### What it does

The Counter's order book (a Durable Object with its own SQLite) had no copy of ours. At minute 20 of every hour (cron `20 * * * *`,
which runs nothing else) the Desk Worker asks the Counter for the book's dump over its service binding with the desk key. The book
answers every table its SQLite lists (SQLite's own and the platform's left out), so a table added later is in it with no code change;
each with its `CREATE TABLE`, its columns and its rows in primary-key order, then its indexes. It is read in one synchronous pass, so it
is one moment, and it reads only: it writes and marks nothing. The relay answers the desk key, on the binding's own host, by POST,
never cached, and hands the answer on unread. A name or value it cannot carry exactly (bytes, a quote in a name, a whole number past
2^53) fails the whole dump, naming the table. The Counter and the Desk take one pattern for a table's name, capitals allowed, so a later
table is never refused for its name; a virtual table (`CREATE VIRTUAL TABLE`, such as a full-text index) is refused every hour, loudly,
and needs a code change before one is added.

The Desk checks the answer before anything is sealed: a 200; at most 16 MB, counted as it is read; JSON; an `orderbook-dump` v1 stamped
within ten minutes of its own clock, read as the answer arrives (never the cron's scheduled time, so a cron the platform starts late does
not refuse a good dump; the scheduled time still names the day and the record); every table a plain name with its `CREATE TABLE` and rows its columns long; `ev`, `ord` and `meta`
among them. It hashes each table, seals the bytes it received to the same public key as the backup, and files them in the same bucket
as `orderexport/<Kuala Lumpur date>.json`, each hour overwriting the day's file. The object is read back for its size before the hour
counts, and the newest 30 days stay. The clear header names the tables and totals their rows; nothing else of the content.

**The fall guard.** A book emptied or rolled back still answers a good dump, so each hour is read against the counts of the copy before
it. A fall is more than 20 rows and more than a tenth fewer orders or events. Within a day the hour is refused and the day's earlier copy
stays; so are the day's later hours while the book stays fallen, and orders placed in them reach the next day's file. The day's first
hour, with no file for the day yet, is read against the newest earlier day's copy: a fall there is filed all the same, so nothing stops
past the day, and that copy stays as it was. A large removal he makes on purpose (an unimport, a test account dropped) trips it the same
way. Either way the hour is a fault the next 09:00 digest says (below); the copy from before the fall is kept 30 days, like every day's,
so take it to the laptop within that.

**Salt Admin has no side.** The dump is a machine road between the two Workers (the relay under `stmt/` answers the Desk's binding
alone), and he hears of it in the Desk's 09:00 digest.

**Where the orders pass.** The plaintext dump, collection points' places included, is in the Desk Worker's memory for the seconds of the
job, and leaves it only sealed. No route, log, KV value or page carries it; every error is one of the job's own sentences.

### How it is heard of

The result, good or bad, is KV `orderexport:last` on the Desk's namespace: on a good hour its key, the bytes the bucket confirmed, the
row totals, `frozen`, and the round trip. `frozen` is false always since M1b (07 Dec 2026), when the move-in went with the KV
order road; it stays in the dump so the Desk's check and the copies filed before read as they did, until M6 (his answer A3). The 09:00 digest pushes when the last hour failed or was
skipped (with its reason), when it never ran, when the Desk has no public key or no road to the Counter, or when the last good hour is
more than three hours old. It stays silent until a bucket is bound.

A failed, skipped or fallen hour is also KV `orderexport:fault` (`{at, error}`, and `filed: true` for a fall filed at the day's first
hour), which no good hour clears; each hour overwrites it, so it holds the newest. A fall, refused or filed, is also KV `orderexport:fell`,
which only a later fall overwrites. The digest pushes when any hour in the 24 before it failed, was skipped or fell: "an order export
failed at 24 Oct 2026 10:20 MYT: <reason>", or "filed a fall at". It names the newest fall first, then the newest other fault or the last
hour's state, joined by "; and ", one sentence when they are the same hour. So the newest fall and the newest other fault are each said
at the next 09:00, however many hours follow; an older fault of the same kind in those 24 hours is not named, though the push rings.

### What a deploy changes

`wrangler.jsonc` gains the fourth cron beside the bucket; the Desk's own config is otherwise unchanged, and the Counter's
(`wrangler.stmt.jsonc`) gains nothing: no binding, key or var. The version moves `src/`, so its Actions deploy carries the cron.
Afterwards read the Desk's triggers back through the Cloudflare API (never the dashboard): four crons, `20 * * * *` among them. After
the first hour, `npx wrangler kv key get orderexport:last --binding SALT_QUEUE --remote` must say `"ok":true` with a key and a byte count.

Two first-day effects look like faults and are not. The chain deploys the Desk before the Counter, so a :20 tick between the two meets
the old Counter and records "the Counter answered http 404"; the next :20 files, and the next 09:00 says the 404 once, as it says every
failed hour. A deploy landing shortly before 09:00, with no :20 tick yet, makes that digest push "the order export has never run"; the
next :20 clears it. The 16 MB cap and the Counter object's memory at that size are estimates: after the first good hour, read `bytes`
and `ms` from `orderexport:last` and write the measured figures here.

Proved on workerd, 02 Dec 2026 (the design note's precondition; the suite's node:sqlite cannot prove it): a throwaway Worker in the
temp folder bound the real `OrderBook` from `stmt/orderbook.js` as a SQLite Durable Object (compatibility date 2026-09-21, wrangler
4.168.0, workerd 1.20261123.1), run by `wrangler dev` with local state only, no live binding, and asked it for `dump` as the Counter's
`/desk/orders/dump` does. It answered 200 twice: `sqlite_master` named the nine tables the object makes (acl, behind, ev,
fixture_account, fixture_thread, meta, ord, pool, thr, 0 rows each) and `pragma_table_info` read every column; no index, trigger or view.
Local dev adds one more table, `__miniflare_do_name` (2 columns, 1 row), which passes the Desk's checks; the live object is not known to
hold it. `frozen` was true, as for any book not yet moved in. The live platform's own answer is first read at the first :20 after the deploy.
Since M1b (07 Dec 2026) the object makes eight tables: its constructor dropped `behind`, the write behind's queue, empty live that day
(`orderexport:last` at 17:20 MYT counted 0 rows in it), and `frozen` is a constant false, since nothing moves in. Since One Object M2's
second version (19 Dec 2026) it no longer drops `behind` and deletes the three `movein:*` rows of `meta` instead, so the drill counts an
export's `meta` equal with those rows taken out, its rows first held to their sealed hash, and restores a listed `behind` as it stands.

### Opening one, and the drill

```
npx wrangler r2 object get salt-d1-backup/orderexport/<date>.json --file <orderexport.json> --remote
node tools/backup-open.mjs <orderexport.json> --drill
```

The tool asks for the passphrase, opens the file with the same private half as a backup, checks every table against the hash sealed
beside it, and prints each table's name and row count, never a row. `--out <file.json>` writes the plaintext: under `%TEMP%`, never the
repo, deleted afterwards. `--drill` restores the dump into a scratch order book on the laptop (in memory, with no binding and no road
out), asks it for its own dump and compares every table's hash, the indexes and its count of orders with the export's; it prints
"DRILL: ... equal" or the table that differs. There is no restore road on the live Counter: putting a dump back into it is a later
step's (M6, his answer A6 of 07 Dec 2026) and a decision of his. The suite runs the same drill on every run (`test/backup-tools.mjs`).
