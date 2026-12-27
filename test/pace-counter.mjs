/* test/pace-counter.mjs: THE PACE ON THE CUSTOMER'S ORDER ROWS AND BILL. Display and markup only: no route, request body,
 * price, booking or stored shape changes, and no visible word changes. An agreed order that has moved part way draws Ambient's amb-pace under its second line, two slim lanes on one
 * fixed scale, goods handed over on top and money paid beneath, drawn from the first movement until both are complete. One row helper (hRow, its pace option) draws it on Orders,
 * on Home and in the order limit's list; the order's own Bill opens on two labelled meters, Collected (or Delivered) and Paid. There is no loss colour on a customer's lanes. Each check is
 * proved red by its own mutation (test/pace-counter.mutations.json, run with tools/section.mjs). Every code and figure is invented; the three sheets are CA7-AMP's real ones
 * (Salt 5 units at 450, 2.5 out and 225 paid; Oil 50 units at 450, 20 out and 225 paid; Gas 2 units at 100, 1 out and 50 paid).
 *   K1  Orders: the three real sheets' rows draw two lanes, goods then money, each lane's whole and figure its order's own, in .amb-row__text straight after the second line, aria-hidden and uncoloured
 *   K2  Orders: the row's name gains a clause for each measure that is strictly part, "2.5 of 5 collected, 225.00 of 450.00 paid", out of the words table
 *   K3  Home: a row of Coming up draws the same lanes through the same helper, and names them; a row of what needs them draws none, no amount
 *       and no name of its own (27 Dec 2026: the order's own screen says how far it has moved)
 *   K4  the order limit's list draws them too
 *   K5  goods all out with nothing paid and prepaid with nothing out draw the lanes (no clause for a measure at its whole or at nothing); both complete, both empty, a placed order, a done one,
 *       a cancelled one and the tolerances (4.9997 of 5, 0.0003 of a unit) draw none
 *   K6  a delivery's money lane is goods and delivery together and its clause says delivered
 *   K7  their credit counts as paid, as what is owed does, and a claim not yet received never fills the money lane
 *   K8  the order's own Bill opens on two labelled meters in the pace's fills, in place of nothing it had, from agreed until both are complete
 *   K8b the goods figure keeps its unit, "2.5 of 5 units" and "1 of 1 unit"
 *   K8c with a credit the money meter is named Settled and says settled in words, never Paid; without one it stays Paid
 *   K8d the card's part sentence keeps its date and drops its count: "Part collected on 30 Nov." and "Part delivered on 30 Nov.", never "1 unit of 2 units collected"
 *   K9  no word is added to a row: the second line and the lanes' own text are as they were
 *   K10 the words are keys of the table */
import { webcrypto } from "node:crypto";

export async function run({ ok }) {
  const P = await import("../stmt/page.js");
  const C = await import("../tools/stmt-crypto.mjs");
  const W = await import("../stmt/words.js");
  const { JSDOM } = await import("jsdom");

  const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
  const J = JSON.stringify;
  const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return !!f(); };
  const iso = (m) => new Date(Date.now() - m * 60e3).toISOString();
  const answer = (status, j) => ({ ok: status < 300, status, json: async () => j });
  const ord = (id, x) => Object.assign({ id, product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, paid: 0, moved: 0, mode: "collect", status: "acknowledged",
    at: iso(300), history: [{ at: iso(300), status: "placed", by: "customer" }, { at: iso(290), status: "acknowledged", by: "desk" }], msgs: [] }, x);
  const S = { salt: ord("20261130090001-pa01", { product: "salt", qty: 5, total: 450, moved: 2.5, paid: 225, movedOn: iso(60).slice(0, 10) }),
    oil: ord("20261130090002-pa02", { product: "oil", qty: 50, total: 450, moved: 20, paid: 225, status: "ready" }),
    gas: ord("20261130090003-pa03", { product: "gas", qty: 2, total: 100, moved: 1, paid: 50 }),
    outUnpaid: ord("20261130090004-pa04", { product: "salt", qty: 1, total: 100, moved: 1, paid: 0, status: "ready" }),
    prepaid: ord("20261130090005-pa05", { product: "oil", qty: 2, total: 100, moved: 0, paid: 100 }),
    bothFull: ord("20261130090006-pa06", { product: "salt", qty: 2, total: 100, moved: 2, paid: 100, status: "ready" }),
    bothEmpty: ord("20261130090007-pa07", { product: "gas", qty: 2, total: 100, moved: 0, paid: 0 }),
    nearFull: ord("20261130090008-pa08", { product: "salt", qty: 5, total: 450, moved: 4.9997, paid: 450, status: "ready" }),
    nearNone: ord("20261130090009-pa09", { product: "oil", qty: 5, total: 450, moved: 0.0003, paid: 0 }),
    deliver: ord("20261130090010-pa10", { product: "salt", qty: 3, total: 300, delivery: 20, moved: 1, paid: 100, mode: "deliver", place: "Taman Contoh", movedOn: iso(60).slice(0, 10) }),
    credit: ord("20261130090011-pa11", { product: "oil", qty: 5, total: 450, moved: 2.5, paid: 100, credit: 125 }),
    claimed: ord("20261130090012-pa12", { product: "gas", qty: 5, total: 450, moved: 2.5, paid: 0, claimed: 225,
      payments: [{ at: iso(30), by: "customer", amount: 225, method: "transfer", claim: "waiting" }] }),
    placed: ord("20261130090013-pa13", { product: "salt", qty: 5, total: 450, status: "placed" }),
    done: ord("20261129090014-pa14", { product: "oil", qty: 5, total: 450, moved: 2.5, paid: 225, status: "done",
      history: [{ at: iso(4000), status: "placed", by: "customer" }, { at: iso(3900), status: "acknowledged", by: "desk" }, { at: iso(3000), status: "done", by: "site" }] }),
    cancelled: ord("20261129090015-pa15", { product: "gas", qty: 2, total: 100, paid: 100, status: "cancelled",
      history: [{ at: iso(4000), status: "placed", by: "customer" }, { at: iso(3900), status: "cancelled", by: "desk" }] }) };
  const ALL = Object.values(S);
  const idOf = (k) => S[k].id;

  const u = "abcd-efgh", pass = "fixture-pass-pace", ck = await C.contentKey("test-secret", u);
  const prices = { at: new Date().toISOString(), week: { monday: "2026-11-30", label: "30 Nov to 6 Dec 2026" }, soon: [], products: [
    { product: "salt", unit: "unit", basis: "yours", rate: 90, orders: 3, sizes: [{ q: 1, price: 90 }, { q: 5, price: 450 }] },
    { product: "oil", unit: "unit", basis: "yours", rate: 9, orders: 2, sizes: [{ q: 50, price: 450 }] },
    { product: "gas", unit: "unit", basis: "yours", rate: 50, orders: 1, sizes: [{ q: 2, price: 100 }] }] };
  const body = { ok: true, assoc: false, wrap: await C.wrapKey(pass, ck), session: "sess-pace-abcdefghij",
    env: await C.encryptWith(ck, JSON.stringify({ statements: [{ issued: "2026-09-01", label: "September", body: "<p>Statement</p>" }] })),
    prices: await C.encryptWith(ck, JSON.stringify(prices)) };
  const wins = [];
  const open = async (orders) => {
    const dom = new JSDOM(P.landingPage(u, "npace", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
      try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
      if (!win.TextEncoder) win.TextEncoder = TextEncoder;
      if (!win.TextDecoder) win.TextDecoder = TextDecoder;
      win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
      win.fetch = async (path, init) => {
        const p = String(path), m = (init && init.method) || "GET";
        if (p === "/open" || p === "/account") return answer(200, body);
        if (p === "/orders" && m === "GET") return answer(200, { ok: true, orders: JSON.parse(JSON.stringify(orders)), claims: [] });
        return answer(404, { ok: false });
      };
    } });
    wins.push(dom.window);
    const w = dom.window, d = w.document;
    d.getElementById("un").value = u; d.getElementById("pw").value = pass;
    d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
    await until(() => d.querySelector("#pOrder [data-row]") && d.querySelector("#pPrices .pmark"));
    return { w, d };
  };
  const rowIn = (pg, scope, id) => pg.d.querySelector(scope + ' [data-row="' + id + '"]');
  const lanesOf = (row) => { const e = row && row.querySelector(".amb-pace"); return e ? [...e.querySelectorAll("progress")].map((l) => [l.getAttribute("max"), l.getAttribute("value")]) : null; };

  try {
    const A = await open(ALL);
    const row = (k) => rowIn(A, "#pOrder", idOf(k));
    const lanes = (k) => lanesOf(row(k));
    const label = (k) => row(k).getAttribute("aria-label");

    /* K1 */
    const want1 = { salt: [["5", "2.5"], ["450", "225"]], oil: [["50", "20"], ["450", "225"]], gas: [["2", "1"], ["100", "50"]] };
    const got1 = Object.fromEntries(Object.keys(want1).map((k) => [k, lanes(k)]));
    ok(J(got1) === J(want1), "Orders: CA7-AMP's three sheets each draw two lanes, goods then money, each lane's whole and figure its order's own: " + J(got1));
    const pace = row("salt") && row("salt").querySelector(".amb-pace"), text = pace && pace.parentElement, sub = text && text.querySelector(".amb-row__sub"), lane = pace && [...pace.children];
    ok(!!pace && text.classList.contains("amb-row__text") && pace.tagName === "SPAN" && pace.getAttribute("aria-hidden") === "true" && pace.previousElementSibling === sub && text.lastElementChild === pace
      && !sub.querySelector(".amb-pace") && lane.length === 2 && lane.every((l) => l.tagName === "PROGRESS" && l.classList.contains("amb-meter") && l.classList.contains("amb-pace__lane") && !l.hasAttribute("aria-label"))
      && !lane[0].classList.contains("amb-pace__lane--paid") && lane[1].classList.contains("amb-pace__lane--paid"),
    "the pace is a span straight after the row's second line, last in its text, aria-hidden, two Ambient meters (the paid one marked), never inside the second line");
    ok(!!pace && !pace.querySelector(".amb-neg, .amb-pos") && !/amb-neg|amb-pos/.test(pace.className + lane.map((l) => l.className).join(" ")), "there is no loss colour on a customer's lanes");

    /* K2 */
    ok(/^Order of /.test(label("salt")) && /, 2\.5 of 5 collected, 225\.00 of 450\.00 paid$/.test(label("salt")) && /, 20 of 50 collected, 225\.00 of 450\.00 paid$/.test(label("oil"))
      && /, 1 of 2 collected, 50\.00 of 100\.00 paid$/.test(label("gas")),
    "Orders: a measure that is part is said in the row's name, goods first, the Counter's money form: " + J([label("salt"), label("oil"), label("gas")]));

    /* K3 */
    const homeSalt = rowIn(A, "#hComing", idOf("salt")), homeNone = rowIn(A, "#hComing", idOf("prepaid"));
    const homeOil = rowIn(A, "#hNeeds", idOf("oil")), homeOut = rowIn(A, "#hNeeds", idOf("outUnpaid"));
    ok(!!homeSalt && J(lanesOf(homeSalt)) === J(want1.salt) && homeSalt.querySelector(".amb-pace").previousElementSibling === homeSalt.querySelector(".amb-row__sub")
      && !!homeNone && J(lanesOf(homeNone)) === J([["2", "0"], ["100", "100"]]),
    "Home: Coming up's rows draw the lanes: " + J([lanesOf(homeSalt), lanesOf(homeNone)]));
    ok(!!homeOil && !!homeOut && !A.d.querySelector("#hNeeds .amb-pace, #hNeeds .amb-row__amount") && homeOil.getAttribute("aria-label") === null && homeOut.getAttribute("aria-label") === null,
    "and the rows that need them (ready to collect in part, and all out with money owing) draw none, no amount and no name of their own: " + J([lanesOf(homeOil), lanesOf(homeOut)]));
    ok(!!homeSalt && /, 2\.5 of 5 collected, 225\.00 of 450\.00 paid$/.test(homeSalt.getAttribute("aria-label") || "") && /^Cube, 5 units, /.test(homeSalt.getAttribute("aria-label") || "")
      && !!homeNone && homeNone.getAttribute("aria-label") === null,
    "and Coming up's row, which had no name of its own, is named by what it says and then by its lanes, and keeps no name of its own where each measure is at nothing or its whole: " + (homeSalt && homeSalt.getAttribute("aria-label")) + " | " + (homeNone && homeNone.getAttribute("aria-label")));

    /* K4: the order limit lists five open orders, each drawn by the same helper */
    const five = [S.salt, S.oil, S.gas, S.outUnpaid, S.prepaid];
    const L = await open(five);
    L.d.querySelector('button[data-t="prices"]').click();
    await until(() => L.d.querySelector('#pPrices [data-st="add"]')); L.d.querySelector('#pPrices [data-st="add"]').click();
    await until(() => L.d.querySelectorAll("#osheet .amb-row").length >= 5);
    const lrows = [...L.d.querySelectorAll("#osheet .amb-row")];
    const lfig = lrows.map((r) => J(lanesOf(r)));
    ok(lrows.length === 5 && lfig.slice().sort().join("|") === [want1.salt, want1.oil, want1.gas, [["1", "1"], ["100", "0"]], [["2", "0"], ["100", "100"]]].map(J).sort().join("|"),
      "the order limit's list draws the lanes on each open order it names: " + lfig.join(" | "));

    /* K5 */
    ok(J(lanes("outUnpaid")) === J([["1", "1"], ["100", "0"]]) && J(lanes("prepaid")) === J([["2", "0"], ["100", "100"]]) && !/collected|delivered|paid$/.test(label("outUnpaid")) && !/collected|delivered| of [\d,]+\.\d/.test(label("prepaid")),
      "goods all out with nothing paid, and prepaid with nothing out, draw the lanes and add no clause: " + J([lanes("outUnpaid"), lanes("prepaid"), label("outUnpaid"), label("prepaid")]));
    A.d.querySelector("#pOrder .olater").click();
    await until(() => row("cancelled"));
    const none5 = ["bothFull", "bothEmpty", "nearFull", "nearNone", "placed", "done", "cancelled"].filter((k) => !row(k) || lanes(k));
    ok(!none5.length, "both complete, both empty, 4.9997 of 5 units (out in full) with the money in, 0.0003 of a unit (nothing out) with none, a placed order, a done one and a cancelled one draw none, each row drawn: " + J(none5));
    ok(A.d.querySelectorAll("#pOrder .amb-pace").length === 8, "and Orders holds exactly the paces counted above, the three sheets, goods out unpaid, prepaid, a delivery, a credit and a claim: " + A.d.querySelectorAll("#pOrder .amb-pace").length);

    /* K6 */
    ok(J(lanes("deliver")) === J([["3", "1"], ["320", "100"]]) && /, 1 of 3 delivered, 100\.00 of 320\.00 paid$/.test(label("deliver")) && !/collected/.test(label("deliver")),
      "a delivery's money lane is goods and delivery together (320) and its clause says delivered: " + J(lanes("deliver")) + " " + label("deliver"));

    /* K7 */
    ok(J(lanes("credit")) === J([["5", "2.5"], ["450", "225"]]) && /, 225\.00 of 450\.00 paid$/.test(label("credit")),
      "their credit counts as paid, as what is owed does (100 paid and 125 credit is 225): " + J(lanes("credit")));
    ok(J(lanes("claimed")) === J([["5", "2.5"], ["450", "0"]]) && !/ paid$/.test(label("claimed")),
      "a claim not yet received (225 sent) never fills the money lane: " + J(lanes("claimed")) + " " + label("claimed"));

    /* K8: the order's own screen */
    const screen = async (k) => { A.d.querySelector('button[data-t="order"]').click(); await until(() => row(k));
      row(k).click(); await until(() => A.d.querySelector('#pOrder .oscreen[data-order="' + idOf(k) + '"]')); return A.d.querySelector('#pOrder .oscreen[data-order="' + idOf(k) + '"]'); };
    const metersOf = (sc) => [...sc.querySelectorAll('[data-part="money"] .ordmoney > li[data-pace-row]')];
    const sayM = (sc) => metersOf(sc).map((r) => [t(r.querySelector(".amb-row__title")), t(r.querySelector(".amb-row__amount"))].join(" ")).join(" | ");
    const sc1 = await screen("salt"), ms = metersOf(sc1), bill = sc1.querySelector('[data-part="money"] .ordmoney');
    ok(sayM(sc1) === "Collected 2.5 of 5 units | Paid 225.00 of 450.00" && ms.length === 2 && bill.children[0] === ms[0] && bill.children[1] === ms[1]
      && ms.every((r) => r.classList.contains("amb-row") && r.classList.contains("amb-row--meter") && !r.querySelector(".amb-thumb, svg") && r.lastElementChild.tagName === "PROGRESS")   /* bare, no coin */
      && ms[0].lastElementChild.classList.contains("amb-meter--goods") && !ms[0].lastElementChild.classList.contains("amb-meter--paid")
      && ms[1].lastElementChild.classList.contains("amb-meter--paid") && !ms[1].lastElementChild.classList.contains("amb-meter--goods")
      && J(ms.map((r) => [r.lastElementChild.getAttribute("max"), r.lastElementChild.getAttribute("value")])) === J([["5", "2.5"], ["450", "225"]])
      && J(ms.map((r) => r.lastElementChild.getAttribute("aria-label"))) === J(["2.5 of 5 collected", "225.00 of 450.00 paid"]),
    "the order's own Bill opens, ahead of Goods, on two bare Ambient meter rows (no coin), Collected and Paid, in the goods and paid fills, each meter saying its measure: " + sayM(sc1));
    const labels8 = [...sc1.querySelectorAll('[data-part="money"] .amb-setting')].map((r) => t(r.querySelector(".obill__k")));
    ok(labels8[0] === "Goods" && labels8.includes("Paid") && labels8.includes("Still to pay"), "and the Bill's own lines stay: " + J(labels8));
    const sayK = async (k) => sayM(await screen(k));
    const got8 = { bothEmpty: await sayK("bothEmpty"), outUnpaid: await sayK("outUnpaid"), prepaid: await sayK("prepaid"), bothFull: await sayK("bothFull"), placed: await sayK("placed"), deliver: await sayK("deliver"), credit: await sayK("credit") };
    const want8 = { bothEmpty: "Collected 0 of 2 units | Paid 0.00 of 100.00", outUnpaid: "Collected 1 of 1 unit | Paid 0.00 of 100.00", prepaid: "Collected 0 of 2 units | Paid 100.00 of 100.00",
      bothFull: "", placed: "", deliver: "Delivered 1 of 3 units | Paid 100.00 of 320.00", credit: "Collected 2.5 of 5 units | Settled 225.00 of 450.00" };
    ok(J(got8) === J(want8), "from agreed until both are complete: shown with nothing moved or paid, with goods all out and nothing paid, with the money in and nothing out; not when both are complete, nor for a placed order; a delivery says Delivered; credit counts: " + J(got8));

    /* K8b */
    ok(/^Collected 2\.5 of 5 units \| /.test(sayM(sc1)) && /^Collected 1 of 1 unit \| /.test(got8.outUnpaid) && /^Collected 0 of 2 units \| /.test(got8.bothEmpty),
      "the goods figure keeps its unit, a fraction of five units and the whole of one unit: " + J([sayM(sc1), got8.outUnpaid, got8.bothEmpty]));

    /* K8c */
    const scC = await screen("credit"), labC = metersOf(scC).map((r) => r.lastElementChild.getAttribute("aria-label"));
    ok(J(labC) === J(["2.5 of 5 collected", "225.00 of 450.00 settled"]) && !/Paid/.test(sayM(scC)) && /\| Paid 225\.00 of 450\.00$/.test(sayM(sc1)),
      "with a credit the money meter is Settled in its name and its words, and with none it keeps Paid: " + J([labC, sayM(scC), sayM(sc1)]));

    /* K8d */
    const scDel = await screen("deliver"), line = (sc, k) => t(sc.querySelector('[data-w="' + k + '"]'));
    ok(/^Part collected on [0-9]{1,2} [A-Z][a-z]{2}/.test(line(sc1, "ow.partCollectedOn")) && /^Part delivered on [0-9]{1,2} [A-Z][a-z]{2}/.test(line(scDel, "ow.partDeliveredOn"))
      && !/ of [\d,]+\.\d/.test(line(sc1, "ow.partCollectedOn") + line(scDel, "ow.partDeliveredOn")) && !/[{]/.test(line(sc1, "ow.partCollectedOn")),
      "the card's part sentence keeps its date and drops its count: " + J([line(sc1, "ow.partCollectedOn"), line(scDel, "ow.partDeliveredOn")]));

    /* K9 */
    const subs = ["salt", "oil", "gas", "deliver"].map((k) => t(row(k).querySelector(".amb-row__sub")));
    ok(subs.every((s) => !/ of |collected|delivered|paid/i.test(s.replace(/^Part (collected|delivered)/i, ""))) && ["salt", "oil", "gas", "deliver"].every((k) => t(row(k).querySelector(".amb-pace")) === ""),
      "no word is added to a row: its second line is its state's words and the lanes hold none: " + J(subs));

    /* K10 */
    const EN = W.EN;
    ok(EN["pace.collected"] === "{m} of {q} collected" && EN["pace.delivered"] === "{m} of {q} delivered" && EN["pace.paid"] === "{p} of {t} paid" && EN["pace.of"] === "{a} of {b}"
      && EN["pace.settled"] === "Settled" && EN["pace.settledOf"] === "{p} of {t} settled",
      "the clauses are keys of the words table, with slots and no halves");
  } finally { for (const w of wins) { try { w.close(); } catch (e) { /* best effort */ } } }
}
