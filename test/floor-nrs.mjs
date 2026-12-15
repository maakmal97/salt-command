/* test/floor-nrs.mjs: his decision of 10 Nov 2026. SALT'S FLOOR CARRIES THE NON-REVENUE SALT, MEASURED LIVE, AND THE SET PRICE AND
   THE CEILING STAY ON COGS ("Floor first, Set and Ceiling to be determined").
   1. A stack given a share has a Floor rate of COGS times (1 + share); costTotal and effEx stay COGS; a stack given none is as it was.
   2. The Set Price and the Ceiling at every size of salt's grid are the same with a share as without; the Floor moves, and a partner's price,
      his own schedule never under COGS since 04 Dec 2026, does not.
   3. A discount the new Floor overtakes is held at the Floor, never under it.
   4. nrsShare counts the count shortfall, gifts and rewards with reward cover, and written off, over the units paid for; a unit
      settled in kind is paid for; a cancelled row and another book's row count nowhere; each category is the rule's own switch.
   5. On the frozen book salt alone carries a share, its floors are that rate up to the next RM 5, and the drafter reads the same.
   6. The desk's page hands the engine the same walk, so its inputs carry the same share.
   Mutations: test/floor-nrs.mutations.json. */
import { FROZEN_BOOK } from "./frozen.mjs";
import fs from "node:fs";

export async function run({ ok }) {
  const E = (await import("../engine/pricing.mjs")).default;
  const S = (await import("../engine/snapshot.mjs")).default;
  const RULES = (await import("../engine/rules.mjs")).default;
  const { pricingFromBook } = await import("../engine/book-inputs.mjs");
  const { floorFor } = await import("../src/drafter.js");

  const base = { prod: "salt", lockOn: false, lockState: { state: "none", lock: null }, lockBase: null, over: { cost: null, shrink: null },
    lot: { qty: 50, total: 2500, rate: 50, date: "2026-11-09" }, quoteRate: 56, repl: 50, freightRate: 0, meanLot: 50, leak: null,
    costRule: { kind: "latestCogs" }, latest: { quote: 2500, freight: 0, units: 50, rate: 50 },
    costBasis: { freightPerTrip: { rm: 0 }, txnPerDelivery: { rm: 0 }, deliveredShare: { v: 0.2 } }, attrib: 1, shrinkRate: 0, avgDel: { n: 5, mean: 2 } };
  const stack = (share) => E.costStack(Object.assign({}, base, share == null ? {} : { nrs: { share } }));
  const R = (await import("./salt-rule-legacy.mjs")).LEGACY_SALT;   /* 28 Nov 2026: the share's laws on salt's rule as it stood then */
  const P = { LADDER: { round: { to: 5, up: true } }, minPerUnit: 0, timePerOrder: 0, lotFloor: {}, floorTo: 5, tierRule: R };

  /* 1. THE RATE */
  const C0 = stack(null), C2 = stack(0.2);
  ok(C2.floorEx === 60 && C2.nrs === 0.2 && C2.effEx === 50 && E.costTotal(1, C2, P) === 50 && E.costTotal(12.5, C2, P) === 625,
    "a share of 0.2 on COGS RM 50 makes the Floor's rate RM 60, and COGS, effEx and costTotal stay RM 50: " + JSON.stringify([C2.floorEx, C2.nrs, C2.effEx, E.costTotal(1, C2, P), E.costTotal(12.5, C2, P)]));
  ok(E.floorTotal(0.5, C2, P) === 30 && E.floorTotal(1, C2, P) === 60 && E.floorTotal(12.5, C2, P) === 750 && E.floorTotal(1, stack(0.213), P) === 65,
    "the Floor is that rate times the size up to the next RM 5: " + JSON.stringify([0.5, 1, 12.5].map((q) => E.floorTotal(q, C2, P)).concat([E.floorTotal(1, stack(0.213), P)])));
  ok(E.floorBase(1, C2, P) === 50 && E.floorBase(12.5, C2, P) === 625 && E.floorBase(0.5, stack(0.213), P) === 25,
    "floorBase is the COGS Floor whatever the share: " + JSON.stringify([E.floorBase(1, C2, P), E.floorBase(12.5, C2, P), E.floorBase(0.5, stack(0.213), P)]));
  ok(!("floorEx" in C0) && !("nrs" in C0) && !("floorEx" in stack(0)) && !("floorEx" in stack(-0.1)) && E.floorTotal(1, C0, P) === 50 && E.floorTotal(1, C0, P) === E.floorBase(1, C0, P),
    "a stack with no share, a nought or a negative one has no Floor rate of its own and floors at COGS: " + JSON.stringify([Object.keys(C0).includes("floorEx"), E.floorTotal(1, C0, P)]));
  ok(E.floorTotal(1, C2, P, 40) === 40, "a rate a caller states still wins: " + E.floorTotal(1, C2, P, 40));

  /* 2. THE SET PRICE AND THE CEILING DO NOT MOVE; THE FLOOR DOES, AND A PARTNER'S PRICE DOES NOT (his schedule over COGS, 04 Dec 2026) */
  const grid = E.gridSizes(E.gridOf(R)).filter((q) => q <= 25);
  const w0 = E.driftWalk(grid, C0, P, 0), w2 = E.driftWalk(grid, C2, P, 0);
  let setMoved = 0, ceilMoved = 0, floorSame = 0, partnerMoved = 0;
  w2.forEach((x, i) => {
    if (x.set !== w0[i].set || x.p !== w0[i].p) setMoved++;
    if (x.ceiling !== w0[i].ceiling) ceilMoved++;
    if (x.floor !== E.floorTotal(x.q, C2, P) || x.floor === w0[i].floor) floorSame++;
    if (E.quoteAt(x.q, C2, P, "partner") !== E.quoteAt(x.q, C0, P, "partner")) partnerMoved++;
  });
  ok(grid.length === 99 && setMoved === 0 && ceilMoved === 0,
    "at every one of salt's grid sizes to 25 the Set Price and the Ceiling with a share are those without: " + JSON.stringify({ n: grid.length, setMoved, ceilMoved }));
  const C5 = stack(0.5), pt = [E.quoteAt(1, C0, P, "partner"), E.quoteAt(1, C2, P, "partner"), E.quoteAt(12.5, C2, P, "partner"), E.quoteAt(12.5, C5, P, "partner"), E.floorTotal(12.5, C5, P)];
  ok(floorSame === 0 && partnerMoved === 0 && JSON.stringify(pt) === "[80,80,750,750,940]" && E.quoteAt(1, C2, P, 0) === 120,
    "the walk reports the new Floor, the share moves no partner's price (his schedule over COGS of RM 50: RM 80 for 1 unit, RM 750 for 12.5 under a share of 0.5 whose Floor is RM 940), and a stranger still pays the Set Price: " + JSON.stringify({ floorSame, partnerMoved, partner: pt, set: E.quoteAt(1, C2, P, 0) }));

  /* 10 Nov 2026: salt's Ceiling is now the band's curve, on the supplier's price, so it cannot move with the share; a rule with no band still strikes
     its Ceiling and a held % on the COGS Floor, with a share or without */
  const NB = (() => { const x = { ...R }; delete x.band; return x; })(), PN = { ...P, tierRule: NB };
  const n0 = E.driftWalk(grid, C0, PN, 0.2), n2 = E.driftWalk(grid, C2, PN, 0.2);
  ok(n2.every((x, i) => x.ceiling === n0[i].ceiling && x.ceiling === 3 * E.floorBase(x.q, C2, PN) && x.p === n0[i].p && x.set === n0[i].set) && n2.some((x) => x.p > x.set),
    "on a rule with no band the Ceiling is 3 times the COGS Floor and a held 20% the same price, with a share or without: " + JSON.stringify(n2.slice(0, 3).map((x) => [x.q, x.p, x.ceiling])));

  /* 3. A DISCOUNT IS A PLACE BETWEEN THE MEDIAN AND THE FLOOR (the band, 10 Nov 2026), SO IT MOVES WITH THE FLOOR AND IS NEVER UNDER IT */
  const low0 = E.quoteAt(12.5, C0, P, -0.3), low2 = E.quoteAt(12.5, C2, P, -0.3), up2 = E.quoteAt(12.5, C2, P, 0.3), up0 = E.quoteAt(12.5, C0, P, 0.3);
  const low5 = E.quoteAt(12.5, stack(0.5), P, -0.3), down5 = (v) => Math.floor(v / 5 + 1e-9) * 5, place = (fl) => down5(995 * Math.pow(fl / 995, 0.3));
  ok(E.quoteAt(12.5, C0, P, 0) === 995 && E.floorTotal(12.5, C0, P) === 625 && E.floorTotal(12.5, C2, P) === 750 && E.floorTotal(12.5, stack(0.5), P) === 940
    && low0 === 865 && low2 === 910 && low5 === 975 && low0 === place(625) && low2 === place(750) && low5 === place(940)
    && E.quoteAt(12.5, stack(0.5), P, -1) === 940 && E.quoteAt(12.5, C0, P, -1) === 625 && up2 === up0 && up0 === 1065,
    "-30% at 12.5 is three tenths of the way from the Median (RM 995) to the Floor: RM 865 over a COGS Floor of RM 625, RM 910 over RM 750 (a share of 0.2) and RM 975 over RM 940 (0.5); -100% is that Floor; +30% (RM 1,065, toward the Ceiling) does not move: " + JSON.stringify([low0, low2, E.quoteAt(12.5, stack(0.5), P, -0.3), up0, up2]));

  /* 4. THE SHARE, FROM ROWS */
  const sales = [
    { rid: "a", qty: 80, deliveredQty: 80, total: 8000, cash: 8000 },
    { rid: "b", qty: 4, deliveredQty: 4, total: 200, goodwill: true },
    { rid: "c", qty: 2, deliveredQty: 2, total: 200, defaulted: true },
    { rid: "d", qty: 5, deliveredQty: 5, total: 500, cash: 500, coverUnits: 1 },
    { rid: "e", qty: 3, deliveredQty: 3, total: 300, rebate: true, rebateKg: 3 },
    { rid: "f", qty: 9, deliveredQty: 9, total: 450, goodwill: true, cancelled: true },
    { rid: "g", qty: 7, deliveredQty: 7, total: 70, goodwill: true, product: "oil" },
    { rid: "h", qty: 6, deliveredQty: 6, total: 600, cash: 600 }];
  const ctx = (rule) => ({ B: { sales, defaultProd: "salt" }, W: { selfUse: 10, soldUnits: 100 }, R: { RULES: { nrsFloor: rule } } });
  const all = S.nrsShare(ctx({ salt: { shortfall: true, gifts: true, writtenOff: true } }), "salt");
  ok(all && all.shortfall === 10 && all.gifts === 5 && all.writtenOff === 2 && all.paid === 93 && all.share === +(17 / 93).toFixed(6),
    "shortfall 10, gifts and cover 5, written off 2 over 93 paid for, the 3 settled in kind among them: " + JSON.stringify(all));
  const only = (k) => { const r = S.nrsShare(ctx({ salt: k }), "salt"); return r ? r.share : null; };
  ok(only({ shortfall: true }) === +(10 / 93).toFixed(6) && only({ gifts: true }) === +(5 / 93).toFixed(6) && only({ writtenOff: true }) === +(2 / 93).toFixed(6) && only({}) === null,
    "each category counts only where the rule switches it on: " + JSON.stringify([only({ shortfall: true }), only({ gifts: true }), only({ writtenOff: true }), only({})]));
  ok(S.nrsShare(ctx({ oil: { shortfall: true } }), "salt") === null && S.nrsShare(ctx(undefined), "salt") === null
    && JSON.stringify(RULES.RULES.nrsFloor) === JSON.stringify({ salt: { shortfall: true, gifts: false, writtenOff: true } }),
    "a book the rule does not name has no share, and the rule names salt alone, gifts out since the profit engine's Floor (16 Dec 2026): " + JSON.stringify(RULES.RULES.nrsFloor));

  /* 5. THE FROZEN BOOK: SALT ALONE, AND EVERY READER THE SAME FLOOR */
  const book = JSON.parse(fs.readFileSync(FROZEN_BOOK, "utf8"));
  const by = pricingFromBook(book, Date.parse("2026-10-16T04:00:00Z")).byProduct, salt = by.salt, n = salt.inputs.cost.nrs || { share: NaN };
  const K = E.costStack(salt.inputs.cost), up5 = (v) => Math.ceil(v / 5 - 1e-6) * 5;
  let offFloor = 0, offDrafter = 0, under = 0, m = 0;
  for (const q of Object.keys(salt.floors).map(Number)) {
    m++;
    /* 16 Dec 2026, the profit engine's Floor: and over one less money on credit (test/profit-floor.mjs holds it) */
    if (salt.floors[q].floor !== up5(+(K.effEx * (1 + n.share) / (1 - (K.credit || 0)) * q).toFixed(2))) offFloor++;
    if (!(salt.floors[q].floor > up5(+(K.effEx * q).toFixed(2)) - 1e-9)) under++;
    const d = floorFor({ pricing: { byProduct: by } }, "salt", q);
    if (!d || d.floor !== salt.floors[q].floor || d.cost !== +(K.effEx * q).toFixed(2)) offDrafter++;
  }
  ok(n && n.share > 0 && Math.abs(n.share - (n.shortfall + n.writtenOff) / n.paid) < 1e-4 && m > 5 && offFloor === 0 && under === 0 && K.floorEx === +(K.effEx * (1 + n.share) / (1 - (K.credit || 0))).toFixed(6),
    "on the frozen book salt's floors are COGS times (1 + its measured share, gifts out since 16 Dec 2026) over (1 - its credit) up to the next RM 5: " + JSON.stringify({ n, m, offFloor, under, effEx: K.effEx, floorEx: K.floorEx }));
  ok(offDrafter === 0, "the drafter's floor is the snapshot's at every salt size, and its cost stays COGS times the size: " + offDrafter + " of " + m + " differ");
  /* 6. THE PAGE HANDS THE ENGINE THE SAME WALK: the desk's own pxInputs() carries the share pricing() reads from the book alone */
  const { openMaster } = await import("../tools/payload.mjs");
  const { w } = await openMaster(process.env.SALT_MASTER || undefined);
  const page = JSON.parse(String(w.eval("(function(){var k=PROD;PROD='salt';recompute();var r=JSON.stringify(pxInputs().nrs||null);PROD=k;recompute();return r;})()")));
  ok(page && JSON.stringify(page) === JSON.stringify(salt.inputs.cost.nrs),
    "the page's own inputs carry the share the engine reads from the book alone: " + JSON.stringify(page));
  const others = Object.keys(by).filter((p) => p !== "salt");
  /* 16 Dec 2026, the profit engine's Floor: oil and rice carry his fixed 20% (ask 9), candy and gas none; none of them a measured share */
  ok(others.length >= 3 && others.every((p) => { const x = by[p].inputs.cost.nrs; return ["oil", "rice"].includes(p) ? x && x.fixed === true && x.share === 0.2 : !x; }),
    "no other book carries a measured share; oil and rice his fixed 20%: " + JSON.stringify(others.map((p) => [p, by[p].inputs.cost.nrs || null])));
}
