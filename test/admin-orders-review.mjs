/* test/admin-orders-review.mjs: SALT ADMIN ORDERS, THE REVIEW (no UI/UX fault and no bug on the Orders page). What is proved
 * here, each check red under its own mutation (test/admin-orders-review.mutations.json):
 *   1  their credit his Agree spent (order.credit, kept apart from paid) is paid: the Bill has a Credit line and owes the rest, an order its credit
 *      settles stands under Paid, hand over, the stage's lead counts the rest owed, and a claim past the rest is Already recorded on the row's ask
 *   2  cash measured as the Desk's cashTap measures it, less their credit: cash past the rest says the excess is a refund to them
 *   3  while cash is held for an order its row offers no move, as its card shuts every control
 *   4  a Ready the Desk refused is said as refused on the row, never "Marked ready"
 *   5  Placed's lead counts what the rows show, goods and delivery
 *   6  a part handed over asks for what is left
 *   7  Not now leaves focus on the row's own move, never on the page
 * Drawn by the maker harness (test/maker-act.mjs). */
import { richOwnerPage, byAct, changeSheet } from "./maker-act.mjs";

const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const base = { product: "salt", delivery: 0, paid: 0, msgs: [], payments: [], history: [], at: "2026-10-10T00:00:00.000Z" };
const later = { paid: 0 };   /* what a later read says is paid on ord-c5 */
const EXTRA = (u) => [
  { ...base, u, id: "ord-c5", status: "acknowledged", mode: "collect", qty: 1, total: 100, paid: later.paid, claimed: 50,
    payments: [{ claim: "waiting", amount: 50, at: "2026-10-10T05:00:00.000Z" }] },
  { ...base, u, id: "ord-c1", status: "acknowledged", mode: "collect", qty: 1, total: 100, credit: 25 },
  { ...base, u, id: "ord-c2", status: "acknowledged", mode: "collect", qty: 1, total: 100, credit: 100 },
  { ...base, u, id: "ord-c3", status: "acknowledged", mode: "collect", qty: 1, total: 100, credit: 25, claimed: 80,
    payments: [{ claim: "waiting", amount: 80, at: "2026-10-10T03:00:00.000Z" }] },
  { ...base, u, id: "ord-c4", status: "ready", mode: "collect", qty: 1, total: 100, credit: 25 },
  { ...base, u, id: "ord-h1", status: "ready", mode: "collect", qty: 5, moved: 2, total: 500 },
  { ...base, u, id: "ord-y1", status: "ready", mode: "collect", qty: 1, moved: 0, total: 100 },
  { ...base, u, id: "ord-f1", status: "acknowledged", mode: "deliver", qty: 2, total: 200, paid: 120 },
  { ...base, u, id: "ord-q1", status: "placed", mode: "deliver", qty: 1, total: 100, delivery: 15 }
];

export async function run({ ok, pageWork }) {
  const p = await richOwnerPage({ pageWork, review: (j) => ({ ...j, orders: EXTRA((j.orders || [])[0].u) }) });
  try {
    await p.work.quiet();
    const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); };
    const row = (id) => {
      /* a row is an li of the list and its ask or answer the li under it, so a card is the two read as one */
      const r = d.querySelector('#makerOrderList .ordcard > [data-order="' + id + '"]'); if (!r) return null;
      const row = r.parentNode, ask = d.querySelector('#makerOrderList .oask[data-rowof="' + id + '"]');
      return { row, ask, hidden: false, get textContent() { return row.textContent + (ask ? ask.textContent : ""); }, closest: (s) => row.closest(s), querySelector: (s) => row.querySelector(s) || (ask && (ask.matches(s) ? ask : ask.querySelector(s))) || null,
        querySelectorAll: (s) => [...row.querySelectorAll(s), ...(ask ? [...(ask.matches(s) ? [ask] : []), ...ask.querySelectorAll(s)] : [])] };
    };
    const inPart = (id, k) => !!row(id) && row(id).closest("[data-in]").getAttribute("data-in") === "orders." + k;   /* every part's rows are drawn, shown by data-in */
    const headOf = (id) => row(id) && row(id).closest("section").getAttribute("aria-label");   /* Open's group heads are its stages */
    const pill = (id) => row(id) && byAct(row(id), "order.move", id);
    const part = async (k) => { await click(byAct(d, "nav.orders")); await click(byAct(d, "part.orders." + k)); };
    const openCard = async (id) => { await click(row(id).querySelector(".ordrow")); return d.querySelector('#makerReview [data-maker-card="' + id + '"]'); };
    const lead = () => t(d.getElementById("makerReviewStatus"));

    /* 1: credit */
    await part("open");
    ok(inPart("ord-c1", "open") && inPart("ord-c2", "open") && headOf("ord-c1") === "Get ready" && headOf("ord-c2") === "Paid, hand over", "an order its credit settles stands under Paid, hand over, one it leaves owing under Get ready: "
      + [headOf("ord-c1"), headOf("ord-c2")].join(", "));
    ok(/^830 owed on 6 open orders/.test(lead()), "Open's lead counts what credit leaves owed (75 on c1, nothing on c2, 75 on c4, 500, 100 and 80): " + lead());
    /* 7: focus after Not now */
    await click(pill("ord-f1")); await click(byAct(row("ord-f1"), "order.move-no", "ord-f1"));
    ok(d.activeElement === pill("ord-f1"), "Not now leaves focus on the row's own move: " + (d.activeElement && d.activeElement.outerHTML.slice(0, 80)));
    /* a claim past what credit leaves owed is Already recorded, which books nothing, so the row opens the card and sends nothing */
    const sentN = p.posts.filter((x) => !/preview/.test(x.route)).length;
    await part("todo");
    await click(pill("ord-c3"));
    const c3 = d.querySelector('#makerReview [data-maker-card="ord-c3"]');
    ok(!row("ord-c3") || !row("ord-c3").querySelector(".oask"), "a claim past what credit leaves owed asks nothing on its row");
    ok(!!c3 && /^Already recorded, 80\.00$/.test(t(byAct(c3, "order.claim-received", "2026-10-10T03:00:00.000Z"))) && p.posts.filter((x) => !/preview/.test(x.route)).length === sentN,
      "it opens the card, whose button says Already recorded, and sends nothing: " + t(c3 && byAct(c3, "order.claim-received", "2026-10-10T03:00:00.000Z")));
    await part("open");
    const c1 = await openCard("ord-c1");
    const bill = c1 && c1.querySelector(".ordmoney");
    ok(!!bill && !!bill.querySelector("[data-credit]") && /25\.00/.test(t(bill.querySelector("[data-credit]"))) && /75\.00/.test(t(bill.querySelector(".odue"))),
      "the Bill names their credit and owes the rest: " + t(bill));

    /* 2 and 3: cash on a ready order with credit */
    await part("open");
    const c4 = await openCard("ord-c4");
    /* re-aimed to the Change sheet (plan v2) */
    await changeSheet(p, c4, { paid: 100, by: "cash" });
    const note = d.querySelector('[data-maker-cash-status="ord-c4"]');
    ok(/25\.00 over what they owe, a refund to them/.test(t(note)), "cash past what credit leaves owed says the excess is a refund: " + t(note));
    await part("open");
    ok(!!row("ord-c4") && !pill("ord-c4") && !!pill("ord-y1"), "while cash is held its row offers no move, and another row still does: " + [!!row("ord-c4"), t(pill("ord-c4")), t(pill("ord-y1")), t(row("ord-y1"))].join(" / "));
    byAct(d, "order.cash-undo") ? await click(byAct(d, "order.cash-undo")) : null;
    await part("open");

    /* 6: a part handed over asks for what is left */
    await click(pill("ord-h1"));
    ok(/^Hand over the last 3 units to /.test(t(row("ord-h1").querySelector(".oask__q"))), "a part handed over asks for what is left: " + t(row("ord-h1").querySelector(".oask__q")));
    await click(byAct(row("ord-h1"), "order.move-no", "ord-h1"));

    /* 4: a refused Ready */
    await part("open");
    p.fail.add("/all/maker/orders/ord-f1/move");
    await click(pill("ord-f1")); await click(byAct(row("ord-f1"), "order.move-yes", "ord-f1"));
    const said = t(row("ord-f1") && row("ord-f1").querySelector(".oask"));
    ok(/^Not sent. Check the connection/.test(said) && !/Marked ready|Busy/.test(said), "a refused Ready says the refusal, never marked ready nor busy: " + said);
    p.fail.delete("/all/maker/orders/ord-f1/move");

    /* Fable's re-check: asked while the claim fits, then a read leaves it past what is owed; the Yes opens the card and sends nothing */
    await part("open");
    await click(pill("ord-c5"));
    ok(/^Confirm 50[.]00 received from /.test(t(row("ord-c5").querySelector(".oask__q"))), "a claim that fits asks on its row: " + t(row("ord-c5").querySelector(".oask__q")));
    later.paid = 60; await part("todo");   /* the list has no Refresh; coming back to Orders reads it afresh (the 5-second read waits while cash is held) */
    const before5 = p.posts.filter((x) => x.route.endsWith("ord-c5/received")).length;
    await click(byAct(row("ord-c5"), "order.move-yes", "ord-c5"));
    ok(p.posts.filter((x) => x.route.endsWith("ord-c5/received")).length === before5 && !!d.querySelector('#makerReview [data-maker-card="ord-c5"]'),
      "its Yes after a read left it past what is owed sends nothing and opens the card");

    /* 5: Placed's lead */
    await part("todo");
    ok(t(row("ord-q1").querySelector(".amb-row__amount")) === "115" && /^245 waits on you across 3 orders[.]$/.test(lead()),
      "To do's lead counts what its rows show, the placed order's goods and delivery (115) and the payments they say they sent (50 and 80): " + t(row("ord-q1").querySelector(".amb-row__amount")) + " / " + lead());
  } catch (e) { ok(false, "admin-orders-review stopped on an error: " + (e && e.stack)); }
  finally { p.w.close(); }
}
