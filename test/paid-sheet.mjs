/* test/paid-sheet.mjs: PAID, THE CASH HE TAKES ON AN ORDER WHOSE GOODS ARE OUT (11 Dec 2026, his word: "for recording order paid by cash, it only appears as Message,
 * where most of the time, I have to record it. So, it should say, Paid", one figure from nought up, and how a part payment, the balance, the whole, too much and a refund
 * are treated). What is proved here, each check red under its own mutation (test/paid-sheet.mutations.json), invented codes only (rule 2):
 *   P1  an order at Ready with every unit out and money owed has the row's move Paid; an older sale's keeps Message, and a claim of theirs waiting Received
 *   P2  Paid on the row opens the order and the Paid sheet over it, its one field filled with what is owed, and sends nothing
 *   P3  the line under the field says what follows as he types: paid in full, a part payment and what is left after it, too much and the refund it opens, and
 *       nothing at RM 0; an order part paid before says the balance, and what it owes is goods and delivery less what is paid
 *   P4  Record at RM 0 sends nothing and keeps the Sheet with what he typed, said in its foot
 *   P5  Record holds the cash ten seconds with its Undo on the card, then posts the one cash road once, {rid, amount}, and nothing else
 *   P6  the card's one filled pill is Paid on such an order, and none is drawn on an older sale, an order with units still to hand over or one whose claim waits
 *   P7  too much is held as it is, its excess said on the hold as a refund to them
 * Drawn by the maker harness (test/maker-act.mjs). */
import { richOwnerPage, byAct } from "./maker-act.mjs";

const J = JSON.stringify;
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const base = { product: "salt", delivery: 0, paid: 0, msgs: [], payments: [], history: [], at: "2026-10-10T00:00:00.000Z" };
const EXTRA = (u) => [
  { ...base, u, id: "ord-pd1", status: "ready", mode: "collect", qty: 1, moved: 1, total: 100 },
  { ...base, u, id: "ord-pd2", status: "ready", mode: "deliver", qty: 2, moved: 2, total: 200, delivery: 10, paid: 60 },
  { ...base, u, id: "ord-pd3", status: "ready", mode: "collect", qty: 1, moved: 1, total: 100, imported: true },
  { ...base, u, id: "ord-pd4", status: "ready", mode: "collect", qty: 1, moved: 1, total: 100, payments: [{ claim: "waiting", amount: 100, at: "2026-10-10T03:00:00.000Z" }] }
];

export async function run({ ok, pageWork }) {
  const p = await richOwnerPage({ pageWork, review: (j) => ({ ...j, orders: (j.orders || []).concat(EXTRA((j.orders || [])[0].u)) }) });
  try {
    await p.work.quiet();
    const d = p.d, w = p.w, click = async (e) => { if (e) e.click(); await p.work.quiet(); };
    const rowPill = (id) => { const r = d.querySelector('#makerOrderList .ordcard > [data-order="' + id + '"]'); return r ? byAct(r.parentNode, "order.move", id) : null; };
    const cardOf = (id) => [...d.querySelectorAll("#makerReview [data-maker-card]")].find((c) => c.getAttribute("data-maker-card") === id) || null;
    const sheet = () => d.getElementById("ynSheet");
    const field = (id) => sheet() && byAct(sheet(), "order.paid-amount", id);
    const told = () => t(sheet() && sheet().querySelector("[data-paid-told]"));
    const foot = () => t(sheet() && sheet().querySelector("#ynSay"));
    const type = (id, v) => { const f = field(id); f.value = String(v); f.dispatchEvent(new w.Event("input", { bubbles: true })); };
    const sentTo = (id, kind) => p.posts.filter((x) => x.route === "/all/maker/orders/" + id + "/" + kind).map((x) => x.body);
    const sentAny = (id) => p.posts.filter((x) => x.route.indexOf("/all/maker/orders/" + id + "/") === 0 && !/preview$/.test(x.route));
    const pillOn = (id) => { const c = cardOf(id), b = c && c.querySelector('.ordlead [data-act="order.paid"]'); return b && !b.hidden ? b : null; };
    const open = async (id) => { for (const pt of ["open", "todo"]) { if (cardOf(id)) return cardOf(id); await click(byAct(d, "part.orders." + pt)); const r = byAct(d, "order.open", id); if (r) await click(r); } return cardOf(id); };
    await click(byAct(d, "nav.orders"));
    await click(byAct(d, "part.orders.open"));

    /* P1 */
    const claimMove = async () => { await click(byAct(d, "part.orders.todo")); const m = t(rowPill("ord-pd4")); await click(byAct(d, "part.orders.open")); return m; }, m4 = await claimMove();
    ok(t(rowPill("ord-pd1")) === "Paid" && t(rowPill("ord-pd2")) === "Paid" && t(rowPill("ord-pd3")) === "Message" && m4 === "Received",
      "P1: an order at Ready with every unit out and money owed has the row's move Paid, an older sale's keeps Message and a claim waiting keeps Received: " + J([t(rowPill("ord-pd1")), t(rowPill("ord-pd2")), t(rowPill("ord-pd3")), m4]));

    /* P2 */
    const before = p.posts.length;
    await click(rowPill("ord-pd1"));
    const sh = sheet();
    ok(!!cardOf("ord-pd1") && !!sh && t(sh.querySelector(".amb-sheet__title")) === "Paid in cash" && !!field("ord-pd1") && field("ord-pd1").value === "100.00"
      && t(d.getElementById("ynGo")) === "Record" && p.posts.length === before && /^RM 100[.]00 owed[.]/.test(t(sh.querySelector(".amb-sheet__body > p"))),
      "P2: Paid on the row opens the order and the Paid sheet over it, its field filled with the RM 100.00 owed, and sends nothing: " + J([!!cardOf("ord-pd1"), sh && t(sh.querySelector(".amb-sheet__title")), field("ord-pd1") && field("ord-pd1").value, p.posts.length - before]));

    /* P3 */
    const full = told();
    type("ord-pd1", 40); const part = told();
    type("ord-pd1", 130); const over = told();
    type("ord-pd1", 0); const none = told();
    ok(full === "Paid in full: the order is settled." && part === "Part payment: RM 60.00 still owed after it." && /^RM 30[.]00 over what they owe opens as a refund to them once it folds: their credit at your next Agree, or mark it paid under Refunds on their account when you hand it back[.]$/.test(over)
      && none === "Type the cash received, above RM 0.",
      "P3: the line says paid in full, a part payment and what is left, too much and the refund it opens, and nothing at RM 0: " + J([full, part, over, none]));

    /* P4 */
    const b4 = p.posts.length;
    await click(d.getElementById("ynGo"));
    ok(!!sheet() && foot() === "Type the cash received, above RM 0. Nothing was sent." && p.posts.length === b4 && field("ord-pd1").value === "0",
      "P4: Record at RM 0 sends nothing and keeps the Sheet with what he typed, said in its foot: " + J([!!sheet(), foot(), p.posts.length - b4]));

    /* P5 */
    type("ord-pd1", 40);
    await click(d.getElementById("ynGo"));
    const undo = byAct(d, "order.cash-undo"), held = cardOf("ord-pd1") && t(cardOf("ord-pd1").querySelector("[data-maker-cash-status]"));
    const heldNothing = sentAny("ord-pd1").length === 0;
    p.timers.filter((x) => x.ms === 10000 && !x.off).forEach((x) => { x.off = true; x.f(); });
    await p.work.quiet();
    const cash = sentTo("ord-pd1", "cash");
    ok(!sheet() && !!undo && /^Cash received, RM 40[.]00: it goes in /.test(held) && heldNothing && cash.length === 1 && cash[0].amount === 40 && /^[0-9a-f]{32}$/.test(cash[0].rid)
      && J(Object.keys(cash[0]).sort()) === J(["amount", "rid"]) && sentAny("ord-pd1").length === 1,
      "P5: Record holds RM 40.00 ten seconds with its Undo on the card, then posts the one cash road once, {rid, amount}, and nothing else: " + J([!!sheet(), !!undo, held, heldNothing, cash, sentAny("ord-pd1").map((x) => x.route)]));

    /* P6 */
    const c2 = await open("ord-pd2"), pill2 = pillOn("ord-pd2");
    const c3 = await open("ord-pd3"), pill3 = c3 && c3.querySelector('[data-act="order.paid"]');
    const c4 = await open("ord-r1"), pill4 = c4 && c4.querySelector('[data-act="order.paid"]');
    const c5 = await open("ord-pd4"), pill5 = c5 && c5.querySelector('[data-act="order.paid"]');
    ok(!!c2 && !!pill2 && pill2.classList.contains("amb-pill") && !pill2.classList.contains("amb-pill--quiet") && !!c3 && !pill3 && !!c4 && !pill4 && !!c5 && !pill5,
      "P6: the card's one filled pill is Paid on an order at Ready, out and owing, and none is drawn on an older sale, units still to hand over or a claim waiting: " + J([!!c2, !!pill2, !!c3, !!pill3, !!c4, !!pill4, !!c5, !!pill5]));

    /* P3 (the balance) and P7 */
    await open("ord-pd2");
    await click(pillOn("ord-pd2"));
    const bal = told(), fill = field("ord-pd2") && field("ord-pd2").value, owed = t(sheet() && sheet().querySelector(".amb-sheet__body > p"));
    type("ord-pd2", 180);
    await click(d.getElementById("ynGo"));
    const held7 = cardOf("ord-pd2") && t(cardOf("ord-pd2").querySelector("[data-maker-cash-status]"));
    ok(bal === "The balance: the order is settled." && fill === "150.00" && /^RM 150[.]00 owed after RM 60[.]00 paid[.]/.test(owed) && !sheet()
      && /^Cash received, RM 180[.]00, RM 30[.]00 over what they owe, a refund to them: it goes in /.test(held7) && sentAny("ord-pd2").length === 0,
      "P7: an order part paid before says the balance of its goods and delivery, and too much is held as it is, its excess said as a refund to them: " + J([bal, fill, owed, held7]));
  } catch (e) { ok(false, "paid-sheet stopped on an error: " + (e && e.stack)); }
  finally { p.w.close(); }
}
