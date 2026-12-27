#!/usr/bin/env node
/* tools/stmt-publish.mjs: WHAT THE DEPLOY DOES FOR THE STATEMENTS, in one command.
 *
 * Runs at the foot of the deploy job after every push that deploys, which is every fold. It
 * takes the newest issue's records, seals a LIVE statement into each one under the customer's
 * content key (every entry from the start to this minute), and puts the lot into the site's
 * store in one bulk call. Then it retires every account record the issue does not carry, and
 * on a NEW issue only, clears the attempt counters, so a customer locked out last month is not
 * locked out against a password only just given.
 *
 * ONE BULK CALL, NOT ONE CALL PER KEY. Thirty-seven `kv key put` calls take two and a quarter
 * minutes, and this runs after every fold, not once a month.
 *
 * It goes through wrangler with the deploy's own token, so it holds no Cloudflare secret of its
 * own. STMT_KEY is the one secret it needs beyond that, and without it the records still go up
 * exactly as issued: the site works, and the live document is absent until the secret exists. The
 * Counter draws no sealed issue in its place: the account says it will
 * show after the next update. `--dry <dir>` writes the bulk files and touches nothing remote, which is how the suite
 * proves it. It stands down while wrangler.stmt.jsonc still carries the placeholder store id, and when none of its inputs (the
 * level's nine parts) has moved since its last good run (levelCheck, below).
 */
import { wranglerSaid, againIfLapsed } from "./cloudflare.mjs";
import { phaseTimer } from "./phases.mjs";
import { serviceToken } from "./worker-http.mjs";
import { TEST_USERS } from "../stmt/testfix.js";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from "node:fs";
import { dirname, resolve, join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { liveRecords, siteBaseUrl, partyTotals, reviewFlag, klToday } from "./make_statements.mjs";
import { contentKey, decryptWith } from "./stmt-crypto.mjs";
import POSITION_ENGINE from "../engine/position.mjs";
import { isSpare, oneCodeEach } from "./stmt-pool.mjs";
import { adminMap, ADMIN_CODE_RE } from "../stmt/admins.js";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CONFIG = join(REPO, "wrangler.stmt.jsonc");
const BUILD_ID_RE = /^[0-9a-f]{16}(?:\.\d+)?$/;   /* S5f-4: the Desk's build id, and with the Book as the source its revision after a dot */

export function readDeskBuildId(file = join(REPO, "public", "rev.json")) {
  const rev = JSON.parse(readFileSync(file, "utf8"));
  if (!rev || typeof rev.id !== "string" || !BUILD_ID_RE.test(rev.id))
    throw new Error("public/rev.json has no valid Desk build id");
  /* S5f-4: with the Book as the source the chain names the Book revision the statements are built from (SALT_BOOK_REV, written by the export step), and the stamp is the build id AND that revision, as the Desk answers it */
  const bookRev = process.env.SALT_BOOK_REV;
  if (bookRev !== undefined && bookRev !== "") {
    if (!/^\d+$/.test(bookRev)) throw new Error("SALT_BOOK_REV is not a revision: " + bookRev);
    return rev.id + "." + bookRev;
  }
  return rev.id;
}

/* PRICE BAND V3, THE REMINDER'S LIST: KV `remind` = {username: last order day} for each salt regular the engine reads
   late or lapsed (the snapshot's habits, by owner code) who owes nothing, on the habit and on their live statement (`sheet`, partyTotals). Never a
   partner, a bucket, a code with no username or a practice account. The Worker sends one wake a cycle, a cycle being that last order day
   (stmt/remind.js). Codes map to usernames the way the sheet does, through _users.json; nothing here names a person. */
export function remindMap(pricing, sheet, users, out_ = new Set()) {
  const sp = pricing && pricing.byProduct && pricing.byProduct.salt, hs = (sp && sp.habits) || {}, partners = new Set((sp && sp.partners) || []);
  const owed = new Map((sheet || []).map((r) => [r.code, r.t && +r.t.owed]));
  /* an order of theirs open on the book (agreed, not handed over, or goods still to get) is their next order already on its way */
  const open = new Set((sheet || []).filter((r) => r.t && (+r.t.pend > 0.009 || +r.t.toGet > 0.009)).map((r) => r.code));
  const byCode = {};
  for (const [u, c] of Object.entries(users || {})) byCode[c] = u;
  const out = {};
  for (const [code, h] of Object.entries(hs)) {
    if (!h || (h.state !== "late" && h.state !== "lapsed") || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(String(h.last))) continue;
    if (+h.owes > 0.009 || partners.has(code) || POSITION_ENGINE.isBucket(code)) continue;
    /* a written-off party is not approached (the habit says so), nor one banned or departed (`out_`), nor one with an order open */
    if (h.writeOff === true || out_.has(code) || open.has(code)) continue;
    const u = byCode[code];
    if (!u || TEST_USERS.includes(u) || !(owed.get(code) <= 0.009)) continue;
    out[u] = h.last;
  }
  return out;
}

/* the codes the book holds banned (not lifted) or departed, from ledger/book.json (SALT_BOOK overrides, as the statements' own reader does) */
export function peopleOut() {
  try {
    const b = JSON.parse(readFileSync(process.env.SALT_BOOK || join(REPO, "ledger", "book.json"), "utf8")), P = (b.state && b.state.PEOPLE) || b.PEOPLE || {};
    return new Set((P.banned || []).filter((x) => x && !x.lifted).concat(P.departed || []).map((x) => x && x.id).filter(Boolean));
  } catch (e) { return new Set(); }
}

/* THE USERNAME-TO-CODE MAP, FOR THE DESK'S OWN STORE. An order placed on the
   statements site names a username and nothing else; the ledger's Worker turns that into the
   desk code from this map, which the publish writes to the DESK's KV (stmt-users), never to the
   site's. The site keeps having no idea which account on the book a username is. The map is
   _users.json inverted, and _users.json is committed, so nothing secret moves. */
export function usersMap(root) {
  const file = join(root, "_users.json");
  const users = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const out = {};
  /* a bucket is not its own person, so its username maps to nothing: no order placed on the site
     can book to it, and the owner's list does not offer it. The line stays in _users.json, kept for life. */
  for (const code of Object.keys(users)) if (!POSITION_ENGINE.isBucket(code)) out[users[code]] = code;
  return out;
}

/** Everything the publish would do, as data: the puts, the deletes and what it found. */
/* WHAT A FAILED READ OF THE SITE'S STORE SAYS IN THE PUBLIC LOG (step 0.3, review round 1): wrangler's own [ERROR] line where it
   gave one, else a fixed class read as bulkProcessFault reads one, since a value that did not parse is quoted by V8's own message.
   The colour codes go before the test, as wranglerSaid strips them (Fable's review): wrangler colours that line even into a pipe,
   splitting "[ERROR]", so in CI a raw test missed it and said the fixed class where wrangler had given its words */
export function readFault(e) {
  const streams = (String((e && e.stderr) || "") + "\n" + String((e && e.stdout) || "")).replace(/\x1b\[[0-9;]*m/g, "");
  return /\[ERROR\]/.test(streams) ? wranglerSaid(e) : "reason " + (e instanceof SyntaxError ? "parse" : bulkProcessFault(e).kind);
}
/** F4: the restock dates he set, KV `expected`; none set is {}, and an unreadable store says so and shows lights with no date.
    `unread` (step 0.3) is told of a read that failed, so the run records no level. */
const expectedOf = (t) => { const j = JSON.parse(t.slice(t.indexOf("{"))); return j && typeof j === "object" ? j : {}; };
export function readExpected(run = execFileSync, unread = null) {
  try { return expectedOf(String(againIfLapsed(() => wrangler(["kv", "key", "get", "--remote", "--binding", "STMT", "expected"], { stdio: ["ignore", "pipe", "pipe"] }, run)))); }
  catch (e) {
    if (!/ - 404:/.test(wranglerSaid(e))) {
      console.log("::warning::the restock dates did not read, so lights go up with no date this run: " + readFault(e));
      if (unread) unread.push("the restock dates");
    }
    return {};
  }
}

/* A STOCK LIGHT TURNING WAKES THE DESK (the notifications plan: Salt Desk informs). The lights each publish seals are
   kept beside the lists in the site's store, `stocklights` ({book: light}, riding the same bulk put), and the next publish compares.
   A book that turns amber or red from a better colour (yellow, selling fast, needs no stock and wakes nothing) posts {"tag":"stock"} once to the Desk's /push/send, which keeps it as the
   last inform; no book, code or figure travels. A book the last publish did not light (a first run, a new book, an unread store)
   is not a turn. Only CI holds PUSH_KEY, and a failed post is a line in the log, never a failed publish. */
const LIGHT_RANK = { green: 0, yellow: 1, amber: 2, red: 3 };
export const stockLights = (supply) => Object.fromEntries(Object.entries(supply || {}).map(([p, v]) => [p, v && v.light]).filter(([, l]) => l in LIGHT_RANK));
export function stockTurned(prev, now) {
  return Object.entries(now || {}).some(([p, l]) => LIGHT_RANK[l] >= LIGHT_RANK.amber && prev && prev[p] in LIGHT_RANK && LIGHT_RANK[l] > LIGHT_RANK[prev[p]]);
}
/* the last publish's lights; none yet, or a store that does not read, is null and nothing is compared; `unread` as readExpected's */
export function readStockLights(run = execFileSync, unread = null) {
  try { const t = String(againIfLapsed(() => wrangler(["kv", "key", "get", "--remote", "--binding", "STMT", "stocklights"], { stdio: ["ignore", "pipe", "pipe"] }, run)));
    const j = JSON.parse(t.slice(t.indexOf("{"))); return j && typeof j === "object" ? j : null; }
  catch (e) {
    if (!/ - 404:/.test(wranglerSaid(e))) {
      console.log("::warning::the last stock lights did not read, so no light change is woken this run: " + readFault(e));
      if (unread) unread.push("the stock lights");
    }
    return null;
  }
}
export const PUSH_URL = "https://rhecyfkwwn3j.qyts8mh72kyg.workers.dev/push/send";
export async function stockWake(prev, now, env = process.env, post = globalThis.fetch) {
  if (!stockTurned(prev, now)) return null;
  if (!env.PUSH_KEY) { console.log("a stock light turned; no PUSH_KEY here, so nothing is woken"); return null; }
  const headers = { "X-Push-Key": env.PUSH_KEY, "content-type": "application/json", ...serviceToken(env) };
  try {
    const r = await post(PUSH_URL, { method: "POST", headers, body: JSON.stringify({ tag: "stock" }), signal: AbortSignal.timeout(15000) });
    console.log("a stock light turned: push/send stock -> " + r.status); return r.status;
  } catch (e) { console.log("::warning::a stock light turned and the wake did not go: " + String((e && e.message) || e)); return null; }
}

/* WHO OPENS SALT ADMIN, statements/_admins.json, code to tier, checked; none filed is nobody */
export function adminsOf(root) {
  const file = join(root, "_admins.json");
  return adminMap(existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {});
}

export async function planPublish(root, key, now, existingKeys, storedIssue, pricing, assoc, opts) {
  /* S14: ONE USERNAME, ONE CODE (tools/stmt-pool.mjs), refused before anything is sealed or put, or the
     account would carry whichever code sorts last and the other would drop off every list in silence */
  const usersFile = join(root, "_users.json");
  const users = oneCodeEach(existsSync(usersFile) ? JSON.parse(readFileSync(usersFile, "utf8")) : {});
  const admins = adminsOf(root);
  for (const code of Object.keys(users)) {
    if (ADMIN_CODE_RE.test(code) && !admins[code]) throw new Error("Admin code " + code + " has no tier in statements/_admins.json");
  }
  for (const code of Object.keys(admins)) {
    if (!users[code]) throw new Error("Admin code " + code + " has no account in statements/_users.json");
  }
  const buildId = key ? (opts && opts.buildId || readDeskBuildId()) : null;
  if (key && !BUILD_ID_RE.test(buildId)) throw new Error("the Desk build id is invalid; live statements were not sealed");
  const r = await liveRecords(root, key, now, pricing, (opts && opts.cards) || null, buildId, (opts && opts.supply) || null, admins, (opts && opts.friendDay) || null);
  for (const code of Object.keys(admins)) {
    if (!r.records.some((rec) => rec.u === users[code])) throw new Error("Admin code " + code + " has no publishable account record");
  }
  /* THE SEALED PASSWORD IS NOT IN THE RECORD A CUSTOMER FETCHES. It is sealed under the
     master, so a customer could not open it, but /open hands the whole record's fields to whoever
     answers the door and there is no reason for it to be there at all. It travels in `sheet`,
     which only the Access-gated route serves. */
  /* an associate's own orders and the ones they place on
     behalf of a friend can no longer be told apart by what they buy, so they get a tick. The page
     has to know whether to draw it, and WHO IS AN ASSOCIATE IS THE DESK'S ANSWER, not a second one
     invented here: it is the report card's own list, read off the same snapshot that writes `assoc`
     below, so the two can never disagree about who one is.
     THE MARK IS IN THE CLEAR, deliberately, beside `issued` and `issues` which already are. The
     tick has to be drawn before a password has opened anything sealed, and what it says is that
     this account MAY order for somebody else: not a figure, not a name, not a fact about the book.
     Nothing downstream trusts it either; the desk decides where a row books. */
  const byUser0 = usersMap(root);
  const assocCodes = new Set();
  for (const prod of (assoc && assoc.products) || []) for (const row of prod.rows || []) if (row && row.id) assocCodes.add(row.id);
  /* D15, HIS ANSWER: THE POOL. A spare account (tools/stmt-pool.mjs) is published like
     any record, so it is in the store the moment the fold binds it, and so never retired; it is marked
     `spare` IN THE CLEAR, as assoc is, and the site's door opens it for nobody until a code holds it.
     No code, so no row on his list, no line on the roster and nothing in any count. Once bound, the
     mark goes and it is an ordinary account: the live statement and the price list are sealed in above. */
  const spares = new Set(r.records.filter((rec) => isSpare(rec, byUser0)).map((rec) => rec.u));
  /* AN ADMIN'S TIER, in the clear as assoc is, and what the Counter's door and /all read; codes only */
  const puts = r.records.map(rec => {
    const { pwMaster, spare, ...forCustomer } = rec;
    if (assocCodes.has(byUser0[rec.u])) forCustomer.assoc = true;
    if (spares.has(rec.u)) forCustomer.spare = true;
    else if (admins[byUser0[rec.u]]) forCustomer.admin = admins[byUser0[rec.u]];
    return { key: "u:" + rec.u, value: JSON.stringify(forCustomer) };
  });
  const keep = new Set(r.records.map(rec => "u:" + rec.u));
  const issued = r.records.length ? r.records[0].issued : null;
  /* an issue the store did not answer for is not a new one: main says so, and the
     counters and ticks below wait for a run that reads it */
  const newIssue = !!issued && storedIssue !== issued && !(opts && opts.issueUnread);
  const deletes = [];
  /* NOTHING PUBLISHABLE MEANS NOTHING TOUCHED: an issue of stale records must not retire what
     is already in the store, or a botched regeneration would take every account down. */
  /* HIS TEST ACCOUNTS ARE NOT ACCOUNTS OF THE BOOK'S. The Worker makes them and the Worker
     unmakes them; the publish neither writes nor retires them, or every deploy would take away the
     accounts he keeps for trying the page out. stmt/testfix.js states the names. */
  const TEST_RECS = TEST_USERS.map((t) => "u:" + t);
  /* WRITING IS SCHEDULED, RETIRING IS NOT, since prices always follow the desk. The scheduled
     refresh runs with --no-retire, because retiring an account whose record the newest issue does
     not carry is a judgement about a deploy the owner made, not about a clock: a partial or botched
     issue read would otherwise take accounts down twelve times a day rather than once. The puts
     are the same either way, so a scheduled run still refreshes every sealed list, board and
     roster. */
  const retire = !(opts && opts.noRetire);
  if (r.records.length && retire) {
    for (const k of existingKeys || []) {
      if (k.startsWith("u:") && !keep.has(k) && !TEST_RECS.includes(k)) deletes.push(k);
      if (newIssue && k.startsWith("fail:")) deletes.push(k);
      /* a tick no longer lapses, so a new sealed issue, which has to be sent again,
         is what clears the last one's; the new issue's own ticks are a different key */
      if (newIssue && k.startsWith("sent:") && !k.startsWith("sent:" + issued + ":")) deletes.push(k);
    }
  }
  if (r.records.length) puts.push({ key: "issue", value: issued });
  /* ---- THE ACCOUNT LIST THE MASTER PAGE READS --------------------------------------
     His master account reviews every account from his phone, so each one needs the two things
     the review sheet has always shown: where it stands and one word for it. Both come from the
     statement's own rows through partyTotals, so the sheet on the laptop and the list on the
     phone cannot say different things about the same account. Read live, to today in Kuala
     Lumpur, which is what "Now" on a statement means.
     A BUCKET IS NOT ITS OWN ACCOUNT: usersMap drops <CODE>-R, so
     it has no code here and is left out; its rows are already on its associate's statement,
     marked for resale. CODES, NEVER NAMES, as the roster beside it. */
  const byUser = usersMap(root);
  const day = klToday(now);
  const sheet = r.records.map((rec) => {
    const code = byUser[rec.u] || null;
    if (!code) return null;
    const t = partyTotals(code, day);
    return { code, username: rec.u, issued: rec.issued || null, t, flag: reviewFlag(t), pwMaster: rec.pwMaster || null };
  }).filter(Boolean).sort((a, b) => a.code.localeCompare(b.code));
  if (r.records.length) {
    /* plan version 4, part 4a (walk-in ready): how many spare accounts are free, a count and nothing else, for Salt Admin's warning under POOL_LOW */
    puts.push({ key: "sheet", value: JSON.stringify({ at: new Date(now || Date.now()).toISOString(), issue: issued, accounts: sheet, spares: spares.size }) });
  }
  /* the associates' report card rides the same bulk put, so it lands or fails with the
     records rather than in a write of its own. Given only when the desk was opened for prices. */
  if (assoc) puts.push({ key: "assoc", value: JSON.stringify(assoc) });
  /* the reminder's list, from the same snapshot as the lists; no snapshot, no list, and the last one stands */
  if (pricing && r.records.length) puts.push({ key: "remind", value: JSON.stringify(Object.assign({ _day: new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10) }, remindMap(pricing, sheet, byUser, peopleOut()))) });   /* stamped with its day, so a stale list sends nothing */
  return { latest: r.latest, issued, newIssue, live: r.live, priced: r.priced || 0, unmatched: r.unmatched.filter((u) => !spares.has(u)),
    spares: [...spares], stale: r.stale, wrongKey: r.wrongKey || [], puts, deletes, sheet, users: usersMap(root), sealKeys: r.sealKeys || {} };
}

/* shell:true, and NOT an npx.cmd branch. Node refuses to spawn a .cmd without a shell on Windows
   (EINVAL since the 2024 argument-injection hardening), so the hand-run path would die at the first
   call on the one machine it exists for: the day the deploy is down and the store has to be
   repaired by hand. With shell:true Node quotes the argv array itself, so nothing in a path or a
   value becomes shell syntax. tools/d1.mjs and tools/drafts.mjs do it this way.
   EVERY WRANGLER CALL IS ONE PROCESS, spawned by `run`: execFileSync unless
   main is handed another, which is how the suite counts the spawns against a store of its own.
   EVERY CALL TAKES THE WHOLE ANSWER. execFileSync cuts a child's answer at 1 MiB unless told
   otherwise, and the account bulk read's answer for 100 records is over that (1,215,386 chars
   measured; a record runs to 84,614), so it would be cut on every run and 100 single reads
   would follow. The cap is 64 MiB: a buffer grows only as the answer arrives, and it holds 100
   records each seven times the largest measured. An answer past it still falls back, reason buffer. */
export const WRANGLER_MAX_BUFFER = 64 * 1024 * 1024;
function wrangler(args, opts = {}, run = execFileSync) {
  return run("npx", ["wrangler", "-c", CONFIG, ...args],
    { cwd: REPO, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], shell: true, maxBuffer: WRANGLER_MAX_BUFFER, ...opts });
}
/* the desk's own config (no -c), for the two keys this publish writes to the desk's store */
function deskWrangler(args, opts = {}, run = execFileSync) {
  return run("npx", ["wrangler", ...args],
    { cwd: REPO, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], shell: true, maxBuffer: WRANGLER_MAX_BUFFER, ...opts });
}
/* A DESK WRITE READS ITSELF BACK, the way the bulk put into the site's store already does. It did not, and that is why stmt-users was absent from the desk's store from the
   day it was invented until this was found: the publish printed a success line, wrangler
   exited 0, and the key was not there. Both halves of the fault are fixed, because either alone
   leaves it live: the "Retire the old statement keys" step that was deleting them seconds later is
   gone from cloud-commit.yml, and a write that does not land is now red rather than a line in a log.
   Read back against the FILE, not against a substring: an empty value and a stale value both pass a
   substring test, and this key has been wrong in exactly that quiet way for a week.
   Exported so it can be driven against the real store by hand, on a throwaway key, which is the
   only place it can be proved: the suite reaches no network and --dry never writes. */
/* KV is eventually consistent, so a desk key that does not read back is read again after each wait
   (run 37338957851 went red on one stale read); only one still wrong after the last is a failure. */
const sleepSync = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
export function deskReadBack(key, want, run = execFileSync, sleep = sleepSync, waits = ACCOUNT_READBACK_WAITS_MS) {
  for (let i = 0; ; i++) {
    let got = "";
    /* a missing key exits non-zero, which throws; that is a miss, not an error to report */
    try { got = String(deskWrangler(["kv", "key", "get", key, "--remote", "--binding", "SALT_QUEUE"], { stdio: ["ignore", "pipe", "ignore"] }, run)); }
    catch (e) { got = ""; }
    if (got.replace(/^\uFEFF/, "").trim() === want) return true;
    if (i >= waits.length) return false;
    console.log("::warning::" + key + " did not read back yet; reading it again in " + Math.round(waits[i] / 1000) + "s (KV is eventually consistent)");
    sleep(waits[i]);
  }
}
export function deskPut(key, file, what, run = execFileSync) {
  deskWrangler(["kv", "key", "put", key, "--path", file, "--remote", "--binding", "SALT_QUEUE"], { stdio: "inherit" }, run);
  if (!deskReadBack(key, readFileSync(file, "utf8").trim(), run)) {
    console.error("::error::wrangler reported writing " + key + " to the desk's store and it does not read back. "
      + "The desk cannot name an account on an order, and the board sheet's QR is not drawn. "
      + "Check nothing in cloud-commit.yml deletes it after this step.");
    process.exit(1);
  }
  console.log("wrote " + key + " (" + what + ") to the desk's store, and read it back");
}
/** What of the Book's roster entries the username map holds (statements/_roster_export.json, tools/roster-export.mjs markAfter): {fx, voids}; fx 0 and no
    count where nothing says. */
export function rosterMark(root) {
  let m = null;
  try { m = JSON.parse(readFileSync(join(root, "_roster_export.json"), "utf8")); } catch (e) { m = null; }
  const n = m && (Number.isInteger(m.fx) ? m.fx : m.seq);
  return { fx: Number.isInteger(n) && n >= 0 ? n : 0, ...(m && Number.isInteger(m.voids) ? { voids: m.voids } : {}) };
}
/** THE DESK'S MAP OF THE ACCOUNTS (`stmt-seal`, docs/plan-statement-on-read.md): each account's code and public key, and the mark above, one value, so a code
    and a key are never of two publishes and the Desk can ask the Book what has moved since. Read first and written only when it differs: it moves with an
    account made, a rename and a registration, never with a sale. A write that does not land is a warning and never a failed publish: an account the
    store cannot speak for is served from this publish's own copy, as it always was. */
export function keepSealKeys(keys, users, mark, file, run = execFileSync) {
  const accounts = Object.fromEntries(Object.keys(keys).filter((u) => users[u]).sort().map((u) => [u, { code: users[u], pub: keys[u] }]));
  if (!Object.keys(accounts).length) return null;   /* a run that proved no key files none, and takes none away */
  const want = JSON.stringify({ v: 1, ...mark, accounts });
  writeFileSync(file, want);
  if (deskReadBack("stmt-seal", want, run, () => {}, [])) return "same";
  try {
    deskWrangler(["kv", "key", "put", "stmt-seal", "--path", file, "--remote", "--binding", "SALT_QUEUE"], { stdio: "inherit" }, run);
    if (deskReadBack("stmt-seal", want, run)) { console.log("wrote stmt-seal (" + Object.keys(accounts).length + " accounts) to the desk's store, and read it back"); return "wrote"; }
  } catch (e) { /* said below */ }
  console.log("::warning::the desk's map of the accounts did not reach its store, so an account made or renamed since the last good write is served from this publish's copy");
  return "failed";
}
/* A RECORD A LATER PUBLISH WROTE OVER OURS (run 37122717841: 29 of 51 read back as other
   than written, its chain two seconds behind another publish of the same records). It counts as
   written only when it is the same account on the same issue and its live statement is stamped
   STRICTLY LATER than ours: that publish is answerable for its own read-back, and the Counter still
   withholds a stamp that is not the live Desk build. An older stamp, no stamp, another issue or a
   value that does not parse is a mismatch. */
export function supersedes(expectedValue, actualValue) {
  let want, got;
  try { want = JSON.parse(expectedValue); got = JSON.parse(actualValue); } catch (e) { return false; }
  if (!want || !got || typeof want !== "object" || typeof got !== "object") return false;
  if (!want.live || !got.live || want.u !== got.u || want.issued !== got.issued) return false;
  const a = Date.parse(want.live.at), b = Date.parse(got.live.at);
  return Number.isFinite(a) && Number.isFinite(b) && b > a;
}
export function verifyAccountWrites(expected, actual) {
  let missing = 0, mismatched = 0, superseded = 0;
  const pending = [];
  for (const record of expected) {
    const value = actual.get(record.key);
    if (typeof value !== "string") { missing++; pending.push(record); }
    else if (value === record.value) continue;
    else if (supersedes(record.value, value)) superseded++;
    else { mismatched++; pending.push(record); }
  }
  return { ok: missing === 0 && mismatched === 0, checked: expected.length, missing, mismatched, superseded, pending };
}
/* KV IS EVENTUALLY CONSISTENT: a read straight after a bulk put may answer the value before it, for up
   to about a minute. So a record that does not read back is read again, only the records still out,
   after each of these waits; one that is still missing or different after the last is red. */
export const ACCOUNT_READBACK_WAITS_MS = [5000, 10000, 20000, 30000];
export async function confirmAccountWrites(expected, read, sleep, waits = ACCOUNT_READBACK_WAITS_MS) {
  let check = verifyAccountWrites(expected, read(expected));
  let superseded = check.superseded, reads = 1;
  for (const ms of waits) {
    if (check.ok) break;
    console.log("::warning::" + (check.missing + check.mismatched) + " account record(s) did not read back yet; reading them again in "
      + Math.round(ms / 1000) + "s (KV is eventually consistent)");
    await sleep(ms);
    check = verifyAccountWrites(check.pending, read(check.pending));
    superseded += check.superseded; reads++;
  }
  return { ok: check.ok, checked: expected.length, missing: check.missing, mismatched: check.mismatched, superseded, reads };
}
/* WHY THE BULK READ FELL BACK (Counter A). It fell back on every run and threw its reason away, so nothing
   said what the answer looked like. The log is PUBLIC and a parse or wrangler error can quote the answer, so the warning is built
   from `seen` alone: one word of this fixed list, integers (the exit status, the answer's length, stderr's length,
   the keys that came back of the keys asked, the keys absent) and a signal's name when it has the shape of one. Never wrangler's
   words, an error's message, a key or any text of the store's answer: an error is read for its code, status, signal and the
   LENGTH of its streams, nothing of what they say. Of the process: buffer: Node cut the answer off at its buffer (code ENOBUFS,
   past WRANGLER_MAX_BUFFER, status none); signal: the process was ended by one; spawn: it did not start (ENOENT, EACCES);
   wrangler-exit: it exited with a status, or none of these. Of the answer: parse: no JSON object in it, or one that does not
   parse; shape: it parsed but holds none of the keys asked (wrapped, or another shape); missing: some keys asked are absent;
   value: a record that is neither text nor null; other: anything else. */
export const BULK_FAULTS = ["wrangler-exit", "buffer", "signal", "spawn", "parse", "shape", "missing", "value", "other"];
const SIGNAL_NAME = /^SIG[A-Z0-9]{2,10}$/;
export function bulkProcessFault(e) {
  try {
    const len = (x) => typeof x === "string" || Buffer.isBuffer(x) ? x.length : null;
    const code = e.code, status = e.status, signal = e.signal;
    const kind = code === "ENOBUFS" ? "buffer" : code === "ENOENT" || code === "EACCES" ? "spawn"
      : !Number.isInteger(status) && typeof signal === "string" && SIGNAL_NAME.test(signal) ? "signal" : "wrangler-exit";
    return { kind, status, signal, chars: len(e.stdout), errs: len(e.stderr) };
  } catch (readError) { return { kind: "wrangler-exit", status: null, signal: null, chars: null, errs: null }; }
}
export function bulkFallbackWarning(seen) {
  const kind = BULK_FAULTS.includes(seen.kind) ? seen.kind : "other";
  const n = (x) => Number.isInteger(x) && x >= 0 ? String(x) : "none";
  const signal = typeof seen.signal === "string" && SIGNAL_NAME.test(seen.signal) ? seen.signal : "none";
  return "::warning::the account bulk read did not verify every record (reason " + kind + ", exit status " + n(seen.status)
    + ", signal " + signal + ", answer " + n(seen.chars) + " chars, stderr " + n(seen.errs) + " chars, " + n(seen.keys)
    + " keys back of " + n(seen.asked) + " asked, " + n(seen.absent) + " absent); checking each account record separately";
}
export function readAccountWrites(expected, outDir, run = execFileSync) {
  const actual = new Map(), keyFile = join(outDir, "account-keys.json");
  for (let i = 0; i < expected.length; i += 100) {
    const part = expected.slice(i, i + 100);
    writeFileSync(keyFile, JSON.stringify(part.map((record) => record.key)));
    const seen = { kind: null, status: null, signal: null, chars: null, errs: null, keys: null, asked: part.length, absent: null };
    const bad = (kind) => { seen.kind = kind; return new Error(kind); };
    try {
      let raw;
      /* stderr is piped, not inherited: wrangler can quote the head of the answer when it fails, and this log is public */
      try { raw = String(wrangler(["kv", "bulk", "get", keyFile, "--remote", "--binding", "STMT"], { stdio: ["ignore", "pipe", "pipe"] }, run)); }
      catch (e) { Object.assign(seen, bulkProcessFault(e)); throw e; }
      seen.status = 0; seen.chars = raw.length;
      const start = raw.indexOf("{");
      if (start < 0) throw bad("parse");
      let values;
      try { values = JSON.parse(raw.slice(start)); } catch (e) { seen.kind = "parse"; throw e; }
      if (!values || typeof values !== "object" || Array.isArray(values)) throw bad("shape");
      seen.keys = Object.keys(values).length;
      seen.absent = part.filter((record) => !Object.hasOwn(values, record.key)).length;
      if (seen.absent === part.length) throw bad("shape");
      for (const record of part) {
        if (!Object.hasOwn(values, record.key)) throw bad("missing");
        /* the remote store's shape, read live: each key asked to its text, or null; nothing else verifies */
        const value = values[record.key];
        if (value !== null && typeof value !== "string") throw bad("value");
        actual.set(record.key, value);
      }
    } catch (e) {
      console.log(bulkFallbackWarning(seen));
      for (const record of part) {
        try {
          actual.set(record.key, String(wrangler(
            ["kv", "key", "get", "--remote", "--binding", "STMT", record.key],
            { stdio: ["ignore", "pipe", "pipe"] }, run)));
        } catch (readError) {
          actual.set(record.key, null);
        }
      }
    }
  }
  return actual;
}
function listKeys(prefix, run = execFileSync) {
  const t = wrangler(["kv", "key", "list", "--remote", "--binding", "STMT", "--prefix", prefix], {}, run);
  const i = t.indexOf("[");
  return i < 0 ? [] : JSON.parse(t.slice(i)).map(k => String(k.name));
}

/* ---- A RUN WHOSE INPUTS DID NOT MOVE STANDS DOWN (Counter A) -----------------------
   A second approval's dispatch, a re-dispatch or the clock paid the master in jsdom and the whole read-back to write what the
   last run wrote. So before any work the publish asks whether any of its inputs has moved since its last GOOD run: the build,
   the Book's revision, the day, the restock dates, the issue, the test accounts, the statements, the code that builds them, and
   how it runs (retiring, priced, and the key: none, or whether it opens the newest issue's first record). Each is a digest and
   the set is the LEVEL, kept in the site's own store under LEVEL_KEY, so a new store holds none. None moved: the run stands
   down, and nothing is sealed or written. What it reads beside its inputs moves no part: the u:, fail: and sent: lists (the
   retirement's), the last stock lights (the wake's) and its own writes, read back.
   A RUN IS GOOD ONLY ONCE IT HAS READ BACK IN FULL. The level is deleted before the first write and written after the last, so a
   run that stops between leaves none; a run that could not read what it publishes from, sealed an account under a wrong key,
   read an account record back as a later publish's, or whose keys beside the records (the issue, the sheet, the roster, the
   boards, the fixtures) do not read back as written (Fable's review, recordLevel), writes none. It writes the store's parts as
   the publish itself read them, so a date moved between the check and the publish is the next run's to publish.
   THE CODE is every file the publish loads, found by following its imports from this file, the late ones (`import("...")`)
   included, read by TypeScript's own parser, so a comment, a string or a regex neither hides nor invents one, and a file
   imported later is followed the day it is imported. A late import of no fixed path, or a file that does not read or parse,
   leaves the code unknown, and an unknown part never matches. A package is its pinned version (package-lock.json), node's
   own modules node's version, and the two wrangler configs say where the publish writes.
   The log names which parts moved, from LEVEL_PARTS, and nothing of the level itself, a KV answer. A hand repair of the site's
   store deletes LEVEL_KEY first, so the next run publishes in full over it. */
export const LEVEL_KEY = "publish-level";
export const LEVEL_PARTS = ["build", "book", "day", "restock", "issue", "tests", "statements", "code", "mode"];
/* A NEW INPUT JOINS THE LEVEL, OR THE RUN THAT WANTS IT STANDS DOWN (step 0.3, review round 1). The store's inputs are read here, in
   the level's one bulk read beside the level held; this checkout's are read in localParts. A new one goes in with its key here (or
   its file in localParts), its part in LEVEL_PARTS, and the part recorded as the run used it (recordLevel's `store`). One left out
   moves no part, so the run its own mark asks for reads nothing moved and stands down green, and what it moved waits unpublished
   for something else to move, up to a Kuala Lumpur day. test/publish-level.mjs P4 holds the store's side: a priced run's every
   read of a store is a key here or one the test names as no input. */
export const LEVEL_STORE_KEYS = [LEVEL_KEY, "expected", "issue", ...TEST_USERS.map((t) => "u:" + t)];
const sha = (x) => createHash("sha256").update(x).digest("hex");
const shaOf = (file, read) => { try { return sha(read(file)); } catch (e) { return null; } };
const whole = (o) => Object.values(o).some((v) => v == null) ? null : sha(JSON.stringify(o));
/* the laptop's own files beside the statements (.gitignore), so no digest of a secret goes into the store */
const LAPTOP_ONLY = /^(?:_secrets\.json|_passwords\.json|_send_.*\.html)$/;
/** every file under the statements root, [path, digest], but the publish's own output and the laptop's own files */
export function statementFiles(root, outDir, read = readFileSync) {
  const out = [], own = resolve(outDir);
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const p = join(dir, name);
      if (LAPTOP_ONLY.test(name) || resolve(p) === own) continue;
      if (statSync(p).isDirectory()) walk(p);
      else out.push([relative(root, p).split(sep).join("/"), sha(read(p))]);
    }
  };
  walk(root);
  return out;
}
let TS = null;
const IMPORTS = new Map();   /* a module's imports by the digest of its bytes: the same bytes are parsed once a process */
/* what a module imports, static, re-exported and late (import(), require()), each {spec}; a late one of no fixed path, and a
   module that does not parse, each a {fault} */
function importsOf(text) {
  const sf = TS.createSourceFile("m.mjs", text, TS.ScriptTarget.Latest, true, TS.ScriptKind.JS), out = [];
  if ((sf.parseDiagnostics || []).length) out.push({ fault: "does not parse" });
  const visit = (n) => {
    if ((TS.isImportDeclaration(n) || TS.isExportDeclaration(n)) && n.moduleSpecifier) {
      out.push(TS.isStringLiteralLike(n.moduleSpecifier) ? { spec: n.moduleSpecifier.text } : { fault: "an import of no fixed path" });
    } else if (TS.isCallExpression(n) && (n.expression.kind === TS.SyntaxKind.ImportKeyword || (TS.isIdentifier(n.expression) && n.expression.text === "require"))) {
      const a = n.arguments[0];
      out.push(a && TS.isStringLiteralLike(a) ? { spec: a.text }
        : { fault: "a late import of no fixed path, line " + (sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1) });
    }
    TS.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}
/** every file the publish loads, from `entry` along its imports, the late ones included, each [path from the repo, digest], and
    what could not be followed; a package or one of node's own modules is not followed (the code part holds their versions) */
export async function codeFiles(entry = fileURLToPath(import.meta.url), read = readFileSync) {
  TS = TS || (await import("typescript")).default;
  const files = new Map(), faults = [], rel = (f) => relative(REPO, f).split(sep).join("/");
  const visit = (file) => {
    if (files.has(file)) return;
    let bytes;
    try { bytes = read(file); } catch (e) { faults.push(rel(file) + " does not read"); return; }
    const h = sha(bytes);
    files.set(file, h);
    if (!IMPORTS.has(h)) IMPORTS.set(h, importsOf(String(bytes)));
    for (const s of IMPORTS.get(h)) {
      if (s.fault) faults.push(rel(file) + ": " + s.fault);
      else if (/^(?:\.{1,2}\/|\/|file:)/.test(s.spec)) visit(fileURLToPath(new URL(s.spec, pathToFileURL(file))));
    }
  };
  visit(resolve(entry));
  return { files: [...files].map(([f, h]) => [rel(f), h]).sort((a, b) => (a[0] < b[0] ? -1 : 1)), faults };
}
/* THE KEY, PROVED BEFORE A RUN MAY STAND DOWN (step 0.3, review round 1): a key changed alone moves how it runs, so a run under a
   wrong STMT_KEY still seals, fails red and leaves no level, as liveRecords proves the key record by record. The part holds the
   word alone, "opens" (the newest issue's first record opens under it), "shut" or "unproved" (no record to prove it on), and
   nothing of the key */
export async function keyOpens(root, key, read = readFileSync) {
  try {
    const issue = readdirSync(root).filter((d) => /^\d{4}-\d{2}$/.test(d) && existsSync(join(root, d, "_kv"))).sort().pop();
    const dir = issue ? join(root, issue, "_kv") : null;
    for (const f of dir ? readdirSync(dir).filter((x) => x.endsWith(".json")).sort() : []) {
      const rec = JSON.parse(String(read(join(dir, f))));
      if (!rec || typeof rec.u !== "string" || !rec.env) continue;
      JSON.parse(await decryptWith(await contentKey(key, rec.u), rec.env));
      return "opens";
    }
    return "unproved";
  } catch (e) { return "shut"; }
}
/** the parts of the level this checkout and this run hold; one that does not read is null, and never matches */
export async function localParts({ root, outDir, key, noRetire, prices, now = new Date(), read = readFileSync, entry, env = process.env } = {}) {
  const at = (...p) => join(REPO, ...p);
  let statements = null, code = null;
  try { statements = sha(JSON.stringify(statementFiles(root, outDir, read))); } catch (e) { statements = null; }
  const walked = await codeFiles(entry, read);
  if (walked.faults.length) console.log("::warning::the publish's code was not followed whole (" + walked.faults.slice(0, 3).join("; ") + "), so this run publishes in full and records no level");
  else code = whole({ files: JSON.stringify(walked.files), lock: shaOf(at("package-lock.json"), read), node: process.version,
    site: shaOf(CONFIG, read), desk: shaOf(at("wrangler.jsonc"), read), base: env.SALT_BASE_URL || "" });
  return {
    build: whole({ rev: shaOf(at("public", "rev.json"), read), master: shaOf(env.SALT_MASTER || at("master", "salt_command.html"), read) }),
    book: whole({ rev: env.SALT_BOOK_REV || "", book: shaOf(env.SALT_BOOK || at("ledger", "book.json"), read) }),
    day: sha(klToday(now)), statements, code,
    mode: sha(JSON.stringify({ retire: !noRetire, prices: !!prices, key: key ? await keyOpens(root, key, read) : "none" })),
  };
}
/* the store's parts: the restock dates as the publish parses them, the issue, each test account's record as its fixture reads it */
export const restockPart = (dates) => sha(JSON.stringify(dates));
export const issuePart = (issue) => sha(JSON.stringify(String(issue == null ? "" : issue).trim() || null));
export const testsPart = (texts) => sha(JSON.stringify(TEST_USERS.map((t) => {
  const x = texts && texts[t];
  return typeof x === "string" && x.indexOf("{") >= 0 ? x.slice(x.indexOf("{")) : null;
})));
/** the level and the store's inputs in one bulk read, each key to its text or null; null when the store does not answer in that
    shape, said by a fixed class and nothing of the answer, in `say`'s words (the level's, or the read-back's: recordLevel) */
const LEVEL_UNREAD = (kind) => "the level and the store's inputs did not read (reason " + kind + "), so this run publishes in full";
export function readStoreInputs(keys, outDir, run = execFileSync, say = LEVEL_UNREAD) {
  const said = (kind) => { console.log("::warning::" + say(kind)); return null; };
  mkdirSync(outDir, { recursive: true });
  const keyFile = join(outDir, "level-keys.json");
  writeFileSync(keyFile, JSON.stringify(keys));
  let raw, values;
  try {
    raw = String(againIfLapsed(() => wrangler(["kv", "bulk", "get", keyFile, "--remote", "--binding", "STMT"],
      { stdio: ["ignore", "pipe", "pipe"] }, run)));
  } catch (e) { return said(bulkProcessFault(e).kind); }
  try { values = JSON.parse(raw.slice(raw.indexOf("{"))); } catch (e) { return said("parse"); }
  if (!values || typeof values !== "object" || Array.isArray(values)
    || !keys.every((k) => Object.hasOwn(values, k) && (values[k] === null || typeof values[k] === "string"))) return said("shape");
  return new Map(keys.map((k) => [k, values[k]]));
}
/** the level now against the last good run's, before any work: {parts, read, held, moved}; `moved` names every part that differs
    or is unknown, all of them when no level is held */
export async function levelCheck({ root, outDir, run = execFileSync, key, noRetire, prices, now = new Date(), read = readFileSync, entry, env = process.env } = {}) {
  const parts = await localParts({ root, outDir, key, noRetire, prices, now, read, entry, env });
  const got = readStoreInputs(LEVEL_STORE_KEYS, outDir, run);
  parts.restock = !(prices && key) ? "unpriced" : null;
  parts.issue = parts.tests = null;
  if (got) {
    if (prices && key) {
      try { parts.restock = restockPart(got.get("expected") == null ? {} : expectedOf(got.get("expected"))); } catch (e) { parts.restock = null; }
    }
    parts.issue = issuePart(got.get("issue"));
    parts.tests = testsPart(Object.fromEntries(TEST_USERS.map((t) => [t, got.get("u:" + t)])));
  }
  let held = null;
  try { held = got && got.get(LEVEL_KEY) ? JSON.parse(got.get(LEVEL_KEY)) : null; } catch (e) { held = null; }
  if (!held || typeof held !== "object" || Array.isArray(held)) held = null;
  return { parts, read: !!got, held: !!held, moved: LEVEL_PARTS.filter((p) => !parts[p] || !held || held[p] !== parts[p]) };
}
/** the level goes before the first write, so a run that stops before its last leaves none. A delete of a key the store does not
    hold exits 0 (the REST delete answers success, unverified live); a delete that fails says no 404 in its words (wrangler's
    fetchResult, unlike a get's), so it is read back, and the run goes on only when a get answers the 404 of a level not held */
export function clearLevel(run = execFileSync) {
  const one = (op) => againIfLapsed(() => wrangler(["kv", "key", op, "--remote", "--binding", "STMT", LEVEL_KEY], { stdio: ["ignore", "pipe", "pipe"] }, run));
  try {
    one("delete");
    return true;
  } catch (e) {
    let absent = false;
    try { one("get"); } catch (g) { absent = / - 404:/.test(wranglerSaid(g)); }
    if (absent) return true;
    console.error("::error::the level was not cleared before the write (reason " + bulkProcessFault(e).kind + "), so nothing is written this run and the next run publishes");
    return false;
  }
}
/* THE KEYS BESIDE THE ACCOUNT RECORDS, READ BACK (step 0.3, Fable's review). The issue, the sheet, the roster, the boards, the report
   card, the reminder's list, the lights and the fixtures ride the bulk put with the records and were never read back, so one that
   did not land while wrangler exited 0 stood until an input moved, up to a Kuala Lumpur day. Read once, in one bulk read, against
   what was put: "" when every one reads back as written, else why not, by a count or a fixed class and nothing of the answer. Once,
   with no wait: a read that answers an older value records no level, and the next run publishes in full. */
function unlanded(besides, outDir, run) {
  if (!besides.length) return "";
  const got = readStoreInputs(besides.map((x) => x.key), outDir, run,
    (kind) => "the keys beside the account records did not read back (reason " + kind + "), so this run records no level");
  if (!got) return "the keys beside the account records did not read back";
  const off = besides.filter((x) => got.get(x.key) !== x.value).length;
  return off ? off + " key(s) beside the account records did not read back as written" : "";
}
/** a good run's level, written after its last write: the parts it read, with the store's as the publish itself used them; none,
    and said, when a read failed, an account is sealed under a wrong key, an account record read back as a later publish's
    (`superseded`: the store then holds that run's content, Fable's review), a part is unknown, or a key beside the records
    (`besides`, the puts that are not u:) does not read back as written, which only a run that would record its level reads;
    a level that does not land is said */
export function recordLevel(level, store, unread, wrongKey, run = execFileSync, outDir, { superseded = 0, besides = [] } = {}) {
  const parts = Object.assign({}, level.parts, store), unknown = LEVEL_PARTS.filter((p) => !parts[p]);
  const why = unread.length ? unread.join(", ") + " did not read" : wrongKey ? "an account is sealed under another key"
    : superseded ? superseded + " account record(s) already replaced by a later publish"
    : unknown.length ? "unknown: " + unknown.join(", ") : unlanded(besides, outDir, run);
  if (why) { console.log("this run records no level (" + why + "), so the next run publishes in full"); return false; }
  const file = join(outDir, "level.json");
  writeFileSync(file, JSON.stringify(Object.fromEntries(LEVEL_PARTS.map((p) => [p, parts[p]]))));
  try {
    againIfLapsed(() => wrangler(["kv", "key", "put", LEVEL_KEY, "--path", file, "--remote", "--binding", "STMT"],
      { stdio: ["ignore", "pipe", "pipe"] }, run));
  } catch (e) {
    console.log("::warning::the level was not written (reason " + bulkProcessFault(e).kind + "), so the next run publishes in full");
    return false;
  }
  console.log("recorded this run's level: the next run whose inputs have not moved stands down");
  return true;
}

/* ---- HIS TEST ACCOUNTS' FIXTURES (his instruction that they show every feature) ----------------------
   The publish writes a test account's record no more than it did; it writes BESIDE it, at testfix:<username>, an
   invented account holding a case of every feature a customer sees in that account's state (tools/testfix.mjs), sealed
   under its key, which the public password opens. `recText` is the store's u:<username>, or null where there is none:
   then nothing is written, and a fixture left from before is inert, sealed for no account there is (making or unmaking
   one deletes it). The Worker lays it over that account alone (stmt/testfix.js), so nothing that counts reads it.
   Returns the put. */
export async function fixtureEntry(recText, now = new Date()) {
  const { TEST_PASS, TESTS, isTest, fixKey } = await import("../stmt/testfix.js");
  let rec = null;
  try { rec = recText ? JSON.parse(recText) : null; } catch (e) { rec = null; }
  if (!rec || rec.test !== true || !rec.wrap || !isTest(rec.u)) return null;
  const { build, sealFixture } = await import("./testfix.mjs");
  return { key: fixKey(rec.u), value: JSON.stringify(await sealFixture(build(now, TESTS[rec.u], rec.u), rec, TEST_PASS)) };
}

/* `run` spawns every wrangler call and `out` is where the bulk files go; the suite hands in its own, and `lit` the lights it
   wants this run to read (the frozen book's are all green), `clock` the phase timer's, `now` the level's day (the suite's to pin),
   `book` the Book's reader, tools/book.mjs (the suite's to break one reading of, step 0.3's review round 1) */
export async function main(argv = process.argv, { run = execFileSync, out = join(REPO, "statements", ".publish"),
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)), lit = (s) => s, clock, now, book = () => import("./book.mjs") } = {}) {
  const dryAt = argv.indexOf("--dry");
  const dry = dryAt >= 0;
  const outDir = dry ? resolve(argv[dryAt + 1] || out) : out;
  const root = process.env.SALT_STATEMENTS_DIR || join(REPO, "statements");
  const key = (process.env.STMT_KEY || "").trim();   /* trimmed at every door, as make_statements does */
  /* Counter A, step 0.1: each phase is timed and said in one line at the end, so one live run says where the minutes
     go: level (step 0.3: the code followed and the level and the store's inputs read, in one bulk read), setup (the store's lists
     and issue), book (the Desk's master opened in jsdom), restock (the two wrangler reads of the
     restock dates and lights), cards (the associates' report and one card per roster code, off that same window), seal (the plan:
     every record sealed), fixtures (the account gaps, the guest board, each test account's fixture read from the store, and the
     files written), write (the level cleared, the bulk put and the stock wake), read-back (the account records read again), desk
     (the desk's own keys, the retirement, the keys beside the account records read back and the level written). The line is
     printed by a dry run (which ends at fixtures), by a run that stands down (which ends at level), by a failed read-back (which
     ends at read-back) and by a finished run, and by no other stop: the early returns (no store, no statement set, nothing
     publishable), the other process.exit paths and a throw print none. A phase a run skips (no master opened on a dry or
     unpriced run) reads 0.0 s. */
  const phases = phaseTimer(clock);
  const phaseLine = () => console.log(phases.line("publish phases"));

  if (!dry && /PLACEHOLDER_STMT_KV_ID/.test(readFileSync(CONFIG, "utf8"))) {
    console.log("the statements store is not created yet (placeholder id in wrangler.stmt.jsonc); nothing published");
    return;
  }
  /* the three lists feed only the retirement, so the scheduled run, which retires nothing, does not
     spawn them; the puts never read them */
  const noRetire = argv.includes("--no-retire");
  /* STEP 0.3: THE LEVEL FIRST, before any work (levelCheck): none of its inputs has moved since its last good run, and the run stands
     down having sealed and written nothing. A check that throws is a run that cannot tell, so it publishes in full and records no
     level. `unread` names each read the publish makes after it that failed, `tested` each test account's record as the fixture read it. */
  const unread = [], tested = {};
  let level = null;
  if (!dry) {
    try { level = await levelCheck({ root, outDir, run, key, noRetire, prices: !argv.includes("--no-prices"), now }); }
    catch (e) {
      console.log("::warning::the level was not worked out (reason other), so this run publishes in full and records no level");
      level = { parts: {}, read: false, held: false, moved: LEVEL_PARTS.slice() };
    }
  }
  phases.lap("level");
  if (level && !level.moved.length) {
    console.log("none of the publish's inputs has moved since its last good run (" + LEVEL_PARTS.join(", ") + "), so nothing is sealed or written");
    phaseLine();
    return;
  }
  if (level && level.read) console.log(level.held ? "moved since the publish's last good run: " + level.moved.join(", ") : "no level is held from a good run, so this run publishes in full");
  let existing = [], storedIssue = null, issueUnread = false;
  if (!dry) {
    if (!noRetire) existing = [...listKeys("u:", run), ...listKeys("fail:", run), ...listKeys("sent:", run)];
    /* A FAILED READ IS NOT A FRESH STORE. Absent on a fresh store, wrangler's 404, is
       not news; but every failure read as absent, so a fetch failed or a lapsed login on this one
       read, after the lists had answered, took the issue for new and deleted every fail: counter
       and every older sent: tick. stderr is kept for wrangler's words and a lapsed login is run once
       more. Any other failure publishes as usual and skips only those deletes, saying why (his
       answer): stopping would fail the chain job and skip its suite, and a counter lapses in
       fifteen minutes on its own. */
    try { storedIssue = againIfLapsed(() => wrangler(["kv", "key", "get", "--remote", "--binding", "STMT", "issue"], { stdio: ["ignore", "pipe", "pipe"] }, run)).trim() || null; }
    catch (e) {
      if (!/ - 404:/.test(wranglerSaid(e))) {
        issueUnread = true;
        console.log("::warning::the store's issue did not read, so this run clears no attempt counter and no older tick: " + wranglerSaid(e));
      }
    }
  }
  phases.lap("setup");
  /* THE PRICE LIST NEEDS THE DESK'S PRICING SNAPSHOT, which only the desk can produce: pxInputs and
     pxPolicy are the desk's contribution to the engine, so the master is opened in jsdom here, the
     way tools/d1.mjs --seed already does in the step before this one. About ten seconds. A dry run
     skips it, and so does --no-prices, and the records then go up without a list. */
  /* a failed read of the restock dates (readExpected) drops every date from the lists for this hour; the lights still go up */
  let pricing = null, assoc = null, supply = null, lastLights = null, friendDay = null, rb = null, expUsed; const cards = {};
  /* three guards on one condition, a lap after each (Counter A, step 0.1), so every lap is reached whether or not the run is priced */
  const priced = !dry && !argv.includes("--no-prices") && key;
  if (priced) {
    const { readBook } = await book();
    /* one window, two readings. The associates' report card comes off the same desk the
       prices do, so a card and a price can never be from different states of the book. */
    rb = await readBook();
    pricing = rb.ledger.PRICING;
    /* the scheme's friend day, off the same window, from which a partner's list carries his friend figures */
    friendDay = POSITION_ENGINE.friendDay({ REWARD: rb.ledger.REWARD });
  }
  phases.lap("book");
  if (priced) {
    /* F4: the restock light of each book, sealed with each customer's list: the shelf and the commitments off this window, the
       restock date from the store */
    /* step 0.3, review round 1: each reading here that fails is named in `unread`, so the run records no level and the next run
       reads again, rather than every later run with nothing moved keeping lists without their light or records without a card */
    try {
      const { supplySnapshot } = await book(), { supplyLights } = await import("./pricelist.mjs");
      const raw = supplySnapshot(rb.w);
      if (raw) expUsed = readExpected(run, unread);
      supply = raw ? lit(supplyLights(raw, expUsed, klToday(new Date()))) : null;
      if (!supply) { unread.push("the restock light"); console.log("::warning::the restock light did not read, so no list carries one this run"); }
      else lastLights = readStockLights(run, unread);
    } catch (e) { unread.push("the restock light"); console.log("::warning::no restock light: " + e.message); }
  }
  phases.lap("restock");
  if (priced) {
    const { associateSnapshot } = await book();
    try { assoc = associateSnapshot(rb.w); } catch (e) { unread.push("the associates' report"); console.log("::warning::no associates snapshot: " + e.message); }
    /* and one card per associate, off the SAME window, so a card and a price can never be
       struck from different states of the book. One per associate, not one per account: only an
       account the report card names gets one. */
    try {
      const { associateCard } = await book();
      for (const prod of (assoc && assoc.products) || []) {
        for (const row of prod.rows || []) {
          if (!row || !row.id || cards[row.id]) continue;
          const c = associateCard(rb.w, row.id);
          if (c) cards[row.id] = c;
        }
      }
    } catch (e) { unread.push("the associate cards"); console.log("::warning::no associate cards: " + e.message); }
    /* an associate or a partner with an open cash loan their sales clear gets a card for it, though no row of the report names them (a partner is in none) */
    try {
      const { associateCard, loanCardParties } = await book();
      for (const code of loanCardParties(rb.w)) {
        if (cards[code]) continue;
        const c = associateCard(rb.w, code);
        if (c) cards[code] = c;
      }
    } catch (e) { unread.push("the loan cards"); console.log("::warning::no loan cards: " + e.message); }
    /* and every customer's, the share of their next loyalty unit, off the same window; one an associate card took is theirs */
    try {
      const { customerCard } = await book();
      for (const code of rb.ledger.roster || []) {
        if (typeof code !== "string" || cards[code] || code.endsWith("-R")) continue;
        const c = customerCard(rb.w, code);
        if (c) cards[code] = c;
      }
    } catch (e) { unread.push("the customer cards"); console.log("::warning::no customer cards: " + e.message); }
  }
  phases.lap("cards");
  const plan = await planPublish(root, key, new Date(), existing, storedIssue, pricing, assoc,
    { noRetire, cards, supply, issueUnread, friendDay, buildId: key ? readDeskBuildId() : null });
  phases.lap("seal");
  if (noRetire) console.log("--no-retire: every list, board and roster is refreshed; no account is retired");
  if (!plan.latest) { console.log("no statement set to publish; normal for a build with no issue in it"); return; }

  /* THE STEP ASSERTS ITS OWN EFFECT, and does not merely report one. Without this a deploy can
     publish NOTHING and exit 0: where the committed records are all of the pre-username shape,
     every one is stale, every account is absent from the store, any customer reaching the site is
     told the password was not accepted, and the only trace is one warning line in a log nobody
     reads. An issue that carries records but can publish none of them is a broken site, so it is
     red. */
  if (plan.stale.length && !plan.puts.length) {
    console.error("::error::" + plan.latest + " carries " + plan.stale.length + " record(s) and NONE is publishable, "
      + "so every account is absent from the site. Regenerate the issue on the laptop: "
      + "node tools/make_statements.mjs statements/" + plan.latest + " <issue date>");
    process.exit(1);
  }
  if (plan.stale.length) {
    console.log("::warning::" + plan.stale.length + " record(s) in " + plan.latest + " carry no username and are from before the site: "
      + plan.stale.join(", ") + ". Regenerate the issue on the laptop; they are not published.");
  }
  if (!plan.puts.length) { console.log("nothing publishable in " + plan.latest + "; the store is left as it is"); return; }

  mkdirSync(outDir, { recursive: true });
  /* THE ROSTER, for the owner's list at /all. It is what turns a page of usernames
     into a page of accounts: a code is what he knows a party by, and without this the list can only
     show the eight random symbols printed on the paper. CODES, NEVER NAMES. A code is already public
     on the desk, whereas a plaintext name has never reached this site and does not start now; the
     directory stays in the vault on the other Worker. It rides the same bulk put as the records, so
     it lands or fails with them rather than in a write of its own. */
  const rosterList = Object.entries(plan.users)
    .map(([username, code]) => ({ code, username }))
    .sort((a, b) => String(a.code).localeCompare(String(b.code)));
  plan.puts.push({ key: "roster", value: JSON.stringify(rosterList) });
  /* the lights sealed this run, for the next publish to compare (stockWake); a run with no light keeps the last */
  if (supply) plan.puts.push({ key: "stocklights", value: JSON.stringify(stockLights(supply)) });

  /* the report card is in the plan (planPublish puts it); this only says so out loud */
  if (Object.keys(cards).length) console.log("and " + Object.keys(cards).length + " associate(s) carry their own card, sealed on their own record");
  /* A ROSTER CODE WITH NO ACCOUNT CANNOT SIGN IN, and nothing said so. The fold mints a
     USERNAME when an ID is registered and stops; the record behind it is made on the laptop at an
     issue, so anybody added between issues had an address and nothing behind it. Two were in that
     state when this was written, silently. This run cannot mint one (the content key and the master
     are laptop-only, deliberately), so it says who, on every run that publishes, and names the one command. A run whose inputs
     did not move stands down before this line (Counter A step 0.3), so it is said at least once a Kuala Lumpur day, as the day
     moves the level, and no longer on every run; so are the stale records (above) and the usernames with no code (below). */
  try {
    const { accountGaps } = await import("./stmt-account.mjs");
    const bookNow2 = JSON.parse(readFileSync(join(REPO, "ledger", "book.json"), "utf8"));
    const rosterNow = (bookNow2.state && bookNow2.state.roster) || bookNow2.roster || [];
    const usersNow = JSON.parse(readFileSync(join(root, "_users.json"), "utf8"));
    const gaps = accountGaps(rosterNow, usersNow, plan.puts.filter((x) => x.key.startsWith("u:")).map((x) => x.key.slice(2)));
    const stuck = gaps.noAccount.map((x) => x.code).concat(gaps.noUsername);
    if (stuck.length) {
      console.log("::warning::" + stuck.length + " roster code(s) have no account and cannot sign in: " + stuck.join(", ")
        + ". On the laptop: node tools/stmt-account.mjs --mint");
    }
  } catch (e) { console.log("::warning::the account gap could not be read: " + e.message); }
  if (assoc) {
    console.log("and the associates' report card: " + (assoc.products[0] ? assoc.products[0].rows.length : 0)
      + " associates over " + assoc.products.length + " book(s)");
  }

  /* no guest link is left to read a guest board, so none is
     written; the key from before (guestboard) is left in the store, as the older boards were, and nothing reads it. */
  /* each test account's fixture, read off its record in the store: a read that fails leaves that fixture as it is and
     says so, since the test accounts are his and count nowhere, and the publish of every real account goes on */
  if (!dry) for (const t of TEST_USERS) {
    try {
      let recText = null;
      try { recText = String(againIfLapsed(() => wrangler(["kv", "key", "get", "--remote", "--binding", "STMT", "u:" + t], { stdio: ["ignore", "pipe", "pipe"] }, run))); }
      catch (e) { if (!/ - 404:/.test(wranglerSaid(e))) throw e; }
      tested[t] = recText;
      const fx = await fixtureEntry(recText && recText.indexOf("{") >= 0 ? recText.slice(recText.indexOf("{")) : null);
      if (fx) { plan.puts.push(fx); console.log("and test account " + t + "'s fixture, every feature a customer sees"); }
    } catch (e) { unread.push("a test account"); console.log("::warning::test account " + t + "'s fixture was not written: " + String((e && e.message) || e)); }
  }
  const putFile = join(outDir, "put.json"), delFile = join(outDir, "delete.json");
  writeFileSync(putFile, JSON.stringify(plan.puts));
  writeFileSync(delFile, JSON.stringify(plan.deletes));
  const usersFile = join(outDir, "users.json");
  writeFileSync(usersFile, JSON.stringify(plan.users));
  phases.lap("fixtures");
  /* COUNT THE RECORDS, NOT THE KEYS. This said puts.length - 1, which was right when `issue` was
     the only key in the plan that is not a record; `sheet` and `roster` joined it and the line has
     over-reported by two ever since, saying 39 where it publishes 37. It is the line he reads to
     confirm that an account he minted actually went out, so it is the one number here that has to
     be the real one. */
  const recordCount = plan.puts.filter((x) => String(x.key || "").startsWith("u:")).length;
  console.log((dry ? "would publish " : "publishing ") + recordCount + " records from " + plan.latest
    + (key ? ", " + plan.live + " with a live statement, " + plan.priced + " with a price list" : ", NO live statements: STMT_KEY is not set")
    + (plan.newIssue ? ", a new issue (" + plan.issued + "), attempt counters cleared" : "")
    + ", " + plan.spares.length + " of them spare account(s) free for the next Add ID");
  if (plan.unmatched.length) console.log("::warning::no code in _users.json for: " + plan.unmatched.join(", "));
  if (dry) { console.log("wrote " + putFile + ", " + delFile + " and " + usersFile); phaseLine(); return; }

  /* step 0.3: the level goes before the first write, or nothing is written (clearLevel) */
  if (!clearLevel(run)) process.exit(1);
  wrangler(["kv", "bulk", "put", putFile, "--remote", "--binding", "STMT"], { stdio: "inherit" }, run);
  /* the lights are written, so a turn is woken now, before any read-back could stop the run and lose it */
  if (supply) await stockWake(lastLights, stockLights(supply));
  phases.lap("write");
  const accountRecords = plan.puts.filter((record) => String(record.key || "").startsWith("u:")
    && !TEST_USERS.includes(String(record.key).slice(2)));
  const accountCheck = await confirmAccountWrites(accountRecords, (recs) => readAccountWrites(recs, outDir, run), sleep);
  phases.lap("read-back");
  if (!accountCheck.ok) {
    console.error("::error::the bulk publish did not read back every real account record: "
      + accountCheck.missing + " missing, " + accountCheck.mismatched + " mismatched, "
      + accountCheck.checked + " checked, after " + accountCheck.reads + " reads.");
    phaseLine();
    process.exit(1);
  }
  console.log("read back " + accountCheck.checked + " real account records from the store"
    + (accountCheck.superseded ? ", " + accountCheck.superseded + " of them already replaced by a later publish" : "")
    + (accountCheck.reads > 1 ? ", in " + accountCheck.reads + " reads" : ""));
  /* the desk's map, so the ledger's Worker can name the account an order belongs to */
  deskPut("stmt-users", usersFile, Object.keys(plan.users).length + " usernames", run);
  if (keepSealKeys(plan.sealKeys, plan.users, rosterMark(root), join(outDir, "seal-keys.json"), run) === "failed") unread.push("the desk's map of the accounts");   /* no level, so the next run writes it */
  /* ============ AND THE SITE'S OWN ADDRESS, FOR THE QR ON THE BOARD SHEET ============
     The desk draws a QR to the customer's page on the sheet he hands over, so it needs the address,
     and the address MUST NOT be baked into the desk: /desk is public by his decision and
     the statements site is deliberately on its own cryptic name ("nothing in that name says salt").
     So it travels the same road the usernames already travel: this key, read back by GET /stmt-users
     behind the write key. It is siteBaseUrl(), the same one derivation make_statements prints on
     paper, read out of wrangler.stmt.jsonc rather than restated, because a QR handed to a customer
     that points at a hostname answering nothing is the fault that derivation exists to prevent.
     A SEPARATE KEY, not a field inside stmt-users: src/orders.js reads that key as a flat username
     to code map and changing its shape would break the order relay. */
  const siteFile = join(outDir, "site.txt");
  writeFileSync(siteFile, siteBaseUrl());
  deskPut("stmt-site", siteFile, siteBaseUrl(), run);

  console.log("published " + accountCheck.checked + " account records");

  if (plan.deletes.length) {
    wrangler(["kv", "bulk", "delete", delFile, "--remote", "--binding", "STMT", "--force"], { stdio: "inherit" }, run);
    console.log("retired " + plan.deletes.length + " key(s)");
  }
  /* step 0.3: the level after the last write, for a good run alone, with the store's parts as this run read them: the issue it
     wrote, the dates its lists carry (the check's, where no light read them), each test account's record as its fixture read it;
     none for a run whose account records read back as a later publish's, or whose keys beside them do not (Fable's review) */
  recordLevel(level, { restock: priced ? (expUsed ? restockPart(expUsed) : level.parts.restock) : "unpriced",
    issue: issuePart(plan.issued), tests: testsPart(tested) }, issueUnread ? unread.concat("the issue") : unread, plan.wrongKey.length > 0, run, outDir,
    { superseded: accountCheck.superseded, besides: plan.puts.filter((record) => !String(record.key || "").startsWith("u:")) });
  phases.lap("desk");
  phaseLine();

  /* THE KEY MISMATCH IS REPORTED AFTER THE PUBLISH, NOT INSTEAD OF IT. The monthly statements open
     under the customer's own password whatever the deploy's secret is, so refusing to publish would
     take a working site down to punish a wrong secret. What is missing is the live document, and
     that is worth a red run: correcting STMT_KEY and letting the next fold deploy restores it with
     nothing to re-issue. */
  if (plan.wrongKey.length) {
    console.error("::error::STMT_KEY here is not the key this issue was sealed with on the laptop, so no live "
      + "statement could be written for " + plan.wrongKey.length + " account(s). Their records ARE published and "
      + "sign in, but the Counter shows no account until the live statement is written. Set the STMT_KEY secret to exactly the \"key\" in "
      + "statements/_secrets.json; the next deploy writes the live statements.");
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(e => { console.error(String((e && e.stack) || e)); process.exit(1); });
}
