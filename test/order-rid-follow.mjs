/* test/order-rid-follow.mjs: EVERY ORDER FOLLOWS ITS ROW BY RID, version A (21 Nov 2026, item 3 of docs/plan-ledger-simplify.html, Fable's plan with
 * Opus's H2 and M1). Additive: an order with no rid reads exactly as before; one whose rid names a live row reads that row whatever its key now says.
 *   R1  rowFor: a live rid first, its key the row's as it stands; a cancelled or other book's rid falls back to the key; the fallback counted only where a rid is owed
 *   R2  no reader looks an order's row up by key alone: no `byKey.get(ledgerKeyOf(` left in the Desk's order code or the stages
 *   R3  the Counter takes a rid once; a second rid only by a mark naming the first (ridWas); a replay over a moved order changes nothing
 *   R4  the customer's view never carries the rid
 *   R5  a Correction that moved the key moves no stamped order off its row: the follow takes the new key, the return leg and the tie-out read the row
 *   R6  the s218 shape: orders sharing one summed row each carry its rid, so the cancelled row their key names ends neither and restates neither
 *   R7  the stamp: a clean tie-out offers the row it tied each order to, once its Accept row has landed; never on a fault, never onto a cancelled row;
 *       a rid naming a row no longer live is moved by a mark naming both, or listed (staleRid)
 *   R8  every stage entry carries the order's rid, so the drafter finds its row by rid; rowRoom reads money on its way at the row's own key
 *   R9  the backfill: refused on an unclean tie-out, dry by default, the run stamps and reads back; the laptop tool asks dry first
 * Every assertion is red under its own mutation (test/order-rid-follow.mutations.json; R6's is "Fable V9: two orders on one key both read the row", in test/order-follows-row.mutations.json). */
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import POSITION_ENGINE from "../engine/position.mjs";
import { frozenBook } from "./frozen.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const V = "v1552", J = JSON.stringify;
const CODE = "ZZ1-AAA", DAY = "2026-11-18";
const A = "20261118135922-aaaaaa", B = "20261118131627-bbbbbb";
const key = (total, delivery = 0, customer = CODE, product = "oil") => POSITION_ENGINE.ovKey({ customer, date: DAY, total, delivery, product });
const row = (over) => Object.assign({ customer: CODE, date: DAY, product: "oil", qty: 10, total: 110, delivery: 0, cash: 110, deliveredQty: 10, road: "site", rev: "R2" }, over || {});
const order = (over) => Object.assign({ id: A, u: "u1", code: CODE, status: "done", mode: "deliver", product: "oil", forFriend: false, qty: 10, total: 110, delivery: 0, paid: 110, moved: 10,
  at: "2026-11-18T13:59:22.294Z", ledgerKey: key(110), queued: { ack: "2026-11-18T14:00:00.568Z", paid: 110, moved: 10 }, history: [], payments: [] }, over || {});
const NOW = new Date("2026-11-20T03:00:00.000Z");

export async function run({ ok }) {
  const { buildSeed } = await import("../tools/d1.mjs");
  const O = await import("../src/orders.js");
  const { tellSite, tieOut, rowIndex, undoFixes, yesHeld, rowRoom, stampRids, deskRidStamp } = O;
  const S = await import("../engine/stages.mjs");
  const C = await import("../stmt/orders.js");
  const world = () => {
    const db = new DatabaseSync(":memory:");
    for (const f of readdirSync(join(REPO, "migrations")).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(join(REPO, "migrations", f), "utf8"));
    const { NOTES, ...bookless } = frozenBook();
    db.exec(buildSeed({ v: V, stamped: "20 Nov 2026, 03:00 KL", ledger: { ...bookless, PRICING: { v: V, floors: {}, sizes: [1] }, OPEN: { v: V, count: 0, byKey: {} }, TERMS: {}, REWARD: { stated: {} }, STOCK: { books: {} } } }).sql);
    db.exec("UPDATE snapshot SET at='2026-11-19T23:00:00.000Z'");
    const mkq = (a, sql) => { const st = db.prepare(sql); return { run() { const x = st.run(...a); return { meta: { changes: Number(x.changes || 0) } }; }, first() { const x = st.get(...a); return x === undefined ? null : x; }, all() { return { results: st.all(...a) }; } }; };
    const D1 = { prepare(sql) { const o = mkq([], sql); o.bind = (...a) => mkq(a, sql); return o; } };
    const draft = (id, oid, over = {}) => db.prepare("INSERT INTO draft (id,status,collection,entry,row,reasoning,flags,party,drafter,drafted_at,decided_at,decided_by,amends,committed_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(id, over.status || "approved", "sales", J(Object.assign({ at: id, orderId: oid }, over.entry || {})), "{}", "r", "[]", CODE, "t", id, id, "t", over.amends || null, over.committed === null ? null : "2026-11-18T19:26:24.375Z");
    return { db, D1, draft };
  };
  const kv = (m = new Map()) => ({ m, get: async (k, t) => (m.has(k) ? (t === "json" ? JSON.parse(m.get(k)) : m.get(k)) : null), put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } });
  /* the site: its orders, every body the desk sends, and each mark taken as the order book takes one (decideDesk, then applyEvent); `refuseKey` holds keys back */
  const envOf = (W, orders, { told = V, refuseKey = false } = {}) => {
    const q = kv(); q.m.set("stmt-users", J({ u1: CODE })); q.m.set("orders:told", told); q.m.set("orders:fixed", "{}");
    const sent = [];
    const STMT_SITE = { fetch: async (url, init) => {
      if (String(url).includes("/desk/orders?")) return Response.json({ ok: true, orders });
      const id = decodeURIComponent(String(url).split("/").pop()), i = orders.findIndex((x) => x.id === id), b = init && init.body ? JSON.parse(init.body) : {};
      sent.push({ id, body: b });
      if (i >= 0 && b.mark) {
        if (refuseKey && b.mark.ledgerKey) return Response.json({ ok: true, order: orders[i] });
        const d = C.decideDesk(orders[i], b, NOW.toISOString());
        if (d.error) return Response.json({ ok: false, error: d.error }, { status: d.status });
        if (d.ev) orders[i] = Object.assign(orders[i], C.applyEvent(JSON.parse(J(orders[i])), d.ev).order);
      }
      return Response.json({ ok: true, order: i >= 0 ? orders[i] : null });
    } };
    return { env: { SALT_LEDGER: W.D1, SALT_QUEUE: q, STMT_SITE, STMT_DESK_KEY: "k" }, sent, orders };
  };
  const book = (sales) => async () => ({ version: V, sales, state: { OPEN: { byKey: {} } } });

  /* R1 */
  {
    const live = row({ rid: "s395", total: 120, cash: 120 }), dead = row({ rid: "s393", cancelled: true }), ix = rowIndex([live, dead]);
    const byRid = S.rowFor(order({ rid: "s395" }), ix), stale = S.rowFor(order({ rid: "s393" }), ix), none = S.rowFor(order(), ix);
    ok(byRid.by === "rid" && byRid.row === live && byRid.k === key(120), "R1: a live rid names its row, at the row's key as it stands, not the order's: " + J([byRid.by, byRid.k]));
    ok(stale.by === "key" && stale.k === key(110) && none.by === "key" && none.row === dead, "R1: a rid naming a cancelled row falls back to the key, and no rid reads the key as before: " + J([stale.by, none.by]));
    const other = S.rowFor(order({ rid: "s395", product: "salt", ledgerKey: key(120, 0, CODE, "salt") }), ix);
    ok(other.by === "key", "R1: a rid naming another book's row is not this order's row");
    const tally = new Map();
    S.rowFor(order(), ix, tally, "t"); S.rowFor(order({ id: "x2", status: "placed" }), ix, tally, "t"); S.rowFor(order({ id: "x3", test: true }), ix, tally, "t");
    S.rowFor(order({ id: "x4", status: "cancelled" }), ix, tally, "t"); S.rowFor(order({ id: "x5", ledgerKey: key(999) }), ix, tally, "t"); S.rowFor(order({ id: "x6", rid: "s395" }), ix, tally, "t");
    ok(J([...(tally.get("t") || [])]) === J([A]), "R1: the fallback is counted only for an accepted live order whose row is on the book, read by key: " + J([...(tally.get("t") || [])]));
  }
  /* R2 */
  {
    const files = ["src/orders.js", "engine/stages.mjs", "src/worker.js"].map((f) => readFileSync(join(REPO, f), "utf8"));
    const hits = files.flatMap((t) => t.split("\n").filter((l) => /byKey\.get\(ledgerKeyOf\(/.test(l)));
    ok(hits.length === 0, "R2: no reader looks an order's row up by its key alone: " + J(hits.map((h) => h.trim().slice(0, 80))));
  }
  /* R3 */
  {
    const at = NOW.toISOString(), mk = (o, mark) => C.decideDesk(o, { mark }, at);
    const fresh = mk(order(), { rid: "s395" });
    ok(fresh.ev && fresh.ev.mark.rid === "s395", "R3: an order with no rid takes one: " + J(fresh));
    const again = mk(order({ rid: "s395" }), { rid: "s396" });
    ok(again.status === 409 && !again.ev, "R3: a fresh stamp never moves a rid the order holds: " + J(again));
    const moved = mk(order({ rid: "s393" }), { rid: "s395", ridWas: "s393" }), wrongWas = mk(order({ rid: "s393" }), { rid: "s395", ridWas: "s390" });
    ok(moved.ev && moved.ev.mark.rid === "s395" && wrongWas.status === 409, "R3: a rid moves only by a mark naming the one it holds: " + J([moved.ev && moved.ev.mark, wrongWas.status]));
    const bad = mk(order(), { rid: "20261118135922-aaaaaa" });
    ok(bad.status === 400, "R3: a request id is never taken for a row's rid: " + J(bad));
    const replay = C.applyEvent(order({ rid: "s396" }), { kind: "mark", at, mark: { rid: "s395" } }).order;
    const take = C.applyEvent(order(), { kind: "mark", at, mark: { rid: "s395" } }).order;
    ok(replay.rid === "s396" && take.rid === "s395", "R3: the order book takes a rid once, and a replay over a moved order changes nothing: " + J([replay.rid, take.rid]));
  }
  /* R4 */
  {
    const v = C.customerView(order({ rid: "s395" }));
    ok(!("rid" in v) && !C.CUSTOMER_FIELDS.includes("rid"), "R4: the customer's view never carries the rid");
  }
  /* R5 */
  {
    const W = world(); W.draft("2026-11-18T14:00:00.568Z", A);
    const moved = row({ rid: "s395", total: 120, cash: 120 });
    const stamped = () => order({ rid: "s395", total: 120, paid: 0, status: "ready", queued: { ack: "2026-11-18T14:00:00.568Z" } });
    const E = envOf(W, [stamped()], { told: "v1" });
    const t = await tellSite(E.env, [], book([moved]));
    ok(t.ok && E.orders[0].ledgerKey === key(120), "R5: a stamped order follows its row's new key, whatever its old key named: " + J([t.followed, E.orders[0].ledgerKey]));
    const E2 = envOf(W, [stamped()], { told: "v1", refuseKey: true });
    await tellSite(E2.env, [], book([moved]));
    const raised = E2.sent.find((x) => x.body.ledger);
    ok(E2.orders[0].ledgerKey === key(110) && raised && raised.body.ledger.paid === 120, "R5: and the return leg reads its row by rid even while the key is the old one: " + J(E2.sent.map((x) => x.body)));
    const E3 = envOf(W, [stamped()], { told: V });
    const tie = await tieOut(E3.env, book([moved]), NOW), said = J(tie.faults.concat(tie.waiting));
    ok(tie.ok && !/has no sale for this order/.test(said) && /paid RM 0 on the order, RM 120 on the book/.test(said), "R5: the tie-out reads the stamped order against its row, not as an order with no sale: " + said);
    const ix = rowIndex([moved]), o = stamped();
    const yes = yesHeld({ stage: "pay" }, Object.assign(o, { paid: 120 }), ix.byKey, ix.rows, ix.byRid);
    const undo = undoFixes([o], ix.byKey, ix.rows, ix.byRid), undone = undoFixes([o], new Map([[key(120), { ...moved, amend: [{ undoes: 0, took: { cash: 5 }, date: DAY }] }]]), new Map([[key(120), 1]]), new Map([["s395", { ...moved, amend: [{ undoes: 0, took: { cash: 5 }, date: DAY }] }]]));
    ok(yes === true && J(undo) === "[]" && undone.length === 1 && undone[0].order === A, "R5: a stale yes and an undo on the row read the row by rid too: " + J([yes, undone]));
  }
  /* R6 */
  {
    const W = world(); W.draft("2026-11-18T14:00:00.568Z", A); W.draft("2026-11-18T13:16:30.757Z", B);
    const dead = row({ rid: "s218", qty: 1, total: 8, cash: 8, deliveredQty: 1, cancelled: true }), summed = row({ rid: "s219", qty: 2, total: 16, cash: 16, deliveredQty: 2 });
    const one = (over) => order(Object.assign({ qty: 1, total: 8, paid: 8, moved: 1, ledgerKey: key(8), rid: "s219", queued: { ack: "2026-11-18T14:00:00.568Z", paid: 8, moved: 1 } }, over));
    const E = envOf(W, [one(), one({ id: B, queued: { ack: "2026-11-18T13:16:30.757Z", paid: 8, moved: 1 } })], { told: "v1" });
    const t = await tellSite(E.env, [], book([dead, summed]));
    const told = E.sent.filter((x) => x.body.bookEnd || x.body.restate || x.body.ledger);
    ok(t.ok && !told.length && E.orders.every((o) => o.status === "done"), "R6: orders sharing one summed row each carry its rid, so the cancelled row their key names ends neither and restates neither, and both stay done: " + J([told, E.orders.map((o) => o.status)]));
  }
  /* R7 */
  {
    const W = world(); W.draft("2026-11-18T14:00:00.568Z", A); W.draft("2026-11-18T15:00:00.000Z", B, { committed: null });
    const s395 = row({ rid: "s395" }), s396 = row({ rid: "s396", total: 50, cash: 50, qty: 5, deliveredQty: 5 });
    const orders = [order(), order({ id: B, total: 50, paid: 50, qty: 5, moved: 5, ledgerKey: key(50), queued: { ack: "2026-11-18T15:00:00.000Z", paid: 50, moved: 5 } })];
    const E = envOf(W, orders), t = await tieOut(E.env, book([s395, s396]), NOW);
    ok(t.ok && t.clean && J(t.stamp) === J([{ u: "u1", id: A, rid: "s395" }]), "R7: a clean tie-out offers the row it tied each order to, and only once its Accept row has landed: " + J(t.stamp));
    ok(t.ridFallback && t.ridFallback.count === 2, "R7: and counts the orders it read by key: " + J(t.ridFallback));
    const st = await stampRids(E.env, t.stamp);
    ok(st.stamped === 1 && E.orders[0].rid === "s395" && !E.orders[1].rid, "R7: the stamp is a mark the Counter takes once: " + J([st, E.orders.map((o) => o.rid)]));
    const t2 = await tieOut(E.env, book([s395, s396]), NOW);
    ok(J(t2.stamp) === "[]" && t2.ridFallback.count === 1, "R7: a stamped order is never offered again, and is read by rid: " + J([t2.stamp, t2.ridFallback]));
    const W2 = world(); W2.draft("2026-11-18T14:00:00.568Z", A);
    const F = envOf(W2, [order(), order({ id: B, total: 50, paid: 0, qty: 5, moved: 5, ledgerKey: key(50), status: "ready", queued: { ack: "2026-11-18T14:00:00.568Z" } })]);
    const tf = await tieOut(F.env, book([s395, s396]), NOW);
    ok(!tf.clean && tf.stamp === undefined, "R7: never while the tie-out has a fault: " + J([tf.clean, tf.stamp]));
    const G = envOf(W, [order({ ledgerKey: key(110) })]), tg = await tieOut(G.env, book([row({ rid: "s395", cancelled: true })]), NOW);
    ok(!(tg.stamp || []).length, "R7: never onto a cancelled row: " + J(tg.stamp));
    const H = envOf(W, [order({ rid: "s390" })]), th = await tieOut(H.env, book([s395, row({ rid: "s390", cancelled: true, total: 99 })]), NOW);
    ok(J(th.stamp) === J([{ u: "u1", id: A, rid: "s395", ridWas: "s390" }]), "R7: an order naming a cancelled row moves to the live row it ties out with only by a mark naming both: " + J(th.stamp));
    await stampRids(H.env, th.stamp);
    ok(H.orders[0].rid === "s395", "R7: and the Counter takes that move: " + H.orders[0].rid);
    const K = envOf(W, [order({ rid: "s390", ledgerKey: key(77) })]), tk = await tieOut(K.env, book([row({ rid: "s390", cancelled: true, total: 99 })]), NOW);
    ok(J((tk.staleRid || []).map((x) => [x.order, x.rid])) === J([[A, "s390"]]), "R7: an order whose rid names a row no longer live, with no live row to move to, is listed: " + J(tk.staleRid));
  }
  /* R8 */
  {
    const o = order({ rid: "s395", status: "ready", paid: 0, moved: 0 });
    const es = [S.payEntry(o, CODE, 10, NOW), S.closeEntry(o, CODE, NOW), S.cancelEntry(o, CODE, "why", NOW)];
    ok(es.every((e) => e.payload.rid === "s395") && S.payEntry(order(), CODE, 10, NOW).payload.rid === null, "R8: every stage entry carries the order's rid, and none with no rid: " + J(es.map((e) => e.payload.rid)));
    const W = world(), moved = row({ rid: "s395", total: 120, cash: 20 });
    const way = [{ at: "x1", payload: { kind: "Fulfilment", cash: 30, rid: "s395", orderKey: key(110) } }];
    const room = await rowRoom(W.D1, "SELL", way, book([moved]));
    const r = room(key(110), { at: "x2", payload: { rid: "s395" } });
    ok(r && r.owes === 100 && r.on === 30 && r.left === 70, "R8: a row found by rid is read with what is on its way to its own key: " + J(r));
    const fl = S.claimOrderFlight([moved], [order({ rid: "s395", status: "ready", paid: 0, moved: 0 })], "u1");
    ok(J(fl.ready) === J([key(120)]), "R8: a claim against the account takes a stamped order's row at the row's key: " + J(fl.ready));
  }
  /* R9 */
  {
    const W = world(); W.draft("2026-11-18T14:00:00.568Z", A);
    const E = envOf(W, [order()]);
    const dry = await deskRidStamp(E.env, {}, book([row({ rid: "s395" })]), NOW);
    ok(dry.ok && dry.dry && J(dry.stamp) === J([{ u: "u1", id: A, rid: "s395" }]) && !E.orders[0].rid, "R9: the backfill is dry by default and changes nothing: " + J(dry));
    const go = await deskRidStamp(E.env, { dry: false }, book([row({ rid: "s395" })]), NOW);
    ok(go.ok && go.stamped === 1 && J(go.differ) === "[]" && E.orders[0].rid === "s395", "R9: its run stamps and reads every one back: " + J(go));
    const F = envOf(W, [order({ paid: 0, status: "ready" })]);
    const no = await deskRidStamp(F.env, {}, book([row({ rid: "s395" })]), NOW);
    ok(!no.ok && no.status === 409 && !F.orders[0].rid, "R9: refused whole while the tie-out is not clean: " + J(no));
    const T = await import("../tools/orders-rid.mjs"), asked = [];
    const c = { stamp: async (d) => { asked.push(d); return { ok: true, dry: d, stamp: [{ id: A, rid: "s395" }], staleRid: [{ order: B, rid: "s390", who: "w" }], stamped: d ? undefined : 1, failed: [], differ: [] }; } };
    const lines = [], r1 = await T.drive(c, { run: false, say: (s) => lines.push(s) });
    ok(r1.ok && J(asked) === "[true]" && lines.some((l) => /^DRY: 1 order\(s\) to stamp; 1 naming a row no longer live/.test(l)), "R9: the laptop tool is dry unless told to run, and lists the stale rids: " + J([asked, lines]));
    asked.length = 0;
    const r2 = await T.drive(c, { run: true, say: () => {} });
    ok(r2.ok && J(asked) === "[true,false]", "R9: a run asks dry first, then stamps: " + J(asked));
  }
  /* R10: Fable's review of version A (21 Nov 2026), each finding its own check */
  {
    /* M1: a rid's row moved to another party is not the order's */
    const theirs = row({ rid: "s395", customer: "ZZ2-BBB" }), mine = row({ rid: "s396" });
    const f = S.rowFor(order({ rid: "s395" }), rowIndex([theirs, mine]));
    ok(f.by === "key" && f.row === mine, "M1: a rid naming a row of another party falls back to the key: " + J([f.by, f.row && f.row.rid]));
    /* M2: a Correction naming a cancelled row's rid drafts against the key's live row, as before entries carried a rid */
    const { draftRow } = await import("../src/drafter.js");
    const dead = row({ rid: "s390", cancelled: true, cancelledOn: DAY, cash: 0, deliveredQty: 0 }), live = row({ rid: "s395", cash: 0, deliveredQty: 0 });
    const close = S.closeEntry(order({ rid: "s390", status: "ready", paid: 0, moved: 4, mode: "collect", queued: {} }), CODE, NOW);
    const d = draftRow(close, { sales: [dead, live], purchases: [], state: { OPEN: { byKey: {} } } });
    ok(!d.skip && d.amends === "s395", "M2: a close naming a cancelled row's rid drafts against the live row its key names: " + J([d.skip, d.amends]));
    const revive = draftRow({ ...close, payload: { ...close.payload, fields: { cancelled: false, cancelledOn: null } } }, { sales: [dead, live], purchases: [], state: { OPEN: { byKey: {} } } });
    ok(revive.amends === "s390" || /s390/.test(revive.skip || ""), "M2: a revival still names the cancelled row by its rid: " + J([revive.skip, revive.amends]));
    /* M3: a rid whose row is gone keeps the key's guard in rowRoom */
    const W = world(), way = [{ at: "x1", payload: { kind: "Fulfilment", cash: 30, orderKey: key(110) } }];
    const room = await rowRoom(W.D1, "SELL", way, book([row({ rid: "s395", cash: 20 })]));
    const r = room(key(110), { at: "x2", payload: { rid: "s999" } });
    ok(r && r.on === 30 && r.left === 60, "M3: a stale rid reads the key's row and what is on its way to it: " + J(r));
    /* L5: Received's double-pay guard reads money on its way at the stamped row's key */
    const o5 = order({ rid: "s395", status: "ready", paid: 0, moved: 0, total: 120, ledgerKey: key(110), payments: [{ at: "2026-11-19T01:00:00.000Z", amount: 120, claim: "waiting" }] });
    const ix5 = rowIndex([row({ rid: "s395", total: 120, cash: 0 })]);
    const got = S.receivedTap(o5, NOW, { amount: 120 }, { queued: [], shut: new Set(), onRows: { [key(120)]: 50 }, rej: null, room: null, rowKey: (x) => S.rowKeyFor(x, ix5) });
    ok(got.status === 409 && /sent against their account is booked on this order's row/.test(got.error || ""), "L5: money sent against the account to a stamped order's row still holds a claim that would pay it twice: " + J(got));
    /* L6: the order's own row, by its rid, is never its own twin */
    const own = row({ rid: "s395", total: 120 }), twin = row({ rid: "s397", total: 120 }), o6 = order({ rid: "s395", ledgerKey: key(110) });
    ok(S.keyClash({ sales: [own] }, o6, key(120)) === null && S.keyClash({ sales: [own, twin] }, o6, key(120)) === twin, "L6: keyClash passes over the order's own row and still finds another");
    /* L7: the minute's check stamps only when clean with nothing waiting, and keeps no stamp at TIEOUT_KEY */
    const W7 = world(); W7.draft("2026-11-18T14:00:00.568Z", A); W7.draft("2026-11-18T15:00:00.000Z", B, { committed: null });
    const two = () => [order(), order({ id: B, total: 50, paid: 0, qty: 5, moved: 5, ledgerKey: key(50), status: "ready", queued: { ack: "2026-11-18T15:00:00.000Z" } })];
    const sales7 = [row({ rid: "s395" }), row({ rid: "s396", total: 50, cash: 50, qty: 5, deliveredQty: 5 })];
    const E7 = envOf(W7, two()), k7 = await O.tieOutKept(E7.env, book(sales7), NOW), kept = JSON.parse(E7.env.SALT_QUEUE.m.get(O.TIEOUT_KEY));
    ok(k7.tie.clean && k7.tie.waiting.length === 1 && k7.st === null && !E7.orders[0].rid, "L7: a clean check with an order waiting stamps nothing: " + J([k7.tie.waiting.length, k7.st]));
    ok(!("stamp" in kept), "L7: and the check kept at TIEOUT_KEY carries no stamp");
    const W8 = world(); W8.draft("2026-11-18T14:00:00.568Z", A);
    const E8 = envOf(W8, [order()]), k8 = await O.tieOutKept(E8.env, book([row({ rid: "s395" })]), NOW);
    ok(k8.st && k8.st.stamped === 1 && E8.orders[0].rid === "s395" && !("stamp" in JSON.parse(E8.env.SALT_QUEUE.m.get(O.TIEOUT_KEY))), "L7: with nothing waiting it stamps, and still keeps no stamp: " + J(k8.st));
    /* L8: a dry backfill lets go of no stale yes; the minute's check does */
    const W9 = world(); W9.draft("2026-11-18T14:00:00.568Z", A);
    W9.db.prepare("INSERT INTO preapproval (id,order_id,u,stage,hash,shown,entry,status,at) VALUES (?,?,?,?,?,?,?,?,?)").run("y1", A, "u1", "move", "h", "{}", null, "waiting", "2026-11-18T16:00:00.000Z");
    const E9 = envOf(W9, [order()]), status = () => W9.db.prepare("SELECT status FROM preapproval WHERE id='y1'").get().status;
    await deskRidStamp(E9.env, {}, book([row({ rid: "s395" })]), NOW);
    const afterDry = status();
    await tieOut(E9.env, book([row({ rid: "s395" })]), NOW);
    ok(afterDry === "waiting" && status() === "void", "L8: a dry backfill writes nothing, where the minute's check lets the stale yes go: " + J([afterDry, status()]));
  }
  /* R11 (30 Nov 2026): the s219 pair. Each order's own Accept was rejected and the one row booked by hand at the Desk, so `approved and landed` is never true of them */
  {
    const ACK_A = "2026-11-18T14:00:00.568Z", ACK_B = "2026-11-18T13:16:30.757Z", no = { status: "rejected", committed: null };
    const W = world(); W.draft(ACK_A, A, no); W.draft(ACK_B, B, no);
    const summed = row({ rid: "s219", qty: 2, total: 16, cash: 16, deliveredQty: 2, road: "desk" });
    const one = (over) => order(Object.assign({ qty: 1, total: 8, paid: 8, moved: 1, ledgerKey: key(16), queued: { ack: ACK_A, paid: 8, moved: 1 } }, over));
    const pair = () => [one(), one({ id: B, queued: { ack: ACK_B, paid: 8, moved: 1 } })];
    const E = envOf(W, pair()), t = await tieOut(E.env, book([summed]), NOW);
    ok(t.ok && t.clean && J(t.stamp) === J([{ u: "u1", id: A, rid: "s219" }, { u: "u1", id: B, rid: "s219" }]),
      "R11: two orders whose own Accept he rejected, tied out with the one row he booked by hand, are each offered its rid: " + J([t.clean, t.stamp]));
    const dry = await deskRidStamp(E.env, {}, book([summed]), NOW);
    ok(dry.ok && dry.dry && (dry.stamp || []).length === 2 && E.orders.every((o) => !o.rid), "R11: and the dry backfill lists both, changing nothing: " + J(dry.stamp));
    const k1 = await O.tieOutKept(E.env, book([summed]), NOW), k2 = await O.tieOutKept(E.env, book([summed]), NOW), rec = JSON.parse(E.env.SALT_QUEUE.m.get(O.RIDGATE_KEY));
    ok(k1.st && k1.st.stamped === 2 && E.orders.every((o) => o.rid === "s219") && k2.tie.ridFallback.count === 0 && k2.st === null,
      "R11: the minute's check stamps both, and the next pass reads each by its rid: " + J([k1.st, E.orders.map((o) => o.rid), k2.tie.ridFallback]));
    ok(rec.count === 0 && rec.repeat === 0 && !rec.why, "R11: so the gate's healthy run is no longer begun again by them: " + J(rec));
    /* a second Accept of the order's on its way: the rejected draft is not the last word, so nothing is stamped until it lands */
    const W2 = world(); W2.draft(ACK_A, A, no); W2.draft("2026-11-19T01:00:00.000Z", A, { status: "pending", committed: null });
    const E2 = envOf(W2, [order()]), t2 = await tieOut(E2.env, book([row({ rid: "s395", road: "desk" })]), NOW);
    const W3 = world(); W3.draft(ACK_A, A, no);
    const E3 = envOf(W3, [order()]), t3 = await tieOut(E3.env, book([row({ rid: "s395", road: "desk" })]), NOW);
    ok(t2.clean && J(t2.stamp) === "[]" && J(t3.stamp) === J([{ u: "u1", id: A, rid: "s395" }]), "R11: never while a draft of the order's is on its way, and at once when none is: " + J([t2.stamp, t3.stamp]));
    /* an Accept still waiting under Approve is not a rejected one */
    const W4 = world(); W4.draft(ACK_A, A, { status: "pending", committed: null });
    const E4 = envOf(W4, [order()]), t4 = await tieOut(E4.env, book([row({ rid: "s395", road: "desk" })]), NOW);
    ok(t4.clean && J(t4.stamp) === "[]", "R11: an Accept still waiting under Approve is never read as a rejected one: " + J([t4.clean, t4.stamp]));
    /* Fable's review: a row the site made is some Accept's own row, never a rejected one's; and a second Accept's yes filed and not yet drafted is on its way too */
    const E5 = envOf(W3, [order()]), t5 = await tieOut(E5.env, book([row({ rid: "s395" })]), NOW);
    ok(t5.clean && J(t5.stamp) === "[]", "R11: a rejected Accept never takes a row the site made: " + J([t5.clean, t5.stamp]));
    const W6 = world(); W6.draft(ACK_A, A, no);
    W6.db.prepare("INSERT INTO preapproval (id,order_id,u,stage,hash,shown,entry,entry_at,status,at) VALUES (?,?,?,?,?,?,?,?,?,?)").run("y6", A, "u1", "ack", "h", "{}", null, "2026-11-20T02:59:00.000Z", "waiting", "2026-11-20T02:58:00.000Z");
    const E6 = envOf(W6, [order()]), t6 = await tieOut(E6.env, book([row({ rid: "s395", road: "desk" })]), NOW);
    ok(t6.clean && J(t6.stamp) === "[]", "R11: nor while a yes of his for the order waits on its entry: " + J([t6.clean, t6.stamp, t6.faults]));
  }
}
