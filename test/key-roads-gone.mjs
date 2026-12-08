/* test/key-roads-gone.mjs: THE KEY ROADS ARE GONE (08 Dec 2026, ledger item 3B part 1b, docs/plan-ledger-simplify.html, version B).
 * An order with no rid and a LANDED Accept used to be rescued, when its key named no row, by roads that took a row by its figure: rowOf's stream swap and
 * strayRow (an Amend ID re-key, a restated total, another delivery, a re-date, a move to the bucket). The gate showed every accepted order is stamped within
 * one kept pass, so they went. What an order with no rid reads now is the row its key names, or the row its own approved amendments name, or none.
 *   K1 to K5  an unstamped order, its Accept landed, its row moved by a hand in one of the five ways: the pass moves nothing and sends nothing, and the
 *             Ledger check names the order ("the book has no sale for this order"); K5 is the move to the bucket and the move back
 *   K6        the same shapes with the order stamped (the rid on the order and the row): each is followed, the key the row's and, on the bucket, the side too
 *   K7        an unstamped order whose own approved amendment names the row's rid follows it: the one road left for an order with no rid
 *   K8        (part 2b) two unstamped orders on the key of a cancelled row, the book's one live row their sum, both Accepts landed (the shape of 17 Oct 2026, s218 and s219):
 *             the shared-group follow that moved both onto the sum is gone, so the pass moves neither and sends nothing, and the Ledger check names both
 * Every assertion is red under its own mutation (test/key-roads-gone.mutations.json). */
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import POSITION_ENGINE from "../engine/position.mjs";
import { frozenBook } from "./frozen.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const V = "v1552", J = JSON.stringify;
const CODE = "ZZ1-AAA", BUCKET = "ZZ1-AAA-R", DAY = "2026-11-18";
const A = "20261118135922-aaaaaa", B = "20261118131627-bbbbbb";
const ACK = "2026-11-18T14:00:00.568Z", ACK_B = "2026-11-18T13:16:30.757Z";
const key = (total, delivery = 0, customer = CODE, product = "oil") => POSITION_ENGINE.ovKey({ customer, date: DAY, total, delivery, product });
const row = (over) => Object.assign({ customer: CODE, date: DAY, product: "oil", qty: 10, total: 110, delivery: 0, cash: 110, deliveredQty: 10, road: "site", rev: "R2" }, over || {});
const order = (over) => Object.assign({ id: A, u: "u1", code: CODE, status: "done", mode: "deliver", product: "oil", forFriend: false, qty: 10, total: 110, delivery: 0, paid: 110, moved: 10,
  at: "2026-11-18T13:59:22.294Z", ledgerKey: key(110), queued: { ack: ACK, paid: 110, moved: 10 }, history: [], payments: [] }, over || {});
const NOW = new Date("2026-11-20T03:00:00.000Z");
/* the five ways a hand moved a row so that the key an order holds names no row of the book (his two live orders of 05 Oct and 17 Oct 2026, and the Counter's move to the bucket);
   `o` is what the order holds, `r` what the row became */
const SHAPES = [
  { k: "K1", what: "re-keyed by Amend ID, the row as it was", o: { ledgerKey: key(110, 0, "ZZ9-OLD") }, r: {} },
  { k: "K2", what: "its row restated on the book", o: {}, r: { total: 120, cash: 120, mod: "corrected on 2026-11-18: total 110 to 120" } },
  { k: "K3", what: "another delivery on its row", o: { delivery: 5, ledgerKey: key(110, 5) }, r: { delivery: 8, cash: 118, mod: "corrected on 2026-11-18: delivery 5 to 8" } },
  { k: "K4", what: "its row re-dated", o: {}, r: { date: "2026-11-19", mod: "corrected on 2026-11-19: date 2026-11-18 to 2026-11-19" } },
  { k: "K5", what: "its row moved to their bucket", o: {}, r: { customer: BUCKET, assoc: CODE, stream: "R2", mod: "corrected on 2026-11-18: stream (unset) to R2; party ZZ1-AAA to (cleared); assoc (unset) to ZZ1-AAA" } },
  { k: "K5", what: "its row moved back from their bucket", o: { forFriend: true, ledgerKey: key(110, 0, BUCKET) }, r: { mod: "corrected on 2026-11-18: assoc ZZ1-AAA to (cleared); stream R2 to (cleared)" } },
];

export async function run({ ok }) {
  const { buildSeed } = await import("../tools/d1.mjs");
  const { tellSite, tieOut } = await import("../src/orders.js");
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
  /* the site: its orders, every body the desk sends, and each mark taken as the order book takes one (decideDesk, then applyEvent) */
  const envOf = (W, orders, told = V) => {
    const q = kv(); q.m.set("stmt-users", J({ u1: CODE })); q.m.set("orders:told", told); q.m.set("orders:fixed", "{}");
    const sent = [];
    const STMT_SITE = { fetch: async (url, init) => {
      if (String(url).includes("/desk/orders?")) return Response.json({ ok: true, orders });
      const id = decodeURIComponent(String(url).split("/").pop()), i = orders.findIndex((x) => x.id === id), b = init && init.body ? JSON.parse(init.body) : {};
      sent.push({ id, body: b });
      if (i >= 0 && b.mark) {
        const d = C.decideDesk(orders[i], b, NOW.toISOString());
        if (d.error) return Response.json({ ok: false, error: d.error }, { status: d.status });
        if (d.ev) orders[i] = Object.assign(orders[i], C.applyEvent(JSON.parse(J(orders[i])), d.ev).order);
      }
      return Response.json({ ok: true, order: i >= 0 ? orders[i] : null });
    } };
    return { env: { SALT_LEDGER: W.D1, SALT_QUEUE: q, STMT_SITE, STMT_DESK_KEY: "k" }, sent, orders };
  };
  const book = (sales) => async () => ({ version: V, sales, state: { OPEN: { byKey: {} } } });
  const asked = "an order with no rid and a landed Accept";

  /* K1 to K5: the row moved, the order unstamped; the pass has nothing to follow it by, and says nothing the book did not */
  {
    const W = world(); W.draft(ACK, A);
    for (const s of SHAPES) {
      const E = envOf(W, [order(s.o)], "v1"), k0 = E.orders[0].ledgerKey, side = E.orders[0].forFriend;
      const t = await tellSite(E.env, [], book([row(s.r)]));
      ok(t.ok && !t.followed && !t.failed && !E.sent.length && E.orders[0].ledgerKey === k0 && E.orders[0].forFriend === side,
        s.k + ": " + asked + ", " + s.what + ", stays where it is and nothing is sent: " + J({ followed: t.followed, failed: t.failed, sent: E.sent.map((x) => x.body), key: E.orders[0].ledgerKey }));
      const T = envOf(W, [order(s.o)]), tie = await tieOut(T.env, book([row(s.r)]), NOW);
      ok(tie.ok && !tie.clean && tie.faults.length === 1 && tie.faults[0].order === A && /the book has no sale for this order/.test(J(tie.faults[0].what)) && !tie.waiting.length,
        s.k + ": and the Ledger check names it, " + s.what + ": " + J([tie.clean, tie.faults, tie.waiting]));
    }
  }
  /* K6: stamped, every one of those moves is followed by the rid, whatever a hand did to the key */
  {
    const W = world(); W.draft(ACK, A);
    for (const s of SHAPES) {
      const moved = row(Object.assign({}, s.r, { rid: "s395" })), E = envOf(W, [order(Object.assign({}, s.o, { rid: "s395" }))], "v1");
      const t = await tellSite(E.env, [], book([moved]));
      ok(t.ok && t.followed === 1 && !t.failed && E.orders[0].ledgerKey === POSITION_ENGINE.ovKey(moved) && E.orders[0].forFriend === POSITION_ENGINE.isBucket(moved.customer),
        s.k + ": a stamped order follows its row by the rid, " + s.what + ": " + J({ followed: t.followed, failed: t.failed, key: E.orders[0].ledgerKey, row: POSITION_ENGINE.ovKey(moved), forFriend: E.orders[0].forFriend }));
    }
  }
  /* K7: the one road left for an order with no rid. Its row was restated twice, so the row's mod names only the second figure and nothing reads the key's figure
     off it; the handover amendment of the order, approved, names the row's rid, the one way the fold finds a row */
  {
    const W = world(); W.draft(ACK, A); W.draft("2026-11-18T14:40:12.109Z", A, { amends: "s395", entry: { status: "Amendment" } });
    const twice = row({ rid: "s395", total: 140, cash: 140, mod: "corrected on 2026-11-18: total 120 to 140" }), E = envOf(W, [order()], "v1");
    const t = await tellSite(E.env, [], book([twice]));
    ok(t.ok && t.followed === 1 && !t.failed && E.orders[0].ledgerKey === key(140) && !E.orders[0].rid,
      "K7: " + asked + " whose own approved amendment names its row's rid follows that row, its row restated twice: " + J({ followed: t.followed, failed: t.failed, key: E.orders[0].ledgerKey }));
  }
  /* K8 (part 2b): the shared-group follow is gone. Two orders of 1 unit for RM 8, one account, product and day, neither stamped, both Accepts landed; the book holds their one row of 2 units for
     RM 16 (s219) and the key both name (s218) is cancelled. The pass used to move the pair onto s219 together; now neither moves, nothing is sent (a key two live orders name is neither's row),
     and the Ledger check names both orders by their row's end. A pair stamped with s219 is R6's (test/order-rid-follow.mjs): each reads s219 by its rid, so the dead key ends neither */
  {
    const W = world(); W.draft(ACK, A); W.draft(ACK_B, B);
    const dead = row({ rid: "s218", qty: 1, total: 8, cash: 8, deliveredQty: 1, cancelled: true }), summed = row({ rid: "s219", qty: 2, total: 16, cash: 16, deliveredQty: 2 });
    const one = (over) => order(Object.assign({ qty: 1, total: 8, paid: 8, moved: 1, ledgerKey: key(8) }, over));
    const pair = () => [one({ queued: { ack: ACK, paid: 8, moved: 1 } }), one({ id: B, queued: { ack: ACK_B, paid: 8, moved: 1 } })];
    const E = envOf(W, pair(), "v1"), t = await tellSite(E.env, [], book([dead, summed]));
    ok(t.ok && !t.followed && !t.failed && !E.sent.length && E.orders.every((o) => o.ledgerKey === key(8)),
      "K8: two " + asked.replace("an order", "orders") + " sharing the one row the book holds as their sum are not moved onto it, and nothing is sent: " + J({ followed: t.followed, failed: t.failed, sent: E.sent.map((x) => [x.id, x.body]), keys: E.orders.map((o) => o.ledgerKey) }));
    const T = envOf(W, pair()), tie = await tieOut(T.env, book([dead, summed]), NOW);
    const named = [A, B].every((id) => tie.faults.some((f) => f.order === id && /its sale on the book is cancelled and the order is done/.test(J(f.what))));
    ok(tie.ok && !tie.clean && tie.faults.length === 2 && named && !tie.waiting.length,
      "K8: and the Ledger check names both, each by its row's end (its sale on the book is cancelled and the order is done): " + J([tie.clean, tie.faults, tie.waiting]));
  }
}
