/* Monthly statements of account, one per customer, built from the book and the engine.
 *
 * WHERE THE STATEMENT RULES LIVE
 * The desk has no statement panel, so the one home of the statement rules is THIS FILE:
 * stmtRows, stmtRecon, stmtRefunds and stmtDoc below are the desk's own text,
 * lifted verbatim, with exactly two substitutions, each marked where it sits:
 *   - txStat and txDates come from engine/position.mjs, the same module the desk runs, so
 *     every figure on a statement is still the desk's own arithmetic and cannot drift;
 *   - the who-line never carries a name (an issue prints the code, the live statement the
 *     username), because the desk-era useName option read the laptop's plaintext directory,
 *     which never reaches this repo.
 * What lives here alone is the statement's own law: what a customer may see and how the
 * document reads. Nothing else in the repo states it, so this is one copy, not a second.
 * IF THE DESK EVER REGAINS A STATEMENTS PANEL, inline this file the way tools/engine.mjs
 * inlines the engines, so it goes back to being one copy there too.
 *
 *   node tools/make_statements.mjs <outDir> [YYYY-MM-DD issue date]
 *
 * No dependencies: plain node, no jsdom, no network. It writes one file per customer who
 * has anything to show, named by code so the folder sorts alphabetically, plus the review
 * sheet. SALT_BOOK overrides the book path, which is how the tests run it on copies.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from "node:fs";
import { resolve, dirname, join, basename } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import POSITION_ENGINE from "../engine/position.mjs";
import { statementEngine } from "../src/statement.js";
import STMT_SEAL from "../engine/stmt-seal.mjs";
import { statementCss, REVIEW_CSS } from "./stmt-style.mjs";
import { qrSvg } from "./qr.mjs";
import { sendSheet } from "./stmt-send.mjs";
import { newPassword, USERNAME_RE, makeVerifier, contentKey, sealPair, wrapKey, encryptWith, decryptWith, encryptText, userFor, usersJson } from "./stmt-crypto.mjs";
import { priceList, priceDigest, priceSteps } from "./pricelist.mjs";
/* the marks the customer's own page draws, so a statement and the site cannot diverge on
   what a book looks like. tools/ reading stmt/ is the safe direction and is what stmt-send.mjs
   already does; the ban is on stmt/ reaching OUT, because that Worker bundle must stay free of
   node builtins. */
import { psymSvg, markThumbHtml, PSHAPE, MON3, PFAM, pvarOf, BOOK_INDEX } from "../stmt/page.js";
/* the reward's line is the one the Counter draws on Home (part.cover), so the two are one set of words */
import { EN, fill } from "../stmt/words.js";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BOOK = process.env.SALT_BOOK || resolve(REPO, "ledger", "book.json");
/* WHERE A SCANNED CODE LANDS: the statements site, NOT the desk's address. It is READ OUT OF wrangler.stmt.jsonc rather than restated here, because a QR is
   printed on paper and handed over: get the two out of step and thirty-seven codes point at a
   hostname that answers nothing, with every check green and the paper already in customers' hands.
   That is not hypothetical, it is what had just happened to /s/ one rename earlier. The account's
   workers.dev subdomain cannot be read from the config, so it stays here; SALT_BASE_URL overrides
   the whole address for a rehearsal or once a custom domain exists. */
const WORKERS_SUBDOMAIN = "qyts8mh72kyg";
export function siteBaseUrl() {
  if (process.env.SALT_BASE_URL) return process.env.SALT_BASE_URL.replace(/\/+$/, "");
  const cfg = readFileSync(resolve(REPO, "wrangler.stmt.jsonc"), "utf8");
  const m = /^\s*"name"\s*:\s*"([^"]+)"/m.exec(cfg);
  if (!m) throw new Error("wrangler.stmt.jsonc names no Worker, so no statement address can be built");
  return "https://" + m[1] + "." + WORKERS_SUBDOMAIN + ".workers.dev";
}
const BASE_URL = siteBaseUrl();
const book = JSON.parse(readFileSync(BOOK, "utf8"));

/* THE STATEMENT'S RULES ARE src/statement.js, over this run's book, the master's own term and stages, and the site's marks and words. */
const S = statementEngine(book, { holdTerm, stageDays }, { psymSvg, markThumbHtml, PSHAPE, MON3, PFAM, pvarOf, BOOK_INDEX, EN, fill, statementCss });
const { esc, longDate, docBody } = S;
export const { stmtRows, stmtRecon, stmtRefunds, stmtDoc, klShort, creditSeal, creditSealOf, accountTotals, reviewFlag, klToday, partyTotals, partyTotalsFor, payDue,
  liveStatement, liveFor } = S;

/* ---- the run -------------------------------------------------------------------
   Ported from the retired make_statements.cjs: the same options, the same totals, the
   same files and the same review sheet, minus the jsdom drive of a desk that no longer
   carries the functions. */
/* ---- the username, the record, and the history --------------------------------------
   THE USERNAME IS NOT THE CODE. statements/_users.json maps each
   desk code to a random username minted the first time that customer is issued a statement and
   kept for life, so a new name on the roster gets a username the month it first appears and an
   old one never changes. It is committed: a username is an address, not a secret, and the
   passwords beside it are what stay out of the repository. It sits beside the month folders,
   because it belongs to every issue rather than to one. */
function usersFileFor(outDir) {
  if (process.env.SALT_USERS_FILE) return process.env.SALT_USERS_FILE;
  const here = resolve(outDir);
  /* beside the month folders when this is one; inside the folder for a rehearsal anywhere
     else, so a scratch run never drops a file where it was not asked to */
  return /^\d{4}-\d{2}$/.test(basename(here)) ? join(dirname(here), "_users.json") : join(here, "_users.json");
}
function loadUsers(file) {
  if (!existsSync(file)) return {};
  const u = JSON.parse(readFileSync(file, "utf8"));
  for (const k of Object.keys(u)) if (!USERNAME_RE.test(u[k])) throw new Error(file + ": " + k + " has a malformed username " + u[k]);
  return u;
}
/* userFor, the mint, lives in stmt-crypto.mjs, shared with the fold */
/* EVERY EARLIER ISSUE THE CUSTOMER HAS: the password of the
   month opens this month and every month before it. The earlier documents are read back off
   disk exactly as they were issued, archives included, from the month folders beside this one,
   so nothing is regenerated and a past statement never changes under a customer. A folder that
   is not a month, or a run into a directory that is not a month folder, has no history. Codes
   have been re-keyed before; an earlier folder under an old code scheme simply holds no file
   for the new code, and that month is absent rather than wrong. */
function priorIssues(outDir, code, issue) {
  const here = resolve(outDir), me = basename(here), root = dirname(here);
  if (!/^\d{4}-\d{2}$/.test(me) || !existsSync(root)) return [];
  const safe = code.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('^statement_' + safe + '_(\\d{4}-\\d{2}-\\d{2})\\.html$');
  const out = [];
  for (const d of readdirSync(root).filter(x => /^\d{4}-\d{2}$/.test(x) && x < me).sort().reverse()) {
    const f = readdirSync(join(root, d)).map(x => re.exec(x)).filter(Boolean)[0];
    if (!f || f[1] >= issue) continue;
    const body = docBody(readFileSync(join(root, d, f[0]), 'utf8'));
    if (body) out.push({ month: d, issued: f[1], body });
  }
  return out;
}

/* ---- the secrets: one key, and the master beside it -----------------------------------
   THE KEY IS NEVER IN THE REPOSITORY. On the laptop it sits in statements/_secrets.json, which
   is gitignored, as {"key": "<hex>", "master": "<the same passphrase as STMT_MASTER>"}; in the
   cloud it is the STMT_KEY secret of the deploy job. An environment variable of either name
   overrides the file, and a test passes both in `opts`. A run that would mint a record and has
   no key stops before writing anything, because a record wrapped under nothing opens nothing. */
export function loadSecrets(outDir, opts) {
  /* TRIMMED AT EVERY DOOR. A secret pasted into a web form, echoed from a file, or piped from a
     shell picks up whitespace that is invisible in every log, and an untrimmed byte here is a key
     that derives a different content key from the laptop's. */
  const tr = (v) => String(v == null ? "" : v).trim();
  const out = { key: tr((opts && opts.key) || process.env.STMT_KEY), master: tr((opts && opts.master) || process.env.STMT_MASTER) };
  if (out.key) return out;
  const here = resolve(outDir);
  const file = process.env.SALT_STMT_SECRETS
    || (/^\d{4}-\d{2}$/.test(basename(here)) ? join(dirname(here), "_secrets.json") : join(here, "_secrets.json"));
  if (existsSync(file)) {
    /* stripped of a byte-order mark first: Notepad on Windows writes one by default, and
       JSON.parse rejects it with "Unexpected token" naming a character nobody can see. */
    const s = JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
    out.key = out.key || tr(s.key);
    out.master = out.master || tr(s.master);
  }
  return out;
}

const MASTER = process.env.SALT_MASTER || resolve(REPO, "master", "salt_command.html");
let TERM = null;
export function holdTerm() {
  if (TERM != null) return TERM;
  const rules = /const RULES=\{([^;]*)\};/.exec(readFileSync(MASTER, "utf8"));
  const m = rules && /\bholdDays:\s*(\d+)/.exec(rules[1]);
  if (!m) throw new Error("the master states no RULES.holdDays, so no due date can be written");
  return (TERM = +m[1]);
}
/* V5: and the stages after it, prices hidden from RULES.hideDays after the handover and the
   account only for paying from RULES.lockDays, read the same way; a master stating neither seals neither */
let STAGES = null;
export function stageDays() {
  if (STAGES) return STAGES;
  const rules = /const RULES=\{([^;]*)\};/.exec(readFileSync(MASTER, "utf8"));
  const g = (k) => { const m = rules && new RegExp("\\b" + k + ":\\s*(\\d+)").exec(rules[1]); return m ? +m[1] : null; };
  return (STAGES = { hide: g("hideDays"), lock: g("lockDays"), window: g("lateWindowDays") });
}
/* V5b2: and the ceiling on what a customer owes at once, RULES.creditCeilingRM, the same way */
let CEILING;
export function ceilingRM() {
  if (CEILING !== undefined) return CEILING;
  const rules = /const RULES=\{([^;]*)\};/.exec(readFileSync(MASTER, "utf8"));
  const m = rules && /\bcreditCeilingRM:\s*(\d+(?:\.\d+)?)/.exec(rules[1]);
  return (CEILING = m ? +m[1] : null);
}
/* THE RECORDS AS THE DEPLOY PUBLISHES THEM: the newest issue's records, each with the live
   document sealed under the same content key. `root` is the statements folder. Without a key
   the records go up as issued and no live document is written, and the caller says so.
   `pricing` is the desk's PRICING snapshot; given, each record also carries the
   customer's price list for the week, sealed under the same key (tools/pricelist.mjs). */
export async function liveRecords(root, key, now, pricing, cards, buildId, supply, admins, friendDay) {
  let latest = null;
  for (const d of readdirSync(root).filter(x => /^\d{4}-\d{2}$/.test(x)).sort()) {
    if (existsSync(join(root, d, "_kv"))) latest = d;
  }
  if (!latest) return { latest: null, records: [], live: 0, unmatched: [], stale: [], sealKeys: {} };
  const users = loadUsers(join(root, "_users.json"));
  const byUser = {};
  for (const c of Object.keys(users)) byUser[users[c]] = c;
  const records = [], unmatched = [], stale = [], wrongKey = [], sealKeys = {};
  let live = 0, priced = 0, carded = 0;
  for (const f of readdirSync(join(root, latest, "_kv")).filter(x => x.endsWith(".json")).sort()) {
    const rec = JSON.parse(readFileSync(join(root, latest, "_kv", f), "utf8"));
    /* A RECORD WITH NO USERNAME IS FROM BEFORE 03 SEP 2026 and cannot be published: the first
       deploy after the site went up found thirty-seven of them and put them all under the one
       key "u:undefined", which the store refused. They are reported and left, and the issue is
       regenerated on the laptop, which is the only place the passwords are. */
    if (!rec || !USERNAME_RE.test(String(rec.u || "")) || !rec.wrap || !rec.env) { stale.push(f); continue; }
    const code = byUser[rec.u];
    /* A BUCKET IS NOT PUBLISHED. Its record is left out, so the delete step retires it from the
       store; every row it held now reads on its associate's live statement. */
    if (code && POSITION_ENGINE.isBucket(code)) continue;
    if (key && code) {
      /* THE KEY IS PROVED AGAINST THE RECORD BEFORE ANYTHING IS SEALED WITH IT.
         The content key is derived here from the DEPLOY'S copy of STMT_KEY, and the record was
         sealed on the laptop from ITS copy. Nothing compared the two, so a secret that differed by
         one character sealed every live statement under a key no password on earth unwraps: the
         publish counted them and logged "37 with a live statement", the browser opened the monthly
         bundle perfectly and then swallowed the live one as simply absent, and the whole feature
         was dead for every customer with three layers reporting success. That is precisely the
         silent-green failure this repository keeps writing tests for.
         rec.env was sealed with the TRUE content key, so opening it is a cross-check the deploy
         cannot fake: if it parses, the two copies of the secret agree. */
      let ck = null;
      try {
        ck = await contentKey(key, rec.u);
        JSON.parse(await decryptWith(ck, rec.env));
      } catch (e) { ck = null; }
      if (!ck) { wrongKey.push(rec.u); records.push(rec); continue; }
      /* NO MONTHLY ISSUE REACHES A CUSTOMER. The record's bundle is sealed again with no
         statements and the clear list of issue dates goes; the issue files on disk are the owner's dated record and are not
         touched, only what is published. The key was just proved on the old bundle, so this is the same account's key. */
      rec.env = await encryptWith(ck, JSON.stringify({ v: 1, issued: rec.issued, statements: [] }));
      delete rec.issues;
      /* THE ACCOUNT'S SEAL PAIR (docs/plan-statement-on-read.md): the private half in the record under this key, for the page to open what the Desk
         sealed; the public half handed back for the Desk's store. Here, where the key is proved, so a wrong STMT_KEY makes no pair for anyone */
      const pair = sealPair(ck);
      rec.seal = Object.assign({ kid: await STMT_SEAL.kidOf(pair.pub) }, await encryptWith(ck, JSON.stringify(pair.priv)));
      sealKeys[rec.u] = pair.pub;
      /* AN ADMIN CODE IS NOT A PARTY OF THE BOOK (stmt/admins.js): its record keeps the account bundle and nothing else is sealed, no live statement, price list, credit or card */
      const isAdmin = !!(admins && admins[code]);
      const doc = isAdmin ? null : liveStatement(code, now, rec.u);
      if (doc) {
        const liveDoc = buildId ? Object.assign({}, doc, { buildId }) : doc;
        rec.live = Object.assign(buildId ? { at: doc.at, buildId } : { at: doc.at },
          await encryptWith(ck, JSON.stringify(liveDoc)));
        live++;
      }
      /* NO ROW, NO REFUND AND AN ADMIN CODE ARE MARKED, here where the key is proved, with the Desk build this
         run publishes for, so the Worker answers such an account "none" (a new account's own words) for that build alone and not "updating" for
         ever; after the next deploy it reads updating, as every live document does, until the publish runs again. It says nothing the record's
         want of a live document did not already say in the clear; a record this run could not seal for (no key, the wrong key), or a run with no
         build id, carries no mark and stays updating */
      else if (buildId) rec.liveNone = buildId;
      if (pricing && !isAdmin) {
        const list = priceList(code, book, pricing, now, supply, friendDay);   /* a partner's friend figures from the friend day */
        /* S4 4.1: its stamp, a digest of its figures, sealed inside and in the clear beside it for Place to be checked against */
        list.digest = priceDigest(list, key, rec.u);
        /* V5b2: the ceiling on what is owed at once, sealed with the list and outside its stamp (the desk decides at
           Accept, so a moved ceiling is no re-quote), for the page to say an order is likely paid in advance, a new
           account's first order included */
        const ceiling = ceilingRM();
        if (ceiling != null) list.ceiling = ceiling;
        /* THEIR CREDIT, sealed beside the list and outside its stamp as the ceiling is: every open
           refund of theirs, and the rows that spent some (day, product, figure), so the page takes off an order's credit only while this figure
           does not hold it yet. Never a refund's row or note. A refund raised or spent is a fold, and every fold publishes */
        const cr = creditSeal(code);
        if (cr) Object.assign(list, cr);
        /* each product's {min, step, max} in the clear beside the stamp, no price,
           for the Worker to refuse a quantity off the step or over the max; Negotiate is the only way past the max */
        const steps = priceSteps(list);
        rec.prices = Object.assign({ at: list.at, week: list.week.monday, digest: list.digest }, Object.keys(steps).length ? { steps } : {},
          await encryptWith(ck, JSON.stringify(list)));
        priced++;
      }
      /* an associate sees their own report card, by month,
         from the start. A fourth sealed document beside the statement and the price list, under the
         same content key, and only for an account that has one. It carries no share, no stars, no
         rank and no margin: tools/book.mjs states why each is left off. */
      if (cards && cards[code] && !isAdmin) {
        rec.card = Object.assign({ at: cards[code].at }, await encryptWith(ck, JSON.stringify(cards[code])));
        carded++;
      }
    } else if (key) unmatched.push(rec.u);
    records.push(rec);
  }
  return { latest, records, live, priced, carded, unmatched, stale, wrongKey, sealKeys };
}

/* `archive` produces a HISTORICAL issue: the documents and the review sheet, and nothing else.
   No QR, no password, no encrypted record.

   THE REASON IS THAT A BACK-ISSUE'S QR WOULD LIE. The site opens whichever issue was published
   last, so a code printed on a July statement asks for September's password, and the reader
   would be told his password was not accepted on a document that looks perfectly current. A
   record of a past position is worth keeping; a dead code on it is not. The archive is still
   read back as history by every later issue, which is how it reaches the customer. */
export async function makeStatements(outDir, issue, opts) {
  const archive = !!(opts && opts.archive);
  /* THE RE-ISSUE GUARD, before a byte is written. The generator used to overwrite in silence,
     and docs/STATEMENTS.md carried the rule as an instruction to the reader instead: check the
     folder first, a different issue date means a second issue in one month. An instruction a
     tool could enforce is a rule waiting to be forgotten at the one moment it matters, which
     is a run at speed on the first of the month. Same date is a clean retry and regenerates in
     place; a different one stops. */
  const prior = existsSync(outDir)
    ? [...new Set(readdirSync(outDir)
        .map(f => (/^(?:statement_.+?|_review)_(\d{4}-\d{2}-\d{2})\.html$/.exec(f) || [])[1])
        .filter(Boolean))].sort()
    : [];
  /* A SEALED ISSUE IS NEVER WRITTEN AGAIN. The live document's markup moved to the system's parts that day, and
     a same-date re-run over a set already sealed and sent would redraw its documents in today's code under a past date: a dated record is not corrected in
     place. A retry after a failure is still possible, but asked for in so many words (--retry). An archive holds no
     record and is not sealed, so it is let through. */
  if (!archive && prior.includes(issue) && !(opts && opts.retry)) {
    throw new Error("refusing to write the sealed issue of " + issue + " again into " + outDir + ": it already holds that set, and its documents may have been sent. "
      + "Nothing was written. A retry after a failure is asked for: --retry.");
  }
  if (prior.length && !prior.includes(issue)) {
    throw new Error("refusing to write a second issue into " + outDir + ": it already holds a set "
      + "issued " + prior.join(", ") + ", and those files may have been sent. Nothing was written.");
  }
  /* THE MONTHLY ISSUE IS RETIRED. The account is one live
     document now, kept up to date by every publish, so there is nothing for a monthly issue to
     add and a strip of them on the page would say there is. A SEALED ISSUE IS STILL A REAL THING, for
     a dispute or a record of a position on a day, so this refuses rather than forbids: `newIssue`
     asks for one in so many words, and the command line spells it --new-issue.
     IT IS A NEW ISSUE THAT IS REFUSED, NOT A RETRY: a folder that already holds this issue's files
     regenerates in place as it always did, which is what a re-run after a failure is. An --archive of
     a past month is not an issue at all: no record, no password, no QR, and it goes through.
     The issues already sealed and sent are untouched and still open on the page. */
  if (!archive && !prior.length && !(opts && opts.newIssue)) {
    throw new Error("refusing to seal a NEW issue into " + outDir + ": the monthly statement was "
      + "retired on 21 Sep 2026 and the account is one live document, written by every publish. "
      + "Nothing was written. If a sealed issue is what you want, ask for one: --new-issue.");
  }

  /* A RETRY KEEPS THE PASSWORDS IT ALREADY ISSUED. Minting fresh ones would invalidate every
     password already sent, which is the one thing a retry must not do. */
  const pwFile = join(outDir, "_passwords.json");
  const priorPw = (prior.length && existsSync(pwFile)) ? JSON.parse(readFileSync(pwFile, "utf8")) : {};

  /* THE KEY, before a byte is written: a record wrapped under nothing opens nothing. */
  const secrets = archive ? { key: "", master: "" } : loadSecrets(outDir, opts);
  if (!archive && !secrets.key) {
    throw new Error("no STMT_KEY: put {\"key\": ...} in " + join(dirname(resolve(outDir)), "_secrets.json")
      + " or set STMT_KEY. Without it no record can be wrapped and nothing was written.");
  }
  if (!archive && !secrets.master) console.log("note: no master passphrase given, so the owner's override will not open these records");

  /* THE RECORDS ARE REWRITTEN WHOLE. They are named by username, and a stale file left beside
     the new ones (one named by code, say) would be published as an account nobody can open. */
  if (archive) mkdirSync(outDir, { recursive: true });
  else { rmSync(join(outDir, "_kv"), { recursive: true, force: true }); mkdirSync(join(outDir, "_kv"), { recursive: true }); }
  const usersFile = archive ? null : usersFileFor(outDir);
  const users = archive ? {} : loadUsers(usersFile);
  /* a bucket's rows are its associate's, so the bucket is never a party of its own */
  const parties = [...new Set(book.sales.map(s => POSITION_ENGINE.ownerCode(s.customer)))].sort();
  const issued = longDate(issue);
  let made = 0; const skipped = [], sheets = [], kv = [], passwords = {};
  for (const p of parties) {
    /* EVERYTHING to date, not just the month: a customer's statement is more use as a
       complete position than as a slice, and it removes the brought-forward problem
       entirely. The month is what the folder records, not what the statement covers. */
    const o = { from: null, to: issue, completed: true, open: true, pending: true,
                dates: true, brand: null, issued: issued, archive: archive };
    const rows = stmtRows(p, o);
    o.refunds = stmtRefunds(p, o);
    /* only reconcile orders that are actually IN this statement, so the date window
       cannot leave a working referring to a line the reader cannot see */
    o.recon = stmtRecon(p, rows).filter(R => rows.some(x => x.date === R.order.date));
    if (!rows.length && !o.refunds.length) { skipped.push(p); continue; }
    /* the index needs the same totals the statement foots to, so they are taken
       from the same rows rather than recomputed from the ledger; accountTotals is that
       one rule, which the master account's Review reads through partyTotals */
    const t = accountTotals(rows, o.refunds);
    /* THE QR, THE USERNAME AND THE PASSWORD. The code opens the statements site
       with the username filled in; the site asks for the password, which goes by a different
       channel, and decrypts in the reader's browser. Two channels rather than one secret link:
       a QR can be photographed off a printed page, and on its own it opens nothing. The
       username is printed beside the code because a customer on another device types it.

       WHAT IS ENCRYPTED IS A BUNDLE OF BODIES, not pages: this issue's document and every
       earlier one the customer has, newest first, as JSON. The site already carries the
       stylesheet, so shipping it inside every envelope would multiply the ciphertext for
       nothing, and the site draws the strip of issue dates from the bundle. */
    const baseDoc = stmtDoc(p, rows, o);
    let html = baseDoc, url = null, pw = null, u = null;
    if (!archive) {
      u = userFor(users, p);
      url = BASE_URL + '/?u=' + encodeURIComponent(u);
      const qr = qrSvg(url, { size: 132, label: 'Statement link' });
      const qrBlock = '<div class="qrb">' + qr
        + '<p class="qrt">Scan to open your statements on your phone at any time, this one and every earlier one.<br>'
        + 'Your username is <code>' + esc(u) + '</code>. The password is sent to you separately. '
        + 'Tick Remember me and that device stays signed in; Log out ends it.<br>'
        + '<code>' + esc(url) + '</code></p></div>';
      html = baseDoc.replace('</div></body></html>', qrBlock + '\n</div></body></html>');
      /* a spare account bound by the fold has its password filed under the username, not the code (S14) */
      pw = priorPw[p] || priorPw[u] || newPassword();
      passwords[p] = pw;
      const history = priorIssues(outDir, p, issue);
      const bundle = { v: 1, issued: issue, statements: [
        { issued: issue, label: issued, body: docBody(baseDoc) },
        ...history.map(h => ({ issued: h.issued, label: longDate(h.issued), body: h.body }))
      ] };
      /* THE RECORD CARRIES NO CODE. The Worker never needs one, and the file is named by the
         username so nothing in the store or its listing pairs an address with an account.
         The bundle is sealed under the content key; the password and the master each hold a
         wrap of that key, and nothing else. */
      const ck = await contentKey(secrets.key, u);
      const rec = { u: u, issued: issue, issues: bundle.statements.map(s => s.issued),
                    verifier: await makeVerifier(pw), wrap: await wrapKey(pw, ck) };
      /* THE PASSWORD ITSELF, SEALED UNDER THE MASTER, so that
         Send statement on his master account can hand it over from his phone. It is sealed with
         the same passphrase that already unwraps every account here, so it opens nothing that was
         not already open to whoever holds the master; what it adds is that an Access session can
         then sign in AS a customer, which he weighed and took. The Worker never returns it to a
         customer's own open, and the publish keeps it out of the record a customer fetches. */
      if (secrets.master) {
        rec.wrapMaster = await wrapKey(secrets.master, ck);
        rec.pwMaster = await encryptText(secrets.master, pw);
      }
      rec.env = await encryptWith(ck, JSON.stringify(bundle));
      kv.push(rec);
    }

    const file = join(outDir, 'statement_' + p.replace(/[^A-Za-z0-9._-]+/g, '-') + '_' + issue + '.html');
    writeFileSync(file, html);
    console.log('  ' + p.padEnd(14) + rows.length + ' order' + (rows.length === 1 ? '' : 's'));
    made++;
    sheets.push({ who: p, user: u, html: html, t: t, pw: pw, url: url });
  }

  /* THE LEAK GATE, checked rather than asserted. The rules are fed a code and have no route to
     a name, and one customer's document must not name another. Both are true by construction
     and both are the sort of thing that stays true until a signature changes.
     A WHOLE CODE, NOT A SUBSTRING: CN6-WM is a prefix of CN6-WM-R, and matching loosely refuses
     a perfectly good run over a party containing its own name. The same trap
     flags "sans-serif" as a leak. */
  const whole = code => new RegExp("(?<![A-Za-z0-9-])" + code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![A-Za-z0-9-])");
  for (const s of sheets) {
    const others = parties.filter(x => x !== s.who && whole(x).test(s.html));
    if (others.length) throw new Error(s.who + "'s statement names another party: " + others.join(", "));
  }

  /* ---- THE REVIEW SHEET, for him and not for a customer --------------------
     Twenty-four files is too many to open one by one before sending, so this
     stitches every statement into one page behind an index that says which ones
     need a second look. It carries NOTHING a statement does not: it is the same
     markup inlined, so anything safe to send is safe to review and there is no
     second version of the truth to keep in step. The prefix keeps it first in an
     alphabetical listing, where it belongs. */
  if (sheets.length) {
    const esc = x => String(x == null ? '' : x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const m2 = v => Number(v).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const n2 = v => Number(v).toLocaleString('en-MY', { maximumFractionDigits: 2 });
    /* ONE SHARED STYLESHEET, IMPORTED RATHER THAN LIFTED. This used to pull the <style>
       block out of the first statement with a regular expression so the two could not
       diverge, which worked and depended on a document's markup never changing shape.
       Both now call the same function. */
    const css = statementCss();
    const bodyOf = h => { const m = h.match(/<body>([\s\S]*?)<\/body>/); return m ? m[1] : ''; };
    /* the word for an account is reviewFlag, stated once above and read here, on the
       master account's Review, and by the publish */
    const flag = reviewFlag;
    const rowsIdx = sheets.map(x => {
      const f = flag(x.t);
      return '<tr class="f-' + f + '"><td class="l"><a href="#s-' + esc(x.who) + '">' + esc(x.who) + '</a></td>'
        + (archive ? '' : '<td class="l pw">' + esc(x.user) + '</td>')
        + '<td>' + x.t.n + '</td><td>' + n2(x.t.qty) + '</td><td>' + m2(x.t.total) + '</td>'
        + (archive ? '' : '<td>' + m2(x.t.delivery) + '</td>') + '<td>' + m2(x.t.paid) + '</td>'
        + '<td class="r">' + (x.t.owed > 0.009 ? '<b class="owe">' + m2(x.t.owed) + '</b>' : x.t.refund > 0.009 ? '<b class="rf">' + m2(x.t.refund) + ' to them</b>' : '&mdash;') + '</td>'
        + '<td class="r">' + (x.t.toGet > 0.009 ? '<b class="gd">' + n2(x.t.toGet) + ' unit</b>' : '&mdash;') + '</td>'
        + '<td class="r">' + (x.t.pend > 0.009 ? '<b class="pd">' + m2(x.t.pend) + '</b>' : '&mdash;') + '</td></tr>';
    }).join('');
    const owe = sheets.filter(x => x.t.owed > 0.009), gds = sheets.filter(x => x.t.toGet > 0.009);
    const pnd = sheets.filter(x => x.t.pend > 0.009);
    const sumT = k => sheets.reduce((a, x) => a + x.t[k], 0);
    const review = '<!DOCTYPE html>\n<html lang="en" class="amb" data-mood="slate"><head><meta charset="utf-8">'
      + '<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark">'
      + '<title>Statements to review · ' + esc(issue) + '</title><style>' + css
      + REVIEW_CSS
      + '</style></head><body>'
      /* THE PASSWORDS ARE NOT ON THIS PAGE, and that is a correction rather than an omission.
         They were, in a column beside each account, while _passwords.json was gitignored on the
         grounds that a credential committed is a credential in the history for ever. The review
         sheet IS committed, so the same thirty-seven passwords went into git anyway and the
         ignore rule protected nothing. They now live in exactly one place, and that place is
         not the repository. */
      + (archive
        ? '<div class="warn"><b>A record of a past issue.</b> These statements carry no QR and no '
          + 'password: the code would point at whatever month was published last, so on a back-issue '
          + 'it would open a different statement and the reader would be told his password was '
          + 'refused. Kept as the position as the book now understands it on that date.</div>'
        : '<div class="warn"><b>For review, never for sending.</b> This page puts every account '
          + 'beside every other, which is exactly what a statement must never do. The usernames are '
          + 'here because they are addresses; the passwords are not: they are in _passwords.json, '
          + 'which is not committed.</div>')
      + '<div class="rv"><p class="rvh">For review, not for sending</p>'
      + '<h1 class="rvt">' + sheets.length + ' statements</h1>'
      + '<p class="rvs">Issued ' + esc(issued) + '. Every statement below is exactly the file that would go to that '
      + 'customer, stitched together so they can be read in one pass. '
      + (owe.length ? '<b>' + owe.length + '</b> carr' + (owe.length === 1 ? 'ies' : 'y') + ' an outstanding balance' : 'None carries a balance')
      + (gds.length ? ', and <b>' + gds.length + '</b> ' + (gds.length === 1 ? 'is' : 'are') + ' owed goods' : '')
      + '.'
      + (pnd.length ? ' <b>' + pnd.length + '</b> hold' + (pnd.length === 1 ? 's' : '') + ' an order agreed but not yet '
        + 'collected or paid, which is money to chase rather than money owed.' : '')
      + '</p>'
      + '<div class="idxw"><table class="idx"><thead><tr><th class="l">Account</th>' + (archive ? '' : '<th class="l">Username</th>')
      + '<th>Orders</th><th>Quantity</th>'
      + '<th>Ordered</th>' + (archive ? '' : '<th>Delivery</th>') + '<th>Paid</th><th class="r">Outstanding</th><th class="r">Owed goods</th>'
      + '<th class="r">Not actioned</th></tr></thead>'
      + '<tbody>' + rowsIdx + '</tbody>'
      + '<tfoot><tr><td class="l"><b>All</b></td>' + (archive ? '' : '<td></td>') + '<td>' + sumT('n') + '</td><td>' + n2(sumT('qty')) + '</td>'
      + '<td>' + m2(sumT('total')) + '</td>' + (archive ? '' : '<td>' + m2(sumT('delivery')) + '</td>') + '<td>' + m2(sumT('paid')) + '</td>'
      + '<td class="r"><b class="owe">' + m2(sumT('owed')) + '</b></td>'
      + '<td class="r"><b class="gd">' + n2(sumT('toGet')) + ' unit</b></td>'
      + '<td class="r"><b class="pd">' + m2(sumT('pend')) + '</b></td></tr></tfoot></table></div></div>'
      + sheets.map(x => '<p class="slab" id="s-' + esc(x.who) + '">' + esc(x.who) + '</p><hr class="cut">'
        + '<div class="sheet">' + bodyOf(x.html) + '</div>').join('')
      + '</body></html>';
    const rf = join(outDir, '_review_' + issue + '.html');
    writeFileSync(rf, review);
    console.log('review sheet: ' + rf);

    /* THE SEND SHEET. One card per customer, with the QR, the
       link-and-username message on a Share button and the password on a separate one, so a
       month's sending is not thirty-seven trips between three files with a chance of pasting
       one customer's password under another's name. It carries every password, so it is
       gitignored exactly as _passwords.json is, and it says on its face that it is never the
       thing you send. Archive issues have no password and no link, so they get none. */
    if (!archive) {
      const sf = join(outDir, '_send_' + issue + '.html');
      writeFileSync(sf, sendSheet(sheets, {
        issue: issue,
        monthName: new Date(issue + 'T00:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
      }));
      console.log('send sheet:   ' + sf + '  (gitignored: it holds every password)');
    }
  }

  /* The passwords and the encrypted records. _passwords.json is gitignored: it is credentials,
     and a credential committed is a credential in the history for ever. The _kv records are
     ciphertext plus a verifier, and those ARE committed, because the deploy uploads them. */
  if (!archive) {
    writeFileSync(pwFile, JSON.stringify(passwords, null, 2) + '\n');
    for (const r of kv) writeFileSync(join(outDir, '_kv', r.u + '.json'), JSON.stringify(r) + '\n');
    writeFileSync(usersFile, usersJson(users));   // sorted by code, one line each (stmt-crypto.mjs)
  }

  console.log('\nwrote ' + made + ' statement' + (made === 1 ? '' : 's') + ' to ' + outDir);
  if (archive) console.log('archive issue: no QR, no password, no KV record');
  else {
    console.log('usernames:    ' + usersFile + '  (committed; a new customer is a new line)');
    console.log('passwords:    ' + pwFile + '  (gitignored, never commit)');
    console.log('for the KV upload: ' + join(outDir, '_kv') + '  (' + kv.length + ' records)');
  }
  if (skipped.length) console.log('nothing to show for: ' + skipped.join(', '));
  return { made, skipped, sheets, kv, passwords, users };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2).filter(a => a !== '--archive' && a !== '--new-issue' && a !== '--retry');
  const archive = process.argv.includes('--archive');
  const newIssue = process.argv.includes('--new-issue');   /* the monthly routine is retired */
  const outDir = args[0], issue = args[1] || new Date().toISOString().slice(0, 10);
  if (!outDir || /\.html?$/i.test(outDir)) {
    console.error('usage: node tools/make_statements.mjs <outDir> [YYYY-MM-DD issue date]');
    if (outDir) console.error('the desk is no longer an input: statements build from ledger/book.json and engine/position.mjs (v388 removed the statement functions from the desk).');
    process.exit(2);
  }
  const retry = process.argv.includes('--retry');   /* a same-date re-run over a sealed issue is refused unless asked for */
  makeStatements(outDir, issue, { archive, newIssue, retry }).catch(e => { console.error(String(e && e.message || e)); process.exit(1); });
}

/** The body of an issued document, without its QR: what the publish tool and the suite read. */
export { docBody };
