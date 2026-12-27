/* test/chat-album.mjs: CHAT STEP 5, SEVERAL PHOTOS AT ONCE (his pick "One line, as an album" on the card of that morning): two to ten photos
 * go as one line, each sealed as one photo is (theirs to his slip key, his once under a fresh key wrapped for each of their phones and for him), the
 * line naming their ids in their order and saying how many; it counts as one line, is never edited, and its delete takes each photo no other line
 * names. Both apps draw it as Ambient 0.7.70's album and open every photo large in one sheet. Each check is red under its own mutation
 * (test/chat-album.mutations.json). Every code, name and word is invented.
 *  A. the book and the site
 *   1  their say and his line with two to ten ids is one line whose words say how many, carrying the ids in their order, on an order and on their
 *      messages; one id, eleven, one twice, an id of another shape, a photo beside them, words, a quote, a seen beside them are refused
 *   2  their page is handed an album's ids (and nothing of another shape), a quote of it says how many, it is never edited, its delete names its ids
 *   3  takePhoto swaps their sealed album for its ids and hands back each to file; keepPhotos files each only once the recorded line names them all in
 *      their order, and dropPhotos takes the ones the book named back; takeOutPhoto does the same for his, keepPhotosOut answering null when the store
 *      refused one
 *   4  the whole road, theirs: an album on their messages and on an order is filed with its line, Salt Admin reads each, their delete takes only those
 *      no other line names, words beside it are refused, and a practice account files none
 *   5  the whole road, his: his album on their chat and on an order lands once under its request id, each filed apart from theirs, their page reads
 *      each, his delete takes them; a store that refused one answers 503 and the retry files them all; a practice account is sent none
 *  B. Salt Counter
 *   6  several chosen stand ready as a row first in the reply line, each named, the words saying how many; more than ten keeps the first ten and says so
 *   7  Send sends one line, every photo sealed under 'salt-photo v1', then the words; the line is an album, each photo saying whose, which and when, with
 *      Reply, View and Delete and no Copy or Edit; View opens them all in one sheet; an album this visit did not send says how many were sent
 *   8  his album opens photo by photo, a cell for one gone saying so, with View and Open again; one sealed to another phone says so; their messages too
 *  C. Salt Admin
 *   9  sealed, an album says how many and Unlock to see them; unlocked it is a grid saying whose, which and when, a cell for one gone, View opening the
 *      open ones in one sheet; his own opens by his wrap
 *  10  several chosen stand ready as a row first in the reply line; Send sends one line, each sealed once for their phones and for him, then the words;
 *      a refusal keeps them ready under the same request id; on an order they go by the order's move; more than ten keeps the first ten and says so */
import { webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import { decideCustomer, decideDesk, decideThread, decideLine, lineView, quoteOf, picsWords, PICS_MAX } from "../stmt/orders.js";
import { takePhoto, takeOutPhoto, keepPhotos, dropPhotos, keepPhotosOut, dropPhotosOut, photoTooBig, photoOutShape, picKey, opicKey, kidOf,
  ALBUM_PIC_MAX, PHOTO_BODY_MAX, PHOTO_OUT_INFO } from "../stmt/photo.js";
import { slipId } from "../stmt/slip.js";
import { orderBook } from "./orderbook-harness.mjs";
import { richOwnerPage, enter, slipFixture } from "./maker-act.mjs";
import * as C from "../tools/stmt-crypto.mjs";
import desk from "../src/worker.js";
import counter from "../stmt/worker.js";
import { TEST_USER, TEST_PASS, fixKey, exampleThread } from "../stmt/testfix.js";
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
const qa = (el, sel) => (el ? [...el.querySelectorAll(sel)] : []);
const useOf = (el) => { const u = el && el.querySelector("use"); return u ? u.getAttribute("href") : null; };
const actsOf = (li, attr) => (li ? [...li.querySelectorAll(".amb-msg__acts [" + attr + "]")].map((b) => b.getAttribute(attr)).filter((a) => !/^rx\d$|^chat\.line-react$/.test(a)) : null);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const JPEG = new Uint8Array([255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 0, 1, 5, 5, 5, 255, 217]);
const E = { name: "ECDH", namedCurve: "P-256" };
const CLOCK = /, \d\d:\d\d$/;
const pubOf = async (k) => { const j = await webcrypto.subtle.exportKey("jwk", k.publicKey); return { kty: "EC", crv: "P-256", x: j.x, y: j.y }; };
/* a photo of theirs sealed as their phone seals it (stmt/page.js picMake) to his slip key's public half */
async function seal(pubJwk, bytes = JPEG, info = "salt-photo v1") {
  const S = webcrypto.subtle;
  const eph = await S.generateKey(E, true, ["deriveBits"]), pub = await S.importKey("jwk", { kty: pubJwk.kty || "EC", crv: pubJwk.crv || "P-256", x: pubJwk.x, y: pubJwk.y }, E, false, []);
  const bits = await S.deriveBits({ name: "ECDH", public: pub }, eph.privateKey, 256), hk = await S.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
  const aes = await S.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: new TextEncoder().encode(info) }, hk, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const iv = webcrypto.getRandomValues(new Uint8Array(12)), ct = await S.encrypt({ name: "AES-GCM", iv }, aes, bytes);
  return { v: 1, epk: b64(await S.exportKey("raw", eph.publicKey)), iv: b64(iv), ct: b64(new Uint8Array(ct)) };
}
async function unseal(priv, s, info) {
  try {
    const S = webcrypto.subtle, epk = await S.importKey("raw", Buffer.from(s.epk, "base64"), E, false, []);
    const hk = await S.importKey("raw", await S.deriveBits({ name: "ECDH", public: epk }, priv, 256), "HKDF", false, ["deriveKey"]);
    const aes = await S.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: new TextEncoder().encode(info) }, hk, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    return new Uint8Array(await S.decrypt({ name: "AES-GCM", iv: Buffer.from(s.iv, "base64") }, aes, Buffer.from(s.ct, "base64")));
  } catch (e) { return null; }
}
/* a photo of his sealed as Salt Admin seals it (stmt/owner.js chatPhotoSeal): once under a fresh key, the key wrapped for each reader */
async function sealOut(readers, bytes = JPEG) {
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
async function openOut(priv, kid, s, info = PHOTO_OUT_INFO) {
  try {
    const S = webcrypto.subtle, w = s.to.find((e) => e.kid === kid);
    const hk = await S.importKey("raw", await S.deriveBits({ name: "ECDH", public: await S.importKey("raw", Buffer.from(w.epk, "base64"), E, false, []) }, priv, 256), "HKDF", false, ["deriveKey"]);
    const wk = await S.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: new TextEncoder().encode(info) }, hk, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const ck = await S.importKey("raw", await S.decrypt({ name: "AES-GCM", iv: Buffer.from(w.iv, "base64") }, wk, Buffer.from(w.wk, "base64")), { name: "AES-GCM" }, false, ["decrypt"]);
    return new Uint8Array(await S.decrypt({ name: "AES-GCM", iv: Buffer.from(s.iv, "base64") }, ck, Buffer.from(s.ct, "base64")));
  } catch (e) { return null; }
}
const isJpeg = (u8) => !!u8 && J([...u8]) === J([...JPEG]);
class Store {
  values = new Map(); opts = new Map();
  async get(key, type) { const v = this.values.get(key) ?? null; return v === null || type !== "json" ? v : JSON.parse(v); }
  async put(key, value, o) { if (this.refuse && this.refuse(key)) { this.refuse = null; throw new Error("fixture: the store refused one put"); } this.values.set(key, value); this.opts.set(key, o || null); }
  async delete(key) { this.values.delete(key); this.opts.delete(key); }
  async list({ prefix = "" } = {}) { return { keys: [...this.values.keys()].filter((n) => n.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; }
}
/* IndexedDB as their page uses it for its photo key (test/chat-photo-out.mjs's): one store, get and put in a transaction */
function fakeIdb() {
  const dbs = new Map(), later = (f) => setTimeout(f, 0);
  return {
    dbs,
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
  const slipKeys = await webcrypto.subtle.generateKey(E, true, ["deriveBits"]), slipPub = await pubOf(slipKeys);
  const phone = await webcrypto.subtle.generateKey(E, true, ["deriveBits"]), phonePub = await pubOf(phone), phoneKid = await kidOf(phonePub.x, phonePub.y);
  const hisKeys = await webcrypto.subtle.generateKey(E, true, ["deriveBits"]), hisPub = await pubOf(hisKeys);
  const readers = [{ kid: phoneKid, ...phonePub }, { kid: "his", ...hisPub }];
  const IDS = ["a", "b", "c"].map((c) => c.repeat(32)), ELEVEN = [..."0123456789a"].map((c) => c.repeat(32));

  /* ---------------- A. the book and the site ---------------- */
  {
    const NOW = "2026-12-21T05:00:00.000Z", T = (min) => new Date(Date.parse(NOW) - min * 60e3).toISOString(), P0 = T(60), R = rid("ca-a");
    const order = { id: "20261221100000-ca01", u: U1, at: P0, status: "acknowledged", product: "salt", qty: 1, total: 100, delivery: 0, paid: 0, moved: 0, payments: [],
      history: [{ at: P0, status: "placed", by: "customer" }], msgs: [{ at: P0, by: "customer", text: "Placed with this note." }, { at: T(30), by: "desk", text: "Yes." }] };
    const th = { u: U1, at: T(30), msgs: [{ at: T(30), by: "desk", text: "Until five." }] };
    /* 1 */
    const s1 = decideCustomer(order, "say", { pics: IDS, rid: R }, [order], NOW), t1 = decideThread(th, { pics: IDS, rid: R }, "customer", NOW, U1);
    const d1 = decideDesk(order, { pics: IDS }, NOW), h1 = decideThread(th, { pics: IDS, rid: R }, "desk", NOW, U1);
    const ten = decideCustomer(order, "say", { pics: ELEVEN.slice(0, 10), rid: R }, [order], NOW);
    const bad1 = [decideCustomer(order, "say", { pics: [IDS[0]], rid: R }, [order], NOW), decideCustomer(order, "say", { pics: ELEVEN, rid: R }, [order], NOW),
      decideCustomer(order, "say", { pics: [IDS[0], IDS[0]], rid: R }, [order], NOW), decideCustomer(order, "say", { pics: [IDS[0], "0123"], rid: R }, [order], NOW),
      decideCustomer(order, "say", { pic: IDS[0], pics: IDS, rid: R }, [order], NOW), decideCustomer(order, "say", { pics: "abc", rid: R }, [order], NOW),
      decideCustomer(order, "say", { pics: IDS, text: "And these.", rid: R }, [order], NOW), decideCustomer(order, "say", { pics: IDS, re: "d:" + T(30), rid: R }, [order], NOW),
      decideThread(th, { pics: [IDS[0]], rid: R }, "customer", NOW, U1), decideThread(th, { pics: IDS, text: "And these.", rid: R }, "customer", NOW, U1),
      decideThread(th, { seen: true, upto: "d:" + T(30), pics: IDS }, "customer", NOW, U1), decideDesk(order, { message: "Here.", pics: IDS }, NOW),
      decideDesk(order, { pics: ELEVEN }, NOW), decideThread(th, { message: "Here.", pics: IDS, rid: R }, "desk", NOW, U1),
      decideThread(th, { pics: [IDS[1], IDS[1]], rid: R }, "desk", NOW, U1)].map(code);
    ok(picsWords(3) === "3 photos" && PICS_MAX === 10
      && J(s1.ev) === J({ kind: "say", at: NOW, by: "customer", text: "3 photos", pics: IDS }) && J(t1.ev) === J({ kind: "tsay", at: NOW, by: "customer", text: "3 photos", u: U1, pics: IDS })
      && J(d1.ev) === J({ kind: "say", at: NOW, by: "desk", text: "3 photos", pics: IDS }) && J(h1.ev) === J({ kind: "tsay", at: NOW, by: "desk", text: "3 photos", u: U1, pics: IDS })
      && !!ten.ev && ten.ev.text === "10 photos" && ten.ev.pics.length === 10
      && J(bad1) === J([[400, "photoBad"], [400, "photoBad"], [400, "photoBad"], [400, "photoBad"], [400, "photoBad"], [400, "photoBad"], [400, "photoAlone"], [400, "photoAlone"],
        [400, "photoBad"], [400, "photoAlone"], [400, "error"], [400, "error"], [400, "photoBad"], [400, "error"], [400, "photoBad"]]),
      "A1 their say and his line with two to ten ids is one line whose words say how many, the ids in their order, on an order and on their messages; one id, eleven, one twice, "
      + "another shape, a photo beside them, words, a quote and a seen beside them are refused: " + J([s1, t1, d1, h1, ten.ev && ten.ev.text, bad1]));
    /* 2 */
    const AL = { at: T(10), by: "customer", text: "3 photos", pics: IDS };
    const doc = Object.assign(copy(order), { msgs: order.msgs.concat([AL]) });
    const views = [lineView(AL), lineView(Object.assign({}, AL, { pics: [IDS[0]] })), lineView(Object.assign({}, AL, { pics: IDS.concat([IDS[0]]) })), lineView(Object.assign({}, AL, { pics: ["x", "y"] }))];
    const quote = quoteOf(doc.msgs, "c:" + T(10));
    const ed = decideLine(doc, "edit", "c:" + T(10), { text: "A caption." }, "customer", NOW, false, P0);
    const del = decideLine(doc, "del", "c:" + T(10), {}, "customer", NOW, false, P0);
    const tdel = decideLine({ u: U1, msgs: [AL] }, "del", "c:" + T(10), {}, "customer", NOW, true, null);
    const plain = { at: AL.at, by: "customer", text: "3 photos" };
    ok(J(views) === J([AL, plain, plain, plain]) && !!quote && quote.text === "3 photos" && J(code(ed)) === J([409, "picEdit"])
      && !!del.ev && del.ev.kind === "saycut" && J(del.ev.pics) === J(IDS) && !("pic" in del.ev) && !!tdel.ev && tdel.ev.kind === "tcut" && J(tdel.ev.pics) === J(IDS),
      "A2 their page is handed an album's ids (and nothing of another shape), a quote of it says how many, it is never edited, and its delete names its ids: " + J([views, quote, ed, del, tdel]));
    /* 3: theirs */
    const sA = [await seal(slipPub), await seal(slipPub), await seal(slipPub)], idsA = await Promise.all(sA.map((s) => slipId(s.ct)));
    const s11 = []; for (let i = 0; i < 11; i++) s11.push(await seal(slipPub));
    const took = await takePhoto({ photos: sA, rid: R });
    const big = Object.assign({}, sA[1], { ct: "A".repeat(ALBUM_PIC_MAX + 4) });
    const bad3 = [await takePhoto({ photos: [sA[0]], rid: R }), await takePhoto({ photos: s11, rid: R }), await takePhoto({ photos: [sA[0], sA[0]], rid: R }),
      await takePhoto({ photo: sA[0], photos: sA, rid: R }), await takePhoto({ photos: sA, text: "These.", rid: R }), await takePhoto({ photos: sA, re: "d:" + T(30), rid: R }),
      await takePhoto({ photos: [sA[0], big], rid: R }), await takePhoto({ photos: [sA[0], Object.assign({}, sA[1], { epk: "QQ==" })], rid: R }),
      await takePhoto({ pics: idsA, rid: R }), await takePhoto({ photos: "these", rid: R }), await takePhoto({ photos: null, photo: sA[0], text: "Here.", rid: R })].map(code);
    const kv = new Store(), env = { STMT: kv, SIGNINS: signIns(kv) }, keys = () => [...kv.values.keys()].sort();
    const kNone = await keepPhotos(env, U1, took, { msgs: [] }), kOrder = await keepPhotos(env, U1, took, { msgs: [{ pics: [idsA[1], idsA[0], idsA[2]] }] }), after0 = keys();
    const kSome = await keepPhotos(env, U1, took, { msgs: [{ pics: idsA.slice(0, 2) }] }), after1 = keys();
    const kAll = await keepPhotos(env, U1, took, { msgs: [{ at: NOW, by: "customer", text: "3 photos", pics: idsA }] }), after2 = keys(), ttl = kv.opts.get(picKey(U1, idsA[2]));
    const dropped = await dropPhotos(env, U1, { unpics: [idsA[0], idsA[2]] }), after3 = keys();
    await dropPhotos(env, U1, { unpic: idsA[1] }); const after4 = keys();
    ok(!!took.photos && J(took.body) === J({ rid: R, pics: idsA }) && J(took.photos.map((p) => p.id)) === J(idsA) && J(took.photos.map((p) => JSON.parse(p.value))) === J(sA)
      && J(bad3) === J([[400, "photoBad"], [400, "photoBad"], [400, "photoBad"], [400, "photoBad"], [400, "photoAlone"], [400, "photoAlone"], [413, "photoBig"], [400, "photoBad"], [400, "photoBad"], [400, "photoBad"], [400, "photoBad"]])
      && PHOTO_BODY_MAX >= PICS_MAX * ALBUM_PIC_MAX && J(code(photoTooBig(new Request("https://c.test/thread", { method: "POST", headers: { "content-length": String(PHOTO_BODY_MAX + 1) } })))) === J([413, "photoBig"])
      && photoTooBig(new Request("https://c.test/thread", { method: "POST", headers: { "content-length": String(10 * ALBUM_PIC_MAX) } })) === null
      && kNone === false && kOrder === false && kSome === false && J(after0) === J([]) && J(after1) === J([]) && kAll === true && J(after2) === J(idsA.map((id) => picKey(U1, id)).sort())
      && !!ttl && ttl.expirationTtl === 30 * 86400 && dropped === true && J(after3) === J([picKey(U1, idsA[1])]) && J(after4) === J([]),
      "A3 takePhoto swaps their sealed album for its ids in their order and hands each back; one, eleven, one twice, a photo beside them, words, a quote, one over its bound, "
      + "another shape, a body naming ids and a photo beside an empty album are refused; a body of ten fits; keepPhotos files each only once one line names them all in their order, dropPhotos takes those named back: "
      + J([took.body, bad3, kNone, kOrder, kSome, after1, kAll, after2, ttl, dropped, after3, after4]));
    /* 3b: his */
    const oA = [await sealOut(readers), await sealOut(readers), await sealOut(readers)], oids = await Promise.all(oA.map((s) => slipId(s.ct)));
    const o11 = []; for (let i = 0; i < 11; i++) o11.push(await sealOut(readers));
    const tookO = await takeOutPhoto({ rid: R, photos: oA });
    const tryOut = async (b) => { try { return await takeOutPhoto(b); } catch (e) { return { status: "threw" }; } };   /* a seal of the wrong kind let through throws further on */
    const bad3b = [await tryOut({ rid: R, photos: oA, message: "Here." }), await tryOut({ rid: R, photos: [oA[0]] }), await tryOut({ rid: R, photos: o11 }),
      await tryOut({ rid: R, photos: [oA[0], oA[0]] }), await tryOut({ rid: R, photos: [oA[0], sA[0]] }),
      await tryOut({ rid: R, photos: [oA[0], Object.assign({}, oA[1], { ct: "A".repeat(ALBUM_PIC_MAX + 4) })] }), await tryOut({ rid: R, pics: oids })].map((x) => x.status || 0);
    const kv2 = new Store(), env2 = { STMT: kv2, SIGNINS: signIns(kv2) }, keys2 = () => [...kv2.values.keys()].sort();
    const oNone = await keepPhotosOut(env2, U1, tookO, { msgs: [{ pics: oids.slice(0, 2) }] });
    kv2.refuse = (k) => k === opicKey(U1, oids[1]);
    const oRefused = await keepPhotosOut(env2, U1, tookO, { msgs: [{ pics: oids }] }), oPart = keys2();
    const oAll = await keepPhotosOut(env2, U1, tookO, { msgs: [{ pics: oids }] }), oKept = keys2();
    await dropPhotosOut(env2, U1, { unpics: oids.slice(0, 2) }); const oLeft = keys2();
    ok(!!tookO.photos && J(tookO.body) === J({ pics: oids, rid: R }) && J(tookO.photos.map((p) => JSON.parse(p.value))) === J(oA) && tookO.photos.every((p) => photoOutShape(JSON.parse(p.value)))
      && J(bad3b) === J([400, 400, 400, 400, 400, 413, 400]) && oNone === false && oRefused === null && J(oPart) === J([opicKey(U1, oids[0]), opicKey(U1, oids[2])].sort())
      && oAll === true && J(oKept) === J(oids.map((id) => opicKey(U1, id)).sort()) && J(oLeft) === J([opicKey(U1, oids[2])]),
      "A3 takeOutPhoto swaps his sealed album for its ids beside its request id and hands each back; words, one, eleven, one twice, their own seal, one over its bound and a body "
      + "naming ids are refused; keepPhotosOut files each once the line names them, answering null where the store refused one, and dropPhotosOut takes those named back: "
      + J([tookO.body, bad3b, oNone, oRefused, oPart, oAll, oKept, oLeft]));
  }

  /* 4 and 5: the whole road, their phone's and Salt Admin's */
  {
    const store = new Store(), queue = new Store();
    const team = "chat-album-fixture", audience = "chat-album-audience", kid = "chat-album-key";
    const signing = await webcrypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
    const publicKey = await webcrypto.subtle.exportKey("jwk", signing.publicKey);
    const pushSigning = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const env = { STMT: store, SIGNINS: signIns(store), ACCESS_TEAM: team, ACCESS_AUD: audience, STMT_MASTER: "chat-album-local-master",
      STMT_DESK_KEY: "chat-album-desk-test-capability-000001", COUNTER_MAKER_KEY: "chat-album-maker-test-capability-00001",
      STMT_VAPID_PRIVATE_JWK: J(await webcrypto.subtle.exportKey("jwk", pushSigning.privateKey)), STMT_VAPID_PUBLIC_KEY: "chat-album-public-push-key" };
    const harness = orderBook(env); env.ORDERBOOK = harness.ns;
    const deskEnv = { SALT_QUEUE: queue, COUNTER_MAKER_KEY: env.COUNTER_MAKER_KEY, STMT_DESK_KEY: env.STMT_DESK_KEY,
      STMT_SITE: { fetch: (url, init) => counter.fetch(new Request(url, init), env) } };
    env.DESK_MAKER = { fetch: (request) => desk.fetch(request, deskEnv, { waitUntil() {} }) };
    const owner_ = readFileSync(new URL("../stmt/maker.js", import.meta.url), "utf8").match(/OWNER_EMAIL = "([^"]+)"/)[1];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      if (String(url) === "https://" + team + ".cloudflareaccess.com/cdn-cgi/access/certs") return Response.json({ keys: [{ ...publicKey, kid }] });
      if (String(url) === "https://push.fixture.test/send") return new Response(null, { status: 201 });
      throw new Error("Unexpected chat album fixture request: " + url);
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
      const password = C.newPassword(), ck = await C.contentKey("chat-album-fixture", U1);
      await store.put("u:" + U1, J({ u: U1, verifier: await C.makeVerifier(password), wrap: await C.wrapKey(password, ck), env: await C.encryptWith(ck, J({ statements: [] })) }));
      const me = as(await sessionOf(U1, password));
      const n = { i: 0 }, R = () => rid("ca-e2e-" + (++n.i));
      const theirs = (u) => [...store.values.keys()].filter((k) => k.startsWith("pic:" + u + ":")).sort(), his = (u) => [...store.values.keys()].filter((k) => k.startsWith("opic:" + u + ":")).sort();
      const OAT = ago(3600), oid = "20261221090000-cae2";
      harness.book.append(null, U1, oid, { kind: "copy", at: OAT, order: { id: oid, u: U1, at: OAT, status: "acknowledged", product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, mode: "collect",
        paid: 0, moved: 0, payments: [], history: [{ at: OAT, status: "placed", by: "customer" }, { at: OAT, status: "acknowledged", by: "desk" }],
        msgs: [{ at: OAT, by: "customer", text: "Placed with this note." }] } }, null);
      /* 4: theirs. An album on their messages; then one of its photos again alone; their delete of the album leaves that one, the single's delete takes it */
      const sA = [await seal(slipPub), await seal(slipPub), await seal(slipPub)], idsA = await Promise.all(sA.map((s) => slipId(s.ct)));
      const sB = [await seal(slipPub), await seal(slipPub)], idsB = await Promise.all(sB.map((s) => slipId(s.ct)));
      const a = await me("/thread", { photos: sA, rid: R() });
      const aLine = a.thread && a.thread.msgs[a.thread.msgs.length - 1], stored0 = theirs(U1), ttl = store.opts.get(picKey(U1, idsA[1]));
      const words = await me("/thread", { photos: sB, text: "And these.", rid: R() }), one = await me("/thread", { photos: [sB[0]], rid: R() }), storedB = theirs(U1);
      const reads = await Promise.all(idsA.map((id) => owner("/all/maker/pics/" + U1 + "/" + id)));
      const lastOf = (x) => x.thread && x.thread.msgs[x.thread.msgs.length - 1];
      const single = await me("/thread", { photo: sA[1], rid: R() }), sLine = lastOf(single);
      const cutS = await me("/thread", { del: "c:" + (sLine && sLine.at), rid: R() }), afterS = theirs(U1);
      const single2 = await me("/thread", { photo: sA[2], rid: R() }), s2Line = lastOf(single2);
      const cutA = await me("/thread", { del: "c:" + (aLine && aLine.at), rid: R() }), afterA = theirs(U1);
      const cutS2 = await me("/thread", { del: "c:" + (s2Line && s2Line.at), rid: R() }), afterS2 = theirs(U1);
      const hisWay = await owner("/all/maker/threads/" + U1, { rid: R(), photos: sA });
      ok(a.http === 200 && !!aLine && J([aLine.text, aLine.pics]) === J(["3 photos", idsA]) && !("pic" in aLine) && J(stored0) === J(idsA.map((id) => picKey(U1, id)).sort())
        && !!ttl && ttl.expirationTtl === 30 * 86400 && words.http === 400 && words.code === "photoAlone" && one.http === 400 && one.code === "photoBad" && J(storedB) === J(stored0)
        && reads.every((r, i) => r.http === 200 && !!r.photo && r.photo.ct === sA[i].ct) && single.http === 200 && !!sLine && sLine.pic === idsA[1]
        && cutS.http === 200 && J(afterS) === J(stored0) && single2.http === 200 && !!s2Line && s2Line.pic === idsA[2]
        && cutA.http === 200 && J(afterA) === J([picKey(U1, idsA[2])]) && cutS2.http === 200 && J(afterS2) === J([]) && hisWay.http === 400,
        "A4 their album on their messages is one line saying how many, each photo filed 30 days with it, Salt Admin reads each; words beside it and one alone are refused and file "
        + "nothing; a photo's own line deleted leaves it while the album names it, the album deleted leaves the one another line names, and his road refuses their seals: "
        + J([a.http, aLine, stored0, ttl, words.code, one.code, reads.map((r) => r.http), single.http, cutS.http, afterS, cutA.http, afterA, cutS2.http, afterS2, hisWay.http]));
      /* an order: their album by their own road, then their delete; a practice account's is filed nowhere */
      const osay = await me("/orders/" + oid + "/say", { photos: sB, rid: R() });
      const oLine = osay.order && osay.order.msgs[osay.order.msgs.length - 1], oStored = theirs(U1);
      const oCut = await me("/orders/" + oid + "/unsay", { line: "c:" + (oLine && oLine.at), rid: R() }), oAfter = theirs(U1);
      const fk = await C.contentKey("chat-album-test-account", TEST_USER), fw = await C.wrapKey(TEST_PASS, fk);
      await store.put("u:" + TEST_USER, J({ u: TEST_USER, test: true, wrap: fw, verifier: await C.makeVerifier(TEST_PASS), env: await C.encryptWith(fk, J({ statements: [] })) }));
      await store.put(fixKey(TEST_USER), J(await sealFixture(build(new Date("2026-10-01T01:00:00.000Z")), { wrap: fw }, TEST_PASS)));
      const ex = as(await sessionOf(TEST_USER, TEST_PASS));
      const xs = await ex("/thread", { photos: sB, rid: R() }), xt = await exampleThread(env, TEST_USER), xl = xt.msgs[xt.msgs.length - 1];
      const xHis = await owner("/all/maker/threads/" + TEST_USER, { rid: R(), photos: [await sealOut(readers), await sealOut(readers)] });
      ok(osay.http === 200 && !!oLine && J([oLine.text, oLine.pics]) === J(["2 photos", idsB]) && J(oStored) === J(idsB.map((id) => picKey(U1, id)).sort())
        && oCut.http === 200 && J(oAfter) === J([]) && xs.http === 200 && !!xl && J([xl.text, xl.pics]) === J(["2 photos", idsB]) && J(theirs(TEST_USER)) === J([])
        && xHis.http === 400 && xHis.error === "A practice account is sent no photo." && J(his(TEST_USER)) === J([]),
        "A4 on an order their album is filed with its line by their own road and their delete takes every photo of it; a practice account's stands in its fixture, filed nowhere, "
        + "and his is refused there: " + J([osay.http, oLine, oStored, oCut.http, oAfter, xs.http, xl, xHis]));
      /* 5: his. On their chat, sent again under its request id; their page reads each and opens its own wrap; words beside it refused; his delete */
      const oA = [await sealOut(readers), await sealOut(readers), await sealOut(readers)], oids = await Promise.all(oA.map((s) => slipId(s.ct))), R1 = R();
      const h = await owner("/all/maker/threads/" + U1, { rid: R1, photos: oA }), h2 = await owner("/all/maker/threads/" + U1, { rid: R1, photos: oA });
      const hLines = ((h2.thread && h2.thread.msgs) || []).filter((m) => m.by === "desk" && m.pics), hStored = his(U1);
      const hWords = await owner("/all/maker/threads/" + U1, { rid: R(), photos: oA, message: "Here." });
      const got = await Promise.all(oids.map((id) => me("/pics/" + id))), opened = await Promise.all(got.map((g) => (g.photo ? openOut(phone.privateKey, phoneKid, g.photo) : null)));
      const hRead = await Promise.all(oids.map((id) => owner("/all/maker/opics/" + U1 + "/" + id)));
      const hCut = await owner("/all/maker/threads/" + U1, { rid: R(), del: "d:" + (hLines[0] && hLines[0].at) }), hAfter = his(U1);
      ok(h.http === 200 && h2.http === 200 && J(hLines.map((m) => [m.text, m.pics])) === J([["3 photos", oids]]) && J(hStored) === J(oids.map((id) => opicKey(U1, id)).sort())
        && J(theirs(U1)) === J([]) && hWords.http === 400 && got.every((g, i) => g.http === 200 && J(g.photo) === J(oA[i])) && opened.every(isJpeg)
        && hRead.every((r, i) => r.http === 200 && J(r.photo) === J(oA[i])) && hCut.http === 200 && J(hAfter) === J([]),
        "A5 his album on their chat lands once under its request id as one line saying how many, each photo filed apart from theirs; words beside it are refused; their page reads "
        + "each and opens its own wrap, Salt Admin reads each, and his delete takes them all: " + J([h.http, h2.http, hLines, hStored, hWords.http, got.map((g) => g.http), hRead.map((r) => r.http), hCut.http, hAfter]));
      /* on an order: by the order's move, once under its request id; the store refusing one answers 503 and the retry files them all, one line */
      const oB = [await sealOut(readers), await sealOut(readers)], oidsB = await Promise.all(oB.map((s) => slipId(s.ct))), R2 = R();
      store.refuse = (k) => k === opicKey(U1, oidsB[1]);
      const m1 = await owner("/all/maker/orders/" + oid + "/move", { rid: R2, photos: oB }), mPart = his(U1);
      const m2 = await owner("/all/maker/orders/" + oid + "/move", { rid: R2, photos: oB }), mAll = his(U1);
      const m3 = await owner("/all/maker/orders/" + oid + "/move", { rid: R2, photos: oB.slice().reverse() });
      const mLines = ((m2.order && m2.order.msgs) || []).filter((m) => m.by === "desk" && m.pics);
      const mCut = await owner("/all/maker/orders/" + oid + "/move", { rid: R(), del: "d:" + (mLines[0] && mLines[0].at) }), mAfter = his(U1);
      ok(m1.http === 503 && m1.error === "The photo could not be filed just now." && J(mPart) === J([opicKey(U1, oidsB[0])]) && m2.http === 200
        && J(mAll) === J(oidsB.map((id) => opicKey(U1, id)).sort()) && J(mLines.map((m) => [m.text, m.pics])) === J([["2 photos", oidsB]]) && m3.http === 409
        && mCut.http === 200 && J(mAfter) === J([]),
        "A5 on an order his album goes by the order's move: the store refusing one answers 503, the retry under the same request id files them all as one line, the same photos "
        + "in another order are refused under it, and his delete takes them: " + J([m1.http, m1.error, mPart, m2.http, mAll, mLines, m3.http, mCut.http, mAfter]));
    } finally { globalThis.fetch = originalFetch; harness.db.close(); }
  }

  /* ---------------- B. Salt Counter ---------------- */
  {
    const P = await import("../stmt/page.js");
    const { JSDOM } = await import("jsdom");
    const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await sleep(15); return !!f(); };
    const settle = () => sleep(150);
    const answer = (status, j) => ({ ok: status < 300, status, json: async () => j });
    const u = U1, pass = "fixture-pass-ca", ck = await C.contentKey("test-secret", u);
    const prices = { at: new Date().toISOString(), week: { monday: "2026-12-14", label: "14 to 20 Dec 2026" }, soon: [], products: [{ product: "salt", unit: "unit", basis: "yours", rate: 10, orders: 1, sizes: [{ q: 1, price: 10 }] }] };
    const opened = { ok: true, assoc: false, wrap: await C.wrapKey(pass, ck), session: "sess-ca-abcdefghij", env: await C.encryptWith(ck, J({ statements: [] })), prices: await C.encryptWith(ck, J(prices)) };
    const A = ago(3600), B = ago(1800), OLD = ago(1700), H1 = ago(1500), H2 = ago(1400), TA = ago(2000), TH1 = ago(1000);
    const [I1, I2, I3, I4, I5, I6, I7, X1, X2] = ["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((c) => c.repeat(32));
    /* this phone's photo key, made before, so his photos sealed to it open here */
    const known = await webcrypto.subtle.generateKey(E, false, ["deriveBits"]), knownPub = await pubOf(known), knownKid = await kidOf(knownPub.x, knownPub.y);
    const other = await webcrypto.subtle.generateKey(E, true, ["deriveBits"]), otherPub = await pubOf(other), otherKid = await kidOf(otherPub.x, otherPub.y);
    const idb = fakeIdb(); await new Promise((res) => { const qq = idb.open("salt-photo-keys", 1); qq.onupgradeneeded = () => qq.result.createObjectStore("keys"); qq.onsuccess = res; });
    idb.dbs.get("salt-photo-keys").stores.get("keys").set(u, { priv: known.privateKey, x: knownPub.x, y: knownPub.y, kid: knownKid, filed: Date.now() });
    const toMe = [{ kid: knownKid, ...knownPub }, { kid: "his", ...hisPub }], toOther = [{ kid: otherKid, ...otherPub }, { kid: "his", ...hisPub }];
    const sealed = { [I1]: await sealOut(toMe), [I3]: await sealOut(toMe), [I4]: await sealOut(toOther), [I5]: await sealOut(toOther), [I6]: await sealOut(toMe), [I7]: await sealOut(toMe) };
    const O = { id: "20261221100000-ca02", product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, paid: 0, moved: 0, mode: "collect", status: "acknowledged",
      at: A, history: [{ at: A, status: "placed", by: "customer" }, { at: A, status: "acknowledged", by: "desk" }], seen: { customer: H2, desk: OLD },
      msgs: [{ at: A, by: "customer", text: "Placed with this note." }, { at: B, by: "desk", text: "Yes, after two." }, { at: OLD, by: "customer", text: "2 photos", pics: [X1, X2] },
        { at: H1, by: "desk", text: "3 photos", pics: [I1, I2, I3] }, { at: H2, by: "desk", text: "2 photos", pics: [I4, I5] }] };
    const TH = { at: TA, msgs: [{ at: TA, by: "customer", text: "Is it the blue sack?" }, { at: TH1, by: "desk", text: "2 photos", pics: [I6, I7] }], seen: { customer: TH1 } };
    const posts = [], s = { picReads: {} };
    const land = async (doc, body) => {
      const at = new Date().toISOString();
      doc.msgs.push(body.photos ? { at, by: "customer", text: body.photos.length + " photos", pics: await Promise.all(body.photos.map((x) => slipId(x.ct))) } : { at, by: "customer", text: body.text });
    };
    const dom = new JSDOM(P.landingPage(u, "nce", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
      try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
      if (!win.TextEncoder) win.TextEncoder = TextEncoder;
      win.indexedDB = idb;
      win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
      win.Element.prototype.getClientRects = function () { for (let e = this; e; e = e.parentElement) if (e.hidden) return []; return [{ top: 0, left: 0, right: 1, bottom: 1, width: 1, height: 1 }]; };
      Object.defineProperty(win.navigator, "clipboard", { configurable: true, value: { writeText: async () => {} } });
      /* jsdom has no canvas or image: a picture 3,200 by 1,800 drawn as a JPEG of a few bytes, its small copy a data: picture naming its size */
      win.HTMLCanvasElement.prototype.getContext = function () { return { drawImage() {} }; };
      win.HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new win.Blob([JPEG], { type: "image/jpeg" })); };
      win.HTMLCanvasElement.prototype.toDataURL = function () { return "data:image/jpeg;base64,/9j/" + this.width + "x" + this.height; };
      win.Image = class { set src(v) { this._s = v; setTimeout(() => this.onload && this.onload(), 0); } get src() { return this._s; } get naturalWidth() { return 3200; } get naturalHeight() { return 1800; } };
      win.fetch = async (path, init) => {
        const r = String(path), m = (init && init.method) || "GET", body = init && init.body ? JSON.parse(init.body) : null;
        if (r === "/open" || r === "/account") return answer(200, opened);
        if (r === "/slip/key") return answer(200, { ok: true, key: slipPub });
        if (r === "/orders" && m === "GET") return answer(200, { ok: true, orders: [copy(O)], claims: [] });
        if (r === "/thread" && m === "GET") return answer(200, { ok: true, thread: copy(TH) });
        if (r === "/photo/key" && m === "POST") return answer(200, { ok: true, kid: knownKid });
        const pm = r.match(/^\/pics\/([0-9a-f]{32})$/);
        if (pm && m === "GET") { const id = pm[1]; s.picReads[id] = (s.picReads[id] || 0) + 1;
          return sealed[id] ? answer(200, { ok: true, photo: sealed[id] }) : answer(404, { ok: false, code: "photoGone", error: "that photo is no longer kept" }); }
        const om = r.match(/^\/orders\/([^/]+)\/([a-z]+)$/);
        if (m === "POST" && om) { posts.push({ r, body }); if (om[2] === "say") await land(O, body); return answer(200, { ok: true, order: copy(O) }); }
        if (r === "/thread" && m === "POST") { posts.push({ r, body }); if (!body.seen) await land(TH, body); return answer(200, { ok: true, thread: copy(TH) }); }
        return answer(404, { ok: false });
      };
    } });
    const w = dom.window, d = w.document;
    try {
      d.getElementById("un").value = u; d.getElementById("pw").value = pass;
      d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => d.querySelector("#pPrices .pmark"));
      d.querySelector('button[data-t="order"]').click();
      await until(() => d.querySelector('#pOrder [data-row="' + O.id + '"]'));
      d.querySelector('#pOrder [data-row="' + O.id + '"]').click();
      const scr = () => d.querySelector('#pOrder .oscreen[data-order="' + O.id + '"]');
      await until(() => scr() && scr().querySelector('[data-part="thread"] .amb-msg')); await settle();
      const say = () => scr().querySelector("input[data-say]"), ref = () => scr().querySelector(".osay .amb-compose__ref"), refPics = () => q(ref(), ":scope > .amb-compose__ref-pics");
      const add = () => scr().querySelector('[data-pic-add="' + O.id + '"]'), file = () => scr().querySelector('[data-pic-file="' + O.id + '"]');
      const said = () => posts.filter((x) => /\/say$/.test(x.r) || (x.r === "/thread" && !x.body.seen));
      const files = (k) => Array.from({ length: k }, (_, i) => new w.File([JPEG], "photo-" + (i + 1) + ".jpg", { type: "image/jpeg" }));
      const choose = (inp, k) => { if (!inp) return; Object.defineProperty(inp, "files", { configurable: true, value: files(k) }); inp.dispatchEvent(new w.Event("change", { bubbles: true })); };
      const li = (at) => { const b = scr().querySelector('[data-line="' + at + '"]'); return b ? b.closest("li.amb-msg") : null; };
      const albumOf = (l) => q(l, ".amb-msg__text > .amb-msg__pics"), cells = (l) => qa(albumOf(l), ":scope > .amb-msg__pic");
      const cellOf = (c) => (c.tagName === "IMG" ? ["img", c.alt] : ["none", t(c), useOf(c), t(q(c, ".amb-vh"))]);
      const noneOf = (l) => { const z = q(l, ".amb-msg__text > .amb-msg__pic--none"); return z ? [t(z), useOf(z)] : null; };
      /* 6 */
      await until(() => add());
      const multi = [file() && file().multiple, d.getElementById("thPicIn").multiple];
      choose(file(), 3);
      await until(() => refPics() && refPics().children.length === 3);
      const ready6 = [!!refPics() && ref().firstElementChild === refPics(), qa(refPics(), ":scope > img.amb-compose__ref-pic").map((im) => im.alt), t(q(ref(), ".amb-compose__ref-text")),
        ref() && ref().lastElementChild.getAttribute("aria-label"), said().length];
      const x6 = ref() && ref().lastElementChild; if (x6) x6.click(); await until(() => !ref());
      const gone6 = !ref();
      choose(file(), 12);
      await until(() => refPics() && refPics().children.length === 10); await settle();
      const ten6 = [refPics() && refPics().children.length, t(scr().querySelector("[data-said]")), t(q(ref(), ".amb-compose__ref-text b"))];
      if (ref()) ref().lastElementChild.click(); await until(() => !ref());
      ok(J(multi) === J([true, true]) && J(ready6) === J([true, ["Photo 1 of 3", "Photo 2 of 3", "Photo 3 of 3"], "3 photos ready to send, sealed so only we can open them", "Remove the photos", 0])
        && gone6 && J(ten6) === J([10, "Up to 10 photos go at once: the first 10 are ready.", "10 photos"]),
        "B6 several chosen stand ready as a row first in the reply line, each named which of how many, the words saying how many, with Remove the photos; more than ten keeps "
        + "the first ten and says so: " + J([multi, ready6, gone6, ten6]));
      /* 7 */
      choose(file(), 3); await until(() => refPics() && refPics().children.length === 3);
      say().value = "And the gate."; say().dispatchEvent(new w.Event("input", { bubbles: true }));
      say().form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      const mineLi = () => qa(scr(), '[data-part="thread"] li.amb-msg').find((l) => qa(albumOf(l), "img.amb-msg__pic").length === 3 && /^Your photo/.test(qa(albumOf(l), "img")[0].alt));
      await until(() => said().length === 2 && mineLi()); await settle();
      const p0 = said()[0], p1 = said()[1], ph = (p0 && p0.body.photos) || [];
      const opens = await Promise.all(ph.map((x) => unseal(slipKeys.privateKey, x, "salt-photo v1"))), asSlip = ph[0] ? await unseal(slipKeys.privateKey, ph[0], "salt-slip v1") : "none";
      const m7 = mineLi(), alts7 = cells(m7).map((c) => c.alt);
      const sent7 = [p0 && p0.r, p0 && Object.keys(p0.body).sort().join(","), ph.length, opens.every(isJpeg), asSlip, p1 && Object.keys(p1.body).sort().join(","), p1 && p1.body.text, say().value, !!ref()];
      const acts7 = actsOf(m7, "data-line-act");
      const v7 = q(m7, '[data-line-act="view"]'); if (v7) v7.click(); await settle();
      const sh = d.getElementById("picSheet"), x7 = q(sh, ".amb-sheet__head button.amb-circle");
      const sheet7 = [!!sh && sh.tagName, t(q(sh, ".amb-sheet__title")), qa(sh, ".amb-sheet__body > img.amb-sheet__pic").map((im) => im.alt), x7 && x7.getAttribute("aria-label")];
      if (x7) x7.click(); await settle();
      const old7 = li("c:" + OLD), oldNone = noneOf(old7), oldActs = actsOf(old7, "data-line-act");
      ok(J(sent7) === J(["/orders/" + O.id + "/say", "photos,rid", 3, true, null, "rid,text", "And the gate.", "", false])
        && alts7.length === 3 && alts7.every((a, i) => a.startsWith("Your photo " + (i + 1) + " of 3") && CLOCK.test(a)) && J(acts7) === J(["reply", "view", "del"])
        && J(sheet7) === J(["DIALOG", "Your photos", alts7, "Close the photos"]) && !d.getElementById("picSheet")
        && J(oldNone) === J(["2 photos sent", "#amb-image"]) && J(oldActs) === J(["reply"]),
        "B7 Send sends one line with every photo sealed under 'salt-photo v1' (never as a slip), then the words; the line is an album, each photo saying whose, which and when, "
        + "with Reply, View and Delete and no Copy or Edit; View opens them all in one sheet; an album this visit did not send says how many were sent: " + J([sent7, alts7, acts7, sheet7, oldNone, oldActs]));
      /* 8: his albums. One sealed to this phone with a photo gone; one sealed to another phone; on their messages */
      const h1 = () => li("d:" + H1), h2 = () => li("d:" + H2);
      await until(() => cells(h1()).length === 3 && cells(h1())[0].tagName === "IMG" && cells(h1())[2].tagName === "IMG" && noneOf(h2())); await settle();
      const c8 = cells(h1()).map(cellOf), acts8 = actsOf(h1(), "data-line-act"), other8 = [noneOf(h2()), actsOf(h2(), "data-line-act")];
      const v8 = q(h1(), '[data-line-act="view"]'); if (v8) v8.click(); await settle();
      const sh8 = d.getElementById("picSheet"), sheet8 = [t(q(sh8, ".amb-sheet__title")), qa(sh8, ".amb-sheet__body > img.amb-sheet__pic").map((im) => im.alt)];
      const x8 = q(sh8, ".amb-sheet__head button.amb-circle"); if (x8) x8.click(); await settle();
      const reads8 = [s.picReads[I1], s.picReads[I2], s.picReads[I3]];
      /* an album of his draws once its photos have all opened, never a cell still Opening beside one open */
      const thLog = d.getElementById("thLog"), halves = [];
      const mo = thLog ? new d.defaultView.MutationObserver((recs) => recs.forEach((r) => [...r.addedNodes].forEach((n) => {
        if (!n.querySelectorAll) return;
        [...(n.matches(".amb-msg__pics") ? [n] : []), ...n.querySelectorAll(".amb-msg__pics")].forEach((g) => { if (g.querySelector(".amb-msg__pic--none")) halves.push(t(g)); });
      }))) : null;
      if (mo) mo.observe(thLog, { childList: true, subtree: true });
      d.querySelector('[data-thread="1"]').click();
      await until(() => !d.getElementById("thSheet").hidden && qa(thLog, ".amb-msg__pics > img.amb-msg__pic").length === 2); await settle();
      if (mo) mo.disconnect();
      const th8 = qa(thLog, ".amb-msg__pics > img.amb-msg__pic").map((im) => im.alt);
      ok(c8.length === 3 && c8[0][0] === "img" && c8[0][1].startsWith("Our photo 1 of 3") && CLOCK.test(c8[0][1]) && J(c8[1]) === J(["none", "Photo 2 of 3, Gone", "#amb-image", "Photo 2 of 3,"])
        && c8[2][0] === "img" && c8[2][1].startsWith("Our photo 3 of 3") && J(acts8) === J(["reply", "view", "again"])
        && J(other8) === J([["2 photos sent to another phone", "#amb-lock"], ["reply"]]) && J(sheet8) === J(["3 photos from us", [c8[0][1], c8[2][1]]])
        && J(reads8) === J([1, 1, 1]) && th8.length === 2 && th8.every((a, i) => a.startsWith("Our photo " + (i + 1) + " of 2")) && !!mo && J(halves) === J([]),
        "B8 his album opens photo by photo on this phone, a cell for one gone saying which and Gone, with Reply, View and Open again; View opens the open ones in one sheet; one sealed "
        + "to another phone says so beside the lock; on their messages the same, drawn once when both have opened: " + J([c8, acts8, other8, sheet8, reads8, th8, halves]));
      /* 8b: their messages: several chosen go as one line on its own road */
      const thPicIn = d.getElementById("thPicIn"), thRef = d.getElementById("thRef");
      await until(() => !d.getElementById("thPic").hidden);
      choose(thPicIn, 2);
      await until(() => !thRef.hidden && qa(thRef, ":scope > .amb-compose__ref-pics > img").length === 2);
      const ready8 = [thRef.firstElementChild && thRef.firstElementChild.className, t(d.getElementById("thRefT")), d.getElementById("thRefX").getAttribute("aria-label")];
      const n8 = said().length;
      d.getElementById("thForm").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => said().length === n8 + 1 && qa(thLog, ".amb-msg__pics > img.amb-msg__pic").length === 4); await settle();
      const tp = said()[n8], tOpen = tp && tp.body.photos ? await Promise.all(tp.body.photos.map((x) => unseal(slipKeys.privateKey, x, "salt-photo v1"))) : [];
      ok(J(ready8) === J(["amb-compose__ref-pics", "2 photos ready to send, sealed so only we can open them", "Remove the photos"]) && !!tp && tp.r === "/thread"
        && J(Object.keys(tp.body).sort()) === J(["photos", "rid"]) && tOpen.length === 2 && tOpen.every(isJpeg) && thRef.hidden,
        "B8 their messages: several chosen stand ready as a row and go as one line, every photo sealed, on its own road: " + J([ready8, tp && Object.keys(tp.body), tOpen.length]));
    } finally { w.close(); }
  }

  /* ---------------- C. Salt Admin ---------------- */
  {
    const fix = await slipFixture();
    const base = await webcrypto.subtle.importKey("raw", new TextEncoder().encode(fix.pass), "PBKDF2", false, ["deriveKey"]);
    const env0 = fix.envelope, aes = await webcrypto.subtle.deriveKey({ name: "PBKDF2", salt: Buffer.from(env0.salt, "base64"), iterations: 150000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const slipJwk = JSON.parse(new TextDecoder().decode(await webcrypto.subtle.decrypt({ name: "AES-GCM", iv: Buffer.from(env0.iv, "base64") }, aes, Buffer.from(env0.ct, "base64"))));
    const slipPriv = await webcrypto.subtle.importKey("jwk", slipJwk, E, false, ["deriveBits"]);
    const T1 = ago(900), T2 = ago(600), T3 = ago(300), [ID1, ID2, ID3, HS1, HS2] = ["1", "2", "3", "8", "9"].map((c) => c.repeat(32));
    const toBoth = [{ kid: phoneKid, ...phonePub }, { kid: "his", x: fix.pub.x, y: fix.pub.y }];
    const got = { [ID1]: await seal(fix.pub), [ID3]: await seal(fix.pub) }, hisGot = { [HS1]: await sealOut(toBoth), [HS2]: await sealOut(toBoth) };
    const threads = [{ u: U1, quiet: null, msgs: [{ by: "customer", at: T1, text: "3 photos", pics: [ID1, ID2, ID3] }, { by: "desk", at: T2, text: "2 photos", pics: [HS1, HS2] },
      { by: "customer", at: T3, text: "Is it the blue sack?" }] }];
    const st = { refuse: false };
    const p = await richOwnerPage({ pageWork, slip: true, threads: () => ({ ok: true, threads: copy(threads) }),
      before: (w) => {
        w.HTMLCanvasElement.prototype.getContext = function () { return { drawImage() {} }; };
        w.HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new w.Blob([JPEG], { type: "image/jpeg" })); };
        w.Image = class { set src(v) { this._s = v; Promise.resolve().then(() => this.onload && this.onload()); } get src() { return this._s; } get naturalWidth() { return 3200; } get naturalHeight() { return 1800; } };
      },
      extra: (route, body) => {
        if (route === "/all/maker/slip/key") return { ok: true, key: fix.pub };
        if (route === "/all/maker/pkeys/" + U1) return { ok: true, keys: [{ kid: phoneKid, x: phonePub.x, y: phonePub.y, at: T1 }] };
        const pm = route.match(/^\/all\/maker\/pics\/[^/]+\/([0-9a-f]{32})$/);
        if (pm) return got[pm[1]] ? { ok: true, photo: got[pm[1]] } : { refuse: "that photo is not kept", status: 404 };
        const hm = route.match(/^\/all\/maker\/opics\/[^/]+\/([0-9a-f]{32})$/);
        if (hm) return hisGot[hm[1]] ? { ok: true, photo: hisGot[hm[1]] } : { refuse: "that photo is not kept", status: 404 };
        if (body && body.photos && st.refuse) return { refuse: "the photo could not be read; add it again", status: 400 };
        return undefined;
      } });
    try {
      const d = p.d, w = p.w;
      const until = async (f, n = 200) => { for (let i = 0; i < n && !f(); i++) { await p.work.quiet(); await sleep(5); } return !!f(); };
      const click = async (e) => { if (e) e.click(); await p.work.quiet(); };
      await p.work.quiet();
      enter(d, "customers", "messages"); await p.work.quiet(); await p.work.quiet();
      await click(d.querySelector('#makerChatList [data-thread="' + U1 + '"] .amb-row__main')); await p.work.quiet();
      const li = (lid) => { const b = d.querySelector('#makerChatLines [data-line="' + lid + '"]'); return b ? b.closest("li.amb-msg") : null; };
      const theirLi = () => li("c:" + T1), hisLi = () => li("d:" + T2);
      const albumOf = (l) => q(l, ".amb-msg__text > .amb-msg__pics"), cells = (l) => qa(albumOf(l), ":scope > .amb-msg__pic");
      const cellOf = (c) => (c.tagName === "IMG" ? ["img", c.alt, /^blob:fixture-\d+$/.test(String(c.getAttribute("src")))] : ["none", t(c), useOf(c)]);
      const noneOf = (l) => { const z = q(l, ".amb-msg__text > .amb-msg__pic--none"); return z ? [t(z), useOf(z)] : null; };
      const reads = (kind, id) => p.wire.filter((x) => x.startsWith("/all/maker/" + kind + "/" + U1 + "/" + id + " ")).length;
      /* 9 */
      const sealed9 = [noneOf(theirLi()), actsOf(theirLi(), "data-act"), noneOf(hisLi()), actsOf(hisLi(), "data-act"), !q(theirLi(), "img"),
        [ID1, ID2, ID3].map((id) => reads("pics", id)).concat([HS1, HS2].map((id) => reads("opics", id)))];
      await click(q(theirLi(), '[data-act="chat.photo-unlock"]'));
      const f = d.querySelector('[data-act="vault.passphrase"]'); if (f) f.value = p.slipPass;
      await click(d.querySelector('[data-act="vault.open"]')); await p.work.quiet(); await p.work.quiet();
      await until(() => cells(theirLi()).length === 3 && cells(hisLi()).length === 2 && cells(hisLi()).every((c) => c.tagName === "IMG"));
      const c9 = cells(theirLi()).map(cellOf), acts9 = actsOf(theirLi(), "data-act"), h9 = cells(hisLi()).map(cellOf);
      const reads9 = [ID1, ID2, ID3].map((id) => reads("pics", id)).concat([HS1, HS2].map((id) => reads("opics", id)));
      await click(q(theirLi(), '[data-act="chat.photo-view"]'));
      const sh = d.getElementById("chatPicSheet"), sheet9 = [!!sh && sh.tagName, t(q(sh, ".amb-sheet__title")), qa(sh, ".amb-sheet__body > img.amb-sheet__pic").map((im) => im.alt)];
      await click(q(sh, '[data-act="chat.photo-close"]'));
      await click(q(hisLi(), '[data-act="chat.photo-view"]'));
      const shH = d.getElementById("chatPicSheet"), sheetH = [t(q(shH, ".amb-sheet__title")), qa(shH, ".amb-sheet__body > img.amb-sheet__pic").length];
      await click(q(shH, '[data-act="chat.photo-close"]'));
      ok(J(sealed9) === J([["3 photos. Unlock to see them.", "#amb-lock"], ["chat.line-reply", "chat.photo-unlock"], ["2 photos. Unlock to see them.", "#amb-lock"],
        ["chat.line-reply", "chat.photo-unlock", "chat.line-delete"], true, [0, 0, 0, 0, 0]])
        && c9.length === 3 && c9[0][0] === "img" && c9[0][1].startsWith("Photo 1 of 3 from CX1-ZED") && CLOCK.test(c9[0][1]) && c9[0][2] && J(c9[1]) === J(["none", "Photo 2 of 3, Gone", "#amb-image"])
        && c9[2][0] === "img" && c9[2][1].startsWith("Photo 3 of 3 from CX1-ZED") && J(acts9) === J(["chat.line-reply", "chat.photo-view"])
        && h9.length === 2 && h9.every((c, i) => c[0] === "img" && c[1].startsWith("Your photo " + (i + 1) + " of 2") && c[2]) && J(reads9) === J([1, 1, 1, 1, 1])
        && J(sheet9) === J(["DIALOG", "Photos from CX1-ZED", [c9[0][1], c9[2][1]]]) && J(sheetH) === J(["Your photos", 2]) && !d.getElementById("chatPicSheet"),
        "C9 sealed, an album says how many and Unlock to see them, with Reply and Unlock, nothing read; unlocked each photo is read once and drawn in a grid saying whose, which and when, "
        + "a cell for one gone, with View opening the open ones in one sheet; his own opens by his wrap: " + J([sealed9, c9, acts9, h9, reads9, sheet9, sheetH]));
      /* 10 */
      const pane = () => d.getElementById("makerChatOpen"), box = () => pane().querySelector("form.amb-compose textarea"), status = () => t(pane().querySelector('p.msg[role="status"]'));
      const add = () => pane().querySelector("form.amb-compose > .amb-menu-at > button.amb-compose__add"), file = () => pane().querySelector('form.amb-compose > input[type="file"]');
      const refLine = () => pane().querySelector("form.amb-compose > .amb-compose__ref"), refPics = () => q(refLine(), ":scope > .amb-compose__ref-pics");
      const choose = async (k) => { const inp = file(); Object.defineProperty(inp, "files", { configurable: true, value: Array.from({ length: k }, (_, i) => new w.File([JPEG], "p" + i + ".jpg", { type: "image/jpeg" })) });
        inp.dispatchEvent(new w.Event("change", { bubbles: true })); await until(() => !!refPics() && refPics().children.length === Math.min(k, 10)); };
      const route = "/all/maker/threads/" + U1, sent = () => p.posts.filter((x) => x.route === route);
      await until(() => add() && !add().hidden);
      const multi10 = !!file() && file().multiple;
      await choose(3);
      const ready10 = [!refLine().hidden, refLine().firstElementChild === refPics(), qa(refPics(), ":scope > img.amb-compose__ref-pic").map((im) => im.alt),
        qa(refPics(), "img").every((im) => /^blob:fixture-\d+$/.test(String(im.getAttribute("src")))), t(q(refLine(), ".amb-compose__ref-text")),
        q(refLine(), 'button[data-act="chat.re-cancel"]').getAttribute("aria-label")];
      box().value = "Here they are."; box().dispatchEvent(new w.Event("input", { bubbles: true }));
      const n10 = sent().length;
      await click(pane().querySelector('[data-act="chat.send"]'));
      await until(() => sent().length === n10 + 2);
      const two = sent().slice(n10), phs = (two[0] && two[0].body.photos) || [];
      const forPhone = await Promise.all(phs.map((x) => openOut(phone.privateKey, phoneKid, x))), forHim = await Promise.all(phs.map((x) => openOut(slipPriv, "his", x)));
      const sent10 = [two.map((x) => Object.keys(x.body).sort().join(",")), phs.length, phs.every((x) => x.v === 2 && photoOutShape(x) && J(x.to.map((e) => e.kid)) === J([phoneKid, "his"])),
        forPhone.every(isJpeg), forHim.every(isJpeg), new Set(phs.map((x) => x.ct)).size, two[1] && two[1].body.message, refLine().hidden, box().value];
      ok(multi10 && J(ready10) === J([true, true, ["Photo 1 of 3", "Photo 2 of 3", "Photo 3 of 3"], true, "3 photos ready to send, sealed so only they and you can open them", "Remove the photos"])
        && J(sent10) === J([["photos,rid", "message,rid"], 3, true, true, true, 3, "Here they are.", true, ""]),
        "C10 several chosen stand ready as a row first in the reply line, each named which of how many, the words saying how many; Send sends one line, each photo sealed once "
        + "with its key wrapped for their phone and for him, then the words: " + J([multi10, ready10, sent10]));
      /* a refusal keeps them ready under the same request id and the words in the box; more than ten keeps the first ten and says so; on an order, the order's move */
      st.refuse = true;
      await choose(2);
      box().value = "Kept words."; box().dispatchEvent(new w.Event("input", { bubbles: true }));
      const n10b = sent().length;
      await click(pane().querySelector('[data-act="chat.send"]')); await until(() => sent().length === n10b + 1); await p.work.quiet();
      const first = sent()[n10b], refused10 = [sent().length - n10b, !!refPics() && refPics().children.length, box().value, /The photos are kept; send them again\.$/.test(status())];
      st.refuse = false;
      await click(pane().querySelector('[data-act="chat.send"]')); await until(() => sent().length === n10b + 3);
      const again = sent().slice(n10b + 1);
      const againOk = !!first && J(again.map((x) => Object.keys(x.body).sort().join(","))) === J(["photos,rid", "message,rid"]) && again[0].body.rid === first.body.rid
        && J(again[0].body.photos) === J(first.body.photos) && again[1].body.message === "Kept words." && !refPics();
      await choose(11); await p.work.quiet();
      const eleven = [refPics() && refPics().children.length, status(), t(q(refLine(), ".amb-compose__ref-text b"))];
      await click(q(refLine(), 'button[data-act="chat.re-cancel"]'));
      const pickTo = async (k) => { await click(pane().querySelector('[data-act="chat.to"]')); await click(pane().querySelector('#chatToMenu > [data-act="chat.to-pick"][data-key="' + k + '"]')); };
      await pickTo("ord-a1");
      await until(() => add() && !add().hidden);
      await choose(2);
      const nm = p.posts.length;
      await click(pane().querySelector('[data-act="order.reply"]')); await until(() => p.posts.slice(nm).some((x) => /\/move$/.test(x.route)));
      const mv = p.posts.slice(nm).filter((x) => /\/move$/.test(x.route));
      ok(J(refused10) === J([1, 2, "Kept words.", true]) && againOk && J(eleven) === J([10, "Up to 10 photos go at once: the first 10 are ready.", "10 photos ready to send"])
        && mv.length === 1 && mv[0].route === "/all/maker/orders/ord-a1/move" && J(Object.keys(mv[0].body).sort()) === J(["photos", "rid"]) && mv[0].body.photos.length === 2
        && mv[0].body.photos.every((x) => x.v === 2) && !refPics(),
        "C10 a refusal keeps the photos ready and the words in the box, and Send again sends them under the same request id, then the words; more than ten keeps the first ten "
        + "and says so; on an order they go alone by the order's move: " + J([refused10, again.map((x) => Object.keys(x.body)), eleven, mv.map((x) => [x.route, Object.keys(x.body)])]));
    } finally { p.w.close(); }
  }
}
