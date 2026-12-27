/* test/chat-file.mjs: CHAT STEP 5, A PDF IN THE CHAT, BOTH WAYS (built on the card's recommended "PDFs, up to 10 MB" while his pick is
 * waited for): a PDF goes as a line of its own, sealed as a photo is (theirs to his slip key, his once under a fresh key wrapped for each of their
 * phones and for him), its name sealed inside with it (two bytes of the name's length, the name in UTF-8, then the PDF), since a file's name can be a
 * person's (rule 2). The site sees its id and how many bytes were sealed (`doc`), the line says PDF, and it is filed at pic: or opic: for 30 days as a
 * photo is. Both apps draw Ambient 0.7.72's file line, attach it from one circle's menu and open it only when asked. Each check is red under its own
 * mutation (test/chat-file.mutations.json). Every code, name and word is invented.
 *  A. the book and the site
 *   1  their say and his line naming a PDF (its id and the bytes sealed) is one line whose words say PDF, on an order and on their messages; a size that
 *      is no whole number from DOC_MIN to DOC_MAX, a size beside an album, words and a quote are refused
 *   2  their page is handed a PDF line's size (and none of another kind), a quote of it says PDF, it is never edited, its delete names its id
 *   3  takePhoto swaps their sealed PDF for its id and the bytes sealed and hands it back to file; one over FILE_MAX, of another shape, under DOC_MIN
 *      bytes, beside a photo or an album, beside words or a quote, and a body naming its size are refused; takeOutPhoto does the same for his
 *   4  the whole road, theirs: a PDF on their messages and on an order is filed with its line, Salt Admin reads it and it opens under his slip key to
 *      its name and the PDF; words beside it are refused; their delete takes it; a practice account files none
 *   5  the whole road, his: his PDF on their chat lands once under its request id, filed apart from theirs, their page reads it and opens its own wrap
 *      to its name and the PDF; on an order it goes by the order's move; his delete takes it; a practice account is sent none
 *  B. Salt Counter
 *   6  one circle attaches, its menu Photos and PDF; a file that does not begin as a PDF does, or is over 10 MB, is refused and says why; a PDF chosen
 *      stands ready first in the reply line as its tile, its name beside it
 *   7  Send sends it alone, sealed under 'salt-photo v1' to its name and the PDF, then the words; the line is a file with its name and size, Open first,
 *      Reply and Delete; Open hands the PDF over under its name; one this visit did not send says it went sealed, with nothing to open
 *   8  his PDF opens only when asked: Open reads it once, says its name and size and hands it over from its sheet, and the line then names it; one
 *      sealed to another phone and one no longer kept say so and offer nothing to open; on their messages one goes the same way
 *  C. Salt Admin
 *   9  sealed, a PDF line shows the lock and Unlock; unlocked it says PDF and its size, nothing read; Open reads it once, its sheet says its name and
 *      size and hands it over, and it opens again at once; his own opens by his wrap; one no longer kept says so
 *  10  Attach, then PDF: a file that is not one is refused; a PDF stands ready as its tile; Send sends it alone, sealed once for their phones and for him
 *      with its name inside, then the words, and it opens again at once; a refusal keeps it under the same request id; on an order it goes by the move */
import { webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { decideCustomer, decideDesk, decideThread, decideLine, lineView, quoteOf, FILE_WORDS } from "../stmt/orders.js";
import { takePhoto, takeOutPhoto, keepPhotos, dropPhotos, keepPhotosOut, dropPhotosOut, photoTooBig, fileShape, docOf, picKey, opicKey, kidOf,
  FILE_MAX, DOC_MAX, DOC_MIN, PHOTO_BODY_MAX, PHOTO_OUT_INFO } from "../stmt/photo.js";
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
const useOf = (el) => { const u = el && el.querySelector("use"); return u ? u.getAttribute("href") : null; };
const actsOf = (li, attr) => (li ? [...li.querySelectorAll(".amb-msg__acts [" + attr + "]")].map((b) => b.getAttribute(attr)).filter((a) => !/^rx\d$|^chat\.line-react$/.test(a)) : null);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const E = { name: "ECDH", namedCurve: "P-256" };
const enc = (s) => new TextEncoder().encode(s);
/* two small PDFs (their first five bytes are what makes one), and the plaintext a PDF is sealed as: the name's length in two bytes, the name, the PDF */
const PDF = enc("%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n");
const PDF2 = enc("%PDF-1.7\n% a second invented document\n%%EOF\n");
/* the largest a phone sends (10 MB), its bytes a pattern so a slice lost or doubled in sealing shows; and one past several 8 KB slices */
const patterned = (n) => { const b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = (i * 7 + (i >> 9)) & 255; b.set(enc("%PDF-1.4\n")); return b; };
const BIG = patterned(10 * 1024 * 1024), MID = patterned(100003);
/* a name past 120 letters, each four bytes, behind a mark that turns letters round: sealed as its first 116 and .pdf, the mark gone */
const LONG = "\u202e" + "\u{1F4C4}".repeat(130) + ".pdf", LONG_CUT = "\u{1F4C4}".repeat(116) + ".pdf";
const pack = (name, bytes) => { const n = enc(name), out = new Uint8Array(2 + n.length + bytes.length); out[0] = n.length >> 8; out[1] = n.length & 255; out.set(n, 2); out.set(bytes, 2 + n.length); return out; };
const same = (a, b) => !!a && !!b && a.length === b.length && a.every((x, i) => x === b[i]);
const pubOf = async (k) => { const j = await webcrypto.subtle.exportKey("jwk", k.publicKey); return { kty: "EC", crv: "P-256", x: j.x, y: j.y }; };
/* a PDF of theirs sealed as their phone seals it (stmt/page.js docMake) to his slip key's public half */
async function seal(pubJwk, bytes, info = "salt-photo v1") {
  const S = webcrypto.subtle;
  const eph = await S.generateKey(E, true, ["deriveBits"]), pub = await S.importKey("jwk", { kty: "EC", crv: "P-256", x: pubJwk.x, y: pubJwk.y }, E, false, []);
  const hk = await S.importKey("raw", await S.deriveBits({ name: "ECDH", public: pub }, eph.privateKey, 256), "HKDF", false, ["deriveKey"]);
  const aes = await S.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: enc(info) }, hk, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const iv = webcrypto.getRandomValues(new Uint8Array(12)), ct = await S.encrypt({ name: "AES-GCM", iv }, aes, bytes);
  return { v: 1, epk: b64(await S.exportKey("raw", eph.publicKey)), iv: b64(iv), ct: b64(new Uint8Array(ct)) };
}
async function unseal(priv, s, info) {
  try {
    const S = webcrypto.subtle, epk = await S.importKey("raw", Buffer.from(s.epk, "base64"), E, false, []);
    const hk = await S.importKey("raw", await S.deriveBits({ name: "ECDH", public: epk }, priv, 256), "HKDF", false, ["deriveKey"]);
    const aes = await S.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: enc(info) }, hk, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    return new Uint8Array(await S.decrypt({ name: "AES-GCM", iv: Buffer.from(s.iv, "base64") }, aes, Buffer.from(s.ct, "base64")));
  } catch (e) { return null; }
}
/* a PDF of his sealed as Salt Admin seals it (stmt/owner.js chatPhotoSeal): once under a fresh key, the key wrapped for each reader */
async function sealOut(readers, bytes) {
  const S = webcrypto.subtle, ck = webcrypto.getRandomValues(new Uint8Array(32)), iv = webcrypto.getRandomValues(new Uint8Array(12));
  const ct = await S.encrypt({ name: "AES-GCM", iv }, await S.importKey("raw", ck, { name: "AES-GCM" }, false, ["encrypt"]), bytes), to = [];
  for (const r of readers) {
    const eph = await S.generateKey(E, true, ["deriveBits"]), pk = await S.importKey("jwk", { kty: "EC", crv: "P-256", x: r.x, y: r.y }, E, false, []);
    const hk = await S.importKey("raw", await S.deriveBits({ name: "ECDH", public: pk }, eph.privateKey, 256), "HKDF", false, ["deriveKey"]);
    const wk = await S.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: enc(PHOTO_OUT_INFO) }, hk, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
    const wiv = webcrypto.getRandomValues(new Uint8Array(12));
    to.push({ kid: r.kid, epk: b64(await S.exportKey("raw", eph.publicKey)), iv: b64(wiv), wk: b64(new Uint8Array(await S.encrypt({ name: "AES-GCM", iv: wiv }, wk, ck))) });
  }
  return { v: 2, iv: b64(iv), ct: b64(new Uint8Array(ct)), to };
}
async function openOut(priv, kid, s) {
  try {
    const S = webcrypto.subtle, w = s.to.find((e) => e.kid === kid);
    const hk = await S.importKey("raw", await S.deriveBits({ name: "ECDH", public: await S.importKey("raw", Buffer.from(w.epk, "base64"), E, false, []) }, priv, 256), "HKDF", false, ["deriveKey"]);
    const wk = await S.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: enc(PHOTO_OUT_INFO) }, hk, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const ck = await S.importKey("raw", await S.decrypt({ name: "AES-GCM", iv: Buffer.from(w.iv, "base64") }, wk, Buffer.from(w.wk, "base64")), { name: "AES-GCM" }, false, ["decrypt"]);
    return new Uint8Array(await S.decrypt({ name: "AES-GCM", iv: Buffer.from(s.iv, "base64") }, ck, Buffer.from(s.ct, "base64")));
  } catch (e) { return null; }
}
class Store {
  values = new Map(); opts = new Map();
  async get(key, type) { const v = this.values.get(key) ?? null; return v === null || type !== "json" ? v : JSON.parse(v); }
  async put(key, value, o) { if (this.refuse && this.refuse(key)) { this.refuse = null; throw new Error("fixture: the store refused one put"); } this.values.set(key, value); this.opts.set(key, o || null); }
  async delete(key) { this.values.delete(key); this.opts.delete(key); }
  async list({ prefix = "" } = {}) { return { keys: [...this.values.keys()].filter((n) => n.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; }
}
/* IndexedDB as their page uses it for its photo key (test/chat-album.mjs's): one store, get and put in a transaction */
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
/* a Blob's bytes, by the window's own reader */
const bytesOf = (w, blob) => new Promise((res) => { const fr = new w.FileReader(); fr.onload = () => res(new Uint8Array(fr.result)); fr.onerror = () => res(null); fr.readAsArrayBuffer(blob); });

export async function run({ ok, pageWork }) {
  const code = (x) => [x.status || 0, x.code || (x.ev ? "ev" : x.none ? "none" : x.error ? "error" : "?")];
  const slipKeys = await webcrypto.subtle.generateKey(E, true, ["deriveBits"]), slipPub = await pubOf(slipKeys);
  const phone = await webcrypto.subtle.generateKey(E, true, ["deriveBits"]), phonePub = await pubOf(phone), phoneKid = await kidOf(phonePub.x, phonePub.y);
  const hisKeys = await webcrypto.subtle.generateKey(E, true, ["deriveBits"]), hisPub = await pubOf(hisKeys);
  const readers = [{ kid: phoneKid, ...phonePub }, { kid: "his", ...hisPub }];
  const NAME = "Gate pass ORD 0418.pdf", NAME2 = "Price list \u00e9t\u00e9 2026.pdf";

  /* ---------------- A. the book and the site ---------------- */
  {
    const NOW = "2026-12-21T05:00:00.000Z", T = (min) => new Date(Date.parse(NOW) - min * 60e3).toISOString(), P0 = T(60), R = rid("cf-a");
    const ID = "a".repeat(32), ID2 = "b".repeat(32);
    const order = { id: "20261221100000-cf01", u: U1, at: P0, status: "acknowledged", product: "salt", qty: 1, total: 100, delivery: 0, paid: 0, moved: 0, payments: [],
      history: [{ at: P0, status: "placed", by: "customer" }], msgs: [{ at: P0, by: "customer", text: "Placed with this note." }, { at: T(30), by: "desk", text: "Yes." }] };
    const th = { u: U1, at: T(30), msgs: [{ at: T(30), by: "desk", text: "Until five." }] };
    /* 1 */
    const s1 = decideCustomer(order, "say", { pic: ID, doc: 2048, rid: R }, [order], NOW), t1 = decideThread(th, { pic: ID, doc: 2048, rid: R }, "customer", NOW, U1);
    const d1 = decideDesk(order, { pic: ID, doc: 2048 }, NOW), h1 = decideThread(th, { pic: ID, doc: 2048, rid: R }, "desk", NOW, U1);
    const ends = [decideCustomer(order, "say", { pic: ID, doc: DOC_MIN, rid: R }, [order], NOW), decideCustomer(order, "say", { pic: ID, doc: DOC_MAX, rid: R }, [order], NOW)].map(code);
    const bad1 = [decideCustomer(order, "say", { pic: ID, doc: DOC_MIN - 1, rid: R }, [order], NOW), decideCustomer(order, "say", { pic: ID, doc: DOC_MAX + 1, rid: R }, [order], NOW),
      decideCustomer(order, "say", { pic: ID, doc: "2048", rid: R }, [order], NOW), decideCustomer(order, "say", { pic: ID, doc: 20.5, rid: R }, [order], NOW),
      decideCustomer(order, "say", { pics: [ID, ID2], doc: 2048, rid: R }, [order], NOW), decideCustomer(order, "say", { pic: ID, doc: 2048, text: "This one.", rid: R }, [order], NOW),
      decideCustomer(order, "say", { pic: ID, doc: 2048, re: "d:" + T(30), rid: R }, [order], NOW), decideThread(th, { pic: ID, doc: 2048, text: "This.", rid: R }, "customer", NOW, U1),
      decideThread(th, { pic: ID, doc: 5, rid: R }, "customer", NOW, U1), decideDesk(order, { pic: ID, doc: 3 }, NOW),
      decideThread(th, { pics: [ID, ID2], doc: 2048, rid: R }, "desk", NOW, U1)].map(code);
    ok(FILE_WORDS === "PDF" && J(s1.ev) === J({ kind: "say", at: NOW, by: "customer", text: "PDF", pic: ID, doc: 2048 })
      && J(t1.ev) === J({ kind: "tsay", at: NOW, by: "customer", text: "PDF", u: U1, pic: ID, doc: 2048 })
      && J(d1.ev) === J({ kind: "say", at: NOW, by: "desk", text: "PDF", pic: ID, doc: 2048 }) && J(h1.ev) === J({ kind: "tsay", at: NOW, by: "desk", text: "PDF", u: U1, pic: ID, doc: 2048 })
      && J(ends) === J([[0, "ev"], [0, "ev"]])
      && J(bad1) === J([[400, "photoBad"], [400, "photoBad"], [400, "photoBad"], [400, "photoBad"], [400, "photoBad"], [400, "fileAlone"], [400, "fileAlone"], [400, "fileAlone"],
        [400, "photoBad"], [400, "photoBad"], [400, "photoBad"]]),
      "A1 their say and his line naming a PDF, its id and the bytes sealed, is one line whose words say PDF, on an order and on their messages, from DOC_MIN to DOC_MAX bytes; "
      + "a size under or over them, not a whole number, beside an album, and words or a quote beside it are refused: " + J([s1, t1, d1, h1, ends, bad1]));
    /* 2 */
    const F = { at: T(10), by: "customer", text: "PDF", pic: ID, doc: 2048 };
    const doc = Object.assign(copy(order), { msgs: order.msgs.concat([F]) });
    const views = [lineView(F), lineView(Object.assign({}, F, { doc: 3 })), lineView(Object.assign({}, F, { doc: "2048" })), lineView({ at: F.at, by: "customer", text: "2 photos", pics: [ID, ID2], doc: 2048 })];
    const quote = quoteOf(doc.msgs, "c:" + T(10)), ed = decideLine(doc, "edit", "c:" + T(10), { text: "A caption." }, "customer", NOW, false, P0);
    const del = decideLine(doc, "del", "c:" + T(10), {}, "customer", NOW, false, P0), tdel = decideLine({ u: U1, msgs: [F] }, "del", "c:" + T(10), {}, "customer", NOW, true, null);
    const plain = { at: F.at, by: "customer", text: "PDF", pic: ID };
    ok(J(views) === J([F, plain, plain, { at: F.at, by: "customer", text: "2 photos", pics: [ID, ID2] }]) && !!quote && quote.text === "PDF" && J(code(ed)) === J([409, "picEdit"])
      && !!del.ev && del.ev.kind === "saycut" && del.ev.pic === ID && !!tdel.ev && tdel.ev.kind === "tcut" && tdel.ev.pic === ID,
      "A2 their page is handed a PDF line's size (and none that is not one, nor on an album), a quote of it says PDF, it is never edited, and its delete names its id: "
      + J([views, quote, ed, del, tdel]));
    /* 3, its base64: read in runs, so the largest is measured even where the engine compiles a pattern without its shortcut (a process
       that has compiled much; a child asks V8 for that state), and what it takes and refuses is what one pattern over the whole did, at every seam */
    const kid = spawnSync(process.execPath, ["--no-regexp-optimization", "--input-type=module", "-e", "const { fileShape } = await import(process.argv[1]);"
      + "const at = (n) => ({ v: 1, epk: 'A'.repeat(88), iv: 'A'.repeat(16), ct: 'Q'.repeat(n) }); console.log(fileShape(at(+process.argv[2])));",
      new URL("../stmt/photo.js", import.meta.url).href, String(Math.floor((DOC_MAX + 16) / 3) * 4)], { encoding: "utf8" });
    const WHOLE = /^[A-Za-z0-9+/]+={0,2}$/, seams = [];
    for (const n of [64, 8188, 8192, 8196, 16384, 16388, 24580]) for (const i of [null, 0, 8187, 8191, 8192, 8193, 16383, 16384, n - 3, n - 2, n - 1]) for (const c of ["=", "==", "-", "\n"]) {
      if (i !== null && i + c.length > n) continue;
      const base = "Q".repeat(n), ct = i === null ? base : base.slice(0, i) + c + base.slice(i + c.length);
      if (fileShape(Object.assign({}, { v: 1, epk: "A".repeat(88), iv: "A".repeat(16) }, { ct })) !== WHOLE.test(ct)) seams.push([n, i, c]);
    }
    const said = String(kid.stdout || "").trim();
    ok(said === "true" && !seams.length, "A3 the largest PDF's base64 is measured without running out of room, whatever the engine has compiled, and every seam is read as one pattern reads it: "
      + J([said, (String(kid.stderr || "").match(/RangeError[^\n]*/) || [""])[0], seams.slice(0, 6)]));
    /* 3: theirs */
    const packed = pack(NAME, PDF), sF = await seal(slipPub, packed), idF = await slipId(sF.ct);
    const took = await takePhoto({ file: sF, rid: R });
    const tiny = await seal(slipPub, enc("%PDF-"));
    /* the bytes sealed are the ciphertext less its padding and tag, whichever padding its length leaves */
    const pads = await Promise.all([0, 1, 2].map(async (k) => { const p = pack(NAME, enc("%PDF-1.4" + " ".repeat(k))), sp = await seal(slipPub, p); return [sp.ct.replace(/[^=]/g, "").length, docOf(sp.ct) === p.length]; }));
    const bad3 = [await takePhoto({ file: Object.assign({}, sF, { ct: "A".repeat(FILE_MAX + 4) }), rid: R }), await takePhoto({ file: Object.assign({}, sF, { epk: "QQ==" }), rid: R }),
      await takePhoto({ file: tiny, rid: R }), await takePhoto({ file: sF, photo: sF, rid: R }), await takePhoto({ file: sF, photos: [sF, sF], rid: R }),
      await takePhoto({ file: sF, text: "This.", rid: R }), await takePhoto({ file: sF, re: "d:" + T(30), rid: R }), await takePhoto({ pic: idF, doc: 50, rid: R }),
      await takePhoto({ text: "Hello.", doc: 50, rid: R }), await takePhoto({ file: "a PDF", rid: R })].map(code);
    const kv = new Store(), env = { STMT: kv, SIGNINS: signIns(kv) }, keys = () => [...kv.values.keys()].sort();
    const kNone = await keepPhotos(env, U1, took, { msgs: [] }), after0 = keys();
    const kOne = await keepPhotos(env, U1, took, { msgs: [{ at: NOW, by: "customer", text: "PDF", pic: idF, doc: packed.length }] }), after1 = keys(), ttl = kv.opts.get(picKey(U1, idF));
    const kept = kv.values.get(picKey(U1, idF)), opened = kept ? await unseal(slipKeys.privateKey, JSON.parse(kept), "salt-photo v1") : null;
    await dropPhotos(env, U1, { unpic: idF }); const after2 = keys();
    ok(!!took.photo && J(took.body) === J({ rid: R, pic: idF, doc: packed.length }) && docOf(sF.ct) === packed.length && took.photo.id === idF && J(JSON.parse(took.photo.value)) === J(sF)
      && fileShape(sF) && !fileShape(tiny) && J(pads.map((x) => x[0]).sort()) === J([0, 1, 2]) && pads.every((x) => x[1])
      && J(bad3) === J([[413, "fileBig"], [400, "fileBad"], [400, "fileBad"], [400, "fileBad"], [400, "fileBad"], [400, "fileAlone"], [400, "fileAlone"], [400, "photoBad"], [400, "photoBad"], [400, "fileBad"]])
      && PHOTO_BODY_MAX >= FILE_MAX + 1024 && photoTooBig(new Request("https://c.test/thread", { method: "POST", headers: { "content-length": String(FILE_MAX + 1024) } })) === null
      && J(code(photoTooBig(new Request("https://c.test/thread", { method: "POST", headers: { "content-length": String(PHOTO_BODY_MAX + 1) } })))) === J([413, "photoBig"])
      && kNone === false && J(after0) === J([]) && kOne === true && J(after1) === J([picKey(U1, idF)]) && !!ttl && ttl.expirationTtl === 30 * 86400 && same(opened, packed) && J(after2) === J([]),
      "A3 takePhoto swaps their sealed PDF for its id and the bytes sealed and hands it back; one over FILE_MAX, of another shape, under DOC_MIN bytes, beside a photo or an album, "
      + "beside words or a quote, a body naming its size and a PDF that is no object are refused; a body of the largest fits; it is filed 30 days once the line names it, sealed, and taken back: "
      + J([took.body, bad3, pads, kNone, kOne, after1, ttl, !!opened, after2]));
    /* 3b: his */
    const packed2 = pack(NAME2, PDF2), oF = await sealOut(readers, packed2), oid = await slipId(oF.ct), tookO = await takeOutPhoto({ rid: R, file: oF });
    const tryOut = async (b) => { try { return await takeOutPhoto(b); } catch (e) { return { status: "threw" }; } };
    const oTiny = await sealOut(readers, enc("%PDF-"));
    const bad3b = [await tryOut({ rid: R, file: oF, message: "Here." }), await tryOut({ rid: R, file: oF, photo: oF }), await tryOut({ rid: R, file: Object.assign({}, oF, { ct: "A".repeat(FILE_MAX + 4) }) }),
      await tryOut({ rid: R, file: sF }), await tryOut({ rid: R, file: oTiny }), await tryOut({ rid: R, file: Object.assign({}, oF, { to: oF.to.slice(0, 1) }) }),
      await tryOut({ rid: R, pic: oid, doc: 50 })].map((x) => x.status || 0);
    const kv2 = new Store(), env2 = { STMT: kv2, SIGNINS: signIns(kv2) }, keys2 = () => [...kv2.values.keys()].sort();
    kv2.refuse = (k) => k === opicKey(U1, oid);
    const oRefused = await keepPhotosOut(env2, U1, tookO, { msgs: [{ pic: oid, doc: packed2.length }] }), oPart = keys2();
    const oAll = await keepPhotosOut(env2, U1, tookO, { msgs: [{ pic: oid, doc: packed2.length }] }), oKept = keys2();
    const oOpen = kv2.values.get(opicKey(U1, oid)) ? await openOut(phone.privateKey, phoneKid, JSON.parse(kv2.values.get(opicKey(U1, oid)))) : null;
    await dropPhotosOut(env2, U1, { unpic: oid }); const oLeft = keys2();
    ok(!!tookO.photo && J(tookO.body) === J({ pic: oid, doc: packed2.length, rid: R }) && J(JSON.parse(tookO.photo.value)) === J(oF) && J(bad3b) === J([400, 400, 413, 400, 400, 400, 400])
      && oRefused === null && J(oPart) === J([]) && oAll === true && J(oKept) === J([opicKey(U1, oid)]) && same(oOpen, packed2) && J(oLeft) === J([]),
      "A3 takeOutPhoto swaps his sealed PDF for its id and the bytes sealed beside its request id and hands it back; words, a photo beside it, one over FILE_MAX, their own seal, "
      + "one under DOC_MIN bytes, one with no wrap for him and a body naming its size are refused; it is filed at opic: (null where the store refused it, then filed), and taken back: "
      + J([tookO.body, bad3b, oRefused, oAll, oKept, !!oOpen, oLeft]));
  }

  /* 4 and 5: the whole road, their phone's and Salt Admin's */
  {
    const store = new Store(), queue = new Store();
    const team = "chat-file-fixture", audience = "chat-file-audience", kid = "chat-file-key";
    const signing = await webcrypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
    const publicKey = await webcrypto.subtle.exportKey("jwk", signing.publicKey);
    const pushSigning = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const env = { STMT: store, SIGNINS: signIns(store), ACCESS_TEAM: team, ACCESS_AUD: audience, STMT_MASTER: "chat-file-local-master",
      STMT_DESK_KEY: "chat-file-desk-test-capability-0000001", COUNTER_MAKER_KEY: "chat-file-maker-test-capability-000001",
      STMT_VAPID_PRIVATE_JWK: J(await webcrypto.subtle.exportKey("jwk", pushSigning.privateKey)), STMT_VAPID_PUBLIC_KEY: "chat-file-public-push-key" };
    const harness = orderBook(env); env.ORDERBOOK = harness.ns;
    const deskEnv = { SALT_QUEUE: queue, COUNTER_MAKER_KEY: env.COUNTER_MAKER_KEY, STMT_DESK_KEY: env.STMT_DESK_KEY,
      STMT_SITE: { fetch: (url, init) => counter.fetch(new Request(url, init), env) } };
    env.DESK_MAKER = { fetch: (request) => desk.fetch(request, deskEnv, { waitUntil() {} }) };
    const owner_ = readFileSync(new URL("../stmt/maker.js", import.meta.url), "utf8").match(/OWNER_EMAIL = "([^"]+)"/)[1];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      if (String(url) === "https://" + team + ".cloudflareaccess.com/cdn-cgi/access/certs") return Response.json({ keys: [{ ...publicKey, kid }] });
      if (String(url) === "https://push.fixture.test/send") return new Response(null, { status: 201 });
      throw new Error("Unexpected chat file fixture request: " + url);
    };
    try {
      const header = Buffer.from(J({ alg: "RS256", kid })).toString("base64url");
      const claims = Buffer.from(J({ iss: "https://" + team + ".cloudflareaccess.com", aud: [audience], email: owner_, exp: Math.floor(Date.now() / 1000) + 600 })).toString("base64url");
      const jwt = header + "." + claims + "." + Buffer.from(await webcrypto.subtle.sign("RSASSA-PKCS1-v1_5", signing.privateKey, enc(header + "." + claims))).toString("base64url");
      const owner = async (path, body) => { const r = await counter.fetch(new Request("https://counter.fixture.test" + path, { method: body === undefined ? "GET" : "POST",
        headers: { "cf-access-jwt-assertion": jwt, "content-type": "application/json" }, ...(body === undefined ? {} : { body: J(body) }) }), env); return Object.assign({ http: r.status }, await r.json().catch(() => ({}))); };
      const sessionOf = async (u, password) => (await (await counter.fetch(new Request("https://counter.fixture.test/open", { method: "POST", headers: { "content-type": "application/json" },
        body: J({ u, password }) }), env)).json()).session;
      const as = (session) => async (path, body) => { const r = await counter.fetch(new Request("https://counter.fixture.test" + path, { method: body === undefined ? "GET" : "POST",
        headers: { "X-Stmt-Session": session, "content-type": "application/json" }, ...(body === undefined ? {} : { body: J(body) }) }), env); return Object.assign({ http: r.status }, await r.json().catch(() => ({}))); };
      const password = C.newPassword(), ck = await C.contentKey("chat-file-fixture", U1);
      await store.put("u:" + U1, J({ u: U1, verifier: await C.makeVerifier(password), wrap: await C.wrapKey(password, ck), env: await C.encryptWith(ck, J({ statements: [] })) }));
      const me = as(await sessionOf(U1, password));
      const n = { i: 0 }, R = () => rid("cf-e2e-" + (++n.i));
      const theirs = (u) => [...store.values.keys()].filter((k) => k.startsWith("pic:" + u + ":")).sort(), his = (u) => [...store.values.keys()].filter((k) => k.startsWith("opic:" + u + ":")).sort();
      const lastOf = (x) => { const m = (x.thread || x.order || {}).msgs || []; return m[m.length - 1]; };
      const OAT = ago(3600), oid = "20261221090000-cfe2";
      harness.book.append(null, U1, oid, { kind: "copy", at: OAT, order: { id: oid, u: U1, at: OAT, status: "acknowledged", product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, mode: "collect",
        paid: 0, moved: 0, payments: [], history: [{ at: OAT, status: "placed", by: "customer" }, { at: OAT, status: "acknowledged", by: "desk" }],
        msgs: [{ at: OAT, by: "customer", text: "Placed with this note." }] } }, null);
      /* 4: theirs, on their messages: filed with its line, read and opened by Salt Admin, words beside it refused, their delete takes it */
      const pA = pack(NAME, PDF), sA = await seal(slipPub, pA), idA = await slipId(sA.ct);
      const a = await me("/thread", { file: sA, rid: R() }), aLine = lastOf(a), stored0 = theirs(U1), ttl = store.opts.get(picKey(U1, idA));
      const words = await me("/thread", { file: sA, text: "And this.", rid: R() }), storedW = theirs(U1);
      const read = await owner("/all/maker/pics/" + U1 + "/" + idA), opened = read.photo ? await unseal(slipKeys.privateKey, read.photo, "salt-photo v1") : null;
      const hisWay = await owner("/all/maker/threads/" + U1, { rid: R(), file: sA });
      const cut = await me("/thread", { del: "c:" + (aLine && aLine.at), rid: R() }), after = theirs(U1);
      ok(a.http === 200 && !!aLine && J([aLine.text, aLine.pic, aLine.doc]) === J(["PDF", idA, pA.length]) && J(stored0) === J([picKey(U1, idA)]) && !!ttl && ttl.expirationTtl === 30 * 86400
        && words.http === 400 && words.code === "fileAlone" && J(storedW) === J(stored0) && read.http === 200 && same(opened, pA) && hisWay.http === 400
        && cut.http === 200 && J(after) === J([]),
        "A4 their PDF on their messages is one line saying PDF with its size, filed 30 days with it; Salt Admin reads it and it opens under his slip key to its name and the PDF; "
        + "words beside it are refused, his road refuses their seal, and their delete takes it: " + J([a.http, aLine, stored0, ttl, words.code, read.http, !!opened, hisWay.http, cut.http, after]));
      /* on an order: by their own road, then their delete; a practice account's stands in its fixture, filed nowhere, and his is refused there */
      const pB = pack(NAME2, PDF2), sB = await seal(slipPub, pB), idB = await slipId(sB.ct);
      const osay = await me("/orders/" + oid + "/say", { file: sB, rid: R() }), oLine = lastOf(osay), oStored = theirs(U1);
      const oCut = await me("/orders/" + oid + "/unsay", { line: "c:" + (oLine && oLine.at), rid: R() }), oAfter = theirs(U1);
      const fk = await C.contentKey("chat-file-test-account", TEST_USER), fw = await C.wrapKey(TEST_PASS, fk);
      await store.put("u:" + TEST_USER, J({ u: TEST_USER, test: true, wrap: fw, verifier: await C.makeVerifier(TEST_PASS), env: await C.encryptWith(fk, J({ statements: [] })) }));
      await store.put(fixKey(TEST_USER), J(await sealFixture(build(new Date("2026-10-01T01:00:00.000Z")), { wrap: fw }, TEST_PASS)));
      const ex = as(await sessionOf(TEST_USER, TEST_PASS));
      const xs = await ex("/thread", { file: sB, rid: R() }), xt = await exampleThread(env, TEST_USER), xl = xt.msgs[xt.msgs.length - 1];
      const xHis = await owner("/all/maker/threads/" + TEST_USER, { rid: R(), file: await sealOut(readers, pB) });
      ok(osay.http === 200 && !!oLine && J([oLine.text, oLine.pic, oLine.doc]) === J(["PDF", idB, pB.length]) && J(oStored) === J([picKey(U1, idB)])
        && oCut.http === 200 && J(oAfter) === J([]) && xs.http === 200 && !!xl && J([xl.text, xl.pic, xl.doc]) === J(["PDF", idB, pB.length]) && J(theirs(TEST_USER)) === J([])
        && xHis.http === 400 && J(his(TEST_USER)) === J([]),
        "A4 on an order their PDF is filed with its line by their own road and their delete takes it; a practice account's stands in its fixture, filed nowhere, and his is refused there: "
        + J([osay.http, oLine, oStored, oCut.http, oAfter, xs.http, xl, xHis.http, xHis.error]));
      /* 5: his. On their chat, sent again under its request id; their page reads it and opens its own wrap; words beside it refused; his delete */
      const pH = pack(NAME2, PDF2), oF = await sealOut(readers, pH), hid = await slipId(oF.ct), R1 = R();
      const h = await owner("/all/maker/threads/" + U1, { rid: R1, file: oF }), h2 = await owner("/all/maker/threads/" + U1, { rid: R1, file: oF });
      const hLines = ((h2.thread && h2.thread.msgs) || []).filter((m) => m.by === "desk" && m.pic), hStored = his(U1);
      const hWords = await owner("/all/maker/threads/" + U1, { rid: R(), file: oF, message: "Here." });
      const got = await me("/pics/" + hid), gOpen = got.photo ? await openOut(phone.privateKey, phoneKid, got.photo) : null;
      const hRead = await owner("/all/maker/opics/" + U1 + "/" + hid), hOpen = hRead.photo ? await openOut(hisKeys.privateKey, "his", hRead.photo) : null;
      const view = await me("/thread"), vLine = ((view.thread && view.thread.msgs) || []).find((m) => m.pic === hid);
      const hCut = await owner("/all/maker/threads/" + U1, { rid: R(), del: "d:" + (hLines[0] && hLines[0].at) }), hAfter = his(U1);
      ok(h.http === 200 && h2.http === 200 && J(hLines.map((m) => [m.text, m.pic, m.doc])) === J([["PDF", hid, pH.length]]) && J(hStored) === J([opicKey(U1, hid)]) && J(theirs(U1)) === J([])
        && hWords.http === 400 && got.http === 200 && same(gOpen, pH) && hRead.http === 200 && same(hOpen, pH) && !!vLine && vLine.doc === pH.length
        && hCut.http === 200 && J(hAfter) === J([]),
        "A5 his PDF on their chat lands once under its request id as one line saying PDF with its size, filed apart from theirs; words beside it are refused; their page is handed "
        + "its size, reads it and opens its own wrap to its name and the PDF, Salt Admin reads it, and his delete takes it: "
        + J([h.http, h2.http, hLines, hStored, hWords.http, got.http, !!gOpen, hRead.http, !!hOpen, vLine, hCut.http, hAfter]));
      /* on an order: by the order's move, once under its request id; the store refusing it answers 503 and the retry files it */
      const oG = await sealOut(readers, pA), gid = await slipId(oG.ct), R2 = R();
      store.refuse = (k) => k === opicKey(U1, gid);
      const m1 = await owner("/all/maker/orders/" + oid + "/move", { rid: R2, file: oG }), mPart = his(U1);
      const m2 = await owner("/all/maker/orders/" + oid + "/move", { rid: R2, file: oG }), mAll = his(U1);
      const mLines = ((m2.order && m2.order.msgs) || []).filter((m) => m.by === "desk" && m.pic);
      const mCut = await owner("/all/maker/orders/" + oid + "/move", { rid: R(), del: "d:" + (mLines[0] && mLines[0].at) }), mAfter = his(U1);
      ok(m1.http === 503 && J(mPart) === J([]) && m2.http === 200 && J(mAll) === J([opicKey(U1, gid)]) && J(mLines.map((m) => [m.text, m.pic, m.doc])) === J([["PDF", gid, pA.length]])
        && mCut.http === 200 && J(mAfter) === J([]),
        "A5 on an order his PDF goes by the order's move: the store refusing it answers 503, the retry under the same request id files it as one line, and his delete takes it: "
        + J([m1.http, m1.error, mPart, m2.http, mAll, mLines, mCut.http, mAfter]));
    } finally { globalThis.fetch = originalFetch; harness.db.close(); }
  }

  /* ---------------- B. Salt Counter ---------------- */
  {
    const P = await import("../stmt/page.js");
    const { JSDOM } = await import("jsdom");
    const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await sleep(15); return !!f(); };
    const settle = () => sleep(150);
    const answer = (status, j) => ({ ok: status < 300, status, json: async () => j });
    const u = U1, pass = "fixture-pass-cf", ck = await C.contentKey("test-secret", u);
    const prices = { at: new Date().toISOString(), week: { monday: "2026-12-14", label: "14 to 20 Dec 2026" }, soon: [], products: [{ product: "salt", unit: "unit", basis: "yours", rate: 10, orders: 1, sizes: [{ q: 1, price: 10 }] }] };
    const opened = { ok: true, assoc: false, wrap: await C.wrapKey(pass, ck), session: "sess-cf-abcdefghij", env: await C.encryptWith(ck, J({ statements: [] })), prices: await C.encryptWith(ck, J(prices)) };
    const A = ago(3600), B = ago(1800), OLD = ago(1700), H1 = ago(1500), H2 = ago(1400), H3 = ago(1300), TA = ago(2000);
    const [I1, I2, I4, X1] = ["1", "2", "4", "8"].map((c) => c.repeat(32));
    const known = await webcrypto.subtle.generateKey(E, false, ["deriveBits"]), knownPub = await pubOf(known), knownKid = await kidOf(knownPub.x, knownPub.y);
    const other = await webcrypto.subtle.generateKey(E, true, ["deriveBits"]), otherPub = await pubOf(other), otherKid = await kidOf(otherPub.x, otherPub.y);
    const idb = fakeIdb(); await new Promise((res) => { const qq = idb.open("salt-photo-keys", 1); qq.onupgradeneeded = () => qq.result.createObjectStore("keys"); qq.onsuccess = res; });
    idb.dbs.get("salt-photo-keys").stores.get("keys").set(u, { priv: known.privateKey, x: knownPub.x, y: knownPub.y, kid: knownKid, filed: Date.now() });
    const toMe = [{ kid: knownKid, ...knownPub }, { kid: "his", ...hisPub }], toOther = [{ kid: otherKid, ...otherPub }, { kid: "his", ...hisPub }];
    const sealed = { [I1]: await sealOut(toMe, pack(NAME2, PDF2)), [I4]: await sealOut(toOther, pack(NAME2, PDF2)) };
    const O = { id: "20261221100000-cf02", product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, paid: 0, moved: 0, mode: "collect", status: "acknowledged",
      at: A, history: [{ at: A, status: "placed", by: "customer" }, { at: A, status: "acknowledged", by: "desk" }], seen: { customer: H3, desk: OLD },
      msgs: [{ at: A, by: "customer", text: "Placed with this note." }, { at: B, by: "desk", text: "Yes, after two." }, { at: OLD, by: "customer", text: "PDF", pic: X1, doc: 2048 },
        { at: H1, by: "desk", text: "PDF", pic: I1, doc: 3072 }, { at: H2, by: "desk", text: "PDF", pic: I4, doc: 3072 }, { at: H3, by: "desk", text: "PDF", pic: I2, doc: 3072 }] };
    const TH = { at: TA, msgs: [{ at: TA, by: "customer", text: "Is it the blue sack?" }], seen: { customer: TA } };
    const posts = [], s = { picReads: {} }, gave = [], blobs = [];
    const land = async (doc, body) => {
      const at = new Date().toISOString();
      doc.msgs.push(body.file ? { at, by: "customer", text: "PDF", pic: await slipId(body.file.ct), doc: docOf(body.file.ct) } : { at, by: "customer", text: body.text });
    };
    const dom = new JSDOM(P.landingPage(u, "nce", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
      try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
      if (!win.TextEncoder) win.TextEncoder = TextEncoder;
      win.TextDecoder = TextDecoder;
      win.indexedDB = idb;
      win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
      win.Element.prototype.getClientRects = function () { for (let e = this; e; e = e.parentElement) if (e.hidden) return []; return [{ top: 0, left: 0, right: 1, bottom: 1, width: 1, height: 1 }]; };
      Object.defineProperty(win.navigator, "clipboard", { configurable: true, value: { writeText: async () => {} } });
      /* the PDF handed over: this phone has no share sheet for files here, so it is saved under its name (an anchor's download), its bytes read back */
      win.URL.createObjectURL = (b) => { blobs.push(b); return "blob:counter-" + blobs.length; };
      win.URL.revokeObjectURL = () => {};
      win.HTMLAnchorElement.prototype.click = function () { gave.push({ href: this.getAttribute("href"), name: this.download }); };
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
    const gift = async (i) => { const g = gave[i], b = g && blobs[Number(String(g.href).replace("blob:counter-", "")) - 1]; return g ? [g.name, same(b ? await bytesOf(w, b) : null, i === 0 ? PDF : PDF2), b && b.type] : null; };
    try {
      d.getElementById("un").value = u; d.getElementById("pw").value = pass;
      d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => d.querySelector("#pPrices .pmark"));
      d.querySelector('button[data-t="order"]').click();
      await until(() => d.querySelector('#pOrder [data-row="' + O.id + '"]'));
      d.querySelector('#pOrder [data-row="' + O.id + '"]').click();
      const scr = () => d.querySelector('#pOrder .oscreen[data-order="' + O.id + '"]');
      await until(() => scr() && scr().querySelector('[data-part="thread"] .amb-msg')); await settle();
      const say = () => scr().querySelector("input[data-say]"), ref = () => scr().querySelector(".osay .amb-compose__ref");
      const add = () => scr().querySelector('[data-pic-add="' + O.id + '"]'), docIn = () => scr().querySelector('[data-doc-file="' + O.id + '"]');
      const said = () => posts.filter((x) => /\/say$/.test(x.r) || (x.r === "/thread" && !x.body.seen)), saidLine = () => t(scr().querySelector("[data-said]"));
      const choose = (inp, f) => { if (!inp) return; Object.defineProperty(inp, "files", { configurable: true, value: [f] }); inp.dispatchEvent(new w.Event("change", { bubbles: true })); };
      const pdfFile = (name, bytes = PDF) => new w.File([bytes], name, { type: "application/pdf" });
      const li = (at) => { const b = scr().querySelector('[data-line="' + at + '"]'); return b ? b.closest("li.amb-msg") : null; };
      const fileOf = (l) => { const f = q(l, ".amb-msg__text > .amb-msg__file"); return f ? [useOf(f), t(q(f, ".amb-msg__file-name")), t(q(f, ".amb-msg__file-meta"))] : null; };
      /* 6 */
      await until(() => add());
      const menu = add() && d.getElementById(add().getAttribute("aria-controls"));
      const menu6 = [add() && add().getAttribute("aria-label"), useOf(add()), add() && add().parentElement.className, !!menu && menu.parentElement === add().parentElement,
        [...((menu && menu.children) || [])].map((r) => [r.getAttribute("data-attach"), t(r), useOf(r)]), docIn() && docIn().accept, docIn() && docIn().multiple];
      const notPdf = pdfFile("notes.pdf", enc("Hello, this is no PDF."));
      choose(docIn(), notPdf); await until(() => saidLine() === "That is not a PDF. Choose a PDF."); await settle();
      const not6 = [saidLine(), !!ref()];
      const big = pdfFile("big.pdf"); Object.defineProperty(big, "size", { value: 10 * 1024 * 1024 + 1 });
      choose(docIn(), big); await until(() => saidLine() === "That PDF is over 10 MB. Choose a smaller one."); await settle();
      const big6 = [saidLine(), !!ref()];
      const refText = () => t(q(ref(), ".amb-compose__ref-text"));
      choose(docIn(), pdfFile(LONG)); await until(() => ref() && q(ref(), ".amb-compose__ref-file")); await settle();
      const long6 = refText();
      choose(docIn(), pdfFile(NAME)); await until(() => ref() && refText().startsWith(NAME)); await settle();
      const tile = ref() && ref().firstElementChild;
      const ready6 = [tile && tile.getAttribute("class"), useOf(tile), tile && tile.getAttribute("aria-hidden"), t(q(ref(), ".amb-compose__ref-text")), ref() && ref().lastElementChild.getAttribute("aria-label"), said().length];
      ok(J(menu6) === J(["Attach", "#amb-plus", "amb-menu-at", true, [["pic", "Photos", "#amb-image"], ["doc", "PDF", "#amb-doc"]], "application/pdf,.pdf", false])
        && J(not6) === J(["That is not a PDF. Choose a PDF.", false]) && J(big6) === J(["That PDF is over 10 MB. Choose a smaller one.", false])
        && J(ready6) === J(["amb-icon amb-compose__ref-file", "#amb-doc", "true", NAME + " ready to send, sealed so only we can open it", "Remove the PDF", 0])
        && long6 === LONG_CUT + " ready to send, sealed so only we can open it",
        "B6 one circle attaches, its menu Photos and PDF, PDF opening a picker of one PDF; a file that does not begin as a PDF does, or is over 10 MB, is refused and says why; "
        + "a PDF chosen stands ready first in the reply line as its tile, its name beside it, with Remove the PDF; a name past 120 letters keeps its first 116 and .pdf, "
        + "with no mark that turns or hides letters: " + J([menu6, not6, big6, ready6, long6]));
      /* 7 */
      say().value = "The gate pass."; say().dispatchEvent(new w.Event("input", { bubbles: true }));
      say().form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      const mineLi = () => [...scr().querySelectorAll('[data-part="thread"] li.amb-msg')].find((l) => t(q(l, ".amb-msg__file-name")) === NAME);
      await until(() => said().length === 2 && mineLi()); await settle();
      const p0 = said()[0], p1 = said()[1], fs = p0 && p0.body.file;
      const pt = fs ? await unseal(slipKeys.privateKey, fs, "salt-photo v1") : null, asSlip = fs ? await unseal(slipKeys.privateKey, fs, "salt-slip v1") : "none";
      const sent7 = [p0 && p0.r, p0 && Object.keys(p0.body).sort().join(","), same(pt, pack(NAME, PDF)), asSlip, p1 && Object.keys(p1.body).sort().join(","), p1 && p1.body.text, say().value, !!ref()];
      const m7 = mineLi(), line7 = [fileOf(m7), actsOf(m7, "data-line-act")];
      const o7 = q(m7, '[data-line-act="open"]'); if (o7) o7.click(); await settle();
      const gave7 = await gift(0);
      const old7 = li("c:" + OLD), oldLine = [fileOf(old7), actsOf(old7, "data-line-act")];
      ok(J(sent7) === J(["/orders/" + O.id + "/say", "file,rid", true, null, "rid,text", "The gate pass.", "", false])
        && J(line7) === J([["#amb-doc", NAME, "PDF, 1 KB"], ["open", "reply", "del"]]) && J(gave7) === J([NAME, true, "application/pdf"])
        && J(oldLine) === J([["#amb-lock", "PDF", "Sent sealed, 2 KB"], ["reply"]]),
        "B7 Send sends the PDF alone, sealed under 'salt-photo v1' (never as a slip) to its name and the PDF, then the words; the line is a file with its name and size, with Open "
        + "first, Reply and Delete and no Copy or Edit; Open hands the PDF over under its name; one this visit did not send says it went sealed, with nothing to open: "
        + J([sent7, line7, gave7, oldLine]));
      /* 8: his PDFs. One sealed to this phone opens only when asked; one sealed to another phone; one no longer kept */
      const h1 = () => li("d:" + H1), h2 = () => li("d:" + H2), h3 = () => li("d:" + H3);
      const before8 = [fileOf(h1()), actsOf(h1(), "data-line-act"), fileOf(h2()), s.picReads[I1] || 0, s.picReads[I4] || 0, s.picReads[I2] || 0];
      const o8 = q(h1(), '[data-line-act="open"]'); if (o8) o8.click();
      const sh = () => d.getElementById("picSheet"), go = () => q(sh(), "[data-doc-give]"), shut = () => q(sh(), ".amb-sheet__head button.amb-circle");
      const close8 = async () => { if (shut()) shut().click(); await settle(); };
      await until(() => go() && !go().hidden); await settle();
      const sheet8 = [t(q(sh(), ".amb-sheet__title")), t(q(sh(), '.amb-sheet__body [role="status"]')), (shut() && shut().getAttribute("aria-label")), t(go()), s.picReads[I1]];
      if (go()) go().click(); await settle();
      const gave8 = await gift(1);
      await close8();
      const after8 = [!sh(), fileOf(h1()), actsOf(h1(), "data-line-act")];
      const again = q(h1(), '[data-line-act="open"]'); if (again) again.click(); await settle();
      const again8 = [gave.length, !sh(), s.picReads[I1]];
      const o8b = q(h2(), '[data-line-act="open"]'); if (o8b) o8b.click();
      await until(() => sh() && /another phone/.test(t(q(sh(), '.amb-sheet__body [role="status"]')))); await settle();
      const other8 = [t(q(sh(), '.amb-sheet__body [role="status"]')), go() && go().hidden];
      await close8();
      const o8c = q(h3(), '[data-line-act="open"]'); if (o8c) o8c.click();
      await until(() => sh() && /no longer kept/.test(t(q(sh(), '.amb-sheet__body [role="status"]')))); await settle();
      const gone8 = [t(q(sh(), '.amb-sheet__body [role="status"]')), go() && go().hidden];
      await close8();
      const left8 = [fileOf(h2()), actsOf(h2(), "data-line-act"), fileOf(h3()), actsOf(h3(), "data-line-act")];
      ok(J(before8) === J([["#amb-doc", "PDF", "PDF, 3 KB"], ["open", "reply"], ["#amb-doc", "PDF", "PDF, 3 KB"], 0, 0, 0])
        && J(sheet8) === J(["PDF from us", NAME2 + ", 1 KB", "Close the PDF", "Open the PDF", 1]) && J(gave8) === J([NAME2, true, "application/pdf"])
        && J(after8) === J([true, ["#amb-doc", NAME2, "PDF, 1 KB"], ["open", "reply"]]) && J(again8) === J([3, true, 1])
        && J(other8) === J(["This PDF was sealed to another phone of yours, so it opens there.", true]) && J(gone8) === J(["This PDF is no longer kept.", true])
        && J(left8) === J([["#amb-lock", "PDF", "Sealed to another phone"], ["reply"], ["#amb-doc", "PDF", "No longer kept"], ["reply"]]),
        "B8 his PDF opens only when asked: nothing is read until Open, whose sheet reads it once, says its name and size and hands it over with Open the PDF; the line then names it and "
        + "Open hands it over at once with no second read; one sealed to another phone and one no longer kept say so in the sheet and on the line, with nothing to open: "
        + J([before8, sheet8, gave8, after8, again8, other8, gone8, left8]));
      /* 8b: their messages: a PDF goes the same way, on its own road */
      d.querySelector('[data-thread="1"]').click();
      await until(() => !d.getElementById("thSheet").hidden && !d.getElementById("thPicAt").hidden);
      const thRef = d.getElementById("thRef"), thAt = d.getElementById("thAttach");
      const thMenu = [...thAt.children].map((r) => [r.getAttribute("data-attach"), t(r)]);
      choose(d.getElementById("thDocIn"), pdfFile(LONG, BIG));
      await until(() => !thRef.hidden && q(thRef, ":scope > .amb-compose__ref-file"), 1500);
      const ready8 = [t(d.getElementById("thRefT")), d.getElementById("thRefX").getAttribute("aria-label")];
      const n8 = said().length;
      d.getElementById("thForm").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => said().length === n8 + 1 && [...d.getElementById("thLog").querySelectorAll(".amb-msg__file-name")].some((x) => t(x) === LONG_CUT), 1500); await settle();
      const tp = said()[n8], tOpen = tp && tp.body.file ? await unseal(slipKeys.privateKey, tp.body.file, "salt-photo v1") : null;
      /* the site takes the largest as it was sent, and its body is inside the cap */
      const took8 = tp && tp.body.file ? await takePhoto(JSON.parse(JSON.stringify(tp.body))) : {}, body8 = tp ? JSON.stringify(tp.body).length : 0;
      ok(J(thMenu) === J([["pic", "Photos"], ["doc", "PDF"]]) && J(ready8) === J([LONG_CUT + " ready to send, sealed so only we can open it", "Remove the PDF"]) && !!tp && tp.r === "/thread"
        && J(Object.keys(tp.body).sort()) === J(["file", "rid"]) && same(tOpen, pack(LONG_CUT, BIG)) && thRef.hidden
        && !!took8.body && took8.body.doc === pack(LONG_CUT, BIG).length && body8 > 10 * 1024 * 1024 && body8 <= PHOTO_BODY_MAX,
        "B8 their messages: Attach offers Photos and PDF, and a PDF chosen stands ready as its tile and goes alone, sealed to its name and the PDF, on its own road; "
        + "the largest, 10 MB under the longest name, is sealed whole, and the site takes its body, inside the cap: "
        + J([thMenu, ready8, tp && Object.keys(tp.body), !!tOpen, took8.body && took8.body.doc, body8, PHOTO_BODY_MAX]));
    } finally { w.close(); }
  }

  /* ---------------- C. Salt Admin ---------------- */
  {
    const fix = await slipFixture();
    const base = await webcrypto.subtle.importKey("raw", enc(fix.pass), "PBKDF2", false, ["deriveKey"]);
    const env0 = fix.envelope, aes = await webcrypto.subtle.deriveKey({ name: "PBKDF2", salt: Buffer.from(env0.salt, "base64"), iterations: 150000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const slipJwk = JSON.parse(new TextDecoder().decode(await webcrypto.subtle.decrypt({ name: "AES-GCM", iv: Buffer.from(env0.iv, "base64") }, aes, Buffer.from(env0.ct, "base64"))));
    const slipPriv = await webcrypto.subtle.importKey("jwk", slipJwk, E, false, ["deriveBits"]);
    const T1 = ago(1500), T2 = ago(1200), T5 = ago(900), T3 = ago(600), T4 = ago(300), [ID1, ID2, HS1] = ["1", "2", "8"].map((c) => c.repeat(32));
    const toBoth = [{ kid: phoneKid, ...phonePub }, { kid: "his", x: fix.pub.x, y: fix.pub.y }];
    const got = { [ID1]: await seal(fix.pub, pack(NAME, PDF)) }, hisGot = { [HS1]: await sealOut(toBoth, pack(NAME2, PDF2)) };
    /* a customer who read his sealed PDF and sent its ciphertext back as their own: their line names his id */
    got[HS1] = { v: 1, epk: (await seal(fix.pub, PDF)).epk, iv: hisGot[HS1].iv, ct: hisGot[HS1].ct };
    const lines = [{ by: "customer", at: T1, text: "PDF", pic: ID1, doc: 2048 }, { by: "customer", at: T2, text: "PDF", pic: ID2, doc: 2048 },
      { by: "customer", at: T5, text: "PDF", pic: HS1, doc: 2048 }, { by: "desk", at: T3, text: "PDF", pic: HS1, doc: 2048 }, { by: "customer", at: T4, text: "Is it the blue sack?" }];
    const st = { refuse: false }, shared = [], saved = [], made = [];
    const p = await richOwnerPage({ pageWork, slip: true, threads: () => ({ ok: true, threads: [{ u: U1, quiet: null, msgs: copy(lines) }] }),
      before: (w) => {
        /* this phone's share sheet takes files: what it is handed is kept to read back */
        Object.defineProperty(w.navigator, "canShare", { configurable: true, value: (o) => !!o && Array.isArray(o.files) });
        Object.defineProperty(w.navigator, "share", { configurable: true, value: async (o) => { shared.push(o.files[0]); } });
        /* and a computer's save: an anchor's download, its bytes read back */
        const mk = w.URL.createObjectURL;
        w.URL.createObjectURL = (b) => { made.push(b); return mk ? mk.call(w.URL, b) : "blob:admin-" + made.length; };
        if (!w.URL.revokeObjectURL) w.URL.revokeObjectURL = () => {};
        w.HTMLAnchorElement.prototype.click = function () { if (this.download) saved.push({ name: this.download, blob: made[made.length - 1] }); };
      },
      extra: (route, body) => {
        if (route === "/all/maker/slip/key") return { ok: true, key: fix.pub };
        if (route === "/all/maker/pkeys/" + U1) return { ok: true, keys: [{ kid: phoneKid, x: phonePub.x, y: phonePub.y, at: T1 }] };
        const pm = route.match(/^\/all\/maker\/pics\/[^/]+\/([0-9a-f]{32})$/);
        if (pm) return got[pm[1]] ? { ok: true, photo: got[pm[1]] } : { refuse: "that photo is not kept", status: 404 };
        const hm = route.match(/^\/all\/maker\/opics\/[^/]+\/([0-9a-f]{32})$/);
        if (hm) return hisGot[hm[1]] ? { ok: true, photo: hisGot[hm[1]] } : { refuse: "that photo is not kept", status: 404 };
        if (body && body.file && st.refuse) return { refuse: "the PDF could not be read; add it again", status: 400 };
        /* his PDF landed on their chat: the next read of the chat holds its line */
        if (body && body.file && route === "/all/maker/threads/" + U1) return slipId(body.file.ct).then((id) => { lines.push({ by: "desk", at: new Date().toISOString(), text: "PDF", pic: id, doc: docOf(body.file.ct) }); return undefined; });
        return undefined;
      } });
    try {
      const d = p.d, w = p.w;
      const until = async (f, n = 200) => { for (let i = 0; i < n && !f(); i++) { await p.work.quiet(); await sleep(5); } return !!f(); };
      const click = async (e) => { if (e) e.click(); await p.work.quiet(); };
      const share = async (i, bytes) => { const f = shared[i]; return f ? [f.name, f.type, same(await bytesOf(w, f), bytes)] : null; };
      await p.work.quiet();
      enter(d, "customers", "messages"); await p.work.quiet(); await p.work.quiet();
      await click(d.querySelector('#makerChatList [data-thread="' + U1 + '"] .amb-row__main')); await p.work.quiet();
      const li = (lid) => { const b = d.querySelector('#makerChatLines [data-line="' + lid + '"]'); return b ? b.closest("li.amb-msg") : null; };
      const fileOf = (l) => { const f = q(l, ".amb-msg__text > .amb-msg__file"); return f ? [useOf(f), t(q(f, ".amb-msg__file-name")), t(q(f, ".amb-msg__file-meta"))] : null; };
      const reads = (kind, id) => p.wire.filter((x) => x.startsWith("/all/maker/" + kind + "/" + U1 + "/" + id + " ")).length;
      const theirLi = () => li("c:" + T1), goneLi = () => li("c:" + T2), hisLi = () => li("d:" + T3), spoofLi = () => li("c:" + T5);
      const sh = () => d.getElementById("chatPicSheet"), say = () => q(sh(), '.amb-sheet__body [role="status"]'), give = () => q(sh(), '[data-act="chat.file-give"]');
      /* 9 */
      const sealed9 = [fileOf(theirLi()), actsOf(theirLi(), "data-act"), fileOf(hisLi()), actsOf(hisLi(), "data-act"), reads("pics", ID1) + reads("pics", ID2) + reads("opics", HS1)];
      await click(q(theirLi(), '[data-act="chat.photo-unlock"]'));
      const f = d.querySelector('[data-act="vault.passphrase"]'); if (f) f.value = p.slipPass;
      await click(d.querySelector('[data-act="vault.open"]')); await p.work.quiet(); await p.work.quiet();
      await until(() => fileOf(theirLi()) && fileOf(theirLi())[0] === "#amb-doc");
      const open9 = [fileOf(theirLi()), actsOf(theirLi(), "data-act"), reads("pics", ID1) + reads("pics", ID2) + reads("opics", HS1)];
      await click(q(theirLi(), '[data-act="chat.file-open"]'));
      await until(() => give() && !give().hidden);
      const sheet9 = [!!sh() && sh().tagName, t(q(sh(), ".amb-sheet__title")), t(say()), t(give()), reads("pics", ID1)];
      await click(give());
      const gave9 = await share(0, PDF);
      await click(q(sh(), '[data-act="chat.file-close"]'));
      const after9 = [!sh(), fileOf(theirLi()), actsOf(theirLi(), "data-act")];
      await click(q(theirLi(), '[data-act="chat.file-open"]'));
      const again9 = [shared.length, !sh(), reads("pics", ID1)];
      await click(q(hisLi(), '[data-act="chat.file-open"]'));
      await until(() => give() && !give().hidden);
      const his9 = [t(q(sh(), ".amb-sheet__title")), t(say()), reads("opics", HS1)];
      await click(give()); const gaveH = await share(2, PDF2);
      await click(q(sh(), '[data-act="chat.file-close"]'));
      /* their line naming his id is never his opened PDF: it is theirs to open, and it opens to nothing */
      const spoof9 = [fileOf(spoofLi())];
      await click(q(spoofLi(), '[data-act="chat.file-open"]'));
      await until(() => /could not be opened/.test(t(say())));
      spoof9.push(t(say()), give() && give().hidden);
      await click(q(sh(), '[data-act="chat.file-close"]'));
      spoof9.push(fileOf(hisLi()));
      /* on a computer (a fine pointer) Open saves the PDF under its name: its share dialog offers no Save */
      w.matchMedia = (m) => ({ matches: m === "(pointer: fine)", media: m, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
      const n9 = shared.length;
      await click(q(theirLi(), '[data-act="chat.file-open"]'));
      const save9 = [shared.length - n9, saved.length, saved[0] && saved[0].name, !!saved[0] && same(await bytesOf(w, saved[0].blob), PDF)];
      delete w.matchMedia;
      await click(q(goneLi(), '[data-act="chat.file-open"]'));
      await until(() => /no longer kept/.test(t(say())));
      const gone9 = [t(say()), give() && give().hidden];
      await click(q(sh(), '[data-act="chat.file-close"]'));
      const goneLine = [fileOf(goneLi()), actsOf(goneLi(), "data-act")];
      ok(J(sealed9) === J([["#amb-lock", "PDF", "Sealed. Unlock to open."], ["chat.line-reply", "chat.photo-unlock"], ["#amb-lock", "PDF", "Sealed. Unlock to open."],
        ["chat.line-reply", "chat.photo-unlock", "chat.line-delete"], 0])
        && J(open9) === J([["#amb-doc", "PDF", "PDF, 2 KB"], ["chat.file-open", "chat.line-reply"], 0])
        && J(sheet9) === J(["DIALOG", "PDF from CX1-ZED", NAME + ", 1 KB", "Open the PDF", 1]) && J(gave9) === J([NAME, "application/pdf", true])
        && J(after9) === J([true, ["#amb-doc", NAME, "PDF, 1 KB"], ["chat.file-open", "chat.line-reply"]]) && J(again9) === J([2, true, 1])
        && J(his9) === J(["Your PDF", NAME2 + ", 1 KB", 1]) && J(gaveH) === J([NAME2, "application/pdf", true])
        && J(spoof9) === J([["#amb-doc", "PDF", "PDF, 2 KB"], "The PDF could not be opened. Try Open again.", true, ["#amb-doc", NAME2, "PDF, 1 KB"]])
        && J(save9) === J([0, 1, NAME, true])
        && J(gone9) === J(["This PDF is no longer kept.", true]) && J(goneLine) === J([["#amb-doc", "PDF", "No longer kept"], ["chat.line-reply"]]),
        "C9 sealed, a PDF line shows the lock and says to unlock, with Reply and Unlock, nothing read; unlocked it says PDF and its size with Open first, still nothing read; Open reads it "
        + "once, its sheet says its name and size and Open the PDF hands it to the share sheet under its name; the line then names it and Open hands it over at once; his own opens by his "
        + "wrap, and a line of theirs naming his id is never shown his; on a computer Open saves it under its name; one no longer kept says so, with nothing to open: "
        + J([sealed9, open9, sheet9, gave9, after9, again9, his9, gaveH, spoof9, save9, gone9, goneLine]));
      /* 10 */
      const pane = () => d.getElementById("makerChatOpen"), box = () => pane().querySelector("form.amb-compose textarea"), status = () => t(pane().querySelector('p.msg[role="status"]'));
      const add = () => pane().querySelector("form.amb-compose > .amb-menu-at > button.amb-compose__add"), docIn = () => pane().querySelector('form.amb-compose > input[data-act="chat.file-file"]');
      const refLine = () => pane().querySelector("form.amb-compose > .amb-compose__ref"), tile = () => q(refLine(), ":scope > .amb-compose__ref-file");
      const choose = async (fl, wait) => { const inp = docIn(); Object.defineProperty(inp, "files", { configurable: true, value: [fl] }); inp.dispatchEvent(new w.Event("change", { bubbles: true })); await until(wait); };
      const route = "/all/maker/threads/" + U1, sent = () => p.posts.filter((x) => x.route === route);
      await until(() => add() && !add().hidden);
      const menu = d.getElementById(add().getAttribute("aria-controls"));
      const menu10 = [[...menu.children].map((r) => [r.getAttribute("data-act"), t(r), useOf(r)]), docIn().accept, docIn().multiple];
      await choose(new w.File([enc("Hello, no PDF here.")], "notes.pdf", { type: "application/pdf" }), () => /not a PDF/.test(status()));
      const not10 = [status(), !!tile()];
      await choose(new w.File([PDF], NAME, { type: "application/pdf" }), () => !!tile());
      const ready10 = [!refLine().hidden, refLine().firstElementChild === tile(), useOf(tile()), t(q(refLine(), ".amb-compose__ref-text")), q(refLine(), 'button[data-act="chat.re-cancel"]').getAttribute("aria-label")];
      box().value = "Here it is."; box().dispatchEvent(new w.Event("input", { bubbles: true }));
      const n10 = sent().length;
      await click(pane().querySelector('[data-act="chat.send"]'));
      await until(() => sent().length === n10 + 2);
      const two = sent().slice(n10), fl = two[0] && two[0].body.file;
      const forPhone = fl ? await openOut(phone.privateKey, phoneKid, fl) : null, forHim = fl ? await openOut(slipPriv, "his", fl) : null;
      const taken = fl ? await takeOutPhoto({ rid: two[0].body.rid, file: fl }) : {};
      const sent10 = [two.map((x) => Object.keys(x.body).sort().join(",")), !!fl && fl.v === 2 && J(fl.to.map((e) => e.kid)) === J([phoneKid, "his"]), same(forPhone, pack(NAME, PDF)),
        same(forHim, pack(NAME, PDF)), !!taken.body && taken.body.doc === pack(NAME, PDF).length, two[1] && two[1].body.message, refLine().hidden, box().value];
      /* the PDF he sent opens again at once this visit, read from nowhere */
      await until(() => [...d.querySelectorAll("#makerChatLines .amb-msg__file-name")].some((x) => t(x) === NAME && x.closest("li.amb-msg--mine")));
      const mine = [...d.querySelectorAll("#makerChatLines li.amb-msg--mine")].find((l) => t(q(l, ".amb-msg__file-name")) === NAME);
      const mineId = taken.body && taken.body.pic, n0 = shared.length;
      await click(q(mine, '[data-act="chat.file-open"]'));
      const mine10 = [fileOf(mine), !sh(), shared.length - n0, reads("opics", mineId)];
      ok(J(menu10) === J([[["chat.photo-add", "Photos", "#amb-image"], ["chat.file-add", "PDF", "#amb-doc"]], "application/pdf,.pdf", false])
        && J(not10) === J(["That is not a PDF. Choose a PDF.", false])
        && J(ready10) === J([true, true, "#amb-doc", NAME + " ready to send, sealed so only they and you can open it", "Remove the PDF"])
        && J(sent10) === J([["file,rid", "message,rid"], true, true, true, true, "Here it is.", true, ""]) && J(mine10) === J([["#amb-doc", NAME, "PDF, 1 KB"], true, 1, 0]),
        "C10 Attach offers Photos and PDF; a file that is not a PDF is refused and says why; a PDF stands ready first in the reply line as its tile with its name; Send sends it alone, "
        + "sealed once with its key wrapped for their phone and for him, to its name and the PDF, as the site takes it, then the words; the line it lands as opens again at once, read from nowhere: "
        + J([menu10, not10, ready10, sent10, mine10]));
      /* a refusal keeps it ready under the same request id and the words in the box; on an order it goes alone by the order's move */
      st.refuse = true;
      await choose(new w.File([PDF2], NAME2, { type: "application/pdf" }), () => !!tile());
      box().value = "Kept words."; box().dispatchEvent(new w.Event("input", { bubbles: true }));
      const n10b = sent().length;
      await click(pane().querySelector('[data-act="chat.send"]')); await until(() => sent().length === n10b + 1); await p.work.quiet();
      const first = sent()[n10b], refused10 = [sent().length - n10b, !!tile(), box().value, /The PDF is kept; send it again\.$/.test(status())];
      st.refuse = false;
      await click(pane().querySelector('[data-act="chat.send"]')); await until(() => sent().length === n10b + 3);
      const again = sent().slice(n10b + 1);
      const againOk = !!first && J(again.map((x) => Object.keys(x.body).sort().join(","))) === J(["file,rid", "message,rid"]) && again[0].body.rid === first.body.rid
        && J(again[0].body.file) === J(first.body.file) && again[1].body.message === "Kept words." && !tile();
      const pickTo = async (k) => { await click(pane().querySelector('[data-act="chat.to"]')); await click(pane().querySelector('#chatToMenu > [data-act="chat.to-pick"][data-key="' + k + '"]')); };
      await pickTo("ord-a1");
      await until(() => add() && !add().hidden);
      await choose(new w.File([MID], NAME, { type: "application/pdf" }), () => !!tile());
      const nm = p.posts.length;
      await click(pane().querySelector('[data-act="order.reply"]')); await until(() => p.posts.slice(nm).some((x) => /\/move$/.test(x.route)));
      const mv = p.posts.slice(nm).filter((x) => /\/move$/.test(x.route));
      const mvOpen = mv[0] && mv[0].body.file ? await openOut(slipPriv, "his", mv[0].body.file) : null;
      ok(J(refused10) === J([1, true, "Kept words.", true]) && againOk && mv.length === 1 && mv[0].route === "/all/maker/orders/ord-a1/move"
        && J(Object.keys(mv[0].body).sort()) === J(["file", "rid"]) && mv[0].body.file.v === 2 && same(mvOpen, pack(NAME, MID)) && !tile(),
        "C10 a refusal keeps the PDF ready and the words in the box, and Send again sends it under the same request id, then the words; on an order it goes alone by the order's move, "
        + "one past several 8 KB slices sealed whole: "
        + J([refused10, again.map((x) => Object.keys(x.body)), mv.map((x) => [x.route, Object.keys(x.body)])]));
    } finally { p.w.close(); }
  }
}
