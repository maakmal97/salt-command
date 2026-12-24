/* test/placed-figure.mjs: NEVER "PLACED AT 0". An order past the list was asked for and placed at no figure, so
   once he prices it there is nothing it was placed at: the Counter's Bill read "Set when we confirmed it. You placed it at 0.00" under its Goods,
   his Accept for their yes read "You placed it at 0.00" beside the goods, and Salt Admin's Bill drew "They placed it at 0.00". Each now says it
   only of an order placed at a figure, and one placed at 200 and priced at 160 still says it on each. Drawn in the Counter's own page and Salt
   Admin's (the maker harness, test/maker-act.mjs); every code, username and order id is invented. Its mutations: ./placed-figure.mutations.json */
import { webcrypto } from "node:crypto";
import { richOwnerPage, byAct, enter } from "./maker-act.mjs";

const wait = async (f) => { for (let i = 0; i < 200 && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return f(); };

export async function run({ ok, pageWork }) {
  const { landingPage } = await import("../stmt/page.js"), C = await import("../tools/stmt-crypto.mjs"), { JSDOM } = await import("jsdom");
  const W = await import("../stmt/words.js");
  const H = 36e5, soon = new Date(Date.now() + 20 * H).toISOString();
  const U = "pfab-cdef", PASS = "fixture-pass-placed-0", ck = await C.contentKey("test-secret", U);
  const base = { product: "salt", mode: "collect", delivery: 0, moved: 0, paid: 0, msgs: [], payments: [] };
  const hist = (at, agreed) => [{ at, status: "placed", by: "customer" }].concat(agreed ? [{ at, status: "acknowledged", by: "desk" }] : []);
  const PRICED = "20261221010000-pfpr", PAST = "20261221010100-pfpa", OFFER = "20261221010200-pfof", OFFER0 = "20261221010300-pfoz";
  const ORDERS = [
    { ...base, id: PRICED, at: "2026-12-21T01:00:00Z", status: "acknowledged", qty: 2, total: 160, asked: 200, history: hist("2026-12-21T01:00:00Z", true) },
    { ...base, id: PAST, at: "2026-12-21T01:01:00Z", status: "acknowledged", qty: 40, total: 1200, asked: 0, history: hist("2026-12-21T01:01:00Z", true) },
    { ...base, id: OFFER, at: "2026-12-21T01:02:00Z", status: "placed", qty: 2, unit: 100, total: 200, history: hist("2026-12-21T01:02:00Z"),
      price: { state: "offered", from: "accept", total: 220, delivery: 0, until: soon } },
    { ...base, id: OFFER0, at: "2026-12-21T01:03:00Z", status: "placed", qty: 40, total: 0, history: hist("2026-12-21T01:03:00Z"),
      price: { state: "offered", from: "accept", total: 1200, delivery: 0, until: soon } }];
  const body = { ok: true, wrap: await C.wrapKey(PASS, ck), session: "sess-placed-0",
    env: await C.encryptWith(ck, JSON.stringify({ statements: [{ issued: "2026-12-01", label: "December", body: "<p>Statement</p>" }] })) };
  let work = null;
  const dom = new JSDOM(landingPage(U, "nplaced", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
    try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
    win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
    win.fetch = async (path, init) => {
      const p = String(path), m = (init && init.method) || "GET", reply = (status, b) => ({ ok: status === 200, status, type: "basic", json: async () => b });
      if (p === "/open") return reply(200, body);
      if (p === "/orders" && m === "GET") return reply(200, { ok: true, orders: ORDERS });
      return reply(404, { ok: false });
    };
    if (pageWork) work = pageWork(win);
  } });
  try {
    const w = dom.window, d = w.document;
    d.getElementById("un").value = U; d.getElementById("pw").value = PASS;
    d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
    await wait(() => d.querySelector("#pOrder [data-olist]"));
    if (work) await work.quiet();
    const openRow = async (id) => {
      const later = d.querySelector("#pOrder .olater");
      if (!d.querySelector('#pOrder [data-row="' + id + '"]') && later && later.getAttribute("aria-expanded") !== "true") later.click();
      const row = await wait(() => d.querySelector('#pOrder [data-row="' + id + '"]'));
      if (!row) return null;
      row.click();
      return wait(() => { const s = d.querySelector("#pOrder .oscreen"); return s && s.querySelector('[data-part="money"]') ? s : null; });
    };
    const goods = (s) => { const r = s && [...s.querySelectorAll('[data-part="money"] .amb-setting')].find((x) => /Goods/.test(x.textContent));
      return r ? r.textContent.replace(/\s+/g, " ").trim() : "(no Goods line)"; };
    const sP = await openRow(PRICED), gP = goods(sP);
    const sA = await openRow(PAST), gA = goods(sA);
    ok(/160/.test(gP) && /Set when we confirmed it\. You placed it at 200/.test(gP) && /1,?200/.test(gA) && !/placed it at/.test(gA) && !/(?<![\d,.])0\.00/.test(gA),
      "on the Counter's Bill, an order placed at 200 and priced at 160 says what they placed it at under its Goods; one past the list priced at 1,200 says nothing of it, never 0.00: "
      + JSON.stringify({ priced: gP, past: gA }));
    const sO = await openRow(OFFER), tO = sO ? sO.textContent.replace(/\s+/g, " ") : "(their order screen did not draw)";
    const sZ = await openRow(OFFER0), tZ = sZ ? sZ.textContent.replace(/\s+/g, " ") : "(their order screen did not draw)";
    ok(tO.includes(W.EN["np.cAsk"]) && /You placed it at 200/.test(tO) && tZ.includes(W.EN["np.cAsk"]) && /1,?200/.test(tZ) && !/placed it at/.test(tZ),
      "his Accept for their yes says the goods beside what they placed it at, 200; on an order past the list it shows the goods alone, never placed at 0.00: "
      + JSON.stringify({ offer: tO.slice(0, 300), past: tZ.slice(0, 300) }));
  } finally { dom.window.close(); }

  /* SALT ADMIN'S BILL, the same two agreed orders */
  const extra = [
    { u: "abcd-efgh", product: "salt", delivery: 0, paid: 0, msgs: [], payments: [], history: [], id: "ord-q1", status: "acknowledged", mode: "collect", qty: 2, total: 160, asked: 200 },
    { u: "abcd-efgh", product: "salt", delivery: 0, paid: 0, msgs: [], payments: [], history: [], id: "ord-q2", status: "acknowledged", mode: "collect", qty: 40, total: 1200, asked: 0 }];
  const p = await richOwnerPage({ pageWork, review: (j) => { j.orders = (j.orders || []).concat(extra.map((x) => Object.assign({}, x))); return j; } });
  try {
    await p.work.quiet();
    /* an agreed order with nothing waiting on him stands in Orders' Open part */
    enter(p.d, "orders", "open"); await p.work.quiet();
    const cardOf = (id) => [...p.d.querySelectorAll("#makerReview [data-maker-card]")].find((c) => c.getAttribute("data-maker-card") === id) || null;
    const asked = async (id) => { const r = byAct(p.d, "order.open", id); if (r) r.click(); await p.work.quiet(); const c = cardOf(id);
      if (!c) return "(no card)"; const row = c.querySelector("[data-asked]"); return row ? row.textContent.replace(/\s+/g, " ").trim() : ""; };
    const q1 = await asked("ord-q1"), q2 = await asked("ord-q2");
    ok(/They placed it at/.test(q1) && /200/.test(q1) && q2 === "",
      "on Salt Admin's Bill, an order placed at 200 and priced at 160 draws They placed it at 200; one past the list draws no such line: " + JSON.stringify({ q1, q2 }));
  } catch (e) { ok(false, "Salt Admin's Bill stopped on an error: " + (e && e.message)); } finally { p.w.close(); }
}
