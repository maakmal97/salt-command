/* test/offer-list.mjs: THE ROW AT THEIR YES IS THE ROW HE WAS SHOWN. His offer's row is drafted on the order as they placed it, his
   figure the price set on it, so it is listed at their price (listRM) and its note says both figures. A take that drafts it on the order with his
   figure as its own total reads their price as his offer, loses from the note what they placed at, and an offer under their price then differs from his
   yes by that stamp and waits under Approve. Driven through both Workers over the real migrated schema (node:sqlite), as test/negotiate.mjs is,
   on a book whose reward scheme is on and whose pricing snapshot carries their card, which is what stamps their price on a row; every code,
   username and order id is invented. Its mutations: ./offer-list.mutations.json */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { orderBook } from "./orderbook-harness.mjs";
import { Store } from "./maker-order-controls.mjs";
import { signIns } from "./signins-harness.mjs";

export async function run({ ok, skip }) {
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import("node:sqlite")); } catch (e) { /* older runtime */ }
  if (!DatabaseSync) { if (skip) skip("node:sqlite is unavailable here, so a taken offer's row was not driven against the real schema"); return; }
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
  const C1 = "CQ5-LA", U1 = "raab-cdef", C2 = "CQ5-LB", U2 = "rbab-cdef", C3 = "CQ5-LC", U3 = "rcab-cdef", C4 = "CQ5-LD", U4 = "rdab-cdef", C5 = "CQ5-LE", U5 = "reab-cdef";
  const CODES = [C1, C2, C3, C4, C5];
  /* their card: 200 at 2 unit and 290 at 3, the same for each; the Floor well under every figure offered here */
  const cards = {}; for (const c of CODES) cards[c] = [[1, 105], [2, 200], [3, 290]];
  const PRICING = { v: "v901", takenAt: "2026-12-01T00:00:00.000Z", tierNames: ["Ambassador", "Titanium", "Platinum", "Gold", "Silver"], profileRule: { smallUpTo: 1, bigFrom: 3 },
    byProduct: { salt: { stockCost: 56, floors: { "1": { floor: 80 }, "2": { floor: 150 }, "3": { floor: 215 } }, inputs: null, sizes: [1, 2, 3], cards } } };
  const setState = (k, doc) => db.prepare("INSERT OR REPLACE INTO state (key,doc) VALUES (?,?)").run(k, JSON.stringify(doc));
  let seq = 0;
  for (const cust of CODES) for (const d of ["2026-08-01", "2026-08-10", "2026-08-20"]) db.prepare("INSERT INTO entry (collection,seq,hash,doc) VALUES (?,?,?,?)")
    .run("sales", seq++, "h" + seq, JSON.stringify({ rid: "s8" + seq, customer: cust, date: d, qty: 1, total: 100, cash: 100, deliveredQty: 1, deliveredOn: d, paidOn: d }));
  setState("roster", CODES); setState("PRICING", PRICING); setState("OPEN", { byKey: {}, position: {} });
  /* the reward's switch, from which the drafter stamps their price on every salt sale (listStamp) */
  setState("REWARD", { stated: { salt: { associate: { times: 5, since: "2026-10-20" } } } });
  db.prepare("INSERT INTO snapshot (one,v,stamped) VALUES (1,'v901',NULL)").run();
  const skv = new Store(), dkv = new Store();
  const senv = { STMT: skv, SIGNINS: signIns(skv), STMT_DESK_KEY: "desk-key" };
  senv.ORDERBOOK = orderBook(senv).ns;
  await dkv.put("stmt-users", JSON.stringify({ [U1]: C1, [U2]: C2, [U3]: C3, [U4]: C4, [U5]: C5 }));
  const assets = { fetch: async () => new Response(JSON.stringify({ id: "rev-fixture" }), { headers: { "content-type": "application/json" } }) };
  const denv = { SALT_QUEUE: dkv, SALT_LEDGER: D1, STMT_DESK_KEY: "desk-key", SALT_WRITE_KEY: "k-fixture", REQUIRE_ACCESS: "0", ASSETS: assets,
    STMT_SITE: { fetch: async (url, init) => stmtW.fetch(new Request(url, init), senv) } };
  const call = async (path, body) => {
    const r = await deskW.fetch(new Request("https://salt-command.example" + path, { method: "POST",
      headers: { "content-type": "application/json", "X-Salt-Key": "k-fixture" }, body: JSON.stringify(body || {}) }), denv, { waitUntil() {} });
    return { status: r.status, j: await r.json() };
  };
  let n = 0;
  const rid = () => ("offerListTap" + (++n) + "0".repeat(16)).slice(0, 24);
  const place = async (u, qty, total, extra) => O.placeOrder(senv, u, Object.assign({ product: "salt", qty, mode: "collect", place: "", unit: total / qty, total, week: "", rid: rid() }, extra || {}));
  const orderOf = async (id) => (await O.allOrders(senv, true)).find((x) => x.id === id);
  const preOf = (id) => db.prepare("SELECT status,entry_at,draft_id,shown FROM preapproval WHERE order_id=? ORDER BY at DESC").get(id) || null;
  const draftOf = (id) => { const d = id ? db.prepare("SELECT status,decided_by,row FROM draft WHERE id=?").get(id) : null; return d ? Object.assign({}, d, { row: JSON.parse(d.row || "{}") }) : null; };
  const BOTH = (set, placed) => new RegExp("priced at " + set + " on this order, placed at " + placed + "[.,]");

  /* 1. AN OFFER UNDER THEIR PRICE, TAKEN: an order of 2 unit placed at 200, their price asked, his offer 160. The row he was shown is listed
     at 200 and says both figures; the row at their yes is that row, so his yes approves it where it lands, with no second tap */
  const a = (await place(U1, 2, 200, { ask: true })).order;
  const pvA = await call("/orders/" + a.id + "/preview", { total: 160 });
  const ofA = await call("/orders/" + a.id + "/offer", { total: 160, delivery: 0, hash: pvA.j.offerHash, rid: rid() });
  const shownA = JSON.parse((preOf(a.id) || { shown: "{}" }).shown).row || {};
  ok(pvA.status === 200 && ofA.status === 200 && shownA.total === 160 && shownA.listRM === 200 && shownA.listQty === 2 && BOTH(160, 200).test(shownA.note || ""),
    "the row his offer of 160 showed him is listed at their price, 200 at 2 unit, and says both figures: "
    + JSON.stringify({ pv: pvA.status, of: ofA.status, e: ofA.j.error, total: shownA.total, listRM: shownA.listRM, note: shownA.note }));
  const tA = await O.customerMove(senv, U1, a.id, "take", { rid: rid() });
  await deskPass(denv, new Date());
  const pA = preOf(a.id), dA = draftOf(pA && pA.draft_id), sA = await orderOf(a.id);
  ok(!tA.error && dA && dA.row.total === 160 && dA.row.listRM === 200 && dA.row.listQty === 2,
    "taken, its row is booked at 160 and listed at their price, 200, never at his offer: " + JSON.stringify({ t: tA.error, total: dA && dA.row.total, listRM: dA && dA.row.listRM }));
  ok(dA && BOTH(160, 200).test(dA.row.note || ""), "and its note says the price set on this order and what they placed it at: " + JSON.stringify(dA && dA.row.note));
  ok(pA && pA.status === "applied" && dA && dA.status === "approved" && /^preapproved/.test(dA.decided_by || "") && sA.status === "acknowledged" && sA.total === 160 && sA.asked === 200,
    "so it equals the row he offered: his yes approves it where it lands and the order is agreed at 160, placed at 200 kept beside it: "
    + JSON.stringify({ pre: pA && pA.status, draft: dA && dA.status, by: dA && dA.decided_by, st: sA.status, total: sA.total, asked: sA.asked, sync: sA.sync && sA.sync.why }));

  /* 2. A RAISE FOR THEIR YES, TAKEN: an order of 2 unit placed at 200, his Accept at 220 sent for their yes. Their price is still 200, and
     the note at their yes says both figures as the row he was shown did */
  const b = (await place(U2, 2, 200)).order;
  const pvB = await call("/orders/" + b.id + "/preview", { total: 220 });
  const ofB = await call("/orders/" + b.id + "/offer", { total: 220, delivery: 0, hash: pvB.j.offerHash, rid: rid() });
  const tB = await O.customerMove(senv, U2, b.id, "take", { rid: rid() });
  await deskPass(denv, new Date());
  const pB = preOf(b.id), dB = draftOf(pB && pB.draft_id);
  ok(pvB.j.needsYes === true && ofB.status === 200 && !tB.error && pB && pB.status === "applied" && dB && dB.row.total === 220 && dB.row.listRM === 200 && BOTH(220, 200).test(dB.row.note || ""),
    "a raise to 220 they said yes to is booked at it, listed at their price of 200, its note saying both figures: "
    + JSON.stringify({ yes: pvB.j.needsYes, of: ofB.status, e: ofB.j.error, t: tB.error, pre: pB && pB.status, total: dB && dB.row.total, listRM: dB && dB.row.listRM, note: dB && dB.row.note }));

  /* 3. A NEW SIZE FOR THEIR YES, TAKEN: an order of 2 unit placed at 200, his Accept at 3 unit with no figure typed, so the goods are their
     price at 3 unit, 290. The size changed, so the order's own total is the offer's, as it was on the row he was shown */
  const c = (await place(U3, 2, 200)).order;
  const pvC = await call("/orders/" + c.id + "/preview", { qty: 3 });
  const ofC = await call("/orders/" + c.id + "/offer", { qty: 3, delivery: 0, hash: pvC.j.offerHash, rid: rid() });
  const shownC = JSON.parse((preOf(c.id) || { shown: "{}" }).shown).row || {};
  const tC = await O.customerMove(senv, U3, c.id, "take", { rid: rid() });
  await deskPass(denv, new Date());
  const pC = preOf(c.id), dC = draftOf(pC && pC.draft_id);
  ok(ofC.status === 200 && shownC.qty === 3 && shownC.total === 290 && shownC.listRM === 290 && !tC.error && pC && pC.status === "applied"
    && dC && dC.row.qty === 3 && dC.row.total === 290 && dC.row.listRM === 290 && dC.row.listQty === 3 && !/placed at \d/.test(dC.row.note || ""),
    "a new size of 3 unit they said yes to is booked at their price for it, 290, listed at it, and approved by his yes: "
    + JSON.stringify({ of: ofC.status, e: ofC.j.error, shown: [shownC.qty, shownC.total, shownC.listRM], t: tC.error, pre: pC && pC.status, row: dC && [dC.row.qty, dC.row.total, dC.row.listRM], note: dC && dC.row.note }));

  /* 4. A TAKE WITH NO YES ON FILE waits under Approve as before, and its row too is listed at their price and says both figures */
  const d = (await place(U4, 2, 200, { ask: true })).order;
  const pvD = await call("/orders/" + d.id + "/preview", { total: 170 });
  await call("/orders/" + d.id + "/offer", { total: 170, delivery: 0, hash: pvD.j.offerHash, rid: rid() });
  db.prepare("DELETE FROM preapproval WHERE order_id=?").run(d.id);
  await O.customerMove(senv, U4, d.id, "take", { rid: rid() });
  const rD = await takeOffer(denv, d.id), dD = draftOf(rD.draft);
  ok(rD.ok === true && rD.differs === true && dD && dD.status === "pending" && dD.row.total === 170 && dD.row.listRM === 200 && BOTH(170, 200).test(dD.row.note || ""),
    "a take with no yes on file waits under Approve at 170, listed at their price of 200, its note saying both figures: "
    + JSON.stringify({ r: rD.error || rD.unmatched, draft: dD && dD.status, total: dD && dD.row.total, listRM: dD && dD.row.listRM, note: dD && dD.row.note }));

  /* 5. AN ORDER PAST THE LIST was asked for and placed at no figure, so the row of his offer on it, which a take's row now is, says nothing of
     what it was placed at, never "placed at 0"; one placed at a figure says both */
  const { acceptEntry } = await import("../engine/stages.mjs");
  const at5 = new Date("2026-12-21T02:00:00.000Z"), o5 = { id: "20261221020000-ab56", u: U1, status: "placed", product: "salt", qty: 40, mode: "collect", total: 0 };
  const past = acceptEntry(o5, C1, 0, 1200, at5).entry, onList = acceptEntry(Object.assign({}, o5, { qty: 2, total: 200 }), C1, 0, 160, at5).entry;
  ok(past.total === 1200 && /acknowledged, to collect\. Nothing paid/.test(past.payload.note || "") && !/placed at \d/.test(past.payload.note || "") && BOTH(160, 200).test(onList.payload.note || ""),
    "an order past the list priced at 1,200 says nothing of what it was placed at, and one placed at 200 priced at 160 says both: "
    + JSON.stringify([past.total, past.payload.note, onList.payload.note]));

  /* 6. A COLLECTION CARRIES NO DAY WANTED on its row, at his offer and at their yes alike: an order to collect placed with a day wanted, his offer
     160, taken. The row he was shown names no day, and the row at their yes is that row */
  const day6 = new Date(Date.now() + 8 * 36e5 + 3 * 864e5).toISOString().slice(0, 10);
  const g = (await place(U5, 2, 200, { ask: true, wantBy: day6 })).order;
  const pvG = await call("/orders/" + g.id + "/preview", { total: 160 });
  const ofG = await call("/orders/" + g.id + "/offer", { total: 160, delivery: 0, hash: pvG.j.offerHash, rid: rid() });
  const shownG = JSON.parse((preOf(g.id) || { shown: "{}" }).shown).row || {};
  const tG = await O.customerMove(senv, U5, g.id, "take", { rid: rid() });
  await deskPass(denv, new Date());
  const pG = preOf(g.id), dG = draftOf(pG && pG.draft_id);
  ok(g && g.wantBy === day6 && ofG.status === 200 && BOTH(160, 200).test(shownG.note || "") && !/wanted by/.test(shownG.note || "") && !tG.error
    && pG && pG.status === "applied" && dG && BOTH(160, 200).test(dG.row.note || "") && !/wanted by/.test(dG.row.note || ""),
    "a collection placed with a day wanted names no day on the row his offer showed or on the row at their yes: "
    + JSON.stringify({ want: g && g.wantBy, of: ofG.status, e: ofG.j.error, shown: shownG.note, t: tG.error, pre: pG && pG.status, note: dG && dG.row.note }));
}
