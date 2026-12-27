/* test/median-dynamic.mjs: THE DYNAMIC MEDIAN (rule S3b, "Demand from +20%"; docs/median-dynamic-question.md),
   in place of a fixed 125. Each day, read off the book as it stood when the day began, 1 unit is the base (the 28-day
   lot blend, his 10/60/30 by rank, over 700, times 125) plus demand (the 14-day pace against the 56-day, nought to 1.2, 15 at 1.6) and
   stock (the day's cover against its usual, the median of the 56 days before: nought at half or more, 15 at a quarter or less). f, that price
   over 125, scales the whole band; the Floor and a partner's schedule never read it. At once, with no step and no stand-down.
   The fixture test/fixtures/book-1213-salt.json is ledger/book.json as exported on 13 Dec 2026 (commit 275769ed), salt alone, free text dropped at
   every depth, made by a scratch script: `git show 275769ed:ledger/book.json`, keep the keys inputsFromBook reads, keep the rows whose product is
   salt, drop note, why, raw, notes, memo, comment, text and reason, write one row a line. Codes only, no name. CI's clone is shallow, so the
   section reads the file, never git.
   D1. The fixture's 13 Dec: 12 lots, blend 693.75, base 123.88, freight out; a lot landing on t-28 is in, one on t out, one received later
       than dated counts on its received day.
   D2. No lot in 28 days: base 125 and the reason says so. One lot and two: an empty band's weight is shared.
   D3. Demand: 1.00 and 1.20 give nought, 1.40 gives 7.50, 1.60 and 2.00 give 15, no ratio nought, under 1 never below nought; the fixture 7.57.
   D4. Stock: over usual 0.5 nought, 0.375 gives 7.50, 0.25 and 0.1 give 15; the usual 0.55 on the fixture, cover 0.2, 8.18; past the forecast or
       unmeasured nought.
   D5. The fixture's day: 1 unit 139.64, f 1.11712, quoted 75, 140, 540 and 1,115; the plain policy quotes 70, 125, 485 and 1,000.
   D6. The whole band scales: the Ceiling, the low curve and his 70 point; a +30% and a -50% customer keep their place; the rate never rises.
   D7. A partner's total and the Floor are the same at f 0.9, 1 and 1.2.
   D8. His switch off: both adders nought, the base still the blend, the reason says off.
   D9. The day before since is the walk and the test's week; on since the policy carries dynamic, no market and no test, testReading counts no
       day from since and suggestOf's evidence takes the test's size again from it.
   D10. At once: 13 Dec 139.64, 14 Dec 133.92, no step between.
   D11. Cost: a day's reading reads 57 covers, the next day one more, 50 policies none; ruleFor hands withPoints one point a size, the newest.
   D12. medianAt on the snapshot is the scaled Median, and listStamp writes it as medRM.
   D13. marketHeat reads tight, soft and neutral off the same supply steps.
   D14. marketReplay replays the walk before since and each day's reading from it.
   D15. The 90-day reading reads a sale from since at scale 1 (what it paid over its day's f), its profit-best on his 5 steps and its margin at
        today's scale; before since a sale is read as paid.
   D16. The suggested % lift places a past sale on its own day's band, so a customer who paid each day's Median paid nothing over.
   D17. The scorecard's lift on a dynamic day is what each sale's day's scale added over scale 1.
   One mutation or more a check: test/median-dynamic.mutations.json. */
import { readFileSync } from "node:fs";
export async function run({ ok }) {
  const E = (await import("../engine/pricing.mjs")).default;
  const S = (await import("../engine/snapshot.mjs")).default;
  const P = (await import("../engine/position.mjs")).default;
  const RULES = (await import("../engine/rules.mjs")).default;
  const { inputsFromBook } = await import("../engine/book-inputs.mjs");
  const DR = await import("../src/drafter.js");
  const J = JSON.stringify;
  const FX = JSON.parse(readFileSync(new URL("./fixtures/book-1213-salt.json", import.meta.url), "utf8"));
  /* the rule with the dynamic Median from `since` (the ship day stands in the rule; a check moves it to the day it reads) */
  /* the limit (the rule's dynamic.limit, test/median-limit.mjs) is taken out, so D1 to D17 hold the unlimited rule whatever day the limit starts */
  const rulesAt = (since) => { const R = JSON.parse(J(RULES)); R.TIER_RULE.salt.dynamic.since = since; delete R.TIER_RULE.salt.dynamic.limit; return R; };
  /* a context as the snapshot builds one, its memo counting the computations by the key's first word (R2 (d): the memo is an object the engine
     reads and writes by key, so a key written is a computation; the compiled engine reads it whole, so what is only read is not counted) */
  const ctxOf = (book, day, R, tally) => {
    const B = inputsFromBook(book), word = (k) => String(k).split("|")[0];
    const memo = new Proxy(Object.create(null), {
      set: (t, k, v) => { if (tally) tally.runs[word(k)] = (tally.runs[word(k)] || 0) + 1; t[k] = v; return true; } });
    const C0 = { B, R, today: new Date(day + "T00:00:00Z"), over: null, memo, W: { buyUnits: 0, selfUse: 0, wavgBuy: 0, stockCost: null } };
    return Object.assign({}, C0, { W: P.walk(S.posInputs(C0, "salt")) });
  };
  const lot = (rid, date, total, extra) => Object.assign({ rid, date, receivedOn: date, qty: 12.5, total, supplier: "SUP" }, extra || {});
  const bk = (purchases, sales, extra) => Object.assign({ sales: sales || [], purchases: purchases || [], PROD_OPENING: { salt: { qty: 0, costPerKg: 56 } }, STATED_STOCK: 0,
    COUNTS: [], selfUseLog: [], QUOTES: {}, COST_RULE: { salt: { kind: "latestCogs" } }, customerRefunds: [], roster: [], partners: [], TIER_OF: {}, PROD_ORDER: ["salt"],
    loans: [], MARKET: { salt: {} } }, extra || {});
  const R13 = rulesAt("2026-12-13"), D = R13.TIER_RULE.salt.dynamic;
  const C13 = ctxOf(FX, "2026-12-13", R13), d13 = S.dynamicOf(C13, "salt", "2026-12-13");

  /* D1. THE BLEND: THE LOTS OF THE 28 DAYS BEFORE, BY RANK, FREIGHT OUT */
  const edge = bk([lot("pa", "2026-11-22", 700, { freight: 50 }), lot("pb", "2026-12-20", 500), lot("pc", "2026-11-10", 600, { receivedOn: "2026-11-30" }),
    lot("pd", "2026-11-21", 400), lot("pe", "2026-12-05", 450, { receivedOn: "2026-12-20" })]);
  const eb = S.lotBlend(ctxOf(edge, "2026-12-20", rulesAt("2026-12-01")), "salt", "2026-12-20");
  ok(d13.n === 12 && d13.blend === 693.75 && d13.base === 123.88 && J(eb.lots) === '["pc","pa"]' && Math.abs(eb.blend - 675) < 1e-9,
    "13 Dec blends 12 lots to 693.75, a base of 123.88; a lot landing 28 days before is in, one landing on the day out, one received later than dated in on its received day, its freight left out (675): " + J({ n: d13.n, blend: d13.blend, base: d13.base, lots: eb.lots, eb: eb.blend }));

  /* D2. NO LOT, ONE LOT, TWO LOTS */
  const none = S.dynamicOf(ctxOf(bk([lot("pz", "2026-10-01", 700)]), "2026-12-20", rulesAt("2026-12-01")), "salt", "2026-12-20");
  const one = S.lotBlend(ctxOf(bk([lot("pa", "2026-12-01", 700)]), "2026-12-20", rulesAt("2026-12-01")), "salt", "2026-12-20");
  const noneWhy = S.dynamicWhy({ dynamic: none });
  ok(none.n === 0 && none.blend === null && none.base === 125 && none.one === 125 && none.f === 1 && /no lot in 28 days/.test(noneWhy) && one.n === 1 && Math.abs(one.blend - 700) < 1e-9,
    "with no lot in 28 days the base is 125 and the reason says so; one lot blends to its own 700, the empty bands' weight shared (two lots: D1's 675): " + J({ none: [none.n, none.blend, none.base, none.one, none.f], noneWhy, one: one.blend }));

  /* D3. DEMAND FROM +20% */
  const ramp = (v, A) => +S.rampRM(v, A).toFixed(2);
  const dem = [1, 1.2, 1.4, 1.6, 2, null, 0.8].map((v) => ramp(v, D.demand));
  ok(J(dem) === "[0,0,7.5,15,15,0,0]" && d13.pace === 1.4019 && d13.demand === 7.57,
    "demand is nought to 1.2, 7.50 at 1.4, 15 from 1.6, nought with no ratio and never below nought; the fixture's pace 1.4019 adds 7.57: " + J({ dem, pace: d13.pace, demand: d13.demand }));

  /* D4. STOCK AGAINST ITS USUAL */
  const stk = [0.6, 0.5, 0.375, 0.25, 0.1].map((v) => ramp(v, D.stock));
  /* past the forecast: a thousand units on the shelf and a unit a day sold */
  const slow = [];for (let i = 0; i < 60; i++) slow.push({ rid: "s" + i, customer: "CZ9-XY", date: new Date(Date.parse("2026-10-21T00:00:00Z") + i * 864e5).toISOString().slice(0, 10), qty: 1, total: 125, cash: 125, deliveredQty: 1, deliveredOn: null });
  const far = bk([lot("pa", "2026-12-01", 700)], slow, { PROD_OPENING: { salt: { qty: 1000, costPerKg: 56 } } });
  const farD = S.dynamicOf(ctxOf(far, "2026-12-20", rulesAt("2026-12-01")), "salt", "2026-12-20");
  const bare = S.dynamicOf(ctxOf(bk([lot("pa", "2026-12-01", 700)]), "2026-12-20", rulesAt("2026-12-01")), "salt", "2026-12-20");
  ok(J(stk) === "[0,0,7.5,15,15]" && d13.cover === 0.2 && d13.usual === 0.55 && d13.stock === 8.18 && farD.long === true && farD.stock === 0 && bare.cover === null && bare.stock === 0 && bare.demand === 0,
    "stock is nought at half its usual or more, 7.50 at 0.375, 15 from a quarter; the fixture's 0.2 days against a usual of 0.55 adds 8.18; past the forecast and with no demand measured it adds nothing: " + J({ stk, cover: d13.cover, usual: d13.usual, stock: d13.stock, far: [farD.long, farD.stock], bare: [bare.cover, bare.stock, bare.demand] }));

  /* D5. THE FIXTURE'S DAY */
  const K13 = S.cost(C13, "salt"), P13 = S.policy(C13, "salt"), Pplain = S.policy(C13, "salt", true);
  const QS = [0.5, 1, 5, 12.5], q13 = QS.map((q) => E.quoteAt(q, K13, P13, 0)), qPlain = QS.map((q) => E.quoteAt(q, K13, Pplain, 0));
  ok(d13.one === 139.64 && d13.f === 1.11712 && P13.dynamic && P13.dynamic.f === 1.11712 && J(q13) === "[75,140,540,1115]" && J(qPlain) === "[70,125,485,1000]",
    "13 Dec reads 1 unit at 139.64, f 1.11712, and quotes 75, 140, 540 and 1,115 at half a unit, 1, 5 and 12.5; the plain policy quotes the Hold's 70, 125, 485 and 1,000: " + J({ one: d13.one, f: d13.f, q13, qPlain }));

  /* D6. THE WHOLE BAND SCALES */
  const f = d13.f, R = P13.tierRule, row = (q, Pp, d) => E.driftAt(q, K13, Pp, d);
  const sizes = [1, 5, 12.5];
  const ceilOk = sizes.every((q) => Math.abs(row(q, P13, 0).ceiling - E.bandCeiling(q, R) * f) <= 5.001 && row(q, P13, 0).ceiling > row(q, Pplain, 0).ceiling);
  const lowOk = sizes.every((q) => Math.abs(row(q, P13, -1).p - row(q, Pplain, -1).p * f) <= 5.001 + row(q, Pplain, -1).p * 0.001 && row(q, P13, -1).p > row(q, Pplain, -1).p);
  const place = (q, Pp, d) => { const w = row(q, Pp, d); return E.bandPct(w.p, w.low, w.set, w.ceiling); };
  const places = [0.3, -0.5].map((d) => [12.5, 5].map((q) => [+place(q, Pplain, d).toFixed(3), +place(q, P13, d).toFixed(3)]));
  const keep = places.every((r) => r.every((x) => Math.abs(x[0] - x[1]) < 0.03));
  const walkQ = [0.5, 1, 2, 3, 5, 7.5, 10, 12.5, 25, 50, 100], rates = walkQ.map((q) => E.quoteAt(q, K13, P13, 0) / q);
  const falls = rates.every((r, i) => i === 0 || r <= rates[i - 1] + 5 / walkQ[i] + 1e-9);   /* a total is taken down to 5, so past the curve's last bend the rate may creep up to its unrounded figure */
  ok(ceilOk && lowOk && keep && falls && q13[0] === 75,
    "at f 1.11712 the Ceiling and the low curve are scaled with the Median, his 70 point reads 75, a +30% and a -50% customer keep their place on the band, and the rate a unit never rises with size past the 5 an order its rounding gives back: " + J({ ceilOk, lowOk, places, rates: rates.map((r) => +r.toFixed(2)) }));

  /* D7. THE FLOOR AND A PARTNER NEVER READ IT */
  const Pf = (x) => Object.assign({}, P13, { dynamic: Object.assign({}, P13.dynamic, { f: x }) });
  const fl = (x) => [0.5, 1, 2, 5, 12.5, 25].map((q) => [E.floorTotal(q, K13, Pf(x)), E.quoteAt(q, K13, Pf(x), "partner")]);
  ok(J(fl(0.9)) === J(fl(1)) && J(fl(1.2)) === J(fl(1)) && J(fl(1)) === J([0.5, 1, 2, 5, 12.5, 25].map((q) => [E.floorTotal(q, K13, Pplain), E.quoteAt(q, K13, Pplain, "partner")])),
    "the Floor and a partner's total at every size are the same at f 0.9, 1 and 1.2, and as on the plain policy: " + J(fl(1)));

  /* D8. HIS SWITCH */
  const offBook = Object.assign({}, FX, { MARKET: { salt: Object.assign({}, FX.MARKET.salt, { switch: [{ on: false, from: "2026-12-01" }] }) } });
  const off = S.dynamicOf(ctxOf(offBook, "2026-12-13", R13), "salt", "2026-12-13"), offWhy = S.dynamicWhy({ dynamic: off });
  ok(off.on === false && off.demand === 0 && off.stock === 0 && off.base === 123.88 && off.one === 123.88 && off.f === 0.99104 && /^Switched off/.test(offWhy),
    "switched off, demand and stock add nothing, the base still follows the lots (123.88, f 0.99104), and the reason says off: " + J({ on: off.on, demand: off.demand, stock: off.stock, one: off.one, f: off.f, offWhy }));

  /* D9. SINCE: THE WALK AND THE TEST BEFORE IT, NEITHER FROM IT */
  const C12 = ctxOf(FX, "2026-12-12", R13), m12 = S.marketOf(C12, "salt"), t12 = S.testOf(C12, "salt"), P12 = S.policy(C12, "salt");
  const m13 = S.marketOf(C13, "salt");
  const days = (since) => { const x = S.testReading(ctxOf(FX, "2026-12-20", rulesAt(since)), "salt"); return x.up.days + x.down.days; };
  const sug = (since) => { const g = S.suggestOf(ctxOf(FX, "2026-12-13", rulesAt(since)), "salt", "CB8-SEG"); return [g.pct, g.paidOver]; };
  const before = Array.isArray(m12.log) && !m12.dynamic && t12 && t12.week === 4 && "market" in P12 && "test" in P12 && !("dynamic" in P12);
  const from = !Array.isArray(m13.log) && m13.dynamic && m13.k === 0 && S.testOf(C13, "salt") === null && !("market" in P13) && !("test" in P13) && "dynamic" in P13;
  ok(before && from && days("2026-12-13") === 27 && days("2026-12-18") === 32 && S.testEnd(C13, "salt") === "2026-12-13" && J(sug("2026-11-20")) === "[-0.25,0]" && J(sug("2026-12-18")) === "[-0.05,0.0579]",
    "the day before since is the walk and the test's week 4; from since the policy carries the reading and neither the move nor the test, the test counts 27 days from 16 Nov to since (32 to 18 Dec), and the evidence takes 1-unit sales again from since (from 20 Nov: -25%, nothing paid over on each sale's own day; to 18 Dec: -5%, 5.79% over): " + J({ before, from, days: [days("2026-12-13"), days("2026-12-18")], sug: [sug("2026-11-20"), sug("2026-12-18")] }));

  /* D10. AT ONCE */
  const d14 = S.dynamicOf(ctxOf(FX, "2026-12-14", R13), "salt", "2026-12-14");
  ok(d14.one === 133.92 && d14.demand === 6.71 && d14.stock === 3.33 && d14.base === 123.88 && d13.one - d14.one > 5,
    "13 Dec reads 139.64 and 14 Dec 133.92 (base 123.88, demand 6.71, stock 3.33), 5.72 apart with no step between: " + J({ d14: [d14.base, d14.demand, d14.stock, d14.one] }));

  /* D11. WHAT A DAY COSTS */
  const tl = { runs: {} }, Ct = ctxOf(FX, "2026-12-13", R13, tl), ran = (k) => tl.runs[k] || 0;
  S.dynamicOf(Ct, "salt", "2026-12-13");
  const first = [ran("cover"), ran("dyn")];
  S.dynamicOf(Ct, "salt", "2026-12-14");
  const second = [ran("cover"), ran("dyn")];
  for (let i = 0; i < 50; i++) S.policy(Ct, "salt");
  const policies = [ran("cover"), ran("dyn")];
  const anchors = [{ q: 0.5, x: 2.4, price: 72, from: "2026-12-05", at: "2026-12-05T01:00:00Z" }, { q: 1, x: 2.6, price: 130, from: "2026-12-01", at: "2026-12-01T01:00:00Z" },
    { q: 0.5, x: 2.333333, price: 70, from: "2026-11-28", at: "2026-11-28T01:00:00Z" }];
  const rf = S.ruleFor(ctxOf(bk([], [], { MARKET: { salt: { anchors } } }), "2026-12-13", R13), "salt"), points = rf.points.filter((x) => x[0] <= 1);
  ok(J(first) === "[57,1]" && J(second) === "[58,2]" && J(policies) === "[58,2]" && J(points) === "[[0.5,2.4,72],[1,2.6,130]]",
    "a day's reading works 57 covers out, the next day one more, 50 policies none; the rule has one point a size, the newest (72 at half a unit over his older 70): " + J({ first, second, policies, points }));

  /* D12. THE STAMPED MEDIAN */
  const pr = S.pricing(inputsFromBook(FX), R13, new Date("2026-12-13T00:00:00Z"));
  const med = [0.5, 1, 5, 12.5].map((q) => E.medianAt({ byProduct: pr }, "salt", q));
  const stamped = DR.listStamp({ customer: "CZ9-XY", product: "salt", qty: 1, date: "2026-12-13", total: 140 },
    { pricing: { byProduct: pr }, state: { REWARD: { stated: { salt: { associate: { times: 1, since: "2026-01-01" } } } } } });
  ok(J(med) === J(q13) && stamped.medRM === 140 && stamped.medQty === 1,
    "medianAt on the day's snapshot is the scaled Median (75, 140, 540 and 1,115) and a new sale is stamped medRM 140: " + J({ med, medRM: stamped.medRM }));

  /* D14. THE REPLAY: the walk's before since, the day's reading from it */
  const rp13 = S.marketReplay(C13, "salt", 1), rp12 = S.marketReplay(C12, "salt", 1), last = rp13 && rp13[rp13.length - 1];
  ok(last && last.day === "2026-12-13" && last.one === 139.64 && last.quote === 140 && rp13.every((e) => typeof e.one === "number") && rp12 && rp12.every((e) => !("one" in e)),
    "from since the replay reads each past day's 1 unit (13 Dec 139.64, quoted 140); the day before, it is the walk's: " + J({ last, before: rp12 && rp12[rp12.length - 1] }));

  /* D15 to D17: a book of three lots at 800 (f 1.14288 on 2 Dec, 1.26288 from 3 Dec once demand reads) and one buyer at 1 unit a day from 2 Dec,
     each sale first priced at its day's Median, the rule from 1 Dec; prices move no f (the pace and the cover read units), so two passes agree */
  const R01 = rulesAt("2026-12-01"), lots8 = [lot("pa", "2026-11-25", 800), lot("pb", "2026-11-26", 800), lot("pc", "2026-11-27", 800)];
  const dayN = (i) => new Date(Date.parse("2026-12-02T00:00:00Z") + i * 864e5).toISOString().slice(0, 10);
  const buys = (n, price, q) => { const s = [];for (let i = 0; i < n; i++) { const d = dayN(i), t = price(d, i); s.push({ rid: "s" + i, customer: "CZ9-XY", date: d, qty: q || 1, total: t, cash: t, deliveredQty: q || 1, deliveredOn: d, paidOn: d }); } return s; };
  const pass1 = (n, q) => { const C = ctxOf(bk(lots8, buys(n, () => 140, q)), "2026-12-20", R01), K = S.cost(C, "salt"), P0 = S.policy(C, "salt", true); return (d) => E.quoteAt(q || 1, K, S.policyOnDay(C, "salt", P0, d), 0); };
  const qA = pass1(12), bookA = bk(lots8, buys(12, (d) => qA(d))), CA = ctxOf(bookA, "2026-12-20", R01);
  /* D15. THE READING AT SCALE 1 */
  const rA = S.priceReading(CA, "salt", 90)[0];
  const qB = pass1(16), bookB = bk(lots8, buys(16, (d, i) => i < 5 ? qB(d) : Math.round(qB(d) * 1.25 / 5) * 5)), rB = S.priceReading(ctxOf(bookB, "2026-12-20", R01), "salt", 90)[0];
  const rP = S.priceReading(ctxOf(bookB, "2026-12-20", rulesAt("2026-12-25")), "salt", 90)[0];
  const rC = S.priceReading(ctxOf(bk(lots8, buys(12, (d) => Math.round(qA(d) * 1.25 / 5) * 5)), "2026-12-20", R01), "salt", 90)[0];
  const qH = pass1(12, 0.5), rH = S.priceReading(ctxOf(bk(lots8, buys(12, (d) => qH(d), 0.5)), "2026-12-20", R01), "salt", 90)[0];
  ok(rA.scaled === true && rA.usual === 126.69 && rA.best === 126.69 && rA.point === 125 && rA.median === 125 && rA.suggest === false
    && rB.usual === 158.37 && rB.best === 126.69 && rB.suggest === false && !("scaled" in rP) && !("point" in rP) && rP.usual === 200 && rP.best === 200
    && rC.best === 157.5 && rC.point === 160 && rC.suggest === true && rH.q === 0.5 && rH.best === 67.31 && rH.point === 65 && rH.median === 70 && rH.suggest === false,
    "the reading reads each sale from since at scale 1: a buyer who paid each day's Median (145 and 160) reads 126.69, its point 125, nothing to suggest; 11 of 16 at 200 (158.37 at scale 1) still read best 126.69 at today's scale of 1.263; a buyer at a quarter over reads 157.5 and is offered 160; at half a unit the Median paid reads 67.31 and offers no 65 under the 70 Median (Fable's re-check); with the rule not yet begun they read as paid: " + J({ rA, rB, rC, rH, rP }));
  /* D16. THE SUGGESTION ON EACH SALE'S OWN DAY */
  const sgA = S.suggestOf(CA, "salt", "CZ9-XY");
  ok(sgA && sgA.paidOver === 0 && sgA.pct === -0.3 && sgA.good === 0.3,
    "a buyer who paid each day's Median paid nothing over it, so the suggestion is their good record alone (-30%), not the scale read as a premium: " + J(sgA));
  /* D17. WHAT THE SCALE ADDED */
  const C08 = ctxOf(bookA, "2026-12-08", R01), K08 = S.cost(C08, "salt"), P08 = S.policy(C08, "salt", true), sc08 = S.marketScore(C08, "salt");
  const lift08 = bookA.sales.filter((x) => x.date >= "2026-12-01" && x.date < "2026-12-08").reduce((t, x) => t + E.quoteAt(1, K08, S.policyOnDay(C08, "salt", P08, x.date), 0) - E.quoteAt(1, K08, P08, 0), 0);
  ok(sc08 && sc08.added > 0 && Math.abs(sc08.added - lift08) < 0.005,
    "the scorecard's week on the dynamic Median adds what each sale's day's scale added over scale 1 (" + lift08 + "): " + J(sc08));

  /* D13. THE HEAT */
  const heat = (book, day) => S.marketHeat(ctxOf(book, day, R13), "salt");
  ok(heat(FX, "2026-12-13") === "tight" && heat(offBook, "2026-12-13") === "neutral" && heat(far, "2026-12-20") === "soft" && heat(FX, "2026-12-12") === "tight",
    "the heat reads off the supply steps on a dynamic day as on a walked one: tight at 0.2 days of cover, neutral switched off, soft past the forecast: " + J([heat(FX, "2026-12-13"), heat(offBook, "2026-12-13"), heat(far, "2026-12-20"), heat(FX, "2026-12-12")]));
  /* the Desk asks it of salt while another book is in view, so a cost it struck would stand in the render's cache as salt's own, on the other book's walk */
  const kept = {}, said = S.marketHeat(Object.assign(ctxOf(FX, "2026-12-13", R13), { memo: kept }), "salt"), left = Object.keys(kept).map((k) => k.split("|")[0]);
  ok(said === "tight" && left.includes("cover") && !left.includes("pxCost") && !left.includes("market") && S.marketOf(ctxOf(FX, "2026-12-13", R13), "salt").supply > 0,
    "and it strikes no cost to say so, though the day's entry carries the same step: what it leaves in the render's cache is the day's cover: " + J([said, [...new Set(left)]]));
}
