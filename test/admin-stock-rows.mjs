/* test/admin-stock-rows.mjs: STOCK BY BOOK AS A STATUS LIST.
 * A book is ONE ROW saying whether it runs out before more arrives: its coin and name, the light the Desk judged as one toned word with why after it, the shelf the
 * one figure, the next lot under it, and the days of cover the one bar on a fixed four weeks. Free and Agreed are not shown. Each check is red under its own
 * mutation (test/admin-stock-rows.mutations.json):
 *   1  a list, not a table: a meter row a book in Ambient's ruled list, in a room, the head note saying Units and the day
 *   2  worst light first, then the least cover
 *   3  the light is one toned word (Out of stock negative, Low on stock warning, Selling fast plain, Available positive); the row carries the book's coin in its hue,
 *      its name and its light
 *   4  why follows the word: N promised only when nothing is free and something is agreed, else how long it lasts, and lasts 4 wk+ from four weeks
 *   5  the shelf is the one figure, its unit said to a reader and not drawn
 *   6  the next lot: +units due on its day, +units alone with no day, Lot due on its day with none on the way, None on order unless the light is green, which says nothing
 *   7  the bar is the days of cover on a scale of 28, empty with nothing free, full from four weeks, never past its end, hidden from a reader
 *   8  no chip but the title's book chip, no pill in the list (the three ways stand under it), no Free and no Agreed: the tone and the figures say it once
 *   9  a book with no light says why alone, in no toned word, and carries no light
 *  10  a book with something free and no cover left (cover rounds to 0 d) says it lasts 0 d and never that it is promised
 * Drawn by the maker harness (test/maker-act.mjs). */
import { richOwnerPage, byAct } from "./maker-act.mjs";

const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const J = JSON.stringify;
const book = (shelf, free, commit, coverDays, transit, light) => ({ shelf, free, commit, coverDays, transit, ...(light ? { light } : {}) });

async function page(pageWork, answers) {
  let n = 0;
  const p = await richOwnerPage({ pageWork, extra: (route) => (route === "/all/maker/stock" ? answers[Math.min(n++, answers.length - 1)] : undefined) });
  await p.work.quiet();
  byAct(p.d, "nav.needs").click(); await p.work.quiet();
  const none = { textContent: "", className: "", classList: { contains: () => false }, querySelector: () => null, getAttribute: () => null, value: -1, max: -1 };
  const read = () => {
    const s = p.d.getElementById("nStock");
    return { s, rows: s ? [...s.querySelectorAll("li[data-book]")].map((r) => {
      const strong = r.querySelector(".amb-row__sub strong") || none, sub = t(r.querySelector(".amb-row__sub")), amount = r.querySelector(".amb-row__amount") || none, age = r.querySelector(".amb-row__age"), bar = r.querySelector("progress") || none;
      return { book: r.getAttribute("data-book"), light: r.getAttribute("data-light"), title: t(r.querySelector(".amb-row__title")), plain: plainBook(r.querySelector(".amb-row__title")), chip: !!r.querySelector(".amb-row__title > .amb-chip"), coin: (r.firstElementChild || none).className, word: t(strong), tone: strong.className || "", sub, why: sub.slice(t(strong).length).replace(/^ · /, ""),
        shelf: (amount.firstChild || none).textContent, said: t(amount.querySelector(".amb-vh")), lot: age ? t(age) : null, lotSaid: age && age.querySelector(".amb-vh") ? t(age.querySelector(".amb-vh")) : null,
        value: Number(bar.getAttribute("value")), max: Number(bar.getAttribute("max")), hidden: bar.getAttribute("aria-hidden"), barClass: bar.className || "" };
    }) : [] };
  };
  const tick = async () => { p.intervals.filter((i) => i.ms === 5000 && !i.off).forEach((i) => i.f()); await p.work.quiet(); };
  return { p, read, tick };
}

/* a book's name is never in plain words on these rows, only inside its chip */
const plainBook = (node) => { if (!node) return "none"; const w = node.ownerDocument.createTreeWalker(node, 4); let s = ""; while (w.nextNode()) if (!w.currentNode.parentElement.closest(".amb-chip")) s += w.currentNode.textContent; return s; };
const BOOKS = /\b(salt|oil|candy|rice|gas)\b/i;
export async function run({ ok, pageWork }) {
  /* gas is read before oil and has more cover, so two reds are ordered by cover alone; candy is selling fast with less cover than the amber salt, so a light outranks cover;
     oil is out with thirty promised and a lot due; gas out with nothing agreed or coming; salt low, free although some is agreed; rice available, past four weeks */
  const first = { ok: true, today: "2026-12-01", books: { gas: book(0, 0, 0, 0.5, 0, "red"), oil: book(0, 0, 30, 0, 25, "red"), salt: book(7.5, 5, 2.5, 3, 2.5, "amber"),
    candy: book(6, 6, 0, 2, 0, "yellow"), rice: book(30, 30, 0, null, 0, "green") }, by: { oil: "2026-12-05", salt: "2026-12-08", candy: "2026-12-08" } };
  /* a book with no light, fifty days of cover and a lot with no day; a green book with a lot due and one with none on the way */
  const second = { ok: true, today: "2026-12-01", books: { gas: book(8, 8, 0, 50, 3, null), oil: book(9, 9, 0, null, 0, "green"), rice: book(4, 4, 0, null, 0, "green") }, by: { oil: "2026-12-09" } };
  /* salt with two free and three agreed, whose cover rounds to nought: something is free, so it lasts 0 d, whatever is agreed */
  const third = { ok: true, today: "2026-12-01", books: { salt: book(2, 2, 3, 0, 0, "amber") }, by: {} };
  const A = await page(pageWork, [first, second, third]);
  try {
    const r = A.read(), ul = r.s && r.s.querySelector(".amb-room > ul.amb-list.amb-list--ruled");
    /* 1 */
    ok(!!r.s && !r.s.hidden && !!ul && r.s.querySelector("h2.amb-section").firstChild.textContent === "Stock by book" && t(r.s.querySelector("h2 .amb-section__note")) === "Units · as at 01 Dec"
      && ul.getAttribute("aria-label") === "Stock by book, worst first" && r.rows.length === 5 && [...ul.children].every((li) => li.matches("li.amb-row.amb-row--meter[data-book]")) && !r.s.querySelector("table"),
    "Stock by book is a ruled list in a room, a meter row a book, under the head Units and the day, and no table: " + J(r.rows.map((x) => x.book)));
    /* 2 */
    ok(J(r.rows.map((x) => x.book)) === J(["oil", "gas", "salt", "candy", "rice"]),
      "worst light first, then the least cover: the reds by cover (oil, gas), the amber, the yellow although it holds less cover than the amber, then the green: " + J(r.rows.map((x) => x.book)));
    /* 3 */
    ok(J(r.rows.map((x) => [x.word, x.tone])) === J([["Out of stock", "amb-neg"], ["Out of stock", "amb-neg"], ["Low on stock", "amb-warn"], ["Selling fast", ""], ["Available", "amb-pos"]])
      && J(r.rows.map((x) => x.light)) === J(["red", "red", "amber", "yellow", "green"])
      && r.rows.every((x) => /amb-thumb--(mark|element)/.test(x.coin) && /amb-kind-[1-6]/.test(x.coin)) && /amb-thumb--element/.test(r.rows[4].coin)   /* rice, a variant, is its element */ && J(r.rows.map((x) => x.title)) === J(["Oil", "Gas", "Salt", "Candy", "Rice Black 200"]),
    "the light is one word in its tone (Selling fast plain); the row carries the book's coin in its hue, its name and its light: " + J(r.rows.map((x) => [x.title, x.word, x.tone, x.coin])));
    ok(r.rows.length === 5 && r.rows.every((x) => x.chip && !BOOKS.test(x.plain)), "13 a stock row's title is the book's chip, its name in no plain words: " + J(r.rows.map((x) => [x.plain, x.chip])));
    /* 4 */
    ok(J(r.rows.map((x) => x.why)) === J(["30 promised", "", "lasts 3 d", "lasts 2 d", "lasts 4 wk+"]),
      "why follows the word: promised only where nothing is free and something is agreed (oil), nothing for gas, and salt, free with some agreed, says how long it lasts: " + J(r.rows.map((x) => x.why)));
    /* 5 */
    ok(J(r.rows.map((x) => [x.shelf, x.said])) === J([["0", "units on the shelf"], ["0", "units on the shelf"], ["7.5", "units on the shelf"], ["6", "units on the shelf"], ["30", "units on the shelf"]])
      && r.s.querySelectorAll(".amb-row__amount > .amb-vh").length === 5,
    "the shelf is the one figure, its unit said to a reader in visually hidden words and never drawn: " + J(r.rows.map((x) => [x.shelf, x.said])));
    /* 6 */
    ok(J(r.rows.map((x) => [x.lot, x.lotSaid])) === J([["next lot +25 due 05 Dec", "next lot"], ["None on order", null], ["next lot +2.5 due 08 Dec", "next lot"], ["Lot due 08 Dec", null], [null, null]]),
      "the next lot: units due on their day, Lot due on its day with none on the way, None on order unless the light is green, which says nothing: " + J(r.rows.map((x) => x.lot)));
    /* 7 */
    ok(r.rows.every((x) => x.max === 28 && x.hidden === "true" && /\bamb-meter\b/.test(x.barClass) && /\bamb-meter--goods\b/.test(x.barClass)) && J(r.rows.map((x) => x.value)) === J([0, 0, 3, 2, 28]),
      "the bar is the days of cover on four weeks: empty with nothing free, full where the cover has no end, hidden from a reader: " + J(r.rows.map((x) => [x.value, x.max, x.hidden])));
    /* 8 */
    const said = t(r.s);
    const ways = [...r.s.querySelectorAll(".amb-pill")].map((x) => x.getAttribute("data-act"));
    ok(!r.s.querySelector(".amb-chip:not(.amb-row__title > .amb-chip), table, svg.psym") && !r.s.querySelector("ul .amb-pill") && J(ways) === J(["need.count", "need.restock", "need.nonrev"])
      && !/\b(Free|Agreed|Of shelf|Cover)\b/.test(said), "no chip but the title's book chip (v1588 part 13), no pill in the list, the three ways under it, no Free and no Agreed: " + J([ways, said.slice(0, 160)]));
    /* 9, and the rest of 6 and 7, on the next read */
    await A.tick();
    const r2 = A.read(), gas = r2.rows[0];
    ok(J(r2.rows.map((x) => x.book)) === J(["gas", "oil", "rice"]) && gas.light === null && gas.word === "" && gas.sub === "lasts 50 d" && !r2.s.querySelector('li[data-book="gas"] .amb-row__sub strong') && r2.rows[1].light === "green",
      "a book with no light says why alone, in no toned word, and carries no light: " + J(gas));
    ok(J(r2.rows.map((x) => [x.lot, x.lotSaid])) === J([["next lot +3", "next lot"], ["Lot due 09 Dec", null], [null, null]]),
      "a lot with no day is its units alone, a green book with a lot due says its day, and a green one with none on the way says nothing: " + J(r2.rows.map((x) => x.lot)));
    ok(gas.value === 28 && gas.max === 28, "a bar never runs past its end: fifty days of cover fill it as four weeks do: " + J([gas.value, gas.max]));
    /* 10 */
    await A.tick();
    const r3 = A.read(), lean = r3.rows[0];
    ok(r3.rows.length === 1 && lean.book === "salt" && lean.word === "Low on stock" && lean.why === "lasts 0 d" && !/promised/.test(lean.sub) && lean.value === 0,
      "a book with something free and cover rounded to nought says it lasts 0 d, never that it is promised, whatever is agreed: " + J(lean));
  } finally { A.p.w.close(); }
}
