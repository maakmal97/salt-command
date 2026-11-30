/* test/pace-admin-card.mjs: THE PACE ON SALT ADMIN'S ORDER CARD (30 Nov 2026, his "A" of the pace design, Ambient 0.7.45). Display and markup only. The open order's Bill
 * opens on two Ambient meter rows, goods first, in place of its Handed row: "Collected" (or "Delivered") with its figure at the trail ("2.5 of 5") and "Paid" ("RM 225 of
 * RM 450"), each a labelled meter in the pace's fill (amb-meter--goods, amb-meter--paid). They show from agreed until both are complete. Every other Bill line stays. Each
 * check is proved red by its own mutation (test/pace-admin-card.mutations.json, run with tools/section.mjs). Every code and figure is invented; the three sheets are
 * CA7-AMP's real ones (Salt 5 units at RM 450, 2.5 out, RM 225 paid; Oil 50 units at RM 450, 20 out, RM 225 paid; Gas 2 units at RM 100, 1 out, RM 50 paid).
 *   C1  the three real sheets' Bills open on two meter rows, Collected and Paid, each row's figure its order's own and each meter's whole and figure the same
 *   C2  each row is Ambient's amb-row--meter, bare (no thumb, no coin): the name, the figure at the trail, the meter last, the goods meter in the goods fill and the paid meter in the paid fill
 *   C3  each meter's own words say the measure ("2.5 of 5 collected", "RM 225 of RM 450 paid")
 *   C4  they stand at the head of the Bill, ahead of Goods, and the Handed row is gone, every other line staying (Goods with its cost, Total, Paid, Owed)
 *   C5  from agreed until both are complete: shown with nothing moved or paid, with goods all out and nothing paid, and with the money in and nothing out; not when both are complete, and not for a placed order
 *   C6  a delivery says Delivered and its money meter is goods and delivery together
 *   C7  their credit counts as paid, as Owed does
 *   C8  the goods figure keeps its unit: a fraction reads "2.5 of 5 units", the whole of one reads "1 of 1 unit" (30 Nov 2026, Fable's review)
 *   C9  with a credit the money meter is named Settled and says settled in words, never Paid (the Bill's Paid line is money paid alone); without one it stays Paid (30 Nov 2026, Fable's review) */
import { richOwnerPage, byAct } from "./maker-act.mjs";

const NOW = Date.now(), ago = (h) => new Date(NOW - h * 3600000).toISOString();
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const J = JSON.stringify;
const U = "abcd-efgh";
const base = { u: U, product: "salt", delivery: 0, paid: 0, msgs: [], payments: [], history: [], mode: "collect", qty: 1, total: 100, moved: 0, at: ago(30), status: "acknowledged" };
const sheet = (id, x) => ({ ...base, id, ...x });
const ORDERS = [
  sheet("ca7-salt", { product: "salt", qty: 5, total: 450, moved: 2.5, paid: 225 }),
  sheet("ca7-oil", { product: "oil", qty: 50, total: 450, moved: 20, paid: 225, status: "ready" }),
  sheet("ca7-gas", { product: "gas", qty: 2, total: 100, moved: 1, paid: 50 }),
  sheet("both-empty", { qty: 2, total: 100, moved: 0, paid: 0 }),
  sheet("out-unpaid", { qty: 1, total: 100, moved: 1, paid: 0, status: "ready" }),
  sheet("prepaid", { qty: 2, total: 100, moved: 0, paid: 100 }),
  sheet("both-full", { qty: 2, total: 100, moved: 2, paid: 100, status: "ready" }),
  sheet("deliver", { qty: 3, total: 300, delivery: 20, moved: 1, paid: 100, mode: "deliver" }),
  sheet("credit", { qty: 5, total: 450, moved: 2.5, paid: 100, credit: 125 }),
  sheet("placed", { qty: 5, total: 450, status: "placed" })
];

export async function run({ ok, pageWork }) {
  const p = await richOwnerPage({ pageWork, review: (j) => ({ ...j, orders: ORDERS, trips: [], rows: [], drafts: [], refused: [], queue: [] }) });
  await p.work.quiet();
  const d = p.d;
  byAct(d, "nav.orders").click(); await p.work.quiet();
  const cards = {};
  const card = async (id) => {
    if (cards[id]) return cards[id];
    byAct(d, "part.orders." + (id === "placed" ? "todo" : "open")).click(); await p.work.quiet();
    const r = byAct(d, "order.open", id); if (r) r.click(); await p.work.quiet();
    return (cards[id] = d.querySelector('#makerReview [data-maker-card="' + id + '"]'));
  };
  const rows = async (id) => { const c = await card(id); return c ? [...c.querySelectorAll(".ordmoney > li[data-pace-row]")] : []; };
  const said = async (id) => (await rows(id)).map((r) => [t(r.querySelector(".amb-row__title")), t(r.querySelector(".amb-row__amount"))].join(" ")).join(" | ");
  const figs = async (id) => (await rows(id)).map((r) => { const m = r.querySelector("progress"); return [m.getAttribute("max"), m.getAttribute("value")]; });

  /* C1 */
  const want1 = { "ca7-salt": "Collected 2.5 of 5 units | Paid RM 225 of RM 450", "ca7-oil": "Collected 20 of 50 units | Paid RM 225 of RM 450", "ca7-gas": "Collected 1 of 2 units | Paid RM 50 of RM 100" };
  const got1 = {}; for (const id of Object.keys(want1)) got1[id] = await said(id);
  ok(J(got1) === J(want1), "the three real sheets' Bills open on Collected and Paid, each with its figure at the trail: " + J(got1));
  const wantF = { "ca7-salt": [["5", "2.5"], ["450", "225"]], "ca7-oil": [["50", "20"], ["450", "225"]], "ca7-gas": [["2", "1"], ["100", "50"]] };
  const gotF = {}; for (const id of Object.keys(wantF)) gotF[id] = await figs(id);
  ok(J(gotF) === J(wantF), "each meter's whole and figure are its order's own, goods first: " + J(gotF));

  /* C2 */
  const [g, m] = await rows("ca7-salt");
  /* 30 Nov 2026 (Fable's review, HIGH): a bare meter row, no product coin: the Bill's head says whose order it is */
  const shaped = (r, mod) => !!r && r.tagName === "LI" && r.classList.contains("amb-row") && r.classList.contains("amb-row--meter") && !r.querySelector(".amb-thumb, svg")
    && !!r.querySelector(":scope > .amb-row__text > .amb-row__title") && !!r.querySelector(":scope > .amb-row__trail > .amb-row__amount") && r.lastElementChild.tagName === "PROGRESS"
    && r.lastElementChild.classList.contains("amb-meter") && r.lastElementChild.classList.contains("amb-meter--" + mod)
    && !r.lastElementChild.classList.contains("amb-meter--" + (mod === "goods" ? "paid" : "goods"));
  ok(shaped(g, "goods") && shaped(m, "paid") && g.getAttribute("data-pace-row") === "goods" && m.getAttribute("data-pace-row") === "paid",
    "each is Ambient's meter row, with no thumb and no coin, a title, a figure at the trail and the meter last, the goods meter amb-meter--goods and the paid meter amb-meter--paid");

  /* C3 */
  const label = async (id) => (await rows(id)).map((r) => r.querySelector("progress").getAttribute("aria-label"));
  ok(J(await label("ca7-salt")) === J(["2.5 of 5 collected", "RM 225 of RM 450 paid"]) && J(await label("ca7-oil")) === J(["20 of 50 collected", "RM 225 of RM 450 paid"]),
    "each meter says its measure in words: " + J([await label("ca7-salt"), await label("ca7-oil")]));

  /* C4 */
  const salt = await card("ca7-salt"), bill = salt.querySelector(".ordmoney");
  const labels = [...bill.querySelectorAll(":scope > li > .amb-setting")].map((r) => t(r.querySelector(".obill__k")));
  ok(bill.children[0] === g && bill.children[1] === m && J(labels) === J(["Goods", "Total", "Paid", "Owed"]) && !/Handed/.test(t(bill)) && !!bill.querySelector(".ocost"),
    "the meters stand ahead of Goods, no Handed row is left and Goods (with its cost line), Total, Paid and Owed all stay: " + J(labels));
  const allHanded = []; for (const id of Object.keys(cards)) if (/Handed/.test(t(cards[id].querySelector(".ordmoney")))) allHanded.push(id);
  ok(!allHanded.length, "and no order's Bill has a Handed row: " + J(allHanded));

  /* C5 */
  const got5 = {}; for (const id of ["both-empty", "out-unpaid", "prepaid", "both-full", "placed"]) got5[id] = await said(id);
  const want5 = { "both-empty": "Collected 0 of 2 units | Paid RM 0 of RM 100", "out-unpaid": "Collected 1 of 1 unit | Paid RM 0 of RM 100", prepaid: "Collected 0 of 2 units | Paid RM 100 of RM 100", "both-full": "", placed: "" };
  ok(J(got5) === J(want5), "shown from agreed until both are complete: with nothing moved or paid, with goods all out and nothing paid, and with the money in and nothing out; not when both are complete, nor for a placed order: " + J(got5));

  /* C6 */
  ok(await said("deliver") === "Delivered 1 of 3 units | Paid RM 100 of RM 320" && J(await label("deliver")) === J(["1 of 3 delivered", "RM 100 of RM 320 paid"]),
    "a delivery says Delivered, and its money meter is goods and delivery together (RM 320): " + await said("deliver") + " " + J(await label("deliver")));

  /* C7 */
  /* C8 */
  ok(/^Collected 2\.5 of 5 units \| /.test(await said("ca7-salt")) && /^Collected 1 of 1 unit \| /.test(await said("out-unpaid")) && /^Collected 0 of 2 units \| /.test(await said("both-empty")),
    "the goods figure keeps its unit, a fraction of five units and the whole of one unit: " + J([await said("ca7-salt"), await said("out-unpaid"), await said("both-empty")]));
  ok(await said("credit") === "Collected 2.5 of 5 units | Settled RM 225 of RM 450", "RM 100 paid and RM 125 credit is RM 225 of RM 450, as Owed counts it, and the money meter is Settled: " + await said("credit"));
  /* C9 */
  const credLabels = await label("credit"), plainSay = await said("ca7-salt");
  ok(J(credLabels) === J(["2.5 of 5 collected", "RM 225 of RM 450 settled"]) && !/Paid/.test(await said("credit")) && /\| Paid RM 225 of RM 450$/.test(plainSay) && J(await label("ca7-salt")) === J(["2.5 of 5 collected", "RM 225 of RM 450 paid"]),
    "with a credit the money meter says settled in its name and its words, and with none it keeps Paid: " + J([credLabels, plainSay]));
}
