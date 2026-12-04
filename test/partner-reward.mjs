/* test/partner-reward.mjs: his decision of 04 Dec 2026, A PARTNER'S ROW COUNTS TOWARD HIS REWARD ONLY ABOVE THE MEDIAN. From the scheme's day
   (REWARD.stated.salt.partner.since), a row read for a partner, his own, his -R resale or a referee's in its first week for him, counts only when its
   goods sit STRICTLY over the day's Median stamped on it at its own size (medRM, medQty; test/partner-median.mjs). A row dated before the day stands,
   and so does an undated one; on or after it, no stamp or a stamp at another size counts nothing.
   1. The walk: his own row before the day under the Median counts; at the Median exactly, nothing; RM 5 over, its full margin; his -R row over, full;
      unstamped or stamped at another size, nothing; an undated row stands; a referee's first-week row takes the same test on its own stamp; with no
      day named nothing is gated; a non-partner under the Median is unchanged.
   2. His reading and the verdict: an order at the Median reaches nothing and adds no margin; over it, its full margin and the cross; with no day it is
      read as on the day; before the day it counts; a cross that fell under is cleared on the return leg.
   3. Accept (the Desk's preview, its book a mirror): under the Median no word and no rwdStep; over it, cross and the step promised.
   4. The Desk: the master names the day, and its own walk gates as the engine's does (rewardBookView carries the partners).
   5. On the frozen and the live book, the rows before the day: each partner's earned and crossings are the ungated walk's, nothing is gated, and a
      fold pass raises no STALE; a fold that touches a partner's unstamped row on or after the day says it counts nothing.
   Every code made up for it is invented. Mutations: test/partner-reward.mutations.json. */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { FROZEN_BOOK, LIVE_BOOK, frozenBook } from "./frozen.mjs";

class KV {
  constructor() { this.m = new Map(); }
  async put(k, v) { this.m.set(k, v); }
  async get(k, type) { if (!this.m.has(k)) return null; const raw = this.m.get(k); return type === "json" ? JSON.parse(raw) : raw; }
  async delete(k) { this.m.delete(k); }
  async list({ prefix = "" } = {}) { return { keys: [...this.m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; }
}
const mirror = (state, sales, purchases, ver) => ({ prepare(q) {
  const all = async (b) => /FROM entry/.test(q) ? { results: (b === "sales" ? sales : b === "purchases" ? purchases : []).map((r) => ({ doc: JSON.stringify(r) })) }
    : /FROM state/.test(q) ? { results: Object.entries(state).map(([key, v]) => ({ key, doc: JSON.stringify(v) })) } : { results: [] };
  const first = async () => (/FROM snapshot/.test(q) ? { v: ver, stamped: null } : null);
  return { bind: (...a) => ({ all: () => all(a[0]), first, run: async () => ({ meta: { changes: 0 } }) }), all: () => all(null), first, run: async () => ({ meta: { changes: 0 } }) };
} });

export async function run({ ok }) {
  const E = (await import("../engine/position.mjs")).default;
  const PE = (await import("../engine/pricing.mjs")).default;
  const RULES = (await import("../engine/rules.mjs")).default;
  const { rewardReading, rewardCrossOf, rwdOf } = await import("../engine/stages.mjs");
  const J = JSON.stringify;
  const REPO = join(import.meta.dirname, "..");
  const PA = "CP1-ZED", SA = "CA1-ZED", RF = "CR1-ZED", SINCE = "2026-12-01";
  const scheme = (since) => ({ stated: { salt: { margin: 500, associate: { margin: 470, r3Hurdle: 1.2, times: 10, since: "2026-10-20" }, ...(since ? { partner: { since } } : {}) } } });
  const open0 = (share = 0) => ({ earned: 0, share, upTo: "s0", on: "2026-10-20" });
  const LOT50 = { rid: "p1", product: "salt", date: "2026-10-01", receivedOn: "2026-10-01", qty: 12.5, total: 625, cash: 625 };   /* RM 50 a unit: a step of RM 500 */
  const paid = (rid, customer, date, total, stamp) => Object.assign({ rid, customer, product: "salt", qty: 12.5, total, cost: 625, cash: total, deliveredQty: 12.5,
    deliveredOn: date || "2026-12-03", paidOn: date || "2026-12-03" }, date ? { date } : {}, stamp || {});
  const S = (med, q = 12.5) => ({ medRM: med, medQty: q });
  const book = (since, sales, share = 0) => ({ sales, purchases: [LOT50], state: { REWARD: scheme(since), REWARD_OPEN: { [PA]: open0(share), [SA]: open0() },
    associates: [PA, SA], partners: [PA], roster: [PA, PA + "-R", SA, SA + "-R", RF], INTRODUCTIONS: [{ by: PA, customer: RF, since: "2026-12-02", days: 7 }],
    PEOPLE: { departed: [] }, PRODUCTS: { salt: { reward: true } }, PROD_OPENING: { salt: { qty: 0, costPerKg: null } } } });
  const rows = [
    paid("s101", PA, "2026-11-20", 750, S(1000)),        /* before the day, under the Median: counts RM 125 */
    paid("s102", PA, "2026-12-02", 1000, S(1000)),       /* at the Median exactly: nothing */
    paid("s103", PA, "2026-12-02", 1005, S(1000)),       /* RM 5 over: RM 380 */
    paid("s104", PA + "-R", "2026-12-03", 1005, S(1000)), /* his -R resale, over: RM 380 */
    paid("s105", PA, "2026-12-03", 900),                 /* no stamp: nothing */
    paid("s106", PA, "2026-12-03", 1100, S(1000, 6.25)), /* a stamp at another size: nothing */
    paid("s107", PA, null, 800),                         /* undated, an old row: RM 175 */
    paid("s108", RF, "2026-12-03", 950, S(1000)),        /* his referee's first week, under: nothing */
    paid("s109", RF, "2026-12-04", 1050, S(1000)),       /* his referee's first week, over: RM 425 */
    paid("s110", SA, "2026-12-02", 1000, S(1000)),       /* a non-partner at the Median: RM 375 */
    paid("s111", SA, "2026-12-03", 900)                  /* a non-partner, unstamped: RM 275 */
  ];

  /* 1. THE WALK */
  const g = E.rewardWalk(book(SINCE, rows), PA), u = E.rewardWalk(book(null, rows), PA), sa = E.rewardWalk(book(SINCE, rows), SA), sa0 = E.rewardWalk(book(null, rows), SA);
  ok(g && g.counted === 1485 && J(g.gated) === J(["s102", "s108"]) && J(g.unstamped) === J(["s105", "s106"]) && g.r3.rows === 1,
    "his walk counts his row before the day under the Median (RM 125), his RM 5 over (RM 380), his -R row over (RM 380), an undated row (RM 175) and his referee's first-week row over (RM 425); at the Median, unstamped, stamped at another size and his referee's row under count nothing: "
      + J(g && { counted: g.counted, gated: g.gated, unstamped: g.unstamped, r3: g.r3 }));
  ok(u && u.counted === 2935 && !("gated" in u) && !("unstamped" in u) && sa && sa0 && sa.counted === 650 && sa.counted === sa0.counted && !("gated" in sa),
    "with no day named nothing is gated, and a non-partner's rows under the Median count as they always did: " + J({ ungated: u && u.counted, nonPartner: sa && [sa.counted, sa0.counted] }));

  /* 2. HIS READING AND THE VERDICT (the walk above, RM 485 carried towards a RM 500 step after two units) */
  const bk = book(SINCE, rows);
  const read = (goods, more) => (rewardReading(bk, PA, Object.assign({ qty: 12.5, goods, unitCost: 50, med: 1000, day: "2026-12-05" }, more || {})).order || {});
  const at = read(1000), over = read(1005), noDay = read(1000, { day: undefined }), early = read(900, { day: "2026-11-30" }), other = rewardReading(bk, SA, { qty: 12.5, goods: 1000, unitCost: 50, med: 1000, day: "2026-12-05" }).order || {};
  ok(at.under === true && at.reaches === false && at.margin === 0 && over.under === undefined && over.margin === 380 && over.reaches === true
    && noDay.under === true && early.under === undefined && early.margin === 275 && other.under === undefined && other.margin === 375,
    "his reading: at the Median it reaches nothing and adds no margin, RM 5 over it adds RM 380 and crosses, with no day it is read as on the day, before the day it counts, and a non-partner is not read against it: "
      + J({ at, over: [over.margin, over.reaches], noDay: noDay.under, early: [early.under, early.margin], other: [other.under, other.margin] }));
  const xAt = rewardCrossOf(bk, PA, 12.5, 1000, 50, { med: 1000, day: "2026-12-05" }), xOver = rewardCrossOf(bk, PA, 12.5, 1005, 50, { med: 1000, day: "2026-12-05" });
  const pend = (rid, total) => ({ rid, customer: PA, product: "salt", date: "2026-12-05", qty: 12.5, total, cost: 625, cash: 0, deliveredQty: 0, medRM: 1000, medQty: 12.5 });
  const bk2 = book(SINCE, rows.concat([pend("s120", 1000), pend("s121", 1005)]));
  ok(xAt.cross === false && xOver.cross === true && rwdOf(bk2, bk2.sales.find((s) => s.rid === "s120"), "cross") === null && rwdOf(bk2, bk2.sales.find((s) => s.rid === "s121"), "cross") === undefined,
    "the verdict takes the Median and the day through: none at the Median, cross over it, and on the return leg a cross that fell under is cleared while one over it stands: " + J([xAt, xOver]));

  /* 3. ACCEPT, through the Desk's preview on a mirror: COGS RM 60 a unit with the Floor carrying 20%, his opening 90% of a RM 600 step */
  {
    const O = await import("../stmt/orders.js"), stmtW = (await import("../stmt/worker.js")).default, { previewOrder } = await import("../src/orders.js");
    const costIn = (c, share) => Object.assign({ prod: "salt", lockOn: false, lockState: { state: "none", lock: null }, lockBase: null, over: { cost: null, shrink: null },
      lot: { qty: 12.5, total: c * 12.5, rate: c, date: "2026-11-20" }, quoteRate: c, repl: c, freightRate: 0, meanLot: 12.5, leak: null,
      costBasis: { freightPerTrip: { rm: 0 }, txnPerDelivery: { rm: 0 }, deliveredShare: { v: 0 } }, attrib: 1, shrinkRate: 0, avgDel: { n: 0, mean: 0 },
      costRule: { kind: "latestCogs" }, latest: { quote: c * 12.5, freight: 0, units: 12.5, rate: c } }, { nrs: { share } });
    const P = { LADDER: { ...RULES.LADDER }, floorTo: RULES.RULES.floorTo, minPerUnit: 0, timePerOrder: 0, lotFloor: {}, tierRule: RULES.TIER_RULE.salt, boardSizes: RULES.TIER_RULE.salt.rungs };
    const K = PE.costStack(costIn(60, 0.2)), sizes = [1, 6.25, 12.5];
    const PRICING = { v: "v900", byProduct: { salt: { stockCost: 60, floors: Object.fromEntries(sizes.map((q) => [String(q), { floor: PE.floorTotal(q, K, P) }])), inputs: { cost: costIn(60, 0.2), policy: P },
      sizes, cards: { [PA]: sizes.map((q) => [q, PE.quoteAt(q, K, P, "partner")]) }, partners: [PA], lift: { [PA]: "partner" } } } };
    const LOT60 = { rid: "p1", product: "salt", date: "2026-10-01", receivedOn: "2026-10-01", qty: 12.5, total: 750, cash: 750 };
    const state = { REWARD: scheme(SINCE), REWARD_OPEN: { [PA]: open0(0.9) }, associates: [PA], partners: [PA], roster: [PA, PA + "-R"], INTRODUCTIONS: [], PEOPLE: { departed: [] },
      PRODUCTS: { salt: { reward: true } }, PROD_OPENING: { salt: { qty: 0, costPerKg: null } }, PRICING, OPEN: { byKey: {}, position: {} } };
    const skv = new KV(), senv = { STMT: skv, STMT_DESK_KEY: "desk-key" }, dkv = new KV();
    await dkv.put("stmt-users", J({ "cpab-cdef": PA }));
    const denv = { SALT_QUEUE: dkv, STMT_DESK_KEY: "desk-key", STMT_SITE: { fetch: (url, init) => stmtW.fetch(new Request(url, init), senv) }, SALT_LEDGER: mirror(state, [], [LOT60], "v900") };
    const place = async (total) => (await O.placeOrder(senv, "cpab-cdef", { product: "salt", qty: 12.5, mode: "collect", unit: total / 12.5, total, week: "" })).order;
    const m = PE.medianAt(PRICING, "salt", 12.5), oAt = await place(m), oOver = await place(m + 5);
    const now = new Date("2026-12-05T02:00:00Z"), vAt = await previewOrder(denv, oAt.id, { delivery: 0 }, now), vOver = await previewOrder(denv, oOver.id, { delivery: 0 }, now);
    ok(m === 1000 && vAt.ok && vAt.rwd === null && vAt.row && vAt.row.rwdStep === undefined && vAt.row.medRM === 1000 && vAt.reward && vAt.reward.order && vAt.reward.order.under === true
      && vOver.ok && vOver.rwd === "cross" && vOver.row && vOver.row.rwdStep === 600,
      "his Accept at the day's Median (RM 1,000 at 12.5) promises nothing, no word and no rwdStep; RM 5 over it, the cross and the RM 600 step: "
        + J({ m, at: vAt.ok ? [vAt.rwd, vAt.row.rwdStep, vAt.row.medRM, vAt.reward && vAt.reward.order] : vAt.error, over: vOver.ok ? [vOver.rwd, vOver.row.rwdStep] : vOver.error }));
  }

  /* 4 and 5: THE DESK, THE FROZEN BOOK AND THE LIVE BOOK */
  const { openMaster } = await import("../tools/payload.mjs");
  const { w } = await openMaster(process.env.SALT_MASTER || undefined);
  const rd = (x) => JSON.parse(String(w.eval("JSON.stringify(" + x + ")")));
  const REWARD = rd("REWARD"), day = REWARD && REWARD.stated && REWARD.stated.salt && REWARD.stated.salt.partner && REWARD.stated.salt.partner.since;
  ok(typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day), "the master's REWARD names the day a partner's row is first read against the Median: " + J(day));
  const after = day ? new Date(Date.parse(day + "T00:00:00Z") + 864e5).toISOString().slice(0, 10) : "2099-01-01";
  const deskP = (book0) => (book0.partners || [])[0];
  const P0 = deskP(JSON.parse(readFileSync(FROZEN_BOOK, "utf8")));
  w.eval(`setProd('salt');sales.push(${J({ rid: "s99950", customer: P0, product: "salt", date: after, qty: 1, total: 100, cost: 50, cash: 100, deliveredQty: 1, deliveredOn: after, paidOn: after, medRM: 100, medQty: 1 })});recompute();`);
  const deskWalk = rd(`rewardWalkOf(${J(P0)})`);
  const nodeBook = rd("({sales:sales,purchases:purchases,state:{REWARD:REWARD,REWARD_OPEN:typeof REWARD_OPEN!=='undefined'?REWARD_OPEN:{},PRODUCTS:PRODUCTS,PROD_OPENING:PROD_OPENING,associates:typeof associates!=='undefined'?associates:[],partners:typeof partners!=='undefined'?partners:[],INTRODUCTIONS:INTRODUCTIONS,PEOPLE:PEOPLE,R0_NETWORK:typeof R0_NETWORK!=='undefined'?R0_NETWORK:null}})");
  const nodeWalk = E.rewardWalk(nodeBook, P0);
  ok(!!deskWalk && J(deskWalk) === J(nodeWalk) && (deskWalk.gated || []).includes("s99950"),
    "the Desk's own walk is the engine's over a book that names the partners, so his row at the Median after the day is gated there too: " + J({ desk: deskWalk && deskWalk.gated, engine: nodeWalk && nodeWalk.gated }));

  const ENG = await import("../engine/apply.mjs"), { nextRid } = await import("../tools/rid.mjs"), { sortBook } = await import("../tools/sort-ledger.mjs");
  const FOLD = await import(pathToFileURL(join(REPO, "tools", "fold.mjs")).href + "?partnerreward");
  const ctxOf = (reward) => Object.create(FOLD.planCtx, { nextRid: { value: nextRid }, sortBook: { value: sortBook }, reward: { value: reward }, today: { value: day || "2026-12-04" } });
  const ungatedScheme = JSON.parse(J(REWARD)); if (ungatedScheme.stated && ungatedScheme.stated.salt) delete ungatedScheme.stated.salt.partner;
  const before = (b) => Object.assign({}, b, { sales: (b.sales || []).filter((s) => !s.date || s.date < day) });
  const engineBook = (b, sch) => ({ sales: b.sales || [], purchases: b.purchases || [], state: Object.assign({}, b, { REWARD: sch }) });
  const sell = (id, row) => ({ id, status: "approved", collection: "sales", row: Object.assign({ product: "salt" }, row) });
  const notes = (id) => ({ version: "v9999", rows: { [id]: { note: "note " + id } } });
  const dayBefore = day ? new Date(Date.parse(day + "T00:00:00Z") - 864e5).toISOString().slice(0, 10) : "2026-12-03";
  const checkBook = (name, raw) => {
    const b = before(raw), out = { name, partners: (b.partners || []).length, same: 0, gated: 0, stale: 0, folded: 0 };
    for (const p of b.partners || []) {
      const gw = E.rewardWalk(engineBook(b, REWARD), p), uw = E.rewardWalk(engineBook(b, ungatedScheme), p);
      if (gw && uw && (gw.error ? gw.error === uw.error : gw.earned === uw.earned && J(gw.crossings) === J(uw.crossings))) out.same++;
      out.gated += ((gw && gw.gated) || []).length + ((gw && gw.unstamped) || []).length;
      const res = ENG.applyBatch(JSON.parse(J(b)), { ok: true, count: 1, approved: [sell(dayBefore + "T01:00:00.000Z", { customer: p, date: dayBefore, qty: 1, total: 100, cost: 50, cash: 0, deliveredQty: 0 })] },
        notes(dayBefore + "T01:00:00.000Z"), ctxOf(REWARD));
      if (res.ok) out.folded++;
      out.stale += res.ok ? res.moves.filter((x) => typeof x === "string" && x.startsWith("STALE")).length : 1;
    }
    return out;
  };
  const fz = checkBook("frozen", JSON.parse(readFileSync(FROZEN_BOOK, "utf8"))), lv = checkBook("live", JSON.parse(readFileSync(LIVE_BOOK, "utf8")));
  ok([fz, lv].every((x) => x.partners > 0 && x.same === x.partners && x.gated === 0 && x.stale === 0 && x.folded === x.partners),
    "on the frozen and the live book, their rows before the day, each partner's earned and crossings are the ungated walk's, nothing is gated, and a fold pass raises no STALE: " + J([fz, lv]));

  /* a fold touching a partner's unstamped row after the day says it counts nothing */
  const fb = frozenBook();
  fb.roster.push("CP9-ZED", "CP9-ZED-R"); fb.associates.push("CP9-ZED"); fb.partners = (fb.partners || []).concat(["CP9-ZED"]);
  fb.REWARD_OPEN["CP9-ZED"] = { earned: 0, share: 0, upTo: "s" + Math.max(...fb.sales.map((s) => E.rewardRid(s.rid))), on: "2026-10-20" };
  const said = ENG.applyBatch(fb, { ok: true, count: 1, approved: [sell(after + "T01:00:00.000Z", { customer: "CP9-ZED", date: after, qty: 1, total: 100, cost: 50, cash: 100, deliveredQty: 1, deliveredOn: after, paidOn: after })] },
    notes(after + "T01:00:00.000Z"), ctxOf(REWARD));
  const line = said.ok ? said.moves.find((x) => typeof x === "string" && x.startsWith("partner: ")) : null;
  ok(!!line && /of CP9-ZED carries no Median stamp at its size, so it counts nothing toward CP9-ZED's reward/.test(line),
    "a fold that books a partner's row after the day with no Median stamp says it counts nothing: " + J(said.ok ? line : said.problems));
}
