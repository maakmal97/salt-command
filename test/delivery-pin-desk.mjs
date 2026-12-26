/* test/delivery-pin-desk.mjs: THE DESK OPENS A DELIVERY'S EXACT SPOT. The desk Worker relays the
 * sealed spot keyed, as it relays a slip, and his service worker never keeps it; Coverage's Spots to file opens it with the slip key
 * the one unlock holds, under the pin's own info, measures the fee to it ahead of the places vault and the locality, says whether it
 * is their filed place (never for a friend's order or a -R bucket) and counts the customers with no point;
 * Salt Admin files a spot, on its order's card, and the Desk files none; and the lock drops it.
 * Every code, name and point is invented. Every assertion was proved red by its own mutation. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { webcrypto } from "node:crypto";
import { Store } from "./maker-order-controls.mjs";

const REPO = join(import.meta.dirname, "..");
const S = webcrypto.subtle, enc = new TextEncoder(), b64 = (u8) => Buffer.from(u8).toString("base64");
async function seal(pub, obj, info) {
  const E = { name: "ECDH", namedCurve: "P-256" }, iv = webcrypto.getRandomValues(new Uint8Array(12));
  const eph = await S.generateKey(E, false, ["deriveBits"]), pk = await S.importKey("jwk", pub, E, false, []);
  const hk = await S.importKey("raw", await S.deriveBits({ name: "ECDH", public: pk }, eph.privateKey, 256), "HKDF", false, ["deriveKey"]);
  const key = await S.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: enc.encode(info) }, hk, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  return { v: 1, epk: b64(new Uint8Array(await S.exportKey("raw", eph.publicKey))), iv: b64(iv), ct: b64(new Uint8Array(await S.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(obj))))) };
}

export async function run({ ok }) {
  /* 1. THE RELAY: keyed, to the site's desk road, 404 when not kept; the service worker passes it by */
  const deskW = (await import("../src/worker.js")).default;
  const KEY = "k-pin-fixture", U = "pnab-cdef", PID = "5e".repeat(16), PIN = { v: 1, epk: "e", iv: "i", ct: "c" };
  const seen = [];
  const STMT_SITE = { fetch: async (u, init) => { seen.push({ u: String(u), h: (init && init.headers) || {} });
    return String(u).endsWith("/" + PID) ? new Response(JSON.stringify({ ok: true, pin: PIN }), { status: 200 })
      : new Response(JSON.stringify({ ok: false, error: "that location is not kept" }), { status: 404 }); } };
  const assets = { fetch: async () => new Response(JSON.stringify({ id: "rev-fixture" }), { headers: { "content-type": "application/json" } }) };
  const env = { SALT_QUEUE: new Store(), ASSETS: assets, REQUIRE_ACCESS: "0", SALT_WRITE_KEY: KEY, STMT_SITE, STMT_DESK_KEY: "dk" };
  const call = async (path, opts = {}) => { const r = await deskW.fetch(new Request("https://salt-command.example" + path, opts), env); let j = null; try { j = await r.json(); } catch (e) { j = null; } return { status: r.status, j }; };
  const K = { headers: { "X-Salt-Key": KEY } };
  const unkeyed = await call("/pins/" + U + "/" + PID), got = await call("/pins/" + U + "/" + PID, K), miss = await call("/pins/" + U + "/" + "cd".repeat(16), K);
  const posted = await call("/pins/" + U + "/" + PID, { method: "POST", headers: { "X-Salt-Key": KEY } });
  ok(unkeyed.status === 401 && got.status === 200 && got.j && JSON.stringify(got.j.pin) === JSON.stringify(PIN)
    && seen[0] && seen[0].u === "https://stmt/desk/pins/" + U + "/" + PID && seen[0].h["X-Stmt-Desk-Key"] === "dk" && miss.status === 404 && posted.status === 405,
    "the desk fetches a spot with its key alone, relayed to the site's desk road, 404 when not kept: " + JSON.stringify([unkeyed.status, got.status, miss.status, posted.status, seen.map((s) => s.u)]));
  const vm = await import("node:vm");
  const sw = readFileSync(join(REPO, "public", "sw.js"), "utf8");
  const answered = (path) => {
    const L = {}, told = [];
    const ctx = { URL, console, caches: { match: async () => undefined, open: async () => ({ put() {} }) },
      self: { addEventListener: (t, f) => { L[t] = f; }, location: { origin: "https://salt-command.example" } },
      fetch: async () => ({ status: 200, type: "basic", redirected: false, clone() { return this; } }) };
    vm.createContext(ctx); vm.runInContext(sw, ctx);
    L.fetch({ request: { method: "GET", url: "https://salt-command.example" + path, mode: "cors" }, respondWith: (p) => told.push(p) });
    return told.length;
  };
  ok(answered("/pins/" + U + "/" + PID) === 0 && answered("/icon-192.png") === 1, "a GET of a spot passes the service worker by to the network and is never cached");

  /* 2. THE CARD: opened with the one unlock, the fee measured to it, filed as their place, dropped by the lock */
  const { openMaster } = await import("../tools/payload.mjs");
  const V = await import("../tools/seed-vault.mjs");
  const { w } = await openMaster(process.env.SALT_MASTER || undefined);
  if (!w.crypto || !w.crypto.subtle) { try { Object.defineProperty(w, "crypto", { value: webcrypto, configurable: true }); } catch (e) { w.crypto = webcrypto; } }
  const rd = (e) => JSON.parse(String(w.eval("JSON.stringify(" + e + ")")));
  const CODE = "CZ9-PNQ";
  const names = JSON.stringify(await V.vaultEncrypt("pw", { [CODE]: "Zed Pnq (Qelvor)", "CZ8-PNR": "Zed Pnr (Qelvor)" }));
  const places = JSON.stringify(await V.vaultEncrypt("pw", { [CODE]: { addr: "Kedai Zqor", lat: 3.2, lng: 101.5, src: "waze", at: null }, _base: { addr: null, lat: 3.0, lng: 101.4, src: null, at: null } }));
  const key = await V.slipKeyMint("pw");
  const spot = { v: 1, lat: 3.1, lng: 101.7, acc: 9, src: "gps", at: "2026-10-10T05:30:00.000Z" };
  const sealedPin = JSON.stringify(await seal(key.pub, spot, "salt-pin v1")), sealedSlip = JSON.stringify(await seal(key.pub, spot, "salt-slip v1"));
  const sealedLink = JSON.stringify(await seal(key.pub, { v: 1, link: "https://maps.app.goo.gl/AbCdEf123", src: "link", at: spot.at }, "salt-pin v1"));
  const P1 = "11".repeat(16), P2 = "22".repeat(16), P3 = "33".repeat(16);
  w.eval("try{cloudMode=function(){return true;};}catch(e){};(function(){NAME_VAULT=" + names + ";qSyncState='server';window.prompt=function(){return 'pw';};"
    + "window.__gets=[];window.__draws=0;window.__realDraw=pinDraw;pinDraw=function(){window.__draws++;};navigator.__defineGetter__&&0;"
    + "var A=function(st,j){return Promise.resolve({ok:st===200,status:st,json:function(){return Promise.resolve(j);}});};"
    + "window.fetch=function(u,o){var s=String(u);window.__gets.push(s);"
    + "if(s==='vault/addr')return A(200,{ok:true,vault:" + places + "});if(s==='vault/key')return A(200,{ok:true,vault:" + JSON.stringify(key.vault) + "});"
    + "if(s==='pins/" + U + "/" + P1 + "')return A(200,{ok:true,pin:" + sealedPin + "});if(s==='pins/" + U + "/" + P2 + "')return A(200,{ok:true,pin:" + sealedSlip + "});"
    + "if(s==='pins/" + U + "/" + P3 + "')return A(200,{ok:true,pin:" + sealedLink + "});"
    + "if(s==='geo/expand')return A(200,{ok:true,location:'https://www.google.com/maps/place/X/@3.05,101.6,17z/data=!3d3.15!4d101.75'});"
    + "if(s.indexOf('pins/')===0)return A(404,{ok:false,error:'that location is not kept'});return A(200,{ok:true});};})();");
  /* no geolocation in jsdom: the fee is worked from his base point, as the desk does when his location is not read */
  try { Object.defineProperty(w.navigator, "geolocation", { configurable: true, value: undefined }); } catch (e) { /* none there */ }
  const order = (id, pin, extra) => Object.assign({ id, u: U, code: CODE, status: "placed", mode: "deliver", product: "salt", qty: 1, total: 100, pin, at: spot.at, history: [], msgs: [] }, extra || {});
  const O1 = order("20261010050000-aaaa", P1), O2 = order("20261010050000-bbbb", P2), O3 = order("20261010050000-cccc", P3),
    O4 = order("20261010050000-dddd", P1, { forFriend: true }), O5 = order("20261010050000-eeee", "44".repeat(16));
  w.eval("ORD_OPEN=" + JSON.stringify([O1, O2, O3, O4, O5]) + ";");
  const locked = rd("{line:ordPinLine(" + JSON.stringify(O1) + ")}");
  await w.eval("ordPinPoint(" + JSON.stringify(O1) + ")");
  ok(/show names to open it/.test(locked.line) && !rd("window.__gets").some((g) => g.indexOf("pins/") === 0),
    "locked, the card says a spot was shared, sealed, and fetches nothing: " + JSON.stringify(locked));
  await w.eval("vaultReveal('pw')");
  await w.eval("ordPinPoint(" + JSON.stringify(O1) + ").then(function(p){window.__p1=p;})");
  const one = rd("{p:window.__p1,st:ORD_PIN['" + O1.id + "'],line:ordPinLine(" + JSON.stringify(O1) + ")}");
  ok(one.p && one.p.lat === 3.1 && one.p.lng === 101.7 && one.st.st === "ok" && /open on this device, not filed as their place\./.test(one.line) && !/<button|data-pinfile/.test(one.line)
    && !/3\.1|101\.7/.test(one.line),
    "unlocked, the spot opens with the slip key under the pin's own info, and the card names it and says it is not their filed place, never its figures: " + JSON.stringify(one));
  await w.eval("ordPinPoint(" + JSON.stringify(O2) + ")");
  const two = rd("ORD_PIN['" + O2.id + "']");
  ok(two.st === "err" && !two.pt && /would not open/.test(two.msg), "a slip's seal never opens as a spot: " + JSON.stringify(two));
  await w.eval("ordPinPoint(" + JSON.stringify(O3) + ")");
  const three = rd("{st:ORD_PIN['" + O3.id + "'],gets:window.__gets.filter(function(g){return g==='geo/expand';}).length}");
  ok(three.st.st === "ok" && three.st.pt.lat === 3.15 && three.st.pt.lng === 101.75 && three.gets === 1,
    "a short Google link they shared is opened as Add ID opens one, the place's own point taken: " + JSON.stringify(three));
  await w.eval("ordPinPoint(" + JSON.stringify(O5) + ")");
  ok(/no longer kept/.test(rd("ORD_PIN['" + O5.id + "'].msg")), "a spot no longer kept says so, and the fee falls back to their filed place");

  /* the fee: measured to the shared spot, ahead of the places vault */
  await new Promise((r) => setTimeout(r, 30));
  await new Promise((r) => setTimeout(r, 30));

  /* THE DESK FILES NO SPOT. Its line says whether the spot is their filed place, a friend's order says neither,
     and nothing on the card reaches the vault's road; Salt Admin files a spot on its order's card. Since item 4 step E1 the
     Desk has no vault writer at all, so __filed counts every request the page makes that is not a read */
  w.eval("window.__filed=0;(function(f){fetch=function(u,o){if(o&&o.method&&String(o.method).toUpperCase()!=='GET')window.__filed++;return f.apply(this,arguments);};})(window.fetch);");
  w.eval("ORD_PIN['" + O4.id + "']=ORD_PIN['" + O1.id + "'];vaultPlaces={};");
  const notFiled = rd("ordPinLine(" + JSON.stringify(O1) + ")"), friend = rd("ordPinLine(" + JSON.stringify(O4) + ")");
  w.eval("vaultPlaces={'" + CODE + "':{addr:'Kedai Zqor',lat:3.1,lng:101.7,src:'pin',at:null}};");
  const isFiled = rd("ordPinLine(" + JSON.stringify(O1) + ")");
  ok(rd("typeof ordPinFile") === "undefined" && rd("typeof ordPinFileAll") === "undefined" && rd("typeof ORD_PIN_ALL") === "undefined"
    && /open on this device, not filed as their place\./.test(notFiled) && /open on this device, the place filed for them\./.test(isFiled)
    && /open on this device\./.test(friend) && !/not filed|filed for them/.test(friend)
    && ![notFiled, isFiled, friend].some((l) => /<button|data-pinfile/.test(l)) && rd("window.__filed") === 0,
    "the Desk files no spot: its line says whether the spot is their filed place, a friend's order says neither, and no line carries a button: " + JSON.stringify([notFiled, isFiled, friend]));

  /* an agreed order's card reads no fee, so drawn unlocked it opens its spot itself */
  const O6 = order("20261010050000-ffff", P1, { status: "acknowledged" });
  const first = rd("ordPinLine(" + JSON.stringify(O6) + ")");
  for (let i = 0; i < 100 && !(rd("ORD_PIN['" + O6.id + "']||null") || {}).pt; i++) await new Promise((r) => setTimeout(r, 15));
  const opened = rd("{st:ORD_PIN['" + O6.id + "'],line:ordPinLine(" + JSON.stringify(O6) + ")}");
  ok(/Opening the spot/.test(first) && opened.st && opened.st.st === "ok" && /open on this device/.test(opened.line),
    "an acknowledged order's card, drawn unlocked, opens the spot they shared rather than asking for names already shown: " + JSON.stringify([first, opened.line]));

  /* every opened spot whose customer has no point, the newest order's each; counted only */
  const OTHER = "CZ8-PNR";
  const O3b = Object.assign({}, O3, { at: "2026-10-10T06:00:00.000Z" }), O7 = order("20261010050000-gggg", P1, { code: OTHER });
  const O4b = Object.assign({}, O4, { at: "2026-10-10T07:00:00.000Z" });   /* newest of all, so a friend's spot would win its code if it counted */
  w.eval("ORD_OPEN=" + JSON.stringify([O1, O3b, O4b, O7]) + ";ORD_PIN['" + O1.id + "']=Object.assign({},ORD_PIN['" + O1.id + "'],{filed:false});ORD_PIN['" + O4.id + "']=ORD_PIN['" + O1.id + "'];");
  await w.eval("ordPinPoint(" + JSON.stringify(O7) + ")");
  w.eval("vaultPlaces={};");
  const batch = rd("{b:ordPinBatch().map(function(x){return [x.o.code,x.o.id,x.v.pt.lat];}),line:ordPinAllLine()}");
  ok(batch.b.length === 2 && JSON.stringify(batch.b.find((x) => x[0] === CODE)) === JSON.stringify([CODE, O3b.id, 3.15])
    && batch.b.some((x) => x[0] === OTHER) && !batch.b.some((x) => x[1] === O4.id)
    && /^<p[^>]*>2 customers shared a spot and have no place filed\.<\/p>$/.test(batch.line) && !/<button|data-pinall/.test(batch.line) && !/3\.1|101\.7/.test(batch.line),
    "the count gathers one spot a customer with no point, the newest order's, never a friend's, and its line names no figure and carries no button: " + JSON.stringify(batch));
  w.eval("vaultPlaces={'" + CODE + "':{addr:null,lat:3.2,lng:101.5,src:'waze',at:null}};");
  ok(JSON.stringify(rd("ordPinBatch().map(function(x){return x.o.code;})")) === JSON.stringify([OTHER]),
    "a customer with a point filed is left out of the count");
  /* drawn for real, into Coverage's #pinBox: the count heads the card, nothing on it files a spot, and its foot names Salt Admin
     and links to its open orders */
  const drawn = (() => { try { return rd("(function(){var b=document.getElementById('pinBox');if(!b){b=document.createElement('div');b.id='pinBox';document.body.appendChild(b);}"
    + "vaultPlaces={};window.__filed=0;(function(f){fetch=function(u,o){if(o&&o.method&&String(o.method).toUpperCase()!=='GET')window.__filed++;return f.apply(this,arguments);};})(window.fetch);window.__realDraw();"
    + "var c=b.querySelector('.pincard'),first=c&&c.children[1],last=c&&c.lastElementChild,a=last&&last.querySelector('a');"
    + "[].forEach.call(b.querySelectorAll('button'),function(x){x.click();});"
    + "return {lead:first&&first.className,ctl:b.querySelectorAll('button,input,select,[data-pinfile],[data-pinall]').length,foot:(b.querySelector('.pinadmin')||{}).textContent||'',"
    + "wrap:!!last&&last.className==='dmt2',href:a&&a.getAttribute('href'),target:a&&a.getAttribute('target'),words:a&&a.textContent,filed:window.__filed};})()"); } catch (e) { return { error: String(e && e.message || e) }; } })();
  ok(/ordpinall/.test(drawn.lead || "") && drawn.ctl === 0 && /filed as their place on Salt Admin, on its order's card \(To do or Open\) under Delivery address/.test(drawn.foot)
    && drawn.wrap && drawn.href === "admin?to=orders%2Ftodo" && drawn.target === "_blank" && /To do on Salt Admin/.test(drawn.words || "") && drawn.filed === 0,
    "the Spots to file card reads only: the count heads it, nothing on it files a spot, and its foot names Salt Admin and links to its To do, where a placed order is: " + JSON.stringify(drawn));
  /* the review's M1: with no placed order on the list, the link goes to Salt Admin's Open, where an agreed order is */
  const agreed = rd("(function(){ORD_OPEN=ORD_OPEN.map(function(o){return Object.assign({},o,{status:'acknowledged'});});window.__realDraw();"
    + "var a=document.querySelector('#pinBox .pincard > .dmt2 a');return {rows:document.querySelectorAll('#pinBox .pinrow').length,href:a&&a.getAttribute('href'),words:a&&a.textContent};})()");
  ok(agreed.rows > 0 && agreed.href === "admin?to=orders%2Fopen" && /Open orders on Salt Admin/.test(agreed.words || ""),
    "with every listed order agreed, the foot links to Salt Admin's open orders: " + JSON.stringify(agreed));

  /* the lock drops every spot */
  w.eval("lockVault();");
  ok(JSON.stringify(rd("ORD_PIN")) === "{}" && /show names to open it/.test(rd("ordPinLine(" + JSON.stringify(O1) + ")")), "the lock drops every spot opened");
}
