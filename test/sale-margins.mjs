/* test/sale-margins.mjs: WHAT EACH SALE MADE, AND SALT COUNTED EVERY OTHER SALE (his words, 27 Dec 2026: "more useful to me is the gross margin from that
 * sale", "a salt count must be done every other sale"). The reading (src/margins.js), its road (GET /all/maker/margins) and what Salt Admin draws of it.
 * Each check is red under its own mutation (test/sale-margins.mutations.json):
 *   G1  a sale makes its goods less the cost on its row, the delivery charge apart; a cancelled, written-off, given, reward, loyalty or rebate row is no
 *       sale, and a row with no cost states no margin
 *   G2  the units a salt count finds missing are shared over the units sold since the count before, each at its own sale's cost; another book carries none
 *   G3  a surplus is no gain, and units missing with no sale between two counts are charged to no sale and said apart
 *   G4  a sale waits for a count until one covers it: by the day, and on the count's own day by the moment each was sent, a moment of another day unused
 *   G5  two counts of one day stand in the order they were taken
 *   G6  a count is due from the second salt sale since the last, never at the first, and goods still to go are no sale out
 *   G7  the moments are the approved salt entries of sixty days: the last that moved goods, never one of money alone; with none to read the days stand
 *   G8  the Desk's road answers a read alone, needs its key and its mirror, and the Counter relays it
 *   P1  a row under Done leads with the margin and says the goods; the headline says what the sales shown made; without the reading both stand as they did
 *   P2  the order's card says how the margin is made up; goods still to go say expected; a cancelled and a practice order have none; a book row's card has it
 *   P3  the to-do asks for a salt count once one is due and opens the count form on salt and today; none while a count waits, nor before one is due
 *   P4  the reading is asked again when the orders move and never on a read that moved nothing; a failed one leaves what stood
 * The codes are invented (rule 2 allows codes); every figure is invented. */
import { saleMargins, readMoments, momentsOf, MOMENT_DAYS } from "../src/margins.js";
import { handleMaker } from "../stmt/maker.js";
import { richOwnerPage, byAct, enter } from "./maker-act.mjs";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const J = JSON.stringify, DAY = 86400000;
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
/* the owner's identity, read from the module rather than written again here */
const OWNER_ID = { email: (readFileSync(new URL("../stmt/maker.js", import.meta.url), "utf8").match(/const OWNER_EMAIL = "([^"]+)"/) || [])[1] };

const sale = (rid, x = {}) => ({ rid, customer: "CA4-DAM", date: "2026-12-10", qty: 1, total: 100, cost: 60, deliveredQty: x.qty || 1, deliveredOn: x.date || "2026-12-10", road: "order", ...x });
const count = (date, qty, drift, product = "salt") => ({ date, product, qty, drift });
const book = (sales, COUNTS = []) => ({ version: "v1", sales, state: { COUNTS } });

export async function run({ ok, pageWork, KV, worker, REPO }) {
  const guarded = async (name, body) => { try { await body(); } catch (e) { ok(false, "block " + name + " stopped on an error: " + (e && e.stack)); } };

  await guarded("G1", async () => {
    const r = saleMargins(book([sale("s1", { delivery: 15 }), sale("s2", { cancelled: true }), sale("s3", { defaulted: true }), sale("s4", { goodwill: true }), sale("s5", { rewardOf: "s1" }),
      sale("s6", { loyal: true }), sale("s7", { rebate: true }), sale("s8", { cost: undefined }), sale("s9", { product: "oil", total: 50, cost: 70 })]), []);
    ok(J([Object.keys(r.sales), r.sales.s1.made, r.sales.s1.goods, r.sales.s8.made, r.sales.s8.cost, r.sales.s9.made]) === J([["s1", "s8", "s9"], 40, 100, null, null, -20]),
      "G1 a sale makes its goods less the cost on its row, the delivery apart; a row that is no sale is out, one with no cost states none: " + J(r.sales));
  });

  await guarded("G2", async () => {
    const r = saleMargins(book([sale("old", { date: "2026-12-01", qty: 5 }), sale("a", { qty: 4, total: 400, cost: 200 }), sale("b", { qty: 2, total: 200, cost: 120, date: "2026-12-11" }),
      sale("oil", { product: "oil", qty: 4, total: 400, cost: 200 })], [count("2026-12-02", 20, 0), count("2026-12-12", 11, -3), count("2026-12-11", 9, -4, "oil")]), []);
    const f = (k) => [r.sales[k].shortUnits, r.sales[k].short, r.sales[k].made];
    ok(J([f("a"), f("b"), f("old"), f("oil"), r.sales.oil.counted]) === J([[2, 100, 100], [1, 60, 20], [undefined, undefined, 40], [undefined, undefined, 200], undefined]),
      "G2 three units missing are shared by the units sold since the count before, each at its own cost, and no other book carries any: " + J([f("a"), f("b"), f("old"), f("oil")]));
  });

  await guarded("G3", async () => {
    const up = saleMargins(book([sale("a")], [count("2026-12-12", 11, 2)]), []);
    const none = saleMargins(book([sale("a")], [count("2026-12-12", 11, 0), count("2026-12-14", 8, -3)]), []);
    ok(up.sales.a.made === 40 && up.sales.a.short === undefined && up.count.last.short === 0 && up.count.last.unshared === false
      && none.sales.a.made === 40 && none.count.last.short === 3 && none.count.last.unshared === true,
      "G3 a surplus is no gain, and units missing with no sale between two counts are charged to none and said apart: " + J([up.sales.a, up.count.last, none.sales.a, none.count.last]));
  });

  const at = (day, hh) => new Date(Date.parse(day + "T" + hh + ":00+08:00")).toISOString();
  const went = (rid, day, hh) => ({ id: at(day, hh), collection: "sales", amends: rid, moved: 1 }), shelf = (day, hh, qty) => ({ id: at(day, hh), collection: "count", day, qty });

  await guarded("G4", async () => {
    const S = ["before", "early", "late", "plain", "stray", "after"], D = { before: "2026-12-11", after: "2026-12-13" };
    const rows = [went("early", "2026-12-12", "09:00"), shelf("2026-12-12", "12:00", 11), went("late", "2026-12-12", "18:00"), went("stray", "2026-12-13", "08:00")];
    const read = (r) => { const g = saleMargins(book(S.map((k) => sale(k, { date: D[k] || "2026-12-12" })), [count("2026-12-12", 11, 0)]), r); return [S.map((k) => g.sales[k].counted), g.count.since, g.byDay === true, g.count.last.at]; };
    const byMoment = read(rows), byDay = read(null);
    ok(J(byMoment) === J([[true, true, false, true, true, false], 2, false, at("2026-12-12", "12:00")]) && J(byDay) === J([[true, true, true, true, true, false], 1, true, null]),
      "G4 a sale before the count's day is in it and one after waits; on its own day the moments say, one of another day unused, and without them the day does: " + J([byMoment, byDay]));
  });

  await guarded("G5", async () => {
    const B = book([sale("a", { date: "2026-12-12" }), sale("b", { date: "2026-12-12" })], [count("2026-12-12", 7, -1), count("2026-12-12", 9, -0.5)]);
    const r = saleMargins(B, [went("a", "2026-12-12", "09:00"), shelf("2026-12-12", "10:00", 9), went("b", "2026-12-12", "11:00"), shelf("2026-12-12", "12:00", 7)]);
    ok(r.sales.a.shortUnits === 0.5 && r.sales.b.shortUnits === 1 && r.count.last.qty === 7 && r.count.last.at === at("2026-12-12", "12:00"),
      "G5 two counts of one day stand in the order they were taken, each with the sales before it: " + J([r.sales.a, r.sales.b, r.count.last]));
  });

  await guarded("G6", async () => {
    const C = [count("2026-12-12", 11, 0)], out = (n, x = {}) => Array.from({ length: n }, (_, i) => sale("n" + i, { date: "2026-12-14", ...x }));
    const read = (s, c = C) => { const g = saleMargins(book(s, c), []).count; return [g.since, g.due]; };
    const got = [read(out(1)), read(out(2)), read(out(2, { deliveredQty: 0 })), read(out(2, { product: "oil" })), read(out(3), []), saleMargins(book([], []), []).count.last];
    ok(J(got) === J([[1, false], [2, true], [0, false], [0, false], [3, true], null]), "G6 due from the second salt sale since the last count, never at the first, none for goods still to go or another book: " + J(got));
  });

  /* a real D1 with every migration, the book in its mirror and the approvals in the draft table */
  const { DatabaseSync } = await import("node:sqlite");
  const mirror = () => {
    const db = new DatabaseSync(":memory:");
    for (const file of readdirSync(join(REPO, "migrations")).filter((f) => /^[0-9]+_.*[.]sql$/.test(f)).sort()) db.exec(readFileSync(join(REPO, "migrations", file), "utf8"));
    const d1 = { batch: async (list) => list.map((s) => s.all()), prepare(sql) { const st = db.prepare(sql);
      const bound = (a) => ({ run() { return { meta: { changes: Number(st.run(...a).changes) } }; }, first() { return st.get(...a) || null; }, all() { return { results: st.all(...a) }; } });
      return Object.assign(bound([]), { bind: (...a) => bound(a) }); } };
    return { db, d1 };
  };
  const cols = (db) => db.prepare("PRAGMA table_info(draft)").all();
  const draft = (db, o) => { const need = cols(db).filter((c) => c.notnull && c.dflt_value === null && !(c.name in o)).reduce((a, c) => ({ ...a, [c.name]: /INT|REAL/.test(c.type) ? 0 : "" }), {});
    const all = { ...need, ...o }, k = Object.keys(all); db.prepare("INSERT INTO draft(" + k.join(",") + ") VALUES (" + k.map(() => "?").join(",") + ")").run(...k.map((x) => all[x])); };

  await guarded("G7", async () => {
    const { db, d1 } = mirror(), now = Date.parse("2026-12-20T04:00:00.000Z"), day = (n) => new Date(now - n * DAY).toISOString();
    const put = (id, o) => draft(db, { id, status: "approved", collection: "sales", party: "CA4-DAM", product: "salt", row: J(o.row || {}), entry: J({ payload: o.payload || {} }), ...(o.amends ? { amends: o.amends } : {}), ...(o.set || {}) });
    put(day(5), { amends: "s1", payload: { kg: 1, cash: 0 } });
    put(day(4), { amends: "s1", payload: { kg: 0, cash: 50 } });
    put(day(3), { amends: "s2", payload: { fields: { deliveredQty: 2 } } });
    put(day(2), { row: { rids: ["s3"], deliveredQty: 1, date: "2026-12-18" } });
    put(day(1.9), { row: { rids: ["s4"], deliveredQty: 0, date: "2026-12-18" } });
    put(day(1.5), { amends: "s5", payload: { kg: 1 }, set: { product: "oil" } });
    put(day(1.4), { amends: "s6", payload: { kg: 1 }, set: { status: "pending" } });
    put(day(MOMENT_DAYS + 1), { amends: "s7", payload: { kg: 1 } });
    put(day(1), { row: { date: "2026-12-19", qty: 7.5 }, set: { collection: "count" } });
    const rows = await readMoments(d1, now), m = momentsOf(rows), bad = await readMoments({ prepare() { throw new Error("no such table"); } }, now);
    ok(J({ ...m.gone }) === J({ s1: day(5), s2: day(3), s3: day(2) }) && J(m.counts) === J([{ day: "2026-12-19", qty: 7.5, at: day(1) }]) && bad === null,
      "G7 the approved salt entries of sixty days: the last that moved goods, never money alone, and the count; a failed read is none: " + J([{ ...m.gone }, m.counts, bad]));
    const drift = J([momentsOf([{ id: "x1", collection: "sales", amends: "s1", moved: null, fixed: 0 }]).gone.s1, momentsOf(null).counts]);
    ok(drift === J([null, []]), "G7 a Correction that takes the goods back to nothing is no handover, and no rows are no moments: " + drift);
  });

  await guarded("G8", async () => {
    const { db, d1 } = mirror(), key = "counter-maker-test-key-0123456789abcdef", env = { COUNTER_MAKER_KEY: key, SALT_QUEUE: new KV(), SALT_LEDGER: d1 };
    const counter = { COUNTER_MAKER_KEY: key, DESK_MAKER: { fetch: (request) => worker.fetch(request, env, { waitUntil() {} }) } };
    const call = async (method) => { const r = await handleMaker(new Request("https://counter.test/all/maker/margins", { method, ...(method === "POST" ? { body: "{}" } : {}) }), counter, "/all/maker/margins", OWNER_ID); return [r.status, await r.json()]; };
    const desk = async (method, k) => (await worker.fetch(new Request("https://desk.internal/_internal/maker/margins", { method, headers: { "X-Counter-Maker-Key": k } }), env, { waitUntil() {} })).status;
    const early = await call("GET");
    for (const [k, v] of Object.entries({ PRODUCTS: { salt: { name: "salt" } }, PROD_ORDER: ["salt"], roster: [], COUNTS: [] })) db.prepare("INSERT INTO state(key,doc) VALUES (?,?)").run(k, J(v));
    db.prepare("INSERT INTO snapshot(one,v,stamped) VALUES (1,'margins-fixture',NULL)").run();
    const got = await call("GET"), post = await call("POST"), direct = [await desk("GET", key), await desk("POST", key), await desk("GET", "wrong")];
    ok(early[1].ok !== true && got[0] === 200 && J(got[1].reading.count) === J({ book: "salt", every: 2, since: 0, due: false, last: null }) && J(got[1].reading.sales) === "{}" && post[0] === 405
      && direct[0] === 200 && direct[1] === 405 && direct[2] >= 400,
      "G8 the Desk's road answers a read alone with its key and its mirror, and the Counter relays it: " + J([early, got, post[0], direct]));
  });

  /* ---- what Salt Admin draws ---- */
  const base = { product: "salt", mode: "collect", qty: 1, moved: 1, movedOn: "2026-10-05", total: 200, paid: 200, delivery: 0, status: "done", at: "2026-10-04T07:00:00.000Z", msgs: [], payments: [], history: [] };
  const made = (u) => [{ ...base, u, id: "ord-m1", rid: "s901" }, { ...base, u, id: "ord-m2", ledgerKey: "K2" }, { ...base, u, id: "ord-m3", rid: "s903", total: 150, paid: 150 }, { ...base, u, id: "ord-m4", rid: "s904" },
    { ...base, u, id: "ord-mc", rid: "s905", status: "cancelled", moved: 0, paid: 0 }, { ...base, u, id: "ord-mt", rid: "s901", test: true }, { ...base, u, id: "ord-mo", rid: "s906", status: "acknowledged", moved: 0, paid: 0 }];
  const reading = (count = {}) => ({ sales: { s901: { goods: 200, cost: 96, short: 22.5, shortUnits: 0.469, made: 81.5, counted: true }, s902: { goods: 200, cost: 96, made: 104, counted: false },
    s903: { goods: 150, cost: 180, made: -30, counted: true }, s904: { goods: 200, cost: null, made: null }, s905: { goods: 200, cost: 96, made: 104 }, s906: { goods: 200, cost: 90, made: 110 }, s950: { goods: 300, cost: 100, made: 200, counted: true } },
    keys: { K2: "s902" }, count: { book: "salt", every: 2, since: 17, due: true, last: { day: "2026-10-06", at: null, qty: 11, short: 7.5, unshared: false }, ...count } });
  const row950 = { rid: "s950", key: "K950", party: "CX9-ZED", product: "salt", qty: 2, total: 300, delivery: 0, paid: 100, handed: 2, left: 0, owed: 200, stage: "paid", road: "order", date: "2026-10-04", waiting: 0 };
  let now = reading(), asks = 0, down = false, more = (l) => l, drafts = [];
  const open = () => richOwnerPage({ pageWork, probe: true, review: (j) => ({ ...j, orders: j.orders.concat(more(made(j.orders[0].u))), rows: (j.rows || []).concat([row950]), drafts: (j.drafts || []).concat(drafts) }),
    extra: (route) => { if (route !== "/all/maker/margins") return undefined; asks++; return down ? { refuse: "The Desk mirror is required.", status: 503 } : { ok: true, reading: now }; } });
  const quiet = async (p) => { for (let i = 0; i < 4; i++) await p.work.quiet(); };
  const rowOf = (d, id) => { const li = d.querySelector('#makerOrderList [data-rowof="' + id + '"]'); return li && [t(li.querySelector(".amb-row__amount")), t(li.querySelector(".amb-row__age")), (/gross margin [^,]*(, before a salt count)?/.exec(li.querySelector(".ordrow").getAttribute("aria-label")) || ["none"])[0],
    li.querySelector(".amb-row__amount").classList.contains("amb-neg")]; };
  const lead = (d) => t(d.getElementById("makerReviewStatus"));
  const loadsDone = async (p) => { enter(p.d, "orders", "done"); await quiet(p); };

  await guarded("P1", async () => {
    const p = await open();
    try {
      await quiet(p); await loadsDone(p);
      const rows = ["ord-m1", "ord-m2", "ord-m3", "ord-m4"].map((id) => rowOf(p.d, id));
      ok(J(rows) === J([["81.50", "margin of 200", "gross margin 81.50 of 200", false], ["104", "uncounted, of 200", "gross margin 104 of 200, before a salt count", false],
        ["-30", "margin of 150", "gross margin -30 of 150", true], ["200", "", "none", false]]),
        "P1 a row under Done leads with the margin, says the goods and whether it waits for a count, a loss in its own tone; one with no cost says its total: " + J(rows));
      ok(/^155[.]50 gross margin of 550 sold; 1 sale waits for a salt count[.]$/.test(lead(p.d)), "P1 the headline is what the sales shown made, of what they sold for: " + lead(p.d));
    } finally { p.w.close(); }
    down = true;
    const q = await open();
    try { await quiet(q); await loadsDone(q); const was = rowOf(q.d, "ord-m1");
      ok(J(was) === J(["200", "", "none", false]) && / settled on [0-9]+ done orders? shown/.test(lead(q.d)) && !byAct(q.d, "need.count-due"), "P1 without the reading a row says its total and the headline what was settled, and no count is asked for: " + J([was, lead(q.d)]));
    } finally { q.w.close(); down = false; }
  });

  await guarded("P2", async () => {
    const p = await open();
    try {
      await quiet(p);
      const cardOf = async (id) => { p.w.__owner("openOrder(" + J(id) + ")"); await quiet(p); const c = p.d.querySelector('#makerReview [data-maker-card="' + id + '"]'), m = c && c.querySelector(".omade"), bill = c && c.querySelector(".obill");
        return [!!c, m ? [...m.querySelectorAll(".amb-setting")].map(t) : null, !!(m && bill && (bill.compareDocumentPosition(m) & 4))]; };
      await loadsDone(p);
      const done = [await cardOf("ord-m1"), await cardOf("ord-m2"), await cardOf("ord-m3")];
      enter(p.d, "orders", "ended"); await quiet(p); const off = await cardOf("ord-mc");
      enter(p.d, "orders", "todo"); await quiet(p); enter(p.d, "orders", "open"); await quiet(p); const ahead = await cardOf("ord-mo");
      ok(J(done) === J([[true, ["Goods less cost200.00 less 96.00104.00", "Missing at the countIts share, 0.469 unit-22.50", "Gross margin41% of the goods81.50"], true],
        [true, ["Gross margin52% of the goods, before a salt count104.00"], true], [true, ["Gross margin-20% of the goods-30.00"], true]]),
        "P2 a card says the goods less cost, the share missing and the margin, or the margin alone where nothing is missing, under what they pay: " + J(done));
      ok(ahead[0] && J(ahead[1]) === J(["Gross margin55% of the goods, expected110.00"]) && off[0] && off[1] === null, "P2 goods still to go say expected, and a cancelled order has none: " + J([ahead, off]));
      const test = p.w.__owner("ordMade({id:'ord-mt',rid:'s901',test:true,total:200,qty:1,moved:1,status:'done'})");
      const box = p.w.__owner("(function(){ var b=document.createElement('div'); rowCard(b,{id:'row:s950',parts:'orders.open',row:makerData.rows.filter(function(r){ return r.rid==='s950'; })[0]}); return b; })()");
      ok(test === null && box && t(box.querySelector(".omade")) === "Gross margin67% of the goods200.00", "P2 a practice order has none, and a book row's card says its margin: " + J([test, box && t(box.querySelector(".omade"))]));
    } finally { p.w.close(); }
  });

  await guarded("P3", async () => {
    const need = (p) => byAct(p.d, "need.count-due");
    const p = await open();
    try {
      await quiet(p); enter(p.d, "needs"); await quiet(p);
      const li = need(p) && need(p).closest("[data-need]"), said = t(li);
      if (need(p)) need(p).click(); await quiet(p);
      const bk = byAct(p.d, "record.count.book"), dt = byAct(p.d, "record.count.date"), today = p.w.__owner("tripToday()");
      ok(!!li && li.getAttribute("data-need") === "n:salt" && /Count the salt/.test(said) && /17 sales/.test(said) && !!bk && bk.value === "salt" && !!dt && dt.value === today,
        "P3 the to-do asks for a salt count, says how many sales went out uncounted, and opens the form on salt and today: " + J([said, bk && bk.value, dt && dt.value, today]));
    } finally { p.w.close(); }
    now = reading({ book: "oil" });   /* the form's own first choice is salt, so another book proves the fill */
    const b = await open(); try { await quiet(b); need(b).click(); await quiet(b); const bk = byAct(b.d, "record.count.book"); ok(!!bk && bk.value === "oil", "P3 the form opens on the book the reading names: " + (bk && bk.value)); } finally { b.w.close(); now = reading(); }
    const shown = [];
    drafts = [{ id: "d-ct", status: "pending", collection: "count", type: "Count", party: "", product: "salt", row: { product: "salt", qty: 9, date: "2026-10-10" }, entry: { at: "2026-10-10T01:00:00.000Z", type: "Count", payload: { mode: "count", product: "salt" } } }];
    const w = await open(); try { await quiet(w); shown.push(!!need(w)); } finally { w.w.close(); drafts = []; }
    drafts = [{ id: "d-co", status: "pending", collection: "count", type: "Count", party: "", product: "oil", row: { product: "oil", qty: 9, date: "2026-10-10" }, entry: { at: "2026-10-10T01:00:00.000Z", type: "Count", payload: { mode: "count", product: "oil" } } }];
    const o = await open(); try { await quiet(o); shown.push(!!need(o)); } finally { o.w.close(); drafts = []; }
    now = reading({ since: 1, due: false });
    const n = await open(); try { await quiet(n); shown.push(!!need(n)); } finally { n.w.close(); now = reading(); }
    ok(J(shown) === J([false, true, false]), "P3 a salt count that waits under Approve asks for no other, an oil one does not answer for it, and none is asked before it is due: " + J(shown));
  });

  await guarded("P4", async () => {
    asks = 0; const p = await open();
    try {
      await quiet(p); await loadsDone(p); const first = asks;
      p.w.__owner("loadMaker()"); await quiet(p); const still = asks;
      more = (l) => l.map((o) => o.id === "ord-mo" ? { ...o, moved: 1, status: "ready" } : o); now = reading(); now.sales.s901.made = 60; now.sales.s901.short = 44;
      p.w.__owner("loadMaker()"); await quiet(p); const moved = asks, row = rowOf(p.d, "ord-m1");
      down = true; more = (l) => l.slice(0, 5);
      p.w.__owner("loadMaker()"); await quiet(p); const kept = rowOf(p.d, "ord-m1");
      ok(first === 1 && still === 1 && moved === 2 && asks === 3 && row[0] === "60" && kept[0] === "60", "P4 the reading is asked once, not again on a read that moved nothing, again when an order moves, and a failed one leaves what stood: " + J([first, still, moved, asks, row, kept]));
    } finally { p.w.close(); down = false; more = (l) => l; now = reading(); }
  });
}
