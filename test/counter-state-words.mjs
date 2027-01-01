/* test/counter-state-words.mjs: ONE WORD PER STATE, AND THE MARK ALONE (Confirmed, never acknowledged;
 * Placed, never Sent; Declined, never Not taken; and no shape's name in the Order page or anywhere).
 *
 * An order is Placed, Confirmed, Ready,
 * Collected or Delivered, Complete, or Declined; a claim of theirs is Waiting for us to confirm; the acknowledgement family is gone from
 * every word the customer reads, the banners included. A shape word (Cube, Droplet, Lozenge, Capsule, Ring) is drawn only as a thing's
 * name (27 Dec 2026, the owner's yes; before it no shape word was drawn anywhere): in the span marked data-named, leading a row's title or
 * standing beside a heading's or a legend's mark, and read to a screen reader once. It is drawn nowhere else, under a mark or beside it in
 * a sentence included; a variant's own name is never drawn but in its coin; and no shape word is a product's. Every assertion observes the generated page in jsdom (the text it renders after each
 * state is driven, the banners the service worker builds from the real wake of each move) or the server's own markup; the table sweep
 * below is only the net under what cannot be driven. Each check was proved red by its own mutation
 * (test/counter-state-words.mutations.json, run with tools/section.mjs). Every code, name and password is invented.
 *   1  every state of an order, its list row, its own screen, its steps and the sentence under it: the one word of the table
 *   2  a claim of theirs waiting reads Waiting for us to confirm, and a placed order is waiting on the same words, on Orders and Home
 *   3  no word of the acknowledgement family, and no Not taken, in the text any screen renders, the order sheet and Place included
 *   4  the banner of each move, built by the service worker from the wake the move sends: its title and its body
 *   5  every word the page is served, swept for the family (the net under 3 and 4), and the keys all still there
 *   6  supply reads More by 20 Oct under a yellow mark, nothing under red or green, and never Expected by
 *   7  a screen draws a shape word only as a thing's name, once, and every mark on every screen still has its shape as the reader's name
 *   8  the tile's caption is the size in words alone, the same on the statement's server markup, and the page carries no rule for a shape word
 *   9  no shape word is a product's: what the reader is told, scanned as the product words and the level words, on every screen
 *  10  his answers and his reasons that use the new words pass siteWords, and the locks still refuse
 *  11  what the order's card says they see follows: Placed, Confirmed, Declined, off the page's own words
 *  12  the practice accounts show the new words on their orders, and their feature names carry none of the old */
import { startAt, basketAdd, toSheet, leaveAt } from "./counter-b-kit.mjs";
import { webcrypto } from "node:crypto";
import vm from "node:vm";

export async function run({ ok }) {
  const P = await import("../stmt/page.js");
  const C = await import("../tools/stmt-crypto.mjs");
  const W = await import("../stmt/words.js");
  const O = await import("../stmt/orders.js");
  const SW = await import("../stmt/sw.js");
  const SO = await import("../src/orders.js");
  const TF = await import("../tools/testfix.mjs");
  const { JSDOM } = await import("jsdom");

  const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
  const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return !!f(); };
  const iso = (m) => new Date(Date.now() - m * 60e3).toISOString();
  const day = (m) => iso(m).slice(0, 10);
  const wins = [];
  const answer = (status, j) => ({ ok: status < 300, status, json: async () => j });
  /* every text node the user can read: the page's script and style are not text */
  const words = (root) => { const out = [], tw = root.ownerDocument.createTreeWalker(root, 4);
    while (tw.nextNode()) { const n = tw.currentNode; if (!/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) out.push(n.nodeValue); }
    return out.join(" ").replace(/\s+/g, " "); };
  const FAMILY = /acknowledg|not taken|expected by/i;
  const PRODUCTS = SO.PRODUCT_WORDS.concat(SO.LEVEL_WORDS);
  const SHAPES = Object.values(P.PSHAPE);
  /* a variant (rice's Black 200, Jelly 100) is told to a reader after its shape; it is drawn as its element (word, letter,
     number) in its coin, and its name is never written */
  const VARS = Object.values(P.PVAR);
  const SAID = (a) => SHAPES.includes(a) || VARS.some((v) => a.replace(/,$/, "").endsWith(" " + v) && SHAPES.includes(a.replace(/,$/, "").slice(0, -v.length - 1)));

  const ord = (id, x) => Object.assign({ id, product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, paid: 0, moved: 0, mode: "collect", status: "placed",
    at: iso(300), history: [{ at: iso(300), status: "placed", by: "customer" }], msgs: [] }, x);
  const hs = (...l) => l.map(([m, status, by, note]) => Object.assign({ at: iso(m), status, by }, note ? { note } : {}));
  /* one order in each state the page words, each of a different book so every shape is drawn */
  const A = ord("20261010090001-sw01", { product: "salt", qty: 2.5, unit: 108, total: 270 });
  const B = ord("20261010090002-sw02", { product: "oil", qty: 1, unit: 40, total: 40, status: "acknowledged", history: hs([290, "placed", "customer"], [280, "acknowledged", "desk"]) });
  const H = ord("20261010090003-sw03", { product: "candy", qty: 2, unit: 12, total: 24, status: "acknowledged", claimed: 20,
    history: hs([290, "placed", "customer"], [280, "acknowledged", "desk"]),
    payments: [{ at: iso(60), by: "customer", amount: 20, method: "transfer", claim: "waiting" }] });
  const R = ord("20261010090004-sw04", { product: "rice", qty: 1, unit: 9, total: 9, delivery: 3, mode: "deliver", place: "Taman Contoh", status: "ready",
    history: hs([290, "placed", "customer"], [280, "acknowledged", "desk"], [200, "ready", "desk"]) });
  const D1 = ord("20261010090005-sw05", { product: "salt", qty: 1, status: "ready", moved: 1, movedOn: day(100),
    history: hs([290, "placed", "customer"], [280, "acknowledged", "desk"], [200, "ready", "desk"]) });
  const D2 = ord("20261010090006-sw06", { product: "oil", qty: 3, unit: 38, total: 115, delivery: 5, mode: "deliver", place: "Taman Contoh", status: "ready", moved: 3, movedOn: day(90),
    history: hs([290, "placed", "customer"], [280, "acknowledged", "desk"], [200, "ready", "desk"]) });
  const N = ord("20261009090007-sw07", { product: "candy", qty: 1, unit: 12, total: 12, status: "done", moved: 1, paid: 12, movedOn: day(3000),
    history: hs([4000, "placed", "customer"], [3900, "acknowledged", "desk"], [3000, "done", "site"]) });
  const E = ord("20261009090008-sw08", { product: "rice", qty: 1, unit: 9, total: 9, status: "declined",
    history: hs([3500, "placed", "customer"], [3400, "declined", "desk", "Out of stock this week"]) });
  const F = ord("20261009090009-sw09", { product: "salt", qty: 1, status: "cancelled",
    history: hs([3500, "placed", "customer"], [3400, "cancelled", "desk", "The road was shut that day"]) });
  const G = ord("20261009090010-sw10", { product: "oil", qty: 1, unit: 40, total: 40, status: "cancelled",
    history: hs([3500, "placed", "customer"], [3400, "cancelled", "customer"]) });
  const ALL = [A, B, H, R, D1, D2, N, E, F, G];

  const u = "abcd-efgh", pass = "fixture-pass-7c1", ck = await C.contentKey("test-secret", u);
  const prices = { at: new Date().toISOString(), week: { monday: "2026-10-05", label: "5 to 11 Oct 2026" }, soon: [], products: [
    { product: "salt", unit: "unit", basis: "yours", rate: 100, orders: 3, sizes: [{ q: 1, price: 100 }, { q: 2.5, price: 250 }], supply: { light: "yellow", by: "2026-10-20" } },
    { product: "oil", unit: "unit", basis: "yours", rate: 40, orders: 2, sizes: [{ q: 1, price: 44 }], supply: { light: "red" } },
    { product: "candy", unit: "unit", basis: "yours", rate: 12, orders: 2, sizes: [{ q: 1, price: 13 }], supply: { light: "green", by: "2026-10-21" } },
    { product: "rice", unit: "unit", basis: "yours", rate: 9, orders: 1, sizes: [{ q: 1, price: 10 }] }] };
  const body = { ok: true, assoc: false, wrap: await C.wrapKey(pass, ck), session: "sess-7c1-abcdefghij",
    env: await C.encryptWith(ck, JSON.stringify({ statements: [{ issued: "2026-09-01", label: "September", body: "<p>Statement</p>" }] })),
    prices: await C.encryptWith(ck, JSON.stringify(prices)) };
  /* a customer's page, signed in, on an invented account holding `orders`; Place answers with `placed` */
  const open = async ({ orders = [], placed = null, open: bodyOf = body, post = null }) => {
    const st = { orders: orders.map((o) => ({ ...o })), log: [] };
    const dom = new JSDOM(P.landingPage(u, "n7c1", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
      try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
      if (!win.TextEncoder) win.TextEncoder = TextEncoder;
      if (!win.TextDecoder) win.TextDecoder = TextDecoder;
      win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
      win.fetch = async (path, init) => {
        const p = String(path), m = (init && init.method) || "GET";
        if (p === "/open" || p === "/account") return answer(200, bodyOf);
        if (p === "/orders" && m === "GET") return answer(200, { ok: true, orders: JSON.parse(JSON.stringify(st.orders)), claims: [] });
        if (p === "/orders" && m === "POST" && post) return post(init);
        if (p === "/orders" && m === "POST" && placed) { st.log.push(p); st.orders = [{ ...placed }]; return answer(200, { ok: true, order: placed }); }
        return answer(404, { ok: false });
      };
    } });
    wins.push(dom.window);
    const w = dom.window, d = w.document;
    d.getElementById("un").value = u; d.getElementById("pw").value = pass;
    d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
    await until(() => d.querySelector("#pPrices .pmark") && (!orders.length || d.querySelector("#pOrder [data-row]")));
    return { w, d, st };
  };
  const tab = (pg, k) => pg.d.querySelector('button[data-t="' + k + '"]').click();
  /* what is DRAWN: every text node a person can see, which leaves out what the reader alone is told (.sr), a mark's own letter (it is in the svg)
     and the page's script and style */
  const drawnText = (root, skip) => { const out = [], tw = root.ownerDocument.createTreeWalker(root, 4);
    while (tw.nextNode()) { const n = tw.currentNode; if (!/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName) && !n.parentNode.closest(".sr, .amb-vh, .amb-thumb__word, svg" + (skip ? ", " + skip : ""))) out.push(n.nodeValue); }
    return out.join(" ").replace(/\s+/g, " "); };
  /* the shape words in a string, each as many times as it stands */
  const shapeWords = (s) => SHAPES.flatMap((w) => s.match(new RegExp("\\b" + w + "\\b", "g")) || []);
  const shapesDrawn = (root) => shapeWords(drawnText(root));
  /* drawn outside a thing's name: stray */
  const stray = (root) => shapeWords(drawnText(root, "[data-named]"));
  /* what a thing's name draws: the span's own words less what only a reader is told (a variant's name) */
  const shown1 = (n) => { const c = n.cloneNode(true); c.querySelectorAll(".amb-vh").forEach((x) => x.remove()); return c.textContent; };
  /* a name that does not open with one shape word, or holds a second */
  const misnamed = (d) => [...d.querySelectorAll("[data-named]")].map(shown1).filter((s) => !SHAPES.some((w) => s === w || s.startsWith(w + ", ")) || shapeWords(s).length !== 1);
  /* a name told to a reader twice: a hidden shape word beside it in the same row, heading or legend. A row's own control, as Remove, names what it
     acts on, which is that control's name and not the row's told again */
  const HOLDS = ".amb-row, .pmark, .hbook, legend";
  const twice = (d) => [...d.querySelectorAll("[data-named]")].filter((n) => { const h = n.closest(HOLDS);
    const ctl = (x) => { const b = x.closest("button, a"); return !!b && b !== h && h.contains(b); };
    return !h || [...h.querySelectorAll(".amb-vh, .sr")].some((x) => !n.contains(x) && !ctl(x) && SHAPES.includes(t(x).split(/[ ,]/)[0])); }).map((n) => n.textContent);
  /* a mark with no name: the reader is told its shape by the heading's own label, by the .sr that follows it, or by its tile's .sr. A nameless mark is a hole. */
  /* plan version 10: a mark that stands alone is a coin (span.salt-coin), a mark under 28px keeps svg.psym; both are marks and both are named by their shape */
  /* Home's and Rewards' marks are the mark thumb, named by a visually hidden shape word in its row (.amb-vh), never drawn */
  const MARKS = "svg.psym:not(.glyph), .salt-coin, .amb-thumb--mark";
  const nameless = (d) => [...d.querySelectorAll(MARKS)].filter((s) => {
    const host = s.closest("[aria-label]"), nx = s.nextElementSibling, tile = s.closest(".mtile, .mstack, .amb-row, .amb-mini"), tsr = tile && tile.querySelector(".sr, .amb-vh");
    const held = s.closest(HOLDS), name = held && held.querySelector("[data-named]");
    return !((name && SHAPES.some((x) => t(name).startsWith(x)))
      || (host && SHAPES.some((x) => host.getAttribute("aria-label").startsWith(x)))
      || (nx && nx.classList.contains("sr") && SHAPES.includes(t(nx))) || (tsr && SHAPES.some((x) => t(tsr).startsWith(x))));
  });
  const seen = { marks: 0 };
  const marks = (d) => { seen.marks = Math.max(seen.marks, d.querySelectorAll(MARKS).length); return nameless(d); };

  try {
    /* ---- 1 and 2: every state, on the list and on the order's own screen */
    const S = await open({ orders: ALL });
    const rows = (pg) => Object.fromEntries([...pg.d.querySelectorAll("#pOrder [data-row]")].map((r) => [r.getAttribute("data-row"), r]));
    tab(S, "order");
    S.d.querySelector("#pOrder .olater").click();
    await until(() => S.d.querySelector('#pOrder [data-row="' + G.id + '"]'));
    const R0 = rows(S);
    /* a row's state is a word, the first of its second line, never a chip (hSub); the band's is the system's Chip */
    const chip = (id) => t(R0[id].querySelector(".amb-row__sub span > span"));
    const want = { [A.id]: "Placed", [B.id]: "Confirmed", [H.id]: "Confirmed", [R.id]: "Ready to deliver", [D1.id]: "Collected", [D2.id]: "Delivered",
      [N.id]: "Complete", [E.id]: "Declined", [F.id]: "Cancelled by us", [G.id]: "Cancelled by you" };
    const got = Object.fromEntries(ALL.map((o) => [o.id, R0[o.id] ? chip(o.id) : null]));
    ok(JSON.stringify(got) === JSON.stringify(want),
      "each state is one word on its row under Your orders: Placed, Confirmed, Ready to deliver, Collected, Delivered, Complete, Declined and the two cancellations: " + JSON.stringify(got));
    /* Counter Batch A put a glyph before each word; the system's Row says the state in colour as well as words (hSub), and its Chip its dot: plain while it
       waits on us, ready to collect or deliver or ended, positive once it is confirmed, with them or complete */
    const tone = (id) => { const c = R0[id] && R0[id].querySelector(".amb-row__sub span > span"); return c ? (c.classList.contains("amb-pos") ? "pos" : "plain") : null; };
    const wantG = { [A.id]: "plain", [B.id]: "pos", [H.id]: "pos", [R.id]: "plain", [D1.id]: "pos", [D2.id]: "pos", [N.id]: "pos", [E.id]: "plain", [F.id]: "plain", [G.id]: "plain" };
    const gotG = Object.fromEntries(ALL.map((o) => [o.id, tone(o.id)]));
    ok(JSON.stringify(gotG) === JSON.stringify(wantG),
      "each row's state word is plain while placed, ready or ended and positive once confirmed, with them or complete: " + JSON.stringify(gotG));

    const screen = async (o) => { R0[o.id].click(); await until(() => S.d.querySelector('#pOrder .oscreen[data-order="' + o.id + '"]')); return S.d.querySelector('#pOrder .oscreen[data-order="' + o.id + '"]'); };
    /* the state word is the band's chip, the heading that repeated it gone */
    const parts = (s) => ({ head: t(s.querySelector('[data-part="head"] .oband__head .amb-chip:not(.oref)')), tone: [...s.querySelector('[data-part="head"] .oband__head .amb-chip:not(.oref)').classList].filter((c) => /^amb-chip--/.test(c)).join(), when: t(s.querySelector('[data-part="when"]')),
      steps: [...s.querySelectorAll('[data-part="steps"] li .amb-step__title')].map(t).join("|"), money: t(s.querySelector('[data-part="money"]')), hist: t(s.querySelector('[data-part="hist"]')) });
    const sA = parts(await screen(A)), sB = parts(await screen(B)), sH = parts(await screen(H)), sD2 = parts(await screen(D2)), sE = parts(await screen(E)), sN = parts(await screen(N));
    ok(sA.tone === "" && sB.tone === "amb-chip--pos" && sD2.tone === "amb-chip--pos" && sE.tone === "" && sN.tone === "amb-chip--pos",
      "the band's chip is plain while placed or ended and positive once confirmed, with them or complete: " + JSON.stringify([sA.tone, sB.tone, sD2.tone, sE.tone, sN.tone]));
    ok(sA.head === "Placed" && /^Waiting for us to confirm\. You will see it change here\./.test(sA.when) && sA.steps === "Placed|Confirmed|Ready|Paid|Collected",
      "a placed order's own screen reads Placed, Waiting for us to confirm, and its steps run Placed, Confirmed, Ready, Paid, Collected: " + JSON.stringify(sA));
    ok(sB.head === "Confirmed" && /^Confirmed on \d\d \w{3} \d{4}, and being prepared\./.test(sB.when) && sB.steps === "Placed|Confirmed|Ready|Paid|Collected",
      "a confirmed order reads Confirmed, and the day it was confirmed: " + JSON.stringify(sB.when));
    ok(sD2.head === "Delivered" && sD2.steps === "Placed|Confirmed|Ready|Paid|Delivered" && sN.head === "Complete" && /^Your order is now complete\./.test(sN.when),
      "a delivered order's steps end on Delivered, and a finished one reads Complete: " + JSON.stringify([sD2.head, sD2.steps, sN.head]));
    ok(sE.head === "Declined" && /^We could not take this order\. Out of stock this week\. Nothing is owed\./.test(sE.when) && /Declined: Out of stock this week/.test(sE.hist) && sE.steps === "",
      "a declined order reads Declined, then his reason, and its history says Declined: " + JSON.stringify([sE.head, sE.when, sE.hist]));
    ok(/Sent by you/.test(sH.money) && /Waiting for us to confirm/.test(sH.money) && !/Sent, waiting/.test(sH.money.replace(/Sent, waiting for us to confirm/, "")),
      "a claim of theirs waiting is Waiting for us to confirm beside what they sent: " + JSON.stringify(sH.money));
    const whyA = t(R0[A.id].querySelector(".amb-row__sub"));
    tab(S, "home");
    await until(() => /Waiting for us to confirm/.test(t(S.d.getElementById("hComing"))));
    /* Coming up names the state, then its words in lower case ("Placed, waiting for us to confirm"), so the row is read whole and the old family looked for in any case */
    ok(whyA === "Placed, waiting for us to confirm" && /Placed, waiting for us to confirm/.test(t(S.d.getElementById("hComing"))) && !/sent, waiting(?! for us to confirm)/i.test(t(S.d.getElementById("hComing"))),
      "a placed order is waiting on the same words in the list's reason and on Home's Coming up: " + JSON.stringify([whyA, t(S.d.getElementById("hComing")).slice(0, 80)]));

    /* ---- 3: no word of the family in any text the page renders; Place and the order sheet driven too */
    tab(S, "prices");
    const priceText = words(S.d.getElementById("pPrices"));
    S.d.getElementById("oNew") && await startAt(S.d);
    const textAll = () => words(S.d.body);
    const sweepA = textAll();
    ok(!FAMILY.test(sweepA), "no acknowledged, no Not taken and no Expected by in anything the page shows with every screen drawn: " + JSON.stringify((sweepA.match(/.{0,30}(acknowledg|not taken|expected by).{0,30}/i) || [""])[0]));
    const L = await open({ placed: ord("20261010090011-sw11", { qty: 1, total: 100 }) });
    tab(L, "order");
    await until(() => L.d.getElementById("oNew"));
    await startAt(L.d);
    [...L.d.querySelectorAll("#osheet button")].find((b) => b.textContent === "Deliver to me").click();
    /* a spot is a name and an address */
    L.d.getElementById("spAdd").click();
    for (const [id, v] of [["spName", "Old market"], ["spAddr", "12 Jalan Old market"]]) { const x = L.d.getElementById(id); x.value = v; x.dispatchEvent(new L.w.Event("input", { bubbles: true })); }
    L.d.getElementById("spUse").click(); leaveAt(L.d); L.d.querySelector('#osheet [data-k="win:0"]').click();
    const formText = t(L.d.getElementById("osheet"));
    L.d.getElementById("oGo").click();
    const checkText = t(L.d.getElementById("osheet")), delRow = [...L.d.querySelectorAll("#osheet .amb-setting")].find((r) => t(r.querySelector(".amb-setting__name")) === "Delivery");   /* the check's rows are the system's settings */
    ok(!FAMILY.test(formText + checkText) && /confirm your order, before you pay/.test(checkText) && t(delRow.querySelector(".amb-setting__value")) === "Set when we confirm it" && /set when we confirm it/.test(formText),
      "the order sheet and its check say confirm where they said acknowledge: the delivery sentence, the line and the form: " + JSON.stringify(t(delRow)));
    [...L.d.querySelectorAll("#osheet button")].find((b) => b.textContent === "Change").click();
    [...L.d.querySelectorAll("#osheet button")].find((b) => b.textContent === "I will collect").click();
    L.d.getElementById("oGo").click();
    L.d.getElementById("oPlace").click();
    await until(() => /Order placed/.test(t(L.d.getElementById("osheet"))));
    const sentText = t(L.d.getElementById("osheet"));
    ok(sentText.startsWith("Order placed") && sentText.includes("We confirm it there, and you pay once it is confirmed.") && !FAMILY.test(sentText),
      "Place answers Order placed, and that we confirm it there: " + JSON.stringify(sentText.slice(0, 120)));
    ok(marks(L.d).length === 0 && marks(S.d).length === 0 && stray(L.d.body).length === 0 && stray(S.d.body).length === 0,
      "and no screen of either page draws a shape word but as a thing's name, nor leaves a mark without its name (see 7): " + JSON.stringify([stray(L.d.body), stray(S.d.body)]));

    /* ---- 4: the banner of each move, off the real wake and the service worker's own builder */
    const shown = [], handlers = {};
    const ctx = { URL, Promise, fetch: async () => ({ ok: false }), setTimeout, clients: {},
      self: { location: { href: "https://x.test/sw.js?u=" + u }, registration: { scope: "https://x.test/", showNotification: (title, o) => { shown.push([title, o.body]); return Promise.resolve(); } },
        addEventListener: (e, f) => { handlers[e] = f; }, skipWaiting() {}, clients: { claim() {} } } };
    vm.runInNewContext(SW.swScript(), ctx);
    const banner = async (wake) => { let p; shown.length = 0; handlers.push({ data: { json: () => wake }, waitUntil: (x) => { p = x; } }); await p; return shown[0]; };
    const oid = "20261010090001-sw01";
    const move = (ev, order) => O.wakes(ev, Object.assign({ id: oid, mode: "collect", total: 100, delivery: 0, paid: 0, moved: 0 }, order || {}), false);
    const asked = {
      "his confirm, paid in advance": [move({ kind: "status", by: "desk", status: "acknowledged" }, { prepay: true }), ["Order confirmed", "Please make your payment now."]],
      "his confirm, on credit": [move({ kind: "status", by: "desk", status: "acknowledged" }), ["Order confirmed", "Please pay now if you can. Payment is due when it is ready to collect or on its way, or when you receive it."]],
      "his decline, no reason": [move({ kind: "status", by: "desk", status: "declined" }), ["Order declined", "Open Salt Counter to see it."]],
      "his decline, with a reason": [move({ kind: "status", by: "desk", status: "declined", note: "Out of stock this week" }), ["Order declined", "Out of stock this week"]],
      "a group order closing": [{ k: "pool-closed", o: oid }, ["Group order closed", "Your order is in. We confirm it next."]],
      "ready to collect": [move({ kind: "status", by: "desk", status: "ready" }), ["Order ready to collect", "Please make your payment now."]],
      "all of it collected": [move({ kind: "handover" }, { moved: 1, qty: 1, mode: "collect" }), ["Order collected", "Payment is due."]]
    };
    const gotB = {};
    for (const [k, [wake]] of Object.entries(asked)) gotB[k] = wake ? await banner(wake) : null;
    ok(Object.entries(asked).every(([k, [, exp]]) => gotB[k] && gotB[k][0] === exp[0] && gotB[k][1] === exp[1]),
      "each move's banner is its one word: Order confirmed (paid in advance and on credit), Order declined (with and without his reason), the group order's We confirm it next: " + JSON.stringify(gotB));
    const every = [];
    for (const k of Object.keys(W.EN).filter((x) => x.startsWith("news.")).map((x) => x.slice(5).split(".")[0]).filter((x, i, a) => a.indexOf(x) === i)) {
      if (!Object.prototype.hasOwnProperty.call(SW.NEWS, k)) continue;
      for (const v of [undefined, "owed", "waiting", "paid"]) { const b = await banner(v ? { k, o: oid, v } : { k, o: oid }); if (b) every.push(b.join(" | ")); }
    }
    ok(every.length > 30 && !every.some((b) => FAMILY.test(b)), "and no banner of any kind or case carries the family: " + every.length + " built, " + JSON.stringify(every.filter((b) => FAMILY.test(b))));

    /* ---- 5: the net, every word the page is served */
    const served = P.landingPage(u, "n7c2", null), keys = Object.keys(W.EN);
    /* the page's markup outside its script and style, and any quoted string in its script that starts with a capital: the record's own state name, lower case, is code */
    const markup = served.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " "), literal = /['"][^'"\n]*(Acknowledg|Not taken|Expected by)[^'"\n]*['"]/.exec(served);
    ok(!FAMILY.test(Object.values(W.EN).join("\n")) && !FAMILY.test(markup) && !literal,
      "no value of the table, no markup the page serves and no quoted string in its script holds acknowledged, Not taken or Expected by: " + JSON.stringify((Object.values(W.EN).join("\n").match(/.{0,30}(acknowledg|not taken|expected by).{0,30}/i) || [""])[0]));
    ok(["st.placed", "st.acknowledged", "st.declined", "ow.placed", "ow.confirmed", "ow.declined", "ow.declinedWhy", "hc.placed", "why.placed", "news.confirmed", "news.confirmed-credit", "news.declined", "sup.by", "sh.sent", "sh.lineSent"]
      .every((k) => keys.includes(k)) && W.EN["st.placed"] === "Placed" && W.EN["st.acknowledged"] === "Confirmed" && W.EN["st.declined"] === "Declined" && W.EN["sh.lineSent"] === "Placed",
      "the keys stay and their values move: S13 13.3 reads the table by key, the record's own state is still acknowledged");

    /* ---- 6: supply */
    tab(S, "prices");
    const panes = [...S.d.querySelectorAll("#pPrices .pane")].map((p) => ({ aria: p.querySelector(".pmark").getAttribute("aria-label"), by: t(p.querySelector("p.sub2")) }));
    ok(panes[0].aria === "Cube, Selling fast" && panes[0].by === "More by 20 Oct" && panes[1].aria === "Droplet, Pre-order" && panes[1].by === "Order now, handed over when the next lot lands" && panes[2].aria === "Lozenge, Available" && panes[2].by === "" && !/Expected by/.test(priceText),
      "yellow with a day reads More by 20 Oct, red with none reads its pre-order line (17 Dec 2026), green with one reads nothing under the mark, and it never reads Expected by: " + JSON.stringify(panes));

    /* ---- 7: a shape word is drawn only as a thing's name, and the reader is told it once */
    const nameP = marks(S.d), nameL = marks(L.d);
    /* a heading is its mark thumb and its light's chip, the light being words of the light and no shape word */
    const headText = (h) => { const c = h.cloneNode(true); c.querySelectorAll(".amb-chip, .amb-thumb--element").forEach((x) => x.remove()); return drawnText(c).trim(); };   /* an element's lines are its mark */
    const heads = [...S.d.querySelectorAll("#pPrices h2.pmark")].map((h) => [(h.getAttribute("aria-label") || "").split(",")[0], headText(h)]);
    /* the things named on Home, Prices and Your orders: the check is of nothing if a screen loses its names */
    const named = ["pHome", "pPrices", "pOrder"].map((id) => S.d.getElementById(id).querySelectorAll("[data-named]").length);
    const faults = [stray(S.d.body).concat(stray(L.d.body)), misnamed(S.d).concat(misnamed(L.d)), twice(S.d).concat(twice(L.d)), nameP.length + nameL.length];
    ok(named.every((n, i) => n >= [11, 4, 10][i]) && seen.marks >= 22 && JSON.stringify(faults) === "[[],[],[],0]"
      && heads.length === 4 && heads.every(([a, b]) => SHAPES.includes(b) && SAID(a) && (a === b || a.startsWith(b + " "))) && heads.some(([a, b]) => a !== b),
      "across Prices, Home, Your orders, each order's screen and the order sheet a shape word is drawn only as a thing's name, told to a reader once, every mark is named, and a heading is its mark and its shape, a variant's name told after it and never drawn (27 Dec 2026): " + JSON.stringify({ named, marks: seen.marks, faults, heads }));
    const checkL = await open({ orders: [] });
    tab(checkL, "order"); await until(() => checkL.d.getElementById("oNew"));
    /* plan version 8: the sheet lists the lines Order made, each its mark and its size; the form holds the line of one tap, the check one a book of the basket */
    await startAt(checkL.d);
    const legsAll = [...checkL.d.querySelectorAll("#osheet [data-sheet-lines] .amb-row")].filter((f) => f.querySelector(".amb-thumb--mark, .amb-thumb--element"));
    /* a line's title: what a reader is told, what is drawn, and whether a second hidden shape word stands beside it */
    const line = (f) => { const ti = f.querySelector(".amb-row__title"); return [t(ti), ti.querySelector("[data-named]") ? shown1(ti).trim() : "", !!f.querySelector(".amb-row__text > .amb-vh")]; };
    const TITLE = new RegExp("^(" + SHAPES.join("|") + "), \\d+(\\.\\d+)? units?$");
    const lineOk = ([said, drawn, extra]) => !extra && TITLE.test(drawn) && (said === drawn || VARS.some((v) => said === drawn.replace(",", " " + v + ",")));
    const legs = legsAll.map(line);
    checkL.d.querySelector('#osheet [data-k="close"]').click();
    /* plan version 9: the size started is the basket's line; it is taken out before the basket is built */
    for (const x of [...checkL.d.querySelectorAll("#pPrices [data-bkout]")]) x.click();
    for (const pn of [...checkL.d.querySelectorAll("#pPrices .pane")].filter((x) => x.querySelector(".szrow"))) {
      const sh = (pn.querySelector("h2.pmark").getAttribute("aria-label") || "").split(",")[0];
      await basketAdd(checkL, sh, pn.querySelector(".szrow").getAttribute("data-q"));
    }
    await toSheet(checkL);
    const lines = [...checkL.d.querySelectorAll("#osheet .amb-list .amb-row")].map(line);
    ok(legs.length === 1 && legs.every(lineOk) && lines.length >= 4 && lines.every(lineOk) && lines.some(([said, drawn]) => said !== drawn)
      && marks(checkL.d).length === 0 && stray(checkL.d.body).length === 0 && twice(checkL.d).length === 0,
      "the order sheet titles each line by its shape and size, in the line of the form and in each line of the check, told once, a variant's name told after the shape and never drawn (27 Dec 2026): " + JSON.stringify({ legs, lines }));

    /* 7b: a sheet of two books whose list moved at Place: each line that moved leads with its mark, named by its shape for the reader only */
    const list2 = (digest, oil10) => ({ at: new Date().toISOString(), digest, week: { monday: "2026-10-05", label: "5 to 11 Oct 2026" }, soon: [],
      products: [{ product: "salt", unit: "unit", basis: "tier", tier: "Gold", sizes: [{ q: 1, price: 100 }, { q: 2, price: 190 }] },
        { product: "oil", unit: "unit", basis: "fixed", sizes: [{ q: 5, price: 50 }, { q: 10, price: oil10 }] }] });
    const sealed2 = async (l) => Object.assign({ at: l.at, week: l.week.monday, digest: l.digest }, await C.encryptWith(ck, JSON.stringify(l)));
    const body2 = Object.assign({}, body, { prices: await sealed2(list2("d1", 95)) });
    const moved2 = { status: 409, j: { ok: false, error: "prices moved", code: "pricesMoved", prices: await sealed2(list2("d2", 99)) } };
    const M = await open({ open: body2, post: async () => ({ ok: false, status: moved2.status, json: async () => moved2.j }) });
    tab(M, "order"); await until(() => M.d.getElementById("oNew"));
    await basketAdd(M, "salt", 2); await basketAdd(M, "oil", 10); await toSheet(M);
    /* a new sheet waits for its way */
    const way0 = M.d.querySelector('#osheet [data-k="mode:0"]'); if (way0) way0.click();
    if (M.d.getElementById("oGo")) M.d.getElementById("oGo").click();
    M.d.getElementById("oPlace").click();
    await until(() => M.d.querySelector("#osheet .amb-notice--warn"));
    const mv = M.d.querySelector("#osheet .amb-notice--warn"), mvBody = mv && mv.lastElementChild, mvKid = mvBody && mvBody.firstElementChild, mvNext = mvKid && mvKid.nextElementSibling;
    ok(!!mv && /Now 99\.00 \(was 95\.00\)/.test(t(mv)) && !!mvKid && mvKid.classList.contains("psym") && !!mvNext && mvNext.classList.contains("sr") && t(mvNext) === "Droplet"
      && shapesDrawn(mv).length === 0 && marks(M.d).length === 0,
      "a line of the check whose price moved at Place leads with its mark, named by its shape for the reader and drawn with no shape word: " + JSON.stringify(mv && drawnText(mv)));

    /* ---- 7b: a mark in a sentence the page words again (markHtml: the pay sheet's note, its lines) stands before its name, written once and so read once
       (his yes of 27 Dec 2026; Home no longer calls markHtml, so the check drives the pay sheet, which does) */
    const PY = await open({ orders: [R] }); tab(PY, "order");
    await until(() => PY.d.querySelector('#pOrder [data-row="' + R.id + '"]')); PY.d.querySelector('#pOrder [data-row="' + R.id + '"]').click();
    await until(() => PY.d.querySelector("#pOrder .amb-foot button")); PY.d.querySelector("#pOrder .amb-foot button").click();
    /* a variant's mark (rice's, here) carries its word and number drawn about it, hidden from a reader, and its name says the shape, the variant after it
       for a reader alone: each mark's name is the next [data-named], past a subscript */
    const nameOf = (m) => { let n = m.nextElementSibling; while (n && n.matches("sub.pvs")) n = n.nextElementSibling; return n && n.matches("[data-named]") ? n : null; };
    const pmk = [...PY.d.querySelectorAll("#paySheet .psym")], names = pmk.map(nameOf).filter(Boolean), doubled = names.filter((n) => [...n.parentElement.children].some((x) => x.matches(".sr, .pshape")));
    ok(names.length > 0 && names.length === pmk.length && doubled.length === 0 && names.every((x) => SHAPES.includes(t(x).split(" ")[0])),
      "a mark in a sentence on the pay sheet stands before its shape's name, written once with no second telling for a reader: " + JSON.stringify([names.map((x) => t(x)), pmk.length, doubled.length]));
    /* ---- 8: the tile's caption is the size alone */
    /* the list's rows are the system's Row (no tile); the size under the mark stands in the open order's band */
    await screen(A);
    const tile = S.d.querySelector('#pOrder .oscreen[data-order="' + A.id + '"] [data-part="head"] .mtile');
    const capOf = (tl) => t(tl.querySelector(".mq")), srOf = (tl) => t(tl.querySelector(".sr"));
    const tiles = [...S.d.querySelectorAll(".mtile")];
    ok(!!tile && capOf(tile) === "2.5 units" && srOf(tile) === "Cube 2.5 units" && tile.querySelector(".mq").getAttribute("aria-hidden") === "true" && !tile.querySelector(".mq .nb")
      && tiles.length >= 1 && tiles.every((tl) => srOf(tl) === SHAPES.find((s) => srOf(tl).startsWith(s + " ")) + " " + capOf(tl)),
      "a tile's caption is the size in words, 2.5 units, with no shape word, and a reader hears the shape and the size once; on every tile the reader's name is the shape, then the caption: " + JSON.stringify([capOf(tile), srOf(tile)]));
    const sv = new JSDOM("<body>" + P.mtileSvg("salt", "2.5 units") + P.mtileSvg("tin", "1 unit") + "</body>").window.document;
    const [t1, t2] = [...sv.querySelectorAll(".mtile")];
    ok(!!t1 && !!t2 && capOf(t1) === "2.5 units" && srOf(t1) === "Cube 2.5 units" && capOf(t2) === "1 unit" && srOf(t2) === "Ring 1 unit" && t1.querySelector(".mq").getAttribute("aria-hidden") === "true"
      && t1.querySelectorAll("svg.psym").length === 1 && !t1.querySelector("svg text") && shapesDrawn(sv.body).length === 0,
      "the statement's server markup draws the same caption, the size alone, the Ring's name for a book with no mark, and draws no letter in the cube: " + JSON.stringify([capOf(t1), capOf(t2)]));
    const served8 = P.landingPage(u, "n7c4", null), css8 = (served8.match(/<style[^>]*>[\s\S]*?<\/style>/) || [""])[0];
    ok(/\.mtile\s*\{/.test(css8) && !/\.pshape|\.mq \.nb|max-width:11ch/.test(css8), "and the page carries no rule for a shape word, nor for the caption's comma break");   /* the site layer writes .mtile { with a space, as the generator formats it */
    /* a guest's board went with the links, so no board is read here */

    /* ---- 9: no shape word is a product's, wherever the reader is told it */
    /* the signed-in screens: the door and Account say the app's own name, Salt Counter, the one name the site may write */
    const screens = (d) => ["pHome", "pPrices", "pOrder", "pCard", "osheet", "ynSheet", "paySheet"].map((id) => d.getElementById(id)).filter(Boolean).map(words).join(" ");
    const bits9 = { page: screens(S.d), placed: screens(L.d), sheet: screens(checkL.d), tiles: t(sv.body) }, everyText = Object.values(bits9).join(" ");
    const where9 = Object.entries(bits9).filter(([, v]) => SO.wordsIn(v, PRODUCTS).length).map(([k, v]) => [k, (v.match(/.{0,30}\b(salt|oil|candy|rice|gas|flour)\b.{0,30}/i) || [""])[0]]);
    ok(SO.wordsIn(everyText, PRODUCTS).length === 0 && !SHAPES.some((s) => SO.wordsIn(s, PRODUCTS).length) && !PRODUCTS.some((w) => new RegExp("(^|[^a-z])" + w, "i").test(SHAPES.join(" "))) && SHAPES.length === 7,   /* six books and the Ring */
      "no product word and no level word in the captions, headings and lines of any screen, what the reader is told included, and none among the six shape words: " + JSON.stringify(where9));

    /* ---- 10: his words, through the Worker's lock */
    const newWords = ["Placed", "Confirmed", "Declined", "Waiting for us to confirm", "Order confirmed", "Order declined", "More by 20 Oct", "We could not take this order."]
      .concat(SHAPES, ["st.placed", "st.acknowledged", "st.declined", "ow.placed", "ow.confirmed", "ow.declined", "ow.declinedWhy", "hc.placed", "why.placed", "news.confirmed", "news.declined", "sup.by"].map((k) => W.EN[k]));
    const bad = newWords.filter((x) => SO.siteWords(x) !== "" || SO.wordsIn(x, PRODUCTS).length);
    ok(bad.length === 0 && newWords.length > 20, "every new word, and his answers and reasons made of them, pass siteWords on the Worker: " + JSON.stringify(bad));
    ok(SO.siteWords("you are Gold") !== "" && SO.siteWords("Placed at CX7-LUM") !== "" && SO.wordsIn("Confirmed: your oil", PRODUCTS).length > 0,
      "and the Worker's lock still refuses a level and a code, and finds a product's word beside them, so the pass above is not a lock that opened");

    /* ---- 11: what the order's card says they see */
    const told = ["placed", "acknowledged", "declined"].map((s) => SO.toldOf({ status: s, history: [{ status: s, by: "desk" }] }));
    ok(JSON.stringify(told) === JSON.stringify(["They see Placed: Waiting for us to confirm.", "They see Confirmed.", "They see Declined: We could not take this order."]) && !FAMILY.test(Object.values(SO.CUSTOMER_SEES).flat().join(" ")),
      "the card tells him what they see in the page's own words: " + JSON.stringify(told));


    /* ---- 12: the practice accounts */
    const all = TF.buildAll(new Date()), fixOrders = Object.values(all).flatMap((f) => f.orders);
    const FX = await open({ orders: fixOrders.slice(0, 40) });
    tab(FX, "order");
    const fxChips = [...FX.d.querySelectorAll("#pOrder [data-row] .amb-row__sub")].map((s) => t(s.querySelector(":scope > span > span")));
    const fxStates = new Set(fixOrders.map((o) => o.status));
    const KNOWN = new Set(["Placed", "Confirmed", "Ready to collect", "Ready to deliver", "Collected", "Delivered", "Part collected", "Part delivered", "Complete", "Declined", "Cancelled by us", "Cancelled by you"]);
    ok(["placed", "acknowledged", "ready", "done", "declined", "cancelled"].every((s) => fxStates.has(s)) && fxChips.length > 5 && fxChips.every((c) => KNOWN.has(c)) && fxChips.includes("Placed") && fxChips.includes("Confirmed")
      && !TF.FEATURES.some(([n]) => /acknowledg|not taken/i.test(n)) && TF.missing(all).length === 0,
      "the practice accounts' orders read in the new words on the page, every state of them is held, and no feature name carries the old: " + JSON.stringify([...new Set(fxChips)]));
  } finally { for (const w of wins) { try { w.close(); } catch (e) { /* jsdom */ } } }
}
