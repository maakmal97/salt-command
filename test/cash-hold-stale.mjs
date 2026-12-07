/* test/cash-hold-stale.mjs: A27 (his answer of 06 Dec 2026, docs/plan-combined.body.html row 1b): A STALE CASH HOLD IS DISCARDED, A LIVE ONE REFUSED.
   Salt Admin keeps a cash tap whose answer it did not hear on the one device that sent it (saltMakerCash:<id>), and that hold shuts the order's card and the
   device's Orders poll. The Desk now says whether a hold is stale (engine/stages.mjs holdStale, src/orders.js holdOrder, POST /_internal/maker/orders/<id>/hold
   {rid}): only once the order is done, cancelled or written off and no money is on its way to it by any road. Read only: nothing is written or booked.
   H1 the rule, pure: stale for done, cancelled and written off with nothing on its way, recorded where the hold's own request holds an answer; refused for
      each of five causes (the order open, money on its way to its row, a claim of theirs waiting, a yes of his live at pay or cash, the hold's own request
      mid-record) and with no book read; a declined order's hold stands; the room is read by the order's key and its row's rid.
   H2 through the Desk (both Workers wired as live, the migrated schema on node:sqlite): an open order answers 409; a written-off one stale; a done one with a
      pending cash draft 409, with a live yes 409, with its cash request mid-record 409, and stale and recorded once that request holds its answer; a store
      that will not answer is 503, never stale. Every answer leaves draft, preapproval, maker_request, the site's orders and the Desk's store as they were.
   H3 the bridge takes hold and no other new word, on the Counter and on the Desk, and the Desk takes only the request id with it; a practice order is
      answered on the Counter in the Desk's words, no Desk route called, recorded where its cash landed under that id.
   Every code, username and order id is invented (rule 2). Mutations: test/cash-hold-stale.mutations.json. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const J = JSON.stringify;
const OPEN = "the order is still open, so its cash hold stands", ONWAY = "money is on its way to this order, so its cash hold stands";
const RECORDING = "the cash is still being recorded: try again in a minute", UNREAD = "the book could not be read, so the cash hold stands: try again in a minute";

export async function run({ ok, skip }) {
  const ST = await import("../engine/stages.mjs");
  const REPO = join(import.meta.dirname, "..");

  /* ---- H1. THE RULE, PURE. A fake room answers what is on its way to the row (null: no row on the book), and records how it was asked ---- */
  const base = { id: "20261207090000-hs0", u: "hold-ab01", code: "CH1-ZED", product: "salt", status: "done", qty: 2, total: 100, delivery: 0, paid: 100, moved: 2,
    payments: [], claimed: 0, ledgerKey: "CH1-ZED|2026-12-01|100", rid: "s9801" };
  const asked = [];
  const roomOf = (on) => (key, own) => { asked.push([key, own]); return on === null ? null : { owes: 100, on, left: Math.max(0, 100 - on) }; };
  const hold = (patch, ctx) => ST.holdStale(Object.assign({}, base, patch), Object.assign({ room: roomOf(0), live: false, request: null }, ctx || {}));
  const WO = "2026-12-06T08:00:00.000Z";
  const stale = [hold({}), hold({ status: "cancelled", moved: 0 }), hold({ status: "ready", writtenOff: WO }), hold({ status: "acknowledged", writtenOff: WO, moved: 0 }),
    hold({}, { room: roomOf(null) }), hold({}, { request: { operation: "order-cash", response: J({ ok: true }) } })];
  ok(stale.slice(0, 5).every((v) => J(v) === J({ stale: true, recorded: false })) && J(stale[5]) === J({ stale: true, recorded: true }),
    "H1 a hold is stale for a done, a cancelled and a written-off order with nothing on its way (a row not on the book reading as nought), and recorded where its own request holds an answer: " + J(stale));
  const opens = ["placed", "acknowledged", "ready", "declined"].map((status) => hold({ status, moved: 0 }));
  ok(opens.every((v) => v.status === 409 && v.code === "open" && v.error === OPEN && !v.stale),
    "H1 an open order's hold is not stale: placed, agreed, ready and declined (not closed by his rule) are each refused 409 with the open words: " + J(opens));
  const onRow = hold({}, { room: roomOf(12.5) });
  ok(onRow.status === 409 && onRow.code === "onWay" && onRow.error === ONWAY,
    "H1 money on its way to the order's row refuses the hold, 409: " + J(onRow));
  const claimed = hold({ payments: [{ at: "2026-12-06T09:00:00.000Z", amount: 20, claim: "waiting" }], claimed: 20 });
  ok(claimed.status === 409 && claimed.code === "onWay" && claimed.error === ONWAY,
    "H1 a claim of theirs waiting on the order refuses the hold, 409: " + J(claimed));
  const live = hold({}, { live: true });
  ok(live.status === 409 && live.code === "onWay" && live.error === ONWAY,
    "H1 a yes of his live at pay or cash refuses the hold, 409: " + J(live));
  const mid = hold({}, { request: { operation: "order-cash", response: null } });
  ok(mid.status === 409 && mid.code === "recording" && mid.error === RECORDING,
    "H1 the hold's own request still being recorded refuses the hold, 409: " + J(mid));
  const unread = hold({}, { room: null });
  ok(unread.status === 503 && unread.code === "unread" && unread.error === UNREAD,
    "H1 with no book read the hold is refused 503, never stale: " + J(unread));
  asked.length = 0;
  hold({}); hold({ rid: undefined, ledgerKey: "CH1-ZED|2026-12-02|100" });
  ok(J(asked) === J([["CH1-ZED|2026-12-01|100", { at: "", payload: { rid: "s9801" } }], ["CH1-ZED|2026-12-02|100", null]]),
    "H1 the room is read by the order's key and its row's rid, the rid's row first, as Cash received reads it: " + J(asked));

  /* ---- H2 AND H3, THROUGH BOTH WORKERS: the Counter and its order book, the maker bridge and the Desk, the Desk's D1 the migrated schema on node:sqlite ---- */
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import("node:sqlite")); } catch (e) { /* older runtime */ }
  if (!DatabaseSync) { if (skip) skip("node:sqlite is unavailable here, so the hold was not driven through the Workers"); return; }
  const O = await import("../stmt/orders.js");
  const { surface } = await import("./test-surface-harness.mjs");
  const s = await surface();
  try {
    const db = new DatabaseSync(":memory:");
    for (const f of readdirSync(join(REPO, "migrations")).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(join(REPO, "migrations", f), "utf8"));
    /* the Desk's D1: every statement the Desk runs is kept, and the store can be made to fail its book read */
    const said = [];
    let down = false;
    s.deskEnv.SALT_LEDGER = { prepare(sql) {
      const st = db.prepare(sql);
      const mk = (a) => ({
        async run() { said.push(sql); const r = st.run(...a); return { meta: { changes: Number(r.changes || 0) } }; },
        async first() { said.push(sql); if (down && /FROM entry/.test(sql)) throw new Error("fixture: the store will not answer"); const r = st.get(...a); return r === undefined ? null : r; },
        async all() { said.push(sql); if (down && /FROM entry/.test(sql)) throw new Error("fixture: the store will not answer"); return { results: st.all(...a) }; } });
      const self = mk([]); self.bind = (...a) => mk(a); return self;
    } };
    const U = "hold-ab01", CODE = "CH1-ZED", at = new Date(Date.now() - 3600e3).toISOString(), digest = "hold-list";
    await s.queue.put("stmt-users", J({ [U]: CODE }));
    db.prepare("INSERT INTO snapshot (one,v,stamped) VALUES (1,'v900',NULL)").run();
    db.prepare("INSERT INTO state (key,doc) VALUES ('roster',?)").run(J([CODE]));
    let seq = 0, n = 0;
    const row = (rid, date, patch) => db.prepare("INSERT INTO entry (collection,seq,hash,doc) VALUES ('sales',?,?,?)")
      .run(seq++, "h" + seq, J(Object.assign({ rid, customer: CODE, product: "salt", date, qty: 2, total: 100, cash: 0, deliveredQty: 0 }, patch || {})));
    /* an order of theirs on the order book, moved by the Desk's own steps, its row named by key and rid as the reconcile marks it */
    const IDS = ["20261207090001-hs1", "20261207090002-hs2", "20261207090003-hs3", "20261207090004-hs4", "20261207090005-hs5", "20261207090006-hs6", "20261207090007-hs7"];
    const make = (steps, mark) => {
      const order = O.decidePlace(U, { product: "salt", qty: 2, total: 100, unit: 50, mode: "collect", place: "", forFriend: false, week: "", digest,
        rid: "hold-place-" + (++n) + "-padding-pad" }, [], at, digest).ev.order;
      order.id = IDS[n - 1];
      s.harness.book.append(null, U, order.id, { kind: "place", at, order }, null);
      for (const body of steps.slice(0, 1)) s.harness.book.run("desk", { u: U, id: order.id, body });
      if (mark) s.harness.book.append(null, U, order.id, { kind: "mark", at, mark }, s.harness.book.order(U, order.id));
      for (const body of steps.slice(1)) s.harness.book.run("desk", { u: U, id: order.id, body });
      return order.id;
    };
    const ACK = { status: "acknowledged", mode: "deliver", delivery: 0 }, READY = { status: "ready", maker: true };   /* a delivery is ready with no point named */
    const keyOf = (d) => CODE + "|" + d + "|100";
    row("s9801", "2026-12-01"); row("s9802", "2026-12-02", { defaulted: true }); row("s9803", "2026-12-03", { cash: 0, deliveredQty: 2 });
    row("s9804", "2026-12-04", { cash: 100, deliveredQty: 2 }); row("s9805", "2026-12-05", { cash: 100, deliveredQty: 2 }); row("s9806", "2026-12-06", { cash: 100, deliveredQty: 2 });
    row("s9807", "2026-12-07", { cash: 100, deliveredQty: 2 });
    const idOpen = make([ACK, READY], { ledgerKey: keyOf("2026-12-01"), rid: "s9801" });
    const idOff = make([ACK, READY, { bookEnd: "writtenOff" }], { ledgerKey: keyOf("2026-12-02"), rid: "s9802" });
    const DONE = [ACK, READY, { cash: { amount: 100 } }, { handover: { units: 2, mode: "deliver" } }];
    const idDraft = make(DONE, { ledgerKey: keyOf("2026-12-03"), rid: "s9803" });
    const idLive = make(DONE, { ledgerKey: keyOf("2026-12-04"), rid: "s9804" });
    const idMid = make(DONE, { ledgerKey: keyOf("2026-12-05"), rid: "s9805" });
    const idRec = make(DONE, { ledgerKey: keyOf("2026-12-06"), rid: "s9806" });
    const idCan = make([ACK, { status: "cancelled", maker: true }], null);
    const states = [idOpen, idOff, idDraft, idLive, idMid, idRec, idCan].map((id) => { const o = s.harness.book.order(U, id) || {}; return [o.status, !!o.writtenOff, o.paid, o.moved]; });
    /* the money facts: the cash of idDraft drafted and not folded; a yes of his waiting at cash on idLive; the cash requests of idMid and idRec, one mid-record, one answered */
    const RID = (k) => ("holdCashRequest" + k + "0000000000000000").slice(0, 32);
    db.prepare("INSERT INTO draft (id,status,collection,entry,row,reasoning,flags,party,drafter,drafted_at) VALUES (?,'pending','sales',?,'{}','fixture','[]',?,'orders',?)")
      .run("2026-12-07T01:00:00.000Z", J({ at: "2026-12-07T01:00:00.000Z", type: "SELL", party: CODE, status: "Payment", orderId: idDraft, counter: true,
        payload: { mode: "amend", kind: "Fulfilment", direction: "SELL", party: CODE, rid: "s9803", orderKey: keyOf("2026-12-03"), cash: 100 } }), CODE, "2026-12-07T01:00:00.000Z");
    db.prepare("INSERT INTO preapproval (id,order_id,u,stage,hash,shown,entry,status,at) VALUES (?,?,?,'cash','h','{}',NULL,'waiting',?)").run(idLive + "|cash|" + at, idLive, U, at);
    db.prepare("INSERT INTO maker_request (id,operation,fingerprint,response,entry) VALUES (?,'order-cash','f',NULL,?)").run("order:" + RID(5), J(String(Date.now())));
    db.prepare("INSERT INTO maker_request (id,operation,fingerprint,response,entry) VALUES (?,'order-cash','f',?,?)").run("order:" + RID(6), J({ ok: true }), J(String(Date.now())));
    ok(J(states) === J([["ready", false, 0, 0], ["ready", true, 0, 0], ["done", false, 100, 2], ["done", false, 100, 2], ["done", false, 100, 2], ["done", false, 100, 2], ["cancelled", false, 0, 0]]),
      "H2 the fixture: an order ready, one ready and written off, four done (paid and handed over) and one cancelled before its row, on the order book: " + J(states));

    const table = (t) => J(db.prepare("SELECT * FROM " + t + " ORDER BY 1").all());
    const orders = () => J([idOpen, idOff, idDraft, idLive, idMid, idRec, idCan].map((id) => s.harness.book.order(U, id)));
    const before = { draft: table("draft"), preapproval: table("preapproval"), maker_request: table("maker_request"), orders: orders(), kv: s.queue.writes };
    said.length = 0;
    const ask = async (id, rid) => { const r = await s.deskCall("/_internal/maker/orders/" + id + "/hold", { rid }); return { status: r.status, j: await r.json().catch(() => ({})) }; };
    const aOpen = await ask(idOpen, RID(1)), aOff = await ask(idOff, RID(2)), aDraft = await ask(idDraft, RID(3)), aLive = await ask(idLive, RID(4));
    const aMid = await ask(idMid, RID(5)), aRec = await ask(idRec, RID(6)), aCan = await ask(idCan, RID(7));
    down = true; const aDown = await ask(idOff, RID(2)); down = false;
    ok(aOpen.status === 409 && aOpen.j.code === "open" && aOpen.j.error === OPEN,
      "H2 through the Desk an open order's hold is refused 409, the order still open: " + J(aOpen));
    ok(aOff.status === 200 && J(aOff.j) === J({ ok: true, stale: true, recorded: false }) && aCan.status === 200 && J(aCan.j) === J({ ok: true, stale: true, recorded: false }),
      "H2 through the Desk a written-off order's hold is stale with nothing on its way, and so is a cancelled one's whose row never reached the book: " + J([aOff, aCan]));
    ok(aDraft.status === 409 && aDraft.j.code === "onWay" && aDraft.j.error === ONWAY,
      "H2 through the Desk a done order's hold is refused 409 while a cash of RM 100 drafted on its row waits under Approve: " + J(aDraft));
    ok(aLive.status === 409 && aLive.j.code === "onWay",
      "H2 through the Desk a done order's hold is refused 409 while a yes of his waits at cash: " + J(aLive));
    ok(aMid.status === 409 && aMid.j.code === "recording" && aMid.j.error === RECORDING && aRec.status === 200 && J(aRec.j) === J({ ok: true, stale: true, recorded: true }),
      "H2 through the Desk the hold's own cash request still being recorded refuses it 409, and once that request holds its answer the hold is stale and recorded: " + J([aMid, aRec]));
    ok(aDown.status === 503 && aDown.j.code === "unread" && aDown.j.error === UNREAD,
      "H2 through the Desk a book that will not answer refuses the hold 503, never stale: " + J(aDown));
    const writes = said.filter((q) => !/^\s*(SELECT|WITH)\b/i.test(q));
    const after = { draft: table("draft"), preapproval: table("preapproval"), maker_request: table("maker_request"), orders: orders(), kv: s.queue.writes };
    ok(said.length > 0 && writes.length === 0 && J(after) === J(before),
      "H2 every answer leaves draft, preapproval, maker_request, the site's orders and the Desk's store as they were, no statement but a read run: "
        + J({ read: said.length, writes, moved: Object.keys(before).filter((k) => J(before[k]) !== J(after[k])) }));

    /* ---- H3. THE BRIDGE TAKES hold AND NO OTHER NEW WORD ---- */
    const NEAR = ["holds", "unhold", "discard", "drop", "forget", "release", "Hold"];
    const b0 = s.bridge.length;
    const via = await s.owner("/all/maker/orders/" + idOff + "/hold", { rid: RID(2) }), viaJ = await via.json().catch(() => ({}));
    const crossed = s.bridge.slice(b0);
    const nearCounter = [];
    for (const w of NEAR) { const b1 = s.bridge.length, r = await s.owner("/all/maker/orders/" + idOff + "/" + w, { rid: RID(2) }); nearCounter.push([w, r.status, s.bridge.length - b1]); }
    ok(via.status === 200 && J(viaJ) === J({ ok: true, stale: true, recorded: false }) && J(crossed) === J(["/_internal/maker/orders/" + idOff + "/hold"])
      && nearCounter.every(([, st, b]) => st === 404 && b === 0),
      "H3 Salt Admin's hold crosses the bridge to the Desk's own answer, and no near word does: " + J({ status: via.status, j: viaJ, crossed, nearCounter }));
    const nearDesk = [];
    for (const w of NEAR) { const r = await s.deskCall("/_internal/maker/orders/" + idOff + "/" + w, { rid: RID(2) }); nearDesk.push([w, r.status, (await r.json().catch(() => ({}))).error]); }
    const extra = await s.deskCall("/_internal/maker/orders/" + idOff + "/hold", { rid: RID(2), amount: 50 }), bare = await s.deskCall("/_internal/maker/orders/" + idOff + "/hold", {});
    const extraJ = await extra.json(), bareJ = await bare.json();
    ok(nearDesk.every(([, st, e]) => st === 404 && e === "not found") && extra.status === 400 && extraJ.error === "Unsupported order action fields."
      && bare.status === 400 && bareJ.error === "Send the action's immutable request id.",
      "H3 the Desk's gate answers 404 to every near word, and its hold takes the request id and nothing else: " + J({ nearDesk, extra: [extra.status, extraJ.error], bare: [bare.status, bareJ.error] }));

    /* a practice order: answered on the Counter, in the Desk's words, recorded where its cash landed under the hold's id */
    const ex = Object.assign(O.decidePlace("0000-0002", { product: "salt", qty: 1, total: 100, unit: 100, mode: "collect", place: "", forFriend: false, week: "", digest,
      rid: "hold-practice-0001-pad" }, [], at, digest).ev.order, { id: "20261207090000-exhd1", status: "ready", mode: "collect" });
    await s.putFixture("0000-0002", { makerOrders: [ex], orders: [ex], prices: { digest } });
    const pr = async (action, body) => { const r = await s.owner("/all/maker/orders/" + ex.id + "/" + action, body); return { status: r.status, j: await r.json().catch(() => ({})) }; };
    const b2 = s.bridge.length;
    const pOpen = await pr("hold", { rid: RID(10) });
    const pCash = await pr("cash", { amount: 100, rid: RID(11) }), pHand = await pr("handed", { qty: 1, rid: RID(12) });
    const pRec = await pr("hold", { rid: RID(11) }), pNot = await pr("hold", { rid: RID(13) });
    const holdsCrossed = s.bridge.slice(b2).filter((p) => /\/hold$/.test(p));
    ok(pOpen.status === 409 && pOpen.j.code === "open" && pOpen.j.error === OPEN && pCash.status === 200 && pHand.status === 200 && (pHand.j.order || {}).status === "done"
      && pRec.status === 200 && J(pRec.j) === J({ ok: true, stale: true, recorded: true, test: true }) && pNot.status === 200 && J(pNot.j) === J({ ok: true, stale: true, recorded: false, test: true })
      && holdsCrossed.length === 0,
      "H3 a practice order's hold is answered on the Counter with no Desk route called: refused while it is ready, in the Desk's words; once done, stale, and recorded only under the id its cash landed by: "
        + J({ pOpen, pCash: [pCash.status, pCash.j.error], pHand: [pHand.status, pHand.j.error, (pHand.j.order || {}).status], pRec, pNot, holdsCrossed }));
  } finally { s.close(); }
}
