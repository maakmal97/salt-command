#!/usr/bin/env node
/* tools/patch.mjs: EXACT-TEXT PAIRS, EACH NEEDLE ONCE, OR NOTHING WRITTEN (01 Dec 2026, build speed fix 7).
 *
 * A landing re-applies a worktree's step onto a moved origin tip (docs/WORKING.md, "Re-landing after origin took the
 * number"; the landing-kit skill, A.2 and A.3). Every landing rebuilt this script in a scratchpad; it is tracked here.
 *
 *   node tools/patch.mjs <pairs.json>...                  apply them to this checkout: all or nothing
 *   node tools/patch.mjs <pairs.json>... --ref <ref>      prove them on <ref>'s files (git show), write nothing
 *   node tools/patch.mjs --make <base> [<path>...]        print the pairs that turn <base> into the working files
 *   ... --repo <dir>                                      another checkout than this one
 *
 * pairs.json: [{"file": "stmt/words.js", "find": "old text", "replace": "new text"}, ...]. Pairs on one file apply in
 * order, each needle counted in the text the pairs before it left: found other than exactly once (a second copy that
 * overlaps the first counting), or a pair that changes nothing, and the run stops with nothing written (exit 1). A file is
 * named from the repository's root, slashes either way and ./ allowed, so one file named two ways is one file; a path that
 * is absolute or leaves the repository is refused.
 * --make diffs each changed file at three lines of context and widens it until every needle is unique and the pairs
 * rebuild the working file byte for byte; a file added, deleted or binary cannot be a pair and is named on stderr to be
 * taken whole (git checkout <sha> -- <file>). It reads tracked files only: commit the step first (landing-kit A.1), or a
 * new file it never saw is left behind.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, resolve, dirname, posix } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const git = (repo, args) => execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] });

/* a pair's file as the repository names it: forward slashes, no ./ or a/../, never absolute nor outside the repository */
export function repoPath(file) {
  const p = posix.normalize(file.replace(/\\/g, "/"));
  if (p === "." || p.startsWith("/") || /^[A-Za-z]:/.test(p) || p === ".." || p.startsWith("../")) throw new Error("patch: a pair's file must lie inside the repository, named from its root: " + JSON.stringify(file));
  return p;
}

/* the pairs applied in memory: a Map of file (as repoPath names it) to its new text, or a throw naming the pair at fault */
export function applyPairs(pairs, read) {
  if (!Array.isArray(pairs) || !pairs.length) throw new Error("patch: no pairs");
  const out = new Map();
  for (const { file: named, find, replace } of pairs) {
    if (typeof named !== "string" || typeof find !== "string" || !find || typeof replace !== "string") throw new Error("patch: a pair needs file, a non-empty find and a replace");
    const file = repoPath(named);
    const s = out.has(file) ? out.get(file) : read(file);
    const at = s.indexOf(find), again = at < 0 ? -1 : s.indexOf(find, at + 1);
    if (at < 0 || again >= 0) throw new Error("patch: " + file + ": found " + (at < 0 ? "nowhere" : "more than once") + ": " + JSON.stringify(find.slice(0, 80)));
    const t = s.slice(0, at) + replace + s.slice(at + find.length);
    if (t === s) throw new Error("patch: " + file + ": the pair changes nothing: " + JSON.stringify(find.slice(0, 80)));
    out.set(file, t);
  }
  return out;
}

/* one file's diff as pairs: each hunk's old side (context and removed lines) and new side (context and added lines) */
export function hunks(diff) {
  const pairs = [];
  let old = null, neu = null, last = "";
  const close = () => { if (old) pairs.push({ find: old.join(""), replace: neu.join("") }); };
  for (const l of diff.split("\n")) {
    if (l.startsWith("@@")) { close(); old = []; neu = []; continue; }
    if (!old) continue;
    const c = l[0], body = l.slice(1) + "\n";
    if (c === " ") { old.push(body); neu.push(body); }
    else if (c === "-") old.push(body);
    else if (c === "+") neu.push(body);
    else if (c === "\\") {   /* "\ No newline at end of file": the line before it has no newline on its side */
      if (last !== "+") old[old.length - 1] = old[old.length - 1].slice(0, -1);
      if (last !== "-") neu[neu.length - 1] = neu[neu.length - 1].slice(0, -1);
    } else continue;
    last = c;
  }
  close();
  return pairs;
}

/* the pairs that turn <base> into the working files, widened until each rebuilds its file exactly */
export function makePairs(repo, base, paths = []) {
  const whole = [], pairs = [];
  const status = git(repo, ["diff", "--name-status", "--no-renames", base, "--", ...paths]).split("\n").filter(Boolean).map((l) => l.split("\t"));
  const binary = new Set(git(repo, ["diff", "--numstat", "--no-renames", base, "--", ...paths]).split("\n").filter((l) => l.startsWith("-\t-\t")).map((l) => l.split("\t")[2]));
  for (const [st, file] of status) {
    if (st !== "M" || binary.has(file)) { whole.push(st + " " + file); continue; }
    const from = git(repo, ["show", base + ":" + file]), to = readFileSync(join(repo, file), "utf8");
    let got = null;
    for (const u of [3, 10, 30, 100, 300, 1000]) {
      const ps = hunks(git(repo, ["diff", "-U" + u, "--no-renames", "--no-color", "--no-ext-diff", base, "--", file])).map((p) => ({ file, ...p }));
      try { if (applyPairs(ps, () => from).get(file) === to) { got = ps; break; } } catch (e) { /* a needle repeats: widen */ }
    }
    if (!got) throw new Error("patch: " + file + ": no context up to 1000 lines gives unique needles that rebuild it");
    pairs.push(...got);
  }
  return { pairs, whole };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  const argv = process.argv.slice(2), opt = (k) => { const i = argv.indexOf(k); if (i < 0) return null; const v = argv[i + 1]; argv.splice(i, 2); return v; };
  const repo = resolve(opt("--repo") || REPO), ref = opt("--ref"), base = opt("--make");
  try {
    if (base) {
      const { pairs, whole } = makePairs(repo, base, argv);
      process.stdout.write(JSON.stringify(pairs, null, 1) + "\n");
      console.error("patch: " + pairs.length + " pairs over " + new Set(pairs.map((p) => p.file)).size + " files from " + base + ", each rebuilding its file" + (whole.length ? "; take whole: " + whole.join(", ") : ""));
    } else {
      if (!argv.length) { console.error("usage: node tools/patch.mjs <pairs.json>... [--ref <ref>] [--repo <dir>] | --make <base> [<path>...]"); process.exit(2); }
      const pairs = argv.flatMap((f) => JSON.parse(readFileSync(f, "utf8")));
      const files = applyPairs(pairs, ref ? (f) => git(repo, ["show", ref + ":" + f]) : (f) => readFileSync(join(repo, f), "utf8"));
      if (!ref) for (const [f, s] of files) writeFileSync(join(repo, f), s);
      console.log("patch: " + pairs.length + " pairs over " + files.size + " files, every needle once" + (ref ? " on " + ref + ", nothing written" : ""));
    }
  } catch (e) { console.error(String(e.message || e)); process.exit(1); }
}
