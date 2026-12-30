/* test/chat-photo.mjs: CHAT STEP 3 (his pick "Customers to you first" on the chat plan's step 3, /mnt/project-files/chat-step3/plan.md in the
 * project): a photo from a customer, sealed on their phone to his slip key, kept 30 days, opened on Salt Admin after the one unlock (Ambient 0.7.62's
 * photo parts). Each check is red under its own mutation (test/chat-photo.mutations.json). Every code, name and word is invented.
 *  A. the book and the site
 *   1  their say with a photo's id is a line of its own whose words are Photo, carrying the id, on an order and on their messages; words beside it, an
 *      id of another shape, a photo beside a seen, and a photo from his side beside words or a request id the book did not take off are refused (his
 *      photo alone on their chat is chat step 4's, test/chat-photo-out.mjs)
 *   2  their page is handed the id; a quote of a photo line says Photo; a photo line is never edited, and its delete names the id
 *   3  takePhoto swaps the sealed photo for its id (the first 16 bytes of its ciphertext's SHA-256), refuses words beside it, a body naming an id itself,
 *      a shape that is no seal and one over the bound; the photo is filed 30 days under pic:<u>:<id> only once the line names it, read back as filed,
 *      and deleted
 *   4  the whole road: their photo on their messages and on an order is filed with its line, a refused line files nothing, Salt Admin reads it as
 *      filed, their delete inside its minutes takes it with it once no line names it, his roads refuse one, and a practice account's is filed nowhere
 *  B. Salt Counter
 *   5  with his key filed, the circle that adds a photo stands straight before the field, in an order and on their messages, and never while an edit
 *      is open; with no key there is none
 *   6  a picture chosen stands ready first in the reply line, with the circle that removes it; Remove the photo lets it go, and so does a reply chosen
 *   7  Send sends the photo sealed on the phone under 'salt-photo v1' alone, under its own id, then the words typed with it as the next line; the line
 *      draws the small copy, says whose and when, and takes no Copy or Edit; a photo line this visit did not send says Photo sent
 *   8  a refusal puts back the words typed with it, never Photo, and the photo stands ready again, unless the photo itself was refused
 *   9  their messages: the same, on its own road
 *  C. Salt Admin
 *  10  sealed: Photo. Unlock to see it. beside the lock, with Reply and Unlock and no Copy, and nothing read
 *  11  unlocked: each photo read once and opened under 'salt-photo v1', drawn from a blob: URL saying who and when, View opening it large in a sheet;
 *      one not kept says so
 *  12  the lock shuts the sheet, lets every picture go and seals the line again */
import { webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import { decideCustomer, decideDesk, decideThread, decideLine, lineView, quoteOf, PIC_WORDS } from "../stmt/orders.js";
import { takePhoto, keepPhoto, dropPhoto, readPhoto, photoTooBig, picKey, PHOTO_TTL, PHOTO_MAX, PHOTO_BODY_MAX } from "../stmt/photo.js";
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
const tap = (el) => { if (el) el.click(); };
const actsOf = (li, attr) => (li ? [...li.querySelectorAll(".amb-msg__acts [" + attr + "]")].map((b) => b.getAttribute(attr)) : null);
const useOf = (el) => { const u = el && el.querySelector("use"); return u ? u.getAttribute("href") : null; };
const JPEG = new Uint8Array([255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 0, 1, 5, 5, 5, 255, 217]);
/* a photo sealed as their phone seals it (stmt/page.js picMake): an ephemeral pair, ECDH with his public half, HKDF under the info given, AES-GCM */
async function seal(pubJwk, bytes, info = "salt-photo v1") {
  const S = webcrypto.subtle, E = { name: "ECDH", namedCurve: "P-256" };
  const eph = await S.generateKey(E, true, ["deriveBits"]), pub = await S.importKey("jwk", { kty: pubJwk.kty, crv: pubJwk.crv, x: pubJwk.x, y: pubJwk.y }, E, false, []);
  const bits = await S.deriveBits({ name: "ECDH", public: pub }, eph.privateKey, 256), hk = await S.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
  const aes = await S.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: new TextEncoder().encode(info) }, hk, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const iv = webcrypto.getRandomValues(new Uint8Array(12)), ct = await S.encrypt({ name: "AES-GCM", iv }, aes, bytes);
  return { v: 1, epk: b64(await S.exportKey("raw", eph.publicKey)), iv: b64(iv), ct: b64(new Uint8Array(ct)) };
}
/* what his slip key opens of a seal, under the info given, or null */
async function unseal(priv, s, info) {
  try {
    const S = webcrypto.subtle, epk = await S.importKey("raw", Buffer.from(s.epk, "base64"), { name: "ECDH", namedCurve: "P-256" }, false, []);
    const bits = await S.deriveBits({ name: "ECDH", public: epk }, priv, 256), hk = await S.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
    const aes = await S.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: new TextEncoder().encode(info) }, hk, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    return new Uint8Array(await S.decrypt({ name: "AES-GCM", iv: Buffer.from(s.iv, "base64") }, aes, Buffer.from(s.ct, "base64")));
  } catch (e) { return null; }
}
class Store {
  values = new Map(); opts = new Map();
  async get(key, type) { const v = this.values.get(key) ?? null; return v === null || type !== "json" ? v : JSON.parse(v); }
  async put(key, value, o) { this.values.set(key, value); this.opts.set(key, o || null); }
  async delete(key) { this.values.delete(key); this.opts.delete(key); }
  async list({ prefix = "" } = {}) { return { keys: [...this.values.keys()].filter((n) => n.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; }
}

export async function run({ ok, pageWork }) {
  const keys = await webcrypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const pubJwk = await webcrypto.subtle.exportKey("jwk", keys.publicKey);
  const code = (x) => [x.status || 0, x.code || (x.ev ? "ev" : x.none ? "none" : x.error ? "error" : "?")];

  /* ---------------- A. the book and the site ---------------- */
  const ID = "0123456789abcdef0123456789abcdef";
  {
    const NOW = "2026-12-20T05:00:00.000Z", T = (min) => new Date(Date.parse(NOW) - min * 60e3).toISOString(), P0 = T(60), R = rid("cp-a");
    const order = { id: "20261220100000-cp01", u: U1, at: P0, status: "acknowledged", product: "salt", qty: 1, total: 100, delivery: 0, paid: 0, moved: 0, payments: [],
      history: [{ at: P0, status: "placed", by: "customer" }], msgs: [{ at: P0, by: "customer", text: "Placed with this note." }, { at: T(30), by: "desk", text: "Yes." }] };
    const th = { u: U1, at: T(30), msgs: [{ at: T(30), by: "desk", text: "Until five." }] };
    /* 1 */
    const s1 = decideCustomer(order, "say", { pic: ID, rid: R }, [order], NOW);
    const t1 = decideThread(th, { pic: ID, rid: R }, "customer", NOW, U1);
    const bad1 = [decideCustomer(order, "say", { pic: ID, text: "And this.", rid: R }, [order], NOW), decideCustomer(order, "say", { pic: "0123", rid: R }, [order], NOW),
      decideCustomer(order, "say", { pic: 5, rid: R }, [order], NOW), decideThread(th, { pic: ID, text: "And this.", rid: R }, "customer", NOW, U1),
      decideThread(th, { pic: ID.toUpperCase(), rid: R }, "customer", NOW, U1), decideThread(th, { seen: true, upto: "d:" + T(30), pic: ID }, "customer", NOW, U1),
      decideDesk(order, { message: "Here.", pic: ID, rid: R }, NOW), decideDesk(order, { pic: ID, rid: R }, NOW), decideThread(th, { message: "Here.", pic: ID, rid: R }, "desk", NOW, U1),
      decideThread(th, { pic: ID, rid: R }, "desk", NOW, U1), decideCustomer(order, "say", { pic: ID, re: "d:" + T(30), rid: R }, [order], NOW),
      decideThread(th, { pic: ID, re: "d:" + T(30), rid: R }, "customer", NOW, U1)].map(code);
    ok(!!s1.ev && J(s1.ev) === J({ kind: "say", at: NOW, by: "customer", text: "Photo", pic: ID }) && PIC_WORDS === "Photo"
      && !!t1.ev && J(t1.ev) === J({ kind: "tsay", at: NOW, by: "customer", text: "Photo", u: U1, pic: ID })
      && J(bad1) === J([[400, "photoAlone"], [400, "photoBad"], [400, "photoBad"], [400, "photoAlone"], [400, "photoBad"], [400, "error"], [400, "error"], [400, "error"], [400, "error"], [0, "ev"], [400, "photoAlone"], [400, "photoAlone"]]),
      "A1 their say with a photo's id is a line whose words are Photo carrying the id, on an order and on their messages; words or a quote beside it, an id of another shape, "
      + "a photo beside a seen and a photo of his beside words are refused (his alone is step 4's line): " + J([s1, t1, bad1]));
    /* 2 */
    const PL = { at: T(10), by: "customer", text: "Photo", pic: ID };
    const doc = Object.assign(copy(order), { msgs: order.msgs.concat([PL]) });
    const views = [lineView(PL), lineView(Object.assign({}, PL, { pic: "not-an-id" })), lineView(Object.assign({}, PL, { pic: ID.slice(1) }))];
    const quote = quoteOf(doc.msgs, "c:" + T(10));
    const ed = decideLine(doc, "edit", "c:" + T(10), { text: "A caption." }, "customer", NOW, false, P0);
    const del = decideLine(doc, "del", "c:" + T(10), {}, "customer", NOW, false, P0);
    const delWords = decideLine(Object.assign(copy(order), { msgs: order.msgs.concat([{ at: T(9), by: "customer", text: "Words." }]) }), "del", "c:" + T(9), {}, "customer", NOW, false, P0);
    const tdel = decideLine({ u: U1, msgs: [PL] }, "del", "c:" + T(10), {}, "customer", NOW, true, null);
    ok(J(views) === J([PL, { at: PL.at, by: "customer", text: "Photo" }, { at: PL.at, by: "customer", text: "Photo" }]) && !!quote && quote.text === "Photo"
      && J(code(ed)) === J([409, "picEdit"]) && !!del.ev && del.ev.pic === ID && del.ev.kind === "saycut" && !!delWords.ev && !("pic" in delWords.ev)
      && !!tdel.ev && tdel.ev.kind === "tcut" && tdel.ev.pic === ID,
      "A2 their page is handed a photo line's id (and nothing of another shape), a quote of it says Photo, it is never edited, and its delete names the id: " + J([views, quote, ed, del, tdel]));
    /* 3 */
    const sealed = await seal(pubJwk, JPEG), id = await slipId(sealed.ct);
    const took = await takePhoto({ photo: sealed, rid: R });
    const plain = await takePhoto({ text: "Just words.", rid: R }), none = await takePhoto({ photo: null, text: "Words.", rid: R });
    const bad3 = [await takePhoto({ photo: sealed, text: "And this.", rid: R }), await takePhoto({ photo: sealed, message: "And this.", rid: R }), await takePhoto({ pic: id, rid: R }),
      await takePhoto({ photo: Object.assign({}, sealed, { epk: "QQ==" }), rid: R }), await takePhoto({ photo: Object.assign({}, sealed, { ct: "A".repeat(PHOTO_MAX + 4) }), rid: R }),
      await takePhoto({ photo: "a photo", rid: R }), await takePhoto({ photo: sealed, re: "d:" + T(10), rid: R })].map(code);
    const reNone = await takePhoto({ photo: sealed, re: null, rid: R });
    const kv = new Store(), env = { STMT: kv, SIGNINS: signIns(kv) };
    const keptNone = await keepPhoto(env, U1, took.photo, null), afterNone = [...kv.values.keys()];
    const kept = await keepPhoto(env, U1, took.photo, id), read = await readPhoto(env, U1, id), opt = kv.opts.get(picKey(U1, id));
    const dropped = await dropPhoto(env, U1, id), gone = await readPhoto(env, U1, id);
    const tooBig = photoTooBig(new Request("https://counter.test/thread", { method: "POST", headers: { "content-length": String(PHOTO_BODY_MAX + 1) } }));
    const fits = photoTooBig(new Request("https://counter.test/thread", { method: "POST", headers: { "content-length": String(PHOTO_BODY_MAX) } }));
    ok(/^[0-9a-f]{32}$/.test(id) && !!took.photo && took.photo.id === id && J(took.body) === J({ rid: R, pic: id }) && J(JSON.parse(took.photo.value)) === J(sealed)
      && J(plain) === J({ body: { text: "Just words.", rid: R } }) && J(none) === J({ body: { text: "Words.", rid: R } })
      && J(bad3) === J([[400, "photoAlone"], [400, "photoAlone"], [400, "photoBad"], [400, "photoBad"], [413, "photoBig"], [400, "photoBad"], [400, "photoAlone"]])
      && !!reNone.photo && reNone.body.pic === id && keptNone === false && afterNone.length === 0 && kept === true && picKey(U1, id) === "pic:" + U1 + ":" + id && J(read) === J(sealed)
      && !!opt && opt.expirationTtl === 30 * 86400 && PHOTO_TTL === 30 * 86400 && dropped === true && gone === null && J(tooBig && code(tooBig)) === J([413, "photoBig"]) && fits === null,
      "A3 takePhoto swaps the sealed photo for its id, refuses words or a quote beside it, a body naming an id itself, another shape and one over the bound; it is filed 30 days "
      + "only once the line names it, read back as filed, and deleted: " + J([id, took.body, plain, none, bad3, keptNone, afterNone, kept, opt, dropped, gone, tooBig]));
  }

  /* 4: the whole road, as their phone and Salt Admin take it */
  {
    const store = new Store(), queue = new Store();
    const team = "chat-photo-fixture", audience = "chat-photo-audience", kid = "chat-photo-key";
    const signing = await webcrypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
    const publicKey = await webcrypto.subtle.exportKey("jwk", signing.publicKey);
    const pushSigning = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const env = { STMT: store, SIGNINS: signIns(store), ACCESS_TEAM: team, ACCESS_AUD: audience, STMT_MASTER: "chat-photo-local-master",
      STMT_DESK_KEY: "chat-photo-desk-test-capability-000001", COUNTER_MAKER_KEY: "chat-photo-maker-test-capability-00001",
      STMT_VAPID_PRIVATE_JWK: J(await webcrypto.subtle.exportKey("jwk", pushSigning.privateKey)), STMT_VAPID_PUBLIC_KEY: "chat-photo-public-push-key" };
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
      const password = C.newPassword(), ck = await C.contentKey("chat-photo-fixture", U1);
      await store.put("u:" + U1, J({ u: U1, verifier: await C.makeVerifier(password), wrap: await C.wrapKey(password, ck), env: await C.encryptWith(ck, J({ statements: [] })) }));
      const sess1 = await sessionOf(U1, password), me = as(sess1);
      /* a body declared over the bound, refused before it is read */
      const over = async (path, body) => { const r = await counter.fetch(new Request("https://counter.fixture.test" + path, { method: "POST",
        headers: { "X-Stmt-Session": sess1, "content-type": "application/json", "content-length": String(PHOTO_BODY_MAX + 1) }, body: J(body) }), env);
        return Object.assign({ http: r.status }, await r.json().catch(() => ({}))); };
      const n = { i: 0 }, R = () => rid("cp-e2e-" + (++n.i));
      const pics = (u) => [...store.values.keys()].filter((k) => k.startsWith("pic:" + u + ":")).sort();
      const s1 = await seal(pubJwk, JPEG), id1 = await slipId(s1.ct), s2 = await seal(pubJwk, JPEG), id2 = await slipId(s2.ct), s3 = await seal(pubJwk, JPEG), id3 = await slipId(s3.ct);
      /* their messages: a photo, the same photo again under another id, a refused one; his read; their two deletes */
      const a = await me("/thread", { photo: s1, rid: R() });
      const ttl = store.opts.get(picKey(U1, id1));
      const again = await me("/thread", { photo: s1, rid: R() });
      const refused = await me("/thread", { photo: s3, rid: R(), re: "c:2026-01-01T00:00:00.000Z" });
      const alone = await me("/thread", { photo: s3, text: "And this.", rid: R() });
      const named = await me("/thread", { pic: id1, rid: R() });
      const overT = await over("/thread", { text: "Too big.", rid: R() });
      const stored0 = pics(U1);
      const his = await owner("/all/maker/pics/" + U1 + "/" + id1);
      const lines = (a.thread && a.thread.msgs) || [], at1 = lines.length ? lines[lines.length - 1].at : "", at2 = again.thread ? again.thread.msgs[again.thread.msgs.length - 1].at : "";
      const del1 = await me("/thread", { del: "c:" + at1, rid: R() }), stored1 = pics(U1);
      const del2 = await me("/thread", { del: "c:" + at2, rid: R() }), stored2 = pics(U1);
      const hisGone = await owner("/all/maker/pics/" + U1 + "/" + id1);
      const hisPic = await owner("/all/maker/threads/" + U1, { message: "Here.", pic: id1, rid: R() });
      ok(a.http === 200 && J(lines.map((m) => [m.text, m.pic])) === J([["Photo", id1]]) && again.http === 200 && refused.http === 400 && refused.code === "photoAlone" && alone.http === 400 && alone.code === "photoAlone"
        && named.http === 400 && named.code === "photoBad" && overT.http === 413 && overT.code === "photoBig" && J(stored0) === J([picKey(U1, id1)]) && !!ttl && ttl.expirationTtl === 30 * 86400
        && his.http === 200 && !!his.photo && his.photo.ct === s1.ct && del1.http === 200 && J(stored1) === J([picKey(U1, id1)]) && del2.http === 200 && J(stored2) === J([])
        && hisGone.http === 404 && hisPic.http === 400,
        "A4 their messages: a photo is filed 30 days with its line, a refused line files nothing, a body over the bound is refused unread, Salt Admin reads it as filed, a delete leaves it while another line names it "
        + "and takes it with the last, and his road refuses one: " + J([a.http, lines, again.http, refused, alone, named, overT, stored0, ttl, his.http, del1.http, stored1, del2.http, stored2, hisGone.http, hisPic]));
      /* an order: their photo by their own road, then their delete */
      const OAT = ago(3600), oid = "20261220090000-cpe2";
      harness.book.append(null, U1, oid, { kind: "copy", at: OAT, order: { id: oid, u: U1, at: OAT, status: "acknowledged", product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, mode: "collect",
        paid: 0, moved: 0, payments: [], history: [{ at: OAT, status: "placed", by: "customer" }, { at: OAT, status: "acknowledged", by: "desk" }],
        msgs: [{ at: OAT, by: "customer", text: "Placed with this note." }] } }, null);
      const osay = await me("/orders/" + oid + "/say", { photo: s2, rid: R() });
      const oLine = osay.order && osay.order.msgs[osay.order.msgs.length - 1], oStored = pics(U1);
      const oAlone = await me("/orders/" + oid + "/say", { photo: s2, text: "And this.", rid: R() });
      const oOver = await over("/orders/" + oid + "/say", { text: "Too big.", rid: R() });
      const oCut = await me("/orders/" + oid + "/unsay", { line: "c:" + (oLine && oLine.at), rid: R() }), oStored2 = pics(U1);
      const oHis = await owner("/all/maker/orders/" + oid + "/move", { rid: R(), message: "Here.", pic: id2 });
      ok(osay.http === 200 && !!oLine && oLine.text === "Photo" && oLine.pic === id2 && J(oStored) === J([picKey(U1, id2)]) && oAlone.http === 400 && oAlone.code === "photoAlone"
        && oOver.http === 413 && oOver.code === "photoBig" && oCut.http === 200 && J(oStored2) === J([]) && oHis.http === 400,
        "A4b an order: their photo is filed with its line by their own road, words beside it and a body over the bound are refused, their delete takes it with it, and his road refuses one: "
        + J([osay.http, oLine, oStored, oAlone, oOver, oCut.http, oStored2, oHis]));
      /* a practice account: its photo line in its fixture, the photo filed nowhere */
      const fk = await C.contentKey("chat-photo-test-account", TEST_USER), fw = await C.wrapKey(TEST_PASS, fk);
      await store.put("u:" + TEST_USER, J({ u: TEST_USER, test: true, wrap: fw, verifier: await C.makeVerifier(TEST_PASS), env: await C.encryptWith(fk, J({ statements: [] })) }));
      await store.put(fixKey(TEST_USER), J(await sealFixture(build(new Date("2026-10-01T01:00:00.000Z")), { wrap: fw }, TEST_PASS)));
      const ex = as(await sessionOf(TEST_USER, TEST_PASS));
      const xs = await ex("/thread", { photo: s3, rid: R() }), xt = await exampleThread(env, TEST_USER), xl = xt.msgs[xt.msgs.length - 1];
      ok(xs.http === 200 && !!xl && xl.text === "Photo" && xl.pic === id3 && J(pics(TEST_USER)) === J([]),
        "A4c a practice account's photo line stands in its fixture and the photo is filed nowhere: " + J([xs.http, xl, pics(TEST_USER)]));
    } finally { globalThis.fetch = originalFetch; harness.db.close(); }
  }

  /* ---------------- B. Salt Counter ---------------- */
  {
    const P = await import("../stmt/page.js");
    const { JSDOM } = await import("jsdom");
    const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return !!f(); };
    const settle = () => new Promise((r) => setTimeout(r, 120));
    const answer = (status, j) => ({ ok: status < 300, status, json: async () => j });
    const A = ago(3600), B = ago(1800), OLDPIC = ago(1500), MINE = ago(120), TA = ago(2000);
    const OLDID = "fedcba9876543210fedcba9876543210";
    const u = U1, pass = "fixture-pass-cp", ck = await C.contentKey("test-secret", u);
    const prices = { at: new Date().toISOString(), week: { monday: "2026-12-14", label: "14 to 20 Dec 2026" }, soon: [], products: [{ product: "salt", unit: "unit", basis: "yours", rate: 10, orders: 1, sizes: [{ q: 1, price: 10 }] }] };
    const opened = { ok: true, assoc: false, wrap: await C.wrapKey(pass, ck), session: "sess-cp-abcdefghij",
      env: await C.encryptWith(ck, J({ statements: [] })), prices: await C.encryptWith(ck, J(prices)) };
    const page = async (withKey) => {
      const O = { id: "20261220100000-cp02", product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, paid: 0, moved: 0, mode: "collect", status: "acknowledged",
        at: A, history: [{ at: A, status: "placed", by: "customer" }, { at: A, status: "acknowledged", by: "desk" }], seen: { customer: B, desk: MINE },
        msgs: [{ at: A, by: "customer", text: "Placed with this note." }, { at: B, by: "desk", text: "Yes, after two." }, { at: OLDPIC, by: "customer", text: "Photo", pic: OLDID },
          { at: MINE, by: "customer", text: "Can I come at three?" }] };
      const TH = { at: TA, msgs: [{ at: TA, by: "desk", text: "Until five." }], seen: { customer: TA } };
      const posts = [], s = { keyAsks: 0, refuseNext: null, loseNext: false, hold: null, thReads: 0 };
      /* a line lands; refuseNext refuses it instead, loseNext lands it but loses the answer, and hold lands it and loses the answer once released */
      const land = async (doc, body) => {
        if (s.refuseNext) { const r = s.refuseNext; s.refuseNext = null; return { status: r.status, body: Object.assign({ ok: false }, r.body) }; }
        const at = new Date().toISOString();
        doc.msgs.push(body.photo ? { at, by: "customer", text: "Photo", pic: await slipId(body.photo.ct) } : Object.assign({ at, by: "customer", text: body.text }, body.re ? { re: { id: body.re, by: "desk", text: "x" } } : {}));
        if (s.hold) { const h = s.hold; s.hold = null; await h; return { status: 503, body: { ok: false, error: "lost on the way" } }; }
        if (s.loseNext) { s.loseNext = false; return { status: 503, body: { ok: false, error: "lost on the way" } }; }
        return { status: 200, body: null };
      };
      const dom = new JSDOM(P.landingPage(u, "nce", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
        try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
        if (!win.TextEncoder) win.TextEncoder = TextEncoder;
        win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
        win.Element.prototype.getClientRects = function () { for (let e = this; e; e = e.parentElement) if (e.hidden) return []; return [{ top: 0, left: 0, right: 1, bottom: 1, width: 1, height: 1 }]; };
        Object.defineProperty(win.navigator, "clipboard", { configurable: true, value: { writeText: async () => {} } });
        /* jsdom has no canvas or image: a picture 3,200 by 1,800, drawn as a JPEG of a few bytes, and its small copy a data: picture */
        win.HTMLCanvasElement.prototype.getContext = function () { return { drawImage() {} }; };
        win.HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new win.Blob([JPEG], { type: "image/jpeg" })); };
        win.HTMLCanvasElement.prototype.toDataURL = function () { return "data:image/jpeg;base64,/9j/" + this.width + "x" + this.height; };
        win.Image = class { set src(v) { this._s = v; setTimeout(() => this.onload && this.onload(), 0); } get src() { return this._s; } get naturalWidth() { return 3200; } get naturalHeight() { return 1800; } };
        win.fetch = async (path, init) => {
          const r = String(path), m = (init && init.method) || "GET", body = init && init.body ? JSON.parse(init.body) : null;
          if (r === "/open" || r === "/account") return answer(200, opened);
          if (r === "/slip/key") { s.keyAsks++; return answer(200, { ok: true, key: withKey ? pubJwk : null }); }
          if (r === "/orders" && m === "GET") return answer(200, { ok: true, orders: [copy(O)], claims: [] });
          const om = r.match(/^\/orders\/([^/]+)\/([a-z]+)$/);
          if (m === "POST" && om) {
            posts.push({ r, body });
            if (om[2] === "say") { const x = await land(O, body); return answer(x.status, x.body || { ok: true, order: copy(O) }); }
            return answer(200, { ok: true, order: copy(O) });
          }
          if (r === "/thread" && m === "GET") { s.thReads++; return answer(200, { ok: true, thread: copy(TH) }); }
          if (r === "/thread" && m === "POST") {
            posts.push({ r, body });
            if (body.seen) return answer(200, { ok: true, thread: copy(TH) });
            const x = await land(TH, body); return answer(x.status, x.body || { ok: true, thread: copy(TH) });
          }
          return answer(404, { ok: false });
        };
      } });
      const w = dom.window, d = w.document;
      d.getElementById("un").value = u; d.getElementById("pw").value = pass;
      d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => d.querySelector("#pPrices .pmark"));
      d.querySelector('button[data-t="order"]').click();
      await until(() => d.querySelector('#pOrder [data-row="' + O.id + '"]'));
      d.querySelector('#pOrder [data-row="' + O.id + '"]').click();
      const scr = () => d.querySelector('#pOrder .oscreen[data-order="' + O.id + '"]');
      await until(() => scr() && scr().querySelector('[data-part="thread"] .amb-msg') && s.keyAsks > 0); await settle();
      return { w, d, O, TH, posts, s, scr };
    };
    const withKey = await page(true);
    const { w, d, O, posts, s, scr } = withKey;
    try {
      const line = (txt) => [...scr().querySelectorAll('[data-part="thread"] li.amb-msg')].find((li) => t(li.querySelector(".amb-msg__text")).includes(txt));
      const pline = (pred) => [...scr().querySelectorAll('[data-part="thread"] li.amb-msg')].filter(pred);
      const say = () => scr().querySelector("input[data-say]"), ref = () => scr().querySelector(".osay .amb-compose__ref");
      const add = () => scr().querySelector('[data-pic-add="' + O.id + '"]'), file = () => scr().querySelector('[data-pic-file="' + O.id + '"]');
      const RXA = ["rx1", "rx2", "rx3", "rx4", "rx5", "rx6"], said = () => posts.filter((x) => /\/say$/.test(x.r) || (x.r === "/thread" && !x.body.seen));
      const choose = (inp, type = "image/jpeg") => { if (!inp) return; Object.defineProperty(inp, "files", { configurable: true, value: [new w.File([JPEG], "photo.jpg", { type })] }); inp.dispatchEvent(new w.Event("change", { bubbles: true })); };
      const held = () => { let release; s.hold = new Promise((r) => { release = r; }); return () => release(); };
      /* 5 */
      await until(() => add());
      const a5 = add(), f5 = file();
      /* chat step 5 (files both ways): the circle is Attach now, in its menu's wrapper straight before the field (Ambient 0.7.72) */
      const shape5 = [!!a5 && a5.tagName, a5 && a5.type, a5 && a5.className, a5 && a5.getAttribute("aria-label"), useOf(a5), !!a5 && a5.parentElement.className === "amb-menu-at" && a5.parentElement.nextElementSibling === say(),
        !!f5 && f5.type, f5 && f5.accept, f5 && f5.hidden];
      tap(q(line("Can I come at three"), '[data-line-act="edit"]'));
      await until(() => ref() && say().value === "Can I come at three?");
      const editing5 = [!!add(), t(q(ref(), ".amb-compose__ref-text"))];
      tap(q(ref(), "button")); await until(() => !ref() && add());
      const sheet = d.getElementById("thSheet"), thIn = d.getElementById("thIn"), thPic = d.getElementById("thPic"), thLog = d.getElementById("thLog");
      d.querySelector('[data-thread="1"]').click();
      await until(() => !sheet.hidden && !thPic.hidden); await settle();
      const th5 = [thPic.hidden, thPic.className, thPic.getAttribute("aria-label"), useOf(thPic), thPic.parentElement.className === "amb-menu-at" && thPic.parentElement.nextElementSibling === thIn, d.getElementById("thPicIn").type, d.getElementById("thPicIn").accept];
      d.getElementById("thX").click(); await settle();
      const noKey = await page(false);
      noKey.d.querySelector('[data-thread="1"]').click();
      await until(() => !noKey.d.getElementById("thSheet").hidden && noKey.s.keyAsks > 1); await settle();
      const none5 = [noKey.s.keyAsks > 0, !!noKey.scr().querySelector(".amb-compose__add"), !!noKey.scr().querySelector('input[type="file"]'), noKey.d.getElementById("thPic").hidden,
        noKey.d.getElementById("thSheet").hidden];
      noKey.w.close();
      ok(J(shape5) === J(["BUTTON", "button", "amb-circle amb-compose__add", "Attach", "#amb-plus", true, "file", "image/*", true])
        && J(editing5) === J([false, "Editing your message Can I come at three?"]) && !!add()
        && J(th5) === J([false, "amb-circle amb-compose__add", "Attach", "#amb-plus", true, "file", "image/*"]) && J(none5) === J([true, false, false, true, false]),
        "B5 with his key filed the circle that adds a photo stands straight before the field, the phone's picker beside it hidden, in an order and on their messages, "
        + "and is taken away while an edit is open; with no key there is none: " + J([shape5, editing5, th5, none5]));
      /* 6 */
      say().value = "Half typed"; say().dispatchEvent(new w.Event("input", { bubbles: true }));
      choose(file());
      await until(() => q(ref(), ".amb-compose__ref-pic"));
      const r6 = ref(), im6 = q(r6, ".amb-compose__ref-pic");
      const ready6 = [!!im6 && im6 === r6.firstElementChild, im6 && im6.getAttribute("src"), im6 && [im6.width, im6.height], t(q(r6, ".amb-compose__ref-text")),
        r6 && r6.lastElementChild.getAttribute("aria-label"), say().value, said().length];
      tap(r6 && r6.lastElementChild); await until(() => !ref());
      const dropped6 = [!!ref(), say().value, said().length];
      choose(file()); await until(() => q(ref(), ".amb-compose__ref-pic"));
      tap(q(line("Yes, after two"), '[data-line-act="reply"]'));
      await until(() => ref() && !q(ref(), ".amb-compose__ref-pic"));
      const reply6 = t(q(ref(), ".amb-compose__ref-text"));
      tap(q(ref(), "button")); await until(() => !ref());
      ok(J(ready6) === J([true, "data:image/jpeg;base64,/9j/720x405", [720, 405], "Photo ready to send, sealed so only we can open it", "Remove the photo", "Half typed", 0])
        && J(dropped6) === J([false, "Half typed", 0]) && reply6 === "Replying to us Yes, after two.",
        "B6 a picture chosen stands ready first in the reply line, its small copy and the circle that removes it, the words typed kept; Remove the photo lets it go, "
        + "and a reply chosen lets it go: " + J([ready6, dropped6, reply6]));
      /* 6b: a file that is no picture leaves the reply chosen, and a photo ready, as they were; a picture that can go takes the reply's place */
      tap(q(line("Yes, after two"), '[data-line-act="reply"]')); await until(() => ref());
      choose(file(), "text/plain"); await settle();
      const bad6 = [t(q(ref(), ".amb-compose__ref-text")), !!q(ref(), ".amb-compose__ref-pic")];
      choose(file()); await until(() => q(ref(), ".amb-compose__ref-pic"));
      choose(file(), "text/plain"); await settle();
      const kept6 = [!!q(ref(), ".amb-compose__ref-pic"), t(q(ref(), ".amb-compose__ref-text"))];
      tap(ref() && ref().lastElementChild); await until(() => !ref()); await settle();
      const gone6 = [!!ref(), said().length];
      ok(J(bad6) === J(["Replying to us Yes, after two.", false]) && J(kept6) === J([true, "Photo ready to send, sealed so only we can open it"]) && J(gone6) === J([false, 0]),
        "B6 a file that is no picture leaves the reply chosen and a photo ready as they were; a picture that can go takes the reply's place, so removing it leaves no reply: "
        + J([bad6, kept6, gone6]));
      /* 7 */
      choose(file()); await until(() => q(ref(), ".amb-compose__ref-pic"));
      say().value = "And the gate."; say().dispatchEvent(new w.Event("input", { bubbles: true }));
      say().form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => said().length === 2 && line("And the gate") && pline((li) => q(li, "img.amb-msg__pic")).length === 1); await settle();
      const p0 = said()[0], p1 = said()[1];
      const photoOpen = p0 && p0.body.photo ? await unseal(keys.privateKey, p0.body.photo, "salt-photo v1") : null;
      const slipOpen = p0 && p0.body.photo ? await unseal(keys.privateKey, p0.body.photo, "salt-slip v1") : null;
      const mine7 = pline((li) => q(li, "img.amb-msg__pic"))[0], im7 = q(mine7, "img.amb-msg__pic");
      const old7 = pline((li) => q(li, ".amb-msg__pic--none"))[0], none7 = q(old7, ".amb-msg__pic--none");
      ok(!!p0 && p0.r === "/orders/" + O.id + "/say" && J(Object.keys(p0.body).sort()) === J(["photo", "rid"]) && !!photoOpen && J([...photoOpen]) === J([...JPEG]) && slipOpen === null
        && !!p1 && p1.r === "/orders/" + O.id + "/say" && J(Object.keys(p1.body).sort()) === J(["rid", "text"]) && p1.body.text === "And the gate." && p1.body.rid !== p0.body.rid
        && /^[A-Za-z0-9_-]{16,64}$/.test(String(p0.body.rid)) && !!im7 && im7.getAttribute("src") === "data:image/jpeg;base64,/9j/720x405" && /^Your photo, \d\d:\d\d$/.test(im7.alt)
        && J([im7.width, im7.height]) === J([720, 405]) && J(actsOf(mine7, "data-line-act")) === J(RXA.concat(["reply", "del"])) && !ref() && say().value === ""
        && !!none7 && t(none7) === "Photo sent" && useOf(none7) === "#amb-image" && J(actsOf(old7, "data-line-act")) === J(RXA.concat(["reply"])),
        "B7 Send sends the photo sealed on the phone under its own info alone, then the words typed with it as the next line under their own id; the line draws "
        + "the small copy saying whose and when, with no Copy or Edit, and a photo this visit did not send says Photo sent: " + J([p0 && Object.keys(p0.body), p1 && p1.body, im7 && im7.alt, actsOf(mine7, "data-line-act"), t(none7)]));
      /* 8 */
      choose(file()); await until(() => q(ref(), ".amb-compose__ref-pic"));
      say().value = "Words with it."; say().dispatchEvent(new w.Event("input", { bubbles: true }));
      s.refuseNext = { status: 409, body: { error: "20 messages", code: "sayCap" } };
      say().form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => said().length === 3 && say().value === "Words with it." && q(ref(), ".amb-compose__ref-pic")); await settle();
      const back8 = [say().value, !!q(ref(), ".amb-compose__ref-pic"), pline((li) => q(li, ".amb-msg__pic")).length];
      s.refuseNext = { status: 413, body: { error: "too large", code: "photoBig" } };
      say().form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => said().length === 4 && say().value === "Words with it."); await settle();
      const big8 = [say().value, !!ref(), said()[3] && Object.keys(said()[3].body).sort()];
      say().value = ""; say().dispatchEvent(new w.Event("input", { bubbles: true }));
      ok(J(back8) === J(["Words with it.", true, 2]) && J(big8) === J(["Words with it.", false, ["photo", "rid"]]),
        "B8 a refusal puts back the words typed with the photo, never Photo, and the photo stands ready again; refused for itself, the photo does not: " + J([back8, big8]));
      /* 8b: the photo lands but its answer is lost; the next read finds it, keeps its small copy and puts the words typed with it back in the box */
      choose(file()); await until(() => q(ref(), ".amb-compose__ref-pic"));
      say().value = "Lost words."; say().dispatchEvent(new w.Event("input", { bubbles: true }));
      s.loseNext = true;
      say().form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => said().length === 5 && pline((li) => li.classList.contains("is-error")).length === 1); await settle();
      const lost8 = [pline((li) => li.classList.contains("is-error")).length, say().value];
      d.dispatchEvent(new w.Event("visibilitychange"));
      await until(() => pline((li) => li.classList.contains("is-error")).length === 0 && say().value === "Lost words."); await settle();
      const found8 = [pline((li) => li.classList.contains("is-error")).length, pline((li) => q(li, "img.amb-msg__pic")).length, say().value, said().length];
      say().value = ""; say().dispatchEvent(new w.Event("input", { bubbles: true }));
      ok(J(lost8) === J([1, ""]) && J(found8) === J([0, 2, "Lost words.", 5]),
        "B8 a photo that landed with its answer lost says Not sent; the next read finds it, draws its small copy and puts the words typed with it back in the box: " + J([lost8, found8]));
      /* 8c: a read finds the photo landed while its send is still out, then the answer is lost: nothing says Not sent, and the words go back in the box */
      choose(file()); await until(() => q(ref(), ".amb-compose__ref-pic"));
      say().value = "Held words."; say().dispatchEvent(new w.Event("input", { bubbles: true }));
      const n8 = said().length, release8 = held();
      say().form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => said().length === n8 + 1);
      d.dispatchEvent(new w.Event("visibilitychange"));
      await until(() => pline((li) => q(li, "img.amb-msg__pic")).length === 3); await settle();
      const mid8 = [pline((li) => q(li, "img.amb-msg__pic")).length, say().value];
      release8(); await until(() => say().value === "Held words."); await settle();
      const end8 = [pline((li) => li.classList.contains("is-error")).length, pline((li) => q(li, "img.amb-msg__pic")).length, say().value, said().length - n8];
      say().value = ""; say().dispatchEvent(new w.Event("input", { bubbles: true }));
      ok(J(mid8) === J([3, ""]) && J(end8) === J([0, 3, "Held words.", 1]),
        "B8 a read finds the photo landed while its send is out and the answer is then lost: nothing says Not sent and the words typed with it go back in the box: " + J([mid8, end8]));
      /* 9: their messages */
      d.querySelector('[data-thread="1"]').click();
      await until(() => !sheet.hidden && !thPic.hidden); await settle();
      choose(d.getElementById("thPicIn"));
      await until(() => !d.getElementById("thRef").hidden && q(d.getElementById("thRef"), ".amb-compose__ref-pic"));
      const ready9 = [d.getElementById("thRef").firstElementChild.className, t(d.getElementById("thRefT")), d.getElementById("thRefX").getAttribute("aria-label")];
      thIn.value = "Is this the one?"; thIn.dispatchEvent(new w.Event("input", { bubbles: true }));
      const n9 = said().length;
      d.getElementById("thForm").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => said().length === n9 + 2 && [...thLog.querySelectorAll("li.amb-msg")].some((li) => t(li).includes("Is this the one"))); await settle();
      const tp = said().slice(n9), thPics = [...thLog.querySelectorAll("img.amb-msg__pic")];
      const thOpen = tp[0] && tp[0].body.photo ? await unseal(keys.privateKey, tp[0].body.photo, "salt-photo v1") : null;
      ok(J(ready9) === J(["amb-compose__ref-pic", "Photo ready to send, sealed so only we can open it", "Remove the photo"])
        && J(tp.map((x) => [x.r, Object.keys(x.body).sort().join(","), x.body.text])) === J([["/thread", "photo,rid", undefined], ["/thread", "rid,text", "Is this the one?"]])
        && !!thOpen && J([...thOpen]) === J([...JPEG]) && thPics.length === 1 && /^Your photo, \d\d:\d\d$/.test(thPics[0].alt) && d.getElementById("thRef").hidden && thIn.value === "",
        "B9 their messages: the photo stands ready in the reply line, goes sealed alone on its own road, the words after it, and its line draws the small copy: " + J([ready9, tp.map((x) => Object.keys(x.body)), thPics.length]));
      /* 9b: an edit open takes the circle away there too; a photo landed with its answer lost is found by the next read */
      const thLine = (txt) => [...thLog.querySelectorAll("li.amb-msg")].find((li) => t(li.querySelector(".amb-msg__text")).includes(txt));
      tap(q(thLine("Is this the one"), '[data-line-act="edit"]'));
      await until(() => !d.getElementById("thRef").hidden && thPic.hidden);
      const edit9 = [thPic.hidden, thIn.value];
      d.getElementById("thRefX").click(); await until(() => !thPic.hidden);
      const back9 = [thPic.hidden, thIn.value];
      choose(d.getElementById("thPicIn"));
      await until(() => q(d.getElementById("thRef"), ".amb-compose__ref-pic"));
      thIn.value = "Lost there."; thIn.dispatchEvent(new w.Event("input", { bubbles: true }));
      s.loseNext = true;
      const n9b = said().length;
      d.getElementById("thForm").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => said().length === n9b + 1 && thLog.querySelectorAll("li.amb-msg.is-error").length === 1);
      const lost9 = [thLog.querySelectorAll("li.amb-msg.is-error").length, thIn.value];
      await until(() => thLog.querySelectorAll("li.amb-msg.is-error").length === 0 && thIn.value === "Lost there.", 400); await settle();
      const found9 = [thLog.querySelectorAll("li.amb-msg.is-error").length, thLog.querySelectorAll("img.amb-msg__pic").length, thIn.value, said().length - n9b];
      ok(J(edit9) === J([true, "Is this the one?"]) && J(back9) === J([false, ""]) && J(lost9) === J([1, ""]) && J(found9) === J([0, 2, "Lost there.", 1]),
        "B9 their messages: an edit open takes the circle away and its cancel gives it back; a photo landed with its answer lost is found by the next read, its small copy drawn "
        + "and the words typed with it back in the box: " + J([edit9, back9, lost9, found9]));
      /* 9c: a read finds the photo landed while its send is out, then the answer is lost */
      thIn.value = ""; thIn.dispatchEvent(new w.Event("input", { bubbles: true }));
      choose(d.getElementById("thPicIn"));
      await until(() => q(d.getElementById("thRef"), ".amb-compose__ref-pic"));
      thIn.value = "Held there."; thIn.dispatchEvent(new w.Event("input", { bubbles: true }));
      const n9c = said().length, release9 = held();
      d.getElementById("thForm").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => said().length === n9c + 1);
      /* the thread's own read (every two seconds) after the line landed, so the read finds it while its send is still out */
      const r9c = s.thReads;
      await until(() => s.thReads > r9c, 400); await settle();
      const mid9 = [thLog.querySelectorAll("img.amb-msg__pic").length, thIn.value, s.thReads > r9c];
      release9(); await until(() => thIn.value === "Held there."); await settle();
      const end9 = [thLog.querySelectorAll("li.amb-msg.is-error").length, thLog.querySelectorAll("img.amb-msg__pic").length, thIn.value, said().length - n9c];
      ok(J(mid9) === J([3, "", true]) && J(end9) === J([0, 3, "Held there.", 1]),
        "B9 their messages: a read finds the photo landed while its send is out and the answer is then lost: nothing says Not sent and the words go back in the box: " + J([mid9, end9]));
    } finally { w.close(); }
  }

  /* ---------------- C. Salt Admin ---------------- */
  {
    const fix = await slipFixture();
    const T1 = ago(900), T2 = ago(600), T3 = ago(300), T4 = ago(60), ID1 = "1".repeat(32), ID2 = "2".repeat(32), ID3 = "3".repeat(32);
    const sealed1 = await seal(fix.pub, JPEG), sealed3 = await seal(fix.pub, JPEG), kv3 = { n: 0 };
    const threads = [{ u: U1, quiet: null, msgs: [{ by: "customer", at: T1, text: "Photo", pic: ID1 }, { by: "customer", at: T2, text: "Photo", pic: ID2 }, { by: "desk", at: T3, text: "Seen it." },
      { by: "customer", at: T4, text: "Photo", pic: ID3 }] }];
    const p = await richOwnerPage({ pageWork, slip: true, threads: () => ({ ok: true, threads: copy(threads) }),
      extra: (route) => {
        if (route === "/all/maker/pics/" + U1 + "/" + ID1) return { ok: true, photo: sealed1 };
        if (route === "/all/maker/pics/" + U1 + "/" + ID2) return { refuse: "that photo is not kept", status: 404 };
        /* a photo a minute old, not yet readable in the store at the first read */
        if (route === "/all/maker/pics/" + U1 + "/" + ID3) return ++kv3.n === 1 ? { refuse: "that photo is not kept", status: 404 } : { ok: true, photo: sealed3 };
        return undefined;
      } });
    try {
      const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); };
      await p.work.quiet();
      enter(d, "customers", "messages"); await p.work.quiet(); await p.work.quiet();
      await click(d.querySelector('#makerChatList [data-thread="' + U1 + '"] .amb-row__main')); await p.work.quiet();
      const lines = () => [...d.getElementById("makerChatLines").children].filter((li) => li.classList.contains("amb-msg"));
      const ROW = ["chat.line-react", "chat.line-react", "chat.line-react", "chat.line-react", "chat.line-react", "chat.line-react"];
      const reads = (id) => p.wire.filter((x) => x.startsWith("/all/maker/pics/" + U1 + "/" + id + " ")).length;
      const words = (li) => { const n = q(li, ".amb-msg__text .amb-msg__pic--none"); return n ? [t(n), useOf(n)] : null; };
      /* 10 */
      const [l1, l2, l3] = lines();
      ok(lines().length === 4 && J(words(l1)) === J(["Photo. Unlock to see it.", "#amb-lock"]) && J(words(l2)) === J(["Photo. Unlock to see it.", "#amb-lock"])
        && J(actsOf(l1, "data-act")) === J(ROW.concat(["chat.line-reply", "chat.photo-unlock"])) && !q(l1, "img") && t(l3.querySelector(".amb-msg__text")) === "Seen it."
        && reads(ID1) + reads(ID2) + reads(ID3) === 0,
        "C10 sealed, a photo line says Photo. Unlock to see it. beside the lock, offers Reply and Unlock and no Copy, and nothing is read: " + J([words(l1), actsOf(l1, "data-act"), reads(ID1)]));
      /* 11 */
      await click(q(l1, '[data-act="chat.photo-unlock"]'));
      const f = d.querySelector('[data-act="vault.passphrase"]'); if (f) f.value = p.slipPass;
      await click(d.querySelector('[data-act="vault.open"]')); await p.work.quiet(); await p.work.quiet();
      const [m1, m2] = lines(), im = q(m1, "img.amb-msg__pic");
      const open11 = [!!im && im.getAttribute("src"), im && im.alt, J(actsOf(m1, "data-act")), J(words(m2)), J(actsOf(m2, "data-act")), reads(ID1), reads(ID2)];
      await click(q(m1, '[data-act="chat.photo-view"]'));
      const sh = d.getElementById("chatPicSheet"), big = q(sh, ".amb-sheet__body > img.amb-sheet__pic");
      const sheet11 = [!!sh && sh.tagName, t(q(sh, ".amb-sheet__title")), big && big.getAttribute("src"), big && big.alt === (im && im.alt)];
      await click(q(sh, '[data-act="chat.photo-close"]'));
      const shut11 = !d.getElementById("chatPicSheet");
      await p.work.quiet();
      ok(/^blob:fixture-\d+$/.test(String(open11[0])) && /^Photo from CX1-ZED, \d\d:\d\d$/.test(String(open11[1])) && open11[2] === J(ROW.concat(["chat.line-reply", "chat.photo-view"]))
        && open11[3] === J(["Photo no longer kept", "#amb-image"]) && open11[4] === J(ROW.concat(["chat.line-reply"])) && open11[5] === 1 && open11[6] === 1
        && J(sheet11) === J(["DIALOG", "Photo from CX1-ZED", open11[0], true]) && shut11 && reads(ID1) === 1,
        "C11 unlocked, each photo is read once and opened under its own info, drawn from a blob: URL saying who and when, with View; View opens it large in a sheet "
        + "and Close shuts it; one not kept says so: " + J([open11, sheet11, shut11]));
      /* 11b: one minutes old that is not yet readable could not be opened, with Open again, which reads it again and draws it */
      const m4 = lines()[3];
      const fresh11 = [J(words(m4)), J(actsOf(m4, "data-act")), reads(ID3)];
      await click(q(m4, '[data-act="chat.photo-again"]')); await p.work.quiet();
      const m4b = lines()[3], im4 = q(m4b, "img.amb-msg__pic");
      ok(fresh11[0] === J(["Photo could not be opened", "#amb-image"]) && fresh11[1] === J(ROW.concat(["chat.line-reply", "chat.photo-again"])) && fresh11[2] === 1
        && !!im4 && /^blob:fixture-\d+$/.test(String(im4.getAttribute("src"))) && reads(ID3) === 2,
        "C11 a photo minutes old not yet readable in the store could not be opened, with Open again; Open again reads it again and draws it: " + J([fresh11, !!im4, reads(ID3)]));
      /* 12 */
      const lines12 = lines();
      await click(q(lines12[0], '[data-act="chat.photo-view"]'));
      const url = q(lines12[0], "img.amb-msg__pic") && q(lines12[0], "img.amb-msg__pic").getAttribute("src");
      const hide12 = (ms) => { const now = p.w.Date.now; p.w.Date.now = () => now.call(p.w.Date) + ms; Object.defineProperty(d, "hidden", { configurable: true, get: () => true });
        d.dispatchEvent(new p.w.Event("visibilitychange")); Object.defineProperty(d, "hidden", { configurable: true, get: () => false }); p.w.Date.now = now; };
      hide12(0); const kept12 = !p.urls.revoked.includes(url) && !!d.getElementById("chatPicSheet");
      hide12(1800000);
      await p.work.quiet();
      const after = lines();
      ok(!!url && kept12 && p.urls.revoked.includes(url) && !d.getElementById("chatPicSheet") && J(words(after[0])) === J(["Photo. Unlock to see it.", "#amb-lock"]) && !q(after[0], "img"),
        "C12 a page hidden keeps the picture for thirty minutes, and then the lock shuts the sheet, lets the picture go (its URL revoked) and seals the line again: " + J([url, p.urls.revoked, words(after[0])]));
    } finally { p.w.close(); }
  }
}
