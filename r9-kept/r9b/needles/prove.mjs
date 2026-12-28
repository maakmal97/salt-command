/* prove.mjs <tree> <out dir> <jobs> [--only word] [--again] [--road]: each break that stands on the crate or its tables, with --road on the way to it too, run by its own section, list by list; a line each in <out dir>/state.json. Those already red are not
   run again unless their text moved. The section of a list is sections.json's, else SECTIONS below (by the entry's name where one list has two). */
import fs from "node:fs"; import path from "node:path"; import { spawn } from "node:child_process"; import { createHash } from "node:crypto";
const [T, OUT, JOBS] = process.argv.slice(2), opt = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; }, only = opt("--only"), HERE = path.dirname(new URL(import.meta.url).pathname);
fs.mkdirSync(OUT, { recursive: true }); const S = path.join(OUT, "state.json"), state = fs.existsSync(S) ? JSON.parse(fs.readFileSync(S, "utf8")) : {}, map = new Map(JSON.parse(fs.readFileSync(HERE + "/sections.json", "utf8")).map((x) => [x.list, x]));
export const SECTIONS = {
  "appointment-mutations.json": () => "Counter existing-customer appointment: selector",
  "cover-mapping.mutations.json": () => "Cover mapping: finite horizon",
  "fold-dependency.mutations.json": () => "Counter confirmed Add ID selectability and dependent fold",
  "fold-payfault.mutations.json": () => "Paid twice (s210)",
  "book-open.mutations.json": () => "Flour, the sixth book",
  "engine-hold.mutations.json": () => "Rust R8:",
  "held-memo.mutations.json": () => "W1-S1 part 2: a bare recompute()",
  "engine-page.mutations.json": () => "R7: the Desk's page",
  "engine-r3.mutations.json": () => "Rust R3:",
  "engine-r4.mutations.json": () => "Rust R4:",
  "engine-r5.mutations.json": () => "Rust R5:",
  "engine-road.mutations.json": () => "Rust R7 and R8:",
  "engine-rules.mutations.json": () => "S1c-i: the pricing rule tables",
  "engine-twin.mutations.json": () => "Rust R6 to R8:",
  "engine-wasm.mutations.json": () => "Rust R0:",
  "gas-prep-books.mutations.json": () => "Gas is the fifth book",
  "perf-cost-stack.mutations.json": () => "Perf: one render builds a book's cost stack",
  "perf-drift.mutations.json": () => "Perf: one render reads each customer's drift",
  "perf-tier-row.mutations.json": () => "Perf: one render builds a card's tier row",
  "rice-variants.mutations.json": () => "A book may have variants, rice's",
  "engine-r2a.mutations.json": () => "Rust R2 (a)",
  "engine-r2b.mutations.json": () => "Rust R2 (b)",
  "engine-r2c.mutations.json": () => "Rust R2 (c)",
  "engine-r2d.mutations.json": () => "Rust R2 (d)",
  "maker-registration.mutations.json": () => "Counter confirmed Add ID selectability and dependent fold",
  "order-follows-row.mutations.json": () => "Fix 3: an order follows its row",
  "order-key-clash-fix3.mutations.json": () => "Fix 3: an order follows its row",
  "price-levels-gone.mutations.json": () => "The five price levels are gone",
  "repl-transit.mutations.json": () => "Pricing \u2014 each book prices off its own quote",
  "stock-light-four.mutations.json": () => "F4: the restock light, green while the shelf covers",
};
/* the crate, its tables, and with --road the way to it too: the faces, the loader, the link and what writes the page's block */
const OURS = process.argv.includes("--road") ? /^(?:engine-rs\/|engine\/(?:rules|twins|wasm|pinned|rid|sort|expect|oneoff|pricing|position|snapshot|book-inputs|held|vault-check|stages|apply)\.mjs$|tools\/engine(?:-page)?\.mjs$)/ : /^(?:engine-rs\/|engine\/rules\.mjs$)/;
const WHOLE = process.argv.includes("--road") ? /^(?:engine-(?!crate|rules|snapshot|stages)|held-memo|extract-held|perf-(?:cost-stack|drift|tier-row))/ : /^$/;   /* the engine's own lists, whatever file they break */
const id = (m) => createHash("sha256").update([m.file, m.find, m.replace, String(m.page)].join("\u0000")).digest("hex").slice(0, 12), jobs = new Map(), GROUP = new Map();
for (const f of fs.readdirSync(T + "/test").filter((n) => /mutations\.json$/.test(n)).sort()) {
  if (/^engine-crate/.test(f)) continue;
  for (const m of JSON.parse(fs.readFileSync(`${T}/test/${f}`, "utf8"))) {
    if (!OURS.test(m.file || "") && !WHOLE.test(f)) continue; if (only && !(f + " " + m.name).includes(only)) continue;
    const k = f + "\u0000" + m.name, was = state[k]; if (was && was.id === id(m) && was.how === "red" && !process.argv.includes("--again")) continue;
    const sec = m.section || (SECTIONS[f] ? SECTIONS[f](m) : (map.get(f) || { titles: [] }).titles[0]); if (!sec) { console.log("no section for", f, m.name); continue; }
    const g = f + "\u0000" + sec; if (!jobs.has(g)) jobs.set(g, []); jobs.get(g).push(m);
  }
}
const cost = JSON.parse(fs.readFileSync(T + "/test/suite-costs.json", "utf8")), long = [...jobs].map(([g, l]) => { const [f, sec] = g.split("\u0000"), t = Object.keys(cost).find((x) => x.startsWith(sec)); return { f, sec, l, ms: (cost[t] || 5000) * l.length }; }).sort((a, b) => a.ms - b.ms);
console.log(long.length, "runs,", long.reduce((a, x) => a + x.l.length, 0), "breaks,", (long.reduce((a, x) => a + x.ms, 0) / 1000).toFixed(0), "s of sections"); if (process.argv.includes("--plan")) process.exit(0);
const done = fs.createWriteStream(path.join(OUT, "done.txt"), { flags: "a" }); let n = 0;
for (const { f, sec, l } of long) {
  const file = path.join(OUT, `${String(++n).padStart(3, "0")}-${f.replace(/[.-]mutations\.json$/, "")}`), t0 = Date.now(); fs.writeFileSync(file + ".json", JSON.stringify(l, null, 1));
  const text = await new Promise((ok) => { const env = { ...process.env, SALT_ENGINE_STRICT: "1" }; delete env.SALT_ENGINE; const p = spawn("node", ["tools/section.mjs", sec, "--mutations", file + ".json", "--jobs", JOBS], { cwd: T, env }); let b = ""; p.stdout.on("data", (d) => (b += d)); p.stderr.on("data", (d) => (b += d)); p.on("close", () => ok(b)); });
  fs.writeFileSync(file + ".log", text); const L = text.split("\n"), seen = { red: 0, UNNOTICED: 0, crashed: 0, nothing: 0 };
  for (const m of l) { const line = L.find((x) => ["red      ", "UNNOTICED", "crashed  "].some((s) => x.startsWith(s + " " + m.name + ": "))), how = line ? line.slice(0, 9).trim() : "nothing"; seen[how]++; state[f + "\u0000" + m.name] = { id: id(m), how, sec, line: (line || "").slice(0, 300) }; }
  fs.writeFileSync(S, JSON.stringify(state, null, 1)); done.write(`${f} | ${sec.slice(0, 60)} | ${JSON.stringify(seen)} | ${((Date.now() - t0) / 1000).toFixed(0)} s\n`);
}
done.write("END\n");
