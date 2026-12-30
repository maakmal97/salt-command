/* test/notify-landing.mjs: EVERY NOTIFICATION LANDS ON THE PART THAT ANSWERS IT (docs/STATEMENTS.md). A customer's line on an order lands on that order's conversation, never on Customers, Messages' account threads. What is proved here, each check red under its
 * own mutation (test/notify-landing.mutations.json), invented codes only (rule 2):
 *   A1 Salt Admin's worker: a wake that names an order carries its want (#order, #money, #reply and the id) beside the kind's place; one that names none carries the
 *      place, and a customer's line the newest-line want (#said/new); approve opens Approve, a cancellation Ended, a rating Done
 *   A2 a tap tells an open Salt Admin the place and the want, and with none open opens /all at the want; a banner the worker before the wants showed is given its
 *      order's want at the tap; Something needs you opens Needs you
 *   B1 Salt Admin, told a want: the order opens in the part it is filed in, at its Money received or its top, and #reply opens its conversation in Messages with the
 *      box ready; an order it does not hold opens nothing
 *   B2 a place alone (a page's worker from before the wants) still opens that place
 *   B3 said/new opens the newest line waiting on him in Messages: an order's conversation when it is newer, else the account's thread
 *   B4 a page opened at a want lands there; Needs you's order line opens its conversation and two payments at Money received
 *   B5 a read of his own that overtakes the want's still opens the order; said/new with no orders read yet waits for them
 *   C1 the Counter's worker: a banner about an order opens it at the part its kind is about (#o=<id>/<part>), a kind whose case says they owe at the Bill, others at the top
 *   C2 the Counter, opened at an order's part or told one, opens the order and brings that part into view, his newest line for a line of his
 *   D1 to D3 a tap clears its own banner and every other of the same order, sheet, tag or (on the Counter) thread, and nothing else, on Salt Counter, Salt Admin and
 *      the Desk; a phone that cannot list its banners still closes the one tapped and opens the page
 *   D4 what is sealed carries the order's sheet, and only an id that is one
 * Drawn by the maker harness (test/maker-act.mjs) and a signed-in Counter page. */
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { webcrypto } from "node:crypto";
import { JSDOM } from "jsdom";
import { ADMIN_SW_JS, ADMIN_NEWS } from "../stmt/admin-sw.js";
import { SW_JS } from "../stmt/sw.js";
import { sealedNews } from "../stmt/push.js";
import { wakes } from "../stmt/orders.js";
import { landingPage } from "../stmt/page.js";
import * as C from "../tools/stmt-crypto.mjs";
import { richOwnerPage, byAct } from "./maker-act.mjs";

const J = JSON.stringify;
const base = { product: "salt", delivery: 0, paid: 0, msgs: [], payments: [], history: [] };
const LATE = "2026-10-10T09:00:00.000Z", EARLY = "2026-10-10T07:00:00.000Z";

/* a service worker run in vm: its handlers, the banners it shows, the windows it tells and opens */
function worker(src, href) {
  const handlers = {}, shown = [], opened = [], up = [];
  let clients = [], deaf = false;
  /* the phone's own list, as an iPhone keeps it: a banner never replaces another by its tag */
  const put = (t, o) => { const n = { title: t, tag: o.tag, data: o.data, close() { const i = up.indexOf(n); if (i >= 0) up.splice(i, 1); } }; up.push(n); return n; };
  const ctx = { URL, Date, console, fetch: async () => ({ ok: false }),
    self: { addEventListener: (t, f) => { handlers[t] = f; }, location: { href }, skipWaiting() {},
      registration: { scope: new URL("./", href).href, showNotification: async (t, o) => { shown.push([t, o]); put(t, o); },
        getNotifications: async () => { if (deaf) throw new Error("no list"); return up.slice(); } },
      clients: { claim() {}, matchAll: async () => clients, openWindow: async (u) => { opened.push(u); } } } };
  ctx.clients = ctx.self.clients;
  vm.createContext(ctx); vm.runInContext(src, ctx);
  return {
    shown, opened, up, put, set clients(c) { clients = c; }, set deaf(x) { deaf = x; },
    tap: async (n) => { const w = []; handlers.notificationclick({ notification: n, waitUntil: (x) => { w.push(x); } }); await Promise.all(w); },
    push: async (data) => { let p; handlers.push({ data: data && { json: () => data }, waitUntil: (x) => { p = x; } }); await p; return shown[shown.length - 1]; },
    click: async (data) => { let p; handlers.notificationclick({ notification: { close() {}, data }, waitUntil: (x) => { p = x; } }); await p; }
  };
}
const win = (url) => { const w = { url, told: [], focused: 0 }; w.postMessage = (m) => w.told.push(m); w.focus = async () => { w.focused++; return w; }; return w; };

export async function run({ ok, pageWork }) {
  /* ---- A: Salt Admin's worker ---- */
  {
    const sw = worker(ADMIN_SW_JS, "https://counter.fixture.test/all/sw.js"), O = "ord-n1";
    const withO = {}, without = {};
    for (const k of Object.keys(ADMIN_NEWS)) { withO[k] = (await sw.push({ k, o: O }))[1].data; without[k] = (await sw.push({ k }))[1].data; }
    const wantO = { order: "#order/", pay: "#money/", cancel: "#order/", said: "#reply/", rate: "#order/", take: "#order/", pass: "#order/", approve: "" };
    const place = { order: "#orders", pay: "#orders/payments", cancel: "#orders/ended", said: "#customers/messages", rate: "#orders/done", take: "#orders", pass: "#orders", approve: "#orders/approve" };
    ok(Object.keys(wantO).every((k) => withO[k].want === (wantO[k] ? wantO[k] + O : "") && withO[k].hash === place[k] && without[k].hash === place[k] && without[k].want === (k === "said" ? "#said/new" : "")),
      "A1: a wake naming an order carries its want beside the kind's place, one naming none the place (a customer's line the newest-line want): " + J({ withO, without }));
    const open = win("https://counter.fixture.test/all#needs");
    sw.clients = [open];
    await sw.click(withO.said);
    const toldOpen = open.told[0];
    sw.clients = [win("https://counter.fixture.test/all/test")];
    await sw.click(withO.pay); await sw.click(without.said); await sw.click(without.approve);
    await sw.click({ hash: "#customers/messages", order: O }); await sw.click({ hash: "#orders/payments", order: O }); await sw.click({ hash: "#orders", order: O });
    const fall = (await sw.push(null))[1].data; await sw.click(fall);
    ok(J(toldOpen) === J({ salt: "admin", hash: "#customers/messages", want: "#reply/" + O }) && open.focused === 1
      && J(sw.opened) === J(["/all#money/" + O, "/all#said/new", "/all#orders/approve", "/all#reply/" + O, "/all#money/" + O, "/all#order/" + O, "/all#needs"]),
      "A2: a tap tells an open Salt Admin the place and the want, and with none open opens /all at the want, else the place; a banner from the worker before the wants is given its order's want; Something needs you opens Needs you: " + J({ toldOpen, opened: sw.opened }));
  }

  /* ---- B: Salt Admin's page ---- */
  const orders = (u) => [
    { ...base, u, id: "ord-n1", status: "ready", mode: "collect", qty: 1, moved: 1, total: 100, at: EARLY, msgs: [{ by: "customer", at: LATE, text: "Is it in?" }] },
    { ...base, u, id: "ord-n2", status: "acknowledged", mode: "collect", qty: 1, total: 100, at: EARLY,
      payments: [{ claim: "waiting", amount: 30, at: EARLY }, { claim: "waiting", amount: 40, at: LATE }] },
    { ...base, u, id: "ord-n3", status: "done", mode: "collect", qty: 1, moved: 1, total: 100, paid: 100, at: EARLY, rating: { stars: 5 } }
  ];
  const admin = async (o = {}) => {
    const st = { listen: null };
    const p = await richOwnerPage({ pageWork, probe: true, hash: o.hash || "",
      review: (j) => ({ ...j, orders: j.orders.concat(orders(j.orders[0].u), (o.more || []).map((x) => ({ ...base, u: j.orders[0].u, ...x }))) }),
      threads: o.threads || null,
      before(w) {
        w.PushManager = function PushManager() {};
        w.Notification = { permission: "default", requestPermission: async () => "default" };
        Object.defineProperty(w.navigator, "serviceWorker", { configurable: true, value: {
          addEventListener: (t, f) => { if (t === "message") st.listen = f; }, register: async () => null, getRegistration: async () => undefined } });
      } });
    await p.work.quiet();
    p.tell = async (data) => { st.listen({ data: Object.assign({ salt: "admin" }, data) }); await p.work.quiet(); await p.work.quiet(); };
    return p;
  };
  const cardOpen = (d, id) => !!d.querySelector('#makerReview [data-maker-card="' + id + '"]');
  const partOn = (d) => { const b = d.querySelector('.aparts[data-place="orders"] [aria-pressed="true"]'); return b ? b.getAttribute("data-part") : ""; };
  const placeOn = (d) => { const b = d.querySelector('.place[data-m][aria-current="page"]'); return b ? b.getAttribute("data-m") : ""; };
  /* an order's conversation open in Messages, its reply box in focus when box is asked */
  const chatOn = (d, id, box) => { const r = d.getElementById("makerChatOpen"); if (!r || r.hidden || r.getAttribute("data-key") !== "o:" + id) return false;
    return !box || d.activeElement === r.querySelector('[data-act="order.reply-text"]'); };
  /* the conversation's head names the customer's code and what the order is, never a bare " · Order" (a cold open drew it before the orders were read) */
  const headNamed = (d) => { const h = d.querySelector("#makerChatOpen .chathead__code"); return !!h && !/^\s*·/.test(h.textContent) && !!d.querySelector("#makerChatOpen .chathead .amb-thread__sub"); };
  const focusIs = (d, id, sel) => { const c = d.querySelector('#makerReview [data-maker-card="' + id + '"]'), n = c && c.querySelector(sel); return !!n && d.activeElement === n; };
  {
    const p = await admin(), d = p.d;
    await p.tell({ hash: "#customers/messages", want: "#reply/ord-n1" });
    const r1 = [placeOn(d), chatOn(d, "ord-n1", true)];
    await p.tell({ hash: "#orders/payments", want: "#money/ord-n2" });
    const r2 = [partOn(d), cardOpen(d, "ord-n2"), focusIs(d, "ord-n2", '[data-sect="money"]')];
    await p.tell({ hash: "#orders/done", want: "#order/ord-n3" });
    const r3 = [partOn(d), cardOpen(d, "ord-n3")];
    await p.tell({ hash: "#orders", want: "#order/ord-gone" });
    const r4 = [placeOn(d), partOn(d), !!d.querySelector("#makerReview [data-maker-card]")];
    ok(J(r1) === J(["customers", true]) && J(r2) === J(["todo", true, true]) && J(r3) === J(["done", true]) && J(r4) === J(["orders", "todo", false]),
      "B1: told a want, #reply opens the order's conversation in Messages with its box ready, and the order opens in its own part at its Money received or at its top; an order it does not hold opens nothing: " + J({ r1, r2, r3, r4 }));
    await p.tell({ hash: "#orders/approve", want: "" });
    const approve = [placeOn(d), !!d.querySelector('[data-approve][aria-current="true"]')];   /* Approve has no tab of its own: the bar's Approve says it is the view */
    await p.tell({ hash: "#customers/messages" });
    ok(J(approve) === J(["orders", true]) && placeOn(d) === "customers" && !!d.querySelector('.aparts[data-place="customers"] [data-part="messages"][aria-pressed="true"]'),
      "B2: a place alone, as a worker from before the wants sends it, still opens that place: " + J({ approve, place: placeOn(d) }));
    p.w.close();
  }
  {
    /* the order's line (LATE) is newer than the thread's (the fixture's, 08:00), so its conversation opens; with the thread's newer, the thread opens */
    const p1 = await admin();
    await p1.tell({ hash: "#customers/messages", want: "#said/new" });
    const o1 = [placeOn(p1.d), chatOn(p1.d, "ord-n1", true)];
    p1.w.close();
    const p2 = await admin({ threads: (j) => ({ ...j, threads: [{ u: "abcd-efgh", msgs: [{ by: "customer", at: "2026-10-10T10:00:00.000Z", text: "Hello" }] }] }) });
    await p2.tell({ hash: "#customers/messages", want: "#said/new" });
    const open2 = p2.d.getElementById("makerChatOpen"), o2 = [placeOn(p2.d), !!open2 && !open2.hidden && open2.getAttribute("data-key")];
    p2.w.close();
    /* an order whose newest entry carries no words is not in the list, so it never outranks the thread waiting */
    const p3 = await admin({ threads: (j) => ({ ...j, threads: [{ u: "abcd-efgh", msgs: [{ by: "customer", at: "2026-10-10T10:00:00.000Z", text: "Hello" }] }] }),
      more: [{ id: "ord-n4", status: "acknowledged", mode: "collect", qty: 1, total: 100, at: EARLY, msgs: [{ by: "customer", at: "2026-10-10T08:00:00.000Z", text: "Hi" }, { by: "customer", at: "2026-10-10T11:00:00.000Z" }] }] });
    await p3.tell({ hash: "#customers/messages", want: "#said/new" });
    const open3 = p3.d.getElementById("makerChatOpen"), o3 = [placeOn(p3.d), !!open3 && !open3.hidden && open3.getAttribute("data-key")];
    p3.w.close();
    ok(J(o1) === J(["customers", true]) && J(o2) === J(["customers", "abcd-efgh"]) && J(o3) === J(["customers", "abcd-efgh"]),
      "B3: said/new opens the newest line waiting on him in Messages, an order's conversation when newer, else the thread: " + J({ o1, o2, o3 }));
  }
  {
    const p = await admin({ hash: "#reply/ord-n1" }), d = p.d;
    await p.work.quiet();
    const boot = [placeOn(d), chatOn(d, "ord-n1", true), headNamed(d)];
    byAct(d, "nav.needs").click(); await p.work.quiet();
    const reply = byAct(d, "need.reply", "om:ord-n1"); if (reply) reply.click(); await p.work.quiet(); await p.work.quiet();
    const needLine = [!!reply, placeOn(d), chatOn(d, "ord-n1")];
    byAct(d, "nav.needs").click(); await p.work.quiet();
    const review = byAct(d, "need.review", "p:ord-n2"); if (review) review.click(); await p.work.quiet(); await p.work.quiet();
    const needPay = [!!review, cardOpen(d, "ord-n2"), focusIs(d, "ord-n2", '[data-sect="money"]')];
    p.w.close();
    ok(J(boot) === J(["customers", true, true]) && J(needLine) === J([true, "customers", true]) && J(needPay) === J([true, true, true]),
      "B4: a page opened at a want lands there, and Needs you's order line opens its conversation and two payments at Money received: " + J({ boot, needLine, needPay }));
  }

  {
    /* B5: a read of his own started while the want's is out stands the want's read down; the later read opens the order */
    const p = await admin(), d = p.d;
    p.tell({ hash: "#orders/payments", want: "#money/ord-n2" });
    p.w.__owner("loadMaker()");
    await p.work.quiet(); await p.work.quiet();
    const overtaken = [cardOpen(d, "ord-n2"), focusIs(d, "ord-n2", '[data-sect="money"]')];
    /* said/new with no orders read yet: the line waits for the orders on their way (the place's own fresh read), the order's being newer */
    byAct(d, "nav.customers").click(); await p.work.quiet();
    p.w.__owner("makerData=null; reviewReading=true");
    await p.tell({ hash: "#customers/messages", want: "#said/new" });
    await p.work.quiet(); await p.work.quiet();
    const cold = [placeOn(d), chatOn(d, "ord-n1", true)];
    /* and with no orders read and none on its way (every read failed), the threads are read alone: the thread opens at once. Messages reads
       the orders itself, so here every read of them fails */
    byAct(d, "nav.customers").click(); await p.work.quiet();
    p.w.__owner("var refsWas=refs; refs=function(u){ return /maker[/]review/.test(u)?Promise.reject(new Error('down')):refsWas.apply(this,arguments); }; makerData=null; reviewReading=false");
    await p.tell({ hash: "#customers/messages", want: "#said/new" });
    const alone = p.d.getElementById("makerChatOpen"), lone = [placeOn(d), !!alone && !alone.hidden && alone.getAttribute("data-key")];
    p.w.close();
    ok(J(overtaken) === J([true, true]) && J(cold) === J(["customers", true]) && J(lone) === J(["customers", "abcd-efgh"]),
      "B5: a read of his own that overtakes the want's still opens the order; said/new with no orders read yet waits for the read on its way and opens the newer order's conversation, and with none on its way opens the thread: " + J({ overtaken, cold, lone }));
  }

  /* ---- D: a tap clears what it answers ---- */
  {
    const S = "sheet-one-of-his-own", S2 = "sheet-two-of-another", o = (n) => "20260924" + "10150" + n + "-ab12cd34";
    const names = (sw) => sw.up.map((n) => n.name).sort().join(" ");
    const fill = async (sw, list) => { for (const [name, data] of list) { await sw.push(data); sw.up[sw.up.length - 1].name = name; } };
    const tapOn = async (sw, name) => { const n = sw.up.find((x) => x.name === name); if (n) await sw.tap(n); };
    const m = (n) => "2026-12-30T04:0" + n + ":00.000Z";
    const c = worker(SW_JS, "https://site.test/sw.js?u=abcd-efgh");
    const all = [["a1", { k: "confirmed", o: o(1), s: S }], ["a2", { k: "ready-collect", o: o(1), s: S }], ["aLine", { k: "reply", o: o(1), t: "Soon", m: m(1), s: S }], ["b", { k: "confirmed", o: o(2), s: S }],
      ["bOld", { k: "paid", o: o(2) }], ["bLine", { k: "reply", o: o(2), t: "Here", m: m(2), s: S }], ["other", { k: "confirmed", o: o(3), s: S2 }], ["lone", { k: "confirmed", o: o(4) }], ["loneLine", { k: "reply", o: o(4), t: "Yes", m: m(5) }], ["t1", { k: "message", o: "", t: "Hi", m: m(3) }], ["t2", { k: "message", o: "", t: "Hello", m: m(4) }]];
    await fill(c, all);
    await tapOn(c, "b"); const sheet = names(c);
    await tapOn(c, "lone"); const lone = names(c);
    await tapOn(c, "t1"); const thread = names(c);
    ok(sheet === "lone loneLine other t1 t2" && lone === "other t1 t2" && thread === "other" && c.opened.length === 3,
      "D1: on Salt Counter a tap clears its order's banners and every one of the orders on its sheet, a lone order its own, a line on the thread the thread's, and leaves the rest: " + J({ sheet, lone, thread, opened: c.opened }));
    const c2 = worker(SW_JS, "https://site.test/sw.js?u=abcd-efgh");
    await fill(c2, all.slice(0, 2)); c2.deaf = true; await tapOn(c2, "a2");
    ok(names(c2) === "a1" && c2.opened.length === 1, "D1: a phone that cannot list its banners closes the one tapped and still opens the order: " + J([names(c2), c2.opened]));

    const a = worker(ADMIN_SW_JS, "https://counter.fixture.test/all/sw.js");
    await fill(a, [["new1", { k: "order", o: o(1), s: S }], ["new2", { k: "order", o: o(2), s: S }], ["pay2", { k: "pay", o: o(2), s: S }], ["pay3", { k: "pay", o: o(3), s: S2 }], ["lone", { k: "order", o: o(4) }], ["rows1", { k: "approve" }], ["rows2", { k: "approve" }]]);
    await tapOn(a, "new1"); const aSheet = names(a);
    await tapOn(a, "rows1"); const rows = names(a);
    ok(aSheet === "lone pay3 rows1 rows2" && rows === "lone pay3", "D2: on Salt Admin a tap on one order of a sheet clears the sheet's, a tap on rows to approve every one of those, and the rest stay: " + J({ aSheet, rows }));

    const d = worker(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), "https://salt-command.example/sw.js");
    for (const [name, tag] of [["s1", "salt"], ["s2", "salt"], ["f", "i-folded"]]) d.put(name, { tag, data: { url: "./" } }).name = name;
    await tapOn(d, "s1");
    ok(names(d) === "f" && d.opened.length === 1, "D3: on the Desk a tap clears every banner under its tag and leaves the others: " + J([names(d), d.opened]));

    const ack = { kind: "status", by: "desk", status: "acknowledged", at: m(1) }, on = wakes(ack, { id: o(1), sheet: S }, false), off = wakes(ack, { id: o(1) }, false);
    ok(on.s === S && !("s" in off) && sealedNews(on, on.o).s === S && !("s" in sealedNews({ k: "paid", s: "no sheet" }, o(1))) && !("s" in sealedNews({ k: "message", s: S }, "")),
      "D4: a wake carries its order's sheet to the phone, none for an order placed alone, and never a word that is no sheet's id: " + J({ on, off }));
  }

  /* ---- C: the Counter ---- */
  const id = "20260924101500-ab12cd34";
  {
    const sw = worker(SW_JS, "https://site.test/sw.js?u=abcd-efgh");
    const at = {};
    for (const k of ["reply", "rate", "offer", "confirm", "paid", "notfound", "due", "changed", "discount", "corrected", "confirmed", "ready-collect", "delivered", "message", "remind"])
      at[k] = (await sw.push({ k, o: k === "message" ? "" : id }))[1].data;
    const owed = (await sw.push({ k: "ready-collect", o: id, v: "owed" }))[1].data, paidCase = (await sw.push({ k: "ready-collect", o: id, v: "paid" }))[1].data;
    const PART = { reply: "thread", rate: "rate", offer: "price", confirm: "price", paid: "money", notfound: "money", due: "money", changed: "money", discount: "money", corrected: "", confirmed: "", "ready-collect": "", delivered: "" };
    ok(Object.keys(PART).every((k) => at[k].at === PART[k] && at[k].url === "./?u=abcd-efgh#o=" + id + (PART[k] ? "/" + PART[k] : "")) && owed.at === "money" && owed.url === "./?u=abcd-efgh#o=" + id + "/money"
      && paidCase.at === "" && at.message.url === "./?u=abcd-efgh#thread" && at.remind.url === "./?u=abcd-efgh#o=" + id,
      "C1: a banner about an order opens it at the part its kind is about, a kind whose case says they owe at the Bill, others at its top: " + J({ at, owed, paidCase }));
    const page = win("https://site.test/?u=abcd-efgh");
    sw.clients = [page];
    await sw.click(at.reply);
    ok(J(page.told[0]) === J({ salt: "news", order: id, at: "thread", thread: false, again: false }), "C1: and a tap tells an open Counter the part: " + J(page.told));
  }
  {
    const u = "abcd-efgh", pass = "fixture-pass-nl", ck = await C.contentKey("test-secret", u);
    const body = { ok: true, wrap: await C.wrapKey(pass, ck), session: "sess-nl",
      env: await C.encryptWith(ck, JSON.stringify({ statements: [{ issued: "2026-09-01", label: "September", body: "<p>Statement</p>" }] })) };
    const O = "20260923090000-oooo";
    const list = () => [Object.assign({ id: O, at: "2026-09-23T01:00:00Z", product: "salt", qty: 1, unit: 90, total: 90, delivery: 0, mode: "collect", paid: 0, moved: 0,
      status: "acknowledged", history: [], msgs: [{ at: "2026-09-24T04:00:00Z", by: "desk", text: "Ready soon." }, { at: "2026-09-24T05:00:00Z", by: "desk", text: "Ready on Friday." }] })];
    const drive = async (hash, go) => {
      const st = { listen: null }, scrolled = [];
      const dom = new JSDOM(landingPage(u, "nnl", null), { url: "https://site.test/" + hash, runScripts: "dangerously", pretendToBeVisual: true, beforeParse(w) {
        try { Object.defineProperty(w, "crypto", { value: webcrypto, configurable: true }); } catch (e) { w.crypto = webcrypto; }
        w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = function (o) { scrolled.push([this, o]); };
        w.matchMedia = (q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} });
        Object.defineProperty(w.navigator, "serviceWorker", { configurable: true, value: {
          addEventListener: (t, f) => { if (t === "message") st.listen = f; }, getRegistration: async () => undefined } });
        w.fetch = async (path, init) => {
          const p = String(path), m = (init && init.method) || "GET";
          const j = p === "/open" ? body : (p === "/orders" && m === "GET") ? { ok: true, orders: list() } : { ok: true };
          return { ok: true, status: 200, json: async () => j };
        };
      } });
      const w = dom.window, d = w.document;
      try {
        d.getElementById("un").value = u; d.getElementById("pw").value = pass;
        d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
        for (let i = 0; i < 100 && !d.querySelector("#pOrder [data-row]"); i++) await new Promise((r) => setTimeout(r, 30));
        for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 10));
        return await go(w, d, st, scrolled);
      } finally { w.close(); }
    };
    const last = (s) => s.length ? s[s.length - 1][0] : null;
    const shown = (d) => { const s = d.querySelector("#pOrder .oscreen"); return s && s.getAttribute("data-order"); };
    const money = await drive("#o=" + O + "/money", async (w, d, st, s) => [shown(d), !!last(s) && last(s).getAttribute("data-part") === "money"]);
    const line = await drive("", async (w, d, st, s) => {
      await st.listen({ data: { salt: "news", order: O, at: "thread" } });
      for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 10));
      const n = last(s);
      return [shown(d), !!n && /Ready on Friday/.test(n.textContent) && !!n.closest('[data-part="thread"]'), s.length ? s[s.length - 1][1] && s[s.length - 1][1].block : ""];
    });
    const top = await drive("#o=" + O, async (w, d, st, s) => [shown(d), !!last(s) && last(s).classList.contains("oscreen")]);
    ok(J(money) === J([O, true]) && J(line) === J([O, true, "center"]) && J(top) === J([O, true]),
      "C2: the Counter, opened at an order's Bill or told his line, opens the order and brings that part, his newest line for a line, into view; with no part, its top: " + J({ money, line, top }));
  }
}
