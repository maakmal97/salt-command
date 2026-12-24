/* test/desk-phone-money.mjs: MONEY ON A PHONE (docs/desk-phone/plan.md, part 3): Receivables and Financials.
 * One party is one row whatever number of books it stands on, and one sheet says one period of a statement; the sums are the laptop's, so every
 * figure here is held to the laptop's own tables, a book at a time, and to its tiles.
 *   M1  Receivables leads with what is owed, gross, and what the ladder leaves of it
 *   M2  who owes: a party a row, its books summed, in the order the tables chase them, and what is wrong with it in its tone
 *   M3  what you owe, and what is agreed and has not moved
 *   M4  a party's sheet says each row of theirs; the ladder, the written off and the suppliers are a sheet each
 *   F1  Financials leads with the trading net, and its rows are the laptop's tiles, each split by book in its sheet
 *   F2  cash line by line and the month ahead, its three fields the laptop's, said again as one is typed
 *   F3  a book's statement one period at a time, every column of the laptop's table a choice
 *   F4  a phone's part leaves the book it read and the laptop's page as it found them
 * Every assertion is red under its own mutation (test/desk-phone-money.mutations.json). */
import { openMaster } from "../tools/payload.mjs";

/* the frozen book's last sale is 14 Oct 2026: the window reads the 16th, as test/desk-cleanup.mjs does, so no day that passes moves a figure */
const pinClock = (w) => { w.Date.now = () => Date.parse("2026-10-16T04:00:00Z"); };
const J = JSON.stringify, flat = (s) => String(s).replace(/\s+/g, " ").trim(), num = (s) => { const m = /[-\u2212]?[\d,]+(?:\.\d+)?/.exec(String(s)); return m ? +m[0].replace(/\u2212/, "-").replace(/,/g, "") : 0; };

export async function run({ ok }) {
  const { w } = await openMaster(undefined, { before: pinClock });
  try {
    const d = w.document, $ = (id) => d.getElementById(id), T = (e) => flat(e ? e.textContent : ""), live = JSON.parse(w.eval("JSON.stringify(liveBooks())")), on = () => d.querySelector(".sec.on .vpart");
    const frag = (h) => { const e = d.createElement("div"); e.innerHTML = h; return e; }, bookOf = (p, f) => frag(w.eval(`(()=>{const k=PROD;PROD=${J(p)};recompute();const h=${f}();PROD=k;recompute();return h;})()`)), name = (p) => w.eval(`PRODUCTS[${J(p)}].name`);
    const tap = (e) => e && e.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true })), body = $("phSheetBody"), sheet = $("phSheet");
    const heads = () => [...on().querySelectorAll(".amb-section--quiet")].map((h) => T(h.firstChild)), list = (head) => { const h = [...on().querySelectorAll(".amb-section--quiet")].find((x) => T(x.firstChild) === head), u = h && h.nextElementSibling; return u && u.matches(".amb-list--card") ? [...u.querySelectorAll(".amb-row")] : []; };
    const said = (r) => [T(r.querySelector(".amb-row__title")), T(r.querySelector(".amb-row__amount")), T(r.querySelector(".amb-row__trail .amb-row__sub")), T(r.querySelector(".amb-row__text > .amb-row__sub"))], open = (say) => { tap(on().querySelector(`[data-ph='${say}']`)); return lines(); }, lines = () => [...body.querySelectorAll(".amb-list > .amb-row")].map(said), sum = (l, i) => +l.reduce((t, r) => t + num(r[i]), 0).toFixed(2);
    const every = (l) => l.every((r) => r.matches("button[type=button][data-amb-open='phSheet']") && r.querySelector(".amb-row__more") && w.eval(`typeof PH[${J(r.dataset.ph.split(":")[0])}]`) === "function");
    w.eval("cloudMode=()=>true;qSyncState='server';renderRole();switchTab('receivables')");
    const wideR = on().innerHTML; w.eval("switchTab('financials')"); const wideF = on().innerHTML;

    /* what the laptop's tables say, a book at a time: the code that leads a cell, its date, its figures */
    const tables = live.map((p) => { const t = bookOf(p, "tabReceivables"), by = {}; t.querySelectorAll("table").forEach((x) => { let e = x, h = null; while (e && !h) { for (let q = e.previousElementSibling; q && !h; q = q.previousElementSibling) h = /^H[2-4]$/.test(q.tagName) ? q : [...q.querySelectorAll("h2,h3,h4")].pop(); e = e.parentElement; } by[T(h).replace(name(p), "Goods")] = [...x.tBodies[0].rows].map((r) => [...r.cells].map(T)).filter((r) => r[0] !== "Total").map((r) => [/^[A-Z0-9]+-[A-Z]+(?:-[A-Z])?(?=ordered| |$)/.exec(r[0])[0], r]); }); return [p, by]; });
    const rowsOf = (h) => [].concat(...tables.map(([p, by]) => (by[h] || []).map(([who, r]) => ({ p, who, r }))));
    const owe = rowsOf("Cash owed to you"), whoSum = (l, i) => { const o = {}; l.forEach((x) => { o[x.who] = +((o[x.who] || 0) + num(x.r[i])).toFixed(2); }); return o; }, G = whoSum(owe, 2), gross = Object.values(G).reduce((a, b) => a + b, 0), net = owe.reduce((a, x) => a + num(x.r[4]), 0);
    w.eval("PHONE_MQ.matches=true;switchTab('receivables')");
    /* M1 */
    const lede = () => [".amb-lede__label", ".amb-lede__figure", ".amb-lede__line"].map((c) => T(on().querySelector(c)));
    ok(owe.length > 3 && lede()[0] === "Owed to you" && num(lede()[1]) === gross, "M1.1 what is owed leads, gross, as the tables sum it: " + J([lede(), gross]));
    ok(new RegExp(`^${Object.keys(G).length} buyers, the oldest ${Math.max(...owe.map((x) => num(x.r[1].split(" ")[0])))} days\\. The ladder values it at ([\\d,]+)\\.$`).test(lede()[2]) && Math.abs(num(/at ([\d,]+)/.exec(lede()[2])[1]) - net) < 2, "M1.2 with how many owe it, since when, and what the ladder leaves: " + J([lede()[2], net]));
    /* M2 */
    const R = list("Who owes you"), over = new Set(owe.filter((x) => /over cap/.test(x.r[0])).map((x) => x.who));
    ok(R.length === Object.keys(G).length && R.every((r) => num(said(r)[1]) === G[said(r)[0]]), "M2.1 a party is one row, its books summed: " + J([R.map(said), G]));
    const old = {}; owe.forEach((x) => { old[x.who] = Math.max(old[x.who] || 0, num(x.r[1])); });
    ok(R.every((r, i) => !i || old[said(R[i - 1])[0]] >= old[said(r)[0]]) && new Set(Object.values(old)).size > 1, "M2.2 the oldest first: " + J([R.map((r) => said(r)[0]), old]));
    ok(over.size > 0 && R.every((r) => over.has(said(r)[0]) === (said(r)[2] === "Over cap") && (!said(r)[2] || !!r.querySelector(".amb-row__trail .amb-row__sub > .amb-neg"))), "M2.3 over cap, in the tone of what is wrong: " + J(R.map((r) => said(r)[2])));
    w.eval(`window.__oc=overCap;overCap=s=>s.customer!==${J(said(R[0])[0])}&&__oc(s);bookDirty();render()`); const late = list("Who owes you")[0];
    ok(old[said(late)[0]] > w.eval("RULES.holdDays") && said(late)[2] === "Late" && !!late.querySelector(".amb-row__trail .amb-row__sub > .amb-neg"), "M2.4 and late where it is only that: " + J(said(late)));
    w.eval("overCap=__oc;bookDirty();render()");
    const two = R.find((r) => /^2 books/.test(said(r)[3])), one = R.find((r) => !/books/.test(said(r)[3]));
    ok(!!two && new Set(owe.filter((x) => x.who === said(two)[0]).map((x) => x.p)).size === 2 && !!one && said(one)[3].startsWith(name(owe.find((x) => x.who === said(one)[0]).p) + ", unpaid "), "M2.5 the book, or how many: " + J([said(two || R[0])[3], said(one || R[0])[3]]));
    /* M3 */
    const goods = rowsOf("Goods you owe them"), pend = rowsOf("Pending orders"), Y = list("You owe"), A = list("Agreed, nothing moved"), P = whoSum(pend, 3);
    ok(goods.length > 0 && Y.length === new Set(goods.map((x) => x.who)).size && Y.every((r) => { const x = goods.find((g) => g.who === said(r)[0]); return x && said(r)[1] === x.r[2] && said(r)[2] === "worth " + x.r[3]; }), "M3.1 goods owed out, their units and what they are worth: " + J([Y.map(said), goods.map((x) => x.r)]));
    ok(A.length === Object.keys(P).length && A.length > 0 && A.every((r) => Math.abs(num(said(r)[1]) - P[said(r)[0]]) < 1.01), "M3.2 what is agreed and has not moved, a party a row: " + J([A.map(said), P]));
    w.eval("customerRefunds.push({party:'CM4-TO-R',amount:41,since:'2026-12-20',why:''});window.__po=poOwed;{const b=pPurch('salt').filter(x=>!x.defaulted&&!x.pending&&!x.cancelled)[0];window.__b=b;poOwed=x=>x===b?77:__po(x);}bookDirty();render()");
    const cash = list("You owe").map(said), sup = w.eval("__b.supplier");
    ok(cash.some((r) => r[0] === "CM4-TO-R" && r[1] === "41" && r[2] === "Refund") && cash.some((r) => r[0] === sup && r[1] === "77" && r[2] === "Bill") && /77 of bills unpaid/.test(said(list("Also").find((r) => said(r)[0] === "Suppliers"))[3]), "M3.3 a refund and a bill stand with the goods, and the bill with the suppliers: " + J(cash));
    w.eval("customerRefunds.pop();poOwed=__po;bookDirty();render()");
    const both = P && Object.keys(P)[0], rows0 = list("Agreed, nothing moved").map(said).filter((r) => r[0] === both);
    w.eval(`window.__ob=phOwedBook;phOwedBook=(p)=>{const r=__ob(p);if(p==='salt')r.rows.push({k:'agreed',who:${J(both)},date:'2026-10-15',book:'salt',g:0,rm:500,u:10,sup:1},{k:'loan',who:${J(both)},date:'2026-10-15',book:'salt',g:0,rm:90,u:0,cash:1},{k:'loan',who:${J(both)},date:'2026-10-15',book:'salt',g:0,rm:0,u:4});return r;};render()`);
    const ag = list("Agreed, nothing moved").map(said).filter((r) => r[0] === both), bor = list("You owe").map(said).filter((r) => r[0] === both && r[2] === "Borrowed");
    ok(rows0.length === 1 && ag.length === 2 && J(ag[0]) === J(rows0[0]) && ag[1][1] === "500" && ag[1][3].startsWith("Buying, "), "M3.5 what he buys from a party and what they buy are two rows, never one sum: " + J(ag));
    ok(J(bor.map((r) => r[1]).sort()) === J([w.eval("units(4)"), "90"].sort()), "M3.6 a loan of cash and one of goods are two rows: " + J(bor));
    const say = open("owed:" + both).filter((r) => /agreed/.test(r[3])).map((r) => r[3]); ok(say.some((s) => /^You buy, /.test(s)) && say.some((s) => /^They buy, /.test(s)), "M3.7 and their sheet says which way each goes: " + J(say)); w.eval("phOwedBook=__ob;render()");
    /* M4 */
    const who = said(two)[0], L = open("owed:" + who).filter((r) => /^worth /.test(r[2])), theirs = owe.filter((x) => x.who === who);
    ok($("phSheetTitle").textContent === who && L.length === theirs.length && sum(L, 1) === G[who] && theirs.every((x) => L.some((r) => r[0] === name(x.p) && r[1] === x.r[2] && r[2] === "worth " + x.r[4])), "M4.1 a party's sheet is every row of theirs, gross and what the ladder leaves: " + J([L, theirs.map((x) => x.r)]));
    const adm = body.querySelector(".phacts a.amb-pill"), rid = w.eval(`ridOf(arList.concat(sales).filter(s=>s.customer===${J(who)}&&outstandingOf(s)>0.009).sort((a,b)=>a.date<b.date?-1:1)[0])`);
    ok(!!adm && /row%2F/.test(adm.getAttribute("href")) && adm.getAttribute("href") === w.eval(`adminTo('row/'+${J(rid)})`), "M4.2 and Salt Admin opens on their oldest: " + J([adm && adm.getAttribute("href"), rid]));
    body.querySelector("[data-party]").click(); ok(w.eval("curTab") === "book" && w.eval("ledF.party") === who, "M4.3 their rows are the ledger's: " + J([w.eval("curTab"), w.eval("ledF.party")]));
    w.eval("switchTab('receivables')"); const also = () => list("Also").map(said), wo = JSON.parse(w.eval("JSON.stringify(sales.filter(s=>txWrittenOff(s)>0.009).map(txWrittenOff))"));
    const Ld = open("ladder"); ok(Ld.length === owe.length && sum(Ld, 1) === gross && Math.abs(sum(Ld.map((r) => [0, r[2].slice(6)]), 1) - net) < 0.01, "M4.4 the ladder says each claim and what it leaves: " + J(Ld));
    const W = open("written"), wr = also().find((r) => r[0] === "Written off"); ok(wo.length > 0 && W.length === wo.length && wr && num(wr[1]) === Math.round(wo.reduce((a, b) => a + b, 0)) && wr[3].startsWith(wo.length + " orders"), "M4.5 what is written off, counted, summed and said a row each: " + J([wr, W.length, wo]));
    w.eval("window.__pl=poLive;window.__pu=poOpenUnits;poLive=x=>x===__b||__pl(x);poOpenUnits=x=>x===__b?2:__pu(x);bookDirty();render()");
    const due = [].concat(...[...bookOf("salt", "tabReceivables").querySelectorAll("table")].filter((t) => T(t.tHead.rows[0].cells[2]) === "Unit due").map((t) => [...t.tBodies[0].rows].map((r) => [...r.cells].map(T)))), Su = open("suppliers"), sr = also().find((r) => r[0] === "Suppliers");
    ok(due.length === 1 && Su.length === 1 && Su[0][0] === due[0][0] && Su[0][1] === due[0][2] && Su[0][2] === "worth " + due[0][3] && sr[1] === due[0][3] && sr[2] === "On its way", "M4.6 what suppliers have on its way: " + J([sr, Su, due]));
    w.eval("poLive=__pl;poOpenUnits=__pu;bookDirty();render()");
    ok(every([...on().querySelectorAll(".amb-row")]), "M4.7 every row opens a sheet and says so");

    /* F1 */
    const tiles = Object.fromEntries([...frag(wideF).querySelectorAll(".kpi")].map((k) => [T(k.querySelector(".l")), [T(k.querySelector(".v")), T(k.querySelector(".n"))]]).reverse());
    w.eval("switchTab('financials')");
    ok(lede()[0] === "Trading net" && lede()[1] === tiles["Trading net"][0] && num(lede()[2]) > 0 && Math.abs(num(lede()[1]) - (num(/^([\d,]+) in/.exec(lede()[2])[1]) - num(/([\d,]+) out/.exec(lede()[2])[1]) - num((/([\d,]+) refunded/.exec(lede()[2]) || [0, 0])[1]))) < 2, "F1.1 the trading net leads, and its line adds up to it: " + J([lede(), tiles["Trading net"]]));
    const E = Object.fromEntries(list("Every book").map((r) => [said(r)[0], said(r)])), four = ["Revenue", "Gross margin", "Collected", "Spent on inventory"];
    ok(four.every((k) => E[k] && E[k][1] === tiles[k][0]) && tiles["Lost to suppliers"][1].startsWith(E["Lost to suppliers"][1] + " of ") && E["Lost to suppliers"][3].startsWith(tiles["Lost to suppliers"][0] + " of "), "F1.2 the rows are the laptop's tiles: " + J([E, tiles]));
    const split = four.map((k, i) => { const l = open("split:" + ["rev", "margin", "cash", "spend"][i]), want = tiles[k][1].split(" \u00b7 ").map((x) => /^(.*) (-?[\d,]+)$/.exec(x)).filter((m) => m && num(m[2])).map((m) => [m[1], m[2]]); return [k, $("phSheetTitle").textContent === k && J(l.map((r) => [r[0], r[1]])) === J(want), l.length, want.length]; });
    ok(split.every((x) => x[1] && x[2] > 3), "F1.3 and each splits by book as its tile did: " + J(split));
    const lost = open("lost"), lo = JSON.parse(w.eval("JSON.stringify(purchases.filter(p=>p.defaulted||p.writtenOff).map(poCash))")); ok(lost.length === lo.length && sum(lost, 1) === num(E["Lost to suppliers"][1]), "F1.4 what suppliers lost, a lot a line: " + J(lost));
    /* F2 */
    const minus = (s) => s.replace(/^-(?=\d)/, "\u2212"), cb = [...frag(w.eval("consoCashBlock()")).querySelectorAll("tbody tr")].map((r) => [...r.cells].map(T)), cl = open("cash");
    ok(cb.length > 2 && J(cl.map((r) => [r[0], r[1], r[3]])) === J(cb.map((r) => [r[0], minus(r[1]), r[2].charAt(0).toUpperCase() + r[2].slice(1)])) && cl.some((r) => r[1].startsWith("\u2212")), "F2.1 cash is the laptop's table, a line a row, a true minus: " + J(cl));
    const N = list("The next 30 days").map(said), M = () => JSON.parse(w.eval("JSON.stringify(planMonth(planGet()))")), f0 = (n) => w.eval(`fmt0(${n})`);
    ok(N.length === 2 && N[0][1] === f0(M().plan.rev) && N[1][1] === f0(M().plan.net) && /as the book runs$/.test(N[0][3]), "F2.2 the next 30 days, as the month ahead has them: " + J(N));
    open("month"); sheet.setAttribute("open", ""); const ids = (r) => [...r.querySelectorAll(".amb-fields input")].map((i) => i.id), mt = () => [...frag(w.eval("monthAhead()")).querySelectorAll("tbody tr")].map((r) => [...r.cells].map(T));
    ok(J(ids(body)) === J(ids(frag(w.eval("monthAhead()")))) && ids(body).length === 3 && lines().length === mt().length && lines().every((r, i) => r[0] === mt()[i][0] && num(r[1]) === num(minus(mt()[i][2]))), "F2.3 its sheet carries the three fields and every line of the table: " + J([ids(body), lines()]));
    const run = $("planRun"); run.focus(); run.value = "500"; run.dispatchEvent(new w.Event("input", { bubbles: true })); run.dispatchEvent(new w.Event("change", { bubbles: true }));
    const cost = lines().find((r) => r[0] === "Running costs"), left = lines().find((r) => r[0] === "Left after costs");
    ok($("planRun") !== run && $("planRun").value === "500" && d.activeElement === $("planRun") && num(cost[1]) === -500 && left[1] === f0(M().plan.net) && said(list("The next 30 days")[1])[3] === "500 of running costs off it", "F2.4 a field typed says the sheet and its row again, the field still in hand: " + J([cost, left, said(list("The next 30 days")[1])]));
    w.eval("planSet({dem:10})"); ok(T(body.querySelector(".amb-section--quiet")) === "With your changes" && lines().every((r) => /^as it runs /.test(r[2])), "F2.5 a change says what it moved from: " + J(lines()[0]));
    w.eval("planReset()"); sheet.removeAttribute("open");
    /* F3 */
    const O = list(heads().find((h) => /^Operating profit, CY \d{4}$/.test(h))), st = (p) => { const t = bookOf(p, "tabFinancials").querySelector("table.pgrid"), hd = [...t.tHead.rows[0].cells].map(T); return { hd, rows: [...t.tBodies[0].rows].filter((r) => !r.classList.contains("grp")).map((r) => { const c = r.cells[0].cloneNode(true), s = c.querySelector(".amb-table__sub"); if (s) s.remove(); return [T(c), [...r.cells].map((x) => { const y = x.cloneNode(true), e = y.querySelector("em"); if (e) e.remove(); return [minus(T(y)), T(e)]; })]; }) }; };
    ok(O.length === live.length && O.every((r, i) => { const t = st(live[i]), last = t.hd.length - 1, v = (k) => t.rows.find((x) => x[0] === k)[1][last]; return said(r)[0] === name(live[i]) && said(r)[1] === v("Operating profit")[0] && said(r)[3] === `${v("Revenue")[0]} of revenue, ${v("Gross margin")[1]} margin`; }), "F3.1 a book a row, its year's operating profit, revenue and margin off its own statement: " + J(O.map(said)));
    const s0 = st(live[0]); open("pl:" + live[0]); sheet.setAttribute("open", ""); const per = () => $("phPeriod");
    ok(J([...per().options].map((o) => o.value).sort()) === J(s0.hd.slice(1).sort()) && per().value === st(live[0]).hd.pop() && [...per().querySelectorAll("optgroup")].length === 4, "F3.2 every column of the statement is a period to choose, the year first: " + J([[...per().options].map((o) => o.value), s0.hd]));
    const bad = []; [...per().options].map((o) => o.value).forEach((v) => { per().value = v; per().dispatchEvent(new w.Event("change")); const t = st(live[0]), i = t.hd.indexOf(v), want = t.rows.filter((r) => r[1][i][0]).map((r) => [r[0], r[1][i][0], r[1][i][1]]), all = lines(), got = all.slice(0, want.length).map((r) => [r[0], r[1], r[2]]); if (per().value !== v || all[want.length][0] !== "Goods, per unit" || J(got) !== J(want)) bad.push([v, got.find((g, k) => J(g) !== J(want[k])), want.find((g, k) => J(g) !== J(got[k]))]); });
    ok(!bad.length, "F3.3 and each says its own column, line for line: " + J(bad.slice(0, 2)));
    const hs = [...body.querySelectorAll(".amb-section--quiet")].map(T), K = bookOf(live[0], "tabFinancials").querySelector("details.obsec");
    ok(hs[0] === "Profit and loss" && hs.length >= 4 && hs.includes("The cost of doing business") && lines().filter((r) => / a unit$/.test(r[2]) && /^At /.test(r[3])).length === K.querySelectorAll("tbody tr").length, "F3.4 with its groups for heads, and what an order costs and earns after them: " + J(hs));
    sheet.removeAttribute("open"); w.eval("phPer=''");
    open("pl:" + live[1]); ok($("phSheetTitle").textContent === name(live[1]) && lines()[0][1] === st(live[1]).rows[0][1].pop()[0], "F3.5 a book's row opens that book's: " + J([$("phSheetTitle").textContent, lines()[0]]));
    ok(every([...on().querySelectorAll(".amb-row")]), "F3.6 every row opens a sheet and says so");
    /* F4 */
    w.eval("render()"); const state = () => w.eval("JSON.stringify([PROD,currentStock,supRecovGross,arList.length,pricedSales.length])"), was = state(); open("pl:" + live[2]); open("month"); w.eval("phOwedAll()");
    ok(state() === was && w.eval("PROD") === live[0], "F4.1 the book read is put back: " + J([was, state()]));
    w.eval("PHONE_MQ.matches=false;switchTab('receivables')"); const r2 = on().innerHTML; w.eval("switchTab('financials')");
    ok(r2 === wideR && on().innerHTML === wideF && !/data-ph=/.test(r2 + on().innerHTML), "F4.2 from 960px both parts are the laptop's own, to the letter");
  } finally { w.close(); }
}
