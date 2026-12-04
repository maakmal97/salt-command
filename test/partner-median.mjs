/* test/partner-median.mjs: his decision of 04 Dec 2026, EVERY SALT SALE CARRIES THE DAY'S MEDIAN. A partner's row counts toward his reward only
   over the Median of its day at its own size (test/partner-reward.mjs), so the drafter stamps it on every salt sale, whoever buys it, beside their
   own price: medRM, the engine's medianAt off the pricing snapshot (quoteAt at nought, the day's market move and price test in the policy), and
   medQty, the size it was read at.
   1. medianAt: salt's Median with the day's move in it, at any size; null on a stated board (oil), off a snapshot with no inputs, or at no size.
   2. listStamp, under listRM's own conditions: a salt sale from the switch carries the Median at its size, a partner's and a stranger's alike;
      one before the switch, an oil sale and a sale of no size carry none. The drafter's new row carries it.
   3. The fold: a restated size takes the Median for the new size off the same snapshot; at the same size, on a restated party or on a restated
      total alone the stamp stands; a row moved to oil loses it; a row with no stamp stays without.
   Every code is invented. Mutations: test/partner-median.mutations.json. */
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { frozenBook } from "./frozen.mjs";

export async function run({ ok }) {
  const E = (await import("../engine/pricing.mjs")).default;
  const RULES = (await import("../engine/rules.mjs")).default;
  const DR = await import("../src/drafter.js");
  const J = JSON.stringify;
  const REPO = join(import.meta.dirname, "..");

  /* salt on his three curves at the supplier's RM 700 for 12.5, COGS RM 60 a unit with the Floor carrying 20%, the day's move +10 points; oil a board */
  const costIn = (c, share, prod = "salt") => Object.assign({ prod, lockOn: false, lockState: { state: "none", lock: null }, lockBase: null, over: { cost: null, shrink: null },
    lot: { qty: 12.5, total: c * 12.5, rate: c, date: "2026-11-20" }, quoteRate: c, repl: c, freightRate: 0, meanLot: 12.5, leak: null,
    costBasis: { freightPerTrip: { rm: 0 }, txnPerDelivery: { rm: 0 }, deliveredShare: { v: 0 } }, attrib: 1, shrinkRate: 0, avgDel: { n: 0, mean: 0 },
    costRule: { kind: "latestCogs" }, latest: { quote: c * 12.5, freight: 0, units: 12.5, rate: c } }, share == null ? {} : { nrs: { share } });
  const pol = (p, extra) => Object.assign({ LADDER: { ...RULES.LADDER, ...(RULES.LADDER_BY[p] || {}) }, floorTo: RULES.RULES.floorTo, minPerUnit: 0, timePerOrder: 0, lotFloor: {},
    tierRule: RULES.TIER_RULE[p], boardSizes: RULES.TIER_RULE[p].rungs }, extra || {});
  const P = pol("salt", { market: 0.1 }), K = E.costStack(costIn(60, 0.2));
  const PRICING = { v: "v900", byProduct: {
    salt: { stockCost: 60, floors: {}, inputs: { cost: costIn(60, 0.2), policy: P }, sizes: [1, 2, 12.5], cards: { "CX1-ZED": [], "CP1-ZED": [] }, partners: ["CP1-ZED"], lift: { "CP1-ZED": "partner" } },
    oil: { stockCost: 7, floors: {}, inputs: { cost: costIn(7, null, "oil"), policy: pol("oil") }, sizes: [10], cards: {} } } };

  /* 1. medianAt */
  const med = (q) => E.medianAt(PRICING, "salt", q), still = (q) => E.quoteAt(q, K, pol("salt"), 0);
  const withMove = [1, 2, 12.5].map(med), want = [1, 2, 12.5].map((q) => E.quoteAt(q, K, P, 0));
  ok(J(withMove) === J(want) && withMove.every((v) => v > 0) && med(12.5) > still(12.5)
    && E.medianAt(PRICING, "oil", 10) === null && E.medianAt({ byProduct: { salt: { cards: {} } } }, "salt", 1) === null && med(0) === null && E.medianAt(null, "salt", 1) === null,
    "medianAt is salt's Median at its size with the day's move in it (RM " + med(12.5) + " at 12.5 against RM " + still(12.5) + " with none), and nothing on oil's board, off a snapshot with no inputs or at no size: " + J({ withMove, still: [1, 2, 12.5].map(still) }));

  /* 2. listStamp and the drafter */
  const scheme = { stated: { salt: { margin: 500, associate: { margin: 470, r3Hurdle: 1.2, times: 10, since: "2026-10-20" } } } };
  const book = { version: "v900", sales: [], purchases: [], pricing: PRICING,
    state: { REWARD: scheme, roster: ["CX1-ZED", "CP1-ZED", "CP1-ZED-R"], associates: ["CP1-ZED"], partners: ["CP1-ZED"], PRODUCTS: { salt: { name: "Salt" }, oil: { name: "Oil" } }, OPEN: { byKey: {}, position: {} } } };
  const stamp = (row) => DR.listStamp(Object.assign({}, row), book);
  const sale = (customer, qty, date, product) => ({ customer, product: product || "salt", qty, total: 100 * qty, date: date || "2026-12-05" });
  const pS = stamp(sale("CP1-ZED", 12.5)), sS = stamp(sale("CX1-ZED", 2)), rS = stamp(sale("CP1-ZED-R", 1));
  const old = stamp(sale("CX1-ZED", 1, "2026-10-19")), oil = stamp(sale("CX1-ZED", 10, null, "oil")), none = stamp(sale("CX1-ZED", 0));
  ok(pS.medRM === med(12.5) && pS.medQty === 12.5 && sS.medRM === med(2) && sS.medQty === 2 && rS.medRM === med(1) && rS.medQty === 1,
    "a salt sale from the switch carries the day's Median at its size, a partner's, his -R account's and a stranger's alike: " + J([pS, sS, rS].map((r) => [r.customer, r.medRM, r.medQty])));
  ok(!("medRM" in old) && !("medQty" in old) && !("medRM" in oil) && !("medQty" in oil) && !("medRM" in none),
    "a sale before the switch, an oil sale and a sale of no size carry none: " + J([old, oil, none].map((r) => [r.medRM, r.medQty])));
  const drafted = DR.draftRow({ at: "2026-12-05T01:00:00.000Z", payload: { mode: "new", product: "salt", direction: "SELL", party: "CX1-ZED", date: "2026-12-05", qty: 2, total: 260, cash: 0, kg: 0 } }, book);
  ok(drafted.row && drafted.row.medRM === med(2) && drafted.row.medQty === 2, "the drafter's new row carries it: " + J(drafted.row && [drafted.row.medRM, drafted.row.medQty]));

  /* 3. THE FOLD, on the frozen book with six stamped rows of invented customers */
  const ENG = await import("../engine/apply.mjs"), { nextRid } = await import("../tools/rid.mjs"), { sortBook } = await import("../tools/sort-ledger.mjs");
  const FOLD = await import(pathToFileURL(join(REPO, "tools", "fold.mjs")).href + "?partnermedian");
  const ctx = Object.create(FOLD.planCtx, { nextRid: { value: nextRid }, sortBook: { value: sortBook }, reward: { value: null }, today: { value: "2031-01-09" }, pricing: { value: PRICING } });
  const fb = frozenBook();
  fb.roster.push("CX1-ZED", "CX2-ZED");
  const row = (rid, more) => Object.assign({ rid, customer: "CX1-ZED", product: "salt", date: "2031-01-02", qty: 1, total: 150, cash: 0, deliveredQty: 0, medRM: 999, medQty: 1 }, more);
  const bare = row("s9106");
  delete bare.medRM; delete bare.medQty;
  fb.sales.push(row("s9101"), row("s9102"), row("s9103"), row("s9104"), row("s9105"), bare);
  const restate = (id, rid, fields) => ({ id, status: "approved", collection: "sales", amends: rid, amendKind: "Correction", row: {},
    entry: { at: id, payload: { mode: "amend", kind: "Correction", direction: "SELL", date: "2031-01-03", fields } } });
  const T = (k) => "2031-01-03T0" + k + ":00:00.000Z";
  const st = { ok: true, count: 6, approved: [restate(T(1), "s9101", { qty: 2, total: 260 }), restate(T(2), "s9102", { total: 160 }), restate(T(3), "s9103", { party: "CX2-ZED" }),
    restate(T(4), "s9104", { qty: 1, total: 170 }), restate(T(5), "s9105", { product: "oil", qty: 10, total: 130 }), restate(T(6), "s9106", { qty: 2, total: 260 })] };
  const res = ENG.applyBatch(fb, st, { version: "v9999", rows: {} }, ctx);
  const got = (rid) => (res.ok ? res.book.sales.find((s) => s.rid === rid) : null) || {};
  ok(res.ok && got("s9101").medRM === med(2) && got("s9101").medQty === 2,
    "a restated size takes the day's Median for the new size off the same snapshot: " + J(res.ok ? [got("s9101").qty, got("s9101").medRM, got("s9101").medQty] : res.problems));
  ok(res.ok && got("s9102").medRM === 999 && got("s9103").medRM === 999 && got("s9103").customer === "CX2-ZED" && got("s9104").medRM === 999 && got("s9104").total === 170,
    "on a restated total alone, a restated party at the same size, or a size restated to itself, the stamp stands: " + J(res.ok ? ["s9102", "s9103", "s9104"].map((r) => [got(r).medRM, got(r).medQty]) : res.problems));
  ok(res.ok && got("s9105").product === "oil" && !("medRM" in got("s9105")) && !("medQty" in got("s9105")) && !("medRM" in got("s9106")) && got("s9106").qty === 2,
    "a row moved to oil loses its stamp, and a row with none stays without: " + J(res.ok ? [got("s9105").product, got("s9105").medRM, got("s9106").medRM] : res.problems));
}
