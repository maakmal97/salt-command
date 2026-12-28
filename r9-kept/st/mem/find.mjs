/* find.mjs <tree> <from> <to> [--guard]: the held stretches one by one, each day's number written before it is begun */
import { join } from "node:path"; import { pathToFileURL } from "node:url"; import { writeFileSync } from "node:fs";
const [tree, from, to, out, ...flags] = process.argv.slice(2);
const D = await import(pathToFileURL(join(tree, "tools/engine-days.mjs")).href), log = console.log; console.log = () => {}; console.warn = () => {};
let worst = [0, 0];
for (let n = +from; n < +to; n++) { writeFileSync(out, String(n)); const t = Date.now(); D.stretches({ seconds: Infinity, seed: 3204, len: 25, odd: true, guard: flags.includes("--guard"), show: 0, from: n, count: 1 }); const d = Date.now() - t; if (d > worst[0]) worst = [d, n]; }
log(`${from} to ${to}: through; the slowest day ${worst[1]}, ${worst[0]} ms`);
