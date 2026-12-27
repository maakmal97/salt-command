/* test/chat-typing.mjs: CHAT STEP 5 (/mnt/project-files/chat-step5/plan.md in the project, and
 * its recommended pick while his own is waited for): a sign that the other side is typing, both ways, and a quote that takes the reader to the line it
 * answers, on Salt Admin and Salt Counter (Ambient 0.7.65's typing line and data-amb-to). Each check is red under its own mutation
 * (test/chat-typing.mutations.json). Every code, name and word is invented.
 *  A. the book
 *   1  a customer's typing note reaches every owner socket naming the account its own socket was opened for, and no customer's
 *   2  the owner's reaches every socket of the account it names and no other, nor the owner's; a socket of theirs past its session is closed instead
 *   3  one note a socket every TYPING_MS: a second sooner is dropped, relaying nothing and striking nothing (a stalled network brings two
 *      together); after it one goes again
 *   4  anything else is a strike and relays nothing: not JSON, another kind, a conversation of another shape, a key more or a key short, an account from
 *      a customer, none or a bad one from the owner, past TYPING_MAX, a list; the third closes the socket; nothing is appended
 *   5  a customer's socket past its session that sends one is closed, and nothing is relayed
 *  B. Salt Counter
 *   6  their box sends one note naming its conversation over the socket, only once hello has come, one every three seconds at most, and none for an
 *      empty box; an order's box names the order
 *   7  his note says Typing in that conversation's typing line, straight after its lines, and in no other; it goes six seconds on, and at once when a
 *      line of that conversation moves
 *   8  a quote whose line is drawn above it takes the reader there: its line's id, data-amb-to on the quote and Go to quote first in its acts; a
 *      quote of a line since deleted has neither; Go to quote marks the line and shuts the one it came from
 *  C. Salt Admin
 *   9  his box sends one note naming the account and the conversation the box answers, one every three seconds at most, none for an empty box
 *  10  their note says Typing in their open chat's typing line; another account's says nothing there; it goes six seconds on, and at once when a line
 *      of theirs moves
 *  11  a quote takes him to the line it answers in the same conversation only, Go to quote first in its acts (chat.line-quote) */
import { webcrypto } from "node:crypto";
import { OrderBook, TYPING_MS, TYPING_MAX, LIVE_STRIKES, typingOf } from "../stmt/orderbook.js";
import { orderBook, liveSeam } from "./orderbook-harness.mjs";
import { richOwnerPage, byAct, enter } from "./maker-act.mjs";
import { installSockets, clockOf } from "./live-fakes.mjs";
import * as C from "../tools/stmt-crypto.mjs";

const A = "abcd-efgh", B = "jkmn-pqrs", OID = "20261220090000-ty01";
const J = JSON.stringify, t = (n) => (n ? n.textContent.replace(/\s+/g, " ").trim() : "");
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function run({ ok, pageWork }) {
  try { await book(ok); } catch (e) { ok(false, "the book stopped on an error: " + (e && e.stack)); }
  try { await counterPage(ok, pageWork); } catch (e) { ok(false, "Salt Counter stopped on an error: " + (e && e.stack)); }
  try { await ownerPage(ok, pageWork); } catch (e) { ok(false, "Salt Admin stopped on an error: " + (e && e.stack)); }
}

/* ---------------- A. the book ---------------- */
async function book(ok) {
  const realNow = Date.now, base = realNow();
  let shift = 0;
  Date.now = () => base + shift;
  const harness = orderBook({}), made = liveSeam(harness.book);
  try {
    const open = async (q) => { const before = made.length; await harness.book.fetch(new Request("https://orderbook/live?" + q, { headers: { Upgrade: "websocket" } })); return made.length > before ? made[made.length - 1] : null; };
    const evs = () => harness.db.prepare("SELECT count(*) n FROM ev").get().n;
    {
      const a1 = await open("as=c&u=" + A), a2 = await open("as=c&u=" + A), b1 = await open("as=c&u=" + B), o1 = await open("as=owner"), o2 = await open("as=owner");
      const all = [a1, a2, b1, o1, o2], clear = () => all.forEach((w) => { w.sent.length = 0; });
      const said = (w) => w.kinds().filter((m) => m && m.k !== "hello");
      const ev0 = evs();
      clear();
      /* 1 */
      harness.book.webSocketMessage(a1, J({ k: "typing", c: "thread" }));
      ok(J(said(o1)) === J([{ k: "typing", u: A, c: "thread" }]) && J(said(o2)) === J([{ k: "typing", u: A, c: "thread" }]) && [a1, a2, b1].every((w) => w.sent.length === 0) && !a1.closed && !a1.att.strikes,
        "A1 a customer's typing note reaches every owner socket naming the account its own socket was opened for, and no customer's: " + J([o1.sent, a2.sent, b1.sent, a1.att]));
      /* 2 */
      clear();
      a2.serializeAttachment({ ...a2.deserializeAttachment(), exp: Date.now() - 1 });
      harness.book.webSocketMessage(o1, J({ k: "typing", u: A, c: OID }));
      ok(J(said(a1)) === J([{ k: "typing", c: OID }]) && a2.closed && a2.closed.code === 1008 && a2.sent.length === 0 && b1.sent.length === 0 && o1.sent.length === 0 && o2.sent.length === 0 && !o1.att.strikes,
        "A2 the owner's note reaches every socket of the account it names, as kind and conversation, and no other, nor the owner's; one past its session is closed instead: " + J([a1.sent, a2.closed, b1.sent, o2.sent]));
      /* 3 */
      clear(); shift += TYPING_MS - 1;
      harness.book.webSocketMessage(o1, J({ k: "typing", u: A, c: "thread" }));
      const soon = [a1.sent.length, o1.att.strikes || 0];
      shift += 1;
      harness.book.webSocketMessage(o1, J({ k: "typing", u: A, c: "thread" }));
      ok(J(soon) === J([0, 0]) && J(said(a1)) === J([{ k: "typing", c: "thread" }]) && !o1.att.strikes && !o1.closed,
        "A3 a second note sooner than " + TYPING_MS + " ms after the last is dropped, relaying nothing and striking nothing; at " + TYPING_MS + " ms one goes again: " + J([soon, a1.sent, o1.att]));
      /* 4 */
      const bad = [["not JSON", "typing"], ["another kind", J({ k: "type", c: "thread" })], ["a pool's id", J({ k: "typing", c: "p20261220090000-ab" })],
        ["a claim's id", J({ k: "typing", c: "a20261220090000-ab" })], ["a key more", J({ k: "typing", c: "thread", x: 1 })], ["a key short", J({ k: "typing" })],
        ["an account from a customer", J({ k: "typing", u: B, c: "thread" })], ["a list", J(["typing", "thread"])], ["a number for its conversation", J({ k: "typing", c: 7 })], ["a list for its conversation", J({ k: "typing", c: ["thread"] })],
        ["past the bound", J({ k: "typing", c: "thread" }) + " ".repeat(TYPING_MAX)]];
      const failed = bad.filter(([, m]) => typingOf({ r: "c", u: A }, m) !== null).map(([n]) => n);
      const ownerBad = [["no account", J({ k: "typing", c: "thread" })], ["a bad account", J({ k: "typing", u: "ABCD-EFGH", c: "thread" })], ["an account of another shape", J({ k: "typing", u: "abcdefgh", c: "thread" })]]
        .filter(([, m]) => typingOf({ r: "owner" }, m) !== null).map(([n]) => n);
      const strange = [["a socket of no account", { r: "c" }], ["a socket of another role", { r: "x", u: A }], ["a socket of an empty account", { r: "c", u: "" }]]
        .filter(([, a]) => typingOf(a, J({ k: "typing", c: "thread" })) !== null).map(([n]) => n);
      const good = [typingOf({ r: "c", u: A }, J({ k: "typing", c: "thread" })), typingOf({ r: "c", u: A }, J({ k: "typing", c: OID })), typingOf({ r: "owner" }, J({ k: "typing", u: A, c: OID })),
        typingOf({ r: "c", u: A }, J({ k: "typing", c: "thread" }) + " ".repeat(TYPING_MAX - J({ k: "typing", c: "thread" }).length))];
      clear(); shift += TYPING_MS;
      const b2 = await open("as=c&u=" + B);
      harness.book.webSocketMessage(b2, "typing"); harness.book.webSocketMessage(b2, J({ k: "typing", u: A, c: "thread" }));
      const twoStrikes = [b2.closed, b2.att && b2.att.strikes, o1.sent.length];
      harness.book.webSocketMessage(b2, J({ k: "typing", c: "thread", x: 1 }));
      ok(failed.length === 0 && ownerBad.length === 0 && strange.length === 0 && J(good) === J([{ c: "thread" }, { c: OID }, { u: A, c: OID }, { c: "thread" }])
        && J(twoStrikes) === J([null, 2, 0]) && b2.closed && b2.closed.code === 1008 && o1.sent.length === 0 && o2.sent.length === 0 && evs() === ev0,
        "A4 anything but a typing note of its side's shape, from a socket of a customer's account or the owner's, is a strike and relays nothing, the third closes the socket, and nothing is appended: " + J([failed, ownerBad, strange, good, twoStrikes, b2.closed, o1.sent, evs() - ev0]));
      /* 5 */
      clear(); shift += TYPING_MS;
      const a3 = await open("as=c&u=" + A);
      a3.serializeAttachment({ ...a3.deserializeAttachment(), exp: Date.now() - 1 });
      a3.sent.length = 0;
      harness.book.webSocketMessage(a3, J({ k: "typing", c: "thread" }));
      ok(a3.closed && a3.closed.code === 1008 && /session/.test(a3.closed.reason) && o1.sent.length === 0 && o2.sent.length === 0,
        "A5 a customer's socket past its session that sends a typing note is closed, and nothing is relayed: " + J([a3.closed, o1.sent]));
    }
  } finally { Date.now = realNow; made.restore(); }
}

/* ---------------- B. Salt Counter ---------------- */
async function counterPage(ok, pageWork) {
  const P = await import("../stmt/page.js");
  const { JSDOM } = await import("jsdom");
  const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await sleep(15); return !!f(); };
  const answer = (status, j) => ({ ok: status < 300, status, json: async () => j });
  const OA = ago(3600), OQ = ago(600), OR = ago(300), TA = ago(2000), TG = ago(1500), TB = ago(900), TC = ago(90);
  const O = { id: OID, product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, paid: 0, moved: 0, mode: "collect", status: "acknowledged",
    at: OA, history: [{ at: OA, status: "placed", by: "customer" }, { at: OA, status: "acknowledged", by: "desk" }], seen: { customer: OR, desk: OQ },
    msgs: [{ at: OA, by: "customer", text: "Placed with this note." }, { at: OQ, by: "customer", text: "Can I come at three?" },
      { at: OR, by: "desk", text: "Yes, at three.", re: { id: "c:" + OQ, by: "customer", text: "Can I come at three?" } }] };
  const TH = { at: TC, seen: { customer: TC, desk: TB }, msgs: [{ at: TA, by: "desk", text: "Until five." },
    { at: TB, by: "customer", text: "Is Friday open?", re: { id: "d:" + TA, by: "desk", text: "Until five." } },
    { at: TC, by: "desk", text: "It is.", re: { id: "c:" + TG, by: "customer", gone: true } }] };
  const u = A, pass = "fixture-pass-ty", ck = await C.contentKey("test-secret", u);
  const prices = { at: new Date().toISOString(), week: { monday: "2026-12-14", label: "14 to 20 Dec 2026" }, soon: [], products: [{ product: "salt", unit: "unit", basis: "yours", rate: 10, orders: 1, sizes: [{ q: 1, price: 10 }] }] };
  const opened = { ok: true, assoc: false, wrap: await C.wrapKey(pass, ck), session: "sess-ty-abcdefghij", liveStatus: "none",
    env: await C.encryptWith(ck, JSON.stringify({ statements: [] })), prices: await C.encryptWith(ck, JSON.stringify(prices)) };
  const socks = [];
  let clock, shift = 0, frozen = null;
  const dom = new JSDOM(P.landingPage(u, "nty", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
    try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
    win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = function () { this.__scrolled = (this.__scrolled || 0) + 1; };
    win.Element.prototype.getClientRects = function () { for (let e = this; e; e = e.parentElement) if (e.hidden) return []; return [{ top: 0, left: 0, right: 1, bottom: 1, width: 1, height: 1 }]; };
    const now = win.Date.now.bind(win.Date); win.Date.now = () => (frozen === null ? now() : frozen) + shift;
    installSockets(win, socks); clock = clockOf(win);
    win.fetch = async (path, init) => {
      const r = String(path), m = (init && init.method) || "GET";
      if (r === "/open" || r === "/account") return answer(200, opened);
      if (r === "/orders" && m === "GET") return answer(200, { ok: true, orders: [JSON.parse(J(O))], claims: [], thread: JSON.parse(J(TH)) });
      if (r === "/thread" && m === "GET") return answer(200, { ok: true, thread: JSON.parse(J(TH)) });
      if (r === "/pools") return answer(200, { ok: true, pools: [] });
      if (r === "/hours") return answer(200, { ok: true, open: true, nextChange: null });
      return answer(200, { ok: true });
    };
    pageWork(win);
  } });
  const w = dom.window, d = w.document;
  try {
    d.getElementById("un").value = u; d.getElementById("pw").value = pass;
    d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
    await until(() => !d.getElementById("tabs").hidden && socks.length === 1);
    const s = socks[0], notes = () => s.sent.filter((x) => x !== "ping");
    const opener = d.querySelector('#aGlance [data-glance="thread"]') || d.querySelector("#hThread [data-thread]");
    if (opener) opener.click();
    await until(() => !d.getElementById("thSheet").hidden && d.querySelectorAll("#thLog li.amb-msg").length === 3);
    const thIn = d.getElementById("thIn"), type = (inp, v) => { inp.value = v; inp.dispatchEvent(new w.Event("input", { bubbles: true })); };
    /* 6: the page's clock held still, so only the moves below move it */
    frozen = w.Date.now();
    s.open();
    type(thIn, "Is");
    const beforeHello = notes().length;
    s.receive({ k: "hello" });
    type(thIn, "Is S"); type(thIn, "Is Sa");
    const once = notes().slice();
    shift += 2999; type(thIn, "Is Sat");
    const within = notes().length;
    shift += 1; type(thIn, ""); type(thIn, "   ");
    const empty = notes().length;
    type(thIn, "Is Satu");
    const again = notes().slice();
    d.querySelector('button[data-t="order"]').click();
    await until(() => d.querySelector('#pOrder [data-row="' + OID + '"]'));
    d.querySelector('#pOrder [data-row="' + OID + '"]').click();
    const scr = () => d.querySelector('#pOrder .oscreen[data-order="' + OID + '"]');
    await until(() => scr() && scr().querySelectorAll('[data-part="thread"] li.amb-msg').length === 3);
    shift += 3000; type(scr().querySelector("input[data-say]"), "On my way");
    ok(beforeHello === 0 && J(once) === J([J({ k: "typing", c: "thread" })]) && within === 1 && empty === 1 && J(again) === J([J({ k: "typing", c: "thread" }), J({ k: "typing", c: "thread" })])
      && notes().length === 3 && notes()[2] === J({ k: "typing", c: OID }),
      "B6 their box sends one typing note naming its conversation, only once hello has come, one every three seconds at most and none for an empty box or one of spaces; an order's box names the order: "
      + J([beforeHello, once, within, empty, notes()]));
    /* 7 */
    const th = () => d.getElementById("thTyping"), ot = () => scr().querySelector('.amb-thread__typing[data-typing="' + OID + '"]');
    const placed = !!th() && th().previousElementSibling === d.getElementById("thLog") && th().getAttribute("role") === "status" && t(th()) === ""
      && !!ot() && ot().previousElementSibling === scr().querySelector('[data-part="thread"] ol.amb-thread') && ot().getAttribute("role") === "status" && t(ot()) === "";
    const later = () => clock.touts.filter((x) => !x.off && x.ms === 6050);
    clock.capture = true;
    s.receive({ k: "typing", c: "thread" });
    const onThread = [t(th()), t(ot())];
    s.receive({ k: "typing", c: OID });
    const onOrder = [t(th()), t(ot())];
    clock.capture = false;
    s.receive({ k: "thread" });
    const landed = [t(th()), t(ot())];
    const set = later().length;
    shift += 5900; later().forEach((x) => clock.fire(x));
    const at59 = t(ot());
    clock.capture = true; s.receive({ k: "typing", c: OID }); clock.capture = false;
    shift += 6001; later().forEach((x) => clock.fire(x));
    const at60 = t(ot());
    clock.capture = true; s.receive({ k: "typing", c: OID }); clock.capture = false;
    const reTyped = t(ot());
    s.receive({ k: "order", id: OID });
    const orderLanded = t(ot());
    ok(placed && J(onThread) === J(["Typing", ""]) && J(onOrder) === J(["Typing", "Typing"]) && J(landed) === J(["", "Typing"]) && set === 2 && at59 === "Typing" && at60 === "" && reTyped === "Typing" && orderLanded === "",
      "B7 his note says Typing in that conversation's typing line, a status straight after its lines, and in no other; a line of that conversation moving takes it away at once, "
      + "and it goes six seconds after his last note: " + J([placed, onThread, onOrder, landed, set, at59, at60, reTyped, orderLanded]));
    /* 8 */
    const thLine = (s0) => [...d.querySelectorAll("#thLog li.amb-msg")].find((li) => t(li.querySelector(".amb-msg__text")).includes(s0));
    const oLine = (s0) => [...scr().querySelectorAll('[data-part="thread"] li.amb-msg')].find((li) => t(li.querySelector(".amb-msg__text")).includes(s0));
    const quoteOf = (li) => li && li.querySelector(".amb-msg__text > .amb-msg__quote"), pills = (li) => li ? [...li.querySelectorAll(".amb-msg__acts > .amb-menu__item")] : [];
    const tid = "ln-thread-d:" + TA, oid = "ln-" + OID + "-c:" + OQ;
    const wired = thLine("Until five") && thLine("Until five").id === tid && quoteOf(thLine("Is Friday")).getAttribute("data-amb-to") === tid
      && pills(thLine("Is Friday"))[0].getAttribute("data-amb-to") === tid && t(pills(thLine("Is Friday"))[0]) === "Go to quote" && pills(thLine("Is Friday"))[0].getAttribute("data-line-act") === "goto"
      && !quoteOf(thLine("It is.")).hasAttribute("data-amb-to") && !pills(thLine("It is.")).some((b) => b.hasAttribute("data-amb-to"))
      && !pills(thLine("Until five")).some((b) => b.hasAttribute("data-amb-to"))
      && oLine("Can I come").id === oid && quoteOf(oLine("Yes, at three")).getAttribute("data-amb-to") === oid && pills(oLine("Yes, at three"))[0].getAttribute("data-amb-to") === oid;
    const words = oLine("Yes, at three").querySelector(".amb-msg__text");
    words.click();
    const opened8 = words.getAttribute("aria-expanded");
    pills(oLine("Yes, at three"))[0].click();
    const jumped = [oLine("Can I come").classList.contains("is-flash"), (oLine("Can I come").__scrolled || 0) > 0, d.activeElement === oLine("Can I come").querySelector(".amb-msg__text"),
      oLine("Yes, at three").querySelector(".amb-msg__text").getAttribute("aria-expanded")];
    ok(wired && opened8 === "true" && J(jumped) === J([true, true, true, "false"]),
      "B8 a quote whose line is drawn above it carries that line's id, with Go to quote first in its acts; a quote of a deleted line has neither; Go to quote marks the line, brings it in and shuts the one it came from: "
      + J([wired, opened8, jumped, thLine("Until five") && thLine("Until five").id, quoteOf(thLine("Is Friday")) && quoteOf(thLine("Is Friday")).getAttribute("data-amb-to")]));
  } finally { w.close(); }
}

/* ---------------- C. Salt Admin ---------------- */
async function ownerPage(ok, pageWork) {
  const T1 = ago(7200), T2 = ago(3000), TG = ago(2500), T3 = ago(600), A1 = ago(5000), A1D = ago(90);
  const fix = { threads: [{ u: A, quiet: null, seen: { customer: T3 }, msgs: [{ by: "customer", at: T1, text: "Is the price the same next week?" },
    { by: "desk", at: T2, text: "Yes, the same.", re: { id: "c:" + T1, by: "customer", text: "Is the price the same next week?" } },
    { by: "customer", at: T3, text: "Good, two then", re: { id: "d:" + TG, by: "desk", gone: true } },
    { by: "customer", at: ago(500), text: "And the note on the order", re: { id: "c:" + A1, by: "customer", text: "Can it come before nine?" } }] }] };
  const p = await richOwnerPage({ pageWork, threads: () => ({ ok: true, threads: JSON.parse(J(fix.threads)) }),
    review: (j) => {
      const a1 = j.orders.find((o) => o.id === "ord-a1");
      a1.at = A1;
      a1.msgs = [{ by: "customer", at: A1, text: "Can it come before nine?" }, { by: "desk", at: A1D, text: "Yes, before nine.", re: { id: "c:" + A1, by: "customer", text: "Can it come before nine?" } }];
      return j;
    } });
  let shift = 0;
  const now = p.w.Date.now.bind(p.w.Date), held = now(); p.w.Date.now = () => held + shift;   /* the page's clock held still, so only the moves below move it */
  try {
    const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); };
    p.w.HTMLElement.prototype.scrollIntoView = function () { this.__scrolled = (this.__scrolled || 0) + 1; };
    p.w.Element.prototype.getClientRects = function () { for (let e = this; e; e = e.parentElement) if (e.hidden) return []; return [{ top: 0, left: 0, right: 1, bottom: 1, width: 1, height: 1 }]; };
    await p.work.quiet();
    enter(d, "customers", "messages"); await p.work.quiet(); await p.work.quiet();
    await click(d.querySelector('#makerChatList [data-thread="' + A + '"] .amb-row__main')); await p.work.quiet();
    const s = p.sockets[0], notes = () => s.sent.filter((x) => x !== "ping");
    const pane = () => d.getElementById("makerChatOpen"), box = () => pane().querySelector("form.amb-compose textarea");
    const type = (v) => { box().value = v; box().dispatchEvent(new p.w.Event("input", { bubbles: true })); };
    /* 9 */
    s.open();
    type("We");
    const beforeHello = notes().length;
    s.receive({ k: "hello" }); await p.work.quiet();
    /* chat step 5: where the box answers is the head's line and its menu of choices */
    const pickTo = async (k) => { await click(pane().querySelector('[data-act="chat.to"]')); await click(pane().querySelector('#chatToMenu > [data-act="chat.to-pick"][data-key="' + k + '"]')); };
    await pickTo("acct");
    type("We o"); type("We op");
    const once = notes().slice();
    shift += 2999; type("We ope");
    const within = notes().length;
    shift += 1; type(""); type("   ");
    const empty = notes().length;
    type("We open");
    const onThem = notes().slice();
    await pickTo("ord-a1");
    shift += 3000; type("Before nine");
    ok(beforeHello === 0 && J(once) === J([J({ k: "typing", u: A, c: "thread" })]) && within === 1 && empty === 1 && onThem.length === 2 && onThem[1] === J({ k: "typing", u: A, c: "thread" })
      && notes().length === 3 && notes()[2] === J({ k: "typing", u: A, c: "ord-a1" }),
      "C9 his box sends one typing note naming the account and the conversation it answers, only once hello has come, one every three seconds at most, none for an empty box or one of spaces: "
      + J([beforeHello, once, within, empty, notes()]));
    /* 10 */
    const typ = () => d.getElementById("makerChatTyping");
    const placed = !!typ() && typ().previousElementSibling === d.getElementById("makerChatLines") && typ().getAttribute("role") === "status" && t(typ()) === "";
    const k0 = p.timers.length;
    s.receive({ k: "typing", u: B, c: "thread" }); await p.work.quiet();
    const other = t(typ());
    s.receive({ k: "typing", u: A, c: "thread" }); await p.work.quiet();
    const theirs = t(typ());
    s.receive({ k: "thread", u: A }); await p.work.quiet();
    const landed = t(typ());
    s.receive({ k: "typing", u: A, c: "thread" }); await p.work.quiet();
    const timers = p.timers.slice(k0).filter((x) => x.ms === 6050);
    const fire = () => { if (timers.length) timers[timers.length - 1].f(); };   /* guarded, so a mutation that sets no timer fails the check rather than the run */
    shift += 5000; fire();
    const at5 = t(typ());
    shift += 1001; fire();
    const at6 = t(typ());
    s.receive({ k: "typing", u: A, c: "ord-a1" }); await p.work.quiet();
    const reTyped = t(typ());
    s.receive({ k: "order", u: A, id: "ord-a1" }); await p.work.quiet();
    const orderLanded = t(typ());
    ok(placed && other === "" && theirs === "Typing" && landed === "" && timers.length === 3 && at5 === "Typing" && at6 === "" && reTyped === "Typing" && orderLanded === "",
      "C10 their note says Typing in their open chat's typing line, a status straight after its lines; another account's says nothing there; a line of theirs moving takes it away, "
      + "and it goes six seconds after their last note: " + J([placed, other, theirs, landed, timers.length, at5, at6, reTyped, orderLanded]));
    /* 11 */
    const lineOf = (s0) => [...d.getElementById("makerChatLines").children].find((li) => li.classList.contains("amb-msg") && t(li.querySelector(".amb-msg__text")).includes(s0));
    const quoteOf = (li) => li && li.querySelector(".amb-msg__text > .amb-msg__quote"), pills = (li) => li ? [...li.querySelectorAll(".amb-msg__acts > .amb-menu__item")] : [];
    const aid = "cl-acct-c:" + T1, oid = "cl-ord-a1-c:" + A1;
    const wired = lineOf("Is the price") && lineOf("Is the price").id === aid && quoteOf(lineOf("Yes, the same")).getAttribute("data-amb-to") === aid
      && pills(lineOf("Yes, the same"))[0].getAttribute("data-amb-to") === aid && t(pills(lineOf("Yes, the same"))[0]) === "Go to quote"
      && pills(lineOf("Yes, the same"))[0].getAttribute("data-act") === "chat.line-quote" && pills(lineOf("Yes, the same"))[0].getAttribute("data-key") === "d:" + T2
      && !quoteOf(lineOf("Good, two then")).hasAttribute("data-amb-to") && !pills(lineOf("Good, two then")).some((b) => b.hasAttribute("data-amb-to"))
      && !quoteOf(lineOf("And the note")).hasAttribute("data-amb-to")
      && lineOf("Can it come").id === oid && quoteOf(lineOf("Yes, before nine")).getAttribute("data-amb-to") === oid;
    const words = lineOf("Yes, the same").querySelector(".amb-msg__text");
    await click(words);
    const opened = words.getAttribute("aria-expanded");
    await click(pills(lineOf("Yes, the same"))[0]);
    const jumped = [lineOf("Is the price").classList.contains("is-flash"), (lineOf("Is the price").__scrolled || 0) > 0, lineOf("Yes, the same").querySelector(".amb-msg__text").getAttribute("aria-expanded")];
    await click(quoteOf(lineOf("Yes, before nine")));   /* a tap on the quote itself goes there too, and opens nothing */
    jumped.push(lineOf("Can it come").classList.contains("is-flash"), lineOf("Yes, before nine").querySelector(".amb-msg__text").getAttribute("aria-expanded"));
    ok(wired && opened === "true" && J(jumped) === J([true, true, "false", true, "false"]),
      "C11 a quote, or a tap on Go to quote first in its acts, takes him to the line it answers in the same conversation only; a gone quote and one naming another conversation's line have none: "
      + J([wired, opened, jumped, lineOf("Is the price") && lineOf("Is the price").id, quoteOf(lineOf("And the note")) && quoteOf(lineOf("And the note")).getAttribute("data-amb-to")]));
  } finally { p.w.close(); }
}
