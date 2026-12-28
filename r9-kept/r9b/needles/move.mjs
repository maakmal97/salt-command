/* move.mjs <tree> <port dir of the kept tree> <part> <parts> <out.json> [only]: each break of the engine's JavaScript, made there, translated to the kept form, and read
   back as a find and a replace in the Rust that is kept */
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
const [T, PORT, part, parts, out, only] = process.argv.slice(2); process.env.TREE = T;
const G = "/tmp/claude-0/s/256147073536/scratchpad/r9/gen", { generate } = await import(G + "/gen.mjs"), K = await import(G + "/kept.mjs"), { needleOf, hunks } = await import("./needle.mjs");
const { mutate } = await import(pathToFileURL(path.join(T, "tools/section.mjs")).href);
const rs = (m) => m.replace(/-/g, "_"), jsOf = (m) => fs.readFileSync(`${T}/engine/${m}.mjs`, "utf8"), src = new Map();
const files = generate((m) => { const t = jsOf(m); src.set(m, t); return t; }), read = new Map(), all = new Map(), raw = new Map();
for (const [p, text] of files) if (p.includes("/port/") && !p.endsWith("/mod.rs")) { const m = path.basename(p, ".rs"); raw.set(m, text); read.set(m, K.parse(text)); all.set(m, K.tables(read.get(m))); }
const base = new Map(), at = (m) => { if (!base.has(m)) { const text = K.keptOf(m, read.get(m), all, src.get(m.replace(/_/g, "-"))), now = fs.readFileSync(path.join(PORT, m + ".rs"), "utf8"); base.set(m, { text, now, off: hunks(text, now) }); } return base.get(m); };
const list = [];
for (const f of fs.readdirSync(path.join(T, "test")).filter((n) => /mutations\.json$/.test(n)).sort()) JSON.parse(fs.readFileSync(path.join(T, "test", f), "utf8")).forEach((m, i) => {
  const g = /^engine\/(.+)\.mjs$/.exec(m.file || ""); if (g && src.has(g[1]) && g[1] !== "rules") list.push({ manifest: f, i, mod: g[1], ...m });
});
if (process.env.ALTS) { const { ALTS } = await import("./alts.mjs"); for (const m of list) { const a = ALTS.find((x) => x.manifest === m.manifest && x.name === m.name); m.alt = !!a; if (a) Object.assign(m, { find: a.find, replace: a.replace }); } list.splice(0, list.length, ...list.filter((m) => m.alt)); }
const mine = list.filter((m, n) => n % +parts === +part && (!only || (m.manifest + " " + m.name).includes(only))), done = [], t0 = Date.now();
for (const m of mine) {
  const r = { manifest: m.manifest, i: m.i, name: m.name, mod: m.mod, page: m.page, was: { find: m.find, replace: m.replace } };
  try {
    const text = mutate(src.get(m.mod), m), now = generate((x) => (x === m.mod ? text : src.get(x))), off = [];
    for (const [p, t] of now) { if (!p.includes("/port/") || p.endsWith("/mod.rs")) continue; const id = path.basename(p, ".rs"); if (t !== raw.get(id)) off.push([id, t]); }
    if (!off.length) r.how = "nothing";
    else {
      r.edits = [];
      for (const [id, t] of off) {
        const items = K.parse(t), tabs = new Map(all).set(id, K.tables(items)), made = K.keptOf(id, items, tabs, id === rs(m.mod) ? text : src.get(id.replace(/_/g, "-"))), b = at(id);
        r.edits.push({ file: `engine-rs/src/port/${id}.rs`, ...needleOf(b, made) });
      }
      const real = r.edits.filter((e) => e.hunks.length); r.how = !real.length ? "same" : real.length === 1 && real[0].one ? "one" : "many"; r.edits = real;
    }
  } catch (e) { r.how = "refused"; r.why = String(e && e.message).slice(0, 500); }
  done.push(r);
  if (done.length % 10 === 0) fs.writeFileSync(out + ".part", `${done.length} of ${mine.length} in ${((Date.now() - t0) / 1000).toFixed(0)} s\n`);
}
fs.writeFileSync(out, JSON.stringify(done, null, 1));
console.log(`${done.length} breaks in ${((Date.now() - t0) / 1000).toFixed(0)} s: ` + JSON.stringify(done.reduce((a, r) => (a[r.how] = (a[r.how] || 0) + 1, a), {})));
