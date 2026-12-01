/* test/admin-assoc-table.mjs: THE ASSOCIATES AS ONE REGISTER (01 Dec 2026; his canvas comment on purposeful design, and his word that a book with no reward starts folded;
 * docs/handoff-tables-purpose.md, Fable's plan B). Tables that share their heads are one table: every book's associates stand in ONE table, one head, a <tbody> a book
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
 * Drawn by the maker harness (test/maker-act.mjs). */
import { richOwnerPage, enter } from "./maker-act.mjs";

const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const J = JSON.stringify;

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
      && J(grp.map(t)) === J(["Salt · 2 associates", "Oil · 1 associate · no reward on this book", "Candy", "Rice · 2 associates · no reward on this book"]),
    "a tbody a book in the order sent, opened by a group row of its name, how many and, where no row has a reward, that there is none: " + J(grp.map(t)));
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
      "a book with a reward and a book with nobody have no toggle, their group row plain words: " + J([t(salt), t(emptyOne)]));
    /* 9 */
    const css = [...d.querySelectorAll("style")].map((s) => s.textContent).join("\n");
    ok(/\.atable tr\.off > th, \.atable tr\.off > td \{ color: var\(--amb-ink-2\); \}/.test(css) && !/\.atable tr\.off \{[^}]*opacity/.test(css) && gone.classList.contains("off"),
      "an associate who is away takes the second ink on every cell, and no opacity dims the row: " + (css.match(/\.atable tr\.off[^}]*\}/g) || []).join(" "));
  } finally { p.w.close(); }
}
