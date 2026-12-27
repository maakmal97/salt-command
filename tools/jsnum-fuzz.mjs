#!/usr/bin/env node
/* tools/jsnum-fuzz.mjs: R3 OF THE RUST PLAN, THE FOUNDATIONS AGAINST NODE (docs/plan-engine-rust.html).
 *
 * The compiled engine's figures, dates, text and JSON, through the one loader, against the language itself, on values from a fixed seed:
 * every tie at two, three and four places (and at nought and one), money at two places, quantities at four, random bit patterns
 * (subnormals, the largest and smallest numbers, -0, NaN, the infinities), number text as unary plus reads it, the date forms and their
 * edges, and string order with characters above U+FFFF. Each is the very function the port runs (engine-rs/src/lib.rs). No difference is
 * allowed: one is printed with its input and the run fails. A power and a logarithm are the host's own, asked across the boundary
 * (engine/twins.mjs), so there is none of the crate's to hold: what the Workers' runtime says of them is tools/engine-workerd.mjs's to ask.
 *
 *   node tools/jsnum-fuzz.mjs [--n 10000000] [--seed 20261215]
 *
 * Also the round trip: every version of ledger/book.json in git history, and every fixture book, read by the crate and written again,
 * against JSON.stringify of JSON.parse of the same text (--books, with --n 0 for the books alone). */
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { engine } from "../engine/wasm.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const N = Number(arg("--n", 10_000_000)), SEED = Number(arg("--seed", 20261215));
const BOOKS = process.argv.includes("--books");

const e = engine();
const enc = new TextEncoder(), dec = new TextDecoder();
const out = (len) => (len < 0 ? null : dec.decode(new Uint8Array(e.memory.buffer, e.salt_answer(), len)));
function withText(s, fn) { const b = enc.encode(s), p = e.salt_alloc(b.length); new Uint8Array(e.memory.buffer, p, b.length).set(b); try { return fn(p, b.length); } finally { e.salt_free(p, b.length); } }
function withTwo(a, b, fn) { return withText(a, (pa, la) => withText(b, (pb, lb) => fn(pa, la, pb, lb))); }

/* xorshift128+, so a seed names a run exactly */
let s0 = BigInt(SEED) | 1n, s1 = 0x9E3779B97F4A7C15n;
const M64 = (1n << 64n) - 1n;
function next64() { let x = s0; const y = s1; s0 = y; x ^= (x << 23n) & M64; s1 = x ^ y ^ (x >> 17n) ^ (y >> 26n); return (s1 + y) & M64; }
const u32 = () => Number(next64() >> 32n);
const rnd = () => u32() / 2 ** 32;
const int = (n) => Math.floor(rnd() * n);
const bitsView = new DataView(new ArrayBuffer(8));
const fromBits = () => { bitsView.setBigUint64(0, next64()); return bitsView.getFloat64(0); };
const same = (a, b) => Object.is(a, b) || (Number.isNaN(a) && Number.isNaN(b));

const tally = {}, faults = [];
function check(kind, input, js, rs) {
  tally[kind] = (tally[kind] || 0) + 1;
  const ok = typeof js === "number" ? same(js, rs) : js === rs;
  if (!ok && faults.length < 40) faults.push(`${kind} ${JSON.stringify(input)}: Node ${String(js)}${Object.is(js, -0) ? " (-0)" : ""}, Rust ${String(rs)}${Object.is(rs, -0) ? " (-0)" : ""}`);
  if (!ok) tally[kind + " DIFFERS"] = (tally[kind + " DIFFERS"] || 0) + 1;
}

/* the values: one shape drawn per step */
function aNumber() {
  switch (int(10)) {
    case 0: return fromBits();
    case 1: { const f = 2 + int(3); return (int(2e6) - 1e6) / 10 ** f + (int(2) ? 0.5 : -0.5) / 10 ** f; }   // near a tie at f places
    case 2: { const p = 1 + int(14); return (int(2 ** 20) - 2 ** 19) / 2 ** p; }                         // dyadic: exact ties
    case 3: return Math.round((rnd() * 2e5 - 1e5) * 100) / 100;                                          // money at two places
    case 4: return Math.round(rnd() * 1e5 * 1e4) / 1e4;                                                 // quantity at four
    case 5: return (rnd() * 2 - 1) * 10 ** (int(60) - 30);
    case 6: return [0, -0, NaN, Infinity, -Infinity, Number.MAX_VALUE, -Number.MAX_VALUE, Number.MIN_VALUE, 5e-324, 1e21, 1e21 - 65536, 1e21 - 131072, 1e-7, 1.5e-7, 1e-6, 0.1, 0.2, 0.3, 1.005, 2.675, 1.45, 8.345, 0.5, 1.5, 2.5, -2.5, -0.5][int(27)];
    case 7: return int(2e9) - 1e9;
    case 8: return (int(2e7) - 1e7) * 0.005;
    default: return rnd() * 1000 * (int(2) ? 1 : -1);
  }
}
const WS = [" ", "\t", "\n", "\r", "\u000b", "\u000c", " ", "﻿", " ", " ", " ", " ", " ", " ", " ", "　", "᠎", "​", "\u0085"];
function aText() {
  const x = aNumber();
  const forms = [() => String(x), () => x.toFixed(int(6)), () => x.toExponential(int(8)), () => "0x" + Math.abs(Math.trunc(x)).toString(16),
    () => "0b" + Math.abs(Math.trunc(x) % 1e6).toString(2), () => "0o" + Math.abs(Math.trunc(x) % 1e9).toString(8), () => "0x" + "f".repeat(14 + int(20)),
    () => ["", " ", "Infinity", "-Infinity", "+Infinity", "infinity", "NaN", "inf", ".", "-", "+", "e5", "1e", "1e+", ".5", "5.", "+.5", "-.5e-3", "1_000", "0x", "-0x10", "+0x10", "0X1A", "00012", "1.2.3", "１２"][int(26)],
    () => WS[int(WS.length)] + String(x) + WS[int(WS.length)], () => String(int(1e6)) + "." + String(int(1e6)) + "e" + (int(40) - 20)];
  return forms[int(forms.length)]();
}
function aDate() {
  const y = int(10) === 0 ? int(275761) * (int(2) ? 1 : -1) : 1970 + int(80);
  const p2 = (v) => String(v).padStart(2, "0");
  const year = y >= 0 && y <= 9999 && int(5) ? String(y).padStart(4, "0") : (y < 0 ? "-" : "+") + String(Math.abs(y)).padStart(6, "0");
  let s = year;
  const depth = int(6);
  if (depth >= 1) s += "-" + p2(int(14));
  if (depth >= 2) s += "-" + p2(int(33));
  if (depth >= 3) s += (int(10) ? "T" : "t") + p2(int(26)) + ":" + p2(int(61));
  if (depth >= 4) s += ":" + p2(int(61)) + (int(2) ? "." + String(int(10 ** (1 + int(6)))) : "");
  if (depth >= 3 && int(3)) s += [() => "Z", () => "z", () => (int(2) ? "+" : "-") + p2(int(25)) + ":" + p2(int(61)), () => ""][int(4)]();
  if (int(40) === 0) s = ["Dec 15 2026", "2026-12-15 10:00Z", "2026/12/15", "", "x", "2026-1-5", "20261215", "2026-12-15T10Z"][int(8)];
  return s;
}
const CH = ["a", "b", "Z", "0", "é", "", "｡", "\u{1F600}", "\u{10000}", "-", " ", "ß", "￿"];
const aString = () => Array.from({ length: int(5) }, () => CH[int(CH.length)]).join("");

const KEYS = ["0", "1", "2", "10", "9", "01", "-1", "1.5", String(2 ** 32 - 2), String(2 ** 32 - 1), "a", "b", "__proto__", "", "é", "\u2028", "id", "qty"];
function aJson(d) {
  const r = int(d > 2 ? 4 : 7);
  if (r === 0) { const x = aNumber(); return Number.isFinite(x) ? JSON.stringify(x) : (int(2) ? "1e400" : "-0.0"); }
  if (r === 1) return JSON.stringify(aString() + (int(4) ? "" : "\u0001\n\"\\"));
  if (r === 2) return ["null", "true", "false", "0", "-0", "1E2", "0.10", "123456789".repeat(3)][int(8)];
  if (r === 3) return JSON.stringify(aText());
  if (r === 4) return "[" + Array.from({ length: int(4) }, () => aJson(d + 1)).join(",") + "]";
  return "{" + Array.from({ length: int(6) }, () => JSON.stringify(KEYS[int(KEYS.length)]) + (int(3) ? ":" : " : ") + aJson(d + 1)).join(",") + "}";
}
const t0 = Date.now();
for (let i = 0; i < N; i++) {
  const k = i % 10;
  if (k === 0 || k === 1) {
    const x = aNumber(), f = k === 0 ? 2 + int(3) : int(21);
    check("toFixed", [x, f], x.toFixed(f), out(e.salt_to_fixed(x, f)));
    check("+toFixed", [x, f], +x.toFixed(f), e.salt_fix(x, f));
  } else if (k === 2) { const x = aNumber(); check("String", x, String(x), out(e.salt_num_text(x))); }
  else if (k === 3) { const s = aText(); check("unary plus", s, +s, withText(s, (p, l) => e.salt_text_num(p, l))); }
  else if (k === 4) { const x = aNumber(); check("Math.round", x, Math.round(x), e.salt_round(x)); }
  else if (k === 5) { const a = aNumber(), b = int(4) ? aNumber() : (int(2) ? 0 : -0); check("Math.max", [a, b], Math.max(a, b), e.salt_max(a, b)); check("Math.min", [a, b], Math.min(a, b), e.salt_min(a, b)); }
  else if (k === 6 || k === 7) { const x = aNumber(); check("Math.round of a tenth", x, Math.round(x / 10), e.salt_round(x / 10)); }
  else if (k === 8) {
    const s = aDate();
    check("Date.parse", s, Date.parse(s), withText(s, (p, l) => e.salt_date_parse(p, l)));
    const t = int(2) ? (Date.parse(s) || 0) + int(1e9) : (rnd() * 2 - 1) * 8.7e15;
    let js; try { js = new Date(t).toISOString(); } catch { js = null; }
    check("toISOString", t, js, out(e.salt_to_iso(t)));
  } else if (i % 20 === 9) {
    /* objects whose keys mix array indexes, near-indexes and words, numbers of every shape, nested */
    const t = aJson(0);
    check("JSON round trip", t, JSON.stringify(JSON.parse(t)), withText(t, (p, l) => out(e.salt_json(p, l))));
  } else {
    const a = aString(), b = aString();
    check("string order", [a, b], a < b ? -1 : a > b ? 1 : 0, withTwo(a, b, (pa, la, pb, lb) => e.salt_cmp(pa, la, pb, lb)));
  }
}
/* the ties, every one: odd m below 2^12 times 2^-90 to 2^90, and every power of two with its next three neighbours, where the shortest
   text has two candidates at the same distance (V8 takes the even one, but for 2^-24; jsnum.rs says why). Fixed, not drawn. */
if (N) {
  const dv = new DataView(new ArrayBuffer(8));
  const tie = (x) => check("String at a tie", x, String(x), out(e.salt_num_text(x)));
  for (let m = 1; m < 4096; m += 2) for (let k = -90; k <= 90; k++) tie(m * 2 ** k);
  for (let ex = 0; ex < 2047; ex++) for (const fr of [0n, 1n, 2n, 3n]) { dv.setBigUint64(0, (BigInt(ex) << 52n) | fr); tie(dv.getFloat64(0)); }
}
const ms = Date.now() - t0;
if (N) console.log(`${N} values, seed ${SEED}, ${(ms / 1000).toFixed(1)} s, TZ ${process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone}`);

if (BOOKS) {
  /* every blob either path has held, in any branch: the book and the frozen fixture the suite reads */
  const blobs = execFileSync("git", ["log", "--all", "--format=", "--raw", "--no-abbrev", "--", "ledger/book.json", "test/fixtures/book-frozen.json"], { cwd: REPO, encoding: "utf8", maxBuffer: 1 << 28 })
    .split("\n").map((l) => l.split(/\s+/)[3]).filter((h) => h && !/^0+$/.test(h));
  const shas = [...new Set(blobs)];
  if (execFileSync("git", ["rev-parse", "--is-shallow-repository"], { cwd: REPO, encoding: "utf8" }).trim() === "true") console.log("warning: a shallow clone holds only part of the history; git fetch --unshallow first");
  let agree = 0, refused = 0;
  const books = shas.map((h) => ({ name: "blob " + h.slice(0, 8), text: () => execFileSync("git", ["cat-file", "-p", h], { cwd: REPO, encoding: "utf8", maxBuffer: 1 << 28 }) }));
  for (const f of ["test/fixtures/book-frozen.json", "ledger/book.json"]) if (existsSync(resolve(REPO, f))) books.push({ name: f + " (working tree)", text: () => readFileSync(resolve(REPO, f), "utf8") });
  for (const b of books) {
    const text = b.text();
    let js; try { js = JSON.stringify(JSON.parse(text)); } catch { js = null; }
    const rs = withText(text, (p, l) => out(e.salt_json(p, l)));
    tally["book round trip"] = (tally["book round trip"] || 0) + 1;
    if (rs === null) { refused++; if (faults.length < 40) faults.push(`book ${b.name}: the crate refused it`); continue; }
    if (rs === js) agree++; else if (faults.length < 40) { let i = 0; while (rs[i] === js[i]) i++; faults.push(`book ${b.name}: differs at byte ${i}: Node ${JSON.stringify(js.slice(i, i + 60))}, Rust ${JSON.stringify(rs.slice(i, i + 60))}`); }
  }
  console.log(`books: ${books.length} (${shas.length} in git history), ${agree} written back as JSON.stringify writes them, ${refused} refused`);
  if (agree !== books.length) tally["book round trip DIFFERS"] = books.length - agree;
}
for (const [k, v] of Object.entries(tally).sort()) console.log(`  ${k}: ${v}`);
for (const f of faults) console.log("DIFF " + f);
process.exit(Object.keys(tally).some((k) => k.endsWith("DIFFERS")) ? 1 : 0);
