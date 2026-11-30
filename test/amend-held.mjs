/* test/amend-held.mjs: AN EARLIER AMENDMENT HOLDS A CHANGE ONLY WHILE THE BOOK THE TAP READ DOES NOT CARRY IT (30 Nov 2026).
 * Since the Book became the source, an approval books its amendment into the Book at once, and committed_at is set only by the day's compaction.
 * Change the order and Take back refused "an earlier amendment of this order is not on the book yet" for up to a day after any earlier change of the
 * same order was approved, while the card and the Book already showed it (an order at RM 150 changed to RM 50, approved; a change to RM 100 refused).
 *   H1  the rule (amendHolds, onTheBook): pending holds; approved holds until committed or named in the book's `booked`; a rejected draft is never on
 *       the book, even named there (a void that failed); a book from the mirror (no `booked`) reads as before
 *   H2  Change the order (restateTap): passes an approved amendment the Book holds open, refuses one approved and not held, one pending though held,
 *       and one approved on a book from the mirror
 *   H3  Take back (lowerTap): the same pair
 *   H4  the Worker's road (restateOrder, lowerOrder over the real migrated schema): the book the tap reads carries `booked` to the guard, through
 *       lowerOrder's refunds read too
 * Invented codes only (rule 2). Every assertion is red under its own mutation (test/amend-held.mutations.json). */
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { restateTap, lowerTap, amendHolds, onTheBook } from "../engine/stages.mjs";
import POSITION_ENGINE from "../engine/position.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify;
const AT = new Date("2026-11-30T13:17:00.000Z");
const D1ID = "2026-11-30T10:47:13.718Z", OTHER = "2026-11-30T09:00:00.000Z";
const HOLDS = /an earlier amendment of this order is not on the book yet/;
const row = (over) => Object.assign({ rid: "zh1", customer: "ZQ7-HLD", date: "2026-11-30", qty: 2, total: 50, delivery: 15, cash: 65, deliveredQty: 2,
  deliveredOn: "2026-11-30", paidOn: "2026-11-30", handover: "delivered", product: "salt", cost: 40, road: "site" }, over || {});
const order = (over) => Object.assign({ id: "20261130104047-zqhld1", u: "zqhl-dzqh", code: "ZQ7-HLD", status: "done", mode: "deliver", product: "salt", qty: 2, total: 50,
  delivery: 15, paid: 65, moved: 2, ledgerKey: POSITION_ENGINE.ovKey(row()), queued: { ack: OTHER, paid: 65, moved: 2 }, history: [], payments: [] }, over || {});
const book = (booked) => Object.assign({ version: "book@900", sales: [row()], customerRefunds: [], state: { OPEN: { byKey: {} } } }, booked ? { booked } : {});
const ctx = (earlier, b) => ({ book: b, room: null, earlier, live: null });
const appr = (over) => Object.assign({ id: D1ID, status: "approved", committed_at: null }, over || {});

export async function run({ ok }) {
  /* H1 */
  const rule = {
    pendingHeld: amendHolds(appr({ status: "pending" }), book([D1ID])),
    approvedHeld: amendHolds(appr(), book([D1ID])),
    approvedNotHeld: amendHolds(appr(), book([OTHER])),
    approvedMirror: amendHolds(appr(), book()),
    committedMirror: amendHolds(appr({ committed_at: "2026-11-30T16:05:00.000Z" }), book()),
    rejectedHeld: amendHolds(appr({ status: "rejected" }), book([D1ID])),
    onRejected: onTheBook(appr({ status: "rejected" }), book([D1ID])),
    onPending: onTheBook(appr({ status: "pending" }), book([D1ID])),
    onHeld: onTheBook(appr(), book([D1ID])),
    noId: amendHolds(appr({ id: undefined }), Object.assign(book(), { booked: [undefined] }))
  };
  ok(rule.pendingHeld && !rule.approvedHeld && rule.approvedNotHeld && rule.approvedMirror && !rule.committedMirror && !rule.rejectedHeld
    && !rule.onRejected && !rule.onPending && rule.onHeld && rule.noId,
  "H1: pending holds even when booked; approved holds until committed or held open in the book read; a rejected draft is never on the book: " + J(rule));

  /* H2 */
  const restate = (earlier, b) => restateTap(order(), AT, { delivery: 20 }, ctx(earlier, b));
  const r = { held: restate([appr()], book([D1ID])), notHeld: restate([appr()], book([OTHER])), pending: restate([appr({ status: "pending" })], book([D1ID])),
    mirror: restate([appr()], book()), committed: restate([appr({ committed_at: "2026-11-30T16:05:00.000Z" })], book()) };
  ok(!r.held.error && r.held.entry && r.held.entry.payload.fields.delivery === 20 && HOLDS.test(r.notHeld.error || "") && HOLDS.test(r.pending.error || "")
    && HOLDS.test(r.mirror.error || "") && !r.committed.error && r.committed.entry,
  "H2: Change the order passes an approved amendment the Book holds open, and refuses one not held, one pending, and one on a book from the mirror: "
    + J(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.error || (v.entry && v.entry.payload.fields)]))));

  /* H3 */
  const lower = (earlier, b) => lowerTap(order(), AT, { paid: 15, why: "Combo loyalty" }, ctx(earlier, b));
  const l = { held: lower([appr()], book([D1ID])), notHeld: lower([appr()], book([OTHER])), pending: lower([appr({ status: "pending" })], book([D1ID])) };
  ok(!l.held.error && l.held.entry && l.held.entry.payload.fields.cash === 15 && HOLDS.test(l.notHeld.error || "") && HOLDS.test(l.pending.error || ""),
    "H3: Take back passes an approved amendment the Book holds open, and refuses one not held and one pending: "
    + J(Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v.error || (v.entry && v.entry.payload.fields)]))));

  /* H4: the Worker's road, the real schema, the draft read by the route's own SELECT */
  const orders = await import("../src/orders.js");
  const world = (status) => {
    const db = new DatabaseSync(":memory:");
    for (const f of readdirSync(join(REPO, "migrations")).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(join(REPO, "migrations", f), "utf8"));
    db.prepare("INSERT INTO draft (id,status,collection,entry,row,reasoning,drafter,drafted_at,decided_at,decided_by) VALUES (?1,?2,'sales',?3,'{}','','cloud-drafter',?1,?1,'admin')")
      .run(D1ID, status, J({ at: D1ID, status: "Amendment", orderId: order().id, payload: { mode: "amend", kind: "Correction" } }));
    const mkq = (a, sql) => { const st = db.prepare(sql); return { async run() { const x = st.run(...a); return { meta: { changes: Number(x.changes || 0) } }; },
      async first() { const x = st.get(...a); return x === undefined ? null : x; }, async all() { return { results: st.all(...a) }; } }; };
    return { prepare(sql) { const o = mkq([], sql); o.bind = (...a) => mkq(a, sql); return o; } };
  };
  const kv = (m = new Map()) => ({ m, get: async (k, t) => (m.has(k) ? (t === "json" ? JSON.parse(m.get(k)) : m.get(k)) : null), put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } });
  const envOf = (status) => {
    const q = kv(); q.m.set("stmt-users", J({ "zqhl-dzqh": "ZQ7-HLD" }));
    const list = [order()];
    const STMT_SITE = { fetch: async (url) => (String(url).includes("/desk/orders?") ? Response.json({ ok: true, orders: list }) : Response.json({ ok: true, order: list[0] })) };
    return { SALT_LEDGER: world(status), SALT_QUEUE: q, STMT_SITE, STMT_DESK_KEY: "k" };
  };
  const err = (x) => (x && x.error) || "";
  const w = {
    restateHeld: err(await orders.restateOrder(envOf("approved"), order().id, { delivery: 20 }, "desk", AT, async () => book([D1ID]))),
    restateNot: err(await orders.restateOrder(envOf("approved"), order().id, { delivery: 20 }, "desk", AT, async () => book([OTHER]))),
    restatePending: err(await orders.restateOrder(envOf("pending"), order().id, { delivery: 20 }, "desk", AT, async () => book([D1ID]))),
    lowerHeld: err(await orders.lowerOrder(envOf("approved"), order().id, { paid: 15, why: "Combo loyalty" }, "desk", AT, async () => book([D1ID]))),
    lowerNot: err(await orders.lowerOrder(envOf("approved"), order().id, { paid: 15, why: "Combo loyalty" }, "desk", AT, async () => book([OTHER])))
  };
  ok(!HOLDS.test(w.restateHeld) && HOLDS.test(w.restateNot) && HOLDS.test(w.restatePending) && !HOLDS.test(w.lowerHeld) && HOLDS.test(w.lowerNot),
    "H4: through the Worker's routes the book the tap read reaches the guard with its `booked`, for a change and a take-back: " + J(w));
}
