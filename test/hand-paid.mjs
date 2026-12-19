/* test/hand-paid.mjs: HANDED OVER AND PAID, IN ONE TAP (19 Dec 2026, his pick "Build 1 to 3" of the redundant steps review, item 2). An order whose goods go
 * out with their cash taken in the same moment was two taps on Salt Admin, Handed over then Paid: two rows under one order, the handover's drafted first,
 * so it said "an ADVANCE" of goods paid a minute later (74 of the 130 handovers he made), and two wakes to the customer. Now it is one entry, one row
 * and one wake. What is proved here, each check red under its own mutation (test/hand-paid.mutations.json), invented codes only (rule 2) but where the
 * Desk's road is driven over the frozen book, whose codes are codes and nothing else:
 *   H1  the Desk's handPaidTap books ONE Fulfilment carrying the cash and every unit left, with the handover's word, the desk's own (queued, counter),
 *       and the site hears both in one step
 *   H2  it refuses anything but exactly that: part of the units, another figure than what is owed, an order with nothing left to hand over, a handover
 *       of his still on its way to the book, a claim of theirs waiting, a payment of theirs not yet queued, nothing owed, and a first handover that
 *       would move the row's day (each the two taps)
 *   H3  the drafter reads it as settling the order, with no ADVANCE, where the handover alone says one; and it refuses a handover word outside the list
 *   H4  the fold books it as one step: the row's cash and units, delivered or collected, and the days it was paid and handed over; the word rides only
 *       a step that hands goods over
 *   H5  the Counter's order book decides it as three events (the handover, the cash, the mark of the goods), and refuses the same cases
 *   H6  the book writes them in one transaction under the request id, wakes them once (Order complete), leaves no move or pay owed to the reconcile,
 *       answers a retry again and writes nothing on a refusal
 *   H7  the Desk's road over the frozen book files his yes at the cash stage with the one entry, and posts the one step to the site; another figure
 *       records and posts nothing
 *   H8  both gates know the road (Counter's owner route and the Desk's internal one), its request id and its two figures are required, and a practice
 *       order takes it in its fixture alone
 *   H9  Salt Admin offers it on the card where the Desk takes it, holds it ten seconds with its Undo, then posts /handpaid {rid, amount, qty} once and
 *       nothing else; and a hold kept on the device is restored with its units */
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
    "H1: handed over and paid books one Fulfilment carrying RM 210 and the 2 units left, collected, the desk's own, and the site hears both in one step: " + J({ error: a.error, payload: p1, site: a.site, shown: a.shown }));
  const part = tap(base({ moved: 0.5, queued: { ack: "x", paid: 50, moved: 0.5 }, paid: 50 }), 160), dv = tap(base({ mode: "deliver" }), 210);
  ok(!part.error && part.entry.payload.kg === 1.5 && part.entry.payload.cash === 160 && J(part.site.handover) === J({ units: 2, mode: "collect" }) && !dv.error && dv.entry.payload.handover === "delivered",
    "H1: on an order part handed over and part paid it carries what is left of both, the site's handover the whole size, and a delivery says delivered: " + J([part.error || part.entry.payload, dv.error || dv.entry.payload.handover]));

  /* H2 */
  const no = {
    part: tap(base(), 210, 1), less: tap(base(), 200), more: tap(base(), 220), none: tap(base(), 0),
    out: tap(base({ moved: 2, queued: { ack: "x", paid: 0, moved: 2 } }), 210), closed: tap(base({ closed: { qty: 2 } }), 210),
    onWay: tap(base({ moved: 1, queued: { ack: "x", paid: 0, moved: 0 } }), 210),
    claim: tap(base({ claimed: 10, payments: [{ claim: "waiting", amount: 10, at: "2026-11-19T04:00:00.000Z" }] }), 210),
    theirs: tap(base({ paid: 50, payments: [{ amount: 50, at: "2026-11-19T04:00:00.000Z", method: "transfer" }] }), 160),
    owed: tap(base({ paid: 210, queued: { ack: "x", paid: 210, moved: 0 } }), 1),
    redate: tap(base({ wantBy: "2026-11-25", history: [{ at: "2026-11-19T03:00:00.000Z", status: "acknowledged", by: "desk" }] }), 210)
  };
  ok(/the whole order/.test(no.part.error || "") && /RM 210\.00 owed, no other figure/.test(no.less.error || "") && /no other figure/.test(no.more.error || "") && /how much cash/.test(no.none.error || "")
    && /every unit is handed over already/.test(no.out.error || "") && /every unit is handed over already/.test(no.closed.error || "")
    && /still on its way to the book/.test(no.onWay.error || "") && /waits on this order/.test(no.claim.error || "") && /still waiting for its row/.test(no.theirs.error || "")
    && /nothing is owed/.test(no.owed.error || "") && no.redate.code === "redate" && /moves its row to 2026-11-20/.test(no.redate.error || "")
    && Object.values(no).every((x) => !x.entry),
    "H2: part of the units, another figure, nothing left to hand over, a handover on its way, a claim waiting, their payment unqueued, nothing owed and a redate are each refused: "
      + J(Object.fromEntries(Object.entries(no).map(([k, v]) => [k, v.error]))));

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
    "H4: the fold books the one step: RM 210 and 2 units on the row, collected, handed over and paid that day; no word on a step that moves no goods: "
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
    out: decideDesk(base({ moved: 2, queued: { moved: 2 } }), body, iso), extra: decideDesk(base(), { handover: { units: 2, close: true }, cash: { amount: 210 } }, iso),
    placed: decideDesk(base({ status: "placed" }), body, iso)
  };
  ok(dn.part.status === 400 && dn.less.status === 409 && /exactly the 210\.00 owed/.test(dn.less.error || "") && dn.claim.status === 409 && dn.onWay.status === 409 && /on its way to the book/.test(dn.onWay.error || "")
    && dn.out.status === 409 && dn.extra.status === 400 && dn.placed.status === 409 && Object.values(dn).every((x) => !x.evs && !x.ev),
    "H5: and refuses part of the units, another figure, a claim waiting, a handover on its way, nothing left, a field past the two and an order not agreed: "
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
      const reply = (x, status = 200) => new Response(J(x), { status, headers: { "content-type": "application/json" } });
      const site = async (url, init) => {
        const p = new URL(url).pathname, method = (init && init.method) || "GET";
        if (method === "GET" && p === "/desk/orders") return reply({ ok: true, orders: [siteOrder, doneOrder] });
        if (method === "GET" && p === "/desk/claims") return reply({ ok: true, claims: [] });
        if (method === "POST" && /^\/desk\/orders\//.test(p)) {
          const b = JSON.parse(init.body || "{}"); posts.push({ p, body: b });
          const next = Object.assign({}, siteOrder);
          if (b.handover) next.moved = b.handover.units;
          if (b.cash) next.paid = +((+siteOrder.paid || 0) + b.cash.amount).toFixed(2);
          return reply({ ok: true, order: next, push: null });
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
    }
  }

  /* H8: both gates, the request id and the figures, and a practice order */
  {
    const store = new Store(), queue = new Store(), team = "hand-paid-fixture", audience = "hand-paid-audience", kid = "hand-paid-key";
    const signing = await webcrypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
    const publicKey = await webcrypto.subtle.exportKey("jwk", signing.publicKey);
    const env = { STMT: store, ACCESS_TEAM: team, ACCESS_AUD: audience, STMT_MASTER: "hand-paid-local-master",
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
        "H8: a practice order takes handed over and paid in its fixture alone, every unit out and RM 285.00 paid: " + J([ex, exNow && [exNow.moved, exNow.paid, exNow.status]]));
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
      { ...ob, u, id: "20261010000008-hph", qty: 2, total: 200, moved: 2, queued: { ack: "x", paid: 0, moved: 2 } }
    ];
    const keptId = "20261010000007-hpg", keptRid = "ab".repeat(16);
    const kept = { v: 1, id: keptId, confirmed: false, beforePaid: 0, body: J({ rid: keptRid, amount: 200, qty: 2 }) };
    const p = await richOwnerPage({ pageWork, probe: true, retained: [["saltMakerCash:" + keptId, J(kept)]],
      review: (j) => ({ ...j, orders: (j.orders || []).concat(EXTRA((j.orders || [])[0].u), [{ ...ob, u: (j.orders || [])[0].u, id: keptId, qty: 2, total: 200, queued: { ack: "x", paid: 0, moved: 0 } }]) }) });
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
      const label = labels.hpa, labelF = labels.hpf;
      ok(shown.hpa && !shown.hpb && !shown.hpc && !shown.hpd && !shown.hpe && shown.hpf && !shown.hph && label === "Handed over and paid, RM 200.00" && labelF === "Handed over and paid, RM 150.00"
        && !!(await open("20261010000001-hpa")).querySelector('[data-act="order.handed"]'),
        "H9: the card offers Handed over and paid with what is owed where the Desk takes it, beside Handed over, and not with a handover on its way, a row it would redate, a claim waiting, nothing owed or nothing left to hand over: " + J([shown, label, labelF]));
      await open("20261010000001-hpa");
      const b9 = sentAny("20261010000001-hpa").length;
      await click(rowOn("20261010000001-hpa"));
      const card = cardOf("20261010000001-hpa"), held = t(card && card.querySelector("[data-maker-cash-status]")), undo = card && card.querySelector('[data-act="order.cash-undo"]');
      const shut = card && card.querySelector('[data-act="order.handed"]');
      const heldNothing = sentAny("20261010000001-hpa").length === b9;
      p.timers.filter((x) => x.ms === 10000 && !x.off).forEach((x) => { x.off = true; x.f(); });
      await p.work.quiet();
      const sent = sentAny("20261010000001-hpa");
      ok(/^Handed over and paid, 2 units and RM 200[.]00: it goes in /.test(held) && !!undo && !!shut && shut.disabled === true && heldNothing && sent.length === 1
        && sent[0].route === "/all/maker/orders/20261010000001-hpa/handpaid" && J(Object.keys(sent[0].body).sort()) === J(["amount", "qty", "rid"]) && sent[0].body.amount === 200 && sent[0].body.qty === 2
        && /^[0-9a-f]{32}$/.test(sent[0].body.rid),
        "H9: a tap holds every unit and RM 200.00 ten seconds with its Undo, the card shut, then posts /handpaid {rid, amount, qty} once and nothing else: " + J([held, !!undo, shut && shut.disabled, heldNothing, sent]));
      /* the order moved on under the drawn card (every unit out by another road): the tap refuses at once and holds nothing */
      await open("20261010000006-hpf");
      const stale = rowOn("20261010000006-hpf"), bF = sentAny("20261010000006-hpf").length;
      p.w.__owner("(function(o){ o.moved=2; o.queued={ack:'x',paid:60,moved:2}; })(makerData.orders.filter(function(o){ return o.id==='20261010000006-hpf'; })[0])");
      await click(stale);
      const cF = cardOf("20261010000006-hpf"), heldF = p.w.__owner("!!makerCashHeld['20261010000006-hpf']"), saidF = t(cF && cF.querySelector('[data-maker-say="20261010000006-hpf"]'));
      ok(!!stale && heldF === false && sentAny("20261010000006-hpf").length === bF && /cannot be handed over and paid in one now/.test(t(d.body)),
        "H9: a tap on a card the order has moved past (every unit out) refuses at once and holds nothing: " + J([!!stale, heldF, saidF]));
      const kc = await open(keptId), kheld = t(kc && kc.querySelector("[data-maker-cash-status]")), retry = kc && kc.querySelector('[data-act="order.cash-retry"]');
      const kq = p.w.__owner("makerCashHeld['" + keptId + "'] && makerCashHeld['" + keptId + "'].qty"), stuck = p.w.__owner("makerCashStorageError");
      ok(!!kc && !!retry && stuck === "" && kq === 2,
        "H9: a handed over and paid hold kept on this device is restored with its units and its Retry, never read as stuck: " + J([!!kc, kheld, !!retry, stuck, kq]));
    } catch (e) { ok(false, "hand-paid's page stopped on an error: " + (e && e.stack)); }
    finally { p.w.close(); }
  }
}
