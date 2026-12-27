/* test/chat-voice.mjs: CHAT STEP 5, A VOICE NOTE IN THE CHAT, BOTH WAYS (17:20 KL, as built): a voice note is recorded on the phone, made one plain sound every phone plays (a WAV of
 * 16 kHz, one channel, 16 bits), sealed as a photo is (theirs to his slip key, his once under a fresh key wrapped for each of their phones and for him)
 * and goes as a line of its own. The site sees its id and works its length in whole seconds out from the bytes sealed (`aud`), so a line never says a
 * length its sound has not; the line says Voice note, and it is filed at pic: or opic: for 30 days as a photo is. Both apps draw Ambient 0.7.73's voice
 * line, record from the circle in Send's place and play a note only when asked, one at a time. Each check is red under its own mutation
 * (test/chat-voice.mutations.json), but two guards in stmt/photo.js that no input can reach while a note is a whole number of three seconds long: the
 * body ceiling's voice term (a PDF's is larger) and voiceOk's ceiling on the bytes sealed (VOICE_MAX's base64 holds exactly VOICE_BYTES_MAX); each holds if
 * the length or the PDF's size changes. Guards kept and not proved by a mutation of their own (each stays green: the case it covers is held by
 * another clause, or no fake can reach it): the Counter's clear of a recording whose start was overtaken (voiceStart's early return), a recorder whose
 * start throws, a recorder's error, the stop's catch marking a recorder stopped, voiceMade's and chatRecMade's guard against a second make, Salt
 * Admin's check that the focus is in its chat before it moves it, the Counter's check that the place it focuses is drawn (a browser, as jsdom, focuses
 * nothing not drawn; it keeps voiceFocus's answer true only where the focus moved), another account's sign-in stopping a recording (the lapse that
 * brings the Sheet has stopped it already, and the new account's draft holds nothing of it), Salt Admin's recording stopped as an unread order's
 * chat takes the pane, and voiceRiff's terms but the rate (a sound of another shape fails its decode too).
 * Every code, name and word is invented.
 *  A. the book and the site
 *   1  their say and his line naming a voice note (its id and its length) is one line whose words say Voice note, on an order and on their messages, from
 *      1 to 120 seconds; a length that is no whole number in them, beside an album or a PDF's size, and words or a quote beside it are refused
 *   2  their page is handed a voice line's length (and none of another kind), a quote of it says Voice note, it is never edited, its delete names its id
 *   3  takePhoto swaps their sealed note for its id and its length worked out from the bytes sealed (rounded, never over 120), and hands it back to file;
 *      one under a second, an odd number of bytes, past two minutes, of another shape, beside a photo, an album or a PDF, beside words or a quote, and a
 *      body naming its length are refused; takeOutPhoto does the same for his
 *   4  the whole road, theirs: a note on their messages and on an order is filed with its line, Salt Admin reads it and it opens under his slip key to
 *      the sound; words beside it are refused; their delete takes it; a practice account files none; both pages' policies let a data: sound play
 *   5  the whole road, his: his note on their chat lands once under its request id, filed apart from theirs, their page reads it and opens its own wrap
 *      to the sound; on an order it goes by the order's move; his delete takes it
 *  B. Salt Counter
 *   6  the circle that records stands in Send's place while the box holds nothing to send; a microphone refused says so; recording, one line takes the
 *      box (the bin, the time, the stop) and the bin keeps nothing; a note under a second or one that cannot be read says so; stopped, the phone's
 *      recording is made one channel at 16 kHz and stands ready first in the reply line behind its own play circle, its length in the words
 *   7  Send sends it alone, sealed under 'salt-photo v1' to the WAV, then the words; its line plays from the copy kept this visit, its bar filling, with
 *      Reply and Delete; one this visit did not send says it went sealed, with nothing to play
 *   8  his note plays only when asked: the tap plays a moment of silence while it is read once and opened with this phone's key, then the note; one at a
 *      time; one sealed to another phone, one no longer kept and one not yet in the store say so; on their messages a note stops itself at two minutes;
 *      one whose head is not a 16 kHz WAV cannot be opened
 *  B9  (the review's fixes) the focus goes to Stop as it records, to the ready note's play circle when it stops and back to the circle that records
 *      after the bin or the note taken away, never into a place the reader has left; a recording the phone stops by itself is made ready, and so is one
 *      stopped by Stop after it; leaving the order's place, its list, the thread or the app hidden stops a recording and keeps it ready; the thread
 *      shut stops a note playing from it; Log out stops a recording and keeps nothing
 *  B10 (the re-check's fixes) a lapse stops a recording and keeps it ready, so the same account let in again finds it, made whole though the sign-in
 *      came while it was being made; another account signing in on the Sheet finds nothing of it; a focus on a line of the chat stays there
 *  C. Salt Admin
 *   9  sealed, a voice line shows the lock and Unlock; unlocked, its play circle, nothing read; play reads it once and plays it, his own by his wrap; a
 *      line of theirs naming his id is never his note; one no longer kept says so
 *  10  the circle that records in Send's place: a refusal says so, the bin keeps nothing, Stop makes it ready behind its play circle; Send sends it alone,
 *      sealed once for their phones and for him, then the words, and it plays again at once; a refusal keeps it under the same request id; on an order it
 *      goes by the move, stopped by itself at two minutes
 *  C11 (the review's fixes) the focus as on the Counter, a focus on a line of the chat staying there; a recording the phone stops by itself is made ready, and one stopped by Stop after it; the
 *      vault locked or Messages left stops a recording and keeps it ready */
import { webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import { decideCustomer, decideDesk, decideThread, decideLine, lineView, quoteOf, VOICE_WORDS, AUD_MAX } from "../stmt/orders.js";
import { takePhoto, takeOutPhoto, keepPhotos, dropPhotos, keepPhotosOut, dropPhotosOut, voiceShape, docOf, audOf, picKey, opicKey, kidOf,
  VOICE_MAX, VOICE_SEC_MAX, VOICE_BYTES_MIN, VOICE_BYTES_MAX, PHOTO_BODY_MAX, PHOTO_OUT_INFO } from "../stmt/photo.js";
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
/* a WAV as the phones make it: 16 kHz, one channel, 16 bits, its samples a pattern of the seed so one lost, doubled or swapped shows */
const HZ = 16000, sampleOf = (i, seed) => ((i * (seed * 37 + 11)) % 2001) - 1000;
function wavOf(sec, seed = 1) {
  const n = Math.round(sec * HZ), b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0, "latin1"); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVE", 8, "latin1"); b.write("fmt ", 12, "latin1"); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(HZ, 24); b.writeUInt32LE(HZ * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36, "latin1"); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(sampleOf(i, seed), 44 + i * 2);
  return new Uint8Array(b);
}
/* what a WAV says of itself: its head's fields, its length in samples and three samples */
const wavSays = (b) => {
  if (!b || b.length < 44) return null;
  const v = Buffer.from(b);
  return [v.toString("latin1", 0, 4), v.toString("latin1", 8, 12), v.toString("latin1", 12, 16), v.readUInt16LE(20), v.readUInt16LE(22), v.readUInt32LE(24), v.readUInt32LE(28),
    v.readUInt16LE(32), v.readUInt16LE(34), v.toString("latin1", 36, 40), v.readUInt32LE(40), (b.length - 44) / 2];
};
const sampleAt = (b, i) => Buffer.from(b).readInt16LE(44 + i * 2);
const fromUrl = (u) => (typeof u === "string" && u.startsWith("data:audio/wav;base64,") ? new Uint8Array(Buffer.from(u.slice(22), "base64")) : null);
const same = (a, b) => !!a && !!b && a.length === b.length && a.every((x, i) => x === b[i]);
const pubOf = async (k) => { const j = await webcrypto.subtle.exportKey("jwk", k.publicKey); return { kty: "EC", crv: "P-256", x: j.x, y: j.y }; };
/* a note of theirs sealed as their phone seals it (stmt/page.js voiceMake, through slipSeal) to his slip key's public half */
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
/* a note of his sealed as Salt Admin seals it (stmt/owner.js chatPhotoSeal): once under a fresh key, the key wrapped for each reader */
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
/* A PHONE'S SOUND, as the pages use it: its microphone (refused when st.refuse), a recorder that hands over what it made in two pieces once stopped (the
   words of st.spec, "sec=3;hz=48000;ch=2", which the decoder below reads back, so the pieces must be joined in their order to be read), the decoder
   (refusing anything else, or everything when st.decodeFail: the recording could not be read) and a player that plays nothing but says what it was
   given and fires its events. Of two channels the first carries a pattern of nine and the second is -0.25 throughout, so each three samples of both
   have a mean of their own (-10240, -4096 and 2048 as samples, in turn) that neither channel alone has, nor the first sample of the three; one channel
   carries the same pattern, so a sample out of its place shows. */
function phoneSound(win) {
  const st = { refuse: false, decodeFail: false, spec: "", asks: [], stopped: 0, decoded: [], audios: [], recorders: [] };
  class MediaRecorder {
    constructor(stream) { this.stream = stream; this.state = "inactive"; this.mimeType = "audio/webm"; st.recorders.push(this); }
    start(slice) { this.state = "recording"; this.slice = slice; }
    stop() {
      if (this.state === "inactive") return;
      this.state = "inactive";
      const spec = st.spec, half = Math.floor(spec.length / 2);
      /* the test's own clock, not the window's: Salt Admin's window holds its timers for its tests to fire */
      setTimeout(() => {
        if (this.ondataavailable) { this.ondataavailable({ data: new win.Blob([spec.slice(0, half)], { type: "audio/webm" }) }); this.ondataavailable({ data: new win.Blob([], { type: "audio/webm" }) });
          this.ondataavailable({ data: new win.Blob([spec.slice(half)], { type: "audio/webm" }) }); }
        if (this.onstop) this.onstop();
      }, 0);
    }
  }
  Object.defineProperty(win, "MediaRecorder", { configurable: true, writable: true, value: MediaRecorder });
  Object.defineProperty(win.navigator, "mediaDevices", { configurable: true, value: { getUserMedia: async (c) => {
    st.asks.push(J(c));
    if (st.refuse) throw new Error("fixture: the microphone was refused");
    return { getTracks: () => [{ stop: () => { st.stopped++; } }] };
  } } });
  class AudioContext {
    decodeAudioData(ab) {
      /* a decode the test holds, to land something (a sign-in) while the note is being made */
      if (st.hold) { const h = st.hold; return h.then(() => { st.hold = null; return this.decodeAudioData(ab); }); }
      const text = new TextDecoder().decode(new Uint8Array(ab)), m = text.match(/^sec=([\d.]+);hz=(\d+);ch=([12])$/);
      st.decoded.push(text);
      if (st.decodeFail || !m) return Promise.reject(new Error("fixture: that recording cannot be decoded"));
      const sec = +m[1], hz = +m[2], ch = +m[3], n = Math.round(sec * hz), chans = [];
      for (let c = 0; c < ch; c++) {
        const a = new Float32Array(n);
        if (ch === 2 && c === 1) a.fill(-0.25); else for (let i = 0; i < n; i++) a[i] = ((i % 9) - 4) / 8;
        chans.push(a);
      }
      return Promise.resolve({ numberOfChannels: ch, length: n, sampleRate: hz, getChannelData: (c) => chans[c] });
    }
    close() { return Promise.resolve(); }
  }
  Object.defineProperty(win, "AudioContext", { configurable: true, writable: true, value: AudioContext });
  class Audio {
    constructor(src) { this.srcs = []; this.ls = {}; this.paused = true; this.currentTime = 0; this.src = src; st.audios.push(this); }
    set src(v) { this._src = v; this.srcs.push(v); }
    get src() { return this._src; }
    addEventListener(k, f) { (this.ls[k] = this.ls[k] || []).push(f); }
    fire(k) { (this.ls[k] || []).forEach((f) => f({ type: k })); }
    play() { this.paused = false; this.fire("play"); return Promise.resolve(); }
    pause() { if (this.paused) return; this.paused = true; this.fire("pause"); }
  }
  Object.defineProperty(win, "Audio", { configurable: true, writable: true, value: Audio });
  return st;
}
/* the WAV the phone makes of a recording: three seconds at 48 kHz in two channels, the mean of each three samples of both: (-9/8 - 3/4) / 6, (0 - 3/4) / 6
   and (9/8 - 3/4) / 6 in turn */
const MADE3 = (() => { const n = 3 * HZ, b = Buffer.from(wavOf(3)); for (let i = 0; i < n; i++) b.writeInt16LE([-10240, -4096, 2048][i % 3], 44 + i * 2); return new Uint8Array(b); })();
/* and one of a recording past two minutes at 16 kHz in one channel: its first two minutes, each sample its own */
const MADE120 = (() => { const n = 120 * HZ, b = Buffer.from(wavOf(120)); for (let i = 0; i < n; i++) { const v = ((i % 9) - 4) / 8; b.writeInt16LE(Math.round(v < 0 ? v * 32768 : v * 32767), 44 + i * 2); } return new Uint8Array(b); })();

export async function run({ ok, pageWork }) {
  const code = (x) => [x.status || 0, x.code || (x.ev ? "ev" : x.none ? "none" : x.error ? "error" : "?")];
  const slipKeys = await webcrypto.subtle.generateKey(E, true, ["deriveBits"]), slipPub = await pubOf(slipKeys);
  const phone = await webcrypto.subtle.generateKey(E, true, ["deriveBits"]), phonePub = await pubOf(phone), phoneKid = await kidOf(phonePub.x, phonePub.y);
  const hisKeys = await webcrypto.subtle.generateKey(E, true, ["deriveBits"]), hisPub = await pubOf(hisKeys);
  const readers = [{ kid: phoneKid, ...phonePub }, { kid: "his", ...hisPub }];

  /* ---------------- A. the book and the site ---------------- */
  {
    const NOW = "2026-12-21T05:00:00.000Z", T = (min) => new Date(Date.parse(NOW) - min * 60e3).toISOString(), P0 = T(60), R = rid("cv-a");
    const ID = "a".repeat(32), ID2 = "b".repeat(32);
    const order = { id: "20261221100000-cv01", u: U1, at: P0, status: "acknowledged", product: "salt", qty: 1, total: 100, delivery: 0, paid: 0, moved: 0, payments: [],
      history: [{ at: P0, status: "placed", by: "customer" }], msgs: [{ at: P0, by: "customer", text: "Placed with this note." }, { at: T(30), by: "desk", text: "Yes." }] };
    const th = { u: U1, at: T(30), msgs: [{ at: T(30), by: "desk", text: "Until five." }] };
    /* 1 */
    const s1 = decideCustomer(order, "say", { pic: ID, aud: 42, rid: R }, [order], NOW), t1 = decideThread(th, { pic: ID, aud: 42, rid: R }, "customer", NOW, U1);
    const d1 = decideDesk(order, { pic: ID, aud: 42 }, NOW), h1 = decideThread(th, { pic: ID, aud: 42, rid: R }, "desk", NOW, U1);
    const ends = [decideCustomer(order, "say", { pic: ID, aud: 1, rid: R }, [order], NOW), decideCustomer(order, "say", { pic: ID, aud: AUD_MAX, rid: R }, [order], NOW)].map(code);
    const bad1 = [decideCustomer(order, "say", { pic: ID, aud: 0, rid: R }, [order], NOW), decideCustomer(order, "say", { pic: ID, aud: AUD_MAX + 1, rid: R }, [order], NOW),
      decideCustomer(order, "say", { pic: ID, aud: "42", rid: R }, [order], NOW), decideCustomer(order, "say", { pic: ID, aud: 4.5, rid: R }, [order], NOW),
      decideCustomer(order, "say", { pics: [ID, ID2], aud: 42, rid: R }, [order], NOW), decideCustomer(order, "say", { pic: ID, aud: 42, doc: 2048, rid: R }, [order], NOW),
      decideCustomer(order, "say", { pic: ID, aud: 42, text: "Hear this.", rid: R }, [order], NOW), decideCustomer(order, "say", { pic: ID, aud: 42, re: "d:" + T(30), rid: R }, [order], NOW),
      decideThread(th, { pic: ID, aud: 42, text: "This.", rid: R }, "customer", NOW, U1), decideThread(th, { pic: ID, aud: 0, rid: R }, "customer", NOW, U1),
      decideDesk(order, { pic: ID, aud: AUD_MAX + 1 }, NOW), decideThread(th, { pics: [ID, ID2], aud: 42, rid: R }, "desk", NOW, U1)].map(code);
    ok(VOICE_WORDS === "Voice note" && AUD_MAX === VOICE_SEC_MAX && J(s1.ev) === J({ kind: "say", at: NOW, by: "customer", text: "Voice note", pic: ID, aud: 42 })
      && J(t1.ev) === J({ kind: "tsay", at: NOW, by: "customer", text: "Voice note", u: U1, pic: ID, aud: 42 })
      && J(d1.ev) === J({ kind: "say", at: NOW, by: "desk", text: "Voice note", pic: ID, aud: 42 }) && J(h1.ev) === J({ kind: "tsay", at: NOW, by: "desk", text: "Voice note", u: U1, pic: ID, aud: 42 })
      && J(ends) === J([[0, "ev"], [0, "ev"]])
      && J(bad1) === J([[400, "photoBad"], [400, "photoBad"], [400, "photoBad"], [400, "photoBad"], [400, "photoBad"], [400, "photoBad"], [400, "voiceAlone"], [400, "voiceAlone"],
        [400, "voiceAlone"], [400, "photoBad"], [400, "photoBad"], [400, "photoBad"]]),
      "A1 their say and his line naming a voice note, its id and its length, is one line whose words say Voice note, on an order and on their messages, from 1 to 120 "
      + "seconds; a length out of them or not a whole number, beside an album or a PDF's size, and words or a quote beside it are refused: " + J([s1, t1, d1, h1, ends, bad1]));
    /* 2 */
    const V = { at: T(10), by: "customer", text: "Voice note", pic: ID, aud: 42 };
    const doc = Object.assign(copy(order), { msgs: order.msgs.concat([V]) });
    const plain = { at: V.at, by: "customer", text: "Voice note", pic: ID };
    const views = [lineView(V), lineView(Object.assign({}, V, { aud: 0 })), lineView(Object.assign({}, V, { aud: "42" })), lineView(Object.assign({}, V, { aud: 121 })),
      lineView({ at: V.at, by: "customer", text: "2 photos", pics: [ID, ID2], aud: 42 })];
    const quote = quoteOf(doc.msgs, "c:" + T(10)), ed = decideLine(doc, "edit", "c:" + T(10), { text: "A caption." }, "customer", NOW, false, P0);
    const del = decideLine(doc, "del", "c:" + T(10), {}, "customer", NOW, false, P0), tdel = decideLine({ u: U1, msgs: [V] }, "del", "c:" + T(10), {}, "customer", NOW, true, null);
    ok(J(views) === J([V, plain, plain, plain, { at: V.at, by: "customer", text: "2 photos", pics: [ID, ID2] }]) && !!quote && quote.text === "Voice note" && J(code(ed)) === J([409, "picEdit"])
      && !!del.ev && del.ev.kind === "saycut" && del.ev.pic === ID && !!tdel.ev && tdel.ev.kind === "tcut" && tdel.ev.pic === ID,
      "A2 their page is handed a voice line's length (and none that is not one, nor on an album), a quote of it says Voice note, it is never edited, and its delete names its id: "
      + J([views, quote, ed, del, tdel]));
    /* 3: theirs */
    const W3 = wavOf(3), sV = await seal(slipPub, W3), idV = await slipId(sV.ct);
    const took = await takePhoto({ voice: sV, rid: R });
    /* one at a time: four sealed side by side, the longest 3.84 MB, once ran a shard out of stack in a full run (not seen alone) */
    const lens = [];
    for (const sec of [1.4, 2.6, 1, 120]) lens.push((await takePhoto({ voice: await seal(slipPub, wavOf(sec)), rid: R })).body);
    const past = await seal(slipPub, wavOf(120 + 1 / HZ)), short = await seal(slipPub, wavOf(0.99)), odd = await seal(slipPub, new Uint8Array(44 + 2 * HZ + 1));
    const sF = await seal(slipPub, enc("%PDF-1.4\n%%EOF\n"));
    /* a call that throws is a refusal not made, not a crash of the check */
    const tryIn = async (b) => { try { return await takePhoto(b); } catch (e) { return { status: "threw" }; } };
    const bad3 = [await tryIn({ voice: past, rid: R }), await tryIn({ voice: short, rid: R }), await tryIn({ voice: odd, rid: R }),
      await tryIn({ voice: Object.assign({}, sV, { ct: "A".repeat(VOICE_MAX + 4) }), rid: R }), await tryIn({ voice: Object.assign({}, sV, { epk: "QQ==" }), rid: R }),
      await tryIn({ voice: sV, photo: sV, rid: R }), await tryIn({ voice: sV, photos: [sV, sV], rid: R }), await tryIn({ voice: sV, file: sF, rid: R }),
      await tryIn({ voice: sV, text: "This.", rid: R }), await tryIn({ voice: sV, re: "d:" + T(30), rid: R }), await tryIn({ pic: idV, aud: 3, rid: R }),
      await tryIn({ text: "Hello.", aud: 3, rid: R }), await tryIn({ voice: "a voice note", rid: R }),
      await tryIn({ voice: Object.assign({}, sV, { ct: "!" + sV.ct.slice(1) }), rid: R })].map(code);
    const kv = new Store(), env = { STMT: kv, SIGNINS: signIns(kv) }, keys = () => [...kv.values.keys()].sort();
    const kNone = await keepPhotos(env, U1, took, { msgs: [] }), after0 = keys();
    const kOne = await keepPhotos(env, U1, took, { msgs: [{ at: NOW, by: "customer", text: "Voice note", pic: idV, aud: 3 }] }), after1 = keys(), ttl = kv.opts.get(picKey(U1, idV));
    const kept = kv.values.get(picKey(U1, idV)), opened = kept ? await unseal(slipKeys.privateKey, JSON.parse(kept), "salt-photo v1") : null;
    await dropPhotos(env, U1, { unpic: idV }); const after2 = keys();
    ok(!!took.photo && J(took.body) === J({ rid: R, pic: idV, aud: 3 }) && took.photo.id === idV && J(JSON.parse(took.photo.value)) === J(sV) && voiceShape(sV) && !voiceShape(short)
      && J(lens.map((b) => b && b.aud)) === J([1, 3, 1, 120]) && audOf(VOICE_BYTES_MIN) === 1 && audOf(VOICE_BYTES_MAX) === 120
      && J(bad3) === J([[413, "voiceBig"], [400, "voiceBad"], [400, "voiceBad"], [413, "voiceBig"], [400, "voiceBad"], [400, "voiceBad"], [400, "voiceBad"], [400, "voiceBad"],
        [400, "voiceAlone"], [400, "voiceAlone"], [400, "photoBad"], [400, "photoBad"], [400, "voiceBad"], [400, "voiceBad"]])
      && audOf(VOICE_BYTES_MAX + 5 * 32000) === 120 && audOf(44 + 0.4 * 32000) === 1 && PHOTO_BODY_MAX >= VOICE_MAX + 1024
      && kNone === false && J(after0) === J([]) && kOne === true && J(after1) === J([picKey(U1, idV)]) && !!ttl && ttl.expirationTtl === 30 * 86400 && same(opened, W3) && J(after2) === J([]),
      "A3 takePhoto swaps their sealed voice note for its id and its length worked out from the bytes sealed (1.4 s is 1, 2.6 s is 3, two minutes 120) and hands it back; one a "
      + "sample past two minutes, under a second, of an odd number of bytes, over VOICE_MAX, of another shape, beside a photo, an album or a PDF, beside words or a quote, a body naming "
      + "its length, a note that is no object and one whose sealed bytes are not base64 are refused; a length is never under 1 nor over 120 seconds; it is filed 30 days once the line names it, sealed, and taken back: "
      + J([took.body, lens, bad3, kNone, kOne, after1, ttl, !!opened, after2]));
    /* 3b: his */
    const W2 = wavOf(2, 2), oV = await sealOut(readers, W2), oid = await slipId(oV.ct), tookO = await takeOutPhoto({ rid: R, voice: oV });
    const tryOut = async (b) => { try { return await takeOutPhoto(b); } catch (e) { return { status: "threw" }; } };
    const oShort = await sealOut(readers, wavOf(0.5)), oPast = await sealOut(readers, wavOf(120 + 1 / HZ));
    const bad3b = [await tryOut({ rid: R, voice: oV, message: "Here." }), await tryOut({ rid: R, voice: oV, photo: oV }), await tryOut({ rid: R, voice: oPast }),
      await tryOut({ rid: R, voice: sV }), await tryOut({ rid: R, voice: oShort }), await tryOut({ rid: R, voice: Object.assign({}, oV, { to: oV.to.slice(0, 1) }) }),
      await tryOut({ rid: R, pic: oid, aud: 2 }), await tryOut({ rid: R, aud: 2 })].map((x) => x.status || 0);
    const kv2 = new Store(), env2 = { STMT: kv2, SIGNINS: signIns(kv2) }, keys2 = () => [...kv2.values.keys()].sort();
    kv2.refuse = (k) => k === opicKey(U1, oid);
    const oRefused = await keepPhotosOut(env2, U1, tookO, { msgs: [{ pic: oid, aud: 2 }] }), oPart = keys2();
    const oAll = await keepPhotosOut(env2, U1, tookO, { msgs: [{ pic: oid, aud: 2 }] }), oKept = keys2();
    const oOpen = kv2.values.get(opicKey(U1, oid)) ? await openOut(phone.privateKey, phoneKid, JSON.parse(kv2.values.get(opicKey(U1, oid)))) : null;
    await dropPhotosOut(env2, U1, { unpic: oid }); const oLeft = keys2();
    ok(!!tookO.photo && J(tookO.body) === J({ pic: oid, aud: 2, rid: R }) && J(JSON.parse(tookO.photo.value)) === J(oV) && J(bad3b) === J([400, 400, 413, 400, 400, 400, 400, 400])
      && oRefused === null && J(oPart) === J([]) && oAll === true && J(oKept) === J([opicKey(U1, oid)]) && same(oOpen, W2) && J(oLeft) === J([]),
      "A3 takeOutPhoto swaps his sealed voice note for its id and its length beside its request id and hands it back; words, a photo beside it, one past two minutes, their own "
      + "seal, one under a second, one with no wrap for him and a body naming its length, with its id or alone, are refused; it is filed at opic: (null where the store refused it, then filed), and taken back: "
      + J([tookO.body, bad3b, oRefused, oAll, oKept, !!oOpen, oLeft]));
  }

  /* 4 and 5: the whole road, their phone's and Salt Admin's */
  {
    const store = new Store(), queue = new Store();
    const team = "chat-voice-fixture", audience = "chat-voice-audience", kid = "chat-voice-key";
    const signing = await webcrypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
    const publicKey = await webcrypto.subtle.exportKey("jwk", signing.publicKey);
    const pushSigning = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const env = { STMT: store, SIGNINS: signIns(store), ACCESS_TEAM: team, ACCESS_AUD: audience, STMT_MASTER: "chat-voice-local-master",
      STMT_DESK_KEY: "chat-voice-desk-test-capability-000001", COUNTER_MAKER_KEY: "chat-voice-maker-test-capability-00001",
      STMT_VAPID_PRIVATE_JWK: J(await webcrypto.subtle.exportKey("jwk", pushSigning.privateKey)), STMT_VAPID_PUBLIC_KEY: "chat-voice-public-push-key" };
    const harness = orderBook(env); env.ORDERBOOK = harness.ns;
    const deskEnv = { SALT_QUEUE: queue, COUNTER_MAKER_KEY: env.COUNTER_MAKER_KEY, STMT_DESK_KEY: env.STMT_DESK_KEY,
      STMT_SITE: { fetch: (url, init) => counter.fetch(new Request(url, init), env) } };
    env.DESK_MAKER = { fetch: (request) => desk.fetch(request, deskEnv, { waitUntil() {} }) };
    const owner_ = readFileSync(new URL("../stmt/maker.js", import.meta.url), "utf8").match(/OWNER_EMAIL = "([^"]+)"/)[1];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      if (String(url) === "https://" + team + ".cloudflareaccess.com/cdn-cgi/access/certs") return Response.json({ keys: [{ ...publicKey, kid }] });
      if (String(url) === "https://push.fixture.test/send") return new Response(null, { status: 201 });
      throw new Error("Unexpected chat voice fixture request: " + url);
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
      const password = C.newPassword(), ck = await C.contentKey("chat-voice-fixture", U1);
      await store.put("u:" + U1, J({ u: U1, verifier: await C.makeVerifier(password), wrap: await C.wrapKey(password, ck), env: await C.encryptWith(ck, J({ statements: [] })) }));
      const me = as(await sessionOf(U1, password));
      const n = { i: 0 }, R = () => rid("cv-e2e-" + (++n.i));
      const theirs = (u) => [...store.values.keys()].filter((k) => k.startsWith("pic:" + u + ":")).sort(), his = (u) => [...store.values.keys()].filter((k) => k.startsWith("opic:" + u + ":")).sort();
      const lastOf = (x) => { const m = (x.thread || x.order || {}).msgs || []; return m[m.length - 1]; };
      const OAT = ago(3600), oid = "20261221090000-cve2";
      harness.book.append(null, U1, oid, { kind: "copy", at: OAT, order: { id: oid, u: U1, at: OAT, status: "acknowledged", product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, mode: "collect",
        paid: 0, moved: 0, payments: [], history: [{ at: OAT, status: "placed", by: "customer" }, { at: OAT, status: "acknowledged", by: "desk" }],
        msgs: [{ at: OAT, by: "customer", text: "Placed with this note." }] } }, null);
      /* 4: theirs, on their messages: filed with its line, read and opened by Salt Admin, words beside it refused, their delete takes it */
      const wA = wavOf(3, 4), sA = await seal(slipPub, wA), idA = await slipId(sA.ct);
      const a = await me("/thread", { voice: sA, rid: R() }), aLine = lastOf(a), stored0 = theirs(U1), ttl = store.opts.get(picKey(U1, idA));
      const words = await me("/thread", { voice: sA, text: "And this.", rid: R() }), storedW = theirs(U1);
      const read = await owner("/all/maker/pics/" + U1 + "/" + idA), opened = read.photo ? await unseal(slipKeys.privateKey, read.photo, "salt-photo v1") : null;
      const hisWay = await owner("/all/maker/threads/" + U1, { rid: R(), voice: sA });
      const cut = await me("/thread", { del: "c:" + (aLine && aLine.at), rid: R() }), after = theirs(U1);
      ok(a.http === 200 && !!aLine && J([aLine.text, aLine.pic, aLine.aud]) === J(["Voice note", idA, 3]) && J(stored0) === J([picKey(U1, idA)]) && !!ttl && ttl.expirationTtl === 30 * 86400
        && words.http === 400 && words.code === "voiceAlone" && J(storedW) === J(stored0) && read.http === 200 && same(opened, wA) && hisWay.http === 400
        && cut.http === 200 && J(after) === J([]),
        "A4 their voice note on their messages is one line saying Voice note with its length, filed 30 days with it; Salt Admin reads it and it opens under his slip key to the sound; "
        + "words beside it are refused, his road refuses their seal, and their delete takes it: " + J([a.http, aLine, stored0, ttl, words.code, read.http, !!opened, hisWay.http, cut.http, after]));
      /* on an order: by their own road, then their delete; a practice account's stands in its fixture, filed nowhere, and his is refused there */
      const wB = wavOf(2, 5), sB = await seal(slipPub, wB), idB = await slipId(sB.ct);
      const osay = await me("/orders/" + oid + "/say", { voice: sB, rid: R() }), oLine = lastOf(osay), oStored = theirs(U1);
      const oCut = await me("/orders/" + oid + "/unsay", { line: "c:" + (oLine && oLine.at), rid: R() }), oAfter = theirs(U1);
      const fk = await C.contentKey("chat-voice-test-account", TEST_USER), fw = await C.wrapKey(TEST_PASS, fk);
      await store.put("u:" + TEST_USER, J({ u: TEST_USER, test: true, wrap: fw, verifier: await C.makeVerifier(TEST_PASS), env: await C.encryptWith(fk, J({ statements: [] })) }));
      await store.put(fixKey(TEST_USER), J(await sealFixture(build(new Date("2026-10-01T01:00:00.000Z")), { wrap: fw }, TEST_PASS)));
      const ex = as(await sessionOf(TEST_USER, TEST_PASS));
      const xs = await ex("/thread", { voice: sB, rid: R() }), xt = await exampleThread(env, TEST_USER), xl = xt.msgs[xt.msgs.length - 1];
      const xHis = await owner("/all/maker/threads/" + TEST_USER, { rid: R(), voice: await sealOut(readers, wB) });
      ok(osay.http === 200 && !!oLine && J([oLine.text, oLine.pic, oLine.aud]) === J(["Voice note", idB, 2]) && J(oStored) === J([picKey(U1, idB)])
        && oCut.http === 200 && J(oAfter) === J([]) && xs.http === 200 && !!xl && J([xl.text, xl.pic, xl.aud]) === J(["Voice note", idB, 2]) && J(theirs(TEST_USER)) === J([])
        && xHis.http === 400 && J(his(TEST_USER)) === J([]),
        "A4 on an order their voice note is filed with its line by their own road and their delete takes it; a practice account's stands in its fixture, filed nowhere, and his is "
        + "refused there: " + J([osay.http, oLine, oStored, oCut.http, oAfter, xs.http, xl, xHis.http, xHis.error]));
      /* both pages are served under a policy that lets a sound play from a data: address (the notes play so; no blob: is allowed) */
      const pageOf = async (path, h) => { const r = await counter.fetch(new Request("https://counter.fixture.test" + path, { headers: Object.assign({ accept: "text/html" }, h || {}) }), env);
        return [r.status, r.headers.get("content-security-policy") || ""]; };
      const pages = [await pageOf("/"), await pageOf("/all", { "cf-access-jwt-assertion": jwt })];
      ok(pages.every((x) => x[0] === 200 && /(^|;\s*)media-src data:(;|$)/.test(x[1])),
        "A4 the Counter's page and Salt Admin's are served under a policy whose media-src is data: alone, so a voice note plays from its own bytes: " + J(pages));
      /* 5: his. On their chat, sent again under its request id; their page reads it and opens its own wrap; words beside it refused; his delete */
      const wH = wavOf(2, 6), oV = await sealOut(readers, wH), hid = await slipId(oV.ct), R1 = R();
      const h = await owner("/all/maker/threads/" + U1, { rid: R1, voice: oV }), h2 = await owner("/all/maker/threads/" + U1, { rid: R1, voice: oV });
      const hLines = ((h2.thread && h2.thread.msgs) || []).filter((m) => m.by === "desk" && m.pic), hStored = his(U1);
      const hWords = await owner("/all/maker/threads/" + U1, { rid: R(), voice: oV, message: "Here." });
      const got = await me("/pics/" + hid), gOpen = got.photo ? await openOut(phone.privateKey, phoneKid, got.photo) : null;
      const hRead = await owner("/all/maker/opics/" + U1 + "/" + hid), hOpen = hRead.photo ? await openOut(hisKeys.privateKey, "his", hRead.photo) : null;
      const view = await me("/thread"), vLine = ((view.thread && view.thread.msgs) || []).find((m) => m.pic === hid);
      const hCut = await owner("/all/maker/threads/" + U1, { rid: R(), del: "d:" + (hLines[0] && hLines[0].at) }), hAfter = his(U1);
      ok(h.http === 200 && h2.http === 200 && J(hLines.map((m) => [m.text, m.pic, m.aud])) === J([["Voice note", hid, 2]]) && J(hStored) === J([opicKey(U1, hid)]) && J(theirs(U1)) === J([])
        && hWords.http === 400 && got.http === 200 && same(gOpen, wH) && hRead.http === 200 && same(hOpen, wH) && !!vLine && vLine.aud === 2
        && hCut.http === 200 && J(hAfter) === J([]),
        "A5 his voice note on their chat lands once under its request id as one line saying Voice note with its length, filed apart from theirs; words beside it are refused; their "
        + "page is handed its length, reads it and opens its own wrap to the sound, Salt Admin reads it, and his delete takes it: "
        + J([h.http, h2.http, hLines, hStored, hWords.http, got.http, !!gOpen, hRead.http, !!hOpen, vLine, hCut.http, hAfter]));
      /* on an order: by the order's move, once under its request id; the store refusing it answers 503 and the retry files it */
      const oG = await sealOut(readers, wA), gid = await slipId(oG.ct), R2 = R();
      store.refuse = (k) => k === opicKey(U1, gid);
      const m1 = await owner("/all/maker/orders/" + oid + "/move", { rid: R2, voice: oG }), mPart = his(U1);
      const m2 = await owner("/all/maker/orders/" + oid + "/move", { rid: R2, voice: oG }), mAll = his(U1);
      const mLines = ((m2.order && m2.order.msgs) || []).filter((m) => m.by === "desk" && m.pic);
      const mCut = await owner("/all/maker/orders/" + oid + "/move", { rid: R(), del: "d:" + (mLines[0] && mLines[0].at) }), mAfter = his(U1);
      ok(m1.http === 503 && J(mPart) === J([]) && m2.http === 200 && J(mAll) === J([opicKey(U1, gid)]) && J(mLines.map((m) => [m.text, m.pic, m.aud])) === J([["Voice note", gid, 3]])
        && mCut.http === 200 && J(mAfter) === J([]),
        "A5 on an order his voice note goes by the order's move: the store refusing it answers 503, the retry under the same request id files it as one line, and his delete takes it: "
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
    const u = U1, pass = "fixture-pass-cv", ck = await C.contentKey("test-secret", u);
    const prices = { at: new Date().toISOString(), week: { monday: "2026-12-14", label: "14 to 20 Dec 2026" }, soon: [], products: [{ product: "salt", unit: "unit", basis: "yours", rate: 10, orders: 1, sizes: [{ q: 1, price: 10 }] }] };
    const opened = { ok: true, assoc: false, wrap: await C.wrapKey(pass, ck), session: "sess-cv-abcdefghij", env: await C.encryptWith(ck, J({ statements: [] })), prices: await C.encryptWith(ck, J(prices)) };
    const A = ago(3600), B = ago(1800), OLD = ago(1700), H1 = ago(1500), H2 = ago(1400), H3 = ago(1300), H4 = ago(60), TA = ago(2000);
    const H5 = ago(1250), H6 = ago(1150), H7 = ago(1120), [I1, I2, I3, I4, I5, I6, I7, X1] = ["1", "2", "3", "4", "5", "6", "7", "8"].map((c) => c.repeat(32));
    const known = await webcrypto.subtle.generateKey(E, false, ["deriveBits"]), knownPub = await pubOf(known), knownKid = await kidOf(knownPub.x, knownPub.y);
    const other = await webcrypto.subtle.generateKey(E, true, ["deriveBits"]), otherPub = await pubOf(other), otherKid = await kidOf(otherPub.x, otherPub.y);
    const idb = fakeIdb(); await new Promise((res) => { const qq = idb.open("salt-photo-keys", 1); qq.onupgradeneeded = () => qq.result.createObjectStore("keys"); qq.onsuccess = res; });
    idb.dbs.get("salt-photo-keys").stores.get("keys").set(u, { priv: known.privateKey, x: knownPub.x, y: knownPub.y, kid: knownKid, filed: Date.now() });
    const toMe = [{ kid: knownKid, ...knownPub }, { kid: "his", ...hisPub }], toOther = [{ kid: otherKid, ...otherPub }, { kid: "his", ...hisPub }];
    /* a WAV no page of ours makes: its head says 8 kHz, every other field and its samples as ours */
    const W8 = wavOf(2, 7); new DataView(W8.buffer).setUint32(24, 8000, true); new DataView(W8.buffer).setUint32(28, 16000, true);
    const WH = wavOf(2, 7), sealed = { [I1]: await sealOut(toMe, WH), [I4]: await sealOut(toOther, WH), [I5]: await sealOut(toMe, WH),
      [I6]: await sealOut(toMe, enc("Not a sound, sealed as one so it opens.")), [I7]: await sealOut(toMe, W8) };
    const V = (at, by, pic) => ({ at, by, text: "Voice note", pic, aud: 42 });
    const O = { id: "20261221100000-cv02", product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, paid: 0, moved: 0, mode: "collect", status: "acknowledged",
      at: A, history: [{ at: A, status: "placed", by: "customer" }, { at: A, status: "acknowledged", by: "desk" }], seen: { customer: H4, desk: OLD },
      msgs: [{ at: A, by: "customer", text: "Placed with this note." }, { at: B, by: "desk", text: "Yes, after two." }, V(OLD, "customer", X1),
        V(H1, "desk", I1), V(H2, "desk", I4), V(H3, "desk", I2), V(H5, "desk", I5), V(H6, "desk", I6), V(H7, "desk", I7), V(H4, "desk", I3)] };
    const TH = { at: TA, msgs: [{ at: TA, by: "customer", text: "Is it the blue sack?" }], seen: { customer: TA } };
    const posts = [], s = { picReads: {} };
    let snd = null;
    const land = async (doc, body) => {
      const at = new Date().toISOString();
      doc.msgs.push(body.voice ? { at, by: "customer", text: "Voice note", pic: await slipId(body.voice.ct), aud: audOf(docOf(body.voice.ct)) } : { at, by: "customer", text: body.text });
    };
    const dom = new JSDOM(P.landingPage(u, "nce", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
      try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
      if (!win.TextEncoder) win.TextEncoder = TextEncoder;
      win.TextDecoder = TextDecoder;
      win.indexedDB = idb;
      win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
      win.Element.prototype.getClientRects = function () { for (let e = this; e; e = e.parentElement) if (e.hidden) return []; return [{ top: 0, left: 0, right: 1, bottom: 1, width: 1, height: 1 }]; };
      Object.defineProperty(win.navigator, "clipboard", { configurable: true, value: { writeText: async () => {} } });
      snd = phoneSound(win);
      win.fetch = async (path, init) => {
        const r = String(path), m = (init && init.method) || "GET", body = init && init.body ? JSON.parse(init.body) : null;
        if (r === "/open") s.dead = false;
        if (s.dead && init && init.headers && init.headers["X-Stmt-Session-Token"]) return answer(401, { ok: false, session: false });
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
    const w = dom.window, d = w.document, realNow = w.Date.now;
    try { counter: {
      d.getElementById("un").value = u; d.getElementById("pw").value = pass;
      d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => d.querySelector("#pPrices .pmark"));
      d.querySelector('button[data-t="order"]').click();
      await until(() => d.querySelector('#pOrder [data-row="' + O.id + '"]'));
      d.querySelector('#pOrder [data-row="' + O.id + '"]').click();
      const scr = () => d.querySelector('#pOrder .oscreen[data-order="' + O.id + '"]');
      await until(() => scr() && scr().querySelector('[data-part="thread"] .amb-msg')); await settle();
      const say = () => scr().querySelector("input[data-say]"), ref = () => scr().querySelector(".osay .amb-compose__ref");
      const send = () => say() && say().form.querySelector('button[type="submit"]'), mic = () => scr().querySelector('[data-voice-mic="' + O.id + '"]');
      const rec = () => scr().querySelector('[data-voice-rec="' + O.id + '"]'), at = () => say() && say().form.querySelector(".amb-menu-at");
      const bin = () => q(rec(), "[data-voice-bin]"), stop = () => q(rec(), "[data-voice-stop]"), time = () => q(rec(), "[data-voice-time]");
      const said = () => posts.filter((x) => /\/say$/.test(x.r) || (x.r === "/thread" && !x.body.seen)), saidLine = () => t(scr().querySelector("[data-said]"));
      const type = (v) => { say().value = v; say().dispatchEvent(new w.Event("input", { bubbles: true })); };
      const li = (lid) => { const b = scr().querySelector('[data-line="' + lid + '"]'); return b ? b.closest("li.amb-msg") : null; };
      /* a voice line's words: the circle that plays it or the glyph, the glyph, the bar's kind, the track and the length's words */
      const voiceOf = (l) => { const v = q(l, ".amb-msg__text > .amb-msg__voice"), pl = q(v, ":scope > .amb-msg__play"), tr = q(v, "progress.amb-msg__voice-track"), bar = q(v, ".amb-msg__voice-bar");
        return v ? [pl ? "circle" : "tile", useOf(v), bar && bar.tagName.toLowerCase(), tr ? [tr.max, tr.value] : null, t(q(v, ".amb-msg__voice-len"))] : null; };
      const face = (c) => (c ? [useOf(c), c.getAttribute("aria-label")] : null);
      const shown = () => [rec() && !rec().hidden, !say().hidden, !!mic() && !mic().hidden, !!send() && !send().hidden];
      const record = async () => { mic().click(); await until(() => rec() && !rec().hidden); };
      /* 6 */
      await until(() => mic());
      const micEl = mic(), recEl = rec();
      const place6 = [micEl.getAttribute("class"), micEl.type, micEl.getAttribute("aria-label"), useOf(micEl), send() && send().nextElementSibling === micEl, say().nextElementSibling === recEl,
        [...recEl.children].map((c) => [c.tagName.toLowerCase(), c.getAttribute("class"), c.getAttribute("aria-label") || c.getAttribute("role"), useOf(c)]), shown()];
      type("Hi."); const typed6 = shown(); type(""); const cleared6 = shown();
      snd.refuse = true; mic().click(); await until(() => saidLine() === "The microphone could not be used. Allow it for this page and try again."); await settle();
      const refused6 = [saidLine(), shown(), J(snd.asks)];
      snd.refuse = false; await record();
      const going6 = [shown(), !!at() && at().hidden, t(time()), snd.recorders.length && snd.recorders[snd.recorders.length - 1].state];
      bin().click(); await settle();
      const binned6 = [shown(), !!ref() && !ref().hidden, snd.decoded.length, snd.stopped, snd.recorders[snd.recorders.length - 1].state];
      /* a recorder the phone stopped by itself (the microphone taken by a call): the bin still lets the microphone go */
      const nr6 = snd.recorders.length; await record(); await until(() => snd.recorders.length > nr6 && snd.recorders[snd.recorders.length - 1].state === "recording");
      const st6 = snd.stopped; snd.recorders[snd.recorders.length - 1].state = "inactive";
      bin().click(); await settle();
      const dead6 = [snd.stopped - st6, shown(), !!ref() && !ref().hidden];
      snd.spec = "sec=0.5;hz=48000;ch=2"; await record(); stop().click();
      await until(() => saidLine() === "That voice note was under a second. Record it again."); await settle();
      const short6 = [saidLine(), !!ref() && !ref().hidden, shown()];
      snd.spec = "garbled"; await record(); stop().click();
      await until(() => saidLine() === "That recording could not be read. Record it again."); await settle();
      const unread6 = [saidLine(), !!ref() && !ref().hidden];
      snd.spec = "sec=3;hz=48000;ch=2"; await record(); stop().click();
      const sealing6 = saidLine();
      await until(() => ref() && q(ref(), ".amb-compose__ref-play")); await settle();
      const play = () => q(ref(), ".amb-compose__ref-play");
      /* no voice note ready is a failed check, and the Counter's later checks, which need one, stand down */
      if (!play()) { ok(false, "B6 Stop makes the voice note ready first in the reply line behind its play circle; the box says " + J(saidLine())); break counter; }
      const ready6 = [ref().firstElementChild === play(), play().getAttribute("class"), face(play()), t(q(ref(), ".amb-compose__ref-text")),
        ref().lastElementChild.getAttribute("aria-label"), shown(), said().length, snd.decoded[snd.decoded.length - 1], saidLine()];
      play().click(); await settle();
      const a6 = snd.audios[snd.audios.length - 1], heard6 = [face(play()), !!a6 && !a6.paused, a6 && J(wavSays(fromUrl(a6.src)))];
      play().click(); await settle();
      const paused6 = [face(play()), a6 && a6.paused];
      ok(J(place6) === J(["amb-circle amb-circle--lg amb-compose__voice", "button", "Record a voice note", "#amb-mic", true, true,
        [["button", "amb-circle", "Throw the recording away", "#amb-trash"], ["span", "amb-compose__rec-time", "timer", null], ["button", "amb-circle amb-circle--lg", "Stop recording", "#amb-stop"]],
        [false, true, true, false]])
        && J(typed6) === J([false, true, false, true]) && J(cleared6) === J([false, true, true, false])
        && J(refused6) === J(["The microphone could not be used. Allow it for this page and try again.", [false, true, true, false], J([J({ audio: true })])])
        && J(going6) === J([[true, false, false, false], true, "Recording 0:00", "recording"]) && J(binned6) === J([[false, true, true, false], false, 0, 1, "inactive"]) && J(dead6) === J([1, [false, true, true, false], false])
        && J(short6) === J(["That voice note was under a second. Record it again.", false, [false, true, true, false]])
        && J(unread6) === J(["That recording could not be read. Record it again.", false]) && sealing6 === "Sealing the voice note."
        && J(ready6) === J([true, "amb-circle amb-compose__ref-play", ["#amb-play", "Play the voice note"], "Voice note, 0:03 ready to send, sealed so only we can hear it",
          "Remove the voice note", [false, true, false, true], 0, "sec=3;hz=48000;ch=2", ""])
        && J(heard6) === J([["#amb-pause", "Pause the voice note"], true, J(wavSays(MADE3))]) && J(paused6) === J([["#amb-play", "Play the voice note"], true]),
        "B6 the circle that records stands in Send's place, after it, while the box holds nothing to send, and Send while it holds words; a microphone refused says so and leaves the "
        + "box as it was; recording, one line straight after the field takes the box, the bin, the time and the large stop, and the bin keeps nothing and lets the "
        + "microphone go, a recorder the phone stopped by itself too; one under a second and one that "
        + "cannot be read say so; stopped, it says it is sealing, then stands ready first in the reply line behind its own play circle, its length in the words, Send in the circle's "
        + "place; the circle plays it and pauses it: " + J([place6, typed6, cleared6, refused6, going6, binned6, dead6, short6, unread6, sealing6, ready6, heard6, paused6]));
      /* 7 */
      type("Hear this.");
      say().form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      const mineLi = () => [...scr().querySelectorAll('[data-part="thread"] li.amb-msg')].find((l) => q(l, ".amb-msg__voice > .amb-msg__play") && l.querySelector('[data-line^="c:"]'));
      await until(() => said().length === 2 && mineLi()); await settle();
      const p0 = said()[0], p1 = said()[1], vs = p0 && p0.body.voice;
      const pt = vs ? await unseal(slipKeys.privateKey, vs, "salt-photo v1") : null, asSlip = vs ? await unseal(slipKeys.privateKey, vs, "salt-slip v1") : "none";
      const sent7 = [p0 && p0.r, p0 && Object.keys(p0.body).sort().join(","), J(wavSays(pt)), pt && [sampleAt(pt, 0), sampleAt(pt, 24000), sampleAt(pt, 47999)], same(pt, MADE3), asSlip,
        p1 && Object.keys(p1.body).sort().join(","), p1 && p1.body.text, say().value, !!ref()];
      const m7 = mineLi(), line7 = [voiceOf(m7), actsOf(m7, "data-line-act"), q(m7, ".amb-msg__voice-bar").getAttribute("aria-expanded")];
      const n7 = snd.audios.length;
      q(m7, ".amb-msg__play").click(); await settle();
      const a7 = snd.audios[snd.audios.length - 1], pl7 = () => q(mineLi(), ".amb-msg__play");
      a7.currentTime = 1.5; a7.fire("timeupdate");
      const heard7 = [snd.audios.length - n7, same(fromUrl(a7.src), MADE3), a7.srcs.length, face(pl7()), q(mineLi(), "progress.amb-msg__voice-track").value];
      a7.paused = true; a7.fire("ended"); await settle();
      const ended7 = face(pl7());
      const old7 = li("c:" + OLD), oldLine = [voiceOf(old7), actsOf(old7, "data-line-act")];
      ok(J(sent7) === J(["/orders/" + O.id + "/say", "rid,voice", J(wavSays(MADE3)), [-10240, -10240, 2048], true, null, "rid,text", "Hear this.", "", false])
        && J(line7) === J([["circle", "#amb-play", "button", [3, 0], "Voice note, 0:03"], ["reply", "del"], "false"])
        && J(heard7) === J([0, true, 1, ["#amb-pause", "Pause the voice note"], 1.5]) && J(ended7) === J(["#amb-play", "Play the voice note"])
        && J(oldLine) === J([["tile", "#amb-lock", "button", null, "Voice note, 0:42. Sent sealed."], ["reply"]]),
        "B7 Send sends the voice note alone, sealed under 'salt-photo v1' (never as a slip) to a WAV of one channel at 16 kHz, each sample the mean of both channels' three, then "
        + "the words; its line is the play circle and the bar, its track the note's length, the bar opening Reply and Delete (no Copy or Edit); the circle plays it from the copy kept "
        + "this visit (the same player the note ready paused, so no second one), the bar filling as it plays, and the circle says Play again once it ends; one this visit did not send says it went sealed, with nothing to play: "
        + J([sent7, line7, heard7, ended7, oldLine]));
      /* 8: his notes. One sealed to this phone plays only when asked; one at a time; one sealed to another phone; one no longer kept; one not yet in the store */
      const h1 = () => li("d:" + H1), h2 = () => li("d:" + H2), h3 = () => li("d:" + H3), h4 = () => li("d:" + H4), h5 = () => li("d:" + H5), h6 = () => li("d:" + H6), h7 = () => li("d:" + H7);
      const before8 = [voiceOf(h1()), actsOf(h1(), "data-line-act"), voiceOf(h3()), s.picReads[I1] || 0, s.picReads[I4] || 0, s.picReads[I2] || 0, s.picReads[I3] || 0];
      const n8 = snd.audios.length;
      q(h1(), ".amb-msg__play").click();
      const a8 = snd.audios[snd.audios.length - 1], tapped8 = [snd.audios.length - n8, !!a8 && J(wavSays(fromUrl(a8.srcs[0]))), face(q(h1(), ".amb-msg__play"))];
      await until(() => a8 && a8.srcs.length === 2); await settle();
      const heard8 = [s.picReads[I1], same(fromUrl(a8.srcs[1]), WH), !a8.paused, face(q(h1(), ".amb-msg__play")), voiceOf(h1())];
      q(h1(), ".amb-msg__play").click(); await settle();
      const paused8 = [a8.paused, face(q(h1(), ".amb-msg__play"))];
      q(h1(), ".amb-msg__play").click(); await settle();
      const again8 = [snd.audios.length - n8, !a8.paused, s.picReads[I1]];
      q(mineLi(), ".amb-msg__play").click(); await settle();
      const one8 = [a8.paused, face(q(h1(), ".amb-msg__play")), face(q(mineLi(), ".amb-msg__play"))];
      q(mineLi(), ".amb-msg__play").click(); await settle();
      q(h2(), ".amb-msg__play").click();
      await until(() => /another phone/.test(saidLine())); await settle();
      const other8 = [saidLine(), voiceOf(h2()), actsOf(h2(), "data-line-act")];
      q(h3(), ".amb-msg__play").click();
      await until(() => /no longer kept/.test(saidLine())); await settle();
      const gone8 = [saidLine(), voiceOf(h3()), actsOf(h3(), "data-line-act")];
      q(h4(), ".amb-msg__play").click();
      await until(() => /not here yet/.test(saidLine())); await settle();
      const wait8 = [saidLine(), voiceOf(h4()), s.picReads[I3]];
      /* this phone holding no key of its own (its store cleared): nothing is read, and the note is said to be another phone's */
      const keys8 = idb.dbs.get("salt-photo-keys").stores.get("keys"), mine8 = keys8.get(u);
      keys8.delete(u);
      q(h5(), ".amb-msg__play").click();
      await until(() => /another phone/.test(saidLine())); await settle();
      const nokey8 = [saidLine(), voiceOf(h5()), s.picReads[I5] || 0];
      keys8.set(u, mine8);
      /* one that opens to no sound is never played */
      const n8c = snd.audios.length;
      q(h6(), ".amb-msg__play").click();
      await until(() => /could not be opened/.test(saidLine())); await settle();
      const a8c = snd.audios[snd.audios.length - 1], bad8 = [saidLine(), voiceOf(h6()), s.picReads[I6] || 0, snd.audios.length - n8c, a8c && a8c.srcs.length];
      /* nor one whose head is not ours (8 kHz) */
      const n8d = snd.audios.length; q(h7(), ".amb-msg__play").click();
      await until(() => (s.picReads[I7] || 0) === 1 && /could not be opened/.test(saidLine())); await settle();
      const a8d = snd.audios[snd.audios.length - 1], shape8 = [saidLine(), s.picReads[I7] || 0, snd.audios.length - n8d, a8d && a8d.srcs.length];
      ok(J(before8) === J([["circle", "#amb-play", "button", [42, 0], "Voice note, 0:42"], ["reply"], ["circle", "#amb-play", "button", [42, 0], "Voice note, 0:42"], 0, 0, 0, 0])
        && J(tapped8) === J([1, J(["RIFF", "WAVE", "fmt ", 1, 1, HZ, HZ * 2, 2, 16, "data", 320, 160]), ["#amb-pause", "Pause the voice note"]])
        && J(heard8) === J([1, true, true, ["#amb-pause", "Pause the voice note"], ["circle", "#amb-pause", "button", [42, 0], "Voice note, 0:42"]])
        && J(paused8) === J([true, ["#amb-play", "Play the voice note"]]) && J(again8) === J([1, true, 1])
        && J(one8) === J([true, ["#amb-play", "Play the voice note"], ["#amb-pause", "Pause the voice note"]])
        && J(other8) === J(["This voice note was sealed to another phone of yours, so it plays there.", ["tile", "#amb-lock", "button", null, "Voice note, 0:42. Sealed to another phone."], ["reply"]])
        && J(gone8) === J(["This voice note is no longer kept.", ["tile", "#amb-mic", "button", null, "Voice note, 0:42. No longer kept."], ["reply"]])
        && J(wait8) === J(["The voice note is not here yet. Tap play again in a moment.", ["circle", "#amb-play", "button", [42, 0], "Voice note, 0:42"], 1])
        && J(nokey8) === J(["This voice note was sealed to another phone of yours, so it plays there.", ["tile", "#amb-lock", "button", null, "Voice note, 0:42. Sealed to another phone."], 0])
        && J(bad8) === J(["The voice note could not be opened. Tap play again.", ["circle", "#amb-play", "button", [42, 0], "Voice note, 0:42"], 1, 1, 1])
        && J(shape8) === J(["The voice note could not be opened. Tap play again.", 1, 1, 1]),
        "B8 his voice note plays only when asked: nothing is read until the tap, which plays a moment of silence at once (so the phone lets the note play), reads it once, opens it with "
        + "this phone's key and plays it; the circle pauses and resumes it with no second read; one plays at a time; one sealed to another phone, one no longer kept and one not yet in the "
        + "store say so, the first two on the line too; a phone holding no key of its own reads nothing and says the note is another phone's; one that opens to no sound, or to "
        + "a sound whose head no page of ours writes (8 kHz), is never played and says so: " + J([before8, tapped8, heard8, paused8, again8, one8, other8, gone8, wait8, nokey8, bad8, shape8]));
      /* 8b: their messages: a note stops itself at two minutes and goes on its own road */
      d.querySelector('[data-thread="1"]').click();
      await until(() => !d.getElementById("thSheet").hidden && d.querySelector('[data-voice-mic="thread"]'));
      const thMic = () => d.querySelector('[data-voice-mic="thread"]'), thRec = () => d.querySelector('[data-voice-rec="thread"]'), thRef = d.getElementById("thRef");
      const thShown0 = [!!thMic() && !thMic().hidden, thRec() && thRec().hidden, thRec() && thRec().previousElementSibling === d.getElementById("thIn")];
      snd.spec = "sec=125;hz=16000;ch=1"; thMic().click(); await until(() => thRec() && !thRec().hidden);
      const thGoing = [d.getElementById("thIn").hidden, d.getElementById("thPicAt").hidden];
      const shift = Date.now() + 121e3 - realNow.call(w.Date);
      w.Date.now = () => realNow.call(w.Date) + shift;
      await until(() => /up to 2 minutes/.test(t(d.getElementById("thSaid"))) && !thRef.hidden && q(thRef, ":scope > .amb-compose__ref-play"), 1000);
      w.Date.now = realNow;
      const thReady = [t(d.getElementById("thSaid")), t(d.getElementById("thRefT")), d.getElementById("thRefX").getAttribute("aria-label"), thRec().hidden];
      const n8b = said().length;
      d.getElementById("thForm").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => said().length === n8b + 1, 1000); await settle();
      const tp = said()[n8b], tOpen = tp && tp.body.voice ? await unseal(slipKeys.privateKey, tp.body.voice, "salt-photo v1") : null;
      /* the site takes the longest as it was sent, and its body is inside the cap */
      const took8 = tp && tp.body.voice ? await takePhoto(JSON.parse(J(tp.body))) : {}, body8 = tp ? J(tp.body).length : 0;
      ok(J(thShown0) === J([true, true, true]) && J(thGoing) === J([true, true])
        && J(thReady) === J(["A voice note is up to 2 minutes, so it stopped there.", "Voice note, 2:00 ready to send, sealed so only we can hear it", "Remove the voice note", true])
        && !!tp && tp.r === "/thread" && J(Object.keys(tp.body).sort()) === J(["rid", "voice"]) && same(tOpen, MADE120)
        && !!took8.body && took8.body.aud === 120 && body8 > 5e6 && body8 <= PHOTO_BODY_MAX,
        "B8 their messages: the circle that records stands there too, its line after the field; a recording stops by itself at two minutes, says so and stands ready at 2:00, and goes "
        + "alone on its own road, its first two minutes sealed sample for sample; the site takes it as 120 seconds, its body inside the cap: "
        + J([thShown0, thGoing, thReady, tp && Object.keys(tp.body), !!tOpen, tOpen && tOpen.length, took8.body, body8, PHOTO_BODY_MAX]));
      /* 9: a recorder the phone stops by itself (a call takes the microphone) is kept as Stop keeps it; the focus goes to Stop as it records, to the note ready
         once it stops, and back to the circle that records after the bin or the note taken away; a recording stops, kept ready, with its sheet, when its
         order's place is left, at the list and when the page is put away; a note playing stops with its sheet; Log out stops a recording, keeping nothing,
         and a note playing */
      /* each step reads what it finds and a step that finds nothing fails the check, never the run */
      let got9 = null, err9 = "";
      try { got9 = await (async () => {
        const lastRec = () => snd.recorders[snd.recorders.length - 1], lastAudio = () => snd.audios[snd.audios.length - 1];
        const thStop = () => q(thRec(), "[data-voice-stop]"), thBin = () => q(thRec(), "[data-voice-bin]"), thPlay = () => q(thRef, ":scope > .amb-compose__ref-play");
        const thX = () => d.getElementById("thRefX"), thSaid = () => t(d.getElementById("thSaid")), thSheet = () => d.getElementById("thSheet");
        const thRecord = async () => { const n = snd.recorders.length; thMic().click(); await until(() => thRec() && !thRec().hidden && snd.recorders.length > n && lastRec().state === "recording"); };
        snd.spec = "sec=3;hz=48000;ch=2";
        await thRecord();
        const focus9 = d.activeElement === thStop();
        lastRec().stop();
        await until(() => thPlay()); await settle();
        const self9 = [!!thPlay(), thRec().hidden, thSaid(), d.activeElement === thPlay(), snd.decoded[snd.decoded.length - 1]];
        thX().click(); await settle();
        const drop9 = [!thPlay(), !thMic().hidden, d.activeElement === thMic()];
        /* the phone stops it and Stop comes before the phone's word that it stopped: made by that word, whole */
        await thRecord(); lastRec().stop(); thStop().click();
        await until(() => thPlay() || thSaid() === "That recording could not be read. Record it again."); await settle();
        const late9 = [!!thPlay(), thSaid()];
        thX().click(); await settle();
        await thRecord(); thBin().click(); await settle();
        const bin9 = [d.activeElement === thMic(), !thMic().hidden, lastRec().state, !thPlay()];
        /* the sheet shut while it records keeps it ready; a note playing from the sheet stops as it shuts */
        await thRecord();
        d.getElementById("thX").click(); await until(() => thSheet().hidden); await settle();
        const shut9 = lastRec().state;
        d.querySelector('[data-thread="1"]').click(); await until(() => !thSheet().hidden && thPlay()); await settle();
        const kept9 = [shut9, !!thPlay(), thRec().hidden];
        thPlay().click(); await settle();
        const aT = lastAudio(), playing9 = !!aT && !aT.paused;
        d.getElementById("thX").click(); await until(() => thSheet().hidden); await settle();
        const hushed9 = [playing9, aT.paused];
        /* the order's box: its place left, the list, the page put away */
        const pick = () => q(ref(), ".amb-compose__ref-play"), row = () => d.querySelector('#pOrder [data-row="' + O.id + '"]');
        const backTo = async () => { d.querySelector('button[data-t="order"]').click(); await settle(); if (!scr()) { await until(() => row()); row().click(); } await until(() => scr() && pick()); await settle(); };
        await record();
        d.querySelector('button[data-t="home"]').click(); await settle();
        const left9 = lastRec().state;
        await backTo();
        const back9 = [left9, !!pick(), rec().hidden, d.activeElement === pick()];
        ref().lastElementChild.click(); await settle();
        const odrop9 = [!pick(), !mic().hidden, d.activeElement === mic()];
        await record();
        q(scr(), ".oback").click(); await settle();
        const list9 = lastRec().state;
        await until(() => row()); row().click(); await until(() => scr() && pick()); await settle();
        const relist9 = [list9, !!pick()];
        ref().lastElementChild.click(); await settle();
        await record();
        Object.defineProperty(d, "hidden", { configurable: true, get: () => true }); d.dispatchEvent(new w.Event("visibilitychange"));
        await until(() => pick());
        Object.defineProperty(d, "hidden", { configurable: true, get: () => false }); d.dispatchEvent(new w.Event("visibilitychange")); await settle();
        const hid9 = [lastRec().state, !!pick()];
        ref().lastElementChild.click(); await settle();
        /* the focus elsewhere (a place's tab) when the note is made: it stays there */
        await record();
        const homeB = d.querySelector('button[data-t="home"]'); homeB.focus(); stop().click();
        await until(() => pick()); await settle();
        const away9 = [!!pick(), d.activeElement === homeB];
        ref().lastElementChild.click(); await settle();
        /* Log out while it records and one of his notes plays: the microphone goes, nothing is made, the note stops */
        await record();
        const ns9 = snd.stopped, nd9 = snd.decoded.length;
        q(h1(), ".amb-msg__play").click(); await settle();
        const aO = lastAudio(), playingO = !!aO && !aO.paused;
        const lockB = d.getElementById("lock"); lockB.click(); lockB.click(); await settle(); await settle();
        const out9 = [lastRec().state, snd.stopped - ns9, snd.decoded.length - nd9, playingO, aO.paused];
        return [focus9, self9, drop9, late9, bin9, kept9, hushed9, back9, odrop9, relist9, hid9, away9, out9];
      })(); } catch (e) { err9 = String((e && e.message) || e); }
      const [focus9, self9, drop9, late9, bin9, kept9, hushed9, back9, odrop9, relist9, hid9, away9, out9] = got9 || [];
      ok(!err9 && focus9 && J(self9) === J([true, true, "", true, "sec=3;hz=48000;ch=2"]) && J(drop9) === J([true, true, true])
        && J(late9) === J([true, ""]) && J(bin9) === J([true, true, "inactive", true])
        && J(kept9) === J(["inactive", true, true]) && J(hushed9) === J([true, true])
        && J(back9) === J(["inactive", true, true, false]) && J(away9) === J([true, true]) && J(odrop9) === J([true, true, true]) && J(relist9) === J(["inactive", true])
        && J(hid9) === J(["inactive", true]) && J(out9) === J(["inactive", 1, 0, true, true]),
        "B9 a recorder the phone stops by itself is kept and made ready as Stop makes it, and so is one whose Stop comes before the phone's word that it stopped; the focus goes "
        + "to Stop as it records, to the note ready once made, and back to the circle that records after the bin or the note taken away; a recording stops, kept ready, when its "
        + "sheet shuts, its order's place is left, the list is opened and the page is put away; a note playing from the sheet stops as it shuts; Log out stops a recording, "
        + "makes nothing of it and stops a note playing; the focus is never taken from elsewhere, nor moved into a place not shown: "
        + J([err9, focus9, self9, drop9, late9, bin9, kept9, hushed9, back9, odrop9, relist9, hid9, away9, out9]));
      /* 10 (the re-check's M1): a lapse stops a recording, kept ready for the same account let in again; another account signing in on the Sheet
         finds nothing of it, neither ready nor recording */
      let got10 = null, err10 = "";
      try { got10 = await (async () => {
        const lastRec = () => snd.recorders[snd.recorders.length - 1], row = () => d.querySelector('#pOrder [data-row="' + O.id + '"]'), pick = () => q(ref(), ".amb-compose__ref-play");
        const signIn = async (name) => { d.getElementById("un").value = name; d.getElementById("pw").value = pass;
          d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
          if (!(await until(() => d.getElementById("outSheet").hidden && d.getElementById("gate").hidden && t(d.querySelector('#aGlance [data-glance="who"]')).includes(name)))) throw new Error("the sign-in as " + name + " did not finish");
          await settle(); };
        const lapseNow = async () => { s.dead = true; d.dispatchEvent(new w.Event("visibilitychange")); await until(() => !d.getElementById("outSheet").hidden); await settle(); };
        const toOrder = async () => { d.querySelector('button[data-t="order"]').click(); await settle(); if (!scr()) { await until(() => row()); row().click(); } await until(() => scr() && mic()); await settle(); };
        await signIn(u); await toOrder();
        /* the focus on a line of the order's chat (its acts may be open) when the phone stops it: it stays there */
        await record();
        const lw10 = q(scr(), '[data-part="thread"] button.amb-msg__text'); if (lw10) lw10.focus();
        lastRec().stop(); await until(() => pick()); await settle();
        const line10 = [!!lw10, !!pick(), d.activeElement === lw10];
        ref().lastElementChild.click(); await settle();
        /* the note is still being made when the same account is let in again: it is made, never left half made */
        let free = null; snd.hold = new Promise((r) => { free = r; });
        await record();
        await lapseNow();
        const lapsed10 = [lastRec().state, !d.getElementById("outSheet").hidden];
        await signIn(u); free();
        await toOrder(); await until(() => pick());
        const same10 = [!!pick(), !!rec() && rec().hidden];
        await lapseNow();
        await signIn("wxyz-mnpq"); await toOrder();
        const other10 = [!pick(), !!rec() && rec().hidden, lastRec().state];
        return [line10, lapsed10, same10, other10];
      })(); } catch (e) { err10 = String((e && e.message) || e); }
      const [line10, lapsed10, same10, other10] = got10 || [];
      ok(!err10 && J(line10) === J([true, true, true]) && J(lapsed10) === J(["inactive", true]) && J(same10) === J([true, true]) && J(other10) === J([true, true, "inactive"]),
        "B10 a lapse stops a recording and keeps it ready, so the same account let in again on the Sheet finds it in its box, made whole though it was let in "
        + "while the note was being made; another account signing in "
        + "there finds nothing of it, neither ready nor recording; a focus on a line of the chat when the phone stops it stays there: " + J([err10, line10, lapsed10, same10, other10]));
    } } finally { w.Date.now = realNow; w.close(); }
  }

  /* ---------------- C. Salt Admin ---------------- */
  {
    const fix = await slipFixture();
    const base = await webcrypto.subtle.importKey("raw", enc(fix.pass), "PBKDF2", false, ["deriveKey"]);
    const env0 = fix.envelope, aes = await webcrypto.subtle.deriveKey({ name: "PBKDF2", salt: Buffer.from(env0.salt, "base64"), iterations: 150000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const slipJwk = JSON.parse(new TextDecoder().decode(await webcrypto.subtle.decrypt({ name: "AES-GCM", iv: Buffer.from(env0.iv, "base64") }, aes, Buffer.from(env0.ct, "base64"))));
    const slipPriv = await webcrypto.subtle.importKey("jwk", slipJwk, E, false, ["deriveBits"]);
    const T1 = ago(1500), T2 = ago(1200), T6 = ago(1100), T5 = ago(900), T3 = ago(600), T4 = ago(300), TP = ago(1000);
    const [ID1, ID2, ID3, HS1, IDP] = ["1", "2", "3", "8", "7"].map((c) => c.repeat(32)), U2 = "wxyz-pqrs";
    const toBoth = [{ kid: phoneKid, ...phonePub }, { kid: "his", x: fix.pub.x, y: fix.pub.y }];
    const WT = wavOf(2, 8), WS = wavOf(2, 9);
    const got = { [ID1]: await seal(fix.pub, WT), [ID3]: await seal(fix.pub, enc("Not a sound, sealed as one so it opens.")) }, hisGot = { [HS1]: await sealOut(toBoth, WS) };
    /* a customer who read his sealed note and sent its ciphertext back as their own: their line names his id */
    got[HS1] = { v: 1, epk: (await seal(fix.pub, WT)).epk, iv: hisGot[HS1].iv, ct: hisGot[HS1].ct };
    const V = (by, at, pic) => ({ by, at, text: "Voice note", pic, aud: 42 });
    const lines = [V("customer", T1, ID1), V("customer", T2, ID2), V("customer", T6, ID3), V("customer", T5, HS1), V("desk", T3, HS1), { by: "customer", at: T4, text: "Is it the blue sack?" }];
    /* a practice account's chat, its voice line standing in its fixture */
    const practice = { u: U2, quiet: null, test: true, msgs: [V("customer", TP, IDP)] };
    const st = { refuse: false };
    let snd = null;
    const p = await richOwnerPage({ pageWork, slip: true, threads: () => ({ ok: true, threads: [{ u: U1, quiet: null, msgs: copy(lines) }, copy(practice)] }),
      before: (w) => { snd = phoneSound(w); },
      extra: (route, body) => {
        if (route === "/all/maker/slip/key") return { ok: true, key: fix.pub };
        if (route === "/all/maker/pkeys/" + U1) return { ok: true, keys: [{ kid: phoneKid, x: phonePub.x, y: phonePub.y, at: T1 }] };
        const pm = route.match(/^\/all\/maker\/pics\/[^/]+\/([0-9a-f]{32})$/);
        if (pm) return got[pm[1]] ? { ok: true, photo: got[pm[1]] } : { refuse: "that photo is not kept", status: 404 };
        const hm = route.match(/^\/all\/maker\/opics\/[^/]+\/([0-9a-f]{32})$/);
        if (hm) return hisGot[hm[1]] ? { ok: true, photo: hisGot[hm[1]] } : { refuse: "that photo is not kept", status: 404 };
        if (body && body.voice && st.refuse) return { refuse: "the voice note could not be read; record it again", status: 400 };
        /* his note landed on their chat: the next read of the chat holds its line */
        if (body && body.voice && route === "/all/maker/threads/" + U1) return slipId(body.voice.ct).then((id) => { lines.push({ by: "desk", at: new Date().toISOString(), text: "Voice note", pic: id, aud: audOf(docOf(body.voice.ct)) }); return undefined; });
        return undefined;
      } });
    const w = p.w, realNow = w.Date.now;
    try {
      const d = p.d;
      const until = async (f, n = 200) => { for (let i = 0; i < n && !f(); i++) { await p.work.quiet(); await sleep(5); } return !!f(); };
      const click = async (e) => { if (e) e.click(); await p.work.quiet(); };
      await p.work.quiet();
      enter(d, "customers", "messages"); await p.work.quiet(); await p.work.quiet();
      await click(d.querySelector('#makerChatList [data-thread="' + U1 + '"] .amb-row__main')); await p.work.quiet();
      const li = (lid) => { const b = d.querySelector('#makerChatLines [data-line="' + lid + '"]'); return b ? b.closest("li.amb-msg") : null; };
      const voiceOf = (l) => { const v = q(l, ".amb-msg__text > .amb-msg__voice"), pl = q(v, ":scope > .amb-msg__play"), tr = q(v, "progress.amb-msg__voice-track"), bar = q(v, ".amb-msg__voice-bar");
        return v ? [pl ? "circle" : "tile", useOf(v), bar && bar.tagName.toLowerCase(), tr ? [tr.max, tr.value] : null, t(q(v, ".amb-msg__voice-len"))] : null; };
      const face = (c) => (c ? [useOf(c), c.getAttribute("aria-label")] : null);
      const reads = (kind, id) => p.wire.filter((x) => x.startsWith("/all/maker/" + kind + "/" + U1 + "/" + id + " ")).length;
      const theirLi = () => li("c:" + T1), goneLi = () => li("c:" + T2), hisLi = () => li("d:" + T3), spoofLi = () => li("c:" + T5), noWavLi = () => li("c:" + T6);
      const pane = () => d.getElementById("makerChatOpen"), status = () => t(pane().querySelector('p.msg[role="status"]'));
      const playOf = (l) => q(l, ".amb-msg__voice > .amb-msg__play");
      const lastAudio = () => snd.audios[snd.audios.length - 1];
      /* 9 */
      const sealed9 = [voiceOf(theirLi()), actsOf(theirLi(), "data-act"), voiceOf(hisLi()), actsOf(hisLi(), "data-act"), reads("pics", ID1) + reads("pics", ID2) + reads("opics", HS1)];
      await click(q(theirLi(), '[data-act="chat.photo-unlock"]'));
      const f = d.querySelector('[data-act="vault.passphrase"]'); if (f) f.value = p.slipPass;
      await click(d.querySelector('[data-act="vault.open"]')); await p.work.quiet(); await p.work.quiet();
      await until(() => voiceOf(theirLi()) && voiceOf(theirLi())[0] === "circle");
      const open9 = [voiceOf(theirLi()), actsOf(theirLi(), "data-act"), playOf(theirLi()) && playOf(theirLi()).getAttribute("data-act"), reads("pics", ID1) + reads("pics", ID2) + reads("opics", HS1)];
      const n9 = snd.audios.length;
      playOf(theirLi()).click();
      const a9 = lastAudio(), quiet9 = [snd.audios.length - n9, !!a9 && J(wavSays(fromUrl(a9.srcs[0])))];
      await until(() => a9.srcs.length === 2);
      const heard9 = [reads("pics", ID1), same(fromUrl(a9.srcs[1]), WT), !a9.paused, face(playOf(theirLi()))];
      await click(playOf(theirLi()));
      const paused9 = [a9.paused, face(playOf(theirLi())), reads("pics", ID1), snd.audios.length - n9];
      await click(playOf(hisLi()));
      const aH = lastAudio(); await until(() => aH.srcs.length === 2);
      const his9 = [reads("opics", HS1), same(fromUrl(aH.srcs[1]), WS), !aH.paused];
      await click(playOf(hisLi()));
      /* their line naming his id is never his opened note: it is theirs to open, and it opens to nothing */
      await click(playOf(spoofLi()));
      await until(() => /could not be opened/.test(status()));
      const spoof9 = [status(), voiceOf(spoofLi()), lastAudio().srcs.length, voiceOf(hisLi())];
      await click(playOf(goneLi()));
      await until(() => /no longer kept/.test(status()));
      const gone9 = [status(), voiceOf(goneLi()), actsOf(goneLi(), "data-act")];
      /* one that opens to no sound is never played */
      const n9c = snd.audios.length;
      await click(playOf(noWavLi()));
      await until(() => /could not be opened/.test(status()));
      const noWav9 = [status(), voiceOf(noWavLi()), reads("pics", ID3), snd.audios.length - n9c, lastAudio().srcs.length];
      ok(J(sealed9) === J([["tile", "#amb-lock", "button", null, "Voice note, 0:42. Unlock to hear it."], ["chat.line-reply", "chat.photo-unlock"],
        ["tile", "#amb-lock", "button", null, "Voice note, 0:42. Unlock to hear it."], ["chat.line-reply", "chat.photo-unlock", "chat.line-delete"], 0])
        && J(open9) === J([["circle", "#amb-play", "button", [42, 0], "Voice note, 0:42"], ["chat.line-reply"], "chat.voice-play", 0])
        && J(quiet9) === J([1, J(["RIFF", "WAVE", "fmt ", 1, 1, HZ, HZ * 2, 2, 16, "data", 320, 160])])
        && J(heard9) === J([1, true, true, ["#amb-pause", "Pause the voice note"]]) && J(paused9) === J([true, ["#amb-play", "Play the voice note"], 1, 1])
        && J(his9) === J([1, true, true])
        && J(spoof9) === J(["The voice note could not be opened. Tap play again.", ["circle", "#amb-play", "button", [42, 0], "Voice note, 0:42"], 1,
          ["circle", "#amb-play", "button", [42, 0], "Voice note, 0:42"]])
        && J(gone9) === J(["This voice note is no longer kept.", ["tile", "#amb-mic", "button", null, "Voice note, 0:42. No longer kept."], ["chat.line-reply"]])
        && J(noWav9) === J(["The voice note could not be opened. Tap play again.", ["circle", "#amb-play", "button", [42, 0], "Voice note, 0:42"], 1, 1, 1]),
        "C9 sealed, a voice line shows the lock and says to unlock, with Reply and Unlock, nothing read; unlocked it is its play circle and bar, still nothing read; play plays a moment of "
        + "silence at once, reads it once, opens it under the slip key and plays it, and pauses it with no second read; his own opens by his wrap; a line of theirs naming his id is "
        + "never his note; one no longer kept says so, with the microphone glyph and nothing to play; one that opens to no sound is never played and says so: "
        + J([sealed9, open9, quiet9, heard9, paused9, his9, spoof9, gone9, noWav9]));
      /* 10 */
      const form = () => pane().querySelector("form.amb-compose"), box = () => q(form(), "textarea"), send = () => q(form(), '[data-act="chat.send"]');
      const mic = () => q(form(), ':scope > button.amb-compose__voice'), rec = () => q(form(), ":scope > .amb-compose__rec"), at = () => q(form(), ":scope > .amb-menu-at");
      const refLine = () => q(form(), ":scope > .amb-compose__ref"), refPlay = () => q(refLine(), ":scope > .amb-compose__ref-play");
      const shown = () => [!!rec() && !rec().hidden, !box().hidden, !!mic() && !mic().hidden, !!send() && !send().hidden];
      const type = (v) => { box().value = v; box().dispatchEvent(new w.Event("input", { bubbles: true })); };
      const route = "/all/maker/threads/" + U1, sent = () => p.posts.filter((x) => x.route === route);
      const record = async () => { await click(mic()); await until(() => rec() && !rec().hidden); };
      await until(() => mic() && !mic().hidden);
      const place10 = [mic().getAttribute("class"), mic().getAttribute("data-act"), mic().getAttribute("aria-label"), useOf(mic()), send().nextElementSibling === mic(),
        box().nextElementSibling === rec(), [...rec().children].map((c) => [c.getAttribute("data-act") || c.id, c.getAttribute("aria-label") || c.getAttribute("role"), useOf(c)]), shown()];
      type("Hello."); const typed10 = shown(); type("");
      snd.refuse = true; await click(mic()); await until(() => /microphone could not be used/.test(status()));
      const refused10 = [status(), shown()];
      snd.refuse = false; await record();
      const going10 = [shown(), at().hidden, t(d.getElementById("chatRecTime"))];
      await click(q(rec(), '[data-act="chat.voice-bin"]')); await sleep(30); await p.work.quiet();
      const binned10 = [shown(), !!refLine() && !refLine().hidden, status()];
      /* one under a second says so and stands nowhere */
      snd.spec = "sec=0.5;hz=48000;ch=2"; await record();
      q(rec(), '[data-act="chat.voice-stop"]').click();
      await until(() => /under a second/.test(status()));
      const short10 = [status(), !!refPlay(), shown()];
      /* a reply begun before it is let go once the note stands ready: a voice note goes alone, and the words after it quote nothing */
      await click(q(theirLi(), '[data-act="chat.line-reply"]'));
      const replying10 = t(q(refLine(), ".amb-compose__ref-text"));
      snd.spec = "sec=3;hz=48000;ch=2"; await record();
      q(rec(), '[data-act="chat.voice-stop"]').click();
      const sealing10 = status();
      await until(() => refPlay() || (status() && status() !== sealing10));
      if (!refPlay()) { ok(false, "C10 Stop makes the voice note ready behind its play circle; the box says " + J(status())); return; }
      const ready10 = [refLine().firstElementChild === refPlay(), refPlay().getAttribute("class"), refPlay().getAttribute("data-act"), face(refPlay()),
        t(q(refLine(), ".amb-compose__ref-text")), q(refLine(), 'button[data-act="chat.re-cancel"]').getAttribute("aria-label"), shown(), status()];
      type("Hear it.");
      const n10 = sent().length;
      await click(send());
      await until(() => sent().length === n10 + 2);
      const two = sent().slice(n10), vo = two[0] && two[0].body.voice;
      const forPhone = vo ? await openOut(phone.privateKey, phoneKid, vo) : null, forHim = vo ? await openOut(slipPriv, "his", vo) : null;
      const taken = vo ? await takeOutPhoto({ rid: two[0].body.rid, voice: vo }) : {};
      const sent10 = [two.map((x) => Object.keys(x.body).sort().join(",")), !!vo && vo.v === 2 && J(vo.to.map((e) => e.kid)) === J([phoneKid, "his"]), same(forPhone, MADE3),
        same(forHim, MADE3), taken.body && taken.body.aud, two[1] && two[1].body.message, !refLine() || refLine().hidden, box().value];
      /* the note he sent plays again at once this visit, read from nowhere */
      const mineId = taken.body && taken.body.pic, mineLi = () => li("d:" + (lines.find((l) => l.pic === mineId) || {}).at);
      await until(() => mineLi() && playOf(mineLi()));
      const n10a = snd.audios.length;
      await click(playOf(mineLi()));
      const aM = lastAudio(), mine10 = [voiceOf(mineLi())[4], snd.audios.length - n10a, aM.srcs.length, same(fromUrl(aM.srcs[0]), MADE3), reads("opics", mineId)];
      await click(playOf(mineLi()));
      ok(J(place10) === J(["amb-circle amb-circle--lg amb-compose__voice", "chat.voice-rec", "Record a voice note", "#amb-mic", true, true,
        [["chat.voice-bin", "Throw the recording away", "#amb-trash"], ["chatRecTime", "timer", null], ["chat.voice-stop", "Stop recording", "#amb-stop"]], [false, true, true, false]])
        && J(typed10) === J([false, true, false, true])
        && J(refused10) === J(["The microphone could not be used. Allow it for this page and try again.", [false, true, true, false]])
        && J(going10) === J([[true, false, false, false], true, "Recording 0:00"]) && J(binned10) === J([[false, true, true, false], false, ""])
        && J(short10) === J(["That voice note was under a second. Record it again.", false, [false, true, true, false]]) && /^Replying to .+ Voice note$/.test(replying10)
        && sealing10 === "Sealing the voice note."
        && J(ready10) === J([true, "amb-circle amb-compose__ref-play", "chat.voice-play", ["#amb-play", "Play the voice note"],
          "Voice note, 0:03 ready to send, sealed so only they and you can hear it", "Remove the voice note", [false, true, false, true], ""])
        && J(sent10) === J([["rid,voice", "message,rid"], true, true, true, 3, "Hear it.", true, ""]) && J(mine10) === J(["Voice note, 0:03", 1, 1, true, 0]),
        "C10 the circle that records stands in Send's place, after it, while the box holds nothing, its recording line straight after the box; a microphone refused says so; recording, "
        + "the line takes the box and the bin keeps nothing; one under a second says so; Stop says it is sealing, then it stands ready first in the reply line behind its own play "
        + "circle, its length in the words, a reply begun before it let go; Send sends it alone, sealed once with its key wrapped for their phone and for him, to the WAV the site takes as 3 seconds, then the words; the line it lands as plays at once, "
        + "read from nowhere: " + J([place10, typed10, refused10, going10, binned10, short10, replying10, sealing10, ready10, sent10, mine10]));
      /* a refusal keeps it ready under the same request id and the words in the box; on an order it goes alone by the order's move, stopped by itself at two minutes */
      st.refuse = true;
      snd.spec = "sec=3;hz=48000;ch=2"; await record(); await click(q(rec(), '[data-act="chat.voice-stop"]')); await until(() => refPlay());
      type("Kept words.");
      const n10b = sent().length;
      await click(send()); await until(() => sent().length === n10b + 1); await p.work.quiet();
      const first = sent()[n10b], refused10b = [sent().length - n10b, !!refPlay(), box().value, /The voice note is kept; send it again\.$/.test(status())];
      st.refuse = false;
      await click(send()); await until(() => sent().length === n10b + 3);
      const again = sent().slice(n10b + 1);
      const againOk = !!first && J(again.map((x) => Object.keys(x.body).sort().join(","))) === J(["rid,voice", "message,rid"]) && again[0].body.rid === first.body.rid
        && J(again[0].body.voice) === J(first.body.voice) && again[1].body.message === "Kept words." && !refPlay();
      const pickTo = async (k) => { await click(pane().querySelector('[data-act="chat.to"]')); await click(pane().querySelector('#chatToMenu > [data-act="chat.to-pick"][data-key="' + k + '"]')); };
      await pickTo("ord-a1");
      await until(() => mic() && !mic().hidden);
      snd.spec = "sec=125;hz=16000;ch=1"; await record();
      const shift = Date.now() + 121e3 - realNow.call(w.Date);
      w.Date.now = () => realNow.call(w.Date) + shift;
      /* the recording's quarter-second tick, which Salt Admin's window holds for the test to fire */
      p.intervals.filter((x) => x.ms === 250 && !x.off).forEach((x) => x.f());
      await until(() => refPlay(), 600);
      w.Date.now = realNow;
      const long10 = [status(), t(q(refLine(), ".amb-compose__ref-text"))];
      const nm = p.posts.length;
      await click(pane().querySelector('[data-act="order.reply"]')); await until(() => p.posts.slice(nm).some((x) => /\/move$/.test(x.route)));
      const mv = p.posts.slice(nm).filter((x) => /\/move$/.test(x.route));
      const mvOpen = mv[0] && mv[0].body.voice ? await openOut(slipPriv, "his", mv[0].body.voice) : null;
      ok(J(refused10b) === J([1, true, "Kept words.", true]) && againOk && mv.length === 1 && mv[0].route === "/all/maker/orders/ord-a1/move"
        && J(Object.keys(mv[0].body).sort()) === J(["rid", "voice"]) && mv[0].body.voice.v === 2 && same(mvOpen, MADE120) && !refPlay()
        && J(long10) === J(["A voice note is up to 2 minutes, so it stopped there.", "Voice note, 2:00 ready to send, sealed so only they and you can hear it"]),
        "C10 a refusal keeps the voice note ready and the words in the box, and Send again sends it under the same request id, then the words; on an order a recording stops by "
        + "itself at two minutes, says so, and goes alone by the order's move, its first two minutes sealed sample for sample: "
        + J([refused10b, again.map((x) => Object.keys(x.body)), long10, mv.map((x) => [x.route, Object.keys(x.body)]), mvOpen && mvOpen.length]));
      /* a practice account's voice line is never opened, the vault open or not: it says so, with nothing to play and nothing read */
      await click(d.querySelector('#makerChatList [data-thread="' + U2 + '"] .amb-row__main')); await p.work.quiet();
      await until(() => li("c:" + TP));
      const prac = li("c:" + TP), practice9 = [voiceOf(prac), !!playOf(prac), p.wire.filter((x) => x.includes(IDP)).length];
      ok(J(practice9) === J([["tile", "#amb-mic", "button", null, "Voice note, 0:42. A practice note is not kept."], false, 0]),
        "C9 a practice account's voice line is never opened, the vault open: it says a practice note is not kept, with the microphone glyph, nothing to play and nothing read: "
        + J(practice9));
      /* 11: a recorder the phone stops by itself is kept as Stop keeps it; the focus goes to Stop as it records, to the note ready once it stops, and back to the
         circle that records after the bin or the note taken away; a recording stops, kept ready, with the vault's lock and when Messages is left */
      await click(d.querySelector('#makerChatList [data-thread="' + U1 + '"] .amb-row__main')); await p.work.quiet();
      await until(() => mic() && !mic().hidden);
      const lastRec = () => snd.recorders[snd.recorders.length - 1], stopB = () => q(rec(), '[data-act="chat.voice-stop"]'), binB = () => q(rec(), '[data-act="chat.voice-bin"]');
      const cancel = () => q(refLine(), 'button[data-act="chat.re-cancel"]');
      snd.spec = "sec=3;hz=48000;ch=2"; await record();
      const focus11 = d.activeElement === stopB();
      lastRec().stop(); await until(() => refPlay() || /could not/.test(status()));
      const self11 = [!!refPlay(), rec().hidden, status(), d.activeElement === refPlay()];
      await click(cancel());
      const drop11 = [!refPlay(), !mic().hidden, d.activeElement === mic()];
      /* the focus on a line of the chat (its acts may be open) when the phone stops it: it stays there */
      await record();
      const lw11 = q(d.getElementById("makerChatOpen"), "button.amb-msg__text"); if (lw11) lw11.focus();
      lastRec().stop(); await until(() => refPlay() || /could not/.test(status()));
      const line11 = [!!lw11, !!refPlay(), d.activeElement === lw11];
      await click(cancel());
      await record(); lastRec().stop(); stopB().click(); await until(() => refPlay() || /could not/.test(status()));
      const late11 = [!!refPlay(), status()];
      await click(cancel());
      await record(); await click(binB());
      const bin11 = [d.activeElement === mic(), !mic().hidden, lastRec().state];
      const vsw = d.getElementById("vaultSwitch");
      await record(); await click(vsw); await until(() => refPlay() || /could not/.test(status()));
      const lock11 = [!!vsw, lastRec().state, !!refPlay()];
      await click(cancel());
      await record(); enter(d, "orders"); await p.work.quiet();
      const left11 = lastRec().state;
      enter(d, "customers", "messages"); await p.work.quiet(); await p.work.quiet();
      await click(d.querySelector('#makerChatList [data-thread="' + U1 + '"] .amb-row__main')); await p.work.quiet();
      await until(() => refPlay());
      const back11 = [left11, !!refPlay()];
      ok(focus11 && J(self11) === J([true, true, "", true]) && J(drop11) === J([true, true, true]) && J(line11) === J([true, true, true]) && J(late11) === J([true, ""])
        && J(bin11) === J([true, true, "inactive"]) && J(lock11) === J([true, "inactive", true]) && J(back11) === J(["inactive", true]),
        "C11 a recorder the phone stops by itself is kept and made ready as Stop makes it, and so is one whose Stop comes before the phone's word that it stopped; the focus "
        + "goes to Stop as it records, to the note ready once made, and back to the circle that records after the bin or the note taken away; a recording stops, kept ready, "
        + "with the vault's lock and when Messages is left; a focus on a line of the chat stays there: " + J([focus11, self11, drop11, line11, late11, bin11, lock11, back11]));
    } finally { w.Date.now = realNow; p.w.close(); }
  }
}
