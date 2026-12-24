/* stmt/adminbio.js: SALT ADMIN'S NAMES OPEN WITH THE OWNER'S OWN COUNTER PASSKEY (then "I use Nordpass, but yes one passkey is better").
 *
 * WHY. Salt Admin seals the vault password on the phone, and face or fingerprint opens it (stmt/owner.js). Until now each phone made a
 * passkey of its own for that, a second passkey beside the one the owner's Counter account signs in with. Now there is ONE: the passkey the owner's
 * Counter account (the tier 1 admin code, AA10-KUL) already saved on the Counter (stmt/passkey.js) opens names too. His passkey store (NordPass)
 * gives the page no secret (no PRF), so the page seals the password under a key made of TWO halves: 32 random bytes the phone keeps beside the
 * sealed password, and a random share kept here on a record of that phone's own, handed back only after that passkey's own signature over a
 * challenge minted here checks, with the user verified. A new phone, or the app put on again, enters the vault password once ("Yes,
 * password once per phone"), and every phone has a record of its own, so setting up a second phone never touches the first.
 *
 * WHAT IT HOLDS, AND WHAT IT DOES NOT (rule 2). `abiop:<sha256 of the phone's token>`: the hash of the credential id it was made with, the hash
 * of that passkey's public key and algorithm as the Counter filed them (a key put in the Counter's record later opens
 * nothing here), the share, and when it was saved and last used, for a year from its last use. The phone's token is minted here at saving and kept on the phone. No name, no
 * place, no password and nothing sealed: the share is random bytes and opens nothing without the phone's half, which never leaves the phone. The
 * public key is the Counter's, read off the Counter's own record of the passkey (`pk:`) at every use, so the Counter ending that passkey (Remove,
 * Sign out everywhere, a year unused) ends this too, and so does the account losing tier 1. Every road here is under /all, behind Access (and the
 * door where it is on), so only the owner reaches it.
 * The records of the phone passkeys before this (`abio:<sha256 of the credential id>`) are opened no more; the page that finds one
 * forgets it and asks for this road (remove still drops one).
 *
 * WHAT IS CHECKED. A challenge minted here for this and spent once, right or wrong; the client data's type, challenge and origin; the authenticator
 * data's relying party and its user-present and user-verified flags; the signature, with the public key the Counter filed for that passkey; that
 * the Counter's record names the passkey and the owner's account, and that the account still lists it (its pointer, which Remove and Sign out
 * everywhere end); and, at opening, that the phone's record was made with that same passkey and key. A read that fails is answered 503 (`bioTry`),
 * never as a passkey gone or not the owner's, so the page keeps its seal (L1). Each answer is {status, body}; the Worker sends it. `own` is the Worker's reading of the owner: owner() the owner's account as {u, code} or null,
 * ids(u) the credential ids of that account's passkeys (its pointers, as the Counter lists them).
 *
 * Nothing here imports anything but siblings, and nothing here holds a word a customer reads.
 */
import { idOf } from "./signin.js";
import { PK_TTL, PK_ID_RE, PKT_RE, b64u, unb64, pkKey, mintChallenge, spendChallenge, clientOk, authOk, sigOk } from "./passkey.js";

export const ABIO_FOR = "adminbio";
const DAY = 86400000;
const phoneKey = async (t) => "abiop:" + (await idOf(t));
const oldKey = async (id) => "abio:" + (await idOf(id));
const only = (b, keys) => !!b && typeof b === "object" && !Array.isArray(b) && Object.keys(b).every((k) => keys.includes(k));
const no = (status, code, error) => ({ status, body: { ok: false, error, code } });
const ASSERT = ["challenge", "id", "clientData", "authData", "sig"];
const shaped = (b) => typeof b.id === "string" && PK_ID_RE.test(b.id) && typeof b.challenge === "string" && PKT_RE.test(b.challenge);

const TRY = () => no(503, "bioTry", "That could not be read just now. Try again.");
/* the owner's account, read once a request: {owner} ({u, code}, or null where none is), or {failed} where the read failed */
async function ownerNow(own) {
  try { const o = own ? await own.owner() : null; return { owner: o && typeof o.u === "string" ? o : null }; } catch (e) { return { failed: true }; }
}
/* the credential ids the owner's account lists, or null where the read failed */
async function idsOf(own, u) {
  try { return (await own.ids(u)).filter((x) => typeof x === "string" && PK_ID_RE.test(x)); } catch (e) { return null; }
}
/* the passkey's key as the Counter filed it, hashed, so a phone's record is bound to it */
const keyOf = (rec) => idOf(String(rec.alg) + ":" + String(rec.spki));

/* the passkey's answer checked against the Counter's own record of it, the account it names the owner's: {rec} where every check holds, else a refusal */
async function counterAssert(env, b, origin, rpId, own) {
  const rec = await env.STMT.get(await pkKey(b.id), "json");
  if (!rec || rec.cid !== b.id || typeof rec.u !== "string") return { refused: no(404, "bioGone", "That passkey is not saved on the Counter any more.") };
  const read = await ownerNow(own), owner = read.owner;
  if (read.failed) return { refused: TRY() };
  if (!owner || owner.u !== rec.u) return { refused: no(403, "bioOwner", "That passkey is not the owner's admin account's.") };
  const listed = await idsOf(own, owner.u);
  if (!listed) return { refused: TRY() };
  if (!listed.includes(b.id)) return { refused: no(404, "bioGone", "That passkey is not saved on the Counter any more.") };
  const cd = unb64(b.clientData), ad = unb64(b.authData), sig = unb64(b.sig);
  if (!clientOk(cd, "webauthn.get", b.challenge, origin) || !(await authOk(ad, rpId)) || !(await sigOk(rec.spki, rec.alg, ad, cd, sig)))
    return { refused: no(403, "bioSig", "The passkey's answer did not check.") };
  return { rec };
}

/** POST /all/bio/<op>, past the /all gate: `b` the request's JSON, `url` its address (the origin and the relying party), `own` the owner's reading. */
export async function handleAdminBio(env, op, b, url, own) {
  const origin = url.origin, rpId = url.hostname;
  /* a challenge for an open, or with {counter: true} for a save: the owner's passkeys to ask (none minted where the account has none) and its code */
  if (op === "challenge") {
    if (!only(b, ["counter"]) || (b.counter !== undefined && b.counter !== true)) return no(400, "bioShape", "A challenge takes nothing but counter.");
    if (b.counter) {
      const read = await ownerNow(own), owner = read.owner;
      if (read.failed) return TRY();
      if (!owner) return no(409, "bioNoOwner", "No admin account is the owner's yet.");
      const ids = await idsOf(own, owner.u);
      if (!ids) return TRY();
      if (!ids.length) return { status: 200, body: { ok: true, ids: [], code: owner.code } };
      return { status: 200, body: { ok: true, challenge: await mintChallenge(env, { for: ABIO_FOR }), ids, code: owner.code } };
    }
    return { status: 200, body: { ok: true, challenge: await mintChallenge(env, { for: ABIO_FOR }) } };
  }
  /* THE SAVE: the owner's Counter passkey signs; this phone is given a token and a share of its own */
  if (op === "link") {
    if (!only(b, ASSERT) || !shaped(b)) return no(400, "bioShape", "That answer could not be read.");
    /* spent before anything else is read, so a challenge answers once, right or wrong */
    const spent = await spendChallenge(env, b.challenge);
    if (!spent || spent.for !== ABIO_FOR) return no(403, "bioChallenge", "That challenge is spent or unknown. Try again.");
    const got = await counterAssert(env, b, origin, rpId, own);
    if (got.refused) return got.refused;
    const phone = b64u(crypto.getRandomValues(new Uint8Array(32))), share = b64u(crypto.getRandomValues(new Uint8Array(32))), at = new Date().toISOString();
    await env.STMT.put(await phoneKey(phone), JSON.stringify({ c: await idOf(b.id), k: await keyOf(got.rec), share, at, used: at }), { expirationTtl: PK_TTL });
    return { status: 200, body: { ok: true, phone, share } };
  }
  /* THE OPEN: this phone's token and the passkey's signature; the share goes back only to the passkey its record was made with */
  if (op === "open") {
    if (!only(b, ASSERT.concat("phone")) || !shaped(b) || typeof b.phone !== "string" || !PKT_RE.test(b.phone))
      return no(400, "bioShape", "That answer could not be read.");
    const spent = await spendChallenge(env, b.challenge);
    if (!spent || spent.for !== ABIO_FOR) return no(403, "bioChallenge", "That challenge is spent or unknown. Try again.");
    const k = await phoneKey(b.phone), rec = await env.STMT.get(k, "json");
    if (!rec) return no(404, "bioGone", "This phone no longer opens names here.");
    if (rec.c !== await idOf(b.id)) return no(403, "bioSig", "The passkey's answer did not check.");
    const got = await counterAssert(env, b, origin, rpId, own);
    if (got.refused) return got.refused;
    /* the key the phone was linked with, still the Counter's for that passkey (M1): another key put in its record since opens nothing, and the page forgets the seal */
    if (rec.k !== await keyOf(got.rec)) return no(404, "bioGone", "That passkey's key is not the one this phone was set up with.");
    /* a year from its last use, renewed at most once a day */
    if (!(Date.parse(rec.used) > Date.now() - DAY)) {
      rec.used = new Date().toISOString();
      await env.STMT.put(k, JSON.stringify(rec), { expirationTtl: PK_TTL });
    }
    return { status: 200, body: { ok: true, share: rec.share } };
  }
  /* a phone's record dropped (Off, a seal that no longer opens), or one of the phone passkeys before this, by its credential */
  if (op === "remove") {
    if (only(b, ["phone"]) && typeof b.phone === "string" && PKT_RE.test(b.phone)) { await env.STMT.delete(await phoneKey(b.phone)); return { status: 200, body: { ok: true } }; }
    if (only(b, ["id"]) && typeof b.id === "string" && PK_ID_RE.test(b.id)) { await env.STMT.delete(await oldKey(b.id)); return { status: 200, body: { ok: true } }; }
    return no(400, "bioShape", "Name the phone.");
  }
  return no(404, "bioRoad", "No such road.");
}
