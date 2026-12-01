/* test/rid-gate.mjs: THE RECORD THAT GATES ITEM 3B (21 Nov 2026, his answer D: item 3 as two versions a week apart). The minute's kept tie-out writes KV
 * RIDGATE_KEY: since (when the healthy run began), count, repeat (orders that fell back on two kept tie-outs running), stale, clean, last (at most 500 ids).
 *   G1  the first pass with fallbacks begins the run: since is its own moment
 *   G2  a second pass with one of the same ids resets: since moves, repeat 1, and why says so; a pass of all new ids keeps since
 *   G3  a staleRid resets; a tie-out with a fault resets
 *   G4  the transient list never reaches TIEOUT_KEY, and last is capped at 500
 *   G5  a throwing get or put of the record leaves the tie-out kept and the stamps sent
 *   G6  ridGateDue: fresh and 7 days is due; 6 days is not; a stale record is not
 *   G7  (01 Dec 2026, cause two) an order whose Accept is approved and not landed in the book of the pass before is no repeat: two passes before the
 *       compaction keep the run, and so does the pass after it, which finds it landed and stamps it; once landed in the pass before and still falling
 *       back it resets; a rejected or a pending Accept resets, and so does one that cannot be read; with no bound kept (the mirror) the Accept is read
 *       through this pass's book
 *   G8  the gate reads at most RIDGATE_FATES Accepts a pass, and only of orders in both lists; the rest count as repeats
 *   G9  (Fable's review) an Accept tapped RIDGATE_YOUNG_MS or more before the pass is no longer excused, and is not read: a compaction that
 *       stops cannot keep a week of unstamped orders from resetting the run
 * Every assertion is red under its own mutation (test/rid-gate.mutations.json). */
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import POSITION_ENGINE from "../engine/position.mjs";
import { frozenBook } from "./frozen.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const V = "v1552", J = JSON.stringify;
const CODE = "ZZ1-AAA", DAY = "2026-11-18";
const key = (total, delivery = 0, customer = CODE, product = "oil") => POSITION_ENGINE.ovKey({ customer, date: DAY, total, delivery, product });
const row = (over) => Object.assign({ customer: CODE, date: DAY, product: "oil", qty: 10, total: 110, delivery: 0, cash: 110, deliveredQty: 10, road: "site", rev: "R2" }, over || {});
const AT = (n) => "2026-11-18T14:00:0" + n + ".000Z";
const mk = (n, total = 110 + n) => ({ id: "20261118" + "13592" + n + "-aaaaaa", u: "u1", code: CODE, status: "done", mode: "deliver", product: "oil", forFriend: false, qty: 10, total, delivery: 0, paid: total, moved: 10,
  at: "2026-11-18T13:59:22.294Z", ledgerKey: key(total), queued: { ack: AT(n), paid: total, moved: 10 }, history: [], payments: [] });
const T0 = new Date("2026-11-20T03:00:00.000Z"), MIN = 60000, DAYMS = 86400000;

export async function run({ ok }) {
  const { buildSeed } = await import("../tools/d1.mjs");
  const O = await import("../src/orders.js");
  const C = await import("../stmt/orders.js");
  /* fate(i): the Accept draft of order i, { status, committed } (approved and committed the evening before, unless given); ack(i): its id */
  const world = (n, fate, ack = AT) => {
    const db = new DatabaseSync(":memory:");
    for (const f of readdirSync(join(REPO, "migrations")).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(join(REPO, "migrations", f), "utf8"));
    const { NOTES, ...bookless } = frozenBook();
    db.exec(buildSeed({ v: V, stamped: "20 Nov 2026, 03:00 KL", ledger: { ...bookless, PRICING: { v: V, floors: {}, sizes: [1] }, OPEN: { v: V, count: 0, byKey: {} }, TERMS: {}, REWARD: { stated: {} }, STOCK: { books: {} } } }).sql);
    db.exec("UPDATE snapshot SET at='2026-11-19T23:00:00.000Z'");
    const mkq = (a, sql) => { const st = db.prepare(sql); return { run() { const x = st.run(...a); return { meta: { changes: Number(x.changes || 0) } }; }, first() { const x = st.get(...a); return x === undefined ? null : x; }, all() { return { results: st.all(...a) }; } }; };
    const D1 = { prepare(sql) { const o = mkq([], sql); o.bind = (...a) => mkq(a, sql); return o; } };
    for (const i of n) {
      const f = fate ? fate(i) : { status: "approved", committed: "2026-11-18T19:26:24.375Z" };
      db.prepare("INSERT INTO draft (id,status,collection,entry,row,reasoning,flags,party,drafter,drafted_at,decided_at,decided_by,amends,committed_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .run(ack(i), f.status, "sales", J({ at: ack(i), orderId: mk(i).id }), "{}", "r", "[]", CODE, "t", ack(i), ack(i), "t", null, f.committed);
    }
    return D1;
  };
  const kv = (m = new Map(), bad = {}) => ({ m, get: async (k, t) => { if (bad.get && k === O.RIDGATE_KEY) throw new Error("kv get down"); return m.has(k) ? (t === "json" ? JSON.parse(m.get(k)) : m.get(k)) : null; },
    put: async (k, v) => { if (bad.put && k === O.RIDGATE_KEY) throw new Error("kv put down"); m.set(k, v); }, delete: async (k) => { m.delete(k); } });
  /* one kept pass at `now` over orders (ids by number) with the rows' rids; the gate's record is carried from `from` (a kv map) */
  /* bookAt: the moment the Book's book carries (its bound); none is the mirror's form. fates counts the Accepts read by key this pass (ackFate's one query) */
  const pass = async (ids, now, from, { bad, rows, orders, fate, ack, bookAt, failFates } = {}) => {
    const q = kv(from ? new Map(from) : new Map(), bad); q.m.set("stmt-users", J({ u1: CODE })); q.m.set("orders:told", V); q.m.set("orders:fixed", "{}");
    const list = orders || ids.map((i) => mk(i)), sent = [];
    const STMT_SITE = { fetch: async (url, init) => {
      if (String(url).includes("/desk/orders?")) return Response.json({ ok: true, orders: list });
      const id = decodeURIComponent(String(url).split("/").pop()), i = list.findIndex((x) => x.id === id), b = init && init.body ? JSON.parse(init.body) : {};
      sent.push(id);
      const d = C.decideDesk(list[i], b, now.toISOString());
      if (d.error) return Response.json({ ok: false, error: d.error }, { status: d.status });
      if (d.ev) list[i] = Object.assign(list[i], C.applyEvent(JSON.parse(J(list[i])), d.ev).order);
      return Response.json({ ok: true, order: list[i] });
    } };
    const D1 = world(ids, fate, ack), counted = { fates: 0 };
    const env = { SALT_LEDGER: { prepare(sql) {
      if (/^SELECT status, .* FROM draft WHERE id=\?1$/.test(sql)) { counted.fates++; if (failFates) throw new Error("d1 down"); }
      return D1.prepare(sql);
    } }, SALT_QUEUE: q, STMT_SITE, STMT_DESK_KEY: "k" };
    const sales = rows || ids.map((i) => row({ rid: "s39" + i, total: 110 + i, cash: 110 + i }));
    let k; try { k = await O.tieOutKept(env, async () => ({ version: V, sales, state: { OPEN: { byKey: {} } }, ...(bookAt ? { at: bookAt } : {}) }), now); } catch (e) { k = { tie: { ok: false, error: String(e) }, st: null }; }
    return { ...k, q, sent, fates: counted.fates, rec: q.m.has(O.RIDGATE_KEY) ? JSON.parse(q.m.get(O.RIDGATE_KEY)) : null };
  };
  const quiet = console.log; let said = [];
  console.log = (...a) => { said.push(a.join(" ")); };
  try {
    /* G1 */
    const p1 = await pass([1, 2], T0);
    ok(p1.tie.clean && p1.rec && p1.rec.since === T0.toISOString() && p1.rec.at === T0.toISOString() && p1.rec.count === 2 && p1.rec.repeat === 0 && p1.rec.stale === 0 && !p1.rec.why,
      "G1: the first pass with fallbacks begins the run at its own moment: " + J(p1.rec));
    ok(J(p1.rec.last) === J([mk(1).id, mk(2).id].sort()) || J(p1.rec.last.slice().sort()) === J([mk(1).id, mk(2).id].sort()), "G1: the record holds the full list of fallback ids, last: " + J(p1.rec.last));
    /* G2 */
    const T1 = new Date(T0.getTime() + 5 * MIN), p2 = await pass([2, 3], T1, p1.q.m);
    ok(p2.rec.since === T1.toISOString() && p2.rec.repeat === 1 && /fell back on two kept tie-outs running/.test(p2.rec.why || ""), "G2: one of the same ids on the next pass resets the run, repeat 1, and says why: " + J(p2.rec));
    ok(said.some((s) => /^orders rid gate reset: /.test(s)), "G2: a reset prints one line: " + J(said));
    const T2 = new Date(T1.getTime() + 5 * MIN), p3 = await pass([4, 5], T2, p2.q.m);
    ok(p3.rec.since === T1.toISOString() && p3.rec.repeat === 0 && !p3.rec.why && p3.rec.count === 2, "G2: a pass whose fallbacks are all new ids keeps since: " + J(p3.rec));
    /* G3 */
    const stale = [mk(1, 110)]; stale[0].rid = "s390"; stale[0].ledgerKey = key(77);
    const T3 = new Date(T2.getTime() + 5 * MIN), p4 = await pass([1], T3, p3.q.m, { orders: stale, rows: [row({ rid: "s390", cancelled: true, total: 99 })] });
    ok(p4.rec.stale === 1 && p4.rec.since === T3.toISOString() && /staleRid/.test(p4.rec.why || ""), "G3: a staleRid resets the run: " + J(p4.rec));
    const T4 = new Date(T3.getTime() + 5 * MIN), unclean = [mk(1), Object.assign(mk(2, 50), { status: "ready", queued: { ack: AT(2) } })];
    const p5 = await pass([1], T4, p3.q.m, { orders: unclean, rows: [row({ rid: "s391", total: 111, cash: 111 }), row({ rid: "s392", total: 50, cash: 50, qty: 5, deliveredQty: 5 })] });
    ok(!p5.tie.clean && p5.rec.clean === false && p5.rec.since === T4.toISOString() && /not clean/.test(p5.rec.why || ""), "G3: a tie-out with a fault resets the run: " + J([p5.tie.clean, p5.rec]));
    /* G4 */
    const stored = JSON.parse(p1.q.m.get(O.TIEOUT_KEY));
    ok(!("ridFallbackAll" in stored) && !("ridFallbackAll" in p1.tie) && stored.ridFallback.count === 2, "G4: the transient full list never reaches TIEOUT_KEY nor the answer: " + J(Object.keys(stored)));
    const many = Array.from({ length: 520 }, (_, i) => { const t = 1000 + i; return Object.assign(mk(1, t), { id: "20261118135922-" + String(i).padStart(6, "0") }); });
    const bigRows = many.map((o, i) => row({ rid: "s" + (5000 + i), total: o.total, cash: o.total }));
    const big = await pass([], T0, null, { orders: many, rows: bigRows });
    ok(big.rec && big.rec.count === 520 && big.rec.last.length === 500, "G4: last is capped at 500 and count is the whole: " + J([big.rec && big.rec.count, big.rec && big.rec.last.length]));
    /* G5 */
    for (const bad of [{ get: true }, { put: true }]) {
      const p = await pass([1], T0, null, { bad });
      ok(p.tie.ok && p.tie.clean && p.q.m.has(O.TIEOUT_KEY) && p.st && p.st.stamped === 1 && p.sent.length === 1 && (!bad.get || (p.rec && p.rec.since === T0.toISOString())), "G5: a throwing " + Object.keys(bad)[0] + " of the record leaves the check kept and the stamp sent: " + J([p.tie.ok, p.st, p.sent]));
    }
    /* G6 */
    const rec = (since, at) => ({ v: 1, at: at.toISOString(), since: since.toISOString() }), NOW = new Date("2026-11-30T03:00:00.000Z");
    const d7 = O.ridGateDue(rec(new Date(NOW.getTime() - 7 * DAYMS - MIN), new Date(NOW.getTime() - MIN)), NOW);
    ok(d7.due === true && d7.since, "G6: a fresh record with a run of 7 days is due: " + J(d7));
    const d6 = O.ridGateDue(rec(new Date(NOW.getTime() - 6 * DAYMS), new Date(NOW.getTime() - MIN)), NOW);
    ok(d6.due === false && /under 7/.test(d6.why), "G6: a run of 6 days is not: " + J(d6));
    const dOld = O.ridGateDue(rec(new Date(NOW.getTime() - 9 * DAYMS), new Date(NOW.getTime() - 7 * 3600000)), NOW);
    ok(dOld.due === false && /stale/.test(dOld.why), "G6: a record 7 hours old is not: " + J(dOld));
    ok(O.ridGateDue(null, NOW).due === false && O.ridGateDue({ at: "x", since: "y" }, NOW).due === false, "G6: no record, or one unreadable, is not due");
    /* G7: the day of order 1, accepted by the tap on 19 Nov. Its row is on the book at once; its Accept lands at the compaction (16:05Z), the Book's load then 16:06Z */
    const UN = () => ({ status: "approved", committed: null }), LANDED = () => ({ status: "approved", committed: "2026-11-19T16:05:00.000Z" });
    const BA = "2026-11-19T12:00:00.000Z", BB = "2026-11-19T13:00:00.000Z", BC = "2026-11-19T16:06:00.000Z", BD = "2026-11-19T17:00:00.000Z";
    const U = (h) => new Date("2026-11-19T" + h + ":00:30.000Z");
    const a1 = await pass([1], U("12"), null, { fate: UN, bookAt: BA });
    ok(a1.rec.count === 1 && a1.rec.repeat === 0 && a1.rec.landing === 0 && a1.rec.bound === BA && a1.rec.since === U("12").toISOString() && a1.sent.length === 0,
      "G7: the first pass reads the day's order by key, stamps nothing, and keeps the moment of its book: " + J(a1.rec));
    const a2 = await pass([1], U("13"), a1.q.m, { fate: UN, bookAt: BB });
    ok(a2.rec.repeat === 0 && a2.rec.landing === 1 && a2.rec.since === U("12").toISOString() && !a2.rec.why && a2.rec.bound === BB,
      "G7: an approved order not landed, read by key on two passes running, keeps the run and is counted as landing: " + J(a2.rec));
    const a3 = await pass([1], U("16"), a2.q.m, { fate: LANDED, bookAt: BC });
    ok(a3.rec.repeat === 0 && a3.rec.landing === 1 && a3.rec.since === U("12").toISOString() && !a3.rec.why && a3.st && a3.st.stamped === 1,
      "G7: the pass after the compaction finds it landed, stamps it, and keeps the run, the pass before having had nothing to stamp: " + J([a3.rec, a3.st]));
    const a4 = await pass([1], U("17"), a3.q.m, { fate: LANDED, bookAt: BD });
    ok(a4.rec.repeat === 1 && a4.rec.landing === 0 && a4.rec.since === U("17").toISOString() && /fell back on two kept tie-outs running/.test(a4.rec.why || ""),
      "G7: landed in the book of the pass before and still read by key, it resets the run: " + J(a4.rec));
    for (const [word, f] of [["rejected", () => ({ status: "rejected", committed: null })], ["pending", () => ({ status: "pending", committed: null })]]) {
      const r1 = await pass([1], U("12"), null, { fate: f, bookAt: BA }), r2 = await pass([1], U("13"), r1.q.m, { fate: f, bookAt: BB });
      ok(r2.rec.repeat === 1 && r2.rec.landing === 0 && r2.rec.since === U("13").toISOString(), "G7: an order whose Accept is " + word + ", read by key on two passes, resets the run: " + J(r2.rec));
    }
    const f2 = await pass([1], U("13"), a1.q.m, { fate: UN, bookAt: BB, failFates: true });
    ok(f2.fates > 0 && f2.rec.repeat === 1 && f2.rec.landing === 0 && f2.rec.since === U("13").toISOString(), "G7: an Accept that cannot be read is judged a repeat, as before: " + J([f2.fates, f2.rec]));
    const m1 = await pass([1], U("12"), null, { fate: UN }), m2 = await pass([1], U("13"), m1.q.m, { fate: UN });
    ok(!("bound" in m1.rec) && m2.rec.repeat === 0 && m2.rec.landing === 1 && m2.rec.since === U("12").toISOString(),
      "G7: from the mirror, with no bound kept, the Accept is read through this pass's book, and one not landed keeps the run: " + J([m1.rec.bound, m2.rec]));
    /* G8: thirty such orders on two passes: the second reads twenty Accepts more than the first (stampable reads every candidate on both), and ten count as repeats */
    const AT2 = (i) => "2026-11-18T14:01:" + String(i).padStart(2, "0") + ".000Z", I = Array.from({ length: 30 }, (_, j) => 10 + j);
    const thirty = () => I.map((i) => Object.assign(mk(1, 200 + i), { id: "20261118140100-" + String(i).padStart(6, "0"), queued: { ack: AT2(i), paid: 200 + i, moved: 10 } }));
    const rows30 = I.map((i) => row({ rid: "s" + (600 + i), total: 200 + i, cash: 200 + i }));
    const g1 = await pass(I, U("12"), null, { orders: thirty(), rows: rows30, fate: UN, ack: AT2, bookAt: BA });
    const g2 = await pass(I, U("13"), g1.q.m, { orders: thirty(), rows: rows30, fate: UN, ack: AT2, bookAt: BB });
    ok(g1.rec.count === 30 && g2.rec.count === 30 && g2.rec.landing === O.RIDGATE_FATES && g2.rec.repeat === 30 - O.RIDGATE_FATES && g2.fates - g1.fates === O.RIDGATE_FATES,
      "G8: the gate reads at most " + O.RIDGATE_FATES + " Accepts a pass, only of orders in both lists, and the rest are repeats: " + J([g1.fates, g2.fates, g2.rec.landing, g2.rec.repeat]));
    /* G9: order 1's Accept was tapped at 14:00Z on 18 Nov; these passes are 37 and 38 hours on, the compaction never having come */
    const O9 = (h) => new Date("2026-11-20T" + h + ":00:30.000Z");
    const o1 = await pass([1], O9("03"), null, { fate: UN, bookAt: "2026-11-20T02:00:00.000Z" }), o2 = await pass([1], O9("04"), o1.q.m, { fate: UN, bookAt: "2026-11-20T03:30:00.000Z" });
    ok(O.RIDGATE_YOUNG_MS === 36 * 3600000 && o2.rec.repeat === 1 && o2.rec.landing === 0 && o2.rec.since === O9("04").toISOString() && o2.fates === o1.fates,
      "G9: an Accept tapped a day and a half before and still not landed counts as a repeat, unread: " + J([o2.rec.repeat, o2.rec.landing, o1.fates, o2.fates]));
  } finally { console.log = quiet; }
}
