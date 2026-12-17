/* test/wave1-a-lead.mjs: WAVE 1 W1-A OF THE DESK'S DATA (his pick of 17 Dec 2026, "All of Wave 1"; the plan "Desk data, Wave 1: the build plan").
 * AN EXPECTED DAY ON EVERY LOT STILL TO ARRIVE, AND ON TIME FROM THE DATES. Most lots are logged on the day they land, so a vendor's plain median lead is
 * 0 days and says nothing; the measure engine's ordered-ahead lead counts only lots with a lead of a day or more. Log a purchase prefills the expected day
 * from it, on time reads the two days before a hand mark, and the Desk's reorder point reads the quote supplier's ordered-ahead lead. Each check is red under
 * its own mutation (test/wave1-a-lead.mutations.json):
 *   W0a  the measure engine is pure: called twice on frozen rows it gives the same answer and leaves them as they were
 *   W0b  it prices nothing: its text names no pricing engine, tier, Floor or quote rate, and tools/engine.mjs inlines it after the position engine
 *   L1   vendorLead counts a same-day lot in the plain lead and never in the ordered-ahead lead; a cancelled lot counts in neither (lotLead reads only goods landed on a live lot, so the poLive filter is a guard, not proved)
 *   L2   leadDefault falls back vendor in the book, the vendor, the book, then one day assumed, never under a day
 *   L3   the catalogue's leadDays reads a resale account's lot on its owner, and leadBooks carries every book
 *   L4   lotOnTime: the two days beat a contrary mark; a mark alone still speaks; neither is unknown
 *   L4b  vendorDeliveries times a dated lot once, by its days, whether or not it is marked
 *   L5   Log a purchase prefills Expected from the vendor's lead in the book chosen, follows a change of book or day ordered, never overwrites a typed day,
 *        and its hint says whose lead it is; a book with no lot ordered ahead anywhere, and a day already past, are left empty (no measured day, nothing
 *        sent to the Counter); an added book is prefilled on its own book, and an untouched prefilled day is what is sent
 *   L6   the Desk's reorder point reads the quote supplier's ordered-ahead lead
 *   L7   rule 1, by figures: the lead moves the reorder point and leaves the pricing and stock snapshots byte for byte
 * The codes are invented or the book's own (rule 2 allows codes); every figure is invented. */
import { readFileSync } from "node:fs";
import POSITION_ENGINE from "../engine/position.mjs";
import MEASURE_ENGINE from "../engine/measure.mjs";
import { leadDays } from "../src/maker-inputs.js";
import { openMaster } from "../tools/payload.mjs";
import { richOwnerPage, byAct, tile, enter, answerSheets } from "./maker-act.mjs";
import { pricingSnapshot, stockSnapshot } from "../tools/book.mjs";

const J = JSON.stringify;
const M = MEASURE_ENGINE, E = POSITION_ENGINE;
const lot = (rid, supplier, product, date, receivedOn, extra = {}) => ({ rid, supplier, product, date, receivedOn, qty: 10, receivedQty: 10, total: 100, cash: 100, status: "Paid", ...extra });
const deepFreeze = (o) => { Object.values(o).forEach((v) => { if (v && typeof v === "object") deepFreeze(v); }); return Object.freeze(o); };
const NOW = Date.parse("2026-12-05T04:00:00.000Z");
const frozen = (w) => { const Real = w.Date; w.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }; };
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");

export async function run({ ok, pageWork }) {
  const guarded = async (name, body) => { try { await body(); } catch (e) { ok(false, "block " + name + " stopped on an error: " + (e && e.stack)); } };

  const LOTS = [
    lot("p1", "SA1-KOV", "salt", "2026-11-01", "2026-11-01"), lot("p2", "SA1-KOV", "salt", "2026-11-03", "2026-11-03"),
    lot("p3", "SA1-KOV", "salt", "2026-11-05", "2026-11-08"), lot("p4", "SA1-KOV", "salt", "2026-11-10", "2026-11-12"),
    lot("p5", "SA1-KOV", "salt", "2026-11-12", "2026-11-22", { cancelled: true }),
    lot("p6", "SD5-NOR", "oil", "2026-11-01", "2026-11-06"), lot("p7", "SD5-NOR", "salt", "2026-11-02", "2026-11-02"),
    lot("p8", "SP2-LUM", "rice", "2026-11-01", "2026-11-01"),
  ];

  await guarded("W0", async () => {
    const rows = deepFreeze(JSON.parse(J(LOTS))), before = J(rows), opts = { key: (p) => p.supplier };
    const a = M.vendorLead(rows, opts), b = M.vendorLead(rows, opts), d1 = M.leadDefault(a, "SA1-KOV", "salt"), d2 = M.leadDefault(a, "SA1-KOV", "salt");
    ok(J(a) === J(b) && J(d1) === J(d2) && J(rows) === before, "W0a the measure engine is pure: the same answer twice on frozen rows, the rows unchanged: " + J([d1, d2]));
    const text = readFileSync(new URL("../engine/measure.mjs", import.meta.url), "utf8"), tools = readFileSync(new URL("../tools/engine.mjs", import.meta.url), "utf8");
    const priced = ["PRICING_ENGINE", "PRICE_TIERS", "pxCost", "floorTotal", "quoteAt", "TIER_RULE"].filter((w) => text.includes(w));
    ok(!priced.length && /\{ name: "measure", file: resolve\(REPO, "engine", "measure\.mjs"\), after: "position" \}/.test(tools),
      "W0b the measure engine prices nothing (names no pricing word) and is inlined after the position engine: " + J(priced));
  });

  await guarded("L", async () => {
    const R = M.vendorLead(LOTS, { key: (p) => p.supplier }), k = R.vendors["SA1-KOV"];
    ok(J(k.books.salt) === J({ lead: 1, n: 4, ahead: 2.5, nAhead: 2 }) && J(R.books.rice) === J({ lead: 0, n: 1, ahead: null, nAhead: 0 }),
      "L1 a same-day lot counts in the plain lead and never in the ordered-ahead lead, a cancelled lot in neither: " + J([k.books.salt, R.books.rice]));
    const got = [M.leadDefault(R, "SA1-KOV", "salt"), M.leadDefault(R, "SD5-NOR", "salt"), M.leadDefault(R, "SP2-LUM", "salt"), M.leadDefault(R, "SP2-LUM", "rice"),
      M.leadDefault({ vendors: {}, books: { salt: { ahead: 0.4, nAhead: 1 } } }, "X", "salt")];
    ok(J(got) === J([{ days: 3, from: "vendor-book", n: 2 }, { days: 5, from: "vendor", n: 1 }, { days: 3, from: "book", n: 2 }, { days: 1, from: "assumed", n: 0 }, { days: 1, from: "book", n: 1 }]),
      "L2 the default falls back vendor in the book, the vendor, the book, then one day assumed, never under a day: " + J(got));
    const book = { purchases: [lot("q1", "CM4-TO-R", "candy", "2026-11-01", "2026-11-05"), lot("q2", "SA1-KOV", "salt", "2026-11-01", "2026-11-03")] };
    const C = leadDays(book, [{ product: "salt" }, { product: "candy" }, { product: "flour" }]);
    ok(C.leadDays["CM4-TO"] && C.leadDays["CM4-TO"].candy.days === 4 && !C.leadDays["CM4-TO-R"] && J(Object.keys(C.leadBooks)) === J(["salt", "candy", "flour"])
      && J(C.leadBooks.flour) === J({ days: 1, from: "assumed" }) && C.leadBooks.salt.days === 2,
      "L3 the catalogue reads a resale account's lot on its owner and carries every book's own lead: " + J(C));
    const p = lot("r1", "SA1-KOV", "salt", "2026-12-01", "2026-12-04", { expectedOn: "2026-12-03" }), q = lot("r2", "SA1-KOV", "salt", "2026-12-01", "2026-12-04");
    const marks = [{ how: "delivery", lot: "r1", onTime: true, at: "2026-12-04T01:00:00Z" }, { how: "delivery", lot: "r2", onTime: false, at: "2026-12-04T01:00:00Z" }];
    const r = [E.lotOnTime(p, marks), E.lotOnTime(q, marks), E.lotOnTime(q, []), E.lotOnTime({ ...p, receivedOn: "2026-12-03" }, [])];
    ok(J(r) === J([false, false, null, true]), "L4 the two days beat a contrary mark, a mark alone still speaks, neither is unknown: " + J(r));
    const dv = E.vendorDeliveries([p], "2026-12-10", { marks })[0].all;
    ok(dv.timed === 1 && dv.onTime === 0, "L4b a dated lot with a contrary mark is timed once, late by its days: " + J([dv.timed, dv.onTime]));
  });

  await guarded("L5", async () => {
    const catalogue = (j) => { j.catalog.parties.push("SP2-LUM", "SD5-NOR"); j.catalog.leadDays = { "SP2-LUM": { salt: { days: 3, from: "vendor-book", n: 2 }, oil: { days: 6, from: "vendor", n: 1 } } };
      j.catalog.leadBooks = { salt: { days: 2, from: "book" }, oil: { days: 1, from: "assumed" } }; return j; };
    const ROUTE = "/all/maker/inputs/purchase";
    const p = await richOwnerPage({ pageWork, before: frozen, inputsAnswer: catalogue, extra: (route) => (route === "/all/maker/trade-reading" ? { ok: true, reading: { cogs: {}, purchase: { perUnit: 1 } } } : undefined) });
    try {
      p.asked = []; answerSheets(p.w, p.asked, () => true);
      await p.work.quiet(); await p.work.quiet();
      const fire = (c) => { c.dispatchEvent(new p.w.Event("input", { bubbles: true })); c.dispatchEvent(new p.w.Event("change", { bubbles: true })); };
      const put = (root, act, v) => { const c = byAct(root, act); c.value = v; fire(c); return c; };
      const openFor = async (code) => { enter(p.d, "vendors", "vendors"); await p.work.quiet(); await p.work.quiet();
        byAct(p.d.getElementById("vlist"), "vend.log", code).click(); await p.work.quiet(); await p.work.quiet(); return p.d.getElementById("vSheet"); };
      let sh = await openFor("SP2-LUM");
      const due = () => byAct(sh, "record.trade.expected"), hint = () => t(due().closest(".amb-field").querySelector(".amb-field__hint"));
      const seen = [[due().value, hint()]];
      tile(sh, "Book", "oil"); await p.work.quiet(); seen.push([due().value, hint()]);
      put(sh, "record.trade.date", "2026-12-10"); seen.push([due().value]);
      put(sh, "record.trade.expected", "2026-12-30"); tile(sh, "Book", "salt"); put(sh, "record.trade.date", "2026-12-11"); seen.push([due().value]);
      ok(J(seen) === J([["2026-12-08", "Usual for SP2-LUM: 3 d. Sets salt’s restock date on the Counter."], ["2026-12-11", "Usual for SP2-LUM: 6 d. Sets oil’s restock date on the Counter."], ["2026-12-16"], ["2026-12-30"]]),
        "L5 Expected is prefilled from the vendor's lead in the book chosen, follows the book and the day ordered, and a typed day stays: " + J(seen));
      sh = await openFor("SD5-NOR");
      const other = [due().value, hint()];
      tile(sh, "Book", "oil"); await p.work.quiet(); other.push(due().value, hint());
      put(sh, "record.trade.date", "2026-11-20"); tile(sh, "Book", "salt"); await p.work.quiet(); other.push(due().value);
      ok(J(other) === J(["2026-12-07", "Usual for salt: 2 d. Sets salt’s restock date on the Counter.", "", "No lot ordered ahead yet. Sets oil’s restock date on the Counter.", ""]),
        "L5b a vendor with no lots of its own takes the book's lead and says so; a book with no lot ordered ahead anywhere, and a day already past (ordered 20 Nov, today 5 Dec), are left empty: " + J(other));
      sh = await openFor("SP2-LUM");
      put(sh, "record.trade.units", "5"); put(sh, "record.trade.total", "100");
      byAct(sh, "record.trade.add-book").click(); await p.work.quiet();
      const row = [...sh.querySelectorAll(".maker-extra-trade")].at(-1);
      tile(row, "Book", "oil"); await p.work.quiet(); put(row, "record.trade.extra-units", "4"); put(row, "record.trade.extra-total", "40");
      const xdue = byAct(row, "record.trade.extra-expected").value;
      const n0 = p.posts.filter((x) => x.route === ROUTE).length; byAct(sh, "record.trade.send").click(); await p.work.quiet(); await p.work.quiet();
      const posted = p.posts.filter((x) => x.route === ROUTE), body = posted.length > n0 ? posted.at(-1).body : null;
      ok(xdue === "2026-12-11" && !!body && body.expectedOn === "2026-12-08" && body.extras && body.extras[0] && body.extras[0].expectedOn === "2026-12-11",
        "L5c an added book is prefilled on its own book (oil, 6 d), and the untouched prefilled days are what is sent: " + J([xdue, body && body.expectedOn, body && body.extras]));
    } finally { p.w.close(); }
  });

  await guarded("L6", async () => {
    const { w } = await openMaster(process.env.SALT_MASTER || undefined, {});
    try {
      const rd = (e) => { try { return JSON.parse(String(w.eval("JSON.stringify(" + e + ")"))); } catch (x) { return { threw: String((x && x.message) || x) }; } };
      /* the wiring, on whatever book the suite's master holds: a lot from a book's quote supplier ordered seven days ahead is put in, the plans dropped, and
         the reorder point's lead read; then the lot is taken out again. The plain median of the book would stay at a day or so, so 7 is the new lead's */
      const r = rd(`(function(){var out={},keep=PROD;
        var p=liveBooks().filter(function(b){return !!(quoteFor(b)||{}).supplier;})[0];if(!p)return {none:true};
        var Q=quoteFor(p),was=Q.supplier,q='SZ9-WAV',before=restockFor(p).lead;Q.supplier=q;
        var add=[1,2,3].map(function(i){return {rid:'pW1A'+i,supplier:q,product:p,date:'2026-11-0'+i,receivedOn:'2026-11-'+(7+i<10?'0':'')+(7+i),qty:0.01,receivedQty:0.01,total:0.01,cash:0.01,status:'Paid'};});
        try{add.forEach(function(x){purchases.push(x);});RENDER_MEMO=null;restockFor._c=null;out.after=restockFor(p).lead;}
        finally{Q.supplier=was;add.forEach(function(x){var i=purchases.indexOf(x);if(i>=0)purchases.splice(i,1);});RENDER_MEMO=null;restockFor._c=null;PROD=keep;recompute();}
        out.book=p;out.before=before;out.back=restockFor(p).lead;return out;})()`);
      ok(!r.threw && !r.none && r.after === 7 && r.back === r.before,
        "L6 the reorder point reads the quote supplier's ordered-ahead lead: three lots a quote supplier delivered seven days after ordering set the lead to 7 d, and taken out it is as before: " + J(r));
      /* L7: rule 1 by figures. The lead forced to 14 d moves the reorder point on some book and no figure of the pricing or stock snapshot */
      const price0 = J(pricingSnapshot(w)), stock0 = J(stockSnapshot(w)), units0 = rd("liveBooks().map(function(p){var r=restockFor(p);return r&&r.reorder?r.reorder.units:null;})");
      w.eval("window.__aheadLead=aheadLead;aheadLead=function(){return 14;};RENDER_MEMO=null;restockFor._c=null;recompute();");
      let price1 = null, stock1 = null, units1 = null;
      try { price1 = J(pricingSnapshot(w)); stock1 = J(stockSnapshot(w)); units1 = rd("liveBooks().map(function(p){var r=restockFor(p);return r&&r.reorder?r.reorder.units:null;})"); }
      finally { w.eval("aheadLead=window.__aheadLead;RENDER_MEMO=null;restockFor._c=null;recompute();"); }
      ok(price0 === price1 && stock0 === stock1 && J(units0) !== J(units1),
        "L7 the lead moves the reorder point and no price: the pricing and stock snapshots are byte for byte with the lead at 14 d: " + J({ units0, units1, priceSame: price0 === price1, stockSame: stock0 === stock1 }));
    } finally { w.close(); }
  });
}
