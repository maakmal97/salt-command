/* test/listed-roads.mjs: THEIR PRICE ON THE ROW ON EVERY ROAD. A row's `listRM` is their price, which the loyalty
   unit and an associate's reward read; previewAck stamps it from the figure the caller names (`listed`). A road must never name his figure: a row
   offered again after he rejected it keeps the figure its first draft was listed at (none where it kept none), never the order's own total,
   which after Accept is his agreed figure; and at a size they did not place their price is their card at that size, never a figure he typed,
   whether he refills it or types his own, on his offer, at their yes, and on a take with
   no yes on file. Driven through both Workers over the real migrated schema (node:sqlite), as test/offer-list.mjs is, on a book whose reward scheme
   is on and whose pricing snapshot carries their card; every code, username and order id is invented. Its mutations: ./listed-roads.mutations.json */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { orderBook } from "./orderbook-harness.mjs";
import { Store } from "./maker-order-controls.mjs";
import { signIns } from "./signins-harness.mjs";

export async function run({ ok, skip }) {
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import("node:sqlite")); } catch (e) { /* older runtime */ }
  if (!DatabaseSync) { if (skip) skip("node:sqlite is unavailable here, so their price on each road was not driven against the real schema"); return; }
  const O = await import("../stmt/orders.js");
  const { deskPass, takeOffer } = await import("../src/orders.js");
  const deskW = (await import("../src/worker.js")).default, stmtW = (await import("../stmt/worker.js")).default;
  const REPO = join(import.meta.dirname, "..");
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync(join(REPO, "migrations")).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(join(REPO, "migrations", f), "utf8"));
  const D1 = { prepare(sql) { const st = db.prepare(sql);
    const mk = (a) => ({ run() { const r = st.run(...a); return { meta: { changes: Number(r.changes || 0) } }; },
      first() { const r = st.get(...a); return r === undefined ? null : r; }, all() { return { results: st.all(...a) }; } });
    const self = mk([]); self.bind = (...a) => mk(a); return self; } };
  const C1 = "CQ6-NA", U1 = "taab-cdef", C2 = "CQ6-NB", U2 = "tbab-cdef", C3 = "CQ6-NC", U3 = "tcab-cdef", C4 = "CQ6-ND", U4 = "tdab-cdef";
  const C5 = "CQ6-NE", U5 = "teab-cdef", C6 = "CQ6-NF", U6 = "tfab-cdef", C7 = "CQ6-NG", U7 = "tgab-cdef", C8 = "CQ6-NH", U8 = "thab-cdef";
  const CODES = [C1, C2, C3, C4, C5, C6, C7, C8];
  /* their card: 200 at 2 unit and 290 at 3, the same for each; the Floor well under every figure here */
  const cardsAt = (two) => { const c = {}; for (const x of CODES) c[x] = [[1, 105], [2, two], [3, 290]]; return c; };
  const pricing = (two) => ({ v: "v902", takenAt: "2026-12-01T00:00:00.000Z", tierNames: ["Ambassador", "Titanium", "Platinum", "Gold", "Silver"], profileRule: { smallUpTo: 1, bigFrom: 3 },
    byProduct: { salt: { stockCost: 56, floors: { "1": { floor: 80 }, "2": { floor: 150 }, "3": { floor: 215 } }, inputs: null, sizes: [1, 2, 3], cards: cardsAt(two) } } });
  const setState = (k, doc) => db.prepare("INSERT OR REPLACE INTO state (key,doc) VALUES (?,?)").run(k, JSON.stringify(doc));
  let seq = 0;
  for (const cust of CODES) for (const d of ["2026-08-01", "2026-08-10", "2026-08-20"]) db.prepare("INSERT INTO entry (collection,seq,hash,doc) VALUES (?,?,?,?)")
    .run("sales", seq++, "h" + seq, JSON.stringify({ rid: "s9" + seq, customer: cust, date: d, qty: 1, total: 100, cash: 100, deliveredQty: 1, deliveredOn: d, paidOn: d }));
  setState("roster", CODES); setState("PRICING", pricing(200)); setState("OPEN", { byKey: {}, position: {} });
  /* the reward's switch, from which the drafter stamps their price on every salt sale (listStamp) */
  setState("REWARD", { stated: { salt: { associate: { times: 5, since: "2026-10-20" } } } });
  db.prepare("INSERT INTO snapshot (one,v,stamped) VALUES (1,'v902',NULL)").run();
  const skv = new Store(), dkv = new Store();
  const senv = { STMT: skv, SIGNINS: signIns(skv), STMT_DESK_KEY: "desk-key" };
  senv.ORDERBOOK = orderBook(senv).ns;
  await dkv.put("stmt-users", JSON.stringify({ [U1]: C1, [U2]: C2, [U3]: C3, [U4]: C4, [U5]: C5, [U6]: C6, [U7]: C7, [U8]: C8 }));
  const assets = { fetch: async () => new Response(JSON.stringify({ id: "rev-fixture" }), { headers: { "content-type": "application/json" } }) };
  const denv = { SALT_QUEUE: dkv, SALT_LEDGER: D1, STMT_DESK_KEY: "desk-key", SALT_WRITE_KEY: "k-fixture", REQUIRE_ACCESS: "0", ASSETS: assets,
    STMT_SITE: { fetch: async (url, init) => stmtW.fetch(new Request(url, init), senv) } };
  const call = async (path, body) => {
    const r = await deskW.fetch(new Request("https://salt-command.example" + path, { method: "POST",
      headers: { "content-type": "application/json", "X-Salt-Key": "k-fixture" }, body: JSON.stringify(body || {}) }), denv, { waitUntil() {} });
    return { status: r.status, j: await r.json() };
  };
  let n = 0;
  const rid = () => ("listedRoadTap" + (++n) + "0".repeat(16)).slice(0, 24);
  const place = async (u, qty, total, extra) => O.placeOrder(senv, u, Object.assign({ product: "salt", qty, mode: "collect", place: "", unit: total / qty, total, week: "", rid: rid() }, extra || {}));
  const orderOf = async (id) => (await O.allOrders(senv, true)).find((x) => x.id === id);
  const preOf = (id) => db.prepare("SELECT status,entry_at,draft_id,shown FROM preapproval WHERE order_id=? ORDER BY at DESC").get(id) || null;
  const draftOf = (id) => { const d = id ? db.prepare("SELECT id,status,decided_by,row,entry FROM draft WHERE id=?").get(id) : null; return d ? Object.assign({}, d, { row: JSON.parse(d.row || "{}") }) : null; };
  const ackDraft = (orderId) => { const ds = db.prepare("SELECT id,status,row,entry FROM draft WHERE collection='sales' ORDER BY id DESC").all()
    .filter((d) => { try { return JSON.parse(d.entry).orderId === orderId; } catch (e) { return false; } }); return ds.length ? draftOf(ds[0].id) : null; };
  const J = JSON.stringify;

  /* 1. A NEW SIZE WITH HIS OWN FIGURE, OFFERED AND TAKEN: an order of 2 unit placed at 200, his offer at 3 unit for 250, under their card of 290
     at that size. The row he was shown is listed at their card for 3 unit, never at his figure; his yes keeps that figure; the row at their yes is that
     row, so his yes approves it where it lands */
  const a = (await place(U1, 2, 200)).order;
  const pvA = await call("/orders/" + a.id + "/preview", { qty: 3, total: 250 });
  const ofA = await call("/orders/" + a.id + "/offer", { qty: 3, total: 250, delivery: 0, hash: pvA.j.offerHash, rid: rid() });
  const preA0 = preOf(a.id), shownA = JSON.parse((preA0 || { shown: "{}" }).shown);
  ok(pvA.status === 200 && pvA.j.needsYes === true && pvA.j.row && pvA.j.row.qty === 3 && pvA.j.row.total === 250 && pvA.j.row.listRM === 290 && pvA.j.row.listQty === 3
    && ofA.status === 200 && shownA.row && shownA.row.listRM === 290 && shownA.listed === 290,
    "at 3 unit for 250 the row his offer showed him is listed at their card for 3 unit, 290, never at his figure, and his yes keeps that figure: "
    + J({ pv: pvA.status, e: pvA.j.error || ofA.j.error, yes: pvA.j.needsYes, row: pvA.j.row && [pvA.j.row.qty, pvA.j.row.total, pvA.j.row.listRM], of: ofA.status, shown: shownA.row && shownA.row.listRM, listed: shownA.listed }));
  const tA = await O.customerMove(senv, U1, a.id, "take", { rid: rid() });
  await deskPass(denv, new Date());
  const pA = preOf(a.id), dA = draftOf(pA && pA.draft_id);
  ok(!tA.error && pA && pA.status === "applied" && dA && dA.status === "approved" && dA.row.qty === 3 && dA.row.total === 250 && dA.row.listRM === 290 && dA.row.listQty === 3,
    "taken, its row is booked at 250 for 3 unit, listed at their card for it, 290, and his yes approves it where it lands: "
    + J({ t: tA.error, pre: pA && pA.status, draft: dA && dA.status, row: dA && [dA.row.qty, dA.row.total, dA.row.listRM] }));

  /* 2. THE SAME ON A TAKE WITH NO YES ON FILE: it waits under Approve as before, its row listed at their card for the new size */
  const b = (await place(U2, 2, 200)).order;
  const pvB = await call("/orders/" + b.id + "/preview", { qty: 3, total: 250 });
  await call("/orders/" + b.id + "/offer", { qty: 3, total: 250, delivery: 0, hash: pvB.j.offerHash, rid: rid() });
  db.prepare("DELETE FROM preapproval WHERE order_id=?").run(b.id);
  await O.customerMove(senv, U2, b.id, "take", { rid: rid() });
  const rB = await takeOffer(denv, b.id), dB = draftOf(rB.draft);
  ok(rB.ok === true && rB.differs === true && dB && dB.status === "pending" && dB.row.qty === 3 && dB.row.total === 250 && dB.row.listRM === 290,
    "a take at 3 unit with no yes on file waits under Approve at 250, listed at their card for 3 unit, 290: "
    + J({ r: rB.error || rB.unmatched, draft: dB && dB.status, row: dB && [dB.row.qty, dB.row.total, dB.row.listRM] }));

  /* 2b. NEGOTIATE AT A NEW SIZE: an order of 2 unit placed at 200 with their price asked, his offer at 3 unit for 250. The row he was shown and the row
     at their yes are listed at their card for 3 unit, 290, and his yes approves it where it lands */
  const g = (await place(U5, 2, 200, { ask: true })).order;
  const pvG = await call("/orders/" + g.id + "/preview", { qty: 3, total: 250 });
  const ofG = await call("/orders/" + g.id + "/offer", { qty: 3, total: 250, delivery: 0, hash: pvG.j.offerHash, rid: rid() });
  const shownG = JSON.parse((preOf(g.id) || { shown: "{}" }).shown);
  const tG = await O.customerMove(senv, U5, g.id, "take", { rid: rid() });
  await deskPass(denv, new Date());
  const pG = preOf(g.id), dG = draftOf(pG && pG.draft_id);
  ok(pvG.status === 200 && pvG.j.row && pvG.j.row.listRM === 290 && ofG.status === 200 && shownG.listed === 290 && !tG.error && pG && pG.status === "applied"
    && dG && dG.row.qty === 3 && dG.row.total === 250 && dG.row.listRM === 290,
    "an offer at 3 unit for 250 on an order whose price they asked is listed at their card for 3 unit, 290, shown and taken, and approved by his yes: "
    + J({ pv: pvG.status, e: pvG.j.error || ofG.j.error, row: pvG.j.row && pvG.j.row.listRM, of: ofG.status, listed: shownG.listed, t: tG.error, pre: pG && pG.status, d: dG && [dG.row.qty, dG.row.total, dG.row.listRM] }));

  /* 2c. A PLAIN ACCEPT UNDER WHAT THEY PLACED: an order of 2 unit placed at 190, under their card of 200, accepted at 170. Its row is listed at
     what they placed, 190, on the preview and the Accept alike, so his yes approves it */
  const h = (await place(U6, 2, 190)).order;
  const pvH = await call("/orders/" + h.id + "/preview", { total: 170 });
  const acH = await call("/orders/" + h.id + "/accept", { total: 170, hash: pvH.j.hash });
  const dH = ackDraft(h.id);
  ok(pvH.status === 200 && pvH.j.row && pvH.j.row.total === 170 && pvH.j.row.listRM === 190 && acH.status === 200 && acH.j.approved === true
    && dH && dH.status === "approved" && dH.row.listRM === 190,
    "an order placed at 190 accepted at 170 is listed at what they placed, 190, never their card of 200, on the preview and the Accept, and approved: "
    + J({ pv: [pvH.status, pvH.j.error, pvH.j.row && pvH.j.row.listRM], ac: [acH.status, acH.j.error, acH.j.approved], d: dH && [dH.status, dH.row.listRM] }));

  /* 2d. A YES FILED BEFORE THIS VERSION keeps no figure: an order of 2 unit placed at 190 with their price asked, his offer 160, his yes then held as
     one filed before carries it (no `listed`). The take reads what they placed at, as the offer did, so the row equals the one he was shown */
  const k = (await place(U7, 2, 190, { ask: true })).order;
  const pvK = await call("/orders/" + k.id + "/preview", { total: 160 });
  await call("/orders/" + k.id + "/offer", { total: 160, delivery: 0, hash: pvK.j.offerHash, rid: rid() });
  const preK0 = preOf(k.id), shK = JSON.parse((preK0 || { shown: "{}" }).shown); delete shK.listed;
  if (preK0) db.prepare("UPDATE preapproval SET shown=? WHERE order_id=?").run(J(shK), k.id);
  await O.customerMove(senv, U7, k.id, "take", { rid: rid() });
  await deskPass(denv, new Date());
  const pK = preOf(k.id), dK = draftOf(pK && pK.draft_id);
  ok(pvK.j.row && pvK.j.row.listRM === 190 && pK && pK.status === "applied" && dK && dK.row.total === 160 && dK.row.listRM === 190,
    "a yes that kept no figure is taken at what they placed, 190, as its offer showed, and approves the row where it lands: "
    + J({ row: pvK.j.row && pvK.j.row.listRM, pre: pK && pK.status, d: dK && [dK.row.total, dK.row.listRM] }));

  /* 2e. A TAKE WITH NO YES ON FILE at the size they placed is listed at what they placed, 190, never their card of 200 */
  const m = (await place(U8, 2, 190, { ask: true })).order;
  const pvM = await call("/orders/" + m.id + "/preview", { total: 170 });
  await call("/orders/" + m.id + "/offer", { total: 170, delivery: 0, hash: pvM.j.offerHash, rid: rid() });
  db.prepare("DELETE FROM preapproval WHERE order_id=?").run(m.id);
  await O.customerMove(senv, U8, m.id, "take", { rid: rid() });
  const rM = await takeOffer(denv, m.id), dM = draftOf(rM.draft);
  ok(rM.ok === true && rM.differs === true && dM && dM.row.total === 170 && dM.row.listRM === 190,
    "a take at 2 unit with no yes on file waits under Approve at 170, listed at what they placed, 190: " + J({ r: rM.error || rM.unmatched, d: dM && [dM.status, dM.row.total, dM.row.listRM] }));

  /* 3. A ROW OFFERED AGAIN KEEPS ITS FIRST: an order of 2 unit placed at 200, accepted at 160, so its first row is listed at 200 and the order's own
     total is now his 160 (what they placed kept as `asked`). He rejects the row, as the real reject road leaves it (test/friend-roads.mjs F5), and their
     card at 2 unit then rises to 230. Offered again, the row is listed at the 200 its first draft was, never his 160 and never the card today,
     on the preview and the Accept alike */
  const agreeThenReject = async (u, total) => {
    const o = (await place(u, 2, 200)).order;
    const pv = await call("/orders/" + o.id + "/preview", { total });
    const ac = await call("/orders/" + o.id + "/accept", { total, hash: pv.j.hash });
    const d = ackDraft(o.id), first = d ? { id: d.id, status: d.status, total: d.row.total, listRM: d.row.listRM } : null;
    if (d) {
      db.prepare("UPDATE draft SET status='rejected', decided_by='desk' WHERE id=?").run(d.id);
      db.prepare("UPDATE preapproval SET status='void' WHERE order_id=? AND stage='ack'").run(o.id);
    }
    const ord = (await orderOf(o.id)) || {};
    return { id: o.id, pv: [pv.status, pv.j.error], ac: [ac.status, ac.j.error, ac.j.approved], first, order: [ord.status, ord.total, ord.asked] };
  };
  const c = await agreeThenReject(U3, 160), e = await agreeThenReject(U4, 160);
  ok(!!c.first && c.first.status === "approved" && c.first.total === 160 && c.first.listRM === 200 && c.order[0] === "acknowledged" && c.order[1] === 160 && c.order[2] === 200
    && !!e.first && e.first.listRM === 200,
    "the fixture: an order placed at 200 accepted at 160, its first row listed at 200, the order agreed at 160 with 200 kept beside it, its row rejected: " + J({ c, e }));
  setState("PRICING", pricing(230));
  const cp = await call("/orders/" + c.id + "/preview", {});
  const ca = cp.status === 200 ? await call("/orders/" + c.id + "/accept", { hash: cp.j.hash }) : { status: 0, j: {} };
  const cd = ackDraft(c.id);
  ok(cp.status === 200 && cp.j.again === true && cp.j.row && cp.j.row.total === 160 && cp.j.row.listRM === 200,
    "offered again with their card risen to 230, the row is booked at his 160 and listed at the 200 its first draft was: "
    + J({ pv: [cp.status, cp.j.error, cp.j.again], row: cp.j.row && [cp.j.row.total, cp.j.row.listRM] }));
  ok(ca.status === 200 && ca.j.approved === true && cd && cd.id !== c.first.id && cd.status === "approved" && cd.row.total === 160 && cd.row.listRM === 200,
    "and Accept again books that row, approved by his yes as the preview showed it: " + J({ ac: [ca.status, ca.j.error, ca.j.approved], d: cd && [cd.status, cd.row.total, cd.row.listRM] }));

  /* 4. A FIRST DRAFT THAT CARRIED NO FIGURE KEEPS NONE: drafted before the stamp, or of an order past the list, placed at no figure. Offered
     again, their card today stands for their price, never his agreed figure */
  const eFirst = db.prepare("SELECT entry FROM draft WHERE id=?").get(e.first.id), eEntry = JSON.parse(eFirst.entry);
  delete eEntry.payload.listed;
  db.prepare("UPDATE draft SET entry=? WHERE id=?").run(J(eEntry), e.first.id);
  const ep = await call("/orders/" + e.id + "/preview", {});
  ok(ep.status === 200 && ep.j.again === true && ep.j.row && ep.j.row.total === 160 && ep.j.row.listRM === 230,
    "a row offered again whose first draft carried no figure is listed at their card today, 230, never at his 160: "
    + J({ pv: [ep.status, ep.j.error, ep.j.again], row: ep.j.row && [ep.j.row.total, ep.j.row.listRM] }));
}
