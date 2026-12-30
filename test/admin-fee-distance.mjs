/* test/admin-fee-distance.mjs: SALT ADMIN, CHARGE BY DISTANCE ON THE AGREE STEP ("the delivery cost, will be using my
 * location, with a button on the Agree step"). What is proved here, each check red under its own mutation
 * (test/admin-fee-distance.mutations.json), with invented codes and places only (rule 2):
 *   1  the rate (stmt/fee.js): 2 a km one way, 1.5 times at peak, Monday to Friday 07:00 to 10:00 and 17:00 to 20:00 in Kuala Lumpur, a window at
 *      peak if any part of it is, to 0.50; and the words a customer reads say those figures
 *   2  locked, the button asks for the unlock and fills nothing
 *   3  unlocked, with no location from the phone, it measures from his filed base to their filed place by road (times 1.3), one way at
 *      2 a km, to 0.50: Other is chosen and holds the figure, the line says the distance and the rate and no point, the figures are read
 *      with that charge, and nothing else is sent
 *   4  with the phone's location, asked once and fresh, it measures from there
 *   5  a refusal from the phone, or no answer in 20 s, measures from the base
 *   6  a charge chosen by hand, or a figure typed, takes the line away
 *   7  with no road factor read it says so and fills nothing; on a collection it is not drawn
 *   8  a delivery with their shared spot measures to that spot once it is opened here; a spot not opened, or an address with no point, fills nothing
 *      and says what is missing; with no filed place, their area, said as about
 *   9  (Fable's review) a late answer from the phone writes nothing over a charge chosen meanwhile, and lands on the card drawn again meanwhile
 *      through its own controls; a fix rougher than a kilometre, or at nought and nought, measures from the base; a line measured to an address
 *      since changed says so
 *  10  his location always (his word of 29 Dec 2026): opened with the vault open, the card measures by itself from where he is and fills the charge,
 *      never over a charge of his own, and never from his base; ten minutes on it measures again, and a figure come to the same leaves Agree standing.
 *      It fills by itself only between two exact points: never to their area or a spot placed roughly, nor from him placed to over 300 m
 *  11  the charge follows the window he answers with (its part inside the Counter's hours), and an order wanted ASAP the clock: a tap on Agree as peak begins sends nothing, and reads the
 *      new charge first
 *  12  (the review) an offer they took is agreed at its own charge whatever the hour; a figures' read that fails leaves the charge following the
 *      window and the clock; a vault locked while the phone answers fills nothing; the fill never stops the page following the orders; and a tap on
 *      Agree an hour after it was measured measures again first
 *  13  (his word of 30 Dec 2026) a link that names only a plus code is measured to by itself: the point, the distance and the charge, with no tap;
 *      and one that would not open at first fills them when it does, asked again after five minutes
 *      a link that shows only an area or a street is never charged to by itself, and on his tap its line says about and why
 * Drawn by the maker harness (test/maker-act.mjs). */
import { webcrypto } from "node:crypto";
import GEO from "../engine/geo.mjs";
import DEVICE from "../engine/device.mjs";
import { FEE, feePeak, feePeakFor, feeRate, feeOf } from "../stmt/fee.js";
import { EN } from "../stmt/words.js";
import { richOwnerPage, byAct, slipFixture } from "./maker-act.mjs";

const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const J = JSON.stringify;
/* Wednesday 30 Dec 2026, 12:00 in Kuala Lumpur, off peak; and 16:59 and 17:00 the same day */
const NOON = Date.parse("2026-12-30T04:00:00Z"), BEFORE = Date.parse("2026-12-30T08:59:00Z"), PEAK = Date.parse("2026-12-30T09:00:00Z");
/* the harness's invented places (test/maker-act.mjs slipFixture): his base and CX1-ZED's filed place, a tenth of a degree apart at 3.1 N */
const BASE = { lat: 3.1, lng: 101.6 }, THEIRS = { lat: 3.1, lng: 101.7 }, HERE = { lat: 3.1, lng: 101.5 };
const fee = (from, to = THEIRS, rate = 2) => Math.round(GEO.haversineKm(from, to) * 1.3 * rate / 0.5) * 0.5;
const SPOT = { lat: 3.15, lng: 101.71 }, IDP = "a".repeat(32), IDA = "b".repeat(32), IDN = "c".repeat(32), IDR = "d".repeat(32), IDL = "e".repeat(32);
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
  const kl = (x) => Date.parse(x + "+08:00"), at = (x) => feePeak(kl(x), kl(x), FEE);
  const moments = [["2026-12-28T06:59", false], ["2026-12-28T07:00", true], ["2026-12-28T09:59", true], ["2026-12-28T10:00", false], ["2026-12-28T16:59", false],
    ["2026-12-28T17:00", true], ["2027-01-01T19:59", true], ["2027-01-01T20:00", false], ["2026-12-26T08:00", false], ["2026-12-27T18:00", false], ["2026-12-28T00:30", false]];
  ok(moments.every(([x, want]) => at(x) === want), "peak is Monday to Friday, 07:00 to 10:00 and 17:00 to 20:00 in Kuala Lumpur, its first minute in and its last out: " + J(moments.filter(([x, w]) => at(x) !== w)));
  const wins = [["2026-12-28T04", "", true], ["2026-12-28T04", "04:00-07:00", false], ["2026-12-28T08", "", true], ["2026-12-28T08", "10:00-12:00", false], ["2026-12-28T12", "", false],
    ["2026-12-28T16", "", true], ["2026-12-28T20", "20:00-24:00", false], ["2026-12-27T16", "", false], ["2026-12-26T20", "", false]];
  ok(wins.every(([x, sp, want]) => feePeakFor(x, sp, NOON, FEE) === want) && feePeakFor("", "", PEAK, FEE) && !feePeakFor(null, null, NOON, FEE),
    "a window is at peak if any part of it, inside the hours where they are known, is; with none, the moment itself: " + J(wins.filter(([x, sp, w]) => feePeakFor(x, sp, NOON, FEE) !== w)));
  ok(feeRate(false, FEE) === 2 && feeRate(true, FEE) === 3 && feeOf(10, false, FEE) === 20 && feeOf(10, true, FEE) === 30 && feeOf(14.43, false, FEE) === 29 && feeOf(0, true, FEE) === 0,
    "2 a km one way and 3 at peak, to 0.50: " + J([feeOf(10, false, FEE), feeOf(10, true, FEE), feeOf(14.43, false, FEE)]));
  const hm = (h) => String(h).padStart(2, "0") + ":00", said = [feeRate(false, FEE) + " a km", "or " + feeRate(true, FEE), "Monday to Friday", ...FEE.spans.map(([a, b]) => hm(a) + " to " + hm(b)), "touches those hours", "ASAP goes by when we confirm"];
  ok(J(FEE.days) === "[1,2,3,4,5]" && [EN["deliv"], EN["help.delivA"]].every((w) => said.every((x) => w.includes(x)) && /price shown plus delivery/.test(w)) && EN["sh.plusDeliv"].includes("2 a km or 3 at peak"),
    "what a customer reads says the price plus delivery, and these figures and hours: " + J(said));

  const base = { u: "abcd-efgh", product: "salt", msgs: [], history: [], payments: [], paid: 0, qty: 1, total: 100, at: "2026-10-10T02:00:00.000Z" };
  const fix = await slipFixture();
  const sealed = { [IDP]: await pinSeal(fix.pub, { lat: SPOT.lat, lng: SPOT.lng, label: "Back door" }), [IDA]: await pinSeal(fix.pub, { addr: "12 Jalan Lirau", src: "addr", label: "Home" }),
    [IDR]: await pinSeal(fix.pub, { lat: SPOT.lat, lng: SPOT.lng, acc: 2480, src: "gps", label: "My location" }),
    [IDL]: await pinSeal(fix.pub, { link: "https://maps.app.goo.gl/PlusOnly1", src: "link", label: "Gate" }) };
  /* what their link leads to: 4PW8+V2, a code worked by hand in test/admin-ac-spot.mjs (14), is 3.1471875, 101.7150625; none while it will not open */
  let linkTo = "", linkNear = false;
  const dl = { ...base, status: "placed", mode: "deliver", place: "Pudu", delivery: 0 };
  const extra = [{ ...dl, id: "ord-f1" }, { ...base, id: "ord-f2", status: "placed", mode: "collect", delivery: 0 },
    { ...dl, id: "ord-f3", pin: IDP }, { ...dl, id: "ord-f4", pin: IDA }, { ...dl, id: "ord-f5", pin: IDN }, { ...dl, id: "ord-f6", pin: IDR },
    { ...dl, id: "ord-f7", slot: "2026-12-31T16", slotSpan: "16:00-20:00" }, { ...dl, id: "ord-f8", pin: IDL }];
  const draw = async (factor) => {
    const p = await richOwnerPage({ pageWork, slip: true, probe: true, review: (j) => ({ ...j, roadFactor: factor, orders: (j.orders || []).concat(extra) }),
      extra: (route) => { if (route === "/all/maker/geo/open") return linkTo ? { ok: true, location: linkTo, near: linkNear } : { ok: false, error: "The link did not lead to a point." };
        const m = /^\/all\/maker\/pins\/[^/]+\/([0-9a-f]{32})$/.exec(route); return m ? (sealed[m[1]] ? { ok: true, pin: sealed[m[1]] } : { refuse: "That spot is not kept." }) : undefined; } });
    await p.work.quiet();
    p.w.__owner("window.__now=" + NOON + "; Date.now=function(){ return window.__now; }; 1");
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

  let p = await draw(1.3);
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
    ok(want === 29 && sel().value === "other" && other().value === "29" && !other().closest("label").hidden,
      "with no location from the phone, his base to their filed place by road, one way at 2 a km, to 0.50, fills Other: " + J({ want, sel: sel().value, other: other().value }));
    ok(line() === "29.00: " + km + " km by road from your base to their filed place, at 2.00 a km.",
      "the line says the figure, the distance, from where to where and the rate: " + line());
    ok(!/3\.1|101\.[567]/.test(line()), "no point is said: " + line());
    ok(!/3\.1|101\.[567]/.test(J(p.posts.slice(before))), "no point is sent: " + J(p.posts.slice(before)));
    const sent = p.posts.slice(before);
    ok(sent.length === 1 && reads().length > 0 && last().delivery === 29 && last().mode === "deliver",
      "the figures are read with that charge, and nothing else is sent until Agree: " + J(sent.map((x) => [x.route, x.body && x.body.delivery])));

    /* 4 */
    let g = phone(p, HERE);
    await click(btn());
    ok(g.asks === 1 && g.opts && g.opts.maximumAge === 0 && g.opts.enableHighAccuracy === true,
      "the phone is asked once, fresh: " + J(g));
    ok(fee(HERE) === 57.5 && other().value === "57.5" && /^57\.50: 28\.9 km by road from where you are to their filed place, at 2\.00 a km\.$/.test(line())
      && last().delivery === 57.5,
      "with the phone's location it measures from there, and the figures read that charge: " + J({ other: other().value, line: line() }));

    /* 5 */
    g = phone(p, null);
    await click(btn());
    /* and says the phone told this page no, with this device's own way to allow it (the test's page reads as a computer's browser) */
    const allowHere = DEVICE.LOCATE.deskTab.replace(/[{]browser[}]/g, "the browser");
    ok(g.asks === 1 && other().value === "29" && line() === "29.00: " + km + " km by road from your base (your phone did not share its location) to their filed place, at 2.00 a km."
      + " To measure from where you are: " + allowHere,
      "a refusal from the phone measures from his base, says so, and says how to allow it on this device: " + line());
    p.w.__owner("window.__base=makerVault.places._base; delete makerVault.places._base; 1");
    phone(p, null); await click(btn());
    ok(line() === "Your phone did not share its location and no base is filed. Choose the charge. To measure from where you are: " + allowHere && other().value === "29",
      "with no base filed either, it fills nothing and says how to allow the location: " + line());
    p.w.__owner("makerVault.places._base=window.__base; 1");
    g = phone(p, "silent");
    await click(btn());
    ok(btn().disabled && line() === "Reading your location.", "while the phone has not answered, the button waits and says so: " + line());
    const guard = p.timers.filter((x) => x.ms === 20000 && !x.off).at(-1);
    if (guard) guard.f();
    await p.work.quiet();
    ok(!!guard && !btn().disabled && other().value === "29" && line() === "29.00: " + km + " km by road from your base (your phone gave no answer in 20 seconds) to their filed place, at 2.00 a km.",
      "no answer in 20 s measures from his base and says the phone gave no answer: " + line());

    /* 9: rough and nought */
    phone(p, { ...HERE, acc: 5000 }); await click(btn());
    ok(other().value === "29" && line() === "29.00: " + km + " km by road from your base (your phone placed you only roughly) to their filed place, at 2.00 a km.",
      "a fix rougher than a kilometre measures from his base and says why: " + line());
    phone(p, { lat: 0, lng: 0 }); await click(btn());
    ok(other().value === "29" && /from your base to their filed place/.test(line()), "a fix at nought and nought measures from his base: " + line());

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
    ok(card() !== first && !first.isConnected && sel().value === "other" && other().value === "57.5" && /^57\.50: /.test(line()) && last().delivery === 57.5 && !btn().disabled,
      "an answer that comes after the card is drawn again lands on the card on the page, and its figures read that charge: " + J({ redrawn: card() !== first, sel: sel().value, other: other().value, line: line() }));
    /* the address it measured to changes (an amended order): the line says so */
    phone(p, undefined);
    p.w.__owner("makerData.orders.filter(function(o){ return o.id==='ord-f1'; })[0].place='Elsewhere'");
    await click(byAct(d, "part.orders.open")); await click(byAct(d, "part.orders.todo")); await click(byAct(d, "order.open", "ord-f1"));
    ok(line() === "Their address changed since this charge was measured. Tap again to measure it.", "a line measured to an address since changed says so: " + line());
    /* their area, when no place is filed */
    p.w.__owner("window.__keep=makerVault.places['CX1-ZED']; delete makerVault.places['CX1-ZED']; makerPlaced['CX1-ZED']=[3.2,101.7,'Qelvor']; 1");
    phone(p, undefined); await click(btn());
    const wantArea = fee(BASE, { lat: 3.2, lng: 101.7 }), areaKm = Math.round(GEO.haversineKm(BASE, { lat: 3.2, lng: 101.7 }) * 1.3);
    ok(other().value === String(wantArea) && line() === wantArea.toFixed(2) + ": about " + areaKm + " km by road from your base to their area, at 2.00 a km.",
      "with no place filed, their area, said as about: " + line());
    p.w.__owner("makerVault.places['CX1-ZED']=window.__keep; 1");

    /* 8 */
    const charge = async (id) => {
      await click(byAct(d, "order.open", id)); await p.work.quiet();
      const c = p.card(id); phone(p, undefined); await click(byAct(c, "order.fee-distance", id));
      return { line: t(c.querySelector("[data-fee-distance]")), sel: byAct(c, "order.fee").value, other: byAct(c, "order.fee-other-amount").value };
    };
    const sp = await charge("ord-f3"), wantSpot = fee(BASE, SPOT);
    ok(sp.sel === "other" && sp.other === String(wantSpot) && new RegExp("^" + wantSpot.toFixed(2).replace(".", "\\.") + ": [0-9.]+ km by road from your base to their spot, at 2").test(sp.line),
      "a delivery with their shared spot measures to that spot, opened here: " + J({ wantSpot, ...sp }));
    /* a spot their phone placed only roughly says so in his line, with how rough */
    const rs = await charge("ord-f6");
    ok(rs.sel === "other" && / km by road from your base to their spot [(]their phone placed it only roughly, within about 2[.]5 km[)], at 2/.test(rs.line),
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

  /* 10 and 11: by itself */
  p = await draw(1.3);
  try {
    const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); }, now = (ms) => p.w.__owner("window.__now=" + ms + "; 1");
    const at = async (id) => { await click(byAct(d, "part.orders.open")); await click(byAct(d, "part.orders.todo")); await click(byAct(d, "order.open", id)); await p.work.quiet(); };
    const read = (id) => { const c = p.card(id); return { sel: byAct(c, "order.fee").value, other: byAct(c, "order.fee-other-amount").value, line: t(c.querySelector("[data-fee-distance]")) }; };
    const sends = (id) => p.posts.filter((x) => new RegExp("/orders/" + id + "/(accept|offer)$").test(x.route)), last = (id) => (p.posts.filter((x) => new RegExp("/orders/" + id + "/preview$").test(x.route)).at(-1) || { body: {} }).body;
    await click(byAct(d, "nav.orders"));
    let g = phone(p, HERE); await at("ord-f1");
    ok(g.asks === 0 && read("ord-f1").sel === "", "locked, it reads no location and fills nothing by itself: " + J({ asks: g.asks, ...read("ord-f1") }));
    await click(byAct(d, "vault.unlock") || byAct(d, "vault.unlock", "spot:ord-f1"));
    const f = byAct(d, "vault.passphrase"); if (f) f.value = p.slipPass; await click(byAct(d, "vault.open")); await p.work.quiet();
    if (read("ord-f1").sel === "") await at("ord-f1");
    ok(g.asks === 1 && read("ord-f1").sel === "other" && read("ord-f1").other === "57.5" && /^57\.50: 28\.9 km by road from where you are to their filed place, at 2\.00 a km\.$/.test(read("ord-f1").line)
      && last("ord-f1").delivery === 57.5 && sends("ord-f1").length === 0,
      "unlocked, the card measures from where he is with no tap, once, fills the charge and reads the figures, and sends nothing: " + J({ asks: g.asks, ...read("ord-f1") }));
    await at("ord-f1");
    ok(g.asks === 1, "drawn again within ten minutes it is not measured again: " + g.asks);
    now(NOON + 11 * 60000); g = phone(p, BASE); await at("ord-f1");
    ok(g.asks === 1 && read("ord-f1").other === "29", "ten minutes on he may have moved, so it is measured again: " + J({ asks: g.asks, ...read("ord-f1") }));
    /* measured again to the same figure: the line alone is new, no figure is read again, and Agree is the button it was */
    { g = phone(p, BASE); now(NOON + 22 * 60000);
      const n = p.posts.length, b = p.card("ord-f1").querySelector("[data-accept]"); p.w.__owner("kmRepaint(); 1"); await p.work.quiet();
      ok(g.asks === 1 && !!b && b === p.card("ord-f1").querySelector("[data-accept]") && b.isConnected && p.posts.length === n && read("ord-f1").other === "29",
        "measured again to the same charge, Agree stands where it was and nothing is read again: " + J({ asks: g.asks, posts: p.posts.length - n, ...read("ord-f1") })); }
    g = phone(p, null); now(NOON + 33 * 60000); await at("ord-f1");
    ok(g.asks === 1 && read("ord-f1").other === "29" && /^29\.00: .* It could not be measured again: your phone did not share its location\./.test(read("ord-f1").line),
      "and where it cannot be, the charge stands and the line says so: " + J(read("ord-f1")));
    /* a charge of his own, one put back to Choose included, is never measured over */
    g = phone(p, HERE);
    let s = byAct(p.card("ord-f1"), "order.fee"); s.value = "15"; s.dispatchEvent(new p.w.Event("change", { bubbles: true })); await p.work.quiet(); now(NOON + 60 * 60000); await at("ord-f1");
    ok(g.asks === 0 && read("ord-f1").sel === "15" && read("ord-f1").line === "", "a charge he chose is never measured over: " + J({ asks: g.asks, ...read("ord-f1") }));
    s = byAct(p.card("ord-f1"), "order.fee"); s.value = ""; s.dispatchEvent(new p.w.Event("change", { bubbles: true })); await p.work.quiet(); now(NOON + 120 * 60000); await at("ord-f1");
    ok(g.asks === 0 && read("ord-f1").sel === "", "nor is one he put back to Choose: " + J({ asks: g.asks, ...read("ord-f1") }));
    /* never from his base by itself */
    now(NOON);
    for (const [ans, why] of [[null, "your phone did not share its location"], [{ ...HERE, acc: 5000 }, "your phone placed you only roughly"], [{ ...HERE, acc: 400 }, "your phone placed you only roughly"], [{ lat: 0, lng: 0 }, "your phone could not place itself"]]) {
      p.w.__owner("delete makerFee['ord-f1']; 1"); g = phone(p, ans); await at("ord-f1");
      ok(g.asks === 1 && read("ord-f1").sel === "" && read("ord-f1").line.startsWith("No charge is filled in: " + why + ". Tap Charge by distance to measure anyway, or choose the charge."),
        "with no point of his own it fills nothing and says why, " + why + ": " + J(read("ord-f1")));
    }
    /* their spot, sealed, opens a moment after the card is drawn, and is measured to then */
    g = phone(p, HERE); await at("ord-f3"); await p.work.quiet();
    ok(g.asks === 1 && read("ord-f3").other === String(fee(HERE, SPOT)) && / to their spot, at 2\.00 a km\.$/.test(read("ord-f3").line), "their shared spot is measured to by itself once it has opened: " + J({ asks: g.asks, ...read("ord-f3") }));
    await at("ord-f4");
    ok(g.asks === 1 && read("ord-f4").sel === "" && read("ord-f4").line === "", "an address with no point reads no location: " + J({ asks: g.asks, ...read("ord-f4") }));
    g = phone(p, HERE); await at("ord-f6");
    ok(g.asks === 0 && read("ord-f6").sel === "" && read("ord-f6").line === "", "a spot their phone placed roughly is left to his tap: " + J({ asks: g.asks, ...read("ord-f6") }));
    p.w.__owner("window.__keep=makerVault.places['CX1-ZED']; delete makerVault.places['CX1-ZED']; makerPlaced['CX1-ZED']=[3.2,101.7,'Qelvor']; delete makerFee['ord-f1']; 1"); await at("ord-f1");
    ok(g.asks === 0 && read("ord-f1").sel === "" && read("ord-f1").line === "", "and so is their area, a kilometre or more from their door: " + J({ asks: g.asks, ...read("ord-f1") }));
    p.w.__owner("makerVault.places['CX1-ZED']=window.__keep; 1");
    /* 13: a link of theirs that would not open, then does, with no tap of his on the charge */
    g = phone(p, HERE); await at("ord-f8"); const shut = { asks: g.asks, ...read("ord-f8") };
    linkTo = "https://maps.google.com/?q=4PW8%2BV2+Zqor+Jaya,+Selangor&entry=gps"; now(NOON + 6 * 60000); await at("ord-f8"); await p.work.quiet();
    const gate = byAct(p.card("ord-f8"), "order.fee-distance").closest("[data-maker-card]").querySelector("[data-pin-gate]"), PLUS = { lat: 3.1471875, lng: 101.7150625 };
    ok(shut.asks === 0 && shut.sel === "" && g.asks === 1 && read("ord-f8").sel === "other" && read("ord-f8").other === String(fee(HERE, PLUS)) && last("ord-f8").delivery === fee(HERE, PLUS) && sends("ord-f8").length === 0
      && new RegExp("^" + fee(HERE, PLUS).toFixed(2) + ": " + (GEO.haversineKm(HERE, PLUS) * 1.3).toFixed(1) + " km by road from where you are to their spot, at 2.00 a km.$").test(read("ord-f8").line) && /4PW8\+V2/.test(t(gate)),
      "a link that names only a plus code fills the distance and the charge by itself, once it opens: " + J([shut, g.asks, read("ord-f8"), t(gate)]));
    /* and one that shows only an area never fills by itself, says so, and is measured to on his tap, said as about */
    p.w.__owner("Object.keys(makerSpotOpened).forEach(function(k){ delete makerSpotOpened[k]; }); delete makerFee['ord-f8']; 1"); linkNear = true; now(NOON); g = phone(p, HERE); await at("ord-f8"); await p.work.quiet();
    const wide = { asks: g.asks, ...read("ord-f8") }; await click(byAct(p.card("ord-f8"), "order.fee-distance", "ord-f8"));
    ok(wide.asks === 0 && wide.sel === "" && wide.line === "" && read("ord-f8").other === String(fee(HERE, PLUS)) && /: about \d+ km by road from where you are to their spot \(their link shows an area or a street, not their door\), at/.test(read("ord-f8").line),
      "a link that shows only an area is left to his tap, and its line says about and why: " + J([wide, read("ord-f8")]));
    /* the window: theirs at peak, one he answers with, and ASAP by the clock */
    g = phone(p, HERE); await at("ord-f7");
    ok(read("ord-f7").other === String(fee(HERE, THEIRS, 3)) && /, at 3\.00 a km, peak hours\.$/.test(read("ord-f7").line), "a window of theirs at peak is charged 3 a km, whatever the hour now: " + J(read("ord-f7")));
    const ws = () => byAct(p.card("ord-f7"), "order.window"), pick = async (v) => { ws().value = v; ws().dispatchEvent(new p.w.Event("change", { bubbles: true })); await p.work.quiet(); };
    await pick("2026-12-31T12");
    ok(g.asks === 1 && ws().value === "2026-12-31T12" && read("ord-f7").other === "57.5" && / at 2\.00 a km\.$/.test(read("ord-f7").line) && last("ord-f7").delivery === 57.5 && last("ord-f7").slot === "2026-12-31T12",
      "a window he answers with off peak brings the charge to 2 a km, with no location read again: " + J({ asks: g.asks, ...read("ord-f7") }));
    /* 08:00 to 12:00 touches peak, but a Counter that opens at 10:00 delivers in the part after it */
    p.w.__owner("makerData.hours={schedule:{days:[1,2,3,4,5,6,7].map(function(){ return {open:'10:00',close:'20:00'}; })}}; 1");
    await pick("2026-12-31T08"); const cut = read("ord-f7");
    p.w.__owner("makerData.hours=null; 1");
    await pick(""); await pick("2026-12-31T08");
    ok(cut.other === "57.5" && read("ord-f7").other === "86.5", "a window is judged by its part inside the Counter's hours: " + J([cut, read("ord-f7")]));
    await pick("");
    ok(read("ord-f7").other === "86.5" && last("ord-f7").delivery === 86.5, "and theirs again, back to 3: " + J(read("ord-f7")));
    now(BEFORE); p.w.__owner("delete makerFee['ord-f1']; delete makerQuotes['ord-f1']; 1"); await at("ord-f1");
    const agree = () => p.card("ord-f1").querySelector("[data-accept]");
    ok(read("ord-f1").other === "57.5" && !!agree(), "at 16:59 an order wanted ASAP is 2 a km: " + J(read("ord-f1")));
    now(PEAK); await click(agree());
    ok(sends("ord-f1").length === 0 && read("ord-f1").other === "86.5" && last("ord-f1").delivery === 86.5 && /peak hours/.test(read("ord-f1").line) && !!agree(),
      "a tap on Agree once peak has begun sends nothing, and shows and reads the new charge first: " + J({ sent: sends("ord-f1").length, ...read("ord-f1") }));
    await click(agree());
    ok(sends("ord-f1").length === 1 && sends("ord-f1")[0].body.delivery === 86.5, "the next tap sends that charge: " + J(sends("ord-f1").map((x) => x.body)));
  } finally { p.w.close(); }

  /* 12 */
  {
    let ord = { ...dl, id: "ord-g1" }, bad = false, reads = 0;
    p = await richOwnerPage({ pageWork, slip: true, probe: true, review: (j) => { reads++; return { ...j, readAt: new Date(Date.UTC(2026, 11, 30) + reads).toISOString(), roadFactor: 1.3, orders: (j.orders || []).concat([ord]) }; },
      extra: (route) => (bad && /\/orders\/ord-g1\/preview$/.test(route) ? { refuse: "The Desk did not answer.", status: 503 } : undefined) });
    try {
      await p.work.quiet();
      const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); }, now = (ms) => p.w.__owner("window.__now=" + ms + "; Date.now=function(){ return window.__now; }; 1");
      const at = async () => { await click(byAct(d, "part.orders.open")); await click(byAct(d, "part.orders.todo")); await click(byAct(d, "order.open", "ord-g1")); await p.work.quiet(); };
      const card = () => p.card("ord-g1"), agree = () => card() && card().querySelector("[data-accept]"), line = () => t(card().querySelector("[data-fee-distance]"));
      const read = () => ({ sel: byAct(card(), "order.fee").value, other: byAct(card(), "order.fee-other-amount").value, line: line() });
      const sends = () => p.posts.filter((x) => /\/orders\/ord-g1\/(accept|offer)$/.test(x.route));
      const pick = async (v) => { const w = byAct(card(), "order.window"); w.value = v; w.dispatchEvent(new p.w.Event("change", { bubbles: true })); await p.work.quiet(); };
      const unlock = async () => { await click(byAct(d, "vault.unlock") || byAct(d, "vault.unlock", "spot:ord-g1")); const f = byAct(d, "vault.passphrase"); if (f) f.value = p.slipPass; await click(byAct(d, "vault.open")); };
      now(NOON); await click(byAct(d, "nav.orders")); phone(p, undefined); await at(); await unlock();
      let g = phone(p, HERE); p.w.__owner("dirty.makerReview=false; delete makerFee['ord-g1']; 1"); await at();
      const n = reads; p.w.__owner("loadMaker(true); 1"); await p.work.quiet();
      ok(read().other === "57.5" && p.w.__owner("!!dirty.makerReview") === false && reads > n, "a charge filled by itself is no touch of his, so the page goes on following the orders: " + J({ ...read(), reads: reads - n }));
      /* a read that fails: the window, then the clock */
      bad = true; await pick("2026-12-31T16"); const back = read(); bad = false; await pick("2026-12-31T16");
      ok(back.other === "57.5" && /^57\.50: /.test(back.line) && read().other === "86.5", "the figures' read failing puts the charge and its line back, still following the window he picks next: " + J([back, read()]));
      await pick("");
      now(BEFORE); p.w.__owner("delete makerFee['ord-g1']; delete makerQuotes['ord-g1']; 1"); phone(p, HERE); await at();
      now(PEAK); bad = true; await click(agree()); bad = false; await click(byAct(card(), "order.reread")); const was = read(); await click(agree());
      ok(was.other === "57.5" && sends().length === 0 && read().other === "86.5", "and the clock: read again once peak has begun, Agree shows the new charge and sends nothing: " + J([was, read(), sends().length]));
      /* measured again from elsewhere, and that read fails: the old charge is put back, and Agree measures once more before it sends */
      now(NOON); p.w.__owner("delete makerFee['ord-g1']; delete makerQuotes['ord-g1']; 1"); phone(p, HERE); await at();
      now(NOON + 11 * 60000); g = phone(p, BASE); bad = true; await at(); const put = read(); bad = false; await click(byAct(card(), "order.reread")); await click(agree());
      ok(put.other === "57.5" && g.asks === 2 && sends().length === 0 && read().other === "29", "a new measurement whose figures failed is taken again at Agree, never the old charge sent: " + J([put, g.asks, sends().length, read()]));
      /* the same with the figures still refused: the polls ask the phone nothing more, from the first fill, on an old one, and to an address changed */
      const polls = async (n) => { for (let i = 0; i < n; i++) { p.w.__owner("loadMaker(true); 1"); await p.work.quiet(); } }, tries = [], base0 = ord;
      p.w.__owner("dirty.makerReview=false; delete makerFee['ord-g1']; delete makerQuotes['ord-g1']; 1"); now(NOON); bad = true; g = phone(p, HERE); await at(); await polls(4); tries.push([g.asks, read().sel]);
      bad = false; p.w.__owner("dirty.makerReview=false; delete makerFee['ord-g1']; delete makerQuotes['ord-g1']; 1"); await at();
      now(NOON + 11 * 60000); bad = true; g = phone(p, BASE); await polls(5); tries.push([g.asks, read().other]);
      bad = false; now(NOON); phone(p, HERE); p.w.__owner("dirty.makerReview=false; delete makerFee['ord-g1']; delete makerQuotes['ord-g1']; 1"); await at();
      ord = { ...ord, place: "Cheras" }; bad = true; g = phone(p, BASE); await polls(5); tries.push([g.asks, read().other, line()]);
      bad = false; await click(byAct(card(), "order.reread")); await click(agree()); tries.push([g.asks, sends().length, read().other]); ord = base0;
      ok(J(tries) === J([[1, ""], [1, "57.5"], [1, "57.5", "Their address changed since this charge was measured. Tap again to measure it."], [2, 0, "29"]]),
        "while the figures are refused no poll asks the phone again, and Agree to a changed address measures first: " + J(tries));
      /* left open an hour, he is elsewhere */
      now(NOON); p.w.__owner("delete makerFee['ord-g1']; delete makerQuotes['ord-g1']; 1"); phone(p, HERE); await at();
      now(NOON + 60 * 60000); g = phone(p, BASE); await click(agree());
      ok(g.asks === 1 && sends().length === 0 && read().other === "29", "Agree an hour after it was measured measures again from where he is now, and sends nothing by that tap: " + J({ asks: g.asks, sent: sends().length, ...read() }));
      /* the vault locks while the phone answers */
      p.w.__owner("delete makerFee['ord-g1']; makerPlaced['CX1-ZED']=[3.2,101.7,'Qelvor']; 1"); g = phone(p, "hold"); await at();
      const asked = g.asks; p.w.__owner("makerVaultLock(); 1"); await p.work.quiet();
      g.yes?.({ coords: { latitude: HERE.lat, longitude: HERE.lng, accuracy: 12 } }); await p.work.quiet();
      ok(asked === 1 && read().sel === "" && read().line === "", "the vault locked while the phone answered, it fills nothing, never to their area: " + J({ asked, ...read() }));
      /* they change the order after its figures were read: the goods are the order's own, never the earlier size's */
      await unlock(); p.w.__owner("dirty.makerReview=false; delete makerFee['ord-g1']; delete makerQuotes['ord-g1']; 1"); phone(p, HERE); await at();
      const sum = () => [byAct(card(), "order.total").value, byAct(card(), "order.qty").value], one = sum();
      const gt = byAct(card(), "order.total"); gt.value = "90"; gt.dispatchEvent(new p.w.Event("input", { bubbles: true })); gt.dispatchEvent(new p.w.Event("change", { bubbles: true })); await p.work.quiet(); p.w.__owner("dirty.makerReview=false; 1"); await polls(1);
      ok(byAct(card(), "order.total") !== gt && J(sum()) === J(["90", "1"]), "the goods he typed stand when the card is drawn again: " + J(sum()));
      ord = { ...ord, qty: 2, total: 200 };
      await polls(1); const two = sum(), k = sends().length; await click(agree()); const b2 = (sends().at(-1) || {}).body || {};
      ok(J([one, two]) === J([["100", "1"], ["200", "2"]]) && sends().length === k + 1 && b2.total === 200 && b2.qty === 2 && b2.delivery === 57.5,
        "an order they changed since its figures were read is agreed at its own goods, never the earlier size's: " + J([one, two, b2]));
      ord = base0; p.w.__owner("dirty.makerReview=false; delete makerQuotes['ord-g1']; 1");
      /* their address changed and the vault locked while the phone answers: the line says so, over the charge that stands */
      p.w.__owner("delete makerFee['ord-g1']; 1"); await at(); ord = { ...ord, place: "Cheras" }; g = phone(p, "hold"); await polls(1);
      p.w.__owner("makerVaultLock(); 1"); await p.work.quiet(); g.yes?.({ coords: { latitude: HERE.lat, longitude: HERE.lng, accuracy: 12 } }); await p.work.quiet();
      ok(g.asks === 1 && read().other === "57.5" && /^Their address changed since this charge was measured/.test(line()), "a charge that stands over a changed address is never shown bare: " + J([g.asks, read()]));
      ord = base0; p.w.__owner("dirty.makerReview=false; 1");
      /* a charge chosen over a reading on a card drawn again: the button is his again; and Other left empty takes a charge of nought */
      await unlock(); p.w.__owner("delete makerFee['ord-g1']; 1"); g = phone(p, "hold"); await at(); await at();
      const off = byAct(card(), "order.fee-distance").disabled, sel = byAct(card(), "order.fee"); sel.value = "10"; sel.dispatchEvent(new p.w.Event("change", { bubbles: true })); await p.work.quiet();
      g.yes?.({ coords: { latitude: HERE.lat, longitude: HERE.lng, accuracy: 12 } }); await p.work.quiet();
      ok(g.asks === 1 && off && !byAct(card(), "order.fee-distance").disabled && read().sel === "10", "a charge chosen over a reading on a card drawn again leaves Charge by distance his to tap: " + J({ asks: g.asks, off, ...read() }));
      sel.value = "other"; sel.dispatchEvent(new p.w.Event("change", { bubbles: true })); await p.work.quiet(); phone(p, THEIRS); await click(byAct(card(), "order.fee-distance"));
      ok(read().sel === "other" && read().other === "0", "Other left empty and a distance of nought fills 0, never the line alone: " + J(read()));
      p.w.__owner("makerVaultLock(); 1"); await p.work.quiet();
      /* an offer they took, no row of it: agreed at its own charge, the clock moving nothing */
      await unlock(); now(NOON); p.w.__owner("delete makerFee['ord-g1']; delete makerQuotes['ord-g1']; 1"); phone(p, HERE); await at();
      ord = { ...ord, total: 120, delivery: 57.5, price: { state: "taken", from: "accept", offer: { total: 120, delivery: 57.5, mode: "deliver", qty: 1, until: "2026-12-31T00:00:00.000Z" }, takenAt: "2026-12-30T03:45:00.000Z" }, sync: { state: "waiting", why: "The book would not take it." } };
      now(PEAK); await p.w.__owner("loadMaker()"); await p.work.quiet();
      const m = sends().length; await click(agree());
      ok(!byAct(card(), "order.fee") && p.w.__owner("!!(makerFee['ord-g1']||{}).m") === true && sends().length === m + 1 && sends().at(-1).body.delivery === 57.5,
        "an offer they took is agreed at its own charge once peak has begun, by the first tap: " + J(sends().slice(m).map((x) => x.body)));
    } finally { p.w.close(); }
  }

  /* 7 */
  p = await draw(null);
  try {
    const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); };
    await click(byAct(d, "nav.orders")); await click(byAct(d, "part.orders.todo")); await click(byAct(d, "order.open", "ord-f1"));
    await click(byAct(d, "vault.unlock") || byAct(d, "vault.unlock", "spot:ord-f1"));
    const f = byAct(d, "vault.passphrase"); if (f) f.value = p.slipPass; await click(byAct(d, "vault.open"));
    const c = p.card("ord-f1");
    await click(byAct(c, "order.fee-distance", "ord-f1"));
    ok(t(c.querySelector("[data-fee-distance]")) === "The road factor did not come with the Desk’s read. Choose the charge." && byAct(c, "order.fee").value === "",
      "with no road factor read it says so and fills nothing: " + t(c.querySelector("[data-fee-distance]")));
    const way = byAct(c, "order.mode"); way.value = "collect"; way.dispatchEvent(new p.w.Event("change", { bubbles: true })); await p.work.quiet();
    ok(!!byAct(c, "order.fee-distance", "ord-f1").closest("[hidden]"), "a delivery turned to a collection hides it");
    await click(byAct(d, "order.open", "ord-f2"));
    const c2 = p.card("ord-f2"), b2 = c2 && byAct(c2, "order.fee-distance", "ord-f2");
    ok(!!c2 && (!b2 || !!b2.closest("[hidden]")), "a collection draws it hidden or not at all");
  } finally { p.w.close(); }
}
