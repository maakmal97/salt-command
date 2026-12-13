/* test/friend-roads.mjs: THE FRIEND ROADS OWED FROM v1585, EACH CHECKED (his answer A01 of 06 Dec 2026). From the scheme's friend day a partner's
   order for a friend, on his -R account, is held to the friend price, the Median at its size (test/partner-friend.mjs), read on the day the row is
   dated. v1585 built four roads that read that day and carried no check of their own:
   F1. Accept's row day: his order for a friend placed with his day of the sale (`on`) before the friend day drafts on his -R account that day, held
       to the Floor (RM 1,000 for 12.5 is not asked), its card his own price; the reward reads it as an older -R row, so at the Median nothing
       crosses and no reading names a friend.
   F2. A taken offer: his offer at the friend price, RM 1,140, once taken books to his -R account unmarked; his offer at RM 1,000 with his reason,
       once taken, books marked RM 140 under their friend price. Taken after the friend price rises, by a costlier lot that lifts the Floor with it or
       by a higher supplier's price that lifts the Median alone, the take is held to the friend price and never lowered to the -100% post under it, and
       is refused in the friend's words with the Floor itself beside it (his answer of 07 Dec 2026): nothing is drafted, the order stays placed with his
       yes waiting, and the order says why, once however often the minute's pass follows the take again (the review of 07 Dec 2026: one mark on its log,
       its line compared as the order book keeps it). That is stricter than his own take, held to the lower of his price and the post
       (test/partner-held.mjs tF).
   F3. A Modification's flag: a Modification of his -R row dated from the friend day to RM 1,000 is flagged RM 140 under their friend price; the same
       row dated before the day, RM 1,000 over the Floor, draws nothing.
   F4. restateTap's fallback: an agreed order for a friend whose row is not on the book is read on the day its Accept dated it; agreed before the
       friend day, RM 1,005 is over the Floor and not asked.
   F5. The again road's reason (partner-six item 1, 14 Dec 2026): his order for a friend agreed unmarked, its row rejected and offered again once the
       friend price rises, is asked, and takes the reason he types on the preview and the Accept alike; a reason its rejected draft kept still wins.
   F3 reads a fixed friend day. Through both Workers (F1, F2, F4) the friend day is today in Kuala Lumpur, read once, and his day of the sale
   yesterday: the Counter takes a day at most 30 days back, and the Desk none before the book's newest lot. Every code, username and order id is
   invented. Mutations: test/friend-roads.mutations.json. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export async function run({ ok, skip }) {
  const E = (await import("../engine/pricing.mjs")).default;
  const RULES = (await import("../engine/rules.mjs")).default;
  const DR = await import("../src/drafter.js");
  const ST = await import("../engine/stages.mjs");
  const J = JSON.stringify;
  const REPO = join(import.meta.dirname, "..");

  /* THE FIXTURE (as test/partner-friend.mjs): salt at COGS RM 60 a unit, the Floor carrying a 20% share. At 12.5 units the Floor is RM 900, a
     partner's price RM 750 and the Median RM 1,140 */
  const costIn = (c, share) => Object.assign({ prod: "salt", lockOn: false, lockState: { state: "none", lock: null }, lockBase: null, over: { cost: null, shrink: null },
    lot: { qty: 12.5, total: c * 12.5, rate: c, date: "2026-11-20" }, quoteRate: c, repl: c, freightRate: 0, meanLot: 12.5, leak: null,
    costBasis: { freightPerTrip: { rm: 0 }, txnPerDelivery: { rm: 0 }, deliveredShare: { v: 0 } }, attrib: 1, shrinkRate: 0, avgDel: { n: 0, mean: 0 },
    costRule: { kind: "latestCogs" }, latest: { quote: c * 12.5, freight: 0, units: 12.5, rate: c } }, share == null ? {} : { nrs: { share } });
  const R0 = RULES.TIER_RULE.salt;
  const RULE = Object.assign({}, R0, { band: Object.assign({}, R0.band, { ceiling: Object.assign({}, R0.band.ceiling, { supplier: { units: 12.5, total: 800 } }) }) });
  const P = { LADDER: { ...RULES.LADDER }, floorTo: RULES.RULES.floorTo, minPerUnit: 0, timePerOrder: 0, lotFloor: {}, tierRule: RULE, boardSizes: R0.rungs };
  const cost = costIn(60, 0.2), K = E.costStack(cost), sizes = [1, 2, 6.25, 10, 12.5];
  const PA = "CP1-ZED", PB = "CP2-ZED", PC = "CP3-ZED", PD = "CP4-ZED";
  const partners = [PA, PB, PC, PD];
  const cards = {}, lift = {};
  for (const c of partners) { cards[c] = sizes.map((q) => [q, E.quoteAt(q, K, P, "partner")]); lift[c] = "partner"; }
  const PRICING = { v: "v900", takenAt: "2026-11-20T00:00:00.000Z", profileRule: { smallUpTo: 1, bigFrom: 3 },
    byProduct: { salt: { stockCost: 60, floors: Object.fromEntries(sizes.map((q) => [String(q), { floor: E.floorTotal(q, K, P) }])), inputs: { cost, policy: P },
      sizes, cards, partners: partners.slice(), lift } } };
  const scheme = (friend) => ({ stated: { salt: { margin: 500, associate: { margin: 470, r3Hurdle: 1.2, times: 10, since: "2026-10-20" }, partner: { since: "2026-11-01", friend } } } });
  /* the snapshot struck at a cost a unit and a supplier's price for 12.5, every card on it (test/partner-held.mjs): a costlier lot lifts the Median */
  const pricingAt = (c, sup) => {
    const RX = Object.assign({}, R0, { band: Object.assign({}, R0.band, { ceiling: Object.assign({}, R0.band.ceiling, { supplier: { units: 12.5, total: sup } }) }) });
    const PX = Object.assign({}, P, { tierRule: RX }), cx = costIn(c, 0.2), KX = E.costStack(cx), cardsX = {};
    for (const code of partners) cardsX[code] = sizes.map((q) => [q, E.quoteAt(q, KX, PX, "partner")]);
    return { v: PRICING.v, takenAt: PRICING.takenAt, profileRule: PRICING.profileRule, byProduct: { salt: { stockCost: c,
      floors: Object.fromEntries(sizes.map((q) => [String(q), { floor: E.floorTotal(q, KX, PX) }])), inputs: { cost: cx, policy: PX }, sizes, cards: cardsX, partners: partners.slice(), lift } } };
  };
  const LOT = { rid: "p9001", supplier: "SP1-ZED", product: "salt", date: "2026-11-20", receivedOn: "2026-11-20", qty: 12.5, total: 750, cash: 750, receivedQty: 12.5 };
  const roster = partners.concat(partners.map((c) => c + "-R"));

  /* F3. A MODIFICATION'S FLAG, on a friend day of 10 Nov 2026: his -R row of 12.5 units at RM 1,200, dated after the day and before it */
  const pend = (rid, date) => ({ rid, customer: PA + "-R", product: "salt", date, qty: 12.5, total: 1200, cash: 0, deliveredQty: 0 });
  const mBook = { version: "v900", sales: [pend("s9601", "2026-11-21"), pend("s9602", "2026-11-05")], purchases: [LOT], pricing: PRICING,
    state: { roster, associates: partners.slice(), partners: partners.slice(), PRODUCTS: { salt: { name: "Salt" } }, OPEN: { byKey: {}, position: {} }, REWARD: scheme("2026-11-10") } };
  const modFlags = (rid) => {
    const d = DR.draftRow({ at: "m-" + rid, payload: { mode: "amend", kind: "Modification", rid, newQty: 12.5, newTotal: 1000 } }, mBook) || {};
    return { kind: d.amendKind || null, skip: d.skip || null, flags: (d.flags || []).filter((f) => /Floor|friend price/.test(f)) };
  };
  const mA = modFlags("s9601"), mB = modFlags("s9602");
  ok(mA.kind === "Modification" && J(mA.flags) === J(["RM 1000 for the goods is RM 140 under their friend price of RM 1140: the Median Price at this size."]),
    "F3 a Modification of his -R row dated from the friend day to RM 1,000 for 12.5 is flagged RM 140 under their friend price of RM 1,140: " + J(mA));
  ok(mB.kind === "Modification" && mB.flags.length === 0,
    "F3 the same Modification of his -R row dated before the friend day, RM 1,000 over the Floor of RM 900, draws nothing: " + J(mB));

  /* THROUGH BOTH WORKERS (the real migrated schema, node:sqlite), harnessed as test/partner-friend.mjs section 6 */
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import("node:sqlite")); } catch (e) { /* older runtime */ }
  if (!DatabaseSync) { if (skip) skip("node:sqlite is unavailable here, so the friend roads were not driven through the Workers"); return; }
  const O = await import("../stmt/orders.js");
  const { takeOffer, previewOrder, acceptOrder, saidWaiting } = await import("../src/orders.js");
  const { orderBook } = await import("./orderbook-harness.mjs");
  const { Store } = await import("./maker-order-controls.mjs");
  const deskW = (await import("../src/worker.js")).default, stmtW = (await import("../stmt/worker.js")).default;
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync(join(REPO, "migrations")).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(join(REPO, "migrations", f), "utf8"));
  const D1 = { prepare(sql) { const st = db.prepare(sql);
    const mk = (a) => ({ async run() { const r = st.run(...a); return { meta: { changes: Number(r.changes || 0) } }; },
      async first() { const r = st.get(...a); return r === undefined ? null : r; }, async all() { return { results: st.all(...a) }; } });
    const self = mk([]); self.bind = (...a) => mk(a); return self; } };
  const WHO = { PA: [PA, "cpab-cdef"], PB: [PB, "cpbb-cdef"], PC: [PC, "cpcb-cdef"], PD: [PD, "cpdb-cdef"] };
  const setState = (k, doc) => db.prepare("INSERT OR REPLACE INTO state (key,doc) VALUES (?,?)").run(k, J(doc));
  let seq = 0;
  const seed = (collection, doc) => db.prepare("INSERT INTO entry (collection,seq,hash,doc) VALUES (?,?,?,?)").run(collection, seq++, "h" + seq, J(doc));
  seed("purchases", LOT);
  for (const [code] of Object.values(WHO)) seed("sales", { rid: "s8" + seq, customer: code, date: "2026-10-01", qty: 12.5, total: 750, cash: 750,
    deliveredQty: 12.5, deliveredOn: "2026-10-01", paidOn: "2026-10-01" });
  const TODAY = ST.klDate(new Date()), YDAY = ST.dayBack(TODAY, 1);
  setState("roster", roster); setState("partners", partners); setState("associates", partners); setState("PRICING", PRICING);
  setState("OPEN", { byKey: {}, position: {} }); setState("REWARD", scheme(TODAY));
  setState("REWARD_OPEN", { [PA]: { earned: 0, share: 0.5, upTo: "s0", on: "2026-11-20" } });   /* carried halfway to a step of RM 600 (10 units at RM 60) */
  db.prepare("INSERT INTO snapshot (one,v,stamped) VALUES (1,'v900',NULL)").run();
  const skv = new Store(), dkv = new Store();
  const KEY = "friend-roads-maker-test-capability-01";
  const senv = { STMT: skv, STMT_DESK_KEY: "desk-key", COUNTER_MAKER_KEY: KEY };
  const OB = orderBook(senv);
  senv.ORDERBOOK = OB.ns;
  await dkv.put("stmt-users", J(Object.fromEntries(Object.values(WHO).map(([c, u]) => [u, c]))));
  const assets = { fetch: async () => new Response(J({ id: "0123456789abcdef", v: "v900" }), { headers: { "content-type": "application/json" } }) };
  const denv = { SALT_QUEUE: dkv, SALT_LEDGER: D1, STMT_DESK_KEY: "desk-key", SALT_WRITE_KEY: "k-fixture", REQUIRE_ACCESS: "0", ASSETS: assets, COUNTER_MAKER_KEY: KEY,
    STMT_SITE: { fetch: async (url, init) => stmtW.fetch(new Request(url, init), senv) } };
  const bg = [], ctx = { waitUntil(p) { bg.push(Promise.resolve(p).catch(() => {})); } };
  const settle = async () => { while (bg.length) await bg.shift(); };
  senv.DESK_MAKER = { fetch: async (request) => {
    if (new URL(request.url).pathname === "/_internal/maker/nudge") return new Response(J({ ok: true }), { status: 202 });
    const r = await deskW.fetch(request, denv, ctx); await settle(); return r; } };
  const call = async (path, body) => {
    const r = await deskW.fetch(new Request("https://salt-command.example" + path, { method: "POST",
      headers: { "content-type": "application/json", "X-Salt-Key": "k-fixture" }, body: J(body || {}) }), denv, ctx);
    await settle();
    return { status: r.status, j: await r.json().catch(() => ({})) };
  };
  let n = 0;
  const rid = () => ("friendRoadsTap" + (++n) + "0".repeat(20)).slice(0, 24);
  const place = async (who, qty, total, extra, by) => ((await O.placeOrder(senv, WHO[who][1], Object.assign({ product: "salt", qty, mode: "collect", place: "", unit: total / qty, total,
    week: "", rid: rid() }, extra || {}), by || "customer")) || {}).order || null;
  const drafts = () => db.prepare("SELECT id,status,row,flags,entry FROM draft ORDER BY id").all().map((d) => ({ ...d, row: JSON.parse(d.row || "{}"), flags: JSON.parse(d.flags || "[]"), entry: JSON.parse(d.entry || "{}") }));
  const draftOf = (id) => drafts().filter((d) => d.entry && d.entry.orderId === id).pop() || null;
  const preOf = (id, stage) => db.prepare("SELECT status FROM preapproval WHERE order_id=? AND stage=? ORDER BY at DESC").get(id, stage) || null;
  const WHY = "Agreed with him by phone";

  /* F1. ACCEPT'S ROW DAY: his order for a friend placed on his road with his day of the sale yesterday, the friend day today */
  const onDay = (total) => place("PA", 12.5, total, { forFriend: true, on: YDAY }, "desk");
  const a1 = await onDay(1000), p1 = await call("/orders/" + (a1 && a1.id) + "/preview", {});
  const a2 = await onDay(1140), p2 = await call("/orders/" + (a2 && a2.id) + "/preview", {});
  const r1 = (p1.j.reward && p1.j.reward.order) || null, r2 = (p2.j.reward && p2.j.reward.order) || null;
  ok(p1.status === 200 && !!p1.j.row && p1.j.row.customer === PA + "-R" && p1.j.row.date === YDAY && p1.j.row.total === 1000 && p1.j.row.oneOff === undefined
    && J(p1.j.held) === J({ rm: 900, mark: null, under: false }),
    "F1 his order for a friend with his day of the sale before the friend day is not asked at RM 1,000 for 12.5: it drafts on his -R account that day, held to the Floor of RM 900, not the friend price: "
      + J({ st: p1.status, e: p1.j.error, row: p1.j.row && [p1.j.row.customer, p1.j.row.date, p1.j.row.total, p1.j.row.oneOff], held: p1.j.held }));
  ok(p1.status === 200 && p1.j.card === 750 && !p1.j.friend,
    "F1 its card is his own price on that day, RM 750, not the friend price: " + J({ st: p1.status, card: p1.j.card, friend: p1.j.friend, note: p1.j.cardNote }));
  ok(p1.status === 200 && !!r1 && r1.under === true && r1.friend === undefined && p2.status === 200 && !!r2 && r2.under === true && r2.friend === undefined,
    "F1 the reward reads both orders as his -R rows of that day, under the Median at RM 1,000 and at it, RM 1,140, and neither a friend's: " + J({ r1, r2 }));
  ok(p2.status === 200 && !!p2.j.row && p2.j.row.date === YDAY && p2.j.rwd === null,
    "F1 at the Median, RM 1,140, carried halfway to his step, it crosses nothing, as his -R row before the friend day: " + J({ st: p2.status, e: p2.j.error, date: p2.j.row && p2.j.row.date, rwd: p2.j.rwd }));

  /* F2. A TAKEN OFFER on his order for a friend, from the friend day: his offer raises what they placed, so it goes to them for their yes; `lift`, a
     cost a unit and a supplier's price the snapshot is struck at between his offer and their take; `passes`, how often the take is followed, as the
     minute's pass follows one his yes still waits on; `marks`, the lines the Desk wrote on the order's log */
  const offerTaken = async (who, placed, offer, why, lift, passes) => {
    const o = await place(who, 12.5, placed, { forFriend: true });
    if (!o) return { placed: false };
    const pv = await call("/orders/" + o.id + "/preview", Object.assign({ total: offer }, why ? { oneOff: why } : {}));
    const of = await call("/orders/" + o.id + "/offer", Object.assign({ total: offer, delivery: 0, hash: pv.j.offerHash, rid: rid() }, why ? { oneOff: why } : {}));
    if (lift) setState("PRICING", pricingAt(lift[0], lift[1]));
    const tk = await O.customerMove(senv, WHO[who][1], o.id, "take", { rid: rid() });
    let r = {};
    for (let i = 0; i < (passes || 1); i++) r = await takeOffer(denv, o.id);
    const d = draftOf(o.id);
    if (lift) setState("PRICING", PRICING);
    const ord = (await O.allOrders(senv, true)).find((x) => x.id === o.id) || {}, pre = preOf(o.id, "ack");
    const marks = OB.db.prepare("SELECT count(*) AS n FROM ev WHERE oid=? AND kind='mark' AND body LIKE ?").get(o.id, '%"sync"%').n;
    return { id: o.id, marks, preview: [pv.status, pv.j.error, pv.j.needsYes], offered: [of.status, of.j.error], took: tk && tk.error ? tk.error : "taken", take: [r.status, r.error, r.approved],
      differs: r.differs === true, held: r.held || null, floor: r.floor ? r.floor.rm : null, underFloor: r.underFloor === true,
      order: ord.status || null, sync: ord.sync ? ord.sync.why : null, pre: pre ? pre.status : null,
      d: d ? { status: d.status, customer: d.row.customer, total: d.row.total, oneOff: d.row.oneOff || null, flags: d.flags.filter((f) => /One-off|Floor|friend price/.test(f)) } : null };
  };
  const t1 = await offerTaken("PB", 1100, 1140);
  ok(!!t1.offered && t1.offered[0] === 200 && t1.take[2] === true && !!t1.d && t1.d.status === "approved" && t1.d.customer === PB + "-R" && t1.d.total === 1140
    && t1.d.oneOff === null && t1.d.flags.length === 0,
    "F2 his offer at the friend price, RM 1,140 for 12.5, once taken books to his -R account unmarked, approved by his yes: " + J(t1));
  const t2 = await offerTaken("PD", 950, 1000, WHY);
  ok(!!t2.offered && t2.offered[0] === 200 && t2.take[2] === true && !!t2.d && t2.d.status === "approved" && t2.d.customer === PD + "-R" && t2.d.total === 1000
    && !!t2.d.oneOff && t2.d.oneOff.side === "under" && t2.d.oneOff.by === 140 && t2.d.oneOff.why === WHY
    && t2.d.flags.includes("One-off: RM 140 under their friend price, his reason: " + WHY + "."),
    "F2 his offer at RM 1,000 with his reason, once taken, books to his -R account marked RM 140 under their friend price, with his reason: " + J(t2));
  /* his answer of 07 Dec 2026: a friend's take is held to the friend price and never lowered to the -100% post under it (RM 855 and RM 960 here),
     where his own take is held to the lower of his price and the post (test/partner-held.mjs tF). His offer at the friend price, RM 1,140, taken once
     a lot at RM 90 a unit lifts the friend price and the Floor to RM 1,350, is refused in the friend's words, under the Floor too; taken once a
     supplier's price of RM 900 lifts the Median alone to RM 1,285 over the Floor of RM 900, it is refused in the friend's words with the Floor beside
     it and not as under the Floor. Either way nothing is drafted and the order says why */
  const SAID = (e) => "they took your offer, but its row could not be drafted: " + e;
  const t3 = await offerTaken("PD", 1100, 1140, null, [90, 800], 2), E3 = "RM 1140 is under their friend price of RM 1350 at 12.5 unit, so it cannot be set";
  ok(!!t3.offered && t3.offered[0] === 200 && t3.took === "taken" && t3.take[0] === 409 && t3.take[1] === E3 && t3.take[2] === undefined && !t3.differs
    && J(t3.held) === J({ rm: 1350, mark: "friend", under: true }) && t3.floor === 1350 && t3.underFloor === true
    && t3.d === null && t3.pre === "waiting" && t3.order === "placed" && t3.sync === SAID(E3),
    "F2 his offer at RM 1,140, taken once a costlier lot lifts the friend price and the Floor to RM 1,350, is refused in the friend's words, not held to the -100% post: nothing is drafted, his yes waits and the order says why: "
      + J(t3));
  /* the review of 07 Dec 2026: his yes still waits with no entry, so the minute's pass follows the take again; the line it would write is the one standing */
  ok(t3.take[0] === 409 && t3.sync === SAID(E3) && t3.marks === 1,
    "F2 that refused take, followed a second time as the minute's pass follows it, says why once: one mark on the order's log, not one a pass: " + J({ take: t3.take, sync: t3.sync, marks: t3.marks }));
  const t4 = await offerTaken("PA", 1100, 1140, null, [60, 900]), E4 = "RM 1140 is under their friend price of RM 1285 at 12.5 unit, so it cannot be set";
  ok(!!t4.offered && t4.offered[0] === 200 && t4.took === "taken" && t4.take[0] === 409 && t4.take[1] === E4 && !t4.differs
    && J(t4.held) === J({ rm: 1285, mark: "friend", under: true }) && t4.floor === 900 && t4.underFloor === false
    && t4.d === null && t4.pre === "waiting" && t4.order === "placed" && t4.sync === SAID(E4),
    "F2 his offer at RM 1,140, taken once a higher supplier's price lifts the Median alone to RM 1,285 over the Floor of RM 900, is refused in the friend's words with the Floor beside it, never held to the Floor or the post: "
      + J(t4));
  /* the line standing is read as the order book keeps it, 200 characters (stmt/orders.js): a take refused over another day's ended twin is said in 210 */
  const LONG = SAID("an order of theirs that ended on " + YDAY + " keeps its row at this figure, and the book holds one row of it a day: place it at another size, or another day");
  await O.deskMove(senv, WHO.PA[1], t4.id, { mark: { sync: { state: "waiting", why: LONG, at: new Date().toISOString() } } });
  const cut = ((await O.allOrders(senv, true)).find((x) => x.id === t4.id) || {}).sync || null;
  ok(LONG.length > 200 && !!cut && cut.why === LONG.slice(0, 200) && saidWaiting({ sync: cut }, LONG) && !saidWaiting({ sync: cut }, SAID(E4)),
    "F2 a refused take's line past 200 characters, kept cut by the order book, reads as the line standing, and another line does not: " + J({ long: LONG.length, kept: cut && cut.why.length }));

  /* F4. RESTATETAP'S FALLBACK: his order for a friend agreed yesterday at 09:00 in Kuala Lumpur, before the friend day, its row drafted and approved
     and not on the book yet (no fold has run), amended today */
  const f4 = await place("PC", 12.5, 1010, { forFriend: true }), id4 = f4 ? f4.id : "none", YAT = new Date(YDAY + "T01:00:00.000Z");
  const pv4 = f4 ? (await previewOrder(denv, id4, { delivery: 0 }, YAT)) || {} : {};
  const ac4 = pv4.ok ? (await acceptOrder(denv, id4, { delivery: 0, hash: pv4.hash }, "desk", YAT)) || {} : {};
  const o4 = f4 ? (await O.allOrders(senv, true)).find((x) => x.id === id4) || {} : {};
  const rs4 = await call("/orders/" + id4 + "/restate", { total: 1005 });
  ok(ac4.approved === true && o4.status === "acknowledged" && rs4.status === 200 && !rs4.j.error && !!preOf(id4, "amend"),
    "F4 his order for a friend agreed before the friend day, its row not on the book yet, amended to RM 1,005 is not asked: read on its Accept's day it is over the Floor of RM 900: "
      + J({ pv: [pv4.ok, pv4.error, pv4.row && pv4.row.date, pv4.held], ac: [ac4.approved, ac4.error], order: [o4.status, o4.ledgerKey], st: rs4.status, e: rs4.j.error, pre: preOf(id4, "amend") }));

  /* F5. A FRIEND ROW OFFERED AGAIN TAKES HIS REASON (partner-six item 1; his answer of 07 Dec 2026: the reason its rejected draft carried still wins,
     a typed one is read only where none was kept). His order for a friend agreed today at the friend price, RM 1,140 for 12.5, unmarked; its row then
     rejected by him with no live yes left on it, the reachable state built the way test/verify.mjs builds one ("a rejected pending row beside an
     approved draft"): the real reject road decides only a pending draft and voids only a waiting or differs yes (src/worker.js), so the applied yes
     of this fixture's Accept is voided by hand, else Accept answers that old yes and drafts nothing (acceptOrder's live.status "applied"); a costlier lot lifts the friend price to RM 1,350; offered again it is asked
     (409, `outside`), and the reason he types is read on the preview and the Accept alike, so their digests agree. Another, agreed at RM 1,000 with
     his reason, keeps that reason over one typed later. A malformed reason is refused as on the first Accept */
  const agreeThenReject = async (total, why) => {
    const o = await place("PC", 12.5, total, { forFriend: true });
    if (!o) return { id: "none" };
    const pv = await call("/orders/" + o.id + "/preview", why ? { oneOff: why } : {});
    const ac = await call("/orders/" + o.id + "/accept", Object.assign({ hash: pv.j.hash }, why ? { oneOff: why } : {}));
    const d = draftOf(o.id), first = d ? { status: d.status, total: d.row.total, oneOff: d.row.oneOff || null } : null;
    if (d) {
      db.prepare("UPDATE draft SET status='rejected', decided_by='desk' WHERE id=?").run(d.id);
      db.prepare("UPDATE preapproval SET status='void' WHERE order_id=? AND stage='ack'").run(o.id);
    }
    const ord = (await O.allOrders(senv, true)).find((x) => x.id === o.id) || {};
    return { id: o.id, pv: [pv.status, pv.j.error], ac: [ac.status, ac.j.error, ac.j.approved], first, order: ord.status || null };
  };
  const drafted = (id) => { const d = draftOf(id); return d ? { status: d.status, customer: d.row.customer, total: d.row.total, oneOff: d.row.oneOff || null,
    flags: d.flags.filter((f) => /One-off/.test(f)) } : null; };
  const WHY5 = "Friend of his, price held for the week", TYPED = "Typed on the card later", BAD = "<b>no</b>";
  const g5 = await agreeThenReject(1140), k5 = await agreeThenReject(1000, WHY);
  ok(!!g5.first && g5.first.status === "approved" && g5.first.total === 1140 && g5.first.oneOff === null && g5.order === "acknowledged"
    && !!k5.first && k5.first.status === "approved" && k5.first.total === 1000 && !!k5.first.oneOff && k5.first.oneOff.why === WHY && k5.order === "acknowledged",
    "F5 the fixture: his order for a friend agreed at the friend price, RM 1,140, unmarked, and another at RM 1,000 with his reason, each acknowledged with its row rejected: " + J({ g5, k5 }));
  /* a kept reason wins: offered again with another reason typed, the row carries the one its rejected draft kept, on the preview and the Accept */
  const kp = await call("/orders/" + k5.id + "/preview", { oneOff: TYPED });
  const ka = kp.status === 200 ? await call("/orders/" + k5.id + "/accept", { hash: kp.j.hash, oneOff: TYPED }) : { status: 0, j: {} };
  const kd = drafted(k5.id);
  ok(kp.status === 200 && kp.j.again === true && !!kp.j.row && !!kp.j.row.oneOff && kp.j.row.oneOff.why === WHY && kp.j.row.oneOff.by === 140
    && ka.status === 200 && ka.j.approved === true && !!kd && kd.status === "approved" && !!kd.oneOff && kd.oneOff.why === WHY,
    "F5 a row offered again whose rejected draft kept his reason keeps it over one typed later, on the preview and the Accept: "
      + J({ pv: [kp.status, kp.j.error, kp.j.row && kp.j.row.oneOff], ac: [ka.status, ka.j.error, ka.j.approved], d: kd }));
  setState("PRICING", pricingAt(90, 800));
  const np = await call("/orders/" + g5.id + "/preview", {});
  const na = await call("/orders/" + g5.id + "/accept", { hash: "none" });
  ok(np.status === 409 && !!np.j.outside && np.j.outside.side === "under" && np.j.outside.by === 210 && !!np.j.held && np.j.held.mark === "friend" && np.j.held.rm === 1350
    && na.status === 409 && !!na.j.outside && na.j.outside.by === 210 && drafted(g5.id).status === "rejected",
    "F5 his order for a friend agreed at RM 1,140, offered again once the friend price is RM 1,350, with no reason typed is asked, RM 210 under their friend price, at preview and Accept, and nothing is drafted: "
      + J({ pv: [np.status, np.j.error, np.j.outside, np.j.held], ac: [na.status, na.j.error] }));
  const bp = await call("/orders/" + g5.id + "/preview", { oneOff: BAD });
  const ba = await call("/orders/" + g5.id + "/accept", { hash: "none", oneOff: BAD });
  ok(bp.status === 400 && bp.j.error === "the reason is one line of 3 to 120 characters, with no < or >" && ba.status === 400 && ba.j.error === bp.j.error,
    "F5 a malformed reason on the row offered again is refused, 400, at preview and Accept, as on the first Accept: " + J({ pv: [bp.status, bp.j.error], ac: [ba.status, ba.j.error] }));
  const yp = await call("/orders/" + g5.id + "/preview", { oneOff: WHY5 });
  const ya = yp.status === 200 ? await call("/orders/" + g5.id + "/accept", { hash: yp.j.hash, oneOff: WHY5 }) : { status: 0, j: {} };
  const yd = drafted(g5.id);
  setState("PRICING", PRICING);
  ok(yp.status === 200 && yp.j.again === true && !!yp.j.row && J(yp.j.row.oneOff) === J({ why: WHY5, side: "under", by: 210 })
    && (yp.j.flags || []).includes("One-off: RM 210 under their friend price, his reason: " + WHY5 + "."),
    "F5 with his reason typed, the row offered again is marked RM 210 under their friend price, his reason: " + J({ st: yp.status, e: yp.j.error, oneOff: yp.j.row && yp.j.row.oneOff, flags: yp.j.flags }));
  ok(ya.status === 200 && ya.j.approved === true && !!yd && yd.status === "approved" && yd.customer === PC + "-R" && yd.total === 1140
    && J(yd.oneOff) === J({ why: WHY5, side: "under", by: 210 }) && yd.flags.includes("One-off: RM 210 under their friend price, his reason: " + WHY5 + "."),
    "F5 and Accept with that digest and that reason drafts it on his -R account, marked, approved by his yes: " + J({ ac: [ya.status, ya.j.error, ya.j.approved, ya.j.differs], d: yd }));

  /* F5, NOT A FRIEND'S ROW (the review of 14 Dec 2026, a money question): a reason typed on a row offered again is read for any row, not only a friend's,
     and there it only marks the row. His own orders agreed unasked at RM 2,000 (over the Ceiling) and RM 600 (under his partner price), each row
     rejected the same way: with nothing typed each is offered again unmarked, as before; with a reason each gains the mark and is approved on the same
     account at the same figure, never refused and never booked otherwise */
  const ownAgain = async (who, total, why) => {
    const o = await place(who, 12.5, total);
    if (!o) return { placed: false };
    const pv = await call("/orders/" + o.id + "/preview", {});
    const ac = await call("/orders/" + o.id + "/accept", { hash: pv.j.hash });
    const d = draftOf(o.id), first = d ? { status: d.status, customer: d.row.customer, total: d.row.total, oneOff: d.row.oneOff || null } : null;
    if (d) {
      db.prepare("UPDATE draft SET status='rejected', decided_by='desk' WHERE id=?").run(d.id);
      db.prepare("UPDATE preapproval SET status='void' WHERE order_id=? AND stage='ack'").run(o.id);
    }
    const plain = await call("/orders/" + o.id + "/preview", {});
    const typed = await call("/orders/" + o.id + "/preview", { oneOff: why });
    const acc = typed.status === 200 ? await call("/orders/" + o.id + "/accept", { hash: typed.j.hash, oneOff: why }) : { status: 0, j: {} };
    return { first, ac: [ac.status, ac.j.error], plain: [plain.status, plain.j.error, plain.j.row ? plain.j.row.oneOff || null : "no row"],
      typed: [typed.status, typed.j.error, typed.j.row ? typed.j.row.oneOff || null : "no row"], accept: [acc.status, acc.j.error, acc.j.approved, acc.j.differs], d: drafted(o.id) };
  };
  const OVER = "Over the Ceiling on purpose", UNDER = "Under his price on purpose";
  const o1 = await ownAgain("PB", 2000, OVER), o2 = await ownAgain("PD", 600, UNDER);
  const onlyMarks = (x, cust, total, mark) => !!x.first && x.first.status === "approved" && x.first.oneOff === null
    && x.plain[0] === 200 && x.plain[2] === null && x.typed[0] === 200 && J(x.typed[2]) === J(mark)
    && x.accept[0] === 200 && x.accept[2] === true && !!x.d && x.d.status === "approved" && x.d.customer === cust && x.d.total === total && J(x.d.oneOff) === J(mark);
  ok(onlyMarks(o1, PB, 2000, { why: OVER, side: "over", by: 575 }) && onlyMarks(o2, PD, 600, { why: UNDER, side: "under", by: 150 }),
    "F5 a reason typed on his own row offered again, not a friend's, only marks it: unmarked with nothing typed; with it, RM 575 over the Ceiling at RM 2,000 and RM 150 under his partner price at RM 600, approved on the same account at the same figure: "
      + J({ o1, o2 }));
}
