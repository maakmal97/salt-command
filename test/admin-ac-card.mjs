/* test/admin-ac-card.mjs: SALT ADMIN A TO C, P1 AND P2 (20 Oct 2026; docs/plan-counter-admin-ac.html). His order card in the Counter's language.
 * What is proved here, each check red under its own mutation (test/admin-ac-card.mutations.json):
 *   1  the head is the band (canvas V11): the action as a chip by the short reference, the units as the heading over the buyer's code, the
 *      goods' total, and the way ("<place> · ASAP · +RM n delivery" or "Collect at <code>")
 *   2  a collection waiting at one of his points is itself the link to the maps app, read off the order's own snapshot, and plain text once
 *      the goods are all handed over
 *   3  the receipt: each payment received with its way and its day where they add up to what is paid; Owed stands in the due row only while
 *      something is owed; Settled when nothing is
 *   5  the Bill: headed Bill, Goods, Delivery cost, the Total of goods and delivery, then what is paid and owed
 *   4  Paid is the fourth of five steps: part paid it says how much of what, and it is done once settled, ahead of the goods if paid first
 * Drawn by the maker harness (test/maker-act.mjs). */
import { richOwnerPage, byAct, PART_OF } from "./maker-act.mjs";

const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const base = { u: "abcd-efgh", product: "salt", delivery: 0, msgs: [], history: [], at: "2026-10-10T02:00:00.000Z" };
const extra = [
  { ...base, id: "ord-rz", status: "ready", mode: "collect", qty: 2, total: 100, paid: 100, moved: 0, point: "Z9", pointAt: { lat: 3.14786, lng: 101.69369 },
    payments: [{ at: "2026-10-10T03:00:00.000Z", amount: 40, method: "transfer" }, { at: "2026-10-10T04:00:00.000Z", amount: 60, method: "cod" }] },
  { ...base, id: "ord-ry", status: "ready", mode: "collect", qty: 1, total: 100, paid: 0, moved: 1, point: "Z9", pointAt: { lat: 3.14786, lng: 101.69369 }, payments: [] },
  { ...base, id: "ord-ad", status: "acknowledged", mode: "deliver", place: "Lirau", qty: 1, total: 100, delivery: 10, paid: 40, sheet: "sh-1",
    payments: [{ at: "2026-10-10T03:00:00.000Z", amount: 40, method: "transfer" }] },
  { ...base, id: "ord-ae", status: "acknowledged", mode: "deliver", place: "Lirau", qty: 1, total: 50, delivery: 0, paid: 0, sheet: "sh-1", product: "oil", payments: [] },
  { ...base, id: "ord-out", status: "ready", mode: "collect", qty: 1, moved: 1, movedOn: "2026-10-12", total: 50, payments: [] },
  { ...base, id: "ord-exp", status: "expired", mode: "collect", qty: 1, total: 50, payments: [] }
];

export async function run({ ok, pageWork }) {
  const p = await richOwnerPage({ pageWork, review: (j) => ({ ...j, orders: (j.orders || []).concat(extra) }) });
  try {
    await p.work.quiet();
    const d = p.d, go = async (part) => { byAct(d, "nav.orders").click(); await p.work.quiet(); byAct(d, "part.orders." + (PART_OF[part] || part)).click(); await p.work.quiet(); };
    const tap = async (id) => { byAct(d, "order.open", id).click(); await p.work.quiet(); return p.card(id); };
    /* 2 Nov 2026: a ready order whose goods are all out says Collected, never "To hand over", and its moment the day they went */
    await go("paid");
    const OUT = await tap("ord-out"), ohd = OUT && OUT.querySelector(".ohead");
    ok(!!ohd && t(ohd.querySelector(".oband__head .amb-chip:not([data-ref])")) === "Collected" && /Collected/.test(t(ohd)), "goods all out: the chip says Collected, not To hand over: " + (ohd && t(ohd).slice(0, 120)));
    /* 2 Nov 2026: Ended's line counts every order shown into a word, so its parts add up to its total */
    await go("ended");
    const endLine = t(d.getElementById("makerReviewStatus")), endN = Number((/^(\d+) ended order/.exec(endLine) || [])[1]);
    const endSum = [...endLine.matchAll(/(\d+) (declined|cancelled|written off|closed on the book)/g)].reduce((a, m) => a + Number(m[1]), 0);
    ok(endN > 0 && endSum === endN, "Ended's line accounts for every order it shows: " + endLine);
    await go("ready");
    const R = await tap("ord-rz"), head = R && R.querySelector(".ohead");
    /* 1 */
    /* 20 Oct 2026 (canvas V11): the action as a chip by the reference. 2 Nov 2026 (his Orders canvas, page 2): the Counter's own band, its foot the book's
       tag, the buyer's code and the units at the right; the goods' total is the Bill's */
    /* 16 Nov 2026, the move to Ambient: the shared band is plain classes on the site's layer (place C); his chip and his foot are his own until his side is redrawn */
    ok(!!head && head.classList.contains("oband") && t(head.querySelector(".oband__head .amb-chip:not([data-ref])")) === "To hand over"
      && /^[A-Z0-9]{4}-[A-Z0-9]{3}$/.test(t(head.querySelector(".oband__head > [data-ref]"))) && t(head.querySelector(".oband__foot .mq")) === "2 units"
      /* 16 Nov 2026 (the proofs): the band's foot holds the units and the buyer, never the order's raw status word */
      && ![...head.querySelector(".oband__foot").querySelectorAll("*")].some((e) => /^(placed|acknowledged|ready|done|declined|cancelled)$/.test(t(e)))
      && t(head.querySelector(".oband__foot .ogoods__who")) === "CX1-ZED" && /^Ready /.test(t(head.querySelector(".oband__when .omoment"))),
      "his order's head is the band: the action as a chip by the short reference, the moment and the way, the buyer and the units: " + t(head));
    ok(t(head.querySelector(".oway")) === "Collect at Z9", "a collection says where: " + t(head && head.querySelector(".oway")));
    /* 2 */
    const pin = head && head.querySelector("a.oway--link");
    ok(!!pin && /3\.14786,101\.69369/.test(pin.getAttribute("href")) && pin.getAttribute("aria-label") === "Point Z9 in maps",
      "a collection waiting at his point is itself the link to the maps app, at the point's own place: " + (pin && pin.getAttribute("href")));
    /* 3 */
    /* 2 Nov 2026: the Bill is a settings list, a payment's way and day its row's second line */
    const pays = [...R.querySelectorAll(".ordmoney [data-pay]")].map((r) => [t(r.querySelector(".obill__sub")), t(r.querySelector(".amb-setting__value"))]);
    ok(pays.length === 2 && /^DuitNow Transfer, /.test(pays[0][0]) && /^RM 40/.test(pays[0][1]) && /, /.test(pays[1][0]) && /^RM 60/.test(pays[1][1]),
      "each payment received stands on its own line with its way and its day: " + JSON.stringify(pays));
    const settled = [...R.querySelectorAll(".ordmoney .amb-setting")].find((r) => /^Settled/.test(t(r)));
    ok(!!settled && !!settled.querySelector(".osettled") && !R.querySelector(".ordmoney .obill__due"),
      "paid in full, the card says Settled and draws no due row");
    const Y = await tap("ord-ry");
    ok(!!Y && !Y.querySelector(".ohead a.oway--link") && t(Y.querySelector(".ohead .oway")) === "Collect at Z9", "all handed over, the way is no longer a link");
    await go("confirmed");
    const A = await tap("ord-ad"), due = A && A.querySelector(".ordmoney .obill__due") && A.querySelector(".ordmoney .obill__due").closest(".amb-setting");
    ok(!!due && /^Owed/.test(t(due)) && /RM 70/.test(t(due)) && t(A.querySelector(".ohead .oway")) === "Lirau · ASAP · +RM 10.00 delivery"
      && t(A.querySelector(".ohead .oband__head .amb-chip:not([data-ref])")) === "To make ready",
      "something owed stands in the due row, and a delivery says where to and when, as the customer reads it: " + t(due) + " / " + t(A && A.querySelector(".oway")));
    /* 5 (20 Oct 2026, canvas V21, V24): the Bill, headed so, Goods, Delivery cost, the Total, then what is paid and owed */
    /* 2 Nov 2026: the Bill is the Counter's (oBillOf), a settings list under its grey head; the total's name heavier */
    const bill = A.querySelector(".ordmoney"), labels = bill ? [...bill.querySelectorAll(":scope > li > .amb-setting")].map((r) => t(r.querySelector(".obill__k"))) : [];
    const totRow = bill && bill.querySelector("[data-total]");
    ok(!!bill && bill.classList.contains("amb-settings__list") && t(bill.previousElementSibling) === "Bill" && bill.previousElementSibling.classList.contains("amb-settings__head")
      && !!totRow && totRow.classList.contains("obill__total")
      && JSON.stringify(labels.map((l) => l.replace(/^(Paid|Goods).*/, "$1"))) === JSON.stringify(["Goods", "Delivery cost", "Total", "Paid", "Owed"])   /* 30 Nov 2026 (the pace): the Handed row is gone, its words are the Bill's two labelled meters at its head (test/pace-admin-card.mjs) */
      && /RM 110\.00/.test(t(totRow)), "the Bill: its heading, Goods, Delivery cost, the Total of goods and delivery, Paid, then Owed: " + JSON.stringify([labels, t(totRow)]));
    /* 4 (20 Oct 2026, canvas V17, V30): Paid is the fourth step; part paid it says how much of what, and done once nothing is owed */
    const paidOf = (c) => c && c.querySelector('.amb-steps [data-step="paid"]'), names = (c) => [...c.querySelectorAll(".amb-steps .amb-step__title")].map((n) => t(n));
    const PA = paidOf(A);
    ok(!!PA && JSON.stringify(names(A)) === JSON.stringify(["Placed", "Agreed", "Ready", "Paid", "Delivered"]) && t(PA.querySelector(".amb-step__text")) === "RM 40/110"
      && !PA.classList.contains("is-done"), "part paid, the Paid step, fourth, says how much of what: " + JSON.stringify([names(A), t(PA)]));
    const PZ = paidOf(R);
    ok(!!PZ && PZ.classList.contains("is-done") && !R.querySelector(".amb-steps .amb-step:last-child").classList.contains("is-done"),
      "settled before the goods go, Paid is done ahead of Collected: " + t(PZ));
  } finally { p.w.close(); }
}
