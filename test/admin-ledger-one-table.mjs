/* test/admin-ledger-one-table.mjs: THE LEDGER CHECK AS ONE TABLE (01 Dec 2026; his canvas comment: "the tables have the same exact column headers, then they should not have
 * different widths", the hand-over of 01 Dec 2026 (in git history), Fable's plan C). Open orders, Pending orders and the latest twenty share their heads, so they are ONE table, one head
 * of nine, a <tbody> a part opened by its group row; where there is no room a line is brief. Each check is red under its own mutation
 * (test/admin-ledger-one-table.mutations.json):
 *   1  one table in a late room, one head of nine, whatever the parts hold
 *   2  a tbody a part in the order Open, Pending, Latest 20, each opened by a group row with its name and count
 *   3  a part with nothing in it keeps its group row and says so in one line of its own, in the same table
 *   4  an order's reference is its row's title and opens the order; its date, customer, book and stage are bare words, its owed the one figure, its units spare
 *   5  the figures stand right: Units, Total, Owed and Handed over
 * Drawn by the maker harness (test/maker-act.mjs). */
import { richOwnerPage, byAct } from "./maker-act.mjs";

const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const J = JSON.stringify;
const r = (rid, date, customer, product, qty, total, owed, advance, moved, stage) => ({ rid, date, customer, product, qty, total, paid: total - owed, owed, advance, moved, stage, pay: "x", deliv: "y" });
const OPEN = [r("s9", "2027-01-05", "CA1-BBB", "oil", 2, 200, 110, 5, 1, "Open · Advance"), r("s7", "2027-01-03", "CA1-CCC", "candy", 4, 80, 0, 0, 0, "Open · Deferred")];
const PENDING = [r("s10", null, "CA1-DDD", "salt", 1, 100, 100, 0, 0, "Pending")];
const RECENT = [OPEN[0], PENDING[0], r("s4", "2027-01-04", "CA1-DDD", "rice", 1, 30, 0, 0, 1, "Completed")];
const answer = (lists) => (route) => route === "/all/maker/ledger" ? { ok: true, version: 3, orders: 9, ...lists } : undefined;

export async function run({ ok, pageWork }) {
  const open = async (lists) => {
    const p = await richOwnerPage({ pageWork, extra: answer(lists) });
    byAct(p.d, "nav.orders").click(); await p.work.quiet();
    byAct(p.d, "part.orders.ledger").click(); await p.work.quiet();
    return p;
  };
  const p = await open({ open: OPEN, pending: PENDING, recent: RECENT });
  try {
    const { d } = p, tables = [...d.querySelectorAll("#oLedger table")], tb = tables[0];
    /* 1 */
    const heads = tb ? [...tb.querySelectorAll("thead th")].map((h) => t(h)) : [];
    ok(tables.length === 1 && tb.matches("#led-book > .amb-room.amb-room--late > table.amb-table.amb-table--stack.amb-table--brief.ledtable") && tb.querySelectorAll("thead").length === 1
      && J(heads) === J(["Order", "Date", "Customer", "Book", "Units", "Total", "Owed", "Handed over", "Stage"]),
    "the three parts are one table in a late room, one head of nine: " + J([tables.length, heads]));
    /* 2 */
    const bodies = tb ? [...tb.tBodies] : [], grp = bodies.map((b) => b.querySelector("tr.amb-table__group > th[scope=rowgroup]"));
    ok(bodies.length === 3 && J(bodies.map((b) => b.id)) === J(["led-open", "led-pending", "led-recent"]) && grp.every((g, i) => !!g && g.getAttribute("colspan") === "9" && g.id === bodies[i].id + "-h" && g.parentElement === bodies[i].rows[0])
      && J(grp.map(t)) === J(["Open orders · 2", "Pending orders · 1", "Latest 20 orders · 3"]) && J(bodies.map((b) => b.querySelectorAll("tr[data-rid]").length)) === J([2, 1, 3]),
    "a tbody a part in the order Open, Pending, Latest 20, each opened by a group row of its name and count: " + J(grp.map(t)));
    /* 4 */
    const first = d.querySelector('#led-open tr[data-rid="s9"]'), c = first ? [...first.children] : [];
    const ref = c[0] && c[0].querySelector("button.amb-ref.lopen");
    ok(c.length === 9 && c[0].matches("th[scope=row]") && !!ref && ref.getAttribute("data-act") === "ledger.open" && t(ref) === "s9" && ref.getAttribute("aria-label") === "Open s9 to change it"
      && [1, 2, 3, 8].every((i) => c[i].classList.contains("amb-table__bare")) && c[6].classList.contains("amb-table__lead") && c[4].classList.contains("amb-table__spare") && !c[5].classList.contains("amb-table__lead") && !c[7].classList.contains("amb-table__bare"),
    "an order's reference is its row's title and opens the order; date, customer, book and stage are bare words, owed the one figure and units spare: " + J(c.map((x) => x.className || x.tagName)));
    /* 5 */
    ok(J([...tb.querySelectorAll("thead th")].map((h) => h.classList.contains("is-num"))) === J([false, false, false, false, true, true, true, true, false]) && c.slice(4, 8).every((x) => x.classList.contains("is-num")) && !c[8].classList.contains("is-num"),
      "the figures stand right: units, total, owed and handed over: " + J(c.map((x) => x.classList.contains("is-num"))));
  } finally { p.w.close(); }
  /* 3 */
  const e = await open({ open: [], pending: PENDING, recent: [] });
  try {
    const tables = [...e.d.querySelectorAll("#oLedger table")], bodies = tables[0] ? [...tables[0].tBodies] : [];
    const none = bodies.map((b) => [...b.querySelectorAll("tr.amb-table__none.rnone > td")].map((td) => [t(td), td.getAttribute("colspan")]));
    ok(tables.length === 1 && bodies.length === 3 && J(none) === J([[["No open orders.", "9"]], [], [["No orders on the book.", "9"]]]) && J([...tables[0].querySelectorAll("tr.amb-table__group th")].map(t)) === J(["Open orders · 0", "Pending orders · 1", "Latest 20 orders · 0"])
      && bodies[0].rows.length === 2 && bodies[1].rows.length === 2,
    "a part with nothing in it keeps its group row and says so in one line of its own, in the same table: " + J(none));
  } finally { e.w.close(); }
}
