/* test/book-switch.mjs: A BOOK CUSTOMERS SEE, OR DO NOT ("a build where I can turn a book on or off, so that whether customer
 * can see them or not"; Smiley, the book keyed happy, off from the day it shipped and every other on). stmt/books.js says how it stands. Each check is
 * red under its own mutation (test/book-switch.mutations.json). Every username, key and figure is invented.
 *  1  the list: never written or not whole it is Smiley alone; a body is {off:[ids]}, known ids each once, and nothing else; an unread store says nothing
 *  2  his route: GET reads it, POST files the whole list, anything else is refused and files nothing; the practice surface has none
 *  3  /account and /account/stamp carry it, the practice account's too, and leave it out where the store cannot be read
 *  4  a customer's order for a hidden book is refused by the book itself, his own for them is not, and it is taken again once it is on
 *  5  a change to that order is refused and the order stands
 *  6  a group order on a hidden book is on nobody's page but one who joined it, and nobody can join it; the practice account follows on every road
 *  7  the customer's page: a hidden book is on no price, no book coming back and no card; an open page follows a tap on its next poll, both ways
 *  8  a list read again as Place finds the prices moved is cut the same way; a line refused as its book went off leaves the page at once, its sheet kept
 *  9  his View as them is cut as theirs is; his Order for them holds every book
 * 10  Shop's Now holds one Switch a book, each by its name, as the read says; a tap posts the whole list and draws the answer; a refusal puts it back;
 *     no Switch can be tapped while a read is out, the first or a later one */
import { webcrypto } from "node:crypto";
import * as B from "../stmt/books.js";
import * as O from "../stmt/orders.js";
import * as TF from "../stmt/testfix.js";
import { surface } from "./test-surface-harness.mjs";
import { richOwnerPage } from "./maker-act.mjs";
import { QUOTE_BOOKS } from "../stmt/quotes.js";

const J = JSON.stringify, rid = (s) => s.repeat(32).slice(0, 32), t = (n) => (n ? n.textContent.replace(/\s+/g, " ").trim() : "");
const KEY = "books:off", BUILD = "a".repeat(16);

export async function run({ ok, pageWork }) {
  for (const [name, f] of [["the list", list], ["the Counter", counter], ["the customer's page", page], ["Salt Admin", admin]]) {
    try { await f(ok, pageWork); } catch (e) { ok(false, name + " stopped on an error: " + (e && e.stack)); }
  }
}

async function list(ok) {
  const bad = [null, "happy", {}, { off: "happy" }, { off: ["happy", "happy"] }, { off: ["sugar"] }, { off: [1] }];
  ok(bad.every((v) => J(B.offOf(v)) === '["happy"]') && J(B.offOf({ off: [] })) === "[]" && J(B.offOf({ off: ["gas", "oil"], at: "x" })) === '["oil","gas"]',
    "1 never written, or not whole, the list is Smiley alone, his word of the day it shipped; an empty one is every book on, and the order is the list's own: " + J(bad.map(B.offOf)));
  const refused = [null, [], "x", {}, { off: ["oil"], at: 1 }, { off: "oil" }, { off: ["oil", "oil"] }, { off: ["sugar"] }].map((b) => !!B.checkOff(b).error);
  ok(refused.every(Boolean) && J(B.checkOff({ off: ["gas", "salt"] })) === '{"off":["salt","gas"]}' && J(B.checkOff({ off: [] })) === '{"off":[]}',
    "1 a body is {off:[ids]}, known books each once, and nothing else: " + J(refused));
  const thrown = await B.booksOff({ STMT: { get: async () => { throw new Error("fixture: the store refused"); } } });
  ok(thrown === null && (await B.booksOff({})) === null, "1 a store that cannot be read says nothing, so nothing is hidden or refused on a guess");
}

async function counter(ok) {
  const s = await surface();
  try {
    const U = "abcd-efgh", V = "jklm-npqr", T = "0000-0002", host = "https://counter.fixture.test";
    s.env.DESK = { fetch: async () => Response.json({ ok: true, id: BUILD }) };
    const seal = (x) => Object.assign({ iv: "iv", ct: "ct" }, x);
    for (const u of [U, V]) await s.store.put("u:" + u, J({ issued: "2026-12-01", assoc: false, env: seal(), live: seal({ at: "2026-12-20T02:00:00.000Z", buildId: BUILD }),
      prices: seal({ at: "2026-12-20T01:00:00.000Z", week: "2026-12-14", digest: "d1" }) }));
    await s.putFixture(T, { live: seal({ at: "2026-12-20T05:00:00.000Z", buildId: "f".repeat(16) }), prices: seal({ at: "2026-12-20T05:30:00.000Z", digest: "fx" }) });
    const set = (off) => s.store.put(KEY, J({ off, at: "2026-12-22T00:00:00.000Z" }));

    /* 2 */
    const route = async (method, body, path = "/all/maker/books") => { const r = await s.owner(path, body, s.jwt, method); return [r.status, await r.json().catch(() => null)]; };
    const g0 = await route("GET"), p1 = await route("POST", { off: ["happy", "oil"] }), kept = JSON.parse(await s.store.get(KEY)), g1 = await route("GET");
    const no = [await route("POST", { off: ["sugar"] }), await route("POST", { off: ["oil"], on: true }), await route("POST", {}), await route("PUT", { off: [] })].map((r) => r[0]);
    const still = JSON.parse(await s.store.get(KEY)), practice = await route("GET", undefined, "/all/test/maker/books"), stranger = await s.owner("/all/maker/books", { off: [] }, null);
    ok(J(g0) === J([200, { ok: true, off: ["happy"] }]) && J(p1) === J([200, { ok: true, off: ["oil", "happy"] }]) && J(kept.off) === '["oil","happy"]' && /^\d{4}-\d\d-\d\dT/.test(kept.at)
      && J(g1) === J(p1) && J(no) === "[400,400,400,405]" && J(still) === J(kept) && practice[0] === 404 && stranger.status >= 400 && J(JSON.parse(await s.store.get(KEY))) === J(kept),
      "2 his route reads the books off, files the whole list and answers with it; anything else, the practice surface and a stranger file nothing: " + J([g0, p1, kept, no, practice[0], stranger.status]));

    /* 3 */
    const tok = await O.mintSession(s.env, U), tt = await O.mintSession(s.env, T);
    const read = async (path, k) => (await s.counter.fetch(new Request(host + path, { headers: { "X-Stmt-Session": k } }), s.env)).json();
    const three = [await read("/account", tok), await read("/account/stamp", tok), await read("/account", tt), await read("/account/stamp", tt)].map((j) => j.off);
    const whole = await read("/account", tok), realGet = s.store.get;
    s.store.get = async function (k, type) { if (k === KEY) throw new Error("fixture: the store refused"); return realGet.call(this, k, type); };
    const dark = await read("/account", tok), darkStamp = await read("/account/stamp", tok);
    s.store.get = realGet;
    ok(three.every((x) => J(x) === '["oil","happy"]') && whole.liveStatus === "current" && whole.live.ct === "ct" && dark.ok && dark.liveStatus === "current" && !("off" in dark) && darkStamp.ok && !("off" in darkStamp),
      "3 /account and /account/stamp carry the books off, a practice account's too, beside the live verdict; a store that cannot be read leaves it out of both: " + J([three, dark.liveStatus, "off" in dark, "off" in darkStamp]));

    /* 4 */
    const body = (product, r, x) => Object.assign({ product, qty: 1, unit: 25, total: 25, mode: "collect", digest: "d1", rid: rid(r) }, x);
    const send = async (k, b) => { const r = await s.counter.fetch(new Request(host + "/orders", { method: "POST", headers: { "X-Stmt-Session": k, "content-type": "application/json" }, body: J(b) }), s.env); return [r.status, await r.json()]; };
    const orders = () => s.harness.db.prepare("SELECT count(*) n FROM ord").get().n;
    await set(["happy"]);
    const shut = await send(tok, body("happy", "1")), n0 = orders(), salt = await send(tok, body("salt", "2"));
    const his = await O.placeOrder(s.env, U, body("happy", "3"), "desk");
    await set([]);
    const again = await send(tok, body("happy", "4"));
    ok(shut[0] === 400 && shut[1].code === "bookOff" && /not on your price list/.test(shut[1].error) && !/smiley|happy/i.test(shut[1].error) && n0 === 0 && salt[1].ok && his.order && his.order.product === "happy" && again[1].ok,
      "4 a customer's order for a hidden book is refused and files nothing, naming no product; another book is taken, his own order for them is, and theirs is once the book is on: " + J([shut, n0, salt[0], his.error || his.order.status, again[0]]));

    /* 5 */
    const placed = again[1].order;
    await set(["happy"]);
    const change = await O.replaceOrder(s.env, U, placed.id, body("happy", "5", { qty: 5, unit: 20, total: 100, buildId: BUILD }));
    const stands = s.harness.db.prepare("SELECT doc FROM ord").all().map((x) => JSON.parse(x.doc)).find((o) => o.id === placed.id);
    await set([]);
    const changed = await O.replaceOrder(s.env, U, placed.id, body("happy", "6", { qty: 5, unit: 20, total: 100, buildId: BUILD }));
    ok(change.code === "bookOff" && stands.status === "placed" && stands.qty === 1 && changed.order && changed.order.qty === 5,
      "5 a change to an order on a hidden book is refused and the order stands as it was; once the book is on the same change is taken: " + J([change, stands.status, stands.qty, changed.error || changed.order.qty]));

    /* 6 */
    const pool = (await O.poolOpen(s.env, { product: "happy", q: 5, target: 20 })).pool;
    const join = (u, r) => O.poolJoin(s.env, u, pool.id, { q: 5, total: 100, unit: 20, digest: "d1", rid: rid(r) });
    const joined = await join(V, "7");
    await set(["happy"]);
    const seen = [(await O.poolsOf(s.env, U)).length, (await O.poolsOf(s.env, V)).length], refused = await join(U, "8");
    await set([]);
    const back = (await O.poolsOf(s.env, U)).length, late = await join(U, "9");
    ok(!!joined.order && J(seen) === "[0,1]" && refused.code === "bookOff" && back === 1 && !!late.order,
      "6 a group order on a hidden book is on the page of the one who joined it and nobody else's, and a join is refused; on again, both are back: " + J([seen, refused.code, back, late.error || "joined"]));

    /* 6, the practice account: a place, a change and a join on its own fixture, and its group orders; his place for it is taken */
    const P = "0000-0000", fresh = (at, x) => s.putFixture(P, Object.assign({ at, live: seal({ at: "2026-12-20T05:00:00.000Z", buildId: BUILD }), orders: [],
      pools: [Object.assign({}, pool, { joins: [], seedUnits: 5 })], prices: seal({ digest: "fx", products: [{ product: "happy", sizes: [{ q: 1, price: 25 }, { q: 5, price: 100 }] }] }) }, x));
    const pbody = (r, x) => body("happy", r, Object.assign({ digest: "fx" }, x)), pjoin = (r) => TF.exampleJoin(s.env, P, pool.id, { q: 5, total: 100, unit: 20, digest: "fx", rid: rid(r) });
    await fresh("2026-12-20T07:00:00.000Z");
    const open1 = await TF.examplePlace(s.env, P, pbody("a"));
    await fresh("2026-12-20T08:00:00.000Z", { orders: [open1.order] });
    await set(["happy"]);
    const off = [(await TF.examplePlace(s.env, P, pbody("b"))).code, (await TF.exampleReplace(s.env, P, open1.order.id, { product: "happy", qty: 5, mode: "collect", digest: "fx", rid: rid("c") })).code, (await pjoin("d")).code,
      (await TF.examplePools(s.env, P)).length, (await TF.examplePools(s.env, P, true)).length];
    const hisP = await TF.examplePlace(s.env, P, pbody("e"), "desk");
    await set([]);
    const shown = (await TF.examplePools(s.env, P)).length, on = [await TF.exampleReplace(s.env, P, open1.order.id, { product: "happy", qty: 5, mode: "collect", digest: "fx", rid: rid("f") }), await pjoin("1")];
    await set(["happy"]);
    const mineStill = (await TF.examplePools(s.env, P)).length;
    ok(!!open1.order && J(off) === '["bookOff","bookOff","bookOff",0,1]' && !!hisP.order && shown === 1 && on.every((x) => !!x.order) && mineStill === 1,
      "6 the practice account follows the switch too: a place, a change and a join are refused and its group order is gone, his own place for it is taken, and once on, or once joined, all are back: "
      + J([off, hisP.error || hisP.order.status, shown, on.map((x) => x.error || x.order.qty), mineStill]));
  } finally { s.close(); }
}

/* a customer's page, or his own opening theirs, on one account whose books off the test moves */
async function openPage(pageWork, state) {
  const C = await import("../tools/stmt-crypto.mjs"), { landingPage } = await import("../stmt/page.js"), { JSDOM, VirtualConsole } = await import("jsdom");
  const U = "ctab-cdef", PASS = "fixture-pass-bk-1", ck = await C.contentKey("test-secret", U), errs = [], intervals = [], n = { account: 0 };
  const enc = (x) => C.encryptWith(ck, J(x)), reply = (status, j) => ({ ok: status < 400, status, type: "basic", json: async () => j });
  const size = (q, price) => ({ q, price });
  const prices = async () => Object.assign({ at: "2026-12-20T01:00:00Z", week: "2026-12-14", digest: state.digest }, await enc({ at: "2026-12-20T01:00:00Z", week: { monday: "2026-12-14", label: "This week" }, digest: state.digest,
    soon: [{ product: "gas" }], products: [{ product: "salt", unit: "unit", basis: "tier", sizes: [size(1, 111), size(5, 511)] }, { product: "happy", unit: "unit", basis: "tier", sizes: [size(1, 27), size(5, 107)] }] }));
  const card = await enc({ at: "2026-12-20T01:00:00Z", month: "2026-12", products: ["salt", "happy"].map((product) => ({ product, unit: "unit", sold: 3, reward: { next: 2, held: 0 }, loyal: null })) });
  const env = await enc({ v: 1, issued: "2026-12-01", statements: [] });
  const account = async () => ({ ok: true, u: U, issued: "2026-12-01", assoc: false, env, live: null, liveStatus: "none", card: Object.assign({ at: "2026-12-20T01:00:00Z" }, card), prices: await prices(), ...(state.off ? { off: state.off } : {}) });
  const stamp = async () => ({ ok: true, issued: "2026-12-01", liveStatus: "none", live: null, prices: { at: "2026-12-20T01:00:00Z", digest: state.digest }, card: { at: "2026-12-20T01:00:00Z" }, ...(state.off ? { off: state.off } : {}) });
  const vc = new VirtualConsole(); vc.on("jsdomError", (e) => errs.push(String(e.message || e)));
  /* the page's own words for what it holds, read out of its closure */
  const html = landingPage(U, "nbk", null).replace("  function enter(u, body, b, x, ck, keep){", "  window.__held=function(){ return {prices:prices, card:card, off:offBooks}; }; window.__act=function(v,a){ view=v; act=a; }; window.__cut=booksCut; window.__moved=pricesMoved; window.__place=oPlaceIt; window.__draft=function(){ return draft; };\n  function enter(u, body, b, x, ck, keep){");
  const dom = new JSDOM(html, { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) {
    try { Object.defineProperty(w, "crypto", { value: webcrypto, configurable: true }); } catch (e) { w.crypto = webcrypto; }
    w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = () => {};
    const real = w.setInterval.bind(w); w.setInterval = (f, ms) => { const id = real(f, ms); intervals.push({ f, ms }); return id; };
    w.fetch = async (path, init) => {
      const p = String(path), m = (init && init.method) || "GET";
      if (p === "/open") return reply(200, { byMaster: false, wrap: await C.wrapKey(PASS, ck), wrapMaster: null, session: "sess-bk", ...(await account()) });
      if (p === "/account") { n.account++; return reply(200, await account()); }
      if (p === "/account/stamp") return reply(200, await stamp());
      if (p === "/orders" && m === "GET") return reply(200, { ok: true, orders: [], claims: [] });
      if (p === "/orders" && m === "POST") { state.sent = (state.sent || []).concat([JSON.parse(init.body).product]);
        return JSON.parse(init.body).product === "happy" ? reply(400, { ok: false, error: "fixture: not on the list", code: "bookOff" }) : reply(200, { ok: true, order: { id: "o" + state.sent.length } }); }
      if (p === "/hours") return reply(200, { open: true });
      if (p === "/bulletin") return reply(200, { ok: true, lines: [], mode: "run" });
      if (p === "/thread") return reply(200, { ok: true, thread: { at: null, msgs: [] } });
      return reply(404, { ok: false });
    };
  } });
  const w = dom.window, d = w.document, work = pageWork(w);
  d.getElementById("un").value = U; d.getElementById("pw").value = PASS;
  d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
  for (let i = 0; i < 400 && d.getElementById("tabs").hidden; i++) await new Promise((r) => setTimeout(r, 15));
  const settle = async () => { await work.quiet(); await new Promise((r) => setTimeout(r, 60)); await work.quiet(); };
  await settle();
  const tick = async () => { intervals.filter((i) => i.ms === 10000).pop().f(); await settle(); };
  const held = () => { const h = w.__held(); return [h.prices.products.map((p) => p.product).join(), h.prices.soon.map((p) => p.product).join(), h.card ? h.card.products.map((p) => p.product).join() : null].join("|"); };
  const says = (x) => new RegExp("(?<![\\d.,])" + x + "(?![\\d,])").test(t(d.getElementById("pPrices")));
  return { w, d, n, errs, tick, settle, held, says, prices, close: () => w.close() };
}

async function page(ok, pageWork) {
  const state = { off: ["happy"], digest: "list-one" }, p = await openPage(pageWork, state);
  try {
    /* 7 */
    const first = [p.held(), p.says("111"), p.says("27")], reads = p.n.account;
    await p.tick();
    const same = p.n.account - reads;
    state.off = ["gas"]; await p.tick();
    const on = [p.held(), p.says("27")], followed = p.n.account - reads;
    state.off = ["salt", "happy"]; await p.tick();
    const both = [p.held(), p.says("111"), p.says("27")];
    state.off = null; state.digest = "list-two"; await p.tick();
    const unsaid = p.held();
    ok(J(first) === J(["salt|gas|salt", true, false]) && same === 0 && J(on) === J(["salt,happy||salt,happy", true]) && followed === 1 && J(both) === J(["|gas|", false, false]) && unsaid === "|gas|" && p.errs.length === 0,
      "7 a hidden book is on no price, no book coming back and no card; an open page follows his tap on its next poll, both ways, and an answer that says none keeps the last: "
      + J([first, same, on, followed, both, unsaid, p.errs]));
    /* 8 */
    state.off = ["happy"]; state.digest = "list-three"; await p.tick();
    p.w.__draft().check = { lines: [], digest: "list-three" };
    state.digest = "list-four"; await p.w.__moved(await p.prices()); await p.settle();
    ok(p.held() === "salt|gas|salt" && p.w.__held().prices.digest === "list-four", "8 a list opened afresh as Place finds the prices moved is cut the same way: " + J([p.held(), p.w.__held().prices.digest]));
    state.off = []; state.digest = "list-five"; await p.tick();
    const line = (product, total) => ({ product, q: 1, rate: total, total, shown: total, rid: rid(product === "salt" ? "a" : "b"), was: null });
    const dr = p.w.__draft(); dr.bk = { happy: "1", salt: "1" }; dr.step = "check"; dr.check = { lines: [line("salt", 111), line("happy", 27)], mode: "collect", place: "", digest: "list-five", say: "", propose: "" };
    const before = p.held(); await p.w.__place(false); await p.settle();
    const c = p.w.__draft().check, after = [p.held(), c && c.lines.map((l) => [l.product, l.placed || null, !!l.gone]), (p.w.__draft().bk || {}).happy || null, p.w.__draft().busy, /not on your price list/.test(p.w.__draft().snote || "")];
    ok(before === "salt,happy|gas|salt,happy" && J(state.sent) === '["salt","happy"]' && J(after) === J(["salt|gas|salt", [["salt", "o1", false], ["happy", null, true]], null, false, true]) && p.errs.length === 0,
      "8 a book turned off with its sheet open: the line before it is placed, its own reads as no longer on their list, and it leaves the prices, the card and the basket at once: " + J([before, state.sent, after, p.errs]));
    state.off = ["happy"]; state.digest = "list-six"; await p.tick();
    /* 9 */
    const three = () => ({ products: [{ product: "salt" }, { product: "happy" }], soon: [{ product: "happy" }] });
    const his = three(), view = three(), none = p.w.__cut(null);
    p.w.__act(true, true); p.w.__cut(his); p.w.__act(true, false); p.w.__cut(view); p.w.__act(false, false);
    ok(J(his) === J(three()) && J(view) === J({ products: [{ product: "salt" }], soon: [] }) && none === undefined, "9 his View as them is cut as theirs is, and his Order for them holds every book: " + J([his, view]));
  } finally { p.close(); }
}

async function admin(ok, pageWork) {
  const NAMES = { salt: "Salt", oil: "Oil", candy: "Candy", rice: "Rice Black 200", ricejelly: "Rice Jelly 100", gas: "Gas", flour: "Flour", happy: "Smiley" };
  const sw = { off: ["happy"], reads: 0, refuse: false }; let answer, held; const hold = () => { held = new Promise((done) => { answer = done; }); }; hold();
  const p = await richOwnerPage({ pageWork, extra: (route, body) => {
    if (route !== "/all/maker/books") return undefined;
    if (!body) { sw.reads++; return held.then(() => ({ ok: true, off: sw.off })); }   /* answered after everything else on the page is, so what draws it is its own answer */
    if (sw.refuse) return { ok: false, error: "fixture: not now" };
    sw.off = body.off; return { ok: true, off: sw.off };
  } });
  try {
    const d = p.d, quiet = () => p.work.quiet(), of = (k) => d.querySelector('[data-act="books.switch"][data-key="' + k + '"]');
    await quiet(); d.querySelector('[data-act="nav.shop"]').click(); d.querySelector('[data-act="part.shop.hours"]').click();
    for (let i = 0; i < 40; i++) await new Promise((done) => setTimeout(done, 5));
    const early = [...d.querySelectorAll('[data-act="books.switch"]')];
    ok(early.length === QUOTE_BOOKS.length && early.every((i) => i.disabled) && /^Reading the switches/.test(t(d.querySelector("#makerBooksSeen .amb-settings__foot"))), "10 before the read answers every Switch is held and the foot says it is reading: " + J([early.length, sw.reads]));
    answer(); await quiet();
    const box = () => d.getElementById("makerBooksSeen"), rows = () => [...box().querySelectorAll(".amb-setting")];
    const drawn = rows().map((r) => t(r.querySelector(".amb-setting__name")) + "=" + (r.querySelector("input").checked ? "on" : "off")).join("|");
    ok(t(box().querySelector("h3")) === "Books customers see" && drawn === QUOTE_BOOKS.map((b) => NAMES[b] + "=" + (b === "happy" ? "off" : "on")).join("|")
      && rows().every((r) => { const i = r.querySelector("input"); return i.getAttribute("role") === "switch" && !i.disabled && i.getAttribute("aria-label") === t(r.querySelector(".amb-setting__name")); })
      && /cannot order it/.test(t(box().querySelector(".amb-settings__foot"))) && sw.reads === 1,
      "10 Shop's Now holds one Switch a book, each by its name, Smiley off and the rest on, as the one read says: " + J([drawn, sw.reads]));
    const n0 = p.posts.length, mine = () => p.posts.slice(n0).filter((x) => x.route === "/all/maker/books").map((x) => x.body);
    await p.click(of("oil")); await quiet();
    const one = [of("oil").checked, t(d.getElementById("makerHoursMessage")), d.activeElement === of("oil")];
    await p.click(of("happy")); await quiet();
    const two = [of("happy").checked, of("oil").checked, t(d.getElementById("makerHoursMessage"))];
    ok(J(mine()) === J([{ off: ["oil", "happy"] }, { off: ["oil"] }]) && J(one) === J([false, "Oil is off: customers stop seeing it within a minute.", true])
      && J(two) === J([true, false, "Smiley is on: customers see it within a minute."]),
      "10 a tap posts the whole list, draws the answer, says it and keeps the focus: " + J([mine(), one, two]));
    sw.refuse = true;
    await p.click(of("gas")); await quiet();
    ok(of("gas").checked === true && !of("gas").disabled && J(sw.off) === '["oil"]' && t(d.getElementById("makerHoursMessage")).length > 0 && !/is off/.test(t(d.getElementById("makerHoursMessage"))),
      "10 a refusal puts the Switch back as it was and is said: " + J([of("gas").checked, t(d.getElementById("makerHoursMessage"))]));
    /* over a minute later the list is read again; a tap made while that read is out would be drawn over by its older answer, and the next would post it */
    const now = p.w.Date.now; p.w.Date.now = () => now.call(p.w.Date) + 61000; hold();
    d.querySelector('[data-act="nav.needs"]').click(); d.querySelector('[data-act="nav.shop"]').click();
    for (let i = 0; i < 40; i++) await new Promise((done) => setTimeout(done, 5));
    const out = [...d.querySelectorAll('[data-act="books.switch"]')].map((i) => [i.disabled, i.checked]), n1 = p.posts.length;
    of("salt").click(); answer(); await quiet();
    ok(sw.reads === 2 && out.length === QUOTE_BOOKS.length && out.every((x) => x[0]) && out.filter((x) => !x[1]).length === 1 && p.posts.slice(n1).every((x) => x.route !== "/all/maker/books") && !of("salt").disabled && of("salt").checked,
      "10 a later read holds every Switch as it last stood until it answers, so no tap is lost under it: " + J([sw.reads, out, of("salt").checked]));
  } finally { if (p.w && p.w.close) p.w.close(); }
}
