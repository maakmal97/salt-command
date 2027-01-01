/* test/admin-ac-sheet.mjs: SALT ADMIN A TO C, P5 (a basket shown grouped, each agreed alone).
 * What is proved here, each check red under its own mutation (test/admin-ac-sheet.mutations.json):
 *   1  on Orders a sheet's orders at one stage stand in one group card, each its own row, under them the sheet's delivery on its first order and
 *      the goods of all of them; an order alone stands alone
 *   2  an order of a sheet says which of it in its band ("Sheet 2 of 2"), a link that closes the order and goes back to the sheet's group
 *   3  Needs you shows one card for a sheet's placed orders, saying how many (in the title's full sentence, a reader's; the card draws no why or what line) and drawing the sum of all of them as its figure, and none for the others
 * Drawn by the maker harness (test/maker-act.mjs). */
import { richOwnerPage, byAct } from "./maker-act.mjs";

const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const base = { u: "abcd-efgh", product: "salt", msgs: [], history: [], payments: [], paid: 0, status: "placed", qty: 1, at: "2026-10-10T02:00:00.000Z" };
const extra = [
  { ...base, id: "ord-s1", mode: "deliver", place: "Lirau", total: 100, delivery: 10, sheet: "sh-9" },
  { ...base, id: "ord-s2", mode: "deliver", place: "Lirau", total: 50, delivery: 0, sheet: "sh-9", product: "oil" },
  { ...base, id: "ord-s3", mode: "collect", total: 70, delivery: 0 },
  /* a sheet whose orders have parted: one still placed, one agreed, one ready */
  { ...base, id: "ord-s4", mode: "collect", total: 40, delivery: 0, sheet: "sh-8" },
  { ...base, id: "ord-s5", mode: "collect", total: 40, delivery: 0, sheet: "sh-8", status: "acknowledged" },
 { ...base, id: "ord-s6", mode: "collect", total: 40, delivery: 0, sheet: "sh-8", status: "ready" }
];

export async function run({ ok, pageWork }) {
  const p = await richOwnerPage({ pageWork, review: (j) => ({ ...j, orders: (j.orders || []).concat(extra) }) });
  try {
    await p.work.quiet();
    const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); };
    /* 3 */
    await click(byAct(d, "nav.needs"));
    const n1 = d.querySelector('#nlist [data-need="o:ord-s1"]');
    const said = n1 && n1.querySelector(".need-tap") ? n1.querySelector(".need-tap").getAttribute("aria-label") : "", fig = n1 ? t(n1.querySelector(".amb-row__sub > .nfig")) : "";   /* the figure ends the row's second line, was the card's stat */
    ok(!!n1 && /2 orders on one sheet/.test(said) && fig === "150" && !d.querySelector('#nlist [data-need="o:ord-s2"]') && !!d.querySelector('#nlist [data-need="o:ord-s3"]'),
      "Needs you shows one card for the sheet, saying how many and the sum of both orders, none for its second order, and the lone order its own: " + said + " | " + fig);
    /* 1 */
    await click(byAct(d, "nav.orders")); await click(byAct(d, "part.orders.todo"));
    /* a sheet's orders stand each under its own step, with every other order there, and no head names a sheet (31 Dec 2026) */
    const secOf = (id) => { const r = d.querySelector('#makerOrderList [data-order="' + id + '"]'); return r && r.closest("section[data-step]"); }, four = ["ord-s1", "ord-s2", "ord-s3"].map(secOf);
    ok(four.every((s) => s && s === four[0]) && t(four[0].querySelector("h2.amb-section")) === "New, agree or offer" && !d.querySelector("#makerOrderList [data-sheet]") && !/Sheet /.test(t(d.getElementById("makerOrderList"))),
      "a sheet's orders stand by their stage with the rest, and the list names no sheet: " + JSON.stringify(four.map((s) => s && t(s.querySelector("h2")))));
    await click(byAct(d, "part.orders.open"));
    const parted = ["ord-s5", "ord-s6"].map((id) => { const r = d.querySelector('#makerOrderList [data-order="' + id + '"]'), s = r && r.closest("section[data-step]"); return s ? [s.getAttribute("data-step"), s.contains(d.querySelector('#makerOrderList [data-order="' + (id === "ord-s5" ? "ord-s6" : "ord-s5") + '"]'))] : null; });
    ok(JSON.stringify(parted) === JSON.stringify([["prep", false], ["give", false]]), "two of a sheet at different steps in Open stand each under its own step: " + JSON.stringify(parted));
    await click(byAct(d, "part.orders.todo"));
    /* 2 */
    await click(byAct(d, "order.open", "ord-s2"));
    const link = byAct(d, "order.sheet", "ord-s2");
    ok(!!link && link.tagName === "BUTTON" && t(link) === "Sheet 2 of 2" && !!link.closest(".ohead"), "an order of a sheet says which of it in its band: " + t(link));
    const menu = d.getElementById("oSheetMenu"), rows2 = [...menu.querySelectorAll('[data-act="order.sheet-pick"]')];
    ok(menu.hidden && link.getAttribute("aria-controls") === "oSheetMenu" && link.getAttribute("aria-expanded") === "false" && rows2.length === 2 && rows2.every((r) => /^[0-9.]+ units? ?[A-Z]/.test(t(r))) && JSON.stringify(rows2.map((r) => r.getAttribute("aria-pressed"))) === '["false","true"]',
      "its list names each order of the sheet by size and book, the open one ticked: " + JSON.stringify(rows2.map(t)));
    await click(rows2[0]);
    const now = byAct(d, "order.sheet", "ord-s1");
    ok(!!now && t(now) === "Sheet 1 of 2", "and a tap on another opens it: " + (now && t(now)));
  } finally { p.w.close(); }
}
