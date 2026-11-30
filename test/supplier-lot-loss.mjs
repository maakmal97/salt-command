/* test/supplier-lot-loss.mjs: A SUPPLIER'S LOSS ON A LOT (30 Nov 2026, his answers when SD4-KB took RM 650 on 22 Nov and sent nothing:
 * written off at once, no ladder; Fable's design: the book's one supplierReceivable stays one object, and every other defaulted lot paid
 * for is read off its own row). Each check red under its own mutation (test/supplier-lot-loss.mutations.json), on invented lots, a fixture
 * lot in the desk and the frozen and live books:
 *   L1 the engine: of the object's own lot, a second paid default, an unpaid default, a cancelled paid lot and a live one, one loss, the
 *      cash that left, dated by the lot and by its Default step
 *   L2 the walk carries it, salt's beside the object and another book's on its own; the object's lot is never counted twice
 *   L3 the P&L: a salt lot raises salt's impairment by its cash, and oil's not at all
 *   L4 the month: its provision rises in full at age nought, no ladder
 *   L5 Rules shows it as its own Supplier default block, after the object's, with oil in view
 *   L6 the receivables reading counts it as money out with others
 *   L7 on the frozen and the live book, the object and the lot losses together are the cash of every defaulted lot */
import { frozenBook, liveBook } from "./frozen.mjs";

const J = JSON.stringify;

export async function run({ ok }) {
  const E = (await import("../engine/position.mjs")).default;

  /* L1 */
  const sr = { party: "SZ9-OBJ", amount: 750, since: "2026-07-08", status: "writtenOff", writtenOffOn: "2026-07-31" };
  const lots = [
    { rid: "p901", supplier: "SZ9-OBJ", date: "2026-07-08", qty: 12.5, total: 750, status: "paid", defaulted: true },
    { rid: "p902", supplier: "SZ9-TWO", date: "2026-11-22", qty: 12.5, total: 700, cash: 650, status: "paid", defaulted: true, defaultedOn: "2026-11-30" },
    { rid: "p903", supplier: "SZ9-NIL", date: "2026-11-23", qty: 12.5, total: 650, cash: 0, status: "unpaid", defaulted: true, defaultedOn: "2026-11-30" },
    { rid: "p904", supplier: "SZ9-CAN", date: "2026-11-24", qty: 12.5, total: 650, cash: 650, status: "paid", cancelled: true, cancelledOn: "2026-11-25" },
    { rid: "p905", supplier: "SZ9-LIV", date: "2026-11-01", receivedOn: "2026-11-01", qty: 12.5, receivedQty: 12.5, total: 650, cash: 650, status: "paid" }];
  const one = E.supplierLosses(lots, sr);
  ok(J(one) === J([{ rid: "p902", party: "SZ9-TWO", amount: 650, since: "2026-11-22", writtenOffOn: "2026-11-30" }]),
    "L1 of the object's own lot, a second paid default, an unpaid default, a cancelled lot and a live one, one loss: the RM 650 that left, not the RM 700 agreed: " + J(one));

  /* L2 */
  const I = (purchases, isSalt) => ({ sales: [], purchases, opening: { qty: 0, costPerKg: null, stated: null, uncounted: true }, isSalt, loanUnits: 0,
    counted: null, today: "2026-11-30", supplierReceivable: isSalt ? sr : null, refunds: [], wavgBuyPrev: 0 });
  const salt = E.walk(I(lots, true)), oil = E.walk(I([Object.assign({}, lots[1], { rid: "p906", product: "oil" })], false));
  ok(salt.supLostRM === 650 && salt.supLost.length === 1 && salt.supLost[0].rid === "p902" && salt.supRecovGross === 750
    && oil.supLostRM === 650 && oil.supLost[0].rid === "p906" && oil.supRecovGross === 0,
    "L2 the walk carries the loss, salt's beside the object's RM 750 and never the object's lot again, and another book's on its own: "
      + J({ salt: [salt.supLostRM, salt.supLost.map((l) => l.rid), salt.supRecovGross], oil: [oil.supLostRM, oil.supRecovGross] }));

  /* L3 to L6: a fixture salt lot in the desk, dated today, paid RM 650 and never sent */
  const { openMaster } = await import("../tools/payload.mjs");
  const { w } = await openMaster();
  function probe() {
    const T = (e) => e.textContent.replace(/\s+/g, " ").trim(), today = TODAY.toISOString().slice(0, 10), mo = today.slice(0, 7);
    const read = () => {
      setProdView("oil");
      const oilImp = ifrsPL("oil").supImp, d = document.createElement("div");
      d.innerHTML = tabOverview();
      setProdView("salt");
      const fr = finRows().find((x) => x[0] === mo), sig = pxSignalsNow().rows.find((x) => x.k === "Receivables");
      return { salt: ifrsPL("salt").supImp, oil: oilImp, prov: fr ? +fr[1].provSup.toFixed(2) : 0, exp: sig ? sig.read : "",
        def: [].map.call(d.querySelectorAll(".pend.def h3"), T) };
    };
    const n0 = BASE_PURCHASES.length, prod0 = PROD;
    queue = []; applyOverlay();
    const before = read();
    BASE_PURCHASES.push({ rid: "zLL1", supplier: "SZ9-LLA", date: today, qty: 12.5, total: 650, cash: 650, status: "paid", paidOn: today, defaulted: true, defaultedOn: today });
    try { applyOverlay(); return { before, after: read(), today }; }
    finally { BASE_PURCHASES.length = n0; applyOverlay(); PROD = prod0; recompute(); }
  }
  const v = JSON.parse(w.eval("JSON.stringify((" + probe.toString() + ")())"));
  const rm = (s) => { const m = /^RM ([\d,.]+) out with others/.exec(s || ""); return m ? +m[1].replace(/,/g, "") : null; };
  ok(+(v.after.salt - v.before.salt).toFixed(2) === 650 && v.after.oil === v.before.oil,
    "L3 a salt lot lost raises salt's impairment of prepayments by its RM 650, and oil's not at all: " + J([v.before.salt, v.after.salt, v.before.oil, v.after.oil]));
  ok(+(v.after.prov - v.before.prov).toFixed(2) === 650,
    "L4 the month it was paid in carries the RM 650 in full at age nought, no ladder: " + J([v.today, v.before.prov, v.after.prov]));
  ok(v.before.def.length === 1 && v.after.def.length === 2 && v.after.def[0] === v.before.def[0] && /written off$/.test(v.after.def[0])
    && v.after.def[1] === "Supplier default: SZ9-LLA RM 650 written off",
    "L5 Rules shows the lot as its own Supplier default block, after the object's, with oil in view: " + J([v.before.def, v.after.def]));
  ok(rm(v.before.exp) != null && +(rm(v.after.exp) - rm(v.before.exp)).toFixed(2) === 650,
    "L6 the receivables reading counts the RM 650 as money out with others: " + J([v.before.exp, v.after.exp]));
  try { w.close(); } catch (e) { /* best effort */ }

  /* L7 */
  for (const [name, b] of [["frozen", frozenBook()], ["live", liveBook()]]) {
    const obj = b.supplierReceivable || null, books = [...new Set((b.purchases || []).map((p) => p.product || "salt"))];
    const lost = books.reduce((a, p) => a + E.supplierLosses(b.purchases.filter((x) => (x.product || "salt") === p), p === "salt" ? obj : null)
      .reduce((s, l) => s + l.amount, 0), 0);
    const cash = (b.purchases || []).filter((p) => p.defaulted).reduce((a, p) => a + E.poCash(p), 0);
    ok(Math.abs((obj ? +obj.amount : 0) + lost - cash) < 0.005,
      "L7 on the " + name + " book the object and the lot losses together are the cash of every defaulted lot: " + J({ object: obj && obj.amount, lost, cash }));
  }
}
