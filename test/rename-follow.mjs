/* test/rename-follow.mjs: AN AMEND ID REACHES THE ORDERS AT HIS TAP. On 28 Dec 2026 a customer's code was changed, the Book held the new code at once
 * and the username map only a publish later, so for minutes the Ledger check named four of their orders as having no sale.
 *   U1  usersMap follows a rename the Book booked after the published map's own mark, and nothing else: a chain, a swap, a code given to someone else
 *   U2  every doubt reads the published map as it stands: no second map, no mark, an account it lacks, a stale map, a database that throws
 *   U3  a rename the night's export marked committed is followed until the map is published; a rejected or an unbooked one never is
 *   T1  the orders of 28 Dec 2026: clean at once with the maps, waiting (never a difference) where the map is behind, a difference again after 15 minutes
 *   T2  only a rename that joins the order and its sale explains it: an order with no sale, another rename, a cancelled sale stay differences
 *   T4  an order with no sale number, its key on the old code: waiting, then onto its own sale by the Book's renames, and onto nobody else's
 *   T5  a cancelled order's tap and a claim of theirs are never hidden behind a name change
 *   T3  the sentence is plain, and a tap held for that sale is not a second item
 *   W1  the minute checks again while an order waits for a name change
 *   P1  Salt Admin draws it under its own head, never as a move under Approve
 * Every assertion is red under its own mutation (test/rename-follow.mutations.json). */
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import POSITION_ENGINE from "../engine/position.mjs";
import { richOwnerPage, byAct } from "./maker-act.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), ".."), J = JSON.stringify;
const A = "ZZ1-AAA", B = "ZZ3-NEW", C = "ZZ4-CCC", DAY = "2026-12-17";
const NOW = Date.now(), ago = (min) => new Date(NOW - min * 60000).toISOString();
const key = (customer, total, product = "salt") => POSITION_ENGINE.ovKey({ customer, date: DAY, total, delivery: 0, product });
const JARGON = /\||;| \d{14}-[a-z0-9]{6}|\b(rows?|keys?|yes|yeses|preapproval|ledgerKey|draft)\b/i;

export async function run({ ok, pageWork }) {
  const { usersMap, tieOut, tellSite } = await import("../src/orders.js"), { bindBook } = await import("../src/book-read.js");
  const world = (users, seal) => {
    const db = new DatabaseSync(":memory:");
    for (const f of readdirSync(join(REPO, "migrations")).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(join(REPO, "migrations", f), "utf8"));
    const asked = [], mkq = (a, sql) => ({ run() { return { meta: { changes: Number(db.prepare(sql).run(...a).changes || 0) } }; }, first() { return db.prepare(sql).get(...a) || null; }, all() { return { results: db.prepare(sql).all(...a) }; } });
    const D1 = { prepare(sql) { asked.push(sql); const o = mkq([], sql); o.bind = (...a) => mkq(a, sql); return o; } };
    const m = new Map([["stmt-users", J(users)]]); if (seal !== undefined) m.set("stmt-seal", J(seal));
    const q = { m, get: async (k, t) => (m.has(k) ? (t === "json" ? JSON.parse(m.get(k)) : m.get(k)) : null), put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } };
    /* the Book: its own log of what it booked, which D1's draft rows may differ from (over.book null: it never booked it) */
    const entries = [], book = { asked: 0, down: false };
    bindBook(D1, { idFromName: (n) => n, get: () => ({ fetch: async (r) => { book.asked++; return book.down || !String(r.url).endsWith("/events?all=1") ? Response.json({ ok: false }, { status: 503 }) : Response.json({ ok: true, entries }); } }) });
    let id = 0;
    const rename = (seq, pairs, over = {}) => { const at = over.at || ago(1);
      if (seq !== null && over.book !== null) entries.push({ seq, at, voided_at: null, effects: { renames: [{ from: pairs[0][0], to: pairs[0][1], pairs }], roster: [] }, ...(over.book || {}) });
      if (over.d1 !== null) db.prepare("INSERT INTO draft (id,status,collection,entry,row,reasoning,flags,drafter,drafted_at,decided_at,decided_by,committed_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
      .run("r" + ++id, over.status || "approved", "rename", "{}", J({ from: pairs[0][0], to: pairs[0][1], pairs, ...(seq === null ? {} : { booked_seq: seq }) }), "r", "[]", "t", at, at, "t", over.committed || null); };
    return { env: { SALT_LEDGER: D1, SALT_QUEUE: q, STMT_DESK_KEY: "k" }, db, rename, asked, entries, book };
  };
  const sealOf = (users, fx = 10) => ({ v: 1, fx, voids: 0, accounts: Object.fromEntries(Object.entries(users).map(([u, code]) => [u, { code, pub: {} }])) });
  const mapOf = async (users, seal, set) => { const W = world(users, seal); set(W); return usersMap(W.env); };

  /* U1 */
  {
    const U = { u1: A, u2: C };
    ok(J(await mapOf(U, sealOf(U), (W) => W.rename(11, [[A, B]]))) === J({ u1: B, u2: C }), "U1: a rename booked after the published map moves that account's code, and no other");
    ok(J(await mapOf(U, sealOf(U), (W) => W.rename(10, [[A, B]]))) === J(U), "U1: a rename the map already holds is not walked again");
    const chain = await mapOf(U, sealOf(U), (W) => { W.rename(12, [[B, "ZZ5-DDD"]]); W.rename(11, [[A + "-R", B + "-R"], [A, B]]); });
    ok(chain.u1 === "ZZ5-DDD", "U1: two renames are walked in booking order, whatever order they are read in: " + J(chain));
    const swap = await mapOf(U, sealOf(U), (W) => { W.rename(11, [[A, "ZZ9-TMP"]]); W.rename(12, [[C, A]]); W.rename(13, [["ZZ9-TMP", C]]); });
    ok(J(swap) === J({ u1: C, u2: A }), "U1: two codes swapped through a third each end where the book holds them: " + J(swap));
    /* the old code is given to someone new, whom the second map does not name yet */
    const given = await mapOf({ u1: B, u9: A }, sealOf({ u1: A }), (W) => W.rename(11, [[A, B]]));
    ok(J(given) === J({ u1: B, u9: A }), "U1: a new person given the old code is never moved to the new one: " + J(given));
  }
  {
    /* the old code was given to someone new, the maps hold both, and then a third person's code changes */
    const three = { u1: B, u9: A, u2: C }, got = await mapOf(three, sealOf(three, 12), (W) => { W.rename(11, [[A, B]]); W.rename(13, [[C, "ZZ5-DDD"]]); });
    ok(J(got) === J({ u1: B, u9: A, u2: "ZZ5-DDD" }), "U1: a rename older than the map never moves whoever holds that old code now: " + J(got));
  }
  /* U2 */
  {
    const U = { u1: A }, R = (W) => W.rename(11, [[A, B]]);
    for (const [say, seal] of [["no second map", undefined], ["a map with no mark", { v: 1, accounts: sealOf(U).accounts }], ["a map whose mark is no number", { ...sealOf(U), fx: null }], ["another version of it", { ...sealOf(U), v: 2 }]]) {
      const W = world(U, seal); R(W); const n = W.asked.length;
      ok(J(await usersMap(W.env)) === J(U) && W.asked.length === n, "U2: " + say + " reads the published map as it stands, and asks the database nothing");
    }
    const lacks = await mapOf({ u1: A, u2: A }, sealOf({ u1: A }), R);
    /* what tools/stmt-publish.mjs rosterMark writes when it cannot read its own: fx 0 and no count, over a history the maps have long held */
    const { voids, ...unread } = sealOf({ u1: C, u2: B }, 0), blind = await mapOf({ u1: C, u2: B }, unread, (W) => {
      W.rename(2, [[B, "ZZ9-TMP"]], { d1: null }); W.rename(3, [[C, B]], { d1: null }); W.rename(4, [["ZZ9-TMP", C]], { d1: null }); W.rename(11, [[A, "ZZ5-DDD"]]); });
    ok(voids === 0 && J(blind) === J({ u1: C, u2: B }), "U2: a publish that could not read its own mark moves nobody, so two codes once swapped are never swapped again: " + J(blind));
    ok(lacks.u2 === A && lacks.u1 === B, "U2: an account the second map does not name keeps its published code: " + J(lacks));
    /* a second map left behind for days: its code has since been given on, so the walk would end at somebody else's */
    const stale = await mapOf({ u1: C }, sealOf(U, 2), R);
    ok(stale.u1 === C, "U2: a published code the walk never passed stands: " + J(stale));
    const W = world(U, sealOf(U)); W.env.SALT_LEDGER = { prepare() { throw new Error("down"); } };
    ok(J(await usersMap(W.env).catch(() => "threw")) === J(U), "U2: a database that throws leaves the published map");
    const N = world(U, sealOf(U)); N.env.SALT_QUEUE.get = async () => { throw new Error("down"); };
    ok(J(await usersMap(N.env).catch(() => "threw")) === "{}", "U2: a store that throws names nobody, as before");
  }
  /* U3 */
  {
    const U = { u1: A }, one = async (seq, over) => (await mapOf(U, sealOf(U), (W) => W.rename(seq, [[A, B]], over))).u1;
    ok(await one(11, { committed: ago(10), at: ago(600) }) === B, "U3: a rename the night's export has marked committed is still followed until the map holds it");
    ok(await one(11, { status: "rejected" }) === A && await one(null) === A, "U3: a rejected rename, or one the Book has not booked, moves nothing");
    /* the review: an Approve on one device meeting a Reject on another leaves D1 approved and the Book without it */
    ok(await one(11, { book: { voided_at: ago(0) } }) === A && await one(11, { book: null }) === A, "U3: a rename D1 calls approved and the Book has taken back, or never held, moves nothing");
    const gap = await mapOf({ u1: B, u2: "ZZ5-DDD" }, sealOf({ u1: A }, 2), (W) => { W.rename(3, [[A, B]], { d1: null }); W.rename(11, [[A, "ZZ5-DDD"]]); });
    ok(gap.u1 === B, "U3: a rename D1 no longer shows is still walked, so the old code given on and moved again is not theirs: " + J(gap));
    const V = world(U, sealOf(U)); V.rename(11, [[A, B]]); V.entries.push({ seq: 4, voided_at: ago(0), effects: { renames: [], roster: [{ code: A }] } });
    ok((await usersMap(V.env)).u1 === A, "U3: an entry taken back since the map was made leaves the published map");
    const K = world(U, { ...sealOf(U), voids: 1 }); K.rename(11, [[A, B]], { book: { voided_at: ago(5) } });
    ok((await usersMap(K.env)).u1 === A, "U3: nor is one taken back before the map was made, though D1 still calls it approved");
    const D = world(U, sealOf(U)); D.rename(11, [[A, B]]); D.book.down = true;
    ok((await usersMap(D.env).catch(() => ({}))).u1 === A && D.book.asked === 1, "U3: a Book that does not answer leaves the published map");
    const Q = world(U, sealOf(U, 11)); Q.rename(11, [[A, B]], { at: ago(600) }); Q.m = Q.env.SALT_QUEUE.m; Q.m.set("stmt-seal", J(sealOf({ u1: A }, 11)));
    await usersMap(Q.env);
    ok(Q.book.asked === 0, "U3: once both maps hold it the Book is not asked again");
    const late = world(U, sealOf({ u1: B }, 11)); late.rename(11, [[A, B]]);
    ok((await usersMap(late.env)).u1 === B, "U3: an older copy of the published map beside the newer other one gives the new code");
    const odd = world({ u1: C }, sealOf({ u1: B }, 11)); odd.rename(11, [[A, B]]);
    ok((await usersMap(odd.env)).u1 === C, "U3: and a published code no rename joins to the other map stands");
    const W = world(U, sealOf(U)), sql = "SELECT json_extract(row,'$.booked_seq') AS seq, decided_at AS at FROM draft WHERE status='approved' AND collection='rename' AND ";
    const plan = W.db.prepare("EXPLAIN QUERY PLAN " + sql + "committed_at IS NULL UNION ALL " + sql + "committed_at > ?1").all("x").map((x) => x.detail).filter((x) => /draft/.test(x));
    await usersMap(W.env);
    ok(plan.length === 2 && plan.every((x) => /draft_status_committed \(status=\? AND committed_at/.test(x)) && W.asked.includes(sql + "committed_at IS NULL UNION ALL " + sql + "committed_at > ?1"),
      "U3: both halves of the read are answered from the index, never the whole table: " + J(plan));
  }

  /* the check: the orders as the site holds them, the sales as the Book does */
  const sale = (rid, total, over) => Object.assign({ rid, customer: B, date: DAY, product: "salt", qty: 1, total, delivery: 0, cash: total, deliveredQty: 1, road: "site" }, over || {});
  const order = (i, rid, total, over) => Object.assign({ id: "20261217" + "14161" + i + "-aaaaa" + i, u: "u1", status: "done", mode: "collect", product: "salt", qty: 1, total, delivery: 0, paid: total, moved: 1,
    at: DAY + "T04:00:00.000Z", ledgerKey: key(A, total), rid, queued: { ack: DAY + "T04:0" + i + ":00.000Z", paid: total }, history: [], payments: [] }, over || {});
  const check = async ({ orders, sales, seal, users = { u1: A }, set = () => {}, now = NOW, tell = false }) => {
    const W = world(users, seal); set(W);
    for (const o of orders) W.db.prepare("INSERT INTO draft (id,status,collection,entry,row,reasoning,flags,drafter,drafted_at,decided_at,decided_by,committed_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(o.queued.ack, "approved", "sales", J({ at: o.queued.ack, orderId: o.id }), "{}", "r", "[]", "t", o.queued.ack, o.queued.ack, "t", DAY + "T17:00:00.000Z");
    W.env.STMT_SITE = { fetch: async (url, init) => { const b = init && init.body ? JSON.parse(init.body) : null, o = b && orders.find((x) => String(url).endsWith(encodeURIComponent(x.id)));
      if (o && b.mark) Object.assign(o, b.mark); return Response.json(b ? { ok: true, order: o } : { ok: true, orders }); } };
    const mirror = async () => ({ version: "v1", at: ago(0), sales, state: { OPEN: { byKey: {} } } });
    if (tell) { W.db.exec("INSERT OR REPLACE INTO snapshot (one, v, stamped, at) VALUES (1,'v1','x','" + ago(0) + "')"); const t = await tellSite(W.env, [], mirror); return Object.assign(t, { after: await tieOut(W.env, mirror, new Date(now)) }); }
    return tieOut(W.env, mirror, new Date(now));
  };
  const orders = () => [order(1, "s1", 130), order(2, "s2", 275), order(3, "s3", 50)], sales = () => [sale("s1", 130), sale("s2", 275), sale("s3", 50)];
  const R = (W) => W.rename(11, [[A, B]]);
  const plain = "waiting for the name change from " + A + " to " + B + ": the order and its sale are not both on the new code yet", say = plain + ", and there is nothing to tap";
  /* T1 */
  {
    const t = await check({ orders: orders(), sales: sales(), seal: sealOf({ u1: A }), set: R });
    ok(t.ok && t.clean && t.orders === 3 && !t.waiting.length && !t.staleRid.length, "T1: with the maps in hand the check is clean at once after the rename: " + J([t.orders, t.faults, t.waiting]));
    const w = await check({ orders: orders(), sales: sales(), set: R });
    ok(w.ok && w.clean && !w.faults.length && w.waiting.length === 3 && w.waiting.every((f) => f.rename === true && J(f.what) === J([say]) && f.who.startsWith(A + ", Salt")),
      "T1: where the map is behind, each order waits for the name change and none is a difference: " + J([w.faults, w.waiting[0]]));
    const back = await check({ orders: orders(), sales: sales().map((s) => ({ ...s, customer: A })), users: { u1: B }, set: R, seal: undefined });
    ok(back.clean, "T1: a book read before the rename is found by the sale's own day and total: " + J(back.faults));
    const back2 = await check({ orders: orders().map((o) => ({ ...o, ledgerKey: key(B, o.total) })), sales: sales().map((s) => ({ ...s, customer: A })), users: { u1: B }, set: R });
    ok(back2.clean && back2.waiting.length === 3 && back2.waiting[0].what[0] === say, "T1: and an order that has moved before its book waits too, the change said the way he made it: " + J([back2.faults, back2.waiting[0]]));
    const old = await check({ orders: orders(), sales: sales(), set: (W) => W.rename(11, [[A, B]], { at: ago(16) }) });
    ok(!old.clean && old.faults.length === 3 && !old.waiting.length && /has no sale for this order/.test(old.faults[0].what[0]), "T1: after 15 minutes it is a difference again: " + J([old.faults.length, old.waiting]));
    const bare = await check({ orders: [order(1, undefined, 130)], sales: sales(), set: R });
    ok(bare.clean && bare.waiting.length === 1 && bare.waiting[0].rename, "T1: an order not yet carrying its sale's number is found by the sale's day and total: " + J([bare.faults, bare.waiting]));
    const two = await check({ orders: orders(), sales: sales(), set: (W) => { W.rename(11, [[A, "ZZ9-TMP"]]); W.rename(12, [["ZZ9-TMP", B]]); } });
    ok(two.clean && two.waiting.length === 3 && two.waiting[0].what[0] === say, "T1: two changes minutes apart are one wait: " + J([two.faults, two.waiting[0]]));
  }
  /* T4: the review's second finding: an order with no sale number, its key still naming the old code once the map has moved */
  {
    const bare = () => [order(1, undefined, 130)], live = { sales: sales(), seal: sealOf({ u1: A }), set: R };
    const w = await check({ ...live, orders: bare() });
    ok(w.clean && w.waiting.length === 1 && w.waiting[0].what[0] === say, "T4: an order whose code has moved and whose key has not waits, and is no difference: " + J([w.faults, w.waiting]));
    const o = bare(), t = await check({ ...live, orders: o, tell: true });
    ok(t.ok && t.followed === 1 && o[0].ledgerKey === key(B, 130) && t.after.clean && !t.after.waiting.length, "T4: the next pass moves its key onto its own sale, and the check is clean: " + J([t.followed, t.failed, o[0].ledgerKey, t.after.faults]));
    const later = bare(), hour = (W) => W.rename(11, [[A, B]], { at: ago(60) }), t2 = await check({ orders: later, sales: sales(), users: { u1: B }, seal: sealOf({ u1: B }, 11), set: hour, tell: true });
    ok(t2.followed === 1 && later[0].ledgerKey === key(B, 130), "T4: and an hour later, the maps published, all the same: " + J([t2.followed, later[0].ledgerKey]));
    for (const [why, over] of [["a cancelled sale", { sales: [sale("s1", 130, { cancelled: true })] }], ["two sales of that day and total", { sales: [sale("s1", 130), sale("s9", 130)] }],
      ["a change of somebody else's name", { users: { u1: B }, seal: undefined, set: (W) => W.rename(11, [[C, "ZZ5-DDD"]]) }]]) {
      const x = bare(), r = await check({ ...live, ...over, orders: x, tell: true });
      ok(!r.followed && x[0].ledgerKey === key(A, 130), "T4: it never follows " + why + ": " + J([r.followed, x[0].ledgerKey]));
    }
  }
  /* T4: the second review */
  {
    const pair = [order(1, undefined, 130, { status: "cancelled" }), order(2, "s1", 130)], r = await check({ orders: pair, sales: sales(), seal: sealOf({ u1: A }), set: R, tell: true });
    ok(r.followed === 1 && pair[1].ledgerKey === key(B, 130) && pair[0].ledgerKey === key(A, 130),
      "T4: a cancelled order of the same day and total never holds back the live one that names the sale: " + J([r.followed, pair.map((o) => o.ledgerKey)]));
    const again = [order(1, undefined, 130)], two = await check({ orders: again, sales: sales(), users: { u1: B }, seal: sealOf({ u1: B }, 11), tell: true,
      set: (W) => { W.rename(3, [[A, C]], { d1: null }); W.rename(11, [[A, B]]); } });
    ok(two.followed === 1 && again[0].ledgerKey === key(B, 130), "T4: a code somebody else held before them still carries their order on: " + J([two.followed, again[0].ledgerKey]));
  }
  /* T2 */
  {
    const dead = await check({ orders: [order(1, undefined, 130)], sales: [sale("s1", 130, { cancelled: true })], set: R });
    ok(dead.faults.length === 1 && !dead.waiting.length, "T2: a cancelled sale at the new code is not this order's sale to wait for: " + J(dead.waiting));
    const none = await check({ orders: [order(1, undefined, 130), order(2, "s2", 275)], sales: [sale("s2", 275, { cancelled: true })], set: R });
    ok(none.faults.length === 2 && !none.waiting.length, "T2: an order with no sale under either code, or a cancelled one, is a difference: " + J([none.faults.length, none.waiting]));
    const other = await check({ orders: orders(), sales: sales(), set: (W) => W.rename(11, [[C, "ZZ5-DDD"]]) });
    ok(other.faults.length === 3 && !other.waiting.length, "T2: somebody else's name change explains nothing: " + J([other.faults.length, other.waiting]));
    const book = await check({ orders: [order(1, "s1", 130)], sales: [sale("s1", 130, { product: "rice" })], set: R });
    ok(book.faults.length === 1 && !book.waiting.length, "T2: a sale of another book is not this order's: " + J(book.waiting));
    const twin = await check({ orders: [order(1, undefined, 130)], sales: [sale("s1", 130), sale("s9", 130)], set: R });
    ok(twin.faults.length === 1 && !twin.waiting.length, "T2: two sales of that day and total are not one: " + J(twin.waiting));
  }
  /* T3 */
  {
    const at = ago(60 * 48), t = await check({ orders: [order(1, "s1", 130)], sales: sales(), set: (W) => { R(W);
      W.db.prepare("INSERT INTO preapproval (id,order_id,u,stage,hash,shown,entry,status,at) VALUES (?,?,?,?,?,?,?,?,?)").run("p1", order(1, "s1", 130).id, "u1", "pay", "h", "{}", null, "waiting", at); } });
    ok(t.clean && t.waiting.length === 1 && !JARGON.test(t.waiting[0].what[0]) && !JARGON.test(t.waiting[0].who), "T3: a tap held for that sale is no item of its own, and the sentence is plain: " + J([t.faults, t.waiting]));
  }
  /* T5: the review's third and fifth */
  {
    const at = ago(60 * 48), yes = (W, i) => W.db.prepare("INSERT INTO preapproval (id,order_id,u,stage,hash,shown,entry,status,at) VALUES (?,?,?,?,?,?,?,?,?)").run("p1", order(i, "s1", 130).id, "u1", "cancel", "h", "{}", null, "waiting", at);
    const gone = await check({ orders: [order(1, "s1", 130, { status: "cancelled" })], sales: sales(), set: (W) => { R(W); yes(W, 1); } });
    ok(!gone.clean && gone.faults.length === 1 && /cancellation you tapped/.test(gone.faults[0].what[0]), "T5: a cancellation whose sale still stands is a difference during a rename too, since no other item names it: " + J([gone.faults, gone.waiting]));
    const claim = await check({ orders: [order(1, "s1", 130, { payments: [{ claim: "waiting" }] })], sales: sales(), set: R });
    ok(claim.waiting.length === 1 && claim.waiting[0].rename && J(claim.waiting[0].what) === J([plain, "a payment they say they sent waits on your Received or Not found"]),
      "T5: a payment they say they sent is still asked for, and the line never says there is nothing to tap: " + J(claim.waiting));
  }
  /* W1 */
  {
    const src = readFileSync(join(REPO, "src", "worker.js"), "utf8"), m = /const due = (.*);\n/.exec(src);
    const due = m ? new Function("last", "snapV", "age", "return !!(" + m[1] + ");") : () => null;
    const kept = (over) => ({ ok: true, v: "book@9", clean: true, waiting: [], ...over }), S = { v: "book@9" };
    ok(due(kept({ waiting: [{ rename: true }] }), S, 60000) === true && due(kept({ waiting: [{ order: "x" }] }), S, 60000) === false && due(kept({}), S, 60000) === false && due(kept({ waiting: undefined }), S, 60000) === false,
      "W1: the minute checks again while an order waits for a name change, and for no other wait");
  }
  /* P1 */
  if (pageWork) {
    const tie = { ok: true, at: ago(1), v: "book@594", orders: 145, clean: true, faults: [], waiting: [
      { order: order(1, "s1", 130).id, who: A + ", Salt, 1 unit, 130, ordered 17 Dec 2026", rename: true, what: [say] }, { order: "x", who: C + ", Oil, 10 units, 110, ordered 17 Dec 2026", what: ["units 1 on the order, 2 on the book"] }] };
    const p = await richOwnerPage({ pageWork, extra: (route) => route === "/all/maker/ledger" ? { ok: true, version: 3, orders: 9, open: [], pending: [], recent: [], tieout: tie } : undefined });
    try {
      byAct(p.d, "nav.orders").click(); await p.work.quiet();
      byAct(p.d, "part.orders.ledger").click(); await p.work.quiet();
      const parts = [...p.d.querySelectorAll("#led-tie h3, #led-tie p.maker-facts")].map((x) => x.textContent), head = p.d.querySelector("#led-tie p").textContent;
      ok(parts.length === 4 && parts[0] === "Waiting for a name change" && parts[1].startsWith(A) && parts[1].endsWith(say + ".") && parts[2] === "Waiting on a move under Approve" && parts[3].startsWith(C),
        "P1: a name change has its own head, apart from the moves under Approve: " + J(parts));
      ok(/^No difference between the orders and the book but a name change on its way, 145 orders/.test(head) && !p.d.querySelector("#led-tie .amb-neg"), "P1: and the check's own line says so, never in the difference's colour: " + J(head));
    } catch (e) { ok(false, "P1 stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }
  }
}
