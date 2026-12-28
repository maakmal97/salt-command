#!/usr/bin/env node
/* tools/land.mjs: A LANDING AS ONE COMMAND, ENDING AT THE PUSH IT PRINTS (build speed fix 7; the landing-kit
 * skill, A.7, and docs/WORKING.md).
 *
 *   node tools/land.mjs <notes.json> [--pairs <pairs.json>]... [--no-fetch] [--no-build] [--no-commit] [--repo <dir>]
 *   notes.json: tools/bump.mjs's {"t", "n", "kind"} and "s", the commit's one-sentence subject (written after "vNNN: "), with an
 *   optional "body" (its lines, the Co-Authored-By line among them)
 *
 * In order, stopping at the first fault: the notes (a title, a note, a subject, and no em dash in t, n, s or body) and
 * --no-build refused where tools/build.mjs exists, both before anything is fetched or written; fetch origin; STOP unless
 * HEAD holds origin/master (origin moved: git checkout -B <branch> origin/master; take whole only the step's files origin
 * did not touch, git diff --stat <base> origin/master; carry the rest, the master and test/verify.mjs among them, as
 * --pairs; then run again); STOP on a tracked file changed but not staged (files staged before, such as those taken
 * whole, ride in the commit), and on a file neither tracked nor ignored (a new file the step needs is staged first; a
 * peer's _to_fold.json is folded first); apply the pairs, all or nothing (tools/patch.mjs); the four syncs (engine, book,
 * geography, design); the version, its number read off origin (tools/bump.mjs); the extract (tools/ledger.mjs); build;
 * gate; commit the files this run wrote, by name, as "vNNN: <s>", the subject read back. --no-build skips the syncs,
 * extract, build and gate, for a checkout that is not a desk: every landing moves the master, so a checkout holding
 * tools/build.mjs is refused it.
 *
 * IT NEVER PUSHES. A push to master deploys, so the session pushes a branch, opens its pull request and merges it once its checks are
 * green, with no ask (his word of 27 Dec 2026: CLAUDE.md, "Which check a push needs"). The run ends by printing the push straight to
 * master, for when Actions is refused, guarded so it goes only while origin is where this landed.
 * The suite is not run here: it runs once on the unbumped tree before this (one full suite a
 * piece of work), and this run is the number, build and gate taken last, within a minute of the push.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { applyPairs } from "./patch.mjs";
import { bump, checkNotes } from "./bump.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const VERSION_FILES = ["master/salt_command.html", "master/changelog.json", "stmt/version.js", "src/ob/version.js"];
/* public/_headers is the engine's sync's: the page's policy follows SALT_ENGINE (tools/engine.mjs) */
const BUILD_FILES = ["public/desk.html", "public/rev.json", "public/_headers", "ledger/ledger.json", "ledger/schema.json"];
/* a folder a build writes beside its named files. The Desk serves no face, so no build writes a folder, and a file in
   public/fonts/ is a stray */
const BUILD_DIRS = [];

/* the files changed under this run that it did not write: none, or the run STOPs before committing */
export function strays(changed, mine, build) {
  return changed.filter((f) => !mine.has(f) && !(build && BUILD_DIRS.some((d) => f.startsWith(d))));
}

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
  checkNotes(notes, [notes.s, notes.body || ""]);
  if (!build && existsSync(join(repo, "tools", "build.mjs"))) throw new Error("land: --no-build on a desk checkout: every landing moves the master, so it syncs, builds and gates. Run it without --no-build");

  if (fetch) { git("fetch", "origin"); log("  ok    fetched origin"); }
  const osha = git("rev-parse", "origin/master");
  try { git("merge-base", "--is-ancestor", osha, "HEAD"); }
  catch (e) { throw new Error("land: STOP, origin/master (" + osha.slice(0, 8) + ") is not in HEAD: origin moved. git checkout -B <branch> origin/master; take whole only the step's files origin did not touch (git diff --stat <base> origin/master); carry the rest, the master and test/verify.mjs among them, as --pairs; then run this again"); }
  const unstaged = git("diff", "--name-only").split("\n").filter(Boolean);
  if (unstaged.length) throw new Error("land: STOP, tracked files changed but not staged: " + unstaged.join(", ") + ". Stage what belongs to the step, put back the rest");
  const untracked = git("ls-files", "--others", "--exclude-standard").split("\n").filter(Boolean);
  if (untracked.length) throw new Error("land: STOP, files neither tracked nor ignored: " + untracked.join(", ") + ". Stage a new file the step needs, move the rest out; a peer's _to_fold.json is folded first");
  log("  ok    level: HEAD holds origin/master " + osha.slice(0, 8));

  const pairs = pairFiles.flatMap((f) => JSON.parse(readFileSync(f, "utf8")));
  const patched = pairs.length ? applyPairs(pairs, (f) => readFileSync(join(repo, f), "utf8")) : new Map();
  for (const [f, s] of patched) writeFileSync(join(repo, f), s);
  if (pairs.length) log("  ok    " + pairs.length + " pairs over " + patched.size + " files, every needle once");

  if (build) for (const t of ["engine", "booksync", "geosync", "designsync"]) node(t + " --sync", [join(repo, "tools", t + ".mjs"), "--sync"]);
  const b = bump({ notes: { t: notes.t, n: notes.n, kind: notes.kind }, repo, master: env.SALT_MASTER }), v = b.v;
  log("  ok    bumped to " + v + ", " + b.app + " on every screen (origin/master is at v" + b.from + "), stamped " + b.stamp);
  if (build) {
    node("the extract", [join(repo, "tools", "ledger.mjs")]);
    node("build", [join(repo, "tools", "build.mjs")]);
    node("gate", [join(repo, "tools", "gate.mjs")]);
  }

  const mine = new Set([...patched.keys(), ...VERSION_FILES, ...(build ? BUILD_FILES : [])]);
  const changed = git("diff", "--name-only").split("\n").filter(Boolean);
  const stray = strays(changed, mine, build);
  if (stray.length) throw new Error("land: STOP, files this run did not write changed under it: " + stray.join(", ") + ". A peer? Nothing committed");
  if (!commit) { log("  --no-commit: " + v + " built, nothing committed; would stage " + changed.join(", ")); return { v, osha, sha: null }; }
  git("add", "--", ...changed);
  git("commit", "-q", "-m", v + ": " + notes.s.trim(), ...(notes.body ? ["-m", String(notes.body)] : []));
  const subject = git("log", "-1", "--format=%s"), sha = git("rev-parse", "HEAD");
  if (!subject.startsWith(v + ": ")) throw new Error("land: the commit's subject lacks its " + v + ": prefix: " + subject);
  log("  ok    committed " + sha.slice(0, 8) + " " + subject);
  log(git("diff", "--stat", osha, sha).split("\n").slice(-1)[0]);
  log("\nNot pushed. Push it to a branch, open the pull request and merge when green (his standing yes). Straight to master, in PowerShell 7:\n");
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
