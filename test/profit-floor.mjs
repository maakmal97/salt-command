/* test/profit-floor.mjs: THE PROFIT ENGINE'S FLOOR (docs/plan-profit-engine.html; his answers of 24 and 25 Nov 2026; his pick of 16 Dec 2026, the
 * Floor part only, the list test left to the dynamic Median). A book's Floor is all it costs to sell a unit: the supply cost, the shrink and money
 * on credit, plus delivery and handling an order, up to the next RM 5. Each check red under its own mutation (test/profit-floor.mutations.json):
 *   F1  PROFIT_RULE is his: salt's shrink measured, oil and rice a fixed 20%, candy and gas none, credit on, delivery and handling at nought;
 *       and salt's measured categories leave gifts out (ask 1)
 *   F2  gifts and reward cover leave salt's share; the shortfall and written off stay; a fixed share is his figure whatever the book holds
 *   F3  money on credit: the days from the first handover to the day paid in full, weighted by the goods, over the rows paid on a stated day
 *       or by the trail before the shrink's measuring day; unpaid, assumed, gift, reward, write-off and undated rows left out; paid ahead nought
 *   F4  the cost stack: floorEx is the basis times one plus the shrink over one less the credit; effEx, costTotal and floorBase never move
 *   F5  delivery and handling: an order's share is handling plus delivery times the delivered share, added once an order; nought today
 *   F6  on the frozen book every Floor is that arithmetic, rounded up to RM 5, and every Median Price and Ceiling is as it was without the rule
 *   F7  the words: one phrase, made by the engine, on the drafter's Floor and Salt Admin's reading
 * Invented codes for every party. */
import { readFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FROZEN_BOOK } from "./frozen.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const J = (x) => JSON.stringify(x);
const NOW = Date.parse("2026-10-16T04:00:00Z");
const up5 = (t) => +(Math.ceil(t / 5 - 1e-6) * 5).toFixed(2);

export async function run({ ok }) {
  const RULES = (await import("../engine/rules.mjs")).default;
  const S = (await import("../engine/snapshot.mjs")).default;
  const PX = (await import("../engine/pricing.mjs")).default;
  const { pricingFromBook } = await import("../engine/book-inputs.mjs");
  const { floorFor } = await import("../src/drafter.js");

  /* F1 */
  ok(J(RULES.PROFIT_RULE) === J({ demand: { shrink: { salt: { measured: true }, oil: { fixed: 0.2 }, rice: { fixed: 0.2 } }, credit: true, deliveryRM: 0, handlingRM: 0 } }),
    "F1: PROFIT_RULE is his: salt measured, oil and rice a fixed 20%, candy and gas none, credit on, delivery and handling at nought: " + J(RULES.PROFIT_RULE));
  ok(J(RULES.RULES.nrsFloor) === J({ salt: { shortfall: true, gifts: false, writtenOff: true } }),
    "F1: salt's measured share counts the shortfall and written off, gifts out (ask 1): " + J(RULES.RULES.nrsFloor));

  /* F2: 100 units out and paid for less those below; a gift of 3, reward cover of 2, a write-off of 2; the walk's shortfall 10 */
  const row = (o) => { const r = Object.assign({ date: "2026-10-01", deliveredOn: "2026-10-01", qty: 1, total: 100, cash: 100, paidOn: "2026-10-01" }, o); if (!("deliveredQty" in r)) r.deliveredQty = r.qty; return r; };
  const sales = [row({ customer: "CX1-AAA", qty: 90, total: 9000, cash: 9000 }), row({ customer: "CX1-BBB", qty: 3, total: 0, cash: 0, goodwill: true }),
    row({ customer: "CX1-CCC", qty: 5, total: 500, cash: 500, coverUnits: 2 }), row({ customer: "CX1-DDD", qty: 2, total: 200, cash: 0, defaulted: true })];
  const ctx = (R, extra) => Object.assign({ B: { sales, defaultProd: "salt", purchases: [], counts: [], selfUseLog: [] }, W: { selfUse: 10, soldUnits: 100 }, R }, extra || {});
  const sh = S.floorShrink(ctx(RULES), "salt");
  ok(sh && sh.share === +((10 + 2) / 93).toFixed(6),
    "F2: salt's share is the shortfall 10 and the 2 written off over the 93 paid for; the gift of 3 and the cover of 2 are not in it: " + J(sh));
  const withGifts = { ...RULES, RULES: { ...RULES.RULES, nrsFloor: { salt: { shortfall: true, gifts: true, writtenOff: true } } } };
  ok(S.floorShrink(ctx(withGifts), "salt").share === +((10 + 5 + 2) / 93).toFixed(6), "F2: the same book with gifts on reads 17 over 93, so the gifts are what left");
  const oil = S.floorShrink(ctx(RULES), "oil"), rice = S.floorShrink(ctx(RULES), "rice");
  ok(J(oil) === J({ share: 0.2, fixed: true }) && J(rice) === J({ share: 0.2, fixed: true }) && S.floorShrink(ctx(RULES), "candy") === null && S.floorShrink(ctx(RULES), "gas") === null,
    "F2: oil and rice carry his fixed 20% whatever the book holds; candy and gas none: " + J([oil, rice]));

  /* F3: four rows count, the rest do not */
  const T = new Date("2026-11-20T00:00:00Z");
  const cr = [
    row({ customer: "CX2-AAA", total: 100, cash: 100, deliveredOn: "2026-11-01", paidOn: "2026-11-11" }),           /* 10 days on RM 100 */
    row({ customer: "CX2-BBB", total: 300, cash: 300, deliveredOn: "2026-11-01", paidOn: "2026-11-01" }),           /* 0 days on RM 300 */
    row({ customer: "CX2-CCC", total: 100, cash: 100, deliveredOn: "2026-11-10", paidOn: "2026-11-05" }),           /* paid ahead: 0 on RM 100 */
    row({ customer: "CX2-DDD", total: 100, cash: 100, paidOn: null, deliveredOn: null, amend: [{ kind: "Fulfilment", date: "2026-11-02", kg: 1, cash: 0 }, { kind: "Payment", date: "2026-11-06", kg: 0, cash: 100 }] }),  /* the trail: 4 days on RM 100 */
    row({ customer: "CX2-EEE", total: 500, cash: 0, paidOn: null, deliveredOn: "2026-11-01" }),                     /* unpaid */
    row({ customer: "CX2-FFF", total: 500, cash: 500, paidOn: null, deliveredOn: "2026-11-01" }),                   /* paid on a day assumed */
    row({ customer: "CX2-GGG", total: 500, cash: 500, deliveredOn: "2026-11-01", paidOn: "2026-11-19", goodwill: true }),
    row({ customer: "CX2-HHH", total: 500, cash: 500, deliveredOn: "2026-11-01", paidOn: "2026-11-19", rewardOf: "s001" }),
    row({ customer: "CX2-III", total: 500, cash: 500, deliveredOn: "2026-11-01", paidOn: "2026-11-19", defaulted: true }),
    row({ customer: "CX2-JJJ", total: 500, cash: 500, deliveredOn: null, paidOn: "2026-11-19" }),                    /* an undated handover */
    row({ customer: "CX2-KKK", total: 500, cash: 500, deliveredOn: "2026-11-01", paidOn: "2026-11-19", cancelled: true })
  ];
  const cctx = (rows, extra) => ({ today: T, B: Object.assign({ sales: rows, defaultProd: "salt", purchases: [], counts: [], selfUseLog: [] }, extra || {}), W: {}, R: RULES });
  const c = S.creditShare(cctx(cr), "salt"), days = (100 * 10 + 300 * 0 + 100 * 0 + 100 * 4) / 600;
  ok(c && c.rows === 4 && c.days === +days.toFixed(2) && c.share === +(0.4 * days / 365).toFixed(6) && c.rate === 0.4,
    "F3: credit is 1,400 goods-days over RM 600 paid in full, 2.33 days, at 40% a year: " + J(c));
  const anchored = S.creditShare(cctx(cr, { counts: [{ date: "2026-11-08", qty: 5 }] }), "salt");
  ok(anchored && anchored.rows === 2 && anchored.by === "2026-11-08" && anchored.days === +(400 / 400).toFixed(2),
    "F3: with a count on 08 Nov a row paid, or handed over, on or after that day waits for the next measure, so trading moves no Floor: " + J(anchored));
  /* Fable's review: a row read as it stood when the measuring day began, so a later handover or payment waits for the next measure */
  const pre = row({ customer: "CX2-LLL", total: 1000, cash: 1000, paidOn: "2026-11-02", deliveredOn: null, deliveredQty: 1, amend: [{ kind: "Fulfilment", date: "2026-11-15", kg: 1, cash: 0 }] });
  const tail = row({ customer: "CX2-MMM", total: 1000, cash: 1000, paidOn: null, deliveredOn: "2026-11-01", amend: [{ kind: "Payment", date: "2026-11-03", kg: 0, cash: 999.5 }, { kind: "Payment", date: "2026-11-12", kg: 0, cash: 0.5 }] });
  const cnt = { counts: [{ date: "2026-11-08", qty: 5 }] };
  const a2 = S.creditShare(cctx(cr.concat([pre]), cnt), "salt"), a3 = S.creditShare(cctx(cr.concat([tail]), cnt), "salt");
  ok(J(a2) === J(anchored) && J(a3) === J(anchored),
    "F3: a row prepaid and handed over after the measure, and one whose last sen came after it, move nothing until the next measure: " + J([a2, a3]));
  const half = row({ customer: "CX2-NNN", qty: 2, deliveredQty: 2, total: 1000, cash: 1000, paidOn: "2026-11-02", deliveredOn: null,
    amend: [{ kind: "Fulfilment", date: "2026-11-01", kg: 1, cash: 0 }, { kind: "Fulfilment", date: "2026-11-12", kg: 1, cash: 0 }] });
  const a4 = S.creditShare(cctx(cr.concat([half]), cnt), "salt");
  ok(a4 && a4.rows === 3 && a4.days === +((100 * 4 + 1000 * 1) / 1400).toFixed(2),
    "F3: a row paid in full whose second half went out after the measure counts as it stood that day, one unit out a day before it was paid: " + J(a4));
  const off = { ...RULES, PROFIT_RULE: { demand: { ...RULES.PROFIT_RULE.demand, credit: false } } };
  ok(S.creditShare({ ...cctx(cr), R: off }, "salt") === null && S.creditShare(cctx([cr[4]]), "salt") === null,
    "F3: credit off, or nothing paid to read, carries no credit");

  /* F4: the stack */
  const I = { prod: "oil", over: { cost: null, shrink: null }, costRule: { kind: "latestCogs" }, latest: { quote: 760, freight: 0, units: 100 },
    costBasis: { freightPerTrip: { rm: 0 }, txnPerDelivery: { rm: 0 }, deliveredShare: { v: 0 } }, attrib: 1, shrinkRate: 0, avgDel: { mean: 0, n: 0 } };
  const bare = PX.costStack(I), K = PX.costStack(Object.assign({}, I, { nrs: { share: 0.2, fixed: true }, credit: { share: 0.004, days: 3.65 } }));
  const P = { floorTo: 5, timePerOrder: 0 };
  ok(K.floorEx === +(7.6 * 1.2 / (1 - 0.004)).toFixed(6) && K.nrs === 0.2 && K.nrsFixed === true && K.credit === 0.004 && K.creditDays === 3.65,
    "F4: the Floor's rate is 7.60 times 1.2 over 0.996: " + J({ floorEx: K.floorEx, nrs: K.nrs, nrsFixed: K.nrsFixed, credit: K.credit }));
  ok(K.effEx === bare.effEx && PX.costTotal(50, K, P) === PX.costTotal(50, bare, P) && PX.floorBase(50, K, P) === PX.floorBase(50, bare, P) && bare.floorEx === undefined,
    "F4: effEx, costTotal and floorBase stay on the supply cost: " + J([K.effEx, PX.costTotal(50, K, P), PX.floorBase(50, K, P)]));
  ok(PX.floorTotal(50, K, P) === up5(7.6 * 1.2 * 50 / 0.996) && PX.floorTotal(50, K, P) === 460,
    "F4: oil's Floor at 50 units on MYR 7.60 is MYR 460, the plan's figure on p060: " + PX.floorTotal(50, K, P));
  const credOnly = PX.costStack(Object.assign({}, I, { credit: { share: 0.004, days: 3.65 } }));
  ok(credOnly.floorEx === +(7.6 / 0.996).toFixed(6) && credOnly.nrs === undefined, "F4: credit alone makes a Floor rate of its own: " + credOnly.floorEx);

  /* F5: delivery and handling */
  const dctx = (R) => ({ today: T, B: { sales: [row({ customer: "CX3-AAA", handover: "delivered" }), row({ customer: "CX3-BBB", handover: "collected" }),
    row({ customer: "CX3-CCC", handover: "delivered" }), row({ customer: "CX3-DDD", handover: "delivered" })], defaultProd: "salt" }, W: {}, R });
  const typed = { ...RULES, PROFIT_RULE: { demand: { ...RULES.PROFIT_RULE.demand, deliveryRM: 8, handlingRM: 2 } } };
  ok(S.demandPerOrder(dctx(RULES), "salt") === 0 && S.demandPerOrder(dctx(typed), "salt") === 8,
    "F5: an order carries nought today; at RM 8 a delivery and RM 2 a handling, 2 plus 8 times three in four delivered, RM 8: " + S.demandPerOrder(dctx(typed), "salt"));
  const P8 = { floorTo: 5, timePerOrder: 0, perOrder: 8 };
  ok(PX.floorTotal(1, K, P8) === up5(K.floorEx + 8) && PX.floorTotal(10, K, P8) === up5(K.floorEx * 10 + 8) && PX.costTotal(10, K, P8) === PX.costTotal(10, K, P)
    && PX.floorBase(10, K, P8) === PX.floorBase(10, K, P),
    "F5: and it is added once an order to the Floor alone: COGS and the COGS Floor (the Median's and the Ceiling's basis) never carry it: " + J([PX.floorTotal(10, K, P8), PX.costTotal(10, K, P8), PX.floorBase(10, K, P8)]));

  /* F6: the frozen book */
  const book = JSON.parse(readFileSync(FROZEN_BOOK, "utf8"));
  const noRule = { ...RULES, PROFIT_RULE: undefined };
  const S2 = (await import("../engine/snapshot.mjs")).default;
  const { inputsFromBook, klToday } = await import("../engine/book-inputs.mjs");
  const now = pricingFromBook(book, NOW).byProduct, was = S2.pricing(inputsFromBook(book), noRule, klToday(NOW), null);
  const qOf = (B) => Object.keys(B).flatMap((p) => { const I2 = B[p].inputs; if (!I2) return []; const K2 = PX.costStack(I2.cost);
    return [0.5, 1, 5, 10, 12.5, 50].flatMap((q) => [-0.3, 0, 0.3].map((d) => p + " " + q + " " + d + ": " + PX.quoteAt(q, K2, I2.policy, d))); });
  /* a quote may move only at a size where the Floor lifted the 0% quote (there Their % rides on the lifted price), or a discount, which is a place
     between the Median and the Floor and so moves with it (10 Nov 2026) */
  const liftedAt = (B, was0) => { const out = new Set(); qOf(B).forEach((x, i) => { const [p, q, d] = x.split(" "); if (d !== "0:" || x === was0[i]) return;
    const I2 = B[p].inputs, fl2 = PX.floorTotal(+q, PX.costStack(I2.cost), I2.policy), v = +x.split(": ")[1];
    if (v >= fl2 - 0.004 && v < fl2 + 10 && +was0[i].split(": ")[1] < fl2) out.add(p + " " + q); }); return out; };
  const bad = [];
  for (const p of Object.keys(now)) {
    const a = now[p].inputs, b = was[p].inputs;if (!a || !b) continue;
    const Ka = PX.costStack(a.cost), Kb = PX.costStack(b.cost);
    const shr = p === "salt" ? Ka.nrs : (RULES.PROFIT_RULE.demand.shrink[p] || {}).fixed || 0, crd = Ka.credit || 0;
    for (const q of [0.5, 1, 2, 5, 10, 12.5, 30, 50]) {
      const want = up5(Ka.effEx * (1 + (shr || 0)) * q / (1 - crd));
      if (PX.floorTotal(q, Ka, a.policy) !== want) bad.push(p + " floor " + q + ": " + PX.floorTotal(q, Ka, a.policy) + " not " + want);
      if (PX.floorBase(q, Ka, a.policy) !== PX.floorBase(q, Kb, b.policy)) bad.push(p + " base " + q);
      const wa = PX.driftAt(q, Ka, a.policy, 0), wb = PX.driftAt(q, Kb, b.policy, 0);
      if (wa && wb && wa.ceiling !== wb.ceiling) bad.push(p + " ceiling " + q + ": " + wa.ceiling + " was " + wb.ceiling);
      if (wa && wb && wa.set !== wb.set && wa.set > PX.floorTotal(q, Ka, a.policy) + 0.005) bad.push(p + " median " + q + ": " + wa.set + " was " + wb.set);
    }
  }
  /* every book's quote at every Their %, the fixed boards included (driftAt reads a band only): equal, or the new Floor where it lifts */
  const qw = qOf(was), q0 = qOf(now);
  const lift0 = liftedAt(now, qw);
  q0.forEach((x, i) => { if (x === qw[i]) return; const [p, q] = x.split(" "); if (!lift0.has(p + " " + q) && !(+x.split(" ")[2].slice(0, -1) < 0)) bad.push("quote " + x + " was " + qw[i].split(": ")[1]); });
  ok(bad.length === 0 && now.oil.inputs.cost.nrs && now.salt.inputs.cost.credit,
    "F6: on the frozen book every Floor is the supply cost times one plus the shrink over one less the credit, up to RM 5, and no Median Price off the Floor or Ceiling moves: " + J(bad.slice(0, 6)));

  const typedNow = S2.pricing(inputsFromBook(book), typed, klToday(NOW), null), dsh = S2.delShare({ B: Object.assign({}, inputsFromBook(book)), R: typed }, "salt").v;
  const liftT = liftedAt(typedNow, q0), qt = qOf(typedNow), moved = qt.filter((x, i) => x !== q0[i]);
  ok(typedNow.salt.inputs.policy.perOrder === +(2 + 8 * dsh).toFixed(2) && now.salt.inputs.policy.perOrder === 0 && typedNow.salt.inputs.policy.timePerOrder === 0
    && moved.length > 0 && moved.every((x) => { const [p, q, d] = x.split(" "); return liftT.has(p + " " + q) || +d.slice(0, -1) < 0; }),
    "F5: on the frozen book the figures he types reach the Floor each order carries, nought until then, and move a price only where the Floor lifts it or a discount reaches toward it: " + J([typedNow.salt.inputs.policy.perOrder, dsh, moved.filter((x) => !liftT.has(x.split(" ").slice(0, 2).join(" ")) && !x.includes(" -0.3:")).slice(0, 6)]));

  /* F7: the words */
  ok(PX.floorAdds(K) === "a fixed 20% shrink and 0.4% for money on credit" && PX.floorAdds({ nrs: 0.164, credit: 0.0014 }, " as measured") === "16.4% for the units that left unpaid as measured and 0.14% for money on credit"
    && PX.floorAdds(bare) === "",
    "F7: the engine makes the one phrase: " + J([PX.floorAdds(K), PX.floorAdds({ nrs: 0.164, credit: 0.0014 }, " as measured")]));
  const fl = floorFor({ pricing: pricingFromBook(book, NOW) }, "oil", 10);
  ok(fl && fl.adds && /^a fixed 20% shrink and [\d.]+% for money on credit$/.test(fl.adds), "F7: the drafter's Floor carries it: " + J(fl && fl.adds));
}
