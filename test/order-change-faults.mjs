/* test/order-change-faults.mjs: FOUR OLDER FAULTS IN HOW AN ORDER IS CHANGED (his "Try to solve in a new session", 29 Dec 2026).
 * One order driven the whole road, over a D1 of its own: the Desk's tap, the order book's own decision, the minute's pass, the drafter, his Approve or
 * Reject, the Book's own booking and the return leg. Nothing of the road is stood in for but the network. Invented codes only (rule 2).
 *   F1  a take-back reaches the Desk by both its roads: every order move Salt Admin sends is on the Counter's gate, and the Desk's own list has it
 *   F2  a finished order changed on the day it was accepted, its rid not on it yet, is booked: the entry names the row its own Accept made (the rid the Book
 *       wrote on that draft), beside a finished hand-typed twin of the same customer, day and total which is never taken
 *   F3  with nothing to say which sale is the order's, the change is refused at the tap: nothing filed, nothing told; a row still to come is waited for
 *   F4  a take-back on that day books too, and one offered again after his Reject names its row
 *   F5  a collection made a delivery at a charge, undone: a collection again, on the order and in its next move
 *   F6  a delivery made a collection, undone: the charge and the way come back, where it was refused
 *   F7  two undos in a row each put back their own; a change of figures alone puts back no way
 *   F8  a change of way he rejects goes back both ways, with a charge and without one, at the next minute, once
 *   F9  a change of way offered again after its Reject healed brings the way with it
 *   F10 goods out: a change of way undone or rejected follows the row's own word; goods that went the way the order says stay so
 *   F13 to F15 a way he chose since is never put back, nor goods that went out; two rejected in a row; a rejection beside a twin; a word left on a row with nothing out
 *   F11 Ready to collect on a delivery with a charge is refused in words that name the Change sheet, nothing moved; free, it is taken as before
 *   F12 the fold and the tap keep the way on the step, a sale's alone and only in its own shape, and the drafter's row is as it was without it
 * Every assertion is red under its own mutation (test/order-change-faults.mutations.json). */
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import E from "../engine/position.mjs";
import { applyAmend, planBatch } from "../engine/apply.mjs";
import * as S from "../engine/stages.mjs";
import * as O from "../src/orders.js";
import { runDrafter } from "../src/drafter.js";
import { bookEntry, lawCtx } from "../src/book.js";
import * as C from "../stmt/orders.js";
import { frozenBook } from "./frozen.mjs";
import { Store } from "./maker-order-controls.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify, copy = (x) => JSON.parse(J(x));
const V = "v1761", CODE = "ZZ1-QQQ", DAY = "2031-02-03", ID = "20310203010000-abcd12", ACK = "2031-02-03T01:05:00.000Z", RID = "s9301";
const MIGRATIONS = readdirSync(join(REPO, "migrations")).filter((x) => /^\d+_.*\.sql$/.test(x)).sort().map((f) => readFileSync(join(REPO, "migrations", f), "utf8"));

/* the whole road for one order. `row` and `order` are laid over a delivery-free, agreed salt sale; `twin` is a second row; `rids` false leaves the Accept's draft unnamed */
export async function world({ row = {}, order = {}, twin = null, rids = true, held = true } = {}) {
  const db = new DatabaseSync(":memory:");
  for (const m of MIGRATIONS) db.exec(m);
  const D1 = { async batch(sts) { return Promise.all(sts.map((s) => s.run())); }, prepare(sql) { const st = db.prepare(sql);
    const mk = (a) => ({ async run() { const r = st.run(...a); return { meta: { changes: Number(r.changes || 0) } }; }, async first() { const r = st.get(...a); return r === undefined ? null : r; }, async all() { return { results: st.all(...a) }; } });
    const self = mk([]); self.bind = (...a) => mk(a); return self; } };
  const fb = frozenBook(), rw = Object.assign({ rid: RID, customer: CODE, date: DAY, product: "salt", qty: 1, total: 100, delivery: 0, cash: 0, deliveredQty: 0, road: "site", cost: 60, note: "n" }, row);
  const law = Object.assign({}, fb, { sales: (held ? [rw] : []).concat(twin ? [twin] : []), purchases: fb.purchases, roster: fb.roster.concat([CODE]), customerRefunds: [] });
  const derived = { OPEN: { v: V, count: 0, byKey: {} }, TERMS: {}, REWARD: { stated: {} }, STOCK: { today: DAY, books: {} } };
  let rev = 1; const booked = held ? [ACK] : [];
  const mirror = async () => ({ version: "book@" + rev, at: "2031-02-02T17:00:00.000Z", booked: booked.slice(), sales: copy(law.sales), purchases: law.purchases, customerRefunds: copy(law.customerRefunds), contacts: [],
    pricing: { v: "book@" + rev, byProduct: { salt: { stockCost: 60, floors: { "0.5": { floor: 40 }, 1: { floor: 65 } }, sizes: [0.5, 1] } } }, state: Object.assign({}, Object.fromEntries(Object.entries(law).filter(([k]) => !["sales", "purchases", "customerRefunds", "NOTES"].includes(k))), derived) });
  db.prepare("INSERT INTO draft (id,status,collection,entry,row,reasoning,flags,party,drafter,drafted_at,decided_at,decided_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
    .run(ACK, "approved", "sales", J({ at: ACK, orderId: ID, status: "Pending" }), J(Object.assign({ customer: CODE, date: DAY, qty: rw.qty, total: rw.total, delivery: rw.delivery }, rids ? { rids: [RID], booked_seq: 1 } : {})), "r", "[]", CODE, "t", ACK, ACK, "t");
  const paid = rw.cash, moved = rw.deliveredQty, done = paid >= rw.total + (rw.delivery || 0) - 0.004 && moved >= rw.qty - 0.0004;
  const site = { o: Object.assign({ id: ID, u: "abcd-efgh", status: done ? "done" : "acknowledged", mode: "collect", product: "salt", qty: rw.qty, total: rw.total, delivery: rw.delivery || 0, paid, moved, at: "2031-02-03T01:00:00.000Z",
    ledgerKey: E.ovKey(rw), queued: { ack: ACK, paid, moved }, history: [{ at: ACK, status: "acknowledged", by: "desk" }].concat(done ? [{ at: ACK, status: "ready", by: "desk" }, { at: ACK, status: "done", by: "desk" }] : []), payments: [] }, order), told: [], sent: [] };
  let clock = Date.parse("2031-02-03T02:00:00.000Z");
  const next = () => new Date(clock += 60000);
  const STMT_SITE = { fetch: async (url, init) => {
    const p = new URL(url).pathname;
    if (p === "/desk/claims") return Response.json({ ok: true, claims: [] });
    if (!init || (init.method || "GET") === "GET") return Response.json({ ok: true, orders: [copy(site.o)] });
    const body = JSON.parse(init.body || "{}"); site.sent.push(body);
    const d = C.decideDesk(copy(site.o), body, new Date(clock).toISOString());
    if (d.error) return Response.json({ ok: false, error: d.error }, { status: d.status || 400 });
    if (d.ev) { const r = C.applyEvent(copy(site.o), d.ev); site.o = r.order; const w = C.wakes(d.ev, r.order, r.done); if (w) site.told.push(w.k); }
    return Response.json({ ok: true, order: copy(site.o) });
  } };
  const q = new Store(); await q.put("stmt-users", J({ "abcd-efgh": CODE })); await q.put("orders:fixed", "{}");
  const env = { SALT_LEDGER: D1, SALT_QUEUE: q, STMT_SITE, STMT_DESK_KEY: "k" };
  const newest = () => { const d = db.prepare("SELECT * FROM draft WHERE id<>? ORDER BY id DESC LIMIT 1").get(ACK); return d ? Object.assign(d, { entry: JSON.parse(d.entry), row: JSON.parse(d.row) }) : null; };
  const W = { db, env, site, law, mirror, newest, row: () => law.sales.find((s) => s.rid === RID), next,
    restate: (b) => O.restateOrder(env, ID, b, "t", next(), mirror), lower: (b) => O.lowerOrder(env, ID, b, "t", next(), mirror),
    again: (b) => O.againOrder(env, ID, b, "t", next(), mirror),
    /* the minute's pass, then the drafter: what is drafted now, if anything new */
    minute: async () => { const had = newest(); const r = await O.deskPass(env, next(), mirror); const dr = await runDrafter(env, { mirror }); const d = newest(); return { queued: r.queued, draft: d && (!had || d.id !== had.id) ? d : null, dr }; },
    approve: () => { const d = newest(), item = { id: d.id, status: "approved", collection: d.collection, amends: d.amends, amendKind: d.amend_kind, row: d.row, entry: d.entry };
      const r = bookEntry(law, item, lawCtx(derived, DAY)); if (!r.ok) return r;
      db.prepare("UPDATE draft SET status='approved', decided_at=?, decided_by='t' WHERE id=?").run(next().toISOString(), d.id); booked.push(d.id); rev++; return r; },
    reject: async () => { const d = newest(); db.prepare("UPDATE draft SET status='rejected', decided_at=?, decided_by='t' WHERE id=?").run(next().toISOString(), d.id); return O.rejectedOnOrder(env, d.entry, next().toISOString()); },
    moved: () => { rev++; },
    /* the return leg after the book moved, or was only read again */
    tell: async () => { db.prepare("DELETE FROM snapshot").run(); db.prepare("INSERT INTO snapshot (one,v,stamped,at) VALUES (1,?,?,?)").run("book@" + rev, "s", "2031-02-02T17:00:00.000Z"); return O.tellSite(env, [], mirror); },
    /* the newest move's undo, as Salt Admin sends it: the figures History gave, and the step */
    undo: () => { const r = W.row(), u = E.undoOf(r), b = Object.assign({}, r); for (const [k, v] of Object.entries(u.fields || {})) { if (v === null) delete b[k]; else b[k] = v; } return W.restate({ qty: +b.qty, total: +b.total, delivery: +(b.delivery || 0), undo: u.i }); },
    is: () => [site.o.mode, site.o.delivery, site.o.total, site.o.status] };
  return W;
}
/* a tap, the minute that drafts it, his Approve and the return leg */
const land = async (W) => { const m = await W.minute(), a = m.draft ? W.approve() : null; const t = await W.tell(); return { queued: m.queued, a, t: [t.told, t.failed] }; };
const turn = async (W) => { const m = await W.minute(); if (m.draft) await W.reject(); const t = await W.tell(); return { queued: m.queued, drafted: !!m.draft, t: [t.told, t.failed] }; };

export async function run({ ok }) {
  const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + " stopped on an error: " + (e && e.stack)); } };
  const done = { cash: 100, deliveredQty: 1, handover: "collected", paidOn: DAY, deliveredOn: DAY };
  const said = (r) => r && (r.error || r.ok);

  /* F1 */
  await part("F1", async () => {
    const read = (f) => readFileSync(join(REPO, f), "utf8"), maker = read("stmt/maker.js"), desk = read("src/worker.js");
    const pick = (text, re) => { const m = re.exec(text); return m ? m[1].split("|") : []; };
    const gate = pick(maker, /\/\^\\\/_internal\\\/maker\\\/orders\\\/\[0-9\]\{14\}-\[a-z0-9\]\{1,8\}\\\/\(([a-z|]+)\)\$\/\.test\(path\) && method === "POST"/);
    const sends = pick(maker, /const mm = \/\^\\\/all\\\/maker\\\/orders\\\/\(\[0-9\]\{14\}-\[a-z0-9\]\{1,8\}\)\\\/\(([a-z|]+)\)\$\//);
    const answers = pick(desk, /const orderMatch = \/\^\\\/_internal\\\/maker\\\/orders\\\/\(\[0-9\]\{14\}-\[a-z0-9\]\{1,8\}\)\\\/\(([a-z|]+)\)\$\//);
    const own = pick(desk, /const cm = \/\^\\\/orders\\\/\(\[\^\/\]\+\)\\\/\(([a-z|]+)\)\$\//);
    ok(sends.length >= 4 && sends.every((a) => gate.includes(a)) && gate.every((a) => answers.includes(a)) && gate.includes("lower"),
      "F1: every order move Salt Admin sends the Desk is on the Counter's gate, a take-back with them, and the Desk answers each: " + J([sends, gate.filter((a) => !answers.includes(a))]));
    ok(own.includes("lower") && own.includes("restate") && /restate: restateOrder, lower: lowerOrder, received: receivedOrder, again: againOrder \}\)\[cm\[2\]\]/.test(desk),
      "F1: the Desk's own list takes POST /orders/<id>/lower to the take-back: " + J(own));
  });

  /* F2 */
  await part("F2", async () => {
    const twin = Object.assign({ rid: "s9300", customer: CODE, date: DAY, product: "salt", qty: 1, total: 100, delivery: 0, cost: 60, note: "typed by hand" }, done);
    for (const [name, tw] of [["alone", null], ["beside a hand-typed twin", twin]]) {
      const W = await world({ row: done, twin: tw, order: { mode: "deliver" } });
      const r = await W.restate({ delivery: 15 }), told = W.site.told.slice(), m = await W.minute();
      const a = m.draft ? W.approve() : null, t = await W.tell();
      ok(r.ok && J(told) === J(["changed"]) && m.queued === 1 && m.draft && m.draft.entry.payload.rid === RID && m.draft.amends === RID && a && a.ok && W.row().delivery === 15
        && W.site.o.delivery === 15 && W.site.told.length === 1 && !t.failed && (!tw || !W.law.sales.find((s) => s.rid === "s9300").delivery),
        "F2: a finished order changed on the day of its Accept, " + name + ", is booked on its own row, told once and stays changed: "
          + J([said(r), m.queued, m.dr && m.dr.skipped, m.draft && m.draft.amends, a, W.row().delivery, W.is(), W.site.told]));
    }
  });
  /* F3 */
  await part("F3", async () => {
    const W = await world({ row: done, rids: false, order: { mode: "deliver" } });
    const r = await W.restate({ delivery: 15 }), n = W.db.prepare("SELECT COUNT(*) AS n FROM preapproval").get().n;
    const l = await W.lower({ paid: 60, why: "typed twice" });
    ok(r.ok === false && r.status === 409 && /not tied this order to its sale yet/.test(r.error) && l.ok === false && /not tied/.test(l.error || "") && n === 0 && !W.site.told.length && !W.site.sent.length && W.site.o.delivery === 0,
      "F3: with no sale named for a finished order, a change and a take-back are refused at the tap, nothing filed and nobody told: " + J([said(r), said(l), n, W.site.told]));
    const open = await world({ rids: false, order: { mode: "deliver" } });
    const o = await open.restate({ delivery: 15 }), om = await open.minute();
    ok(o.ok && om.queued === 1, "F3: an order still open is changed as before, its row read by its key: " + J([said(o), om.queued]));
  });
  /* F4 */
  await part("F4", async () => {
    const W = await world({ row: done });
    const r = await W.lower({ paid: 60, moved: 0, why: "typed twice" }), was = [W.site.o.paid, W.site.o.moved, W.site.o.status], l = await land(W);
    ok(r.ok && J(was) === J([60, 0, "ready"]) && l.a && l.a.ok && W.row().cash === 60 && !(W.row().deliveredQty > 0) && W.site.o.paid === 60 && W.site.o.moved === 0 && J(W.site.told) === J(["changed"]),
      "F4: money and goods taken back off a finished order that day are booked, and stay taken back: " + J([said(r), was, l, W.row().cash, W.row().deliveredQty, W.site.o.paid, W.site.told]));
    const A = await world({ row: done, order: { mode: "deliver" } });
    await A.restate({ delivery: 15 }); const m = await A.minute();
    const e = Object.assign({}, m.draft.entry, { payload: Object.assign({}, m.draft.entry.payload, { rid: null }) });
    A.db.prepare("UPDATE draft SET entry=? WHERE id=?").run(J(e), m.draft.id);   /* one drafted before its order's row was named */
    await A.reject(); await A.tell();
    const healed = A.is(), ag = await A.again({ stage: "amend" }), al = await land(A);
    ok(healed[1] === 0 && ag.ok && al.queued === 1 && al.a && al.a.ok && A.row().delivery === 15 && A.site.o.delivery === 15,
      "F4: a change offered again after his Reject names the order's own row, and lands: " + J([healed, said(ag), al, A.row().delivery, A.is()]));
    const B = await world({ row: done, rids: false, order: { mode: "deliver" } });
    B.db.prepare("INSERT INTO draft (id,status,collection,entry,row,reasoning,flags,party,drafter,drafted_at,decided_at,decided_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(e.at, "rejected", "sales", J(e), "{}", "r", "[]", CODE, "t", e.at, e.at, "t");
    const bg = await B.again({ stage: "amend" });
    ok(bg.ok === false && /not tied/.test(bg.error || ""), "F4: offered again with no sale named, it is refused, never filed: " + J(said(bg)));
  });

  /* F5 */
  await part("F5", async () => {
    const W = await world();
    const r = await W.restate({ mode: "deliver", delivery: 15 }), a = await land(W), mid = W.is(), step = W.row().amend.slice(-1)[0];
    const u = await W.undo(), now = W.is(), b = await land(W);
    ok(r.ok && a.a && a.a.ok && J(mid.slice(0, 2)) === J(["deliver", 15]) && J(step.way) === J({ was: "collect", to: "deliver" }) && u.ok && J(now.slice(0, 2)) === J(["collect", 0]) && b.a && b.a.ok
      && !(W.row().delivery > 0) && J(W.is().slice(0, 2)) === J(["collect", 0]) && J(W.site.told) === J(["changed", "corrected"]),
      "F5: a collection made a delivery at a charge and undone is a collection again, told changed then corrected: " + J([mid, step.way, said(u), now, b, W.is(), W.site.told]));
  });
  /* F6 */
  await part("F6", async () => {
    const W = await world({ row: { delivery: 15 }, order: { mode: "deliver" } });
    await W.restate({ mode: "collect", delivery: 0 }); const a = await land(W), mid = W.is();
    const u = await W.undo(), now = W.is(), b = await land(W);
    ok(a.a && a.a.ok && J(mid.slice(0, 2)) === J(["collect", 0]) && u.ok && J(now.slice(0, 2)) === J(["deliver", 15]) && b.a && b.a.ok && W.row().delivery === 15 && J(W.is().slice(0, 2)) === J(["deliver", 15]),
      "F6: a delivery made a collection and undone is a delivery again at its charge, where the undo was refused: " + J([mid, said(u), now, b, W.is()]));
    /* a step from before the way was kept: the charge put back is still a delivery's */
    const X = await world({ row: { delivery: 15 }, order: { mode: "deliver" } });
    await X.restate({ mode: "collect", delivery: 0 }); await land(X); delete X.row().amend.slice(-1)[0].way;
    const xu = await X.undo();
    ok(xu.ok && J(X.is().slice(0, 2)) === J(["deliver", 15]), "F6: an undo of a change made before the way was kept brings the delivery back with its charge: " + J([said(xu), X.is()]));
  });
  /* F7 */
  await part("F7", async () => {
    const W = await world();
    await W.restate({ mode: "deliver", delivery: 15 }); await land(W);
    await W.restate({ delivery: 25 }); await land(W);
    const two = W.is(); const u1 = await W.undo(); await land(W); const one = W.is(); const u2 = await W.undo(); await land(W); const none = W.is();
    ok(J(two.slice(0, 2)) === J(["deliver", 25]) && u1.ok && J(one.slice(0, 2)) === J(["deliver", 15]) && u2.ok && J(none.slice(0, 2)) === J(["collect", 0]) && J([W.site.o.mode, W.row().delivery || 0]) === J(["collect", 0]),
      "F7: two undos in a row each put back their own: the charge alone, then the charge and the way: " + J([two, said(u1), one, said(u2), none]));
    const P = await world(); await P.restate({ total: 120 }); await land(P); const over = await P.restate({ qty: 1, total: 100, delivery: 0, undo: 1, mode: "deliver" });
    ok(over.ok === false && /never the way/.test(over.error), "F7: an undo never takes a way of its own: " + J(said(over)));
  });
  /* F8 */
  await part("F8", async () => {
    const cases = [
      ["collect to deliver at a charge", {}, {}, { mode: "deliver", delivery: 15 }, ["collect", 0, 100]],
      ["deliver to collect", { delivery: 15 }, { mode: "deliver" }, { mode: "collect", delivery: 0 }, ["deliver", 15, 100]],
      ["collect to a free delivery with a new price", {}, {}, { mode: "deliver", total: 120 }, ["collect", 0, 100]],
      ["a free delivery to collect with a new price", {}, { mode: "deliver" }, { mode: "collect", total: 120 }, ["deliver", 0, 100]],
      ["a finished collection to a delivery at a charge", done, {}, { mode: "deliver", delivery: 15 }, ["collect", 0, 100]],
      ["a finished free delivery to a collection", Object.assign({}, done, { handover: "delivered" }), { mode: "deliver" }, { mode: "collect" }, ["deliver", 0, 100]]
    ];
    for (const [name, row, order, change, back] of cases) {
      const W = await world({ row, order });
      const r = await W.restate(change), at = W.is(), t = await turn(W), healed = W.is(), n = W.site.sent.length;
      W.law.sales.push({ rid: "s9999", customer: "ZZ2-BBB", date: DAY, product: "salt", qty: 1, total: 90, cash: 0, deliveredQty: 0 }); W.moved();
      const t2 = await W.tell();
      ok(r.ok && at[0] === change.mode && t.drafted && J(healed.slice(0, 3)) === J(back) && !t.t[1] && W.site.sent.length === n && !t2.failed,
        "F8: " + name + ", rejected, goes back with its way, once: " + J([said(r), at, t, healed, W.site.sent.length - n]));
    }
    /* he rejects it, it heals, and then he makes the order a free delivery himself, which no row holds: that stands, whatever the book moves after */
    const W = await world();
    await W.restate({ mode: "deliver", total: 120 }); await turn(W);
    const own = await W.restate({ mode: "deliver" }); W.row().total = 105; W.moved(); W.site.o.ledgerKey = E.ovKey(W.row()); await W.tell();
    ok(own.ok && own.siteOnly === true && J(W.is().slice(0, 3)) === J(["deliver", 0, 105]), "F8: a way he chose after the rejection stands when the book later moves a figure: " + J([said(own), own.siteOnly, W.is()]));
    /* a rejected take-back after an approved change of way touches no way */
    const Z = await world({ row: { cash: 40 }, order: {} });
    await Z.restate({ mode: "deliver", total: 120 }); await land(Z); await Z.lower({ paid: 10, why: "typed twice" }); await turn(Z);
    ok(Z.site.o.mode === "deliver" && Z.site.o.paid === 40, "F8: a take-back rejected after a change of way he approved leaves the way he approved: " + J([Z.is(), Z.site.o.paid]));
  });
  /* F9 */
  await part("F9", async () => {
    for (const [name, row, order, change, want] of [
      ["to a free delivery", {}, {}, { mode: "deliver", total: 120 }, ["deliver", 0, 120]],
      ["to a collection", { delivery: 15 }, { mode: "deliver" }, { mode: "collect", delivery: 0 }, ["collect", 0, 100]]]) {
      const W = await world({ row, order });
      await W.restate(change); await turn(W); const healed = W.is(), ag = await W.again({ stage: "amend" }), l = await land(W);
      ok(ag.ok && healed[0] !== want[0] && l.a && l.a.ok && J(W.is().slice(0, 3)) === J(want), "F9: a change " + name + " offered again after its rejection healed brings the way with it: " + J([healed, said(ag), l, W.is()]));
    }
  });
  /* F10 */
  await part("F10", async () => {
    const held = { at: ACK, was: "collect", now: "deliver" }, o = { id: "x", mode: "deliver", qty: 1, total: 120, delivery: 0, moved: 0, wayHeld: held }, r = { rid: RID, qty: 1, total: 100, delivery: 0 };
    const w = (oo, rr, st) => J(O.wayOwed({ ...o, ...oo }, { ...r, ...rr }, st));
    ok(w({}, {}, "rejected") === J({ mode: "collect" }) && w({}, {}, "pending") === "null" && w({}, {}, null) === "null" && w({ mode: "collect" }, {}, "pending") === "null" && w({}, {}, "approved") === "null" && w({ mode: "collect" }, {}, "approved") === J({ mode: "deliver" })
      && w({ wayHeld: undefined }, {}, "rejected") === "null" && w({}, { delivery: 9 }, "rejected") === "null",
      "F10: a change turned down gives back the way before it, one approved the way it made; one not decided, an order that holds none and a charge on the row move nothing");
    const out = { deliveredQty: 1, handover: "delivered" }, un = { deliveredQty: 1, handover: "collected", amend: [{}, { way: { was: "collect", to: "deliver" }, undone: DAY }, { undoes: 1 }] };
    ok(w({}, out, "rejected") === "null" && w({}, un, "approved") === J({ mode: "collect" }) && w({ mode: "collect" }, un, "approved") === "null" && w({}, { ...un, deliveredQty: 0 }, "approved") === "null",
      "F10: goods out the way the order says keep it; a change of way undone on the row itself, the goods out, puts the order back once");
const tr = { mode: "collect", wayHeld: { at: ACK, was: "deliver", now: "collect" } };
    ok(w(tr, { trip: "t1", delivery: 15 }, "rejected") === J({ mode: "deliver", delivery: 15 }) && w(tr, { trip: "t1" }, "rejected") === J({ mode: "deliver", delivery: 0 }) && w({ ...tr, mode: "deliver", delivery: 15 }, { trip: "t1", delivery: 0 }, "approved") === J({ mode: "collect", delivery: 0 }),
      "F10: on a trip, whose delivery an order otherwise keeps its own of, the charge that goes with the way is the row's");
  });

  /* F13: a way he chose since is never put back (the reviewers' stories) */
  await part("F13", async () => {
    const A = await world(); await A.restate({ mode: "deliver", total: 120 }); await land(A); await A.restate({ mode: "collect" }); await A.restate({ total: 130 }); await turn(A);
    const B = await world(); await B.restate({ mode: "deliver", total: 120 }); await land(B); await B.undo(); await land(B); await B.restate({ mode: "deliver" }); await B.restate({ total: 130 }); await turn(B);
    const D = await world(); await D.restate({ mode: "deliver", total: 120 }); await land(D);
    await O.moveOrder(D.env, D.site.o.u, ID, { status: "ready", mode: "collect", point: "A2", pointAt: { lat: 3.1, lng: 101.7 } }, "t"); const readied = D.site.o.status; await D.restate({ total: 130 }); await turn(D);
    ok(J(A.is().slice(0, 3)) === J(["collect", 0, 120]) && J(B.is().slice(0, 3)) === J(["deliver", 0, 100]) && readied === "ready" && J(D.is().slice(0, 3)) === J(["collect", 0, 120]),
      "F13: after a change of way approved, or undone, the way he then chose, by the sheet or by Ready, stands when a later price is rejected: " + J([A.is(), B.is(), readied, D.is()]));
    const G = await world(); await G.restate({ mode: "deliver", total: 120 }); await G.minute();
    const h = await O.handedOrder(G.env, ID, { qty: 1 }, "t", G.next(), G.mirror); const d = G.newest(); G.db.prepare("UPDATE draft SET status='rejected' WHERE id=?").run(d.id); await O.rejectedOnOrder(G.env, d.entry, ACK); G.moved(); await G.tell();
    ok(h.ok && G.site.o.moved === 1 && G.site.o.mode === "deliver", "F13: goods that went out while a change waited keep the way they went when it is rejected: " + J([said(h), G.is(), G.site.o.moved]));
  });
  await part("F13", async () => {
    const G = await world(); await G.restate({ mode: "deliver", delivery: 15 }); await G.minute(); const way = G.newest(); await O.handedOrder(G.env, ID, { qty: 1 }, "t", G.next(), G.mirror);
    G.db.prepare("INSERT INTO draft (id,status,collection,entry,row,reasoning,flags,party,drafter,drafted_at) VALUES (?,'pending','sales',?,'{}','r','[]',?,'t',?)").run("2031-02-03T09:00:00.000Z", J({ at: "2031-02-03T09:00:00.000Z", orderId: ID, status: "Handover", payload: { orderKey: G.site.o.ledgerKey } }), CODE, ACK);
    G.site.o.queued.moved = 1;   /* what the reconcile marks once it queued the handover */
    G.db.prepare("UPDATE draft SET status='rejected' WHERE id=?").run(way.id); await O.rejectedOnOrder(G.env, way.entry, ACK); await G.tell(); const waits = G.is()[0];
    G.db.prepare("UPDATE draft SET status='rejected' WHERE id LIKE '2031-02-03T09%'").run(); G.db.prepare("UPDATE preapproval SET status='void'").run(); G.moved(); await G.tell();
    ok(waits === "deliver" && J(G.is().slice(0, 3)) === J(["collect", 0, 100]) && G.site.o.moved === 0, "F13: where that handover is rejected too, nothing went out, and the way before the change comes back: " + J([waits, G.is(), G.site.o.moved]));
  });
  await part("F13", async () => {
    const H = await world(); await H.restate({ mode: "deliver", total: 120 }); await H.minute(); await O.handedOrder(H.env, ID, { qty: 1 }, "t", H.next(), H.mirror); await H.reject();
    const a = await H.again({ stage: "amend" }), out = H.site.o.wayHeld;
    ok(a.ok && out.out === true && out.was === "collect", "F13: offered again after goods went out that way, the order still knows they did: " + J([said(a), out]));
  });
  /* F14: two changes turned down one after the other, and one turned down beside a twin */
  await part("F14", async () => {
    const W = await world(); await W.restate({ mode: "deliver", delivery: 15 }); await W.minute(); await W.reject();
    const r = await W.restate({ delivery: 20 }); await W.tell(); const back = W.is(), r2 = await W.restate({ mode: "deliver", delivery: 20 });
    ok(r.ok === false && /being put back/.test(r.error) && J(back.slice(0, 3)) === J(["collect", 0, 100]) && r2.ok, "F14: a change is not measured on a way he turned down: it waits the minute that puts it back, then is taken: " + J([said(r), back, said(r2)]));
    /* held by a claim of theirs: past its five minutes a change is taken, from the way before the one turned down; and Not found lets the leg run with no book moved */
    const L = await world(); await L.restate({ mode: "deliver", delivery: 15 }); await L.minute(); const claim = { at: "2031-02-03T03:00:00.000Z", amount: 5, claim: "waiting", method: "transfer" };
    L.site.o.payments = [claim]; L.site.o.claimed = 5; await L.reject(); await L.tell(); const held = L.is(); const nf = await O.notFoundOrder(L.env, ID, { claim: claim.at, amount: 5 }, L.next()); await L.tell();
    const N = await world(); await N.restate({ mode: "deliver", delivery: 15 }); await N.minute(); await N.reject(); const soon = await N.restate({ delivery: 20 }); for (let i = 0; i < 6; i++) N.next(); const late = await N.restate({ mode: "collect", delivery: 0, total: 110 });
    ok(held[0] === "deliver" && nf.ok && J(L.is().slice(0, 3)) === J(["collect", 0, 100]) && soon.ok === false && late.ok && N.site.o.wayHeld.was === "collect",
      "F14: a rejection a claim held back is put back once the claim is Not found, and the refusal never outlasts its five minutes: " + J([held, said(nf), L.is(), said(soon), said(late), N.site.o.wayHeld]));
    /* a Reject landing while a pass runs is not forgotten by it */
    const K = await world(); await K.restate({ mode: "deliver", delivery: 15 }); await K.minute(); K.moved(); const f = K.env.STMT_SITE.fetch; let once = false;
    K.env.STMT_SITE.fetch = async (u, i2) => { const x = await f(u, i2); if (!once && new URL(u).pathname === "/desk/orders") { once = true; await K.reject(); } return x; };
    const Q = K.env.SALT_LEDGER.prepare; let hide = true; K.env.SALT_LEDGER.prepare = (q) => Q(hide && /SELECT d.status AS status/.test(q) ? q.replace("d.status AS status", "'pending' AS status") : q);
    await K.tell(); hide = false; await K.tell();
    ok(once && J(K.is().slice(0, 3)) === J(["collect", 0, 100]), "F14: a rejection that lands while the return leg is running is put back by the next one: " + J(K.is()));
    const twin = Object.assign({ rid: "s9300", customer: CODE, date: DAY, product: "salt", qty: 1, total: 100, delivery: 0, cost: 60, note: "typed by hand" }, done);
    const T = await world({ row: done, twin }); const t = await T.restate({ mode: "deliver", delivery: 15 }); await turn(T);
    ok(t.ok && J(T.is()) === J(["collect", 0, 100, "done"]), "F14: rejected beside a hand-typed twin, the order still goes back to its own row: " + J([said(t), T.is()]));
  });
  /* F16: a payment undone beside a twin is never taken off twice */
  await part("F16", async () => {
    const twin = Object.assign({ rid: "s9300", customer: CODE, date: DAY, product: "salt", qty: 1, total: 100, delivery: 0, cost: 60, note: "typed by hand" }, done);
    const W = await world({ row: Object.assign({}, done, { amend: [{ date: DAY, kind: "Fulfilment", cash: 0, kg: 0 }, { date: DAY, kind: "Fulfilment", cash: 60, kg: 1 }, { date: DAY, kind: "Fulfilment", cash: 40, kg: 0 }] }), twin });
    applyAmend(W.row(), { date: DAY, kind: "Correction", cash: 0, kg: 0, fields: E.undoOf(W.row()).fields, undo: 2 }, "SELL", "undo"); W.moved(); await W.tell(); const a = W.site.o.paid;
    W.row().total = 110; W.moved(); await W.tell(); await W.tell();
    ok(W.row().cash === 60 && a === 100 && W.site.o.paid === 60 && !W.site.told.includes("paid"), "F16: beside a twin an undone payment comes off the order once, by its own fix, and nobody is told it was paid: " + J([a, W.site.o.paid, W.site.told]));
    const T = await world({ row: { trip: "t20310203" } });
    await T.restate({ mode: "deliver", delivery: 15 }); await turn(T); const back = T.is(); const ag = await T.again({ stage: "amend" }); await land(T);
    ok(J(back.slice(0, 2)) === J(["collect", 0]) && ag.ok && T.row().delivery === 15 && J(T.is().slice(0, 2)) === J(["deliver", 15]), "F16: on a trip a change offered again lands with its charge: " + J([back, said(ag), T.row().delivery, T.is()]));
  });
  /* F15: the word a row keeps with nothing out */
  await part("F15", async () => {
    const W = await world({ row: done }); await W.lower({ paid: 0, moved: 0, why: "came back" }); await land(W); const word = W.row().handover;
    const r = await W.restate({ mode: "deliver" }); W.moved(); await W.tell();
    ok(!word && r.ok && r.siteOnly === true && W.site.o.mode === "deliver" && J(W.site.told) === J(["changed", "changed"]), "F15: goods taken back whole leave no way on the row, and the order is then made a delivery and stays one: " + J([word, said(r), W.is(), W.site.told]));
    const Y = await world({ row: { handover: "collected" } }); const y = await Y.restate({ mode: "deliver" }); Y.moved(); await Y.tell();
    ok(y.ok && y.siteOnly === true && Y.site.o.mode === "deliver" && Y.site.told.length === 1, "F15: a word a rejected handover left on the row, nothing out, turns nothing back: " + J([said(y), Y.is(), Y.site.told]));
  });
  /* F11 */
  await part("F11", async () => {
    const at = "2031-02-03T03:00:00.000Z", base = { id: ID, status: "acknowledged", mode: "deliver", qty: 1, total: 100, delivery: 15, moved: 0, paid: 0, history: [], payments: [] };
    const pt = { point: "A2", pointAt: { lat: 3.1, lng: 101.7 } };
    const no = C.decideDesk(copy(base), { status: "ready", mode: "collect", ...pt }, at), noMaker = C.decideDesk(copy(base), { status: "ready", mode: "collect", maker: true, ...pt }, at);
    const free = C.decideDesk({ ...copy(base), delivery: 0 }, { status: "ready", mode: "collect", ...pt }, at), del = C.decideDesk({ ...copy(base), paid: +base.total }, { status: "ready", mode: "deliver" }, at);
    const owner = readFileSync(join(REPO, "stmt/owner.js"), "utf8");
    ok(no.status === 409 && no.error === C.READY_CHARGED && noMaker.error === C.READY_CHARGED && !no.ev && /Change sheet/.test(no.error) && free.ev && free.ev.mode === "collect" && del.ev && del.ev.status === "ready",
      "F11: Ready to collect on a delivery with a charge is refused and names the Change sheet; a free one, and Ready to deliver, are taken: " + J([no.error, free.error, del.error]));
    ok(owner.includes("'" + C.READY_CHARGED + "':'This delivery carries a charge. Open Change, choose Collect,"), "F11: Salt Admin says it in its own words");
    const W = await world({ row: { delivery: 15 }, order: { mode: "deliver" } });
    await W.restate({ mode: "collect", delivery: 0 }); const rd = C.decideDesk(copy(W.site.o), { status: "ready", mode: "collect", ...pt }, at);
    ok(rd.ev && rd.ev.status === "ready", "F11: changed to a collection first, it is marked ready to collect: " + J(rd.error || rd.ev.status));
  });
  /* F12 */
  await part("F12", async () => {
    const row = () => ({ rid: RID, customer: CODE, date: DAY, product: "salt", qty: 1, total: 100, delivery: 0, cash: 0, deliveredQty: 0 }), way = { was: "collect", to: "deliver" };
    const pay = (over) => Object.assign({ date: DAY, kind: "Correction", cash: 0, kg: 0, fields: { delivery: 15 } }, over);
    const a = row(), b = row(), c = row(), lot = { rid: "p900", supplier: "ZZ9-SUP", date: DAY, product: "salt", qty: 1, total: 100, cash: 0, note: "n" };
    applyAmend(a, pay({ way }), "SELL", "n"); applyAmend(b, pay({ way: { was: "collect", to: "post" } }), "SELL", "n"); applyAmend(c, pay(), "SELL", "n"); applyAmend(lot, pay({ fields: { total: 90 }, way }), "BUY", "n");
    const plain = copy(a); delete plain.amend[1].way;
    ok(J(a.amend[1].way) === J(way) && !("way" in b.amend[1]) && !("way" in c.amend[1]) && !lot.amend.some((x) => "way" in x) && J(plain) === J(c) && !("way" in a),
      "F12: a sale's Correction keeps its change of way on its step and nowhere else on the row; another shape, none, or a lot's keeps nothing: " + J([a.amend[1].way, b.amend[1].way]));
    const fb = frozenBook(); fb.roster.push(CODE); fb.sales.push(row());
    const pl = planBatch(fb, { approved: [{ id: "2031-02-03T04:00:00.000Z", status: "approved", collection: "sales", amends: RID, amendKind: "Correction", row: {}, entry: { payload: { mode: "amend", kind: "Correction", direction: "SELL", rid: RID, date: DAY, fields: { delivery: 15 }, way } } }] }, null, {});
    ok(pl.items[0] && J(pl.items[0].pay.way) === J(way), "F12: the fold carries it to the step: " + J([pl.refused, pl.items[0] && pl.items[0].pay]));
    const plainE = S.amendEntry({ id: ID, mode: "collect", moved: 0, ledgerKey: "k" }, CODE, { qty: 1, total: 90, delivery: 0 }, { qty: 1, total: 100, delivery: 0 }, new Date(ACK));
    ok(!("way" in plainE.payload), "F12: a change of figures alone carries no way");
  });
}
