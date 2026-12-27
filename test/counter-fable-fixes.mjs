/* test/counter-fable-fixes.mjs: THE COUNTER'S FIXES FROM FABLE'S DESIGN REVIEW. Home's Pay stands under its figure at every width and what is not to pay, to do, to order or
 * to ask is under More in one column and beside it in two (27 Dec 2026), Home stands in a place so Ambient's ground follows it, nothing floats over it, Home's two stacks stand one measure in one
 * column, Account says Messages with us once and "nothing yet" only of an account with nothing owed and nothing ordered, This device is one group with Sign out last, no hero of the
 * Counter carries a bare clock, no text of the site's own layer is under 12px, and the open order's foot is its last part with the message box before it.
 * The geometry (the box clear of the Pay at the end of the scroll, the last row clear of the dock, one left and right edge on Home at 860) is measured in Chromium and
 * recorded in the report; jsdom reads the markup and the cascade here. Each check below is proved red by its own mutation (test/counter-fable-fixes.mutations.json, run with
 * tools/section.mjs). Every code, name and password is invented. */
import { webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";

export async function run({ ok }) {
  const P = await import("../stmt/page.js");
  const C = await import("../tools/stmt-crypto.mjs");
  const W = await import("../stmt/words.js");
  const { SITE_CSS } = await import("../stmt/statement-css.js");
  const { JSDOM } = await import("jsdom");
  const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
  const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return !!f(); };
  const NOW = Date.UTC(2026, 10, 17, 4, 0, 0);
  const iso = (m) => new Date(NOW - m * 60e3).toISOString();
  const answer = (status, j) => ({ ok: status < 300, status, json: async () => j });
  const ord = (id, x) => Object.assign({ id, product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, paid: 0, moved: 0, mode: "collect", status: "placed",
    at: iso(300), history: [{ at: iso(300), status: "placed", by: "customer" }], msgs: [] }, x);
  const READY = ord("20261114090003-aa03", { qty: 2.5, unit: 38, total: 95, paid: 40, status: "ready", at: iso(1500), mode: "deliver", delivery: 10, place: "Taman Example",
    history: [{ at: iso(1500), status: "placed", by: "customer" }, { at: iso(1000), status: "acknowledged", by: "desk" }, { at: iso(600), status: "ready", by: "desk" }],
    payments: [{ at: iso(500), amount: 40, method: "transfer" }] });
  const PLACED = ord("20261117060009-aa09", { at: iso(200), history: [{ at: iso(200), status: "placed", by: "customer" }] });   /* the newest, so the one at Ready is Coming up's and More holds something */
  const u = "abcd-efgh", pass = "fixture-pass-17n", ck = await C.contentKey("test-secret", u);
  const prices = { at: new Date().toISOString(), week: { monday: "2026-11-16", label: "16 to 22 Nov 2026" }, soon: [], products: ["salt"].map((p) =>
    ({ product: p, unit: "unit", basis: "yours", rate: 10, orders: 1, sizes: [{ q: 1, price: 10 }] })) };
  const opened = { ok: true, assoc: false, wrap: await C.wrapKey(pass, ck), session: "sess-17n-abcdefghij", env: await C.encryptWith(ck, JSON.stringify({ statements: [] })),
    prices: await C.encryptWith(ck, JSON.stringify(prices)) };
  const wins = [];
  const open = async ({ orders, width }) => {
    const dom = new JSDOM(P.landingPage(u, "n17", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
      try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
      const NativeDate = win.Date;
      win.Date = class extends NativeDate {
        constructor(...args) { super(...(args.length ? args : [NOW])); }
        static now() { return NOW; }
      };
      Object.defineProperty(win, "innerWidth", { value: width, configurable: true, writable: true });
      win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
      win.fetch = async (path, init) => {
        const p = String(path), m = (init && init.method) || "GET";
        if (p === "/open" || p === "/account") return answer(200, opened);
        if (p === "/orders" && m === "GET") return answer(200, { ok: true, orders: JSON.parse(JSON.stringify(orders)), claims: [] });
        return answer(404, { ok: false });
      };
    } });
    wins.push(dom.window);
    const w = dom.window, d = w.document;
    d.getElementById("un").value = u; d.getElementById("pw").value = pass;
    d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
    await until(() => d.querySelector("#pPrices .pmark") || d.getElementById("hAgain").childNodes.length);
    await new Promise((r) => setTimeout(r, 120));
    return { w, d };
  };
  const tab = (pg, n) => pg.d.querySelector('button[data-t="' + n + '"]').click();

  try {
    /* ---- 6 and 7: Home's Pay stands under its figure at every width; what is not to pay, to do, to order or to ask is under More in one column and in the second from two; Home stands in a
       place (his yes of 27 Dec 2026: the foot, the bar over the tabs and the ways' two rows are gone) */
    const narrow = await open({ orders: [READY, PLACED], width: 390 });
    await until(() => !!narrow.d.getElementById("payNow"));
    const stacks = (pg) => [...pg.d.querySelectorAll("#pHome > .amb-stack")], ids = (e) => [...e.children].map((c) => c.id).join(" ");
    const LEAD = "today payHead hNeeds hAgain hThread", SIX = "hComing hRate hSupply hPool hReward hYear";
    const at4 = (pg) => { const s = stacks(pg), m = pg.d.getElementById("hMore"), p = pg.d.getElementById("payNow"); return { n: s.length, one: ids(s[0]), two: ids(s[1]), more: !m.hidden, open: m.open, body: ids(pg.d.getElementById("hMoreBody")),
      pay: !!p && p.parentNode.id === "payHead" && p.previousElementSibling.contains(pg.d.querySelector("#payHead p.payline")), pays: pg.d.querySelectorAll("#payNow").length, dock: [...pg.d.querySelector("#tabs .amb-dock").children].map((e) => e.tagName).join() }; };
    const isOne = (x) => x.n === 2 && x.one === LEAD && x.two === "hMore" && x.more && !x.open && x.body === SIX && x.pay && x.pays === 1 && x.dock === "NAV";
    const isTwo = (x) => x.n === 2 && x.one === LEAD && x.two === "hMore " + SIX && !x.more && x.body === "" && x.pay && x.pays === 1 && x.dock === "NAV";
    const nA = at4(narrow);
    ok(isOne(nA), "in one column Home is what to pay with its Pay, what needs them, ordering and messages, then More, shut, holding the rest in order, and nothing stands over the tabs: " + JSON.stringify(nA));
    const wide = await open({ orders: [READY, PLACED], width: 1280 });
    await until(() => !!wide.d.getElementById("payNow"));
    const wA = at4(wide);
    ok(isTwo(wA), "from two columns the same lead stands in the first and the rest in the second with no More to open, the Pay still under its figure: " + JSON.stringify(wA));
    const size = (pg, wd, h) => { pg.w.innerWidth = wd; pg.w.innerHeight = h; pg.w.dispatchEvent(new pg.w.Event("resize")); return at4(pg); };
    const down = size(wide, 390, 844), tablet = size(wide, 768, 1024), flat = size(wide, 844, 390), up = size(wide, 1280, 768);
    ok(isOne(down) && isTwo(tablet) && isOne(flat) && isTwo(up),
      "and a window resized moves the rest in and out of More, in both directions and in order: one column on a phone and on a phone on its side, two on a tablet and wider: " + JSON.stringify([down.two, tablet.two, flat.two, up.two]));
    const place = narrow.d.getElementById("pHome").parentNode;
    ok(place.classList.contains("amb-place") && place.children.length === 1 && place.parentNode.classList.contains("amb-screen"),
      "Home's split stands in a place of its own, straight in the screen, so Ambient's ground under the dock follows it");

    /* ---- 9: one measure in one column, and a list takes the stack's edge */
    ok(!/#pHome > \.amb-stack \{[^}]*max-width/.test(SITE_CSS) && /@media \(min-height: 640px\) and \(min-width: 720px\) and \(max-width: 959[.]98px\) \{ #pHome \{ display: grid; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/.test(SITE_CSS),
      "Home stands on its title's own edge in one column, and an upright tablet has its two columns (26 Dec 2026)");
    ok(!/#pHome > \.amb-stack:not\(:has\(\*\)\)/.test(SITE_CSS) && /max-width: 959[.]98px\) \{ #pHome \{[^}]*\} #pHome > \.amb-stack \+ \.amb-stack \{ margin-block-start: 0; \} \}/.test(SITE_CSS) && /#pHome \.amb-section \{ padding-inline: 0; \}/.test(SITE_CSS),
      "and no stack of Home is ever empty, so no rule hides one; beside each other the two start level, and a heading takes the stack's edge as its list does");
    ok(/#pHome \.amb-stack \.amb-list \{ margin-inline: 0; max-width: none; \}/.test(SITE_CSS), "and a list inside one of Home's boxes takes the stack's edge, not a second inset");

    /* ---- 12: Account says Messages with us once, and nothing yet only of an account with nothing owed and nothing ordered */
    tab(narrow, "stmt"); await new Promise((r) => setTimeout(r, 200));
    const gone = place.hidden; tab(narrow, "home"); const back2 = !place.hidden; tab(narrow, "stmt");
    ok(gone && back2 && [...narrow.d.querySelectorAll("#tabs > .amb-screen > .amb-place:not([hidden])")].length === 0, "Home's place is hidden with Home, so the shown place is always the one that is open");
    const nm = W.EN["th.row"], names = [...narrow.d.querySelectorAll("#pStmt .amb-setting__name, #pStmt .amb-row__title")].map(t).filter((x) => x === nm);
    ok(names.length === 1 && narrow.d.querySelectorAll('#pStmt [data-glance="thread"]').length === 1 && narrow.d.querySelectorAll("#pStmt [data-thread]").length === 0 && !narrow.d.getElementById("aThread"),
      "Account says " + JSON.stringify(nm) + " once, as the glance's row, and draws no second row for the thread: " + names.length);
    ok(!t(narrow.d.getElementById("out")).includes(W.EN["acct.nothing"]), "an account with an order on it never says there is nothing on it");
    const empty = await open({ orders: [], width: 390 });
    tab(empty, "stmt"); await new Promise((r) => setTimeout(r, 200));
    ok(t(empty.d.getElementById("out")).includes(W.EN["acct.nothing"]), "and one with nothing owed and nothing ordered says so, once: " + JSON.stringify(t(empty.d.getElementById("out"))));

    /* ---- 21: This device is one group, one list: the settings, the other devices and the ways in, Sign out last as the danger action */
    await until(() => [...narrow.d.querySelectorAll("#devRows button")].some((b) => /^Sign in another device/.test(t(b))));
    const grp = narrow.d.querySelector("#thisDevice > .amb-settings"), rows = [...narrow.d.querySelectorAll("#devRows > li")], lock = narrow.d.getElementById("lock");
    ok(!!grp && grp.querySelectorAll("ul").length === 1 && grp.querySelector("ul") === narrow.d.getElementById("devRows") && rows.length >= 3
      && /^Theme/.test(t(rows[0])) && /^Notifications/.test(t(rows[1])) && rows.some((r) => /^Sign in another device/.test(t(r))) && rows[rows.length - 1].contains(lock) && lock.classList.contains("amb-action--danger") && lock.closest("li") === rows[rows.length - 1],
      "This device is one group of one list: the theme chosen (27 Dec 2026) and Notifications first, the other devices and the ways in, and Sign out last as the danger action: " + JSON.stringify(rows.map((r) => t(r).slice(0, 24))));
    ok(narrow.d.querySelectorAll("#devSlot button, #devSlot li").length === 0, "and nothing loose stands under it: the line under the group is the only thing in the slot");

    /* ---- 22 (B): THEIR LATEST OPEN ORDER STANDS IN THE PAGE (his yes of 27 Dec 2026; it was a bar over the tabs that covered the page), only while nothing waits on them: its size, how far it
       has come in words, and no bare time; the newest one, a tap opening it */
    const NEW = ord("20261117090004-aa04", { at: iso(1), history: [{ at: iso(1), status: "placed", by: "customer" }] });
    const OLD = ord("20261110090005-aa05", { at: iso(4320), history: [{ at: iso(4320), status: "placed", by: "customer" }] });
    const leadOf = async (list) => { const w = await open({ orders: list }); await until(() => w.d.querySelector("#hNeeds [data-row]")); const n = w.d.getElementById("hNeeds"), rs = [...n.querySelectorAll("[data-row]")];
      return { w, rows: rs.map((r) => r.getAttribute("data-row")), head: t(n.querySelector("h2")), says: rs.map((r) => t(r.querySelector(".amb-row__title")) + "|" + t(r.querySelector(".amb-row__sub"))), coming: [...w.d.querySelectorAll("#hComing [data-row]")].map((r) => r.getAttribute("data-row")), mini: w.d.querySelectorAll(".amb-mini").length }; };
    const COLLECT = ord("20261112090006-aa06", { at: iso(3000), paid: 100, status: "ready", history: [{ at: iso(3000), status: "placed", by: "customer" }, { at: iso(600), status: "ready", by: "desk" }] });
    const free = await leadOf([OLD, NEW]), busy = await leadOf([OLD, NEW, COLLECT]);
    ok(free.rows.join() === NEW.id && free.head === W.EN["hl.h"] && free.says[0] === "Cube, 1 unit|Placed, waiting for us to confirm" && free.coming.join() === OLD.id && free.mini === 0
      && busy.rows.join() === COLLECT.id && busy.head === W.EN["x.needs"] && busy.coming.length === 2 && busy.mini === 0,
      "with nothing waiting on them the newest open order stands on Home with its state, and Coming up holds the others; with something waiting on them that stands there instead and both are in Coming up; no bar floats over the tabs either way: "
      + JSON.stringify([free, busy].map(({ w, ...x }) => x)));
    free.w.d.querySelector("#hNeeds [data-row]").click();
    ok(await until(() => { const s = free.w.d.querySelector("#pOrder .oscreen"); return !!s && s.getAttribute("data-order") === NEW.id && !free.w.d.getElementById("pOrder").hidden; }), "and a tap on it opens that order");

    /* ---- 23 (C): a mini bar's room is reserved only while one shows. Ambient does it, so the
       check pins Ambient's carried rule and that the site layer holds no override of the bleed or the mini bar's room */
    const { AMB_CSS } = await import("../stmt/statement-css.js");
    ok(AMB_CSS.includes(".amb-shell:has(> .amb-dock > .amb-mini:not([hidden])) { --amb-foot-mini: calc(var(--amb-mini-h) + var(--amb-peek)); }")
      && AMB_CSS.includes(".amb-shell { --amb-foot-mini: 0px;") && !/--amb-bleed\s*:|--amb-foot-mini\s*:/.test(SITE_CSS),
      "an open order's screen and foot reserve no bleed room for a mini bar that is not shown");

    /* ---- 18: no hero of the Counter carries a bare clock */
    ok(narrow.d.querySelectorAll("#tabs header.amb-hero").length === 1 && narrow.d.querySelectorAll("#tabs .amb-hero__time, #tabs [data-clock]").length === 0,
      "the Counter's hero carries no bare clock: the time is not drawn there");
    const own = new JSDOM(P.landingPage("", "n17b", { master: "", accounts: [] })).window.document;
    /* Salt Admin's clock is the time of each place's status row, after its live line; a hero holds the title alone */
    ok(own.querySelectorAll('.amb-head > .amb-status > .amb-status__live + .amb-status__time[data-clock]').length >= 5 && own.querySelectorAll('.amb-hero__time').length === 0
      /* each hero's kicker carries the time too, after its live word */
      && own.querySelectorAll('header.amb-hero > p.amb-hero__kicker > [data-kicklive] + [data-clock]').length >= 5,
      "Salt Admin's places keep theirs, in the status row beside the live line and in the hero's kicker, and no hero holds a time line");

    /* ---- 4: the open order's Pay is its one foot and its last part; the message box stands in the flow before it */
    tab(narrow, "order"); await until(() => narrow.d.querySelector('#pOrder [data-row="' + READY.id + '"]'));
    narrow.d.querySelector('#pOrder [data-row="' + READY.id + '"]').click();
    await until(() => narrow.d.querySelector(".oscreen[data-order]"));
    const sc = narrow.d.querySelector(".oscreen[data-order]"), kids = [...sc.children], fts = kids.filter((k) => k.classList.contains("amb-foot")), comp = sc.querySelector(".amb-compose");
    ok(fts.length === 1 && kids[kids.length - 1] === fts[0] && !!fts[0].querySelector("button") && !!comp && !fts[0].contains(comp) && !!comp.closest('[data-part="say"]')
      && kids.indexOf(comp.closest('[data-part="say"]')) < kids.indexOf(fts[0]) && !!sc.querySelector('[data-part="thread"] .amb-thread'),
      "the open order's Pay is its one foot and its last part, and the message box stands in the flow, after the thread and before the foot");

    /* ---- 17: Prices by size, Details and What happened are Ambient's fold (0.7.12): details, a head of title and chevron, a body, in a stack, none in a settings group or another fold, no More stand-in */
    const isFold = (f) => !!f && f.matches("details.amb-disclose.amb-disclose--fold") && !!f.querySelector(":scope > summary.amb-disclose__head > .amb-disclose__title:is(h2,h3,h4)")
      && !!f.querySelector(":scope > summary.amb-disclose__head > svg.amb-disclose__mark") && f.querySelectorAll(":scope > .amb-disclose__body").length === 1
      && !f.closest(".amb-settings") && !f.parentNode.closest(".amb-disclose") && f.parentNode.classList.contains("amb-stack") && !f.classList.contains("amb-stack") && !f.querySelector("summary button, summary a, summary input");
    const det = sc.querySelector('[data-part="details"]'), hst = sc.querySelector('[data-part="hist"] > details');
    ok(isFold(det) && isFold(hst) && !det.open && !hst.open && !sc.querySelector(".amb-more") && det.querySelectorAll(".amb-disclose__body p.amb-disclose__text").length >= 3
      && hst.querySelectorAll(".amb-disclose__body p[data-hist]").length >= 1,
      "Details and What happened are Ambient's fold in the record's stack, shut, their body words: no More stand-in remains");
    tab(narrow, "prices"); await until(() => narrow.d.querySelector("#pPrices .sfold"));
    const sf = narrow.d.querySelector("#pPrices .pane > details.sfold");
    ok(!!sf && sf.matches("details.amb-disclose.amb-disclose--fold") && !!sf.querySelector(":scope > summary.amb-disclose__head > h3.amb-disclose__title") && !!sf.querySelector(":scope > summary > svg.amb-disclose__mark")
      && sf.querySelectorAll(":scope > .amb-disclose__body > ul.amb-list.amb-list--ruled.amb-list--full > li > button.amb-row[data-q]").length >= 1 && !sf.closest(".amb-settings") && !narrow.d.querySelector("#pPrices .amb-more"),
      "Prices by size is Ambient's fold, its body a ruled list of the sizes to tap, and no More stand-in stands in Shop");

    /* ---- 19: no text of the site's own layer is set under 12px */
    const css = readFileSync(new URL("../design/site.css", import.meta.url), "utf8"), small = [];
    for (const m of css.matchAll(/font-size:\s*([0-9.]+)(px|rem|em)/g)) { const px = m[2] === "px" ? +m[1] : +m[1] * 16; if (px < 12) small.push(m[0]); }
    ok(small.length === 0, "no text of the site layer is set under 12px: " + JSON.stringify(small));
  } finally { wins.forEach((w) => { try { w.close(); } catch (e) { /* closed */ } }); }
}
