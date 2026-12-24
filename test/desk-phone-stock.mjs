/* test/desk-phone-stock.mjs: STOCK ON A PHONE (docs/desk-phone/plan.md, part 5): on hand, the next 30 days, and sourcing.
 *   S1  On hand: what runs out first leads, every book a row by its cover, with the figures the laptop's page of that book has
 *   S2  a book's sheet: what to do, its restock, what it holds, and a row for each thing the laptop studies
 *   S3  what if you buy: a lot tried from the phone is a line there, on no book, and goes when it is removed
 *   S4  Next 30 days: which book is empty first and when, the days chosen, the cash and what lands
 *   S5  Sourcing: what a unit costs, and what was bought, on the book in view
 *   S6  no figure of the laptop's three pages is lost, and from 960px each is the laptop's
 * Every assertion is red under its own mutation (test/desk-phone-stock.mutations.json). */
import { phoneDesk, lost, low, J } from "./desk-phone-kit.mjs";

export async function run({ ok }) {
  const D = await phoneDesk(), { w, T, on, body, $, E, said, list, lines, row, open, lede, pills, heads, tap } = D;
  try {
    const live = E("liveBooks()"), name = (p) => w.eval(`PRODUCTS[${J(p)}].name`), by = Object.fromEntries(live.map((p) => { w.eval(`setProdView(${J(p)})`); return [p, D.laptop("inventory").tiles]; })); w.eval("setProdView('salt')");
    const inv = D.laptop("inventory"), days = (t) => parseFloat(t["Cover now"][0]), order = live.slice().sort((a, b) => days(by[a]) - days(by[b])), under = live.filter((p) => /under it now/.test(by[p]["Reorder point"][1]));
    /* S1 */
    D.show("inventory"); const L = lede(), B = list("Every book, the shortest cover first").map(said);
    ok(live.length > 2 && L[0] === "Shortest cover, " + name(order[0]) && parseFloat(L[1]) === days(by[order[0]]) && L[2] === `${under.length} of ${live.length} books at or under the reorder point.`, "S1.1 the book that runs out first leads, with how many are at their reorder point: " + J([L, order[0], under.length]));
    ok(J(B.map((r) => [r[0], parseFloat(r[1])])) === J(order.map((p) => [name(p), days(by[p])])), "S1.2 every book is a row, the shortest cover first, as its own page counts it: " + J(B));
    ok(B.every((r, i) => r[3].startsWith(by[order[i]]["Inventory on hand"][0] + " on hand, ") && (r[2] === "Reorder") === under.includes(order[i])) && [...on().querySelectorAll(".amb-row .amb-neg")].filter((e) => T(e) === "Reorder").length === under.length, "S1.3 with what is held, how fast it goes, and Reorder where it is due: " + J(B.map((r) => r.slice(2))));
    w.eval(`window.__bb=bookBand;bookBand=()=>{const b=__bb();b[${J(order[2])}]=Object.assign({},b[${J(order[2])}],{held:0});b[${J(order[1])}]=Object.assign({},b[${J(order[1])}],{below:false});return b;};render()`);
    ok(list("Every book").map(said).filter((r) => r[2] === "Reorder").length === under.length - 1 && list("Every book").map(said).find((r) => r[0] === name(order[1]))[2] === "", "S1.3 a book over its reorder point does not say Reorder: " + J(list("Every book").map(said).map((r) => r.slice(0, 3))));
    ok(lede()[0] === "Shortest cover, " + name(order[2]) && lede()[1] === "Empty" && said(list("Every book")[0])[1] === "Empty", "S1.4 a book that holds nothing is empty, and first: " + J(lede())); w.eval("bookBand=__bb;render()");
    ok(J(pills()) === J(["What if you buy", "Restock dates"]) && (open("restock"), !!$("expRows") && T(body).startsWith("Customers see it as More by")), "S1.5 a lot to try and the dates a lot is due are its two ways: " + J(pills()));
    /* S2 */
    const act = inv.e.querySelector(".act"), t = inv.tiles, l2 = open("stock:salt"), fig = (k) => (l2.find((r) => r[0] === k) || [])[1];
    ok($("phSheetTitle").textContent === "Salt" && T(body.querySelector(".phwhy")) === T(act.querySelector(".actt")) + ". " + T(act.querySelector(".actw")), "S2.1 its sheet opens on what to do: " + J(T(body.querySelector(".phwhy"))));
    ok(["Cover now", "Next lot", "Reorder point", "Price break", "Free to sell"].every((k) => fig(k) === t[k][0]) && fig("On hand") === t["Inventory on hand"][0] && fig("Value") === t["Inventory value"][0] && fig("Average cost") === t["Avg cost"][0] && fig("Non-revenue salt") === t["Non-revenue salt"][0], "S2.2 its restock and what it holds, as its page has them: " + J(l2.slice(0, 9)));
    const more = [...body.querySelectorAll("[data-ph^='cut:inventory|salt|']")].map((x) => [x.dataset.ph, said(x)[0]]);
    ok(more.length >= 5 && more.every(([s, n]) => w.eval(`phFill(${J(s)})`) && $("phSheetTitle").textContent === n && T(body).length > 40), "S2.3 and a row for each thing the page studies, each opening it: " + J(more.map((m) => m[1])));
    /* S3 */
    open("whatif"); const q = $("wiQty") || body.querySelector("input[type='number']"), before = lines().length, add = [...body.querySelectorAll("button")].find((b) => /^Add/.test(T(b)));
    ok(!!q && !!add && before === 0 && $("phSheetTitle").textContent === "What if you buy", "S3.1 what if you buy is a sheet, with nothing tried yet: " + J([!!q, !!add, before]));
    w.eval("planSet(Object.assign(planGet(),{lots:[{prod:'salt',qty:25,rate:56,day:0},{prod:'oil',qty:10,rate:14,day:3}]}));phFill('whatif')"); const tried = lines();
    ok(J(tried.slice(0, 2).map((r) => r.slice(0, 2))) === J([["Salt, 25 unit", "1,400"], ["Oil, 10 unit", "140"]]) && /lands today$/.test(tried[0][3]) && /lands in 3 days$/.test(tried[1][3]) && heads()[0] === "Not the book, 1,540" && !body.querySelector("table"), "S3.2 a lot tried is a line, said to be on no book: " + J([tried, heads()]));
    w.eval("document.getElementById('phSheet').setAttribute('open','')"); body.querySelectorAll("li .amb-pill")[0].click();
    ok(E("planGet().lots.map(l=>l.prod)").join() === "oil" && lines().length === 1 && lines()[0][0] === "Oil, 10 unit", "S3.3 and Remove takes that one out, the sheet saying what is left: " + J(lines())); w.eval("planSet(Object.assign(planGet(),{lots:[]}));phShut()");
    /* S4 */
    const F = D.laptop("forward"); D.show("forward"); const f = lede(), first = F.tiles["First to run empty"], empt = F.table(/Empty on/), R = list("When each book runs empty").map(said);
    ok(f[0] === "First to run empty" && f[1] === first[0] && (/^nothing on/.test(first[1]) ? new RegExp("^" + by[live.find((p) => name(p) === first[0])]["Inventory on hand"][0].replace(".", "[.]") + " on hand, all of it promised[.]$").test(f[2]) : low(f[2]) === low(first[1])), "S4.1 the first book to run empty leads, and why: " + J([f, first]));
    const at = (r) => /^today/i.test(r[2]) ? 0 : +new Date(r[2]) || 9e15, sorted = empt.slice().sort((a, b) => at(a) - at(b));
    ok(empt.length === live.length && J(R.map((r) => [r[0], low(r[1])])) === J(sorted.map((r) => [r[0], low(r[2])])) && R.every((r, i) => r[3].startsWith(sorted[i][1] + " a day") && (sorted[i][3] === "-" || !/\d/.test(sorted[i][3]) || r[3].endsWith(sorted[i][3] + " promised"))), "S4.2 every book by the day it is empty, its rate and what is promised: " + J([R, sorted]));
    w.eval("planLotQuick('salt');render()"); const mv = list("When each book runs empty").map(said), was = mv.find((r) => r[0] === "Salt");
    const day = (r) => /^today/i.test(r[1]) ? 0 : +new Date(r[1].split(" was ")[0]) || 9e15; ok(/ was /.test(was[1]) && mv.every((r, i) => !i || day(mv[i - 1]) <= day(r)), "S4.6 a book a what-if lot moves stands by its new day: " + J(mv.map((r) => r.slice(0, 2)))); w.eval("planSet(Object.assign(planGet(),{lots:[]}));render()");
    const span = [...on().querySelectorAll(".phspan button")]; (span.find((b) => T(b) === "14 days") || on()).click();
    ok(span.length === 3 && T(on().querySelector(".phspan .on")) === "14 days" && list("The business").map(said)[0][0] === "Cash movement, 14 days", "S4.3 the days are chosen here: " + J([span.map(T), said(list("The business")[0])])); ([...on().querySelectorAll(".phspan button")][1] || on()).click();
    const c = Object.keys(F.tiles).find((k) => /^Cash movement/.test(k)), b = said(list("The business")[0]);
    ok(b[0] === c && b[1] === F.tiles[c][0].replace("-", "\u2212") && (tap(list("The business")[0]), $("phSheetTitle").textContent === "What lands, and when"), "S4.4 the cash movement is a row that opens what lands and when: " + J([b, $("phSheetTitle").textContent]));
    ok(J([...on().querySelectorAll(".chartbox canvas")].map((x) => x.id)) === J(["fwdStockChart", "fwdCashChart"]), "S4.5 and its two pictures stand under them");
    /* S5 */
    const O = D.laptop("sourcing"); D.show("sourcing"); const o = lede(), bought = list("What you have bought").map(said), keys = ["Bought to date", "Top supplier share", "Freight per unit", "Lost to defaults"];
    ok(o[1] + "/unit" === O.tiles["Effective cost"][0] && low(o[2]) === low(O.tiles["Effective cost"][1]) && J(pills()) === J(["Salt"]), "S5.1 what a unit costs today leads, on the book in view: " + J(o));
    ok(J(bought.map((r) => r.slice(0, 2))) === J(keys.map((k) => [k, O.tiles[k][0]])), "S5.2 then what was bought, from whom and what was lost: " + J(bought));
    open("pics:sourcing|salt"); ok(J([...body.querySelectorAll(".chartbox canvas")].map((x) => x.id)) === J([...O.e.querySelectorAll("canvas")].map((x) => x.id)) && J(D.drawn("pics:sourcing|salt").sort()) === J([...O.e.querySelectorAll("canvas")].map((x) => x.id).sort()) && !on().querySelector("canvas"), "S5.3 the lots' pictures are a sheet of their own: " + J([...body.querySelectorAll("canvas")].map((x) => x.id)));
    w.eval("setProdView('oil')"); ok(J(pills()) === J(["Oil"]) && low(lede()[2]) === low(D.laptop("sourcing").tiles["Effective cost"][1]), "S5.4 and another book is its own"); w.eval("setProdView('salt')");
    /* S6 */
    const gone = { inventory: lost(D, inv, "inventory"), forward: lost(D, F, "forward"), sourcing: lost(D, O, "sourcing") };
    ok(Object.values(gone).every((g) => g.read > 10 && !g.miss.length), "S6.1 every figure of the laptop's three pages is on the phone's, or in a sheet under them: " + J(gone));
    ok(D.same("inventory", inv.html) && D.same("forward", F.html) && D.same("sourcing", O.html), "S6.2 from 960px the three are the laptop's own, to the letter");
  } finally { w.close(); }
}
