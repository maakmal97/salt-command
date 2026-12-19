-- 0026_own_yes.sql: HIS OWN SALT ADMIN ENTRIES ARE APPROVED BY THE SEND THAT MAKES THEM (19 Dec 2026, his pick "Build 1 to 3" of the redundant steps review, item 1).
--
-- Two new tables. `own_yes_mode`, one row 'off' or 'on', read by the Desk (src/own-yes.js, ownYesOn): 'off' (the default, and what a store with no table reads) leaves
-- every Send as before, its row waiting under Approve; 'on' lets Salt Admin read an entry of his own before it is sent (`/_internal/maker/inputs/<op>/reading`) and send
-- it with `yes`, the digest of what he read. It SHIPS AS 'off'. TURNING IT ON IS HIS CALL. Forward and back are one statement each, no deploy:
--   npx wrangler d1 execute salt_ledger --remote --command "UPDATE own_yes_mode SET mode='on' WHERE one=1"
--   npx wrangler d1 execute salt_ledger --remote --command "UPDATE own_yes_mode SET mode='off' WHERE one=1"
-- `own_yes`, his yes given at Send: one row an entry (id = the entry's `at`), the request it came with and the digest of every draft of that request. It is spent
-- when the request's rows are drafted, on an equal digest only, by the hand road itself (decideDraft, "preapproved by Counter Admin"); else it is marked `differs`
-- with why, and the rows wait under Approve as before. A pass claims it (`spending`) before it decides anything; it is `void` once the switch is off, after ten
-- minutes undrafted, or where a row was decided by hand first.
--
-- New tables only (the draft table is untouched). Apply THIS FILE ALONE to the live D1, and read the mode back as 'off' after.

CREATE TABLE IF NOT EXISTS own_yes_mode (
  one  INTEGER PRIMARY KEY CHECK (one = 1),
  mode TEXT NOT NULL CHECK (mode IN ('off','on'))
);
INSERT OR IGNORE INTO own_yes_mode (one, mode) VALUES (1, 'off');

CREATE TABLE IF NOT EXISTS own_yes (
  id         TEXT PRIMARY KEY,
  request    TEXT NOT NULL,
  hash       TEXT NOT NULL,
  status     TEXT NOT NULL CHECK (status IN ('waiting','spending','applied','differs','void')),
  why        TEXT,
  tapped_by  TEXT,
  at         TEXT NOT NULL,
  decided_at TEXT
);
CREATE INDEX IF NOT EXISTS own_yes_request ON own_yes (request);
