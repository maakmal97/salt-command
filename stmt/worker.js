/* stmt/worker.js: THE STATEMENTS SITE. A second Worker, on its own address, with nothing else on it.
 *
 * WHY IT IS NOT A ROUTE ON THE LEDGER'S WORKER. The first cut
 * served statements at /s/<CODE> on salt-command itself. That put the address a customer scans
 * one path segment away from the desk, and the desk is open: anyone who trimmed the URL read the
 * whole ledger. Everything lives there, so nothing a customer holds may point at it. This Worker
 * has a cryptic name of its own, its own KV store, no assets, no D1, no write key and no idea the
 * ledger exists. The one thing it can serve is a single customer's own ciphertext, and only after
 * a password check.
 *
 * THE ADDRESS IS THE WORKER'S NAME in wrangler.stmt.jsonc. It shares the account's workers.dev
 * subdomain with the desk, which is one thing a curious customer could still notice; a custom
 * domain on this Worker is the fix for that, and it is one line in the same file.
 *
 * FOUR THINGS STAND BETWEEN AN ACCOUNT AND THE PUBLIC, and none is trusted alone:
 *   1. The statements are AES-GCM ciphertext at rest, encrypted under the customer's own
 *      password with the vault's crypto. This Worker holds no key and could not read one if
 *      the route were wrong. A mistake here leaks noise.
 *   2. A PBKDF2 verifier decides whether the envelope is handed over at all.
 *   3. Ten failed attempts lock a username for fifteen minutes. A username is random rather
 *      than a desk code, so it is not guessable from a roster, and an unknown username answers
 *      exactly as a wrong password does, so the list cannot be walked either.
 *   4. STMT_MASTER is the owner's override. The customer's password cannot be changed: a
 *      customer who has lost his asks for it again, and the owner reads it back from
 *      _passwords.json.
 *
 * WHAT A RECORD HOLDS (live statements): a verifier; the content key wrapped under
 * the password and, when the issue was made with it, under the master; an empty bundle (no monthly
 * issue) sealed under that content key; and, once the deploy has run, the live document sealed under
 * the same key with the moment it was written. The deploy rewrites the live document after every
 * fold. This Worker reads none of it: it hands the record over or it does not.
 *
 * WHAT IS DELIBERATELY NOT HERE: any check that the reader is the right person. A password
 * shared is a password shared, and an open page can be photographed. This route makes an
 * account hard to reach by accident or by grinding. It cannot make a document un-forwardable,
 * and nothing in the copy implies otherwise.
 *
 * NO IMPORT FROM src/ OR tools/. The suite proves it: this Worker must bundle on its own, and
 * must never be able to reach the ledger's code even by accident.
 */
import { placeSearch } from "./place.js";
import { landingPage, shutPage, notFoundPage, MON3, markThumbHtml } from "./page.js";
import { testShell } from "./testsurface.js";
import { SW_JS } from "./sw.js";
import { ADMIN_SW_JS, ADMIN_SHORTCUTS } from "./admin-sw.js";
import { identity } from "./access.js";
import { handleStaff } from "./staff.js";
import { adminTier, doorOn, cookieOf, enterCookie, leaveCookie, staffCookie, keepFor, withinDay, actingCode, ownerOf, DESK_BY, ADMIN_COOKIE, ADMIN_TTL, ADMIN_IDLE, ADMIN_KEY_RE } from "./admins.js";
import { maintenance, exempt, MAINT_KEY, maintOf, switchOf, backWords } from "./maintenance.js";
import QR from "./qr.js";
import LOOK_ENGINE from "./look.js";
import TALLY_ENGINE from "./tally.js";
import { getMany } from "./kvbulk.js";
import { SIGNIN_RE, SIGNIN_TTL, mintSignin, burnSignin, peekSignin, idOf, pointAt, unpoint, devPrefix, mintHandover, burnHandover, dropHandover, sessKey, deviceOf } from "./signin.js";
import { endpointId, pushKeys, wakeCustomer, wakeEveryone, wakeOwner, wakeTest, onSheet, OWNER_KINDS, OWNER_ORDER_RE } from "./push.js";
import { linkMessage, signInMessage, totalsLine, monthNameOf } from "./send.js";
import { ICON_PNG_B64, ICON_SIZE, ADMIN_ICON_PNG_B64, TAB_ICON_PNG_B64, ADMIN_TAB_ICON_PNG_B64, ALERT_ICON_B64 } from "./icons.js";
import { AMB_THEME } from "./statement-css.js";
import { refusal, clip, WORDS } from "./words.js";
import { PK_TTL, PK_ALGS, PK_ID_RE, PKT_RE, pkKey, pkdPrefix, pkdKey, b64u, unb64, mintChallenge, spendChallenge, readChallenge, clientOk, authOk, sigOk, wrapShape, handleOf } from "./passkey.js";
import { handleAdminBio } from "./adminbio.js";
import { takeSlip, keepSlip, slipTooBig, slipPub, readSlip, SLIP_ID_RE } from "./slip.js";
import { takePhoto, keepPhoto, dropPhoto, dropPhotoOut, keepPhotos, dropPhotos, dropPhotosOut, photoTooBig, picNamed, fileKey, keyBad, kidOf, readPhotoOut, PIC_ID_RE } from "./photo.js";
import { payCodes, shapeAccounts } from "./paycodes.js";
import { payDownKept, liveAccounts, railDownKey } from "./paystate.js";
import { PAY_ACCOUNTS } from "./pay.js";
import { takePin, keepPin, readPin } from "./pin.js";
import { readCalendar } from "./calendar.js";
import { fileQuote, markPlaced, daysOf, quoteSummary, checkQuote } from "./quotes.js";   /* band version 2: every quote shown is recorded */
import { handleMaker, publicHours, customerAmend, takeNudge, fileConfirm, fileReply } from "./maker.js";
import { TEST_USER, TEST_PASS, TESTS, TEST_USERS, isTest, fixKey, accountRecord, withExamples, exampleBulletin, examplePay, isExample,
  exampleMove, exampleReplace, exampleClaim, exampleThread, exampleSay, exampleDeskSay, examplePools, exampleJoin, examplePlace, exampleReset } from "./testfix.js";
/* S10 (D10): the site's one Durable Object is exported from the main module, which is where the binding in
   wrangler.stmt.jsonc looks for its class */
export { OrderBook } from "./orderbook.js";
/* and the one that decides what is spent and counts the wrong tries, one at a time */
export { SignIns } from "./signins.js";
import { SignInsOff, beginTry, withTry, settled, spendUnused } from "./once.js";
import { readPoints, resolvePoint } from "./points.js";
import { booksOff } from "./books.js";
import { sendReminders } from "./remind.js";
import { deskHeaders, deskKeyOk as deskOk, sessionToken } from "./wire.js";
import { mintSession, newSessionToken, dropSession, sessionUser, sessionOfToken, sessionOfSocket, onBook, liveConnect, liveDrop, SESSION_TTL, customerView, deskOrderView, importOrders, unimportOrders, allOrders, ordersOwing, placeOrder, replaceOrder, customerMove, deskMove, orderMarks, dropOrders, toChase, chaseDue, markChased, chaseSlot, toRate, markRateAsk, orderDump, orderParity, claimAccount, claimView, allClaims, deskClaim, CLAIM_ID_RE,
  threadOf, threadView, sayThread, allThreads, deskThread, expectedSet, expectedLive, poolsOf, poolJoin, poolView, accountBook, fullHours, ownerTell, turnedOrders, doorPing } from "./orders.js";

const UKEY = (u) => "u:" + u;
const FKEY = (k) => "fail:" + k;          // keyed on address AND username; see handleOpen
const IPKEY = (ip) => "ipfail:" + ip;     // one caller sweeping many accounts
const MKEY = (ip) => "mfail:" + ip;       // the override's own brake, so a locked account cannot shut it
const SKEY = (u) => "seen:" + u;
/* the theme a person chose (his word of 27 Dec 2026), a customer's on the Counter and an admin's on Salt Admin, each its own record; engine/look.mjs reads and checks both */
const LOOKKEY = (u) => "look:" + u, ADMLOOKKEY = (u) => "look-admin:" + u;
const MAX_FAILS = 10;
const MAX_IP_FAILS = 30;
const FAIL_TTL = 900;                                   // fifteen minutes; the KV minimum is 60
const USER_RE = /^[23456789abcdefghjkmnpqrstvwxyz]{4}-[23456789abcdefghjkmnpqrstvwxyz]{4}$/;

const HEADERS = {
  "cache-control": "no-store",
  "x-robots-tag": "noindex, nofollow, noarchive",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff"
};
const ADMIN_EMAIL = "maakmal97@icloud.com";
const isAdminIdentity = (who) => !!who && typeof who.email === "string"
  && who.email.trim().toLowerCase() === ADMIN_EMAIL;
const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: Object.assign({ "content-type": "application/json; charset=utf-8" }, HEADERS)
});
/* the site's plain 404 is marked here, and a request that asks for a page (a browser's address bar, whose Accept
   names text/html) is answered with the styled one at the door of the Worker (the end of this file); a page's own fetch, which asks for anything,
   keeps the plain words. */
const PLAIN404 = new WeakSet();
/* THE TEST SURFACE: a customer request made under /all/test/c, both locks passed and its session a test
   account's. Marked here, never by a header a client could send, so the customer's road reads that account's fixture alone. */
const TEST_REQ = new WeakSet();
/* HIS MAINTENANCE SWITCH IS
   A NOTICE AND A SIGN-IN STOP, NOT A BLOCK (stmt/maintenance.js). fetch reads the switch once for a request the machine routes do not carry and
   marks the request here with the moment it lifts (ms); a request not marked is not under it, the test surface's included. Every road that opens
   an account or writes for a customer reads this mark and refuses with `maint`, unless the account is an admin account (adminTier). */
const MAINT_SW = new WeakMap();
const maintNo = (until) => json(Object.assign({ ok: false }, refusal("maint", { back: backWords(until, Date.now()) })), 503);
/* the moment the switch lifts if this request is held for this account, else 0 (an admin account is never held; an unknown account is) */
const maintHeld = (request, acct) => (MAINT_SW.get(request) && !adminTier(acct) ? MAINT_SW.get(request) : 0);
const notFound = () => {
  const r = new Response("Not found", { status: 404, headers: Object.assign({ "content-type": "text/plain; charset=utf-8" }, HEADERS) });
  PLAIN404.add(r);
  return r;
};
/* THE DEADLINE A WAKE FROM THE BOOK NAMES, its `ms`: a whole number of milliseconds from 1 to OWNER_WAKE_MS_MAX,
   and 0, no deadline, for anything else (a wake from the Desk's own road names none) */
export const wakeDeadline = (b) => (b && Number.isInteger(b.ms) && b.ms > 0 && b.ms <= OWNER_WAKE_MS_MAX ? b.ms : 0);

/* ---- THE TEST ACCOUNT ---------------------------------
 * One account he can open anywhere, that counts nowhere, and that he can destroy with one tap. Its
 * name and password are stated in stmt/testfix.js, with the fixture laid over it. It is
 * made with a random key of its own, so no statement, no price list and no laptop secret is involved
 * in it; his page makes the key and its wraps (makeTest). */
export { TEST_USER, TEST_PASS, TEST_USERS };

/** Case and punctuation are forgiven; anything that is not eight symbols of the alphabet is "". */
export function normUser(s) {
  s = String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (s.length !== 8) return "";
  s = s.slice(0, 4) + "-" + s.slice(4);
  if (isTest(s)) return s;
  return USER_RE.test(s) ? s : "";
}

/* THE PASSWORD IS FORGIVEN THE SAME WAY: a statement password is sixteen symbols of
   one alphabet in four groups, and one typed without its hyphens, with the wrong ones, or in
   capitals is the same password. Only a value that is exactly sixteen such symbols is reshaped;
   anything else, the owner's master passphrase included, is compared as typed. The page takes it
   in four boxes of four and joins them with hyphens; this is the same rule at the door, so a
   password works whatever the page did. */
const PASS_RE = /^[23456789abcdefghjkmnpqrstvwxyz]{16}$/;
export function normPass(s) {
  const t = typeof s === "string" ? s.trim() : "";
  const raw = t.toLowerCase().replace(/[^a-z0-9]/g, "");
  /* the test account's password is sixteen zeros, forgiven the same way a real one is */
  if (/^0{16}$/.test(raw)) return TEST_PASS;
  if (!PASS_RE.test(raw)) return t;
  return raw.slice(0, 4) + "-" + raw.slice(4, 8) + "-" + raw.slice(8, 12) + "-" + raw.slice(12);
}

const b64d = (s) => {
  const raw = atob(s), a = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) a[i] = raw.charCodeAt(i);
  return a;
};
/* C5: a font or icon is decoded once per isolate, on its first request and never at import, and the
   same bytes answer every later request (a Response copies its body, so the array is never spent). */
const BYTES = new Map();
function bytesOf(name, b64) {
  let b = BYTES.get(name);
  if (!b) { b = b64d(b64); BYTES.set(name, b); }
  return b;
}
const b64e = (buf) => {
  let s = ""; const a = new Uint8Array(buf);
  for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
  return btoa(s);
};
function ctEq(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/* The round count travels WITH each record, so raising it later does not strand statements
   already issued. It is far below the 150,000 the encryption key uses, deliberately: this one
   runs on every attempt inside a Worker's CPU budget, and the passwords it guards are sixteen
   random symbols rather than anything a person chose. tools/stmt-crypto.mjs states the whole
   argument, including when it would stop being true. */
async function verifierOk(pass, verifier) {
  if (!verifier || !verifier.salt || !verifier.hash) return false;
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: b64d(verifier.salt), iterations: verifier.rounds || 10000, hash: "SHA-256" }, base, 256);
  return ctEq(b64e(bits), verifier.hash);
}
/* a verifier no password matches, run when the username does not exist so the refusal costs the
   same either way; the salt and hash are fixed bytes, not secrets */
const DUMMY_VERIFIER = { salt: "c2FsdC1jb21tYW5kLW51bGw=", hash: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=", rounds: 10000 };

/* ONE ANSWER FOR EVERY REFUSAL. An unknown username, a wrong password and a malformed
   username all say the same thing, with the same status, after the same counter tick, so
   nothing about which usernames exist can be read off the responses. S13 13.3: every refusal a customer can meet
   carries its code (stmt/words.js), the words the page shows in the reader's language; the English stays beside it. */
const REFUSED = refusal("refused").error;
const refused = () => json(Object.assign({ ok: false }, refusal("refused")), 401);
const tooManyNow = () => json(Object.assign({ ok: false }, refusal("tooMany")), 429);
/* a refusal from the order book's rules (stmt/orders.js), with its code and slots where it has them */
const refuse = (r, extra) => json(Object.assign({ ok: false, error: r.error }, r.code ? { code: r.code } : {}, r.vars ? { vars: r.vars } : {}, extra || {}), r.status || 400);
/* THE CLAIM FOLLOWS THE SHEET. The account a rail choice or a claim names is refused while Salt QR has it suspended,
   by the flags the pay sheet draws by (payDownKept: the fresh word, else the baked flags OR the last fresh word); only a body naming
   an account pays the read. The same `flags` go on to the order book, so an account opened since the last paysync is taken (pickRail). A test account never reaches here: its fixture answers first, and its road never reads Salt QR. */
async function railDown(env, body) {
  const m = body && typeof body === "object" ? String(body.method || "") : "";
  if (!/^(transfer|qr|jompay|tngbiz)$/.test(m)) return { no: null, flags: null };
  const flags = (await payDownKept(env)).effective;
  return { no: railDownKey(body, flags) ? Object.assign(refusal("railDown"), { status: 409 }) : null, flags };
}
const signinAgain = (code) => json(Object.assign({ ok: false }, refusal(code), { session: false }), 401);

/* EVERY OPEN IS AN OPEN. `seen:` was written on a password open alone, so a customer who
   signed in once from his link and then came back on a remembered phone read "Not opened" on his list,
   or one open, for ever. All three roads write it now, with the road the last one took. His own opens
   under the master are not the customer's and are never counted. BEST EFFORT: the count gates nothing,
   and KV refuses a second write to one key inside a second, so a put that throws must never fail an
   open; on the link road the token is already burnt by then. */
/* S9 9.3: AND HOW THEY GOT IN, the last ten ways in (a link, a code, a password), each with its moment and the kind of
   device it was used on, called from the browser's description at that moment (deviceOf) and never an address. A
   remembered phone coming back is not a way in: it is on the account's list of phones and computers, with its last use. */
const LOG_MAX = 10;
async function markSeen(env, u, rec, how, request, was = seenOf(env, u)) {
  try {
    const got = await was;
    if (!got) return;   /* the count did not read, so it is not written over */
    const seen = got.v;
    const now = new Date().toISOString();
    const log = Array.isArray(seen && seen.log) ? seen.log : [];
    const d = deviceOf(request && request.headers.get("user-agent"));
    await env.STMT.put(SKEY(u), JSON.stringify({
      first: (seen && seen.first) || now, last: now,
      opens: ((seen && seen.opens) || 0) + 1,
      how, issued: (rec && rec.issued) || null,
      log: how === "remembered" ? log : [{ how, at: now, where: d.label, kind: d.kind }].concat(log).slice(0, LOG_MAX)
    }));
  } catch (e) { /* the next open counts */ }
}

/* S3 3.2: EVERY SESSION AN OPEN MINTS LEAVES ITS POINTER under the account (stmt/signin.js), so signing an account
   out everywhere reaches a session minted a minute ago as well as a remembered phone. Best effort, as markSeen is:
   a pointer that cannot be written never fails an open, and the session lapses on its own in fifteen minutes. */
/* S9 9.4: and the pointer names the device in the site's own words (deviceOf), for the account's phones and computers */
async function openSession(env, u, how, request, session = newSessionToken()) {
  const now = new Date().toISOString(), d = deviceOf(request && request.headers.get("user-agent"));
  const point = async () => { try { await pointAt(env, u, await sessKey(session), { how, at: now, last: now, label: d.label, kind: d.kind }, SESSION_TTL); } catch (e) { /* it lapses on its own */ } };
  await Promise.all([mintSession(env, u, how, session), point()]);
  return session;
}
/* A READ THAT MAY FAIL, begun before it is needed: { v } once it answers, or null when it did not */
const soft = async (read) => { try { return { v: await read() }; } catch (e) { return null; } };
/* THE OPEN ITSELF, for every way in. A SIGN-IN WAITED FOR ITS STORE seven to fifteen times, one call after another and a write about a third of a second:
   3 s for a remembered phone, 3.9 s for a passkey (a week of opens, read 27 Dec 2026). None of them reads what another writes, so they go at once,
   beside the question to the Desk, and ALL OF THEM ARE DONE BEFORE THE ANSWER, as they always were: the page's next request finds its session, and
   Sign out everywhere finds the phone. The session's token is minted first, so what is written beside it can name it. `beside(session)` is what one
   way in writes of its own, each its own best effort. SIX AT A TIME is all Cloudflare lets wait, and a seventh stands in line, so what an open
   only reads is read with the account, before (`ahead`), and no way in writes more than six. */
async function letIn(env, u, acct, how, request, ahead = aheadOf(env, u), beside) {
  const session = newSessionToken();
  const [live] = await Promise.all([customerLive(env, u, acct, request, false, ahead.off), openSession(env, u, how, request, session),
    ...(beside ? beside(session) : []), markSeen(env, u, acct, how, request, ahead.seen)]);
  return { session, live };
}
/* what an open reads before it writes, begun as soon as the username is known: the count, the books he has turned off, and for a phone its own pointer */
const seenOf = (env, u) => soft(() => env.STMT.get(SKEY(u), "json"));
const aheadOf = (env, u, key) => ({ seen: seenOf(env, u), off: booksOff(env), phone: key ? soft(async () => env.STMT.get(devPrefix(u) + (await idOf(key)), "json")) : null });
/* WHAT A WAY IN SPENDS (a link, a code, a challenge) IS GONE BEFORE ANY ANSWER, a refusal and a fault included: stmt/signins.js has said whose it is before
   anything is written for the open, and KV's own copies go beside the open's writes. `go` puts each under way in the list, and the answer waits here for them all */
async function spending(go) {
  const later = [];
  try { return await go(later); } finally { await settled(later); }
}
/* the sessions a phone opened before this one, four at most, off its own pointer as it stood */
const wasOpen = (old) => [old && old.sess].concat((old && old.was) || []).filter((x) => typeof x === "string").slice(0, 4);

const ADMIN_LABEL = { 1: "Salt Admin", 2: "Staff" };   /* a stopped account (tier 3) has no door, so its page is told of none */
const adminFields = (rec) => { const t = adminTier(rec); return ADMIN_LABEL[t] ? { admin: t, adminLabel: ADMIN_LABEL[t] } : { admin: 0 }; };

/* THE KEY TO /all, minted on a tier 1 account's password session. The key is the cookie and is filed nowhere;
   adm:<sha256 of it> names the account and holds the door whether or not the fifteen-minute session is still there. Its pointer under the
   account lets Counter Log out, Leave and Sign out everywhere end it at once (endAdminKeys). Both apps lock each open:
   a passkey's session mints it too, and the key needs TWO records: adm:<hash>, filed once for twelve hours (ADMIN_TTL) and never written
   again, and its liveness admk:<hash>, filed for FIVE MINUTES (ADMIN_IDLE) and renewed by his page at /all/keep while it is in view, never
   past twelve hours from the sign-in, which the door checks as well as the store's own expiry. Leave, Log out and Sign out everywhere
   delete adm:, so a keep that read it a moment before (the store's reads may lag a minute) renews only a liveness that opens nothing. */
const admKey = async (key) => "adm:" + (await idOf(key));
const admLive = (k) => "admk:" + String(k).slice(4);
async function adminDoor(request, env) {
  const key = cookieOf(request, ADMIN_COOKIE);
  if (!ADMIN_KEY_RE.test(key)) return null;
  const k = await admKey(key), rec = await env.STMT.get(k, "json");
  if (rec && !withinDay(rec, Date.now())) return null;
  if (rec && !(await env.STMT.get(admLive(k)))) return null;   /* five minutes with no keep: the face again */
  if (rec) rec.k = k;   /* for /all/keep, which renews the liveness under it */
  if (!rec || rec.tier !== 1 || typeof rec.u !== "string") return null;
  /* the account must still be the owner's: a code taken off statements/_admins.json loses the door at the next publish */
  return adminTier(await accountRecord(env, rec.u)) === 1 ? rec : null;
}
/* THE CODE THAT ACTS, read for a Salt Admin call that writes (a read files nothing), so the Desk
   files it where it filed "Counter Admin" (stmt/admins.js actingCode): the published roster and the tier the account's record carries. */
async function makerCode(env, door) {
  try { return await actingCode(await env.STMT.get("roster", "json"), door, async (u) => adminTier(await accountRecord(env, u))); }
  catch (e) { return null; }
}
/* every admin key of an account ended, found through its pointers; the Counter's Log out calls it */
async function endAdminKeys(env, u) {
  let n = 0;
  for (const p of await pointersOf(env, u)) if (/^adm:/.test(p.key)) { await env.STMT.delete(p.key); await env.STMT.delete(admLive(p.key)); await env.STMT.delete(p.name); n++; }
  return n;
}
async function handleAdminEnter(request, env) {
  if (!env.STMT) return json({ ok: false, error: "no KV binding" }, 500);
  if (!/^application\/json\b/i.test(String(request.headers.get("content-type") || ""))) return refused();
  const u = await sessionUser(request, env);
  if (!u) return json(Object.assign({ ok: false }, refusal("signinAdmin")), 401);
  const session = await sessKey(sessionToken(request));
  const sessionRecord = await env.STMT.get(session, "json");
  /* the password, or a passkey (whose open the Worker checked for the face, the finger or the passcode); never a remembered phone, a link or a hand-over */
  if (!sessionRecord || sessionRecord.u !== u || (sessionRecord.how !== "password" && sessionRecord.how !== "passkey"))
    return json(Object.assign({ ok: false }, refusal("signinAdmin")), 401);
  const tier = adminTier(await accountRecord(env, u));
  if (tier !== 1 && tier !== 2) return json(Object.assign({ ok: false }, refusal("adminNot")), 403);   /* 3: staff no longer, no door at all */
  const key = b64u(crypto.getRandomValues(new Uint8Array(24))), k = await admKey(key), at = new Date().toISOString();
  const d = deviceOf(request.headers.get("user-agent"));
  await pointAt(env, u, k, { how: "admin", at, label: d.label, kind: d.kind }, ADMIN_TTL);
  await env.STMT.put(k, JSON.stringify({ u, tier, at, session }), { expirationTtl: ADMIN_TTL });
  await env.STMT.put(admLive(k), "1", { expirationTtl: ADMIN_IDLE });
  /* the owner to Salt Admin and staff to their own page, each with a cookie of its own path; the record says which tier it opens */
  const owns = tier === 1;
  return new Response(JSON.stringify({ ok: true, go: owns ? "/all" : "/staff" }), {
    headers: Object.assign({ "content-type": "application/json; charset=utf-8", "set-cookie": owns ? enterCookie(key) : staffCookie(key) }, HEADERS) });
}
/* how a key is filed and let go, for the staff page (stmt/staff.js), which holds no way of its own to make one */
const STAFF_KEYS = {
  file: admKey, live: admLive, nonce: () => b64e(crypto.getRandomValues(new Uint8Array(16))).replace(/[^A-Za-z0-9]/g, ""),
  drop: async (env, k, u) => { await env.STMT.delete(k); await env.STMT.delete(admLive(k)); await unpoint(env, u, k); }
};

async function handleOpen(request, env) {
  if (!env.STMT) return json({ ok: false, error: "no KV binding" }, 500);

  /* JSON ONLY, AND THE CONTENT TYPE IS THE GATE. request.json() ignores the
     header, so a POST sent as text/plain was a CORS-safelisted SIMPLE request: any page a customer
     happened to visit could spend his attempts from his own browser, with no preflight and without
     the attacker ever reading the reply. Demanding application/json forces a preflight, which this
     Worker answers for nobody. */
  const ctype = String(request.headers.get("content-type") || "");
  if (!/^application\/json\b/i.test(ctype)) return refused();

  let body = {};
  try { body = await request.json(); } catch (e) { body = {}; }
  const u = normUser(body.u);
  const pass = normPass(body.password);
  const master = typeof body.master === "string" ? body.master.trim() : "";

  /* THE COUNTER IS KEYED ON THE CALLER AS WELL AS THE ACCOUNT, and that is the whole point.
     Keyed on the username alone, ten unauthenticated POSTs would lock ANY customer out for fifteen
     minutes, and the owner's override with him: about forty requests an hour would hold one
     account shut for ever, and the usernames off one review sheet would take the site down for
     the price of a shell loop. An attacker can now only ever spend his
     OWN allowance: fail:<address>:<username> brakes grinding one account from one place,
     ipfail:<address> brakes sweeping many accounts from one place, and neither key is one a
     stranger can reach on the customer's behalf.
     WHAT THIS DOES NOT DO, stated rather than implied: someone with many addresses can still make
     attempts, and nothing here stops that. What makes it pointless is the password itself, sixteen
     random symbols, about 78 bits. The lockout is a brake on a person with the address, never the
     thing the secrecy rests on. */
  const who = String(request.headers.get("CF-Connecting-IP") || "local");
  const uKey = FKEY(who + ":" + u), ipKey = IPKEY(who), mKey = MKEY(who);
  /* THE OVERRIDE'S BRAKE WEIGHS OVERRIDE ATTEMPTS ONLY. The page sends every typed
     value as both password and master, so ten wrong customer passwords from one address locked the
     owner's override from that address for fifteen minutes: on his own phone, helping that
     customer, exactly when it is for. A value shaped like a statement password was never a
     master attempt. */
  /* THE SHAPE IS READ AS normPass READS IT. The page sends what was typed in the four
     boxes joined with hyphens, so the raw test never matched and every mistyped customer password
     still counted here; the test password's sixteen zeros are a password's shape too. */
  const masterKey = String(env.STMT_MASTER || ""), shaped = master.toLowerCase().replace(/[^a-z0-9]/g, ""), isMaster = !!(master && masterKey) && ctEq(master, masterKey);
  const asMaster = isMaster || (!!(master && masterKey) && !PASS_RE.test(shaped) && !/^0{16}$/.test(shaped));

  /* THE TRY IS HELD AGAINST ITS COUNTS BEFORE THE PASSWORD IS LOOKED AT (stmt/signins.js, 27 Dec 2026), so a hundred sent at once are weighed one at a
     time and the tenth wrong one is the last. The counts were in KV, read by each request as they stood, and a race landed a few more. */
  return withTry(beginTry(env, netOf(who), [[ipKey, MAX_IP_FAILS], [uKey, MAX_FAILS]].concat(asMaster ? [[mKey, MAX_FAILS]] : [])),
    (begun, settle) => passwordOpen(request, env, { u, pass, isMaster, asMaster, uKey, ipKey, mKey }, begun, settle));
}
async function passwordOpen(request, env, { u, pass, isMaster, asMaster, uKey, ipKey, mKey }, begun, settle) {
  /* beside the read of the record, and the checks keep their order (address, empty username, override, account lockout). An empty username reads no record */
  const [trying, got] = await Promise.all([begun, u ? accountRecord(env, u) : null]);   /* the test account with its fixture */
  const [ipOk, uOk, mOk] = trying.ok;
  if (!ipOk) return tooManyNow();
  if (!u) { await settle({ miss: [ipKey] }); return refused(); }

  /* D15: A SPARE ACCOUNT IS NOBODY'S YET. The publish marks one the laptop minted ahead of need and the
     fold has not bound to a code, and the door treats it as no account at all, his override included:
     nobody has been handed its password, and an open would be counted as a customer's. */
  const rec = got && got.spare === true ? null : got;

  /* THE OVERRIDE IS WEIGHED BEFORE THE CUSTOMER'S LOCKOUT, on its own counter. It is the
     break-glass: the one moment it is needed is the moment a customer cannot get in, which under
     a shared counter was exactly when it had also stopped working. */
  const byMaster = !!(rec && rec.env && isMaster && mOk);

  if (!byMaster && !uOk) return tooManyNow();

  /* THE SAME WORK FOR A NAME THAT EXISTS AND ONE THAT DOES NOT. The verifier ran only
     when the record existed, so an unknown username answered in a fraction of a millisecond and a
     known one with a wrong password in two: the one answer for every refusal, timed. A fixed
     verifier is run against the typed password when there is no record, and its result discarded. */
  const known = !!(rec && rec.env);
  const passOk = (!byMaster && !!pass) ? await verifierOk(pass, known ? rec.verifier : DUMMY_VERIFIER) : false;
  const byPass = known && passOk;

  if (!byMaster && !byPass) {
    /* AND HIS CORRECT MASTER IS NEVER A MISS. On a username with no account behind it
       the override has nothing to open, so it refuses, but that is the account's fault and not a wrong
       passphrase: counted, ten taps on such a row locked his override on every account for fifteen
       minutes. */
    /* counted before the answer says it was wrong; a count that will not be kept answers nothing (SignInsOff) */
    const n = (await settle({ miss: asMaster && !isMaster ? [uKey, ipKey, mKey] : [uKey, ipKey] }))[uKey];
    /* THE ONE THAT LOCKS IT IS TOLD TO KV, on the key's metadata as well, for lockedOut's list alone (S9 fix): it decides nothing, and KV takes one write a second to a key */
    if (n >= MAX_FAILS) try { await env.STMT.put(uKey, String(n), { expirationTtl: FAIL_TTL, metadata: { n } }); } catch (e) { /* the list lags; the count does not */ }
    return refused();
  }

  /* UNDER HIS SWITCH NO CUSTOMER SIGNS IN. Said only to a right password (a wrong one is the door's one refusal, so the answer never
     tells an admin account from any other); his own override opens no session and stays; an admin account signs in as normal. */
  const heldAt = byMaster ? 0 : maintHeld(request, rec);
  if (heldAt) return maintNo(heldAt);

  /* the wrong tries are forgotten beside what the open writes, waited for as the request leaves (withTry), and the open stands whether or not they are: one kept lapses in fifteen minutes */
  settle({ forget: byMaster ? [uKey, mKey] : [uKey] }).catch(() => {});
  /* his override has just unlocked it, so Salt Admin's list no longer names it */
  if (byMaster && !uOk) try { await env.STMT.delete(uKey); } catch (e) { /* the list lags, and lapses with the lock */ }

  /* ONLY THE WRAP THAT MATCHED TRAVELS BACK, and returning BOTH wraps
     to everyone is the worst leak here. wrapMaster is the customer's content key sealed
     under STMT_MASTER, so every customer signing in with his own password would be handed
     a self-verifying offline crack target against the one passphrase that opens EVERY
     account: PBKDF2 then AES-GCM over 32 bytes, where the tag says immediately when a guess is
     right, with no rate limit, no lockout and no trace; a five-word master falls
     from a returned wrap in a single pass. Recovering it would defeat the site outright, because
     the master branch above needs only a username, and usernames are printed in the clear on every
     paper statement.
     Nothing else in the record is a secret to the holder of a correct password: the envelope and
     the live document are his own account, and both are ciphertext he now has the key for. */
  /* a token the order routes take in place of the password, minted here
     because this is the one place the password has just been proved. Fifteen minutes in the store;
     the page forgets it the moment it locks. The override gets none: the owner does not order.
     The open is recorded beside it (markSeen), so he can tell whether a statement was ever opened, which is the question he
     actually asks after sending thirty-seven of them. It gates nothing, and his own open is not one. */
  const { session, live } = byMaster ? { session: null, live: await customerLive(env, u, rec, request) } : await letIn(env, u, rec, "password", request);
  return new Response(JSON.stringify({
    ok: true, byMaster, issued: rec.issued || null,
    wrap: byMaster ? null : (rec.wrap || null),
    wrapMaster: byMaster ? (rec.wrapMaster || null) : null,
    /* whether this account may order on behalf of a friend. It decides one tick on the
       order form and nothing else; where a row books is the desk's decision, never this. */
    assoc: !!rec.assoc,
    /* the tier of an admin account, 1 or 2, else 0; the page offers Salt Admin on it */
    ...(byMaster ? { admin: 0 } : adminFields(rec)),
    /* an associate's own report card, sealed under the same content key as the statement */
    card: rec.card || null,
    env: rec.env, ...live, prices: rec.prices || null, session
  }), {
    status: 200,
    headers: Object.assign({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store, private" }, HEADERS)
  });
}

/* ---- THE ORDER ROUTES ---------------------------------------------------
 * Customer side, on a session: his own orders, a placement, a rail once the order is ready, a
 * withdrawal before it is, and a push subscription. Nothing a session cannot reach answers with
 * anything but the one refusal, so a token that has expired reads exactly as no token at all.
 * JSON only, as /open: the content type is the gate, so a cross-site form cannot place an order
 * with a browser that happens to hold nothing anyway. */
async function readJson(request) {
  if (!/^application\/json\b/i.test(String(request.headers.get("content-type") || ""))) return null;
  try { return await request.json(); } catch (e) { return null; }
}
const OID_RE = /^[0-9]{14}-[a-z0-9]{1,8}$/;

/* the place search's brake: a count a minute an account in KV, kept two minutes; a store that throws lets the search through */
const PLACE_PER_MINUTE = 30;
async function placeBrake(env, u) {
  const k = "psearch:" + u + ":" + Math.floor(Date.now() / 60000);
  try {
    const n = +(await env.STMT.get(k)) || 0;
    if (n >= PLACE_PER_MINUTE) return false;
    await env.STMT.put(k, String(n + 1), { expirationTtl: 120 });
  } catch (e) { /* the brake is best effort */ }
  return true;
}
async function handleCustomer(request, env, p, m, ctx) {
  if (!env.STMT) return json({ ok: false, error: "no KV binding" }, 500);
  const u = await sessionUser(request, env);
  /* S1 1.42: Log out is answered with or without a live session. Behind the check, a phone logging out after
     its fifteen minutes got a 401 and left its remembered wrap on the site for the rest of thirty days. */
  if (p === "/logout") return logOut(request, env, m, u);
  if (!u) return signinAgain("signinOrders");
  /* UNDER HIS SWITCH A CUSTOMER SIGNED IN IS LEFT IN, to read and change nothing: every write on a session road is refused (Log out,
     above, is the one exception), the account read and its poll carry `maint: true` for the page, and an admin account is held by none of it */
  const onSwitch = !!MAINT_SW.get(request), gate = onSwitch ? await accountRecord(env, u) : null;
  if (onSwitch && m !== "GET" && m !== "HEAD" && maintHeld(request, gate)) return maintNo(MAINT_SW.get(request));
  const maintField = onSwitch && maintHeld(request, gate) ? { maint: true } : {};
  /* AN ADMIN ACCOUNT IS NO PARTY OF THE BOOK, so it places, changes, claims, joins and quotes nothing */
  if (m === "POST" && (p === "/orders" || p.startsWith("/orders/") || p === "/account/claim" || p === "/claims" || p.startsWith("/pools/") || p === "/quote")
    && adminTier(await accountRecord(env, u))) return json(Object.assign({ ok: false }, refusal("adminTrade")), 403);
  /* S3 3.5: THE PAGE RE-READS ON EVERY RETURN, on its session: the sealed documents as an open hands them over,
     and never a wrap, because the page still holds the key it opened them with */
  if (p === "/account") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    const acct = await accountRecord(env, u);
    if (!acct) return signinAgain("signinOrders");
    const live = await customerLive(env, u, acct, request);
    return json({ ok: true, u, issued: acct.issued || null, assoc: !!acct.assoc, ...adminFields(acct),
      card: acct.card || null, env: acct.env, ...live, prices: acct.prices || null, ...maintField });
  }
  /* the theme they chose, read as they come in and written as they choose; it holds a colour's name, light or dark, and the moment, and nothing of the account */
  if (p === "/account/look") {
    const r = await LOOK_ENGINE.road(env.STMT, LOOKKEY(u), m, () => readJson(request), u, new Date().toISOString());
    return json(r.body, r.status);
  }
  /* what was opened and tapped, counted (engine/tally.mjs): the session is the lock on the road and goes no further, so no count says whose it was */
  if (p === "/tally") {
    const r = await TALLY_ENGINE.road(env.TALLY, "counter", m, () => readJson(request), Date.now());
    return json(r.body, r.status);
  }
  /* R1: WHAT TELLS THAT THE ACCOUNT MOVED, and nothing else. An open page reads this on its poll and
     re-reads /account only when it differs from the stamp it opened with, so a republished statement or price list reaches a page that
     stays open. The same session check and the same live verdict as /account, but no ciphertext, no figure and no name: the moments the
     publish stamped in the clear, the build id and the verdict itself ("updating" and "could not be verified" move once a publish lands). */
  if (p === "/account/stamp") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    const acct = await accountRecord(env, u);
    if (!acct) return signinAgain("signinOrders");
    const live = await customerLive(env, u, acct, request, true);
    return json({ ok: true, issued: acct.issued || null, liveStatus: live.liveStatus, ...(live.seen ? { seen: live.seen } : {}),
      live: live.live ? { at: live.live.at || null, buildId: live.live.buildId || null } : null,
      prices: acct.prices ? { at: acct.prices.at || null, digest: acct.prices.digest || null } : null,
      card: acct.card ? { at: acct.card.at || null } : null, off: live.off, ...maintField });
  }
  /* S6 6.6: their word that they sent a figure against the account, for money owed on rows he entered on the desk.
     /claims is the same road under the name the page first asked for. */
  if (p === "/account/claim" || p === "/claims") {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    /* F13: a slip rides on the claim, sealed on their phone; filed only once the claim is recorded and names it */
    const big = slipTooBig(request);
    if (big) return refuse(big);
    const f = await takeSlip(await readJson(request));
    if (f.error) return refuse(f);
    /* a test account's waits in its fixture, as a customer's waits on him, and its slip is not filed */
    const ex = isTest(u) ? await exampleClaim(env, u, f.body) : null;
    if (ex) return ex.error ? refuse(ex) : json({ ok: true, claim: claimView(ex.claim) });
    const { no, flags } = await railDown(env, f.body);
    if (no) return refuse(no);
    const r = await claimAccount(env, u, f.body, flags);
    if (r.error) return refuse(r);
    await keepSlip(env, u, f.slip, r.claim && r.claim.slip);
    return json({ ok: true, claim: claimView(r.claim) });
  }
  /* Step 7: THE ACCOUNT'S THREAD, on their session: read (every 2 seconds while it is on their screen), and a line of
     theirs under its device-minted id. A test account's lives in its fixture and counts nowhere. */
  if (p === "/thread") {
    if (m === "GET") return json({ ok: true, thread: threadView(isTest(u) ? await exampleThread(env, u) : await threadOf(env, u)) });
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    /* chat step 3: a line may carry a photo in place of its words (stmt/photo.js), swapped for its id before the book is asked, filed once
       the thread names it; their photo line deleted inside its minutes takes its picture with it. A test account's is never filed. */
    const big = photoTooBig(request);
    if (big) return refuse(big);
    const ph = await takePhoto(await readJson(request));
    if (ph.error) return refuse(ph);
    const b = ph.body;
    const r = isTest(u) ? await exampleSay(env, u, b) : await sayThread(env, u, b);
    if (r.error) return refuse(r);
    /* chat step 5: or each photo of an album, once the thread names them all; an album line deleted takes each the thread no longer names */
    if (!isTest(u) && (ph.photo || ph.photos)) await keepPhotos(env, u, ph, r.thread);
    if (!isTest(u) && (r.unpic || r.unpics)) await dropPhotos(env, u, r);
    return json({ ok: true, thread: threadView(r.thread) });
  }
  /* chat step 4: THIS PHONE'S OWN KEY for the photos he sends them, its public half filed under its kid (stmt/photo.js fileKey), and
     a photo of his read back on their own session, sealed: their page opens it with the private half it alone holds. A practice account's key is
     checked and filed nowhere, and it is sent no photo. */
  if (p === "/photo/key") {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    const b = await readJson(request);
    const k = b && b.key, r = isTest(u) ? (await keyBad(k)) || { kid: await kidOf(k.x, k.y) } : await fileKey(env, u, k);
    return r.error ? refuse(r) : json({ ok: true, kid: r.kid });
  }
  const pg = /^\/pics\/([^/]+)$/.exec(p);
  if (pg) {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    const photo = !isTest(u) && PIC_ID_RE.test(pg[1]) ? await readPhotoOut(env, u, pg[1]) : null;
    return photo ? json({ ok: true, photo }) : refuse(Object.assign(refusal("photoGone"), { status: 404 }));
  }
  /* A GROUP ORDER (the pool): the open ones and any they joined lately, read on the page's poll; and their join, through the
     order's own road (one collected order at their own list price, its digest checked as at Place). A test account's are its fixture's. */
  /* BAND VERSION 2: the quote the check shows, recorded by username and day; a practice account is answered and filed nowhere */
  if (p === "/quote") {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    const b = await readJson(request);
    const r = isTest(u) ? (() => { const c = checkQuote(b); return c.error ? { error: c.error, status: 400 } : { ok: true }; })() : await fileQuote(env, u, b);
    return r.error ? json({ ok: false, error: r.error }, r.status || 400) : json({ ok: true });
  }
  if (p === "/slots") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    return json({ ok: true, full: isTest(u) ? [] : await fullHours(env) });
  }
  if (p === "/pools") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    return json({ ok: true, pools: (isTest(u) ? await examplePools(env, u) : await poolsOf(env, u)).map(poolView) });
  }
  const pj = /^\/pools\/(p[0-9]{14}-[a-z0-9]{1,8})\/join$/.exec(p);
  if (pj) {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    const b = await readJson(request);
    const r = isTest(u) ? await exampleJoin(env, u, pj[1], b) : await poolJoin(env, u, pj[1], b);
    /* a moved list answers 409 with the list as it stands, sealed, as Place does */
    if (r.error) return refuse(r, "prices" in r ? { prices: r.prices } : {});
    return json({ ok: true, order: customerView(r.order) });
  }
  /* F13: the public half of his slip key, which their page seals a slip to; none filed, no slip is offered */
  if (p === "/slip/key") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    return json({ ok: true, key: await slipPub(env) });
  }
  /* the words a customer types for their exact spot go
     to Photon exactly as his own points' words do (stmt/place.js placeSearch: Malaysia and Singapore, five places; only the words travel,
     never the account, and nothing is kept or logged: unlike his search, a customer's is never held and never sent to
     Geoapify). On their session alone, thirty a minute an account (placeBrake). */
  if (p === "/place/search") {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    const b = await readJson(request);
    if (!await placeBrake(env, u)) return json({ ok: false, error: "too many searches just now; wait a minute" }, 429);
    const out = await placeSearch(b && b.q, fetch);
    return json(out.ok ? { ok: true, places: out.places } : { ok: false, error: out.error }, out.ok ? 200 : (out.status || 502));
  }
  /* WHAT THE PAY SHEET SHOWS (a customer never goes to Salt QR). The Worker reads Salt QR's /data.js out of their
     sight through the QRCMD binding (stmt/paycodes.js: six fields an account, a payload whose checksum fails refused, the last good read
     filed in KV `paycodes` and answered under three days old) and answers, per account not suspended and only what its rails need:
     rows (the code's modules), number (transfer), biller and ref1 (JomPAY). On their session alone, no-store; {} while nothing can be read.
     A test account is answered its fixture's INVENTED details and `down`, and the real file is never read for it. Not an /all route:
     the owner's read-only view never asks.
     WITH THEM, `down`: which accounts Salt QR has under maintenance now, read FRESH off its /state.json (stmt/paystate.js,
     never cached), so the sheet drops one he suspends without a deploy; absent when that read fails, the baked flags standing. */
  if (p === "/pay/accounts") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    if (isTest(u)) {
      const ex = await examplePay(env, u);
      const down = ex.down ? Object.assign({}, ...PAY_ACCOUNTS.map((a) => ({ [a.key]: a.maintenance === true })), ex.down) : null;
      return json(down ? { ok: true, accounts: shapeAccounts(ex.accounts, liveAccounts(down)), down } : { ok: true, accounts: {} });
    }
    /* a suspension stays while the state is unreadable: the last fresh word is kept beside the copy (payDownKept), and a stored word only adds one */
    const [kept, codes] = await Promise.all([payDownKept(env), payCodes(env)]), down = kept.fresh;
    const accounts = codes ? shapeAccounts(codes, liveAccounts(kept.effective)) : {};
    return json(down ? { ok: true, accounts, down } : { ok: true, accounts });
  }
  /* S9 9.4, FOR THE CUSTOMER'S OWN THIS DEVICE CARD (9.9): their phones and computers, on their session, and signing the
     others out. The list carries no id and no address: the kind of device, when it came and was last used, whether it
     is kept signed in, and which is this one, told by this session and this phone's own remembered token. Signing the
     others out spares this one and the alerts on this phone's own subscription, and touches nothing of the account's. */
  if (p === "/devices" || p === "/devices/signout") {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    const b = (await readJson(request)) || {};
    const here = [await sessKey(sessionToken(request))];
    if (typeof b.token === "string" && REM_RE.test(b.token)) here.push(await remKey(b.token));
    /* Step 6: and the passkey this phone opens with, so signing the others out spares it */
    if (typeof b.passkey === "string" && PK_ID_RE.test(b.passkey)) here.push(await pkKey(b.passkey));
    const isHere = (d) => here.includes(d.key) || opened(d).some((s) => here.includes(s));
    const devs = devicesIn(await pointersOf(env, u));
    if (p === "/devices") return json({ ok: true, devices: devs.map((d) => Object.assign(deviceOut(d), { here: isHere(d) })) });
    let devices = 0, phones = 0;
    for (const d of devs) if (!isHere(d)) { phones += await endDevice(env, u, d); devices++; }
    const ep = typeof b.endpoint === "string" && /^https:\/\//.test(b.endpoint) ? await endpointId(b.endpoint) : null;
    await liveDrop(env, u);   /* Speed Wave 2 L2: the sockets close and a device that is still signed in re-proves itself in seconds */
    return json({ ok: true, devices, phones: phones + await dropPhones(env, u, ep) });
  }
  if (p === "/orders") {
    /* S6 6.6: and their claims against the account beside the orders */
    /* Step 7: and their thread with us, so Home's card moves on the page's own poll */
    /* the three read from the book in one round trip (accountBook), the answer unchanged */
    if (m === "GET") {
      /* the test surface reads the fixture alone, so a stray order a test account placed on the real road before is never drawn there */
      const mine = TEST_REQ.has(request) ? { orders: [], claims: [], thread: null } : await accountBook(env, u);
      return json(Object.assign({ ok: true }, await withExamples(env, u, mine.orders.map(customerView), mine.claims.map(claimView)),
        { thread: threadView(isTest(u) ? await exampleThread(env, u) : mine.thread) }));
    }
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    /* the exact spot, sealed on their phone, is taken off the body for its id before anything is asked of the
       book, so no event holds the ciphertext; a test account's is dropped, never filed */
    const tp = await takePin(await readJson(request));
    if (tp.error) return refuse(tp);
    const pb = tp.body;
    if (isTest(u) && pb) delete pb.pin;
    /* THE TEST SURFACE (Ask 4): EVERY PLACE BY A TEST ACCOUNT, an ask or not, is written into its fixture
       alone, so no order of theirs reaches the book, its marks or the Desk; with no fixture sealed yet it waits for the publish */
    const r = isTest(u) ? await examplePlace(env, u, pb) : await placeOrder(env, u, pb);
    /* S4 4.2: a moved list answers 409 with the list as it stands, sealed; the page opens it with the key it holds */
    if (r.error) return refuse(r, "prices" in r ? { prices: r.prices } : {});
    /* filed only once the order is recorded and names it: a refused Place, or a retry answered with an order naming another,
       files nothing */
    if (tp.pin && !isTest(u)) await keepPin(env, u, tp.pin, r.order && r.order.pin);
    /* band version 2: the quote this order came from is marked placed (a practice account filed none) */
    if (!isTest(u) && !(pb && pb.ask === true)) await markPlaced(env, u, { product: r.order && r.order.product, qty: r.order && r.order.qty, sheet: pb && pb.sheet });
    return json({ ok: true, order: customerView(r.order) });
  }
  if (p === "/push/subscribe") {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    const b = await readJson(request);
    const ep = b && b.endpoint;
    if (typeof ep !== "string" || !/^https:\/\//.test(ep)) return json({ ok: false, error: "a subscription needs an https endpoint" }, 400);
    const id = await endpointId(ep), keys = pushKeys(b.keys);   /* S12 12.1: kept, so a wake can carry its kind */
    /* S9 fix: and the device it came from, the session and the remembered phone holding it, so signing that one device
       out stops its alerts too (endDevice); a phone signed out stops waking */
    const sess = await sessKey(sessionToken(request));
    const ph = (await pointersOf(env, u)).find((x) => opened(x).includes(sess));
    await env.STMT.put("push:" + u + ":" + id, JSON.stringify(Object.assign({ endpoint: ep, at: new Date().toISOString(), sess },
      ph ? { dev: ph.key } : {}, keys ? { keys } : {})));
    return json({ ok: true, id, keys: !!keys });
  }
  /* S9 9.9: notifications off on this phone, from its This device card: its own push record and no other */
  if (p === "/push/unsubscribe") {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    const b = await readJson(request);
    const ep = b && b.endpoint;
    if (typeof ep !== "string" || !/^https:\/\//.test(ep)) return json({ ok: false, error: "send the subscription's endpoint" }, 400);
    await env.STMT.delete("push:" + u + ":" + await endpointId(ep));
    return json({ ok: true });
  }
  /* Send a test, from its This device card: one banner to this phone's own record on this account and no other */
  if (p === "/push/test") {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    const b = await readJson(request);
    const ep = b && b.endpoint;
    if (typeof ep !== "string" || !/^https:\/\//.test(ep)) return json({ ok: false, error: "send the subscription's endpoint" }, 400);
    return json(await wakeTest(env, "push:" + u + ":" + await endpointId(ep)));
  }
  /* remember this device, and log out of it */
  if (p === "/remember") {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    const b = await readJson(request);
    const wrap = b && b.wrap;
    if (!wrap || typeof wrap !== "object" || !wrap.salt || !wrap.iv || !wrap.ct) return json({ ok: false, error: "send the wrap" }, 400);
    const tok = b64e(crypto.getRandomValues(new Uint8Array(24))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const key = await remKey(tok), now = new Date().toISOString();
    /* S3 3.2: the pointer first, so a phone is never remembered where it cannot be found again. S9 9.4: naming the device
       and the session it was kept on, so the phone is listed once */
    const d = deviceOf(request.headers.get("user-agent")), stok = sessionToken(request);
    await pointAt(env, u, key, Object.assign({ how: "remember", at: now, last: now, label: d.label, kind: d.kind },
      stok ? { sess: await sessKey(stok) } : {}), REM_TTL);
    await env.STMT.put(key, JSON.stringify({ u, wrap, at: now }), { expirationTtl: REM_TTL });
    return json({ ok: true, token: tok, days: REM_TTL / 86400 });
  }
  /* STEP 6: a customer's passkey, saved, linked to this device and removed, on their session */
  if (p.startsWith("/passkey/")) return handlePasskey(request, env, p, m, u);
  const amendment = /^\/orders\/([^/]+)\/amend$/.exec(p);
  if (amendment) {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    const body = await readJson(request);
    const result = isExample(u, amendment[1])
      ? await exampleReplace(env, u, amendment[1], body)
      : await customerAmend(env, u, amendment[1], body);
    return result.error ? refuse(result, "prices" in result ? { prices: result.prices } : {})
      : json({ ok: true, order: customerView(result.order) });
  }
  /* say, a line on the order; F10: rate, its stars; Negotiate: take or pass his offer; chat step 2b: seen, his lines shown to them;
     chat step 2c: edit and unsay, a line of theirs changed or taken away within its fifteen minutes, and react, theirs on a line */
  const mm = /^\/orders\/([^/]+)\/(method|cancel|pay|say|rate|take|pass|seen|edit|unsay|react)$/.exec(p);
  if (!mm || !OID_RE.test(mm[1])) return notFound();
  if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
  /* F13: a claim on an order carries its slip the same way; on any other move no claim names it, so none is filed */
  /* chat step 3: and a say carries a photo in place of its words (stmt/photo.js), swapped for its id before the book is asked */
  const big = mm[2] === "pay" ? slipTooBig(request) : mm[2] === "say" ? photoTooBig(request) : null;
  if (big) return refuse(big);
  const raw = await readJson(request);
  const f = await takeSlip(raw);
  if (f.error) return refuse(f);
  const ph = mm[2] === "say" ? await takePhoto(f.body) : { body: f.body };
  if (ph.error) return refuse(ph);
  f.body = ph.body;
  /* the test account's examples move by the same rules, in its fixture; a slip or a photo on one is not filed */
  if (isExample(u, mm[1])) { const x = await exampleMove(env, u, mm[1], mm[2], f.body); return x.error ? refuse(x) : json({ ok: true, order: customerView(x.order) }); }
  /* a rail chosen or a claim made names no account Salt QR has suspended now, read as the sheet reads it */
  const { no, flags } = (mm[2] === "method" || mm[2] === "pay") && !isTest(u) ? await railDown(env, f.body) : {};
  if (no) return refuse(no);
  const r = await customerMove(env, u, mm[1], mm[2], f.body, flags);
  if (r.error) return refuse(r);
  /* their Accept on his offer: the desk is told at once, its minute's pass the net; its answer is never theirs to read */
  if (mm[2] === "take" && !r.again && ctx && ctx.waitUntil) ctx.waitUntil(takeNudge(env, mm[1]).catch(() => null));
  /* the claim this move recorded is the newest waiting one; a repeat answered with an earlier claim names another slip */
  if (f.slip) await keepSlip(env, u, f.slip, ((r.order && r.order.payments) || []).some((p) => p && p.slip === f.slip.id) ? f.slip.id : null);
  /* chat step 3: the photo filed once a line of the order names it; their photo line deleted inside its minutes takes its picture with it */
  if (!isTest(u) && (ph.photo || ph.photos)) await keepPhotos(env, u, ph, r.order);   /* chat step 5: or each photo of an album */
  if (!isTest(u) && (r.unpic || r.unpics)) await dropPhotos(env, u, r);
  return json({ ok: true, order: customerView(r.order) });
}

/* LOGGING OUT IS A DEPARTURE. The session goes, the remembered wrap goes, and since S1 1.42 so does this
   phone's push record, because a phone handed on is a phone signed out. A token only forgets its own account,
   so one device cannot sign another out: with a live session it must be that session's account, and with none
   the token is its own proof, since whoever holds it could open that account anyway. */
async function logOut(request, env, m, su) {
  if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
  const b = await readJson(request);
  await dropSession(env, sessionToken(request));
  const tok = b && typeof b.token === "string" && REM_RE.test(b.token) ? b.token : null;
  const { key, rec, raw } = tok ? await readRem(env, tok) : {};
  if (rec && (!su || rec.u === su)) { await env.STMT.delete(key); if (raw) await env.STMT.delete(raw); await unpoint(env, rec.u, key); }
  const stok = sessionToken(request);
  if (su && stok) await unpoint(env, su, await sessKey(stok));
  const u = su || (rec && rec.u) || "";
  /* Log out closes Salt Admin on every browser of the account at once (stmt/admins.js) */
  if (u) await endAdminKeys(env, u);
  await liveDrop(env, u);   /* Speed Wave 2 L2: every socket of the account closes; a live device reconnects with the session it holds now */
  const ep = b && typeof b.endpoint === "string" && /^https:\/\//.test(b.endpoint) ? b.endpoint : null;
  if (u && ep) await env.STMT.delete("push:" + u + ":" + await endpointId(ep));
  /* S3 fix: and the hand-overs this page minted, ten at most */
  await Promise.all((b && Array.isArray(b.handover) ? b.handover.slice(0, 10) : []).map((k) => dropHandover(env, k)));
  return json({ ok: true });
}

/* ---- THE LIVE SOCKETS (Speed Wave 2 L2) ----------------------------------------------------------
   An open page holds one WebSocket to the order book, which tells it WHAT KIND of thing moved (stmt/orderbook.js); the page then reads what it
   always read, and its poll stays as the net. With no order book bound the two socket routes answer 404, and the poll stays. A WebSocket skips CORS, so the
   cross-site check is the Origin, which must be this site's own. THE CUSTOMER'S PROOF IS AT THE HANDSHAKE: the page offers the subprotocols
   ["stmt", <the session's word>], a proof and not the token, since Cloudflare's logs keep that header in clear (sessionOfSocket, stmt/orders.js); a page
   open since before offers the token itself and is read as it was. The object is given only the username. The
   owner's is past Access, as every /all road. Each answers with the object's own 101 (the subprotocol echoed). */
const plain = (text, status) => new Response(text, { status, headers: Object.assign({ "content-type": "text/plain; charset=utf-8" }, HEADERS) });
function liveGate(request, url) {
  if (String(request.headers.get("Upgrade") || "").toLowerCase() !== "websocket") return plain("Expected a WebSocket upgrade.", 426);
  if (request.headers.get("Origin") !== url.origin) return plain("Not from this site.", 403);
  return null;
}
async function handleLive(request, env, url) {
  if (request.method !== "GET" || !onBook(env)) return notFound();
  const no = liveGate(request, url);
  if (no) return no;
  if (!env.STMT) return json({ ok: false, error: "no KV binding" }, 500);
  const asked = String(request.headers.get("Sec-WebSocket-Protocol") || "").split(",").map((x) => x.trim());
  const u = asked[0] === "stmt" && asked.length === 2 ? await (asked[1].startsWith("s.") ? sessionOfSocket : sessionOfToken)(env, asked[1]) : "";
  if (!u) return plain("Sign in again.", 401);
  return liveConnect(env, request, "c", u);
}
async function handleLiveOwner(request, env, url) {
  if (request.method !== "GET" || !onBook(env)) return notFound();
  return liveGate(request, url) || liveConnect(env, request, "owner", "");
}

/* The remembered opening: the token names the record and carries the wrap back, and the device key
   that opens it never left the browser. It mints a session exactly as a password does, so nothing
   downstream knows the difference; the refusal is the door's one refusal, so a stale token on an
   old phone says what a wrong password says and no more. */
async function handleRemember(request, env) {
  if (!env.STMT) return json({ ok: false, error: "no KV binding" }, 500);
  const b = await readJson(request);
  const tok = b && typeof b.token === "string" && REM_RE.test(b.token) ? b.token : null;
  const { key, rec, raw } = tok ? await readRem(env, tok) : {};
  if (!rec || !rec.u) return refused();
  /* what the open reads next, read at once; the phone's own pointer and the count are written over below, so neither is if it did not read */
  const ahead = aheadOf(env, rec.u, key), acct = await accountRecord(env, rec.u);
  if (!acct) { await env.STMT.delete(key); if (raw) await env.STMT.delete(raw); await unpoint(env, rec.u, key); return refused(); }
  /* a remembered phone is not opened under his switch (its record is kept, so it opens again once the switch lifts); an admin account is */
  const heldAt = maintHeld(request, acct);
  if (heldAt) return maintNo(heldAt);
  /* S3 3.6, HIS DECISION D1: KEEP ME SIGNED IN RUNS THIRTY DAYS FROM THE LAST OPEN, not from the tick,
     so a customer who uses the page is never signed out by a calendar. Every open files the record again for thirty
     days, which is also the put that moves a record filed the old way under its hash (3.1). Best effort: a put that
     throws (KV takes one write to a key a second) never fails the open, and the record keeps the days it had.
     S3 3.2: the phone's own pointer says when it was last used, lives as long, and one filed before pointers is
     given its first. */
  const now = new Date().toISOString();
  /* S3 FIX: A RECORD FOUND UNDER ITS RAW TOKEN KEEPS THE END IT HAD, thirty days from its tick, and never
     slides. A copy of the store taken before 3.1 names that token, and sliding would renew it for as long as it was
     used; the phone signs in again at that end, and the record it then makes is filed under a hash and slides. */
  if (raw && !rec.end) rec.end = new Date(Date.parse(rec.at || now) + REM_TTL * 1000).toISOString();
  const left = rec.end ? Math.floor((Date.parse(rec.end) - Date.now()) / 1000) : REM_TTL;
  if (!(left > 0)) { await env.STMT.delete(key); if (raw) await env.STMT.delete(raw); await unpoint(env, rec.u, key); return refused(); }
  const ttl = Math.max(60, left), d = deviceOf(request.headers.get("user-agent"));
  const slide = async () => {
    try {
      await env.STMT.put(key, JSON.stringify(rec), { expirationTtl: ttl });
      if (raw) await env.STMT.delete(raw);   /* after the put, so the phone is never filed nowhere */
    } catch (e) { /* it opens either way, and slides on the next */ }
  };
  /* S9 9.4: the phone's pointer names the session it opens (`sess`): the account's list shows the phone once, and
     signing the phone out ends the session it opened; and the sessions it opened before (`was`, four at most), which may still be
     live in another tab on the same phone: they are this phone too, so they are not listed as other devices, and signing the phone out ends them */
  const point = async (session) => {
    try {
      const old = await ahead.phone;
      if (old) await pointAt(env, rec.u, key, { how: "remember", at: rec.at || now, last: now, label: d.label, kind: d.kind, sess: await sessKey(session), was: wasOpen(old.v) }, ttl);
    } catch (e) { /* the next open writes it */ }
  };
  const { session, live } = await letIn(env, rec.u, acct, "remembered", request, ahead, (s) => [slide(), point(s)]);
  return json({
    ok: true, u: rec.u, remembered: true, wrap: rec.wrap,
    issued: acct.issued || null, assoc: !!acct.assoc, ...adminFields(acct), card: acct.card || null,
    env: acct.env, ...live, prices: acct.prices || null, session
  });
}

/* ---- A CUSTOMER'S PASSKEY (the mechanism is stmt/passkey.js) ----------------
 * Saved on a session, it opens the account later with the face or finger its store asks for. This Worker checks the
 * passkey's signature and hands back its share of the key; the other half is the device's own bytes or the secret the
 * passkey returns, so nothing here can open an account. A passkey whose store gives no secret opens a device once the
 * account has been signed into there (the password once a new device, his decision); Log out keeps it;
 * Remove, Sign out everywhere and his own Sign out end it with its devices' wraps. It lasts a year from its last use. */
const pkTok = () => b64u(crypto.getRandomValues(new Uint8Array(24)));
const pkId = (x) => (typeof x === "string" && PK_ID_RE.test(x) ? x : null);
/* the assertion, checked against the passkey filed under its credential: null unless every check holds */
async function passkeyAssert(env, b, url) {
  const id = pkId(b.id);
  if (!id) return null;
  const key = await pkKey(id), rec = await env.STMT.get(key, "json");
  if (!rec || !rec.u || rec.cid !== id) return null;
  const cd = unb64(b.clientData), ad = unb64(b.authData), sig = unb64(b.sig);
  if (!clientOk(cd, "webauthn.get", b.challenge, url.origin) || !(await authOk(ad, url.hostname))) return null;
  if (!(await sigOk(rec.spki, rec.alg, ad, cd, sig))) return null;
  return { id, key, rec };
}
async function handlePasskey(request, env, p, m, u) {
  if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
  const b = (await readJson(request)) || {};
  const url = new URL(request.url), now = new Date().toISOString();
  /* a challenge for this account, with the share a passkey saved on it will keep, and the passkeys it already has, so
     the page offers to use one of those on this device rather than save another */
  if (p === "/passkey/new") {
    const share = b64u(crypto.getRandomValues(new Uint8Array(32)));
    const challenge = await mintChallenge(env, { use: "session", u, share });
    const has = (await pointersOf(env, u)).filter((x) => /^pk:/.test(x.key) && typeof x.cid === "string").map((x) => x.cid);
    return json({ ok: true, challenge, share, user: await handleOf(u), has });
  }
  if (p === "/passkey/save") {
    const ch = await spendChallenge(env, b.challenge);
    if (!ch || ch.use !== "session" || ch.u !== u) return refuse(refusal("pkStale"));
    const id = pkId(b.id), cd = unb64(b.clientData), ad = unb64(b.authData);
    if (!id || !PK_ALGS.includes(b.alg) || !unb64(b.spki) || !wrapShape(b.wrap) || (b.prfWrap != null && !wrapShape(b.prfWrap))
      || !clientOk(cd, "webauthn.create", b.challenge, url.origin) || !(await authOk(ad, url.hostname, unb64(id)))) return refuse(refusal("pkNot"));
    const key = await pkKey(id), was = await env.STMT.get(key, "json");
    if (was && was.u !== u) return refuse(refusal("pkNot"));
    /* one credential id names one key pair, so a save under an id this account already keeps
       never puts another key in its record (only the owner's own passkey opens Salt Admin's names, checked against this record) */
    if (was && (was.spki !== b.spki || was.alg !== b.alg)) return refuse(refusal("pkNot"));
    const d = deviceOf(request.headers.get("user-agent")), stok = sessionToken(request);
    /* the pointer first, as a remembered phone's, so a passkey is never filed where the account cannot find it again */
    await pointAt(env, u, key, Object.assign({ how: "passkey", cid: id, at: now, last: now, label: d.label, kind: d.kind },
      stok ? { sess: await sessKey(stok) } : {}), PK_TTL);
    await env.STMT.put(key, JSON.stringify({ u, cid: id, spki: b.spki, alg: b.alg, share: ch.share, prfWrap: b.prfWrap || null, at: now }), { expirationTtl: PK_TTL });
    const t = pkTok();
    await env.STMT.put(await pkdKey(key, t), JSON.stringify({ u, wrap: b.wrap, at: now }), { expirationTtl: PK_TTL });
    return json({ ok: true, t });
  }
  /* a passkey the account already has, used on this device: checked, then its share goes back for this device's wrap */
  if (p === "/passkey/link") {
    const ch = await spendChallenge(env, b.challenge);
    if (!ch || ch.use !== "session" || ch.u !== u) return refuse(refusal("pkStale"));
    const got = await passkeyAssert(env, b, url);
    if (!got || got.rec.u !== u) return refuse(refusal("pkNot"));
    return json({ ok: true, share: got.rec.share, roams: !!got.rec.prfWrap });
  }
  /* this device's wrap under the passkey, and the passkey's roaming wrap the first time a device can make one */
  if (p === "/passkey/wrap") {
    const id = pkId(b.id), key = id ? await pkKey(id) : null, rec = key ? await env.STMT.get(key, "json") : null;
    if (!rec || rec.u !== u) return refuse(refusal("pkNot"));
    if ((b.wrap != null && !wrapShape(b.wrap)) || (b.prfWrap != null && !wrapShape(b.prfWrap)) || (!b.wrap && !b.prfWrap)) return json({ ok: false, error: "send the wrap" }, 400);
    let t = null;
    if (b.wrap) { t = pkTok(); await env.STMT.put(await pkdKey(key, t), JSON.stringify({ u, wrap: b.wrap, at: now }), { expirationTtl: PK_TTL }); }
    if (b.prfWrap && !rec.prfWrap) await env.STMT.put(key, JSON.stringify(Object.assign(rec, { prfWrap: b.prfWrap })), { expirationTtl: PK_TTL });
    return json({ ok: true, t });
  }
  if (p === "/passkey/remove") {
    const id = pkId(b.id), key = id ? await pkKey(id) : null;
    const ptr = key ? (await pointersOf(env, u)).find((x) => x.key === key) : null;
    if (ptr) await endDevice(env, u, ptr);
    return json({ ok: true, removed: ptr ? 1 : 0 });
  }
  return notFound();
}
/* a challenge to open with, before any session; five minutes, spent once. JSON only, the door's own gate. */
async function handlePasskeyChallenge(request, env) {
  if (!env.STMT) return json({ ok: false, error: "no KV binding" }, 500);
  if (!(await readJson(request))) return refused();
  return json({ ok: true, challenge: await mintChallenge(env, { use: "open" }) });
}
/* THE PASSKEY OPENS THE ACCOUNT. The signature checked, the share goes back with what the passkey can open: this device's
   wrap, named by the token the device holds, and the roaming wrap when the device says its passkey gave a secret. With
   neither, the answer is `once`: this device signs in by password once, and the page files its wrap after. A session is
   minted only when there is something to open, as a remembered phone's is, and the refusal is the door's one refusal. */
async function handlePasskeyOpen(request, env) {
  return spending((later) => passkeyOpen(request, env, later));
}
async function passkeyOpen(request, env, later) {
  if (!env.STMT) return json({ ok: false, error: "no KV binding" }, 500);
  const b = await readJson(request);
  if (!b) return refused();
  /* the challenge read and the signature checked, neither waiting for the other; a passkey opens nothing without both. ONLY A SIGNATURE THAT CHECKS SPENDS THE
     CHALLENGE, beside the read of the account: a stranger's made-up answer asks nothing of what decides (stmt/signins.js), so no flood of them slows a customer's */
  const url = new URL(request.url), [ch, got] = await Promise.all([readChallenge(env, b.challenge), passkeyAssert(env, b, url)]);
  if (!ch || ch.rec.use !== "open" || !got) return refused();
  const u = got.rec.u, ahead = aheadOf(env, u, got.key);
  const dkeyOf = typeof b.t === "string" && PKT_RE.test(b.t) ? await pkdKey(got.key, b.t) : null;
  const [acct, dev, first] = await Promise.all([accountRecord(env, u), dkeyOf ? env.STMT.get(dkeyOf, "json") : null, ch.spend(later)]);
  if (!first || !acct) return refused();
  /* a passkey opens nothing under his switch, an admin account's excepted */
  const heldAt = maintHeld(request, acct);
  if (heldAt) return maintNo(heldAt);
  const wrap = dev && dev.u === u && dev.wrap ? dev.wrap : null, dkey = wrap ? dkeyOf : null;
  const prfWrap = b.prf === true ? got.rec.prfWrap || null : null;
  if (!wrap && !prfWrap) return json({ ok: true, once: true, u, share: got.rec.share });
  const now = new Date().toISOString();
  /* a year from the last use, the passkey and this device's wrap both; best effort, as a remembered phone's */
  const keep = async (k, v) => { try { await env.STMT.put(k, JSON.stringify(v), { expirationTtl: PK_TTL }); } catch (e) { /* it opens either way */ } };
  const point = async (session) => {
    try {
      const old = await ahead.phone;
      if (old) await pointAt(env, u, got.key, Object.assign({}, old.v || {}, { key: got.key, how: "passkey", cid: got.id, at: (old.v && old.v.at) || now, last: now,
        sess: await sessKey(session), was: wasOpen(old.v) }), PK_TTL);
    } catch (e) { /* the next open writes it */ }
  };
  const { session, live } = await letIn(env, u, acct, "passkey", request, ahead,
    (s) => [keep(got.key, Object.assign(got.rec, { last: now })), dkey ? keep(dkey, { u, wrap, at: now }) : null, point(s)]);
  return json({
    ok: true, u, passkey: true, share: got.rec.share, wrap, prfWrap,
    issued: acct.issued || null, assoc: !!acct.assoc, ...adminFields(acct), card: acct.card || null,
    env: acct.env, ...live, prices: acct.prices || null, session
  });
}

/* ---- THE ONE-TIME LINK IS OPENED ----------------------
 * The token names a record holding the content key wrapped UNDER THAT TOKEN, so this Worker holds
 * ciphertext and a username and the opener holds the only thing that unwraps it. It is burnt on
 * the way through, and from there it is an ordinary session: nothing downstream knows the
 * difference, exactly as a remembered device does not.
 *
 * A USED, AN EXPIRED AND AN INVENTED TOKEN GET THE DOOR'S ONE REFUSAL, so a link that has been
 * opened reads exactly as a link that never existed, and the space cannot be walked.
 */
async function handleSignin(request, env) {
  return spending((later) => signinOpen(request, env, later));
}
async function signinOpen(request, env, later) {
  if (!env.STMT) return json({ ok: false, error: "no KV binding" }, 500);
  const b = await readJson(request);
  const tok = b && typeof b.token === "string" && SIGNIN_RE.test(b.token) ? b.token : null;
  /* S3 3.3: the page asks which account first, and that spends nothing; a spent link is refused alike */
  if (b && b.peek === true) {
    const live = tok ? await peekSignin(env, tok, b.nonce) : null;
    if (!live || !(await env.STMT.get("u:" + live.u))) return refused();
    return json({ ok: true, u: live.u });
  }
  /* under his switch a customer's link is not spent: the account is read from the unspent record (peek) and the link stays good
     for when the switch lifts; an admin account's link is spent as ever. A link that names no account falls through to the one refusal. */
  if (MAINT_SW.get(request) && tok) {
    const pk = await peekSignin(env, tok, b && b.nonce);
    const heldAt = pk ? maintHeld(request, await accountRecord(env, pk.u)) : 0;
    if (heldAt) return maintNo(heldAt);
  }
  const link = tok ? await burnSignin(env, tok, b && b.nonce, later) : null;
  if (!link) return refused();
  const rec = link.rec, ahead = aheadOf(env, rec.u), [acct, first] = await Promise.all([accountRecord(env, rec.u), link.mine]);
  if (!first || !acct) return refused();
  const { session, live } = await letIn(env, rec.u, acct, "link", request, ahead);
  return json({
    ok: true, u: rec.u, remembered: true, wrap: rec.wrap,
    issued: acct.issued || null, assoc: !!acct.assoc, ...adminFields(acct), card: acct.card || null,
    env: acct.env, ...live, prices: acct.prices || null, session
  });
}

/* ---- THE HAND-OVER, MINTED AND OPENED --------------------------------
 * POST /handover on a live session takes { token, wrap }, the key the page minted and the content key wrapped under
 * it as a link is wrapped, and answers { ok, code, token, exp }. POST /handover/open takes { token } or { code } and
 * answers what a one-time link's open answers, with `token` beside the wrap to unwrap it under. The mechanism is in
 * stmt/signin.js; what is here is the door.
 *
 * A CODE IS BRAKED PER ADDRESS AND SITE-WIDE: ten misses from one address (a v6 network's /64, which one host holds
 * whole) and a hundred across the site, each for a quarter-hour. The brakes slow a walk; they are not what stops it
 * (docs/STATEMENTS.md states the real bound: a KV count can lag). A flood shuts CODE sign-in for everyone for fifteen
 * minutes. S3 FIX: A KEY IS NEITHER BRAKED NOR COUNTED. It is 192 bits, as a sign-in link's token is; braked
 * with the codes, a hundred bogus codes from ten addresses shut the saved app's Paste, /app#<key> and his counter's QR
 * for every customer. A miss is any refused code; a success resets nothing, or an account could mint its own code to
 * clear its address between guesses. JSON only, as /open, so another site's page cannot spend a customer's allowance
 * from their browser. The refusal is the door's one; a brake answers the door's brake. */
const HO_FAIL = (ip) => "hofail:" + ip, HO_SITE = "hofail";
/* the address a code miss is counted against: a v4 address as it is, a v6 address's /64 */
function netOf(ip) {
  if (!ip.includes(":")) return ip;
  const [h, t = ""] = ip.split("::");
  const a = h ? h.split(":") : [], z = t ? t.split(":") : [];
  const g = a.concat(Array(Math.max(0, 8 - a.length - z.length)).fill("0"), z);
  return g.slice(0, 4).map((x) => (parseInt(x, 16) || 0).toString(16)).join(":") + "::/64";
}
const MAX_HO_FAILS = 10, MAX_HO_SITE = 100;
const noHandover = () => json(Object.assign({ ok: false }, refusal("codeOff")), 503);
async function handleHandover(request, env, p, m) {
  return spending((later) => handoverRoad(request, env, p, m, later));
}
async function handoverRoad(request, env, p, m, later) {
  if (!env.STMT) return json({ ok: false, error: "no KV binding" }, 500);
  if (!env.STMT_HANDOVER_KEY) return noHandover();
  if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
  if (p === "/handover") {
    const u = await sessionUser(request, env);
    if (!u) return signinAgain("signinCode");
    /* no hand-over is minted under his switch (it opens an account elsewhere); an admin account's is */
    const heldAt = MAINT_SW.get(request) ? maintHeld(request, await accountRecord(env, u)) : 0;
    if (heldAt) return maintNo(heldAt);
    const b = await readJson(request);
    const made = await mintHandover(env, u, b && b.token, b && b.wrap);
    /* S9 9.9: with a QR of the site's own /app for the other device's camera, the address alone and never the key */
    return made ? json(Object.assign({ ok: true, qr: appQr(new URL(request.url).origin) }, made)) : json({ ok: false, error: "send the key and the wrap" }, 400);
  }
  const b = await readJson(request);
  if (!b) return refused();
  const byKey = typeof b.token === "string" && SIGNIN_RE.test(b.token);
  const who = netOf(String(request.headers.get("CF-Connecting-IP") || "local"));
  /* A KEY IS NOT WEIGHED. A code is a try, held against both brakes before anybody is told whether it was right (stmt/signins.js). THE ADDRESS IS ASKED FIRST, and the
     site only where the address has a try left, so no one address takes more than its ten of the site's hundred; both beside the read of the code, which spends nothing */
  if (byKey) return handoverOpen(request, env, b, later, { ok: true }, async () => null);
  return withTry(beginTry(env, who, [[HO_FAIL(who), MAX_HO_FAILS]]), (own, mine) => withTry(own.then((t) => (t.ok[0] ? beginTry(env, null, [[HO_SITE, MAX_HO_SITE]]) : { ok: [false], settle: () => null })),
    (all, sites) => handoverOpen(request, env, b, later, all.then((t) => ({ ok: t.ok[0] })), (wrong) => Promise.all([mine(wrong ? { miss: [HO_FAIL(who)] } : {}), sites(wrong ? { miss: [HO_SITE] } : {})]))));
}
/* `weighed` says whether the code may be looked at; `tell` how it went: a wrong one is counted before the answer says so, a right one let go beside what the open writes */
async function handoverOpen(request, env, b, later, weighed, tell) {
  const [rec, may] = await Promise.all([burnHandover(env, b), weighed]);
  if (!may.ok) return tooManyNow();
  const ahead = rec ? aheadOf(env, rec.u) : null;
  /* under his switch a customer's code or key is read and NOT spent, then refused; an admin account's is spent as ever */
  const onSwitch = !!MAINT_SW.get(request);
  let [acct, first] = rec ? await Promise.all([accountRecord(env, rec.u), onSwitch ? null : rec.spend(later)]) : [null, false];
  if (acct && onSwitch) {
    const heldAt = maintHeld(request, acct);
    if (heldAt) return maintNo(heldAt);
    first = await rec.spend(later);
  }
  /* a code or a key used before is one that is not there, and a code that is not there is a wrong try, counted before it is refused */
  if (!first || !acct) { await tell(true); return refused(); }
  tell(false).catch(() => { /* waited for as the request leaves (withTry); one never let go is a wrong try, and lapses */ });
  const { session, live } = await letIn(env, rec.u, acct, rec.by, request, ahead);
  return json({
    ok: true, u: rec.u, remembered: true, wrap: rec.wrap, token: rec.token,
    issued: acct.issued || null, assoc: !!acct.assoc, ...adminFields(acct), card: acct.card || null,
    env: acct.env, ...live, prices: acct.prices || null, session
  });
}

/* Desk side, on the shared key STMT_DESK_KEY, which the ledger's Worker holds as a secret and sends
 * over a service binding (stmt/wire.js, deskOk here). It is a key, not a session: it names no customer and opens
 * no statement, and this Worker still cannot read a single sealed document with it. Unset, the
 * routes refuse everything, so an undeployed setup fails closed. */
const BUILD_ID_RE = /^[0-9a-f]{16}(?:\.\d+)?$/;   /* S5f-4: the Desk's build id, and with the Book as the source its revision after a dot */
export const OWNER_WAKE_MS_MAX = 60000;   /* One Object M3: the longest deadline a ring over the binding may name (below, /desk/owner-wake) */
/* every answer that opens or re-reads an account spreads this, so the books he has turned off travel with the live
   verdict, `off`; left out where the store cannot be read, and the page keeps the last it was told */
async function customerLive(env, u, acct, request, head = false, read = booksOff(env)) {
  const [verdict, off] = await Promise.all([liveVerdict(env, u, acct, request, head), read]);
  return off ? Object.assign(verdict, { off }) : verdict;
}
/* THE STATEMENT AS IT IS READ (docs/plan-statement-on-read.md). For a page that can open one (X-Stmt-Can, which this version's page and every
   later one sends) and an account whose record carries its seal key, the question this always asked names the account. On the cloud road the Desk
   answers with the statement itself, built from the Book as it stands and sealed to the account; `k` beside it is the account's private half,
   sealed under its content key, so the page opens it and this Worker cannot. ANYTHING ELSE IS THE OLD ROAD, unchanged: another road, an older
   Desk or page, a refusal, a fault, a key that is not this record's. `seen` is what an open page's poll compares on the cloud road: the stamp and
   the day, never a moment. It is given only where the answer is level with them, so one that is not is asked again at the next poll. */
const LIVE_ASK_MS = 4000, HEAD_ASK_MS = 2000, LIVE_ASKS = 30;
const asks = new Map();
/* the brake: documents asked an account a minute, in this isolate; over it the Desk is asked for the stamp and the day alone, and the publish's copy
   answers, held to both, for the rest of that minute */
function askRoom(u, now = Date.now()) {
  const m = Math.floor(now / 60000), a = asks.get(u);
  if (!a || a.m !== m) { if (asks.size > 500) asks.clear(); asks.set(u, { m, n: 1 }); return true; }
  return ++a.n <= LIVE_ASKS;
}
const klDayOf = (iso) => { const t = Date.parse(iso); return Number.isFinite(t) ? new Date(t + 8 * 3600000).toISOString().slice(0, 10) : ""; };
/* what this Worker holds for the account, for the Desk to say whether it is level: the publish's copy, by its stamp and its Kuala Lumpur day.
   Level, the Desk builds nothing and the copy is served below. An account the publish proved to have no statement offers nothing, so the Desk is
   asked in full: its record keeps no day, and a row dated tomorrow makes it a statement at midnight */
const heldOf = (acct) => (acct.live && klDayOf(acct.live.at) ? acct.live.buildId + "|" + klDayOf(acct.live.at) : "");
async function askDesk(env, u, head, have) {
  const ask = async (headers, ms) => {
    const response = await env.DESK.fetch(new Request("https://salt-command/stmt/rev", Object.assign({ headers },
      ms ? { signal: AbortSignal.timeout(ms) } : {})));
    if (!response.ok) throw new Error("revision endpoint returned " + response.status);
    const revision = await response.json();
    if (!revision || revision.ok !== true || typeof revision.id !== "string" || !BUILD_ID_RE.test(revision.id)) {
      throw new Error("revision endpoint returned an invalid build id");
    }
    return revision;
  };
  /* the document, then the stamp and the day alone (what the publish's copy is held to on the cloud road), then the build id as any page's */
  if (u) for (const [stamp, ms] of head ? [[true, LIVE_ASK_MS]] : [[false, LIVE_ASK_MS], [true, HEAD_ASK_MS]]) {
    try { return await ask(Object.assign(deskHeaders(env, u), stamp ? { "X-Stmt-Head": "1" } : have ? { "X-Stmt-Have": have } : {}), ms); }
    catch (e) { console.error("The Desk did not answer for the account; asking for less."); }
  }
  return ask(deskHeaders(env), 0);
}
async function liveVerdict(env, u, acct, request, head) {
  const live = acct && acct.live || null;
  if (isTest(u)) return { live, liveStatus: "fixture" };
  if (!env.DESK || !env.STMT_DESK_KEY) {
    console.error("Desk build id unavailable; withholding the live statement.");
    return { live: null, liveStatus: "unavailable" };
  }
  try {
    const seal = acct && acct.seal, can = !!request && request.headers.get("X-Stmt-Can") === "3" && !!seal && typeof seal.kid === "string";
    const revision = await askDesk(env, can ? u : "", head || (can && !askRoom(u)), can ? heldOf(acct) : "");
    const cloud = can && revision.road === "cloud" && typeof revision.day === "string", seen = cloud ? { seen: revision.id + "|" + revision.day } : {};
    if (cloud) {
      if (head) return { live: null, liveStatus: "current", ...seen };
      /* an admin code is no party of the book, so it has no statement to wait for */
      if (revision.none === true || adminTier(acct)) return { live: null, liveStatus: "none", ...seen };
      const d = revision.live;
      if (d && d.v === 3 && d.kid === seal.kid && d.buildId === revision.id) return { live: Object.assign({}, d, { k: { iv: seal.iv, ct: seal.ct } }), liveStatus: "current", ...seen };
      if (!(revision.level === true && live && live.buildId === revision.id && klDayOf(live.at) === revision.day)) console.error("The Desk sealed no statement for an account ("
        + String(revision.refuse || (d ? "a key that is not this record's" : revision.level ? "a copy called level that is not" : "asked too often")).slice(0, 40) + "); the publish's copy stands in for it.");
    }
    /* AN ACCOUNT THE PUBLISH PROVED HAS NO STATEMENT IS NONE, NOT UPDATING. An account with no row and no
       refund (a new customer before the first order folds, and an admin code, which is no party of the book) has no live document, and was
       answered "updating", so the Counter said "updating" to it for ever. The publish marks such a record liveNone with the Desk build it was
       proved for, once its key is proved (tools/make_statements.mjs liveRecords), and it is none only for that build, as a live document is
       current only for its own: after the next deploy (a first order folded, say) it reads updating until the publish has run again, and a
       record with no mark (a publish without the key, or with the wrong one) reads updating or unavailable, never as an empty account (C15) */
    if (!live && acct && typeof acct.liveNone === "string" && acct.liveNone === revision.id) return { live: null, liveStatus: "none", ...seen };
    if (!live || live.buildId !== revision.id) return { live: null, liveStatus: "updating" };
    /* on the cloud road the day turns at midnight, before the night's publish: a copy made yesterday is not level, its late and its due being yesterday's */
    if (cloud && klDayOf(live.at) !== revision.day) return { live: null, liveStatus: "updating" };
    return { live, liveStatus: "current", ...seen };
  } catch (e) {
    console.error("Desk build id unavailable; withholding the live statement.");
    return { live: null, liveStatus: "unavailable" };
  }
}
/* ---- THE BULLETIN: a notice board across the top of Salt Counter ----
 * One clear key in this store, no prefix, so no listing under u:, order:, push: or fail: ever sees it and
 * the publish, which deletes only u: and fail: keys, never touches it. It is set from Enter on the desk,
 * which reaches it over the binding on the desk key; the desk is where the words are checked, this
 * Worker holding none of the words it refuses. It cannot be sealed: the desk has no content key, and a
 * notice for everyone is not a document for one. The door carries it at first paint; an open page reads
 * it back on its poll. Running scrolls the lines as one; changing shows them one at a time. */
const BULL_KEY = "bulletin";
async function readBulletin(env) {
  try {
    const b = env.STMT ? await env.STMT.get(BULL_KEY, "json") : null;
    if (b && Array.isArray(b.lines)) return { lines: b.lines.filter((s) => typeof s === "string"), mode: b.mode === "change" ? "change" : "run", at: b.at || null };
  } catch (e) { /* an unreadable notice is no notice */ }
  return { lines: [], mode: "run", at: null };
}
export function checkBulletin(body) {
  const lines = (Array.isArray(body.lines) ? body.lines : []).filter((s) => typeof s === "string")
    .map((s) => clip(s.replace(/\s+/g, " ").trim(), 120)).filter(Boolean).slice(0, 8);
  return { lines, mode: body.mode === "change" ? "change" : "run" };
}
const DESK_WAITING = "desk-waiting";
/* exported for One Object M3 alone: the suite runs the order book through the Desk's door, and the Book's ring comes back here over the
   binding (test/door-book.mjs), so the route it reaches is this one and not a copy of it */
export async function handleDesk(request, env, p, m) {
  if (!env.STMT) return json({ ok: false, error: "no KV binding" }, 500);
  if (!deskOk(request, env)) return json({ ok: false, error: "desk key required" }, 401);
  if (p === "/desk/bulletin") {
    if (m === "GET") return json(Object.assign({ ok: true }, await readBulletin(env)));
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    const body = await readJson(request);
    if (!body) return json({ ok: false, error: "send JSON" }, 400);
    const b = checkBulletin(body);
    if (!b.lines.length) { await env.STMT.delete(BULL_KEY); return json({ ok: true, lines: [], mode: b.mode, at: null, cleared: true }); }
    /* the lines already up, set again, store nothing and wake nobody; the answer says so,
       and the owner's page tells him. Only a different notice is a notice. */
    const cur = await readBulletin(env);
    if (cur.lines.length === b.lines.length && cur.lines.every((s, i) => s === b.lines[i]))
      return json({ ok: true, lines: cur.lines, mode: cur.mode, at: cur.at, unchanged: true });
    const rec = { lines: b.lines, mode: b.mode, at: new Date().toISOString() };
    await env.STMT.put(BULL_KEY, JSON.stringify(rec));
    /* the notice reaches them as well, and not only on the
       next time they happen to open the page. Every phone on the site, because that is who a notice
       is for. Clearing one wakes nobody: there is nothing to read. */
    const push = await wakeEveryone(env);
    return json(Object.assign({ ok: true }, rec, { push }));
  }
  /* THE DESK WAKES SALT ADMIN. { k, o?, s? }: a kind from the list and, when it is
     known, an order id and its sheet's (anything that is no sheet's id is left out, never refused); sealed to each subscription filed under opush: and nothing else. Answers { ok, devices, sent, failed }, which
     the Desk reads to decide whether it must ring its own banner instead. Called by the Desk alone, on its key: no fixture road comes here. */
  if (p === "/desk/owner-wake") {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    const b = await readJson(request);
    if (!b || typeof b !== "object" || !OWNER_KINDS.includes(b.k) || (b.o !== undefined && !(typeof b.o === "string" && OWNER_ORDER_RE.test(b.o))))
      return json({ ok: false, error: "send a kind and, if known, an order id" }, 400);
    /* the Book's ring sends the order book's deadline as `ms`, a whole number of milliseconds up to a minute, so a
       wake rung at a move has ended, sent or failed, by then, as it had when the Counter's own object rang (RING_MS); the Desk's own wake sends none */
    const ms = wakeDeadline(b);
    const r = await wakeOwner(env, { k: b.k, o: b.o, s: b.s }, ms ? { deadlineMs: ms } : undefined);
    return json(r, r.ok ? 200 : 502);
  }
  /* and tells an open Salt Admin that a row was drafted, a kind to the owner's sockets alone (ownerTell) */
  if (p === "/desk/owner-tell") {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    const b = await readJson(request);
    const r = await ownerTell(env, b && typeof b === "object" ? b.k : null);
    return json(r, r.ok ? 200 : (r.status || 400));
  }
  /* AN OLDER SALE'S ORDER, BORN TOLD. The Desk builds each order and sends up to 20; each is answered
     {id, ok, why?}, one refused never stopping the rest. Into the order book, nothing woken. */
  if (p === "/desk/import" || p === "/desk/unimport") {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    const b = await readJson(request);
    if (!b || typeof b !== "object") return json({ ok: false, error: "send JSON" }, 400);
    const r = p === "/desk/import" ? await importOrders(env, b.orders) : await unimportOrders(env, b.ids);
    return r.error ? json({ ok: false, error: r.error }, r.status || 400) : json({ ok: true, results: r.results });
  }
  /* THE BOOK'S DUMP, for the Desk's hourly copy sealed to its own public key. The desk key above, and the
     binding's own host: the Desk's binding calls https://stmt/..., while a request from the internet carries this site's host, so a leaked key
     alone cannot take it. POST only and never cached; the object's answer is handed on unread, and nothing here logs a row or a count. */
  if (p === "/desk/orders/dump") {
    if (new URL(request.url).hostname !== "stmt") return json({ ok: false, error: "the dump answers the Desk's binding alone" }, 403);
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    if (!onBook(env)) return json({ ok: false, error: "no order book" }, 503);
    let r;
    try { r = await orderDump(env); } catch (e) { console.log("desk dump: the order book did not answer"); return json({ ok: false, error: "the order book did not answer" }, 503); }
    if (r.status !== 200) console.log("desk dump: the order book answered http " + r.status);
    return new Response(r.body, { status: r.status, headers: Object.assign({ "content-type": "application/json; charset=utf-8" }, HEADERS) });
  }
  /* THE PARITY READ of the book, which the Desk compares each night with its copy in
     the Book. Guarded as the dump is, the desk key and the binding's own host, POST only and never cached; the object's answer (digests, sizes
     and counts, never a row) is handed on unread. */
  if (p === "/desk/orders/parity") {
    if (new URL(request.url).hostname !== "stmt") return json({ ok: false, error: "the parity read answers the Desk's binding alone" }, 403);
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    if (!onBook(env)) return json({ ok: false, error: "no order book" }, 503);
    let r;
    try { r = await orderParity(env); } catch (e) { console.log("desk parity: the order book did not answer"); return json({ ok: false, error: "the order book did not answer" }, 503); }
    if (r.status !== 200) console.log("desk parity: the order book answered http " + r.status);
    return new Response(r.body, { status: r.status, headers: Object.assign({ "content-type": "application/json; charset=utf-8" }, HEADERS) });
  }
  /* F4: the restock date a book expects, one clear key, {<book>: "YYYY-MM-DD"}; the publish reads it and seals it with the light */
  if (p === "/desk/expected") {
    const cur = async () => (await env.STMT.get("expected", "json").catch(() => null)) || {};
    if (m === "GET") return json({ ok: true, expected: expectedLive(await cur()) });   /* a passed day is no day, and the read says so */
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    const body = await readJson(request);
    if (!body) return json({ ok: false, error: "send JSON" }, 400);
    const r = expectedSet(await cur(), body.product, Object.hasOwn(body, "on") ? body.on : undefined, new Date().toISOString());
    if (r.error) return json({ ok: false, error: r.error }, 400);
    await env.STMT.put("expected", JSON.stringify(r.expected));
    return json({ ok: true, expected: r.expected });
  }
  /* band version 2: shown and placed by book and size, summed over the KV lists in the window */
  if (p === "/desk/quotes") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    const days = daysOf(new URL(request.url).searchParams.get("days"));
    if (days == null) return json({ ok: false, error: "days is a whole number from 1 to 120" }, 400);
    return json(await quoteSummary(env, days));
  }
  /* band version 3: his calendar of marks, read by the Desk (nothing is priced from it here) */
  if (p === "/desk/calendar") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    return json({ ok: true, calendar: await readCalendar(env) });
  }
  if (p === "/desk/orders") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    const q = new URL(request.url).searchParams;
    /* the orders with a stage the ledger has not been told about, whatever state they are
       in. A completed order still owes its last entries, so this is not the open list. */
    /* Counter Batch A: every road that hands the Desk the raw order hands it deskOrderView, the point's place left out */
    if (q.get("work") === "1") return json({ ok: true, orders: (await ordersOwing(env)).map(deskOrderView) });
    return json({ ok: true, orders: (await allOrders(env, q.get("all") === "1")).map(deskOrderView) });
  }
  /* S9 9.8: WHAT WAITS ON THE DESK, told by the desk (src/orders.js tellWaiting) as one figure, for Salt Admin's
     line. A count and its moment, nothing else: no order, no code and no way to the desk. */
  if (p === "/desk/waiting") {
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    const b = await readJson(request);
    const n = b && b.n;
    if (!Number.isInteger(n) || n < 0 || n > 9999) return json({ ok: false, error: "send the count as a whole number" }, 400);
    /* S9 fix: stamped with the reading's own moment, `age` seconds before now, and never over a reading a minute newer
       (another desk's), so a desk that has not read the orders for hours neither says it is fresh nor overwrites one */
    const age = Number.isInteger(b.age) && b.age >= 0 && b.age <= 30 * 86400 ? b.age : 0;
    const at = new Date(Date.now() - age * 1000).toISOString(), was = await env.STMT.get(DESK_WAITING, "json");
    if (was && Date.parse(was.at) - Date.parse(at) > 60000) return json({ ok: true, n: +was.n || 0, kept: true });
    await env.STMT.put(DESK_WAITING, JSON.stringify({ n, at }));
    return json({ ok: true, n });
  }
  /* S6 6.6: the claims against accounts, waiting (or all with ?all=1), for the desk's card; never an order */
  if (p === "/desk/claims") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    return json({ ok: true, claims: await allClaims(env, new URL(request.url).searchParams.get("all") === "1") });
  }
  /* Step 7: every account's thread, newest first, for his Chat; and his line on one (checked by siteWords on the desk before
     it comes), or his No reply needed. His line wakes their phones. */
  if (p === "/desk/threads") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    const threads = await allThreads(env);
    if (new URL(request.url).searchParams.get("examples") === "1") {
      const examples = await Promise.all(TEST_USERS.map(async (u) => {
        const thread = await exampleThread(env, u);
        return thread ? Object.assign({}, thread, { u, test: true }) : null;
      }));
      threads.push(...examples.filter(Boolean));
    }
    return json({ ok: true, threads });
  }
  const tm = /^\/desk\/threads\/([^/]+)$/.exec(p);
  if (tm) {
    const u = normUser(tm[1]);
    if (!u) return notFound();
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    const body = await readJson(request);
    const r = isTest(u) ? await exampleDeskSay(env, u, body) : await deskThread(env, u, body, request.headers.get(DESK_BY));
    if (r.wake) r.push = await wakeCustomer(env, u, r.wake);
    /* chat step 4: his photo line deleted inside its minutes takes his picture with it (filed apart from theirs, so never one of theirs) */
    if (!isTest(u) && (r.unpic || r.unpics)) await dropPhotosOut(env, u, r);   /* chat step 5: or each of his album's */
    /* a refusal keeps its code, so Salt Admin can say which customer was skipped and why */
    return r.error ? json(Object.assign({ ok: false, error: r.error }, typeof r.code === "string" ? { code: r.code } : {}), r.status || 400) : json({ ok: true, thread: r.thread, push: r.push });
  }
  /* F13: A SLIP, AS IT WAS FILED: ciphertext, for the desk to open with the key only his vault holds */
  const sm = /^\/desk\/slips\/([^/]+)\/([^/]+)$/.exec(p);
  if (sm) {
    const u = normUser(sm[1]);
    if (!u || !SLIP_ID_RE.test(sm[2])) return notFound();
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    const slip = await readSlip(env, u, sm[2]);
    return slip ? json({ ok: true, slip }) : json({ ok: false, error: "that slip is not kept" }, 404);
  }
  /* A DELIVERY'S EXACT SPOT, AS IT WAS FILED: ciphertext, for the desk to open with the key only his vault
     holds; each read keeps it another 30 days (stmt/pin.js) */
  const pm = /^\/desk\/pins\/([^/]+)\/([^/]+)$/.exec(p);
  if (pm) {
    const u = normUser(pm[1]);
    if (!u || !SLIP_ID_RE.test(pm[2])) return notFound();
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    const pin = await readPin(env, u, pm[2]);
    return pin ? json({ ok: true, pin }) : json({ ok: false, error: "that location is not kept" }, 404);
  }
  /* S6 11.14 and 11.15: his Received or Not found on one of them */
  const cm = /^\/desk\/claims\/([^/]+)\/([^/]+)$/.exec(p);
  if (cm) {
    const u = normUser(cm[1]);
    if (!u || !CLAIM_ID_RE.test(cm[2])) return notFound();
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    const r = await deskClaim(env, u, cm[2], await readJson(request), request.headers.get(DESK_BY));
    return r.error ? json({ ok: false, error: r.error }, r.status || 400) : json({ ok: true, claim: r.claim, push: r.push });
  }
  /* the orders turned away and the pre-orders since a day, each cut to what the Desk counts (turnedCut):
     no note, message, place, pin or rail leaves the site. Read only. */
  if (p === "/desk/orders/turned") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    return json({ ok: true, rows: await turnedOrders(env, new URL(request.url).searchParams.get("since")) });
  }
  /* the moment of the newest placement, one read: the desk asks this every minute,
     and the moment of the newest change of any kind beside it, so the reconcile lists
     nothing on a quiet minute */
  if (p === "/desk/orders/last") {
    if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
    /* and when a customer last wrote on one, and when one last paid or took one back,
       from wherever the orders live (orderMarks), the shared marks moving with them */
    const marks = await orderMarks(env);
    /* fold 5.6: with ?work=1, the orders owing a stage beside the marks, as /desk/orders?work=1 lists them, so the
       desk's minute is one trip here and not two; without it the answer is the marks alone, as it was */
    if (new URL(request.url).searchParams.get("work") === "1") return json(Object.assign({ ok: true }, marks, { orders: (await ordersOwing(env)).map(deskOrderView) }));
    return json(Object.assign({ ok: true }, marks));
  }
  const replacement = /^\/desk\/orders\/([^/]+)\/([^/]+)\/replace$/.exec(p);
  if (replacement) {
    const u = normUser(replacement[1]);
    if (!u || !OID_RE.test(replacement[2])) return notFound();
    if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
    const result = await replaceOrder(env, u, replacement[2], await readJson(request));
    return result.error ? refuse(result, "prices" in result ? { prices: result.prices } : {})
      : json({ ok: true, order: deskOrderView(result.order) });
  }
  const mm =/^\/desk\/orders\/([^/]+)\/([^/]+)$/.exec(p);
  if (!mm) return notFound();
  const u = normUser(mm[1]);
  if (!u || !OID_RE.test(mm[2])) return notFound();
  if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
  /* Counter Batch A: a collection point named on the move is looked up here, in his list on Counter KV, and rides beside the body;
     a code the list lacks rides as no place, and the book refuses it only once it knows the move is new (a retry is answered first) */
  const moveBody = await readJson(request);
  const pointAt = moveBody && typeof moveBody === "object" && moveBody.point !== undefined ? resolvePoint((await readPoints(env)).list, moveBody.point) : undefined;
  const r = await deskMove(env, u, mm[2], moveBody, pointAt, request.headers.get(DESK_BY));
  if (!r.error && (r.unpic || r.unpics)) await dropPhotosOut(env, u, r);   /* chat step 4: his photo line deleted, his picture with it (step 5: or his album's) */
  return r.error ? json({ ok: false, error: r.error, ...(r.code ? { code: r.code } : {}) }, r.status || 400) : json({ ok: true, order: deskOrderView(r.order), push: r.push, ...(r.again ? { again: true } : {}) });
}

/* ---- THE OWNER'S LIST ---------------------------------------------------------
 * His instruction: open any statement from a list, with Zero Trust proving who is asking. /all is
 * covered by a Cloudflare Access application on this hostname AND verified again in stmt/access.js,
 * because a deleted or misconfigured application is exactly the case where a stranger arrives
 * carrying a header of his own. Behind it the page is handed the roster and STMT_MASTER, which is
 * his decision of today: the list opens an account with no passphrase typed. The trade is stated
 * where it is made -- an Access session on this hostname is then enough to read every account -- and
 * it is why the route verifies the token rather than trusting the header.
 *
 * THE ROSTER IS THE PUBLISH'S, not this Worker's: `roster` is written by tools/stmt-publish.mjs and
 * carries the desk code beside each username, which is what he knows an account by. A site that has
 * not been published since this shipped has no such key, so the usernames are listed from the store
 * itself and the codes are simply absent. Neither path reads a single sealed document. */
async function roster(env) {
  /* the test account is on the list so he can open it, and marked so every count leaves it
     out. The publish never writes it into `roster`, so it is added here or not at all. Both are read at once. */
  const [named, ...made] = await Promise.all([env.STMT.get("roster", "json")].concat(TEST_USERS.map((t) => env.STMT.get("u:" + t))));
  const test = TEST_USERS.filter((t, i) => made[i]).map((t) => ({ code: "TEST", username: t, test: true, state: TESTS[t] }));
  if (Array.isArray(named) && named.length) return named.concat(test);
  const out = [];
  let cursor;
  do {
    const page = await env.STMT.list({ prefix: "u:", cursor });
    for (const k of page.keys) {
      const username = k.name.slice(2);
      out.push(isTest(username) ? { code: "TEST", username, test: true, state: TESTS[username] } : { code: null, username });
    }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  return out.sort((a, b) => a.username.localeCompare(b.username));
}

/* S9 9.9: the site's own /app, for a customer's other device to open; it carries nothing but the address, and #code,
   which opens it on the code screen on any device (an S9 fix: a bare /app opened a browser tab on the door, or on an
   iPhone on the saved app's words) */
function appQr(origin) {
  return "data:image/svg+xml," + encodeURIComponent(QR.qrRectSvg(origin + "/app#code", { size: 180, dark: "#05080a", light: "#f2f4f5", label: "Salt Counter" }));
}

/* ---- REMEMBER ME, AND LOGGING OUT ----------------------
 * The page locked itself after three minutes and asked for the password again. He asked for the
 * opposite: stay signed in on his customers' own phones, and leave by a button.
 *
 * NEITHER HALF OPENS ANYTHING ON ITS OWN, which is the whole design. When a reader ticks Remember
 * me, the page makes a random device key, wraps the content key under it, keeps the device key in
 * that browser and sends the WRAP here. This Worker holds ciphertext and a username; the browser
 * holds a key and a token. A copy of the store opens nothing, and the device alone opens nothing.
 * The password itself is never kept anywhere.
 *
 * REMEMBERING IS A CUSTOMER'S OWN: it is minted on a session, which only a correct password mints.
 * Logging out drops the session and the remembered wrap, so a phone handed on is a phone signed
 * out. Thirty days, his figure, counted from the last open since S3 3.6, and the record expires on its own after that. */
const REM_TTL = 30 * 24 * 3600;
const REM_RE = /^[A-Za-z0-9_-]{20,64}$/;

/* S3 3.1: A REMEMBERED DEVICE IS FILED UNDER THE HASH OF ITS TOKEN, as a one-time link has been. The key WAS the token, so anybody holding a copy of this store could post one to /remember/open and be
   handed a session, which places orders, without the device key that opens the wrap; and a sign-in that keeps
   itself alive (3.4 to 3.6) would have made that copy worth more. A record filed the old way is re-filed under
   its hash on its next open (handleRemember). ONLY A TOKEN OF THE OLD MINTING'S OWN SHAPE is looked up raw (24
   bytes, 32 characters): a hash read off a copy is 64, so it can never name a record by itself. */
const REM_RAW_RE = /^[A-Za-z0-9_-]{32}$/;
const remKey = async (tok) => "rem:" + (await idOf(tok));
/* the record a token names, where it is filed, and the old raw key it still sits under, if it does */
async function readRem(env, tok) {
  const key = await remKey(tok);
  const rec = await env.STMT.get(key, "json");
  if (rec || !REM_RAW_RE.test(tok)) return { key, rec, raw: null };
  const raw = "rem:" + tok, old = await env.STMT.get(raw, "json");
  return { key, rec: old, raw: old ? raw : null };
}

/* ---- THE MASTER ACCOUNT --------------------------------
 * /all is his account, and it opens on its own page: Review statement, and the links below it.
 * ONE CHECK AT THE DOOR OF THE WHOLE PREFIX, rather than one per route: a route added under /all
 * later cannot be reachable by forgetting a line, which is the only way this gate has ever been
 * got wrong. /all itself keeps the plain-text refusal, because reaching it unauthenticated means
 * the Access application is gone and that is the one thing he must be told; everything under it
 * answers the same JSON 401 whatever the path, so a probe learns nothing from the difference. An
 * unknown path past the check answers the site's usual 404, byte for byte.
 *
 * WHAT REVIEW READS is `sheet`, written by tools/stmt-publish.mjs from each statement's own rows,
 * merged here with `seen:<username>`, which this Worker writes on every customer open
 * and nothing else reads. Codes, never names. */
/* S9 9.1: WHO IS LOCKED OUT, read off the brake itself. fail:<address>:<username> counts the misses from
   one address and lapses fifteen minutes after the last; at MAX_FAILS that address is refused. The address
   never leaves here: Needs you is told how many places are shut out and when the last one opens again.
   S9 fix: THE COUNT IS READ OFF THE LISTING, from the metadata bump writes: one operation a thousand keys, never
   a read a key. Anyone can mint fail: keys for any well-shaped username, and a read each took /all/sheet past the
   Workers' limit on operations in one request. A key from before this carries none and lapses within fifteen
   minutes. */
async function lockedOut(env) {
  const out = new Map();
  let cursor;
  do {
    const page = await env.STMT.list({ prefix: "fail:", cursor });
    for (const k of page.keys) {
      if (!(k.metadata && +k.metadata.n >= MAX_FAILS)) continue;
      const u = k.name.slice(k.name.lastIndexOf(":") + 1);
      const until = k.expiration ? new Date(k.expiration * 1000).toISOString() : null;
      const was = out.get(u) || { from: 0, until: null };
      out.set(u, { from: was.from + 1, until: String(until || "") > String(was.until || "") ? until : was.until });
    }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  return out;
}
/* S9 9.2: how many phones take each account's alerts, off the push records' own keys (push:<username>:<id>) */
async function alertsOn(env) {
  const out = new Map();
  let cursor;
  do {
    const page = await env.STMT.list({ prefix: "push:", cursor });
    for (const k of page.keys) { const u = k.name.split(":")[1]; out.set(u, (out.get(u) || 0) + 1); }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  return out;
}
/* 2.5: SALT ADMIN OPENS IN TWO ROUNDS OF READS, not two reads an account one after another (84 of them for 41
   codes, 3 to 7 s). Every head at once, then every account's seen: and sent: keys in KV's bulk form, through
   getMany (stmt/kvbulk.js), 100 keys a chunk. */
/* The QR is most of the sheet's CPU (42 encodes measured 55 ms), and an account's address does not move, so each is
   encoded once an isolate. Keyed by the address itself, so the roster bounds it; the cap is only a backstop. */
const QR_MEMO = new Map();
function cardQr(url) {
  let q = QR_MEMO.get(url);
  if (!q) {
    if (QR_MEMO.size >= 1000) QR_MEMO.clear();
    q = QR.qrMatrix(url).map((line) => line.join(""));
    QR_MEMO.set(url, q);
  }
  return q;
}
async function ownerSheet(env, origin) {
  const [sheet, accounts, locks, alerts, desk] = await Promise.all([env.STMT.get("sheet", "json"), roster(env),
    lockedOut(env), alertsOn(env), env.STMT.get(DESK_WAITING, "json")]);
  const rows = sheet && Array.isArray(sheet.accounts) ? sheet.accounts : [];
  const byUser = new Map(rows.map((a) => [a.username, a]));
  const issue = sheet ? sheet.issue || null : null;
  const month = monthNameOf(issue);
  const keys = [...new Set(accounts.flatMap((a) => (issue ? [SKEY(a.username), SENT_KEY(issue, a.username)] : [SKEY(a.username)])))];
  const [got, marks] = await Promise.all([getMany(env, keys), desk ? orderMarks(env) : null]);
  const out = [];
  for (const a of accounts) {
    const s = byUser.get(a.username) || null;
    const seen = got.get(SKEY(a.username)) || null;
    const sent = issue ? got.get(SENT_KEY(issue, a.username)) || null : null;
    /* everything one card needs. The address is this request's own origin, so nothing has
       to be configured twice, and the message is built from stmt/send.js, the one copy of the
       words the laptop's send sheet uses. The QR is a matrix of 0s and 1s, drawn on the card's
       own canvas, because Share carries a PNG and a PNG needs a canvas. */
    const url = origin + "/?u=" + encodeURIComponent(a.username);
    /* THERE IS NO ISSUE TO BE MISSING FROM. Every account carries its whole book to now, so a roster
       code the publish wrote no row for has no ACCOUNT at all: a username the fold minted with
       nothing behind it, which cannot sign in until the laptop mints one. The card said
       "No statement in this issue." over exactly that, which read as a quiet month and hid the one
       fact he needed. The test account is made here and is never in the sheet, so it is not one. */
    const account = !!a.test || !!s;
    out.push({
      code: a.code, username: a.username, test: !!a.test, account, state: a.test ? a.state : undefined,
      issued: s ? s.issued : null, t: s ? s.t : null, flag: s ? s.flag : null,
      url, msg: linkMessage({ url, user: a.username }), tot: s ? totalsLine(s.t) : "",
      qr: cardQr(url),
      pwMaster: s ? s.pwMaster || null : null,
      seen: seen ? { first: seen.first || null, last: seen.last || null, opens: +seen.opens || 0, how: seen.how || null } : null,
      sent: sent ? sent.at || null : null, locked: locks.get(a.username) || null, alerts: alerts.get(a.username) || 0
    });
  }
  /* S9 9.8: the desk's own count of what waits there (`desk`, read with the heads), as it last told this site. S9 fix:
     and whether an order has moved since that reading (the `touched` mark, which every move writes), for the desk page
     may not have been open since */
  const touched = marks ? marks.touched : null;
  return { ok: true, at: sheet ? sheet.at || null : null, issue, month, accounts: out,
    /* plan version 4, part 4a: the free spare accounts as the last publish counted them, or null from a publish before it */
    spares: sheet && Number.isInteger(sheet.spares) ? sheet.spares : null,
    desk: desk ? { n: +desk.n || 0, at: desk.at || null, moved: !!(touched && desk.at && String(touched) > String(desk.at)) } : null };
}

/* A TICK IS THE SITE'S, NOT ONE BROWSER'S. The laptop sheet keeps its ticks in that
   browser's storage, so sending half the issue on the phone and half on the laptop meant two
   half-finished lists. This one is a key per account per issue, so both of his devices show the
   same.
   A TICK NO LONGER EXPIRES. It was written to lapse 61 days on,
   when a new issue came every month and started a clean list anyway. The account is one live
   document now and no new issue is sealed, so the issue key never moves and the lapse
   would only have unticked accounts he had handed over, two months after he did. A tick is kept
   until he takes it back; a new sealed issue, which does need sending again, is still a new key,
   and the publish clears the old issue's ticks when one is sealed. The rewrite that took the old
   lapse off a tick on every read of the list is gone (2.5): the store held no tick with a lapse,
   and nothing writes one. */
const SENT_KEY = (issue, u) => "sent:" + issue + ":" + u;

/* ---- MAKING AND UNMAKING THE TEST ACCOUNT ---------------------------------------------
 * The record is built here, under a key his page makes, so nothing real is behind it: a bundle of one
 * plain statement, a small price list, and the two wraps a page expects. It opens with the fixed
 * password like any account, orders like any account, and is deleted with everything it wrote:
 * its orders, its opens, its ticks and any phone it subscribed. It is marked `test`, which is how
 * every list leaves it out of a count. */
/* the test account's own statement is drawn as a customer's live document is, an h2 of Statement lines
   with its date DD Mon YYYY, never the retired table under an h1 of its own. The fixture's live document stands over it. */
export async function testStatement() {
  const day = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);   /* the Kuala Lumpur day */
  const dmy = day.slice(8) + " " + MON3[+day.slice(5, 7) - 1] + " " + day.slice(0, 4);
  /* the system's Table, as the live statement draws it (tools/make_statements.mjs) */
  const body = '<h2 class="amb-section">Test account</h2>'
    + '<p class="amb-basis">This account is for trying the page out. Nothing on it is on the book, '
    + "and nothing it orders reaches the ledger.</p>"
    + '<table class="amb-table amb-table--stack" data-lines="orders"><caption class="amb-vh">Your orders</caption><thead><tr>'
    + '<th scope="col">Date</th><th scope="col">Quantity</th><th scope="col" class="is-num">Amount</th><th scope="col">Status</th></tr></thead><tbody>'
    + '<tr data-m="' + day.slice(0, 7) + '" data-d="' + day + '" data-g="100" data-dv="0" data-b="0"><td data-label="Date">' + dmy + "</td>"
    + '<td data-label="Quantity"><span class="stm-cell"><span class="stm-q">' + markThumbHtml("salt", "md") + '<span class="amb-vh">Cube</span><span class="stm-size">1 unit</span></span></span></td>'
    + '<td data-label="Amount" class="is-num"><span class="stm-cell"><span class="stm-fig">100.00</span></span></td>'
    + '<td data-label="Status"><span class="stm-cell"><span class="amb-chip amb-chip--pos"><span class="amb-chip__dot"></span>settled</span></span></td></tr></tbody></table>';
  return { v: 1, issued: day, body };
}
function testPrices() {
  const now = new Date(), day = now.toISOString().slice(0, 10);
  return { at: now.toISOString(), week: { monday: day, sunday: day, label: "this week" }, since: day,
    products: [{ product: "salt", name: "Salt", unit: "unit", basis: "card",
      sizes: [{ q: 1, price: 120 }, { q: 2.5, price: 280 }, { q: 5, price: 540 }] }],
    soon: [] };
}
/* THE WRAPS ARE MADE ON HIS PAGE, AND THIS WORKER NEVER DERIVES ABOVE 100,000 ROUNDS.
   Both wraps take PBKDF2 at 150,000, which the production runtime refuses above 100,000 and the local one does not,
   so the tap that makes this account could break at a deploy with no red run. His page already derives at 150,000
   for every account it opens: it makes the key, wraps it under the zeros and under the master (stmt/owner.js
   testKeys), and sends the key and the wraps. The key is the one this Worker used to make itself, so it sees nothing
   new, and the master is not sent with them. Here the shape is checked, the record sealed under the key as
   before, and only the 10,000-round verifier derived. A page from before this sends {make: true} alone and is
   refused with a reason, never a throw. */
const TEST_SHAPE = { salt: 16, iv: 12, ct: 48 };
const b64Len = (s) => {
  if (typeof s !== "string" || !/^[A-Za-z0-9+/]+={0,2}$/.test(s)) return -1;
  try { return b64d(s).length; } catch (e) { return -1; }
};
const testWrap = (w) => (w && typeof w === "object" && w.v === 2 && Object.keys(TEST_SHAPE).every((k) => b64Len(w[k]) === TEST_SHAPE[k])
  ? { v: 2, salt: w.salt, iv: w.iv, ct: w.ct } : null);
const TEST_STALE = "This page is older than the site. Reload it and tap again.";
async function makeTest(env, body) {
  const b = body || {}, t = b.u === undefined ? TEST_USER : b.u;
  if (!isTest(t)) return { error: "a test account is one of " + TEST_USERS.join(", ") };
  const wrap = testWrap(b.wrap), wrapMaster = env.STMT_MASTER ? testWrap(b.wrapMaster) : null;
  if (b64Len(b.key) !== 32 || !wrap || (env.STMT_MASTER && !wrapMaster)) return { error: TEST_STALE };
  const ck = await crypto.subtle.importKey("raw", b64d(b.key), { name: "AES-GCM" }, false, ["encrypt"]);
  const sealed = async (obj) => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, ck, new TextEncoder().encode(JSON.stringify(obj)));
    return { v: 2, iv: b64e(iv), ct: b64e(new Uint8Array(ct)) };
  };
  const vsalt = crypto.getRandomValues(new Uint8Array(16));
  const vbase = await crypto.subtle.importKey("raw", new TextEncoder().encode(TEST_PASS), "PBKDF2", false, ["deriveBits"]);
  const vbits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: vsalt, iterations: 10000, hash: "SHA-256" }, vbase, 256);
  const bundle = await testStatement();
  const rec = {
    u: t, test: true, issued: bundle.issued,
    verifier: { salt: b64e(vsalt), hash: b64e(new Uint8Array(vbits)), rounds: 10000 },
    wrap, env: await sealed({ v: 1, issued: bundle.issued, statements: [] }),
    live: Object.assign({ at: new Date().toISOString() }, await sealed({ at: new Date().toISOString(), body: bundle.body })),
    prices: Object.assign({ at: new Date().toISOString(), week: testPrices().week.monday }, await sealed(testPrices()))
  };
  if (wrapMaster) rec.wrapMaster = wrapMaster;
  await env.STMT.put("u:" + t, JSON.stringify(rec));
  /* a fixture sealed for an account made before is inert, its salt not this one's; it goes, and the next publish seals one */
  await env.STMT.delete(fixKey(t));
  return rec;
}
/* both test accounts go with one tap */
async function unmakeTest(env) {
  let n = 0;
  for (const t of TEST_USERS) n += await unmakeOne(env, t);
  return n;
}
async function unmakeOne(env, t) {
  const gone = ["u:" + t, "seen:" + t, LOOKKEY(t), fixKey(t)];
  for (const pre of ["push:" + t + ":", "sent:", devPrefix(t)]) {
    let cursor;
    do {
      const page = await env.STMT.list({ prefix: pre, cursor });
      for (const k of page.keys) if (!pre.startsWith("sent:") || k.name.endsWith(":" + t)) gone.push(k.name);
      /* S3 3.2: its remembered phones and live sessions, found through their pointers */
      if (pre.startsWith("dev:")) for (const k of page.keys) {
        const at = await env.STMT.get(k.name, "json");
        if (at && /^(rem|sess|ot|ho|pk):/.test(String(at.key))) gone.push(at.key);
        if (at && at.pair) gone.push(at.pair);
        if (at && /^pk:/.test(String(at.key))) gone.push(...await pkdKeys(env, at.key));   /* Step 6: its devices' wraps */
      }
      cursor = page.list_complete ? null : page.cursor;
    } while (cursor);
  }
  for (const k of gone) await env.STMT.delete(k);
  /* S10: and its orders, claims and thread, in the order book where they live */
  return gone.length + await dropOrders(env, t);
}

/* S3 FIX: SIGN OUT EVERYWHERE, fold 9.4's server half, shipped with the sign-in that no longer ages out
   (3.4 to 3.6), which is what it answers: a forwarded link, a lost or sold phone. Every pointer under the account names
   a remembered phone or a session, and each goes with its pointer; so do the account's push records, since a phone
   signed out stops waking. A phone remembered before pointers and not opened since has none, and ends thirty
   days from its tick (handleRemember). Returns how many phones and sessions it ended. */
/* S9 9.4: AN ACCOUNT'S PHONES AND COMPUTERS, and signing them out. Every pointer under dev:<username>: names what it
   points at (stmt/signin.js): a remembered phone (rem:) or a session (sess:), each a device, named in the site's own
   words when it opened; an unopened sign-in link (ot:) or hand-over (ho:, its code's record beside it as `pair`). A
   remembered phone names the session it opened (`sess`), so the phone is one device and not two. Nothing here is an
   address, and nothing reads or rewrites the account's own u: record, which the publish owns. */
async function pointersOf(env, u) {
  const out = [], pre = devPrefix(u);
  let cursor;
  do {
    const page = await env.STMT.list({ prefix: pre, cursor });
    for (const k of page.keys) {
      const p = await env.STMT.get(k.name, "json");
      if (p && typeof p.key === "string") out.push(Object.assign({}, p, { name: k.name, id: k.name.slice(pre.length) }));
      else await env.STMT.delete(k.name);
    }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  return out;
}
/* the sessions a remembered phone opened: the newest (`sess`) and the ones before it (`was`) */
const opened = (p) => /^(rem|pk):/.test(p.key) ? [p.sess].concat(Array.isArray(p.was) ? p.was : []).filter((x) => typeof x === "string") : [];
function devicesIn(ptrs) {
  const held = new Set([].concat(...ptrs.map(opened)));
  return ptrs.filter((p) => /^(rem|sess|pk):/.test(p.key) && !held.has(p.key))
    .sort((a, b) => String(b.last || b.at || "").localeCompare(String(a.last || a.at || "")));
}
/* Step 6: a passkey is listed as a device kept, and says so (`passkey`, on a passkey's row alone) */
const deviceOut = (p) => Object.assign({ label: p.label || null, kind: p.kind || null, at: p.at || null, last: p.last || p.at || null, kept: /^(rem|pk):/.test(p.key) },
  /^pk:/.test(p.key) ? { passkey: true } : {});
/* the device wraps filed under a passkey (Step 6), which end with it */
async function pkdKeys(env, key) {
  const out = []; let cursor;
  do {
    const page = await env.STMT.list({ prefix: pkdPrefix(key), cursor });
    for (const k of page.keys) out.push(k.name);
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  return out;
}
/* one device ended: its credential, the sessions a remembered phone opened, and the pointers to all of them; and, since
   an S9 fix, the alerts filed from it (a push record names its session and the phone holding it), so a phone signed out
   by its own row stops waking. Returns how many alerts it stopped. */
async function endDevice(env, u, p) {
  await env.STMT.delete(p.key);
  if (/^pk:/.test(p.key)) for (const k of await pkdKeys(env, p.key)) await env.STMT.delete(k);
  for (const s of opened(p)) { await env.STMT.delete(s); await unpoint(env, u, s); }
  await env.STMT.delete(p.name);
  const mine = [p.key].concat(opened(p));
  let n = 0, cursor;
  do {
    const page = await env.STMT.list({ prefix: "push:" + u + ":", cursor });
    for (const k of page.keys) {
      const r = await env.STMT.get(k.name, "json");
      if (r && (mine.includes(r.dev) || mine.includes(r.sess))) { await env.STMT.delete(k.name); n++; }
    }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  return n;
}
/* the account's push records, all but the one a phone keeping its sign-in names */
async function dropPhones(env, u, keepId) {
  let n = 0, cursor;
  do {
    const page = await env.STMT.list({ prefix: "push:" + u + ":", cursor });
    for (const k of page.keys) if (!keepId || k.name !== "push:" + u + ":" + keepId) { await env.STMT.delete(k.name); n++; }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  return n;
}
/* S3 FIX, and S9 9.4: SIGN OUT EVERYWHERE, the answer to a forwarded link or a lost phone. Every device on
   the account is ended, every link and code not yet opened is burnt, and every phone stops taking its alerts, since a
   phone signed out stops waking. `keep` spares the one link his own page made as the account opened and has not
   sent, named by its token's hash, so Send still works after. A phone remembered before pointers and not opened since
   has none, and ends thirty days from its tick (handleRemember). Returns how many devices, links and phones it ended. */
async function signOutEverywhere(env, u, keep) {
  const ptrs = await pointersOf(env, u), devs = devicesIn(ptrs);
  let links = 0, phones = 0;
  /* a link or a code nobody has opened is spent where that is decided as well, so a copy of KV that has not caught up opens nothing after this */
  await Promise.all(ptrs.filter((p) => /^(ot|ho):/.test(p.key) && !(keep && p.key === "ot:" + keep && !p.out)).map((p) => spendUnused(env, p.key)));
  for (const p of ptrs) {
    /* S9 fix: a device ends as his one-device Sign out ends it, a remembered phone taking the sessions it names, whose
       own pointers may be missing (written best effort, or not yet in the list) */
    if (/^(rem|sess|pk):/.test(p.key)) { phones += await endDevice(env, u, p); continue; }
    if (keep && p.key === "ot:" + keep && !p.out) continue;
    /* S9 fix: counted only when it has left a page (`out`, POST /all/out) or is a code, which is shown; a link made as an
       account opened and never sent is burnt uncounted, so the answer names what somebody may hold */
    const live = await env.STMT.get(p.key, "json");
    if (live && !live.spent && (p.out || /^ho:/.test(p.key))) links++;
    await env.STMT.delete(p.key);
    if (/^adm:/.test(p.key)) await env.STMT.delete(admLive(p.key));   /* an admin key goes with its liveness */
    if (p.pair) await env.STMT.delete(p.pair);
    await env.STMT.delete(p.name);
  }
  phones += await dropPhones(env, u, null);
  return { devices: devs.length, links, phones, ended: devs.length + links + phones };
}

/* THE SHUT PAGE. A guest or join link, no longer issued,
   answers it, as an unknown, malformed or withdrawn id does: ONE STYLED PAGE with the same words for all, not the site's bare
   "Not found", which leaves a stranger holding a link with nothing to do. */
const guestHtml = (html, nonce, status) => new Response(html, {
  status,
  headers: Object.assign({
    "content-type": "text/html; charset=utf-8",
    /* script-src 'none' OUTRIGHT, not a nonce: this page is numbers and there is nothing for a
       script to do, so the strongest thing that can be said about it is free to say. */
    "content-security-policy":
      "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; "
      + "img-src 'self' data:; style-src 'nonce-" + nonce + "'; script-src 'none'"
  }, HEADERS)
});
const guestNonce = () => b64e(crypto.getRandomValues(new Uint8Array(16))).replace(/[^A-Za-z0-9]/g, "");
const shut = () => { const n = guestNonce(); return guestHtml(shutPage(n), n, 404); };
/* the same frame and the same policy for the site's 404, which says one thing and echoes nothing of the path or the query */
const lost = () => { const n = guestNonce(); return guestHtml(notFoundPage(n), n, 404); };
/* THE TEST SURFACE'S CUSTOMER ROADS: the customer's own routes, run as they run for a customer, on a test
   account's session alone (a real customer's is refused) and only the ones a test account's page needs: no push, passkey, remembered
   phone, hand-over, devices, sign out everywhere or slip. Sign-in takes a test account's username and nothing else. */
const TEST_C = /^\/(open|logout|account|account\/stamp|orders|pools|thread|pay\/accounts|bulletin|hours|orders\/[0-9]{14}-[a-z0-9]{1,8}(\/[a-z]+)?|pools\/p[0-9]{14}-[a-z0-9]{1,8}\/join)$/;
async function testCustomer(request, env, ctx, url, q, m) {
  if (!TEST_C.test(q)) return notFound();
  if (q === "/open") {
    let b = null;
    try { b = await request.clone().json(); } catch (e) { b = null; }
    if (!b || !isTest(normUser(b.u)) || b.master !== undefined) return json({ ok: false, error: "Only a test account signs in here." }, 403);
  } else if (!["/logout", "/bulletin", "/hours"].includes(q) && !isTest(await sessionUser(request, env)))
    return json({ ok: false, error: "Only a test account's session is taken here." }, 403);
  const inner = new Request(url.origin + q + url.search, request);
  TEST_REQ.add(inner);
  return worker.fetch(inner, env, ctx);
}

const worker = {
  async fetch(request, env, ctx) {
    /* MAINTENANCE_UNTIL is the complete block; HIS SWITCH is not (stmt/maintenance.js): it is read for every request the machine
       routes do not carry, never for the test surface's own roads, and marks the request (MAINT_SW) for the roads that open an account or write
       for a customer, and for the door's notice. A switch that cannot be read is read as on for a minute (switchOf). */
    const held = TEST_REQ.has(request) ? null : maintenance(request, env);
    if (held) return held;
    const swUntil = !TEST_REQ.has(request) && !exempt(request) ? await switchOf(env) : 0;
    if (swUntil) MAINT_SW.set(request, swUntil);
    const url = new URL(request.url);
    const p = (url.pathname.replace(/\/+$/, "") || "/");
    const m = request.method;

    if (p === "/hours") {
      if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      try { return json(await publicHours(env)); }
      catch (e) { return json({ ok: false, error: "operating hours are unavailable" }, 503); }
    }

    /* Generated per request so the inline style and script carry a nonce rather than needing
       'unsafe-inline'. One builder for the customer's door and the owner's. The owner's page alone
       adds blob: to img-src: it draws a decrypted payment slip as a blob: URL (stmt/owner.js), which
       the self-only policy refused. Both pages add media-src data:: a voice note plays as a
       data: sound, never blob:, so nothing else in either policy moved. */
    /* `test` (the test surface): the page under /all/test, framed by its own shell on this origin alone, so frame-ancestors is 'self' */
    const pageResponse = async (user, owner, test) => {
      const nonce = b64e(crypto.getRandomValues(new Uint8Array(16))).replace(/[^A-Za-z0-9]/g, "");
      /* under his switch the door carries the notice, with when it is back (the maintenance page's own words) */
      const mu = MAINT_SW.get(request);
      return new Response(landingPage(user, nonce, owner, await readBulletin(env), test, mu && !owner ? backWords(mu, Date.now()) : ""), {
        headers: Object.assign({
          "content-type": "text/html; charset=utf-8",
          "content-security-policy":
            "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors " + (test ? "'self'" : "'none'") + "; "
            + "img-src 'self' data:" + (owner ? " blob:" : "") + "; media-src data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; "
            + "style-src 'nonce-" + nonce + "'; script-src 'nonce-" + nonce + "'"
        }, HEADERS)
      });
    };

    /* THE GUEST AND JOIN LINKS ARE GONE. A link already
       handed out answers the one shut page, as a withdrawn one always did; nothing is read or written for it */
    if (p.startsWith("/g/") || p.startsWith("/j/")) return shut();

    /* the test surface's short address: a redirect to /all/test and nothing more, so it serves nothing outside /all's gate */
    if (p === "/test") return new Response(null, { status: 302, headers: Object.assign({ location: "/all/test" }, HEADERS) });
    /* the master account: the page, the account list, and the links, all behind one check */
    if (p === "/all" || p.startsWith("/all/")) {
      if (!env.STMT) return json({ ok: false, error: "no KV binding" }, 500);
      const who = await identity(request, env);
      /* with ADMIN_DOOR on, the owner's Counter account is the second key, on every road under /all:
         its sign-in's key in this browser's cookie, filed as a hash and naming a tier 1 account. Access alone opens nothing. */
      const door = doorOn(env) ? await adminDoor(request, env) : null;
      const passed = isAdminIdentity(who) && (!doorOn(env) || !!door);
      if (p === "/all") {
        if (m !== "GET" && m !== "HEAD") return json({ ok: false, error: "method not allowed" }, 405);
        /* Said plainly rather than answered with a 404: reaching this unauthenticated means the
           Access application is gone or misconfigured, and that is the one thing he must be told
           rather than left to guess at. Nothing is handed over either way. */
        if (!isAdminIdentity(who)) return new Response("This page is behind Cloudflare Access, and this request did not pass it.", {
          status: 401, headers: Object.assign({ "content-type": "text/plain; charset=utf-8" }, HEADERS)
        });
        /* past Access with no Counter sign-in: to the Counter's door, which comes back here once he has signed in */
        if (!passed) return new Response(null, { status: 302, headers: Object.assign({ location: url.searchParams.has("from") ? "/admin?retry=1" : "/admin" }, HEADERS) });
        /* `door` tells his page the second key is on, so it sends him back to the door on each open and after five minutes away */
        return pageResponse("", { master: String(env.STMT_MASTER || ""), accounts: await roster(env), door: doorOn(env) });
      }
      if (p === "/all/leave") {
        if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
        const key = cookieOf(request, ADMIN_COOKIE);
        if (ADMIN_KEY_RE.test(key)) {
          const k = await admKey(key), rec = await env.STMT.get(k, "json");
          await env.STMT.delete(k);
          await env.STMT.delete(admLive(k));
          if (rec && rec.u) await unpoint(env, rec.u, k);
        }
        return new Response(JSON.stringify({ ok: true }), { headers: Object.assign({ "content-type": "application/json; charset=utf-8", "set-cookie": leaveCookie() }, HEADERS) });
      }
      /* idea 6a: a call that writes names the code that acted to the Desk; a read names none */
      const writes = m !== "GET" && m !== "HEAD";
      if (!passed) return json({ ok: false, error: "Access required" }, 401);
      if (p.startsWith("/all/maker/")) return handleMaker(request, env, p, who, writes ? { by: await makerCode(env, door) } : {});
      if (p === "/all/live") return handleLiveOwner(request, env, url);
      /* face or fingerprint for names, the share a phone keeps here handed back only after a passkey's signature
         checks; nothing named or sealed is filed. One passkey: it is the owner's Counter account's own, so
         the Worker names that account (the roster's tier 1 admin code) and its passkeys, through its pointers as the Counter lists them */
      if (p.startsWith("/all/bio/")) {
        if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
        const own = {
          owner: async () => ownerOf(await env.STMT.get("roster", "json"), async (u) => adminTier(await accountRecord(env, u))),
          ids: async (u) => (await pointersOf(env, u)).filter((x) => /^pk:/.test(x.key) && typeof x.cid === "string").map((x) => x.cid)
        };
        const r = await handleAdminBio(env, p.slice("/all/bio/".length), await readJson(request), url, own);
        return json(r.body, r.status);
      }
      /* HIS PAGE KEEPS THE KEY WHILE IT IS IN VIEW. Five more minutes, never past twelve hours from the sign-in;
         with the door off there is no key to keep, and the answer is the same */
      if (p === "/all/keep") {
        if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
        if (door) {
          /* the liveness alone is filed again: the record Leave, Log out and Sign out everywhere delete is never written back */
          const ttl = keepFor(door, Date.now());
          if (ttl) await env.STMT.put(admLive(door.k), "1", { expirationTtl: ttl });
        }
        return json({ ok: true });
      }
      /* the theme chosen for Salt Admin, kept for the account the door let in, so two admins keep their own; one record where the door is off */
      if (p === "/all/look") {
        const by = door && door.u ? String(door.u) : "";
        const r = await LOOK_ENGINE.road(env.STMT, ADMLOOKKEY(by), m, () => readJson(request), by, new Date().toISOString());
        return json(r.body, r.status);
      }
      /* what was opened and tapped on Salt Admin, counted: which admin is never said */
      if (p === "/all/tally") {
        const r = await TALLY_ENGINE.road(env.TALLY, "admin", m, () => readJson(request), Date.now());
        return json(r.body, r.status);
      }
      /* THE TEST SURFACE: his alone, inside this gate, so both locks hold every road under it. Counter
         Admin's moves on the example orders, the customer's own routes on a test account's session, and Reset. */
      if (p.startsWith("/all/test/maker/")) return handleMaker(request, env, "/all/maker/" + p.slice("/all/test/maker/".length), who, Object.assign({ test: true }, writes ? { by: await makerCode(env, door) } : {}));
      if (p.startsWith("/all/test/c/")) return testCustomer(request, env, ctx, url, p.slice("/all/test/c".length), m);
      /* the two views, one landingPage each, under their base: the customer's signed in as the test account named, and Salt Admin's
         carrying no master and no account list */
      if (m === "GET" && p === "/all/test/c") {
        const tu = normUser(url.searchParams.get("u"));
        return pageResponse(isTest(tu) ? tu : "", null, { base: "/all/test/c", u: isTest(tu) ? tu : "" });
      }
      if (m === "GET" && p === "/all/test/admin") return pageResponse("", { master: "", accounts: [] }, { base: "/all/test" });
      if (p === "/all/test/reset") {
        if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
        const b = await readJson(request);
        if (!b || Object.keys(b).some((k) => !["u", "empty", "all"].includes(k)) || (b.all === true) === (b.u !== undefined))
          return json({ ok: false, error: "Name one test account, or all of them." }, 400);
        const users = b.all === true ? TEST_USERS : [b.u];
        if (!users.every(isTest) || b.empty === true && b.all === true) return json({ ok: false, error: "Only a test account is reset." }, 400);
        const done = [];
        for (const t of users) {
          const r = await exampleReset(env, t, b.empty === true);
          if (!r.ok) return json({ ok: false, error: r.error || "The reset did not complete.", code: r.code, done }, r.status || 503);
          done.push(t);
        }
        return json({ ok: true, reset: done, empty: b.empty === true });
      }
      /* the referral links, minted and revoked from inside the Access area only */
      /* HIS OWN APP. The same manifest the customer's gets, pointed at /all and named
         differently, so his home screen carries the admin page rather than a second copy of the
         customer door. It sits INSIDE the prefix, so it is gated like everything else here and an
         expired Access session refuses it exactly as it refuses the page itself.
         THE DESK'S NAME IS STILL NOWHERE (rule 5): this is the statements site's admin surface and
         is named for that, not for the ledger it reports on. */
      if (p === "/all/manifest.webmanifest") {
        if (m !== "GET" && m !== "HEAD") return json({ ok: false, error: "method not allowed" }, 405);
        /* no orientation, so a tablet or a laptop turns the app as it turns
           everything else (portrait held an installed app upright on a tablet); the colours are Ambient's dark ground, which the page
           draws since the move (#05080a was Night's), and the id is the start it always had, said, so no copy installed is taken for another */
        const own = { id: "/all", name: "Salt Admin", short_name: "Salt Admin", start_url: "/all", scope: "/all",
          display: "standalone", background_color: AMB_THEME.dark, theme_color: AMB_THEME.dark,
          icons: [{ src: "/icon-key.png", sizes: ICON_SIZE + "x" + ICON_SIZE, type: "image/png", purpose: "any maskable" }],
          /* a long press on the installed icon offers three places a banner opens, each the
             page's own address (stmt/admin-sw.js), with the app's own icon */
          shortcuts: ADMIN_SHORTCUTS.map(([name, hash]) => ({ name, short_name: name, url: "/all" + hash,
            icons: [{ src: "/icon-key.png", sizes: ICON_SIZE + "x" + ICON_SIZE, type: "image/png" }] })) };
        return new Response(JSON.stringify(own), { headers: Object.assign({}, HEADERS, {
          "content-type": "application/manifest+json; charset=utf-8", "cache-control": "no-store" }) });
      }
      /* SALT ADMIN'S OWN SERVICE WORKER AND PUSH SUBSCRIPTIONS. Inside this gate, so both locks
         hold the script and every subscription. The script may control /all alone; a subscription is filed at opush:<hash of the endpoint>, never
         push:, so no customer listing, count or Sign out everywhere reads it. */
      if (p === "/all/sw.js") {
        if (m !== "GET" && m !== "HEAD") return json({ ok: false, error: "method not allowed" }, 405);
        return new Response(ADMIN_SW_JS, { headers: Object.assign({}, HEADERS, {
          "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store", "Service-Worker-Allowed": "/all" }) });
      }
      if (p === "/all/push/subscribe" || p === "/all/push/unsubscribe" || p === "/all/push/test") {
        if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
        const b = await readJson(request);
        const ep = b && b.endpoint;
        if (typeof ep !== "string" || ep.length > 1000 || !/^https:\/\/\S+$/.test(ep)) return json({ ok: false, error: "send the subscription's https endpoint" }, 400);
        const id = await endpointId(ep);
        if (p === "/all/push/unsubscribe") { await env.STMT.delete("opush:" + id); return json({ ok: true }); }
        if (p === "/all/push/test") return json(await wakeTest(env, "opush:" + id));   /* one banner, to this phone alone */
        const keys = pushKeys(b.keys);
        if (!keys) return json({ ok: false, error: "send the subscription's two keys" }, 400);
        /* the kinds this phone turned off, which wakeOwner then never sends it */
        if (b.off !== undefined && !(Array.isArray(b.off) && b.off.length <= OWNER_KINDS.length && b.off.every((k) => OWNER_KINDS.includes(k))))
          return json({ ok: false, error: "send the kinds turned off as a list of kinds" }, 400);
        const off = b.off && b.off.length ? { off: [...new Set(b.off)] } : {};
        await env.STMT.put("opush:" + id, JSON.stringify({ endpoint: ep, keys, at: new Date().toISOString(), ...off }));
        return json({ ok: true, id });
      }
      if (p === "/all/sheet") {
        if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
        return json(await ownerSheet(env, url.origin));
      }
      /* MINT A ONE-TIME SIGN-IN LINK for one account. His page holds the content key already,
         having opened the account under the master, so it wraps that key under a token it minted
         and hands over the token and the wrap. This Worker never sees the key and never stores the
         token, only its hash; the finished words and the code are built HERE so the one copy of the
         message holds. S9 9.3: made as his page opens an account, so its share runs inside the tap; each
         opening files a record, which lapses in three days or is burnt by Sign out everywhere. */
      const sim = /^\/all\/signin\/([^/]+)$/.exec(p);
      if (sim) {
        if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
        const u = normUser(sim[1]);
        if (!u) return notFound();
        const known = (await roster(env)).some((x) => x.username === u);
        if (!known) return json({ ok: false, error: "no account on the roster has that username" }, 400);
        const b = await readJson(request);
        const tok = b && typeof b.token === "string" ? b.token : "";
        if (!(await mintSignin(env, u, tok, b && b.wrap))) return json({ ok: false, error: "send the token and the wrap" }, 400);
        /* the token goes AFTER THE #, as a hand-over's key does: a browser never sends that part, so no log holds it */
        const link = url.origin + "/s#" + tok;
        const issue = await env.STMT.get("issue");
        return json({ ok: true, url: link, msg: signInMessage({ url: link, user: u }),
          qr: QR.qrMatrix(link) });
      }
      /* S3 3.9 AND 3.13: A HAND-OVER FOR A CUSTOMER STANDING AT HIS COUNTER. His page opens the account under the
         master, wraps the content key under a key it mints, and posts { u, token, wrap }, as the Sign-in link does;
         what comes back is the code to read out and the address of the saved app's own page with the key after the
         #, drawn as a QR for their camera. The key never reaches a log: a fragment is never sent. */
      if (p === "/all/handover") {
        if (!env.STMT_HANDOVER_KEY) return noHandover();
        if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
        const b = await readJson(request);
        const u = normUser(b && b.u);
        if (!u || !(await roster(env)).some((x) => x.username === u)) return json({ ok: false, error: "no account on the roster has that username" }, 400);
        const made = await mintHandover(env, u, b.token, b.wrap, true);
        if (!made) return json({ ok: false, error: "send the key and the wrap" }, 400);
        /* S3 fix: the QR's own form, the one key a browser tab spends from its address (stmt/signin.js burnHandover) */
        const link = url.origin + "/app#qr." + made.token;
        return json(Object.assign({ ok: true, url: link, qr: QR.qrMatrix(link).map((line) => line.join("")) }, made));
      }
      /* M22: REVIEW OPENS AN ACCOUNT AS ITS OWN PAGE, READ ONLY. An account opened under
         the master has no session, because the owner does not order, so the page read no orders and
         drew "None yet." under a live order form for every account. What their page reads on a
         session, their orders and an associate's own links, is read here instead, behind the one
         Access check at the door of the prefix. Reading only: nothing under this route moves. */
      const om = /^\/all\/orders\/([^/]+)$/.exec(p);
      if (om) {
        if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
        const u = normUser(om[1]);
        if (!u) return notFound();
        const acct = await accountRecord(env, u);
        if (!acct) return notFound();
        /* S6 fix: their orders as their page is handed them, so his view nets what theirs nets; the test account's with its examples */
        const mine = await accountBook(env, u);   /* one round trip to the book for both lists */
        return json(Object.assign({ ok: true }, await withExamples(env, u, mine.orders.map(customerView), mine.claims.map(claimView))));   /* S6 6.6 */
      }
      /* S9 9.3: AN ACCOUNT'S OWN SCREEN, read as it opens: how they got in, each way in with its moment and the kind
         of device, off the account's seen: record. Reading only. */
      const acm = /^\/all\/account\/([^/]+)$/.exec(p);
      if (acm) {
        if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
        const u = normUser(acm[1]);
        if (!u) return notFound();
        const seen = await env.STMT.get(SKEY(u), "json");
        const log = (seen && Array.isArray(seen.log) ? seen.log : [])
          .map((x) => ({ how: String(x.how || ""), at: x.at || null, where: x.where || null, kind: x.kind || null }));
        /* S9 9.4: and its phones and computers, newest use first, each by its pointer's id for his Sign out */
        const devices = devicesIn(await pointersOf(env, u)).map((d) => Object.assign({ id: d.id }, deviceOut(d)));
        return json({ ok: true, log, devices });
      }
      /* the associates' report card, written by the publish and read only here */
      if (p === "/all/assoc") {
        if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
        const a = await env.STMT.get("assoc", "json");
        return json({ ok: true, at: a ? a.at || null : null, products: a ? a.products || [] : [] });
      }
      /* the test account: made and unmade with one tap, and counted nowhere */
      /* S9 fix: A LINK THAT HAS LEFT HIS PAGE, shared or copied, marked on its pointer by the token's hash: Sign out
         everywhere counts it and never spares it. A link already opened has no pointer, and is left alone. */
      if (p === "/all/out") {
        if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
        const b = await readJson(request);
        const u = normUser(b && b.u), id = b && typeof b.id === "string" && /^[0-9a-f]{64}$/.test(b.id) ? b.id : "";
        if (!u || !id) return json({ ok: false, error: "send the username and the link's hash" }, 400);
        const pk = devPrefix(u) + (await idOf("ot:" + id)), ptr = await env.STMT.get(pk, "json");
        const left = ptr ? Math.floor((Date.parse(ptr.at || "") + SIGNIN_TTL * 1000 - Date.now()) / 1000) : 0;
        if (!ptr || ptr.key !== "ot:" + id || !(left > 60)) return json({ ok: true, out: false });
        await env.STMT.put(pk, JSON.stringify(Object.assign(ptr, { out: true })), { expirationTtl: left });
        return json({ ok: true, out: true });
      }
      /* S3 fix: Sign out everywhere, for one account */
      if (p === "/all/signout") {
        if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
        const b = await readJson(request);
        const u = normUser(b && b.u);
        if (!u) return json({ ok: false, error: "send the username" }, 400);
        /* S9 9.4: one of its devices, by the id his list carries, or everything */
        if (b.id != null) {
          const d = devicesIn(await pointersOf(env, u)).find((x) => x.id === String(b.id));
          const phones = d ? await endDevice(env, u, d) : 0;
          await liveDrop(env, u);
          return json({ ok: true, devices: d ? 1 : 0, links: 0, phones, ended: (d ? 1 : 0) + phones });
        }
        const keep = typeof b.keep === "string" && /^[0-9a-f]{64}$/.test(b.keep) ? b.keep : "";
        const out = await signOutEverywhere(env, u, keep);
        await liveDrop(env, u);
        return json(Object.assign({ ok: true }, out));
      }
      /* THE TEST SURFACE'S SHELL: the frame around the two views, and where each test account stands: not
         made (no record), made and waiting for the publish (no sealed fixture yet), or ready */
      if (p === "/all/test" && m === "GET") {
        const state = {};
        for (const t of TEST_USERS) state[t] = !(await env.STMT.get("u:" + t)) ? "none" : !(await env.STMT.get(fixKey(t))) ? "waiting" : "ready";
        const nonce = b64e(crypto.getRandomValues(new Uint8Array(16))).replace(/[^A-Za-z0-9]/g, "");
        return new Response(testShell(nonce, state), { headers: Object.assign({ "content-type": "text/html; charset=utf-8", "cache-control": "no-store",
          "content-security-policy": "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; img-src 'self' data:; "
            + "connect-src 'self'; frame-src 'self'; style-src 'nonce-" + nonce + "'; script-src 'nonce-" + nonce + "'" }, HEADERS) });
      }
      if (p === "/all/test") {
        if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
        const b = await readJson(request);
        if (!b) return json({ ok: false, error: "send JSON" }, 400);
        if (b.make === false) return json({ ok: true, made: false, removed: await unmakeTest(env) });
        const made = await makeTest(env, b);
        if (made.error) return json({ ok: false, error: made.error }, 400);
        return json({ ok: true, made: true, username: made.u, password: TEST_PASS });
      }
      /* the tick, so both his devices agree on what has gone out */
      const sm = /^\/all\/sent\/([^/]+)$/.exec(p);
      if (sm) {
        if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
        const u = normUser(sm[1]);
        const b = await readJson(request);
        if (!b) return json({ ok: false, error: "send JSON" }, 400);
        const known = (await roster(env)).some((a) => a.username === u);
        if (!u || !known) return notFound();
        const issue = await env.STMT.get("issue");
        if (!issue || String(b.issue || "") !== issue) return json({ ok: false, error: "that is not this issue; reload" }, 409);
        if (b.sent === false) { await env.STMT.delete(SENT_KEY(issue, u)); return json({ ok: true, sent: null }); }
        const at = new Date().toISOString();
        await env.STMT.put(SENT_KEY(issue, u), JSON.stringify({ at }));
        return json({ ok: true, sent: at });
      }
      return notFound();
    }

    if (p === "/open") {
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      return handleOpen(request, env);
    }
    /* THE WAY INTO SALT ADMIN IS THE COUNTER'S OWN DOOR. /admin is the Counter's page, which goes on to
       /all by itself once an admin account is signed in; /admin/enter hands a tier 1 account's session the key for this browser */
    if (p === "/admin") {
      if (m !== "GET" && m !== "HEAD") return json({ ok: false, error: "method not allowed" }, 405);
      return pageResponse("", null);
    }
    if (p === "/admin/enter") {
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      return handleAdminEnter(request, env);
    }
    /* STAFF, on a tier 2 key alone: their page, its reads and its five acts; anything else under it is not found */
    if (p === "/staff" || p.startsWith("/staff/")) return (await handleStaff(request, env, url, STAFF_KEYS)) || notFound();
    /* THE SERVICE WORKER, served as text: the site has no assets. It caches nothing and reads
       nothing; see stmt/sw.js. worker-src 'self' in the page's CSP is what lets it register. */
    if (p === "/sw.js") {
      if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return new Response(SW_JS, { headers: Object.assign({ "content-type": "application/javascript; charset=utf-8" }, HEADERS) });
    }
    /* ---- SAVED AS AN APP -------------------------------
       The site had no manifest and no icon, so adding it to a home screen gave a screenshot with
       no name. These two are the whole of it, served from the Worker because there are no assets:
       a neutral tile and a name that says what the page is and not whose it is. */
    /* S9 9.7: Salt Admin's own icon, the ring with a keyhole (his D13). Outside /all on purpose: a home screen
       fetches an icon without the Access cookie, and a ring names nothing. */
    if (p === "/icon.png" || p === "/icon-key.png") {
      if (m !== "GET" && m !== "HEAD") return json({ ok: false, error: "method not allowed" }, 405);
      const bytes = bytesOf(p, p === "/icon.png" ? ICON_PNG_B64 : ADMIN_ICON_PNG_B64);
      return new Response(bytes, { headers: Object.assign({}, HEADERS, {
        "content-type": "image/png", "cache-control": "public, max-age=86400" }) });
    }
    /* the browser tab's icons, the same two rings on a CLEAR ground. The two above are opaque tiles for a
       home screen, which draws a clear corner black; a tab has no such rule. Outside /all for the reason above. */
    if (p === "/icon-tab.png" || p === "/icon-key-tab.png") {
      if (m !== "GET" && m !== "HEAD") return json({ ok: false, error: "method not allowed" }, 405);
      const bytes = bytesOf(p, p === "/icon-tab.png" ? TAB_ICON_PNG_B64 : ADMIN_TAB_ICON_PNG_B64);
      return new Response(bytes, { headers: Object.assign({}, HEADERS, {
        "content-type": "image/png", "cache-control": "public, max-age=86400" }) });
    }
    /* Salt Admin's alerts, an icon a kind, and its mark for a phone's status bar: outside /all, as its icon is, and a drawing names nothing */
    const al = /^[/]alert-([a-z]+)[.]png$/.exec(p);
    if (al && Object.hasOwn(ALERT_ICON_B64, al[1])) {
      if (m !== "GET" && m !== "HEAD") return json({ ok: false, error: "method not allowed" }, 405);
      return new Response(bytesOf(p, ALERT_ICON_B64[al[1]]), { headers: Object.assign({}, HEADERS, {
        "content-type": "image/png", "cache-control": "public, max-age=86400" }) });
    }
    if (p === "/manifest.webmanifest") {
      if (m !== "GET" && m !== "HEAD") return json({ ok: false, error: "method not allowed" }, 405);
      const mf = {
        /* the user-facing name is SALT COUNTER. It went
           Order Salt, then The Counter on his word that it be app-worthy, and now his own name for
           it, which keeps the counter and puts the trade back in front of it. Twelve characters
           exactly, which is what iOS gives a home screen.
           THE PRODUCT WORD IS HIS TO SPEND HERE AND NOWHERE ELSE. Inside the page a product is
           still a mark and never a word; this is the app's name, the one place on the site
           where something has to be called something. What never appears is the DESK's name, Salt
           Command, which is a different rule and still holds. */
        /* S3 3.11 (his D2): the saved app starts at /app, the Counter's own page in app mode. S3 fix: `id` holds the
           identity the old start_url gave every copy installed before (the site's root), or a browser would take the
           moved start_url for a new app and stop updating those */
        /* no orientation, so a tablet or a laptop turns it; Ambient's dark ground, which the page draws (Salt Admin's says why) */
        id: "/", name: "Salt Counter", short_name: "Salt Counter", start_url: "/app", scope: "./",
        display: "standalone", background_color: AMB_THEME.dark, theme_color: AMB_THEME.dark,
        icons: [{ src: "icon.png", sizes: ICON_SIZE + "x" + ICON_SIZE, type: "image/png", purpose: "any maskable" }],
        /* a long press on the installed icon offers Order again and Messages, the two places a
           banner already opens (#again, #thread), each once they are in; the words are the table's */
        shortcuts: [["sc.again", "#again"], ["sc.thread", "#thread"]].map(([k, hash]) => ({ name: WORDS.en[k], short_name: WORDS.en[k], url: "/app" + hash,
          icons: [{ src: "/icon.png", sizes: ICON_SIZE + "x" + ICON_SIZE, type: "image/png" }] }))
      };
      return new Response(JSON.stringify(mf), { headers: Object.assign({}, HEADERS, {
        "content-type": "application/manifest+json; charset=utf-8", "cache-control": "public, max-age=86400" }) });
    }
    if (p === "/push/key") return json({ ok: true, key: env.STMT_VAPID_PUBLIC_KEY || null, configured: !!(env.STMT_VAPID_PUBLIC_KEY && env.STMT_VAPID_PRIVATE_JWK) });
    if (p === "/remember/open") {
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      return handleRemember(request, env);
    }
    /* Step 6: a passkey's challenge, and the passkey opening an account, before any session */
    if (p === "/passkey/challenge" || p === "/passkey/open") {
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      return p === "/passkey/open" ? handlePasskeyOpen(request, env) : handlePasskeyChallenge(request, env);
    }
    /* the one-time link, opened */
    if (p === "/open-link") {
      if (m !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      return handleSignin(request, env);
    }
    /* S3 3.9: the hand-over, minted on a session and opened by its key or its code */
    if (p === "/handover" || p === "/handover/open") return handleHandover(request, env, p, m);
    if (p === "/live") return handleLive(request, env, url);
    if (p === "/orders" || p.startsWith("/orders/") || p === "/push/subscribe" || p === "/remember" || p === "/logout" || p === "/account" || p === "/account/stamp" || p === "/account/look" || p === "/tally"
      || p === "/account/claim" || p === "/claims" || p === "/slip/key" || p === "/pay/accounts" || p === "/devices" || p === "/devices/signout" || p === "/push/unsubscribe" || p === "/push/test"
      || p === "/passkey/new" || p === "/passkey/save" || p === "/passkey/link" || p === "/passkey/wrap" || p === "/passkey/remove"
      || p === "/thread" || p === "/slots" || p === "/pools" || p.startsWith("/pools/") || p === "/place/search" || p === "/quote") return handleCustomer(request, env, p, m, ctx);
    /* chat step 4: this phone's own key for his photos, and one of his read back, on their session alone */
    if (p === "/photo/key" || p.startsWith("/pics/")) return handleCustomer(request, env, p, m, ctx);
    /* an associate's own links, on a session like the orders, and never under /all */
    if (p === "/desk/orders" || p === "/desk/import" || p === "/desk/unimport" || p.startsWith("/desk/orders/") || p === "/desk/bulletin" || p === "/desk/owner-wake" || p === "/desk/owner-tell" || p === "/desk/expected" || p === "/desk/quotes" || p === "/desk/calendar" || p === "/desk/waiting" || p === "/desk/claims" || p.startsWith("/desk/claims/") || p.startsWith("/desk/slips/") || p.startsWith("/desk/pins/")
      || p === "/desk/threads" || p.startsWith("/desk/threads/")) return handleDesk(request, env, p, m);
    /* the notice, in the clear, for the page's poll; anything past it is still the site's 404 */
    if (p === "/bulletin") {
      if (m !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      /* a test account, asking on its session, sees the fixture's notice while he has none of his own set */
      const bull = await readBulletin(env);
      if (!bull.lines.length && env.STMT && sessionToken(request)) {
        const ex = await exampleBulletin(env, await sessionUser(request, env));
        if (ex && Array.isArray(ex.lines)) bull.lines = ex.lines.filter((l) => typeof l === "string");
      }
      return json(Object.assign({ ok: true }, bull));
    }
    /* THE LINK SERVES THE ORDINARY DOOR, whatever the token is. The page reads the token off
       its own address and posts it; an expired or invented one lands the reader on the door rather
       than a 404, so nobody is stranded and the page is not a probe for which tokens exist. The
       difference is kept to the JSON route's one refusal.
       A LINK IS /s#<token>: what follows the # is never sent, so this Worker is asked for /s alone, whoever's link it
       is, and the log of the request holds no token.
       /s/<token> IS HOW A LINK WAS WRITTEN UNTIL 27 Dec 2026, and one already sent still opens, its token in the log of
       that one request. None lives past three days; the route stays so a dead one lands on the door. There it is the
       shape that opens the route, not the token: `SIGNIN_RE` and nothing else, so an unknown path is still a 404. */
    const sLink = p === "/s" || (p.startsWith("/s/") && SIGNIN_RE.test(p.slice(3)));
    if (sLink) {
      if (m !== "GET" && m !== "HEAD") return json({ ok: false, error: "method not allowed" }, 405);
      return pageResponse("", null);
    }
    /* S3 3.11: THE SAVED APP'S START, the Counter's own page; it knows it is the app by its own address */
    if (p === "/app") {
      if (m !== "GET" && m !== "HEAD") return json({ ok: false, error: "method not allowed" }, 405);
      return pageResponse("", null);
    }
    if (p !== "/") return notFound();
    if (m !== "GET" && m !== "HEAD") return json({ ok: false, error: "method not allowed" }, 405);

    /* The QR carries ?u=<username>; anything else in the query is ignored, and a username that
       does not parse is simply not filled in. */
    return pageResponse(normUser(url.searchParams.get("u")), null);
  },

  /* ---- THE CHASE ------------------------------
   * The first clock this Worker ever had. An advance is the book's own word for goods out ahead of
   * the money (isAdvance, as the engine reads it). EVERY HOUR FROM 08:00 TO 22:00 in Kuala Lumpur for three days from
   * the handover, then at 10:00, 14:00 and 18:00 (chaseDue)
   * (chaseSlot: the cron stays hourly and this decides), from the day after the handover, paused
   * while a claim waits and stopped when what was received is paid: toChase in stmt/orders.js. One
   * wake a slot per CUSTOMER, not per order: two unpaid advances are one person's problem and one
   * banner, in its own words, "A payment is due", and a tap opens the oldest order it is about.
   *
   * THE MARK IS THE SLOT'S HOUR ITSELF, not a timestamp to subtract from: `chased:<username>` holds
   * the hour bucket it was last woken in, so a tick that fires twice inside one hour cannot wake the
   * same person twice. It lives where the orders live, in the order book's meta, read and written in
   * one step by markChased; the next slot's hour writes over it, and every chase deletes the marks
   * older than the hour before (op chase in stmt/orderbook.js), as their KV lapse once did.
   *
   * IT IS SILENT ON FAILURE BY DESIGN, like every other push path here, so the counts are LOGGED:
   * a wake that reaches nobody and a wake that was not needed look identical from outside.
   */
  async scheduled(event, env, ctx) {
    /* counts past their days are let go, in a wait of its own and never in the way of the chase */
    ctx.waitUntil((async () => {
      try { await TALLY_ENGINE.prune(env.TALLY, Date.now()); }
      catch (e) { console.log("tally prune FAILED: " + String((e && e.message) || e)); }
    })());
    /* the door to the Book asked every hour and its answer logged as one line, so the road is known to stand before
       any order takes it (docs/plan-one-object.html M4). In a wait of its own, so a Book that does not answer never holds the measures or the
       chase; doorPing gives up after DOOR_PING_MS and never throws, and the try is the cron's rule */
    ctx.waitUntil((async () => {
      try { console.log("orders door: " + JSON.stringify(await doorPing(env))); }
      catch (e) { console.log("orders door FAILED: " + String((e && e.stack) || e)); }
    })());
    ctx.waitUntil((async () => {
      try {
        if (!env.STMT) return;
        const now = new Date(event && event.scheduledTime ? event.scheduledTime : Date.now());
        /* Counter Batch C: the confirm time, measured every hour, overnight too, in its own try BEFORE the chase's slot return,
           so a bad schedule (hoursStatus throws) never skips the chase and the chase's hours never skip the measure */
        /* AA10-KUL idea 4: his reply time first, in a try of its own, so neither measure skips the other or the chase */
        try { await fileReply(env, now); }
        catch (e) { console.log("reply time FAILED: " + String((e && e.stack) || e)); }
        try { await fileConfirm(env, now); }
        catch (e) { console.log("confirm FAILED: " + String((e && e.stack) || e)); }
        const slot = chaseSlot(now);
        if (slot === null) return;
        /* NO CUSTOMER IS WOKEN WHILE THE COUNTER IS UNDER MAINTENANCE, by his switch or MAINTENANCE_UNTIL: the chase, the
           rating ask and the reminder all open a page that is held. Nothing is marked, so the first slot after it lifts wakes as usual. A switch
           that cannot be read pauses nothing. */
        let paused = Date.parse(String(env.MAINTENANCE_UNTIL || "").trim()) > now.getTime();
        try { paused = paused || !!maintOf(await env.STMT.get(MAINT_KEY, "json"), now.getTime()); }
        catch (e) { console.log("maintenance read FAILED: " + String((e && e.stack) || e)); }
        if (paused) { console.log("chase: paused under maintenance"); return; }
        let woke = 0, held = 0, quiet = 0;
        const owing = new Set();
        for (const { u, orders } of await toChase(env, now)) {
          owing.add(u);
          /* his own test account is counted nowhere, and that includes being chased */
          if (isTest(u)) continue;
          /* V5: hourly for the first three days after the handover, then three a day (chaseDue) */
          if (!chaseDue(orders, now)) continue;
          /* S10: the mark is read and written in one step, where the orders live (markChased); S12: it is the slot's */
          if (!(await markChased(env, u, slot))) { held++; continue; }
          const r = await wakeCustomer(env, u, onSheet({ k: "due", o: orders[orders.length - 1].id }, orders[orders.length - 1]));
          if (r.sent) woke++; else quiet++;
        }
        if (woke || held || quiet) console.log("chase: " + JSON.stringify({ slot, woke, held, quiet }));
        /* F10: HOW WAS YOUR ORDER, at the same slots, two days after the last handover: each order asked once, its ask
           written on it first (markRateAsk), and one wake a customer, opening the newest order it asks about */
        let asked = 0, rateQuiet = 0;
        const rated = new Set();
        for (const { u, orders } of await toRate(env, now)) {
          /* NEVER OVER THE CHASE: a customer owed a chase this slot hears only that a payment is due, since the two
             banners share an order's tag and the later would replace it; nothing is written, so a later slot asks */
          if (isTest(u) || owing.has(u)) continue;
          const fresh = [];
          for (const o of orders) if (await markRateAsk(env, u, o.id)) fresh.push(o);
          if (!fresh.length) continue;
          const r = await wakeCustomer(env, u, onSheet({ k: "rate", o: fresh[0].id }, fresh[0]));
          rated.add(u);   /* one wake a customer a slot: the reminder passes them by */
          if (r.sent) asked++; else rateQuiet++;
        }
        if (asked || rateQuiet) console.log("rate: " + JSON.stringify({ slot, asked, quiet: rateQuiet }));
        /* PRICE BAND V3: the reminder to a late regular, once a day at 10:00 (stmt/remind.js), never over the chase */
        try {
          const rm = await sendReminders(env, now, new Set([...owing, ...rated]));
          if (rm.sent || rm.quiet || rm.held || rm.open || rm.stale || rm.unread || rm.unmarked) console.log("remind: " + JSON.stringify(rm));
        } catch (e) { console.log("remind FAILED: " + String((e && e.stack) || e)); }
      } catch (e) {
        console.log("chase FAILED: " + String((e && e.stack) || e));
      }
    })());
  }
};

/* the door of the Worker: the routes above answer, and a plain 404 asked for as a page is swapped for the styled one (an unknown path past the
   /all check is the same 404 as any other, with a nonce of its own in the page) */
export default {
  ...worker,
  async fetch(request, env, ctx) {
    let res;
    try { res = await worker.fetch(request, env, ctx); }
    catch (e) {
      /* the place that decides what is spent, and counts the wrong tries, did not answer (stmt/signins.js): nobody is let in, and they are told to try again */
      if (e instanceof SignInsOff) return refuse(Object.assign(refusal("signinOff"), { status: 503 }));
      throw e;
    }
    return PLAIN404.has(res) && /text\/html/i.test(request.headers.get("accept") || "") ? lost() : res;
  }
};
