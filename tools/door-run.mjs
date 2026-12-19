#!/usr/bin/env node
/* tools/door-run.mjs: THE ORDER TESTS A SECOND TIME, THROUGH THE DESK'S DOOR (One Object M3, 19 Dec 2026; docs/plan-one-object.html).
 *
 * M3's proof that the order book's copy in the Desk behaves as the original: every section of the suite that drives the Counter's order
 * book through test/orderbook-harness.mjs (calling orderBook() itself, or through a test module that does, to the end) runs again with
 * test/door-register.mjs loaded, which points the harness at the Desk's Book behind OrdersDoor (test/door-book.mjs). The harness and the
 * sections are not edited: the run is the suite's own, through tools/suite-split.mjs's runShard, in shards packed by the same costs.
 *
 * WHAT MAY DIFFER, AND NOTHING ELSE. A check that fails here passes only when test/door-differs.json names it: its section's title, the
 * start of its message, and why the Desk answers otherwise by design (D4: the Book's dump takes the order tables alone; D1: they share a
 * database with the ledger's). The list is exact both ways: a named check that no longer fails is refused as well, so it never outlives
 * its reason. Any other failure, a shard that dies, or a section that never ran fails the run.
 *
 *   node tools/door-run.mjs              the slice, as npm test takes it (tools/suite-split.mjs jobsFor), below normal
 *   node tools/door-run.mjs --jobs 3     asked; CI's job door runs it so
 *   node tools/door-run.mjs --list       the sections it would run, one a line; runs nothing
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { cpus, freemem } from "node:os";
import { inputs, readSuite, unitsOf, coster, pack, runShard, jobsFor, belowNormal, shardSays, deadShard } from "./suite-split.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const REGISTER = join(REPO, "test", "door-register.mjs");
export const DIFFERS = join(REPO, "test", "door-differs.json");
export const HARNESS = "orderbook-harness.mjs";

/* a test module's relative imports of its siblings, static or dynamic, as verify.mjs and the test modules write them */
export const importsOf = (text) => [...text.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)["'](?:\.\/|\.\.\/test\/)([\w.-]+\.mjs)["']/g)].map((m) => m[1]);

/* whether a test module reaches the harness and calls orderBook(), itself or through what it imports, to the end */
export function reachesHarness(sources) {
  const memo = new Map();
  const uses = (f, seen = new Set()) => {
    if (memo.has(f)) return memo.get(f);
    if (seen.has(f) || !Object.hasOwn(sources, f)) return false;
    seen.add(f);
    const s = sources[f];
    let r = /\borderBook\(/.test(s) && importsOf(s).includes(HARNESS);
    if (!r) for (const g of importsOf(s)) if (g !== HARNESS && uses(g, seen)) { r = true; break; }
    memo.set(f, r);
    return r;
  };
  return uses;
}

/* the sections the second run takes: each that calls orderBook() in its own text, or imports a module that reaches the harness */
export function doorSections(blocks, uses) {
  return blocks.filter((b) => (/\borderBook\(/.test(b.text) && /orderbook-harness\.mjs/.test(b.text)) || importsOf(b.text).some((f) => f !== HARNESS && uses(f)));
}

/* the named differences, each { section, check, why }, checked for shape: a title, a message's start and a reason, none twice */
export function readDiffers(text) {
  const list = JSON.parse(text);
  if (!Array.isArray(list)) throw new Error("test/door-differs.json is a list");
  const seen = new Set();
  for (const d of list) {
    if (!d || typeof d.section !== "string" || !d.section || typeof d.check !== "string" || d.check.length < 12 || typeof d.why !== "string" || d.why.length < 20)
      throw new Error("each named difference has its section, at least twelve characters of its check and its reason: " + JSON.stringify(d));
    const k = d.section + "\n" + d.check;
    if (seen.has(k)) throw new Error("a difference named twice: " + d.check);
    seen.add(k);
  }
  return list;
}

/* the verdict: failures no difference names, and differences no failure matched */
export function verdict(failures, differs) {
  const named = (f) => (d) => d.section === f.section && f.check.startsWith(d.check);
  return {
    unexpected: failures.filter((f) => !differs.some(named(f))),
    stale: differs.filter((d) => !failures.some((f) => named(f)(d)))
  };
}

/* every failed check the shards counted is one FAIL line read, so no failure goes unjudged (one the suite counted but did not print) */
export const unread = (counted, read) => counted !== read.length;

/* the second run's switch, beside whatever NODE_OPTIONS already holds */
export const doorEnv = (env = process.env) => ({ NODE_OPTIONS: ((env.NODE_OPTIONS || "") + " --import=" + pathToFileURL(REGISTER).href).trim() });

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const argv = process.argv.slice(2), t0 = Date.now();
  const T = join(REPO, "test");
  const sources = Object.fromEntries(readdirSync(T).filter((f) => f.endsWith(".mjs") && !f.startsWith(".shard-")).map((f) => [f, readFileSync(join(T, f), "utf8")]));
  const inp = inputs();
  const suite = readSuite(inp.text);
  if (!suite) { console.log("  FAIL  test/verify.mjs has no sections this can read"); process.exit(1); }
  const picked = doorSections(suite.blocks, reachesHarness(sources));
  if (argv.includes("--list")) { for (const b of picked) console.log(b.title); process.exit(0); }
  const differs = readDiffers(readFileSync(DIFFERS, "utf8"));
  const low = belowNormal();
  const jobs = jobsFor(argv, cpus().length, freemem());
  const { serial, units } = unitsOf(picked);
  const cost = coster(picked, inp.past, inp.costs);
  const shards = pack(units, jobs, cost).filter((s) => s.blocks.length);
  console.log(`through the door: ${picked.length} of ${suite.blocks.length} sections, ${jobs} shard${jobs === 1 ? "" : "s"}` + (low ? ", below normal" : ""));
  const failures = [], ran = new Set(), titles = new Set(picked.map((b) => b.title)), env = doorEnv();
  let pass = 0, fail = 0, dead = 0;
  const one = async (name, bl) => {
    let last = null;
    const line = (l) => {
      if (titles.has(l)) { last = l; ran.add(l); return; }
      const m = l.match(/^\s*FAIL: (.*)$/);
      if (m) failures.push({ section: last || "", check: m[1] });
      const s = shardSays(name, last, l);
      if (s) console.log(s);
    };
    const { code, signal, res } = await runShard(suite, name, bl, line, env);
    if (!res) { dead++; console.log(deadShard(name, last, code, signal)); return; }
    pass += res.pass; fail += res.fail;
  };
  if (serial.length) await one("door-serial", serial);
  await Promise.all(shards.map((s, i) => one("door-" + (i + 1), s.blocks)));
  const v = verdict(failures, differs), missing = picked.filter((b) => !ran.has(b.title));
  for (const f of v.unexpected) console.log(`  FAIL  through the door: ${f.section.slice(0, 60)}: ${f.check.slice(0, 200)}`);
  for (const d of v.stale) console.log(`  FAIL  named in test/door-differs.json but it passes now: ${d.section.slice(0, 60)}: ${d.check}`);
  for (const b of missing) console.log(`  FAIL  never ran through the door: ${b.title.slice(0, 80)}`);
  const notRead = unread(fail, failures);
  if (notRead) console.log(`  FAIL  the shards counted ${fail} failed checks and ${failures.length} FAIL lines were read`);
  console.log(`\nthrough the door: ${pass} passed, ${fail} failed (${fail - v.unexpected.length} of them named, by design), across ${ran.size} sections, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  process.exit(v.unexpected.length || v.stale.length || missing.length || dead || notRead ? 1 : 0);
}
