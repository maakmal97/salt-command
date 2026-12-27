/* test/admin-bio-share.mjs: THE WORKER'S HALF OF FACE OR FINGERPRINT, WITH THE OWNER'S OWN COUNTER PASSKEY (then "I use Nordpass, but yes one passkey is better"; stmt/adminbio.js).
 *
 * Salt Admin seals the vault password on the phone under its own half and a share this Worker files on a record of that phone's own, handed back only after the
 * owner's Counter passkey signs a challenge minted here, checked with the public key the Counter filed for it (`pk:`), the user verified. Each check drives
 * stmt/adminbio.js in node with real P-256 passkeys and a KV of its own, and is red under its own mutation (test/admin-bio-share.mutations.json). What is proved here:
 *   1  a challenge is minted for this alone, for five minutes; asked with {counter: true} it names the owner's passkeys and code, mints none where the account has
 *      none, and refuses where no account is the owner's
 *   2  linking a phone files a token's hash, the passkey's id hash and a random share for a year, a record of its own for each phone (a second phone never
 *      overwrites the first); it refuses a challenge spent, unknown or a customer's, a passkey the Counter does not keep or that is not the owner's account's,
 *      client data of another kind, origin or challenge, another site, the user not present or verified, another key's signature and a body carrying anything else;
 *      a refused link files nothing
 *   3  opening hands back that phone's share for the same passkey's signature and spends the challenge, right or wrong; a phone it does not know, a passkey the
 *      Counter no longer keeps or the account no longer lists, and another key put in the Counter's record since (the review's M1), are told apart (404) so the
 *      page forgets them; a read that failed says to try again (503); another passkey, the account no longer the owner's and a bent answer open nothing;
 *      its record runs a year from its last use, renewed at most daily
 *   4  remove drops a phone's record, or an old passkey's record by its id; the old save road and any other road are refused
 *   5  the owner is the roster's one account under an admin code whose record is tier 1 (stmt/admins.js ownerOf)
 * Every key, id, token and share is made here; nothing names a person. */
import { createHash, generateKeyPairSync, sign, webcrypto } from "node:crypto";
import { handleAdminBio, ABIO_FOR } from "../stmt/adminbio.js";
import { mintChallenge } from "../stmt/passkey.js";
import { ownerOf } from "../stmt/admins.js";
import { signIns } from "./signins-harness.mjs";

const HOST = "counter.fixture.test", ORIGIN = "https://" + HOST;
const b64url = (b) => Buffer.from(b).toString("base64url");
const hex = (t) => createHash("sha256").update(String(t)).digest("hex");
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const phoneKey = (t) => "abiop:" + hex(t), oldKey = (id) => "abio:" + hex(id), pkcKey = (ch) => "pkc:" + hex(ch), pkKey = (id) => "pk:" + hex(id);
const OWNER = "fixture-owner", CODE = "AZZ9-TST";

function kvStore() {
  const kv = new Map(), ttl = new Map();
  const STMT = { async get(k, t) { const v = kv.has(k) ? kv.get(k) : null; return v === null || t !== "json" ? v : JSON.parse(v); },
    async put(k, v, opts) { kv.set(k, v); ttl.set(k, opts && opts.expirationTtl); }, async delete(k) { kv.delete(k); ttl.delete(k); } };
  return { env: { STMT, SIGNINS: signIns(STMT) }, kv, ttl };
}
function passkey(rsa) {
  const raw = webcrypto.getRandomValues(new Uint8Array(16)), pair = rsa ? generateKeyPairSync("rsa", { modulusLength: 2048 }) : generateKeyPairSync("ec", { namedCurve: "P-256" });
  return { raw, id: b64url(raw), pair, alg: rsa ? -257 : -7, spki: b64url(pair.publicKey.export({ type: "spki", format: "der" })) };
}
/* the Counter's own record of a passkey, as stmt/passkey.js files it at saving */
const counterRec = (pk, u) => JSON.stringify({ u, cid: pk.id, spki: pk.spki, alg: pk.alg, share: b64url(webcrypto.getRandomValues(new Uint8Array(32))), prfWrap: null, at: new Date().toISOString() });
const rpHash = (host) => createHash("sha256").update(host || HOST).digest();
const clientData = (type, ch, origin) => Buffer.from(JSON.stringify({ type, challenge: ch, origin: origin || ORIGIN, crossOrigin: false }));
/* the passkey's signature over its authenticator data and the client data's hash, as the page sends it; o bends one part */
function assertBody(pk, ch, o = {}) {
  const ad = Buffer.concat([rpHash(o.host), Buffer.from([o.flags === undefined ? 0x05 : o.flags, 0, 0, 0, 1])]);
  const cd = clientData(o.type || "webauthn.get", o.cdChallenge || ch, o.origin);
  const sig = sign("sha256", Buffer.concat([ad, createHash("sha256").update(cd).digest()]), o.key || pk.pair.privateKey);
  return { challenge: ch, id: o.id || pk.id, clientData: b64url(cd), authData: b64url(ad), sig: b64url(sig), ...(o.more || {}) };
}

export async function run({ ok }) {
  const { env, kv, ttl } = kvStore();
  /* the Worker's reading of the owner: the roster's tier 1 account and its passkeys' ids, as the statements Worker gives it */
  const state = { owner: { u: OWNER, code: CODE }, ids: [], throws: false, idsThrow: false };
  const own = { owner: async () => { if (state.throws) throw new Error("roster unread"); return state.owner; },
    ids: async (u) => { if (state.idsThrow) throw new Error("pointers unread"); return u === OWNER ? state.ids.slice() : []; } };
  const call = (op, b) => handleAdminBio(env, op, b, new URL(ORIGIN + "/all/bio/" + op), own);
  const fresh = async () => (await call("challenge", {})).body.challenge;
  const filed = () => [...kv.keys()].filter((k) => k.startsWith("abiop:")).length;
  const minted = () => [...kv.keys()].filter((k) => k.startsWith("pkc:")).length;

  const pk = passkey(), pkB = passkey(), rsaPk = passkey(true), stranger = passkey();
  kv.set(pkKey(pk.id), counterRec(pk, OWNER)); kv.set(pkKey(pkB.id), counterRec(pkB, OWNER)); kv.set(pkKey(rsaPk.id), counterRec(rsaPk, OWNER));
  kv.set(pkKey(stranger.id), counterRec(stranger, "fixture-customer"));

  /* ---- 1 ---- */
  const c1 = await call("challenge", {}), cRec = c1.body.challenge ? await env.STMT.get(pkcKey(c1.body.challenge), "json") : null;
  const cOdd = await call("challenge", { x: 1 }), cFalse = await call("challenge", { counter: false });
  ok(c1.status === 200 && /^[A-Za-z0-9_-]{43}$/.test(c1.body.challenge) && !!cRec && cRec.for === ABIO_FOR && ttl.get(pkcKey(c1.body.challenge)) === 300
    && cOdd.status === 400 && cFalse.status === 400 && !("ids" in c1.body),
    "a challenge is minted for face or fingerprint alone, for five minutes, and one asked with anything but counter: true is refused: " + JSON.stringify([c1.status, cRec, cOdd.status, cFalse.status]));
  state.ids = [pk.id, pkB.id, "short", 7];
  const cc = await call("challenge", { counter: true }), ccRec = cc.body.challenge ? await env.STMT.get(pkcKey(cc.body.challenge), "json") : null;
  ok(cc.status === 200 && same(cc.body.ids, [pk.id, pkB.id]) && cc.body.code === CODE && !!ccRec && ccRec.for === ABIO_FOR,
    "asked with counter: true it names the owner's Counter passkeys (no id that is no credential's) and the owner's code, beside a challenge for this: " + JSON.stringify([cc.status, cc.body.ids, cc.body.code]));
  state.ids = []; const m0 = minted(), none = await call("challenge", { counter: true });
  ok(none.status === 200 && same(none.body.ids, []) && none.body.code === CODE && !none.body.challenge && minted() === m0,
    "an owner with no passkey on the Counter is told so with its code, and no challenge is minted: " + JSON.stringify([none.status, none.body]));
  const keep = state.owner; state.owner = null; const m1 = minted(), noOwner = await call("challenge", { counter: true }); state.owner = keep;
  state.throws = true; const thrown = await call("challenge", { counter: true }).catch(() => ({ status: "threw", body: {} })); state.throws = false;
  state.ids = [pk.id]; state.idsThrow = true; const idsThrown = await call("challenge", { counter: true }).catch(() => ({ status: "threw", body: {} })); state.idsThrow = false;
  ok(noOwner.status === 409 && noOwner.body.code === "bioNoOwner" && !noOwner.body.challenge && minted() === m1 && thrown.status === 503 && thrown.body.code === "bioTry"
    && idsThrown.status === 503 && idsThrown.body.code === "bioTry" && minted() === m1,
    "where no account is the owner's it refuses and mints nothing; where the roster or the account's passkeys cannot be read it says to try again (503), and mints nothing: "
    + JSON.stringify([noOwner.status, noOwner.body.code, thrown.status, idsThrown.status]));
  state.ids = [pk.id, pkB.id, rsaPk.id];

  /* ---- 2 ---- */
  const l1 = await call("link", assertBody(pk, await fresh())), r1 = l1.body.phone ? JSON.parse(kv.get(phoneKey(l1.body.phone)) || "null") : null;
  ok(l1.status === 200 && l1.body.ok === true && /^[A-Za-z0-9_-]{43}$/.test(l1.body.phone || "") && Buffer.from(l1.body.share || "", "base64url").length === 32
    && !!r1 && same(Object.keys(r1).sort(), ["at", "c", "k", "share", "used"]) && r1.c === hex(pk.id) && r1.k === hex("-7:" + pk.spki) && r1.share === l1.body.share
    && ttl.get(phoneKey(l1.body.phone)) === 365 * 86400,
    "the owner's Counter passkey, signing with the face, links this phone: a token and a random share of 32 bytes, filed under the token's hash with the passkey's id hash and its key's hash, for a year: " + (r1 && Object.keys(r1).join()));
  const l2 = await call("link", assertBody(pk, await fresh())), r1again = JSON.parse(kv.get(phoneKey(l1.body.phone)) || "null");
  ok(l2.status === 200 && l2.body.phone !== l1.body.phone && l2.body.share !== l1.body.share && kv.has(phoneKey(l2.body.phone)) && same(r1again, r1),
    "a second phone linked with the same passkey is given a token and a share of its own, and the first phone's record is untouched");
  const lRsa = await call("link", assertBody(rsaPk, await fresh()));
  ok(lRsa.status === 200 && kv.has(phoneKey(lRsa.body.phone)), "a Counter passkey that signs with RS256 links the same way: " + lRsa.status);
  const before = filed(), let_through = [];
  /* the Counter's own challenges, as the statements Worker mints them: an open before any session, and a signed-in customer's save or link */
  const custCh = await mintChallenge(env, { use: "open" }), sessCh = await mintChallenge(env, { use: "session", u: OWNER, share: b64url(webcrypto.getRandomValues(new Uint8Array(32))) });
  const badLink = [
    ["a challenge never minted", async () => assertBody(pk, b64url(webcrypto.getRandomValues(new Uint8Array(32)))), 403, "bioChallenge"],
    ["a challenge minted for a customer's passkey", async () => assertBody(pk, custCh), 403, "bioChallenge"],
    ["a challenge minted for the owner's own Counter save", async () => assertBody(pk, sessCh), 403, "bioChallenge"],
    ["a passkey the Counter does not keep", async () => assertBody(passkey(), await fresh()), 404, "bioGone"],
    ["a passkey of a customer's account", async () => assertBody(stranger, await fresh()), 403, "bioOwner"],
    ["another key's signature", async () => assertBody(pk, await fresh(), { key: passkey().pair.privateKey }), 403, "bioSig"],
    ["client data over another challenge", async () => assertBody(pk, await fresh(), { cdChallenge: "B".repeat(43) }), 403, "bioSig"],
    ["client data of another kind", async () => assertBody(pk, await fresh(), { type: "webauthn.create" }), 403, "bioSig"],
    ["another origin", async () => assertBody(pk, await fresh(), { origin: "https://elsewhere.test" }), 403, "bioSig"],
    ["another site", async () => assertBody(pk, await fresh(), { host: "elsewhere.test" }), 403, "bioSig"],
    ["no user verified", async () => assertBody(pk, await fresh(), { flags: 0x01 }), 403, "bioSig"],
    ["no user present", async () => assertBody(pk, await fresh(), { flags: 0x04 }), 403, "bioSig"],
    ["anything else beside it", async () => assertBody(pk, await fresh(), { more: { pw: "invented-pass" } }), 400, "bioShape"],
    ["an id that is no credential's", async () => assertBody(pk, await fresh(), { id: "short" }), 400, "bioShape"]];
  for (const [what, make, st, code] of badLink) { const r = await call("link", await make()); if (r.status !== st || r.body.code !== code || r.body.share || r.body.phone) let_through.push(what + " " + r.status + " " + r.body.code); }
  /* the Counter's record that names another credential than the one signing, and one with no account */
  /* both listed among the account's passkeys, so what refuses them is the record itself */
  const odd = passkey(); kv.set(pkKey(odd.id), JSON.stringify({ ...JSON.parse(counterRec(odd, OWNER)), cid: pk.id }));
  const noU = passkey(); kv.set(pkKey(noU.id), JSON.stringify({ ...JSON.parse(counterRec(noU, OWNER)), u: null }));
  const listedBefore = state.ids.slice(); state.ids.push(odd.id, noU.id);
  const oddR = await call("link", assertBody(odd, await fresh()));
  const noUR = await call("link", assertBody(noU, await fresh()));
  state.ids = listedBefore;
  if (oddR.status !== 404 || noUR.status !== 404) let_through.push("a Counter record for another credential or no account " + oddR.status + " " + noUR.status);
  state.owner = { u: "fixture-other", code: "AYY8-TST" }; const notOwner = await call("link", assertBody(pk, await fresh())); state.owner = keep;
  if (notOwner.status !== 403 || notOwner.body.code !== "bioOwner") let_through.push("the account no longer the owner's " + notOwner.status);
  state.owner = null; const nobody = await call("link", assertBody(pk, await fresh())); state.owner = keep;
  if (nobody.status !== 403 || nobody.body.code !== "bioOwner") let_through.push("no account the owner's " + nobody.status);
  state.ids = [pkB.id, rsaPk.id]; const unlisted = await call("link", assertBody(pk, await fresh())); state.ids = [pk.id, pkB.id, rsaPk.id];
  if (unlisted.status !== 404 || unlisted.body.code !== "bioGone") let_through.push("a passkey the account no longer lists " + unlisted.status);
  state.throws = true; const unread = await call("link", assertBody(pk, await fresh())); state.throws = false;
  state.idsThrow = true; const unreadIds = await call("link", assertBody(pk, await fresh())); state.idsThrow = false;
  if (unread.status !== 503 || unread.body.code !== "bioTry" || unreadIds.status !== 503 || unreadIds.body.code !== "bioTry") let_through.push("a read that failed " + unread.status + " " + unreadIds.status);
  ok(let_through.length === 0 && filed() === before,
    "a link is refused and files nothing for " + badLink.map((b) => b[0]).join(", ") + ", a Counter record for another credential or no account, an account no longer the owner's, no account the owner's, a passkey the account no longer lists, and a read that failed (503, to try again): " + let_through.join(" | "));
  const spentLink = await fresh();
  await call("link", assertBody(pk, spentLink, { key: passkey().pair.privateKey }));
  const afterWrong = await call("link", assertBody(pk, spentLink));
  ok(afterWrong.status === 403 && afterWrong.body.code === "bioChallenge" && filed() === before,
    "a challenge answered wrongly is spent: the right signature over it then links nothing");

  /* ---- 3 ---- */
  const open = (p, ch, o = {}) => call("open", { ...assertBody(o.as || pk, ch, o), phone: p });
  const ch = await fresh(), o1 = await open(l1.body.phone, ch);
  ok(o1.status === 200 && o1.body.ok === true && o1.body.share === l1.body.share && !kv.has(pkcKey(ch)) && same(Object.keys(o1.body).sort(), ["ok", "share"]),
    "this phone's token and the passkey's signature with the face hand back this phone's share alone, and the challenge is spent: " + JSON.stringify([o1.status, o1.body.code]));
  const o2 = await open(l2.body.phone, await fresh());
  ok(o2.status === 200 && o2.body.share === l2.body.share, "the second phone opens with its own share");
  const again = await open(l1.body.phone, ch);
  ok(again.status === 403 && again.body.code === "bioChallenge", "the same challenge answers once: " + JSON.stringify([again.status, again.body.code]));
  const custO = await open(l1.body.phone, await mintChallenge(env, { use: "open" }));
  const sessO = await open(l1.body.phone, await mintChallenge(env, { use: "session", u: OWNER, share: b64url(webcrypto.getRandomValues(new Uint8Array(32))) }));
  ok(custO.status === 403 && custO.body.code === "bioChallenge" && sessO.status === 403 && sessO.body.code === "bioChallenge",
    "a challenge minted for the Counter's own passkey roads, an open or a save, opens nothing: " + JSON.stringify([custO.status, sessO.status]));
  const unknownPhone = await open(b64url(webcrypto.getRandomValues(new Uint8Array(32))), await fresh());
  ok(unknownPhone.status === 404 && unknownPhone.body.code === "bioGone" && !unknownPhone.body.share,
    "a phone it does not know is told apart as gone, so the page forgets it: " + JSON.stringify([unknownPhone.status, unknownPhone.body.code]));
  const otherPk = await open(l1.body.phone, await fresh(), { as: pkB });
  ok(otherPk.status === 403 && otherPk.body.code === "bioSig" && !otherPk.body.share,
    "the owner's other passkey, signing rightly, does not open a phone linked with the first: " + JSON.stringify([otherPk.status, otherPk.body.code]));
  const sigBad = [["another key's signature", { key: passkey().pair.privateKey }], ["a signature over another challenge", { cdChallenge: "C".repeat(43) }],
    ["client data of another kind", { type: "webauthn.create" }], ["another origin", { origin: "https://elsewhere.test" }], ["another site", { host: "elsewhere.test" }],
    ["no user verified", { flags: 0x01 }]];
  const opened = [];
  for (const [what, o] of sigBad) { const r = await open(l1.body.phone, await fresh(), o); if (r.status !== 403 || r.body.code !== "bioSig" || r.body.share) opened.push(what + " " + r.status); }
  const badPhone = await open("short", await fresh()), extra = await call("open", { ...assertBody(pk, await fresh()), phone: l1.body.phone, pw: "invented-pass" });
  ok(opened.length === 0 && badPhone.status === 400 && extra.status === 400,
    "an open is refused with nothing handed back for " + sigBad.map((b) => b[0]).join(", ") + ", a token of another shape and anything else beside it: " + opened.join(" | ") + JSON.stringify([badPhone.status, extra.status]));
  state.owner = { u: "fixture-other", code: "AYY8-TST" }; const ownerMoved = await open(l1.body.phone, await fresh()); state.owner = keep;
  ok(ownerMoved.status === 403 && ownerMoved.body.code === "bioOwner" && !ownerMoved.body.share,
    "once the passkey's account is no longer the owner's, it opens nothing: " + JSON.stringify([ownerMoved.status, ownerMoved.body.code]));
  const rsaO = await open(lRsa.body.phone, await fresh(), { as: rsaPk });
  ok(rsaO.status === 200 && rsaO.body.share === lRsa.body.share, "the RS256 passkey's phone opens the same way");
  /* a year from its last use, renewed at most once a day */
  const k1 = phoneKey(l1.body.phone), r0 = JSON.parse(kv.get(k1)), old = new Date(Date.now() - 2 * 86400000).toISOString();
  kv.set(k1, JSON.stringify({ ...r0, used: old })); ttl.delete(k1);
  await open(l1.body.phone, await fresh());
  const rA = JSON.parse(kv.get(k1)), ttlA = ttl.get(k1);
  const recent = new Date(Date.now() - 3600000).toISOString();
  kv.set(k1, JSON.stringify({ ...rA, used: recent })); ttl.delete(k1);
  await open(l1.body.phone, await fresh());
  const rB = JSON.parse(kv.get(k1));
  ok(Date.parse(rA.used) > Date.now() - 60000 && ttlA === 365 * 86400 && ttl.get(k1) === undefined && rB.used === recent && rA.share === r0.share && rA.c === r0.c,
    "an open renews the phone's year once a day at most: a use two days on renews it for a year, one an hour on writes nothing: " + JSON.stringify([rA.used, ttlA, rB.used === recent]));
  /* another key put in the Counter's record for that passkey (and signing) opens nothing, and the phone is told it is gone */
  const swapPair = generateKeyPairSync("ec", { namedCurve: "P-256" }), was = kv.get(pkKey(pk.id));
  kv.set(pkKey(pk.id), JSON.stringify({ ...JSON.parse(was), spki: b64url(swapPair.publicKey.export({ type: "spki", format: "der" })) }));
  const swapped = await open(l1.body.phone, await fresh(), { key: swapPair.privateKey }); kv.set(pkKey(pk.id), was);
  ok(swapped.status === 404 && swapped.body.code === "bioGone" && !swapped.body.share,
    "a key put in the Counter's record for that passkey after this phone was linked opens nothing, even signing rightly, and the phone is told it is gone: " + JSON.stringify([swapped.status, swapped.body.code]));
  /* a passkey the account no longer lists (its pointer gone: Remove, Sign out everywhere), or a read that failed */
  state.ids = [pkB.id, rsaPk.id]; const unlistedO = await open(l1.body.phone, await fresh()); state.ids = [pk.id, pkB.id, rsaPk.id];
  state.throws = true; const unreadO = await open(l1.body.phone, await fresh()); state.throws = false;
  state.idsThrow = true; const unreadIdsO = await open(l1.body.phone, await fresh()); state.idsThrow = false;
  ok(unlistedO.status === 404 && unlistedO.body.code === "bioGone" && !unlistedO.body.share && unreadO.status === 503 && unreadO.body.code === "bioTry" && !unreadO.body.share
    && unreadIdsO.status === 503 && unreadIdsO.body.code === "bioTry" && kv.has(phoneKey(l1.body.phone)),
    "a passkey the account no longer lists opens nothing and the phone is told it is gone; a read that failed says to try again (503) and leaves the phone's record: "
    + JSON.stringify([unlistedO.status, unreadO.status, unreadIdsO.status]));
  /* the Counter ends the passkey (Remove, Sign out everywhere, a year unused): this phone is gone too */
  const saved = kv.get(pkKey(pk.id)); kv.delete(pkKey(pk.id));
  const pkGone = await open(l1.body.phone, await fresh()); kv.set(pkKey(pk.id), saved);
  ok(pkGone.status === 404 && pkGone.body.code === "bioGone" && !pkGone.body.share,
    "once the Counter no longer keeps the passkey, the phone is told it is gone: " + JSON.stringify([pkGone.status, pkGone.body.code]));

  /* ---- 4 ---- */
  const legacy = passkey(); kv.set(oldKey(legacy.id), JSON.stringify({ spki: legacy.spki, alg: -7, share: "x", at: "", used: "" }));
  const rm = await call("remove", { phone: l1.body.phone }), rmOld = await call("remove", { id: legacy.id });
  const rmBad = await call("remove", { phone: "short" }), rmNone = await call("remove", {}), rmBoth = await call("remove", { phone: l2.body.phone, id: legacy.id });
  const afterRm = await open(l1.body.phone, await fresh());
  const save = await call("save", { id: pk.id }), road = await call("list", {});
  ok(rm.status === 200 && !kv.has(phoneKey(l1.body.phone)) && kv.has(phoneKey(l2.body.phone)) && rmOld.status === 200 && !kv.has(oldKey(legacy.id))
    && rmBad.status === 400 && rmNone.status === 400 && rmBoth.status === 400 && afterRm.status === 404 && save.status === 404 && road.status === 404,
    "remove drops that phone's record alone, after which it is gone, or an old passkey's record by its id; a token of another shape, nothing, both at once, the old save road and a road it does not have are refused: "
    + JSON.stringify([rm.status, rmOld.status, rmBad.status, rmNone.status, rmBoth.status, afterRm.status, save.status, road.status]));

  /* ---- 5 ---- */
  const tiers = { s: 2, o: 1, c: 1, x: undefined };
  const tierOf = async (u) => tiers[u];
  const safe = async (roster) => { try { return await ownerOf(roster, tierOf); } catch (e) { return "threw"; } };
  const picked = await safe([{ code: "AYY8-TST", username: "s" }, { code: "CX1-ZED", username: "c" }, { username: "o" }, { code: "AZZ9-TST", username: 7 }, { code: "AZZ9-TST", username: "o" }]);
  const custOnly = await safe([{ code: "CX1-ZED", username: "c" }]), noTier = await safe([{ code: "AYY8-TST", username: "s" }, { code: "AXX7-TST", username: "x" }]);
  const notList = await safe({ code: "AZZ9-TST", username: "o" }), nothing = await safe(null);
  ok(same(picked, { u: "o", code: "AZZ9-TST" }) && custOnly === null && noTier === null && notList === null && nothing === null,
    "the owner is the roster's account under an admin code whose record is tier 1: a staff code, a tier 1 record under a customer's code, a row with no code or no account, and a roster that is no list are passed over: "
    + JSON.stringify([picked, custOnly, noTier, notList, nothing]));
}
