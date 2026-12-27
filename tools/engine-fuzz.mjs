#!/usr/bin/env node
/* tools/engine-fuzz.mjs: R4 OF THE RUST PLAN, CALLS NOBODY WROTE BY HAND (docs/plan-engine-rust.html).
 *
 * Every export under the switch, driven at both, strict: a difference between the JavaScript and the compiled body throws, and is printed
 * with its round and seed. The suite under both shows that every call a test makes agrees; this shows that calls no test makes agree too.
 * Neither shows that either answer is right (the plan's four proofs). Two ways to a call:
 *
 *   RECIPES  how to draw an export's arguments from a book. The real book is taken and its rows changed at random within what the census's
 *            Data table saw each key hold (a number, text, null, or absent, and the shapes of each)
 *   CORPUS   test/fixtures/engine-calls.json: calls the suite and the Desk's pages really make, a few of every export, chosen for how
 *            differently they answer. Each is made as it was, then damaged: a value changed, a key dropped, a row taken out, put in twice or
 *            put in from the changed book. A whole book, the snapshot's context and a collection stand in it by name and are the round's own
 *
 *   node tools/engine-fuzz.mjs [--rounds 200] [--seed 20261215] [--book ledger/book.json] [--only snapshot.] [--show]
 *   node tools/engine-fuzz.mjs --corpus <folder>...     choose the corpus again from calls recorded by tools/engine-record.mjs
 *
 * The JavaScript body of a damaged call runs under a time: a grid whose step is nought walks for ever there too, so it has no answer to
 * compare, and is said to have none.
 *
 * An export registered under the switch that has neither fails the run, so nothing can be ported without being fuzzed: record a run of the
 * suite (npm run test:both -- --record <folder>) and choose the corpus again. */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { runInThisContext } from "node:vm";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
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
/* an order of the site's that stands on a sale: its key, its rid, what is paid and handed over */
const orderOf = (s, i, more = {}) => ({ id: "2031-01-02T01:00:0" + (i % 10) + ".000Z", code: s.customer, qty: s.qty, total: s.total, delivery: s.delivery || 0, status: ["acknowledged", "done", "ready", "declined"][i % 4], mode: i % 2 ? "deliver" : "collect",
  rid: s.rid, ledgerKey: [s.customer, s.date, s.total].join("|"), paid: i % 3 ? 0 : s.cash, moved: i % 5 ? 0 : s.deliveredQty, wantBy: i % 2 ? "2031-01-05" : null, history: [{ status: "acknowledged", by: "desk", at: s.date + "T03:00:00.000Z" }], payments: [], ...more });

/* how to call an export from a book: a list of argument lists. `x` is the round's snapshot context, and of each product its policy and cost.
   An export that only another export asks never crosses in a run of the suite, so it is here and not in the corpus. */
export const RECIPES = {
  "pinned.isPinned": (book) => [...new Set(strings(book))].map((s) => [s]).concat([[null], [undefined], [7], [{}]]),
  /* R5, group A */
  "rid.ridMax": (b) => [[b.sales, "s"], [b.purchases, "p"], [b.sales, "p"], [rowsOf(b), "s"], [null, "s"], ["ab", "s"], [[{ rid: "s0012" }, { rid: "s" }, { rid: "s1x" }], "s"]],
  "rid.reservedRids": (b) => [[{ approved: rowsOf(b).slice(0, 30).map((r) => ({ row: { rids: [r.rid, 5, null] } })) }], [null], [{ approved: "x" }], [{ approved: [null, 5, { row: null }] }]],
  "expect.recvOf": (b) => rowsOf(b).map((r) => [r]).concat([[null], [5], ["ab"], [{ qty: 5, pending: true }], [{ qty: 5, inTransit: true }], [{ qty: 5, receivedQty: null, inTransit: 1 }],
    [{ qty: 5, receivedQty: 2, inTransit: true }], [{ qty: 5, receivedQty: 9 }], [{ qty: "4", receivedQty: "3" }]]),
  "expect.expectFault": (b) => rowsOf(b).flatMap((r) => [[r, { cash: r.cash }], [r, { cash: (+r.cash || 0) + 1 }], [r, { deliveredQty: r.deliveredQty }], [r, { deliveredQty: (+r.deliveredQty || 0) + 0.5 }],
    [r, { receivedQty: r.receivedQty }], [r, { receivedQty: (+r.qty || 0) + 1 }], [r, undefined], [r, {}], [r, { cash: "1" }], [r, { other: 1 }], [r, null]]).concat([[null, { cash: 1 }], [undefined, { deliveredQty: 2 }], [{ qty: 5, receivedQty: 3 }, { receivedQty: 3.05 }], [{ qty: 5, receivedQty: 3 }, { receivedQty: 3.0003 }],
    [{ cash: 10 }, { cash: 10.003 }], [{ cash: 10 }, { cash: 10.01 }],
    /* a key that is there but undefined, and a lone surrogate (not carried: answered in JavaScript, counted, strict thrown, so not here) */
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
  "position.vaultRekeyMap": () => [["CJ4-OKR", "CJ4-NEW"], ["CJ4", "XX1"], ["CJ4-OKR", "CJ4-OKR"], ["", "Q"]].map(([from, to]) => [{ "CJ4-OKR": { n: 1 }, "CJ4-OKR-R": 2, "CJ4-OKRA": 3, "CJ4-NEW": 4, 7: 5 }, from, to]),
  "position.placeShape": (b) => strings(b.places || b.PLACES || []).slice(0, 60).concat(["kuala lumpur", "Jln.  Ampang", "u.k.", "SS2", "é\u0301cole st.", "", " . ", "o'brien-smith road", null, undefined, 5]).map((t) => [t]),
  "position.placeCanon": () => ["jalan ampang", "Jln Ampang", "nowhere", "", null].flatMap((t) => [[t, ["Jalan Ampang", " Ampang ", 5, null, "SS2"]], [t, null]]),
  "snapshot.figures": (b, x) => x.books.map(({ p }) => [x.C.B, x.C.R, p, x.C.today, null]),
  "snapshot.pricing": (b, x) => (x.C ? [[x.C.B, x.C.R, x.C.today, null], [x.C.B, x.C.R, x.C.today]] : []),
  "snapshot.dynamicSaid": (b, x) => x.books.map(({ P }) => [P.dynamic || {}]).concat([[{ one: 120, f: 1, lo: 100, centre: 120, hi: 140 }], [{ lo: undefined, hi: 1 }], [{ lo: 0 }]]),
  "snapshot.ownerOf": (b) => codesOf(b).map((c) => [c]),
  "snapshot.isResellAcct": (b) => codesOf(b).map((c) => [c]).concat([[5], [{}]]),
  "snapshot.isPerson": (b) => codesOf(b).map((c) => [c]).concat([[0], [NaN], [[]]]),
  "snapshot.pbPriced": (b) => rowsOf(b).map((r) => [r]),
  "snapshot.markOf": () => [[null], [0], [{ tier: "t1", d: 0.05 }], [{ tier: "", d: 0.05 }], [{ d: "partner" }], [{}]],
  "book-inputs.pricingDiffer": (b, x) => { const of = (r) => ({ salt: { median: r, cards: { a: [1, r] } }, oil: null }); return [[of(1), of(1)], [of(1), of(1 + 1e-9)], [of(1), of(1.1)], [null, of(2)], [of(NaN), of(null)], [{ z: 1, a: 2 }, { a: 2, b: 3 }]].concat(x.books.slice(0, 2).map(({ P, K }) => [{ s: P }, { s: K }])); },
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
export const MODULES = ["pinned", "rid", "expect", "sort", "oneoff", "pricing", "position", "snapshot", "book-inputs", "held", "vault-check", "stages", "apply"];
const load = async (m) => import(pathToFileURL(resolve(REPO, "engine", m + ".mjs")).href);
/* the booking law's exports cross with their context read into plain keys, the engine's own mint and sort said in a word (engine/apply.mjs):
   which argument that is, and how many the export takes */
export const LAW = { "apply.planBatch": 3, "apply.applyBatch": 3, "apply.applyEntry": 2, "apply.applyInto": 4 }, TAKES = { "apply.movesOf": 2 };
/* what stands for a function a caller handed in, by the key it stood under */
export const FUNCTIONS = { nextRid: (rows, prefix) => (n) => prefix + String(900 + n), sortBook: (b) => b, room: () => true, rowKey: (r) => (r && r.rid) || null, pinnedInMaster: (c) => /^CJ4/.test(String(c)) };
/** A call's arguments as the text a recorded call is kept as: JSON, and what JSON cannot say as engine/wasm.mjs says it, an object met again by
 *  its number in the order the brackets open, the list of arguments being 1. */
export function take(args, teller) {
  const met = new Map(), fns = [];
  return teller({ own: (x) => { const n = met.get(x) || 0; if (!n) met.set(x, met.size + 1); return n; }, fn: (f) => { const i = fns.indexOf(f); return i < 0 ? fns.push(f) - 1 : i; } }).say(args);
}
/* a recorded call's text as values again; `named` gives what stands in it by name */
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
/* the arguments of a recorded call as the export is handed them: the law's exports take their context whole, with the mint and the sort it names */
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
/* the round's book, and what the snapshot reads of it, made as test/engine-r2d.mjs makes it */
export async function roundOf(book) {
  const S = (await load("snapshot")).default, P = (await load("position")).default, I = await load("book-inputs"), R = (await load("rules")).default;
  const was = globalThis.SALT_ENGINE;
  globalThis.SALT_ENGINE = "js";
  let C = null;
  const books = [];
  try {
    const B = JSON.parse(JSON.stringify(I.inputsFromBook(book))), last = (book.sales || []).reduce((m, s) => (s && typeof s.date === "string" && s.date > m ? s.date : m), "2026-01-01");
    const now = Date.parse(last.slice(0, 10) + "T04:00:00Z"), c = { B, R, today: I.klToday(Number.isFinite(now) ? now : Date.UTC(2026, 9, 16)), over: null, memo: {}, W: { buyUnits: 0, selfUse: 0, wavgBuy: 0, stockCost: null } };
    C = Object.assign(c, { memo: {}, W: P.walk(S.posInputs(c, "salt")) });
    for (const p of B.prodOrder) try { const mine = { ...C, memo: {} }; books.push({ p, P: S.policy(mine, p), K: S.cost(mine, p) }); } catch { /* a changed book that cannot be priced has no policy to give */ }
  } catch { C = null; } finally { if (was === undefined) delete globalThis.SALT_ENGINE; else globalThis.SALT_ENGINE = was; }
  /* a book is changed by the law, so each call has its own; the context is not, but keeps a memo of its own */
  return Object.assign((what) => (what === "book" ? structuredClone(book) : what === "C" ? (C ? { ...C, memo: {} } : null) : what === "B" ? C && C.B : what === "R" ? R : (book[what] || []).slice()), { C, books });
}

export async function fuzz({ rounds = 200, seed = 20261215, bookFile = resolve(REPO, "ledger", "book.json"), changes = 12, only = "", show = false, most = 10 } = {}) {
  globalThis.SALT_ENGINE = "both";
  globalThis.SALT_ENGINE_STRICT = "1";
  const W = await import(pathToFileURL(resolve(REPO, "engine", "wasm.mjs")).href);
  /* every module that puts an export under the switch: importing it registers its exports */
  const mods = {};
  for (const m of MODULES) mods[m] = await load(m);
  const census = JSON.parse(readFileSync(resolve(REPO, "docs", "engine-port", "census.json"), "utf8"));
  const book = JSON.parse(readFileSync(bookFile, "utf8")), corpus = JSON.parse(readFileSync(CORPUS, "utf8"));
  const missing = [...W.registered.keys()].filter((n) => !RECIPES[n] && !(corpus[n] && corpus[n].length));
  const r = rng(seed), faults = [], back = {};
  let calls = 0, again = 0;
  applied = 0;
  /* a call changes what it is handed, so the call as it was made is written down first, and only where it is to be shown */
  /* the JavaScript body of a damaged call, under a time */
  const timed = (f) => {
    let r;
    globalThis.engineFuzzBody = () => { r = f(); };
    try { runInThisContext("engineFuzzBody()", { timeout: 5000 }); return r; } catch (e) { if (e && e.code === "ERR_SCRIPT_EXECUTION_TIMEOUT") throw Object.assign(new Error("late"), { late: true }); throw e; } finally { delete globalThis.engineFuzzBody; }
  };
  const one = (round, f, args, name) => {
    let text = "";
    if (show) try { text = " CALLED WITH " + take(args, W.teller); } catch { /* not carried: there is no text of it */ }
    calls++;
    try { f(...args); } catch (e) {
      const why = String(e && e.message);
      if (e && e.late) { const k = name + " never comes back in the JavaScript either"; back[k] = (back[k] || 0) + 1; return; }
      if (!/^engine\b/.test(why)) return;
      /* a value no book holds may ask for something of the language the compiled engine leaves to the JavaScript: that is said, and is no
         difference. A call as it was made may not */
      const left = /^engine \S+: (not carried: .*)/s.exec(why);
      if (left && round > 0) { const k = left[1].slice(0, 90); back[k] = (back[k] || 0) + 1; } else faults.push(`round ${round} (seed ${seed}): ${why.slice(0, 400)}${text}`);
    }
  };
  for (let round = 0; round < rounds && faults.length < most; round++) {
    const b = round === 0 ? book : mutateBook(book, census, r, changes), named = await roundOf(b), rows = rowsOf(b);
    for (const [name, { fn }] of W.registered) {
      if (only && !(only instanceof RegExp ? only.test(name) : name.startsWith(only))) continue;
      const [mod, key] = name.split("."), its = mods[mod] && (mods[mod].default && mods[mod].default[key] === fn ? fn : mods[mod][key]);
      if (its !== fn) { faults.push(`${name}: not an export of engine/${mod}.mjs`); continue; }
      if (RECIPES[name]) for (const args of RECIPES[name](b, named)) one(round, fn, args);
      const kept = corpus[name] || [], whole = kept.some((t) => t.includes('"\\u0000='));
      /* the first round makes every recorded call as it was; the others damage some, fewer of those that carry a whole book */
      const some = round === 0 ? kept : whole ? (r.next() < 0.34 ? [r.pick(kept)] : []) : Array.from({ length: Math.min(6, kept.length * 2) }, () => r.pick(kept));
      for (const text of some) {
        const args = recorded(name, text, named, mods, round > 0 ? (a) => { for (let n = 1 + r.int(4); n > 0; n--) damage(r, a, rows); } : null);
        again++;
        W.deep.run = round > 0 ? timed : null;
        try { one(round, fn, args, name); } finally { W.deep.run = null; }
      }
    }
  }
  delete globalThis.SALT_ENGINE;
  delete globalThis.SALT_ENGINE_STRICT;
  return { calls, recorded: again, rounds, seed, changed: applied, registered: [...W.registered.keys()], missing, faults, back };
}

/* THE CORPUS CHOSEN: of every call recorded, the few of each export that answer most differently, the shortest of each kind. A whole book, the
   snapshot's context and a long collection are left out by name ("\u0000=book"), so a call is short and is made on the round's own. */
export async function choose(folders, { each = 5, room = 5000 } = {}) {
  const W = await import(pathToFileURL(resolve(REPO, "engine", "wasm.mjs")).href), all = new Map();
  for (const m of MODULES) await load(m);
  for (const d of folders) for (const f of readdirSync(resolve(d, "seeds"))) {
    const name = f.replace(/-[^-]*\.jsonl$/, ""), mine = all.get(name) || all.set(name, new Set()).get(name);
    for (const line of readFileSync(resolve(d, "seeds", f), "utf8").split("\n")) if (line) mine.add(line);
  }
  const rules = JSON.stringify((await load("rules")).default);
  const short = (x) => {
    const long = (v) => { try { return JSON.stringify(v).length > 4000; } catch { return false; } };
    if (!plain(x) || !long(x)) return x;
    if (Array.isArray(x)) return isRow(x[0]) ? "@@" + ("supplier" in x[0] ? "purchases" : "sales") : x;
    if (Array.isArray(x.prodOrder) && Array.isArray(x.sales)) return "@@B";
    if (JSON.stringify(x) === rules) return "@@R";
    if (Array.isArray(x.sales) && Array.isArray(x.purchases)) return "@@book";
    if (plain(x.B) && plain(x.W)) return "@@C";
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, short(v)]));
  };
  /* written again, so an object that stands in two places is numbered as it now stands */
  const said = (line) => { try { return take(values(line, named).map(short), W.teller).replace(/"@@(\w+)"/g, '"\\u0000=$1"'); } catch { return null; } };
  const book = JSON.parse(readFileSync(resolve(REPO, "test", "fixtures", "book-frozen.json"), "utf8")), named = await roundOf(book), out = {};
  globalThis.SALT_ENGINE = "js";
  for (const [name, { fn }] of [...W.registered].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const kinds = new Map();
    for (const line of all.get(name) || []) {
      const text = said(line);
      if (!text || text.length > room) continue;
      let kind; try { const a = values(text, named), got = fn(...(LAW[name] ? a.slice(0, LAW[name] + 1) : a)); kind = got === null || typeof got !== "object" ? typeof got + String(got).slice(0, 24) : Object.keys(got).join() + JSON.stringify(got).length % 7; } catch (e) { kind = "threw " + String(e && e.message).slice(0, 40); }
      const was = kinds.get(kind);
      if (!was || text.length < was.length) kinds.set(kind, text);
    }
    const kept = [...new Set(kinds.values())].sort((a, b) => a.length - b.length);
    /* the shortest, the longest and what lies evenly between them */
    if (kept.length) out[name] = kept.length <= each ? kept : Array.from({ length: each }, (_, i) => kept[Math.round((i * (kept.length - 1)) / (each - 1))]);
  }
  delete globalThis.SALT_ENGINE;
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes("--corpus")) {
    const out = await choose(process.argv.slice(process.argv.indexOf("--corpus") + 1));
    writeFileSync(CORPUS, "{\n" + Object.entries(out).map(([k, v]) => JSON.stringify(k) + ": [\n" + v.map((t) => " " + JSON.stringify(t)).join(",\n") + "\n]").join(",\n") + "\n}\n");
    console.log(`${Object.keys(out).length} exports, ${Object.values(out).flat().length} calls written to test/fixtures/engine-calls.json`);
    process.exit(0);
  }
  const res = await fuzz({ rounds: Number(arg("--rounds", 200)), seed: Number(arg("--seed", 20261215)), bookFile: resolve(REPO, arg("--book", "ledger/book.json")), only: arg("--only", ""), show: process.argv.includes("--show"), most: Number(arg("--most", 10)) });
  console.log(`${res.calls} calls (${res.recorded} of them recorded ones) over ${res.rounds} books with ${res.changed} values changed (seed ${res.seed}), to ${res.registered.length} exports under the switch`);
  for (const m of res.missing) console.log(`NO CALL FOR ${m}: record a run of the suite and choose the corpus again (the head of this file)`);
  for (const [k, n] of Object.entries(res.back)) console.log(`LEFT TO THE JAVASCRIPT ${n} x ${k}`);
  for (const f of res.faults) console.log("DIFF " + f);
  process.exit(res.missing.length || res.faults.length ? 1 : 0);
}
