/* test/desk-phone-clients.mjs: CLIENTS ON A PHONE (docs/desk-phone/plan.md, part 4), and the one sheet a client has wherever they are named.
 * Who to call next, read off the board's own split, and what the laptop studies in tables a row each that opens its list.
 *   C1  the lede is the profit waiting with those due, and what comes before it
 *   C2  the lists: chase, due, lapsing and coming up are the split's, each in its order, with its own figure
 *   C3  the book of buyers: each row's figure is the laptop's tile or table, and its sheet the list behind it
 *   C4  a client's sheet: what they owe on every book, and on each book they buy their habit, their size and price, and what to do
 *   C5  all of them, found by code; a row in a sheet opens in the same sheet, and Back returns to it
 *   C6  the book in view is chosen here, and from 960px the part is the laptop's
 * Every assertion is red under its own mutation (test/desk-phone-clients.mutations.json). */
import { openMaster } from "../tools/payload.mjs";

/* the frozen book's last sale is 14 Oct 2026: the window reads the 16th, as test/desk-cleanup.mjs does, so no day that passes moves a figure */
const pinClock = (w) => { w.Date.now = () => Date.parse("2026-10-16T04:00:00Z"); };
const J = JSON.stringify, flat = (s) => String(s).replace(/\s+/g, " ").trim(), num = (s) => { const m = /[-\u2212]?[\d,]+(?:\.\d+)?/.exec(String(s)); return m ? +m[0].replace(/\u2212/, "-").replace(/,/g, "") : 0; };

export async function run({ ok }) {
  const { w } = await openMaster(undefined, { before: pinClock });
  try {
    const d = w.document, $ = (id) => d.getElementById(id), T = (e) => flat(e ? e.textContent : ""), on = () => d.querySelector(".sec.on .vpart"), body = $("phSheetBody"), sheet = $("phSheet"), E = (s) => JSON.parse(w.eval(`JSON.stringify(${s})`)), f0 = (n) => w.eval(`fmt0(${n})`), u = (n) => w.eval(`units(${n})`);
    const tap = (e) => e && e.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true })), said = (r) => [T(r.querySelector(".amb-row__title")), T(r.querySelector(".amb-row__amount")), T(r.querySelector(".amb-row__trail .amb-row__sub")), T(r.querySelector(".amb-row__text > .amb-row__sub"))];
    const list = (head) => { const h = [...on().querySelectorAll(".amb-section--quiet")].find((x) => T(x.firstChild).startsWith(head)), l = h && h.nextElementSibling; return l && l.matches(".amb-list--card") ? [...l.querySelectorAll(".amb-row")] : []; };
    const lines = () => [...body.querySelectorAll(".amb-list > li")].map((r) => said(r)), open = (say) => { tap(on().querySelector(`[data-ph='${say}']`)); return lines(); }, frag = (h) => { const e = d.createElement("div"); e.innerHTML = h; return e; };
    w.eval("cloudMode=()=>true;qSyncState='server';renderRole();setProdView('salt');switchTab('concentration')");
    const wide = on().innerHTML, lap = frag(wide), tiles = Object.fromEntries([...lap.querySelectorAll(".kpi")].map((k) => [T(k.querySelector(".l")), [T(k.querySelector(".v")), T(k.querySelector(".n"))]]));
    const S = E("(()=>{const S=approachSplit(),x=l=>l.map(r=>({id:r.id,profit:r.profit,debt:r.debt,late:r.late,since:r.since}));return {chase:x(S.chase),due:x(S.dueNow),lapsing:x(S.lapsing),soon:S.soon.map(r=>({id:r.id,profit:r.profit,late:r.late,on:r.dd.toISOString().slice(0,10)})),dueRM:S.dueRM,lapseRM:S.lapseRM,n:concentration().n};})()");
    w.eval("PHONE_MQ.matches=true;render()");
    /* C1 */
    const lede = () => [".amb-lede__label", ".amb-lede__figure", ".amb-lede__line"].map((c) => T(on().querySelector(c)));
    ok(S.due.length > 1 && J(lede().slice(0, 2)) === J([`Profit waiting, ${S.due.length} buyers due`, f0(S.dueRM)]), "C1.1 the profit waiting with those due leads: " + J([lede(), S.dueRM]));
    ok(S.chase.length > 0 && S.lapsing.length > 1 && lede()[2] === `${S.chase.length} owe${S.chase.length === 1 ? "s" : ""} first. ${S.lapsing.length} are lapsing, worth ${f0(S.lapseRM)}.`, "C1.2 and what comes before it, and what is slipping: " + J(lede()[2]));
    /* C2 */
    const C = list("Chase first").map(said), D = list("Due now").map(said), N = list("Coming up").map(said);
    ok(J(C.map((r) => r.slice(0, 3))) === J(S.chase.map((x) => [x.id, f0(x.debt), "Owes"])) && !!list("Chase first")[0].querySelector(".amb-row__sub > .amb-neg"), "C2.1 who owes comes first, what they owe in its tone: " + J(C));
    ok(J(D.map((r) => r.slice(0, 2))) === J(S.due.map((x) => [x.id, f0(x.profit)])) && D.every((r, i) => r[3] === `${S.due[i].late} day${S.due[i].late === 1 ? "" : "s"} past their habit`), "C2.2 who is due, how far past and what they would earn: " + J(D));
    const sum = (l) => l.reduce((a, x) => a + x.profit, 0);
    w.eval("window.__as=approachSplit;approachSplit=()=>{const S=__as();return Object.assign({},S,{lapsing:S.lapsing.concat(S.soon.slice(0,2))});};render()");   /* the fixture has three lapsing on that day: two more, so the fourth row stands */
    const five = S.lapsing.concat(S.soon.slice(0, 2)), rest = five.slice(3), L = list("Lapsing").map(said);
    ok(rest.length > 1 && L.length === 4 && J(L.slice(0, 3).map((r) => r[0])) === J(five.slice(0, 3).map((x) => x.id)) && L[3][0] === `${rest.length} more lapsing` && L[3][1] === f0(sum(rest)) && J(open("lapsing").map((r) => [r[0], r[1]])) === J(five.map((x) => [x.id, f0(x.profit)])), "C2.3 three who are lapsing, the rest counted and summed, and all of them in the sheet: " + J(L));
    w.eval("approachSplit=__as;render()");
    const today = S.soon.filter((x) => x.late === 0), later = S.soon.filter((x) => x.late !== 0), nl = N[N.length - 1], byDay = open("soon");
    ok(later.length > 1 && N.length === today.length + 1 && nl[0] === `${later.length} buyers in five weeks` && nl[1] === f0(sum(later)) && J(byDay.map((r) => r[0])) === J(S.soon.map((x) => x.id)) && body.querySelectorAll(".amb-section--quiet").length === new Set(S.soon.map((x) => x.on)).size, "C2.4 who falls due in five weeks, today's by name, and the days in the sheet: " + J([N, byDay.length]));
    /* C3 */
    const B = Object.fromEntries(list("The book of buyers").map((r) => [said(r)[0], said(r)])), big = [...lap.querySelectorAll(".apside .apbig")].map(T), sub = [...lap.querySelectorAll(".apside .apsub")].map(T), held = Object.values(B).find((r) => /habit held$/.test(r[0]));
    ok(!!held && held[1] === big[0] && held[3] === sub[0] && J(open("held").map((r) => [r[1], r[3]])) === J([[big[0], sub[0]], [big[1], sub[1]]]), "C3.1 how many due dates were met, last month and this: " + J([held, big, sub]));
    const conc = E("concentration().bc.map(x=>({id:x.id,rev:x.rev,margin:x.margin,n:x.n||0,kg:x.kg}))"), codes = (l) => l.map((x) => x.id);
    ok(B["Carry 80% of revenue"][1] === tiles["Carry 80% of revenue"][0] && J(open("carry").map((r) => r[0])) === J(codes(conc.slice(0, +tiles["Carry 80% of revenue"][0]))), "C3.2 the few who carry it, and who they are: " + J(B["Carry 80% of revenue"]));
    ok(B["Bought once only"][1] === tiles["Bought once only"][0] && J(open("once").map((r) => r[0]).sort()) === J(codes(conc.filter((x) => x.n === 1)).sort()) && B["Thin margin"][1] === tiles["Thin margin"][0] && J(open("thin").map((r) => r[0])) === J(codes(conc.filter((x) => x.rev > 0 && x.margin / x.rev < 0.2))), "C3.3 bought once, and thin, each with its list: " + J([B["Bought once only"], B["Thin margin"]]));
    const rw = E("customerRewards().map(r=>({id:r.id,free:r.free}))"), hold = rw.filter((r) => r.free > 0.009), rs = open("rewards");
    ok(hold.length > 0 && B["Rewards held"][1] === u(+hold.reduce((a, r) => a + r.free, 0).toFixed(2)) && rs.length === rw.length && J(rs.slice(0, hold.length).map((r) => [r[0], r[1]])) === J(hold.map((r) => [r.id, u(r.free)])), "C3.4 what buyers hold, and everyone's count: " + J([B["Rewards held"], rs.slice(0, 2)]));
    const hb = [...lap.querySelectorAll("#ckHabits tbody tr")].map((r) => [...r.cells].map(T)), weeks = [...lap.querySelectorAll("#ckBuyers tbody tr")].map((r) => [...r.cells].map(T)), rg = open("regulars"), nw = open("fresh");
    ok(hb.length > 1 && J(rg.slice(0, hb.length).map((r) => [r[0], r[1]])) === J(hb.map((r) => [r[0], r[4]])) && rg.every((r) => /^a month, (due|late|lapsed)$/.test(r[2])) && +B["Regulars to see"][1] === rg.length, "C3.5 the regulars who are due, late or lapsed, and what each is worth a month: " + J([B["Regulars to see"], rg[0], hb[0]]));
    ok(weeks.length === 8 && nw.length === 8 && J(nw.map((r) => r[1])) === J(weeks.map((r) => r[1])) && +B["New buyers"][1] === weeks.reduce((a, r) => a + +r[1], 0), "C3.6 new buyers by week: " + J([B["New buyers"], nw[0]]));
    open("pct"); ok(T(body) .startsWith(T(lap.querySelector("#pctLine"))) && body.querySelector("a.amb-pill").getAttribute("href") === w.eval("adminTo('customers/accounts')"), "C3.7 what each holds, set on Salt Admin: " + J(T(body).slice(0, 80)));
    /* C4 */
    const who = S.chase[0].id, x = E(`approachSplit().chase[0]`), l4 = open("owed:" + who), hs = () => [...body.querySelectorAll(".amb-section--quiet")].map(T), get = (k) => l4.find((r) => r[0] === k) || [];
    ok($("phSheetTitle").textContent === who && hs()[0] === "Owes you" && hs().includes("On Salt") && T(body.querySelector(".phwhy")) === `Collect ${f0(x.debt)} first. A chase comes before an offer.` && !!body.querySelector(".phwhy > .amb-neg"), "C4.1 what they owe first, and that it comes before an offer: " + J([hs(), T(body.querySelector(".phwhy"))]));
    ok(get("Usual lot")[1] === u(x.q) && get("Their price")[1] === f0(x.total) && get("Would earn")[1] === f0(x.profit) && get("Revenue")[1] === f0(conc.find((c) => c.id === who).rev), "C4.2 their size, price, what it would earn and their revenue, as the engine has them: " + J(l4));
    const z = E("(()=>{const S=approachSplit(),x=S.dueNow.concat(S.lapsing).find(r=>r.q>1);return {id:x.id,q:x.q,total:x.total,per:x.perUnit};})()"); w.eval(`phFill('owed:'+${J(z.id)})`); const zl = lines().find((r) => r[0] === "Their price");
    ok(z.q > 1 && zl[1] === f0(z.total) && zl[3] === w.eval(`fmt(${z.per})`) + " a unit", "C4.2 the lot's price over the unit's, where the lot is more than one: " + J([z, zl]));
    const due = S.due[0]; const l5 = open("owed:" + due.id), y = E("approachSplit().dueNow[0]");
    ok(T(body.querySelector(".phwhy")) === `${due.late} day${due.late === 1 ? "" : "s"} past their habit. Offer ${u(y.q)} at ${f0(y.total)}.` && l5.find((r) => r[0] === "Buys every")[1] === w.eval(`nDays(${y.cad.med})`), "C4.3 one who is due is offered their own lot at their own price: " + J(T(body.querySelector(".phwhy"))));
    const last = E(`pricedSales.filter(s=>POSITION_ENGINE.ownsCode(${J(due.id)},s.customer)&&!s.cancelled&&s.qty>0).sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0).slice(0,3).map(s=>[fmt0(s.total),units(s.qty)])`), at = hs().indexOf("Last orders on Salt");
    ok(last.length > 1 && at > 0 && J([...[...body.querySelectorAll(".amb-section--quiet")][at].nextElementSibling.children].map((r) => said(r).slice(1, 3))) === J(last), "C4.4 with their last three orders: " + J(last));
    ok([...body.querySelectorAll(".phacts a")].some((a) => a.getAttribute("href") === w.eval(`adminTo('acct/'+${J(due.id)})`)) && body.querySelector("[data-party]").dataset.party === due.id, "C4.5 and the ways to their rows and their account");
    const other = E("(()=>{const by=eachBook(()=>byCustomer().map(x=>x.id));return Object.values(by).reduce((o,l)=>{l.forEach(i=>{o[i]=(o[i]||0)+1;});return o;},{});})()"), two = conc.map((c) => c.id).find((i) => other[i] > 1); w.eval(`phFill('owed:'+${J(two)})`);
    ok(!!two && hs().filter((h) => /^On /.test(h)).length === other[two] && hs().find((h) => /^On /.test(h)) === "On Salt" && w.eval("PROD") === "salt", "C4.6 each book they buy, the one in view first: " + J([two, hs()]));
    /* C5 */
    const all = open("clients"), find = $("phFind"), shown = () => [...body.querySelectorAll(".amb-list > li")].filter((r) => !r.hidden).map((r) => said(r)[0]);
    ok(all.length === S.n && J(all.map((r) => r[1])) === J(conc.map((c) => f0(c.rev))) && T(on().querySelector(".amb-lede__acts > .amb-pill")) === `All ${S.n} clients`, "C5.1 all of them, by revenue: " + J([all.length, S.n]));
    const fr = conc.map((c) => c.id).find((c) => /-R$/.test(c) && !E(`phOwedAll()&&[].concat(...Object.values(phOwedAll()).map(b=>b.rows)).some(r=>r.who===${J(c)})`)), fl = (w.eval(`phFill(${J("owed:" + fr)})`), T(body));
    ok(!!fr && fl.startsWith(`Bought for a friend, on the account of ${fr.slice(0, -2)}.`) && /Revenue/.test(fl) && [...body.querySelectorAll("a")].some((a) => a.getAttribute("href") === w.eval(`adminTo('acct/'+${J(fr.slice(0, -2))})`)), "C5.6 what is bought for a friend opens the account it stands on: " + J([fr, fl.slice(0, 90)])); open("clients");
    const q = who.slice(0, 3).toLowerCase(); find.value = q; find.dispatchEvent(new w.Event("input", { bubbles: true }));
    ok(J(shown()) === J(conc.map((c) => c.id).filter((c) => c.toLowerCase().includes(q))) && $("phNone").hidden, "C5.2 found by code as it is typed: " + J(shown()));
    sheet.setAttribute("open", ""); const back = $("phSheetBack"), was = back.hidden, row = body.querySelector(`[data-ph='owed:${who}']`); tap(row);
    ok(was && !back.hidden && $("phSheetTitle").textContent === who && d.activeElement === back, "C5.3 one of them opens in the same sheet, with a way back: " + J([was, back.hidden, $("phSheetTitle").textContent]));
    back.click(); ok(back.hidden && $("phSheetTitle").textContent === `All ${S.n} clients` && $("phFind").value === q && shown().length < S.n && d.activeElement.dataset.ph === "owed:" + who, "C5.4 and Back says the list again as it was found, the focus on that row: " + J([$("phSheetTitle").textContent, shown().length]));
    $("phFind").value = "zzz"; $("phFind").dispatchEvent(new w.Event("input", { bubbles: true })); const none = !shown().length && !$("phNone").hidden; sheet.removeAttribute("open"); open("clients");
    ok(none && $("phFind").value === "" && shown().length === S.n, "C5.5 none is said, and opened again it starts whole: " + J([none, shown().length]));
    /* C6 */
    const books = open("book"), pill = on().querySelector(".amb-lede__acts > .amb-pill--quiet"), live = E("liveBooks()");
    ok(T(pill) === "Salt" && books.length === live.length && J([...body.querySelectorAll("[aria-pressed='true']")].map(T)) === J([T([...body.querySelectorAll(".amb-row")][0])]), "C6.1 the book in view is a pill that opens every book, the one in view marked: " + J(books));
    let shut = 0; sheet.close = () => { shut++; sheet.removeAttribute("open"); }; sheet.setAttribute("open", ""); body.querySelectorAll(".amb-row")[1].click();
    ok(shut === 1 && w.eval("PROD") === live[1] && T(on().querySelector(".amb-lede__acts > .amb-pill--quiet")) === w.eval("codeOfProd(PROD)") && T(on().querySelector(".amb-lede__acts > .amb-pill")) !== `All ${S.n} clients`, "C6.2 and a book chosen draws its own clients: " + J([w.eval("PROD"), T(on().querySelector(".amb-lede__acts"))]));
    w.eval("PHONE_MQ.matches=false;setProdView('salt')"); ok(on().innerHTML === wide, "C6.3 from 960px Clients is the laptop's own, to the letter");
  } finally { w.close(); }
}
