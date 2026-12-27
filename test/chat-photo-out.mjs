/* test/chat-photo-out.mjs: CHAT STEP 4 (/mnt/project-files/chat-step4/plan.md in the project):
 * his photo to a customer. Salt Admin seals it once on his phone under a fresh key and wraps that key for each phone of theirs that filed one and for
 * his slip key ('salt-photo-out v1'), so the site keeps only ciphertext; their phone makes its own key and opens its own wrap. Each check is red
 * under its own mutation (test/chat-photo-out.mutations.json). Every code, name and word is invented.
 *  A. the book and the site
 *   1  his photo's id alone is his line whose words are Photo, on their chat (beside its request id) and on an order; words, a quote, a status or an
 *      id of another shape beside it are refused
 *   2  takeOutPhoto swaps his sealed photo for its id and hands it back to file; it refuses a body naming an id, words beside it, their own seal, a
 *      seal with no wrap of his, two wraps for one phone, a sixth wrap, a wrap of another size and one over the bound
 *   3  fileKey takes their phone's public half only as a P-256 point on the curve with nothing beside it, files it under its kid 400 days, newest
 *      last and four at most, and writes nothing for one filed in the last day; the kid is the 65-byte point's SHA-256, 16 bytes in hex
 *   4  the whole road: their phone files its key, Salt Admin reads it, his photo on their chat and on an order is filed with its line (once under
 *      one request id), their page reads it and opens its wrap, his delete takes it with it; words beside it, a bare id, a practice account and
 *      their own photo by that road are refused
 *  B. Salt Counter
 *   5  signed in, the phone makes its key once (the private half kept and not extractable), files the public half, files again on the next open
 *      after a refusal, files nothing within a week and files again after it
 *   6  his photo sealed to this phone opens: drawn from a data: copy saying ours and when, with Reply and View, on an order and on their messages;
 *      View opens it large in a sheet that Close shuts
 *   7  sealed to other phones it says so beside the lock; one gone, or one that could not be opened, offers Open again, which reads it again;
 *      a moment-old line not yet in the store is asked again and drawn
 *   8  with no IndexedDB nothing is filed or read and his photo says another phone
 *  C. Salt Admin
 *   9  with their phone's key filed, Add a photo stands once, straight before the box; with none, or on a practice account, there is none
 *  10  a picture chosen stands ready first in the reply line; Remove the photo lets it go, and Reply does too
 *  11  Send sends it sealed once, its key wrapped for their phone and for him, alone under its own id, then the words; a refusal keeps the photo
 *      ready under the same id and the words in the box; on an order it goes by the order's move
 *  12  his photo line opens after the unlock by his own wrap, saying Your photo */
import { webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import { decideDesk, decideThread, PIC_WORDS } from "../stmt/orders.js";
import { takeOutPhoto, readPhotoOut, keepPhotoOut, fileKey, readKeys, keyBad, kidOf, pkeyKey, picKey, opicKey, photoOutShape, PKEY_MAX, PKEY_TTL, PHOTO_MAX, PHOTO_OUT_INFO } from "../stmt/photo.js";
import { slipId } from "../stmt/slip.js";
import { orderBook } from "./orderbook-harness.mjs";
import { richOwnerPage, enter, slipFixture } from "./maker-act.mjs";
import * as C from "../tools/stmt-crypto.mjs";
import desk from "../src/worker.js";
import counter from "../stmt/worker.js";
import { TEST_USER, TEST_PASS, fixKey } from "../stmt/testfix.js";
import { build, sealFixture } from "../tools/testfix.mjs";
import { signIns } from "./signins-harness.mjs";
const J = JSON.stringify;
const copy = (x) => JSON.parse(J(x));
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const U1 = "abcd-efgh";
const rid = (s) => (s + "x".repeat(32)).slice(0, 32);
const ago = (s) => new Date(Date.now() - s * 1e3).toISOString();
const b64 = (v) => Buffer.from(v).toString("base64");
const q = (el, sel) => (el ? el.querySelector(sel) : null);
const useOf = (el) => { const u = el && el.querySelector("use"); return u ? u.getAttribute("href") : null; };
const actsOf = (li, attr) => (li ? [...li.querySelectorAll(".amb-msg__acts [" + attr + "]")].map((b) => b.getAttribute(attr)).filter((a) => !/^rx\d$|^chat\.line-react$/.test(a)) : null);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const JPEG = new Uint8Array([255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 0, 1, 5, 5, 5, 255, 217]);
const E = { name: "ECDH", namedCurve: "P-256" };
const pubOf = async (k) => { const j = await webcrypto.subtle.exportKey("jwk", k.publicKey); return { kty: "EC", crv: "P-256", x: j.x, y: j.y }; };
/* his photo sealed as Salt Admin seals it (stmt/owner.js chatPhotoSeal): once under a fresh key, the key wrapped for each reader under 'salt-photo-out v1' */
async function sealOut(readers, bytes) {
  const S = webcrypto.subtle, ck = webcrypto.getRandomValues(new Uint8Array(32)), iv = webcrypto.getRandomValues(new Uint8Array(12));
  const ct = await S.encrypt({ name: "AES-GCM", iv }, await S.importKey("raw", ck, { name: "AES-GCM" }, false, ["encrypt"]), bytes), to = [];
  for (const r of readers) {
    const eph = await S.generateKey(E, true, ["deriveBits"]), pk = await S.importKey("jwk", { kty: "EC", crv: "P-256", x: r.x, y: r.y }, E, false, []);
    const hk = await S.importKey("raw", await S.deriveBits({ name: "ECDH", public: pk }, eph.privateKey, 256), "HKDF", false, ["deriveKey"]);
    const wk = await S.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: new TextEncoder().encode(PHOTO_OUT_INFO) }, hk, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
    const wiv = webcrypto.getRandomValues(new Uint8Array(12));
    to.push({ kid: r.kid, epk: b64(await S.exportKey("raw", eph.publicKey)), iv: b64(wiv), wk: b64(new Uint8Array(await S.encrypt({ name: "AES-GCM", iv: wiv }, wk, ck))) });
  }
  return { v: 2, iv: b64(iv), ct: b64(new Uint8Array(ct)), to };
}
/* what a reader's private key opens of his photo by its own wrap (kid), under the info given, or null */
async function openOut(priv, kid, s, info = PHOTO_OUT_INFO) {
  try {
    const S = webcrypto.subtle, w = s.to.find((e) => e.kid === kid);
    const hk = await S.importKey("raw", await S.deriveBits({ name: "ECDH", public: await S.importKey("raw", Buffer.from(w.epk, "base64"), E, false, []) }, priv, 256), "HKDF", false, ["deriveKey"]);
    const wk = await S.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: new TextEncoder().encode(info) }, hk, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const ck = await S.importKey("raw", await S.decrypt({ name: "AES-GCM", iv: Buffer.from(w.iv, "base64") }, wk, Buffer.from(w.wk, "base64")), { name: "AES-GCM" }, false, ["decrypt"]);
    return new Uint8Array(await S.decrypt({ name: "AES-GCM", iv: Buffer.from(s.iv, "base64") }, ck, Buffer.from(s.ct, "base64")));
  } catch (e) { return null; }
}
class Store {
  values = new Map(); opts = new Map(); puts = 0;
  async get(key, type) { const v = this.values.get(key) ?? null; return v === null || type !== "json" ? v : JSON.parse(v); }
  async put(key, value, o) { if (this.refuse && this.refuse(key)) { this.refuse = null; throw new Error("fixture: the store refused one put"); } this.puts++; this.values.set(key, value); this.opts.set(key, o || null); }
  async delete(key) { this.values.delete(key); this.opts.delete(key); }
  async list({ prefix = "" } = {}) { return { keys: [...this.values.keys()].filter((n) => n.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; }
}
/* IndexedDB as a page uses it here: open with an upgrade, one store, get and put in a transaction that completes after its requests */
function fakeIdb() {
  const dbs = new Map(), later = (f) => setTimeout(f, 0);
  return {
    dbs,
    rec: (name, store, key) => { const db = dbs.get(name); return db && db.stores.get(store) ? db.stores.get(store).get(key) : undefined; },
    open(name, version) {
      const req = {};
      later(() => {
        let db = dbs.get(name); const up = !db || db.version < version;
        if (!db) { db = { version, stores: new Map() }; dbs.set(name, db); }
        req.result = {
          createObjectStore(s) { db.stores.set(s, new Map()); return {}; },
          transaction(s, mode) {
            const st = db.stores.get(s), tx = {}, work = [];
            tx.objectStore = () => ({
              get(k) { const r = {}; work.push(() => { r.result = st.get(k); }); return r; },
              put(v, k) { const r = {}; work.push(() => { if (mode !== "readwrite") throw new Error("read only"); st.set(k, v); r.result = k; }); return r; },
            });
            later(() => { try { work.forEach((f) => f()); if (tx.oncomplete) tx.oncomplete(); } catch (e) { tx.error = e; if (tx.onerror) tx.onerror(); } });
            return tx;
          },
          close() {},
        };
        if (up) { db.version = version; if (req.onupgradeneeded) req.onupgradeneeded(); }
        if (req.onsuccess) req.onsuccess();
      });
      return req;
    },
  };
}

export async function run({ ok, pageWork }) {
  const code = (x) => [x.status || 0, x.code || (x.ev ? "ev" : x.none ? "none" : x.error ? "error" : "?")];
  const phone = await webcrypto.subtle.generateKey(E, true, ["deriveBits"]), phonePub = await pubOf(phone), phoneKid = await kidOf(phonePub.x, phonePub.y);
  const other = await webcrypto.subtle.generateKey(E, true, ["deriveBits"]), otherPub = await pubOf(other), otherKid = await kidOf(otherPub.x, otherPub.y);
  const hisKeys = await webcrypto.subtle.generateKey(E, true, ["deriveBits"]), hisPub = await pubOf(hisKeys);
  const ID = "0123456789abcdef0123456789abcdef";

  /* ---------------- A. the book and the site ---------------- */
  {
    const NOW = "2026-12-20T05:00:00.000Z", T = (min) => new Date(Date.parse(NOW) - min * 60e3).toISOString(), P0 = T(60), R = rid("co-a");
    const order = { id: "20261220100000-co01", u: U1, at: P0, status: "acknowledged", product: "salt", qty: 1, total: 100, delivery: 0, paid: 0, moved: 0, payments: [],
      history: [{ at: P0, status: "placed", by: "customer" }], msgs: [{ at: P0, by: "customer", text: "Placed with this note." }] };
    const th = { u: U1, at: T(30), msgs: [{ at: T(30), by: "customer", text: "Is it the blue sack?" }] };
    /* 1 */
    const t1 = decideThread(th, { pic: ID, rid: R }, "desk", NOW, U1), d1 = decideDesk(order, { pic: ID }, NOW);
    const bad1 = [decideThread(th, { pic: ID, message: "Here.", rid: R }, "desk", NOW, U1), decideThread(th, { pic: ID, re: "c:" + T(30), rid: R }, "desk", NOW, U1),
      decideThread(th, { pic: ID.toUpperCase(), rid: R }, "desk", NOW, U1), decideThread(th, { pic: ID, pin: true, rid: R }, "desk", NOW, U1),
      decideDesk(order, { pic: ID, message: "Here." }, NOW), decideDesk(order, { pic: ID, status: "declined" }, NOW), decideDesk(order, { pic: "0123" }, NOW),
      decideDesk(order, { pic: ID, re: "c:" + P0 }, NOW)].map(code);
    ok(!!t1.ev && J(t1.ev) === J({ kind: "tsay", at: NOW, by: "desk", text: "Photo", u: U1, pic: ID }) && PIC_WORDS === "Photo"
      && !!d1.ev && J(d1.ev) === J({ kind: "say", at: NOW, by: "desk", text: "Photo", pic: ID })
      && J(bad1) === J([[400, "error"], [400, "error"], [400, "photoBad"], [400, "error"], [400, "error"], [400, "error"], [400, "photoBad"], [400, "error"]]),
      "A1 his photo's id alone is his line whose words are Photo, on their chat beside its request id and on an order; words, a quote, a pin, a status or an id of another shape beside it are refused: "
      + J([t1, d1, bad1]));
    /* 2 */
    const s2 = await sealOut([{ kid: phoneKid, ...phonePub }, { kid: "his", ...hisPub }], JPEG), id2 = await slipId(s2.ct);
    const took = await takeOutPhoto({ photo: s2, rid: R }), plain = await takeOutPhoto({ message: "Just words.", rid: R });
    const v1 = { v: 1, epk: s2.to[0].epk, iv: s2.iv, ct: s2.ct };
    const six = [0, 1, 2, 3, 4].map((i) => Object.assign({}, s2.to[0], { kid: String(i).repeat(32) })).concat([s2.to[1]]);
    const bad2 = [await takeOutPhoto({ pic: id2, rid: R }), await takeOutPhoto({ photo: s2, message: "And this.", rid: R }), await takeOutPhoto({ photo: v1, rid: R }),
      await takeOutPhoto({ photo: Object.assign({}, s2, { to: [s2.to[0], Object.assign({}, s2.to[0], { kid: otherKid })] }), rid: R }),
      await takeOutPhoto({ photo: Object.assign({}, s2, { to: [s2.to[0], s2.to[0], s2.to[1]] }), rid: R }),
      await takeOutPhoto({ photo: Object.assign({}, s2, { to: six }), rid: R }),
      await takeOutPhoto({ photo: Object.assign({}, s2, { to: [Object.assign({}, s2.to[0], { wk: s2.to[0].wk.slice(4) }), s2.to[1]] }), rid: R }),
      await takeOutPhoto({ photo: Object.assign({}, s2, { ct: "A".repeat(PHOTO_MAX + 4) }), rid: R }),
      await takeOutPhoto({ photo: Object.assign({}, s2, { to: [s2.to[1]] }), rid: R }),
      await takeOutPhoto({ photo: Object.assign({}, s2, { extra: 1 }), rid: R })].map(code);
    const kv = new Store(), env = { STMT: kv, SIGNINS: signIns(kv) };
    const kept = await keepPhotoOut(env, U1, took.photo, id2), back = await readPhotoOut(env, U1, id2), where = [...kv.values.keys()];
    const unnamed = await keepPhotoOut(env, U1, took.photo, null), refusing = new Store(); refusing.refuse = () => true;
    const unkept = await keepPhotoOut({ STMT: refusing, SIGNINS: signIns(refusing) }, U1, took.photo, id2);
    await kv.put(picKey(U1, ID), J(v1));
    const theirs = await readPhotoOut(env, U1, ID);
    await kv.put(opicKey(U1, ID), J(v1));
    const v1there = await readPhotoOut(env, U1, ID);
    ok(!!took.photo && took.photo.id === id2 && J(took.body) === J({ pic: id2, rid: R }) && J(JSON.parse(took.photo.value)) === J(s2) && J(plain) === J({ body: { message: "Just words.", rid: R } })
      && photoOutShape(s2) === true && J(bad2) === J([[400, "error"], [400, "error"], [400, "error"], [400, "error"], [400, "error"], [400, "error"], [400, "error"], [413, "error"], [400, "error"], [400, "error"]])
      && kept === true && J(back) === J(s2) && J(where) === J([opicKey(U1, id2)]) && unnamed === false && unkept === null && theirs === null && v1there === null,
      "A2 takeOutPhoto swaps his sealed photo for its id and hands it back to file; a body naming an id, words beside it, their own seal, no wrap of his, two wraps of one phone, a sixth wrap, "
      + "a wrap of another size, one over the bound, one wrap alone and a field of another name are refused; filed apart from theirs (opic:), and told apart when the store refuses it; read back it is his alone: " + J([took.body, bad2, kept, !!back, where, unnamed, unkept, theirs, v1there]));
    /* 3 */
    const raw = new Uint8Array(65); raw[0] = 4; raw.set(Buffer.from(phonePub.x, "base64url"), 1); raw.set(Buffer.from(phonePub.y, "base64url"), 33);
    const want = Buffer.from(new Uint8Array(await webcrypto.subtle.digest("SHA-256", raw))).toString("hex").slice(0, 32);
    const off = { kty: "EC", crv: "P-256", x: phonePub.x, y: Buffer.alloc(32, 1).toString("base64url") };
    const bad3 = [await keyBad(Object.assign({}, phonePub, { d: phonePub.x })), await keyBad(off), await keyBad(Object.assign({}, phonePub, { crv: "P-384" })),
      await keyBad(Object.assign({}, phonePub, { x: phonePub.x.slice(1) })), await keyBad(null)].map((x) => (x ? code(x) : null));
    const ks = new Store(), kenv = { STMT: ks, SIGNINS: signIns(ks) }, DAY = 86400000, T0 = Date.parse(NOW);
    const f1 = await fileKey(kenv, U1, phonePub, T0), puts1 = ks.puts, opt = ks.opts.get(pkeyKey(U1));
    const f1b = await fileKey(kenv, U1, phonePub, T0 + DAY / 2), puts2 = ks.puts;
    const more = [];
    for (let i = 0; i < 4; i++) { const k = await pubOf(await webcrypto.subtle.generateKey(E, true, ["deriveBits"])); more.push(Object.assign({}, k, { kid: await kidOf(k.x, k.y) })); await fileKey(kenv, U1, k, T0 + DAY * (i + 1)); }
    const read3 = await readKeys(kenv, U1);
    const f3 = await fileKey(kenv, U1, phonePub, T0 + DAY * 6), read3b = await readKeys(kenv, U1);
    const refused3 = await fileKey(kenv, U1, off, T0 + DAY * 7);
    ok(want === phoneKid && f1.kid === phoneKid && puts1 === 1 && !!opt && opt.expirationTtl === 400 * 86400 && PKEY_TTL === 400 * 86400 && f1b.kid === phoneKid && puts2 === 1
      && J(bad3) === J([[400, "photoKeyBad"], [400, "photoKeyBad"], [400, "photoKeyBad"], [400, "photoKeyBad"], [400, "photoKeyBad"]])
      && PKEY_MAX === 4 && J(read3.map((k) => k.kid)) === J(more.map((k) => k.kid)) && J(Object.keys(read3[0])) === J(["kid", "x", "y", "at"])
      && f3.kid === phoneKid && J(read3b.map((k) => k.kid)) === J(more.slice(1).map((k) => k.kid).concat([phoneKid])) && J(code(refused3)) === J([400, "photoKeyBad"]),
      "A3 a phone's key is filed under its kid (the 65-byte point's SHA-256, 16 bytes in hex) 400 days, once a day at most, newest last and four at most; a point off the curve, "
      + "a private part, another curve, a short coordinate or none are refused: " + J([want, f1, puts1, opt, puts2, bad3, read3.map((k) => k.kid), read3b.map((k) => k.kid), refused3]));
  }

  /* 4: the whole road, as their phone and Salt Admin take it */
  {
    const store = new Store(), queue = new Store();
    const team = "chat-photo-out-fixture", audience = "chat-photo-out-audience", kid = "chat-photo-out-key";
    const signing = await webcrypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
    const publicKey = await webcrypto.subtle.exportKey("jwk", signing.publicKey);
    const pushSigning = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const env = { STMT: store, SIGNINS: signIns(store), ACCESS_TEAM: team, ACCESS_AUD: audience, STMT_MASTER: "chat-photo-out-local-master",
      STMT_DESK_KEY: "chat-photo-out-desk-test-capability-01", COUNTER_MAKER_KEY: "chat-photo-out-maker-test-capability-1",
      STMT_VAPID_PRIVATE_JWK: J(await webcrypto.subtle.exportKey("jwk", pushSigning.privateKey)), STMT_VAPID_PUBLIC_KEY: "chat-photo-out-public-push-key" };
    const harness = orderBook(env); env.ORDERBOOK = harness.ns;
    const deskEnv = { SALT_QUEUE: queue, COUNTER_MAKER_KEY: env.COUNTER_MAKER_KEY, STMT_DESK_KEY: env.STMT_DESK_KEY,
      STMT_SITE: { fetch: (url, init) => counter.fetch(new Request(url, init), env) } };
    env.DESK_MAKER = { fetch: (request) => desk.fetch(request, deskEnv, { waitUntil() {} }) };
    const owner_ = readFileSync(new URL("../stmt/maker.js", import.meta.url), "utf8").match(/OWNER_EMAIL = "([^"]+)"/)[1];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      if (String(url) === "https://" + team + ".cloudflareaccess.com/cdn-cgi/access/certs") return Response.json({ keys: [{ ...publicKey, kid }] });
      if (String(url) === "https://push.fixture.test/send") return new Response(null, { status: 201 });
      throw new Error("Unexpected chat photo fixture request: " + url);
    };
    try {
      const header = Buffer.from(J({ alg: "RS256", kid })).toString("base64url");
      const claims = Buffer.from(J({ iss: "https://" + team + ".cloudflareaccess.com", aud: [audience], email: owner_, exp: Math.floor(Date.now() / 1000) + 600 })).toString("base64url");
      const jwt = header + "." + claims + "." + Buffer.from(await webcrypto.subtle.sign("RSASSA-PKCS1-v1_5", signing.privateKey, new TextEncoder().encode(header + "." + claims))).toString("base64url");
      const owner = async (path, body) => { const r = await counter.fetch(new Request("https://counter.fixture.test" + path, { method: body === undefined ? "GET" : "POST",
        headers: { "cf-access-jwt-assertion": jwt, "content-type": "application/json" }, ...(body === undefined ? {} : { body: J(body) }) }), env); return Object.assign({ http: r.status }, await r.json().catch(() => ({}))); };
      const sessionOf = async (u, password) => (await (await counter.fetch(new Request("https://counter.fixture.test/open", { method: "POST", headers: { "content-type": "application/json" },
        body: J({ u, password }) }), env)).json()).session;
      const as = (session) => async (path, body) => { const r = await counter.fetch(new Request("https://counter.fixture.test" + path, { method: body === undefined ? "GET" : "POST",
        headers: { "X-Stmt-Session": session, "content-type": "application/json" }, ...(body === undefined ? {} : { body: J(body) }) }), env); return Object.assign({ http: r.status }, await r.json().catch(() => ({}))); };
      const password = C.newPassword(), ck = await C.contentKey("chat-photo-out-fixture", U1);
      await store.put("u:" + U1, J({ u: U1, verifier: await C.makeVerifier(password), wrap: await C.wrapKey(password, ck), env: await C.encryptWith(ck, J({ statements: [] })) }));
      const me = as(await sessionOf(U1, password));
      const n = { i: 0 }, R = () => rid("co-e2e-" + (++n.i));
      const pics = (u) => [...store.values.keys()].filter((k) => k.startsWith("pic:" + u + ":") || k.startsWith("opic:" + u + ":")).sort();
      /* their phone files its key; a key off the curve is refused; Salt Admin reads what is filed */
      const filed = await me("/photo/key", { key: phonePub });
      const offKey = await me("/photo/key", { key: { kty: "EC", crv: "P-256", x: phonePub.x, y: Buffer.alloc(32, 1).toString("base64url") } });
      const read = await owner("/all/maker/pkeys/" + U1);
      const s1 = await sealOut([{ kid: phoneKid, ...phonePub }, { kid: "his", ...hisPub }], JPEG), id1 = await slipId(s1.ct), R1 = R();
      /* his photo on their chat, sent again under its id, and refused beside words or as a bare id */
      const a = await owner("/all/maker/threads/" + U1, { rid: R1, photo: s1 });
      const again = await owner("/all/maker/threads/" + U1, { rid: R1, photo: s1 });
      const words = await owner("/all/maker/threads/" + U1, { rid: R(), photo: s1, message: "Here." });
      const bare = await owner("/all/maker/threads/" + U1, { rid: R(), pic: id1 });
      const lines = ((again.thread && again.thread.msgs) || []).filter((m) => m.by === "desk");
      const stored = pics(U1), filedVal = JSON.parse(store.values.get(opicKey(U1, id1)) || "null"), ttl = store.opts.get(opicKey(U1, id1));
      const hisRead = await owner("/all/maker/opics/" + U1 + "/" + id1), asTheirs = await owner("/all/maker/pics/" + U1 + "/" + id1);
      /* their page reads it and opens its own wrap; it never reads one of theirs by that road */
      const got = await me("/pics/" + id1), opened = got.photo ? await openOut(phone.privateKey, phoneKid, got.photo) : null;
      ok(filed.http === 200 && filed.kid === phoneKid && offKey.http === 400 && offKey.code === "photoKeyBad" && read.http === 200 && J((read.keys || []).map((k) => [k.kid, k.x, k.y])) === J([[phoneKid, phonePub.x, phonePub.y]])
        && a.http === 200 && again.http === 200 && J(lines.map((m) => [m.text, m.pic])) === J([["Photo", id1]]) && words.http === 400 && bare.http === 400
        && J(stored) === J([opicKey(U1, id1)]) && J(filedVal) === J(s1) && !!ttl && ttl.expirationTtl === 30 * 86400 && hisRead.http === 200 && J(hisRead.photo) === J(s1) && asTheirs.http === 404
        && got.http === 200 && J(got.photo) === J(s1) && !!opened && J([...opened]) === J([...JPEG]),
        "A4 their phone files its key and Salt Admin reads it; his photo on their chat lands once under its id, filed 30 days with its line, words beside it and a bare id refused; "
        + "their page reads it and opens its own wrap, Salt Admin from where his alone are filed: " + J([filed, offKey.code, read.keys, a.http, again.http, lines, words, bare, stored, ttl, hisRead.http, asTheirs.http, got.http, !!opened]));
      /* their own photo is not read by that road; his delete of his line takes the photo with it */
      const theirs = await seal3(hisPub);
      const tp = await me("/thread", { photo: theirs, rid: R() }), theirId = await slipId(theirs.ct), theirRead = await me("/pics/" + theirId);
      const lid = "d:" + (lines[0] && lines[0].at);
      const cut = await owner("/all/maker/threads/" + U1, { rid: R(), del: lid }), afterCut = pics(U1), gone = await me("/pics/" + id1);
      ok(tp.http === 200 && theirRead.http === 404 && theirRead.code === "photoGone" && cut.http === 200 && J(afterCut) === J([picKey(U1, theirId)]) && gone.http === 404,
        "A4b their own photo is never read by their page's road to his, and his delete of his photo line takes the photo with it: " + J([tp.http, theirRead, cut.http, afterCut, gone.http]));
      /* an order: his photo by the order's move, sent again under its id, then deleted */
      const OAT = ago(3600), oid = "20261220090000-coe2";
      harness.book.append(null, U1, oid, { kind: "copy", at: OAT, order: { id: oid, u: U1, at: OAT, status: "acknowledged", product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, mode: "collect",
        paid: 0, moved: 0, payments: [], history: [{ at: OAT, status: "placed", by: "customer" }, { at: OAT, status: "acknowledged", by: "desk" }],
        msgs: [{ at: OAT, by: "customer", text: "Placed with this note." }] } }, null);
      const s2 = await sealOut([{ kid: phoneKid, ...phonePub }, { kid: "his", ...hisPub }], JPEG), id2 = await slipId(s2.ct), R2 = R();
      const om = await owner("/all/maker/orders/" + oid + "/move", { rid: R2, photo: s2 }), oStored0 = pics(U1).filter((k) => k.endsWith(id2));
      const om2 = await owner("/all/maker/orders/" + oid + "/move", { rid: R2, photo: s2 });
      const oWords = await owner("/all/maker/orders/" + oid + "/move", { rid: R(), photo: s2, message: "Here." });
      const oOther = await owner("/all/maker/orders/" + oid + "/move", { rid: R2, photo: s1 });
      const oLines = ((om2.order && om2.order.msgs) || []).filter((m) => m.by === "desk"), oStored = pics(U1).filter((k) => k.endsWith(id2));
      const oGot = await me("/pics/" + id2);
      const oCut = await owner("/all/maker/orders/" + oid + "/move", { rid: R(), del: "d:" + (oLines[0] && oLines[0].at) }), oAfter = pics(U1).filter((k) => k.endsWith(id2));
      ok(om.http === 200 && om2.http === 200 && J(oLines.map((m) => [m.text, m.pic])) === J([["Photo", id2]]) && oWords.http === 400 && oOther.http >= 400
        && J(oStored0) === J([opicKey(U1, id2)]) && J(oStored) === J([opicKey(U1, id2)]) && oGot.http === 200 && J(oGot.photo) === J(s2) && oCut.http === 200 && J(oAfter) === J([]),
        "A4c on an order his photo goes by the order's move, lands once under its id (another photo under that id refused), words beside it refused, their page reads it, and his delete takes it: "
        + J([om.http, om2.http, oLines, oWords.http, oOther.http, oStored0, oStored, oGot.http, oCut.http, oAfter]));
      /* their own line carrying his ciphertext under their seal has his photo's id: it is filed apart, and their delete of it leaves his alone
         (Fable's review, M1); and a photo whose store refused it answers 503, kept, and its retry under the same id files it (L1) */
      const s3 = await sealOut([{ kid: phoneKid, ...phonePub }, { kid: "his", ...hisPub }], JPEG), id3 = await slipId(s3.ct);
      const h3 = await owner("/all/maker/threads/" + U1, { rid: R(), photo: s3 });
      const forged = { v: 1, epk: s3.to[0].epk, iv: s3.iv, ct: s3.ct };
      const fsay = await me("/orders/" + oid + "/say", { photo: forged, rid: R() });
      const fLine = ((fsay.order && fsay.order.msgs) || []).filter((m) => m.by === "customer" && m.pic === id3)[0];
      const both = pics(U1).filter((k) => k.endsWith(id3)), still = await me("/pics/" + id3);
      const fcut = await me("/orders/" + oid + "/unsay", { line: "c:" + (fLine && fLine.at), rid: R() });
      const left = pics(U1).filter((k) => k.endsWith(id3)), after3 = await me("/pics/" + id3), his3 = await owner("/all/maker/opics/" + U1 + "/" + id3);
      const s4 = await sealOut([{ kid: phoneKid, ...phonePub }, { kid: "his", ...hisPub }], JPEG), id4 = await slipId(s4.ct), R4 = R();
      store.refuse = (k) => k === opicKey(U1, id4);
      const h4 = await owner("/all/maker/threads/" + U1, { rid: R4, photo: s4 }), none4 = pics(U1).filter((k) => k.endsWith(id4));
      const h4b = await owner("/all/maker/threads/" + U1, { rid: R4, photo: s4 }), kept4 = pics(U1).filter((k) => k.endsWith(id4));
      const lines4 = ((h4b.thread && h4b.thread.msgs) || []).filter((m) => m.pic === id4);
      ok(h3.http === 200 && fsay.http === 200 && !!fLine && J(both) === J([opicKey(U1, id3), picKey(U1, id3)]) && still.http === 200 && J(still.photo) === J(s3)
        && fcut.http === 200 && J(left) === J([opicKey(U1, id3)]) && after3.http === 200 && J(after3.photo) === J(s3) && his3.http === 200 && J(his3.photo) === J(s3)
        && h4.http === 503 && h4.error === "The photo could not be filed just now." && J(none4) === J([]) && h4b.http === 200 && J(kept4) === J([opicKey(U1, id4)]) && lines4.length === 1,
        "A4e their own line sealing his photo's ciphertext is filed apart from his, and their delete of it leaves his for them and for Salt Admin; his photo the store refused "
        + "answers 503 and is filed by its retry under the same request id, one line: " + J([h3.http, fsay.http, !!fLine, both, still.http, fcut.http, left, (fcut.error || fcut.code), after3.http, his3.http, h4.http, h4.error, none4, h4b.http, kept4, lines4.length]));
      /* a practice account: no photo of his is sent, its key is checked and filed nowhere, and nothing is read */
      const fk = await C.contentKey("chat-photo-out-test-account", TEST_USER), fw = await C.wrapKey(TEST_PASS, fk);
      await store.put("u:" + TEST_USER, J({ u: TEST_USER, test: true, wrap: fw, verifier: await C.makeVerifier(TEST_PASS), env: await C.encryptWith(fk, J({ statements: [] })) }));
      await store.put(fixKey(TEST_USER), J(await sealFixture(build(new Date("2026-10-01T01:00:00.000Z")), { wrap: fw }, TEST_PASS)));
      const ex = as(await sessionOf(TEST_USER, TEST_PASS));
      const xKey = await ex("/photo/key", { key: phonePub }), xBad = await ex("/photo/key", { key: { kty: "EC", crv: "P-256", x: phonePub.x, y: Buffer.alloc(32, 1).toString("base64url") } });
      const xSend = await owner("/all/maker/threads/" + TEST_USER, { rid: R(), photo: s1 }), xKeys = await owner("/all/maker/pkeys/" + TEST_USER), xRead = await ex("/pics/" + id1);
      ok(xKey.http === 200 && xKey.kid === phoneKid && xBad.http === 400 && !store.values.has(pkeyKey(TEST_USER)) && xSend.http === 400 && xSend.error === "A practice account is sent no photo." && J(xKeys.keys) === J([]) && xRead.http === 404
        && J(pics(TEST_USER)) === J([]),
        "A4d a practice account: his photo is refused, its phone's key is checked and filed nowhere, Salt Admin reads none, and nothing is read: " + J([xKey, xBad.http, xSend, xKeys.keys, xRead.http]));
    } finally { globalThis.fetch = originalFetch; harness.db.close(); }
  }

  /* ---------------- B. Salt Counter ---------------- */
  {
    const P = await import("../stmt/page.js");
    const { JSDOM } = await import("jsdom");
    const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await sleep(15); return !!f(); };
    const settle = () => sleep(150);
    const answer = (status, j) => ({ ok: status < 300, status, json: async () => j });
    const u = U1, pass = "fixture-pass-co", ck = await C.contentKey("test-secret", u);
    const prices = { at: new Date().toISOString(), week: { monday: "2026-12-14", label: "14 to 20 Dec 2026" }, soon: [], products: [{ product: "salt", unit: "unit", basis: "yours", rate: 10, orders: 1, sizes: [{ q: 1, price: 10 }] }] };
    const opened = { ok: true, assoc: false, wrap: await C.wrapKey(pass, ck), session: "sess-co-abcdefghij", env: await C.encryptWith(ck, J({ statements: [] })), prices: await C.encryptWith(ck, J(prices)) };
    const A = ago(3600), TA = ago(2000), H1 = ago(1500), H2 = ago(1400), H3 = ago(1300), H4 = ago(1200), H5 = ago(60), H6 = ago(1000);
    const [I1, I2, I3, I4, I5, I6] = ["1", "2", "3", "4", "5", "6"].map((c) => c.repeat(32));
    /* page({ idb, msgs, th, pics, keyAnswer }): their page signed in, an order of theirs carrying msgs, their messages th, his photos answered by pics[id](nth read) */
    const page = async ({ idb = null, msgs = [], th = [], pics = {}, keyAnswer = null, open = false }) => {
      const O = { id: "20261220100000-co02", product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, paid: 0, moved: 0, mode: "collect", status: "acknowledged",
        at: A, history: [{ at: A, status: "placed", by: "customer" }, { at: A, status: "acknowledged", by: "desk" }], seen: { customer: H5, desk: A },
        msgs: [{ at: A, by: "customer", text: "Placed with this note." }].concat(msgs) };
      const TH = { at: TA, msgs: [{ at: TA, by: "customer", text: "Is it the blue sack?" }].concat(th), seen: { customer: H6 } };
      const posts = [], s = { picReads: {} };
      const dom = new JSDOM(P.landingPage(u, "nce", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
        try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
        if (!win.TextEncoder) win.TextEncoder = TextEncoder;
        if (idb) win.indexedDB = idb;
        win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
        win.Element.prototype.getClientRects = function () { for (let e = this; e; e = e.parentElement) if (e.hidden) return []; return [{ top: 0, left: 0, right: 1, bottom: 1, width: 1, height: 1 }]; };
        win.Image = class { set src(v) { this._s = v; setTimeout(() => this.onload && this.onload(), 0); } get src() { return this._s; } get naturalWidth() { return 1600; } get naturalHeight() { return 900; } };
        win.fetch = async (path, init) => {
          const r = String(path), m = (init && init.method) || "GET", body = init && init.body ? JSON.parse(init.body) : null;
          if (r === "/open" || r === "/account") return answer(200, opened);
          if (r === "/slip/key") return answer(200, { ok: true, key: null });
          if (r === "/orders" && m === "GET") return answer(200, { ok: true, orders: [copy(O)], claims: [] });
          if (r === "/thread" && m === "GET") return answer(200, { ok: true, thread: copy(TH) });
          if (r === "/photo/key" && m === "POST") {
            posts.push({ r, body });
            if (keyAnswer) return answer(keyAnswer.status, keyAnswer.body);
            return answer(200, { ok: true, kid: await kidOf(body.key.x, body.key.y) });
          }
          const pm = r.match(/^\/pics\/([0-9a-f]{32})$/);
          if (pm && m === "GET") { const id = pm[1], nth = (s.picReads[id] = (s.picReads[id] || 0) + 1), f = pics[id]; const x = f ? f(nth) : null;
            return x ? answer(x[0], x[1]) : answer(404, { ok: false, code: "photoGone", error: "that photo is no longer kept" }); }
          if (m === "POST") { posts.push({ r, body }); return answer(200, { ok: true, thread: copy(TH), order: copy(O) }); }
          return answer(404, { ok: false });
        };
      } });
      const w = dom.window, d = w.document;
      d.getElementById("un").value = u; d.getElementById("pw").value = pass;
      d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => d.querySelector("#pPrices .pmark"));
      const scr = () => d.querySelector('#pOrder .oscreen[data-order="' + O.id + '"]');
      if (open) {
        d.querySelector('button[data-t="order"]').click();
        await until(() => d.querySelector('#pOrder [data-row="' + O.id + '"]'));
        d.querySelector('#pOrder [data-row="' + O.id + '"]').click();
        await until(() => scr() && scr().querySelector('[data-part="thread"] .amb-msg'));
      }
      await settle();
      return { w, d, O, TH, posts, s, scr, keyPosts: () => posts.filter((x) => x.r === "/photo/key") };
    };
    /* 5: the key made, a refusal, filed, nothing within a week, filed again after it */
    const idb = fakeIdb(), recOf = () => idb.rec("salt-photo-keys", "keys", u);
    const p1 = await page({ idb, keyAnswer: { status: 503, body: { ok: false, error: "the key could not be kept just now" } } });
    await until(() => p1.keyPosts().length === 1 && !!recOf()); await settle();
    const r1 = recOf(), k1 = p1.keyPosts().map((x) => x.body);
    const priv1 = r1 && r1.priv, made = [!!priv1 && priv1.type, priv1 && priv1.extractable, priv1 && priv1.algorithm && priv1.algorithm.name, priv1 && J(priv1.usages), r1 && r1.filed];
    p1.w.close();
    const p2 = await page({ idb });
    await until(() => p2.keyPosts().length === 1 && recOf() && recOf().filed > 0); await settle();
    const r2 = recOf(), k2 = p2.keyPosts().map((x) => x.body);
    p2.w.close();
    const p3 = await page({ idb }); await sleep(300);
    const k3 = p3.keyPosts().length;
    p3.w.close();
    recOf().filed = Date.now() - 8 * 86400000;
    const p4 = await page({ idb });
    await until(() => p4.keyPosts().length === 1 && Date.now() - recOf().filed < 60000); await settle();
    const k4 = p4.keyPosts().map((x) => x.body), r4 = recOf();
    p4.w.close();
    ok(J(made) === J(["private", false, "ECDH", J(["deriveBits"]), 0]) && !!r1 && r1.kid === await kidOf(r1.x, r1.y) && J(k1) === J([{ key: { kty: "EC", crv: "P-256", x: r1.x, y: r1.y } }])
      && J(k2) === J(k1) && !!r2 && r2.kid === r1.kid && r2.priv === priv1 && r2.filed > 0 && k3 === 0 && J(k4) === J(k1) && r4.kid === r1.kid && Date.now() - r4.filed < 60000,
      "B5 signed in, their phone makes its key once (the private half kept, not extractable), files the public half alone, files again on the next open after a refusal, "
      + "files nothing within a week and again after it: " + J([made, k1.length, k2.length, k3, k4.length, r1 && r1.kid]));
    /* 6 and 7: his photos on an order and on their messages, sealed to this phone (open), to another phone, gone, failing once, and a moment old */
    const known = await webcrypto.subtle.generateKey(E, false, ["deriveBits"]), knownPub = await pubOf(known), knownKid = await kidOf(knownPub.x, knownPub.y);
    const idb2 = fakeIdb(); await new Promise((res) => { const qq = idb2.open("salt-photo-keys", 1); qq.onupgradeneeded = () => qq.result.createObjectStore("keys"); qq.onsuccess = res; });
    idb2.dbs.get("salt-photo-keys").stores.get("keys").set(u, { priv: known.privateKey, x: knownPub.x, y: knownPub.y, kid: knownKid, filed: Date.now() });
    const toMe = [{ kid: knownKid, ...knownPub }, { kid: "his", ...hisPub }], toOther = [{ kid: otherKid, ...otherPub }, { kid: "his", ...hisPub }];
    const [S1, S2, S4, S5, S6] = [await sealOut(toMe, JPEG), await sealOut(toOther, JPEG), await sealOut(toMe, JPEG), await sealOut(toMe, JPEG), await sealOut(toMe, JPEG)];
    const msgs = [[H1, I1], [H2, I2], [H3, I3], [H4, I4], [H5, I5]].map(([at, pic]) => ({ at, by: "desk", text: "Photo", pic }));
    const pics = { [I1]: () => [200, { ok: true, photo: S1 }], [I2]: () => [200, { ok: true, photo: S2 }],
      [I4]: (nth) => (nth === 1 ? [500, { ok: false, error: "fixture: the store could not be read" }] : [200, { ok: true, photo: S4 }]),
      [I5]: (nth) => (nth === 1 ? [404, { ok: false, code: "photoGone", error: "that photo is no longer kept" }] : [200, { ok: true, photo: S5 }]),
      [I6]: () => [200, { ok: true, photo: S6 }] };
    const pb = await page({ idb: idb2, msgs, th: [{ at: H6, by: "desk", text: "Photo", pic: I6 }], pics, open: true });
    try {
      const { d, w, s, scr } = pb;
      const li = (at) => { const b = scr().querySelector('[data-line="d:' + at + '"]'); return b ? b.closest("li.amb-msg") : null; };
      const none = (l) => { const n = q(l, ".amb-msg__text .amb-msg__pic--none"); return n ? [t(n), useOf(n)] : null; };
      await until(() => q(li(H1), "img.amb-msg__pic") && none(li(H3)) && none(li(H3))[0] === "Photo no longer kept" && none(li(H4)) && none(li(H4))[0] === "The photo could not be opened");
      const im1 = q(li(H1), "img.amb-msg__pic"), src1 = im1 && im1.getAttribute("src");
      const six = [!!src1 && src1.startsWith("data:image/jpeg;base64,") && J([...Buffer.from(src1.split(",")[1], "base64")]) === J([...JPEG]), im1 && im1.alt, J(actsOf(li(H1), "data-line-act")),
        J(none(li(H2))), J(actsOf(li(H2), "data-line-act")), J(none(li(H3))), J(actsOf(li(H3), "data-line-act")), J(none(li(H4))), J(actsOf(li(H4), "data-line-act")), s.picReads[I1], s.picReads[I2]];
      /* View: the photo large in a sheet, Close shuts it */
      const view1 = q(li(H1), '[data-line-act="view"]'); if (view1) view1.click(); await settle();
      const sh = d.getElementById("picSheet"), big = q(sh, ".amb-sheet__body > img.amb-sheet__pic"), x = q(sh, ".amb-sheet__head button.amb-circle");
      const sheet6 = [!!sh && sh.tagName, t(q(sh, ".amb-sheet__title")), sh && sh.getAttribute("aria-labelledby"), big && big.getAttribute("src") === src1, big && big.alt === (im1 && im1.alt), x && x.getAttribute("aria-label")];
      if (x) x.click(); await settle();
      const shut6 = [!d.getElementById("picSheet"), !d.querySelector("[data-behind]")];
      ok(J(six) === J([true, six[1], J(["reply", "view"]), J(["Photo sent to another phone", "#amb-lock"]), J(["reply"]), J(["Photo no longer kept", "#amb-image"]), J(["reply", "again"]),
        J(["The photo could not be opened", "#amb-image"]), J(["reply", "again"]), 1, 1]) && /^Our photo, \d\d:\d\d$/.test(String(six[1]))
        && J(sheet6) === J(["DIALOG", "Photo from us", "picT", true, true, "Close the photo"]) && J(shut6) === J([true, true]),
        "B6 his photo sealed to this phone opens from a data: copy saying ours and when, with Reply and View, and View opens it large in a sheet that Close shuts; B7 one sealed to another "
        + "phone says so beside the lock, one gone says so and, like one that could not be opened, offers Open again: " + J([six, sheet6, shut6]));
      /* Open again reads it again; the moment-old line is asked again and drawn */
      const again4 = q(li(H4), '[data-line-act="again"]'); if (again4) again4.click();
      await until(() => q(li(H4), "img.amb-msg__pic"));
      await until(() => q(li(H5), "img.amb-msg__pic"), 400);
      const seven = [!!q(li(H4), "img.amb-msg__pic"), s.picReads[I4], !!q(li(H5), "img.amb-msg__pic"), s.picReads[I5], s.picReads[I3]];
      /* their messages: the same */
      d.querySelector('[data-thread="1"]').click();
      const thLog = d.getElementById("thLog");
      await until(() => !d.getElementById("thSheet").hidden && q(thLog, "img.amb-msg__pic"));
      const thIm = q(thLog, "img.amb-msg__pic"), thLi = thIm && thIm.closest("li.amb-msg");
      const th7 = [!!thIm && /^data:image\/jpeg;base64,/.test(thIm.getAttribute("src")), thIm && /^Our photo, \d\d:\d\d$/.test(thIm.alt), J(actsOf(thLi, "data-line-act")), s.picReads[I6]];
      ok(J(seven) === J([true, 2, true, 2, 1]) && J(th7) === J([true, true, J(["reply", "view"]), 1]),
        "B7 Open again reads it again and draws it; a moment-old line not yet in the store is asked again and drawn; one gone is read once; B6 on their messages the same: " + J([seven, th7]));
      void w;
    } finally { pb.w.close(); }
    /* 8: no IndexedDB */
    const pc = await page({ msgs: [{ at: H1, by: "desk", text: "Photo", pic: I1 }], pics, open: true });
    try {
      const l = () => { const b = pc.scr().querySelector('[data-line="d:' + H1 + '"]'); return b ? b.closest("li.amb-msg") : null; };
      await until(() => q(l(), ".amb-msg__pic--none")); await settle();
      const n8 = q(l(), ".amb-msg__pic--none");
      ok(pc.keyPosts().length === 0 && !!n8 && t(n8) === "Photo sent to another phone" && useOf(n8) === "#amb-lock" && !pc.s.picReads[I1],
        "B8 with no IndexedDB nothing is filed or read, and his photo says another phone: " + J([pc.keyPosts().length, t(n8), pc.s.picReads]));
    } finally { pc.w.close(); }
  }

  /* ---------------- C. Salt Admin ---------------- */
  {
    const fix = await slipFixture();
    /* his slip key's private half, opened from the vault's envelope as Salt Admin opens it, to read the wrap sealed for him */
    const base = await webcrypto.subtle.importKey("raw", new TextEncoder().encode(fix.pass), "PBKDF2", false, ["deriveKey"]);
    const env0 = fix.envelope, aes = await webcrypto.subtle.deriveKey({ name: "PBKDF2", salt: Buffer.from(env0.salt, "base64"), iterations: 150000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const slipJwk = JSON.parse(new TextDecoder().decode(await webcrypto.subtle.decrypt({ name: "AES-GCM", iv: Buffer.from(env0.iv, "base64") }, aes, Buffer.from(env0.ct, "base64"))));
    const slipPriv = await webcrypto.subtle.importKey("jwk", slipJwk, E, false, ["deriveBits"]);
    const PU = "tttt-0001", T1 = ago(900), T2 = ago(600), HIS = "9".repeat(32);
    const hisSealed = await sealOut([{ kid: phoneKid, ...phonePub }, { kid: "his", x: fix.pub.x, y: fix.pub.y }], JPEG);
    const threads = [{ u: U1, quiet: null, msgs: [{ by: "customer", at: T1, text: "Is it the blue sack?" }, { by: "desk", at: T2, text: "Photo", pic: HIS }] },
      { u: PU, test: true, quiet: null, msgs: [{ by: "customer", at: T1, text: "A practice line" }] }];
    const st = { keys: [{ kid: phoneKid, x: phonePub.x, y: phonePub.y, at: T1 }], refuse: false, keyReads: {} };
    const p = await richOwnerPage({ pageWork, slip: true, threads: () => ({ ok: true, threads: copy(threads) }),
      before: (w) => {
        w.HTMLCanvasElement.prototype.getContext = function () { return { drawImage() {} }; };
        w.HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new w.Blob([JPEG], { type: "image/jpeg" })); };
        w.Image = class { set src(v) { this._s = v; Promise.resolve().then(() => this.onload && this.onload()); } get src() { return this._s; } get naturalWidth() { return 3200; } get naturalHeight() { return 1800; } };
      },
      extra: (route, body) => {
        if (route === "/all/maker/slip/key") return { ok: true, key: fix.pub };
        const pk = route.match(/^\/all\/maker\/pkeys\/(.+)$/);
        if (pk) { st.keyReads[pk[1]] = (st.keyReads[pk[1]] || 0) + 1; return { ok: true, keys: copy(st.keys) }; }
        if (route === "/all/maker/opics/" + U1 + "/" + HIS) return { ok: true, photo: hisSealed };
        if (body && body.photo && st.refuse) return { refuse: "the photo could not be read; add it again", status: 400 };
        return undefined;
      } });
    try {
      const d = p.d, w = p.w;
      const until = async (f, n = 200) => { for (let i = 0; i < n && !f(); i++) { await p.work.quiet(); await sleep(5); } return !!f(); };
      const click = async (e) => { if (e) e.click(); await p.work.quiet(); };
      await p.work.quiet();
      enter(d, "customers", "messages"); await p.work.quiet(); await p.work.quiet();
      const pane = () => d.getElementById("makerChatOpen"), box = () => pane().querySelector("form.amb-compose textarea"), status = () => t(pane().querySelector('p.msg[role="status"]'));
      const add = () => pane().querySelector("form.amb-compose > .amb-menu-at > button.amb-compose__add"), file = () => pane().querySelector('form.amb-compose > input[type="file"]');
      const refLine = () => pane().querySelector("form.amb-compose > .amb-compose__ref"), refPic = () => q(refLine(), "img.amb-compose__ref-pic");
      const lineOf = (s) => [...d.getElementById("makerChatLines").children].find((li) => li.classList.contains("amb-msg") && t(li.querySelector(".amb-msg__text")).includes(s));
      const choose = async () => { const inp = file(); Object.defineProperty(inp, "files", { configurable: true, value: [new w.File([JPEG], "photo.jpg", { type: "image/jpeg" })] });
        inp.dispatchEvent(new w.Event("change", { bubbles: true })); await until(() => !!refPic()); };
      const route = "/all/maker/threads/" + U1, sent = () => p.posts.filter((x) => x.route === route);
      /* 9 */
      await click(d.querySelector('#makerChatList [data-thread="' + U1 + '"] .amb-row__main'));
      await until(() => add() && !add().hidden);
      const a9 = add(), f9 = file();
      const shape9 = [!!a9 && !a9.hidden, a9 && a9.getAttribute("data-act"), a9 && a9.getAttribute("aria-label"), useOf(a9), !!a9 && a9.parentElement.className === "amb-menu-at" && a9.parentElement.nextElementSibling === box(), pane().querySelectorAll(".amb-compose__add").length,
        !!f9 && f9.hidden, f9 && f9.accept, f9 && f9.getAttribute("data-act"), st.keyReads[U1] >= 1];
      await click(d.querySelector('#makerChatList [data-thread="' + PU + '"] .amb-row__main')); await p.work.quiet();
      const practice9 = [!!add() && add().hidden, st.keyReads[PU] || 0];
      st.keys = [];
      await click(d.querySelector('#makerChatList [data-thread="' + U1 + '"] .amb-row__main')); await p.work.quiet(); await p.work.quiet();
      const noKey9 = !!add() && add().hidden;
      st.keys = [{ kid: phoneKid, x: phonePub.x, y: phonePub.y, at: T1 }];
      await click(d.querySelector('#makerChatList [data-thread="' + U1 + '"] .amb-row__main'));
      await until(() => add() && !add().hidden);
      /* chat step 5 (files both ways): the circle is Attach now, its menu's Photos row the old act (Ambient 0.7.72) */
      ok(J(shape9) === J([true, "chat.attach", "Attach", "#amb-plus", true, 1, true, "image/*", "chat.photo-file", true]) && J(practice9) === J([true, 0]) && noKey9 && !add().hidden,
        "C9 with their phone's key filed Add a photo stands once, straight before the box, its picker hidden; on a practice account and with no key filed there is none: " + J([shape9, practice9, noKey9]));
      /* 10 */
      await choose();
      const url10 = refPic() && refPic().getAttribute("src");
      const ready10 = [!refLine().hidden, refLine().firstElementChild === refPic(), /^blob:fixture-\d+$/.test(String(url10)), t(q(refLine(), ".amb-compose__ref-text")),
        q(refLine(), 'button[data-act="chat.re-cancel"]').getAttribute("aria-label")];
      await click(q(refLine(), 'button[data-act="chat.re-cancel"]'));
      const gone10 = [refLine().hidden, !refPic(), p.urls.revoked.includes(url10)];
      await choose();
      const url10b = refPic() && refPic().getAttribute("src");
      await click(lineOf("Is it the blue sack").querySelector(".amb-msg__text"));
      await click(lineOf("Is it the blue sack").querySelector('[data-act="chat.line-reply"]'));
      const reply10 = [!refLine().hidden, !refPic(), t(q(refLine(), ".amb-compose__ref-text")), p.urls.revoked.includes(url10b)];
      await click(q(refLine(), 'button[data-act="chat.re-cancel"]'));
      ok(J(ready10) === J([true, true, true, "Photo ready to send, sealed so only they and you can open it", "Remove the photo"]) && J(gone10) === J([true, true, true])
        && J(reply10) === J([true, true, "Replying to CX1-ZED Is it the blue sack?", true]),
        "C10 a picture chosen stands ready first in the reply line, small, with Remove the photo; Remove lets it go, and Reply on a line does too: " + J([ready10, gone10, reply10]));
      /* 11: sent sealed once, alone, then the words; a phone that filed its key since the chat opened is read before sealing */
      st.keys = [{ kid: phoneKid, x: phonePub.x, y: phonePub.y, at: T1 }, { kid: otherKid, x: otherPub.x, y: otherPub.y, at: T2 }];
      await choose();
      box().value = "Here it is."; box().dispatchEvent(new w.Event("input", { bubbles: true }));
      const n11 = sent().length;
      await click(pane().querySelector('[data-act="chat.send"]'));
      await until(() => sent().length === n11 + 2);
      const two = sent().slice(n11), ph = two[0] && two[0].body.photo;
      const forPhone = ph ? await openOut(phone.privateKey, phoneKid, ph) : null, forHim = ph ? await openOut(slipPriv, "his", ph) : null, asSlip = ph ? await openOut(slipPriv, "his", ph, "salt-photo v1") : null;
      const eleven = [two.map((x) => Object.keys(x.body).sort().join(",")), ph && ph.v, ph && J(ph.to.map((e) => e.kid)), ph && photoOutShape(ph), !!forPhone && J([...forPhone]) === J([...JPEG]),
        !!forHim && J([...forHim]) === J([...JPEG]), asSlip, two[1] && two[1].body.message, refLine().hidden, box().value];
      ok(J(eleven) === J([["photo,rid", "message,rid"], 2, J([phoneKid, otherKid, "his"]), true, true, true, null, "Here it is.", true, ""]),
        "C11 Send sends the photo sealed once, its key wrapped for their phones (read again as it is chosen) and for him under 'salt-photo-out v1' (never as a slip), alone under its own id, then the words: " + J(eleven));
      /* refused: the photo stays ready under the same id, the words stay; sent again it goes under that id */
      st.refuse = true;
      await choose();
      box().value = "Kept words."; box().dispatchEvent(new w.Event("input", { bubbles: true }));
      const n11b = sent().length;
      await click(pane().querySelector('[data-act="chat.send"]')); await until(() => sent().length === n11b + 1); await p.work.quiet();
      const first = sent()[n11b], refused11 = [sent().length - n11b, !!refPic(), box().value, /The photo is kept; send it again\.$/.test(status()), status()];
      st.refuse = false;
      await click(pane().querySelector('[data-act="chat.send"]')); await until(() => sent().length === n11b + 3);
      const again = sent().slice(n11b + 1);
      ok(J(refused11.slice(0, 4)) === J([1, true, "Kept words.", true]) && J(again.map((x) => Object.keys(x.body).sort().join(","))) === J(["photo,rid", "message,rid"])
        && !!first && again[0].body.rid === first.body.rid && J(again[0].body.photo) === J(first.body.photo) && again[1].body.message === "Kept words." && !refPic(),
        "C11 a refusal keeps the photo ready and the words in the box; Send again sends it under the same id, then the words: " + J([refused11, again.map((x) => Object.keys(x.body))]));
      /* on an order: by the order's move */
      /* chat step 5: where the box answers is the head's line and its menu of choices */
      const pickTo = async (k) => { await click(pane().querySelector('[data-act="chat.to"]')); await click(pane().querySelector('#chatToMenu > [data-act="chat.to-pick"][data-key="' + k + '"]')); };
      await pickTo("ord-a1");
      await until(() => add() && !add().hidden);
      await choose();
      const nm = p.posts.length;
      await click(pane().querySelector('[data-act="order.reply"]')); await until(() => p.posts.slice(nm).some((x) => /\/move$/.test(x.route)));
      const mv = p.posts.slice(nm).filter((x) => /\/move$/.test(x.route));
      ok(pane().getAttribute("data-key") === "o:ord-a1" && mv.length === 1 && mv[0].route === "/all/maker/orders/ord-a1/move" && J(Object.keys(mv[0].body).sort()) === J(["photo", "rid"])
        && mv[0].body.photo.v === 2 && !refPic(),
        "C11 on an order the photo goes alone by the order's move: " + J(mv.map((x) => [x.route, Object.keys(x.body)])));
      /* 12: his photo line, sealed until the unlock, then opened by his own wrap */
      await pickTo("acct");
      const mine = () => { const b = d.querySelector('#makerChatLines [data-line="d:' + T2 + '"]'); return b ? b.closest("li.amb-msg") : null; };
      const sealed12 = t(q(mine(), ".amb-msg__pic--none"));
      await click(q(mine(), '[data-act="chat.photo-unlock"]'));
      const pf = d.querySelector('[data-act="vault.passphrase"]'); if (pf) pf.value = p.slipPass;
      await click(d.querySelector('[data-act="vault.open"]'));
      await until(() => q(mine(), "img.amb-msg__pic"));
      const im = q(mine(), "img.amb-msg__pic");
      await click(q(mine(), '[data-act="chat.photo-view"]'));
      const sh = d.getElementById("chatPicSheet");
      ok(sealed12 === "Photo. Unlock to see it." && !!im && /^blob:fixture-\d+$/.test(String(im.getAttribute("src"))) && /^Your photo, \d\d:\d\d$/.test(im.alt)
        && t(q(sh, ".amb-sheet__title")) === "Your photo",
        "C12 his photo line is sealed until the unlock, then opened by his own wrap, saying Your photo, and View says so: " + J([sealed12, im && im.alt, t(q(sh, ".amb-sheet__title"))]));
    } finally { p.w.close(); }
  }
}
/* their own photo, as their phone seals it to his slip key (step 3) */
async function seal3(pubJwk) {
  const S = webcrypto.subtle, eph = await S.generateKey(E, true, ["deriveBits"]), pub = await S.importKey("jwk", { kty: "EC", crv: "P-256", x: pubJwk.x, y: pubJwk.y }, E, false, []);
  const hk = await S.importKey("raw", await S.deriveBits({ name: "ECDH", public: pub }, eph.privateKey, 256), "HKDF", false, ["deriveKey"]);
  const aes = await S.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: new TextEncoder().encode("salt-photo v1") }, hk, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const iv = webcrypto.getRandomValues(new Uint8Array(12)), ct = await S.encrypt({ name: "AES-GCM", iv }, aes, JPEG);
  return { v: 1, epk: b64(await S.exportKey("raw", eph.publicKey)), iv: b64(iv), ct: b64(new Uint8Array(ct)) };
}
