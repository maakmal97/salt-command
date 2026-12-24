/* tools/staff-account.mjs: A STAFF ACCOUNT, GIVEN OR STOPPED (idea 6b; stmt/staff.js).
 *
 *   node tools/staff-account.mjs --code AB5-KUL          gives the code a spare Counter account at tier 2, or gives a stopped one its tier back
 *   node tools/staff-account.mjs --code AB5-KUL --stop   tier 3: every door shuts for it at the next publish
 *
 * It writes two committed files, codes and usernames alone: statements/_users.json (whose account) and statements/_admins.json (which tier). It mints
 * nothing and reads no secret, so it runs anywhere; the publish after the push marks the record, and the owner then sends the account its sign-in from
 * Salt Admin as any other's. A code, never a name: the name behind it goes in the vault on his phone (CLAUDE.md rule 2).
 *
 * THE LAST FREE SPARE, NEVER THE NEXT. A new customer's code is bound to the FIRST free spare by every publish, and the committed file learns of it only
 * at the day's export, so a staff code that took the first would take the account of a customer booked this morning. Under POOL_LOW free it refuses,
 * since the last is then close to the first: top the pool up first.
 * A STOPPED ACCOUNT KEEPS ITS LINE, or its username would be a spare again and a new customer would be given an account whose password staff knew. */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ADMIN_CODE_RE, ADMIN_TIERS, adminMap } from "../stmt/admins.js";
import { freeSpares, oneCodeEach, POOL_LOW } from "./stmt-pool.mjs";

/** The two files as they should stand: {users, admins, did}. Throws, in words, where the act cannot be taken. Pure: `free` is freeSpares's own list. */
export function staffPlan(users, admins, free, code, stop) {
  if (!ADMIN_CODE_RE.test(String(code || ""))) throw new Error(JSON.stringify(code || "") + " is not a staff code: A, the initial, the length, a dash, the place, as AB5-KUL");
  const tiers = adminMap(admins), had = tiers[code], { owner, staff, stopped } = ADMIN_TIERS;
  if (had === owner) throw new Error(code + " is the owner's own account; its tier is not this tool's to change");
  if (stop) {
    if (had !== staff) throw new Error(code + (had === stopped ? " is stopped already" : " is no staff account"));
    return { users, admins: Object.assign({}, admins, { [code]: stopped }), did: "stopped " + code };
  }
  if (had === staff) throw new Error(code + " is a staff account already");
  if (had === stopped) return { users, admins: Object.assign({}, admins, { [code]: staff }), did: "gave " + code + " its tier back, on the account it had" };
  if (Object.hasOwn(users, code)) throw new Error(code + " holds an account and no tier; read statements/_users.json first");
  if (free.length < POOL_LOW) throw new Error("only " + free.length + " spare accounts are free; top the pool up to " + POOL_LOW + " or more first");
  const next = Object.assign({}, users, { [code]: free[free.length - 1] });
  oneCodeEach(next);
  return { users: Object.fromEntries(Object.entries(next).sort(([a], [b]) => (a < b ? -1 : 1))),
    admins: Object.assign({}, admins, { [code]: staff }), did: "gave " + code + " the spare account " + next[code] };
}

const HERE = fileURLToPath(import.meta.url);
if (process.argv[1] && resolve(process.argv[1]) === HERE) {
  const at = process.argv.indexOf("--code"), root = join(dirname(HERE), "..", "statements");
  const file = (n) => join(root, n), read = (n) => JSON.parse(readFileSync(file(n), "utf8"));
  try {
    const users = read("_users.json"), admins = read("_admins.json");
    const plan = staffPlan(users, admins, freeSpares(root, users), at > 0 ? process.argv[at + 1] : "", process.argv.includes("--stop"));
    if (plan.users !== users) writeFileSync(file("_users.json"), JSON.stringify(plan.users, null, 2) + "\n");
    writeFileSync(file("_admins.json"), JSON.stringify(plan.admins, null, 2) + "\n");
    console.log(plan.did + ". Commit statements/_users.json and statements/_admins.json; the publish after the push puts it live.");
  } catch (e) { console.error("STOP  " + e.message); process.exitCode = 1; }
}
