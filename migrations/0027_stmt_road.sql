-- 0027_stmt_road.sql: WHICH ROAD A CUSTOMER'S LIVE STATEMENT TAKES (docs/plan-statement-on-read.md).
--
-- One row. The Desk (src/stmt-live.js stmtRoad) reads it when the Counter asks for an account:
--   kv      the old road alone: the publish's copy in the Counter's store, withheld while the Book is ahead of it. What a store with no table reads
--   shadow  the same to the customer; the Desk also builds the document on each real open, throws it away and logs how long it took
--   cloud   the Desk builds the statement from the Book as it is read and seals it to the account, for the usernames in only_users
--           (parted by a space or a comma), or for every account where that is empty
-- It SHIPS AS 'kv'. TURNING IT TO cloud IS HIS CALL. It is moved by tools/stmt-road.mjs, forward and back, no deploy.
--
-- A new table only (the draft table is untouched). Apply THIS FILE ALONE to the live D1, BEFORE the deploy that reads it, and read the row back after.

CREATE TABLE IF NOT EXISTS stmt_road (
  one        INTEGER PRIMARY KEY CHECK (one = 1),
  mode       TEXT NOT NULL CHECK (mode IN ('kv','shadow','cloud')),
  only_users TEXT NOT NULL DEFAULT ''
);
INSERT OR IGNORE INTO stmt_road (one, mode) VALUES (1, 'kv');
