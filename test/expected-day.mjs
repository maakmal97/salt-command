/* test/expected-day.mjs: VENDORS PART 4, THE EXPECTED DAY (docs/plan-vendors.html, 05 Dec 2026; his answer to Ask B of 25 Nov 2026). A purchase carries an optional `expectedOn`, the day he
 * expects it: given on a new purchase and on each extra book, set or cleared by a Correction, refused on a sale, offered only while the lot is still to arrive and kept after it lands.
 * By Ask B an approved purchase's day, or a change to it, sets its book's restock date through the existing `/expected` road, to the earliest expected day among that book's lots not yet
 * wholly received. Each check is red under its own mutation (test/expected-day.mutations.json):
 *   E   the entry road: the Worker's trade check and the drafter. E1 a day is carried to the entry and the draft row, and nothing is added without one; E2 each extra book carries its own day, never
 *       the first's; E3 a sale is refused (the Worker, a sale's extra book, a laptop's queued entry, the `more` bag); E4 a day that is no real day is refused, none or null stands; E5 a lot received
 *       in full on its order is refused its day (the Worker, an extra book, the drafter), a lot part or not at all received is not; E6 a day before the order's day is refused, the day itself stands
 *   C   the correction road (the Change sheet's): C1 a purchase takes a Correction setting a day, which the draft shows as a change; C2 a sale is refused one, by the engine's one ruler and by the
 *       fold's writer; C3 a lot that is wholly received is refused a new day, may have its day cleared, and a correction that leaves a day as it stands is no change; C4 a day before the order's is
 *       refused, and so is a correction moving the order's day past a day the lot carries (C4b, C4c: only a correction of the order's day or the day is held to it); C5 a correction that lands the lot while
 *       it sets a day is refused as the lot will stand; C8 a lot the correction leaves cancelled takes no new day, C8b nor one left never delivered (review of 05 Dec 2026);
 *       C6 the catalogue offers the day as an optional date field; C7 Salt Admin says Expected, never the key (the canvas's word, review of 05 Dec 2026)
 *   V   the save check the device sends through (the engine's vaultPendingOk), review of 05 Dec 2026: V1 a Correction setting or clearing the day, V2 a purchase with one, V3 an extra book with one, V4 prose refused
 *   D   the same on the page's own copy (stmt/maker-geo.js): D1..D3 as V1..V4 through makerGeo.pendingOk, D4 and D4b the real road, Record's Correct a row, sending the day and clearing it until a post leaves the page
 *   K   kept: a Goods received and a Correction of the units received leave the day on the row and the lot wholly received (K1 the fold's writer, K2 the Book's tap); K1c the Desk's History draws a correction of it as Expected
 *   R   the restock date: R1..R8 the pure rule over a book (earliest among the lots still to arrive, that book only, a landed, cancelled or defaulted lot left out, a pending purchase order counted,
 *       a day passed or more than a year ahead giving way to the next, an approved correction's day laid over its lot, an approved new lot the Book does not hold yet counted once); R9..R18 (R17 dropped, review of 05 Dec 2026: it read source text) the
 *       Worker over a real D1 and Book and a stand-in for the Counter's own store, which keeps a day by the site's own rules: an approved purchase sets it, a second with a later day leaves the
 *       earliest, a changed day moves it, a cleared day gives the next, a book alone, nothing for a sale or a purchase with no day, decide-many once an approval, the publish asked for, a date
 *       typed on the Desk stands until the next approval writes its own, and a site that refuses or cannot be reached never fails the approval; R5b today is the Kuala Lumpur day
 *   P   pricing stays still: P1 the PRICING snapshot from the frozen book with a day on every row equals the one without, byte for byte; P2 latestCogs reads the same lot and rate; P3 no cost reader names the key; P4 the
 *       drafter's COGS for a sale is the same
 * Invented codes in every fixture; days are the Kuala Lumpur day plus a number where the Worker's clock is read. */
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { objectState } from "./orderbook-harness.mjs";
import { frozenBook } from "./frozen.mjs";
import { Book } from "../src/book.js";
import POSITION_ENGINE from "../engine/position.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify;
const V = "v1581", AT_STAMP = "05 Dec 2026, 10:00 KL";
const KL = (n = 0, from = Date.now()) => new Date(from + 8 * 3600000 + n * 864e5).toISOString().slice(0, 10);
const ID = (n) => new Date(Date.UTC(2031, 2, 2, 10, 0, n)).toISOString();

export async function run({ ok, pageWork }) {
  const { draftRow } = await import("../src/drafter.js");
  const { makerTradeBatch, makerLedgerAmendment, makerInputCatalog } = await import("../src/maker-inputs.js");
  const R = await import("../src/book-read.js");
  const ENG = await import("../engine/apply.mjs");
  const D = await import("../src/expected-day.js");
  const { pricingFromBook, pricingDiffer } = await import("../engine/book-inputs.mjs");
  const E = POSITION_ENGINE;

  /* the frozen book with two invented vendors and lots of every kind: p901 landed in full with a day kept, p902 a pending purchase order, p903 an oil order paid and on the way */
  const fb = () => {
    const b = frozenBook(); b.roster.push("VX9-AAA", "VY9-BBB"); b.STATED_STOCK = 10;
    b.purchases.push(
      { rid: "p901", supplier: "VX9-AAA", product: "salt", date: "2031-01-01", qty: 20, total: 1000, cash: 1000, status: "paid", receivedQty: 20, receivedOn: "2031-01-04", expectedOn: "2031-01-03" },
      { rid: "p902", supplier: "VX9-AAA", product: "salt", date: "2031-01-05", qty: 10, total: 520, cash: 0, status: "unpaid", pending: true, expectedOn: "2031-01-20" },
      { rid: "p903", supplier: "VY9-BBB", product: "oil", date: "2031-01-06", qty: 8, total: 160, cash: 160, status: "paid", receivedQty: 0, inTransit: true, expectedOn: "2031-01-25" });
    return b;
  };
  const derived = { OPEN: { v: V, at: "2026-12-01T01:00:00.000Z", count: 0, byKey: {} }, TERMS: { creditDays: 7 }, REWARD: { stated: {} }, STOCK: { today: "2026-12-01", books: {} } };
  const pricing = { v: V, floors: { salt: { 1: 60 } }, sizes: [0.5, 1], byProduct: { salt: {}, oil: {}, candy: {}, rice: {} } };
  const bookOf = async (b = fb()) => {
    const B = new Book(objectState(), {}); let n = 0;
    B.clock = () => "2026-12-01T10:00:" + String(10 + (n++ % 50)).padStart(2, "0") + ".000Z";
    const call = async (path, init) => { const r = await B.fetch(new Request("https://book" + path, init)); return { status: r.status, ...(await r.json()) }; };
    await B.fetch(new Request("https://book/load", { method: "POST", body: J({ rev: "r", book: b, pricing, derived, v: V, stamped: AT_STAMP }) }));
    return { B, call, tap: (items) => call("/tap", { method: "POST", body: J({ items, day: "2031-03-02", v: V }) }), read: () => call("/read") };
  };
  const view = async (A) => R.bookOf({ ...(await A.read()), source: "book", rev: 1, derivedRev: 1 });
  const A0 = await bookOf(), fresh = await view(A0);
  const safe = (f) => { try { return f(); } catch (e) { return { error: "threw: " + e.message, skip: "threw: " + e.message }; } };   /* a check the code under test breaks is red, never a crash of the run */
  const buy = (patch = {}) => ({ at: ID(1), product: "salt", party: "VX9-AAA", date: "2031-03-02", qty: 10, total: 520, cash: 0, movedUnits: 0, ...patch });
  const batch = (op, body, book = fresh) => safe(() => makerTradeBatch(op, body, book));
  const err = (op, body, book = fresh) => batch(op, body, book).error || "";
  const amend = (rid, fields, book = fresh, more = {}) => safe(() => makerLedgerAmendment({ at: ID(9), rid, kind: "Correction", date: "2031-03-02", fields, ...more }, book));
  const saleRid = frozenBook().sales[frozenBook().sales.length - 1].rid;

  /* E: the entry road */
  const e1 = batch("purchase", buy({ expectedOn: "2031-03-20" })), plain = batch("purchase", buy());
  ok(e1.entry && e1.entry.payload.expectedOn === "2031-03-20" && e1.draft && e1.draft.row.expectedOn === "2031-03-20" && e1.draft.collection === "purchases",
    "E1: a purchase with an expected day carries it to the queued entry's payload and to the draft row: " + J([e1.error, e1.entry && e1.entry.payload.expectedOn, e1.draft && e1.draft.row]));
  ok(plain.entry && !("expectedOn" in plain.entry.payload) && !("expectedOn" in plain.draft.row) && !/expected/.test(plain.entry.raw) && !/Expected/.test(plain.draft.reasoning),
    "E1b: a purchase with none adds no key and no word to the entry, its text or its draft: " + J([plain.error, plain.entry && Object.keys(plain.entry.payload).filter((k) => /xpect/.test(k))]));
  ok(e1.entry && /, expected 2031-03-20,/.test(e1.entry.raw) && /Expected 2031-03-20; on approval the book's restock date follows the earliest day expected/.test(e1.draft.reasoning),
    "E1c: the entry's own text and the draft's reasoning say the day: " + J([e1.entry && e1.entry.raw, e1.draft && e1.draft.reasoning.slice(-260)]));

  const two = batch("purchase", { ...buy({ expectedOn: "2031-03-20" }), extras: [{ product: "oil", qty: 5, total: 100, cash: 0, movedUnits: 0, expectedOn: "2031-03-25" }, { product: "candy", qty: 4, total: 40, cash: 0, movedUnits: 0 }] });
  ok(two.drafts && two.drafts.length === 3 && two.drafts[0].row.expectedOn === "2031-03-20" && two.drafts[1].row.expectedOn === "2031-03-25" && !("expectedOn" in two.drafts[2].row)
    && two.entries[1].payload.expectedOn === "2031-03-25" && !("expectedOn" in two.entries[2].payload),
  "E2: each extra book carries its own expected day on its entry and row, an extra with none carries none, and none is taken from the first book: " + J([two.error, (two.drafts || []).map((d) => d.row.expectedOn || null)]));

  ok(/belongs to a purchase/.test(err("sale", buy({ expectedOn: "2031-03-20", delivery: 0, handover: "collected" }))),
    "E3a: the Worker's trade check refuses a sale that carries an expected day, in its own words: " + err("sale", buy({ expectedOn: "2031-03-20" })));
  const saleExtra = batch("sale", { ...buy({ delivery: 0, handover: "collected", cash: 0 }), extras: [{ product: "oil", qty: 1, total: 20, cash: 0, movedUnits: 0, expectedOn: "2031-03-25" }] });
  ok(/belongs to a purchase/.test(saleExtra.error || ""), "E3b: a sale's extra book carrying an expected day is refused too, never left out silently: " + J(saleExtra.error || saleExtra.drafts && saleExtra.drafts.map((d) => d.row)));
  const hand = (pay, direction = "SELL") => ({ at: ID(2), type: direction === "SELL" ? "SELL" : "BUY", party: "VX9-AAA", qty: 10, total: 520, status: "unpaid", raw: "hand-made", payload: { mode: "new", product: "salt", direction, party: "VX9-AAA", date: "2031-03-02", qty: 10, total: 520, delivery: 0, freight: 0, cash: 0, kg: 0, ...pay } });
  const dSale = safe(() => draftRow(hand({ expectedOn: "2031-03-20" }), fresh));
  ok(/a lot's, never a sale's/.test(dSale.skip || ""), "E3c: the drafter refuses an entry from a laptop's queue that makes a sale carry an expected day: " + J(dSale.skip || dSale.row));
  const dMore = safe(() => draftRow(hand({ more: { expectedOn: "2031-03-20" } }), fresh));
  ok(/a lot's, never a sale's/.test(dMore.skip || ""), "E3d: and one that tucks the day into the `more` bag, which reaches a row through the correctable keys both sides share: " + J(dMore.skip || dMore.row));
  const dMoreBuy = safe(() => draftRow(hand({ more: { expectedOn: "2031-03-20" } }, "BUY"), fresh));
  ok(dMoreBuy.row && dMoreBuy.row.expectedOn === "2031-03-20", "E3e: the same bag on a purchase is a day like any other: " + J(dMoreBuy.skip || dMoreBuy.row));

  const badDays = ["tomorrow", "2031-02-30", 20310320, "", "2031-3-2"], badDay = badDays.filter((d) => !/real date/.test(err("purchase", buy({ expectedOn: d }))));
  ok(badDay.length === 0 && !err("purchase", buy({ expectedOn: null })) && !err("purchase", buy()), "E4: a day that is no real day, a number or an empty string is refused, null and none stand: " + J(badDay));

  const full = err("purchase", buy({ movedUnits: 10, expectedOn: "2031-03-20" }));
  ok(/received in full/.test(full) && !err("purchase", buy({ movedUnits: 4, expectedOn: "2031-03-20" })) && !err("purchase", buy({ movedUnits: 9.99, expectedOn: "2031-03-20" })) && !err("purchase", buy({ movedUnits: 0, cash: 520, expectedOn: "2031-03-20" })),
    "E5: a lot received in full on its order is refused its day, one part received, one short of the whole by a hundredth and one paid and not received are not: " + full);
  const fullExtra = err("purchase", { ...buy(), extras: [{ product: "oil", qty: 5, total: 100, cash: 100, movedUnits: 5, expectedOn: "2031-03-25" }] });
  ok(/received in full/.test(fullExtra), "E5b: an extra book received in full is refused its day by its own units, the first book's none no excuse: " + fullExtra);
  const dFull = safe(() => draftRow(hand({ expectedOn: "2031-03-20", kg: 10 }, "BUY"), fresh));
  ok(/received in full/.test(dFull.skip || ""), "E5c: and the drafter refuses it on a laptop's queued entry as well: " + J(dFull.skip || dFull.row));

  const early = err("purchase", buy({ expectedOn: "2031-03-01" }));
  ok(/before the order's day/.test(early) && !err("purchase", buy({ expectedOn: "2031-03-02" })) && !err("purchase", buy({ expectedOn: "2031-03-03" })),
    "E6: a day before the order's is refused, the order's own day and the day after stand: " + early);
  const dEarly = safe(() => draftRow(hand({ expectedOn: "2031-03-01" }, "BUY"), fresh));
  ok(/before the order's day/.test(dEarly.skip || ""), "E6b: the drafter refuses it on a laptop's queued entry: " + J(dEarly.skip || dEarly.row));
  const dBad = safe(() => draftRow(hand({ expectedOn: "2031-02-30" }, "BUY"), fresh));
  ok(/not a date in YYYY-MM-DD/.test(dBad.skip || ""), "E4b: and a day that is no day on a laptop's queued entry: " + J(dBad.skip || dBad.row));

  /* E7: the road Salt Admin's Send takes, the Counter's maker over the Desk Worker and its D1: a purchase with a day is drafted with it, a sale with one is refused in the Desk's words */
  { const { world } = await import("./maker-trades.mjs"), wd = world();
    const rp = await wd.call("/all/maker/inputs/purchase", { at: "2099-10-05T01:00:00.000Z", product: "salt", party: "SX1-ZED", date: "2099-10-05", qty: 2, total: 80, cash: 0, movedUnits: 0, expectedOn: "2099-10-20" }), jp = await rp.json();
    const rs = await wd.call("/all/maker/inputs/sale", { at: "2099-10-05T01:01:00.000Z", product: "salt", party: "CX1-ZED", date: "2099-10-05", qty: 1, total: 130, cash: 0, movedUnits: 0, expectedOn: "2099-10-20" }), js = await rs.json();
    const row = (wd.drafts().find((d) => d.collection === "purchases") || {}).row || {};
    ok(rp.status === 200 && jp.ok && row.expectedOn === "2099-10-20" && row.pending === true && rs.status === 400 && /belongs to a purchase/.test(js.error || "") && wd.drafts().every((d) => d.collection === "purchases"),
      "E7: through the Counter's maker and the Desk Worker, a purchase posted with an expected day is drafted with it on its row, and a sale posted with one is refused and drafts nothing: " + J([rp.status, jp.error, row.expectedOn, rs.status, js.error])); }

  /* C: the correction road */
  const c1 = amend("p902", { expectedOn: "2031-01-25" });
  ok(c1.entry && c1.entry.payload.fields.expectedOn === "2031-01-25" && c1.draft && J(c1.draft.row.changes) === J([{ field: "expectedOn", from: "2031-01-20", to: "2031-01-25" }]) && c1.draft.amends === "p902",
    "C1: a Correction sets a purchase order's day, and its draft shows the change from the old day to the new: " + J([c1.error, c1.draft && c1.draft.row.changes]));
  const cNew = amend("p903", { expectedOn: "2031-02-02" });
  ok(cNew.draft && cNew.draft.row.changes[0].to === "2031-02-02", "C1b: a lot paid and on the way takes one too: " + J(cNew.error || cNew.draft.row.changes));
  const cSale = amend(saleRid, { expectedOn: "2031-03-20" });
  ok(/a lot's, never a sale's/.test(cSale.error || ""), "C2: a Correction naming a sale's row with an expected day is refused: " + J(cSale.error || cSale.draft && cSale.draft.row));
  const sRow = { customer: "VX9-AAA", qty: 1, total: 100, cash: 0, date: "2031-01-01" };
  ok(E.correctionFaults(sRow, { expectedOn: "2031-02-01" }, true).some((w) => /never a sale/.test(w)) && E.correctionFaults(sRow, { expectedOn: null }, true).some((w) => /never a sale/.test(w)) && E.correctionFaults(sRow, {}, true).length === 0,
    "C2b: the engine's one ruler refuses a day, and the clearing of one, on a sale, and nothing else of an empty patch: " + J(E.correctionFaults(sRow, { expectedOn: "2031-02-01" }, true)));
  let wrote = "not refused";
  try { ENG.applyAmend({ ...sRow }, { mode: "amend", kind: "Correction", date: "2031-03-02", fields: { expectedOn: "2031-02-01" } }, "SELL"); } catch (e) { wrote = e.message; }
  ok(/never a sale/.test(wrote), "C2c: the fold's own writer refuses it too, whatever road handed the patch to it: " + wrote);

  const landed = { rid: "p901", supplier: "VX9-AAA", product: "salt", date: "2031-01-01", qty: 20, total: 1000, cash: 1000, receivedQty: 20, receivedOn: "2031-01-04", expectedOn: "2031-01-03" };
  const cLanded = amend("p901", { expectedOn: "2031-02-01" });
  ok(/wholly received/.test(cLanded.error || ""), "C3: a Correction giving a wholly received lot a new day is refused: " + J(cLanded.error || cLanded.draft && cLanded.draft.row.changes));
  const cClear = amend("p901", { expectedOn: null });
  ok(cClear.draft && cClear.draft.row.changes[0].field === "expectedOn" && cClear.draft.row.changes[0].to === null, "C3b: the day on a lot that has landed may be cleared: " + J(cClear.error || cClear.draft.row.changes));
  ok(E.correctionFaults(landed, { expectedOn: "2031-01-03" }, false).length === 0 && E.correctionFaults(landed, { expectedOn: "2031-01-04" }, false).some((w) => /wholly received/.test(w)),
    "C3c: a day the landed lot already carries is no change, so is not refused as new, and any other day is: " + J(E.correctionFaults(landed, { expectedOn: "2031-01-04" }, false)));
  const cEarly = amend("p902", { expectedOn: "2031-01-04" });
  ok(/before the order's day/.test(cEarly.error || "") && amend("p902", { expectedOn: "2031-01-05" }).draft, "C4: a Correction to a day before the lot's order day is refused, its own day stands: " + J(cEarly.error));
  /* 05 Dec 2026, Vendors part 4 review: the order's day moved past the day the lot already carries is refused as one setting a day before the order's is, and a lot the correction leaves cancelled
     or never delivered takes no new day (the wholly-received test strips the cancelled flag and reads a defaulted lot as nothing received) */
  const lotD = { rid: "p950", supplier: "VX9-AAA", product: "salt", date: "2031-03-01", qty: 10, total: 500, cash: 0, pending: true, expectedOn: "2031-03-10" };
  const pastDay = E.correctionFaults(lotD, { date: "2031-03-15" }, false);
  ok(pastDay.some((w) => /before the order's day/.test(w)) && E.correctionFaults(lotD, { date: "2031-03-10" }, false).length === 0 && E.correctionFaults(lotD, { date: "2031-03-05" }, false).length === 0
    && /before the order's day/.test(amend("p902", { date: "2031-01-25" }).error || "") && !!amend("p902", { date: "2031-01-19" }).draft,
    "C4b: a Correction moving the order's day past the day the lot carries is refused (by the ruler and by the Correction's road), the day itself and one before it stand: " + J([pastDay, amend("p902", { date: "2031-01-25" }).error]));
  ok(E.correctionFaults({ ...lotD, date: "2031-03-20" }, { qty: 12 }, false).length === 0 && E.correctionFaults({ ...lotD, date: "2031-03-20" }, { expectedOn: "2031-03-10" }, false).length === 0,
    "C4c: a row whose order day already stands past its day takes a Correction of anything else, and one that leaves the day as it stands, so only a correction of the order's day or the day is held to it: " + J(E.correctionFaults({ ...lotD, date: "2031-03-20" }, { qty: 12 }, false)));
  const lotP = { rid: "p902", supplier: "VX9-AAA", product: "salt", date: "2031-01-05", qty: 10, total: 520, cash: 0, status: "unpaid", pending: true, expectedOn: "2031-01-20" };
  const lotX = { ...lotP, cancelled: true, cancelledOn: "2031-01-08", expectedOn: undefined }, lotN = { ...lotP, pending: false, cash: 520, status: "paid", receivedQty: 0, defaulted: true, expectedOn: undefined };
  const toCancel = E.correctionFaults(lotP, { cancelled: true, cancelledOn: "2031-01-08", expectedOn: "2031-02-01" }, false), onCancelled = E.correctionFaults(lotX, { expectedOn: "2031-02-01" }, false);
  ok(toCancel.some((w) => /would be cancelled/.test(w)) && onCancelled.some((w) => /would be cancelled/.test(w)) && E.correctionFaults(lotP, { cancelled: true, cancelledOn: "2031-01-08" }, false).length === 0 && E.correctionFaults(lotX, { expectedOn: null }, false).length === 0
    && /would be cancelled/.test(amend("p902", { cancelled: true, cancelledOn: "2031-01-08", expectedOn: "2031-02-01" }).error || ""),
    "C8: a lot the correction leaves cancelled takes no new day (one cancelled by this correction, one already cancelled, and by the Correction's road), while cancelling it alone, or clearing its day, is allowed: " + J([toCancel, onCancelled]));
  const toDefault = E.correctionFaults(lotP, { defaulted: true, expectedOn: "2031-02-01" }, false), onDefaulted = E.correctionFaults(lotN, { expectedOn: "2031-02-01" }, false);
  ok(toDefault.some((w) => /never delivered/.test(w)) && onDefaulted.some((w) => /never delivered/.test(w)) && E.correctionFaults(lotN, { expectedOn: null }, false).length === 0 && E.correctionFaults(lotN, { note: "chased" }, false).length === 0,
    "C8b: a lot the correction leaves never delivered takes no new day (one defaulted by this correction, one already so), while clearing its day or correcting something else is allowed: " + J([toDefault, onDefaulted]));
  const lands = E.correctionFaults({ ...landed, receivedQty: 5, expectedOn: undefined }, { receivedQty: 20, expectedOn: "2031-02-01" }, false);
  ok(lands.some((w) => /wholly received/.test(w)) && E.correctionFaults({ ...landed, receivedQty: 5 }, { receivedQty: 10, expectedOn: "2031-02-01" }, false).length === 0,
    "C5: a Correction that lands the lot while it sets a day is refused as the lot will stand, and one that leaves it part received is not: " + J(lands));
  const cat = safe(() => makerInputCatalog(fresh));
  ok((cat.correctionFields || []).some((f) => f.field === "expectedOn" && f.kind === "date" && !f.required), "C6: the catalogue offers the day as an optional date field, which the Change sheet draws: " + J((cat.correctionFields || []).filter((f) => f.field === "expectedOn")));

  /* the Change sheet and Record's Correct a row draw the field in his words: the page the owner is served says Expected, never the key.
     05 Dec 2026, Vendors part 4 review: the word is Expected, as the settled canvas draws it (ChangeSheet and LogSheet) and the plan's One word a spot has it, not Expected on: the card, the sheet and Approve
     read one table (FIELDW), so Part 7 draws the Change sheet from it with the word the canvas has. */
  { const { richOwnerPage } = await import("./maker-act.mjs"), p = await richOwnerPage({ pageWork, probe: true, bare: true });
    try { await p.work.quiet(); const said = p.w.__owner("fieldWord")("expectedOn"), other = p.w.__owner("fieldWord")("receivedOn");
      ok(said === "Expected" && other === "Received on", "C7: Salt Admin says Expected for the field, as the canvas has it and as it says Received on for its sibling, and never the key: " + J([said, other])); }
    finally { p.w.close(); } }

  /* V and D: THE DEVICE KEEPS WHAT IT SENDS (05 Dec 2026, Vendors part 4 review, high). Every Send on Salt Admin is saved first through the save check, `makerSave` (stmt/owner.js), which is the engine's
   * `vaultPendingOk`; the copy the page loads is `stmt/maker-geo.js`, generated from the master. It did not list `expectedOn`, so the page refused to send the day at all, on a Correction, a purchase and an
   * extra book alike ("This saved entry cannot be sent. Discard it."), and the checks of the Worker road (E7) and the Correction road (C1) never met it, since each calls the Worker or the engine directly.
   * V reads the engine's own function and is aimed at engine/position.mjs; D reads the page's copy and drives Record's Correct a row on the real page, aimed at stmt/maker-geo.js. */
  const rec = (path, body) => ({ path, body });
  const fix = (fields) => rec("/all/maker/inputs/ledger-amend", { at: ID(9), rid: "p902", kind: "Correction", date: "2031-03-02", fields });
  const buyRec = (patch = {}) => rec("/all/maker/inputs/purchase", { at: ID(1), product: "salt", party: "SX1-ZED", date: "2031-03-02", qty: 10, total: 520, cash: 0, movedUnits: 0, ...patch });
  const oilExtra = (day) => ({ product: "oil", qty: 5, total: 100, cash: 0, movedUnits: 0, ...(day === undefined ? {} : { expectedOn: day }) });
  const PROSE = "next week or so";
  const readSaved = (keeps) => ({
    set: keeps(fix({ expectedOn: "2031-03-20" })), clear: keeps(fix({ expectedOn: null })), control: keeps(fix({ receivedOn: "2031-03-20" })),
    buy: keeps(buyRec({ expectedOn: "2031-03-20" })), buyNone: keeps(buyRec()), extra: keeps(buyRec({ extras: [oilExtra("2031-03-25")] })), extraNone: keeps(buyRec({ extras: [oilExtra()] })),
    proseFix: keeps(fix({ expectedOn: PROSE })), proseBuy: keeps(buyRec({ expectedOn: PROSE })), proseExtra: keeps(buyRec({ extras: [oilExtra(PROSE)] })) });
  const sv = readSaved((r) => { try { return E.vaultPendingOk(JSON.parse(J(r)), () => false); } catch (e) { return "threw: " + e.message; } });
  ok(sv.set === true && sv.clear === true && sv.control === true, "V1: the save check keeps a Correction that sets the day and one that clears it, as it keeps one of the day's sibling, receivedOn: " + J([sv.set, sv.clear, sv.control]));
  ok(sv.buy === true && sv.buyNone === true, "V2: and a purchase that carries a day, as a purchase with none: " + J([sv.buy, sv.buyNone]));
  ok(sv.extra === true && sv.extraNone === true, "V3: and an extra book that carries its own day, as one with none: " + J([sv.extra, sv.extraNone]));
  ok(sv.proseFix === false && sv.proseBuy === false && sv.proseExtra === false, "V4: and refuses prose in the day on a Correction, a purchase and an extra book, so a name cannot ride in it (rule 2): " + J([sv.proseFix, sv.proseBuy, sv.proseExtra]));

  { const { richOwnerPage, byAct, enter, wakeForms } = await import("./maker-act.mjs");
    const p = await richOwnerPage({ pageWork, probe: true, bare: true, inputsAnswer: (j) => ({ ...j, catalog: { ...j.catalog,
      correctionFields: [...j.catalog.correctionFields, { field: "expectedOn", kind: "date", required: false }],
      rows: [...j.catalog.rows, { rid: "row-2", party: "SX1-ZED", product: "oil", date: "2026-09-02", qty: 3, total: 90, direction: "BUY" }] } }) });
    try {
      await p.work.quiet();
      const dv = readSaved((r) => { try { return p.w.__owner("makerGeo").pendingOk(JSON.parse(J(r)), () => false); } catch (e) { return "threw: " + e.message; } });
      ok(dv.set === true && dv.clear === true && dv.control === true, "D1: the check Salt Admin's page saves a Send through keeps a Correction that sets the day and one that clears it: " + J([dv.set, dv.clear, dv.control]));
      ok(dv.buy === true && dv.buyNone === true && dv.extra === true && dv.extraNone === true, "D2: and a purchase and an extra book that carry a day, as those with none (Log a purchase and Add a book send them, Part 6): " + J([dv.buy, dv.buyNone, dv.extra, dv.extraNone]));
      ok(dv.proseFix === false && dv.proseBuy === false && dv.proseExtra === false, "D3: and refuses prose in the day on all three, on the page's own copy: " + J([dv.proseFix, dv.proseBuy, dv.proseExtra]));
      /* the real road: Record's Correct a row, a purchase's row, Expected, a day, Add, Send; then Clear it, Send. A Send that the save check refuses throws before anything leaves the page */
      const d = p.d, quiet = () => p.work.quiet(), posts = () => p.posts.filter((x) => x.route === "/all/maker/inputs/ledger-amend");
      const form = () => d.querySelector('#makerInputs section.maker-input[data-form="correct-a-row"]');
      const choose = async (sel, v) => { sel.value = v; sel.dispatchEvent(new p.w.Event("change", { bubbles: true })); await quiet(); };
      /* 06 Dec 2026, Vendors part 8: Record is retired; the forms are drawn on the first home that opens one, so New customer's row wakes them and each form is read where it stands */ await wakeForms(d, p.work);
      await choose(byAct(form(), "record.amend.row"), "row-2"); await choose(byAct(form(), "record.amend.field"), "expectedOn");
      const offered = [...byAct(form(), "record.amend.field").options].map((o) => o.textContent);
      byAct(form(), "record.amend.value").value = "2026-09-20"; byAct(form(), "record.amend.add-change").click(); await quiet();
      byAct(form(), "record.amend.send").click(); await quiet();
      const first = posts().slice(), kept = p.w.localStorage.getItem("saltMakerPending:/all/maker/inputs/ledger-amend");
      ok(first.length === 1 && first[0].body.rid === "row-2" && first[0].body.kind === "Correction" && J(first[0].body.fields) === J({ expectedOn: "2026-09-20" }) && kept === null && offered.includes("Expected"),
        "D4: on the real page, Record's Correct a row sends a purchase's day (Expected, a day, Add, Send), the Desk confirms it and nothing is left kept on the device: " + J([offered, first.map((x) => x.body), kept]));
      await choose(byAct(form(), "record.amend.row"), "row-2"); await choose(byAct(form(), "record.amend.field"), "expectedOn");
      byAct(form(), "record.amend.clear-field").click(); await quiet();
      byAct(form(), "record.amend.send").click(); await quiet();
      const second = posts().slice(first.length);
      ok(second.length === 1 && second[0].body.rid === "row-2" && J(second[0].body.fields) === J({ expectedOn: null }) && p.w.localStorage.getItem("saltMakerPending:/all/maker/inputs/ledger-amend") === null,
        "D4b: and Clear it sends the day cleared the same way: " + J(second.map((x) => x.body)));
    } finally { p.w.close(); } }

  /* K: kept after the lot lands */
  const lot0 = { rid: "p902", supplier: "VX9-AAA", product: "salt", date: "2031-01-05", qty: 10, total: 520, cash: 0, status: "unpaid", pending: true, expectedOn: "2031-01-20" };
  const kept = (pay) => { const r = structuredClone(lot0); try { ENG.applyAmend(r, { mode: "amend", date: "2031-01-12", ...pay }, "BUY"); } catch (e) { return { err: e.message }; } return r; };
  const kRecv = kept({ kind: "Receipt", kg: 10, cash: 0 }), kFix = kept({ kind: "Correction", fields: { pending: false, receivedQty: 10, receivedOn: "2031-01-12" } });
  ok(kRecv.expectedOn === "2031-01-20" && E.poRecvUnits(kRecv) >= 10 - 1e-9 && kFix.expectedOn === "2031-01-20" && E.poRecvUnits(kFix) >= 10 - 1e-9,
    "K1: a Goods received and a Correction of the units received leave the day on the lot, now wholly received: " + J([kRecv.err || [kRecv.expectedOn, E.poRecvUnits(kRecv)], kFix.err || [kFix.expectedOn, E.poRecvUnits(kFix)]]));
  const kSet = kept({ kind: "Correction", fields: { expectedOn: "2031-01-26" } });
  ok(kSet.expectedOn === "2031-01-26" && /expectedOn 2031-01-20 to 2031-01-26/.test(kSet.mod || ""), "K1b: a Correction of the day writes it and leaves its old day in the row's trail: " + J([kSet.err || kSet.expectedOn, kSet.mod]));
  /* 05 Dec 2026, Vendors part 4 review: the Desk's History for a row draws the field in its word, not the key, once a correction of the day is applied (the table is MOD_LABEL in the master) */
  { const { openMaster } = await import("../tools/payload.mjs"), { w: dw } = await openMaster();
    try { const html = String(dw.eval("modHtml(" + J(kSet.mod || "") + ",'2031-01-12')"));
      ok(/<i>Expected<\/i>/.test(html) && !/expectedOn/.test(html) && /2031-01-20/.test(html) && /2031-01-26/.test(html),
        "K1c: the Desk draws a correction of the day as Expected, the old day then the new, and never the key: " + html); }
    finally { if (dw.close) dw.close(); } }
  const A1 = await bookOf();
  { const item = (r) => ({ id: r.entry.at, status: "approved", collection: r.draft.collection, amends: r.draft.amends, amendKind: r.draft.amendKind, row: r.draft.row, entry: r.entry });
    const rcpt = safe(() => makerLedgerAmendment({ at: ID(20), rid: "p902", kind: "Receipt", date: "2031-03-02", movedUnits: 10 }, fresh)), t = await A1.tap([item(rcpt)]);
    const after = (await view(A1)).purchases.find((p) => p.rid === "p902") || {};
    ok(!rcpt.error && t.ok && after.expectedOn === "2031-01-20" && E.poRecvUnits(after) >= 10 - 1e-9,
      "K2: booked through the Book's tap, a Goods received on the lot leaves its expected day on the row: " + J([rcpt.error, t.ok, t.refused, after.expectedOn, E.poRecvUnits(after)])); }

  /* R: the pure rule over a book */
  const lotOf = (rid, product, expectedOn, more = {}) => ({ rid, supplier: "VX9-AAA", product, date: "2031-01-01", qty: 10, total: 500, cash: 0, pending: true, expectedOn, ...more });
  const days = (purchases, ids = ["d1"], context = null, today = "2031-03-02", book = {}) => { const ctx = context || [{ id: "d1", amends: "p1", row: { product: "salt", changes: [{ field: "expectedOn", from: null, to: "2031-03-20" }] } }];
    return D.restockDays({ purchases, pricing: { byProduct: { salt: {}, oil: {} } }, ...book }, ctx, ctx.filter((d) => ids.includes(d.id)), today); };
  const on = (r, product = "salt") => (r.find((x) => x.product === product) || {}).on || null;
  const open1 = [lotOf("p1", "salt", "2031-03-20"), lotOf("p2", "salt", "2031-03-10"), lotOf("p3", "salt", "2031-04-01", { pending: false, cash: 500, receivedQty: 3 })];
  ok(on(days(open1)) === "2031-03-10", "R1: the book's restock date is the earliest expected day among its lots still to arrive, a pending order and a part received lot alike: " + J(days(open1)));
  const mixed = [lotOf("p1", "salt", "2031-03-20"), lotOf("o1", "oil", "2031-03-05")];
  ok(J(days(mixed)) === J([{ product: "salt", on: "2031-03-20" }]) && on(days(mixed, ["d1"], [{ id: "d1", amends: "o1", row: { product: "oil", changes: [{ field: "expectedOn", from: null, to: "2031-03-05" }] } }]), "oil") === "2031-03-05",
    "R2: for the book the approval touched and no other: salt's lots do not set oil's date, nor oil's salt's: " + J([days(mixed), days(mixed, ["d1"], [{ id: "d1", amends: "o1", row: { product: "oil", changes: [{ field: "expectedOn", from: null, to: "2031-03-05" }] } }])]));
  const moving = [{ id: "d1", amends: "p1", row: { product: "salt", changes: [{ field: "expectedOn", from: null, to: "2031-03-20" }, { field: "product", from: "salt", to: "oil" }] } }];
  const afterMove = days([lotOf("p1", "oil", "2031-03-20"), lotOf("p2", "salt", "2031-03-10")], ["d1"], moving);
  ok(on(afterMove) === "2031-03-10" && on(afterMove, "oil") === "2031-03-20", "R2b: a correction that gives a lot a day and moves it to another book touches both books, the one it left and the one it joined: " + J(afterMove));
  const landedFull = [lotOf("p1", "salt", "2031-03-20"), lotOf("p2", "salt", "2031-03-04", { pending: false, cash: 500, receivedQty: 10, receivedOn: "2031-03-04" }), lotOf("p3", "salt", "2031-03-04", { pending: false, cash: 500 })];
  ok(on(days(landedFull)) === "2031-03-20", "R3: a lot wholly received (by its units, or by no word of its arriving at all) sets nothing, its day kept on the row but not counted: " + J(days(landedFull)));
  const ended = [lotOf("p1", "salt", "2031-03-20"), lotOf("p2", "salt", "2031-03-04", { cancelled: true }), lotOf("p3", "salt", "2031-03-04", { defaulted: true, pending: false, cash: 500, receivedQty: 0 })];
  ok(on(days(ended)) === "2031-03-20", "R4: a cancelled lot and one never delivered set nothing: " + J(days(ended)));
  const lapsed = [lotOf("p1", "salt", "2031-03-20"), lotOf("p2", "salt", "2031-03-01"), lotOf("p4", "salt", "2033-03-02"), lotOf("p5", "salt", "2031-03-02")];
  ok(on(days(lapsed)) === "2031-03-02" && on(days(lapsed.filter((p) => p.rid !== "p5"))) === "2031-03-20" && days([lotOf("p1", "salt", "2031-03-01")], ["d1"], [{ id: "d1", amends: "p1", row: { product: "salt", changes: [{ field: "expectedOn", from: null, to: "2031-03-01" }] } }]).length === 0,
    "R5: a day that has passed (the lot is late) gives way to the next, today's own day stands, a day more than a year ahead is left to the next, and a book with no day to give is not written: " + J(days(lapsed)));
  const onlyFar = (day) => days([lotOf("p1", "salt", day)], ["d1"], [{ id: "d1", amends: "p1", row: { product: "salt", changes: [{ field: "expectedOn", from: null, to: day }] } }]);
  ok(on(onlyFar("2032-03-02")) === "2032-03-02" && onlyFar("2032-03-03").length === 0, "R5c: the site keeps a day within a year (366 days, as its own rule has it): a lot whose only day is 366 days ahead stands, 367 gives none: " + J([onlyFar("2032-03-02"), onlyFar("2032-03-03")]));
  const overlay = [lotOf("p1", "salt", "2031-03-20")];
  const lay = [{ id: "d1", amends: "p1", row: { product: "salt", changes: [{ field: "expectedOn", from: "2031-03-20", to: "2031-03-08" }] } }];
  ok(on(days(overlay, ["d1"], lay)) === "2031-03-08" && days(overlay, ["d1"], [{ id: "d1", amends: "p1", row: { product: "salt", changes: [{ field: "expectedOn", from: "2031-03-20", to: null }] } }]).length === 0,
    "R6: an approved correction's day is laid over the lot it names (a cleared day leaves none), though the book read has not booked it yet: " + J(days(overlay, ["d1"], lay)));
  const draftLot = { id: "d9", amends: null, row: { supplier: "VX9-AAA", product: "salt", date: "2031-03-02", qty: 10, total: 500, cash: 0, pending: true, status: "unpaid", expectedOn: "2031-03-06" } };
  const withRids = { ...draftLot, row: { ...draftLot.row, rids: ["p77"] } };
  ok(on(days([lotOf("p1", "salt", "2031-03-20")], ["d9"], [draftLot])) === "2031-03-06"
    && on(days([lotOf("p1", "salt", "2031-03-20"), lotOf("p77", "salt", "2031-03-06")], ["d9"], [withRids])) === "2031-03-06"
    && on(days([lotOf("p1", "salt", "2031-03-20"), lotOf("p77", "salt", "2031-03-30")], ["d9"], [{ ...withRids, row: { ...withRids.row, expectedOn: "2031-03-06" } }, { id: "d10", amends: "p77", row: { product: "salt", changes: [{ field: "expectedOn", from: "2031-03-06", to: "2031-03-30" }] } }])) === "2031-03-20",
    "R7: an approved new lot the Book does not hold yet is counted once, and one it does hold (its rid is on the draft) is read from the Book, so a later correction of its day is not undone by the draft's first: " + J(days([lotOf("p1", "salt", "2031-03-20")], ["d9"], [draftLot])));
  ok(days(open1, ["dx"]).length === 0 && days(open1, ["d1"], [{ id: "d1", amends: "p1", row: { product: "salt", changes: [{ field: "qty", from: 1, to: 2 }] } }]).length === 0
    && days(open1, ["d1"], [{ id: "d1", amends: null, row: { supplier: "VX9-AAA", product: "salt", date: "2031-03-02", qty: 1, total: 5 } }]).length === 0,
  "R8: an approval that names no expected day (another draft's, a correction of another field, a purchase with none) sets nothing: " + J([days(open1, ["dx"]), days(open1, ["d1"], [{ id: "d1", amends: "p1", row: { product: "salt", changes: [{ field: "qty", from: 1, to: 2 }] } }])]));
  ok(days(open1, ["d1"], null, "2031-03-02", { pricing: { byProduct: { oil: {} } } }).length === 0 && on(days(open1, ["d1"], null, "2031-03-02", { pricing: null })) === "2031-03-10",
    "R8b: a book the pricing snapshot does not hold is not written (the site's own gate, as /expected's route has it), and a book with no snapshot read is not held to it: " + J(days(open1, ["d1"], null, "2031-03-02", { pricing: { byProduct: { oil: {} } } })));

  /* R9..R15: the Worker, over a real SQLite D1 and the real Book */
  const worker = (await import("../src/worker.js")).default;
  const { buildSeed } = await import("../tools/d1.mjs");
  const { bindBook } = await import("../src/drafter.js");
  const { expectedSet, expectedLive } = await import("../stmt/orders.js");
  const world = async (siteOver = {}) => {
    const T = (n) => KL(n);
    const b = fb();
    b.purchases = b.purchases.filter((p) => !["p901", "p902", "p903"].includes(p.rid)).concat([
      { rid: "p901", supplier: "VX9-AAA", product: "salt", date: T(-9), qty: 20, total: 1000, cash: 1000, status: "paid", receivedQty: 20, receivedOn: T(-6), expectedOn: T(2) },   /* landed: its day is kept, never counted */
      { rid: "p902", supplier: "VX9-AAA", product: "salt", date: T(-3), qty: 10, total: 520, cash: 0, status: "unpaid", pending: true, expectedOn: T(20) },   /* a purchase order */
      { rid: "p903", supplier: "VY9-BBB", product: "oil", date: T(-3), qty: 8, total: 160, cash: 160, status: "paid", receivedQty: 0, inTransit: true, expectedOn: T(7) },
      { rid: "p904", supplier: "VX9-AAA", product: "salt", date: T(-3), qty: 5, total: 250, cash: 0, status: "unpaid", pending: true, cancelled: true, cancelledOn: T(-2), expectedOn: T(1) }]);
    const { NOTES, ...bookless } = b;
    const ledger = { ...bookless, PRICING: pricing, ...derived };
    const db = new DatabaseSync(":memory:");
    for (const f of readdirSync(join(REPO, "migrations")).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(join(REPO, "migrations", f), "utf8"));
    db.exec(buildSeed({ v: V, stamped: AT_STAMP, ledger }).sql);
    db.exec("UPDATE book_tap SET mode='on'"); db.exec("UPDATE book_read SET mode='book'");
    const mk = (a, sql) => { const st = db.prepare(sql); return { sql, run() { const r = st.run(...a); return { meta: { changes: Number(r.changes || 0) } }; }, first() { const r = st.get(...a); return r === undefined ? null : r; }, all() { return { results: st.all(...a) }; } }; };
    const D1 = { prepare(sql) { const o = mk([], sql); o.bind = (...a) => mk(a, sql); return o; },
      batch(list) { db.exec("BEGIN"); try { const out = list.map((s) => s.run()); db.exec("COMMIT"); return out; } catch (e) { db.exec("ROLLBACK"); throw e; } } };
    const os = objectState(), book = new Book(os, {}); let t = 0;
    book.clock = () => "2026-12-05T10:00:" + String(10 + (t++ % 50)).padStart(2, "0") + ".000Z";
    await (await book.fetch(new Request("https://book/load", { method: "POST", body: J({ rev: "r", book: b, pricing, derived, v: V, stamped: AT_STAMP }) }))).json();
    const ns = { idFromName: (n) => n, get: () => ({ fetch: (r) => book.fetch(r) }) };
    const sets = [], kv = new Map(), puts = []; let expected = {};
    const SALT_QUEUE = { get: async (k, type) => { const v = kv.get(k) ?? null; return type === "json" && v ? JSON.parse(v) : v; }, put: async (k, v) => { puts.push([k, v]); kv.set(k, v); }, delete: async (k) => kv.delete(k), list: async () => ({ keys: [], list_complete: true }) };
    const site = { status: 200, ...siteOver };
    const STMT_SITE = { fetch: async (url, init = {}) => {
      const p = new URL(url).pathname;
      if (p === "/desk/expected" && init.method === "POST") { sets.push(JSON.parse(init.body)); if (site.throws) throw new Error("the site is down");
        if (site.status !== 200) return Response.json({ ok: false, error: "the site said no" }, { status: site.status });
        const r = expectedSet(expected, JSON.parse(init.body).product, JSON.parse(init.body).on, new Date().toISOString());   /* the site's own rules: a day today or ahead, within a year */
        if (r.error) return Response.json({ ok: false, error: r.error }, { status: 400 });
        expected = r.expected; return Response.json({ ok: true, expected }); }
      return Response.json({ ok: true, orders: [], claims: [], threads: [] });
    } };
    const env = { REQUIRE_ACCESS: "0", SALT_WRITE_KEY: "wk", COUNTER_MAKER_KEY: "mk-fixture-key-0123456789abcdef0123", BOOK: ns, SALT_LEDGER: D1, SALT_QUEUE, STMT_SITE, STMT_DESK_KEY: "desk-key" };
    bindBook(D1, ns);
    const waits = [];
    const call = async (path, body) => { const r = await worker.fetch(new Request("https://salt.test" + path, { method: "POST", headers: { "X-Salt-Key": "wk", "X-Counter-Maker-Key": env.COUNTER_MAKER_KEY, "content-type": "application/json" }, body: J(body || {}) }), env, { waitUntil(p) { waits.push(p); } }); await Promise.all(waits.splice(0)); let j = null; try { j = await r.json(); } catch (e) { j = null; } return { status: r.status, body: j }; };
    const put = (id, collection, entry, row, extra = {}) => db.prepare("INSERT INTO draft (id,status,collection,entry,row,reasoning,flags,party,product,date,qty,total,cost,amends,amend_kind,drafter,drafted_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(id, "pending", collection, J(entry), J(row), "r", "[]", null, row.product || "salt", row.date || null, row.qty == null ? null : row.qty, row.total == null ? null : row.total, null, extra.amends || null, extra.amendKind || null, "test", id);
    const rowOf = (id) => JSON.parse(db.prepare("SELECT row FROM draft WHERE id=?").get(id).row), status = (id) => db.prepare("SELECT status FROM draft WHERE id=?").get(id).status;
    const readNow = async () => R.bookOf({ ...(await (await book.fetch(new Request("https://book/read"))).json()), source: "book", rev: 1, derivedRev: 1 });
    /* a purchase and a correction as the Counter's roads draft them, filed pending under Approve */
    let n = 30;
    const newLot = async (patch, extras) => { const id = ID(n++), made = makerTradeBatch("purchase", { at: id, product: "salt", party: "VX9-AAA", date: T(0), qty: 10 + n - 30, total: 500 + n, cash: 0, movedUnits: 0, ...patch, ...(extras ? { extras } : {}) }, await readNow());
      if (made.error) throw new Error(made.error); const es = made.entries || [made.entry], ds = made.drafts || [made.draft]; es.forEach((e, i) => put(e.at, ds[i].collection, e, ds[i].row)); return es.map((e) => e.at); };
    const change = async (rid, fields) => { const id = ID(n++), made = makerLedgerAmendment({ at: id, rid, kind: "Correction", date: T(0), fields }, await readNow());
      if (made.error) throw new Error(made.error); put(id, made.draft.collection, made.entry, made.draft.row, { amends: made.draft.amends, amendKind: made.draft.amendKind }); return id; };
    const approve = (id) => call("/drafts/" + encodeURIComponent(id) + "/approve");
    return { T, db, env, sets, puts, kv, site, siteDay: (b) => expectedLive(expected)[b] || null, call, put, rowOf, status, readNow, newLot, change, approve, book };
  };

  const W = await world(), T = W.T;
  const id1 = (await W.newLot({ expectedOn: T(10) }))[0], a1 = await W.approve(id1);
  ok(a1.status === 200 && a1.body && a1.body.ok && W.status(id1) === "approved" && J(W.sets) === J([{ product: "salt", on: T(10), }]),
    "R9: approving a purchase that carries a day sets its book's restock date through the site's /expected, to the earliest day among the book's lots still to arrive (here its own, ahead of the purchase order's day), once: " + J([a1.status, W.sets]));
  ok(W.siteDay("salt") === T(10), "R9c: and the site's own rules take it (a day today or ahead, within a year), so the Counter's map holds the day: " + W.siteDay("salt"));
  ok(W.puts.some(([k, v]) => k === "publish:wanted" && JSON.parse(v).reason === "restock date"), "R9b: and asks for a publish as /expected does, so the Counter's price list follows: " + J(W.puts.map(([k]) => k)));
  const id2 = (await W.newLot({ expectedOn: T(30) }))[0]; await W.approve(id2);
  ok(W.sets.length === 2 && W.sets[1].product === "salt" && W.sets[1].on === T(10), "R10: a second purchase with a later day leaves the earliest (the first's) as the date: " + J(W.sets));
  const idc = await W.change("p902", { expectedOn: T(4) }); const ac = await W.approve(idc);
  ok(ac.status === 200 && W.sets.length === 3 && W.sets[2].on === T(4) && W.status(idc) === "approved", "R11: an approved correction that changes a day moves the date to the new earliest: " + J([ac.status, W.sets]));
  const rid1 = W.rowOf(id1).rids && W.rowOf(id1).rids[0];
  const idx = await W.change(rid1, { expectedOn: null }); await W.approve(idx);
  ok(!!rid1 && W.sets.length === 4 && W.sets[3].on === T(4), "R12: a correction clearing a lot's day gives the date the next earliest among the others (the purchase order's new day): " + J([rid1, W.sets.slice(3)]));
  const n0 = W.sets.length;
  const idOil = (await W.newLot({ product: "oil", qty: 5, total: 100, expectedOn: T(3) }))[0]; await W.approve(idOil);
  ok(W.sets.length === n0 + 1 && J(W.sets[n0]) === J({ product: "oil", on: T(3) }) && W.sets.slice(0, n0).every((s) => s.product === "salt"), "R13: another book's approval sets that book's date alone, and salt's is not written: " + J(W.sets.slice(n0)));
  const n1 = W.sets.length, idNone = (await W.newLot({}))[0], idFull = (await W.newLot({ qty: 4, total: 80, movedUnits: 4, cash: 80 }))[0];
  await W.approve(idNone); await W.approve(idFull);
  ok(W.sets.length === n1 && W.status(idNone) === "approved" && W.status(idFull) === "approved", "R14: a purchase with no day and a lot received in full set nothing, and are approved as before: " + J(W.sets.slice(n1)));
  const sId = ID(60); W.put(sId, "sales", { at: sId, type: "SELL", payload: { mode: "new" } }, { customer: frozenBook().sales[0].customer, product: "salt", date: T(0), qty: 1, total: 100, cash: 100, deliveredQty: 1, expectedOn: T(1) });   /* a key no road writes on a sale: the date is read off lots alone */
  await W.approve(sId);
  ok(W.sets.length === n1 && W.status(sId) === "approved", "R14b: a sale's approval sets nothing: " + J(W.sets.slice(n1)));
  const [m1, m2] = [(await W.newLot({ expectedOn: T(2), qty: 3, total: 90 }))[0], (await W.newLot({ expectedOn: T(40), qty: 4, total: 120 }))[0]];
  const nm = W.sets.length, dm = await W.call("/_internal/maker/drafts/decide-many", { approve: [m1, m2] });
  ok(dm.status === 200 && dm.body && dm.body.ok && dm.body.decided.length === 2 && W.sets.length === nm + 2 && W.sets.slice(nm).every((s) => s.product === "salt" && s.on === T(2)) && W.status(m1) === "approved" && W.status(m2) === "approved",
    "R15: decide-many asks once for each approval it decides, and the date ends as the earliest day: " + J([dm.status, dm.body && dm.body.decided, W.sets.slice(nm)]));
  const typed = await W.call("/expected", { product: "salt", on: T(8) }), nTyped = W.sets.length;
  ok(typed.status === 200 && W.siteDay("salt") === T(8) && nTyped === nm + 3, "R18: a date typed on the Desk later stands: nothing writes over it of its own, and the site holds the typed day: " + J([typed.status, W.siteDay("salt"), W.sets.slice(nm)]));
  const idLater = (await W.newLot({ expectedOn: T(1), qty: 2, total: 60 }))[0]; await W.approve(idLater);
  ok(W.sets.length === nTyped + 1 && W.siteDay("salt") === T(1), "R18b: and the next approval's write stands over it in its turn, the later write standing: " + J([W.siteDay("salt"), W.sets.slice(nTyped)]));
  const Wf = await world({ status: 500 }), idf = (await Wf.newLot({ expectedOn: T(10) }))[0], af = await Wf.approve(idf);
  ok(af.status === 200 && af.body && af.body.ok && Wf.status(idf) === "approved" && Wf.sets.length === 1 && !Wf.puts.some(([k]) => k === "publish:wanted"),
    "R16: a site that refuses the date never fails the approval, and no publish is asked for a date that was not set: " + J([af.status, Wf.sets.length, Wf.puts.map(([k]) => k)]));
  const Wt = await world({ throws: true }), idt = (await Wt.newLot({ expectedOn: T(10) }))[0], at = await Wt.approve(idt).catch((e) => ({ status: 500, body: { ok: false, error: "threw: " + e.message } }));
  ok(at.status === 200 && at.body && at.body.ok && Wt.status(idt) === "approved" && Wt.sets.length === 1, "R16b: a site that cannot be reached, so that asking it throws, never fails the approval either: " + J([at.status, at.body && at.body.error, Wt.status(idt)]));
  /* the Kuala Lumpur day, not the UTC one: at 01:00 in Kuala Lumpur a day that was yesterday there is still today in UTC, and is no day to give */
  const Wk = await world(), idk = (await Wk.newLot({ expectedOn: T(10) }))[0]; await Wk.approve(idk);
  const late = await D.restockAfterApproval(Wk.env, [idk], null, new Date(T(10) + "T17:00:00.000Z")), early0 = await D.restockAfterApproval(Wk.env, [idk], null, new Date(T(10) + "T15:00:00.000Z"));
  ok(J(late) === J([{ product: "salt", on: T(20), ok: true }]) && J(early0) === J([{ product: "salt", on: T(10), ok: true }]),
    "R5b: today is the Kuala Lumpur day: at 01:00 on the 11th there the 10th is past and gives way to the next day, at 23:00 on the 10th it stands: " + J([late, early0]));
  /* R17 (05 Dec 2026, review): it read the text of src/worker.js to say the date is asked in afterApproval alone, which proves nothing a run does. DROPPED. What it stood for is proved by driving the
     Worker: R9 (a tap approves once and the site is asked once), R10 and R11 (the next approvals ask once each) and R15 (decide-many asks once for each approval it decides) would each see a second ask or none. */

  /* P: pricing stays still */
  const NOW = new Date("2026-12-04T04:00:00Z");
  const b0 = frozenBook(), b1 = frozenBook();
  b1.purchases.forEach((p, i) => { p.expectedOn = KL(40 + i, Date.parse("2026-12-04T04:00:00Z")); });
  const p0 = pricingFromBook(b0, NOW), p1 = pricingFromBook(b1, NOW), pn = J(p0).length;
  ok(pn > 5000 && J(p0) === J(p1) && pricingDiffer(p0.byProduct, p1.byProduct).length === 0,
    "P1: the PRICING snapshot built from the frozen book with an expected day on every purchase row equals the one without, byte for byte (" + b1.purchases.length + " rows, " + pn + " bytes)");
  const b2 = frozenBook(); b2.purchases.forEach((p, i) => { p.expectedOn = "2026-12-" + String(10 + (i % 15)); }); b2.sales.forEach((s) => { s.expectedOn = "2026-12-20"; });
  ok(J(pricingFromBook(b2, NOW)) === J(p0), "P1b: and with one on every sale row as well, which no road can write, the readers read neither: " + (J(pricingFromBook(b2, NOW)) === J(p0)));
  const prods = ["salt", "oil", "candy", "rice"], cog = (b, p, d) => { const r = E.latestCogs((b.purchases || []).filter((r) => (r.product || "salt") === p), d); return J(r && { rid: r.rid, date: r.date, quote: r.quote, freight: r.freight, units: r.units, rate: r.rate, lots: r.lots }); };   /* the figures, not the row the answer also carries */
  const same = prods.every((p) => cog(b0, p, "2026-12-04") === cog(b1, p, "2026-12-04") && cog(b0, p, "2026-10-01") === cog(b2, p, "2026-10-01"));
  ok(same && prods.some((p) => /"rate":\d/.test(cog(b0, p, "2026-12-04"))) && prods.filter((p) => /"rate":\d/.test(cog(b0, p, "2026-12-04"))).length >= 3,
    "P2: the engine's latestCogs reads the same lot and the same rate with a day on every purchase as without, at two days, for every book that has a landed lot: " + prods.map((p) => cog(b0, p, "2026-12-04").slice(0, 60)).join(" | "));
  const readers = ["latestCogs", "poLive", "poRecvUnits", "poCash", "poRate", "lotAlloc", "stockBasis", "poStat"], named = readers.filter((n) => typeof E[n] !== "function" || E[n].toString().includes("expectedOn"));
  ok(named.length === 0, "P3: none of the cost readers (latestCogs, poLive, poRecvUnits, poCash, poRate, lotAlloc, stockBasis, poStat) names the key, each found: " + J(named));
  const { cogsFor } = await import("../src/drafter.js"), vb0 = { ...fresh }, vb1 = { ...fresh, purchases: fresh.purchases.map((p, i) => ({ ...p, expectedOn: "2031-05-" + String(10 + (i % 15)) })) };
  const cg = (b, p) => J(cogsFor(b, p, "2031-03-02")), cgOk = ["salt", "oil", "candy"].every((p) => cg(vb0, p) === cg(vb1, p)) && /"cost":\d/.test(cg(vb0, "salt"));
  ok(cgOk, "P4: the drafter's COGS for a sale (cogsFor) is the same with a day on every purchase of the book as without: " + ["salt", "oil", "candy"].map((p) => cg(vb0, p).slice(0, 70)).join(" | "));
}
