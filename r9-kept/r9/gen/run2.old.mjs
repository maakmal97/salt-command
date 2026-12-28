/* run2.mjs <out tree>: the port as it is to be kept: laid out by rustfmt, every comment and empty line of the JavaScript's with it */
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { spawnSync } from "node:child_process";
import { Parser } from "./rs.mjs"; import { form, Writer, unstand, STEPS, tablesOf } from "./form.mjs"; import { dress, lay } from "./dress.mjs";
const T = process.env.TREE, out = process.argv[2], ts = createRequire(path.join(T, "package.json"))("typescript");
const { generate } = await import("./gen.mjs");
const src = (m) => fs.readFileSync(`${T}/engine/${m}.mjs`, "utf8"), files = generate(src);
const WIDE = 160, FMT = ["+1.97.0", "--edition", "2021", "--config", `max_width=${WIDE},use_small_heuristics=Max,reorder_modules=false,reorder_imports=false`];
/* what goes with the thing it speaks of: the switch, an import, what no longer stands */
const LEAVE = [/^(RUST \(docs\/plan|R[45] of docs\/plan)/, /^S4a: from the position engine, where the drafter/, /^the rule tables, for COST_MIN \(latestCogs\)/, /^SIGNED: for a countdown to a future date/];
const leave = (t) => LEAVE.some((re) => re.test(t));
const read = new Map(), all = new Map(), MODS = "arrays dates funcs host json objects regex sets text".split(" "), CONSTS = "EMPTY FALSE NAN NULL TRUE UNDEF V".split(" "), MACS = "cat key list obj s spread take val".split(" ");
for (const [p, text] of files) if (p.includes("/port/") && !p.endsWith("/mod.rs")) { const m = path.basename(p, ".rs"), items = new Parser(text).file(); read.set(p, items); all.set(m, tablesOf(items)); }
const fmt = (text, p) => { const r = spawnSync("rustfmt", FMT, { input: text, encoding: "utf8", maxBuffer: 1 << 28 }); if (r.status !== 0 || r.stderr) { fs.writeFileSync(`${out}/bad.rs`, text); console.log(p, "rustfmt", r.status, r.stderr.slice(0, 2500)); if (r.status !== 0) process.exit(1); } return r.stdout; };
let lines = 0, total = 0, lost = 0, twice = 0;
for (const [p, items0] of read) {
  const m = path.basename(p, ".rs"), js = src(m.replace(/_/g, "-")), upped = new Set();
  let text2, d;
  for (let turn = 0; ; turn++) {
    const items = form(items0, STEPS, all, m).filter((x) => x.k !== "end"), parts = [], heads = [];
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
    const laid = unstand(fmt(text, p), w.back).split("\n"), n0 = upped.size, res = [];
    for (const [i, l] of laid.entries()) {
      const g = /^(\s*)(.*?)\s*(\/\/\/?) @@(\d+)@@$/.exec(l); if (!g) { res.push(l); continue; }
      const c = d.cs[+g[4]];
      if (!g[2]) { for (const y of lay(c.lines, WIDE - g[1].length - g[3].length - 1)) res.push((g[1] + g[3] + " " + y).trimEnd()); c.said = (c.said || 0) + 1; continue; }
      const all_ = [...l.matchAll(/@@(\d+)@@/g)].map((y) => +y[1]);   /* one line, one comment or more */
      const whole = l.replace(/\s*\/\/ @@(\d+)@@/g, (y, i) => " // " + d.cs[+i].lines[0]);
      const under = /^(\s*)\/\/ @@/.exec(laid[i + 1] || "");   /* rustfmt takes a comment under it for its second line */
      if (all_.length > 1 || whole.length > WIDE || (under && under[1].length > g[1].length) || /^[)}\].&|+*/=<>?:-]/.test(g[2])) { all_.forEach((i) => upped.add(i)); res.push(l); continue; }
      res.push(whole); c.said = (c.said || 0) + 1;
    }
    text2 = res.join("\n");
    if (upped.size === n0) break;
    if (turn > 5) throw new Error(m + ": comments that settle nowhere");
  }
  for (const c of d.cs) { total++; if (c === d.head) continue; if (!c.said && !d.dropped.includes(c)) { lost++; console.log(`${m}: not carried: ${c.lines.join(" ").slice(0, 150)}`); } if (c.said > 1) { twice++; console.log(`${m}: said twice: ${c.lines.join(" ").slice(0, 150)}`); } }
  if (process.env.SEE) { for (const c of d.dropped) console.log(`${m}: left out: ${c.lines.join(" ").slice(0, 150)}`); for (const [w, l] of [["moved on", d.moved], ["lifted", d.lifted]]) for (const c of l) console.log(`${m} ${w}: ${js.slice(c.s, c.e).replace(/\s+/g, " ").slice(0, 110)}  ==>  ${js.slice(c.e, c.e + 90).replace(/\s+/g, " ")}`); }
  const again = fmt(text2, p);
  if (again !== text2) { fs.writeFileSync(path.join(out, p + ".again"), again); console.log(`${m}: not steady under a second rustfmt`); }
  fs.writeFileSync(path.join(out, p), text2); lines += text2.split("\n").length;
}
console.log({ lines, comments: total, lost, twice });
