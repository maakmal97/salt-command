#!/usr/bin/env node
/* tools/words.mjs: EVERY WORD THE ENGINE'S CODE NAMES, IN ONE LIST (engine-rs/src/rt/words.rs).
 *
 * In the crate a key and a word are numbers, known while it compiles (rt/atoms.rs): `k::qty`, `s!("salt")`, a key of `obj!`, a word in quotes in `list!`,
 * `cat!`, `spread!` or `val!`, a name `take!` asks for. One that is not in the list does not compile. This reads them all off the sources and writes the list,
 * so a new word costs one command, and a word nothing names any more goes.
 *
 *   node tools/words.mjs --sync     write engine-rs/src/rt/words.rs; then node tools/wasm.mjs --build
 *   node tools/words.mjs --check    exit 1 where the list is not what the sources name (the gate; it needs no Rust)
 *
 * THE ORDER IS THE NUMBERS. The empty text, then the names every object of the language answers to, so that asking whether a key is one is a comparison
 * (rt/objects.rs); then the sixty-four fields of a row of the book: an object says which keys it has not by a mask of 64 bits, a key's bit being its
 * number's last six, so no two of a row's fields share one and what a row has not is never looked for; then the other keys, then the other words. */
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const LIST = join("engine-rs", "src", "rt", "words.rs");
const INBORN = ["__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__", "__proto__", "constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString", "valueOf"];
const ROW = ("date qty rid total customer cash road cost note deliveredQty deliveredOn amend paidOn handover mod delivery listQty listRM product trip medQty medRM rev cancelled cancelledOn "
  + "settledRM settledKg rebate rebateKg goodwill oneOff auto rewardOf ref refKg given rwdRate rwdStep rwdLoyal defaulted defaultedOn agreedOn coverRM coverUnits settle credit paidSplit "
  + "downstream orderCode loyal status supplier receivedOn receivedQty freight expectedOn inTransit pending undone unpriced waived advanceUnits kind kg").split(" ");
/* the crate's own tests, which no build carries: what they name has to be named by the code already */
const TESTS = new Set(["laws.rs", "rt/random.rs"]);

/* ---- a source as its tokens, a bracket as the list of what stands in it ---- */
const TOKEN = /\s+|\/\/[^\n]*|(r#*"|b?")|(r#[A-Za-z_]\w*|[A-Za-z_]\w*)|('(?:\\(?:x[0-9a-fA-F]{2}|u\{[0-9a-fA-F]+\}|.)|[^\\'])')|('[A-Za-z_]\w*)|(\d[\w.]*?(?=\.\.|[^\w.]|$))|(::|\.\.|=>|[^\s\w])/y;
function tokens(src) {
  const root = [], open = [root];
  for (let i = 0; i < src.length;) {
    if (src.startsWith("/*", i)) { let deep = 1; i += 2; while (deep) { if (src.startsWith("/*", i)) { deep++; i += 2; } else if (src.startsWith("*/", i)) { deep--; i += 2; } else i++; } continue; }
    TOKEN.lastIndex = i;
    const m = TOKEN.exec(src);
    if (!m) throw new Error("words: cannot read on from " + JSON.stringify(src.slice(i, i + 40)));
    i = TOKEN.lastIndex;
    const top = open[open.length - 1];
    if (m[1]) {
      const raw = /^r(#*)"$/.exec(m[1]);
      let to = i;
      if (raw) to = src.indexOf('"' + raw[1], i); else while (src[to] !== '"') to += src[to] === "\\" ? 2 : 1;
      top.push({ text: raw ? src.slice(i, to) : said(src.slice(i, to)) });
      i = to + 1 + (raw ? raw[1].length : 0);
    } else if (m[2]) top.push({ name: m[2].replace(/^r#/, "") });
    else if (m[6] && "([{".includes(m[6])) { const in_ = []; top.push({ in: in_ }); open.push(in_); }
    else if (m[6] && ")]}".includes(m[6])) open.pop();
    else if (m[6]) top.push({ sign: m[6] });
    else if (m[3] || m[4] || m[5]) top.push({ other: true });
  }
  if (open.length !== 1) throw new Error("words: a bracket is left open");
  return root;
}
/* a text as the language reads it out of its quotes */
const said = (s) => s.replace(/\\(?:u\{([0-9a-fA-F]+)\}|x([0-9a-fA-F]{2})|\r?\n\s*|(.))/g, (_, u, x, c) => (u || x ? String.fromCodePoint(parseInt(u || x, 16)) : c === undefined ? "" : { n: "\n", t: "\t", r: "\r", 0: "\0" }[c] ?? c));

/* what stands between a macro's commas */
const parts = (list) => { const out = [[]]; for (const t of list) if (t.sign === ",") out.push([]); else out[out.length - 1].push(t); return out.filter((p) => p.length); };

/** The words and the keys `list` names, added to `found`. */
function read(list, found) {
  const value = (p) => { if (p.length === 1 && p[0].text !== undefined) found.words.add(p[0].text); else read(p, found); };
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    if (t.name === "k" && list[i + 1]?.sign === "::" && list[i + 2]?.name) { found.keys.add(list[i + 2].name); i += 2; continue; }
    if (t.name === "const" && list[i + 6]?.text !== undefined && list[i + 4].name === "str") found.consts.set(list[i + 1].name, list[i + 6].text);
    const its = t.name && list[i + 1]?.sign === "!" ? list[i + 2]?.in : null;
    if (!its) { if (t.in) read(t.in, found); continue; }
    i += 2;
    if (t.name === "key") found.keys.add(its[0].text);
    else if (t.name === "s" && its[0].text === undefined) found.asked.push(its[its.length - 1].name);
    else if (["s", "val", "list", "cat", "spread"].includes(t.name)) parts(its).forEach(value);
    else if (t.name === "obj") for (const p of parts(its)) {
      if (p[0].sign === "..") read(p, found);
      else { if (p[0].name || p[0].text !== undefined) found.keys.add(p[0].name || p[0].text); else read(p[0].in, found); value(p.slice(2)); }
    } else if (t.name === "take") {
      const [of, ...names] = parts(its);
      read(of, found);
      for (const p of names) if (p[0].name) { found.keys.add(p[0].name); const at = p.findIndex((x) => x.sign === "="); if (at > 0) value(p.slice(at + 1)); }
    } else read(its, found);
  }
  return found;
}

/** Every key and word the crate's code names. */
export function named(root = REPO) {
  const src = join(root, "engine-rs", "src"), found = { keys: new Set(ROW), words: new Set(), consts: new Map(), asked: [] };
  const files = ["", "rt", "port"].flatMap((d) => readdirSync(join(src, d)).filter((f) => f.endsWith(".rs")).map((f) => (d ? d + "/" : "") + f)).filter((f) => !TESTS.has(f) && f !== "rt/words.rs");
  for (const f of files) {
    /* a macro's own text names nothing: what it is given does */
    const text = readFileSync(join(src, f), "utf8").replace(/^macro_rules! \w+ \{$[\s\S]*?^\}$/gm, "");
    try { read(tokens(text), found); } catch (e) { throw new Error(`${f}: ${e.message}`); }
  }
  /* the exports: a name stands once, and beside it how many arguments its line reads, since engine/twins.mjs hands over no more */
  const mod = readFileSync(join(src, "port", "mod.rs"), "utf8"), met = new Set();
  for (const [, name, many, line] of mod.slice(mod.indexOf("pub static EXPORTS")).matchAll(/\("([\w-]+\.\w+)", (\d+), (.*)\),$/gm)) {
    const reads = Math.max(0, ...[...line.matchAll(/js::arg\(a, (\d+)\)/g)].map((m) => +m[1] + 1));
    if (met.has(name)) throw new Error(`port/mod.rs: ${name} stands twice among the exports, and the last would answer for both`);
    if (!line.startsWith("crate::hand::") && reads !== +many) throw new Error(`port/mod.rs: ${name} says ${many} arguments and reads ${reads}`);
    met.add(name);
  }
  /* `s!(position::TRIP_RE)`: a constant's text */
  for (const c of found.asked) { if (!found.consts.has(c)) throw new Error("words: no constant text " + c); found.words.add(found.consts.get(c)); }
  return found;
}

const CODE = { '"': '\\"', "\\": "\\\\", "\n": "\\n", "\r": "\\r", "\t": "\\t" };
/* a sign that cannot be told by looking at it is written as its number */
const quoted = (w) => '"' + [...w].map((c) => { const n = c.codePointAt(0); return CODE[c] || (n < 32 || (n > 126 && n < 161) || (n >= 0x2000 && n < 0x2070) || n === 0xfeff ? `\\u{${n.toString(16)}}` : c); }).join("") + '"';
/* a key that is a name, as the language writes it: one it keeps for itself goes behind r# */
const KEPT = new Set("as async await box break const continue dyn else enum extern false final fn for gen if impl in let loop match mod move mut pub ref return static struct trait true try type unsafe use virtual where while yield".split(" "));
const isName = (w) => /^[A-Za-z_]\w*$/.test(w) && w !== "_";

/** The list's file, of what the code names. */
export function listed({ keys, words }) {
  const theirs = [...keys].filter((w) => !INBORN.includes(w) && !ROW.includes(w)).sort(), rest = [...words].filter((w) => !keys.has(w) && w !== "" && !INBORN.includes(w)).sort();
  const all = ["", ...INBORN, ...ROW, ...theirs, ...rest], number = new Map(all.map((w, i) => [w, i]));
  if (number.size !== all.length) throw new Error("words: a word would stand twice, and one word is one number: " + JSON.stringify(all.filter((w, i) => number.get(w) !== i)));
  const order = all.map((w, i) => [Buffer.from(w), i]).sort((a, b) => Buffer.compare(a[0], b[0])).map((x) => x[1]);
  const rows = (xs, n) => { const out = []; for (let i = 0; i < xs.length; i += n) out.push("    " + xs.slice(i, i + n).join(", ") + ","); return out; };
  return ["//! Every key and word the engine's code names, written by tools/words.mjs: a word's place here is its atom's number.", "",
    `pub const WORDS: [&str; ${all.length}] = [`, ...rows(all.map(quoted), 12), "];",
    "/// Their places in the order of their bytes, for the look up while compiling.", `pub static ORDER: [u16; ${all.length}] = [`, ...rows(order.map(String), 24), "];",
    "/// How many of the first are the names every object of the language answers to.", `pub const INBORN: u32 = ${INBORN.length};`,
    "/// The keys that are names.", "#[allow(non_upper_case_globals)]", "pub mod k {", "    use super::super::K;",
    ...[...INBORN.filter((w) => keys.has(w)), ...ROW, ...theirs].filter(isName).map((w) => `    pub const ${KEPT.has(w) ? "r#" : ""}${w}: K = K(${number.get(w)});`), "}", ""].join("\n");
}

/** The list as the sources would have it, written where it is not; whether it was. */
export function sync(root = REPO) {
  const at = join(root, LIST), due = listed(named(root));
  if (readFileSync(at, "utf8").replace(/\r\n/g, "\n") === due) return true;
  writeFileSync(at, due);
  return false;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2];
  if (mode === "--sync") console.log(sync() ? "engine-rs/src/rt/words.rs is what the code names" : "wrote engine-rs/src/rt/words.rs: now node tools/wasm.mjs --build");
  else if (mode === "--check") {
    if (readFileSync(join(REPO, LIST), "utf8").replace(/\r\n/g, "\n") !== listed(named())) { console.error("engine-rs/src/rt/words.rs is not what the engine's code names: node tools/words.mjs --sync, then node tools/wasm.mjs --build"); process.exit(1); }
    console.log("ok: engine-rs/src/rt/words.rs is every word the engine's code names");
  } else { console.error("usage: node tools/words.mjs --sync | --check"); process.exit(2); }
}
