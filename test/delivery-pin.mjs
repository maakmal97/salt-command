/* test/delivery-pin.mjs: A DELIVERY'S EXACT SPOT, SEALED ON THEIR PHONE. Use my location or a
 * pasted Google Maps or Waze link, sealed on the phone to his slip key under its own info ("salt-pin v1"), so the Counter holds
 * ciphertext alone: the envelope is taken off for its id before the order book is asked, filed only once the order names it,
 * for 30 days and 30 more at each read of the desk's relay. The area words become the fallback. Every username, point and key
 * is invented. Every assertion was proved red by its own mutation. */
import { startAt, leaveAt } from "./counter-b-kit.mjs";
import { createHash, webcrypto } from "node:crypto";
import { orderBook } from "./orderbook-harness.mjs";
import { Store } from "./maker-order-controls.mjs";
import { signIns } from "./signins-harness.mjs";
const U = "pnab-cdef", PASS = "fixture-pass-spot-02";
const S = webcrypto.subtle, enc = new TextEncoder();
const b64 = (u8) => Buffer.from(u8).toString("base64");
/* the page's own protocol, here as the laptop's: an ephemeral pair, ECDH, HKDF-SHA-256 with the info named, AES-GCM-256 */
async function seal(pub, obj, info) {
  const E = { name: "ECDH", namedCurve: "P-256" }, iv = webcrypto.getRandomValues(new Uint8Array(12));
  const eph = await S.generateKey(E, false, ["deriveBits"]), pk = await S.importKey("jwk", pub, E, false, []);
  const hk = await S.importKey("raw", await S.deriveBits({ name: "ECDH", public: pk }, eph.privateKey, 256), "HKDF", false, ["deriveKey"]);
  const key = await S.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: enc.encode(info) }, hk, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  return { v: 1, epk: b64(new Uint8Array(await S.exportKey("raw", eph.publicKey))), iv: b64(iv), ct: b64(new Uint8Array(await S.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(obj))))) };
}
async function open(priv, sealed, info) {
  try {
    const epk = await S.importKey("raw", Buffer.from(sealed.epk, "base64"), { name: "ECDH", namedCurve: "P-256" }, false, []);
    const hk = await S.importKey("raw", await S.deriveBits({ name: "ECDH", public: epk }, priv, 256), "HKDF", false, ["deriveKey"]);
    const key = await S.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: enc.encode(info) }, hk, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    return JSON.parse(new TextDecoder().decode(await S.decrypt({ name: "AES-GCM", iv: Buffer.from(sealed.iv, "base64") }, key, Buffer.from(sealed.ct, "base64"))));
  } catch (e) { return null; }
}

export async function run({ ok }) {
  const P = await import("../stmt/pin.js"), O = await import("../stmt/orders.js"), W = await import("../stmt/words.js");
  const pair = await S.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const jwk = await S.exportKey("jwk", pair.publicKey), pub = { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y };
  const spot = { v: 1, lat: 3.1412, lng: 101.6865, acc: 12, src: "gps", at: "2026-10-10T05:30:00.000Z" };
  const sealed = await seal(pub, spot, "salt-pin v1");

  /* 1. THE PIN, MEASURED: swapped for its id, anything else refused, filed only when the order names it */
  const t = await P.takePin({ product: "salt", pin: sealed });
  ok(t.body && /^[0-9a-f]{32}$/.test(t.body.pin) && t.pin && t.pin.id === t.body.pin && !JSON.stringify(t.body).includes(sealed.ct),
    "Place's body carries the pin's id alone once it is taken off: " + JSON.stringify(t.body));
  const bare = await P.takePin({ pin: t.body.pin }), plain = await P.takePin({ pin: { lat: 3.1, lng: 101.6 } });
  const big = await P.takePin({ pin: Object.assign({}, sealed, { ct: "A".repeat(P.PIN_MAX + 4) }) });
  ok(bare.code === "pinBad" && plain.code === "pinBad" && big.code === "pinBad" && bare.status === 400 && plain.error === W.EN["e.pinBad"],
    "a bare id, a point in the clear and one too large are refused in the customer's words, never stored: " + JSON.stringify([bare.code, plain.code, big.code]));
  const puts = [];
  class TStore extends Store { async put(k, v, o) { puts.push([k, o && o.expirationTtl]); return super.put(k, v); } }
  const kv = new TStore();
  ok(!(await P.keepPin({ STMT: kv, SIGNINS: signIns(kv) }, U, t.pin, "f".repeat(32))) && !(await P.keepPin({ STMT: kv, SIGNINS: signIns(kv) }, U, t.pin, null)) && !puts.length,
    "a pin no recorded order names is filed nowhere");
  ok(await P.keepPin({ STMT: kv, SIGNINS: signIns(kv) }, U, t.pin, t.pin.id) && puts.length === 1 && puts[0][0] === "pin:" + U + ":" + t.pin.id && puts[0][1] === 30 * 86400,
    "the order naming it files the ciphertext under the account and the id, for 30 days: " + JSON.stringify(puts));
  const read = await P.readPin({ STMT: kv, SIGNINS: signIns(kv) }, U, t.pin.id);
  ok(read && read.ct === sealed.ct && puts.length === 2 && puts[1][1] === 30 * 86400, "a read by the desk's relay keeps it 30 days more: " + JSON.stringify(puts[1]));

  /* 2. AT PLACE: a delivery with a pin needs no area words; a pin is a delivery's; the customer reads that it is shared */
  const iso = "2026-10-10T05:30:00.000Z";
  const base = { product: "salt", qty: 1, mode: "deliver", unit: 100, total: 100, place: "", forFriend: false, rid: "a".repeat(32) };
  const withPin = O.decidePlace(U, Object.assign({ pin: t.pin.id }, base), [], iso, "", "customer", null, {});
  ok(withPin.ev && withPin.ev.order.pin === t.pin.id && withPin.ev.order.place === "", "a delivery sharing its exact spot is placed with no area words");
  ok(O.decidePlace(U, base, [], iso, "", "customer", null, {}).code === "placeWhere", "and with neither it is refused as ever");
  ok(O.decidePlace(U, Object.assign({}, base, { mode: "collect", pin: t.pin.id }), [], iso, "", "customer", null, {}).code === "pinBad"
    && O.decidePlace(U, Object.assign({}, base, { pin: "not-an-id", place: "Taman" }), [], iso, "", "customer", null, {}).code === "pinBad",
    "a pin on a collection, or one that is not an id this Worker set, is refused");
  const view = O.customerView(withPin.ev.order);
  ok(view.pinned === true && !("pin" in view) && !JSON.stringify(view).includes(t.pin.id), "the customer reads that the spot is shared, never its id");
  const rep = O.decideReplace(withPin.ev.order, { product: "salt", qty: 2, mode: "deliver", unit: 100, total: 200, place: "", forFriend: false, rid: "b".repeat(32), week: "", digest: "" },
    [withPin.ev.order], iso, "");
  const repC = O.decideReplace(withPin.ev.order, { product: "salt", qty: 2, mode: "collect", unit: 100, total: 200, place: "", forFriend: false, rid: "c".repeat(32), week: "", digest: "" },
    [withPin.ev.order], iso, "");
  ok(rep.place && rep.place.order.pin === t.pin.id && repC.place && !("pin" in repC.place.order),
    "an amendment before Accept keeps the order's spot while it is delivered, and drops it for a collection");
  ok(O.decideReplace(withPin.ev.order, { product: "salt", qty: 2, mode: "deliver", unit: 100, total: 200, place: "", forFriend: false, rid: "d".repeat(32), week: "", digest: "", pin: "e".repeat(32) },
    [withPin.ev.order], iso, "").code === "amendShape", "and an amendment cannot name a spot of its own");

  /* 3. THE WORKER: Place over its real road; the book's events hold the id, KV the ciphertext, and the desk's relay reads it */
  const stmtW = (await import("../stmt/worker.js")).default;
  const skv = new TStore(), senv = { STMT: skv, SIGNINS: signIns(skv), STMT_DESK_KEY: "desk-key" };
  const ob = orderBook(senv); senv.ORDERBOOK = ob.ns;
  const tok = "p".repeat(24);
  await skv.put("sess:" + createHash("sha256").update(tok).digest("hex"), JSON.stringify({ u: U, at: new Date().toISOString() }));
  const post = (path, body) => stmtW.fetch(new Request("https://site.test" + path, { method: "POST", headers: { "content-type": "application/json", "X-Stmt-Session": tok }, body: JSON.stringify(body) }), senv);
  const placed = await post("/orders", Object.assign({}, base, { rid: "f".repeat(32), pin: sealed }));
  const pj = await placed.json();
  const kept = await skv.get("pin:" + U + ":" + t.pin.id, "json");
  ok(placed.status === 200 && pj.order.pinned === true && kept && kept.ct === sealed.ct, "a Place carrying a sealed spot is recorded and its ciphertext filed: " + placed.status);
  const evs = JSON.stringify(ob.db.prepare("SELECT * FROM ev").all()) + JSON.stringify(ob.db.prepare("SELECT * FROM ord").all());
  ok(evs.includes(t.pin.id) && !evs.includes(sealed.ct.slice(0, 40)) && !evs.includes(sealed.epk.slice(0, 40)), "the order book holds the id alone, never the ciphertext");
  const n0 = [...skv.values.keys()].filter((k) => k.startsWith("pin:")).length;
  const refused = await post("/orders", Object.assign({}, base, { rid: "g".repeat(32), mode: "collect", pin: await seal(pub, spot, "salt-pin v1") }));
  ok(refused.status === 400 && [...skv.values.keys()].filter((k) => k.startsWith("pin:")).length === n0, "a refused Place files no spot");
  /* a test account's spot is dropped before the order is asked for, and never filed */
  const ttok = "q".repeat(24);
  await skv.put("sess:" + createHash("sha256").update(ttok).digest("hex"), JSON.stringify({ u: "0000-0000", at: new Date().toISOString() }));
  /* every Place by a test account goes to its fixture (the test surface, P3), so the account has one, as the publish seals it */
  const TF = await import("../stmt/testfix.js");
  await skv.put("u:0000-0000", JSON.stringify({ test: true, wrap: { salt: "pin-wrap" } }));
  await skv.put(TF.fixKey("0000-0000"), JSON.stringify({ v: TF.FIX_VERSION, salt: "pin-wrap", at: "2026-10-18T07:00:00.000Z", env: { iv: "pin-iv" }, claims: [], orders: [], makerBook: { sales: [] } }));
  const tpost = await stmtW.fetch(new Request("https://site.test/orders", { method: "POST", headers: { "content-type": "application/json", "X-Stmt-Session": ttok },
    body: JSON.stringify(Object.assign({}, base, { place: "Taman", rid: "h".repeat(32), pin: await seal(pub, spot, "salt-pin v1") })) }), senv);
  const tj = await tpost.json();
  ok(tpost.status === 200 && !tj.order.pinned && ![...skv.values.keys()].some((k) => k.startsWith("pin:0000-0000:")), "a test account's spot is dropped and never filed: " + tpost.status);
  const dreq = (path) => stmtW.fetch(new Request("https://site.test" + path, { headers: { "X-Stmt-Desk": "desk-key" } }), senv);
  const relay = await dreq("/desk/pins/" + U + "/" + t.pin.id), rj = await relay.json().catch(() => ({}));
  ok(relay.status === 200 && !!rj.pin && rj.pin.ct === sealed.ct && (await dreq("/desk/pins/" + U + "/" + "0".repeat(32))).status === 404
    && (await stmtW.fetch(new Request("https://site.test/desk/pins/" + U + "/" + t.pin.id), senv)).status !== 200,
    "the desk's keyed relay reads the ciphertext as filed, an unknown one is not kept, and nothing reads it without the desk's key");
  /* W1 (one convention on every surface, OpenStreetMap search): their place search, on their session alone, sends
     Photon the words and nothing of the account, and is braked at thirty a minute */
  /* Photon may rest after a failed round (stmt/place.js); no rest from an earlier section here */
  (await import("../stmt/place.js")).placeSearchForget();
  const realFetch = globalThis.fetch, asked = [];
  globalThis.fetch = async (u) => { asked.push(String(u)); return new Response(JSON.stringify({ features: [{ geometry: { coordinates: [101.7402, 3.0811] }, properties: { name: "Taman Ulvar", city: "Kuala Lumpur" } }] }), { status: 200 }); };
  try {
    const nosess = await stmtW.fetch(new Request("https://site.test/place/search", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q: "Taman Ulv" }) }), senv);
    const nAsked = asked.length;
    const found = await post("/place/search", { q: "Taman Ulv" }), fj = await found.json().catch(() => ({}));
    ok(nosess.status !== 200 && nAsked === 0 && found.status === 200 && fj.places && fj.places[0].name === "Taman Ulvar" && asked.length === 1
      && /^https:[/][/]photon[.]komoot[.]io[/]api[/][?]q=Taman%20Ulv&/.test(asked[0]) && !asked[0].includes(U) && !asked[0].includes(tok),
      "W1 their place search answers on their session alone, and Photon is asked the words and nothing of the account: " + JSON.stringify([nosess.status, asked]));
    let last = null;
    for (let i = 0; i < 30; i++) last = await post("/place/search", { q: "Taman Ulv" });
    ok(last.status === 429 && asked.length === 30, "W1 and past thirty a minute an account is told to wait, Photon not asked: " + JSON.stringify([last.status, asked.length]));
  } finally { globalThis.fetch = realFetch; }

  /* 4. THE PAGE: Use my location reads once, Place seals it to the key and sends the envelope; links are read on the phone */
  const { landingPage, LINKS_JS } = await import("../stmt/page.js"), C = await import("../tools/stmt-crypto.mjs"), { JSDOM } = await import("jsdom");
  const html = landingPage("", "np", null, null), script = html.slice(html.lastIndexOf('<script nonce="np">') + 19, html.lastIndexOf("</script>"));
  const p0 = script.indexOf("  function pinPt("), p1 = script.indexOf("  function pinHere(");
  let pinRead = () => "missing";
  try { if (p0 >= 0 && p1 > p0) pinRead = new Function(LINKS_JS + "\n" + script.slice(p0, p1) + "\nreturn pinRead;")(); } catch (e) { pinRead = () => "throws"; }
  const cases = [
    ["https://www.google.com/maps/place/X/@3.1412,101.6865,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d3.1501!4d101.7002", 3.1501, 101.7002],
    ["https://www.google.com/maps?q=3.1412,101.6865", 3.1412, 101.6865],
    ["https://www.google.com/maps/search/?api=1&query=3.1412%2C101.6865", 3.1412, 101.6865],
    ["https://maps.google.com/maps/@3.0738,101.5183,15z", 3.0738, 101.5183],
    ["https://waze.com/ul?ll=3.1412%2C101.6865&navigate=yes", 3.1412, 101.6865],
    ["https://www.waze.com/live-map/directions?to=ll.3.1412%2C101.6865", 3.1412, 101.6865]];
  const bad = cases.filter(([u, a, b]) => { const r = pinRead(u); return !r || Math.abs(r.lat - a) > 1e-6 || Math.abs(r.lng - b) > 1e-6; });
  ok(bad.length === 0, "a Google Maps or Waze link with the point in it is read on the phone, the place's own point before the map's centre: " + JSON.stringify(bad.map((c) => c[0].slice(0, 50))));
  const wz = pinRead("https://waze.com/ul/hw283f2u7q");
  ok(wz && Math.abs(wz.lat - 3.14) < 0.05 && Math.abs(wz.lng - 101.69) < 0.05, "a Waze short link's geohash is read on the phone, no redirect: " + JSON.stringify(wz));
  const short = pinRead("https://maps.app.goo.gl/AbCdEf123");
  ok(short && short.link === "https://maps.app.goo.gl/AbCdEf123" && !("lat" in short), "a short Google link, which only a redirect opens, is kept as the link for the desk");
  /* the page reads with the Desk's own mapsLink, which reads a plain http map link's
     point as it reads an https one; nothing is fetched from a point, so the http case left this list. A short link must still be https. */
  const none = ["https://example.com/maps/@3.1,101.6,15z", "https://www.google.com/maps/place/Somewhere", "Jalan 1", "https://waze.com/ul/h", "http://maps.app.goo.gl/AbCdEf123",
    "https://www.google.com/maps/@3.1,101.6,12z/data=" + "k".repeat(700),
    "Unit 12, 7 Jalan Lirau https://www.google.com/maps/@3.1,101.6,12z"]
    .filter((u) => pinRead(u) !== null);
  ok(none.length === 0, "a link of any other site, a short link not over https, a link with no point in it, or a wide view whose link is too long to go with it or stands beside a typed address, reads as nothing: " + JSON.stringify(none));
  /* what phones share, read as served */
  const shared = [
    ["https://maps.apple.com/?ll=3.0738,101.7255&q=Dropped%20Pin", 3.0738, 101.7255],
    ["https://maps.apple.com/place?coordinate=3.0738,101.7255&name=Marked%20Location", 3.0738, 101.7255],
    ["https://maps.google.com/?q=3.0738,101.7255", 3.0738, 101.7255],
    ["Taman Midah\nhttps://www.google.com/maps?q=3.0738,101.7255", 3.0738, 101.7255],
    ["3.0738, 101.7255", 3.0738, 101.7255]];
  const missed = shared.filter(([u, a, b]) => { const r = pinRead(u); return !r || Math.abs(r.lat - a) > 1e-6 || Math.abs(r.lng - b) > 1e-6; });
  ok(missed.length === 0, "P1 an Apple Maps link, maps.google.com's ?q, a link after the place's name and two figures alone are each read to their point: " + JSON.stringify(missed.map((c) => c[0].slice(0, 40))));
  const ap = pinRead("https://maps.apple/p/AbCdEf.12"), named = pinRead("Kedai Ali https://maps.app.goo.gl/AbCdEf123.");
  ok(ap && ap.link === "https://maps.apple/p/AbCdEf.12" && !("lat" in ap) && named && named.link === "https://maps.app.goo.gl/AbCdEf123",
    "P2 an Apple short link is kept as the link, and a short link after the place's name is read without the words or the full stop: " + JSON.stringify([ap, named]));
  /* Fable's review: Apple's pin before its view, whatever the order of the query, and a long share message is read for its link */
  const order = pinRead("https://maps.apple.com/?sll=3.5,101.5&q=3.0738,101.7255&ll=3.1,101.6");
  const long = pinRead("Our shop is the blue door beside the bakery. ".repeat(16) + "https://www.google.com/maps?q=3.0738,101.7255");
  ok(order && order.lat === 3.1 && order.lng === 101.6 && long && long.lat === 3.0738,
    "P3 an Apple link reads ll before q and the view's sll, and a share of 700 words' worth of text before its link is still read: " + JSON.stringify([order, long]));
  /* P5 (Fable's review): two figures typed are a point of their own kind, so the sheet says so rather than "your link" */
  ok(pinRead("3.0738, 101.7255").src === "pin" && pinRead("https://www.google.com/maps?q=3.0738,101.7255").src === "link", "P5 two figures read as a point, a link as a link");

  const ck = await C.contentKey("test-secret", U);
  const list = { at: "2026-10-10T03:59:00Z", digest: "dp1", week: { label: "5 to 11 Oct 2026", monday: "2026-10-05" }, soon: [],
    products: [{ product: "salt", unit: "unit", basis: "tier", tier: "Gold", sizes: [{ q: 1, price: 100 }] }] };
  const prices = Object.assign({ at: list.at, week: list.week.monday, digest: list.digest }, await C.encryptWith(ck, JSON.stringify(list)));
  /* the phone: a point, else a refusal of its code (1 told no, 2 could not place itself); ua the browser's own words; nogeo a browser with none;
     hold a phone that answers only when the test says (its answers in held, each {ok, no}); fast its 20 s silence cut to 40 ms */
  const drive = async (key, geo, ph = {}) => {
    const posted = [], asked = [], searched = [], held = [];
    const body = { ok: true, wrap: await C.wrapKey(PASS, ck), session: "sess-pin", prices,
      env: await C.encryptWith(ck, JSON.stringify({ statements: [{ issued: "2026-09-01", label: "September", body: "<p>Statement</p>" }] })) };
    const dom = new JSDOM(landingPage(U, "npin", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
      try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
      win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
      if (ph.ua) Object.defineProperty(win.navigator, "userAgent", { configurable: true, value: ph.ua });
      if (ph.platform) { Object.defineProperty(win.navigator, "platform", { configurable: true, value: ph.platform }); Object.defineProperty(win.navigator, "maxTouchPoints", { configurable: true, value: ph.touch || 0 }); }
      if (ph.fast) { const st = win.setTimeout.bind(win); win.setTimeout = (f, ms, ...a) => st(f, ms === 20000 ? 40 : ms, ...a); }
      Object.defineProperty(win.navigator, "geolocation", { configurable: true, value: ph.nogeo ? undefined : { getCurrentPosition(okf, nof, opts) { asked.push(opts);
        if (ph.hold) { held.push({ ok: okf, no: nof }); return; } geo ? okf({ coords: geo }) : nof({ code: ph.code || 1 }); } } });
      win.fetch = async (path, init) => {
        const p = String(path), m = (init && init.method) || "GET";
        const reply = (status, b) => ({ ok: status === 200, status, type: "basic", json: async () => b });
        if (p === "/open") return reply(200, body);
        if (p === "/slip/key") return reply(200, { ok: true, key });
        if (p === "/place/search" && m === "POST") { searched.push(JSON.parse(init.body)); return reply(200, { ok: true, places: [{ name: "Taman Ulvar", where: "Cheras, Kuala Lumpur", lat: 3.0811, lng: 101.7402 }] }); }
        if (p === "/orders" && m === "GET") return reply(200, { ok: true, orders: [] });
        if (p === "/orders" && m === "POST") { const j = JSON.parse(init.body); posted.push(j);
          return reply(200, { ok: true, order: { id: "20261010050000-pppp", product: "salt", qty: j.qty, status: "placed", mode: j.mode, at: "2026-10-10T05:00:00Z", total: j.total, history: [], msgs: [] } }); }
        return reply(404, { ok: false });
      };
    } });
    const w = dom.window, d = w.document;
    d.getElementById("un").value = U; d.getElementById("pw").value = PASS;
    d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
    for (let i = 0; i < 200 && !d.getElementById("oNew"); i++) await new Promise((r) => setTimeout(r, 25));
    return { w, d, posted, asked, searched, held };
  };
  /* a word as the page says it: its {browser} and {dev} filled as this test's page fills them */
  const said = (k, o = {}) => W.EN[k].replace(/[{]browser[}]/g, o.browser || "the browser").replace(/[{]dev[}]/g, o.dev || "computer").replace(/[{]far[}]/g, o.far || "");
  const wait = async (f) => { for (let i = 0; i < 160 && !f(); i++) await new Promise((r) => setTimeout(r, 25)); return f(); };
  /* Add a spot is a name and an address or a point; the place search and its combobox left the Counter, so the checks that drove
     them (P4, P5's figures-still-typed, the key-gated offer) are retired; Use my location and a pasted link remain, as does an address typed with no point */
  const type = (w, d, id, v) => { const x = d.getElementById(id); x.value = v; x.dispatchEvent(new w.Event("input", { bubbles: true })); };
  const A = await drive(pub, { latitude: 3.1412, longitude: 101.6865, accuracy: 12 });
  try {
    const { d, posted, asked } = A;
    await startAt(d);
    d.querySelector('#osheet [data-k="mode:1"]').click(); d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(d);
    ok(!d.getElementById("oPinHere") && (d.getElementById("oGo").getAttribute("aria-disabled") === "true"), "the form itself no longer draws the exact spot; with no spot picked Review waits (Counter Batch C, his answer 4 of 20 Oct 2026)");
    d.getElementById("spAdd").click();
    await wait(() => !!d.getElementById("spName"));
    ok(!!d.getElementById("oPinHere") && !!d.getElementById("spAddr") && !d.getElementById("oPinUrl"), "the Add a spot step offers Use my location and the address field");
    ok(d.getElementById("spUse").disabled, "with neither the name nor an address or point, Use this spot waits");
    d.getElementById("oPinHere").click();
    /* the name comes filled as Home, so the point alone lets Use go */
    ok(await wait(() => !!d.getElementById("oPinOff")) && asked.length === 1 && asked[0].maximumAge === 0 && !d.getElementById("spUse").disabled && d.getElementById("spName").value === "Home",
      "Use my location reads the phone once, fresh; the point stands in for the address, and the name comes filled as Home: " + JSON.stringify(asked));
    type(A.w, d, "spName", "Veloria");
    d.getElementById("spUse").click();
    await wait(() => !d.getElementById("spUse") && !(d.getElementById("oGo").getAttribute("aria-disabled") === "true"));
    d.getElementById("oGo").click();
    ok(d.getElementById("osheet").textContent.includes(W.EN["sh.pinShared"]), "the check says the spot is shared, sealed");
    d.getElementById("oPlace").click();
    ok(await wait(() => posted.length === 1), "Place sends the order");
    const env = posted[0] && posted[0].pin, got = env && typeof env === "object" ? await open(pair.privateKey, env, "salt-pin v1") : null;
    ok(got && got.lat === 3.1412 && got.lng === 101.6865 && got.src === "gps" && got.label === "Veloria" && !JSON.stringify(posted[0]).includes("101.6865") && posted[0].place === "Veloria",
      "and the spot leaves sealed to his key, opened only by it, with nothing of the point in the clear (the order carries the spot's name as its place): " + JSON.stringify(got));
  } finally { await new Promise((r) => setTimeout(r, 80)); A.w.close(); }
  /* an address typed, no point: sealed as {addr, src addr, label}, the address never in the clear */
  const T = await drive(pub, null);
  try {
    const { d, w, posted } = T;
    await startAt(d); d.querySelector('#osheet [data-k="mode:1"]').click(); d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(d);
    d.getElementById("spAdd").click(); await wait(() => !!d.getElementById("spName"));
    type(w, d, "spName", "Shop"); type(w, d, "spAddr", "12 Jalan Contoh, Taman Ulvar");
    d.getElementById("spUse").click();
    await wait(() => !d.getElementById("spUse") && !(d.getElementById("oGo").getAttribute("aria-disabled") === "true"));
    d.getElementById("oGo").click(); d.getElementById("oPlace").click();
    await wait(() => posted.length === 1);
    const env = posted[0] && posted[0].pin, got = env && typeof env === "object" ? await open(pair.privateKey, env, "salt-pin v1") : null;
    ok(got && got.src === "addr" && got.addr === "12 Jalan Contoh, Taman Ulvar" && got.label === "Shop" && !JSON.stringify(posted[0]).includes("Ulvar") && posted[0].place === "Shop",
      "an address typed with no point is sealed as the address with the spot's name, never in the clear: " + JSON.stringify(got));
  } finally { T.w.close(); }
  /* no key filed: a delivery is refused at Place and sends nothing (test/counter-deliver-nokey.mjs holds the words) */
  const B = await drive(null, null);
  try {
    const { d, w, posted } = B;
    await startAt(d); d.querySelector('#osheet [data-k="mode:1"]').click(); d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(d);
    d.getElementById("spAdd").click(); await wait(() => !!d.getElementById("spName"));
    type(w, d, "spName", "Shop"); type(w, d, "spAddr", "12 Jalan Contoh");
    d.getElementById("spUse").click();
    await wait(() => !d.getElementById("spUse") && !(d.getElementById("oGo").getAttribute("aria-disabled") === "true"));
    d.getElementById("oGo").click(); d.getElementById("oPlace").click();
    await new Promise((r) => setTimeout(r, 300));
    ok(posted.length === 0, "with no key filed a delivery's Place sends nothing: " + posted.length);
  } finally { B.w.close(); }
  const D = await drive(pub, null);
  try {
    const { d } = D;
    await startAt(d); d.querySelector('#osheet [data-k="mode:1"]').click(); d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(d);
    d.getElementById("spAdd").click(); await wait(() => !!d.getElementById("spName"));
    await wait(() => !!d.getElementById("oPinHere")); d.getElementById("oPinHere").click();
    /* and says which it was, the way to allow it on this device (the test's page reads as a computer's browser), and the other way in */
    const told = said("sh.pinBlocked") + " " + said("loc.deskTab") + " " + said("sh.pinOrField");
    ok(await wait(() => d.getElementById("spHint")?.textContent === told) && !d.getElementById("oPinOff") && d.getElementById("spUse").disabled,
      "a phone that will not share its location says it is blocked, how to allow it here, and to paste a map link, and Use this spot waits: " + d.getElementById("spHint")?.textContent);
  } finally { D.w.close(); }
  /* a pasted map link is read on the phone to a point, the address field giving way to Your link is ready */
  const E = await drive(pub, null);
  try {
    const { d, w, posted } = E;
    await startAt(d); d.querySelector('#osheet [data-k="mode:1"]').click(); d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(d);
    d.getElementById("spAdd").click(); await wait(() => !!d.getElementById("spName"));
    type(w, d, "spName", "Work"); type(w, d, "spAddr", "https://www.google.com/maps?q=3.0738,101.7255");
    ok(await wait(() => !!d.getElementById("oPinOff")) && !d.getElementById("spAddr"), "a pasted map link is read to a point and the address field gives way to Remove");
    d.getElementById("spUse").click();
    await wait(() => !d.getElementById("spUse") && !(d.getElementById("oGo").getAttribute("aria-disabled") === "true"));
    d.getElementById("oGo").click(); d.getElementById("oPlace").click();
    await wait(() => posted.length === 1);
    const env = posted[0] && posted[0].pin, got = env && typeof env === "object" ? await open(pair.privateKey, env, "salt-pin v1") : null;
    ok(got && got.lat === 3.0738 && got.lng === 101.7255 && got.src === "link" && got.label === "Work", "and Place seals the link's point with the spot's name: " + JSON.stringify(got));
  } finally { E.w.close(); }
  /* Use my location on the delivery itself, one tap,
     standing as this order's spot alone and sealed at Place like any spot; nothing of it is kept on the phone */
  const H = await drive(pub, { latitude: 3.1569, longitude: 101.7123, accuracy: 9 });
  try {
    const { d, w, posted, asked } = H;
    await startAt(d); d.querySelector('#osheet [data-k="mode:1"]').click(); d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(d);
    const here = d.getElementById("spHere"), add = d.getElementById("spAdd");
    ok(!!here && here.textContent === W.EN["sh.pinHere"] && !!add && (here.compareDocumentPosition(add) & w.Node.DOCUMENT_POSITION_FOLLOWING) !== 0
      && d.getElementById("oGo").getAttribute("aria-disabled") === "true",
      "choosing Deliver offers Use my location at once, before Add a spot, and Review waits for a spot");
    here?.click();
    ok(await wait(() => d.getElementById("oGo").getAttribute("aria-disabled") !== "true") && asked.length === 1 && asked[0].maximumAge === 0,
      "one tap reads the phone once, fresh, and lets Review go: " + JSON.stringify(asked));
    const picked = d.querySelector('#osheet input[name="ospot"]:checked'), row = picked && picked.closest(".ospot");
    ok(!!row && row.textContent.includes(W.EN["sp.hereName"]) && row.textContent.includes(W.EN["sp.once"]) && d.getElementById("spHereSay")?.textContent === W.EN["sh.pinOk"]
      && !w.localStorage.getItem("salt-spots:" + U),
      "the point stands as My location, this order only, picked, said ready, and no spot is kept on the phone: " + JSON.stringify([row && row.textContent, w.localStorage.getItem("salt-spots:" + U)]));
    d.getElementById("spHere")?.click();
    await wait(() => asked.length === 2 && d.getElementById("spHere") && !d.getElementById("spHere").disabled);
    ok(d.querySelectorAll('#osheet input[name="ospot"]').length === 1, "a second tap reads it again in its place, never a second row");
    d.getElementById("oGo")?.click(); d.getElementById("oPlace")?.click();
    await wait(() => posted.length === 1);
    const env = posted[0] && posted[0].pin, got = env && typeof env === "object" ? await open(pair.privateKey, env, "salt-pin v1") : null;
    ok(got && got.lat === 3.1569 && got.lng === 101.7123 && got.src === "gps" && got.label === W.EN["sp.hereName"] && !JSON.stringify(posted[0]).includes("101.7123")
      && posted[0].place === W.EN["sp.hereName"],
      "and Place seals the point to his key, nothing of it in the clear: " + JSON.stringify(got));
  } finally { await new Promise((r) => setTimeout(r, 80)); H.w.close(); }
  const N = await drive(pub, null);
  try {
    const { d } = N;
    await startAt(d); d.querySelector('#osheet [data-k="mode:1"]').click(); d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(d);
    d.getElementById("spHere")?.click();
    ok(await wait(() => d.getElementById("spHereSay")?.textContent === said("sh.pinBlocked") + " " + said("loc.deskTab")) && !d.querySelector('#osheet input[name="ospot"]')
      && d.getElementById("oGo").getAttribute("aria-disabled") === "true",
      "a phone that will not share its location says so on the delivery, with the way to allow it, picks nothing, and Review waits: " + d.getElementById("spHereSay")?.textContent);
    /* and the other way in stands under it, the address or a map link typed into a new spot */
    const lk = d.getElementById("spLink");
    ok(!!lk && lk.textContent === W.EN["sh.pinLink"] && !!lk.closest(".ospots") && !d.getElementById("spAdd"),
      "the refusal is never the end: Type the address or a map link stands under it, in Add a spot's place, so one pill opens a new spot: " + [lk && lk.textContent, !!d.getElementById("spAdd")].join());
    lk?.click(); await wait(() => !!d.getElementById("spAddr"));
    ok(!!d.getElementById("spAddr") && !!d.getElementById("spName"), "and opens a new spot whose one field takes the link");
  } finally { N.w.close(); }
  /* The location will be a delivery's compulsory input, so easy to give, not easily missed, never only an error */
  const ANDROID = "Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
  const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
  const R = await drive(pub, { latitude: 3.1569, longitude: 101.7123, accuracy: 9 }, { ua: ANDROID });
  try {
    const { d } = R;
    await startAt(d); d.querySelector('#osheet [data-k="mode:1"]').click(); d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(d);
    const lg = () => d.querySelector("#osheet .ospots > legend"), here = () => d.getElementById("spHere");
    ok(!!lg() && !!lg().querySelector(".amb-chip--warn") && lg().textContent.includes(W.EN["sh.choose"]) && d.getElementById("spNeed")?.textContent === W.EN["sh.whereNeed"],
      "R1 choosing Deliver asks where to as every open question is, Choose one beside it, and says delivery is charged by distance: " + (lg() && lg().textContent));
    ok(!!here() && here().classList.contains("amb-pill") && !here().classList.contains("amb-pill--quiet"),
      "R2 Use my location is the filled way in while no exact spot is picked: " + (here() && here().className));
    here().click();
    await wait(() => d.getElementById("oGo").getAttribute("aria-disabled") !== "true");
    ok(here().classList.contains("amb-pill--quiet") && !lg().querySelector(".amb-chip") && !d.getElementById("spLink") && !d.getElementById("spAddPt"),
      "R3 once its point is picked, the button goes quiet and Choose one leaves: " + [here().className, lg().textContent].join(" | "));
  } finally { await new Promise((r) => setTimeout(r, 80)); R.w.close(); }
  /* each refusal on its own device: told no on an Android tab, and an iPhone that could not place itself */
  const IPHONE_CHROME = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1";
  const RA = await drive(pub, null, { ua: ANDROID }), RI = await drive(pub, null, { ua: IPHONE, code: 2 }), RN = await drive(pub, null, { nogeo: true }), RC = await drive(pub, null, { ua: IPHONE_CHROME });
  try {
    for (const x of [RA, RI, RN, RC]) { await startAt(x.d); x.d.querySelector('#osheet [data-k="mode:1"]').click(); x.d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(x.d); x.d.getElementById("spHere")?.click(); }
    const say = (x) => x.d.getElementById("spHereSay")?.textContent;
    ok(await wait(() => say(RA) === said("sh.pinBlocked") + " " + said("loc.droidTab", { browser: "Chrome", dev: "phone" })) && !!RA.d.getElementById("spLink"),
      "R4 an Android tab told no says it is blocked and how to allow it there, the mark at the left of the address bar, then Chrome's own permission: " + say(RA));
    ok(await wait(() => say(RI) === said("sh.pinLost", { dev: "phone" }) + " " + said("loc.offIos")) && !!RI.d.getElementById("spLink"),
      "R5 an iPhone that could not place itself says so and to step near a window: " + say(RI));
    ok(say(RN) === W.EN["loc.none"] && !!RN.d.getElementById("spLink") && !!RN.d.getElementById("spHere") && !RN.d.getElementById("spHere").disabled,
      "R6 a browser that cannot share a location says so at once and offers the address or a map link: " + say(RN));
    ok(await wait(() => say(RC) === said("sh.pinBlocked") + " " + said("loc.iosOther", { browser: "Chrome" })) && /set Chrome to While Using the App/.test(say(RC)),
      "R9 Chrome on an iPhone told no is sent to Chrome's own line under Location Services, by name: " + say(RC));
  } finally { RA.w.close(); RI.w.close(); RN.w.close(); RC.w.close(); }
  /* a fix rougher than a doorstep (300 m) is kept as the spot and said, on its row and under it, with the switch that makes it exact on this device */
  const RR = await drive(pub, { latitude: 3.1569, longitude: 101.7123, accuracy: 2480 }, { ua: ANDROID }), RM = await drive(pub, { latitude: 3.1569, longitude: 101.7123, accuracy: 420 });
  const RK = await drive(pub, { latitude: 3.1569, longitude: 101.7123, accuracy: 290 });
  try {
    for (const x of [RR, RM, RK]) { await startAt(x.d); x.d.querySelector('#osheet [data-k="mode:1"]').click(); x.d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(x.d); x.d.getElementById("spHere").click(); }
    const { d } = RR, sub = (x) => x.d.querySelector('#osheet input[name="ospot"]:checked')?.closest(".ospot")?.querySelector(".amb-option__sub")?.textContent;
    ok(await wait(() => d.getElementById("spHereSay")?.textContent === said("sh.pinRough", { far: "2.5 km" }) + " " + said("loc.precisePhone", { browser: "Chrome" }))
      && sub(RR) === said("sp.rough", { far: "2.5 km" }) + " \u00b7 " + W.EN["sp.once"]
      && !!d.getElementById("spLink") && d.getElementById("oGo").getAttribute("aria-disabled") !== "true",
      "R7 a rough fix is picked, its row says rough, about 2.5 km, and under it how to turn on Chrome's precise location, with the other way in beside it: " + [d.getElementById("spHereSay")?.textContent, sub(RR)].join(" | "));
    ok(await wait(() => RM.d.getElementById("spHereSay")?.textContent === said("sh.pinRough", { far: "400 m" }) + " " + said("loc.preciseDesk")) && sub(RM) === said("sp.rough", { far: "400 m" }) + " \u00b7 " + W.EN["sp.once"]
      && await wait(() => RK.d.getElementById("spHereSay")?.textContent === W.EN["sh.pinOk"]) && sub(RK) === W.EN["sp.exact"] + " \u00b7 " + W.EN["sp.once"] && !RK.d.getElementById("spLink"),
      "R7b a computer placed to 420 m is rough, said in metres, with a map link as its way to exact; one placed to 290 m is an exact spot: " + [RM.d.getElementById("spHereSay")?.textContent, sub(RM), sub(RK)].join(" | "));
  } finally { await new Promise((r) => setTimeout(r, 80)); RR.w.close(); RM.w.close(); RK.w.close(); }
  /* the editor's own rough point: said rough, with Use my location again beside Remove, the switch to make it exact, and the other way in; kept with its spot, its row saying rough */
  const RE = await drive(pub, { latitude: 3.1569, longitude: 101.7123, accuracy: 2480 }, { ua: ANDROID });
  try {
    const { d } = RE;
    await startAt(d); d.querySelector('#osheet [data-k="mode:1"]').click(); d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(d);
    d.getElementById("spAdd").click(); await wait(() => !!d.getElementById("oPinHere"));
    d.getElementById("oPinHere").click(); await wait(() => !!d.getElementById("oPinOff"));
    const lead = d.querySelector("#osheet .opin .amb-field__hint")?.textContent, hint = d.getElementById("spHint")?.textContent;
    ok(lead === said("sh.pinRough", { far: "2.5 km" }) && !!d.getElementById("oPinHere") && hint === said("loc.precisePhone", { browser: "Chrome" }) + " " + W.EN["sh.pinRoughEd"],
      "R10 a rough point in the editor says so, offers Use my location again beside Remove, and how to make it exact: " + [lead, !!d.getElementById("oPinHere"), hint].join(" | "));
    d.getElementById("spUse").click(); await wait(() => !d.getElementById("spName"));
    const sub = d.querySelector('#osheet input[name="ospot"]:checked')?.closest(".ospot")?.querySelector(".amb-option__sub")?.textContent;
    ok(sub === said("sp.rough", { far: "2.5 km" }), "R10b and the spot kept with it says rough on its row: " + sub);
  } finally { await new Promise((r) => setTimeout(r, 80)); RE.w.close(); }
  /* a saved spot with its address alone says so on its row and under the list, and Use my location stays the filled way in */
  const RS = await drive(pub, null, { ua: ANDROID });
  try {
    const { d, w } = RS;
    w.localStorage.setItem("salt-spots:" + U, JSON.stringify([{ id: "s1", label: "Shop", addr: "12 Jalan Contoh, Taman Ulvar" }]));
    await startAt(d); d.querySelector('#osheet [data-k="mode:1"]').click(); d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(d);
    const sub = d.querySelector("#osheet .ospot .amb-option__sub")?.textContent, here = d.getElementById("spHere");
    ok(sub === "12 Jalan Contoh, Taman Ulvar \u00b7 " + W.EN["sp.noPt"] && d.getElementById("spAddPt")?.textContent === W.EN["sp.addPt"]
      && !!here && here.classList.contains("amb-pill--quiet") && d.getElementById("oGo").getAttribute("aria-disabled") !== "true",
      "R8 a spot with its address alone says address only and how to make it exact, and Use my location goes quiet, Review the one filled control: " + [sub, d.getElementById("spAddPt")?.textContent].join(" | "));
  } finally { RS.w.close(); }
  /* Fable's review: the phone may answer up to 20 s after the tap, so the answer lands only where it was asked: never as the point of a spot's
     editor opened meanwhile (it would be kept on the phone with that spot), and never on another sheet opened since */
  const L = await drive(pub, null);
  try {
    const { d, w } = L;
    let yes = null;
    Object.defineProperty(w.navigator, "geolocation", { configurable: true, value: { getCurrentPosition(okf) { yes = okf; } } });
    const answer = () => { const f = yes; yes = null; if (f) f({ coords: { latitude: 3.1569, longitude: 101.7123, accuracy: 9 } }); };
    await startAt(d); d.querySelector('#osheet [data-k="mode:1"]').click(); d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(d);
    d.getElementById("spHere")?.click();
    d.getElementById("spAdd")?.click(); await wait(() => !!d.getElementById("spName"));
    answer(); await new Promise((r) => setTimeout(r, 30));
    ok(!!d.getElementById("spName") && !d.getElementById("oPinOff") && !d.getElementById("osheet").textContent.includes(W.EN["sh.pinOk"]),
      "an answer that comes while a spot's editor is open sets no point there: " + !!d.getElementById("oPinOff"));
    await startAt(d); d.querySelector('#osheet [data-k="mode:1"]').click(); d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(d);
    d.getElementById("spHere")?.click();
    await startAt(d); d.querySelector('#osheet [data-k="mode:1"]').click(); d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(d);
    answer(); await new Promise((r) => setTimeout(r, 30));
    ok(!d.querySelector('#osheet input[name="ospot"]') && !d.getElementById("spHereSay") && d.getElementById("spHere") && !d.getElementById("spHere").disabled
      && d.getElementById("oGo").getAttribute("aria-disabled") === "true",
      "an answer asked on a sheet since closed picks nothing on the new one: " + [!!d.querySelector('#osheet input[name="ospot"]'), d.getElementById("spHereSay")?.textContent].join());
  } finally { L.w.close(); }
  /* the editor's own read lands only in the editor that asked. Asked in Add a spot, the editor left by Back, the
     saved Shop's editor opened: the late answer sets no point in Shop's, and its button is not left waiting; nor on the delivery once back there */
  const LE = await drive(pub, null, { hold: true });
  try {
    const { d, w, held } = LE;
    w.localStorage.setItem("salt-spots:" + U, JSON.stringify([{ id: "s1", label: "Shop", addr: "12 Jalan Contoh, Taman Ulvar" }]));
    await startAt(d); d.querySelector('#osheet [data-k="mode:1"]').click(); d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(d);
    d.getElementById("spAdd").click(); await wait(() => !!d.getElementById("oPinHere"));
    d.getElementById("oPinHere").click(); await wait(() => held.length === 1);
    d.querySelector('#osheet [data-k="back"]').click(); await wait(() => !!d.querySelector('#osheet [data-k="spotedit:0"]'));
    d.querySelector('#osheet [data-k="spotedit:0"]').click(); await wait(() => !!d.getElementById("spName"));
    held[0].ok({ coords: { latitude: 3.1569, longitude: 101.7123, accuracy: 9 } }); await new Promise((r) => setTimeout(r, 30));
    ok(!d.getElementById("oPinOff") && !!d.getElementById("spAddr") && d.getElementById("spAddr").value === "12 Jalan Contoh, Taman Ulvar" && !!d.getElementById("oPinHere") && !d.getElementById("oPinHere").disabled,
      "H3 an answer asked in one spot's editor sets no point in another opened since, and leaves its Use my location free: " + [!!d.getElementById("oPinOff"), d.getElementById("oPinHere")?.disabled].join());
    d.querySelector('#osheet [data-k="back"]').click(); await wait(() => !!d.querySelector('#osheet .ospot'));
    const sub = d.querySelector('#osheet .ospot .amb-option__sub')?.textContent;
    ok(sub === "12 Jalan Contoh, Taman Ulvar \u00b7 " + W.EN["sp.noPt"] && !d.getElementById("spHereSay"),
      "H3b and back on the delivery the picked spot is still its address alone: " + sub);
    /* the delivery's read let go when a spot's editor opens: a refusal said before it does not stand under the spot made there (the review's M4) */
    d.getElementById("spHere").click(); await wait(() => held.length === 2);
    held[1]?.no({ code: 1 }); await wait(() => !!d.getElementById("spLink"));
    d.getElementById("spLink")?.click(); await wait(() => !!d.getElementById("spAddr"));
    if (d.getElementById("spAddr")) { type(w, d, "spName", "Work"); type(w, d, "spAddr", "https://www.google.com/maps?q=3.0738,101.7255"); }
    await wait(() => !!d.getElementById("spUse") && !d.getElementById("spUse").disabled); d.getElementById("spUse")?.click();
    await wait(() => !d.getElementById("spName"));
    ok(!d.getElementById("spHereSay") && !d.getElementById("spLink") && d.querySelector('#osheet input[name="ospot"]:checked')?.closest(".ospot")?.textContent.includes("Work"),
      "M4 a refusal said on the delivery is gone once a spot is made in its place: " + d.getElementById("spHereSay")?.textContent);
  } finally { LE.w.close(); }
  /* and an answer that comes once they are on the check (a spot was already picked, then Review) changes nothing there: the spot they checked is sealed */
  const LC = await drive(pub, null, { hold: true });
  try {
    const { d, w, held, posted } = LC;
    w.localStorage.setItem("salt-spots:" + U, JSON.stringify([{ id: "s1", label: "Shop", addr: "12 Jalan Contoh, Taman Ulvar" }]));
    await startAt(d); d.querySelector('#osheet [data-k="mode:1"]').click(); d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(d);
    d.getElementById("spHere").click(); await wait(() => held.length === 1);
    d.getElementById("oGo").click(); await wait(() => !!d.getElementById("oPlace"));
    held[0].ok({ coords: { latitude: 3.1569, longitude: 101.7123, accuracy: 9 } }); await new Promise((r) => setTimeout(r, 30));
    d.querySelector('#osheet [data-k="back"]')?.click(); await wait(() => !!d.querySelector('#osheet .ospot'));
    const picked = d.querySelector('#osheet input[name="ospot"]:checked')?.closest(".ospot")?.querySelector(".amb-option__title")?.textContent;
    d.getElementById("oGo")?.click(); await wait(() => !!d.getElementById("oPlace"));
    d.getElementById("oPlace")?.click(); await wait(() => posted.length === 1);
    const env = posted[0] && posted[0].pin, got = env && typeof env === "object" ? await open(pair.privateKey, env, "salt-pin v1") : null;
    ok(picked === "Shop" && !!got && got.src === "addr" && got.label === "Shop" && posted[0].place === "Shop",
      "L3 an answer that comes on the check changes nothing: back on the delivery Shop is still picked, and it is the spot sealed: " + JSON.stringify([picked, got]));
  } finally { await new Promise((r) => setTimeout(r, 80)); LC.w.close(); }
  /* the review's M6: twenty seconds with no answer (the phone's question most likely still open) says to tap Allow and offers the other way in;
     the Allow tapped late still fills the spot in */
  const LW = await drive(pub, null, { hold: true, fast: true });
  try {
    const { d, held } = LW;
    await startAt(d); d.querySelector('#osheet [data-k="mode:1"]').click(); d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(d);
    d.getElementById("spHere").click();
    ok(await wait(() => d.getElementById("spHereSay")?.textContent === said("sh.pinNoAnswer")) && !!d.getElementById("spLink") && !d.getElementById("spHere").disabled
      && d.getElementById("oGo").getAttribute("aria-disabled") === "true",
      "W1 no answer in 20 s says to tap Allow, offers the address or a map link, and Use my location is free again: " + d.getElementById("spHereSay")?.textContent);
    held[0].ok({ coords: { latitude: 3.1569, longitude: 101.7123, accuracy: 9 } });
    ok(await wait(() => d.getElementById("spHereSay")?.textContent === W.EN["sh.pinOk"]) && !!d.querySelector('#osheet input[name="ospot"]:checked') && !d.getElementById("spLink")
      && d.getElementById("oGo").getAttribute("aria-disabled") !== "true",
      "W2 and the Allow tapped late fills the spot in: " + d.getElementById("spHereSay")?.textContent);
  } finally { await new Promise((r) => setTimeout(r, 80)); LW.w.close(); }
  /* In a spot's editor a read still on its way is let go by Remove, and by what they type or paste (H1), and a
     refusal after a rough point points at Remove, since no field is drawn while the point stands */
  const exact = { coords: { latitude: 3.1569, longitude: 101.7123, accuracy: 9 } };
  const LR = await drive(pub, null, { hold: true });
  try {
    const { d, w, held } = LR;
    const tap = (id) => d.getElementById(id)?.click(), typeIn = (id, v) => { if (d.getElementById(id)) type(w, d, id, v); };
    await startAt(d); d.querySelector('#osheet [data-k="mode:1"]').click(); d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(d);
    tap("spAdd"); await wait(() => !!d.getElementById("oPinHere"));
    tap("oPinHere"); await wait(() => held.length === 1);
    held[0]?.ok({ coords: { latitude: 3.1569, longitude: 101.7123, accuracy: 2480 } }); await wait(() => !!d.getElementById("oPinOff"));
    tap("oPinHere"); await wait(() => held.length === 2);
    held[1]?.no({ code: 2 }); await wait(() => d.getElementById("spHint")?.textContent !== W.EN["sh.pinWait"]);
    const hint = d.getElementById("spHint")?.textContent;
    ok(hint === said("loc.offDesk") + " " + W.EN["sh.pinRoughEd"] && !d.getElementById("spAddr") && !!d.getElementById("oPinOff"),
      "R11 a refusal after a rough point points at Remove, the one way to the field, and the point stands: " + hint);
    tap("oPinHere"); await wait(() => held.length === 3);
    tap("oPinOff"); await wait(() => !!d.getElementById("spAddr"));
    held[2]?.ok(exact); await new Promise((r) => setTimeout(r, 30));
    ok(!!d.getElementById("spAddr") && !d.getElementById("oPinOff") && !!d.getElementById("oPinHere") && !d.getElementById("oPinHere").disabled,
      "R12 a read asked again, then Remove: the late answer sets no point, and Use my location is free: " + [!!d.getElementById("oPinOff"), d.getElementById("oPinHere")?.disabled].join());
    tap("oPinHere"); await wait(() => held.length === 4);
    typeIn("spAddr", "https://www.google.com/maps?q=3.0738,101.7255"); await wait(() => !!d.getElementById("oPinOff"));
    held[3]?.ok(exact); await new Promise((r) => setTimeout(r, 30));
    const lead = d.querySelector("#osheet .opin .amb-field__hint")?.textContent;
    ok(lead === W.EN["sh.pinOkLink"], "H1 a map link pasted while the location was still being read stands: the late answer does not replace it: " + lead);
    tap("oPinOff"); await wait(() => !!d.getElementById("spAddr"));
    tap("oPinHere"); await wait(() => held.length === 5);
    typeIn("spAddr", "12 Jalan Contoh");
    const free = !!d.getElementById("oPinHere") && !d.getElementById("oPinHere").disabled && d.getElementById("spHint")?.textContent === W.EN["sh.pinHint"];
    held[4]?.ok(exact); await new Promise((r) => setTimeout(r, 30));
    ok(free && d.getElementById("spAddr")?.value === "12 Jalan Contoh" && !d.getElementById("oPinOff"),
      "H1b an address typed while it was being read frees Use my location, and the late answer leaves the address: " + [free, d.getElementById("spAddr")?.value, !!d.getElementById("oPinOff")].join());
  } finally { await new Promise((r) => setTimeout(r, 80)); LR.w.close(); }
  /* on the delivery: a read let go when Add a spot opens, so Back does not bring it back; and one let go on the check once its 20 s pass there, so
     an Allow tapped after Change never replaces the spot they picked (the second review's M) */
  const LB = await drive(pub, null, { hold: true });
  try {
    const { d, held } = LB;
    await startAt(d); d.querySelector('#osheet [data-k="mode:1"]').click(); d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(d);
    d.getElementById("spHere").click(); await wait(() => held.length === 1);
    d.getElementById("spAdd").click(); await wait(() => !!d.getElementById("spName"));
    d.querySelector('#osheet [data-k="back"]').click(); await wait(() => !!d.getElementById("spHere"));
    held[0].ok(exact); await new Promise((r) => setTimeout(r, 30));
    ok(!d.querySelector('#osheet input[name="ospot"]:checked') && !d.getElementById("spHere").disabled && !d.getElementById("spHereSay"),
      "B1 a read asked on the delivery, then Add a spot and Back: the late answer picks nothing: " + [!!d.querySelector('#osheet input[name="ospot"]:checked'), d.getElementById("spHereSay")?.textContent].join());
  } finally { await new Promise((r) => setTimeout(r, 80)); LB.w.close(); }
  const LF = await drive(pub, null, { hold: true, fast: true });
  try {
    const { d, w, held } = LF;
    w.localStorage.setItem("salt-spots:" + U, JSON.stringify([{ id: "s1", label: "Shop", addr: "12 Jalan Contoh, Taman Ulvar" }]));
    await startAt(d); d.querySelector('#osheet [data-k="mode:1"]').click(); d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(d);
    d.getElementById("spHere").click(); await wait(() => held.length === 1);
    d.getElementById("oGo").click(); await wait(() => !!d.getElementById("oPlace"));
    await new Promise((r) => setTimeout(r, 120));
    d.querySelector('#osheet [data-k="back"]')?.click(); await wait(() => !!d.querySelector('#osheet .ospot'));
    held[0].ok(exact); await new Promise((r) => setTimeout(r, 30));
    const picked = d.querySelector('#osheet input[name="ospot"]:checked')?.closest(".ospot")?.querySelector(".amb-option__title")?.textContent;
    ok(picked === "Shop" && !d.getElementById("spHereSay"), "L3b twenty seconds passed on the check, then Change, then the Allow: Shop is still picked: " + [picked, d.getElementById("spHereSay")?.textContent].join());
  } finally { await new Promise((r) => setTimeout(r, 80)); LF.w.close(); }
  /* the device a line names is the engine's reading that chose the line: a Galaxy tablet asking for the desktop site is told its tablet's steps */
  const LT = await drive(pub, null, { ua: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Safari/537.36", platform: "Linux aarch64", touch: 10 });
  try {
    const { d } = LT;
    await startAt(d); d.querySelector('#osheet [data-k="mode:1"]').click(); d.querySelector('#osheet [data-k="win:0"]')?.click(); leaveAt(d);
    d.getElementById("spHere").click();
    const want = said("sh.pinBlocked") + " " + said("loc.droidSamsung", { dev: "tablet" });
    ok(await wait(() => d.getElementById("spHereSay")?.textContent === want), "T1 a Galaxy tablet asking for the desktop site is told its tablet's steps: " + d.getElementById("spHereSay")?.textContent);
  } finally { await new Promise((r) => setTimeout(r, 80)); LT.w.close(); }
}
