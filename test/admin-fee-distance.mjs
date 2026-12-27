/* test/admin-fee-distance.mjs: SALT ADMIN, CHARGE BY DISTANCE ON THE AGREE STEP ("the delivery cost, will be using my
 * location, with a button on the Agree step"). What is proved here, each check red under its own mutation
 * (test/admin-fee-distance.mutations.json), with invented codes and places only (rule 2):
 *   1  Salt Admin's review read passes the Desk's rate on only whole (deliveryRate); that the Desk's read carries RULES.delivery's rate is in
 *      test/admin-trips.mjs, beside the road factor
 *   2  locked, the button asks for the unlock and fills nothing
 *   3  unlocked, with no location from the phone, it measures from his filed base to their filed place by road (times 1.3), there and back at
 *      2 a km, to 0.50: Other is chosen and holds the figure, the line says the distance and the rate and no point, the figures are read
 *      with that charge, and nothing else is sent
 *   4  with the phone's location, asked once and fresh, it measures from there
 *   5  a refusal from the phone, or no answer in 20 s, measures from the base
 *   6  a charge chosen by hand, or a figure typed, takes the line away
 *   7  with no rate read it says so and fills nothing; on a collection it is not drawn
 *   8  a delivery with their shared spot measures to that spot once it is opened here; a spot not opened, or an address with no point, fills nothing
 *      and says what is missing; with no filed place, their area, said as about
 *   9  (Fable's review) a late answer from the phone writes nothing over a charge chosen meanwhile, and lands on the card drawn again meanwhile
 *      through its own controls; a fix rougher than a kilometre, or at nought and nought, measures from the base; a line measured to an address
 *      since changed says so; the minimum and the cap hold
 * Drawn by the maker harness (test/maker-act.mjs). */
import { webcrypto } from "node:crypto";
import GEO from "../engine/geo.mjs";
import DEVICE from "../engine/device.mjs";
import { deliveryRate } from "../stmt/maker.js";
import { richOwnerPage, byAct, slipFixture } from "./maker-act.mjs";

const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const J = JSON.stringify;
const RATE = { rmPerKm: 2, trips: 2, roundTo: 0.5, minRm: 0, maxRm: null };
/* the harness's invented places (test/maker-act.mjs slipFixture): his base and CX1-ZED's filed place, a tenth of a degree apart at 3.1 N */
const BASE = { lat: 3.1, lng: 101.6 }, THEIRS = { lat: 3.1, lng: 101.7 }, HERE = { lat: 3.1, lng: 101.5 };
const fee = (from, to = THEIRS) => Math.round(GEO.haversineKm(from, to) * 1.3 * 2 * 2 / 0.5) * 0.5;
const SPOT = { lat: 3.15, lng: 101.71 }, IDP = "a".repeat(32), IDA = "b".repeat(32), IDN = "c".repeat(32), IDR = "d".repeat(32);
const b64 = (v) => Buffer.from(v).toString("base64");
/* a spot sealed as their phone seals it (stmt/page.js pinSeal), as test/admin-ac-spot.mjs does: ECDH with his public half, HKDF under 'salt-pin v1', AES-GCM */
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
  ok(J(deliveryRate({ ...RATE, extra: "x" })) === J(RATE) && J(deliveryRate({ ...RATE, maxRm: 80 })) === J({ ...RATE, maxRm: 80 }),
    "the review read passes the rate on, its five figures and nothing else, a cap included: " + J(deliveryRate({ ...RATE, extra: "x" })));
  const bad = [null, "2", { ...RATE, rmPerKm: 0 }, { ...RATE, rmPerKm: "2" }, { ...RATE, trips: 0 }, { ...RATE, trips: 1.5 }, { ...RATE, roundTo: 0 },
    { ...RATE, minRm: -1 }, { ...RATE, maxRm: undefined }, { ...RATE, minRm: 10, maxRm: 5 }, { ...RATE, rmPerKm: Infinity }];
  ok(bad.every((x) => deliveryRate(x) === null), "a rate not whole is passed on as none, never guessed: " + J(bad.map((x) => deliveryRate(x))));

  const base = { u: "abcd-efgh", product: "salt", msgs: [], history: [], payments: [], paid: 0, qty: 1, total: 100, at: "2026-10-10T02:00:00.000Z" };
  const fix = await slipFixture();
  const sealed = { [IDP]: await pinSeal(fix.pub, { lat: SPOT.lat, lng: SPOT.lng, label: "Back door" }), [IDA]: await pinSeal(fix.pub, { addr: "12 Jalan Lirau", src: "addr", label: "Home" }),
    [IDR]: await pinSeal(fix.pub, { lat: SPOT.lat, lng: SPOT.lng, acc: 2480, src: "gps", label: "My location" }) };
  const dl = { ...base, status: "placed", mode: "deliver", place: "Pudu", delivery: 0 };
  const extra = [{ ...dl, id: "ord-f1" }, { ...base, id: "ord-f2", status: "placed", mode: "collect", delivery: 0 },
    { ...dl, id: "ord-f3", pin: IDP }, { ...dl, id: "ord-f4", pin: IDA }, { ...dl, id: "ord-f5", pin: IDN }, { ...dl, id: "ord-f6", pin: IDR }];
  const draw = async (rate) => {
    const p = await richOwnerPage({ pageWork, slip: true, probe: true, review: (j) => ({ ...j, roadFactor: 1.3, deliveryFee: rate, orders: (j.orders || []).concat(extra) }),
      extra: (route) => { const m = /^\/all\/maker\/pins\/[^/]+\/([0-9a-f]{32})$/.exec(route); return m ? (sealed[m[1]] ? { ok: true, pin: sealed[m[1]] } : { refuse: "That spot is not kept." }) : undefined; } });
    await p.work.quiet();
    return p;
  };
  /* the phone, as it answers: a point, a refusal, or nothing at all; asks counts every ask and opts keeps the last one's options */
  const phone = (p, ans) => {
    const g = { asks: 0, opts: null };
    Object.defineProperty(p.w.navigator, "geolocation", { configurable: true, value: ans === undefined ? undefined : { getCurrentPosition(yes, no, opts) {
      g.asks++; g.opts = opts;
      if (ans === "silent") return;
      if (ans === "hold") { g.yes = yes; return; }
      Promise.resolve().then(() => (ans ? yes({ coords: { latitude: ans.lat, longitude: ans.lng, accuracy: ans.acc == null ? 12 : ans.acc } }) : no({ code: 1, message: "User denied" })));
    } } });
    return g;
  };

  let p = await draw(RATE);
  try {
    const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); };
    await click(byAct(d, "nav.orders")); await click(byAct(d, "part.orders.todo")); await click(byAct(d, "order.open", "ord-f1"));
    const card = () => p.card("ord-f1"), btn = () => byAct(card(), "order.fee-distance", "ord-f1"), line = () => t(card() && card().querySelector("[data-fee-distance]"));
    const sel = () => byAct(card(), "order.fee"), other = () => byAct(card(), "order.fee-other-amount");
    const reads = () => p.posts.filter((x) => /\/orders\/ord-f1\/preview$/.test(x.route)), last = () => (reads().at(-1) || { body: {} }).body || {};
    ok(!!btn() && !btn().closest("[hidden]") && t(btn()) === "Charge by distance", "a delivery's Agree step draws Charge by distance beside the charge: " + t(btn()));

    /* 2 */
    phone(p, undefined);
    await click(btn());
    ok(line() === "Unlock to open their spot, then tap again." && !d.getElementById("vaultSheet").hidden && sel().value === "" && other().closest("label").hidden,
      "locked, it asks for the unlock and fills nothing: " + J({ line: line(), sheet: !d.getElementById("vaultSheet").hidden, sel: sel().value }));
    const f = byAct(d, "vault.passphrase"); if (f) f.value = p.slipPass; await click(byAct(d, "vault.open"));

    /* 3 */
    const before = p.posts.length;
    await click(btn());
    const want = fee(BASE), km = (GEO.haversineKm(BASE, THEIRS) * 1.3).toFixed(1);
    ok(want === 57.5 && sel().value === "other" && other().value === "57.5" && !other().closest("label").hidden,
      "with no location from the phone, his base to their filed place by road, there and back at 2 a km, to 0.50, fills Other: " + J({ want, sel: sel().value, other: other().value }));
    ok(line() === "57.50: " + km + " km by road from your base to their filed place, there and back at 2.00 a km.",
      "the line says the figure, the distance, from where to where and the rate: " + line());
    ok(!/3\.1|101\.[567]/.test(line()), "no point is said: " + line());
    ok(!/3\.1|101\.[567]/.test(J(p.posts.slice(before))), "no point is sent: " + J(p.posts.slice(before)));
    const sent = p.posts.slice(before);
    ok(sent.length === 1 && reads().length > 0 && last().delivery === 57.5 && last().mode === "deliver",
      "the figures are read with that charge, and nothing else is sent until Agree: " + J(sent.map((x) => [x.route, x.body && x.body.delivery])));

    /* 4 */
    let g = phone(p, HERE);
    await click(btn());
    ok(g.asks === 1 && g.opts && g.opts.maximumAge === 0 && g.opts.enableHighAccuracy === true,
      "the phone is asked once, fresh: " + J(g));
    ok(fee(HERE) === 115.5 && other().value === "115.5" && /^115\.50: 28\.9 km by road from where you are to their filed place, there and back/.test(line())
      && last().delivery === 115.5,
      "with the phone's location it measures from there, and the figures read that charge: " + J({ other: other().value, line: line() }));

    /* 5 */
    g = phone(p, null);
    await click(btn());
    /* and says the phone told this page no, with this device's own way to allow it (the test's page reads as a computer's browser) */
    const allowHere = DEVICE.LOCATE.deskTab.replace(/[{]browser[}]/g, "the browser");
    ok(g.asks === 1 && other().value === "57.5" && line() === "57.50: " + km + " km by road from your base (your phone did not share its location) to their filed place, there and back at 2.00 a km."
      + " To measure from where you are: " + allowHere,
      "a refusal from the phone measures from his base, says so, and says how to allow it on this device: " + line());
    p.w.__owner("window.__base=makerVault.places._base; delete makerVault.places._base; 1");
    phone(p, null); await click(btn());
    ok(line() === "Your phone did not share its location and no base is filed. Choose the charge. To measure from where you are: " + allowHere && other().value === "57.5",
      "with no base filed either, it fills nothing and says how to allow the location: " + line());
    p.w.__owner("makerVault.places._base=window.__base; 1");
    g = phone(p, "silent");
    await click(btn());
    ok(btn().disabled && line() === "Reading your location.", "while the phone has not answered, the button waits and says so: " + line());
    const guard = p.timers.filter((x) => x.ms === 20000 && !x.off).at(-1);
    if (guard) guard.f();
    await p.work.quiet();
    ok(!!guard && !btn().disabled && other().value === "57.5" && line() === "57.50: " + km + " km by road from your base (your phone gave no answer in 20 seconds) to their filed place, there and back at 2.00 a km.",
      "no answer in 20 s measures from his base and says the phone gave no answer: " + line());

    /* 9: rough and nought */
    phone(p, { ...HERE, acc: 5000 }); await click(btn());
    ok(other().value === "57.5" && line() === "57.50: " + km + " km by road from your base (your phone placed you only roughly) to their filed place, there and back at 2.00 a km.",
      "a fix rougher than a kilometre measures from his base and says why: " + line());
    phone(p, { lat: 0, lng: 0 }); await click(btn());
    ok(other().value === "57.5" && /from your base to their filed place/.test(line()), "a fix at nought and nought measures from his base: " + line());

    /* 6 */
    ok(line() !== "", "the line stands before a hand change");
    const typed = other(); typed.value = "40"; typed.dispatchEvent(new p.w.Event("input", { bubbles: true }));
    ok(line() === "", "a figure typed takes the line away: " + line());
    phone(p, HERE); await click(btn());
    const s = sel(); s.value = "15"; s.dispatchEvent(new p.w.Event("change", { bubbles: true })); await p.work.quiet();
    ok(line() === "" && other().closest("label").hidden, "a charge chosen by hand takes the line away: " + line());

    /* 9: a late answer */
    let held = phone(p, "hold"); await click(btn());
    const s2 = sel(); s2.value = "10"; s2.dispatchEvent(new p.w.Event("change", { bubbles: true })); await p.work.quiet();
    held.yes?.({ coords: { latitude: HERE.lat, longitude: HERE.lng, accuracy: 12 } }); await p.work.quiet();
    ok(sel().value === "10" && other().closest("label").hidden && line() === "" && last().delivery === 10,
      "a charge chosen while the phone was answering stands, and the late answer writes nothing: " + J({ sel: sel().value, other: other().value, line: line() }));
    held = phone(p, "hold"); await click(btn());
    const first = card();
    await click(byAct(d, "part.orders.open")); await click(byAct(d, "part.orders.todo")); await click(byAct(d, "order.open", "ord-f1"));
    held.yes?.({ coords: { latitude: HERE.lat, longitude: HERE.lng, accuracy: 12 } }); await p.work.quiet();
    ok(card() !== first && !first.isConnected && sel().value === "other" && other().value === "115.5" && /^115\.50: /.test(line()) && last().delivery === 115.5 && !btn().disabled,
      "an answer that comes after the card is drawn again lands on the card on the page, and its figures read that charge: " + J({ redrawn: card() !== first, sel: sel().value, other: other().value, line: line() }));
    /* the address it measured to changes (an amended order): the line says so */
    p.w.__owner("makerData.orders.filter(function(o){ return o.id==='ord-f1'; })[0].place='Elsewhere'");
    await click(byAct(d, "part.orders.open")); await click(byAct(d, "part.orders.todo")); await click(byAct(d, "order.open", "ord-f1"));
    ok(line() === "Their address changed since this charge was measured. Tap again to measure it.", "a line measured to an address since changed says so: " + line());
    /* the minimum and the cap */
    const clamp = (r) => p.w.__owner("feeByKm(14.43," + J({ ...RATE, ...r }) + ")");
    ok(clamp({}) === 57.5 && clamp({ minRm: 60 }) === 60 && clamp({ maxRm: 50 }) === 50, "the minimum and the cap hold: " + J([clamp({}), clamp({ minRm: 60 }), clamp({ maxRm: 50 })]));
    /* their area, when no place is filed */
    p.w.__owner("window.__keep=makerVault.places['CX1-ZED']; delete makerVault.places['CX1-ZED']; makerPlaced['CX1-ZED']=[3.2,101.7,'Qelvor']; 1");
    phone(p, undefined); await click(btn());
    const wantArea = fee(BASE, { lat: 3.2, lng: 101.7 }), areaKm = Math.round(GEO.haversineKm(BASE, { lat: 3.2, lng: 101.7 }) * 1.3);
    ok(other().value === String(wantArea) && line() === wantArea.toFixed(2) + ": about " + areaKm + " km by road from your base to their area, there and back at 2.00 a km.",
      "with no place filed, their area, said as about: " + line());
    p.w.__owner("makerVault.places['CX1-ZED']=window.__keep; 1");

    /* 8 */
    const charge = async (id) => {
      await click(byAct(d, "order.open", id)); await p.work.quiet();
      const c = p.card(id); phone(p, undefined); await click(byAct(c, "order.fee-distance", id));
      return { line: t(c.querySelector("[data-fee-distance]")), sel: byAct(c, "order.fee").value, other: byAct(c, "order.fee-other-amount").value };
    };
    const sp = await charge("ord-f3"), wantSpot = fee(BASE, SPOT);
    ok(sp.sel === "other" && sp.other === String(wantSpot) && new RegExp("^" + wantSpot.toFixed(2).replace(".", "\\.") + ": [0-9.]+ km by road from your base to their spot, there and back").test(sp.line),
      "a delivery with their shared spot measures to that spot, opened here: " + J({ wantSpot, ...sp }));
    /* a spot their phone placed only roughly says so in his line, with how rough */
    const rs = await charge("ord-f6");
    ok(rs.sel === "other" && / km by road from your base to their spot [(]their phone placed it only roughly, within about 2[.]5 km[)], there and back/.test(rs.line),
      "a spot their phone placed only roughly says so, within about 2.5 km: " + J(rs));
    /* and its Delivery address says so too, and offers no File as their place, where every later order would
       measure to it as their door; an exact spot of theirs still offers it */
    const rc = p.card("ord-f6"), rnote = t(rc && rc.querySelector(".adspot__note"));
    ok(/^Their phone placed this only roughly, within about 2[.]5 km[.] Ask them for a map link before filing it as their place[.]/.test(rnote) && !!rc && !byAct(rc, "spot.file"),
      "a rough spot's Delivery address says it is rough and offers no File as their place: " + rnote);
    await click(byAct(d, "order.open", "ord-f3")); await p.work.quiet();
    const xc = p.card("ord-f3");
    ok(!!xc && !!byAct(xc, "spot.file") && !/roughly/.test(t(xc.querySelector(".adspot__note"))), "an exact spot of theirs still offers File as their place: " + t(xc && xc.querySelector(".adspot__note")));
    const ad = await charge("ord-f4");
    ok(ad.sel === "" && ad.line === "Their address has no point yet: place it under Delivery address, then tap again.", "an address with no point fills nothing and says to place it: " + J(ad));
    const nk = await charge("ord-f5");
    ok(nk.sel === "" && /^Their delivery address has not opened here yet/.test(nk.line), "a spot not opened fills nothing and says so, never measuring to another place: " + J(nk));
  } finally { p.w.close(); }

  /* 7 */
  p = await draw(null);
  try {
    const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); };
    await click(byAct(d, "nav.orders")); await click(byAct(d, "part.orders.todo")); await click(byAct(d, "order.open", "ord-f1"));
    await click(byAct(d, "vault.unlock") || byAct(d, "vault.unlock", "spot:ord-f1"));
    const f = byAct(d, "vault.passphrase"); if (f) f.value = p.slipPass; await click(byAct(d, "vault.open"));
    const c = p.card("ord-f1");
    await click(byAct(c, "order.fee-distance", "ord-f1"));
    ok(t(c.querySelector("[data-fee-distance]")) === "The rate did not come with the Desk’s read. Choose the charge." && byAct(c, "order.fee").value === "",
      "with no rate read it says so and fills nothing: " + t(c.querySelector("[data-fee-distance]")));
    const way = byAct(c, "order.mode"); way.value = "collect"; way.dispatchEvent(new p.w.Event("change", { bubbles: true })); await p.work.quiet();
    ok(!!byAct(c, "order.fee-distance", "ord-f1").closest("[hidden]"), "a delivery turned to a collection hides it");
    await click(byAct(d, "order.open", "ord-f2"));
    const c2 = p.card("ord-f2"), b2 = c2 && byAct(c2, "order.fee-distance", "ord-f2");
    ok(!!c2 && (!b2 || !!b2.closest("[hidden]")), "a collection draws it hidden or not at all");
  } finally { p.w.close(); }
}
