#!/usr/bin/env node
/* tools/suite-split.mjs — THE SUITE, SPLIT ACROSS PROCESSES.
 *
 * test/verify.mjs runs in one Node process, on one core. Every section is its own `await (async () => { ... })();` block,
 * so a section can run in any process. This writes one module per shard beside verify.mjs (so its relative imports and
 * REPO still resolve), each the suite's prelude, its share of the sections and the footer, and runs them at once.
 *
 * TWO PHASES, BECAUSE TWO KINDS OF SECTION TOUCH WHAT OTHERS READ. A section that runs tools/build.mjs rewrites public/, and
 * one removes test/tmp outright; they run first, alone, in one process. Sections that name the same fixed folder under
 * test/tmp are kept in one shard, so two never share it at once. The rest are packed longest first into the emptiest shard.
 *
 * PACKED BY MEASURED COST, ON A RUNNER TOO. Last run's timings (test/.suite-times.json) are this machine's
 * and gitignored, so a runner has none, and text length is a poor measure of time. test/suite-costs.json is a
 * runner's timings by section title, committed: titles already in verify.mjs and whole milliseconds, nothing from the
 * book. A section costs this machine's last time, else the committed cost, else its length at the rate the costed
 * sections run. A stale file only packs less evenly: the parts of a run say how far apart they ended. Refresh it from
 * green CI runs, whose parts each say their sections' times in the log, with --write-costs --from-run <id>,<id>,<id>.
 *
 * The totals are the sum of the shards', and a section count short of the headings in verify.mjs fails the run, which is what
 * the suite's own floor check does in one process; that check stands down in a shard (SUITE_SHARD) because a shard runs part.
 * It is `npm test`, here and in CI. No machine runs more shards than its cores less one
 * (never fewer than two): a hosted runner's memory comes with its cores, and each shard may take a 2 GB heap (HEAP_MB).
 *
 * THE SLICE. A heavy process takes a slice of the laptop, never the whole of it, and none waits for another: at most four
 * workers a job (SLICE) and about 7 GB a job (SLICE_GB). A suite shard counts as 1.75 GB (SHARD_GB; THE HEAP, below), so
 * the suite's slice is FOUR shards, and fewer when free memory is short (what is free less the 4 GB kept back for the
 * owner's own apps, at 1.75 GB a shard, never under one). A run lowers itself to below-normal priority before it starts
 * anything, which its shards inherit: so several runs go side by side, each in its own checkout, and the owner's own apps
 * stay ahead. The whole machine gives about five cores' worth of work (power and heat), and four workers already give half
 * of it; the owner's app's thread keeps 89% of its speed beside two workers and 74% beside four, and beside sixteen 52%
 * when they are below normal against 26% when they are not. --jobs N still asks for another count, to the cores less one
 * and never cut by memory, only on the owner's word for that run. Under CI (the CI variable set) the priority is left
 * alone and the count is asked, so a runner runs what it is asked.
 *
 * THE HEAP. A shard takes about as much as its heap cap, because V8 collects late, not because the suite holds memory:
 * under a 4 GB cap four took 13.7 GB in 9.3 min, leaving room for only two shards (13.2 min, 6.7 GB). Capped at 2 GB
 * (HEAP_MB) four shards take 6.5 GB and 8.9 min (1.6 GB a shard, the largest 2.3 GB at its own peak). At 1.5 GB, 5.9 GB
 * and 9.1 min, not taken: 0.6 GB more for no speed, and less room for the suite to grow. One shard carrying the whole
 * suite at 2 GB, which is what a run short of memory gets: 23.7 min, 2.1 GB at its peak. Eight shards at 2 GB take 12.9 GB
 * and 6.7 min, free memory never under 7 GB. The owner chose ONE setting, four shards, away or active: inside the slice
 * and the simplest, 2.2 min slower than eight.
 * `npm run test:serial` is the one-process road, on its own 4 GB heap.
 *
 * ONE PART A RUNNER IN CI, each with --part i/n: the build phase, then shard i of the same n-way packing, cut again across
 * --jobs processes. ci.yml runs four and cloud-commit.yml three. A part packs by the committed costs alone, never a
 * machine's own times, so every runner cuts the suite alike and the parts cover it once.
 *
 *   node tools/suite-split.mjs                 the slice: four shards, fewer when free memory is short, below normal
 *   node tools/suite-split.mjs --jobs 12       asked, to the cores less one: more than the slice only on the owner's word for that run
 *   node tools/suite-split.mjs --part 2/3      the build phase and the second of three shards (CI, one runner a part)
 *   node tools/suite-split.mjs --tier notes    the Notes sections alone (ci.yml's job notes, a change touching only Notes)
 *   node tools/suite-split.mjs --write-costs --from-run <id>,<id>   test/suite-costs.json from CI runs' parts; runs nothing
 *   node tools/suite-split.mjs --write-costs   the same from this machine's last run
 */
import { readFileSync, writeFileSync, rmSync, readdirSync, statSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { cpus, totalmem, freemem, setPriority, constants } from "node:os";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const VERIFY = join(REPO, "test", "verify.mjs"), TIMES = join(REPO, "test", ".suite-times.json");
const COSTS = join(REPO, "test", "suite-costs.json");

/* what a machine packs by: verify.mjs, the committed costs, and its own last run, which a runner never has */
export function inputs({ own = true } = {}) {
  const read = (f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch (e) { return {}; } };
  return { text: readFileSync(VERIFY, "utf8"), past: own ? read(TIMES) : {}, costs: read(COSTS) };
}

/* the suite's prelude, its sections and its footer; null when the headings or the footer cannot be found */
export function readSuite(text) {
  const lines = text.split("\n");
  const heads = lines.map((l, i) => (l.startsWith("section(") ? i : -1)).filter((i) => i >= 0);
  const footAt = lines.findIndex((l) => l.startsWith("console.log(`\\n${pass} passed"));
  if (!heads.length || footAt < heads[heads.length - 1]) return null;
  const blocks = heads.map((h, k) => {
    const text = lines.slice(h, k + 1 < heads.length ? heads[k + 1] : footAt).join("\n");
    return { k, title: (lines[h].match(/^section\("((?:[^"\\]|\\.)*)"/) || [])[1] || lines[h], text };
  });
  return { prelude: lines.slice(0, heads[0]).join("\n"), footer: lines.slice(footAt).join("\n"), blocks };
}

/* phase one, what writes a shared path; the rest as units, fixed folders under test/tmp binding their sections together */
export function unitsOf(blocks) {
  const serial = blocks.filter((b) => /tools\/build\.mjs"|rmSync\(join\(REPO, "test", "tmp"\)/.test(b.text));
  const rest = blocks.filter((b) => serial.indexOf(b) < 0);
  const group = new Map(), owner = {};
  for (const b of rest) group.set(b, [b]);
  for (const b of rest) for (const m of b.text.matchAll(/"test", "tmp", "([\w.-]+)"/g)) {
    const o = owner[m[1]];
    if (!o) { owner[m[1]] = b; continue; }
    const ga = group.get(o), gb = group.get(b);
    if (ga === gb) continue;
    for (const x of gb) { ga.push(x); group.set(x, ga); }
  }
  return { serial, units: [...new Set(group.values())] };
}

/* a section's cost: this machine's last time, else the committed cost, else its length at the rate the costed ones run */
const importLenCache = new Map();
function effectiveLen(text) {
  let len = text.length;
  for (const m of text.matchAll(/import\s*\(["']\.\/([^"']+\.mjs)["']\)/g)) {
    const f = m[1];
    if (!importLenCache.has(f)) {
      let n = 0;
      try { n = statSync(join(REPO, "test", f)).size; } catch (e) { n = 0; }
      importLenCache.set(f, n);
    }
    len += importLenCache.get(f);
  }
  return len;
}
export function coster(blocks, past = {}, costs = {}) {
  const has = (o, t) => Object.prototype.hasOwnProperty.call(o, t) && Number.isFinite(o[t]);
  const from = (b) => (has(past, b.title) ? "run" : has(costs, b.title) ? "file" : "length");
  const known = (b) => (has(past, b.title) ? past[b.title] : costs[b.title]);
  let ms = 0, chars = 0;
  for (const b of blocks) if (from(b) !== "length") { ms += known(b); chars += effectiveLen(b.text); }
  const rate = ms > 0 && chars > 0 ? ms / chars : 1 / 20;
  const cost = (b) => (from(b) === "length" ? effectiveLen(b.text) * rate : known(b));
  cost.from = from;
  return cost;
}

/* longest first into the emptiest shard */
export function pack(units, jobs, cost) {
  const shards = Array.from({ length: jobs }, () => ({ load: 0, blocks: [] }));
  for (const u of units.map((u) => ({ u, c: u.reduce((a, b) => a + cost(b), 0) })).sort((a, b) => b.c - a.c)) {
    const s = shards.reduce((a, b) => (b.load < a.load ? b : a));
    s.load += u.c; s.blocks.push(...u.u);
  }
  return shards;
}

/* what salt-command's CLAUDE.md, "Which check a push
   needs", runs for a change touching only CLAUDE.md, MEMORY.md, README.md or docs/*.md, by the title prefixes it names, as
   tools/section.mjs takes them. ci.yml's job notes runs them (--tier notes) in place of the suite on such a change; the suite
   holds this list to CLAUDE.md's, and each prefix to exactly one section. */
export const NOTES = ["The word he banned", "Phase 7b: the pay sheet asks the bank first", "The Counter fetches the code", "The repo is public: no tracked file spells a Windows user folder",
  "The monthly issue is retired", "Every mutation needle", "Salt Admin: every control carries a stable data-act"];
/* and the section that holds the Notes step's paths and NOTES to CLAUDE.md's, run in the tier so the push that edits that bullet
   is the push that checks it: a CLAUDE.md-only edit runs job notes alone */
export const NOTES_HOLD = "The Notes step and the Notes tier are CLAUDE.md's";
export const NOTES_TIER = [...NOTES, NOTES_HOLD];
/* what turned a pull request red most, for a price of seconds: ci.yml's job quick says it before the suite has started. A section
   that never goes red leaves the list, and one that keeps going red joins it if it is as cheap. */
export const QUICK = ["S3 fix: no function is declared twice", "Rust R2 (c): one clock inside the engine", "S13 13.3: every word the Counter draws",
  "S13 13.3: the table names no product", "Cloudflare route: a failed wrangler read", "Every mutation needle", "The word he banned"];
/* a tier that names its sections runs every one it names or none */
const NAMED = { notes: NOTES_TIER, quick: QUICK };
/* Tiers by path or domain, asked by --tier alone: for fast local iteration, and jobs notes and quick in CI. Never by the
   environment: a tier run inside job tests would pass every part on a run that never ran the suite, which
   tools/suite-proved.mjs reads as the whole. */
export const TIERS = {
  docs: (b) => /mutation needle|workflow|banned|copy|glossary|surface-words|CLAUDE\.md|waits for what it checks|frees its windows/i.test(b.title + " " + b.text.slice(0, 240)),
  notes: (b) => NOTES_TIER.some((t) => b.title.startsWith(t)),
  quick: (b) => QUICK.some((t) => b.title.startsWith(t)),
  admin: (b) => /salt admin|admin|maker|vault|access|queue/i.test(b.title),
  counter: (b) => /counter|statement|stmt|order stream|pay|slip|remind|hours|pool/i.test(b.title),
  desk: (b) => /desk|b5 of #62|design|theme|tide|chart|rail|ambient|perf:|round 7|s1 1\.12|fold 3\.2/i.test(b.title),
  engine: (b) => /engine|pric|floor|band|loyalty|reward|fold|ledger|book|d1|refund|lot/i.test(b.title),
};
/* a tier never goes beside --part: a part is a share of the whole suite, which tools/suite-proved.mjs reads as such */
export function tierFor(argv) {
  const ti = argv.indexOf("--tier");
  const raw = ti >= 0 ? String(argv[ti + 1] || "") : "";
  if (!raw || raw === "full") return null;
  if (argv.indexOf("--part") >= 0) return { bad: raw + " beside --part, which runs a share of the whole suite and never a tier" };
  return Object.prototype.hasOwnProperty.call(TIERS, raw) ? raw : { bad: raw };
}
/* a tier of named sections runs every one or none: one missing, or a title naming two, is a throw */
export function filterTier(blocks, tier) {
  if (!tier || tier === "full") return blocks;
  const picked = blocks.filter(TIERS[tier]), names = NAMED[tier];
  if (names && picked.length !== names.length)
    throw new Error(`--tier ${tier} picked ${picked.length} sections, not the ${names.length} it names: ${names.filter((t) => picked.filter((b) => b.title.startsWith(t)).length !== 1).join(" | ")}`);
  return picked;
}

/* the one road from verify.mjs to shards */
export function plan(text, { jobs, past = {}, costs = {}, tier = null } = {}) {
  const suite = readSuite(text);
  if (!suite) return null;
  const blocks = filterTier(suite.blocks, tier);
  const { serial, units } = unitsOf(blocks);
  const cost = coster(blocks, past, costs);
  return { ...suite, blocks, serial, cost, shards: pack(units, jobs, cost) };
}

/* ONE SHARD, THE ONE WAY A SECTION IS RUN OUT OF verify.mjs. The prelude, the blocks in the suite's order and
   the footer go to test/.shard-<name>.mjs beside verify.mjs, so its relative imports and REPO resolve, and run in a process of
   their own with SUITE_SHARD set; every line of output but the totals goes to `line`, the file is deleted when the process
   closes, and the promise holds the exit code and the totals (null if it never reached the footer). tools/section.mjs runs
   one section through it, so a section alone runs exactly as it runs here; a shard file on disk is a run live in this checkout.
   `root` is another copy of the checkout to run it in (section.mjs's checkout mutations), so its imports resolve there.
   It runs strict (engine/wasm.mjs): two engines that differ throw, and so does another hand's writing into a book that is held. */
export const shardFile = (name, root = REPO) => join(root, "test", `.shard-${name}.mjs`);
export const shardsOnDisk = (root = REPO) => readdirSync(join(root, "test")).filter((f) => /^\.shard-.+\.mjs$/.test(f));
export function runShard(suite, name, blocks, line = () => {}, env = {}, root = REPO) {
  const file = shardFile(name, root);
  writeFileSync(file, [suite.prelude, ...[...blocks].sort((a, b) => a.k - b.k).map((b) => b.text), suite.footer].join("\n"));
  return new Promise((done) => {
    const p = spawn(process.execPath, ["--max-old-space-size=" + HEAP_MB, file], { cwd: root, env: { SALT_ENGINE_STRICT: "1", ...process.env, ...env, SUITE_SHARD: name } });
    let buf = "", res = null;
    const each = (l) => {
      const m = l.match(/^(\d+) passed, (\d+) failed, across (\d+) sections$/);
      if (m) res = { pass: +m[1], fail: +m[2], sections: +m[3] }; else line(l);
    };
    const eat = (d) => { buf += d; let i; while ((i = buf.indexOf("\n")) >= 0) { each(buf.slice(0, i).replace(/\r$/, "")); buf = buf.slice(i + 1); } };
    p.stdout.on("data", eat); p.stderr.on("data", eat);
    p.on("close", (code, signal) => { if (buf) each(buf); rmSync(file, { force: true }); done({ code, signal, res }); });
  });
}

/* shards. Asked (--jobs N): N, never more than the cores less one (two at least), never fewer than one and never cut by
   memory: more than the slice is the owner's word for that run, and CI asks. Unasked: THE SLICE: at most SLICE workers and
   SLICE_GB a job, which is four shards at SHARD_GB each, never more than the cores less one, and no more than free memory
   holds once RESERVE_GB is kept back for the owner's own apps, never under one. (The whole machine, fifteen shards on the
   laptop, took 6.5 min against 8.6 for four, with free memory reaching nought from 8.)
   HEAP_MB: the heap a shard may take, 2 GB (a shard fills a 4 GB cap before V8 collects).
   SHARD_GB: what a suite shard counts as under that heap: four took 6.5 GB and eight 12.9 GB, 1.6 GB each, the largest
   alone 2.3 GB at its own peak; gb stands in for it so the rule can be checked at any size. LANE_GB: one
   lane's run of one section in section.mjs, 1.8, unmeasured under this heap. */
export const HEAP_MB = 2048;
export const SHARD_GB = 1.75, LANE_GB = 1.8, GB = 1024 ** 3;
export const SLICE = 4, SLICE_GB = 7, RESERVE_GB = 4;
export function jobsFor(argv, cores, free = Infinity, gb = SHARD_GB) {
  const ji = argv.indexOf("--jobs"), top = Math.max(2, cores - 1);
  if (ji >= 0) return Math.max(1, Math.min(+argv[ji + 1], top));
  return Math.max(1, Math.min(SLICE, Math.floor(SLICE_GB / gb), top, Math.floor((free / GB - RESERVE_GB) / gb)));
}

/* this process at below-normal priority, before it starts anything: a Windows child starts in its parent's below-normal
   class (elsewhere the nice value passes down), so the shards follow and his own apps stay ahead of them. Left alone under
   CI, where a runner serves nothing else. False when it did nothing, or the system refused. */
export function belowNormal(env = process.env, set = setPriority) {
  if (env.CI) return false;
  try { set(constants.priority.PRIORITY_BELOW_NORMAL); return true; } catch (e) { return false; }
}

/* how a run opens: its shard count and its first line, from the machine as it stands */
export function opening(argv, low, m = { cores: cpus().length, total: totalmem(), free: freemem() }) {
  const jobs = jobsFor(argv, m.cores, m.free), gb = (b) => (b / GB).toFixed(1);
  return { jobs, line: `${m.cores} cores, ${gb(m.total)} GB, ${gb(m.free)} GB free: ${jobs} shard${jobs === 1 ? "" : "s"}` + (low ? ", below normal" : "") };
}

/* --part i/n: the build phase, then the i-th of n shards in one process; null when absent, { bad } when malformed */
export function partFor(argv) {
  const pi = argv.indexOf("--part");
  if (pi < 0) return null;
  const m = /^(\d+)\/(\d+)$/.exec(argv[pi + 1] || "");
  return m && +m[1] >= 1 && +m[1] <= +m[2] && +m[2] <= 10 ? { i: +m[1], n: +m[2] } : { bad: String(argv[pi + 1]) };
}

/* a part's shard, cut again across this machine's cores when --jobs is given beside --part, fixed folders kept together */
export function partShards(shard, argv, cores, cost) {
  if (argv.indexOf("--jobs") < 0) return [shard];
  return pack(unitsOf(shard.blocks).units, jobsFor(argv, cores), cost);
}

/* WHAT A SHARD'S OUTPUT SAYS ALOUD. A failing check, a skip and an error line are printed under the section that
   was running, cut to 50 characters. V8's own words when a shard runs out of heap ("FATAL ERROR: ... JavaScript heap out of
   memory") were not among them, and a dead shard was named only as a number, so two crashes that day read as a stack frame
   under half a title. shardSays is the line printed for a line of output, or null; deadShard is the line for a shard that never
   reached its totals, naming its exit and its last section in full. */
export function shardSays(name, last, l) {
  if (!(/^\s*(FAIL|SKIP)/.test(l) || /Error|at file:/.test(l) || /FATAL ERROR|heap out of memory/i.test(l))) return null;
  return `  [${name}] ${last ? last.slice(0, 50) + ": " : ""}${l.trim()}`;
}
export function deadShard(name, last, code, signal = null) {
  return `  [${name}] did not finish (exit ${code ?? signal}), in its section: ${last || "none started"}`;
}
/* one shard of a run: its section titles timed into `times`, what shardSays picks said, and a dead shard named */
export function shardRun(suite, name, bl, times = {}, say = console.log, root = REPO) {
  let last = null, lastAt = Date.now();
  const titles = new Set(bl.map((b) => b.title));
  const line = (l) => {
    if (titles.has(l)) { const now = Date.now(); if (last) times[last] = now - lastAt; last = l; lastAt = now; return; }
    const s = shardSays(name, last, l);
    if (s) say(s);
  };
  return runShard(suite, name, bl, line, {}, root).then(({ code, signal, res }) => {
    if (last) times[last] = Date.now() - lastAt;
    if (!res) say(deadShard(name, last, code, signal));
    return { name, code, res, n: bl.length };
  });
}

/* what test/suite-costs.json holds: the sections verify.mjs has now, in its order, each in whole tens of milliseconds */
export function costsFrom(blocks, times) {
  const out = {};
  for (const b of blocks) {
    const t = Object.prototype.hasOwnProperty.call(times, b.title) ? times[b.title] : null;
    if (Number.isFinite(t) && t >= 0) out[b.title] = Math.max(10, Math.round(t / 10) * 10);
  }
  return out;
}

/* A RUNNER'S TIMINGS, BY ITS LOG. A part prints a line a section; costsFromRun reads the parts of one run back, its jobs
   and a job's log handed in, and answers no costs, only why, unless every part passed and between them timed every section. */
const TIMED = "[time] ";
export const timesSaid = (blocks, times) => Object.entries(costsFrom(blocks, times)).map(([t, ms]) => `${TIMED}${ms} ms ${t}`);
export function costsFromRun(blocks, jobs, log) {
  const times = {};
  for (const j of (jobs || []).filter((x) => /^tests \(\d+\)$/.test(x.name))) {
    if (j.conclusion !== "success") return { why: `${j.name} did not pass in that run` };
    for (const l of String(log(j.id)).split(/\r?\n/)) {
      const m = /\[time\] (\d+) ms (.+)$/.exec(l);
      if (m) times[m[2]] = +m[1];
    }
  }
  const costs = costsFrom(blocks, times), left = blocks.filter((b) => !(b.title in costs));
  return left.length ? { why: `${left.length} of ${blocks.length} sections have no time in that run, "${left[0].title.slice(0, 60)}" the first` } : { costs };
}
/* A section's middle time over several runs, the lower of two: about half of GitHub's machines ran three processes 1.5 times
   slower than the rest (29 Dec 2026), so one run's times carry its machines' luck, and a cut made by them came out uneven. */
export const middleCosts = (runs) => Object.fromEntries(Object.keys(runs[0]).map((t) => [t, runs.map((r) => r[t]).sort((a, b) => a - b)[(runs.length - 1) >> 1]]));

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const low = belowNormal();   /* first, before anything is started: every shard inherits it */
  const { text, past, costs } = inputs();

  if (process.argv.includes("--write-costs")) {
    const suite = readSuite(text), at = process.argv.indexOf("--from-run");
    if (at >= 0) {
      const ids = String(process.argv[at + 1] || "").split(",");
      const gh = (path) => { const r = spawnSync("gh", ["api", path], { cwd: REPO, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }); if (r.status !== 0) throw new Error(String(r.stderr || r.error).trim().slice(0, 200)); return r.stdout; };
      let got;
      try {
        if (!ids.every((id) => /^\d+$/.test(id))) throw new Error("--from-run takes the numbers of CI runs, a comma between them");
        const runs = ids.map((id) => costsFromRun(suite.blocks, JSON.parse(gh(`repos/{owner}/{repo}/actions/runs/${id}/jobs?per_page=100`)).jobs, (j) => gh(`repos/{owner}/{repo}/actions/jobs/${j}/logs`)));
        got = runs.find((r) => !r.costs) || { costs: middleCosts(runs.map((r) => r.costs)) };
      } catch (e) { got = { why: e.message }; }
      if (!got.costs) { console.log("  FAIL  test/suite-costs.json is left as it is: " + got.why); process.exit(1); }
      writeFileSync(COSTS, JSON.stringify(got.costs, null, 1) + "\n");
      console.log(`test/suite-costs.json: ${Object.keys(got.costs).length} sections, from ${ids.length} CI run${ids.length === 1 ? "" : "s"}: ${ids.join(", ")}`);
      process.exit(0);
    }
    const out = suite ? costsFrom(suite.blocks, past) : {};
    const n = Object.keys(out).length, of = suite ? suite.blocks.length : 0;
    if (!suite || n * 2 < of) { console.log(`  FAIL  this machine has timings for ${n} of ${of} sections: run npm test first`); process.exit(1); }
    writeFileSync(COSTS, JSON.stringify(out, null, 1) + "\n");
    console.log(`test/suite-costs.json: ${n} of ${of} sections, from this machine's last run`);
    process.exit(0);
  }

  const tier = tierFor(process.argv.slice(2));
  const part = partFor(process.argv.slice(2));
  if (part && part.bad !== undefined) { console.log(`  FAIL  --part takes i/n, 1 <= i <= n <= 10: ${part.bad}`); process.exit(1); }
  /* a part packs by the committed costs alone, so every runner cuts the suite the same way; any other run opens by saying
     what it takes of the machine, before a --tier it cannot read is refused (the suite reads that line off such a run) */
  const open = part ? null : opening(process.argv.slice(2), low);
  const JOBS = part ? part.n : open.jobs;
  if (open) console.log(open.line);
  if (tier && tier.bad !== undefined) { console.log(`  FAIL  --tier takes full|${Object.keys(TIERS).join("|")}: ${tier.bad}`); process.exit(1); }
  let p;
  try { p = plan(text, { jobs: JOBS, past: part ? {} : past, costs, tier }); } catch (e) { console.log("  FAIL  " + e.message); process.exit(1); }
  if (!p) { console.log("  FAIL  cannot find the sections or the footer in test/verify.mjs"); process.exit(1); }
  const { prelude, footer, blocks, serial, cost } = p;
  const shards = part ? partShards(p.shards[part.i - 1], process.argv.slice(2), cpus().length, cost) : p.shards;
  const want = part ? serial.length + p.shards[part.i - 1].blocks.length : blocks.length;
  const by = { run: 0, file: 0, length: 0 };
  for (const b of blocks) by[cost.from(b)]++;
  console.log(`packing ${blocks.length} sections into ${JOBS} shards (${by.run} by this machine's last run, ${by.file} by test/suite-costs.json, ${by.length} by length):`
    + ` ${p.shards.map((s) => (s.load / 1000).toFixed(0)).join(", ")} s estimated` + (part ? `; this is part ${part.i}, ${want} sections` : ""));

  const times = {};
  const run = (name, bl) => shardRun({ prelude, footer }, name, bl, times);

  /* Build the frozen master copy ONCE in the orchestrator so shards inherit SALT_MASTER & SALT_BOOK */
  await import("../test/frozen.mjs");
  const t0 = Date.now();
  const results = [];
  if (serial.length) results.push(await run("serial", serial));
  const t1 = Date.now();
  results.push(...await Promise.all(shards.filter((s) => s.blocks.length).map((s, i) => run(String(i), s.blocks))));
  const t2 = Date.now();

  let pass = 0, fail = 0, sections = 0, broken = [];
  for (const r of results) {
    if (!r.res) { broken.push(r.name); continue; }
    pass += r.res.pass; fail += r.res.fail; sections += r.res.sections;
  }
  if (sections < want) broken.push(`${want - sections} section(s) never ran`);
  try { writeFileSync(TIMES, JSON.stringify({ ...past, ...times }, null, 1)); } catch (e) { /* timings are a convenience */ }
  if (part) console.log(["::group::What each section took, for --write-costs --from-run", ...timesSaid(blocks, times), "::endgroup::"].join("\n"));
  console.log(`\n${pass} passed, ${fail} failed, across ${sections} sections`
    + ` (${results.length} processes: ${((t1 - t0) / 1000).toFixed(1)} s alone, then ${((t2 - t1) / 1000).toFixed(1)} s side by side)`);
  if (broken.length) console.log("  FAIL  a shard did not finish: " + broken.join(", "));
  process.exit(fail || broken.length ? 1 : 0);
}
