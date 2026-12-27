#!/usr/bin/env node
/* tools/engine-days.mjs (R8 of docs/plan-engine-rust.html): BOOKING DAYS AT RANDOM, booked by the JavaScript and by the Rust on equal copies of a
 * book, and everything they left compared. tools/engine-fuzz.mjs asks each export by itself; this asks the booking law end to end, as the Book's
 * own tap and the fold do.
 *
 *   node tools/engine-days.mjs <seconds> <seed> [--odd] [--mix] [--day n] [--show n]      exits 1 where a day differs
 *   node tools/engine-days.mjs <seconds> <seed> --held 25 [--guard] [--odd] [--day n]     so many entries on one book held for all of them
 *
 * A day is a batch of staged entries of every collection planBatch knows: some right, some wrong in one way, some with one value of an odd type
 * (--odd: most of them). It is made from the seed and its own number alone, so --day n makes that one again. The roads it is booked by: planBatch
 * then applyInto; applyBatch; entry by entry through src/book.js bookEntry; again with the rids that minted, as a replay does; and applyAmend,
 * applyRename and movesOf by themselves. --mix moves one group of the switch at a time, and has one engine apply what the other planned.
 * Compared: the book, the staged entries, the notes, the plan, the answer, what was minted and what was thrown, as one text that keeps key order,
 * undefined, NaN and -0 apart and says which objects are one object. A day that differs is cut to the entries it takes. Invented codes.
 *
 * --held asks what a day cannot: a book HELD, as the Book holds one for the replay of its open entries, is looked at once, so the engine has to tell the
 * caller of every write of its own, down to one in a row that it made itself an entry before. Each entry is made from the book as the JavaScript has it by
 * then, so the later ones stand on what the earlier ones made. --guard has the suite's look taken as well. */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import * as W from "../engine/wasm.mjs";
import * as A from "../engine/apply.mjs";
import E from "../engine/position.mjs";
import PR from "../engine/pricing.mjs";
import RULES from "../engine/rules.mjs";
import { nextRid } from "../engine/rid.mjs";
import { sortBook } from "../engine/sort.mjs";
import { bookEntry, DRIFT_BOOKS } from "../src/book.js";
import { planCtx } from "./fold.mjs";

const UNIT = PR.unitOf(RULES.TIER_RULE.salt);
const L = (x) => (Array.isArray(x) ? x : []);
let SEED = 1, ODDER = false, MIX = false;

/* ---- chance, from a seed ---- */
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
let R = mulberry(1);
const chance = (p) => R() < p, int = (a, b) => a + Math.floor(R() * (b - a + 1)), pick = (l) => l[Math.floor(R() * l.length)];
const day = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const r2 = (x) => +x.toFixed(2);

/* ---- the books ---- */
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const LIVE = read("../ledger/book.json"), FROZEN = read("../test/fixtures/book-frozen.json");
/* a smaller book of the same kind: the last rows of each list, and prose cut short, so a day is quick and the law reads the same shapes */
function small(b, sales, buys) {
  const o = structuredClone(b), cut = (r) => { if (r && typeof r.note === "string") r.note = r.note.slice(0, 40); (r && r.amend || []).forEach((a) => { if (typeof a.note === "string") a.note = a.note.slice(0, 24); }); return r; };
  o.sales = o.sales.slice(-sales).map(cut); o.purchases = o.purchases.slice(-buys).map(cut); o.loans = o.loans.map(cut); o.customerRefunds = o.customerRefunds.map(cut);
  o.COUNTS = o.COUNTS.slice(-6).map(cut); for (const k of Object.keys(o.NOTES || {})) if (Array.isArray(o.NOTES[k])) o.NOTES[k] = o.NOTES[k].slice(0, 1).map((t) => String(t).slice(0, 40));
  return o;
}
const BOOKS = [["frozen", FROZEN, small(FROZEN, 34, 12), "2026-10-16"], ["live", LIVE, small(LIVE, 40, 14), "2026-12-27"]];
const REAL = { reward: planCtx.reward, pricing: planCtx.pricing };
const STATED = { stated: { salt: { margin: 500, associate: { margin: 470, r3Hurdle: 1.2, times: 10, since: "2026-10-20" }, loyal: { every: 5, since: "2026-10-01" } } }, terms: { creditDays: 7, holdDays: 1, lockDays: 4, lateResetRepeat: 3, lateWindowDays: 90 } };

/* ---- one entry of each collection ---- */
const G = { book: null, today: null, n: 0, reg: [] };
const ID = () => { G.n++; return G.today + "T" + String(int(0, 9)).padStart(2, "0") + ":" + String(G.n % 60).padStart(2, "0") + ":" + String(int(0, 59)).padStart(2, "0") + "." + String(int(0, 999)).padStart(3, "0") + "Z"; };
const near = () => day(G.today, -pick([0, 0, 0, 1, 1, 2, 3, 5, 9, 20]));
const QTY = [0.25, 0.5, 1, 1, 1, 2, 2, 3, 5, 6.25, 10, 12.5, 25], prods = () => Object.keys(G.book.PRODUCTS || { salt: 1 });
const prod = () => (chance(0.65) ? "salt" : pick(prods()));
const cust = () => (chance(0.4) ? pick(["ZZ1-AAA", "ZZ2-BBB", "ZZ3-CCC"]) : pick((G.book.roster || []).filter((c) => c[0] === "C" && !E.isBucket(c)).concat("ZZ1-AAA")));
const supp = () => pick((G.book.roster || []).filter((c) => c[0] === "S").concat("SZ1-AAA"));
const assoc = () => pick((G.book.associates || []).concat("ZZ3-CCC"));
const newCode = () => "Q" + pick(["A", "B", "C", "D"]) + int(1, 9) + "-" + pick(["AAA", "BBB", "CCC", "DDD", "EEE", "FFF"]);
const approved = (collection, row, more) => Object.assign({ id: ID(), status: "approved", collection, row }, more);
const TRIPS = ["t1791900000099", "t1791900000100"];

const make = {
  sales() {
    const d = near(), qty = pick(QTY), product = prod(), rate = pick([20, 45, 60, 90, 104, 110, 140]), total = r2(qty * rate), party = cust();
    const row = { customer: party, date: d, qty, total, cash: pick([0, 0, total, total, r2(total / 2), total + 10]), deliveredQty: pick([0, 0, qty, qty, r2(qty / 2)]) };
    if (product !== "salt" || chance(0.3)) row.product = product;
    if (chance(0.7)) row.cost = r2(qty * pick([36, 40, 50, 58]));
    if (row.deliveredQty) { row.deliveredOn = d; if (chance(0.8)) row.handover = pick(["delivered", "collected"]); }
    if (row.cash >= total) row.paidOn = d;
    if (chance(0.35)) row.delivery = pick([5, 10, 20]);
    if (chance(0.3)) { row.listRM = r2(total * pick([1, 1.1, 0.9])); row.listQty = qty; }
    const pl = { mode: "new", direction: "SELL", product, party, date: d, qty, total, delivery: row.delivery || 0, cash: row.cash, kg: row.deliveredQty, assoc: null, stream: null, downstream: null, more: null, second: null, handover: row.handover || null };
    if (chance(0.2)) { const a = assoc(); row.customer = a + "-R"; row.rev = "R2"; pl.assoc = a; pl.stream = "R2"; if (chance(0.5)) { row.downstream = party; pl.downstream = party; } }
    else if (chance(0.15)) { row.ref = assoc(); row.refKg = pick([0, 1]); pl.assoc = row.ref; pl.stream = "R3"; }
    if (chance(0.08)) { row.goodwill = true; row.total = 0; row.cash = 0; pl.total = 0; }
    if (chance(0.08)) { row.rebate = true; row.rebateKg = pick([1, 0.5]); row.settledRM = 50; }
    if (chance(0.08)) { row.coverUnits = pick([0.5, 1]); row.coverRM = 58; pl.more = { coverUnits: row.coverUnits, coverRM: 58 }; }
    if (chance(0.12)) { row.credit = pick([5, 20, 80, 500]); row.cash = Math.max(row.cash, row.credit); }
    if (chance(0.1)) row.oneOff = { why: "his word", side: pick(["under", "over"]), by: pick([5, 12.5]) };
    if (chance(0.25)) { row.trip = pick(TRIPS); row.customer = "ZZ1-AAA"; row.date = G.today; pl.trip = row.trip; pl.date = G.today; if (chance(0.6)) delete row.delivery; }
    if (chance(0.05)) row.unpriced = true;
    if (chance(0.05)) { delete row.date; }
    const it = approved("sales", row, { entry: { at: "x", payload: pl } }); it.entry.at = it.id;
    if (chance(0.15)) { row.rids = ["s" + int(9100, 9104)]; row.booked_seq = int(1, 9); if (chance(0.3)) row.tap_fallback = "no"; }
    if (chance(0.15)) delete it.entry;
    if (it.entry && G.reg.length && chance(0.6)) { const g = pick(G.reg); it.entry.makerRequest = "m1"; pl.party = g.code; row.customer = g.code; it.entry.registrationDependencies = [{ code: g.code, id: g.id }]; }
    else if (it.entry && chance(0.1)) it.entry.makerRequest = "m2";
    return it;
  },
  purchases() {
    const d = near(), qty = pick([5, 10, 12.5, 12.5, 25, 30]), product = prod(), total = r2(qty * pick([10, 36, 40, 56, 58])), got = pick([0, qty, qty, r2(qty / 2)]);
    const row = { supplier: supp(), date: d, qty, total, cash: pick([0, total, total, 100]), status: "part" };
    if (product !== "salt" || chance(0.3)) row.product = product;
    if (chance(0.7)) row.receivedQty = got;
    if (got && chance(0.8)) row.receivedOn = d;
    if (chance(0.2)) { row.inTransit = true; row.expectedOn = day(d, 3); }
    if (chance(0.1)) { row.pending = true; }
    if (chance(0.4)) row.freight = pick([20, 40]);
    if (row.cash >= total) { row.status = "paid"; row.paidOn = d; }
    const it = approved("purchases", row, { entry: { at: "x", payload: { mode: "new", direction: "BUY", product, party: row.supplier, date: d, qty, total, cash: row.cash, kg: got } } }); it.entry.at = it.id;
    if (chance(0.1)) row.rids = ["p" + int(900, 905)];
    if (chance(0.06)) delete row.date;
    return it;
  },
  amend() {
    const buy = chance(0.35), arr = buy ? G.book.purchases : G.book.sales, isOpen = (x) => x && !x.cancelled && !x.defaulted;
    const open = arr.filter((x) => isOpen(x) && (buy ? (+x.cash || 0) < +x.total || E.poRecvUnits(x) < +x.qty : (+x.cash || 0) < +x.total || (+x.deliveredQty || 0) < +x.qty)), all = arr.filter(isOpen);
    const own = arr.filter((x) => /^[sp](8|9)\d\d\d?/.test(String(x.rid)) && isOpen(x)), row = chance(0.5) && own.length ? pick(own) : chance(0.6) && open.length ? pick(open) : chance(0.9) && all.length ? pick(all) : pick(arr);
    const key = row.rid && chance(0.75) ? row.rid : E.ovKey(row), d = near(), dir = buy ? "BUY" : "SELL";
    const kind = pick(buy ? ["Fulfilment", "Payment", "Receipt", "Default", "Cancellation", "Modification", "Correction", "Correction"] : ["Fulfilment", "Fulfilment", "Fulfilment", "Cancellation", "Modification", "Correction", "Correction", "Correction"]);
    const pl = { mode: "amend", direction: dir, party: buy ? row.supplier : row.customer, product: row.product || "salt", rid: row.rid || null, orderKey: E.ovKey(row), date: d, kind, cash: 0, kg: 0 };
    const owe = Math.max(0, r2((+row.total || 0) + (buy ? 0 : +row.delivery || 0) - (+row.cash || 0))), left = Math.max(0, (+row.qty || 0) - (+(buy ? row.receivedQty : row.deliveredQty) || 0));
    if (["Fulfilment", "Payment", "Receipt"].includes(kind)) {
      if (kind !== "Receipt") pl.cash = pick([0, owe, owe, r2(owe / 2), 10, owe + 20]);
      if (kind !== "Payment") pl.kg = pick([0, left, left, r2(left / 2), 1]);
      if (chance(0.5)) pl.handover = pick(["delivered", "collected"]);
    } else if (kind === "Modification") { pl.newQty = pick([row.qty, 1, 2, r2((+row.qty || 1) * 2), r2((+row.qty || 1) / 2)]); pl.newTotal = pick([row.total, 0, 50, r2((+row.total || 10) / 2)]); }
    else if (kind === "Correction") {
      const f = {}, one = () => {
        switch (pick(buy ? ["cash", "receivedQty", "receivedQty", "total", "qty", "date", "note", "party", "cancelled", "defaulted", "expectedOn", "freight", "product", "inTransit", "paidOn", "receivedOn"]
          : ["cash", "cash", "deliveredQty", "deliveredQty", "total", "qty", "date", "note", "party", "cancelled", "defaulted", "assoc", "trip", "delivery", "handover", "rebate", "coverUnits", "goodwill", "product", "cost", "unpriced", "paidOn", "settledRM"])) {
          case "cash": f.cash = pick([0, row.total, r2((+row.total || 0) + 30), r2((+row.total || 0) / 2)]); break;
          case "deliveredQty": f.deliveredQty = pick([0, row.qty, r2((+row.qty || 0) / 2)]); if (chance(0.5)) f.deliveredOn = chance(0.8) ? d : null; break;
          case "receivedQty": f.receivedQty = pick([0, row.qty, r2((+row.qty || 0) / 2)]); break;
          case "receivedOn": f.receivedOn = pick([d, null]); break;
          case "total": f.total = pick([r2((+row.total || 0) * 0.9), 0, 77]); break;
          case "qty": f.qty = pick([1, 2, r2((+row.qty || 1) * 1.5)]); break;
          case "date": f.date = pick([d, null, day(d, -30)]); break;
          case "note": f.note = pick(["a word", "", null]); break;
          case "party": f.party = pick([buy ? supp() : cust(), null]); break;
          case "cancelled": f.cancelled = pick([true, true, null, false]); if (chance(0.5)) f.cancelledOn = pick([d, null]); break;
          case "defaulted": f.defaulted = pick([true, null]); break;
          case "assoc": { const a = pick([assoc(), null]); f.assoc = a; if (a) f.stream = pick(["R2", "R3"]); if (chance(0.4)) f.downstream = pick([cust(), null]); break; }
          case "trip": f.trip = pick(TRIPS.concat([null, "x"])); break;
          case "delivery": f.delivery = pick([0, 5, 20, null]); break;
          case "handover": f.handover = pick(["delivered", "collected", null]); break;
          case "rebate": f.rebate = pick([true, null]); if (chance(0.5)) f.rebateKg = 1; break;
          case "coverUnits": f.coverUnits = pick([1, null]); f.coverRM = pick([58, null]); break;
          case "goodwill": f.goodwill = pick([true, null]); break;
          case "product": f.product = pick(prods()); break;
          case "cost": f.cost = pick([40, null]); break;
          case "unpriced": f.unpriced = pick([true, null]); break;
          case "expectedOn": f.expectedOn = pick([day(d, 5), null, day(d, -50)]); break;
          case "freight": f.freight = pick([25, null]); break;
          case "inTransit": f.inTransit = pick([true, null]); break;
          case "paidOn": f.paidOn = pick([d, null]); break;
          case "settledRM": f.settledRM = pick([10, null]); break;
        } };
      for (let i = int(1, 3); i--;) one();
      pl.fields = f; if (chance(0.3)) delete pl.date;
      if (chance(0.2)) { const u = E.undoOf(row, null); if (u.fields) { pl.fields = structuredClone(u.fields); pl.undo = u.i; } }
      if (chance(0.15)) { pl.expect = { cash: +row.cash || 0 }; if (chance(0.5)) pl.expect[buy ? "receivedQty" : "deliveredQty"] = buy ? E.poRecvUnits(row) : +row.deliveredQty || 0; }
      if (chance(0.15)) pl.oneOff = pick([null, { why: "his word", side: "under", by: 5 }]);
    }
    const it = approved(buy ? "purchases" : "sales", { cash: pick([0, +row.cash || 0, undefined, null]) }, { amends: key, amendKind: kind, entry: { at: "x", payload: pl } }); it.entry.at = it.id;
    if (it.row.cash === undefined) delete it.row.cash;
    return it;
  },
  count() { const row = { product: prod(), qty: pick([0, 5, 10.5, 18.25]), date: near() }; if (chance(0.5)) { row.was = 12; row.drift = pick([-1, 0, 2]); } if (chance(0.2)) delete row.product; return approved("count", row); },
  loss() { const row = { product: prod(), kg: pick([0.5, 1, 2]), date: near(), why: pick(["personal", "spillage", "promotion"]) }; return approved("loss", row); },
  loan() { const cash = chance(0.4), row = { party: assoc(), date: near(), direction: pick(["in", "out"]), form: cash ? "cash" : "salt", product: cash ? null : prod(), valueKg: cash ? null : pick([1, 2.5]), valueRM: cash ? pick([100, 300]) : null, status: "open" }; if (chance(0.1)) row.rids = ["l" + int(900, 902)]; return approved("loan", row); },
  lostDemand() { return approved("lostDemand", { date: near(), party: cust(), product: prod(), kg: pick([1, 5]), why: "price" }); },
  roster() {
    const kind = pick(["customer", "customer", "customer", "supplier", "reseller", "referral", "downstream", "bucket"]), row = { code: newCode(), kind };
    if (chance(0.3)) row.geo = [3.1, 101.6, "Somewhere"];
    if (chance(0.35)) row.tiers = { salt: pick([0.1, 0, -0.3, 0.45]) };
    if (chance(0.7)) row.unit = chance(0.85) ? UNIT : "pct";
    if (chance(0.35)) row.introducer = pick([assoc(), assoc(), cust(), "ZZ3-CCC", "ZZ3-CCC", 5]);
    if (chance(0.2)) { row.code = pick(["ZZ3-CCC", "ZZ4-DDD", assoc()]); row.kind = pick(["reseller", "referral"]); if (chance(0.6)) row.partner = true; }
    if (chance(0.15)) row.code = cust();
    const it = approved("roster", row);
    if (chance(0.7)) {   /* as the vault recorded it, so a Counter trade can lean on it */
      const p = { at: it.id, code: row.code, kind: row.kind, parent: null, rev: E.ADDID_APPOINTS[row.kind] || null, geo: row.geo || null, tiers: row.tiers || null, unit: row.unit || null, note: null };
      it.entry = E.addIdEntry(p); it.vaultReceipt = { id: it.id, operation: "add-id", revision: 3, fingerprint: "a".repeat(64), request_fingerprint: "0".repeat(64) };
      it.vaultOutbox = { id: it.id, state: "complete", completed_at: it.id, entry: chance(0.5) ? structuredClone(it.entry) : JSON.stringify(it.entry) };
      if (chance(0.3)) it.vaultReceipt.revision = 0;
      G.reg.push({ code: row.code, id: it.id });
    }
    return it;
  },
  priceset() { return approved("priceset", { product: prod(), prices: pick([{}, { 1: 100, 2: 190 }, { 5: 400 }]), hide: pick([[], [3.5], undefined]) }); },
  repayment() {
    const open = (G.book.loans || []).filter((l) => l && l.rid && l.status !== "settled"), l = open.length && chance(0.85) ? pick(open) : pick((G.book.loans || []).concat({ rid: "l999" }));
    const cash = l.form === "cash", field = cash ? "rm" : "kg", owed = (+(cash ? l.valueRM : l.valueKg) || 0) - (Array.isArray(l.repaid) ? l.repaid : []).reduce((a, x) => a + (+x[field] || 0), 0);
    const row = { loan: l.rid, date: near(), kg: null, rm: null }; row[field] = pick([owed, r2(owed / 2), 1, owed + 5]); if (cash && chance(0.4)) row.by = "sales"; return approved("repayment", row);
  },
  place() { const o = {}; for (let i = int(1, 2); i--;) o[chance(0.9) ? cust() : newCode()] = [3.1, 101.7, "A place"]; return approved("place", { places: o }); },
  tierset() { const o = {}; for (let i = int(1, 3); i--;) o[cust()] = { salt: pick([0.1, -0.2, 0, null, 0.45, 0.45, 0.301]) }; const row = { tiers: o }; if (chance(0.85)) row.unit = chance(0.85) ? UNIT : "pct"; return approved("tierset", row); },
  edit() {
    const kind = pick(["marketOn", "marketOff", "anchor", "partyNote", "partyNote", "lotMark", "lotMark", "refundPaid", "refundRemove"]);
    if (kind.startsWith("market") || kind === "anchor") { const row = { kind, product: pick(["salt", "salt", "oil"]), from: near(), at: G.today + "T01:00:00.000Z" }; if (kind === "anchor") { row.q = pick([0.5, 1, 5]); row.x = pick([2, 2.3333333, 3]); row.price = pick([70, 120]); if (chance(0.2)) row.outside = { why: "his word", side: "over" }; } return approved("edit", row); }
    if (kind === "partyNote") { const it = approved("edit", {}); it.row = { kind, date: G.today, party: cust(), how: "note", next: pick([null, day(G.today, 5)]), note: pick(["called, wants more", " spaced "]), at: it.id }; return it; }
    if (kind === "lotMark") { const lot = pick(G.book.purchases), it = approved("edit", {}); it.row = { kind, date: G.today, party: E.ownerCode(lot.supplier), how: "delivery", lot: lot.rid, at: it.id }; if (chance(0.6)) it.row.onTime = chance(0.5); if (chance(0.6)) it.row.quality = int(1, 5); if (chance(0.3)) it.row.short = pick([0, 0.5, 1]); if (chance(0.5)) it.row.note = "ok"; return it; }
    const open = L(G.book.customerRefunds).filter((r) => r && !r.paidOn), r = open.length && chance(0.9) ? pick(open) : pick(L(G.book.customerRefunds).length ? G.book.customerRefunds : [{}]) || {};
    const row = { kind, party: r.party, since: r.since, amount: r.amount }; if (kind === "refundPaid") { row.paidOn = near(); if (chance(0.5)) row.note = "paid in cash"; } return approved("edit", row);
  },
  rename() { const from = chance(0.7) ? cust() : assoc(), row = { from, to: chance(0.9) ? newCode() : pick(G.book.roster) }; if (chance(0.4)) row.geo = [3.2, 101.5, "New place"]; return approved("rename", row); },
};

/* ---- wrong in one way ---- */
const wrongs = {
  any: [(it) => { it.collection = pick(["frob", "", "Sales", "loans"]); }, (it) => { it.row = Object.assign({}, it.row, { product: "nosuch" }); }],
  sales: [(it) => { const x = pick(G.book.sales); it.row = Object.assign({}, it.row, { customer: x.customer, date: x.date, qty: x.qty, total: x.total, product: x.product }); if (x.product === undefined) delete it.row.product; if (chance(0.4)) { it.entry = it.entry || { at: it.id, payload: {} }; it.entry.payload.second = true; } },
    (it) => { delete it.row.date; if (it.entry) delete it.entry.payload.date; }, (it) => { it.row.rids = [pick(G.book.sales).rid || "s1"]; if (chance(0.5)) { const x = G.book.sales.find((s) => s.rid === it.row.rids[0]); if (x) it.row = Object.assign(structuredClone(x), { rids: it.row.rids }); } },
    (it) => { it.row.rids = ["s9100"]; }, (it) => { it.row.trip = pick(["zz", TRIPS[0]]); it.row.delivery = 10; }, (it) => { it.entry = { at: it.id, makerRequest: "m", payload: { mode: "new", party: "QQ9-NONE", direction: "SELL" } }; if (chance(0.7)) it.entry.registrationDependencies = pick([[], [{ code: "QQ9-NONE", id: "x" }], [{ code: "QQ9-NONE" }], [null], "x"]); }],
  purchases: [(it) => { const x = pick(G.book.purchases); it.row = Object.assign({}, it.row, { supplier: x.supplier, date: x.date, qty: x.qty, total: x.total, product: x.product }); if (x.product === undefined) delete it.row.product; }, (it) => { delete it.row.date; delete it.entry.payload.date; }],
  amend: [(it) => { it.amends = "nobody|2026-01-01|1"; }, (it) => { it.amendKind = pick(["Linked", undefined, "", "Payment", "Receipt"]); }, (it) => { delete it.entry.payload.date; },
    (it) => { const x = G.book.sales.concat(G.book.purchases).filter((r) => r.cancelled); if (x.length) { const y = pick(x); it.amends = y.rid; it.entry.payload.direction = y.supplier ? "BUY" : "SELL"; } }, (it) => { it.entry.payload.direction = pick(["BUY", "SELL", "HOLD"]); },
    (it) => { const p = it.entry.payload, k = it.amendKind, row = G.book.sales.concat(G.book.purchases).find((r) => r.rid === it.amends);
      if (k === "Modification") p[pick(["newQty", "newTotal"])] = pick([0, -1, "x", null, undefined]);
      else if (k === "Correction") pick([() => { p.fields = pick([{}, null, "x", { customer: "ZZ1-AAA" }, { rid: 1, customer: 2 }, [1], undefined]); }, () => { p.undo = pick([1, 2, 99, "1", 0, 1.5]); }, () => { const u = row && E.undoOf(row, null); if (u && u.i) { p.undo = u.i; if (chance(0.5) && u.fields) p.fields = Object.assign(structuredClone(u.fields), { note: "x" }); } },
        () => { p.expect = pick([{}, { cash: 1 }, { deliveredQty: 0.3 }, { receivedQty: 7 }, { x: 1 }, null, [1], { cash: "1" }]); }, () => { p.oneOff = pick([{}, { why: "x" }, "x", 1]); }, () => { p.fields = Object.assign({}, p.fields, { cancelledOn: "2020-01-01" }); }, () => { p.fields = Object.assign({}, p.fields, { assoc: null, stream: "R2" }); }])();
      else { it.row.cash = pick([0, "0", -5]); p.cash = pick([1e4, 50]); } },
    (it) => { const p = it.entry.payload, k = it.amendKind, row = G.book.sales.concat(G.book.purchases).find((r) => r.rid === it.amends);
      if (k === "Modification") delete p.date; else if (k === "Correction") { const u = row && E.undoOf(row, null); p.undo = u && u.i ? u.i : 1; } else { it.row.cash = 0; p.cash = 1e4; } }],
  loan: [(it) => { it.row.party = pick(["ZZ1-AAA", "ZZ3-CCC-R", null, 5]); }],
  roster: [(it) => { it.row.partner = pick([false, "yes", 1]); }, (it) => { it.row.partner = true; it.row.kind = "customer"; }, (it) => { it.row.code = pick(G.book.partners || ["ZZ3-CCC"]); it.row.partner = true; it.row.kind = "reseller"; }, (it) => { it.row.code = cust(); it.row.kind = "customer"; }, (it) => { it.row.code = assoc(); it.row.kind = "reseller"; },
    (it) => { it.row.tiers = pick([{ nosuch: 0.1 }, { salt: 9 }, { oil: 0.1 }, { salt: "Gold" }, { salt: 0.12345 }]); it.row.unit = UNIT; }, (it) => { it.row.introducer = pick(["", 3, "NOBODY", "ZZ3-CCC-R", "ZZ1-AAA", "CS6-PER"]); }],
  repayment: [(it) => { it.row.loan = "l999"; }, (it) => { it.row.loan = "l803"; it.row.kg = 1.2385; it.row.rm = null; }, (it) => { it.row.kg = -1; it.row.rm = -1; }, (it) => { it.row.by = "gift"; }, (it) => { const s = (G.book.loans || []).find((l) => l.rid && l.status === "settled"); if (s) it.row.loan = s.rid; }],
  place: [(it) => { it.row.places = pick([{}, undefined, { NOBODY: [1, 2, "x"] }, null]); }],
  tierset: [(it) => { it.row.tiers = pick([{}, undefined, { NOBODY: { salt: 0.1 } }, { "ZZ1-AAA": {} }, { "ZZ1-AAA": null }, { "ZZ1-AAA": { nosuch: 0.1 } }, { "ZZ1-AAA": { salt: 9 } }, { "ZZ1-AAA": { oil: 0.1 } }, { "ZZ1-AAA": { salt: "Gold" } }]); it.row.unit = UNIT; }],
  edit: [(it) => { it.row.kind = pick(["nosuch", undefined, "anchor", "partyNote", "lotMark", "refundPaid"]); }, ...Array(4).fill((it) => { const r = it.row;
    if (/^market|anchor/.test(r.kind)) pick([() => { r.from = "soon"; }, () => { r.at = 5; }, () => { r.product = null; }, () => { r[pick(["q", "x", "price"])] = pick([0, -1, "x", Infinity, "2"]); }])();
    else if (/^refund/.test(r.kind)) pick([() => { r.amount = 1; }, () => { r.kind = "refundPaid"; r.paidOn = pick(["soon", undefined, "", "2026-1-1"]); }, () => { r.party = "NOBODY"; }])();
    else pick([() => { r.party = pick(["NOBODY", "ZZ3-CCC-R", 5]); }, () => { r.rid = "p001"; }, () => { r.cash = 5; }, () => { r.colour = "red"; }, () => { r.note = pick(["", "x".repeat(301), 5]); }, () => { r.next = pick(["2026-02-31", "soon", 5]); }, () => { r.lot = pick(["p999", "", 5]); }, () => { r.onTime = "yes"; }, () => { r.quality = pick([0, 6, 2.5, "3"]); },
      () => { r.short = pick([-1, 1e6, "1"]); }, () => { delete r.onTime; delete r.quality; delete r.short; delete r.note; }, () => { r.how = "sms"; }, () => { r.at = "nowhen"; }, () => { r.party = "ZZ1-AAA"; }])(); })],
  rename: [(it) => { it.row.from = "NOBODY"; }, (it) => { it.row.to = pick([it.row.from, "", undefined]); }, (it) => { it.row.from = "ZZ3-CCC-R"; }, (it) => { it.row.to = pick(G.book.roster); }, (it) => { it.row.from = "CM4-TO"; }],
};
/* ---- odd in one value's type ---- */
const ODD = [null, undefined, "", " ", "abc", "12", "1e2", " 5 ", "0x10", "2026-12-20", "2026-13-45", NaN, Infinity, -Infinity, -0, 0, -1, 1, 0.005, 0.0094, 1e21, 1e-7, 0.1 + 0.2, 1.005, 2.675, true, false, [], [1], ["a", "b"], {}, { a: 1 }, "\u00e9\ud83d\ude00", "salt"];
const paths = (o, at, out, deep) => { if (o && typeof o === "object" && deep < 5) for (const k of Object.keys(o)) { out.push([o, k]); paths(o[k], k, out, deep + 1); } return out; };
const oddOne = (o) => { const p = paths(o, "", [], 0); if (!p.length) return; const [h, k] = pick(p); if (chance(0.15)) { if (Array.isArray(h)) h.splice(+k, 1); else delete h[k]; } else h[k] = structuredClone(pick(ODD)); };

/* the pinned codes, by a function of the caller's own as the fold and the tap hand one in */
const PINS = ["CJ4-OKR", "SA5-BTR", "SP7-PUD", "CM6-HCM"], plainPins = (c) => typeof c === "string" && PINS.some((p) => c === p || c.startsWith(p + "-"));

/* ---- a day ---- */
function theDay(n) {
  R = mulberry((SEED * 1000003 + n * 7919) | 0);
  const [name, whole, less, today] = pick(BOOKS), book = structuredClone(chance(0.03) ? whole : less);
  Object.assign(G, { book, today: chance(0.8) ? today : day(today, 6), n: 0, reg: [] });
  /* people and rows of our own, so every road has something to stand on */
  book.roster.push("ZZ1-AAA", "ZZ2-BBB", "ZZ3-CCC", "ZZ3-CCC-R", "ZZ4-DDD", "SZ1-AAA"); book.associates.push("ZZ3-CCC");
  const top = Math.max(...book.sales.map((s) => +String(s.rid || "s0").slice(1) || 0));
  if (chance(0.85)) book.REWARD_OPEN["ZZ3-CCC"] = { earned: 0, share: 0, upTo: "s" + (top - int(0, 3)), on: "2026-10-01" };
  let rid = 9000; const add = (o) => { book.sales.push(Object.assign({ rid: "s" + ++rid }, o)); };
  for (let i = int(0, 4); i--;) add({ customer: pick(["ZZ3-CCC", "ZZ3-CCC", "ZZ3-CCC-R", "ZZ1-AAA", "ZZ1-AAA", "ZZ2-BBB"]), ...(chance(0.3) ? { product: "salt" } : {}), date: near(), qty: pick([5, 10, 20]), total: pick([600, 1200, 2500, 4000]), cost: pick([400, 580]), cash: pick([0, 0, 300]), deliveredQty: pick([0, 0, 5]), ...(chance(0.5) ? { listRM: 600, listQty: 5 } : {}) });
  /* a first week, a partner, Median stamps, a ban, a departure and a write-off, each now and then */
  if (chance(0.4)) { (book.INTRODUCTIONS = book.INTRODUCTIONS || []).push({ customer: "ZZ2-BBB", by: "ZZ3-CCC", since: day(G.today, -pick([1, 4, 9, 40])), days: chance(0.8) ? E.R3_DAYS : undefined }); add({ customer: "ZZ2-BBB", date: day(G.today, -pick([0, 1, 6, 12])), qty: 10, total: 2500, cost: 580, cash: pick([0, 2500]), deliveredQty: 0, ...(chance(0.5) ? { medRM: 900, medQty: 10 } : {}) }); }
  if (chance(0.25)) { book.partners.push("ZZ3-CCC"); for (const x of book.sales.slice(-4)) if (chance(0.6)) { x.medRM = r2((+x.total || 1) * pick([0.8, 1, 1.2])); x.medQty = x.qty; } }
  if (chance(0.08)) book.PEOPLE.banned.push({ id: "ZZ3-CCC", since: G.today, ...(chance(0.3) ? { lifted: G.today } : {}) });
  if (chance(0.05)) book.PEOPLE.departed = (book.PEOPLE.departed || []).concat({ id: pick(["ZZ1-AAA", "ZZ3-CCC"]), on: G.today });
  if (chance(0.1)) add({ customer: pick(["ZZ3-CCC", "ZZ3-CCC-R"]), date: near(), qty: 5, total: 600, cost: 290, cash: 0, deliveredQty: 5, defaulted: true, ...(chance(0.6) ? { amend: [{ date: near(), kind: "Fulfilment", cash: 0, kg: 5 }, { date: near(), kind: "Correction", cash: 0, kg: 0, was: { defaulted: null } }] } : {}) });
  if (chance(0.05)) book.purchases = book.purchases.filter((x) => (x.product || "salt") !== "salt");
  if (chance(0.3)) add({ customer: "ZZ1-AAA", date: G.today, qty: 1, total: 90, cash: 0, deliveredQty: 0, trip: TRIPS[0], ...(chance(0.5) ? { delivery: 10 } : {}) });
  if (chance(0.35)) add({ customer: pick(["ZZ3-CCC", "ZZ1-AAA"]), product: "salt", date: near(), qty: 1, total: pick([58, 0]), cost: 58, settledRM: 58, rebate: true, rebateKg: 1, goodwill: true, cash: 0, deliveredQty: 0, auto: true, rewardOf: "s" + int(9000, rid), ...(chance(0.4) ? { loyal: true } : {}) });
  if (chance(0.5)) book.loans.push({ date: near(), party: "ZZ3-CCC", direction: pick(["in", "out"]), form: "cash", valueKg: null, valueRM: 300, status: "open", product: null, rid: "l801", ...(chance(0.4) ? { repaid: [{ date: near(), rm: 100 }] } : {}) });
  if (chance(0.5)) book.loans.push({ date: near(), party: "ZZ3-CCC", direction: pick(["in", "out"]), form: "salt", valueKg: 2.5, valueRM: null, status: "open", product: pick(["salt", "oil"]), rid: "l802" });
  if (chance(0.3)) book.loans.push({ date: near(), party: "ZZ3-CCC", direction: "in", form: "salt", valueKg: 1.234, valueRM: null, status: "open", product: "salt", rid: "l803" });
  for (let i = int(0, 3); i--;) book.customerRefunds.push({ party: pick(["ZZ1-AAA", "ZZ3-CCC", "ZZ3-CCC-R", "ZZ2-BBB"]), amount: pick([20, 20, 35.5]), since: G.today, note: "over", ...(chance(0.6) ? { rid: "s" + int(9000, rid) } : {}) });
  if (chance(0.3)) book.purchases.push({ supplier: "SZ1-AAA", date: near(), qty: 12.5, total: 700, cash: 0, receivedQty: 0, inTransit: true, status: "part", rid: "p801" }, { supplier: "SZ1-AAA", date: near(), qty: 5, total: 200, cash: 200, pending: true, rid: "p802" });
  if (chance(0.15)) for (let i = int(1, 3); i--;) { const k = pick(["PLACED", "NOTES", "QUEUE_COMMITTED", "COUNT_ON", "PROD_OPENING", "MARKET", "customerRefunds", "INTRODUCTIONS", "contacts", "selfUseLog", "lostDemand", "COUNTS", "TIER_OF", "PRICE_SET", "partners", "PEOPLE", "loans", "REWARD_OPEN", "STATED_STOCK"]); if (chance(0.7)) delete book[k]; else book[k] = null; }
  if (chance(ODDER ? 0.6 : 0.06)) oddOne(pick([book.sales.slice(-8), book.purchases.slice(-6), book.loans, book.customerRefunds, book.PRODUCTS, book.PROD_OPENING, book.COUNT_ON]) || {});
  const items = [], kinds = Object.keys(make), weight = kinds.concat(["sales", "sales", "sales", "amend", "amend", "amend", "amend", "amend", "purchases", "roster"]);
  for (let i = int(1, 7); i--;) {
    const c = pick(weight), it = make[c]();
    if (chance(0.3)) { const w = wrongs[c === "amend" ? "amend" : c]; try { (chance(0.9) && w ? pick(w) : pick(wrongs.any))(it); } catch (e) { /* that wrong does not fit this entry */ } }
    else if (chance(ODDER ? 0.75 : 0.16)) { oddOne(chance(0.7) ? it.row : it); }
    items.push(it);
  }
  if (items.length && chance(0.06)) { const t = structuredClone(pick(items)); t.id = ID(); if (t.entry && typeof t.entry === "object") t.entry.at = t.id; if (t.row && typeof t.row === "object") delete t.row.rids; items.push(t); }
  const notes = { version: chance(0.97) ? "v9999" : undefined, rows: {} }; if (chance(0.4)) notes.stockNote = " by the tool ";
  for (const it of items) if (chance(0.97)) { const n = { note: chance(0.97) ? "note " + it.id : pick(["", "  ", undefined, 5]) }; if (chance(0.15)) n.cost = pick([33, "40", 0]); if (chance(0.15)) n.rowNote = "a row note"; notes.rows[String(it.id)] = n; }
  const reward = pick([null, REAL.reward, STATED, STATED, STATED]), pricing = chance(0.7) ? REAL.pricing : null;
  const ctx = { today: chance(0.97) ? G.today : pick([undefined, null, ""]), pinnedInMaster: chance(0.8) ? plainPins : (c) => c === "CM4-TO", driftBooks: chance(0.95) ? DRIFT_BOOKS : pick([[], ["salt", "oil"]]), reward, pricing };
  const direct = []; for (let i = 5; i--;) { const it = make.amend(); if (chance(0.4)) try { pick(wrongs.amend)(it); } catch (e) { /* does not fit */ }
    const p = it.entry.payload, dir = p.direction, row = (dir === "BUY" ? book.purchases : book.sales).find((x) => x.rid === it.amends) || pick(dir === "BUY" ? book.purchases : book.sales), pay = { date: p.date || null, kind: it.amendKind };
    for (const k of ["cash", "kg", "fields", "undo", "expect", "oneOff", "newQty", "newTotal", "handover"]) if (p[k] !== undefined) pay[k] = p[k]; if (chance(0.4)) pay.drafted = pick([0, +row.cash || 0, "0", null]);
    const own = structuredClone(row); if (chance(0.15)) own.cancelled = true; if (chance(0.1)) own.defaulted = true; if (chance(0.3)) oddOne(chance(0.5) ? own : pay); direct.push([own, pay, dir, pick([null, "a note", "", undefined])]); }
  const renames = [{ from: "ZZ1-AAA", to: "ZZ1-QQQ", pairs: [["ZZ1-AAA", "ZZ1-QQQ"]], geo: pick([null, [1, 2, "x"]]) }]; if (chance(0.4)) oddOne(renames);
  return { name, direct, renames, book, staged: { ok: true, count: items.length, approved: items }, notes, ctx };
}

/* ---- the whole answer, as one text ---- */
function tell(root) {
  const seen = new Map(), out = [];
  const go = (v) => {
    const t = typeof v;
    if (v === null || t === "boolean") out.push(String(v)); else if (v === undefined) out.push("undefined"); else if (t === "string") out.push(JSON.stringify(v));
    else if (t === "number") out.push(Object.is(v, -0) ? "-0" : String(v)); else if (t !== "object") out.push("<" + t + ">");
    else if (seen.has(v)) out.push("#" + seen.get(v));
    else {
      seen.set(v, seen.size);
      if (Array.isArray(v)) { out.push("["); for (let i = 0; i < v.length; i++) { if (i) out.push(","); if (i in v) go(v[i]); else out.push("<hole>"); } out.push("]"); }
      else if (v instanceof Date) out.push("<Date " + +v + ">");
      else { out.push("{"); let first = true; for (const k of Object.keys(v)) { if (!first) out.push(","); first = false; out.push(JSON.stringify(k), ":"); go(v[k]); } out.push("}"); }
    }
  };
  go(root); return out.join("");
}
const threw = (e) => ({ threw: (e && e.name) + ": " + (e && e.message) });
/* what the runtime itself says is compared by its kind, but for a read of what is not there, whose words are fixed (engine/wasm.mjs alike) */
const level = (a, b) => { const re = /"threw":"TypeError: ((?:[^"\\]|\\.)*)"/g, x = [...a.matchAll(re)], y = [...b.matchAll(re)]; if (x.length !== y.length) return [a, b]; let i = 0, k = 0; const put = () => '"threw":"TypeError"';
  return [a.replace(re, (m) => (/^Cannot read properties of/.test(x[i++][1]) ? m : put())), b.replace(re, (m) => (/^Cannot read properties of/.test(x[k++][1]) ? m : put()))]; };
/* applyEntry says some throws in the engine's own words, so a TypeError inside a swallowed throw never shows */
const pickOf = (a) => (Array.isArray(a) && a[0]) || { id: "x" };
const roads = {
  plan(d) { const [first, second] = d.halves || []; if (first) globalThis.SALT_ENGINE = first; const p = A.planBatch(d.book, d.staged, d.notes, d.ctx); if (second) globalThis.SALT_ENGINE = second; let r; try { r = A.applyInto(d.book, p, d.staged, d.notes, { nextRid, sortBook, reward: d.ctx.reward, today: d.ctx.today, pricing: d.ctx.pricing }); } catch (e) { r = threw(e); } return { p, moves: p.items.map((it) => { try { return A.movesOf(p, it); } catch (e) { return threw(e); } }), r }; },
  batch(d) { return A.applyBatch(d.book, d.staged, d.notes, { ...d.ctx, nextRid, sortBook }); },
  taps(d) { return d.staged.approved.map((it) => { try { return bookEntry(d.book, it, d.ctx, null); } catch (e) { return threw(e); } }); },
  direct(d) { return d.direct.map((a) => { try { return A.applyAmend(...a); } catch (e) { return threw(e); } }); },
  notaplan(d) { return [{ moves: [] }, null, undefined, 5, "x", [], { moves: null }].map((p) => { try { return A.movesOf(p, pickOf(d.staged && d.staged.approved)); } catch (e) { return threw(e); } }); },
  rename(d) { return d.renames.map((r) => { try { return A.applyRename(d.book, r); } catch (e) { return threw(e); } }); },
  forced(d) { return d.staged.approved.map((it, i) => { try { return bookEntry(d.book, it, d.ctx, (d.minted || [])[i] || []); } catch (e) { return threw(e); } }); },
};
function run(road, d, engine, minted, halves) {
  const g = structuredClone(road === "direct" ? { direct: d.direct } : { book: d.book, staged: d.staged, notes: d.notes, renames: d.renames });
  const mine = { ...g, ctx: d.ctx, minted, halves }; globalThis.SALT_ENGINE = engine;
  let r; try { r = roads[road](mine); } catch (e) { r = threw(e); } finally { globalThis.SALT_ENGINE = "js"; }
  return { r, text: tell({ r, ...g }) };
}
const firstDiff = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return "at " + i + "\n    js   ..." + a.slice(Math.max(0, i - 120), i + 200) + "\n    rust ..." + b.slice(Math.max(0, i - 120), i + 200); };
function differs(d) {
  let minted = null;
  for (const road of Object.keys(roads)) {
    if (MIX) { /* one group at a time, as the switch is moved in life; and a plan made by one engine, applied by the other */
      const j = run(road, d, "js", minted); for (const [e, halves] of [["A=wasm,B=wasm,C=js"], ["A=js,B=js,C=wasm"], ["A=wasm,B=js,C=js"], ...(road === "plan" ? [["js", ["js", "wasm"]], ["js", ["wasm", "js"]]] : [])]) { const w = run(road, d, e, minted, halves); let a = j.text, b = w.text; if (a !== b) [a, b] = level(a, b); if (a !== b) return { road: road + " at " + (halves || [e]).join(" then "), why: firstDiff(a, b) }; }
      if (road === "taps" && Array.isArray(j.r)) minted = j.r.map((x) => (x && x.minted) || []); continue; }
    const j = run(road, d, "js", minted), w = run(road, d, "wasm", minted); [j.text, w.text] = j.text === w.text ? [j.text, w.text] : level(j.text, w.text);
    if (road === "taps" && Array.isArray(j.r)) minted = j.r.map((x) => (x && x.minted) || []);
    if (j.text !== w.text) return { road, why: firstDiff(j.text, w.text) };
  }
  return null;
}

/* ---- the least day that still differs ---- */
function least(d) {
  let cur = d;
  for (let again = true; again;) { again = false; for (let i = 0; i < cur.staged.approved.length && cur.staged.approved.length > 1; i++) { const t = { ...cur, staged: { ...cur.staged, approved: cur.staged.approved.filter((_, k) => k !== i) } }; if (differs(t)) { cur = t; again = true; break; } } }
  return cur;
}

/** Days from `from` on, until `seconds` have gone or `count` are done. Answers how many were booked, what they held and every one that differed. */
export function days({ seed = 1, from = 0, count = Infinity, seconds = 20, odd = false, mix = false, show = 3 } = {}) {
  const was = globalThis.SALT_ENGINE, out = { days: 0, entries: 0, booked: 0, refused: 0, differ: 0, told: [] }, t0 = performance.now();
  SEED = seed; ODDER = odd; MIX = mix; W.differences();
  try {
    for (let n = from; out.days < count && performance.now() - t0 < seconds * 1000; n++) {
      const d = theDay(n), x = differs(d); out.days++; out.entries += d.staged.approved.length;
      globalThis.SALT_ENGINE = "js"; const c = structuredClone({ b: d.book, s: d.staged, n: d.notes });
      try { const p = A.planBatch(c.b, c.s, c.n, d.ctx); out.booked += p.items.length; out.refused += p.refused.length; } catch { /* a day the law cannot read at all: its throw was compared */ }
      if (x && ++out.differ <= show) { const l = least(d), y = differs(l) || x; out.told.push(`day ${n} of seed ${seed} (the ${d.name} book), road ${y.road}\n    ${y.why}\n    today ${d.ctx.today}, entries: ${tell(l.staged.approved).slice(0, 1800)}`); }
    }
  } finally { globalThis.SALT_ENGINE = was; }
  out.missed = Object.entries(W.differences()).filter(([k]) => /answered by the JavaScript|not compared/.test(k));
  return out;
}

/** Stretches of `len` entries on one held book, until `seconds` have gone or `count` are done: how many entries, how many of them were booked on a row an earlier one made, and each stretch that
 *  answered or left the book otherwise than the JavaScript. */
export function stretches({ seed = 1, from = 0, count = Infinity, seconds = 20, len = 25, odd = false, guard = false, show = 3 } = {}) {
  const was = [globalThis.SALT_ENGINE, globalThis.SALT_ENGINE_STRICT], out = { stretches: 0, entries: 0, booked: 0, onNew: 0, differ: 0, told: [] }, t0 = performance.now(), back = () => Object.entries(W.differences()).reduce((n, [k, v]) => n + (/answered by the JavaScript$/.test(k) ? v : 0), 0), n0 = back();
  SEED = seed; ODDER = odd;
  const book = (b, it, ctx) => { try { const r = bookEntry(b, it, ctx, null); return { ok: r.ok, minted: r.minted, effects: r.effects, why: r.why }; } catch (e) { return threw(e); } };
  try {
    for (let n = from; out.stretches < count && performance.now() - t0 < seconds * 1000; n++) {
      const d = theDay(n), ours = structuredClone(d.book), theirs = structuredClone(d.book), items = [], js = [], weight = Object.keys(make).concat(["sales", "sales", "amend", "amend", "amend", "amend", "amend", "repayment", "repayment", "edit", "edit", "purchases"]), minted = new Set();
      globalThis.SALT_ENGINE = "js"; globalThis.SALT_ENGINE_STRICT = guard ? "1" : "0"; G.book = ours;
      for (let i = 0; i < len; i++) {
        const c = pick(weight); let it;
        try { it = make[c](); if (chance(0.08)) (wrongs[c] ? pick(wrongs[c]) : pick(wrongs.any))(it); else if (chance(odd ? 0.4 : 0.03)) oddOne(chance(0.7) ? it.row : it); } catch (e) { continue; /* no row for it to stand on yet */ }
        /* the freshest rows as often as not */
        if (c === "amend" && chance(0.6)) { const l = it.entry && it.entry.payload && it.entry.payload.direction === "BUY" ? ours.purchases : ours.sales, x = Array.isArray(l) && l[l.length - 1 - int(0, 6)]; if (x && x.rid) it.amends = x.rid; }
        /* nothing in it is an object of the JavaScript's own book, which the other book has not got */
        items.push(it = structuredClone(it));
        const r = book(ours, structuredClone(it), d.ctx); js.push(r);
        if (r.ok) { out.booked++; if (minted.has(it.amends)) out.onNew++; }
        for (const rid of r.minted || []) minted.add(rid);
      }
      globalThis.SALT_ENGINE = "wasm";
      let rust = [], lost = null;
      try { W.holding([theirs, d.ctx.pricing, d.ctx.reward, null], () => { for (const it of items) rust.push(book(theirs, structuredClone(it), d.ctx)); }); } catch (e) { lost = String((e && e.message) || e); }
      out.stretches++; out.entries += items.length;
      let [a, b] = [tell({ js, ours }), tell({ js: rust, ours: theirs })]; if (a !== b) [a, b] = level(a, b);
      if ((lost || a !== b) && ++out.differ <= show) out.told.push(`stretch ${n} of seed ${seed} (the ${d.name} book, ${items.length} entries): ${lost || firstDiff(a, b)}`);
    }
  } finally { [globalThis.SALT_ENGINE, globalThis.SALT_ENGINE_STRICT] = was; }
  out.back = back() - n0;
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2), flag = (n) => argv.includes("--" + n), opt = (n, d) => { const i = argv.indexOf("--" + n); return i >= 0 ? +argv[i + 1] : d; };
  const one = opt("day", null), held = opt("held", 0);
  if (held) {
    const say = console.log; console.log = (t) => { if (!/^engine /.test(String(t))) say(t); }; console.warn = () => {};
    const r = stretches({ seconds: one == null ? +(argv[0] ?? 20) || 20 : Infinity, seed: +(argv[1] ?? 1) || 1, len: held, odd: flag("odd"), guard: flag("guard"), show: opt("show", 3), ...(one == null ? {} : { from: one, count: 1 }) });
    for (const t of r.told) say("DIFFERS: " + t + "\n");
    say(`${r.stretches} stretches of ${held}, ${r.entries} entries (${r.booked} booked, ${r.onNew} of them on a row the stretch made), ${r.differ} stretches differ, ${r.back} calls left to the JavaScript`);
    process.exit(r.differ ? 1 : 0);
  }
  const r = days({ seconds: one == null ? +(argv[0] ?? 20) || 20 : Infinity, seed: +(argv[1] ?? 1) || 1, odd: flag("odd"), mix: flag("mix"), show: opt("show", 3), ...(one == null ? {} : { from: one, count: 1 }) });
  for (const t of r.told) console.log("DIFFERS: " + t + "\n");
  console.log(`${r.days} days, ${r.entries} entries (${r.booked} booked, ${r.refused} refused), ${r.differ} days differ`);
  if (r.missed.length) console.log("left to the JavaScript: " + r.missed.map(([k, v]) => `${k} ${v}`).join(", "));
  process.exit(r.differ ? 1 : 0);
}
