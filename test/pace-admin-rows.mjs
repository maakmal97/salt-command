/* test/pace-admin-rows.mjs: THE PACE ON SALT ADMIN'S ORDER ROWS (30 Nov 2026, his "A" of the pace design, Ambient 0.7.45). Display and markup only: no route, request body,
 * price, booking or stored shape changes. An order row that has moved part way draws Ambient's amb-pace under its second line, two slim lanes on one fixed scale, goods
 * handed over on top and money paid beneath; it is drawn from the first movement until both are complete. Each check below is proved red by its own mutation
 * (test/pace-admin-rows.mutations.json, run with tools/section.mjs). Every code and figure is invented, but the three sheets are CA7-AMP's real ones (Salt 5 units at
 * RM 450, 2.5 out and RM 225 paid; Oil 50 units at RM 450, 20 out and RM 225 paid; Gas 2 units at RM 100, 1 out and RM 50 paid).
 *   P1  the three real sheets each draw the pace, goods lane then money lane, each lane's whole and figure those of its order
 *   P2  the pace stands in .amb-row__text straight after .amb-row__sub, last in the text, aria-hidden, and never inside the second line
 *   P3  goods all out with nothing paid draws it (goods full, money empty), and prepaid with nothing out draws it (goods empty, money full)
 *   P4  both complete, and both empty, draw none; a measure within 0.0004 of a unit of its whole counts as full and within it of nothing as nothing
 *   P5  a delivery's money lane is goods and delivery together, and its link says delivered, not collected
 *   P6  what is owed is ordDue's: their credit counts as paid, and a claim not yet received never fills the money lane
 *   P7  a practice order, a book's row, an order of several books, a placed order and a done order draw none
 *   P8  the row link's aria-label gains a clause for each measure that is strictly part, "2.5 of 5 collected" and "RM 225 of RM 450 paid", and none for a measure at
 *       nothing or at its whole: a row with goods all out and nothing paid keeps the label it had
 *   P9  the row's second line is the words it was: the pace adds none to it */
import { richOwnerPage, byAct } from "./maker-act.mjs";

const NOW = Date.now(), ago = (h) => new Date(NOW - h * 3600000).toISOString();
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const J = JSON.stringify;
const U = "abcd-efgh";
const base = { u: U, product: "salt", delivery: 0, paid: 0, msgs: [], payments: [], history: [], mode: "collect", qty: 1, total: 100, moved: 0, at: ago(30), status: "acknowledged" };
const sheet = (id, x) => ({ ...base, id, ...x });
/* every order of the section: its id says what it is */
const ORDERS = [
  sheet("ca7-salt", { product: "salt", qty: 5, total: 450, moved: 2.5, paid: 225 }),
  sheet("ca7-oil", { product: "oil", qty: 50, total: 450, moved: 20, paid: 225, status: "ready" }),
  sheet("ca7-gas", { product: "gas", qty: 2, total: 100, moved: 1, paid: 50 }),
  sheet("out-unpaid", { qty: 1, total: 100, moved: 1, paid: 0, status: "ready" }),
  sheet("prepaid", { qty: 2, total: 100, moved: 0, paid: 100 }),
  sheet("both-full", { qty: 2, total: 100, moved: 2, paid: 100, status: "ready" }),
  sheet("both-empty", { qty: 2, total: 100, moved: 0, paid: 0 }),
  sheet("near-full", { qty: 5, total: 450, moved: 4.9997, paid: 450, status: "ready" }),
  sheet("near-none", { qty: 5, total: 450, moved: 0.0003, paid: 0 }),
  sheet("deliver", { qty: 3, total: 300, delivery: 20, moved: 1, paid: 100, mode: "deliver" }),
  sheet("credit", { qty: 5, total: 450, moved: 2.5, paid: 100, credit: 125 }),
  sheet("claimed", { qty: 5, total: 450, moved: 2.5, paid: 0, payments: [{ at: ago(2), by: "customer", amount: 225, method: "transfer", claim: "waiting" }], claimed: 225 }),
  sheet("practice", { qty: 5, total: 450, moved: 2.5, paid: 225, test: true }),
  sheet("placed", { qty: 5, total: 450, status: "placed" }),
  sheet("done", { qty: 5, total: 450, moved: 2.5, paid: 225, status: "done" })
];
const ROW = { rid: "s182", party: "CX2-ZED", product: "oil", date: "2026-10-06", key: "k182", qty: 2, total: 80, delivery: 0, paid: 40, owed: 40, handed: 1, left: 1, waiting: 0, open: true, stage: "paid" };
const TRIP = { trip: "t1791900000001", party: "CX9-ZED", date: "2026-10-14", owed: 271, paid: 100, handedLines: 1, waiting: 0, stage: "confirmed", lines: [
  { rid: "zt1", product: "salt", qty: 1, total: 110, delivery: 10, paid: 50, owed: 70, handed: 1, left: 0, waiting: 0, open: true },
  { rid: "zt2", product: "rice", qty: 2, total: 141, delivery: 0, paid: 50, owed: 91, handed: 0, left: 2, waiting: 0, open: true }] };

export async function run({ ok, pageWork }) {
  const p = await richOwnerPage({ pageWork, review: (j) => ({ ...j, orders: ORDERS, trips: [TRIP], rows: [ROW], drafts: [], refused: [], queue: [] }) });
  await p.work.quiet();
  const d = p.d;
  byAct(d, "nav.orders").click(); await p.work.quiet();
  const link = (id) => byAct(d, "order.open", id);
  const rowOf = (id) => { const a = link(id); return a && a.closest(".ordcard"); };
  const paceOf = (id) => { const a = link(id); return a ? a.querySelector(".amb-pace") : null; };
  /* a pace's two lanes as [max, value] each, or null when none is drawn */
  const lanes = (id) => { const e = paceOf(id); return e ? [...e.querySelectorAll("progress")].map((l) => [l.getAttribute("max"), l.getAttribute("value")]) : null; };
  const label = (id) => link(id).getAttribute("aria-label");

  /* P1: the three real sheets */
  const want1 = { "ca7-salt": [["5", "2.5"], ["450", "225"]], "ca7-oil": [["50", "20"], ["450", "225"]], "ca7-gas": [["2", "1"], ["100", "50"]] };
  const got1 = Object.fromEntries(Object.keys(want1).map((id) => [id, lanes(id)]));
  ok(J(got1) === J(want1), "CA7-AMP's three sheets each draw two lanes, goods then money, each lane's whole and figure its order's own: " + J(got1));
  const salt = paceOf("ca7-salt"), lane = salt && [...salt.children];
  ok(!!lane && lane.length === 2 && lane.every((l) => l.tagName === "PROGRESS" && l.classList.contains("amb-meter") && l.classList.contains("amb-pace__lane"))
    && !lane[0].classList.contains("amb-pace__lane--paid") && lane[1].classList.contains("amb-pace__lane--paid") && lane.every((l) => !l.hasAttribute("aria-label") && !l.hasAttribute("title")),
  "a pace is exactly two Ambient meters, the goods lane first and the paid lane second, neither labelled (the pace is for the eye)");

  /* P2: where it stands */
  const text = salt && salt.parentElement, sub = text && text.querySelector(".amb-row__sub");
  ok(!!text && text.classList.contains("amb-row__text") && salt.getAttribute("aria-hidden") === "true" && salt.tagName === "SPAN" && salt.previousElementSibling === sub
    && text.lastElementChild === salt && !!sub && !sub.querySelector(".amb-pace") && !!link("ca7-salt").contains(salt),
  "the pace is a span in .amb-row__text, straight after the second line and last, aria-hidden, inside the row's link and never inside the second line");

  /* P3: the two ends that are not both complete */
  ok(J(lanes("out-unpaid")) === J([["1", "1"], ["100", "0"]]), "goods all out and nothing paid draws the lanes, goods full and money empty: " + J(lanes("out-unpaid")));
  ok(J(lanes("prepaid")) === J([["2", "0"], ["100", "100"]]), "prepaid with nothing out draws the lanes, goods empty and money full: " + J(lanes("prepaid")));

  /* P4: both complete, both empty, and the tolerances */
  ok(lanes("both-full") === null && lanes("both-empty") === null, "both complete draws none, and both empty draws none: " + J([lanes("both-full"), lanes("both-empty")]));
  ok(lanes("near-full") === null && lanes("near-none") === null,
    "4.9997 of 5 units is out in full (within 0.0004) and 0.0003 of a unit is nothing out, so each draws none when its money says the same: " + J([lanes("near-full"), lanes("near-none")]));

  /* P5: a delivery */
  ok(J(lanes("deliver")) === J([["3", "1"], ["320", "100"]]) && /, 1 of 3 delivered, RM 100 of RM 320 paid$/.test(label("deliver")) && !/collected/.test(label("deliver")),
    "a delivery's money lane is goods and delivery together (RM 320) and its link says delivered: " + J(lanes("deliver")) + " " + label("deliver"));

  /* P6: what is owed is ordDue's */
  ok(J(lanes("credit")) === J([["5", "2.5"], ["450", "225"]]) && /, RM 225 of RM 450 paid$/.test(label("credit")),
    "their credit counts as paid, as Owed does (RM 100 paid and RM 125 credit is RM 225 of RM 450): " + J(lanes("credit")));
  ok(J(lanes("claimed")) === J([["5", "2.5"], ["450", "0"]]) && !/paid/.test(label("claimed")),
    "a claim not yet received (says sent, RM 225) never fills the money lane, and its link says nothing of money paid: " + J(lanes("claimed")) + " " + label("claimed"));

  /* P7: what draws none */
  const none7 = ["practice", "placed", "done"].filter((id) => paceOf(id));
  const book = d.querySelector('[data-act="order.open"][data-key="row:s182"]'), trip = d.querySelector('[data-act="order.open"][data-key="trip:' + TRIP.trip + '"]');
  ok(!none7.length && !!book && !!trip && !book.querySelector(".amb-pace") && !trip.querySelector(".amb-pace") && !!rowOf("practice") && !!rowOf("placed") && !!rowOf("done"),
    "a practice order, a placed one, a done one, a book's row and an order of several books draw none, each row drawn all the same: " + J(none7));
  ok(d.querySelectorAll("#makerOrderList .amb-pace").length === Object.keys(want1).length + 5,
    "and the list holds exactly the paces counted above (the three sheets, goods out unpaid, prepaid, a delivery, a credit and a claim), nothing more: " + d.querySelectorAll("#makerOrderList .amb-pace").length);

  /* P8: the aria-label's clauses */
  ok(/, 2\.5 of 5 collected, RM 225 of RM 450 paid$/.test(label("ca7-salt")) && /, 20 of 50 collected, RM 225 of RM 450 paid$/.test(label("ca7-oil")) && /, 1 of 2 collected, RM 50 of RM 100 paid$/.test(label("ca7-gas")),
    "a measure that is part says so in the link's label, goods first: " + J([label("ca7-salt"), label("ca7-oil"), label("ca7-gas")]));
  /* 06 Dec 2026, Vendors part 7: the link says the side first, Orders holding both sides; the clauses are as they were */
  ok(label("out-unpaid") === "Sale, CX1-ZED, Salt, Out, 1 unit, owes RM 100, RM 100",
    "goods all out with nothing paid keeps the label it had, no clause for a measure at its whole or at nothing: " + label("out-unpaid"));
  ok(!/collected|delivered/.test(label("prepaid")) && !/ of RM /.test(label("prepaid")), "prepaid with nothing out adds no clause either: " + label("prepaid"));

  /* P9: the second line is the words it was */
  ok(/^Collect 5 units · /.test(t(sub)) && t(paceOf("ca7-salt")) === "", "the second line keeps its words and the pace holds none: " + t(sub));
}
