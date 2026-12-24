#!/usr/bin/env node
/* tools/engine-fuzz.mjs: R4 OF THE RUST PLAN, BOOKS NOBODY WROTE BY HAND (docs/plan-engine-rust.html).
 *
 * Take the real book, change rows at random within what the census's Data table saw each key hold (a number, text, null, or absent,
 * and the shapes of each), and drive every export under the switch with arguments drawn from the changed book, at both, strict: a
 * difference between the JavaScript and the compiled body throws, and is printed with its round and seed. The suite under both
 * shows that every call a test makes agrees; this shows that calls no test makes agree too. Neither shows that either answer is
 * right (the plan's four proofs).
 *
 *   node tools/engine-fuzz.mjs [--rounds 200] [--seed 20261215] [--book ledger/book.json]
 *
 * An export enters when its group's module is ported: RECIPES names how to draw its arguments from a book. An export registered
 * under the switch with no recipe fails the run, so a module cannot be ported without being fuzzed. */
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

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

const NUMS = [0, -0, 1, -1, 0.5, 2.5, 0.005, 1.005, 12.5, 6.25, 99.995, 1e21, 1e-7, NaN, Infinity, 1234567.891, 0.1 + 0.2];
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

/* how to call each switched export from a book: a list of argument lists. A new export under the switch adds its line here. */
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
};
/* every row of the collections that hold rows */
function rowsOf(b) { return Object.values(b).filter(Array.isArray).flat().filter((x) => x && typeof x === "object" && !Array.isArray(x)); }

export async function fuzz({ rounds = 200, seed = 20261215, bookFile = resolve(REPO, "ledger", "book.json"), changes = 12 } = {}) {
  globalThis.SALT_ENGINE = "both";
  globalThis.SALT_ENGINE_STRICT = "1";
  const W = await import(pathToFileURL(resolve(REPO, "engine", "wasm.mjs")).href);
  /* every module that puts an export under the switch: importing it registers its exports */
  const mods = {};
  for (const m of ["pinned", "rid", "expect", "sort", "oneoff"]) mods[m] = await import(pathToFileURL(resolve(REPO, "engine", m + ".mjs")).href);
  const census = JSON.parse(readFileSync(resolve(REPO, "docs", "engine-port", "census.json"), "utf8"));
  const book = JSON.parse(readFileSync(bookFile, "utf8"));
  const missing = [...W.registered.keys()].filter((n) => !RECIPES[n]);
  const r = rng(seed);
  const faults = [];
  let calls = 0;
  applied = 0;
  for (let round = 0; round < rounds && faults.length < 10; round++) {
    const b = round === 0 ? book : mutateBook(book, census, r, changes);
    for (const name of W.registered.keys()) {
      if (!RECIPES[name]) continue;
      const [mod, fn] = name.split(".");
      const f = mods[mod] && mods[mod][fn];
      if (typeof f !== "function") { faults.push(`${name}: not an export of engine/${mod}.mjs`); continue; }
      for (const args of RECIPES[name](b)) {
        calls++;
        try { f(...args); } catch (e) { if (/^engine /.test(e.message)) faults.push(`round ${round} (seed ${seed}): ${e.message.slice(0, 400)}`); }
      }
    }
  }
  delete globalThis.SALT_ENGINE;
  delete globalThis.SALT_ENGINE_STRICT;
  return { calls, rounds, seed, changed: applied, registered: [...W.registered.keys()], missing, faults };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const res = await fuzz({ rounds: Number(arg("--rounds", 200)), seed: Number(arg("--seed", 20261215)), bookFile: resolve(REPO, arg("--book", "ledger/book.json")) });
  console.log(`${res.calls} calls over ${res.rounds} books with ${res.changed} values changed (seed ${res.seed}), exports under the switch: ${res.registered.join(", ") || "none"}`);
  for (const m of res.missing) console.log(`NO RECIPE ${m}: add it to RECIPES in tools/engine-fuzz.mjs`);
  for (const f of res.faults) console.log("DIFF " + f);
  process.exit(res.missing.length || res.faults.length ? 1 : 0);
}
