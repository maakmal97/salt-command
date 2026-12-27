#!/usr/bin/env node
/* tools/bump.mjs: ONE VERSION, ITS NUMBER READ OFF ORIGIN (build speed fix 7; the landing-kit skill).
 *
 * A phone approval folds within a minute as evolution[0].v + 1 and the fold wins the number, so the number is read at
 * the bump from origin's master, never from this checkout's (which may be a base origin has left). The master's one
 * evolution entry is replaced (CLAUDE.md rule 1), LAST_UPDATED is stamped in Kuala Lumpur time, and tools/changelog.mjs
 * then records the new entry beside the master. Sync, build and gate are tools/land.mjs's; this writes the version only.
 *
 *   node tools/bump.mjs <notes.json> [--ref origin/master] [--repo <dir>]
 *   notes.json: {"t": "TITLE IN CAPITALS", "n": ["<b>PART.</b> what he will see", ...], "kind": "major" | "minor" | "fix"}
 *
 * The kind raises the version every screen shows (tools/version.mjs), read off origin as the number is: stmt/version.js and the
 * Desk's screen in the master, and the entry keeps it as "app". A fold never comes this way, so it never raises it.
 *
 * The master is SALT_MASTER, else <repo>/master/salt_command.html; its changelog.json sits beside it. Writes nothing and
 * exits 1 when origin's master cannot be read, the notes are empty or carry an em dash, the master is ahead of origin's
 * next number, the version it replaces is not in the changelog, or the changelog already holds the next number (a bump
 * ran here already: take origin's changelog.json back, git checkout <ref> -- master/changelog.json, and run it again).
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { HOME, COPIES, KINDS, versionIn, raise, say, draw } from "./version.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const two = (x) => String(x).padStart(2, "0");

/* the number of a master's evolution[0], or NaN */
export const versionOf = (text) => { const m = /const evolution=\[\{\s*"?v"?\s*:\s*['"]v(\d+)['"]/.exec(text || ""); return m ? +m[1] : NaN; };

/* the master with its one entry replaced and its stamp moved */
export function bumpText(text, entry, stamp) {
  const open = text.indexOf("const evolution=[");
  const close = open < 0 ? -1 : text.indexOf("}];", open);
  if (close < 0) throw new Error("bump: the master has no closed evolution array");
  if (!/const LAST_UPDATED='[^']*';/.test(text)) throw new Error("bump: the master has no LAST_UPDATED");
  return (text.slice(0, open) + "const evolution=[" + JSON.stringify(entry) + "];" + text.slice(close + 3))
    .replace(/const LAST_UPDATED='[^']*';/, () => "const LAST_UPDATED='" + stamp + "';");
}

/* the notes a version carries: a title t and at least one note in n, and no em dash in them or in the words beside them
   (tools/land.mjs passes the commit's subject and body, and asks before it writes anything) */
export function checkNotes(notes, more = []) {
  const { t, n, kind } = notes || {};
  if (typeof t !== "string" || !t.trim() || !Array.isArray(n) || !n.length || !n.every((x) => typeof x === "string" && x.trim())) throw new Error("bump: the notes need a title t and at least one note in n");
  if (/\u2014/.test([t, ...n, ...more.map(String)].join(""))) throw new Error("bump: the notes carry an em dash");
  if (!KINDS.includes(kind)) throw new Error("bump: the notes need a kind, " + KINDS.join(", ") + ": it raises the version every screen shows");
}

export function bump({ notes, repo = REPO, ref = "origin/master", master = process.env.SALT_MASTER || join(repo, "master", "salt_command.html"), now = Date.now() }) {
  checkNotes(notes);
  const { t, n, kind } = notes;
  const theirs = (file) => execFileSync("git", ["-C", repo, "show", ref + ":" + file], { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] });
  let origin, app;
  try { origin = theirs("master/salt_command.html"); app = raise(versionIn(theirs(HOME)), kind); }
  catch (e) { throw new Error("bump: cannot read " + ref + "'s master and " + HOME + " in " + repo + ": fetch first"); }
  const src = readFileSync(master, "utf8"), log = join(dirname(master), "changelog.json");
  const ov = versionOf(origin), lv = versionOf(src);
  if (!(ov > 0) || !(lv > 0)) throw new Error("bump: no evolution[0].v in " + (ov > 0 ? "the master" : ref + "'s master"));
  const v = "v" + (ov + 1), have = new Set(JSON.parse(readFileSync(log, "utf8")).map((e) => e.v));
  if (lv > ov + 1) throw new Error("bump: the master is at v" + lv + ", ahead of " + ref + "'s next number " + v);
  if (have.has(v)) throw new Error("bump: " + v + " is already in " + log + ": a bump ran here already, or this changelog is not " + ref + "'s. Take it back (git checkout " + ref + " -- master/changelog.json) and run again");
  if (lv !== ov + 1 && !have.has("v" + lv)) throw new Error("bump: v" + lv + ", the version this replaces, is not in " + log + ": run node tools/changelog.mjs first");
  const kl = new Date(now + 8 * 3600e3);
  const d = two(kl.getUTCDate()) + " " + MON[kl.getUTCMonth()] + " " + kl.getUTCFullYear();   /* DD Mon YYYY, as every entry dated the 1st to the 9th has it */
  const stamp = two(kl.getUTCDate()) + " " + MON[kl.getUTCMonth()] + " " + kl.getUTCFullYear() + ", " + two(kl.getUTCHours()) + ":" + two(kl.getUTCMinutes()) + " KL";
  const was = COPIES.map((f) => join(repo, f)).filter(existsSync).map((f) => [f, readFileSync(f, "utf8")]);
  writeFileSync(master, draw(bumpText(src, { v, app, d, t, n }, stamp), app));
  for (const [f, s] of was) writeFileSync(f, say(s, app));
  const c = spawnSync(process.execPath, [join(REPO, "tools", "changelog.mjs")], { cwd: repo, encoding: "utf8", env: { ...process.env, SALT_MASTER: master } });
  if (c.status !== 0) { writeFileSync(master, src); for (const [f, s] of was) writeFileSync(f, s); throw new Error("bump: tools/changelog.mjs failed, the master put back: " + (c.stdout + c.stderr).trim()); }
  return { v, app, d, stamp, from: ov };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  const argv = process.argv.slice(2), opt = (k) => { const i = argv.indexOf(k); if (i < 0) return null; const v = argv[i + 1]; argv.splice(i, 2); return v; };
  const repo = resolve(opt("--repo") || REPO), ref = opt("--ref") || "origin/master";
  if (argv.length !== 1) { console.error("usage: node tools/bump.mjs <notes.json> [--ref origin/master] [--repo <dir>]"); process.exit(2); }
  try {
    const r = bump({ notes: JSON.parse(readFileSync(argv[0], "utf8")), repo, ref });
    console.log(r.v + " " + r.d + ", " + r.app + " on every screen (" + ref + " is at v" + r.from + "; stamped " + r.stamp + ")");
  } catch (e) { console.error(String(e.message || e)); process.exit(1); }
}
