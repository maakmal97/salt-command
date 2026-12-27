/* test/change-hold.mjs: AN ORDER'S CHANGE IS NOT HELD FOR THE EXPORT. His change of an order's figures, tapped a moment after its Accept, must not wait in
 * the minute's pass until the derived OPEN document lists the order's row, which with the Book as the source is only after the chain's
 * export (2 to 5 minutes), every later change of that order being refused meanwhile: "An earlier change to this order is still being drafted".
 *   H1  the desk pass queues a waiting change whose row the Book's sales hold though OPEN does not list it
 *   H2  a change whose row is on neither still waits, queued nothing
 *   H3  a cancelled sale under the key is no row: the change still waits
 *   H4  a closed hand-typed twin under the key, no rid on the entry, is no row of the order's: the change still waits
 *   H5  the order's own row by its rid counts, settled or not
 * Every assertion is red under its own mutation (test/change-hold.mutations.json). */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import POSITION_ENGINE from "../engine/position.mjs";
import { Store } from "./maker-order-controls.mjs";

const REPO = join(import.meta.dirname, "..");

export async function run({ ok }) {
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import("node:sqlite")); } catch (e) { /* older runtime */ }
  if (!DatabaseSync) { ok(false, "H0: node:sqlite is needed for the desk pass's own D1"); return; }
  const D = await import("../src/orders.js"), S = await import("../engine/stages.mjs");
  const DAY = "2026-12-02", CODE = "ZZ1-AAA";
  const row = { customer: CODE, date: DAY, qty: 0.5, total: 70, delivery: 0, cash: 0, deliveredQty: 0, road: "site", rid: "s901" };
  const key = POSITION_ENGINE.ovKey(row);
  const order = { id: "20261202104758-zzzzzz", u: "u1", code: CODE, qty: 0.5, total: 70, delivery: 0, paid: 0, moved: 0, ledgerKey: key, status: "ready", mode: "collect" };

  const pass = async (sales, rid) => {
    const db = new DatabaseSync(":memory:");
    for (const f of readdirSync(join(REPO, "migrations")).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(join(REPO, "migrations", f), "utf8"));
    const D1 = { prepare(sql) { const st = db.prepare(sql);
      const mk = (a) => ({ run() { const r = st.run(...a); return { meta: { changes: Number(r.changes || 0) } }; },
        first() { const r = st.get(...a); return r === undefined ? null : r; }, all() { return { results: st.all(...a) }; } });
      const self = mk([]); self.bind = (...a) => mk(a); return self; } };
    const at = new Date("2026-12-02T10:48:26.109Z");
    const entry = S.amendEntry(order, CODE, { qty: 0.5, total: 74, delivery: 0 }, { qty: 0.5, total: 70, delivery: 0 }, at);
    entry.orderId = order.id;
    entry.payload.rid = rid || null;
    const id = order.id + "|amend|" + at.toISOString();
    db.prepare("INSERT INTO preapproval (id,order_id,u,stage,hash,shown,entry,status,tapped_by,at) VALUES (?,?,?,?,?,?,?,'waiting',?,?)")
      .run(id, order.id, "u1", "amend", "h", "{}", JSON.stringify(entry), "owner", at.toISOString());
    /* the live shape: the Book's sales as the tap booked them, OPEN derived before the Accept and not refreshed since */
    const book = { sales, purchases: [], state: { OPEN: { byKey: {} } }, version: "book@957" };
    const env = { SALT_LEDGER: D1, SALT_QUEUE: new Store() };
    const r = await D.deskPass(env, new Date("2026-12-02T10:49:00Z"), async () => book);
    const p = db.prepare("SELECT entry_at FROM preapproval WHERE id=?").get(id);
    return { queued: r.queued, entryAt: p && p.entry_at };
  };

  const h1 = await pass([row]);
  ok(h1.queued === 1 && h1.entryAt === "2026-12-02T10:48:26.109Z",
    "H1: a change whose row the Book's sales hold is queued in the minute, though OPEN does not list the row yet: " + JSON.stringify(h1));
  const h2 = await pass([]);
  ok(h2.queued === 0 && h2.entryAt === null, "H2: a change whose row is on neither the sales nor OPEN still waits: " + JSON.stringify(h2));
  const h3 = await pass([Object.assign({}, row, { cancelled: true })]), h3r = await pass([Object.assign({}, row, { cancelled: true })], "s901");
  ok(h3.queued === 0 && h3.entryAt === null && h3r.queued === 0 && h3r.entryAt === null,
    "H3: a cancelled sale under the key is no row, even the order's own by its rid, so the change still waits: " + JSON.stringify([h3, h3r]));
  const closed = Object.assign({}, row, { rid: "s777", road: undefined, cash: 70, deliveredQty: 0.5, paidOn: DAY, deliveredOn: DAY });
  const h4 = await pass([closed]);
  ok(h4.queued === 0 && h4.entryAt === null, "H4: a closed hand-typed twin under the key is not the order's row, so the change still waits: " + JSON.stringify(h4));
  const h5 = await pass([Object.assign({}, closed, { rid: "s901" })], "s901");
  ok(h5.queued === 1 && h5.entryAt !== null, "H5: the order's own row by its rid counts, settled or not: " + JSON.stringify(h5));
}
