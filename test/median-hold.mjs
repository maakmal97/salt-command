/* test/median-hold.mjs: his decision of 08 Dec 2026, THE INTERIM HOLD (until the dynamic Median he asked to have simulated first).
   A Median point he typed on Salt Admin holds his price whatever a lot costs. It was struck as a multiple of the lot's COGS Floor, rounded
   up to RM 5, so p079 (SD4-KB, RM 600 and RM 25 freight for 12.5, RM 50.00 a unit) took RM 70 at half a unit to RM 55 and RM 125 at 1 unit
   to RM 105, while 12.5 units, on the supplier's curve alone, never moved.
   H1. On the live rule with his RM 70 point, the Median at half a unit, 1, 2 and 5 units is the same on a RM 56 lot and a RM 50 lot.
   H2. A costlier lot no longer lifts it: on a RM 60.08 lot (RM 700 and RM 51 freight) his point, and the stopgap point (x 2.8 on the RM 25
       floor, RM 70), quote RM 70 at half a unit and RM 125 at 1 unit.
   H3. The lot still moves the Floor, which holds the Median: on a RM 120 lot his RM 70 point reads the Floor there, RM 75.
   H4. A point with no price keeps its multiple of the COGS Floor: RM 55 at half a unit and RM 105 at 1 unit on the RM 50 lot.
   H5. withPoints keeps a price through the merge, on his points and the rule's own; none, nought or null leaves [size, multiple].
   H6. The snapshot's ruleFor carries the price from the MARKET document, and a point with none as [size, multiple].
   H7. Beside his priced point on a moved lot, a new point at 1 unit for RM 130 is previewed by the drafter and quoted once approved at RM 130:
       the merge keeps the neighbour's price on both roads (the drafter strikes the new point by its multiple, his price to the sen).
   Six mutations cover the seven checks, each check red under at least one: test/median-hold.mutations.json. */
export async function run({ ok }) {
  const E = (await import("../engine/pricing.mjs")).default;
  const S = (await import("../engine/snapshot.mjs")).default;
  const RULES = (await import("../engine/rules.mjs")).default;
  const { inputsFromBook } = await import("../engine/book-inputs.mjs");
  const DR = await import("../src/drafter.js");
  const R = RULES.TIER_RULE.salt, J = JSON.stringify;
  /* a lot of 12.5 units at its quote and freight: COGS is the two over the units (latestCogs), the Floor adds the share of 07 Dec 2026 */
  const costIn = (quote, freight) => ({ prod: "salt", lockOn: false, lockState: { state: "none", lock: null }, lockBase: null, over: { cost: null, shrink: null },
    lot: { qty: 12.5, total: quote, rate: quote / 12.5, date: "2026-12-08" }, quoteRate: 56, repl: (quote + freight) / 12.5, freightRate: 0, meanLot: 12.5, leak: null,
    costRule: { kind: "latestCogs" }, latest: { quote, freight, units: 12.5, rate: +((quote + freight) / 12.5).toFixed(4) },
    costBasis: { freightPerTrip: { rm: 0 }, txnPerDelivery: { rm: 0 }, deliveredShare: { v: 0.2 } }, attrib: 1, shrinkRate: 0, avgDel: { n: 5, mean: 2 },
    nrs: { share: 0.223814 } });
  const pol = (rule) => ({ LADDER: { round: { to: 5, up: true } }, minPerUnit: 0, timePerOrder: 0, lotFloor: {}, floorTo: 5, tierRule: rule });
  const AT56 = E.costStack(costIn(700, 0)), AT50 = E.costStack(costIn(600, 25)), AT60 = E.costStack(costIn(700, 51)), AT120 = E.costStack(costIn(1500, 0));
  const his = E.withPoints(R, [[0.5, 2.333333, 70]]);            /* his point of 28 Nov 2026 as the snapshot now carries it */
  const med = (C, rule, qs) => qs.map((q) => E.driftAt(q, C, pol(rule), 0).set);
  const Q = [0.5, 1, 2, 5];
  const cogs = [AT56, AT50, AT60, AT120].map((C) => +(C.lot + C.freight).toFixed(4));

  /* H1. A CHEAP LOT NO LONGER CUTS HIS MEDIAN */
  const on56 = med(AT56, his, Q), on50 = med(AT50, his, Q);
  ok(J(cogs) === "[56,50,60.08,120]" && J(on56) === "[70,125,225,485]" && J(on50) === J(on56),
    "his RM 70 point holds the Median on a RM 50 lot as on a RM 56 lot: RM 70, 125, 225 and 485 at half a unit, 1, 2 and 5 units: " + J({ cogs, on56, on50 }));

  /* H2. A COSTLIER LOT NO LONGER LIFTS IT, NOR THE STOPGAP'S MULTIPLE */
  const stop = E.withPoints(R, [[0.5, 2.8, 70]]);
  const on60 = med(AT60, his, [0.5, 1]), stop56 = med(AT56, stop, [0.5, 1]), stop60 = med(AT60, stop, [0.5, 1]);
  ok(J(on60) === "[70,125]" && J(stop56) === "[70,125]" && J(stop60) === "[70,125]",
    "a RM 60.08 lot leaves his point at RM 70 and 1 unit at RM 125, and the stopgap's point (x 2.8, RM 70) quotes the same on RM 56 and RM 60.08: " + J({ on60, stop56, stop60 }));

  /* H3. THE FLOOR STILL HOLDS IT */
  const high = E.driftAt(0.5, AT120, pol(his), 0);
  ok(high.set === 75 && high.floor === 75,
    "on a RM 120 lot the Floor at half a unit is RM 75, and his RM 70 point reads it: " + J({ set: high.set, floor: high.floor }));

  /* H4. A POINT WITH NO PRICE KEEPS ITS MULTIPLE */
  const bare = E.withPoints(R, [[0.5, 2.333333]]);
  ok(J(med(AT50, bare, [0.5, 1])) === "[55,105]" && J(med(AT56, bare, [0.5, 1])) === "[70,125]",
    "a point with no price is still a multiple of the COGS Floor: RM 55 and RM 105 on the RM 50 lot, RM 70 and RM 125 on RM 56: " + J([med(AT50, bare, [0.5, 1]), med(AT56, bare, [0.5, 1])]));

  /* H5. THE MERGE KEEPS THE PRICE */
  const own = Object.assign({}, R, { points: [[0.5, 2.333333, 70], [2, 2]] });
  const merged = E.withPoints(own, [[1, 2.6, 130]]), nought = E.withPoints(R, [[2, 2, 0]]), none = E.withPoints(R, [[2, 2, null]]);
  ok(J(merged.points) === "[[0.5,2.333333,70],[1,2.6,130],[2,2]]" && J(nought.points) === "[[2,2]]" && J(none.points) === "[[2,2]]",
    "withPoints keeps a price on the rule's own points and the new, and leaves [size, multiple] where the price is none, nought or null: " + J([merged.points, nought.points, none.points]));

  /* H6. THE SNAPSHOT CARRIES IT */
  const bk = (anchors) => ({ sales: [], purchases: [{ rid: "p901", date: "2026-12-01", receivedOn: "2026-12-01", qty: 12.5, total: 700, supplier: "SUP" }],
    PROD_OPENING: { salt: { qty: 0, costPerKg: 56 } }, STATED_STOCK: 0, COUNTS: [], selfUseLog: [], QUOTES: {}, COST_RULE: { salt: { kind: "latestCogs" } },
    customerRefunds: [], roster: [], partners: [], TIER_OF: {}, PROD_ORDER: ["salt"], loans: [], MARKET: { salt: { anchors } } });
  const ctx = (b, day) => { const B = inputsFromBook(b); return { B, R: RULES, today: new Date(day + "T00:00:00Z"), over: null, memo: B.memo, W: { buyUnits: 0, selfUse: 0, wavgBuy: 0, stockCost: null } }; };
  const rf = S.ruleFor(ctx(bk([{ q: 0.5, x: 2.8, price: 70, from: "2026-12-08", at: "a" }, { q: 2, x: 2.1, from: "2026-12-08", at: "b" }]), "2026-12-08"), "salt");
  ok(J(rf.points) === "[[0.5,2.8,70],[2,2.1]]",
    "the snapshot's rule carries his price beside the multiple, and a point with none as [size, multiple]: " + J(rf.points));

  /* H7. THE PREVIEW AND THE APPROVED POINT AGREE, BESIDE A PRICED POINT ON A MOVED LOT */
  const book = { pricing: { byProduct: { salt: { inputs: { cost: costIn(600, 25), policy: pol(his) } } } } };
  const d = DR.marketEditRow({ at: "2026-12-08T12:00:00.000Z" }, { kind: "anchor", product: "salt", q: 1, price: 130 }, book);
  const said = d && d.flags && /goes from RM (\d+) to RM (\d+)/.exec(d.flags[0]);
  const booked = d && d.row ? E.driftAt(1, AT50, pol(E.withPoints(his, [[1, d.row.x, d.row.price]])), 0).set : null;
  ok(said && +said[1] === 125 && +said[2] === 130 && booked === 130 && d.row.price === 130,
    "a point at 1 unit for RM 130 beside his RM 70 on the RM 50 lot previews RM 125 to RM 130 and is quoted RM 130 once approved: " + J({ said: said && said.slice(1), booked }));
}
