/* test/chat-links.mjs: LINKS IN MESSAGES AND LOCATIONS (the owner's word of 27 Dec 2026: "I want location to allow link embed and link in messages
 * are shortened and hyperlinked"). Each check is red under its own mutation (test/chat-links.mutations.json). Every address and word is invented.
 *  A. the one reading (engine/links.mjs), the book and the relays
 *   1  http, https and www are links, with the sentence's own stop and an unopened bracket left out; a name or password in the address, another
 *      scheme, a bare host and an email are words; what is said is the true site and never the address's own dressing
 *   2  a card is a map's alone, by its own host, with the place its address names; figures are no place, and a host that only looks like one has none
 *   3  a message is held to 200 with a link counting as 24 and never cut; one with no link is held as it always was; nothing passes 1,000
 *   4  the book keeps a map link past 200 characters whole on an order, a reply and their messages, and quotes it said short
 *   5  the relays on both halves take a reply the book takes, and refuse 201 plain characters
 *   6  the banner's line says the link short
 *  B. Salt Admin
 *   7  a line with a link is a paragraph, the link short, whole behind, opening on its own; its button opens the acts and Copy copies the whole
 *   8  a map link is one card after the words, naming the place; a plain line stays the button it was
 *   9  the list and the kept reply say the link short
 *  10  the box takes a pasted map link past 200 and stops plain letters at 200
 *  C. Salt Counter
 *  11  the same line on their messages and an order: the link, the card, the acts, Edit gives the whole back
 *  12  his view of their page draws the link and no button
 *  13  a pasted map link in Where to is a card that opens it, is sealed with the point, and a point alone opens the map
 *  D. the spot on Salt Admin is test/admin-ac-spot.mjs's, 13 */
import { webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import L from "../stmt/links.js";
import { decideCustomer, decideDesk, decideThread, applyEvent, QUOTE_MAX } from "../stmt/orders.js";
import { orderMoveFault } from "../stmt/maker.js";
import { makerCommunicationFault, makerOrderFault } from "../src/maker.js";
import { ordersWaiting } from "../src/orders.js";
import { richOwnerPage, enter, byAct } from "./maker-act.mjs";
import { open, ord, ago, txt, startAt } from "./counter-b-kit.mjs";
import * as C from "../tools/stmt-crypto.mjs";

const J = JSON.stringify, U1 = "abcd-efgh", rid = (p) => (p + "-fixture-request-0000").slice(0, 40);
const t = (n) => (n ? n.textContent.replace(/\s+/g, " ").trim() : "");
const PLACE = "https://www.google.com/maps/place/Kedai+Veloria/@3.1390,101.6869,17z/data=!3m1!4b1", MAP = PLACE + "!" + "k".repeat(260);
const SITE = "https://www.shop.example/prices/2026/december/long-name-here?x=1", SAID = "shop.example/prices/202\u2026";
const AT0 = new Date(Date.now() - 3 * 60e3).toISOString(), AT1 = new Date(Date.now() - 2 * 60e3).toISOString(), AT2 = new Date(Date.now() - 60e3).toISOString();

export async function run({ ok, pageWork }) {
  /* ---------------- A ---------------- */
  {
    const say = (s) => L.parts(s).map((p) => p.href ? [p.href, p.say] : p.text);
    /* 1 */
    const one = say("See " + SITE + ". And (https://a.example/b_(c)) or www.b.example, thanks");
    ok(J(one) === J(["See ", [SITE, SAID], ". And (", ["https://a.example/b_(c)", "a.example/b_(c)"], ") or ", ["https://www.b.example/", "b.example"], ", thanks"]),
      "A1a a link is found, ends where the sentence goes on, and is said by its site and the start of its path: " + J(one));
    const words = ["https://good.example@evil.example/x", "https://good.example:pw@evil.example/", "javascript:alert(1)", "data:text/html,hi", "https://localhost/x", "me@www.b.example", "https://", "ftp://a.example/x"];
    ok(words.every((s) => !L.has(s) && J(say(s)) === J([s])), "A1b a name in the address, another scheme, a bare host and an email are words: " + J(words.filter((s) => L.has(s))));
    const long = say("https://trusted-bank.example.a-very-long-name.evil-site.example/login")[0];
    ok(long && long[1].length <= 24 && long[1].endsWith("evil-site.example") && long[1].charAt(0) === "\u2026", "A1c a long site keeps its end, which says whose it is: " + J(long));
    const turned = say("https://a.example/x\u202egnp.exe");
    ok(J(turned[0]) === J(["https://a.example/x", "a.example/x"]), "A1d a letter that turns the words round ends a link: " + J(turned));
    /* 2 */
    const cards = [PLACE, "https://www.google.com/maps/search/?api=1&query=3.1,101.6", "https://maps.app.goo.gl/AbC12", "https://waze.com/ul?q=Orlen%20Gate", "https://maps.apple.com/?ll=3.1,101.6&q=Their%20gate",
      "https://www.google.com/search?q=x", "https://evilgoogle.com/maps/place/x", "https://maps.google.com.evil.example/maps/place/x", "ftp://maps.app.goo.gl/x", SITE].map(L.card);
    ok(J(cards) === J([{ site: "Google Maps", place: "Kedai Veloria" }, { site: "Google Maps", place: "" }, { site: "Google Maps", place: "" }, { site: "Waze", place: "Orlen Gate" }, { site: "Apple Maps", place: "Their gate" }, null, null, null, null, null]),
      "A2 a card is a map's own host alone, with the place its address names and never its figures: " + J(cards));
    /* 3 */
    const pad = "w".repeat(150) + " ", heldLong = L.clip(pad + MAP + " bye", 200), dropped = L.clip("w".repeat(190) + " " + MAP, 200), plain = L.clip("x".repeat(300), 200);
    const many = L.clip(Array(6).fill(MAP).join(" "), 200);
    ok(MAP.length > 300 && heldLong === pad + MAP + " bye" && dropped === "w".repeat(190) + " " && plain.length === 200 && L.fits(pad + MAP, 200) && !L.fits("x".repeat(201), 200) && many.length <= L.WHOLE && many.split(" ").filter(Boolean).every((x) => x === MAP) && L.size("hi " + MAP) === 27,
      "A3 a link counts as 24 and goes whole or not at all, plain words are held at 200 and nothing passes 1,000: " + J([heldLong.length, dropped.length, plain.length, many.length, L.size("hi " + MAP)]));
    const t0 = Date.now(), hostile = ["https://a.example/" + ")".repeat(20000), "https://a.example/" + "]".repeat(20000), "www.".repeat(80000), "https://".repeat(40000), "(".repeat(150000) + "https://a.example/" + ")".repeat(1900), "www. ".repeat(400000), "https://a.b ".repeat(300000)];
    hostile.forEach((x) => { L.clip(x, 200); L.fits(x, 200); }); const ms = Date.now() - t0;
    ok(ms < 1500, "A3b a message of any length is read once through, so no one stalls the order book: " + ms + " ms");
    const huge = "https://www.google.com/maps/place/X/" + "a".repeat(1200), wide = "a\u3000b " + MAP + "\u202fc";
    ok(L.clip("Here " + huge, 200) === "Here " && !L.fits(huge, 200) && L.clip(huge + "b".repeat(5000), 200) === "" && L.fits("Here" + MAP, 200) && J(L.parts(wide).map((x) => !!x.href)) === J([false, true, false]) && L.card("https://maps.google.com/url?q=https://evil.example/login") === null && L.card("https://maps.google.com/?q=Orlen+Gate").place === "Orlen Gate",
      "A3c a link longer than any message is dropped and never cut, one straight after a word is still a link, every space ends one, and only a map's own path has a card: " + J([L.clip("Here " + huge, 200), L.fits("Here" + MAP, 200)]));
    /* 4 */
    const order = { id: "20261227000000-cl01", u: U1, at: AT0, status: "acknowledged", product: "salt", qty: 1, unit: 100, total: 100, paid: 0, moved: 0, history: [{ at: AT0, status: "placed", by: "customer" }], msgs: [{ at: AT0, by: "customer", text: "Hello" }] };
    const thread = { id: "thread", u: U1, kind: "thread", at: AT0, msgs: [{ at: AT0, by: "customer", text: "Hello" }] };
    const a = decideCustomer(order, "say", { text: "Here " + MAP }, [order], AT1), b = decideDesk(order, { message: "Come to " + MAP }, AT1), c = decideThread(thread, { text: MAP }, "customer", AT1, U1), e = decideThread(thread, { message: MAP }, "desk", AT1, U1);
    const kept = applyEvent(order, a.ev).order, q = decideDesk(kept, { message: "Seen", re: "c:" + AT1 }, AT2);
    ok(a.ev.text === "Here " + MAP && b.ev.text === "Come to " + MAP && c.ev.text === MAP && e.ev.text === MAP && q.ev && q.ev.re.text === "Here google.com/maps/place/K\u2026" && q.ev.re.text.length <= QUOTE_MAX,
      "A4 the book keeps a map link past 200 characters whole on an order, a reply and their messages, and its quote says it short: " + J([a.ev.text.length, b.ev.text.length, c.ev.text.length, q.ev && q.ev.re]));
    /* 5 */
    const R = rid("cl-relay"), x201 = "x".repeat(201), yes = { rid: R, message: "Here " + MAP }, no = { rid: R, message: x201 };
    const got = [orderMoveFault("move", yes), makerOrderFault("move", yes), makerCommunicationFault("thread", yes)], bad = [orderMoveFault("move", no), makerOrderFault("move", no), makerCommunicationFault("thread", no)];
    ok(got.every((s) => s === "") && bad.every((s) => /200 characters/.test(s)), "A5 both halves' relays take a reply holding a long map link and refuse 201 plain letters: " + J([got, bad]));
    /* 6 */
    const env = { STMT_DESK_KEY: "cl-key", STMT_SITE: { fetch: async (url) => Response.json(/threads/.test(String(url.url || url)) ? { ok: true, threads: [] } : { ok: true, orders: [Object.assign({}, order, { msgs: [{ at: AT2, by: "customer", text: "At " + MAP }] })] }) } };
    const w = await ordersWaiting(env, AT1);
    ok(w.ok && w.lines.length === 1 && J(w.lines[0]).includes("At google.com/maps/place/K\u2026") && !J(w.lines).includes("kkkk"), "A6 the banner's line says the link short: " + J(w.lines));
  }

  /* ---------------- B. Salt Admin ---------------- */
  {
    const copied = [], fix = [{ u: U1, msgs: [{ by: "customer", at: AT0, text: "No link here" }, { by: "customer", at: AT1, text: "Price at " + SITE + " please" }, { by: "customer", at: AT2, text: "Meet at " + MAP }], quiet: null }];
    const p = await richOwnerPage({ pageWork, threads: () => ({ ok: true, threads: JSON.parse(J(fix)) }), before: (w) => { Object.defineProperty(w.navigator, "clipboard", { configurable: true, value: { writeText: async (s) => { copied.push(s); } } }); } });
    try {
      const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); };
      await p.work.quiet(); enter(d, "customers", "messages"); await p.work.quiet(); await p.work.quiet();
      const row = d.querySelector('#makerChatList [data-thread="' + U1 + '"]');
      ok(t(row).includes("google.com/maps/place") && !t(row).includes("https"), "B9a the list's last line says the link short: " + t(row));
      await click(row.querySelector(".amb-row__main"));
      const li = (s) => [...d.querySelectorAll("#makerChatLines li.amb-msg")].find((x) => t(x.querySelector(".amb-msg__text")).includes(s)), pane = () => d.getElementById("makerChatOpen");
      /* 7 */
      const w = li("Price at").querySelector(".amb-msg__text"), a = w.querySelector("a.amb-msg__url"), op = w.lastElementChild;
      const drawn = w.tagName === "P" && !!a && a.getAttribute("href") === SITE && a.target === "_blank" && a.rel === "noopener noreferrer" && t(a) === SAID && a.firstElementChild && a.firstElementChild.tagName === "SPAN" && !w.querySelector(".amb-msg__card")
        && !!op && op.matches("button.amb-msg__open[data-act='chat.line']") && op.type === "button" && op.getAttribute("aria-label") === "What this message can do";
      if (op) op.click(); await p.work.quiet();
      const op2 = li("Price at").querySelector(".amb-msg__open"), acts = op2 && d.getElementById(op2.getAttribute("aria-controls")), opened = !!op2 && op2.getAttribute("aria-expanded") === "true" && !!acts && !acts.hidden;
      await click(li("Price at").querySelector('[data-act="chat.line-copy"]'));
      ok(drawn && opened && J(copied) === J(["Price at " + SITE + " please"]), "B7 a line with a link is a paragraph, the link short and whole behind, its button opens the acts and Copy copies the whole: " + J([drawn, opened, copied, w.outerHTML.slice(0, 200)]));
      /* 8 */
      const m = li("Meet at").querySelector(".amb-msg__text"), k = m.querySelectorAll("a.amb-msg__card"), plain = li("No link here").querySelector(".amb-msg__text");
      ok(k.length === 1 && k[0].getAttribute("href") === MAP && t(k[0].querySelector(".amb-msg__card-title")) === "Kedai Veloria" && t(k[0].querySelector(".amb-msg__card-site")) === "Google Maps" && k[0].target === "_blank" && k[0].nextElementSibling === m.lastElementChild
        && !m.querySelector("img") && plain.tagName === "BUTTON" && !plain.querySelector("a"), "B8 a map link is one card after the words with the place it names, nothing fetched, and a plain line stays its button: " + J([k.length, k[0] && k[0].textContent, plain.tagName]));
      /* 10 */
      const box = pane().querySelector("form.amb-compose textarea"), type = (v) => { box.value = v; box.dispatchEvent(new p.w.Event("input", { bubbles: true })); return box.value; };
      type(""); const pasted = type("Here " + MAP), atEnd = type("y".repeat(200)), past = type("y".repeat(100) + "z" + "y".repeat(100)), bulk = type("q".repeat(400));
      ok(pasted === "Here " + MAP && atEnd.length === 200 && past === atEnd && bulk === "q".repeat(200), "B10 the box takes a pasted map link past 200, and a letter past 200 is not taken: " + J([pasted.length, atEnd.length, past === atEnd, bulk.length]));
      const edit = (from, to, at) => { box.value = from; box.dispatchEvent(new p.w.Event("input", { bubbles: true })); box.value = to; if (at != null) box.setSelectionRange(at, at); box.dispatchEvent(new p.w.Event("input", { bubbles: true })); return [box.value, box.selectionStart]; };
      const msg = "I am at " + MAP + " by the blue gate, " + "w".repeat(100), joined = edit(msg, msg.replace("at https", "athttps"), 7)[0], broke = edit(msg, msg.replace("https", "ttps"), 8)[0];
      const full = "teh there" + "q".repeat(190) + "z", mid = edit(full, full.replace("teh", "the whole"), 9), word = edit("Here", "Here" + MAP, 4 + MAP.length)[0], over = edit("Here ", "Here https://a.example/" + "k".repeat(1500), null)[0];
      const same = edit("q".repeat(200), "q".repeat(201), 6);
      const long2 = "p".repeat(150) + " " + "r".repeat(150); box.value = long2; box.dispatchEvent(new p.w.Event("compositionstart")); box.value = long2.slice(0, -1); box.dispatchEvent(new p.w.Event("input", { bubbles: true })); const less = box.value;
      const swap = edit("Meet at the gate", "Meet at https://a.example/" + "k".repeat(1500), null)[0];
      const keeps = edit("a ".repeat(90), "a ".repeat(90) + "b ".repeat(30) + MAP, null)[0];
      ok(joined === msg.replace("at https", "athttps") && broke === msg && J(mid) === J(["the there" + "q".repeat(190) + "z", 3]) && word === "Here" + MAP && over === "Here " && same[0].length === 200 && same[1] === 6 && less === long2.slice(0, -1) && swap === "Meet at the gate" && keeps.length === 200 && !keeps.includes("http"),
        "B10b no edit loses what stood in the box: a letter taken off a link that would cut it is put back, a correction in a full box gives way itself, words already past the length lose only what is taken out, a link straight after a word stands, and one longer than any message is not taken: " + J([joined.length, broke === msg, mid[0].slice(0, 12), mid[1], word.length, over, keeps.length]));
      /* 9b */
      const route = "/all/maker/threads/" + U1; type("Go to " + MAP); p.fail.add(route); p.posts.length = 0;
      await click(pane().querySelector('[data-act="chat.send"]')); p.fail.delete(route);
      const un = pane().querySelector('[data-act="chat.line"][data-key="unsent"]'), sent = p.posts.find((x) => x.route === route);
      ok(!!un && !t(un).includes("kkkk") && !!sent && sent.body.message === "Go to " + MAP, "B9b a reply not sent goes whole and is said short where it is kept: " + J([t(un), sent && sent.body.message.length]));
    } finally { p.w.close(); }
  }

  /* ---------------- C. Salt Counter ---------------- */
  {
    const P = await import("../stmt/page.js"), { JSDOM } = await import("jsdom");
    const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return !!f(); };
    const answer = (status, j) => ({ ok: status < 300, status, json: async () => j }), pass = "fixture-pass-cl", ck = await C.contentKey("test-secret", U1), now = new Date().toISOString();
    const O = { id: "20261227000000-cl02", product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, paid: 0, moved: 0, mode: "collect", status: "acknowledged", at: AT0, history: [{ at: AT0, status: "placed", by: "customer" }, { at: AT0, status: "acknowledged", by: "desk" }],
      msgs: [{ at: AT1, by: "customer", text: "I am at " + MAP }, { at: AT2, by: "desk", text: "Look at " + SITE }] };
    const TH = { at: AT2, msgs: [{ at: AT1, by: "customer", text: "Plain one" }, { at: AT2, by: "desk", text: "Come to " + MAP }] };
    const prices = { at: now, week: { monday: "2026-12-21", label: "This week" }, soon: [], products: [{ product: "salt", unit: "unit", basis: "yours", rate: 10, orders: 1, sizes: [{ q: 1, price: 10 }] }] };
    const opened = { ok: true, assoc: false, wrap: await C.wrapKey(pass, ck), session: "sess-cl-abcdefghij", env: await C.encryptWith(ck, J({ statements: [] })), prices: await C.encryptWith(ck, J(prices)) }, posts = [];
    const dom = new JSDOM(P.landingPage(U1, "ncl", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
      try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
      win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
      win.Element.prototype.getClientRects = function () { for (let e = this; e; e = e.parentElement) if (e.hidden) return []; return [{ top: 0, left: 0, right: 1, bottom: 1, width: 1, height: 1 }]; };
      win.fetch = async (path, init) => { const r = String(path), m = (init && init.method) || "GET";
        if (r === "/open" || r === "/account") return answer(200, opened);
        if (r === "/orders" && m === "GET") return answer(200, { ok: true, orders: [JSON.parse(J(O))], claims: [] });
        if (r === "/thread" && m === "GET") return answer(200, { ok: true, thread: JSON.parse(J(TH)) });
        if (m === "POST" && init.body) { const b = JSON.parse(init.body); if (b.text) posts.push([r, b.text]); return answer(b.seen ? 200 : 503, { ok: !!b.seen }); }
        return answer(404, { ok: false }); };
    } });
    const w = dom.window, d = w.document;
    try {
      d.getElementById("un").value = U1; d.getElementById("pw").value = pass; d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => d.querySelector("#pPrices .pmark"));
      d.querySelector('button[data-t="order"]').click(); await until(() => d.querySelector('#pOrder [data-row="' + O.id + '"]')); d.querySelector('#pOrder [data-row="' + O.id + '"]').click();
      const th = () => d.querySelector('#pOrder .oscreen[data-order="' + O.id + '"] [data-part="thread"]'); await until(() => th() && th().querySelector(".amb-msg"));
      const line = (root, s) => [...root.querySelectorAll("li.amb-msg")].find((x) => t(x.querySelector(".amb-msg__text")).includes(s));
      const mine = line(th(), "I am at").querySelector(".amb-msg__text"), theirs = line(th(), "Look at").querySelector(".amb-msg__text"), op = mine.lastElementChild;
      op.click(); await until(() => op.getAttribute("aria-expanded") === "true");
      const acts = !line(th(), "I am at").querySelector(".amb-msg__acts").hidden;
      const ed = line(th(), "I am at").querySelector('[data-line-act="edit"]'); if (ed) ed.click(); await new Promise((r) => setTimeout(r, 30));
      const say = d.querySelector('#pOrder .oscreen[data-order="' + O.id + '"] input[data-say]');
      ok(mine.tagName === "P" && mine.querySelector("a.amb-msg__url").getAttribute("href") === MAP && t(mine.querySelector(".amb-msg__card-title")) === "Kedai Veloria" && op.matches("button.amb-msg__open") && !!op.getAttribute("data-line") && acts
        && t(theirs.querySelector("a.amb-msg__url")) === SAID && !theirs.querySelector(".amb-msg__card") && !!ed && say.value === "I am at " + MAP,
        "C11a an order's lines draw the link and the card, the button opens the acts, and Edit gives the whole back: " + J([mine.tagName, acts, !!ed, say && say.value.length]));
      d.querySelector('button[data-t="home"]')?.click(); d.querySelector('[data-thread="1"]').click(); await until(() => !d.getElementById("thSheet").hidden && line(d.getElementById("thLog"), "Come to"));
      const L1 = line(d.getElementById("thLog"), "Come to").querySelector(".amb-msg__text"), L0 = line(d.getElementById("thLog"), "Plain one").querySelector(".amb-msg__text"), thIn = d.getElementById("thIn");
      thIn.value = "At " + MAP; thIn.dispatchEvent(new w.Event("input", { bubbles: true })); const heldIn = thIn.value;
      d.getElementById("thForm").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await until(() => posts.length > 0);
      await until(() => /Come to/.test([...d.querySelectorAll('[data-thread="1"]')].map(t).join(" ")), 60); const home = [...d.querySelectorAll('[data-thread="1"]')].map(t).join(" ");
      ok(home.includes("google.com/maps/place") && !home.includes("kkkk") && L1.tagName === "P" && !!L1.querySelector("a.amb-msg__card") && L0.tagName === "BUTTON" && heldIn === "At " + MAP && J(posts[0]) === J(["/thread", "At " + MAP]),
        "C11b their messages: the row on Home says the link short, the line draws it with its card, a plain line stays a button, and a long map link is sent whole: " + J([home, L1.tagName, L0.tagName, heldIn.length, posts.map((x) => x[1].length)]));
    } finally { w.close(); }
  }
  /* 12 */
  {
    const ck = await C.contentKey("chat-links-secret", U1), list = { at: "2026-12-18T00:00:00.000Z", week: { monday: "2026-12-14", label: "This week" }, soon: [], digest: "cl-list", products: [{ product: "salt", unit: "unit", basis: "tier", sizes: [{ q: 1, price: 100 }] }] };
    const openedAs = { ok: true, byMaster: true, session: "", assoc: false, card: null, wrapMaster: await C.wrapKey("fixture-master", ck), env: await C.encryptWith(ck, J({ statements: [] })), prices: Object.assign({ at: list.at, week: list.week.monday, digest: list.digest }, await C.encryptWith(ck, J(list))) };
    const O = { id: "20261227000000-cl03", u: U1, at: AT0, status: "acknowledged", product: "salt", qty: 1, unit: 100, total: 100, mode: "collect", paid: 0, payments: [], moved: 0, history: [{ at: AT0, status: "placed", by: "customer" }], msgs: [{ at: AT1, by: "customer", text: "At " + MAP }] };
    const p = await richOwnerPage({ pageWork, extra: (r) => r === "/open" ? openedAs : r === "/all/orders/" + U1 ? { ok: true, orders: [O], claims: [], links: [], max: 0 } : undefined });
    try {
      enter(p.d, "customers", "accounts"); await p.work.quiet(); byAct(p.d, "acct.open", U1).click(); await p.work.quiet(); byAct(p.d.getElementById("aopen"), "acct.view-as").click(); await p.work.quiet();
      const tab = p.d.querySelector('[data-t="order"]'); if (tab) { tab.click(); await p.work.quiet(); }
      const row = p.d.querySelector('#pOrder [data-row="' + O.id + '"]'); if (row) { row.click(); await p.work.quiet(); }
      const x = p.d.querySelector('#pOrder .oscreen[data-order="' + O.id + '"] [data-part="thread"] li.amb-msg .amb-msg__text');
      ok(!!x && !!x.querySelector("a.amb-msg__url") && !!x.querySelector("a.amb-msg__card") && !x.querySelector("button"), "C12 his view of their page draws the link and its card and no button: " + (x && x.outerHTML.slice(0, 160)));
    } finally { p.w.close(); }
  }
  /* 13 */
  {
    const A = await open({ pageWork, orders: [ord("s0", "done", ago(300))] });
    try {
      A.d.querySelector('button[data-t="order"]').click(); await A.settle(); await startAt(A.d); await A.settle(); A.d.querySelector('#osheet [data-k="mode:1"]').click(); await A.settle();
      A.d.getElementById("spAdd").click(); await A.settle();
      const type = (id, v) => { const x = A.d.getElementById(id); x.value = v; x.dispatchEvent(new A.w.Event("input", { bubbles: true })); };
      type("spName", "Home"); type("spAddr", MAP.slice(0, 500)); await A.settle();
      const c = () => A.d.querySelector("#osheet #spMap"), said = (e) => e ? [t(e.querySelector(".amb-row__title")), t(e.querySelector(".amb-row__sub")), e.getAttribute("href"), e.target] : null, inStep = said(c());
      A.d.getElementById("spUse").click(); await A.settle();
      const inForm = said(c()), kept = JSON.parse(A.w.localStorage.getItem("salt-spots:" + U1) || "[]")[0];
      ok(J(inStep) === J(["Kedai Veloria", "Opens in Google Maps", MAP, "_blank"]) && J(inForm) === J(inStep) && kept && kept.pt && kept.pt.url === MAP && Math.abs(kept.pt.lat - 3.139) < 1e-6,
        "C13a a pasted map link in Where to is a card naming the place that opens it, before and after it is used, and goes with the point: " + J([inStep, inForm, kept && Object.keys(kept.pt || {})]));
      A.d.querySelector('#osheet [data-k="close"]').click(); await A.settle();
      Object.defineProperty(A.w.navigator, "userAgent", { configurable: true, value: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)" });
      A.w.localStorage.setItem("salt-spots:" + U1, J([{ id: "g1", label: "Shop", addr: "", pt: { lat: 3.14, lng: 101.69, src: "gps" } }]));
      A.d.querySelector('button[data-t="order"]').click(); await A.settle(); await startAt(A.d); await A.settle(); A.d.querySelector('#osheet [data-k="mode:1"]').click(); await A.settle();
      const g = said(c());
      ok(g && g[0] === "Shop" && g[1] === "Opens the map" && /3\.14,101\.69/.test(g[2]) && /[&]q=Location$/.test(g[2]), "C13b a spot that is a point alone opens the map at it: " + J(g));
    } finally { A.close(); }
  }
  /* ---------------- the pages carry the reading, once ---------------- */
  const eng = readFileSync(new URL("../stmt/links.js", import.meta.url), "utf8");
  ok(!/[`\\]/.test(eng) && !/\bfetch\b\s*\(|localStorage|XMLHttp/.test(eng), "E15 the reading holds no backtick, no backslash, and asks nothing of any site");
}
