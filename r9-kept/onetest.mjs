/* node onetest.mjs <tree> <test file> [show all]: runs one test module's run({ ok }) and prints what failed */
import { pathToFileURL } from "node:url"; import { resolve } from "node:path";
const [tree, file, all] = process.argv.slice(2); process.chdir(tree);
let n = 0, bad = 0; const t0 = performance.now();
const ok = (c, why) => { n++; if (!c) { bad++; console.log("FAIL " + String(why).slice(0, 1500)); } else if (all) console.log("ok   " + String(why).slice(0, 400)); };
const m = await import(pathToFileURL(resolve(tree, file)).href);
await m.run({ ok, bad: (w) => ok(false, w) });
console.log(`${file}: ${n - bad} passed, ${bad} failed, ${Math.round(performance.now() - t0)} ms`);
process.exit(bad ? 1 : 0);
