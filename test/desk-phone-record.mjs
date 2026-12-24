/* test/desk-phone-record.mjs: RECORD ON A PHONE (docs/desk-phone/plan.md, part 7): the ledger and the analysis.
 *   L1  the ledger: what is written leads, then a row an order under its day, newest first, and a row a month
 *   L2  found by code, state and book, a month opened from its row, and cleared again; a long list is shown sixty at a time
 *   L3  an order's sheet: what it is, what moved and when, as the laptop's own card has it
 *   L4  an E-code, a row and a party named anywhere open here on a phone
 *   A1  Analysis: the margin leads, what it cost and who it leans on, and a row for each thing read further
 *   A2  a correction warned of is hidden from its sheet, on this device alone
 *   A3  no figure of Analysis is lost, and from 960px both parts are the laptop's
 * Every assertion is red under its own mutation (test/desk-phone-record.mutations.json). */
import { phoneDesk, lost, J } from "./desk-phone-kit.mjs";

export async function run({ ok }) {
  const D = await phoneDesk(), { w, d, T, on, body, sheet, $, E, said, list, lines, open, lede, pills, heads, tap, f0, u } = D;
  try {
    const G = D.laptop("ledger"), all = E("ledgerAll().map((t,i)=>({c:'E'+(i+1),who:t.who,date:t.date||'',q:t.qty,total:t.total,buy:!!t._buy,rid:ridOf(t),p:ledgerProdOf(t),st:(t._buy?ledgerBuy(t._buy):txStat(t)).order,cost:t.qty*costOf(t),pend:ledIsPend(t)}))"), back = all.slice().reverse();
    const sell = (l) => l.filter((x) => !x.buy && x.st !== "Cancelled"), S = E("ledTotals(ledgerAll())"), dmy = (s) => s.slice(8, 10) + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][+s.slice(5, 7) - 1] + " " + s.slice(0, 4), quiet = () => [...on().querySelectorAll(".amb-section--quiet")].map(T), codes = () => [...on().querySelectorAll("[data-ph^='entry:']")].map((r) => r.dataset.ph.slice(6));
    /* L1 */
    D.show("ledger"); const L = lede(), wide = T(G.e).includes("Written" + L[1]);
    ok(wide && L[0] === "Written" && L[2] === `${S.sellN} orders, ${S.buyN} lots bought for ${f0(S.bought)}.`, "L1.1 what is written leads, with the orders and the lots: " + J([L, wide]));
    const now = back.filter((x) => !x.date || x.date >= "2026-10-10"), days = [...new Set(now.map((x) => (x.pend ? "Agreed, nothing moved" : x.date)))], Q = quiet();
    ok(now.length > 10 && J(codes()) === J(now.map((x) => x.c)) && J(Q.slice(0, days.length)) === J(days.map((x) => (/^\d{4}/.test(x) ? dmy(x) : x))), "L1.2 the last seven days, newest first, under their days, what is only agreed before them: " + J([codes().slice(0, 7), Q.slice(0, days.length)]));
    const rowOf = (c) => said(on().querySelector(`[data-ph='entry:${c}']`)), done = now.find((x) => !x.buy && x.st === "Completed" && x.total > 0), can = now.find((x) => x.st === "Cancelled"), lot = now.find((x) => x.buy && x.st !== "Cancelled"), opn = now.find((x) => /^Open/.test(x.st)), pend = now.find((x) => x.pend);
    ok(J(rowOf(done.c)) === J([`${done.who}, ${u(done.q)}`, f0(done.total), Math.round((done.total - done.cost) / done.total * 100) + "% margin", done.c]) && rowOf(lot.c)[2] === "" && rowOf(lot.c)[3] === lot.c + ", bought", "L1.3 an order is who, how much, its total and its margin; a lot is said to be bought: " + J([rowOf(done.c), rowOf(lot.c)]));
    ok(rowOf(opn.c)[3].startsWith(opn.c + ", open") && !!on().querySelector(`[data-ph='entry:${opn.c}'] .amb-warn`) && rowOf(can.c)[3] === can.c + ", cancelled" && rowOf(can.c)[2] === "" && !!on().querySelector(`[data-ph='entry:${can.c}'] s`) && rowOf(pend.c)[2] === "", "L1.4 one still open says so in its tone, one cancelled is struck through, neither has a margin it did not earn: " + J([rowOf(opn.c), rowOf(can.c), rowOf(pend.c)]));
    const mons = [...new Set(back.filter((x) => x.date).map((x) => x.date.slice(0, 7)))].sort().reverse(), M = list("Every month").map(said), sep = all.filter((x) => x.date.startsWith("2026-09"));
    ok(M.length === mons.length && M[1][0] === "Sep 2026" && M[0][0] === "Oct 2026" && M[0][1] === f0(E("ledTotals(ledgerAll().filter(t=>(t.date||'').startsWith('2026-10')))").written) && M[1][1] === f0(E("ledTotals(ledgerAll().filter(t=>(t.date||'').startsWith('2026-09')))").written) && M[1][3].startsWith(sell(sep).length + " orders"), "L1.5 then a row a month, each whole: " + J(M));
    ok(on().querySelectorAll("canvas").length === 1 && !on().querySelector("table"), "L1.6 the day by day picture stands, the sortable table does not");
    /* L2 */
    const set = (id, v, ev) => { const e = $(id); if (!e) return; e.value = v; e.dispatchEvent(new w.Event(ev || "change", { bubbles: true })); };
    list("Every month")[1].click(); const want = sep.slice().reverse().map((x) => x.c), at60 = codes();
    ok(want.length > 60 && J(at60) === J(want.slice(0, 60)) && lede()[0] === "Written, of what is shown" && / Sep 2026\.$/.test(lede()[2]) && lede()[1] === M[1][1], "L2.1 a month opens from its row, sixty rows at a time, and the figure over it is what is shown: " + J([want.length, at60.length, lede()]));
    [...on().querySelectorAll(".phacts .amb-pill")].find((b) => /^Show/.test(T(b))).click(); ok(codes().length === Math.min(want.length, 120), "L2.2 and the rest when asked: " + J(codes().length));
    if ($("ledClear")) $("ledClear").click(); ok(J(codes()) === J(now.map((x) => x.c)) && !$("ledClear") && lede()[0] === "Written", "L2.3 cleared, it is the book again: " + J(codes().length)); w.eval("ledF=phLedClear();render()");
    set("ledState", "Open"); const op = codes(); ok(op.length > 0 && J(op) === J(back.filter((x) => /^Open/.test(x.st)).map((x) => x.c)), "L2.4 by state, over the whole book: " + J(op)); set("ledState", "");
    set("ledProduct", "oil"); const oil = back.filter((x) => x.p === "oil"); ok(oil.length > 0 && J(codes()) === J(oil.slice(0, 60).map((x) => x.c)), "L2.5 by book: " + J([codes().length, oil.length])); set("ledProduct", "");
    set("ledQ", done.c, "input"); await new Promise((r) => setTimeout(r, 700)); ok(codes().includes(done.c) && codes().length < 5, "L2.6 and by code as it is typed: " + J(codes())); $("ledClear").click();
    w.eval(`goParty(${J(done.who)})`); ok(codes().length > 0 && codes().every((c) => all[+c.slice(1) - 1].who === done.who) && lede()[2].endsWith(` ${done.who}.`), "L2.7 one party's rows, said to be theirs: " + J(lede())); $("ledClear").click();
    set("ledState", "Default"); set("ledProduct", "candy"); ok(!codes().length && quiet()[0] === "Nothing matches", "L2.8 and none is said: " + J(quiet()[0])); $("ledClear").click();
    /* L3: held to the card the laptop draws of the same row */
    const card = G.e.querySelector("#ent-" + done.c), l3 = open("entry:" + done.c), get = (k) => (l3.find((r) => r[0] === k) || []);
    ok($("phSheetTitle").textContent === `${done.c}, ${done.who}` && l3[0][1] === u(done.q) && l3[0][3] === "Sold " + dmy(done.date) && get("Total")[1] === f0(done.total) && get("Margin")[3] === Math.round((done.total - done.cost) / done.total * 100) + "% of the total", "L3.1 an order's sheet says what it is, its total and its margin: " + J(l3.slice(0, 5)));
    const steps = [...card.querySelectorAll(".lmove")].map((m) => T(m.querySelector(".etype"))), at = heads().indexOf("What moved, and when"), mv = [...[...body.querySelectorAll(".amb-section--quiet")][at].nextElementSibling.children].map(said);
    ok(steps.length > 0 && J(mv.map((r) => r[0])) === J(steps), "L3.2 then what moved, a step a line, as its card has them: " + J([mv, steps]));
    const corr = all.map((x) => x.c).find((c) => { const k = G.e.querySelector("#ent-" + c); return k && k.querySelector(".chg i"); }), ch = T(G.e.querySelector("#ent-" + corr + " .chg i")); w.eval(`goEnt(${J(corr)})`); const cl = lines().find((r) => r[0] === "Correction");
    ok(!!corr && !!cl && cl[3].toLowerCase().includes(ch.toLowerCase() + " ") && / to /.test(cl[3]) && !/\u2192/.test(cl[3]), "L3.3 a correction says what was changed, from what to what: " + J([corr, cl]));
    w.eval("phShut()"); open("entry:" + opn.c); const lo = lines(), g2 = (k) => (lo.find((r) => r[0] === k) || [])[1], tx = E(`(()=>{const t=ledgerAll()[${+opn.c.slice(1) - 1}];return {d:units(txEffDeliv(t)),p:fmt0(txPaid(t))};})()`);
    ok(g2("Handed over") === tx.d && g2("Paid") === tx.p, "L3.4 how far each side of it has come: " + J([lo.slice(0, 5), tx]));
    const ow = E("(()=>{const l=ledgerAll(),i=l.findIndex(t=>!t._buy&&/^Open/.test(txStat(t).order)&&txPaid(t)<t.total-0.01);return i<0?null:{c:'E'+(i+1),p:fmt0(txPaid(l[i])),t:fmt0(l[i].total)};})()"); w.eval(`goEnt(${J(ow && ow.c)})`); ok(!!ow && ow.p !== ow.t && lines().find((r) => r[0] === "Paid")[1] === ow.p, "L3.4 one not paid in full says what was paid: " + J([ow, lines().slice(0, 5)])); w.eval("phShut()");
    open("entry:" + lot.c); const lb = lines(); ok(/^Bought /.test(lb[0][3]) && lb.some((r) => r[0] === "Received") && !lb.some((r) => r[0] === "Margin"), "L3.5 a lot was bought and received, and has no margin: " + J(lb.slice(0, 5)));
    const stood = all.map((x) => [x.c, x.who]).filter(([, who], i, l) => l.findIndex((y) => y[1] === who) === i).map(([c, who]) => { w.eval(`phFill(${J("entry:" + c)})`); return [who, !!body.querySelector("[data-ph^='owed:']"), w.eval(`!!PH.owed(${J(who)})`)]; });
    ok(stood.some((x) => !x[2]) && stood.some((x) => x[2]) && stood.every((x) => x[1] === x[2]), "L3.8 the way to where a party stands is there only where the book has something to say: " + J(stood.filter((x) => x[1] !== x[2])));
    open("entry:" + done.c); const ways = [...body.querySelectorAll(".phacts > *")];
    ok(ways[0].getAttribute("href") === w.eval(`adminTo('row/'+${J(done.rid)})`) && ways[1].dataset.ph === "owed:" + done.who && ways[2].dataset.party === done.who && E("ledF.q+ledF.party") === "", "L3.6 and the ways on: Salt Admin, where they stand, their rows; the list behind it is as it was: " + J(ways.map((x) => x.outerHTML.slice(0, 90))));
    ways[2].click(); ok(D.shuts() > 0 && E("ledF.party") === done.who && codes().length > 0, "L3.7 their rows shuts the sheet over them"); $("ledClear").click();
    /* L4 */
    w.eval("switchTab('today')"); w.eval(`goEnt(${J(lot.c)})`); ok(sheet.open !== false && $("phSheetTitle").textContent.startsWith(lot.c + ", ") && E("curTab") === "today", "L4.1 an E-code named anywhere opens its sheet where he stands: " + J($("phSheetTitle").textContent));
    w.eval(`goEnt(${J(done.c)})`); const deep = !$("phSheetBack").hidden; $("phSheetBack").click(); ok(deep && $("phSheetTitle").textContent.startsWith(lot.c + ", ") && $("phSheetBack").hidden, "L4.2 one named in a sheet opens over it, with a way back"); w.eval("phShut()");
    w.eval(`goRid(${J(done.rid)})`); ok($("phSheetTitle").textContent.startsWith(done.c + ", ") && E("curTab") === "today", "L4.3 and a row named by its id: " + J($("phSheetTitle").textContent)); w.eval("phShut()");
    w.eval("switchTab('ledger')"); $("ledQ").focus(); const f1 = d.activeElement === $("ledQ"); ok(f1, "L4.4 the find field takes the focus");
    /* A1 */
    const A = D.laptop("analysis"); D.show("analysis"); const a = lede(), t = A.tiles, C = list("What it cost").map(said), R = list("Read more");
    ok(J(a) === J(["Gross margin, Salt", t["Gross margin"][0], t["Gross margin"][1] + "."]) && J(pills()) === J(["Salt"]), "A1.1 the margin leads, of what was sold, on the book in view: " + J(a));
    ok(J(C.map((r) => r.slice(0, 2))) === J(["Non-revenue salt", "Days with an empty inventory", "Top three buyers"].map((k) => [k, t[k][0]])), "A1.2 then what it cost and who it leans on: " + J(C));
    ok(R.length >= 4 && R.every((r) => w.eval(`phFill(${J(r.dataset.ph)})`) && $("phSheetTitle").textContent === said(r)[0] && T(body).length > 40), "A1.3 a row for each thing read further, each opening it: " + J(R.map((r) => said(r)[0])));
    ok(J([...on().querySelectorAll(".prodblock[data-prod='salt'] .chartbox canvas")].map((x) => x.id)) === J([...A.e.querySelectorAll("canvas")].map((x) => x.id)) && [...on().querySelectorAll(".prodblock .amb-section--quiet")].length === 4, "A1.4 and its four pictures, each under its head");
    const lag = R.find((r) => /^How long between/.test(T(r))); tap(lag); ok(!/Red marks/.test(T(body)) && /these are floors/.test(T(body)) && lines().length > 40, "A1.5 no sentence explains a colour the lines do not wear: " + J(T(body).slice(0, 160)));
    /* A2 */
    const warn = () => [...body.querySelectorAll("li .amb-pill")], cr = R.find((r) => /^Potential correction/.test(T(r))); w.eval("window.__da=deskAsk;deskAsk=async()=>true"); sheet.setAttribute("open", ""); tap(cr); const n0 = warn().length, whom = lines()[0][0]; warn()[0].click(); await new Promise((r) => setTimeout(r, 60)); const again = [...body.querySelectorAll(".phacts .amb-pill")].find((b) => /deleted|removed/i.test(T(b)));
    ok(n0 > 1 && T(warn()[0]) === "Delete warning" && warn().length === n0 - 1 && sheet.hasAttribute("open") && T(list("Read more")[0]).includes(`${n0 - 1} active`), "A2.1 a warning is hidden from its line, and the list says so at once: " + J([n0, warn().length, whom, T(list("Read more")[0])]));
    ok(!!again && (again.click(), [...body.querySelectorAll(".amb-pill")].some((b) => T(b) === "Restore warning")), "A2.2 and it can be shown and restored from the same sheet: " + J(again && T(again)));
    w.eval("anCorrectionShowDeleted=false;deskAsk=__da;phShut()");
    /* A3 */
    const A2 = D.laptop("analysis"), gone = lost(D, A2, "analysis"); ok(gone.read > 60 && gone.miss.join() === "", "A3.1 every figure of the laptop's Analysis is on the phone's, or in a sheet under it: " + J(gone));
    w.eval("ledOlder=false;phLedN=PH_LEDN"); ok(D.same("ledger", G.html) && D.same("analysis", A2.html), "A3.2 from 960px both are the laptop's own, to the letter");
  } finally { w.close(); }
}
