/* test/admin-ac-spot.mjs: SALT ADMIN A TO C, P4. Their saved spot, opened on Salt Admin too.
 * What is proved here, each check red under its own mutation (test/admin-ac-spot.mutations.json):
 *   1  the Counter answers his read of a spot from its own store, and that read keeps nothing (the Desk's read still files it for another 30 days); a
 *      spot not kept is a 404
 *   2  on a delivery that carries one, the card says Their spot, Sealed, with Unlock, and reads nothing until the one unlock
 *   3  unlocked, it opens the seal under 'salt-pin v1' with the slip key and draws the spot's name, its floor or unit, and Maps at the point
 *   3b, 5b  where to leave it if nobody meets them, or that they did not say
 *   4  the lock takes the opened spot off the page and seals the card again; a tap that closes a claim's slip leaves it, and a redraw of the
 *      card neither fetches it nor opens it again (Fable's review)
 *   5  a unit sealed alone draws no Maps; a practice order's spot, never filed, offers no Unlock
 *   8 an address they typed is drawn as its Name and Address, with Maps searching those words
 *   9  (the one place field plan) an address with no point is placed on the card, which then draws Maps at it and File as their place
 *   10 File as their place sends the locality worked out from the point, the point and their words sealed, and says it waits for Approve
 *   11 a link the reader does not know opens as their own link, with Place it beside it
 *   12 a friend's order shows their spot and never offers to file it as the associate's place; their own order does
 *  13 (27 Dec 2026) a map link sealed with the point is drawn as the place it names and which map it opens, beside Maps; the link shared short says its
 *     map too; an address holding a link says it short; and a map link pasted in Place it is a card that opens it
 *  14 (30 Dec 2026) a link that opens to a plus code alone gives the point, and the card says the plus code with the link's own town and copies it; a point
 *     with no such words says it with its district and state; a full Google link kept whole as their address is opened too
 * The real ECDH, HKDF and AES-GCM run in the page (the harness's webcrypto). Drawn by the maker harness (test/maker-act.mjs). */
import { webcrypto } from "node:crypto";
import { richOwnerPage, byAct, slipFixture } from "./maker-act.mjs";
import { handleMaker } from "../stmt/maker.js";
import { readPin } from "../stmt/pin.js";

const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const b64 = (v) => Buffer.from(v).toString("base64");
const IDF = "8".repeat(32), U = "abcd-efgh", IDP = "a".repeat(32), IDU = "b".repeat(32), IDX = "c".repeat(32), IDL = "d".repeat(32), IDM = "e".repeat(32), IDA = "f".repeat(32), IDW = "9".repeat(32), IDK = "7".repeat(32), IDG = "6".repeat(32), IDH = "5".repeat(32), IDJ = "4".repeat(32), IDV = "3".repeat(32), IDN = "2".repeat(32), IDO = "1".repeat(32), IDQ = "0".repeat(32);
/* a spot sealed as their phone seals it (stmt/page.js pinSeal): an ephemeral pair, ECDH with his public half, HKDF under 'salt-pin v1', AES-GCM */
async function pinSeal(pubJwk, value) {
  const S = webcrypto.subtle, E = { name: "ECDH", namedCurve: "P-256" };
  const eph = await S.generateKey(E, true, ["deriveBits"]), pub = await S.importKey("jwk", { kty: pubJwk.kty, crv: pubJwk.crv, x: pubJwk.x, y: pubJwk.y }, E, false, []);
  const bits = await S.deriveBits({ name: "ECDH", public: pub }, eph.privateKey, 256), hk = await S.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
  const aes = await S.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: new TextEncoder().encode("salt-pin v1") }, hk, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const iv = webcrypto.getRandomValues(new Uint8Array(12)), ct = await S.encrypt({ name: "AES-GCM", iv }, aes, new TextEncoder().encode(JSON.stringify(value)));
  return { v: 1, epk: b64(await S.exportKey("raw", eph.publicKey)), iv: b64(iv), ct: b64(new Uint8Array(ct)) };
}

export async function run({ ok, pageWork }) {
  /* 1 */
  const kv = new Map([["pin:" + U + ":" + IDP, JSON.stringify({ v: 1, epk: "QQ==", iv: "QQ==", ct: "QQ==" })]]), puts = [];
  const env = { STMT: { get: async (k, type) => { const v = kv.get(k); return v == null ? null : type === "json" ? JSON.parse(v) : v; }, put: async (k, v) => { puts.push(k); kv.set(k, v); } } };
  const call = async (path, method = "GET") => handleMaker(new Request("https://counter.test" + path, { method }), env, path, { email: "maakmal97@icloud.com" });
  const got = await call("/all/maker/pins/" + U + "/" + IDP), gotBody = await got.json(), none = await call("/all/maker/pins/" + U + "/" + IDU);
  ok(got.status === 200 && gotBody.pin && gotBody.pin.ct === "QQ==" && none.status === 404 && puts.length === 0,
    "his read of a spot answers its ciphertext from the Counter's store and keeps nothing; a spot not kept is a 404: " + JSON.stringify([got.status, none.status, puts]));
  await readPin(env, U, IDP);
  ok(puts.length === 1, "the Desk's read still files the spot for another 30 days");

  const fix = await slipFixture();
  const sealed = { [IDP]: await pinSeal(fix.pub, { lat: 3.15, lng: 101.71, label: "Back door", unit: "Unit 12, floor 3", leave: "With the guard, Gate Zarvo" }),
    [IDU]: await pinSeal(fix.pub, { unit: "Unit 7", src: "unit" }),
    [IDL]: await pinSeal(fix.pub, { link: "https://maps.app.goo.gl/AbCdEf123", src: "link", label: "Gate" }),
    [IDM]: await pinSeal(fix.pub, { link: "https://maps.apple/p/ZzYy99", src: "link" }),
    [IDA]: await pinSeal(fix.pub, { addr: "12 Jalan Lirau, Block B", src: "addr", label: "Home" }),
    [IDW]: await pinSeal(fix.pub, { addr: "Gate https://share.invented.test/p/QwErTy", src: "addr", label: "Gate" }),
    [IDK]: await pinSeal(fix.pub, { lat: 3.139, lng: 101.6869, src: "link", label: "Cafe", url: "https://www.google.com/maps/place/Kedai+Veloria/@3.139,101.6869,17z" }),
    [IDJ]: await pinSeal(fix.pub, { lat: 3.74, lng: 115.46, src: "pin", label: "Far", town: "Zqor, Selangor", filed: true }),
    [IDV]: await pinSeal(fix.pub, { lat: 3.1471875, lng: 101.7150625, src: "link", label: "Near", town: "Kota Kinabalu", url: "https://maps.google.com/?q=4PW8%2BV2+Kota+Kinabalu&ll=3.1471875,101.7150625" }),
    [IDG]: await pinSeal(fix.pub, { link: "https://maps.app.goo.gl/PlusOnly1", src: "link", label: "Gate" }),
    [IDH]: await pinSeal(fix.pub, { addr: "https://maps.google.com/?q=Kedai+Zqor&ftid=0x31cc000000000001:0x2", src: "addr", label: "Shop" }),
    [IDN]: await pinSeal(fix.pub, { link: "https://maps.app.goo.gl/AreaOnly1", src: "link", label: "Area", near: false }),
    [IDO]: await pinSeal(fix.pub, { lat: 3.2, lng: 101.7, src: "link", label: "Route", url: "https://www.google.com/maps/dir/3.2,101.7/3.05,101.5/@3.1,101.6,12z" }),
    [IDQ]: await pinSeal(fix.pub, { lat: 3.1, lng: 101.6, src: "link", label: "View", url: "https://www.google.com/maps/@3.1,101.6,12z" }),
    [IDF]: await pinSeal(fix.pub, { lat: 3.2, lng: 101.6, label: "Their friend's gate" }) };
  const base = { u: U, product: "salt", delivery: 10, msgs: [], history: [], payments: [], paid: 0, mode: "deliver", place: "Lirau", qty: 1, total: 50, status: "acknowledged", at: "2026-10-10T02:00:00.000Z" };
  const orders = [{ ...base, id: "ord-sp", pin: IDP }, { ...base, id: "ord-su", pin: IDU }, { ...base, id: "ord-sx", pin: IDX, test: true }, { ...base, id: "ord-sl", pin: IDL },
    { ...base, id: "ord-sm", pin: IDM }, { ...base, id: "ord-sa", pin: IDA }, { ...base, id: "ord-sw", pin: IDW }, { ...base, id: "ord-sk", pin: IDK }, { ...base, id: "ord-sj", pin: IDJ }, { ...base, id: "ord-sv", pin: IDV }, { ...base, id: "ord-sg", pin: IDG }, { ...base, id: "ord-sh", pin: IDH }, { ...base, id: "ord-sn", pin: IDN }, { ...base, id: "ord-so", pin: IDO }, { ...base, id: "ord-sq", pin: IDQ }, { ...base, id: "ord-sf", pin: IDF, forFriend: true }];
  let geoNear = false, geoFail = false, geoTo = "https://www.google.com/maps/place/Gate/@3.0738,101.7255,17z";
  const p = await richOwnerPage({ pageWork, slip: true, review: (j) => ({ ...j, orders: (j.orders || []).concat(orders) }),
    extra: (route) => { if (route === "/all/maker/geo/open") return geoFail ? { ok: false, error: "The link did not lead to a point." } : { ok: true, location: geoTo, ...(geoNear ? { near: true } : {}) };
      const m = /^\/all\/maker\/pins\/[^/]+\/([0-9a-f]{32})$/.exec(route); return m ? (sealed[m[1]] ? { ok: true, pin: sealed[m[1]] } : undefined) : undefined; } });
  try {
    await p.work.quiet();
    const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); };
    const gateOf = (id) => { const c = p.card(id); return c && c.querySelector("[data-pin-gate]"); };
    const unlock = async (g) => { await click(g && byAct(g, "vault.unlock")); const f = byAct(d, "vault.passphrase"); if (f) f.value = p.slipPass; await click(byAct(d, "vault.open")); };
    const pinReads = () => p.wire.filter((x) => /\/all\/maker\/pins\//.test(typeof x === "string" ? x : x.route || x.url || "")).length;
    await click(byAct(d, "nav.orders")); await click(byAct(d, "part.orders.open"));
    const open = async (id) => { await click(byAct(d, "order.open", id)); return p.card(id); };
    /* 2 */
    let C = await open("ord-sp"), gate = C && C.querySelector("[data-pin-gate]");
    ok(!!gate && /^Delivery address/.test(t(gate)) && /Sealed/.test(t(gate)) && !!byAct(gate, "vault.unlock") && !gate.querySelector("[data-maker-pin]") && pinReads() === 0,
      "a delivery with a spot says Their spot, Sealed, with Unlock, and reads nothing yet: " + t(gate));
    /* 3 */
    await unlock(gate);
    gate = gateOf("ord-sp");
    const opened = gate && gate.querySelector("[data-maker-pin]"), maps = opened && opened.querySelector("a[data-spot-maps]");
    ok(!!opened && /Name\s*Back door/.test(t(opened)) && /Floor or unit\s*Unit 12, floor 3/.test(t(opened)) && !!maps && /3\.15,101\.71/.test(maps.getAttribute("href")) && pinReads() === 1,
      "unlocked, the card opens their spot: its name, its floor or unit and Maps at the point: " + t(opened) + " " + (maps && maps.getAttribute("href")));
    ok(!!opened && /If you do not meet them, leave it\s*With the guard, Gate Zarvo/.test(t(opened)), "3b and where they asked us to leave it if nobody meets them: " + t(opened));
    /* 4 */
    await click(byAct(d, "nav.orders"));
    const kept = gateOf("ord-sp") && gateOf("ord-sp").querySelector("[data-maker-pin]");
    ok(!!kept && /Back door/.test(t(kept)), "a tap on the place he is in leaves the opened address standing");
    await click(byAct(d, "order.open", "ord-sp")); await click(byAct(d, "order.open", "ord-sp"));
    ok(pinReads() === 1 && !!(gateOf("ord-sp") && gateOf("ord-sp").querySelector("[data-maker-pin]")), "and a redraw of the card neither fetches nor opens it again: " + pinReads());
    gate = gateOf("ord-sp");
    await click(gate && byAct(gate, "vault.lock"));
    gate = gateOf("ord-sp");
    ok(!!gate && !d.querySelector("[data-maker-pin]") && /Sealed/.test(t(gate)) && !/Back door/.test(d.body.textContent),
      "the lock takes the opened spot off the page and seals the card again");
    /* 5 */
    await unlock(gate);
    C = await open("ord-su");
    const U7 = C && C.querySelector("[data-pin-gate] [data-maker-pin]");
    ok(!!U7 && /Floor or unit\s*Unit 7/.test(t(U7)) && !U7.querySelector("a[data-spot-maps]"), "a unit sealed alone is read with no Maps: " + t(U7));
    ok(!!U7 && /leave it\s*Not said: ask them in Messages/.test(t(U7)), "5b a spot sealed with no such line says to ask them: " + t(U7));
    C = await open("ord-sx");
    ok(!!C && !C.querySelector("[data-pin-gate]") && /A practice spot is never filed/.test(t(C)), "a practice order's spot offers no Unlock");
    /* 6 (his report that the exact location did not work): a short link they shared is opened on Salt Admin for its point */
    C = await open("ord-sl");
    const SL = C && C.querySelector("[data-pin-gate] [data-maker-pin]"), slMaps = SL && SL.querySelector("a[data-spot-maps]");
    const geo = p.wire.filter((x) => /\/all\/maker\/geo\/open/.test(typeof x === "string" ? x : x.route || x.url || "")).length;
    ok(!!slMaps && /3\.0738,101\.7255/.test(slMaps.getAttribute("href")) && geo === 1 && !/could not be opened/.test(t(SL)),
      "6 a short link they shared opens through Salt Admin's map road to Maps at its point: " + t(SL) + " " + (slMaps && slMaps.getAttribute("href")) + " geo " + geo);
    /* 7 (Fable's re-check): a link that will not open says so, and a redraw of the card holds that answer rather than opening it again */
    geoFail = true;
    const geoN = () => p.wire.filter((x) => /\/all\/maker\/geo\/open/.test(typeof x === "string" ? x : x.route || x.url || "")).length;
    C = await open("ord-sm");
    const SM = C && C.querySelector("[data-pin-gate]:has([data-maker-pin])"), firstGeo = geoN();
    await click(byAct(d, "order.open", "ord-sm")); await click(byAct(d, "order.open", "ord-sm"));
    ok(!!SM && /could not be opened to a point just now/.test(t(SM)) && !SM.querySelector("a[data-spot-maps]") && firstGeo === 2 && geoN() === 2 && t(SM.querySelector("a[data-spot-link]")) === "Their link, in Apple Maps" && SM.querySelector("a[data-spot-link]").getAttribute("href") === "https://maps.apple/p/ZzYy99",
      "7 a link that will not open says so with no Maps, still offers their own link, and a redraw does not open it again: " + t(SM) + " geo " + firstGeo + "/" + geoN());
    /* 14: 4PW8+V2 worked by hand on the code's letters, 2 as 0 to X as 19: latitude 4, W, V is 2 * 0.05 + 18 * 0.0025 + 17 * 0.000125 = 0.147125, longitude P, 8, 2
       is 14 * 0.05 + 6 * 0.0025 = 0.715; from 3 and 101, plus half a cell: 3.1471875, 101.7150625 */
    geoFail = false; geoTo = "https://maps.google.com/?q=4PW8%2BV2+Zqor+Jaya,+Selangor&entry=gps";
    const copied = []; Object.defineProperty(p.w.navigator, "clipboard", { value: { writeText: async (x) => { copied.push(x); } }, configurable: true });
    C = await open("ord-sg");
    const SG = C && C.querySelector("[data-pin-gate] [data-maker-pin]"), sgMaps = SG && SG.querySelector("a[data-spot-maps]");
    await click(gateOf("ord-sg") && byAct(gateOf("ord-sg"), "spot.plus", "ord-sg"));
    ok(!!SG && /Plus code\s*4PW8\+V2 Zqor Jaya, Selangor/.test(t(SG)) && !!sgMaps && /3\.14719,101\.71506/.test(sgMaps.getAttribute("href")) && !/could not be opened/.test(t(gateOf("ord-sg")))
      && JSON.stringify(copied) === JSON.stringify(["4PW8+V2 Zqor Jaya, Selangor"]) && /Plus code copied\./.test(t(gateOf("ord-sg"))),
      "14a a link that opens to a plus code alone gives Maps at its point, says the plus code with its own town, and copies it: " + JSON.stringify([t(gateOf("ord-sg")), sgMaps && sgMaps.getAttribute("href"), copied]));
    geoTo = "https://maps.google.com/?q=Kedai+Zqor&ftid=0x31cc000000000001:0x2&ll=3.1471875,101.7150625";
    C = await open("ord-sh");
    const SH = C && C.querySelector("[data-pin-gate] [data-maker-pin]"), shSent = p.wire.filter((x) => /geo\/open/.test(x.route || x.url || String(x))).length;
    ok(!!SH && /Plus code\s*4PW8\+V2 Kuala Lumpur(?!,)/.test(t(SH)) && !!SH.querySelector("a[data-spot-maps]") && t(SH.querySelector("a[data-spot-link]")) === "Their link, in Google Maps" && !byAct(gateOf("ord-sh"), "spot.place", "ord-sh"),
      "14b a full Google link kept as their address is opened too, and a point with no code in its link says its district and state: " + t(gateOf("ord-sh")) + " " + shSent);
    /* 14c: 3.74, 115.46 by hand: 93.74 is 4 * 20 + 13 + 14 * 0.05 + 16 * 0.0025, 295.46 is 14 * 20 + 15 + 9 * 0.05 + 4 * 0.0025, so 6P MQ PF R6 +22 (90 + 3.74, 180 + 115.46) */
    C = await open("ord-sj"); const SJ = gateOf("ord-sj"), sjSaid = t(SJ), sjFile = !!byAct(SJ, "spot.file", "ord-sj");
    C = await open("ord-sv"); const svSaid = t(gateOf("ord-sv"));
    ok(/Plus code6PMQPFR6\+22Copy/.test(sjSaid) && sjFile && /Plus code4PW8\+V2 Kuala LumpurCopy/.test(svSaid),
      "14c far from the city the code is said whole, and a town or a mark the seal claims for itself is never taken: " + JSON.stringify([sjSaid, svSaid]));
    geoFail = true;
    /* 13 */
    C = await open("ord-sk");
    const SK = C && C.querySelector("[data-pin-gate] [data-maker-pin]"), skL = SK && SK.querySelector("a[data-spot-link]"), skM = SK && SK.querySelector("a[data-spot-maps]");
    C = await open("ord-sl");
    const SL2 = C && C.querySelector("[data-pin-gate] [data-maker-pin] a[data-spot-link]");
    C = await open("ord-sw");
    const SW2 = C && C.querySelector("[data-pin-gate] [data-maker-pin]"), field = byAct(gateOf("ord-sw"), "spot.place", "ord-sw");
    const paste = (v) => { if (field) { field.value = v; field.dispatchEvent(new p.w.Event("input", { bubbles: true })); } };
    paste("https://waze.com/ul?q=Orlen%20Gate");
    const cardRow = field && byAct(gateOf("ord-sw"), "spot.place.map"), cardSaid = cardRow && [t(cardRow), cardRow.getAttribute("href"), cardRow.target, cardRow.rel];
    paste("Kelvar");
    const cardGone = !byAct(gateOf("ord-sw"), "spot.place.map");
    ok(!!skL && /Place\s*Kedai Veloria/.test(t(SK)) && t(skL) === "Their link, in Google Maps" && skL.getAttribute("href").startsWith("https://www.google.com/maps/place/Kedai+Veloria") && skL.target === "_blank" && !!skM && /3\.139,101\.6869/.test(skM.getAttribute("href"))
      && !!SL2 && t(SL2) === "Their link, in Google Maps" && SL2.getAttribute("href") === "https://maps.app.goo.gl/AbCdEf123" && /Address\s*Gate share\.invented\.test\/p\/Q\u2026/.test(t(SW2)) && !/https/.test(t(SW2)),
      "13a a map link sealed with the point is drawn as the place it names and the map it opens, beside Maps, and an address says its link short: " + JSON.stringify([t(SK), SL2 && t(SL2), t(SW2)]));
    ok(JSON.stringify(cardSaid) === JSON.stringify(["Orlen GateOpens in Waze", "https://waze.com/ul?q=Orlen%20Gate", "_blank", "noopener noreferrer"]) && cardGone,
      "13b a map link pasted in Place it is a card that opens it, gone when the words are no link: " + JSON.stringify([cardSaid, cardGone]));
    /* 8 (a name and an address or a point) */
    C = await open("ord-sa");
    const SA = C && C.querySelector("[data-pin-gate] [data-maker-pin]"), saMaps = SA && SA.querySelector("a[data-spot-maps]");
    ok(!!SA && /Name\s*Home/.test(t(SA)) && /Address\s*12 Jalan Lirau, Block B/.test(t(SA)) && !!saMaps
      && saMaps.getAttribute("href") === "https://www.google.com/maps/search/?api=1&query=12%20Jalan%20Lirau%2C%20Block%20B" && !/could not be opened/.test(t(SA)),
      "8 an address they typed is drawn as its Name and Address, with Maps searching it: " + t(SA) + " " + (saMaps && saMaps.getAttribute("href")));
    /* 9: an address with no point is placed here once, and the point measures the order */
    let gA = gateOf("ord-sa");
    const pin = gA && byAct(gA, "spot.place", "ord-sa"), use = gA && byAct(gA, "spot.place.use", "ord-sa");
    const before9 = [!!pin, !!use, !gA || !byAct(gA, "spot.file", "ord-sa"), /No point yet: place it to measure the distance\./.test(t(gA))];
    if (pin) { pin.value = "3.0738, 101.7255"; pin.dispatchEvent(new p.w.Event("input", { bubbles: true })); }
    await click(use);
    gA = gateOf("ord-sa");
    const placedMaps = gA && gA.querySelector("[data-maker-pin] a[data-spot-maps]");
    ok(before9.every(Boolean) && !!placedMaps && /3\.0738,101\.7255/.test(placedMaps.getAttribute("href")) && /Address\s*12 Jalan Lirau, Block B/.test(t(gA))
      && !byAct(gA, "spot.place", "ord-sa") && !!byAct(gA, "spot.file", "ord-sa"),
      "9 an address with no point is placed here, and the card draws Maps at that point and File as their place: " + JSON.stringify(before9) + " " + t(gA));
    /* 10 (D4): File as their place sends the placement as Place on the map does: the locality worked out from the point in the clear, the point and their words sealed */
    await click(byAct(gA, "spot.file", "ord-sa"));
    const filedPost = p.posts.filter((x) => x.route === "/all/maker/inputs/place").at(-1);
    const plain = filedPost && filedPost.body && filedPost.body.places && filedPost.body.places["CX1-ZED"];
    let sealedPlace = null;
    try {
      const env = filedPost.body.addrVault, base = await webcrypto.subtle.importKey("raw", new TextEncoder().encode(p.slipPass), "PBKDF2", false, ["deriveKey"]);
      const key = await webcrypto.subtle.deriveKey({ name: "PBKDF2", salt: Buffer.from(env.salt, "base64"), iterations: 150000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
      sealedPlace = JSON.parse(new TextDecoder().decode(await webcrypto.subtle.decrypt({ name: "AES-GCM", iv: Buffer.from(env.iv, "base64") }, key, Buffer.from(env.ct, "base64"))))["CX1-ZED"];
    } catch (e) { sealedPlace = null; }
    ok(Array.isArray(plain) && plain.length === 3 && typeof plain[2] === "string" && plain[2].length > 1 && Math.abs(plain[0] - 3.07) < 0.2 && Math.abs(plain[1] - 101.73) < 0.2
      && !JSON.stringify(filedPost.body).includes("Lirau") && !JSON.stringify(filedPost.body).includes("3.0738")
      && sealedPlace && sealedPlace.lat === 3.0738 && sealedPlace.lng === 101.7255 && sealedPlace.addr === "12 Jalan Lirau, Block B"
      && /Sent\. It is their place once you approve it\./.test(t(gateOf("ord-sa"))) && !byAct(gateOf("ord-sa"), "spot.file", "ord-sa"),
      "10 File as their place sends their locality in the clear and the point and words sealed, and says it waits for Approve: " + JSON.stringify([plain, sealedPlace]));
    /* 11 (D1): a link of a maker the reader does not know reaches him whole, as a link he opens */
    C = await open("ord-sw");
    const SW = C && C.querySelector("[data-pin-gate] [data-maker-pin]"), swMaps = SW && SW.querySelector("a[data-spot-maps]");
    ok(!!swMaps && swMaps.getAttribute("href") === "https://share.invented.test/p/QwErTy" && /Open their link/.test(t(swMaps)) && !!byAct(gateOf("ord-sw"), "spot.place", "ord-sw"),
      "11 a link the reader does not know opens as their own link, with Place it beside it: " + t(SW));
    /* 12: the one road that files a spot keeps the Desk's rule, never a friend's order */
    C = await open("ord-sf");
    const SF = gateOf("ord-sf"), SFopen = SF && SF.querySelector("[data-maker-pin]");
    C = await open("ord-sp");
    const SP = gateOf("ord-sp");
    ok(!!SFopen && /Their friend's gate/.test(t(SFopen)) && !byAct(SF, "spot.file", "ord-sf") && !!SP && !!byAct(SP, "spot.file", "ord-sp"),
      "12 a friend's order shows their spot and never offers to file it as the associate's place; their own order does: " + JSON.stringify([t(SF), t(SP)]));
    /* 17: a link that shows an area and a view sealed at its middle: Maps still opens, the card says near, and none is filed */
    geoFail = false; geoNear = true; geoTo = "https://maps.google.com/?q=Zqor+Jaya&ll=3.13,101.68"; const s17 = [];
    for (const id of ["ord-sn", "ord-sq"]) { await open(id); const g = gateOf(id); s17.push([!!g.querySelector("a[data-spot-maps]"), /only near them\. Ask them for a dropped pin, or place it here\./.test(t(g)), !byAct(g, "spot.file", id)]); }
    /* placed here: an area is refused, and the exact point he gives takes its place */
    const put17 = async (v) => { const f17 = byAct(gateOf("ord-sn"), "spot.place", "ord-sn"); if (f17) f17.value = v; await click(byAct(gateOf("ord-sn"), "spot.place.use", "ord-sn")); return gateOf("ord-sn"); };
    await open("ord-sn"); const no17 = t(await put17("https://maps.app.goo.gl/AreaOnly2")), yes17 = await put17("3.0738, 101.7255"), at17 = yes17.querySelector("a[data-spot-maps]");
    ok(/That link shows an area, not a place/.test(no17) && !!at17 && /3\.0738,101\.7255/.test(at17.getAttribute("href")) && !/only near them/.test(t(yes17)) && !!byAct(yes17, "spot.file", "ord-sn"),
      "17b a point that is only near them is placed on the card, never by another area: " + JSON.stringify([no17, t(yes17)]));
    /* a route sealed at its start is read again to its end */
    await open("ord-so"); const so17 = gateOf("ord-so"), soMaps = so17.querySelector("a[data-spot-maps]");
    ok(!!soMaps && /3\.05,101\.5/.test(soMaps.getAttribute("href")) && !/only near them/.test(t(so17)), "17c a route their phone sealed at its start opens at its end: " + (soMaps && soMaps.getAttribute("href")));
    geoNear = false; await open("ord-sk"); const g17 = gateOf("ord-sk");
    ok(s17.every((x) => x.every(Boolean)) && !/only near them/.test(t(g17)) && !!byAct(g17, "spot.file", "ord-sk"),
      "17 a point that is only near them says so and offers no filing, and a place's own link still files: " + JSON.stringify([s17, t(g17)]));
    /* 16: a lock while File as their place is on its way: the filing stands, and the card stays sealed */
    C = await open("ord-sp"); await unlock(gateOf("ord-sp"));
    const g16 = gateOf("ord-sp"), had16 = p.posts.filter((x) => x.route === "/all/maker/inputs/place").length, file16 = byAct(g16, "spot.file", "ord-sp");
    if (file16) file16.click(); await new Promise((r) => setTimeout(r, 0)); byAct(gateOf("ord-sp"), "vault.lock").click(); await p.work.quiet();
    ok(!!file16 && !d.querySelector("[data-maker-pin]") && /Sealed/.test(t(gateOf("ord-sp"))) && !/Back door/.test(d.body.textContent),
      "16 a lock while their place is being filed leaves the spot sealed: " + had16 + " " + t(gateOf("ord-sp")));
    C = await open("ord-sw"); await unlock(gateOf("ord-sw"));
    /* 15: a lock while a placed point is being read brings nothing opened back */
    C = await open("ord-sw");
    const gW = gateOf("ord-sw"), pinW = byAct(gW, "spot.place", "ord-sw"); pinW.value = "3.0738, 101.7255";
    byAct(gW, "spot.place.use", "ord-sw").click(); byAct(gW, "vault.lock").click(); await p.work.quiet();
    ok(!d.querySelector("[data-maker-pin]") && /Sealed/.test(t(gateOf("ord-sw"))), "15 a lock while Use this point reads leaves the spot sealed: " + t(gateOf("ord-sw")));
  } finally { p.w.close(); }
}
