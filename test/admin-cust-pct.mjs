/* test/admin-cust-pct.mjs: SALT ADMIN CUSTOMERS, P3 AND P4, WHAT PRICES A CUSTOMER ON THEIR CARD (26 Oct 2026; his yes to Asks A, B and G). Each check is red
 * under its own mutation (test/admin-cust-pct.mutations.json):
 *   1  Their % stands on the account: a book a tab, the suggestion and why, the slider at what is set, Send at that % off while nothing changes,
 *      Use the suggestion
 *   2  the slider moves in whole steps of 5 between its book's ends (salt -100% to +100%, a board -30% to +30%), and their prices at the new % are the Desk's preview, against the Floor
 *   3  Send sends one tier-set at that %, as a fraction, and nothing else; Use the suggestion fills it; Set back to 0 sends a null
 *   4  a book with nothing set and no suggestion offers neither Use nor Set back to 0
 *   5  This customer and the associate reward are read by the account's code and drawn on the card: the figures, the meter, the step
 *   6  Make partner asks once: the first tap sends nothing, the second sends the partner entry
 *   7  Record > Pricing keeps Printed sizes and has no Their % or partner form
 * Drawn by the maker harness (test/maker-act.mjs). */
import { richOwnerPage, byAct, enter, openForm } from "./maker-act.mjs";

const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const J = JSON.stringify;

export async function run({ ok, pageWork }) {
  const preview = (code, book, whole) => ({ code, held: -0.1, pct: whole / 100, rows: [
    { q: 1, now: 110, at: Math.max(60, 120 + whole), floor: 60, usual: true }, { q: 5, now: 440, at: Math.max(300, 460 + 4 * whole), floor: 300 }] });
  const cust = { customer: true, code: "CX1-ZED", rates: [{ rate: 120 }, { rate: 115 }, { rate: 110 }], unitNow: 110, highest: 120, cadence: { every: 9, orders: 4 }, dueIn: 2,
    loyal: { units: 7, every: 20, paused: false }, cost: 56, held: -0.1, suggest: { pct: -0.15, why: "good record" } };
  const rwd = { associate: true, times: 10, rate: 56, step: 560, progress: 380, given: 15, net: 41, unit: null };
  const p = await richOwnerPage({ pageWork,
    inputsAnswer: (j) => ({ ...j, catalog: { ...j.catalog,
      products: [{ product: "salt", drift: true, saleReady: true, driftMin: -100, driftMax: 100, driftUnit: "band" }, { product: "oil", drift: true, saleReady: true, driftMin: -30, driftMax: 30, driftUnit: "pct" }],
      driftCustomers: ["CX1-ZED"], partners: [], partnerWaiting: [],
      driftCards: [{ code: "CX1-ZED", product: "salt", held: true, value: -0.1, current: -0.1, suggest: -0.15, why: "good record" }, { code: "CX1-ZED", product: "oil", held: false, value: null, current: 0, suggest: null, why: "" }] } }),
    extra: (route) => {
      const m = /^\/all\/maker\/drift-preview\/([A-Z0-9-]+)\/([a-z]+)\/(-?\d+)$/.exec(route);
      if (m) return { ok: true, preview: preview(m[1], m[2], +m[3]) };
      if (route === "/all/maker/customer-of/CX1-ZED") return { ok: true, reading: cust };
      if (route === "/all/maker/reward-of/CX1-ZED") return { ok: true, reading: rwd };
      return undefined;
    } });
  try {
    const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); await p.work.quiet(); };
    await p.work.quiet();
    enter(d, "customers", "accounts"); await p.work.quiet();
    /* 2 Nov 2026 (Customers on the canvas): the row's code is .acode and its text opens the account */
    const open = async (code) => { await click([...d.querySelectorAll("#rlist [data-u]")].find((c) => t(c.querySelector(".acode")) === code).querySelector('[data-act="acct.open"]')); return d.querySelector("#aopen .oacct"); };
    let a = await open("CX1-ZED");
    if (!d.querySelector("#aopen .apct") || !d.querySelector("#aopen .acust")) { ok(false, "the account carries Their % and This customer"); return; }
    /* 18 Nov 2026 (his word): the stepper is Ambient's slider (0.7.29), a range holding the whole % (-10) in steps of 5, its figure said beside its label; a step is the
       range's own stepDown or stepUp, then the input and change a hand on it fires */
    const pct = () => d.querySelector("#aopen .apct"), range = () => pct().querySelector(".apct__step input.amb-slider__input"), val = () => range().value, btn = (act) => byAct(pct(), act, act === "acct.pct.send" || act === "acct.pct.clear" ? "CX1-ZED" : undefined) || byAct(pct(), act);
    const slide = async (by) => { const r = range(); if (by < 0) r.stepDown(-by); else r.stepUp(by); r.dispatchEvent(new p.w.Event("input", { bubbles: true })); r.dispatchEvent(new p.w.Event("change", { bubbles: true })); await p.work.quiet(); await p.work.quiet(); };
    /* 1 */
    const tabs = [...pct().querySelectorAll('[data-act="acct.pct.book"]')];
    /* 3 Nov 2026 (the account on Shop's grid): no glass card, a settings list; the suggestion a row, its why the second line under it */
    const sug = [...pct().querySelectorAll(".apct__list .amb-setting")].map(t);
    ok(!!pct() && !pct().classList.contains("salt-glass-card") && J(tabs.map(t)) === J(["Salt", "Oil"]) && tabs[0].getAttribute("aria-pressed") === "true" && !tabs[0].querySelector(".salt-producttag") && tabs[0].classList.contains("amb-segment__opt")
      && J(sug) === J(["Suggested−15%"]) && t(pct().querySelector(".apct__list .amb-settings__foot")) === "Good record" && val() === "-10" && t(btn("acct.pct.send")) === "Send −10%" && btn("acct.pct.send").disabled
      && t(btn("acct.pct.suggest")) === "Use −15%" && btn("acct.pct.suggest").classList.contains("amb-action") && range().type === "range" && range().step === "5" && t(pct().querySelector(".apct__step .amb-slider__value")) === "−10%" && range().getAttribute("aria-valuetext") === "−10%" && !btn("acct.pct.suggest").disabled && !!btn("acct.pct.clear"),
      "Their % stands on the account: the books as tabs, the suggestion and why, the slider at what is set, said in words, Send off while unchanged: " + J([tabs.map(t), sug, val()]));
    /* 2 */
    const reads0 = p.wire.length;
    await slide(-1);
    const rows = () => [...pct().querySelectorAll(".apct__table tbody tr")].map((r) => [...r.children].map(t).join("|"));
    ok(val() === "-15" && t(btn("acct.pct.send")) === "Send −15%" && !btn("acct.pct.send").disabled
      && J([...pct().querySelectorAll(".apct__table thead th")].map(t)) === J(["Units", "Now", "At −15%", "Floor"]) && J(rows()) === J(["1 unit|RM 110|RM 105|RM 60", "5 units|RM 440|RM 400|RM 300"])
      && p.wire.slice(reads0).some((w) => w.startsWith("/all/maker/drift-preview/CX1-ZED/salt/-15 GET")),
      "a step moves 5 and their prices are the Desk's preview at the new %, against the Floor: " + J(rows()));
    await slide(-18);
    ok(val() === "-100" && range().min === "-100" && range().max === "100", "the slider on salt runs -100 to +100, the ends the catalog gives it: " + J([range().min, val()]));
    await slide(17);
    /* 3 */
    p.posts.length = 0;
    await click(btn("acct.pct.send"));
    const tier = p.posts.filter((x) => x.route === "/all/maker/inputs/tier-set");
    ok(tier.length === 1 && tier[0].body.code === "CX1-ZED" && tier[0].body.product === "salt" && tier[0].body.tier === -0.15 && tier[0].body.unit === "band" && typeof tier[0].body.at === "string" && p.posts.length === 1,
      "Send sends one tier-set at that %, as a fraction, and nothing else: " + J(p.posts));
    a = await open("CX1-ZED");
    await slide(-1); await click(btn("acct.pct.suggest"));
    ok(val() === "-15", "Use the suggestion fills the slider: " + val());
    p.posts.length = 0;
    await click(btn("acct.pct.clear"));
    ok(p.posts.length === 1 && p.posts[0].route === "/all/maker/inputs/tier-set" && p.posts[0].body.tier === null && p.posts[0].body.product === "salt", "Set back to 0 sends a null: " + J(p.posts));
    /* 4 */
    await click(pct().querySelectorAll('[data-act="acct.pct.book"]')[1]);
    ok(pct().querySelectorAll('[data-act="acct.pct.book"]')[1].getAttribute("aria-pressed") === "true" && val() === "0" && btn("acct.pct.suggest").disabled
      && t(btn("acct.pct.suggest")) === "No suggestion" && !byAct(pct(), "acct.pct.clear", "CX1-ZED") && t(pct().querySelector(".apct__list .amb-setting")) === "SuggestedNone",
      "a book with nothing set offers neither Use nor Set back to 0");
    await slide(-7);
    ok(val() === "-30" && range().min === "-30" && range().max === "30", "and a board's slider runs −30% to +30%, its own ends: " + J([range().min, val()]));
    /* 5 */
    const c = d.querySelector("#aopen .acust"), r = d.querySelector("#aopen .arwd");
    /* 3 Nov 2026 (the account on Shop's grid): the figures are settings rows (data-line), the head a mist settings head carrying the book's tag */
    const lines = (box) => [...box.querySelectorAll(".amb-setting[data-line]")].map((l) => t(l.querySelector(".amb-setting__name")) + "=" + t(l.querySelector(".amb-setting__value")));
    const headOf = (box) => (box.querySelector("h2.amb-section").firstChild.textContent || "").trim();
    ok(!!c && !c.hidden && headOf(c) === "This customer" && J(lines(c)) === J(["A unit now=RM 110", "Highest=RM 120", "Orders every=9 days", "Next order due=in 2 days"])
      && /Loyalty ?7 of 20 units/.test(t(c.querySelector(".amb-row--meter"))) && c.querySelector("progress.amb-meter").value === 35 && !!c.querySelector("svg.acust__spark")
      && p.wire.some((w) => w.startsWith("/all/maker/customer-of/CX1-ZED GET")),
      "This customer is read by the account's code and drawn: " + J(lines(c)));
    ok(!!r && !r.hidden && headOf(r) === "Associate reward" && J(lines(r)) === J(["Step, 10 units’ cost=RM 560", "Given under Median Price=RM 15", "A unit, net to you=RM 41"])
      && r.querySelector("progress.amb-meter").value === 68 && p.wire.some((w) => w.startsWith("/all/maker/reward-of/CX1-ZED GET")),
      "the associate reward is read by code and drawn: " + J(lines(r)));
    /* 6 */
    const mk = byAct(d.getElementById("aopen"), "acct.partner", "CX1-ZED");
    p.posts.length = 0;
    await click(mk);
    const first = p.posts.length, said = t(mk);
    await click(mk);
    /* 1 Nov 2026: the armed button reads Tap again to confirm (it read Tap again: send to Approve, five words) */
    ok(first === 0 && said === "Tap again to confirm" && p.posts.length === 1 && p.posts[0].route === "/all/maker/inputs/partner" && p.posts[0].body.code === "CX1-ZED",
      "Make partner asks once, then sends the partner entry: " + J([first, said, p.posts]));
    /* 7 */
    /* 06 Dec 2026, Vendors part 8: Record is retired; Printed sizes is a row of Settings, Pricing, which opens its form in the forms' sheet */
    await openForm(p, "printed-sizes");
    ok(!d.querySelector('[data-act^="record.drift"]') && !d.querySelector('[data-act^="record.partner"]') && !!d.querySelector('[data-act="record.house.send"]'),
      "Settings > Pricing keeps Printed sizes and has no Their % or partner form");
  } finally { p.w.close(); }
}
