/* which section each list of breaks belongs to: by the test module of its name, else by hand. node sections.mjs <tree> [R9a tree for the old aims] */
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
const [T, OLD] = process.argv.slice(2);
const { readSuite, inputs } = await import(pathToFileURL(path.join(T, "tools/suite-split.mjs")).href);
const suite = readSuite(inputs({ own: false }).text), costs = JSON.parse(fs.readFileSync(path.join(T, "test/suite-costs.json"), "utf8"));
export const BY_HAND = {};
const heads = suite.blocks.map((b) => ({ title: b.title, text: b.text, mods: [...b.text.matchAll(/["'`]\.\/([\w./-]+)\.mjs["'`]/g)].map((m) => m[1]) }));
const read = (d, f) => JSON.parse(fs.readFileSync(path.join(d, "test", f), "utf8"));
const out = [];
for (const f of fs.readdirSync(path.join(OLD || T, "test")).filter((n) => /mutations\.json$/.test(n)).sort()) {
  const l = read(OLD || T, f), aim = l.filter((m) => /^engine\/.+\.mjs$/.test(m.file || "") && !/engine\/(rules|qr|geo|names|wasm|twins|look|tally|links|device|measure|backup-open|stmt-seal)\.mjs$/.test(m.file));
  if (!aim.length) continue;
  const name = f.replace(/[.-]mutations\.json$/, ""), hit = heads.filter((h) => h.mods.includes(name)), named = heads.filter((h) => h.text.includes(f));
  out.push({ list: f, n: aim.length, of: l.length, titles: (hit.length ? hit : named).map((h) => h.title), cost: (hit.length ? hit : named).map((h) => costs[h.title]), secs: [...new Set(aim.map((m) => m.section).filter(Boolean))] });
}
console.log(out.length, "lists,", out.reduce((a, x) => a + x.n, 0), "breaks");
const odd = out.filter((x) => x.titles.length !== 1); for (const o of odd) console.log("  by hand:", o.list, o.n, JSON.stringify(o.titles.map((t) => t.slice(0, 70))), JSON.stringify(o.secs));
let s = 0; for (const o of out) s += o.n * ((o.cost[0] || 5)); console.log("the sections' own time, one at a time:", s.toFixed(0), "s");
fs.writeFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), "sections.json"), JSON.stringify(out, null, 1));
for (const o of out.sort((a, b) => b.n * (b.cost[0] || 5) - a.n * (a.cost[0] || 5)).slice(0, 25)) console.log(String(o.n).padStart(4), String(o.cost[0]).padStart(6), o.list, "|", (o.titles[0] || "").slice(0, 80));
