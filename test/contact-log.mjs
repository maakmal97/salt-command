/* test/contact-log.mjs: VENDORS PART 3, THE CONTACT LOG (docs/plan-vendors.html, 01 Dec 2026): a NOTE on a party and a delivery MARK on a lot, two more kinds of the `edit` entry, each approved
 * and each appending ONE row to the Book's `contacts` and writing nothing else. Each check is red under its own mutation (test/contact-log.mutations.json):
 *   W   the Worker's makerEdit: each refusal (money, rid, a field it has no place for, the words, the party, the follow-up day, the lot, the lot's vendor by owner code, quality, units short,
 *       on time, an empty mark, no moment), and a good note and mark build their entry and draft
 *   D   the drafter: the same check, the row it drafts (the contacts row and its kind, the day the Kuala Lumpur day of its moment), a read with no lots refuses a mark
 *   F   the Book's tap, which the fold shares: the plan refuses what the drafter let past (a rid, money, a lot of another vendor, a bucket, a row with no moment); a row is appended with its `at`, two like notes
 *       on one day stay two rows, no contacts row carries a rid, a replay books once (the tap, and the fold's own batch run twice), purchases and sales are the same byte for byte after, `contacts` is in
 *       EDIT_PURE, and a contact edit excuses no row lost from another list
 *   R   the rows are what Part 2's readings read: a mark's units short and quality, a note's day
 *   M   the master: the no-reply follow-up list and the PRICING snapshot are equal on a book with the new rows and without
 *   N   the device's name check (stmt/owner.js): a vault name's word and a place as a phrase are refused, a place's single common word passes, a note waits while the vault is shut, a mark with no words
 *       needs no vault, the check runs on a refund edit's note (Ask E) and again on Approve before it books; a refusal names the field (note or reason), every combining mark is folded
 *       (a name in a script whose vowels are marks), and a word of figures alone is left out of an address part (the re-check of 01 Dec 2026)
 *   N8  an order's reasons, read the same way before they leave (the class swept, 01 Dec 2026): a one-off's on a placed order, a take-back's and an amendment's
 *   N9  and again on Approve: a take-back's (the tail of the engine's own note), an amendment's and an Accept's one-off
 *   N10 (09 Dec 2026) a Sheet whose Send reads words against the vault draws one gate while the vault is shut (the Change sheet's take-back here, the reason a one-off asks in W1, Goods received in test/orders-both.mjs
 *       C6c), holds Send, keeps what he typed through the unlock and the focus on the field, follows the lock, and leaves a key pressed in the vault's Sheet raised over it to that Sheet (K2: its Escape is consumed)
 *   N11 (09 Dec 2026, the three places N10 left) the same gate above a one-off's reason on a placed order (key oneoff:<order id>), above the Market point's reason (key market) and on Approve's shut notice
 *       (key approve, which goes with the picks kept once the vault opens); and a negative figure on the Change sheet is no take-back (Send had thrown at the reason field a Ready order with nothing handed over lacks)
 * Invented codes, invented vault names and places in every fixture. */
import { readFileSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { objectState } from "./orderbook-harness.mjs";
import { frozenBook, FROZEN_MASTER } from "./frozen.mjs";
import { Book, tapDiffer } from "../src/book.js";
import POSITION_ENGINE from "../engine/position.mjs";
import { richOwnerPage, byAct, unlockPage, enter, slipFixture, changeSheet } from "./maker-act.mjs";
import { lowerTap } from "../engine/stages.mjs";
import { openMaster } from "../tools/payload.mjs";
import { pricingSnapshot } from "../tools/book.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify;
const V = "v1581", AT_STAMP = "01 Dec 2026, 10:00 KL";
const AT = (h, m = 0) => "2031-03-02T" + String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0") + ":00.000Z";
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
/* jsdom ignores `hidden` in querySelector and click(), so a control is shown only when no ancestor, itself included, is hidden */
const shown = (n) => !!n && !n.closest("[hidden]");

export async function run({ ok, pageWork }) {
  const { draftRow } = await import("../src/drafter.js");
  const { makerEdit, vendorReading } = await import("../src/maker-inputs.js");
  const R = await import("../src/book-read.js");
  const ENG = await import("../engine/apply.mjs");
  const FOLD = await import(pathToFileURL(join(REPO, "tools", "fold.mjs")).href + "?contactlog");
  const { nextRid } = await import("../tools/rid.mjs"), { sortBook } = await import("../tools/sort-ledger.mjs");
  const E = POSITION_ENGINE;

  /* the frozen book with three invented vendors: VX9-AAA (its lot p901 was sold by its resale account VX9-AAA-R), VY9-BBB (p902) */
  const fb = () => {
    const b = frozenBook(); b.roster.push("VX9-AAA", "VX9-AAA-R", "VY9-BBB"); b.STATED_STOCK = 10;
    b.purchases.push(
      { rid: "p901", supplier: "VX9-AAA-R", product: "salt", date: "2031-01-01", qty: 20, total: 1000, cash: 1000, status: "paid", receivedQty: 20, receivedOn: "2031-01-04", expectedOn: "2031-01-03", note: "invented lot one" },
      { rid: "p902", supplier: "VY9-BBB", product: "salt", date: "2031-01-02", qty: 10, total: 520, cash: 520, status: "paid", receivedQty: 10, receivedOn: "2031-01-05", note: "invented lot two" });
    b.customerRefunds = (b.customerRefunds || []).concat([{ party: "VX9-AAA", amount: 12, since: "2031-01-01", note: "invented refund" }]);
    return b;
  };
  const derived = { OPEN: { v: V, at: "2026-12-01T01:00:00.000Z", count: 0, byKey: {} }, TERMS: { creditDays: 7 }, REWARD: { stated: {} }, STOCK: { today: "2026-12-01", books: {} } };
  const pricing = { v: V, floors: { salt: { 1: 60 } }, sizes: [0.5, 1] };
  const bookOf = async (b = fb()) => {
    const B = new Book(objectState(), {}); let n = 0;
    B.clock = () => "2026-12-01T10:00:" + String(10 + (n++ % 50)).padStart(2, "0") + ".000Z";
    const call = async (path, init) => { const r = await B.fetch(new Request("https://book" + path, init)); return { status: r.status, ...(await r.json()) }; };
    await B.fetch(new Request("https://book/load", { method: "POST", body: J({ rev: "r", book: b, pricing, derived, v: V, stamped: AT_STAMP }) }));
    return { B, call, tap: (items) => call("/tap", { method: "POST", body: J({ items, day: "2031-03-02", v: V }) }), read: (q = "") => call("/read" + q) };
  };
  const item = (id, row) => ({ id, status: "approved", collection: "edit", row });
  const contactsOf = (r) => r.rows.contacts || [];
  const readBook = async (A) => R.bookOf({ ...(await A.read()), source: "book", rev: 1, derivedRev: 1 });

  const NOTE = { at: AT(17), kind: "partyNote", party: "VX9-AAA", note: "Rang about December supply.", next: "2031-03-20" };
  const MARK = { at: AT(18), kind: "lotMark", party: "VX9-AAA", lot: "p901", onTime: false, quality: 4, short: 3, note: "two sacks wet" };
  const A0 = await bookOf(), fresh = await readBook(A0);
  const safe = (f) => { try { return f(); } catch (e) { return { error: "threw: " + e.message, skip: "threw: " + e.message }; } };
  const err = (body, book = fresh) => { try { return makerEdit(body, book).error || ""; } catch (e) { return "threw: " + e.message; } };   /* a check the code under test breaks is red, never a crash of the run */
  const holds = (list, re) => list.filter(([, b]) => !re.test(err(b))).map(([n]) => n);

  /* W: the Worker's check */
  const goodNote = safe(() => makerEdit(NOTE, fresh)), goodMark = safe(() => makerEdit(MARK, fresh));
  ok(goodNote.entry && goodNote.entry.type === "EDIT" && goodNote.entry.party === "VX9-AAA" && goodNote.entry.payload.mode === "edit" && goodNote.entry.payload.kind === "partyNote" && goodNote.draft.collection === "edit"
    && goodMark.entry && goodMark.entry.payload.lot === "p901" && goodMark.entry.payload.rid === undefined && goodMark.draft.collection === "edit",
  "W1: a good note and a good mark build their entry (an EDIT of the party, the mark's lot named as lot) and draft as the collection edit: " + J([goodNote.error, goodMark.error]));

  const money = [];
  for (const k of ["cash", "units", "total", "price"]) { money.push(["note " + k, { ...NOTE, [k]: 5 }]); money.push(["mark " + k, { ...MARK, [k]: 5 }]); }
  const moneyBad = holds(money, /no cash, units, total or price/);
  ok(moneyBad.length === 0, "W2: a note or a mark carrying any cash, units, total or price is refused, each of the eight bodies: " + J(moneyBad));

  const ridBad = holds([["note rid", { ...NOTE, rid: "p901" }], ["mark rid", { ...MARK, rid: "p901" }], ["mark rid null", { ...MARK, rid: null }]], /never carries a rid/);
  ok(ridBad.length === 0, "W3: a rid is refused on a note and on a mark, null as well: " + J(ridBad));

  const extraBad = holds([["note colour", { ...NOTE, colour: "red" }], ["note lot", { ...NOTE, lot: "p901" }], ["mark next", { ...MARK, next: "2031-03-20" }], ["mark colour", { ...MARK, colour: 1 }],
    ["note date", { ...NOTE, date: "2031-03-02" }], ["mark how", { ...MARK, how: "delivery" }]], /carries only/);
  ok(extraBad.length === 0, "W4: a field a note or a mark has no place for is refused, a day or a kind of its own included: " + J(extraBad));

  const long300 = "x".repeat(300), words = [["note 301", { ...NOTE, note: "x".repeat(301) }], ["mark 301", { ...MARK, note: "x".repeat(301) }], ["note number", { ...NOTE, note: 5 }]];
  ok(holds(words, /300 characters at most/).length === 0 && !err({ ...NOTE, note: long300 }) && !err({ ...MARK, note: long300 }),
    "W5: a note over 300 characters (or not text) is refused on a note and a mark, and 300 stands: " + J(holds(words, /300 characters at most/)));
  const noWords = holds([["note empty", { ...NOTE, note: "   " }], ["note missing", { at: NOTE.at, kind: "partyNote", party: "VX9-AAA" }]], /needs its words/);
  ok(noWords.length === 0, "W5: a note with no words is refused: " + J(noWords));

  const partyBad = holds([["off the roster", { ...NOTE, party: "NOPE-1" }], ["a resale account", { ...NOTE, party: "VX9-AAA-R" }], ["not text", { ...NOTE, party: 5 }], ["a mark off the roster", { ...MARK, party: "NOPE-1" }],
    ["a mark from a resale account", { ...MARK, party: "VX9-AAA-R" }]], /Choose a party on the roster/);
  ok(partyBad.length === 0, "W6: a party off the roster, a resale account (a bucket) or not a code is refused: " + J(partyBad));

  const dayBad = holds([["word", { ...NOTE, next: "tomorrow" }], ["day 30 of February", { ...NOTE, next: "2031-02-30" }], ["a number", { ...NOTE, next: 20310320 }]], /real date/);
  ok(dayBad.length === 0 && !err({ ...NOTE, next: null }) && !err({ at: NOTE.at, kind: "partyNote", party: "VX9-AAA", note: "no day" }),
    "W7: a follow-up day that is not a real day is refused, and none (or null) stands: " + J(dayBad));

  const lotBad = holds([["no lot", { ...MARK, lot: undefined }], ["an unknown lot", { ...MARK, lot: "p999" }], ["a sale's rid", { ...MARK, lot: frozenBook().sales[0].rid }], ["a lot not text", { ...MARK, lot: 901 }]], /Choose a purchase lot the book holds/);
  ok(lotBad.length === 0, "W8: a lot that is not a purchase of the book is refused (none, unknown, a sale's rid, not text): " + J(lotBad));

  const owner = [["p901 marked from VX9-AAA, whose resale account sold it", MARK], ["p902 marked from VY9-BBB", { ...MARK, party: "VY9-BBB", lot: "p902", short: 0 }]];
  const wrong = [["p902 from VX9-AAA", { ...MARK, lot: "p902", short: 1 }], ["p901 from VY9-BBB", { ...MARK, party: "VY9-BBB" }]];
  ok(owner.every(([, b]) => !err(b)) && holds(wrong, /another vendor/).length === 0 && /Choose a party/.test(err({ ...MARK, party: "VX9-AAA-R" })),
    "W9: the lot is checked by owner code: p901, sold by VX9-AAA-R, is marked from VX9-AAA and from no other page, and not from the resale account's own: " + J({ ok: owner.map(([n, b]) => [n, err(b)]), bad: holds(wrong, /another vendor/) }));

  const qBad = holds([0, 6, 2.5, "4", -1, true].map((q, i) => ["quality " + J(q) + " (" + i + ")", { ...MARK, quality: q }]), /whole number from 1 to 5/);
  ok(qBad.length === 0 && !err({ ...MARK, quality: 1 }) && !err({ ...MARK, quality: 5 }), "W10: a quality outside 1 to 5, not whole or not a number is refused, 1 and 5 stand: " + J(qBad));

  const sBad = holds([["negative", { ...MARK, short: -1 }], ["infinite", { ...MARK, short: Infinity }], ["not a number", { ...MARK, short: NaN }], ["text", { ...MARK, short: "3" }], ["over the lot's 20", { ...MARK, short: 21 }]], /nothing up to the lot's units/);
  ok(sBad.length === 0 && !err({ ...MARK, short: 20 }) && !err({ ...MARK, short: 0 }), "W11: units short that are negative, not finite, not a figure or over the lot's units are refused; 0 and the whole lot stand: " + J(sBad));

  const tBad = holds([["yes", { ...MARK, onTime: "yes" }], ["one", { ...MARK, onTime: 1 }]], /On time is yes or no/);
  ok(tBad.length === 0 && !err({ ...MARK, onTime: true }) && !err({ ...MARK, onTime: false }) && !err({ ...MARK, onTime: null }), "W12: an on time that is not a boolean is refused; true, false and null (not given) stand: " + J(tBad));

  const bareMark = { at: MARK.at, kind: "lotMark", party: "VX9-AAA", lot: "p901" };
  ok(/says something/.test(err(bareMark)) && /says something/.test(err({ ...bareMark, note: "  " })) && !err({ ...bareMark, quality: 3 }) && !err({ ...bareMark, note: "late" }) && !err({ ...bareMark, short: 0 }),
    "W13: a mark that says nothing (no on time, quality, units short or words) is refused; any one of them stands: " + err(bareMark));

  ok(/canonical request timestamp/.test(err({ ...NOTE, at: undefined })) && /canonical request timestamp/.test(err({ ...MARK, at: "yesterday" })), "W14: a note or a mark with no canonical moment is refused");

  /* the twin guard of a refund edit is not borrowed: a refund edit waiting for the same party does not hold a note back */
  ok(!safe(() => makerEdit(NOTE, fresh, [{ at: AT(1), payload: { mode: "edit", party: "VX9-AAA", since: "2031-01-01", amount: 5 } }])).error, "W15: a refund edit waiting for the party does not hold a note back (no twin guard stands, each note is its own row)");

  /* D: the drafter */
  const draft = (body, book = fresh) => safe(() => draftRow(E.editEntry(body), book));
  /* an entry as a laptop's queue could hold it, every key kept (editEntry drops the ones it does not know) */
  const draftRaw = (body, book = fresh) => { const { at, ...pay } = body; return safe(() => draftRow({ at, type: "EDIT", party: body.party, qty: null, total: null, status: "edit", raw: "hand-made", payload: { mode: "edit", ...pay } }, book)); };
  const dn = draft(NOTE), dm = draft(MARK);
  ok(dn.collection === "edit" && J(dn.row) === J({ kind: "partyNote", date: "2031-03-03", party: "VX9-AAA", how: "note", next: "2031-03-20", note: "Rang about December supply.", at: NOTE.at })
    && J(dm.row) === J({ kind: "lotMark", date: "2031-03-03", party: "VX9-AAA", how: "delivery", lot: "p901", onTime: false, quality: 4, short: 3, note: "two sacks wet", at: MARK.at })
    && dn.flags.length === 0 && /Files a note on VX9-AAA/.test(dn.reasoning) && /Files a delivery mark on p901 from VX9-AAA/.test(dm.reasoning),
  "D1: a note and a mark draft as the collection edit, the row the contacts row in key order beside its kind, the day the Kuala Lumpur day of its moment (17:00 on the 2nd is the 3rd): " + J([dn.row, dm.row]));
  const dBad = [["money", { ...MARK, cash: 5 }, /no cash, units, total or price/], ["a rid", { ...NOTE, rid: "p901" }, /never carries a rid/], ["the lot's vendor", { ...MARK, lot: "p902", short: 0 }, /another vendor/],
    ["off the roster", { ...NOTE, party: "NOPE-1" }, /Choose a party/], ["a long note", { ...NOTE, note: "x".repeat(301) }, /300 characters/], ["a quality", { ...MARK, quality: 9 }, /1 to 5/], ["short over", { ...MARK, short: 99 }, /nothing up to/]]
    .filter(([, b, re]) => !(draftRaw(b).skip && re.test(draftRaw(b).skip))).map(([n]) => n);
  ok(dBad.length === 0, "D2: the drafter runs the same check and skips what fails, with the reason: " + J(dBad));
  const noLots = { ...fresh, purchases: undefined };
  ok(draft(NOTE, noLots).collection === "edit" && /could not be checked/.test(draft(MARK, noLots).skip || "") && draft({ ...NOTE, at: "no" }).skip, "D3: a read that carries no lots refuses a mark rather than let it through unchecked, a note needs no lots, and a note with no moment is skipped: " + J(draft(MARK, noLots).skip));

  /* F: the Book's tap and the fold */
  const A = await bookOf(), before = await A.read();
  const sales0 = J(before.rows.sales), purch0 = J(before.rows.purchases);
  const idNote = NOTE.at, idMark = MARK.at;
  const t1 = await A.tap([item(idNote, dn.row), item(idMark, dm.row)]);
  const after = await A.read(), cs = contactsOf(after).filter((c) => c.at === idNote || c.at === idMark);
  ok(t1.ok && t1.booked.length === 2 && cs.length === 2
    && J(cs.find((c) => c.at === idNote)) === J({ date: "2031-03-03", party: "VX9-AAA", how: "note", next: "2031-03-20", note: "Rang about December supply.", at: idNote })
    && J(cs.find((c) => c.at === idMark)) === J({ date: "2031-03-03", party: "VX9-AAA", how: "delivery", lot: "p901", onTime: false, quality: 4, short: 3, note: "two sacks wet", at: idMark }),
  "F1: a note and a mark are each appended to the contact log with their own `at`, the row without its kind: " + J(cs));
  /* every state document but the lengths of the lists (a new row moves those), by key */
  const stateMoved = Object.keys({ ...before.state, ...after.state }).filter((k) => k !== "__arrays" && J((before.state || {})[k]) !== J((after.state || {})[k]));
  ok(J(after.rows.purchases) === purch0 && J(after.rows.sales) === sales0 && contactsOf(after).length === contactsOf(before).length + 2 && J(after.rows.customerRefunds) === J(before.rows.customerRefunds)
    && J(after.rows.loans) === J(before.rows.loans) && Object.keys(before.state || {}).length > 3 && stateMoved.length === 0,
  "F2: purchases and sales are the same byte for byte after, no refund or loan moves, no state document moves, and the log has grown by the two rows: " + J({ stateMoved, keys: Object.keys(before.state || {}).length, loans: J(after.rows.loans) === J(before.rows.loans) }));
  ok(contactsOf(after).every((c) => !("rid" in c)) && after.rows.purchases.filter((p) => p.rid === "p901").length === 1 && after.rows.purchases.every((p) => !("how" in p)),
    "F3: no contacts row carries a rid, and p901 itself is still one row, untouched");
  const t2 = await A.tap([item(idNote, dn.row)]);
  ok(t2.ok && t2.booked[0].again === true && contactsOf(await A.read()).filter((c) => c.at === idNote).length === 1, "F4: the same note tapped again is the same booking, one row");

  /* two like notes on one day stay two rows */
  const twinA = E.contactDraftRow(AT(19), { kind: "partyNote", party: "VX9-AAA", note: "Same words." }), twinB = E.contactDraftRow(AT(19, 5), { kind: "partyNote", party: "VX9-AAA", note: "Same words." });
  const t3 = await A.tap([item(AT(19), twinA), item(AT(19, 5), twinB)]);
  const likes = contactsOf(await A.read()).filter((c) => c.note === "Same words.");
  ok(t3.ok && likes.length === 2 && likes[0].date === likes[1].date && likes[0].at !== likes[1].at, "F5: two like notes on one day stay two rows, told apart by their `at`: " + J(likes));

  /* the fold's own batch, run twice: one row */
  const staged = { ok: true, count: 2, approved: [item(AT(17), dn.row), item(AT(18), dm.row)] }, notes = { version: "v9999", rows: { [AT(17)]: {}, [AT(18)]: {} } };
  const ctx = Object.assign(Object.create(FOLD.planCtx), { nextRid, sortBook });
  const base = fb(), once = ENG.applyBatch(base, staged, notes, ctx), twice = once.ok ? ENG.applyBatch(once.book, staged, notes, ctx) : once;
  const rowsOf = (r) => (r.book.contacts || []).filter((c) => c.at === AT(17) || c.at === AT(18));
  ok(once.ok && twice.ok && rowsOf(once).length === 2 && rowsOf(twice).length === 2 && J(twice.book.purchases) === J(base.purchases) && J(twice.book.sales) === J(base.sales) && J(base.contacts) === J(frozenBook().contacts),
    "F6: a replay books once: the fold's batch run on its own result leaves two rows, the purchases and sales unchanged, and the book handed in untouched: " + J([once.problems, twice.problems]));

  /* the tap's own bookkeeping on a draft's row (rids, booked_seq, tap_fallback, written by the Book's net) is no field of a note: the row files, by the tap and by the fold, without it (Fable's review) */
  {
    const keep = { rids: [], booked_seq: 7, tap_fallback: { why: "Book silent", at: AT(23, 30) } };
    const kept = { ...E.contactDraftRow(AT(23), { kind: "partyNote", party: "VX9-AAA", note: "Kept by the net." }), ...keep };
    const C = await bookOf(), tk = await C.tap([item(AT(23), kept)]);
    const byTap = contactsOf(await C.read()).filter((c) => c.at === AT(23));
    const fd = ENG.applyBatch(fb(), { ok: true, count: 1, approved: [item(AT(23), kept)] }, { version: "v9999", rows: { [AT(23)]: {} } }, ctx);
    const byFold = fd.ok ? (fd.book.contacts || []).filter((c) => c.at === AT(23)) : [];
    const plain = (c) => !("rids" in c) && !("booked_seq" in c) && !("tap_fallback" in c) && !("kind" in c) && !("rid" in c);
    ok(tk.ok && byTap.length === 1 && plain(byTap[0]) && byTap[0].note === "Kept by the net." && fd.ok && byFold.length === 1 && plain(byFold[0]) && byFold[0].note === "Kept by the net.",
      "F10: a row carrying the tap's own bookkeeping (rids, booked_seq, tap_fallback) is filed by the tap and by the fold, the row without it: " + J([tk.refused, fd.problems, byTap, byFold]));
  }

  /* the fold's plan refuses what a drafter let past, and books nothing */
  const hand = (over) => ({ ...dn.row, ...over }), handMark = (over) => ({ ...dm.row, ...over });
  const bad = [["a rid on a note", hand({ rid: "p901" })], ["a rid on a mark", handMark({ rid: "p901" })], ["cash on a note", hand({ cash: 5 })], ["units on a mark", handMark({ units: 2 })], ["a lot of another vendor", handMark({ lot: "p902" })],
    ["a resale account as the party", handMark({ party: "VX9-AAA-R" })], ["a party off the roster", hand({ party: "NOPE-1" })], ["no moment", hand({ at: "no" })], ["a kind and a how that disagree", hand({ how: "delivery" })],
    ["units short over the lot", handMark({ short: 99 })], ["a quality of 9", handMark({ quality: 9 })], ["a long note", hand({ note: "x".repeat(301) })], ["a follow-up day that is not a day", hand({ next: "2031-02-30" })]];
  const B2 = await bookOf(), pre = contactsOf(await B2.read()).length, refusals = [];
  for (const [i, [name, row]] of bad.entries()) { const r = await B2.tap([item(AT(5, i), row)]); refusals.push([name, r.status, J(r.refused || "")]); }
  const stuck = refusals.filter(([, s, w]) => s !== 409 || !w.includes("why"));
  ok(stuck.length === 0 && contactsOf(await B2.read()).length === pre, "F7: the fold's plan refuses each of " + bad.length + " rows the drafter might have let past, saying why, and books nothing: " + J(stuck));

  /* EDIT_PURE carries the log, and a contact edit excuses no row lost elsewhere */
  const a1 = { sales: [], purchases: [], contacts: [{ date: "2031-03-03", party: "VX9-AAA", how: "note", next: null, note: "x", at: AT(17) }] }, b1 = { sales: [], purchases: [], contacts: [] };
  ok(tapDiffer({ book: a1 }, { book: b1 }, [{ rids: [], coll: "edit" }], true).includes("contacts") && tapDiffer({ book: a1 }, { book: a1 }, [{ rids: [], coll: "edit" }], true).length === 0 && tapDiffer({ book: a1 }, { book: b1 }, [{ rids: [], coll: "sales" }], true).includes("contacts") === false,
    "F8: the tap check compares the contact log when an edit was folded (a row that went missing is named) and not otherwise");
  {
    const { prepare } = await import("../src/book.js");
    const S = await bookOf(); await S.tap([item(AT(17), dn.row)]);
    const snap = S.B.state.storage.sql.exec("SELECT v, stamped FROM snap").toArray()[0], evs = S.B.events();
    const view = S.B.viewOf(S.B.events()); view.book.customerRefunds.shift();
    const { PRICING, ...rest } = view.derived;
    const lost = await prepare(view.book, PRICING, { v: snap.v, stamped: snap.stamped, derived: rest });
    let e1 = null; try { S.B.load(lost, "t", { folded: evs.map((e) => e.draft_id), pure: false, strict: true }); } catch (e) { e1 = e.message; }
    ok(/compaction refused/.test(e1 || ""), "F9: a compaction that loses a refund beside a folded note is refused, the note excusing no row gone from another list: " + e1);
  }

  /* R: Part 2's readings read the rows as filed */
  {
    const rdg = vendorReading(await readBook(A), "VX9-AAA", "2031-03-10");
    const nt = (rdg.notes || []).find((c) => c.at === idNote), mk = (rdg.notes || []).find((c) => c.at === idMark);
    ok(rdg.vendor === true && nt && nt.next === "2031-03-20" && nt.note === "Rang about December supply." && mk && mk.lot === "p901" && mk.quality === 4 && rdg.deliveries.all.short === 3 && rdg.deliveries.all.quality === 4 && rdg.deliveries.all.marked === 1,
      "R1: the vendor's reading carries the note and the mark as filed, and its deliveries count the mark's 3 units short and its quality 4: " + J([nt, mk, rdg.deliveries.all]));
  }

  /* M: the master's follow-up list and the PRICING snapshot, with the new rows and without */
  {
    const { w } = await openMaster(process.env.SALT_MASTER || FROZEN_MASTER, { before: (win) => { win.Date.now = () => Date.parse("2026-12-01T04:00:00Z"); } });
    try {
      const followUp = () => JSON.parse(String(w.eval("JSON.stringify(observations().all.filter(function(o){return o.id==='cust:noreply';}))")));
      const allIds = () => JSON.parse(String(w.eval("JSON.stringify(observations().all.map(function(o){return [o.id,o.title];}))")));
      w.eval("contacts.push({date:'2020-01-01',party:'CM4-SK',how:'call',outcome:'noreply',next:null,note:''});");
      const f0 = followUp(), ids0 = allIds(), px0 = J(pricingSnapshot(w));
      /* dated in the past, as a no-reply row would be, so only the outcome sets them apart */
      /* the mark names p039, a salt lot of SA5-BTR the frozen master holds and prices from: a pricing reader that counted a delivery mark (netting its units short off the units received) would move the snapshot */
      w.eval("contacts.push({date:'2020-02-02',party:'SA5-BTR',how:'note',next:'2031-03-20',note:'Rang about December supply.',at:'2031-03-02T17:00:00.000Z'});"
        + "contacts.push({date:'2020-02-03',party:'SA5-BTR',how:'delivery',lot:'p039',onTime:false,quality:4,short:2,note:'two sacks wet',at:'2031-03-02T18:00:00.000Z'});recompute();");
      const f1 = followUp(), ids1 = allIds(), px1 = J(pricingSnapshot(w));
      ok(f0.length === 1 && f0[0].ev.length === 3 && J(f1) === J(f0) && J(ids1) === J(ids0) && px1 === px0 && px0.length > 1000,
        "M1: the no-reply follow-up list (its three rows: the book's two and one more), every other observation and the PRICING snapshot are equal on a book with a note and a mark (on the salt lot p039 the master prices from) and without: " + J([f0.length, f1.length, ids0.length, ids1.length, px0 === px1]));
    } finally { w.close(); }
  }

  /* N: the device's name check, on the owner page in jsdom */
  const SHUT = "Open the vault to check the words.", NAMED = "A name or place from your vault is in the note.", REASON_NAMED = "A name or place from your vault is in the reason.";
  const edits = (p) => p.posts.filter((x) => x.route === "/all/maker/inputs/edit").map((x) => x.body);
  const open = async (extra = {}) => {
    const p = await richOwnerPage({ pageWork, slip: true, probe: true, bare: true, extra: (route, body) => (route === "/all/maker/inputs/edit" ? (body && body.at === AT(22) ? { refuse: "A follow-up day is a real date in YYYY-MM-DD." } : { ok: true, queued: true }) : route === "/all/maker/drafts/decide-many" ? { ok: true, decided: [], refused: [] } : undefined), ...extra });
    await p.work.quiet();
    p.send = (body) => p.w.__owner("sendEdit(" + J(body) + ")");
    p.words = (text) => p.w.__owner("noteVerdict(" + J(text) + ")");
    return p;
  };
  let p = await open();
  try {
    const shutNote = await p.send({ kind: "partyNote", party: "VX9-AAA", note: "Rang about December supply." });
    const bareMarkSent = await p.send({ kind: "lotMark", party: "VX9-AAA", lot: "p901", onTime: true });
    ok(shutNote === SHUT && edits(p).length === 1 && edits(p)[0].kind === "lotMark" && bareMarkSent === "" && (await p.words("")) === "ok" && (await p.words("  ")) === "ok" && (await p.words("hello")) === "shut",
      "N1: with the vault shut a note with words waits with 'Open the vault to check the words' and sends nothing, a mark with no words needs no vault and goes: " + J([shutNote, bareMarkSent, edits(p).length]));
    /* the real unlock: the harness's fixture vault holds one invented name with its locality in brackets, and a place; the locality is read from the fixture, not typed here */
    const where = /[(]([^)]*)[)]$/.exec((await slipFixture()).nameOf["CX1-ZED"])[1].toLowerCase();
    await unlockPage(p.w, p.work, p.slipPass);
    const named = await p.send({ kind: "partyNote", party: "VX9-AAA", note: "Spoke to PERSON about December." });
    const place = await p.send({ kind: "partyNote", party: "VX9-AAA", note: "Meeting at " + where + " on Friday." });
    const clean = await p.send({ kind: "partyNote", party: "VX9-AAA", note: "Gas at RM 52 a unit from December if we take 30 units.", next: "2031-03-20", at: AT(20) });
    ok(named === NAMED && place === NAMED && clean === "" && edits(p).length === 2 && edits(p)[1].at === AT(20) && !J([named, place]).toLowerCase().includes("person") && !J([named, place]).toLowerCase().includes(where),
      "N2: with the vault open (the real unlock) a vault name's word, case folded, and a place are refused with words that name neither, nothing is sent; a clean note goes with its own moment: " + J([named, place, clean, edits(p).length]));
    /* the rules, on a vault of our own: a name by any word of three letters or more, a place as a whole phrase. Every word invented (the review of 01 Dec 2026: no real street);
       VZ7-XXX is an invented name in Tamil script, whose vowel signs and virama are combining marks, and VZ9-ZZZ's address has parts of a word and a figure ("Lot 9", "No. 12") and a postcode.
       The re-check of 01 Dec 2026: VZ6-WWW is an invented Tamil name of two consonants (four characters, two once its marks are dropped), and its address has a figure between a part's
       words ("No. 12 Drevin Orlen"), a house number with a letter ("No. 12A") and a block with a lone letter ("Block B-12-3").
       Round 2 of the re-check: VZ6-WWW's address gains a street whose identifying word holds figures ("Drevin QX2/24", one bare word, matched whole), and VZ5-VVV is an invented
       name of two Hangul syllables (two characters, five letters once folded).
       His answer A06 of 06 Dec 2026: VZ5-VVV's address has parts that open with No, one whose street's identifying word holds figures ("No 5 Mirrod QX7/31") and one of a house number and one word ("No 7 Quorra").
       His answer A07 of 06 Dec 2026: VZ4-UUU is an invented name of a word of two Han characters and a word of one.
       The review of 07 Dec 2026: VZ5-VVV's address gains parts that open with Lot and Unit ("Lot 8 Jalvek Orvik", "Unit 3A-12 Menvar Quolt"), A06 swept to its class, and one that opens
       with Block ("Block 7 Fennic Ulvar"), no house word, so a part with a figure between its words is still matched by its bare words alone */
    const TAMIL = "\u0bb8\u0bca\u0bb0\u0bcd\u0bb5\u0bbf\u0b95\u0bcd", TAMIL2 = "\u0b9e\u0bca\u0bb4\u0bc1", HANGUL2 = "\ubd64\ub7ed", HAN2 = "\u9f98\u9f49", HAN1 = "\u9ef7";
    await p.w.__owner("makerVault={base:null,names:{'VZ9-ZZZ':'Zaphod Xe Quill Bee (Bukit Orlen)','VZ8-YYY':'Zo\u00eb V\u00f6rmak (Tembaro)','VZ7-XXX':'" + TAMIL + "','VZ6-WWW':'" + TAMIL2 + "','VZ5-VVV':'" + HANGUL2 + "','VZ4-UUU':'" + HAN2 + " " + HAN1 + "'},places:{'VZ9-ZZZ':{addr:'Lot 9, No. 12, Drevin Vemaro Quolth, 99999 Kelvra Dunmo, Tanjung Varo, Zurvania'},'VZ8-YYY':{addr:'Orlenburg'},'VZ6-WWW':{addr:'No. 12A, Block B-12-3, No. 12 Drevin Orlen, Drevin QX2/24'},'VZ5-VVV':{addr:'No 5 Mirrod QX7/31, No 7 Quorra, Lot 8 Jalvek Orvik, Unit 3A-12 Menvar Quolt, Block 7 Fennic Ulvar'}},slip:null}");
    const v = async (text) => p.words(text);
    const hits = ["saw bee today", "rang zaphod", "RANG ZAPHOD", "Quill said yes", "xe quill", "the bukit orlen depot", "Lot 9, DREVIN vemaro quolth, Friday", "bukit  ORLEN", "rang zoe", "ZOE", "Vormak said", "v\u00f6rmak", "the tembaro depot", "to orlenburg", "Drevin Vemaro Quolth", "near Tanjung Varo",
        "near kelvra dunmo", "the 99999 Kelvra Dunmo store", "rang " + TAMIL + " today", "dropped at No 12 Drevin Orlen", "rang " + TAMIL2 + " today",
        "at drevin qx2/24", "dropped at No 12A Drevin Orlen", "rang " + HANGUL2 + " today", "at block 9 fennic ulvar"],
      passes = ["rang xe", "bukit alone", "orlen alone", "drevin only", "drevin vemaro", "zurvania", "quolth", "bukit or orlen", "zap", "a quil", "zo", "vorm", "at lot 9 today", "lot 9 arrived wet", "order no 12 short", "kelvra alone", "order no 12a short", "block b lift broken", "tanjung 3 varo"];
    const hitBad = [], passBad = [];
    for (const x of hits) if ((await v(x)) !== "hit") hitBad.push(x);
    for (const x of passes) if ((await v(x)) !== "ok") passBad.push(x);
    ok(hitBad.length === 0, "N3: a name is matched on any of its words of three letters or more (case folded, an accent typed or not, a name in a script whose vowels are marks), a name of two consonants counted before its marks are dropped, a name of two syllables counted once they fold into five letters, a place as a whole phrase in the locality, an address whole or by each comma part of two words or more, a postcode's figures left out of its part, a part with a figure between its words matched on both sides without it (typed with its house word and another house number too), and a part of three words or more matched whole, figures in, so a street whose identifying word holds figures is refused typed in full: " + J(hitBad));
    ok(passBad.length === 0, "N3: a name's word of two letters, a place's single common word, a part of an address of one word (\"Lot 9\", \"No. 12\", \"No. 12A\" and \"Block B-12-3\" are one word once a word holding a figure and a lone letter are left out), a part of a part, a part of a word, and a part's words with a figure between them in the note where the part holds none, pass: " + J(passBad));
    /* his answer A06 of 06 Dec 2026: a part that opens with No is read whole without it too, three words or more, so a house number and its street typed without the No are refused
       (the street's identifying word holding figures, or two words), and a house number with one word passes.
       The review of 07 Dec 2026 swept it to its class: Lot and Unit are house words as No is; Block is not, so a unit's number after it typed alone passes */
    const a06Hits = ["dropped at 5 Mirrod QX7/31", "left it at 12 drevin orlen", "dropped at 8 jalvek orvik", "3a-12 menvar quolt tap leaking"], a06Passes = ["7 quorra crates", "b-12-3 tap leaking"], a06Bad = [];
    for (const x of a06Hits) if ((await v(x)) !== "hit") a06Bad.push("hit " + x);
    for (const x of a06Passes) if ((await v(x)) !== "ok") a06Bad.push("pass " + x);
    ok(a06Bad.length === 0, "N3, his answer A06: an address part that opens with a house word (No, Lot or Unit), read whole without it at three words or more, refuses its house number and street typed without the house word; a house number with one word, and a unit's number after Block, pass: " + J(a06Bad));
    /* the review of 07 Dec 2026: after its house word a part is read by its street's bare words, two or more, so the street typed alone or with another house number is refused
       as a part with no house word is, and a street of one bare word passes */
    const streetHits = ["at drevin orlen", "left at 14 drevin orlen", "at jalvek orvik", "menvar quolt gate"], streetPasses = ["quorra crates arrived"], streetBad = [];
    for (const x of streetHits) if ((await v(x)) !== "hit") streetBad.push("hit " + x);
    for (const x of streetPasses) if ((await v(x)) !== "ok") streetBad.push("pass " + x);
    ok(streetBad.length === 0, "N3, a street after its house word: an address part that opens with No, Lot or Unit refuses its street's bare words, two or more, typed alone or with another house number, and a street of one word passes: " + J(streetBad));
    /* his answer A07 of 06 Dec 2026: a name's word of two Han characters is counted, and a word of one is not */
    const a07Bad = [];
    if ((await v("rang " + HAN2 + " today")) !== "hit") a07Bad.push("hit, a word of two");
    if ((await v("rang " + HAN1 + " today")) !== "ok") a07Bad.push("pass, a word of one");
    ok(a07Bad.length === 0, "N3, his answer A07: a name's word of two Han characters is counted against the note, and a word of one Han character is not: " + J(a07Bad));
    /* a refund edit's note (Ask E) */
    const refundBody = { kind: "refundPaid", party: "CX1-ZED", since: "2031-01-01", amount: 40, paidOn: "2031-03-03" };
    const nameNote = await p.send({ ...refundBody, note: "Zaphod returned it" }), okNote = await p.send({ ...refundBody, note: "returned in cash", at: AT(21) });
    ok(nameNote === NAMED && okNote === "" && edits(p).length === 3 && edits(p)[2].note === "returned in cash" && edits(p)[2].at === AT(21),
      "N4: a refund edit's note is read the same way before it leaves: a name's word is refused and nothing is sent, a clean note goes: " + J([nameNote, okNote, edits(p).length]));
    /* a Desk refusal comes back as the page's plain words, never thrown */
    const refusedWords = await p.send({ kind: "partyNote", party: "VX9-AAA", note: "Gas from December.", next: "2031-03-20", at: AT(22) });
    ok(refusedWords === "Pick a real day to follow up on." && edits(p).length === 4, "N4: when the Desk refuses what was sent, sendEdit answers with the page's plain words: " + J(refusedWords));
    /* N6: every refusal of the contact log a person can reach says something of its own, never the general sentence and never the retired word */
    const ctxF = { roster: fresh.state.roster, purchases: fresh.purchases }, bareM = { kind: "lotMark", party: "VX9-AAA", lot: "p901" };
    const raws = [{ ...NOTE, note: "x".repeat(301) }, { ...NOTE, note: " " }, { ...NOTE, next: "x" }, { ...NOTE, party: "NOPE-1" }, { ...MARK, lot: "p999" }, { ...MARK, lot: "p902", short: 1 }, { ...MARK, onTime: "x" }, { ...MARK, quality: 9 }, { ...MARK, short: 99 }, bareM]
      .map(({ at, ...f }) => E.contactFault(f, ctxF)).concat([E.contactFault({ ...bareM, quality: 3 }, { roster: ctxF.roster, purchases: null })]);
    const general = await p.w.__owner("plainRefusal('zz unknown words')"), said = [];
    for (const r of raws) said.push(await p.w.__owner("plainRefusal(" + J(r) + ")"));
    ok(raws.every(Boolean) && said.every((x, i) => x && x !== general && !/supplier/i.test(x)) && new Set(said).size === said.length, "N6: each refusal of the contact log has its own plain sentence on Salt Admin, none the general one or the word supplier: " + J(said.map((x, i) => x === general ? "GENERAL: " + raws[i] : x)));
    /* a caller that pins its moment has it kept across sends, so a retry is one request to the Desk (Parts 5 and 7 pin theirs) */
    const pin = { kind: "partyNote", party: "VX9-AAA", note: "Gas from December.", at: AT(25) };
    await p.send(pin); await p.send(pin);
    const pinned = edits(p).filter((b) => b.at === AT(25));
    ok(pinned.length === 2 && pinned.every((b) => J(b) === J(pin)), "N2: a caller that pins its moment has it kept: two sends of one body reach the Desk as the same request: " + J(pinned));
  } catch (e) { ok(false, "N stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }

  /* N7: the reason a market point outside the band stands with is words of his, read before it leaves (Fable's review) */
  {
    const mstate = { market: { day: "2026-11-20", k: 0.05, on: true, why: "Median +5." }, marketSizes: [0.5, 1, 6.25, 12.5], marketPoints: [], marketWaiting: [] };
    const outside = "RM 20 under the Floor of RM 60 at 1 unit: every stranger would be quoted under cost. Give a reason and it stands, marked on Pricing.";
    const openMarket = async () => {
      const q = await richOwnerPage({ pageWork, bare: true, probe: true, slip: true, inputsAnswer: (j) => { Object.assign(j.catalog, JSON.parse(J(mstate))); return j; },
        extra: (route, body) => (route === "/all/maker/inputs/edit" ? (body && body.kind === "anchor" && body.why === undefined ? { refuse: outside, detail: { outside: { side: "under", by: 20, floor: 60, ceiling: 180 } } } : { ok: true, queued: true }) : undefined) });
      await q.work.quiet(); enter(q.d, "shop", "market"); await q.work.quiet();
      q.type(byAct(q.d, "market.size"), "1"); q.type(byAct(q.d, "market.price"), "40"); await q.click(byAct(q.d, "market.send"));
      q.stand = async (reason) => { q.type(byAct(q.d, "market.why"), reason); await q.work.quiet(); await q.click(byAct(q.d, "market.stand")); };
      return q;
    };
    const anchors = (q) => edits(q).filter((b) => b.kind === "anchor");
    const vault = "makerVault={base:null,names:{'VZ9-ZZZ':'Zaphod Xe Quill (Bukit Orlen)'},places:{},slip:null}";
    let q = await openMarket();
    try {
      await q.w.__owner(vault); await q.stand("Zaphod asked for the clearance");
      const said = t(q.d.getElementById("makerMarket"));
      /* the review of 01 Dec 2026: the field is called Reason, so the refusal says the reason, never the note */
      ok(anchors(q).length === 1 && said.includes(REASON_NAMED) && !said.includes(NAMED) && !/zaphod/i.test(said), "N7: with the vault open a reason holding a vault name is refused on the page with words that name nothing and say the reason, and only the first send (no reason) left: " + J([anchors(q).length, said.slice(-160)]));
    } catch (e) { ok(false, "N7 open stopped on an error: " + (e && e.stack)); } finally { q.w.close(); }
    q = await openMarket();
    try {
      /* N11: the gate stands above the Reason before the tap: hidden while the field holds nothing, shown once it holds words with the vault shut, gone when the vault opens and back when it shuts */
      const mg = byAct(q.d, "vault.unlock", "market"), mf = byAct(q.d, "market.why"), mEmpty = !!mg && !shown(mg);
      q.type(mf, "clearance day");
      const mShown = shown(mg) && mg.closest(".amb-notice").nextElementSibling === mf.closest("label") && /Vault shut/.test(t(mg.closest(".amb-notice")));
      q.type(mf, " . ,"); const mMark = !shown(mg); q.type(mf, "clearance day");
      mg.click(); await q.work.quiet();
      const mRaised = !q.d.getElementById("vaultSheet").hidden;
      await q.w.__owner(vault + ";makerVaultNotify()");
      const mOpen = !shown(mg);
      await q.w.__owner("makerVault=null;makerVaultNotify()");
      ok(mEmpty && mShown && mMark && mRaised && mOpen && shown(mg) && mf.value === "clearance day",
        "N11: the Market point's reason draws the gate and its Open the vault directly above it while the vault is shut and the field holds words (not when empty or marks alone), the pill raises the vault's Sheet, and the gate follows the lock: " + J([mEmpty, mShown, mMark, mRaised, mOpen, shown(mg)]));
      await q.stand("clearance day");
      ok(anchors(q).length === 1 && t(q.d.getElementById("makerMarket")).includes(SHUT), "N7: with the vault shut a reason with words waits with 'Open the vault to check the words' and sends nothing: " + J([anchors(q).length, t(q.d.getElementById("makerMarket")).slice(-120)]));
      /* N13 (the reviews of v1596): the line the tap said goes once the vault is open, with no tap */
      const mAns = () => t(q.d.querySelector("#makerMarket .aanswer")), mSaid = mAns();
      await q.w.__owner(vault + ";makerVaultNotify()");
      ok(mSaid === SHUT && mAns() === "", "N13: the Market point's line 'Open the vault to check the words.' goes once the vault is open, with no tap: " + J([mSaid, mAns()]));
      await q.w.__owner(vault); await q.click(byAct(q.d, "market.stand"));
      ok(anchors(q).length === 2 && anchors(q)[1].why === "clearance day" && anchors(q)[1].price === 40, "N7: and once the vault is open the same reason goes: " + J(anchors(q)[1]));
    } catch (e) { ok(false, "N7 shut stopped on an error: " + (e && e.stack)); } finally { q.w.close(); }
  }

  /* N8 (the re-check of 01 Dec 2026, the class swept): an order's reasons leave the same way, so each is read against the vault before it leaves, where he typed it:
     a one-off's on a placed order (under Let it stand, before the figures are read with it), a take-back's and an amendment's (on the order's card, nothing sent) */
  {
    const SAY_UNDER = "RM 45 under the Floor of RM 65 at 1 unit: a loss of RM 45 on this order. Give a reason and it stands as a one-off.";
    const SAY_OVER = "RM 20 over the Ceiling of RM 175 at 1 unit. Give a reason and it stands as a one-off.";
    const outside = (side) => ({ outside: side === "under" ? { side, by: 45, floor: 65, ceiling: 175 } : { side, by: 20, floor: 65, ceiling: 175 } });
    const base = { u: "abcd-efgh", product: "salt", delivery: 0, paid: 0, msgs: [], payments: [], history: [] };
    const vault = "makerVault={base:null,names:{'VZ9-ZZZ':'Zaphod Xe Quill (Bukit Orlen)'},places:{},slip:null}", NOT_SENT = " Nothing was sent.";
    const q = await richOwnerPage({ pageWork, probe: true, bare: true,
      review: (j) => { j.orders.push({ ...base, id: "ord-z1", status: "done", mode: "collect", qty: 1, total: 100, moved: 1, paid: 100 }, { ...base, id: "ord-z2", status: "acknowledged", mode: "collect", qty: 1, total: 120 }); return j; },
      extra: (route, body) => (/[/]ord-p1[/]preview$/.test(route) && body && body.total < 65 && !body.oneOff ? { refuse: SAY_UNDER, detail: outside("under") }
        : /[/]ord-z2[/]restate$/.test(route) && body && body.total > 175 && !body.oneOff ? { refuse: SAY_OVER, detail: outside("over") } : undefined) });
    try {
      const d = q.d;
      await q.work.quiet();
      const cardOf = (id) => [...d.querySelectorAll("#makerReview [data-maker-card]")].find((c) => c.getAttribute("data-maker-card") === id) || null;
      const sent = (id, kind) => q.posts.filter((x) => x.route === "/all/maker/orders/" + id + "/" + kind).map((x) => x.body);
      const say = (id) => ((cardOf(id) || d).querySelector("[data-maker-say]") || { textContent: "" }).textContent;
      const find = async (id) => { for (const pt of ["todo", "open", "done"]) { if (cardOf(id)) return; byAct(d, "part.orders." + pt).click(); await q.work.quiet(); const r = byAct(d, "order.open", id); if (r) { r.click(); await q.work.quiet(); } } };
      byAct(d, "nav.orders").click(); await q.work.quiet();
      /* a one-off's reason on a placed order */
      byAct(d, "order.open", "ord-p1").click(); await q.work.quiet();
      q.type(byAct(d, "order.total", "ord-p1"), "20"); await q.work.quiet();
      const held = () => { const n = cardOf("ord-p1") && cardOf("ord-p1").querySelector("[data-one-off-held]"); return n && !n.hidden ? n.textContent : ""; };
      /* a reason that went when it should have waited reads the figures and the Reason line goes: said as such, so the check is red with why rather than stopped */
      const stand = async (text) => { const line = cardOf("ord-p1") && cardOf("ord-p1").querySelector("[data-one-off]"); if (!line) return "no Reason line"; q.type(line, text); await q.work.quiet(); cardOf("ord-p1").querySelector("[data-one-off-go]").click(); await q.work.quiet(); return held(); };
      const oneOffs = () => sent("ord-p1", "preview").filter((b) => b.oneOff !== undefined);
      const shut1 = await stand("Zaphod asked for it");
      await q.w.__owner(vault);
      const hit1 = await stand("Zaphod asked for it"), named1 = oneOffs().length;
      const clean1 = await stand("clearance day");
      ok(shut1 === SHUT && hit1 === REASON_NAMED && named1 === 0 && clean1 === "" && oneOffs().length === 1 && oneOffs()[0].oneOff === "clearance day" && oneOffs()[0].total === 20,
        "N8: a one-off's reason on a placed order is read before the figures are read with it: with the vault shut it waits, a name is refused under Let it stand saying the reason, a clean one goes: " + J([shut1, hit1, named1, clean1, oneOffs()]));
      /* a take-back's reason, on the Change sheet */
      await find("ord-z1");
      /* 09 Dec 2026 (N10): with the vault shut the gate holds Send, so the shut cases force it past, as vendors-place P29 does: the check inside Send is the backstop, proved here. And with the hold taken off (the hold keeps
         the Sheet open and says the same words in its foot, test/sheet-hold.mjs), so the check inside Send answers on the card as it did */
      const takeBack = async (text) => { const sh = await changeSheet(q, cardOf("ord-z1"), { go: false }); q.type(byAct(sh, "order.change-paid-so-far"), "60"); q.type(byAct(sh, "order.change-why"), text); const go = d.getElementById("ynGo"); go.disabled = false; await q.w.__owner("yn.hold=null"); go.click(); await q.work.quiet(); return say("ord-z1"); };
      await q.w.__owner("makerVault=null");
      const shut2 = await takeBack("Zaphod paid twice"), sentShut2 = sent("ord-z1", "lower").length;
      await q.w.__owner(vault);
      const hit2 = await takeBack("Zaphod paid twice"), sentHit2 = sent("ord-z1", "lower").length;
      await takeBack("paid twice by mistake");
      const lowers = sent("ord-z1", "lower");
      ok(shut2 === SHUT + NOT_SENT && sentShut2 === 0 && hit2 === REASON_NAMED + NOT_SENT && sentHit2 === 0 && lowers.length === 1 && lowers[0].why === "paid twice by mistake" && lowers[0].paid === 60,
        "N8: a take-back's reason is read before it leaves: with the vault shut it waits, a name is refused on the order's card saying the reason, nothing sent, a clean one goes: " + J([shut2, hit2, lowers]));
      /* an amendment's reason, on the Sheet the Desk's ask opens */
      await find("ord-z2");
      const restate = async (text) => {
        await changeSheet(q, cardOf("ord-z2"), { total: 195 });
        const line = byAct(d, "order.amend-reason", "ord-z2");
        if (!line) return "no Reason line";
        q.type(line, text); const go = d.getElementById("ynGo"); go.disabled = false; await q.w.__owner("yn.hold=null"); go.click(); await q.work.quiet();
        return say("ord-z2");
      };
      const withReason = () => sent("ord-z2", "restate").filter((b) => b.oneOff !== undefined);
      await q.w.__owner("makerVault=null");
      const shut3 = await restate("Zaphod agreed by phone"), sentShut3 = withReason().length;
      await q.w.__owner(vault);
      const hit3 = await restate("Zaphod agreed by phone"), sentHit3 = withReason().length;
      await restate("rare lot, agreed by phone");
      ok(shut3 === SHUT + NOT_SENT && sentShut3 === 0 && hit3 === REASON_NAMED + NOT_SENT && sentHit3 === 0 && withReason().length === 1 && withReason()[0].oneOff === "rare lot, agreed by phone" && withReason()[0].total === 195,
        "N8: an amendment's reason is read before it leaves: with the vault shut it waits, a name is refused on the order's card saying the reason, nothing sent, a clean one goes: " + J([shut3, hit3, withReason()]));
      /* W1 (09 Dec 2026): the Sheet the Desk's ask opens is a note's words too: with the vault shut it draws the gate above the Reason and Let it stand waits for the vault as well as for a reason, with
         what he typed kept; once the vault is open the gate goes and Let it stand opens */
      await q.w.__owner("makerVaultLock()");
      await changeSheet(q, cardOf("ord-z2"), { total: 195 });
      const wLine = byAct(d, "order.amend-reason", "ord-z2"), wGate = byAct(d, "vault.unlock", "amend:ord-z2"), wGo = d.getElementById("ynGo");
      q.type(wLine, "rare lot, agreed by phone");
      const wShut = shown(wGate) && wGo.disabled === false && wLine.value === "rare lot, agreed by phone", postedW = q.posts.length, wvs = d.getElementById("vaultSheet");
      /* 11 Dec 2026 (his word): Let it stand is tapped with the vault shut: the vault's Sheet comes up asking for the password, the foot says nothing was sent, and the Sheet stands with the reason */
      wGo.click(); await q.work.quiet();
      const wAsked = !wvs.hidden && /Enter its password/.test(t(d.getElementById("ynSay"))) && /Enter the vault password/.test(t(d.getElementById("vaultSay"))) && q.posts.length === postedW && !!d.getElementById("ynSheet") && wLine.value === "rare lot, agreed by phone";
      await q.w.__owner(vault + ";makerVaultNotify();vaultShut(true)");
      ok(wShut && wAsked && !shown(wGate) && wGo.disabled === false && !d.getElementById("ynSay") && wLine.value === "rare lot, agreed by phone",
        "W1: with the vault shut the Sheet the Desk's ask opens draws the gate above the Reason, and Let it stand, tapped, raises the vault's Sheet asking for the password, says in its foot that nothing was sent and keeps the Sheet and the reason; with the vault open the gate and the foot line go: " + J([wShut, wAsked, shown(wGate), wGo.disabled, !!d.getElementById("ynSay")]));
    } catch (e) { ok(false, "N8 stopped on an error: " + (e && e.stack)); } finally { q.w.close(); }
  }

  /* N10 (09 Dec 2026, his word: Handed over taken back to 0 with the reason "Returned" said "Open the vault to check the words. Nothing was sent."). The vault shuts whenever the page is hidden,
     and the Change sheet's Send shut the Sheet before it refused, so what he typed was gone and nothing offered a way to open the vault. A Sheet whose Send reads words against the vault now
     draws the gate the Vendors note sheet draws (Vault shut, and the one Open the vault), keeps Send shut and what he typed in it until the vault is open, and follows the lock; the vault's
     own Sheet, raised over it, keeps its Escape and its Tab; a change with no words needs no vault. The check inside Send stays the backstop (N8, a Send forced past the gate). */
  {
    const base = { u: "abcd-efgh", product: "salt", delivery: 0, paid: 0, msgs: [], payments: [], history: [] };
    const q = await richOwnerPage({ pageWork, slip: true, probe: true, bare: true,
      review: (j) => { j.orders.push({ ...base, id: "ord-g1", status: "ready", mode: "collect", qty: 20, total: 2000, moved: 20, paid: 0 }); return j; } });
    try {
      const d = q.d, w = q.w, KEY = "change:ord-g1", vs = d.getElementById("vaultSheet");
      await q.work.quiet();
      byAct(d, "nav.orders").click(); await q.work.quiet();
      const lowers = () => q.posts.filter((x) => x.route === "/all/maker/orders/ord-g1/lower").map((x) => x.body);
      const sheetOf = () => d.getElementById("ynSheet");
      const press = (name, ctrl) => { const e = new w.KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }); ctrl.dispatchEvent(e); return e; };
      let sh = await changeSheet(q, q.card("ord-g1"), { go: false });
      q.type(byAct(sh, "order.change-handed"), "0"); q.type(byAct(sh, "order.change-why"), "Returned");
      const go = d.getElementById("ynGo"), gate = byAct(sh, "vault.unlock", KEY), posted = q.posts.length, free0 = go.disabled === false;
      const gated = shown(gate) && /Vault shut/.test(t(gate.closest(".amb-notice"))) && gate.closest(".amb-notice").nextElementSibling === byAct(sh, "order.change-why").closest("label");
      go.click(); await q.work.quiet();
      ok(gated && free0 && !vs.hidden && /Enter its password/.test(t(d.getElementById("ynSay"))) && /Enter the vault password/.test(t(d.getElementById("vaultSay"))) && q.posts.length === posted
        && sheetOf() === sh && sh.isConnected && byAct(sh, "order.change-handed").value === "0" && byAct(sh, "order.change-why").value === "Returned",
      "N10: with the vault shut, Handed over taken back to 0 with its reason draws the gate and its Open the vault directly above the reason, Send is free, and a tap on it raises the vault's Sheet asking for the password, says in the foot that nothing was sent, sends nothing and leaves the Sheet with what he typed: " + J([gated, free0, !vs.hidden, q.posts.length - posted, sheetOf() === sh]));
      /* the real unlock, typed into the vault's Sheet the tap raised: the Change sheet stands with what he typed, the gate and the foot line go, and the focus is back on Send, which sends the take-back as typed */
      byAct(d, "vault.passphrase").value = q.slipPass; byAct(d, "vault.open").click(); await q.work.quiet();
      ok(vs.hidden === true && sheetOf() === sh && !shown(byAct(sh, "vault.unlock", KEY)) && !d.getElementById("ynSay") && go.disabled === false && byAct(sh, "order.change-why").value === "Returned" && byAct(sh, "order.change-handed").value === "0"
        && d.activeElement === go,
      "N10: once the vault is open the gate and the foot line go, what he typed stands and the focus is back on Send: " + J([vs.hidden, sheetOf() === sh, shown(byAct(sh, "vault.unlock", KEY)), !!d.getElementById("ynSay"), d.activeElement && (d.activeElement.id || d.activeElement.getAttribute("data-act") || d.activeElement.tagName)]));
      go.click(); await q.work.quiet();
      ok(lowers().length === 1 && lowers()[0].moved === 0 && lowers()[0].why === "Returned" && !sheetOf(),
        "N10: and Send sends the take-back as typed, one /lower with the units handed over now 0 and his reason: " + J(lowers()));
      /* the Sheet follows the lock while it stands, and a take-back that is taken out needs no vault */
      sh = await changeSheet(q, q.card("ord-g1"), { go: false });
      q.type(byAct(sh, "order.change-handed"), "0"); q.type(byAct(sh, "order.change-why"), "Returned");   /* 09 Dec 2026: the gate stands once words are typed, an empty reason or a tile's own words needing no vault (test/reason-tiles.mjs) */
      const go2 = d.getElementById("ynGo"), open2 = !shown(byAct(sh, "vault.unlock", KEY)) && go2.disabled === false;
      await w.__owner("makerVaultLock()");
      const relocked = shown(byAct(sh, "vault.unlock", KEY)) && go2.disabled === false;
      q.type(byAct(sh, "order.change-handed"), "20");
      const plain = !shown(byAct(sh, "vault.unlock", KEY)) && go2.disabled === false;
      ok(open2 && relocked && plain, "N10: the Sheet follows the lock while it stands, open with the vault and shut again when the page is hidden, and with nothing taken back it needs no vault: " + J([open2, relocked, plain]));
      /* the keys, last, so the mutations of the key guard fail only these: the gate raises the vault's Sheet over the Change sheet, and a key pressed in the vault's Sheet is that Sheet's own. Tab goes on
         (not stopped, and the focus stays on the password); Escape is answered by the vault's Sheet alone (K2: the event is consumed, so the browser's own close request for the Sheet left on top never
         comes), shutting it and leaving the Change sheet with its words */
      q.type(byAct(sh, "order.change-handed"), "0"); q.type(byAct(sh, "order.change-why"), "Returned");
      byAct(sh, "vault.unlock", KEY).click(); await q.work.quiet();
      const pass = byAct(d, "vault.passphrase"), raised = !!vs && !vs.hidden && sheetOf() === sh;
      pass.focus();
      const tab = press("Tab", pass), tabFocus = d.activeElement === pass, esc = press("Escape", pass); await q.work.quiet();
      ok(raised && tab.defaultPrevented === false && tabFocus && vs.hidden === true && sheetOf() === sh && byAct(sh, "order.change-why").value === "Returned",
        "N10: a key pressed in the vault's Sheet, raised over the Change sheet, is that Sheet's own: Tab is let through and the focus stays on the password, Escape shuts the vault's Sheet and leaves the Change sheet standing with its words: " + J([raised, tab.defaultPrevented, tabFocus, vs.hidden, sheetOf() === sh]));
      ok(esc.defaultPrevented === true, "K2: Escape pressed in the vault's Sheet is answered by it (the event is consumed), so the browser has no close request left for the Sheet under it: " + J(esc.defaultPrevented));
      /* K3 (Fable's whole-diff review): with the vault's Sheet shut its Escape answers nothing, so no other Sheet's Escape is taken from it; checked with no yes or no Sheet open */
      d.getElementById("ynKeep").click(); await q.work.quiet();
      const k3 = press("Escape", d.body);
      ok(k3.defaultPrevented === false && !sheetOf(), "K3: Escape pressed with the vault's Sheet shut is not answered by it: " + J([k3.defaultPrevented, !sheetOf()]));
      /* the vault's Sheet up first and a Change sheet opened late over it (the points read), as Fable's review found: a key pressed in the Change sheet is its own, a key pressed on the page goes to the vault's
         Sheet and leaves the Change sheet standing, and the gate's Open the vault puts the vault's Sheet down and up again so it comes up on top (its `open` removed, then set: two records, not one) */
      await w.__owner("vaultAsk(null)");
      const over = await changeSheet(q, q.card("ord-g1"), { go: false });
      q.type(byAct(over, "order.change-handed"), "0");
      press("Escape", byAct(over, "order.change-why")); await q.work.quiet();
      const ownKey = !sheetOf() && !vs.hidden;
      const over2 = await changeSheet(q, q.card("ord-g1"), { go: false });
      q.type(byAct(over2, "order.change-handed"), "0");
      const bodyEsc = press("Escape", d.body); await q.work.quiet();
      const bodyKey = bodyEsc.defaultPrevented === true && vs.hidden === true && sheetOf() === over2;
      await w.__owner("vaultAsk(null)");
      const watch = new w.MutationObserver(() => {}); watch.observe(vs, { attributes: true, attributeFilter: ["open"] });
      byAct(over2, "vault.unlock", KEY).click();
      const reraised = watch.takeRecords().length; watch.disconnect();
      ok(ownKey && bodyKey && reraised === 2 && !vs.hidden && sheetOf() === over2,
        "N10: with the vault's Sheet up first and a Change sheet over it, Escape in the Change sheet shuts only the Change sheet, Escape on the page shuts only the vault's Sheet, and the gate's Open the vault puts the vault's Sheet down and up again (two changes of its open, not one): " + J([ownKey, bodyKey, reraised, vs.hidden, sheetOf() === over2]));
    } catch (e) { ok(false, "N10 stopped on an error: " + (e && e.stack)); } finally { q.w.close(); }
  }

  /* N11 (09 Dec 2026): the one-off's reason on a placed order draws the same gate (key oneoff:<order id>) above its Reason line, before the tap; and a negative figure on the Change sheet is no take-back */
  {
    const SAY_UNDER = "RM 45 under the Floor of RM 65 at 1 unit: a loss of RM 45 on this order. Give a reason and it stands as a one-off.";
    const base = { u: "abcd-efgh", product: "salt", delivery: 0, paid: 0, msgs: [], payments: [], history: [] };
    const vault = "makerVault={base:null,names:{'VZ9-ZZZ':'Zaphod Xe Quill (Bukit Orlen)'},places:{},slip:null}";
    const q = await richOwnerPage({ pageWork, probe: true, bare: true,
      review: (j) => { j.orders.push({ ...base, id: "ord-n1", status: "ready", mode: "collect", qty: 20, total: 2000, moved: 0, paid: 0 }, { ...base, id: "ord-n2", status: "done", mode: "collect", qty: 1, total: 100, moved: 1, paid: 100 }); return j; },
      extra: (route, body) => (/[/]ord-p1[/]preview$/.test(route) && body && body.total < 65 && !body.oneOff ? { refuse: SAY_UNDER, detail: { outside: { side: "under", by: 45, floor: 65, ceiling: 175 } } } : undefined) });
    try {
      const d = q.d, vs = d.getElementById("vaultSheet");
      await q.work.quiet();
      const cardOf = (id) => [...d.querySelectorAll("#makerReview [data-maker-card]")].find((c) => c.getAttribute("data-maker-card") === id) || null;
      const say = (id) => ((cardOf(id) || d).querySelector("[data-maker-say]") || { textContent: "" }).textContent;
      byAct(d, "nav.orders").click(); await q.work.quiet();
      byAct(d, "order.open", "ord-p1").click(); await q.work.quiet();
      q.type(byAct(d, "order.total", "ord-p1"), "20"); await q.work.quiet();
      const line = cardOf("ord-p1").querySelector("[data-one-off]"), gate = byAct(cardOf("ord-p1"), "vault.unlock", "oneoff:ord-p1");
      const empty = !!gate && !shown(gate);
      q.type(line, "clearance day");
      const up = shown(gate) && gate.closest(".amb-notice").nextElementSibling === line.closest("label") && /Vault shut/.test(t(gate.closest(".amb-notice")));
      q.type(line, " . ,"); const marks = !shown(gate); q.type(line, "clearance day");
      /* N13: tapped with the vault shut, Let it stand says the words wait; that line goes once the vault is open */
      cardOf("ord-p1").querySelector("[data-one-off-go]").click(); await q.work.quiet();
      const heldLine = () => { const n = cardOf("ord-p1").querySelector("[data-one-off-held]"); return n && !n.hidden ? n.textContent : ""; }, heldBefore = heldLine();
      gate.click(); await q.work.quiet();
      const raised = !vs.hidden;
      await q.w.__owner(vault + ";makerVaultNotify()");
      const open = !shown(gate), heldAfter = heldLine();
      ok(heldBefore === SHUT && heldAfter === "", "N13: a one-off's line 'Open the vault to check the words.' goes once the vault is open, with no tap: " + J([heldBefore, heldAfter]));
      await q.w.__owner("makerVault=null;makerVaultNotify()");
      ok(empty && up && marks && raised && open && shown(gate) && line.value === "clearance day",
        "N11: a one-off's reason on a placed order draws the gate and its Open the vault directly above the Reason before the tap, hidden while the field holds nothing or marks alone, the pill raises the vault's Sheet, and the gate follows the lock: " + J([empty, up, marks, raised, open, shown(gate)]));
      /* a negative figure is no take-back: a Ready order with nothing handed over and nothing paid has no reason field, and Send shut the Sheet and threw at it (found in the review of v1595) */
      await q.w.__owner("makerVault=null");
      const found = async (id) => { for (const pt of ["todo", "open", "done"]) { if (cardOf(id)) return; byAct(d, "part.orders." + pt).click(); await q.work.quiet(); const r = byAct(d, "order.open", id); if (r) { r.click(); await q.work.quiet(); } } };
      await found("ord-n1");
      const posted = q.posts.length;
      let sh = await changeSheet(q, cardOf("ord-n1"), { go: false });
      q.type(byAct(sh, "order.change-handed"), "-1");
      const goN = d.getElementById("ynGo"), freeN = !byAct(sh, "order.change-why") && goN.disabled === false;
      /* Send's throw is an unhandled rejection of the page: kept as a fact of the check (as admin-flow.mjs does), so the red is a failed check and not a stopped run */
      const threw = []; const keep = (e) => threw.push(String(e && e.message || e)); process.on("unhandledRejection", keep);
      /* 09 Dec 2026: the hold says it in the Sheet's foot and the Sheet stays; past the hold (taken off) the check inside Send says it on the card */
      const footSay = () => (d.getElementById("ynSay") || { textContent: "" }).textContent;
      let heldN = "";
      try { goN.click(); await q.work.quiet(); await new Promise((r) => setTimeout(r, 30)); heldN = footSay(); await q.w.__owner("yn.hold=null"); goN.click(); await q.work.quiet(); await new Promise((r) => setTimeout(r, 30)); } finally { process.off("unhandledRejection", keep); }
      const NEG = "Paid so far and Handed over are figures from nought up. Nothing was sent.";
      ok(freeN && !threw.length && heldN === NEG && say("ord-n1") === NEG && q.posts.length === posted, "N11: a negative figure for what is handed over, on a Ready order with nothing handed over and nothing paid, is no take-back: it is refused by name and sends nothing, where Send threw (the reviews of v1596 had it say Change a figure first): " + J([freeN, threw, heldN, say("ord-n1"), q.posts.length - posted]));
      await found("ord-n2");
      sh = await changeSheet(q, cardOf("ord-n2"), { go: false });
      q.type(byAct(sh, "order.change-paid-so-far"), "-5");
      const goP = d.getElementById("ynGo"), freeP = !shown(byAct(sh, "vault.unlock", "change:ord-n2")) && goP.disabled === false;
      goP.click(); await q.work.quiet();
      const heldP = footSay();
      await q.w.__owner("yn.hold=null"); goP.click(); await q.work.quiet();
      ok(freeP && heldP === NEG && say("ord-n2") === NEG && q.posts.length === posted, "N11: a negative figure for what is paid so far is no take-back either, so the gate stays down and Send refuses it by name: " + J([freeP, heldP, say("ord-n2"), q.posts.length - posted]));
      /* N13 (the reviews of v1596): and beside another change it is refused too, never dropped while the other change goes */
      await found("ord-n2");
      sh = await changeSheet(q, cardOf("ord-n2"), { go: false, total: 90 });
      q.type(byAct(sh, "order.change-paid-so-far"), "-5");
      const goB = d.getElementById("ynGo"); goB.click(); await q.work.quiet();
      const heldB = footSay(); await q.w.__owner("yn.hold=null"); goB.click(); await q.work.quiet();
      ok(heldB === NEG && say("ord-n2") === NEG && q.posts.length === posted, "N13: a negative figure beside another change (a new price) is refused by name, on the hold and on the check inside Send, and the price is not sent: " + J([heldB, say("ord-n2"), q.posts.length - posted]));
    } catch (e) { ok(false, "N11 stopped on an error: " + (e && e.stack)); } finally { q.w.close(); }
  }

  /* N4b: the refund card reads its edit through the same check before it sends (Ask E): the page's own check is swapped for one that refuses, then for one that lets it by */
  p = await richOwnerPage({ pageWork, bare: true, probe: true,
    inputsAnswer: (j) => ({ ...j, catalog: { ...j.catalog, openRefunds: [{ party: "CX1-ZED", since: "2026-10-01", amount: 40 }], editWaiting: [] } }),
    extra: (route) => (route === "/all/maker/inputs/edit" ? { ok: true, queued: true } : undefined) });
  try {
    await p.work.quiet();
    enter(p.d, "customers", "accounts"); await p.work.quiet();
    const acct = [...p.d.querySelectorAll("#rlist [data-u]")].find((c) => (c.querySelector(".acode") || {}).textContent === "CX1-ZED");
    acct.querySelector('[data-act="acct.open"]').click(); await p.work.quiet(); await p.work.quiet();
    const tap = async (n) => { for (let i = 0; i < n; i++) { const b = p.d.querySelector('[data-act="acct.refund"][data-key$=":refundPaid"]'); if (b) b.click(); await p.work.quiet(); await p.work.quiet(); } };
    const say = () => t(p.d.querySelector("section.arefund [role=status]"));
    await p.w.__owner("editWords=function(b){ window.__read=(window.__read||[]).concat([b.kind]); return " + J(NAMED) + "; }");
    await tap(2);
    const heldSay = say(), heldPosts = edits(p).length;
    await p.w.__owner("editWords=function(b){ window.__read=(window.__read||[]).concat([b.kind]); return ''; }");
    await tap(2);
    ok(heldSay === NAMED && heldPosts === 0 && edits(p).length === 1 && edits(p)[0].kind === "refundPaid" && J(await p.w.__owner("window.__read")) === J(["refundPaid", "refundPaid"]),
      "N4: the refund card reads its edit through the page's name check before it sends: when the check refuses nothing is sent and its words stand on the card, when it lets it by the edit goes: " + J([heldSay, heldPosts, edits(p).length]));
  } catch (e) { ok(false, "N4b stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }

  /* N5: Approve runs the check again, on the device that approves */
  const dr = (id, kind, row) => ({ id, status: "pending", collection: "edit", party: row.party, entry: { type: "EDIT", party: row.party, at: id, payload: { mode: "edit", kind, party: row.party } }, row, flags: [], reasoning: "Files it." });
  const noteRow = (at, note, next) => ({ kind: "partyNote", date: "2031-03-03", party: "VX9-AAA", how: "note", next: next || null, note, at });
  const D_NAMED = dr(AT(10), "partyNote", noteRow(AT(10), "Spoke to Zaphod about December.")), D_CLEAN = dr(AT(11), "partyNote", noteRow(AT(11), "Gas at RM 52 a unit from December.", "2031-03-20"));
  const D_MARK = dr(AT(12), "lotMark", { kind: "lotMark", date: "2031-03-03", party: "VX9-AAA", how: "delivery", lot: "p901", onTime: false, quality: 4, short: 3, note: "", at: AT(12) });
  const D_REFUND = dr(AT(13), "refundPaid", { kind: "refundPaid", party: "CX1-ZED", since: "2031-01-01", amount: 40, paidOn: "2031-03-03", note: "Zaphod returned it" });
  const D_MARKET = dr(AT(14), "anchor", { kind: "anchor", product: "salt", from: "2031-03-03", at: AT(14), q: 1, price: 40, x: 0.8, outside: { side: "under", why: "Zaphod clearance day" } });
  /* N9 (the re-check of 01 Dec 2026): an order's reasons. The take-back is the engine's own (lowerTap), so the reason is read where the engine writes it, the tail of its note */
  const tbRow = { rid: "zv1", customer: "ZZ1-QQQ", date: "2026-11-18", qty: 2, total: 200, delivery: 0, cash: 200, deliveredQty: 2, deliveredOn: "2026-11-18", paidOn: "2026-11-18", product: "salt", cost: 100 };
  const tbOrder = { id: "20261118010000-abcd12", u: "abcd-efgh", code: "ZZ1-QQQ", status: "done", mode: "collect", product: "salt", qty: 2, total: 200, delivery: 0, paid: 200, moved: 2,
    ledgerKey: E.ovKey(tbRow), queued: { paid: 200, moved: 2 }, history: [{ at: "2026-11-18T05:00:00.000Z", status: "ready", by: "desk" }], payments: [] };
  const taken = lowerTap(tbOrder, new Date(AT(15)), { paid: 60, why: "Zaphod paid twice" }, { book: { version: 1, sales: [tbRow], customerRefunds: [] }, room: null, earlier: [], live: null });
  const D_TAKEN = { id: AT(15), status: "pending", collection: "sales", party: "ZZ1-QQQ", entry: taken.entry, row: { ...tbRow, changes: [{ field: "cash", from: 200, to: 60 }] }, flags: [], reasoning: "Correction against the order.", amends: "zv1", amendKind: "Correction" };
  /* 09 Dec 2026: a take-back by one of the Change sheet's reason tiles (the page's own fixed words) needs no vault at Approve either: the engine ends its note with the reason and a full stop */
  const ownRow = { ...tbRow, rid: "zv4", customer: "ZZ4-TTT" }, ownOrder = { ...tbOrder, id: "20261118010000-efgh34", code: "ZZ4-TTT", ledgerKey: E.ovKey(ownRow) };
  const takenOwn = lowerTap(ownOrder, new Date(AT(18)), { paid: 60, why: "Paid twice." }, { book: { version: 1, sales: [ownRow], customerRefunds: [] }, room: null, earlier: [], live: null });
  const D_OWN = { id: AT(18), status: "pending", collection: "sales", party: "ZZ4-TTT", entry: takenOwn.entry, row: { ...ownRow, changes: [{ field: "cash", from: 200, to: 60 }] }, flags: [], reasoning: "Correction against the order.", amends: "zv4", amendKind: "Correction" };
  const MARK_OVER = { why: "Zaphod agreed by phone", side: "over", by: 20 };
  const D_RESTATE = { id: AT(16), status: "pending", collection: "sales", party: "ZZ2-RRR", reasoning: "Correction against the order.", amends: "zv2", amendKind: "Correction", flags: [],
    entry: { type: "SELL", party: "ZZ2-RRR", at: AT(16), status: "Amendment", payload: { mode: "amend", kind: "Correction", direction: "SELL", party: "ZZ2-RRR", rid: "zv2", fields: { total: 195 }, oneOff: MARK_OVER } },
    row: { rid: "zv2", customer: "ZZ2-RRR", qty: 1, total: 120, cash: 0, date: "2031-03-01", product: "salt", changes: [{ field: "total", from: 120, to: 195 }] } };
  const D_SALE = { id: AT(17), status: "pending", collection: "sales", party: "ZZ3-SSS", reasoning: "A sale.", flags: [],
    entry: { type: "SELL", party: "ZZ3-SSS", at: AT(17), payload: { direction: "SELL", party: "ZZ3-SSS", oneOff: { ...MARK_OVER, why: "Zaphod's own price" } } },
    row: { customer: "ZZ3-SSS", date: "2031-03-03", qty: 1, total: 195, cash: 0, product: "salt", oneOff: { ...MARK_OVER, why: "Zaphod's own price" } } };
  const drafts = [D_NAMED, D_CLEAN, D_MARK, D_REFUND, D_MARKET, D_TAKEN, D_RESTATE, D_SALE, D_OWN];
  const approveOpen = async () => {
    const q = await open({ review: (j) => ({ ...j, orders: [], drafts: drafts.map((d) => JSON.parse(J(d))), queue: [], trips: [], sameDay: [], rows: [] }) });
    const go = async (n) => { n.click(); await q.work.quiet(); };
    await go(byAct(q.d, "nav.orders")); await go(byAct(q.d, "part.orders.approve"));
    q.card = (id) => q.d.querySelector('[data-maker-card="draft:' + id + '"]');
    q.pick = (id) => go(byAct(q.card(id), "draft.approve"));
    q.confirm = () => go(byAct(q.d.getElementById("apBar"), "approve.confirm"));
    q.many = () => q.posts.filter((x) => x.route === "/all/maker/drafts/decide-many").map((x) => x.body);
    q.ownVault = async () => { await q.w.__owner("makerVault={base:null,names:{'VZ9-ZZZ':'Zaphod Xe Quill (Bukit Orlen)'},places:{},slip:null}"); };
    return q;
  };
  p = await approveOpen();
  try {
    const cn = p.card(D_NAMED.id), cm = p.card(D_MARK.id);
    ok(t(cn.querySelector(".apverb")) === "Note" && t(cn.querySelector(".apparty")) === "VX9-AAA" && t(cn.querySelector(".apsays")) === "Spoke to Zaphod about December."
      && t(p.card(D_CLEAN.id).querySelector(".apverb")) === "Note" && /Follow up on 20 Mar 2031/.test(t(p.card(D_CLEAN.id))) && t(cm.querySelector(".apverb")) === "Delivery" && t(cm.querySelector(".apsays")) === "p901, late, quality 4 of 5, 3 units short"
      && !/partyNote|lotMark|Order date|[^a-z]How[^a-z]/.test(t(cn) + " " + t(cm) + " " + t(p.card(D_CLEAN.id))) && /Lot\s*p901/.test(t(cm)) && /Units short\s*3/.test(t(cm)) && /Follow up\s*20 Mar 2031/.test(t(p.card(D_CLEAN.id))),
    "N5: Approve's cards say Note and Delivery, name the party by its code, and say what the note or mark carries (the mark's lot, late, quality, units short; the note's follow-up day and words): " + J([t(cn), t(cm)]));
    /* vault shut: a card with words cannot be read, nothing is decided and the pick stays; a mark with no words needs no vault */
    await p.pick(D_NAMED.id); await p.pick(D_CLEAN.id); await p.confirm();
    ok(p.many().length === 0 && t(p.d.querySelector("#makerDrafts .apdone")).includes(SHUT) && t(p.d.querySelector("#apBar .apbar__line")) === "2 to approve",
      "N5: with the vault shut Confirm decides nothing, says 'Open the vault to check the words', and keeps the picks: " + J([p.many(), t(p.d.querySelector("#makerDrafts .apdone")), t(p.d.querySelector("#apBar .apbar__line"))]));
    /* N11: that notice carries the one Open the vault (key approve), which raises the vault's Sheet; once the vault is open the notice goes with only that error, and the picks stay */
    const apPill = byAct(p.d.querySelector("#makerDrafts .apdone"), "vault.unlock", "approve");
    apPill.click(); await p.work.quiet();
    const apRaised = !p.d.getElementById("vaultSheet").hidden;
    /* N13: the vault's Sheet is shut by its own Escape (the pill goes with the notice on an unlock, so the focus would have nowhere to come back to) */
    await p.ownVault(); await p.w.__owner("makerVaultNotify();vaultShut(false)");
    const apFocus = p.d.activeElement === byAct(p.d.getElementById("apBar"), "approve.confirm");
    ok(apFocus, "N13: once the vault is open the focus is on the bar's Confirm, since the pill went with the notice: " + J([p.d.activeElement && (p.d.activeElement.getAttribute("data-act") || p.d.activeElement.tagName)]));
    const kept = () => p.w.__owner("Object.keys(apPick).filter(function(k){ return apPick[k]; }).length");
    ok(apRaised && !p.d.querySelector("#makerDrafts .apdone") && await kept() === 2 && p.many().length === 0,
      "N11: Approve's shut notice carries the one Open the vault, which raises the vault's Sheet, and it goes with the picks kept once the vault is open: " + J([apRaised, !!p.d.querySelector("#makerDrafts .apdone"), await kept()]));
    /* a notice drawn after the vault opened by a road that told no gate (nothing on the page to hear it) is not drawn: it would say shut with the vault open */
    await p.w.__owner("makerVault=null;makerVaultNotify()"); await p.confirm();
    const again = !!p.d.querySelector("#makerDrafts .apdone [data-act='vault.unlock']");
    await p.ownVault(); await p.w.__owner("drawMaker()"); await p.work.quiet();
    ok(again && !p.d.querySelector("#makerDrafts .apdone") && await kept() === 2, "N11: Confirm shut again draws the notice with its pill, and a redraw once the vault is open (no gate told) draws none: " + J([again, !!p.d.querySelector("#makerDrafts .apdone"), await kept()]));
    await p.w.__owner("makerVault=null;makerVaultNotify()");
    await p.pick(D_NAMED.id); await p.pick(D_CLEAN.id);   /* un-tick both */
    await p.pick(D_MARK.id); await p.confirm();
    ok(p.many().length === 1 && J(p.many()[0]) === J({ approve: [D_MARK.id], reject: [] }), "N5: a mark with no words is decided with the vault shut: " + J(p.many()));
    await p.pick(D_OWN.id); await p.confirm();
    ok(p.many().length === 2 && J(p.many()[1]) === J({ approve: [D_OWN.id], reject: [] }) && /His reason: Paid twice[.][.]$/.test(takenOwn.entry.payload.note),
      "N5: a take-back by a reason tile (the page's own words) is decided with the vault shut, since the words are no name: " + J([p.many(), takenOwn.entry.payload.note]));
  } catch (e) { ok(false, "N5 shut stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }
  p = await approveOpen();
  try {
    await unlockPage(p.w, p.work, p.slipPass); await p.ownVault();
    for (const d of [D_NAMED, D_CLEAN, D_REFUND, D_MARKET, D_TAKEN, D_RESTATE, D_SALE]) await p.pick(d.id);
    await p.confirm();
    const many = p.many();
    const gone = (id) => { const c = p.card(id); return c ? (c.querySelector(".aprefused__why") || {}).textContent || "" : ""; };
    const fixOf = (id) => { const c = p.card(id); return c ? (c.querySelector(".aprefused__fix") || {}).textContent || "" : ""; };
    ok(many.length === 1 && J(many[0]) === J({ approve: [D_CLEAN.id], reject: [] }) && gone(D_NAMED.id).includes(NAMED) && gone(D_REFUND.id).includes(NAMED) && gone(D_MARKET.id).includes(REASON_NAMED) && gone(D_CLEAN.id) === "",
      "N5: with the vault open Approve reads each note again: a note, a refund edit's note and a market point's reason holding a name are refused on their cards with why and decided by nothing, the clean one goes: " + J([many, gone(D_NAMED.id), gone(D_REFUND.id), gone(D_MARKET.id)]));
    /* the review of 01 Dec 2026: the field is called Reason, so a reason's card says the reason in its why and its fix, never the note */
    ok(/send the note again/.test(fixOf(D_NAMED.id)) && /give the reason again/.test(fixOf(D_MARKET.id)) && !/note/i.test(gone(D_MARKET.id) + fixOf(D_MARKET.id)),
      "N5: a note's card says to send the note again, a market point's says the reason in its why and its fix: " + J([fixOf(D_NAMED.id), gone(D_MARKET.id), fixOf(D_MARKET.id)]));
    /* each card says why (an empty refusal says nothing, which would pass a test for the name alone: the re-check of 01 Dec 2026) and none says what matched */
    ok([D_NAMED, D_REFUND, D_MARKET].every((d) => gone(d.id).length > 10 && !/zaphod/i.test(gone(d.id) + fixOf(d.id))), "N5: and the refusal never says what matched: " + J([D_NAMED, D_REFUND, D_MARKET].map((d) => gone(d.id))));
    const reasons = [D_TAKEN, D_RESTATE, D_SALE];
    ok(!!taken.entry && / His reason: Zaphod paid twice[.]$/.test(taken.entry.payload.note) && reasons.every((d) => gone(d.id).includes(REASON_NAMED) && /give the reason again/.test(fixOf(d.id)) && !/zaphod/i.test(gone(d.id) + fixOf(d.id)))
      && !many.some((m) => (m.approve || []).some((id) => reasons.some((d) => d.id === id))),
      "N9: Approve reads an order's reasons again: a take-back's (the tail of the note the engine writes), an amendment's and an Accept's one-off holding a name are refused on their cards, the reason named and nothing matched said, and decided by nothing: " + J([taken.error, reasons.map((d) => gone(d.id)), many]));
  } catch (e) { ok(false, "N5 open stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }
}
