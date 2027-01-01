/* test/admin-back.mjs: THE PHONE'S BACK, THE TABS AND SEE THE ORDER ON SALT ADMIN (the owner's words of 31 Dec 2026). Every code and figure is invented. Each check is red under its own mutation.
 *   B1  an order opened has one entry at the same address; Back closes it to its list, and only then leaves the place
 *   B2  the way back at the top left hands the entry back, so Back after it does not stop on the same list twice
 *   B3  an account, a chat and a vendor close on Back too
 *   B4  an order left open by going to another place is not met again: Back lands on its list
 *   B5  Customers' tab, tapped again, closes the chat, then shows Accounts; and an account open closes first
 *   B6  their page, opened by View as them, closes on Back to the account it was opened from
 *   B7  See the order after Order for them opens the owner's card of the order, their page left
 *   B8  part handed over, the pill says what is left */
import { startAt, SLIP_PUB } from "./counter-b-kit.mjs";
import { richOwnerPage, byAct } from "./maker-act.mjs";
import * as C from "../tools/stmt-crypto.mjs";

const J = JSON.stringify, U = "abcd-efgh", ISO = "2026-12-30T04:00:00.000Z";
export async function run({ ok, pageWork }) {
  const base = { u: U, product: "salt", qty: 5, total: 500, unit: 100, delivery: 0, mode: "collect", paid: 500, moved: 0, payments: [], msgs: [], at: ISO, status: "ready", history: [{ at: ISO, status: "placed", by: "customer" }, { at: ISO, status: "ready", by: "desk" }] };
  let orders = [{ ...base, id: "20261230040000-bak1", ledgerKey: "CX1-ZED|2026-12-30|500" }, { ...base, id: "20261230040000-bak2", moved: 4, movedOn: "2026-12-30", ledgerKey: "CX1-ZED|2026-12-30|501" }];
  const ck = await C.contentKey("admin-back-secret", U), list = { at: ISO, week: { monday: "2026-12-28", label: "This week" }, soon: [], digest: "back-list", products: [{ product: "salt", unit: "unit", basis: "tier", sizes: [{ q: 1, price: 100 }] }] };
  const opened = { ok: true, byMaster: true, session: "", assoc: false, card: null, wrapMaster: await C.wrapKey("fixture-master", ck), env: await C.encryptWith(ck, J({ statements: [] })), prices: Object.assign({ at: ISO, week: "2026-12-28", digest: "back-list" }, await C.encryptWith(ck, J(list))) };
  const made = { ...base, id: "20261230050000-bak3", qty: 1, total: 100, paid: 0, status: "acknowledged", ledgerKey: "CX1-ZED|2026-12-30|100" };
  const p = await richOwnerPage({ pageWork, bare: true, review: (j) => ({ ...j, orders }), extra: (route) => (route === "/open" ? opened : route === "/all/maker/slip/key" ? { ok: true, key: SLIP_PUB }
    : route === "/all/maker/customers/" + U + "/orders" ? (orders = orders.concat([made]), { ok: true, order: made, agreed: { accepted: true } }) : route === "/all/orders/" + U ? { ok: true, orders, claims: [], links: [], max: 0 } : undefined) });
  try {
    const { d, w, work } = p, H = w.history, rec = () => (H.state && H.state.rec) || 0, hash = () => w.location.hash;
    const settle = async () => { for (let i = 0; i < 4; i++) { await new Promise((r) => setTimeout(r, 15)); await work.quiet(); } };
    const tap = async (a, k, root = d) => { const c = byAct(root, a, k); if (!c) throw new Error("no " + a + " " + (k || "")); c.click(); await work.quiet(); await settle(); };
    const back = async () => { H.back(); await settle(); };
    const until = async (f) => { for (let i = 0; i < 200 && !f(); i++) { await new Promise((r) => setTimeout(r, 15)); await work.quiet(); } await settle(); }, away = () => d.getElementById("roster").hidden;
    const order = () => { const c = d.querySelector("#makerReview [data-maker-card]"); return c ? c.getAttribute("data-maker-card").slice(-4) : ""; };
    const acct = () => !!d.querySelector("#aopen [data-acct]"), chat = () => !!d.querySelector('#makerChatOpen [data-act="chat.close"]'), place = () => ["mHome", "oOrders", "oCustomers", "oVendors", "oShop"].find((x) => !d.getElementById(x).hidden);
    await work.quiet(); await settle();
    /* B1 */
    await tap("nav.orders"); await tap("part.orders.open"); const at0 = hash(), len0 = H.length; await tap("order.open", "20261230040000-bak1"); const up = [order(), rec(), hash() === at0, H.length - len0];
    await back(); const one = [order(), rec(), hash() === at0, place()]; await back(); const two = [hash(), place()];
    ok(J(up) === J(["bak1", 1, true, 1]) && J(one) === J(["", 0, true, "oOrders"]) && two[0] === "#orders" && two[1] === "oOrders", "B1 an order has its own entry, and Back closes it to its list before it leaves the part: " + J([up, one, two]));
    /* B2 */
    await tap("part.orders.open"); await tap("order.open", "20261230040000-bak1"); await tap("order.back"); const shut = [order(), rec()]; await back();
    ok(J(shut) === J(["", 0]) && hash() === "#orders", "B2 the way back at the top left takes its entry with it, so Back goes on from the list: " + J([shut, hash()]));
    /* B4 */
    await tap("part.orders.open"); await tap("order.open", "20261230040000-bak1"); await tap("nav.vendors"); const gone = [place(), rec()]; await back();
    ok(J(gone) === J(["oVendors", 0]) && place() === "oOrders" && order() === "" && rec() === 0 && hash() === "#orders/open", "B4 an order left for another place is stepped off, and Back lands on its list: " + J([gone, place(), order(), rec(), hash()]));
    /* B3 */
    await tap("nav.customers"); await tap("acct.open", U); const a1 = [acct(), rec()]; await back(); const a2 = [acct(), rec(), place()];
    await tap("part.customers.messages"); await tap("chat.open", U); const c1 = [chat(), rec()]; await back(); const c2 = [chat(), rec(), hash()];
    await tap("nav.vendors"); await tap("vend.open", "a:SP2-LUM"); const vo = () => !d.getElementById("vopen").hidden, v1 = [vo(), rec()]; await back(); const v2 = [vo(), rec(), place()];
    ok(J([a1, a2, c1, c2, v1, v2]) === J([[true, 1], [false, 0, "oCustomers"], [true, 1], [false, 0, "#customers/messages"], [true, 1], [false, 0, "oVendors"]]), "B3 an account, a chat and a vendor each close on Back to their list: " + J([a1, a2, c1, c2, v1, v2]));
    /* B5 */
    await tap("nav.customers"); await tap("part.customers.messages"); await tap("chat.open", U); const t0 = [chat(), hash()]; await tap("nav.customers"); const t1 = [chat(), hash()]; await tap("nav.customers"); const t2 = [chat(), hash()];
    await tap("acct.open", U); await tap("nav.customers"); const t3 = [acct(), hash()];
    ok(J([t0, t1, t2, t3]) === J([[true, "#customers/messages"], [false, "#customers/messages"], [false, "#customers"], [false, "#customers"]]), "B5 the tab goes up one page at a tap: the chat, then Accounts, and an account open closes first: " + J([t0, t1, t2, t3]));
    /* B6 */
    await tap("acct.open", U); await tap("acct.view-as", undefined, d.getElementById("aopen")); await until(away); const theirs = [d.getElementById("roster").hidden, rec()]; await back(); const mine = [d.getElementById("roster").hidden, acct(), rec(), hash()]; await back(); const listed = [acct(), rec()];
    ok(J([theirs, mine, listed]) === J([[true, 2], [false, true, 1, "#customers"], [false, 0]]), "B6 their page closes on Back to the account it was opened from, and Back again to the list: " + J([theirs, mine, listed]));
    /* B7 */
    await tap("acct.open", U); await tap("acct.order-for", undefined, d.getElementById("aopen")); await until(away); const o = d.querySelector('[data-t="order"]'); if (o) { o.click(); await work.quiet(); }
    await startAt(d); await work.quiet(); const m0 = d.querySelector("[data-k='mode:0']"); if (m0) { m0.click(); await work.quiet(); }
    d.getElementById("oGo").click(); await work.quiet(); d.getElementById("oPlace").click(); await work.quiet(); d.getElementById("oSee").click(); await until(() => order() === "bak3");
    ok(!d.getElementById("roster").hidden && place() === "oOrders" && order() === "bak3" && rec() === 1, "B7 See the order leaves their page and opens the owner's card of it: " + J([d.getElementById("roster").hidden, place(), order(), rec()]));
    /* B8 */
    await tap("nav.orders"); await tap("part.orders.open"); const pill = async (id) => { await tap("order.open", id); const t = byAct(d.getElementById("makerReview"), "order.handed").textContent; await tap("order.back"); return t; };
    const whole = await pill("20261230040000-bak1"), rest = await pill("20261230040000-bak2");
    ok(whole === "Handed over, 5 units" && rest === "Handed over, the last 1 unit", "B8 with four of five handed over the pill says the last one: " + J([whole, rest]));
  } catch (e) { ok(false, "Back on Salt Admin stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }
}
