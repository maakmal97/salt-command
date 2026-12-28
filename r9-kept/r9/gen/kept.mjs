/* the kept form of one module: keptOf(m, items0, all, js) → its text, as run2.mjs lays it out */
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { spawnSync } from "node:child_process";
import { dress, lay } from "./dress.mjs"; const { Parser, form, Writer, unstand, tablesOf } = await import(process.env.TREE + "/tools/rustform.mjs");
const T = process.env.TREE, ts = createRequire(path.join(T, "package.json"))("typescript");
export const WIDE = 160, FMT = ["+1.97.0", "--edition", "2021", "--config", `max_width=${WIDE},use_small_heuristics=Max,reorder_modules=false,reorder_imports=false`];
const LEAVE = [/^(RUST \(docs\/plan|R[45] of docs\/plan)/, /^S4a: from the position engine, where the drafter/, /^the rule tables, for COST_MIN \(latestCogs\)/, /^SIGNED: for a countdown to a future date/];
const leave = (t) => LEAVE.some((re) => re.test(t));
const MODS = "arrays dates funcs host json objects regex sets text".split(" "), CONSTS = "EMPTY FALSE NAN NULL TRUE UNDEF V".split(" "), MACS = "cat key list obj s spread take val".split(" ");
export const parse = (text) => new Parser(text).file();
export const tables = tablesOf;
export const fmt = (text, p) => { const r = spawnSync("rustfmt", FMT, { input: text, encoding: "utf8", maxBuffer: 1 << 28 }); if (r.status !== 0 || r.stderr) throw new Error(`${p}: rustfmt ${r.status} ${String(r.stderr).slice(0, 600)}`); return r.stdout; };
export function keptOf(m, items0, all, js) {
  const upped = new Set(); let text2, d;
  for (let turn = 0; ; turn++) {
    const items = form(items0, all, m).filter((x) => x.k !== "end"), parts = [], heads = [];
    d = dress(items, js, ts, leave, upped); const w = new Writer(d);
    let was = null, said = "";
    for (const x of items) {
      if (x.k === "doc" || (x.k === "raw" && /^#?!?\[|^use |^\/\//.test(x.t))) { if (/^\/\/!|^use crate|^use std/.test(x.t)) continue; if (/^use super/.test(x.t)) { heads.push(x.t); continue; } }
      if (x.k === "doc") { said = x.t; continue; }
      const t = (said ? said + "\n" : "") + w.item(x); said = ""; if (!t) continue;
      const quiet = (y) => y && ["const", "static", "table"].includes(y.k) && !d.has(y);
      parts.push((was && !(quiet(was) && quiet(x) && !d.gap(x)) ? "\n" : "") + d.over(x) + t + d.after(x)); was = x;
    }
    const body = parts.join("\n"), bare = body.replace(/\/\/.*/g, ""), uses = (y) => new RegExp(`(^|[^\\w:.]|\\.\\.)${y}\\b`, "m").test(bare);
    const mods = MODS.filter((y) => new RegExp(`(^|[^\\w:.]|\\.\\.)${y}::`, "m").test(bare)), consts = CONSTS.filter(uses), js_ = /(^|[^\w:.]|\.\.)js::/m.test(bare), k = /\bk::/.test(bare);
    const has = { obj: /\bobj_\b/, list: /\blis\(/, cat: /\bca\(/, spread: /\bsprd_\(/, take: /\btake_\(/, key: /\bkey!\(/, s: /\bs!\(/, val: /\bval!\(/ }, macs = MACS.filter((x) => has[x].test(bare));
    const text = [
      ...(d.head && d.cs.includes(d.head) ? lay(d.head.lines, WIDE - 4).map((l) => ("//! " + l).trimEnd()) : []), "",
      ...heads, `use crate::rt::{${[...(js_ ? ["self as js"] : []), ...mods, ...(k ? ["words::k"] : []), ...consts].join(", ")}};`, ...(macs.length ? [`use crate::{${macs.join(", ")}};`] : []), ...(/\bCell\b/.test(bare) ? ["use std::cell::Cell;"] : []), "", body, ""].join("\n");
    const laid = unstand(fmt(text, m), w.back).split("\n"), n0 = upped.size, res = [];
    for (const [i, l] of laid.entries()) {
      const g = /^(\s*)(.*?)\s*(\/\/\/?) @@(\d+)@@$/.exec(l); if (!g) { res.push(l); continue; }
      const c = d.cs[+g[4]];
      if (!g[2]) { for (const y of lay(c.lines, WIDE - g[1].length - g[3].length - 1)) res.push((g[1] + g[3] + " " + y).trimEnd()); c.said = (c.said || 0) + 1; continue; }
      const all_ = [...l.matchAll(/@@(\d+)@@/g)].map((y) => +y[1]);
      const whole = l.replace(/\s*\/\/ @@(\d+)@@/g, (y, i) => " // " + d.cs[+i].lines[0]);
      const under = /^(\s*)\/\/ @@/.exec(laid[i + 1] || "");
      if (all_.length > 1 || whole.length > WIDE || (under && under[1].length > g[1].length) || /^[)}\].&|+*/=<>?:-]/.test(g[2])) { all_.forEach((i) => upped.add(i)); res.push(l); continue; }
      res.push(whole); c.said = (c.said || 0) + 1;
    }
    text2 = res.join("\n");
    if (upped.size === n0) break;
    if (turn > 5) throw new Error(m + ": comments that settle nowhere");
  }
  return text2;
}
