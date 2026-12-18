/* tools/stmt-account.mjs: AN ACCOUNT FOR AN ID THAT HAS NONE (v707, his instruction of 18 Sep 2026).
 *
 * "An add ID, or amend ID, is applicable to the accounts available for sign in. Their password will
 * be minted properly."
 *
 * WHAT WAS MISSING. The fold mints a USERNAME when an ID is registered (mintUsernames in fold.mjs)
 * and stops there. A username is an address; an account is a record with a verifier, a wrap of the
 * content key, and a sealed bundle. Those are made by make_statements at an issue, on the laptop,
 * because that is where the content key lives. So somebody added between issues had an address and
 * nothing behind it, and could not sign in at all until the next monthly run. Two were in exactly
 * that state when this was written.
 *
 * WHERE IT MAY RUN. The account mint (--mint), the laptop, and nowhere else, for the same reason
 * stmt-seal.mjs does: statements/_secrets.json holds the content key and, beside it, the master, and
 * the mint writes each password in the clear beside it for Send. The pool (--pool) also runs in the
 * cloud since 18 Dec 2026, below. Everything it writes is a
 * committed file, so the next publish picks it up with no further step. v771: the master is read
 * from that file, with an environment variable of either name overriding it, which is the rule every
 * other tool here follows; v707 read the environment alone and refused a laptop that already had it.
 *
 * AND THE POOL IN THE CLOUD (18 Dec 2026; the laptop was lost on 17 Dec, and his pick "Accounts first"):
 * with no statements/_secrets.json, `--pool` runs where STMT_KEY and STMT_MASTER are BOTH in the
 * environment, which is the day's export in cloud-commit.yml once he has saved the master as a GitHub
 * Actions secret. The same proofs stand (the master unwraps a record, the key opens one), and no plain
 * password is written there: each spare's password lives only as its pwMaster, which Salt Admin opens.
 * `--if-low` tops up only when fewer than POOL_LOW are free, so the export mints a batch about once a
 * month and stands down on every other day. The account mint (--mint) stays the laptop's.
 *
 * WHAT IT WILL NOT DO:
 *   - touch an account that already exists. It mints for a code with NO record, and nothing else;
 *     re-issuing a password for somebody who has one is stmt-seal's business, not this.
 *   - mint for a bucket, which is not its own person (his ruling of 13 Sep 2026).
 *   - (17 Dec 2026: a supplier is minted too; it has an account so Order for them reaches it.)
 *   - start unless the master it has unwraps an existing record, so a wrapMaster it writes can
 *     never be under a passphrase that opens nothing, and unless the key opens one (S14), so a
 *     record it seals is under the key the publish holds.
 *
 *   node tools/stmt-account.mjs --check    say who has no account, write nothing
 *   node tools/stmt-account.mjs --mint     mint one for each of them
 *   node tools/stmt-account.mjs --pool     top the pool of spare accounts up to fifty free (D15);
 *                                          --count N for another figure, --check to write nothing,
 *                                          --if-low to stand down unless fewer than POOL_LOW are free
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { resolve, dirname, join, basename } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { contentKey, newPassword, newUsername, makeVerifier, wrapKey, unwrapKey, encryptText, encryptWith, decryptWith, userFor, usersJson, USERNAME_RE } from "./stmt-crypto.mjs";
import POSITION_ENGINE from "../engine/position.mjs";
import { newestIssue, freeSpares, POOL_SIZE, POOL_LOW } from "./stmt-pool.mjs";
import { spawnSync } from "node:child_process";
import { d1Rows, commandArgs } from "./d1json.mjs";
import { againIfLapsed } from "./cloudflare.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Every roster code that ought to have an account, and what it is missing. */
export function accountGaps(roster, users, kvNames) {
  const have = new Set(kvNames || []);
  const out = { noAccount: [], noUsername: [], skipped: [] };
  for (const code of roster || []) {
    if (POSITION_ENGINE.isBucket(code)) { out.skipped.push(code + " (a bucket is not its own person)"); continue; }
    /* 17 Dec 2026 (his answer A, "Give suppliers a Counter account"): a supplier is no longer skipped; it has an account so Order for them reaches it */
    const u = users[code];
    if (!u) { out.noUsername.push(code); continue; }
    if (!have.has(u)) out.noAccount.push({ code, u });
  }
  return out;
}

/* v767: WHO IS STUCK, ANSWERABLE WITHOUT THE MASTER. The mint refuses outright where the master is
   not in the environment, which is right, but it means the question "is anybody stuck?" could only
   be asked by somebody already able to fix it. This reads the records and the map and nothing else. */
export function whoIsStuck(root, opts = {}) {
  const here = resolve(root);
  const issue = newestIssue(here);
  if (!issue) return [];
  const kvDir = join(here, issue, "_kv");
  const kvNames = existsSync(kvDir) ? readdirSync(kvDir).filter((f) => f.endsWith(".json")).map((f) => basename(f, ".json")) : [];
  const usersFile = join(here, "_users.json");
  const users = existsSync(usersFile) ? JSON.parse(readFileSync(usersFile, "utf8")) : {};
  const roster = opts.roster || (() => {
    const book = JSON.parse(readFileSync(join(REPO, "ledger", "book.json"), "utf8"));
    return (book.state && book.state.roster) || book.roster || [];
  })();
  const g = accountGaps(roster, users, kvNames);
  return g.noAccount.map((x) => x.code).concat(g.noUsername);
}

/* v767, his instruction of 21 Sep 2026: AN ID ADDED IS AN ACCOUNT, WITHOUT BEING ASKED.
 *
 * WHERE IT CAN RUN, stated rather than wished. An account is a record sealed under the CONTENT KEY,
 * which lives in statements/_secrets.json, with a password sealed under HIS master. So the fold that
 * mints the USERNAME in CI does not mint the ACCOUNT behind it. Since 18 Dec 2026 (the laptop lost)
 * a new ID is bound to a SPARE at the next publish instead, and the spares are topped up by the
 * day's export where he has saved STMT_MASTER as a GitHub Actions secret (mintPool, below); this
 * sweep, which writes plain passwords, stays the laptop's.
 * SO THE LAPTOP'S OWN CHAIN DOES IT, on every run, and the gap closes at the next update rather than
 * at the next monthly issue. Where the master is not in the environment it names exactly who is
 * stuck and the one command; it does not stop the run, because an update held over an account is a
 * worse trade than an account minted a run later.
 */
export async function accountSweep(root, opts = {}) {
  const here = resolve(root);
  if (!existsSync(join(here, "_secrets.json"))) return { ran: false, why: "not the laptop", minted: [], stuck: [] };
  /* D15: how many spare accounts are free, which needs no secret, so the chain can say when it runs low */
  const usersFile = join(here, "_users.json");
  const pool = freeSpares(here, existsSync(usersFile) ? JSON.parse(readFileSync(usersFile, "utf8")) : {}).length;
  let look = null;
  try { look = await mintAccounts(here, Object.assign({}, opts, { check: true })); }
  catch (e) {
    const why = String((e && e.message) || e);
    return { ran: false, why: /master passphrase/.test(why) ? "no master" : why, minted: [], stuck: whoIsStuck(here, opts), pool };
  }
  if (!look.minted.length) return { ran: true, why: "", minted: [], named: [], wrote: 0, stuck: [], pool };
  const did = await mintAccounts(here, opts);
  return { ran: true, why: "", minted: did.minted, named: did.named, failed: did.failed, wrote: did.wrote,
    stuck: did.failed.length ? whoIsStuck(here, opts) : [], pool };
}

/* What the chain says about a sweep, as lines rather than as printing, because a branch that can
   only be reached by running the whole update tool is a branch nothing can put a mutation through. */
export function sweepLines(sweep, opts = {}) {
  const L = (level, text) => ({ level, text });
  if (opts.dry) return [L("ok", "skipped (dry run)")];
  if (opts.error) return [L("warn", "the account sweep could not run: " + opts.error)];
  if (!sweep) return [L("warn", "the account sweep answered nothing at all")];
  if (!sweep.ran && sweep.why === "not the laptop")
    return [L("ok", "skipped: the content key lives on the laptop, and an account cannot be sealed anywhere else")];
  if (!sweep.ran && sweep.why !== "no master") return [L("warn", "the account sweep stopped: " + sweep.why)];
  const out = [];
  if (!sweep.ran) {
    out.push(sweep.stuck.length
      ? L("warn", sweep.stuck.join(", ") + " cannot sign in: an ID with a username and no account behind it. "
        + "The master passphrase goes in statements/_secrets.json beside the key, or in $env:STMT_MASTER; "
        + "then: node tools/stmt-account.mjs --mint")
      : L("ok", "every ID that should have an account has one, so no master was needed on this run"));
  } else {
    if (sweep.minted.length) {
      out.push(L("ok", "minted an account for " + sweep.minted.join(", ") + "; it goes live at the next publish"));
      if (sweep.named && sweep.named.length) out.push(L("ok", "and a username first for " + sweep.named.join(", ")));
    } else out.push(L("ok", "every ID that should have an account has one"));
    if (sweep.failed && sweep.failed.length) out.push(L("warn", "and could not mint: " + sweep.failed.join("; ")));
  }
  /* D15: THE POOL, said when it runs low, with the one line that tops it up. A spare is what lets an ID
     added at the fold sign in that same run; with none free it waits for a laptop update instead. */
  if (typeof sweep.pool === "number" && sweep.pool < POOL_LOW) {
    out.push(L("warn", (sweep.pool ? "only " + sweep.pool : "no") + " spare account" + (sweep.pool === 1 ? "" : "s")
      + " free, so an ID added after the last one waits for a laptop update to sign in. Top the pool up: node tools/stmt-account.mjs --pool"));
  }
  return out;
}

/* THE LAPTOP'S TWO SECRETS AND THE ISSUE THEY OPEN, the master proved before anything is written.
   One road for the account mint and the pool mint (D15), so the two can never disagree about where
   an account is filed or what date it carries. */
async function openIssue(here) {
  /* v771, his instruction of 21 Sep 2026 ("help me set the environment so the accounts can be
     minted"): THERE WAS NOTHING TO SET. statements/_secrets.json carries the master beside the key
     and every other tool reads it from there, an environment variable of either name overriding the
     file; v707 read the environment ALONE, so a laptop that already held the master was refused, and
     the sweep of v767 then reported him stuck on every run of the chain.
     IT IS NOT loadSecrets ITSELF, which returns as soon as a KEY is in the environment: in the cloud
     there is no file to fall back to and that is right, but here there is, and a shell holding
     STMT_KEY would lose the master sitting beside it in the file. Same rule, read out in full.
     TRIMMED, AND THE BOM STRIPPED, for the reason loadSecrets states: a passphrase with an invisible
     byte on it derives nothing and says nothing about why. */
  const secretsFile = join(here, "_secrets.json");
  const tr = (v) => String(v == null ? "" : v).trim();
  /* 18 Dec 2026: NO FILE IS THE CLOUD, and the cloud mints only with both secrets in its environment. A runner holding the key and
     not the master stops here, before the master's own refusal below, so the message names what the run is missing. */
  const laptop = existsSync(secretsFile);
  if (!laptop && !(tr(process.env.STMT_KEY) && tr(process.env.STMT_MASTER)))
    throw new Error("no statements/_secrets.json, and STMT_KEY and STMT_MASTER are not both in the environment: nothing was written");
  const onFile = laptop ? JSON.parse(readFileSync(secretsFile, "utf8").replace(/^\uFEFF/, "")) : {};
  const secrets = { key: tr(process.env.STMT_KEY) || tr(onFile.key) };
  if (!secrets.key) throw new Error("statements/_secrets.json carries no key");
  const master = tr(process.env.STMT_MASTER) || tr(onFile.master);
  if (!master) throw new Error("no master passphrase: put it in statements/_secrets.json beside the key, or set STMT_MASTER");

  const issue = newestIssue(here);
  if (!issue) throw new Error("no issue folder with a _kv in " + here);
  const kvDir = join(here, issue, "_kv");
  const kvNames = readdirSync(kvDir).filter((f) => f.endsWith(".json")).map((f) => basename(f, ".json"));

  /* THE MASTER IS PROVED BEFORE ANYTHING IS WRITTEN, against a record that already exists: a
     wrapMaster written under the wrong passphrase opens nothing and looks perfectly well formed. */
  let proved = false;
  for (const u of kvNames) {
    const rec = JSON.parse(readFileSync(join(kvDir, u + ".json"), "utf8"));
    if (!rec.wrapMaster) continue;
    try { await unwrapKey(master, rec.wrapMaster); proved = true; break; } catch (e) { /* try the next */ }
  }
  if (!proved) throw new Error("the master given does not unwrap any record in " + issue + ": nothing was written");
  /* AND THE KEY, the same way, as the publish proves it: against a record that is not a spare. A stale
     STMT_KEY in the shell wins over the file, and ten spares sealed under it would read as free and fine
     until the fold bound one; the publish would then stop on every run and the account would open empty. */
  let keyed = false;
  for (const u of kvNames) {
    const rec = JSON.parse(readFileSync(join(kvDir, u + ".json"), "utf8"));
    if (rec.spare || !rec.env) continue;
    try { JSON.parse(await decryptWith(await contentKey(secrets.key, rec.u), rec.env)); keyed = true; break; } catch (e) { /* try the next */ }
  }
  if (!keyed) throw new Error("the key given does not open any record in " + issue + ": nothing was written");

  /* THE ISSUE'S DATE IS NOT THE FOLDER'S NAME, and a record carries the DATE. newestIssue answers
     "2026-09", because that is what names the directory; every record make_statements writes
     carries "2026-09-01", because makeStatements is handed the issue DATE and stamps that.
     Stamping the folder here would be invisible on the record itself and loud everywhere else:
     tools/make_statements.mjs sorts _kv BY FILENAME, tools/stmt-publish.mjs takes the store's
     `issue` key off records[0].issued, and a username that sorts first would therefore publish
     "2026-09" as the live issue. `storedIssue !== issued` then reads as a NEW ISSUE and clears
     every attempt counter, and stmt/worker.js keys each sent tick as `sent:<issue>:<username>`,
     so every statement he has already sent would read as never sent.
     IT IS TAKEN FROM THE RECORDS ALREADY THERE rather than computed, so a minted record agrees
     with its neighbours by construction, whatever the convention turns out to be; the first of
     the month is only the fallback for an issue that has no records yet to agree with. */
  const issueDate = (() => {
    const seen = {};
    for (const u of kvNames) {
      try {
        const d = JSON.parse(readFileSync(join(kvDir, u + ".json"), "utf8")).issued;
        if (d) seen[d] = (seen[d] || 0) + 1;
      } catch (e) { /* an unreadable record decides nothing */ }
    }
    const best = Object.keys(seen).sort((a, b) => seen[b] - seen[a])[0];
    return best || issue + "-01";
  })();
  return { key: secrets.key, master, issue, kvDir, kvNames, issueDate, laptop };
}

/* One account's record, sealed as every record here is: the verifier, the content key wrapped under
   the password and under the master, the password itself under the master (pwMaster, for Send), and
   the bundle under the content key. `extra` is the spare mark and nothing else. */
async function sealRecord(key, master, u, pw, bundle, issueDate, extra) {
  const ck = await contentKey(key, u);
  return Object.assign({ u, issued: issueDate, issues: [issueDate],
    verifier: await makeVerifier(pw), wrap: await wrapKey(pw, ck),
    wrapMaster: await wrapKey(master, ck), pwMaster: await encryptText(master, pw),
    env: await encryptWith(ck, JSON.stringify(bundle)) }, extra || {});
}

/** Mint what is missing. Returns what it did, or would do. */
export async function mintAccounts(root, opts = {}) {
  const here = resolve(root);
  const check = !!opts.check;
  const out = { minted: [], named: [], skipped: [], failed: [], wrote: 0 };
  /* 18 Dec 2026: THE ACCOUNT MINT STAYS THE LAPTOP'S. It writes each password in the clear for Send, which no runner may hold;
     openIssue now lets the cloud through for the pool, so this mint refuses there itself, before anything is read or written. */
  if (!existsSync(join(here, "_secrets.json")))
    throw new Error("the account mint runs on the laptop, where statements/_secrets.json is; the cloud mints spares only (--pool): nothing was written");
  const { key, master, issue, kvDir, kvNames, issueDate } = await openIssue(here);

  const usersFile = join(here, "_users.json");
  const users = existsSync(usersFile) ? JSON.parse(readFileSync(usersFile, "utf8")) : {};
  /* the roster may be handed in, so the checks can pin a small one rather than mint against the
     whole live book; unhanded it is the book's own, which is what the command line means */
  const roster = opts.roster || (() => {
    const book = JSON.parse(readFileSync(join(REPO, "ledger", "book.json"), "utf8"));
    return (book.state && book.state.roster) || book.roster || [];
  })();

  const gaps = accountGaps(roster, users, kvNames);
  out.skipped = gaps.skipped;

  /* A CODE WITH NO USERNAME GETS ONE FIRST, minted exactly as the fold mints one and kept for life. */
  for (const code of gaps.noUsername) {
    userFor(users, code);
    out.named.push(code + " -> " + users[code]);
    gaps.noAccount.push({ code, u: users[code] });
  }

  const pwFile = join(here, issue, "_passwords.json");
  const passwords = existsSync(pwFile) ? JSON.parse(readFileSync(pwFile, "utf8")) : {};

  const { liveStatement, klShort } = await import("./make_statements.mjs");
  const now = new Date();
  const issued = klShort(now);

  for (const { code, u } of gaps.noAccount) {
    if (!USERNAME_RE.test(u)) { out.failed.push(code + ": " + u + " is not a username this site would mint"); continue; }
    try {
      const pw = newPassword();
      /* THE BUNDLE IS THEIR POSITION AS IT STANDS, one statement dated today. A brand-new account
         has no issued history, and an empty bundle would open on a page with nothing on it. */
      const doc = liveStatement(code, now, u);
      const bundle = { v: 1, issued: issueDate, statements: doc ? [{ issued: issueDate, label: issued, body: doc.body || "" }] : [] };
      const rec = await sealRecord(key, master, u, pw, bundle, issueDate);
      out.minted.push(code + " (" + u + ")" + (doc ? "" : ", with no rows on the book yet"));
      if (!check) {
        writeFileSync(join(kvDir, u + ".json"), JSON.stringify(rec) + "\n", "utf8");
        passwords[code] = pw;
        out.wrote++;
      }
    } catch (e) { out.failed.push(code + ": " + String((e && e.message) || e)); }
  }

  if (!check && (out.wrote || out.named.length)) {
    writeFileSync(pwFile, JSON.stringify(passwords, null, 2) + "\n", "utf8");
    writeFileSync(usersFile, usersJson(users), "utf8");
  }
  out.issue = issue;
  return out;
}

/* D15, HIS ANSWER OF 24 SEP 2026: THE POOL OF SPARE ACCOUNTS (tools/stmt-pool.mjs). Minted here ahead
   of need, so the fold can bind the next free one to a new code at Add ID and the customer signs in
   the same run, with no key in CI. It TOPS UP to `count` free spares, so the one line is the same line
   every time and a second run mints nothing. A spare is a username no code holds and no record
   carries, sealed exactly as an account is but around an empty bundle, marked `spare: true`. Its plain
   password is filed under the USERNAME in _passwords.json, a spare having no code yet. */
/* the batch a top-up's spares carry: one past every batch in the issue, a spare from before 17 Nov 2026 being batch 0 */
export function nextBatch(kvDir) {
  let top = 0;
  for (const f of readdirSync(kvDir).filter((x) => x.endsWith(".json"))) {
    try { const b = JSON.parse(readFileSync(join(kvDir, f), "utf8")).batch; if (Number.isInteger(b) && b > top) top = b; } catch (e) { /* not a record */ }
  }
  return top + 1;
}
export async function mintPool(root, opts = {}) {
  const here = resolve(root);
  const count = opts.count == null ? POOL_SIZE : opts.count;
  const { key, master, issue, kvDir, kvNames, issueDate, laptop } = await openIssue(here);
  const usersFile = join(here, "_users.json");
  const users = existsSync(usersFile) ? JSON.parse(readFileSync(usersFile, "utf8")) : {};
  const free = freeSpares(here, users).length;
  const out = { issue, free, minted: [], wrote: 0, batch: nextBatch(kvDir), plain: laptop };
  const taken = new Set(Object.values(users).concat(kvNames));
  const pwFile = join(here, issue, "_passwords.json");
  const passwords = existsSync(pwFile) ? JSON.parse(readFileSync(pwFile, "utf8")) : {};
  for (let i = free; i < count; i++) {
    let u;
    do { u = newUsername(); } while (taken.has(u));
    taken.add(u);
    out.minted.push(u);
    if (opts.check) continue;
    const pw = newPassword();
    const rec = await sealRecord(key, master, u, pw, { v: 1, issued: issueDate, statements: [] }, issueDate, { spare: true, batch: out.batch });
    writeFileSync(join(kvDir, u + ".json"), JSON.stringify(rec) + "\n", "utf8");
    passwords[u] = pw;
    out.wrote++;
  }
  /* the plain passwords are the laptop's alone (v688): in the cloud a spare's password is its pwMaster and nothing else, so no runner holds one in the clear */
  if (out.wrote && laptop) writeFileSync(pwFile, JSON.stringify(passwords, null, 2) + "\n", "utf8");
  out.free = free + out.wrote;
  return out;
}

/* 18 Dec 2026: WHETHER A TOP-UP IS DUE, from committed files alone (no key, no master), so the day's export can stand down on the
   twenty-nine days a month the pool has room and mint only once it falls under POOL_LOW. */
export function poolDue(root, low = POOL_LOW) {
  const here = resolve(root);
  const usersFile = join(here, "_users.json");
  const free = freeSpares(here, existsSync(usersFile) ? JSON.parse(readFileSync(usersFile, "utf8")) : {}).length;
  return { free, due: free < low };
}

/* A TOP-UP WAITS FOR THE EXPORT (17 Nov 2026). With the Book as the source an Add ID is bound by every publish from the export's watermark
   (tools/roster-export.mjs), to "the next" free spare, sorted by username, against git's _users.json; git learns the binding only at the day's
   export, which marks that roster draft committed. A spare minted in between that sorts ahead of the one it took would make the next publish
   bind that customer to a different username, and the account they were handed would stop opening. So the pool is not topped up while an
   approved roster draft is uncommitted, and a D1 that will not answer refuses too: fail closed. This is the SECOND lock (Fable's re-check of
   17 Nov 2026: D1 is read at mint time, the hazard is git's state at push time); the first is that a top-up can never change "the next" spare,
   since each new spare carries a batch after every spare before it and freeSpares sorts by batch first (tools/stmt-pool.mjs). */
export function poolHold(rows) {
  const codes = (rows || []).map((r) => { try { return JSON.parse(r.row || "{}").code; } catch (e) { return null; } }).filter(Boolean);
  return codes.length ? "refused: " + codes.join(", ") + (codes.length === 1 ? " is" : " are")
    + " booked but not yet in git's statements/_users.json, and a spare minted now could move " + (codes.length === 1 ? "its" : "their")
    + " account to another username. Wait for the day's export (after 00:23 MYT), or dispatch it: gh workflow run cloud-commit.yml -f export=true, then git pull and run this again" : "";
}
function unexportedRoster() {
  const sql = "SELECT row FROM draft WHERE status='approved' AND committed_at IS NULL AND collection='roster'";
  /* the read needs neither secret, so wrangler is not handed them: in the cloud both are in this process's environment */
  const env = { ...process.env }; delete env.STMT_KEY; delete env.STMT_MASTER;
  const r = againIfLapsed(() => spawnSync("npx", ["wrangler", "d1", "execute", "salt_ledger", "--remote", "--json", ...commandArgs(sql)], { cwd: REPO, shell: true, encoding: "utf8", env }));
  return d1Rows({ code: r.status, out: r.stdout || "" });
}

/* the statements folder the command line works on: the repo's own, or SALT_STATEMENTS_DIR's as tools/stmt-publish.mjs reads it, so the suite can drive the command on a folder of its own */
const STATEMENTS = process.env.SALT_STATEMENTS_DIR ? resolve(process.env.SALT_STATEMENTS_DIR) : join(REPO, "statements");

async function main() {
  const check = process.argv.includes("--check");
  const mint = process.argv.includes("--mint");
  if (process.argv.includes("--pool")) {
    const at = process.argv.indexOf("--count");
    const count = at >= 0 ? Number(process.argv[at + 1]) : POOL_SIZE;
    if (!Number.isInteger(count) || count < 0) { console.error("--count takes a whole number of spare accounts"); process.exit(2); }
    if (process.argv.includes("--if-low")) {
      const d = poolDue(STATEMENTS);
      if (!d.due) { console.log(d.free + " spare accounts free, " + POOL_LOW + " or more: no top-up is due"); return; }
      console.log("only " + d.free + " spare account" + (d.free === 1 ? "" : "s") + " free, under " + POOL_LOW + ": topping up to " + count);
    }
    if (!check) {
      const d = unexportedRoster();
      if (d.error) { console.error("refused: D1 did not say whether an Add ID waits for the export (" + d.error + "); run it again"); process.exit(1); }
      const held = poolHold(d.rows);
      if (held) { console.error(held); process.exit(1); }
    }
    const p = await mintPool(STATEMENTS, { count, check });
    console.log((check ? "would mint " : "minted ") + p.minted.length + " spare account(s) into " + p.issue
      + "; the pool holds " + (check ? p.free + " free, " + (p.free + p.minted.length) + " after a run" : p.free + " free"));
    if (p.wrote) console.log("Commit statements/: the next publish carries them, and the fold binds the next free one at each Add ID.");
    return;
  }
  if (!check && !mint) {
    console.error("usage: node tools/stmt-account.mjs --check | --mint | --pool [--count N] [--check]");
    process.exit(2);
  }
  const out = await mintAccounts(STATEMENTS, { check: !mint });
  console.log((mint ? "minted " : "would mint ") + out.minted.length + " account(s) into " + out.issue);
  if (out.named.length) console.log("  a username was minted first for: " + out.named.join(", "));
  if (out.minted.length) for (const m of out.minted) console.log("  " + m);
  if (out.failed.length) {
    console.log("::warning::" + out.failed.length + " could not be minted:");
    for (const f of out.failed) console.log("  " + f);
  }
  if (mint && out.wrote) console.log("Commit statements/ and the next publish hands them out; send each password from the master account.");
  if (check && out.minted.length) process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  main().catch((e) => { console.error(String(e.message || e)); process.exit(1); });
}
