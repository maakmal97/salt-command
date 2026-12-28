/* Salt Command Worker: the Desk's cloud Worker.
 *
 * It speaks the exact HTTP contract the desk already uses, so the ported desk needs
 * almost no change: it pings /queue/ping, gets {ok:true, cloud:true} and enters "server"
 * mode. It sends nothing: a POST to /queue (one KV key per device) answers 410, and the keys
 * already held are only read, drafted and withdrawn (tools/drain.mjs drains them in the daily run).
 *
 * Plaintext names never touch the cloud. There is no /bio: a POST there is refused like any
 * unknown path, storing nothing. /vault DOES sync, but only the encrypted envelope: {v,salt,iv,ct} ciphertext,
 * AES-GCM, the passphrase never leaving the browser. So the phone can show names after a
 * password, and auto-hide them, while the server only ever holds ciphertext. A POST that
 * is not that envelope shape is rejected, so a stray plaintext name cannot land here.
 *
 * Access is controlled by REQUIRE_ACCESS, "1" in the committed deployment config (unset, the code's own
 * default is off). When enabled, every request must carry a valid Access
 * JWT for the configured team and audience and the owner's exact email; a header alone is not
 * trusted. See CLAUDE.md and docs/DESK.md before changing the deployment setting.
 */

import { runDrafter, dryRunDrafter, readBook, readMirror, bookOnce, kvTexts, draftedOf, withDraftLots, withRefunds, withContacts, draftRow, tripCheck, bindBook, wayBound, ownReading, ownDigest } from "./drafter.js";
import { OWN_READ_RE, ownBy, ownYesOn, ownYesScope, ownEntries, fileOwnYes, ownedBy } from "./own-yes.js";
import { makerBy, phoneBy, ADMIN_BY } from "./acting.js";
import { bookDirect, compareReads, fromBook, readMode, versionToken, snapshotWithSource, tokenFrom, flagMode, BOOK_TOKEN } from "./book-read.js";
import { drainOutbox } from "./outbox.js";
import { engineFrom } from "../engine/wasm.mjs";
import { accountsWanted, ACCOUNT_RUNGS_MIN } from "./accounts-wanted.js";
import { mapsOpen } from "../stmt/place.js";
import { ACCOUNT, carried, deskKeyOk } from "../stmt/wire.js";
import { pageMode, servedBook } from "./book-page.js";
import { bookTap, bookNet, ridStmts, voidEntries, voidUnlessApproved, tapMode, sourceMode, noteFallback, TAP_COLS } from "./book-tap.js";
import { compactAndMark } from "./book-compact.js";
import { boundOf, unfolded } from "./way.js";
import { runBackup, backupAlarm, runBookExport, bookExportAlarm, BACKUP_CRON, runOrderExport, orderExportAlarm, ORDEREXPORT_CRON, backupList, backupFetch } from "./backup.js";
import { runShadow, shadowLine, shadowHour } from "./shadow.js";   /* One Object M5: the nightly copy into the Book and the parity read */
import { klDate, readRuns, exportLanded, chainBusy, askPace, askVerdict, exportReason } from "./day-export.js";
import { approveFigures } from "./approve-figures.js";
import { restockAfterApproval } from "./expected-day.js";
import { sendPush, listSubs } from "./push.js";
import { deskImport, deskUnimport, listOrders, listTurned, listClaims, listThreads, threadRelay, slipRelay, pinRelay, moveOrder, ordersWaiting, nudgeOrders, tickRead, reconcileOrders, tellSite, tieOut, tieOutKept, deskRidStamp, TIEOUT_KEY, tellWaiting, lowerOrder, bulletinRelay, expectedRelay, quotesRelay, calendarRelay, rejectedOnOrder, previewOrder, holdOrder, dropQueued, acceptOrder, offerOrder, withdrawOffer, takeOffer, amendOrder, ackOnApproval, deskPass, handedOrder, cashOrder, handPaidOrder, restateOrder, receivedOrder, againOrder, againOf, dropMode, notFoundOrder, notFoundClaim, claimPreview, rowRoom, ledgerKeyOf, rowFor, rowIndex, claimReceived, findClaim, fixtureClaimPreview, siteWords, findOrder, queueSale, queueResourceTrades, wakeAdmin, ADMIN_ON, tellAdmin } from "./orders.js";
import { makerKeyMatches, makerOrderFault, makerStockCount, makerCommunicationFault, fixtureCheck } from "./maker.js";
import { makerCustomerReading, makerRewardReadingOf, makerCustomerReadingOf, vendorList, vendorReading, makerTurned, makerWeek, makerTargets, targetsGet, targetsPut, makerCash, makerPlan, planStoreGet, planStorePut, makerAudience } from "./maker-inputs.js";
import { makerTrips, makerTripSplit, makerTripPay, makerTripJoin, makerTradeReading, makerCoverPlan, makerInputCatalog, makerTradeBatch, makerTierSet, makerPartner, makerEdit, makerHouseSizes, makerHush, hushGet, hushPut, hushFault, makerQueuedTradeCheck, makerQueuedLoanCheck, makerQueuedGiftCheck, makerQueuedLossCheck, makerLedgerInput, makerLedgerAmendment, makerAmendmentRoom, makerOffsetOffers, makerOffset, makerLedgerMini, makerStock, makerUndo, makerRows, openRefunds, makerRewardReading, makerDriftPreview } from "./maker-inputs.js";
import { makerRequestFingerprint, makerRequestRead, makerRequestClaim, makerRequestFinish, makerAppointmentClaim, makerOrderOnce } from "./maker-request.js";
import { readVaultRegistrations } from "./vault-pair.js";
import POSITION_ENGINE from "../engine/position.mjs";
import { saleMargins, readMoments } from "./margins.js";
import PRICING_RULES from "../engine/rules.mjs";
import LOOK_ENGINE from "../engine/look.mjs";   /* the theme chosen, GET and POST /look */
import TALLY_ENGINE from "../engine/tally.mjs";   /* what is opened and tapped, counted, POST /tally */
import { reservedInputs, admitInput, withdrawInputAdmission, finishInputAdmission, admissionDecision, hasInputAdmission,
  acquireDeviceQueueLock, releaseDeviceQueueLock, claimDeviceQueueWithdrawal, finishDeviceQueueWithdrawal,
  queueWithdrawalKey, queueOwnerKey } from "./input-admission.js";
import { ciAccess, ownerAccess } from "./access.js";
/* the shadow Book is a Durable Object exported from the main module, where the BOOK binding looks for its class */
export { Book } from "./book.js";
/* the Counter's one door to the orders, a named entrypoint the Counter is bound to in M4 (src/door.js); nothing calls it yet */
export { OrdersDoor } from "./door.js";
import { BOOK_NAME, PITR_NAME, LIVE_NAME, MAX_LOAD_BYTES, unshape } from "./book.js";
import { allLive, stmtDay, liveOf, servedLive, stmtRoad, faultWord } from "./stmt-live.js";
import { maintenance } from "./maintenance.js";
import { readVaultPair, commitVaultPair, consumeVaultOutbox, canonicalAt } from "./vault-pair.js";
import { officialVaultPoint, vaultLocalityPoint } from "./vault-locality.js";
import { withVaultWrite, vaultWriteStatus } from "./vault-write-gate.js";

/* X-Robots-Tag matches public/_headers, which sets it on the static assets. It was missing
   here, so GET /queue and GET /rev carried no noindex at all. That mattered little behind
   Access and matters a great deal now the origin is public: GET /queue returns the union of
   every device's queue, which is ledger data, and it is the one endpoint a crawler could
   reach and index without a link ever existing to the desk itself. */
const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-robots-tag": "noindex, nofollow, noarchive"
};

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: JSON_HEADERS });
/* A read that may fail alone: null for a store that lacks the table or column, so a route can ask several reads together
   and let each answer or fail on its own (the desk's speed folds). */
const soft = (read) => (async () => read())().catch(() => null);
const vaultWriteResponse = async (env, action) => {
  const result = await withVaultWrite(env, action);
  return result instanceof Response ? result : json(result, result.status || 503);
};

/* Served in place of every asset when the gate is on and the Access header is absent.
 * Deliberately tiny, self-contained and dataless: no figure from the desk appears here.
 * The service worker shows it rather than a cached desk (a 401 is a resolved response,
 * not a fetch failure), so Access being off is loud on the phone, never silent. */
const LOCKED_HTML = '<!doctype html><html lang="en"><meta charset="utf-8">'
  + '<meta name="viewport" content="width=device-width,initial-scale=1">'
  + '<title>Salt Desk locked</title>'
  + '<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0f14;color:#dbe4ee;font:15px/1.6 system-ui,sans-serif">'
  + '<div style="max-width:26em;padding:2em;text-align:center">'
  + '<div style="font-size:2em">&#128274;</div>'
  + '<h1 style="font-size:1.1em;margin:.5em 0">Salt Command is locked</h1>'
  + '<p style="color:#8b98a9;margin:0">This deployment expects Cloudflare Access in front of it, and this request arrived without it. Re-enable Access for the Desk in Zero Trust, then reload.</p>'
  + '</div></body></html>';
/* the bar's Approve: Salt Admin's Approve (Orders, then Approve), an https address only.
 * `?to=` names the Salt Admin place a Desk conclusion is acted on,
 * one of a fixed list (ADMIN_TO): a place and part, a row (`row/<rid>`, its sale form), an account (`acct/<code>`) or a Desk reminder
 * (`tip/<id>`). Anything else lands on Approve, so the Desk can never send Salt Admin an address it does not know. */
export const ADMIN_TO = /^(needs|orders\/(todo|open|done|ended|approve|payments|group|ledger)|customers\/(accounts|messages|links|associates)|record\/(entry|customers|pricing)|market\/(off|on)|shop\/calendar|anchor\/\d{1,3}(\.\d{1,2})?\/\d{1,5}|row\/[slp]\d{1,6}|acct\/[A-Z0-9]{2,4}(-[A-Z0-9]{1,6}){1,2}|tip\/[A-Za-z0-9:._+-]{1,120})$/;
export function adminRedirect(env, want) {
  let to = null;
  const hash = typeof want === "string" && ADMIN_TO.test(want) ? want : "orders/approve";
  try { const u = new URL(String(env.ADMIN_URL || "")); if (u.protocol === "https:") { u.hash = hash; to = u.href; } } catch (e) { to = null; }
  if (!to) return json({ ok: false, error: "Salt Admin's address is not set" }, 404);
  return new Response(null, { status: 302, headers: { location: to, "cache-control": "no-store" } });
}
const locked = () => new Response(LOCKED_HTML, {
  status: 401,
  headers: {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store",
    "x-robots-tag": "noindex, nofollow",
    "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
  }
});

/* the recovery road's switch (migrations/0025), 'off' when the row or the table cannot be read */
export async function saleRecoveryOn(db) { return await flagMode(db, "sale_recovery", "on", "off") === "on"; }
export const SALE_ORDER_FOR_THEM = "A new sale is a site order: open their account under Customers, then Order for them.";
const VKEY = "vault";                 // the encrypted name vault, ciphertext only
const AKEY = "vault-addr";            // F14: the places envelope, ciphertext only, read and written with the key
const KKEY = "vault-key";             // F13: the slip key's sealed private half, read with the key, written only by seed-vault
const DEVICE_RE = /^[A-Za-z0-9._-]{1,80}$/;
// The only shape /vault will store: the desk's AES-GCM envelope. Anything else (a plain
// name map, say) is refused, so plaintext can never reach the cloud through this door.
const isEnvelope = (v) =>
  v && typeof v === "object" &&
  typeof v.salt === "string" && typeof v.iv === "string" && typeof v.ct === "string";

async function accessOk(request, env, p, m) {
  if (String(env.REQUIRE_ACCESS || "0") === "0") return true;
  if (await ownerAccess(request, env)) return true;
  /* The verified service token (CI, and update.mjs's /rev read) reads the build id and rings the
     push, nothing else; the push still needs its own key below. The vault stays the owner's: a
     leaked CI secret with the write key must not reach names or places. */
  return CI_ROUTES.has(m + " " + p) && ciAccess(request, env);
}
/* the pushes that INFORM the Desk (POST /push/send tags), each kept as KV inform:last for the banner */
const INFORM_TAGS = new Set(["folded", "fold-refused", "suite-red", "stock", "stmt"]);
const CI_ROUTES = new Set(["GET /rev", "POST /push/send", "POST /book/load", "POST /book/compact", "POST /book/derived", "POST /book/notes", "POST /book/pitr", "GET /book/window", "GET /book/readcheck", "GET /book/ledger", "GET /book/roster", "GET /book/statements"]);

/* THE WRITE GATE. Reads stay open, by the owner's standing decision; writes
 * do not have to. A caller must present X-Salt-Key matching the SALT_WRITE_KEY secret, and
 * the phone holds that key in localStorage after being asked for it once.
 *
 * THE SECRET IS SET, SO THE GATE IS ARMED.
 * The dormant branch below stays, and must: with SALT_WRITE_KEY unset this returns true and
 * nothing changes, which is deliberate, because the desk that can send the header has to be
 * live on the phone BEFORE the gate starts demanding it, or the owner locks himself out of
 * his own queue. It binds again only if the secret is ever cleared and reinstated.
 *
 * WHAT IT IS AND IS NOT. It is a shared secret, so it stops a stranger with the URL writing
 * into the ledger, which is the exposure that matters: drain.mjs unions any POST into the
 * queue and the daily run folds it in as real rows. It is NOT protection against someone who
 * already has the key, and it is not Zero Trust. Reads are still world-readable on purpose.
 *
 * Compared over the whole string rather than with ===, so a wrong key cannot be found one
 * character at a time by timing. The length is not hidden; that is not worth the complexity
 * here, and a passphrase's length is not the secret. */
function writeOk(request, env) {
  const key = String(env.SALT_WRITE_KEY || "");
  if (!key) return true;
  const got = String(request.headers.get("X-Salt-Key") || "");
  return secretMatches(got, key);
}
function secretMatches(got, key) {
  if (!key || got.length !== key.length) return false;
  let diff = 0;
  for (let i = 0; i < key.length; i++) diff |= got.charCodeAt(i) ^ key.charCodeAt(i);
  return diff === 0;
}
const needsKey = () => json({ ok: false, error: "write key required", writeKey: true }, 401);

/* a Counter username (tools/stmt-crypto.mjs USERNAME_RE, the alphabet with nothing to misread) */
const STMT_USER_RE = /^[23456789abcdefghjkmnpqrstvwxyz]{4}-[23456789abcdefghjkmnpqrstvwxyz]{4}$/;
/* The Counter's keyed, internal read of the Desk build id, for its live statement gate.
 * Dispatched before the Access gate (a service binding carries no owner JWT); read-only,
 * and it accepts only the shared STMT_DESK_KEY.
 * ASKED FOR AN ACCOUNT (stmt/wire.js ACCOUNT), it says which road that account's statement takes and, on the cloud road, answers the statement itself,
 * built from the Book as it is read and sealed to that account's public key (src/stmt-live.js): `live`, `none`, or `refuse` and a word, and the
 * Counter then does what it always did. With X-Stmt-Head it answers the stamp and the road alone, for an open page's poll.
 * TOLD WHAT THE COUNTER HOLDS (X-Stmt-Have, the stamp and the day of the publish's copy), on the cloud road it builds nothing while that is level:
 * the stamp and the day are the answer, and the copy is served as quickly as it always was. A build costs the customer a read of the whole Book
 * (1.8 s on the first real open), so it is made only when something has moved. */
async function handleStmtRev(request, env, url, m, ctx) {
  if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
  if (!deskKeyOk(request, env)) return json({ ok: false, error: "desk key required" }, 401);
  try {
    const res = await env.ASSETS.fetch(new Request(new URL("/rev.json", url), { method: "GET" }));
    if (!res || !res.ok) return json({ ok: false, error: "no build manifest" }, 503);
    const rev = await res.json();
    if (!rev || typeof rev.id !== "string" || !/^[0-9a-f]{16}$/.test(rev.id))
      return json({ ok: false, error: "invalid build manifest" }, 503);
    /* S5f-4: with the Book as the source an approval moves no build id, so the stamp the Counter holds a live statement to is the build id AND the Book's revision (`<id>.<rev>`): a statement sealed at an older revision is withheld
       as updating until the next publish lands, as one sealed at an older build was. The Book not answering is a 503, never the plain id. */
    let id = rev.id;
    if (env.SALT_LEDGER && await sourceMode(env.SALT_LEDGER) === "book") {
      const u = carried(request, ACCOUNT), asked = STMT_USER_RE.test(u), now = new Date();
      /* the Book's revision is asked for beside the road: it is the stamp of every answer below but a statement built here, which carries its own read's */
      let stamp = versionToken(env.SALT_LEDGER).catch(() => null);
      const road = asked ? await stmtRoad(env.SALT_LEDGER) : null, served = !!road && servedLive(road, u), head = request.headers.get("X-Stmt-Head") === "1";
      const have = asked && !head ? request.headers.get("X-Stmt-Have") : null, at = have ? await stamp : null;
      const level = !!at && BOOK_TOKEN.test(at) && have === rev.id + "." + at.slice(5) + "|" + stmtDay(now);
      if (served && level) { console.log("stmt live: level"); return json({ ok: true, id: rev.id + "." + at.slice(5), road: "cloud", day: stmtDay(now), level: true }); }
      if (served && !head) {
        const t0 = Date.now(), a = await liveOf(env, (path) => fromBook(env.SALT_LEDGER, path), u, rev.id, now).catch((e) => { console.log("stmt live FAILED: " + faultWord(e)); return null; });
        if (a) {
          console.log("stmt live: " + (a.live ? "sealed" : a.none ? "none" : "refused, " + a.refuse) + ", " + (Date.now() - t0) + " ms");
          return json({ ok: true, id: rev.id + "." + a.rev, road: "cloud", day: stmtDay(now), ...(a.live ? { live: a.live } : a.none ? { none: true } : { refuse: a.refuse }) });
        }
        stamp = versionToken(env.SALT_LEDGER).catch(() => null);   /* the Book may have moved while the build was failing, and the copy is held to this */
      }
      if (asked && !head && road.mode === "shadow" && ctx && ctx.waitUntil) {
        const t0 = Date.now();
        ctx.waitUntil(liveOf(env, (path) => fromBook(env.SALT_LEDGER, path), u, rev.id, now)
          .then((a) => console.log("stmt live, shadow: " + (level ? "level, " : "") + (a.live ? "sealed" : a.none ? "none" : "refused, " + a.refuse) + ", " + (Date.now() - t0) + " ms"))
          .catch((e) => console.log("stmt live, shadow, FAILED: " + faultWord(e))));
      }
      const token = await stamp;
      if (!token || !BOOK_TOKEN.test(token)) return json({ ok: false, error: "the Book did not say its revision" }, 503);
      id = rev.id + "." + token.slice(5);
      if (served) return json({ ok: true, id, road: "cloud", day: stmtDay(now), ...(head ? {} : { refuse: "fault" }) });
    }
    return json({ ok: true, id });
  } catch (e) {
    return json({ ok: false, error: "no build manifest" }, 503);
  }
}

/* A CAPABILITY, NOT A CREDENTIAL, AND IT OPENS ONE DOOR.
 *
 * CI needs to wake the phone after a fold and nothing else. Handing it SALT_WRITE_KEY would
 * have given a notification step the right to write the queue, replace the vault and approve
 * drafts, which is the whole ledger, to save minting one more secret. A GitHub Actions secret
 * is readable by anyone who can land a workflow in the repo, so the blast radius of the wrong
 * key here is not theoretical.
 *
 * So /push/send accepts EITHER the write key, which the phone already holds, OR this one,
 * which can do nothing else at all. Everything else under /push still needs the write key.
 * If SALT_PUSH_KEY is unset this returns false and the write key remains the only way in,
 * which is the same fail-safe shape writeOk has. */
function pushKeyOk(request, env) {
  const key = String(env.SALT_PUSH_KEY || "");
  if (!key) return false;
  const got = String(request.headers.get("X-Push-Key") || "");
  if (got.length !== key.length) return false;
  let diff = 0;
  for (let i = 0; i < key.length; i++) diff |= got.charCodeAt(i) ^ key.charCodeAt(i);
  return diff === 0;
}

/* the Book's own key, or the owner's write key; each only when its secret is set */
function bookKeyOk(request, env) {
  const wk = String(env.SALT_WRITE_KEY || ""), bk = String(env.SALT_BOOK_KEY || "");
  return !!((wk && secretMatches(String(request.headers.get("X-Salt-Key") || ""), wk))
    || (bk && secretMatches(String(request.headers.get("X-Book-Key") || ""), bk)));
}

/* S2c: THE RECOVERY TEST. POST /book/pitr reaches the TEST object (PITR_NAME) and no other: the name is fixed here, and the object
   refuses a recovery verb unless its own id is that name's. GET /book/window READS the live Book: whether its history is in reach.
   `restart` aborts the test object, which kills its own answer, so that one verb's lost answer is the expected one. */
async function handleBookPitr(request, env, m, p) {
  const want = p === "/book/pitr" ? "POST" : "GET";
  if (m !== want) return json({ ok: false, error: "method not allowed" }, 405);
  if (!bookKeyOk(request, env)) return needsKey();
  if (!env.BOOK) return json({ ok: false, error: "the Book is not bound" }, 503);
  if (p === "/book/window") return env.BOOK.get(env.BOOK.idFromName(BOOK_NAME)).fetch(new Request("https://book/window"));
  const text = await request.text();
  if (text.length > MAX_LOAD_BYTES) return json({ ok: false, error: "the load is too large" }, 413);
  let verb = "";
  try { verb = String(JSON.parse(text).verb || ""); } catch (e) { return json({ ok: false, error: "not JSON" }, 400); }
  try { return await env.BOOK.get(env.BOOK.idFromName(PITR_NAME)).fetch(new Request("https://book/pitr", { method: "POST", body: text })); }
  catch (e) {
    if (verb === "restart") return json({ ok: true, restarted: true });
    return json({ ok: false, error: "the test object did not answer" }, 502);
  }
}

/* THE BOOK AS A BOOK FILE, for the second publish (tools/book-source.mjs). The Book's BASE (git's book as of the latest load, or with ?view=1 the base with the open entries replayed) put back in the
   shape of ledger/book.json, with the derived documents beside it, and the Book's version, revision and load moment. It carries the whole ledger, cost and margin included, so it has the two locks of the load and
   the readcheck (Access, the CI service token, and the Book's own key) and the caller must never print the body: the chain's step says counts and codes only. Read only; nothing is written. */
async function handleBookLedger(request, env, m, url) {
  if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
  if (!bookKeyOk(request, env)) return needsKey();
  if (!env.BOOK) return json({ ok: false, error: "the Book is not bound" }, 503);
  try {
    const stub = env.BOOK.get(env.BOOK.idFromName(BOOK_NAME)), view = url && url.searchParams.get("view") === "1";
    const r = await stub.fetch(new Request("https://book/read" + (view ? "" : "?base=1")));
    if (!r.ok) return json({ ok: false, error: "the Book did not answer" }, 503);
    const res = await r.json();
    if (!res || !res.ok) return json({ ok: false, error: "the Book did not answer" }, 503);
    const a = await (await stub.fetch(new Request("https://book/at"))).json().catch(() => ({}));
    const { book, derived } = unshape(res);
    /* S5f-6: the rids the tap booked (every entry not taken back), so the export writes a note behind those rows and not behind a row git's fold wrote years ago with none */
    let tapped = [];
    try { const ev = await (await stub.fetch(new Request("https://book/events?all=1"))).json(); tapped = ((ev && ev.entries) || []).filter((e) => !e.voided_at).flatMap((e) => (Array.isArray(e.rids) ? e.rids : [])); } catch (e) { tapped = []; }
    return json({ ok: true, v: res.v, stamped: res.stamped, at: res.at, rev: Number.isInteger(a && a.rev) ? a.rev : null, view, booked: Array.isArray(a && a.booked) ? a.booked.length : 0, tapped, book, derived });
  } catch (e) { return json({ ok: false, error: String((e && e.message) || e).slice(0, 200) }, 500); }
}

/* EVERY ACCOUNT'S STATEMENT, SEALED, AT ONE MOMENT, for the publish's comparison (tools/stmt-compare.mjs, docs/plan-statement-on-read.md):
   `at` is the moment the documents are built for, within ten minutes of this Worker's clock. The same two locks as the ledger. What it answers is
   sealed to each account and opens with STMT_KEY alone, so neither the token nor the Book's key reads a figure here. Read only. */
async function handleBookStatements(request, env, m, url) {
  if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
  if (!bookKeyOk(request, env)) return needsKey();
  if (!env.SALT_LEDGER || !env.SALT_QUEUE) return json({ ok: false, error: "the stores are not bound" }, 503);   /* the Book is fromBook's to reach, as every reader's */
  const at = new Date(String(url.searchParams.get("at") || ""));
  if (!Number.isFinite(at.getTime()) || Math.abs(at.getTime() - Date.now()) > 600000) return json({ ok: false, error: "at is a moment within ten minutes of now" }, 400);
  try {
    if (await sourceMode(env.SALT_LEDGER) !== "book") return json({ ok: false, error: "the Book is not the source of the ledger" }, 409);
    const res = await env.ASSETS.fetch(new Request(new URL("/rev.json", url), { method: "GET" })), rev = res && res.ok ? await res.json() : null;
    if (!rev || typeof rev.id !== "string" || !/^[0-9a-f]{16}$/.test(rev.id)) return json({ ok: false, error: "no build manifest" }, 503);
    const t0 = Date.now(), road = await stmtRoad(env.SALT_LEDGER), a = await allLive(env, (path) => fromBook(env.SALT_LEDGER, path), rev.id, at);
    return json({ ok: true, road: road.mode, only: road.only, ms: Date.now() - t0, ...a });
  } catch (e) { return json({ ok: false, error: faultWord(e) }, 503); }   /* the chain prints it: never a store's own text */
}

/* S5 (the roster road): WHAT THE BOOK'S ROSTER AND RENAME ENTRIES DID TO THE FILES GIT HOLDS BESIDE THE BOOK, for tools/roster-export.mjs: every entry after `after` (a booking order) that carried
   effects, as the Book applied them (codes, kinds and the re-key pairs, never a row, a figure or a place), with the highest booking order the Book holds, so a quiet run can still move its watermark. The same two locks as the
   ledger; read only. A voided entry is left out, and `voids` counts them. */
/* THE BOOK'S REVISION for /rev, and THE BOOK FOR THE PAGE. Both only with the D1 flag book_page on (shipped off): off, /rev answers the build manifest alone and /book/page 404s, so a desk reads what was baked into
   it. The page is behind Access and the write key (the whole ledger, cost and margin included), the answer is never cached (sw.js keeps /book out of its cache too). */
async function bookRevOf(env) {
  try {
    if (!env.BOOK || !env.SALT_LEDGER || await pageMode(env.SALT_LEDGER) !== "on") return null;
    const a = await (await env.BOOK.get(env.BOOK.idFromName(BOOK_NAME)).fetch(new Request("https://book/revno"))).json();
    return a && a.ok !== false && Number.isInteger(a.rev) ? a.rev : null;
  } catch (e) { return null; }
}
async function handleBookPage(env, m) {
  if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
  if (!env.BOOK || !env.SALT_LEDGER) return json({ ok: false, error: "the Book is not bound" }, 503);
  try {
    if (await pageMode(env.SALT_LEDGER) !== "on") return json({ ok: false, off: true, error: "the Book is not served to the page" }, 404);
    const stub = env.BOOK.get(env.BOOK.idFromName(BOOK_NAME));
    const a = await (await stub.fetch(new Request("https://book/revno"))).json().catch(() => ({}));   /* the revision first: a move between the two reads is a later revision to the page, never an earlier one */
    const r = await stub.fetch(new Request("https://book/read"));
    const out = r.ok ? servedBook(await r.json(), a && a.rev) : null;
    if (!out) return json({ ok: false, error: "the Book did not answer" }, 503);
    return json(out);
  } catch (e) { return json({ ok: false, error: String((e && e.message) || e).slice(0, 200) }, 500); }
}

async function handleBookRoster(request, env, m, url) {
  if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
  if (!bookKeyOk(request, env)) return needsKey();
  if (!env.BOOK) return json({ ok: false, error: "the Book is not bound" }, 503);
  const raw = url && url.searchParams.get("after"), after = raw == null || raw === "" ? 0 : Number(raw);
  if (!Number.isInteger(after) || after < 0) return json({ ok: false, error: "after is a booking order, a whole number" }, 400);
  try {
    const r = await env.BOOK.get(env.BOOK.idFromName(BOOK_NAME)).fetch(new Request("https://book/events?all=1"));
    const ev = r.ok ? await r.json() : null;
    if (!ev || !ev.ok || !Array.isArray(ev.entries)) return json({ ok: false, error: "the Book did not answer" }, 503);
    const events = ev.entries.filter((e) => e.effects && e.seq > after && !e.voided_at).map((e) => ({ seq: e.seq, draft_id: e.draft_id, effects: { renames: (e.effects.renames || []).map((x) => ({ from: x.from, to: x.to, pairs: x.pairs })), roster: e.effects.roster || [] }, folded: !!e.folded_at }));   /* a place (geo) stays in the Book: the export never reads it */
    return json({ ok: true, rev: ev.rev, at: ev.at, max: ev.entries.reduce((a, e) => Math.max(a, e.seq), 0), voids: ev.entries.filter((e) => e.effects && e.voided_at).length, events });
  } catch (e) { return json({ ok: false, error: String((e && e.message) || e).slice(0, 200) }, 500); }
}

/* THE READCHECK. The mirror's book against the Book's, read side by side, whatever the flag says: it answers whether the two
   agree (names of what differs, counts, the versions and the flag; never a row or a value, since the Actions log is public). The chain asks it
   after each load and goes red on a difference, so "the readers agree" is proved at every fold. The same two locks as the load. */
/* S5f-6: POST /book/derived and /book/notes, the chain's export step. The same two locks as the load, and only with the Book as the source (with git as the source the load is the only writer of what the Book holds). */
async function handleBookVerb(request, env, m, p) {
  if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);   /* S5f-6: the export step's verbs take POST alone */
  if (!bookKeyOk(request, env)) return needsKey();
  if (!env.BOOK || !env.SALT_LEDGER) return json({ ok: false, error: "the Book or the ledger is not bound" }, 503);
  if (await sourceMode(env.SALT_LEDGER) !== "book") return json({ ok: false, error: "the Book is not the source (D1 book_source reads d1): git's load is the only writer of what it holds" }, 409);
  const text = await request.text();
  if (text.length > MAX_LOAD_BYTES) return json({ ok: false, error: "too large" }, 413);
  const r = await env.BOOK.get(env.BOOK.idFromName(BOOK_NAME)).fetch(new Request("https://book/" + p.slice(6), { method: "POST", body: text }));
  return new Response(r.body, { status: r.status, headers: { "content-type": "application/json" } });
}

/* S5f-3: POST /book/compact. The same two locks as the load. `?dry=1` rehearses in either world; a real run needs the Book as the source (src/book-compact.js) and answers counts, never a row. */
async function handleBookCompact(request, env, m, url) {
  if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);   /* S5f-3: the compaction is POST only */
  if (!bookKeyOk(request, env)) return needsKey();   /* S5f-3: and keyed like the load */
  try {
    const r = await compactAndMark(env, { dry: url.searchParams.get("dry") === "1" });
    return json(r, r.status || (r.ok ? 200 : 409));
  } catch (e) { return json({ ok: false, error: String((e && e.message) || e).slice(0, 200) }, 500); }
}

async function handleBookReadcheck(request, env, m) {
  if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
  if (!bookKeyOk(request, env)) return needsKey();
  if (!env.BOOK || !env.SALT_LEDGER) return json({ ok: false, error: "the Book or the ledger is not bound" }, 503);
  bindBook(env.SALT_LEDGER, env.BOOK);
  try {
    const mirror = await withRefunds(env.SALT_LEDGER, await readMirror(env.SALT_LEDGER)), res = await bookDirect(env.SALT_LEDGER);
    const r = compareReads(mirror, res);
    /* S4c: an entry a tap booked that the Book's base can no longer take is left out of the view and counted as on its way; the readcheck names it so it is not quiet */
    let stuck = [], bookRev = null;
    try { const a = await (await env.BOOK.get(env.BOOK.idFromName(BOOK_NAME)).fetch(new Request("https://book/at"))).json(); stuck = a && Array.isArray(a.stuck) ? a.stuck : []; bookRev = a && Number.isInteger(a.rev) ? a.rev : null; } catch (e) { stuck = []; }
    r.differ = r.differ.concat(stuck.map((id) => "entry " + id + " (stuck: the base cannot take it)")); r.ok = r.ok && !stuck.length;
    /* S4d: an entry open for a draft that was rejected would show a sale he turned down, and one open for a draft still pending a row he has not approved (a batch and its void both failed); the net voids the first with the flag on, and this names both whatever the flag says */
    try {
      const ev = await (await env.BOOK.get(env.BOOK.idFromName(BOOK_NAME)).fetch(new Request("https://book/events"))).json();
      const ids = ev && Array.isArray(ev.ids) ? ev.ids : [];
      for (let i = 0; i < ids.length; i += 50) {
        const part = ids.slice(i, i + 50);
        const rs = await env.SALT_LEDGER.prepare("SELECT id,status FROM draft WHERE status IN ('rejected','pending') AND id IN (" + part.map((_, k) => "?" + (k + 1)).join(",") + ")").bind(...part).all();
        for (const x of rs.results || []) { r.differ.push("entry " + x.id + (x.status === "rejected" ? " (its draft was rejected)" : " (its draft is still pending)")); r.ok = false; }
      }
    } catch (e) { /* an object before S4a has no entries to name */ }
    /* S5a: WOULD COMPACTION HOLD? The Book's own view read as a new base, by the load's own path, thrown away: the view unchanged, no entry stuck, no row lost. Named here at every fold
       so the one write that matters at the flip has been rehearsed on every fold before it. A stuck entry is already named above. */
    let compact = null;
    try {
      const cp = await (await env.BOOK.get(env.BOOK.idFromName(BOOK_NAME)).fetch(new Request("https://book/compact?dry=1", { method: "POST" }))).json();
      if (cp && cp.ok) compact = { open: cp.compactable || cp.open || 0 };
      else if (cp && !cp.stuck) { r.differ.push("compaction would be refused (" + String(cp.error || "no answer").slice(0, 160) + ")"); r.ok = false; }
    } catch (e) { /* an object before S5a has no compaction to rehearse */ }
    /* S5f-7 (Fable's review): an entry taken back is right only after a rejection; one whose draft is not rejected is a sale the Book dropped that D1 still approves. Counted for the flip's gate (names never printed). */
    let voidedUnrejected = null;
    try {
      const ev = await (await env.BOOK.get(env.BOOK.idFromName(BOOK_NAME)).fetch(new Request("https://book/events?all=1"))).json();
      const ids = ((ev && ev.entries) || []).filter((e) => e.voided_at).map((e) => e.draft_id);
      voidedUnrejected = 0;
      for (let i = 0; i < ids.length; i += 50) {
        const part = ids.slice(i, i + 50);
        const rs = await env.SALT_LEDGER.prepare("SELECT COUNT(*) AS n FROM draft WHERE status<>'rejected' AND id IN (" + part.map((_, k) => "?" + (k + 1)).join(",") + ")").bind(...part).first();
        voidedUnrejected += Number((rs && rs.n) || 0);
      }
    } catch (e) { voidedUnrejected = null; }
    return json({ ok: r.ok, differ: r.differ, rows: r.rows || 0, version: mirror.version, bookVersion: res ? res.v : null, mode: await readMode(env.SALT_LEDGER), source: await sourceMode(env.SALT_LEDGER), bookRev, compact, voidedUnrejected });
  } catch (e) { return json({ ok: false, error: String((e && e.message) || e).slice(0, 200) }, 500); }
}

async function handleBookLoad(request, env, m, url) {
  if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
  if (!bookKeyOk(request, env)) return needsKey();
  if (!env.BOOK) return json({ ok: false, error: "the Book is not bound" }, 503);
  /* S5f-3: WITH THE BOOK AS THE SOURCE A LOAD IS AN IMPORT. A load replaces the base with git's book, which after the flip is only the last daily export: the chain's load, a replayed fold or a stray run would write
     yesterday over today's taps. So a load must say it is one (`?import=1`, tools/book-load.mjs --import), and the chain's own load is not an import. Read at every load, never cached. */
  if (env.SALT_LEDGER && await sourceMode(env.SALT_LEDGER) === "book" && !(url && url.searchParams.get("import") === "1"))
    return json({ ok: false, source: "book", error: "the Book is the source of the ledger, so a load must be an import (?import=1): nothing was loaded" }, 409);
  const text = await request.text();
  if (text.length > MAX_LOAD_BYTES) return json({ ok: false, error: "the load is too large" }, 413);
  /* S4a: the Book keeps the entries a tap booked (none until S4d) beside its base. D1's committed_at is the word on which of them this load's fold took, so the Worker
     names them to the Book as `folded`, and says whether the batch was nothing but entries (no other draft committed since the previous load), which is when the
     tap check also compares the stock documents. Below, a question that cannot be answered stops the load. */
  const book = env.BOOK.get(env.BOOK.idFromName(BOOK_NAME));
  let q = "";
  if (env.SALT_LEDGER) {
    /* FAIL CLOSED: an amendment entry mints nothing, so only D1's word closes it; a load that went ahead without that word would replay the amendment
       on a base that already carries it. With entries open and the question unanswerable, nothing is loaded (the step goes red, the Book trails, the readers read the mirror). */
    let ev = null;
    try { const r = await book.fetch(new Request("https://book/events")); ev = r.status === 404 ? null : await r.json(); if (r.status !== 404 && !(ev && ev.ok)) throw new Error("not ok"); }
    catch (e) { return json({ ok: false, error: "the Book did not say which entries are open, so it was not loaded" }, 503); }
    if (ev && Array.isArray(ev.ids) && ev.ids.length) {
      try {
        const folded = [];
        for (let i = 0; i < ev.ids.length; i += 50) {   /* D1 binds at most 100 a statement */
          const part = ev.ids.slice(i, i + 50);
          const done = await env.SALT_LEDGER.prepare("SELECT id FROM draft WHERE committed_at IS NOT NULL AND id IN (" + part.map((_, k) => "?" + (k + 1)).join(",") + ")").bind(...part).all();
          for (const r of done.results || []) folded.push(r.id);
        }
        const since = ev.at ? await env.SALT_LEDGER.prepare("SELECT id FROM draft WHERE committed_at IS NOT NULL AND committed_at > ?1").bind(ev.at).all() : null;
        const open = new Set(ev.ids), pure = !!since && (since.results || []).every((r) => open.has(r.id));
        q = "?folded=" + encodeURIComponent(folded.join(",")) + (pure ? "&pure=1" : "");
      } catch (e) { return json({ ok: false, error: "D1 did not say which open entries are committed, so the Book was not loaded" }, 503); }
    }
  }
  return book.fetch(new Request("https://book/load" + q, { method: "POST", body: text }));
}

/* THE DESK'S LIVE SOCKET. GET /live sits after the Access gate AND asks ownerAccess itself, whatever
   REQUIRE_ACCESS says, because a socket that holds the Desk open is the owner's alone and the CI token never reaches it (not in
   CI_ROUTES). An upgrade only, from the Desk's own origin (a WebSocket skips CORS, so Origin is the cross-site check). The Worker
   forwards to the object named LIVE_NAME; nothing of the caller's address reaches it. */
async function handleLive(request, env, url) {
  if (!await ownerAccess(request, env)) return json({ ok: false, error: "not authenticated" }, 401);
  if (String(request.headers.get("Upgrade") || "").toLowerCase() !== "websocket") return json({ ok: false, error: "a WebSocket upgrade is required" }, 426);
  if (request.headers.get("Origin") !== url.origin) return json({ ok: false, error: "foreign origin" }, 403);
  if (!env.BOOK) return json({ ok: false, error: "the Book is not bound" }, 503);
  return env.BOOK.get(env.BOOK.idFromName(LIVE_NAME)).fetch(new Request("https://book/live", request));
}

/* THE TELLS. One small helper: the kind "orders" or "drafts" (POST /tell) or "rev" with the build id (POST /rev) to the live object, under
   ctx.waitUntil where a ctx exists, else awaited, and every error swallowed: a tell is a nudge to open pages, the poll is the net. */
export function liveTell(env, ctx, k, id) {
  const job = (async () => {
    try {
      const rev = k === "rev";
      await env.BOOK.get(env.BOOK.idFromName(LIVE_NAME)).fetch(new Request("https://book/" + (rev ? "rev" : "tell"),
        { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(rev ? { id } : { k }) }));
    } catch (e) { /* the poll stands */ }
  })();
  if (ctx && typeof ctx.waitUntil === "function") { ctx.waitUntil(job); return undefined; }
  return job;
}
/* Salt Admin's open pages too, through the Counter (tellAdmin), never awaited by the pass */
function adminTold(env, ctx) {
  const job = tellAdmin(env).catch(() => false);
  if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(job);
  return job;
}
/* his yes filed for any of these drafts, still waiting, spent: a drafter pass's rows of his (draftedTold), or a new customer's row the vault's recovery drafted (idea 5) */
async function spendOwnFor(env, ctx, ids) {
  try {
    if (await ownYesOn(env.SALT_LEDGER)) for (let i = 0; i < ids.length; i += 50) {
      const part = ids.slice(i, i + 50), ph = part.map((_, j) => "?" + (j + 1)).join(",");
      const rs = await env.SALT_LEDGER.prepare("SELECT DISTINCT request FROM own_yes WHERE status='waiting' AND id IN (" + ph + ")").bind(...part).all();
      for (const r of rs.results || []) await spendOwnYes(env, ctx, r.request);
    }
  } catch (e) { console.log("own yes: " + String((e && e.message) || e)); }
}
/* a drafter pass that drafted or decided anything tells the open pages (drafts), and returns the pass untouched */
async function draftedTold(env, ctx, d) {
  /* his yes given at Send is spent by whichever pass made its rows */
  if (d && d.own && d.own.length) await spendOwnFor(env, ctx, d.own);
  try { if (d && (d.drafted > 0 || (d.approved && d.approved.length))) { await liveTell(env, ctx, "drafts"); adminTold(env, ctx); } } catch (e) { /* the poll stands */ }
  return d;
}

/* WAKE THE PHONE WHEN A ROW LANDS. The drafter reports how many it wrote; only a non-zero
   count is worth a banner. A refusal is NOT pushed: it needs a person at the laptop, not an
   interruption on a phone that cannot act on it, and it will be there in the panel when he
   next looks. Failures here are swallowed for the same reason the drafting is: a push service
   having a bad minute must never fail the write that triggered it. */
export async function pushIfDrafted(env, result) {
  try {
    /* S11: a row his own yes approved as it was drafted waits on nobody, so it wakes nobody */
    if (result && result.drafted - ((result.approved || []).length) > 0) {
      /* a row to approve is Salt Admin's to answer; the Desk is rung only when Admin could not be woken */
      const a = await wakeAdmin(env, { k: "approve" });
      if (!a.ok || !(a.sent > 0)) await sendPush(env, { tag: "approve", urgency: "high" });
    }
  } catch { /* a banner is not worth an error path */ }
}

/* S11 (D6): WHAT AN APPROVAL SETS GOING, whichever road approved it: the drafter spending his yes, or his tap
   under Approve. The stage is rung once, as a tap rings it; and a pending row an Accept queued moves its order on
   the site now (ackOnApproval), which is the moment D6 lets the customer be told. A fault is logged and the
   approval stands: the order is moved again by the next Accept, which finds the row approved. */
/* S6: one drain, off the request. Never throws, never awaited by the tap: the row waits in the Book and the minute cron is the net. */
/* ONE DRAIN AT A TIME in an isolate: a second call while one runs only asks it to look again, so the preapproval road's two afterApproval calls, a tap and a decide-many never run two passes at once. */
let draining = null, drainAgain = false;
export function outboxAfter(env, ctx) {
  /* a call while one runs asks it to look again, and is given the running job to wait on, so the extra look lives on every caller's waitUntil */
  if (draining) { drainAgain = true; if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(draining); return draining; }
  const job = (async () => {
    try {
      drainAgain = false;
      const r = await drainOutbox(env).catch((e) => ({ ok: false, why: String((e && e.message) || e) }));
      if (r && (r.ok === false || r.sent || r.dropped || r.stuck || r.markFailed)) console.log("outbox: " + JSON.stringify(r));
    } finally { draining = null; }
    /* the marker is cleared and the flag read with no await between them, so a call can never land in a gap: before it, it sets the flag this reads; after it, it starts a drain of its own */
    if (drainAgain) { drainAgain = false; await outboxAfter(env, ctx); }
  })().catch((e) => console.log("outbox FAILED: " + String((e && e.message) || e)));
  draining = job;
  if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(job);
  return job;
}
async function afterApproval(env, ctx, ids, hold = false) {
  if (!ids || !ids.length) return [];
  /* a batch of decisions (decide-many) holds the dispatch and sends one after its last row */
  if (!hold) stageOnApproval(env, ctx);
  const moved = [];
  for (const id of ids) {
    try {
      /* his approval spends the yes behind the row, whether it was marked as differing or never tested (a fault) */
      await env.SALT_LEDGER.prepare("UPDATE preapproval SET status='applied' WHERE draft_id=?1 AND status='differs'").bind(id).run();
      await env.SALT_LEDGER.prepare("UPDATE preapproval SET status='applied', draft_id=?1, decided_at=?2 WHERE entry_at=?1 AND status='waiting'").bind(id, new Date().toISOString()).run();
      const pre = await env.SALT_LEDGER.prepare("SELECT * FROM preapproval WHERE entry_at=?1 AND stage='ack' AND status='applied'").bind(id).first();
      if (pre) moved.push(Object.assign({ id }, await ackOnApproval(env, pre)));
    } catch (e) { console.log("after approval of " + id + ": " + String((e && e.message) || e)); }
  }
  /* a purchase approved with an expected day, or a correction of one, sets its book's restock date to the earliest day
     expected among the book's lots still to arrive. HERE, because every approval ends here whichever road then books the row (the tap, the minute net, the fold); the
     date is asked of the approval and never fails it (src/expected-day.js). Nothing clears it, and a date typed on Enter later stands. */
  await restockAfterApproval(env, ids, (why) => wantPublish(env, why));
  /* S6 (flag book_outbox, shipped off): a booked sale tells its order now, not at the next fold. After the batch of decide-many, not after each card. */
  if (!hold) outboxAfter(env, ctx);
  return moved;
}

/* THE LEDGER IS TOLD ON THE TAP. The reconcile is the one road that queues a site order's
   stages and it ran on the every-minute cron alone, so his acknowledgement sat for up to a
   minute before the row existed and he had to come back to Approve for it. It is the same call on
   the same road, run beside the answer rather than instead of it: the cron still runs every minute
   as the net, and the reconcile's own marks are what stop a stage being queued twice, so the two
   cannot double up whichever gets there first.
   IT DOES NOT WAKE HIM. This is his own tap, exactly as a row he typed is: the desk draws
   the row under Approve while he is looking at it. The drafter still runs, so the row is there. */
function reconcileOnTap(env, ctx, mirror) {
  if (!ctx || typeof ctx.waitUntil !== "function" || !env.STMT_SITE) return;
  ctx.waitUntil((async () => {
    try {
      /* the tap's one read of the mirror (bookOnce), the route's when it hands one down, shared by the
         reconcile, the desk pass and the drafter */
      mirror = mirror || (env.SALT_LEDGER ? bookOnce(env.SALT_LEDGER) : null);
      const rc = await reconcileOrders(env, undefined, mirror);
      console.log("orders reconcile (on the tap): " + JSON.stringify(rc));
      /* S11: and what the desk queues itself (cash taken at the counter), in the same tail */
      const dp = await deskPass(env, new Date(), mirror);
      await afterApproval(env, ctx, dp.approved);
      if (rc.queued || dp.queued) await liveTell(env, ctx, "orders");
      if ((rc.queued || dp.queued) && env.SALT_LEDGER) { const d = await draftedTold(env, ctx, await runDrafter(env, { mirror })); console.log("drafter (on the tap): " + JSON.stringify(d)); await afterApproval(env, ctx, d.approved); }
    } catch (e) { console.log("orders reconcile (on the tap) FAILED: " + String((e && e.stack) || e)); }
  })());
}

/* THE ORDER PASS, the minute's order work in its order: one read of the site, the banner
   for what moved, the reconcile, the desk's own pass and what it approved, the tell to open desks, then the drafter and the banner for rows to
   approve. Run only through ordersOnce, by the minute's cron and by the Counter's nudge (/_internal/maker/nudge). */
/* `only`, from a nudge, names the orders to reconcile (with every order owing its pending row); null is the
   whole, the minute's. A nudge's pass logs how long each step took. */
export async function ordersPass(env, ctx, now = new Date(), mirror = null, only = null) {
  mirror = mirror || (env.SALT_LEDGER ? bookOnce(env.SALT_LEDGER) : null);
  const t0 = Date.now(), ms = {};
  /* fold 5.6: ONE READ OF THE SITE for the nudge and the reconcile together (tickRead), after the return
     leg so the owed orders are read as it left them. Failed or unread, each step asks for its own. */
  let read = null;
  try {
    read = await tickRead(env);
    if (!read.ok) console.log("orders read: " + JSON.stringify(read));
  } catch (e) { console.log("orders read FAILED: " + String((e && e.stack) || e)); }
  ms.read = Date.now() - t0;
  /* THE EVERY-MINUTE SCHEDULE exists for the order nudge. A customer order placed since the last
     pass wakes the phones that asked for orders, once. It runs BESIDE the reconcile, not before it,
     each in its own try, so neither waits on the other and a drafter failure still cannot swallow it */
  const banner = (async () => {
    try {
      const n = await nudgeOrders(env, read);
      if (!n.ok || n.newest || n.rung || n.held) console.log("orders nudge: " + JSON.stringify(n));
    } catch (e) { console.log("orders nudge FAILED: " + String((e && e.stack) || e)); }
    ms.banner = Date.now() - t0;
  })();
  /* and the stages the ledger has not been told about. The reconcile is the one place that queues
     them; each entry is named by the moment of its own stage, so two passes queue the same entry once.
     It drafts what it queued rather than waiting for the quarter-hour, because he is looking at Approve. */
  const work = (async () => {
  try {
    const rc = await reconcileOrders(env, read, mirror, only);
    ms.reconcile = Date.now() - t0;
    /* waiting is logged too: a stage held for its row was invisible for as long as it waited */
    if (!rc.ok || rc.queued || rc.unmapped || rc.waiting || rc.failed || rc.dropped || rc.retired) console.log("orders reconcile: " + JSON.stringify(rc));
    /* S11: and what the desk queued itself, beside it */
    const dp = await deskPass(env, now, mirror);
    if (dp.queued || dp.dropped || dp.approved) console.log("orders desk pass: " + JSON.stringify(dp));
    await afterApproval(env, ctx, dp.approved);
    ms.desk = Date.now() - t0;
    if (rc.queued || rc.dropped || dp.queued || dp.dropped) await liveTell(env, ctx, "orders");
    if (rc.queued || dp.queued) { const d = await draftedTold(env, ctx, await runDrafter(env, { mirror })); console.log("drafter (orders): " + JSON.stringify(d)); await pushIfDrafted(env, d); await afterApproval(env, ctx, d.approved); ms.drafter = Date.now() - t0; }
  } catch (e) { console.log("orders reconcile FAILED: " + String((e && e.stack) || e)); }
  })();
  await Promise.all([banner, work]);
  /* each figure is ms from the pass's start to that step's end */
  if (Array.isArray(only)) console.log("orders pass (nudge): " + JSON.stringify({ orders: only.length, ms }));
}
/* ONE PASS AT A TIME in an isolate, as the outbox's drain: a call while a pass runs only marks, and exactly one more pass runs when it ends,
   so a burst of nudges is two passes, never one each. A pass older than PASS_STALE_MS is let go and blocks nothing: a nudge's pass lives in
   its request's context, which the platform ends 30 s after the 202, and a pass cut off there never settles or clears its marker. The first
   pass takes the caller's clock and mirror; the one after reads afresh. */
export const PASS_STALE_MS = 30000;
/* how long the minute waits on a pass it did not start before it runs its own: a pass cut off with its request
   never settles, and the minute's later steps (re-dispatch, accounts, publish, the book net, the quarter-hour drafter) must not wait on it */
export const PASS_WAIT_MS = 20000;
let passing = null, passingAt = 0, passAgain = false, againOnly = null;
export const passRunning = () => !!passing && Date.now() - passingAt <= PASS_STALE_MS;
/* the orders a nudge names, of the order shape, at most 50; anything else (no body, an older Counter, a
   body too long or not that shape) is null, a whole pass. An empty list is a pass that reconciles nothing (a move that names no order). */
export const NUDGE_OID_RE = /^[0-9]{14}-[a-z0-9]{1,8}$/;
export function nudgeIds(text) {
  if (typeof text !== "string" || !text || text.length > 4096) return null;
  let b = null; try { b = JSON.parse(text); } catch (e) { return null; }
  if (!b || typeof b !== "object" || !Array.isArray(b.o) || b.o.length > 50 || !b.o.every((x) => typeof x === "string" && NUDGE_OID_RE.test(x))) return null;
  return [...new Set(b.o)];
}
/* what the pass after this one covers: a call naming orders adds them, a call for the whole (no list) makes it whole, and whole stays whole */
function passWant(only) {
  if (!passAgain) { passAgain = true; againOnly = Array.isArray(only) ? new Set(only) : null; return; }
  if (againOnly && Array.isArray(only)) for (const x of only) againOnly.add(x);
  else againOnly = null;
}
/* what the pass after the running one is to cover, read by the suite alone */
export const passNext = () => ({ again: passAgain, only: againOnly ? [...againOnly].sort() : null });
export function ordersOnce(env, ctx, opts = {}) {
  if (passing && Date.now() - passingAt > PASS_STALE_MS) passing = null;
  if (passing) { passWant(opts.only); if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(passing); return passing; }
  /* a want left by a pass let go as stale is carried into this one, so the orders it named are not lost (Fable's review of the build): whole
     stays whole, and named orders join this pass's own */
  let only = Array.isArray(opts.only) ? opts.only : null;
  if (passAgain) { if (!againOnly) only = null; else if (only) only = [...new Set([...only, ...againOnly])]; }
  const job = (async () => {
    try { passAgain = false; againOnly = null; await ordersPass(env, ctx, opts.now || new Date(), opts.mirror || null, only); }
    catch (e) { console.log("orders pass FAILED: " + String((e && e.stack) || e)); }
    finally { if (passing === job) passing = null; }   /* a pass let go as stale never clears the marker of the pass after it */
    /* the marker is cleared and the mark read with no await between them, so a call lands either before (its mark is read here) or after (it starts its own) */
    if (passAgain) { const only = againOnly ? [...againOnly] : null; passAgain = false; againOnly = null; await ordersOnce(env, ctx, { only }); }
  })();
  passing = job; passingAt = Date.now();
  if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(job);
  return job;
}

/* the three lists the Desk's own `offered` check reads, read the way it reads them: the queue, the pending drafts, every
   refusal (Counter Maker A2). A row with a correction on its way is not offered an offset. */
async function offsetHeld(env) {
  const parse = (rows) => (rows.results || []).map((row) => { try { return JSON.parse(row.entry); } catch (e) { return null; } }).filter(Boolean);
  const queued = (await (await handleQueueGet(env, true)).json()).queue || [];
  const pending = await env.SALT_LEDGER.prepare("SELECT entry FROM draft WHERE status='pending'").all();
  const refused = await env.SALT_LEDGER.prepare("SELECT entry FROM refused").all();
  return { queued, pending: parse(pending), refused: parse(refused) };
}
/* a lock on one row's offset, in the shared receipt table: taken before the held lists are read, let go after the draft exists.
   A lock older than a minute is a crashed request's and is taken over. */
async function offsetLock(db, rid) {
  const id = "offset-lock:" + rid, now = Date.now();
  await db.prepare("DELETE FROM maker_request WHERE id=?1 AND operation='offset-lock' AND CAST(entry AS INTEGER) < ?2").bind(id, now - 60000).run();
  const taken = await db.prepare("INSERT OR IGNORE INTO maker_request(id,operation,fingerprint,entry) VALUES (?1,'offset-lock','lock',?2)").bind(id, String(now)).run();
  return taken.meta.changes === 1;
}
async function offsetUnlock(db, rid) {
  await db.prepare("DELETE FROM maker_request WHERE id=?1 AND operation='offset-lock'").bind("offset-lock:" + rid).run();
}
const makerAppointmentKinds = Object.keys(POSITION_ENGINE.ADDID_APPOINTS);
function isMakerAppointment(entry, code = null) {
  const payload = entry && entry.payload;
  return !!payload && payload.mode === "addid" && makerAppointmentKinds.includes(payload.kind)
    && typeof payload.code === "string" && (code === null || payload.code === code);
}
async function makerAppointmentEntries(env) {
  const queueResponse = await handleQueueGet(env, true);
  const queueResult = await queueResponse.json();
  if (!queueResponse.ok || queueResult.ok !== true || !Array.isArray(queueResult.queue))
    throw new Error("The Desk queue could not be verified.");
  const pending = queueResult.queue.slice();
  const at = await wayBound(env.SALT_LEDGER);   /* S3: on its way to the book the readers read */
  const drafts = await env.SALT_LEDGER.prepare(
    "SELECT entry FROM draft WHERE " + unfolded(at) + " AND status IN ('pending','approved')").all();
  if (!Array.isArray(drafts.results)) throw new Error("The Desk drafts could not be verified.");
  for (const row of drafts.results) {
    const entry = JSON.parse(row.entry);
    if (!entry || typeof entry !== "object" || Array.isArray(entry))
      throw new Error("A pending Desk draft has an invalid shape.");
    pending.push(entry);
  }
  const requests = await env.SALT_LEDGER.prepare(`SELECT r.entry FROM maker_request r LEFT JOIN draft d ON d.id=r.id
    WHERE r.operation='appoint-existing' AND r.entry IS NOT NULL
      AND (d.id IS NULL OR ${unfolded(at, 'd.')} AND d.status IN ('pending','approved'))`).all();
  if (!Array.isArray(requests.results)) throw new Error("The appointment receipts could not be verified.");
  for (const row of requests.results) {
    const entry = JSON.parse(row.entry);
    if (!entry || typeof entry !== "object" || Array.isArray(entry))
      throw new Error("An appointment receipt has an invalid shape.");
    pending.push(entry);
  }
  const outbox = await env.SALT_LEDGER.prepare("SELECT entry FROM vault_outbox WHERE state='pending'").all();
  if (!Array.isArray(outbox.results)) throw new Error("The encrypted-input outbox could not be verified.");
  for (const row of outbox.results) {
    const entry = JSON.parse(row.entry);
    if (!entry || typeof entry !== "object" || Array.isArray(entry))
      throw new Error("An encrypted-input outbox entry has an invalid shape.");
    pending.push(entry);
  }
  return pending;
}
function makerAppointmentCandidates(book, parties, pending) {
  const state = book.state || {};
  const departed = new Set(((state.PEOPLE && state.PEOPLE.departed) || []).map((person) => person && person.id));
  const banned = new Set(((state.PEOPLE && state.PEOPLE.banned) || [])
    .filter((person) => person && !person.lifted).map((person) => person.id));
  const suppliers = new Set((book.purchases || []).map((row) => row && row.supplier));
  const appointments = new Set(pending.filter((entry) => isMakerAppointment(entry)).map((entry) => entry.payload.code));
  return parties.filter((code) => {
    if (typeof code !== "string" || POSITION_ENGINE.isBucket(code)
      || suppliers.has(code) || departed.has(code) || banned.has(code)
      || appointments.has(code)) return false;
    return makerAppointmentKinds.some((kind) => {
      const plan = POSITION_ENGINE.addIdPlan(code, kind, state.roster || [], state.associates || []);
      return plan.known && plan.elevate && !plan.already && !!plan.resell;
    });
  }).sort();
}
/* the moves on their way to the book's sales, for an order of several books read as it will stand: every entry drafted and
   waiting (pending, or approved and not folded), then every amendment still in the queue that no draft holds yet, read by its own id. Once each. `queued` is the queue's
   answer where the caller has already asked for it. */
async function makerHeldMoves(env, at, queued = handleQueueGet(env, true)) {
  queued.catch(() => {});   /* awaited below, where it still throws; a refusal of the drafts first leaves none unheard */
  const waiting = await env.SALT_LEDGER.prepare("SELECT entry FROM draft WHERE " + unfolded(at === undefined ? await wayBound(env.SALT_LEDGER) : at) + " AND status IN ('pending','approved')").all();
  const out = (waiting.results || []).map((row) => { try { return JSON.parse(row.entry); } catch (e) { return null; } }).filter(Boolean);
  const seen = new Set(out.map((e) => e.at));
  const moves = ((await (await queued).json()).queue || []).filter((e) => e && !seen.has(e.at) && e.payload && e.payload.mode === "amend");
  const drafted = await draftedOf(env.SALT_LEDGER, moves.map((e) => e.at));   /* one question for them all */
  return out.concat(moves.filter((e) => !drafted.has(e.at)));
}
/* plan 4: WHAT AN UNDO ON A ROW ANSWERS TO, read once for the History and again when the undo is sent: the moves waiting on the book's sales,
   the money on its way to the row (rowRoom's `on`), and the site order whose row it is, any but a declined or cancelled one, by its key.
   A site that cannot be read is said, and nothing is undone meanwhile. */
async function undoContext(env, book, rid) {
  const held = await makerHeldMoves(env, boundOf(book));
  const found = (book.sales || []).find((s) => s && s.rid === rid);
  let onWay = 0, order = null, siteError = false;
  if (found) {
    const room = await rowRoom(env.SALT_LEDGER, "SELL", undefined, async () => book);
    const reading = room(POSITION_ENGINE.ovKey(found), { at: "", payload: { rid } });
    onWay = reading ? reading.on : 0;
    const listed = await listOrders(env, true);
    if (!listed.ok) siteError = true;
    else {
      const key = POSITION_ENGINE.ovKey(found);
      const ix = rowIndex(book.sales);   /* item 3A: an order's row by its rid first */
      const hits = listed.orders.filter((o) => o && !["declined", "cancelled"].includes(o.status) && rowFor(o, ix).k === key);
      if (hits.length > 1) siteError = true; else order = hits[0] || null;
    }
  }
  return { held, onWay, order, siteError };
}
async function handleInternalMaker(request, env, ctx, p, m, gateHeld = false, offsetLocked = false) {
  if (p !== "/_internal/maker/drafts" && p !== "/_internal/maker/inputs" && p !== "/_internal/maker/inputs/stock-count"
    && p !== "/_internal/maker/queue"
    && p !== "/_internal/maker/vault" && p !== "/_internal/maker/vault/addr" && p !== "/_internal/maker/vault/pair"
    && p !== "/_internal/maker/geo/expand"
    && p !== "/_internal/maker/trade-cover" && p !== "/_internal/maker/trade-reading" && p !== "/_internal/maker/trip-split" && p !== "/_internal/maker/undo"
    && p !== "/_internal/maker/stock" && p !== "/_internal/maker/nudge" && p !== "/_internal/maker/expected"
    && p !== "/_internal/maker/threads" && p !== "/_internal/maker/bulletin"
    && p !== "/_internal/maker/claims" && p !== "/_internal/maker/vault/key"
    && p !== "/_internal/maker/backups"
    && !/^\/_internal\/maker\/backup\/(backup|bookexport|orderexport)\/[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(p)
    && !/^\/_internal\/maker\/slips\/[a-z0-9]{4}-[a-z0-9]{4}\/[0-9a-f]{32}$/.test(p)
    && !/^\/_internal\/maker\/fixture-claims\/0000-000[0-2]\/a[0-9]{14}-[a-z0-9]{1,8}\/preview$/.test(p)
    && !/^\/_internal\/maker\/claims\/[a-z0-9]{4}-[a-z0-9]{4}\/a[0-9]{14}-[a-z0-9]{1,8}\/(preview|received|notfound)$/.test(p)
    && !/^\/_internal\/maker\/threads\/[a-z0-9]{4}-[a-z0-9]{4}$/.test(p)
    && !/^\/_internal\/maker\/inputs\/(sale|purchase|tier-set|partner|edit|house-sizes|hush|targets|plan|loan|repay|gift|nonrev|redeem|add-id|appoint-existing|amend-id|place|ledger-amend|trip-pay|trip-join)$/.test(p)
    && !OWN_READ_RE.test(p)
    && !/^\/_internal\/maker\/drafts\/[^/]+\/(approve|reject)$/.test(p) && p !== "/_internal/maker/drafts/decide-many"
    && !/^\/_internal\/maker\/queue\/[^/]+\/withdraw$/.test(p)
    && p !== "/_internal/maker/order-again" && p !== "/_internal/maker/words" && p !== "/_internal/maker/fixture-check"
    && p !== "/_internal/maker/offsets" && p !== "/_internal/maker/inputs/offset" && p !== "/_internal/maker/ledger"
    && !/^\/_internal\/maker\/reward\/[A-Za-z0-9%._-]{3,160}$/.test(p)
    && !/^\/_internal\/maker\/customer-reading\/[A-Za-z0-9%._-]{3,160}$/.test(p)
    && !/^\/_internal\/maker\/(reward-of|customer-of)\/[A-Z][A-Z0-9-]{2,24}$/.test(p)
    && p !== "/_internal/maker/turned"
    && p !== "/_internal/maker/week"
    && p !== "/_internal/maker/margins"
    && p !== "/_internal/maker/cash"
    && p !== "/_internal/maker/audience"
    && p !== "/_internal/maker/vendors" && !/^\/_internal\/maker\/vendor-of\/[A-Z][A-Z0-9-]{2,24}$/.test(p)
    && !/^\/_internal\/maker\/drift-preview\/[A-Z][A-Z0-9-]{2,24}\/[a-z]{2,12}\/-?[0-9]{1,3}$/.test(p)
    && !/^\/_internal\/maker\/orders\/[0-9]{14}-[a-z0-9]{1,8}\/(preview|accept|offer|withdraw|handed|cash|handpaid|received|again|amend|notfound|move|restate|lower|take|hold)$/.test(p))
    return json({ ok: false, error: "not found" }, 404);
  if (!env.COUNTER_MAKER_KEY) return json({ ok: false, error: "Counter maker bridge is not configured" }, 503);
  if (!makerKeyMatches(request, env)) return json({ ok: false, error: "not found" }, 404);
  /* the admin code the call names beside the key, filed below wherever "Counter Admin" was;
     "Counter Admin" where it names none */
  const actor = makerBy(request);
  /* THE COUNTER'S NUDGE, a customer's move recorded. Answered at once, the order pass runs behind on the
     one-at-a-time road the minute's cron takes, and the minute stays the net. The body names the orders
     moved ({o: [ids]}, read bounded, ids of the order shape alone), and the pass reconciles those and every order owing its pending row; a body
     missing or not that shape (an older Counter) is a whole pass */
  if (p === "/_internal/maker/nudge") {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    ordersOnce(env, ctx, { only: nudgeIds(await request.text().catch(() => "")) });
    return json({ ok: true }, 202);
  }
  if (p === "/_internal/maker/queue") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    const result = await makerQueueReview(env);
    return json(result, result.ok ? 200 : result.status || 503);
  }
  const queueWithdrawal = /^\/_internal\/maker\/queue\/([^/]+)\/withdraw$/.exec(p);
  if (queueWithdrawal) {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    let id;
    try { id = decodeURIComponent(queueWithdrawal[1]); }
    catch { return json({ ok: false, error: "The entry timestamp is invalid." }, 400); }
    return withdrawMakerQueueEntry(request, env, id);
  }
  if (p === "/_internal/maker/vault/key") return handleVaultKey(env, m);
  /* Salt Admin's Backup check, the copies kept and one fetched still sealed (src/backup.js); nothing here opens or writes one */
  if (p === "/_internal/maker/backups") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    const result = await backupList(env);
    return json(result, result.ok ? 200 : result.status || 503);
  }
  const sealedCopy = /^\/_internal\/maker\/backup\/(backup|bookexport|orderexport)\/([0-9]{4}-[0-9]{2}-[0-9]{2})$/.exec(p);
  if (sealedCopy) {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    return backupFetch(env, sealedCopy[1], sealedCopy[2]);
  }
  if (p === "/_internal/maker/claims") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    const result = await listClaims(env, true);
    return json(result, result.ok ? 200 : 503);
  }
  const slip = /^\/_internal\/maker\/slips\/([a-z0-9]{4}-[a-z0-9]{4})\/([0-9a-f]{32})$/.exec(p);
  if (slip) {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    const result = await slipRelay(env, slip[1], slip[2]);
    return json(result, result.ok ? 200 : (result.status || 502));
  }
  const example = /^\/_internal\/maker\/fixture-claims\/(0000-000[0-2])\/(a[0-9]{14}-[a-z0-9]{1,8})\/preview$/.exec(p);
  const claim = /^\/_internal\/maker\/claims\/([a-z0-9]{4}-[a-z0-9]{4})\/(a[0-9]{14}-[a-z0-9]{1,8})\/(preview|received|notfound)$/.exec(p);
  if (example || claim) {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    let body;
    try {
      const raw = await request.text();
      if (raw.length > 1048576) return json({ ok: false, error: "request is too large" }, 413);
      body = JSON.parse(raw);
    } catch { return json({ ok: false, error: "send JSON" }, 400); }
    if (!body || typeof body !== "object" || Array.isArray(body))
      return json({ ok: false, error: "send a JSON object" }, 400);
    let result;
    if (example) result = await fixtureClaimPreview(body, example[1], example[2], body.generation);
    else {
      if (/^0000-000[0-2]$/.test(claim[1]))
        return json({ ok: false, error: "Acceptance claims cannot use the real ledger." }, 409);
      const found = await findClaim(env, claim[2]);
      if (!found.ok) return json(found, found.status || 503);
      if (found.claim.u !== claim[1]) return json({ ok: false, error: "no such claim" }, 404);
      /* a Counter retry after a lost answer finds the verdict already given and books nothing */
      if (claim[3] !== "preview" && found.claim.state === claim[3])
        return json({ ok: true, again: true, claim: found.claim, rows: [], approved: [] });
      if (claim[3] === "preview") {
        result = await claimPreview(env, claim[2]);
        delete result.own;
      } else if (claim[3] === "notfound") result = await notFoundClaim(env, claim[2], body, actor);
      else {
        result = await claimReceived(env, claim[2], body, actor);
        if (result.approved?.length) await afterApproval(env, ctx, result.approved);
      }
    }
    return json(result, result.ok ? 200 : (result.status || 502));
  }
  if (p === "/_internal/maker/threads") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    const result = await listThreads(env, true);
    return json(result, result.ok ? 200 : 503);
  }
  const thread = /^\/_internal\/maker\/threads\/([a-z0-9]{4}-[a-z0-9]{4})$/.exec(p);
  if (thread || p === "/_internal/maker/bulletin") {
    if (!thread && m === "GET") {
      const result = await bulletinRelay(env, "GET");
      return json(result, result.ok ? 200 : (result.status || 502));
    }
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    let body;
    try {
      const text = await request.text();
      if (text.length > 4096) return json({ ok: false, error: "request is too large" }, 413);
      body = JSON.parse(text);
    } catch { return json({ ok: false, error: "send JSON" }, 400); }
    const fault = makerCommunicationFault(thread ? "thread" : "bulletin", body);
    if (fault) return json({ ok: false, error: fault }, 400);
    const result = thread ? await threadRelay(env, thread[1], body, actor)
      : await bulletinRelay(env, "POST", { lines: body.lines, mode: "run" });
    return json(result, result.ok ? 200 : (result.status || 502));
  }
  /* HIS RESTOCK DAY FROM SALT ADMIN, the Desk's own POST /expected by the maker's road:
     the book and the day alone, checked and relayed by setExpected, the one copy both roads call */
  if (p === "/_internal/maker/expected") {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    let body;
    try {
      const text = await request.text();
      if (text.length > 4096) return json({ ok: false, error: "request is too large" }, 413);
      body = JSON.parse(text);
    } catch { return json({ ok: false, error: "send JSON" }, 400); }
    const keys = body && typeof body === "object" && !Array.isArray(body) ? Object.keys(body) : [];
    if (keys.length !== 2 || !keys.includes("product") || !keys.includes("on")) return json({ ok: false, error: "Send only the book and the day." }, 400);
    const r = await setExpected(env, body);
    return json(r.body, r.status);
  }
  if (p === "/_internal/maker/inputs/offset" && m === "POST" && !offsetLocked && env.SALT_LEDGER) {
    /* one offset a row at a time, the held lists read after the lock is taken: two taps under different request ids cannot both queue */
    const retained = request.clone();
    let rid = null;
    try { rid = (await request.clone().json()).rid; } catch (e) { rid = null; }
    if (typeof rid === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(rid)) {
      if (!await offsetLock(env.SALT_LEDGER, rid))
        return json({ ok: false, error: "Another offset on this row is being recorded. Retry in a moment." }, 409);
      try { return await handleInternalMaker(retained, env, ctx, p, m, gateHeld, true); }
      finally { await offsetUnlock(env.SALT_LEDGER, rid); }
    }
  }
  if (!gateHeld && m === "POST" && /^\/_internal\/maker\/inputs\/(add-id|amend-id|place)$/.test(p))
    return vaultWriteResponse(env, () => handleInternalMaker(request, env, ctx, p, m, true));
  if (p === "/_internal/maker/vault/pair") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    return handleVaultPair(request, env, m);
  }
  if (p === "/_internal/maker/geo/expand") {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    return handleGeoExpand(request);
  }
  if (p === "/_internal/maker/vault" || p === "/_internal/maker/vault/addr") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    if (env.VAULT_STORE === "pair") {
      const pair = await readVaultPair(env.SALT_LEDGER);
      return pair.ok ? json({ ok: true, vault: p.endsWith("/addr") ? pair.places : pair.names,
        revision: pair.revision, updated: pair.updated }) : json(pair, pair.status);
    }
    if (!env.SALT_QUEUE) return json({ ok: false, error: "the Desk vault store is required" }, 503);
    const key = p.endsWith("/addr") ? AKEY : VKEY;
    const raw = await env.SALT_QUEUE.get(key);
    if (!raw) return json({ ok: true, vault: null });
    let stored;
    try { stored = JSON.parse(raw); } catch (error) {
      return json({ ok: false, error: "the encrypted vault record is unreadable" }, 503);
    }
    const vault = key === VKEY ? stored.vault : stored.vault;
    return vault == null || isSealed(vault)
      ? json({ ok: true, vault: vault || null })
      : json({ ok: false, error: "the encrypted vault record has an invalid envelope" }, 503);
  }
  if (p === "/_internal/maker/inputs") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    if (!env.SALT_LEDGER) return json({ ok: false, error: "the Desk mirror is required" }, 503);
    const book = await withRefunds(env.SALT_LEDGER, await readBook(env.SALT_LEDGER));   /* S5f-5: the catalogue lists the open refunds for Salt Admin's refund card */
    if (!book.version) return json({ ok: false, error: "the mirror is being seeded" }, 503);
    let registrations = [];
    if (env.VAULT_STORE === "pair") {
      try { registrations = await readVaultRegistrations(env.SALT_LEDGER); }
      catch (error) { return json({ ok: false, error: "Confirmed Add IDs could not be verified against the vault receipts and outbox." }, 503); }
    }
    const catalog = makerInputCatalog(book, await hushGet(env.SALT_QUEUE), await reservedInputs(env.SALT_LEDGER, book), registrations);
    if (catalog.error) return json({ ok: false, error: catalog.error }, 503);
    try {
      catalog.appointmentCustomers = makerAppointmentCandidates(book, catalog.parties, await makerAppointmentEntries(env));
      catalog.appointmentKinds = makerAppointmentKinds.map((kind) => ({
        kind, stream: POSITION_ENGINE.ADDID_APPOINTS[kind]
      }));
    } catch (error) {
      /* the appointment list alone is withheld: an unreadable queue key must not blank the trade catalogue */
      catalog.appointmentCustomers = [];
      catalog.appointmentKinds = [];
      catalog.appointmentNotice = "Appointments are unavailable until the Desk queue can be read.";
    }
    return json({ ok: true, products: Object.keys(book.state.PRODUCTS || {}).filter((product) => !book.state.PRODUCTS[product].retired),
      catalog, ...(await ownYesOn(env.SALT_LEDGER) ? { ownYes: true } : {}) });   /* item 1: Salt Admin reads his own entries before Send only while the switch is on */
  }
  if (p === "/_internal/maker/trade-cover") {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    if (!env.SALT_LEDGER) return json({ ok: false, error: "The Desk mirror is required." }, 503);
    let body;
    try { body = JSON.parse(await request.text()); }
    catch { return json({ ok: false, error: "send JSON" }, 400); }
    if (!body || typeof body !== "object" || Array.isArray(body)
      || Object.keys(body).some((key) => !["product", "party", "qty", "total", "stream"].includes(key))
      || typeof body.qty !== "number" || !Number.isFinite(body.qty) || body.qty <= 0 || body.qty > 1000000
      || typeof body.total !== "number" || !Number.isFinite(body.total) || body.total < 0 || body.total > 1000000)
      return json({ ok: false, error: "Choose a book, party, units and goods total for the cover reading." }, 400);
    const book = await readBook(env.SALT_LEDGER);
    if (!book.version) return json({ ok: false, error: "The mirror is being seeded." }, 503);
    return json({ ok: true, cover: makerCoverPlan(body, book, await reservedInputs(env.SALT_LEDGER, book)) });
  }
  if (p === "/_internal/maker/trade-reading") {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    if (!env.SALT_LEDGER) return json({ ok: false, error: "The Desk mirror is required." }, 503);
    let body;
    try { body = JSON.parse(await request.text()); }
    catch { return json({ ok: false, error: "send JSON" }, 400); }
    const book = await readBook(env.SALT_LEDGER);
    if (!book.version) return json({ ok: false, error: "The mirror is being seeded." }, 503);
    /* the lots drafted and not folded count, as the drafter's own COGS reads them: a purchase just sent is the latest */
    const reading = makerTradeReading(body, await withDraftLots(env.SALT_LEDGER, book));
    return reading.error ? json({ ok: false, error: reading.error }, 400) : json({ ok: true, reading });
  }
  const rwdAt = /^\/_internal\/maker\/reward\/([A-Za-z0-9%._-]{3,160})$/.exec(p);
  if (rwdAt) {
    /* his reading of the associate reward, for Salt Admin's order card: a read that writes nothing */
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    if (!env.SALT_LEDGER) return json({ ok: false, error: "The Desk mirror is required." }, 503);
    const book = await readBook(env.SALT_LEDGER);
    if (!book.version) return json({ ok: false, error: "The mirror is being seeded." }, 503);
    let key = null;
    try { key = decodeURIComponent(rwdAt[1]); } catch (e) { return json({ ok: false, error: "Name the order's row by its key." }, 400); }
    const reading = makerRewardReading(book, key);
    return reading.error && reading.associate === undefined ? json({ ok: false, error: reading.error }, 400) : json({ ok: true, reading });
  }
  const custAt = /^\/_internal\/maker\/customer-reading\/([A-Za-z0-9%._-]{3,160})$/.exec(p);
  if (custAt) {
    /* his reading of this customer (the loyalty unit and the suggested %), for Salt Admin's order card: a read that writes nothing */
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    if (!env.SALT_LEDGER) return json({ ok: false, error: "The Desk mirror is required." }, 503);
    const book = await readBook(env.SALT_LEDGER);
    if (!book.version) return json({ ok: false, error: "The mirror is being seeded." }, 503);
    let key = null;
    try { key = decodeURIComponent(custAt[1]); } catch (e) { return json({ ok: false, error: "Name the order's row by its key." }, 400); }
    const reading = makerCustomerReading(book, key, new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10));
    return reading.error ? json({ ok: false, error: reading.error }, 400) : json({ ok: true, reading });
  }
  const ofAt = /^\/_internal\/maker\/(reward-of|customer-of)\/([A-Z][A-Z0-9-]{2,24})$/.exec(p);
  if (ofAt) {
    /* the associate reward and This customer for an account's card, named by its roster code: reads that write nothing */
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    if (!env.SALT_LEDGER) return json({ ok: false, error: "The Desk mirror is required." }, 503);
    const book = await readBook(env.SALT_LEDGER);
    if (!book.version) return json({ ok: false, error: "The mirror is being seeded." }, 503);
    /* This customer carries the code's notes, so its read has the contact log (the Book's read holds it already; the mirror's road reads it, withContacts) */
    const reading = ofAt[1] === "reward-of" ? makerRewardReadingOf(book, ofAt[2])
      : makerCustomerReadingOf(await withContacts(env.SALT_LEDGER, book), ofAt[2], new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10));
    return reading.error && reading.associate === undefined && reading.customer === undefined ? json({ ok: false, error: reading.error }, 400) : json({ ok: true, reading });
  }
  const vendorAt = /^\/_internal\/maker\/vendor-of\/([A-Z][A-Z0-9-]{2,24})$/.exec(p);
  if (p === "/_internal/maker/vendors" || vendorAt) {
    /* the vendors' list and one vendor's page for Salt Admin, by owner code. The lots drafted and not yet approved ride as
       waiting (withDraftLots) and the contact log with them (withContacts); codes and figures only, a read that writes and prices nothing */
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    if (!env.SALT_LEDGER) return json({ ok: false, error: "The Desk mirror is required." }, 503);
    const book = await readBook(env.SALT_LEDGER);
    if (!book.version) return json({ ok: false, error: "The mirror is being seeded." }, 503);
    const read = await withContacts(env.SALT_LEDGER, await withDraftLots(env.SALT_LEDGER, book)), today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);
    const reading = vendorAt ? vendorReading(read, vendorAt[1], today) : vendorList(read, today);
    return reading.error ? json({ ok: false, error: reading.error }, 400) : json({ ok: true, reading });
  }
  if (p === "/_internal/maker/week") {
    /* THE WEEK for Salt Admin, eight weeks of each book and all, against his targets; read off the mirror, the
       Counter's turned-away cut and the targets in KV. Nothing is written and nothing is priced */
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    if (!env.SALT_LEDGER || !env.SALT_QUEUE) return json({ ok: false, error: "The Desk queue and mirror are required." }, 503);
    const book = await withRefunds(env.SALT_LEDGER, await readBook(env.SALT_LEDGER));   /* the refunds paid come off cash in */
    if (!book.version) return json({ ok: false, error: "The mirror is being seeded." }, 503);
    const today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);
    const since = new Date(Date.parse(today + "T00:00:00Z") - 63 * 86400000).toISOString().slice(0, 10);
    const [listed, targets] = await Promise.all([listTurned(env, since), targetsGet(env.SALT_QUEUE)]);
    /* the turned-away line says Not measured where the Counter cannot be read; the rest stands */
    const reading = makerWeek(book, listed.ok ? listed.rows : [], targets, today);
    if (reading.error) return json({ ok: false, error: reading.error }, 503);
    if (!listed.ok) reading.turnedUnread = true;
    return json({ ok: true, reading });
  }
  if (p === "/_internal/maker/margins") {
    /* what each sale made, and whether salt is due a count (src/margins.js); read off the Book and the approvals' own moments, writing nothing */
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    if (!env.SALT_LEDGER) return json({ ok: false, error: "The Desk mirror is required." }, 503);
    const [book, moments] = await Promise.all([readBook(env.SALT_LEDGER), readMoments(env.SALT_LEDGER)]);
    if (!book.version) return json({ ok: false, error: "The mirror is being seeded." }, 503);
    const reading = saleMargins(book, moments);
    return reading.error ? json({ ok: false, error: reading.error }, 503) : json({ ok: true, reading });
  }
  if (p === "/_internal/maker/cash") {
    /* THE 30-DAY CASH PLAN for Salt Admin, walked off the mirror, the Counter's open orders and his figures in KV.
       A planner: nothing is written, queued or priced */
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    if (!env.SALT_LEDGER || !env.SALT_QUEUE) return json({ ok: false, error: "The Desk queue and mirror are required." }, 503);
    const book = await withRefunds(env.SALT_LEDGER, await readBook(env.SALT_LEDGER));   /* refunds owed leave cash today, on either road */
    if (!book.version) return json({ ok: false, error: "The mirror is being seeded." }, 503);
    const today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);
    const [listed, plan] = await Promise.all([listOrders(env), planStoreGet(env.SALT_QUEUE)]);
    /* the open orders line is left out where the Counter cannot be read, and the reading says so */
    const reading = makerCash(book, listed.ok ? listed.orders : [], plan, today, !!listed.ok);
    return reading.error ? json({ ok: false, error: reading.error }, 503) : json({ ok: true, reading });
  }
  if (p === "/_internal/maker/audience") {
    /* who bought what and when last, codes and figures off the mirror, for Salt Admin's audiences; nothing is written */
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    if (!env.SALT_LEDGER) return json({ ok: false, error: "The Desk mirror is required." }, 503);
    const book = await readBook(env.SALT_LEDGER);
    if (!book.version) return json({ ok: false, error: "The mirror is being seeded." }, 503);
    const reading = makerAudience(book, new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10));
    return reading.error ? json({ ok: false, error: reading.error }, 503) : json({ ok: true, reading });
  }
  if (p === "/_internal/maker/turned") {
    /* turned-away demand and the pre-orders for Salt Admin, the last 30 days, read off the Counter's order book
       (cut there to codes and figures) and the mirror; nothing is written and nothing is priced */
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    if (!env.SALT_LEDGER) return json({ ok: false, error: "The Desk mirror is required." }, 503);
    const book = await readBook(env.SALT_LEDGER);
    if (!book.version) return json({ ok: false, error: "The mirror is being seeded." }, 503);
    const today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);
    const since = new Date(Date.parse(today + "T00:00:00Z") - 31 * 86400000).toISOString().slice(0, 10);
    const listed = await listTurned(env, since);
    if (!listed.ok) return json({ ok: false, error: listed.error }, 503);
    const reading = makerTurned(book, listed.rows, today);
    return reading.error ? json({ ok: false, error: reading.error }, 503) : json({ ok: true, reading });
  }
  const prevAt = /^\/_internal\/maker\/drift-preview\/([A-Z][A-Z0-9-]{2,24})\/([a-z]{2,12})\/(-?[0-9]{1,3})$/.exec(p);
  if (prevAt) {
    /* Their % shown live on Salt Admin before it goes to Approve, a whole % in steps of 5; a read that writes nothing */
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    const whole = +prevAt[3];
    /* any whole %, since a figure carried onto the band is not a step of 5; the range is the book's own and makerDriftPreview refuses past it */
    if (!Number.isInteger(whole) || whole < -100 || whole > 100) return json({ ok: false, error: "Choose a whole % from -100 to +100." }, 400);
    if (!env.SALT_LEDGER) return json({ ok: false, error: "The Desk mirror is required." }, 503);
    const book = await readBook(env.SALT_LEDGER);
    if (!book.version) return json({ ok: false, error: "The mirror is being seeded." }, 503);
    const preview = makerDriftPreview(book, prevAt[1], prevAt[2], whole / 100);
    return preview.error ? json({ ok: false, error: preview.error }, 400) : json({ ok: true, preview });
  }
  if (p === "/_internal/maker/offsets") {
    /* Counter Maker A2: what the Desk's autoOffsets would offer, derived here from the mirror and never priced (a read) */
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    if (!env.SALT_LEDGER || !env.SALT_QUEUE) return json({ ok: false, error: "the Desk queue and mirror are required" }, 503);
    const book = await readBook(env.SALT_LEDGER);
    if (!book.version) return json({ ok: false, error: "the mirror is being seeded" }, 503);
    let held;
    try { held = await offsetHeld(env); }
    catch (error) { return json({ ok: false, error: String(error && error.message || error) }, 503); }
    const listed = makerOffsetOffers(book, held);
    return listed.error ? json({ ok: false, error: listed.error }, 503) : json({ ok: true, version: book.version, offers: listed.offers });
  }
  if (p === "/_internal/maker/stock") {
    /* Salt Admin's glance reads each book's stock as the desk measured it (STOCK), by GET alone; nothing here measures */
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    if (!env.SALT_LEDGER) return json({ ok: false, error: "the Desk mirror is required" }, 503);
    const book = await readBook(env.SALT_LEDGER);
    const stock = makerStock(book);
    return stock.error ? json({ ok: false, error: stock.error }, 503) : json({ ok: true, version: book.version, ...stock });
  }
  if (p === "/_internal/maker/ledger") {
    /* Counter Admin's mini ledger: Open, Pending and the latest orders, read off the mirror and priced by nothing here */
    if (m !== "GET" && m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    if (!env.SALT_LEDGER) return json({ ok: false, error: "the Desk mirror is required" }, 503);
    const book = await readBook(env.SALT_LEDGER);
    if (!book.version) return json({ ok: false, error: "the mirror is being seeded" }, 503);
    const ledger = makerLedgerMini(book);
    /* the tie-out the minute pass kept, read as it is; a POST (Check now) makes a fresh one and keeps it in its place */
    let tieout = null;
    try {
      tieout = m === "POST" ? await tieOut(env) : await env.SALT_QUEUE.get(TIEOUT_KEY, "json");
      if (tieout) delete tieout.stamp;   /* item 3A: the minute pass alone stamps */
      if (m === "POST" && tieout) await env.SALT_QUEUE.put(TIEOUT_KEY, JSON.stringify(tieout));
    } catch (e) { tieout = { ok: false, error: "the tie-out could not be read" }; }
    return ledger.error ? json({ ok: false, error: ledger.error }, 503) : json({ ok: true, version: book.version, ...ledger, tieout });
  }
  if (p === "/_internal/maker/drafts") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    const url = new URL(request.url);
    const review = (url.searchParams.get("status") || "pending") === "pending" && url.searchParams.get("uncommitted") !== "1";
    /* the queue is asked for beside the drafts, not after them; it is read below, where a refusal is still said */
    const queued = review && env.SALT_LEDGER ? handleQueueGet(env, true) : null;
    if (queued) queued.catch(() => {});
    const res = await handleDraftsGet(env, url);
    if (!review || res.status !== 200) return res;
    /* the orders of several books ride on the review read, each trip one card and the same-day rows that could be
       one; a book that cannot be read is said, never read as no orders */
    let body;
    try { body = await res.json(); } catch (error) { return json({ ok: false, error: "The rows waiting could not be read." }, 503); }
    /* the road factor the fee by distance is measured with, so Salt Admin says the same distance; a figure, never a point */
    body.roadFactor = PRICING_RULES.RULES.delivery.roadFactor;
    /* the rate Charge by distance works with on the Agree step; figures, never a point */
    { const d = PRICING_RULES.RULES.delivery; body.deliveryFee = { rmPerKm: d.rmPerKm, trips: d.trips, roundTo: d.roundTo, minRm: d.minRm, maxRm: d.maxRm }; }
    try {
      const book = await withRefunds(env.SALT_LEDGER, await readBook(env.SALT_LEDGER));
      if (!book.version) throw new Error("the mirror is being seeded");
      const held = await makerHeldMoves(env, boundOf(book), queued), cards = makerTrips(book, held), refunds = openRefunds(book);
      /* an open refund by the key of its row, for a site order's card */
      body.refunds = Object.fromEntries(book.sales.filter((s) => s && refunds[s.rid]).map((s) => [POSITION_ENGINE.ovKey(s), refunds[s.rid]]));
      Object.assign(body, cards, { rows: makerRows(book, held, cards.trips.flatMap((t) => t.lines.map((l) => l.rid)).concat(cards.sameDay.flatMap((d) => d.rids))) });
    } catch (error) { body.tripsError = "Orders of several books could not be read."; }
    return json(body);
  }
  if (p === "/_internal/maker/trip-split") {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    if (!env.SALT_LEDGER) return json({ ok: false, error: "The Desk mirror is required." }, 503);
    let body;
    try { body = JSON.parse(await request.text()); }
    catch { return json({ ok: false, error: "send JSON" }, 400); }
    const book = await readBook(env.SALT_LEDGER);
    if (!book.version) return json({ ok: false, error: "The mirror is being seeded." }, 503);
    const split = makerTripSplit(body, book, await makerHeldMoves(env, boundOf(book)));
    return split.error ? json({ ok: false, error: split.error }, 400) : json({ ok: true, split });
  }
  if (p === "/_internal/maker/undo") {
    /* plan 4: one sale's History and the undo of its newest move, a read; nothing is queued here */
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    if (!env.SALT_LEDGER || !env.SALT_QUEUE) return json({ ok: false, error: "The Desk queue and mirror are required." }, 503);
    let body;
    try { body = JSON.parse(await request.text()); }
    catch { return json({ ok: false, error: "send JSON" }, 400); }
    if (!body || typeof body !== "object" || !["rid", "order"].includes(Object.keys(body).join())) return json({ ok: false, error: "Choose a row." }, 400);
    const book = await readBook(env.SALT_LEDGER);
    if (!book.version) return json({ ok: false, error: "The mirror is being seeded." }, 503);
    let rid = body.rid;
    if (body.order !== undefined) {
      /* a site order's card names its order; its row is the one its key names */
      if (typeof body.order !== "string" || !/^[0-9]{14}-[a-z0-9]{1,8}$/.test(body.order)) return json({ ok: false, error: "Choose an order." }, 400);
      const listed = await listOrders(env, true);
      if (!listed.ok) return json({ ok: false, error: "The site's orders could not be read." }, 503);
      const o = listed.orders.find((x) => x && x.id === body.order), f = o ? rowFor(o, rowIndex(book.sales)) : null, k = f && f.k;   /* item 3A: by its rid first */
      const hits = f && f.by === "rid" ? [f.row] : k ? (book.sales || []).filter((s) => s && !s.cancelled && POSITION_ENGINE.ovKey(s) === k) : [];
      if (hits.length !== 1) return json({ ok: false, error: hits.length ? "That order's key names two rows: undo it by hand." : "That order has no row on the book yet." }, 409);
      rid = hits[0].rid;
    }
    const read = makerUndo(await withRefunds(env.SALT_LEDGER, book), rid, await undoContext(env, book, rid));
    return read.error ? json({ ok: false, error: read.error }, 400) : json({ ok: true, history: read });
  }
  if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
  /* the test surface's one stateless read (src/maker.js fixtureCheck): no state read, nothing written */
  if (p === "/_internal/maker/fixture-check") {
    let body;
    try {
      const text = await request.text();
      if (text.length > 16384) return json({ ok: false, error: "request is too large" }, 413);
      body = JSON.parse(text);
    } catch { return json({ ok: false, error: "send JSON" }, 400); }
    const r = fixtureCheck(body);
    return json(r.body, r.status);
  }
  if (p === "/_internal/maker/order-again" || p === "/_internal/maker/words") {
    let body;
    try {
      const text = await request.text();
      if (text.length > 16384) return json({ ok: false, error: "request is too large" }, 413);
      body = JSON.parse(text);
    } catch { return json({ ok: false, error: "send JSON" }, 400); }
    const list = body && Object.keys(body).length === 1 && (p.endsWith("/words") ? body.texts : body.ids);
    if (!Array.isArray(list) || list.length > 200 || list.some((x) => typeof x !== "string" || x.length > 240)
      || !p.endsWith("/words") && list.some((x) => !/^[0-9]{14}-[a-z0-9]{1,8}$/.test(x)))
      return json({ ok: false, error: p.endsWith("/words") ? "Send only the texts to check." : "Send only order ids." }, 400);
    if (p.endsWith("/words")) {
      for (const text of list) {
        const why = siteWords(text);
        if (why) return json({ ok: false, error: "that text says something " + why }, 400);
      }
      return json({ ok: true });
    }
    if (!env.SALT_LEDGER) return json({ ok: false, error: "the Desk mirror is required" }, 503);
    const again = await againOf(env.SALT_LEDGER, list), whole = {};
    for (const oid of Object.keys(again)) { try { if ((await dropMode(env.SALT_LEDGER, oid)).whole && !again[oid].includes("pay")) whole[oid] = true; } catch (e) { /* the card then offers no Not needed */ } }
    return json({ ok: true, again, whole });
  }
  if (p === "/_internal/maker/inputs/offset" || OWN_READ_RE.test(p)
    || /^\/_internal\/maker\/inputs\/(stock-count|sale|purchase|tier-set|partner|edit|house-sizes|hush|targets|plan|loan|repay|gift|nonrev|redeem|add-id|appoint-existing|amend-id|place|ledger-amend|trip-pay|trip-join)$/.test(p)) {
    let body;
    try {
      const text = await request.text();
      if (text.length > 1_048_576) return json({ ok: false, error: "request is too large" }, 413);
      body = JSON.parse(text);
    } catch (error) { return json({ ok: false, error: "send JSON" }, 400); }
    /* `/reading` reads an entry of his own the way its Send will, and writes and claims nothing (src/own-yes.js) */
    const reading = OWN_READ_RE.test(p), operation = reading ? p.split("/").slice(-2)[0] : p.split("/").pop();
    let ownHash = null;   /* his yes, read again at this Send and equal: filed before the entries are queued (resumeMakerInput) */
    if (env.VAULT_STORE === "pair" && ["add-id", "amend-id", "place"].includes(operation)
      && !(operation === "add-id" && body?.kind === "bucket"))
      return handleVaultInput(env, operation, body, { reading, ctx, actor });
    /* a new customer's yes is filed only on the pair store's road above; off it (or a bucket) the page sends as before */
    if (reading && operation === "add-id") return json({ ok: true, off: true });
    if (!env.SALT_LEDGER || !env.SALT_QUEUE) return json({ ok: false, error: "the Desk queue and mirror are required" }, 503);
    /* the request's one read of the mirror (bookOnce); the queue and the drafter below read the same */
    const mirror = bookOnce(env.SALT_LEDGER);
    const book = await mirror();
    if (!book.version) return json({ ok: false, error: "the mirror is being seeded" }, 503);
    if (!body || typeof body !== "object" || Array.isArray(body)
      || typeof body.at !== "string" || !Number.isFinite(Date.parse(body.at))
      || new Date(body.at).toISOString() !== body.at)
      return json({ ok: false, error: "The input needs its canonical request timestamp." }, 400);
    /* a reading of what his Send may not approve, or with the switch off, says so (the switch's word, for the page to ask again later), and the page sends as before */
    if (reading && !ownYesScope(operation, body)) return json({ ok: true, off: true });
    if (reading && !await ownYesOn(env.SALT_LEDGER)) return json({ ok: true, off: true, switched: "off" });
    /* his yes is off the body before its fingerprint and the builders, as recovery is: a retry that lost it (a reload) resumes the same request, unbooked */
    const inScope = !reading && ownYesScope(operation, body);   /* out of it a body carrying yes is refused by its builder, as any unknown field is */
    const yes = inScope && typeof body.yes === "string" && /^[0-9a-f]{64}$/.test(body.yes) ? body.yes : null;
    if (inScope) delete body.yes;
    const fingerprint = await makerRequestFingerprint(operation, body);
    const previous = reading ? null : await makerRequestRead(env.SALT_LEDGER, body.at, operation, fingerprint);
    if (previous?.pending) return resumeMakerInput(env, previous.pending, fingerprint);
    if (previous) return json(previous.response || { ok: false, error: previous.error }, previous.response ? 200 : 409);
    const ownYes = !!yes && await ownYesOn(env.SALT_LEDGER);
    /* at each road's last check before its claim: a reading answers the drafts the drafter would make; a Send with his yes is read again and
       refused where the digest moved, nothing queued, as an Accept on a stale preview is */
    const ownGate = async (entries) => {
      if (!reading && !ownYes) return null;
      if (!ownEntries(entries)) return reading ? json({ ok: true, off: true }) : null;
      const r = await ownReading(env.SALT_LEDGER, book, entries);
      if (r.skip) return reading ? json({ ok: false, error: "The Desk would not draft it: " + r.skip }, 409) : null;   /* a Send is queued as before, unbooked, and the drafter says why */
      if (reading) return json({ ok: true, reading: r.reading, hash: r.hash });
      if (r.hash !== yes) return json({ ok: false, differs: true, reading: r.reading, hash: r.hash, error: "The figures moved since you read them. Read them again, then send." }, 409);
      ownHash = r.hash;
      return null;
    };
    /* A NEW SALE IS A SITE ORDER, so this road takes one only as recovery: sent with
       `recovery: true` while D1 sale_recovery is on (migrations/0025, shipped off). A retry of a request already taken resumes above. */
    if (operation === "sale") {
      if (body.recovery !== true || !await saleRecoveryOn(env.SALT_LEDGER))
        return json({ ok: false, error: SALE_ORDER_FOR_THEM }, 409);
      delete body.recovery;
    }
    let appointmentPlan = null;
    if (operation === "appoint-existing") {
      if (Object.keys(body).length !== 3 || !Object.hasOwn(body, "code") || !Object.hasOwn(body, "kind")
        || !/^[A-Z]{1,3}[0-9]{0,2}[A-Z0-9-]*$/.test(body.code)
        || !makerAppointmentKinds.includes(body.kind))
        return json({ ok: false, error: "An existing-customer appointment carries only its timestamp, code and role." }, 400);
      try {
        const candidates = makerAppointmentCandidates(book, makerInputCatalog(book).parties, await makerAppointmentEntries(env));
        if (!candidates.includes(body.code))
          return json({ ok: false, error: "Choose an eligible existing customer; that ID is no longer available for appointment." }, 409);
        appointmentPlan = POSITION_ENGINE.addIdPlan(body.code, body.kind, book.state.roster || [], book.state.associates || []);
        if (!appointmentPlan.elevate || appointmentPlan.already || !appointmentPlan.resell)
          return json({ ok: false, error: "That customer cannot be appointed from the current roster state." }, 409);
      } catch (error) {
        return json({ ok: false, error: String(error && error.message || error) }, 503);
      }
    }
    if (operation === "stock-count"
      && !makerInputCatalog(book).products.some((item) => item.product === body.product))
      return json({ ok: false, error: "Choose an active book for the stock count." }, 400);
    if (operation === "hush") {
      /* the hush map in KV, written once per request id: no queue entry, no draft, no fold */
      const made = makerHush(body, book);
      if (made.error) return json({ ok: false, ...made }, 400);
      if (!await makerRequestClaim(env.SALT_LEDGER, body.at, operation, fingerprint))
        return json({ ok: false, error: "That input is already being recorded. Retry the original request." }, 409);
      await hushPut(env.SALT_QUEUE, made.id, made.until, made.today);
      const response = { ok: true, hushed: made.id, until: made.until };
      await makerRequestFinish(env.SALT_LEDGER, body.at, fingerprint, response);
      return json(response);
    }
    if (operation === "plan") {
      /* his cash plan's figures in KV, written once per request id: no queue entry, no draft, no fold (Wave 1, item 6) */
      const today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);
      const made = makerPlan(body, book, today);
      if (made.error) return json({ ok: false, ...made }, 400);
      if (!await makerRequestClaim(env.SALT_LEDGER, body.at, operation, fingerprint))
        return json({ ok: false, error: "That input is already being recorded. Retry the original request." }, 409);
      const plan = await planStorePut(env.SALT_QUEUE, made, today);
      const response = { ok: true, plan };
      await makerRequestFinish(env.SALT_LEDGER, body.at, fingerprint, response);
      return json(response);
    }
    if (operation === "targets") {
      /* his weekly targets in KV, written once per request id: no queue entry, no draft, no fold (Wave 1, item 4) */
      const made = makerTargets(body, book);
      if (made.error) return json({ ok: false, ...made }, 400);
      if (!await makerRequestClaim(env.SALT_LEDGER, body.at, operation, fingerprint))
        return json({ ok: false, error: "That input is already being recorded. Retry the original request." }, 409);
      const targets = await targetsPut(env.SALT_QUEUE, made.book, made.marginRM, made.at);
      const response = { ok: true, targets };
      await makerRequestFinish(env.SALT_LEDGER, body.at, fingerprint, response);
      return json(response);
    }
    let held = null;
    if (operation === "offset") {
      try { held = await offsetHeld(env); }
      catch (error) { return json({ ok: false, error: String(error && error.message || error) }, 503); }
    }
    /* a % entry of many customers (a body that carries `tiers`) reads what waits, since a customer whose % already waits is a twin */
    const alignInput = operation === "tier-set" && !!body && typeof body === "object" && Object.hasOwn(body, "tiers");
    const resourcePending = ["sale", "redeem", "partner", "edit"].includes(operation) || alignInput ? await reservedInputs(env.SALT_LEDGER, book) : [];
    let registrations = [];
    if (["sale", "purchase"].includes(operation) && env.VAULT_STORE === "pair") {
      try { registrations = await readVaultRegistrations(env.SALT_LEDGER); }
      catch (error) { return json({ ok: false, error: "Confirmed Add IDs could not be verified against the vault receipts and outbox." }, 503); }
    }
    const tripHeld = operation === "trip-pay" ? await makerHeldMoves(env, boundOf(book)) : [];
    /* plan 4: an undo answers to what is waiting on its row and to the site order, read again as it is sent */
    /* and so does a Correction of a sale's units, price or delivery: the site order its row belongs to takes it instead */
    const termsTouched = body.kind === "Correction" && body.fields && typeof body.fields === "object" && ["qty", "total", "delivery"].some((k) => k in body.fields);
    const undoCtx = operation === "ledger-amend" && (body.undo !== undefined || termsTouched) && typeof body.rid === "string" ? await undoContext(env, book, body.rid) : null;
    const built = operation === "appoint-existing"
      ? { entry: POSITION_ENGINE.addIdEntry({ at: body.at, code: body.code, kind: body.kind,
        parent: null, rev: appointmentPlan.stream, geo: null, tiers: null }) }
      : operation === "stock-count" ? makerStockCount(body)
      : operation === "house-sizes" ? makerHouseSizes(body, book)
      : operation === "tier-set" ? makerTierSet(body, book, resourcePending)
      : operation === "partner" ? makerPartner(body, book, resourcePending)
      : operation === "edit" ? makerEdit(body, book, resourcePending)
        : operation === "ledger-amend" ? makerLedgerAmendment(body, book, undoCtx)
          : operation === "trip-pay" ? makerTripPay(body, book, tripHeld)
          : operation === "trip-join" ? makerTripJoin(body, book)
          : operation === "offset" ? makerOffset(body, book, held)
          : ["sale", "purchase"].includes(operation) ? makerTradeBatch(operation, body, book, resourcePending, registrations)
          : makerLedgerInput(operation, body, book, resourcePending);
    if (built.error) return json({ ok: false, ...built }, built.twin || built.restate ? 409 : 400);
    if (built.amendBatch) {
      /* one entry a line of an order of several books, all or none. Each share of a payment is held to what its row
         can still take (rowRoom, through makerAmendmentRoom), and a refused share refuses the batch before anything is queued; a row
         another join already waits on is refused; then the batch is queued under one key, as a trade of several books is. */
      const entries = built.entries;
      entries.forEach((entry) => { entry.makerRequest = fingerprint; });
      const queued = (await (await handleQueueGet(env, true)).json()).queue;
      const waiting = await env.SALT_LEDGER.prepare("SELECT entry FROM draft WHERE " + unfolded(boundOf(book)) + " AND status IN ('pending','approved')").all();
      const held = queued.concat((waiting.results || []).map((row) => JSON.parse(row.entry)))
        .filter((item) => !entries.some((entry) => entry.at === item.at));
      if (operation === "trip-join") {
        const joining = held.filter((item) => item && item.payload && item.payload.mode === "amend" && item.payload.kind === "Correction"
          && item.payload.fields && item.payload.fields.trip != null).map((item) => item.payload.rid);
        const busy = entries.find((entry) => joining.includes(entry.payload.rid));
        if (busy) return json({ ok: false, error: busy.payload.rid + " already waits to join an order. Decide that one under Approve first." }, 409);
      }
      for (const entry of entries) {
        const room = await makerAmendmentRoom(env.SALT_LEDGER, entry, book, held);
        if (room) return json({ ok: false, error: entry.payload.rid + ": " + room + " Nothing was sent." }, 409);
        const reserved = POSITION_ENGINE.entryReservationFault(entry, held, book);
        if (reserved) return json({ ok: false, error: entry.payload.rid + ": " + reserved + " Nothing was sent." }, 409);
      }
      const own = await ownGate(entries);
      if (own) return own;
      if (!await makerRequestClaim(env.SALT_LEDGER, body.at, operation, fingerprint, entries)) {
        const raced = await makerRequestRead(env.SALT_LEDGER, body.at, operation, fingerprint);
        if (raced?.pending) return resumeMakerInput(env, raced.pending, fingerprint);
        return json(raced?.response || { ok: false, error: raced?.error || "Retry the original request." }, raced?.response ? 200 : 409);
      }
      return resumeMakerInput(env, entries, fingerprint);
    }
    if (built.entries) {
      const entries = built.entries;
      entries.forEach((entry) => { entry.makerRequest = fingerprint; });
      const queued = (await (await handleQueueGet(env, true)).json()).queue;
      const waiting = await env.SALT_LEDGER.prepare("SELECT entry FROM draft WHERE " + unfolded(boundOf(book)) + " AND status IN ('pending','approved')").all();
      const held = queued.concat((waiting.results || []).map((row) => JSON.parse(row.entry)));
      for (const [i, entry] of entries.entries()) {
        const stored = await env.SALT_LEDGER.prepare("SELECT entry FROM draft WHERE id=?1").bind(entry.at).first();
        const others = held.concat(stored ? [JSON.parse(stored.entry)] : []);
        const checked = makerQueuedTradeCheck(entry, others);
        if (checked.error) return json({ ok: false, ...checked }, 409);
        const reserved = POSITION_ENGINE.entryReservationFault(entry, others.concat(entries.slice(0, i)), book);
        if (reserved) return json({ ok: false, error: reserved }, 409);
        const fault = await tripCheck(env.SALT_LEDGER, book, built.drafts[i].row,
          built.drafts.slice(0, i).map((draft) => draft.row), []);
        if (fault) return json({ ok: false, error: fault }, 409);
      }
      const own = await ownGate(entries);
      if (own) return own;
      if (!await makerRequestClaim(env.SALT_LEDGER, body.at, operation, fingerprint, entries)) {
        const raced = await makerRequestRead(env.SALT_LEDGER, body.at, operation, fingerprint);
        if (raced?.pending) return resumeMakerInput(env, raced.pending, fingerprint);
        return json(raced?.response || { ok: false, error: raced?.error || "Retry the original request." }, raced?.response ? 200 : 409);
      }
      return resumeMakerInput(env, entries, fingerprint);
    }
    const entry = built.entry;
    if (built.vaultOnly) {
      if (!await makerRequestClaim(env.SALT_LEDGER, body.at, operation, fingerprint))
        return json({ ok: false, error: "That input is already being recorded. Retry the original request." }, 409);
      const envelope = built.vault;
      await env.SALT_QUEUE.put(VKEY, JSON.stringify({ updated: new Date().toISOString(), vault: envelope, ids: null, locs: null }));
      if (body.addrVault) await env.SALT_QUEUE.put(AKEY, JSON.stringify({ updated: new Date().toISOString(), vault: body.addrVault }));
      const response = { ok: true, vaultOnly: true };
      await makerRequestFinish(env.SALT_LEDGER, body.at, fingerprint, response);
      return json(response);
    }

    async function resumeMakerInput(env, entry, fingerprint) {
      const entries = Array.isArray(entry) ? entry : [entry];
      if (entries.some((item) => item.makerRequest !== fingerprint))
        return json({ ok: false, error: "The retained Maker input fingerprint is invalid." }, 409);
      if (ownHash) await fileOwnYes(env.SALT_LEDGER, entries, fingerprint, ownHash, new Date().toISOString(), actor);
      try {
        if (Array.isArray(entry) && entry.some((item) => POSITION_ENGINE.inputConsumesResource(item)))
          await queueResourceTrades(env, entry);
        else await queueSale(env, entry, true, mirror);
      }
      catch (error) {
        if (error.status !== 409 && error.status !== 503) throw error;
        return json({ ok: false, error: error.message }, error.status);
      }
      await draftedTold(env, ctx, await runDrafter(env, { mirror }));
      try { await spendOwnYes(env, ctx, fingerprint); } catch (e) { console.log("own yes: " + String((e && e.message) || e)); }   /* the pass above spent it if it made the rows; this settles one another pass made */
      let own = null;
      if (ownHash) try { own = await env.SALT_LEDGER.prepare("SELECT status,why FROM own_yes WHERE request=?1 ORDER BY id LIMIT 1").bind(fingerprint).first(); } catch (e) { own = null; }
      const drafts = [];
      for (const item of entries) {
        const draft = await env.SALT_LEDGER.prepare("SELECT status,entry FROM draft WHERE id=?1").bind(item.at).first();
        if (!draft || JSON.parse(draft.entry).makerRequest !== fingerprint)
          return json({ ok: false, error: "The immutable input has not reached its draft. Keep the original request for recovery." }, 503);
        drafts.push({ id: item.at, status: draft.status });
      }
      const response = { ok: true, queued: false, draft: entries[0].at, status: drafts[0].status,
        ...(Array.isArray(entry) ? { drafts, trip: entries[0].payload.trip || null } : {}), ...(own && own.status !== "applied" ? { own: { status: own.status, why: own.why || null } } : {}) };
      await makerRequestFinish(env.SALT_LEDGER, entries[0].at, fingerprint, response);
      return json(response);
    }
    entry.makerRequest = fingerprint;
    const writesNameVault = operation === "amend-id" || operation === "add-id" && body.kind !== "bucket";
    if (writesNameVault && !isSealed(body.vault))
      return json({ ok: false, error: "File the encrypted vault on this device before adding the ID." }, 400);
    const proposed = draftRow(entry, book);
    if (proposed.skip) return json({ ok: false, error: proposed.skip }, 409);
    if (operation === "ledger-amend" || operation === "offset" || operation === "redeem" && entry.payload.mode === "amend") {
      const roomFault = await makerAmendmentRoom(env.SALT_LEDGER, entry, book, operation === "ledger-amend" ? await makerHeldMoves(env, boundOf(book)) : undefined);
      if (roomFault) return json({ ok: false, error: roomFault }, 409);
    }
    const stored = await env.SALT_LEDGER.prepare("SELECT entry,status FROM draft WHERE id=?1").bind(entry.at).first();
    const queuedEntries = (await (await handleQueueGet(env, true)).json()).queue;
    if (stored) queuedEntries.push(JSON.parse(stored.entry));
    const collision = queuedEntries.find((queued) => queued.at === entry.at && JSON.stringify(queued) !== JSON.stringify(entry));
    if (collision) return json({ ok: false, error: "That request timestamp already names another entry. Start a new input." }, 409);
    if (operation === "sale" || operation === "purchase") {
      const pending = await env.SALT_LEDGER.prepare("SELECT entry FROM draft WHERE status='pending'").all();
      const checked = makerQueuedTradeCheck(entry, queuedEntries.concat((pending.results || []).map((row) => JSON.parse(row.entry))));
      if (checked.error) return json({ ok: false, ...checked }, 409);
    }
    const reservations = await env.SALT_LEDGER.prepare("SELECT entry FROM draft WHERE " + unfolded(boundOf(book)) + " AND status IN ('pending','approved')").all();
    const waitingEntries = queuedEntries.concat((reservations.results || []).map((row) => JSON.parse(row.entry)));
    /* a loan or a gift already queued or waiting under Approve is not queued twice: a double tap, or a second device */
    const twinned = operation === "loan" ? makerQueuedLoanCheck(entry, waitingEntries)
      : operation === "gift" ? makerQueuedGiftCheck(entry, waitingEntries)
      : operation === "nonrev" ? makerQueuedLossCheck(entry, waitingEntries) : {};
    if (twinned.error) return json({ ok: false, ...twinned }, 409);
    const reservedFault = POSITION_ENGINE.entryReservationFault(entry, waitingEntries, book);
    if (reservedFault) return json({ ok: false, error: reservedFault }, 409);
    if (operation === "appoint-existing") {
      let held;
      try { held = await makerAppointmentEntries(env); }
      catch (error) { return json({ ok: false, error: String(error && error.message || error) }, 503); }
      if (held.some((item) => isMakerAppointment(item, body.code)))
        return json({ ok: false, error: "An appointment for this ID is already queued or waiting for approval." }, 409);
      const claim = await makerAppointmentClaim(env.SALT_LEDGER, body.at, fingerprint, entry, body.code);
      if (claim.existing) {
        if (claim.existing.pending) return resumeMakerInput(env, claim.existing.pending, fingerprint);
        if (claim.existing.response) return json(claim.existing.response);
        return json({ ok: false, error: claim.existing.error || "Retry the original appointment request." }, 409);
      }
      if (claim.error) return json({ ok: false, error: claim.error }, 409);
      return resumeMakerInput(env, entry, fingerprint);
    }
    const own = await ownGate([entry]);
    if (own) return own;
    const admission = writesNameVault || body.addrVault
      ? await admitInput(env.SALT_LEDGER, entry, book, "orders") : {};
    if (admission.error) return json({ ok: false, error: admission.error }, admission.status);
    if (!await makerRequestClaim(env.SALT_LEDGER, body.at, operation, fingerprint, writesNameVault || body.addrVault ? null : entry)) {
      const raced = await makerRequestRead(env.SALT_LEDGER, body.at, operation, fingerprint);
      if (raced?.pending) return resumeMakerInput(env, raced.pending, fingerprint);
      return json(raced?.response || { ok: false, error: raced?.error || "Retry the original request." }, raced?.response ? 200 : 409);
    }
    if (!writesNameVault && !body.addrVault) return resumeMakerInput(env, entry, fingerprint);
    if (writesNameVault) {
      await env.SALT_QUEUE.put(VKEY, JSON.stringify({ updated: new Date().toISOString(), vault: body.vault, ids: null, locs: null }));
    }
    if (body.addrVault) await env.SALT_QUEUE.put(AKEY, JSON.stringify({ updated: new Date().toISOString(), vault: body.addrVault }));
    let queued;
    try { queued = await queueSale(env, entry, false, mirror); }
    catch (error) {
      if (error.status !== 409 && error.status !== 503) throw error;
      if (admission.newSource) await withdrawInputAdmission(env.SALT_LEDGER, entry.at, "orders");
      return json({ ok: false, error: error.message }, error.status);
    }
    await draftedTold(env, ctx, await runDrafter(env, { mirror }));
    const draft = await env.SALT_LEDGER.prepare("SELECT status FROM draft WHERE id=?1").bind(entry.at).first();
    const response = { ok: true, queued, draft: entry.at, status: draft ? draft.status : "queued" };
    await makerRequestFinish(env.SALT_LEDGER, body.at, fingerprint, { ...response, queued: false });
    return json(response);
  }
  const orderMatch = /^\/_internal\/maker\/orders\/([0-9]{14}-[a-z0-9]{1,8})\/(preview|accept|offer|withdraw|handed|cash|handpaid|received|again|amend|notfound|move|restate|lower|take|hold)$/.exec(p);
  if (orderMatch) {
    let body;
    try {
      const text = await request.text();
      if (text.length > 16384) return json({ ok: false, error: "request is too large" }, 413);
      body = JSON.parse(text);
    } catch (e) { return json({ ok: false, error: "send JSON" }, 400); }
    if (!body || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "send a JSON object" }, 400);
    const fault = makerOrderFault(orderMatch[2], body);
    if (fault) return json({ ok: false, error: fault }, 400);
    const id = orderMatch[1];
    const action = orderMatch[2];
    let result;
    try {
      if (action === "amend") result = await amendOrder(env, id, body);
      /* Negotiate: their Accept on his offer, told by the Counter at once; the minute's deskPass is the net */
      else if (action === "take") {
        result = await takeOffer(env, id);
        const others = ((result.drafted && result.drafted.approved) || []).filter((x) => x !== result.draft);
        if (others.length) await afterApproval(env, ctx, others);
        else if (result.approved) stageOnApproval(env, ctx);
      }
      else if (action === "notfound") result = await notFoundOrder(env, id, body, undefined, undefined, actor);
      else if (action === "move") {
        /* his reply, No reply needed, Ready, Decline or Cancel: moveOrder checks every word through siteWords */
        const found = await findOrder(env, id);
        if (!found.ok) result = found;
        else if (/^0000-000[0-2]$/.test(found.order.u))
          result = { ok: false, status: 409, error: "Acceptance orders cannot use the real order book." };
        else {
          /* `maker` makes the order book hold Ready to an acknowledged order and Cancel to
             one with nothing paid, in the same step as the move; a claim waiting and goods out refuse it as for the Desk */
          result = await moveOrder(env, found.order.u, id, body.status ? { ...body, maker: true } : body, actor);
          if (result.ok && body.status) reconcileOnTap(env, ctx);
        }
      }
      else if (action === "preview") result = await previewOrder(env, id, body);
      /* whether his cash hold is stale, read only as a preview is, so no makerOrderOnce: nothing is kept under its id */
      else if (action === "hold") result = await holdOrder(env, id, body);
      /* version 2: his Accept for their yes, and its withdrawal, the Desk's own roads */
      else if (action === "offer") result = await offerOrder(env, id, body, actor);
      else if (action === "withdraw") result = await withdrawOffer(env, id, body, actor);
      else if (action === "accept") {
        result = await acceptOrder(env, id, body, actor);
        const others = ((result.drafted && result.drafted.approved) || []).filter((x) => x !== result.draft);
        if (others.length) await afterApproval(env, ctx, others);
        else if (result.approved) stageOnApproval(env, ctx);
      } else {
        /* a handover, a close, cash, a handover and its cash, a Received or a move offered again carries its request id: a retry is answered from the first answer */
        const { rid, ...rest } = body;
        const mirror = env.SALT_LEDGER ? bookOnce(env.SALT_LEDGER) : null;   /* the tap and its tail read the mirror once */
        /* units handed over and cash taken carry their request id on to the site, so a lost answer is asked again under it and the step lands once: handed over and
           paid, a staff tap and his own two (src/orders.js stepAgain) */
        const kept = action === "handpaid" || action === "cash" || action === "handed";
        const tap = () => ({ handed: handedOrder, cash: cashOrder, handpaid: handPaidOrder, restate: restateOrder, lower: lowerOrder, received: receivedOrder, again: againOrder })[action](
          env, id, kept && rid ? { ...rest, rid } : rest, actor, undefined, mirror
        );
        result = !rid ? await tap() : !env.SALT_LEDGER ? { ok: false, status: 503, error: "the desk has no ledger binding, so no row can be drafted" }
          : await makerOrderOnce(env.SALT_LEDGER, rid, action, { id, ...rest }, tap);
        if (result.ok && !result.again && result.preapproval && result.preapproval.spent === "applied")
          await afterApproval(env, ctx, [result.preapproval.draft]);
        if (result.ok && !result.again) reconcileOnTap(env, ctx, mirror);
      }
    } catch (e) { result = { ok: false, status: 500, error: String((e && e.message) || e) }; }
    return json(result, result.ok ? 200 : (result.status || 502));
  }
  /* MANY CARDS, ONE CONFIRM. Each card is the one tap's own
     decision, in the order entered, its trip with it; a card the Desk refuses is answered with why and how to fix it and the rest
     still go; one dispatch and one live tell follow the last. */
  if (p === "/_internal/maker/drafts/decide-many") {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    if (!env.SALT_LEDGER) return json({ ok: false, error: "no ledger binding" }, 503);
    let body;
    try { body = await request.json(); } catch (e) { return json({ ok: false, error: "send JSON" }, 400); }
    const fault = decideManyFault(body);
    if (fault) return json({ ok: false, error: fault }, 400);
    return json(await decideMany(env, ctx, body, actor));
  }
  const match = /^\/_internal\/maker\/drafts\/([^/]+)\/(approve|reject)$/.exec(p);
  let id;
  try { id = decodeURIComponent(match[1]); } catch (e) { return json({ ok: false, error: "invalid draft id" }, 400); }
  if (!id || id.length > 40) return json({ ok: false, error: "invalid draft id" }, 400);
  if (!Number.isFinite(Date.parse(id)) || new Date(id).toISOString() !== id)
    return json({ ok: false, error: "invalid draft timestamp" }, 400);
  let body;
  try { body = await request.json(); } catch (e) { return json({ ok: false, error: "send JSON" }, 400); }
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length)
    return json({ ok: false, error: "draft decisions take an empty object" }, 400);
  const decision = match[2] === "approve" ? "approved" : "rejected";
  const internal = new Request(request.url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "X-Salt-Key": String(env.SALT_WRITE_KEY || "")
    },
    body: JSON.stringify({ by: actor })
  });
  return handleDraftDecide(internal, env, ctx, id, decision);
}

/* ONE BAD QUEUE KEY NEVER BLANKS THE REVIEW. A road that acts (a withdrawal, an owner record)
   reads strictly and refuses on any doubtful key; the review alone passes { skip }, which collects the malformed key's name
   and reads on, so Salt Admin can say which key it could not read and still show every other entry. */
async function deviceQueueRecords(env, skip = null) {
  if (!env.SALT_QUEUE) throw new Error("The Desk queue is unavailable.");
  const records = [];
  let cursor;
  do {
    const page = await env.SALT_QUEUE.list({ prefix: "q:", cursor });
    for (const key of page.keys) {
      if (key.name === "q:orders" || key.name.startsWith("q:orders:")) continue;
      const device = key.name.slice(2);
      if (!DEVICE_RE.test(device) || device === "orders" || device.includes(":")) continue;
      const raw = await env.SALT_QUEUE.get(key.name);
      if (raw == null) continue;
      let record;
      try { record = JSON.parse(raw); }
      catch {
        if (skip) { skip.push(key.name); continue; }
        throw new Error("A device queue could not be read; no withdrawal was made.");
      }
      if (!record || record.device !== device || !Array.isArray(record.queue)) {
        if (skip) { skip.push(key.name); continue; }
        throw new Error("A device queue has no matching owner record; no withdrawal was made.");
      }
      records.push({ key: key.name, device, record });
    }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  return records;
}

async function makerQueueReview(env) {
  if (!env.SALT_LEDGER || !env.SALT_QUEUE)
    return { ok: false, status: 503, error: "The Desk queue and ledger are required for server-held review." };
  const unreadable = [];
  const records = await deviceQueueRecords(env, unreadable);
  const [draftRows, refusalRows, sourceRows, admissionRows, withdrawalRows] = await Promise.all([
    env.SALT_LEDGER.prepare("SELECT id,status,committed_at FROM draft").all(),
    env.SALT_LEDGER.prepare("SELECT id,entry,why,source,seen_at FROM refused WHERE source='cloud-drafter'").all(),
    env.SALT_LEDGER.prepare("SELECT id,source FROM input_admission_source").all(),
    env.SALT_LEDGER.prepare("SELECT id,state FROM input_admission").all(),
    env.SALT_LEDGER.prepare("SELECT id,entry,response FROM maker_request WHERE operation='queue-withdraw'").all()
  ]);
  const drafts = new Map((draftRows.results || []).map((row) => [row.id, row]));
  const refusals = new Map((refusalRows.results || []).map((row) => [row.id, row]));
  const sources = new Map(), admissions = new Map();
  for (const row of sourceRows.results || []) {
    const list = sources.get(row.id) || [];
    list.push(row.source);
    sources.set(row.id, list);
  }
  for (const row of admissionRows.results || []) admissions.set(row.id, row.state);
  const withdrawals = new Map();
  for (const row of withdrawalRows.results || []) {
    const id = row.id.slice("queue-withdraw:".length);
    if (!canonicalAt(id)) continue;
    let entry = null;
    try { entry = JSON.parse(row.entry); } catch { /* an unreadable receipt is not actionable */ }
    withdrawals.set(id, { entry, pending: !row.response });
  }
  const held = new Map();
  for (const { device, record } of records) for (const entry of record.queue) {
    if (!entry || !canonicalAt(entry.at)) continue;
    const list = held.get(entry.at) || [];
    list.push({ device, entry });
    held.set(entry.at, list);
  }
  const ids = new Set([...held.keys(), ...refusals.keys(),
    ...[...withdrawals].filter(([, receipt]) => receipt.pending).map(([id]) => id)]);
  const entries = [];
  for (const id of [...ids].sort()) {
    if (!canonicalAt(id)) continue;
    const owners = held.get(id) || [];
    const refusal = refusals.get(id) || null;
    const withdrawal = withdrawals.get(id) || null;
    if (withdrawal && !withdrawal.pending) continue;
    let refusedEntry = null;
    if (refusal) {
      try { refusedEntry = JSON.parse(refusal.entry); } catch { /* keep the authoritative reason */ }
    }
    const owner = owners.length === 1 ? owners[0] : null;
    const draft = drafts.get(id) || null;
    const admissionSources = sources.get(id) || [];
    const admissionState = admissions.get(id) || null;
    const ownedSource = owner && (admissionState || admissionSources.length
      ? admissionSources.includes("device:" + owner.device) && admissionSources.every((source) =>
        source === "device:" + owner.device || source === "drafter")
      : true);
    /* a key that could not be read may hold this timestamp too, so nothing is offered for withdrawal while one stands */
    const canWithdraw = !unreadable.length && !!owner && owner.device !== "anon" && !draft && (!admissionState || admissionState === "accepted")
      && ownedSource && !withdrawal;
    const fingerprint = owner ? await makerRequestFingerprint("server-queue-entry", owner.entry) : null;
    entries.push({
      id,
      date: (owner?.entry && (owner.entry.date || owner.entry.payload?.date))
        || (refusedEntry && (refusedEntry.date || refusedEntry.payload?.date)) || null,
      mode: (owner?.entry && owner.entry.payload?.mode)
        || (refusedEntry && refusedEntry.payload?.mode) || null,
      device: owner?.device || withdrawal?.entry?.device || null,
      devices: owners.map((item) => item.device),
      state: withdrawal?.pending ? "withdrawal-pending"
        : draft?.committed_at ? "committed"
          : draft?.status === "approved" ? "approved"
            : draft ? "drafted" : refusal ? "refused" : "queued",
      why: refusal?.why || null,
      refusalSource: refusal?.source || null,
      seenAt: refusal?.seen_at || null,
      fingerprint: fingerprint || withdrawal?.entry?.fingerprint || null,
      canWithdraw,
      canRetry: !!withdrawal?.pending,
      unavailable: unreadable.length && !draft && !withdrawal ? "A queue entry could not be read, so nothing is withdrawn until it is mended."
        : owners.length > 1 ? "More than one device holds this timestamp."
        : withdrawal?.pending ? "Withdrawal is recorded; retry to finish removing it."
          : !owners.length ? "No server-held device entry matches this refusal."
            : owner?.device === "anon" ? "This legacy queue has no uniquely identified device owner."
            : draft?.status === "pending" ? "This entry is drafted; reject it under Desk rows."
              : draft?.status === "approved" || draft?.committed_at ? "This entry is approved or committed and cannot be withdrawn."
                : draft ? "This entry has already been decided and cannot be withdrawn."
                  : !ownedSource || admissionState && admissionState !== "accepted"
                    ? "The active admission is not owned solely by this device."
                    : null
    });
  }
  return { ok: true, entries, unreadable };
}

function queueDraftConflict(draft) {
  if (!draft) return null;
  const state = draft.committed_at ? "committed"
    : draft.status === "approved" ? "approved"
      : draft.status === "pending" ? "drafted" : draft.status === "rejected" ? "rejected" : "already-decided";
  if (state === "rejected") return null;
  const error = state === "drafted" ? "This entry is drafted; reject it under Desk rows."
    : state === "approved" || state === "committed" ? "This entry is approved or committed and cannot be withdrawn."
      : "This entry has already been decided and cannot be withdrawn.";
  return json({ ok: false, state, error }, 409);
}

/* Salt Admin's road is the only caller, so no device names itself here; the Desk's own
   road (a device and a fingerprint) retired with step E1. */
async function withdrawMakerQueueEntry(request, env, id) {
  if (!env.SALT_QUEUE || !env.SALT_LEDGER)
    return json({ ok: false, state: "withdrawal-pending", error: "The Desk queue and ledger are required for withdrawal." }, 503);
  if (!canonicalAt(id)) return json({ ok: false, state: "entry-changed", error: "The entry timestamp is invalid." }, 400);
  let body;
  try {
    const raw = await request.text();
    if (raw.length > 4096) return json({ ok: false, error: "request is too large" }, 413);
    body = JSON.parse(raw);
  } catch { return json({ ok: false, state: "entry-changed", error: "send JSON" }, 400); }
  const fields = ["fingerprint"];
  if (!body || typeof body !== "object" || Array.isArray(body)
    || Object.keys(body).length !== fields.length || Object.keys(body).some((key) => !fields.includes(key))
    || !/^[0-9a-f]{64}$/.test(body.fingerprint || ""))
    return json({ ok: false, state: "entry-changed", error: "Send the server-held entry identity." }, 400);

  const key = queueWithdrawalKey(id);
  let receipt = await env.SALT_LEDGER.prepare(
    "SELECT operation,fingerprint,entry,response FROM maker_request WHERE id=?1"
  ).bind(key).first();
  let savedOwner = null;
  if (receipt) {
    try { savedOwner = JSON.parse(receipt.entry); } catch { savedOwner = null; }
    if (receipt.operation !== "queue-withdraw" || !/^[0-9a-f]{64}$/.test(receipt.fingerprint || "")
      || !savedOwner || !DEVICE_RE.test(savedOwner.device || "") || savedOwner.device === "anon"
      || savedOwner.fingerprint !== receipt.fingerprint)
      return json({ ok: false, state: "ownership-conflict", error: "That timestamp already names another server withdrawal." }, 409);
    if (receipt.fingerprint !== body.fingerprint)
      return json({ ok: false, state: "entry-changed",
        error: "The saved withdrawal belongs to a different entry identity; its answer cannot confirm this local copy." }, 409);
    if (receipt.response) {
      let answer;
      try { answer = JSON.parse(receipt.response); }
      catch { return json({ ok: false, state: "withdrawal-pending", error: "The saved withdrawal answer is unreadable." }, 503); }
      return json({ ...answer, again: true });
    }
  }

  let records;
  try { records = await deviceQueueRecords(env); }
  catch (error) { return json({ ok: false, state: "withdrawal-pending", error: String(error && error.message || error) }, 503); }
  let matches = records.flatMap(({ device, key: queueKey, record }) =>
    record.queue.filter((entry) => entry?.at === id)
      .map((entry) => ({ device, key: queueKey, record, entry })));
  if (matches.length > 1)
    return json({ ok: false, state: "ownership-conflict", error: "More than one device holds this timestamp; refresh the server-held queue." }, 409);
  if (savedOwner && matches.length && matches[0].device !== savedOwner.device)
    return json({ ok: false, state: "ownership-conflict", error: "The device owner changed; refresh the server-held queue." }, 409);
  let ownerProof = null;
  const ownerRow = await env.SALT_LEDGER.prepare("SELECT operation,fingerprint,entry FROM maker_request WHERE id=?1")
    .bind(queueOwnerKey(id)).first();
  if (ownerRow) {
    try { ownerProof = JSON.parse(ownerRow.entry); } catch { ownerProof = null; }
    if (ownerRow.operation !== "queue-owner" || !/^[0-9a-f]{64}$/.test(ownerRow.fingerprint || "")
      || !ownerProof || ownerProof.fingerprint !== ownerRow.fingerprint || !DEVICE_RE.test(ownerProof.device || "")
      || ownerProof.device === "anon")
      return json({ ok: false, state: "ownership-conflict", error: "The saved device ownership does not match this entry." }, 409);
  }
  if (matches.length && ownerProof && (matches[0].device !== ownerProof.device
    || await makerRequestFingerprint("server-queue-entry", matches[0].entry) !== ownerProof.fingerprint))
    return json({ ok: false, state: "ownership-conflict", error: "The server queue and saved device ownership disagree." }, 409);
  if (matches.length && await makerRequestFingerprint("server-queue-entry", matches[0].entry) !== body.fingerprint) {
    return json({ ok: false, state: "entry-changed",
      error: "The server-held entry changed; review its current identity before withdrawing." }, 409);
  }
  if (!matches.length && ownerProof && ownerProof.fingerprint !== body.fingerprint) {
    return json({ ok: false, state: "entry-changed",
      error: "The server-held entry identity differs; review its saved identity before withdrawing." }, 409);
  }
  const device = savedOwner?.device || ownerProof?.device || matches[0]?.device;
  if (!device || device === "anon")
    return json({ ok: false, state: "not-held", error: "No uniquely owned server-held entry matches this device and timestamp." }, 409);

  const token = await acquireDeviceQueueLock(env.SALT_LEDGER, device);
  if (!token) return json({ ok: false, state: "withdrawal-pending", error: "This device queue is changing. Refresh and retry." }, 409);
  try {
    records = await deviceQueueRecords(env);
    matches = records.flatMap(({ device: owner, key: queueKey, record }) =>
      record.queue.filter((entry) => entry?.at === id)
        .map((entry) => ({ device: owner, key: queueKey, record, entry })));
    if (matches.length > 1 || matches.length && matches[0].device !== device)
      return json({ ok: false, state: "ownership-conflict", error: "The device owner changed; refresh the server-held queue." }, 409);
    if (matches.length && await makerRequestFingerprint("server-queue-entry", matches[0].entry) !== body.fingerprint)
      return json({ ok: false, state: "entry-changed", error: "The server-held entry changed; refresh before withdrawing it." }, 409);
    if (!ownerProof && matches.length) {
      const owner = JSON.stringify({ device, fingerprint: body.fingerprint });
      await env.SALT_LEDGER.prepare(`INSERT OR IGNORE INTO maker_request(id,operation,fingerprint,entry)
        VALUES (?1,'queue-owner',?2,?3)`).bind(queueOwnerKey(id), body.fingerprint, owner).run();
      const saved = await env.SALT_LEDGER.prepare("SELECT operation,fingerprint,entry FROM maker_request WHERE id=?1")
        .bind(queueOwnerKey(id)).first();
      let proof;
      try { proof = JSON.parse(saved?.entry); } catch { proof = null; }
      if (saved?.operation !== "queue-owner" || saved.fingerprint !== body.fingerprint
        || proof?.device !== device || proof?.fingerprint !== body.fingerprint)
        return json({ ok: false, state: "ownership-conflict", error: "The device ownership changed; refresh and retry." }, 409);
      ownerProof = proof;
    }
    const draft = await env.SALT_LEDGER.prepare("SELECT status,committed_at,entry FROM draft WHERE id=?1").bind(id).first();
    if (draft) {
      if (draft.status === "rejected") {
        let drafted;
        try { drafted = JSON.parse(draft.entry); } catch { drafted = null; }
        const same = drafted && ownerProof && ownerProof.device === device
          && await makerRequestFingerprint("server-queue-entry", drafted) === body.fingerprint;
        if (!same) return json({ ok: false, state: "ownership-conflict", error: "The rejected row does not match this device entry." }, 409);
        const stillHeld = records.some((item) => item.record.queue.some((entry) => entry?.at === id));
        if (stillHeld) return json({ ok: false, state: "withdrawal-pending", error: "The rejected row still has a server queue copy; retry after it is dropped." }, 503);
        return json({ ok: true, state: "rejected", confirmedAbsent: true, withdrawn: id });
      }
      return queueDraftConflict(draft);
    }
    const refusal = await env.SALT_LEDGER.prepare("SELECT entry FROM refused WHERE id=?1 AND source='cloud-drafter'")
      .bind(id).first();
    if (refusal) {
      let refused;
      try { refused = JSON.parse(refusal.entry); } catch { refused = null; }
      if (!refused || await makerRequestFingerprint("server-queue-entry", refused) !== body.fingerprint)
        return json({ ok: false, state: "entry-changed", error: "The cloud refusal does not match this device entry." }, 409);
    }
    if (!matches.length && !refusal)
      return json({ ok: false, state: "not-held", error: "No server-held entry or matching cloud refusal remains." }, 409);
    const claimed = await claimDeviceQueueWithdrawal(env.SALT_LEDGER, id, device, body.fingerprint);
    if (claimed.error) {
      const racedDraft = await env.SALT_LEDGER.prepare("SELECT status,committed_at FROM draft WHERE id=?1").bind(id).first();
      return queueDraftConflict(racedDraft)
        || json({ ok: false, state: "ownership-conflict", error: claimed.error }, 409);
    }
    if (claimed.response) {
      let answer;
      try { answer = JSON.parse(claimed.response); }
      catch { return json({ ok: false, state: "withdrawal-pending", error: "The saved withdrawal answer is unreadable." }, 503); }
      return json({ ...answer, again: true });
    }
    if (matches.length) {
      const current = await env.SALT_QUEUE.get(matches[0].key);
      if (current == null) return json({ ok: false, state: "withdrawal-pending", error: "The server-held device queue changed; retry to finish withdrawal." }, 503);
      let record;
      try { record = JSON.parse(current); }
      catch { return json({ ok: false, state: "withdrawal-pending", error: "The device queue could not be read; withdrawal remains blocked." }, 503); }
      const same = record?.device === device && Array.isArray(record.queue)
        && record.queue.filter((entry) => entry?.at === id).length === 1
        && await makerRequestFingerprint("server-queue-entry", record.queue.find((entry) => entry?.at === id)) === body.fingerprint;
      if (!same) return json({ ok: false, state: "entry-changed", error: "The device queue changed; withdrawal remains blocked. Refresh the queue." }, 409);
      const queue = record.queue.filter((entry) => entry?.at !== id);
      await env.SALT_QUEUE.put(matches[0].key, JSON.stringify({
        ...record, updated: new Date().toISOString(), queue
      }));
      const saved = await env.SALT_QUEUE.get(matches[0].key);
      let after;
      try { after = saved == null ? null : JSON.parse(saved); } catch { after = null; }
      if (!after || after.device !== device || !Array.isArray(after.queue)
        || after.queue.some((entry) => entry?.at === id))
        return json({ ok: false, state: "withdrawal-pending", error: "Withdrawal remains blocked from drafting, but queue removal is unverified; retry." }, 503);
    } else if (!savedOwner && !ownerProof) {
      return json({ ok: false, state: "not-held", error: "No server-held device entry matches this timestamp." }, 409);
    }
    const remaining = (await deviceQueueRecords(env)).some((item) =>
      item.record.queue.some((entry) => entry?.at === id));
    if (remaining)
      return json({ ok: false, state: "withdrawal-pending", error: "Withdrawal remains blocked from drafting, but another device copy is present." }, 409);
    const answer = { ok: true, state: "withdrawn", withdrawn: id };
    if (!await finishDeviceQueueWithdrawal(env.SALT_LEDGER, id, device, body.fingerprint, answer))
      return json({ ok: false, state: "withdrawal-pending", error: "The queue was removed, but the withdrawal answer could not be recorded; retry." }, 503);
    return json(answer);
  } catch (error) {
    return json({ ok: false, state: "withdrawal-pending", error: String(error && error.message || error) }, 503);
  } finally {
    await releaseDeviceQueueLock(env.SALT_LEDGER, device, token);
  }
}

/* Union of every device's queue, for the drain and for eyeballing behind Access. */
async function handleQueueGet(env, strict = false) {
  if (!env.SALT_QUEUE) return json({ ok: false, error: "no KV binding" }, 500);
  const out = [];
  let cursor;
  do {
    const list = await env.SALT_QUEUE.list({ prefix: "q:", cursor });
    for (const raw of await kvTexts(env.SALT_QUEUE, list.keys.map((k) => k.name))) {   /* six at once, in the listed order */
      if (!raw) continue;
      try {
        const v = JSON.parse(raw);
        if (strict && !Array.isArray(v.queue)) throw new Error("queue shape");
        for (const entry of (v.queue || [])) out.push(entry);
      } catch (e) {
        if (strict) throw new Error("The Desk queue contains an unreadable entry; no maker input was added.");
        /* skip a corrupt key rather than fail the whole read */
      }
    }
    cursor = list.list_complete ? null : list.cursor;
  } while (cursor);
  // Dedupe by the entry's own stamp, newest wins, so two devices holding the same entry
  // (or a device that re-posted) never double it.
  const byAt = new Map();
  for (const e of out) byAt.set(e && e.at ? e.at : JSON.stringify(e), e);
  let withdrawn = new Set();
  if (env.SALT_LEDGER) {
    try {
      const receipts = await env.SALT_LEDGER.prepare(
        "SELECT id FROM maker_request WHERE operation='queue-withdraw'"
      ).all();
      withdrawn = new Set((receipts.results || []).map((row) => row.id.slice("queue-withdraw:".length)));
    } catch (error) {
      return json({ ok: false, error: "Withdrawal state could not be checked; the queue is unavailable." }, 503);
    }
  }
  const queue = [...byAt.values()].filter((entry) => !withdrawn.has(entry?.at))
    .sort((a, b) => ((a && a.at) || "") < ((b && b.at) || "") ? -1 : 1);
  return json({ ok: true, entries: queue.length, queue });
}

/* The encrypted vault. GET hands back the ciphertext so the phone can decrypt it with the
 * password; POST stores it, but only if it is the envelope shape (never plaintext). */
async function handleVaultGet(env) {
  if (env.VAULT_STORE === "pair") {
    const pair = await readVaultPair(env.SALT_LEDGER);
    return pair.ok ? json({ ok: true, vault: pair.names, revision: pair.revision, updated: pair.updated })
      : json(pair, pair.status);
  }
  if (!env.SALT_QUEUE) return json({ ok: true, vault: null });
  const raw = await env.SALT_QUEUE.get(VKEY);
  if (!raw) return json({ ok: true, vault: null });
  try {
    const v = JSON.parse(raw);
    // ids/locs are code maps, never names, so they are safe to return; keys omitted when
    // absent so the desk's loader does not wipe a device's own id state.
    const out = { ok: true, vault: v.vault || null, updated: v.updated || null };
    if (v.ids) out.ids = v.ids;
    if (v.locs) out.locs = v.locs;
    return json(out);
  } catch (e) { return json({ ok: false, error: "the vault could not be read" }, 500); }   // F14 review: read as none, the desk's next Add ID would seal one name over them all
}
async function handleVaultPost(request, env) {
  if (env.VAULT_STORE === "pair")
    return json({ ok: false, error: "Upgrade this writer to the revisioned vault pair. Unversioned writes are refused." }, 409);
  if (!env.SALT_QUEUE) return json({ ok: false, error: "no KV binding" }, 500);
  if (!writeOk(request, env)) return needsKey();
  let body;
  try { body = await request.json(); } catch (e) { return json({ ok: false, error: "bad json" }, 400); }
  const v = body && body.vault;
  if (v !== null && !isEnvelope(v)) {
    return json({ ok: false, error: "vault must be the encrypted {v,salt,iv,ct} envelope" }, 400);
  }
  await env.SALT_QUEUE.put(VKEY, JSON.stringify({
    updated: body.updated || null, vault: v, ids: body.ids || null, locs: body.locs || null
  }));
  return json({ ok: true });
}

/* THE PLACES ENVELOPE, the vault's second. The desk seals {<code>: {addr, lat, lng, src, at}, _base} with
 * the vault's own passphrase and posts only the envelope; an exact point is more than a name, so the read is keyed as well
 * as the write (the route sits in the keyed list in fetch). Only the four envelope fields are kept, and each must read as
 * base64, so a plaintext map, or an address slipped in beside the ciphertext, is refused and never stored. There is no
 * null: nothing on the desk clears the places, and a stray null would. */
const B64 = /^[A-Za-z0-9+/]+={0,2}$/;
const isSealed = (v) => isEnvelope(v) && B64.test(v.salt) && B64.test(v.iv) && B64.test(v.ct);
async function handleVaultAddr(request, env, m) {
  if (env.VAULT_STORE === "pair") {
    if (m !== "GET") return json({ ok: false, error: "Upgrade this writer to the revisioned vault pair. Unversioned writes are refused." }, 409);
    const pair = await readVaultPair(env.SALT_LEDGER);
    return pair.ok ? json({ ok: true, vault: pair.places, revision: pair.revision, updated: pair.updated })
      : json(pair, pair.status);
  }
  if (!env.SALT_QUEUE) return json({ ok: false, error: "no KV binding" }, 500);
  if (m === "GET") {
    const raw = await env.SALT_QUEUE.get(AKEY);
    if (!raw) return json({ ok: true, vault: null });
    try { const v = JSON.parse(raw); return json({ ok: true, vault: v.vault || null, updated: v.updated || null }); }
    catch (e) { return json({ ok: false, error: "the places vault could not be read" }, 500); }   // never read as none: the next save would seal one place over them all
  }

  if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
  let body;
  try { body = await request.json(); } catch (e) { return json({ ok: false, error: "bad json" }, 400); }
  const v = body && body.vault;
  if (!isSealed(v)) return json({ ok: false, error: "vault must be the encrypted {v,salt,iv,ct} envelope" }, 400);
  const at = typeof body.updated === "string" && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(body.updated) ? body.updated : null;
  await env.SALT_QUEUE.put(AKEY, JSON.stringify({ updated: at,
    vault: Object.assign({ v: 1, salt: v.salt, iv: v.iv, ct: v.ct }, Number.isInteger(v.it) && v.it > 0 ? { it: v.it } : {}) }));
  return json({ ok: true });
}

async function handleVaultPair(request, env, method) {
  if (env.VAULT_STORE !== "pair")
    return json({ ok: false, error: "The versioned vault is not enabled. Live vault authority is unchanged." }, 503);
  if (method === "GET") {
    const pair = await readVaultPair(env.SALT_LEDGER);
    return json(pair, pair.ok ? 200 : pair.status);
  }
  if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
  const text = await request.text();
  if (text.length > 1048576) return json({ ok: false, error: "The encrypted vault request is too large." }, 413);
  let body;
  try { body = JSON.parse(text); } catch { return json({ ok: false, error: "Send a ciphertext pair as JSON." }, 400); }
  const result = await commitVaultPair(env.SALT_LEDGER, body, "seed");
  return json(result.status === 409 ? { ...result, code: "vaultConflict" } : result, result.ok ? 200 : result.status);
}

/* `held` is the gate's list of the ids this pass drafted, so a new customer's yes filed at Send is spent once the gate is let go, by
   whichever pass drafts its row (his Send's own, or the minute's after a cut); `ctx` lets that approval ask its publish, which binds their account */
export async function recoverVaultInputs(env, id, held = null, ctx = null) {
  if (!held) {
    const drafted = [];
    const result = await withVaultWrite(env, () => recoverVaultInputs(env, id, drafted), true);
    if (drafted.length) await spendOwnFor(env, ctx, drafted);
    if (typeof result === "number") return result;
    if (id) throw new Error(result.error);
    return 0;
  }
  const rows = id ? [{ id }] : (await env.SALT_LEDGER.prepare(
    "SELECT id FROM vault_outbox WHERE state='pending' ORDER BY attempted_at,id LIMIT 25").all()).results || [];
  for (const row of rows) {
    try {
      await env.SALT_LEDGER.prepare("UPDATE vault_outbox SET attempted_at=?2 WHERE id=?1")
        .bind(row.id, new Date().toISOString()).run();
      await consumeVaultOutbox(env.SALT_LEDGER, row.id, async (entry) => {
      await queueSale(env, entry, true);
      await runDrafter(env);
      const draft = await env.SALT_LEDGER.prepare("SELECT status FROM draft WHERE id=?1").bind(entry.at).first();
      if (!draft) throw new Error("The filed vault input has not reached its draft. It remains pending recovery.");
      held.push(entry.at);
      return { ok: true };
      });
    } catch (error) {
      if (id) throw error;
      console.error("vault recovery pending: " + (/^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(row.id) ? row.id : "invalid-id"));
    }
  }
  return rows.length;
}

/* A NEW CUSTOMER IS READ AND BOOKED AS HIS OTHER ENTRIES ARE (src/own-yes.js).
   `reading` runs this road to its last check before the vault is written and answers the row the drafter would make, writing nothing; a Send with his
   yes is read again there and refused where the digest moved, nothing written; an equal one is filed once the pair is committed and before its entry
   is queued, and spent by the pass that drafts the row. The yes is off the body before its fingerprint, so a resend that lost it resumes the request. */
async function handleVaultInput(env, operation, body, { reading = false, ctx = null, actor = ADMIN_BY } = {}) {
  if (!env.SALT_LEDGER || !env.SALT_QUEUE)
    return json({ ok: false, error: "The transactional mirror and queue are required." }, 503);
  if (!body || typeof body !== "object" || Array.isArray(body) || !body.pair)
    return json({ ok: false, error: "This ID/place client needs both ciphertext envelopes and the expected pair revision." }, 409);
  if (reading && !ownYesScope(operation, body)) return json({ ok: true, off: true });
  if (reading && !await ownYesOn(env.SALT_LEDGER)) return json({ ok: true, off: true, switched: "off" });
  const inScope = !reading && ownYesScope(operation, body);   /* out of it a body carrying yes is refused by its builder, as any unknown field is */
  const yes = inScope && typeof body.yes === "string" && /^[0-9a-f]{64}$/.test(body.yes) ? body.yes : null;
  if (inScope) delete body.yes;
  const { pair, ...input } = body;
  const fingerprint = await makerRequestFingerprint("vault-input:" + operation, body);
  const receipt = await env.SALT_LEDGER.prepare(
    "SELECT request_fingerprint,revision,operation FROM vault_receipt WHERE id=?1").bind(input.at).first();
  if (receipt) {
    if (reading) return json({ ok: true, off: true });   /* already sent: the page sends it as it stands */
    if (receipt.request_fingerprint !== fingerprint || receipt.operation !== operation)
      return json({ ok: false, error: "That vault input id already carries different content." }, 409);
    await recoverVaultInputs(env, input.at, null, ctx);
    const outbox = await env.SALT_LEDGER.prepare("SELECT id FROM vault_outbox WHERE id=?1").bind(input.at).first();
    if (outbox) try { await spendOwnYes(env, ctx, fingerprint); } catch (e) { console.log("own yes: " + String((e && e.message) || e)); }   /* a yes filed before a cut, spent by its resend */
    return json({ ok: true, replay: true, revision: receipt.revision, vaultOnly: !outbox,
      ...(outbox ? { draft: input.at, ...await vaultOwnAnswer(env.SALT_LEDGER, input.at, fingerprint) } : {}) });
  }
  if (Object.keys(pair).some((key) => !["expectedRevision", "names", "places"].includes(key))
    || JSON.stringify(input.vault ?? null) !== JSON.stringify(operation === "place" ? null : pair.names)
    || input.addrVault !== undefined && JSON.stringify(input.addrVault) !== JSON.stringify(pair.places))
    return json({ ok: false, error: "The input envelopes must match its ciphertext pair." }, 400);
  const book = await readBook(env.SALT_LEDGER);
  const points = operation === "place" ? Object.values(input.places || {}) : input.geo ? [input.geo] : [];
  for (const point of points)
    if (!await officialVaultPoint(point, book && book.state && book.state.PLACED))
      return json({ ok: false, error: "A public locality must be on the official place list or gazetteer; exact addresses stay encrypted." }, 400);
  /* a locality typed by hand is filed in the list's own spelling, whatever page sent it */
  const placed = book && book.state && book.state.PLACED;
  if (operation === "place" && input.places)
    input.places = Object.fromEntries(Object.entries(input.places).map(([code, point]) => [code, vaultLocalityPoint(point, placed)]));
  else if (input.geo) input.geo = vaultLocalityPoint(input.geo, placed);
  const built = makerLedgerInput(operation, input, book);
  if (built.error) return json({ ok: false, error: built.error }, 400);
  const entry = built.entry || null;
  if (entry && operation === "place") entry.payload.places = input.places;
  if (entry) {
    const proposed = draftRow(entry, book);
    if (proposed.skip) return json({ ok: false, error: proposed.skip }, 409);
    const queued = (await (await handleQueueGet(env, true)).json()).queue;
    const draft = await env.SALT_LEDGER.prepare("SELECT entry FROM draft WHERE id=?1").bind(input.at).first();
    if (queued.some((item) => item.at === input.at) || draft)
      return json({ ok: false, error: "That request id already names a queued or drafted input." }, 409);
  }
  /* idea 5: the road's last check before the vault is written: a reading answers the row, a Send with his yes is read again */
  let ownHash = null;
  if (reading || yes && await ownYesOn(env.SALT_LEDGER)) {
    const r = entry && ownEntries([entry]) ? await ownReading(env.SALT_LEDGER, book, [entry]) : null;
    if (!r) { if (reading) return json({ ok: true, off: true }); }   /* a Send goes as before, unbooked */
    else if (r.skip) { if (reading) return json({ ok: false, error: "The Desk would not draft it: " + r.skip }, 409); }
    else if (reading) return json({ ok: true, reading: r.reading, hash: r.hash });
    else if (r.hash !== yes) return json({ ok: false, differs: true, reading: r.reading, hash: r.hash, error: "The figures moved since you read them. Read them again, then send." }, 409);
    else ownHash = r.hash;
  }
  const committed = await commitVaultPair(env.SALT_LEDGER, { at: input.at, ...pair }, operation, entry, fingerprint);
  if (!committed.ok) return json({ ...committed, code: "vaultConflict" }, committed.status);
  if (ownHash) await fileOwnYes(env.SALT_LEDGER, [entry], fingerprint, ownHash, new Date().toISOString(), actor);
  await recoverVaultInputs(env, input.at, null, ctx);
  if (ownHash) try { await spendOwnYes(env, ctx, fingerprint); } catch (e) { console.log("own yes: " + String((e && e.message) || e)); }   /* the pass above spent it if it made the row; this spends it where the minute's pass drafted the row between the commit and the filing */
  return json({ ok: true, revision: committed.revision, vaultOnly: !entry,
    ...(entry ? { draft: input.at, queued: true, ...await vaultOwnAnswer(env.SALT_LEDGER, input.at, fingerprint) } : {}) });
}

/* what his yes did to a new customer, for the page's line: the draft's status and, where it was not booked, why; nothing where no yes was filed for the request */
async function vaultOwnAnswer(db, id, request) {
  let own = null;
  try { own = await db.prepare("SELECT status,why FROM own_yes WHERE id=?1 AND request=?2").bind(id, request).first(); } catch (e) { own = null; }
  if (!own) return {};
  const draft = await db.prepare("SELECT status FROM draft WHERE id=?1").bind(id).first();
  return { status: draft ? draft.status : "queued", ...(own.status !== "applied" ? { own: { status: own.status, why: own.why || null } } : {}) };
}

/* THE SLIP KEY, the vault's third envelope: {updated, vault: the sealed private half, pub: the public
 * half}. Only `node tools/seed-vault.mjs --slip-key` writes it, through wrangler, so there is no POST: nothing on the desk
 * could replace the key every slip is sealed to. Read with the key, as the places are; the desk opens it on the unlock. */
async function handleVaultKey(env, m) {
  if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
  if (!env.SALT_QUEUE) return json({ ok: true, vault: null });
  const raw = await env.SALT_QUEUE.get(KKEY);
  if (!raw) return json({ ok: true, vault: null });
  try { const v = JSON.parse(raw); return json({ ok: true, vault: v.vault || null, pub: v.pub || null, updated: v.updated || null }); }
  catch (e) { return json({ ok: false, error: "the slip key could not be read" }, 500); }
}

/* A MAPS SHORT LINK OPENED FOR THE DESK, AND NOTHING KEPT. A maps.app.goo.gl link carries no point until it is
 * followed, and the desk cannot follow it itself (rule 4: its CSP is self only, and it loads nothing third party). So the
 * desk posts the link here, keyed, and this follows ONE redirect with redirect "manual" and answers the Location, which the
 * desk reads as it reads any link. Only https://maps.app.goo.gl/<id> is opened: any other host, scheme, port or a
 * credential is refused before a fetch is made, so this is never a door to anywhere else. Nothing is stored and nothing is
 * logged: the link rides in the body, which the invocation log does not keep, and traces are off (wrangler.jsonc). Google
 * is an allowed service, and a redirect needs no key.
 * One convention on every surface: the opener is the Counter's own, stmt/place.js mapsOpen, a pure
 * module with the fetch passed in, so a short link opens alike on the Desk, Salt Admin and the Counter: Google's two short
 * forms and Apple's (an iPhone's share), each hop checked against those hosts again, an Apple place page read for its point. */
async function handleGeoExpand(request) {
  let b = null;
  try { b = await request.json(); } catch (e) { return json({ ok: false, error: "bad json" }, 400); }
  const out = await mapsOpen(b && b.url, fetch);
  if (!out.ok) return json({ ok: false, error: out.error }, out.status || 502);
  return json({ ok: true, location: out.location });
}

/* THE LEDGER STORE, READ ONLY.
 *
 * The book also lives in D1, seeded from the master by tools/d1.mjs. This serves it.
 *
 * IT IS A MIRROR AND IT SAYS SO IN EVERY RESPONSE, and it names the store that is the source as
 * every guard of the flip reads it (sourceMode, D1 `book_source`): the Book, while this mirror
 * stands still; git's book before the flip, or after a flip back. A reader that quietly preferred
 * this endpoint would be reading a copy that can silently fall behind. `snapshot` carries the
 * desk version and the seed time so a caller can tell how far behind it is.
 *
 * There is no write path on purpose. Adding one would create exactly a second source of truth.
 */
/* STATEMENTS OF ACCOUNT ARE NOT SERVED HERE: that would put the one address a customer ever holds
 * one path segment from an open desk. They live on their own Worker, with a cryptic name of its own
 * and its own KV store: stmt/worker.js and wrangler.stmt.jsonc. Nothing on this Worker is meant for
 * anyone but the owner, and nothing a customer holds points at it. */

async function handleLedger(env, url) {
  if (!env.SALT_LEDGER) return json({ ok: false, error: "no ledger binding" }, 503);
  const rest = url.pathname.replace(/^\/ledger\/?/, "").replace(/\/+$/, "");
  try {
    if (!rest) {
      const snap = await env.SALT_LEDGER.prepare("SELECT v,stamped,sha,rows,at FROM snapshot WHERE one=1").first();
      if (!snap) return json({ ok: true, seeded: false, note: "the store is empty; seed it with tools/d1.mjs --seed" });
      const counts = await env.SALT_LEDGER.prepare("SELECT collection, COUNT(*) n FROM entry GROUP BY collection ORDER BY collection").all();
      const by = {};
      for (const r of (counts.results || [])) by[r.collection] = r.n;
      const book = await sourceMode(env.SALT_LEDGER) === "book";
      return json({ ok: true, seeded: true, snapshot: snap, counts: by,
        source: book ? "D1's mirror of the ledger, standing still since the flip; the Book is the source" : "D1's mirror of git's book, which is the source" });
    }
    if (rest === "state") {
      const rs = await env.SALT_LEDGER.prepare("SELECT key,doc FROM state ORDER BY key").all();
      const out = {};
      for (const r of (rs.results || [])) { if (String(r.key).startsWith("__")) continue; out[r.key] = JSON.parse(r.doc); }
      return json({ ok: true, state: out });
    }
    if (!/^[A-Za-z_]{1,32}$/.test(rest)) return json({ ok: false, error: "not a collection" }, 404);
    const rs = await env.SALT_LEDGER.prepare("SELECT doc FROM entry WHERE collection=?1 ORDER BY seq").bind(rest).all();
    const rows = (rs.results || []).map((r) => JSON.parse(r.doc));
    if (!rows.length) {
      /* AN EMPTY COLLECTION IS NOT A MISSING ONE. selfUseLog and lostDemand are both empty
         today; answering 404 for them would report the book as not having the concept. */
      const known = await env.SALT_LEDGER.prepare("SELECT doc FROM state WHERE key='__collections'").first();
      const list = known ? JSON.parse(known.doc) : [];
      if (!list.includes(rest)) return json({ ok: false, error: "unknown collection: " + rest }, 404);
    }
    return json({ ok: true, collection: rest, entries: rows.length, rows });
  } catch (e) {
    return json({ ok: false, error: String((e && e.message) || e) }, 500);
  }
}

/* THE APPROVAL STEP.
 *
 * A queued entry does not become a ledger row unattended. A drafter writes the proposed ROW,
 * this stores it as `pending`, the phone shows it with its cost and margin beside the price,
 * and a tap approves or rejects it. Only approved rows are read back by the commit run.
 *
 * WHAT IS APPROVED IS THE ROW, and migrations/0002_draft.sql explains why: an entry can be
 * well-formed and wrong, and only the row shows it.
 *
 * READS ARE OPEN, DECISIONS ARE NOT. That matches the posture of the rest of this Worker:
 * anyone with the URL reads the book, nobody without the key writes to it. A
 * decision is a write in the fullest sense, since an approved row reaches the master.
 */
const DRAFT_COLS = "id,status,collection,entry,row,reasoning,flags,party,product,date,qty,total,cost,amends,amend_kind,drafter,drafted_at,decided_at,decided_by,committed_at,live_at";

function draftOut(r) {
  const parse = (s, fallback) => { try { return s == null ? fallback : JSON.parse(s); } catch (e) { return fallback; } };
  return {
    id: r.id, status: r.status, collection: r.collection,
    entry: parse(r.entry, null), row: parse(r.row, null),
    reasoning: r.reasoning, flags: parse(r.flags, []),
    party: r.party, product: r.product, date: r.date,
    qty: r.qty, total: r.total, cost: r.cost,
    /* NULL on a new row. Present on an amendment, and then `row` is the TARGET as it stands
       rather than a row to append: see migrations/0004_amend.sql. */
    amends: r.amends || null, amendKind: r.amend_kind || null,
    drafter: r.drafter, draftedAt: r.drafted_at,
    decidedAt: r.decided_at, decidedBy: r.decided_by, committedAt: r.committed_at,
    liveAt: r.live_at || null   /* when the deploy proved the phone was serving the row */
  };
}

async function handleDraftsGet(env, url) {
  if (!env.SALT_LEDGER) return json({ ok: false, error: "no ledger binding" }, 503);
  const want = url.searchParams.get("status") || "pending";
  const all = want === "all";
  if (!all && !["pending", "approved", "rejected"].includes(want)) {
    return json({ ok: false, error: "status must be pending, approved, rejected or all" }, 400);
  }
  /* `uncommitted` is what the commit run asks for: approved and not yet in the master. It is
     a separate question from `approved`, because an approved row stays approved forever. */
  const uncommitted = url.searchParams.get("uncommitted") === "1";
  let sql = `SELECT ${DRAFT_COLS} FROM draft`;
  const binds = [];
  const where = [];
  if (!all) { where.push("status=?"); binds.push(want); }
  if (uncommitted) where.push("committed_at IS NULL");
  if (where.length) sql += " WHERE " + where.join(" AND ");
  sql += " ORDER BY drafted_at";
  const db = env.SALT_LEDGER, extras = want === "pending" && !uncommitted;
  /* ONE ROUND OF QUESTIONS, NOT FOUR. The rows, the live yes, the refused list and the clock do not depend on one
     another, so they go to the store together and each still answers or fails alone: a store before migrations/0011, the `refused`
     table or the clock column marks nothing, lists none or says no clock, and the drafts still answer. */
  const [rs, pr, rr, last] = await Promise.all([
    db.prepare(sql).bind(...binds).all(),
    soft(() => db.prepare("SELECT draft_id,stage,shown,at FROM preapproval WHERE status='differs' AND draft_id IS NOT NULL").all()),
    extras ? soft(() => db.prepare("SELECT id,entry,why,party,source,seen_at FROM refused ORDER BY id").all()) : null,
    /* THE CLOCK RIDES ALONG. The last committed draft's three timestamps, so the Approve view can say how long the last tap
       took to reach the phone without a second round trip and without reading every approved row there has ever been: one entry
       of `draft_committed` (migrations/0012), where it read and sorted the whole table before. Pending view only. */
    extras ? soft(() => db.prepare("SELECT id,party,decided_at,live_at,committed_at FROM draft WHERE committed_at IS NOT NULL ORDER BY committed_at DESC LIMIT 1").first()) : null
  ]);
  const drafts = (rs.results || []).map(draftOut);
  /* S11 (D6): A ROW THAT DIFFERS FROM WHAT HE SAID YES TO waits here marked, with what he was shown beside it */
  if (pr) {
    const by = new Map((pr.results || []).map((r) => [r.draft_id, r]));
    for (const d of drafts) {
      const p = d.status === "pending" && by.get(d.id);
      if (p) { let shown = null; try { shown = JSON.parse(p.shown); } catch (e) { shown = null; }
        d.preapproval = { state: "differs", says: "differs from what you saw", stage: p.stage, at: p.at, shown }; }
    }
  }   /* a store before migrations/0011 marks nothing */
  /* NOW AND AFTER, the engine's figures for each pending sale, so the approve card reads them and computes
     nothing (src/approve-figures.js). Pending view only; a mirror that cannot be read leaves the drafts as they were. The two reads
     it needs, the approved amendments and the book, are asked together. */
  if (extras && drafts.some((d) => d.status === "pending" && d.collection === "sales")) {
    try {
      /* S3: the book first, so the amendments on their way are those its own bound leaves out (one read, no straddle) */
      const book = await readBook(db);
      const wr = await db.prepare(`SELECT ${DRAFT_COLS} FROM draft WHERE status='approved' AND ${unfolded(boundOf(book))} AND collection='sales' AND amends IS NOT NULL ORDER BY id`).all();
      approveFigures(book, drafts, (wr.results || []).map(draftOut));
    } catch (e) { for (const d of drafts) delete d.figures; }
  }

  /* THE REFUSED LIST RIDES ALONG, and it is a separate key rather than a fourth status for
     the reason migrations/0003 gives: these carry no proposed row and can never be approved.
     It is returned on the same response because the phone wants both at the same moment and
     a second round trip on a phone is a second chance to be offline. Only on the default
     pending view: asking for approved or rejected rows is a different question. */
  let refused = [];
  if (rr) {   /* an older store has no `refused` table; the drafts still answer */
    refused = (rr.results || []).map((r) => {
      let entry = null;
      try { entry = JSON.parse(r.entry); } catch (e) { /* show the reason even if the entry is unreadable */ }
      return { id: r.id, entry, why: r.why, party: r.party, source: r.source, seenAt: r.seen_at };
    });
  }
  let clock = null;   /* a store without the column answers the drafts and no clock */
  if (last) clock = { id: last.id, party: last.party, decidedAt: last.decided_at, liveAt: last.live_at || null, committedAt: last.committed_at };
  return json({ ok: true, count: drafts.length, drafts, refused, refusedCount: refused.length, clock });
}

async function handleDraftPost(request, env) {
  if (!env.SALT_LEDGER) return json({ ok: false, error: "no ledger binding" }, 503);
  if (!writeOk(request, env)) return needsKey();
  let b;
  try { b = await request.json(); } catch (e) { return json({ ok: false, error: "bad json" }, 400); }
  const id = b && typeof b.id === "string" ? b.id.trim() : "";
  if (!id) return json({ ok: false, error: "id is required and is the queue entry's own 'at'" }, 400);
  if (!b.row || typeof b.row !== "object") return json({ ok: false, error: "row is required: a draft with no proposed row is just a queue entry" }, 400);
  if (!b.entry || typeof b.entry !== "object") return json({ ok: false, error: "entry is required" }, 400);
  const reasoning = typeof b.reasoning === "string" ? b.reasoning.trim() : "";
  if (!reasoning) return json({ ok: false, error: "reasoning is required: an unexplained row cannot be reviewed" }, 400);
  const collection = b.collection === "purchases" ? "purchases" : "sales";
  const drafter = (typeof b.drafter === "string" && b.drafter.trim()) || "unknown";
  const num = v => (typeof v === "number" && isFinite(v)) ? v : null;
  /* INSERT OR IGNORE, never REPLACE. Re-drafting an id that has already been decided must not
     quietly reopen it, or a decision could be undone by whatever runs next. */
  const res = await env.SALT_LEDGER.prepare(
    `INSERT OR IGNORE INTO draft
       (id,status,collection,entry,row,reasoning,flags,party,product,date,qty,total,cost,drafter,drafted_at)
     VALUES (?1,'pending',?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14)`
  ).bind(
    id, collection, JSON.stringify(b.entry), JSON.stringify(b.row), reasoning,
    JSON.stringify(Array.isArray(b.flags) ? b.flags : []),
    b.row.customer || b.row.supplier || null,
    b.row.product || (collection === "sales" ? "salt" : null),
    b.row.date || null, num(b.row.qty), num(b.row.total), num(b.row.cost),
    drafter, new Date().toISOString()
  ).run();
  const created = !!(res.meta && res.meta.changes);
  return json({ ok: true, id, created, existed: !created });
}

/* AN APPROVAL RINGS THE STAGE (approve, stage, fold, commit, push and deploy together, or within
 * minutes).
 *
 * The tap dispatches cloud-commit.yml, which stages the approved rows at once and rings the fold
 * routine by pushing the `stage` branch. The fold, the deploy and the mark-committed step hold the
 * judgement and the credentials; this Worker only starts the clock. The hourly stage still finds an
 * approved row whatever the dispatch does.
 *
 * GitHub, not the routine API, because the stage has to run first in any case, and because
 * the token that can fire a routine is the owner's claude.ai identity, which does not belong in
 * a Worker. A fine-grained GitHub token scoped to this repo's Actions can do nothing else.
 *
 * waitUntil, not await, for the reason the drafter gives: the phone must get its 200 for the
 * DECISION at once, and a dispatch fault must never undo one. Silent when SALT_GITHUB_TOKEN is
 * unset, so the gate is safe to deploy before the secret exists: the hourly stage still runs,
 * and a fold on request still works. Five taps in a row are five dispatches; the lock on job
 * `chain` runs one and holds one pending (a newer pending run replaces an older, and a chain reads
 * D1 when it starts), and the stage's own guard stands the extras down. The suite is its own job
 * and takes no lock, so no dispatch waits behind one. A dispatch that is lost is rung again by
 * redispatchStale below, on the minute cron.
 *
 * THE GITHUB APP. A fine-grained token lapses or is refused, and every fold then waits on GitHub's
 * hourly schedule, which fires only a few times a day. With GH_APP_KEY set, the Worker signs as the
 * app salt-desk-dispatch-mk (Actions read and write on this repo alone) and trades that for an
 * installation token of one hour, held in this isolate until five minutes before it lapses: nothing
 * for him to renew. The key is PKCS#8 (`openssl pkcs8 -topk8 -nocrypt`); GitHub's own download is
 * PKCS#1, and the failure says so. SALT_GITHUB_TOKEN is the fallback while GH_APP_KEY is unset. A
 * refused dispatch logs GitHub's reason beside its status, so a 400 is never read blind. */
const STAGE_REPO = "maakmal97/salt-command";
const STAGE_APP_ID = "5222854";
const GH_HEADERS = { accept: "application/vnd.github+json", "user-agent": "salt-command" };
let appToken = null;
const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function ghRefusal(r, what) {
  let why = "";
  try { why = (await r.text()).slice(0, 200); } catch (e) { why = ""; }
  return what + " " + r.status + (why ? " " + why : "");
}
async function appInstallToken(env) {
  const pem = String(env.GH_APP_KEY);
  if (/BEGIN RSA PRIVATE KEY/.test(pem)) throw new Error("GH_APP_KEY is PKCS#1; convert it with openssl pkcs8 -topk8 -nocrypt");
  if (appToken && appToken.until - Date.now() > 5 * 60000) return appToken.token;
  const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----|\s+/g, "")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const now = Math.floor(Date.now() / 1000), enc = (o) => b64url(new TextEncoder().encode(JSON.stringify(o)));
  const head = enc({ alg: "RS256", typ: "JWT" }) + "." + enc({ iat: now - 60, exp: now + 540, iss: STAGE_APP_ID });
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(head)));
  const as = { ...GH_HEADERS, authorization: "Bearer " + head + "." + b64url(sig) };
  const inst = await fetch("https://api.github.com/repos/" + STAGE_REPO + "/installation", { headers: as });
  if (!inst.ok) throw new Error(await ghRefusal(inst, "app installation"));
  const { id } = await inst.json();
  const t = await fetch("https://api.github.com/app/installations/" + id + "/access_tokens", {
    method: "POST", headers: { ...as, "content-type": "application/json" },
    body: JSON.stringify({ repositories: ["salt-command"], permissions: { actions: "write" } })
  });
  if (!t.ok) throw new Error(await ghRefusal(t, "app token"));
  const j = await t.json();
  appToken = { token: j.token, until: Date.parse(j.expires_at) || Date.now() + 50 * 60000 };
  return j.token;
}
const dispatchArmed = (env) => !!(env.GH_APP_KEY || env.SALT_GITHUB_TOKEN);
/* `reason` names the run on GitHub (the workflow's run-name); the workflow declares it, and GitHub refuses
   a dispatch carrying an input it does not declare (422), so the workflow lands before this does */
function stageOnApproval(env, ctx, reason = "approval") {
  if (!ctx || typeof ctx.waitUntil !== "function" || !dispatchArmed(env)) return;
  ctx.waitUntil((async () => {
    try {
      /* S5f-3: with the Book as the source nothing is folded, so a dispatch asks the chain for the publish alone, and says so in the run's name (the chain stages nothing in that world) */
      if (env.SALT_LEDGER && !/^publish/.test(String(reason)) && await sourceMode(env.SALT_LEDGER) === "book") reason = "publish: " + reason;
      const token = env.GH_APP_KEY ? await appInstallToken(env) : env.SALT_GITHUB_TOKEN;
      const r = await fetch("https://api.github.com/repos/" + STAGE_REPO + "/actions/workflows/cloud-commit.yml/dispatches", {
        method: "POST",
        headers: { ...GH_HEADERS, authorization: "Bearer " + token, "content-type": "application/json" },
        body: JSON.stringify({ ref: "master", inputs: { stage_only: "true", reason: String(reason).slice(0, 80) } })
      });
      console.log(r.ok ? "stage dispatch: " + r.status : await ghRefusal(r, "stage dispatch:"));
    } catch (e) {
      console.log("stage dispatch FAILED, the hourly stage will catch it: " + String((e && e.message) || e));
    }
  })());
}

/* THE RE-DISPATCH LADDER. The dispatch on a tap is one POST with no
 * retry: GitHub down, a lapsed token or a run dropped under load, and the approval waited for the
 * hourly net. The minute cron now rings the stage again while an approved row is uncommitted, at
 * 15, 30 and 60 minutes after the NEWEST approval, once per rung, then leaves it to the hourly net.
 * The rung is read from the approval's age, not the last try, so a KV read up to a minute stale
 * costs at most one extra dispatch, which the stage's guard stands down. The mark is written
 * BEFORE the dispatch, so a lapsed token, a 4xx or a thrown fetch all count as tries: a batch the
 * fold refuses stays approved and uncommitted for good, and nothing may ring for ever over it.
 * A newer approval starts the ladder again. The healthy chain takes about 8 minutes plus its
 * queue, so the first rung at 15 seldom rings a chain that is merely slow; if it does, the extra
 * run waits behind it on the lock, finds nothing to stage and deploys nothing. It runs every
 * minute, so it reads through `draft_status_committed` (migrations/0012): the uncommitted approved
 * rows alone, never every approved row there has ever been. */
const REDISPATCH_KEY = "stage:redispatch";
const REDISPATCH_MIN = [15, 30, 60];
async function redispatchStale(env, ctx, now) {
  if (!env.SALT_LEDGER || !env.SALT_QUEUE || !dispatchArmed(env)) return { waiting: 0 };
  if (await sourceMode(env.SALT_LEDGER) === "book") return { waiting: 0, book: true };   /* S5f-3: an approved row waits for no fold when the Book is the source: the tap booked it, the net books the rest */
  const r = await env.SALT_LEDGER.prepare(
    "SELECT COUNT(*) AS n, MAX(decided_at) AS newest FROM draft WHERE status='approved' AND committed_at IS NULL").first();
  if (!r || !r.n || !r.newest) return { waiting: 0 };
  let mark = null;
  try { mark = await env.SALT_QUEUE.get(REDISPATCH_KEY, "json"); } catch (e) { mark = null; }   /* unreadable: start again */
  const tries = mark && mark.newest === r.newest ? (mark.tries || 0) : 0;
  if (tries >= REDISPATCH_MIN.length) return { waiting: r.n, newest: r.newest, tries, silent: true };
  const age = (now.getTime() - Date.parse(r.newest)) / 60000;
  if (!Number.isFinite(age) || age < REDISPATCH_MIN[tries]) return { waiting: r.n, newest: r.newest, tries };
  await env.SALT_QUEUE.put(REDISPATCH_KEY, JSON.stringify({ newest: r.newest, tries: tries + 1, at: now.toISOString() }));
  stageOnApproval(env, ctx, "re-dispatch " + (tries + 1) + " of " + REDISPATCH_MIN.length);
  return { did: true, waiting: r.n, newest: r.newest, tries: tries + 1, last: tries + 1 === REDISPATCH_MIN.length };
}

async function makerRegistrationApprovalFault(env, current) {
  let entry, row;
  try { entry = JSON.parse(current.entry || "{}"); row = JSON.parse(current.row || "{}"); }
  catch { return { error: "The trade's Add ID dependency could not be read.", status: 409 }; }
  const candidates = [entry];
  if (entry.makerRequest && entry.payload?.direction === "SELL" && typeof row.trip === "string") {
    const siblings = await env.SALT_LEDGER.prepare(`SELECT entry FROM draft
      WHERE status='pending' AND committed_at IS NULL AND collection='sales' AND id<>?1
        AND json_extract(row,'$.trip')=?2`).bind(current.id, row.trip).all();
    try { candidates.push(...(siblings.results || []).map((item) => JSON.parse(item.entry || "{}"))); }
    catch { return { error: "The shared trip's Add ID dependencies could not be read.", status: 503 }; }
  }
  const trades = candidates.filter((item) => item.makerRequest && item.payload?.mode === "new"
    && ["BUY", "SELL"].includes(item.payload.direction));
  if (!trades.length) return null;
  const book = await readBook(env.SALT_LEDGER);
  if (!book.version) return { error: "The Desk mirror is being seeded; the trade's Add ID cannot be verified yet.", status: 503 };
  const roster = book.state.roster || [];
  const codes = [...new Set(trades.flatMap((item) => [item.payload?.party, item.payload?.assoc, item.payload?.downstream]
    .filter((code) => typeof code === "string" && !roster.includes(code))))];
  if (!codes.length) return null;
  if (env.VAULT_STORE !== "pair")
    return { error: "This trade's new party needs a verified Add ID from the encrypted-pair store.", status: 503 };
  let registrations;
  try { registrations = await readVaultRegistrations(env.SALT_LEDGER); }
  catch { return { error: "The trade's Add ID could not be verified against the vault receipts and outbox.", status: 503 }; }
  for (const item of trades) {
    const payload = item.payload || {};
    const required = [...new Set([payload.party, payload.assoc, payload.downstream]
      .filter((code) => typeof code === "string" && !roster.includes(code)))];
    if (!required.length) continue;
    const stated = item.registrationDependencies;
    if (!Array.isArray(stated) || stated.length !== required.length
      || stated.some((dependency) => !dependency || Object.keys(dependency).sort().join(",") !== "code,id"
        || typeof dependency.code !== "string" || typeof dependency.id !== "string"))
      return { error: "A new party needs its verified Add ID approved before this trade.", status: 409 };
    for (const code of required) {
      const dependencies = stated.filter((dependency) => dependency.code === code);
      const matching = registrations.filter((registration) => registration.code === code);
      const registration = matching.find((candidate) => candidate.id === dependencies[0]?.id);
      if (dependencies.length !== 1 || matching.length !== 1 || !registration
        || registration.status !== "approved" || registration.id !== dependencies[0].id)
        return { error: code + " needs an approved, receipt- and outbox-matched Add ID before this trade.", status: 409 };
    }
  }
  return null;
}

/* PUBLISH ON CHANGE, NOT ON THE CLOCK. Every Cloud commit run but the key probe
 * publishes the statements (rule 8), and a stage_only run is the one to ask for: it shares the chain's lock, so it never
 * publishes an older checkout over a newer one. It is never sent while a run waits in the group (cloudCommitWaiting): a
 * newer pending run replaces the older, and a push run replaced by it would lose its deploy. What a sealed statement or list reads from outside git asks for one here:
 *   - a write road marks KV `publish:wanted` {at, reason} (wantPublish): today the restock date, written by /expected (the Desk's Enter)
 *     and, since Vendors part 4, by an approval of a purchase that carries an expected day or a correction of one
 *     (afterApproval, then restockAfterApproval in src/expected-day.js, which marks it only when the site took the date);
 *   - the Kuala Lumpur day asks once between 00:05 and 03:00 MYT, since the drift (days since the last order, the oldest
 *     overdue), the restock date's lapse and the week line move with the day alone. Outside that window it asks nothing, so a
 *     missed window waits for the four-a-day net in cloud-commit.yml, 00:23 and 06:23 MYT among them.
 * The minute cron dispatches one stage_only run when the mark is newer than the last such dispatch and five minutes have
 * passed since it. The dispatch mark is written first, as the ladder's is: a failed dispatch is logged, not retried, and
 * the next write or the GitHub net publishes. What git carries needs none of this: a version moves public/rev.json, and
 * that push publishes. */
const PUBLISH_WANTED_KEY = "publish:wanted", PUBLISH_SENT_KEY = "publish:dispatched", PUBLISH_DAY_KEY = "publish:day";
const PUBLISH_GAP_MIN = 5, PUBLISH_DAY_FROM_MIN = 5, PUBLISH_DAY_UNTIL_MIN = 180;
const KL_MS = 8 * 3600000;
/* F4's restock day, set on the Desk (POST /expected) or, from Salt Admin (/_internal/maker/expected): ONE COPY, so the two roads cannot
   drift. A book the master does not hold is refused here, before the relay: its ids are the PRICING snapshot's byProduct, which the desk derives from
   PROD_IDS. The day's own rules are the Counter's (expectedSet). The date is sealed into every price list at publish, and it lives outside git: a set
   asks for one. Answers {status, body} for the route to send as it is. */
async function setExpected(env, b) {
  let ids = null;
  try { const bk = await readBook(env.SALT_LEDGER); ids = bk.pricing && bk.pricing.byProduct ? Object.keys(bk.pricing.byProduct) : null; } catch { ids = null; }
  if (!ids || !ids.length) return { status: 503, body: { ok: false, error: "the live book's products could not be read" } };
  if (!b || typeof b.product !== "string" || !ids.includes(b.product)) return { status: 400, body: { ok: false, error: "that is not one of the book's products" } };
  const r = await expectedRelay(env, "POST", b);
  if (r.ok) await wantPublish(env, "restock date");
  return { status: r.ok ? 200 : (r.status || 502), body: r };
}
async function wantPublish(env, reason, now = new Date()) {
  if (!env.SALT_QUEUE) return false;
  try { await env.SALT_QUEUE.put(PUBLISH_WANTED_KEY, JSON.stringify({ at: now.toISOString(), reason })); return true; }
  catch (e) { console.log("publish mark FAILED (" + reason + "): " + String((e && e.message) || e)); return false; }
}
/* The id of a Cloud commit run whose job `chain` has not started, 0 for none, null when GitHub did not answer. THE LOCK IS
   THE JOB'S, not the run's (cloud-commit.yml), so a run waiting on it may read in_progress: a run not yet started counts at
   once, and a run in progress is asked for its jobs. Scope: the publish roads only; an approval's tap and the ladder dispatch
   as before. Two holes are accepted: a hand-sent probe_key run waiting counts as cover though it publishes nothing, and a
   push run that turns pending between this read and the dispatch, seconds, is still replaced; the net publishes either way. */
const RUN_WAITING = ["queued", "pending", "waiting", "requested"];
/* A RUN GITHUB NEVER STARTED COVERS NOTHING: a dispatch can sit `queued` with no job, covering every
   mark behind it. A run still `queued` at the run's own level has not reached the lock (the lock is the job's), so a newer dispatch replaces
   nothing. Past STUCK_MIN it is asked for its jobs (whether GitHub shows a
   run whose chain waits on the lock as queued is unverified), and only a run with no chain job at all is passed over; a chain job waiting still covers. */
const STUCK_MIN = 10;
/* the age is the latest attempt's (run_started_at, reset by a re-run), as the export's neverStarted reads it, so a re-run just queued still covers */
const runStuck = (run, now) => { const from = Date.parse(run.run_started_at || run.created_at); return run.status === "queued" && Number.isFinite(from) && now - from > STUCK_MIN * 60000; };
async function cloudCommitWaiting(env, now = Date.now()) {
  const said = (why) => { console.log("publish: the runs did not read: " + why); return null; };
  try {
    const token = env.GH_APP_KEY ? await appInstallToken(env) : env.SALT_GITHUB_TOKEN;
    const get = (path) => fetch("https://api.github.com/repos/" + STAGE_REPO + "/actions/" + path, { headers: { ...GH_HEADERS, authorization: "Bearer " + token } });
    const r = await get("workflows/cloud-commit.yml/runs?per_page=10");
    if (!r.ok) return said(await ghRefusal(r, "runs"));
    const j = await r.json();
    if (!j || !Array.isArray(j.workflow_runs)) return said("no workflow_runs");
    for (const run of j.workflow_runs) {
      if (!run || run.status === "completed") continue;
      const stuck = runStuck(run, now);
      if (RUN_WAITING.includes(run.status) && !stuck) return run.id || 1;
      const jr = await get("runs/" + run.id + "/jobs");
      if (!jr.ok) return said(await ghRefusal(jr, "jobs of " + run.id));
      const jj = await jr.json();
      if (!jj || !Array.isArray(jj.jobs)) return said("no jobs for " + run.id);
      if (jj.jobs.some((x) => x && x.name === "chain" && RUN_WAITING.includes(x.status))) return run.id || 1;
      if (stuck) continue;
    }
    return 0;
  } catch (e) { return said(String((e && e.message) || e)); }
}
async function publishWanted(env, ctx, now) {
  if (!env.SALT_QUEUE || !dispatchArmed(env)) return {};
  let want = null, sent = null;
  try { want = await env.SALT_QUEUE.get(PUBLISH_WANTED_KEY, "json"); } catch (e) { want = null; }
  try { sent = await env.SALT_QUEUE.get(PUBLISH_SENT_KEY, "json"); } catch (e) { sent = null; }
  const kl = now.getTime() + KL_MS, day = new Date(kl).toISOString().slice(0, 10), into = (kl % 86400000) / 60000;
  const dayWhy = "the day " + day;
  if (into >= PUBLISH_DAY_FROM_MIN && into < PUBLISH_DAY_UNTIL_MIN && !(want && want.reason === dayWhy)) {
    let last = null;
    try { last = await env.SALT_QUEUE.get(PUBLISH_DAY_KEY); } catch (e) { last = null; }
    /* the want first, the day after: a want that did not land is asked again next minute */
    if (last !== day && await wantPublish(env, dayWhy, now)) {
      want = { at: now.toISOString(), reason: dayWhy };
      await env.SALT_QUEUE.put(PUBLISH_DAY_KEY, day);
    }
  }
  const wantAt = want ? Date.parse(want.at) : NaN, sentAt = sent ? Date.parse(sent.at) || 0 : 0;
  if (!Number.isFinite(wantAt) || wantAt <= sentAt) return {};
  if (now.getTime() - sentAt < PUBLISH_GAP_MIN * 60000) return { waiting: true, reason: want.reason };
  /* A RUN ALREADY WAITING PUBLISHES IT. GitHub keeps one pending run in the group and a newer one
     replaces it: a dispatch here would cancel a pending PUSH run, which deploys, re-seeds and retires, for a stage_only one
     that does none of those. A run that has not started reads everything when it starts, and every run publishes, so a
     waiting one covers this mark. Unreadable, nothing is sent or marked, and the next minute asks again. */
  const waiting = await cloudCommitWaiting(env, now.getTime());
  if (waiting === null) return { unread: true, reason: want.reason };
  await env.SALT_QUEUE.put(PUBLISH_SENT_KEY, JSON.stringify(Object.assign({ at: now.toISOString(), for: want.at, reason: want.reason }, waiting ? { covered: waiting } : {})));
  if (waiting) return { covered: waiting, reason: want.reason };
  stageOnApproval(env, ctx, "publish: " + want.reason);
  return { did: true, reason: want.reason };
}

/* THE DAY'S EXPORT, ASKED FOR BY THE DESK (the Desk Worker, not the Claude Console).
 * GitHub starts the chain's scheduled runs two to six hours late, so with the Book as the source the minute cron asks for the day's
 * export itself: from 00:05 to 06:00 Kuala Lumpur it reads the rule (src/day-export.js, at most every 10 minutes), and while today's
 * export has not landed and no chain job is waiting or running it dispatches cloud-commit.yml with `export`, a try at most every
 * 30 minutes and four a night. The export run also publishes, so a try writes the publish mark and the day's publish sends no second
 * run that minute. KV `export:night` {day, done, tries, tried, read, asked} keeps the pace only; whether it landed is always GitHub's
 * answer. With git as the source it stands down. A failed read or dispatch is logged and waits for the next read.
 * The mark is written BEFORE the read and each GitHub call is timed, so a read that outlives its minute
 * is not begun again by the next; a run turned pending while the jobs were read is asked for once more just before the dispatch, as
 * the publish asks; and A TRY WHOSE RUN ENDED WITH NO EXPORT took the day's publish with it (the try's mark covered the want), so the
 * read that finds it so asks for the publish again, once a try. */
const EXPORT_NIGHT_KEY = "export:night", EXPORT_LANDED_KEY = "export:landed", GH_READ_MS = 8000;
async function ghGet(env) {
  const token = env.GH_APP_KEY ? await appInstallToken(env) : env.SALT_GITHUB_TOKEN;
  return async (path) => {
    const r = await fetch("https://api.github.com/repos/" + STAGE_REPO + "/" + path, { headers: { ...GH_HEADERS, authorization: "Bearer " + token }, signal: AbortSignal.timeout(GH_READ_MS) });
    if (!r.ok) throw new Error(await ghRefusal(r, path.split("?")[0]));
    return r.json();
  };
}
async function exportAsk(env, now) {
  if (!env.SALT_QUEUE || !env.SALT_LEDGER || !dispatchArmed(env)) return {};
  let mark = null;
  try { mark = await env.SALT_QUEUE.get(EXPORT_NIGHT_KEY, "json"); } catch (e) { mark = null; }
  const pace = askPace(now.getTime(), mark);
  if (pace.act !== "read") return {};
  const m = Object.assign({}, pace.mark, { read: now.toISOString() }), keep = () => env.SALT_QUEUE.put(EXPORT_NIGHT_KEY, JSON.stringify(m));
  await keep();
  if (await sourceMode(env.SALT_LEDGER) !== "book") return { git: true };
  let ev;
  try { ev = await readRuns(await ghGet(env), pace.day); }
  catch (e) { return { unread: String((e && e.message) || e) }; }
  const landed = exportLanded(ev.runs, ev.jobsOf, pace.day), v = askVerdict(now.getTime(), m, landed, chainBusy(ev.runs, ev.jobsOf, now.getTime()));
  if (v.act === "done") {
    m.done = true;
    await env.SALT_QUEUE.put(EXPORT_LANDED_KEY, JSON.stringify({ day: pace.day, run: landed.run, at: landed.at }));
  }
  /* nothing landed, nothing waits or runs, and no new try goes this minute: the last try's run is over with no export, and no publish */
  const again = (v.act === "spaced" || v.act === "spent") && !!m.tried && m.asked !== m.tried;
  if (again) { m.asked = m.tried; await wantPublish(env, "the export try did not land", now); }
  if (v.act !== "dispatch") { await keep(); return { [v.act]: true, again, run: landed.run || v.run || null, day: pace.day }; }
  const waiting = await cloudCommitWaiting(env, now.getTime());
  if (waiting !== 0) return { busy: true, run: waiting, day: pace.day };
  /* the try is counted before it is sent, as the ladder's is: a refusal or a thrown fetch is a try, and four end the night */
  m.tries = (m.tries || 0) + 1; m.tried = now.toISOString();
  await keep();
  const token = env.GH_APP_KEY ? await appInstallToken(env) : env.SALT_GITHUB_TOKEN, reason = exportReason(pace.day);
  const r = await fetch("https://api.github.com/repos/" + STAGE_REPO + "/actions/workflows/cloud-commit.yml/dispatches", {
    method: "POST",
    headers: { ...GH_HEADERS, authorization: "Bearer " + token, "content-type": "application/json" },
    body: JSON.stringify({ ref: "master", inputs: { stage_only: "true", export: "true", reason } })
  });
  /* a refused try wrote no publish mark, so it swallowed nothing: the day's publish goes this minute and is not asked for again */
  if (!r.ok) { m.asked = m.tried; await keep(); return { refused: await ghRefusal(r, "export dispatch:"), tries: m.tries, day: pace.day }; }
  /* the export run publishes as every run does: the day's publish, wanted at this same moment, is covered by it */
  await env.SALT_QUEUE.put(PUBLISH_SENT_KEY, JSON.stringify({ at: now.toISOString(), for: now.toISOString(), reason: "covered by " + reason }));
  return { did: true, tries: m.tries, day: pace.day };
}
/* the 09:00 digest's question: a word when git has no export of the Book today, or when GitHub cannot be read to say; null when it has
   one or git is the source. The kind is written where the banner reads its words (inform:last), since a Desk device hears only its
   own wakes (orders, approve, salt) and the digest sends `salt`. Its moment is the real clock's, as /push/send's is: the banner shows
   an inform only past the mark of the last one it showed, and the cron's scheduled minute could fall behind one shown seconds before.
   It rings while a run is still exporting too: a ring a minute early costs less than a failed day passed in silence. */
async function exportAlarm(env, now) {
  if (!env.SALT_LEDGER || !env.SALT_QUEUE || !dispatchArmed(env) || await sourceMode(env.SALT_LEDGER) !== "book") return null;
  const day = klDate(now.getTime());
  let kind, line;
  try {
    const ev = await readRuns(await ghGet(env), day), landed = exportLanded(ev.runs, ev.jobsOf, day);
    if (landed.done) return null;
    let last = null; try { last = await env.SALT_QUEUE.get(EXPORT_LANDED_KEY, "json"); } catch (e) { last = null; }
    kind = "export"; line = "git has no export of the Book on " + day + (last && last.day ? "; the last landed on " + last.day : "");
  } catch (e) {
    kind = "export-unchecked"; line = "the day's export could not be checked: " + String((e && e.message) || e);
  }
  const at = new Date().toISOString();
  try { await env.SALT_QUEUE.put("inform:last", JSON.stringify({ k: kind, at }), { expirationTtl: 86400 }); } catch (e) { /* the wake still goes */ }
  return line;
}

async function handleDraftDecide(request, env, ctx, id, decision) {
  if (!env.SALT_LEDGER) return json({ ok: false, error: "no ledger binding" }, 503);
  if (!writeOk(request, env)) return needsKey();
  let by = "phone";
  try { const b = await request.json(); if (b && typeof b.by === "string" && b.by.trim()) by = b.by.trim(); } catch (e) { /* body is optional */ }
  const r = await decideDraft(env, ctx, id, decision, by, false);
  return json(r.body, r.status);
}
/* ONE DECISION ON ONE DRAFT, its trip with it: what a tap does, answered as {status, body}. handleDraftDecide answers one tap
   with it; decide-many (his multi-tick Approve) runs it for each card in turn with `hold`, which keeps back the
   fold's dispatch and the live tell, so the batch sends each once after its last row. Nothing else differs. */
/** HIS YES GIVEN AT SEND, SPENT. Every row of the request must be drafted, its own, and pending, and the
 *  digest of the stored drafts equal to the one he read; then each is approved by the hand road itself (decideDraft: the registration order, the Book's tap,
 *  a trip's rows, afterApproval), "preapproved by " and the code his Send was made under ("Counter Admin" for a yes filed
 *  with none). Anything else marks the yes `differs` or `void` with why, and the rows wait under Approve;
 *  a row decided by hand first spends it. A yes is claimed (`spending`) before anything is decided, so two passes never spend one; it is void
 *  once the switch is off or after OWN_YES_TTL_MS, so it books only the entry he has just read. null while a row is not drafted yet (the next pass settles
 *  it), or where no yes waits. */
const OWN_YES_TTL_MS = 10 * 60000;
export async function spendOwnYes(env, ctx, request) {
  const db = env.SALT_LEDGER;
  let yeses = [];
  try { yeses = (await db.prepare("SELECT id,hash,status,at,tapped_by FROM own_yes WHERE request=?1 ORDER BY id").bind(request).all()).results || []; } catch (e) { return null; }
  if (!yeses.length || yeses.some((y) => y.status !== "waiting")) return null;
  const by = ownBy(yeses[0].tapped_by);   /* one Send, one code: every yes of a request is filed under it */
  const at = new Date().toISOString();
  /* before the claim a mark touches a yes still waiting, never one another pass has claimed; after it, only the one this pass claimed */
  let claimed = false;
  const mark = (status, why) => db.prepare("UPDATE own_yes SET status=?1, why=?2, decided_at=?3 WHERE request=?4 AND status=?5").bind(status, why || null, at, request, claimed ? "spending" : "waiting").run();
  const end = async (status, why) => { await mark(status, why); return { status, why: why || null }; };
  if (!await ownYesOn(db)) return end("void", "the switch was turned off, so it waits under Approve");
  if (yeses.some((y) => !(Date.now() - Date.parse(y.at) <= OWN_YES_TTL_MS))) return end("void", "it waited too long to be drafted, so it waits under Approve");
  const parse = (x, f) => { try { return JSON.parse(x); } catch (e) { return f; } };
  const drafts = [];
  for (const y of yeses) {
    const r = await db.prepare("SELECT id,status,collection,entry,row,flags,amends,amend_kind FROM draft WHERE id=?1").bind(y.id).first();
    if (!r) return null;
    if (!await ownedBy(db, r.id, parse(r.entry, {}), request)) return end("void", "its row is another entry's, so it waits under Approve");
    drafts.push({ id: r.id, status: r.status, rowText: r.row, collection: r.collection, row: parse(r.row, null), flags: parse(r.flags, []), amends: r.amends || null, amendKind: r.amend_kind || null });
  }
  /* the claim: one pass spends it, the other finds nothing waiting */
  const claim = await db.prepare("UPDATE own_yes SET status='spending' WHERE request=?1 AND status='waiting'").bind(request).run();
  if (!claim || !claim.meta || claim.meta.changes !== yeses.length) return null;
  claimed = true;
  let done = 0;
  try {
    if (drafts.some((d) => d.status !== "pending")) {
      const why = drafts.every((d) => d.status === "approved") ? null : "decided under Approve first";
      return await end(why ? "void" : "applied", why);
    }
    if (await ownDigest(drafts) !== yeses[0].hash) return await end("differs", "its row came out different from what you read, so it waits under Approve");
    const ids = drafts.map((d) => d.id);
    for (const d of drafts) {
      const ts = await tripStmts(db, d.id, d.rowText, "approved", by);
      if (ts.ids.some((x) => !ids.includes(x.id))) return await end("differs", "its order has other rows waiting, so it waits under Approve");
    }
    /* a move on a row that another move waiting under Approve also amends is never booked ahead of it, whatever the
       page drew: a lot's payment or goods sent from a second device, or a page read before the other move was sent, waits with it, in the order he decides */
    for (const d of drafts) {
      if (!d.amends) continue;
      const same = (await db.prepare("SELECT id FROM draft WHERE status='pending' AND amends=?1").bind(d.amends).all()).results || [];
      if (same.some((x) => !ids.includes(x.id))) return await end("differs", "another move on " + d.amends + " waits under Approve, so this one waits with it");
    }
    /* each row by the hand road, the dispatch, the outbox and the tell held to the end and sent once, as decide-many does, whatever is thrown */
    let thrown = false, why = null;
    try {
      for (const d of drafts) {
        let r;
        try { r = await decideDraft(env, ctx, d.id, "approved", by, true); } catch (e) { thrown = true; r = { status: 500, body: { ok: false, error: String((e && e.message) || e) } }; }
        if (r.status === 200 && r.body && r.body.ok) { done++; continue; }
        const now = await db.prepare("SELECT status FROM draft WHERE id=?1").bind(d.id).first();
        if (now && now.status === "approved") { done++; continue; }   /* its trip's row approved it a moment before */
        why = (r.body && r.body.error) || "it could not be approved";
        break;
      }
    } finally {
      if (done || thrown) { stageOnApproval(env, ctx); outboxAfter(env, ctx); await liveTell(env, ctx, "drafts"); }
    }
    if (why) return await end("differs", (done ? done + " of " + drafts.length + " booked; the rest wait under Approve: " : "") + why);
    return await end("applied");
  } catch (e) {   /* a claimed yes is never left half spent: what was thrown is its why */
    const said = String((e && e.message) || e);
    try {
      if (done === drafts.length) return await end("applied");   /* every row booked; only what came after threw */
      return await end("differs", (done ? done + " of " + drafts.length + " booked; the rest wait under Approve: " : "it could not be booked at Send, so it waits under Approve: ") + said);
    }
    catch (e2) { console.log("own yes: " + said); return null; }
  }
}
async function decideDraft(env, ctx, id, decision, by, hold) {
  const cur = await env.SALT_LEDGER.prepare("SELECT " + TAP_COLS + ",status FROM draft WHERE id=?1").bind(id).first();
  if (!cur) return { status: 404, body: { ok: false, error: "no such draft" } };
  /* Only a pending draft may be decided. Deciding twice is reported rather than applied, so a
     double tap on a phone cannot flip an approval into a rejection. */
  if (cur.status !== "pending") {
    return { status: 409, body: { ok: false, error: "already " + cur.status, status: cur.status } };
  }
  /* S6 6.5 (D7): A CLAIM'S OWN ENTRY IS HIS CHECK, answered on its order's card, never here: approved here it would book
     money he has not confirmed, rejected here the claim would wait for ever. Once his Received has been given for it (a
     yes that found the row other than he was shown), it is a row like any other, decided here. */
  let claim = false;
  try { claim = !!JSON.parse(cur.entry || "{}").claim; } catch (e) { claim = false; }
  if (claim) {
    let yes = null;
    try { yes = await env.SALT_LEDGER.prepare("SELECT id FROM preapproval WHERE draft_id=?1").bind(id).first(); } catch (e) { yes = null; }
    if (!yes) return { status: 409, body: { ok: false, error: "a payment they say they sent is answered on its order's card, Received or Not found" } };
  }
  if (decision === "approved") {
    const dependency = await makerRegistrationApprovalFault(env, cur);
    if (dependency) return { status: dependency.status, body: { ok: false, error: dependency.error } };
  }
  const decide = env.SALT_LEDGER.prepare(
    "UPDATE draft SET status=?1, decided_at=?2, decided_by=?3 WHERE id=?4 AND status='pending'"
  ).bind(decision, new Date().toISOString(), by, id);
  const releases = decision === "rejected" && await hasInputAdmission(env.SALT_LEDGER, id, JSON.parse(cur.entry || "{}"));
  /* ONE TAP FOR THE WHOLE TRIP. Every other row of this row's trip still pending is decided the
     same way IN THE SAME BATCH as the tapped row, one transaction, so a trip is decided whole or not at all. A claim and a
     row a site order made are never decided here (each has its own card), so neither is swept in. */
  const ts = await tripStmts(env.SALT_LEDGER, id, cur.row, decision, by);
  /* S4d (flag book_tap, shipped off): A TAP BOOKS THE ROW AT ONCE. Book first: the Book books the tapped row and its trip's rows, every one or none, by the engine's own
     plan, and a refusal by the law stops the tap here with its reason, nothing written. What it will not book (behind, silent, a stuck entry, the fold's alone) approves as
     before. The rids it minted ride in the approval's batch below. A rejection takes any open entry of these rows back first, and with the flag on a Book that will not
     take it back stops the rejection, since an entry must never outlive it. */
  const tapIds = [id].concat(ts.ids.map((x) => x.id));
  let booked = null;
  if (decision === "approved") {
    const tap = await bookTap(env.SALT_LEDGER, [cur].concat(ts.rows), by, new Date().toISOString());
    if (tap.kind === "refused") return { status: 409, body: { ok: false, error: "the Book refuses it: " + tap.refused.map((x) => x.why).join("; "), refused: tap.refused } };
    /* S5a: an approval that fell back is counted in the log: a Book that is quietly refusing for a day must not look like a healthy day */
    if (tap.kind === "fallback") { console.log("tap fallback " + id + ": " + (tap.why || "no reason")); await noteFallback(env.SALT_LEDGER, [cur].concat(ts.rows).map((x) => x.id).filter(Boolean), tap.why); }
    if (tap.kind === "booked") {
      if (tap.booked.some((b) => b.folded)) return { status: 409, body: { ok: false, error: "the Book refuses it: the fold has already booked it; reject this card" } };
      booked = tap.booked;
    }
  } else if (await tapMode(env.SALT_LEDGER) === "on") {
    if (!await voidEntries(env.SALT_LEDGER, tapIds)) return { status: 503, body: { ok: false, error: "the Book did not take the entry back; try again" } };
  }
  const head = [decide].concat(releases ? [admissionDecision(env.SALT_LEDGER, id, "rejected", true)] : []);
  const rids = booked ? ridStmts(env.SALT_LEDGER, booked) : [];
  let res;
  try { res = head.length + ts.stmts.length + rids.length > 1 ? await env.SALT_LEDGER.batch(head.concat(ts.stmts, rids)) : [await decide.run()]; }
  catch (e) { if (booked) await voidEntries(env.SALT_LEDGER, booked.map((b) => b.id)); throw e; }
  const upd = res[0];
  const trip = ts.ids.filter((x) => { const r = res[head.length + x.i]; return r && r.meta && r.meta.changes > 0; }).map((x) => x.id);
  /* the entries of drafts that did not become approved (the tap lost a race to a rejection, or a sibling was decided meanwhile) are taken back */
  if (booked) await voidUnlessApproved(env.SALT_LEDGER, booked.filter((b) => b.id !== id ? !trip.includes(b.id) : !(upd && upd.meta && upd.meta.changes > 0)).map((b) => b.id));
  /* THE SELECT ABOVE IS NOT THE UPDATE. Two taps in the same instant both read
     `pending`; the second UPDATE changes no row, and used to answer 200 with the first tap's
     decision in the body, and ring the stage for an approval that was in fact a rejection. */
  if (upd && upd.meta && upd.meta.changes === 0) {
    const now = await env.SALT_LEDGER.prepare("SELECT status FROM draft WHERE id=?1").bind(id).first();
    return { status: 409, body: { ok: false, error: "already " + ((now && now.status) || "decided"), status: now && now.status } };
  }
  /* S11: an approval sets going what any approval does; a rejection spends any yes that was waiting on this row */
  let moved = [];
  if (decision === "approved") moved = await afterApproval(env, ctx, [id].concat(trip), hold);
  if (!hold) await liveTell(env, ctx, "drafts");
  let dropped = 0;
  if (decision === "rejected") {
    try { dropped = await dropQueued(env, [id].concat(trip)); } catch (e) { /* the decision stands; the POST filter catches a re-post */ }
    try { await env.SALT_LEDGER.prepare("UPDATE preapproval SET status='void', decided_at=?1 WHERE (entry_at=?2 OR draft_id=?2) AND status IN ('waiting','differs')").bind(new Date().toISOString(), id).run(); }
    catch (e) { /* a store before migrations/0011 has no yes to spend */ }
  }
  const row = await env.SALT_LEDGER.prepare(`SELECT ${DRAFT_COLS} FROM draft WHERE id=?1`).bind(id).first();
  const d = row ? draftOut(row) : null;
  /* a row a site order made tells that order it was rejected, or its card goes on
     claiming the row (rejectedOnOrder). The decision stands whether or not the site takes it. */
  let order;
  if (decision === "rejected" && d && d.entry && d.entry.orderId) {
    try { order = await rejectedOnOrder(env, d.entry, new Date().toISOString()); } catch (e) { order = false; }
  }
  return { status: 200, body: Object.assign({ ok: true, draft: d, dropped }, order === undefined ? {} : { order }, moved.length ? { moved } : {}, trip.length ? { trip } : {}) };
}
export const DECIDE_MANY_MAX = 50;
/** decide-many's body: {approve: [ids], reject: [ids]}, draft ids as stamped, at most 50 in all, none twice, nothing else */
export function decideManyFault(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return "send {approve, reject}";
  if (Object.keys(body).some((k) => k !== "approve" && k !== "reject")) return "only approve and reject";
  const a = body.approve === undefined ? [] : body.approve, r = body.reject === undefined ? [] : body.reject;
  if (!Array.isArray(a) || !Array.isArray(r)) return "approve and reject are lists";
  const all = a.concat(r);
  if (!all.length) return "nothing to decide";
  if (all.length > DECIDE_MANY_MAX) return "at most " + DECIDE_MANY_MAX + " cards a tap";
  for (const id of all) if (typeof id !== "string" || !Number.isFinite(Date.parse(id)) || new Date(id).toISOString() !== id) return "invalid draft timestamp";
  if (new Set(all).size !== all.length) return "a card is named twice";
  return null;
}
/** what he does about a card the Desk would not decide, in his words, off the refusal it gave */
export function refusalFix(error, status) {
  const e = String(error || "");
  if (/^already /.test(e)) return "It was decided on another screen. Nothing to do.";
  if (status === 404 || /no such draft/.test(e)) return "It is no longer waiting. Nothing to do.";
  if (/answered on its order/.test(e)) return "Answer it on its order, with Received or Not found.";
  if (/Add ID/.test(e)) return "Approve the new customer's Add ID first, then this card.";
  if (/^the Book refuses it/.test(e)) return "The Book's own rules refuse it, the reason is above. Reject the card, or correct what it names.";
  return "Decide it on its own card; if it is refused again, this reason says what to change.";
}
async function decideMany(env, ctx, body, by = "Counter Admin") {
  const want = (body.approve || []).map((id) => [id, "approved"]).concat((body.reject || []).map((id) => [id, "rejected"]))
    .sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
  const decided = [], refused = [], swept = new Map();
  let thrown = false;
  for (const [id, decision] of want) {
    /* a row its trip already decided in this batch is decided the same way; ticked the other way it is refused as its trip's */
    if (swept.has(id) && swept.get(id) !== decision) {
      refused.push({ id, decision, error: "its trip was " + swept.get(id) + " in this batch", fix: "A trip goes one way: tick its rows the same way, or none." });
      continue;
    }
    if (swept.get(id) === decision) { decided.push({ id, decision, withTrip: true }); continue; }
    let r;
    /* a throw after the row's write may leave it decided: the batch then dispatches and tells on doubt (an extra run stands down) */
    try { r = await decideDraft(env, ctx, id, decision, by, true); } catch (e) { thrown = true; r = { status: 500, body: { ok: false, error: String((e && e.message) || e) } }; }
    if (r.status === 200 && r.body && r.body.ok) {
      const trip = r.body.trip || [];
      trip.forEach((t) => swept.set(t, decision));
      decided.push(Object.assign({ id, decision }, trip.length ? { trip } : {}));
    } else {
      const error = (r.body && r.body.error) || "not decided";
      refused.push({ id, decision, error, fix: refusalFix(error, r.status) });
    }
  }
  if (decided.some((d) => d.decision === "approved") || thrown) stageOnApproval(env, ctx);
  if (decided.some((d) => d.decision === "approved") || thrown) outboxAfter(env, ctx);   /* S6: one drain after the batch */
  if (decided.length || thrown) await liveTell(env, ctx, "drafts");
  return { ok: true, decided, refused };
}
/* The rows of a trip decided with the one tapped: pending, uncommitted sales of the same trip, neither a claim nor made by
   a site order. Returns the statements to run in the tapped row's batch, and where each row's UPDATE sits in them. */
export async function tripStmts(db, id, rowText, decision, by) {
  let tripId = null;
  try { tripId = (JSON.parse(rowText || "{}") || {}).trip || null; } catch (e) { tripId = null; }
  if (!tripId) return { stmts: [], ids: [], rows: [] };
  const sib = await db.prepare(
    "SELECT " + TAP_COLS + " FROM draft WHERE status='pending' AND committed_at IS NULL AND collection='sales' AND id<>?1 AND json_extract(row,'$.trip')=?2"
  ).bind(id, tripId).all();
  const rows = (sib.results || []).filter((r) => { try { const e = JSON.parse(r.entry || "{}"); return !e.claim && !e.orderId; } catch (e) { return false; } });
  const at = new Date().toISOString(), stmts = [], ids = [];
  for (const r of rows) {
    ids.push({ id: r.id, i: stmts.length });
    stmts.push(db.prepare("UPDATE draft SET status=?1, decided_at=?2, decided_by=?3 WHERE id=?4 AND status='pending'").bind(decision, at, by, r.id));
    if (decision === "rejected" && await hasInputAdmission(db, r.id, JSON.parse(r.entry || "{}"))) stmts.push(admissionDecision(db, r.id, "rejected", true));
  }
  return { stmts, ids, rows };
}

/* Marked by the commit run once the row is actually in the master, so an approved row is not
   offered to it twice. Only an approved draft can be committed. */
async function handleDraftCommitted(request, env, id) {
  if (!env.SALT_LEDGER) return json({ ok: false, error: "no ledger binding" }, 503);
  if (!writeOk(request, env)) return needsKey();
  const cur = await env.SALT_LEDGER.prepare("SELECT status,committed_at,entry FROM draft WHERE id=?1").bind(id).first();
  if (!cur) return json({ ok: false, error: "no such draft" }, 404);
  if (cur.status !== "approved") return json({ ok: false, error: "only an approved draft may be committed; this one is " + cur.status }, 409);
  if (cur.committed_at) {
    if (cur.entry && await hasInputAdmission(env.SALT_LEDGER, id, JSON.parse(cur.entry)))
      await finishInputAdmission(env.SALT_LEDGER, id, "committed");
    return json({ ok: true, id, alreadyCommitted: true, committedAt: cur.committed_at });
  }
  const at = new Date().toISOString();
  /* liveAt is the deploy job's proof time, sent with the mark; absent on an older caller */
  let liveAt = null;
  try { const b = await request.json(); if (b && typeof b.liveAt === "string" && !Number.isNaN(Date.parse(b.liveAt))) liveAt = b.liveAt; } catch (e) { /* no body */ }
  const mark = env.SALT_LEDGER.prepare("UPDATE draft SET committed_at=?1, live_at=?2 WHERE id=?3 AND committed_at IS NULL").bind(at, liveAt, id);
  if (cur.entry && await hasInputAdmission(env.SALT_LEDGER, id, JSON.parse(cur.entry)))
    await env.SALT_LEDGER.batch([mark, admissionDecision(env.SALT_LEDGER, id, "committed", true)]);
  else await mark.run();
  return json({ ok: true, id, committedAt: at, liveAt });
}

async function handleDrafts(request, env, ctx, url, p, m) {
  if (p === "/drafts") {
    if (m === "GET") return handleDraftsGet(env, url);
    if (m === "POST") return handleDraftPost(request, env);
    return json({ ok: false, error: "method not allowed" }, 405);
  }
  const mm = p.match(/^\/drafts\/(.+?)\/(approve|reject|committed)$/);
  if (!mm) return json({ ok: false, error: "not found" }, 404);
  if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
  const id = decodeURIComponent(mm[1]);
  if (mm[2] === "committed") return handleDraftCommitted(request, env, id);
  return handleDraftDecide(request, env, ctx, id, mm[2] === "approve" ? "approved" : "rejected");
}

export default {
  /* THE CLOUD DRAFTER, on a cron. This is what takes the laptop out of the loop: a
   * queued entry becomes a proposed row here, in the cloud, and waits on the phone.
   *
   * It drafts and stops. It does not approve, does not write to `entry`, and does not touch
   * the master. Everything it needs is already in the store: the book from the mirror, the
   * cost and floors from the pricing snapshot the extract takes with the desk's own functions.
   *
   * A failure here must be loud in the logs and must NOT retry blindly: the insert is
   * INSERT OR IGNORE keyed on the entry's own `at`, so a re-run is harmless, and the next
   * tick is a better retry than a loop. */
  async scheduled(event, env, ctx) {
    engineFrom(env);   /* the engine's switch (wrangler.jsonc vars), on each tick */
    if (env.SALT_LEDGER && env.BOOK) bindBook(env.SALT_LEDGER, env.BOOK);   /* S3: the readers may read the Book (the flag in D1 decides) */
    /* TWO SCHEDULES, AND THEY DO DIFFERENT JOBS. The every-minute one nudges on a new customer
       order and, on the quarter-hour, runs the drafter's safety net, which pushes only when it
       actually wrote a row. The daily one at 01:00 UTC,
       which is 09:00 in Kuala Lumpur, is the morning nudge.
       THE NUDGE ONLY FIRES IF THERE IS SOMETHING. A banner every morning saying the book is
       square is a banner that gets swiped away unread, and then so does the one that mattered. */
    const daily = String(event && event.cron || "").startsWith("0 1 ");
    ctx.waitUntil((async () => {
      try {
        if (env.VAULT_STORE === "pair") {
          try { await recoverVaultInputs(env, undefined, null, ctx); }
          catch (error) { console.error("vault recovery batch unavailable; incumbent cron continues"); }
        }
        /* THE NIGHTLY BACKUP of D1's decisions has a schedule of its own and runs nothing else. With no bucket bound it only says so. */
        if (event && event.cron === BACKUP_CRON) {
          const b = await runBackup(env, new Date(event.scheduledTime || Date.now()));
          console.log("backup: " + JSON.stringify(b.ok ? { ok: true, key: b.key, bytes: b.bytes, pruned: b.pruned } : b));
          /* S5a: and the Book's own export, sealed to the same key, in the same hour (its base, its whole event log, its revision) */
          const be = await runBookExport(env, new Date(event.scheduledTime || Date.now()));
          console.log("book export: " + JSON.stringify(be.ok ? { ok: true, key: be.key, bytes: be.bytes, entries: be.entries, rev: be.rev, pruned: be.pruned } : be));
          return;
        }
        /* THE COUNTER'S ORDERS, sealed hourly at minute 20 on a schedule of their own, which runs nothing else (src/backup.js) */
        if (event && event.cron === ORDEREXPORT_CRON) {
          const ox = await runOrderExport(env, new Date(event.scheduledTime || Date.now()));
          console.log("order export: " + JSON.stringify(ox.ok ? { ok: true, key: ox.key, bytes: ox.bytes, rows: ox.rows, frozen: ox.frozen, ms: ox.ms, pruned: ox.pruned } : ox));
          /* at the night's hour, after the hour's export, the shadow copy and its parity read (src/shadow.js); a
             night outside the shadow is skipped and says nothing */
          if (shadowHour(new Date(event.scheduledTime || Date.now()))) {
            const sh = await runShadow(env, new Date(event.scheduledTime || Date.now()));
            if (!sh.skipped) console.log("orders shadow: " + JSON.stringify(sh));
          }
          return;
        }
        if (daily) {
          let worth = false;
          try {
            /* a row to approve is Salt Admin's once it holds a device, so the Desk's digest no longer counts one */
            const adminHas = !!(await env.SALT_QUEUE.get(ADMIN_ON));
            const d = adminHas ? null : await env.SALT_LEDGER.prepare("SELECT COUNT(*) AS n FROM draft WHERE status='pending'").first();
            if ((d && d.n) > 0) worth = true;
            /* "if paid, I will need to refund immediately".
               Money he is HOLDING that is somebody else's was the one open figure nothing chased
               him about. customerRefunds is a COLLECTION, so it is in `entry` and not in `state`,
               and a refund carries `since` rather than a date, so the seed leaves entry.date null:
               neither can be keyed on. The row itself says whether it is paid. */
            const rf = await env.SALT_LEDGER.prepare("SELECT doc FROM entry WHERE collection='customerRefunds'").all();
            if ((rf.results || []).some((r) => { try { return !JSON.parse(r.doc).paidOn; } catch (e) { return false; } })) worth = true;
            /* S0b: a backup that failed or stopped is worth a morning banner; silent until a bucket is bound */
            const bk = await backupAlarm(env, new Date(event.scheduledTime || Date.now()));
            if (bk) { worth = true; console.log("backup alarm: " + bk); }
            const bx = await bookExportAlarm(env, new Date(event.scheduledTime || Date.now()));
            if (bx) { worth = true; console.log("book export alarm: " + bx); }
            /* the Counter's orders, sealed hourly; an hour failed, skipped or stopped for three hours is worth a banner */
            const ox = await orderExportAlarm(env, new Date(event.scheduledTime || Date.now()));
            if (ox) { worth = true; console.log("order export alarm: " + ox); }
            /* git's copy of the Book, written by the chain once a day; a missed day, or one GitHub will not say, rings */
            const gx = await exportAlarm(env, new Date(event.scheduledTime || Date.now()));
            if (gx) { worth = true; console.log("git export alarm: " + gx); }
            /* One Object M5: the shadow copy's one line a night; a night not equal, or one that did not run, is worth a banner */
            const sl = await shadowLine(env, new Date(event.scheduledTime || Date.now()));
            if (sl) { if (sl.ring) worth = true; console.log("orders shadow digest: " + sl.line); }
          } catch (e) { console.log("nudge check failed: " + String(e)); }
          console.log("morning nudge: " + (worth ? "sending" : "nothing worth saying"));
          if (worth) await sendPush(env, { tag: "salt", urgency: "normal" });
          return;
        }
        /* the build this Worker serves, told to the live object once a minute; it tells the open
           desks only when the id differs from the last it was given (the first ever is kept, nothing sent) */
        try {
          const res = await env.ASSETS.fetch(new Request("https://assets.invalid/rev.json", { method: "GET" }));
          const rv = res && res.ok ? await res.json() : null;
          if (rv && typeof rv.id === "string" && /^[0-9a-f]{16}$/.test(rv.id)) await liveTell(env, ctx, "rev", rv.id);
        } catch (e) { /* the page's own poll stands */ }
        /* THE MINUTE'S ONE READ OF THE MIRROR (bookOnce), read on the first step that needs it and never on a
           quiet minute, shared by the return leg, the reconcile, the desk pass and both drafter passes */
        const mirror = env.SALT_LEDGER ? bookOnce(env.SALT_LEDGER) : null;
        /* what the book already holds, back the other way, before the read of what the orders owe:
           an order brought level here owes nothing for the reconcile to queue. A cheap read of the book's
           version on a quiet minute; the site is asked only after a fold. */
        try {
          const ob = await drainOutbox(env, { mirror });   /* S6: the net for a tap whose own drain did not finish */
          if (ob && (ob.ok === false || ob.sent || ob.dropped || ob.stuck || ob.markFailed)) console.log("outbox: " + JSON.stringify(ob));
        } catch (e) { console.log("outbox FAILED: " + String((e && e.stack) || e)); }
        try {
          const ts = await tellSite(env, undefined, mirror);
          if (!ts.ok || ts.told || ts.followed || ts.fixed || ts.refused || ts.waiting || ts.failed) console.log("orders return leg: " + JSON.stringify(ts));
        } catch (e) { console.log("orders return leg FAILED: " + String((e && e.stack) || e)); }
        /* THE TIE-OUT, after each version the book moves to and every six hours, and each minute while an order waits for a name change, kept for Counter Admin's Ledger */
        if (env.SALT_LEDGER && env.SALT_QUEUE) try {
          const last = await env.SALT_QUEUE.get(TIEOUT_KEY, "json");
          /* S5f-4 (Fable's review): the version a tie-out was for is the token the pass uses (git's, or the Book's revision), or it would read as due every minute with the Book as the source */
          const snapV = { v: await tokenFrom(env.SALT_LEDGER, await snapshotWithSource(env.SALT_LEDGER, "v")).catch(() => null) };
          const age = Date.now() - Date.parse(last && last.at || 0);
          const due = !last || !last.ok || (snapV && snapV.v && last.v !== snapV.v) || age > 6 * 3600000 || (!last.clean && age > 5 * 60000) || (last.waiting || []).some((w) => w && w.rename);
          if (due) {
            const { tie, st } = await tieOutKept(env, mirror);   /* item 3A: kept, and a clean check with nothing waiting stamps */
            if (st) console.log("orders rid stamp: " + JSON.stringify(st));
            if (!tie.ok || !tie.clean) console.log("orders tie-out: " + JSON.stringify(tie));
          }
        } catch (e) { console.log("orders tie-out FAILED: " + String((e && e.stack) || e)); }
        /* the order work, on the same road as the Counter's nudge, so the two never run two passes at once in this isolate */
        {
          const now = new Date(event.scheduledTime || Date.now()), theirs = passRunning();
          const job = ordersOnce(env, ctx, { now, mirror });
          const ended = !theirs ? (await job, true) : await Promise.race([job.then(() => true), new Promise((r) => setTimeout(() => r(false), PASS_WAIT_MS))]);
          if (!ended) { console.log("orders pass: the running pass did not end in " + PASS_WAIT_MS / 1000 + " s, so the minute runs its own"); await ordersPass(env, ctx, now, mirror); }
        }
        /* fold 3.3: an approval still uncommitted is rung again on the ladder; one line a try, none after the last */
        try {
          const rd = await redispatchStale(env, ctx, new Date(event.scheduledTime || Date.now()));
          if (rd.did) console.log("stage re-dispatch " + rd.tries + " of " + REDISPATCH_MIN.length + " for " + rd.waiting + " approved row(s) up to " + rd.newest
            + (rd.last ? ": the last; the hourly net stands" : ""));
        } catch (e) { console.log("stage re-dispatch FAILED: " + String((e && e.stack) || e)); }
        /* a new ID booked with no account yet asks for a publish, on rungs (src/accounts-wanted.js) */
        try {
          const aw = await accountsWanted(env, new Date(event.scheduledTime || Date.now()), (why) => wantPublish(env, why, new Date(event.scheduledTime || Date.now())));
          if (aw.did) console.log("account wanted " + aw.tries + " of " + ACCOUNT_RUNGS_MIN.length + ": " + aw.codes.join(", ") + (aw.last ? ": the last; the four-a-day net stands" : ""));
        } catch (e) { console.log("account wanted FAILED: " + String((e && e.stack) || e)); }
        /* the day's export of the Book to git, asked for from 00:05 to 06:00 Kuala Lumpur until it lands; before the publish, which
           its run covers */
        try {
          const xa = await exportAsk(env, new Date(event.scheduledTime || Date.now()));
          if (xa.did) console.log("export dispatch: try " + xa.tries + " for " + xa.day);
          if (xa.refused) console.log("export dispatch REFUSED: " + xa.refused + " (try " + xa.tries + " for " + xa.day + ")");
          if (xa.unread) console.log("export check: GitHub did not answer: " + xa.unread);
          if (xa.again) console.log("export check: the try for " + xa.day + " ended with no export, so the publish is asked for again");
          if (xa.spent) console.log("export check: four tries spent for " + xa.day + "; the GitHub clock and the 09:00 digest stand");
        } catch (e) { console.log("export ask FAILED: " + String((e && e.stack) || e)); }
        /* a publish asked for since the last one, at most one dispatch every five minutes */
        try {
          const pw = await publishWanted(env, ctx, new Date(event.scheduledTime || Date.now()));
          if (pw.did) console.log("publish dispatch: " + pw.reason);
          if (pw.covered) console.log("publish covered by waiting run " + pw.covered + ": " + pw.reason);
        } catch (e) { console.log("publish dispatch FAILED: " + String((e && e.stack) || e)); }
        /* S4d: the tap's net, with the flag on only: an approved draft with no booking is booked, an entry of a rejected draft is voided */
        try {
          const bn = await bookNet(env.SALT_LEDGER);
          if (bn.booked || bn.voided || bn.left) console.log("book net: " + JSON.stringify(bn));
          /* Fable's review: a booking or a void moves the revision, and with the Book as the source a statement sealed before it is withheld until a publish; an approval asks for one, the net does too */
          if ((bn.booked || bn.voided) && await sourceMode(env.SALT_LEDGER) === "book") await wantPublish(env, "book net");
        } catch (e) { console.log("book net FAILED: " + String((e && e.stack) || e)); }
        /* the drafter's net still runs on the quarter-hour, as it did when this schedule ran every fifteen minutes */
        if (new Date(event.scheduledTime || Date.now()).getUTCMinutes() % 15 === 0) {
          const r = await draftedTold(env, ctx, await runDrafter(env, { mirror }));
          console.log("drafter: " + JSON.stringify(r));
          await pushIfDrafted(env, r);
          await afterApproval(env, ctx, r.approved);
        }
      } catch (e) {
        console.log("scheduled FAILED: " + String((e && e.stack) || e));
      }
    })());
  },

  async fetch(request, env, ctx) {
    engineFrom(env);   /* the engine's switch (wrangler.jsonc vars), on each request */
    if (env.SALT_LEDGER && env.BOOK) bindBook(env.SALT_LEDGER, env.BOOK);   /* S3: the readers may read the Book (the flag in D1 decides) */
    const held = maintenance(request, env);
    if (held) return held;
    const url = new URL(request.url);
    const p = (url.pathname.replace(/\/+$/, "") || "/");
    const m = request.method;

    /* Private Counter-to-Desk capability routes are matched before the public Access/read and
       asset paths. Unknown paths under this prefix never fall through to ASSETS. */
    if (p === "/_internal/maker" || p.startsWith("/_internal/maker/")) return handleInternalMaker(request, env, ctx, p, m);

    /* Fail closed. With REQUIRE_ACCESS on, a request that did not pass Cloudflare
     * Access gets nothing: not the ledger, not the queue, not the build id. Access
     * being off at the dashboard must read as an outage, never as an open desk.
     * The API paths answer JSON so the desk's ping-fail path degrades cleanly.
     *
     * ONE EXCEPTION, AND ONLY THIS PATH: the Counter's service-binding read of the build id
     * carries STMT_DESK_KEY and no owner JWT, so it is answered before the human gate. It is
     * a capability, not a sign-in: GET only, the key checked in constant time, the manifest
     * validated, and nothing else under /stmt/ is let past. */
    if (p === "/stmt/rev") return handleStmtRev(request, env, url, m, ctx);
    if (!await accessOk(request, env, p, m)) {
      if (p === "/queue" || /^\/queue\/[^/]+\/withdraw$/.test(p) || p === "/queue/ping" || p === "/vault"
        || p === "/vault/addr" || p === "/vault/pair" || p === "/vault/maintenance" || p === "/vault/key" || p === "/geo/expand" || p.startsWith("/slips/") || p.startsWith("/pins/")
        || p === "/rev" || p === "/ledger" || p.startsWith("/ledger/") || p === "/book/load" || p === "/book/compact" || p === "/book/derived" || p === "/book/notes" || p === "/book/pitr" || p === "/book/window" || p === "/live"
        || p === "/drafts" || p.startsWith("/drafts/") || p === "/book/readcheck" || p === "/book/ledger" || p === "/book/roster" || p === "/book/statements")
        return json({ ok: false, error: "not authenticated" }, 401);
      return locked();
    }
    /* the Desk's live socket, after the gate above and owner-only by its own check */
    if (p === "/live" && m === "GET") return handleLive(request, env, url);

    /* --- READS THAT CARRY THE BOOK ARE KEYED TOO ---------------------
     * `GET /drafts` returns each proposed row WITH ITS COST AND MARGIN; `GET /ledger` returns the
     * mirror; `GET /queue` returns every device's pending entries. These carry the figures the desk
     * works hardest to keep off the public payload (no per-unit cost goes into data.json), so
     * they are not served to anyone with the URL.
     *
     * These three need the same X-Salt-Key as a write. `/rev`, `/queue/ping` and the
     * static assets stay open: a build id and a liveness probe carry no trade. The site is
     * still PUBLIC, which the owner asked for, and this is not Access; it is the write key
     * covering the reads that are as sensitive as a write.
     *
     * Ordered before the routes rather than added to each handler, so a route added later
     * cannot quietly miss it. */
    if ((p === "/queue" || /^\/queue\/[^/]+\/withdraw$/.test(p) || p === "/ledger" || p.startsWith("/ledger/")
      || p === "/drafts" || p.startsWith("/drafts/")
      || p === "/book/page"   /* S5d: the Book's view is the whole ledger, cost and margin included */
      || p === "/orders" || p.startsWith("/orders/") || p === "/stmt-users" || p === "/bulletin" || p === "/expected" || p === "/quotes" || p === "/calendar" || p === "/hush" || p === "/look" || p === "/targets" || p === "/plan"
      || p.startsWith("/claims/")   /* S6: a claim against an account, read and answered like an order */
      || p === "/threads" || p.startsWith("/threads/")   /* Step 7: an account's thread, read and answered like an order's */
      || p === "/vault/addr" || p === "/vault/pair" || p === "/geo/expand"   /* F14: an exact point is more than a name, and a short link opened is his */
      || p === "/vault/maintenance"
      || p === "/vault/key"   /* F13: the slip key's envelope is his alone */
      || p.startsWith("/slips/")   /* F13: a slip is ciphertext, and still his alone to fetch */
      || p.startsWith("/pins/")   /* a delivery's exact spot is ciphertext too, and his alone to fetch */
      /* /push/key is the ONE push route left open, and only because the VAPID public
         key is public by definition: a browser cannot create a subscription without
         it, and it authorises nothing on its own. Everything else under /push either
         stores a subscription, reads the book, or sends. */
      || (p.startsWith("/push") && p !== "/push/key")) && !writeOk(request, env)
      /* the one narrowing: a caller holding only the push key may send, and may do nothing
         else. It cannot subscribe, cannot read the summary and cannot list subscribers. */
      && !(p === "/push/send" && pushKeyOk(request, env))) return needsKey();

    /* S2a: LOAD THE SHADOW BOOK. Behind the Access gate above (the owner, or CI's service token, which CI_ROUTES lets through
       for this route alone) AND a key of its own: the Book's SALT_BOOK_KEY, or the owner's write key. Each is checked only
       when its secret is set, so an unset secret opens nothing; the dormant write-key branch of writeOk is NOT used here.
       The answer carries counts and a digest, never a row. Nothing reads the Book. */
    if (p === "/book/load") return handleBookLoad(request, env, m, url);
    if (p === "/book/derived" || p === "/book/notes") return handleBookVerb(request, env, m, p);   /* S5f-6: the export step's two writes, the derived documents and the notes */
    if (p === "/book/compact") return handleBookCompact(request, env, m, url);   /* S5f-3: the flip's and the daily job's compaction, the drafts it closes marked committed */
    if (p === "/book/statements") return handleBookStatements(request, env, m, url);
    if (p === "/book/ledger") return handleBookLedger(request, env, m, url);   /* S5e: the Book's base as a book file, for the second publish */
    if (p === "/book/page") return handleBookPage(env, m);   /* S5d: the Book's view for the page, keyed above, 404 while the flag is off */
    if (p === "/book/roster") return handleBookRoster(request, env, m, url);   /* S5: the roster road's effects, for the flip's export */
    if (p === "/book/readcheck") return handleBookReadcheck(request, env, m);   /* S3: the Book against the mirror, names only */
    if (p === "/book/pitr" || p === "/book/window") return handleBookPitr(request, env, m, p);   /* S2c: the recovery test, the same two locks */

    // --- the desk's HTTP contract -------------------------------------------------
    if (p === "/queue/ping") {
      // cloud:true is what makes the page the cloud desk (qInit, master/salt_command.html), keeping names device-local.
      // writes is empty since step E2: the Desk files nothing; the key stays for the shape the retired serve_desk.py answered.
      return json({ ok: true, cloud: true, writes: [] });
    }
    if (p === "/vault/maintenance") {
      if (m !== "GET") return json({ ok: false, error: "Maintenance changes require the authorized account CLI, not a device key." }, 405);
      return json({ ok: true, ...await vaultWriteStatus(env.SALT_LEDGER) });
    }
    if (p === "/queue") {
      /* the Desk files nothing. An entry is recorded on Salt Admin, which files it through
         /_internal/maker/inputs; the device queues the Desk posted before step E1 stay readable here and withdrawable there. */
      if (m === "POST") return json({ ok: false, error: "An entry is recorded on Salt Admin.", code: "desk-read-only" }, 410);
      if (m === "GET") return handleQueueGet(env);
      return json({ ok: false, error: "method not allowed" }, 405);
    }
    /* the Desk withdraws nothing. An entry is withdrawn on Salt Admin, through
       /_internal/maker/queue/<id>/withdraw, which this route's handler still serves. */
    if (/^\/queue\/[^/]+\/withdraw$/.test(p))
      return json({ ok: false, error: "An entry is withdrawn on Salt Admin.", code: "desk-read-only" }, 410);

    /* ONE SURFACE. The desk is the sole and only cloud copy of this book. /desk still answers so
     every link and bookmark holds. There is no /app route: a route serving a surface nobody
     maintains is worse than no route. */
    /* THE BROWSER'S OWN REVALIDATION REACHES THE STORE, AND A 304 COMES BACK. The request is
     * forwarded whole, so If-None-Match and HEAD arrive; a matching ETag answers 304 with no
     * body instead of the whole page on every open. The store is asked for /desk, where it
     * serves desk.html: it sends /desk.html there with a 307 (measured live), and a request
     * arriving at the Worker carries redirect "manual", so asking for /desk.html with the
     * request forwarded would get the 307 back and answer 404 here. Only GET and HEAD are
     * the desk; anything else falls through to the not found at the end. */
    if ((p === "/desk" || p === "/") && (m === "GET" || m === "HEAD")) {
      const res = await env.ASSETS.fetch(new Request(new URL("/desk", url), request));
      if (res && (res.ok || res.status === 304)) return res;
      /* a first open now and then answers this 404 though the desk is built. The
       * body carries the store's own status and nothing more, and the log says what kind of request met it, so the
       * next one names its cause. Header values stay out of both. */
      const store = res ? res.status : null;
      console.warn(`desk: the store answered ${store} to ${m}${request.headers.has("if-none-match") ? " if-none-match" : ""}${request.headers.has("range") ? " range" : ""}${url.search ? " query" : ""}`);
      return json({ ok: false, error: "the desk is not built", store }, 404);
    }

    /* THE BAR'S APPROVE. The desk's bar opens Salt Admin's Approve through here, so the site's address is in the
     * Worker's config (ADMIN_URL, Salt Admin's /all) and never in the public desk. Behind the same Access gate as the desk;
     * unset, it answers 404 rather than guess an address. */
    if (p === "/admin" && (m === "GET" || m === "HEAD")) return adminRedirect(env, url.searchParams.get("to"));

    /* What build is live. The phone polls this every ten seconds and reloads when the id
     * differs from the one baked into the page it is running, which is how a deploy from
     * the laptop reaches a phone already sitting open. It is deliberately the smallest
     * thing that answers the question: the id, the version and when it was built.
     * Served with no-store, and read through ASSETS so it is written by the build alone. */
    if (p === "/rev") {
      try {
        const res = await env.ASSETS.fetch(new Request(new URL("/rev.json", url), { method: "GET" }));
        if (!res || !res.ok) return json({ ok: false, error: "no build manifest" }, 404);
        /* S5d: the Book's revision beside the build id, with the flag on, and never more than a moment of the build poll's time: a Book that is loading or waking answers late, and the poll that heals a stale build must not wait on it */
        const text = await res.text(), rev = await Promise.race([bookRevOf(env), new Promise((done) => setTimeout(() => done(null), 1500))]);
        if (rev === null) return new Response(text, { status: 200, headers: JSON_HEADERS });
        try { return new Response(JSON.stringify({ ...JSON.parse(text), rev }), { status: 200, headers: JSON_HEADERS }); } catch (e) { return new Response(text, { status: 200, headers: JSON_HEADERS }); }
      } catch (e) {
        return json({ ok: false, error: "no build manifest" }, 404);
      }
    }
    /* The ledger store. READ ONLY, and no POST branch exists on purpose: see handleLedger. */
    if (p === "/ledger" || p.startsWith("/ledger/")) {
      if (m === "GET") return handleLedger(env, url);
      return json({ ok: false, error: "the ledger store is read-only" }, 405);
    }
    /* The approval step. Reads open, decisions write-gated, same posture as everything else. */
    if (p === "/drafts" || p.startsWith("/drafts/")) return handleDrafts(request, env, ctx, url, p, m);
    /* THE CUSTOMER ORDERS, relayed from the statements site: see src/orders.js.
       Keyed like the drafts, because an order names a party and a figure. NO MOVE HERE WRITES a
       queue entry: the every-minute reconcile is the one road, so a stage cannot be
       queued twice by two roads at once, and the order's card says a row is on its way. */
    /* the username-to-code map the publish writes here, for the printed board. Keyed: a
       username is the address of an account. Inverted on the desk. */
    if (p === "/stmt-users") {
      if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      /* the site's own address travels with the usernames, for the QR the desk draws on the
         board sheet. BEHIND THE KEY, with them, and never in the desk's HTML: /desk is public and
         the statements site is deliberately on its own cryptic name. tools/stmt-publish.mjs writes
         both keys on every deploy; a desk that gets no site draws no QR and says so. */
      return json({ ok: true, users: (await env.SALT_QUEUE.get("stmt-users", "json")) || {},
                    site: (await env.SALT_QUEUE.get("stmt-site")) || null });
    }
    /* his notice board across the top of Salt Counter, set from Enter and
       relayed to the site's own store over the binding. The words are checked in the relay, this Worker
       being the one place that may hold the desk's own name. */
    if (p === "/bulletin") {
      if (m === "GET") { const r = await bulletinRelay(env, "GET"); return json(r, r.ok ? 200 : (r.status || 502)); }
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      let b = {};
      try { b = await request.json(); } catch { b = {}; }
      const r = await bulletinRelay(env, "POST", b);
      return json(r, r.ok ? 200 : (r.status || 502));
    }
    /* the restock date, relayed to the site's store the bulletin's way. The Desk only reads it here
       (the Desk reads only and Salt Admin does every write); it is set on Salt Admin, which reaches
       setExpected through /_internal/maker/expected. */
    if (p === "/expected") {
      if (m === "GET") { const r = await expectedRelay(env, "GET"); return json(r, r.ok ? 200 : (r.status || 502)); }
      if (m === "POST") return json({ ok: false, error: "The restock day is set on Salt Admin.", code: "desk-read-only" }, 405);
      return json({ ok: false, error: "method not allowed" }, 405);
    }
    /* band version 2: what customers were shown and what they placed, by book and size (read only, keyed) */
    if (p === "/quotes") {
      if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      const r = await quotesRelay(env, url.searchParams.get("days"));
      return json(r, r.ok ? 200 : (r.status || 502));
    }
    /* band version 3: his calendar of marks (read only, keyed) */
    if (p === "/calendar") {
      if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      const r = await calendarRelay(env);
      return json(r, r.ok ? 200 : (r.status || 502));
    }
    /* A5: the hushed Whiteboard tips, one store for the desk and Counter Maker */
    if (p === "/hush") {
      if (!env.SALT_QUEUE) return json({ ok: false, error: "the Desk queue is required" }, 503);
      if (m === "GET") return json({ ok: true, hush: await hushGet(env.SALT_QUEUE) });
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      let b = {};
      try { b = await request.json(); } catch { b = {}; }
      const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10), until = b && b.until !== undefined ? b.until : null;
      const extra = !b || typeof b !== "object" || Array.isArray(b) || Object.keys(b).some((k) => !["id", "until", "clear"].includes(k));
      const fault = extra ? "A hush carries only id, until and clear." : hushFault(b.id, b.clear === true ? null : until, today);
      if (fault || b.clear !== undefined && b.clear !== true) return json({ ok: false, error: fault || "clear is true or absent" }, 400);
      return json({ ok: true, hush: await hushPut(env.SALT_QUEUE, b.id, until, today, b.clear === true) });
    }
    /* the theme chosen for the Desk (his word of 27 Dec 2026), one record, his alone as the Desk is: engine/look.mjs reads and checks it */
    if (p === "/look") {
      if (!env.SALT_QUEUE) return json({ ok: false, error: "the Desk queue is required" }, 503);
      const r = await LOOK_ENGINE.road(env.SALT_QUEUE, "look", m, () => request.json().catch(() => null), "", new Date().toISOString());
      return json(r.body, r.status);
    }
    /* what was opened and tapped on the Desk, counted, behind the gate above and with no write key asked: it reads nothing and holds nothing of the book.
       JSON alone, so no page elsewhere can send one */
    if (p === "/tally") {
      const r = await TALLY_ENGINE.road(env.TALLY, "desk", m, () => /^application\/json\b/i.test(String(request.headers.get("content-type") || "")) ? request.json().catch(() => null) : null, Date.now());
      return json(r.body, r.status);
    }
    /* Wave 1, item 4: his weekly targets, the store Salt Admin's Target writes, for the Desk's own Week */
    if (p === "/targets") {
      if (!env.SALT_QUEUE) return json({ ok: false, error: "the Desk queue is required" }, 503);
      if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return json({ ok: true, targets: await targetsGet(env.SALT_QUEUE) });
    }
    /* Wave 1, item 6: his cash plan's figures, the store Salt Admin's Cash writes, for the Desk's own plan */
    if (p === "/plan") {
      if (!env.SALT_QUEUE) return json({ ok: false, error: "the Desk queue is required" }, 503);
      if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return json({ ok: true, plan: await planStoreGet(env.SALT_QUEUE) });
    }
    if (p === "/orders") {
      if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      /* THE SITE'S THREE READS GO TOGETHER: orders, claims and threads are separate questions of the statements
         site and none waits on another, so the page spends one trip's time, not three. */
      const every = url.searchParams.get("all") === "1";
      const [r, c, t] = await Promise.all([listOrders(env, every), listClaims(env, every), listThreads(env)]);
      /* S6 6.6: and the claims against accounts beside them, each on a card of its own; a site that cannot say leaves none */
      if (r.ok) { r.claims = c.ok ? c.claims : []; if (!c.ok) r.claimsUnread = c.error; }
      /* Step 7: and every account's thread, his Chat, each on a card of its own */
      if (r.ok) { r.threads = t.ok ? t.threads : []; if (!t.ok) r.threadsUnread = t.error; }
      /* S11 11.13: and what each has to offer again, a row he rejected, read off the drafts; the desk's alone */
      if (r.ok && env.SALT_LEDGER) {
        const db = env.SALT_LEDGER;
        /* the rejected rows and the live yes are two questions of the store: asked together; a store before migrations/0011 has no
           yes to say, which is the null */
        const [again, ys] = await Promise.all([
          againOf(db, r.orders.map((o) => o.id)),
          /* and whether his Accept is given and not yet spent: its row being drafted (`waiting`), or waiting under Approve
             because it came out other than he saw (`differs`); the card then offers no second Accept.
             Negotiate: an offer of his waiting on their answer, its row not yet queued, is `offer`: the card shows it open */
          soft(() => db.prepare("SELECT order_id,status,(entry IS NULL AND json_extract(shown,'$.offer') IS NOT NULL) AS off FROM preapproval WHERE stage='ack' AND status IN ('waiting','differs')").all())
        ]);
        for (const o of r.orders) if (again[o.id]) o.again = again[o.id];
        await Promise.all(r.orders.filter((o) => again[o.id] && !again[o.id].includes("pay"))
          .map(async (o) => { try { if ((await dropMode(db, o.id)).whole) o.againWhole = true; } catch (e) { /* none */ } }));
        if (ys) {
          const yes = new Map((ys.results || []).map((y) => [y.order_id, y.off && y.status === "waiting" ? "offer" : y.status]));
          for (const o of r.orders) if (yes.has(o.id)) o.yes = yes.get(o.id);
        }
      }
      return json(r, r.ok ? 200 : 503);
    }
    /* Step 7: HIS CHAT. Every account's thread, read every 2 seconds while one is open on his screen; and his line on one,
       or his No reply needed, checked by siteWords before it goes */
    if (p === "/threads") {
      if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      const r = await listThreads(env);
      return json(r, r.ok ? 200 : 503);
    }
    const tm = /^\/threads\/([^/]+)$/.exec(p);
    if (tm) {
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      let b = {};
      try { b = await request.json(); } catch { b = {}; }
      const r = await threadRelay(env, decodeURIComponent(tm[1]), b);
      return json(r, r.ok ? 200 : (r.status || 502));
    }
    /* S9 9.8 FIX: the desk's page tells Salt Admin what waits here, its own Waiting on you count (tellWaiting) */
    if (p === "/orders/waiting") {
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      let b = {};
      try { b = await request.json(); } catch { b = {}; }
      const r = await tellWaiting(env, b && b.n, b && b.age);
      return json(r, r.ok ? 200 : (r.status || 502));
    }
    /* AN OLDER SALE'S ORDER, IMPORTED. Behind the write key with every /orders/ route; up to 20 rids, dry by default
       (dry: false runs it); refused whole unless the tie-out is clean. A rid is never an order id, so it is read before a move `/orders/<u>/<id>`. */
    if (p === "/orders/import") {
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      let b = {};
      try { b = await request.json(); } catch { b = {}; }
      let r;
      try { r = await deskImport(env, b); } catch (e) { r = { ok: false, status: 500, error: String((e && e.message) || e) }; }
      if (r.ok && r.dry === false) await liveTell(env, ctx, "orders");
      return json(r, r.ok ? 200 : (r.status || 502));
    }
    /* THE RID BACKFILL (tools/orders-rid.mjs), behind the write key; dry by default, refused whole unless the tie-out is clean */
    if (p === "/orders/rid") {
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      let b = {};
      try { b = await request.json(); } catch { b = {}; }
      let r;
      try { r = await deskRidStamp(env, b); } catch (e) { r = { ok: false, status: 500, error: String((e && e.message) || e) }; }
      if (r.ok && r.dry === false && r.stamped) await liveTell(env, ctx, "orders");
      return json(r, r.ok ? 200 : (r.status || 502));
    }
    if (p === "/orders/unimport") {
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      let b = {};
      try { b = await request.json(); } catch { b = {}; }
      let r;
      try { r = await deskUnimport(env, b); } catch (e) { r = { ok: false, status: 500, error: String((e && e.message) || e) }; }
      if (r.ok && (r.results || []).some((x) => x && x.ok)) await liveTell(env, ctx, "orders");
      return json(r, r.ok ? 200 : (r.status || 502));
    }
    /* S11: THE CARD'S OWN ROUTES, by the order's id alone. An order id is minted digits and letters with a
       dash (mintOrderId) and is never one of these words, so they are read before a move `/orders/<u>/<id>`. */
    /* S6 11.14: Not found, on a claim of theirs on an order, or against the account (the claim's id begins with `a`) */
    const nf = /^\/(orders|claims)\/([^/]+)\/notfound$/.exec(p);
    if (nf) {
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      let b = {};
      try { b = await request.json(); } catch { b = {}; }
      let r;
      try { r = nf[1] === "orders" ? await notFoundOrder(env, decodeURIComponent(nf[2]), b) : await notFoundClaim(env, decodeURIComponent(nf[2]), b); }
      catch (e) { r = { ok: false, status: 500, error: String((e && e.message) || e) }; }
      if (r.ok) await liveTell(env, ctx, "orders");   /* an order tap the Desk relays tells the open desks */
      return json(r, r.ok ? 200 : (r.status || 502));
    }
    /* S6 11.15: a claim against the account, drawn row by row and received in one tap */
    const cc = /^\/claims\/([^/]+)\/(preview|received)$/.exec(p);
    if (cc) {
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      let b = {};
      try { b = await request.json(); } catch { b = {}; }
      const by = phoneBy((b && typeof b.by === "string" && b.by.trim().slice(0, 40)) || "phone");
      let r;
      try {
        if (cc[2] === "preview") { r = await claimPreview(env, decodeURIComponent(cc[1])); if (r.ok) delete r.own; }
        else {
          r = await claimReceived(env, decodeURIComponent(cc[1]), b, by);
          if (r.approved && r.approved.length) await afterApproval(env, ctx, r.approved);
        }
      } catch (e) { r = { ok: false, status: 500, error: String((e && e.message) || e) }; }
      if (r.ok && cc[2] === "received") await liveTell(env, ctx, "orders");
      return json(r, r.ok ? 200 : (r.status || 502));
    }
    const cm = /^\/orders\/([^/]+)\/(preview|accept|handed|cash|received|again|restate|offer|withdraw)$/.exec(p);
    if (cm) {
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      let b = {};
      try { b = await request.json(); } catch { b = {}; }
      const id = decodeURIComponent(cm[1]);
      let r;
      const by = phoneBy((b && typeof b.by === "string" && b.by.trim().slice(0, 40)) || "phone");
      try {
        if (cm[2] === "preview") r = await previewOrder(env, id, b);
        /* Negotiate: his offer on an order whose price they asked for, and its withdrawal */
        else if (cm[2] === "offer") r = await offerOrder(env, id, b, by);
        else if (cm[2] === "withdraw") r = await withdrawOffer(env, id, b);
        else if (cm[2] === "accept") {
          r = await acceptOrder(env, id, b, by);
          /* the stage rung for the row his yes approved; any other row the same drafting pass approved is followed
             as every approval is (its own order moved), this one having moved its order already */
          const others = ((r.drafted && r.drafted.approved) || []).filter((x) => x !== r.draft);
          if (others.length) await afterApproval(env, ctx, others);
          else if (r.approved) stageOnApproval(env, ctx);
        } else {
          /* S11 11.12: Collected, Cash received and Received record his yes, then the site hears the move and the
             ledger is told in the request's tail, as any move of his is */
          const mirror = env.SALT_LEDGER ? bookOnce(env.SALT_LEDGER) : null;   /* the tap and its tail read the mirror once */
          r = await ({ handed: handedOrder, cash: cashOrder, restate: restateOrder, received: receivedOrder, again: againOrder })[cm[2]](env, id, b, by, undefined, mirror);
          if (r.ok && r.preapproval && r.preapproval.spent === "applied") await afterApproval(env, ctx, [r.preapproval.draft]);
          if (r.ok) reconcileOnTap(env, ctx, mirror);
        }
      } catch (e) { r = { ok: false, status: 500, error: String((e && e.message) || e) }; }
      if (r.ok && cm[2] !== "preview") await liveTell(env, ctx, "orders");
      return json(r, r.ok ? 200 : (r.status || 502));
    }
    const om = /^\/orders\/([^/]+)\/([^/]+)$/.exec(p);
    if (om) {
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      let b = {};
      try { b = await request.json(); } catch { b = {}; }
      /* S11: cash he took moves the ledger's mark with it, so only the cash route, which books its row, may send it */
      /* `maker` is Counter Admin's alone, set by the Desk's own private route; a phone never carries it */
      if (b && typeof b === "object") delete b.maker;
      if (b && b.cash) return json({ ok: false, error: "cash taken is recorded through orders/<id>/cash, which books its row" }, 400);
      /* S6: and a claim is answered only through orders/<id>/received, which books its row */
      if (b && b.verdict) return json({ ok: false, error: "a claim is answered through orders/<id>/received, which books its row" }, 400);
      const r = await moveOrder(env, om[1], om[2], b);
      if (!r.ok) return json({ ok: false, error: r.error }, r.status || 502);
      if (!r.order.code) r.warn = "no desk code is mapped to " + r.order.u + ", so nothing can be queued for the ledger: publish the statements again";
      /* and the ledger hears about it now. ONLY A MOVE: a mark is the reconcile's own
         bookkeeping written back, and answering it with another reconcile would be the desk
         talking to itself; a line on the thread moves no goods and no money. */
      if (b && (b.status || b.handover)) { reconcileOnTap(env, ctx); await liveTell(env, ctx, "orders"); }
      return json(r);
    }
    /* Run the drafter on demand rather than waiting for the cron: needed to prove it from
       outside, and needed the moment an entry is queued and you want the row now. Write-gated,
       because it writes rows into `draft`. `?dry=1` reports what it would draft and stores
       nothing. */
    /* ---- WEB PUSH -------------------------------------------------------------------
     * The phone asks for the public key, subscribes, and from then on the Worker can WAKE its
     * service worker. Nothing is ever sent IN the push: see src/push.js for why. The worker
     * wakes, reads /push/summary, and writes the banner from live state.
     */
    if (p === "/push/key") {
      return json({ ok: true, key: env.VAPID_PUBLIC_KEY || null,
        configured: !!(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_JWK) });
    }
    if (p === "/push/subscribe") {
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      if (!env.SALT_QUEUE) return json({ ok: false, error: "no KV binding" }, 500);
      let b;
      try { b = await request.json(); } catch { return json({ ok: false, error: "bad JSON" }, 400); }
      const ep = b && b.endpoint;
      if (typeof ep !== "string" || !/^https:\/\//.test(ep)) {
        return json({ ok: false, error: "a subscription needs an https endpoint" }, 400);
      }
      /* KEYED BY A HASH OF THE ENDPOINT, not by device id. The same phone resubscribing with a
         new endpoint is a new record and the old one dies on its next 410; two devices never
         collide; and the raw endpoint, which is a capability URL, is not in the key name. */
      const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ep));
      const id = [...new Uint8Array(h)].slice(0, 12).map((x) => x.toString(16).padStart(2, "0")).join("");
      /* topics, when given, narrow what wakes this device: see sendPush */
      const topics = Array.isArray(b.topics) ? b.topics.filter((t) => typeof t === "string" && /^[a-z]{1,20}$/.test(t)).slice(0, 8) : null;
      await env.SALT_QUEUE.put("push:" + id, JSON.stringify(Object.assign({ endpoint: ep, at: new Date().toISOString() }, topics ? { topics } : {})));
      return json({ ok: true, id });
    }
    if (p === "/push/unsubscribe") {
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      let b;
      try { b = await request.json(); } catch { return json({ ok: false, error: "bad JSON" }, 400); }
      if (!b || !b.endpoint) return json({ ok: false, error: "no endpoint" }, 400);
      const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(b.endpoint)));
      const id = [...new Uint8Array(h)].slice(0, 12).map((x) => x.toString(16).padStart(2, "0")).join("");
      await env.SALT_QUEUE.delete("push:" + id);
      return json({ ok: true, id, removed: true });
    }
    /* WHAT THE WOKEN SERVICE WORKER READS. Counts and states only: no money, no party code, no
       date. It is still keyed, because a read carrying the book needs the key, and a rule with a
       convenient exception stops being a rule. */
    if (p === "/push/summary") {
      const out = { ok: true, pending: 0, refused: 0, refunds: 0, now: 0, lines: [] };
      /* adminOn tells the banner that Salt Admin holds a subscribed device, so the Desk drops what waits
         on his decision; inform is the last thing the system did that the Desk reports (POST /push/send), once past the mark
         the banner sends as ?isince=. A word and a moment, never a code, a name or an amount. */
      try {
        if (await env.SALT_QUEUE.get(ADMIN_ON)) out.adminOn = true;
        const inf = await env.SALT_QUEUE.get("inform:last", "json"), isince = url.searchParams.get("isince");
        if (inf && typeof inf.k === "string" && typeof inf.at === "string" && (!isince || inf.at > isince)) out.inform = { k: inf.k, at: inf.at };
      } catch (e) { /* a banner is not worth an error path */ }
      try {
        if (env.SALT_LEDGER) {
          const d = await env.SALT_LEDGER.prepare("SELECT COUNT(*) AS n FROM draft WHERE status='pending'").first();
          out.pending = (d && d.n) || 0;
          const r = await env.SALT_LEDGER.prepare("SELECT COUNT(*) AS n FROM refused").first();
          out.refused = (r && r.n) || 0;
          /* THE REFUND THE MORNING ROUND WAKES HIM FOR. It fires on an open customerRefunds row and the banner never named one, so the round he now actually receives could read
             "square" over money he is holding that is somebody else's. Read exactly as the nudge
             reads it: the collection lives in `entry`, and the row itself says whether it is paid. */
          try {
            const rf = await env.SALT_LEDGER.prepare("SELECT doc FROM entry WHERE collection='customerRefunds'").all();
            out.refunds = (rf.results || []).filter((x) => { try { return !JSON.parse(x.doc).paidOn; } catch (e) { return false; } }).length;
          } catch (e) { out.refunds = 0; }
        }
        /* `placed` apart, because only those are his to acknowledge; an acknowledged
           order is a row and the banner no longer asks him to acknowledge it */
        /* and the lines a customer wrote since `?since=` (an ISO moment; none, the last ten minutes), at most three, so his banner
           can show each on its own. Read off the orders this already reads, stored nowhere. */
        const ow = await ordersWaiting(env, url.searchParams.get("since"));
        out.orders = ow.waiting; out.placed = ow.placed; out.lines = ow.lines || [];
        /* and the last thing a customer DID, while it is fresh. The banner is built from this
           summary and from nothing else, so without it a wake sent because somebody paid reads as
           "an order waiting", which is the wrong sentence about the right order. */
        try {
          const nw = await env.SALT_QUEUE.get("orders:news", "json");
          if (nw && nw.what && Date.now() - Date.parse(nw.at) < 10 * 60 * 1000) out.news = nw.what;
        } catch (e) { /* a banner is not worth an error path */ }
      } catch (e) { out.warn = String((e && e.message) || e); }
      return json(out);
    }
    if (p === "/push/send") {
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      let b = {};
      try { b = await request.json(); } catch { /* a bare POST is fine: it is a wake, not a message */ }
      const tag = (b && b.tag) || "salt";
      /* what the system did (a fold live or refused, a suite red, a stock light) is kept a day for the banner to read */
      if (INFORM_TAGS.has(tag) && env.SALT_QUEUE) {
        try { await env.SALT_QUEUE.put("inform:last", JSON.stringify({ k: tag, at: new Date().toISOString() }), { expirationTtl: 86400 }); } catch (e) { /* the wake still goes */ }
      }
      /* AN INFORM WAKES AS salt. The Desk subscribes to orders, approve and salt (the master's ALERT_TOPICS), and sendPush
         drops a device whose topics lack the tag, so a wake sent under the inform's own name would reach no device.
         The kind travels in inform:last, which the banner reads; the wake only has to arrive. */
      return json(await sendPush(env, { tag: INFORM_TAGS.has(tag) ? "salt" : tag, urgency: (b && b.urgency) || "normal",
        only: b && typeof b.endpoint === "string" ? b.endpoint : "" }));   /* the desk's Send a test names its own device */
    }
    if (p === "/push/subscribers") {
      return json({ ok: true, count: (await listSubs(env)).length });
    }

    if (p === "/draft-now") {
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      if (!writeOk(request, env)) return needsKey();
      try {
        if (url.searchParams.get("dry") === "1") return json(await dryRunDrafter(env));
        const r = await draftedTold(env, ctx, await runDrafter(env));
        await afterApproval(env, ctx, r.approved);   /* S11: a row his yes approved sets going what any approval does */
        return json(r);
      } catch (e) {
        return json({ ok: false, error: String((e && e.message) || e) }, 500);
      }
    }
    if (p === "/vault/pair") {
      if (!env.SALT_WRITE_KEY) return json({ ok: false, error: "A configured write key is required for the vault pair." }, 503);
      if (!writeOk(request, env)) return needsKey();
      return m === "POST" ? vaultWriteResponse(env, () => handleVaultPair(request, env, m)) : handleVaultPair(request, env, m);
    }
    /* the Desk files no name. Add ID, Amend ID and a place are filed on Salt Admin, through
       /_internal/maker/inputs/(add-id|amend-id|place), which reaches handleVaultInput under the same write gate. */
    if (/^\/vault\/inputs\/(add-id|amend-id|place)$/.test(p))
      return json({ ok: false, error: "A name is filed on Salt Admin.", code: "desk-read-only" }, 410);
    if (p === "/vault") {
      if (m === "GET") return handleVaultGet(env);               // ciphertext only
      if (m === "POST") {
        if (!writeOk(request, env)) return needsKey();
        return vaultWriteResponse(env, () => handleVaultPost(request, env));
      }
      return json({ ok: false }, 405);
    }
    if (p === "/vault/addr") return m === "POST" ? vaultWriteResponse(env, () => handleVaultAddr(request, env, m))
      : handleVaultAddr(request, env, m);
    if (p === "/vault/key") return handleVaultKey(env, m);              // F13: the slip key, sealed, keyed, never written here
    /* F13: A PAYMENT SLIP, relayed as the site filed it: ciphertext the desk opens with the slip key its unlock holds */
    const sl = /^\/slips\/([^/]+)\/([^/]+)$/.exec(p);
    if (sl) {
      if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      const r = await slipRelay(env, decodeURIComponent(sl[1]), decodeURIComponent(sl[2]));
      return json(r, r.ok ? 200 : (r.status || 502));
    }
    /* A DELIVERY'S EXACT SPOT, relayed as the site filed it: ciphertext the desk opens with the slip key */
    const pn = /^\/pins\/([^/]+)\/([^/]+)$/.exec(p);
    if (pn) {
      if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      const r = await pinRelay(env, decodeURIComponent(pn[1]), decodeURIComponent(pn[2]));
      return json(r, r.ok ? 200 : (r.status || 502));
    }
    if (p === "/geo/expand") {                                          // F14: a short Maps link, one redirect, nothing kept
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      return handleGeoExpand(request);
    }
    // The reseller menu needs the LAN signing secret; it stays a laptop-only feature.
    if (p === "/menu/publish" || p === "/menu/mint" || p === "/qr") {
      return json({ ok: false, error: "the reseller menu is laptop-only" }, 501);
    }

    /* ============ THE RETIRED STATEMENT ROUTE, AND WHY IT IS A HANDLER AND NOT A DELETION ====
     *
     * DELETING A ROUTE ON THIS WORKER DOES NOT CLOSE IT. Every unmatched GET falls to the SPA
     * fallback below, which serves the desk. So without this handler /s/<CODE> would not answer 404:
     * it would answer with the WHOLE PUBLIC LEDGER, at REQUIRE_ACCESS "0", with no sign-in.
     * Statements already in customers' hands print
     * "https://salt-command.qyts8mh72kyg.workers.dev/s/<CODE>" under "Scan to open this statement",
     * (the Worker's name until 27 Dec 2026, an address that answers nothing now), so each of those QR codes would lead to every other customer's code and balance, every cost
     * and margin, the P&L and the sourcing plan.
     *
     * The suite checks it with a fetch, not by reading this file's source; see "the retired route is
     * a dead end" in test/verify.mjs.
     *
     * 410, NOT A REDIRECT, AND THE COPY NAMES NO ADDRESS. A redirect would hand the statements
     * site's address to anyone who scanned an old code off a photographed sheet, which is the one
     * thing moving the statements off this Worker was meant to prevent. A reader who gets here is
     * told the sheet is out of date and to ask for a current one, and nothing else. */
    if (p === "/s" || p.startsWith("/s/")) {
      const gone = '<!doctype html><html lang="en"><meta charset="utf-8">'
        + '<meta name="viewport" content="width=device-width,initial-scale=1">'
        + '<meta name="robots" content="noindex,nofollow,noarchive">'
        + "<title>This statement link has expired</title>"
        + '<body style="margin:0;min-height:100vh;display:grid;place-items:center;'
        + 'background:#05080a;color:#f2f4f5;font:15px/1.7 system-ui,sans-serif">'
        + '<div style="max-width:26em;padding:2em;text-align:center">'
        + '<h1 style="font-size:1.1em;margin:0 0 .6em;color:#c5a059">This statement link has expired</h1>'
        + '<p style="color:#a6afb5;margin:0">The sheet you scanned is out of date. Please ask for a '
        + "current statement, which carries a new code and a username.</p>"
        + "</div></body></html>";
      const html = (m === "GET" || m === "HEAD");
      return new Response(html ? gone : JSON.stringify({ ok: false, error: "gone" }), {
        status: 410,
        headers: {
          "content-type": html ? "text/html; charset=utf-8" : "application/json; charset=utf-8",
          "cache-control": "no-store",
          "x-robots-tag": "noindex, nofollow, noarchive",
          "referrer-policy": "no-referrer",
          "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
        }
      });
    }

    // --- static assets, with SPA fallback the Worker owns ------------------------
    if (m === "GET" || m === "HEAD") {
      const res = await env.ASSETS.fetch(request);
      if (res.status === 404) {
        /* THE FALLBACK NAMES THE DESK RATHER THAN THE ROOT. It used to re-fetch "/",
           which resolved through the asset store to index.html; that file is retired, so the
           fallback would have 404'd and an old /app bookmark with it. There is one surface
           and this is where every unknown path lands on it. */
        return env.ASSETS.fetch(new Request(new URL("/desk.html", url), request));
      }
      return res;
    }
    return json({ ok: false, error: "not found" }, 404);
  }
};
