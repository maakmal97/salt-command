/* test/any-quantity.mjs: ANY QUANTITY AT AN AUTOMATIC PRICE. One rule, the engine's quoteAt, priced
   over each book's grid and sealed per customer; the rate never rises across the grid; the Counter's Worker refuses a size off
   the step or over the max (Negotiate alone past it) and a Place with no stamp; the stamp covers the grid; the page reads a
   price off the sealed grid and works nothing out. Run on the live master's own inputs, every code real but never printed in
   a sentence the suite publishes: a failure names the count, never a code. */
import vm from "node:vm";

export async function run({ ok }) {
  const E = (await import("../engine/pricing.mjs")).default;
  const O = await import("../stmt/orders.js");
  const { priceDigest, priceSteps } = await import("../tools/pricelist.mjs");
  const { openMaster } = await import("../tools/payload.mjs");
  const { w } = await openMaster(process.env.SALT_MASTER || undefined);
  const rd = (e) => JSON.parse(String(w.eval("JSON.stringify(" + e + ")")));
  const books = ["salt", "oil", "candy", "rice"];
  const ctx = {};
  for (const p of books) {
    w.eval("setProd(" + JSON.stringify(p) + ");recompute();");
    const R = rd("TIER_RULE[PROD]"), P = { ...rd("pxPolicy()"), tierRule: R }, C = rd("pxCost()");
    const codes = rd("tierCustomers().filter(function(id){return !isPartner(id);})"), drift = rd("(function(){var o={};tierCustomers().forEach(function(id){var d=driftBook(PROD)?driftOf(id,PROD):null;o[id]=d?d.d:0;});return o;})()");
    const cards = rd("(function(){var o={};tierCustomers().forEach(function(id){o[id]=TIER_RULE[PROD].rungs.map(function(q){return cardQuote(id,q);});});return o;})()");
    ctx[p] = { R, P, C, codes, drift, cards };
  }
  w.eval("setProd('salt');recompute();");

  /* 1. ONE RULE: the desk's cardQuote at every rung is the engine's quoteAt, for every account on every book */
  let diff = 0, n1 = 0;
  for (const p of books) { const { R, P, C, codes, drift, cards } = ctx[p];
    for (const id of codes) R.rungs.forEach((q, i) => { n1++; const a = E.quoteAt(q, C, P, drift[id]); if (cards[id][i] == null || Math.abs(a - cards[id][i]) > 0.004) diff++; }); }
  ok(n1 > 100 && diff === 0, "the desk's card at every rung of every book is the engine's quoteAt, for every account: " + diff + " of " + n1 + " differ");

  /* 2. A SALT RUNG IS NEVER UNDER THE FLOOR NOR OVER THE CEILING, and under the Set Price only on a negative % (a %
     runs -30% to +30%, a negative one a discount), and a stated board's rung is his typed price exactly */
  const { R: RS, P: PS, C: CS, codes: cs, drift: ds } = ctx.salt;
  let under = 0, overCeil = 0, same = 0, disc = 0;
  const setRow = E.driftWalk(E.walkSizes(RS, RS.rungs), CS, PS, 0);
  for (const id of cs) for (const q of RS.rungs) { const a = E.quoteAt(q, CS, PS, ds[id]), r = setRow.find((x) => Math.abs(x.q - q) < 0.009);
    const neg = typeof ds[id] === "number" && ds[id] < 0;
    /* on his three curves a discount may sit under the Floor, never under the -100% post (the low curve) */
    if ((neg && r.low != null ? a < r.low - 0.004 : a < Math.ceil(r.floor / 5 - 1e-9) * 5 - 0.004) || (!neg && a < r.set - 0.004)) under++; else if (a > r.ceiling + 0.004) overCeil++; else { same++; if (a < r.set - 0.004) disc++; } }
  ok(under === 0 && overCeil === 0 && same > 100 && disc > 0, "a salt rung is never under the Floor (a discount never under the low curve, since 28 Nov 2026) nor over the ceiling, and under the Set Price only on a negative %, for every account: " + JSON.stringify({ under, overCeil, same, disc }));
  let typedOff = 0;
  /* where his typed price sits under the Floor (oil at 50 units, on its fixed 20% shrink) the Floor lifts it to
     the book's own grid, as the plan said; everywhere else his price stands exactly */
  const lifted = [];
  for (const p of ["oil", "candy", "rice"]) { const { R, P, C } = ctx[p]; for (const q of R.rungs) { const a = E.quoteAt(q, C, P, 0), t = +R.fixed[String(q)], fl = E.floorTotal(q, C, P);
    if (t >= fl - 0.004 ? a !== t : !(a >= fl - 0.004 && a < fl + 10)) typedOff++; else if (a !== t) lifted.push(p + " " + q + ": " + t + " to " + a); } }
  ok(typedOff === 0, "every rung of a stated board quotes his typed price exactly, or the Floor on the book's grid where his price sits under it: " + typedOff + " differ; lifted " + JSON.stringify(lifted));
  /* the worked example is pinned to the COGS it was worked at, 64 a unit (lot p035), never the live lot's:
     a new salt lot moves the live board by rule 5 and must not turn this red */
  const C64 = { ...CS, repl: 60, lot: 60, freight: 4, landed: 64, inventoriable: 64, eff: 64, effEx: 64 };
  /* at 64 a unit the four points pass the band's Ceiling, which stands on a supplier's price of 56 a unit (755 at
     6.25 and 1,250 at 12.5), so the points are read on the rule with the band taken off, and the Ceiling's hold is its own claim */
  /* worked on salt's rule as it stood then, his points and the one Ceiling curve (his three curves are test/salt-curves.mjs's) */
  const PSL = { ...PS, tierRule: (await import("./salt-rule-legacy.mjs")).LEGACY_SALT };
  const PSN = { ...PSL, tierRule: (() => { const x = { ...PSL.tierRule }; delete x.band; return x; })() };
  ok(E.quoteAt(6.25, C64, PSN, 0) === 800 && E.quoteAt(1, C64, PSN, 0) === 155 && E.quoteAt(12.5, C64, PSN, 0) === 1275,
    "the stranger's board at 64 COGS, on his four points (18 Oct 2026): 1 unit 155, 6.25 unit 800 and 12.5 unit 1,275 (his points 1.2 times, 10 Nov 2026): " + JSON.stringify([1, 6.25, 12.5].map((q) => E.quoteAt(q, C64, PSN, 0))));
  ok(!!PSL.tierRule.band && E.quoteAt(1, C64, PSL, 0) === 155 && E.quoteAt(6.25, C64, PSL, 0) === 755 && E.quoteAt(12.5, C64, PSL, 0) === 1250
    && E.driftAt(6.25, C64, PSL, 0).ceiling === 755 && E.driftAt(12.5, C64, PSL, 0).ceiling === 1250,
    "and on the band the Ceiling holds the Median where a cost of 64 would pass it: 755 at 6.25 unit and 1,250 at 12.5, 1 unit still 155: " + JSON.stringify([1, 6.25, 12.5].map((q) => E.quoteAt(q, C64, PSL, 0))));

  /* 3. THE RATE NEVER RISES BY MORE THAN ONE GRID STEP across each book's grid, for every account (the
     law is on the exact rate, the price rounds down to the five, so a rate may rise by under a step over the size between two quarters); where the floor holds
     the price it can rise by the same */
  let rises = 0, held = 0, pts = 0;
  for (const p of books) { const { P, C, codes, drift } = ctx[p];
    for (const id of codes) { const g = E.quoteGrid(C, P, drift[id]);
      for (let i = 1; i < g.p.length; i++) { pts++; const q0 = g.min + (i - 1) * g.step, q1 = g.min + i * g.step;
        if (g.p[i] / q1 > g.p[i - 1] / q0 + 1e-9) { const to = P.LADDER.round.to;
          if (g.p[i] - (g.p[i - 1] / q0) * q1 < to + 1e-9) held++; else rises++; } } } }
  ok(pts > 5000 && rises === 0, "the quoted rate never rises by a step of the grid or more from one grid point to the next on any book: " + JSON.stringify({ rises, held, pts }));

  /* 4. THE GRID IS quoteAt AT EVERY POINT, one walk a book; and a book's grid is its TIER_RULE's {min, step, max} */
  let gridOff = 0;
  for (const p of books) { const { P, C, codes, drift } = ctx[p];
    for (const id of codes.slice(0, 6)) { const g = E.quoteGrid(C, P, drift[id]); g.p.forEach((x, i) => { if (Math.abs(x - E.quoteAt(g.min + i * g.step, C, P, drift[id])) > 0.004) gridOff++; }); } }
  const shape = books.map((p) => { const g = E.quoteGrid(ctx[p].C, ctx[p].P, 0); return [g.min, g.step, g.max, g.p.length]; });
  ok(gridOff === 0 && JSON.stringify(shape) === "[[0.5,0.25,12.5,49],[10,10,50,5],[1,1,50,50],[1,1,100,100]]",
    "each point of a sealed grid is quoteAt at its size, over salt 0.5 to 12.5 in quarters (to 100 until 28 Nov 2026), oil 10 to 50 in tens, candy 1 to 50 and rice 1 to 100 in ones: " + JSON.stringify({ gridOff, shape }));

  /* 5. THE WORKER: a size off the step or over the max is refused, over the max is Negotiate's alone, and with no steps
     (a list from before the grid) any size is taken as before */
  const steps = { salt: { min: 0.5, step: 0.25, max: 25 } }, at = "2026-10-05T02:00:00.000Z";
  const body = (x) => Object.assign({ product: "salt", qty: 6.75, mode: "collect", unit: 104, total: 702, week: "" }, x);
  const cOn = O.checkPlacement(body(), [], at, false, steps), cOff = O.checkPlacement(body({ qty: 6.8, total: 707 }), [], at, false, steps);
  const cOver = O.checkPlacement(body({ qty: 30, total: 3000 }), [], at, false, steps), cAsk = O.checkPlacement(body({ qty: 30, total: 0, unit: 0, ask: true }), [], at, false, steps);
  const cOld = O.checkPlacement(body({ qty: 6.8, total: 707 }), [], at, false, null);
  ok(!cOn.error && cOff.code === "offStep" && cOver.code === "overMax" && !cAsk.error && cAsk.order.total === 0 && cAsk.ask.state === "asked" && !cOld.error,
    "6.75 unit is on the salt grid, 6.8 is off its step, 30 is over its max unless asked for, and a list with no steps takes any size: "
    + JSON.stringify([cOn.error || "ok", cOff.code, cOver.code, cAsk.error || "ok", cOld.error || "ok"]));
  /* a size under the first that stands on the step (0.25 of a grid from 0.5 in quarters) is refused by the grid's min alone, asked for or not */
  const cUnder = [{ qty: 0.25, unit: 100, total: 25 }, { qty: 0.25, unit: 0, total: 0, ask: true }].map((x) => O.checkPlacement(body(x), [], at, false, steps));
  ok(cUnder.every((c) => c.code === "offStep"), "0.25 unit, a whole step under the first size, is refused to buy and to ask for: " + JSON.stringify(cUnder.map((c) => c.code || c.error || "ok")));
  /* a Place with no stamp against a stamped list is refused, as a moved one is */
  const noStamp = O.decidePlace("ab12-cd34", body(), [], at, "d-one", "customer", null, { steps }), stamped = O.decidePlace("ab12-cd34", body({ digest: "d-one" }), [], at, "d-one", "customer", null, { steps });
  ok(noStamp.error === O.PRICES_MOVED && stamped.ev, "a Place with no stamp is refused as moved against a stamped list, and the stamped one placed: " + JSON.stringify([noStamp.error, !!stamped.ev]));

  /* 6. THE STAMP COVERS THE GRID: one point moved re-quotes; the steps travel in the clear, with no price */
  const list = { products: [{ product: "salt", sizes: [{ q: 1, price: 150 }], grid: { min: 0.5, step: 0.25, max: 25, p: Array.from({ length: 99 }, (_, i) => 100 + i) } }] };
  const moved = JSON.parse(JSON.stringify(list)); moved.products[0].grid.p[40] -= 10;
  const st = priceSteps(list);
  ok(priceDigest(list, "k", "u") !== priceDigest(moved, "k", "u") && JSON.stringify(st) === JSON.stringify({ salt: { min: 0.5, step: 0.25, max: 25 } }),
    "a price moved at one grid point moves the stamp, and the steps in the clear carry no price: " + JSON.stringify(st));

  /* 7. THE PAGE READS THE GRID: priceAt off the sealed points, a board size off the grid by its row, nothing past the max */
  const { landingPage } = await import("../stmt/page.js");
  const html = landingPage(null, "n0nce", false, null), a0 = html.indexOf("function gridOf(P)"), a1 = html.indexOf("function overMax(P,q)");
  const src = html.slice(a0, html.indexOf("\n", a1));
  const pg = {}; vm.createContext(pg); vm.runInContext(src, pg);
  const P0 = { sizes: [{ q: 0.25, price: 40 }, { q: 1, price: 150 }], grid: { min: 0.5, step: 0.25, max: 25, p: Array.from({ length: 99 }, (_, i) => 1000 + i) } };
  const got = [pg.priceAt(P0, 6.75), pg.priceAt(P0, 1), pg.priceAt(P0, 0.25), pg.priceAt(P0, 6.8), pg.priceAt(P0, 30), pg.overMax(P0, 30), pg.overMax(P0, 6.75), pg.overMax(P0, 1000), pg.overMax(P0, 1001)];
  ok(a0 > 0 && JSON.stringify(got) === JSON.stringify([1025, 1002, 40, null, null, true, false, true, false]),
    "the page's priceAt reads 6.75 unit off the grid (not the board), a size off the grid off its board row, and nothing off the step or past the max, an ask capped at the Worker's 1,000 units: " + JSON.stringify(got));
  /* 7b. THE ORDER STEP (each book is ordered in its smallest unit step, salt a quarter from half a unit, oil
     ten, candy and rice one). The grid's step is the one setting; the steps the Worker reads are the engine's quoteGrid shape, as
     the publish writes them (priceSteps), and the page's Negotiate takes no size off the step either. */
  const live = {}; for (const p of books) { const g = E.quoteGrid(ctx[p].C, ctx[p].P, 0); live[p] = Object.assign({ min: g.min, step: g.step, max: g.max }, g.only ? { only: g.only } : {}, g.multiples ? { multiples: g.multiples } : {}); }
  const place = (product, qty, ask) => O.checkPlacement({ product, qty, mode: "collect", unit: ask ? 0 : 10, total: ask ? 0 : qty * 10, week: "", ask: !!ask }, [], at, false, live);
  const code = (product, qty, ask) => { const c = place(product, qty, ask); return c.error ? (c.code || "error") : "ok"; };
  const stepGot = [code("salt", 0.5), code("salt", 0.75), code("salt", 0.6), code("salt", 0.25), code("oil", 10), code("oil", 50), code("oil", 20), code("oil", 15), code("oil", 5), code("oil", 11),
    code("candy", 1), code("candy", 2), code("candy", 1.5), code("candy", 0.5), code("rice", 1), code("rice", 10), code("rice", 0.5), code("rice", 2.5)];
  ok(JSON.stringify(stepGot) === JSON.stringify(["ok", "offOnly", "offOnly", "offOnly", "ok", "ok", "ok", "offStep", "offStep", "offStep", "ok", "ok", "offStep", "offStep", "ok", "ok", "offStep", "offStep"]),
    "the Worker takes salt in its listed sizes only (a quarter off the list is refused as not listed), oil in tens from 10, candy and rice in ones from 1, and refuses a size off the step or under the first: " + JSON.stringify(stepGot));
  /* a word every object has something under is no product, on an order or a group order, however a request made by hand comes by it: nothing of it reaches the Desk */
  const pool = (product) => O.decidePoolOpen({ product, q: 1, target: 5 }, at), words = ["constructor", "salt"].map((p) => [place(p, 1).error || "placed", place(p, 100, true).error || "asked", pool(p).error || "opened"]);
  ok(JSON.stringify(words) === JSON.stringify([Array(3).fill("the product is not one the list carries"), ["placed", "asked", "opened"]]), "a product the language itself has a word for is not one the list carries: " + JSON.stringify(words));
  const stepAsk = [code("oil", 60, true), code("oil", 55, true), code("salt", 100.25, true), code("salt", 100.1, true), code("candy", 51, true), code("rice", 100.5, true)];
  ok(JSON.stringify(stepAsk) === JSON.stringify(["ok", "offStep", "ok", "offStep", "ok", "offStep"]),
    "a Negotiate size over the max is still a whole number of steps: oil 60 and salt 100.25 are asked for, oil 55 and salt 100.1 are refused: " + JSON.stringify(stepAsk));
  const offRung = []; for (const p of books) for (const q of ctx[p].R.rungs) if (!O.onStep(+q, live[p])) offRung.push(p + ":" + q);
  ok(offRung.length === 0, "every board size of every book is a size the step allows, so a listed tile can always be ordered: " + JSON.stringify(offRung));
  const pgOver = [pg.overMax({ grid: { ...live.oil, p: [1, 2, 3, 4, 5] }, sizes: [] }, 60), pg.overMax({ grid: { ...live.oil, p: [1, 2, 3, 4, 5] }, sizes: [] }, 55)];
  ok(JSON.stringify(pgOver) === JSON.stringify([true, false]), "the page's Negotiate takes oil 60 over its max of 50 and not 55, off the tens: " + JSON.stringify(pgOver));

  /* 8. THE DESK: an order whose ask closed (No thanks, or his withdrawal) is a New one again at its listed price,
     his Accept as ever; an ask still open is his Asked act */
  const acts = JSON.parse(String(w.eval(`(function(){ORD_OPEN=[
    {id:'o1',u:'x',code:'CX1-AB',status:'placed',qty:2,total:200,product:'salt',mode:'collect',at:'2026-10-06T01:00:00Z',yes:'offer',price:{state:'passed',passedAt:'2026-10-06T02:00:00Z'},history:[],msgs:[]},
    {id:'o2',u:'x',code:'CX1-AB',status:'placed',qty:2,total:200,product:'salt',mode:'collect',at:'2026-10-06T01:00:00Z',price:{state:'asked',askedAt:'2026-10-06T01:00:00Z'},history:[],msgs:[]}];
    return JSON.stringify(ordActs().map(function(a){return a.o.id+':'+a.kind;}).sort());})()`)));
  ok(JSON.stringify(acts) === JSON.stringify(["o1:new", "o2:asked"]), "on the desk an ask closed by No thanks is a New order again, and an open ask his Asked act: " + JSON.stringify(acts));
}
