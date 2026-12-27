/* engine/stmt-seal.mjs: A STATEMENT SEALED TO ONE ACCOUNT AND OPENED BY IT, ONE COPY (docs/plan-statement-on-read.md).
 *
 * The Desk seals a customer's live statement to that account's PUBLIC key, which opens nothing. The private half is in the account's
 * record, sealed under its content key (tools/stmt-crypto.mjs sealPair makes the pair; the publish writes both halves where they go), so
 * whoever opens the account today opens the statement, and nobody else, the Desk and the Counter included.
 * The Desk's Worker seals with this, the publish's comparison opens with it, and the Counter's page carries this file's function as text
 * (stmt/stmt-seal.js, written by node tools/sealsite.mjs --sync, which the gate checks). The primitives are a slip's and a backup's: an
 * ephemeral P-256 pair, ECDH, HKDF-SHA-256 (no salt), AES-GCM-256, {epk, iv, ct} in base64. The label is this kind's own, so a slip
 * key or a backup key never opens a statement, nor a statement's key either of those. The stamp and the day are bound in (additional
 * data), so a document shown under another stamp does not open; one handed to another account does not either, the key being that account's.
 * Everything here reads only globalThis.crypto, TextEncoder, TextDecoder, btoa and atob, and nothing here imports anything. No
 * backtick and no backslash inside the function: the page carries it inside its own script. */
const STMT_SEAL=(function(){
const INFO = "salt-statement v1", V = 3;
const ECDH = { name: "ECDH", namedCurve: "P-256" };
const wc = globalThis.crypto, utf8 = (s) => new TextEncoder().encode(s);
const b64e = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const b64d = (s) => { const bin = atob(s), out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; };
const isPub = (k) => !!k && k.kty === "EC" && k.crv === "P-256" && typeof k.x === "string" && typeof k.y === "string" && !("d" in k);
/* what the document is bound to: the stamp and the Kuala Lumpur day it was built for */
const bound = (id, day) => utf8(JSON.stringify([INFO, id, day]));

async function sealKey(priv, pubKey) {
  const bits = await wc.subtle.deriveBits({ name: "ECDH", public: pubKey }, priv, 256);
  const hk = await wc.subtle.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
  return wc.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: utf8(INFO) },
    hk, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
/* a public key's name, the first 16 hex of its digest: the record says which key its private half is, and the sealed document which it was sealed to */
async function kidOf(pub) {
  const h = new Uint8Array(await wc.subtle.digest("SHA-256", utf8(JSON.stringify([pub.crv, pub.x, pub.y]))));
  return Array.from(h.subarray(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
}
/* text sealed to one account's public key, under a stamp and a day */
async function sealText(pub, id, day, text) {
  if (!isPub(pub)) throw new Error("not-a-public-key");
  const eph = await wc.subtle.generateKey(ECDH, true, ["deriveBits"]);
  const key = await sealKey(eph.privateKey, await wc.subtle.importKey("jwk", { kty: pub.kty, crv: pub.crv, x: pub.x, y: pub.y }, ECDH, false, []));
  const iv = wc.getRandomValues(new Uint8Array(12));
  const ct = await wc.subtle.encrypt({ name: "AES-GCM", iv, additionalData: bound(id, day) }, key, utf8(String(text)));
  return { v: V, kid: await kidOf(pub), buildId: id, day, epk: b64e(new Uint8Array(await wc.subtle.exportKey("raw", eph.publicKey))), iv: b64e(iv), ct: b64e(new Uint8Array(ct)) };
}
/* the text of a sealed document, opened with the account's private key ({x, y, d}) */
async function openSealed(jwk, doc) {
  if (!doc || doc.v !== V) throw new Error("not-a-sealed-statement");
  const priv = await wc.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y, d: jwk.d }, ECDH, false, ["deriveBits"]);
  const key = await sealKey(priv, await wc.subtle.importKey("raw", b64d(doc.epk), ECDH, false, []));
  return new TextDecoder().decode(await wc.subtle.decrypt({ name: "AES-GCM", iv: b64d(doc.iv), additionalData: bound(doc.buildId, doc.day) }, key, b64d(doc.ct)));
}

return { INFO, V, isPub, kidOf, seal: sealText, open: openSealed };
})();
export default STMT_SEAL;
