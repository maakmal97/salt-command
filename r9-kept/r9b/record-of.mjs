/* record-of.mjs <tree> [page] : every question on record (R9b's test/engine-answers.mjs) asked of another tree's engine, as its own switch says, or of its page's engine by the page's own road.
 * Says which sums are others than the JavaScript's, and for each the calls that part, by the first few. */
import { readFileSync } from "node:fs"; import { pathToFileURL } from "node:url"; import { resolve } from "node:path";
const [tree, how] = process.argv.slice(2), R = "/tmp/claude-0/s/256147073536/scratchpad/wt-r9b/", I = (p) => import(pathToFileURL(resolve(p)).href);
globalThis.SALT_ENGINE_STRICT = process.env.LOOSE ? undefined : "1";
const { answers } = await I(R + "tools/engine-fuzz.mjs"), { engineIn, did, tell } = await I(R + "tools/engine-sides.mjs"), { frozenBook, laterBook } = await I(R + "test/frozen.mjs"), { bookerIn, lawAnswers } = await I(R + "tools/engine-days.mjs");
const kept = JSON.parse(readFileSync(R + "test/fixtures/engine-answers.json", "utf8")), mods = await engineIn(tree);
if (how === "page") {
  const { held } = await I(tree + "/engine/twins.mjs"), { FACES } = await I(tree + "/tools/engine-page.mjs"), m = new WebAssembly.Module(readFileSync(tree + "/engine-rs/pkg/salt_page.wasm"));
  let at = null; const now = () => (at == null ? Date.now() : at), setNow = (t) => { const was = at, v = t == null ? null : new Date(t instanceof Date ? t.getTime() : t).getTime(); if (v != null && !isFinite(v)) throw new Error("setNow: not an instant"); at = v; return was; };
  const desk = held(() => m, now, { state: () => 0, memo: () => null, book: () => [] });
  for (const [mod, , its] of FACES) {
    const names = Object.keys(its).filter((k) => typeof its[k] === "function" && k !== "now" && k !== "setNow"), data = Object.fromEntries(Object.keys(its).filter((k) => typeof its[k] !== "function").map((k) => [k, its[k]]));
    const face = desk.face(mod, names, { ...data, ...(its.setNow ? { now, setNow } : {}) });
    mods[mod] = { default: face };
    console.log(mod, names.length, "functions", Object.keys(data).length, "constants");
  }
}
const t0 = Date.now(), a1 = await answers({ of: mods, books: [frozenBook(), laterBook(70)] }), out = [];
const page = new Set(["position", "pricing", "snapshot"]), of = (n) => how !== "page" || page.has(n.split(".")[0]);
for (const n of Object.keys({ ...kept.A1, ...a1.sums })) if (of(n) && kept.A1[n] !== a1.sums[n]) out.push(n);
console.log(`${tree} ${how || "as its switch says"}: ${a1.calls} calls of ${a1.asked} functions, others than the JavaScript's: ${out.length ? out.join(", ") : "none"} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
if (how !== "page") { const a2 = lawAnswers({ of: await bookerIn(tree) }), p = Object.keys({ ...kept.A2, ...a2.sums }).filter((k) => kept.A2[k] !== a2.sums[k]); console.log(`the booking law over ${a2.entries} entries: ${p.length ? p.join(", ") : "none"} others`); }
process.exit(0);
