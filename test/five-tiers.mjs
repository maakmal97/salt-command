/* test/five-tiers.mjs: THE SALT TIERS. Prices are per person: each customer is assigned a tier off their most recent purchase, to the
   nearest tens. A tier is a fixed over a 60 lot, held at every size whatever the day or the lot does,
   and beside it stands how low he can go, the same over what his unsold lots cost now.
   Step 1, the engine: the tiers stand in the rule, a customer may hold one where a % would stand, and nobody is on one until he places them.
   T1. The rule: seven tiers 10 apart over 60, his names on them, every % on the band in the same order, and the % each stands at is where its 1 unit reads at the centre.
   T2. The price lists to the whole number: 1 unit is the tier's own name, and every size the size card at that price; the partner's list is his.
   T3. The order never turns over: at every size sold each tier stands 5 or more over the one under it, the partner the lowest.
   T4. The guard acts only where it must: 90 is lifted over the partner from 4 units up, and nothing else is.
   T5. The rate a unit never rises over the sizes sold, on any tier, and a tier's grid is its quote point for point.
   T6. tierGuard's arithmetic: the partner first, then each tier its own price or the gap over the one under it; unpriced anywhere is no price.
   T7. A tier is a tier on salt alone: a stated board, an unknown word and a % off the band are none; a % is read as a %; the retired five prices' keys are none.
   T8. A customer on a tier: their card at every size is the tier's, their % reads as the tier's, the snapshot's lift carries the tier, no reading of
       Align is made for them, and every other customer's card is what it was.
   T9. The Desk Worker's card at a size off the board and the Counter's sealed list (sizes and grid) read the tier's price; the sealed list names no tier, by
       key or by name, and carries nothing of how low he can go; the win-back is the tier under theirs, said, and one on the lowest has none.
   T10. Salt Admin's card says their % and the tier; its preview prices now at the tier's own price.
   T11. The drafter and the fold take a tier on salt and refuse one on oil and a word that is no tier; the book then holds the key.
   T12. HELD: no day's Median and no lot up to 60 moves a tier, at any size, where a % does move; over 60 none is sold under what the goods cost.
   T13. How low he can go: the tier less what a lot is under 60, a unit at a time, never over the price held and never under the Floor.
   T14. What an order reads as: its 1 unit price on the size card and the tier nearest it, the ends taking what is past them.
   T15. The band he is asked about never sits under a tier customer's own price, and is what it was for everyone else.
   T16. The market's week counts nothing the day's scale added to a tier, and a tier customer's size warning is struck on the tier and names no 10% off.
   One mutation or more a check: test/five-tiers.mutations.json. */
import { readFileSync } from "node:fs";

const J = JSON.stringify;

export async function run({ ok }) {
  const E = (await import("../engine/pricing.mjs")).default;
  const S = (await import("../engine/snapshot.mjs")).default;
  const P = (await import("../engine/position.mjs")).default;
  const RULES = (await import("../engine/rules.mjs")).default;
  const { inputsFromBook, pricingFromBook } = await import("../engine/book-inputs.mjs");
  const DR = await import("../src/drafter.js");
  const MI = await import("../src/maker-inputs.js");
  const O = await import("../src/orders.js");
  const PL = await import("../tools/pricelist.mjs");
  const FX = JSON.parse(readFileSync(new URL("./fixtures/book-1213-salt.json", import.meta.url), "utf8"));
  const DAY = "2026-12-23", pt = (q, price) => ({ q, x: 3, price, from: "2026-12-20", at: "2026-12-20T04:00:00.000Z" });
  /* the fixture with his two points, the partner's code invented, and invented customers; the lots are old by DAY, so the day stands on the centre */
  const bookOf = (held) => { const b = JSON.parse(J(FX)); b.MARKET = { salt: { anchors: [pt(0.5, 70), pt(1, 120)], switch: [] } };
    b.PRODUCTS = b.PRODUCTS || { salt: { name: "Salt" }, oil: { name: "Oil" } }; b.partners = (b.partners || []).concat("ZZ8-PT"); b.roster.push("ZZ8-PT", "ZZ8-AA", "ZZ8-BB", "ZZ8-CC");
    for (const c of ["ZZ8-AA", "ZZ8-BB", "ZZ8-CC"]) b.sales.push({ rid: "z" + c, customer: c, qty: 1, total: 120, cash: 120, deliveredQty: 1, delivery: 0, date: "2026-12-10" });
    Object.assign(b.TIER_OF, held); return b; };
  const ctxOf = (book, R) => {
    const C0 = { B: inputsFromBook(book), R: R || RULES, today: new Date(DAY + "T00:00:00Z"), over: null, memo: Object.create(null), W: { buyUnits: 0, selfUse: 0, wavgBuy: 0, stockCost: null } };
    return Object.assign({}, C0, { W: P.walk(S.posInputs(C0, "salt")) });
  };
  const C = ctxOf(bookOf({})), K = S.cost(C, "salt"), P0 = S.policy(C, "salt", true), R = P0.tierRule;
  const onDay = (rm) => Object.assign({}, P0, { dynamic: { f: +(rm / 120).toFixed(6) } });
  const SIZES = R.grid.only, UP = ["partner", "rm90", "rm100", "rm110", "rm120", "rm130", "rm140", "rm150"], DAYS = [110, 115, 120, 125, 130];
  const at = (rm, k) => SIZES.map((q) => E.quoteAt(q, K, onDay(rm), k));

  /* ---- T1 ---- */
  const T = RULES.TIER_RULE.salt.tiers, one = (d) => E.quoteAt(1, K, onDay(120), d);
  ok(T.lot === 60 && T.gap === 5 && J(T.list.map((t) => [t.k, t.name, t.over, t.who])) === J([["rm90", "90", 30, "Loyal"], ["rm100", "100", 40, "Supplier, Friends and Family"], ["rm110", "110", 50, "Associate"], ["rm120", "120", 60, "Regular"],
      ["rm130", "130", 70, "New"], ["rm140", "140", 80, "One-Time"], ["rm150", "150", 90, "Expat"]])
    && T.list.every((t, i) => E.driftOk(t.pct, R) && (!i || t.pct > T.list[i - 1].pct) && t.k === "rm" + (T.lot + t.over) && one(t.pct) === T.lot + t.over)
    && T.place.start === "rm130" && T.place.supplier === "rm100" && T.list[4].pct === RULES.TIER_RULE.salt.start,
    "T1 the rule holds seven tiers 10 apart over a 60 lot under his names, and each one's % is where its 1 unit stands on the band at the centre: " + J([T.list, T.list.map((t) => one(t.pct))]));

  /* ---- T2 ---- */
  const his = { q: [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6.25, 12.5], partner: [40, 80, 120, 160, 195, 230, 300, 370, 445, 750] };
  const c120 = UP.map((k) => his.q.map((q) => E.quoteAt(q, K, onDay(120), k)));
  const DRAWN = [his.partner, [55, 90, 130, 170, 205, 235, 305, 375, 450, 755], [60, 100, 145, 190, 230, 265, 335, 405, 485, 835], [65, 110, 160, 205, 250, 290, 365, 445, 530, 915], [70, 120, 175, 225, 275, 315, 400, 485, 580, 1000],
    [75, 130, 190, 245, 300, 340, 435, 525, 630, 1085], [80, 140, 205, 265, 320, 370, 465, 565, 675, 1165], [90, 150, 220, 280, 345, 395, 500, 605, 725, 1250]];
  ok(J(c120) === J(DRAWN), "T2 each tier's 1 unit is its own name, every other size is the size card at that price, and the partner's list is his to the whole number: " + J(c120));

  /* ---- T3 ---- */
  const least = [], L3 = UP.map((k) => at(120, k));
  for (let i = 1; i < UP.length; i++) L3[i].forEach((v, j) => least.push([v - L3[i - 1][j], UP[i], SIZES[j]]));
  least.sort((a, b) => a[0] - b[0]);
  ok(least.length === 84 && least[0][0] === 5, "T3 every tier stands 5 or more over the one under it at each of the twelve sizes: least " + J(least.slice(0, 3)));

  /* ---- T4 ---- */
  const bare = (q, t) => Math.round(E.tierLevel(R, q, 1) && (R.tiers.card.at / E.tierLevel(R, q, 1)) * (T.lot + t.over) / 120 / 5 + 1e-9) * 5;
  const lifted = T.list.flatMap((t) => SIZES.filter((q) => E.quoteAt(q, K, onDay(120), t.k) !== bare(q, t)).map((q) => t.k + "@" + q));
  ok(J(lifted) === J(["rm90@4", "rm90@4.5", "rm90@5", "rm90@6.25", "rm90@12.5"]) && [4, 4.5, 5, 6.25, 12.5].every((q) => E.quoteAt(q, K, onDay(120), "rm90") === E.quoteAt(q, K, onDay(120), "partner") + 5),
    "T4 the guard lifts 90 to 5 over the partner from 4 units up and touches nothing else: " + J(lifted));

  /* ---- T5 ---- */
  const rising = [], apart = [];
  for (const rm of DAYS) for (const k of T.list.map((t) => t.k)) {
    const Pd = onDay(rm), g = E.quoteGrid(K, Pd, k);
    if (!g || g.p.length !== 49) { apart.push([rm, k, "no grid"]); continue; }
    g.p.forEach((v, i) => { const q = g.min + i * g.step; if (v !== E.quoteAt(q, K, Pd, k)) apart.push([rm, k, q]); });
    SIZES.forEach((q, i) => { if (i && E.quoteAt(q, K, Pd, k) / q > E.quoteAt(SIZES[i - 1], K, Pd, k) / SIZES[i - 1] + 1e-9) rising.push([rm, k, q]); });
  }
  ok(rising.length === 0 && apart.length === 0, "T5 on each tier and day the grid is the quote at all 49 points and the rate a unit never rises over the sizes sold: " + J([rising.slice(0, 3), apart.slice(0, 3)]));

  /* ---- T6 ---- */
  ok(E.tierGuard(100, [90, 120], 5) === 120 && E.tierGuard(100, [90], 5) === 105 && E.tierGuard(100, [90, 107, 200], 5) === 200 && E.tierGuard(100, [90, 107], 5) === 110 && E.tierGuard(100, [105.004], 5) === 105
    && E.tierGuard(null, [90], 5) === null && E.tierGuard(100, [null, 120], 5) === null && E.tierGuard(100, [NaN], 5) === null,
    "T6 the guard climbs from the partner's price, each tier its own or the gap over the one under it, a lift carried up, and no price where any is missing");

  /* ---- T7 ---- */
  const oil = RULES.TIER_RULE.oil;
  ok(E.markOk("rm100", R) && E.markPct("rm100", R) === -0.55 && E.markOk(-0.2, R) && E.markPct(-0.2, R) === -0.2 && E.tierAt(R, -0.2) === null && !E.markOk("partner", R) && !E.markOk("gold", R) && !E.markOk("loyal", R) && !E.markOk("new", R) && E.markPct("gold", R) === null
    && !E.markOk(1.2, R) && !E.markOk("rm100", oil) && E.markPct("rm100", oil) === null && !E.markOk("rm100") && E.quoteAt(1, K, onDay(120), "gold") === E.quoteAt(1, K, onDay(120), 0),
    "T7 a tier's key is a tier on salt's band alone, and a % reads as it did");

  /* ---- T8 ---- */
  const held = { "ZZ8-AA": { salt: "rm100" }, "ZZ8-BB": { salt: 0.3 }, "ZZ8-CC": { salt: "rm150" } };
  const Ch = ctxOf(bookOf(held)), Cn = ctxOf(bookOf({ "ZZ8-BB": { salt: 0.3 } })), Pd = S.policy(Ch, "salt"), card = (X, c) => SIZES.map((q) => S.cardQuote(X, "salt", c, q));
  const by = pricingFromBook(bookOf(held), new Date(DAY + "T04:00:00Z")).byProduct, by0 = pricingFromBook(bookOf({ "ZZ8-BB": { salt: 0.3 } }), new Date(DAY + "T04:00:00Z")).byProduct;
  const dA = S.driftOf(Ch, "salt", "ZZ8-AA"), others = Object.keys(by0.salt.cards).filter((c) => c !== "ZZ8-AA" && c !== "ZZ8-CC");
  ok(["ZZ8-AA", "ZZ8-CC"].every((c) => J(card(Ch, c)) === J(SIZES.map((q) => E.quoteAt(q, K, Pd, held[c].salt)))) && dA.d === -0.55 && dA.hand === -0.55 && dA.tier === "rm100" && !("tier" in S.driftOf(Ch, "salt", "ZZ8-BB"))
    && by.salt.lift["ZZ8-AA"] === "rm100" && by.salt.lift["ZZ8-CC"] === "rm150" && by.salt.lift["ZZ8-BB"] === 0.3 && !by.salt.align["ZZ8-AA"] && !!by0.salt.align["ZZ8-AA"] && !!by.salt.align["ZZ8-BB"]
    && others.length > 20 && others.every((c) => J(by.salt.cards[c]) === J(by0.salt.cards[c])) && J(card(Ch, "ZZ8-BB")) === J(card(Cn, "ZZ8-BB")),
    "T8 a customer placed on a tier is quoted it at every size and reads as its %, Align leaves them alone, and " + others.length + " others' cards are what they were: " + J([dA.d, dA.tier, by.salt.lift["ZZ8-AA"], by.salt.lift["ZZ8-BB"], card(Ch, "ZZ8-AA")]));

  /* ---- T9 ---- */
  const pricing = { sizes: null, byProduct: by }, bk = bookOf(held), offB = O.cardAt(pricing, "ZZ8-AA", "salt", 3.25), list = PL.priceList("ZZ8-AA", bk, pricing, new Date(DAY + "T04:00:00Z")), sp = list.products.find((x) => x.product === "salt");
  const Kx = E.costStack(by.salt.inputs.cost), Px = by.salt.inputs.policy, soft110 = Object.assign({}, Px, { dynamic: { f: 0.916667 } });
  const lapsed = (mark, policy = Px) => O.winBackOf({ byProduct: { salt: Object.assign({}, by.salt, { inputs: { cost: by.salt.inputs.cost, policy }, lift: Object.assign({}, by.salt.lift, { "ZZ8-AA": mark }), habits: { "ZZ8-AA": { state: "lapsed", since: 30, gap: 5 } } }) } }, "ZZ8-AA", 6.25);
  const wb = lapsed("rm100"), wbS = lapsed("rm100", soft110), wbL = lapsed("rm90"), wbP = lapsed(0.3), wbU = lapsed("rm130");
  ok(offB.card === E.quoteAt(3.25, Kx, Px, "rm100") && offB.card < E.quoteAt(3.25, Kx, Px, 0) && !!sp && J((sp.grid || {}).p) === J(E.quoteGrid(Kx, Px, "rm100").p) && sp.sizes.every((r) => r.price === E.quoteAt(r.q, Kx, Px, "rm100"))
    && !/rm1?[0-9]0|loyal|supplier|friends|regular|expat|associate|tier|lot|over|-0\.55/i.test(J(list)) && J(Object.keys(sp.sizes[0]).sort()) === J(Object.keys(PL.priceList("ZZ8-BB", bk, pricing, new Date(DAY + "T04:00:00Z")).products.find((x) => x.product === "salt").sizes[0]).sort())
    && !!wb && wb.now === 485 && wb.price === 450 && wb.rm === 35 && wb.from === -0.55 && wb.to === -0.9 && !!wbU && wbU.now === 630 && wbU.price === 580 && J(wbS) === J(wb) && wbL === null && !!wbP && !("rm" in wbP),
    "T9 the card off the board and the Counter's sealed list read the tier's price and name no tier, and the win-back is the tier under theirs , none under the lowest: " + J([offB, sp && Object.keys(sp), wb, wbS, wbL, wbP, wbU]));

  /* ---- T10 ---- */
  const salt = Object.assign({}, by.salt, { inputs: { cost: by.salt.inputs.cost, policy: soft110 } });
  const book = { version: "v1", ready: true, sales: [], purchases: [], loans: [], state: { PRODUCTS: { salt: { name: "Salt" }, oil: { name: "Oil" } }, roster: ["ZZ8-AA", "ZZ8-BB"], TIER_OF: held, partners: [], associates: [], PROD_OPENING: { salt: { qty: 0, costPerKg: null }, oil: { qty: 0, costPerKg: null } }, PEOPLE: { departed: [] } },
    pricing: { byProduct: { salt, oil: by.oil } } };
  const cat = MI.makerInputCatalog(book), mine = (cat.driftCards || []).find((x) => x.code === "ZZ8-AA" && x.product === "salt"), theirs = (cat.driftCards || []).find((x) => x.code === "ZZ8-BB" && x.product === "salt");
  const pv = MI.makerDriftPreview(book, "ZZ8-AA", "salt", 0), five = (pv.rows || []).find((r) => r.q === 6.25);
  ok(!!mine && mine.held && mine.value === -0.55 && mine.tier === "rm100" && mine.current === -0.55 && !!theirs && theirs.value === 0.3 && !("tier" in theirs) && pv.held === -0.55 && !!five && five.now === E.quoteAt(6.25, Kx, soft110, "rm100") && five.now !== E.quoteAt(6.25, Kx, soft110, -0.55),
    "T10 Salt Admin's card carries their % and the tier, and its preview's price now is the tier's own, the guard in it: " + J([cat.error, mine, theirs, pv.error, pv.held, five]));

  /* ---- T11 ---- */
  const A = await import("../engine/apply.mjs"), F = await import("../tools/fold.mjs"), { nextRid } = await import("../tools/rid.mjs"), { sortBook } = await import("../tools/sort-ledger.mjs");
  const stamp = "2026-12-22T06:00:00.000Z", draft = (p, v, mode) => DR.draftRow(mode === "addid" ? { at: stamp, payload: { mode, code: "ZZ7-NW", kind: "customer", parent: null, tiers: { [p]: v }, unit: "band" } } : { at: stamp, payload: { mode: "tierset", tiers: { "ZZ8-AA": { [p]: v } }, unit: "band" } }, { ...book, pricing: { byProduct: by } });
  const yes = draft("salt", "rm100"), gold = draft("salt", "gold"), onOil = draft("oil", "rm100"), start = draft("salt", "rm130", "addid"), startBad = draft("oil", "rm130", "addid");
  const item = (p, v) => ({ id: stamp, collection: "tierset", row: { tiers: { "ZZ8-AA": { [p]: v } }, unit: "band" }, entry: { at: stamp, payload: {} } }), one1 = (x) => ({ ok: true, count: 1, approved: [x] });
  const plan = (x) => F.plan(bookOf({}), one1(x), null), done = A.applyBatch(bookOf({}), one1(item("salt", "rm100")), { version: "v0", date: "22 Dec 2026", title: "T", notes: [], rows: { [stamp]: { note: "n", what: "w" } }, stockNote: "s" }, Object.assign(Object.create(F.planCtx), { nextRid, sortBook }));
  ok(!yes.skip && J(yes.row.tiers) === J({ "ZZ8-AA": { salt: "rm100" } }) && /is not a % from/.test(gold.skip || "") && /is not held per customer/.test(onOil.skip || "") && !start.skip && J(start.row.tiers) === J({ salt: "rm130" }) && !!startBad.skip
    && plan(item("salt", "rm100")).refused.length === 0 && plan(item("salt", "gold")).refused.length === 1 && plan(item("oil", "rm100")).refused.length === 1 && done.ok && done.book.TIER_OF["ZZ8-AA"].salt === "rm100",
    "T11 the drafter and the fold take a tier on salt, refuse one on oil and a word that is none, and the book holds the key: " + J([yes.skip, gold.skip, onOil.skip, start.skip, startBad.skip, done.problems, (done.book || {}).TIER_OF && done.book.TIER_OF["ZZ8-AA"]]));

  /* ---- T12 ---- */
  /* a lot at that rate through and through: what the goods cost (eff, effEx) moves with it, as the stack does, and so do the unsold lots */
  const costs = [36, 60, 65, 75].map((landed) => Object.assign({}, K, { landed, latest: landed, eff: landed, effEx: landed, floorEx: landed, floorCost: { rate: landed } })), move12 = [];
  for (const k of T.list.map((t) => t.k)) for (const [rm, X] of [[110, K], [130, K], [120, costs[0]], [120, costs[1]], [110, costs[0]]]) SIZES.forEach((q) => { if (E.quoteAt(q, X, onDay(rm), k) !== E.quoteAt(q, K, onDay(120), k)) move12.push([k, rm, X.landed, q]); });
  /* over 60 one thing moves one: no tier is sold under what the goods cost, so the largest sizes of the lowest rise, and only there */
  const rise = (X) => T.list.flatMap((t) => SIZES.filter((q) => E.quoteAt(q, X, onDay(120), t.k) !== E.quoteAt(q, K, onDay(120), t.k)).map((q) => [t.k, q, E.quoteAt(q, K, onDay(120), t.k), E.quoteAt(q, X, onDay(120), t.k)])), up65 = rise(costs[2]), up75 = rise(costs[3]);
  ok(up65.length > 0 && J(up65.find((r) => r[0] === "rm90" && r[1] === 12.5)) === J(["rm90", 12.5, 755, 820]) && up65.concat(up75).every((r) => r[3] > r[2] && r[1] > 1) && up65.every((r) => r[0] === "rm90")
    && [60, 65, 75].every((c, i) => T.list.every((t) => SIZES.every((q) => E.quoteAt(q, costs[i + 1], onDay(120), t.k) >= E.costTotal(q, costs[i + 1], onDay(120))))),
    "T12 where a unit costs over 60 no tier is sold under it: at 65 90 alone rises, from 755 to 820 at 12.5 units, and no 1 unit price moves: " + J([up65, up75.length]));
  ok(move12.length === 0 && E.quoteAt(1, K, onDay(110), 0.3) !== E.quoteAt(1, K, onDay(130), 0.3), "T12 a tier is held at every size on a day at 110, 120 or 130 and on a lot at 36 or 60, where a % moves with the day: " + J(move12.slice(0, 4)));

  /* ---- T13 ---- */
  const low = (q, k, X) => E.tierLow(q, X, onDay(120), k), at36 = costs[0], at60 = costs[1], at75 = costs[3];
  ok(J(his.q.map((q) => low(q, "rm130", at36))) === J([65, 105, 155, 195, 240, 270, 335, 405, 480, 785]) && low(1, "rm130", Object.assign({}, at36, { floorCost: { rate: 40 } })) === 110
    && SIZES.every((q) => T.list.every((t) => low(q, t.k, at60) <= E.quoteAt(q, at60, onDay(120), t.k) && low(q, t.k, at75) <= E.quoteAt(q, at75, onDay(120), t.k) && (q > 6.25 || low(q, t.k, at75) === E.quoteAt(q, at75, onDay(120), t.k)) && low(q, t.k, at36) >= Math.min(E.floorTotal(q, at36, onDay(120)), E.quoteAt(q, at36, onDay(120), t.k))))
    && low(12.5, "rm90", Object.assign({}, at36, { floorCost: { rate: 5 } })) === Math.ceil(E.floorTotal(12.5, at36, onDay(120)) / 5) * 5
    && E.floorTotal(12.5, Object.assign({}, at36, { floorEx: 50 }), onDay(120)) > E.costTotal(12.5, at36, onDay(120)) && low(12.5, "rm90", Object.assign({}, at36, { floorEx: 50, floorCost: { rate: 5 } })) === Math.ceil(E.floorTotal(12.5, Object.assign({}, at36, { floorEx: 50 }), onDay(120)) / 5) * 5 && low(1, 0.3, at36) === null && low(0, "rm130", at36) === null
    && E.tierLot(at36) === 36 && E.tierLot({ landed: 41 }) === 41,
    "T13 how low he can go is the tier less what a lot is under 60, never over the price held and never under the Floor, and a % has none: " + J([his.q.map((q) => low(q, "rm130", at36)), low(1, "rm130", at75), low(12.5, "rm90", Object.assign({}, at36, { floorCost: { rate: 5 } }))]));

  /* ---- T14 ---- */
  const near = (q, goods) => E.tierNear(R, E.tierLevel(R, q, goods)).k, lv = (q, goods) => +E.tierLevel(R, q, goods).toFixed(2);
  ok(J([lv(1, 130), lv(2.5, 260), lv(12.5, 840), lv(3.5, 345), lv(0.25, 35), lv(25, 2000)]) === J([130, 113.45, 100.8, 115.8, 120, 120]) && J([near(1, 130), near(2.5, 260), near(12.5, 840), near(1, 60), near(1, 400), near(1, 105), near(1, 104), near(1, 145)]) === J(["rm130", "rm110", "rm100", "rm90", "rm150", "rm110", "rm100", "rm150"]),
    "T14 an order reads as its 1 unit price on the size card and lands on the tier nearest it, a half going up and the ends taking what is past them: " + J([lv(2.5, 260), lv(12.5, 840), lv(3.5, 345), near(1, 105), near(1, 145)]));

  /* ---- T15 ---- */
  const H = await import("../engine/held.mjs"), soft = { pricing: { byProduct: Object.assign({}, by, { salt }) } }, band = (q, c) => H.bandFor(soft, "salt", q, c), own = (q) => E.quoteAt(q, Kx, soft110, "rm150");
  ok(own(1) > band(1).ceiling && band(1, "ZZ8-CC").ceiling === own(1) && band(1, "ZZ8-CC").low === band(1).low && J(band(1, "ZZ8-CC-R")) === J(band(1, "ZZ8-CC")) && ["ZZ8-AA", "ZZ8-BB", "ZZ8-NO", null].every((c) => J(band(1, c)) === J(band(1))) && SIZES.every((q) => band(q, "ZZ8-CC").ceiling >= own(q)),
    "T15 on a day at 110 the band reaches a tier customer's own 150 and stands as it was for the rest: " + J([band(1), band(1, "ZZ8-CC"), own(1)]));

  /* ---- T16 ---- */
  const week = (mark) => { const b = bookOf({ "ZZ8-AA": { salt: mark } }); for (const c of b.purchases.filter((x) => (x.product || "salt") === "salt" && !x.cancelled).slice(-1)) Object.assign(c, { date: "2026-12-19", receivedOn: "2026-12-19" });
    ["2026-12-04", "2026-12-17", "2026-12-20", "2026-12-21"].forEach((date, i) => b.sales.push({ rid: "zw" + i, customer: "ZZ8-AA", qty: 1, total: 100, cash: 100, deliveredQty: 1, delivery: 0, date }));
    return ctxOf(b); };
  const Wt = week("rm100"), Wp = week(-0.55), none16 = week("rm100"); none16.B = Object.assign({}, none16.B, { sales: none16.B.sales.filter((x) => x.customer !== "ZZ8-AA" || x.rid === "zZZ8-AA") });
  const add = (X) => S.marketScore(X, "salt").added, wT = S.sizeWarn(Wt, "salt", "ZZ8-AA"), wP = S.sizeWarn(Wp, "salt", "ZZ8-AA"), KW = S.cost(Wt, "salt"), PW = S.policy(Wt, "salt", true);
  ok(add(Wt) === add(none16) && add(Wp) !== add(none16), "T16 the day's scale is counted as adding nothing to an order on a tier, as it does to one on a %: " + J([add(Wt), add(none16), add(Wp)]));
  ok(!!wT && wT.perUnit === +(E.quoteAt(1, KW, PW, "rm100") - E.costTotal(1, KW, PW)).toFixed(2) && !!wT.bigger && wT.bigger.perUnit === +((E.quoteAt(wT.bigger.q, KW, PW, "rm100") - E.costTotal(wT.bigger.q, KW, PW)) / wT.bigger.q).toFixed(2)
    && wT.tenOff === null && !!wP && !!wP.tenOff, "T16 a tier customer's size warning is struck on the tier's prices and says nothing of 10% off, where one on a % is told both: " + J([wT, wP]));
}
