/* test/partner-held.mjs: his decision of 04 Dec 2026, A PARTNER'S PRICE IS HELD TO THEIR OWN, NOT THE FLOOR. A partner pays his schedule, never
   under COGS (test/partner.mjs), and at a size where that sits under the Floor a figure on his own account is held to it: the drafter's heldFor
   is the Floor lowered to his card there, marked `held: "partner"`, and every road that held him to the Floor reads it. His -R account keeps the
   Floor (a resale is to an end buyer), and so does everyone else.
   1. heldFor: his own account at 12.5 units is held to RM 750 under a Floor of RM 900; his -R account, a stranger and a customer whose card sits
      under the Floor (-100%) are held to the Floor; at 1 unit his card is over the Floor, which then holds.
   2. The drafter's flags: RM 750 for 12.5 on COGS of RM 60 a unit draws no flag 3 or 4 for him; RM 745 is under their partner price by RM 5 in
      his words; RM 750 is RM 150 under the Floor for a stranger and for his -R account.
   3. The refusals' words: under his held figure the ask and floorRefusal name their partner price, and the One-off flag does too.
   4. Salt Admin's sale reading and ledger-amend's refusal: his own row at RM 750 reads and corrects clean, RM 745 is under their partner price,
      a stranger's and his -R row's RM 750 stay under the Floor.
   5. The Desk's boundaryScan: his own open sale under the Floor and over its own cost is no Margin floor row, under its own cost it is a breach,
      and his -R resale and a stranger's sale under the Floor are named.
   6. Through both Workers (the real migrated schema, node:sqlite): Accept of his order at RM 750 for 12.5 is not asked, drafts no mark and no
      flag, and his yes approves it; RM 745 is asked by RM 5 in his words; a stranger at RM 750 is asked by RM 150; an agreed order amended to
      RM 750 (restateTap) is filed unasked and RM 745 is asked; the Counter's own amendment to 12.5 units at his card is relayed to the site.
   Every code, username and order id is invented. Mutations: test/partner-held.mutations.json. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export async function run({ ok, skip }) {
  const E = (await import("../engine/pricing.mjs")).default;
  const RULES = (await import("../engine/rules.mjs")).default;
  const DR = await import("../src/drafter.js");
  const MI = await import("../src/maker-inputs.js");
  const ST = await import("../engine/stages.mjs");
  const ONE = await import("../engine/oneoff.mjs");
  const J = JSON.stringify;
  const REPO = join(import.meta.dirname, "..");

  /* THE BOOK: salt on his three curves at a supplier's price of RM 800 for 12.5, so the -100% post (RM 855) sits over his price at 12.5; COGS RM 60 a
     unit and the Floor carrying a 20% share, RM 900 at 12.5. His schedule is RM 750 there, RM 445 at 6.25 and RM 80 at 1 unit (the Floor RM 75) */
  const costIn = (c, share) => Object.assign({ prod: "salt", lockOn: false, lockState: { state: "none", lock: null }, lockBase: null, over: { cost: null, shrink: null },
    lot: { qty: 12.5, total: c * 12.5, rate: c, date: "2026-11-20" }, quoteRate: c, repl: c, freightRate: 0, meanLot: 12.5, leak: null,
    costBasis: { freightPerTrip: { rm: 0 }, txnPerDelivery: { rm: 0 }, deliveredShare: { v: 0 } }, attrib: 1, shrinkRate: 0, avgDel: { n: 0, mean: 0 },
    costRule: { kind: "latestCogs" }, latest: { quote: c * 12.5, freight: 0, units: 12.5, rate: c } }, share == null ? {} : { nrs: { share } });
  const R0 = RULES.TIER_RULE.salt;
  const RULE = Object.assign({}, R0, { band: Object.assign({}, R0.band, { ceiling: Object.assign({}, R0.band.ceiling, { supplier: { units: 12.5, total: 800 } }) }) });
  const P = { LADDER: { ...RULES.LADDER }, floorTo: RULES.RULES.floorTo, minPerUnit: 0, timePerOrder: 0, lotFloor: {}, tierRule: RULE, boardSizes: R0.rungs };
  const cost = costIn(60, 0.2), K = E.costStack(cost), sizes = [1, 2, 6.25, 12.5];
  const PA = "CP1-ZED", PB = "CP2-ZED", PC = "CP3-ZED", PD = "CP4-ZED", SA = "CS1-ZED", SB = "CS2-ZED", SL = "CS3-ZED", partners = [PA, PB, PC, PD];
  const cards = {}, lift = {};
  for (const c of partners) { cards[c] = sizes.map((q) => [q, E.quoteAt(q, K, P, "partner")]); lift[c] = "partner"; }
  for (const c of [SA, SB]) { cards[c] = sizes.map((q) => [q, E.quoteAt(q, K, P, 0)]); lift[c] = 0; }
  cards[SL] = sizes.map((q) => [q, E.quoteAt(q, K, P, -1)]); lift[SL] = -1;   /* a customer at -100%, whose card sits under the Floor */
  const PRICING = { v: "v900", takenAt: "2026-11-20T00:00:00.000Z", profileRule: { smallUpTo: 1, bigFrom: 3 },
    byProduct: { salt: { stockCost: 60, floors: Object.fromEntries(sizes.map((q) => [String(q), { floor: E.floorTotal(q, K, P) }])), inputs: { cost, policy: P },
      sizes, cards, partners: partners.slice(), lift } } };
  const LOT = { rid: "p9001", supplier: "SP1-ZED", product: "salt", date: "2026-11-20", receivedOn: "2026-11-20", qty: 12.5, total: 750, cash: 750, receivedQty: 12.5 };
  const roster = partners.concat(partners.map((c) => c + "-R"), [SA, SB, SL]);
  const book = { version: "v900", sales: [], purchases: [LOT], pricing: PRICING,
    state: { roster, associates: partners.slice(), partners: partners.slice(), PRODUCTS: { salt: { name: "Salt" } }, OPEN: { byKey: {}, position: {} } } };
  ok(DR.floorFor(book, "salt", 12.5).floor === 900 && cards[PA][3][1] === 750 && cards[PA][2][1] === 445 && cards[PA][0][1] === 80 && DR.floorFor(book, "salt", 1).floor === 75
    && DR.leastFor(book, "salt", 12.5) === 855 && cards[SL][3][1] === 855,
    "the fixture: the Floor RM 900 at 12.5, his price RM 750 there, RM 445 at 6.25 and RM 80 at 1 unit over a Floor of RM 75, the -100% post RM 855: "
      + J({ floor: DR.floorFor(book, "salt", 12.5), partner: cards[PA], least: DR.leastFor(book, "salt", 12.5) }));

  /* 1. heldFor */
  const H = (c, q = 12.5) => DR.heldFor(book, "salt", q, c);
  ok(H(PA).floor === 750 && H(PA).held === "partner" && H(PA).exact === true && H(PA + "-R").floor === 900 && !H(PA + "-R").held && H(SA).floor === 900 && !H(SA).held
    && H(SL).floor === 900 && !H(SL).held && H(PA, 1).floor === 75 && !H(PA, 1).held && H(null).floor === 900,
    "his own account at 12.5 is held to his RM 750; his -R account, a stranger and a customer whose card sits under the Floor keep the Floor of RM 900; at 1 unit his card is over the Floor, which holds: "
      + J([H(PA), H(PA + "-R").floor, H(SA).floor, H(SL).floor, H(PA, 1)]));

  /* 2. THE DRAFTER'S FLAGS */
  const flagsOf = (party, total) => (DR.draftRow({ at: "2026-11-21T01:00:00.000Z", payload: { mode: "new", product: "salt", direction: "SELL", party, qty: 12.5, total, cash: 0, kg: 0, date: "2026-11-21" } }, book).flags || [])
    .filter((f) => /Floor|partner price|loses money/.test(f));
  const fA = flagsOf(PA, 750), fA5 = flagsOf(PA, 745), fS = flagsOf(SA, 750), fR = flagsOf(PA + "-R", 750);
  ok(fA.length === 0, "RM 750 for 12.5 units on his own account, COGS RM 60 a unit, draws no flag 3 or 4: " + J(fA));
  ok(fA5.some((f) => f.startsWith("RM 745 for the goods is RM 5 under their partner price of RM 750:")) && !fA5.some((f) => /under the Floor/.test(f)),
    "RM 745 is RM 5 under their partner price, in his words, never the Floor's: " + J(fA5));
  ok(fS.some((f) => f.startsWith("RM 750 for the goods is RM 150 under the Floor of RM 900")) && fR.some((f) => f.startsWith("RM 750 for the goods is RM 150 under the Floor of RM 900"))
    && !fS.concat(fR).some((f) => /partner price/.test(f)),
    "a stranger's RM 750 and his -R account's are RM 150 under the Floor of RM 900: " + J([fS, fR]));

  /* 3. THE REFUSALS' WORDS */
  const out5 = ONE.outsideBand(745, H(PA), DR.bandFor(book, "salt", 12.5)), ask5 = ONE.bandRefusal(out5, H(PA), 12.5), fr5 = ST.floorRefusal(745, H(PA), 12.5);
  ok(out5 && out5.side === "under" && out5.by === 5 && ask5.error === "RM 5 under their partner price of RM 750 at 12.5 unit. Give a reason and it stands as a one-off."
    && fr5 && fr5.error === "RM 745 is under their partner price of RM 750 at 12.5 unit, so it cannot be set"
    && ONE.oneOffFlag({ why: "A sample", side: "under", by: 5 }, "partner") === "One-off: RM 5 under their partner price, his reason: A sample."
    && ONE.oneOffFlag({ why: "A sample", side: "under", by: 5 }) === "One-off: RM 5 under the Floor, his reason: A sample.",
    "under his held figure the ask, floorRefusal and the One-off flag name their partner price; with no mark the Floor's words stand: " + J([ask5.error, fr5 && fr5.error]));

  /* 4. SALT ADMIN'S SALE READING AND LEDGER-AMEND */
  const read = (party, total) => (MI.makerTradeReading({ direction: "sale", product: "salt", party, qty: 12.5, total, date: "2026-11-21" }, book).floor || {});
  const rA = read(PA, 750), rA5 = read(PA, 745), rS = read(SA, 750), rR = read(PA + "-R", 750);
  ok(rA.rm === 900 && rA.under === false && rA.warn === null && rA5.under === true && rA5.short === 5 && /^RM 745 for the goods is RM 5 under their partner price of RM 750/.test(rA5.warn || "")
    && rS.under === true && rS.short === 150 && /under the Floor of RM 900/.test(rS.warn || "") && rR.under === true && /under the Floor of RM 900/.test(rR.warn || ""),
    "the sale reading shows the Floor, reads his RM 750 clean and his RM 745 under their partner price, and a stranger's and his -R account's RM 750 under the Floor: " + J([rA, rA5.warn, rS.warn, rR.warn]));
  const row = (rid, customer) => ({ rid, customer, product: "salt", date: "2026-11-21", qty: 12.5, total: 760, cash: 0, deliveredQty: 0 });
  const amBook = Object.assign({}, book, { sales: [row("s9001", PA), row("s9002", SA), row("s9003", PA + "-R")] });
  const amend = (rid, total) => MI.makerLedgerAmendment({ at: "2026-11-22T01:00:00.000Z", rid, kind: "Correction", date: "2026-11-22", fields: { total } }, amBook);
  const aA = amend("s9001", 750), aA5 = amend("s9001", 745), aS = amend("s9002", 750), aR = amend("s9003", 750);
  ok(!aA.error && aA.draft && !(aA.draft.flags || []).some((f) => /Floor|partner price/.test(f))
    && aA5.error === "RM 745.00 is under their partner price of RM 750.00 at 12.5 unit, so it cannot be set"
    && aS.error === "RM 750.00 is under the floor of RM 900.00 at 12.5 unit, so it cannot be set" && aR.error === aS.error,
    "a Correction of his own row to RM 750 is drafted with no floor flag, RM 745 is refused under their partner price, and a stranger's or his -R row's RM 750 under the floor: "
      + J([aA.error || "drafted", aA5.error, aS.error, aR.error]));

  /* 5. THE DESK'S boundaryScan, on the frozen master: four open sales of 12.5 units, each costing RM 700 (RM 56 a unit) */
  {
    const { openMaster } = await import("../tools/payload.mjs");
    const { w } = await openMaster(process.env.SALT_MASTER || undefined);
    const rd = (e) => JSON.parse(String(w.eval("JSON.stringify(" + e + ")")));
    const scan = rd(`(function(){
      roster.push('CP9-ZED','CP9-ZED-R','CP8-ZED','CS9-ZED');partners.push('CP9-ZED','CP8-ZED');associates.push('CP9-ZED','CP8-ZED');
      const row=(rid,c,total)=>({rid:rid,customer:c,date:'2026-10-14',qty:12.5,total:total,cost:700,cash:0,deliveredQty:12.5,deliveredOn:'2026-10-14'});
      sales.push(row('s99901','CP9-ZED',750),row('s99902','CP8-ZED',650),row('s99903','CP9-ZED-R',750),row('s99904','CS9-ZED',750));
      setProd('salt');recompute();
      return {floor:floorTotal(12.5),rows:boundaryScan().filter(function(x){return x.rule==='Margin floor'&&/^C[PS][89]-ZED/.test(x.who);}).map(function(x){return [x.who,x.sev];})};})()`);
    const sev = (who) => (scan.rows.find((x) => x[0] === who) || [null, null])[1];
    ok(scan.floor > 750 && !scan.rows.some((x) => x[0] === "CP9-ZED") && sev("CP8-ZED") === "breach" && sev("CP9-ZED-R") === "watch" && sev("CS9-ZED") === "watch",
      "boundaryScan: his own open sale under the Floor and over its own cost is no Margin floor row, under its own cost it is a breach, and his -R resale and a stranger's sale under the Floor are named: " + J(scan));
  }

  /* 6. THROUGH BOTH WORKERS */
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import("node:sqlite")); } catch (e) { /* older runtime */ }
  if (!DatabaseSync) { if (skip) skip("node:sqlite is unavailable here, so the held figure was not driven through the Workers"); return; }
  const O = await import("../stmt/orders.js");
  const { deskPass, amendOrder } = await import("../src/orders.js");
  const PE = (await import("../engine/position.mjs")).default;
  const { orderBook } = await import("./orderbook-harness.mjs");
  const { Store } = await import("./maker-order-controls.mjs");
  const deskW = (await import("../src/worker.js")).default, stmtW = (await import("../stmt/worker.js")).default;
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync(join(REPO, "migrations")).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(join(REPO, "migrations", f), "utf8"));
  const D1 = { prepare(sql) { const st = db.prepare(sql);
    const mk = (a) => ({ async run() { const r = st.run(...a); return { meta: { changes: Number(r.changes || 0) } }; },
      async first() { const r = st.get(...a); return r === undefined ? null : r; }, async all() { return { results: st.all(...a) }; } });
    const self = mk([]); self.bind = (...a) => mk(a); return self; } };
  const WHO = { PA: [PA, "cpab-cdef"], PB: [PB, "cpbb-cdef"], PC: [PC, "cpcb-cdef"], PD: [PD, "cpdb-cdef"], SA: [SA, "csab-cdef"], SB: [SB, "csbb-cdef"] };
  const setState = (k, doc) => db.prepare("INSERT OR REPLACE INTO state (key,doc) VALUES (?,?)").run(k, JSON.stringify(doc));
  let seq = 0;
  const seed = (collection, doc) => db.prepare("INSERT INTO entry (collection,seq,hash,doc) VALUES (?,?,?,?)").run(collection, seq++, "h" + seq, JSON.stringify(doc));
  seed("purchases", LOT);
  for (const [code] of Object.values(WHO)) seed("sales", { rid: "s8" + seq, customer: code, date: "2026-10-01", qty: 12.5, total: partners.includes(code) ? 750 : 1140, cash: partners.includes(code) ? 750 : 1140,
    deliveredQty: 12.5, deliveredOn: "2026-10-01", paidOn: "2026-10-01" });
  let open = { sales: [], state: { OPEN: { byKey: {}, position: {} } } };
  setState("roster", roster); setState("partners", partners); setState("associates", partners); setState("PRICING", PRICING); setState("OPEN", open.state.OPEN);
  db.prepare("INSERT INTO snapshot (one,v,stamped) VALUES (1,'v900',NULL)").run();
  const sent = [];
  const skv = new Store(), dkv = new Store();
  const KEY = "partner-held-maker-test-capability-01";
  const senv = { STMT: skv, STMT_DESK_KEY: "desk-key", ORDER_STORE: "object", COUNTER_MAKER_KEY: KEY };
  senv.ORDERBOOK = orderBook(senv).ns;
  await dkv.put("stmt-users", J(Object.fromEntries(Object.values(WHO).map(([c, u]) => [u, c]))));
  const assets = { fetch: async () => new Response(J({ id: "0123456789abcdef", v: "v900" }), { headers: { "content-type": "application/json" } }) };
  const denv = { SALT_QUEUE: dkv, SALT_LEDGER: D1, STMT_DESK_KEY: "desk-key", SALT_WRITE_KEY: "k-fixture", REQUIRE_ACCESS: "0", ASSETS: assets, COUNTER_MAKER_KEY: KEY,
    STMT_SITE: { fetch: async (url, init) => { sent.push(String(url) + " " + String((init && init.body) || "")); return stmtW.fetch(new Request(url, init), senv); } } };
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
  const rid = () => ("partnerHeldTap" + (++n) + "0".repeat(20)).slice(0, 24);
  const place = async (who, qty, total) => (await O.placeOrder(senv, WHO[who][1], { product: "salt", qty, mode: "collect", place: "", unit: total / qty, total, week: "", rid: rid() })).order;
  const orderOf = async (id) => (await O.allOrders(senv, true)).find((x) => x.id === id);
  const drafts = () => db.prepare("SELECT id,status,row,flags,entry FROM draft ORDER BY id").all().map((d) => ({ ...d, row: JSON.parse(d.row || "{}"), flags: JSON.parse(d.flags || "[]"), entry: JSON.parse(d.entry || "{}") }));
  const draftOf = (id) => drafts().filter((d) => d.entry && d.entry.orderId === id).pop() || null;
  const preOf = (id, stage) => db.prepare("SELECT status FROM preapproval WHERE order_id=? AND stage=? ORDER BY at DESC").get(id, stage) || null;
  const floorish = (fs) => (fs || []).filter((f) => /Floor|partner price|loses money|One-off/.test(f));
  const WHY = "Agreed with him by phone";

  /* Accept: his order at RM 750 for 12.5 is not asked, drafts no mark and no flag, and his yes approves it */
  const a = await place("PA", 12.5, 750);
  const pv = await call("/orders/" + a.id + "/preview", { total: 750 });
  ok(pv.status === 200 && pv.j.row && pv.j.row.total === 750 && pv.j.row.oneOff === undefined && floorish(pv.j.flags).length === 0 && pv.j.floor && pv.j.floor.rm === 900,
    "Accept's preview of his order at RM 750 for 12.5 units is not asked, carries no mark and no floor flag, and still shows the Floor of RM 900: " + J({ st: pv.status, e: pv.j.error, row: pv.j.row, flags: pv.j.flags, floor: pv.j.floor }));
  const pv5 = await call("/orders/" + a.id + "/preview", { total: 745 }), pv5W = await call("/orders/" + a.id + "/preview", { total: 745, oneOff: WHY });
  ok(pv5.status === 409 && pv5.j.error === "RM 5 under their partner price of RM 750 at 12.5 unit. Give a reason and it stands as a one-off." && pv5.j.outside && pv5.j.outside.by === 5
    && pv5W.status === 200 && pv5W.j.row && pv5W.j.row.oneOff && pv5W.j.row.oneOff.by === 5 && (pv5W.j.flags || []).includes("One-off: RM 5 under their partner price, his reason: " + WHY + "."),
    "RM 745 is asked by RM 5 in his words, and with a reason stands as a one-off whose flag names their partner price: " + J([pv5.status, pv5.j.error, pv5W.status, pv5W.j.flags]));
  const ac = await call("/orders/" + a.id + "/accept", { total: 750, delivery: 0, hash: pv.j.hash });
  const dA = draftOf(a.id);
  ok(ac.status === 200 && ac.j.approved === true && dA && dA.status === "approved" && dA.row.total === 750 && dA.row.oneOff === undefined && floorish(dA.flags).length === 0
    && (await orderOf(a.id)).status === "acknowledged",
    "his Accept at RM 750 is one tap: the row is drafted unmarked with no floor flag, his yes approves it and the order is agreed: " + J({ st: ac.status, e: ac.j.error, d: dA && [dA.status, dA.row.total, dA.flags] }));
  const s = await place("SA", 12.5, 1140);
  const pvS = await call("/orders/" + s.id + "/preview", { total: 750 });
  ok(pvS.status === 409 && pvS.j.error === "RM 150 under the Floor of RM 900 at 12.5 unit: a loss of RM 150 on this order. Give a reason and it stands as a one-off." && pvS.j.underFloor === true,
    "a stranger's order typed at RM 750 for 12.5 is still asked by RM 150 under the Floor: " + J([pvS.status, pvS.j.error]));

  /* restateTap: an agreed order of his amended to RM 750 is filed unasked; RM 745 is asked first, by RM 5 in his words; a stranger's to RM 750 by RM 150 */
  const agreed = async (who, r) => {
    seed("sales", r); open = DR.withPending(open, r); setState("OPEN", open.state.OPEN);
    const o = await place(who, r.qty, r.total);
    await O.deskMove(senv, WHO[who][1], o.id, { status: "acknowledged", mode: "collect" });
    await O.deskMove(senv, WHO[who][1], o.id, { mark: { ledgerKey: PE.ovKey(r), ack: "2026-11-05T01:00:00.000Z" } });
    return o;
  };
  const b = await agreed("PB", { rid: "s9101", customer: PB, date: "2026-11-05", qty: 12.5, total: 760, cash: 0 });
  const rs5 = await call("/orders/" + b.id + "/restate", { total: 745 });
  const asked5 = !preOf(b.id, "amend");
  const rs = await call("/orders/" + b.id + "/restate", { total: 750 });
  await deskPass(denv, new Date());
  const dB = draftOf(b.id);
  ok(rs5.status === 409 && rs5.j.error === "RM 5 under their partner price of RM 750 at 12.5 unit. Give a reason and it stands as a one-off." && asked5
    && rs.status === 200 && dB && dB.entry.payload.fields && dB.entry.payload.fields.total === 750 && !("oneOff" in dB.entry.payload) && floorish(dB.flags).length === 0,
    "his agreed order amended to RM 745 is asked by RM 5 in his words and nothing is filed; to RM 750 it is filed unasked, unmarked and with no floor flag: "
      + J({ r5: [rs5.status, rs5.j.error], r: [rs.status, rs.j.error], d: dB && [dB.entry.payload.fields, dB.flags] }));
  const pd = await agreed("PD", { rid: "s9103", customer: PD, date: "2026-11-05", qty: 12.5, total: 760, cash: 0 });
  const rsW = await call("/orders/" + pd.id + "/restate", { total: 745, oneOff: WHY });
  await deskPass(denv, new Date());
  const dD = draftOf(pd.id);
  ok(rsW.status === 200 && dD && dD.entry.payload.oneOff && dD.entry.payload.oneOff.side === "under" && dD.entry.payload.oneOff.by === 5
    && dD.flags.includes("One-off: RM 5 under their partner price, his reason: " + WHY + "."),
    "with a reason his amendment to RM 745 is filed as a one-off RM 5 under their partner price, and the Correction's card says so: " + J({ st: rsW.status, e: rsW.j.error, mark: dD && dD.entry.payload.oneOff, flags: dD && dD.flags }));
  const sb = await agreed("SB", { rid: "s9102", customer: SB, date: "2026-11-05", qty: 12.5, total: 1140, cash: 0 });
  const rsS = await call("/orders/" + sb.id + "/restate", { total: 750 });
  ok(rsS.status === 409 && rsS.j.error === "RM 150 under the Floor of RM 900 at 12.5 unit: a loss of RM 150 on this order. Give a reason and it stands as a one-off." && !preOf(sb.id, "amend"),
    "a stranger's agreed order amended to RM 750 is asked by RM 150 under the Floor: " + J([rsS.status, rsS.j.error]));

  /* the Counter's own amendment: his placed order changed to 12.5 units takes his card, RM 750, under the -100% post (RM 855) and the Floor, and is relayed */
  const c = await place("PC", 6.25, 445);
  const before = sent.length;
  const am = await amendOrder(denv, c.id, { u: WHO.PC[1], product: "salt", qty: 12.5, mode: "collect", rid: rid() });
  const relayed = sent.slice(before).filter((x) => x.includes("/" + c.id + "/replace"));
  ok(am.code !== "amendPrices" && relayed.length === 1 && /"total":750\b/.test(relayed[0]),
    "his own amendment on the Counter to 12.5 units is priced at his card, RM 750, held to that and not the -100% post, and relayed to the site: " + J({ code: am.code, e: am.error, relayed: relayed.length }));
}
