/* test/hand-paid.mjs: HANDED OVER AND PAID, IN ONE TAP (his pick "Build 1 to 3" of the redundant steps review). An order whose goods go
 * out with their cash taken in the same moment was two taps on Salt Admin, Handed over then Paid: two rows under one order, the handover's drafted first,
 * so it said "an ADVANCE" of goods paid a minute later (74 of the 130 handovers he made), and two wakes to the customer. Now it is one entry, one row
 * and one wake. What is proved here, each check red under its own mutation (test/hand-paid.mutations.json), invented codes only (rule 2) but where the
 * Desk's road is driven over the frozen book, whose codes are codes and nothing else:
 *   H1  the Desk's handPaidTap books ONE Fulfilment carrying the cash and every unit left, with the handover's word, the desk's own (queued, counter),
 *       and the site hears both in one step
 *   H2  it refuses anything but exactly that: part of the units, another figure than what is owed, an order with nothing left to hand over, any unit
 *       handed over already, told or not, or out on its row (its entry adds units), a claim of theirs waiting, a payment of
 *       theirs not yet queued, nothing owed, a written-off, practice or older sale's order, a rejected step waiting, and a first handover that would
 *       move the row's day (each the two taps); the same tap after its row was rejected is that row offered again
 *   H3  the drafter reads it as settling the order, with no ADVANCE, where the handover alone says one; and it refuses a handover word outside the list
 *   H4  the fold books it as one step: the row's cash and units, delivered or collected, and the days it was paid and handed over; the word rides only
 *       a step that hands goods over
 *   H5  the Counter's order book decides it as three events (the handover, the cash, the mark of the goods), and refuses the same cases
 *   H6  the book writes them in one transaction under the request id, wakes them once (Order complete), leaves no move or pay owed to the reconcile,
 *       answers a retry again and writes nothing on a refusal
 *   H7  the Desk's road over the frozen book files his yes at the cash stage with the one entry, and posts the one step to the site; another figure
 *       records and posts nothing. H10 (the review's H1): a lost answer is sent again under the request id and the yes kept; a sure refusal voids it
 *       and says final; lost twice keeps it and says unsure, and Retry under the same id sends the kept step again, never a second yes. H11 (idea 6a): the step names the admin code that acted to the site, and a Retry sends it again under the code of the tap whose yes holds it
 *   H8  both gates know the road (Counter's owner route and the Desk's internal one), its request id and its two figures are required, and a practice
 *       order takes it in its fixture alone
 *   H9  Salt Admin offers it on the card where the Desk takes it, holds it ten seconds with its Undo, then posts /handpaid {rid, amount, qty} once and
 *       nothing else; a hold kept on the device is restored with its units; and a hold the Desk surely refuses is let go, one not confirmed kept */
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { webcrypto } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { handPaidTap, jobEntry } from "../engine/stages.mjs";
import { applyAmend, planBatch } from "../engine/apply.mjs";
import E from "../engine/position.mjs";
import { draftRow } from "../src/drafter.js";
import { decideDesk, decidePlace, orderWork } from "../stmt/orders.js";
import { orderBook } from "./orderbook-harness.mjs";
import { Store, ledger } from "./maker-order-controls.mjs";
import { richOwnerPage, byAct } from "./maker-act.mjs";
import desk from "../src/worker.js";
import counter from "../stmt/worker.js";
import { TEST_USER, FIX_VERSION, fixKey, exampleAccount } from "../stmt/testfix.js";
import { signIns } from "./signins-harness.mjs";
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify;
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
/* the one address Salt Admin opens for, read from where it is kept, as test/lot-received.mjs reads it */
const OWNER = /const OWNER_EMAIL = "([^"]+)"/.exec(readFileSync(new URL("../stmt/maker.js", import.meta.url), "utf8"))[1];

export async function run({ ok, pageWork }) {
  const at = new Date("2026-11-20T03:00:00.000Z");
  const base = (more = {}) => Object.assign({ id: "20261119030000-hp1", u: "1111-2222", code: "ZH1-AAA", product: "salt", status: "ready", mode: "collect", qty: 2, total: 200, delivery: 10,
    paid: 0, moved: 0, ledgerKey: "ZH1-AAA|2026-11-19|210", payments: [], history: [], at: "2026-11-19T03:00:00.000Z", queued: { ack: "2026-11-19T03:00:00.000Z", paid: 0, moved: 0 } }, more);
  const tap = (o, amount, qty) => handPaidTap(o, at, { amount, qty: qty === undefined ? o.qty : qty }, { room: null });

  /* H1 */
  const a = tap(base(), 210), e1 = a.entry || {}, p1 = e1.payload || {};
  ok(!a.error && a.queueIt === true && e1.status === "Payment" && p1.mode === "amend" && p1.kind === "Fulfilment" && p1.cash === 210 && p1.kg === 2 && p1.handover === "collected"
    && e1.counter === true && e1.orderId === "20261119030000-hp1" && e1.qty === 2 && p1.orderKey === "ZH1-AAA|2026-11-19|210"
    && J(a.site) === J({ handover: { units: 2, mode: "collect" }, cash: { amount: 210 } }) && a.shown.units === 2 && a.shown.amount === 210 && a.shown.cash === true,
    "H1: handed over and paid books one Fulfilment carrying 210 and the 2 units left, collected, the desk's own, and the site hears both in one step: " + J({ error: a.error, payload: p1, site: a.site, shown: a.shown }));
  const part = tap(base({ paid: 60, queued: { ack: "x", paid: 60, moved: 0 }, payments: [{ amount: 60, at: "2026-11-19T04:00:00.000Z", method: "transfer" }] }), 150), dv = tap(base({ mode: "deliver" }), 210);
  const withRid = handPaidTap(base(), at, { amount: 210, qty: 2 }, { room: null, rid: "hand-paid-request-0101" });
  ok(!part.error && part.entry.payload.kg === 2 && part.entry.payload.cash === 150 && J(part.site.handover) === J({ units: 2, mode: "collect" }) && !dv.error && dv.entry.payload.handover === "delivered"
    && !withRid.error && withRid.site.rid === "hand-paid-request-0101" && J(withRid.site.cash) === J({ amount: 210 }),
    "H1: on an order part paid with nothing handed over it carries every unit and what is still owed, a delivery says delivered, and the site hears it under Salt Admin's request id: "
      + J([part.error || part.entry.payload, dv.error || dv.entry.payload.handover, withRid.error || withRid.site]));

  /* H2 */
  const no = {
    part: tap(base(), 210, 1), less: tap(base(), 200), more: tap(base(), 220), none: tap(base(), 0),
    out: tap(base({ moved: 2, queued: { ack: "x", paid: 0, moved: 2 } }), 210), closed: tap(base({ closed: { qty: 2 } }), 210),
    onWay: tap(base({ moved: 1, queued: { ack: "x", paid: 0, moved: 0 } }), 210), told: tap(base({ moved: 0.5, queued: { ack: "x", paid: 0, moved: 0.5 } }), 210),
    lowered: tap(base({ moved: 0, queued: { ack: "x", paid: 0, moved: 0.5 } }), 210),
    written: tap(base({ writtenOff: true }), 210), practice: tap(base({ test: true }), 210), older: tap(base({ imported: true, rid: "s9001" }), 210),
    rowOut: handPaidTap(base(), at, { amount: 210, qty: 2 }, { room: () => ({ owes: 210, on: 0, left: 210, out: 1 }) }),
    rejCash: handPaidTap(base(), at, { amount: 210, qty: 2 }, { room: null, rej: { entry: { payload: { cash: 50, kg: 0 } } } }),
    rejMove: handPaidTap(base(), at, { amount: 210, qty: 2 }, { room: null, rejMove: { entry: { payload: {} } } }),
    claim: tap(base({ claimed: 10, payments: [{ claim: "waiting", amount: 10, at: "2026-11-19T04:00:00.000Z" }] }), 210),
    theirs: tap(base({ paid: 50, payments: [{ amount: 50, at: "2026-11-19T04:00:00.000Z", method: "transfer" }] }), 160),
    owed: tap(base({ paid: 210, queued: { ack: "x", paid: 210, moved: 0 } }), 1),
    redate: tap(base({ wantBy: "2026-11-25", history: [{ at: "2026-11-19T03:00:00.000Z", status: "acknowledged", by: "desk" }] }), 210)
  };
  ok(/the whole order/.test(no.part.error || "") && /210\.00 owed, no other figure/.test(no.less.error || "") && /no other figure/.test(no.more.error || "") && /how much cash/.test(no.none.error || "")
    && /every unit is handed over already/.test(no.out.error || "") && /every unit is handed over already/.test(no.closed.error || "")
    && /part of this order is handed over already/.test(no.onWay.error || "") && /part of this order is handed over already/.test(no.told.error || "")
    && /part of this order is handed over already/.test(no.lowered.error || "")
    && /written off/.test(no.written.error || "") && /practice order/.test(no.practice.error || "") && /older sale's order/.test(no.older.error || "")
    && /already shows 1 unit handed over/.test(no.rowOut.error || "") && /rejected cash payment waits/.test(no.rejCash.error || "") && /rejected handover waits/.test(no.rejMove.error || "")
    && /waits on this order/.test(no.claim.error || "") && /still waiting for its row/.test(no.theirs.error || "")
    && /nothing is owed/.test(no.owed.error || "") && no.redate.code === "redate" && /moves its row to 2026-11-20/.test(no.redate.error || "")
    && Object.values(no).every((x) => !x.entry),
    "H2: part of the units, another figure, nothing left to hand over, any unit out already (untold, told or on the row), a written-off, practice or older order, a rejected step, a claim waiting, their payment unqueued, nothing owed and a redate are each refused: "
      + J(Object.fromEntries(Object.entries(no).map(([k, v]) => [k, v.error]))));
  const againTap = handPaidTap(base({ moved: 2, paid: 210, queued: { ack: "x", paid: 210, moved: 2 } }), at, { amount: 210, qty: 2 }, { room: null, rej: { entry: { payload: { cash: 210, kg: 2 } } } });
  ok(againTap.again === "cash" && !againTap.entry,
    "H2: the same tap again after he rejected its row is that row offered again, never a second: " + J(againTap));

  /* H3 */
  const book = { sales: [{ rid: "s9101", customer: "ZH1-AAA", date: "2026-11-19", qty: 2, total: 200, delivery: 10, cash: 0, deliveredQty: 0, product: "salt" }],
    state: { OPEN: { byKey: {} }, roster: ["ZH1-AAA"] }, pricing: {} };
  const both = draftRow(Object.assign({}, a.entry, { payload: Object.assign({}, a.entry.payload, { rid: "s9101" }) }), book);
  const alone = draftRow(Object.assign(jobEntry("move", base({ moved: 2 }), "ZH1-AAA", 0, at), {}), book);
  const flagsOf = (d) => (d && d.flags) || [];
  const bad = draftRow(Object.assign({}, a.entry, { payload: Object.assign({}, a.entry.payload, { rid: "s9101", handover: "posted" }) }), book);
  ok(!both.skip && both.amendKind === "Fulfilment" && flagsOf(both).some((f) => /SETTLES the order in full/.test(f)) && !flagsOf(both).some((f) => /ADVANCE/.test(f))
    && flagsOf(alone).some((f) => /ADVANCE/.test(f)) && /handover is delivered or collected, not posted/.test(bad.skip || ""),
    "H3: the drafter reads the one entry as settling the order with no ADVANCE, where the handover alone says one, and refuses a word outside the list: "
      + J({ both: both.skip || flagsOf(both), alone: alone.skip || flagsOf(alone), bad: bad.skip }));

  /* H4 */
  const FOLD = await import("../tools/fold.mjs"), { frozenBook } = await import("./frozen.mjs");
  const bk = frozenBook(); bk.roster.push("ZH1-AAA");
  bk.sales.push({ rid: "s9101", customer: "ZH1-AAA", date: "2031-01-02", qty: 2, total: 200, delivery: 10, cash: 0, deliveredQty: 0, product: "salt" });
  const staged = (payload) => ({ ok: true, count: 1, approved: [{ id: "2031-01-03T03:00:00.000Z", status: "approved", collection: "sales", amends: "s9101", amendKind: "Fulfilment",
    row: { cash: 0, qty: 2, total: 200, customer: "ZH1-AAA", date: "2031-01-02" },
    entry: Object.assign({}, a.entry, { payload: Object.assign({}, a.entry.payload, { rid: "s9101", date: "2031-01-03" }, payload) }) }] });
  const pl = planBatch(JSON.parse(J(bk)), staged({}), null, FOLD.planCtx), plc = planBatch(JSON.parse(J(bk)), staged({ kg: 0 }), null, FOLD.planCtx);
  const row = { customer: "ZH1-AAA", date: "2031-01-02", qty: 2, total: 200, delivery: 10, cash: 0, deliveredQty: 0, product: "salt" };
  applyAmend(row, pl.items[0] && pl.items[0].pay, "SELL", null);
  const cashOnly = { customer: "ZH1-AAA", date: "2031-01-02", qty: 2, total: 200, delivery: 10, cash: 0, deliveredQty: 0, product: "salt" };
  applyAmend(cashOnly, { date: "2031-01-03", kind: "Fulfilment", cash: 50, kg: 0, handover: "collected" }, "SELL", null);
  ok(pl.refused.length === 0 && pl.items[0].pay.handover === "collected" && pl.moves.length === 1 && pl.moves[0].kg === -2 && plc.items[0] && plc.items[0].pay.handover === undefined
    && row.cash === 210 && row.deliveredQty === 2 && row.handover === "collected" && row.deliveredOn === "2031-01-03" && row.paidOn === "2031-01-03"
    && cashOnly.handover === undefined,
    "H4: the fold books the one step: 210 and 2 units on the row, collected, handed over and paid that day; no word on a step that moves no goods: "
      + J({ refused: pl.refused, pay: pl.items[0] && pl.items[0].pay, cashOnly: plc.items[0] && plc.items[0].pay, row, cashOnlyRow: cashOnly.handover }));

  /* H5 */
  const body = { handover: { units: 2, mode: "collect" }, cash: { amount: 210 } }, iso = at.toISOString();
  const d1 = decideDesk(base(), body, iso);
  ok(d1.evs && d1.evs.length === 3 && J(d1.evs.map((x) => x.kind)) === J(["handover", "cash", "mark"]) && d1.evs[0].units === 2 && d1.evs[0].mode === "collect" && d1.evs[1].amount === 210
    && J(d1.evs[2].mark) === J({ moved: 2 }) && !d1.ev,
    "H5: the Counter decides handed over and paid as three events, the handover of every unit, the cash and the mark of the goods: " + J(d1));
  const dn = {
    part: decideDesk(base(), { handover: { units: 1 }, cash: { amount: 210 } }, iso), less: decideDesk(base(), { handover: { units: 2 }, cash: { amount: 200 } }, iso),
    claim: decideDesk(base({ payments: [{ claim: "waiting", amount: 10, at: iso }] }), body, iso), onWay: decideDesk(base({ moved: 1, queued: { moved: 0 } }), body, iso),
    told: decideDesk(base({ moved: 0.5, queued: { moved: 0.5 } }), body, iso), lowered: decideDesk(base({ moved: 0, queued: { moved: 0.5 } }), body, iso),
    out: decideDesk(base({ moved: 2, queued: { moved: 2 } }), body, iso), extra: decideDesk(base(), { handover: { units: 2, close: true }, cash: { amount: 210 } }, iso),
    placed: decideDesk(base({ status: "placed" }), body, iso)
  };
  ok(dn.part.status === 400 && dn.less.status === 409 && /exactly the 210\.00 owed/.test(dn.less.error || "") && dn.claim.status === 409 && dn.onWay.status === 409 && /part of this order is handed over already/.test(dn.onWay.error || "") && dn.told.status === 409 && /part of this order/.test(dn.told.error || "") && dn.lowered.status === 409 && /part of this order/.test(dn.lowered.error || "")
    && dn.out.status === 409 && dn.extra.status === 400 && dn.placed.status === 409 && Object.values(dn).every((x) => !x.evs && !x.ev),
    "H5: and refuses part of the units, another figure, a claim waiting, any unit out already (untold or told), nothing left, a field past the two and an order not agreed: "
      + J(Object.fromEntries(Object.entries(dn).map(([k, v]) => [k, [v.status, v.error]]))));

  /* H6 */
  {
    const env = {};
    const h = orderBook(env), u = "abcd-hpaa", when = new Date().toISOString();
    const order = decidePlace(u, { product: "salt", qty: 3, total: 285, unit: 95, mode: "collect", place: "", forFriend: false, week: "", digest: "hp", rid: "hand-paid-fixture-place-01" }, [], when, "hp").ev.order;
    order.id = "20261119030000-hp6";
    h.book.append(null, u, order.id, { kind: "place", at: when, order }, null);
    h.book.run("desk", { u, id: order.id, body: { status: "acknowledged", mode: "collect" } });
    h.book.run("desk", { u, id: order.id, body: { status: "ready", point: "Z9" }, pointAt: { lat: 3.14786, lng: 101.69369 } });
    const evs = () => h.db.prepare("SELECT COUNT(*) AS n FROM ev").get().n, before = evs();
    const refused = h.book.run("desk", { u, id: order.id, body: { handover: { units: 3, mode: "collect" }, cash: { amount: 280 }, rid: "hand-paid-request-0001" } });
    const afterNo = evs();
    const r = h.book.run("desk", { u, id: order.id, body: { handover: { units: 3, mode: "collect" }, cash: { amount: 285 }, rid: "hand-paid-request-0002" } });
    const o = h.book.order(u, order.id), afterYes = evs();
    const first = h.book.event("d:" + u + ":" + order.id + ":rid:hand-paid-request-0002");
    const again = h.book.run("desk", { u, id: order.id, body: { handover: { units: 3, mode: "collect" }, cash: { amount: 285 }, rid: "hand-paid-request-0002" } });
    ok(refused.ok === false && refused.status === 409 && afterNo === before && r.ok && afterYes === before + 3 && first && JSON.parse(first.body).kind === "handover" && !!JSON.parse(first.body).request
      && r.wake && r.wake.k === "complete" && o.moved === 3 && o.paid === 285 && o.queued.paid === 285 && o.queued.moved === 3 && !orderWork(o).includes("move") && !orderWork(o).includes("close")
      && again.ok && again.again === true && evs() === afterYes,
      "H6: the book writes the three in one step under the request id, wakes them once with Order complete, owes the reconcile nothing, answers a retry again and writes nothing on a refusal: "
        + J({ refused: [refused.status, refused.error], before, afterNo, afterYes, wake: r.wake, moved: o.moved, paid: o.paid, queued: o.queued, work: orderWork(o), again: again.again }));
  }

  /* H7: the Desk's road, over the frozen book in a D1 of its own */
  {
    const { readBook } = await import("../tools/book.mjs"), { buildSeed } = await import("../tools/d1.mjs");
    const NEW = await import("../src/orders.js");
    const src = await readBook(), L = JSON.parse(J(src.ledger));
    const seedSql = buildSeed({ v: src.version, stamped: L.stamped || null, ledger: L }).sql;
    const migSql = readdirSync(join(REPO, "migrations")).filter((x) => /^\d+_.*\.sql$/.test(x)).sort().map((f) => readFileSync(join(REPO, "migrations", f), "utf8"));
    const open = Object.values(L.OPEN.byKey).filter((r) => r.dir === "S").map((r) => L.sales.find((s) => s.rid === r.rid))
      .filter((r) => r && !r.cancelled && !r.trip && r.qty - (r.deliveredQty || 0) > 0.009 && (+r.total + (+r.delivery || 0)) - (+r.cash || 0) > 1);
    const r0 = open[0];
    ok(!!r0, "H7: the frozen book holds an open sale with goods and money still owed to drive the road over");
    if (r0) {
      const day = new Date(Date.parse((r0.date || "2026-12-01") + "T03:00:00.000Z") + 86400000);
      const o = { id: "20261219030000-hp7", u: "hp07-aaaa", code: r0.customer, status: "ready", product: r0.product || "salt", qty: r0.qty, total: r0.total, delivery: r0.delivery || 0,
        mode: "collect", forFriend: false, ledgerKey: E.ovKey(r0), moved: r0.deliveredQty || 0, paid: r0.cash || 0, claimed: 0, payments: [], at: r0.date + "T02:00:00.000Z",
        history: [], queued: { ack: r0.date + "T02:00:00.000Z", paid: r0.cash || 0, moved: r0.deliveredQty || 0 } };
      const due = +((+o.total + (+o.delivery || 0)) - (+o.paid || 0)).toFixed(2), left = +(o.qty - o.moved).toFixed(3);
      const db = new DatabaseSync(":memory:");
      for (const m of migSql) db.exec(m);
      db.exec(seedSql);
      const D1 = { batch(sts) { db.exec("BEGIN IMMEDIATE"); try { const out = sts.map((s) => s.run()); db.exec("COMMIT"); return out; } catch (e) { db.exec("ROLLBACK"); throw e; } },
        prepare(sql) { const st = db.prepare(sql);
          const mk = (args) => ({ async run() { return { meta: { changes: Number(st.run(...args).changes || 0) } }; }, async first() { const x = st.get(...args); return x === undefined ? null : x; }, async all() { return { results: st.all(...args) }; } });
          const self = mk([]); self.bind = (...args) => mk(args); return self; } };
      const posts = [], siteOrder = structuredClone(o), doneOrder = Object.assign(structuredClone(o), { id: "20261219030000-hp7d", status: "done" });
      /* the order book's one guard the Desk leans on: a request id it holds is answered again, never applied twice. mode: ok; lose (applied, its answer cut,
         once); down (not applied, no answer); refuse (a 409); throw (the relay drops the connection) */
      let mode = "ok";
      const seenRids = new Set();
      const reply = (x, status = 200) => new Response(J(x), { status, headers: { "content-type": "application/json" } });
      const site = async (url, init) => {
        const p = new URL(url).pathname, method = (init && init.method) || "GET";
        if (method === "GET" && p === "/desk/orders") return reply({ ok: true, orders: [siteOrder, doneOrder] });
        if (method === "GET" && p === "/desk/claims") return reply({ ok: true, claims: [] });
        if (method === "POST" && /^\/desk\/orders\//.test(p)) {
          const b = JSON.parse(init.body || "{}"); posts.push({ p, body: b, by: new Headers(init.headers || {}).get("X-Desk-Admin") });
          if (mode === "throw") throw new Error("fixture: the relay dropped the connection");
          if (b.rid && seenRids.has(b.rid)) return reply({ ok: true, order: Object.assign({}, siteOrder), again: true });
          if (mode === "queuedRefuse") db.prepare("UPDATE preapproval SET entry_at='queued-fixture' WHERE order_id=? AND status='waiting'").run(o.id);
          if (mode === "refuse" || mode === "queuedRefuse") return reply({ ok: false, error: "every unit is handed over already" }, 409);
          if (mode === "down") return reply({ ok: false, error: "fixture: the order book did not answer" }, 500);
          if (b.handover) siteOrder.moved = b.handover.units;
          if (b.cash) siteOrder.paid = +((+siteOrder.paid || 0) + b.cash.amount).toFixed(2);
          if (b.rid) seenRids.add(b.rid);
          if (mode === "lose") { mode = "ok"; return reply({ ok: false, error: "fixture: the answer was cut" }, 502); }
          return reply({ ok: true, order: Object.assign({}, siteOrder), push: null });
        }
        return reply({ ok: false, error: "unmocked" }, 404);
      };
      const queue = new Store(); await queue.put("stmt-users", J({ [o.u]: o.code }));
      const env = { SALT_LEDGER: D1, SALT_QUEUE: queue, STMT_SITE: { fetch: site }, STMT_DESK_KEY: "hand-paid-fixture-key" };
      const pres = () => db.prepare("SELECT stage,entry,shown,status FROM preapproval WHERE order_id=?").all(o.id);
      /* Discard hold reads a handed over and paid's own record as a cash's: its hold is a cash hold */
      const ins = db.prepare("INSERT INTO maker_request (id,operation,fingerprint,response,entry) VALUES (?,?,?,?,?)");
      ins.run("order:hand-paid-hold-request-01", "order-handpaid", "f", J({ ok: true }), null);
      ins.run("order:hand-paid-hold-request-02", "order-handed", "f", J({ ok: true }), null);
      const hp = await NEW.holdOrder(env, doneOrder.id, { rid: "hand-paid-hold-request-01" }), hd = await NEW.holdOrder(env, doneOrder.id, { rid: "hand-paid-hold-request-02" });
      ok(hp.ok && hp.stale === true && hp.recorded === true && hd.ok && hd.stale === true && hd.recorded === false,
        "H7: Discard hold on a closed order reads a handed over and paid's own record as recorded, as a cash's, and a handover's as none: " + J([hp, hd]));
      const wrong = await NEW.handPaidOrder(env, o.id, { amount: +(due - 1).toFixed(2), qty: o.qty }, "Counter Admin", day);
      const afterWrong = { posts: posts.length, pres: pres().length };
      const res = await NEW.handPaidOrder(env, o.id, { amount: due, qty: o.qty }, "Counter Admin", new Date(day.getTime() + 60000));   /* a minute on: a preapproval is named by its moment */
      const pre = pres()[0] || {}, ent = pre.entry ? JSON.parse(pre.entry) : {}, shown = pre.shown ? JSON.parse(pre.shown) : {};
      const flags = (shown.flags || []);
      ok(wrong.ok === false && wrong.status === 409 && afterWrong.posts === 0 && afterWrong.pres === 0
        && res.ok && res.preapproval && res.preapproval.stage === "cash" && pres().length === 1 && pre.stage === "cash" && ent.payload && ent.payload.kind === "Fulfilment" && ent.payload.cash === due
        && ent.payload.kg === left && ent.payload.handover === "collected" && ent.counter === true && flags.some((f) => /SETTLES the order in full/.test(f)) && !flags.some((f) => /ADVANCE/.test(f))
        && posts.length === 1 && J(posts[0].body.handover) === J({ units: o.qty, mode: "collect" }) && J(posts[0].body.cash) === J({ amount: due }),
        "H7: the Desk files his yes at the cash stage with the one entry (it settles, no ADVANCE) and posts the one step to the site; another figure records and posts nothing: "
          + J({ wrong: [wrong.status, wrong.error], afterWrong, res: res.error || res.preapproval, pre: { stage: pre.stage, payload: ent.payload, flags }, posts }));

      /* H10: the answer lost, never the step */
      let tick = 2;
      const rows = () => db.prepare("SELECT status,shown,entry_at FROM preapproval WHERE order_id=? ORDER BY id").all(o.id);
      const fresh = (m) => { Object.assign(siteOrder, structuredClone(o)); seenRids.clear(); db.prepare("DELETE FROM preapproval WHERE order_id=?").run(o.id); posts.length = 0; mode = m; };
      const tapH = (rid, more = {}) => NEW.handPaidOrder(env, o.id, Object.assign({ amount: due, qty: o.qty }, rid ? { rid } : {}, more), "Counter Admin", new Date(day.getTime() + 60000 * tick++));
      const R = (n) => "hand-paid-request-1" + String(n).padStart(3, "0");
      fresh("lose");
      const A = await tapH(R(1)), aRows = rows(), aShown = aRows[0] ? JSON.parse(aRows[0].shown) : {};
      ok(A.ok && posts.length === 2 && posts[0].body.rid === R(1) && J(posts[0].body) === J(posts[1].body) && aRows.length === 1 && aRows[0].status === "waiting"
        && aShown.rid === R(1) && aShown.site && aShown.site.cash.amount === due && siteOrder.moved === o.qty,
        "H10: an answer cut after the site applied the step is asked again under the request id, answered once, and his yes stands: "
          + J({ A: A.error || A.ok, posts: posts.map((x) => x.body), rows: aRows.map((x) => x.status), shown: aShown }));
      fresh("refuse");
      const B = await tapH(R(2)), bRows = rows();
      ok(!B.ok && B.status === 409 && B.code === "final" && posts.length === 1 && bRows.length === 1 && bRows[0].status === "void",
        "H10: a refusal from the site voids his yes, is not sent again and says it is final, for Salt Admin to let its hold go: " + J({ B, posts: posts.length, rows: bRows.map((x) => x.status) }));
      fresh("down");
      const C1 = await tapH(R(3)), c1Rows = rows();
      ok(!C1.ok && C1.status === 503 && C1.code === "unsure" && posts.length === 2 && c1Rows.length === 1 && c1Rows[0].status === "waiting",
        "H10: no answer twice keeps his yes and says it is not confirmed: " + J({ C1, posts: posts.length, rows: c1Rows.map((x) => x.status) }));
      mode = "ok";
      const C2 = await tapH(R(3)), c2Rows = rows();
      ok(C2.ok && C2.again === true && posts.length === 3 && J(posts[2].body) === J(posts[0].body) && c2Rows.length === 1 && c2Rows[0].status === "waiting" && siteOrder.moved === o.qty,
        "H10: Retry under the same request id sends the step his yes holds again, never a second yes: " + J({ C2: C2.error || C2.again, posts: posts.length, rows: c2Rows.map((x) => x.status) }));
      const C3 = await tapH(R(3), { amount: +(due - 1).toFixed(2) });
      ok(!C3.ok && C3.status === 409 && /different content/.test(C3.error || "") && C3.code === "named" && posts.length === 3,
        "H10: the same request id with another figure is refused with a code of its own (never final, so Salt Admin's hold stands) and sends nothing: " + J({ C3, posts: posts.length }));
      db.prepare("UPDATE preapproval SET entry_at='queued-fixture' WHERE order_id=?").run(o.id); seenRids.clear(); mode = "refuse";
      const H = await tapH(R(3)), hRows = rows();
      ok(!H.ok && H.code === "split" && hRows[0].status === "waiting",
        "H10: a yes already queued whose step the site now refuses is kept and named, never voided under a queued entry: " + J({ H, rows: hRows.map((x) => x.status) }));
      fresh("refuse");
      await tapH(R(4)); mode = "ok";
      const D = await tapH(R(4)), dRows = rows();
      ok(D.ok && !D.again && dRows.length === 1 && dRows[0].status === "waiting" && posts.length === 2 && siteOrder.moved === o.qty,
        "H10: a voided yes whose step the site then takes under its request id is put back to waiting, so it is booked: " + J({ D: D.error || D.ok, rows: dRows.map((x) => x.status), posts: posts.length }));
      /* a yes the tie-out retired, or one whose queued row was rejected, is never brought back, and nothing is sent */
      fresh("refuse");
      await tapH(R(7)); mode = "ok";
      db.prepare("UPDATE preapproval SET shown=json_set(shown,'$.retired','the book holds its cash already') WHERE order_id=?").run(o.id);
      const I = await tapH(R(7)), iRows = rows();
      ok(!I.ok && I.code === "split" && /book holds its cash already/.test(I.error || "") && iRows.length === 1 && iRows[0].status === "void" && posts.length === 1 && siteOrder.moved === o.moved,
        "H10: a yes the tie-out retired is never put back to waiting by a Retry, nothing is sent, and the tap says to look at the Desk: " + J({ I, rows: iRows.map((x) => x.status), posts: posts.length }));
      fresh("refuse");
      await tapH(R(8)); mode = "ok";
      db.prepare("UPDATE preapproval SET entry_at='rejected-fixture' WHERE order_id=?").run(o.id);
      const K = await tapH(R(8)), kRows = rows();
      ok(!K.ok && K.code === "split" && kRows.length === 1 && kRows[0].status === "void" && posts.length === 1,
        "H10: a voided yes whose row was queued (and rejected) is never put back to waiting by a Retry: " + J({ K, rows: kRows.map((x) => x.status), posts: posts.length }));
      fresh("refuse");
      await tapH(R(9)); mode = "ok"; siteOrder.moved = 0.5;
      const M = await tapH(R(9)), mRows = rows();
      ok(!M.ok && M.status === 409 && M.code === "final" && /part of this order is handed over already/.test(M.error || "") && mRows[0].status === "void" && posts.length === 1,
        "H10: a yes this tap voided is sent again only where the tap's checks still pass on the order as it stands (a unit out since: refused, nothing sent): " + J({ M, rows: mRows.map((x) => x.status), posts: posts.length }));
      /* L-A: deskPass queued the entry while the sure refusal was on its way: the yes is kept and named, never voided under a queued entry */
      fresh("queuedRefuse");
      const N = await tapH(R(10)), nRows = rows();
      ok(!N.ok && N.code === "split" && nRows.length === 1 && nRows[0].status === "waiting" && posts.length === 1,
        "H10: a first tap surely refused after its entry was queued keeps his yes and says split, never voiding it under the queued entry: " + J({ N, rows: nRows.map((x) => x.status), posts: posts.length }));
      fresh("throw");
      const E1 = await tapH(R(5)).catch((e) => ({ thrown: String((e && e.message) || e) })), eRows = rows();
      ok(!E1.ok && E1.code === "unsure" && posts.length === 2 && eRows.length === 1 && eRows[0].status === "waiting",
        "H10: a relay that drops the connection is asked again, then not confirmed, his yes kept: " + J({ E1, posts: posts.length, rows: eRows.map((x) => x.status) }));
      fresh("down");
      const G = await tapH(null), gRows = rows();
      ok(!G.ok && G.status === 500 && !G.code && posts.length === 1 && gRows[0].status === "void",
        "H10: without a request id nothing is sent again (the old road's rule): " + J({ G, posts: posts.length, rows: gRows.map((x) => x.status) }));
      fresh("ok");
      const key7 = "hand-paid-maker-test-capability-001", env7 = Object.assign({}, env, { COUNTER_MAKER_KEY: key7 });
      const viaRoute = await desk.fetch(new Request("https://desk.fixture.test/_internal/maker/orders/" + o.id + "/handpaid", { method: "POST",
        headers: { "X-Counter-Maker-Key": key7, "X-Counter-Maker-By": "AX9-ZZZ", "content-type": "application/json" }, body: J({ amount: due, qty: o.qty, rid: R(6) }) }), env7, { waitUntil: (x) => Promise.resolve(x).catch(() => {}) });
      const vr = await viaRoute.json().catch(() => ({}));
      /* idea 6a: the admin code Salt Admin names beside the key is the yes's tapped_by, where it was "Counter Admin" */
      const by7 = db.prepare("SELECT tapped_by FROM preapproval WHERE order_id=?").all(o.id).map((x) => x.tapped_by);
      ok(vr.ok === true && posts.length >= 1 && posts[0].body.rid === R(6) && rows().length === 1 && J(by7) === J(["AX9-ZZZ"]),
        "H10: the Desk's route carries Salt Admin's request id on to the site with the step, and files his yes under the code that acted: " + J({ vr: vr.error || vr.ok, posts: posts.map((x) => x.body), by7 }));
      /* H11 (idea 6a): the step names the code that acted to the site, and a Retry sends it again under the code of the tap whose yes holds it,
         whoever taps Retry (one tap, one code) */
      fresh("down");
      const tapBy = (rid, by) => NEW.handPaidOrder(env, o.id, { amount: due, qty: o.qty, rid }, by, new Date(day.getTime() + 60000 * tick++));
      const P1 = await tapBy(R(11), "AX9-ZZZ"), p1 = posts.map((x) => x.by);
      mode = "ok";
      const P2 = await tapBy(R(11), "Counter Admin"), p2 = posts.map((x) => x.by);
      const by11 = db.prepare("SELECT tapped_by FROM preapproval WHERE order_id=?").all(o.id).map((x) => x.tapped_by);
      ok(!P1.ok && P1.code === "unsure" && J(p1) === J(["AX9-ZZZ", "AX9-ZZZ"]) && P2.ok && P2.again === true && J(p2) === J(["AX9-ZZZ", "AX9-ZZZ", "AX9-ZZZ"])
        && J(by11) === J(["AX9-ZZZ"]),
        "H11: the step goes to the site under the code that acted, and a Retry after no answer sends it again under the code of the tap whose yes holds it, never the Retry's: "
          + J({ P1: P1.code || P1.ok, p1, P2: P2.error || P2.again, p2, by11 }));
    }
  }

  /* H8: both gates, the request id and the figures, and a practice order */
  {
    const store = new Store(), queue = new Store(), team = "hand-paid-fixture", audience = "hand-paid-audience", kid = "hand-paid-key";
    const signing = await webcrypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
    const publicKey = await webcrypto.subtle.exportKey("jwk", signing.publicKey);
    const env = { STMT: store, SIGNINS: signIns(store), ACCESS_TEAM: team, ACCESS_AUD: audience, STMT_MASTER: "hand-paid-local-master",
      STMT_DESK_KEY: "hand-paid-desk-test-capability-01", COUNTER_MAKER_KEY: "hand-paid-maker-test-capability-001" };
    const harness = orderBook(env); env.ORDERBOOK = harness.ns;
    const Lg = ledger();
    const deskEnv = { SALT_QUEUE: queue, SALT_LEDGER: Lg.db, COUNTER_MAKER_KEY: env.COUNTER_MAKER_KEY, STMT_DESK_KEY: env.STMT_DESK_KEY,
      STMT_SITE: { fetch: (url, init) => counter.fetch(new Request(url, init), env) } };
    env.DESK_MAKER = { fetch: (request) => desk.fetch(request, deskEnv, {}) };
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      if (String(url) === "https://" + team + ".cloudflareaccess.com/cdn-cgi/access/certs") return Response.json({ keys: [{ ...publicKey, kid }] });
      throw new Error("Unexpected hand-paid fixture request: " + url);
    };
    try {
      const header = Buffer.from(J({ alg: "RS256", kid })).toString("base64url");
      const claims = Buffer.from(J({ iss: "https://" + team + ".cloudflareaccess.com", aud: [audience], email: OWNER,
        exp: Math.floor(Date.now() / 1000) + 600 })).toString("base64url");
      const jwt = header + "." + claims + "." + Buffer.from(await webcrypto.subtle.sign("RSASSA-PKCS1-v1_5", signing.privateKey, new TextEncoder().encode(header + "." + claims))).toString("base64url");
      const owner = (path, b) => counter.fetch(new Request("https://counter.fixture.test" + path, { method: "POST", headers: { "cf-access-jwt-assertion": jwt, "content-type": "application/json" }, body: J(b) }), env);
      const deskDirect = (id, action, b) => desk.fetch(new Request("https://desk.fixture.test/_internal/maker/orders/" + id + "/" + action, {
        method: "POST", headers: { "X-Counter-Maker-Key": env.COUNTER_MAKER_KEY, "content-type": "application/json" }, body: J(b) }), deskEnv, {});
      const said = async (r) => ({ status: r.status, error: (await r.json().catch(() => ({}))).error || "" });
      const id = "20261119030000-hp8";
      const viaOwner = await said(await owner("/all/maker/orders/" + id + "/handpaid", { amount: 210, qty: 2 }));
      const noFig = await said(await deskDirect(id, "handpaid", { amount: 210, rid: "hand-paid-request-0008" }));
      const extra = await said(await deskDirect(id, "handpaid", { amount: 210, qty: 2, close: true, rid: "hand-paid-request-0009" }));
      ok(viaOwner.status === 400 && /immutable request id/.test(viaOwner.error) && noFig.status === 400 && /units handed over and the cash received/.test(noFig.error) && extra.status === 400,
        "H8: Salt Admin's handed over and paid passes the Counter's gate to the Desk's, which asks for its request id and its two figures and nothing else: " + J([viaOwner, noFig, extra]));
      /* whether the Desk surely refused it (final, redate), or could not confirm it (unsure, split), reaches Salt Admin; no other code does */
      const realDesk = env.DESK_MAKER;
      env.DESK_MAKER = { fetch: async (request) => new URL(request.url).pathname.endsWith("/handpaid")
        ? Response.json({ ok: false, error: "every unit is handed over already", code: JSON.parse(await request.clone().text()).rid === "hand-paid-request-0011" ? "final" : "vault" }, { status: 409 })
        : realDesk.fetch(request) };
      let fin, odd;
      try {
        const f1 = await owner("/all/maker/orders/" + id + "/handpaid", { amount: 210, qty: 2, rid: "hand-paid-request-0011" }); fin = { status: f1.status, ...(await f1.json().catch(() => ({}))) };
        const f2 = await owner("/all/maker/orders/" + id + "/handpaid", { amount: 210, qty: 2, rid: "hand-paid-request-0012" }); odd = { status: f2.status, ...(await f2.json().catch(() => ({}))) };
      } finally { env.DESK_MAKER = realDesk; }
      ok(fin.status === 409 && fin.code === "final" && odd.status === 409 && odd.code === undefined,
        "H8: the Counter carries a handed over and paid's own codes back to Salt Admin, and no other: " + J([fin, odd]));

      /* a practice order: the order book's own one step, in its fixture alone */
      const at8 = "2026-10-03T08:00:00.000Z", exId = "20261003080000-exhp1";
      const placed = decidePlace(TEST_USER, { product: "salt", qty: 3, total: 285, unit: 95, mode: "collect", place: "", forFriend: false, week: "", digest: "hp", rid: "hand-paid-fixture-ex-pad01" }, [], at8, "hp").ev.order;
      const exOrder = { ...placed, id: exId, status: "ready", point: "Z9", history: [{ at: at8, status: "placed", by: "customer" }, { at: at8, status: "acknowledged", by: "desk" }, { at: at8, status: "ready", by: "desk" }] };
      await store.put("u:" + TEST_USER, J({ test: true, wrap: { salt: "hand-paid-wrap" } }));
      await store.put(fixKey(TEST_USER), J({ v: FIX_VERSION, salt: "hand-paid-wrap", at: at8, env: { iv: "hand-paid-iv" }, claims: [], orders: [], makerBook: { sales: [] }, makerOrders: [exOrder] }));
      const realEvents = harness.db.prepare("SELECT COUNT(*) AS n FROM ev").get().n;
      const ex = await said(await owner("/all/maker/orders/" + exId + "/handpaid", { amount: 285, qty: 3, rid: "hand-paid-request-0010" }));
      const exNow = (await exampleAccount(env, TEST_USER)).orders.find((x) => x.id === exId);
      ok(ex.status === 200 && exNow && exNow.moved === 3 && exNow.paid === 285 && harness.db.prepare("SELECT COUNT(*) AS n FROM ev").get().n === realEvents,
        "H8: a practice order takes handed over and paid in its fixture alone, every unit out and 285.00 paid: " + J([ex, exNow && [exNow.moved, exNow.paid, exNow.status]]));
    } finally { globalThis.fetch = originalFetch; }
  }

  /* H9: Salt Admin */
  {
    const ob = { product: "salt", delivery: 0, paid: 0, moved: 0, msgs: [], payments: [], history: [], at: "2026-10-10T00:00:00.000Z", status: "ready", mode: "collect", point: "Z9" };
    const EXTRA = (u) => [
      { ...ob, u, id: "20261010000001-hpa", qty: 2, total: 200, queued: { ack: "x", paid: 0, moved: 0 } },
      { ...ob, u, id: "20261010000002-hpb", qty: 2, total: 200, moved: 1, queued: { ack: "x", paid: 0, moved: 0 } },
      { ...ob, u, id: "20261010000003-hpc", qty: 2, total: 200, wantBy: "2026-10-20", ledgerKey: "CX1-ZED|2026-10-01|200", queued: { ack: "x", paid: 0, moved: 0 } },
      { ...ob, u, id: "20261010000004-hpd", qty: 2, total: 200, payments: [{ claim: "waiting", amount: 50, at: "2026-10-10T03:00:00.000Z" }], queued: { ack: "x", paid: 0, moved: 0 } },
      { ...ob, u, id: "20261010000005-hpe", qty: 2, total: 200, paid: 200, queued: { ack: "x", paid: 200, moved: 0 } },
      { ...ob, u, id: "20261010000006-hpf", qty: 2, total: 200, delivery: 10, paid: 60, moved: 0.5, queued: { ack: "x", paid: 60, moved: 0.5 } },
      { ...ob, u, id: "20261010000008-hph", qty: 2, total: 200, moved: 2, queued: { ack: "x", paid: 0, moved: 2 } },
      { ...ob, u, id: "20261010000009-hpi", qty: 2, total: 200, delivery: 10, paid: 60, payments: [{ amount: 60, at: "2026-10-10T02:00:00.000Z", method: "transfer" }], queued: { ack: "x", paid: 60, moved: 0 } },
      { ...ob, u, id: "20261010000010-hpj", qty: 2, total: 200, queued: { ack: "x", paid: 0, moved: 0 } },
      { ...ob, u, id: "20261010000011-hpk", qty: 2, total: 200, queued: { ack: "x", paid: 0, moved: 0 } },
      { ...ob, u, id: "20261010000012-hpl", qty: 2, total: 200, queued: { ack: "x", paid: 0, moved: 0.5 } },
      { ...ob, u, id: "20261010000013-hpm", qty: 2, total: 200, queued: { ack: "x", paid: 0, moved: 0 } }
    ];
    const keptId = "20261010000007-hpg", keptRid = "ab".repeat(16);
    const kept = { v: 1, id: keptId, confirmed: false, beforePaid: 0, body: J({ rid: keptRid, amount: 200, qty: 2 }) };
    /* two plain cash holds kept on the device, one the Desk answers split, one it does not confirm */
    const cashIds = ["20261010000014-hpn", "20261010000015-hpo", "20261010000016-hpp"], cashKept = cashIds.map((id, i) => ["saltMakerCash:" + id, J({ v: 1, id, confirmed: false, beforePaid: 0, body: J({ rid: ["ef", "cd", "ab"][i].repeat(16), amount: 200, ...(i === 2 ? { due: 200 } : {}) }) })]);
    const p = await richOwnerPage({ pageWork, probe: true, retained: [["saltMakerCash:" + keptId, J(kept)], ...cashKept],
      review: (j) => ({ ...j, orders: (j.orders || []).concat(EXTRA((j.orders || [])[0].u), [keptId, ...cashIds].map((id) => ({ ...ob, u: (j.orders || [])[0].u, id, qty: 2, total: 200, queued: { ack: "x", paid: 0, moved: 0 } }))) }) });
    try {
      await p.work.quiet();
      const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); };
      const cardOf = (id) => [...d.querySelectorAll("#makerReview [data-maker-card]")].find((c) => c.getAttribute("data-maker-card") === id) || null;
      const open = async (id) => { for (const pt of ["open", "todo", "ended"]) { if (cardOf(id)) return cardOf(id); await click(byAct(d, "part.orders." + pt)); const r = byAct(d, "order.open", id); if (r) await click(r); } return cardOf(id); };
      const rowOn = (id) => { const c = cardOf(id); return c ? c.querySelector('[data-act="order.handpaid"]') : null; };
      const sentAny = (id) => p.posts.filter((x) => x.route.indexOf("/all/maker/orders/" + id + "/") === 0 && !/preview$/.test(x.route));
      await click(byAct(d, "nav.orders"));
      await click(byAct(d, "part.orders.open"));
      const shown = {};
      const labels = {};
      for (const o of EXTRA("x")) { await open(o.id); shown[o.id.slice(-3)] = !!rowOn(o.id); labels[o.id.slice(-3)] = t(rowOn(o.id)); }
      const label = labels.hpa, labelI = labels.hpi;
      ok(shown.hpa && !shown.hpb && !shown.hpc && !shown.hpd && !shown.hpe && !shown.hpf && !shown.hph && shown.hpi && !shown.hpl && label === "Handed over and paid, 200.00" && labelI === "Handed over and paid, 150.00"
        && !!(await open("20261010000001-hpa")).querySelector('[data-act="order.handed"]'),
        "H9: the card offers Handed over and paid with what is owed where the Desk takes it, beside Handed over, part paid included, and not with a unit out already (untold or told), a row it would redate, a claim waiting, nothing owed or nothing left to hand over: " + J([shown, label, labelI]));
      await open("20261010000001-hpa");
      const b9 = sentAny("20261010000001-hpa").length;
      await click(rowOn("20261010000001-hpa"));
      const card = cardOf("20261010000001-hpa"), held = t(card && card.querySelector("[data-maker-cash-status]")), undo = card && card.querySelector('[data-act="order.cash-undo"]');
      const shut = card && card.querySelector('[data-act="order.handed"]');
      const heldNothing = sentAny("20261010000001-hpa").length === b9;
      p.timers.filter((x) => x.ms === 10000 && !x.off).forEach((x) => { x.off = true; x.f(); });
      await p.work.quiet();
      const sent = sentAny("20261010000001-hpa");
      ok(/^Handed over and paid, 2 units and 200[.]00: it goes in /.test(held) && !!undo && !!shut && shut.disabled === true && heldNothing && sent.length === 1
        && sent[0].route === "/all/maker/orders/20261010000001-hpa/handpaid" && J(Object.keys(sent[0].body).sort()) === J(["amount", "qty", "rid"]) && sent[0].body.amount === 200 && sent[0].body.qty === 2
        && /^[0-9a-f]{32}$/.test(sent[0].body.rid),
        "H9: a tap holds every unit and 200.00 ten seconds with its Undo, the card shut, then posts /handpaid {rid, amount, qty} once and nothing else: " + J([held, !!undo, shut && shut.disabled, heldNothing, sent]));
      /* the order moved on under the drawn card (a unit out by another road): the tap refuses at once and holds nothing */
      await open("20261010000009-hpi");
      const stale = rowOn("20261010000009-hpi"), bF = sentAny("20261010000009-hpi").length;
      p.w.__owner("(function(o){ o.moved=0.5; o.queued={ack:'x',paid:60,moved:0.5}; })(makerData.orders.filter(function(o){ return o.id==='20261010000009-hpi'; })[0])");
      await click(stale);
      const cF = cardOf("20261010000009-hpi"), heldF = p.w.__owner("!!makerCashHeld['20261010000009-hpi']"), saidF = t(cF && cF.querySelector('[data-maker-say="20261010000009-hpi"]'));
      ok(!!stale && heldF === false && sentAny("20261010000009-hpi").length === bF && /cannot be handed over and paid in one now/.test(t(d.body)),
        "H9: a tap on a card the order has moved past (a unit out) refuses at once and holds nothing: " + J([!!stale, heldF, saidF]));
      /* the Desk surely refuses (code final): the hold goes, kept copy and all, and the card opens again; not confirmed keeps it */
      const fire = async () => { p.timers.filter((x) => x.ms === 10000 && !x.off).forEach((x) => { x.off = true; x.f(); }); await p.work.quiet(); };
      p.refuse["/all/maker/orders/20261010000010-hpj/handpaid"] = { error: "part of this order is handed over already: record the rest as Handed over, then Paid", code: "final" };
      await open("20261010000010-hpj"); await click(rowOn("20261010000010-hpj")); await fire();
      const cJ = cardOf("20261010000010-hpj"), heldJ = p.w.__owner("!!makerCashHeld['20261010000010-hpj']"), keptJ = p.w.localStorage.getItem("saltMakerCash:20261010000010-hpj");
      const saidJ = t(cJ && cJ.querySelector('[data-maker-say="20261010000010-hpj"]')), handJ = cJ && cJ.querySelector('[data-act="order.handed"]');
      ok(sentAny("20261010000010-hpj").length === 1 && heldJ === false && keptJ === null && /^Not recorded: .*Record Handed over, then Paid[.]$/.test(saidJ) && !/Try again/.test(saidJ) && !!handJ && handJ.disabled === false,
        "H9: a handed over and paid the Desk surely refuses lets its hold go, kept copy and all, says to record Handed over, then Paid, and opens the card again: " + J([heldJ, keptJ, saidJ, handJ && handJ.disabled]));
      p.refuse["/all/maker/orders/20261010000011-hpk/handpaid"] = { error: "the Counter did not answer, so this is not confirmed: tap Retry, which sends the same request and is never recorded twice", code: "unsure" };
      await open("20261010000011-hpk"); await click(rowOn("20261010000011-hpk")); await fire();
      const cK = cardOf("20261010000011-hpk"), heldK = p.w.__owner("!!makerCashHeld['20261010000011-hpk']"), keptK = p.w.localStorage.getItem("saltMakerCash:20261010000011-hpk");
      ok(heldK === true && keptK !== null && !!(cK && cK.querySelector('[data-act="order.cash-retry"]')) && /^Not confirmed[.] Tap Retry cash[.]/.test(t(cK && cK.querySelector("[data-maker-cash-status]"))),
        "H9: one not confirmed keeps its hold, its kept copy and its Retry: " + J([heldK, keptK !== null, t(cK && cK.querySelector("[data-maker-cash-status]"))]));
      /* split (every Retry would answer it again) lets the hold go and points at the Desk, never at a tap */
      p.refuse["/all/maker/orders/20261010000013-hpm/handpaid"] = { error: "the desk let this yes go (the book holds its cash already): look at the order on the Desk", code: "split" };
      await open("20261010000013-hpm"); await click(rowOn("20261010000013-hpm")); await fire();
      const cM = cardOf("20261010000013-hpm"), heldM = p.w.__owner("!!makerCashHeld['20261010000013-hpm']"), keptM = p.w.localStorage.getItem("saltMakerCash:20261010000013-hpm");
      const saidM = t(cM && cM.querySelector('[data-maker-say="20261010000013-hpm"]'));
      ok(heldM === false && keptM === null && /^Not settled: .*Look at it on the Desk[.]$/.test(saidM) && !/Record Handed over|Try again/.test(saidM) && !(cM && cM.querySelector('[data-act="order.cash-retry"]')),
        "H9: a split answer lets the hold go, kept copy and all, and says to look at the Desk, never to tap again: " + J([heldM, keptM, saidM]));
      const kc = await open(keptId), kheld = t(kc && kc.querySelector("[data-maker-cash-status]")), retry = kc && kc.querySelector('[data-act="order.cash-retry"]');
      const kq = p.w.__owner("makerCashHeld['" + keptId + "'] && makerCashHeld['" + keptId + "'].qty"), stuck = p.w.__owner("makerCashStorageError");
      ok(!!kc && !!retry && stuck === "" && kq === 2,
        "H9: a handed over and paid hold kept on this device is restored with its units and its Retry, never read as stuck: " + J([!!kc, kheld, !!retry, stuck, kq]));
      const cashSaid = [], reads = () => p.w.__owner("makerGen"); let g0 = 0;
      for (const [id, answer] of [[cashIds[0], { error: "the desk let this yes go (its row was rejected): look at the order on the Desk", code: "split" }],
        [cashIds[1], { error: "the Counter did not answer, so this is not confirmed: tap Retry, which sends the same request and is never recorded twice" }],
        [cashIds[2], { error: "what they owe moved since this cash was taken: nothing was recorded", code: "moved" }]]) {
        p.refuse["/all/maker/orders/" + id + "/cash"] = answer; g0 = reads();
        const c0 = await open(id); await click(c0 && c0.querySelector('[data-act="order.cash-retry"]'));
        const c = cardOf(id);
        cashSaid.push([sentAny(id).length, p.w.__owner("!!makerCashHeld['" + id + "']"), p.w.localStorage.getItem("saltMakerCash:" + id) !== null, t(c && c.querySelector('[data-maker-say="' + id + '"]')), t(c && c.querySelector("[data-maker-cash-status]")), !!(c && c.querySelector('[data-act="order.cash-retry"]'))]);
      }
      const [cs, cu, cm] = cashSaid, back = sentAny(cashIds[2])[0];
      ok(cs[0] === 1 && !cs[1] && !cs[2] && /^Not settled: .*Look at it on the Desk[.]/.test(cs[3]) && !cs[5] && cu[0] === 1 && cu[1] && cu[2] && cu[5]
        && cu[4] === "Not confirmed. Tap Retry cash. No answer came back. Tapping it again is safe: it is recorded once.",
        "H9: plain cash the Desk answers split lets its hold go, since no Retry can settle it; one not confirmed keeps its hold and says a tap again is safe: " + J(cashSaid));
      ok(cm[0] === 1 && back && J(back.body) === J({ rid: "ab".repeat(16), amount: 200, due: 200 }) && !cm[1] && !cm[2] && !cm[5] && reads() > g0
        && cm[3] === "Not recorded: what they owe changed since you took this 200.00. See if it is on the order already, and record it only if it is not.",
        "H9: plain cash kept with what he saw owed goes again as it was; answered that what they owe moved, its hold goes, the orders are read again and he is told to look first: " + J([cm, back, g0, reads()]));
      /* a tap refused as moved (fresh) reads the orders again before he taps anew; any other refusal does not */
      const said2 = [];
      for (const fresh of [true, false]) { p.refuse["/all/maker/orders/" + cashIds[2] + "/handed"] = { error: "the order's figures changed since that was sent, so it was not sent again: read it again", ...(fresh ? { fresh } : {}) };
        const g = reads(); p.w.__owner("makerAction('/all/maker/orders/" + cashIds[2] + "/handed',{qty:1},'x','" + cashIds[2] + "')"); await p.work.quiet(); said2.push([reads() > g, p.w.__owner("makerSaid['" + cashIds[2] + "']")]); }
      ok(J(said2) === J([[true, "Not sent again: the order changed since. Check its figures, then tap again if it still stands."], [false, "Not sent again: the order changed since. Check its figures, then tap again if it still stands."]]),
        "H9: a tap refused because the order moved reads the orders again and says so; another refusal reads nothing: " + J(said2));
      /* what a new hold sends: the figure owed as he saw it, left out beside a payment they say they sent */
      const mint = async (id, claimed) => {
        p.w.__owner("(function(o){ makerCashHold(Object.assign({},o,{id:'" + id + "',claimed:" + claimed + "}),50); })(makerData.orders.filter(function(o){ return o.id==='" + cashIds[2] + "'; })[0])");
        const b4 = sentAny(id).length; await fire(); return sentAny(id).slice(b4).map((x) => { const { rid, ...rest } = x.body; return [/^[0-9a-f]{32}$/.test(rid), rest]; });
      };
      const free = await mint("20261010000017-hpq", 0), beside = await mint("20261010000018-hpr", 60);
      ok(J(free) === J([[true, { amount: 50, due: 200 }]]) && J(beside) === J([[true, { amount: 50 }]]), "H9: a new hold on plain cash sends what he saw owed, and leaves it out beside a payment they say they sent: " + J([free, beside]));
    } catch (e) { ok(false, "hand-paid's page stopped on an error: " + (e && e.stack)); }
    finally { p.w.close(); }
  }
}
