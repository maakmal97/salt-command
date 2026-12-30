/* test/admin-needs-groups.mjs: SALT ADMIN NEEDS YOU, THE GROUPS. What is proved here, each check red under its
 * own mutation (test/admin-needs-groups.mutations.json):
 *   1  the cards stand in three groups, To do, Pending and FYI, in that order, each a section named by its one word, always open, no count and no fold; To do alone stands under the next step's heads;
 *      a group has no heading, its word is its part's tab, and only the part he is in shows, the others hidden; a practice card
 *      stays in its own folded line at the foot
 *   2  his own work is To do (a payment, an order, a message, an account, a link, an entry, goods paid for and not handed over, a step to send again);
 *      Pending is the customer's (money owed past its term, an offer of his waiting on their yes); FYI is what needs nothing (a notice, an override)
 *   3  within a step money comes first, the largest sum first, then the cards with no sum, the oldest first
 *   4  an offer waiting on their yes is one Pending card whose Withdraw asks once on the card: Cancel sends nothing, Yes sends the order card's own
 *      withdraw with a request id; an offer they have taken draws no card (it waits under Approve)
 * Drawn by the maker harness (test/maker-act.mjs). */
import { richOwnerPage, byAct } from "./maker-act.mjs";

const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const J = JSON.stringify;
const OWED = { party: "CX9-ZED", rm: 120, since: "2026-10-01", due: "2026-10-08", rows: [{ rid: "s-owed-1", key: "k1", product: "salt" }] };
const GOODS = { rid: "s-goods-1", party: "CX8-ZED", product: "salt", units: 2, date: "2026-10-02", key: "k2" };

export async function run({ ok, pageWork }) {
  /* an order with no price yet, the oldest of them all: it stands after the orders that carry a sum */
  const review = (j) => ({ ...j, orders: [{ ...j.orders.find((o) => o.id === "ord-p1"), id: "ord-p0", total: 0, at: "2026-09-01T00:00:00.000Z" }, ...j.orders] });
  const p = await richOwnerPage({ pageWork, review, inputsAnswer: (j) => ({ ...j, catalog: { ...j.catalog, owedMoney: [OWED], owedGoods: [GOODS] } }) });
  try {
    await p.work.quiet();
    const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); };
    await click(byAct(d, "nav.needs"));
    /* 1 */
    const groups = [...d.querySelectorAll("#nlist > *")].filter((g) => g.matches("section, details"));
    /* no heading stands in a group (the h2.nsev is gone; only the practice fold keeps its summary); every group is drawn and the part he is in alone shows */
    const heads = groups.map((g) => [g.tagName, g.getAttribute("data-sev"), g.getAttribute("aria-label"), g.hidden, !!g.querySelector(":scope > h2, .nsev")]);
    ok(J(heads.filter((h) => h[1] !== "practice")) === J([["SECTION", "now", "To do", false, false], ["SECTION", "soon", "Pending", true, false], ["SECTION", "watch", "FYI", true, false]])
      && groups.every((g) => (g.tagName === "SECTION" ? !g.querySelector(":scope > h2, .nsev") : !!g.querySelector(":scope > summary.nsev"))) && !d.querySelector('#nlist details[data-sev="soon"], #nlist details[data-sev="watch"]'),
      "three groups, To do, Pending and FYI, each a section named by its word with no heading and no count, none folded, To do showing and the others hidden: " + J(heads));
    const shownGroups = () => J([...d.querySelectorAll("#nlist > section.ngroup")].filter((g) => !g.hidden).map((g) => g.getAttribute("data-sev")));
    await click(byAct(d, "part.needs.pending")); const onPending = shownGroups();
    await click(byAct(d, "part.needs.fyi")); const onFyi = shownGroups();
    await click(byAct(d, "part.needs.todo")); const onTodo = shownGroups();
    ok(onPending === J(["soon"]) && onFyi === J(["watch"]) && onTodo === J(["now"]), "and a part's tab shows its group alone: " + J([onPending, onFyi, onTodo]));
    /* 2 */
    const sevOf = (key) => { const c = d.querySelector('#nlist [data-need="' + key + '"]'); return c ? c.closest("[data-sev]").getAttribute("data-sev") : null; };
    const want = { "p:ord-a1": "now", "o:ord-p1": "now", "m:abcd-efgh": "now", "s": "now", "x:0": "now", "q:q-2": "now", "a:ord-a2": "now", "n:jkmn-pqrs": "now",
      "u:/all/maker/inputs/loan": "now", "g:s-goods-1": "now", "$:CX9-ZED": "soon", "f:ord-p4": "soon", "w:notice": "watch" };
    const got = Object.fromEntries(Object.keys(want).map((k) => [k, sevOf(k)]));
    ok(J(got) === J(want), "his own work is To do, what the customer owes or must answer is Pending, and a notice is FYI: " + J(got));
    /* 3 */
    const todo = [...d.querySelectorAll('#nlist section[data-sev="now"] [data-need]')].map((c) => c.getAttribute("data-need"));
    const steps = [...d.querySelectorAll('#nlist section[data-sev="now"] > section.nstep')].map((x) => [x.querySelector(":scope > h2.amb-section").textContent, [...x.querySelectorAll("[data-need]")].map((c) => c.getAttribute("data-need")).join()]);
    ok(J(steps) === J([["Confirm payment", "p:ord-a1,c:abcd-efgh:c-1,c:abcd-efgh:c-2"], ["Paid, hand over", "g:s-goods-1"], ["New, agree or offer", "o:ord-p1,o:ord-p2,o:ord-p3,o:ord-p0"], ["Reply", "m:abcd-efgh"], ["Send again", "a:ord-a2,a:ord-x1"],
      ["Set records right", "u:/all/maker/inputs/loan,x:0,q:q-2"], ["Sort accounts", "s,k:tvwx-yz23,n:jkmn-pqrs"]]) && steps.reduce((n, x) => n + x[1].split(",").length, 0) === todo.length,
      "To do stands under the next step's heads, every card under one, money first within each (530, 50, 20; 200, 100, 100), then the oldest, an order with no price after them: " + J(steps));
    ok(!d.querySelector('#nlist section[data-sev="soon"] h2, #nlist section[data-sev="watch"] h2'), "Pending and FYI, which ask nothing of him, have no heads");
    /* the two lists say a step in the same words and the same order */
    await click(byAct(d, "nav.orders"));
    const ords = [...d.querySelectorAll('#makerOrderList section[data-in="orders.todo"][data-step] > h2')].map(t), mine = steps.map((x) => x[0]), both = ords.filter((h) => mine.includes(h));
    ok(both.length >= 3 && J(both) === J(mine.filter((h) => ords.includes(h))), "and Orders' To do says the same steps in the same words and order: " + J([ords, mine]));
    await click(byAct(d, "nav.needs"));
    /* 4 */
    const offer = () => d.querySelector('#nlist [data-need="f:ord-p4"]');
    const posts = () => p.wire.filter((x) => /\/all\/maker\/orders\/ord-p4\/withdraw/.test(x)).length;
    ok(!!offer() && t(offer().querySelector(".nkind")).startsWith("Offer") && !!byAct(offer(), "need.withdraw") && t(byAct(offer(), "need.withdraw")) === "Withdraw"
      && !d.querySelector('#nlist [data-need="o:ord-p4"]'), "an offer waiting on their yes is one Pending card with Withdraw, and no Agree card");
    await click(byAct(offer(), "need.withdraw"));
    ok(/^Take back your offer of [0-9,.]+ to CX1-ZED\?$/.test(t(offer().querySelector(".nask"))) && posts() === 0, "Withdraw asks once on the card and sends nothing yet: " + t(offer().querySelector(".nask")));
    await click(byAct(offer(), "need.ask-no"));
    ok(!offer().querySelector(".nask") && posts() === 0, "Cancel sends nothing");
    await click(byAct(offer(), "need.withdraw"));
    await click(byAct(offer(), "need.ask-yes"));
    const sent = p.posts.filter((x) => /\/all\/maker\/orders\/ord-p4\/withdraw$/.test(x.route));
    ok(sent.length === 1 && /^[0-9a-f]{32}$/.test(sent[0].body.rid) && J(Object.keys(sent[0].body)) === J(["rid"]), "Yes sends the order card's own withdraw, once, with its request id: " + J(sent.map((x) => x.body)));
  } finally { p.w.close(); }

  /* 4c: a Withdraw refused keeps its request id for the retry, but one refused as fresh (its id answered once, now over a newer offer of his)
     says the newer offer is open and lets the id go, so the next tap is a new request */
  let answers = [{ refuse: "the statements site answered http 503" }, { refuse: "that Withdraw was answered already, and a newer offer of yours is open", detail: { fresh: true } }];
  const r = await richOwnerPage({ pageWork, extra: (route) => (/\/all\/maker\/orders\/ord-p4\/withdraw$/.test(route) ? answers.shift() : undefined) });
  try {
    await r.work.quiet();
    const d = r.d, click = async (e) => { if (e) e.click(); await r.work.quiet(); };
    await click(byAct(d, "nav.needs"));
    const card = () => d.querySelector('#nlist [data-need="f:ord-p4"]');
    const send = async () => { await click(byAct(card(), "need.withdraw")); await click(byAct(card(), "need.ask-yes")); };
    await send(); await send();
    const said = t(card());
    answers = [{ ok: true }];
    await send();
    const rids = r.posts.filter((x) => /\/all\/maker\/orders\/ord-p4\/withdraw$/.test(x.route)).map((x) => x.body.rid);
    ok(rids.length === 3 && rids[0] === rids[1] && rids[2] !== rids[1] && /Your newer offer is still open, so tap Withdraw again[.]/.test(said),
      "a refused Withdraw keeps its id, one refused as fresh says the newer offer is open and the next tap is a new request: " + J({ rids, said: said.slice(-120) }));
  } finally { r.w.close(); }

  /* 4b: an offer they have taken waits under Approve and draws no card */
  const q = await richOwnerPage({ pageWork, review: (j) => ({ ...j, orders: (j.orders || []).map((o) => (o.id === "ord-p4" ? { ...o, price: { ...o.price, state: "taken" } } : o)) }) });
  try {
    await q.work.quiet();
    byAct(q.d, "nav.needs").click(); await q.work.quiet();
    ok(!q.d.querySelector('#nlist [data-need="f:ord-p4"]') && !q.d.querySelector('#nlist [data-need="o:ord-p4"]'), "an offer they have taken draws no card on Needs you");
  } finally { q.w.close(); }
}
