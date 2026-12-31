/* test/new-sale.mjs: NEW SALE (the owner's words of 31 Dec 2026: most customers do not use Salt Counter, so he fills orders in for them, in too many steps). One sheet on Salt
 * Admin, sent on Order for them's own road with a delivery's charge and, for goods handed over unpaid, `owes`. Every code, place and figure is invented. Each check is red
 * under its own mutation (test/new-sale.mutations.json).
 *   N1  the road: a delivery that names its charge is agreed at it, paid and handed over in the one request; without one it still waits
 *   N2  the road: `owes` hands over and takes no cash
 *   N3  the road refuses a charge on a collection, a charge that is no figure, owes with nothing handed over, and keeps neither word on the order
 *   N4  the sheet opens from the head and from an account's card, offers the latest first, and starts from their last sale
 *   N5  Same as last time and Book it send nothing for ten seconds; Undo sends nothing at all
 *   N6  what is sent: their list's figures and stamp, a line a book under one sheet, the charge on the first line alone, the day when it is not today
 *   N7  Next sale, Close and the page hidden send it at once
 *   N8  a sale not handed over: as soon as possible over 250, an hour nearer than six and a full one warn and are still booked
 *   N9  an associate's sale asks who it is for, and one for their customer reads the friend's figures
 *   N10 a sale refused says so and Try again sends it under the same request id; one booked in part sends the rest alone; moved prices offer no Try again
 *   N11 Order for them reads the full hours off every order Salt Admin holds */
import { orderBook } from "./orderbook-harness.mjs";
import { Store } from "./maker-order-controls.mjs";
import { richOwnerPage, byAct, enter, pickHour } from "./maker-act.mjs";
import * as C from "../tools/stmt-crypto.mjs";

const J = JSON.stringify, U = "abcd-efgh";
export async function run({ ok, pageWork }) {
  /* ---- the road ---- */
  const { handleMaker } = await import("../stmt/maker.js");
  const kv = new Store(), env = { STMT: kv, COUNTER_MAKER_KEY: "k".repeat(32) }, ob = orderBook(env); env.ORDERBOOK = ob.ns;
  const did = [];
  env.DESK_MAKER = { fetch: async (req) => {
    const step = new URL(req.url).pathname.split("/").pop(), body = req.method === "POST" ? await req.json() : null; did.push([step, body]);
    return new Response(J(step === "preview" ? { ok: true, hash: "h".repeat(64), flags: [], held: { rm: 95, mark: null, under: false } } : { ok: true, approved: true }), { status: 200 });
  } };
  let n = 0;
  const line = (x = {}) => ({ product: "salt", qty: 1, total: 100, unit: 100, mode: "collect", place: "", forFriend: false, week: "", digest: "new-sale-list", rid: "new-sale-rid-" + String(++n).padStart(4, "0"), ...x });
  const send = async (u, body) => {
    await kv.put("u:" + u, J({ prices: { digest: "new-sale-list" } })); did.length = 0;
    const r = await handleMaker(new Request("https://counter.test/all/maker/customers/" + u + "/orders", { method: "POST", body: J(body) }), env, "/all/maker/customers/" + u + "/orders", { email: "maakmal97@icloud.com" }, {});
    return Object.assign({ status: r.status }, await r.json());
  };
  const away = { mode: "deliver", place: "Taman Contoh" }, steps = () => did.map((x) => x[0]);
  const b1 = line({ ...away, now: true, delivery: 20 }), r1 = await send("nsaa-aaaa", b1), d1 = did.slice(), r1b = await send("nsab-aaaa", line({ ...away, now: true }));
  ok(r1.agreed && r1.agreed.accepted && r1.agreed.handed === true && r1.agreed.paid === true && J(d1.map((x) => x[0])) === J(["preview", "accept", "cash", "handed"])
    && J(d1[0][1]) === J({ delivery: 20 }) && J(d1[1][1]) === J({ hash: "h".repeat(64), delivery: 20 }) && r1b.status === 400,
    "N1 a delivery that names its charge is agreed at that charge, paid and handed over in one request, and one with no charge is refused: " + J([r1.agreed, d1, r1b.status]));
  const r2 = await send("nsac-aaaa", line({ now: true, owes: true }));
  ok(r2.agreed && r2.agreed.handed === true && r2.agreed.paid === false && J(steps()) === J(["preview", "accept", "handed"]),
    "N2 goods handed over and owed for: agreed and handed over, no cash taken: " + J([r2.agreed, steps()]));
  const bad = []; for (const x of [{ delivery: 5 }, { ...away, delivery: "20" }, { ...away, delivery: -1 }, { ...away, delivery: 1001 }, { owes: true }, { now: true, owes: "yes" }]) bad.push((await send("nsad-aaaa", line(x))).status);
  const kept = JSON.parse(ob.db.prepare("SELECT doc FROM ord WHERE oid=?").get(r1.order.id).doc);
  ok(bad.every((s) => s === 400) && !("owes" in kept) && !("now" in kept) && !(+kept.delivery > 0) && r1.order.place === "Taman Contoh",
    "N3 a charge on a collection, one that is no figure, and owes with nothing handed over are refused, and neither word is kept on the order before the Desk agrees it: " + J([bad, kept.delivery]));

  /* ---- the sheet ---- */
  const ck = await C.contentKey("new-sale-secret", U), size = (q, price) => ({ q, price });
  const list = { at: "2026-10-10T00:00:00.000Z", week: { monday: "2026-10-05", label: "This week" }, soon: [], digest: "new-sale-list", products: [
    { product: "salt", unit: "unit", basis: "tier", sizes: [size(1, 100), size(3, 290)], grid: { min: 0.5, step: 0.5, max: 4, p: [50, 100, 150, 200, 245, 290, 335, 380] }, friend: { sizes: [size(1, 120), size(3, 330)] } },
    { product: "oil", unit: "unit", basis: "tier", sizes: [size(1, 40)] }, { product: "rice", unit: "unit", basis: "tier", sizes: [size(1, 60)] }] };
  let assoc = false, answers = [];
  const opened = async () => ({ ok: true, byMaster: true, session: "", assoc, wrapMaster: await C.wrapKey("fixture-master", ck), prices: Object.assign({ at: list.at, week: list.week.monday, digest: list.digest }, await C.encryptWith(ck, J(list))) });
  const was = (o) => Object.assign({ u: U, status: "done", mode: "deliver", delivery: 0, place: "Taman Contoh", qty: 1, payments: [], history: [], msgs: [] }, o);
  const past = [was({ id: "20261001000000-aaaa", at: "2026-10-01T00:00:00.000Z", product: "salt", qty: 3, mode: "collect", place: "" }),
    was({ id: "20261002000000-aaaa", at: "2026-10-02T00:00:00.000Z", product: "oil", sheet: "sheetAAAA0000001", total: 40 }),
    was({ id: "20261002000000-bbbb", at: "2026-10-02T00:00:00.000Z", product: "salt", qty: 2, sheet: "sheetAAAA0000001", delivery: 20, total: 200 }),
    was({ id: "20261003000000-aaaa", at: "2026-10-03T00:00:00.000Z", product: "rice", status: "cancelled" })];
  const ROUTE = "/all/maker/customers/" + U + "/orders";
  const extra = (route) => route === "/open" ? opened() : route === "/all/orders/" + U ? { ok: true, orders: past, claims: [], links: [], max: 0 }
    : route === ROUTE ? answers.shift() || { ok: true, order: { id: "20261010000000-aaaa" }, agreed: { accepted: true, handed: true, paid: true } } : undefined;
  const p = await richOwnerPage({ pageWork, extra, bare: true, probe: true });
  try {
    const { d, w, work, type, click } = p, sheet = () => d.getElementById("vSheet"), at = (a, k) => byAct(sheet(), a, k), foot = () => sheet().querySelector(".amb-sheet__foot").textContent;
    const pressed = (a) => [...sheet().querySelectorAll('[data-act="' + a + '"][aria-pressed="true"]')].map((b) => b.getAttribute("data-key"));
    const sent = () => p.posts.filter((x) => x.route === ROUTE).map((x) => x.body), tap = async (a, k) => { const c = at(a, k); if (!c) throw new Error("no " + a + " " + (k || "")); await click(c); };
    const second = async (k = 1) => { for (let i = 0; i < k; i++) { p.intervals.filter((t) => !t.off && t.ms === 1000).forEach((t) => t.f()); await work.quiet(); } };
    const start = async () => { if (!sheet()) await click(byAct(d, "sale.new")); if (at("sale.next")) await tap("sale.next"); await tap("sale.who", U); await work.quiet(); };
    await work.quiet();
    /* N4 */
    await click(byAct(d, "sale.new"));
    const latest = [...sheet().querySelectorAll('[data-act="sale.who"]')].map((b) => b.textContent);
    await tap("sale.who", U); await work.quiet();
    const books = [...new Set([...sheet().querySelectorAll('[data-act="sale.size"]')].map((b) => b.getAttribute("data-key").split("-")[0]))];
    const heads = ["mHome", "oOrders", "oCustomers"].map((id) => !!d.getElementById(id).querySelector('[data-act="sale.new"]'));
    ok(heads.every(Boolean) && latest[0] === "CX1-ZED" && J(books) === J(["salt", "oil"]) && !!at("sale.others") && J(pressed("sale.way")) === J(["deliver"]) && J(pressed("sale.fee")) === J(["20"])
      && at("sale.area").value === "Taman Contoh" && J(pressed("sale.gave")) === J(["paid"]) && /Pick a size/.test(foot()) && at("sale.book").getAttribute("aria-disabled") === "true",
      "N4 New sale stands at three heads, offers the latest customer first and starts from their last sale, a cancelled one passed over: " + J([heads, latest, books, pressed("sale.way"), pressed("sale.fee"), foot()]));
    /* N5 */
    await tap("sale.same");
    const said = foot(); await tap("sale.book"); await second(9); const early = sent().length; await tap("sale.undo"); await second(12);
    ok(early === 0 && sent().length === 0 && /Book it, 260/.test(said) && foot() === said && J(pressed("sale.size")) === J(["oil-1"]) && at("sale.other", "salt").textContent === "2",
      "N5 their last sale is one tap, nothing has left nine seconds after Book it, and Undo sends nothing and leaves the sheet as it was: " + J([said, early, sent().length, foot()]));
    /* N6 */
    const day = new Date(Date.now() + 8 * 36e5 - 864e5).toISOString().slice(0, 10);
    type(at("sale.day"), day); await tap("sale.book"); await second(10);
    const a6 = sent(), l6 = (k) => a6.find((b) => b.product === k) || {};
    ok(a6.length === 2 && l6("salt").total === 200 && l6("salt").unit === 100 && l6("oil").total === 40 && a6.every((b) => b.digest === "new-sale-list" && b.week === "2026-10-05" && b.mode === "deliver" && b.place === "Taman Contoh" && b.now === true && !("owes" in b) && b.on === day && b.forFriend === false)
      && a6[0].sheet && a6[0].sheet === a6[1].sheet && a6[0].rid !== a6[1].rid && J(a6.map((b) => b.delivery)) === J([20, 0]) && /Booked/.test(sheet().textContent),
      "N6 ten seconds on it leaves: a line a book off their list under one sheet, the charge on the first alone, on the day chosen: " + J(a6));
    /* N7 */
    const count = () => sent().length, n0 = count();
    await start(); await tap("sale.size", "oil-1"); await tap("sale.way", "collect"); await tap("sale.gave", "owes"); await tap("sale.book"); await tap("sale.next"); const n1 = count(), b7 = sent()[n1 - 1];
    await start(); await tap("sale.size", "oil-1"); await tap("sale.way", "collect"); await tap("sale.book"); await click(byAct(d, "vend.sheet-close")); const n2 = count();
    await start(); await tap("sale.size", "oil-1"); await tap("sale.way", "collect"); await tap("sale.book"); Object.defineProperty(d, "hidden", { configurable: true, get: () => true }); d.dispatchEvent(new w.Event("visibilitychange")); await work.quiet(); const n3 = count();
    delete d.hidden; await second(12);
    ok(J([n1 - n0, n2 - n0, n3 - n0, count() - n0]) === J([1, 2, 3, 3]) && b7.owes === true && b7.now === true && !("delivery" in b7) && !("on" in b7) && b7.place === "",
      "N7 Next sale, Close and leaving the page each send the sale that waits, once: " + J([n1 - n0, n2 - n0, n3 - n0, count() - n0, b7]));
    /* N8 */
    await start(); await tap("sale.size", "salt-3"); await tap("sale.gave", "later"); const no = foot(), own = at("sale.hour-day").options[0].textContent;
    const slot = (h) => new Date(Math.floor(Date.now() / 36e5) * 36e5 + (8 + h) * 36e5).toISOString().slice(0, 13);
    pickHour(w, sheet(), "sale.hour", slot(3)); const near = foot(); pickHour(w, sheet(), "sale.hour", slot(8)); const far = foot(); await tap("sale.book"); await second(10); const b8 = sent().pop();
    await start(); await tap("sale.size", "salt-1"); await tap("sale.gave", "later"); const small = foot(), ownS = at("sale.hour-day").options[0].textContent;
    ok(/^Check first[.] Over 250[.]00 usually needs 6 hours/.test(no) && /Book it, 310/.test(no) && /^Check first[.] That hour is less than 6 hours away[.].*Book it, 310/.test(near) && !/Check first/.test(far + small) && /They pay 60% first[.]Book it, 310/.test(far) && b8.slot === slot(8) && !("now" in b8) && b8.delivery === 20 && /Book it, 120/.test(small) && /As soon as/.test(ownS),
      "N8 not handed over, over 250 as soon as possible and an hour near are warned about and may be booked, a small one is not, and the hour goes with it: " + J([no, own, near, far, b8.slot, small, ownS]));
    /* N9 */
    assoc = true; await tap("sale.change"); await start(); const ask = foot(); await tap("sale.friend", "friend"); await tap("sale.size", "salt-1"); await tap("sale.way", "collect"); const fr = foot(); await tap("sale.book"); await second(10); const b9 = sent().pop(); assoc = false;
    ok(/Say who it is for/.test(ask) && /Book it, 120/.test(fr) && b9.forFriend === true && b9.total === 120, "N9 an associate's sale asks who it is for, and one for their customer is at the friend's figure: " + J([ask, fr, b9]));
    /* N10 */
    answers = [{ refuse: "they have five orders open already" }]; await start(); await tap("sale.size", "oil-1"); await tap("sale.way", "collect"); await tap("sale.book"); await second(10);
    const t10 = sheet().textContent, f10 = sent().pop(), key = at("sale.retry").getAttribute("data-key"); await tap("sale.retry", key); const g10 = sent().pop(), done10 = sheet().textContent;
    answers = [{ ok: true, order: { id: "20261010000000-bbbb" }, agreed: { accepted: true, handed: true, paid: true } }, { refuse: "the Desk did not answer in time" }];
    await start(); await tap("sale.same"); await tap("sale.book"); const m0 = count(); await second(10); const m1 = count(); await tap("sale.retry"); const m2 = count(), last = sent().slice(-2);
    answers = [{ refuse: "prices moved", detail: { code: "pricesMoved" } }]; await start(); await tap("sale.size", "oil-1"); await tap("sale.book"); await second(10); const moved = !at("sale.retry") && /prices have moved/.test(sheet().textContent);
    ok(/Not booked/.test(t10) && /They have five orders open already[.]/.test(t10) && g10.rid === f10.rid && /Booked[.]/.test(done10) && m1 - m0 === 2 && m2 - m1 === 1 && last[0].rid === last[1].rid && moved,
      "N10 a refused sale says why and is sent again under its own id, a sale booked in part sends the rest alone, and moved prices are entered again: " + J([t10.slice(-160), f10.rid === g10.rid, m1 - m0, m2 - m1, moved]));
    await click(byAct(d, "vend.sheet-close"));
    /* from the card */
    enter(d, "customers", "accounts"); await work.quiet(); await click(byAct(d, "acct.open", U)); await click(byAct(d.getElementById("aopen"), "acct.sale")); await work.quiet();
    ok(!!at("sale.same") && !at("sale.who"), "N4b New sale on an account's card opens with that customer chosen");
    /* N11 */
    const s11 = slot(5), full = w.__owner("(function(){ var a=act, m=makerData; act=true; makerData={orders:[1,2,3].map(function(i){ return {id:'x'+i,u:'u'+i,mode:'deliver',status:'acknowledged',qty:1,total:100,paid:100,moved:0,slot:'" + s11 + "',at:new Date().toISOString(),payments:[{at:new Date(Date.now()-36e5).toISOString(),amount:100}],history:[]}; })}; winFullRead(); var f=winFull.slice(); act=a; makerData=m; return f; })()");
    ok(J(full) === J([s11]), "N11 Order for them reads an hour with three deliveries as full, off the orders Salt Admin holds: " + J(full));
  } catch (e) { ok(false, "the New sale sheet stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }
}
