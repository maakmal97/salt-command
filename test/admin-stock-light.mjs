/* test/admin-stock-light.mjs: THE RESTOCK LIGHT MADE PLAIN, STOCK BY BOOK ON SALT ADMIN'S NEEDS YOU (and his
 * canvas Needs you of the same day, which put it under the cards). What is proved here, each check red under its own mutation (test/admin-stock-light.mutations.json):
 *   1  under the cards, every book, the worst light first and then the least cover, under the head Stock by book and the day; each book its name and the light in the
 *      Counter's words, in the light's tone, as the Desk measured it; a book with no light draws no word
 *   2  a row says why after the word, the shelf and the next lot, and its bar is the days of cover (a status list, no longer a table; the rules by case are
 *      in test/admin-stock-rows.mjs)
 *   3  a row is Ambient's meter row in a ruled list, in a room, and none of the old table's rules is left in the page's style
 *   4  each tick of the Needs you poll reads the stock again and the rows follow; a failed read keeps what was read, and none read hides it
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
  /* a row a book (li[data-book]), the light the first word of its second line as a toned strong, the shelf the trail's figure, the lot its caption, the bar a progress */
  const read = () => { const s = p.d.getElementById("nStock");
    const none = { textContent: "", className: "", classList: { contains: () => false }, querySelector: () => null, getAttribute: () => null, value: -1, max: -1 };
    return { s, rows: s ? [...s.querySelectorAll("li[data-book]")].map((r) => { const strong = r.querySelector(".amb-row__sub strong") || none, sub = t(r.querySelector(".amb-row__sub")), bar = r.querySelector("progress.amb-meter") || none;
      return { book: r.getAttribute("data-book"), tag: t(r.querySelector(".amb-row__title")), word: t(strong), tone: strong.className || "", why: sub.slice(t(strong).length).replace(/^ · /, ""),
        shelf: ((r.querySelector(".amb-row__amount") || none).firstChild || none).textContent, lot: t(r.querySelector(".amb-row__age")).replace(/^next lot /, ""), value: Number(bar.getAttribute("value")), max: Number(bar.getAttribute("max")) }; }) : [] }; };
  const tick = async () => { p.intervals.filter((i) => i.ms === 5000 && !i.off).forEach((i) => i.f()); await p.work.quiet(); };
  return { p, read, tick };
}

export async function run({ ok, pageWork }) {
  const first = { ok: true, today: "2026-10-22", books: { salt: book(14.89, -1.11, 16, 2.6, 8, "yellow"), oil: book(45, 42, 3, 15.1, 0, "green"),
    candy: book(0, 0, 2, null, 20, "red"), rice: book(9, 9, 0, 4, 0, "green"), gas: book(5, 5, 0, null, 0) }, by: { salt: "2026-10-25", candy: "2026-10-28", rice: "2026-10-30" } };
  const A = await page(pageWork, [first, { ok: true, today: "2026-10-22", books: { salt: book(0, 0, 16, null, 8, "red") }, by: {} }, { refuse: "down" }, { ok: true, today: "2026-10-23", books: {}, by: {} }]);
  try {
    /* 1 */
    const r = A.read();
    const before = r.s && r.s.previousElementSibling;
    /* Stock by book closes the queue pane, under the cards, since only hidden places may follow a split */
    /* the glance stands after the cards now, so Stock by book follows the glance, still under the cards and last in the queue's pane */
    ok(!!r.s && !r.s.hidden && !!before && before.id === "nGlanceBox" && !!before.previousElementSibling && before.previousElementSibling.id === "nlist" && !r.s.nextElementSibling && !!r.s.closest(".nsplit") && r.s.querySelector("h2.amb-section").firstChild.textContent === "Stock by book" && t(r.s.querySelector("h2 .amb-section__note")) === "Units · as at 22 Oct"
      && J(r.rows.map((x) => x.book)) === J(["candy", "salt", "rice", "oil", "gas"]) && J(r.rows.map((x) => x.tag)) === J(["Candy", "Salt", "Rice Black 200", "Oil", "Gas"])
      && r.rows.map((x) => x.word).join("|") === "Out of stock|Selling fast|Available|Available|"
      && J(r.rows.map((x) => x.tone)) === J(["amb-neg", "", "amb-pos", "amb-pos", ""]) && !r.s.querySelector("svg.psym"),
    "under the cards, every book, the worst light first then the least cover, its name and the light in the Counter's words and tone (Selling fast plain), none for a book with no light: " + J(r.rows.map((x) => [x.book, x.word, x.tone])));
    /* 2 */
    ok(J(r.rows.map((x) => [x.why, x.shelf, x.lot, x.value])) === J([
      ["2 promised", "0", "+20 due 28 Oct", 0],
      ["16 promised", "14.89", "+8 due 25 Oct", 0],
      ["lasts 4 d", "9", "Lot due 30 Oct", 4],
      ["lasts 15.1 d", "45", "", 15.1],
      ["lasts 4 wk+", "5", "None on order", 28]])
      && r.rows.every((x) => x.max === 28),
    "each row says why after its word, the shelf, the next lot and its cover on a bar of 28 days (promised once nothing is free): " + J(r.rows.map((x) => [x.why, x.shelf, x.lot, x.value])));
    /* 3 */
    const ul = r.s.querySelector(".amb-room > ul.amb-list.amb-list--ruled");
    const css = [...A.p.d.querySelectorAll("style")].map((s) => s.textContent).join("\n");
    ok(!!ul && ul.children.length === 5 && [...ul.children].every((li) => li.matches("li.amb-row.amb-row--meter") && !!li.querySelector("progress.amb-meter.amb-meter--goods")) && !r.s.querySelector("table") && !/\.nstock[ >][.a-z]/.test(css),
      "a row is Ambient's meter row in a ruled list in a room, no table, and no rule of the old rows and table is left in the page's style");
    /* 4 */
    const n0 = A.p.wire.filter((x) => x.startsWith("/all/maker/stock")).length;
    await A.tick();
    const r2 = A.read(), n1 = A.p.wire.filter((x) => x.startsWith("/all/maker/stock")).length;
    ok(n0 === 1 && n1 === 2 && r2.rows.length === 1 && r2.rows[0].word === "Out of stock", "a tick of the Needs you poll reads the stock again and the rows follow it: " + J([n0, n1, r2.rows.map((x) => x.word)]));
    await A.tick();
    const r3 = A.read();
    ok(A.p.wire.filter((x) => x.startsWith("/all/maker/stock")).length === 3 && J(r3.rows) === J(r2.rows) && !r3.s.hidden, "a failed read keeps what was read: " + J(r3.rows.map((x) => x.word)));
    await A.tick();
    const r4 = A.read();
    ok(r4.s.hidden && r4.rows.length === 0, "and a read with no book hides it: " + J(r4.rows));
  } finally { A.p.w.close(); }
  const D = await page(pageWork, [{ refuse: "The Desk is not updated yet." }]);
  try {
    const r = D.read();
    ok(!!r.s && r.s.hidden && r.rows.length === 0, "with nothing read it is hidden");
  } finally { D.p.w.close(); }
}
