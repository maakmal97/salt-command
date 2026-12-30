/* stmt/push.js: WEB PUSH TO A CUSTOMER'S PHONE, VAPID-signed, carrying the KIND of news, its case, and
 * his own line or reason where the kind has one (Step 1b, sealedNews below).
 *
 * A COPY OF THE DESK'S SENDER (src/push.js), NOT AN IMPORT OF IT. The statements site may import
 * only a sibling file: nothing under stmt/ reaches into src/ or tools/, and the suite proves it.
 * The signing is fifty lines of standard crypto that has not changed since it was written, so
 * a second copy costs less than the first crack in that wall would. Keep the two the same.
 *
 * THE BANNER NAMES THE KIND OF NEWS. A wake carries a
 * kind code and the order's id, `{k, o}`, encrypted for that one phone (RFC 8291 aes128gcm, RFC
 * 8188 content coding) under the keys its subscription handed over, so the push service carries
 * bytes it cannot read. The words are the service worker's own (`NEWS` in stmt/sw.js), and none
 * names an amount, a product, an order or a person: a kind tells whoever holds the phone that
 * there is news, never what or how much. A subscription with no keys on file gets the wake with
 * no payload, and the service worker's old fixed words, so nothing already subscribed goes dark.
 *
 * THE KEYS ARE THE SITE'S OWN. STMT_VAPID_PRIVATE_JWK (a secret) and STMT_VAPID_PUBLIC_KEY (a var)
 * on THIS Worker, minted by tools/stmt-setup.mjs; the desk's pair is never reused here, because a
 * subscription is bound to the key it was created with and the two sites must not be able to
 * wake each other's phones.
 *
 * A subscription is push:<username>:<hash of the endpoint>, so one customer's phones are listed
 * with one prefix and the endpoint, a capability URL, is not in the key name. Gone endpoints
 * (404, 410) are deleted on the spot.
 */

import { NEWS, CASES, TEXT_KINDS, LINE_KINDS, TEXT_MAX } from "./sw.js";
import { clip } from "./words.js";

const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
  .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function signingKey(env) {
  const raw = env.STMT_VAPID_PRIVATE_JWK;
  if (!raw) return null;
  let jwk;
  try { jwk = JSON.parse(raw); } catch { return null; }
  return crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
}

async function vapidToken(env, key, origin) {
  const header = b64url(new TextEncoder().encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64url(new TextEncoder().encode(JSON.stringify({
    aud: origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: env.STMT_VAPID_SUBJECT || "mailto:salt@salt-command.invalid",
  })));
  const data = new TextEncoder().encode(`${header}.${body}`);
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, data);
  return `${header}.${body}.${b64url(sig)}`;
}

const unb64url = (s) => {
  const t = s.replace(/=+$/, "").replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(t + "===".slice((t.length + 3) % 4)), (c) => c.charCodeAt(0));
};

/* A SUBSCRIPTION KEEPS ITS ENCRYPTION KEYS. The phone hands them over with the
   endpoint (RFC 8291): `p256dh`, its P-256 public key, and `auth`, sixteen secret bytes. Only with both can a
   wake carry words the phone alone can read. Anything else is dropped, never refused: a record with no keys
   still wakes the phone, as every record did before. */
export function pushKeys(k) {
  if (!k || typeof k.p256dh !== "string" || typeof k.auth !== "string") return null;
  if (!/^[A-Za-z0-9_-]{16,120}=*$/.test(k.p256dh) || !/^[A-Za-z0-9_-]{16,40}=*$/.test(k.auth)) return null;
  try {
    const p = unb64url(k.p256dh), a = unb64url(k.auth);
    return p.length === 65 && p[0] === 4 && a.length === 16 ? { p256dh: k.p256dh, auth: k.auth } : null;
  } catch { return null; }
}

const cat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) { out.set(p, i); i += p.length; }
  return out;
};
async function hkdf(salt, ikm, info, bytes) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, bytes * 8));
}
/* S12 12.2: RFC 8291's message for one phone, one record (RFC 8188 aes128gcm). A fresh key pair and salt for
   every wake; the shared secret is the phone's public key against that pair, mixed with the phone's auth
   secret, so only the phone that subscribed can read it. The header carries the salt, the record size and
   the fresh public key, which is all the phone needs to derive the same key. */
export async function sealFor(keys, text) {
  const te = new TextEncoder(), ua = unb64url(keys.p256dh), auth = unb64url(keys.auth);
  const as = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", as.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(auth, secret, cat(te.encode("WebPush: info"), Uint8Array.of(0), ua, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, cat(te.encode("Content-Encoding: aes128gcm"), Uint8Array.of(0)), 16);
  const nonce = await hkdf(salt, ikm, cat(te.encode("Content-Encoding: nonce"), Uint8Array.of(0)), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat(te.encode(text), Uint8Array.of(2))));
  const head = new Uint8Array(21);
  head.set(salt);
  new DataView(head.buffer).setUint32(16, 4096);
  head[20] = asPub.length;
  return cat(head, asPub, ct);
}

/** The hash that names a subscription: the first twelve bytes of SHA-256 over the endpoint, as hex. */
export async function endpointId(endpoint) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(endpoint)));
  return [...new Uint8Array(h)].slice(0, 12).map((x) => x.toString(16).padStart(2, "0")).join("");
}

/* `u` is optional. With one, this customer's phones; without, EVERY phone on the site, which
   is what a notice to everybody needs. The prefix is the whole of the difference. */
export async function listSubs(env, u) { return listUnder(env, u ? "push:" + u + ":" : "push:"); }
async function listUnder(env, prefix) {
  const out = [];
  let cursor;
  do {
    const page = await env.STMT.list({ prefix, cursor });
    /* a page's records are read together, not one after another; the order kept */
    const vals = await Promise.all(page.keys.map((k) => env.STMT.get(k.name)));
    for (const [i, k] of page.keys.entries()) {
      const v = vals[i];
      if (!v) continue;
      try { out.push({ key: k.name, ...JSON.parse(v) }); } catch { /* a corrupt record is skipped */ }
    }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  return out;
}

/* Step 1b: WHAT A SEALED WAKE CARRIES, { k, o } and, where the kind has them, the case
   its body is chosen by (`v`), his own text (`t`: his line on the order, or his reason at Decline or Cancel, cut to
   200 characters, which siteWords checked on the desk before it reached here) and his line's moment (`m`), which
   names its own banner. An order placed on a sheet carries the sheet's id (`s`), so a tap on one of its banners clears the sheet's others
   (CLEAR_JS, stmt/sw.js). Nothing else rides: the service worker's words are its own. */
export const SHEET_RE = /^[A-Za-z0-9_-]{16,64}$/;
const sheetId = (s) => (typeof s === "string" && SHEET_RE.test(s) ? s : "");
/* the news of an order, with the sheet it was placed on where it has one */
export const onSheet = (news, order) => (news && news.o && order && sheetId(order.sheet) ? Object.assign({}, news, { s: order.sheet }) : news);
export function sealedNews(news, o) {
  const out = { k: news.k, o };
  if (CASES.includes(news.v)) out.v = news.v;
  if (TEXT_KINDS.includes(news.k) && typeof news.t === "string" && news.t.trim()) out.t = clip(news.t.trim(), TEXT_MAX);
  if (LINE_KINDS.includes(news.k) && typeof news.m === "string" && /^[0-9TZ:.-]{10,30}$/.test(news.m)) out.m = news.m;
  if (o && sheetId(news.s)) out.s = news.s;
  return out;
}
/** Wake every phone one customer has subscribed. Never throws: a banner is not worth an error path.
    `news` is { k, o, v?, t?, m?, s? } (sealedNews): a kind the service worker has words for (NEWS in stmt/sw.js), and the
    order a tap opens. */
export async function wakeCustomer(env, u, news, opts) { return wake(env, u, "salt-order", news, opts); }
/* AND EVERY PHONE ON THE SITE, for a notice that is for everybody. Same send, same clearing
   of a subscription the service has given up on, a different collapsing topic so a notice does not
   replace an order's banner on the lock screen and neither replaces the other. */
export async function wakeEveryone(env) { return wake(env, null, "salt-notice"); }
/* EVERY DEVICE AT ONCE (one at a time, waking six devices measured 3.7 s, 9 to 13 ms of it CPU). One VAPID token is
   minted per push service first, then every device is sealed and sent to together (the runtime queues past six connections), each with its own
   headers; a 404 or 410 is pruned. */
async function tokensFor(env, key, subs) {
  const origins = [...new Set(subs.map((s) => { try { return new URL(s.endpoint).origin; } catch { return null; } }).filter(Boolean))];
  const tokens = new Map();
  await Promise.all(origins.map(async (o) => { tokens.set(o, await vapidToken(env, key, o)); }));
  return tokens;
}
async function wake(env, u, topic, news, opts) {
  try {
    const key = await signingKey(env);
    const pub = env.STMT_VAPID_PUBLIC_KEY;
    if (!key || !pub) return { ok: false, error: "push is not configured", sent: 0 };
    const subs = await listSubs(env, u);
    if (!subs.length) return { ok: true, sent: 0 };
    const tokens = await tokensFor(env, key, subs);
    const o = news && typeof news.o === "string" ? news.o : "";
    const text = news && Object.prototype.hasOwnProperty.call(NEWS, news.k) ? JSON.stringify(sealedNews(news, o)) : null;
    /* a sealed wake collapses per ORDER, under the digest that names a subscription so the push service never
       reads the id: news of another order no longer replaces it while the phone is off. A bare wake's words
       are all the same, so it keeps the one topic. Step 1b: A LINE OF HIS COLLAPSES WITH NOTHING, its own topic
       over the order and the line's moment, so no line of his is replaced unseen at the push service either.
       Step 7: and a line of his on the account's thread, which names no order, takes the same topic over the thread */
    const line = text && LINE_KINDS.includes(news.k) && news.m ? news.m : "";
    /* a group order closing is its own banner beside the order's own (acknowledged, next): a topic and a tag of its own, so neither replaces the other */
    const orderTopic = line ? "m-" + (await endpointId((o || "thread") + "|" + line)) : text && o && news.k === "pool-closed" ? "p-" + (await endpointId(o))
      : text && o ? "o-" + (await endpointId(o)) : topic;
    let sent = 0, gone = 0, failed = 0, sealed = 0;
    await Promise.all(subs.map(async (s) => {
      let origin;
      try { origin = new URL(s.endpoint).origin; } catch { failed++; return; }
      const keys = text && pushKeys(s.keys);
      const headers = { TTL: "3600", Urgency: "high", Topic: topic, Authorization: `vapid t=${tokens.get(origin)}, k=${pub}` };
      /* a phone whose keys are on file reads the kind; one without, or whose keys will not seal, is woken
         with nothing, as before: a key the page's check passed but WebCrypto refuses must not cost the wake */
      let body = null;
      if (keys) { try { body = await sealFor(keys, text); } catch { body = null; } }
      /* a wake that must carry its own words (the reminder) goes to sealed phones only */
      if (!body && opts && opts.sealedOnly) return;
      let r;
      try {
        if (body) { Object.assign(headers, { Topic: orderTopic, "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream" }); sealed++; }
        else headers["Content-Length"] = "0";
        r = await fetch(s.endpoint, body ? { method: "POST", headers, body } : { method: "POST", headers });
      } catch { failed++; return; }
      if (r.status === 404 || r.status === 410) { await env.STMT.delete(s.key); gone++; }
      else if (r.ok || r.status === 201) sent++;
      else failed++;
    }));
    return { ok: true, sent, gone, failed, sealed };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e), sent: 0 };
  }
}

/* ONE TEST BANNER TO THE ONE PHONE THAT ASKED. `name` is that phone's own record (push:<username>:<hash> or opush:<hash>), so a test
   never rings another phone and never another account's. What is sealed is { k: "test" } and nothing else; the words are each service
   worker's own. Answers { ok, sent, gone, failed }: `gone` is a record that is not on file, holds no keys or that the push service has
   given up on, and the page then subscribes the phone again and asks once more. A record tested in the last TEST_GAP_MS says { wait }. */
export const TEST_GAP_MS = 5000;
export async function wakeTest(env, name) {
  const none = { ok: true, sent: 0, gone: 0, failed: 0 };
  try {
    const key = await signingKey(env), pub = env.STMT_VAPID_PUBLIC_KEY;
    if (!key || !pub) return { ok: false, error: "push is not configured", sent: 0 };
    let rec = null;
    try { rec = JSON.parse((await env.STMT.get(name)) || "null"); } catch { rec = null; }
    const keys = rec && pushKeys(rec.keys);
    if (!keys) return Object.assign(none, { gone: 1 });
    if (rec.tested && Date.now() - Date.parse(rec.tested) < TEST_GAP_MS) return Object.assign(none, { wait: true });
    await env.STMT.put(name, JSON.stringify(Object.assign({}, rec, { tested: new Date().toISOString() })));
    const body = await sealFor(keys, JSON.stringify({ k: "test" })), origin = new URL(rec.endpoint).origin;
    const r = await fetch(rec.endpoint, { method: "POST", body, headers: { TTL: "300", Urgency: "high", Topic: "salt-test",
      Authorization: `vapid t=${await vapidToken(env, key, origin)}, k=${pub}`, "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream" } });
    if (r.status === 404 || r.status === 410) { await env.STMT.delete(name); return Object.assign(none, { gone: 1 }); }
    return Object.assign(none, r.ok ? { sent: 1 } : { failed: 1 });
  } catch { return Object.assign(none, { failed: 1 }); }   /* never the endpoint, which is a capability address */
}

/* ---- SALT ADMIN'S OWN BANNERS --------------------------------
   The owner's app has its own subscriptions, filed at opush:<hash of the endpoint>, a prefix that is NOT push:, so no customer
   listing, no per-account count and no Sign out everywhere ever reads them. The sender is the one above (the site's own VAPID pair,
   sealFor, pruning on 404 and 410); what differs is the payload, which is { k, o, s } and nothing else: a kind and, when it is
   known, an order id and the id of the sheet it was placed on. The words are admin-sw.js's; no name, code, amount or product rides. */
export const OWNER_KINDS = ["order", "pay", "cancel", "said", "rate", "take", "pass", "approve"];
/* WHAT COMES FIRST, SET BY THE KIND ALONE (his "prioritised automatically", 28 Dec 2026), and the one copy of it: 1 is money or a decision
   he is waited on for, 2 is news that wants reading, 3 is silent. The worker (admin-sw.js) draws and sounds a banner by it, and here a 3
   goes at the push service's normal urgency, so it never wakes a sleeping phone. */
export const OWNER_LEVEL = { order: 1, pay: 1, approve: 1, said: 2, take: 2, pass: 2, cancel: 2, rate: 3 };
export const OWNER_ORDER_RE = /^[A-Za-z0-9_-]{1,40}$/;
/* `deadlineMs`, when given, aborts every send still open at that moment, so a wake the Counter rings at the move
   has ended, sent or failed, by then and nothing it sent can land after it has said what it reached (Fable's review: a race against a timer
   does not stop the sends). A send aborted counts as failed.
   A PHONE THAT TURNED THIS KIND OFF (the record's own 'off' list) is sent nothing and counts as sent, for its owner has been answered as he
   asked: read as unreached, the Desk would ring for the very thing he silenced. Not where another phone's send failed, which is the
   Desk's to ring as before. */
export async function wakeOwner(env, news, opts) {
  const none = { ok: true, devices: 0, sent: 0, failed: 0 };
  try {
    const k = news && news.k, o = news && typeof news.o === "string" && OWNER_ORDER_RE.test(news.o) ? news.o : "", s = o ? sheetId(news.s) : "";
    if (!OWNER_KINDS.includes(k)) return { ok: false, error: "an unknown kind", devices: 0, sent: 0, failed: 0 };
    const key = await signingKey(env), pub = env.STMT_VAPID_PUBLIC_KEY;
    const subs = await listUnder(env, "opush:");
    if (!subs.length) return none;
    if (!key || !pub) return { ok: false, error: "push is not configured", devices: subs.length, sent: 0, failed: 0 };
    const text = JSON.stringify(s ? { k, o, s } : o ? { k, o } : { k });
    const topic = "a-" + k + (o ? "-" + (await endpointId(o)).slice(0, 16) : "");
    const tokens = await tokensFor(env, key, subs);
    const ms = opts && Number.isFinite(opts.deadlineMs) && opts.deadlineMs > 0 ? opts.deadlineMs : 0;
    const stop = ms && typeof AbortController === "function" ? new AbortController() : null;
    const timer = stop ? setTimeout(() => stop.abort(), ms) : null;
    let sent = 0, failed = 0, muted = 0, devices = subs.length;
    await Promise.all(subs.map(async (s) => {
      if (Array.isArray(s.off) && s.off.includes(k)) { muted++; return; }
      let origin;
      try { origin = new URL(s.endpoint).origin; } catch { failed++; return; }
      const keys = pushKeys(s.keys);
      let body = null;
      if (keys) { try { body = await sealFor(keys, text); } catch { body = null; } }
      const headers = { TTL: "3600", Urgency: OWNER_LEVEL[k] === 3 ? "normal" : "high", Topic: topic, Authorization: `vapid t=${tokens.get(origin)}, k=${pub}` };
      if (body) Object.assign(headers, { "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream" });
      else headers["Content-Length"] = "0";
      let r;
      const init = body ? { method: "POST", headers, body } : { method: "POST", headers };
      if (stop) init.signal = stop.signal;
      try { r = await fetch(s.endpoint, init); } catch { failed++; return; }
      if (r.status === 404 || r.status === 410) { await env.STMT.delete(s.key); devices--; }
      else if (r.ok || r.status === 201) sent++;
      else failed++;
    }));
    if (timer) clearTimeout(timer);
    if (!failed) sent += muted;
    return { ok: true, devices, sent, failed };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e), devices: 0, sent: 0, failed: 0 };
  }
}
