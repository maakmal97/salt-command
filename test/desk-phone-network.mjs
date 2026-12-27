/* test/desk-phone-network.mjs: ASSOCIATES AND COVERAGE ON A PHONE (docs/desk-phone/plan.md, parts 8 and 9).
 *   N1  Associates: the margin brought in leads, then an associate a row by what they made him, and what earns their next unit
 *   N2  an associate's sheet: every figure and every order their card has, and the way to where they stand
 *   N3  the network, who stands where, and what counts
 *   M1  Coverage: the deepest district leads, then a district a row, its share said
 *   M2  the map in a sheet, with its views and the attribution that is a condition of drawing it
 *   M3  a district opens its parties and its areas; a district tapped on the map opens there
 *   M4  the measure chosen here, the spots to file, and what is not on the map
 *   M5  no figure of the two pages is lost, and from 960px both are the laptop's
 * Every assertion is red under its own mutation (test/desk-phone-network.mutations.json). */
import { phoneDesk, lost, dead, J } from "./desk-phone-kit.mjs";

export async function run({ ok }) {
  const D = await phoneDesk(), { w, T, on, body, sheet, $, E, said, list, lines, open, lede, pills, heads, tap } = D;
  try {
    const N = D.laptop("network"), cards = [...N.e.querySelectorAll("details.rcard")].map((c) => { const s = T(c.querySelector("summary")); return { id: T(c.querySelector("summary .mono")), c, s, made: /made you ([\d,]+)/.exec(s)[1] }; }), num = (s) => +s.replace(/,/g, ""), by = cards.slice().sort((a, b) => num(b.made) - num(a.made));
    /* N1 */
    D.show("network"); const L = lede(), B = list("Who brings it in").map(said), t = N.tiles;
    ok(L[0] === "Margin brought in" && L[1] === t["Margin brought in"][0] && L[2] === t["Margin brought in"][1].replace(/ \u00b7 R3$/, "") + ".", "N1.1 the margin they brought in leads: " + J(L));
    ok(cards.length > 5 && J(B.map((r) => r.slice(0, 3))) === J(by.map((x) => [x.id, x.made, "made you"])), "N1.2 an associate a row, the one who made him most first: " + J(B.map((r) => r.slice(0, 2))));
    const bs = by.find((x) => /Associate \u00b7 #1/.test(x.s)), more = /(\d+ more margin earns a unit)/.exec(bs.s)[1];
    ok(B[by.indexOf(bs)][3] === "Associate 1, " + more && !B.some((r) => /R3|\u00b7/.test(r[3])), "N1.3 with their standing and what earns the next unit: " + J(B[0]));
    ok(J(list("Overall").map((r) => said(r).slice(0, 2))) === J(["Network", "Bought from you", "Sold for you"].map((k) => [k, t[k][0]])), "N1.4 and the three figures of them all: " + J(list("Overall").map(said)));
    /* N2 */
    const l2 = open("assoc:" + bs.id), k0 = [...bs.c.querySelectorAll(".kpi")].map((k) => [T(k.querySelector(".l")), T(k.querySelector(".v"))]), orders = [...bs.c.querySelectorAll("table")].reduce((a, x) => a + [...x.tBodies].reduce((n, y) => n + y.rows.length, 0) + (x.tFoot ? x.tFoot.rows.length : 0), 0);
    ok($("phSheetTitle").textContent === bs.id && T(body.querySelector(".phwhy")) === `Associate 1. ${more}.` && k0.length > 1 && J(l2.slice(0, k0.length).map((r) => r.slice(0, 2))) === J(k0), "N2.1 their sheet opens on their standing and their own figures: " + J([T(body.querySelector(".phwhy")), l2.slice(0, 3)]));
    ok(orders > 5 && l2.length === k0.length + orders, "N2.2 and every line of their card is a line there: " + J([orders, l2.length, k0.length]));
    ok(!!body.querySelector(`[data-ph='owed:${bs.id}']`) && !body.querySelector("table"), "N2.3 with the way to where they stand, and no table");
    /* N3 */
    const node = [...N.e.querySelectorAll(".nnode:not(.nnode--you)")], l3 = open("tree"), st = T(N.e.querySelector("#nwStand"));
    ok(l3.length === node.length && l3.length > 5 && J(l3.map((r) => r[0])) === J(node.map((n) => T(n.querySelector(".mono")))) && l3.some((r) => r[1] === "Associate" && r[2] === "rank 1") && l3.some((r) => r[3] === "Departed"), "N3.1 who stands where, a line each, one who left said to have: " + J(l3));
    ok(st.length > 10 && T(body.querySelector(".phwhy")) === st, "N3.2 with what stands open: " + J(T(body.querySelector(".phwhy"))));
    open("cut:network||what-counts-and-why"); ok($("phSheetTitle").textContent === "What counts, and why" && T(body).length > 400, "N3.3 what counts, and why, is a row: " + J(T(body).length));
    open("pics:network|"); ok(!!body.querySelector("#nwPartnerChart") && D.drawn("pics:network|").includes("nwPartnerChart") && !on().querySelector("canvas"), "N3.4 and what each is made of, in a picture");
    /* M1 */
    const C = D.laptop("map"), ct = C.tiles, dist = [...C.e.querySelectorAll("table")].find((x) => /Share/.test(T(x.tHead))), dr = [...dist.tBodies[0].rows].map((r) => [...r.cells].map(T)); D.show("map"); const m = lede(), R = list("Districts").map(said), sh = /^(\d+%) (.*)$/.exec(ct.Deepest[1]);
    ok(m[0] === "Deepest, " + ct.Deepest[0] && m[1] === sh[1] && m[2] === `Of ${sh[2].replace(/^of /, "")}. ${ct["Parties sited"][0]} parties sited, ${ct["Parties sited"][1]}.`, "M1.1 the deepest district leads, with its share and how many are sited: " + J(m));
    ok(dr.length > 3 && J(R.map((r) => [r[0], r[1], r[2]])) === J(dr.map((r) => [r[0], r[2], r[3] === "0%" ? "under 1%" : r[3]])) && R.every((r, i) => r[3] === dr[i][1] + (dr[i][1] === "1" ? " party" : " parties")), "M1.2 a district a row, its figure, its share and its parties: " + J(R));
    /* M2 */
    open("map"); const svg = body.querySelector("svg.mapsw, .mapwrap svg, svg:not(.amb-icon)"), src = [...C.e.querySelectorAll("*")].find((x) => !x.children.length && /geoBoundaries/.test(x.textContent)) || C.e;
    ok(!!svg && /geoBoundaries/.test(T(body)) && /OpenStreetMap contributors/.test(T(body)) && !!src, "M2.1 the map is a sheet, its attribution with it: " + J(T(body).slice(-120)));
    ok(!body.querySelector(".mapperiod, .mapnetbtn, .mapnetnote, .mapmetric, .kpis") && body.querySelectorAll(".viewsw button").length === 3, "M2.2 with its three views, and none of what stays on the laptop");
    const pic = [...body.querySelectorAll(".phmap svg")].find((x) => x.querySelector("text")), vb = +pic.getAttribute("viewBox").split(" ")[2], tx = [...pic.querySelectorAll("text")].map((x) => +x.getAttribute("font-size"));
    ok(vb === Math.round(Math.max(300, Math.min(w.eval("colWidth()"), 480) - 42)) && tx.length > 3 && tx.every((x) => x >= 12) && E("phMapW") === 0, "M2.3 drawn to the sheet's own width, its names at 12px, and the page's map is not: " + J([vb, w.eval("colWidth()"), tx.slice(0, 4)]));
    /* M3 */
    const kl = R[0][0], id = /area:(.*)$/.exec(list("Districts")[0].dataset.ph)[1], l5 = open("area:" + id);
    ok($("phSheetTitle").textContent === kl && l5.find((r) => r[0] === "Revenue")[1] === R[0][1] && heads().includes("Areas in " + kl), "M3.1 a district opens what it is worth, its parties and its areas: " + J([$("phSheetTitle").textContent, l5.slice(0, 5), heads()]));
    ok(E("[MAP_VIEW,MAP_PICK]").every((x) => !x), "M3.2 and the map behind it is where it was: " + J(E("[MAP_VIEW,MAP_PICK]")));
    ok(!/Month by month/.test(T(body)) && !body.querySelector(".maptrendx"), "M3.3 its months are the laptop's");
    open("map"); sheet.setAttribute("open", ""); w.eval(`mapZoom(${J(id)})`); const zoomed = T(body), areas = list("Areas").map(said), backTo = [...on().querySelectorAll(".phacts .amb-pill")].find((b) => T(b) === "Back to the districts");
    const own = said(list("The district")[0] || on()); ok(own[0] === kl && E("MAP_VIEW") === id && areas.length > 2 && !!backTo && zoomed !== "" && !list("Districts").length, "M3.4 a district tapped on the map opens there, and its areas are the rows: " + J([areas.slice(0, 3), !!backTo]));
    tap(list("The district")[0]); ok(own[0] === kl && $("phSheetTitle").textContent === kl && (lines().find((r) => r[0] === "Revenue") || [])[1] === R[0][1] && !E("MAP_PICK"), "M3.7 with the district itself a row over them: " + J([own, lines().slice(0, 2)]));
    const ar = list("Areas")[0], l6 = (tap(ar), lines()); ok($("phSheetTitle").textContent === areas[0][0] && l6.length > 2 && !E("MAP_PICK"), "M3.5 an area opens its own parties: " + J([$("phSheetTitle").textContent, l6.slice(0, 3)]));
    backTo.click(); ok(!E("MAP_VIEW") && list("Districts").length === R.length, "M3.6 and there is a way back to the districts"); 
    /* M4 */
    const ms = E("Object.values(MAP_METRICS)"); open("measure"); const mo = [...body.querySelectorAll(".amb-row")].map(T), was = D.shuts(); ok(J(mo) === J(ms) && T(body.querySelector("[aria-pressed='true']")) === "Revenue" && J(pills()) === J(["Open the map", "Revenue"]), "M4.1 what the map measures is a pill that opens every measure: " + J([mo, pills()]));
    body.querySelectorAll(".amb-row")[2].click(); ok(D.shuts() === was + 1 && pills()[1] === ms[2] && J(list("Districts").map((r) => said(r)[1])) !== J(R.map((r) => r[1])), "M4.2 and one chosen draws the districts by it: " + J([pills(), list("Districts").map((r) => said(r)[1])])); w.eval("mapMetric('revenue')");
    const off = said(list("Also")[0]); ok(off[0] === "Not on the map" && off[1] === ct["Not on the map"][0] && (tap(list("Also")[0]), lines().length > 0), "M4.3 what is not on the map is a row that names them: " + J([off, lines().slice(0, 2)]));
    ok(on().querySelectorAll("#pinBox").length === 1, "M4.4 and the spots he may file keep their place");
    /* M5 */
    const g1 = lost(D, N, "network"), g2 = lost(D, C, "map", ".mapperiod,.mapnetnote,.maptrendx"); ok(g1.read > 60 && g1.miss.join() === "" && g2.miss.join() === "", "M5.1 every figure of the laptop's two pages is on the phone's, or in a sheet under them: " + J([g1, g2]));
    ok(D.same("network", N.html) && D.same("map", C.html), "M5.2 from 960px both are the laptop's own, to the letter");
    w.eval("window.__pc=phCut;phCut=(t,p)=>__pc(t,p).filter(x=>x.k!=='not-on-the-map');switchTab('map');render()"); const still = [...on().querySelectorAll(".amb-section--quiet")].find((x) => T(x) === "Also").nextElementSibling;
    ok(!still.querySelector("button,[data-ph]") && said(still.querySelector(".amb-row"))[0] === "Not on the map", "M5.3 with everything sited there is nothing to open, and its figure still stands: " + J(T(still))); w.eval("phCut=__pc;render()");
    /* W: every way on every part */
    const all = E("Object.keys(phoneBuilders)").map((k) => [k, dead(D, k)]);
    ok(all.length === 13 && all.reduce((a, x) => a + x[1].seen, 0) > 200 && all.every((x) => !x[1].gone.length), "W1 every row and pill of the thirteen parts, and of the sheets they open, opens something: " + J(all.map((x) => [x[0], x[1].seen, x[1].gone])));
    D.show("network"); open("tree"); const back = $("phSheetBack"), t0 = $("phSheetTitle").textContent, ghost = w.document.createElement("button"); ghost.dataset.ph = "owed:ZZ9-ZZ"; ghost.dataset.ambOpen = "phSheet"; body.append(ghost); let heard = 0; w.document.addEventListener("click", () => heard++, { once: true }); tap(ghost);
    ok(E("PH.owed('ZZ9-ZZ')") === null && $("phSheetTitle").textContent === t0 && back.hidden && E("phTrail.length") === 0 && heard === 0, "W2 a way with nothing to say opens nothing and leaves no Back: " + J([$("phSheetTitle").textContent, back.hidden, heard]));
  } finally { w.close(); }
}
