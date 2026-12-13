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
import { orderBook } from "./orderbook-harness.mjs";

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
  /* Fable's review: RM 485 carried past a step fallen to RM 400 after a cheaper lot (RM 40 a unit, landed after his rows): an order at the Median
     adds nothing, so it reaches nothing, though what he carries is past the step */
  const LOT40 = { rid: "p2", product: "salt", date: "2026-12-06", receivedOn: "2026-12-06", qty: 50, total: 2000, cash: 2000 };
  const bkC = Object.assign({}, bk, { purchases: [LOT50, LOT40] }), wC = E.rewardWalk(bkC, PA);
  const cAt = rewardReading(bkC, PA, { qty: 12.5, goods: 1000, unitCost: 40, med: 1000, day: "2026-12-07" }).order || {};
  const xC = rewardCrossOf(bkC, PA, 12.5, 1000, 40, { med: 1000, day: "2026-12-07" });
  ok(wC && wC.step === 400 && wC.progress === 485 && cAt.under === true && cAt.margin === 0 && cAt.reaches === false && xC.cross === false,
    "carried RM 485 past a step fallen to RM 400, his order at the Median still reaches nothing, and the verdict promises nothing: " + J({ step: wC && wC.step, progress: wC && wC.progress, cAt, xC }));
  /* Fable's review: his referee's first-week row and order are read against the Median too, for the R3 words on his card */
  const r3Row = (rid) => (rewardReading(bk, RF, { rid }).r3For || {});
  const r3Ord = (goods) => (rewardReading(bk, RF, { qty: 12.5, goods, unitCost: 50, med: 1000, day: "2026-12-05" }).r3For || {});
  ok(r3Row("s108").by === PA && r3Row("s108").counts === false && r3Row("s109").counts === true && r3Ord(1000).counts === false && r3Ord(1005).counts === true,
    "his referee's first-week row under the Median (s108) and an order at it count nothing toward him; s109 and an order RM 5 over count: " + J([r3Row("s108"), r3Row("s109").counts, r3Ord(1000).counts, r3Ord(1005).counts]));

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
    const skv = new KV(), sbk = orderBook({}), senv = { ORDERBOOK: sbk.ns, STMT: skv, STMT_DESK_KEY: "desk-key" }, dkv = new KV();
    await dkv.put("stmt-users", J({ "cpab-cdef": PA }));
    const denv = { SALT_QUEUE: dkv, STMT_DESK_KEY: "desk-key", STMT_SITE: { fetch: (url, init) => stmtW.fetch(new Request(url, init), senv) }, SALT_LEDGER: mirror(state, [], [LOT60], "v900") };
    const place = async (total) => (await O.placeOrder(senv, "cpab-cdef", { product: "salt", qty: 12.5, mode: "collect", unit: total / 12.5, total, week: "" })).order;
    const m = PE.medianAt(PRICING, "salt", 12.5), oAt = await place(m), oOver = await place(m + 5);
    const now = new Date("2026-12-05T02:00:00Z"), vAt = await previewOrder(denv, oAt.id, { delivery: 0 }, now), vOver = await previewOrder(denv, oOver.id, { delivery: 0 }, now);
    ok(m === 1000 && vAt.ok && vAt.rwd === null && vAt.row && vAt.row.rwdStep === undefined && vAt.row.medRM === 1000 && vAt.reward && vAt.reward.order && vAt.reward.order.under === true
      && vOver.ok && vOver.rwd === "cross" && vOver.row && vOver.row.rwdStep === 600,
      "his Accept at the day's Median (RM 1,000 at 12.5) promises nothing, no word and no rwdStep; RM 5 over it, the cross and the RM 600 step: "
        + J({ m, at: vAt.ok ? [vAt.rwd, vAt.row.rwdStep, vAt.row.medRM, vAt.reward && vAt.reward.order] : vAt.error, over: vOver.ok ? [vOver.rwd, vOver.row.rwdStep] : vOver.error }));
    /* Fable's review: and the preview's own reading of the order over the Median, which his card draws, reaches, unmarked */
    ok(vOver.ok && vOver.reward && vOver.reward.order && vOver.reward.order.reaches === true && vOver.reward.order.under === undefined,
      "the preview's reading of his order RM 5 over the Median reaches the step, unmarked: " + J(vOver.ok ? vOver.reward && vOver.reward.order : vOver.error));
  }

  /* 4 and 5: THE DESK, THE FROZEN BOOK AND THE LIVE BOOK */
  const { openMaster } = await import("../tools/payload.mjs");
  const { w } = await openMaster(process.env.SALT_MASTER || undefined);
  const rd = (x) => JSON.parse(String(w.eval("JSON.stringify(" + x + ")")));
  const REWARD = rd("REWARD"), day = REWARD && REWARD.stated && REWARD.stated.salt && REWARD.stated.salt.partner && REWARD.stated.salt.partner.since;
  ok(typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day), "the master's REWARD names the day a partner's row is first read against the Median: " + J(day));
  /* Fable's review: the derived REWARD document the Worker reads (tools/book.mjs rewardSnapshot, written into the ledger extract) carries it */
  const { rewardSnapshot } = await import("../tools/book.mjs");
  const snapR = rewardSnapshot(w), snapDay = snapR && snapR.stated && snapR.stated.salt && snapR.stated.salt.partner && snapR.stated.salt.partner.since;
  ok(!!day && snapDay === day, "the derived REWARD document carries the partner day as the master names it: " + J({ day, snapDay }));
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
    const b = before(raw), out = { name, partners: (b.partners || []).length, same: 0, counted: 0, gated: 0, stale: 0, folded: 0 };
    for (const p of b.partners || []) {
      const gw = E.rewardWalk(engineBook(b, REWARD), p), uw = E.rewardWalk(engineBook(b, ungatedScheme), p);
      if (gw && uw && !gw.error && gw.earned === uw.earned && gw.counted === uw.counted && J(gw.crossings) === J(uw.crossings)) out.same++;
      out.counted += gw && !gw.error ? gw.counted : 0;
      out.gated += ((gw && gw.gated) || []).length + ((gw && gw.unstamped) || []).length;
      const res = ENG.applyBatch(JSON.parse(J(b)), { ok: true, count: 1, approved: [sell(dayBefore + "T01:00:00.000Z", { customer: p, date: dayBefore, qty: 1, total: 100, cost: 50, cash: 0, deliveredQty: 0 })] },
        notes(dayBefore + "T01:00:00.000Z"), ctxOf(REWARD));
      if (res.ok) out.folded++;
      out.stale += res.ok ? res.moves.filter((x) => typeof x === "string" && x.startsWith("STALE")).length : 1;
    }
    return out;
  };
  /* Fable's review: the frozen book ends on 15 Oct 2026, so its partner had nothing counted; its copy gains an invented row of his after his opening
     and before the day, unstamped, paid in full and over a step, which counts under the rule and which a gate read before the day would leave out */
  const frozen = JSON.parse(readFileSync(FROZEN_BOOK, "utf8")), fp = (frozen.partners || [])[0];
  frozen.sales.push({ rid: "s99961", customer: fp, product: "salt", date: "2026-11-15", qty: 12.5, total: 2000, cost: 750, cash: 2000, deliveredQty: 12.5, deliveredOn: "2026-11-15", paidOn: "2026-11-15" });
  const fz = checkBook("frozen", frozen), lv = checkBook("live", JSON.parse(readFileSync(LIVE_BOOK, "utf8")));
  for (const x of [fz, lv])
    ok(x.partners > 0 && x.counted > 0 && x.same === x.partners && x.gated === 0 && x.stale === 0 && x.folded === x.partners,
      "on the " + x.name + " book, its rows before the day, each partner's earned, counted and crossings are the ungated walk's, nothing is gated, and a fold pass raises no STALE: " + J(x));

  /* a fold touching a partner's unstamped row after the day says it counts nothing */
  const fb = frozenBook();
  fb.roster.push("CP9-ZED", "CP9-ZED-R"); fb.associates.push("CP9-ZED"); fb.partners = (fb.partners || []).concat(["CP9-ZED"]);
  fb.REWARD_OPEN["CP9-ZED"] = { earned: 0, share: 0, upTo: "s" + Math.max(...fb.sales.map((s) => E.rewardRid(s.rid))), on: "2026-10-20" };
  const said = ENG.applyBatch(fb, { ok: true, count: 1, approved: [sell(after + "T01:00:00.000Z", { customer: "CP9-ZED", date: after, qty: 1, total: 100, cost: 50, cash: 100, deliveredQty: 1, deliveredOn: after, paidOn: after })] },
    notes(after + "T01:00:00.000Z"), ctxOf(REWARD));
  const line = said.ok ? said.moves.find((x) => typeof x === "string" && x.startsWith("partner: ")) : null;
  ok(!!line && /of CP9-ZED carries no Median stamp at its size, so it counts nothing toward CP9-ZED's reward/.test(line),
    "a fold that books a partner's row after the day with no Median stamp says it counts nothing: " + J(said.ok ? line : said.problems));

  /* Fable's review: said from the row's mint, paid or not; a referee's first-week row under a partner introducer is read against the Median in the
     R3 line, and said unstamped for him too; and a unit whose order the gate now leaves out names the Median, never a payment undone */
  const fresh = () => {
    const b = frozenBook();
    b.roster.push("CP9-ZED", "CP9-ZED-R", "CR9-ZED"); b.associates.push("CP9-ZED"); b.partners = (b.partners || []).concat(["CP9-ZED"]);
    b.REWARD_OPEN["CP9-ZED"] = { earned: 0, share: 0, upTo: "s" + Math.max(...b.sales.map((s) => E.rewardRid(s.rid))), on: "2026-10-20" };
    b.INTRODUCTIONS = (b.INTRODUCTIONS || []).concat([{ by: "CP9-ZED", customer: "CR9-ZED", since: after, days: 7 }]);
    return b;
  };
  const movesOf = (b, id, row) => { const r = ENG.applyBatch(b, { ok: true, count: 1, approved: [sell(id, row)] }, notes(id), ctxOf(REWARD)); return r.ok ? r.moves.filter((x) => typeof x === "string") : ["refused: " + J(r.problems || r.refused)]; };
  const T5 = after + "T02:00:00.000Z", T6 = after + "T03:00:00.000Z", T7 = after + "T04:00:00.000Z", T8 = after + "T05:00:00.000Z";
  const unpaid = movesOf(fresh(), T5, { customer: "CP9-ZED", date: after, qty: 1, total: 100, cost: 50, cash: 0, deliveredQty: 0 });
  ok(unpaid.some((x) => /^partner: s\d+ of CP9-ZED carries no Median stamp at its size, so it counts nothing toward CP9-ZED's reward$/.test(x)),
    "a partner's unstamped row after the day is said to count nothing from its mint, before it is paid: " + J(unpaid.filter((x) => /^(partner|R3)/.test(x))));
  const r3At = movesOf(fresh(), T6, { customer: "CR9-ZED", date: after, qty: 12.5, total: 1000, cost: 625, cash: 0, deliveredQty: 0, medRM: 1000, medQty: 12.5 });
  const r3Bare = movesOf(fresh(), T7, { customer: "CR9-ZED", date: after, qty: 12.5, total: 1000, cost: 625, cash: 0, deliveredQty: 0 });
  ok(r3At.some((x) => /^R3: s\d+ of CR9-ZED is in their first week from \d{4}-\d{2}-\d{2}, but at or under the day's Median at its size it counts nothing toward CP9-ZED's step$/.test(x))
    && !r3At.some((x) => /counts toward CP9-ZED's step once paid/.test(x))
    && r3Bare.some((x) => /^R3: s\d+ of CR9-ZED is in their first week from \d{4}-\d{2}-\d{2}, but with no Median stamp at its size it counts nothing toward CP9-ZED's step$/.test(x))
    && r3Bare.some((x) => /^partner: s\d+ of CR9-ZED carries no Median stamp at its size, so it counts nothing toward CP9-ZED's reward$/.test(x)),
    "his referee's first-week row at the Median is said to count nothing toward him, and one with no stamp says so and is said unstamped for him: " + J([r3At, r3Bare].map((m) => m.filter((x) => /^(partner|R3)/.test(x)))));
  const gb = fresh(), top = Math.max(...gb.sales.map((s) => E.rewardRid(s.rid)));
  gb.sales.push({ rid: "s" + (top + 1), customer: "CP9-ZED", product: "salt", date: after, qty: 12.5, total: 1000, cost: 625, cash: 1000, deliveredQty: 12.5, deliveredOn: after, paidOn: after, medRM: 1000, medQty: 12.5 },
    { rid: "s" + (top + 2), customer: "CP9-ZED", product: "salt", qty: 1, total: 50, cost: 50, cash: 0, settledRM: 50, rebate: true, rebateKg: 1, goodwill: true, deliveredQty: 0, date: after, rewardOf: "s" + (top + 1), auto: true });
  const stale = movesOf(gb, T8, { customer: "CP9-ZED", date: after, qty: 1, total: 100, cost: 50, cash: 0, deliveredQty: 0, medRM: 90, medQty: 1 });
  ok(stale.some((x) => x === "STALE reward on s" + (top + 2) + ": s" + (top + 1) + " now earns 0 units and 1 stands on it, because its order sits at or under the day's Median, which counts nothing for a partner; remove s" + (top + 2) + " from the Book by hand, never cancel it"),
    "a unit whose order sits at the day's Median is flagged STALE naming the Median, never a payment undone: " + J(stale.filter((x) => /^STALE/.test(x))));
  /* Fable's re-check: an EARLIER order of his falls to the gate, so a later order's unit no longer crosses; the line says the earlier one counts nothing */
  const after2 = new Date(Date.parse(after + "T00:00:00Z") + 864e5).toISOString().slice(0, 10), T9 = after2 + "T06:00:00.000Z";
  const eb2 = fresh(), top2 = Math.max(...eb2.sales.map((s) => E.rewardRid(s.rid))), A = "s" + (top2 + 1), B = "s" + (top2 + 2);
  eb2.sales.push({ rid: A, customer: "CP9-ZED", product: "salt", date: after, qty: 12.5, total: 1000, cost: 625, cash: 1000, deliveredQty: 12.5, deliveredOn: after, paidOn: after, medRM: 1000, medQty: 12.5 },
    { rid: B, customer: "CP9-ZED", product: "salt", date: after2, qty: 12.5, total: 1005, cost: 625, cash: 1005, deliveredQty: 12.5, deliveredOn: after2, paidOn: after2, medRM: 1000, medQty: 12.5 },
    { rid: "s" + (top2 + 3), customer: "CP9-ZED", product: "salt", qty: 1, total: 50, cost: 50, cash: 0, settledRM: 50, rebate: true, rebateKg: 1, goodwill: true, deliveredQty: 0, date: after2, rewardOf: B, auto: true });
  const crossedOnce = (E.rewardWalk(engineBook(eb2, ungatedScheme), "CP9-ZED").crossings || []).some((x) => x.rid === B);
  const crossesNow = (E.rewardWalk(engineBook(eb2, REWARD), "CP9-ZED").crossings || []).some((x) => x.rid === B);
  const stale2 = movesOf(eb2, T9, { customer: "CP9-ZED", date: after2, qty: 1, total: 100, cost: 50, cash: 0, deliveredQty: 0, medRM: 90, medQty: 1 });
  ok(crossedOnce && !crossesNow && stale2.some((x) => x === "STALE reward on s" + (top2 + 3) + ": " + B + " now earns 0 units and 1 stands on it, because an earlier order of theirs now counts nothing at or under the day's Median, so this one no longer reaches the step; remove s" + (top2 + 3) + " from the Book by hand, never cancel it"),
    "a later order's unit that crossed only with an earlier order now at the Median is flagged STALE saying the earlier one counts nothing: " + J({ crossedOnce, crossesNow, stale: stale2.filter((x) => /^STALE/.test(x)) }));
  /* Fable's re-check: a routine order at his partner price is gated, so a unit whose own order's payment was undone still says so: the walk with
     the gate off no longer crosses on it either */
  const eb3 = fresh(), top3 = Math.max(...eb3.sales.map((s) => E.rewardRid(s.rid))), G = "s" + (top3 + 1), U = "s" + (top3 + 2);
  eb3.sales.push({ rid: G, customer: "CP9-ZED", product: "salt", date: after, qty: 12.5, total: 1000, cost: 625, cash: 1000, deliveredQty: 12.5, deliveredOn: after, paidOn: after, medRM: 1000, medQty: 12.5 },
    { rid: U, customer: "CP9-ZED", product: "salt", date: after2, qty: 12.5, total: 2000, cost: 625, cash: 0, deliveredQty: 12.5, deliveredOn: after2, medRM: 1000, medQty: 12.5 },
    { rid: "s" + (top3 + 3), customer: "CP9-ZED", product: "salt", qty: 1, total: 50, cost: 50, cash: 0, settledRM: 50, rebate: true, rebateKg: 1, goodwill: true, deliveredQty: 0, date: after2, rewardOf: U, auto: true });
  const gatedNow = (E.rewardWalk(engineBook(eb3, REWARD), "CP9-ZED").gated || []).includes(G);
  const stale3 = movesOf(eb3, after2 + "T07:00:00.000Z", { customer: "CP9-ZED", date: after2, qty: 1, total: 100, cost: 50, cash: 0, deliveredQty: 0, medRM: 90, medQty: 1 });
  ok(gatedNow && stale3.some((x) => x === "STALE reward on s" + (top3 + 3) + ": " + U + " now earns 0 units and 1 stands on it, because its payment was undone, or its order was changed or cancelled; remove s" + (top3 + 3) + " from the Book by hand, never cancel it"),
    "beside a routine order at his price, a unit whose own order's payment was undone says so, not that an earlier order counts nothing: " + J({ gatedNow, stale: stale3.filter((x) => /^STALE/.test(x)) }));
  /* partner six, item 3, his answer W1 of 07 Dec 2026: the words compare counts. An order that crosses once, gated and ungated alike, while two units
     stand on it (a duplicate, or its size restated down) flags the second, saying both counts, and never blames an earlier order: the walk with the gate
     off crosses on it once, under the second unit's place */
  const eb4 = fresh(), top4 = Math.max(...eb4.sales.map((s) => E.rewardRid(s.rid))), G4 = "s" + (top4 + 1), V4 = "s" + (top4 + 2);
  const unit4 = (n) => ({ rid: "s" + (top4 + n), customer: "CP9-ZED", product: "salt", qty: 1, total: 50, cost: 50, cash: 0, settledRM: 50, rebate: true, rebateKg: 1, goodwill: true, deliveredQty: 0, date: after2, rewardOf: V4, auto: true });
  eb4.sales.push({ rid: G4, customer: "CP9-ZED", product: "salt", date: after, qty: 12.5, total: 1000, cost: 625, cash: 1000, deliveredQty: 12.5, deliveredOn: after, paidOn: after, medRM: 1000, medQty: 12.5 },
    { rid: V4, customer: "CP9-ZED", product: "salt", date: after2, qty: 12.5, total: 1300, cost: 625, cash: 1300, deliveredQty: 12.5, deliveredOn: after2, paidOn: after2, medRM: 1000, medQty: 12.5 },
    unit4(3), unit4(4));
  const onV4 = (sch, b = eb4) => (E.rewardWalk(engineBook(b, sch), "CP9-ZED").crossings || []).filter((x) => x.rid === V4).length;
  const ung4 = onV4(ungatedScheme), gat4 = onV4(REWARD), gated4 = (E.rewardWalk(engineBook(eb4, REWARD), "CP9-ZED").gated || []).includes(G4);
  const stale4 = movesOf(eb4, after2 + "T08:00:00.000Z", { customer: "CP9-ZED", date: after2, qty: 1, total: 100, cost: 50, cash: 0, deliveredQty: 0, medRM: 90, medQty: 1 }).filter((x) => /^STALE/.test(x));
  ok(ung4 === 1 && gat4 === 1 && gated4 && stale4.length === 1
    && stale4[0] === "STALE reward on s" + (top4 + 4) + ": " + V4 + " now earns 1 unit and 2 stand on it, because its payment was undone, or its order was changed or cancelled; remove s" + (top4 + 4) + " from the Book by hand, never cancel it",
    "an order crossing once with the gate on and off, two units on it: the second is flagged with both counts and never blames an earlier order: " + J({ ung4, gat4, gated4, stale: stale4 }));
  /* and "stand" is every live unit on the order, not the flagged unit's place: with three on it, both flagged lines say three */
  const eb5 = JSON.parse(J(eb4)); eb5.sales.push(unit4(5));
  const stale5 = movesOf(eb5, after2 + "T09:00:00.000Z", { customer: "CP9-ZED", date: after2, qty: 1, total: 100, cost: 50, cash: 0, deliveredQty: 0, medRM: 90, medQty: 1 }).filter((x) => /^STALE/.test(x));
  const line5 = (n) => "STALE reward on s" + (top4 + n) + ": " + V4 + " now earns 1 unit and 3 stand on it, because its payment was undone, or its order was changed or cancelled; remove s" + (top4 + n) + " from the Book by hand, never cancel it";
  ok(stale5.length === 2 && stale5[0] === line5(4) && stale5[1] === line5(5),
    "three units on an order that earns one: both flagged lines say three stand on it, the total, never the unit's place: " + J(stale5));
  /* Opus's review: crossesUngated COUNTS. An order at RM 625 + 2 steps - 370 crosses twice with the gate off and once with it on (his earlier order at
     the Median carried RM 375 into it), three units on it: the second is the earlier order's, the third the fallback's */
  const eb6 = JSON.parse(J(eb5)), V6 = eb6.sales.find((s) => s.rid === V4), S6 = E.rewardWalk(engineBook(eb6, REWARD), "CP9-ZED").step;
  V6.total = V6.cash = 625 + 2 * S6 - 370;
  const ung6 = onV4(ungatedScheme, eb6), gat6 = onV4(REWARD, eb6);
  const stale6 = movesOf(eb6, after2 + "T10:00:00.000Z", { customer: "CP9-ZED", date: after2, qty: 1, total: 100, cost: 50, cash: 0, deliveredQty: 0, medRM: 90, medQty: 1 }).filter((x) => /^STALE/.test(x));
  const line6 = (n, why) => "STALE reward on s" + (top4 + n) + ": " + V4 + " now earns 1 unit and 3 stand on it, because " + why + "; remove s" + (top4 + n) + " from the Book by hand, never cancel it";
  ok(S6 === 580 && V6.total === 1415 && ung6 === 2 && gat6 === 1 && stale6.length === 2
    && stale6[0] === line6(4, "an earlier order of theirs now counts nothing at or under the day's Median, so this one no longer reaches the step")
    && stale6[1] === line6(5, "its payment was undone, or its order was changed or cancelled"),
    "an order crossing twice with the gate off and once with it on, three units on it: the second names the earlier order, the third the fallback, both say three stand: " + J({ S6, total: V6.total, ung6, gat6, stale: stale6 }));
  /* Opus's review: a cancelled unit on the order is not counted in "stand" */
  const eb7 = JSON.parse(J(eb4)); eb7.sales.push(Object.assign(unit4(5), { cancelled: true }));
  const stale7 = movesOf(eb7, after2 + "T11:00:00.000Z", { customer: "CP9-ZED", date: after2, qty: 1, total: 100, cost: 50, cash: 0, deliveredQty: 0, medRM: 90, medQty: 1 }).filter((x) => /^STALE/.test(x));
  ok(stale7.length === 1 && stale7[0] === stale4[0],
    "a cancelled unit on the order is not counted among those that stand: " + J(stale7));
}
