/* test/associate-stand-down.mjs: AN ASSOCIATE STANDS DOWN ON THE DAY OF THEIR FIRST WRITTEN-OFF SALE (his answers when CN3-WM
 * and CR3-DAM were written off: they lose their standing in full, in code, and their rewards freeze at what they hold). Derived from the
 * book, never imported, so every later write-off of an associate stands them down the same way. Each check red under its own mutation
 * (test/associate-stand-down.mutations.json), on invented books, the frozen book and the desk:
 *   A1 the engine reads the day: the first written-off sale over their own code and their resale account, dated by the Correction that wrote
 *      it off, not by a later one
 *   A2 their reward earns nothing from that day, by the day a row is paid in full; what they earned before stands, and they are still read
 *      as an associate, so nothing is counted again on the customer rule; Accept promises them no unit and his reading says they stood down
 *   A2c a unit raised on an order of theirs before that day is still named by the reading, since the fold still hands it over
 *   A3 a referee's first-week order dated from that day counts for nobody
 *   A4 the Desk: off the bench and its credit cap and off the network card, still off the customer reward table unless they stood down holding reward, which
 *      is said there at the figure it froze at; a lifted ban stays on
 *   A5 Salt Admin: off the associates card and its picker, and no customer is brought in by them
 *   A6 the drafter: a resale dated from that day naming them, or booked to their resale account, is refused, one dated before is drafted, and a
 *      Correction cannot newly credit them on a row dated from it, while a row that already did stays correctable
 *   A6e a write-off dated on or before the day a reward was earned says which units it undoes; dated after, with none, or behind an earlier write-off, nothing
 *   A7 the fold files no first week for a customer they bring in, and the registration stands */
import { pathToFileURL } from "node:url";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { frozenBook } from "./frozen.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify;
const corr = (date, was) => Object.assign({ kind: "Correction", date, cash: 0, kg: 0 }, was ? { was } : {});
/* a sale written off by a Correction on `on`, as Salt Admin's Correction `defaulted` writes one */
const off = (rid, customer, date, on, more) => Object.assign({ rid, customer, product: "salt", date, qty: 1, total: 100, cost: 50, cash: 0,
  deliveredQty: 1, deliveredOn: date, handover: "delivered", defaulted: true, amend: [corr(on, { defaulted: null })] }, more || {});

export async function run({ ok }) {
  const E = (await import("../engine/position.mjs")).default;

  /* A1 */
  const rows = [
    { rid: "s901", customer: "AX9-OFF", product: "salt", date: "2026-11-01", qty: 1, total: 100, cash: 100, deliveredQty: 1, deliveredOn: "2026-11-01" },
    off("s902", "AX9-OFF", "2026-11-05", "2026-11-20", { amend: [corr("2026-11-20", { defaulted: null }), corr("2026-11-25", { note: null })] }),
    off("s903", "AX9-OFF-R", "2026-11-06", "2026-11-18", { rev: "R2" }),
    off("s904", "CX9-ELS", "2026-11-02", "2026-11-10")];
  const a1 = [E.standDown(rows, "AX9-OFF"), E.standDown(rows.slice(0, 2), "AX9-OFF"), E.standDown(rows, "AX9-ON"), E.standDown([], "AX9-OFF")];
  ok(J(a1) === J(["2026-11-18", "2026-11-20", null, null]),
    "A1 the stand-down is the first written-off sale over their own code and resale account, by the Correction that wrote it off and not a later one: " + J(a1));

  /* A2: a lot at 50 a unit makes the step 500; a 550 row at 50 cost is exactly one step */
  const lot = { rid: "p1", product: "salt", date: "2026-10-01", receivedOn: "2026-10-01", qty: 10, receivedQty: 10, total: 500, cash: 500, status: "paid" };
  const paid = (rid, customer, date, more) => Object.assign({ rid, customer, product: "salt", date, qty: 1, total: 550, cost: 50, cash: 550,
    deliveredQty: 1, deliveredOn: date }, more || {});
  const book = (sales, intros) => ({ sales, purchases: [lot],
    state: { REWARD: { stated: { salt: { margin: 500, associate: { margin: 470, r3Hurdle: 1.2, times: 10, since: "2026-10-20" } } } },
      REWARD_OPEN: { "AX9-OFF": { earned: 2, share: 0, upTo: "s100", on: "2026-10-20" } }, associates: ["AX9-OFF"], INTRODUCTIONS: intros || [],
      PEOPLE: { departed: [] }, PRODUCTS: { salt: {} }, PROD_OPENING: { salt: { qty: 0, costPerKg: null } } } });
  const down = off("s105", "AX9-OFF", "2026-11-12", "2026-11-18");
  const b2 = book([paid("s101", "AX9-OFF", "2026-11-02"), paid("s102", "AX9-OFF", "2026-11-21"), paid("s103", "AX9-OFF", "2026-11-10", { paidOn: "2026-11-22" }), down]);
  const w2 = E.rewardWalk(b2, "AX9-OFF"), acct = E.rewardAccount(b2, "AX9-OFF"), stood = E.rewardWalk(book([paid("s101", "AX9-OFF", "2026-11-02"), paid("s102", "AX9-OFF", "2026-11-21")]), "AX9-OFF");
  ok(w2.earned === 3 && w2.crossings.length === 1 && w2.crossings[0].rid === "s101" && stood.earned === 4 && acct.associate === true && acct.earned === 3,
    "A2 from the stand-down their reward earns nothing, a row paid in full from that day included; what they earned before stands, and they are still read as an associate: "
      + J({ earned: w2.earned, crossings: w2.crossings.map((c) => c.rid), unstood: stood.earned, account: [acct.associate, acct.earned] }));
  /* A2b (Fable's review): Accept promises them nothing, and his reading of their order says why instead of a meter */
  const ST = await import("../engine/stages.mjs");
  const crossOff = ST.rewardCrossOf(b2, "AX9-OFF", 10, 5500, 50), crossOn = ST.rewardCrossOf(book([paid("s101", "AX9-OFF", "2026-11-02")]), "AX9-OFF", 10, 5500, 50);
  const readOff = ST.rewardReading(b2, "AX9-OFF", { qty: 10, goods: 5500, unitCost: 50 });
  ok(crossOff.cross === false && crossOn.cross === true && readOff.associate === true && readOff.standDown === "2026-11-18" && /stood down on 2026-11-18/.test(readOff.error || "") && !readOff.order,
    "A2b Accept promises a stood-down associate no unit, where it would one who is not, and his reading says they stood down rather than drawing a meter: "
      + J([crossOff, crossOn.cross, readOff]));
  const unit = { rid: "s190", customer: "AX9-OFF", product: "salt", date: "2026-11-02", qty: 1, total: 0, cost: 50, given: 12, rebate: true, goodwill: true, rewardOf: "s101", deliveredQty: 0 };
  const withUnit = book([paid("s101", "AX9-OFF", "2026-11-02"), unit, paid("s103", "AX9-OFF", "2026-11-10"), down]);
  const u1 = ST.rewardReading(withUnit, "AX9-OFF", { rid: "s101" }), u2 = ST.rewardReading(withUnit, "AX9-OFF", { rid: "s103" });
  ok(u1.standDown === "2026-11-18" && J(u1.unit) === J({ rid: "s190", cost: 50, given: 12, net: 38, delivered: false }) && u2.standDown === "2026-11-18" && u2.unit === null,
    "A2c a stood-down associate's unit raised before the day is still named on its own order, and on no other: " + J([u1.unit, u2.unit]));

  /* A3 */
  const intro = { by: "AX9-OFF", customer: "CR9-REF", since: "2026-11-14", days: 7, note: "R3 by join link" };
  const b3 = book([down, paid("s111", "CR9-REF", "2026-11-15"), paid("s112", "CR9-REF", "2026-11-19")], [intro]);
  const a3 = [E.r3Of(b3, b3.sales[1]), E.r3Of(b3, b3.sales[2])];
  ok(J(a3) === J(["AX9-OFF", null]), "A3 a referee's first-week order counts for their introducer before the stand-down, and for nobody from it: " + J(a3));

  /* A4: the desk, on the frozen book, with a fixture associate written off and one who is not */
  const { openMaster } = await import("../tools/payload.mjs");
  const { w } = await openMaster();
  function probe() {
    const n0 = BASE_SALES.length, a0 = associates.length, prod0 = PROD;
    const row = (rid, customer, more) => Object.assign({ rid, customer, product: "salt", date: "2026-10-01", qty: 1, total: 100, cost: 50, cash: 100,
      deliveredQty: 1, deliveredOn: "2026-10-01", handover: "delivered" }, more || {});
    associates.push("AX9-OFF", "AX9-ON");
    BASE_SALES.push(row("zSD1", "AX9-OFF"), row("zSD2", "AX9-OFF-R", { rev: "R2" }), row("zSD3", "AX9-ON"), row("zSD4", "AX9-ON-R", { rev: "R2" }),
      row("zSD5", "AX9-OFF", { date: "2026-10-02", cash: 0, defaulted: true, amend: [{ kind: "Correction", date: "2026-10-05", cash: 0, kg: 0, was: { defaulted: null } }] }));
    try {
      queue = []; applyOverlay(); PROD = "salt"; recompute();
      const ids = associateIds();
      REWARD_OPEN["AX9-OFF"] = { earned: 2, share: 0, upTo: "s99999", on: "2026-10-20" }; recompute();
      const held = customerRewards().filter((r) => r.id === "AX9-OFF").map((r) => [r.earned, r.taken, r.free, r.stood]);
      const phone = PH.rewards().h, tab = tabConcentration();
      REWARD_OPEN["AX9-OFF"] = { earned: 0, share: 0, upTo: "s99999", on: "2026-10-20" }; recompute();
      const none = customerRewards().some((r) => r.id === "AX9-OFF");
      delete REWARD_OPEN["AX9-OFF"]; recompute();
      return { held, none, phone: /AX9-OFF[\s\S]{0,400}stood down/.test(phone), tab: /AX9-OFF[\s\S]{0,400}>stood down</.test(tab), ids, all: associateIds(true), net: networkStats().map((r) => r.id), cust: customerRewards().map((r) => r.id),
        capOff: capForParty("AX9-OFF", "salt"), capOn: capForParty("AX9-ON", "salt"), retail: creditCapFor("salt", "retail"), assoc: creditCapFor("salt", "associate") };
    } finally { BASE_SALES.length = n0; associates.length = a0; delete REWARD_OPEN["AX9-OFF"]; applyOverlay(); PROD = prod0; recompute(); }
  }
  const v = JSON.parse(w.eval("JSON.stringify((" + probe.toString() + ")())"));
  try { w.close(); } catch (e) { /* best effort */ }
  ok(!v.ids.includes("AX9-OFF") && v.ids.includes("AX9-ON") && v.ids.includes("CS6-PER") && v.all.includes("AX9-OFF")
    && !v.net.includes("AX9-OFF") && v.net.includes("AX9-ON") && v.retail !== v.assoc && v.capOff === v.retail && v.capOn === v.assoc,
    "A4 the Desk: a stood-down associate leaves the bench, its credit cap and the network card, while one who is not stays, and CS6-PER's lifted ban keeps them on: "
      + J({ ids: v.ids, net: v.net, caps: [v.capOff, v.capOn, v.retail, v.assoc] }));
  ok(!v.cust.includes("AX9-OFF") && !v.cust.includes("AX9-ON"),
    "A4 and the customer reward table still reads them as an associate, so their buying is never counted again on the customer rule: " + J(v.cust));

  ok(J(v.held) === J([[2, 0, 2, true]]) && v.none === false && v.phone && v.tab,
    "A4b one who stood down holding reward is on the customer reward table at the figure it froze at, said as stood down on the Desk and its phone page, and with nothing held is on none: " + J([v.held, v.none, v.phone, v.tab]));

  /* A5 */
  const MI = await import("../src/maker-inputs.js"), { pricingFromBook } = await import("../engine/book-inputs.mjs");
  const fb = frozenBook(), deskOf = (b) => ({ ...b, state: b, pricing: pricingFromBook(b, new Date("2026-10-20T04:00:00Z")), version: "v1" });
  const before = MI.makerInputCatalog(deskOf(fb), {}, [], [], "2026-10-20");
  const fb2 = frozenBook(); fb2.sales.push(off("s9801", "CN3-WM", "2026-10-13", "2026-10-14"));
  const after = MI.makerInputCatalog(deskOf(fb2), {}, [], [], "2026-10-20");
  const codes = (c) => ((c && c.associates) || []).map((a) => a.code);
  const mirror = (sales) => ({ state: { roster: ["AX9-OFF", "AX9-OFF-R", "AX9-ON", "AX9-ON-R"], associates: ["AX9-OFF", "AX9-ON"], INTRODUCTIONS: [],
    REWARD_OPEN: { "AX9-OFF": { earned: 0, share: 0, upTo: "s1", on: "2026-10-20" }, "AX9-ON": { earned: 0, share: 0, upTo: "s1", on: "2026-10-20" } },
    PRODUCTS: { salt: {} }, PEOPLE: {} }, sales, purchases: [], pricing: { byProduct: {} }, version: "v9999" });
  const env = { v: 1, salt: "AAAA", iv: "AAAA", ct: "AAAA" };
  const body = (introducer) => ({ at: "2031-01-09T01:00:00.000Z", code: "CN9-NEW", kind: "customer", parent: null, geo: null, tiers: null, vault: env, introducer });
  const m = mirror([off("s9802", "AX9-OFF", "2026-11-05", "2026-11-18")]);
  const byOff = MI.makerLedgerInput("add-id", body("AX9-OFF"), m), byOn = MI.makerLedgerInput("add-id", body("AX9-ON"), m);
  ok(codes(before).includes("CN3-WM") && !codes(after).includes("CN3-WM") && codes(after).includes("CS6-PER") && codes(after).length === codes(before).length - 1
    && !!(byOff && byOff.error) && !!(byOn && byOn.entry && byOn.entry.payload.introducer === "AX9-ON"),
    "A5 Salt Admin: a stood-down associate leaves the associates card and its picker, and brings no customer in, while one who is not still does: "
      + J({ before: codes(before), after: codes(after), byOff: byOff && byOff.error, byOn: byOn && (byOn.error || byOn.entry.payload.introducer) }));

  /* A6 */
  const { draftRow, checkCorrection } = await import("../src/drafter.js");
  const dbook = { version: "v302", pricing: { v: "v302", byProduct: { salt: { stockCost: 56, replCost: 56, floors: { "1": { floor: 79.5 } } } } },
    purchases: [{ date: "2026-07-28", qty: 100, total: 4700, receivedOn: "2026-07-28" }],
    sales: [{ rid: "s050", date: "2026-08-08", customer: "CC9-OKR", qty: 1, total: 90, cash: 90, deliveredQty: 1 },
      off("s051", "AX9-OFF", "2026-08-10", "2026-08-15")],
    state: { roster: ["CC9-OKR", "AX9-OFF", "AX9-OFF-R", "AX9-ON", "AX9-ON-R"], associates: ["AX9-OFF", "AX9-ON"], QUEUE_COMMITTED: "2026-08-01T00:00:00.000Z" } };
  const sell = (date, assoc) => ({ at: date + "T01:00:00.000Z", payload: { mode: "new", direction: "SELL", party: "CC9-OKR", qty: 1, total: 100, cash: 100, kg: 1, date, assoc, stream: "R2" } });
  const later = draftRow(sell("2026-08-16", "AX9-OFF"), dbook), earlier = draftRow(sell("2026-08-14", "AX9-OFF"), dbook), other = draftRow(sell("2026-08-16", "AX9-ON"), dbook);
  ok(/AX9-OFF stood down as an associate on 2026-08-15/.test(later.skip || "") && !earlier.skip && earlier.row && earlier.row.customer === "AX9-OFF-R"
    && !other.skip && other.row && other.row.customer === "AX9-ON-R",
    "A6 a resale dated from the stand-down naming them is refused, one dated before it is drafted to their account, and another associate's is not touched: "
      + J([later.skip, earlier.skip || (earlier.row && earlier.row.customer), other.skip || (other.row && other.row.customer)]));
  const target = (date, more) => Object.assign({ rid: "s052", date, customer: "CC9-OKR", product: "salt", qty: 1, total: 100, cash: 100, deliveredQty: 1 }, more || {});
  const fixLate = checkCorrection({ assoc: "AX9-OFF", stream: "R2" }, dbook, target("2026-08-20"), true);
  const fixEarly = checkCorrection({ assoc: "AX9-OFF", stream: "R2" }, dbook, target("2026-08-12"), true);
  const said = (r) => (r && r.errs || []).some((e) => /stood down as an associate on 2026-08-15/.test(e));
  ok(said(fixLate) && !said(fixEarly),
    "A6 and a Correction cannot credit a resale to them on a row dated from that day, while one dated before may: " + J([fixLate && fixLate.errs, fixEarly && fixEarly.errs]));
  /* A6c (Fable's review): nor by booking to their resale account, or by moving an old resale of theirs past the day; a row that already credited
     them on or after it stays theirs to correct */
  const toBucket = draftRow({ at: "2026-08-16T01:00:00.000Z", payload: { mode: "new", direction: "SELL", party: "AX9-OFF-R", qty: 1, total: 100, cash: 100, kg: 1, date: "2026-08-16" } }, dbook);
  const fixParty = checkCorrection({ party: "AX9-OFF-R" }, dbook, target("2026-08-20"), true);
  const oldR2 = target("2026-08-12", { customer: "AX9-OFF-R", rev: "R2" }), fixDate = checkCorrection({ date: "2026-08-20" }, dbook, oldR2, true);
  const sameDay = checkCorrection({ cash: 50 }, dbook, target("2026-08-15", { customer: "AX9-OFF-R", rev: "R2" }), true);
  ok(/AX9-OFF stood down as an associate on 2026-08-15/.test(toBucket.skip || "") && said(fixParty) && said(fixDate) && !said(sameDay),
    "A6c nor by booking a resale to their account or moving an old resale of theirs past the day, while a row that already credited them stays correctable: "
      + J([toBucket.skip, fixParty.errs, fixDate.errs, sameDay.errs]));
  /* A6d (Fable's re-check): another associate named beside it does not hide their account, and an R3 row of theirs cannot move into their account */
  const viaOther = draftRow({ at: "2026-08-16T01:00:00.000Z", payload: { mode: "new", direction: "SELL", party: "AX9-OFF-R", assoc: "AX9-ON", stream: "R3",
    qty: 1, total: 100, cash: 100, kg: 1, date: "2026-08-16" } }, dbook);
  const refRow = target("2026-08-16", { ref: "AX9-OFF", refKg: 1 });
  const r3to2 = checkCorrection({ stream: "R2" }, dbook, refRow, true), r3toAcct = checkCorrection({ party: "AX9-OFF-R" }, dbook, refRow, true);
  ok(/AX9-OFF stood down as an associate on 2026-08-15/.test(viaOther.skip || "") && said(r3to2) && said(r3toAcct),
    "A6d a standing associate named beside it does not hide a stood-down one's resale account, and an R3 row of theirs cannot be moved into their account: "
      + J([viaOther.skip, r3to2.errs, r3toAcct.errs]));

  /* A6e */
  const paidRow = (rid, customer, date) => ({ rid, customer, product: "salt", date, qty: 1, total: 100, cash: 100, deliveredQty: 1, deliveredOn: date });
  const owing = (rid, customer) => ({ rid, customer, product: "salt", date: "2026-08-01", qty: 1, total: 100, cash: 0, deliveredQty: 1, deliveredOn: "2026-08-01" });
  const rbook = (more) => Object.assign({}, dbook, { sales: [paidRow("s060", "AX9-ON", "2026-08-10"),
    { rid: "s061", customer: "AX9-ON", product: "salt", date: "2026-08-10", qty: 1, total: 0, rebate: true, rewardOf: "s060", deliveredQty: 0 }, owing("s062", "AX9-ON"), owing("s063", "CC9-OKR")].concat(more || []) });
  const write = (rid, date, b) => { const r = draftRow({ at: "2026-08-20T01:00:00.000Z", payload: { mode: "amend", rid, orderKey: rid, kind: "Correction", date, fields: { defaulted: true } } }, b || rbook());
    return r.skip ? "SKIP " + r.skip : (r.flags || []).filter((f) => /undoes the reward/.test(f)).join(" "); };
  const said6e = [write("s062", "2026-08-10"), write("s062", "2026-08-11"), write("s063", "2026-08-10"), write("s062", "2026-08-09", rbook([off("s064", "AX9-ON", "2026-08-02", "2026-08-05")]))];
  ok(said6e[0] === "Dated 2026-08-10, this write-off undoes the reward unit AX9-ON earned from that day (s061): date it the day you write it off to keep it." && said6e[1] === "" && said6e[2] === "" && said6e[3] === "",
    "A6e a write-off dated on the day a reward was earned names the unit it undoes, and one dated after it, of a party with none, or behind an earlier write-off says nothing: " + J(said6e));

  /* A7: the fold, on the frozen book */
  const ENG = await import("../engine/apply.mjs");
  const { nextRid } = await import("../tools/rid.mjs"), { sortBook } = await import("../tools/sort-ledger.mjs");
  const FOLD = await import(pathToFileURL(join(REPO, "tools", "fold.mjs")).href + "?standdown");
  const reward = { stated: { salt: { margin: 500, associate: { margin: 470, r3Hurdle: 1.2, times: 10, since: "2026-10-20" } } } };
  const ctx = (today) => Object.create(FOLD.planCtx, { nextRid: { value: nextRid }, sortBook: { value: sortBook }, reward: { value: reward }, today: { value: today } });
  const top = Math.max(...frozenBook().sales.map((s) => E.rewardRid(s.rid)));
  const mk = (stoodDown) => {
    const b = frozenBook();
    b.roster.push("AX1-ZED", "AX1-ZED-R"); b.associates.push("AX1-ZED");
    b.REWARD_OPEN["AX1-ZED"] = { earned: 0, share: 0, upTo: "s" + top, on: "2026-10-20" };
    b.STATED_STOCK = 500;
    if (stoodDown) b.sales.push(off("s9003", "AX1-ZED", "2031-01-01", "2031-01-02"));
    return b;
  };
  const add = (id, code, introducer) => ({ id, status: "approved", collection: "roster", row: { code, kind: "customer", parent: null, note: null, introducer },
    entry: { at: id, payload: { mode: "addid", code, kind: "customer", introducer } } });
  const go = (b, rows, today) => ENG.applyBatch(b, { ok: true, count: rows.length, approved: rows },
    { version: "v9999", rows: Object.fromEntries(rows.map((r) => [r.id, { note: "note " + r.id }])) }, ctx(today));
  const weekOf = (r) => r.ok ? (r.book.INTRODUCTIONS || []).filter((e) => e.customer === "CN1-ZED") : null;
  const f0 = go(mk(false), [add("2031-01-09T01:00:00.000Z", "CN1-ZED", "AX1-ZED")], "2031-01-09");
  const f1 = go(mk(true), [add("2031-01-09T01:00:00.000Z", "CN1-ZED", "AX1-ZED")], "2031-01-09");
  ok(f0.ok && weekOf(f0).length === 1 && f1.ok && f1.book.roster.includes("CN1-ZED") && weekOf(f1).length === 0,
    "A7 the fold files a first week for a customer an associate brings in, none once they have stood down, and the registration stands: "
      + J([f0.ok ? weekOf(f0) : f0.problems, f1.ok ? [f1.book.roster.includes("CN1-ZED"), weekOf(f1)] : f1.problems]));
}
