/* tools/stmt-pool.mjs: THE SPARE ACCOUNTS (D15, his answer of 24 Sep 2026: accounts ready on day one).
 *
 * A SPARE is an account the laptop mints before anybody needs it (`node tools/stmt-account.mjs --pool`):
 * a username, its record sealed with an empty bundle, and its password sealed under the master as
 * pwMaster, filed in the newest issue's _kv beside every other record and marked `spare: true`. It is
 * FREE while no code in statements/_users.json holds its username. The fold binds the next free one to
 * a new code at Add ID, which is one line in _users.json, and the publish in the same run seals that
 * customer's statement and price list into it, so a walk-in can sign in within the fold's few minutes.
 *
 * NO KEY AND NO MASTER HERE, and none is needed: this reads committed files and nothing else, which is
 * why the fold in CI may call it. It imports nothing of the statements run, so the fold never loads one.
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

/* fifty, his "Both A and B" of 17 Nov 2026 (ten until then, his figure of 24 Sep): every spare is one more small record on every
   publish, and only a mint holding the master makes one (the laptop's, and since 18 Dec 2026 the day's export in the cloud), so the
   pool is large enough that a batch is seldom due. Salt Admin
   says the pool is low under POOL_LOW (stmt/owner.js carries the same figure, pinned by the suite), and one line tops it up to
   POOL_SIZE again. */
export const POOL_SIZE = 50;
export const POOL_LOW = 10;

/** The issue the publish reads: the newest YYYY-MM folder holding a _kv. */
export function newestIssue(root) {
  let latest = null;
  for (const d of readdirSync(root).filter((x) => /^\d{4}-\d{2}$/.test(x)).sort()) {
    if (existsSync(join(root, d, "_kv"))) latest = d;
  }
  return latest;
}

/** A record is a spare while it is marked one and no code holds its username (`byUser`: username to code). */
export const isSpare = (rec, byUser) => !!rec && rec.spare === true && !byUser[rec.u];

/* ONE USERNAME, ONE CODE. "The next" spare is the same on every machine, so two folds made from one base
   take the same one, and git merges their two one-line additions to _users.json without a conflict: two
   codes would then hold one account, and the publish would seal whichever sorts last into it. The fold,
   the gate and the publish each refuse such a file before anything is written. */
export function oneCodeEach(users) {
  const by = {};
  for (const c of Object.keys(users || {}).sort()) (by[users[c]] = by[users[c]] || []).push(c);
  const shared = Object.keys(by).filter((u) => by[u].length > 1).map((u) => u + " is held by " + by[u].join(" and "));
  if (shared.length) throw new Error("statements/_users.json gives one username to two codes: " + shared.join("; ")
    + ". Keep it on the code given it first (git log statements/_users.json), delete the other's line, and "
    + "node tools/stmt-account.mjs --mint on the laptop gives that one its own");
  return users;
}

/** The free spares in the newest issue, sorted by batch and then username, so "the next" is the same on every machine. */
export function freeSpares(root, users) {
  const issue = newestIssue(root);
  if (!issue) return [];
  const byUser = {};
  for (const c of Object.keys(users || {})) byUser[users[c]] = c;
  const dir = join(root, issue, "_kv");
  const out = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json")).sort()) {
    let rec = null;
    try { rec = JSON.parse(readFileSync(join(dir, f), "utf8")); } catch (e) { continue; }
    if (isSpare(rec, byUser)) out.push({ u: rec.u, batch: Number.isInteger(rec.batch) ? rec.batch : 0 });
  }
  /* BATCH FIRST, then username (17 Nov 2026, Fable's re-check). Every publish binds a new ID to the first of these, from git's _users.json and the
     export's watermark, so a spare that sorted ahead of one already bound and not yet exported would move that customer to another username.
     A top-up's spares carry a batch past every older one (tools/stmt-account.mjs nextBatch), so they always come after: no top-up changes
     "the next" spare. A spare from before carries none and is batch 0, so the order of the spares that were there is unchanged. */
  return out.sort((a, b) => a.batch - b.batch || (a.u < b.u ? -1 : a.u > b.u ? 1 : 0)).map((x) => x.u);
}
