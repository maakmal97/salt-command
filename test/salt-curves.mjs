/* test/salt-curves.mjs: his decisions of 28 Nov 2026. SALT IS PRICED ON THREE REFERENCE CURVES AND QUOTED TO 12.5 UNITS.
   1. Each curve is RM a unit at the band's `per`, scaled with the typed supplier's price (RM 700 for 12.5): -100% the low curve (RM 50 at half a
      unit to RM 750 at 12.5), the Median (RM 70 to RM 1,000) and the Ceiling (RM 90 to RM 1,250), each order total down to RM 5.
   2. -100% is the low curve at every size and may sit under the Floor, the quote never lifted to the Floor there; a partner pays his own
      schedule apart from the curves, never under COGS (04 Dec 2026).
   3. On every % and grid size: on RM 5, a discount never under the low curve, the Median and a lift never under the Floor, a lift never under the
      Median and a discount never over it, never falling as the % rises, the quoted rate never rising by a step.
   4. The curves move with the supplier's price, in proportion.
   5. His re-anchored points stand: one stored to six places (RM 70 at half a unit, x 2.333333 on a RM 30 base) quotes RM 70, and one at 1 unit
      pins the Median there.
   6. Salt is quoted from half a unit to 12.5 and nowhere past it.
   7. The drafter's band reader carries the -100% post, which an order's own price is held to.
   Mutations: test/salt-curves.mutations.json. */
export async function run({ ok }) {
  const E = (await import("../engine/pricing.mjs")).default;
  const RULES = (await import("../engine/rules.mjs")).default;
  const DR = await import("../src/drafter.js");
  const R = RULES.TIER_RULE.salt;
  const costIn = (c, share) => Object.assign({ prod: "salt", lockOn: false, lockState: { state: "none", lock: null }, lockBase: null, over: { cost: null, shrink: null },
    lot: { qty: 12.5, total: c * 12.5, rate: c, date: "2026-11-28" }, quoteRate: 56, repl: c, freightRate: 0, meanLot: 12.5, leak: null,
    costRule: { kind: "latestCogs" }, latest: { quote: c * 12.5, freight: 0, units: 12.5, rate: c },
    costBasis: { freightPerTrip: { rm: 0 }, txnPerDelivery: { rm: 0 }, deliveredShare: { v: 0.2 } }, attrib: 1, shrinkRate: 0, avgDel: { n: 5, mean: 2 } },
  share == null ? {} : { nrs: { share } });
  const stack = (c, share) => E.costStack(costIn(c, share));
  const pol = (rule = R) => ({ LADDER: { round: { to: 5, up: true } }, minPerUnit: 0, timePerOrder: 0, lotFloor: {}, floorTo: 5, tierRule: rule });
  const P = pol(), C = stack(59.2, 0.2094);   /* the lot of 28 Nov 2026: RM 700 and RM 40 freight for 12.5, the Floor RM 71.60 a unit */
  const at = (q, k, c = C, p = P) => E.driftAt(q, c, p, k);
  const J = JSON.stringify;

  /* 1. THE THREE CURVES */
  const posts = [0.5, 12.5].map((q) => [at(q, -1).p, at(q, 0).p, at(q, 1).p]);
  ok(J(posts) === "[[50,70,90],[750,1000,1250]]" && !R.points,
    "his three curves at the supplier's RM 700 for 12.5: -100%, the Median and the Ceiling are RM 50, 70 and 90 at half a unit and RM 750, 1,000 and 1,250 at 12.5, with no multiple of COGS left: " + J(posts));

  /* 2. -100% IS THE LOW CURVE, UNDER THE FLOOR WHERE IT FALLS THERE; A PARTNER PAYS HIS OWN SCHEDULE (04 Dec 2026), RM 750 FOR 12.5 OVER COGS OF RM 740 */
  const grid = E.gridSizes(E.gridOf(R));
  const lowEnd = grid.every((q) => at(q, -1).p === at(q, 0).low);
  const f125 = E.floorTotal(12.5, C, P);
  ok(lowEnd && f125 === 895 && E.quoteAt(12.5, C, P, -1) === 750 && E.costTotal(12.5, C, P) === 740 && E.quoteAt(12.5, C, P, "partner") === 750 && E.quoteGrid(C, P, -1).p[grid.length - 1] === 750,
    "-100% is the low curve at every grid size, RM 750 at 12.5 under its Floor of RM 895 and quoted unlifted, while a partner pays his own schedule, RM 750 over COGS of RM 740, never the Floor: "
      + J([lowEnd, f125, E.quoteAt(12.5, C, P, -1), E.costTotal(12.5, C, P), E.quoteAt(12.5, C, P, "partner")]));

  /* 3. THE LAWS, on three costs and every 5% */
  const law = { cells: 0, five: 0, underLow: 0, underFloor: 0, below: 0, above: 0, falls: 0, rate: 0 };
  for (const [c, share] of [[54, 0.2266], [59.2, 0.2094], [66, 0]]) {
    const K = stack(c, share); let prev = null;
    for (let kk = -100; kk <= 100; kk += 5) {
      const k = kk / 100, w = E.driftWalk(grid, K, P, k);
      w.forEach((x, i) => {
        law.cells++;
        if (Math.abs(x.p / 5 - Math.round(x.p / 5)) > 1e-9) law.five++;
        if (x.p < x.low - 0.009) law.underLow++;
        if (k >= 0 && x.p < x.floor - 0.009) law.underFloor++;
        if (k > 0 && x.p < x.set - 0.009) law.below++;
        if (k < 0 && x.p > x.set + 0.009) law.above++;
        if (prev && x.p < prev[i].p - 0.009) law.falls++;
        if (i && x.p / x.q - w[i - 1].p / w[i - 1].q > 5 / x.q + 1e-9) law.rate++;
      });
      prev = w;
    }
  }
  ok(law.cells === 3 * 41 * grid.length && ["five", "underLow", "underFloor", "below", "above", "falls", "rate"].every((n) => law[n] === 0),
    "on three costs, every 5% and every grid size: on RM 5, a discount never under the low curve, the Median and a lift never under the Floor, a lift never under the Median and a discount never over it, never falling as the % rises, the rate never rising by a step: " + J(law));

  /* 4. THE CURVES MOVE WITH THE SUPPLIER'S PRICE */
  const dearer = Object.assign({}, R, { band: Object.assign({}, R.band, { ceiling: Object.assign({}, R.band.ceiling, { supplier: { units: 12.5, total: 750 } }) }) });
  const moved = [-1, 0, 1].map((k) => at(12.5, k, C, pol(dearer)).p);
  ok(J(moved) === "[800,1070,1335]", "RM 750 for 12.5 moves all three in proportion: RM 800, 1,070 and 1,335 at 12.5: " + J(moved));

  /* 5. HIS POINTS STAND */
  const anchored = E.withPoints(R, [[0.5, 2.333333], [1, 2]]);
  const pts = [at(0.5, 0, C, pol(anchored)).p, at(1, 0, C, pol(anchored)).p, at(1, 0).p];
  ok(J(pts) === "[70,120,125]", "a point stored to six places quotes his RM 70 at half a unit, and a point at 1 unit pins the Median there (RM 120 where the curve gives RM 125): " + J(pts));

  /* 6. TO 12.5 AND NO FURTHER */
  const G = E.gridOf(R), want = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6.25, 12.5];
  ok(G.max === 12.5 && J(G.only) === J(want) && J(R.rungs) === J(want) && J(RULES.PRICE_ENGINE.sizesBy.salt) === J(want) && !E.onGrid(25, G) && E.onGrid(12.5, G),
    "salt is quoted from half a unit to 12.5 and nowhere past it: " + J({ max: G.max, only: G.only, sizes: RULES.PRICE_ENGINE.sizesBy.salt }));

  /* 7. THE DRAFTER'S BAND READER CARRIES THE -100% POST */
  const book = { pricing: { byProduct: { salt: { floors: {}, inputs: { cost: costIn(59.2, 0.2094), policy: P } } } } };
  const b125 = DR.bandFor(book, "salt", 12.5), f = DR.floorFor(book, "salt", 12.5);
  const least = [0.5, 1, 2, 12.5].map((q) => DR.leastFor(book, "salt", q));
  ok(JSON.stringify(least) === "[40,75,145,750]", "the least a customer's own card may be is the lower of the Floor and the -100% post: the Floor under about 5 units, the low curve at 12.5: " + JSON.stringify(least));
  ok(b125 && b125.low === 750 && b125.ceiling === 1250 && f && f.floor === 895,
    "the drafter's band at 12.5 carries the -100% post (RM 750) beside the Ceiling (RM 1,250), under the Floor of RM 895: " + J([b125, f && f.floor]));
}
