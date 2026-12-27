/* test/counter-b-start.mjs: SOMETHING ELSE ON HOME (re-aimed 27 Dec 2026, when Home's two tiles, I will collect and Deliver to me, gave way to one
 * row under the last order; before that by plan version 8, which took the sheet off the tiles).
 *
 * Under Home's last order stands a row, Something else, which opens Shop with nothing chosen for them: no way, nothing in the basket, no sheet. At five
 * open orders Shop says the limit. It is not drawn under the overdue gate or with nothing priced, and its part is greyed and inert when the account is
 * locked. That an order is confirmed today is said once: under the row while the Counter is open, else by the line under the greeting, which alone says
 * that it is closed. Every assertion observes the signed-in page in jsdom (test/counter-b-kit.mjs); each was proved red by its own mutation
 * (test/counter-b-start.mutations.json, tools/section.mjs).
 *   1  Something else lands on Shop, with no way chosen, nothing in the basket and no sheet, and the two old tiles are gone
 *   2  the confirm-today sentence is on Home once: open, closed, held and new account
 *   3  at five open orders it lands on Shop, which says the limit, and opens no sheet
 *   4  none under the overdue gate or with nothing priced; greyed and inert when locked */
import { open, ord, done, txt, ago, LIST, until } from "./counter-b-kit.mjs";

export async function run({ ok, pageWork }) {
  const pages = [];
  const page = async (o) => { const p = await open(Object.assign({ pageWork }, o)); pages.push(p); return p; };
  const other = (p) => p.d.querySelector('#hAgain button[data-start="other"]');
  const onShop = (p) => !p.d.getElementById("pPrices").hidden && !p.d.getElementById("osheet");
  const OPEN = "Order now and we confirm it today.", SHUT = "You can still order; we confirm it when we open.";
  const hours = (isOpen) => ({ ok: true, open: isOpen, source: "schedule", nextChange: null, nextOpen: null, config: { schedule: null, manual: null } });
  const times = (p, s) => p.d.getElementById("pHome").textContent.split(s).length - 1;
  try {
    /* ---- 1 ---- */
    const A = await page({ orders: [done("o1", ago(300), { mode: "deliver", place: "Veloria" }), done("o2", ago(100))], hours: hours(true) });
    await until(() => times(A, OPEN) > 0);
    const title = txt(other(A) && other(A).querySelector(".amb-row__title"));
    const gone = !A.d.getElementById("hStart") && !A.d.querySelector('#pHome [data-start="collect"], #pHome [data-start="deliver"]') && !/I will collect|Deliver to me/.test(A.d.getElementById("pHome").textContent);
    other(A).click(); await A.settle();
    const way = A.d.getElementById("pWay"), go = A.d.getElementById("bkGo");
    ok(title === "Something else" && gone && onShop(A) && !!way && way.hidden && !A.d.querySelector("#pPrices [data-bkout]") && (!go || go.hidden || go.disabled),
      "Something else lands on Shop with no way chosen, nothing in the basket and no sheet, and the two tiles that chose a way are gone: " + JSON.stringify([title, gone, onShop(A), way && way.hidden, go && go.hidden]));

    /* ---- 2 ---- */
    const C = await page({ orders: [done("o1", ago(100))], hours: hours(false) });
    const H = await page({ orders: [done("o1", ago(300))], late: 1, hours: hours(true) });
    const N = await page({ orders: [], newAccount: true, hours: hours(true) });
    const M = await page({ orders: [], newAccount: true, hours: hours(false) });
    await until(() => times(C, SHUT) > 0 && /^Open/.test(txt(H.d.getElementById("cKick"))) && times(N, OPEN) > 0 && times(M, SHUT) > 0);
    const under = (p) => txt(other(p) && other(p).querySelector(".amb-row__sub"));
    const note = (p) => (p.d.getElementById("todayNote").hidden ? "" : txt(p.d.getElementById("todayLine")));
    const said = (p) => [times(p, OPEN), times(p, SHUT), under(p), note(p), !!other(p)];
    const got = { open: said(A), closed: said(C), held: said(H), newOpen: said(N), newClosed: said(M) };
    ok(JSON.stringify(got) === JSON.stringify({ open: [1, 0, OPEN, "", true], closed: [0, 1, "", SHUT, true], held: [0, 0, "", "", false],
      newOpen: [1, 0, "", OPEN, false], newClosed: [0, 1, "", SHUT, false] }),
      "that an order is confirmed today is said once: under Something else while the Counter is open, by the line under the greeting where that row is not drawn for a new account, never to an account that can only pay, and closed always there: " + JSON.stringify(got));

    /* ---- 3 ---- */
    const five = [1, 2, 3, 4, 5].map((i) => ord("o" + i, "placed", ago(i)));
    const L = await page({ orders: five });
    other(L).click(); await L.settle();
    const lim = L.d.getElementById("bkLim");
    ok(!!lim && !lim.hidden && /^Five open orders is the most/.test(txt(lim)) && onShop(L) && !L.d.querySelector('#osheet [data-k^="mode:"]'),
      "at five open orders Something else lands on Shop, which says the limit, and opens no form: " + txt(lim));

    /* ---- 4 ---- */
    const E = await page({ orders: [done("o1", ago(300))], list: Object.assign(LIST(), { products: [] }) });
    const K = await page({ orders: [done("o1", ago(300))], late: 5 });
    const k = K.d.getElementById("hAgain"), rows = (p) => p.d.querySelectorAll("#hAgain .amb-row, #hAgain [data-start]").length;
    ok(rows(H) === 0 && rows(E) === 0 && !!H.d.getElementById("payHead") && !!E.d.getElementById("hNeeds") && !!other(C) && !other(N)
      && !!k && k.classList.contains("lockd") && k.hasAttribute("inert") && rows(K) === 0,
      "no Something else under the overdue gate or with nothing priced, none for a new account, and the part greyed and inert on a locked one: "
      + JSON.stringify([rows(H), rows(E), !!other(N), k && k.className]));
  } catch (e) { ok(false, "counter-b-start stopped on an error: " + (e && e.stack)); }
  finally { pages.forEach((p) => p.close()); }
}
