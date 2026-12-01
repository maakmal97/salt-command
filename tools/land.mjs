#!/usr/bin/env node
/* tools/land.mjs: A LANDING AS ONE COMMAND, ENDING AT THE PUSH IT PRINTS (01 Dec 2026, build speed fix 7; the landing-kit
 * skill, A.7, and docs/WORKING.md, "Re-landing after origin took the number").
 *
 *   node tools/land.mjs <notes.json> [--pairs <pairs.json>]... [--no-fetch] [--no-build] [--no-commit] [--repo <dir>]
 *   notes.json: tools/bump.mjs's {"t", "n"} and "s", the commit's one-sentence subject (written after "vNNN: "), with an
 *   optional "body" (its lines, the Co-Authored-By line among them)
 *
 * In order, stopping at the first fault: fetch origin; STOP unless HEAD holds origin/master (origin moved: git checkout
 * -B <branch> origin/master, take the step's files whole, run again); STOP on a tracked file changed but not staged
 * (files staged before, such as those taken whole, ride in the commit); apply the pairs, all or nothing
 * (tools/patch.mjs); the four syncs (engine, book, geography, design); the version, its number read off origin
 * (tools/bump.mjs); the extract (tools/ledger.mjs); build; gate; commit the files this run wrote, by name, as
 * "vNNN: <s>", the subject read back. --no-build skips the syncs, extract, build and gate (a checkout that is not a desk).
 *
 * IT NEVER PUSHES. A push deploys the customer Counter and goes only on his typed yes in the acting session (the
 * landing-kit skill, B.6): the run ends by printing the push, guarded so it goes only while origin is where this landed.
 * The suite is not run here: it runs once on the unbumped tree before this (his word of 01 Dec 2026, one full suite a
 * piece of work), and this run is the number, build and gate taken last, within a minute of the push.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { applyPairs } from "./patch.mjs";
import { bump } from "./bump.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const VERSION_FILES = ["master/salt_command.html", "master/changelog.json"];
const BUILD_FILES = ["public/desk.html", "public/rev.json", "ledger/ledger.json", "ledger/schema.json"];

export function land({ notes, pairFiles = [], repo = REPO, fetch = true, build = true, commit = true, log = console.log }) {
  const git = (...args) => execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] }).trim();
  const env = { ...process.env, SALT_MASTER: join(repo, "master", "salt_command.html") };
  delete env.SALT_BOOK;   /* the checkout's own book and master, never a test's copies */
  const node = (what, args) => {
    const r = spawnSync(process.execPath, args, { cwd: repo, encoding: "utf8", env, maxBuffer: 1 << 28 });
    if (r.status !== 0) throw new Error("land: " + what + " failed:\n" + (r.stdout + r.stderr).trim().split("\n").slice(-12).join("\n"));
    log("  ok    " + what);
  };
  if (typeof (notes && notes.s) !== "string" || !notes.s.trim()) throw new Error("land: the notes need s, the commit's subject");

  if (fetch) { git("fetch", "origin"); log("  ok    fetched origin"); }
  const osha = git("rev-parse", "origin/master");
  try { git("merge-base", "--is-ancestor", osha, "HEAD"); }
  catch (e) { throw new Error("land: STOP, origin/master (" + osha.slice(0, 8) + ") is not in HEAD: origin moved. git checkout -B <branch> origin/master, take the step's files whole, then run this again"); }
  const unstaged = git("diff", "--name-only").split("\n").filter(Boolean);
  if (unstaged.length) throw new Error("land: STOP, tracked files changed but not staged: " + unstaged.join(", ") + ". Stage what belongs to the step, put back the rest");
  log("  ok    level: HEAD holds origin/master " + osha.slice(0, 8));

  const pairs = pairFiles.flatMap((f) => JSON.parse(readFileSync(f, "utf8")));
  const patched = pairs.length ? applyPairs(pairs, (f) => readFileSync(join(repo, f), "utf8")) : new Map();
  for (const [f, s] of patched) writeFileSync(join(repo, f), s);
  if (pairs.length) log("  ok    " + pairs.length + " pairs over " + patched.size + " files, every needle once");

  if (build) for (const t of ["engine", "booksync", "geosync", "designsync"]) node(t + " --sync", [join(repo, "tools", t + ".mjs"), "--sync"]);
  const b = bump({ notes: { t: notes.t, n: notes.n }, repo, master: env.SALT_MASTER }), v = b.v;
  log("  ok    bumped to " + v + " (origin/master is at v" + b.from + "), stamped " + b.stamp);
  if (build) {
    node("the extract", [join(repo, "tools", "ledger.mjs")]);
    node("build", [join(repo, "tools", "build.mjs")]);
    node("gate", [join(repo, "tools", "gate.mjs")]);
  }

  const mine = new Set([...patched.keys(), ...VERSION_FILES, ...(build ? BUILD_FILES : [])]);
  const changed = git("diff", "--name-only").split("\n").filter(Boolean);
  const stray = changed.filter((f) => !mine.has(f));
  if (stray.length) throw new Error("land: STOP, files this run did not write changed under it: " + stray.join(", ") + ". A peer? Nothing committed");
  if (!commit) { log("  --no-commit: " + v + " built, nothing committed; would stage " + changed.join(", ")); return { v, osha, sha: null }; }
  git("add", "--", ...changed);
  git("commit", "-q", "-m", v + ": " + notes.s.trim(), ...(notes.body ? ["-m", String(notes.body)] : []));
  const subject = git("log", "-1", "--format=%s"), sha = git("rev-parse", "HEAD");
  if (!subject.startsWith(v + ": ")) throw new Error("land: the commit's subject lacks its " + v + ": prefix: " + subject);
  log("  ok    committed " + sha.slice(0, 8) + " " + subject);
  log(git("diff", "--stat", osha, sha).split("\n").slice(-1)[0]);
  log("\nNot pushed. On his typed yes, in PowerShell 7:\n");
  log("git -C \"" + repo + "\" fetch origin; if ((git -C \"" + repo + "\" rev-parse origin/master) -eq '" + osha + "') { git -C \"" + repo + "\" push origin " + sha + ":master } else { 'origin moved: land again' }");
  return { v, osha, sha };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  const argv = process.argv.slice(2), pairFiles = [];
  for (let i; (i = argv.indexOf("--pairs")) >= 0;) pairFiles.push(resolve(argv.splice(i, 2)[1]));
  const ri = argv.indexOf("--repo"), repo = ri >= 0 ? resolve(argv.splice(ri, 2)[1]) : REPO;
  const flag = (k) => { const i = argv.indexOf(k); if (i >= 0) argv.splice(i, 1); return i >= 0; };
  const fetch = !flag("--no-fetch"), build = !flag("--no-build"), commit = !flag("--no-commit");
  if (argv.length !== 1) { console.error("usage: node tools/land.mjs <notes.json> [--pairs <pairs.json>]... [--no-fetch] [--no-build] [--no-commit] [--repo <dir>]"); process.exit(2); }
  try { land({ notes: JSON.parse(readFileSync(argv[0], "utf8")), pairFiles, repo, fetch, build, commit }); }
  catch (e) { console.error(String(e.message || e)); process.exit(1); }
}
