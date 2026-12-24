/* stmt/photo.js: A PHOTO IN A CONVERSATION, SEALED ON THEIR PHONE.
 *
 * A customer may send him a photo on an order's conversation or on their chat with us. A photo is a picture of anything, so rule 2
 * holds it as it holds a slip: it is sealed on the customer's own phone before it leaves, to the public half of his slip key (KV
 * `slipkey`, F13), and this site keeps only ciphertext. The protocol is the slip's, an ephemeral P-256 pair, ECDH, HKDF-SHA-256 and
 * AES-GCM-256, under the info "salt-photo v1", so a photo never opens as a slip or a pin, nor either of them as a photo. Here it is only
 * measured, to the slip's own caps (the page re-encodes to a 1,600 px JPEG under 1.5 MB first).
 *
 * ONE PHOTO A LINE. A say (POST /orders/<id>/say) or a line on the thread (POST /thread) carries `photo` IN PLACE OF ITS WORDS: it is
 * swapped for its id (`pic`) BEFORE the order book is asked, so the book's events hold the id alone and never the ciphertext, and the
 * line is recorded as the words "Photo" beside it, which every reader of words (a quote, a wake, his waiting list) says as it stands.
 * ONLY ONCE THE LINE IS RECORDED AND NAMES IT is the ciphertext filed at pic:<username>:<id> for PHOTO_TTL (30 days, as a slip): a refused
 * line stores nothing, so refusals cannot be looped to fill the store. Their delete of the line inside its 15 minutes deletes it too
 * (dropPhoto, the book naming the id it cut). Salt Admin reads it (GET /all/maker/pics/<username>/<id>, behind /all's two locks) and
 * opens it only after the one unlock; nothing on this site, and not their page once it is sent, can open it. A body that names `pic`
 * itself is refused, so a line can name only a photo this Worker files for this account. A practice account's is never filed. Nothing
 * here imports anything but the words and the slip's shape. */
import { refusal } from "./words.js";
import { slipShape, slipId, SLIP_ID_RE, SLIP_MAX, SLIP_BODY_MAX } from "./slip.js";

export const PHOTO_TTL = 30 * 86400;
export const PHOTO_MAX = SLIP_MAX;
/* up to PICS_MAX photos go as one line, each re-encoded smaller on the phone
   (1,280 px, under 800 kB) and so measured to ALBUM_PIC_MAX; a line's body is refused over ten of them by its content-length, before it is read */
export const PICS_MAX = 10;
export const ALBUM_PIC_MAX = 1100000;
/* CHAT STEP 5 (files both ways, built on the card's recommended "PDFs, up to 10 MB"): one PDF a line, its name sealed inside with it
   (FILE_NAME_MAX letters, so at most four bytes each), so a body may carry FILE_MAX of ciphertext in base64 */
export const FILE_BYTES_MAX = 10 * 1024 * 1024;
export const FILE_NAME_MAX = 120;
export const DOC_MAX = FILE_BYTES_MAX + 2 + 4 * FILE_NAME_MAX;
export const DOC_MIN = 8;
export const FILE_MAX = Math.ceil((DOC_MAX + 16) / 3) * 4;
/* CHAT STEP 5 (voice notes both ways, built on the card's recommended "Up to 2 minutes" while his pick on it is open): a voice note is
   a WAV of 16 kHz, mono and 16 bits made on the phone, so VOICE_RATE bytes a second after its 44-byte head, a second to VOICE_SEC_MAX long */
export const VOICE_SEC_MAX = 120;
export const VOICE_RATE = 32000;
export const WAV_HEAD = 44;
export const VOICE_BYTES_MIN = WAV_HEAD + VOICE_RATE;
export const VOICE_BYTES_MAX = WAV_HEAD + VOICE_RATE * VOICE_SEC_MAX;
export const VOICE_MAX = Math.ceil((VOICE_BYTES_MAX + 16) / 3) * 4;
export const PHOTO_BODY_MAX = Math.max(SLIP_BODY_MAX, PICS_MAX * ALBUM_PIC_MAX + 65536, FILE_MAX + 65536, VOICE_MAX + 65536);
export const PIC_ID_RE = SLIP_ID_RE;
/* the words a photo line carries beside its id, so every reader of words says "Photo" */
export const PHOTO_WORDS = "Photo";
export const picKey = (u, id) => "pic:" + u + ":" + id;

/** A line's body with its photo taken off: the sealed photo is replaced by its id (`pic`) and handed back as `photo`, to be filed by
 *  keepPhoto once the line is recorded. A body naming `pic` itself is refused, and so is a photo of any other shape, beside words or
 *  quoting a line.
 *  Returns { body, photo? } or { error, status }. */
export async function takePhoto(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { body };
  if ("pic" in body || "pics" in body || "doc" in body || "aud" in body) return Object.assign(refusal("photoBad"), { status: 400 });
  if ("voice" in body) return takeVoice(body);
  if ("file" in body) return takeFile(body);
  if ("photos" in body) return takeAlbum(body);
  if (!("photo" in body)) return { body };
  const b = Object.assign({}, body), s = b.photo;
  delete b.photo;
  if (s == null) return { body: b };
  if (typeof s === "object" && typeof s.ct === "string" && s.ct.length > PHOTO_MAX) return Object.assign(refusal("photoBig"), { status: 413 });
  if (!slipShape(s)) return Object.assign(refusal("photoBad"), { status: 400 });
  /* a photo is a line of its own: words go as the next line, and it quotes no line */
  if (wordsBeside(b)) return Object.assign(refusal("photoAlone"), { status: 400 });
  const id = await slipId(s.ct);
  b.pic = id;
  return { body: b, photo: { id, value: JSON.stringify({ v: 1, epk: s.epk, iv: s.iv, ct: s.ct }) } };
}
const wordsBeside = (b) => (typeof b.text === "string" && b.text.trim()) || (typeof b.message === "string" && b.message.trim()) || (b.re != null && b.re !== "");
/* SEVERAL PHOTOS AT ONCE, ONE LINE. `photos` in place of `photo`: two to PICS_MAX,
   each sealed and measured as one photo is (to ALBUM_PIC_MAX), each swapped for its id, and the line names them all in their order (`pics`),
   saying "3 photos". Each is filed once the recorded line names them all (keepPhotos), and their delete of the line takes each with it that no
   other line names. One line against the caps, as one photo is. No photo twice, and never beside `photo`. */
async function takeAlbum(body) {
  const b = Object.assign({}, body), list = b.photos;
  delete b.photos;
  /* never beside one photo, even where the album is empty: that photo would ride to the book unmeasured */
  if ("photo" in b) return Object.assign(refusal("photoBad"), { status: 400 });
  if (list == null) return { body: b };
  if (!Array.isArray(list) || list.length < 2 || list.length > PICS_MAX) return Object.assign(refusal("photoBad"), { status: 400 });
  if (list.some((s) => s && typeof s === "object" && typeof s.ct === "string" && s.ct.length > ALBUM_PIC_MAX)) return Object.assign(refusal("photoBig"), { status: 413 });
  if (!list.every(slipShape)) return Object.assign(refusal("photoBad"), { status: 400 });
  if (wordsBeside(b)) return Object.assign(refusal("photoAlone"), { status: 400 });
  const ids = await Promise.all(list.map((s) => slipId(s.ct)));
  if (new Set(ids).size !== ids.length) return Object.assign(refusal("photoBad"), { status: 400 });
  b.pics = ids;
  return { body: b, photos: list.map((s, i) => ({ id: ids[i], value: JSON.stringify({ v: 1, epk: s.epk, iv: s.iv, ct: s.ct }) })) };
}
/* A PDF IN A CONVERSATION, SEALED ON THEIR PHONE. `file` in place of `photo`: sealed to his slip key as a
   photo is, under the same info, but what is sealed is the PDF's name and the PDF together (a two-byte length, the name in UTF-8, then the PDF's
   bytes), since a name of a file can be a person's (rule 2). It is measured to FILE_MAX, swapped for its id (`pic`) and the number of bytes sealed
   (`doc`, which tells every reader the line is a PDF and about how large), filed at pic: as a photo is once the recorded line names it, and its
   delete takes it with it. A line of its own: never beside words, a quote, a photo or an album. */
export const docOf = (ct) => ct.length / 4 * 3 - (ct.endsWith("==") ? 2 : ct.endsWith("=") ? 1 : 0) - 16;
const ctOk = (ct, max) => typeof ct === "string" && ct.length <= max && ct.length % 4 === 0 && B64.test(ct) && docOf(ct) >= DOC_MIN && docOf(ct) <= DOC_MAX;
/** Whether `s` is the shape of their sealed PDF: the slip's, with a ciphertext of FILE_MAX at most and DOC_MIN to DOC_MAX bytes sealed. Measured only. */
export const fileShape = (s) => only(s, ["v", "epk", "iv", "ct"]) && s.v === 1 && b64n(s.epk, 88) && b64n(s.iv, 16) && ctOk(s.ct, FILE_MAX);
async function takeFile(body) {
  const b = Object.assign({}, body), s = b.file;
  delete b.file;
  if ("photo" in b || "photos" in b) return Object.assign(refusal("fileBad"), { status: 400 });
  if (s == null) return { body: b };
  if (typeof s === "object" && typeof s.ct === "string" && s.ct.length > FILE_MAX) return Object.assign(refusal("fileBig"), { status: 413 });
  if (!fileShape(s)) return Object.assign(refusal("fileBad"), { status: 400 });
  if (wordsBeside(b)) return Object.assign(refusal("fileAlone"), { status: 400 });
  b.pic = await slipId(s.ct);
  b.doc = docOf(s.ct);
  return { body: b, photo: { id: b.pic, value: JSON.stringify({ v: 1, epk: s.epk, iv: s.iv, ct: s.ct }) } };
}
/* A VOICE NOTE IN A CONVERSATION, SEALED ON THEIR PHONE. `voice` in place of `photo`: their page records
   it, makes it a WAV of 16 kHz, mono and 16 bits, which every phone plays, and seals it to his slip key as a photo is, under the same info. It is
   measured to VOICE_MAX (a second to VOICE_SEC_MAX of sound, an even number of bytes after its head), swapped for its id (`pic`) and its length in whole
   seconds (`aud`), worked out HERE from the bytes sealed, so a line never says a length its sound has not; filed at pic: as a photo is once the
   recorded line names it, and its delete takes it with it. A line of its own: never beside words, a quote, a photo, an album or a PDF. */
export const audOf = (n) => Math.min(VOICE_SEC_MAX, Math.max(1, Math.round((n - WAV_HEAD) / VOICE_RATE)));
const voiceOk = (ct) => typeof ct === "string" && ct.length <= VOICE_MAX && ct.length % 4 === 0 && B64.test(ct)
  && docOf(ct) >= VOICE_BYTES_MIN && docOf(ct) <= VOICE_BYTES_MAX && (docOf(ct) - WAV_HEAD) % 2 === 0;
/** Whether `s` is the shape of their sealed voice note: the slip's, with VOICE_BYTES_MIN to VOICE_BYTES_MAX sealed. Measured only. */
export const voiceShape = (s) => only(s, ["v", "epk", "iv", "ct"]) && s.v === 1 && b64n(s.epk, 88) && b64n(s.iv, 16) && voiceOk(s.ct);
async function takeVoice(body) {
  const b = Object.assign({}, body), s = b.voice;
  delete b.voice;
  if ("photo" in b || "photos" in b || "file" in b) return Object.assign(refusal("voiceBad"), { status: 400 });
  if (s == null) return { body: b };
  if (typeof s === "object" && typeof s.ct === "string" && s.ct.length > VOICE_MAX) return Object.assign(refusal("voiceBig"), { status: 413 });
  if (!voiceShape(s)) return Object.assign(refusal("voiceBad"), { status: 400 });
  if (wordsBeside(b)) return Object.assign(refusal("voiceAlone"), { status: 400 });
  b.pic = await slipId(s.ct);
  b.aud = audOf(docOf(s.ct));
  return { body: b, photo: { id: b.pic, value: JSON.stringify({ v: 1, epk: s.epk, iv: s.iv, ct: s.ct }) } };
}
/** The id the recorded conversation names for this photo: one of its lines carries it. */
export const picNamed = (doc, photo) => !!photo && ((doc && doc.msgs) || []).some((m) => m && m.pic === photo.id) ? photo.id : null;
/** Whether the recorded conversation holds the album's line: one line naming every photo of it, in its order, and nothing else. */
export const picsNamed = (doc, photos) => Array.isArray(photos) && photos.length > 1 && ((doc && doc.msgs) || [])
  .some((m) => m && Array.isArray(m.pics) && m.pics.length === photos.length && m.pics.every((id, i) => id === photos[i].id));
/** What a line's road took off (takePhoto's answer), filed once the recorded conversation names it: one photo or each of an album, at once.
 *  Best effort, as keepPhoto: true only when every one is filed. A practice account's road calls none. */
export async function keepPhotos(env, u, ph, doc) {
  if (ph && ph.photo) return keepPhoto(env, u, ph.photo, picNamed(doc, ph.photo));
  if (!ph || !picsNamed(doc, ph.photos)) return false;
  return (await Promise.all(ph.photos.map((p) => keepPhoto(env, u, p, p.id)))).every(Boolean);
}
/** Their delete of a photo line or an album line: each picture the book named back (`unpic`, `unpics`) goes with it. */
export async function dropPhotos(env, u, r) {
  const ids = [].concat(r && typeof r.unpic === "string" ? [r.unpic] : [], r && Array.isArray(r.unpics) ? r.unpics : []);
  return (await Promise.all(ids.map((id) => dropPhoto(env, u, id)))).every(Boolean);
}
/** The photo filed, once the recorded line names it (`named`). Best effort: the line stands, and a photo that did not keep reads on his
 *  side as no longer kept. */
export async function keepPhoto(env, u, photo, named) {
  if (!photo || named !== photo.id) return false;
  try { await env.STMT.put(picKey(u, photo.id), photo.value, { expirationTtl: PHOTO_TTL }); return true; } catch (e) { return false; }
}
/** Their delete of a photo line, inside its 15 minutes: the picture goes with it. Best effort; it lapses in 30 days regardless. */
export async function dropPhoto(env, u, id) {
  if (!PIC_ID_RE.test(String(id || ""))) return false;
  try { await env.STMT.delete(picKey(u, id)); return true; } catch (e) { return false; }
}
/** A line's body over PHOTO_BODY_MAX by its content-length, refused before it is read. */
export const photoTooBig = (request) => +(request.headers.get("content-length") || 0) > PHOTO_BODY_MAX
  ? Object.assign(refusal("photoBig"), { status: 413 }) : null;

/** The sealed photo as filed, for Salt Admin's read alone; null once its 30 days are over, deleted, or never filed. */
export async function readPhoto(env, u, id) {
  if (!PIC_ID_RE.test(String(id || ""))) return null;
  try { return await env.STMT.get(picKey(u, id), "json"); } catch (e) { return null; }
}

/* ---- CHAT STEP 4 (his "Proceed" on /mnt/project-files/chat-step4/plan.md): HIS PHOTO TO A CUSTOMER, SEALED ON HIS PHONE ----
 *
 * A photo of his is a picture of anything too, so rule 2 holds it as it holds theirs: Salt Admin seals it in his browser and this site keeps only
 * ciphertext. It must open on their phone and on his own after the unlock, so it is sealed ONCE under a fresh AES-GCM-256 key, and that key is
 * wrapped for each reader: for each of their phones by the key that phone made for itself, and for him by his slip key ("his"). A wrap is the
 * slip's protocol (an ephemeral P-256 pair, ECDH, HKDF-SHA-256 with no salt) under the info "salt-photo-out v1", so it never opens as a slip, a pin
 * or their photo; the wrapped key is 32 bytes under AES-GCM, so 48 with its tag. {v: 2, iv, ct, to: [{kid, epk, iv, wk}]}, each in base64.
 *
 * THEIR PHONE'S KEY. Their page makes an ECDH P-256 pair on their phone, keeps the private half there unexportable (IndexedDB), and files the
 * public half here (POST /photo/key): pkey:<username> holds the newest PKEY_MAX, each named by its kid (the first 16 bytes of the SHA-256 of the
 * 65-byte point, in hex). Salt Admin reads them (GET /all/maker/pkeys/<username>) and wraps for each. A phone they first use after the photo was
 * sent holds no wrap for it, and says so. A practice account files none.
 *
 * HIS ROAD. Salt Admin posts {rid, photo} on their chat or on an order's conversation; stmt/maker.js swaps it for its id (takeOutPhoto) BEFORE the
 * Desk is asked, so the Desk and the book see the id alone, and files it at pic:<username>:<id> once the recorded line names it (keepPhoto). Their
 * page reads it back on its own session (GET /pics/<id>), a sealed v2 photo alone, never one of theirs. His photos are filed at opic:<username>:<id>,
 * apart from theirs at pic:, so no line of theirs can overwrite or delete one; Salt Admin reads his at GET /all/maker/opics/<username>/<id>. */
export const PHOTO_OUT_INFO = "salt-photo-out v1";
export const PKEY_MAX = 4;
export const PKEY_TTL = 400 * 86400;
export const KID_RE = /^[0-9a-f]{32}$/;
export const pkeyKey = (u) => "pkey:" + u;
/* his photos are filed apart from theirs: a line of theirs carrying his ciphertext under their own seal has the same id, and must never
   overwrite or delete his */
export const opicKey = (u, id) => "opic:" + u + ":" + id;
/* A LONG CIPHERTEXT IS READ IN RUNS. One pattern over the whole of a 10 MB PDF's base64 needs a step kept for every letter where the
   engine compiles it without its shortcut (V8 does once a process holds much compiled pattern code), and throws "Maximum call stack size exceeded"
   from about 4.2 million letters, a file of about 3 MB: the suite's shards met it on a PDF and on a voice note. Runs of B64_RUN letters, then the end with its padding, say the same. */
const B64_RUN = 8192;
const B64_MID = /^[A-Za-z0-9+/]+$/, B64_END = /^[A-Za-z0-9+/]+={0,2}$/;
const B64 = { test: (s) => {
  const cut = Math.max(0, s.length - B64_RUN);
  for (let i = 0; i < cut; i += B64_RUN) if (!B64_MID.test(s.slice(i, Math.min(i + B64_RUN, cut)))) return false;
  return B64_END.test(s.slice(cut));
} };
const B64URL = /^[A-Za-z0-9_-]{43}$/;
const b64n = (s, n) => typeof s === "string" && s.length === n && B64.test(s);
const only = (o, keys) => !!o && typeof o === "object" && !Array.isArray(o) && Object.keys(o).every((k) => keys.includes(k));

/** Whether `s` is the shape of his sealed photo: a 12-byte iv, a ciphertext no longer than PHOTO_MAX, and two to PKEY_MAX + 1 wraps, each a kid
 *  (or "his", exactly once), an uncompressed P-256 point, a 12-byte iv and a 48-byte wrapped key, no kid twice. Measured only. */
export function photoOutShape(s) { return outShape(s, PHOTO_MAX); }
/* the same shape to another bound: his PDF's, to FILE_MAX (chat step 5, files both ways); a callback of every() passes its index, so never as a second argument */
function outShape(s, max) {
  if (!only(s, ["v", "iv", "ct", "to"]) || s.v !== 2 || !b64n(s.iv, 16)) return false;
  if (typeof s.ct !== "string" || s.ct.length < 24 || s.ct.length > max || s.ct.length % 4 !== 0 || !B64.test(s.ct)) return false;
  if (!Array.isArray(s.to) || s.to.length < 2 || s.to.length > PKEY_MAX + 1) return false;
  const kids = new Set();
  for (const e of s.to) {
    if (!only(e, ["kid", "epk", "iv", "wk"]) || !(e.kid === "his" || (typeof e.kid === "string" && KID_RE.test(e.kid))) || kids.has(e.kid)) return false;
    if (!b64n(e.epk, 88) || !b64n(e.iv, 16) || !b64n(e.wk, 64)) return false;
    kids.add(e.kid);
  }
  return kids.has("his");
}
/** His line's body with his sealed photo taken off (Salt Admin's road): the photo is replaced by its id (`pic`) and handed back as `photo`, to be
 *  filed by keepPhoto once the line is recorded. A photo goes alone beside its request id; a body naming `pic` itself is refused.
 *  Returns { body, photo? } or { error, status }. */
export async function takeOutPhoto(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { body };
  if ("pic" in body || "pics" in body || "doc" in body || "aud" in body) return { error: "a photo is sent sealed, never by its id", status: 400 };
  if ("voice" in body) return takeOutVoice(body);
  if ("file" in body) return takeOutFile(body);
  if ("photos" in body) return takeOutAlbum(body);
  if (!("photo" in body)) return { body };
  if (Object.keys(body).some((k) => k !== "photo" && k !== "rid")) return { error: "a photo goes on its own; send the words next", status: 400 };
  const s = body.photo;
  if (s && typeof s === "object" && typeof s.ct === "string" && PHOTO_MAX < s.ct.length) return { error: "the photo is too large", status: 413 };
  if (!photoOutShape(s)) return { error: "the photo could not be read; add it again", status: 400 };
  const picId = await slipId(s.ct);
  return { body: Object.assign({ pic: picId }, body.rid !== undefined ? { rid: body.rid } : {}),
    photo: { id: picId, value: JSON.stringify({ v: 2, iv: s.iv, ct: s.ct, to: s.to.map((e) => ({ kid: e.kid, epk: e.epk, iv: e.iv, wk: e.wk })) }) } };
}
/* his PDF, sealed in his browser as his photo is (photoOutShape, to FILE_MAX, its name sealed inside with it),
   alone beside its request id, swapped for its id and the bytes sealed (`pic`, `doc`) and filed at opic: once the recorded line names it */
async function takeOutFile(body) {
  if (Object.keys(body).some((k) => k !== "file" && k !== "rid")) return { error: "a PDF goes on its own; send the words next", status: 400 };
  const s = body.file;
  if (s && typeof s === "object" && typeof s.ct === "string" && FILE_MAX < s.ct.length) return { error: "the PDF is over 10 MB", status: 413 };
  if (!outShape(s, FILE_MAX) || !ctOk(s.ct, FILE_MAX)) return { error: "the PDF could not be read; add it again", status: 400 };
  const picId = await slipId(s.ct);
  return { body: Object.assign({ pic: picId, doc: docOf(s.ct) }, body.rid !== undefined ? { rid: body.rid } : {}), photo: { id: picId, value: outValue(s) } };
}
/* his voice note, sealed in his browser as his photo is (photoOutShape, to VOICE_MAX), alone beside its
   request id, swapped for its id and its length in whole seconds worked out from the bytes sealed (`pic`, `aud`), filed at opic: once the recorded line
   names it */
async function takeOutVoice(body) {
  if (Object.keys(body).some((k) => k !== "voice" && k !== "rid")) return { error: "a voice note goes on its own; send the words next", status: 400 };
  const s = body.voice;
  if (s && typeof s === "object" && typeof s.ct === "string" && VOICE_MAX < s.ct.length) return { error: "the voice note is over " + VOICE_SEC_MAX / 60 + " minutes", status: 413 };
  if (!outShape(s, VOICE_MAX) || !voiceOk(s.ct)) return { error: "the voice note could not be read; record it again", status: 400 };
  const picId = await slipId(s.ct);
  return { body: Object.assign({ pic: picId, aud: audOf(docOf(s.ct)) }, body.rid !== undefined ? { rid: body.rid } : {}), photo: { id: picId, value: outValue(s) } };
}
const outValue = (s) => JSON.stringify({ v: 2, iv: s.iv, ct: s.ct, to: s.to.map((e) => ({ kid: e.kid, epk: e.epk, iv: e.iv, wk: e.wk })) });
/* CHAT STEP 5: his album, two to PICS_MAX photos each sealed as one photo of his is (photoOutShape, each to ALBUM_PIC_MAX), alone beside its request
   id, swapped for their ids in their order (`pics`) and filed at opic: once the recorded line names them all (keepPhotosOut) */
async function takeOutAlbum(body) {
  if (Object.keys(body).some((k) => k !== "photos" && k !== "rid")) return { error: "photos go on their own; send the words next", status: 400 };
  const list = body.photos;
  if (!Array.isArray(list) || list.length < 2 || list.length > PICS_MAX) return { error: "two to " + PICS_MAX + " photos go at once", status: 400 };
  if (list.some((s) => s && typeof s === "object" && typeof s.ct === "string" && s.ct.length > ALBUM_PIC_MAX)) return { error: "a photo is too large", status: 413 };
  if (!list.every(photoOutShape)) return { error: "a photo could not be read; add them again", status: 400 };
  const ids = await Promise.all(list.map((s) => slipId(s.ct)));
  if (new Set(ids).size !== ids.length) return { error: "a photo could not be read; add them again", status: 400 };
  return { body: Object.assign({ pics: ids }, body.rid !== undefined ? { rid: body.rid } : {}), photos: list.map((s, i) => ({ id: ids[i], value: outValue(s) })) };
}
/** His photo or each of his album, filed at opic: once the recorded line names it: true once every one is filed, false when the line does not name
 *  it, null when the store refused one (his road then answers 503, and a retry under the same request id files them all). */
export async function keepPhotosOut(env, u, ph, doc) {
  if (ph && ph.photo) return keepPhotoOut(env, u, ph.photo, picNamed(doc, ph.photo));
  if (!ph || !picsNamed(doc, ph.photos)) return false;
  const got = await Promise.all(ph.photos.map((p) => keepPhotoOut(env, u, p, p.id)));
  return got.some((x) => x === null) ? null : got.every(Boolean);
}
/** His delete of his photo line or album line: each of his pictures the book named back goes with it, and never one of theirs. */
export async function dropPhotosOut(env, u, r) {
  const ids = [].concat(r && typeof r.unpic === "string" ? [r.unpic] : [], r && Array.isArray(r.unpics) ? r.unpics : []);
  return (await Promise.all(ids.map((id) => dropPhotoOut(env, u, id)))).every(Boolean);
}
/** His sealed photo as filed (at opic:), for their page and his own: null for none kept, or a record of another shape. */
export async function readPhotoOut(env, u, id) {
  if (!PIC_ID_RE.test(String(id || ""))) return null;
  let p = null;
  try { p = await env.STMT.get(opicKey(u, id), "json"); } catch (e) { p = null; }
  return p && p.v === 2 ? p : null;
}
/** His photo filed at opic:, once the recorded line names it (`named`): true once filed, false when the line does not name it, null when the
 *  store refused (his road then answers 503, so Salt Admin keeps the photo and sends it again under its request id, which files it). */
export async function keepPhotoOut(env, u, photo, named) {
  if (!photo || photo.id !== named) return false;
  try { await env.STMT.put(opicKey(u, photo.id), photo.value, { expirationTtl: PHOTO_TTL }); return true; } catch (e) { return null; }
}
/** His delete of his photo line, inside its 15 minutes: his picture goes with it, and never one of theirs. */
export async function dropPhotoOut(env, u, id) {
  if (!PIC_ID_RE.test(String(id || ""))) return false;
  try { await env.STMT.delete(opicKey(u, id)); return true; } catch (e) { return false; }
}
function b64urlBytes(s) {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "=");
  const out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}
/** A phone's kid: the first 16 bytes of the SHA-256 of its 65-byte point (0x04, x, y), in hex, as their page and Salt Admin work it out. */
export async function kidOf(x, y) {
  const raw = new Uint8Array(65);
  raw[0] = 4; raw.set(b64urlBytes(x), 1); raw.set(b64urlBytes(y), 33);
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", raw));
  let s = "";
  for (let i = 0; i < 16; i++) s += (h[i] < 16 ? "0" : "") + h[i].toString(16);
  return s;
}
const keyEntry = (k) => only(k, ["kid", "x", "y", "at"]) && KID_RE.test(String(k.kid)) && B64URL.test(String(k.x)) && B64URL.test(String(k.y)) && Number.isFinite(Date.parse(k.at));
/** The keys their phones filed, oldest first: [{ kid, x, y, at }]; none for none, or a record that does not read. */
export async function readKeys(env, u) {
  let r = null;
  try { r = await env.STMT.get(pkeyKey(u), "json"); } catch (e) { r = null; }
  return (r && Array.isArray(r.keys) ? r.keys : []).filter(keyEntry).slice(-PKEY_MAX).map((k) => ({ kid: k.kid, x: k.x, y: k.y, at: k.at }));
}
/** The refusal of a public half that is not a JWK of a P-256 point on the curve, or null for one that is: a practice account's is checked so, and
 *  filed nowhere. */
export async function keyBad(key) {
  if (!only(key, ["kty", "crv", "x", "y"]) || key.kty !== "EC" || key.crv !== "P-256" || !B64URL.test(String(key.x)) || !B64URL.test(String(key.y)))
    return Object.assign(refusal("photoKeyBad"), { status: 400 });
  try { await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: key.x, y: key.y }, { name: "ECDH", namedCurve: "P-256" }, true, []); }
  catch (e) { return Object.assign(refusal("photoKeyBad"), { status: 400 }); }
  return null;
}
/** A public half their page made, checked (a JWK of a P-256 point that lies on the curve) and filed under its kid, newest last, the oldest let go
 *  past PKEY_MAX. One filed in the last day is answered as it stands, so a page asking again writes nothing. Returns { kid } or the refusal. */
export async function fileKey(env, u, key, now = Date.now()) {
  const bad = await keyBad(key);
  if (bad) return bad;
  const kid = await kidOf(key.x, key.y), keys = await readKeys(env, u), had = keys.find((k) => k.kid === kid);
  if (had && now - Date.parse(had.at) < 86400000) return { kid };
  const next = keys.filter((k) => k.kid !== kid).concat([{ kid, x: key.x, y: key.y, at: new Date(now).toISOString() }]).slice(-PKEY_MAX);
  try { await env.STMT.put(pkeyKey(u), JSON.stringify({ keys: next }), { expirationTtl: PKEY_TTL }); }
  catch (e) { return { error: "the key could not be kept just now", status: 503 }; }
  return { kid };
}
