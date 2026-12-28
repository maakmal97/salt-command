/* run.mjs <out tree> [steps,…]: the port in its kept form, written beside a copy of the crate */
import fs from "node:fs"; import path from "node:path"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
import { Parser } from "./rs.mjs"; import { form, Writer, unstand, STEPS, tablesOf } from "./form.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), T = process.env.TREE, out = process.argv[2], on = process.argv[3] ? process.argv[3].split(",") : STEPS;
const { generate } = await import("./gen.mjs");
const files = generate((m) => fs.readFileSync(`${T}/engine/${m}.mjs`, "utf8"));
const FMT = ["+stable", "--edition", "2021", "--config", "max_width=160,use_small_heuristics=Max,reorder_modules=false,reorder_imports=false"];
let n = 0;
const read = new Map(), all = new Map();
for (const [p, text] of files) if (p.includes("/port/") && !p.endsWith("/mod.rs")) { const m = path.basename(p, ".rs"), items = new Parser(text).file(); read.set(p, items); all.set(m, tablesOf(items)); }
for (const [p, text] of files) {
  if (!p.includes("/port/") || p.endsWith("/mod.rs")) continue;
  const items = form(read.get(p), on, all, path.basename(p, ".rs")), w = new Writer();
  let said = items.map((x) => w.item(x)).filter(Boolean).join("\n") + "\n";
  if (on.includes("literals")) said = said.replace("use crate::{key, s, val};", "use crate::{cat, key, list, obj, s, spread, take, val};");
  if (on.includes("paths")) said = said.replace("use crate::rt::{self as js, words::k,", "use crate::rt::{self as js, arrays, dates, funcs, host, json, objects, regex, sets, text, words::k,");
  const r = spawnSync("rustfmt", FMT, { input: said, encoding: "utf8", maxBuffer: 1 << 28 });
  if (r.status !== 0 || r.stderr) { fs.writeFileSync("/tmp/bad.rs", said); console.log(p, "rustfmt", r.status, r.stderr.slice(0, 1500)); if (r.status !== 0) process.exit(1); }
  const text2 = unstand(r.stdout, w.back);
  fs.writeFileSync(path.join(out, p), text2); n += text2.split("\n").length;
}
console.log("lines", n);
