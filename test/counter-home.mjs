/* test/counter-home.mjs: HOME'S LATEST OPEN ORDER, WHERE HOME'S PARTS STAND, THE REWARD AND THIS YEAR.
 *
 * With nothing waiting on them, their latest open order stands in Needs you (27 Dec 2026, his yes; it was a bar over the tabs, which covered the page it
 * told of, and the Pay a foot under the stack: both are gone); the rest of Home stands in the second column, or in one column under a fold, More, that
 * names what it holds; the nearest reward, an associate's alone, never a level; This year, off the live statement's own lines. To pay now still leads.
 * Every assertion observes a signed-in page in jsdom, one column by answering the window's width; the geometry itself is measured in a real browser at
 * the render pass. Each was proved red by its own mutation (test/counter-home.mutations.json, run with tools/section.mjs). Every code, name and password
 * here is invented.
 *   1  the latest open order, in Needs you alone and only with nothing waiting on them: its state and why in words, a tap opens it; none when all have ended
 *   2  nothing floats over the tabs
 *   3  one Pay, under its figure, and no foot
 *   4  the reward: the nearest across the books, its meter and the card's words, a tap to Rewards; never a level; nobody else's
 *   5  This year: the orders and each mark's units off this year's lines, a cancelled line not counted, a bar each month; no month words
 *   6  where the parts stand: two columns from 720px with the height, always from 960px; else under More, which names what it holds, and a poll leaves alone */
import { webcrypto } from "node:crypto";

const BUILD = "b".repeat(16);

export async function run({ ok, pageWork }) {
  const P = await import("../stmt/page.js");
  const C = await import("../tools/stmt-crypto.mjs");
  const W = await import("../stmt/words.js");
  const SO = await import("../src/orders.js");
  const { JSDOM } = await import("jsdom");
  const t = (e) => { if (!e) return ""; const c = e.cloneNode(true); c.querySelectorAll("svg").forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, " ").trim(); };
  const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return f(); };
  const klNow = new Date(Date.now() + 8 * 3600e3), Y = String(klNow.getUTCFullYear()), MM = ("0" + (klNow.getUTCMonth() + 1)).slice(-2);
  const kl = (n) => new Date(Date.now() + 8 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
  const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
  /* a line of the live statement, as tools/make_statements.mjs writes one (a row of the system's Table) */
  const line = (m, product, said, extra = "") => '<tr' + (extra ? ' class="is-off"' : "") + ' data-m="' + m + '" data-b="' + (product === "oil" ? 1 : 0) + '"><td data-label="Date">1 Jan</td>'
    + '<td data-label="Quantity"><span class="stm-cell"><span class="stm-q"><span class="stm-size">' + said + '</span></span></span></td><td data-label="Amount" class="is-num"><span class="stm-cell"><span class="stm-fig">10.00</span></span></td>'
    + '<td data-label="Status"><span class="stm-cell"><span class="amb-chip amb-chip--pos">settled</span></span></td></tr>';
  const liveBody = '<h2 class="amb-section">Statement of account</h2><table class="amb-table amb-table--stack" data-lines="orders"><tbody>'
    + line(Y + "-01", "salt", "2.5 units") + line(Y + "-" + MM, "salt", "1 unit") + line(Y + "-" + MM, "oil", "3 units")
    + line(Y + "-" + MM, "salt", "4 units", " is-off") + line(String(+Y - 1) + "-12", "salt", "7 units") + "</tbody></table>"
    + '<h3 class="amb-section">Refunds</h3><table class="amb-table amb-table--stack"><tbody><tr data-m="' + Y + "-" + MM + '">'
    + '<td data-label="Date">1 Jan</td><td data-label="Reason">Overpayment returned to you</td></tr></tbody></table>';
  const card = { products: [
    { product: "salt", unit: "unit", summary: {}, lines: [], reward: { earned: 42.5, taken: 20, left: 22.5, next: 0.4, held: false } },
    { product: "oil", unit: "unit", summary: {}, lines: [], reward: { earned: 1, taken: 0, left: 1, next: 0.25, held: false } },
    { product: "rice", unit: "unit", summary: {}, lines: [], reward: null }] };
  const ord = (id, status, at, extra = {}) => Object.assign({ id, status, at, product: "salt", qty: 2, unit: "unit", total: 20, delivery: 0, paid: 0, moved: 0, mode: "collect",
    history: [{ at, status: "placed", by: "customer" }].concat(status === "placed" ? [] : [{ at: ago(1), status, by: "desk" }]), msgs: [], payments: [] }, extra);
  const wins = [];
  const open = async ({ orders = [], assoc = false, withCard = false, toPay = 0, statement = liveBody }) => {
    const u = "abcd-efgh", pass = "fixture-pass-p9", ck = await C.contentKey("test-secret", u);
    const parts = toPay ? [{ date: kl(-2), since: kl(-1), due: kl(2), late: false, rm: toPay, whole: toPay, product: "salt", qty: 1, got: 1, gotOn: kl(-1), resale: false, goods: toPay, deliv: 0, less: 0, rate: toPay }] : [];
    const pay = { term: 1, hide: 3, lock: 4, window: 60, now: { rm: toPay, due: parts.length ? parts[0].due : null, parts }, overdue: { rm: 0, parts: [] }, coming: { rm: 0, parts: [] } };
    const stamped = { at: ago(1), body: statement, owed: toPay, pay, buildId: BUILD };
    const body = { ok: true, assoc, wrap: await C.wrapKey(pass, ck), session: "sess-p9", liveStatus: "current",
      live: Object.assign({ at: stamped.at, buildId: BUILD }, await C.encryptWith(ck, JSON.stringify(stamped))),
      env: await C.encryptWith(ck, JSON.stringify({ statements: [] })),
      prices: await C.encryptWith(ck, JSON.stringify({ at: new Date().toISOString(), week: { monday: kl(0), label: "This week" },
        products: [{ product: "salt", unit: "unit", basis: "yours", rate: 10, orders: 1, sizes: [{ q: 1, price: 10 }, { q: 2, price: 20 }] }], soon: [] })) };
    if (withCard) body.card = await C.encryptWith(ck, JSON.stringify(card));
    let work;
    /* the poll's timer is captured by its interval and fired by the check, never waited for */
    const polls = [];
    const dom = new JSDOM(P.landingPage(u, "nh9", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
      try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
      win.scrollTo = () => {}; win.open = () => null;
      try { win.localStorage.setItem("salt-look", "tide"); } catch (e) { /* no look Sheet over the page */ }
      const si = win.setInterval.bind(win);
      win.setInterval = (f, ms) => { if (ms === P.POLL_MS) { polls.push(f); return 700 + polls.length; } return si(f, ms); };
      win.fetch = async (path, init) => {
        const p = String(path), m = (init && init.method) || "GET";
        const j = (p === "/open" || p === "/account") ? body : (p === "/orders" && m === "GET") ? { ok: true, orders, claims: [] } : (p === "/links" ? { ok: true, links: [], max: 3 } : null);
        /* each answer a copy of its own, as a server's is: the page never holds the check's list, so a change to it is seen at the next poll alone */
        const copy = JSON.stringify(j || { ok: false });
        return { ok: !!j, status: j ? 200 : 404, json: async () => JSON.parse(copy) };
      };
      work = pageWork(win);
    } });
    wins.push(dom.window);
    const d = dom.window.document;
    d.getElementById("un").value = u; d.getElementById("pw").value = pass;
    d.getElementById("f").dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
    await until(() => !d.getElementById("tabs").hidden && !!d.getElementById("pOrder").textContent);
    await work.quiet();
    return { w: dom.window, d, tick: async () => { for (const f of polls) f(); await work.quiet(); } };
  };
  const ids = (box) => [...box.querySelectorAll("[data-row]")].map((r) => r.getAttribute("data-row")).join(",");
  /* the window's width and height as the page reads them, and the turn that tells it */
  const size = (p, wd, ht = 768) => { Object.defineProperty(p.w, "innerWidth", { value: wd, configurable: true }); Object.defineProperty(p.w, "innerHeight", { value: ht, configurable: true });
    p.w.dispatchEvent(new p.w.Event("resize")); };
  try {
    /* ---- 1: their latest open order, with nothing waiting on them */
    const done = ord("o-done", "done", ago(400)), conf = ord("o-conf", "acknowledged", ago(200)), later = ord("o-later", "acknowledged", ago(100)),
      ready = ord("o-ready", "ready", ago(50), { point: "A2", pointAt: { lat: 3.14786, lng: 101.69369 } }), ended = ord("o-new-end", "cancelled", ago(5));
    const A = await open({ orders: [done, conf, later, ended] });
    const needs = () => A.d.getElementById("hNeeds"), row = needs().querySelector("[data-row]"), head = needs().querySelector("h2");
    const L = { needs: ids(needs()), coming: ids(A.d.getElementById("hComing")), head: head ? [t(head), head.className] : [], title: t(row && row.querySelector(".amb-row__title")),
      sub: t(row && row.querySelector(".amb-row__sub")), chevron: !!(row && row.querySelector(".amb-row__trail svg")), more: needs().querySelectorAll(".amb-row__age, .amb-row__amount, .amb-pace, a").length,
      kind: !!(row && row.querySelector(".amb-thumb--mark.amb-kind-1")) };
    ok(L.needs === "o-later" && L.coming === "o-conf" && L.head.length === 2 && L.head[1] === "amb-vh" && L.title === "Cube, 2 units" && /^Confirmed, /.test(L.sub) && L.chevron && L.more === 0 && L.kind,
      "with nothing waiting on them Needs you holds their newest order still open, ended ones passed over: its mark, shape and size, its state and why, and a chevron alone; Coming up holds the others: " + JSON.stringify(L));
    row.click();
    await until(() => !!A.d.querySelector('#pOrder .oscreen[data-order="o-later"]'), 60);
    ok(!A.d.getElementById("pOrder").hidden && !!A.d.querySelector('#pOrder .oscreen[data-order="o-later"]'), "a tap on it opens that order in Orders");
    const B = await open({ orders: [done, ended] });
    ok(!!B.d.getElementById("hNeeds") && !B.d.querySelector("#hNeeds [data-row], #hNeeds h2"), "with every order ended there is none on Home");
    const Q = await open({ orders: [ready, later] });
    const qr = Q.d.querySelector("#hNeeds [data-row]"), qs = t(qr && qr.querySelector(".amb-row__sub"));
    const waiting = { needs: ids(Q.d.getElementById("hNeeds")), coming: ids(Q.d.getElementById("hComing")), sub: qs, pins: Q.d.querySelectorAll("#pHome a.opin").length };
    if (qr) qr.click();
    await until(() => !!Q.d.querySelector('#pOrder .oscreen[data-order="o-ready"] a.opin'), 60);
    const pin = Q.d.querySelector('#pOrder .oscreen[data-order="o-ready"] a.opin');
    ok(waiting.needs === "o-ready" && waiting.coming === "o-later" && waiting.sub === "Ready to collect, at Point A2" && waiting.pins === 0 && !!pin && /3\.14786,101\.69369/.test(pin.getAttribute("href")),
      "with an order waiting on them Needs you holds that one alone, saying its point, its pin one tap on, and the newer open order stands in Coming up: " + JSON.stringify(waiting));

    /* ---- 2: nothing floats over the tabs */
    const C2 = await open({ orders: [conf] }), dock = () => [...C2.d.querySelector("#tabs > .amb-dock").children].map((n) => n.tagName).join();
    const onHome = [dock(), C2.d.querySelectorAll("#hLive, .amb-mini, [data-live]").length];
    C2.d.getElementById("tOrder").click();
    const away = [dock(), C2.d.querySelectorAll("#hLive, .amb-mini, [data-live]").length];
    ok(JSON.stringify([onHome, away]) === '[["NAV",0],["NAV",0]]', "the dock holds the tabs alone, on Home and elsewhere: no bar over them: " + JSON.stringify([onHome, away]));

    /* ---- 3: one Pay under its figure, and no foot */
    const F = await open({ orders: [conf], toPay: 30 }), F0 = await open({ orders: [conf] });
    const pays = (p) => [p.d.querySelectorAll("#payNow").length, p.d.querySelectorAll("#payHead > #payNow").length, p.d.querySelectorAll("#homeFoot, #pHome .amb-foot").length,
      p.d.getElementById("pHome").style.getPropertyValue("--hfoot")];
    ok(JSON.stringify([pays(F), pays(F0)]) === '[[1,1,0,""],[0,0,0,""]]',
      "while something is to pay there is one Pay, in the head under its figure, and none otherwise; Home has no foot and the page writes no height for one: " + JSON.stringify([pays(F), pays(F0)]));

    /* ---- 4: the reward */
    const R = await open({ orders: [conf], assoc: true, withCard: true }), rb = R.d.querySelector('#hReward [data-reward="assoc"]');
    const mp = rb && rb.querySelector("progress.amb-meter");
    const rw = { head: t(R.d.querySelector("#hReward .amb-section")), title: t(rb && rb.querySelector(".amb-row__title")), left: t(rb && rb.querySelector(".amb-row__sub")), pc: t(rb && rb.querySelector(".amb-row__amount")),
      fill: mp ? mp.value + "/" + mp.max : "", n: R.d.querySelectorAll("#hReward [data-reward]").length, kind: !!(rb && rb.querySelector(".amb-thumb--mark.amb-kind-1")) };
    const levels = SO.LEVEL_WORDS.filter((w) => new RegExp("\\b" + w + "\\b", "i").test(t(R.d.getElementById("hReward"))));
    ok(rw.head === "Your reward" && rw.title === "To your next unit" && rw.left === "Reward: 22.5 units to take. Ask on any order to take it." && rw.pc === "40%" && rw.fill === "40/100" && rw.n === 1 && rw.kind && !levels.length,
      "an associate's Home shows the reward nearest its next unit, a meter row its mark the thumb, and what is theirs to take, in the card's words and never a level: " + JSON.stringify({ rw, levels }));
    rb.click();
    ok(!R.d.getElementById("pCard").hidden, "a tap on it opens Rewards");
    const N = await open({ orders: [conf], assoc: false, withCard: true });
    ok(!N.d.getElementById("hReward").hasChildNodes(), "and a customer who is not an associate has none");

    /* ---- 5: This year */
    const y = A.d.querySelector("#hYear figure.amb-chart"), rows = y ? [...A.d.querySelectorAll("#hYear [data-year]")] : [];
    const d0 = (h) => { const x = new JSDOM(h).window.document.querySelector("path"); return x ? x.getAttribute("d") : ""; };
    const bars = y ? [...y.querySelectorAll("svg.amb-chart__marks rect")].map((b) => b.getAttribute("data-n")) : [];
    const want = Array.from({ length: +MM }, (_, i) => String((i === 0 ? 1 : 0) + (i === +MM - 1 ? 2 : 0)));
    const yv = { head: t(A.d.querySelector("#hYear .amb-section")), n: t(y && y.querySelector(".amb-chart__title")), units: rows.map((x) => t(x.querySelector(".amb-row__title"))),
      marks: rows.map((x) => x.querySelector(".amb-thumb__shape path").getAttribute("d")), bars, aria: y ? y.getAttribute("aria-label") : "",
      scale: y ? [...y.querySelectorAll(".amb-chart__scale li")].map((li) => li.textContent).join() : "", table: y ? y.querySelectorAll("details.amb-chart__figures tbody tr").length : 0 };
    ok(yv.head === "This year" && yv.n === "3 orders" && yv.units.join("|") === "Cube, 3.5 units|Droplet, 3 units" && yv.marks.join() === [d0(P.psymSvg("salt", 24)), d0(P.psymSvg("oil", 24))].join()
      && bars.join() === want.join() && /^Orders: Jan \d/.test(yv.aria) && /,0$/.test(yv.scale) && yv.table === +MM,
      "This year counts this year's lines, a cancelled one and last year's not counted, each mark's units its own row, a bar a month to this one on a scale from nought, its figures one tap away: " + JSON.stringify({ yv, want }));
    const monthWords = Object.entries(W.EN).filter(([, v]) => /monthly|by month|each month/i.test(String(v)));
    ok(!monthWords.length, "no word on the Counter says monthly, by month or each month: " + JSON.stringify(monthWords));

    /* ---- 6: where the parts stand */
    const PARTS = "hComing,hRate,hSupply,hPool,hReward,hYear";
    const stacks = (p) => [...p.d.querySelectorAll("#pHome > .amb-stack")].map((x) => [...x.children].map((n) => n.id).join());
    const more = (p) => p.d.getElementById("hMore"), body = (p) => [...p.d.getElementById("hMoreBody").children].map((n) => n.id).join(), said = (p) => t(p.d.getElementById("hMoreLine"));
    const two = (p) => more(p).hidden && body(p) === "" && stacks(p)[1] === "hMore," + PARTS;
    const one = (p) => !more(p).hidden && body(p) === PARTS && stacks(p)[1] === "hMore";
    ok(A.d.getElementById("pHome").classList.contains("amb-split") && [...A.d.getElementById("pHome").children].length === 2 && stacks(A).length === 2
      && stacks(A)[0] === "today,payHead,hNeeds,hAgain,hThread" && two(A),
      "To pay now heads the first stack under the Today card, then Needs you, Order and the thread; in two columns the rest stand in the second with no fold: " + JSON.stringify(stacks(A)));
    size(A, 390);
    const folded = [one(A), t(more(A).querySelector("summary h2")), said(A), stacks(A)[0]];
    ok(JSON.stringify(folded) === JSON.stringify([true, "More", "Coming up 1, This year", "today,payHead,hNeeds,hAgain,hThread"]),
      "in one column they are folded under More, which names what it holds and how many wait there: " + JSON.stringify(folded));
    size(A, 1024);
    const back = two(A);
    size(R, 390);
    ok(back && one(R) && said(R) === "Reward, This year", "back in two columns they stand open again, and an associate's More names their reward: " + JSON.stringify([back, said(R)]));
    const edges = [[720, 768], [719, 768], [800, 600], [959, 639], [960, 600], [800, 640]].map(([wd, ht]) => { size(A, wd, ht); return two(A) ? 2 : one(A) ? 1 : 0; });
    ok(edges.join() === "2,1,1,1,2,2", "two columns from 720px where there is the height, always from 960px: " + edges.join());
    const E = await open({ orders: [], statement: "<p>Live</p>" });
    size(E, 390);
    ok(more(E).hidden && said(E) === "" && body(E) === PARTS, "with nothing to hold there is no head: " + JSON.stringify([more(E).hidden, said(E)]));
    /* a poll while More is open: it stays open, a part that has not changed is left standing with the focus in it, and a changed one is drawn inside it */
    const list = [done, conf, later], M = await open({ orders: list });
    size(M, 390);
    more(M).open = true;
    const held = M.d.querySelector('#hComing [data-row="o-conf"]'); held.focus();
    /* what changes is the latest order, in Needs you: Home is drawn again, and Coming up under More has not changed */
    const why = () => t(M.d.querySelector("#hNeeds .amb-row__sub")), was = why();
    list[2] = ord("o-later", "acknowledged", ago(100), { paid: 5 });
    await M.tick();
    const still = [was !== why(), more(M).open, M.d.activeElement === held, held.isConnected];
    list.push(ord("o-more", "acknowledged", ago(300)));
    await M.tick();
    const after = [more(M).open, ids(M.d.getElementById("hComing")), said(M), body(M) === PARTS];
    ok(JSON.stringify([still, after]) === JSON.stringify([[true, true, true, true], [true, "o-conf,o-more", "Coming up 2, This year", true]]),
      "a poll never shuts More or takes the focus, and what it brings is drawn under it and named on its head: " + JSON.stringify([still, after]));
  } catch (e) { ok(false, "counter-home stopped on an error: " + (e && e.stack)); }
  finally { for (const w of wins) { try { w.close(); } catch (e) { /* jsdom */ } } }
}
