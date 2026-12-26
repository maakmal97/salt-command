/* test/admin-rating.mjs: SALT ADMIN SHOWS WHAT A CUSTOMER RATED AN ORDER (F10, docs/STATEMENTS.md). The rating reached the page with the orders and nothing
 * drew it, so the banner "A customer rated an order" opened an order that said nothing of it. Drawn by the maker harness (test/maker-act.mjs), invented codes
 * only (rule 2); each check red under its own mutation (test/admin-rating.mutations.json):
 *   R1 a rated order's card says it over its steps: the customer's own marks, how many are full, the figure and the day
 *   R2 one asked and not answered says so under its steps, with the day it was asked; an older sale, one never asked and a cancelled one say nothing
 *   R3 its row under Done carries the marks and its link says the figure; a row not rated has neither
 *   R4 the customer's page says the average and on how many orders, theirs alone, never a practice order; with none rated it has no such line
 *   R5 a rating that lands while the page is open is drawn on the next read */
import { richOwnerPage, byAct, enter } from "./maker-act.mjs";

const J = JSON.stringify;
const DAY = "2026-10-08T04:00:00.000Z", ASK = "2026-10-07T00:00:00.000Z";
const base = { product: "salt", mode: "collect", qty: 1, moved: 1, movedOn: "2026-10-05", total: 100, paid: 100, delivery: 0, status: "done", at: "2026-10-04T07:00:00.000Z",
  msgs: [], payments: [], history: [] };

export async function run({ ok, pageWork }) {
  const made = (u) => [
    { ...base, u, id: "ord-s4", rating: { stars: 4, at: DAY }, rateAsk: ASK },
    { ...base, u, id: "ord-s5", rating: { stars: 5, at: DAY } },
    { ...base, u, id: "ord-ask", rateAsk: ASK },
    { ...base, u, id: "ord-old", rateAsk: ASK, imported: true, rid: "s901" },
    { ...base, u, id: "ord-new" },
    { ...base, u, id: "ord-off", status: "cancelled", moved: 0, paid: 0, rateAsk: ASK },
    { ...base, u, id: "ord-t", test: true, rating: { stars: 1, at: DAY } },
    { ...base, u: "jkmn-pqrs", id: "ord-other", rating: { stars: 1, at: DAY } }
  ];
  let list = made;
  const p = await richOwnerPage({ pageWork, probe: true, review: (j) => ({ ...j, orders: j.orders.concat(list(j.orders[0].u)) }) });
  const d = p.d, U = "abcd-efgh";
  await p.work.quiet();
  const cardOf = async (id) => { p.w.__owner("openOrder(" + J(id) + ")"); await p.work.quiet(); return d.querySelector('#makerReview [data-maker-card="' + id + '"]'); };
  const said = (c) => { const r = c && c.querySelector("[data-rating]"); if (!r) return null;
    const steps = c.querySelector(".ordsteps");
    return { n: r.getAttribute("data-rating"), text: r.textContent.replace(/\s+/g, " "), marks: r.querySelectorAll(".amb-rating--shown .amb-icon").length, full: r.querySelectorAll(".amb-icon.is-on").length,
      over: !!steps && !!(r.compareDocumentPosition(steps) & 4), bill: !!(r.compareDocumentPosition(c.querySelector(".obill")) & 4) }; };

  enter(d, "orders", "done"); await p.work.quiet();
  const row = (id) => { const li = d.querySelector('#makerOrderList [data-rowof="' + id + '"]'); return li && [li.querySelectorAll(".ordstars .amb-icon").length, li.querySelectorAll(".ordstars .is-on").length,
    /rated [0-9] of 5/.exec(li.querySelector(".ordrow").getAttribute("aria-label")) + "", !!li.querySelector(".amb-rating__said")]; };
  const rows = ["ord-s4", "ord-s5", "ord-ask", "ord-new"].map(row);
  ok(J(rows) === J([[5, 4, "rated 4 of 5", false], [5, 5, "rated 5 of 5", false], [0, 0, "null", false], [0, 0, "null", false]]),
    "R3: a rated order's row under Done carries its five marks and its link says the figure; one not rated has neither: " + J(rows));

  const r1 = said(await cardOf("ord-s4"));
  ok(r1 && r1.n === "4" && r1.marks === 5 && r1.full === 4 && r1.over && /^Their rating08 Oct 2026.*4 of 5$/.test(r1.text), "R1: a rated order's card says it over its steps, four marks of five full, the figure and the day: " + J(r1));

  const ask = said(await cardOf("ord-ask")), none = [];
  for (const id of ["ord-old", "ord-new", "ord-off"]) { if (id === "ord-off") { enter(d, "orders", "ended"); await p.work.quiet(); } const c = await cardOf(id); none.push([!!c, said(c)]); }
  ok(ask && ask.n === "0" && ask.marks === 0 && !ask.over && ask.bill && /^Their ratingAsked 07 Oct 2026.*Not rated yet$/.test(ask.text) && J(none) === J([[true, null], [true, null], [true, null]]),
    "R2: an order asked and not answered says so under its steps; an older sale, one never asked and a cancelled one say nothing: " + J({ ask, none }));

  const theirs = async (u) => { enter(d, "customers", "accounts"); await p.work.quiet(); p.w.__owner("openCard(" + J(u) + ")"); await p.work.quiet();
    const g = byAct(d, "acct.orders"), l = d.querySelector("#aopen [data-rated]"); return [!!g, l && l.textContent]; };
  const r4 = await theirs(U);
  ok(J(r4) === J([true, "Their ratings4.5 of 5 on 2 orders"]), "R4: the customer's page says the average and on how many orders, theirs alone and no practice order: " + J(r4));

  /* the customer rates the order they were asked about, and the next read brings it */
  list = (u) => made(u).map((o) => o.id === "ord-ask" ? { ...o, rating: { stars: 2, at: DAY } } : o);
  enter(d, "orders", "done"); await p.work.quiet();
  p.w.__owner("loadMaker()"); await p.work.quiet(); await p.work.quiet();
  const r5 = [row("ord-ask"), said(await cardOf("ord-ask"))];
  ok(J(r5[0]) === J([5, 2, "rated 2 of 5", false]) && r5[1] && r5[1].n === "2" && r5[1].full === 2 && r5[1].over, "R5: a rating that lands while the page is open is drawn on the next read: " + J(r5));

  list = (u) => made(u).filter((o) => !o.rating || o.u !== u || o.test);
  p.w.__owner("loadMaker()"); await p.work.quiet(); await p.work.quiet();
  const bare = await theirs(U);
  ok(J(bare) === J([true, null]), "R4: with no order of theirs rated the page has no such line: " + J(bare));
}
