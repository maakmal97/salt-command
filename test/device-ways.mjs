/* test/device-ways.mjs: EVERY DEVICE AND BROWSER TOLD ITS OWN WAY, AND EVERY SURFACE SAVABLE AS AN APP (his word that the
 * app runs on iPhones, Android phones in Chrome, Samsung Internet, Edge, Firefox and Brave, tablets and laptops, that light and dark
 * differed between them, and that notifications must be clear and told apart). Each assertion is proved red by its own mutation
 * (test/device-ways.mutations.json). Every agent string is a browser's published form; nothing here names a person or a place.
 *   E  the engine (engine/device.mjs): each pairing read as its device and browser, and given its way to notifications and to an install
 *   L  the location: each pairing told its own way to let a page read where it is, and to turn its location on
 *   W  the words: every way has the Desk and Salt Admin's line and the Counter's key, and no slot is left unfilled
 *   C  the carried copy: the page's DEVICE (stmt/page.js DEVICE_JS) answers as the engine does for every pairing
 *   M  the apps: the Desk's manifest is asked for with its cookie and says dark; no manifest holds a tablet upright; the saved iPhone app's
 *      clock reads on a light page */
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import DEVICE from "../engine/device.mjs";
import { DEVICE_JS, landingPage } from "../stmt/page.js";
import { EN, WORDS } from "../stmt/words.js";
import { ADMIN_OFFLINE, ADMIN_NEWS, ADMIN_FALLBACK } from "../stmt/admin-sw.js";
import { AMB_THEME } from "../stmt/statement-css.js";
import { surface } from "./test-surface-harness.mjs";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify;
/* each pairing: what the browser says of itself, and what it must be read as and told */
export const PAIRS = [
  ["iPhone Safari", { ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1" }, "ios safari phone", "iosTab", "iosShare"],
  ["iPhone Safari, saved", { ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1", standalone: true }, "ios safari phone", "iosApp", "done"],
  ["iPhone on 16.4", { ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.4 Mobile/15E148 Safari/604.1", standalone: true }, "ios safari phone", "iosApp", "done"],
  ["iPhone on 15", { ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 15_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.7 Mobile/15E148 Safari/604.1" }, "ios safari phone", "iosOld", "iosShare"],
  ["iPhone Chrome", { ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.6099.119 Mobile/15E148 Safari/604.1" }, "ios chrome phone", "iosTab", "iosShare"],
  ["iPhone Chrome on 15", { ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 15_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/118.0 Mobile/15E148 Safari/604.1" }, "ios chrome phone", "iosOld", "iosSafari"],
  ["iPhone Firefox", { ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/124.0 Mobile/15E148 Safari/605.1.15" }, "ios firefox phone", "iosTab", "iosShare"],
  ["iPhone Edge", { ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 EdgiOS/122.0 Mobile/15E148 Safari/605.1.15" }, "ios edge phone", "iosTab", "iosShare"],
  ["iPad as a desktop", { ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15", platform: "MacIntel", touch: 5 }, "ios safari tablet", "iosTab", "iosShare"],
  ["Android Chrome", { ua: "Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36" }, "android chrome phone", "droidTab", "droidMenu"],
  ["Android Chrome, installed", { ua: "Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36", standalone: true }, "android chrome phone", "droidApp", "done"],
  ["Samsung Internet", { ua: "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36" }, "android samsung phone", "droidSamsung", "droidSamsung"],
  ["Samsung Internet, installed", { ua: "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36", standalone: true }, "android samsung phone", "droidApp", "done"],
  ["Android Edge", { ua: "Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 EdgA/131.0.0.0" }, "android edge phone", "droidTab", "droidEdge"],
  ["Android Firefox", { ua: "Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0" }, "android firefox phone", "droidFirefox", "droidFirefox"],
  ["Android Brave", { ua: "Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36", brave: true }, "android brave phone", "droidTab", "droidMenu"],
  ["Android tablet", { ua: "Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" }, "android chrome tablet", "droidTab", "droidMenu"],
  ["WhatsApp's browser", { ua: "Mozilla/5.0 (Linux; Android 14; K; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 WhatsApp/2.24.1" }, "android inapp phone", "inapp", "inapp"],
  ["Mac Safari", { ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15", platform: "MacIntel", touch: 0 }, "mac safari computer", "macSafari", "macSafari"],
  ["Mac Chrome", { ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", platform: "MacIntel", touch: 0 }, "mac chrome computer", "deskTab", "deskMark"],
  ["Windows Chrome", { ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" }, "windows chrome computer", "deskTab", "deskMark"],
  ["Windows Chrome, installed", { ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", standalone: true }, "windows chrome computer", "deskApp", "done"],
  ["Windows Edge", { ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0" }, "windows edge computer", "deskTab", "deskEdge"],
  ["Windows Firefox", { ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0" }, "windows firefox computer", "deskFirefox", "deskNone"],
  ["Windows Brave", { ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", brave: true }, "windows brave computer", "deskTab", "deskMark"],
  ["Samsung Internet asking for the desktop site", { ua: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Safari/537.36", platform: "Linux aarch64", touch: 10 }, "android samsung tablet", "droidSamsung", "droidSamsung"],
  ["Android Chrome asking for the desktop site", { ua: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", platform: "Linux armv81", touch: 5 }, "android chrome tablet", "droidTab", "droidMenu"],
  ["Linux Chrome", { ua: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", platform: "Linux x86_64", touch: 0 }, "linux chrome computer", "deskTab", "deskMark"],
  ["Mac Safari, in the Dock", { ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15", platform: "MacIntel", touch: 0, standalone: true }, "mac safari computer", "macApp", "done"],
  ["a Chromebook", { ua: "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" }, "chromeos chrome computer", "deskTab", "deskMark"],
];

export async function run({ ok, pageWork }) {
  /* ---- E: the engine ---- */
  const read = PAIRS.map(([name, env, want, nfy, inst]) => {
    const d = DEVICE.deviceOf(env);
    return { name, got: [d.os, d.browser, d.kind].join(" "), want, nfy: DEVICE.notifyWay(d), wantN: nfy, inst: DEVICE.installWay(d), wantI: inst };
  });
  const misread = read.filter((x) => x.got !== x.want);
  ok(misread.length === 0, "E1 every pairing is read as its device, browser and kind: " + J(misread));
  const misN = read.filter((x) => x.nfy !== x.wantN);
  ok(misN.length === 0, "E2 every pairing is given its own way to notifications (a saved iPhone app its Settings, an installed Android app App info, Samsung, Firefox and Brave their own): " + J(misN));
  const misI = read.filter((x) => x.inst !== x.wantI);
  ok(misI.length === 0, "E3 every pairing is given its own way to save the app, and an installed one is told it is done: " + J(misI));
  const none = PAIRS.map(([name, env]) => [name, DEVICE.notifyNone(DEVICE.deviceOf(env))]);
  const wantNone = { "iPhone Safari": "iosTab", "iPhone Safari, saved": "iosOld", "iPhone on 15": "iosOld", "WhatsApp's browser": "inapp", "Windows Firefox": "none" };
  ok(Object.entries(wantNone).every(([n, w]) => none.find((x) => x[0] === n)[1] === w),
    "E4 where a browser cannot take them at all, an iPhone tab is sent to the Home Screen, an old or saved one to an update, an app's browser to a real one: " + J(none));
  const fails = PAIRS.map(([name, env]) => [name, DEVICE.notifyFail(DEVICE.deviceOf(env))]).filter((x) => x[1]);
  ok(J(fails) === J([["Windows Brave", "deskBrave"]]),
    "E5 a subscription that fails after a yes is explained only where the cause is known, Brave on a computer and its push service: " + J(fails));
  /* ---- L: the way to share a location (a delivery's location is to be easy, never only an error) ---- */
  const LOC = { "iPhone Safari": "iosSafari", "iPhone Safari, saved": "iosApp", "iPhone on 16.4": "iosApp", "iPhone on 15": "iosSafari",
    "iPhone Chrome": "iosOther", "iPhone Chrome on 15": "iosOther", "iPhone Firefox": "iosOther", "iPhone Edge": "iosOther", "iPad as a desktop": "iosSafari",
    "Android Chrome": "droidTab", "Android Chrome, installed": "droidApp", "Samsung Internet": "droidSamsung", "Samsung Internet, installed": "droidSamsung",
    "Android Edge": "droidTab", "Android Firefox": "droidFirefox", "Android Brave": "droidTab", "Android tablet": "droidTab", "WhatsApp's browser": "inapp",
    "Mac Safari": "macSafari", "Mac Chrome": "deskTab", "Windows Chrome": "deskTab", "Windows Chrome, installed": "deskApp", "Windows Edge": "deskTab",
    "Windows Firefox": "deskFirefox", "Windows Brave": "deskTab", "Samsung Internet asking for the desktop site": "droidSamsung",
    "Android Chrome asking for the desktop site": "droidTab", "Linux Chrome": "deskTab", "Mac Safari, in the Dock": "macSafari", "a Chromebook": "deskTab" };
  const misL = PAIRS.map(([name, env]) => [name, DEVICE.locateWay(DEVICE.deviceOf(env))]).filter(([n, c]) => LOC[n] !== c);
  ok(misL.length === 0 && Object.keys(LOC).length === PAIRS.length,
    "L1 every pairing is given its own way to let the page read where it is (an iPhone's Location Services, an Android tab's address bar, an installed app's browser, Samsung and Firefox their own, an app's browser a real one): " + J(misL));
  /* each pairing named by hand, never worked out from what deviceOf read (the review's L14): where it could not place itself, and the switch that
     makes a rough point exact (an iPhone's Precise Location, Safari's under Safari Websites; an Android
     browser's Use precise location; a computer has none, a map link instead; an app's browser a real one) */
  const OFFP = { "iPhone Safari": "offIos preciseIosSafari", "iPhone Safari, saved": "offIos preciseIosSafari", "iPhone on 16.4": "offIos preciseIosSafari",
    "iPhone on 15": "offIos preciseIosSafari", "iPhone Chrome": "offIos preciseIos", "iPhone Chrome on 15": "offIos preciseIos", "iPhone Firefox": "offIos preciseIos",
    "iPhone Edge": "offIos preciseIos", "iPad as a desktop": "offIos preciseIosSafari", "Android Chrome": "offPhone precisePhone", "Android Chrome, installed": "offPhone precisePhone",
    "Samsung Internet": "offPhone precisePhone", "Samsung Internet, installed": "offPhone precisePhone", "Android Edge": "offPhone precisePhone",
    "Android Firefox": "offPhone precisePhone", "Android Brave": "offPhone precisePhone", "Android tablet": "offPhone precisePhone", "WhatsApp's browser": "offPhone inapp",
    "Mac Safari": "offDesk preciseDesk", "Mac Chrome": "offDesk preciseDesk", "Windows Chrome": "offDesk preciseDesk", "Windows Chrome, installed": "offDesk preciseDesk",
    "Windows Edge": "offDesk preciseDesk", "Windows Firefox": "offDesk preciseDesk", "Windows Brave": "offDesk preciseDesk",
    "Samsung Internet asking for the desktop site": "offPhone precisePhone", "Android Chrome asking for the desktop site": "offPhone precisePhone",
    "Linux Chrome": "offDesk preciseDesk", "Mac Safari, in the Dock": "offDesk preciseDesk", "a Chromebook": "offDesk preciseDesk" };
  const off = PAIRS.map(([name, env]) => { const d = DEVICE.deviceOf(env); return [name, DEVICE.locateOff(d) + " " + DEVICE.locatePrecise(d)]; }).filter(([n, c]) => OFFP[n] !== c);
  ok(off.length === 0 && Object.keys(OFFP).length === PAIRS.length,
    "L2 and where the phone could not place itself, an iPhone is told to step near a window, an Android phone its Location switch, a computer that it could not; and a rough point names its own Precise switch: " + J(off));
  /* ---- W: the words ---- */
  const nfyCodes = [...new Set(read.map((x) => x.nfy).concat(none.map((x) => x[1]), fails.map((x) => x[1])))], instCodes = [...new Set(read.map((x) => x.inst))];
  const noLine = nfyCodes.filter((c) => !DEVICE.NOTIFY[c]).concat(instCodes.filter((c) => !DEVICE.INSTALL[c]));
  ok(noLine.length === 0 && nfyCodes.length >= 14 && instCodes.length >= 11, "W1 every way has the Desk and Salt Admin's line: " + J([noLine, nfyCodes.length, instCodes.length]));
  const noKey = nfyCodes.filter((c) => !EN["nfy." + c]).concat(Object.keys(DEVICE.BROWSER).filter((b) => EN["br." + b] !== DEVICE.BROWSER[b]).map((b) => "br." + b));
  ok(noKey.length === 0, "W2 and the Counter's own words, keyed nfy.<code> in stmt/words.js, and each browser's name as br.<code>: " + J(noKey));
  const left = PAIRS.flatMap(([name, env]) => { const d = DEVICE.deviceOf(env);
    return [DEVICE.say(DEVICE.NOTIFY[DEVICE.notifyWay(d)], d, "Salt Admin"), DEVICE.say(DEVICE.INSTALL[DEVICE.installWay(d)], d, "Salt Admin")].filter((t) => /[{}]/.test(t)).map((t) => name + ": " + t); });
  ok(left.length === 0, "W3 no line is said with a slot left in it: " + J(left));
  const locCodes = [...new Set(Object.values(LOC).concat(Object.values(OFFP).flatMap((x) => x.split(" ")), ["none"]))];
  const locMiss = locCodes.filter((c) => !DEVICE.LOCATE[c] || !EN["loc." + c]).concat(Object.keys(DEVICE.LOCATE).filter((c) => !locCodes.includes(c)));
  const locLeft = PAIRS.flatMap(([name, env]) => { const d = DEVICE.deviceOf(env);
    return [DEVICE.locateWay(d), DEVICE.locateOff(d), DEVICE.locatePrecise(d)].map((c) => DEVICE.say(DEVICE.LOCATE[c], d, "Salt Admin")).filter((t) => /[{}]/.test(t)).map((t) => name + ": " + t); });
  ok(locMiss.length === 0 && locLeft.length === 0 && locCodes.length === 20,
    "W5 every location way has Salt Admin's line and the Counter's key, loc.<code>, none is left over, and none is said with a slot in it: " + J([locMiss, locLeft, locCodes.length]));
  const brave = DEVICE.say(DEVICE.NOTIFY.deskBrave, DEVICE.deviceOf(PAIRS.find((x) => x[0] === "Windows Brave")[1]), "Salt Admin"), droid = DEVICE.say(DEVICE.NOTIFY.droidTab, DEVICE.deviceOf(PAIRS.find((x) => x[0] === "Android Edge")[1]), "Salt Admin");
  ok(/Use Google services for push messaging/.test(brave) && /Apps, Edge, Notifications/.test(droid),
    "W4 Brave on a computer is told to allow Google's push service, and an Android browser names itself where the phone keeps its switch: " + J([brave, droid]));
  /* ---- C: the copy the page carries ---- */
  const ctx = {}; vm.createContext(ctx); vm.runInContext(DEVICE_JS, ctx);
  const drift = PAIRS.filter(([, env]) => { const a = ctx.DEVICE.deviceOf(env), b = DEVICE.deviceOf(env);
    return J(a) !== J(b) || ctx.DEVICE.notifyWay(a) !== DEVICE.notifyWay(b) || ctx.DEVICE.installWay(a) !== DEVICE.installWay(b) || ctx.DEVICE.notifyNone(a) !== DEVICE.notifyNone(b) || ctx.DEVICE.notifyFail(a) !== DEVICE.notifyFail(b)
      || ctx.DEVICE.locateWay(a) !== DEVICE.locateWay(b) || ctx.DEVICE.locateOff(a) !== DEVICE.locateOff(b) || ctx.DEVICE.locatePrecise(a) !== DEVICE.locatePrecise(b) || ctx.DEVICE.LOCATE[ctx.DEVICE.locateWay(a)] !== DEVICE.LOCATE[DEVICE.locateWay(b)]
      || ctx.DEVICE.say(ctx.DEVICE.NOTIFY[ctx.DEVICE.notifyWay(a)], a, "X") !== DEVICE.say(DEVICE.NOTIFY[DEVICE.notifyWay(b)], b, "X"); }).map((x) => x[0]);
  ok(drift.length === 0, "C1 the page's carried DEVICE answers as the engine for every pairing: " + J(drift));
  /* ---- M: the apps ---- */
  const desk = readFileSync(join(REPO, "public", "desk.html"), "utf8"), dmf = JSON.parse(readFileSync(join(REPO, "public", "manifest.webmanifest"), "utf8"));
  ok(/<link rel="manifest" href="manifest[.]webmanifest" crossorigin="use-credentials">/.test(desk),
    "M1 the Desk asks for its manifest with its cookie, so behind the sign-in Chrome, Edge, Brave and Samsung Internet find it and offer an install");
  /* Night is released, so the Desk says it is drawn for light and dark (a browser's
     own darkening still stands down) */
  ok(/<meta name="color-scheme" content="light dark">/.test(desk) && dmf.id === "./" && !("orientation" in dmf),
    "M2 the Desk says it is drawn for light and dark before its style is read (a browser's own darkening stands down), and its manifest has an id and holds no tablet upright: " + J(dmf));
  const s = await surface();
  try {
    const cust = await (await s.counter.fetch(new Request("https://counter.fixture.test/manifest.webmanifest"), s.env)).json();
    const own = await (await s.owner("/all/manifest.webmanifest", undefined, s.jwt, "GET")).json();
    ok(!("orientation" in cust) && !("orientation" in own) && own.id === "/all" && cust.id === "/",
      "M3 neither the Counter's manifest nor Salt Admin's holds a tablet or a laptop upright, and each keeps the id its copies were installed under: " + J([cust, own]));
    ok(cust.theme_color === AMB_THEME.dark && cust.background_color === AMB_THEME.dark && own.theme_color === AMB_THEME.dark && own.background_color === AMB_THEME.dark,
      "M4 and both open on Ambient's dark ground, the page's own, not Night's black: " + J([cust.theme_color, own.background_color]));
  } finally { await s.close(); }
  const page = landingPage("aaaa-bbbb", "ndw", null), mine = landingPage("", "ndw", { master: "mp", accounts: [] });
  const bar = (h) => (/<meta name="apple-mobile-web-app-status-bar-style" content="([^"]*)">/.exec(h) || [])[1];
  ok(bar(page) === "default" && bar(mine) === "default" && /<meta name="color-scheme" content="light dark">/.test(page),
    "M5 a saved Counter or Salt Admin on an iPhone draws its clock to read on the page in light and in dark, not white on a pale ground: " + J([bar(page), bar(mine)]));
  /* ---- M6, M7: a Galaxy offered no install: each worker answers a page's own opening, and the Counter registers its worker
     once signed in, asking nothing ---- */
  const w2 = await surface();
  let sws;
  try {
    sws = [await (await w2.counter.fetch(new Request("https://counter.fixture.test/sw.js?u=aaaa-bbbb"), w2.env)).text(),
      await (await w2.owner("/all/sw.js", undefined, w2.jwt, "GET")).text()];
  } finally { await w2.close(); }
  const answers = sws.map((src) => {
    const on = {}, ctx2 = { self: { addEventListener: (t, f) => { on[t] = f; }, registration: {}, clients: {} }, caches: undefined,
      fetch: (r) => Promise.resolve("net:" + r.url), Response: class { constructor(b, o) { this.body = typeof b === "string" ? b : new TextDecoder().decode(b); this.init = o; } }, atob, console };
    vm.createContext(ctx2); vm.runInContext(src, ctx2);
    const hit = (mode) => { let got = null; if (on.fetch) on.fetch({ request: { mode, url: "https://x.test/p" }, respondWith: (v) => { got = v; } }); return got; };
    return { fetch: !!on.fetch, nav: hit("navigate"), other: hit("cors"), cache: /caches[.]/.test(src), on, ctx2 };
  });
  for (const a of answers) a.nav = await a.nav;
  ok(answers.every((a) => a.fetch && a.nav === "net:https://x.test/p" && a.other === null && !a.cache),
    "M6 the Counter's worker and Salt Admin's each handle fetch, the mark Samsung Internet and Chrome need before they offer an install, by sending a page's opening to the network as before and caching nothing: " + J(answers.map((a) => [a.fetch, a.nav, a.other, a.cache])));
  /* ---- M9 to M12: Samsung's web app list: a phone with no signal sees the app's own page, written in the worker and cached
     nowhere, and a long press on the installed icon offers the places a banner opens ---- */
  const offline = [];
  for (const a of answers) {
    a.ctx2.fetch = () => Promise.reject(new TypeError("Failed to fetch"));
    let got = null; a.on.fetch({ request: { mode: "navigate", url: "https://x.test/p" }, respondWith: (v) => { got = v; } });
    offline.push(await got.catch(() => null));
  }
  const offWords = [[WORDS.en["off.h"], WORDS.en["off.text"], WORDS.en["off.retry"]], ADMIN_OFFLINE];
  ok(offline.every((r, i) => r && typeof r.body === "string" && r.init.status === 200
      && r.init.headers["content-security-policy"] === "default-src 'none'; style-src 'unsafe-inline'" && r.init.headers["cache-control"] === "no-store"
      && /^text[/]html;charset=utf-8$/.test(r.init.headers["content-type"]) && offWords[i].every((w) => r.body.includes(w)) && !/<script/i.test(r.body)
      && /<a class="amb-pill amb-pill--quiet" href="">/.test(r.body) && /[.]amb-pill--quiet[{]/.test(r.body) && !/[.]amb-hero__link/.test(r.body)),
    "M9 where a page's opening cannot reach the Worker at all, the Counter's worker and Salt Admin's each answer their own page, no connection and Try again, with no script and a closed policy, kept by no cache: " + J(offline.map((r) => r && [r.init, r.body.length])));
  const drawn = (r) => r.body.replace(/<style>[\s\S]*?<\/style>/, "").replace(/<meta[^>]*>/g, "");
  ok(offline.every((r) => r && /data-mood="slate"/.test(drawn(r)) && !/data-mood="(?!slate)/.test(drawn(r)) && !/[0-9]{3,}/.test(drawn(r))),
    "M10 and that page carries no figure, account or order: only its words, at rest in Slate: " + J(offline.map((r) => r && r.body.replace(/<style>[\s\S]*?<\/style>/, "").slice(0, 600))));
  const w3 = await surface();
  try {
    const cust = await (await w3.counter.fetch(new Request("https://counter.fixture.test/manifest.webmanifest"), w3.env)).json();
    const own = await (await w3.owner("/all/manifest.webmanifest", undefined, w3.jwt, "GET")).json();
    const sc = (m) => (m.shortcuts || []).map((x) => [x.name, x.url, (x.icons || []).length]);
    ok(J(sc(cust)) === J([[WORDS.en["sc.again"], "/app#again", 1], [WORDS.en["sc.thread"], "/app#thread", 1]]),
      "M11 a long press on the installed Counter offers Order again and Messages, the two places its banners open, inside its scope: " + J(sc(cust)));
    ok(J(sc(own)) === J([["Orders", "/all#orders", 1], ["Chat", "/all#customers/messages", 1], ["Needs you", "/all#needs", 1]])
      && own.shortcuts.every((x) => x.url.startsWith(own.scope) && Object.values(ADMIN_NEWS).concat([ADMIN_FALLBACK]).some((n) => "/all" + n[2] === x.url)),   /* Needs you: Something needs you's place since Rows to approve opens Approve */
      "M12 and on Salt Admin, Orders, Chat and Needs you, each an address a banner already opens, inside /all: " + J(sc(own)));
  } finally { await w3.close(); }
  const { open } = await import("./counter-b-kit.mjs");
  const signIn = async (held) => { const regs = [];
    let win = null;   /* the page's window, so a registration says whether it came at the door (the tabs still hidden) */
    const p = await open({ ok, pageWork: (w) => { win = w; return pageWork(w); }, sw: { getRegistration: () => Promise.resolve(held), register: (u, o) => {
      const tabs = win && win.document.getElementById("tabs"); regs.push([u, o || null, tabs ? (tabs.hidden ? "door" : "in") : "load"]); held = { scope: "https://site.test/" }; return Promise.resolve(held); },
      addEventListener() {}, ready: new Promise(() => {}) } });
    try { await p.settle(); } finally { p.close(); }
    return regs; };
  const fresh = await signIn(undefined), held = await signIn({ scope: "https://site.test/" });
  ok(fresh.length === 1 && fresh[0][0] === "/sw.js" && fresh[0][1] === null && fresh[0][2] !== "in",
    "M7 the Counter registers its worker once, at the door before any sign-in (no account in it) and before any Turn on, since Samsung Internet looks for it only as the page finishes loading: " + J(fresh));
  ok(held.length === 0,
    "M8 but a phone that already holds the Counter's worker keeps it as it is, so a visitor's sign-in never re-points the kept account's banners: " + J(held));
}
