-- salt_tally, a D1 of its own (binding TALLY in both Workers): what is opened and tapped, counted. engine/tally.mjs writes it and nothing else does.
-- One row a day (Kuala Lumpur), an app (counter, admin or desk), a place and a control's name in the code; name '' is the place opened, n 0 is a control that was
-- on screen and not tapped. No account, order, device, word or moment is in it. Applied to salt_tally alone, never to salt_ledger.
CREATE TABLE IF NOT EXISTS tally (
  day   TEXT NOT NULL,
  app   TEXT NOT NULL CHECK (app IN ('counter', 'admin', 'desk')),
  place TEXT NOT NULL,
  name  TEXT NOT NULL,
  n     INTEGER NOT NULL CHECK (n >= 0),
  PRIMARY KEY (day, app, place, name)
) WITHOUT ROWID;
