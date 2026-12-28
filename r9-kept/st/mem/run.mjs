/* run.mjs <tree> <seconds> <a turn of the loop given back between days: 0 or 1> [--guard] [--odd]: the held stretches one by one, the heap after each fiftieth, collected first */
import { join } from "node:path"; import { pathToFileURL } from "node:url";
const [tree, secs, yields, ...flags] = process.argv.slice(2);
process.env.SALT_ENGINE_STRICT = "1";
const D = await import(pathToFileURL(join(tree, "tools/engine-days.mjs")).href);
const mb = (x) => (x / 1048576).toFixed(0), t0 = Date.now(); let n = 0; const said = [];
while (Date.now() - t0 < +secs * 1000) {
  D.stretches({ seconds: Infinity, seed: 3204, len: 25, odd: flags.includes("--odd"), guard: flags.includes("--guard"), show: 0, from: n, count: 1 });
  if (+yields) await new Promise((r) => setImmediate(r));
  if (++n % 40 === 0) { global.gc(); const m = process.memoryUsage(); said.push(`${n}: ${mb(m.heapUsed)}+${mb(m.external)}`); if (m.heapUsed > 5e9) break; }
}
console.log(`${flags.join(" ") || "plain"}, ${+yields ? "a turn given back between days" : "one unbroken turn"}: ${n} days in ${((Date.now() - t0) / 1000).toFixed(0)} s; heap + outside in MB after so many: ${said.filter((_, i) => i % Math.max(1, Math.floor(said.length / 9)) === 0).join(", ")}`);
