/* test/vendor-stats.mjs: A VENDOR'S FIGURES, ONE COPY FOR THE DESK AND SALT ADMIN (docs/plan-vendors.html, Part 1, 01 Dec 2026).
 * Each check red under its own mutation (test/vendor-stats.mutations.json):
 *   V1  vendorStats gives the Desk's Sourcing rows exactly as supplierStats worked them out at v1580 (written out below), every key
 *       of every row, on every book of the frozen book and of the live book
 *   V2  the Desk's own supplierStats, in the master in jsdom, is that same table on every book, and the page's pricing is still the
 *       engine's from the book alone
 *   V3  a lot's own rate is its quote and freight over its units landed, never the blended cost: p057 reads MYR 94 with COST_MIN
 *       present while candy's cost reads MYR 47.20; a pending lot has no rate
 *   V4  the shares are per book: units of oil are never weighed against units of salt; `key` folds a resale account onto its owner
 *   V5  a pending lot is not a lot: counted as agreed, never in the lots, the units, the rates or the days
 *   V6  an undated lot is not taken as the newest, for the newest landed rate and the Desk's last rate both
 *   V7  a vendor's deliveries: lead time (a lot landing before its order is unknown), on time by the newest mark else the dates,
 *       units short by the newest mark and never over the lot, quality, cancelled and never delivered, the window by the day ordered
 * Invented codes for every party; the candy lots are the book's own, by rid. */
import { readFileSync } from "node:fs";
import { FROZEN_BOOK, FROZEN_MASTER, LIVE_BOOK } from "./frozen.mjs";
import { openMaster } from "../tools/payload.mjs";
import { pricingSnapshot } from "../tools/book.mjs";

const J = (x) => JSON.stringify(x);
const NOW = Date.parse("2026-10-16T04:00:00Z");
const dayOf = (ms) => new Date(new Date(ms + 8 * 36e5).toISOString().slice(0, 10));

/* the Desk's supplierStats as it stood at v1580 (a543ae14), word for word, with the book's lots and the day passed in */
const OLD = `function(_B,TODAY,poRecvUnits,poLive,dAge){
  const m={};
  _B.forEach(p=>{const id=p.supplier;
    if(!m[id])m[id]={id,lots:0,kg:0,rm:0,recvUnits:0,defaults:0,defaultRM:0,pending:0,pendingUnits:0,first:p.date,last:p.date,rates:[]};
    const o=m[id];
    if(p.pending){if(!p.cancelled){o.pending++;o.pendingUnits+=p.qty;}return;}
    o.lots++;o.kg+=p.qty;o.rm+=p.total;o.recvUnits+=poRecvUnits(p);
    o.rates.push({r:+(p.total/p.qty).toFixed(2),d:p.date,kg:p.qty});
    if(p.defaulted){o.defaults++;o.defaultRM+=p.total;}
    if(p.date<o.first)o.first=p.date;if(p.date>o.last)o.last=p.date;});
  const tot=Object.values(m).reduce((a,o)=>a+o.kg,0)||1;
  const RECENT=30, from=new Date(TODAY.getTime()-RECENT*86400000);
  const recentUnits=p=>(!poLive(p)||new Date(p.receivedOn||p.date)<from)?0:p.qty;
  const rtot=_B.reduce((a,p)=>a+recentUnits(p),0)||1;
  Object.values(m).forEach(o=>{o.recentUnits=+_B.filter(p=>p.supplier===o.id).reduce((a,p)=>a+recentUnits(p),0).toFixed(2);});
  return Object.values(m).map(o=>{
    return Object.assign(o,{
      share:+(o.kg/tot*100).toFixed(1),
      recentShare:+(o.recentUnits/rtot*100).toFixed(1),
      recentDays:RECENT,
      quiet:dAge(o.last),
      wavg:o.kg>0?+(o.rm/o.kg).toFixed(2):null,
      best:o.rates.length?Math.min.apply(null,o.rates.map(r=>r.r)):null,
      worst:o.rates.length?Math.max.apply(null,o.rates.map(r=>r.r)):null,
      fill:o.kg>0?+(o.recvUnits/o.kg*100).toFixed(0):null,
      lastRate:o.rates.length?o.rates.slice().sort((a,b)=>{const x=a.d||'',y=b.d||'';return x<y?1:x>y?-1:0;})[0].r:null});
  }).sort((a,b)=>b.kg-a.kg);
}`;
const KEYS = ["id", "lots", "kg", "rm", "recvUnits", "defaults", "defaultRM", "pending", "pendingUnits", "first", "last", "rates", "recentUnits",
  "share", "recentShare", "recentDays", "quiet", "wavg", "best", "worst", "fill", "lastRate"];
/* the rows that differ on any old key, by book and row */
const differ = (old, now, tag) => {
  const out = [];
  if (old.length !== now.length) out.push(tag + ": " + old.length + " rows against " + now.length);
  old.forEach((o, i) => KEYS.forEach((k) => { if (J(o[k]) !== J(now[i] && now[i][k])) out.push(tag + "#" + i + "." + k + ": " + J(o[k]) + " against " + J(now[i] && now[i][k])); }));
  return out;
};

/* candy's lots, as the book holds them on 25 Nov 2026 (as test/floor-small-lot.mjs writes them) */
const P027 = { rid: "p027", product: "candy", supplier: "SM4-KEP", date: "2026-09-21", receivedOn: "2026-09-21", qty: 30, receivedQty: 30, total: 1140, cash: 1140, status: "paid", handover: "delivered", paidOn: "2026-09-21" };
const P031 = { rid: "p031", product: "candy", supplier: "SM4-KEP", date: "2026-09-24", receivedOn: "2026-09-24", qty: 15, receivedQty: 15, total: 630, cash: 630, status: "paid", paidOn: "2026-09-24" };
const P057 = { rid: "p057", product: "candy", supplier: "SM4-KEP", date: "2026-11-22", receivedOn: "2026-11-17", qty: 1, receivedQty: 1, total: 69, freight: 25, cash: 94, status: "paid", handover: "collected", paidOn: "2026-11-17" };
const P062 = { rid: "p062", product: "candy", supplier: "CM4-TO-R", date: "2026-11-22", qty: 30, total: 900, cash: 0, status: "unpaid", pending: true };

export async function run({ ok }) {
  const PE = (await import("../engine/position.mjs")).default;
  const RULES = (await import("../engine/rules.mjs")).default;
  const { pricingFromBook, pricingDiffer } = await import("../engine/book-inputs.mjs");
  const old = new Function("return " + OLD)();
  const oldOf = (lots, today) => old(lots, today, PE.poRecvUnits, PE.poLive, (d) => PE.dayAge(today, d));
  const frozen = JSON.parse(readFileSync(FROZEN_BOOK, "utf8"));
  const live = JSON.parse(readFileSync(LIVE_BOOK, "utf8"));
  const bookOf = (B, p) => (B.purchases || []).filter((r) => ((r && r.product) || "salt") === p);
  const books = (B) => [...new Set((B.purchases || []).map((r) => (r && r.product) || "salt"))];

  /* V1: the Desk's rows, byte for byte, from the module */
  const v1 = [], seen = [];
  for (const [name, B, ms] of [["frozen", frozen, NOW], ["live", live, Date.now()]]) {
    const today = dayOf(ms);
    for (const p of books(B)) { seen.push(name + ":" + p); v1.push(...differ(oldOf(bookOf(B, p), today), PE.vendorStats(bookOf(B, p), today), name + ":" + p)); }
  }
  ok(seen.length >= 8 && v1.length === 0, "V1: vendorStats gives supplierStats' rows on every key, on every book of the frozen and live books (" + seen.join(", ") + "): " + (v1.slice(0, 4).join("; ") || "equal"));

  /* V2: the Desk's own Sourcing in the master, and its pricing still the engine's */
  const { w } = await openMaster(process.env.SALT_MASTER || FROZEN_MASTER, { before: (win) => { win.Date.now = () => NOW; } });
  const page = JSON.parse(String(w.eval("(function(){var k=PROD,old=(" + OLD + "),o={};(PROD_ORDER||Object.keys(PRODUCTS)).forEach(function(p){PROD=p;recompute();"
    + "o[p]={now:supplierStats(),old:old(pPurch(p),TODAY,poRecvUnits,poLive,dAge),lots:pPurch(p).length};});PROD=k;recompute();return JSON.stringify(o);})()")));
  const v2 = [], v2m = [];
  Object.keys(page).forEach((p) => {
    v2.push(...differ(page[p].old, page[p].now, "page:" + p));
    v2m.push(...differ(PE.vendorStats(bookOf(frozen, p), dayOf(NOW)), page[p].now, "module:" + p));
  });
  const withLots = Object.keys(page).filter((p) => page[p].lots > 0);
  ok(withLots.length >= 4 && v2.length === 0 && v2m.length === 0,
    "V2: the Desk's supplierStats in the master is the old table and the module's, on every book (" + withLots.join(", ") + "): " + (v2.concat(v2m).slice(0, 4).join("; ") || "equal"));
  const parity = pricingDiffer(pricingFromBook(frozen, NOW).byProduct, pricingSnapshot(w).byProduct);
  ok(parity.length === 0, "V2: and the page's pricing is the engine's from the frozen book alone: " + (parity.slice(0, 4).join("; ") || "equal"));
  w.close();

  /* V3: a lot's own rate, with COST_MIN present */
  const CANDY = [P027, P031, P057, P062];
  const cs = PE.vendorStats(CANDY, "2026-11-25"), kep = cs.find((r) => r.id === "SM4-KEP"), to = cs.find((r) => r.id === "CM4-TO-R");
  ok(RULES.COST_MIN && RULES.COST_MIN.candy === 10 && PE.latestCogs(CANDY).rate === 47.2 && PE.lotRate(P057) === 94 && PE.lotRate(P031) === 42 && PE.lotRate(P062) === null
    && PE.lotRate(Object.assign({}, P031, { receivedQty: 5, freight: 15 })) === 129
    && kep && kep.rateNow === 94 && kep.rateLow === 38 && kep.rateHigh === 94 && J(kep.landed.map((x) => [x.rid, x.rate])) === J([["p057", 94], ["p031", 42], ["p027", 38]])
    && to && to.rateNow === null && to.landed.length === 0,
    "V3: with COST_MIN present a lot reads its own rate: p057 MYR 94, the vendor's newest, while candy's cost reads MYR 47.20; a lot part landed over its units received; the pending p062 has none: "
    + J({ cogs: PE.latestCogs(CANDY).rate, kep: kep && [kep.rateNow, kep.rateLow, kep.rateHigh, kep.landed.map((x) => x.rid + "@" + x.rate)], to: to && [to.rateNow, to.landed.length] }));

  /* V4: the shares are per book; `key` folds a resale account onto its owner */
  const lot = (rid, product, supplier, date, qty, total, extra = {}) => Object.assign({ rid, product, supplier, date, receivedOn: date, qty, receivedQty: qty, total, cash: total, status: "paid" }, extra);
  const mixed = [lot("x1", "salt", "VA9-AA", "2026-11-01", 10, 500), lot("x2", "salt", "VB9-BB", "2026-11-02", 30, 1500), lot("x3", "oil", "VA9-AA", "2026-11-03", 50, 350)];
  const ms = PE.vendorStats(mixed, "2026-11-20"), sh = (id, b) => { const r = ms.find((x) => x.id === id && x.book === b); return r && [r.share, r.recentShare]; };
  ok(J(sh("VA9-AA", "salt")) === J([25, 25]) && J(sh("VB9-BB", "salt")) === J([75, 75]) && J(sh("VA9-AA", "oil")) === J([100, 100]) && ms.length === 3,
    "V4: each book's rows share out that book's units alone (salt 25 and 75, oil 100): " + J(ms.map((r) => [r.id, r.book, r.share, r.recentShare])));
  const folded = PE.vendorStats([lot("y1", "rice", "CX9-ZZ", "2026-11-01", 100, 300), lot("y2", "rice", "CX9-ZZ-R", "2026-11-05", 100, 310)], "2026-11-20", { key: (p) => PE.ownerCode(p.supplier) });
  ok(folded.length === 1 && folded[0].id === "CX9-ZZ" && folded[0].lots === 2 && folded[0].rateNow === 3.1,
    "V4: keyed by owner code, a resale account's lots sit on its owner's row: " + J(folded.map((r) => [r.id, r.lots, r.rateNow])));

  /* V5: a pending lot is not a lot */
  const pend = PE.vendorStats([lot("z1", "salt", "VC9-CC", "2026-11-01", 10, 520), Object.assign(lot("z2", "salt", "VC9-CC", "2026-11-20", 20, 1000, { cash: 0, status: "unpaid", pending: true }), { receivedQty: undefined, receivedOn: undefined })], "2026-11-25")[0];
  ok(pend && pend.lots === 1 && pend.kg === 10 && pend.pending === 1 && pend.pendingUnits === 20 && pend.last === "2026-11-01" && pend.rates.length === 1 && pend.landed.length === 1 && pend.wavg === 52,
    "V5: a pending lot counts as agreed, never as a lot, its units, its rate or its day: " + J(pend && [pend.lots, pend.kg, pend.pending, pend.pendingUnits, pend.last, pend.rates.length, pend.landed.length, pend.wavg]));

  /* V6: an undated lot is not the newest */
  const und = PE.vendorStats([lot("u1", "salt", "VD9-DD", "2026-11-01", 10, 500), Object.assign(lot("u2", "salt", "VD9-DD", null, 10, 600), { receivedOn: undefined })], "2026-11-25")[0];
  ok(und && und.rateNow === 50 && und.lastRate === 50 && J(und.landed.map((x) => x.rid)) === J(["u1", "u2"]),
    "V6: an undated lot is never taken as the newest, for the newest landed rate and the Desk's last rate: " + J(und && [und.rateNow, und.lastRate, und.landed.map((x) => x.rid)]));

  /* V7: a vendor's deliveries */
  const L1 = lot("d1", "salt", "VE9-EE", "2026-10-01", 10, 500, { receivedOn: "2026-10-04", expectedOn: "2026-10-03" });
  const L2 = lot("d2", "oil", "VE9-EE", "2026-11-10", 20, 140, { expectedOn: "2026-11-12" });
  const L3 = lot("d3", "salt", "VE9-EE", "2026-11-15", 5, 250, { receivedOn: "2026-11-13" });
  const L4 = lot("d4", "salt", "VE9-EE", "2026-11-20", 7, 350, { cancelled: true, receivedQty: 0, cash: 0 });
  const L5 = lot("d5", "salt", "VE9-EE", "2026-08-01", 12, 600, { defaulted: true, receivedQty: 0 });
  const L6 = Object.assign(lot("d6", "gas", "VE9-EE", "2026-11-25", 30, 1500, { pending: true, cash: 0, status: "unpaid" }), { receivedQty: undefined, receivedOn: undefined });
  const L7 = lot("d7", "salt", "VE9-EE", "2026-11-01", 4, 200, { receivedOn: "2026-11-05", expectedOn: "2026-11-05" });
  const marks = [
    { date: "2026-11-10", party: "VE9-EE", how: "delivery", lot: "d2", onTime: true, quality: 4, short: 2, note: "", at: "2026-11-10T08:00:00Z" },
    { date: "2026-11-13", party: "VE9-EE", how: "delivery", lot: "d3", quality: 2, short: 1, note: "", at: "2026-11-13T09:00:00Z" },
    { date: "2026-11-14", party: "VE9-EE", how: "delivery", lot: "d3", onTime: false, quality: 5, short: 9, note: "", at: "2026-11-14T09:00:00Z" },
    { date: "2026-11-13", party: "VE9-EE", how: "note", lot: "d1", quality: 1, short: 8, note: "", at: "2026-11-13T10:00:00Z" }
  ];
  const dv = PE.vendorDeliveries([L1, L2, L3, L4, L5, L6, L7], "2026-12-01", { marks })[0];
  const want = { lots: 7, lead: 3, leadOf: 3, onTime: 2, timed: 4, short: 7, ordered: 39, quality: 4.5, marked: 2, cancelled: 1, never: 1 };
  ok(dv && dv.id === "VE9-EE" && dv.days === 90 && J(dv.all) === J(want) && J(dv.recent) === J(Object.assign({}, want, { lots: 6, never: 0 }))
    && PE.lotLead(L3) === null && PE.lotLead(L1) === 3 && PE.lotShort(L3, marks) === 5 && PE.lotShort(L1, marks) === 0 && PE.lotOnTime(L7, []) === true,
    "V7: lead 3 days over three lots (d3 landing before its order unknown), on time 2 of 4, 7 of 39 units short (d3's newest mark, never over the lot), quality 4.5 over 2 marked, "
    + "1 cancelled, 1 never delivered, the 90 days by the day ordered: " + J(dv));
}
