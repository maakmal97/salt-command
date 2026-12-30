/* test/admin-place.mjs: A PLACE FOR HIS COLLECTION POINTS (Google Maps, Waze and Apple Maps links, and a typed
 * search of OpenStreetMap places through Photon).
 * Each check red under its own mutation (test/admin-place.mutations.json, run with tools/section.mjs). No network: every fetch is a fake.
 *   L1  every full link a phone shares reads its point on the device: Google (place, ?q, api=1, @view, dir, .com.my), Waze (ul ll, the
 *       app's geohash, the live map's to=ll) and Apple (a real place link, ?ll, ?address&ll)
 *   W1  the opener fetches nothing for a host not a maker's; it follows Google's short links by redirect, manual, a hop at a time
 *   W2  Apple's short link leads to a place page, whose place:location meta tags give the point and og:title its name
 *   W3  a hop that leads off the makers' hosts is not followed
 *   W4  the search sends only the words, held to Malaysia and Singapore, and answers five places at most, a name, where and the point,
 *       one road in pieces one choice; under three letters, a link or two figures it fetches nothing
 *   W5  the routes take a POST of the one field only, behind the owner's gate
 *   U1  typing three letters on Place, then a pause, asks the search once; the places stand as rows under Place, a listbox
 *   U2  a tap puts the place's point in Place and names it under the list, and the list shuts
 *   U3  the arrows and Enter choose too; Escape shuts the list
 *   U4  Add point with an Apple short link opens it on the Worker and adds its point
 *   W6  a short link whose answer runs past 400 characters opens to its point; one past 2,000 is still refused
 *   U8  a link that leads to no point says so in plain words on Place on the map, never the general sentence
 *   U9  the Desk's refusal of a locality not on its lists says so in plain words too
 *   W7 a busy answer from Photon is tried three times, 300 ms and 900 ms apart, Retry-After waited up to 2 s, the round held
 *       to 6 s; a busy round rests Photon 12 s (or Retry-After, a minute at most); a round that ran out of time is not tried again, and a
 *       refusal that will not pass is said at once
 *   W8  the places Salt Admin's search found (never none) are held ten minutes in the Worker's memory, 200 searches at most, the same
 *       words asking nothing
 *   W9  where Photon fails, Geoapify is asked once with the Worker's key, held to Malaysia and Singapore; never while Photon answers, never with no key
 *   W10 his route says how long Photon rests, asks Geoapify with GEOAPIFY_KEY (trimmed), keeps what it found, and never hands the key back
 *   U10 while Photon rests the field says it will ask again and waits the rest out; a search with no answer is asked again 3, 8 and 16 s on (U14);
 *       Escape shuts a list of only its note and the asking again with it
 *   U11 words already asked answer from the field's memory, Geoapify's with its credit; U12 Escape, a tap or typing on let a search on its
 *       way and the asking again go, and the same rows keep the arrows' choice; U13 nothing found, never held; U15 a refusal not asked again; U16 a
 *       field off the page asks nothing; U17 the field holds sixty searches; U18 an ended sign-in draws nothing
 * Drawn by the maker harness (test/maker-act.mjs). */
import { webcrypto } from "node:crypto";
import fs from "fs";
import { richOwnerPage, byAct, wakeForms } from "./maker-act.mjs";
import DEVICE from "../engine/device.mjs";
import { mapsOpen, mapsKind, placeSearch, placeSearchForget, placeSearchHeld } from "../stmt/place.js";
import { handleMaker } from "../stmt/maker.js";
import { MAKER_GEO_JS } from "../stmt/maker-geo.js";

const t = (n) => (n ? n.textContent.replace(/\s+/g, " ").trim() : "");
const OWNER = { email: "maakmal97@icloud.com" };
/* a fake fetch: answers by URL from a table, and keeps every URL and its options */
const fake = (table) => {
  const calls = [];
  const f = async (url, init) => {
    calls.push({ url, init });
    const a = table[url];
    if (!a) return new Response("no", { status: 404 });
    if (a.to) return new Response(null, { status: a.status || 302, headers: { location: a.to } });
    return new Response(typeof a.body === "string" ? a.body : JSON.stringify(a.body), { status: a.status || 200 });
  };
  f.calls = calls;
  return f;
};
const APPLE_PAGE = '<html><head><meta property="og:title" content="Pavilion Kuala Lumpur"><meta property="place:location:latitude" content="3.1488291">'
  + '<meta property="place:location:longitude" content="101.7134266"></head></html>';

export async function run({ ok, pageWork }) {
  /* L1 */
  const geo = (0, eval)(MAKER_GEO_JS);
  const LINKS = [
    "https://www.google.com/maps/place/Pavilion+Kuala+Lumpur/@3.1488,101.7109,17z/data=!3m1!4b1!4m6!3m5!1s0x31cc49d6b9d4d7b1:0x1!8m2!3d3.148829!4d101.713427!16s%2Fg%2F1",
    "https://maps.google.com/?q=3.148829,101.713427",
    "https://www.google.com/maps/search/?api=1&query=3.148829%2C101.713427",
    "https://www.google.com/maps/@3.148829,101.713427,17z",
    "https://www.google.com/maps/dir/?api=1&destination=3.148829,101.713427",
    "https://www.google.com.my/maps/place/@3.148829,101.713427,17z",
    "https://waze.com/ul?ll=3.148829%2C101.713427&navigate=yes&zoom=17",
    "https://www.waze.com/en-GB/live-map/directions?to=ll.3.148829%2C101.713427",
    "https://maps.apple.com/place?place-id=IC7E95FA743D2118A&address=168%2C+Jalan+Bukit+Bintang%2C+55100+Kuala+Lumpur%2C+Kuala+Lumpur%2C+Malaysia&coordinate=3.148829%2C101.713427&name=Pavilion+Kuala+Lumpur&_provider=9902",
    "https://maps.apple.com/?ll=3.148829,101.713427&q=Pavilion",
    "https://maps.apple.com/?address=Jalan+Bukit+Bintang&auid=1&ll=3.148829,101.713427&lsp=9902&q=Pavilion",
  ];
  const read = LINKS.map((u) => geo.link(u)), miss = LINKS.filter((u, i) => !read[i] || read[i].lat !== 3.148829 || read[i].lng !== 101.713427);
  const hash = geo.link("Use Waze to drive to Pavilion Kuala Lumpur: https://waze.com/ul/hw283ckpb6");
  ok(!miss.length && !!hash && Math.abs(hash.lat - 3.14) < 0.02 && Math.abs(hash.lng - 101.67) < 0.02 && hash.src === "waze",
    "every full Google, Waze and Apple link reads its point on the device, the Waze app's geohash too: " + JSON.stringify(miss));

  /* W1 */
  let f = fake({});
  let r = await mapsOpen("https://example.com/maps/x", f);
  ok(!r.ok && f.calls.length === 0 && ["https://example.com/maps/x", "https://evil.test/steal", "https://maps.apple.com.evil.test/p/x", "https://goo.gl/other"].every((x) => mapsKind(new URL(x)) === null),
    "the opener fetches nothing for a host not a maker's, and the makers' list names only theirs");
  f = fake({ "https://goo.gl/maps/Abc123": { to: "https://maps.app.goo.gl/Xyz789", status: 301 },
    "https://maps.app.goo.gl/Xyz789": { to: "https://www.google.com/maps/place/P/@3.1,101.6,17z/data=!3d3.148829!4d101.713427" } });
  r = await mapsOpen("https://goo.gl/maps/Abc123", f);
  ok(r.ok && /!3d3[.]148829!4d101[.]713427/.test(r.location) && f.calls.length === 2 && f.calls.every((c) => c.init.redirect === "manual"),
    "Google's old and new short links are followed by redirect, manual, a hop at a time, to the Maps page: " + JSON.stringify([r, f.calls.map((c) => c.url)]));
  /* W2 */
  f = fake({ "https://maps.apple/p/AbC.dEf": { to: "https://maps.apple.com/place?place-id=I1&_provider=9902" },
    "https://maps.apple.com/place?place-id=I1&_provider=9902": { body: APPLE_PAGE } });
  r = await mapsOpen("https://maps.apple/p/AbC.dEf", f);
  const ar = r.ok ? geo.link(r.location) : null;
  ok(!!ar && ar.lat === 3.148829 && ar.lng === 101.713427 && ar.addr === "Pavilion Kuala Lumpur" && f.calls.length === 2,
    "Apple's short link leads to its place page, whose meta tags give the point and the name: " + JSON.stringify(r));
  f = fake({ "https://maps.apple.com/place?place-id=I1": { body: APPLE_PAGE } });
  r = await mapsOpen("https://maps.apple.com/place?place-id=I1", f);
  ok(r.ok && /ll=3[.]1488291,101[.]7134266/.test(r.location), "an Apple link with only a place id is read from its page");
  /* W3 */
  f = fake({ "https://maps.app.goo.gl/Xyz789": { to: "https://evil.test/steal" } });
  r = await mapsOpen("https://maps.app.goo.gl/Xyz789", f);
  ok(!r.ok && f.calls.length === 1 && !f.calls.some((c) => /evil/.test(c.url)), "a hop that leads off the makers' hosts is not followed");
  /* Google answers a short link with the whole address and its tracking
     words, 395 characters for a Kuala Lumpur block from the laptop; a Location over 400 was refused, so the hop is held to 2,000 */
  const LONG = "https://www.google.com/maps/place/Cendana+Apartment+Block+B,+Jalan+Tasik+Permaisuri+3,+Bandar+Sri+Permaisuri,+56000+Kuala+Lumpur,"
    + "+Wilayah+Persekutuan+Kuala+Lumpur/@3.0976002,101.7126563,17z/data=!3m1!4b1!4m6!3m5!1s0x31cc35f15307c033:0x2622af29cf377297!8m2!3d3.0976002"
    + "!4d101.7126563!16s%2Fg%2F12hkcndvq?entry=tts&g_ep=EgoyMDI2MTEwOC4wIOC7DCoASAFQAw%3D%3D&skid=a8a7622a-7dab-4714-b6a2-b387fd772f2d&hl=en-GB&gl=my";
  f = fake({ "https://maps.app.goo.gl/Long01": { to: LONG }, "https://maps.app.goo.gl/Huge01": { to: LONG + "&x=" + "y".repeat(2000) } });
  r = await mapsOpen("https://maps.app.goo.gl/Long01", f);
  const lr = r.ok ? geo.link(r.location) : null, huge = await mapsOpen("https://maps.app.goo.gl/Huge01", f);
  ok(LONG.length > 400 && !!lr && lr.lat === 3.0976 && lr.lng === 101.712656 && !huge.ok && /did not lead to a point/.test(huge.error),
    "W6 a short link whose answer runs past 400 characters opens to its point, and one past 2,000 is still refused: " + JSON.stringify([LONG.length, r.ok, huge.ok]));

  /* W10: a Google page with no figures, asked of Google's own embed page by its plus code or its place's id. The codes and ids are invented; the answer's shape is
     the embed page's own, read 30 Dec 2026 */
  const EMBED = "https://www.google.com/maps/embed?pb=", said = (name, lat, lng) => ({ body: 'initEmbed([null,[["0x31cc000000000001:0x2","' + name + '",[' + lat + "," + lng + "]]]]);" });
  const CODE = "https://maps.google.com/?q=X3JV%2B5M+Kota+Kinabalu,+Sabah&entry=gps", CODE_ASK = EMBED + "!1m2!2m1!1sX3JV%2B5M%20Kota%20Kinabalu%2C%20Sabah";
  const open = async (table, url) => { const g = fake(table), o = await mapsOpen(url, g); return { o, n: g.calls.map((c) => c.url), at: o.ok ? geo.link(o.location) : null }; };
  const byCode = await open({ "https://maps.app.goo.gl/Pin01": { to: CODE }, [CODE_ASK]: said("X3JV+5M, Kota Kinabalu, Sabah, Malaysia", 5.9804375, 116.0941875) }, "https://maps.app.goo.gl/Pin01");
  ok(!!byCode.at && byCode.at.lat === 5.980438 && byCode.at.lng === 116.094188 && byCode.at.addr === "X3JV+5M Kota Kinabalu, Sabah" && byCode.n.length === 2 && byCode.n[1] === CODE_ASK,
    "W10a a short link that lands on a plus code alone is asked of Google by that code, and its point rides back on the link: " + JSON.stringify(byCode));
  const ID = "0x31cc37d12d669c1f:0x9e3afdd17c8a9056", idSaid = said("Kedai Zqor \\\"A\\\", Kuala Lumpur", 3.1574693, 101.7115639), idAsk = EMBED + "!1m3!3m2!1m1!1s" + ID;
  const ids = [await open({ [idAsk]: idSaid }, "https://maps.google.com/?q=Kedai+Zqor&ftid=" + ID), await open({ [idAsk]: idSaid }, "https://www.google.com/maps/place/Kedai+Zqor/data=!4m2!3m1!1s" + ID),
    await open({ [EMBED + "!1m3!3m2!1m1!4s1234567"]: idSaid }, "https://www.google.com/maps?cid=1234567")];
  ok(ids.every((x) => x.at && x.at.lat === 3.157469 && x.at.lng === 101.711564 && x.n.length === 1),
    "W10b a full Google link naming a place by its ftid, its data or its cid opens to the point Google gives: " + JSON.stringify(ids));
  const other = await open({ "https://maps.app.goo.gl/Pin01": { to: CODE }, [CODE_ASK]: said("Kota Kinabalu, Sabah, Malaysia", 5.9, 116.0) }, "https://maps.app.goo.gl/Pin01"),
    mute = await open({ "https://maps.app.goo.gl/Pin01": { to: CODE } }, "https://maps.app.goo.gl/Pin01");
  ok([other, mute].every((x) => x.o.ok && x.o.location === new URL(CODE).href && x.at.lat === null && x.n.length === 2),
    "W10c an answer headed by anything but that code, or none, gives no point and the link goes back as it came: " + JSON.stringify([other, mute]));
  const has = await open({ "https://maps.app.goo.gl/Pin02": { to: "https://www.google.com/maps/place/Kedai/@3.1,101.6,17z/data=!3m1!1s" + ID } }, "https://maps.app.goo.gl/Pin02"),
    refusedG = []; for (const x of ["https://www.google.com/maps/search/Kedai+Zqor", "https://www.google.com/maps/dir/A/B/data=!1s" + ID, "https://www.google.com/search?q=x&ftid=" + ID]) refusedG.push(await open({}, x));
  ok(has.n.length === 1 && has.o.ok && refusedG.every((x) => !x.o.ok && x.o.status === 400 && x.n.length === 0),
    "W10d a page with figures asks nothing more, and a Google link that names no one place is refused unfetched: " + JSON.stringify([has, refusedG]));
  const far = await open({ [CODE_ASK]: said("X3JV+5M, Kota Kinabalu, Sabah, Malaysia", 5.9804375, 116.0941875) }, "https://www.google.com/maps/place/X3JV%2B5M+Kota+Kinabalu,+Sabah/@4.2,108.9,6z");
  let odd = null; try { odd = await open({}, "https://maps.google.com/?q=X3JV%2B5M+" + "a".repeat(151) + encodeURIComponent("\u{1F9C2}") + "b"); } catch (e) { odd = String(e); }
  ok(!!far.at && far.at.lat === 5.980438 && far.n.length === 1 && !!odd.o && odd.o.ok && odd.at.lat === null,
    "W10e a code seen from far off is asked of Google rather than read off the view, and a pair of letters at the cut breaks nothing: " + JSON.stringify([far, odd]));

  /* W10f: the shapes of Google's answer, read of thirty places on 30 Dec 2026: a listed place's own number after its point, a house's number at its head, neither for an area */
  const zqor = "https://maps.google.com/?q=Zqor&ftid=" + ID, head = (name, tail) => ({ body: '[["' + ID + '","' + name + '",[3.13,101.68]' + tail + ',"x"]' }),
    nearOf = async (name, tail) => { const x = await open({ [idAsk]: head(name, tail) }, zqor); return x.at && x.at.lat === 3.13 ? x.o.near === true : null; };
  const areas = [await nearOf("Zqor, Kuala Lumpur, Malaysia", ""), await nearOf("Zqor City Centre, 50000 Kuala Lumpur", ""), await nearOf("Jln Zqor, Malaysia", ""), await nearOf("50000 Kuala Lumpur, Malaysia", ""), await nearOf("43000, Selangor, Malaysia", "")],
    doors = [await nearOf("Kedai Zqor, Kuala Lumpur", ',"1234567"'), await nearOf("10, Jalan Zqor, Kuala Lumpur", ""), await nearOf("12A-3, Jalan Zqor, Kuala Lumpur", ""), await nearOf("No. 7, Jalan Zqor", ""), await nearOf("Lot 5, Jalan Zqor", "")];
  ok(areas.every((x) => x === true) && doors.every((x) => x === false) && byCode.o.near === undefined,
    "W10f a town, a postcode or a street is answered as near, and a listed place, a house by its number and a plus code are not: " + JSON.stringify([areas, doors, byCode.o]));

  /* W10g: a route's end named by a code, and a place named in a wide view, are asked too, and a wide view's own middle is dropped for the answer */
  const routed = await open({ [CODE_ASK]: said("X3JV+5M, Kota Kinabalu, Sabah, Malaysia", 5.9804375, 116.0941875) }, "https://maps.google.com/?saddr=3.1,101.6&daddr=X3JV%2B5M+Kota+Kinabalu,+Sabah&ll=4,108&z=7"),
    viewed = await open({ [idAsk]: head("Kedai Zqor, Kuala Lumpur", ',"1234567"') }, "https://www.google.com/maps/place/Kedai+Zqor/@3.1,101.6,12z/data=!4m2!3m1!1s" + ID),
    zoomed = await open({ [idAsk]: head("Kedai Zqor, Kuala Lumpur", ',"1234567"') }, zqor + "&z=12");
  ok(routed.at && routed.at.lat === 5.980438 && !routed.at.near && [viewed, zoomed].every((x) => x.at && x.at.lat === 3.13 && !x.at.near && !x.o.near && x.n.length === 1),
    "W10g a route's end and a place seen from far off are asked of Google by their own name, and its answer is no view: " + JSON.stringify([routed, viewed, zoomed]));

  /* W4 (no rest nor memory left by an earlier section) */
  placeSearchForget();
  const PHOTON = (w) => "https://photon.komoot.io/api/?q=" + encodeURIComponent(w) + "&limit=8&lang=en&lat=3.139&lon=101.687&bbox=99.6,0.8,119.3,7.4";
  const feat = (name, x, y, more = {}) => ({ type: "Feature", geometry: { type: "Point", coordinates: [x, y] }, properties: { name, ...more } });
  f = fake({ [PHOTON("Jalan Ipoh")]: { body: { features: [
    feat("Jalan Ipoh", 101.68115, 3.18935, { district: "Sentul", city: "Kuala Lumpur" }),
    feat("Jalan Ipoh", 101.68118, 3.18938, { district: "Sentul", city: "Kuala Lumpur" }),
    feat("Pavilion Kuala Lumpur", 101.712951, 3.149153, { street: "Jalan Bukit Bintang", housenumber: "168", district: "Bukit Bintang", city: "Kuala Lumpur" }),
    feat("A", 101.1, 3.1), feat("B", 101.2, 3.2), feat("C", 101.3, 3.3), feat("D", 101.4, 3.4) ] } } });
  r = await placeSearch("  Jalan   Ipoh ", f);
  ok(r.ok && f.calls.length === 1 && f.calls[0].url === PHOTON("Jalan Ipoh") && r.places.length === 5
    && JSON.stringify(r.places[0]) === JSON.stringify({ name: "Jalan Ipoh", where: "Sentul, Kuala Lumpur", lat: 3.18935, lng: 101.68115 })
    && JSON.stringify(r.places[1]) === JSON.stringify({ name: "Pavilion Kuala Lumpur", where: "168 Jalan Bukit Bintang, Bukit Bintang, Kuala Lumpur", lat: 3.14915, lng: 101.71295 }),
    "the search sends only the words, held to Malaysia and Singapore, and answers five places, one road in pieces one choice: " + JSON.stringify(r));
  f = fake({});
  const none = [await placeSearch("Pa", f), await placeSearch("https://maps.app.goo.gl/x", f), await placeSearch("3.1, 101.6", f)];
  ok(none.every((x) => !x.ok) && f.calls.length === 0, "under three letters, a link or two figures, it fetches nothing");
  /* W7: Photon's public server turned 24 of 44 searches
     away in a week. A refusal that may pass is tried three times, 300 ms and 900 ms apart; a round turned away rests Photon and says how
     long; a slow Photon is waited for once and rests nothing; a refusal that will not pass is said at once. The clock, the pause and each
     try's time limit are the test's: each try is a fetch that answers in turn, and one marked hang waits out its limit and is cut. */
  let clock = 1e9;
  const waits = [], cuts = [], now = () => clock, hold = async (ms) => { waits.push(ms); clock += ms; };
  const cut = (ms) => { cuts.push(ms); const c = new AbortController(); c.signal.ms = ms; c.signal.cut = () => c.abort(new DOMException("timed out", "TimeoutError")); return c.signal; };
  const GEO = "https://api.geoapify.com/v1/geocode/autocomplete?text=";
  const turns = (list, rest = null, geo = []) => {
    const calls = [], geoCalls = [];
    const g = async (url, init) => {
      const isGeo = url.startsWith(GEO);
      (isGeo ? geoCalls : calls).push(url);
      const a = isGeo ? (geo.length ? geo.shift() : "lost") : (list.length ? list.shift() : rest);
      if (!a || a === "lost") throw new TypeError("fixture: no answer");
      if (a === "hang") {
        if (!init || !init.signal || !init.signal.cut) throw new TypeError("fixture: no time limit");
        clock += init.signal.ms; init.signal.cut(); throw init.signal.reason;
      }
      if (a.took) clock += a.took;
      return new Response(typeof a.body === "string" ? a.body : JSON.stringify(a.body || { features: [] }), { status: a.status || 200, headers: a.after ? { "retry-after": a.after } : {} });
    };
    g.calls = calls; g.geoCalls = geoCalls;
    return g;
  };
  const FOUND = { body: { features: [feat("Kepong", 101.6365, 3.2103, { city: "Kuala Lumpur" })] } }, BUSY = { status: 503, body: "busy" };
  const o = { now, pause: hold, cut };
  const fresh = () => { placeSearchForget(); waits.length = 0; cuts.length = 0; };
  fresh(); f = turns([BUSY, BUSY, BUSY, FOUND]);
  r = await placeSearch("Kepong", f, o);
  ok(!r.ok && r.status === 503 && /busy/.test(r.error) && r.after === 12000 && f.calls.length === 3 && JSON.stringify(waits) === "[300,900]",
    "W7 a search Photon turns away is tried three times, 300 ms and then 900 ms apart, then said busy for the 12 s Photon rests: " + JSON.stringify([r, f.calls.length, waits]));
  clock += 11000; const resting = await placeSearch("Kepong", f, o);
  clock += 1500; r = await placeSearch("Kepong", f, o);
  ok(!resting.ok && resting.status === 503 && resting.after === 1000 && r.ok && r.places.length === 1 && f.calls.length === 4,
    "W7 while Photon rests a search does not ask it and says how long is left; then it asks again: " + JSON.stringify([resting, f.calls.length]));
  const tried = [];
  for (const [name, list] of [["429", [{ status: 429 }, FOUND]], ["lost", ["lost", FOUND]], ["5xx", [{ status: 500 }, FOUND]], ["408", [{ status: 408 }, FOUND]],
    ["not JSON", [{ body: "<html>busy</html>" }, FOUND]]]) {
    fresh(); f = turns(list); r = await placeSearch("Kepong", f, o);
    tried.push([name, r.ok, f.calls.length, waits.join()]);
  }
  ok(tried.every((x) => x[1] && x[2] === 2 && x[3] === "300"), "W7 a 429, no answer, a 5xx, a 408 or words that are not JSON are tried again: " + JSON.stringify(tried));
  fresh(); f = turns([{ status: 403 }, FOUND], FOUND); r = await placeSearch("Kepong", f, o);
  const blocked = [r.ok, r.status, f.calls.length, waits.length]; const stillBlocked = await placeSearch("Kepong", f, o);
  ok(JSON.stringify(blocked) === "[false,503,1,0]" && !stillBlocked.ok && f.calls.length === 1,
    "W7 a 403 is a block: never tried again, and Photon rests: " + JSON.stringify([blocked, stillBlocked.status, f.calls.length]));
  fresh(); f = turns([{ status: 503, after: "1" }, FOUND]); r = await placeSearch("Kepong", f, o);
  const waitAsked = waits.join();
  fresh(); f = turns([{ status: 429, after: "30" }], FOUND); r = await placeSearch("Kepong", f, o);
  const longAsk = [r.ok, f.calls.length, waits.length, r.after];
  clock += 29000; const still = await placeSearch("Kepong", f, o); clock += 2000; const back = await placeSearch("Kepong", f, o);
  fresh(); const g5 = turns([{ status: 429, after: "5" }], FOUND); const five = await placeSearch("Kepong", g5, o);
  fresh(); const g300 = turns([{ status: 503, after: "300" }], FOUND); const longest = await placeSearch("Kepong", g300, o); clock += 61000; const capped = await placeSearch("Kepong", g300, o);
  ok(waitAsked === "1000" && JSON.stringify(longAsk) === "[false,1,0,30000]" && !still.ok && still.status === 503 && back.ok && f.calls.length === 2
    && !five.ok && g5.calls.length === 1 && !waits.length && longest.after === 60000 && capped.ok,
    "W7 Photon's Retry-After is waited where it is 2 s or less; a longer one is not waited and rests Photon that long, a minute at most: "
    + JSON.stringify([waitAsked, longAsk, still.status, back.ok, five.ok, g5.calls.length, waits, longest.after, capped.ok]));
  fresh(); f = turns([{ status: 400 }, FOUND]); r = await placeSearch("Kepong", f, o);
  const plain = [r.ok, r.status, f.calls.length, waits.length]; r = await placeSearch("Kepong", f, o);
  ok(JSON.stringify(plain) === "[false,400,1,0]" && r.ok && f.calls.length === 2, "W7 a refusal that will not pass is said at once, not tried again, and rests nothing: " + JSON.stringify([plain, r.ok]));
  fresh(); f = turns([], { status: 503, took: 2500 }); r = await placeSearch("Kepong", f, o);
  ok(!r.ok && f.calls.length === 2 && waits.join() === "300" && cuts.join() === "6000,3200",
    "W7 a round is held to 6 s, each try given what is left of it: " + JSON.stringify([f.calls.length, waits, cuts]));
  fresh(); f = turns(["hang", FOUND]); r = await placeSearch("Kepong", f, o);
  const slow = [r.ok, r.status, f.calls.length, cuts.join()]; r = await placeSearch("Kepong", f, o);
  ok(JSON.stringify(slow) === '[false,502,1,"6000"]' && r.ok && f.calls.length === 2,
    "W7 a Photon that does not answer is waited for 6 s once, then said not to answer, and rests nothing: " + JSON.stringify([slow, r.ok]));
  /* a round already under way stops trying once another round has rested Photon */
  fresh();
  const gates = [], gate = (ms) => new Promise((done) => gates.push(() => { clock += ms; done(); }));
  const fa = turns([], BUSY), fb = turns([BUSY, BUSY, BUSY]);
  let doneA = false; const ra = placeSearch("Kepong", fa, { now, pause: gate, cut }).then((x) => { doneA = true; return x; });
  await new Promise((d) => setTimeout(d, 0));
  await placeSearch("Ipoh", fb, o);
  for (let i = 0; i < 10 && !doneA; i++) { const go = gates.shift(); if (go) go(); await new Promise((d) => setTimeout(d, 0)); }
  const rA = await ra;
  ok(!rA.ok && fa.calls.length === 1 && fb.calls.length === 3, "W7 a round under way stops once another has rested Photon: " + JSON.stringify([fa.calls.length, fb.calls.length]));
  /* and a longer rest another round set is never cut short by the round that ends after it */
  fresh(); gates.length = 0;
  const fc = turns([BUSY], BUSY), fd = turns([{ status: 429, after: "30" }]);
  let doneC = false; const rc = placeSearch("Kepong", fc, { now, pause: gate, cut }).then((x) => { doneC = true; return x; });
  await new Promise((d) => setTimeout(d, 0));
  const rD = await placeSearch("Ipoh", fd, o);
  for (let i = 0; i < 10 && !doneC; i++) { const go = gates.shift(); if (go) go(); await new Promise((d) => setTimeout(d, 0)); }
  const rC = await rc;
  ok(rD.after === 30000 && !rC.ok && rC.after === 29700 && fc.calls.length === 1,
    "W7 a longer rest another round set is never cut short by the round that ends after it: " + JSON.stringify([rD.after, rC.after, fc.calls.length]));
  /* W8: Salt Admin's route (keep) has what was found held ten minutes, 200 searches at most, in the Worker's own memory */
  const k = { ...o, keep: true };
  fresh(); f = turns([FOUND, FOUND]);
  const first = await placeSearch("Kepong", f, k);
  if (first.places) first.places[0].name = "Changed";
  const again = await placeSearch("  kepong ", f, k);
  if (again.places) again.places[0].name = "Changed too";
  const third = await placeSearch("KEPONG", f, k);
  clock += 600001; const later = await placeSearch("Kepong", f, k);
  ok(first.ok && again.ok && again.places && !!third.places && third.places[0].name === "Kepong" && later.ok && f.calls.length === 2,
    "W8 the same words within ten minutes ask Photon nothing and answer a copy of what it found; after ten minutes they ask again: " + JSON.stringify([third, f.calls.length]));
  fresh(); f = turns([], FOUND);
  await placeSearch("Kepong", f, k); clock += 600001; await placeSearch("Ipoh", f, k);
  const swept = placeSearchHeld();
  fresh(); f = turns([], FOUND);
  await placeSearch("Kepong", f, o); await placeSearch("Kepong", f, o);
  ok(swept === 1 && f.calls.length === 2 && placeSearchHeld() === 0,
    "W8 an answer past ten minutes is let go at the next search; a route that does not keep (a customer's) holds nothing: " + JSON.stringify([swept, f.calls.length, placeSearchHeld()]));
  fresh(); f = turns([{ body: { features: [] } }, FOUND]);
  const none8 = await placeSearch("Kepong", f, k), heldNone = placeSearchHeld(); r = await placeSearch("Kepong", f, k);
  ok(none8.ok && !none8.places.length && heldNone === 0 && r.ok && r.places.length === 1 && f.calls.length === 2,
    "W8 nothing found is not held, so the same words ask again: " + JSON.stringify([heldNone, r.places && r.places.length, f.calls.length]));
  fresh(); f = turns([], FOUND);
  for (let i = 0; i <= 200; i++) await placeSearch("Town " + i, f, k);
  const full = f.calls.length;
  await placeSearch("Town 200", f, k); await placeSearch("Town 1", f, k); const kept = f.calls.length; await placeSearch("Town 0", f, k);
  ok(full === 201 && kept === 201 && f.calls.length === 202, "W8 at most 200 searches are held, the oldest let go first: " + JSON.stringify([full, kept, f.calls.length]));
  /* W9 ("Yes, add Geoapify"): where Photon fails or rests and the route gives the key, the words go to Geoapify once */
  const KEY = "0123456789abcdef0123456789abcdef";
  const GEOFOUND = { body: { type: "FeatureCollection", features: [
    { type: "Feature", geometry: { type: "Point", coordinates: [101.6528, 3.2071] }, properties: { name: "Kepong Baru", suburb: "Kepong", city: "Kuala Lumpur", state: "Kuala Lumpur", lat: 3.2071, lon: 101.6528 } },
    { type: "Feature", geometry: { type: "Point", coordinates: [101.6935, 3.1708] }, properties: { housenumber: "12", street: "Jalan Ipoh", suburb: "Sentul", city: "Kuala Lumpur" } }] } };
  const kk = { ...o, key: KEY };
  fresh(); f = turns([BUSY, BUSY, BUSY], null, [GEOFOUND]);
  r = await placeSearch("Kepong", f, kk);
  ok(r.ok && r.from === "geoapify" && f.calls.length === 3 && f.geoCalls.length === 1
    && f.geoCalls[0] === GEO + "Kepong&lang=en&limit=8&filter=countrycode:my,sg&bias=proximity:101.687,3.139&apiKey=" + KEY && cuts.at(-1) === 3000
    && JSON.stringify(r.places) === JSON.stringify([{ name: "Kepong Baru", where: "Kepong, Kuala Lumpur", lat: 3.2071, lng: 101.6528 }, { name: "12 Jalan Ipoh", where: "Sentul, Kuala Lumpur", lat: 3.1708, lng: 101.6935 }]),
    "W9 where Photon turns the words away, Geoapify is asked them once, held to Malaysia and Singapore, 3 s, its places said to be its own: " + JSON.stringify([r, f.geoCalls]));
  f = turns([FOUND], null, [GEOFOUND]); r = await placeSearch("Ipoh", f, kk);
  ok(r.ok && r.from === "geoapify" && f.calls.length === 0 && f.geoCalls.length === 1, "W9 while Photon rests, Geoapify is asked and Photon is not: " + JSON.stringify([f.calls.length, f.geoCalls.length]));
  f = turns([], null, ["lost"]); r = await placeSearch("Sentul", f, kk);
  ok(!r.ok && r.status === 503 && r.after > 0 && f.geoCalls.length === 1, "W9 where Geoapify fails too, the search is said busy for what is left of the rest: " + JSON.stringify(r));
  fresh(); f = turns([{ body: { features: [] } }, FOUND], null, [GEOFOUND, GEOFOUND]); r = await placeSearch("Kepong", f, kk);
  const photonEmpty = [r.ok, r.places.length, r.from || ""];
  fresh(); f.calls.length = 0; r = await placeSearch("Kepong", f, kk);
  ok(JSON.stringify(photonEmpty) === '[true,0,""]' && r.ok && !r.from && f.geoCalls.length === 0, "W9 Geoapify is never asked while Photon answers, even with nothing: " + JSON.stringify([photonEmpty, f.geoCalls.length]));
  const asked = [];
  for (const key of [undefined, "", "not a key!", "short1"]) { fresh(); f = turns([BUSY, BUSY, BUSY], null, [GEOFOUND]); r = await placeSearch("Kepong", f, { ...o, key }); asked.push(f.geoCalls.length + ":" + (r.ok ? "ok" : r.status)); }
  ok(asked.join() === "0:503,0:503,0:503,0:503", "W9 with no key, or one not shaped as a key, Geoapify is never asked: " + JSON.stringify(asked));
  fresh(); f = turns([BUSY, BUSY, BUSY], null, [GEOFOUND]);
  await placeSearch("Kepong", f, { ...kk, keep: true }); r = await placeSearch("kepong", f, { ...kk, keep: true });
  ok(r.ok && r.from === "geoapify" && f.geoCalls.length === 1 && f.calls.length === 3, "W9 what Geoapify found is held as its own: " + JSON.stringify([r.from, f.geoCalls.length]));
  placeSearchForget();

  /* W5 */
  placeSearchForget();
  const real = globalThis.fetch;
  const routeCalls = [];
  globalThis.fetch = async (url) => { routeCalls.push(String(url)); return new Response(JSON.stringify({ features: [] }), { status: 200 }); };
  try {
    const call = async (path, method, body, who = OWNER) => handleMaker(new Request("https://counter.test" + path, { method, ...(body ? { body: JSON.stringify(body) } : {}) }), {}, path, who);
    const got = await call("/all/maker/geo/search", "POST", { q: "Kepong" }), j = await got.json();
    const refused = [await call("/all/maker/geo/search", "GET"), await call("/all/maker/geo/search", "POST", { q: "Kepong", code: "CK4-SEN" }),
      await call("/all/maker/geo/open", "POST", { url: "https://maps.apple/p/x", u: "a" }), await call("/all/maker/geo/search", "POST", { q: "Kepong" }, { email: "someone@else.test" })].map((x) => x.status);
    ok(got.status === 200 && j.ok && Array.isArray(j.places) && routeCalls.length === 1 && JSON.stringify(refused) === "[405,400,400,403]",
      "the routes take a POST of the one field only, behind the owner's gate: " + JSON.stringify([got.status, refused, routeCalls.length]));
  } finally { globalThis.fetch = real; }
  /* his route keeps what it found, says how long Photon rests, and asks Geoapify with the Worker's own secret */
  placeSearchForget();
  const geoRoute = [];
  globalThis.fetch = async (url) => {
    const u = String(url); geoRoute.push(u.slice(0, 40));
    if (u.startsWith("https://photon.komoot.io/")) return new Response("busy", { status: 503 });
    return new Response(JSON.stringify(GEOFOUND.body), { status: 200 });
  };
  try {
    const call = async (body, env) => handleMaker(new Request("https://counter.test/all/maker/geo/search", { method: "POST", body: JSON.stringify(body) }), env, "/all/maker/geo/search", OWNER);
    const busy = await call({ q: "Kepong" }, {}), bj = await busy.json();
    const viaGeo = await call({ q: "Kepong" }, { GEOAPIFY_KEY: " " + KEY + "\n" }), gj = await viaGeo.json();
    const n = geoRoute.length; const heldGeo = await (await call({ q: "kepong" }, { GEOAPIFY_KEY: KEY })).json();
    ok(busy.status === 503 && !bj.ok && bj.after > 10000 && bj.after <= 12000 && viaGeo.status === 200 && gj.from === "geoapify" && gj.places.length === 2
      && geoRoute.filter((x) => x.startsWith("https://photon")).length === 3 && geoRoute.filter((x) => x.startsWith("https://api.geoapify")).length === 1
      && heldGeo.from === "geoapify" && geoRoute.length === n && !JSON.stringify([bj, gj, heldGeo]).includes(KEY),
      "W10 his route says how long Photon rests, asks Geoapify with the Worker's key (one pasted with a space or a line end too), keeps what it found, and never hands the key back: " + JSON.stringify([busy.status, bj, gj.from, geoRoute]));
  } finally { globalThis.fetch = real; placeSearchForget(); }

  /* U1 to U4: Salt Admin's Place field */
  const searched = [], opened = []; let nearPlace = false;
  const p = await richOwnerPage({ pageWork, extra: (route, body) => {
    if (route === "/all/maker/points") return { ok: true, points: { v: 1, list: [] }, examples: [] };
    if (route === "/all/maker/geo/search") { searched.push(body); return { ok: true, places: [
      { name: "Pavilion Kuala Lumpur", where: "Bukit Bintang, Kuala Lumpur", lat: 3.14915, lng: 101.71295 },
      { name: "Pavilion Damansara Heights", where: "Damansara Heights, Kuala Lumpur", lat: 3.146, lng: 101.66333 }] }; }
    if (route === "/all/maker/geo/open") { opened.push(body); return { ok: true, location: "https://maps.apple.com/?ll=3.1488291,101.7134266&q=Pavilion%20Kuala%20Lumpur", ...(nearPlace ? { near: true } : {}) }; }
    return undefined;
  } });
  try {
    await p.work.quiet();
    byAct(p.d, "nav.shop").click(); await p.work.quiet(); byAct(p.d, "part.shop.hours").click(); await p.work.quiet();
    const place = () => byAct(p.d, "points.place"), list = () => p.d.getElementById("makerPointsFound");
    /* the harness holds the page's timers: a pause is the pending 350ms timers run, so typing on before it lets the earlier one go */
    const type = (v) => { place().value = v; place().dispatchEvent(new p.w.Event("input", { bubbles: true })); };
    const pause = async () => { p.timers.filter((x) => x.ms === 350 && !x.off).forEach((x) => { x.off = true; x.f(); }); await p.work.quiet(); };
    type("Pa"); type("Pav"); type("Pavi"); await pause();
    const rows = [...list().querySelectorAll('[role="option"]')];
    ok(JSON.stringify(searched) === JSON.stringify([{ q: "Pavi" }]) && list().getAttribute("role") === "listbox" && place().getAttribute("role") === "combobox"
      && place().getAttribute("aria-expanded") === "true" && rows.length === 2 && t(rows[0].querySelector(".amb-setting__name")) === "Pavilion Kuala Lumpur"
      && t(rows[0].querySelector(".amb-setting__value")) === "Bukit Bintang, Kuala Lumpur" && list().previousElementSibling === place().closest("label"),
      "three letters and a pause ask the search once; the places stand as rows under Place: " + JSON.stringify([searched, rows.map(t)]));
    /* U2 */
    rows[0].click(); await p.work.quiet();
    ok(place().value === "3.14915, 101.71295" && t(p.d.querySelector(".apoints-picked")) === "Pavilion Kuala Lumpur, Bukit Bintang, Kuala Lumpur" && !list().children.length
      && place().getAttribute("aria-expanded") === "false", "a tap puts its point in Place, names it under the list, and shuts the list");
    /* U3 */
    type("Pavil"); await pause();
    const key = (k) => place().dispatchEvent(new p.w.KeyboardEvent("keydown", { key: k, bubbles: true }));
    key("ArrowDown"); key("ArrowDown");
    const sel = place().getAttribute("aria-activedescendant");
    key("Enter"); await p.work.quiet();
    const chose = place().value;
    type("Pavili"); await pause(); key("Escape");
    ok(sel === "makerPointsHit1" && chose === "3.14600, 101.66333" && !list().children.length, "the arrows and Enter choose too, and Escape shuts the list: " + JSON.stringify([sel, chose]));
    /* U4 */
    byAct(p.d, "points.code").value = "C4";
    place().value = "Pavilion https://maps.apple/p/AbC.dEf";
    byAct(p.d, "points.add").click(); await new Promise((d) => setTimeout(d, 30)); await p.work.quiet();
    ok(JSON.stringify(opened) === JSON.stringify([{ url: "https://maps.apple/p/AbC.dEf" }]) && [...p.d.querySelectorAll("#makerPoints [data-point]")].map(t).join() === "C4"
      && /3[.]14883, 101[.]71343/.test(t(p.d.getElementById("makerPoints"))), "Add point with an Apple short link opens it on the Worker and adds its point");
    /* U20: an area is no collection point */
    nearPlace = true; byAct(p.d, "points.code").value = "B7"; place().value = "https://maps.apple/p/AbC.dEf";
    byAct(p.d, "points.add").click(); await new Promise((d) => setTimeout(d, 30)); await p.work.quiet(); nearPlace = false;
    ok([...p.d.querySelectorAll("#makerPoints [data-point]")].map(t).join() === "C4" && /That link shows an area, not a place/.test(t(p.d.getElementById("makerPointsMessage"))),
      "U20 a link that shows an area is no collection point, and says so: " + t(p.d.getElementById("makerPointsMessage")));
    /* Use my location beside the field, and the same field on Add ID,
       Amend ID and a filed place */
    const asked = [];
    Object.defineProperty(p.w.navigator, "geolocation", { configurable: true, value: { getCurrentPosition(okf, nof, opts) { asked.push(opts); okf({ coords: { latitude: 3.0738, longitude: 101.7255 } }); } } });
    byAct(p.d, "points.here").click(); await p.work.quiet();
    ok(place().value === "3.07380, 101.72550" && asked.length === 1 && asked[0].maximumAge === 0 && /Your location/.test(t(p.d.querySelector(".apoints-picked"))),
      "U5 Use my location reads the phone once, fresh, and puts its point in Place as two figures: " + JSON.stringify([place().value, asked]));
    /* a refusal says which it was and this device's way out; a computer that could not place itself says so once */
    const kept = p.w.navigator.geolocation;
    const refuse = (code) => Object.defineProperty(p.w.navigator, "geolocation", { configurable: true, value: { getCurrentPosition(okf, nof) { nof({ code }); } } });
    refuse(2); byAct(p.d, "points.here").click(); await p.work.quiet();
    const offSaid = t(p.d.querySelector(".apoints-picked"));
    refuse(1); byAct(p.d, "points.here").click(); await p.work.quiet();
    const noSaid = t(p.d.querySelector(".apoints-picked"));
    ok(offSaid === DEVICE.LOCATE.offDesk && noSaid === "Location is blocked for this page. " + DEVICE.LOCATE.deskTab.replace(/[{]browser[}]/g, "the browser"),
      "U5b a refusal says which it was and the way to allow it here, and a computer that could not place itself says so once: " + JSON.stringify([offSaid, noSaid]));
    Object.defineProperty(p.w.navigator, "geolocation", { configurable: true, value: kept });
    /* Record is retired; the forms are drawn on the first home that opens one, so New customer's row wakes them and each form is read where it stands */ await wakeForms(p.d, p.work);
    const form = (title) => [...p.d.querySelectorAll("#makerInputs section.maker-input")].find((s) => s.querySelector("h3").textContent === title) || null;
    const fields = [["New customer", "record.add-id.link", "makerIdLinkFound"], ["Change a name or place", "record.amend-id.link", "makerAmendLinkFound"], ["Place on the map", "record.place.link", "makerPlaceLinkFound"]];
    const seen = fields.map(([title, act, id]) => { const f = form(title), i = f && byAct(f, act), h = f && byAct(f, act.replace(/[.]link$/, ".link.here"));
      return !!i && i.getAttribute("role") === "combobox" && i.placeholder === "Search, or paste a link" && !!h && !!p.d.getElementById(id); });
    ok(seen.every(Boolean), "U6 Add ID, Amend ID and a filed place each take the one place field, search and Use my location: " + JSON.stringify(seen));
    const idl = byAct(form("New customer"), "record.add-id.link"), before = searched.length;
    idl.value = "Pavi"; idl.dispatchEvent(new p.w.Event("input", { bubbles: true })); await pause();
    const hit = p.d.querySelector("#makerIdLinkFound [role=option]");
    if (hit) { hit.click(); await p.work.quiet(); }
    byAct(form("Change a name or place"), "record.amend-id.link.here").click(); await p.work.quiet();
    ok(searched.length === before + 1 && idl.value === "3.14915, 101.71295" && byAct(form("Change a name or place"), "record.amend-id.link").value === "3.07380, 101.72550",
      "U7 a place searched on Add ID puts its point there, and Use my location on Amend ID its own: " + JSON.stringify([idl.value, searched.length - before]));
  } catch (e) { ok(false, "a section stopped on an error: " + (e && e.message)); } finally { p.w.close(); }

  /* a link the opener cannot follow says why on Place on the map, never the general sentence */
  let opens = false;
  const q = await richOwnerPage({ pageWork, slip: true, extra: (route) => route === "/all/maker/geo/expand" ? (opens ? { ok: true, location: LONG } : { ok: false, error: "The link did not lead to a point." })
    : route === "/all/maker/inputs/place" ? { ok: false, error: "A public locality must be on the official place list or gazetteer; exact addresses stay encrypted." } : undefined });
  try {
    await q.work.quiet();
    const click = async (e) => { if (e) e.click(); await q.work.quiet(); };
    /* Record is retired; the forms are drawn on the first home that opens one, so New customer's row wakes them and each form is read where it stands */ await wakeForms(q.d, q.work);
    const pf = [...q.d.querySelectorAll("#makerInputs section.maker-input")].find((s) => s.querySelector("h3").textContent === "Place on the map");
    await click(pf && byAct(pf, "vault.unlock")); const pass = byAct(q.d, "vault.passphrase"); if (pass) pass.value = q.slipPass; await click(byAct(q.d, "vault.open"));
    const who = pf && byAct(pf, "record.place.party"), link = pf && byAct(pf, "record.place.link");
    if (who && who.options.length > 1) who.value = who.options[1].value;
    if (link) link.value = "https://maps.app.goo.gl/Gone01";
    await click(pf && byAct(pf, "record.place.send"));
    const said = pf ? [...pf.querySelectorAll('[role="status"]')].map(t).join(" / ") : "";
    ok(/That link did not lead to a map point[.] Paste the full link, or tap Use my location[.]/.test(said) && !/could not do that/.test(said),
      "U8 a short link that leads to no point says so on Place on the map: " + said);
    /* the Desk's locality refusal, which his tap met once the link opened, in plain words too */
    opens = true;
    const loc = pf && byAct(pf, "record.place.locality");
    if (loc) loc.value = "Bandar Tun Razak, Kuala Lumpur";
    if (link) link.value = "https://maps.app.goo.gl/Gone02";
    await click(pf && byAct(pf, "record.place.send"));
    const said9 = pf ? [...pf.querySelectorAll('[role="status"]')].map(t).join(" / ") : "";
    ok(/That place cannot be filed beside a point[.] Choose another from the list[.]/.test(said9) && !/could not do that/.test(said9),
      "U9 the Desk's locality refusal says so on Place on the map: " + said9);
  } catch (e) { ok(false, "U8 stopped on an error: " + (e && e.message)); } finally { q.w.close(); }

  /* U19, on a page of its own: a refused save is kept and sent again as it was */
  let areaTo = "";
  const r19 = await richOwnerPage({ pageWork, slip: true, extra: (route) => route === "/all/maker/geo/expand" ? { ok: true, location: areaTo, near: true } : undefined });
  try {
    await r19.work.quiet();
    const click = async (e) => { if (e) e.click(); await r19.work.quiet(); }; await wakeForms(r19.d, r19.work);
    const pf = [...r19.d.querySelectorAll("#makerInputs section.maker-input")].find((x) => x.querySelector("h3").textContent === "Place on the map");
    await click(pf && byAct(pf, "vault.unlock")); const pass = byAct(r19.d, "vault.passphrase"); if (pass) pass.value = r19.slipPass; await click(byAct(r19.d, "vault.open"));
    const who = pf && byAct(pf, "record.place.party"), link = pf && byAct(pf, "record.place.link"), loc = pf && byAct(pf, "record.place.locality");
    if (who && who.options.length > 1) who.value = who.options[1].value;
    if (loc) loc.value = "Bandar Tun Razak, Kuala Lumpur";
    /* U19: a link that shows an area is never filed as their point */
    areaTo = "https://maps.google.com/?ll=3.13,101.68";
    const sent19 = r19.posts.filter((x) => x.route === "/all/maker/inputs/place").length;
    if (link) { link.value = "https://maps.app.goo.gl/Area01"; link.dispatchEvent(new r19.w.Event("input", { bubbles: true })); }
    await click(pf && byAct(pf, "record.place.send"));
    const said19 = pf ? [...pf.querySelectorAll('[role="status"]')].map(t).join(" / ") : "", none19 = r19.posts.filter((x) => x.route === "/all/maker/inputs/place").length === sent19;
    areaTo = "https://maps.google.com/?q=Zqor+Jaya&ll=3.13,101.68";
    if (link) { link.value = "https://maps.app.goo.gl/Area02"; link.dispatchEvent(new r19.w.Event("input", { bubbles: true })); }
    await click(pf && byAct(pf, "record.place.send"));
    const kept19 = r19.posts.filter((x) => x.route === "/all/maker/inputs/place").at(-1), env19 = kept19 && kept19.body.addrVault; let had19 = null;
    try {
      const key = await webcrypto.subtle.deriveKey({ name: "PBKDF2", salt: Buffer.from(env19.salt, "base64"), iterations: 150000, hash: "SHA-256" },
        await webcrypto.subtle.importKey("raw", new TextEncoder().encode(r19.slipPass), "PBKDF2", false, ["deriveKey"]), { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
      had19 = JSON.parse(new TextDecoder().decode(await webcrypto.subtle.decrypt({ name: "AES-GCM", iv: Buffer.from(env19.iv, "base64") }, key, Buffer.from(env19.ct, "base64"))))[who.value];
    } catch (e) { had19 = String(e); }
    ok(/That link shows an area, not a place[.] Drop a pin on the spot and paste its link[.]/.test(said19) && none19 && had19 && had19.addr === "Zqor Jaya" && had19.lat === null && had19.lng === null,
      "U19 a link that shows an area is refused with no words of its own, and filed as its words alone, never as their point: " + JSON.stringify([said19, none19, had19]));
  } catch (e) { ok(false, "U19 stopped on an error: " + (e && e.message)); } finally { r19.w.close(); }

  /* U10 to U18: THE FIELD ASKS AGAIN FOR HIM. While the
     Worker says Photon rests, the field waits the rest out and asks again; a search with no answer is asked again 3, 8 and 16 seconds on;
     what the Worker found is held for the field's life, Geoapify's with its credit; nothing asked before a shut list redraws it. */
  let geoMode = "down", release = null;
  const asks = [];
  const KB = (q) => ({ name: q + " Baru", where: "Kepong, Kuala Lumpur", lat: 3.2071, lng: 101.6528 });
  const m = await richOwnerPage({ pageWork, extra: (route, body) => {
    if (route === "/all/maker/points") return { ok: true, points: { v: 1, list: [] }, examples: [] };
    if (route !== "/all/maker/geo/search") return undefined;
    asks.push(body.q);
    if (geoMode === "down") return { refuse: "The place search is busy for a moment.", status: 503, detail: { after: 12000 } };
    if (geoMode === "long") return { refuse: "The place search is busy for a moment.", status: 503, detail: { after: 300000 } };
    if (geoMode === "slow") return { refuse: "The place search did not answer.", status: 502 };
    if (geoMode === "many") return { refuse: "Too many searches.", status: 429 };
    if (geoMode === "lost") return Promise.reject(new Error("fixture: the answer was lost"));
    if (geoMode === "refused") return { refuse: "The place search refused those words.", status: 400 };
    if (geoMode === "ended") return { refuse: "Sign in again.", status: 401 };
    if (geoMode === "empty") return { ok: true, places: [] };
    if (geoMode === "geo") return { ok: true, places: [{ name: "Jinjang Utara", where: "Kepong, Kuala Lumpur", lat: 3.2139, lng: 101.6577 }], from: "geoapify" };
    if (geoMode === "held") return new Promise((done) => { release = () => done({ ok: true, places: [KB(body.q)] }); });
    if (geoMode === "heldBusy") return new Promise((done) => { release = () => done({ refuse: "The place search is busy for a moment.", status: 503, detail: { after: 12000 } }); });
    return { ok: true, places: [KB(body.q)] };
  } });
  try {
    await m.work.quiet();
    byAct(m.d, "nav.shop").click(); await m.work.quiet(); byAct(m.d, "part.shop.hours").click(); await m.work.quiet();
    const place = () => byAct(m.d, "points.place"), list = () => m.d.getElementById("makerPointsFound");
    const type = (v) => { place().value = v; place().dispatchEvent(new m.w.Event("input", { bubbles: true })); };
    const key = (k) => place().dispatchEvent(new m.w.KeyboardEvent("keydown", { key: k, bubbles: true }));
    const settle = async () => { await m.work.quiet(); await new Promise((d) => setTimeout(d, 20)); await m.work.quiet(); };
    const fire = async (ms) => { m.timers.filter((x) => x.ms === ms && !x.off).forEach((x) => { x.off = true; x.f(); }); await settle(); };
    const open = (ms) => m.timers.filter((x) => x.ms === ms && !x.off).length;
    /* a search held on its way: the page is never quiet until it lands, so only the pause runs and the request leaves */
    const fireHeld = async () => { m.timers.filter((x) => x.ms === 350 && !x.off).forEach((x) => { x.off = true; x.f(); }); await new Promise((d) => setTimeout(d, 20)); };
    const rows = () => [...list().querySelectorAll('[role="option"]')].map((r) => t(r.querySelector(".amb-setting__name")) + "|" + t(r.querySelector(".amb-setting__value")));
    const note = () => t(list().querySelector('li[role="presentation"]:not(:has(button))'));
    const BUSY = "The map search is busy, so it will be asked again. A pasted link works now.";
    const CREDIT = "Map data © OpenStreetMap contributors.";
    /* Geoapify's free plan asks for a Powered by Geoapify link beside its places, and OpenStreetMap's licence for its credit */
    const link = () => { const a = list().querySelector("a.apoints-credit"); return a ? [t(a), a.getAttribute("href"), a.getAttribute("target"), a.getAttribute("rel"), !!a.getAttribute("data-act"), a.closest("li") === list().lastElementChild] : null; };
    const LINK = JSON.stringify(["Powered by Geoapify", "https://www.geoapify.com/", "_blank", "noopener", true, true]);
    /* U10 */
    type("Kepo"); await fire(350);
    const busy = [rows().length, note(), open(12250), open(3000), place().getAttribute("aria-expanded")];
    geoMode = "up"; await fire(12250);
    ok(JSON.stringify(asks) === '["Kepo","Kepo"]' && JSON.stringify(busy) === JSON.stringify([0, BUSY, 1, 0, "false"])
      && JSON.stringify(rows()) === '["Kepo Baru|Kepong, Kuala Lumpur"]' && !note() && place().getAttribute("aria-expanded") === "true",
      "U10 while Photon rests the field says it will ask again, waits the Worker's rest out, then draws what the map found: " + JSON.stringify([asks, busy, rows(), note()]));
    geoMode = "slow"; type("Sego"); await fire(350);
    const s1 = [note(), open(3000)];
    geoMode = "lost"; await fire(3000);
    const s2 = [note(), open(8000)];
    geoMode = "up"; await fire(8000);
    ok(JSON.stringify(asks.slice(2)) === '["Sego","Sego","Sego"]' && JSON.stringify(s1) === JSON.stringify([BUSY, 1]) && JSON.stringify(s2) === JSON.stringify([BUSY, 1])
      && JSON.stringify(rows()) === '["Sego Baru|Kepong, Kuala Lumpur"]',
      "U10 a search that did not answer, or an answer lost on the way, is asked again 3 s and then 8 s on: " + JSON.stringify([asks.slice(2), s1, s2, rows()]));
    geoMode = "long"; type("Pudu"); await fire(350);
    const capped = open(60250);
    geoMode = "many"; type("Puduraya"); await fire(350);
    const many = [note(), open(3000), open(60250)];
    ok(capped === 1 && JSON.stringify(many) === JSON.stringify([BUSY, 1, 0]),
      "U10 a rest longer than a minute is waited a minute at most, typing on lets it go, and a 429 is asked again: " + JSON.stringify([capped, many]));
    const b10 = asks.length; key("Escape");
    const esc = [list().children.length, open(3000)]; await fire(3000);
    ok(JSON.stringify(esc) === "[0,0]" && asks.length === b10 && !list().children.length,
      "U10 Escape shuts a list that shows only its note, and the asking again goes with it: " + JSON.stringify([esc, asks.length - b10]));
    /* U11 */
    geoMode = "up"; type("Kepon"); await fire(350);
    const before11 = asks.length;
    type("Kepo"); await fire(350); const r1 = rows();
    type("KEPO"); await fire(350);
    ok(asks.length === before11 && JSON.stringify(r1) === '["Kepo Baru|Kepong, Kuala Lumpur"]' && JSON.stringify(rows()) === JSON.stringify(r1),
      "U11 words the field already asked, in any case, answer what the map found and ask nothing: " + JSON.stringify([asks.length - before11, r1]));
    geoMode = "geo"; type("Jinjang"); await fire(350);
    const g1 = [rows(), note(), place().getAttribute("aria-expanded")], l1 = JSON.stringify(link());
    type("Kepo"); await fire(350); const plain = note(), plainLink = link();
    const before11b = asks.length;
    type("Jinjang"); await fire(350);
    ok(JSON.stringify(g1) === JSON.stringify([["Jinjang Utara|Kepong, Kuala Lumpur"], CREDIT, "true"]) && plain === "" && asks.length === before11b && note() === CREDIT
      && l1 === LINK && plainLink === null && JSON.stringify(link()) === LINK,
      "U11 places Geoapify found carry OpenStreetMap's credit and a Powered by Geoapify link under the list, from the field's memory too, and Photon's carry neither: " + JSON.stringify([g1, l1, plain, plainLink, note(), link()]));
    /* U12 */
    type("Kepo"); await fire(350);
    geoMode = "held"; type("Ampang"); await fireHeld();
    const shown12 = rows().length;
    key("Escape"); const shut12 = list().children.length;
    release(); await settle();
    ok(shown12 === 1 && shut12 === 0 && !list().children.length && place().getAttribute("aria-expanded") === "false",
      "U12 Escape while a search is on its way shuts the list, and the answer that comes after draws nothing: " + JSON.stringify([shown12, shut12, rows()]));
    geoMode = "up"; type("Kepo"); await fire(350);
    geoMode = "heldBusy"; type("Ampangz"); await fireHeld();
    key("Escape"); release(); await settle();
    ok(!list().children.length && open(12250) === 0,
      "U12 a busy answer that lands after the list shut neither draws nor asks again: " + JSON.stringify([note(), open(12250)]));
    type("Kepo"); await fire(350);
    const back = rows().length;
    geoMode = "held"; type("Ampangs"); await fireHeld();
    list().querySelector('[role="option"]').click();
    const chose12 = place().value;
    release(); await settle();
    ok(back === 1 && chose12 === "3.20710, 101.65280" && !list().children.length,
      "U12 a list shut draws again from memory, and a tap while a search is on its way puts its point in Place, the answer after drawing nothing: " + JSON.stringify([back, chose12, rows()]));
    type("Kepo"); await fire(350);
    type("Kepon"); const paused = open(350);
    list().querySelector('[role="option"]').click(); await settle();
    const after12 = open(350); await fire(350);
    ok(paused === 1 && after12 === 0 && !list().children.length,
      "U12 a tap inside the pause lets the search waiting there go, so the list stays shut: " + JSON.stringify([paused, after12, list().children.length]));
    geoMode = "down"; type("Kepong Ku"); await fire(350);
    const pend = open(12250);
    type("Kepong K"); const gone1 = open(12250);
    await fire(350); const pend2 = open(12250);
    type("Pa");
    ok(pend === 1 && gone1 === 0 && pend2 === 1 && open(12250) === 0 && !list().children.length,
      "U12 typing on, or words too short to search, let the asking again go: " + JSON.stringify([pend, gone1, pend2, open(12250)]));
    geoMode = "up"; type("Kepo"); await fire(350);
    key("ArrowDown"); const sel = place().getAttribute("aria-activedescendant");
    type("Kepo "); await fire(350);
    const kept = place().getAttribute("aria-activedescendant");
    key("Enter"); await settle();
    const enter = place().value;
    type("Kepo"); await fire(350); key("ArrowDown");
    type("Kepon"); await fire(350);
    ok(sel === "makerPointsHit0" && kept === sel && enter === "3.20710, 101.65280" && rows().length === 1 && !place().hasAttribute("aria-activedescendant"),
      "U12 the same rows again keep the row the arrows chose, so Enter takes it; new rows forget it: " + JSON.stringify([sel, kept, enter, place().getAttribute("aria-activedescendant")]));
    /* U13 */
    geoMode = "empty"; type("Zzqx"); await fire(350);
    ok(rows().length === 0 && note() === "No place found. Paste a link instead." && open(3000) === 0 && open(12250) === 0,
      "U13 a map that finds nothing says so, and asks nothing again: " + JSON.stringify([rows(), note()]));
    const b13 = asks.length; type("Zzqxy"); type("Zzqx"); await fire(350);
    ok(asks.length === b13 + 1, "U13 nothing found is not held, so the same words ask again: " + (asks.length - b13));
    /* U14 */
    geoMode = "slow"; const before14 = asks.length;
    type("Semenyih"); await fire(350);
    const n0 = note(), t1 = open(3000); await fire(3000); const t2 = open(8000); await fire(8000); const t3 = open(16000); await fire(16000);
    ok(asks.length - before14 === 4 && n0 === BUSY && t1 === 1 && t2 === 1 && t3 === 1
      && note() === "The place search is not answering. Paste a link instead." && [3000, 8000, 16000].every((ms) => open(ms) === 0),
      "U14 a search that does not answer is asked again 3, 8 and 16 s on, then said not to answer: " + JSON.stringify([asks.length - before14, n0, note()]));
    /* U15 */
    geoMode = "refused"; type("Thea"); await fire(350);
    ok(note() === "The place search could not take those words. Paste a link instead." && open(3000) === 0 && open(12250) === 0,
      "U15 a refusal that will not pass is said at once and not asked again: " + note());
    /* U16 */
    geoMode = "slow"; type("Pudu Sentral"); await fire(350);
    const lab = place().closest("label"), home = lab.parentNode, next = lab.nextSibling, b16 = asks.length, t16 = open(3000);
    lab.remove(); geoMode = "up"; await fire(3000);
    home.insertBefore(lab, next);
    ok(t16 === 1 && asks.length === b16, "U16 a field no longer on the page asks nothing again: " + JSON.stringify([t16, asks.length - b16]));
    /* U17 */
    const b17 = asks.length;
    for (let i = 0; i < 61; i++) { type("Town " + i); await fire(350); }
    const after61 = asks.length - b17;
    type("Town 1"); await fire(350); const kept17 = asks.length - b17;
    type("Town 0"); await fire(350);
    ok(after61 === 61 && kept17 === 61 && asks.length - b17 === 62,
      "U17 the field holds sixty searches, the oldest let go first: " + JSON.stringify([after61, kept17, asks.length - b17]));
    /* U18, last: the page's sign-in has ended after it */
    geoMode = "ended"; const b18 = asks.length;
    type("Cheras"); await fire(350);
    ok(asks.length - b18 === 1 && !list().children.length && [3000, 12250].every((ms) => open(ms) === 0),
      "U18 an ended sign-in is the page's to say: the field draws nothing and asks nothing again: " + JSON.stringify([asks.length - b18, list().children.length]));
  } catch (e) { ok(false, "U10 stopped on an error: " + (e && e.message)); } finally { m.w.close(); }
}
