/* test/admin-reward-card.mjs: SALT ADMIN, THE ASSOCIATE REWARD CARD (canvas V51 and V52). On an associate's salt order,
 * under the Bill: the copper eyebrow, a chip (Reaches a reward, or how far short), the meter of what is carried and what this order adds
 * against the step, and the unit's amount net of what he gave under their price. Drawn by the maker harness (test/maker-act.mjs); each check
 * red under its own mutation (test/admin-reward-card.mutations.json):
 *   1  a placed order reads the preview's figures: Reaches a reward, the meter, and the note with the step, the cost, what was given and the net
 *   2  an agreed order reads his reading by its ledgerKey: the chip says how far short, and the meter names the code
 *   3  an order whose unit is raised says where it goes (this delivery, still to go out) and its net; once handed over, on this delivery
 *   3b one raised before an associate stood down says the same, and an order of theirs with no unit draws no card
 *   4  no card on an oil order, nor where the Desk does not read the party as an associate
 *   5  the card's words keep to the Admin's weights: nothing of its own over 500 (the eyebrow is the system's recipe, the Bill's own) */
import { richOwnerPage, byAct } from "./maker-act.mjs";

const J = JSON.stringify;
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
/* the measure is Ambient's meter row, its words (title, then what it says) over a progress bar */
const meter = (c) => [...c.querySelectorAll(".ameterrow .amb-row__title, .ameterrow .amb-row__sub")].map(t).join(" | ");
const fill = (c) => String(c.querySelector("progress.amb-meter").value);

export async function run({ ok, pageWork }) {
  const base = { u: "abcd-efgh", product: "salt", msgs: [], history: [], payments: [], paid: 0, qty: 1, total: 100, delivery: 0, mode: "collect", at: "2026-10-10T02:00:00.000Z" };
  const extra = [{ ...base, id: "ord-r1", status: "placed" },
    { ...base, id: "ord-r2", status: "acknowledged", ledgerKey: "AX1-ZED|2026-10-10|100" },
    { ...base, id: "ord-r3", status: "acknowledged", ledgerKey: "AX2-ZED|2026-10-10|100" },
    { ...base, id: "ord-r4", status: "acknowledged", product: "oil", ledgerKey: "AX1-ZED|2026-10-10|100|oil" },
    { ...base, id: "ord-r6", status: "acknowledged", ledgerKey: "AX3-ZED|2026-10-10|100" }, { ...base, id: "ord-r7", status: "acknowledged", ledgerKey: "AX3-ZED|2026-10-11|100" },
    { ...base, id: "ord-r5", status: "acknowledged", ledgerKey: "CX1-ZED|2026-10-10|100" }];
  const reading = (more) => ({ associate: true, departed: false, times: 10, rate: 58, step: 580, progress: 300, next: 0.52, given: 20, net: 38, order: null, unit: null, ...more });
  const routes = {
    ["/all/maker/reward/" + encodeURIComponent("AX3-ZED|2026-10-10|100")]: { ok: true, reading: { associate: true, standDown: "2026-10-12", error: "stood down", unit: { rid: "s9", cost: 58, given: 20, net: 38, delivered: false } } },
    ["/all/maker/reward/" + encodeURIComponent("AX3-ZED|2026-10-11|100")]: { ok: true, reading: reading({ standDown: "2026-10-12", error: "stood down" }) },
    ["/all/maker/reward/" + encodeURIComponent("AX1-ZED|2026-10-10|100")]: { ok: true, reading: reading({ order: { rid: "s1", margin: 70, paid: false, step: 580, reaches: false, short: 210 } }) },
    ["/all/maker/reward/" + encodeURIComponent("AX2-ZED|2026-10-10|100")]: { ok: true, reading: reading({ unit: { rid: "s2", cost: 58, given: 20, net: 38, delivered: false } }) },
    ["/all/maker/reward/" + encodeURIComponent("AX1-ZED|2026-10-10|100|oil")]: { ok: true, reading: reading({ order: { margin: 70, reaches: false, short: 210, step: 580 } }) },
    ["/all/maker/reward/" + encodeURIComponent("CX1-ZED|2026-10-10|100")]: { ok: true, reading: reading({ associate: false }) }
  };
  const preview = { ok: true, hash: "a".repeat(64), offerHash: "b".repeat(64), quote: 100, delivery: 0, card: 100, floor: 60, margin: { rm: 42, pct: 42 }, cost: { total: 58 },
    usual: { rate: 100 }, flags: [], row: { qty: 1, total: 100, rwdStep: 580 }, rwd: "cross",
    reward: reading({ progress: 530, order: { rid: null, margin: 70, paid: false, step: 580, reaches: true, short: 0 } }) };
  const p = await richOwnerPage({ pageWork, review: (j) => ({ ...j, orders: (j.orders || []).concat(extra) }),
    extra: (route) => routes[route] || (route === "/all/maker/orders/ord-r1/preview" ? preview : undefined) });
  await p.work.quiet();
  try {
    const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); };
    const card = (id) => p.card(id) && p.card(id).querySelector("[data-reward]");
    await click(byAct(d, "nav.orders")); await click(byAct(d, "part.orders.todo")); await click(byAct(d, "order.open", "ord-r1"));
    /* 1 */
    const c1 = card("ord-r1");
    ok(!!c1 && !c1.hidden && /^Associate reward/.test(t(c1.querySelector("h2.amb-section"))) && t(c1.querySelector(":scope > .amb-chip")) === "Reaches a reward"
      && /amb-chip--warn/.test(c1.querySelector(":scope > .amb-chip").className) && meter(c1) === "Next reward | 530.00 + 70.00 of 10 units’ cost"
      && t(c1.querySelector(".orwdnote")) === "Margin past 10 units at landed cost (580.00 at 58.00 today). Once paid, 1 unit joins this order at cost, one delivery: 58.00, less 20.00 given under their Median Price since the last reward, 38.00 net. Salt only."
      && fill(c1) === "100",
      "a placed order reads the preview: " + t(c1));
    await click(byAct(d, "part.orders.open")); await click(byAct(d, "order.open", "ord-r2"));
    /* 2 */
    const c2 = card("ord-r2");
    ok(!!c2 && !c2.hidden && t(c2.querySelector(":scope > .amb-chip")) === "210.00 short" && !/amb-chip--(warn|pos|neg)/.test(c2.querySelector(":scope > .amb-chip").className)
      && meter(c2) === "Next reward | AX1-ZED 300.00 + 70.00 of 10 units’ cost" && fill(c2) === "64",
      "an agreed order reads his reading by its key: " + t(c2));
    /* 3 */
    await click(byAct(d, "order.open", "ord-r3"));
    const c3 = card("ord-r3");
    ok(!!c3 && !c3.hidden && t(c3.querySelector(".orwdnote")) === "1 reward unit raised: it goes with this delivery, 38.00 net." && !c3.querySelector("progress.amb-meter"),
      "a raised unit says it is on this delivery, with its net: " + t(c3));
    /* 3b */
    await click(byAct(d, "order.open", "ord-r6"));
    const c6 = card("ord-r6"), gone = (await click(byAct(d, "order.open", "ord-r7")), card("ord-r7"));
    ok(!!c6 && !c6.hidden && t(c6.querySelector(".orwdnote")) === "1 reward unit raised: it goes with this delivery, 38.00 net." && !!gone && gone.hidden,
      "a unit raised before an associate stood down still says it goes with its order, and an order of theirs with none draws no card: " + t(c6) + J([gone && gone.hidden]));
    /* 4 */
    await click(byAct(d, "order.open", "ord-r4"));
    const c4 = p.card("ord-r4");
    await click(byAct(d, "order.open", "ord-r5"));
    const c5 = card("ord-r5");
    ok(!!c4 && !c4.querySelector("[data-reward]") && !!c5 && c5.hidden && !t(c5), "no card on oil, none for a party the Desk does not read as an associate: " + t(c5));
    /* 5 */
    const heavy = [...(c2 ? c2.querySelectorAll("*") : [])].filter((n) => !n.matches("h2.amb-section, .amb-chip, .amb-chip *")).filter((n) => { const fw = p.w.getComputedStyle(n).fontWeight; return fw && fw !== "normal" && +fw > 500 || fw === "bold"; });
    ok(!!c2 && heavy.length === 0, "nothing in the card over the weight of 500: " + heavy.map((n) => n.tagName + ":" + p.w.getComputedStyle(n).fontWeight).join(" "));
  } finally { p.w.close(); }
}
