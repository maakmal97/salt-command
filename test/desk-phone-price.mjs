/* test/desk-phone-price.mjs: PRICING ON A PHONE (docs/desk-phone/plan.md, part 6): the board and the rules.
 *   P1  the board: one unit's Median Price leads, every size a row with its floor and ceiling, each figure the laptop's board has
 *   P2  a size's sheet: what to quote, the way from cost to it, and the figure to copy
 *   P3  any other size, priced off the same ladder as it is typed
 *   P4  the board shared from its sheet, wired as the laptop's card is
 *   P5  behind the board, a row each, and the pictures
 *   R1  Rules: how many are broken leads; a party one row whatever it breaks, a rule about no party one row whatever books it is on
 *   R2  a row says each rule, why it is there, and the way to the party
 *   R3  no figure of the two pages is lost, and from 960px each is the laptop's
 * Every assertion is red under its own mutation (test/desk-phone-price.mutations.json). */
import { phoneDesk, lost, J } from "./desk-phone-kit.mjs";

export async function run({ ok }) {
  const D = await phoneDesk(), { w, T, on, body, $, E, said, list, lines, open, lede, pills, heads, tap } = D;
  try {
    const P = D.laptop("pricing"), board = P.e.querySelector("table.pxboard"), sub = (c, i) => T(c.querySelectorAll("div,.sub,.amb-table__sub")[i || 0]), rows = P.table(/Median Price/), cells = [...board.tBodies[0].rows].map((r) => [...r.cells]), per = (c) => sub(c).replace(/^([\d.,]+).*$/, "$1");
    const one = rows.findIndex((r) => r[0] === "1 unit"), room = P.tiles["Room before a price fails"];
    /* P1 */
    D.show("pricing"); const L = lede(), B = list("Median Price by size").map(said);
    ok(one >= 0 && J(L) === J(["Salt, 1 unit today", rows[one][3], `Floor ${rows[one][2]}, ceiling ${rows[one][4]}. Room before a price fails: ${room[0]}.`]), "P1.1 one unit's price leads, with its floor, its ceiling and the room left: " + J(L));
    ok(rows.length > 8 && B.length === rows.length + 1 && J(B.slice(0, -1)) === J(rows.map((r, i) => [r[0], r[3], per(cells[i][3]) + " a unit", `Floor ${r[2]}, ceiling ${r[4]}`])), "P1.2 every size is a row, its price and its rate, as the board has them: " + J(B.slice(0, 3)));
    ok(J(pills()) === J(["Share the board", "Salt"]) && !on().querySelector("table"), "P1.3 sharing and the book are its two pills, and no table is drawn: " + J(pills()));
    /* P2 */
    const w0 = [...P.e.querySelectorAll("table")].find((x) => x.tHead && /Lots and leak/.test(T(x.tHead))), way = [...w0.tBodies[0].rows].map((r) => [...r.cells].map(T)), hd = [...w0.tHead.rows[0].cells].map(T), i5 = rows.findIndex((r) => r[0] === "5 unit"), l2 = open("price:5-unit"), wr = way.find((r) => r[0] === "5 unit");
    ok($("phSheetTitle").textContent === "Salt, 5 unit" && J(l2.slice(0, 3).map((r) => r.slice(0, 3))) === J([["Median Price", rows[i5][3], per(cells[i5][3]) + " a unit"], ["Ceiling", rows[i5][4], per(cells[i5][4]) + " a unit"], ["Floor", rows[i5][2], per(cells[i5][2]) + " a unit"]]) && l2[0][3] === [sub(cells[i5][3], 1), sub(cells[i5][3], 2)].join(", "), "P2.1 a size opens what to quote, the ceiling and the floor: " + J(l2.slice(0, 3)));
    ok(!!wr && J(l2.slice(3).map((r) => r.slice(0, 2))) === J(wr.slice(1).map((v, i) => [hd[i + 1], v])), "P2.2 and the way from cost to it, a step a line: " + J(l2.slice(3)));
    ok(body.querySelector("[data-amb-copy]").dataset.ambCopy === rows[i5][3], "P2.3 with the figure to copy: " + J(body.querySelector("[data-amb-copy]").outerHTML));
    w.eval("setProdView('oil')"); const oil = D.laptop("pricing").table(/Median Price/)[0], l3 = open("price:" + oil[0].replace(/[^a-z0-9]+/g, "-")); w.eval("setProdView('salt')");
    ok(l3.length === 4 && J(l3[3].slice(0, 2)) === J(["COGS", oil[1]]), "P2.4 a book the way is not drawn for still says what the goods cost: " + J(l3));
    /* P3 */
    open("any"); const none = lines().map((r) => r[1]), f = $("phAnyIn"); f.value = "7"; f.dispatchEvent(new w.Event("input", { bubbles: true })); const any = lines(), kept = $("phAnyIn") === f; w.eval("PHONE_MQ.matches=false;render()"); const q = [...on().querySelectorAll(".qrow .qfield")].slice(1).map((x) => [T(x.querySelector("label")), T(x.querySelector(".qask"))]); w.eval("PHONE_MQ.matches=true;render()");
    ok(none.join() === "-,-" && J(any.map((r) => r.slice(0, 2))) === J(q) && /^\d/.test(any[1][1]) && kept, "P3.1 any other size is priced as it is typed, as the laptop's own field says it: " + J([none, any, q])); w.eval("pxOver.anyQ='';render()");
    /* P4 */
    open("share"); const go = [...body.querySelectorAll("button")].map(T); w.eval("window.__wired=0;window.__pbw=pbWire;pbWire=()=>{__wired++;__pbw();}"); open("share");
    ok($("phSheetTitle").textContent === "Share the board" && w.eval("__wired") === 1 && go.length > 1 && body.querySelectorAll("input,select").length > 0, "P4.1 the board is shared from its sheet, wired as the laptop's card is: " + J([go, w.eval("__wired")])); w.eval("pbWire=__pbw");
    /* P5 */
    const more = list("Behind the board"), cuts = more.filter((r) => /^cut:/.test(r.dataset.ph)).map((r) => [r.dataset.ph, said(r)[0]]);
    ok(said(more[0])[0] === "Room before a price fails" && said(more[0])[1] === room[0] && (tap(more[0]), T(body).includes(room[1].slice(3))), "P5.1 the room before a price fails, and what is already under: " + J(said(more[0])));
    ok(cuts.length >= 8 && cuts.every(([s, n]) => w.eval(`phFill(${J(s)})`) && $("phSheetTitle").textContent === n && T(body).length > 40), "P5.2 and a row for each thing behind it, each opening it: " + J(cuts.map((c) => c[1])));
    open("pics:pricing|salt"); ok(J([...body.querySelectorAll("canvas")].map((x) => x.id)) === J([...P.e.querySelectorAll("canvas")].map((x) => x.id)) && J(D.drawn("pics:pricing|salt").sort()) === J([...P.e.querySelectorAll("canvas")].map((x) => x.id).sort()) && !on().querySelector("canvas"), "P5.3 its pictures are a sheet of their own: " + J([...body.querySelectorAll("canvas")].map((x) => x.id)));
    w.eval("setProdView('oil')"); ok(/^Oil, /.test(lede()[0]) && J(pills()) === J(["Share the board", "Oil"]) && list("Median Price by size").map(said)[0][1] === D.laptop("pricing").table(/Median Price/)[0][3], "P5.4 another book is its own board: " + J(lede())); w.eval("setProdView('salt')");
    /* R1: the register read here a book at a time off the engine's own scan, a row every book raises counted once */
    const O = D.laptop("overview"); D.show("overview");
    const reg = E(`(()=>{const seen={},out=[];Object.entries(eachBook(()=>boundaryScan())).forEach(([p,l])=>l.forEach(x=>{const j=JSON.stringify(x);if(seen[j])seen[j].n++;else out.push(seen[j]=Object.assign({n:1,p:p},x));}));return out;})()`), who = (x) => (/^C[A-Z]/.test(x.who || "") ? x.who : ""), bad = reg.filter((x) => x.sev === "breach"), eye = reg.filter((x) => x.sev === "watch"), parties = [...new Set(bad.map(who).filter(Boolean))], r1 = lede();
    ok(bad.length > 1 && r1[0] === "Rules broken now" && r1[1] === String(bad.length) && r1[2] === `By ${parties.length} parties. ${eye.length} more to watch. Nothing is blocked.`, "R1.1 how many rules are broken leads, by how many, and what is only watched: " + J([r1, bad.length, eye.length]));
    const K = list("Broken").map(said), n = (l, p) => l.filter((x) => who(x) === p).length;
    ok(K.length === parties.length && K.every((r) => +r[1] === n(bad, r[0]) && r[2] === (new Set(bad.filter((x) => who(x) === r[0]).map((x) => x.rule)).size === +r[1] ? "rules" : new Set(bad.filter((x) => who(x) === r[0]).map((x) => x.p)).size === +r[1] ? "books" : "breaches")) && new Set(K.map((r) => r[2])).size > 1 && K[0][3].startsWith("Credit cap and credit age"), "R1.2 a party is one row, whatever number it breaks: " + J(K));
    w.eval("window.__bs=boundaryScan;boundaryScan=()=>__bs().concat(PROD==='salt'?[{sev:'breach',rule:'Free to sell',who:'stock',what:'nothing free',why:'a test'}]:[]);render()");
    ok(lede()[1] === String(bad.length + 1) && lede()[2].startsWith(`${parties.length} parties among them. `), "R1.4 a breach that is nobody's is not counted as a party: " + J(lede())); w.eval("boundaryScan=__bs;render()");
    const Y = list("To watch").map(said), rule = eye.filter((x) => !who(x)).map((x) => x.rule)[0], books = eye.filter((x) => x.rule === rule).length, yr = Y.find((r) => r[0] === rule);
    ok(books > 1 && yr[1] === String(books) && yr[2] === "books" && Y.length === new Set(eye.map((x) => who(x) || x.rule)).size, "R1.3 a rule about no party is one row, whatever number of books: " + J(Y));
    /* R2 */
    const p = K[0][0]; tap(list("Broken")[0]); const mine = bad.filter((x) => who(x) === p), r2 = lines(), why = [...body.querySelectorAll(".phwhy")].map(T);
    ok($("phSheetTitle").textContent === p && r2.length === mine.length && J(r2.map((r) => r[0])) === J(mine.map((x) => x.rule)) && body.querySelectorAll(".amb-neg").length === mine.length && why.length === mine.filter((x) => x.why).length && why.length > 0, "R2.1 it opens each rule, in the tone of one broken, with why the rule is there: " + J([r2, why.length]));
    ok(!!body.querySelector(`[data-ph='owed:${p}']`), "R2.2 and the way to where they stand"); tap(list("To watch")[Y.indexOf(yr)]);
    ok(lines().length === books && lines().every((r) => r[1] === "Watch") && !body.querySelector(".amb-neg"), "R2.3 one that is watched says so, a book a line: " + J(lines()));
    const cap = open("caps"), ids = E("PROD_IDS.filter(capStated)");
    ok(ids.length > 1 && J(cap.map((r) => r.slice(0, 2))) === J(ids.map((x) => [w.eval(`PRODUCTS[${J(x)}].name`), D.u(`creditCapFor(${J(x)},'retail')`)])), "R2.4 how the caps work, a book a line: " + J(cap));
    const lo = open("lost"), def = [...O.e.querySelectorAll(".pend.def")], offOn = /written off (\d{2} \w{3} \d{4})/.exec(def[0].textContent.replace(/(\d{4})-(\d{2})-(\d{2})/, (x, y, m, z) => z + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1] + " " + y))[1];
    ok(def.length === 1 && lo.length === 1 && lo[0][3].endsWith(", written off " + offOn) && /any recovery is upside/.test(T(body)), "R2.5 a lot a supplier never sent says when it was bought and written off, and what that did: " + J([lo, offOn]));
    const owe = list("Also").find((r) => /^Advances out/.test(T(r))); owe.click(); ok(on().dataset.tab === "receivables", "R2.6 what is owed is read on Money: " + J(on().dataset.tab));
    /* R3 */
    const gone = { pricing: lost(D, P, "pricing"), overview: lost(D, O, "overview", ".pend:not(.def)") };
    ok(gone.pricing.read > 100 && gone.pricing.miss.join() === "" && gone.overview.miss.join() === "", "R3.1 every figure of the laptop's two pages is on the phone's, or in a sheet under them: " + J(gone));
    ok(D.same("pricing", P.html) && D.same("overview", O.html), "R3.2 from 960px both are the laptop's own, to the letter");
  } finally { w.close(); }
}
