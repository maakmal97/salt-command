/* test/admin-bio-unlock.mjs: FACE OR FINGERPRINT OPENS NAMES ON THIS PHONE, WITH THE OWNER'S OWN COUNTER PASSKEY: in place of the vault
 * password, one passkey, the one his Counter account already has, opens names and places (stmt/owner.js, the block that opens with BIO_KEY; stmt/adminbio.js;
 * docs/STATEMENTS.md "The one unlock").
 *
 * Shop > This device > Face or fingerprint asks for the vault password once on this phone; Save asks the passkey the owner's admin account signs in to the Counter
 * with (no passkey is made here), the Worker checks it against the Counter's own record and gives this phone a token and a share of its own, and the password is
 * sealed under this phone's half beside that share. From then on Show names and every Unlock ask that passkey first, from the same tap. Each check is red under its
 * own mutation (test/admin-bio-unlock.mutations.json, run with tools/section.mjs). What is proved here:
 *   A  a browser with no passkeys shows no row and no pill, and Show names asks for the password as it did; with one, the row shows, Off
 *   B  turning it on: the owner's passkeys and a challenge fetched while the password is typed (a wrong one stores nothing and asks no passkey), then Save, which
 *      asks those passkeys from inside the tap with the face or the finger required and makes none; what each side keeps, that neither carries the password, and
 *      that the seal opens under this phone's half beside the Worker's share and not without it
 *   C  opening: Show names asks that passkey, from inside the tap, to sign a challenge minted ahead, and the names show; the challenges fetched ahead and at the tap;
 *      turned down, the password's Sheet with Use face or fingerprint; a signature refused; the Worker unable to read the owner or his passkeys (the seal kept); a phone
 *      the Worker does not see yet, or no longer knows; a passkey the Counter no longer keeps, no longer lists for the account, that is no longer the owner's account's,
 *      or whose key is no longer the one this phone was linked with; a sealed password that no longer opens: each forgotten with this phone's share, and the passkey
 *      itself never dropped from the passkey store
 *   D  the roads that end early: an owner with no passkey on the Counter yet, Save turned down, the Sheet closed or the page hidden while the passkey is asked (a
 *      save it hid during that then fails lets the password go), the page hidden before Save, a link the Worker refuses or answers without a share or a phone, a seal
 *      this phone cannot keep, a link not answered in 15 seconds (the share it files late dropped), the Sheet closed while the Worker links, no challenge fetched
 *      ahead, and Off
 *   E  a second phone set up with the same passkey keeps a share of its own, and neither phone's Off touches the other
 *   F  a phone that kept a passkey of its own for names (v 1 and v 2) forgets it as the page opens, that passkey dropped, its share dropped from the Worker, and the next
 *      Sheet says why
 * Drawn by the maker harness (test/maker-act.mjs), which seals the invented names, places and slip key under one invented password. */
import { webcrypto, createHash, generateKeyPairSync, sign } from "node:crypto";
import { richOwnerPage, byAct, slipFixture } from "./maker-act.mjs";
import { handleAdminBio } from "../stmt/adminbio.js";
import { signIns } from "./signins-harness.mjs";
const KEY = "salt-admin-vault-bio", WRONG = "invented-wrong-pass", OWNER = "fixture-owner", CODE = "AZZ9-TST", HOST = "counter.fixture.test";
const b64url = (bytes) => Buffer.from(bytes).toString("base64url");
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const hex = (t) => createHash("sha256").update(String(t)).digest("hex");
const phoneKey = (t) => "abiop:" + hex(t), oldKey = (id) => "abio:" + hex(id), pkcKey = (ch) => "pkc:" + hex(ch), pkKey = (id) => "pk:" + hex(id);
const ab = (u8) => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);

/* THE WORLD BEHIND THE PAGES: the Worker's store (each value and its lifetime kept), the owner as the Worker reads it, and the passkey store his phones share (his
   passkey manager syncs, so every phone holds the same passkeys). add() saves a passkey on the Counter for an account, as stmt/passkey.js files it. */
function world() {
  const kv = new Map(), ttl = new Map(), keys = new Map();
  const STMT = { async get(k, t) { const v = kv.has(k) ? kv.get(k) : null; return v === null || t !== "json" ? v : JSON.parse(v); },
    async put(k, v, opts) { kv.set(k, v); ttl.set(k, opts && opts.expirationTtl); }, async delete(k) { kv.delete(k); ttl.delete(k); } };
  const W = { kv, ttl, keys, STMT, owner: { u: OWNER, code: CODE }, ids: [] };
  /* W.fail and W.idsFail: the Worker's own reads of the owner and of his passkeys throw, as a store that cannot be read does */
  W.own = { owner: async () => { if (W.fail) throw new Error("fixture: the roster cannot be read"); return W.owner; },
    ids: async (u) => { if (W.idsFail) throw new Error("fixture: the passkeys cannot be read"); return u === OWNER ? W.ids.slice() : []; } };
  W.add = (u) => {
    const raw = webcrypto.getRandomValues(new Uint8Array(16)), id = b64url(raw), pair = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const spki = b64url(pair.publicKey.export({ type: "spki", format: "der" }));
    keys.set(id, pair);
    kv.set(pkKey(id), JSON.stringify({ u, cid: id, spki, alg: -7, share: b64url(webcrypto.getRandomValues(new Uint8Array(32))), prfWrap: null, at: new Date().toISOString() }));
    if (u === OWNER) W.ids.push(id);
    return id;
  };
  W.phones = () => [...kv.keys()].filter((k) => k.startsWith("abiop:"));
  return W;
}

/* the phone's passkey store, as a test drives it: every get kept with whether it came inside a tap; a get signs with the first passkey it holds of those asked
   (badSig: with another key); getMode deny turns the face down; held keeps the answer until release(); create is never meant to be called and is counted */
function passkeys(w, W) {
  const st = { gets: [], creates: 0, dropped: [], inTap: false, getMode: "ok", held: null, avail: true, badSig: false };
  const rpHash = () => createHash("sha256").update(w.location.hostname).digest();
  const client = (ch) => Buffer.from(JSON.stringify({ type: "webauthn.get", challenge: b64url(new Uint8Array(ch)), origin: w.location.origin, crossOrigin: false }));
  const refuse = (name) => { const e = new Error("fixture: " + name); e.name = name; return Promise.reject(e); };
  const out = (value) => (st.held ? new Promise((resolve, reject) => { st.release = (bad) => { st.held = null; if (bad) reject(Object.assign(new Error("fixture"), { name: bad })); else resolve(value); }; }) : Promise.resolve(value));
  w.PublicKeyCredential = function PublicKeyCredential() {};
  w.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = async () => st.avail;
  w.PublicKeyCredential.signalUnknownCredential = async (o) => { st.dropped.push(o.credentialId); };
  Object.defineProperty(w.navigator, "credentials", { configurable: true, value: {
    create() { st.creates++; return refuse("NotAllowedError"); },
    get(o) {
      st.gets.push({ o, tap: st.inTap });
      if (st.getMode === "deny") return refuse("NotAllowedError");
      const id = (o.publicKey.allowCredentials || []).map((c) => b64url(new Uint8Array(c.id))).find((x) => W.keys.has(x));
      if (!id) return refuse("NotAllowedError");
      const cd = client(o.publicKey.challenge), ad = Buffer.concat([rpHash(), Buffer.from([0x05, 0, 0, 0, 1])]);
      const key = st.badSig ? generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey : W.keys.get(id).privateKey;
      const sig = sign("sha256", Buffer.concat([ad, createHash("sha256").update(cd).digest()]), key);
      return out({ rawId: ab(Buffer.from(id, "base64url")), type: "public-key", response: { clientDataJSON: ab(cd), authenticatorData: ab(ad), signature: ab(sig) }, getClientExtensionResults: () => ({}) });
    } } });
  return st;
}

/* the seal, as the page makes and opens it: this phone's half and the Worker's share side by side, padded to 64 bytes, bound to the passkey's id */
const aad = (id) => new TextEncoder().encode("salt-admin vault v1 " + id);
async function shareKey(h, share, use) {
  const both = Buffer.concat([Buffer.from(h, "base64"), Buffer.from(share, "base64url")]);
  if (both.length !== 64) throw new Error("halves");
  const base = await webcrypto.subtle.importKey("raw", both, "HKDF", false, ["deriveKey"]);
  return webcrypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: new TextEncoder().encode("salt-admin vault share v1") }, base, { name: "AES-GCM", length: 256 }, false, [use]);
}
async function unsealShared(rec, share) {
  try {
    const a = new Uint8Array(await webcrypto.subtle.decrypt({ name: "AES-GCM", iv: Buffer.from(rec.iv, "base64"), additionalData: aad(rec.c) }, await shareKey(rec.h, share, "decrypt"), Buffer.from(rec.ct, "base64")));
    let n = a.length; while (n > 0 && a[n - 1] === 0) n--;
    return new TextDecoder().decode(a.subarray(0, n));
  } catch (error) { return null; }
}
async function sealShared(text, rec, share) {
  const iv = webcrypto.getRandomValues(new Uint8Array(12)), padded = new Uint8Array(64); padded.set(new TextEncoder().encode(text));
  return { iv: Buffer.from(iv).toString("base64"), ct: Buffer.from(await webcrypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: aad(rec.c) }, await shareKey(rec.h, share, "encrypt"), padded)).toString("base64") };
}

export async function run({ ok, pageWork }) {
  const fix = await slipFixture(), PASS = fix.pass;
  const open = async (o = {}) => {
    let st = null;
    const W = o.world || (() => { const x = world(); x.add(OWNER); return x; })();
    /* the Worker's roads answered by stmt/adminbio.js itself over the world's store: bio.posts every request to them, bio.refuseChallenge a challenge refused,
       bio.refuseLink a link refused with that status, bio.noShare and bio.noPhone a link answered without them, bio.hold a road's answer held until released */
    const bio = { posts: [], refuseChallenge: false, refuseLink: 0, noShare: false, noPhone: false, hold: null };
    const extra = (route, body) => {
      if (!route.startsWith("/all/bio/")) return undefined;
      bio.posts.push({ route, body });
      if (bio.refuseChallenge && route === "/all/bio/challenge") return { refuse: "fixture: no challenge now", status: 503 };
      if (bio.refuseLink && route === "/all/bio/link") return { refuse: "fixture: the Worker refused this link", status: bio.refuseLink };
      if (bio.noShare && route === "/all/bio/link") return { ok: true, phone: b64url(webcrypto.getRandomValues(new Uint8Array(32))) };
      return (async () => {
        if (bio.hold && bio.hold.route === route) await bio.hold.p;
        const r = await handleAdminBio({ STMT: W.STMT, SIGNINS: signIns(W.STMT) }, route.slice("/all/bio/".length), body, new URL("https://" + HOST + route), W.own);
        if (r.status === 200 && bio.noPhone && route === "/all/bio/link") return { ok: true, share: r.body.share };
        return r.status === 200 ? r.body : { refuse: r.body.error, status: r.status, detail: r.body };
      })();
    };
    const p = await richOwnerPage({ pageWork, slip: true, extra, before: o.bare ? null : (w) => { st = passkeys(w, W); if (o.seed) w.localStorage.setItem(KEY, JSON.stringify(o.seed)); } });
    await p.work.quiet();
    const d = p.d;
    p.st = st; p.W = W; p.kv = W.kv; p.ttl = W.ttl; p.bio = bio;
    p.sheet = d.getElementById("vaultSheet");
    p.say = () => d.getElementById("vaultSay").textContent;
    p.msg = () => d.getElementById("rmsg").textContent;
    p.pill = () => d.getElementById("vaultBio");
    p.go = () => byAct(d, "vault.open");
    p.field = () => byAct(d, "vault.passphrase");
    p.row = () => d.getElementById("bioRow");
    p.sw = () => d.getElementById("bioSwitch");
    p.rec = () => { const s = p.w.localStorage.getItem(KEY); return s ? JSON.parse(s) : null; };
    p.filed = () => { const r = p.rec(); return r && p.kv.has(phoneKey(r.p)) ? JSON.parse(p.kv.get(phoneKey(r.p))) : null; };
    p.open = () => !!d.querySelector(".maker-name");
    p.routes = (from = 0) => p.bio.posts.slice(from).map((x) => x.route);
    p.removed = (body) => p.bio.posts.some((x) => x.route === "/all/bio/remove" && same(x.body, body));
    /* a tap, with the passkey store told it is inside one for as long as the click runs: what the page asks before its first await is asked inside the tap */
    p.tap = async (control) => { if (st) st.inTap = true; try { control.click(); } finally { if (st) st.inTap = false; } await p.work.quiet(); };
    p.typeIn = async (pass) => { p.field().value = pass; await p.tap(p.go()); };
    p.hide = async () => { Object.defineProperty(d, "hidden", { configurable: true, get: () => true }); d.dispatchEvent(new p.w.Event("visibilitychange")); await p.work.quiet();
      Object.defineProperty(d, "hidden", { configurable: true, get: () => false }); };
    /* hidden thirty minutes after the unlock, by the page's own clock */
    p.hideLong = async () => { const now = p.w.Date.now; p.w.Date.now = () => now.call(p.w.Date) + 1800000; await p.hide(); p.w.Date.now = now; };
    p.lock = async () => { if (p.open()) await p.tap(d.getElementById("vaultSwitch")); };
    p.names = () => d.getElementById("vaultSwitch");
    p.setUp = async () => { await p.tap(p.sw()); await p.typeIn(PASS); await p.tap(p.pill()); };
    p.carries = (text) => p.wire.some((x) => x.includes(text));
    return p;
  };
  const shown = (n) => !!n && !n.hidden && !n.closest("[hidden]:not(dialog)");
  const ids = (o) => (o.publicKey.allowCredentials || []).map((c) => b64url(new Uint8Array(c.id)));

  /* A. no passkeys in this browser: no row, no pill, and Show names asks for the password as ever */
  const bare = await open({ bare: true });
  await bare.tap(bare.names());
  ok(bare.row() && bare.row().hidden && !bare.sheet.hidden && !shown(bare.pill()) && shown(bare.field()) && bare.d.getElementById("vaultT").textContent === "Unlock names and places",
    "a browser with no passkeys shows no Face or fingerprint row and no pill, and Show names asks for the password: " + bare.d.getElementById("vaultT").textContent);
  await bare.typeIn(PASS);
  ok(bare.open() && bare.sheet.hidden && bare.w.localStorage.getItem(KEY) === null, "and the password opens names there, keeping nothing for a face");

  /* B. turning it on */
  const p = await open(), d = p.d, A = p.W.ids[0];
  const B2 = p.W.add(OWNER);   /* the owner's second Counter passkey: both are offered at the save */
  ok(!p.row().hidden && !p.sw().checked && d.getElementById("bioState").textContent === "Off" && p.sw().getAttribute("data-act") === "vault.bio-switch",
    "a phone with a built-in authenticator shows Face or fingerprint in This device, Off");
  await p.tap(p.sw());
  const fetchedAhead = p.bio.posts.find((x) => x.route === "/all/bio/challenge" && x.body && x.body.counter === true);
  ok(!p.sheet.hidden && d.getElementById("vaultT").textContent === "Face or fingerprint" && p.go().textContent === "Next" && shown(p.field()) && !shown(p.pill())
    && /Enter the vault password once.*passkey your admin account signs in to the Counter with.*passcode of this phone/.test(d.getElementById("vaultBasis").textContent)
    && p.st.gets.length === 0 && !!fetchedAhead && same(Object.keys(fetchedAhead.body), ["counter"]),
    "turned on, the one Sheet asks for the vault password once, with Next, names the admin account's Counter passkey, asks no passkey yet, and fetches the account's passkeys and a challenge: "
    + d.getElementById("vaultBasis").textContent);
  await p.typeIn(WRONG);
  ok(!p.sheet.hidden && !p.open() && p.field().value === "" && p.st.gets.length === 0 && p.rec() === null && d.getElementById("vaultT").textContent === "Face or fingerprint" && /did not open/.test(p.say()),
    "a wrong password opens nothing, asks no passkey, stores nothing and keeps the Sheet asking: " + p.say());
  await p.typeIn(PASS);
  ok(p.open() && !p.sheet.hidden && !shown(p.field()) && !shown(p.go()) && shown(p.pill()) && p.pill().textContent === "Save face or fingerprint" && !p.pill().classList.contains("amb-pill--quiet")
    && p.st.gets.length === 0 && p.rec() === null && p.field().value === "" && p.W.phones().length === 0,
    "the right password opens names and leaves the Sheet up with Save face or fingerprint, its field emptied, with nothing saved, no passkey asked and nothing filed: " + p.say());
  const wireBefore = p.wire.length, postsBefore = p.bio.posts.length;
  await p.tap(p.pill());
  const asked = p.st.gets[0], pk = asked && asked.o.publicKey, rec = p.rec(), linked = p.bio.posts.slice(postsBefore).find((x) => x.route === "/all/bio/link");
  ok(p.st.gets.length === 1 && asked.tap && same(ids(asked.o), [A, B2]) && pk.userVerification === "required" && !pk.extensions && p.st.creates === 0
    && b64url(new Uint8Array(pk.challenge)) === (linked && linked.body.challenge) && !p.routes(postsBefore).slice(0, p.routes(postsBefore).indexOf("/all/bio/link")).includes("/all/bio/challenge")
    && same(await p.W.own.ids(OWNER), [A, B2]),
    "Save asks the admin account's Counter passkeys from inside the tap, by their ids, with the face or the finger required, over the challenge fetched ahead, and makes no passkey: "
    + JSON.stringify(pk && { uv: pk.userVerification, n: ids(asked.o).length, ext: pk.extensions, creates: p.st.creates }));
  const filed = p.filed();
  ok(!!linked && same(Object.keys(linked.body).sort(), ["authData", "challenge", "clientData", "id", "sig"]) && linked.body.id === A
    && !!rec && same(Object.keys(rec).sort(), ["at", "c", "ct", "h", "iv", "p", "v"]) && rec.v === 3 && rec.c === A && Buffer.from(rec.h, "base64").length === 32
    && !!filed && filed.c === hex(A) && same(Object.keys(filed).sort(), ["at", "c", "k", "share", "used"]) && filed.k === hex("-7:" + JSON.parse(p.kv.get(pkKey(A))).spki)
    && p.ttl.get(phoneKey(rec.p)) === 365 * 86400 && p.W.phones().length === 1
    && (await unsealShared(rec, filed.share)) === PASS && (await unsealShared(rec, b64url(new Uint8Array(32)))) === null && Buffer.from(rec.ct, "base64").length === 64 + 16,
    "the passkey's signature links this phone: the Worker files a share for this phone's token, pinned to the passkey's key, and the phone keeps the passkey's id, the token, its own half and the sealed password (v 3), which opens under the two halves and not without the share: "
    + (rec && Object.keys(rec).join()));
  const kept = rec && rec.h && rec.ct ? [rec.h, b64url(Buffer.from(rec.h, "base64")), rec.ct, b64url(Buffer.from(rec.ct, "base64"))] : null;
  ok(!!kept && !!filed && ![PASS, ...kept, filed.share].some((t) => p.carries(t)) && ![...p.kv.values()].some((v) => [PASS, ...kept].some((t) => v.includes(t)))
    && p.wire.slice(wireBefore).every((x) => x.startsWith("/all/bio/")),
    "no request carries the password, this phone's half, what is sealed or the share, the Worker keeps none of the first three, and only the Worker's own roads are asked: "
    + p.wire.slice(wireBefore).map((x) => x.split(" ")[0]).join(" | "));
  ok(p.sheet.hidden && p.sw().checked && d.getElementById("bioState").textContent === "On" && p.msg() === "Face or fingerprint now opens names on this phone." && p.open(),
    "the Sheet closes, the Switch reads On, the page says face or fingerprint now opens names, and names stay open: " + p.msg());

  /* C. opening */
  const pkcs = () => [...p.kv.keys()].filter((k) => k.startsWith("pkc:"));
  const whileOpen = pkcs().length;
  await p.lock();
  ok(whileOpen === 0 && pkcs().length === 1, "no challenge is fetched while names are open, and Lock fetches one ahead for the next open: " + JSON.stringify([whileOpen, pkcs().length]));
  const g0 = p.st.gets.length, s0 = p.bio.posts.length, reads = p.wire.length;
  await p.tap(p.names());
  const ask = p.st.gets[g0], opened = p.bio.posts.slice(s0).find((x) => x.route === "/all/bio/open");
  ok(!!ask && ask.tap && same(ids(ask.o), [A]) && ask.o.publicKey.userVerification === "required" && !ask.o.publicKey.extensions
    && !!opened && p.routes(s0)[0] === "/all/bio/open" && opened.body.phone === rec.p && opened.body.id === A && opened.body.challenge === b64url(new Uint8Array(ask.o.publicKey.challenge))
    && same(Object.keys(opened.body).sort(), ["authData", "challenge", "clientData", "id", "phone", "sig"]) && !p.kv.has(pkcKey(opened.body.challenge)),
    "locked, Show names asks that passkey alone from inside the tap, the face or the finger required, to sign the challenge minted ahead, and sends its signature with this phone's token: "
    + p.routes(s0).join(" | "));
  ok(p.open() && p.sheet.hidden && p.wire.slice(reads).some((x) => x.startsWith("/all/maker/vault GET")) && !p.carries(PASS),
    "the face opens names with no Sheet and no password typed, the vault read as a typed password reads it: " + p.wire.slice(reads).map((x) => x.split(" ")[0]).join(" | "));
  await p.hide(); const heldOpen = p.open();
  await p.hideLong();
  ok(heldOpen && !p.open() && !!p.rec(), "the page hidden keeps names open for thirty minutes, then locks them, and keeps the sealed password for the next face");
  /* none ready: the one a lock would fetch refused, so the next tap fetches one first and asks the passkey once it comes */
  await p.tap(p.names());
  p.bio.refuseChallenge = true; await p.lock(); p.bio.refuseChallenge = false;
  const g1 = p.st.gets.length;
  await p.tap(p.names());
  ok(p.open() && p.st.gets.length === g1 + 1 && !p.st.gets[g1].tap, "with no challenge ready, Show names fetches one first and asks the passkey once it comes, and names open");
  /* one fetched ahead too long ago is not used */
  await p.lock();
  const realNow = p.w.Date.now, g2 = p.st.gets.length;
  p.w.Date.now = () => realNow.call(p.w.Date) + 200000;
  await p.tap(p.names());
  p.w.Date.now = realNow;
  ok(p.open() && p.st.gets.length === g2 + 1 && !p.st.gets[g2].tap, "a challenge fetched ahead more than three minutes ago is not used: Show names fetches a fresh one first");
  /* coming back to the page fetches one ahead again */
  p.bio.refuseChallenge = true; await p.lock(); p.bio.refuseChallenge = false;
  await p.hide();
  d.dispatchEvent(new p.w.Event("visibilitychange")); await p.work.quiet();
  const g3 = p.st.gets.length;
  await p.tap(p.names());
  ok(p.open() && p.st.gets.length === g3 + 1 && p.st.gets[g3].tap, "coming back to the page fetches a challenge ahead, so the next Show names asks the passkey inside its tap");
  /* a face that answers as the page hides opens nothing behind it */
  await p.lock();
  p.st.held = true;
  await p.tap(p.names());
  Object.defineProperty(d, "hidden", { configurable: true, get: () => true }); d.dispatchEvent(new p.w.Event("visibilitychange")); await p.work.quiet();
  p.st.release(); await p.work.quiet();
  const behind = p.open();
  Object.defineProperty(d, "hidden", { configurable: true, get: () => false });
  d.dispatchEvent(new p.w.Event("visibilitychange")); await p.work.quiet();
  ok(!behind && p.sheet.hidden && !!p.rec(), "a face that answers while the page is hidden opens nothing behind it, and keeps what is saved");
  /* turned down */
  p.st.getMode = "deny";
  await p.tap(p.names());
  ok(!p.sheet.hidden && !p.open() && shown(p.field()) && shown(p.pill()) && p.pill().textContent === "Use face or fingerprint" && p.pill().classList.contains("amb-pill--quiet")
    && d.getElementById("vaultT").textContent === "Unlock names and places" && !!p.rec(),
    "the face turned down brings the password's Sheet, with Use face or fingerprint beside it, and keeps what is saved: " + (p.pill() && p.pill().textContent));
  p.st.getMode = "ok";
  const g4 = p.st.gets.length;
  await p.tap(p.pill());
  ok(p.st.gets.length === g4 + 1 && p.st.gets[g4].tap && p.open() && p.sheet.hidden, "Use face or fingerprint asks the passkey again from inside its tap and opens names");
  await p.lock();
  p.st.getMode = "deny"; await p.tap(p.names()); p.st.getMode = "ok";
  await p.typeIn(PASS);
  ok(p.open() && p.sheet.hidden && !!p.rec(), "the password still opens names from that Sheet, and leaves face or fingerprint on");
  /* a signature the Worker refuses */
  await p.lock(); p.st.badSig = true;
  await p.tap(p.names()); p.st.badSig = false;
  ok(!p.open() && !p.sheet.hidden && shown(p.field()) && shown(p.pill()) && !!p.rec() && !!p.filed(),
    "a signature the Worker does not accept opens nothing: the password's Sheet comes with Use face or fingerprint, and nothing is forgotten: " + p.say());
  const sigOpen = p.routes().lastIndexOf("/all/bio/open"), aheadAfter = p.routes(sigOpen + 1).includes("/all/bio/challenge"), sp = p.bio.posts.length;
  await p.tap(p.pill());
  ok(aheadAfter && p.open() && p.sheet.hidden && p.routes(sp)[0] === "/all/bio/open",
    "an open the Worker refused fetches the next challenge ahead, and Use face or fingerprint then opens names with no request before the passkey: " + p.routes(sigOpen).join(" | "));
  /* a seal made more than two minutes ago, so a phone the Worker does not know is read as gone and not as not yet seen */
  const old = () => p.w.localStorage.setItem(KEY, JSON.stringify({ ...p.rec(), at: new Date(Date.now() - 600000).toISOString() }));
  /* a phone the Worker does not see moments after it was linked (its store reaches every place within a minute): kept, and the password asked this once */
  await p.lock(); const k1 = phoneKey(p.rec().p), keptRec = p.kv.get(k1); p.kv.delete(k1);
  await p.tap(p.names());
  ok(!!p.rec() && !p.open() && !p.sheet.hidden && /Not ready yet/.test(p.say()) && !p.bio.posts.some((x) => x.route === "/all/bio/remove") && p.st.dropped.length === 0,
    "a phone the Worker does not see moments after it was linked is kept, nothing is dropped, and the Sheet asks for the password this once: " + p.say());
  p.kv.set(k1, keptRec);
  await p.tap(p.pill());
  ok(p.open() && p.sheet.hidden, "and once the Worker sees it, Use face or fingerprint opens names");
  /* the Worker unable to read the owner, or his passkeys, answers try again; the seal and this phone's share are kept */
  const unread = [];
  for (const flag of ["fail", "idsFail"]) {
    await p.lock(); old(); const r = p.rec();
    p.W[flag] = true;
    await p.tap(p.names());
    const held = !p.open() && !p.sheet.hidden && shown(p.field()) && shown(p.pill()) && !!p.rec() && p.rec().p === r.p && !!p.filed() && p.st.dropped.length === 0
      && !p.removed({ phone: r.p });
    p.W[flag] = false;
    await p.tap(p.pill());
    if (!held || !p.open() || !p.sheet.hidden) unread.push(flag + ": " + JSON.stringify([held, p.open(), p.say()]));
  }
  ok(unread.length === 0, "the Worker unable to read the owner or his passkeys opens nothing and forgets nothing: the password's Sheet comes with Use face or fingerprint, which opens names once the reads come back: " + unread.join(" | "));
  /* each way the phone's seal ends: the phone no longer known to the Worker, the passkey no longer kept by the Counter, no longer listed for the account, no longer the
     owner's account's, a key under it no longer the one this phone was linked with, a password the vault refuses, a seal that does not
     open. Each forgets the seal and this phone's share, and none drops the passkey: it is the Counter's */
  const ends = [
    ["a phone the Worker no longer knows", async (r) => { p.kv.delete(phoneKey(r.p)); }, () => {}],
    ["a passkey the Counter no longer keeps", async () => { const v = p.kv.get(pkKey(A)); p.kv.delete(pkKey(A)); return v; }, (v) => p.kv.set(pkKey(A), v)],
    ["a passkey the account no longer lists", async () => { const i = p.W.ids.indexOf(A); p.W.ids.splice(i, 1); return i; }, (i) => { p.W.ids.splice(i, 0, A); }],
    ["a passkey no longer the owner's account's", async () => { p.W.owner = { u: "fixture-other", code: "AYY8-TST" }; }, () => { p.W.owner = { u: OWNER, code: CODE }; }],
    ["a key under the passkey not the one this phone was linked with", async () => {
      const was = { rec: p.kv.get(pkKey(A)), pair: p.W.keys.get(A) }, pair = generateKeyPairSync("ec", { namedCurve: "P-256" });
      p.kv.set(pkKey(A), JSON.stringify({ ...JSON.parse(was.rec), spki: b64url(pair.publicKey.export({ type: "spki", format: "der" })) })); p.W.keys.set(A, pair);
      return was; }, (was) => { p.kv.set(pkKey(A), was.rec); p.W.keys.set(A, was.pair); }],
    ["a sealed password the vault refuses", async (r) => { p.w.localStorage.setItem(KEY, JSON.stringify({ ...r, ...(await sealShared(WRONG, r, p.filed().share)) })); }, () => {}],
    ["a seal that does not open", async (r) => { const bent = Buffer.from(r.ct, "base64"); bent[0] ^= 1; p.w.localStorage.setItem(KEY, JSON.stringify({ ...r, ct: bent.toString("base64") })); }, () => {}]];
  const missed = [];
  for (const [what, bend, mend] of ends) {
    /* each case starts from a seal this phone keeps and the Worker files, whatever the case before it left */
    await p.lock();
    if (!p.rec() || !p.filed()) { p.w.localStorage.removeItem(KEY); await p.setUp(); await p.lock(); }
    old(); const r = p.rec(), was = await bend(r);
    await p.tap(p.names());
    const good = p.rec() === null && p.removed({ phone: r.p }) && !p.kv.has(phoneKey(r.p)) && p.st.dropped.length === 0 && !p.open() && !p.sheet.hidden
      && /no longer opens names/.test(p.say()) && !p.sw().checked && !shown(p.pill());
    if (!good) missed.push(what + ": " + JSON.stringify([!!p.rec(), p.removed({ phone: r.p }), p.st.dropped.length, p.say()]));
    mend(was);
    await p.typeIn(PASS);
  }
  ok(missed.length === 0 && p.st.creates === 0,
    "each of " + ends.map((e) => e[0]).join(", ") + " forgets the seal on this phone, has the Worker drop this phone's share, and says to enter the password and turn it on again, and none drops the passkey from the passkey store: "
    + missed.join(" | "));

  /* D. the roads that end early */
  const nw = world(), np = await open({ world: nw });
  await np.tap(np.sw()); await np.typeIn(PASS);
  const npPosts = np.bio.posts.length;
  await np.tap(np.pill());
  ok(np.st.gets.length === 0 && np.rec() === null && !np.sheet.hidden && shown(np.pill())
    && np.say() === CODE + " has no passkey on the Counter yet. Sign in to the Counter as " + CODE + " on this phone and save a passkey in its This device, then turn Face or fingerprint on again here."
    && !np.routes(npPosts).includes("/all/bio/link") && np.W.phones().length === 0,
    "an admin account with no passkey on the Counter yet asks no passkey, keeps and files nothing, and says, by its code, to save one on the Counter first and turn it on again: " + np.say());
  /* going to the Counter hides this page, which lets the password go; turned on again, it saves with the passkey saved there */
  const npId = nw.add(OWNER);
  await np.hide();
  ok(np.sheet.hidden && np.open() && !np.sw().checked, "going to the Counter hides this page: names stay open, the Sheet comes down, and Face or fingerprint stays Off");
  await np.setUp();
  ok(!!np.rec() && np.rec().c === npId && np.sheet.hidden && np.sw().checked, "turned on again once a passkey is saved on the Counter, Save saves with it");

  const dn = await open();
  await dn.tap(dn.sw()); await dn.typeIn(PASS);
  dn.st.getMode = "deny"; const dnPosts = dn.bio.posts.length;
  await dn.tap(dn.pill());
  ok(dn.rec() === null && !dn.sheet.hidden && shown(dn.pill()) && dn.say() === "Not saved. Tap Save face or fingerprint to try again." && !dn.routes(dnPosts).includes("/all/bio/link"),
    "Save turned down keeps and files nothing and leaves Save to try again: " + dn.say());
  dn.st.getMode = "ok"; const dnG = dn.st.gets.length, dnP = dn.bio.posts.length;
  await dn.tap(dn.pill());
  ok(dn.st.gets[dnG] && dn.st.gets[dnG].tap && dn.routes(dnP)[0] === "/all/bio/link" && !!dn.rec() && dn.sheet.hidden,
    "and Save again asks the passkey inside its own tap over the challenge not yet spent, and saves");

  const c = await open();
  await c.tap(c.sw()); await c.typeIn(PASS);
  c.st.held = true;
  await c.tap(c.pill());
  await c.tap(c.d.getElementById("vaultKeep"));
  c.st.release(); await c.work.quiet();
  ok(c.rec() === null && !c.routes().includes("/all/bio/link") && c.W.phones().length === 0 && c.sheet.hidden && /Sheet was closed/.test(c.msg()) && c.st.dropped.length === 0,
    "closing the Sheet while the passkey is asked keeps and files nothing, drops nothing, and says so: " + c.msg());

  const h = await open();
  await h.tap(h.sw()); await h.typeIn(PASS);
  h.st.held = true;
  await h.tap(h.pill());
  await h.hide();
  const shutMid = h.open() && h.sheet.hidden;
  h.st.release(); await h.work.quiet();
  ok(shutMid && !!h.rec() && (await unsealShared(h.rec(), h.filed().share)) === PASS && h.open() && h.msg() === "Face or fingerprint now opens names on this phone.",
    "the page hidden while the passkey is asked (a phone's passkey sheet can hide it) brings the Sheet down with names left open, and the save the face then answers is kept: " + h.msg());
  /* a save the page hid during that then fails lets the password go, and says so; the next Sheet asks for the password plainly */
  const hf = await open();
  await hf.tap(hf.sw()); await hf.typeIn(PASS);
  hf.bio.refuseLink = 400; hf.st.held = true;
  await hf.tap(hf.pill());
  await hf.hide();
  hf.st.release(); await hf.work.quiet();
  hf.bio.refuseLink = 0;
  const hfSaid = hf.msg();
  await hf.lock(); await hf.tap(hf.names());
  ok(hf.rec() === null && hf.W.phones().length === 0 && hfSaid === "Not saved: the page was hidden. Turn Face or fingerprint on again." && hf.st.gets.length === 1
    && hf.d.getElementById("vaultT").textContent === "Unlock names and places" && shown(hf.field()) && !shown(hf.pill()) && hf.go().textContent === "Unlock",
    "a save the page hid during that the Worker then refuses lets the password go and says so, and the next Sheet asks for the password plainly, with no Save left: " + hfSaid);
  /* its re-check's Low 1: the same, with names asked again (the Sheet opened while the save still runs), whether the Worker refuses the link or the passkey is
     turned down: the password is let go, and no Save is left on that Sheet */
  const reopened = [];
  for (const way of ["the link refused", "the passkey turned down"]) {
    const ho = await open();
    await ho.tap(ho.sw()); await ho.typeIn(PASS);
    if (way === "the link refused") ho.bio.refuseLink = 400;
    ho.st.held = true;
    await ho.tap(ho.pill());
    await ho.hide();
    await ho.lock(); await ho.tap(ho.names());
    const hoUp = !ho.sheet.hidden;
    ho.st.release(way === "the link refused" ? undefined : "NotAllowedError"); await ho.work.quiet();
    ho.bio.refuseLink = 0;
    if (!(hoUp && ho.rec() === null && ho.W.phones().length === 0 && ho.msg() === "Not saved: the page was hidden. Turn Face or fingerprint on again."
      && ho.d.getElementById("vaultT").textContent === "Unlock names and places" && shown(ho.field()) && !shown(ho.pill()) && ho.go().textContent === "Unlock"))
      reopened.push(way + ": " + JSON.stringify([hoUp, !!ho.rec(), ho.msg(), ho.d.getElementById("vaultT").textContent, shown(ho.pill())]));
  }
  ok(reopened.length === 0,
    "a save the page hid during that then fails after names were asked again (the link refused, or the passkey turned down) lets the password go, says so, and leaves that Sheet asking for the password plainly: "
    + reopened.join(" | "));
  const g = await open();
  await g.tap(g.sw()); await g.typeIn(PASS);
  await g.hide();
  await g.lock(); await g.tap(g.names());
  ok(g.st.gets.length === 0 && g.d.getElementById("vaultT").textContent === "Unlock names and places" && shown(g.field()) && !shown(g.pill()) && g.rec() === null,
    "the page hidden before Save lets the password go: the next Sheet asks for it plainly, with no Save left to tap");

  /* the Worker refuses the link: nothing is kept, its words are shown, and Save again saves */
  const v = await open();
  await v.tap(v.sw()); await v.typeIn(PASS);
  v.bio.refuseLink = 400;
  await v.tap(v.pill());
  ok(v.rec() === null && v.W.phones().length === 0 && !v.sheet.hidden && shown(v.pill()) && v.pill().textContent === "Save face or fingerprint"
    && /^Not saved\. /.test(v.say()) && /the Worker refused this link/.test(v.d.getElementById("vaultSay").textContent + (v.d.querySelector("#vaultSay .rraw") || {}).textContent),
    "a link the Worker refuses keeps nothing, says Not saved with the Worker's own words under Details, and leaves Save to try again: " + v.say());
  v.bio.refuseLink = 0;
  await v.tap(v.pill());
  ok(!!v.rec() && v.rec().v === 3 && v.sheet.hidden && v.open() && v.st.creates === 0, "and Save again fetches a fresh challenge, asks the passkey and saves");

  /* answers that carry no share, or no phone, are read as refused */
  const y = await open();
  await y.tap(y.sw()); await y.typeIn(PASS);
  y.bio.noShare = true; await y.tap(y.pill()); y.bio.noShare = false;
  const ySaid = y.say(), yKept = y.rec();
  y.bio.noPhone = true; await y.tap(y.pill()); y.bio.noPhone = false;
  ok(yKept === null && /^Not saved\. /.test(ySaid) && y.rec() === null && !y.sheet.hidden && /^Not saved\. /.test(y.say()),
    "an answer to the link that carries no share, or a share and no phone, keeps nothing and says Not saved: " + ySaid + " / " + y.say());

  /* a seal that cannot be kept on this phone: the share just filed is dropped */
  const x = await open();
  await x.tap(x.sw()); await x.typeIn(PASS);
  const realSet = x.w.Storage.prototype.setItem;
  x.w.Storage.prototype.setItem = function (k2, v2) { if (k2 === KEY) throw new Error("fixture: storage full"); return realSet.call(this, k2, v2); };
  await x.tap(x.pill());
  x.w.Storage.prototype.setItem = realSet;
  const xLink = x.bio.posts.findIndex((r2) => r2.route === "/all/bio/link"), xRm = x.bio.posts.slice(xLink).find((r2) => r2.route === "/all/bio/remove");
  ok(x.rec() === null && x.W.phones().length === 0 && !!xRm && same(Object.keys(xRm.body), ["phone"]) && /could not save/.test(x.say()),
    "a seal this phone cannot keep has the Worker drop the share it just filed for this phone, and says it could not save: " + x.say());

  /* the Worker's answer to the link not waited for past 15 seconds, so the password is not held behind it */
  const t = await open();
  await t.tap(t.sw()); await t.typeIn(PASS);
  let late = null;
  t.bio.hold = { route: "/all/bio/link", p: new Promise((r2) => { late = r2; }) };
  t.st.inTap = true; t.pill().click(); t.st.inTap = false;
  for (let i = 0; i < 400 && !t.bio.posts.some((r2) => r2.route === "/all/bio/link"); i++) await new Promise((r2) => setTimeout(r2, 5));
  const bound = t.timers.find((x2) => x2.ms === 15000 && !x2.off);
  if (bound) bound.f();
  for (let i = 0; i < 60; i++) await new Promise((r2) => setImmediate(r2));
  const tSaid = t.say(), tKept = t.rec(), tRm = t.routes().includes("/all/bio/remove");
  late(); await t.work.quiet();
  ok(!!bound && tKept === null && /^Not saved\. Not sent/.test(tSaid) && t.rec() === null && !t.sheet.hidden,
    "a link whose answer does not come within 15 seconds ends there, keeping nothing and saying it was not sent: " + tSaid);
  ok(!tRm && t.routes().includes("/all/bio/remove") && t.W.phones().length === 0,
    "and the share the Worker files once that late answer comes is dropped there (the review of 21 Dec 2026, L3): " + JSON.stringify([tRm, t.W.phones().length]));

  /* the Sheet closed while the Worker links the phone: the share it then hands back is dropped and nothing is kept */
  const k = await open();
  await k.tap(k.sw()); await k.typeIn(PASS);
  let release = null;
  k.bio.hold = { route: "/all/bio/link", p: new Promise((r) => { release = r; }) };
  k.st.inTap = true; k.pill().click(); k.st.inTap = false;
  for (let i = 0; i < 400 && !k.bio.posts.some((x2) => x2.route === "/all/bio/link"); i++) await new Promise((r) => setTimeout(r, 5));
  k.d.getElementById("vaultKeep").click();
  release(); await k.work.quiet();
  ok(k.routes().includes("/all/bio/link") && k.rec() === null && k.W.phones().length === 0 && k.routes().includes("/all/bio/remove") && /Sheet was closed/.test(k.msg()),
    "the Sheet closed while the Worker links the phone keeps nothing, and the share the Worker then hands back is dropped there too: " + k.msg());

  /* no challenge could be fetched as the Switch was turned on: Save fetches the passkeys and a challenge first, then asks */
  const f = await open();
  f.bio.refuseChallenge = true; await f.tap(f.sw()); f.bio.refuseChallenge = false;
  await f.typeIn(PASS);
  const fP = f.bio.posts.length;
  await f.tap(f.pill());
  ok(f.routes(fP)[0] === "/all/bio/challenge" && f.st.gets.length === 1 && !f.st.gets[0].tap && !!f.rec() && f.sheet.hidden,
    "with none fetched as the Switch was turned on, Save fetches the account's passkeys and a challenge first, asks the passkey once they come, and saves: " + f.routes(fP).join(" | "));

  /* Off */
  const of = await open();
  await of.setUp();
  const ofRec = of.rec(), ofFiled = !!of.filed();
  await of.tap(of.sw());
  ok(ofFiled && of.rec() === null && !of.kv.has(phoneKey(ofRec.p)) && of.removed({ phone: ofRec.p }) && of.st.dropped.length === 0 && !of.sw().checked
    && of.d.getElementById("bioState").textContent === "Off" && /off on this phone/.test(of.msg()) && of.kv.has(pkKey(ofRec.c)),
    "Off forgets the seal on this phone and has the Worker drop this phone's share, and never asks the passkey store to drop the passkey, which the Counter keeps: " + of.msg());

  /* E. a second phone with the same passkey */
  const sw2 = world(); sw2.add(OWNER);
  const one = await open({ world: sw2 }), two = await open({ world: sw2 });
  await one.setUp(); await two.setUp();
  const r1 = one.rec(), r2 = two.rec();
  await one.lock();
  await one.tap(one.names());
  ok(!!r1 && !!r2 && r1.c === r2.c && r1.p !== r2.p && r1.h !== r2.h && sw2.phones().length === 2 && JSON.parse(sw2.kv.get(phoneKey(r1.p))).share !== JSON.parse(sw2.kv.get(phoneKey(r2.p))).share
    && one.open() && one.sheet.hidden,
    "a second phone set up with the same Counter passkey is given a token and a share of its own, and the first still opens names with its face: " + JSON.stringify([sw2.phones().length, one.open()]));
  await two.tap(two.sw());
  await one.lock(); await one.tap(one.names());
  ok(two.rec() === null && !sw2.kv.has(phoneKey(r2.p)) && sw2.kv.has(phoneKey(r1.p)) && one.open() && two.st.dropped.length === 0,
    "Off on the second phone drops its own share alone, and the first phone still opens names");

  /* F. a passkey this phone made for names before: forgotten as the page opens */
  const v1Id = b64url(webcrypto.getRandomValues(new Uint8Array(16)));
  const l1 = await open({ seed: { v: 1, c: v1Id, iv: "AAAA", ct: "AAAA", at: new Date().toISOString() } });
  ok(l1.rec() === null && same(l1.st.dropped, [v1Id]) && !l1.routes().includes("/all/bio/remove") && !l1.sw().checked,
    "a seal of v 1 is forgotten as the page opens and its passkey dropped from the passkey store, with nothing to drop on the Worker: " + JSON.stringify(l1.st.dropped));
  await l1.tap(l1.names());
  const l1Said = l1.say();
  await l1.typeIn(PASS); await l1.lock(); await l1.tap(l1.names());
  ok(/now opens names with the passkey your admin account signs in to the Counter with/.test(l1Said) && l1.st.gets.length === 0 && l1.say() === "",
    "and the next Sheet says face or fingerprint now opens with the admin account's Counter passkey, to turn it on again, once: " + l1Said);
  const lw = world(); lw.add(OWNER);
  const v2Id = b64url(webcrypto.getRandomValues(new Uint8Array(16)));
  lw.kv.set(oldKey(v2Id), JSON.stringify({ spki: "x", alg: -7, share: "x", at: "", used: "" }));
  const l2 = await open({ world: lw, seed: { v: 2, c: v2Id, h: "AAAA", iv: "AAAA", ct: "AAAA", at: new Date().toISOString() } });
  ok(l2.rec() === null && same(l2.st.dropped, [v2Id]) && l2.removed({ id: v2Id }) && !lw.kv.has(oldKey(v2Id)),
    "a seal of v 2 is forgotten the same way, and the Worker drops that passkey's share: " + JSON.stringify([l2.st.dropped, l2.routes()]));
}
