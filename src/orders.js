/* src/orders.js: THE ORDER BOOK, SEEN FROM THE LEDGER'S SIDE.
 *
 * The orders live on the statements site, in that Worker's own store, placed by customers on a
 * session (stmt/orders.js). This Worker is the only thing that reads them for him: it holds the
 * shared key STMT_DESK_KEY and reaches the site over a SERVICE BINDING (STMT_SITE in
 * wrangler.jsonc), so the phone talks to the desk it already talks to, with the write key it
 * already holds, and the site keeps having no route to the desk, no key of the desk's and no
 * idea the desk exists. These relays remain Desk-to-Counter. The separately keyed maker
 * capability in src/maker.js is the only Counter-to-Desk writer.
 *
 * WHAT THIS ADDS TO AN ORDER IS THE CODE. The site knows a username; the book knows a code. The
 * deploy writes the map (stmt-users, username to code) into THIS Worker's store on every publish,
 * and it is joined here. The site never holds it.
 *
 * WHAT COMPLETION DOES. "Done" is the owner's word that the goods are handed over and the money
 * is in. That is a sale, and a sale reaches the book by the one road every sale takes: a queue
 * entry, drafted, approved on the phone, staged, folded, deployed. So done writes an entry into
 * the queue under its own device, one key an entry (q:orders:<at>, fold 2.1), each shaped exactly as
 * the Workbench shapes a device's queue, and the drafter drafts it on arrival. Nothing here writes a
 * row. The live statement follows the fold, which is what "an updated statement after completion"
 * means on this book.
 */
import { sendPush } from "./push.js";
import LINKS from "../engine/links.mjs";
import { boundOf, onItsWay, landedBy } from "./way.js";
import { wayBound, versionToken, snapshotWithSource, tokenFrom, BookDown, BOOK_TOKEN, askBook } from "./book-read.js";
import { readBook, bookOnce, withRefunds, draftRow, cogsFor, floorFor, heldFor, priceFor, partnerResale, bandFor, leastFor, quotedFloor, usualFor, pricingOf, stageDigest, runDrafter, settlePre, withPending, noteQueued, offerDigest, isOfferPre } from "./drafter.js";
import POSITION_ENGINE from "../engine/position.mjs";
import { admitInput, admitInputs } from "./input-admission.js";
import { makerRequestFingerprint, orderRequestId, orderOperation } from "./maker-request.js";
import PRICING_ENGINE from "../engine/pricing.mjs";
/* S1b: THE ENTRY EACH STAGE MAKES lives in engine/stages.mjs (pure); this reads, calls it, and queues. The builders stay named here for every importer. */
import { rewardCrossOf, rewardReading, loyalReading, rwdOf, withCredit, rowPaidFor, importPlan, orderlessSales, orderRow } from "../engine/stages.mjs";
import { creditFor } from "./credit.js";
import { TEST_USERS } from "../stmt/testusers.js";
import { deskHeaders } from "../stmt/wire.js";
import { byHead } from "./acting.js";
import { reasonOf, outsideBand, bandRefusal, markOf, markOk } from "../engine/oneoff.mjs";
import { expectFault } from "../engine/expect.mjs";
import { rm, chargeOf, priceOf, advanceOf, acceptEntry, siteTwins, twinCandidates, klDate, onFault, dayOf, onLive, tripOf, tripLines, floorRefusal, ackRowWanted, stageAgainst, redateWanted, jobEntry, againEntry, keyGivenBack,
  keyOnBook, handoverTap, receivedTap, cashTap, OWED_MOVED, handPaidTap, restateTap, lowerTap, pastRoom, againRoomOrder, claimRows, claimOrderFlight, claimEntry,
  stageAt, keyAfter, closedKey, ledgerKeyOf, partyOnBook, bucketFor, termsFromRow, settledFromRow, rowOut, rowFor, ridLive, rowKeyFor, holdStale } from "../engine/stages.mjs";
export { orderKeyFor, partyOnBook, ledgerKeyOf, pendingEntry, payEntry, claimEntry, handoverEntry, redateFrom, closeEntry, closedKey, cancelEntry,
  amendEntry, stageAt, advanceOf, claimOrderFlight, rowFor } from "../engine/stages.mjs";

const DEVICE = "orders";
/* ONE KEY AN ENTRY. q:orders was one blob that three roads (the minute's reconcile, a tap's
   reconcile and Accept) read, appended to and wrote back whole, so a writer holding a copy up to a minute old erased
   what another had appended, and nothing ever took a folded stage out. Each entry now has its own key, holding
   the device's shape {device, updated, queue: [entry]}, so every reader that lists the q: prefix and collapses by
   `at` reads both without a change. THE OLD BLOB IS READ, NEVER APPENDED TO: queueSale looks in it for a clash, the
   drafter prunes it, and only `node tools/drain.mjs --retire-orders-blob` deletes it, and only once it is empty. */
const OKEY = (at) => "q:" + DEVICE + ":" + at;
const BLOB = "q:" + DEVICE;
/** The queued entry of the orders device under `at`: its own key first, then the old blob; null when neither holds it
 * or neither can be read. */
async function queuedAt(env, at) {
  for (const k of [OKEY(at), BLOB]) {
    let v = null; try { v = await env.SALT_QUEUE.get(k, "json"); } catch (e) { v = null; }
    const hit = ((v && Array.isArray(v.queue) && v.queue) || []).find((e) => e && e.at === at);
    if (hit) return hit;
  }
  return null;
}
const MARK = "orders:nudged";
/* a line a customer wrote has its OWN mark. On one mark a message arriving in a quiet hour
   would be compared against the newest PLACEMENT and read as old news, and a placement would clear
   the memory of an unanswered line. Two marks, either of which wakes him. */
const SAID_MARK = "orders:said";
/* the third mark. A placement, a line and a payment each need their own, or the newest of
   them buries the other two: one mark means the second thing to happen in a minute looks old. */
const THEIRS_MARK = "orders:theirs";
/* what the last of them was, for the banner to read. It expires, because a wake is delivered in
   seconds and a line about a payment made this morning would be a lie at lunchtime. */
const NEWS_KEY = "orders:news";
/* S11 11.16: HIS WAKES NAME THE KIND OF ACT, and nothing else: never a code, a name or an amount. What
   they did is their word until he checks it, so a payment is what they SAY. The banner (public/sw.js)
   takes these as its title, and only in letters and spaces; a new order is its own title there. */
const NEWS_WORD = { pay: "A customer says they paid", cancel: "A customer cancelled", said: "A customer wrote", rate: "A customer rated an order",
  take: "A customer took your price", pass: "A customer said no to your price" };
/* the book the return leg last told the site about. A fold mints a new version and re-seeds
   the mirror, so comparing the version is one cheap read a minute and a full pass only when there
   is something new to say. It moves only when the whole pass got through. */
const TOLD_REDO = "orders:retell";   /* his newest Reject of a change: a pass already running then leaves the mark off, so the next one runs */
const TOLD_MARK = "orders:told", TOLD_SEEN = "orders:seen";   /* S5f-4: TOLD_SEEN is the revision the tie-out last saw and when (the Book as the source) */
/* A PASS SPEAKS FOR THE BOOK IT READ. With the Book as the source the token (`book@<rev>`, the Book's /revno, read first) and the book read after it
   (bookOf's version, `book@<rev>` of the same row) are equal on a quiet minute, after a tap, a void or a compaction too (the documents' own revision trails a tap, so it is never this test). They
   differ when the minute's shared book (bookOnce) was read before a tap the token names: the told mark and the tie-out then claim nothing for that revision, and the next minute runs again.
   Git's version is not compared, as before. */
const bookIsToken = (book, v) => !BOOK_TOKEN.test(String(v)) || (!!book && book.version === v);
/* set while Salt Admin holds a subscribed device (wakeAdmin); the Desk's summary reads it as adminOn */
export const ADMIN_ON = "admin:on";

function site(env, path, init) {
  if (!env.STMT_SITE || !env.STMT_DESK_KEY) return null;
  const h = Object.assign(deskHeaders(env), (init && init.headers) || {});
  return env.STMT_SITE.fetch("https://stmt" + path, Object.assign({}, init || {}, { headers: h }));
}

/* ---- WORDS THAT MAY NOT REACH A CUSTOMER'S PAGE ----------------------------------
 * The desk's name, a roster code and a level's name are never on Salt Counter. Nothing under stmt/ may
 * hold these literals, so the check lives here, on the one road his own words take to the site: the
 * bulletin. A product's name is his to spend there; the phone warns and lets him.
 * The lists below are the ones the suite pins against the book's names, and the desk's
 * siteSafe mirrors them. The five level names are gone from the engine and stay here as a guard, so a word of the old
 * ladder never reaches a customer. English only (the owner's decision).
 * A word with no Latin letter is found as a substring, \b being blind to it, and is never one character. */
export const LEVEL_WORDS = ["ambassador", "titanium", "platinum", "gold", "silver", "bronze"];
export const PRODUCT_WORDS = ["salt", "oil", "candy", "rice", "gas", "flour"];
/** Which of `words` the text holds: whole words for Latin ones, a substring for any other script. */
export function wordsIn(text, words) {
  const t = String(text || "").toLowerCase();
  return words.filter((w) => /[a-z]/.test(w) ? new RegExp("\\b" + w + "\\b").test(t) : t.includes(w));
}
export function siteWords(text) {
  const t = String(text || "");
  if (/salt\s*command/i.test(t)) return "that names the desk, which a customer's page never does";
  if (/\b[A-Z]{2}\d{1,2}-[A-Z]{2,4}(-R)?\b/.test(t)) return "that carries a roster code, which a customer's page never shows";
  if (wordsIn(t, LEVEL_WORDS).length) return "that names a level, which a customer's page never does";
  return "";
}

/** The bulletin, read or set on the site through the binding; a POST is checked line by line first. */
export async function bulletinRelay(env, method, body) {
  if (method === "POST") {
    for (const line of (body && Array.isArray(body.lines)) ? body.lines : []) {
      const why = siteWords(line);
      if (why) return { ok: false, status: 400, error: "the bulletin has a line " + why };
    }
  }
  const r = await site(env, "/desk/bulletin", method === "POST"
    ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) } : undefined);
  if (!r) return { ok: false, status: 503, error: "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)" };
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !b.ok) return { ok: false, status: r.status, error: b.error || ("the statements site answered http " + r.status) };
  return b;
}

/** THE PRICE BAND'S VERSION 3, THE WIN-BACK: at his Accept of a LAPSED regular's order, a place
 *  `habit.winBack` under their own, never under `habit.winBackFloor`, priced off the snapshot at the order's size (the engine's quoteAt, held at the
 *  Floor). A suggestion his Accept may take as its price; their card never changes. Null for anyone else, a partner, or where it would not be lower. */
export function winBackOf(pricing, code, qty, card) {
  const sp = ((pricing && pricing.byProduct) || {}).salt, owner = POSITION_ENGINE.ownerCode(code), h = sp && sp.habits && sp.habits[owner];
  const I = sp && sp.inputs, R = I && I.policy && I.policy.tierRule, H = R && R.habit;
  /* never a written-off party, never a friend's order on an associate's -R bucket */
  if (!h || h.state !== "lapsed" || h.writeOff || !H || !(+qty > 0) || (sp.partners || []).includes(owner) || POSITION_ENGINE.isBucket(code)) return null;
  /* a customer on a tier is won back on the tier under theirs, 10 a unit at 1 unit, over the same lot; one on the lowest has none under it */
  const mark = sp.lift ? sp.lift[owner] : null, tier = PRICING_ENGINE.tierAt(R, mark), lift = tier ? tier.pct : typeof mark === "number" ? mark : 0;
  const under = tier ? R.tiers.list.filter((t) => t.over < tier.over).sort((a, b) => b.over - a.over)[0] || null : null;
  if (tier && !under) return null;
  const to = tier ? under.pct : Math.max(H.winBackFloor, +(lift - H.winBack).toFixed(4));
  if (!(to < lift - 1e-9)) return null;
  let K, now, price;
  try { K = PRICING_ENGINE.costStack(I.cost); now = PRICING_ENGINE.quoteAt(+qty, K, I.policy, tier ? tier.k : lift); price = PRICING_ENGINE.quoteAt(+qty, K, I.policy, under ? under.k : to); } catch (e) { return null; }
  /* under what they would pay: the lower of the card today and what their list quoted (`card`, Accept's card0) */
  const pay = +card > 0 ? Math.min(now, +card) : now;
  if (!(price > 0) || !(now > 0) || !(price < pay - 0.004)) return null;
  return { from: lift, to, price: +(+price).toFixed(2), now: +(+pay).toFixed(2), since: h.since, gap: h.gap, ...(tier ? { rm: +(pay - price).toFixed(2) } : {}) };   /* now: what they would pay (Fable's re-check) */
}

/** Band version 2: the quotes customers were shown, shown and placed by book and size over `days` Kuala Lumpur days, read off the site
 *  through the binding. Nothing is priced from it. */
export async function quotesRelay(env, days) {
  const r = await site(env, "/desk/quotes?days=" + encodeURIComponent(days == null ? "" : days));
  if (!r) return { ok: false, status: 503, error: "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)" };
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !b.ok) return { ok: false, status: r.status, error: b.error || ("the statements site answered http " + r.status) };
  return b;
}

/** Band version 3: his calendar of marks, read off the site through the binding (Salt Admin writes it; nothing is priced from it here). */
export async function calendarRelay(env) {
  const r = await site(env, "/desk/calendar");
  if (!r) return { ok: false, status: 503, error: "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)" };
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !b.ok) return { ok: false, status: r.status, error: b.error || ("the statements site answered http " + r.status) };
  return b;
}

/** F4: the restock date of each book, relayed to the site's own store (KV `expected`); the site checks the day. A product is
 *  named by its shape alone here, the book being the desk's to validate. */
export async function expectedRelay(env, method, body) {
  const r = await site(env, "/desk/expected", method === "POST"
    ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ product: body && body.product, on: body && Object.hasOwn(body, "on") ? body.on : undefined }) } : undefined);
  if (!r) return { ok: false, status: 503, error: "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)" };
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !b.ok) return { ok: false, status: r.status, error: b.error || ("the statements site answered http " + r.status) };
  return b;
}

/* AN AMEND ID REACHES THE ORDERS AT HIS TAP, NOT AT THE NEXT PUBLISH. The Book holds the new code at once and the published map only a publish later, so
   every order of theirs read as having no sale and a tap on one named a retired code. The map is still the publish's; a username moves on from it only
   where the publish's other map (KV stmt-seal: codes, the last roster entry `fx` they hold and `voids`, how many had been taken back, in one value) names it and the
   BOOK's own list of renames carries its code on. The two maps are cached apart, so the published code must be one that list joins to the other map's. D1 only says when to ask:
   a rename approved there may have been taken back in the Book. Anything unread, or taken back since the map, is the published map as it stands. */
export async function usersMap(env) {
  const get = async (k) => { try { return await env.SALT_QUEUE.get(k, "json"); } catch { return null; } };
  const [users, seal] = await Promise.all([get("stmt-users"), get("stmt-seal")]);
  if (!users || !seal || seal.v !== 1 || !Number.isInteger(seal.fx) || !Number.isInteger(seal.voids) || !seal.accounts || !env.SALT_LEDGER) return users || {};
  const held = (u) => (Object.hasOwn(seal.accounts, u) && seal.accounts[u] && typeof seal.accounts[u].code === "string" ? seal.accounts[u].code : null);
  const near = await renamesNear(env);
  if (!near.some((r) => r.seq > seal.fx) && !(near.length && Object.keys(users).some((u) => held(u) && held(u) !== users[u]))) return users;
  const bk = await bookRenames(env);
  if (!bk || bk.voids !== seal.voids) return users;
  const later = bk.renames.filter((r) => r.seq > seal.fx), before = bk.renames.filter((r) => r.seq <= seal.fx), out = Object.assign({}, users);
  for (const u of Object.keys(users)) {
    if (!held(u)) continue;
    const path = walkRenames(held(u), later);
    if (path.includes(users[u]) || walkRenames(users[u], before).includes(held(u))) out[u] = path[path.length - 1];
  }
  return out;
}
/** Whether a rename is near enough for a map to lack it, off D1's index: [{seq, at}]. A day of committed ones too: the night's export marks a rename
 *  committed before the same run publishes the map. Unreadable is none. */
async function renamesNear(env, now = new Date()) {
  const from = "SELECT json_extract(row,'$.booked_seq') AS seq, decided_at AS at FROM draft WHERE status='approved' AND collection='rename' AND ";
  try {
    return ((await env.SALT_LEDGER.prepare(from + "committed_at IS NULL UNION ALL " + from + "committed_at > ?1").bind(new Date(now.getTime() - 86400000).toISOString()).all()).results || [])
      .filter((r) => Number.isInteger(r.seq));
  } catch { return []; }
}
/** Every rename the Book holds, in booking order, and how many of its roster entries were taken back: { renames: [{seq, at, pairs}], voids }, or null when it does not answer. */
async function bookRenames(env) {
  const a = await askBook(env.SALT_LEDGER, "events?all=1", "GET"), es = a && a.status === 200 && a.body && a.body.ok && Array.isArray(a.body.entries) ? a.body.entries.filter((e) => e && e.effects) : null;
  return es && { voids: es.filter((e) => e.voided_at).length,
    renames: es.filter((e) => !e.voided_at).sort((x, y) => x.seq - y.seq).flatMap((e) => (e.effects.renames || []).map((r) => ({ seq: e.seq, at: e.at, pairs: r.pairs || [] }))) };
}
/* the codes a code has been through, itself first, over renames in booking order */
const walkRenames = (code, renames) => {
  const path = [code];
  for (const r of renames) { const p = r.pairs.find((x) => Array.isArray(x) && x[0] === path[path.length - 1] && typeof x[1] === "string"); if (p) path.push(p[1]); }
  return path;
};

/** Every open order (or all with `all`), each with the desk code the username maps to. */
export async function listOrders(env, all) {
  const q = all ? "all=1" : "";
  const r = await site(env, "/desk/orders" + (q ? "?" + q : ""));
  if (!r) return { ok: false, error: "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)" };
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !b.ok) return { ok: false, error: b.error || ("the statements site answered http " + r.status) };
  const users = await usersMap(env);
  return { ok: true, orders: (b.orders || []).map((o) => Object.assign({ code: users[o.u] || null }, o)) };
}

/** Wave 1, item 1: the orders turned away and the pre-orders since a day, as the site cuts them (stmt/orders.js turnedCut), each
 *  with the desk code its username maps to and the username dropped. */
export async function listTurned(env, since) {
  const q = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(String(since || "")) ? "?since=" + since : "";
  const r = await site(env, "/desk/orders/turned" + q);
  if (!r) return { ok: false, error: "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)" };
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !b.ok) return { ok: false, error: b.error || ("the statements site answered http " + r.status) };
  const users = await usersMap(env);
  return { ok: true, rows: (b.rows || []).map((o) => { const c = Object.assign({ code: users[o.u] || null }, o); delete c.u; return c; }) };
}

/** S6 6.6: every claim against an account still waiting (or all with `all`), each with the desk code its username maps
 *  to. Never an order: it is read beside them and drawn on its own card. */
export async function listClaims(env, all) {
  const r = await site(env, "/desk/claims" + (all ? "?all=1" : ""));
  if (!r) return { ok: false, error: "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)" };
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !b.ok) return { ok: false, error: b.error || ("the statements site answered http " + r.status) };
  const users = await usersMap(env);
  return { ok: true, claims: (b.claims || []).map((c) => Object.assign({ code: users[c.u] || null }, c)) };
}

/** Step 7: every account's thread on the site, newest first, each with the desk code its username maps to. A test
 *  account's lives in its fixture, so it is never here. */
export async function listThreads(env, examples = false) {
  const r = await site(env, "/desk/threads" + (examples ? "?examples=1" : ""));
  if (!r) return { ok: false, error: "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)" };
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !b.ok) return { ok: false, error: b.error || ("the statements site answered http " + r.status) };
  const users = await usersMap(env);
  return { ok: true, threads: (b.threads || []).map((t) => Object.assign({ code: users[t.u] || null }, t)) };
}
/** Step 7: HIS LINE ON AN ACCOUNT'S THREAD, or his No reply needed, relayed to the site. His words go through the same lock
 *  as a line on an order (siteWords), here, where the roster is known; only a message or noReply is sent on, and with a
 *  message the id of the line it answers (chat step 2a), which carries no words of its own. */
export async function threadRelay(env, u, body, by) {
  if (!/^[a-z0-9]{4}-[a-z0-9]{4}$/.test(String(u || ""))) return { ok: false, status: 404, error: "no such account" };
  /* chat step 4: his photo carries no words: its id alone (the Counter took his sealed photo off for it and files it) and its request
     id, sent on as a line of his, which wakes them as a reply does */
  /* chat step 5: or his album, two to ten ids in their order, none twice, sent on alone beside its request id */
  /* chat step 5 (files both ways): or his PDF, its id and the bytes sealed (`doc`) beside its request id */
  /* chat step 5 (voice notes both ways): or his voice note, its id and its length in whole seconds (`aud`), never beside a PDF's size */
  if (body && (body.pic !== undefined || body.pics !== undefined)) {
    const one = body.pics === undefined, ids = one ? [body.pic] : body.pics, doc = one ? body.doc : undefined, aud = one ? body.aud : undefined;
    if (!Array.isArray(ids) || ids.length < (one ? 1 : 2) || ids.length > (one ? 1 : 10) || new Set(ids).size !== ids.length
      || ids.some((id) => typeof id !== "string" || !/^[0-9a-f]{32}$/.test(id)) || Object.keys(body).some((k) => k !== (one ? "pic" : "pics") && k !== "rid" && !(one && (k === "doc" || k === "aud")))
      || (doc !== undefined && !(Number.isInteger(doc) && doc >= 8 && doc <= 10 * 1024 * 1024 + 2 + 4 * 120))
      || (aud !== undefined && (doc !== undefined || !(Number.isInteger(aud) && aud >= 1 && aud <= 120))))
      return { ok: false, status: 400, error: "a photo goes alone, by its id" };
    const r = await site(env, "/desk/threads/" + encodeURIComponent(u), {
      method: "POST", headers: Object.assign({ "content-type": "application/json" }, byHead(by)),
      body: JSON.stringify(Object.assign(one ? { pic: body.pic } : { pics: ids.slice() }, doc !== undefined ? { doc } : {}, aud !== undefined ? { aud } : {}, body.rid !== undefined ? { rid: body.rid } : {}))
    });
    if (!r) return { ok: false, status: 503, error: "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)" };
    const b = await r.json().catch(() => ({}));
    if (!r.ok || !b.ok) return { ok: false, status: r.status, error: b.error || ("the statements site answered http " + r.status) };
    const users = await usersMap(env);
    return { ok: true, thread: Object.assign({ code: users[b.thread && b.thread.u] || null }, b.thread), push: b.push || null };
  }
  /* chat step 2b: that he has seen their lines, or his pin on their chat, carries no words: sent on alone with its id */
  if (body && (body.seen !== undefined || body.pin !== undefined)) {
    /* the Desk's own route reaches here unchecked (Fable's review L5): words beside a seen or a pin are refused, never dropped */
    if (body.ann !== undefined) return { ok: false, status: 400, error: "a seen and a pin go alone" };   /* Tell customers: an announcement too (its review's L6) */
    if (["message", "noReply", "re", "edit", "del", "react", "emoji"].some((k) => body[k] !== undefined) || (body.seen !== undefined && body.pin !== undefined))
      return { ok: false, status: 400, error: "a seen and a pin go alone" };
    const r = await site(env, "/desk/threads/" + encodeURIComponent(u), {
      method: "POST", headers: Object.assign({ "content-type": "application/json" }, byHead(by)),
      body: JSON.stringify(Object.assign(body.seen !== undefined ? { seen: body.seen, upto: body.upto } : { pin: body.pin }, body.rid !== undefined ? { rid: body.rid } : {}))
    });
    if (!r) return { ok: false, status: 503, error: "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)" };
    const b = await r.json().catch(() => ({}));
    if (!r.ok || !b.ok) return { ok: false, status: r.status, error: b.error || ("the statements site answered http " + r.status) };
    const users = await usersMap(env);
    return { ok: true, thread: Object.assign({ code: users[b.thread && b.thread.u] || null }, b.thread), push: null };
  }
  /* chat step 2c: his delete of a line of his, or his reaction on a line, carries no words: sent on alone with the line's id
     and its request id; whose line it is and its fifteen minutes are the site's book's to say */
  if (body && (body.del !== undefined || body.react !== undefined || body.emoji !== undefined)) {
    if (["message", "noReply", "re", "edit"].some((k) => body[k] !== undefined) || (body.del !== undefined) === (body.react !== undefined)
      || (body.react !== undefined) !== (body.emoji !== undefined))
      return { ok: false, status: 400, error: "a delete and a reaction go alone, a reaction with its emoji" };
    const r = await site(env, "/desk/threads/" + encodeURIComponent(u), {
      method: "POST", headers: Object.assign({ "content-type": "application/json" }, byHead(by)),
      body: JSON.stringify(Object.assign(body.del !== undefined ? { del: body.del } : { react: body.react, emoji: body.emoji }, body.rid !== undefined ? { rid: body.rid } : {}))
    });
    if (!r) return { ok: false, status: 503, error: "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)" };
    const b = await r.json().catch(() => ({}));
    if (!r.ok || !b.ok) return { ok: false, status: r.status, error: b.error || ("the statements site answered http " + r.status) };
    const users = await usersMap(env);
    return { ok: true, thread: Object.assign({ code: users[b.thread && b.thread.u] || null }, b.thread), push: null };
  }
  /* chat step 2c: his edit is a message with the line it changes; its new words go through the same lock, and it answers no line of its own */
  const edit = typeof (body && body.edit) === "string" ? body.edit : null;
  if (body && body.edit !== undefined && (edit === null || body.re !== undefined || body.noReply !== undefined))
    return { ok: false, status: 400, error: "an edit names one line of his, beside its new words" };
  /* an announcement is a message marked true, under its request id, quoting and editing nothing; the site's book
     says whether this customer has room for one, and its refusal's code comes back with it */
  const ann = !!(body && body.ann === true);
  if (body && body.ann !== undefined && (!ann || edit !== null || body.re !== undefined || body.noReply !== undefined || typeof body.message !== "string"))
    return { ok: false, status: 400, error: "an announcement is one message of his, quoting nothing" };
  const noReply = !!(body && body.noReply === true);
  const message = typeof (body && body.message) === "string" ? body.message : "";
  if (!noReply) {
    const why = siteWords(message);
    if (why) return { ok: false, status: 400, error: "that message says something " + why };
  }
  const r = await site(env, "/desk/threads/" + encodeURIComponent(u), {
    method: "POST", headers: Object.assign({ "content-type": "application/json" }, byHead(by)),
    body: JSON.stringify(Object.assign(noReply ? { noReply: true } : { message },
      body && body.rid !== undefined ? { rid: body.rid } : {}, edit !== null ? { edit } : {},
      /* chat step 2a: the line his reply answers, by its id alone; the site's book takes its words from its own thread */
      !noReply && typeof (body && body.re) === "string" ? { re: body.re } : {}, ann ? { ann: true } : {}))
  });
  if (!r) return { ok: false, status: 503, error: "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)" };
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !b.ok) return Object.assign({ ok: false, status: r.status, error: b.error || ("the statements site answered http " + r.status) },
    ann && ANN_CODES.includes(b.code) ? { code: b.code } : {});
  const users = await usersMap(env);
  return { ok: true, thread: Object.assign({ code: users[b.thread && b.thread.u] || null }, b.thread), push: b.push || null };
}
/* Tell customers: the three reasons the site's book skips a customer, the only codes an announcement's refusal carries back to Salt Admin */
export const ANN_CODES = ["annOff", "annToday", "annWeek"];

/** a delivery's exact spot as the site filed it, ciphertext sealed on the customer's phone to his slip key under
 *  the info "salt-pin v1" (stmt/pin.js), for the desk to open with the key his vault holds. Stored nowhere here. */
export async function pinRelay(env, u, id) {
  if (!/^[0-9a-f]{32}$/.test(String(id || "")) || !/^[a-z0-9-]{1,40}$/.test(String(u || ""))) return { ok: false, status: 404, error: "no such location" };
  const r = await site(env, "/desk/pins/" + encodeURIComponent(u) + "/" + id);
  if (!r) return { ok: false, status: 503, error: "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)" };
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !b.ok) return { ok: false, status: r.status === 404 ? 404 : 502, error: b.error || ("the statements site answered http " + r.status) };
  return { ok: true, pin: b.pin };
}

/** F13: a payment slip as the site filed it, ciphertext sealed on the customer's phone to his slip key, for the desk to
 *  open with the key his vault holds. The username and the id as the claim carries them; stored nowhere here. */
export async function slipRelay(env, u, id) {
  if (!/^[0-9a-f]{32}$/.test(String(id || "")) || !/^[a-z0-9-]{1,40}$/.test(String(u || ""))) return { ok: false, status: 404, error: "no such slip" };
  const r = await site(env, "/desk/slips/" + encodeURIComponent(u) + "/" + id);
  if (!r) return { ok: false, status: 503, error: "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)" };
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !b.ok) return { ok: false, status: r.status === 404 ? 404 : 502, error: b.error || ("the statements site answered http " + r.status) };
  return { ok: true, slip: b.slip };
}

/** One order, closed or open, with its code: the routes below act on an order by its id alone. */
export async function findOrder(env, id) {
  const r = await listOrders(env, true);
  if (!r.ok) return { ok: false, status: 503, error: r.error };
  const o = r.orders.find((x) => x.id === id);
  /* V5b2a: the list rides along, so Accept decides paid in advance on the orders it was found among (Fable's review) */
  return o ? { ok: true, order: o, orders: r.orders } : { ok: false, status: 404, error: "no such order" };
}

/* ---- WHAT THE CUSTOMER'S PAGE SAYS OF EACH STATE (S11 11.1) ------------------------------------
 * The card says what the customer is looking at before his yes. These are the page's own words, the state
 * chip (oWord) and the start of the sentence under it (oWhen), in stmt/page.js's CLIENT_JS: copied, because
 * they live inside a template literal the desk cannot import, and HELD TOGETHER by the suite, so the day the
 * page's words change this turns it red until it follows. Since the Counter's stage 5 (S5 5.3) they are the
 * customer's own words. Each is [chip, sentence], and where the chip reads by the mode or by whose the
 * cancellation was, [collect or theirs, sentence, deliver or his, sentence]. No figure: the card draws the figures. */
export const CUSTOMER_SEES = {
  placed: ["Placed", "Waiting for us to confirm"],
  acknowledged: ["Confirmed", "Confirmed on"],
  ready: ["Ready to collect", "Ready to collect, since", "Ready to deliver", "Ready to deliver, since"],
  done: ["Complete", "Your order is now complete"],
  declined: ["Declined", "We could not take this order"],   /* S11 11.7: his reason and "Nothing is owed" follow on the page */
  cancelled: ["Cancelled by you", "Cancelled before anything moved", "Cancelled by us", "Cancelled by us"]
};
export function toldOf(o) {
  const w = CUSTOMER_SEES[o && o.status];
  if (!w) return "";
  const end = (o.history || []).filter((x) => x && x.status === o.status).slice(-1)[0];
  const alt = o.status === "ready" ? o.mode === "deliver" : o.status === "cancelled" && !!end && end.by === "desk";
  /* their own cancellation with money paid opens on the refund, which is a figure */
  const word = w[alt ? 2 : 0], line = o.status === "cancelled" && !alt && (+o.paid || 0) > 0 ? word : w[alt ? 3 : 1];
  return "They see " + word + (line.indexOf(word) === 0 ? "" : ": " + line) + ".";   /* a sentence opening on the chip adds nothing */
}

/* ---- THE ROW BEFORE HIS YES ---------------------------
 * The order card draws the pending row an Accept would make BEFORE he taps it: drafted by the drafter,
 * against the mirror, from exactly the entry an Accept queues, and STORED NOWHERE (no draft, no queue
 * entry, no mark on the order). It is not /draft-now?dry=1, which drafts the queue; this drafts one
 * order that is on no queue. Back come the row and the drafter's own flags, the cost, margin and floor
 * the drafter reads, the customer's usual and their card, what their page says, the pricing version,
 * and the digest an Accept sends back to prove it answered this row. */
/* A WINDOW AT ACCEPT, only on a delivery that asked for none (as soon as it can, no day wanted), so no
   window goes out without their yes: theirs is never changed this version (his Q2). Its end ahead and its start at most eight
   days off; the Counter cuts it to its hours as it moves the order. Absent or empty, none. Returns { slot } or { error }. */
export const ACCEPT_SLOT_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T(00|04|08|12|16|20)$/;
export function slotOf(b, o, at) {
  const s = b && b.slot;
  if (s === undefined || s === null || s === "") return { slot: null };
  if (typeof s !== "string" || !ACCEPT_SLOT_RE.test(s)) return { error: "a time window is a day and one of the six four-hour windows", status: 400 };
  if (!o || o.mode !== "deliver") return { error: "only a delivery takes a time window", status: 400 };
  if (o.wantBy) return { error: "they chose their own day, and it stands", status: 409 };
  if (o.slot === s) return { slot: null };   /* their own window, named again: it stands as it is */
  const start = Date.parse(s.slice(0, 10) + "T00:00:00Z") + (+s.slice(11, 13) - 8) * 3600e3, now = at.getTime();
  if (!(start + 4 * 3600e3 > now) || start - now > 8 * 86400e3) return { error: "that window has passed or is more than a week off: choose another", status: 400 };
  return { slot: s, change: !!o.slot };
}
/* VERSION 2: WHAT NEEDS THEIR YES. Goods above what they placed it at, to 2 places, or a window
   other than the one they chose (Q2's window stays fixed once agreed). Never his first delivery charge (Q1), never a window
   on an order that asked for none (Q3), never a lower price. Needed, Accept is refused and the card sends it as an offer. */
export function needsYes(o, x) {
  const total = x && x.total, slot = x && x.slot;
  return (typeof total === "number" && total > (+o.total || 0) + 0.004)
    || (!!slot && !!o.slot && slot !== o.slot)
    || (x && typeof x.qty === "number" && Math.abs(x.qty - (+o.qty || 0)) > 0.0004)
    || (x && typeof x.mode === "string" && x.mode !== o.mode);
}
/* an offer for their yes (`from: "accept"`) that no longer holds the order: they said no (which cancels it), he withdrew it,
   or it lapsed. It never freezes the order: he Accepts at their terms, offers again, or Declines. The desk reads the lapse a
   minute late (ACCEPT_GRACE), so a take the Counter stamped by `until` always lands before his Accept can (Fable's review) */
const ACCEPT_GRACE = 60e3;
export const acceptClosed = (o, at) => !!(o && o.price && o.price.from === "accept" && (["passed", "withdrawn"].includes(o.price.state)
  || (o.price.state === "offered" && o.price.offer && (at || new Date()).getTime() > Date.parse(o.price.offer.until) + ACCEPT_GRACE)));
/* the window's lapse for an offer: 48 hours, or the window's start when that is at least an hour ahead and sooner, else its end */
export function acceptUntil(at, slot) {
  const t = at.getTime(), max = t + OFFER_HOURS * 3600e3;
  if (!slot) return new Date(max).toISOString();
  const start = Date.parse(slot.slice(0, 10) + "T00:00:00Z") + (+slot.slice(11, 13) - 8) * 3600e3, end = start + 4 * 3600e3;
  return new Date(start - t >= 3600e3 ? Math.min(start, max) : Math.min(end, max)).toISOString();
}
/* their card at this size: the desk's own cardQuote, carried in the pricing snapshot (tools/book.mjs), read and never worked out */
export function cardAt(pricing, code, product, qty) { return PRICING_ENGINE.cardAt(pricing, code, product, qty); }   /* the engine's */
/* `mirror`, here and below: the invocation's one reader of the mirror (bookOnce); without one, a read of its own */
/* another order's pending row, found by its own draft (queued, or waiting under Approve after his yes) and read for the day it is dated, its
   payload's date (a row offered again keeps its first), never the moment it was queued; null with no row, or one rejected (it stands aside) */
export async function pendingDay(env, x) {
  /* an older sale's order has no draft, its ack is the row's own day, so its day is the row's and no database is asked */
  if (isImported(x) && x.queued && x.queued.ack) return klDate(new Date(x.queued.ack));
  let id = x.queued && x.queued.ack;
  if (!id && env.SALT_LEDGER) { const p = await livePre(env.SALT_LEDGER, x.id, "ack"); id = p && p.entry_at; }
  if (!id) return null;
  let d = null; try { d = env.SALT_LEDGER ? await env.SALT_LEDGER.prepare("SELECT status, entry FROM draft WHERE id=?1").bind(id).first() : null; } catch (e) { d = null; }
  if (d && d.status === "rejected") return null;
  let e = null; try { e = d && d.entry ? JSON.parse(d.entry) : null; } catch (err) { e = null; }
  const typed = e && e.payload && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(String(e.payload.date || "")) ? e.payload.date : null;
  return typed || klDate(new Date(String((e && e.at) || id)));
}
/* `why` is his reason for a price outside the band, a line reasonOf read; null asks */
async function previewAck(env, o, code, delivery, now, ctx, price, mirror, why) {
  if (!env.SALT_LEDGER) return { ok: false, status: 503, error: "the desk has no ledger binding, so no row can be drafted" };
  /* the charge is the site's own rule (decideDesk): typed for a delivery, nought for a collection; Step 2: the goods at the
     price he sets on this order, when he sets one, so the row, its key and the digest are all drafted on it */
  const { agreed, entry } = acceptEntry(o, code, delivery, price, now);
  /* plan version 3 (Fable's reviews, his answer): another order of theirs rowed today under this row's key is refused here, so at Accept, with the
     way on; one equal under the fold's replay test but keyed apart is a second sale, marked so. A twin whose pending draft was rejected (he said no,
     or it was withdrawn while it waited) has no row and stands aside */
  /* Fable's re-check: each twin's pending row is found by its own draft, queued (`queued.ack`) or waiting under Approve after his yes (a live ack
     pre-approval's `entry_at`), and read for the day it is dated (its payload's date, a row offered again keeping its first), never the moment
     it was queued; a read that fails keeps the twin, the safe side */
  const rows = [];
  for (const x of twinCandidates(agreed, ctx && ctx.orders)) { const day = await pendingDay(env, x); if (day) rows.push({ order: x, day }); }
  const rowDay = dayOf(agreed, now), onToday = rowDay === klDate(now);
  const tw = siteTwins(agreed, rows, rowDay);   /* plan version 4: twins on the day the row is dated, his day of the sale included, and said so */
  const keyed = tw.key;
  if (keyed.length) return { ok: false, status: 409, twin: true, error: keyed.every((x) => ["cancelled", "declined"].includes(x.status))
    ? "an order of theirs that ended " + (onToday ? "today" : "on " + rowDay) + " keeps its row at this figure, and the book holds one row of it a day: place it at another size, or " + (onToday ? "tomorrow" : "another day")
    : "an equal order of theirs is rowed " + (onToday ? "today" : "on " + rowDay) + " at this figure, and the book keeps one row of it a day: change that order to the sum instead" };
  if (tw.fold.length) entry.payload.second = true;
  const book = await (mirror ? mirror() : readBook(env.SALT_LEDGER));
  /* fold 2.2: no snapshot is a mirror being seeded, and the drafter stands down on it; so does the card */
  if (book.version == null) return { ok: false, status: 503, error: "the mirror is being seeded: try again in a minute" };
  const product = o.product || "salt", qty = +o.qty, goods = +(+agreed.total).toFixed(2);
  /* plan version 4 (Fable's F2): HIS DAY OF THE SALE, held to the book's newest lot of it as well as the Counter's bounds, so the cost and the
     Floor read on that day are today's; and HIS END BUYER, a code on the roster who is not the associate or a resale account */
  if (onLive(o, now)) {
    /* Fable's review: and not before their own newest salt row, which the reward and loyalty walks read in the order paid */
    let theirs = null;
    if (product === "salt") for (const s of book.sales || []) if (s && POSITION_ENGINE.ownsCode(code, s.customer) && (s.product || "salt") === "salt")
      for (const d of [s.date, s.paidOn, POSITION_ENGINE.txDates(s).pOn]) if (typeof d === "string" && (!theirs || d > theirs)) theirs = d;   /* the day the walks read it paid, a Fulfilment's own (Fable's re-check) */
    const fault = onFault(o.on, klDate(now), ((cogsFor(book, product, null) || {}).basis || {}).date || null, theirs);
    if (fault) return { ok: false, status: 409, error: fault };
  }
  /* Fable's review: TWINS ON THE BOOK ITSELF, a sale typed on the Desk for that day as well as another order's row: one under this row's key is
     refused with the way on, one equal only under the fold's replay test (party, book, day, size, goods) is a second sale. Never against the
     order's own row (offered again, or already agreed) */
  if (!(ctx && ctx.again) && !o.ledgerKey) {
    const party = partyOnBook(agreed, code), mine = (book.sales || []).filter((s) => s && s.customer === party && (s.product || "salt") === product && s.date === rowDay);
    const keyTwin = mine.find((s) => POSITION_ENGINE.ovKey(s) === entry.orderKey);
    if (keyTwin) return { ok: false, status: 409, twin: true, error: "a sale of theirs on the book " + (onToday ? "today" : "on " + rowDay) + (keyTwin.rid ? ", " + keyTwin.rid + "," : "")
      + " is at this figure, and the book keeps one row of it a day: add this order to that sale instead" };
    if (mine.some((s) => +s.total === goods && +s.qty === qty)) entry.payload.second = true;
  }
  if (o.buyer !== undefined) {
    const roster = (book.state && book.state.roster) || [];
    if (!o.forFriend || typeof o.buyer !== "string" || !roster.includes(o.buyer) || POSITION_ENGINE.isBucket(o.buyer) || POSITION_ENGINE.ownerCode(o.buyer) === code)
      return { ok: false, status: 409, error: "their customer " + o.buyer + " is not a customer on the roster apart from them" };
  }
  /* plan version 3, part 3d: ONE SHEET, ONE TRIP. Its one delivery rides its first line still standing, so another line's charge is refused with
     the way on; and a line joins the trip only when every sibling's row (on the book, or pending) is dated this row's day, a trip being one day's,
     else it stands as a row of its own (its delivery nought all the same) */
  const trip = tripOf(o);
  if (trip) {
    const lines = tripLines(o, ctx && ctx.orders);
    let oneDay = !(book.sales || []).some((s) => s && s.trip === trip && !s.cancelled && s.date !== rowDay);
    for (const x of lines) if (oneDay && x.id !== o.id) { const day = await pendingDay(env, x); if (day && day !== rowDay) oneDay = false; }
    /* Fable's re-check: and the first line carries it only while it is still Placed or has a row (pending or on the book) dated this day; agreed
       on another day with its row rejected and not yet offered again, it carries nothing here, so this line takes its own charge, off the trip */
    const lead = lines[0];
    let leadHere = lead.id === o.id || lead.status === "placed";
    if (!leadHere) leadHere = (await pendingDay(env, lead)) === rowDay
      || (!!lead.ledgerKey && (book.sales || []).some((s) => s && !s.cancelled && s.date === rowDay && POSITION_ENGINE.ovKey(s) === rowKeyFor(lead, rowIndex(book.sales))));   /* item 3A: by its rid first */
    /* Fable's review: a line that cannot join the trip (its first line's row is another day's) is a delivery of its own, and its charge is taken */
    if (oneDay && leadHere && lead.id !== o.id && (+agreed.delivery || 0) > 0.004)
      return { ok: false, status: 409, error: "this sheet's one delivery rides its first order, " + lead.id.slice(-6) + ": agree this line at no delivery" };
    if (oneDay && leadHere) entry.payload.trip = trip;
  }
  const fl = floorFor(book, product, qty);
  /* ON A BOOK WITH A PRICE BAND a price he types under the Floor or over the Ceiling at this size is asked once (409,
     `outside`: by how much, and what it means in figures), and with his reason it stands as a one-off: the entry carries the mark, the drafter puts
     it on the row and says it in the flags, so the digest his yes answers holds it. A row offered again keeps the reason its rejected draft
     carried, read against the band as it stands. An offer they took is never asked (`unasked`: he was asked when he made it). A book with no band is
     asked the same way under its Floor; an order agreed at what they placed (no price typed) is not read here at all. */
  /* what a figure on this order is held to: his partner price on a partner's own order, at every size (the drafter's
     heldFor), else the Floor; an order for a friend books to his -R account and keeps the Floor. The card shows fl, the Floor, and `held` beside it.
     From the scheme's friend day an order for a friend is held to the middle price at its size (heldFor's "friend", the
     Median Price, a stated board's own price), read on the row's day */
  const held = heldFor(book, product, qty, partyOnBook(agreed, code), rowDay);
  /* Fable's whole-diff review: his order for a friend books to his -R account, which keeps the Floor, while the list it was placed
     from, or the card a new size refills it with (placedTerms), is his partner price: such goods under the Floor are read as typed, so they are
     asked once in the Floor's words and stand marked with his reason, never booked under it unasked */
  const friendUnder = price == null && !!held && goods < held.floor - 0.005 && partnerResale(book, product, partyOnBook(agreed, code));
  const typed = price != null ? price : ((ctx && ctx.again && why) || friendUnder ? goods : null);
  let out = typed != null ? outsideBand(typed, held, bandFor(book, product, qty, partyOnBook(agreed, code))) : null;
  if (out && !why) { if (!(ctx && ctx.unasked)) return bandRefusal(out, held, qty); out = null; }
  /* their yes to an offer (`unasked`: anything he typed was asked when he made it) may carry their own card, which on salt's three
     curves sits down to the -100% post, under the Floor; it is held to the lower of the two there, and a partner's own take to the lower of his
     price and the post (test/partner-held.mjs tF). Never a partner's order for a friend, whose card is the friend
     price (priceFor), never under the Floor: its take is held to that and never lowered to the post, so one taken after a costlier lot lifts it is
     refused in the friend's words with the Floor beside it, where his own take is refused in his words only while the post does not sit under his price */
  const bnd = ctx && ctx.unasked ? bandFor(book, product, qty, partyOnBook(agreed, code)) : null;
  const flHeld = held && held.held !== "friend" && bnd && Number.isFinite(bnd.low) && bnd.low < held.floor ? Object.assign({}, held, { floor: bnd.low, held: null }) : held;
  const under = out ? null : floorRefusal(price, flHeld, qty);   /* never under the floor at this size (rule 5), engine/stages.mjs */
  if (under) return under;
  if (out) entry.payload.oneOff = markOf(out, why);
  /* THEIR CREDIT, every open refund of theirs less what an unfolded Accept carries, comes off this
     order at his Accept as cash already paid, up to goods and delivery together; an order for a friend books to their bucket and spends none */
  let credit = 0;
  if (!o.forFriend) {
    try { credit = await creditFor(env, await withRefunds(env.SALT_LEDGER, book), code); }
    catch (e) { return { ok: false, status: 503, error: "their credit could not be read, so the row cannot be drafted: try again in a minute" }; }
    withCredit(entry, credit);
    credit = +(+entry.payload.credit || 0);
  }
  /* AN ORDER THAT TAKES AN ASSOCIATE OVER THE NEXT REWARD says so at Accept, once paid: the verdict on the walk's paid progress at
     landed cost, stamped on the entry with the step it is promised at, which the drafter puts on the Pending row and the digest names */
  const priced0 = product === "salt" ? cogsFor(book, product, agreed.date || null) : { cost: null };
  /* AND ONE THAT TAKES A CUSTOMER TO THEIR NEXT LOYALTY UNIT, at or above their card for the size and not paused today: the same word,
     the row marked rwdLoyal, which both digests name as part of the row */
  /* their own price is the lower of the card today and the total their sealed list quoted when they placed
     it, so a market move between Place and Accept never reads their order as under their price (the loyalty unit, the associate's reward); the
     drafter stamps the same (listStamp, entry.payload.listed) */
  /* every caller names it (`ctx.listed`, null for none): what they placed at, their card at a size they did not place, or a row offered
     again's first; a caller that names none stamps none */
  const listed = product === "salt" && ctx && +ctx.listed > 0 ? +(+ctx.listed).toFixed(2) : null;
  if (listed != null) entry.payload.listed = listed;
  const today0 = new Date(now.getTime() + 8 * 36e5).toISOString().slice(0, 10), cardT = product === "salt" ? cardAt(book.pricing, code, product, qty).card : null,
    card0 = cardT != null && listed != null ? Math.min(cardT, listed) : cardT;
  /* and the day's Median at the size, read off the snapshot as the drafter stamps it, with the row's day: a partner's order
     counts toward his reward only over it (the engine's overMedian), so under it his Accept promises nothing */
  const med0 = product === "salt" ? PRICING_ENGINE.medianAt(book.pricing, "salt", qty) : null;
  /* read on the account the row books to, so an order for a friend counts at or over the Median (the engine's friendRow) */
  const rc = product === "salt" && priced0.cost != null ? rewardCrossOf(book, code, qty, goods, priced0.cost, { card: card0, today: today0, med: med0, day: rowDay, party: partyOnBook(agreed, code) }) : { cross: false };
  if (rc.cross && rc.loyal) { entry.rwd = "cross"; entry.rwdLoyal = true; }
  else if (rc.cross) { entry.rwd = "cross"; entry.rwdStep = rc.step; entry.rwdRate = rc.rate; }
  const d = draftRow(entry, book);
  if (d.skip) return { ok: false, status: 409, error: "the drafter would not draft it: " + d.skip };
  /* V5b2: PAID IN ADVANCE when what they owe at once, with this order, is over the ceiling.
     The Worker decides, from the book and the site's own orders, never the phone; the verdict rides on the entry and in
     the digest, so his yes covers it and the order is moved with it (ackOnApproval). */
  const adv = advanceOf(book, agreed, code, agreed.delivery, Object.assign({ today: new Date(now.getTime() + 8 * 36e5).toISOString().slice(0, 10) }, ctx || {}, { credit }));
  if (adv.error) return { ok: false, status: 503, error: adv.error };
  if (adv.prepay) entry.prepay = true;
  const pricing = await pricingOf(book);
  const priced = cogsFor(book, product, agreed.date || null);   /* a sale shows COGS off the latest purchase, the drafter's own basis */
  const cost = priced.cost == null ? null : { unit: priced.cost, total: +(priced.cost * qty).toFixed(2), source: priced.source };
  return Object.assign({ ok: true, stage: "ack", id: o.id, entry, row: d.row, flags: d.flags, reasoning: d.reasoning,
    quote: goods, asked: +(+o.total).toFixed(2), set: price != null, delivery: agreed.delivery, cost,
    margin: cost && goods > 0 ? { rm: +(goods - cost.total).toFixed(2), pct: +((goods - cost.total) / goods * 100).toFixed(1) } : null,
    floor: fl ? { rm: fl.floor, at: fl.at, exact: fl.exact } : null,
    /* what the goods are held to beside the Floor, his partner price on a partner's own order and else the Floor, and
       whether they sit under it: the Counter's one-tap agree reads `under` (stmt/maker.js), never a flag's words, and Salt Admin's Floor tile the figure */
    held: held ? { rm: held.floor, mark: held.held || null, under: goods < held.floor - 0.005 } : { rm: null, mark: null, under: false },
    usual: usualFor(book, d.row), told: toldOf(o), pricing, prepay: adv.prepay, owedWith: adv.owedWith, ceiling: adv.ceiling, late: adv.late || null,
    reward: product === "salt" ? rewardReading(book, code, { qty, goods, unitCost: priced0.cost, day: d.row && d.row.date, med: med0, party: partyOnBook(agreed, code) }) : null, rwd: rc.cross ? "cross" : null,
    loyal: product === "salt" ? loyalReading(book, code, { qty, goods, card: card0, today: today0 }) : null,
    winBack: product === "salt" ? winBackOf(book.pricing, code, qty, card0) : null,
    hash: await stageDigest("ack", entry, d, pricing) },
    credit > 0.004 ? { credit } : {},   /* their credit, named only when some is spent */
    entry.payload.second ? { second: true } : {},   /* plan version 3: a second sale keyed apart from an equal one today, named on the card */
    priceFor(book, product, qty, partyOnBook(agreed, code), rowDay));   /* their card, or the friend price on a partner's order for a friend */
}
/* the reason a rejected pending row carried, for the row offered again; none where its entry held no one-off mark */
const keptWhy = (d) => { const m = d && d.entry && d.entry.payload && d.entry.payload.oneOff; return markOk(m) ? m.why : null; };
/* partner-six item 1: the reason preview and Accept read alike, so their digests agree. On a row offered again the reason
   its rejected draft kept still wins; where none was kept the one he types is read, a malformed one refused as on the first Accept */
const reasonOfAgain = (again, rej, body) => (again && keptWhy(rej) ? { why: keptWhy(rej) } : reasonOf(body));
/* THEIR PRICE ON THE ROW, the `listed` previewAck stamps for listRM (the loyalty unit and an associate's reward read
   it): what they placed the order at, null for an order past the list, placed at no figure; salt's alone */
const placedOf = (o) => ((o.product || "salt") === "salt" && +o.total > 0 ? +(+o.total).toFixed(2) : null);
/* a row offered again keeps the figure its first draft was listed at, as it keeps its day and its reason: after Accept the order's own total is his
   agreed figure (`asked` holds what they placed, and at a new size the figure of the size they placed), so it was listed at his figure. A first draft
   that carried none (an order past the list, or a draft with no listed figure) keeps none, and the card today stands for their price */
/* their card at a size they did not place, on the row's day: what refills a new size and their price on its row, one reading for placedTerms and queueOffer */
function sizeCard(book, o, qty, at) {
  /* a partner's order for a friend refills at the friend price (the drafter's priceFor), never his partner price */
  const card = priceFor(book, o.product || "salt", qty, partyOnBook(o, o.code), dayOf(o, at)).card;   /* on the row's day (Opus's review) */
  return Number.isFinite(+card) && +card > 0 ? +(+card).toFixed(2) : null;
}
const keptListed = (d) => { const v = d && d.entry && d.entry.payload && d.entry.payload.listed; return typeof v === "number" && v > 0 ? +v.toFixed(2) : null; };
async function placedTerms(env, o, body, at, orders, mirror) {
  const qty = body && body.qty !== undefined ? body.qty : +o.qty;
  const mode = body && body.mode !== undefined ? body.mode : o.mode;
  if (!Number.isFinite(qty) || qty <= 0 || qty > 1000) return { error: "the size has to be a number above zero" };
  if (!["collect", "deliver"].includes(mode)) return { error: "the way is collect or deliver" };
  if (o.pool && (qty !== +o.qty || mode !== o.mode)) return { status: 409, error: "a group order keeps its size and way" };
  if (mode !== o.mode && o.sheet && (orders || []).some((x) => x.id !== o.id && x.u === o.u && x.sheet === o.sheet
    && !["cancelled", "declined"].includes(x.status))) return { status: 409, error: "a trip keeps one way across its orders" };
  const pr = priceOf(body);
  if (pr.error) return pr;
  /* a changed size with no figure typed refills the goods with THEIR price for the new size, read off the pricing
     snapshot by the engine's cardAt (the figure a new order of that size by them would get; a partner's is his own schedule, never under COGS), never worked out here (rule 5);
     no price at that size is refused, and a figure typed stands */
  let refilled = false, listed = placedOf(o);
  if (Math.abs(qty - (+o.qty || 0)) > 0.0004) {
    /* at a size they did not place, their price on the row (listRM's `listed`) is their card at that size, whether he refills it or types
       his own figure: otherwise a figure he typed under their card would be read as their price */
    listed = sizeCard(await (mirror ? mirror() : readBook(env.SALT_LEDGER)), o, qty, at);
    if (pr.price == null) {
      if (listed == null) return { error: "type your price for the goods first" };
      pr.price = listed; refilled = true;
    }
  }
  const delivery = mode === "deliver" ? chargeOf(body) : 0;
  if (mode === "deliver" && delivery == null) return { error: "choose the delivery charge first" };
  const goods = pr.price == null ? o.total : pr.price, resized = Math.abs(qty - (+o.qty || 0)) > 0.0004;
  /* the order's own total stays what they placed it at (previewAck reads it as the figure asked and listed) unless the size changed, when the refilled goods stand for it */
  const next = Object.assign({}, o, { qty, mode, total: resized ? goods : o.total, delivery });
  const win = slotOf(body, next, at);
  if (win.error) return win;
  next.slot = mode === "collect" ? null : (win.slot || o.slot || null);
  next.slotSpan = next.slot === o.slot ? (o.slotSpan || null) : null;
  if (mode === "collect") next.wantBy = "";
  /* a refilled price is THEIR card, not a figure he typed (`refilled`): the Accept roads pass `typedOf(terms)`, so it is never read against
     the band (on salt's three curves a deep discount sits under the Floor by his decision) and rides as the order's own total; an offer still carries it */
  return { order: next, price: pr.price, refilled, goods, delivery, slot: win.slot, qty, mode, listed };
}
/** the figure he typed on these terms, null for none or for their own card refilled at a new size */
function typedOf(terms) {
  return terms && !terms.refilled ? terms.price : null;
}
/** POST /orders/<id>/preview {delivery}: the pending row an Accept would make now. Stores nothing. */
export async function previewOrder(env, id, body, now) {
  const f = await findOrder(env, id);
  if (!f.ok) return f;
  const o = f.order;
  if (!o.code) return { ok: false, status: 409, error: "no desk code is mapped to this account yet: publish the statements again" };
  const rej = o.status !== "placed" && ROWED_ON_SITE.includes(o.status) ? await rejectedOf(env.SALT_LEDGER, id, "ack") : null, again = !!rej;
  if (o.status !== "placed" && !again) return { ok: false, status: 409, error: "this order is " + o.status + ", so its pending row is not Accept's to make" };
  /* offered again (11.13), the charge and the goods are the ones already on the order: the customer was told them */
  const pr = again ? { price: null } : priceOf(body);
  if (pr.error) return { ok: false, status: 400, error: pr.error };
  const ro = reasonOfAgain(again, rej, body);
  if (ro.error) return { ok: false, status: 400, error: ro.error };
  const at = now || new Date();
  const kept = tookOffer(o) ? await livePre(env.SALT_LEDGER, id, "ack") : null, stuck = takeStuck(o, kept, at);
  const terms = again ? { order: o, price: null, delivery: +o.delivery || 0, slot: null, qty: +o.qty, mode: o.mode }
    : stuck ? await stuckTerms(env, o, kept, body, at, undefined) : await placedTerms(env, o, body, at, f.orders, undefined);
  if (terms.error) return { ok: false, status: terms.status || 400, error: terms.error };
  if (terms.why && !ro.why) ro.why = terms.why;   /* a taken offer's own reason, kept with its yes */
  const p = await previewAck(env, terms.order, o.code, terms.delivery, at, { orders: f.orders, again, listed: again ? keptListed(rej) : terms.listed }, typedOf(terms), undefined, ro.why);
  if (!p.ok) return p;
  /* on an order whose price they asked for, the digest his Offer sends back is the offer's own,
     on the row's figures and flags (offerDigest), and the ask rides along for the card: their own figure, if they gave one */
  /* version 2: and on any placed order, since a raise or a changed window goes to them as an offer */
  if (o.status === "placed") Object.assign(p, { offerHash: await offerDigest(p.entry, { collection: "sales", row: p.row, flags: p.flags }),
    terms: { qty: terms.order.qty, mode: terms.order.mode, delivery: terms.delivery, total: terms.goods, slot: terms.order.slot, slotSpan: terms.order.slotSpan || null },
    needsYes: needsYes(o, { total: terms.goods, slot: terms.order.slot !== o.slot ? terms.order.slot : null, qty: terms.order.qty, mode: terms.order.mode }) },
    o.price && o.price.from !== "accept" ? { ask: { state: o.price.state, proposed: typeof o.price.proposed === "number" ? o.price.proposed : null } } : {});
  delete p.entry;   /* what Accept will queue is Accept's to build again; the card holds the digest */
  if (stuck) Object.assign(p, { taken: true, needsYes: false, winBack: null });   /* they said yes to these terms: nothing is asked of them again */
  return Object.assign(p, { again, chargeChosen: again || terms.order.mode !== "deliver" || terms.delivery != null });
}

/* ---- ACCEPT: HIS YES IS THE ROW'S APPROVAL, ONLY ON AN EXACT MATCH (S11 11.11, his decision D6) --------
 * Accept answers a preview. It drafts the pending row again from the order as it stands and refuses if the
 * digest is not the one the card drew, so what he looked at is what he said yes to. Then it records the yes
 * (a pre-approval, migrations/0011), queues the entry ITSELF, and runs the drafter, which approves the row
 * where it drafts it only if the real draft equals the preview in every field, every flag and the pricing
 * version. ONLY THEN IS THE ORDER MOVED ON THE SITE (ackOnApproval), so the customer is told Acknowledged
 * about a row the book will carry. Anything different waits under Approve, marked, and the order stays
 * Placed; approving it there moves the order then. The reconcile is still the one road for every stage the
 * SITE makes; this is the one it cannot make, because the row has to exist before the order moves. */
const livePre = async (db, orderId, stage) => {
  try { return await db.prepare("SELECT * FROM preapproval WHERE order_id=?1 AND stage=?2 AND status IN ('waiting','differs','applied') ORDER BY at DESC").bind(orderId, stage).first(); }
  catch (e) { return null; }
};
/* THEY TOOK HIS OFFER AND NO ROW OF IT IS ON ITS WAY. The book refused its row (a costlier lot since the offer, a twin that day) with his yes waiting
   and tried again every minute, or with no yes on file, or he rejected the row under Approve. Accept, Offer and Withdraw all answered that a row was
   drafted, so Decline was the order's one way on. His Accept takes it now, at the terms they took and no others (stuckTerms), a price outside the band
   asked with his reason as any he types is. Never while the take may still be queueing its row: only once the order says it waits, or two minutes on */
const TAKE_MS = 120e3;
const tookOffer = (o) => !!(o && o.status === "placed" && o.price && o.price.state === "taken" && o.price.offer);
const noRowYet = (live) => !live || (isOfferPre(live) && live.status === "waiting" && !live.entry);
export const takeStuck = (o, live, at) => tookOffer(o) && noRowYet(live)
  && (!!(o.sync && ["waiting", "rejected"].includes(o.sync.state)) || at.getTime() - Date.parse(o.price.takenAt) > TAKE_MS);
const TAKE_STUCK = "they took your offer and the book holds no row of it: Accept it at what they took, or Decline";
async function stuckTerms(env, o, live, body, at, mirror) {
  const offer = o.price.offer;
  let shown = {}; try { shown = JSON.parse((live && live.shown) || "{}") || {}; } catch (e) { shown = {}; }
  const mine = !!shown.offer && shown.offer.id === offer.id, delivery = typeof offer.delivery === "number" ? offer.delivery : (mine && +shown.offer.delivery) || 0;
  const order = takenTerms(o, offer, delivery), b = body || {}, off = (v, x) => typeof v === "number" && Math.abs(v - x) > 0.0004;
  if (off(b.total, +offer.total) || off(b.qty, +order.qty) || off(b.delivery, delivery) || (b.mode !== undefined && b.mode !== order.mode) || (b.slot && b.slot !== order.slot))
    return { status: 409, error: "they took your offer of " + (+offer.total) + " at " + (+order.qty) + " unit: Accept it at that, or Decline" };
  const resized = Math.abs(+order.qty - (+o.qty || 0)) > 0.0004;
  const listed = mine && shown.listed !== undefined ? shown.listed : resized ? sizeCard(await (mirror ? mirror() : readBook(env.SALT_LEDGER)), o, +order.qty, at) : placedOf(o);
  return { order, price: +offer.total, goods: +offer.total, delivery, slot: null, qty: +order.qty, mode: order.mode, listed, why: mine ? shownWhy(shown) : null };
}
const preById = async (db, id) => db.prepare("SELECT * FROM preapproval WHERE id=?1").bind(id).first();
/* the book's own reason for a yes it would not book (applyPre keeps it as shown.refused), said on the order card instead of "differs" */
export const refusedOf = (pre) => { try { const r = (JSON.parse((pre && pre.shown) || "{}") || {}).refused; return typeof r === "string" && r ? r : ""; } catch (e) { return ""; } };
/* a newer yes on the same order and stage replaces one still waiting for a row the SITE makes: the newest is what he
   last said. Never one carrying its own entry (cash taken, a move offered again): each of those is a row of its own,
   and voided before it was queued it was never booked, the site already counting the cash. S6 fix: nor a claim's.
   Each claim is a row of its own and its yes answers that claim alone: a second claim's Received, given before the
   first claim's row was drafted, voided the first yes, and that row could then never be booked. */
/* `alone`, his Accept's yes, is filed only while no other yes on the order and stage is live, in the one
   statement, so two Accepts from his two devices, each past its own read, file one yes and queue one row; the other answers null and queues nothing */
const overOlder = (db, orderId, stage, at, id) => db.prepare("UPDATE preapproval SET status='void', decided_at=?1 WHERE order_id=?2 AND stage=?3 AND id<>?4 AND at<=?1 AND status='waiting' AND entry IS NULL AND json_extract(shown,'$.figures.claim') IS NULL").bind(at, orderId, stage, id).run();
/* a step that landed is never left with its yes let go meanwhile (a pass told no while a claim waited, say): the money stands on
   the Counter, so its yes waits again to be booked. One that was queued, or that the tie-out retired, stays let go: the book holds it already */
const standAgain = (db, id) => db.prepare("UPDATE preapproval SET status='waiting', decided_at=NULL WHERE id=?1 AND status='void' AND entry IS NOT NULL AND entry_at IS NULL AND json_extract(shown,'$.retired') IS NULL").bind(id).run();
async function recordPre(db, p) {
  /* a step under a request id may yet be refused, so what stands before it is let go only once it lands (stageTap, stepAgain). The id carries
     the request too: two staff who tap in the same millisecond each file a yes of their own, and the order book says which of the two moved the order */
  const rid = (p.shown && p.shown.rid) || null;
  const id = p.order_id + "|" + p.stage + "|" + p.at + (rid ? "|" + rid : "");
  if (!rid) await overOlder(db, p.order_id, p.stage, p.at, id);
  const r = await db.prepare("INSERT INTO preapproval (id,order_id,u,stage,hash,shown,entry,status,tapped_by,at) SELECT ?1,?2,?3,?4,?5,?6,?7,'waiting',?8,?9"
    + (p.alone ? " WHERE NOT EXISTS (SELECT 1 FROM preapproval WHERE order_id=?2 AND stage=?4 AND status IN ('waiting','differs','applied'))"
      : rid ? " WHERE NOT EXISTS (SELECT 1 FROM preapproval WHERE order_id=?2 AND stage=?4 AND status IN ('waiting','differs','applied') AND json_extract(shown,'$.rid')=?10)" : ""))
    .bind(...[id, p.order_id, p.u || null, p.stage, p.hash, JSON.stringify(p.shown || {}), p.entry ? JSON.stringify(p.entry) : null, p.by || null, p.at].concat(!p.alone && rid ? [rid] : [])).run();
  if (!p.alone && !rid) return id;
  /* a result that carries no count is read back by its id, so a yes filed is never answered as not filed (Fable): that one would wait for good, its row unqueued */
  const filed = r && r.meta && typeof r.meta.changes === "number" ? r.meta.changes > 0 : !!(await db.prepare("SELECT 1 FROM preapproval WHERE id=?1").bind(id).first());
  return filed ? id : null;
}
const markOrder = (env, u, id, mark) => site(env, "/desk/orders/" + encodeURIComponent(u) + "/" + encodeURIComponent(id),
  { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mark }) });

/** An approved pending row the desk queued moves its order: the row's key and moment are marked first, so no pass
 *  of the reconcile can queue a second pending row, and then the order is acknowledged with the charge it carries.
 *  Until both are done the yes is not `acked_at`, and the desk's pass tells the order again every minute (deskPass). */
/* the window his yes carries: Accept's own, or an offer's they took (version 2) */
const slotShown = (sh) => [sh && sh.slot, sh && sh.offer && sh.offer.slot].find((x) => typeof x === "string" && ACCEPT_SLOT_RE.test(x)) || null;
export async function ackOnApproval(env, pre) {
  const entry = typeof pre.entry === "string" ? JSON.parse(pre.entry) : pre.entry;
  let shown = {};
  try { shown = typeof pre.shown === "string" ? JSON.parse(pre.shown) : (pre.shown || {}); } catch (e) { shown = {}; }
  /* V4a: a yes given before the row key named the product is told in the key's shape now */
  const m = await markOrder(env, pre.u, pre.order_id, { ack: entry.at, ledgerKey: POSITION_ENGINE.ovRekey(entry.orderKey, entry.payload && entry.payload.product), sync: { state: "queued", why: "", at: new Date().toISOString() } });
  if (!m || !m.ok) return { ok: false, error: "the row is approved but its mark could not be written to the order" + (m ? " (http " + m.status + ")" : "") };
  const terms = shown.terms || (shown.offer && typeof shown.offer.mode === "string" ? shown.offer : null);
  /* an order already agreed (a row offered again) has nothing to move; one that ended meanwhile refuses the move,
     and its Cancellation then follows the approved row, as any withdrawal of an agreed order does */
  const r = shown.from !== "placed" ? { ok: true }
    : await moveOrder(env, pre.u, pre.order_id, Object.assign({ status: "acknowledged", delivery: +(entry.payload && entry.payload.delivery) || 0, prepay: entry.prepay === true },
      entry.rwd === "cross" ? { rwd: "cross" } : {},   /* the reward word his yes covered */
      +(entry.payload && entry.payload.credit) > 0.004 ? { credit: +entry.payload.credit } : {},   /* their credit, the order's own field */
      /* Step 2: the goods the row was drafted at, the site keeping what they placed it at beside it; a yes filed without a
         figure (an older entry's shape) sends none, and the order keeps its own */
      typeof entry.total === "number" && entry.total > 0 ? { total: entry.total } : {},
      terms && typeof terms.qty === "number" ? { qty: terms.qty } : {},
      terms && typeof terms.mode === "string" ? { mode: terms.mode } : {},
      /* the window he chose at Accept, from what he was shown, never a body: this runs minutes later */
      terms && Object.hasOwn(terms, "slot") ? { slot: terms.slot, slotSpan: terms.slotSpan || null }
        : slotShown(shown) ? { slot: slotShown(shown) } : {}));
  /* told once the move is made, or refused for good: the order ended, or was moved already */
  if ((r.ok || r.status === 409) && env.SALT_LEDGER)
    await env.SALT_LEDGER.prepare("UPDATE preapproval SET acked_at=?1 WHERE id=?2").bind(new Date().toISOString(), pre.id).run();
  return r;
}

/** POST /orders/<id>/accept {delivery, hash}. Returns { ok, approved, differs?, waiting?, order?, draft, drafted? }. */
export async function acceptOrder(env, id, body, by, now, mirror) {
  const at = now || new Date();
  const f = await findOrder(env, id);
  if (!f.ok) return f;
  const o = f.order, db = env.SALT_LEDGER;
  mirror = mirror || (db ? bookOnce(db) : null);
  if (!o.code) return { ok: false, status: 409, error: "no desk code is mapped to this account yet: publish the statements again" };
  if (!db) return { ok: false, status: 503, error: "the desk has no ledger binding, so no row can be drafted" };
  if (!body || typeof body.hash !== "string") return { ok: false, status: 400, error: "Accept answers a preview: send the digest the preview gave" };
  /* an order whose price they asked for is agreed only by an offer of his that they take, while the
     ask is open; after No thanks or his withdrawal it is back at its listed price and Accept is his as ever */
  const stuck = tookOffer(o) && takeStuck(o, await livePre(db, id, "ack"), at);   /* taken, and no row of it on its way: his Accept is the way on */
  if (!stuck && o.price && o.status === "placed" && ASKING.includes(o.price.state) && !acceptClosed(o, at)) return { ok: false, status: 409, error: o.price.state === "taken"
    ? "they have taken your offer: its row is drafted at it, so there is nothing to accept here"
    : o.price.from === "accept" ? "an offer is open on this order, waiting on their answer"
    : "they asked for a price on this order: send them an offer, which they take or decline" };
  /* one pending row an order: a yes already given is followed, never given twice; an offer they declined or he withdrew is
     no longer his yes, and goes here rather than at the minute's pass */
  /* a rejected pending row whose order has its row on the book by another road (s218's pair, on s219) is agreed already:
     Accept again would book a second row beside it, or follow its old yes onto the rejected one */
  if (o.status !== "placed" && ROWED_ON_SITE.includes(o.status) && await rejectedOf(db, id, "ack")) {
    const b = mirror ? await mirror().catch(() => null) : null, k = b ? rowKeyFor(o, rowIndex(b.sales)) : ledgerKeyOf(o);   /* item 3A: by its rid first */
    if (b && (b.sales || []).some((s) => !s.cancelled && POSITION_ENGINE.ovKey(s) === k)) return { ok: false, status: 409, error: "its row is on the book already, so there is nothing to accept again" };
  }
  let live = await livePre(db, id, "ack");
  if (live && isOfferPre(live) && live.status === "waiting" && !live.entry && o.price && (!ASKING.includes(o.price.state) || acceptClosed(o, at))) {
    await voidOffers(db, id, at.toISOString(), (o.price.offer || {}).id); live = await livePre(db, id, "ack");   /* a newer offer's yes stands, and refuses this Accept */
  }
  if (live && live.status === "applied") return o.status === "placed"
    ? Object.assign({ approved: true, again: true, draft: live.draft_id }, await ackOnApproval(env, live))   /* its move failed before: again */
    : { ok: true, approved: true, again: true, draft: live.draft_id, order: o };
  if (live && !(stuck && noRowYet(live))) return { ok: false, status: 409, error: live.status === "differs" ? "its row differs from what you saw and waits under Approve"
    : isOfferPre(live) ? "an offer is open on this order, waiting on their answer" : "its row is being drafted: look again in a moment" };
  const rej = o.status !== "placed" && ROWED_ON_SITE.includes(o.status) ? await rejectedOf(db, id, "ack") : null, again = !!rej;
  if (o.status !== "placed" && !again) return { ok: false, status: 409, error: "this order is " + o.status + ", so there is nothing to accept" };
  /* a rejected pending row whose order has its row on the book by another road (s218's pair, on s219) is agreed already:
     Accept again would book a second row beside it */
  const terms = again ? { order: o, price: null, delivery: +o.delivery || 0, slot: null, qty: +o.qty, mode: o.mode }
    : stuck ? await stuckTerms(env, o, live, body, at, mirror) : await placedTerms(env, o, body, at, f.orders, mirror);
  if (terms.error) return { ok: false, status: terms.status || 400, error: terms.error };
  const ro = reasonOfAgain(again, rej, body);
  if (ro.error) return { ok: false, status: 400, error: ro.error };
  if (terms.why && !ro.why) ro.why = terms.why;
  if (!again && !stuck && needsYes(o, { total: terms.goods, slot: terms.order.slot !== o.slot ? terms.order.slot : null, qty: terms.order.qty, mode: terms.order.mode }))
    return { ok: false, status: 409, needsYes: true, error: "these terms need their yes: send them an offer" };
  const pv = await previewAck(env, terms.order, o.code, terms.delivery, at, { orders: f.orders, again, listed: again ? keptListed(rej) : terms.listed }, typedOf(terms), mirror, ro.why);
  if (!pv.ok) return pv;
  const entry = pv.entry;
  delete pv.entry;
  if (pv.hash !== body.hash) return { ok: false, status: 409, differs: true, error: "the row has changed since the card drew it: look at it again before you accept", preview: pv };
  /* no reservation on a taken offer: the order book takes no offer, amendment or withdrawal on one, and recordPre lets the refused yes go in the
     same step that files this one, so a minute's pass that queued the row first refuses this Accept instead */
  if (o.status === "placed" && !stuck) {
    /* the window is named only on an order that has one, so a Counter not yet carrying windows still reserves the rest */
    const fields = ["status", "product", "qty", "total", "mode", "place", "forFriend", "wantBy"].concat(o.slot ? ["slot"] : []);
    const reserved = await moveOrder(env, o.u, id, { reserveReview: Object.fromEntries(fields.map((key) => [key, o[key] ?? null])) });
    if (!reserved.ok) return reserved;
  }
  const preId = await recordPre(db, { order_id: id, u: o.u, stage: "ack", hash: pv.hash, entry, at: at.toISOString(), by, alone: true,
    shown: { from: o.status, row: pv.row, flags: pv.flags, pricing: pv.pricing,
      terms: { qty: terms.order.qty, mode: terms.order.mode, delivery: terms.delivery, slot: terms.order.slot, slotSpan: terms.order.slotSpan || null } } });
  if (!preId) return { ok: false, status: 409, error: "its row is being drafted: look again in a moment" };   /* his other device's Accept filed first */
  await queueSale(env, entry, false, mirror);   /* which may move entry.at to a free millisecond */
  await db.prepare("UPDATE preapproval SET entry_at=?1, entry=?2 WHERE id=?3").bind(entry.at, JSON.stringify(entry), preId).run();
  /* D6: THE DRAFTER READS THE MIRROR FOR ITSELF, never the card's read above, so a mirror that moved under the tap drafts
     a row that differs from what he saw and waits under Approve (S11 11.11); the yes it tests shares the drafter's read */
  const fresh = bookOnce(db);
  const drafted = await runDrafter(env, { mirror: fresh });
  /* a pass that drafted it before the pre-approval knew its id tests it here instead, on the row as stored */
  let pre = await preById(db, preId);
  if (pre.status === "waiting") { await settlePre(db, pre, await fresh()); pre = await preById(db, preId); }
  const out = { draft: entry.at, drafted };
  if (pre.status === "applied") return Object.assign(out, { approved: true }, await ackOnApproval(env, pre));
  if (pre.status === "differs") {
    await markOrder(env, o.u, id, { sync: { state: "waiting", why: refusedOf(pre) ? "the book would not take its row (" + refusedOf(pre) + "), so it waits under Approve" : "its pending row differs from what you saw, so it waits under Approve; approving it there moves the order", at: new Date().toISOString() } });
    return Object.assign(out, { ok: true, approved: false, differs: true });
  }
  return Object.assign(out, { ok: true, approved: false, waiting: true });
}

/* ---- NEGOTIATE: HIS OFFER, THEIR ANSWER ------------------------------------------------
 * A customer may ask for a price on an order (stmt/orders.js, `ask`). He answers with an OFFER, the goods alone, typed on the
 * order card: this drafts the pending row at it exactly as Accept would (previewAck, which refuses it under the floor), and
 * records his yes as an ack pre-approval that WAITS ON THEIR ANSWER, its digest the offer's own, on the row's figures and
 * flags (offerDigest), never the pricing version. Then the site is told the figure and the moment it lapses, OFFER_HOURS on,
 * and their phone is woken. One live offer an order: a new one voids the yes before it (recordPre). Their Accept is a tap
 * on the site, which tells this Worker at once (takeOffer, through the maker bridge) and the minute's deskPass as the net:
 * the row is drafted again at the offer's figure and queued, and the drafter approves it where it lands only on an exact
 * match (D6); otherwise it waits under Approve, marked. The figure stays on that one order (`asked` keeps what it was placed
 * at); the board, a drift and a held card never move by it (rule 5). The lapse is read at the take and nowhere else. */
export const OFFER_HOURS = 48;
/* the states of an ask still open: asked, an offer of his out (lapsed or not), or one they took on its way to its row */
const ASKING = ["asked", "offered", "taken"];
/* A VOID NAMES THE ONE OFFER IT READ. A Withdraw, the minute's pass or an Accept that found an offer closed
   lets that offer's yes go, in one conditional statement, and no other: a newer offer's yes, filed between the read and the void and perhaps taken by their
   Yes already, stands, as does a yes whose row a take has queued (entry). An offer is named by its id, which the order book requires and the yes keeps */
const voidOffers = (db, id, at, offerId) => db.prepare("UPDATE preapproval SET status='void', decided_at=?1 WHERE order_id=?2 AND stage='ack' AND status='waiting' AND entry IS NULL AND json_extract(shown,'$.offer.id')=?3").bind(at, id, String(offerId || "")).run();
/** POST /orders/<id>/offer {total, delivery, hash}. Returns { ok, order, offer } or { ok: false, status, error }. */
export async function offerOrder(env, id, body, by, now) {
  const at = now || new Date();
  const f = await findOrder(env, id);
  if (!f.ok) return f;
  const o = f.order, db = env.SALT_LEDGER;
  if (!o.code) return { ok: false, status: 409, error: "no desk code is mapped to this account yet: publish the statements again" };
  if (!db) return { ok: false, status: 503, error: "the desk has no ledger binding, so no row can be drafted" };
  if (o.status !== "placed") return { ok: false, status: 409, error: "this order is " + o.status + ", so there is nothing to offer" };
  /* version 2: an order they asked no price for, or whose offer for their yes is closed, takes his Accept as an offer */
  if (!o.price || acceptClosed(o, at) || (o.price.from !== "accept" && ["passed", "withdrawn"].includes(o.price.state) && +o.total > 0))
    return acceptOffer(env, f, body, by, at);
  /* a retried Send for their yes whose first tap landed is answered with the offer it filed (Fable's review) */
  if (o.price.from === "accept" && body && typeof body.rid === "string" && o.price.offer && o.price.offer.id === body.rid) return { ok: true, again: true, order: o, offer: o.price.offer };
  if (tookOffer(o) && takeStuck(o, await livePre(db, id, "ack"), at)) return { ok: false, status: 409, error: TAKE_STUCK };
  if (o.price.from === "accept") return { ok: false, status: 409, error: o.price.state === "taken" ? "they have said yes already: its row is drafted at it" : "an offer is open on this order, waiting on their answer" };
  if (o.price.state === "taken") return { ok: false, status: 409, error: "they have taken your offer already: its row is drafted at it" };
  if (!ASKING.includes(o.price.state)) return { ok: false, status: 409, error: "the ask is closed: the order stands at its listed price, so Accept or decline it" };
  /* a tap that already landed is answered with the offer it filed, never filed twice */
  if (body && typeof body.rid === "string" && o.price.offer && o.price.offer.id === body.rid) return { ok: true, again: true, order: o, offer: o.price.offer };
  const terms = await placedTerms(env, o, body, at, f.orders, undefined);
  if (terms.error) return { ok: false, status: terms.status || 400, error: terms.error };
  if (terms.price == null) return { ok: false, status: 400, error: "type your price for the goods first" };
  const ro = reasonOf(body);
  if (ro.error) return { ok: false, status: 400, error: ro.error };
  if (!body || typeof body.hash !== "string") return { ok: false, status: 400, error: "an offer answers a preview: send the digest the preview gave" };
  const live = await livePre(db, id, "ack");
  if (live && !isOfferPre(live)) return { ok: false, status: 409, error: "a yes of yours on this order is already on its way to its row" };
  /* the row at his figure, drafted as Accept would draft it: under the floor it is refused here, before anything is told */
  const pv = await previewAck(env, terms.order, o.code, terms.delivery, at, { orders: f.orders, listed: terms.listed }, typedOf(terms), undefined, ro.why);
  if (!pv.ok) return pv;
  const entry = pv.entry;
  delete pv.entry;
  const hash = await offerDigest(entry, { collection: "sales", row: pv.row, flags: pv.flags });
  if (hash !== body.hash) return { ok: false, status: 409, differs: true, error: "the row has changed since the card drew it: look at it again before you offer", preview: Object.assign(pv, { offerHash: hash }) };
  const until = acceptUntil(at, terms.order.slot);
  /* the tap's own request id names the offer, so a tap sent twice files one offer (the order book's desk rid road) */
  const rid = typeof body.rid === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(body.rid) ? body.rid : "f" + at.getTime().toString(36) + Math.random().toString(36).slice(2, 12).padEnd(10, "0");
  const termsChanged = terms.qty !== +o.qty || terms.mode !== o.mode
    || Math.abs(terms.delivery - (+o.delivery || 0)) > 0.004 || terms.order.slot !== (o.slot || null);
  const offer = { id: rid, total: terms.price, delivery: terms.delivery, until, qty: terms.qty, mode: terms.mode, termsChanged,
    wasQty: +o.qty, wasMode: o.mode, slot: terms.order.slot, slotSpan: terms.order.slotSpan || null, product: o.product || "salt" };
  /* THE SITE FIRST, HIS YES SECOND: recorded first, the yes voided the one before it, and a take
     of the old offer landing between found no yes on file and stranded the order at taken. A refused move now leaves the old
     yes standing, and a take that still finds none is queued to wait under Approve (queueOffer) */
  const r = await moveOrder(env, o.u, id, { offer, rid }, by);
  if (!r.ok) return r;
  await recordPre(db, { order_id: id, u: o.u, stage: "ack", hash, entry: null, at: at.toISOString(), by,
    shown: { from: "placed", offer, terms: { qty: terms.qty, mode: terms.mode, delivery: terms.delivery, slot: terms.order.slot, slotSpan: terms.order.slotSpan || null },
      row: pv.row, flags: pv.flags, prepay: !!entry.prepay, listed: terms.listed } });
  return { ok: true, order: r.order, offer, push: r.push || null, preview: pv };
}
/* VERSION 2: HIS ACCEPT, FOR THEIR YES. What needsYes says they must agree to goes to them as an offer of the whole order as he
   would accept it: the goods, his delivery charge and the window, open until acceptUntil. The row is drafted at it now, as
   Accept drafts it (never under the floor), and his yes waits on theirs exactly as Negotiate's does: their Accept is a take,
   their No thanks withdraws the order, and his own withdrawal or its lapse leaves the order as it was, his to Accept again.
   Refused when nothing needs their yes, and on a sheet of several lines, which one take cannot answer (his Q7). */
async function acceptOffer(env, f, body, by, at) {
  const o = f.order, db = env.SALT_LEDGER, id = o.id;
  if (body && typeof body.rid === "string" && o.price && o.price.offer && o.price.offer.id === body.rid) return { ok: true, again: true, order: o, offer: o.price.offer };
  const terms = await placedTerms(env, o, body, at, f.orders, undefined);
  if (terms.error) return { ok: false, status: terms.status || 400, error: terms.error };
  const ro = reasonOf(body);
  if (ro.error) return { ok: false, status: 400, error: ro.error };
  if (!needsYes(o, { total: terms.goods, slot: terms.order.slot !== o.slot ? terms.order.slot : null, qty: terms.qty, mode: terms.mode }))
    return { ok: false, status: 409, error: "nothing here needs their yes: Accept it" };
  if (o.sheet && f.orders.some((x) => x.id !== o.id && x.u === o.u && x.sheet === o.sheet && x.status === "placed"))
    return { ok: false, status: 409, error: "a sheet of several lines is agreed by one Accept: lower it to what they placed, keep their window, or Decline" };
  if (!body || typeof body.hash !== "string") return { ok: false, status: 400, error: "an offer answers a preview: send the digest the preview gave" };
  const live = await livePre(db, id, "ack");
  if (live && !isOfferPre(live)) return { ok: false, status: 409, error: "a yes of yours on this order is already on its way to its row" };
  const pv = await previewAck(env, terms.order, o.code, terms.delivery, at, { orders: f.orders, listed: terms.listed }, typedOf(terms), undefined, ro.why);
  if (!pv.ok) return pv;
  const entry = pv.entry;
  delete pv.entry;
  const hash = await offerDigest(entry, { collection: "sales", row: pv.row, flags: pv.flags });
  if (hash !== body.hash) return { ok: false, status: 409, differs: true, error: "the row has changed since the card drew it: look at it again before you send it", preview: Object.assign(pv, { offerHash: hash }) };
  const rid = typeof body.rid === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(body.rid) ? body.rid : "f" + at.getTime().toString(36) + Math.random().toString(36).slice(2, 12).padEnd(10, "0");
  const total = terms.price != null ? terms.price : +o.total;
  const offer = { id: rid, kind: "accept", total, delivery: terms.delivery, slot: terms.order.slot, slotSpan: terms.order.slotSpan || null,
    until: acceptUntil(at, terms.order.slot), qty: terms.qty, mode: terms.mode, termsChanged: true,
    wasQty: +o.qty, wasMode: o.mode, product: o.product || "salt" };
  /* the site first, his yes second, as for Negotiate */
  const r = await moveOrder(env, o.u, id, { offer, rid }, by);
  if (!r.ok) return r;
  await recordPre(db, { order_id: id, u: o.u, stage: "ack", hash, entry: null, at: at.toISOString(), by,
    shown: { from: "placed", offer, terms: { qty: terms.qty, mode: terms.mode, delivery: terms.delivery, slot: terms.order.slot, slotSpan: terms.order.slotSpan || null },
      row: pv.row, flags: pv.flags, prepay: !!entry.prepay, listed: terms.listed } });
  return { ok: true, order: r.order, offer, push: r.push || null, preview: pv };
}
/* THEIR YES CAME FIRST, AND THE EARLIER MOVE WINS. An offer they took before a Withdraw read it is refused here, and one taken between
   the read and the move by the order book in the same words (stmt/orders.js decideDesk); nothing is voided, and the yes its row is drafted at stands */
const SAID_YES = "they said yes before your withdraw reached them: its row is drafted at your offer";
/** POST /orders/<id>/withdraw: his open offer taken back; his yes with it. */
export async function withdrawOffer(env, id, body, by) {
  const f = await findOrder(env, id);
  if (!f.ok) return f;
  const o = f.order, rid = body && typeof body.rid === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(body.rid) ? body.rid : null;
  if (env.SALT_LEDGER && tookOffer(o) && takeStuck(o, await livePre(env.SALT_LEDGER, id, "ack"), new Date())) return { ok: false, status: 409, fresh: true, error: TAKE_STUCK };
  if (o.price && o.price.state === "taken") return { ok: false, status: 409, fresh: true, error: SAID_YES };   /* fresh, as at the move: Salt Admin lets its id go */
  /* a retried Withdraw whose first tap landed finds the offer withdrawn already; it goes on to the order book, which answers a
     request id it has filed as the first answer (again) and refuses one it has not, as offerOrder answers a repeated Send */
  if (!o.price || (o.price.state !== "offered" && !(rid && o.price.state === "withdrawn"))) return { ok: false, status: 409, error: "no offer of yours is open on this order" };
  const r = await moveOrder(env, o.u, id, Object.assign({ withdraw: true }, rid ? { rid } : {}), by);
  if (!r.ok) return r;
  /* WHAT THE ORDER BOOK HOLDS AT THE MOVE DECIDES, NEVER THE READ: the id answered a withdrawal of an older offer, and a newer offer of his is
     open or taken: refused, so it is never said withdrawn, and fresh, so Salt Admin drops the id; that offer and its
     yes stand. A newer offer for their yes that has lapsed (acceptClosed) is not called open */
  const p = (r.order && r.order.price) || {}, now = new Date();
  if (r.again && p.state === "taken") return { ok: false, status: 409, fresh: true, error: SAID_YES };
  if (r.again && p.state === "offered" && !acceptClosed(r.order, now)) return { ok: false, status: 409, fresh: true, error: "that Withdraw was answered already, and a newer offer of yours is open" };
  /* the yes goes with the offer the order book says it withdrew, on a repeat too (a first tap that landed and stopped before the void), and no other */
  if (env.SALT_LEDGER && p.state === "withdrawn" && p.offer) await voidOffers(env.SALT_LEDGER, id, now.toISOString(), p.offer.id);
  return Object.assign({ ok: true, order: r.order }, r.again ? { again: true } : {});
}
/* A REFUSED TAKE IS SAID ONCE. Its yes waits with no entry, so the minute's pass (offerPass) follows it again every minute;
   the order's line is written only when it changes, as the reconcile writes its own, so its log takes one mark and not one a minute. The order book
   keeps 200 characters of the line (stmt/orders.js), so it is compared as kept. queueOffer's lines are not: no pass returns to it, since each road
   there leaves no yes waiting (none on file, or the yes voided first) */
export const saidWaiting = (o, why) => !!(o && o.sync && o.sync.state === "waiting" && o.sync.why === String(why).slice(0, 200));
/* THE ROW AT THEIR YES IS THE ROW HE WAS SHOWN. His offer's
   row is drafted on the order as they placed it, his figure the price set on it (placedTerms: the order's own total stays what they placed it at
   unless the size changed), so it is listed at their price and its note says both figures. The take drafted it on the order with his figure as
   its own total: their price read as his offer (listRM, which the loyalty unit and an associate's reward read), the note lost what they placed
   at, and every offer under their price differed from his yes by that stamp alone, so it waited under Approve for a second tap. A take reads
   the order as the offer did, and a collection carries no day wanted, as placedTerms leaves it (the review: its note named the day at a take) */
const takenTerms = (o, off, delivery) => {
  const qty = off.qty === undefined ? o.qty : off.qty, resized = Math.abs(+qty - (+o.qty || 0)) > 0.0004, mode = off.mode || o.mode;
  return Object.assign({}, o, { qty, mode, total: resized ? off.total : o.total, delivery, slot: off.slot || null, slotSpan: off.slotSpan || null },
    mode === "collect" ? { wantBy: "" } : {});
};
/** THEIR ACCEPT, followed: the row drafted at the offer and queued, approved where it lands only if it equals what he offered. */
export async function takeOffer(env, id, now, mirror) {
  const at = now || new Date();
  const f = await findOrder(env, id);
  if (!f.ok) return f;
  const o = f.order, db = env.SALT_LEDGER;
  if (!db) return { ok: false, status: 503, error: "the desk has no ledger binding, so no row can be drafted" };
  mirror = mirror || bookOnce(db);
  if (!o.code) return { ok: false, status: 409, error: "no desk code is mapped to this account yet: publish the statements again" };
  if (!o.price || o.price.state !== "taken") return { ok: false, status: 409, error: "no offer of yours is taken on this order" };
  const pre = await livePre(db, id, "ack");
  if (!pre || !isOfferPre(pre)) return o.status === "placed" ? queueOffer(env, f, null, "no yes of yours was on file for the offer they took", at, mirror)
    : { ok: false, status: 409, error: "this order is " + o.status + ", so there is nothing to take" };
  if (pre.status === "applied") return o.status === "placed" ? Object.assign({ approved: true, again: true, draft: pre.draft_id }, await ackOnApproval(env, pre))
    : { ok: true, approved: true, again: true, draft: pre.draft_id, order: o };
  if (pre.status === "differs") return { ok: true, approved: false, differs: true, again: true };
  if (o.status !== "placed") return { ok: false, status: 409, error: "this order is " + o.status + ", so there is nothing to take" };
  const shown = JSON.parse(pre.shown || "{}"), off = shown.offer || {};
  /* bound to the offer they saw, the order's product and size, and its lapse, read at the take */
  const bad = !o.price.offer || o.price.offer.id !== off.id ? "the offer they took is not the one on file"
    : String(o.price.takenAt || "") > String(off.until) ? "they took it after it lapsed"
    : o.product !== off.product || Math.abs(+o.qty - +(off.wasQty === undefined ? off.qty : off.wasQty)) > 0.0004
      || (off.wasMode !== undefined && o.mode !== off.wasMode) ? "the order no longer has the terms the offer was made for" : "";
  if (bad) {
    /* the bridge's nudge and the minute's pass can both get here: only the one that voids the yes queues the row (queueSale
       moves a second entry to a free millisecond, never dropping it, so two takes would be two rows) */
    const v = await db.prepare("UPDATE preapproval SET status='void', decided_at=?1 WHERE id=?2 AND status='waiting'").bind(at.toISOString(), pre.id).run();
    if (!(v && v.meta && v.meta.changes === 1)) return { ok: true, again: true };
    return queueOffer(env, f, off, bad, at, mirror, shownWhy(shown));
  }
  /* another take has claimed the yes's entry (below) and is queueing it, or deskPass will: nothing to preview */
  if (!pre.entry_at && pre.entry) return { ok: true, again: true };
  if (!pre.entry_at) {
    /* the figure his offer's row was listed at, kept with his yes; a yes filed before then keeps none, and the take reads the order's total
       as its offer did (what they placed at, or at a new size his figure), so it still equals the row he was shown */
    const terms = takenTerms(o, off, off.delivery || 0);
    const pv = await previewAck(env, terms, o.code, off.delivery || 0, at, { orders: f.orders, unasked: true, listed: shown.listed !== undefined ? shown.listed : +terms.total }, off.total, mirror, shownWhy(shown));
    if (!pv.ok) {
      const why = "they took your offer, but its row could not be drafted: " + pv.error;
      if (!saidWaiting(o, why)) await markOrder(env, o.u, id, { sync: { state: "waiting", why, at: new Date().toISOString() } });
      return pv;
    }
    const entry = pv.entry;
    /* TWO TAKES AT ONCE QUEUE ONE ROW. The take's own call and an order pass (the minute's, or one a
       customer's move asked for) can both get here, each with an entry at its own moment, and queueSale keeps both: two rows, both approved.
       So the yes's entry is claimed first, in one statement that holds only while none is filed; the one that files it queues the row, the
       other is told it is taken. Claimed and not queued (the request cut off between), deskPass queues it from the yes, as any recorded entry */
    const claimed = JSON.stringify(entry);
    const cl = await db.prepare("UPDATE preapproval SET entry=?1 WHERE id=?2 AND status='waiting' AND entry IS NULL AND entry_at IS NULL").bind(claimed, pre.id).run();
    const mine = cl && cl.meta && typeof cl.meta.changes === "number" ? cl.meta.changes === 1 : ((await preById(db, pre.id)) || {}).entry === claimed;
    if (!mine) return { ok: true, again: true };
    await queueSale(env, entry, false, mirror);   /* which may move entry.at to a free millisecond */
    await db.prepare("UPDATE preapproval SET entry_at=?1, entry=?2 WHERE id=?3").bind(entry.at, JSON.stringify(entry), pre.id).run();
  }
  const fresh = bookOnce(db);   /* D6, as at Accept: the drafter's own read, shared with the yes it tests */
  const drafted = await runDrafter(env, { mirror: fresh });
  let p = await preById(db, pre.id);
  if (p.status === "waiting") { await settlePre(db, p, await fresh()); p = await preById(db, pre.id); }
  const out = { draft: p.entry_at, drafted };
  if (p.status === "applied") return Object.assign(out, { approved: true }, await ackOnApproval(env, p));
  if (p.status === "differs") {
    await markOrder(env, o.u, id, { sync: { state: "waiting", why: refusedOf(p) ? "they took your offer, but the book would not take its row (" + refusedOf(p) + "), so it waits under Approve" : "they took your offer, but its row differs from what you offered, so it waits under Approve; approving it there moves the order", at: new Date().toISOString() } });
    return Object.assign(out, { ok: true, approved: false, differs: true });
  }
  return Object.assign(out, { ok: true, approved: false, waiting: true });
}
/* A TAKEN OFFER WITH NO YES THAT FITS IT IS NEVER STRANDED: its row is queued at the offer's
   figure under a yes that cannot match (its reason for a digest), so the drafter marks it and it waits under Approve, where
   approving it moves the order as any Accept that came out other than he saw. Once queued, a take finds that yes. Unless
   previewAck refuses it under what holds the take: then nothing is queued and no yes is left for the minute's pass to follow,
   and his Accept at the terms they took is the order's way on, or Decline (takeStuck). With no yes on file his reason is not
   read here, so that Accept asks it */
/* the reason his offer was made with, kept on the row his yes was shown (the preapproval, D1: his alone, never the site's) */
const shownWhy = (shown) => { const m = shown && shown.row && shown.row.oneOff; return markOk(m) ? m.why : null; };
async function queueOffer(env, f, off, why, at, mirror, oneWhy) {
  const o = f.order, db = env.SALT_LEDGER, offer = o.price.offer || {};
  const delivery = off && typeof off.delivery === "number" ? off.delivery : 0;
  const say = (w) => markOrder(env, o.u, o.id, { sync: { state: "waiting", why: w, at: new Date().toISOString() } });
  const terms = takenTerms(o, offer, delivery);
  /* their price on the row, as placedTerms names it: what they placed at, or at a size they did not place, their card at it on the row's day */
  const listed = Math.abs(+terms.qty - (+o.qty || 0)) > 0.0004 ? sizeCard(await (mirror ? mirror() : readBook(db)), o, +terms.qty, at) : placedOf(o);
  const pv = await previewAck(env, terms, o.code, delivery, at, { orders: f.orders, unasked: true, listed }, +offer.total, mirror, oneWhy || null);
  if (!pv.ok) { await say("they took your offer, but its row could not be drafted: " + pv.error); return pv; }
  const entry = pv.entry;
  await queueSale(env, entry, false, mirror);   /* which may move entry.at to a free millisecond */
  const preId = await recordPre(db, { order_id: o.id, u: o.u, stage: "ack", hash: "unmatched: " + why, entry, at: at.toISOString(), by: "take",
    shown: { from: "placed", offer: Object.assign({ product: o.product, qty: +o.qty, mode: o.mode, delivery }, offer),
      terms: { qty: terms.qty, mode: terms.mode, delivery, slot: terms.slot, slotSpan: terms.slotSpan || null }, row: pv.row, flags: pv.flags, unmatched: why } });
  await db.prepare("UPDATE preapproval SET entry_at=?1, entry=?2 WHERE id=?3").bind(entry.at, JSON.stringify(entry), preId).run();
  const drafted = await runDrafter(env);   /* D6: the drafter's own read */
  await say("they took your offer, but " + why + ", so its row waits under Approve" + (o.mode === "deliver" ? " at no delivery charge" : "")
    + "; approving it there moves the order");
  return { ok: true, approved: false, differs: true, unmatched: why, draft: entry.at, drafted };
}
/* the minute's net for the offers: a take not followed yet is followed, and an offer they declined or he withdrew lets its yes
   go. An offer past its lapse is left: it is read at a take and nowhere else. */
async function offerPass(env, now, mirror) {
  const db = env.SALT_LEDGER;
  let rows = [];
  try { rows = (await db.prepare("SELECT order_id, json_extract(shown,'$.offer.id') AS offer FROM preapproval WHERE stage='ack' AND status='waiting' AND entry_at IS NULL AND json_extract(shown,'$.offer') IS NOT NULL").all()).results || []; }
  catch (e) { return []; }
  if (!rows.length) return [];
  const all = await listOrders(env, true);
  if (!all.ok) return [];
  const taken = [];
  /* a yes the pass read goes by its own offer's id, so a newer offer's, filed after the read, stands */
  for (const { order_id: id, offer } of rows) {
    const o = all.orders.find((x) => x.id === id);
    if (o && o.status === "placed" && o.price && o.price.state === "taken") {
      try { const r = await takeOffer(env, id, now, mirror); if (r && r.approved && r.draft) taken.push(r.draft); } catch (e) { /* the next minute tries again */ }
    } else if (!o || o.status !== "placed" || !o.price || ["passed", "withdrawn"].includes(o.price.state)) await voidOffers(db, id, (now || new Date()).toISOString(), offer);
  }
  return taken;
}
export async function amendOrder(env, id, body) {
  if (!env.SALT_LEDGER) return { ok: false, status: 503, error: "the Desk mirror is required to check this amendment" };
  const found = await findOrder(env, id);
  if (!found.ok) return found;
  if (found.order.u !== body.u) return { ok: false, status: 404, error: "no such order" };
  const owner = (await usersMap(env))[body.u];
  if (!owner || !POSITION_ENGINE.ownsCode(owner, found.order.code)
    || found.order.ledgerKey && !POSITION_ENGINE.ownsCode(owner, found.order.ledgerKey.split("|")[0]))
    return { ok: false, status: 404, error: "no such order" };
  const replacement = Object.assign({}, body);
  delete replacement.u;
  const relay = async () => {
    const response = await site(env, "/desk/orders/" + encodeURIComponent(found.order.u) + "/" + id + "/replace", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(replacement)
    });
    if (!response) return { ok: false, status: 503, error: "the Counter relay is not configured" };
    const result = await response.json();
    return response.ok && result.ok ? result : Object.assign({}, result, { ok: false, status: response.status });
  };
  if (found.order.replacement) return relay();
  if (found.order.status !== "placed" || found.order.reviewed || found.order.ledgerKey || (found.order.queued || {}).ack)
    return { ok: false, status: 409, error: "this order is already under review or agreed", code: "amendClosed" };
  const pre = await env.SALT_LEDGER.prepare(
    "SELECT id, shown, status FROM preapproval WHERE order_id=?1 AND status IN ('waiting','differs','applied') LIMIT 1"
  ).bind(id).first();
  /* an offer of his open on it freezes it, in the customer's words (offer open); one they declined,
     he withdrew or that lapsed is no longer his yes, and goes as the order is changed */
  if (pre && isOfferPre(pre) && pre.status === "waiting") {
    const p = found.order.price || {}, now = new Date().toISOString();
    if (p.state === "offered" && p.offer && now <= String(p.offer.until)) return { ok: false, status: 409, error: "an offer is open on this order", code: "offerOpen" };
    if (p.state === "taken") return { ok: false, status: 409, error: "this order is already under review or agreed", code: "amendClosed" };
    await env.SALT_LEDGER.prepare("UPDATE preapproval SET status='void', decided_at=?1 WHERE id=?2 AND status='waiting'").bind(now, pre.id).run();
  } else if (pre) return { ok: false, status: 409, error: "this order has already been approved for a row and cannot be changed" };
  if (body.product !== found.order.product) return { ok: false, status: 400, error: "replace the same product line" };
  if (!env.ASSETS) return { ok: false, status: 503, error: "the Desk revision is unavailable" };
  const revisionResponse = await env.ASSETS.fetch(new Request("https://desk/rev.json"));
  if (!revisionResponse.ok) return { ok: false, status: 503, error: "the Desk revision is unavailable" };
  const revision = await revisionResponse.json(), book = await readBook(env.SALT_LEDGER);
  /* S5f-4: with the Book as the source its data is not the build's version (a code-only version moves no data), so the two are not compared; only a book that carries no version at all is "updating" */
  if (!revision || !/^[a-f0-9]{16}$/.test(revision.id || "") || !book.version || (!BOOK_TOKEN.test(String(book.version)) && book.version !== revision.v))
    return { ok: false, status: 409, error: "the Desk mirror is updating", code: "amendPrices" };
  const floor = floorFor(book, body.product, body.qty);
  /* on salt's three curves their card may sit under the Floor, held to the lower of it and the -100% post (leastFor); and
     a partner's own order to the lower of that and his partner price (the drafter's heldFor), read on the order as it will stand (the replacement books
     by its own forFriend), an order for a friend keeping the Floor */
  const party = partyOnBook({ forFriend: body.forFriend === true }, owner), own = heldFor(book, body.product, body.qty, party);
  /* the replacement is quoted on the account it books to, his card, or on a partner's order for a friend the friend
     price (the drafter's priceFor), and held there */
  const quoted = priceFor(book, body.product, body.qty, party).card;
  /* and one for a friend of a partner to the Floor itself, never the -100% post under it, his -R account
     keeping the Floor while his card is his partner price; from the friend day it is quoted at the friend price, never under the Floor;
     the Floor a price is held over is quotedFloor, so one lot at a high cost never stops a friend's order at its own price */
  const least = floor && partnerResale(book, body.product, party) ? quotedFloor(floor)
    : own ? Math.min(leastFor(book, body.product, body.qty, party), own.floor) : leastFor(book, body.product, body.qty, party);
  if (!Number.isFinite(quoted) || !(quoted > 0) || !floor || floor.exact !== true || quoted < least - 0.009)
    return { ok: false, status: 409, error: "this size has no current card above the floor", code: "amendPrices" };
  Object.assign(replacement, { total: quoted, unit: +(quoted / body.qty).toFixed(2), buildId: revision.id });
  return relay();
}

/* ---- COLLECTED, CASH RECEIVED, RECEIVED: A YES FOR A ROW NOT DRAFTED YET (S11 11.12, D6) ----------
 * Each later stage is one tap too. The tap builds the entry exactly as it will be queued (the reconcile's own
 * builder, stamped as the reconcile stamps it), drafts it now against the book, or, before the first row has
 * landed, against the book as it will stand when it does (withPending), and records the digest of that draft
 * as his yes. The drafter spends it when the real row is drafted, only if equal: the kind, party, target,
 * date, figures and every flag. So a stage that waits on the first row NEVER WAITS SILENTLY: it is booked
 * when that row lands, and the card can say so ("waits": true). The pricing version is not part of it,
 * because the first row landing is itself a fold. */
const IMPORTED_SAYS = "an older sale's order changes on the book, not here";
/* THE SALE AN ORDER'S OWN ACCEPT MADE, NAMED BY ITS ID. The Counter is told an order's rid only once the day's fold has landed its Accept, so on the day it
   was accepted an order names its row by its key alone; and a key names a finished row too loosely to be taken (rowReady: a hand-typed twin of it). The Book
   wrote the rid it minted onto the Accept's own draft (src/book-tap.js ridStmts), under the id the order holds as its `queued.ack`, so nothing is matched by
   customer, day or figure. Null where the Accept is not the Book's own booking, or cannot be read. */
async function acceptRid(db, o) {
  const ack = o && o.queued && o.queued.ack;
  if (!db || !ack) return null;
  try {
    const d = await db.prepare("SELECT CASE WHEN json_valid(row) THEN json_extract(row,'$.rids[0]') END AS rid FROM draft WHERE id=?1 AND status='approved' AND amends IS NULL").bind(ack).first();
    return d && STAMP_RID_RE.test(String(d.rid || "")) ? d.rid : null;
  } catch (e) { return null; }
}
/* and for the return leg, every order of the pass that holds no rid yet, asked for together: read by its key alone, an order whose change moved its row's key
   was left on the old one, and a finished twin still under that key was read as its row, so the order went back and they were told a second time. On this
   pass's own list only: the Counter is still told a rid by the stamp alone (stampable), once the row has landed. A read that fails names none, as before */
async function acceptRids(db, orders) {
  const want = (orders || []).filter((o) => o && !o.rid && o.queued && o.queued.ack && ROWED_ON_SITE.includes(o.status)), rids = new Map();
  try {
    for (let i = 0; i < want.length; i += 50) {
      const part = [...new Set(want.slice(i, i + 50).map((o) => o.queued.ack))];
      for (const d of (await db.prepare("SELECT id, CASE WHEN json_valid(row) THEN json_extract(row,'$.rids[0]') END AS rid FROM draft WHERE status='approved' AND amends IS NULL AND id IN ("
        + part.map((_, k) => "?" + (k + 1)).join(",") + ")").bind(...part).all()).results || []) if (STAMP_RID_RE.test(String(d.rid || ""))) rids.set(d.id, d.rid);
    }
  } catch (e) { return; }
  for (const o of want) if (rids.has(o.queued.ack)) o.rid = rids.get(o.queued.ack);
}
/* A CHANGE THAT COULD NEVER BE BOOKED IS REFUSED AT THE TAP. Its row is on the book, finished, and nothing says it is the order's own (no rid), so the minute's
   pass would hold the entry for good (rowReady) while the order had moved and they had been told. A row not on the book yet is waited for, as before. */
const UNTIED = "the book has not tied this order to its sale yet, so nothing was changed: try again tomorrow";
const untied = (bk, pay) => !!pay && !pay.rid && !rowReady(bk || {}, pay) && keyOnBook(bk, pay.orderKey);
async function stagePreview(env, o, stage, entry, mirror) {
  const db = env.SALT_LEDGER;
  /* an older sale's order changes on the book, never from here */
  if (isImported(o) && stage === "amend") return { ok: false, status: 409, error: IMPORTED_SAYS };
  const book = await (mirror ? mirror() : readBook(db));
  let rd = null;
  if (redateWanted(book, entry, o)) {   /* the book's sales, not the OPEN snapshot alone */
    const pending = await queuedAt(env, o.queued.redate);
    if (pending) rd = { entry: JSON.stringify(pending), status: "pending" };
    else rd = await db.prepare("SELECT entry,status FROM draft WHERE entry LIKE ?1 AND entry LIKE '%\"redate\":true%' ORDER BY id DESC LIMIT 1")
      .bind('%"orderId":"' + o.id + '"%').first();
  }
  /* the pending row a stage waits on, when the book's own does not hold the row yet (engine/stages.mjs stageAgainst) */
  const ack = o.queued && o.queued.ack;
  const ackRow = ack && !isImported(o) && ackRowWanted(book, entry, rd) ? await db.prepare("SELECT row,status FROM draft WHERE id=?1").bind(ack).first() : null;
  const ag = stageAgainst(book, entry, rd, ackRow, isImported(o));
  if (!ag.ok) return ag;
  const d = draftRow(entry, ag.against);
  if (d.skip) return { ok: false, status: 409, error: "the drafter would not draft it: " + d.skip };
  return { ok: true, waits: ag.waits, d, hash: await stageDigest(stage, entry, d, null) };
}
const yesWords = (waits) => (waits ? "Booked when the first row lands" : "Booked as it is drafted");
/** THE REFUND A TAP SAYS IS THE ONE THE FOLD RAISES. refundOnOverpay takes off every refund already
 *  raised on the row's rid, open or paid, so a stale one left on the row made the tap say more than the fold books. A row the
 *  book's OPEN does not hold, or a read that fails, says what it said before. */
export async function refundLeft(db, mirror, o, over) {
  let bk = null;
  try { bk = await withRefunds(db, await mirror()); } catch (e) { return over; }
  const row = bk && bk.state && bk.state.OPEN && bk.state.OPEN.byKey && bk.state.OPEN.byKey[o.ledgerKey];
  if (!row || !row.rid) return over;
  const had = (bk.customerRefunds || []).reduce((a, r) => a + (r && r.rid === row.rid ? (+r.amount || 0) : 0), 0);
  return +Math.max(0, over - had).toFixed(2);
}
/* the site's answer settles it: taken, refused by the order book (400 or 409, the two stepLanded trusts), or never sent (a word refused, no relay); anything else may
   have landed. A 401, 403 or 404 is the door's word and not the book's, so a step whose first answer was lost is never read as refused on one */
const siteSure = (r) => !!r.ok || !!r.unsent || r.status === 400 || r.status === 409;
const UNSURE = { ok: false, status: 503, code: "unsure", error: "the Counter did not answer, so this is not confirmed: tap Retry, which sends the same request and is never recorded twice" };
/* a staff tap names what it was measured on, which his own never do (src/maker.js makerOrderFault) */
const ofStaff = (body) => !!body && (typeof body.from === "number" || typeof body.owed === "number");
async function stageTap(env, id, body, by, now, stage, build, mirror) {
  const at = now || new Date();
  const f = await findOrder(env, id);
  if (!f.ok) return f;
  const o = f.order, db = env.SALT_LEDGER;
  if (!o.code) return { ok: false, status: 409, error: "no desk code is mapped to this account yet: publish the statements again" };
  if (!db) return { ok: false, status: 503, error: "the desk has no ledger binding, so no row can be drafted" };
  if (!ROWED_ON_SITE.includes(o.status)) return { ok: false, status: 409, error: "this order is " + o.status + ", so there is nothing to record against it" };
  if (!o.ledgerKey) return { ok: false, status: 409, error: "its pending row is not queued yet: accept it first" };
  if (isImported(o) && stage === "amend") return { ok: false, status: 409, error: IMPORTED_SAYS };   /* an older sale's order changes on the book, before any price is weighed */
  if (stage === "amend" && !o.rid) { const rid = await acceptRid(db, o); if (rid) o.rid = rid; }   /* on the day of its Accept the Counter holds none */
  const b = await build(o, at);
  /* a staff tap waits while any row he rejected stands on the order, and never offers one again: that is his to do */
  const staff = ofStaff(body);
  if (staff && (b.again || ((await againOf(db, [id]))[id] || []).length)) return { ok: false, status: 409, code: "rejected", error: "a rejected row waits on this order: the owner answers it first" };
  if (b.again) return againOrder(env, id, { stage: b.again }, by, now);
  if (b.error) return Object.assign({ ok: false, status: b.status || 400, error: b.error }, b.outside ? { outside: b.outside } : {}, b.underFloor ? { underFloor: true } : {}, b.code ? { code: b.code } : {});
  /* a move the row does not hold (a change of way before any handover) goes to the site alone, no row and no yes */
  if (b.siteOnly) {
    const r = await moveOrder(env, o.u, id, b.site, by);
    if (!r.ok) return r;
    return { ok: true, order: Object.assign(o, { mode: r.order.mode, status: r.order.status }), push: r.push || null, siteOnly: true };
  }
  mirror = mirror || (db ? bookOnce(db) : null);   /* the tap's one read: the preview, the yes it tests and the route's tail */
  if (stage === "amend" && untied(await mirror(), b.entry.payload)) return { ok: false, status: 409, error: UNTIED };
  const pv = await stagePreview(env, o, stage, b.entry, mirror);
  if (!pv.ok) return pv;
  if (b.refund > 0.004) {
    const back = await refundLeft(db, mirror, o, b.refund);
    if (back > 0.004) { b.refund = back; if (b.shown) b.shown.refund = back; }
    else { delete b.refund; if (b.shown) delete b.shown.refund; }
  }
  const preId = await recordPre(db, { order_id: id, u: o.u, stage, hash: pv.hash, entry: b.queueIt ? b.entry : null, at: at.toISOString(), by,
    shown: Object.assign({ from: o.status, figures: b.shown, flags: pv.d.flags, waits: pv.waits }, b.site && b.site.rid ? { rid: b.site.rid, site: b.site } : {}, staff ? { staff: true } : {}) });
  /* the same request filed its yes while this one was held up: nothing is filed twice, and the next send is answered by that yes (stepAgain, handPaidAgain) */
  if (!preId) return UNSURE;
  if (b.pin) await db.prepare("UPDATE preapproval SET entry_at=?1 WHERE id=?2").bind(b.pin, preId).run();
  /* the site hears what he did (a handover, cash taken), after the yes is on file, so no pass can draft the row first */
  let push = null;
  if (b.site) {
    /* A STEP SENT UNDER A REQUEST ID (handed over and paid) WHOSE ANSWER IS LOST IS SENT AGAIN UNDER IT, which the order
       book answers once (applied now, or again where the first landed), and his yes is voided only where the site surely refused or never heard
       (siteSure): a site may apply its three events and then fail to answer, which would leave the order complete on the Counter and nothing on the book. Where
       the second answer is lost too, the yes stands and the tap says it is not confirmed: Retry sends the same request (handPaidOrder) */
    const rid = b.site.rid, send = () => rid ? moveOrder(env, o.u, id, b.site, by).catch((e) => ({ ok: false, status: 502, error: String((e && e.message) || e) })) : moveOrder(env, o.u, id, b.site, by);
    let r = await send();
    if (rid && !siteSure(r)) r = await send();
    push = r.push || null;   /* S6: the wake it sent, so the card can say whether their phone heard */
    if (!r.ok) {
      if (rid && !siteSure(r)) return UNSURE;
      /* under a request id the two sends are long enough for deskPass to queue the entry: a yes already queued is
         kept and named, never voided under it (as handPaidAgain does) */
      const v = await db.prepare("UPDATE preapproval SET status='void', decided_at=?1 WHERE id=?2" + (rid ? " AND entry_at IS NULL" : "")).bind(new Date().toISOString(), preId).run();
      if (rid && v && v.meta && v.meta.changes === 0) return { ok: false, status: 409, code: "split", error: "the desk holds this handover and cash, but the Counter refused it (" + r.error + "): look at the order on the Desk" };
      return owedMoved(r, body);
    }
    if (rid) { await overOlder(db, id, stage, at.toISOString(), preId); await standAgain(db, preId); }
    o.moved = r.order.moved; o.paid = r.order.paid; o.status = r.order.status;
  }
  /* a row already drafted (a payment of theirs, drafted a minute before his Received) is tested now, and only that
     row: a stage the site makes is queued after this, so any row of its stage drafted before it is an older one */
  const pre = await preById(db, preId);
  const spent = pre.status === "waiting" && b.pin ? await settlePre(db, pre, await mirror()) : null;
  /* a close or an amendment under what they paid says what opens with it: the refund the fold raises */
  return { ok: true, order: o, push, preapproval: Object.assign({ stage, waits: pv.waits, says: yesWords(pv.waits), flags: pv.d.flags, spent: spent || null,
    draft: spent ? (await preById(db, preId)).draft_id : null }, b.refund > 0.004 ? { refund: +b.refund.toFixed(2) } : {}) };
}
const ROWED_ON_SITE = ["acknowledged", "ready", "done"];

/** POST /orders/<id>/handed {qty, close}: Collected or Delivered, in the order's own mode, the running total handed over. */
export async function handedOrder(env, id, body, by, now, mirror) {
  const again = await stepAgain(env, id, body, "move");
  if (again) return again;
  const rej = await rejectedOf(env.SALT_LEDGER, id, "move");
  mirror = mirror || (env.SALT_LEDGER ? bookOnce(env.SALT_LEDGER) : null);   /* the tap's one read: the key a close or redate moves to is tested on it */
  const book = mirror && (body && (body.close === true || body.qty > 0)) ? await mirror().catch(() => null) : null;
  return stageTap(env, id, body, by, now, "move", (o, at) => underRid(handoverTap(o, body, at, rej, book), body), mirror);
}

/** POST /orders/<id>/received {amount}: the payment they recorded is in his bank. The site already counts it. */
export async function receivedOrder(env, id, body, by, now, mirror) {
  mirror = mirror || (env.SALT_LEDGER ? bookOnce(env.SALT_LEDGER) : null);   /* the room's read and the tap's are one */
  if (body && body.covered === true) return notFoundOrder(env, id, body, now, true, by);   /* S6 fix: on the book already */
  const rej = await rejectedOf(env.SALT_LEDGER, id, "pay");
  /* their payment may be drafted already (the reconcile queues it within the minute once the row is on the book),
     and then that draft's own entry is the one his yes answers */
  let queued = [], shut = new Set(), onRows = {}, way = null, hold = null, rix = null;
  if (env.SALT_LEDGER) {
    const rs = await env.SALT_LEDGER.prepare("SELECT id,entry FROM draft WHERE status='pending' AND entry LIKE ?1 ORDER BY id DESC").bind('%"orderId":"' + id + '"%').all();
    queued = (rs.results || []).map((r) => { try { return JSON.parse(r.entry); } catch (e) { return null; } })
      .filter((e) => e && e.orderId === id && e.status === "Payment" && !e.counter);
    /* S6 11.14: a claim's entry filed not found never lands, so that claim is not received after it */
    const rj = await env.SALT_LEDGER.prepare("SELECT id FROM draft WHERE status='rejected' AND decided_by='notfound' AND entry LIKE ?1").bind('%"orderId":"' + id + '"%').all();
    shut = new Set((rj.results || []).map((r) => r.id));
    /* S3: the book first, and the payments on their way are those ITS bound leaves out; the room reads the same book */
    hold = mirror || bookOnce(env.SALT_LEDGER);
    const b0 = await hold().catch(() => null);
    rix = rowIndex((b0 && b0.sales) || []);   /* Fable's L5: the order's row by its rid first, so money on its way to a moved key still holds a second payment */
    /* a book that could not be read leaves the bound to be looked up (undefined), as before S3 */
    way = await paysOnWay(env.SALT_LEDGER, "SELL", b0 ? boundOf(b0) : undefined);   /* read once: the claims' rows and the room both take it */
    onRows = await acctInFlight(env.SALT_LEDGER, null, way);
  }
  const room = env.SALT_LEDGER ? await rowRoom(env.SALT_LEDGER, "SELL", way, hold || mirror) : null;
  return stageTap(env, id, body, by, now, "pay", (o, at) => receivedTap(o, at, body, { queued, shut, onRows, rej, room, rowKey: (x) => rowKeyFor(x, rix || rowIndex([])) }), mirror);
}

/* ---- NOT FOUND (S6 11.14, his decision D7) ---------------------------------------------------------------------
 * What they say they sent has not arrived. The claim's own entry is FILED REJECTED FIRST, under the id it has or will
 * have (the claim's moment), and dropped from every queue, so no pass of the drafter can draft it after; only then is
 * the site told, as one event that takes the claim off what they say they sent and its entry's name off the claim (the
 * order book's). The site wakes them with its kind. Paid never moved, so nothing lowers it. */
const FILED = { notfound: "Not found: what they say they sent has not arrived, so nothing reaches the book.",
  covered: "Received, on the book already: money he recorded another way carries it, so this entry never lands." };
async function fileNotFound(env, at, entry, now, how) {
  const db = env.SALT_LEDGER, when = (now instanceof Date ? now : new Date()).toISOString(), by = how || "notfound";
  await db.prepare("INSERT OR IGNORE INTO draft (id,status,collection,entry,row,reasoning,flags,party,drafter,drafted_at,decided_at,decided_by) "
    + "VALUES (?1,'rejected','sales',?2,'{}',?3,'[]',?4,'orders',?5,?5,?6)")
    .bind(at, JSON.stringify(entry), FILED[by], entry.party || null, when, by).run();
  await db.prepare("UPDATE draft SET status='rejected', decided_at=?1, decided_by=?3 WHERE id=?2 AND status='pending'").bind(when, at, by).run();
  const cur = await db.prepare("SELECT status FROM draft WHERE id=?1").bind(at).first();
  return !!cur && cur.status === "rejected";
}
/** POST /orders/<id>/notfound {claim, amount}: a claim of theirs on an order has not arrived. S6 fix: `covered` (from
 *  /received) is Received, on the book already: money he recorded another way carries it, so its entry is filed the same
 *  way and never lands, and the site hears Received, which it takes only where the claim is more than is still owed. */
export async function notFoundOrder(env, id, body, now, covered, by) {
  const f = await findOrder(env, id);
  if (!f.ok) return f;
  const o = f.order, db = env.SALT_LEDGER;
  if (!db) return { ok: false, status: 503, error: "the desk has no ledger binding, so the claim's row cannot be filed" };
  const amount = body && body.amount;
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) return { ok: false, status: 400, error: "say which figure was not found" };
  const waiting = (o.payments || []).filter((p) => p && p.claim === "waiting");
  const p = body.claim ? waiting.find((x) => x.at === body.claim) : waiting[0];
  if (!p) return { ok: false, status: 409, error: "that claim of theirs is not waiting any more: look again" };
  if (Math.abs(p.amount - amount) > 0.004) return { ok: false, status: 409, error: p.amount.toFixed(2) + " they say they sent is waiting here, not " + amount.toFixed(2) };
  /* queued, its entry is named on the claim; not yet, the reconcile would give it the claim's own moment, unless another
     stage's entry already holds that moment, which is then left alone */
  let at = p.queued || p.at;
  if (!p.queued) {
    const d = await db.prepare("SELECT entry FROM draft WHERE id=?1").bind(at).first();
    const q = await queuedAt(env, at);
    const theirs = (e) => !e || e.claimOf === p.at;
    let de = null; try { de = d ? JSON.parse(d.entry) : null; } catch (e) { de = {}; }
    if (!theirs(de) || !theirs(q)) at = null;
  }
  /* the site's own test, asked first, so nothing is filed for a claim it would refuse */
  if (covered && !(p.amount > +((+o.total + (+o.delivery || 0)) - (+o.paid || 0) - (+o.credit || 0)).toFixed(2) + 0.004))
    return { ok: false, status: 409, error: "the order still owes what this claim is: answer it Received" };
  if (at && !(await fileNotFound(env, at, Object.assign(claimEntry(o, p), { at }), now, covered ? "covered" : "notfound")))
    return { ok: false, status: 409, error: "its row is decided already, so it cannot be filed " + (covered ? "as on the book already" : "not found") };
  if (at) await dropQueued(env, [at]);
  const verdict = covered ? { kind: "received", covered: true, claim: p.at, amount: p.amount } : { kind: "notfound", claim: p.at, amount: p.amount };
  /* Counter Admin's tap carries an immutable id, which the order book keeps so a retry lands once */
  const r = await moveOrder(env, o.u, id, Object.assign({ verdict }, typeof body.rid === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(body.rid) ? { rid: body.rid } : {}), by);
  if (r.ok) await tellAgain(env, (now || new Date()).toISOString());   /* what waited on the claim, a change he turned down among it */
  return r;
}
/** POST /claims/<id>/notfound {amount}: a claim against the account has not arrived. Nothing was queued for it. */
export async function notFoundClaim(env, id, body, by) {
  const f = await findClaim(env, id);
  if (!f.ok) return f;
  const c = f.claim, amount = body && body.amount;
  if (typeof amount !== "number" || !Number.isFinite(amount) || Math.abs(amount - c.amount) > 0.004)
    return { ok: false, status: 409, error: (+c.amount).toFixed(2) + " they say they sent is waiting here" + (typeof amount === "number" ? ", not " + amount.toFixed(2) : "") };
  /* S6 fix: rows his Received booked for it, the site not having heard, are money the book carries: never not found */
  if (env.SALT_LEDGER && (await claimBooked(env.SALT_LEDGER, id))) return { ok: false, status: 409, error: "its rows are booked: tap Received again so they are told" };
  return moveClaim(env, c.u, id, { verdict: { kind: "notfound", amount: c.amount } }, by);
}
/* ---- A CLAIM AGAINST THE ACCOUNT, ROW BY ROW, AND ONE TAP (S6 11.15, his decisions D6 and D7) ---------------------------
 * What they say they sent against the account settles the rows they owe on, oldest first: the ENGINE'S allocation
 * (claimAlloc in engine/position.mjs), drawn on his card row by row before his yes. Each row is a Fulfilment of its own,
 * drafted here against the mirror exactly as it will be queued and stored nowhere, and the digest of all of them is
 * what the card sends back. ONE TAP APPROVES EXACTLY THOSE ROWS by the stage 11 road: drafted again, and only if the
 * digest is the one he was shown is each queued with a yes of its own carrying its entry, spent by the drafter only on
 * an exact match; then the site hears Received. Different, the tap is refused with the rows as they now stand and
 * nothing is queued. A figure more than the rows owe is never approved on a tap: the card says what is left over. */
const hex = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
/* S6 fix: MONEY ALREADY ON ITS WAY TO A ROW, by the row's key. What a claim against the account has booked on it, pending or
   approved, that no fold has landed yet; and with the site's orders, what the site knows of an order beyond its row's
   cash (a claim waiting, one received, cash he took: none of them folded yet). An account claim takes each row as owing
   that much less, and an order claim's Received refuses money a claim against the account booked on its row, so the same
   money is never booked on a row twice. */
/* ON ITS WAY UNTIL THE MIRROR HAS IT. The chain marks a row committed before it re-seeds the mirror,
   with a push between (cloud-commit.yml), so for those seconds a folded row was neither on its way by committed_at nor on
   the mirror, and a tap in them saw neither. A row committed after the mirror was seeded (snapshot.at) is still on its way. */
/* the clause is src/way.js onItsWay. `at` is the bound of the book the caller read (boundOf), null for the mirror's own form,
   and left out it is looked up (the Book's latest load in 'book' mode, else null). */
/* every payment on its way to a sale's row: a Fulfilment carrying cash, pending, or approved and not yet in the book read */
async function paysOnWay(db, direction = "SELL", at) {
  if (at === undefined) at = await wayBound(db);
  const rs = await db.prepare("SELECT entry FROM draft WHERE " + onItsWay(at) + " AND (entry LIKE ?1 OR entry LIKE ?2 OR entry LIKE ?3)")
    .bind('%"kind":"Fulfilment"%', '%"kind":"Correction"%', '%"kind":"Payment"%').all();
  const out = [];
  for (const r of rs.results || []) {
    let e = null; try { e = JSON.parse(r.entry); } catch (x) { e = null; }
    const p = e && e.payload;
    if (p && p.mode === "amend" && (direction === "BUY" ? p.direction === "BUY" : p.direction !== "BUY")
      && ((p.kind === "Fulfilment" || p.kind === "Payment" && direction === "BUY") && +p.cash > 0.004
        || p.kind === "Correction" && p.fields && (+p.fields.cash > 0.004 || +p.fields.settledRM > 0.004)))
      out.push(e);
  }
  return out;
}
/* the row a payment names, by its key: the rid first, as the fold finds it, then the key it was queued under */
function rowKeyer(sales) {
  const byRid = new Map();
  for (const s of sales || []) if (s && s.rid) byRid.set(s.rid, POSITION_ENGINE.ovKey(s));
  return (p) => (p.rid && byRid.get(p.rid)) || p.orderKey || null;
}
async function acctInFlight(db, except, way) {
  const by = {};
  for (const e of way || await paysOnWay(db)) {
    const k = e.claimId && e.claimId !== except && e.payload.orderKey;
    if (k) by[k] = +((by[k] || 0) + (+e.payload.cash || 0)).toFixed(2);
  }
  return by;
}
/* WHAT A ROW CAN STILL TAKE, by its key: what the mirror says it owes, the goods and the delivery less
   what was paid, less every payment on its way to it by any road (a claim against the account, a claim of theirs on an
   order, cash at the counter, a payment typed on the desk), a tap's own entry left out. The site's figure for an order
   knows its own moves at once and a claim against the account never; the mirror knows every folded row and nothing on its
   way; a tap that books money answers to both. null where the mirror has no row by that key yet, and there the fold's own
   rule measures. */
export async function rowRoom(db, direction = "SELL", onWay, mirror) {
  /* the book and the payments on their way are two reads that wait on nothing of each other, so both go at once */
  /* S3: the book first, then the payments on their way by ITS bound: a tap whose two reads straddle a load counts a payment once */
  /* a Book that is the source and will not answer is an error, not an empty book: an empty book has no row for any key, and a money tap (Cash received, Received, a restate) would pass a room check that found nothing to check */
  const book = await (mirror ? mirror() : readBook(db)).catch((e) => { if (e instanceof BookDown) throw e; return null; });
  const way = onWay || await paysOnWay(db, direction, boundOf(book));
  const isSale = direction !== "BUY";
  const sales = ((book && book[isSale ? "sales" : "purchases"]) || []).filter((s) => s && !s.cancelled);
  const keyOf = rowKeyer(sales), byRid = new Map(sales.filter((s) => s.rid).map((s) => [s.rid, s]));
  const byKey = new Map(), on = {};
  for (const s of sales) {
    const key = POSITION_ENGINE.ovKey(s);
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(s);
  }
  for (const e of way) { const k = keyOf(e.payload); if (k) (on[k] = on[k] || []).push(e); }
  return Object.assign((key, own) => {
    const matches = key ? byKey.get(key) || [] : [];
    const rid = own && own.payload && own.payload.rid;
    const s = (rid && byRid.get(rid)) || (matches.length === 1 ? matches[0] : null);   /* Fable's M3: a rid whose row is gone keeps the key's guard */
    if (!s) return null;
    const paid = (row) => isSale ? POSITION_ENGINE.txPaid(row) : POSITION_ENGINE.poCash(row);
    /* item 3A: a row found by its rid is read with what is on its way to its key as it stands, and to the key the tap named if that is another */
    const sk = POSITION_ENGINE.ovKey(s), here = (on[sk] || []).concat(key && key !== sk ? on[key] || [] : []);
    const way = +(here.filter((e) => (!own || e.at !== own.at)
      && (!e.payload.rid || e.payload.rid === s.rid)).reduce((n, e) => {
      const p = e.payload;
      return n + (p.kind === "Correction" ? Math.max(0, paid({ ...s, ...p.fields }) - paid(s)) : +p.cash);
    }, 0)).toFixed(2);
    const owes = +Math.max(0, isSale ? POSITION_ENGINE.txOwed(s) - POSITION_ENGINE.txPaid(s)
      : (+s.total || 0) - POSITION_ENGINE.poCash(s)).toFixed(2);
    /* and the units the row has out, which a tap that adds units reads (handPaidTap) */
    return { owes, on: way, left: +Math.max(0, owes - way).toFixed(2), out: isSale ? +(+POSITION_ENGINE.txEffDeliv(s) || 0).toFixed(3) : 0 };
  }, { version: book && book.version });
}
/* and (pay terms V2) the rows of the claimant's orders he has made Ready, by their key, which the engine's
   allocation takes as owing all that is left on them: an order at Ready is due at once, a cash-on-handover one included
   (his C1). Read off the same list, so nothing more is fetched. An order at Ready with no row on the book yet has no key,
   so what it would take is left over, and Received refuses that on a tap until the fold lands it. */
/* A DONE ORDER'S FIGURE IS FINAL, AND IT CAN OUTLIVE WHAT THE BOOK HOLDS. Its key can outlive its row: a row
   moved to the resale account leaves its order naming the old key, which a new row of theirs that day at that figure
   carries, and the order's paid, read against that row's cash, took it as paid. And its paid can outlive the money: a
   Cash received tapped by mistake and corrected off the row stays paid on the site, where no road lowers it. So a done
   order's money is on its way only until the book has it: paid past the ledger's mark of it (queued); its own entries
   queued and not yet drafted, a tap of his held on his yes or queued (the pre-approval's entry) and a claim of theirs the
   reconcile queued (named on the order); and its drafts not yet on the mirror, each by the row it names. */
async function heldPays(db) {
  let rs = [];
  try { rs = (await db.prepare("SELECT entry,entry_at FROM preapproval WHERE status IN ('waiting','differs') AND entry IS NOT NULL").all()).results || []; }
  catch (e) { rs = []; }   /* a store before migrations/0011 */
  return rs.map((r) => { let e = null; try { e = JSON.parse(r.entry); } catch (x) { e = null; } return { at: r.entry_at || null, e }; })
    .filter((p) => p.e && p.e.orderId && p.e.payload && p.e.payload.kind === "Fulfilment" && +p.e.payload.cash > 0.004);
}
/* by the hundred: D1 binds at most 100 values a statement, and a claimant's received claims only grow */
async function draftedOf(db, ids) {
  const out = new Set();
  for (let i = 0; i < ids.length; i += 100) {
    const part = ids.slice(i, i + 100);
    const rs = (await db.prepare("SELECT id FROM draft WHERE id IN (" + part.map((x, j) => "?" + (j + 1)).join(",") + ")").bind(...part).all()).results || [];
    for (const r of rs) out.add(r.id);
  }
  return out;
}
async function inFlight(env, db, c, sales, at) {
  const all = await listOrders(env, true);
  if (!all.ok) return null;
  const by = {}, keyOf = rowKeyer(sales);
  const add = (k, rm) => { rm = +(+rm).toFixed(2); if (k && rm > 0.004) by[k] = +((by[k] || 0) + rm).toFixed(2); };
  const done = new Map(all.orders.filter((o) => o.u === c.u && o.status === "done").map((o) => [o.id, o]));
  /* a claim against the account's own rows are its own; an open order's own moves are read off the site below, which knows
     them at once; the rest (other claims against the account, a payment typed on the desk, a done order's own drafts) are
     on their way to the rows they name */
  for (const e of await paysOnWay(db, "SELL", at)) {
    if ((e.claimId && e.claimId === c.id) || (e.orderId && !done.has(e.orderId))) continue;
    add(keyOf(e.payload), e.payload.cash);
  }
  const wait = (await heldPays(db)).filter((p) => done.has(p.e.orderId)).map((p) => ({ id: p.at, k: keyOf(p.e.payload), rm: p.e.payload.cash }));
  const ix = rowIndex(sales);
  for (const o of done.values()) for (const p of o.payments || []) if (p && p.claim === "received" && p.queued) wait.push({ id: p.queued, k: rowKeyFor(o, ix), rm: p.amount });   /* item 3A: by its rid first */
  const drafted = await draftedOf(db, wait.map((w) => w.id).filter(Boolean));
  for (const w of wait) if (!w.id || !drafted.has(w.id)) add(w.k, w.rm);
  return claimOrderFlight(sales, all.orders, c.u, by, await offBook(db, all.orders.filter((o) => o.u === c.u && o.ledgerKey && !done.has(o.id))));
}
/** Ids of the orders with no row on the book: the ack draft rejected (by him, covered or withdrawn) and no draft approved. One read of the rejected pending drafts; only
    their orders are then read draft by draft. */
export async function offBook(db, orders) {
  const off = new Set();
  if (!db || !orders.length) return off;
  try {
    const want = new Set(orders.map((o) => o.id));
    const rs = await db.prepare("SELECT entry FROM draft WHERE status='rejected' AND entry LIKE ?1").bind('%"status":"Pending"%').all();
    const ids = [...new Set((rs.results || []).map((r) => { try { return JSON.parse(r.entry).orderId; } catch (e) { return null; } }).filter((x) => x && want.has(x)))];
    /* a yes waiting on the pending row, or any draft still pending, keeps the order on the book */
    const live = new Set(((await db.prepare("SELECT order_id FROM preapproval WHERE stage='ack' AND status IN ('waiting','differs')").all()).results || []).map((r) => r.order_id));
    for (const id of ids) {
      if (live.has(id)) continue;
      const all = await draftsOfOrders(db, [id]), ack = all.find((r) => ofStage(r, "ack"));
      if (ack && ack.status === "rejected" && !all.some((r) => r.status === "approved" || r.status === "pending")) off.add(id);
    }
  } catch (e) { /* unreadable: the order counts as it did */ }
  return off;
}
export async function fixtureClaimPreview(snapshot, u, id, generation) {
  if (!/^0000-000[0-2]$/.test(u) || !snapshot?.prepared
    || !Array.isArray(snapshot.account?.sales) || !Array.isArray(snapshot.account?.claims)
    || !Array.isArray(snapshot.orders) || !Number.isInteger(snapshot.account.revision))
    return { ok: false, error: "Publish the new acceptance cases before previewing example claims.", status: 409 };
  const claim = snapshot.account.claims.find((c) => c.id === id && c.u === u);
  if (!claim) return { ok: false, error: "No such acceptance claim.", status: 404 };
  if (claim.state !== "waiting") return { ok: false, error: "That acceptance claim is answered already.", status: 409 };
  const sales = snapshot.account.sales, flight = claimOrderFlight(sales, snapshot.orders, u);
  const adjusted = sales.map((s) => Object.assign({}, s, { cash: +((+s.cash || 0) + (flight.by[POSITION_ENGINE.ovKey(s)] || 0)).toFixed(2) }));
  const allocation = POSITION_ENGINE.claimAlloc(adjusted, "TX0-FIX", claim.amount, flight.ready);
  const hash = await hex(JSON.stringify({ generation, revision: snapshot.account.revision, claim, allocation }));
  return { ok: true, test: true, claim, rows: allocation.rows, left: allocation.left, hash,
    generation, revision: snapshot.account.revision };
}
/* S6 fix: WHAT HIS RECEIVED ALREADY BOOKED FOR A CLAIM. A yes of his on file for any of its rows (queued, drafted, marked
   or spent), or a row of it approved, means Received was given and those rows are the ones he said yes to. A retry after
   the site did not hear tells the site again and queues nothing, however the allocation now falls: a fold since may have
   moved it, and a fresh one booked rows the card never drew, and more than the claim. */
async function claimBooked(db, id) {
  let pres = [];
  try { pres = (await db.prepare("SELECT shown,status FROM preapproval WHERE order_id=?1 AND stage='pay' AND status IN ('waiting','differs','applied') ORDER BY at").bind(id).all()).results || []; }
  catch (e) { pres = []; }   /* a store before migrations/0011 */
  const appr = (await db.prepare("SELECT id FROM draft WHERE status='approved' AND entry LIKE ?1").bind('%"claimId":"' + id + '"%').all()).results || [];
  if (!pres.length && !appr.length) return null;
  return pres.map((p) => { let sh = {}; try { sh = JSON.parse(p.shown || "{}") || {}; } catch (e) { sh = {}; }
    return { key: sh.row || null, date: sh.date || null, owed: sh.owed != null ? sh.owed : null, rm: +((sh.figures || {}).amount) || 0, flags: sh.flags || [], state: p.status }; });
}
/** POST /claims/<id>/preview: the rows the claim settles, drafted, stored nowhere; or, once Received booked them, those rows. */
export async function claimPreview(env, id, mirror) {
  const f = await findClaim(env, id);
  if (!f.ok) return f;
  const c = f.claim, db = env.SALT_LEDGER;
  if (!c.code) return { ok: false, status: 409, error: "no desk code is mapped to this account yet: publish the statements again" };
  if (!db) return { ok: false, status: 503, error: "the desk has no ledger binding, so no row can be drafted" };
  if (c.state !== "waiting") return { ok: false, status: 409, error: "that claim is answered already" };
  const booked = await claimBooked(db, c.id);
  if (booked) return { ok: true, claim: c, rows: booked, left: 0, booked: true, own: [] };
  const book = await (mirror ? mirror() : readBook(db));
  const fl = await inFlight(env, db, c, book.sales || [], boundOf(book));
  if (!fl) return { ok: false, status: 503, error: "the site's orders could not be read, so the rows it settles cannot be drawn" };
  const { alloc, entries } = claimRows(book, c, fl);
  const rows = [], own = [];
  for (let i = 0; i < entries.length; i++) {
    const d = draftRow(entries[i], book);
    if (d.skip) return { ok: false, status: 409, error: "the row of " + (alloc.rows[i].date || "no date") + " would not draft: " + d.skip };
    const digest = await stageDigest("pay", entries[i], d, null);
    rows.push(Object.assign({}, alloc.rows[i], { flags: d.flags || [] }));
    own.push({ entry: entries[i], digest, flags: d.flags || [] });
  }
  const hash = await hex(JSON.stringify({ claim: c.id, amount: +c.amount, left: alloc.left, rows: own.map((x) => x.digest) }));
  return { ok: true, claim: c, rows, left: alloc.left, hash, own };
}
/** POST /claims/<id>/received {hash}: his one tap on the rows drawn. */
export async function claimReceived(env, id, body, by, now, mirror) {
  const at = now || new Date();
  mirror = mirror || (env.SALT_LEDGER ? bookOnce(env.SALT_LEDGER) : null);
  const pv = await claimPreview(env, id, mirror);
  if (!pv.ok) return pv;
  const own = pv.own, db = env.SALT_LEDGER;
  delete pv.own;
  /* booked already: the site is told again, and nothing more is queued or approved */
  if (pv.booked) {
    const r = await moveClaim(env, pv.claim.u, id, { verdict: { kind: "received", amount: pv.claim.amount } }, by);
    return Object.assign({ ok: r.ok, again: true, rows: [], approved: [] },
      r.ok ? { claim: r.claim, push: r.push } : { status: r.status, error: "the rows are booked, but the site was not told: " + r.error });
  }
  /* S6 fix: RECEIVED, ON THE BOOK ALREADY: more than their rows owe, because he recorded it by hand, so it books nothing */
  if (body && body.covered === true) {
    if (!(pv.left > 0.004)) return { ok: false, status: 409, error: "their rows owe all of it: answer it Received" };
    const r = await moveClaim(env, pv.claim.u, id, { verdict: { kind: "received", amount: pv.claim.amount, covered: true } }, by);
    return Object.assign({ ok: r.ok, covered: true, rows: [], approved: [] }, r.ok ? { claim: r.claim, push: r.push } : { status: r.status, error: r.error });
  }
  if (!body || typeof body.hash !== "string") return { ok: false, status: 400, error: "Received answers the rows drawn: send the digest the preview gave" };
  if (pv.hash !== body.hash) return { ok: false, status: 409, differs: true, error: "the rows have changed since the card drew them: look at them again", preview: pv };
  if (pv.left > 0.004) return { ok: false, status: 409, error: pv.left.toFixed(2) + " of it is more than their rows owe, so it is not approved on a tap: answer Received, on the book already, if you recorded it by hand, or Not found" };
  if (!own.length) return { ok: false, status: 409, error: "no row of theirs owes anything to settle" };
  const pres = [];
  for (let i = 0; i < own.length; i++) {
    const e = own[i].entry;
    const was = await db.prepare("SELECT status FROM draft WHERE id=?1").bind(e.at).first();
    if (was && was.status === "rejected") return { ok: false, status: 409, error: "the row of " + (pv.rows[i].date || "no date") + " was rejected: answer it under Approve" };
    const preId = await recordPre(db, { order_id: id, u: pv.claim.u, stage: "pay", hash: own[i].digest, entry: e, by,
      at: new Date(at.getTime() + i).toISOString(), shown: { claim: id, figures: { amount: e.payload.cash }, row: pv.rows[i].key, date: pv.rows[i].date || null, owed: pv.rows[i].owed, flags: own[i].flags } });
    if (!was) await queueSale(env, e, false, mirror);
    await db.prepare("UPDATE preapproval SET entry_at=?1, entry=?2 WHERE id=?3").bind(e.at, JSON.stringify(e), preId).run();
    pres.push(preId);
  }
  const fresh = bookOnce(db);   /* D6, as at Accept: the drafter's own read, shared with the yes each row tests */
  const drafted = pres.length ? await runDrafter(env, { mirror: fresh }) : null;
  const book = pres.length ? await fresh() : null;
  const rows = [];
  for (const preId of pres) {
    let pre = await preById(db, preId);
    if (pre.status === "waiting") { await settlePre(db, pre, book); pre = await preById(db, preId); }
    rows.push({ draft: pre.entry_at, state: pre.status });
  }
  const r = await moveClaim(env, pv.claim.u, id, { verdict: { kind: "received", amount: pv.claim.amount } }, by);
  return Object.assign({ ok: r.ok, rows, drafted, approved: rows.filter((x) => x.state === "applied").map((x) => x.draft) },
    r.ok ? { claim: r.claim, push: r.push } : { status: r.status, error: "the rows are booked, but the site was not told: " + r.error });
}

/** One claim against an account, waiting or answered, with its code. */
export async function findClaim(env, id) {
  const r = await listClaims(env, true);
  if (!r.ok) return { ok: false, status: 503, error: r.error };
  const c = r.claims.find((x) => x.id === id);
  return c ? { ok: true, claim: c } : { ok: false, status: 404, error: "no such claim" };
}
/** His answer on a claim against the account, relayed to the site, which wakes them. */
export async function moveClaim(env, u, id, body, by) {
  const r = await site(env, "/desk/claims/" + encodeURIComponent(u) + "/" + encodeURIComponent(id), {
    method: "POST", headers: Object.assign({ "content-type": "application/json" }, byHead(by)), body: JSON.stringify(body || {}) });
  if (!r) return { ok: false, status: 503, error: "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)" };
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !b.ok) return { ok: false, status: r.status, error: b.error || ("the statements site answered http " + r.status) };
  const users = await usersMap(env);
  return { ok: true, claim: Object.assign({ code: users[b.claim.u] || null }, b.claim), push: b.push };
}

/** POST /orders/<id>/cash {amount}: cash taken at the counter. The site's cash event marks the order paid at once, which
 *  stops the chase, and the Fulfilment is the desk's own entry, queued when the first row is on the book (deskPass). */
export async function cashOrder(env, id, body, by, now, mirror) {
  const again = await stepAgain(env, id, body, "cash");
  if (again) return again;
  mirror = mirror || (env.SALT_LEDGER ? bookOnce(env.SALT_LEDGER) : null);   /* the room's read and the tap's are one */
  const rej = await rejectedOf(env.SALT_LEDGER, id, "cash");
  const room = env.SALT_LEDGER ? await rowRoom(env.SALT_LEDGER, "SELL", undefined, mirror) : null;
  return stageTap(env, id, body, by, now, "cash", (o, at) => underRid(cashTap(o, at, body, { rej, room }), body), mirror);
}

/** POST /orders/<id>/handpaid {amount, qty}: HANDED OVER AND PAID, IN ONE
 *  TAP. Every unit still to go out handed over and exactly what is owed taken in cash, booked as ONE Fulfilment carrying both (engine/stages.mjs
 *  handPaidTap), his yes filed at the cash stage, since it is the desk's own payment entry like Cash received's (a rejected one is offered again
 *  as a cash). The site hears both in one step and wakes them once (decideHandPaid). Any other figure is the two taps. */
export async function handPaidOrder(env, id, body, by, now, mirror) {
  const { rid, ...rest } = body || {}, db = env.SALT_LEDGER;
  mirror = mirror || (db ? bookOnce(db) : null);   /* the room's read and the tap's are one */
  /* a request id his yes already carries is that tap again (its answer was lost): the same step is sent again, never a second */
  const kept = rid && db ? await yesUnder(db, id, rid) : null;
  let r;
  if (kept) r = await handPaidAgain(env, id, kept, rest, now || new Date(), mirror);
  else {
    const room = db ? await rowRoom(db, "SELL", undefined, mirror) : null, rej = await rejectedOf(db, id, "cash"), rejMove = await rejectedOf(db, id, "move");
    r = await stageTap(env, id, rest, by, now, "cash", (o, at) => handPaidTap(o, at, rest, { room, rid, rej, rejMove }), mirror);
  }
  /* and a refusal that settles it says so, for Salt Admin to let its hold go (nothing was booked or sent): a 4xx of the tap's own, never the once-guard's */
  return !r.ok && !r.code && r.status >= 400 && r.status < 500 ? Object.assign(r, { code: "final" }) : r;
}
/** His yes at the cash stage that carries this request id, or null: the newest, read whole, since LIKE alone could match a longer id. */
async function yesUnder(db, id, rid, stage = "cash") {
  const rs = await db.prepare("SELECT id,status,shown,entry_at,tapped_by,at FROM preapproval WHERE order_id=?1 AND stage=?3 AND shown LIKE ?2 ORDER BY id DESC").bind(id, '%"rid":"' + rid + '"%', stage).all();
  return (rs.results || []).find((x) => { try { return JSON.parse(x.shown).rid === rid; } catch (e) { return false; } }) || null;
}
/* a step of cash or units carries its request id to the site, as handed over and paid's does (src/worker.js names it) */
const underRid = (b, body) => { if (b && b.site && body && body.rid) b.site.rid = body.rid; return b; };
/** A TAP OF CASH OR UNITS SENT AGAIN UNDER ITS REQUEST ID, where the site's answer to the first was lost: the step its yes holds
 *  is sent again as it was, which the order book answers once, or takes now on the figures it was measured on. Null: no yes holds the id, so it is a
 *  tap like any other. A cash yes the desk let go once it was queued is never sent again (handPaidAgain's M-A); one voided unqueued was surely
 *  refused, so it is a tap like any other. A hand-over's yes books nothing itself, so its step is sent again whatever became of the yes: at worst the
 *  row the site makes waits under his Approve. */
const MOVED_SINCE = "that handover was recorded once already, and the order has moved since: read it again";
const CLOSE_MOVED = "the order's figures changed since that was sent, so it was not sent again: read it again";
/* what he saw owed has moved, by the order book's word or, where it refused for another reason (the order done meanwhile), by the order itself: the code that lets
   Salt Admin's hold on the cash go, since no Retry of it can land */
const SITE_MOVED = "the order moved since this was measured: read it again";   /* stmt/orders.js MOVED_SAYS, a change to it turns test/staff.mjs T22 red */
const owedMoved = (r, body, o) => body && typeof body.due === "number" && (r.error === SITE_MOVED
  || (o && Math.abs((+o.total || 0) + (+o.delivery || 0) - (+o.paid || 0) - (+o.credit || 0) - (+o.claimed || 0) - body.due) >= 0.005)) ? Object.assign({}, r, { code: "moved", error: OWED_MOVED }) : r;
async function stepAgain(env, id, body, stage) {
  const rid = body && body.rid, db = env.SALT_LEDGER, kept = rid && db ? await yesUnder(db, id, rid, stage) : null;
  if (!kept) return null;
  const shown = JSON.parse(kept.shown), step = (shown.site || {})[stage === "cash" ? "cash" : "handover"], is = stage === "cash" ? body.amount : body.qty;
  if (!step || Math.abs((stage === "cash" ? +step.amount : +step.units) - is) > 0.0004) return { ok: false, status: 409, code: "named", error: "That request id already names different content." };
  if (stage === "cash" && kept.status === "void") {
    if (!shown.retired && !kept.entry_at) return null;
    return { ok: false, status: 409, code: "split", error: "the desk let this yes go (" + (shown.retired || "its row was rejected") + "): look at the order on the Desk" };
  }
  const f = await findOrder(env, id);
  if (!f.ok) return f;
  const o = f.order;
  /* the review's M1: a close carries the goods it was worked out at, so one that never landed on an order whose figures have moved since is not sent as it was, and its
     yes is let go. An order closed at those units is where it landed, or another did alike: it is sent, and answered once */
  if (step.close && !(o.closed && Math.abs(+o.qty - +step.units) < 0.0004) && Math.abs(POSITION_ENGINE.closeGoods(o.total, +o.qty, +step.units) - (+step.total)) > 0.004) {
    await db.prepare("UPDATE preapproval SET status='void', decided_at=?1 WHERE id=?2 AND status='waiting' AND entry_at IS NULL").bind(new Date().toISOString(), kept.id).run();
    return { ok: false, status: 409, fresh: true, error: CLOSE_MOVED };
  }
  const r = await moveOrder(env, o.u, id, shown.site, kept.tapped_by).catch((e) => ({ ok: false, status: 502, error: String((e && e.message) || e) }));
  if (r.ok) {
    await overOlder(db, id, stage, kept.at, kept.id); await standAgain(db, kept.id);
    /* units he handed over by an earlier tap, whose order has moved since by another, are answered as recorded and moved nothing now: he is told, never
       "sent". `fresh` lets Salt Admin's request id go, so his next tap is a new one. A staff tap names what it was measured on, so theirs is never this one */
    if (stage === "move" && r.again && !shown.staff && Math.abs((+r.order.moved || 0) - +step.units) > 0.0004) return { ok: false, status: 409, fresh: true, error: MOVED_SINCE };
    return { ok: true, order: Object.assign(o, { moved: r.order.moved, paid: r.order.paid, status: r.order.status }), push: r.push || null, again: true, preapproval: { stage, again: kept.id } };
  }
  if (!siteSure(r)) return UNSURE;
  const v = await db.prepare("UPDATE preapproval SET status='void', decided_at=?1 WHERE id=?2 AND status='waiting' AND entry_at IS NULL").bind(new Date().toISOString(), kept.id).run();
  /* nothing let go: the yes was queued, so the two disagree; or the pass was told no in the same moment and let it go already, which is a refusal like any other */
  if (stage === "cash" && v && v.meta && v.meta.changes === 0) {
    const now = await preById(db, kept.id);
    if (!(now && now.status === "void" && !now.entry_at)) return { ok: false, status: 409, code: "split", error: "the desk holds this cash, but the Counter refused it (" + r.error + "): look at the order on the Desk" };
  }
  return owedMoved(r, body, o);
}
/** A handed over and paid tapped again under its request id: the step his yes holds is sent again as it was. Taken (the order book's again where the first
 *  landed, or the step applied now), the yes stands, put back to waiting if the first tap voided it, so deskPass books it; surely refused, a yes not yet
 *  queued is voided and the tap says why; lost again, nothing moves and the tap is still not confirmed. */
async function handPaidAgain(env, id, kept, body, at, mirror) {
  let shown = {};
  try { shown = JSON.parse(kept.shown) || {}; } catch (e) { shown = {}; }
  const site = shown.site || {};
  /* a code of its own, never "final", since the yes the id names may be live and Salt Admin's hold must stand */
  if (!site.handover || !site.cash || Math.abs(+site.handover.units - (+body.qty)) > 0.0004 || Math.abs(+site.cash.amount - (+body.amount)) > 0.004)
    return { ok: false, status: 409, code: "named", error: "That request id already names different content." };
  const db = env.SALT_LEDGER, f = await findOrder(env, id);
  if (!f.ok) return f;
  const o = f.order;
  /* A YES LET GO BY ANYTHING BUT THIS TAP'S OWN SURE REFUSAL IS NEVER BROUGHT BACK. The tie-out retires one the book holds
     already (its shown.retired), and a rejected row voids one that was queued (its entry_at): put back to waiting, either would be booked a second time.
     Nothing is sent: the Desk and the Counter are looked at by hand */
  if (kept.status === "void" && (shown.retired || kept.entry_at))
    return { ok: false, status: 409, code: "split", error: "the desk let this yes go (" + (shown.retired || "its row was rejected") + "): look at the order on the Desk" };
  /* and one this tap voided is sent again only where every check of the tap still passes on the order as it stands (written off, a rejected step, a unit
     out, a claim, the figure owed, the day, the row's room), since the site never applied it */
  if (kept.status === "void") {
    if (!ROWED_ON_SITE.includes(o.status) || !o.ledgerKey) return { ok: false, status: 409, error: "this order is " + o.status + ", so there is nothing to record against it" };
    const room = await rowRoom(db, "SELL", undefined, mirror), rej = await rejectedOf(db, id, "cash"), rejMove = await rejectedOf(db, id, "move");
    const b = handPaidTap(o, at, body, { room, rid: shown.rid, rej, rejMove });
    if (b.again || b.error) return Object.assign({ ok: false, status: b.status || 409, error: b.error || "a rejected cash payment waits on this order: offer it again first" }, b.code ? { code: b.code } : {});
  }
  /* idea 6a: the step goes again under the code of the tap whose yes holds it, one tap, one code ("Counter Admin" names none) */
  const r = await moveOrder(env, o.u, id, site, kept.tapped_by).catch((e) => ({ ok: false, status: 502, error: String((e && e.message) || e) }));
  if (r.ok) {
    if (kept.status === "void") await db.prepare("UPDATE preapproval SET status='waiting', decided_at=NULL WHERE id=?1 AND status='void'").bind(kept.id).run();
    o.moved = r.order.moved; o.paid = r.order.paid; o.status = r.order.status;
    return Object.assign({ ok: true, order: o, push: r.push || null, preapproval: { stage: "cash", again: kept.id } }, kept.status === "void" ? {} : { again: true });
  }
  if (!siteSure(r)) return UNSURE;
  if (kept.status === "waiting" && !kept.entry_at) await db.prepare("UPDATE preapproval SET status='void', decided_at=?1 WHERE id=?2 AND status='waiting' AND entry_at IS NULL").bind(new Date().toISOString(), kept.id).run();
  else if (kept.status !== "void") return { ok: false, status: 409, code: "split", error: "the desk holds this handover and cash, but the Counter refused it (" + r.error + "): look at the order on the Desk" };
  return r;
}

/** POST /_internal/maker/orders/<id>/hold {rid}: whether Salt Admin's cash hold on this order, kept on one device under
 *  the cash's own request id, is stale (engine/stages.mjs holdStale): the order closed and no money on its way by any road. Read only, as a preview
 *  is: it writes nothing to D1, KV or the Book, books nothing and moves no money; the device forgets its hold only on { stale: true }. The book is read
 *  first, so one that will not answer refuses (503) and is never read as empty; so does any read that fails, and a mirror with no snapshot, one being
 *  seeded, as previewAck refuses it. Every payment on its way is read once, by the bound of that book: the row's room is
 *  read off it, and one naming this order by its id counts whatever row it finds, a cancelled row or none (holdStale's `named`). */
export async function holdOrder(env, id, body, mirror) {
  const db = env.SALT_LEDGER, unread = { ok: false, status: 503, code: "unread", error: "the book could not be read, so the cash hold stands: try again in a minute" };
  if (!db) return unread;
  const f = await findOrder(env, id);
  if (!f.ok) return f;
  try {
    mirror = mirror || bookOnce(db);
    const book = await mirror();
    if (book.version == null) return unread;
    const way = await paysOnWay(db, "SELL", boundOf(book));
    const room = await rowRoom(db, "SELL", way, mirror);
    const live = !!(await db.prepare("SELECT 1 AS one FROM preapproval WHERE order_id=?1 AND stage IN ('pay','cash') AND status IN ('waiting','differs') LIMIT 1").bind(id).first());
    /* the cash's own record, read by the one key makerOrderOnce keeps it under (src/maker-request.js), and only a cash's (or, a handed over and paid's, whose hold is a cash hold) */
    const rec = await db.prepare("SELECT operation,response FROM maker_request WHERE id=?1").bind(orderRequestId(body.rid)).first();
    const v = holdStale(f.order, { room, named: way.some((e) => e && e.orderId === id), live, request: rec && [orderOperation("cash"), orderOperation("handpaid")].includes(rec.operation) ? rec : null });
    return v.stale ? { ok: true, stale: true, recorded: v.recorded } : Object.assign({ ok: false }, v);
  } catch (e) { return unread; }
}

/** POST /orders/<id>/restate {qty, total, delivery}: his decision, that EVERYTHING ON AN AGREED ORDER IS AMENDABLE,
 *  the size, the goods' price and the delivery charge. One Correction restating the row, for approval, the digest of what he
 *  was shown; the floor holds at the size and the board is never repriced, the row waits for money on its way to it
 *  (rowRoom, which the fold's payFault repeats), under what is paid the fold raises the refund, and one
 *  amendment is in flight at a time. */
export async function restateOrder(env, id, body, by, now, mirror) {
  mirror = mirror || (env.SALT_LEDGER ? bookOnce(env.SALT_LEDGER) : null);   /* the room's read, the book's and the tap's are one */
  const db = env.SALT_LEDGER;
  const room = db ? await rowRoom(db, "SELL", undefined, mirror) : null;
  const book = mirror ? await mirror().catch(() => null) : null;
  const earlier = db ? await db.prepare("SELECT id,status,committed_at FROM draft WHERE entry LIKE ?1 AND entry LIKE '%\"status\":\"Amendment\"%' ORDER BY id DESC").bind('%"orderId":"' + id + '"%').all().catch(() => ({ results: [] })) : { results: [] };
  const live = db ? await livePre(db, id, "amend").catch(() => null) : null;
  return stageTap(env, id, body, by, now, "amend", async (o, at) => {
    const st = o.wayHeld && db ? await wayStatus(db, o) : null, owed = st && st.status === "rejected" ? wayOwed(o, orderRow(book, o), st.status) : null;
    if (owed && at.getTime() - Date.parse(st.at) < BACK_MS) return { status: 409, error: PUTTING_BACK };
    const b = restateTap(o, at, body, { book, room, earlier: earlier.results || [], live });
    /* the order holds the change of way that his Approve or Reject is still to decide, so the return leg can put back the way it replaced (wayOwed) */
    if (b.entry && b.site.restate.mode) b.site.restate.held = wayHeldOf(o, at.toISOString(), b.site.restate.mode, owed ? owed.mode : undefined);
    return b;
  }, mirror);
}

/** POST /orders/<id>/lower {paid?, moved?, why}: what is paid or handed over, taken back from
 *  Salt Admin's Change sheet with his reason. One Correction of the row for Approve (engine/stages.mjs lowerTap), read against the book with its
 *  refunds, the room and the order's earlier amendments, as a restate is; the order comes down at the tap, told as changed. */
export async function lowerOrder(env, id, body, by, now, mirror) {
  mirror = mirror || (env.SALT_LEDGER ? bookOnce(env.SALT_LEDGER) : null);
  const db = env.SALT_LEDGER;
  const room = db ? await rowRoom(db, "SELL", undefined, mirror) : null;
  const raw = mirror ? await mirror().catch(() => null) : null;
  const book = raw && db ? await withRefunds(db, raw).catch(() => null) : raw;
  const earlier = db ? await db.prepare("SELECT id,status,committed_at FROM draft WHERE entry LIKE ?1 AND entry LIKE '%\"status\":\"Amendment\"%' ORDER BY id DESC").bind('%"orderId":"' + id + '"%').all().catch(() => ({ results: [] })) : { results: [] };
  const live = db ? await livePre(db, id, "amend").catch(() => null) : null;
  return stageTap(env, id, body, by, now, "amend", (o, at) => lowerTap(o, at, body, { book, room, earlier: earlier.results || [], live }), mirror);
}

/* ---- OFFERED AGAIN (S11 11.13, D6) ----------------------------------------------------------------
 * A row he rejects under Approve is written back onto its order (rejectedOnOrder), and the move that made it
 * is OFFERED AGAIN: the card's own tap for that stage (Accept, Collected, Received, Cash received) or
 * `/again {stage}` queues the same move under a FRESH ENTRY, a new moment and so a new draft id, because the
 * rejected id is refused for good. It is his yes like any other tap, spent only if the fresh row equals what
 * he was shown. The rejected entry is the move: its figures and its day are kept, and only its moment is new.
 * GET /orders says which stages an order has to offer again (`again`), read off the drafts. */
const STATUS_OF_STAGE = { ack: "Pending", pay: "Payment", cash: "Payment", move: "Handover", cancel: "Cancellation", amend: "Amendment" };
const STAGE_WORD = { ack: "pending row", pay: "payment", cash: "cash payment", move: "handover", cancel: "cancellation", amend: "amendment" };
async function draftsOfOrders(db, ids) {   /* one order's, in practice: ids holds one */
  const rs = await db.prepare("SELECT id,status,decided_by,entry FROM draft WHERE entry LIKE ?1 ORDER BY id DESC").bind('%"orderId":"' + ids[0] + '"%').all();
  const want = new Set(ids);
  return (rs.results || []).map((r) => { try { return Object.assign({}, r, { entry: JSON.parse(r.entry) }); } catch (e) { return null; } })
    .filter((r) => r && r.entry && want.has(r.entry.orderId));
}
/* a close (S11 11.9) is Collected's too: its row restates what was handed over */
const ofStage = (r, stage) => (stage === "move" ? ["Handover", "Close"].includes(r.entry.status) : r.entry.status === STATUS_OF_STAGE[stage])
  && (stage === "pay" ? !r.entry.counter : stage === "cash" ? !!r.entry.counter : true);
/* he rejected it: a withdrawal's drop (11.10) is filed rejected too, and is not his */
/* 'covered' and 'covered:<rid>' (the hand row that holds the cash) are the same filing */
const isCovered = (by) => by === "covered" || String(by || "").startsWith("covered:");
const rejectedByHim = (d) => !!d && d.status === "rejected" && !["withdrawn", "notfound"].includes(d.decided_by) && !isCovered(d.decided_by);   /* S6: nor a claim not found, or on the book already */
/** The newest draft of a stage for an order, when it is one he rejected; else null. */
export async function rejectedOf(db, id, stage) {
  if (!db) return null;
  try { const d = (await draftsOfOrders(db, [id])).find((r) => ofStage(r, stage)); return rejectedByHim(d) ? d : null; }
  catch (e) { return null; }
}
/** Which stages each order has to offer again, for the card: { <order id>: [stage, ...] }. */
export async function againOf(db, ids) {
  const out = {};
  if (!db || !ids.length) return out;
  /* the card polls this, so it reads the few rows he rejected, and only their orders' drafts, never every site draft */
  let hit = [];
  try {
    const rs = await db.prepare("SELECT entry FROM draft WHERE status='rejected' AND entry LIKE ?1").bind('%"orderId":"%').all();
    const want = new Set(ids);
    hit = [...new Set((rs.results || []).map((r) => { try { return JSON.parse(r.entry).orderId; } catch (e) { return null; } }).filter((x) => x && want.has(x)))];
  } catch (e) { return out; }
  /* each order's drafts are their own question of the store: asked together, the stages of one still in their own order */
  await Promise.all(hit.map(async (id) => {
    let all = [];
    try { all = await draftsOfOrders(db, [id]); } catch (e) { return; }
    for (const st of Object.keys(STATUS_OF_STAGE)) if (rejectedByHim(all.find((r) => ofStage(r, st)))) (out[id] = out[id] || []).push(st);
  }));
  return out;
}
/** What Not needed may cover on an order: { whole, stages }. Whole when his ack was rejected and no draft on the order is approved (no row on the book). */
export async function dropMode(db, id) {
  const all = await draftsOfOrders(db, [id]);
  const stages = Object.keys(STATUS_OF_STAGE).filter((st) => rejectedByHim(all.find((r) => ofStage(r, st))));
  return { whole: stages.includes("ack") && !all.some((r) => r.status === "approved"), stages };
}
/** POST /orders/<id>/again {stage}: a payment, cash payment, handover or cancellation he rejected, offered again. */
export async function againOrder(env, id, body, by, now, mirror) {
  mirror = mirror || (env.SALT_LEDGER ? bookOnce(env.SALT_LEDGER) : null);   /* the room's read and the preview's are one */
  const at = now || new Date();
  const stage = String((body && body.stage) || "");
  /* a rejected step he says is on the book already is filed 'covered', so it is offered no more. Whole-order mode: his ack was rejected and no
     draft is approved, so the order has no row and every rejected stage but pay goes; with a row, only cancel, move or amend, named. All or none. */
  if (body && body.drop === true) {
    const f = await findOrder(env, id);
    if (!f.ok) return f;
    const db = env.SALT_LEDGER;
    if (!db) return { ok: false, status: 503, error: "the desk has no ledger binding, so no row can be filed" };
    const m = await dropMode(db, id);
    let want;
    if (m.whole) {
      if (body.stage !== undefined && body.stage !== "") return { ok: false, status: 400, error: "this order has no row on the book: Not needed covers the whole order" };
      if (m.stages.includes("pay")) return { ok: false, status: 409, error: "answer their payment claim with Received first: on the book already" };
      want = m.stages;
    } else {
      if (!["cancel", "move", "amend"].includes(stage)) return { ok: false, status: 400, error: "pay and cash are answered by Received or Cash, on the book already; a pending row by Accept again" };
      want = m.stages.includes(stage) ? [stage] : [];
    }
    for (const st of want) { const lv = await livePre(db, id, st); if (lv && (lv.status === "waiting" || lv.status === "differs")) return { ok: false, status: 409, error: "the " + STAGE_WORD[st] + " is offered again already: let it land first" }; }
    const o = f.order;
    let onRow = null, taken = false, known = [];
    if (m.whole && (+o.paid || 0) > 0) {
      /* money paid on the site is on the book already, or Not needed would strand it: a cash Fulfilment covered never lands, and a paid cancellation owes a refund */
      if (want.includes("cancel")) return { ok: false, status: 409, error: "a paid cancellation owes a refund; send it again" };
      const book = await (mirror || bookOnce(db))().catch(() => null), party = partyOnBook(o, o.code), day = String(o.at || "").slice(0, 10);
      /* a site order's own row is no proof of another's cash: rows are told apart by key, the keys of every site order's row being known */
      const all = await listOrders(env, true), offs = await offBook(db, all.ok ? all.orders : []);
      /* an order with no row on the book has no row of its own: the hand row that covers it may bear its key */
      const ix = rowIndex((book && book.sales) || []), own = new Set((all.ok ? all.orders : []).filter((x) => !offs.has(x.id)).map((x) => rowKeyFor(x, ix)).filter(Boolean));   /* item 3A: by its rid first */
      const cands = ((book && book.sales) || []).filter((r) => r && r.rid && !r.cancelled && !own.has(POSITION_ENGINE.ovKey(r)) && r.customer === party
        && (r.product || "salt") === (o.product || "salt") && String(r.date || "") >= day);
      /* and one hand row proves the cash of as many orders as it holds: what other orders were covered against it is spoken for */
      for (const r of cands) {
        if ((+r.cash || 0) + 0.004 < (+o.paid || 0)) continue;
        const rs = await db.prepare("SELECT entry FROM draft WHERE decided_by=?1").bind("covered:" + r.rid).all();
        const ids = new Set((rs.results || []).map((x) => { try { return JSON.parse(x.entry).orderId; } catch (e) { return null; } }).filter((x) => x && x !== id));
        const spoken = (all.ok ? all.orders : []).filter((x) => ids.has(x.id)).reduce((n, x) => n + (+x.paid || 0), 0);
        if ((+r.cash || 0) + 0.004 >= spoken + (+o.paid || 0)) { onRow = r; known = [...ids, id]; break; }
        taken = true;
      }
      if (!onRow) return { ok: false, status: 409, error: taken ? "that row's cash is already spoken for" : "record the cash on the row first" };
      if (!/^[A-Za-z0-9_-]+$/.test(String(onRow.rid))) return { ok: false, status: 409, error: "that row's id cannot be filed against" };
    }
    const found = [];
    for (const st of want) { const d = await rejectedOf(db, id, st); if (d) found.push({ st, id: d.id, by: d.decided_by }); }
    const label = onRow ? "covered:" + onRow.rid : "covered";
    if (found.length) {
      /* ONE statement covers every draft, so the cover is all or none: its guard refuses if a yes is waiting on ANY covered stage or, against a hand row,
         if another order's cover on that row landed outside the ones the sum read (that would spend the same cash twice) */
      const args = [label, id], ph = (v) => { args.push(v); return "?" + args.length; };
      const idIn = found.map((x) => ph(x.id)).join(","), stIn = found.map((x) => ph(x.st)).join(",");
      const hold = onRow ? " AND NOT EXISTS (SELECT 1 FROM draft d2 WHERE d2.decided_by=" + ph(label) + " AND json_extract(d2.entry,'$.orderId') NOT IN (" + known.map((k) => ph(k)).join(",") + "))" : "";
      const guard = " AND NOT EXISTS (SELECT 1 FROM preapproval WHERE order_id=?2 AND stage IN (" + stIn + ") AND status IN ('waiting','differs'))" + hold;
      /* early refusal before the write; the guard in the statement is what closes the race */
      const live = await db.prepare("SELECT 1 AS x FROM preapproval WHERE order_id=?1 AND stage IN (" + found.map((_, i) => "?" + (i + 2)).join(",") + ") AND status IN ('waiting','differs')").bind(id, ...found.map((x) => x.st)).first();
      if (live) return { ok: false, status: 409, error: "a yes is waiting on one of those steps: let it land first" };
      const res = await db.prepare("UPDATE draft SET decided_by=?1 WHERE id IN (" + idIn + ") AND status='rejected'" + guard).bind(...args).run();
      const n = res && res.meta && res.meta.changes;
      if (n !== found.length) {
        /* the one statement changed nothing, or (a draft no longer rejected) only some: put back what it changed, so no order is left part-covered */
        if (n > 0) for (const x of found) await db.prepare("UPDATE draft SET decided_by=?1 WHERE id=?2 AND decided_by=?3").bind(x.by, x.id, label).run();
        return { ok: false, status: 409, error: "a yes landed on one of those steps meanwhile: read the order again" };
      }
    }
    const dropped = found.map((x) => x.st);
    return Object.assign({ ok: true, order: f.order, dropped }, onRow ? { row: onRow.rid || null } : {});
  }
  if (!["pay", "cash", "move", "cancel", "amend"].includes(stage)) return { ok: false, status: 400, error: "offer again a pay, cash, move, cancel or amend; a pending row is offered again by Accept, against its preview" };
  const f = await findOrder(env, id);
  if (!f.ok) return f;
  const o = f.order, db = env.SALT_LEDGER;
  if (!o.code) return { ok: false, status: 409, error: "no desk code is mapped to this account yet: publish the statements again" };
  if (!db) return { ok: false, status: 503, error: "the desk has no ledger binding, so no row can be drafted" };
  const rej = await rejectedOf(db, id, stage);
  if (!rej) return { ok: false, status: 409, error: "there is no rejected " + STAGE_WORD[stage] + " on this order to offer again" };
  const live = await livePre(db, id, stage);
  if (live && live.status === "waiting" && live.entry) return { ok: false, status: 409, error: "that " + STAGE_WORD[stage] + " is offered again already and is being drafted" };
  if (stage === "move" && Math.abs((+o.moved || 0) - (+((rej.entry.payload.fields || {}).deliveredQty) || 0)) > 0.0004)
    return { ok: false, status: 409, error: "the order has moved on since that handover: record the handover as it stands" };
  const entry = againEntry(rej.entry, o, at);   /* V4a: a move rejected before the row key named the product is offered again under the key as it is now */
  /* and a change offered again names the order's own row, which the first may have been drafted without */
  if (stage === "amend" && entry.payload && !entry.payload.rid) {
    const rid = o.rid || await acceptRid(db, o);
    if (rid) entry.payload = Object.assign({}, entry.payload, { rid });
    else if (untied(await mirror(), entry.payload)) return { ok: false, status: 409, error: UNTIED };
  }
  /* a payment offered again answers to what the row can still take, as the tap that made it does now */
  if (stage === "pay" || stage === "cash") { const past = pastRoom(await rowRoom(db, "SELL", undefined, mirror), againRoomOrder(o, rej, stage), entry, "offered again", false, stage === "cash"); if (past) return Object.assign({ ok: false }, past); }
  const pv = await stagePreview(env, o, stage, entry, mirror);
  if (!pv.ok) return pv;
  /* a close offered again restates the row once more, so later stages wait for it under the name it will leave, as the
     reconcile had them wait when it first queued it */
  /* and a change of way offered again is the one the order's way stands on from here */
  if (stage === "amend" && entry.payload && entry.payload.way) {
    const m = await markOrder(env, o.u, id, { wayHeld: Object.assign(wayHeldOf(o, at.toISOString(), entry.payload.way.to, o.mode === entry.payload.way.to ? entry.payload.way.was : undefined),
      o.mode === entry.payload.way.to && o.wayHeld && o.wayHeld.out && (+o.moved || 0) > 0.0004 ? { out: true } : {}) });   /* goods gone out that way since are out still */
    if (!m || !m.ok) return { ok: false, status: 502, error: "the order could not be marked for the change offered again" + (m ? " (http " + m.status + ")" : "") };
  }
  if (entry.status === "Close" || entry.redate) {
    const m = await markOrder(env, o.u, id, { ledgerKey: keyAfter(o, entry) });
    if (!m || !m.ok) return { ok: false, status: 502, error: "the order could not be marked for the close offered again" + (m ? " (http " + m.status + ")" : "") };
  }
  await recordPre(db, { order_id: id, u: o.u, stage, hash: pv.hash, entry, at: at.toISOString(), by,
    shown: { from: o.status, again: rej.id, flags: pv.d.flags, waits: pv.waits } });
  /* queued by the desk's own pass, which the request's tail runs: the row it amends is on the book, the rejected one having been drafted against it */
  return { ok: true, order: o, preapproval: { stage, waits: pv.waits, says: yesWords(pv.waits), flags: pv.d.flags, again: rej.id } };
}

/* ---- THE DESK'S OWN PASS, EVERY MINUTE (S11) ------------------------------------------------------
 * What the desk queued itself is followed up here, beside the reconcile that follows what the site made:
 *   an entry recorded and not yet queued is queued now: an Accept's whose queue write failed, and cash taken
 *   at the counter (11.12) once the row it amends is on the book;
 *   a pending row an Accept queued, whose order the CUSTOMER then withdrew while the row was still not
 *   approved, is dropped as 11.10 drops one the reconcile queued. The site cannot say so here, because an order
 *   Accept has not moved yet owes the reconcile nothing and is never on its list;
 *   a yes still waiting on a row that was drafted without spending it (a fault in the pass that drafted it, or a
 *   pass that drafted it before the yes knew its id) is spent on that row now, and the approvals are returned for
 *   the caller to follow (afterApproval);
 *   an Accept whose row is approved but whose order was never told (the mark or the move failed) is told again. */
/* whether a desk-made entry's row is on the book for the minute's pass: OPEN lists it, or a live sale under its key that is its own row by rid, or open */
const rowReady = (bk, pay) => {
  const k = pay && pay.orderKey, PE = POSITION_ENGINE;
  if (!k) return false;
  if (((bk.state && bk.state.OPEN && bk.state.OPEN.byKey) || {})[k]) return true;
  return (bk.sales || []).some((s) => s && !s.cancelled && PE.ovKey(s) === k && (pay.rid ? s.rid === pay.rid : PE.openable(PE.ledgerRow(s, "S", "salt"))));
};
/* its yes is let go only on the order book's own no (400 or 409): a key the Counter does not know yet or an address not found says nothing of the step */
async function stepLanded(env, p) {
  let sh = null;
  try { sh = JSON.parse(p.shown || "{}"); } catch (e) { return true; }
  if (!sh || !sh.site || !sh.site.rid) return true;
  const r = await moveOrder(env, p.u, p.order_id, sh.site, p.tapped_by).catch(() => ({ ok: false, status: 502 }));
  if (!r.ok && (r.status === 409 || r.status === 400)) await env.SALT_LEDGER.prepare("UPDATE preapproval SET status='void', decided_at=?1 WHERE id=?2 AND status='waiting' AND entry_at IS NULL").bind(new Date().toISOString(), p.id).run();
  return !!r.ok;
}
export async function deskPass(env, now, mirror) {
  const db = env.SALT_LEDGER;
  if (!db) return { ok: true, queued: 0 };
  mirror = mirror || bookOnce(db);
  let pres = [], untold = [];
  try {
    pres = (await db.prepare("SELECT * FROM preapproval WHERE status IN ('waiting','differs') AND entry IS NOT NULL ORDER BY at").all()).results || [];
    untold = (await db.prepare("SELECT * FROM preapproval WHERE stage='ack' AND status='applied' AND acked_at IS NULL ORDER BY at").all()).results || [];
  } catch (e) { return { ok: true, queued: 0 }; }   /* before migrations/0011 */
  for (const p of untold) { try { await ackOnApproval(env, p); } catch (e) { /* the next minute tries again */ } }
  /* an offer they took, followed, and one they declined or he withdrew, let go */
  const offered = await offerPass(env, now, mirror);
  if (!pres.length) return Object.assign({ ok: true, queued: 0 }, offered.length ? { approved: offered } : {});
  let queued = 0; const dropped = [], approved = offered.slice(); let bk = null;
  for (const p of pres.filter((x) => !x.entry_at)) {
    const entry = JSON.parse(p.entry);
    /* an amendment the desk made itself (cash taken) waits for its row.
       THE ROW IS ON THE BOOK WHEN THE BOOK'S SALES HOLD IT, not only once the derived OPEN document lists it, which waits for the chain's export after
       every approval. A sale under the key counts when it is the entry's own row (its rid) or, with no rid, an open one: a closed hand-typed twin
       under the key holds the entry */
    if (p.stage !== "ack") {
      if (bk === null) bk = (await mirror().catch(() => null)) || {};
      if (!rowReady(bk, entry.payload)) continue;
    }
    /* A CASH YES IS BOOKED ONLY ONCE THE ORDER BOOK SAYS ITS STEP LANDED. Its step
       goes again under its own request id, answered once: held already, or taken now (a staff one on the figures it was measured on). Surely refused, the yes is
       let go; no answer, the next minute asks again */
    if (!(await stepLanded(env, p))) continue;
    /* one entry that cannot be queued (a refusal that persists) is said and left for the next pass, and the
       rest of the pass goes on: the acks, the settle, and the drafter its caller runs */
    try {
      /* his own cash and a staff cash of one sum in one millisecond are two entries alike in moment and
         words, which queueSale reads as one queued twice. A moment another yes of this order holds is never used again, so each payment has its row */
      while (await db.prepare("SELECT 1 FROM preapproval WHERE order_id=?1 AND id<>?2 AND entry_at=?3").bind(p.order_id, p.id, entry.at).first()) entry.at = new Date(Date.parse(entry.at) + 1).toISOString();
      await queueSale(env, entry, false, mirror);
      await db.prepare("UPDATE preapproval SET entry_at=?1, entry=?2 WHERE id=?3").bind(entry.at, JSON.stringify(entry), p.id).run();
    } catch (e) { console.log("desk pass: the entry of " + p.id + " could not be queued: " + String((e && e.message) || e)); continue; }
    p.entry_at = entry.at;   /* a row already drafted from it is tested below, in this pass */
    queued++;
  }
  const acks = pres.filter((x) => x.stage === "ack" && x.entry_at);
  if (acks.length) {
    const all = await listOrders(env, true);
    for (const p of all.ok ? acks : []) {
      const o = all.orders.find((x) => x.id === p.order_id);
      const ended = o && [...(o.history || [])].reverse().find((x) => x && (x.status === "cancelled" || x.status === "declined"));
      /* S6: nor while they say they sent something, which may be money the book has to carry back */
      if (!o || !ended || ended.by !== "customer" || (+o.paid || 0) > 0.004 || (+o.claimed || 0) > 0.004 || (o.queued && o.queued.ack)) continue;
      if ((await dropAck(env, p.entry_at, now)) !== "dropped") continue;
      await db.prepare("UPDATE preapproval SET status='void', decided_at=?1 WHERE id=?2").bind((now || new Date()).toISOString(), p.id).run();
      dropped.push(o.id);
    }
  }
  const unspent = pres.filter((x) => x.status === "waiting" && x.entry_at && !dropped.includes(x.order_id));
  if (unspent.length) {
    const book = await mirror();
    for (const p of unspent) if ((await settlePre(db, p, book)) === "applied") approved.push(p.entry_at);
  }
  return Object.assign({ ok: true, queued }, dropped.length ? { dropped } : {}, approved.length ? { approved } : {});
}

/** Forward the owner's move. Returns the site's answer with the code joined. */
export async function moveOrder(env, u, id, body, by) {
  /* HIS ANSWER GOES THROUGH THE SAME LOCK AS THE BULLETIN. What he types here lands on a page
     that never names this desk, a roster code or a level, and a slip of the thumb is how one gets
     there. Checked HERE and not on the site, because the site holds no roster and would not know a
     code if it saw one; a product's name is his to spend, as it is in the bulletin. */
  /* AND SO DOES A STATUS NOTE. The site files `note` on the order's history, which the
     customer's page reads; a decline's or a cancellation's reason is sent so, and is the customer's banner,
     so it would reach the page unchecked. Every free-text field his moves can carry goes through this one lock,
     on the one road they take to the site. */
  /* AND SO DOES A FIX'S REASON. The site files `fix.cancel` as the note of the cancellation it makes, which
     the page prints like any other; it is read as the site reads it, String() of whatever came, so no shape slips past. */
  const text = (v) => typeof v === "string" ? v : "", fix = (body && body.fix) || {};
  const said = { message: text(body && body.message), note: text(body && body.note), "fix's reason": fix.cancel == null ? "" : String(fix.cancel) };
  for (const [k, v] of Object.entries(said)) {
    const why = siteWords(v);
    if (why) return { ok: false, status: 400, error: "that " + k + " says something " + why };
  }
  const r = await site(env, "/desk/orders/" + encodeURIComponent(u) + "/" + encodeURIComponent(id), {
    method: "POST", headers: Object.assign({ "content-type": "application/json" }, byHead(by)), body: JSON.stringify(body || {})
  });
  if (!r) return { ok: false, status: 503, unsent: true, error: "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)" };
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !b.ok) return { ok: false, status: r.status, error: b.error || ("the statements site answered http " + r.status) };
  const users = await usersMap(env);
  return Object.assign({ ok: true, order: Object.assign({ code: users[b.order.u] || null }, b.order), push: b.push }, b.again ? { again: true } : {});
}

/* ---- AN ORDER REACHES THE BOOK IN STAGES ---------------
 * It used to reach it once, at the end, as a sale paid and delivered in full on the day. He asked
 * for the truth as it happens: the row appears when he acknowledges the order, with nothing paid
 * and nothing moved, and every later step amends it. Each stage is its own queue entry and each
 * one waits under Approve, so nothing enters the book unapproved: Site orders moves the order,
 * Approve lands the row.
 *
 * WHICH ROW A LATER STAGE AMENDS. A rid is minted at fold time and there is no route back from the
 * desk to the site, so the site can never learn it. The desk remembers the other identifier the
 * drafter takes, the open-order key `<code>|<date>|<total>`, at the moment it queues the pending
 * row, and writes it onto the order record. Every later amendment names that key. It is exactly
 * what the Whiteboard's own Amend tab sends.
 *
 * WHY A FULFILMENT FOR MONEY AND A CORRECTION FOR THE HANDOVER. A Fulfilment accumulates cash and
 * units, which is what a payment is: the customer types what they paid and it adds to what is in.
 * A handover also has to say WHEN and BY WHOM (deliveredOn, handover), which only a Correction may
 * set, and a Correction states figures rather than adding them, so it carries the running total of
 * what has been handed over. Both kinds are among the four the drafter accepts. */


/** Queue one entry for the orders device, under its own key.
 * A BLOB THIS CANNOT READ IS LEFT ALONE, AND SAID SO. A hand-written q:orders value with its quotes
 * stripped makes the json read throw, and a catch upstream (reconcileOrders) would swallow it and fail every
 * site order in silence. Nothing writes the blob now, so such a value blocks nothing: it is read as holding
 * no clash, the entry takes its own key, and the head of what the blob held goes to the log. THE SAME STAGE
 * already queued under its `at` is not queued twice, which is what lets a stage come round again after a
 * failed mark; A DIFFERENT stage that happens to carry the same millisecond (a payment and a handover typed
 * together) takes the next free one, because a draft's id is the `at` and two ids cannot be one. A
 * millisecond is spent while its entry is queued in either shape, and for good once the draft table holds
 * it: the drafter prunes a committed entry from the queue, and a stage landing on its millisecond after that
 * would be counted committed and never drafted. */
async function queueFixedTrades(env, entry, admissionCheck = async () => {}) {
    const key = OKEY(entry[0].at);
    const kept = await env.SALT_QUEUE.get(key, "json");
    if (kept && await makerRequestFingerprint("fixed-trades", kept.queue)
      !== await makerRequestFingerprint("fixed-trades", entry))
      throw Object.assign(new Error("That fixed request id already names different content."), { status: 409 });
    for (const e of entry) {
      const own = await env.SALT_QUEUE.get(OKEY(e.at), "json");
      const hit = own && (own.queue || []).find((item) => item.at === e.at);
      if (hit && await makerRequestFingerprint("fixed-input", hit)
        !== await makerRequestFingerprint("fixed-input", e))
        throw Object.assign(new Error("That fixed request id already names different content."), { status: 409 });
      const draft = await env.SALT_LEDGER.prepare("SELECT entry FROM draft WHERE id=?1").bind(e.at).first();
      if (draft && await makerRequestFingerprint("fixed-input", JSON.parse(draft.entry))
        !== await makerRequestFingerprint("fixed-input", e))
        throw Object.assign(new Error("That fixed request id already names different content."), { status: 409 });
    }
    await admissionCheck();
    if (kept) return false;
    await env.SALT_QUEUE.put(key, JSON.stringify({ device: DEVICE, updated: new Date().toISOString(), queue: entry }));
    noteQueued(env.SALT_QUEUE, key);
    return true;
}

export async function queueResourceTrades(env, entries) {
  if (!Array.isArray(entries) || !entries.length || entries.some((entry) => entry?.payload?.mode !== "new"
    || !["SELL", "BUY"].includes(entry.payload.direction))
    || !entries.some((entry) => POSITION_ENGINE.inputConsumesResource(entry)))
    throw Object.assign(new Error("A resource trade batch carries native trade entries and a reward cover."), { status: 400 });
  return queueFixedTrades(env, entries, async () => {
    const book = env.SALT_LEDGER ? await readBook(env.SALT_LEDGER) : null;
    if (!book) throw Object.assign(new Error("The Desk mirror is required."), { status: 503 });
    for (const entry of entries) {
      const drafted = draftRow(entry, book);
      if (drafted.skip) throw Object.assign(new Error(drafted.skip), { status: 409 });
      const fault = POSITION_ENGINE.entryReservationFault(entry, entries, book);
      if (fault) throw Object.assign(new Error(fault), { status: 409 });
    }
    const admission = await admitInputs(env.SALT_LEDGER, entries, book, "orders");
    if (admission.error) throw Object.assign(new Error(admission.error), { status: admission.status });
  });
}

export async function queueSale(env, entry, fixedId = false, mirror = null) {
  if (Array.isArray(entry)) {
    if (!fixedId || !entry.length || entry.some((e) => !e || POSITION_ENGINE.inputConsumesResource(e)))
      throw Object.assign(new Error("A fixed trade batch carries ordinary trade entries only."), { status: 400 });
    return queueFixedTrades(env, entry);
  }
  const resourceInput = POSITION_ENGINE.inputConsumesResource(entry);
  const admissionCheck = async () => {
    if (!resourceInput) return;
    const book = env.SALT_LEDGER ? await (mirror ? mirror() : readBook(env.SALT_LEDGER)) : null;
    const admission = await admitInput(env.SALT_LEDGER, entry, book, "orders");
    if (admission.error) throw Object.assign(new Error(admission.error), { status: admission.status });
  };
  const raw = await env.SALT_QUEUE.get(BLOB);
  let blob = [];
  if (raw) {
    try { const j = JSON.parse(raw); blob = (j && Array.isArray(j.queue) && j.queue) || []; }
    catch (e) { console.log("orders queue: " + BLOB + " could not be read and is left alone, so this entry takes its own key (" + String((e && e.message) || e) + "); it held: " + String(raw).slice(0, 200)); }
  }
  const spent = async (at) => {
    let own = null; try { own = await env.SALT_QUEUE.get(OKEY(at), "json"); } catch (e) { if (fixedId) throw e; own = null; }   /* its own key unreadable: written over */
    const hit = ((own && Array.isArray(own.queue) && own.queue) || []).concat(blob).find((x) => x && x.at === at);
    if (hit || !env.SALT_LEDGER) return hit || null;
    try { const d = await env.SALT_LEDGER.prepare("SELECT entry FROM draft WHERE id=?1").bind(at).first(); return d && d.entry ? (JSON.parse(d.entry) || {}) : null; }
    catch (e) { if (fixedId) throw e; return null; }
  };
  for (;;) {
    const hit = await spent(entry.at);
    if (!hit) break;
    if (fixedId) {
      if (await makerRequestFingerprint("fixed-input", hit) !== await makerRequestFingerprint("fixed-input", entry))
        throw Object.assign(new Error("That fixed request id already names different content."), { status: 409 });
      return false;
    }
    if (resourceInput && (hit.raw !== entry.raw
      || await makerRequestFingerprint("resource-payload", hit.payload)
        !== await makerRequestFingerprint("resource-payload", entry.payload)))
      throw Object.assign(new Error("That timestamp already names another input. Start a new input."), { status: 409 });
    if (hit.raw === entry.raw) { await admissionCheck(); return false; }
    entry.at = new Date(Date.parse(entry.at) + 1).toISOString();
  }
  await admissionCheck();
  await env.SALT_QUEUE.put(OKEY(entry.at), JSON.stringify({ device: DEVICE, updated: new Date().toISOString(), queue: [entry] }));
  noteQueued(env.SALT_QUEUE, OKEY(entry.at));   /* a new key may be missing from the listing for a minute; the drafter reads it by name */
  return true;
}

/* ---- THE RECONCILE: THE ONE ROAD FROM A STAGE TO THE QUEUE -----------------------------
 * It runs in the order pass (src/worker.js ordersPass: the every-minute cron, and the Counter's nudge when a customer
 * moves, one pass at a time in an isolate) and on his own tap (reconcileOnTap), so passes can meet across isolates.
 * A stage is still queued once: its entry is named by the moment of its own stage (stageAt), so two passes make the
 * same entry, the queue keeps one and the drafter inserts it once. The site decides what is owed (orderWork there, on
 * the record that holds the marks); this queues it and writes back what it queued, per order, the
 * moment it is queued, so a failure halfway leaves the rest owed rather than lost.
 *
 * A MINUTE IS NOT A DELAY THAT MATTERS: the entry still has to be drafted and then approved under
 * Approve, and the customer's card says so while it waits.
 */
/* `only`, from a nudge's pass, is the orders the customer moved; the reconcile then takes those and every
   order owing its pending row (an ack: a basket's lines drafted in one pass, as the minute would, Fable's review), and leaves the orders that
   wait for their rows to the minute, which takes them all as before. null is the whole. */
export async function reconcileOrders(env, read, mirror, only = null) {
  /* fold 5.6: the minute's one read carries the owed orders (tickRead); any other caller, or a Counter that sent none, asks */
  let owing = read && read.ok && Array.isArray(read.owing) ? read.owing : null;
  if (!owing) {
    const r = await site(env, "/desk/orders?work=1");
    if (!r) return { ok: false, error: "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)" };
    const b = await r.json().catch(() => ({}));
    if (!r.ok || !b.ok) return { ok: false, error: b.error || ("the statements site answered http " + r.status) };
    owing = b.orders || [];
  }
  if (Array.isArray(only)) owing = owing.filter((o) => only.includes(o.id) || (o.work || []).includes("ack"));
  if (!owing.length) return { ok: true, queued: 0 };
  const users = await usersMap(env);
  /* AN AMENDMENT WAITS FOR ITS ROW. The pending row reaches the book by the long road: queued,
     drafted, approved, folded, and the mirror re-seeded. Until it is there, nothing can be amended,
     and queueing the amendment anyway would put a refusal on his phone every time a customer paid
     early. So the same question the drafter would ask is asked one step earlier, and a stage that
     cannot land yet simply stays owed. A mirror that cannot be read holds everything, rather than
     queueing what would be refused. */
  mirror = mirror || (env.SALT_LEDGER ? bookOnce(env.SALT_LEDGER) : null);
  const book = mirror ? await mirror().catch(() => null) : null;
  const onBook = (book && book.state && book.state.OPEN && book.state.OPEN.byKey) || null;
  const rix = rowIndex((book && book.sales) || []), keyOn = (o) => rowKeyFor(o, rix);   /* item 3A: an order's row by its rid first, its key as the open rows name it */
  const now = new Date();
  let queued = 0; const unmapped = [], failed = [], waiting = [], dropped = [], retiredIds = [];
  const STAGE_WORD = { claim: "payment they say they sent", pay: "payment", move: "handover", close: "close", cancel: "withdrawal" };
  /* a row orders share is read off every order, not only those with work: once, and only for a row whose size is not its order's (Fable's review) */
  let allNamed = null;
  const shares = async (k, order) => {
    const at = onBook && onBook[k];
    if (!at || typeof at.q !== "number" || Math.abs(at.q - (+order.qty || 0)) < 0.0005) return false;
    if (!allNamed) { const all = await listOrders(env, true).catch(() => ({ ok: false })); allNamed = all.ok ? namedKeys(all.orders, rix) : "unread"; }
    return allNamed === "unread" || allNamed.get(k) > 1;   /* unread: it waits a minute, never risks the row */
  };
  for (const o of owing) {
    const code = users[o.u] || null;
    const q = o.queued || {}, mark = {}; const order = Object.assign({}, o);
    /* WHAT THIS PASS MADE OF THE ORDER, written onto the record as `sync` when it changes,
       so the Site orders card says queued, waiting or failed and why, where it promised "queued within
       the minute" whatever had happened. A wait was invisible on every surface for as long as it lasted. */
    let state = null, retired = false;
    /* no code, no row: the test account and any account published since the last map land here,
       and they wait rather than being guessed at */
    if (!code) { unmapped.push(o.id); state = { state: "waiting", why: "no desk code is mapped to this account yet: publish the statements again" }; }
    else {
    /* the ids already spent on this order: two stages stamped in the same millisecond would share a
       draft id, so the later one takes the next millisecond, and takes it again on a re-queue */
    const used = new Set([q.ack, q.cancel, q.close, q.redate].filter(Boolean));
    try {
      /* S11 11.10: WITHDRAWN BY THEM WHILE ITS ROW WAITED UNDER APPROVE, nothing paid: the row is dropped (dropAck)
         and the withdrawal is spent with it, so no Cancellation waits behind a row that will never land */
      const ended = [...(order.history || [])].reverse().find((x) => x && (x.status === "cancelled" || x.status === "declined"));
      if ((o.work || []).includes("cancel") && q.ack && ended && ended.by === "customer" && !((+order.paid || 0) > 0.004 || (+order.claimed || 0) > 0.004)
        && !(onBook && onBook[keyOn(order)]) && (await dropAck(env, q.ack, now)) === "dropped") {
        mark.cancel = stageAt(order, "cancel", now).toISOString();
        state = { state: "queued", why: "withdrawn by the customer while its pending row waited under Approve: the row was dropped, so nothing reaches the book" };
        dropped.push(o.id);
      }
      for (const job of mark.cancel ? [] : (o.work || [])) {
        let e = null;
        /* THE RECONCILE BOOKS NO PAYMENT. Money reaches the ledger only by his Received (the claim's own
           entry) or his Cash received, each checked by rowRoom at the tap; a queue here, with no rowRoom, could book a part-paid row twice. The
           Counter lists no "pay" job (stmt/orders.js orderWork), and this branch queues and marks nothing for one, so either deploy order is safe:
           Counter first, an old Desk is never handed the job; Desk first, a new Desk ignores one an old Counter still lists. It is said, not silent:
           `retired` in the pass's result (the cron's console line) and on the order's card, until the Counter is the new one. */
        if (job === "pay") { retired = true; continue; }
        /* a row orders share takes no stage of one of them: each would restate it to that order's figures alone (Fable's review) */
        if (job !== "ack" && await shares(keyOn(order), order)) {
          waiting.push(o.id);
          state = { state: "waiting", why: "it shares its row on the book with another order, so its " + (STAGE_WORD[job] || job) + " is made on the row itself, under Record" };
          break;
        }
        if (job !== "ack" && !(onBook && onBook[keyOn(order)])) {
          waiting.push(o.id);
          /* a row he rejected never reaches the book, so every
             later stage waits here, and "approve it under Approve" would send him to a row he has already
             turned down and that Approve no longer lists */
          if (!(o.sync && o.sync.state === "rejected")) {
            /* S11 (D6): THE ROW WAITED FOR MAY BE APPROVED ALREADY, by his yes on the card, and then Approve no longer lists
               it and only the fold is left; sending him there sent him to a row he could not find */
            const what = q.close ? "close" : q.redate ? "handover that redates its row" : "pending row", id = q.close || q.redate || q.ack;
            let d = null;
            try { d = id && env.SALT_LEDGER ? await env.SALT_LEDGER.prepare("SELECT status FROM draft WHERE id=?1").bind(id).first() : null; } catch (e) { d = null; }
            state = { state: "waiting", why: "the " + (STAGE_WORD[job] || job) + " waits for the " + what + " to reach the book: "
              + (d && d.status === "approved" ? "it is approved, and the next fold lands it" : "approve it under Approve, and the fold lands it") };
          }
          break;
        }
        /* S6 6.5 (D7): EACH CLAIM IS ITS OWN FULFILMENT, FOR HIS CHECK, NOT MONEY IN. Flagged `claim`, so no
           Approve tap books it as money before his Received (src/worker.js); stamped with the claim's own moment
           and marked on the site by that moment, so his answer finds the entry whichever came first */
        if (job === "claim") {
          for (const p of (o.tell && o.tell.claims) || []) {
            const c = claimEntry(Object.assign({}, order, { code }), p);
            while (used.has(c.at)) c.at = new Date(Date.parse(c.at) + 1).toISOString();
            if (await queueSale(env, c, false, mirror)) queued++;
            used.add(c.at);
            (mark.claims = mark.claims || []).push({ at: p.at, draft: c.at });
          }
          if (!state) state = { state: "queued", why: "" };
          continue;
        }
        /* each entry is stamped with its stage's own moment (stageAt), never the pass's clock */
        e = jobEntry(job, order, code, null, now);
        if (!e) continue;
        e.orderId = o.id;   /* which order made it, so a rejection can be told to that order (rejectedOnOrder); never the username */
        while (used.has(e.at)) e.at = new Date(Date.parse(e.at) + 1).toISOString();
        /* counted only when it was actually appended; queueSale may move e.at to a free millisecond, so
           the marks are read off the entry AFTER it */
        if (await queueSale(env, e, false, mirror)) queued++;
        used.add(e.at);
        if (job === "ack") { mark.ledgerKey = e.orderKey; order.ledgerKey = e.orderKey; mark.ack = e.at; }
        else if (job === "move") {
          mark.moved = +(+order.moved || 0).toFixed(3);
          if (e.redate) { const nk = keyAfter(order, e); mark.ledgerKey = nk; order.ledgerKey = nk; mark.redate = e.at; }
        }
        else if (job === "close") {
          mark.close = e.at; mark.moved = +(+order.moved || 0).toFixed(3);
          if (e.redate) mark.redate = e.at;
          const nk = keyAfter(order, e); mark.ledgerKey = nk; order.ledgerKey = nk;
        }
        else if (job === "cancel") mark.cancel = e.at;
        if (!state) state = { state: "queued", why: "" };
      }
      /* a retired pay job is said once on his card (the write below is on change only) and never overrides a state a live job set */
      if (retired) { retiredIds.push(o.id); if (!state) state = { state: "waiting", why: "an older Counter listed a payment job, which the desk no longer books: his Received or Cash received books it" }; }
      if (Object.keys(mark).length) {
        const m = await site(env, "/desk/orders/" + encodeURIComponent(o.u) + "/" + encodeURIComponent(o.id), {
          method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mark })
        });
        if (!m || !m.ok) { const why = "the mark could not be written back to the site" + (m ? " (http " + m.status + ")" : ""); failed.push({ id: o.id, why }); state = { state: "failed", why }; }
      }
    } catch (e) { const why = String((e && e.message) || e); failed.push({ id: o.id, why }); state = { state: "failed", why }; }   /* the reason travels, or a day is lost reading a log that says only "failed" */
    }
    /* written back only when it changed, so an order that waits costs one write and not one a minute */
    if (state && !(o.sync && o.sync.state === state.state && o.sync.why === state.why)) {
      try {
        await site(env, "/desk/orders/" + encodeURIComponent(o.u) + "/" + encodeURIComponent(o.id), {
          method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mark: { sync: Object.assign({ at: now.toISOString() }, state) } })
        });
      } catch (e) { /* best effort: the next pass says it again */ }
    }
  }
  return Object.assign({ ok: true, queued }, unmapped.length ? { unmapped } : {},
    waiting.length ? { waiting } : {}, failed.length ? { failed } : {}, dropped.length ? { dropped } : {}, retiredIds.length ? { retired: retiredIds } : {});
}

/* ---- A WITHDRAWAL BEFORE ITS ROW WAS APPROVED (S11 11.10) ---------------------------------------
 * A customer who withdraws while the pending row still waits under Approve has taken back an order the book
 * never held, so the queued acknowledgement is dropped: rejected as `withdrawn`, out of every queue, and
 * nothing reaches the book. Before this he approved a row for a dead order, waited for the fold, and then
 * approved its Cancellation. ONLY WHILE IT IS PENDING: an approved row is never dropped by a withdrawal (the
 * judges' list), and its Cancellation follows the row as before. A row not yet drafted is filed rejected under
 * its own id first, so a drafter part-way through a pass cannot draft it after. "dropped" or "kept". */
export async function dropAck(env, at, now) {
  const db = env.SALT_LEDGER;
  if (!db || !at) return "kept";
  const when = (now instanceof Date ? now : new Date()).toISOString();
  const entry = await queuedAt(env, at);
  await db.prepare("INSERT OR IGNORE INTO draft (id,status,collection,entry,row,reasoning,flags,party,drafter,drafted_at,decided_at,decided_by) "
    + "VALUES (?1,'rejected','sales',?2,'{}',?3,'[]',?4,'orders',?5,?5,'withdrawn')")
    .bind(at, JSON.stringify(entry || { at }), "Withdrawn by the customer before it was drafted, so nothing reaches the book.", (entry && entry.party) || null, when).run();
  await db.prepare("UPDATE draft SET status='rejected', decided_at=?1, decided_by='withdrawn' WHERE id=?2 AND status='pending'").bind(when, at).run();
  const cur = await db.prepare("SELECT status FROM draft WHERE id=?1").bind(at).first();
  if (!cur || cur.status !== "rejected") return "kept";
  await dropQueued(env, [at]);
  return "dropped";
}

/* REJECT MEANS DISCARD. A rejected entry used to sit in every device's queue until the
   fold's watermark passed it, and a device that still held it re-posted it with its next tap.
   The Worker now drops it from every q:* key on the rejection, and a queue POST drops any entry
   whose draft was rejected, so no device can bring it back. The draft row stays, rejected: the
   decision is the record. An entry's own key (q:orders:<at>, fold 2.1) left holding nothing is deleted,
   never kept empty; a device's key and the old blob are rewritten as before. */
export async function dropQueued(env, ats) {
  const want = new Set(ats.filter(Boolean));
  if (!env.SALT_QUEUE || !want.size) return 0;
  let dropped = 0, cursor;
  do {
    const list = await env.SALT_QUEUE.list({ prefix: "q:", cursor });
    for (const k of list.keys) {
      const raw = await env.SALT_QUEUE.get(k.name);
      if (!raw) continue;
      let v; try { v = JSON.parse(raw); } catch (e) { continue; }
      const before = (v.queue || []).length;
      v.queue = (v.queue || []).filter((e) => !(e && want.has(e.at)));
      if (v.queue.length === before) continue;
      dropped += before - v.queue.length;
      if (!v.queue.length && k.name.startsWith(BLOB + ":")) await env.SALT_QUEUE.delete(k.name);
      else await env.SALT_QUEUE.put(k.name, JSON.stringify(v));
    }
    cursor = list.list_complete ? null : list.cursor;
  } while (cursor);
  return dropped;
}

/* ---- A ROW HE REJECTED IS TOLD TO ITS ORDER -------------------------------------
 * A rejection drops the entry from every queue and refuses its `at` for good (src/worker.js), while
 * the order keeps the stage mark saying the ledger was told, so the card went on saying the order was
 * on its row. The rejection is written onto the order as its `sync`, which the card reads whatever the
 * marks say. THE MARK STAYS: cleared, the next pass would queue the same stage at the same moment
 * (stageAt), the drafter would skip it as decided, and the mark would be written again. Offering the
 * move again is a fold of its own. */
const REJECTED_WHAT = { Pending: "pending row", Payment: "payment entry", Handover: "handover entry", Close: "closing correction", Cancellation: "cancellation entry", Amendment: "amendment entry" };
/* the return leg runs at the next minute though no book moved */
async function tellAgain(env, at) {
  if (env.SALT_QUEUE) try { await env.SALT_QUEUE.put(TOLD_REDO, String(at)); await env.SALT_QUEUE.delete(TOLD_MARK); } catch (e) { /* the next booking runs it */ }
}
export async function rejectedOnOrder(env, entry, at) {
  /* A CHANGE HE REJECTS IS PUT BACK BY THE NEXT MINUTE'S RETURN LEG. A rejection moves no book, and the leg runs once a book, so the order kept the figures he had
     turned down until something else was booked */
  if (entry && entry.orderId) await tellAgain(env, at);   /* any of its rows: a change turned down may have waited on another */
  /* the entry names the order and never its account (the ledger's side knows codes), so the account
     is found among the site's orders, closed ones included */
  const id = entry && entry.orderId;
  if (!id) return false;
  const all = await listOrders(env, true);
  const o = all.ok && all.orders.find((x) => x.id === id);
  if (!o) return false;
  const why = "its " + (REJECTED_WHAT[entry.status] || "entry") + " was rejected under Approve, so the book does not carry it";
  const mark = { sync: { state: "rejected", why, at } };
  /* A CLOSE HE REJECTS NEVER LANDS, so the row keeps the name it had: the order names it by that key again, and every
     later stage, the return leg and the card's taps find the row the book still carries (offered again, the close
     moves the name once more, againOrder) */
  const given = keyGivenBack(entry, o);   /* V4a: in the key's shape now */
  if (given) mark.ledgerKey = given;
  const r = await site(env, "/desk/orders/" + encodeURIComponent(o.u) + "/" + encodeURIComponent(o.id), {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mark })
  });
  return !!(r && r.ok);
}

/* ---- THE RETURN LEG ------------------------------------
 * Every other road runs from the site to the book: the customer says what they paid, he says what he
 * handed over on the card, and the reconcile queues the entries. This one runs the other way: a payment
 * he took in cash and entered on the desk reaches the row, and without this never the order, so the
 * customer's page would say nothing had been paid and the site's hourly chase would ask them for it again
 * every hour, day and night.
 *
 * THE ROW IS FOUND BY THE KEY THE ACKNOWLEDGEMENT WROTE, and among EVERY sale rather than the open
 * ones: the case this exists for is a row he has settled in full, which is precisely the row that has
 * left the open list. The figures are the engine's own readings, so the desk and the row cannot
 * disagree about what has been paid.
 */
/* ---- AN ORDER FOLLOWS ITS ROW ---------------------------------------
 * A site order names its row by the key the acknowledgement wrote, and a row's key can change after it: a Correction
 * moving it between the associate's own code and their resale bucket, or restating its figure. An order left naming a
 * row the book no longer holds would leave its later stages waiting for good, the return leg would lose it, and the
 * Counter, pairing To pay now by forFriend against the part's bucket, would read its figure twice. So each book,
 * before the return leg, every order takes its row's key and its row's side (forFriend, true on the bucket).
 * An order whose key names no row finds it by the rid its own approved amendments name, the one way the fold finds a
 * row (tools/fold.mjs), and only where they name one row of its own product; one whose close names the row ahead of its
 * fold (closedKey) waits for the close to land or be rejected. AN ORDER WITH NO RID READS THE ROW ITS KEY NAMES, OR THE
 * ROW ITS OWN APPROVED AMENDMENTS NAME, OR NONE, and the Ledger check then names it; no road takes a row by its figure,
 * its day or its stream once the order's own pending row has landed, since every accepted order is stamped within a pass.
 * A key another order names, or that two orders want, is followed by neither. The side is marked first and alone, and the
 * key only once the site's answer carries the side, so a Counter that does not know the side moves nothing. */
/* what became of the row an entry made: landed on the mirror, rejected, or (null, or neither) still on its way */
const siteMemo = new WeakMap();
async function siteAt(db) {
  const m = siteMemo.get(db), now = Date.now();
  if (m && now - m.t < 2000) return m.at;
  const at = await wayBound(db);
  siteMemo.set(db, { t: now, at });
  return at;
}
/* AN OLDER SALE'S ORDER IS BORN TOLD. It names its row by rid, its acknowledgement (an ISO of the row's day) has no draft behind it,
   so it is read as landed and `fate` is never asked of it; it follows its row by rid whatever a Correction did to the key. */
export const isImported = (o) => !!o && o.imported === true && !!o.rid;
const IMPORTED_ACK = { status: "approved", landed: 1 };
const ackFate = async (env, o, at) => (isImported(o) ? IMPORTED_ACK : fate(env, o && o.queued && o.queued.ack, at));
const FATE = (at) => "SELECT status, decided_by, " + landedBy(at) + " AS landed FROM draft WHERE id=?1";   /* decided_by: the Ledger check's words for a rejected Accept (rejectedSay) */
const fate = async (env, id, at) => { try { return id ? await env.SALT_LEDGER.prepare(FATE(at === undefined ? await siteAt(env.SALT_LEDGER) : at)).bind(id).first() : null; } catch (e) { return null; } };
/* a close names the row as the close will leave it (closedKey) before its Correction folds, and so does a close rejected
   and offered again (againOrder), whose first draft queued.close still names: so the ORDER'S NEWEST Close draft is read,
   and one offered again that is not drafted yet is on its way too. A read that fails is read as on its way. */
const NEWEST_CLOSE = (at) => "SELECT status, " + landedBy(at) + " AS landed FROM draft WHERE entry LIKE ?1 AND entry LIKE '%\"status\":\"Close\"%' ORDER BY id DESC LIMIT 1";
const NEWEST_REDATE = (at) => "SELECT status, " + landedBy(at) + " AS landed FROM draft WHERE entry LIKE ?1 AND entry LIKE '%\"redate\":true%' ORDER BY id DESC LIMIT 1";
/* `at`: the bound of the book the caller holds (boundOf), threaded so the flight checks and the rows they follow come from one read; left out, the Book's latest load by a short memo */
async function closeOnItsWay(env, o, at) {
  const q = o.queued || {};
  for (const [on, sql, like] of [[q.close, NEWEST_CLOSE, '%"status":"Close"%'], [q.redate, NEWEST_REDATE, '%"redate":true%']]) {
    if (!on) continue;
    try {
      const d = await env.SALT_LEDGER.prepare(sql(at === undefined ? await siteAt(env.SALT_LEDGER) : at)).bind('%"orderId":"' + o.id + '"%').first();
      if (!d) return true;
      if (d.status !== "rejected") { if (!d.landed) return true; continue; }
      if (await env.SALT_LEDGER.prepare("SELECT 1 FROM preapproval WHERE order_id=?1 AND stage='move' AND status IN ('waiting','differs') AND entry LIKE ?2").bind(o.id, like).first()) return true;
    } catch (e) { return true; }
  }
  return false;
}
const AMENDS = "SELECT amends, json_extract(entry,'$.orderId') AS oid FROM draft WHERE status='approved' AND amends IS NOT NULL AND entry LIKE ?1";
async function rowOf(env, o, idx, amended, at) {
  if (await closeOnItsWay(env, o, at)) return null;
  const rids = amended.get(o.id), product = o.product || "salt";
  if (isImported(o)) { const r = idx.byRid.get(o.rid); return r && (r.product || "salt") === product ? r : null; }   /* by rid first, and only by rid */
  if (rids) { const hit = [...rids].map((r) => idx.byRid.get(r)).filter((r) => r && (r.product || "salt") === product); return hit.length === 1 ? hit[0] : null; }
  return null;
}
const answerOf = async (m) => Object.assign({ why: m ? " (http " + m.status + ")" : "" }, m && m.ok ? await m.json().catch(() => ({})) : {});
/* his yes still waiting for the row it amends (cash taken at the counter, 11.12) is pointed at the order's row, its key
   and party, BEFORE the order takes the key: at the old key it would wait for good, as tg8bpq's did, and a key taken
   first would leave nothing on a later pass to say which yes still names the old one. Its draft then differs from what
   he was shown, the key and party being part of it, and waits under Approve for him to look again. */
async function repoint(db, id, nk, party) {
  const ps = (await db.prepare("SELECT id,entry FROM preapproval WHERE order_id=?1 AND stage<>'ack' AND status IN ('waiting','differs') AND entry IS NOT NULL AND entry_at IS NULL").bind(id).all()).results || [];
  for (const p of ps) {
    const e = JSON.parse(p.entry);
    if (!e.payload || (e.payload.orderKey === nk && e.party === party && e.payload.party === party)) continue;
    e.payload.orderKey = nk; e.payload.party = party; e.party = party;
    await db.prepare("UPDATE preapproval SET entry=?1 WHERE id=?2 AND entry_at IS NULL").bind(JSON.stringify(e), p.id).run();
  }
}
/* the forced pass is the drain after his tap (tellSite's force). His Approve books the row in the
   Book at once, so an order follows the row its approved amendment names (by rid) in that same pass, within seconds; a close or re-date already named its key when it was
   queued, and one behind a close not yet compacted still waits for `landed`, as in the regular pass. Two passes following one order write the same key, so the minute pass
   stays the net. A group is orders that share one live rid, read through rowFor, so none is built from a dead key and the forced pass
   follows each order it tells, as the regular pass does. */
/* WHO ELSE WANTS THE KEY A ROW NOW CARRIES. An order takes its row's new key only when
   no other order names or is moving to it, so two orders never read one row. A CANCELLED OR DECLINED ORDER IS NOT A CLAIM ON A LIVE ORDER'S KEY: its
   row is ended and kept apart for it (rowIndex's `ended`, the tie-out's `yielded`), as namedKeys already counts live orders alone. Counted with the
   live ones, a cancelled order of the same customer, day and figure held a live order off its own row for good: the order stayed on the key from
   before its amendment, every later move of it waited for a row that had already landed, and the book never heard it was paid and delivered. An
   ended order's own move is weighed as before, against every order. And a live order passes an ended one only onto a key the book reads as ONE row
   WITH A CANCELLED ROW KEPT APART (`rows` and `gone`, rowIndex's count and its `ended`: the ended order's row cancelled, this one the live site row).
   While the ended order's row is still live the key is two rows, or one row that is the ended order's own (Fable's review: its cancellation not landed
   or rejected), and the order waits. `free(p)`: whether plan line `p` may take `p.nk`, wanted by its own order alone. */
export const endedOrder = (o) => !!o && ["cancelled", "declined"].includes(o.status);
export function followFree(orders, plan, rows, gone) {
  const live = new Map(), ended = new Map(), add = (o, k) => { const m = endedOrder(o) ? ended : live; m.set(k, (m.get(k) || 0) + 1); };
  for (const o of orders || []) { const k = ledgerKeyOf(o); if (k) add(o, k); }
  for (const p of plan || []) if (p.nk !== p.k) add(p.o, p.nk);
  return (p) => {
    const past = ended.get(p.nk) || 0;
    if (endedOrder(p.o)) return (live.get(p.nk) || 0) + past === 1;
    return (live.get(p.nk) || 0) === 1 && (!past || !!(rows && gone && rows.get(p.nk) === 1 && gone.has(p.nk)));
  };
}
/* THE ORDERS A BOOKED ROW NAMES, for the outbox's forced pass (src/outbox.js), which then tells those alone.
   `spec` is what the drain read off its live drafts: `ids` the orders their entries name (an order's own stage, a claim's order), `rids` the rows the Book
   minted for them, `amends` the rows their amendments name (a rid, or a key for an entry before rids). An order is in when its id is named, its rid or its key
   (ledgerKeyOf, the rekey kept) is a named row's, or it is any order but a cancelled or declined one of a named row's or a named order's owner code: credit only lowers, an
   account claim pays several rows, and a finished order an amendment or an undo reopens takes its row's states. Nothing resolved answers null, and the
   caller runs the whole pass: a narrowing that names nobody never tells nobody. The regular pass is the net for anything this leaves out.
   So an introducer's reward word under another owner code is the regular pass's (R3 walks a referee's row for its introducer; a word, no money). */
export function onlyOrders(orders, sales, spec) {
  if (!spec) return null;
  const E = POSITION_ENGINE, ids = new Set(spec.ids || []), rids = new Set(), keys = new Set(), codes = new Set(), byRid = new Map(), byKey = new Map();
  for (const s of sales || []) { if (!s) continue; if (s.rid) byRid.set(s.rid, s); const k = E.ovKey(s); byKey.set(k, (byKey.get(k) || []).concat([s])); }
  const take = (s) => { if (s.rid) rids.add(s.rid); keys.add(E.ovKey(s)); const c = E.ownerCode(s.customer); if (c) codes.add(c); };
  for (const r of spec.rids || []) { const s = byRid.get(r); if (s) take(s); else rids.add(r); }
  for (const o of orders || []) if (o && ids.has(o.id) && o.code) codes.add(o.code);   /* an order named by id brings its owner: the outbox row is written before row.rids */
  for (const a of spec.amends || []) { if (!a) continue; const s = byRid.get(a); if (s) { take(s); continue; } keys.add(a); for (const x of byKey.get(a) || []) take(x); }
  const out = new Set();
  for (const o of orders || []) {
    if (!o || !o.id) continue;
    const k = ledgerKeyOf(o);
    if (ids.has(o.id) || (o.rid && rids.has(o.rid)) || (k && keys.has(k)) || (o.code && codes.has(o.code) && !endedOrder(o))) out.add(o.id);
  }
  return out.size ? out : null;
}
async function followRows(env, orders, idx, at, { only = null } = {}) {
  const plan = [], failed = [], amended = new Map(), miss = new Set();
  for (const o of orders) if (o.code && ledgerKeyOf(o) && !ridLive(o, idx) && !idx.rows.get(ledgerKeyOf(o))) miss.add(o.id);   /* item 3A: a live rid names its row already */
  try {
    if (miss.size) for (const r of (await env.SALT_LEDGER.prepare(AMENDS).bind('%"orderId":%').all()).results || [])
      if (miss.has(r.oid)) amended.set(r.oid, (amended.get(r.oid) || new Set()).add(r.amends));
  } catch (e) { return { followed: 0, failed: [{ id: null, why: "the drafts could not be read, so no order follows its row this pass" }] }; }
  /* AN ORDER WITH NO RID FOLLOWS A RENAME: its key names the code they had, the Book's own renames carry that code to the one they have, and the key so moved names one live
     row of theirs. Without it an order accepted minutes before an Amend ID kept a key that names nothing for good. Asked only where such an order stands and a rename is near. */
  let moves = null;
  const renamedRow = async (o, k) => {
    const own = POSITION_ENGINE.ownerCode(k.split("|")[0]);
    if (o.rid || own === o.code || isImported(o)) return null;
    if (!moves) moves = (await renamesNear(env)).length ? ((await bookRenames(env)) || { renames: [] }).renames : [];
    /* the code may have been another's before it was theirs, so the walk may start at any of its renames; and a sale another order names by its rid is that order's */
    const nk = partyKey(k, o.code), sale = oneLive(idx, idx.rows, nk) ? idx.byKey.get(nk) : null;
    if (!sale || !moves.some((_, i) => walkRenames(own, moves.slice(i)).includes(o.code)) || orders.some((x) => x.rid && x.rid === sale.rid)) return null;
    return await closeOnItsWay(env, o, at) ? null : sale;
  };
  for (const o of orders) {
    const k = ledgerKeyOf(o);
    if (!k || !o.code) continue;   /* item 4: the plan is built over every order, so followFree weighs every mover; `only` is applied as it is carried out, below */
    /* item 3A: AN ORDER WHOSE RID NAMES A LIVE ROW FOLLOWS THAT ROW, as an older sale's order does (rowOf), its key whatever a Correction made it; a close or
       re-date on its way holds it as before. Else the key's row, then rowOf's (an imported order's rid, the rids its own amendments name), else none (item 3B) */
    const byRid = ridLive(o, idx);
    const row = byRid ? (await closeOnItsWay(env, o, at) ? null : byRid) : !isImported(o) && idx.rows.get(k) ? rowFor(o, idx).row : await rowOf(env, o, idx, amended, at) || (idx.rows.get(k) ? null : await renamedRow(o, k));
    if (!row || POSITION_ENGINE.ownerCode(row.customer) !== o.code) continue;
    const nk = POSITION_ENGINE.ovKey(row), friend = POSITION_ENGINE.isBucket(row.customer);
    if (nk !== k || !!o.forFriend !== friend) plan.push({ o, k, nk, friend, party: row.customer });
  }
  const free = followFree(orders, plan, idx.rows, idx.ended);
  let followed = 0;
  for (const { o, k, nk, friend, party } of plan) {
    if (only && !only.has(o.id)) continue;   /* item 4: a mover outside `only` is weighed above and moved by the regular pass */
    if (nk !== k && !free({ o, nk })) continue;
    if (!!o.forFriend !== friend) {
      const b = await answerOf(await markOrder(env, o.u, o.id, { forFriend: friend }));
      if (!b.order || b.order.forFriend !== friend) { failed.push({ id: o.id, why: "the site would not take its row's side" + b.why }); continue; }
      o.forFriend = friend;
    }
    try { await repoint(env.SALT_LEDGER, o.id, nk, party); } catch (e) { failed.push({ id: o.id, why: "its waiting yes could not be pointed at the row" }); continue; }
    if (nk !== k) {
      const b = await answerOf(await markOrder(env, o.u, o.id, { ledgerKey: nk }));
      if (!b.order || b.order.ledgerKey !== nk) { failed.push({ id: o.id, why: "the site would not take its row's key" + b.why }); continue; }
      o.ledgerKey = nk;
    }
    followed++;
  }
  return { followed, failed };
}
/* an Amendment of the order not on the book yet (drafted and undecided, approved and not on the mirror: marked committed before the re-seed reads
   as on its way, as a close's landing does, or his yes waiting to be drafted), or a close
   or redate on its way: the order already says what the row will. A read that fails is read as on its way. */
const AMEND_FLIGHT = (at) => "SELECT 1 FROM draft WHERE entry LIKE ?1 AND entry LIKE '%\"status\":\"Amendment\"%' AND " + onItsWay(at) + " LIMIT 1";
/* A SETTLED ORDER IS RESTATED ONLY WHEN NOTHING OF ITS OWN IS ON ITS WAY TO THE ROW: any draft naming it undecided or
   not on the mirror yet (a Received, cash, a handover, as well as an amendment), any yes of his waiting in any stage, or a close or redate */
const ORDER_FLIGHT = (at) => "SELECT 1 FROM draft WHERE entry LIKE ?1 AND " + onItsWay(at) + " LIMIT 1";
/* his yes waiting on a row the site is to make is on its way for a day. Such a yes is spent within minutes
   of the tap; one left waiting on a move the book took by a Correction would hold its order as on its way for good. Older,
   it holds nothing, and the tie-out names it. A yes whose own entry is queued (entry_at) waits for the drafter however long that takes. */
const YES_FRESH_MS = 24 * 3600000;
const yesFresh = (now = Date.now()) => new Date(now - YES_FRESH_MS).toISOString();
export async function orderInFlight(env, o, at) {
  if (await closeOnItsWay(env, o, at)) return true;
  try {
    if (await env.SALT_LEDGER.prepare(ORDER_FLIGHT(at === undefined ? await siteAt(env.SALT_LEDGER) : at)).bind('%"orderId":"' + o.id + '"%').first()) return true;
    return !!(await env.SALT_LEDGER.prepare("SELECT 1 FROM preapproval WHERE order_id=?1 AND status='waiting' AND (entry_at IS NOT NULL OR at > ?2) LIMIT 1").bind(o.id, yesFresh()).first());
  } catch (e) { return true; }
}
/* A TAKE-BACK ON ITS WAY HOLDS THE RAISE only while it can still land: its Correction measured on the
   row as it stands. One the row has moved past (a payment or a handover folded first) is refused at Approve and waits there for his Reject, and the order is
   raised back to the row meanwhile, never left showing less paid than the book holds. A read that fails holds, as termsInFlight does */
export async function takeBackHolds(env, o, row, at) {
  if (await closeOnItsWay(env, o, at)) return true;
  try {
    const d = await env.SALT_LEDGER.prepare(AMEND_FLIGHT(at === undefined ? await siteAt(env.SALT_LEDGER) : at).replace(" LIMIT 1", "").replace("SELECT 1 ", "SELECT entry ") + " AND entry LIKE '%\"expect\"%'")
      .bind('%"orderId":"' + o.id + '"%').all();
    const y = await env.SALT_LEDGER.prepare("SELECT entry FROM preapproval WHERE order_id=?1 AND stage='amend' AND status='waiting' AND (entry_at IS NOT NULL OR at > ?2) AND entry LIKE '%\"expect\"%'")
      .bind(o.id, yesFresh()).all();
    for (const r of (d.results || []).concat(y.results || [])) {
      let e = null; try { e = JSON.parse(r.entry); } catch (x) { return true; }
      if (e && e.payload && expectFault(row, e.payload.expect) === "") return true;
    }
    return false;
  } catch (e) { return true; }
}
export async function termsInFlight(env, o, at) {
  if (await closeOnItsWay(env, o, at)) return true;
  try {
    if (await env.SALT_LEDGER.prepare(AMEND_FLIGHT(at === undefined ? await siteAt(env.SALT_LEDGER) : at)).bind('%"orderId":"' + o.id + '"%').first()) return true;
    return !!(await env.SALT_LEDGER.prepare("SELECT 1 FROM preapproval WHERE order_id=?1 AND stage='amend' AND status='waiting' AND (entry_at IS NOT NULL OR at > ?2) LIMIT 1").bind(o.id, yesFresh()).first());
  } catch (e) { return true; }
}
/* THE WAY AN ORDER IS OWED, where its row does not say one. A row says how goods go only once they are out, so a change of way that he rejected, or sent again
   after that, left the order's figures following the book and its way behind (rowWay reads the shapes a row does contradict). It is never worked out from the
   figures: the order itself holds the drafted change that last set its way (`wayHeld`: the tap's moment, the way before it, the way it made),
   and whatever else sets the way since, his own tap or goods going out, takes that off (stmt/orders.js), so a way he chose later is never put back.
     rejected   the way before it
     undone     the row's newest step undid it on the row itself, the goods out: the way before it
     approved   the way it made, where the order had gone back in between (offered again)
   Goods already out the way the order says leave it alone, and a charge on the row is never a collection. On a trip, whose delivery an order otherwise keeps its
   own of (termsFromRow), the charge that goes with the way is the row's, never one remembered. `status`: what became of that change's draft. */
const WAY_SAID = { deliver: "delivered", collect: "collected" };
export function wayOwed(o, row, status) {
  const h = o && o.wayHeld;
  if (!h || !row || !["approved", "rejected"].includes(status)) return null;
  if (h.out && (+o.moved || 0) > 0.0004) return null;   /* goods went out after the change, and are out */
  const out = POSITION_ENGINE.txPhys(row) > 0.0004 && row.handover;
  if (out && row.handover === WAY_SAID[o.mode]) return null;
  const am = row.amend || [], last = am[am.length - 1], off = last && last.undoes != null ? (am[last.undoes] || {}).way : null;
  const back = status === "rejected" || (!!out && !!off && off.to === h.now), mode = back ? h.was : h.now;
  if (mode === o.mode || (mode === "collect" && (+row.delivery || 0) > 0.004)) return null;
  return Object.assign({ mode }, row.trip ? { delivery: +(+row.delivery || 0).toFixed(2) } : {});
}
/* what became of the drafted change an order's way stands on, by the tap's own yes, whose entry may have been queued a millisecond on */
async function wayStatus(db, o) {
  if (!o || !o.wayHeld) return null;
  const d = await db.prepare("SELECT d.status AS status, d.decided_at AS at FROM preapproval p JOIN draft d ON d.id=p.entry_at WHERE p.id=?1").bind(o.id + "|amend|" + o.wayHeld.at).first();
  return d || null;
}
/* the change a tap drafts, as the order holds it */
const wayHeldOf = (o, at, now, was) => ({ at, was: was || (o.mode === "deliver" ? "deliver" : "collect"), now });
/* NOTHING IS CHANGED ON AN ORDER STILL SHOWING A WAY HE TURNED DOWN: the next minute puts it back (tellSite), and a change measured before that would be measured on it. Only while that is
   due: past BACK_MS something else holds it (a claim of theirs, a twin's money), and a change is taken as ever, from the way before the one turned down */
const BACK_MS = 5 * 60000;
const PUTTING_BACK = "the change you rejected is being put back on this order: try again in a minute";
const termsSame = (o, row) => Math.abs(+row.qty - +o.qty) < 0.0004 && Math.abs(+row.total - +o.total) < 0.004 && (!!row.trip || Math.abs((+row.delivery || 0) - (+o.delivery || 0)) < 0.004);
/* what the return leg states, with the way owed beside it; where the figures agree already, the way alone */
const agreedWay = (o, row, moved, way) => { const t = termsFromRow(o, row, moved);
  return !way ? t : t ? Object.assign(t, way) : termsSame(o, row) && !(o.payments || []).some((p) => p && p.claim === "waiting")
    ? { qty: +(+o.qty).toFixed(3), total: +(+o.total).toFixed(2), delivery: +(+(o.delivery || 0)).toFixed(2), ...way } : null; };
const settledWay = (o, row, way) => { const s = settledFromRow(o, row);
  if (!way) return s;
  if (s) return Object.assign(s, way);
  const t = agreedWay(o, row, 0, way), q = o.queued || {};
  return t && Math.abs(rowPaidFor(o, row) - (+o.paid || 0)) < 0.004 && Math.abs(rowOut(row) - (+o.moved || 0)) < 0.0004 && !((+o.paid || 0) > (+q.paid || 0) + 0.004)
    && !((+o.moved || 0) > (+q.moved || 0) + 0.0004) ? Object.assign(t, { paid: +(+o.paid || 0).toFixed(2), moved: +(+o.moved || 0).toFixed(3) }) : null; };
/* `opts.force` is the outbox's pass (src/outbox.js): a booked sale tells the orders NOW, whatever version the Counter was last told of. It skips the "already told this version" exit and
   leaves TOLD_MARK and TOLD_FAILED to the regular pass, which owns them (a clean forced pass must not hide the global pass's fault, or move the mark past a fold it never read). Every message it sends is
   the leg's own: state, raise-only (credit only lowers), safe to send twice. */
export async function tellSite(env, fixes, mirror, opts = {}) {
  if (!env.SALT_LEDGER || !env.SALT_QUEUE) return { ok: true, told: 0 };
  let snap = null;
  try { snap = await snapshotWithSource(env.SALT_LEDGER, "v,stamped"); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
  /* S5f-4: the version a pass was for is git's in the old world and the Book's revision (`book@<rev>`) when the Book is the source, where an approval moves no git version; read BEFORE the book, so a tap in between makes the next pass run again, never skip */
  let v = null;
  try { v = await tokenFrom(env.SALT_LEDGER, snap); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
  /* a forced pass with no revision to read (git as the source while a seed deletes the snapshot) told nobody, so it is not clean either; the regular pass answers as before */
  if (!v) return opts.force ? { ok: false, error: "the book's revision could not be read" } : { ok: true, told: 0 };
  if (!opts.force && (await env.SALT_QUEUE.get(TOLD_MARK)) === v) return { ok: true, told: 0, v };
  const redo = opts.force ? null : await env.SALT_QUEUE.get(TOLD_REDO);
  const r = await listOrders(env, true);   /* every order: a finished one follows its row too */
  if (!r.ok) return { ok: false, error: r.error };
  const book = await (mirror ? mirror() : readBook(env.SALT_LEDGER)).catch(() => null);
  const sales = (book && book.sales) || [];
  /* a forced pass that read no book told nobody, so it is not clean: the drain counts a try and keeps its rows. The regular pass answers as before, its mark unmoved */
  if (!sales.length) return opts.force ? { ok: false, error: "the book could not be read" } : { ok: true, told: 0, v };
  await acceptRids(env.SALT_LEDGER, r.orders);
  const { byKey, rows, byRid, ended } = rowIndex(sales), ix = { byKey, byRid }, tally = new Map();
  const at = boundOf(book);   /* the flight checks take the bound of THIS book */
  /* with the Book the source a tapped row is on the book read here, and an amendment names its row by rid (AMENDS), so the
     forced pass follows orders too, and both passes follow alike. What it could not follow is the regular pass's to try again and report
     (TOLD_FAILED), never a fault of the outbox's rows, which would then wait on it */
  /* item 4: a forced pass with `only` (the orders its booked rows name, onlyOrders) tells those alone; followFree, the keys named and the fixes waiting are still read off every order */
  const only = opts.force && opts.only ? onlyOrders(r.orders, sales, opts.only) : null;
  const fr = await followRows(env, r.orders, { byKey, rows, byRid, ended }, at, { only });
  const followed = fr.followed, failed = opts.force ? [] : fr.failed;
  /* a fix not yet sent to an order (an undo on its row) is the one road for what it takes back: a settled order waits for it (Fable's review) */
  const allFixes = (fixes || SITE_FIXES).concat(undoFixes(r.orders, byKey, rows, byRid));
  const fixedDone = (await env.SALT_QUEUE.get(FIXED_MARK, "json").catch(() => null)) || {};
  const fixWaits = new Set(allFixes.filter((f) => !fixedDone[f.id]).map((f) => f.order));
  let told = 0;
  const named = namedKeys(r.orders, ix);
  for (const o of r.orders) {
    if (only && !only.has(o.id)) continue;
    if (!o.ledgerKey || ["cancelled", "declined"].includes(o.status)) continue;
    const { row, k, by } = rowFor(o, ix, tally, "return leg");   /* V4a: never a salt twin's row by the old shape; item 3A: by its rid first */
    if (!row) continue;
    /* a key two live orders name is neither's row: one re-dated away and another landed under its old key */
    if (named.get(k) > 1) continue;
    /* a key two rows share names neither: byKey keeps one of the twins. A rid names its own, but only for what an order buys: where its money and goods
       already agree. What a twin's row says of money is left to the fixes (undoFixes), which pass such a row over, so nothing is taken off an order twice */
    const sole = rows.get(k) === 1;
    const mine = sole || (by === "rid" && Math.abs(rowPaidFor(o, row) - (+o.paid || 0)) < 0.004 && Math.abs(rowOut(row) - (+o.moved || 0)) < 0.0004);
    /* what the book ended, the order ends: a row cancelled there cancels its order, and a write-off marks it written off
       (or undone, clears it), once nothing of the order's own is on its way to the row */
    /* a cancel of a row with goods out (a hand fold) is not the order's: the site would refuse it for good, so it is never sent (Fable's review) */
    const out = POSITION_ENGINE.txEffDeliv(row) > 0.0004 || (+o.moved || 0) > 0.0004;
    const end = row.cancelled ? (out ? null : "cancelled") : !!row.defaulted !== !!o.writtenOff ? (row.defaulted ? "writtenOff" : "restored") : null;
    if (end && sole && !fixWaits.has(o.id) && !(await orderInFlight(env, o, at))) {
      const b = await site(env, "/desk/orders/" + encodeURIComponent(o.u) + "/" + encodeURIComponent(o.id), {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ bookEnd: end })
      });
      if (!b || !b.ok) failed.push({ id: o.id, why: "the site would not take its row's end" + (b ? " (http " + b.status + ")" : "") });
      else told++;
    }
    if (row.cancelled || row.defaulted) continue;
    /* THE REWARD WORD FOLLOWS THE BOOK (rwdOf): given once a reward row names this order's row, and a cross that no longer holds cleared */
    const want = sole ? rwdOf(book, row, o.rwd, new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10)) : undefined;
    if (want !== undefined) {
      const w = await site(env, "/desk/orders/" + encodeURIComponent(o.u) + "/" + encodeURIComponent(o.id), {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mark: { rwd: want } })
      });
      if (!w || !w.ok) failed.push({ id: o.id, why: "the site would not take its reward word" + (w ? " (http " + w.status + ")" : "") });
      else told++;
    }
    /* read once an order; one that cannot be read is tried again next minute */
    let way = null, wayWhole = null;   /* wayWhole: beside the row's figures whole, sent only with nothing on its way, so its goods out are the row's (a handover he rejected is not out) */
    if (mine && !fixWaits.has(o.id)) try { const st = ((await wayStatus(env.SALT_LEDGER, o)) || {}).status; way = wayOwed(o, row, st); wayWhole = wayOwed(Object.assign({}, o, { moved: rowOut(row) }), row, st); } catch (e) { failed.push({ id: o.id, why: "its last change could not be read" }); continue; }
    if (o.status === "done") {
      /* a settled order takes all its row states, its money and goods included, once nothing is on its way to the row */
      const s = mine && !fixWaits.has(o.id) ? settledWay(o, row, wayWhole) : null;
      if (!s || await orderInFlight(env, o, at)) continue;
      const d = await site(env, "/desk/orders/" + encodeURIComponent(o.u) + "/" + encodeURIComponent(o.id), {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ restate: Object.assign({}, s, { book: true }) })
      });
      if (!d || !d.ok) failed.push({ id: o.id, why: "the site would not take its row's figures" + (d ? " (http " + d.status + ")" : "") });
      else told++;
      continue;
    }
    const ledger = {};
    const paid = rowPaidFor(o, row), moved = rowOut(row);   /* less their credit, the order's own field */
    /* money or goods LOWERED on the book (a Correction, never an undo, which its fix tells) reach an agreed order too, as the
       book's figures whole, once nothing of the order's own is on its way and the site holds no move the book has not heard */
    if (sole && !fixWaits.has(o.id) && (paid < (+o.paid || 0) - 0.004 || moved < (+o.moved || 0) - 0.0004)) {
      const s = settledWay(Object.assign({}, o, { status: "done" }), row, wayWhole);
      if (s && !(await orderInFlight(env, o, at))) {
        const d = await site(env, "/desk/orders/" + encodeURIComponent(o.u) + "/" + encodeURIComponent(o.id), {
          method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ restate: { ...s, book: true } })
        });
        if (!d || !d.ok) failed.push({ id: o.id, why: "the site would not take its row's figures" + (d ? " (http " + d.status + ")" : "") });
        else told++;
        continue;
      }
      /* nothing sent (a move of its own on its way): what rose on the book is still told, below (Fable's review) */
    }
    /* a take-back lowers the order at his tap, before its Correction folds, so while an amendment
       of the order is on its way the row's older, higher figures are not raised back onto it; a take-back he rejects heals by this raise once it is decided */
    const raises = paid > (+o.paid || 0) + 0.004 || moved > (+o.moved || 0) + 0.0004;
    const held = raises && await takeBackHolds(env, o, row, at);
    if (!held && paid > (+o.paid || 0) + 0.004) ledger.paid = paid;
    if (!held && moved > (+o.moved || 0) + 0.0004) ledger.moved = moved;
    /* a credit the fold cut short (no open refund covered it) is lowered on the order, so it owes the right figure */
    if (+o.credit > 0.004 && (+row.credit || 0) < +o.credit - 0.004) ledger.credit = +(+row.credit || 0).toFixed(2);
    if (Object.keys(ledger).length) {
      const m = await site(env, "/desk/orders/" + encodeURIComponent(o.u) + "/" + encodeURIComponent(o.id), {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ledger })
      });
      if (!m || !m.ok) { failed.push({ id: o.id, why: "the site would not take it" + (m ? " (http " + m.status + ")" : "") }); continue; }
      told++;
    }
    /* AND THE ORDER STATES WHAT ITS ROW STATES. A Correction on the row (Counter Admin's Corrections, a hand fold) changed
       the book alone, so the order kept its old figure (CR3-DAM's s263: 65 on the book, 80 on the order). The row wins, except
       while a change of the order's own is on its way to the row: his Amend and a close tell the order at the tap, before it folds. */
    const terms = mine ? agreedWay(o, row, ledger.moved, way) : null;
    if (!terms || await termsInFlight(env, o, at)) continue;
    const t = await site(env, "/desk/orders/" + encodeURIComponent(o.u) + "/" + encodeURIComponent(o.id), {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ restate: terms })
    });
    if (!t || !t.ok) failed.push({ id: o.id, why: "the site would not take its row's figures" + (t ? " (http " + t.status + ")" : "") });
    else told++;
  }
  /* fix 4: the committed list's corrections, sent on the list of orders this pass already read; and (plan 4) each undo the book now holds
     on a site order's row, taking back off the order what it took back off the row, once, by its own id */
  /* S6: a forced pass READS the fixes (a settled order still waits for an unsent undo, above) and SENDS none. A fix is applied by the order book with no id check of its own, so two passes at once, or a
     pass reading the book in the view's order (the undo's place in `row.amend`, which names its fix, is the fold's order only after the fold), could apply an undo twice. The regular pass owns every fix. */
  const fx = opts.force ? {} : await sendFixes(env, r.orders, allFixes);
  failed.push(...(fx.failed || []));
  /* the mark moves only on a clean pass, so an order the site refused is tried again next minute
     rather than waiting for the next fold; and only on the book its token names (bookIsToken), else the next minute runs again */
  if (!failed.length && !opts.force && bookIsToken(book, v) && (await env.SALT_QUEUE.get(TOLD_REDO)) === redo) await env.SALT_QUEUE.put(TOLD_MARK, v);
  /* and what held it, for the tie-out to name (Fable's review): the stall is then an order's, not the return leg's */
  if (!opts.force) try { if (failed.length) await env.SALT_QUEUE.put(TOLD_FAILED, JSON.stringify({ v, at: new Date().toISOString(), failed: failed.slice(0, 20) })); else await env.SALT_QUEUE.delete(TOLD_FAILED); } catch (e) {}
  const ridFallback = [...tally.values()].reduce((n, l) => n + l.size, 0);   /* item 3A: orders read by key that should name their row by rid, counted */
  return Object.assign({ ok: true, told, v }, opts.force ? { forced: true } : {}, only ? { only: only.size } : {}, followed ? { followed } : {}, ridFallback ? { ridFallback } : {}, fx.sent ? { fixed: fx.sent } : {}, fx.refused ? { refused: fx.refused } : {}, fx.waiting ? { waiting: fx.waiting } : {},
    failed.length ? { failed } : {});
}

/* ---- THE TIE-OUT ---------------------------------------------
 * Every site order that has a row against the row: size, goods, delivery (a trip row's is its trip's, so not read), paid, handed over,
 * and the end (cancelled with cancelled, written off with written off). A difference a move of the order's own on its way explains
 * (orderInFlight) is listed as waiting, never as a fault; an order whose key names no row is a fault unless its pending row or a close
 * is still to land. And the return leg itself: a book version the Counter has not been told of for TIEOUT_STALL_MS is a fault, so a
 * stalled pass is never silent. The answer is kept at KV TIEOUT_KEY for Counter Admin's Ledger; a clean one is the proof. */
export const TIEOUT_KEY = "orders:tieout";
const TOLD_FAILED = "orders:toldFailed";
/* how many live orders name each key: a key two of them name is neither's row */
const namedKeys = (orders, idx) => {
  const n = new Map();
  for (const o of orders || []) { if (!o || o.test || !o.ledgerKey || ["cancelled", "declined"].includes(o.status)) continue; const k = idx ? rowFor(o, idx).k : ledgerKeyOf(o); n.set(k, (n.get(k) || 0) + 1); }   /* item 3A: the key its row stands at, by its rid first */
  return n;
};
const TIEOUT_STALL_MS = 15 * 60000;
/* THE BOOK'S ROWS BY KEY, AS THE RETURN LEG AND THE TIE-OUT READ THEM. A key names one row. Where a site
   order's live row shares its key with cancelled rows only (an amendment that took a cancelled row's name, before keyClash refused it), the live row
   is the key's for a live order, counted once, and the cancelled one is kept apart (`ended`) for the cancelled order that names it; the drafter and
   the fold already read open rows alone. Two live rows, a live hand row beside a cancelled one, or cancelled rows alone are as before: the newest
   is byKey's and every row counts, so neither of two twins is ever taken. */
export function rowIndex(sales) {
  const all = new Map(), byKey = new Map(), rows = new Map(), byRid = new Map(), ended = new Map();
  for (const s of sales || []) { const k = POSITION_ENGINE.ovKey(s); all.set(k, (all.get(k) || []).concat([s])); if (s.rid) byRid.set(s.rid, s); if (s.cancelled) ended.set(k, s); }
  for (const [k, l] of all) {
    const live = l.filter((s) => !s.cancelled);
    if (l.length > 1 && live.length === 1 && live[0].road === "site") { byKey.set(k, live[0]); rows.set(k, 1); }
    else { byKey.set(k, l[l.length - 1]); rows.set(k, l.length); }
  }
  return { byKey, rows, byRid, ended };
}
/* a stale yes of a handover or a payment whose order and its one row agree on that stage's figure: nothing of it is owed (the tie-out lets it go) */
export function yesHeld(y, o, byKey, n, byRid) {
  if (!y || !o || !["move", "pay"].includes(y.stage) || !o.ledgerKey) return false;
  const { row, k } = rowFor(o, { byKey, byRid });   /* item 3A: by its rid first */
  if (!row || (n.get(k) || 0) !== 1) return false;
  if (y.stage === "move") return Math.abs(rowOut(row) - (+(+o.moved || 0).toFixed(3))) < 0.0004;
  return Math.abs(+POSITION_ENGINE.txPaid(row).toFixed(2) - +((+o.paid || 0) + (+o.credit || 0)).toFixed(2)) < 0.005;
}
/* EVERY DIFFERENCE IS SAID IN WORDS HE READS ON SALT ADMIN. No order
   id, no key and no "row" or "yes": the order is named by its customer code, book, size, total and day (`who`), a stage by the tap he made
   (TAP_WORD), a day as DD Mon YYYY, and the book's side as "the book". The id stays on the item (`order`, `rid`) for the page to open the order. */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const sayDay = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || "")); return m && MONTHS[+m[2] - 1] ? m[3] + " " + MONTHS[+m[2] - 1] + " " + m[1] : String(d || "an unknown day"); };
const TAP_WORD = { ack: "Accept", pay: "Received", cash: "Cash received", move: "handover", close: "close", cancel: "cancellation", amend: "change" };
const sayRM = (x) => (+(+x || 0).toFixed(2));
/* a book is its key, capitalised */
const sayBook = (b) => b.charAt(0).toUpperCase() + b.slice(1);
export function tieWho(o) {
  if (!o) return "an order no longer on the site";
  const book = String(o.product || "salt"), q = +(+o.qty || 0).toFixed(3), party = o.code ? (o.forFriend ? bucketFor(o.code) : o.code) : "an account with no code";
  return [party, sayBook(book), q + (q === 1 ? " unit" : " units"), sayRM((+o.total || 0) + (+o.delivery || 0)), "ordered " + sayDay(klDate(new Date(o.at || 0)))].join(", ");
}
/* what the book was asked for, read off the key (party|day|goods and delivery|book): the day and the figure, never the key itself */
const sayKey = (k, o) => {
  const p = String(k || "").split("|"), fig = +p[2], now = +(((+o.total || 0) + (+o.delivery || 0)).toFixed(2));
  return "the book has no sale for this order: it looked for one of " + sayRM(fig) + " on " + sayDay(p[1])
    + (Number.isFinite(fig) && Math.abs(fig - now) > 0.004 ? ", and the order now says " + sayRM(now) : "");
};
const sayRenamed = ([from, to]) => "waiting for the name change from " + from + " to " + to + ": the order and its sale are not both on the new code yet";
const CLAIM_SAY = "a payment they say they sent waits on your Received or Not found";
/* AN ORDER WITH NO SALE WHOSE ACCEPT WAS REJECTED is told what fits its filing, read off that filing and the book already in hand;
   null is the ordinary line (tap Accept again or cancel). Where the book holds another live sale of theirs, of its book, dated on or after the earlier of the
   day the order was placed and its key's day (the Accept day or the day he set, dayOf; Fable's review: a hand sale is often dated the placed day, or later,
   the window Not needed's own cover test reads), that sale may be a hand merge
   holding this order (docs/DESK.md, "Version B (3B)", shape (b)): Accept again is guarded by the order's own key, which names no sale here, so one tap would
   book it twice, and a cancel would leave the other member short. That sale may as well be another order's own, so the line says what to do either way; a
   reward or loyalty row the fold raises (rewardOf) is never one. A Not needed filing (the order's card in Salt Admin) is offered nothing again (againOf), so it
   is not told to tap. A withdrawal is never read here: dropAck runs only on a cancelled or declined order, and an ended order with no sale is skipped above.
   No semicolon in any of them: Salt Admin joins an order's sentences with "; " (tieLine in stmt/owner.js). */
const rejectedSay = (ack, k, sales, o) => {
  const by = ack && ack.decided_by;
  if (isCovered(by)) return ["you filed its sale as Not needed on the order's card, which says the book holds it already: ask a session to join the order to the sale that holds it"];
  const [p, d, , b] = String(k || "").split("|"), c = POSITION_ENGINE.ownerCode(p), placed = String((o && o.at) || "").slice(0, 10), from = placed && placed < d ? placed : d;
  const other = (sales || []).some((s) => {
    if (!s || s.cancelled || s.rewardOf) return false;
    const q = POSITION_ENGINE.ovKey(s).split("|");
    return POSITION_ENGINE.ownerCode(q[0]) === c && q[1] >= from && q[3] === b;
  });
  return other ? ["you rejected its sale under Approve, and the book holds another sale of theirs since this order was placed: if one of them covers this order, do not tap Accept again, which would book it twice, and do not cancel it. Ask a session to join the order to that sale. If none covers it, tap Accept again or cancel the order"] : null;
};
/* A SALE NO ORDER NAMES, said as he knows it (code, book, size, total, day) and what cures it. Its own list
   beside the differences, never one of them: deskImport's clean gate reads faults and waiting alone, so the import that cures one is never blocked. */
export function rowWho(s) {
  const book = String((s && s.product) || "salt"), q = +(+(s && s.qty) || 0).toFixed(3);
  return [(s && s.customer) || "a sale with no customer", sayBook(book), q + (q === 1 ? " unit" : " units"),
    sayRM((+(s && s.total) || 0) + (+(s && s.delivery) || 0)), "sold " + sayDay(s && s.date)].join(", ");
}
export const ORDERLESS_SAY = "no site order names this sale: once it is paid and handed over in full it is brought in as an older sale's order";
/* a reading never blocks the tie-out, and so never the import that cures one: a row it cannot read lists nothing */
const orderlessSafe = (book, orders, byKey) => { try { return orderlessOf(book, orders, { byKey }); } catch (e) { return []; } };
export const orderlessOf = (book, orders, idx) => orderlessSales(book, orders, idx).map((s) => ({ ...(s.rid ? { rid: s.rid } : {}), who: rowWho(s), what: [ORDERLESS_SAY] }));
/* an order's key with its party moved to another code, its -R kept, and whether that key names one live sale */
const partyKey = (k, code) => { const p = String(k || "").split("|"), own = POSITION_ENGINE.ownerCode(p[0]); return [code + p[0].slice(own.length), ...p.slice(1)].join("|"); };
const oneLive = (idx, rows, k) => rows.get(k) === 1 && !!idx.byKey.get(k) && !idx.byKey.get(k).cancelled;
export async function tieOut(env, mirror, now = new Date(), opts = {}) {
  const at = now.toISOString(), faults = [], waiting = [];
  let snap = null;
  try { snap = await snapshotWithSource(env.SALT_LEDGER, "v, at"); } catch (e) { snap = null; }
  /* S5f-4: the version the Counter should have been told of: git's, or the Book's revision when the Book is the source (the mirror is frozen then, so its moment says nothing: the stall is timed from the first pass that saw this revision) */
  let v = null, since = snap && snap.at ? Date.parse(snap.at) : NaN;
  try {
    v = await tokenFrom(env.SALT_LEDGER, snap);
    if (v && BOOK_TOKEN.test(v)) {
      const seen = await env.SALT_QUEUE.get(TOLD_SEEN, "json").catch(() => null);
      if (!seen || seen.v !== v) { since = now.getTime(); await env.SALT_QUEUE.put(TOLD_SEEN, JSON.stringify({ v, at: at })); } else since = Date.parse(seen.at);
    }
  } catch (e) { v = null; }
  const told = await env.SALT_QUEUE.get(TOLD_MARK);
  if (v && told !== v && Number.isFinite(since) && now.getTime() - since > TIEOUT_STALL_MS) {
    let held = null;
    try { held = await env.SALT_QUEUE.get(TOLD_FAILED, "json"); } catch (e) { held = null; }
    const who = held && Array.isArray(held.failed) && held.failed.length ? "; held by " + held.failed.map((f) => (f.id || "the pass") + " (" + f.why + ")").join(", ") : "";
    faults.push({ what: "return leg", why: "the Counter has not been told of book " + v + " since " + new Date(since).toISOString() + " (last told " + (told || "never") + ")" + who,
      say: "the orders have not been brought up to date with the book since " + sayDay(klDate(new Date(since))) + ": open Approve, and if nothing waits there, tell the session that looks after the Desk" });
  }
  const r = await listOrders(env, true);
  if (!r.ok) return { at, v, ok: false, error: "the site's orders could not be read: " + (r.error || "") };
  const book = await (mirror ? mirror() : readBook(env.SALT_LEDGER)).catch(() => null);
  if (!book || !book.sales) return { at, v, ok: false, error: "the book could not be read" };
  if (!bookIsToken(book, v)) v = book.version;   /* the check names the revision it read, so one made on the minute's book from before a tap is not kept as that tap's, and the next minute's is due */
  const bound = boundOf(book);   /* the flight checks take the bound of THIS book */
  const { byKey, rows: n, ended: endedByKey, byRid } = rowIndex(book.sales), ix = { byKey, byRid }, tally = new Map(), stamp = [], staleRid = [];
  const f2 = (x) => +(+x || 0).toFixed(2), f3 = (x) => +(+x || 0).toFixed(3), named = namedKeys(r.orders, ix);
  /* A RENAME ON ITS WAY: the order and its sale (its rid's row, else the one row at its key with the party moved) stand on the two ends of a rename he approved in
     the last TIEOUT_STALL_MS, whichever side is behind. Past that it is a difference again, so a rename that never lands is never hidden. */
  let fresh = null;
  const renamed = async (o, k) => {
    if (!o.code) return null;
    const young = (x) => now.getTime() - Date.parse(x.at) < TIEOUT_STALL_MS;
    if (!fresh) fresh = (await renamesNear(env, now)).some(young) ? ((await bookRenames(env)) || { renames: [] }).renames.filter(young) : [];
    if (!fresh.length) return null;
    const joins = (a, b) => walkRenames(a, fresh).includes(b) || walkRenames(b, fresh).includes(a), said = (a, b) => (walkRenames(a, fresh).includes(b) ? [a, b] : [b, a]);
    const sale = o.rid ? byRid.get(o.rid) : null;
    if (sale) {
      const at = POSITION_ENGINE.ownerCode(sale.customer);
      return !sale.cancelled && (sale.product || "salt") === (o.product || "salt") && at !== o.code && joins(o.code, at) ? said(o.code, at) : null;
    }
    const own = POSITION_ENGINE.ownerCode(String(k || "").split("|")[0]);
    if (!joins(own, o.code)) return null;
    const at = [...new Set(fresh.flatMap((x) => x.pairs.flat()))].find((c) => c !== own && joins(own, c) && oneLive(ix, n, partyKey(k, c)));
    return at ? said(own, at) : null;
  };
  /* A YES OLDER THAN A DAY THAT NO ROW SPENT holds nothing. One whose move the book holds all the same (its row drafted
     without it, under Approve, or a later move of the same stage carrying it) is spent by the book: it is let go, said in the yes itself, and
     never named again. One whose order and row still differ on that stage's figure is named: the move may still be owed. */
  try {
    const old = (await env.SALT_LEDGER.prepare("SELECT id, order_id, stage, at FROM preapproval WHERE status='waiting' AND entry_at IS NULL AND json_extract(shown,'$.offer') IS NULL AND at <= ?1 ORDER BY at LIMIT 20").bind(yesFresh(now.getTime())).all()).results || [];
    for (const y of old) {
      const o = r.orders.find((x) => x && x.id === y.order_id);
      if (o && yesHeld(y, o, byKey, n, byRid)) {
        if (opts.readOnly) continue;   /* item 3A (Fable's L8): a dry backfill reads, and lets go of nothing */
        await env.SALT_LEDGER.prepare("UPDATE preapproval SET status='void', decided_at=?1, shown=json_set(CASE WHEN json_valid(shown) THEN shown ELSE '{}' END,'$.retired',?2) WHERE id=?3 AND status='waiting' AND entry_at IS NULL")
          .bind(at, "the book holds its " + y.stage + " already", y.id).run();
        continue;
      }
      /* with no sale on the book for its order the tap is not lost, it is held for that sale (deskPass, the reconcile), so "tap it again" was the wrong advice */
      if (o && !o.test && o.ledgerKey && ROWED_ON_SITE.includes(o.status) && !rowFor(o, ix).row && await renamed(o, rowFor(o, ix).k)) continue;   /* its order says it is waiting for the name change */
      const tap = "the " + (TAP_WORD[y.stage] || y.stage) + " you tapped on " + sayDay(klDate(new Date(y.at))), f = o && o.ledgerKey ? rowFor(o, ix) : null;
      faults.push({ order: y.order_id, who: tieWho(o), what: [f && f.k && !f.row ? tap + " is held, not lost: it is booked once the book has this order's sale"
        : tap + " never reached Approve, so the book does not hold it: tap it again on the order if it is still owed"] });
    }
  } catch (e) { /* the yeses are read again next pass */ }
  /* a row several live orders name is their sum: each is read against it with the others */
  const sums = new Map();
  for (const o of r.orders) {
    const k = o.test || !o.ledgerKey ? null : rowFor(o, ix).k;
    if (!k || ["cancelled", "declined"].includes(o.status) || !(named.get(k) > 1)) continue;
    const g = sums.get(k) || { n: 0, qty: 0, total: 0, delivery: 0, paid: 0, moved: 0, off: 0 };
    for (const f of ["qty", "total", "delivery", "paid", "moved", "credit"]) g[f] = (g[f] || 0) + (+o[f] || 0);
    g.n++; if (o.writtenOff) g.off++;
    sums.set(k, g);
  }
  let orders = 0;
  for (const o of r.orders) {
    if (o.test || !o.ledgerKey || !ROWED_ON_SITE.concat(["cancelled", "declined"]).includes(o.status)) continue;
    const f = rowFor(o, ix, tally, "tie-out"), k = f.k, ended = ["cancelled", "declined"].includes(o.status);   /* item 3A: by its rid first */
    const yielded = ended && f.by === "key" && endedByKey.has(k) && !byKey.get(k).cancelled;   /* its cancelled row gave the key to a live one (rowIndex) */
    const row = yielded ? endedByKey.get(k) : f.row;
    if (ended && !row) continue;   /* withdrawn before its row landed, or its row dropped: nothing to tie */
    orders++;
    const diff = [];
    if (!row) diff.push(sayKey(k, o));
    else if ((n.get(k) || 0) > 1) diff.push("the book holds two sales of theirs with this day and total, so it cannot tell which is this order's");
    else {
      const g = !ended ? sums.get(k) : null, fig = g || o, on = g ? "on its " + g.n + " orders" : "on the order", bk = "on the book";
      const off = g ? (g.off === g.n ? true : g.off === 0 ? false : null) : !!o.writtenOff;
      if (!!row.cancelled !== ended) diff.push(row.cancelled ? "its sale on the book is cancelled and the order is " + o.status : "the order is " + o.status + " and its sale on the book is not");
      if (!ended) {
        if (off === null) diff.push("some of the orders sharing its sale on the book are written off and some are not");
        else if (!!row.defaulted !== off) diff.push(row.defaulted ? "its sale on the book is written off and the order is not" : "the order is written off and its sale on the book is not");
        if (Math.abs(f3(row.qty) - f3(fig.qty)) > 0.0004) diff.push("units " + f3(fig.qty) + " " + on + ", " + f3(row.qty) + " " + bk);
        if (Math.abs(f2(row.total) - f2(fig.total)) > 0.004) diff.push("goods " + f2(fig.total) + " " + on + ", " + f2(row.total) + " " + bk);
        if (!row.trip && Math.abs(f2(row.delivery) - f2(fig.delivery)) > 0.004) diff.push("delivery " + f2(fig.delivery) + " " + on + ", " + f2(row.delivery) + " " + bk);
        const paid = f2(POSITION_ENGINE.txPaid(row)), moved = rowOut(row);
        if (Math.abs(paid - f2(+fig.paid + (+fig.credit || 0))) > 0.004) diff.push("paid " + f2(+fig.paid + (+fig.credit || 0)) + " " + on + ", " + paid + " " + bk);   /* their credit is paid on the row */
        if (Math.abs(moved - f3(fig.moved)) > 0.0004) diff.push("handed over " + f3(fig.moved) + " " + on + ", " + moved + " " + bk);
      }
    }
    /* item 3A (M1): an order that ties out with its row, read by key, is a candidate for that row's rid; stampRids takes it only while the whole check is clean */
    if (!diff.length && !ended && row && f.by === "key" && !row.cancelled && STAMP_RID_RE.test(String(row.rid || "")) && (n.get(k) || 0) === 1
      && POSITION_ENGINE.ownerCode(row.customer) === o.code) stamp.push({ o, rid: row.rid, road: row.road });
    /* and an order whose rid names a row no longer live (cancelled, or another book's) with no live row to move to: its stages naming that rid are refused at drafting, so it is listed (staleRid) */
    else if (!ended && o.rid && f.by === "key" && !isImported(o)) staleRid.push({ order: o.id, who: tieWho(o), rid: o.rid });
    if (!diff.length) continue;
    /* a sale that stands under the other end of a rename minutes old is waiting for it, never a difference */
    const rn = row ? null : await renamed(o, k), claimed = (o.payments || []).some((p) => p && p.claim === "waiting");
    if (rn) { waiting.push({ order: o.id, who: tieWho(o), rename: true, what: claimed ? [sayRenamed(rn), CLAIM_SAY] : [sayRenamed(rn) + ", and there is nothing to tap"] }); continue; }
    const item = { order: o.id, who: tieWho(o), ...(row && row.rid ? { rid: row.rid } : {}), what: diff };
    /* a claim of theirs waiting holds the order on purpose: his Received or Not found is owed, so it is waiting, said so (Fable's review) */
    if (claimed) waiting.push({ ...item, what: diff.concat([CLAIM_SAY]) });
    else if (await orderInFlight(env, o, bound)) waiting.push(item);
    else if (!row) {
      const ack = await ackFate(env, o, bound);
      /* its pending row rejected under Approve is no row to come: the re-offer is owed, unless its filing or another sale of theirs that day says otherwise (rejectedSay) */
      if (ack && ack.status === "rejected") faults.push({ ...item, what: diff.concat(rejectedSay(ack, k, book.sales, o) || ["you rejected its sale under Approve: tap Accept again or cancel the order"]) });
      else if (!ack || !ack.landed) waiting.push(item); else faults.push(item);
    }
    else faults.push(item);
  }
  const ridFallback = [...new Set([...tally.values()].flatMap((l) => [...l]))];
  const out = { at, v, told, ok: true, orders, clean: !faults.length, faults: oneAnOrder(faults), waiting, orderless: orderlessSafe(book, r.orders, byKey),
    ridFallback: { count: ridFallback.length, orders: ridFallback.slice(0, 20) }, staleRid, ...(faults.length ? {} : { stamp: await stampable(env, stamp, bound, opts.stampAll ? Infinity : STAMP_MAX) }) };
  return out;
}
/* THE STAMP. A rid is written onto an order only from the row the follow resolves (its key's one row, of its
   own code), never from the Accept draft; only while the tie-out it came from is clean; never onto a cancelled row; and only once the order's own pending row
   has landed on the book, the draft booked, so a row that differs from his yes is never named. An order whose rid names a cancelled row moves to the live row
   only by a mark naming both (ridWas). Orders sharing one row each take its one rid. At most STAMP_MAX a pass; the backfill
   (tools/orders-rid.mjs) is the road for the rest.
   AN ORDER WHOSE ACCEPT HE REJECTED AND BOOKED BY HAND TAKES ITS ROW'S RID TOO: `approved and landed` can never be true of it, so it would be read by
   key for ever. A rejected draft is no row to come, so the row the clean tie-out resolved is the order's: stamped once nothing of the order's is on its
   way (orderInFlight: a second Accept, a move, a yes of his waiting), and only onto a row the site did not make (a site row is always some Accept's own
   row, so it is never taken for a rejected one's; an order whose approval mark failed heals by the first road once it is told again). A draft still
   pending, or approved and not yet on the book, is stamped only when it lands. */
export const STAMP_RID_RE = /^[a-z][0-9]{1,6}$/;
const STAMP_MAX = 40;
async function stampable(env, cands, bound, max = STAMP_MAX) {
  const out = [];
  for (const { o, rid, road } of cands) {
    if (out.length >= max) break;
    if (!o.u || !o.id || o.test || !ROWED_ON_SITE.includes(o.status)) continue;
    const ack = await ackFate(env, o, bound);
    if (!ack) continue;
    const own = !!ack.landed && ack.status === "approved";
    const hand = !own && ack.status === "rejected" && road !== "site" && !(await orderInFlight(env, o, bound));
    if (!own && !hand) continue;
    out.push(Object.assign({ u: o.u, id: o.id, rid }, o.rid ? { ridWas: o.rid } : {}));
  }
  return out;
}
/** THE BACKFILL, the Desk half of tools/orders-rid.mjs. Dry by default: every order the clean tie-out would stamp, with no cap,
    and every order whose rid names a row no longer live (staleRid). `dry: false` stamps them and reads every one back. Refused whole unless the tie-out is clean
    with nothing waiting, as the import is. */
export async function deskRidStamp(env, b, mirror, now = new Date()) {
  const no = (status, error) => ({ ok: false, status, error });
  if (!env.SALT_LEDGER || !env.SALT_QUEUE) return no(503, "the book is not configured");
  const dry = !b || b.dry !== false;   /* dry unless asked for false, as the import */
  mirror = mirror || bookOnce(env.SALT_LEDGER);
  const tie = await tieOut(env, mirror, now, { stampAll: true, readOnly: dry });
  if (!tie.ok) return no(409, "the tie-out could not be read (" + (tie.error || "no reason given") + "), so nothing is stamped");
  if (tie.waiting.length || !tie.clean) return no(409, "the book and the orders do not agree yet (" + tie.faults.length + " fault" + (tie.faults.length === 1 ? "" : "s") + ", " + tie.waiting.length + " waiting), so nothing is stamped");
  const stamp = tie.stamp || [], base = { ok: true, dry, fallback: tie.ridFallback.count, staleRid: tie.staleRid };
  if (dry) return { ...base, stamp };
  const st = await stampRids(env, stamp);
  const r = await listOrders(env, true);
  if (!r.ok) return { ...base, ...st, stamp, readBack: "the site's orders could not be read back: " + (r.error || "") };
  const byId = new Map(r.orders.map((o) => [o.id, o])), differ = stamp.filter((x) => !byId.get(x.id) || byId.get(x.id).rid !== x.rid).map((x) => x.id);
  return { ...base, ...st, stamp, differ };
}
/** The minute's tie-out, kept at TIEOUT_KEY with no `stamp` in it, and (item 3A, Fable's L7) its stamps sent only when it is clean with nothing waiting,
    as the backfill. { tie, st }: st is stampRids' answer, or null when nothing was stamped. */
export async function tieOutKept(env, mirror, now = new Date()) {
  const tie = await tieOut(env, mirror, now), stamp = tie.stamp;
  delete tie.stamp;
  await env.SALT_QUEUE.put(TIEOUT_KEY, JSON.stringify(tie));
  const st = tie.ok && tie.clean && !(tie.waiting || []).length && stamp && stamp.length ? await stampRids(env, stamp) : null;
  return { tie, st };
}
/** Each stamp the tie-out found, sent as a mark: { stamped, failed[] }. The Counter takes a rid once, or moved from the rid a mark names. */
export async function stampRids(env, list) {
  let stamped = 0; const failed = [];
  for (const s of list || []) {
    if (!s || !STAMP_RID_RE.test(String(s.rid || "")) || (s.ridWas !== undefined && !STAMP_RID_RE.test(String(s.ridWas)))) continue;
    const b = await answerOf(await markOrder(env, s.u, s.id, Object.assign({ rid: s.rid }, s.ridWas ? { ridWas: s.ridWas } : {})));
    if (b.order && b.order.rid === s.rid) stamped++; else failed.push({ id: s.id, why: "the site would not take its row's rid" + b.why });
  }
  return { stamped, failed };
}
/* one item an order, its sentences in the order they were found: three lines about one order read as three faults (iewwkq), and the bar counted three */
export function oneAnOrder(items) {
  const out = [], at = new Map();
  for (const f of items || []) {
    if (!f || !f.order || !Array.isArray(f.what)) { out.push(f); continue; }
    const had = at.get(f.order);
    if (!had) { const c = { ...f, what: f.what.slice() }; at.set(f.order, c); out.push(c); continue; }
    for (const w of f.what) if (!had.what.includes(w)) had.what.push(w);
    for (const key of ["rid", "who"]) if (had[key] == null && f[key] != null) had[key] = f[key];
  }
  return out;
}

/* ---- A LINE THE DESK WROTE BY MISTAKE, TAKEN BACK (fix 4, his answers on CE5-SA's three orders) ------
 * Cash received was tapped by mistake on three of one account's orders, and the site kept each as money paid in cash.
 * The book has been put right by Corrections; the site is put right here: EACH CORRECTION IS A LINE OF THIS LIST, added by
 * a Code session and shipped in a version, and the return leg's pass after that version's fold (tellSite) sends each line
 * once, on the list of orders it has already read, as one event in the order book under the line's id (stmt/orders.js
 * decideFix), so a repeat is answered and never applied twice. What was sent is kept in KV under FIXED_MARK, by id: sent,
 * or refused with the site's own reason (its 400 or 409, beginning "fix refused: "), never sent again; any other answer,
 * a Counter deployed a minute behind the desk's mirror among them, leaves the pass unclean, so
 * the next minute sends it again. A line
 * whose order is not on the site's list waits, recorded nowhere, and the pass says so (waiting). Nothing here reaches the
 * ledger: the fix lowers what the ledger was told with what the site shows, so the reconcile has nothing to queue.
 *   line     the moment of the desk's payment line on that order
 *   method   and account: the way the money came, restated on the line and its history (unpay absent)
 *   unpay    the line taken back, and with it the history written with it; an order it completed is open again
 *   unmove   the handover taken back too, and cancel his reason: cancelled by us, nothing paid, handed over or owed */
export const SITE_FIXES = [
  { id: "fx4-tg8bpq-carried", order: "20260926131647-tg8bpq", line: "2026-09-27T15:52:02.970Z", unpay: true, unmove: true, cancel: "Carried on your order of 27 Sep" },
  { id: "fx4-ndxqjg-unpaid", order: "20260927221155-ndxqjg", line: "2026-09-27T22:29:15.338Z", unpay: true },
  { id: "fx4-gwepmw-transfer", order: "20260927095911-gwepmw", line: "2026-09-27T13:09:07.720Z", method: "transfer", account: "tng" }
];
const FIXED_MARK = "orders:fixed";
/* THE UNDOS ON SITE ORDERS' ROWS, as lines of the list sendFixes sends: each undo step on a row an order names (its one
   row by the key, never a twin's), what it took back (`took`, the fold's reading) as the order's undo fix, its id the row and the step, so a
   pass sends it once and the done mark keeps it from ever going twice. A change of terms took nothing back here: restateOrder told the order. */
const undoId = (row, i) => ("un-" + String(row.rid).toLowerCase() + "-" + i).slice(0, 40);
const isUndoStep = (a) => !!a && a.undoes != null && !!a.took;
/** every undo id a row's past steps would make, for the import route to write into KV `orders:fixed` before an older sale's order lands, so none is ever sent to it. */
export const importFixedIds = (row) => (row && row.rid ? (row.amend || []).flatMap((a, i) => (isUndoStep(a) && /^[a-z0-9-]{1,40}$/.test(undoId(row, i)) ? [undoId(row, i)] : [])) : []);
export function undoFixes(orders, byKey, rows, byRid) {
  const out = [];
  for (const o of orders || []) {
    if (!o || !o.ledgerKey || ["cancelled", "declined"].includes(o.status)) continue;
    const { row, k } = rowFor(o, { byKey, byRid });   /* item 3A: by its rid first */
    if (!row || row.cancelled || !row.rid || (rows.get(k) || 0) > 1) continue;
    const cut = isImported(o) ? klDate(new Date(o.importedAt || o.at)) : null;   /* belt and braces: an older sale's order is never told an undo dated on or before the moment it was imported (its day when none is kept) */
    (row.amend || []).forEach((a, i) => {
      if (!isUndoStep(a) || (cut && a.date && String(a.date) <= cut)) return;
      const id = undoId(row, i);
      if (!/^[a-z0-9-]{1,40}$/.test(id)) return;   /* the order book's FIX_ID_RE */
      out.push(Object.assign({ id, order: o.id, undo: true }, +a.took.cash > 0.004 ? { unpay: +a.took.cash } : {}, +a.took.units > 0.0004 ? { unmove: +a.took.units } : {}));
    });
  }
  return out.filter((f) => f.unpay || f.unmove);
}
/** Each line of the list not yet sent, to its order on `orders`: { sent, refused?, waiting?, failed? }. */
export async function sendFixes(env, orders, fixes) {
  const list = fixes || SITE_FIXES;
  if (!env.SALT_QUEUE || !list.length) return { sent: 0 };
  const done = (await env.SALT_QUEUE.get(FIXED_MARK, "json")) || {};
  let sent = 0; const failed = [], refused = [], waiting = [];
  for (const f of list.filter((x) => !done[x.id])) {
    const o = (orders || []).find((x) => x.id === f.order), why = f.cancel ? siteWords(f.cancel) : "";
    if (!o) { waiting.push(f.id); continue; }
    if (why) { done[f.id] = { at: new Date().toISOString(), refused: "its reason " + why }; refused.push(f.id); continue; }
    const fix = Object.assign({}, f); delete fix.order;
    const m = await site(env, "/desk/orders/" + encodeURIComponent(o.u) + "/" + encodeURIComponent(o.id),
      { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ fix }) });
    const b = m ? await m.json().catch(() => ({})) : {};
    if (m && m.ok && b.ok) { done[f.id] = { at: new Date().toISOString(), sent: true }; sent++; }
    else if (m && (m.status === 400 || m.status === 409) && /^fix refused: /.test(String(b.error || ""))) { done[f.id] = { at: new Date().toISOString(), refused: String(b.error || "http " + m.status).slice(0, 200) }; refused.push(f.id); }
    else failed.push({ id: f.id, why: "the site would not take it" + (m ? " (http " + m.status + ")" : "") });
  }
  if (sent || refused.length) await env.SALT_QUEUE.put(FIXED_MARK, JSON.stringify(done));
  return Object.assign({ sent }, refused.length ? { refused } : {}, waiting.length ? { waiting } : {}, failed.length ? { failed } : {});
}

/* ---- THE ORDER IMPORT'S DESK ROUTE ----------------------------------------------------
 * POST /orders/import {rids, dry}: builds each asked row's order from the Book through the pass's own reader (never the laptop's book.json), by the
 * engine's importPlan, and answers a verdict a rid. Refused whole unless the tie-out is clean with nothing waiting. A real run writes every past undo
 * id of each row into KV `orders:fixed` FIRST, then sends the batch to the Counter stamped `importedAt` (the moment, which the undo belt reads), and answers
 * the Counter's per-order result. A trip is imported whole, so a line asked without its siblings is refused. */
export const IMPORT_MAX = 20;
export async function deskImport(env, b, mirror, now = new Date()) {
  const no = (status, error) => ({ ok: false, status, error });
  const rids = b && Array.isArray(b.rids) ? b.rids.map((x) => String(x || "")) : [];
  if (!rids.length || rids.length > IMPORT_MAX || rids.some((x) => !x)) return no(400, "send 1 to " + IMPORT_MAX + " rids");
  if (!env.SALT_LEDGER || !env.SALT_QUEUE) return no(503, "the book is not configured");
  const dry = !(b && b.dry === false);
  mirror = mirror || bookOnce(env.SALT_LEDGER);
  const tie = await tieOut(env, mirror, now);
  if (!tie.ok) return no(409, "the tie-out could not be read (" + (tie.error || "no reason given") + "), so nothing is imported");
  if (!tie.clean || tie.waiting.length) return no(409, "the book and the orders do not agree yet (" + tie.faults.length + " fault" + (tie.faults.length === 1 ? "" : "s") + ", " + tie.waiting.length + " waiting), so nothing is imported");
  const book = await mirror().catch(() => null);
  if (!book || !book.sales) return no(503, "the book could not be read");
  const r = await listOrders(env, true);
  if (!r.ok) return no(503, "the site's orders could not be read: " + (r.error || ""));
  const names = await usersMap(env), users = {};
  for (const [u, code] of Object.entries(names)) if (typeof code === "string" && !users[code]) users[code] = u;
  for (const s of book.sales) if (s && POSITION_ENGINE.isBucket(s.customer) && !users[s.customer]) { const own = users[POSITION_ENGINE.ownerCode(s.customer)]; if (own) users[s.customer] = own; }
  /* what is on its way to a row: every draft not yet in the book that names its rid or its key, whatever it is */
  const onWay = new Set();
  const rs = await env.SALT_LEDGER.prepare("SELECT entry FROM draft WHERE " + onItsWay(boundOf(book))).all();
  for (const x of rs.results || []) {
    let e = null; try { e = JSON.parse(x.entry); } catch (_) { e = null; }
    const p = e && e.payload;
    if (p) { if (p.rid) onWay.add(String(p.rid)); if (p.orderKey) onWay.add(String(p.orderKey)); }
  }
  const room = await rowRoom(env.SALT_LEDGER, "SELL", undefined, mirror), live = (book.sales || []).filter((s) => s && !s.cancelled);
  for (const s of live) { const k = POSITION_ENGINE.ovKey(s), q = s.rid && room(k, { payload: { rid: s.rid } }); if (q && q.on > 0.004) { onWay.add(String(s.rid)); onWay.add(k); } }
  const plan = importPlan(book, { users, orders: r.orders, onWay, test: new Set(TEST_USERS) });
  const made = new Map(plan.orders.map((o) => [o.rid, o])), turned = new Map(plan.refused.filter((x) => x.rid).map((x) => [x.rid, x.why]));
  const asked = new Set(rids), tripOf2 = new Map(live.filter((s) => s.trip && s.rid).map((s) => [s.rid, s.trip]));
  const sibs = (rid) => live.filter((s) => s.trip && s.trip === tripOf2.get(rid) && s.rid).map((s) => s.rid);
  const out = rids.map((rid) => {
    if (made.has(rid)) { const lone = sibs(rid).filter((x) => !asked.has(x)); return lone.length ? { rid, verdict: "refused", why: "its trip's other lines were not asked, and a trip imports whole" } : { rid, verdict: "import", order: made.get(rid) }; }
    return { rid, verdict: "refused", why: turned.get(rid) || "no such sale on the book" };
  });
  const bad = new Set(out.filter((x) => x.verdict === "refused").map((x) => x.rid));
  for (const x of out) if (x.verdict === "import" && sibs(x.rid).some((s) => bad.has(s))) { x.verdict = "refused"; x.why = "a line of its trip is refused, and a trip imports whole"; delete x.order; }
  if (dry) return { ok: true, dry: true, results: out };
  const go = out.filter((x) => x.verdict === "import");
  if (!go.length) return { ok: true, dry: false, results: out };
  /* the undos first: every id of a past undo, written before the order exists, so no pass can send one to it */
  const byRid = new Map(book.sales.filter((s) => s && s.rid).map((s) => [s.rid, s]));
  const ids = go.flatMap((x) => importFixedIds(byRid.get(x.rid)));
  if (ids.length) {
    /* a failed read is no empty list: writing back what was read as nothing would wipe every mark, so it answers 503 and sends nothing */
    let done;
    try { done = (await env.SALT_QUEUE.get(FIXED_MARK, "json")) || {}; } catch (e) { return no(503, "the fixed marks could not be read, so nothing is sent"); }
    const at = now.toISOString();
    for (const id of ids) if (!done[id]) done[id] = { at, refused: "an older sale's order, born after it" };
    await env.SALT_QUEUE.put(FIXED_MARK, JSON.stringify(done));
  }
  const importedAt = now.toISOString();
  const send = go.map((x) => Object.assign({}, x.order, { importedAt }));
  const m = await site(env, "/desk/import", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orders: send }) });
  if (!m) return no(503, "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)");
  const j = await m.json().catch(() => ({}));
  if (!m.ok || !j.ok || !Array.isArray(j.results)) return no(502, "the site would not take the batch: " + (j.error || "http " + m.status));
  const by = new Map(j.results.map((x) => [x.id, x]));
  for (const x of go) { const res = by.get(x.order.id) || { ok: false, why: "the site did not answer for it" }; x.id = x.order.id; x.ok = !!res.ok; if (res.why) x.why = res.why; if (res.again) x.again = true; delete x.order; }
  return { ok: true, dry: false, results: out };
}
/** THE WAY BACK. POST /orders/unimport {ids}: up to IMPORT_MAX imported order ids, each taken back by the Counter only while nothing but
 *  its import (and the pass's reward word) has happened to it, answered {id, ok, why?}. The fixed marks written at import are left: a re-import needs them. */
export async function deskUnimport(env, b) {
  const no = (status, error) => ({ ok: false, status, error });
  const ids = b && Array.isArray(b.ids) ? b.ids.map((x) => String(x || "")) : [];
  if (!ids.length || ids.length > IMPORT_MAX || ids.some((x) => !x)) return no(400, "send 1 to " + IMPORT_MAX + " ids");
  const m = await site(env, "/desk/unimport", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids }) });
  if (!m) return no(503, "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)");
  const j = await m.json().catch(() => ({}));
  if (!m.ok || !j.ok || !Array.isArray(j.results)) return no(502, "the site would not take them back: " + (j.error || "http " + m.status));
  return { ok: true, results: j.results };
}

/** How many customer orders are waiting on him: placed, and acknowledged but not yet ready; and of
 *  those, how many are still to be acknowledged, which is all his banner may ask him to acknowledge.
 *  `lines` are the customer's own lines newer than `since` (an ISO moment; none given, the last ten minutes),
 *  at most three, the newest three shown oldest first, each cut to 200 characters, its links said short. Read off the orders this
 *  already reads (`msgs[]` rides on every order the site lists) and stored nowhere. */
export const LINE_MAX = 200, LINES_MAX = 3, LINE_FRESH_MS = 10 * 60 * 1000;
export async function ordersWaiting(env, since) {
  const r = await listOrders(env, false);
  if (!r.ok) return { ok: false, waiting: 0, placed: 0, lines: [] };
  const from = typeof since === "string" && Number.isFinite(Date.parse(since)) ? Date.parse(since) : Date.now() - LINE_FRESH_MS;
  const lines = [];
  /* Step 7: and their lines on the account threads, read beside the orders; a thread that cannot be read adds none */
  const th = await listThreads(env);
  for (const o of r.orders.concat(th.ok ? th.threads : [])) for (const m of (o && o.msgs) || []) {
    if (m && m.by === "customer" && typeof m.text === "string" && m.text.trim() && Date.parse(m.at) > from) lines.push({ at: String(m.at), t: LINKS.clip(LINKS.plain(m.text.trim()), LINE_MAX) });
  }
  lines.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return { ok: true, waiting: r.orders.filter((o) => o.status === "placed" || o.status === "acknowledged").length,
    placed: r.orders.filter((o) => o.status === "placed").length, lines: lines.slice(-LINES_MAX) };
}

/* SALT ACCOUNT'S LINE IS THE DESK'S OWN COUNT. The desk's page counts Waiting on you (the
   master's ordActs, over the orders and the drafts together: a new order not yet accepted, a question of theirs not
   marked No reply needed, cash to record, a payment they say they made) for its Today row and its Enter badge, and once
   it has read both it sends that figure here (POST /orders/waiting), which this relays to the site's desk-waiting mark.
   One reading, the desk's: this Worker's own recount every minute (placed, or their line last) missed cash and payments
   and ignored his No reply needed, so the two apps disagreed. The trade, stated: the figure is as fresh as the desk's
   last read of its orders, and the mark carries its moment, which Salt Admin shows. S9 fix: the page sends how old its
   reading is (`age`, whole seconds), passed through, and the site stamps the moment from it. */
/* Salt Admin is woken for what waits on his decision, Salt Desk only for what informs. One event, one
   surface. This asks the Counter to wake Salt Admin ({k, o?, t?}, k one of order, pay, cancel, said, rate, take, pass, approve)
   and answers {ok, devices, sent, failed}; anything but a clean answer is {ok:false, devices:0}, so the caller keeps ringing the
   Desk. KV `admin:on` follows the last answer (two days on the key): set while Salt Admin holds a subscribed device, which is the
   moment the Desk drops its order banners (the summary's adminOn), gone when it holds none or the wake failed. */
export async function wakeAdmin(env, news) {
  let out = { ok: false, devices: 0, sent: 0, failed: 0 };
  try {
    const r = await site(env, "/desk/owner-wake", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(news || {}) });
    if (r && r.ok) {
      const b = await r.json().catch(() => null);
      if (b && b.ok === true && Number.isInteger(b.devices) && b.devices >= 0) out = { ok: true, devices: b.devices, sent: b.sent || 0, failed: b.failed || 0 };
    }
  } catch { /* a relay with a bad minute leaves the Desk ringing */ }
  try {
    if (env.SALT_QUEUE) {
      /* a wake that failed clears the flag as well: the Desk is about to ring itself, and its banner must not strip what it is ringing for */
      if (out.ok && out.sent > 0) await env.SALT_QUEUE.put(ADMIN_ON, "1", { expirationTtl: 2 * 86400 });
      else await env.SALT_QUEUE.delete(ADMIN_ON);
    }
  } catch { /* the flag is a convenience; the next wake sets it again */ }
  return out;
}
/* and tells an open Salt Admin that a row was drafted, the kind alone (stmt/orders.js ownerTell), so its
   To approve is read at once and not at its poll. Best effort: the poll stands. */
export async function tellAdmin(env) {
  try { const r = await site(env, "/desk/owner-tell", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ k: "approve" }) }); return !!(r && r.ok); }
  catch (e) { return false; }
}
export async function tellWaiting(env, n, age) {
  if (!Number.isInteger(n) || n < 0 || n > 9999) return { ok: false, status: 400, error: "send the count as a whole number" };
  const a = Number.isInteger(age) && age >= 0 && age <= 30 * 86400 ? age : 0;
  const t = await site(env, "/desk/waiting", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ n, age: a }) });
  if (!t) return { ok: false, status: 503, error: "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)" };
  if (!t.ok) return { ok: false, status: 502, error: "the site would not take the count (http " + t.status + ")" };
  return { ok: true, n };
}

/* ---- ONE QUESTION TO THE SITE A MINUTE ---------------------------------
 * The marks for the nudge come with the owed orders for the reconcile (/desk/orders/last?work=1), so a
 * quiet minute is one trip to the site and not two, each of which costs far more than the order book's own
 * time. A Counter still on the old code answers that path with the marks alone, and the reconcile asks for
 * the orders itself: the desk deploys first, so that is the minute between the two deploys. A read that
 * failed leaves each step to ask for its own. */
async function siteMarks(env, work) {
  const r = await site(env, "/desk/orders/last" + (work ? "?work=1" : ""));
  if (!r) return { ok: false, error: "the order relay is not configured (STMT_SITE binding and STMT_DESK_KEY secret)" };
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !b.ok) return { ok: false, error: b.error || ("the statements site answered http " + r.status) };
  return { ok: true, marks: b, owing: work && Array.isArray(b.orders) ? b.orders : null };
}
export const tickRead = (env) => siteMarks(env, true);

/* THE NUDGE, every minute (it was the drafter's quarter-hour, and nothing had
   subscribed, so an order arrived in silence). The site cannot reach this Worker, so a
   new order is noticed here, by asking the site for the moment of its newest placement: one read,
   not a listing. Anything newer than the mark wakes the phones that asked for orders, once. */
export async function nudgeOrders(env, read) {
  /* fold 5.6: the marks of the minute's one read (tickRead); without them, or when it failed, the marks alone are asked for */
  const got = read && read.ok ? read : await siteMarks(env, false);
  if (!got.ok) return { ok: false, error: got.error };
  const b = got.marks;
  const newest = b.last || null, said = b.said || null, theirs = b.theirs || null;
  /* a pass now runs where the Counter's nudge lands as well as where the cron runs, so the marks are read
     with KV's shortest cache (30 s): a location's copy from before another location's pass rang is not kept a full minute to ring again */
  const fresh = { cacheTtl: 30 };
  /* the three marks are read together, and the writes below are made together (1.5 s measured one by one) */
  const [m0, s0, t0] = await Promise.all([MARK, SAID_MARK, THEIRS_MARK].map((k) => env.SALT_QUEUE.get(k, fresh)));
  const mark = m0 || "", saidMark = s0 || "", theirsMark = t0 || "";
  const placedNew = !!(newest && newest > mark), spokeNew = !!(said && said > saidMark);
  /* A PAYMENT AND A WITHDRAWAL WAKE TOO. The site writes the moment of every change and the desk asks for
     it every minute, not only the placement, so somebody settling at midnight is not invisible until he next
     opens the desk. The mark carries the moment and the word, so the banner can say which rather than guess. */
  /* THE MOMENT ORDERS IT; THE WORD RIDES ALONG. `<iso>|<what>` compares as one string, and on
     a tie in the millisecond the WORD decided: a withdrawal landing in the same millisecond as a
     payment read as older, because "cancel" sorts under "pay", and woke nobody. Found by the full
     suite, where the two land in one millisecond often enough to matter, on a section that passed
     alone every time. The prefix is the order; anything else on the mark means something happened. */
  const momentOf = (m) => String(m || "").split("|")[0];
  const didNew = !!(theirs && (momentOf(theirs) > momentOf(theirsMark)
    || (momentOf(theirs) === momentOf(theirsMark) && theirs !== theirsMark)));
  /* THE COUNTER RINGS SALT ADMIN AT THE MOVE (stmt/orderbook.js,
     the ring) and says here what it rang (`rung`) and whether a ring is on its way (`pending`). A kind it rang is not rung again: its mark moves
     and nothing is sent. A kind not rung while a ring is on its way is HELD: neither rung nor its mark moved, so the move's own nudge, or the
     minute, reads it again once the ring has said what it reached. Anything else rings as it always did. */
  const rung = b.rung && typeof b.rung === "object" && !Array.isArray(b.rung) ? b.rung : {}, pending = b.pending === true;
  const covered = { order: !!(placedNew && rung.last && rung.last >= newest), said: !!(spokeNew && rung.said && rung.said >= said),
    theirs: !!(didNew && rung.theirs && rung.theirs === theirs) };
  const placed = placedNew && !(pending && !covered.order), spoke = spokeNew && !(pending && !covered.said), did = didNew && !(pending && !covered.theirs);
  const held = (placedNew && !placed) || (spokeNew && !spoke) || (didNew && !did);
  if (!placed && !spoke && !did) return held ? { ok: true, sent: 0, held: true } : { ok: true, sent: 0 };
  /* the marks move whether or not the push reaches anybody: a wake that failed is not a reason to
     wake for the same line every minute until it does */
  const writes = [];
  if (placed) writes.push(env.SALT_QUEUE.put(MARK, newest));
  if (spoke) writes.push(env.SALT_QUEUE.put(SAID_MARK, said));
  let news = null;
  if (did) {
    writes.push(env.SALT_QUEUE.put(THEIRS_MARK, theirs));
    news = NEWS_WORD[String(theirs).split("|")[1]] || null;
    /* an hour on the key and ten minutes on the reading: two limits because KV's own expiry is not
       prompt enough to be the freshness rule, and a banner is written from what is true now. */
    if (news) writes.push(env.SALT_QUEUE.put(NEWS_KEY, JSON.stringify({ what: news, at: String(theirs).split("|")[0] }), { expirationTtl: 3600 }));
  } else if (spoke && !placed) {
    /* A LINE IS NEWS OF ITS OWN. A wake sent because a customer wrote must not read "New customer
       order" or "is square". Not on a placement, whose first line is the note typed with it: there the new order is the news. */
    news = NEWS_WORD.said;
    writes.push(env.SALT_QUEUE.put(NEWS_KEY, JSON.stringify({ what: news, at: said }), { expirationTtl: 3600 }));
  } else if (placed) {
    /* S11 11.16: A PLACEMENT CLEARS THE NEWS, so its wake reads as a new order (the banner's own title for one).
       Left standing, the news of a payment minutes before titled the wake for a new order, and said a
       customer had paid. */
    writes.push(env.SALT_QUEUE.delete(NEWS_KEY));
  }
  await Promise.all(writes);
  /* what waits on his decision wakes Salt Admin, one wake a kind of event; the Desk is rung only when Admin
     could not be (no answer, or no subscribed device), as it always was. An act the table does not know stays the Desk's. */
  const word = did ? String(theirs).split("|")[1] : null;
  const kinds = [];
  if (placed && !covered.order) kinds.push("order");
  if (did && !covered.theirs) kinds.push(NEWS_WORD[word] ? word : null);
  if (spoke && !covered.said && !kinds.includes("said")) kinds.push("said");
  const byCounter = (placed && covered.order) || (did && covered.theirs) || (spoke && covered.said);
  /* the Counter's ring reached a device, so Salt Admin holds one: the Desk keeps its order banners down, as wakeAdmin's answer would have it */
  if (byCounter) { try { await env.SALT_QUEUE.put(ADMIN_ON, "1", { expirationTtl: 2 * 86400 }); } catch (e) { /* the next wake sets it again */ } }
  let adminSent = 0, viaAdmin = !kinds.includes(null);
  for (const k of viaAdmin ? kinds : []) {
    const w = await wakeAdmin(env, { k });
    if (!w.ok || !(w.sent > 0)) { viaAdmin = false; break; }
    adminSent += w.sent;
  }
  const p = viaAdmin ? { sent: adminSent } : await sendPush(env, { tag: "orders", urgency: "high" });
  return Object.assign({ ok: true, sent: p.sent || 0, newest: placed ? newest : null, said: spoke ? said : null, did: did ? news : null },
    byCounter ? { rung: true } : {}, held ? { held: true } : {});
}
