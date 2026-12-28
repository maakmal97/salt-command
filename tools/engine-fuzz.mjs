#!/usr/bin/env node
/* tools/engine-fuzz.mjs: CALLS NOBODY WROTE BY HAND, made of two engines (docs/engine-port/engine-rs.md, The proofs).
 *
 * Every function of the engine, asked the same of this checkout's and of another (tools/engine-sides.mjs), and the two outcomes compared to the letter: the
 * answer or what was thrown, what the call left of what it was handed, and what it asked of the caller's own functions. It says that a change which
 * was to change no answer changed none; it never says that an answer is right. Two ways to a call:
 *
 *   RECIPES  how to draw a function's arguments from a book. The real book is taken and its rows changed at random within what the census's
 *            Data table saw each key hold (a number, text, null, or absent, and the shapes of each)
 *   CORPUS   test/fixtures/engine-calls.json: calls the suite and the Desk's pages really made, a few of every function, chosen for how
 *            differently they answer, and calls made up for the lines those left out, each cut down to what its line needs. Each is made as it is, then
 *            damaged: a value changed, a key dropped, a row taken out, put in twice or put in from the changed book. A whole book, the snapshot's
 *            context and a collection stand in it by name and are the round's own
 *
 *   node tools/engine-fuzz.mjs [--against <revision or folder>] [--rounds 200] [--seed 20261215] [--book ledger/book.json] [--only snapshot.] [--show]
 *
 * The other engine is the one this branch left master at, unless another is named; --page takes this checkout's own as the Desk's page carries it, for the
 * three modules that has; --loud <crate>, that crate's as its own tests run it, for memory given back too soon (node tools/wasm.mjs --tests asks this one). An engine from before the JavaScript went (docs/engine-port/engine-rs.md) answers by it where SALT_ENGINE=js is set; what this one
 * then refuses alone, as a value no compiled engine carries, is counted and said (NOT ASKED OF BOTH), and beside a compiled one it is a difference.
 *
 * A function with neither a recipe nor a recorded call fails the run, so none is written without being asked: give it one in RECIPES. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { runInThisContext } from "node:vm";
import { REPO, alike, apart, byJs, did, engineIn, fnOf, folderOf, functions, idle, loudIn, pageBuild, refusal, since, sumOf, tell } from "./engine-sides.mjs";

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };

/* a seeded generator, so a seed names a run */
export function rng(seed) {
  let s = (Number(seed) >>> 0) || 1;
  const next = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 2 ** 32; };
  return { next, int: (n) => Math.floor(next() * n), pick: (a) => a[Math.floor(next() * a.length)] };
}

/* the census's Data table: for each collection.key, the types seen in any version or fixture */
export function typesSeen(census) {
  const out = {};
  for (const [, c] of Object.entries(census.data.collections)) for (const [k, v] of Object.entries(c.keys || {})) out[k] = Object.keys(v.types || {});
  return out;
}

/* what is no figure, by bits a runtime does make (`undefined - 1`, `+undefined`): no road may read them as anything else */
const NO = [[0xfffeffff, 0xfff6ffff], [0xfff6ffff, 0xfff6ffff], [0xfffb0000, 16], [0xffffffff, 0xffffffff]].map(([hi, lo]) => new Float64Array(new Uint32Array([lo, hi]).buffer)[0]);
const NUMS = [0, -0, 1, -1, 0.5, 2.5, 0.005, 1.005, 12.5, 6.25, 99.995, 1e21, 1e-7, NaN, ...NO, Infinity, 1234567.891, 0.1 + 0.2];
const TEXT = ["", " ", "0", "12.5", "abc", "CJ4-OKR", "CJ4-OKR-R", "SA5-BTR-2-XYZ", "2026-12-15", "2026-12-15T10:00:00.000Z", "é", "\u{1F600}", "null"];
/* one change to one value, to a type the census saw that key hold, or one of the two it never may (the edge) */
function change(r, v, seen) {
  const kinds = seen && seen.length ? seen : ["number", "string", "null"];
  const k = r.next() < 0.9 ? r.pick(kinds) : r.pick(["absent", "null", "number", "string"]);
  if (k === "number") return typeof v === "number" && r.next() < 0.5 ? v * r.pick([1, -1, 10, 0.1, 1.0000001]) + r.pick([0, 0.005, -0.005, 1]) : r.pick(NUMS);
  if (k === "string") return typeof v === "string" && r.next() < 0.5 ? v + r.pick(["-", "X", " ", "-R", ""]) : r.pick(TEXT);
  if (k === "null" || k === "absent") return k === "null" ? null : undefined;
  if (k === "boolean") return r.next() < 0.5;
  return v;
}
/* the changed book: n changes to rows of the collections that hold rows, each to one key */
let applied = 0;
export function mutateBook(book, census, r, n) {
  const b = structuredClone(book);
  const seen = typesSeen(census);
  const arrays = Object.keys(b).filter((k) => Array.isArray(b[k]) && b[k].some((x) => x && typeof x === "object" && !Array.isArray(x)));
  for (let i = 0; i < n && arrays.length; i++) {
    const col = r.pick(arrays), rows = b[col];
    const row = rows[r.int(rows.length)];
    if (!row || typeof row !== "object") continue;
    const keys = Object.keys(row);
    if (!keys.length) continue;
    const key = r.pick(keys);
    const v = change(r, row[key], seen[`${col}[].${key}`]);
    if (!Object.is(v, row[key]) || (v === undefined) !== !(key in row)) applied++;
    if (v === undefined) delete row[key]; else row[key] = v;
  }
  return b;
}
/* every string anywhere in a value, deep */
export function strings(v, out = []) {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => strings(x, out));
  return out;
}

const SIZES = [0, 0.5, 1, 2, 2.5, 5, 6.25, 12.5, 25, 37.5, 100, 1000, -1, NaN, null, "5"], DAYS = ["2026-10-16", "2026-12-15", "2026-02-30", "", null, undefined, 20261016];
/* the codes a book names, a few of them, and some it does not */
const codesOf = (b) => [...new Set(rowsOf(b).map((r) => r.customer || r.supplier).filter((c) => typeof c === "string"))].slice(0, 24).concat(["CJ4-OKR", "CJ4-OKR-R", "-R", "", null, undefined]);
/* a scheme and terms as he states them, every part of them there */
export const SCHEME = { salt: { margin: 500, associate: { margin: 470, r3Hurdle: 1.2, times: 10, since: "2026-10-20" }, loyal: { every: 5, since: "2026-10-01" }, partner: { since: "2026-10-20", friend: "2026-11-10" } } };
export const TERMS = { creditDays: 7, ceiling: 900, holdDays: 1, lockDays: 4, lateResetRepeat: 3, lateWindowDays: 90 };
/* one of each kind of account a book has, and the resale account of each: a partner, an associate, one who only buys, a supplier, and nobody's */
const accountsOf = (b) => [...new Set([(b.partners || [])[0], (b.associates || [])[0], (b.sales || []).map((s) => s && s.customer).find((c) => c && !(b.associates || []).includes(c) && !(b.partners || []).includes(c)), ((b.purchases || [])[0] || {}).supplier])].filter((c) => typeof c === "string").flatMap((c) => [c, c.replace(/-R$/, "") + "-R"]).concat(["QA1-ZZ", "", null, undefined, 5]);
/* an order of the site's that stands on a sale: its key, its rid, what is paid and handed over */
const orderOf = (s, i, more = {}) => ({ id: "2031-01-02T01:00:0" + (i % 10) + ".000Z", code: s.customer, qty: s.qty, total: s.total, delivery: s.delivery || 0, status: ["acknowledged", "done", "ready", "declined"][i % 4], mode: i % 2 ? "deliver" : "collect",
  rid: s.rid, ledgerKey: [s.customer, s.date, s.total].join("|"), paid: i % 3 ? 0 : s.cash, moved: i % 5 ? 0 : s.deliveredQty, wantBy: i % 2 ? "2031-01-05" : null, history: [{ status: "acknowledged", by: "desk", at: s.date + "T03:00:00.000Z" }], payments: [], ...more });

/* how to call a function from a book: a list of argument lists. `x` is the round's snapshot context, and of each product its policy and cost */
export const RECIPES = {
  "pinned.isPinned": (book) => [...new Set(strings(book))].map((s) => [s]).concat([[null], [undefined], [7], [{}]]),
  /* the rid, the order of the rows, what a Correction expects, the one-off */
  "rid.ridMax": (b) => [[b.sales, "s"], [b.purchases, "p"], [b.sales, "p"], [rowsOf(b), "s"], [null, "s"], ["ab", "s"], [[{ rid: "s0012" }, { rid: "s" }, { rid: "s1x" }], "s"]],
  "rid.ridOf": () => ["s", "p", "l", "", null, undefined].flatMap((p) => [0, 1, 7, 42, 999, 1000, 123456, -3, 1.5, NaN, "12", null, undefined].map((n) => [p, n])),
  "rid.reservedRids": (b) => [[{ approved: rowsOf(b).slice(0, 30).map((r) => ({ row: { rids: [r.rid, 5, null] } })) }], [null], [{ approved: "x" }], [{ approved: [null, 5, { row: null }] }]],
  "expect.recvOf": (b) => rowsOf(b).map((r) => [r]).concat([[null], [5], ["ab"], [{ qty: 5, pending: true }], [{ qty: 5, inTransit: true }], [{ qty: 5, receivedQty: null, inTransit: 1 }],
    [{ qty: 5, receivedQty: 2, inTransit: true }], [{ qty: 5, receivedQty: 9 }], [{ qty: "4", receivedQty: "3" }]]),
  "expect.expectFault": (b) => rowsOf(b).flatMap((r) => [[r, { cash: r.cash }], [r, { cash: (+r.cash || 0) + 1 }], [r, { deliveredQty: r.deliveredQty }], [r, { deliveredQty: (+r.deliveredQty || 0) + 0.5 }],
    [r, { receivedQty: r.receivedQty }], [r, { receivedQty: (+r.qty || 0) + 1 }], [r, undefined], [r, {}], [r, { cash: "1" }], [r, { other: 1 }], [r, null]]).concat([[null, { cash: 1 }], [undefined, { deliveredQty: 2 }], [{ qty: 5, receivedQty: 3 }, { receivedQty: 3.05 }], [{ qty: 5, receivedQty: 3 }, { receivedQty: 3.0003 }],
    [{ cash: 10 }, { cash: 10.003 }], [{ cash: 10 }, { cash: 10.01 }],
    /* a key that is there but undefined */
    [{ cash: 5 }, { cash: 5, x: undefined }], [{ cash: 5 }, { cash: undefined }], [{ cash: 5, deliveredQty: undefined }, { cash: 5 }]]),
  "sort.dateOf": (b) => rowsOf(b).map((r) => [r]).concat([[["{rid:'s1',date:'2026-01-02'}"]], [["{amend:[{date:'2026-01-01'}],date:'2026-02-03'}"]], [["{\"date\":\"2026-02-03\"}"]], [null], [5], ["abc"], [[]], [[5]], [[undefined]], [[null]],
    [{ date: undefined }], [{ n: 1, date: undefined }]]),
  "sort.sortRecords": (b) => [[b.sales], [b.purchases], [rowsOf(b).slice().reverse()], [null], [{}]],
  "sort.outOfOrder": (b) => [[b.sales], [b.purchases], [rowsOf(b).slice().reverse()], [null], ["ab"]],
  "sort.sortBook": (b) => [[{ purchases: b.purchases, sales: b.sales }], [{ purchases: (b.purchases || []).slice().reverse(), sales: (b.sales || []).slice().reverse() }], [null], [5], [{ sales: "x" }]],
  "oneoff.reasonOf": (b) => [...new Set(strings(b))].slice(0, 200).map((t) => [{ oneOff: t }]).concat([[null], [{}], [{ oneOff: 5 }], [{ oneOff: "  ok reason  " }], [{ oneOff: "a<b" }], [{ oneOff: "r".repeat(120) }], [{ oneOff: "r".repeat(121) }], [{ oneOff: "ab" }]]),
  "oneoff.outsideBand": (b) => rowsOf(b).flatMap((r) => [[r.total, { floor: r.cost, exact: true }, { ceiling: (+r.total || 0) * 0.9 }], [r.total, { floor: (+r.total || 0) + 3, exact: true }, null],
    [r.total, { floor: r.cost, exact: false }, null], [r.total, null, null], [r.qty, { floor: r.total, exact: 1 }, { ceiling: r.cost }]]),
  "oneoff.bandRefusal": (b) => rowsOf(b).slice(0, 60).flatMap((r) => {
    const f = +r.total || 0, out = { side: "under", by: 12.5, floor: f, ceiling: null }, over = { side: "over", by: 3, floor: f, ceiling: f + 1 };
    return [[out, { floor: f, at: r.qty, exact: true }, r.qty], [over, { floor: f, at: r.qty, exact: true }, r.qty], [out, { floor: f + 5, trueFloor: f + 9, at: 1, exact: true, held: "partner", cost: f }, r.qty],
      [out, { floor: f, held: "friend", cost: r.cost }, r.qty], [out, null, 1], [over, null, undefined]];
  }).concat([[null, null, 1], [5, null, 1],
    /* the held price at cost exactly (no loss), above the true Floor (no underFloor), and figures a few hundredths off whole amount */
    [{ side: "under", by: 2, floor: 10, ceiling: null }, { floor: 12, trueFloor: 15, held: "partner", cost: 8, at: 1, exact: true }, 1],
    [{ side: "under", by: 1, floor: 20, ceiling: null }, { floor: 15, trueFloor: 16, held: "partner", cost: 5, at: 1, exact: true }, 1],
    [{ side: "under", by: 12.04, floor: 30.5, ceiling: null }, { floor: 30.5, at: 1, exact: true }, 2], [{ side: "over", by: 0.04, floor: 9, ceiling: 11.96 }, null, 1]]),
  "oneoff.markOf": (b) => [[{ side: "under", by: 2 }, "why"], [{}, undefined], [null, "x"], [{ side: "under", by: -0 }, "w"]],
  "oneoff.markOk": (b) => [[{ why: "a good reason", side: "under", by: 2, x: undefined }], [{ why: undefined, side: "under", by: 2 }], [{ why: "a good reason", side: "under", by: 2 }], [{ why: "ab", side: "under", by: 2 }], [{ why: "a good reason", side: "over", by: 0 }], [{ by: 1, why: "abc", side: "over", x: 1 }], [null], ["abc"]],
  "oneoff.heldWords": () => [["partner"], ["friend"], [null], [undefined], [5]],
  "oneoff.oneOffFlag": (b) => [...new Set(strings(b))].slice(0, 100).map((t) => [{ why: t + "..", side: "under", by: 12.345 }, "partner"]).concat([[{ why: "x", side: "over", by: 1 }, null], [null, null], [{ why: 5 }, null]]),
  /* R6, pricing */
  "pricing.ladderMargin": (b, x) => x.books.flatMap(({ P }) => SIZES.map((q) => [q, P])),
  "pricing.ladderCogs": (b, x) => x.books.flatMap(({ K }) => SIZES.map((q) => [q, K])),
  "pricing.ladderAsk": (b, x) => x.books.flatMap(({ P, K }) => SIZES.map((q) => [q, K, P])),
  "pricing.bandCurves": (b, x) => x.books.flatMap(({ P, K }) => [[P.tierRule, K, P], [P.tierRule, K, { ...P, dynamic: { f: 1.04 } }], [{ ...P.tierRule, points: [[1, null, 126], [2.5, 1.1, null], [5, 0, 0]] }, K, P]]).concat([[null, null, null]]),
  "pricing.dynF": (b, x) => x.books.map(({ P }) => [P]).concat([[null], [{ dynamic: null }], [{ dynamic: { f: "1.2" } }], [{ dynamic: { f: 0 } }], [{ dynamic: { f: -1 } }], [{ dynamic: { f: Infinity } }]]),
  "pricing.curveRate": (b, x) => x.books.flatMap(({ P }) => { const B = P.tierRule && P.tierRule.band; return B ? [B.median, B.low].filter(Boolean).flatMap((c) => SIZES.map((q) => [c.rates, q])) : []; })
    .concat([[null, 1], [[], 1], [[[1, 120], [2, 0], [5, "100"]], 3], [[[5, 100], [1, 120]], 2], [[[1, 120]], 9]]),
  "pricing.fixedWalk": (b, x) => x.books.filter(({ P }) => P.tierRule && P.tierRule.rungs).flatMap(({ P, K }) => ["set", 0, 0.05, -0.1, "partner", undefined].map((d) => [[1, 2.5, 5, 12.5, 25], K, P, d])),
  "pricing.partnerTotal": (b, x) => x.books.flatMap(({ P, K }) => SIZES.map((q) => [q, K, P])),
  /* R7, position, the snapshot and the book's inputs */
  "position.overMedian": (b) => rowsOf(b).slice(-60).flatMap((s, i) => [[null, s], [{ since: "2026-10-01", friend: null, id: "CJ4-OKR" }, s], [{ since: "2026-10-01", friend: "2026-11-01", id: String(s.customer).replace(/-R$/, "") },
    { ...s, medRM: (+s.total || 0) + (i % 3) - 1, medQty: i % 4 ? s.qty : 1 }]]).concat([[{ since: "2026-10-01" }, null]]),
  "position.r3Until": () => [[{ since: "2026-10-16", days: 7 }], [{ since: "2026-02-28", days: "7.4" }], [{ since: "2026-12-31", days: 1 }], [{ since: "abc", days: 7 }], [{ since: "2026-10-16" }], [null]],
  "position.r3In": () => DAYS.flatMap((d) => [[{ since: "2026-10-12", days: 7 }, d], [null, d]]),
  "position.loyalScheme": (b) => [[{ state: b, sales: b.sales }], [null], [{}], ...[{ every: 20, since: "2026-10-01" }, { every: "20", since: "2026-10-01" }, { every: 0, since: "2026-10-01" }, { every: 20, since: "Oct" }, null].map((loyal) => [{ state: { REWARD: { stated: { salt: { loyal } } } } }])],
  "position.rewardIsAssociate": (b) => codesOf(b).slice(-9).flatMap((c) => [[b, b.sales || [], c], [{ associates: [c], INTRODUCTIONS: [null, { by: c }] }, [], c], [{ R0_NETWORK: { reseller: c } }, [{ rev: "R2", customer: c }, { ref: c }], c]]),
  "position.loanSalesFrom": (b) => (b.loans || []).slice(-8).concat([{ form: "cash", direction: "out", party: "CJ4-OKR", date: "2026-12-01" }, { form: "cash", party: "CJ4-OKR", date: "2026-10" }, null]).map((l) => [l, b]),
  "position.loanSaleRow": (b) => (b.sales || []).flatMap((s) => [[s, String(s && s.customer).replace(/-R$/, "")], [s, "CJ4-OKR"]]).concat([[null, "x"]]),
  "position.loanSales": (b) => [[b], [{ state: b, sales: b.sales }], [null], [{ ...b, loans: (b.sales || []).slice(-30, -20).map((s, i) => ({ rid: "l" + i, form: "cash", party: String(s && s.customer).replace(/-R$/, ""), date: s && s.date, valueRM: 40 * i, status: i % 4 ? "open" : "settled" })) }]],
  "position.contactRow": (b) => [{ kind: "note", party: "CJ4-OKR", note: " a word ", next: "2026-12-20" }, { kind: "lotMark", party: "SA5-BTR", lot: "p1", onTime: true, quality: 4, short: 0.5, note: 5 }, { kind: "lotMark", party: "SA5-BTR", lot: "p1", onTime: null, quality: null, short: null }]
    .flatMap((p) => ["2026-12-15T17:00:00.000Z", "2026-12-15", "", null].map((at) => [p, at])),
  "position.txCost": (b) => rowsOf(b).map((r) => [r]),
  "position.txDeliv": (b) => rowsOf(b).map((r) => [r]),
  "position.daysBetween": () => DAYS.flatMap((d) => [[new Date("2026-12-15T16:00:00Z"), d], [new Date(NaN), d]]),
  "position.stockBasis": (b) => [0, 5, 100, 1e5, NaN].flatMap((n) => [[b.purchases || [], n, null], [b.purchases || [], n, { costPerKg: 56 }], [[], n, { costPerKg: "56" }]]),
  "position.lotMark": (b) => [...new Set((b.contacts || []).map((c) => c && c.lot))].concat(["p1", "", null]).map((rid) => [b.contacts, rid]).concat([[null, "p1"], [[null, { how: "delivery", lot: "p1", at: "2" }, { how: "delivery", lot: "p1", date: "3" }, { how: "note", lot: "p1", at: "9" }], "p1"]]),
  "position.restockLight": () => [0, 0.004, 3, 50].flatMap((n) => [0, 40, "x"].flatMap((c) => [[n, c, null], [n, c, { agreed: 5, coverDays: 3, usual: 10 }], [n, c, { agreed: "60", coverDays: null, usual: 0 }], [n, c, { coverDays: 30, usual: 10 }]])),
  "position.setOffCredit": (b) => (b.sales || []).slice(-20).flatMap((s, i) => { const list = (b.refunds || []).slice(-8).concat([{ rid: "f1", party: s && s.customer, amount: 12.5, since: "2026-12-01", note: "x" }, { rid: "f2", party: s && s.customer, amount: 40, since: "2026-11-01" }, { rid: "f3", party: s && s.customer, amount: 5, setOff: s && s.rid }]);
    return [[structuredClone(list), { ...s, credit: 10 * i }, i % 5 ? "2026-12-15" : null], [null, s, null]]; }),
  "position.rowMoves": (b) => rowsOf(b).filter((r) => r.amend).map((r) => [r]).concat([[null], [{ amend: [{}, { kind: "Fulfilment", cash: "5", kg: -2 }, { kind: "Correction", was: { cash: 1 }, undone: 1 }, { undoes: 1 }, null] }]]),
  "position.undoSame": () => [[{ cash: 1 }, { cash: 1.00004 }], [{ cash: 1 }, { cash: 1.0001 }], [{ cash: 1, qty: null }, { qty: undefined, cash: 1 }], [{ a: 1 }, { b: 1 }], [null, null], [{ d: "x" }, { d: "x" }], [{ d: null }, { d: "x" }]],
  "position.standingRow": (b) => rowsOf(b).map((r) => [r]),
  "snapshot.figures": (b, x) => x.books.map(({ p }) => [x.C.B, x.C.R, p, x.C.today, null]),
  "snapshot.pricing": (b, x) => (x.C ? [[x.C.B, x.C.R, x.C.today, null], [x.C.B, x.C.R, x.C.today]] : []),
  "snapshot.dynamicSaid": (b, x) => x.books.map(({ P }) => [P.dynamic || {}]).concat([[{ one: 120, f: 1, lo: 100, centre: 120, hi: 140 }], [{ lo: undefined, hi: 1 }], [{ lo: 0 }]]),
  "snapshot.ownerOf": (b) => codesOf(b).map((c) => [c]),
  "snapshot.isResellAcct": (b) => codesOf(b).map((c) => [c]).concat([[5], [{}]]),
  "snapshot.isPerson": (b) => codesOf(b).map((c) => [c]).concat([[0], [NaN], [[]]]),
  "snapshot.pbPriced": (b) => rowsOf(b).map((r) => [r]),
  "snapshot.markOf": () => [[null], [0], [{ tier: "t1", d: 0.05 }], [{ tier: "", d: 0.05 }], [{ d: "partner" }], [{}]],
  "book-inputs.pricingDiffer": (b, x) => { const of = (r) => ({ salt: { median: r, cards: { a: [1, r] } }, oil: null }); return [[of(1), of(1)], [of(1), of(1 + 1e-9)], [of(1), of(1.1)], [null, of(2)], [of(NaN), of(null)], [{ z: 1, a: 2 }, { a: 2, b: 3 }]].concat(x.books.slice(0, 2).map(({ P, K }) => [{ s: P }, { s: K }])); },
  /* the held prices: of the book as the Desk's Worker holds it, for each kind of account there is */
  "held.floorFor": (b, x) => (x.desk ? ["salt", "oil", "rice", undefined, "none"].flatMap((p) => [0.5, 1, 2.5, 6.25, 25, 0, "2"].map((q) => [x.desk, p, q])) : []),
  "held.bandFor": (b, x) => (x.desk ? accountsOf(b).flatMap((c) => [["salt", 1], ["salt", 6.25], ["oil", 2.5], [undefined, 0.5]].map(([p, q]) => [x.desk, p, q, c])) : []),
  "held.leastFor": (b, x) => (x.desk ? ["salt", "oil", "rice", undefined].flatMap((p) => [0.5, 1, 12.5].map((q) => [x.desk, p, q])) : []),
  "held.heldFor": (b, x) => (x.desk ? accountsOf(b).flatMap((c) => [["salt", 1, "2099-05-01"], ["salt", 6.25, "2020-05-01"], ["oil", 2.5, undefined], [undefined, 0.5, ""]].map(([p, q, day]) => [x.desk, p, q, c, day])) : []),
  "held.partnerResale": (b, x) => (x.desk ? accountsOf(b).flatMap((c) => [[x.desk, "salt", c], [x.desk, undefined, c]]) : []),
  /* R8, the stages */
  "stages.rm": () => [0, -0, 5, 5.004, 5.005, 5.996, -5.5, 1e21, 12.345, NaN, Infinity].map((n) => [n]).concat([[null], ["5"]]),
  "stages.isDay": () => DAYS.concat(["2024-02-29", "2026-02-29", "2026-1-1", "9999-12-31", "0000-01-01", "2026-13-01"]).map((d) => [d]),
  "stages.lateHistory": (b) => codesOf(b).slice(0, 4).flatMap((c) => [[b, c, "2026-12-15", { termDays: 7 }], [b, c, "2026-12-15", { termDays: 7, lateResetRepeat: 1 }], [b, c, null, {}]]),
  "stages.r3For": (b) => (b.INTRODUCTIONS || []).slice(-2).concat([{ by: "CJ4-OKR", customer: "QA1-ZZ", since: "2026-12-10", days: 7 }]).flatMap((e) => { const book = { state: { ...b, INTRODUCTIONS: [e] }, sales: b.sales }, c = e && e.customer;
    return [[book, c, null, "2026-12-12", { qty: 5, total: 600, medRM: 500, medQty: 5 }], [book, c, ((b.sales || []).find((s) => s && s.customer === c) || {}).rid, null, null], [{}, c, null, null, null]]; }),
  "stages.orderRow": (b) => (b.sales || []).slice(-6).flatMap((s, i) => [[b, s && orderOf(s, i)], [b, s && orderOf(s, i, { rid: undefined })]]).concat([[null, {}], [b, null]]),
  "stages.redateFrom": (b) => (b.sales || []).slice(-40).flatMap((s, i) => (s ? [[orderOf(s, i, { wantBy: "2031-01-05" }), "2031-01-04"], [orderOf(s, i), s.date], [orderOf(s, i, { wantBy: "2031-01-05", queued: { moved: 1 } }), "2031-01-04"]] : [])).concat([[null, "2031-01-04"]]),
  "stages.handPaidTap": (b) => (b.sales || []).slice(-40).flatMap((s, i) => (s ? [{}, { moved: 0, paid: 0, status: "acknowledged" }, { closed: { qty: 1 } }, { writtenOff: true }, { imported: true }, { payments: [{ claim: "waiting", amount: 5 }] }, { moved: 0, paid: 5, payments: [{ claim: "received", amount: 5 }] }]
    .map((more) => { const o = orderOf(s, i, more), due = +((+o.total + (+o.delivery || 0)) - (+o.paid || 0)).toFixed(2); return [o, "2031-01-03T02:00:00.000Z", { amount: i % 7 ? due : 1, qty: i % 6 ? o.qty : 1 }, { room: null, rid: i % 2 ? "q1" : null, rej: null, rejMove: null }]; }) : [])),
  "stages.holdStale": (b) => (b.sales || []).slice(-12).flatMap((s, i) => (s ? [{}, { live: true }, { request: { response: null } }, { request: { response: "x" } }, { room: null }].map((c) => [orderOf(s, i, { status: i % 5 ? "done" : "acknowledged" }), { room: () => ({ on: i % 3 ? 0 : 5 }), ...c }]) : [])),
  "stages.rowWay": (b) => rowsOf(b).slice(-60).flatMap((r) => [[{ mode: "collect" }, r, r.delivery], [{ mode: "deliver" }, r, 0], [{ mode: "deliver" }, { ...r, handover: "collected" }, 0]]).concat([[null, {}, 1], [{}, null, 1]]),
  "stages.heldOpen": () => [[{ booked: ["a", "b"] }, "a"], [{ booked: ["a"] }, "c"], [{ booked: [5] }, 5], [{ booked: "a" }, "a"], [null, "a"], [{}, undefined]],
};
/* every row of the collections that hold rows */
function rowsOf(b) { return Object.values(b).filter(Array.isArray).flat().filter((x) => x && typeof x === "object" && !Array.isArray(x)); }

/* ---- the corpus ---- */
export const CORPUS = resolve(REPO, "test", "fixtures", "engine-calls.json");
/* a call of the booking law was recorded as it crossed, its context read into plain keys and the engine's own mint and sort said in a word (engine/apply.mjs):
   which argument that is, and how many the function takes */
export const LAW = { "apply.planBatch": 3, "apply.applyBatch": 3, "apply.applyEntry": 2, "apply.applyInto": 4 }, TAKES = { "apply.movesOf": 2 };
/* what stands for a function a caller handed in, by the key it stood under */
export const FUNCTIONS = { nextRid: (rows, prefix) => (n) => prefix + String(900 + n), sortBook: (b) => b, room: () => true, rowKey: (r) => (r && r.rid) || null, pinnedInMaster: (c) => /^CJ4/.test(String(c)),
  level: (q, paid) => paid / q / 100 - 0.2, payWin: (d) => d.getUTCDate() >= 25 || d.getUTCDate() <= 5 };
/** A recorded call's text as values again. It is JSON, and what JSON cannot say is a text that begins "\u0000": `u` is undefined, `N` `I` `J` `Z` the figures
 *  NaN, Infinity, -Infinity and -0, `d` a Date by its time, `f` a function by the key it stood under, `r` an object met before by its number in the order the
 *  brackets open (the list of arguments being 1), `s` a text that itself begins so, `S` or `M` as a list's first element a Set or a Map, `F` there a function
 *  that always answers the list's second, and `=` what `named` gives by that name: the round's book, its context, the rules or a collection, or what stands in
 *  one of them (`R.tiers.card`). */
export function values(text, named) {
  const made = [];
  const go = (v, key) => {
    if (typeof v === "string") {
      if (v.charCodeAt(0) !== 0) return v;
      const rest = v.slice(2);
      switch (v[1]) {
        case "u": return undefined; case "N": return NaN; case "I": return Infinity; case "J": return -Infinity; case "Z": return -0;
        case "d": return new Date(+rest); case "f": return FUNCTIONS[key] || (() => false); case "r": return made[+rest - 1]; case "s": return rest; case "=": return named(rest); default: return v;
      }
    }
    if (v === null || typeof v !== "object") return v;
    const n = made.push(v) - 1;
    if (Array.isArray(v)) {
      if (v[0] === "\u0000S") { const x = made[n] = new Set(); for (let i = 1; i < v.length; i++) x.add(go(v[i])); return x; }
      if (v[0] === "\u0000F") { const x = go(v[1]); return made[n] = () => x; }
      if (v[0] === "\u0000M") { const m = made[n] = new Map(); for (let i = 1; i < v.length; i += 2) { const k = go(v[i]); m.set(k, go(v[i + 1])); } return m; }
      for (let i = 0; i < v.length; i++) v[i] = go(v[i], key);
      return v;
    }
    for (const k of Object.keys(v)) v[k] = go(v[k], k);
    return v;
  };
  return go(JSON.parse(text));
}
export const plain = (x) => x && typeof x === "object" && !(x instanceof Date) && !(x instanceof Set) && !(x instanceof Map);
const isRow = (x) => plain(x) && !Array.isArray(x) && ("customer" in x || "supplier" in x) && ("qty" in x || "date" in x);
const copy = (x) => { try { return structuredClone(x); } catch { return null; } };
const ODD = [() => undefined, () => null, () => true, () => false, () => [], () => ({}), () => [undefined], () => ({ a: 1 }), () => new Date("2026-12-01T00:00:00Z"), () => new Date(NaN), () => new Set(["salt"])];
/* the arguments of a recorded call as the function is handed them: the law's take their context whole, with the mint and the sort it names */
export function recorded(name, text, named, mods, change) {
  let args = values(text, named);
  if (change) change(args);
  if (LAW[name]) { const at = LAW[name], c = args[at]; args = args.slice(0, at + 1); if (plain(c)) args[at] = { ...c, nextRid: c.nextRid === "engine" ? mods.rid.nextRid : c.nextRid, sortBook: c.sortBook === "engine" ? mods.sort.sortBook : c.sortBook }; }
  return TAKES[name] ? args.slice(0, TAKES[name]) : args;
}
/* one place in a call's arguments, changed; `rows` are the round's own. What is changed is a copy, down to the place: the tables, the context and
   the rows a call is made on are other calls' too */
function damage(r, root, rows) {
  let at = root, up = null, key = null;
  for (let d = 0; d < 9 && plain(at); d++) {
    if (up) at = up[key] = Array.isArray(at) ? at.slice() : Object.assign(Object.create(Object.getPrototypeOf(at)), at);
    const ks = Object.keys(at);
    if (!ks.length) break;
    /* the tail of a long list as often as its body: the latest rows are what most of the engine reads */
    key = Array.isArray(at) && ks.length > 20 && r.next() < 0.4 ? ks[ks.length - 1 - r.int(12)] : r.pick(ks);
    up = at; at = at[key];
    if (d > 0 && r.next() < 0.12) break;
  }
  if (!up) return;
  const k = r.next();
  if (Array.isArray(up) && up !== root) {
    if (k < 0.1) { up.splice(+key, 1); return; }
    if (k < 0.2) { up.splice(+key, 0, copy(at)); return; }
    if (k < 0.25) { up.reverse(); return; }
    if (k < 0.3) { up.length = +key; return; }
  } else if (!Array.isArray(up) && k < 0.18) { delete up[key]; return; }
  if (isRow(at) && rows.length && r.next() < 0.7) { up[key] = copy(r.pick(rows)); return; }
  if (typeof at === "boolean" && r.next() < 0.5) { up[key] = !at; return; }
  up[key] = r.next() < 0.12 ? r.pick(ODD)() : change(r, at, typeof at === "number" ? ["number", "number", "string"] : typeof at === "string" ? ["string", "string", "number"] : null);
}
/* the round's book, and what the snapshot reads of it, made as test/engine-r2d.mjs makes it; `now` is noon of the book's last day of sales. `known`: what the
   round's calls share, which an outcome says by its name */
export function roundOf(book, mods) {
  const S = mods.snapshot.default, P = mods.position.default, I = mods["book-inputs"], R = mods.rules.default;
  let C = null, desk = null;
  const books = [], last = (book.sales || []).reduce((m, s) => (s && typeof s.date === "string" && s.date > m ? s.date : m), "2026-01-01"), noon = Date.parse(last.slice(0, 10) + "T04:00:00Z"), now = Number.isFinite(noon) ? noon : Date.UTC(2026, 9, 16);
  try {
    const B = JSON.parse(JSON.stringify(I.inputsFromBook(book))), c = { B, R, today: I.klToday(now), over: null, memo: {}, W: { buyUnits: 0, selfUse: 0, wavgBuy: 0, stockCost: null } };
    C = Object.assign(c, { memo: {}, W: P.walk(S.posInputs(c, "salt")) });
    for (const p of B.prodOrder) try { const mine = { ...C, memo: {} }; books.push({ p, P: S.policy(mine, p), K: S.cost(mine, p) }); } catch { /* a changed book that cannot be priced has no policy to give */ }
  } catch { C = null; }
  /* and as the Desk's Worker holds it: the rows, the state beside them with the scheme and the terms in it, and the prices */
  try { const { sales, purchases, ...rest } = book, state = { ...rest, REWARD: { stated: SCHEME }, TERMS }; desk = { version: "v1", sales, purchases, state, pricing: I.pricingFromBook(book, now, { stated: SCHEME, terms: TERMS }) }; } catch { /* nor a price */ }
  /* a book is changed by the law, so each call has its own; the context is not, but keeps a memo of its own */
  const whole = (what) => (what === "book" ? structuredClone(book) : what === "C" ? (C ? { ...C, memo: {} } : null) : what === "B" ? C && C.B : what === "W" ? C && C.W : what === "R" ? R : what === "desk" ? desk : (book[what] || []).slice());
  return Object.assign((what) => { const [top, ...path] = what.split("."); return path.reduce((o, k) => (o == null ? undefined : o[k]), whole(top)); }, { C, books, now, desk,
    known: new Map([...(C ? [[C.B, "B"], [C.R, "R"], [C.W, "W"]] : []), ...(desk ? [[desk, "desk"], [desk.state, "desk.state"], [desk.pricing, "desk.pricing"]] : []), ...Object.entries(book).filter(([, v]) => v && typeof v === "object").map(([k, v]) => [v, "book." + k]), [book, "book"]]) });
}

/* AN EQUAL COPY of what a side is handed, so that what one leaves in it the other never sees: one object for one, in the same places. What the whole round shares
   (its book, its context) is not copied again for each call: `ours` answers for it. The engine's own mint and sort are that side's; any other function
   is the caller's, and what it is asked is written down in `heard`. `met`: each object and its copy */
function copyOf(what, { ours = () => undefined, own = new Map(), heard = [], met = new Map() } = {}) {
  /* a list is said by its rows' rids: a mint is handed no more of them */
  const hear = (f) => function (...a) { heard.push(tell(a.map((x) => (Array.isArray(x) ? x.map((y) => (y ? y.rid : y)) : x)))); const r = f.apply(this, a); return typeof r === "function" ? hear(r) : r; };
  const go = (x) => {
    if (typeof x === "function") return own.get(x) || hear(x);
    if (x === null || typeof x !== "object") return x;
    const was = ours(x) || met.get(x);
    if (was !== undefined) return was;
    const put = (y) => { met.set(x, y); return y; };
    if (x instanceof Date) return put(new Date(+x));
    if (x instanceof Set) { const s = put(new Set()); for (const y of x) s.add(go(y)); return s; }
    if (x instanceof Map) { const m = put(new Map()); for (const [k, y] of x) m.set(go(k), go(y)); return m; }
    const y = put(Array.isArray(x) ? new Array(x.length) : Object.create(Object.getPrototypeOf(x)));
    for (const k of Object.keys(x)) y[k] = go(x[k]);
    return y;
  };
  return go(what);
}
/* a damaged call may ask for a walk that never ends (a grid whose step is nought): an engine that keeps no count of its turns is stopped here, and has no answer */
const LATE = "never came back";
const timed = (f) => {
  let r;
  globalThis.engineFuzzCall = () => { r = f(); };
  try { runInThisContext("engineFuzzCall()", { timeout: 5000 }); return r; } catch (e) { if (e && e.code === "ERR_SCRIPT_EXECUTION_TIMEOUT") throw new Error(LATE); throw e; } finally { delete globalThis.engineFuzzCall; }
};

/** The run: `other`, the second engine by its modules (tools/engine-sides.mjs). `only`, a prefix of the functions' names or a pattern. Answers how many calls were
 *  made, every one that parted (`faults`), the functions with no call to make (`missing`), and, where the other answers by its JavaScript (`js`), what could not
 *  be compared (`left`): what this engine alone refused, and what one of the two never came back from. */
export async function fuzz({ other, rounds = 200, seed = 20261215, bookFile = resolve(REPO, "ledger", "book.json"), changes = 12, only = "", show = false, most = 10, js = byJs } = {}) {
  const mine = await engineIn(REPO), names = await functions();
  const census = JSON.parse(readFileSync(resolve(REPO, "docs", "engine-port", "census.json"), "utf8"));
  const book = JSON.parse(readFileSync(bookFile, "utf8")), corpus = JSON.parse(readFileSync(CORPUS, "utf8"));
  const missing = names.filter((n) => !RECIPES[n] && !(corpus[n] && corpus[n].length));
  /* what both have: a function that is new here has nobody to be compared with */
  const asked = names.filter((n) => (only instanceof RegExp ? only.test(n) : n.startsWith(only)) && typeof fnOf(other, n) === "function");
  const alone = names.filter((n) => (only instanceof RegExp ? only.test(n) : n.startsWith(only)) && other[n.slice(0, n.indexOf("."))] && typeof fnOf(other, n) !== "function");
  let none = 0;
  const theirOwn = other.rid ? new Map([[mine.rid.nextRid, other.rid.nextRid], [mine.sort.sortBook, other.sort.sortBook], [mine.pinned.isPinned, other.pinned.isPinned]]) : new Map(), ourOwn = new Map([...theirOwn.keys()].map((f) => [f, f]));
  const r = rng(seed), faults = [], left = {};
  let calls = 0, again = 0;
  applied = 0;
  /* a constant is asked of nobody: each both have is said once */
  for (const n of (await import("../engine/wasm.mjs")).exported().filter((k) => !names.includes(k) && (only instanceof RegExp ? only.test(k) : k.startsWith(only)))) {
    const [a, b] = [mine, other].map((side) => { const v = fnOf(side, n); return tell(v instanceof RegExp ? v.source : v); });
    if (b !== "undefined" && a !== b) faults.push(`the constant ${n}, ${apart(a, b)}`);
  }
  try { for (let round = 0; round < rounds && faults.length < most; round++) {
    const b = round === 0 ? book : mutateBook(book, census, r, changes), named = roundOf(b, mine), rows = rowsOf(b), C = named.C;
    for (const side of [mine, other]) side.position.default.setNow?.(named.now);
    /* what the round's calls share, on this side as it is and on the other as one copy of it, said by name in every outcome and compared whole at the round's end */
    const shared = [b, C, named.books, named.desk], pair = new Map();
    const theirs = copyOf(shared, { met: pair });
    const known = [named.known, new Map([...named.known].map(([x, n]) => [pair.get(x), n]))];
    const one = (name, args) => {
      calls++;
      const said = [[mine, ourOwn, (x) => (pair.has(x) ? x : undefined), known[0]], [other, theirOwn, (x) => pair.get(x), known[1]]].map(([side, own, ours, names]) => {
        const heard = [], a = copyOf(args, { ours, own, heard }), f = fnOf(side, name), out = did(() => (round > 0 ? timed(() => f(...a)) : f(...a)));
        return { out, text: tell([out, a, heard], names) };
      });
      if (said.every(({ out }) => /^Error: engine \S+: not carried: /.test(out.threw || ""))) none++;
      if (alike(said[0].text, said[1].text)) return;
      /* a value no book holds may ask for something of the language that no compiled engine carries, or walk for longer than one of the two has: beside the JavaScript that
         is said, and is no difference. A call as it was made may not, and nor may one of two compiled engines alone */
      const why = js && round > 0 && (refusal(said[0].out.threw || "", said[1].out.threw || "") || (said.some(({ out }) => out.threw === "Error: " + LATE) ? `${name}: ${LATE}` : ""));
      if (why) { left[why] = (left[why] || 0) + 1; return; }
      faults.push(`round ${round} (seed ${seed}) ${name}, ${apart(said[0].text, said[1].text)}${show ? "\n    called with " + tell(args, known[0]) : ""}`);
    };
    for (const name of asked) {
      if (RECIPES[name]) for (const args of RECIPES[name](b, named)) one(name, args);
      const kept = corpus[name] || [], whole = kept.some((t) => t.includes('"\\u0000='));
      /* the first round makes every recorded call as it was; the others damage some, fewer of those that carry a whole book */
      const some = round === 0 ? kept : whole ? (r.next() < 0.34 ? [r.pick(kept)] : []) : Array.from({ length: Math.min(6, kept.length * 2) }, () => r.pick(kept));
      for (const text of some) { again++; one(name, recorded(name, text, named, mine, round > 0 ? (a) => { for (let n = 1 + r.int(4); n > 0; n--) damage(r, a, rows); } : null)); }
    }
    const ends = [tell(shared), tell(theirs)];
    if (!alike(...ends)) faults.push(`round ${round} (seed ${seed}): what its calls shared was left otherwise, ${apart(...ends)}`);
  } } finally { for (const side of [mine, other]) side.position.default.setNow?.(null); }
  return { calls, none, alone, recorded: again, rounds, seed, changed: applied, asked, missing, faults, left };
}

/* what no caller hands over: nothing at all, a null, an empty thing, a figure and a word where an object is looked for */
const WRONG = () => [[], [null], [undefined, 1], [{}], [{}, {}], [{ sales: 5 }], [5], ["x"], [[]], [[null]]];
/** WHAT EVERY EXPORT ANSWERS, one short sum a name (test/engine-answers.mjs holds them on record): each constant; and each function, by its recipe and its recorded calls, on
 *  each of `books`: the calls as they were made on the first, those that name the whole book on each, and then as many damaged as fuzz() damages, on that book with twelve
 *  values changed; and once with the wrong things. "what was shared" is what all of them left of the books they were asked of. A function has a run of chance of its own, so a
 *  new one, or one asked more, moves no other's sum. What this engine will not carry goes in as its refusal, for `of` too: an older one, whose JavaScript went on there. */
/* the last instant of a day in Kuala Lumpur and the first of the next, and what reads the engine's clock by itself: a written-off day is past at the second and not at the first */
const MIDNIGHT = ["2026-12-17T15:59:59.999Z", "2026-12-17T16:00:00.000Z"].map((x) => Date.parse(x)), CLOCKED = { "held.klToday": [],
  "position.loyaltyWalk": [{ sales: [{ rid: "s1", customer: "CQ1-ZUL", date: "2026-09-01", total: 200.5, defaulted: true, defaultedOn: "2026-12-18" }], state: { REWARD: { stated: { salt: { loyal: { every: 20, since: "2026-10-21" } } } } } }, "CQ1-ZUL"] };
export async function answers({ of = null, books, seed = 1215 }) {
  const mine = await engineIn(REPO), side = of || mine, both = new Set([mine, side]), names = await functions(), sums = new Map(), zone = process.env.TZ;
  const census = JSON.parse(readFileSync(resolve(REPO, "docs", "engine-port", "census.json"), "utf8")), corpus = JSON.parse(readFileSync(CORPUS, "utf8"));
  const put = (name, text) => { if (!sums.has(name)) sums.set(name, sumOf()); sums.get(name).add(text); }, ownOf = (s) => new Map([["rid", "nextRid"], ["sort", "sortBook"], ["pinned", "isPinned"]].map(([m, f]) => [side[m][f], s[m][f]]));
  let calls = 0, turned = 0;
  /* a day is the zone's: here it is one, wherever this runs */
  process.env.TZ = "UTC";
  try {
    for (const n of (await import("../engine/wasm.mjs")).exported().filter((k) => !names.includes(k))) { const v = fnOf(side, n); put(n, tell(v instanceof RegExp ? String(v) : v)); }
    for (let round = 0; round < 2 * books.length; round++) {
      const at = round >> 1, asMade = round % 2 === 0, b = asMade ? books[at] : mutateBook(books[at], census, rng(seed + at), 12), named = roundOf(b, side), rows = rowsOf(b);
      /* what the round's calls share is this side's as it is; the engine that only says what it would refuse has a copy of it */
      const shared = [b, named.C, named.books, named.desk], pair = new Map();
      copyOf(shared, { met: pair });
      const views = new Map([[mine, [(x) => pair.get(x), new Map([...named.known].map(([x, n]) => [pair.get(x), n]))]], [side, [(x) => (pair.has(x) ? x : undefined), named.known]]]);
      for (const s of both) s.position.default.setNow?.(named.now);
      const one = (name, args, real) => {
        const said = (s) => { const [ours, known] = views.get(s), heard = [], a = copyOf(args, { ours, own: ownOf(s), heard }), f = fnOf(s, name), out = did(() => (s === mine ? f(...a) : timed(() => f(...a)))); return [tell([out, a, heard], known), /^Error: engine \S+: not carried: /.test(out.threw || "")]; };
        const [text, not] = said(mine);
        calls++; if (not && real) turned++;
        put(name, not ? "not carried" : side === mine ? text : said(side)[0]);
      };
      for (const name of names) {
        const r = rng([...name].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, seed + at)), kept = corpus[name] || [], whole = kept.filter((t) => t.includes('"\\u0000='));
        for (const args of RECIPES[name] ? RECIPES[name](b, named) : []) one(name, args);
        const some = !asMade ? (whole.length ? [r.pick(kept), r.pick(whole)] : Array.from({ length: Math.min(6, kept.length * 2) }, () => r.pick(kept))) : at ? whole : kept;
        for (const text of some) one(name, recorded(name, text, named, side, asMade ? null : (a) => { for (let n = 1 + r.int(4); n > 0; n--) damage(r, a, rows); }), asMade && !at);
        if (!round && !/\.(?:now|setNow)$/.test(name)) for (const args of WRONG()) one(name, args);
      }
      /* the prices by themselves: the JavaScript's held a rule of the engine's own table, the Rust's its like, and nothing else tells the two apart */
      put("what was shared", tell([b, named.C, named.books]) + tell(named.desk));
    }
    for (const t of MIDNIGHT) for (const [name, args] of Object.entries(CLOCKED)) { side.position.default.setNow(t); calls++; put(name, tell(did(() => fnOf(side, name)(...copyOf(args, {}))))); }
  } finally { for (const s of both) s.position.default.setNow?.(null); if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; }
  return { sums: Object.fromEntries([...sums].map(([n, s]) => [n, s.end()])), calls, turned, asked: names.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const page = process.argv.includes("--page"), loud = arg("--loud", null), where = page ? "its own build for the page" : loud ? "the same engine built loud" : arg("--against", null) || since();
  const folder = page ? null : loud ? await loudIn(loud) : folderOf(where), why = await idle(folder);
  if (why.length) { console.log("NOTHING TO COMPARE: " + why.join("; ")); process.exit(1); }
  const res = await fuzz({ other: page ? await pageBuild() : await engineIn(folder), rounds: Number(arg("--rounds", 200)), seed: Number(arg("--seed", 20261215)), bookFile: resolve(REPO, arg("--book", "ledger/book.json")), only: arg("--only", ""), show: process.argv.includes("--show"), most: Number(arg("--most", 10)) });
  console.log(`${res.calls} calls (${res.recorded} of them recorded ones) of ${res.asked.length} functions, here and at ${where}, over ${res.rounds} books with ${res.changed} values changed (seed ${res.seed})`);
  for (const m of res.missing) console.log(`NO CALL FOR ${m}: give it a recipe (RECIPES in this file)`);
  for (const [k, n] of Object.entries(res.left)) console.log(`NOT ASKED OF BOTH ${n} x ${k}`);
  for (const f of res.faults) console.log("DIFF " + f);
  if (!res.calls || res.none === res.calls) console.log("NOTHING WAS ASKED, or nothing answered");
  if (res.alone.length) console.log("ONE SIDE ALONE HAS " + res.alone.join(", "));
  process.exit(!res.calls || res.none === res.calls || res.missing.length || res.faults.length ? 1 : 0);
}
