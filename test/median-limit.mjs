/* test/median-limit.mjs: THE MEDIAN'S LIMIT (demand, supply and any other factor move the dynamic Median price only so far either side of its
   centre), on the dynamic Median (test/median-dynamic.mjs holds that rule, with the limit taken out of its rules).
   From the rule's dynamic.limit.from, the centre is his newest typed point at 1 unit as of the day (the rule's 125 where he has typed none); the
   base is the centre times the 28-day blend over 700; base, demand and stock are summed to 2 places, taken to the nearest 5 and held within
   20 of the centre; f is that 1-unit price over the centre, so 1 unit quotes it and the band keeps its shape. The sum is limited, never a part.
   The engine (the pricing engine's dayLimit and dynCentre, the snapshot's dynamicOf, dynamicLimit, dynamicCentre, dynamicWhy):
   L1. dayLimit's arithmetic: the nearest 5, a half going up; held only where the nearest step is past an end.
   L2. The fixture's 13 Dec under the limit: on 125 it reads 140 (139.64 summed), on his 120 point 135 (134.68), quoted 75, 135,
       530 and 1,125; the policy carries the sum, the centre, both ends and the step.
   L3. The sum is limited, not a part: a base of 132 and 15 of demand read whole, 147 in all, 1 unit 140; a base alone past either end is
       held there (150 at 140, 85.71 at 100).
   L4. Inside the limit the sum is only rounded: 135 as summed stays, 121.20 reads 120.
   L5. The day before `from` reads as quoted with no limit, field for field; the limit starts on its day.
   L6. The centre follows his 1-unit point as of the day: none yet, a point, a later stamp the same day, a later day, one with no price, a later place;
       never a half-unit point; and on each day it is the centre the day's own rule gives (ruleFor and dynCentre).
   L7. Every 5 step from one end to the other quotes itself at 1 unit, on 120 and on 125.
   L8. Switched off the base alone is rounded and held; with no lot the base is the centre.
   L9. The reason in his words: held with adders, held with none, rounded with adders, rounded with none, the sum itself, switched off.
   L10. The replay reads each day's own 1 unit: a day before the limit as it was, a day of it the limited price, quoted.
   Where he reads it (the Desk's Median today, Salt Admin's Demand and stock, the catalogue, the laptop's extract, the drafter's card):
   L11. The Desk's card on a day of the limit: the scale line says both ends, the reason how the sum was held, and each day's row its sum and the
        1 unit it became, "held at" where an end held it; a day before the limit reads with no limit.
   L12. Salt Admin: the scale line with both ends, the foot's limit and the hint's centre; with no limit, the words of the unlimited rule.
   L13. The snapshot's market, Salt Admin's catalogue and the laptop's extract carry the centre and both ends on a day of the limit, none before it.
   L14. The drafter: a new point at 1 unit is the new centre and says both ends and what it quotes today, struck again on today's blend, demand and
        stock; another size says scale 1 on his centre; a snapshot with no parts says the ends alone; before the limit, the words of the unlimited rule.
   L16. THE LIMIT OF 10: from 22 Dec 2026 the same sum is held within 10 of
        the centre, and 21 Dec keeps the 20 it was quoted under, field for field; a point at 1 unit asked from 22 Dec says 10 either side.
   One mutation or more a check: test/median-limit.mutations.json. */
import { readFileSync } from "node:fs";
import { openMaster } from "../tools/payload.mjs";
import { frozenBook } from "./frozen.mjs";
import { richOwnerPage, enter } from "./maker-act.mjs";

const J = JSON.stringify;
const text = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");

export async function run({ ok, pageWork }) {
  const E = (await import("../engine/pricing.mjs")).default;
  const S = (await import("../engine/snapshot.mjs")).default;
  const P = (await import("../engine/position.mjs")).default;
  const RULES = (await import("../engine/rules.mjs")).default;
  const { inputsFromBook, pricingFromBook } = await import("../engine/book-inputs.mjs");
  const DR = await import("../src/drafter.js");
  const MI = await import("../src/maker-inputs.js");
  const FX = JSON.parse(readFileSync(new URL("./fixtures/book-1213-salt.json", import.meta.url), "utf8"));
  /* the rule with the dynamic Median from `since` and its limit from `from` (null: no limit) */
  const limitAt = (since, from) => { const R = JSON.parse(J(RULES)), D = R.TIER_RULE.salt.dynamic; D.since = since; if (from) D.limit.from = from; else delete D.limit; return R; };
  const ctxOf = (book, day, R) => {
    const C0 = { B: inputsFromBook(book), R, today: new Date(day + "T00:00:00Z"), over: null, memo: Object.create(null), W: { buyUnits: 0, selfUse: 0, wavgBuy: 0, stockCost: null } };
    return Object.assign({}, C0, { W: P.walk(S.posInputs(C0, "salt")) });
  };
  const lot = (rid, date, total) => ({ rid, date, receivedOn: date, qty: 12.5, total, supplier: "SUP" });
  const bk = (purchases, sales, extra) => Object.assign({ sales: sales || [], purchases: purchases || [], PROD_OPENING: { salt: { qty: 0, costPerKg: 56 } }, STATED_STOCK: 0,
    COUNTS: [], selfUseLog: [], QUOTES: {}, COST_RULE: { salt: { kind: "latestCogs" } }, customerRefunds: [], roster: [], partners: [], TIER_OF: {}, PROD_ORDER: ["salt"],
    loans: [], MARKET: { salt: {} } }, extra || {});
  const pt = (q, price, from, at) => Object.assign({ q, x: 3, from, at: at || from + "T04:00:00.000Z" }, price != null ? { price } : {});
  const LIM = RULES.TIER_RULE.salt.dynamic.limit;

  /* L1. THE ARITHMETIC */
  const dl = (centre, raw) => { const x = E.dayLimit({ rm: 20, round: 5 }, centre, raw); return [x.one, x.lo, x.hi, x.held]; };
  const arith = [[120, 147.43], [120, 141], [120, 142.5], [120, 132.43], [120, 132.5], [120, 117.7], [120, 97.2], [120, 98], [120, 97.49], [125, 147.6], [125, 139.64]].map((a) => dl(a[0], a[1]));
  const tens = E.dayLimit({ rm: 10, round: 10 }, 120, 134);
  ok(J(tens) === J({ one: 130, lo: 110, hi: 130, step: 10, held: null }) && LIM && LIM.rm === 20 && LIM.round === 5 && LIM.from === "2026-12-21" && LIM.from >= RULES.TIER_RULE.salt.dynamic.since
    && J(arith) === J([[140, 100, 140, "top"], [140, 100, 140, null], [140, 100, 140, "top"], [130, 100, 140, null], [135, 100, 140, null], [120, 100, 140, null], [100, 100, 140, "bottom"], [100, 100, 140, null], [100, 100, 140, "bottom"], [145, 105, 145, "top"], [140, 105, 145, null]]),
    "L1 the rule's limit is 20 on 5 steps from 21 Dec 2026, the day it shipped, and the day's 1 unit is the sum to the nearest 5, a half going up, held within 20 of the centre, held said only where the nearest step is past an end (141 rounds onto 140, 98 onto 100); a rule of 10 on 10 steps is read as written (134 reads 130 within 110 to 130): " + J({ LIM, arith, tens }));

  /* L2. THE FIXTURE'S DAY UNDER THE LIMIT */
  const R13 = limitAt("2026-12-13", "2026-12-13");
  const FX120 = Object.assign({}, FX, { MARKET: { salt: Object.assign({}, FX.MARKET.salt, { anchors: (FX.MARKET.salt.anchors || []).concat([pt(1, 120, "2026-12-10")]) }) } });
  const C125 = ctxOf(FX, "2026-12-13", R13), d125 = S.dynamicOf(C125, "salt", "2026-12-13");
  const C120 = ctxOf(FX120, "2026-12-13", R13), d120 = S.dynamicOf(C120, "salt", "2026-12-13"), m120 = S.marketOf(C120, "salt");
  const K120 = S.cost(C120, "salt"), P120 = S.policy(C120, "salt"), Pplain = S.policy(C120, "salt", true);
  const QS = [0.5, 1, 5, 12.5], q120 = QS.map((q) => E.quoteAt(q, K120, P120, 0)), qPlain = QS.map((q) => E.quoteAt(q, K120, Pplain, 0));
  const lim = (d) => [d.one, d.f, d.raw, d.centre, d.lo, d.hi, d.held, d.step, d.base];
  ok(J(lim(d125)) === J([140, 1.12, 139.64, 125, 105, 145, null, 5, 123.88]) && J(lim(d120)) === J([135, 1.125, 134.68, 120, 100, 140, null, 5, 118.93])
    && d120.demand === 7.57 && d120.stock === 8.18 && m120.quote === 135 && J(q120) === "[75,135,530,1125]" && J(qPlain) === "[70,120,470,1000]"
    && J(lim(P120.dynamic)) === J(lim(d120)) && !("market" in P120),
    "L2 under the limit the fixture's 13 Dec reads 140 on the rule's 125 (139.64 summed) and, on his 120 point, a base of 118.93, 134.68 in all, 1 unit 135 at x 1.125, quoted 75, 135, 530 and 1,125 over a plain 70, 120, 470 and 1,000; the policy carries the sum, the centre, both ends and the step: " + J({ d125: lim(d125), d120: lim(d120), q120, qPlain, carried: P120.dynamic }));

  /* L3 and L4. THE SUM IS LIMITED, NOT A PART; INSIDE THE LIMIT IT IS ONLY ROUNDED */
  const dayK = (k) => new Date(Date.parse("2026-12-20T00:00:00Z") - k * 864e5).toISOString().slice(0, 10);
  /* a unit a day for six weeks, then `late` a day for the fortnight before 20 Dec: at 2 a day the pace is 1.6, demand 15 */
  const sold = (late) => { const s = []; for (let k = 56; k >= 1; k--) for (let j = 0; j < (k <= 14 ? late : 1); j++) s.push({ rid: "s" + s.length, customer: "CZ9-XY", date: dayK(k), qty: 1, total: 125, cash: 125, deliveredQty: 1, deliveredOn: null }); return s; };
  const R20 = limitAt("2026-12-01", "2026-12-20"), his = { MARKET: { salt: { anchors: [pt(0.5, 70, "2026-11-28"), pt(1, 120, "2026-12-10")] } }, PROD_OPENING: { salt: { qty: 1000, costPerKg: 56 } } };
  const syn = (total, late) => S.dynamicOf(ctxOf(bk([lot("pa", "2026-12-01", total)], sold(late), his), "2026-12-20", R20), "salt", "2026-12-20");
  const top = syn(770, 2), over = syn(875, 1), under = syn(500, 1), exact = syn(700, 2), near = syn(707, 1);
  const part = (d) => [d.base, d.demand, d.stock, d.raw, d.one, d.f, d.held];
  ok(J(part(top)) === J([132, 15, 0, 147, 140, 1.166667, "top"]) && J(part(over)) === J([150, 0, 0, 150, 140, 1.166667, "top"]) && J(part(under)) === J([85.71, 0, 0, 85.71, 100, 0.833333, "bottom"]),
    "L3 the sum is limited, never a part: a base of 132 and 15 of demand read whole, 147 in all, and 1 unit is 140 at x 1.166667; a base of 150 alone is held at 140 and one of 85.71 at 100 (x 0.833333): " + J({ top: part(top), over: part(over), under: part(under) }));
  ok(J(part(exact)) === J([120, 15, 0, 135, 135, 1.125, null]) && J(part(near)) === J([121.2, 0, 0, 121.2, 120, 1, null]),
    "L4 inside the limit the sum is only taken to the nearest 5: 135 as summed stays 135, and 121.20 reads 120 at scale 1, neither held: " + J({ exact: part(exact), near: part(near) }));

  /* L5. THE DAY BEFORE `from` READS AS IT WAS QUOTED */
  const R14 = limitAt("2026-12-13", "2026-12-14"), Rnone = limitAt("2026-12-13", null);
  const b13 = S.dynamicOf(ctxOf(FX, "2026-12-13", R14), "salt", "2026-12-13"), n13 = S.dynamicOf(ctxOf(FX, "2026-12-13", Rnone), "salt", "2026-12-13");
  const C14 = ctxOf(FX, "2026-12-14", R14), a14 = S.dynamicOf(C14, "salt", "2026-12-14"), n14 = S.dynamicOf(ctxOf(FX, "2026-12-14", Rnone), "salt", "2026-12-14");
  ok(J(b13) === J(n13) && b13.one === 139.64 && b13.f === 1.11712 && !("raw" in b13) && !("lo" in b13) && S.dynamicLimit(C14, "salt", "2026-12-13") === null && !!S.dynamicLimit(C14, "salt", "2026-12-14")
    && n14.one === 133.92 && !("lo" in n14) && J(lim(a14)) === J([135, 1.08, 133.92, 125, 105, 145, null, 5, n14.base]) && S.dynamicLimit(ctxOf(FX, "2026-12-14", Rnone), "salt", "2026-12-14") === null
    && S.dynamicLimit(ctxOf(FX, "2026-12-13", limitAt("2026-12-13", "2026-12-01")), "salt", "2026-12-12") === null
    && [{ rm: 0 }, { from: "" }].every((x) => { const R = limitAt("2026-12-13", "2026-12-13"); Object.assign(R.TIER_RULE.salt.dynamic.limit, x); const C = ctxOf(FX, "2026-12-13", R); return S.dynamicLimit(C, "salt", "2026-12-13") === null && !("lo" in S.dynamicOf(C, "salt", "2026-12-13")); }),
    "L5 the day before the limit's day reads as it was quoted, field for field (139.64, x 1.11712, no sum and no ends), and on its day the same book's 133.92 reads 135 within 105 to 145; a rule with no limit never limits, and a limit dated before the rule's own first day waits for it; a limit of 0, or with no day, is none: " + J({ b13: [b13.one, b13.f], a14: lim(a14), n14: [n14.one, n14.f] }));

  /* L6. THE CENTRE FOLLOWS HIS POINT AT 1 UNIT, AS OF THE DAY */
  const anchors = [pt(1, 120, "2026-12-10", "2026-12-10T02:00:00.000Z"), pt(1, 115, "2026-12-10", "2026-12-10T09:00:00.000Z"), pt(1, 130, "2026-12-05"), pt(0.5, 70, "2026-11-28"), pt(1, 110, "2026-12-16"),
    pt(1, null, "2026-12-18"), pt(1, 105, "2026-12-19"), pt(1, 100, "2026-12-19"), pt(0.5, 90, "2026-12-19", "2026-12-19T09:00:00.000Z"), Object.assign(pt(1, 95, "2026-12-20"), { x: 0 })];
  const cb = bk([lot("pa", "2026-12-01", 700)], [], { MARKET: { salt: { anchors } } }), Rc = limitAt("2026-12-01", "2026-12-01");
  const cDays = ["2026-12-04", "2026-12-05", "2026-12-09", "2026-12-10", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"];
  const Cc = ctxOf(cb, "2026-12-20", Rc), centres = cDays.map((t) => S.dynamicCentre(Cc, "salt", t));
  const byRule = cDays.map((t) => E.dynCentre(S.ruleFor(ctxOf(cb, t, Rc), "salt")));
  const bare = S.dynamicCentre(ctxOf(bk([lot("pa", "2026-12-01", 700)], [], { MARKET: { salt: { anchors: [pt(0.5, 70, "2026-11-28")] } } }), "2026-12-20", Rc), "salt", "2026-12-20");
  ok(J(centres) === J([125, 130, 130, 115, 115, 110, 110, 125, 100, 100]) && J(byRule) === J(centres) && bare === 125 && E.dynCentre(null) === 125,
    "L6 the centre is his newest priced point at 1 unit as of the day: 125 before any, 130 from its day, the later stamp of two on one day (115), a later day's 110, 125 again under a point with no price, the later of two with one stamp (100), never a half-unit point, nor one with no multiple (the newest here, 95, which the rule never reads either); and each day's own rule gives the same centre: " + J({ centres, byRule, bare }));

  /* L7. EVERY 5 STEP QUOTES ITSELF AT 1 UNIT */
  const steps = (C, centre) => { const K = S.cost(C, "salt"), Pp = S.policy(C, "salt", true), out = []; for (let one = centre - 20; one <= centre + 20; one += 5) out.push([one, E.quoteAt(1, K, Object.assign({}, Pp, { dynamic: { f: +(one / centre).toFixed(6) } }), 0)]); return out; };
  const s120 = steps(C120, 120), s125 = steps(C125, 125);
  ok(s120.length === 9 && s125.length === 9 && s120.every((x) => x[0] === x[1]) && s125.every((x) => x[0] === x[1]) && s120[0][0] === 100 && s120[8][0] === 140 && s125[0][0] === 105 && s125[8][0] === 145,
    "L7 at x the step over the centre, to six places, 1 unit quotes every 5 step of the limit, 100 to 140 on his 120 and 105 to 145 on 125: " + J({ s120, s125 }));

  /* L8. SWITCHED OFF, AND NO LOT */
  const off120 = Object.assign({}, FX120, { MARKET: { salt: Object.assign({}, FX120.MARKET.salt, { switch: [{ on: false, from: "2026-12-01" }] }) } });
  const off = S.dynamicOf(ctxOf(off120, "2026-12-13", R13), "salt", "2026-12-13"), offWhy = S.dynamicWhy({ dynamic: off, quote: 120 });
  const noLot = S.dynamicOf(ctxOf(bk([lot("pz", "2026-10-01", 700)], [], his), "2026-12-20", R20), "salt", "2026-12-20"), noLotWhy = S.dynamicWhy({ dynamic: noLot, quote: 120 });
  ok(off.on === false && J(part(off)) === J([118.93, 0, 0, 118.93, 120, 1, null]) && offWhy === "Switched off: demand and stock add nothing. Median 120 at 1 unit, base 118.93 (lots 693.75 for 12.5 units). 120 to the nearest 5."
    && noLot.n === 0 && J(part(noLot)) === J([120, 0, 0, 120, 120, 1, null]) && noLotWhy === "Median 120 at 1 unit: base 120.00 (no lot in 28 days). Demand and stock add nothing.",
    "L8 switched off the base alone is rounded inside the limit (118.93 reads 120) and the reason says so; with no lot in 28 days the base is the centre, 120 at scale 1: " + J({ off: part(off), offWhy, noLot: part(noLot), noLotWhy }));

  /* L9. THE REASON IN HIS WORDS */
  const why = (d) => S.dynamicWhy({ dynamic: d, quote: d.one }), tail = (d) => why(d).replace(/^.*?\. /, "");
  const offTop = S.dynamicWhy({ dynamic: Object.assign({}, over, { on: false }), quote: 140 });
  ok(why(top) === "Median 140 at 1 unit: base 132.00 (lots 770.00 for 12.5 units), demand +15.00 (sales 60% above usual). 147.00 in all, held at the limit of 140."
    && why(over) === "Median 140 at 1 unit: base 150.00 (lots 875.00 for 12.5 units). Demand and stock add nothing. Held at the limit of 140."
    && tail(under) === "Demand and stock add nothing. Held at the limit of 100."
    && S.marketWhy(m120) === "Median 135 at 1 unit: base 118.93 (lots 693.75 for 12.5 units), demand +7.57 (sales 40% above usual), stock +8.18 (0.2 days of cover, usual 0.55 days). 134.68 in all, 135 to the nearest 5."
    && tail(near) === "Demand and stock add nothing. 120 to the nearest 5."
    && why(exact) === "Median 135 at 1 unit: base 120.00 (lots 700.00 for 12.5 units), demand +15.00 (sales 60% above usual)."
    && offTop === "Switched off: demand and stock add nothing. Median 140 at 1 unit, base 150.00 (lots 875.00 for 12.5 units). Held at the limit of 140."
    && S.dynamicWhy({ dynamic: Object.assign({}, m120.dynamic, { step: 10 }), quote: 135 }).endsWith(" 134.68 in all, 135 to the nearest 10.")
    && S.dynamicWhy({ dynamic: n13, quote: 135 }) === "Median 135 at 1 unit: base 123.88 (lots 693.75 for 12.5 units), demand +7.57 (sales 40% above usual), stock +8.18 (0.2 days of cover, usual 0.55 days).",
    "L9 the reason ends on how the sum became the 1 unit: in all and held at the limit with adders, Held at the limit with none, in all and to the nearest 5 with adders, to the nearest 5 with none, nothing where the sum is the price or the day is before the limit, switched off the same, and the step said is the rule's: " + J([why(top), why(over), tail(under), S.marketWhy(m120), tail(near), why(exact), offTop, S.dynamicWhy({ dynamic: n13, quote: 135 })]));

  /* L10. THE REPLAY READS EACH DAY'S OWN 1 UNIT */
  const C14h = ctxOf(FX120, "2026-12-14", R14), rep = S.marketReplay(C14h, "salt", 1), r13 = rep[rep.length - 2], r14 = rep[rep.length - 1], h14 = S.dynamicOf(C14h, "salt", "2026-12-14");
  ok(r13.day === "2026-12-13" && r13.one === 139.64 && r13.f === 1.11712 && r13.quote === 130 && r14.day === "2026-12-14" && r14.one === h14.one && h14.centre === 120 && h14.lo === 100 && r14.one % 5 === 0 && r14.quote === r14.one
    && E.quoteAt(1, S.cost(C14h, "salt"), S.policyOnDay(C14h, "salt", S.policy(C14h, "salt", true), "2026-12-14"), 0) === h14.one,
    "L10 the replay's day before the limit is its own 139.64 (his 120 point quotes 130 at its scale), and a day of the limit is the limited price, quoted as it reads; a past sale's day is read at the same scale: " + J({ r13, r14, h14: lim(h14) }));

  /* L15. A POINT AT 1 UNIT TYPED LATER */
  {
    const Rm = limitAt("2026-12-12", "2026-12-12"), later = Object.assign({}, FX120, { MARKET: { salt: Object.assign({}, FX120.MARKET.salt, { anchors: FX120.MARKET.salt.anchors.concat([pt(1, 130, "2026-12-14")]) }) } });
    const Cb = ctxOf(FX120, "2026-12-14", Rm), Ca = ctxOf(later, "2026-12-14", Rm), day = "2026-12-13";
    const was = S.dynamicOf(Cb, "salt", day), is = S.dynamicOf(Ca, "salt", day), now = S.dynamicOf(Ca, "salt", "2026-12-14");
    const at = (C, q) => E.quoteAt(q, S.cost(C, "salt"), S.policyOnDay(C, "salt", S.policy(C, "salt", true), day), 0);
    const down5 = (v) => Math.floor(v / 5 + 1e-9) * 5;
    ok(J(was) === J(is) && is.centre === 120 && is.one === 135 && now.centre === 130 && now.lo === 110 && now.hi === 150
      && at(Cb, 1) === 135 && at(Ca, 1) === down5(130 * is.f) && at(Ca, 1) === 145 && at(Cb, 0.5) === at(Ca, 0.5),
      "L15 a point at 1 unit typed later is the centre from its own day (110 to 150 on 130) and moves no field of a past day's reading (13 Dec keeps 135 on 120); a past day's band is that day's scale on his points as they stand today, so its 1 unit reads 145 (130 x 1.125) and half a unit as before: " + J({ was: lim(was), is: lim(is), now: lim(now), at: [at(Cb, 1), at(Ca, 1), at(Cb, 0.5), at(Ca, 0.5)] }));
  }

  /* L16. FROM 22 DEC 2026 THE DAY MOVES 10 AT MOST, AND A DAY ALREADY QUOTED KEEPS ITS OWN LIMIT */
  {
    const D = RULES.TIER_RULE.salt.dynamic, by = (L, t) => { const x = E.limitOn(L, t); return x && [x.rm, x.round]; };
    const steps3 = { from: "2026-12-01", rm: 20, round: 5, then: [{ from: "2026-12-20", rm: 5, round: 1 }, { from: "2026-12-10", rm: 10 }, { from: "2026-11-01", rm: 99 }, { rm: 98 }, null] };
    ok(J(D.limit.then) === J([{ from: "2026-12-22", rm: 10 }]) && J(["2026-12-21", "2026-12-22", "2027-03-01"].map((t) => by(D.limit, t))) === "[[20,5],[10,5],[10,5]]"
      && J(["2026-12-09", "2026-12-10", "2026-12-19", "2026-12-20"].map((t) => by(steps3, t))) === "[[20,5],[10,5],[10,5],[5,1]]" && E.limitOn(null, "2026-12-22") === null && E.limitOn(undefined, "2026-12-22") === undefined,
      "L16.1 the rule holds 20 on 21 Dec 2026 and 10 from 22 Dec; a line of the limit starts on its own day, the latest that has come wins whatever their order, the step stays where a line names none, and a line dated before the limit or with no day is none: " + J(D.limit));
    /* the fixture's dearest and cheapest weeks: a lot landed on 1 Dec and a unit a day, read on 21, 22 and 23 Dec */
    const day = (total, t, R) => S.dynamicOf(ctxOf(bk([lot("pa", "2026-12-01", total)], [], his), t, R || RULES), "salt", t);
    const old = JSON.parse(J(RULES)); delete old.TIER_RULE.salt.dynamic.limit.then;
    const at = (total) => ["2026-12-21", "2026-12-22", "2026-12-23"].map((t) => { const d = day(total, t); return [d.raw, d.one, d.f, d.lo, d.hi, d.held]; });
    const dear = at(875), cheap = at(500), mid = at(735);
    ok(J(dear) === J([[150, 140, 1.166667, 100, 140, "top"], [150, 130, 1.083333, 110, 130, "top"], [150, 130, 1.083333, 110, 130, "top"]])
      && J(cheap) === J([[85.71, 100, 0.833333, 100, 140, "bottom"], [85.71, 110, 0.916667, 110, 130, "bottom"], [85.71, 110, 0.916667, 110, 130, "bottom"]])
      && J(mid) === J([[126, 125, 1.041667, 100, 140, null], [126, 125, 1.041667, 110, 130, null], [126, 125, 1.041667, 110, 130, null]])
      && J(day(875, "2026-12-21")) === J(day(875, "2026-12-21", old)) && day(875, "2026-12-22", old).one === 140,
      "L16.2 a dear week's 150 is held at 140 on 21 Dec, as it was quoted, and at 130 from 22 Dec; a cheap week's 85.71 at 100, then 110; 126 reads 125 on every day; and 21 Dec is the old rule's day field for field: " + J({ dear, cheap, mid }));
    const C22 = ctxOf(bk([lot("pa", "2026-12-01", 875)], [], his), "2026-12-22", RULES), why22 = S.marketWhy(S.marketOf(C22, "salt"));
    const q = (t) => E.quoteAt(1, S.cost(C22, "salt"), S.policyOnDay(C22, "salt", S.policy(C22, "salt", true), t), 0);
    ok(q("2026-12-21") === 140 && q("2026-12-22") === 130 && / Held at the limit of 130\.$/.test(why22) && J(S.levelOn(C22, "salt", "2026-12-21")) === J({ dynamic: { f: 1.166667 } }),
      "L16.3 read on 22 Dec, an order of 21 Dec is still read at that day's 140 and today quotes 130, the reason saying 130: " + J([q("2026-12-21"), q("2026-12-22"), why22]));
    /* the drafter: a new point at 1 unit, asked on 21 and on 22 Dec, on the shipped rule */
    const R = E.withPoints(RULES.TIER_RULE.salt, [[0.5, 2.333333, 70], [1, 2, 120]]);
    const cost = { prod: "salt", lockOn: false, lockState: { state: "none", lock: null }, lockBase: null, over: { cost: null, shrink: null }, lot: { qty: 12.5, total: 700, rate: 56, date: "2026-12-08" }, quoteRate: 56, repl: 56, freightRate: 0,
      meanLot: 12.5, leak: null, costRule: { kind: "latestCogs" }, latest: { quote: 700, freight: 0, units: 12.5, rate: 56 }, costBasis: { freightPerTrip: { rm: 0 }, txnPerDelivery: { rm: 0 }, deliveredShare: { v: 0.2 } }, attrib: 1, shrinkRate: 0, avgDel: { n: 5, mean: 2 }, nrs: { share: 0.223814 } };
    const dy = { day: "2026-12-22", on: true, one: 130, f: 1.083333, blend: 686.57, n: 19, base: 117.7, pace: 1.59, demand: 14.73, cover: 0, usual: 0.8, stock: 15, raw: 147.43, centre: 120, lo: 110, hi: 130, held: "top", step: 5 };
    const pol = { LADDER: { round: { to: 5, up: true } }, minPerUnit: 0, timePerOrder: 0, lotFloor: {}, floorTo: 5, tierRule: R, dynamic: dy };
    const card = (t, d) => DR.marketEditRow({ at: t + "T04:00:00.000Z" }, { kind: "anchor", product: "salt", q: 1, price: 125 }, { state: {}, version: "v1", pricing: { byProduct: { salt: { inputs: { cost, policy: Object.assign({}, pol, { dynamic: Object.assign({}, dy, { day: d }) }) } } } } });
    const c21 = card("2026-12-21", "2026-12-21"), c22 = card("2026-12-22", "2026-12-22"), late = card("2026-12-21", "2026-12-22"), soon = card("2026-12-22", "2026-12-21");
    const ten = (c) => !!c.flags && /1 unit stays within 115 to 135, and on today's lots, demand and stock it quotes 135\./.test(c.flags[0]);
    ok(c21.flags && /1 unit stays within 105 to 145, and on today's lots, demand and stock it quotes 145\./.test(c21.flags[0]) && ten(c22) && ten(late) && ten(soon)
      && /1 unit stays within 115 to 135\./.test(c22.reasoning),
      "L16.4 a new point of 125 asked on 22 Dec says 115 to 135 and is held at 135 today; asked and drafted on 21 Dec it says that day's 105 to 145; asked on 21 Dec and drafted on 22 Dec, or asked on 22 Dec off 21 Dec's snapshot, it says 22 Dec's: " + J([c21, c22, late, soon].map((c) => c.flags && c.flags[0])));
  }

  /* ---- L11. THE DESK ---- */
  {
    const { w } = await openMaster();
    try {
      const d = w.document, Ev = (s) => w.eval(s);
      Ev("switchTab('pricing')");
      const day = (t, one, base, demand, stock, extra) => Object.assign({ day: t, on: true, one, f: +(one / (extra ? 120 : 125)).toFixed(6), blend: 686.57, n: 19, per: 12.5, days: 28, base, pace: 1.59, demand, cover: 0.2, long: false, usual: 0.8, stock }, extra || {});
      const L = (raw, heldAt) => ({ raw, centre: 120, lo: 100, hi: 140, held: heldAt, step: 5 });
      const days = { "2026-12-22": day("2026-12-22", 140, 117.7, 14.73, 15, L(147.43, "top")), "2026-12-21": day("2026-12-21", 130, 117.7, 14.73, 0, L(132.43, null)), "2026-12-20": day("2026-12-20", 152.33, 122.6, 14.73, 15) };
      Ev(`SNAPSHOT_ENGINE.dynamicOf=(C,p,t)=>(${J(days)})[t]||null`);
      Ev("SNAPSHOT_ENGINE.switchOn=()=>true");
      Ev(`SNAPSHOT_ENGINE.marketOf=()=>({day:'2026-12-22',k:0,on:true,since:'2026-12-20',dynamic:${J(days["2026-12-22"])},quote:140,supply:0.15})`);
      Ev("render()");
      const rows = [...d.querySelectorAll("#mkLog tbody tr")].map((tr) => [...tr.children].map(text));
      const scale = text(d.getElementById("mkScale")), whyD = text(d.getElementById("mkWhy"));
      ok(text(d.getElementById("mkMove")) === "140 1 unit" && scale === "1 unit 140, the limit 100 to 140. Every size x 1.167."
        && whyD === "Median 140 at 1 unit: base 117.70 (lots 686.57 for 12.5 units), demand +14.73 (sales 59% above usual), stock +15.00 (0.2 days of cover, usual 0.80 days). 147.43 in all, held at the limit of 140."
        && rows.length === 3 && J(rows[0]) === J(["22 Dec 2026", "147.43 held at 140", "117.70", "14.73", "15"]) && J(rows[1]) === J(["21 Dec 2026", "132.43 130", "117.70", "14.73", "0"])
        && J(rows[2]) === J(["20 Dec 2026", "152.33", "122.60", "14.73", "15"]),
        "L11.1 on a day of the limit the Desk's card says 1 unit and both ends of the limit, the reason how the sum was held, and each day's row its sum and the 1 unit it became, held at where an end held it, a day before the limit as it was: " + J({ move: text(d.getElementById("mkMove")), scale, whyD, rows }));
      Ev(`SNAPSHOT_ENGINE.marketOf=()=>({day:'2026-12-20',k:0,on:true,since:'2026-12-20',dynamic:${J(days["2026-12-20"])},quote:145,supply:0.15})`);
      Ev("render()");
      const before = text(d.getElementById("mkScale"));
      ok(before === "1 unit 152.33 before rounding. Every size x 1.219.", "L11.2 a day before the limit keeps the words of 18 Dec, 1 unit before rounding: " + J(before));
    } finally { w.close(); }
  }

  /* ---- L12. SALT ADMIN ---- */
  {
    const state = { market: { day: "2026-12-22", k: 0, on: true, why: "Median 140 at 1 unit.", dynamic: { one: 140, f: 1.166667, centre: 120, lo: 100, hi: 140 } }, marketSizes: [0.5, 1, 6.25, 12.5], marketPoints: [{ q: 1, price: 120, from: "2026-12-20" }], marketWaiting: [] };
    const open = async () => {
      const p = await richOwnerPage({ pageWork, inputsAnswer: (j) => { Object.assign(j.catalog, JSON.parse(J(state))); return j; } });
      await p.work.quiet(); enter(p.d, "shop", "market"); await p.work.quiet(); return p;
    };
    const read = (p) => { const box = p.d.getElementById("makerMarket"); return { scale: text(box.querySelector("[data-market-scale]")), foot: text(box.querySelector(".amb-settings__foot")), hint: text(box.querySelector("[data-market-hint]")) }; };
    const on = read(await open());
    ok(on.scale === "1 unit 140, the limit 100 to 140. Every size x 1.167."
      && on.foot === "Salt follows lot cost over 28 days. Demand and stock each add up to 15 at 1 unit on unusual days. 1 unit stays within 100 to 140."
      && on.hint === "A point is your price on a day at scale 1, when 1 unit is 120. The scale moves it each day with every size. Your point at 1 unit is the centre of the limit.",
      "L12.1 on a day of the limit Salt Admin's scale line says both ends, the foot the limit and the hint his centre: " + J(on));
    state.market.dynamic = { one: 152.33, f: 1.21864 };
    const old = read(await open());
    ok(old.scale === "1 unit 152.33 before rounding. Every size x 1.219." && old.foot === "Salt follows lot cost over 28 days. Demand and stock each add up to 15 at 1 unit on unusual days."
      && old.hint === "A point is your price on a day at scale 1, when 1 unit is 125. The scale moves it each day with every size.",
      "L12.2 with no limit carried the words of 18 Dec stand: " + J(old));
  }

  /* ---- L13. WHAT CARRIES IT: THE SNAPSHOT'S MARKET, SALT ADMIN'S CATALOGUE, THE LAPTOP'S EXTRACT ---- */
  {
    const since = RULES.TIER_RULE.salt.dynamic.since, limDay = new Date(Date.parse(LIM.from + "T00:00:00Z") + 2 * 864e5).toISOString().slice(0, 10);
    const cat = (day) => { const pricing = pricingFromBook(frozenBook(), new Date(day + "T04:00:00Z"));
      return [MI.makerInputCatalog({ state: { roster: [], associates: [], MARKET: { salt: { anchors: [] } } }, pricing, ledger: [], version: "v1" }, {}, [], []).market.dynamic, pricing.byProduct.salt.market.dynamic, pricing.byProduct.salt.inputs.policy.dynamic]; };
    const [dm, sm, pm] = cat(limDay), [d0, s0] = cat(since);
    ok(dm && sm && J(dm) === J(sm) && J(Object.keys(dm)) === J(["one", "f", "centre", "lo", "hi"]) && dm.centre > 0 && dm.lo === dm.centre - 10 && dm.hi === dm.centre + 10 && dm.one >= dm.lo && dm.one <= dm.hi && dm.one % 5 === 0
      && Math.abs(dm.one / dm.centre - dm.f) < 1e-6 && pm.raw > 0 && pm.centre === dm.centre && d0 && J(Object.keys(d0)) === J(["one", "f"]) && J(d0) === J(s0),
      "L13.1 on a day of the limit the snapshot's market and Salt Admin's catalogue carry the 1 unit, the scale, the centre and both ends, the 1 unit on an 5 step inside them; on the rule's first day, before the limit, the 1 unit and the scale alone: " + J({ limDay, dm, sm, d0 }));
    const NOW = Date.parse(limDay + "T04:00:00Z");
    const { w } = await openMaster(undefined, { before: (x) => { x.Date.now = () => NOW; } });
    try {
      const { pricingSnapshot } = await import("../tools/book.mjs");
      const m = pricingSnapshot(w).byProduct.salt.market;
      const e = w.eval("(function(){var m=SNAPSHOT_ENGINE.marketOf(snapCtx(),'salt');return JSON.stringify(m&&m.dynamic?{one:m.dynamic.one,f:m.dynamic.f,centre:m.dynamic.centre,lo:m.dynamic.lo,hi:m.dynamic.hi}:null);})()");
      ok(m && m.day === limDay && m.dynamic && J(m.dynamic) === e && m.dynamic.hi - m.dynamic.lo === 20 && /at 1 unit/.test(m.why),
        "L13.2 the laptop's extract carries the centre and both ends beside the 1 unit and the scale, as the engine reads them: " + J([m, e]));
    } finally { w.close(); }
  }

  /* ---- L14. THE DRAFTER ---- */
  {
    const R0 = JSON.parse(J(RULES.TIER_RULE.salt)); R0.dynamic.limit.from = "2026-12-22"; delete R0.dynamic.limit.then;
    const R = E.withPoints(R0, [[0.5, 2.333333, 70], [1, 2, 120]]);
    const costIn = (quote) => ({ prod: "salt", lockOn: false, lockState: { state: "none", lock: null }, lockBase: null, over: { cost: null, shrink: null },
      lot: { qty: 12.5, total: quote, rate: quote / 12.5, date: "2026-12-08" }, quoteRate: 56, repl: quote / 12.5, freightRate: 0, meanLot: 12.5, leak: null,
      costRule: { kind: "latestCogs" }, latest: { quote, freight: 0, units: 12.5, rate: +(quote / 12.5).toFixed(4) },
      costBasis: { freightPerTrip: { rm: 0 }, txnPerDelivery: { rm: 0 }, deliveredShare: { v: 0.2 } }, attrib: 1, shrinkRate: 0, avgDel: { n: 5, mean: 2 }, nrs: { share: 0.223814 } });
    const pol = (rule, dy) => Object.assign({ LADDER: { round: { to: 5, up: true } }, minPerUnit: 0, timePerOrder: 0, lotFloor: {}, floorTo: 5, tierRule: rule }, dy ? { dynamic: dy } : {});
    const book = (dy) => ({ state: {}, version: "v1", pricing: { byProduct: { salt: { inputs: { cost: costIn(700), policy: pol(R, dy) } } } } });
    const K = E.costStack(costIn(700));
    /* today as the snapshot carries it: held at the top on his 120 (117.70, 14.73 and 15, 147.43 in all), and a quiet day */
    const heldDay = { day: "2026-12-22", on: true, one: 140, f: 1.166667, blend: 686.57, n: 19, base: 117.7, pace: 1.59, demand: 14.73, cover: 0, usual: 0.8, stock: 15, raw: 147.43, centre: 120, lo: 100, hi: 140, held: "top", step: 5 };
    const quiet = Object.assign({}, heldDay, { one: 120, f: 1, blend: 700, base: 120, demand: 0, stock: 0, raw: 120, held: null });
    const row = (day, q, price, dy) => DR.marketEditRow({ at: day + "T04:00:00.000Z" }, { kind: "anchor", product: "salt", q, price }, book(dy));
    const a = row("2026-12-22", 1, 100, heldDay), x100 = a.row ? a.row.x : null;
    const wantA = E.driftAt(1, K, pol(E.withPoints(R, [[1, x100, 100]]), { f: 1.2 }), 0).set, oldF = E.driftAt(1, K, pol(E.withPoints(R, [[1, x100, 100]]), { f: 1.166667 }), 0).set;
    ok(a.flags && a.flags[0] === "The Median at 1 unit goes from 120 to 100; every size between its neighbouring points moves with it, and every customer's price rides on it. From 2026-12-22 it is the centre of the day's limit: 1 unit stays within 80 to 120, and on today's lots, demand and stock it quotes 120."
      && wantA === 120 && oldF === 115
      && a.reasoning.startsWith("Re-anchors the salt Median at 1 unit from 2026-12-22: 100 at scale 1, the centre of the day's limit from then: 1 unit stays within 80 to 120. Each day the scale moves it with every size, so it follows lot cost over 28 days, and demand and stock while the market is on; today it quotes 120."),
      "L14.1 a new point at 1 unit on the limit's first day is the new centre: the card says both ends (80 to 120) and what it quotes today, struck again on today's blend, demand and stock (98.08, 14.73 and 15 are held at 120; today's old scale would read 115): " + J([a.flags && a.flags[0], a.reasoning, wantA, oldF]));
    const b = row("2026-12-22", 1, 130, quiet), c = row("2026-12-22", 1, 130, { one: 140, f: 1.166667 });
    ok(b.flags && /it is the centre of the day's limit: 1 unit stays within 110 to 150, and on today's lots, demand and stock it quotes 130\.$/.test(b.flags[0]) && !/today it quotes/.test(b.reasoning)
      && c.flags && /1 unit stays within 110 to 150\.$/.test(c.flags[0]) && !/today/.test(c.flags[0]) && !/today it quotes/.test(c.reasoning) && /the centre of the day's limit from then: 1 unit stays within 110 to 150\./.test(c.reasoning),
      "L14.2 on a quiet day the new centre quotes itself today, and a snapshot that carries no blend, demand or stock says the two ends alone: " + J([b.flags && b.flags[0], c.flags && c.flags[0]]));
    const nl = row("2026-12-22", 1, 130, Object.assign({}, quiet, { blend: null, base: 130, demand: 14.73, raw: 144.73 }));
    const far = row("2026-12-22", 1, 150, quiet);
    ok(nl.flags && /1 unit stays within 110 to 150, and on today's lots, demand and stock it quotes 145\.$/.test(nl.flags[0])
      && far.flags && far.flags[0].endsWith(" The walk holds 1 unit off 150, as said, so its quote can sit outside those two.") && /goes from 120 to 140 \(the walk quotes 140 for 150/.test(far.flags[0])
      && [a, b, c, nl].every((r) => !/The walk holds/.test(r.flags[0])),
      "L14.5 with no lot in the window the new centre is its own base (130 and 14.73 of demand read 145), and a centre the walk does not quote at scale 1 (150 over twice his 70 half unit) says the quote can sit outside the two ends, no other card: " + J([nl.flags && nl.flags[0], far.flags && far.flags[0]]));
    const h = row("2026-12-22", 0.5, 75, heldDay), wantH = E.driftAt(0.5, K, pol(E.withPoints(R, [[0.5, h.row ? h.row.x : 1, 75]]), heldDay), 0).set;
    ok(h.flags && h.flags[0].endsWith(` That is at scale 1, when 1 unit is 120; today every size is x 1.167, so it quotes ${wantH} there.`) && wantH === 85
      && h.reasoning.startsWith("Re-anchors the salt Median at 0.5 unit from 2026-12-22: 75 at scale 1, when 1 unit is 120. Each day the scale moves it") && /; today it quotes 85\./.test(h.reasoning),
      "L14.3 a point at another size on a day of the limit is at scale 1 on his centre, 120, and says what it quotes at today's scale: " + J([h.flags && h.flags[0], h.reasoning]));
    const e = row("2026-12-21", 1, 130, { one: 152.33, f: 1.21864 });
    ok(e.flags && e.flags[0].endsWith(" That is at scale 1, when 1 unit is 125; today every size is x 1.219, so it quotes 155 there.") && !/limit/.test(e.flags[0]) && /130 at scale 1, when 1 unit is 125\. Each day/.test(e.reasoning) && !/limit/.test(e.reasoning),
      "L14.4 a point asked the day before the limit keeps the words of 18 Dec: " + J([e.flags && e.flags[0], e.reasoning]));
  }
}
