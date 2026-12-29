/* write.mjs <R9a tree> <R9b tree> <out dir of the mover> [--apply]: the breaks the mover said in the Rust, with those said by hand, put into the lists of the kept tree, each where it stands.
   What is left is printed by name. An entry the kept tree holds no more by that name and aim was replaced there already. */
import fs from "node:fs"; import path from "node:path"; import { put, spans } from "./put.mjs"; import { HAND } from "./hand.mjs";
const [A, B, dir] = process.argv.slice(2), apply = process.argv.includes("--apply"), HERE = path.dirname(new URL(import.meta.url).pathname);
const recs = fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)).flatMap((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
const alts = JSON.parse(fs.readFileSync(HERE + "/alts.json", "utf8")), key = (x) => x.manifest + "\u0000" + x.name, over = new Map(alts.map((r) => [key(r), r])), hand = new Map(HAND.map((h) => [key(h), h]));
const extra = ["/more.json", "/rest.json"].filter((f) => fs.existsSync(HERE + f)).flatMap((f) => JSON.parse(fs.readFileSync(HERE + f, "utf8"))), more = new Map(extra.map((h) => [key(h), h]));
const rd = (T, f) => fs.readFileSync(`${T}/test/${f}`, "utf8"), files = new Map(), src = (f) => { if (!files.has(f)) files.set(f, fs.readFileSync(`${B}/${f}`, "utf8")); return files.get(f); };
const times = (t, x) => { let n = 0; for (let i = t.indexOf(x); i >= 0; i = t.indexOf(x, i + 1)) n++; return n; };
const per = new Map(), tally = {}, left = [], count = (k) => { tally[k] = (tally[k] || 0) + 1; };
for (const r0 of recs) {
  const r = over.get(key(r0)) || r0, text = rd(B, r.manifest), list = JSON.parse(text), at = list.findIndex((m) => m.name === r0.name && m.file === `engine/${r0.mod}.mjs` && m.find === r0.was.find);
  if (at < 0) { count("replaced already"); continue; }
  if (times(src(`engine/${r0.mod}.mjs`), r0.was.find) === 1) { count("stands in the face"); continue; }
  const h = hand.get(key(r0)) || more.get(key(r0)); let c = null, how = "";
  if (h && h.gone) { c = null; how = "retired"; } else if (h) { c = { ...(h.to ? { name: h.to } : {}), file: h.file || "master/salt_command.html", find: h.find, replace: h.replace, ...(h.file ? {} : { page: false }), ...(h.note ? { note: h.note } : {}) }; how = "by hand"; }
  else if (r.how === "one") { const e = r.edits[0]; c = { file: e.file, find: e.one.find, replace: e.one.replace }; how = "moved"; }
  else { count("left: " + r.how); left.push(r); continue; }
  if (c) { const n = times(src(c.file), c.find); if (n !== 1 || c.find === c.replace) { count("NOT ONCE"); left.push({ ...r, how: "not once " + n }); continue; } if (!h || h.file) { if (!/^engine-rs\/src\/port\//.test(c.file)) throw new Error(c.file); } }
  count(how); if (!per.has(r.manifest)) per.set(r.manifest, new Map()); per.get(r.manifest).set(at, c);
}
for (const [f, ch] of per) { const t = rd(B, f), now = put(t, ch), l = JSON.parse(now); if (new Set(l.map((m) => m.name)).size !== l.length) throw new Error(f + ": two of one name"); if (apply) fs.writeFileSync(`${B}/test/${f}`, now); }
console.log(JSON.stringify(tally), per.size, "lists", apply ? "written" : "(not written)");
fs.writeFileSync(HERE + "/left.json", JSON.stringify(left, null, 1));
for (const r of left) console.log(`  ${r.how} | ${r.manifest} ${r.i} | ${r.name} | ${(r.why || (r.edits || []).map((e) => e.file.slice(19) + ": " + (e.one ? "one" : (e.why || e.hunks.length + " hunks"))).join("; ")).slice(0, 170)}`);
