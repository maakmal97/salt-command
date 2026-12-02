/* test/stage-on-book.mjs: 02 Dec 2026, CR4-KB's rice line. A ROW IS ON THE BOOK WHEN THE BOOK'S SALES HOLD IT, not only when the OPEN snapshot
 * lists it. The tap books an Accept into the Book at once; OPEN (derived) caught up later, so a stage tapped in between was drafted against the
 * book with that Accept row added a second time, and the drafter refused it: "matches 2 rows on the book, so which one is meant is a judgement".
 *   O1  ackRowWanted: no pending row is wanted when a live sale under the key is on the book, whatever OPEN says
 *   O2  stageAgainst drafts against the book as it is, one row under the key, which findRow names (the live refusal, reproduced and cured)
 *   O3  a cancelled sale under the key is no row: the pending row is still wanted
 *   O4  OPEN alone still counts, as before
 *   O5  an early handover's redate over a row OPEN does not list moves that one row, never a twin
 *   O7  a stage's preview reads the order's redate only while its row is not on the book under the stage's key (Fable's re-check)
 *   O6  the drafter's own lookup for a Cancellation, a Fulfilment or a Modification by key reads the book's sales when OPEN lags (Fable's review)
 * Every assertion is red under its own mutation (test/stage-on-book.mutations.json). */
import POSITION_ENGINE from "../engine/position.mjs";

export async function run({ ok }) {
  const S = await import("../engine/stages.mjs");
  const { findRow } = await import("../src/drafter.js");
  const DAY = "2026-12-02", CODE = "ZZ1-AAA";
  const rice = { customer: CODE, date: DAY, product: "rice", qty: 4, total: 32, delivery: 0, cash: 0, deliveredQty: 0, road: "site", trip: "t1", rid: "s901" };
  const key = POSITION_ENGINE.ovKey(rice);
  const pending = { row: JSON.stringify(Object.assign({}, rice, { rid: undefined })), status: "approved" };
  const entry = { payload: { orderKey: key } };
  /* the live shape: the Book's sales hold the row, OPEN (derived earlier) does not */
  const book = { sales: [rice], state: { OPEN: { byKey: {} } } };

  ok(S.ackRowWanted(book, entry, null) === false, "O1: a live sale under the key is on the book though OPEN does not list it, so no pending row is wanted");

  const ag = S.stageAgainst(book, entry, null, pending, false);
  const n = ag.ok ? ag.against.sales.filter((s) => POSITION_ENGINE.ovKey(s) === key).length : -1;
  ok(ag.ok && n === 1 && ag.waits === false, "O2: the stage is drafted against the book as it is, one row under the key (got " + n + ")");
  const f = ag.ok ? findRow(ag.against, key) : { err: "no book" };
  ok(!f.err && f.row && f.row.rid === "s901", "O2: the drafter names that one row by the key, no 'matches 2 rows' refusal (" + (f.err || "found") + ")");

  const gone = { sales: [Object.assign({}, rice, { cancelled: true })], state: { OPEN: { byKey: {} } } };
  ok(S.ackRowWanted(gone, entry, null) === true, "O3: a cancelled sale under the key is no row, so the pending row is still wanted");

  const openOnly = { sales: [], state: { OPEN: { byKey: { [key]: { key } } } } };
  ok(S.ackRowWanted(openOnly, entry, null) === false && S.keyOnBook(openOnly, key) === true, "O4: a key OPEN lists is on the book, as before");

  const rd = { entry: JSON.stringify({ payload: { orderKey: key, redate: true, fields: { date: "2026-12-03" } } }), status: "pending" };
  const ag2 = S.stageAgainst(book, { payload: { orderKey: POSITION_ENGINE.ovKey(Object.assign({}, rice, { date: "2026-12-03" })) } }, rd, pending, false);
  const all = ag2.ok ? ag2.against.sales.filter((s) => s.trip === "t1").length : -1;
  ok(ag2.ok && all === 1 && ag2.against.sales[0].date === "2026-12-03", "O5: the redate moves the one row OPEN does not list, never a twin (got " + all + ")");

  const { draftRow } = await import("../src/drafter.js");
  const full = { sales: [rice], purchases: [], state: { roster: [CODE], PRODUCTS: { salt: {}, rice: {} }, OPEN: { byKey: {} } } };
  const order = { id: "20261202002551-zzzzzz", u: "u1", code: CODE, product: "rice", qty: 4, total: 32, delivery: 0, paid: 0, moved: 0, ledgerKey: key,
    history: [{ status: "cancelled", by: "desk" }], payments: [], status: "cancelled", at: "2026-12-02T00:25:51Z", queued: {} };
  const ce = S.jobEntry("cancel", order, CODE, null, new Date("2026-12-02T05:00:00Z"));
  const dc = draftRow(ce, full);
  ok(ce.payload.kind === "Cancellation" && !ce.payload.rid && !dc.skip, "O6: a Cancellation by key drafts against the row OPEN does not list yet (" + (dc.skip || "drafted") + ")");
  const twin = { sales: [rice, Object.assign({}, rice, { rid: "s902" })], purchases: [], state: full.state };
  ok(!!draftRow(ce, twin).skip, "O6: and twins under the key are still refused, never guessed");
  const settled = { sales: [Object.assign({}, rice, { cash: 32, deliveredQty: 4 })], purchases: [], state: full.state };
  ok(!!draftRow(ce, settled).skip, "O6: and a row paid and handed over in full is no open row to amend");

  const moved = Object.assign({}, rice, { date: "2026-12-03" }), mk = POSITION_ENGINE.ovKey(moved), withRd = { queued: { redate: "2026-12-02T03:00:00.000Z" } };
  const booked = { sales: [moved], state: { OPEN: { byKey: {} } } }, notYet = { sales: [rice], state: { OPEN: { byKey: {} } } };
  ok(S.redateWanted(booked, { payload: { orderKey: mk } }, withRd) === false, "O7: a redate already booked under the stage's key is not read again, so no twin is rebuilt");
  ok(S.redateWanted(notYet, { payload: { orderKey: mk } }, withRd) === true && S.redateWanted(notYet, { payload: { orderKey: mk } }, { queued: {} }) === false,
    "O7: a redate not yet booked is read, and an order with none reads nothing");
}
