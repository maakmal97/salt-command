/* test/taken-stuck.mjs: AN OFFER THEY TOOK THAT THE BOOK WOULD NOT BOOK IS HIS TO AGREE. The book may refuse the row of an offer they took: a costlier lot
 * landed since he made it, no yes of his is on file, or he rejected the row under Approve. Accept, Offer and Withdraw then all said a row was drafted, and
 * Decline was the order's one way on. His Accept takes it now at the terms they took and no others. Driven through both Workers over the real migrated
 * schema (node:sqlite), as test/listed-roads.mjs is; every code, username and order id is invented. Each check is red under its own mutation
 * (test/taken-stuck.mutations.json):
 *   K1  refused under a Floor that rose since, his yes waiting: the card reads the terms they took, asks a reason, and his Accept with it agrees the order at
 *       their figure, one row, marked, the refused yes let go
 *   K2  the same with no yes of his on file
 *   K3  he rejected the row a take left under Approve: Accept agrees it, one approved row
 *   K4  while the take may still be queueing its row (just taken), and while its row waits under Approve, Accept is refused as before
 *   K5  a figure, size, way or charge other than theirs is refused in words, and nothing is drafted
 *   K6  Offer and Withdraw say what is true: no row is drafted, so Accept or Decline
 *   K7  a minute's pass that queues the row between his Accept's read and its record: one yes, one row, the Accept told it is being drafted
 *   K8  a delivery taken at a new size with a charge is agreed at that size and charge, their price on the row their card for the size
 *   K9  his reason, given when he made the offer and kept with his yes, is not asked again
 *   K10 Salt Admin's card draws the terms they took, locked, and its one pill sends his Accept at them; Needs you asks him to Agree it
 *   K11 with its row waiting under Approve, or just taken, the card says so and offers nothing */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { orderBook } from "./orderbook-harness.mjs";
import { Store } from "./maker-order-controls.mjs";
import { richOwnerPage, byAct } from "./maker-act.mjs";
import { signIns } from "./signins-harness.mjs";

const J = JSON.stringify;
export async function run({ ok, skip, pageWork }) {
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import("node:sqlite")); } catch (e) { /* older runtime */ }
  if (!DatabaseSync) { if (skip) skip("node:sqlite is unavailable here, so a taken offer the book refused was not driven against the real schema"); return; }
  const O = await import("../stmt/orders.js");
  const { deskPass, takeOffer } = await import("../src/orders.js");
  const deskW = (await import("../src/worker.js")).default, stmtW = (await import("../stmt/worker.js")).default;
  const REPO = join(import.meta.dirname, "..");
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync(join(REPO, "migrations")).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(join(REPO, "migrations", f), "utf8"));
  let preHook = null;   /* recordPre's own void, which runs before its yes is filed */
  const PRE_RE = /^UPDATE preapproval SET status='void'.*figures\.claim/;
  const D1 = { prepare(sql) { const st = db.prepare(sql);
    const mk = (a) => ({ run() { const go = () => { const r = st.run(...a); return { meta: { changes: Number(r.changes || 0) } }; }; return preHook && PRE_RE.test(sql) ? Promise.resolve(preHook(a)).then(go) : go(); },
      first() { const r = st.get(...a); return r === undefined ? null : r; }, all() { return { results: st.all(...a) }; } });
    const self = mk([]); self.bind = (...a) => mk(a); return self; } };
  const WHO = Object.fromEntries("ABCDEFGHI".split("").map((k) => ["K" + k, ["CQ4-K" + k, "k" + k.toLowerCase() + "ab-cdef"]]));
  const CODES = Object.values(WHO).map((x) => x[0]);
  const cards = {}; for (const c of CODES) cards[c] = [[1, 105], [2, 200], [3, 290]];
  /* the Floor at 2 and 3 units; `up` is the day a costlier lot has landed */
  const pricing = (up) => ({ v: "v903", takenAt: "2026-12-01T00:00:00.000Z", tierNames: ["Ambassador", "Titanium", "Platinum", "Gold", "Silver"], profileRule: { smallUpTo: 1, bigFrom: 3 },
    byProduct: { salt: { stockCost: 56, floors: { "1": { floor: up ? 130 : 80 }, "2": { floor: up ? 250 : 150 }, "3": { floor: up ? 360 : 215 } }, inputs: null, sizes: [1, 2, 3], cards } } });
  const setState = (k, doc) => db.prepare("INSERT OR REPLACE INTO state (key,doc) VALUES (?,?)").run(k, J(doc));
  let seq = 0;
  for (const cust of CODES) for (const d of ["2026-08-01", "2026-08-10", "2026-08-20"]) db.prepare("INSERT INTO entry (collection,seq,hash,doc) VALUES (?,?,?,?)")
    .run("sales", seq++, "h" + seq, J({ rid: "s7" + seq, customer: cust, date: d, qty: 1, total: 100, cash: 100, deliveredQty: 1, deliveredOn: d, paidOn: d }));
  setState("roster", CODES); setState("PRICING", pricing(false)); setState("OPEN", { byKey: {}, position: {} });
  setState("REWARD", { stated: { salt: { associate: { times: 5, since: "2026-10-20" } } } });
  db.prepare("INSERT INTO snapshot (one,v,stamped) VALUES (1,'v903',NULL)").run();
  const skv = new Store(), dkv = new Store();
  const senv = { STMT: skv, SIGNINS: signIns(skv), STMT_DESK_KEY: "desk-key" };
  senv.ORDERBOOK = orderBook(senv).ns;
  await dkv.put("stmt-users", J(Object.fromEntries(Object.values(WHO).map(([c, u]) => [u, c]))));
  const assets = { fetch: async () => new Response(J({ id: "rev-fixture" }), { headers: { "content-type": "application/json" } }) };
  const denv = { SALT_QUEUE: dkv, SALT_LEDGER: D1, STMT_DESK_KEY: "desk-key", SALT_WRITE_KEY: "k-fixture", REQUIRE_ACCESS: "0", ASSETS: assets,
    STMT_SITE: { fetch: async (url, init) => stmtW.fetch(new Request(url, init), senv) } };
  const call = async (path, body) => {
    const r = await deskW.fetch(new Request("https://salt-command.example" + path, { method: "POST",
      headers: { "content-type": "application/json", "X-Salt-Key": "k-fixture" }, body: J(body || {}) }), denv, { waitUntil() {} });
    return { status: r.status, j: await r.json() };
  };
  let n = 0;
  const rid = () => ("takenStuckTap" + (++n) + "0".repeat(16)).slice(0, 24);
  const orderOf = async (id) => (await O.allOrders(senv, true)).find((x) => x.id === id) || {};
  const yeses = (id) => db.prepare("SELECT status FROM preapproval WHERE order_id=? AND stage='ack' ORDER BY at").all(id).map((x) => x.status);
  const drafts = (id) => db.prepare("SELECT id,status,row,entry FROM draft WHERE collection='sales'").all()
    .filter((d) => { try { return JSON.parse(d.entry).orderId === id; } catch (e) { return false; } }).map((d) => ({ id: d.id, status: d.status, row: JSON.parse(d.row || "{}") }));
  const WHY = "a promise he keeps";
  /* an order of 2 units placed at 200, his offer for their yes, taken; `up` lifts the Floor over it before the take is followed */
  const taken = async (who, { offer = { total: 230 }, gone = false, up = true, place = {}, follow = true } = {}) => {
    const u = WHO[who][1];
    setState("PRICING", pricing(false));
    const o = (await O.placeOrder(senv, u, Object.assign({ product: "salt", qty: 2, mode: "collect", place: "", unit: 100, total: 200, week: "", rid: rid() }, place))).order;
    const pv = await call("/orders/" + o.id + "/preview", offer);
    const of = await call("/orders/" + o.id + "/offer", Object.assign({ delivery: 0, hash: pv.j.offerHash, rid: rid() }, offer));
    if (gone) db.prepare("DELETE FROM preapproval WHERE order_id=?").run(o.id);
    if (up) setState("PRICING", pricing(true));
    const tk = await O.customerMove(senv, u, o.id, "take", { rid: rid() });
    const followed = follow ? await takeOffer(denv, o.id) : null;
    return { id: o.id, u, offered: of.status, err: pv.j.error || of.j.error || (tk && tk.error) || null, took: followed && (followed.error || followed.unmatched || "booked"), status: followed && followed.status };
  };
  const agree = async (id, body = {}) => { const pv = await call("/orders/" + id + "/preview", body); return { pv, ac: await call("/orders/" + id + "/accept", Object.assign({}, body, { hash: pv.j.hash })) }; };
  const ASK = /under the Floor of 250 at 2 unit.*Give a reason and it stands as a one-off/;

  /* K1 */
  const a = await taken("KA"), ask1 = await call("/orders/" + a.id + "/preview", {}), g1 = await agree(a.id, { oneOff: WHY }), o1 = await orderOf(a.id), d1 = drafts(a.id);
  ok(a.offered === 200 && a.status === 409 && ask1.status === 409 && ASK.test(ask1.j.error || "") && g1.pv.status === 200 && g1.pv.j.taken === true && g1.pv.j.needsYes === false
    && g1.pv.j.quote === 230 && g1.ac.status === 200 && g1.ac.j.approved === true && o1.status === "acknowledged" && o1.total === 230 && d1.length === 1 && d1[0].status === "approved"
    && d1[0].row.total === 230 && d1[0].row.listRM === 200 && !!d1[0].row.oneOff && d1[0].row.oneOff.why === WHY && J(yeses(a.id)) === J(["void", "applied"]),
    "K1 an offer they took at 230, refused once the Floor rose to 250, is asked a reason and agreed by his Accept at 230, one marked row: "
      + J({ a, ask: ask1.j.error, pv: g1.pv.j.error, ac: [g1.ac.status, g1.ac.j.error, g1.ac.j.approved], o: [o1.status, o1.total], d: d1.map((d) => [d.status, d.row.total, d.row.listRM, d.row.oneOff]), y: yeses(a.id) }));
  await deskPass(denv, new Date());
  ok(drafts(a.id).length === 1 && (await orderOf(a.id)).status === "acknowledged", "K1 and the minute's pass after it books nothing more: " + J(drafts(a.id).map((d) => d.status)));

  /* K2 */
  const b = await taken("KB", { gone: true }), y2 = yeses(b.id), g2 = await agree(b.id, { oneOff: WHY }), o2 = await orderOf(b.id), d2 = drafts(b.id);
  ok(b.status === 409 && y2.length === 0 && g2.ac.j.approved === true && o2.status === "acknowledged" && o2.total === 230 && d2.length === 1 && d2[0].row.total === 230 && d2[0].row.listRM === 200,
    "K2 with no yes of his on file, refused and queued nowhere, his Accept agrees it at 230: " + J({ b, y2, ac: [g2.ac.status, g2.ac.j.error, g2.ac.j.approved], o: [o2.status, o2.total], d: d2.map((d) => [d.status, d.row.total, d.row.listRM]) }));

  /* K3, and K4's second half while its row waits */
  const c = await taken("KC", { gone: true, up: false }), d3a = drafts(c.id), held = await agree(c.id);
  const rj = await call("/drafts/" + encodeURIComponent((d3a[0] || {}).id) + "/reject", {}), s3 = (await orderOf(c.id)).sync || {};
  const g3 = await agree(c.id), o3 = await orderOf(c.id), d3 = drafts(c.id);
  ok(d3a.length === 1 && d3a[0].status === "pending" && held.ac.status === 409 && /they have taken your offer: its row is drafted at it/.test(held.ac.j.error || ""),
    "K4 while the row of a take waits under Approve, Accept is refused as before: " + J({ c, d: d3a.map((d) => d.status), ac: [held.ac.status, held.ac.j.error] }));
  ok(rj.status === 200 && s3.state === "rejected" && g3.ac.j.approved === true && o3.status === "acknowledged" && o3.total === 230 && J(d3.map((d) => d.status).sort()) === J(["approved", "rejected"]),
    "K3 the row he rejected under Approve leaves the order his to agree, at 230: " + J({ rj: [rj.status, rj.j.error], s3, ac: [g3.ac.status, g3.ac.j.error, g3.ac.j.approved], o: [o3.status, o3.total], d: d3.map((d) => d.status) }));

  /* K4, K5, K6 */
  const e = await taken("KD", { follow: false }), early = await agree(e.id, { oneOff: WHY });
  ok(early.ac.status === 409 && /its row is drafted at it/.test(early.ac.j.error || "") && (await orderOf(e.id)).status === "placed" && drafts(e.id).length === 0,
    "K4 an offer taken this moment, its take not followed yet, is not Accept's: " + J([early.ac.status, early.ac.j.error]));
  await takeOffer(denv, e.id);
  const wrong = [];
  for (const x of [{ total: 200 }, { qty: 3 }, { mode: "deliver", delivery: 0 }, { delivery: 10 }]) {
    const pv = await call("/orders/" + e.id + "/preview", Object.assign({ oneOff: WHY }, x)), ac = await call("/orders/" + e.id + "/accept", Object.assign({ oneOff: WHY, hash: "a".repeat(64) }, x)); wrong.push([pv.status, ac.status, pv.j.error === ac.j.error, ac.j.error]); }
  ok(wrong.every((w) => w[0] === 409 && w[1] === 409 && w[2] && w[3] === "they took your offer of 230 at 2 unit: Accept it at that, or Decline") && drafts(e.id).length === 0,
    "K5 a price, size, way or charge other than the one they took is refused in words and drafts nothing: " + J(wrong));
  const TRUE = "they took your offer and the book holds no row of it: Accept it at what they took, or Decline";
  const of6 = await call("/orders/" + e.id + "/offer", { total: 240, delivery: 0, hash: "a".repeat(64), rid: rid() }), w6 = await call("/orders/" + e.id + "/withdraw", { rid: rid() });
  ok(of6.status === 409 && of6.j.error === TRUE && w6.status === 409 && w6.j.error === TRUE, "K6 Offer and Withdraw say no row is drafted: " + J([of6.j.error, w6.j.error]));

  /* K7: the lot's price comes back while his Accept is on its way, and the pass follows the take first */
  const pv7 = await call("/orders/" + e.id + "/preview", { oneOff: WHY });
  preHook = async (x) => { if (x[1] !== e.id) return; preHook = null; setState("PRICING", pricing(false)); await deskPass(denv, new Date()); };
  const ac7 = await call("/orders/" + e.id + "/accept", { oneOff: WHY, hash: pv7.j.hash });
  preHook = null;
  await deskPass(denv, new Date());
  const o7 = await orderOf(e.id), d7 = drafts(e.id);
  ok(ac7.status === 409 && /its row is being drafted/.test(ac7.j.error || "") && d7.length === 1 && o7.status === "acknowledged" && o7.total === 230 && yeses(e.id).filter((y) => y !== "void").length === 1,
    "K7 a pass that books the take first leaves his Accept refused and one row on the book: " + J({ ac: [ac7.status, ac7.j.error], d: d7.map((d) => d.status), o: [o7.status, o7.total], y: yeses(e.id) }));

  /* K8 */
  const h = await taken("KE", { place: { mode: "deliver", place: "Fixture Street 1" }, offer: { total: 280, qty: 3, mode: "deliver", delivery: 10 } });
  const g8 = await agree(h.id, { oneOff: WHY }), o8 = await orderOf(h.id), d8 = drafts(h.id);
  ok(h.status === 409 && g8.ac.j.approved === true && o8.status === "acknowledged" && o8.qty === 3 && o8.total === 280 && o8.delivery === 10 && o8.mode === "deliver"
    && d8.length === 1 && d8[0].row.qty === 3 && d8[0].row.listRM === 290 && d8[0].row.delivery === 10,
    "K8 a delivery taken at 3 units for 280 and 10 is agreed so, their price on the row their card at 3 units, 290: "
      + J({ h, pv: g8.pv.j.error, ac: [g8.ac.status, g8.ac.j.error], o: [o8.status, o8.qty, o8.total, o8.delivery], d: d8.map((d) => [d.row.qty, d.row.listRM, d.row.delivery]) }));

  /* K9: offered under the Floor with his reason, refused since the same figure was rowed for them that day (a sale typed on the Desk), so its yes waits with the reason */
  const k = await taken("KF", { place: { total: 140, unit: 70 }, offer: { total: 145, oneOff: WHY }, up: false, follow: false });
  const today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);
  db.prepare("INSERT INTO entry (collection,seq,hash,doc) VALUES (?,?,?,?)").run("sales", 900, "twin", J({ rid: "s7900", customer: WHO.KF[0], date: today, qty: 2, total: 145, cash: 145, deliveredQty: 2, deliveredOn: today, paidOn: today }));
  const t9 = await takeOffer(denv, k.id);
  const pv9a = await call("/orders/" + k.id + "/preview", {});
  db.prepare("DELETE FROM entry WHERE hash='twin'").run();
  const g9 = await agree(k.id), d9 = drafts(k.id);
  ok(t9.status === 409 && pv9a.status === 409 && !/Give a reason/.test(pv9a.j.error || "") && g9.pv.status === 200 && g9.ac.j.approved === true && d9.length === 1 && !!d9[0].row.oneOff && d9[0].row.oneOff.why === WHY,
    "K9 the reason he gave with the offer stands on the row his Accept books, never asked twice: " + J({ k, t9: t9.error, pv9a: pv9a.j.error, pv: g9.pv.j.error, ac: [g9.ac.status, g9.ac.j.error], d: d9.map((d) => d.row.oneOff) }));

  /* K10, K11: THE CARD */
  const NOW = new Date().toISOString(), price = { state: "taken", from: "accept", takenAt: NOW, offer: { id: "offer-fixture-0001", total: 230, delivery: 10, qty: 3, mode: "deliver" } };
  const page = async (patch, draft) => richOwnerPage({ pageWork, review: (j) => ({ ...j, drafts: draft ? [{ id: "d-9", status: "pending", collection: "sales", row: { qty: 3, total: 230 }, entry: { orderId: "ord-p4" } }] : [],
    orders: (j.orders || []).map((x) => (x.id === "ord-p4" ? { ...x, qty: 2, total: 200, price, ...patch } : x)) }) });
  const p = await page({ sync: { state: "waiting", why: "the book refused it", at: NOW } });
  try {
    await p.work.quiet(); byAct(p.d, "nav.needs").click(); await p.work.quiet();
    const need = p.d.querySelector('#nlist [data-need="o:ord-p4"]'), needSaid = need ? need.textContent : "";
    byAct(p.d, "nav.orders").click(); await p.work.quiet();
    p.card("ord-p4"); await p.work.quiet(); await p.work.quiet();
    const cd = p.card("ord-p4"), read = p.posts.filter((x) => /ord-p4\/preview$/.test(x.route)).map((x) => x.body), line = cd && cd.querySelector("[data-took]");
    const inputs = ["order.total", "order.qty", "order.mode"].map((x) => { const i = cd && cd.querySelector('[data-act="' + x + '"]'); return i ? [i.value, i.disabled] : null; });
    const pill = cd && cd.querySelector("[data-accept]"), pillSaid = pill ? pill.textContent : "";
    if (pill) { pill.click(); await p.work.quiet(); }
    const sent = p.posts.filter((x) => /ord-p4\/(accept|offer)$/.test(x.route)).map((x) => [x.route.split("/").pop(), x.body]);
    ok(!!need && /Agree/.test(needSaid) && /230/.test(needSaid) && !!line && /^They agreed to .*230.* \+ .*10.*The book has no row for it yet: agree it here, or decline\.$/.test(line.textContent)
      && J(inputs) === J([["230", true], ["3", true], ["deliver", true]]) && !cd.querySelector('[data-act="order.fee"]') && !cd.querySelector('[data-act="order.window"]')
      && read.length === 1 && read[0].total === 230 && read[0].qty === 3 && read[0].delivery === 10 && read[0].mode === "deliver" && /^Agree, /.test(pillSaid)
      && sent.length === 1 && sent[0][0] === "accept" && sent[0][1].total === 230 && sent[0][1].qty === 3 && sent[0][1].delivery === 10 && sent[0][1].slot === undefined,
      "K10 the card of a taken offer the book refused draws their terms locked and Agree sends them, and Needs you asks for it: " + J({ need: needSaid.slice(0, 80), line: line && line.textContent, inputs, read, pillSaid, sent }));
  } finally { p.w.close(); }
  const quiet = [];
  for (const [patch, draft] of [[{ sync: { state: "waiting", why: "it differs", at: NOW } }, true], [{}, false]]) {
    const q = await page(patch, draft);
    try {
      await q.work.quiet(); byAct(q.d, "nav.orders").click(); await q.work.quiet(); q.card("ord-p4"); await q.work.quiet(); await q.work.quiet();
      const cd = q.card("ord-p4");
      quiet.push([!!cd && /They agreed to [^.]*230[^]*The row waits under Approve\./.test(cd.textContent), !!cd && !cd.querySelector("[data-took],[data-accept],[data-accept-wait]"), q.posts.filter((x) => /ord-p4\/preview$/.test(x.route)).length]);
    } finally { q.w.close(); }
  }
  ok(J(quiet) === J([[true, true, 0], [true, true, 0]]), "K11 with its row waiting under Approve, or just taken, the card says so and offers no Agree: " + J(quiet));
}
