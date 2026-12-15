#!/usr/bin/env node
/* tools/engine-fuzz.mjs: R4 OF THE RUST PLAN, BOOKS NOBODY WROTE BY HAND (docs/plan-engine-rust.html; 15 Dec 2026).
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
  const next = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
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
};

export async function fuzz({ rounds = 200, seed = 20261215, bookFile = resolve(REPO, "ledger", "book.json"), changes = 12 } = {}) {
  globalThis.SALT_ENGINE = "both";
  globalThis.SALT_ENGINE_STRICT = "1";
  const W = await import(pathToFileURL(resolve(REPO, "engine", "wasm.mjs")).href);
  /* every module that puts an export under the switch: importing it registers its exports */
  const mods = { "pinned": await import(pathToFileURL(resolve(REPO, "engine", "pinned.mjs")).href) };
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
