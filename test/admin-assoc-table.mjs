/* test/admin-assoc-table.mjs: THE ASSOCIATES AS ONE REGISTER (01 Dec 2026; his canvas comment on purposeful design, and his word that a book with no reward starts folded;
 * the hand-over of 01 Dec 2026 (in git history), Fable's plan B). Tables that share their heads are one table: every book's associates stand in ONE table, one head, a <tbody> a book
 * opened by its group row, six columns, and where there is no room a line is brief. Each check is red under its own mutation (test/admin-assoc-table.mutations.json):
 *   1  one table, one head of six, in a room, even (fixed columns, so opening a folded book moves none), whatever the books; the figures right
 *   2  a <tbody> a book, in the order sent, opened by a group row of the book's name, how many and, where no row has a reward, that there is none
 *   3  a book nobody is on is its name alone in its group row, says so in one line of its own and draws no associate
 *   4  an associate is a row: the code that opens the account its title with the stars and Founder or Away under it, the counts under their money, the share the one
 *      figure trailing, the reward a bar with what is left and the way to the next, and no rank
 *   5  a book with rows and no reward starts folded: its group row is one button with the toggle's attributes, naming the tbody it folds, its rows still drawn
 *   6  one tap opens it on the page as served (ambient.js turns the toggle, the page's own listener does not turn it again) and a second shuts it; where nothing else
 *      turns the toggle the page turns it, once
 *   7  a book opened stays open when the part is drawn again and the others stay folded; a book shut again stays shut
 *   8  a book with a reward and a book with nobody have no toggle: their group row is plain words
 *   9  an associate who is away takes the second ink on every cell, and no opacity dims the row below 4.5:1
 * 04 Dec 2026 (his decision, the partner price: Step 7, Salt Admin): THE TITLE PARTNER AND ITS WORDS. A partner stands after the Co-Founder and above the numbered
 * associates with no rank, and a partner's price is his own schedule, never under cost; Salt Admin says so, and the Counter shows nothing of it (D11):
 *  10  the snapshot carries `partner` on every associate row, true only where the desk's networkStats says so (tools/book.mjs, ASSOC_FIELDS)
 *  11  a partner's row opens its sub-line with Partner, carries no rank, and stands after the Co-Founder and above the associates whatever order it is sent in
 *  12  a partner's account card wears Partner last on its head and says they pay their own partner price, never under cost; another account wears nothing
 *  13  the Desk's refusal under a partner's price reads in plain words with both figures, as the Floor's does; the Approve card asks on it as on the Floor
 *  14  an associate order under the day's Median reads Under the Median, not counted, before it reads paid and says why in one line; a paid order over it still reads Counted, paid
 *  15  the customer's page and the door carry no partner word and no Median chip: the owner's script travels only on his route (D11)
 *  The Desk's own sentences (the refusal, the drafter's flag) are made by the Desk's functions here, never typed, so a change to its words turns 13 red.
 * Drawn by the maker harness (test/maker-act.mjs). */
import { richOwnerPage, enter, byAct, cardOf, changeSheet } from "./maker-act.mjs";
import { ASSOC_FIELDS, associateSnapshot } from "../tools/book.mjs";
import { floorRefusal } from "../engine/stages.mjs";
import { landingPage } from "../stmt/page.js";

const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const J = JSON.stringify;

/* the drafter's own flag for a partner's price under his schedule (src/drafter.js, flag 3), off a small book of one partner: salt at RM 60 a unit, his price RM 750 for 12.5 */
async function partnerFlag() {
  const E = (await import("../engine/pricing.mjs")).default, RULES = (await import("../engine/rules.mjs")).default, DR = await import("../src/drafter.js");
  const c = 60, cost = { prod: "salt", lockOn: false, lockState: { state: "none", lock: null }, lockBase: null, over: { cost: null, shrink: null },
    lot: { qty: 12.5, total: c * 12.5, rate: c, date: "2026-11-20" }, quoteRate: c, repl: c, freightRate: 0, meanLot: 12.5, leak: null,
    costBasis: { freightPerTrip: { rm: 0 }, txnPerDelivery: { rm: 0 }, deliveredShare: { v: 0 } }, attrib: 1, shrinkRate: 0, avgDel: { n: 0, mean: 0 },
    costRule: { kind: "latestCogs" }, latest: { quote: c * 12.5, freight: 0, units: 12.5, rate: c }, nrs: { share: 0.2 } };
  const R0 = RULES.TIER_RULE.salt, RULE = Object.assign({}, R0, { band: Object.assign({}, R0.band, { ceiling: Object.assign({}, R0.band.ceiling, { supplier: { units: 12.5, total: 800 } }) }) });
  const P = { LADDER: { ...RULES.LADDER }, floorTo: RULES.RULES.floorTo, minPerUnit: 0, timePerOrder: 0, lotFloor: {}, tierRule: RULE, boardSizes: R0.rungs };
  const K = E.costStack(cost), sizes = [1, 2, 6.25, 12.5], PA = "CP1-ZED";
  const book = { version: "v900", sales: [], purchases: [{ rid: "p9001", supplier: "SP1-ZED", product: "salt", date: "2026-11-20", receivedOn: "2026-11-20", qty: 12.5, total: 750, cash: 750, receivedQty: 12.5 }],
    pricing: { v: "v900", takenAt: "2026-11-20T00:00:00.000Z", profileRule: { smallUpTo: 1, bigFrom: 3 }, byProduct: { salt: { stockCost: c,
      floors: Object.fromEntries(sizes.map((q) => [String(q), { floor: E.floorTotal(q, K, P) }])), inputs: { cost, policy: P }, sizes,
      cards: { [PA]: sizes.map((q) => [q, E.quoteAt(q, K, P, "partner")]) }, partners: [PA], lift: { [PA]: "partner" } } } },
    state: { roster: [PA, PA + "-R"], associates: [PA], partners: [PA], PRODUCTS: { salt: { name: "Salt" } }, OPEN: { byKey: {}, position: {} } } };
  const flags = (DR.draftRow({ at: "2026-11-21T01:00:00.000Z", payload: { mode: "new", product: "salt", direction: "SELL", party: PA, qty: 12.5, total: 700, cash: 0, kg: 0, date: "2026-11-21" } }, book).flags || [])
    .filter((f) => /partner price/.test(f));
  return flags;
}

/* v1588 part 13 (his answer of 07 Dec 2026, by his rule of 22 Oct 2026): a book's name is never in plain words on these rows, only inside its chip */
const plainBook = (node) => { if (!node) return "none"; const w = node.ownerDocument.createTreeWalker(node, 4); let s = ""; while (w.nextNode()) if (!w.currentNode.parentElement.closest(".amb-chip")) s += w.currentNode.textContent; return s; };
const BOOKS = /\b(salt|oil|candy|rice|gas)\b/i;
export async function run({ ok, pageWork }) {
  const p = await richOwnerPage({ pageWork, assocAnswer: (j) => ({ ...j, products: [
    { product: "salt", rows: [
      { id: "CX1-ZED", founder: true, rank: 1, stars: 3, bought: 2480, soldFor: 1150, introduced: 640, onward: 3, referred: 2, share: 12, reward: { earned: 3, taken: 1, left: 1.4, next: 0.8 } },
      { id: "CX7-GONE", departed: true, rank: 2, stars: 1, bought: 30, soldFor: 0, introduced: 0, share: 4, reward: { earned: 1, taken: 1, left: 0, next: 0.1, held: true } }] },
    { product: "oil", rows: [{ id: "CX9-NOAC", rank: 3, bought: 360, soldFor: 96, introduced: 0, onward: 1, share: 7 }] },
    { product: "candy", rows: [] },
    { product: "rice", rows: [{ id: "CX3-ZED", rank: 4, bought: 10, soldFor: 5, introduced: 2, share: 3 }, { id: "CX4-ZED", rank: 5, bought: 20, soldFor: 0, introduced: 0, share: 2 }] }] }) });
  try {
    const d = p.d;
    await p.work.quiet();
    enter(d, "customers", "associates"); await p.work.quiet();
    const tables = [...d.querySelectorAll("#clist table")], tb = tables[0];
    /* 1 */
    const heads = tb ? [...tb.querySelectorAll("thead th")].map((h) => [t(h), h.classList.contains("is-num")]) : [];
    ok(tables.length === 1 && tb.matches(".amb-room > table.amb-table.amb-table--stack.amb-table--brief.amb-table--even.atable") && tb.querySelectorAll("thead").length === 1
      && J(heads) === J([["Associate", false], ["Bought", true], ["Sold", true], ["Brought in", true], ["Share", true], ["Reward, units", false]]),
    "every book's associates are one table in a room, even, one head of six, the money and the share right: " + J([tables.length, heads]));
    /* 2 */
    const bodies = tb ? [...tb.tBodies] : [], B = (i) => bodies[i] || d.createElement("tbody"), grp = bodies.map((b) => b.querySelector("tr.amb-table__group > th[scope=rowgroup]"));
    ok(bodies.length === 4 && J(bodies.map((b) => b.getAttribute("data-book"))) === J(["salt", "oil", "candy", "rice"]) && grp.every((g, i) => !!g && g.getAttribute("colspan") === "6" && g.parentElement === bodies[i].rows[0])
      && J(grp.map(t)) === J(["Salt · 2 associates", "Oil · 1 associate · no reward on this book", "Candy", "Rice Black 200 · 2 associates · no reward on this book"]),
    "a tbody a book in the order sent, opened by a group row of its name, how many and, where no row has a reward, that there is none: " + J(grp.map(t)));
    ok(grp.length === 4 && grp.every((g) => !!g && !!g.querySelector(".amb-chip") && !BOOKS.test(plainBook(g))), "13 the group row names its book by its chip, in no plain words: " + J(grp.map(plainBook)));
    /* review round 1: the chip and its words are one span, the toggle's one item, so the words follow the chip (a toggle spaces its items across the row) */
    const one = grp.map((g) => { const h = g.querySelector("button.amb-table__toggle") || g; return [...h.childNodes].filter((n) => n.nodeType === 1 || n.textContent.trim()).map((n) => n.nodeType === 1 ? n.className : "text"); });
    ok(one.every((k) => k.length === 1 && k[0] === "abookhead"), "13 the chip and its words stand in one span, the row's or the toggle's one item: " + J(one));
    /* 3 */
    const candy = bodies[2], none = candy && candy.querySelector("tr.amb-table__none > td");
    ok(!!none && none.getAttribute("colspan") === "6" && t(none) === "Nobody on this book yet." && candy.rows.length === 2 && !candy.querySelector("th[scope=row]") && !bodies.some((b, i) => i !== 2 && b.querySelector("tr.amb-table__none")),
      "a book nobody is on says so in one line of its own, no associate drawn, and no other book says it: " + (candy && candy.rows.length));
    /* 4 */
    const row = B(0).rows[1] || d.createElement("tr"), cells = [...row.children], gone = B(0).rows[2] || d.createElement("tr");
    const meter = cells[5] && cells[5].querySelector("progress.amb-meter");
    ok(cells.length === 6 && cells[0].matches("th[scope=row]") && !!cells[0].querySelector("button.amb-ref.acode[data-act='assoc.open-row']") && t(cells[0].querySelector("button")) === "CX1-ZED" && t(cells[0].querySelector(".amb-table__sub")) === "★★★ · Founder"
      && t(cells[1]) === "RM 2,480.00" && t(cells[2].firstChild) === "RM 1,150.00" && t(cells[2].querySelector(".amb-table__sub")) === "3 onward sales" && t(cells[3].firstChild) === "RM 640.00" && t(cells[3].querySelector(".amb-table__sub")) === "2 people"
      && t(cells[4]) === "12%" && cells[4].classList.contains("amb-table__lead") && !!meter && meter.value === 80 && t(cells[5].querySelector(".amb-table__sub")) === "1.4 left · 80%"
      && !/#\d/.test(t(row)) && cells.slice(1).every((c) => c.hasAttribute("data-label")) && !row.classList.contains("off") && gone.classList.contains("off") && t(gone.querySelector(".amb-table__sub")) === "★ · Away"
      && /· held$/.test(t(gone.cells[5].querySelector(".amb-table__sub"))),
    "an associate is a row: the code that opens the account with stars and Founder or Away under it, counts under their money, the share the one figure, the reward a bar with what is left and the way to the next, no rank: " + J(cells.map(t)));
    /* 5 */
    const oil = B(1), rice = B(3), tg = oil.querySelector("th[scope=rowgroup] > button.amb-table__toggle.afold"), exp = (b) => (b ? b.getAttribute("aria-expanded") : null);
    ok(!!tg && tg.getAttribute("type") === "button" && tg.getAttribute("aria-controls") === oil.id && oil.id === "assoc-oil" && tg.getAttribute("aria-expanded") === "false" && tg.getAttribute("data-act") === "assoc.fold"
      && t(tg) === "Oil · 1 associate · no reward on this book" && oil.querySelectorAll("tr:not(.amb-table__group) > th[scope=row]").length === 1 && rice.id === "assoc-rice"
      && exp(rice.querySelector("button.afold")) === "false" && rice.querySelectorAll("tr:not(.amb-table__group) > th[scope=row]").length === 2,
    "a book with rows and no reward starts folded: its group row one button naming the tbody it folds, collapsed, its rows still in the page: " + (tg && tg.outerHTML.slice(0, 200)));
    /* A tap turns the toggle once. The page is as served, so the carried ambient.js (0.7.47) turns a toggle from a listener on the document; the page's own listener reads the
       state once the tap is done (a timer: the harness holds the page's timers and the check fires the ones the tap set) and turns it only where nothing did. A tap that does
       not bubble never reaches the document, as on a page without ambient.js. */
    const tap = async (b, bubbles = true) => {
      const mark = p.timers.length;
      if (bubbles) b.click(); else b.dispatchEvent(new p.w.MouseEvent("click", { bubbles: false, cancelable: true }));
      p.timers.slice(mark).filter((x) => !x.off && x.ms === 0).forEach((x) => x.f());
      await p.work.quiet();
    };
    /* 6 */
    await tap(tg);
    const opened = exp(tg);
    await tap(tg);
    ok(opened === "true" && exp(tg) === "false", "one tap on the group row opens the book on the page as served, ambient.js in it, and a second shuts it: " + J([opened, exp(tg)]));
    await tap(tg, false);
    const turned = exp(tg);
    await tap(tg, false);
    ok(turned === "true" && exp(tg) === "false", "where nothing else turns the toggle the page turns it itself, once a tap: " + J([turned, exp(tg)]));
    /* 7 */
    await tap(tg);   /* open it, then draw the part anew */
    enter(d, "customers", "accounts"); await p.work.quiet();
    enter(d, "customers", "associates"); await p.work.quiet();
    const again = [...d.querySelectorAll("#clist table")];
    const tg2 = (again[0] || d.body).querySelector("#assoc-oil button.afold"), tg3 = (again[0] || d.body).querySelector("#assoc-rice button.afold");
    ok(again.length === 1 && again[0] !== tb && !!tg2 && tg2 !== tg && exp(tg2) === "true" && !!tg3 && exp(tg3) === "false",
      "a book opened stays open when the part is drawn again, and the book not opened stays folded: " + J([exp(tg2), exp(tg3)]));
    await tap(tg2);   /* shut it again, then draw the part anew */
    enter(d, "customers", "accounts"); await p.work.quiet();
    enter(d, "customers", "associates"); await p.work.quiet();
    const last = [...d.querySelectorAll("#clist table")], tg4 = (last[0] || d.body).querySelector("#assoc-oil button.afold");
    ok(last.length === 1 && last[0] !== again[0] && !!tg4 && exp(tg4) === "false", "a book shut again stays shut when the part is drawn anew: " + exp(tg4));
    /* 8 */
    const salt = (last[0] || d.body).querySelector('tbody[data-book="salt"] th[scope=rowgroup]'), emptyOne = (last[0] || d.body).querySelector('tbody[data-book="candy"] th[scope=rowgroup]');
    ok(!!salt && !!emptyOne && !salt.querySelector("button") && !emptyOne.querySelector("button") && !salt.closest("tbody").id && !emptyOne.closest("tbody").id && t(salt) === "Salt · 2 associates" && t(emptyOne) === "Candy",
      "a book with a reward and a book with nobody have no toggle, their group row its chip and its count: " + J([t(salt), t(emptyOne)]));
    /* 9 */
    const css = [...d.querySelectorAll("style")].map((s) => s.textContent).join("\n");
    ok(/\.atable tr\.off > th, \.atable tr\.off > td \{ color: var\(--amb-ink-2\); \}/.test(css) && !/\.atable tr\.off \{[^}]*opacity/.test(css) && gone.classList.contains("off"),
      "an associate who is away takes the second ink on every cell, and no opacity dims the row: " + (css.match(/\.atable tr\.off[^}]*\}/g) || []).join(" "));
  } finally { p.w.close(); }

  /* 10 */
  {
    const rowsIn = [{ id: "CX2-PRT", kind: "R1", partner: true, rNum: null, direct: 100, indirect: 40, r3: 0, share: 3, starN: 2, unit: null, referrals: [] },
      { id: "CX5-ASC", kind: "R1", partner: false, rNum: 3, direct: 10, indirect: 4, r3: 0, share: 1, starN: 0, unit: null, referrals: [] }];
    const w = { eval: (code) => code === "PROD_ORDER" ? ["salt"] : code === "tieredBooks()" ? ["salt"] : code === "PROD" ? "salt" : /^PRODUCTS/.test(code) ? "Salt"
      : code.indexOf("networkStats") >= 0 ? new Function("networkStats", "return " + code)(() => rowsIn) : undefined };
    const rows = associateSnapshot(w).products[0].rows;
    ok(ASSOC_FIELDS.includes("partner") && rows.length === 2 && J(rows.map((r) => r.partner)) === J([true, false]) && rows.every((r) => Object.keys(r).every((k) => ASSOC_FIELDS.includes(k))) && rows[0].rank === null,
      "the snapshot's associate rows carry partner, true only for the partner, no rank for him, and every field is on the whitelist: " + J(rows.map((r) => [r.id, r.partner, r.rank])));
  }
  /* 11 */
  const named = await richOwnerPage({ pageWork, assocAnswer: (j) => ({ ...j, products: [{ product: "salt", rows: [
    { id: "CX5-ASC", rank: 1, stars: 1, bought: 10, soldFor: 4, introduced: 0, share: 1 },
    { id: "CX2-PRT", partner: true, rank: 2, stars: 2, bought: 100, soldFor: 40, introduced: 0, share: 3 },
    { id: "CX1-ZED", founder: true, rank: 1, stars: 3, bought: 2480, soldFor: 1150, introduced: 640, share: 12 },
    { id: "CX6-PRT", partner: true, departed: true, rank: null, bought: 5, soldFor: 0, introduced: 0, share: 2 }] }] }) });
  try {
    const d = named.d;
    await named.work.quiet();
    enter(d, "customers", "associates"); await named.work.quiet();
    const trs = [...d.querySelectorAll('#clist tbody[data-book="salt"] tr:not(.amb-table__group)')];
    const line = (tr) => [t(tr.querySelector("th .acode")), t(tr.querySelector("th .amb-table__sub"))];
    ok(J(trs.map(line)) === J([["CX1-ZED", "★★★ · Founder"], ["CX2-PRT", "Partner · ★★"], ["CX6-PRT", "Partner · Away"], ["CX5-ASC", "★"]]) && !trs.some((tr) => /#\d/.test(t(tr))),
      "a partner stands after the Co-Founder and above the associates, sent in any order, Partner first in the sub-line before the stars or Away, and no rank anywhere: " + J(trs.map(line)));
  } finally { named.w.close(); }
  /* 12 */
  const card = await richOwnerPage({ pageWork, probe: true, inputsAnswer: (j) => ({ ...j, catalog: { ...j.catalog,
    products: [{ product: "salt", drift: true, saleReady: true, driftMin: -100, driftMax: 100, driftUnit: "band" }],
    driftCustomers: ["CX3-ZED", "CX4-ZED"], partners: ["CX3-ZED"], partnerWaiting: [], driftCards: [] } }) });
  try {
    const d = card.d, tap = async (e) => { if (e) e.click(); await card.work.quiet(); await card.work.quiet(); };
    await card.work.quiet();
    enter(d, "customers", "accounts"); await card.work.quiet();
    const open = async (code) => { await tap([...d.querySelectorAll("#rlist [data-u]")].find((c) => t(c.querySelector(".acode")) === code).querySelector('[data-act="acct.open"]')); return d.querySelector("#aopen .oacct"); };
    let a = await open("CX3-ZED");
    const mark = a && a.querySelector(".ahead__line > :last-child"), first = a && a.querySelector(".ahead__line > :first-child"), words = a ? t(a.querySelector(".apct__partner")) + " | " + t(a.querySelector(".apart")) : "";
    ok(!!mark && mark.classList.contains("ahead__partner") && t(mark) === "Partner" && !first.classList.contains("ahead__partner") && a.querySelectorAll(".ahead__partner").length === 1
      && /Pays their partner price/.test(t(a.querySelector(".apct__partner"))) && /Pays their partner price on every book, never under cost\./.test(t(a.querySelector(".apart"))) && !/Floor/.test(words),
    "a partner's account wears Partner last on its head, so the state, age and username stay where they were, and says they pay their partner price, never under cost, with no Floor in it: " + words);
    a = await open("CX4-ZED");
    const make = a && byAct(a, "acct.partner", "CX4-ZED");
    ok(!!a && !a.querySelector(".ahead__partner") && !!make && /A partner pays their partner price on every book, never under cost\./.test(t(a.querySelector(".apart"))) && !/Floor/.test(t(a.querySelector(".apart"))),
      "another account wears no Partner mark, and what Make partner would do is said as their partner price: " + (a && t(a.querySelector(".apart"))));
    /* the head is marked once however often the catalog is drawn, and a catalog drawn with no card behind it marks no other account's head (the guard and the card's lookup) */
    const draw = (box, code) => card.w.__owner("(function(){ var a=OWNER.accounts.filter(function(x){ return x.code==='" + code + "'; })[0]; drawMore(" + box + ", a, {partners:['" + code + "'],products:[]}); return 1; })()");
    await open("CX3-ZED"); const before = d.querySelectorAll("#aopen .ahead__partner").length;
    draw("document.querySelector('#aopen .amore')", "CX3-ZED"); draw("document.querySelector('#aopen .amore')", "CX3-ZED"); await card.work.quiet();
    const twice = d.querySelectorAll("#aopen .ahead__partner").length;
    await open("CX4-ZED"); draw("document.createElement('div')", "CX4-ZED"); await card.work.quiet();
    ok(before === 1 && twice === 1 && d.querySelectorAll("#aopen .ahead__partner").length === 0,
      "the head is marked once however often the catalog is drawn, and a catalog drawn with no card behind it marks no account's head: " + J([before, twice, d.querySelectorAll("#aopen .ahead__partner").length]));
    a = await open("CX4-ZED");
    const make2 = a && byAct(a, "acct.partner", "CX4-ZED");
    await tap(make2); await tap(make2);
    const said = a && a.querySelector(".apart .aanswer");
    ok(!!said && t(said) === "Sent. They pay their partner price once you approve it.", "the answer to Make partner says they pay their partner price: " + (said && t(said)));
  } finally { card.w.close(); }
  /* 13 */
  const base = { u: "abcd-efgh", product: "salt", delivery: 0, paid: 0, msgs: [], payments: [], history: [] };
  const sheet = await richOwnerPage({ pageWork, review: (j) => { for (const o of j.orders) if (o.id === "ord-r1") Object.assign(o, { qty: 3, total: 300 }); return j; } });
  try {
    const d = sheet.d, part = async (name) => { byAct(d, "part.orders." + name).click(); await sheet.work.quiet(); };
    byAct(d, "nav.orders").click(); await sheet.work.quiet();
    await part("open"); const r = byAct(d, "order.open", "ord-r1"); if (r) r.click(); await sheet.work.quiet();
    const say = () => (cardOf(d, "ord-r1").querySelector("[data-maker-say]") || { textContent: "" }).textContent;
    const fl = { floor: 285, at: 3, exact: true }, desk = { partner: floorRefusal(100, { ...fl, held: "partner", trueFloor: 300 }, 3).error, floor: floorRefusal(100, fl, 3).error };
    sheet.refuse["/all/maker/orders/ord-r1/restate"] = desk.partner;
    await changeSheet(sheet, cardOf(d, "ord-r1"), { total: 100 });
    const partnerWords = say();
    sheet.refuse["/all/maker/orders/ord-r1/restate"] = desk.floor;
    await changeSheet(sheet, cardOf(d, "ord-r1"), { total: 100 });
    const floorWords = say();
    ok(/partner price/.test(desk.partner) && /floor/.test(desk.floor) && /^RM 100(?:[.]00)? is below their partner price of RM 285(?:[.]00)? for 3 units[.] Enter RM 285(?:[.]00)? or more[.]/.test(partnerWords) && !/The Counter could not do that/.test(partnerWords)
      && /^RM 100(?:[.]00)? is below the Floor of RM 285(?:[.]00)? for 3 units[.] Enter RM 285(?:[.]00)? or more[.]/.test(floorWords),
    "the Desk's own refusal under a partner's price (engine/stages.mjs floorRefusal) names both figures in plain words, and the Floor's still reads as the Floor: " + J([desk, partnerWords, floorWords]));
  } finally { sheet.w.close(); }
  /* the Approve card's ask, as the drafter's own flag words it (src/drafter.js, flag 3, made by partnerFlag above) */
  const flagged = { id: "2026-12-04T13:10:00.000Z", status: "pending", collection: "sales", party: "CX3-ZED", product: "salt", qty: 12.5, total: 700,
    entry: { at: "2026-12-04T13:10:00.000Z", type: "SELL", party: "CX3-ZED", makerRequest: "f".repeat(64) }, row: { qty: 12.5, total: 700 }, cost: { total: 600 }, margin: { rm: 100, pct: 14 },
    flags: await partnerFlag() };
  const ap = await richOwnerPage({ pageWork, review: (j) => ({ ...j, drafts: [flagged], queue: [] }) });
  try {
    const d = ap.d;
    await ap.work.quiet();
    byAct(d, "nav.orders").click(); await ap.work.quiet(); byAct(d, "part.orders.approve").click(); await ap.work.quiet();
    const c = d.querySelector('#makerDrafts [data-maker-card="draft:' + flagged.id + '"]');
    const lines = c ? [...c.querySelectorAll(":scope > .amb-task__flags .apflag")].map((x) => x.textContent.trim()) : [];
    ok(flagged.flags.length === 1 && J(lines) === J(["RM 700 for the goods is RM 50 under their partner price of RM 750."]), "the Approve card asks on a price under a partner's price, as it does under the Floor: " + J(lines));
  } finally { ap.w.close(); }
  /* 14 */
  const mk = (id, key) => ({ ...base, id, status: "acknowledged", qty: 1, total: 100, mode: "collect", at: "2026-12-10T02:00:00.000Z", ledgerKey: key });
  const reading = (order) => ({ ok: true, reading: { associate: true, departed: false, times: 10, rate: 58, step: 580, progress: 300, next: 0.52, given: 20, net: 38, unit: null, order } });
  const routes = {
    ["/all/maker/reward/" + encodeURIComponent("PX1-ZED|2026-12-10|100")]: reading({ rid: "s1", margin: 0, paid: true, step: 580, reaches: false, short: 0, under: true }),
    ["/all/maker/reward/" + encodeURIComponent("PX2-ZED|2026-12-10|100")]: reading({ rid: "s2", margin: 0, paid: false, step: 580, reaches: false, short: 280, under: true }),
    ["/all/maker/reward/" + encodeURIComponent("PX3-ZED|2026-12-10|100")]: reading({ rid: "s3", margin: 70, paid: true, step: 580, reaches: false, short: 0 })
  };
  const rw = await richOwnerPage({ pageWork, review: (j) => ({ ...j, orders: (j.orders || []).concat([mk("ord-u1", "PX1-ZED|2026-12-10|100"), mk("ord-u2", "PX2-ZED|2026-12-10|100"), mk("ord-u3", "PX3-ZED|2026-12-10|100")]) }),
    extra: (route) => routes[route] });
  try {
    const d = rw.d, click = async (e) => { if (e) e.click(); await rw.work.quiet(); };
    await rw.work.quiet();
    const chipOf = (id) => { const c = rw.card(id), r = c && c.querySelector("[data-reward]"); return r && !r.hidden ? t(r.querySelector(":scope > .amb-chip")) : null; };
    await click(byAct(d, "nav.orders")); await click(byAct(d, "part.orders.open"));
    const got = [], note = (id) => t(rw.card(id).querySelector("[data-reward] .orwdnote"));
    for (const id of ["ord-u1", "ord-u2", "ord-u3"]) { await click(byAct(d, "order.open", id)); got.push(chipOf(id)); }
    const notes = ["ord-u1", "ord-u2", "ord-u3"].map(note);
    ok(notes[0] === "A partner’s order counts only over the day’s Median." && notes[1] === notes[0] && /^Margin past 10 units/.test(notes[2]) && !/Once paid/.test(notes[0]),
      "under the Median the note says why it counts for nothing, not how a unit is paid; an order over it keeps the unit's note: " + J(notes));
    ok(J(got) === J(["Under the Median, not counted", "Under the Median, not counted", "Counted, paid"]),
      "an order under the day's Median reads Under the Median, not counted whether paid or not, before the paid state, and a paid order over it still reads Counted, paid: " + J(got));
  } finally { rw.w.close(); }
  /* 15 */
  const seen = [landingPage("abcd-efgh", "check-nonce", null), landingPage("", "check-nonce", null)];
  ok(seen.every((h) => h.length > 1000 && !/partner/i.test(h) && !/Under the Median/.test(h)) && /partner/i.test(landingPage("", "check-nonce", { master: "x", accounts: [] })),
    "the customer's page and the door carry no partner word and no Median chip, while his own page does: " + J(seen.map((h) => (h.match(/partner/gi) || []).length)));
}
