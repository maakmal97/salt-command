/* test/user-folder.mjs: THE REPO IS PUBLIC (the review of M1b P6 and P7a, 08 Dec 2026; its own section from 08 Dec 2026, his word of
 * the same day, so a Notes push runs it). No tracked text file spells a Windows user folder, a drive's or Git Bash's: the laptop's
 * data home is built from the home folder (tools/book.mjs), never written out. The files are what `git ls-files -z` lists, less any
 * holding a NUL (a font, an image); a file listed but not in this copy (a mutation lane leaves .claude out) is not read. The floor
 * counts files READ, so a listing that names files the copy lacks cannot pass as a scan. Mutations: ./user-folder.mutations.json.
 * Every name here is invented. */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const REPO = fileURLToPath(new URL("..", import.meta.url));

export async function run({ ok }) {
  const USER_DIR = /(?:\b[a-z]:|\/[a-z])[\\/]+users[\\/]+(?!<)[^\\/\s"'`<>]+/i;
  const ls = spawnSync("git", ["ls-files", "-z"], { cwd: REPO, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const tracked = ls.status === 0 ? ls.stdout.split("\0").filter(Boolean) : [];
  const spelt = [];
  let read = 0;
  for (const f of tracked) {
    if (!existsSync(join(REPO, f))) continue;
    const buf = readFileSync(join(REPO, f));
    if (buf.includes(0)) continue;
    read++;
    const m = USER_DIR.exec(buf.toString("utf8"));
    if (m) spelt.push(f + " " + m[0]);
  }
  ok(ls.status === 0 && read > 1000 && spelt.length === 0,
    "no tracked file spells a Windows user folder, the data home's default included: " + JSON.stringify([ls.status, tracked.length, read, spelt]));
}
