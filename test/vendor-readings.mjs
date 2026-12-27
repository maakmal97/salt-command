/* test/vendor-readings.mjs: THE VENDORS' READINGS, SERVER SIDE. Salt Admin's Vendors place will read
 * GET /all/maker/vendors (the list) and GET /all/maker/vendor-of/<CODE> (one page), relayed to the Desk Worker's /_internal/maker/vendors and
 * /_internal/maker/vendor-of/<CODE>. Each check is red under its own mutation (test/vendor-readings.mutations.json):
 *   R1  the stage word of a lot of each kind: Late, Goods short, Goods received unpaid, Ordered, On the way, Goods part received, done, Cancelled, Never
 *       delivered, and the lots the list carries (open or waiting, and those closed in the last 30 days)
 *   R2  the vendors, their groups and their order: a supplier-kind code with no lot is listed, a customer with no lot is not, a resale account is its owner
 *   R3  a lot waiting under Approve is carried as waiting and is in no figure and no count
 *   R4  the figures: to pay, on the way, on order, owed back, written off, the big figure's order, the list's totals
 *   R5  a code off the roster, a bucket, a username and a non-code are refused; a customer with no lot is no vendor
 *   R6  a resale account's lot sits on its owner's page and row, and its notes with them
 *   R7  no name, place or point in any answer: no such key, none of the book's place or people documents copied (fixture, frozen and live books)
 *   R8  the Book's revision is stamped, the Book's read carries the contact log, and the mirror's road reads it (withContacts)
 *   R9  a vendor's page: prices (spark, history, the book's cost, the quote only while held), spend, deliveries, notes, loans
 *   R10 Compare: each book's vendors, the median, lead time and on time, the units bought first
 *   R11 the Desk route: GET only, behind the bridge key, a route only for a roster-shaped code, the drafts and the log read, 503 while the mirror is seeded
 *   R12 the Counter's relay: GET only, the owner alone, the Desk's path and nothing else, never on the test surface
 *   R13 the real book: the frozen book's four vendors against its purchases, SF6-KLC's written-off receivable; the live book's resale lot on its owner
 * Invented codes for every party; the frozen and live books are read as they are, and nothing they hold about a place or a person is printed. */
import { readFileSync } from "node:fs";
import { FROZEN_BOOK, LIVE_BOOK } from "./frozen.mjs";

const J = (x) => JSON.stringify(x);
const TODAY = "2026-12-01";
const D1 = "20261130120000-ab12cd", D2 = "20261130130000-ef34gh";
/* the one owner the Counter's maker road admits, read from its own source rather than copied here */
const OWNER = { email: /const OWNER_EMAIL = "([^"]+)"/.exec(readFileSync(new URL("../stmt/maker.js", import.meta.url), "utf8"))[1] };

const lot = (rid, supplier, more = {}) => ({ rid, supplier, product: "salt", status: "paid", ...more });
const PENDING = { cash: 0, status: "unpaid", pending: true };
const PURCHASES = [
  /* SX1-AAA: a1 Late, a2 Goods short, a3 Goods received unpaid, a7 done (a mark says short; done wins), a8 done and old */
  lot("a1", "SX1-AAA", { date: "2026-11-10", qty: 10, total: 500, expectedOn: "2026-11-20", ...PENDING }),
  lot("a2", "SX1-AAA", { date: "2026-11-12", receivedOn: "2026-11-14", qty: 20, receivedQty: 18, total: 1000, cash: 1000 }),
  lot("a3", "SX1-AAA", { date: "2026-11-15", receivedOn: "2026-11-17", qty: 10, receivedQty: 10, total: 520, cash: 200, status: "part", expectedOn: "2026-11-10" }),
  lot("a7", "SX1-AAA", { date: "2026-11-25", receivedOn: "2026-11-25", qty: 6, receivedQty: 6, total: 300, freight: 20, cash: 300 }),
  lot("a8", "SX1-AAA", { date: "2026-08-01", receivedOn: "2026-08-01", qty: 10, receivedQty: 10, total: 480, cash: 480 }),
  /* SY2-BBB: b1 Ordered (its expected day is today, so not late), b2 On the way, b3 Goods part received */
  lot("b1", "SY2-BBB", { product: "oil", date: "2026-11-28", qty: 8, total: 480, expectedOn: TODAY, ...PENDING }),
  lot("b2", "SY2-BBB", { date: "2026-11-26", qty: 12.5, total: 650, cash: 650, receivedQty: 0, inTransit: true }),
  lot("b3", "SY2-BBB", { date: "2026-11-26", receivedOn: "2026-11-27", qty: 12, receivedQty: 5, total: 540, cash: 540 }),
  lot("c1", "SZ3-CCC", { product: "oil", date: "2026-11-29", qty: 100, total: 3000, ...PENDING }),
  /* SV7-GGG: a paid lot cancelled (owed back) and an unpaid one; SU8-HHH: a paid lot never delivered (written off) */
  lot("g1", "SV7-GGG", { date: "2026-11-20", cancelled: true, cancelledOn: "2026-11-22", qty: 5, total: 300, cash: 300, receivedQty: 0, inTransit: true }),
  lot("g2", "SV7-GGG", { date: "2026-11-21", cancelled: true, cancelledOn: "2026-11-22", qty: 5, total: 250, ...PENDING }),
  lot("h1", "SU8-HHH", { date: "2026-11-10", defaulted: true, defaultedOn: "2026-11-18", qty: 8, total: 400, cash: 400, receivedQty: 0 }),
  /* CM6-FFF-R is CM6-FFF's resale account: its lot is CM6-FFF's */
  lot("f1", "CM6-FFF-R", { product: "candy", date: "2026-11-25", receivedOn: "2026-11-25", qty: 30, receivedQty: 30, total: 900, cash: 900 })
];
/* the lots drafted and not yet approved, as withDraftLots tags them */
const DRAFTS = [
  { _draft: D1, supplier: "SX1-AAA", product: "salt", status: "unpaid", date: "2026-11-30", receivedOn: "2026-11-30", qty: 5, receivedQty: 5, total: 250, cash: 0 },
  { _draft: D2, supplier: "SY2-BBB", product: "salt", date: "2026-11-30", qty: 8, total: 400, ...PENDING }
];
const CONTACTS = [
  { date: "2026-11-02", party: "SX1-AAA", how: "note", next: null, note: "asked for a slower week", at: "2026-11-02T10:00:00.000Z" },
  { date: "2026-08-06", party: "SX1-AAA", how: "message", next: null, note: "said hello", outcome: "noreply" },
  { date: "2026-11-14", party: "SX1-AAA", how: "delivery", lot: "a2", onTime: true, quality: 4, short: 2, note: "two bags torn", at: "2026-11-14T09:00:00.000Z" },
  { date: "2026-11-25", party: "SX1-AAA", how: "delivery", lot: "a7", short: 1, note: "", at: "2026-11-25T08:00:00.000Z" },
  { date: "2026-11-26", party: "CM6-FFF-R", how: "note", next: "2026-12-05", note: "will confirm the candy", at: "2026-11-26T08:00:00.000Z" },
  { date: "2026-11-27", party: "SY2-BBB", how: "note", next: null, note: "second lot is smaller", at: "2026-11-27T08:00:00.000Z" }
];
const LOANS = [
  { rid: "l001", party: "SX1-AAA", date: "2026-10-01", direction: "in", form: "salt", valueKg: 5, valueRM: null, status: "open", product: "salt", note: "an invented loan note", repaid: [{ kg: 2, date: "2026-10-20" }] },
  /* settled before repayments were kept a line each: nothing is left of it, though it carries no repaid */
  { party: "SX1-AAA", date: "2026-09-08", direction: "in", valueKg: 5.5, valueRM: null, status: "settled", settledOn: "2026-09-11", product: "salt" },
  { rid: "l002", party: "CQ5-EEE", date: "2026-10-02", form: "cash", valueRM: 80, status: "open", product: "salt", repaid: [] }
];
const SALES = [{ rid: "s1", customer: "SZ3-CCC", product: "salt", date: "2026-11-01", qty: 1, total: 60 }, { rid: "s2", customer: "CQ5-EEE", product: "salt", date: "2026-11-02", qty: 1, total: 60 }];
const STATE = {
  roster: ["SX1-AAA", "SY2-BBB", "SZ3-CCC", "SV7-GGG", "SU8-HHH", "SW4-DDD", "CM6-FFF", "CM6-FFF-R", "CQ5-EEE"],
  PRODUCTS: { salt: {}, oil: {}, candy: {} }, PROD_ORDER: ["salt", "oil", "candy"],
  QUOTES: { salt: { kind: "live quote", quotedOn: "2026-11-01", supplier: "SX1-AAA", tiers: [{ qty: 10, total: 500, note: "invented tier words" }, { qty: 20, total: 900, note: "more invented words" }] },
    oil: { kind: "live quote", quotedOn: "2026-11-02", supplier: "SZ3-CCC", tiers: [{ qty: 10, total: 100, note: "oil words" }] }, candy: null },
  supplierReceivable: { party: "SY2-BBB", amount: 120, since: "2026-10-01", status: "recoverable", note: "an invented receivable note" },
  PLACED: { "SX1-AAA": [3.1, 101.6, "Invented Lane"], "CQ5-EEE": [3.2, 101.7, "Imagined Row"] },
  PEOPLE: { banned: [{ id: "CQ5-EEE", note: "an invented standing note" }], departed: [], roles: {} },
  loans: LOANS
};
const fixture = (over = {}) => ({ sales: SALES, purchases: PURCHASES, contacts: CONTACTS, customerRefunds: [], draftLots: DRAFTS, state: { ...STATE }, version: "book@12", pricing: null, ...over });

const asBook = (raw) => {
  const state = {};
  for (const [k, v] of Object.entries(raw)) if (!["sales", "purchases", "contacts", "customerRefunds"].includes(k)) state[k] = v;
  return { sales: raw.sales, purchases: raw.purchases, contacts: raw.contacts, customerRefunds: raw.customerRefunds, state, version: "book@7", pricing: null };
};
/* every key in an answer */
const leaves = (x, keys = []) => {
  if (Array.isArray(x)) x.forEach((v) => leaves(v, keys));
  else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) { keys.push(k); leaves(v, keys); }
  return { keys };
};

export async function run({ ok }) {
  const M = await import("../src/maker-inputs.js"), { bookOf } = await import("../src/book-read.js"), { withContacts, cogsFor } = await import("../src/drafter.js");
  const { handleMaker } = await import("../stmt/maker.js"), deskW = (await import("../src/worker.js")).default, PE = (await import("../engine/position.mjs")).default;
  const book = fixture(), L = M.vendorList(book, TODAY), page = (c, b = book) => M.vendorReading(b, c, TODAY);
  const key = (l) => l.rid || l.draft, row = (c) => L.vendors.find((v) => v.code === c) || { books: [] }, lotOf = (id) => L.lots.find((l) => key(l) === id) || {};

  /* R1: the stage words */
  const want = { a1: ["todo", "Late"], a2: ["todo", "Goods short"], a3: ["todo", "Goods received, unpaid"], a7: ["done", "Goods received and paid"],
    [D1]: ["todo", "Goods received, unpaid"], b1: ["open", "Ordered"], b2: ["open", "On the way"], b3: ["open", "Goods part received"], [D2]: ["open", "Ordered"],
    c1: ["open", "Ordered"], g1: ["ended", "Cancelled"], g2: ["ended", "Cancelled"], h1: ["ended", "Never delivered"], f1: ["done", "Goods received and paid"] };
  const got = Object.fromEntries(L.lots.map((l) => [key(l), [l.stage, l.word]]).sort((x, y) => (x[0] < y[0] ? -1 : 1)));
  ok(J(got) === J(Object.fromEntries(Object.keys(want).sort().map((k) => [k, want[k]]))) && !("a8" in got) && page("SX1-AAA").orders.done === 2,
    "R1: a lot of each kind reads its word and stage (Late, Goods short, Goods received unpaid, Ordered, On the way, Goods part received, done, Cancelled, Never delivered); the list "
    + "carries the lots open or waiting and those closed in the last 30 days (a8, closed in August, is counted done on the page and not listed): " + J(got));
  ok(lotOf("a1").expectedOn === "2026-11-20" && lotOf("b1").word === "Ordered" && lotOf("a7").short === 1 && lotOf("a7").stage === "done" && lotOf("a3").onTime === false && lotOf("a2").onTime === true && lotOf("b3").rate === 108,
    "R1: the expected day itself is not late, a mark that says short does not undo a lot done, and a lot carries its own rate and on-time word: "
    + J([lotOf("b1").expectedOn, lotOf("a7").short, lotOf("a3").onTime, lotOf("a2").onTime, lotOf("b3").rate]));

  /* R2: the vendor set, its groups and its order */
  const codes = L.vendors.map((v) => v.code);
  ok(J(codes) === J(["SX1-AAA", "SZ3-CCC", "SY2-BBB", "SV7-GGG", "CM6-FFF", "SU8-HHH", "SW4-DDD"]) && J(L.vendors.map((v) => v.state)) === J(["now", "soon", "soon", "watch", "watch", "watch", "watch"])
    && row("SW4-DDD").books.length === 0 && row("SW4-DDD").lastBought === null && !codes.includes("CQ5-EEE") && !codes.some((c) => /-R$/.test(c)),
    "R2: the vendors are every owner code of a purchase and every supplier-kind code on the roster, a lot or none (SW4-DDD is listed with no lot), never a customer with no lot (CQ5-EEE) "
    + "or a resale account; to do before pending before FYI, the larger sum first (SZ3-CCC's MYR 3,000 on order before SY2-BBB's): " + J(L.vendors.map((v) => [v.code, v.state])));
  ok(J([row("SX1-AAA").open, row("SX1-AAA").done, row("SX1-AAA").ended, row("SX1-AAA").late, row("SV7-GGG").ended, row("SV7-GGG").done, row("SU8-HHH").ended]) === J([3, 2, 0, 1, 2, 0, 1])
    && J([row("SX1-AAA").lastBought, row("SX1-AAA").quiet, row("SZ3-CCC").lastBought, row("SZ3-CCC").quiet, row("SU8-HHH").lastBought, row("SV7-GGG").lastBought, row("SW4-DDD").quiet]) === J(["2026-11-25", 6, "2026-11-29", 2, "2026-11-10", null, null])
    && J(row("SY2-BBB").books) === J(["salt", "oil"]) && J(row("CM6-FFF").books) === J(["candy"])
    && row("SZ3-CCC").alsoCustomer === true && row("SX1-AAA").alsoCustomer === false && row("CM6-FFF").alsoCustomer === true,
    "R2: a vendor's counts (open and to do together, done, ended, late), the day a lot was last placed (a cancelled lot is not one, a never-delivered lot is) and the days since, its books in the book "
    + "order, and whether the code is also a customer (a code that is no S code, or one with a sale): " + J(L.vendors.map((v) => [v.code, v.open, v.done, v.ended, v.late, v.lastBought, v.quiet, v.alsoCustomer])));

  /* R3: a lot waiting is carried as waiting and counted nowhere */
  const w1 = lotOf(D1), w2 = lotOf(D2);
  ok(!!w1 && w1.waiting === true && w1.rid === null && w1.code === "SX1-AAA" && w2.waiting === true && !L.lots.some((l) => l.rid && l.waiting) && L.lots.filter((l) => l.waiting).length === 2
    && row("SX1-AAA").waiting === 1 && row("SY2-BBB").waiting === 1 && row("SX1-AAA").open === 3 && row("SY2-BBB").open === 3 && page("SX1-AAA").lots.filter((l) => l.waiting).length === 1,
    "R3: a drafted lot is read as a lot with waiting true and its draft id, no rid, on its vendor, and is not one of the vendor's open lots: " + J([w1 && w1.waiting, w1 && w1.draft, row("SX1-AAA").waiting, row("SX1-AAA").open]));
  ok(row("SX1-AAA").toPay === 320 && L.totals.toPay === 320 && page("SX1-AAA").stands.toPay.rm === 320 && row("SY2-BBB").onOrder === 480 && page("SY2-BBB").stands.onOrder.rm === 480 && page("SX1-AAA").stands.onOrder.rm === 500,
    "R3: the draft of 5 units received and not paid (MYR 250) is in no To pay, and the draft order of MYR 400 is in no On order: " + J([row("SX1-AAA").toPay, L.totals.toPay, row("SY2-BBB").onOrder]));

  /* R4: the figures and the big figure's order */
  const st = (c) => page(c).stands, fig = (c) => page(c).figure;
  ok(J(st("SX1-AAA")) === J({ onOrder: { rm: 500, lots: 1, units: 10 }, onWay: { rm: 100, lots: 1, units: 2 }, toPay: { rm: 320, lots: 1 }, owedBack: { rm: 0, lots: 0 }, writtenOff: { rm: 0, lots: 0 } })
    && J(st("SY2-BBB")) === J({ onOrder: { rm: 480, lots: 1, units: 8 }, onWay: { rm: 965, lots: 2, units: 19.5 }, toPay: { rm: 0, lots: 0 }, owedBack: { rm: 120, lots: 1 }, writtenOff: { rm: 0, lots: 0 } })
    && st("SV7-GGG").owedBack.rm === 300 && st("SV7-GGG").owedBack.lots === 1 && st("SU8-HHH").writtenOff.rm === 400 && st("SU8-HHH").writtenOff.lots === 1 && st("SU8-HHH").owedBack.rm === 0,
    "R4: where a vendor stands is worked off its lots: to pay is the total less what was paid on a lot with goods received (freight outside), on the way the lesser of the paid and the units still to come "
    + "(a2: 2 of 20 units, MYR 100; b3: 7 of 12, MYR 315), on order the total of a lot with nothing paid or received, owed back what a cancelled lot was paid and an open receivable, written off "
    + "what a lot never delivered took: " + J([st("SX1-AAA"), st("SY2-BBB")]));
  ok(J(["SX1-AAA", "SY2-BBB", "SZ3-CCC", "SV7-GGG", "SU8-HHH", "SW4-DDD"].map((c) => fig(c) && [fig(c).word, fig(c).rm])) === J([["To pay", 320], ["On the way", 965], ["On order", 3000], ["Owed back", 300], null, null])
    && L.totals.onOrder === 3980 && row("SZ3-CCC").onOrder === 3000 && page("SW4-DDD").vendor === true && page("SW4-DDD").figure === null,
    "R4: the big figure is To pay, else On the way, else On order, else Owed back, and none with all nought (a written-off lot is not owed back): " + J(["SX1-AAA", "SY2-BBB", "SZ3-CCC", "SV7-GGG", "SU8-HHH"].map((c) => fig(c))));

  /* R5: who may be named */
  const refusals = ["ZZ9-NONE", "CM6-FFF-R", "sx1-aaa", "", null, "SX1"].map((c) => page(c).error);
  ok(refusals[0] === "Choose a party on the roster." && refusals[1] === "Name the account by its code." && refusals[2] === "Name the account by its code." && refusals.slice(3).every((e) => typeof e === "string")
    && J(page("CQ5-EEE")) === J({ vendor: false }) && page("SW4-DDD").vendor === true && M.vendorList({ ...book, version: null }, TODAY).error === "The Desk mirror is being seeded." && typeof M.vendorList(book, "soon").error === "string",
    "R5: only a roster code names a vendor: off the roster, a resale account (-R), a username, nothing and a code with no dash are refused; a roster customer with no lot reads vendor false; a supplier-kind "
    + "code with no lot is a vendor; an unseeded mirror and a day that is no day are refused: " + J(refusals));

  /* R6: a resale account is its owner */
  const cm = { lots: [], notes: [], prices: [], orders: {}, ...page("CM6-FFF") };
  ok(cm.vendor === true && cm.lots.length === 1 && (cm.lots[0] || {}).code === "CM6-FFF" && (cm.lots[0] || {}).party === "CM6-FFF-R" && cm.orders.done === 1 && cm.alsoCustomer === true && row("CM6-FFF").done === 1
    && cm.notes.length === 1 && cm.notes[0].note === "will confirm the candy" && (cm.prices[0] || {}).lots === 1 && (cm.prices[0] || {}).rateNow === 30,
    "R6: CM6-FFF-R's lot f1 sits on CM6-FFF's page and row, as booked (party CM6-FFF-R), with CM6-FFF-R's note beside it, and the code is also a customer: " + J([cm.lots.map((l) => [l.code, l.party]), cm.notes.length, cm.alsoCustomer]));

  /* R7: no name, place or point */
  const forbid = (raw) => {
    const out = [];
    for (const v of Object.values(raw.PLACED || {})) if (Array.isArray(v) && typeof v[2] === "string" && v[2].length >= 4) out.push(v[2]);
    /* the people document's prose (a note's words), not its codes and days, which an answer may rightly hold */
    const walk = (x) => { if (x && typeof x === "object") for (const v of Object.values(x)) walk(v); else if (typeof x === "string" && x.length >= 12 && /\s/.test(x)) out.push(x); };
    walk(raw.PEOPLE);
    return out;
  };
  const answers = (b, today = TODAY) => { const l = M.vendorList(b, today); return [l].concat(l.vendors.map((v) => M.vendorReading(b, v.code, today))); };
  const frozenRaw = JSON.parse(readFileSync(FROZEN_BOOK, "utf8")), liveRaw = JSON.parse(readFileSync(LIVE_BOOK, "utf8"));
  const BAD_KEY = /name|place|geo|addr|^(lat|lng|lon|latitude|longitude)$|locali|point|people|person/i, scans = [["fixture", answers(book), forbid(STATE)], ["frozen", answers(asBook(frozenRaw)), forbid(frozenRaw)], ["live", answers(asBook(liveRaw)), forbid(liveRaw)]];
  const hits = scans.flatMap(([name, list, bad]) => { const { keys } = leaves(list), text = J(list); return keys.filter((k) => BAD_KEY.test(k)).map((k) => name + " key " + k).concat(bad.filter((s) => text.includes(s)).map(() => name + " document copied")); });
  ok(scans.every(([, list, bad]) => list.length >= 5 && bad.length >= 2) && hits.length === 0,
    "R7: no answer, the list or any vendor's page, on the fixture, the frozen book or the live book, carries a key naming a name, place, point or person, or any place or standing document of the book "
    + "(" + scans.map(([n, list, bad]) => n + ": " + list.length + " answers against " + bad.length + " strings kept out").join("; ") + "): " + (hits.slice(0, 4).join("; ") || "none"));

  /* R8: the Book's revision, the Book's read and the mirror's road */
  const res = { rows: { sales: [], purchases: [], loans: [], customerRefunds: [], contacts: CONTACTS.slice(0, 2) }, state: {}, v: null, at: "2026-12-01T00:00:00.000Z", source: "book", rev: 7, derivedRev: 7 };
  const fromBook = bookOf(res);
  ok(fromBook.version === "book@7" && L.version === "book@12" && page("SX1-AAA").version === "book@12" && M.vendorList({ ...fromBook, state: { roster: [], PRODUCTS: {} } }, TODAY).version === "book@7",
    "R8: both answers carry the Book's revision (book@12 on the fixture; the Book's read as bookOf gives it is book@7, and a list read from it says so): " + J([L.version, page("SX1-AAA").version, fromBook.version]));
  ok(Array.isArray(fromBook.contacts) && fromBook.contacts.length === 2 && fromBook.contacts[1].how === "message",
    "R8: the Book's read carries the contact log beside the refunds (bookOf passes rows.contacts): " + J(fromBook.contacts && fromBook.contacts.map((c) => c.how)));
  const asked = [], docs = [J(CONTACTS[0]), "{bad json", J(CONTACTS[2])];
  const db = { prepare: (q) => ({ bind: (...a) => ({ all: async () => { asked.push([q.replace(/\s+/g, " "), a[0]]); return { results: docs.map((doc) => ({ doc })) }; } }) }) };
  const have = CONTACTS.slice(0, 1), viaMirror = await withContacts(db, { version: "v1" });
  const carried = await withContacts({ prepare() { throw new Error("no query for a book that carries them"); } }, { version: "v2", contacts: have }).catch(() => ({ contacts: [], version: "asked" }));
  ok(asked.length === 1 && asked[0][1] === "contacts" && /FROM entry WHERE collection=\?1 ORDER BY seq/.test(asked[0][0]) && viaMirror.contacts.length === 2 && viaMirror.contacts[1].how === "delivery" && viaMirror.version === "v1"
    && carried.contacts.length === 1 && carried.contacts !== have && carried.version === "v2",
    "R8: the mirror's road reads the contacts collection of entry in order, drops a document that is no JSON, and leaves a book that already carries them alone (a copy): " + J([asked, viaMirror.contacts.length, carried.contacts.length]));

  /* R9: one vendor's page */
  const sx = page("SX1-AAA"), sy = page("SY2-BBB"), sz = page("SZ3-CCC"), tile = (p, b) => p.prices.find((x) => x.book === b);
  const cost = cogsFor(book, "salt", TODAY).cost;
  ok(J(sx.books) === J(["salt"]) && J(sy.prices.map((p) => p.book)) === J(["salt", "oil"]) && J(tile(sx, "salt").spark) === J([48, 55.5556, 52, 53.3333]) && J(tile(sx, "salt").history.map((h) => [h.rid, h.date, h.units, h.rate]))
    === J([["a7", "2026-11-25", 6, 53.3333], ["a3", "2026-11-17", 10, 52], ["a2", "2026-11-14", 18, 55.5556], ["a8", "2026-08-01", 10, 48]])
    && tile(sx, "salt").rateNow === 53.3333 && tile(sx, "salt").rateLow === 48 && tile(sx, "salt").rateHigh === 55.5556 && tile(sx, "salt").lots === 4 && tile(sx, "salt").units === 46 && tile(sx, "salt").last === "2026-11-25",
    "R9: a book's tile is the vendor's own lots: the newest landed rate a unit (a7, MYR 320 over 6 units), the range, the last six rates oldest first and the landed lots newest first, "
    + "with a pending lot in no rate: " + J(tile(sx, "salt")));
  ok(cost > 0 && tile(sx, "salt").costNow === +cost.toFixed(2) && tile(sy, "salt").costNow === tile(sx, "salt").costNow && tile(sx, "salt").costNow !== tile(sx, "salt").rateNow && tile(sy, "oil").costNow === null,
    "R9: the cost now is the book's (cogsFor, the same under every vendor and never a vendor's own rate): " + J([tile(sx, "salt").costNow, tile(sy, "salt").costNow, tile(sx, "salt").rateNow]));
  ok(J(tile(sx, "salt").quote) === J({ quotedOn: "2026-11-01", tiers: [{ qty: 10, total: 500, rate: 50 }, { qty: 20, total: 900, rate: 45 }] }) && tile(sy, "salt").quote === null && tile(sy, "oil").quote === null
    && tile(sz, "oil").quote && tile(sz, "oil").quote.tiers.length === 1 && !J(sx.prices).includes("invented tier words"),
    "R9: the live quote's tiers (quantity, total, a unit) show only on the vendor that holds the book's quote, and its prose does not travel: " + J([tile(sx, "salt").quote, tile(sy, "salt").quote, tile(sy, "oil").quote]));
  ok(J(sx.spend) === J({ months: [{ month: "2026-11", goods: 1820, freight: 20 }, { month: "2026-08", goods: 480, freight: 0 }], share: { salt: 58.6 } }) && J(sy.spend.share) === J({ salt: 31.2, oil: 0 })
    && sy.spend.months.length === 1 && sy.spend.months[0].goods === 1190,
    "R9: spend is by month, goods and freight, newest first, with no pending, cancelled or waiting lot in it, and the share of each book's units bought (58.6% and 31.2% of the 78.5 salt units, "
    + "the 8 of a lot never delivered counted as the Desk's Sourcing counts it): " + J([sx.spend, sy.spend]));
  ok(J(sx.deliveries.all) === J({ lots: 5, lead: 1, leadOf: 4, onTime: 1, timed: 2, short: 3, ordered: 46, quality: 4, marked: 1, cancelled: 0, never: 0 }) && sx.deliveries.days === 90
    && J(sx.deliveries.recent) === J({ lots: 4, lead: 2, leadOf: 3, onTime: 1, timed: 2, short: 3, ordered: 36, quality: 4, marked: 1, cancelled: 0, never: 0 })
    && J(page("SW4-DDD").deliveries) === J({ days: 90, all: { lots: 0, lead: null, leadOf: 0, onTime: 0, timed: 0, short: 0, ordered: 0, quality: null, marked: 0, cancelled: 0, never: 0 }, recent: { lots: 0, lead: null, leadOf: 0, onTime: 0, timed: 0, short: 0, ordered: 0, quality: null, marked: 0, cancelled: 0, never: 0 } }),
    "R9: deliveries are the engine's over the vendor's lots with the contact log as the marks, all time beside the last 90 days (lead 1 day over 4 lots, on time 1 of 2, 3 of 46 units short, quality 4 on 1 mark), "
    + "and a vendor with no lot reads nought: " + J([sx.deliveries.all, sx.deliveries.recent]));
  ok(J(sx.notes.map((n) => [n.how, n.at])) === J([["delivery", "2026-11-25T08:00:00.000Z"], ["delivery", "2026-11-14T09:00:00.000Z"], ["note", "2026-11-02T10:00:00.000Z"]]) && sx.notes[1].lot === "a2" && sx.notes[1].short === 2 && sx.notes[1].quality === 4
    && sy.notes.length === 1 && !J(sx.notes).includes("said hello") && !("party" in sx.notes[0]) && !("outcome" in sx.notes[0]),
    "R9: notes are this code's contacts of how note or delivery, newest first, with the Desk's own messages left out and only the note's own fields kept: " + J(sx.notes.map((n) => [n.how, n.at])));
  ok(J(sx.loans) === J([{ rid: "l001", party: "SX1-AAA", date: "2026-10-01", product: "salt", form: "salt", value: 5, repaid: 2, remaining: 3, direction: "in", settled: false, settledOn: null },
    { rid: null, party: "SX1-AAA", date: "2026-09-08", product: "salt", form: "salt", value: 5.5, repaid: 0, remaining: 0, direction: "in", settled: true, settledOn: "2026-09-11" }]) && sy.loans.length === 0 && !J(sx.loans).includes("invented loan note"),
    "R9: loans are this code's loans as the catalogue reads them (value, repaid, remaining, and no prose), and a settled loan has nothing left, whether or not it carries its repayments: " + J(sx.loans));

  /* R10: Compare */
  const cmpSalt = L.compare.salt;
  ok(J(cmpSalt) === J([{ code: "SX1-AAA", rateNow: 53.3333, rateMedian: 52.6667, lots: 4, units: 46, lead: 1, leadOf: 4, onTime: 1, timed: 2, last: "2026-11-25" },
    { code: "SY2-BBB", rateNow: 108, rateMedian: 108, lots: 2, units: 24.5, lead: 1, leadOf: 1, onTime: 0, timed: 0, last: "2026-11-26" }])
    && J(Object.keys(L.compare)) === J(["salt", "candy"]) && L.compare.candy.length === 1 && L.compare.candy[0].code === "CM6-FFF" && L.compare.candy[0].rateNow === 30,
    "R10: each book's vendors who sold it, the units bought first: salt from SX1-AAA and SY2-BBB (a resale lot under its owner), no oil row while no oil lot has landed or is booked past pending: " + J(L.compare));

  /* R11: the Desk route */
  const KEY = "k".repeat(40), env = { COUNTER_MAKER_KEY: KEY }, noop = async () => ({ meta: { changes: 0 } });
  const mirror = (seeded = true) => ({ prepare(q) {
    const all = async (b) => /FROM entry/.test(q) ? { results: ({ sales: SALES, purchases: PURCHASES, contacts: CONTACTS, loans: LOANS }[b] || []).map((x) => ({ doc: J(x) })) }
      : /FROM state/.test(q) ? { results: Object.entries(STATE).filter(([k]) => k !== "loans").map(([k, v]) => ({ key: k, doc: J(v) })) }
        : /FROM draft/.test(q) ? { results: DRAFTS.map(({ _draft, ...r }) => ({ id: _draft, row: J(r) })) } : { results: [] };
    const first = async () => (/FROM snapshot/.test(q) ? (seeded ? { v: "v1999", stamped: null } : null) : null);
    return { bind: (...a) => ({ all: () => all(a[0]), first, run: noop }), all: () => all(null), first, run: noop };
  } });
  const now = Date.now, withKey = { headers: { "X-Counter-Maker-Key": KEY } };
  const desk = async (path, init = {}, e = env) => {
    try { return await deskW.fetch(new Request("https://desk.test" + path, init), e, { waitUntil() {} }); } catch (error) { return new Response("{}", { status: 599 }); }
  };
  /* 17:00 UTC is already the next day in Kuala Lumpur */
  Date.now = () => Date.parse("2026-12-01T17:00:00Z");
  let seen;
  try {
    const answer = async (path, init, e) => { const r = await desk(path, init, e); return { status: r.status, body: await r.json().catch(() => null) }; };
    const live = { ...env, SALT_LEDGER: mirror() };
    seen = {
      keyless: [(await desk("/_internal/maker/vendors", {}, live)).status, (await desk("/_internal/maker/vendor-of/SX1-AAA", {}, live)).status],
      post: [(await desk("/_internal/maker/vendors", { method: "POST", ...withKey }, live)).status, (await desk("/_internal/maker/vendor-of/SX1-AAA", { method: "POST", ...withKey }, live)).status],
      list: await answer("/_internal/maker/vendors", withKey, live), one: await answer("/_internal/maker/vendor-of/SX1-AAA", withKey, live),
      bucket: await answer("/_internal/maker/vendor-of/CM6-FFF-R", withKey, live), off: await answer("/_internal/maker/vendor-of/ZZ9-NONE", withKey, live),
      username: (await desk("/_internal/maker/vendor-of/sx1-aaa", withKey, live)).status, deeper: (await desk("/_internal/maker/vendor-of/SX1-AAA/more", withKey, live)).status,
      unseeded: (await desk("/_internal/maker/vendors", withKey, { ...env, SALT_LEDGER: mirror(false) })).status, noMirror: (await desk("/_internal/maker/vendors", withKey, env)).status
    };
  } finally { Date.now = now; }
  ok(J(seen.keyless) === "[404,404]" && J(seen.post) === "[405,405]" && seen.username === 404 && seen.deeper === 404 && seen.noMirror === 503 && seen.unseeded === 503,
    "R11: both Desk routes answer only behind the bridge key (404 without it) and only to a GET (405), a lower-case username or a longer path is no route (404), and with no mirror or a mirror being seeded they say so (503): " + J([seen.keyless, seen.post, seen.username, seen.deeper, seen.noMirror, seen.unseeded]));
  ok(seen.list.status === 200 && seen.list.body.ok === true && seen.list.body.reading.version === "v1999" && seen.list.body.reading.today === "2026-12-02" && seen.one.body.reading.today === "2026-12-02"
    && seen.list.body.reading.vendors.length === 7 && seen.list.body.reading.lots.some((l) => l.draft === D1 && l.waiting === true)
    && seen.one.status === 200 && seen.one.body.reading.code === "SX1-AAA" && seen.one.body.reading.notes.length === 3 && seen.one.body.reading.lots.some((l) => l.draft === D1 && l.waiting === true) && seen.one.body.reading.stands.toPay.rm === 320
    && seen.bucket.status === 400 && seen.bucket.body.ok === false && seen.off.status === 400 && seen.off.body.error === "Choose a party on the roster.",
    "R11: through the mirror the list and a page answer with the Book's version, today as the Kuala Lumpur day, the lots drafted and not approved as waiting and the contact log read from entry; a bucket and a code off the roster are refused (400): "
    + J([seen.list.status, seen.list.body && seen.list.body.reading && seen.list.body.reading.version, seen.one.status, seen.bucket.status, seen.off.status]));

  /* R12: the Counter's relay */
  const hops = [], relayEnv = { COUNTER_MAKER_KEY: KEY, DESK_MAKER: { fetch: async (r) => { hops.push([r.method, new URL(r.url).pathname, r.headers.get("X-Counter-Maker-Key") === KEY]); return new Response(J({ ok: true, reading: { vendor: true } })); } } };
  const via = (path, method = "GET", who = OWNER, opts) => handleMaker(new Request("https://counter.test" + path, { method, ...(method === "POST" ? { body: "{}" } : {}) }), relayEnv, path, who, opts);
  const relay = {};
  for (const path of ["/all/maker/vendors", "/all/maker/vendor-of/SX1-AAA"]) {
    hops.length = 0;
    const g = await via(path), forwarded = hops.slice();
    hops.length = 0;
    const p = await via(path, "POST"), stranger = await via(path, "GET", { email: "other@example.test" }), anon = await via(path, "GET", null), test = await via(path, "GET", OWNER, { test: true });
    relay[path] = [g.status, forwarded, p.status, stranger.status, anon.status, test.status, hops.length];
  }
  hops.length = 0;
  const odd = [(await via("/all/maker/vendor-of/sx1-aaa")).status, (await via("/all/maker/vendor-of/SX1-AAA/more")).status, (await via("/all/maker/vendors/SX1-AAA")).status, hops.length];
  ok(J(relay["/all/maker/vendors"]) === J([200, [["GET", "/_internal/maker/vendors", true]], 405, 403, 403, 404, 0]) && J(relay["/all/maker/vendor-of/SX1-AAA"]) === J([200, [["GET", "/_internal/maker/vendor-of/SX1-AAA", true]], 405, 403, 403, 404, 0])
    && J(odd) === J([404, 404, 404, 0]),
    "R12: the relay sends a GET to the Desk's own path with the bridge key and nothing else: a POST is refused (405) before the Desk is asked, a stranger and no owner are refused (403), the test surface has no "
    + "such route (404), and a lower-case username or a longer path is no route: " + J([relay, odd]));

  /* R13: the real book */
  const fz = asBook(frozenRaw), fl = M.vendorList(fz, "2026-10-16"), owner = (p) => PE.ownerCode(p.supplier);
  const counts = fl.vendors.map((v) => { const r = M.vendorReading(fz, v.code, "2026-10-16"); return [v.code, r.orders.open + r.orders.done + r.orders.ended, fz.purchases.filter((p) => owner(p) === v.code).length]; });
  const sf = M.vendorReading(fz, "SF6-KLC", "2026-10-16");
  ok(J(fl.vendors.map((v) => v.code).sort()) === J(["SA5-BTR", "SF6-KLC", "SM4-KEP", "SP7-PUD"]) && counts.length === 4 && counts.every((c) => c[1] === c[2]) && sf.stands.writtenOff.rm === 750 && sf.stands.writtenOff.lots === 1 && sf.figure === null
    && sf.orders.ended === 1 && fl.totals.toPay === 0 && fl.totals.onOrder === 0,
    "R13: the frozen book has four vendors, each one's lots on its page being every purchase of its owner code, and SF6-KLC's receivable written off (MYR 750) is where it stands: " + J([counts, sf.stands.writtenOff]));
  const lv = asBook(liveRaw), ll = M.vendorList(lv, TODAY), liveCodes = ll.vendors.map((v) => v.code), liveOwners = [...new Set(lv.purchases.map(owner))];
  const resale = lv.purchases.find((p) => /-R$/.test(p.supplier) && liveOwners.includes(PE.ownerCode(p.supplier)));
  const onOwner = resale ? M.vendorReading(lv, PE.ownerCode(resale.supplier), TODAY).lots.concat(ll.lots).find((l) => l.rid === resale.rid) : null;
  ok(liveCodes.length >= 6 && liveOwners.every((c) => liveCodes.includes(c)) && !liveCodes.some((c) => /-R$/.test(c)) && !!resale && !!onOwner && onOwner.code === PE.ownerCode(resale.supplier) && onOwner.party === resale.supplier,
    "R13: the live book lists at least six vendors, every owner of a purchase among them and no resale account, and a resale account's lot sits on its owner as booked: " + J([liveCodes.length, liveOwners.length, !!onOwner]));
}
