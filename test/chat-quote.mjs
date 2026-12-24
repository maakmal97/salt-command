/* test/chat-quote.mjs: CHAT STEP 2a (/mnt/project-files/chat-step2/plan.md in the project):
 * a day over its lines, a reply that quotes the line it answers, and a line whose words open Reply and Copy, on Salt Admin and Salt Counter
 * (Ambient 0.7.60). Each check is red under its own mutation (test/chat-quote.mutations.json). Every code, name and word is invented.
 *  A. the book and the relays
 *   1  a customer's line on an order naming a line of it as re carries the book's quote of that line, who and the first 80 characters, and the
 *      fold keeps it on the line; his line on the order the same
 *   2  the same on their messages (the thread)
 *   3  a re naming no line of that conversation (one of another, or none) lands the line with no quote
 *   4  a re of the wrong shape is refused reBad, on the order, his order reply and the thread alike
 *   5  a customer's page is handed a line's at, by, text and re alone: a field the book adds later does not travel
 *   6  the relays take re beside a message and refuse it beside No reply needed: Salt Admin's thread relay (both halves), the order's move (both halves)
 *   7  his sealed reply sent again under its id with another quote is refused by the book
 *   8  the site's move answers his reply sent again with its quote as the same move, and with another quote or none as another
 *   9  the line id's shape is written once in each of three places, and the three are one
 *  B. Salt Admin
 *   8  a chat across two Kuala Lumpur days draws Yesterday and Today over their lines, and a line's meta says the time alone
 *   9  a line that answers another draws the quote first in its words: who said it and their words
 *  10  Reply on an order's line moves the box to that order with his words kept, the line stands over the box, Send carries its id, and the line goes
 *  11  Reply on their messages seals the quote with the reply, so Send again after a failure sends the same body
 *  12  the open line stays open across the 2 second read; Copy copies its words and says so
 *  13  while a reply is kept on this phone, Reply says to send or discard it first and moves nothing
 *  14  a read that changes another customer's messages and nothing in this chat leaves its lines as they are, so a tap on one is never lost to it
 *  C. Salt Counter
 *  14  an order's thread draws a day over its lines and the quote of a line it answers
 *  15  Reply sets the line over the box, the POST carries its id, a refusal puts the words back with the line kept; a refusal of the line
 *      itself (reBad) puts the words back without it
 *  16  his read-only view (View as them) draws no button for a line's words and no Reply
 *  17  their Messages sheet: Reply sets the line over its box, the POST carries its id, a refusal puts the words and the line back, the
 *      cancel takes the line off, and a refusal of the line itself puts the words back without it
 *  18  an Escape in their Messages sheet that shuts an open line leaves the sheet open, even where the browser then asks the sheet to shut,
 *      and the next Escape shuts it */
import { webcrypto } from "node:crypto";
import { decideCustomer, decideDesk, decideThread, applyEvent, customerView, threadView, QUOTE_MAX, LID_RE } from "../stmt/orders.js";
import { orderMoveFault, sameMove } from "../stmt/maker.js";
import { readFileSync } from "node:fs";
import { makerCommunicationFault, makerOrderFault } from "../src/maker.js";
import { threadRelay } from "../src/orders.js";
import { orderBook } from "./orderbook-harness.mjs";
import { richOwnerPage, enter, byAct } from "./maker-act.mjs";
import * as C from "../tools/stmt-crypto.mjs";

const J = JSON.stringify;
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const U1 = "abcd-efgh";
const rid = (s) => (s + "x".repeat(32)).slice(0, 32);
const LONG = "Can the delivery come before nine on Thursday, because the shop opens at ten and the van blocks the lane after that";
/* two Kuala Lumpur days: yesterday at noon and a minute ago */
const klDate = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date(ms));
const YEST = new Date(Date.parse(klDate(Date.now()) + "T12:00:00+08:00") - 864e5).toISOString();
const NOWISH = new Date(Date.now() - 60e3).toISOString();
const NOWISH2 = new Date(Date.now() - 30e3).toISOString();
const clockOf = (iso) => { const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kuala_Lumpur", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso));
  return p.find((x) => x.type === "hour").value + ":" + p.find((x) => x.type === "minute").value; };

export async function run({ ok, pageWork }) {
  /* ---------------- A. the book and the relays ---------------- */
  {
    const AT0 = "2026-12-18T02:00:00.000Z", AT1 = "2026-12-18T03:00:00.000Z", AT2 = "2026-12-18T04:00:00.000Z";
    const order = { id: "20261218100000-cq01", u: U1, at: AT0, status: "acknowledged", product: "salt", qty: 1, total: 100, delivery: 0, paid: 0, moved: 0, payments: [],
      history: [{ at: AT0, status: "placed", by: "customer" }], msgs: [{ at: AT0, by: "customer", text: LONG }, { at: AT1, by: "desk", text: "Yes, at eight." }] };
    /* 1 */
    const say = decideCustomer(order, "say", { text: "Thank you", re: "d:" + AT1 }, [order], AT2);
    const folded = say.ev ? applyEvent(order, say.ev).order : null, line = folded && folded.msgs[folded.msgs.length - 1];
    const his = decideDesk(order, { message: "Noted", re: "c:" + AT0 }, AT2);
    ok(!!say.ev && J(say.ev.re) === J({ id: "d:" + AT1, by: "desk", text: "Yes, at eight." }) && !!line && J(line.re) === J(say.ev.re) && line.text === "Thank you"
      && !!his.ev && his.ev.by === "desk" && J(his.ev.re) === J({ id: "c:" + AT0, by: "customer", text: LONG.slice(0, QUOTE_MAX) }) && QUOTE_MAX === 80,
      "A1 a line on an order naming a line of it carries the book's quote, who and the first 80 characters, and the fold keeps it: " + J([say.ev && say.ev.re, line && line.re, his.ev && his.ev.re]));
    /* 2 */
    const thread = { id: "thread", u: U1, kind: "thread", at: AT1, msgs: [{ at: AT0, by: "customer", text: "Is Friday open?" }, { at: AT1, by: "desk", text: "Until five." }] };
    const ts = decideThread(thread, { text: "Good", re: "d:" + AT1 }, "customer", AT2, U1), tf = ts.ev ? applyEvent(thread, ts.ev).order : null;
    const td = decideThread(thread, { message: "Yes", re: "c:" + AT0 }, "desk", AT2, U1);
    ok(!!ts.ev && !!tf && J(tf.msgs[tf.msgs.length - 1].re) === J({ id: "d:" + AT1, by: "desk", text: "Until five." }) && !!td.ev && J(td.ev.re) === J({ id: "c:" + AT0, by: "customer", text: "Is Friday open?" }),
      "A2 a line on their messages naming one of its lines carries the quote, and the fold keeps it: " + J([tf && tf.msgs[tf.msgs.length - 1], td.ev && td.ev.re]));
    /* 3 */
    const other = decideCustomer(order, "say", { text: "And this", re: "c:" + AT1 }, [order], AT2);
    const gone = decideThread(thread, { text: "And this", re: "c:2026-12-01T00:00:00.000Z" }, "customer", AT2, U1);
    ok(!!other.ev && !("re" in other.ev) && !!gone.ev && !("re" in gone.ev),
      "A3 a re naming no line of that conversation lands the line with no quote: " + J([other.ev, gone.ev]));
    /* 4 */
    const bad = ["x:" + AT0, "c:yesterday", 7, { id: "c:" + AT0 }];
    const refusedAll = bad.every((re) => {
      const a = decideCustomer(order, "say", { text: "Hi", re }, [order], AT2), b = decideDesk(order, { message: "Hi", re }, AT2), c = decideThread(thread, { text: "Hi", re }, "customer", AT2, U1);
      return [a, b, c].every((d) => d.status === 400 && !d.ev && d.code === "reBad");
    });
    ok(refusedAll, "A4 a re of the wrong shape is refused reBad on a customer's line, his order reply and the thread: " + J(decideDesk(order, { message: "Hi", re: "x:" + AT0 }, AT2)));
    /* 5 */
    const planted = JSON.parse(J(order)); planted.msgs[1].secret = "desk only"; planted.msgs[1].re = { id: "c:" + AT0, by: "customer", text: "Hi", seen: "desk only" };
    const pt = JSON.parse(J(thread)); pt.msgs[0].secret = "desk only"; pt.msgs[0].re = { id: "d:" + AT1, by: "desk", text: "Hi", seen: "desk only" };
    const v = customerView(planted).msgs[1], vt = threadView(pt).msgs[0];
    ok(J(Object.keys(v)) === J(["at", "by", "text", "re"]) && J(Object.keys(v.re)) === J(["id", "by", "text"]) && J(Object.keys(vt)) === J(["at", "by", "text", "re"]) && J(Object.keys(vt.re)) === J(["id", "by", "text"])
      && !/desk only/.test(J(customerView(planted)) + J(threadView(pt))),
      "A5 a customer's page is handed a line's at, by, text and re alone: " + J([v, vt]));
    /* 6 */
    const R = rid("cq-relay"), lid = "c:" + AT0;
    const sent = [];
    const env = { STMT_DESK_KEY: "cq-key", STMT_SITE: { fetch: async (url, init) => { sent.push({ url, body: JSON.parse(init.body) }); return Response.json({ ok: true, thread: { u: U1, msgs: [] } }); } },
      SALT_QUEUE: { get: async () => ({}) } };
    const rel = await threadRelay(env, U1, { rid: R, message: "Yes", re: lid });
    const quiet = await threadRelay(env, U1, { rid: R, noReply: true, re: lid });
    ok(makerCommunicationFault("thread", { rid: R, message: "Yes", re: lid }) === "" && makerCommunicationFault("thread", { rid: R, noReply: true, re: lid }) !== ""
      && makerCommunicationFault("thread", { rid: R, message: "Yes", re: "x" }) !== ""
      && rel.ok && sent[0] && sent[0].body.re === lid && sent[0].body.message === "Yes" && quiet.ok && sent[1] && !("re" in sent[1].body),
      "A6a his reply on their messages takes re beside a message, refuses it beside No reply needed, and the relay forwards it to the site: " + J(sent.map((x) => x.body)));
    ok(orderMoveFault("move", { rid: R, message: "Yes", re: lid }) === "" && orderMoveFault("move", { rid: R, noReply: true, re: lid }) !== "" && orderMoveFault("move", { rid: R, message: "Yes", re: "c:x" }) !== ""
      && makerOrderFault("move", { rid: R, message: "Yes", re: lid }) === "" && makerOrderFault("move", { rid: R, noReply: true, re: lid }) !== "" && makerOrderFault("move", { rid: R, message: "Yes", re: "d:" }) !== "",
      "A6b his reply on an order takes re beside a message only, on the site's move and the Desk's: " + J([orderMoveFault("move", { rid: R, message: "Yes", re: lid }), makerOrderFault("move", { rid: R, message: "Yes", re: lid })]));
    /* 7 */
    const h = orderBook({});
    const ask = async (op, body) => { const r = await h.book.fetch(new Request("https://orderbook/" + op, { method: "POST", body: J(body) })); return Object.assign({ http: r.status }, await r.json()); };
    const first = await ask("tsay", { u: U1, body: { text: "Is Friday open?" }, rid: rid("cq-c1") });
    const at = first.order && first.order.msgs && first.order.msgs[0] && first.order.msgs[0].at;
    const one = await ask("tdesk", { u: U1, body: { message: "Until five.", re: "c:" + at }, rid: rid("cq-d1") });
    const again = await ask("tdesk", { u: U1, body: { message: "Until five.", re: "c:" + at }, rid: rid("cq-d1") });
    const other2 = await ask("tdesk", { u: U1, body: { message: "Until five." }, rid: rid("cq-d1") });
    ok(first.ok && one.ok && one.order.msgs[1].re && one.order.msgs[1].re.id === "c:" + at && again.ok && again.again && other2.ok === false && other2.status === 409,
      "A7 his reply sent again under its id lands once, and under the same id with another quote is refused: " + J([first.ok, one.ok, again.again, other2.status]));
    /* 8 */
    const kept = { message: "Yes", re: "c:" + AT0 };
    const same8 = [sameMove("move", { message: "Yes", re: "c:" + AT0 }, kept), sameMove("move", { message: "Yes", re: "d:" + AT1 }, kept), sameMove("move", { message: "Yes" }, kept), sameMove("move", { message: "Yes", re: "c:" + AT0 }, { message: "Yes" })];
    ok(J(same8) === J([true, false, false, false]),
      "A8 the site's move takes his reply sent again with its quote as the same move, and with another quote or none as another: " + J(same8));
    /* 9 */
    const shapes = [LID_RE.source, (/const LID_RE = \/(.+)\/;/.exec(readFileSync(new URL("../src/maker.js", import.meta.url), "utf8")) || [])[1],
      (/!\(\/(\^\[cd\][^/]+)\/\)\.test\(body\.re\)/.exec(readFileSync(new URL("../stmt/owner.js", import.meta.url), "utf8")) || [])[1]];
    ok(shapes.every((x) => x === shapes[0]) && shapes[0] === "^[cd]:[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]{8,12}Z$",
      "A9 a line id's shape is one in the book, the Desk's maker and Salt Admin's kept reply: " + J(shapes));
  }

  /* ---------------- B. Salt Admin ---------------- */
  {
    const copied = [];
    const fix = { threads: [{ u: U1, msgs: [{ by: "customer", at: YEST, text: "Is the price the same next week?" }], quiet: null }] };
    const p = await richOwnerPage({ pageWork, threads: () => ({ ok: true, threads: JSON.parse(J(fix.threads)) }),
      before: (w) => { Object.defineProperty(w.navigator, "clipboard", { configurable: true, value: { writeText: async (s) => { copied.push(s); } } }); },
      review: (j) => {
        const a1 = j.orders.find((o) => o.id === "ord-a1");
        a1.msgs = [{ by: "customer", at: NOWISH, text: LONG }, { by: "desk", at: NOWISH2, text: "Yes, before nine.", re: { id: "c:" + NOWISH, by: "customer", text: LONG.slice(0, 80) } }];
        return j;
      } });
    try {
      const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); };
      await p.work.quiet();
      enter(d, "customers", "messages"); await p.work.quiet(); await p.work.quiet();
      await click(d.querySelector('#makerChatList [data-thread="' + U1 + '"] .amb-row__main'));
      const pane = () => d.getElementById("makerChatOpen"), box = () => pane().querySelector("form.amb-compose textarea"), status = () => t(pane().querySelector('p.msg[role="status"]'));
      const kids = () => [...d.getElementById("makerChatLines").children];
      const words = (li) => li.querySelector(".amb-msg__text");
      const lineOf = (s) => kids().find((li) => li.classList.contains("amb-msg") && t(words(li)).includes(s));
      const refLine = () => pane().querySelector("form.amb-compose > .amb-compose__ref");
      /* 8 */
      const shape = kids().map((x) => x.classList.contains("amb-thread__day") ? "day " + t(x) : "line " + [...x.querySelectorAll(".amb-msg__meta > *")].map(t).join("|"));
      ok(J(shape) === J(["day Yesterday", "line CX1-ZED|" + clockOf(YEST), "day Today", "line CX1-ZED|Order " + t(lineOf("Can the delivery").querySelector(".chattag")).replace(/^Order /, "") + "|" + clockOf(NOWISH),
        "line You|Order " + t(lineOf("Yes, before nine").querySelector(".chattag")).replace(/^Order /, "") + "|" + clockOf(NOWISH2) + "|Sent"])
        && kids().filter((x) => x.classList.contains("amb-thread__day")).every((x) => /^\d{4}-\d\d-\d\d$/.test(x.querySelector("time").getAttribute("datetime"))),
        "B8 Yesterday and Today stand over their lines, and a line's meta says who, the order and the time alone: " + J(shape));
      /* 9 */
      const q = lineOf("Yes, before nine").querySelector(".amb-msg__text > .amb-msg__quote");
      ok(!!q && words(lineOf("Yes, before nine")).firstChild === q && t(q.querySelector(".amb-msg__quote-who")) === "CX1-ZED" && t(q.querySelector(".amb-msg__quote-text")) === LONG.slice(0, 80)
        && !q.querySelector("[data-who]") && t(words(lineOf("Yes, before nine"))).endsWith("Yes, before nine."),
        "B9 a line that answers another draws its quote first, who said it and their words: " + t(q));
      /* 12 */
      const w1 = words(lineOf("Is the price"));
      await click(w1);
      const opened = w1.getAttribute("aria-expanded") === "true" && !d.getElementById(w1.getAttribute("aria-controls")).hidden && w1.getAttribute("data-act") === "chat.line";
      fix.threads[0].msgs.push({ by: "customer", at: new Date(Date.now() - 10e3).toISOString(), text: "Also two more units" });
      p.intervals.filter((x) => x.ms === 2000 && !x.off).forEach((x) => x.f()); await p.work.quiet(); await p.work.quiet();
      const w1b = words(lineOf("Is the price")), stays = w1b !== w1 && w1b.getAttribute("aria-expanded") === "true" && !d.getElementById(w1b.getAttribute("aria-controls")).hidden;
      await click(lineOf("Is the price").querySelector('[data-act="chat.line-copy"]'));
      ok(opened && stays && !!lineOf("Also two more") && J(copied) === J(["Is the price the same next week?"]) && status() === "Copied.",
        "B12 a line's words open Reply and Copy, the line stays open across the read that redraws it, and Copy copies its words: " + J([opened, stays, copied, status()]));
      /* 14 */
      const w1c = words(lineOf("Is the price"));
      fix.threads.push({ u: "wxyz-abcd", msgs: [{ by: "customer", at: new Date(Date.now() - 5e3).toISOString(), text: "Another customer's line" }], quiet: null });
      p.intervals.filter((x) => x.ms === 2000 && !x.off).forEach((x) => x.f()); await p.work.quiet(); await p.work.quiet();
      ok(words(lineOf("Is the price")) === w1c && w1c.getAttribute("aria-expanded") === "true",
        "B14 a read that changes another customer's messages and nothing in this chat leaves its lines as they are, the open one still open: " + J([words(lineOf("Is the price")) === w1c, w1c.getAttribute("aria-expanded")]));
      /* 10: the box answers their messages (the head's line of where answers go, chat step 5), Reply on the order's line moves it there */
      await click(pane().querySelector('[data-act="chat.to"]'));
      await click(pane().querySelector('#chatToMenu > [data-act="chat.to-pick"][data-key="acct"]'));
      box().value = "Checking with the driver"; box().dispatchEvent(new p.w.Event("input", { bubbles: true }));
      await click(words(lineOf("Can the delivery")));
      await click(lineOf("Can the delivery").querySelector('[data-act="chat.line-reply"]'));
      const moved = pane().getAttribute("data-key") === "o:ord-a1" && box().value === "Checking with the driver" && !!refLine() && !refLine().hidden
        && t(refLine().querySelector(".amb-compose__ref-text")) === "Replying to CX1-ZED " + LONG.slice(0, 80) && refLine().querySelector('[data-act="chat.re-cancel"]');
      p.posts.length = 0;
      await click(pane().querySelector('[data-act="order.reply"]'));
      const mv = p.posts.filter((x) => /\/move$/.test(x.route));
      ok(moved && mv.length === 1 && mv[0].route === "/all/maker/orders/ord-a1/move" && mv[0].body.message === "Checking with the driver" && mv[0].body.re === "c:" + NOWISH && refLine().hidden,
        "B10 Reply on an order's line moves the box to the order with his words, the line stands over the box, Send carries its id, and the line goes: " + J([moved, mv.map((x) => x.body)]));
      /* 11: Reply on their messages, the first send lost, Send again the same body (chat step 5: Send again in the menu of his line Not sent) */
      await click(words(lineOf("Is the price")));
      await click(lineOf("Is the price").querySelector('[data-act="chat.line-reply"]'));
      const onThem = pane().getAttribute("data-key") === U1 && !refLine().hidden;
      box().value = "Yes, the same"; box().dispatchEvent(new p.w.Event("input", { bubbles: true }));
      const route = "/all/maker/threads/" + U1;
      p.fail.add(route); p.posts.length = 0;
      await click(pane().querySelector('[data-act="chat.send"]'));
      const lost = p.posts.filter((x) => x.route === route).map((x) => x.body);
      p.fail.delete(route);
      await click(pane().querySelector('[data-act="chat.line"][data-key="unsent"]'));
      await click(pane().querySelector('[data-act="chat.send-again"]'));
      const all = p.posts.filter((x) => x.route === route).map((x) => x.body);
      ok(onThem && lost.length === 1 && lost[0].re === "c:" + YEST && all.length === 2 && J(all[1]) === J(all[0]) && refLine().hidden,
        "B11 Reply on their messages seals the quote with the reply, so Send again sends the same body: " + J([onThem, all]));
      /* 13 */
      p.fail.add(route);
      box().value = "Kept one"; box().dispatchEvent(new p.w.Event("input", { bubbles: true }));
      await click(pane().querySelector('[data-act="chat.send"]'));
      p.fail.delete(route);
      await click(words(lineOf("Can the delivery")));
      await click(lineOf("Can the delivery").querySelector('[data-act="chat.line-reply"]'));
      ok(pane().getAttribute("data-key") === U1 && status() === "Send or delete the unsent reply first." && (refLine().hidden || !/Can the delivery/.test(t(refLine()))),
        "B13 while a reply is kept on this phone, Reply on another line says so and moves nothing: " + J([pane().getAttribute("data-key"), status()]));
    } finally { p.w.close(); }
  }

  /* ---------------- C. Salt Counter ---------------- */
  {
    const P = await import("../stmt/page.js");
    const { JSDOM } = await import("jsdom");
    const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return !!f(); };
    const answer = (status, j) => ({ ok: status < 300, status, json: async () => j });
    const O = { id: "20261218100000-cq02", product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, paid: 0, moved: 0, mode: "collect", status: "acknowledged",
      at: YEST, history: [{ at: YEST, status: "placed", by: "customer" }, { at: YEST, status: "acknowledged", by: "desk" }],
      msgs: [{ at: YEST, by: "customer", text: LONG }, { at: NOWISH, by: "desk", text: "Yes, before nine.", re: { id: "c:" + YEST, by: "customer", text: LONG.slice(0, 80) } }] };
    const u = U1, pass = "fixture-pass-cq", ck = await C.contentKey("test-secret", u);
    const prices = { at: new Date().toISOString(), week: { monday: "2026-12-14", label: "14 to 20 Dec 2026" }, soon: [], products: [{ product: "salt", unit: "unit", basis: "yours", rate: 10, orders: 1, sizes: [{ q: 1, price: 10 }] }] };
    const opened = { ok: true, assoc: false, wrap: await C.wrapKey(pass, ck), session: "sess-cq-abcdefghij",
      env: await C.encryptWith(ck, JSON.stringify({ statements: [] })), prices: await C.encryptWith(ck, JSON.stringify(prices)) };
    const posts = [], thPosts = [];
    let refuse = "", thRefuse = "";
    const TH = { at: NOWISH, msgs: [{ at: YEST, by: "customer", text: "Is Friday open?" }, { at: NOWISH, by: "desk", text: "Until five." }] };
    const no409 = (code) => answer(409, { ok: false, error: code === "reBad" ? "that reply names no message" : "Twenty lines is the most.", code });
    const dom = new JSDOM(P.landingPage(u, "ncq", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
      try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
      win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
      /* jsdom lays nothing out: a node is drawn here unless it or a box round it is hidden (ambient.js reads it before an Escape shuts a line) */
      win.Element.prototype.getClientRects = function () { for (let e = this; e; e = e.parentElement) if (e.hidden) return []; return [{ top: 0, left: 0, right: 1, bottom: 1, width: 1, height: 1 }]; };
      win.fetch = async (path, init) => {
        const r = String(path), m = (init && init.method) || "GET";
        if (r === "/open" || r === "/account") return answer(200, opened);
        if (r === "/orders" && m === "GET") return answer(200, { ok: true, orders: [JSON.parse(J(O))], claims: [] });
        if (m === "POST" && /\/say$/.test(r)) { posts.push({ r, body: JSON.parse(init.body) }); return refuse ? no409(refuse) : answer(503, { ok: false }); }
        if (r === "/thread" && m === "GET") return answer(200, { ok: true, thread: JSON.parse(J(TH)) });
        /* chat step 2b: the chat on screen tells the book it has seen his lines; that is not a reply */
        if (r === "/thread" && m === "POST" && JSON.parse(init.body).seen === true) return answer(200, { ok: true });
        if (r === "/thread" && m === "POST") { thPosts.push(JSON.parse(init.body)); return thRefuse ? no409(thRefuse) : answer(503, { ok: false }); }
        return answer(404, { ok: false });
      };
    } });
    const w = dom.window, d = w.document;
    try {
      d.getElementById("un").value = u; d.getElementById("pw").value = pass;
      d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => d.querySelector("#pPrices .pmark"));
      d.querySelector('button[data-t="order"]').click();
      await until(() => d.querySelector('#pOrder [data-row="' + O.id + '"]'));
      d.querySelector('#pOrder [data-row="' + O.id + '"]').click();
      await until(() => d.querySelector('#pOrder .oscreen[data-order="' + O.id + '"] [data-part="thread"] .amb-msg'));
      const scr = () => d.querySelector('#pOrder .oscreen[data-order="' + O.id + '"]');
      const th = () => scr().querySelector('[data-part="thread"] ol.amb-thread'), say = () => scr().querySelector('[data-part="say"]');
      const line = (s) => [...th().querySelectorAll("li.amb-msg")].find((li) => t(li.querySelector(".amb-msg__text")).includes(s));
      /* 14 */
      const shape = [...th().children].map((x) => x.classList.contains("amb-thread__day") ? "day " + t(x) : "line");
      const q = line("Yes, before nine").querySelector(".amb-msg__text > .amb-msg__quote");
      ok(J(shape) === J(["day Yesterday", "line", "day Today", "line"]) && !!q && t(q.querySelector(".amb-msg__quote-who")) === "You" && t(q.querySelector(".amb-msg__quote-text")) === LONG.slice(0, 80)
        && t(line("Yes, before nine").querySelector(".amb-msg__meta")).startsWith("Reply, " + clockOf(NOWISH)),
        "C14 an order's thread draws a day over its lines, the quote of the line a line answers, and the time alone under it: " + J([shape, t(q)]));
      /* 15 */
      line("Yes, before nine").querySelector(".amb-msg__text").click(); await until(() => line("Yes, before nine").querySelector('[data-line-act="reply"]:not([hidden])'));
      line("Yes, before nine").querySelector('[data-line-act="reply"]').click();
      await until(() => say().querySelector(".amb-compose__ref"));
      const ref = say().querySelector(".amb-compose__ref"), refText = t(ref && ref.querySelector(".amb-compose__ref-text"));
      const inp = say().querySelector("input[data-say]");
      inp.value = "Great, thanks"; inp.dispatchEvent(new w.Event("input", { bubbles: true }));
      refuse = "sayCap";
      inp.form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => posts.length && say().querySelector(".amb-compose__ref"));
      await until(() => say().querySelector("input[data-say]").value === "Great, thanks");
      ok(refText === "Replying to us Yes, before nine." && posts.length === 1 && posts[0].body.re === "d:" + NOWISH && posts[0].body.text === "Great, thanks"
        && say().querySelector("input[data-say]").value === "Great, thanks" && !!say().querySelector(".amb-compose__ref"),
        "C15 Reply sets the line over the box, the POST carries its id, and a refusal puts the words back with the line kept: " + J([refText, posts.map((x) => x.body), say().querySelector("input[data-say]").value]));
      refuse = "reBad";
      say().querySelector("input[data-say]").form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => posts.length === 2 && say().querySelector("input[data-say]").value === "Great, thanks");
      ok(posts.length === 2 && posts[1].body.re === "d:" + NOWISH && say().querySelector("input[data-say]").value === "Great, thanks" && !say().querySelector(".amb-compose__ref"),
        "C15b a refusal of the line itself (reBad) puts the words back without the line, so the next send is not refused again: " + J([posts.map((x) => x.body.re), !!say().querySelector(".amb-compose__ref")]));
      /* 17: their Messages sheet */
      const sheet = d.getElementById("thSheet"), log = d.getElementById("thLog"), thIn = d.getElementById("thIn"), thRef = d.getElementById("thRef");
      const thLine = (s) => [...log.querySelectorAll("li.amb-msg")].find((li) => t(li.querySelector(".amb-msg__text")).includes(s));
      d.querySelector('[data-thread="1"]').click();
      await until(() => !sheet.hidden && thLine("Until five."));
      const replyOn = async () => {
        thLine("Until five.").querySelector(".amb-msg__text").click();
        await until(() => thLine("Until five.").querySelector('[data-line-act="reply"]') && !thLine("Until five.").querySelector(".amb-msg__acts").hidden);
        thLine("Until five.").querySelector('[data-line-act="reply"]').click();
        await until(() => !thRef.hidden);
      };
      await replyOn();
      const thRefText = t(d.getElementById("thRefT"));
      thIn.value = "See you then"; thIn.dispatchEvent(new w.Event("input", { bubbles: true }));
      thRefuse = "sayCap";
      d.getElementById("thForm").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => thPosts.length === 1 && thIn.value === "See you then" && !thRef.hidden);
      const back17 = [thIn.value, !thRef.hidden, t(d.getElementById("thRefT"))];
      d.getElementById("thRefX").click();
      const gone17 = thRef.hidden;
      await replyOn();
      thRefuse = "reBad";
      d.getElementById("thForm").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => thPosts.length === 2 && /See you then/.test(thIn.value));
      ok(thRefText === "Replying to us Until five." && thPosts[0].re === "d:" + NOWISH && thPosts[0].text === "See you then" && J(back17) === J(["See you then", true, "Replying to us Until five."])
        && gone17 && thPosts.length === 2 && thPosts[1].re === "d:" + NOWISH && thRef.hidden && /See you then/.test(thIn.value),
        "C17 their Messages sheet: Reply sets the line over its box, the POST carries its id, a refusal puts both back, the cancel takes the line off, a refusal of the line puts the words back alone: "
        + J([thRefText, thPosts, back17, gone17, thRef.hidden]));
      /* 18: Escape */
      thLine("Until five.").querySelector(".amb-msg__text").click();
      await until(() => !thLine("Until five.").querySelector(".amb-msg__acts").hidden);
      const act = thLine("Until five.").querySelector('[data-line-act="reply"]');
      act.focus();
      const esc = act.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      const ask = new w.Event("cancel", { cancelable: true }); sheet.dispatchEvent(ask);
      const after18 = [thLine("Until five.").querySelector(".amb-msg__text").getAttribute("aria-expanded"), esc, ask.defaultPrevented, sheet.hidden];
      await new Promise((r) => setTimeout(r, 20));
      d.body.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      ok(J(after18) === J(["false", false, true, false]) && sheet.hidden,
        "C18 an Escape in their Messages sheet that shuts a line leaves the sheet open, a browser's ask to shut it after is told no, and the next Escape shuts it: " + J([after18, sheet.hidden]));
    } finally { w.close(); }
  }
  /* 16: his read-only view */
  {
    const ck = await C.contentKey("chat-quote-secret", U1);
    const list = { at: "2026-12-18T00:00:00.000Z", week: { monday: "2026-12-14", label: "This week" }, soon: [], digest: "cq-list",
      products: [{ product: "salt", unit: "unit", basis: "tier", sizes: [{ q: 1, price: 100 }] }] };
    const openedAs = { ok: true, byMaster: true, session: "", assoc: false, card: null, wrapMaster: await C.wrapKey("fixture-master", ck),
      env: await C.encryptWith(ck, JSON.stringify({ statements: [] })),
      prices: Object.assign({ at: list.at, week: list.week.monday, digest: list.digest }, await C.encryptWith(ck, JSON.stringify(list))) };
    const O = { id: "20261218100000-cq03", u: U1, at: YEST, status: "acknowledged", product: "salt", qty: 1, unit: 100, total: 100, mode: "collect", paid: 0, payments: [], moved: 0,
      history: [{ at: YEST, status: "placed", by: "customer" }], msgs: [{ at: YEST, by: "customer", text: "When can I collect?" }, { at: NOWISH, by: "desk", text: "After six.", re: { id: "c:" + YEST, by: "customer", text: "When can I collect?" } }] };
    const extra = (route) => route === "/open" ? openedAs : route === "/all/orders/" + U1 ? { ok: true, orders: [O], claims: [], links: [], max: 0 } : undefined;
    const p = await richOwnerPage({ pageWork, extra });
    try {
      enter(p.d, "customers", "accounts"); await p.work.quiet();
      byAct(p.d, "acct.open", U1).click(); await p.work.quiet();
      byAct(p.d.getElementById("aopen"), "acct.view-as").click(); await p.work.quiet();
      const tab = p.d.querySelector('[data-t="order"]'); if (tab) { tab.click(); await p.work.quiet(); }
      const row = p.d.querySelector('#pOrder [data-row="' + O.id + '"]'); if (row) { row.click(); await p.work.quiet(); }
      const s = p.d.querySelector('#pOrder .oscreen[data-order="' + O.id + '"]'), lines = s ? [...s.querySelectorAll('[data-part="thread"] li.amb-msg')] : [];
      ok(lines.length === 2 && lines.every((li) => li.querySelector(".amb-msg__text").tagName === "P" && !li.querySelector(".amb-msg__acts")) && !!lines[1].querySelector(".amb-msg__quote"),
        "C16 his read-only view draws a line's words as words, its quote, and no Reply or Copy: " + J(lines.map((li) => li.querySelector(".amb-msg__text").tagName)));
    } finally { p.w.close(); }
  }
}
