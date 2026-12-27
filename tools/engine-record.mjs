/* tools/engine-record.mjs: THE CALLS A RUN MAKES, KEPT (docs/plan-engine-rust.html, R4). Preloaded into every process of a run at both by
 * `npm run test:both -- --record <folder>`: some sixty different calls of each export are written to <folder>/seeds, a call's arguments a line,
 * for `node tools/engine-fuzz.mjs --corpus <folder>` to choose from; every difference is written to <folder>/told-<pid>.jsonl with the call that
 * shows it and nothing is thrown, so one run finds them all; and <folder>/calls-<pid>.json counts the calls compared.
 *
 *   node tools/engine-record.mjs <folder>            what a run told: the calls compared, and each shape of difference once
 *   node tools/engine-record.mjs --page <folder>     the calls the Desk's own pages make, one visit to each place: what no test calls */
import { appendFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { take } from "./engine-fuzz.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), ".."), OUT = process.env.ENGINE_RECORD;
const line = (t) => t.replace(/\n/g, "\\n") + "\n";
/* which calls of an export are kept: different ones, few of the largest */
const keeper = () => { const kept = new Map(); return (name, text) => { const m = kept.get(name) || kept.set(name, { ids: new Set(), big: 0 }).get(name); if (m.ids.size >= 60 || (text.length > 60000 && m.big >= 3)) return false;
  const id = createHash("sha1").update(text).digest("hex").slice(0, 12); if (m.ids.has(id)) return false; m.ids.add(id); if (text.length > 60000) m.big++; return true; }; };

if (OUT && process.env.SALT_ENGINE === "both") {
  const { deep, teller } = await import(pathToFileURL(resolve(REPO, "engine", "wasm.mjs")).href), keep = keeper(), seen = new Map(), calls = new Map();
  let now = null;   // the call being compared, as text
  mkdirSync(resolve(OUT, "seeds"), { recursive: true });
  deep.told = (name, why) => {
    const k = name + "|" + why.slice(0, 60), n = (seen.get(k) || 0) + 1;
    seen.set(k, n);
    if (n <= 3) appendFileSync(resolve(OUT, `told-${process.pid}.jsonl`), JSON.stringify({ name, why: why.slice(0, 3000), text: now && now.length < 4e6 ? now : null, by: new Error().stack.split("\n").slice(4, 9).map((x) => x.trim()) }) + "\n");
  };
  deep.call = (name, args) => { calls.set(name, (calls.get(name) || 0) + 1); now = take(args, teller); if (keep(name, now)) appendFileSync(resolve(OUT, "seeds", `${name}-${process.pid}.jsonl`), line(now)); };
  process.on("exit", () => { try { writeFileSync(resolve(OUT, `calls-${process.pid}.json`), JSON.stringify([...calls])); } catch { /* the run's own result stands */ } });
}

/** What the runs in `folder` compared, and what differed: `{ calls, exports, shapes: [{ name, why, n }] }`. */
export function told(folder) {
  const names = new Set(), shapes = new Map();
  let calls = 0;
  for (const f of readdirSync(folder)) {
    if (/^calls-\d+\.json$/.test(f)) for (const [n, c] of JSON.parse(readFileSync(resolve(folder, f), "utf8"))) { calls += c; names.add(n); }
    if (/^told-\d+\.jsonl$/.test(f)) for (const l of readFileSync(resolve(folder, f), "utf8").split("\n").filter(Boolean)) { const d = JSON.parse(l), k = d.name + d.why.slice(0, 1200), e = shapes.get(k) || { name: d.name, why: d.why, n: 0 }; e.n++; shapes.set(k, e); }
  }
  return { calls, exports: names.size, shapes: [...shapes.values()].sort((a, b) => b.n - a.n) };
}

/* the page's own calls, read off the engines as its script holds them */
async function page(folder) {
  const { openMaster } = await import("./payload.mjs"), { teller } = await import("../engine/wasm.mjs"), keep = keeper(), calls = new Map();
  mkdirSync(resolve(folder, "seeds"), { recursive: true });
  const { w } = await openMaster(resolve(REPO, "master", "salt_command.html"), { before(win) {
    win.__wrap = (mod, engine) => { for (const k of Object.keys(engine)) { const f = engine[k], name = mod + "." + k; if (typeof f !== "function") continue;
      engine[k] = function (...args) {
        const c = (calls.get(name) || 0) + 1;
        calls.set(name, c);
        /* the first few, then one in ever more */
        if (c < 30 || c % Math.ceil(c / 30) === 0) try { const t = take(args, teller); if (keep(name, t)) appendFileSync(resolve(folder, "seeds", `${name}-page.jsonl`), line(t)); } catch { /* not carried: nothing to keep */ }
        return f.apply(this, args);
      }; } };
  } });
  for (const [mod, engine] of [["pricing", "PRICING_ENGINE"], ["position", "POSITION_ENGINE"], ["snapshot", "SNAPSHOT_ENGINE"]]) w.eval(`__wrap(${JSON.stringify(mod)}, ${engine})`);
  for (const id of w.eval("VIEWS.flatMap((v) => [v.id, ...v.parts])")) try { w.eval(`switchTab(${JSON.stringify(id)})`); } catch (e) { console.log(`${id} did not draw: ${String(e && e.message).slice(0, 120)}`); }
  w.close();
  return { exports: calls.size, calls: [...calls.values()].reduce((a, b) => a + b, 0) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const at = process.argv[2];
  if (at === "--page" && process.argv[3]) { const r = await page(resolve(process.argv[3])); console.log(`${r.exports} exports called by the Desk's pages, ${r.calls} calls`); process.exit(0); }
  if (!at || at.startsWith("--")) { console.log("usage: node tools/engine-record.mjs <folder> | --page <folder>"); process.exit(2); }
  const r = told(resolve(at));
  console.log(`${r.calls} calls to ${r.exports} exports compared; ${r.shapes.length} shapes of difference`);
  for (const s of r.shapes.slice(0, 60)) console.log(`${s.n} x ${s.name} | ${s.why.slice(0, 1200).replace(/\n/g, " ")}`);
  process.exit(r.shapes.length ? 1 : 0);
}
