/* robust.mjs <tree> <jobs> <shards> <out> [<titles.json>]: the suite in a tree, by the tree's own word, a section that throws written down and the next one run */
import { readFileSync, writeFileSync, appendFileSync, mkdirSync } from "node:fs";
const [tree, jobs, shards, out, only] = process.argv.slice(2);
process.chdir(tree); mkdirSync(out, { recursive: true });
const SS = await import(tree + "/tools/suite-split.mjs"); await import(tree + "/test/frozen.mjs");
const log = (l) => appendFileSync(out + "/run.log", l + "\n"), t0 = Date.now();
const { text, past, costs } = SS.inputs(), suite = SS.readSuite(text), want = only && new Set(JSON.parse(readFileSync(only, "utf8")));
const kept = (b) => { const i = b.text.indexOf("\n"); return { ...b, text: b.text.slice(0, i) + "\ntry {\n" + b.text.slice(i + 1) + "\n} catch (e) { ok(false, 'THREW ' + String((e && e.stack) || e).slice(0, 700).replace(/\\n/g, ' <- ')); }\n" }; };
const blocks = suite.blocks.filter((b) => !want || want.has(b.title)).map(kept), { serial, units } = SS.unitsOf(blocks), cost = SS.coster(blocks, past, costs);
const packs = SS.pack(units, +shards, cost).filter((s) => s.blocks.length).sort((a, b) => b.load - a.load), times = {}, done = [];
log(`${blocks.length} sections, ${serial.length} alone, ${packs.length} shards, ${jobs} at a time: ${packs.map((s) => (s.load / 1000).toFixed(0)).join(", ")} s`);
const run = async (name, bl) => { const r = await SS.shardRun(suite, name, bl, times, log, tree); done.push(r); log(`-- shard ${name}: ${r.res ? r.res.pass + " passed, " + r.res.fail + " failed, " + r.res.sections + " sections" : "DID NOT FINISH"} at ${((Date.now() - t0) / 1000).toFixed(0)} s`); };
if (serial.length) await run("serial", serial);
let next = 0; await Promise.all(Array.from({ length: +jobs }, async () => { while (next < packs.length) { const i = next++; await run(String(i), packs[i].blocks); } }));
const sum = (k) => done.reduce((a, r) => a + (r.res ? r.res[k] : 0), 0);
writeFileSync(out + "/times.json", JSON.stringify(times, null, 1));
log(`SUITE ${sum("pass")} passed, ${sum("fail")} failed, ${sum("sections")} of ${blocks.length} sections, ${done.filter((r) => !r.res).length} shards unfinished, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
