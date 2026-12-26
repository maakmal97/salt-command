/* test/mod-list.mjs: A MODIFICATION TAKES THEIR PRICE FOR THE NEW SIZE. Their own price is stamped on a salt
   sale at Accept (listRM over listQty, the drafter's listStamp), and a restated size or goods takes it again for the new size off the pricing
   snapshot the drafter read (engine/apply.mjs). A Correction does it, and so must a Modification, which restates the size and the total as
   newQty and newTotal and carries no fields, or the row stays stamped at its old size while the Median stamp beside it moves
   (test/partner-median.mjs).
   On the frozen book, in one fold (the `modify` items of test/partner-median.mjs), their card 150 at 1 unit, 270 at 2 and 1,300 at 12.5:
   1. A Modification from 12.5 units to 2 stamps their card at 2, 270, listQty 2.
   2. A Modification of the total alone, at the same size, keeps what stood when it is under the card: 250 stamped stands against 270.
   3. A row with no stamp gains none.
   4. A row no longer salt (an oil row carrying a stamp) loses it, both keys deleted, never left holding nothing.
   5. A Modification of the total alone, at the same size, takes the card when it is under what stood: 290 stamped falls to 270, listQty 2.
      With 2, the same size keeps the lower of the card and what stood; it also proves the same size is stamped again, not only a new size.
   THE LAPTOP'S FINDING OF 12 DEC 2026: where no price can be read for the size, the stamp was deleted. It stands now, by both kinds of step:
   6. A Modification, and a Correction, from 12.5 units to 3, a size with no card and no way to price it: 1,300 at 12.5 stands.
   7. The total alone, for a customer with no cards at all: 250 at 2 stands.
   8. Put back to 12.5 after 6, the stamp is whole again at 1,300; and a card read at the next size takes over, 270 at 2.
   9. Moved to somebody else with no card, the stamp goes: it was never their price. To the same person's -R account, it stands.
  10. No longer salt with no card, and by a Correction, it goes as in 4.
   AND THE SECOND OF THAT DAY'S: a row moved to somebody else at the same size kept the lower of the two people's prices.
  11. Moved from CX1-ZED (250 stamped) to CX3-ZED, whose card at 2 is 280, it takes 280, by the party or by the associate alone.
  12. Moved back by hand (no undo reads a move), it takes the first owner's card again, 270, never the 280 it held meanwhile nor their lower.
  13. With no snapshot to hand the move still drops a price that was never theirs.
   Every code is invented. Mutations: test/mod-list.mutations.json. */
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { frozenBook } from "./frozen.mjs";

export async function run({ ok }) {
  const J = JSON.stringify;
  const REPO = join(import.meta.dirname, "..");
  const ENG = await import("../engine/apply.mjs"), { nextRid } = await import("../tools/rid.mjs"), { sortBook } = await import("../tools/sort-ledger.mjs");
  const FOLD = await import(pathToFileURL(join(REPO, "tools", "fold.mjs")).href + "?modlist");
  const PRICING = { v: "v900", byProduct: { salt: { stockCost: 60, floors: {}, sizes: [1, 2, 12.5], cards: { "CX1-ZED": [[1, 150], [2, 270], [12.5, 1300]] } } } };
  const ctx = Object.create(FOLD.planCtx, { nextRid: { value: nextRid }, sortBook: { value: sortBook }, reward: { value: null }, today: { value: "2031-01-09" }, pricing: { value: PRICING } });
  const fb = frozenBook();
  fb.roster.push("CX1-ZED");
  const row = (rid, more) => Object.assign({ rid, customer: "CX1-ZED", product: "salt", date: "2031-01-02", qty: 12.5, total: 1300, cash: 0, deliveredQty: 0, listRM: 1300, listQty: 12.5 }, more);
  const bare = row("s9203");
  delete bare.listRM; delete bare.listQty;
  fb.sales.push(row("s9201"), row("s9202", { qty: 2, total: 260, listRM: 250, listQty: 2 }), bare, row("s9204", { product: "oil", qty: 10, total: 130, listRM: 120, listQty: 10 }),
    row("s9205", { qty: 2, total: 290, listRM: 290, listQty: 2 }));
  const modify = (id, rid, newQty, newTotal) => ({ id, status: "approved", collection: "sales", amends: rid, amendKind: "Modification", row: {},
    entry: { at: id, payload: { mode: "amend", kind: "Modification", direction: "SELL", date: "2031-01-03", newQty, newTotal } } });
  const T = (k) => "2031-01-03T0" + k + ":00:00.000Z";
  const res = ENG.applyBatch(fb, { ok: true, count: 5, approved: [modify(T(1), "s9201", 2, 260), modify(T(2), "s9202", 2, 255), modify(T(3), "s9203", 2, 260), modify(T(4), "s9204", 5, 65),
    modify(T(5), "s9205", 2, 280)] }, { version: "v9999", rows: {} }, ctx);
  const got = (rid) => (res.ok ? res.book.sales.find((s) => s.rid === rid) : null) || {};
  const say = (rid) => (res.ok ? [got(rid).product, got(rid).qty, got(rid).total, got(rid).listRM, got(rid).listQty, "listRM" in got(rid), "listQty" in got(rid)] : res.problems || res.refused);
  ok(res.ok && got("s9201").qty === 2 && got("s9201").total === 260 && got("s9201").listRM === 270 && got("s9201").listQty === 2,
    "a Modification from 12.5 units to 2 stamps their card at 2 units, 270, and listQty 2, never the old size's 1,300 at 12.5: " + J(say("s9201")));
  ok(res.ok && got("s9202").qty === 2 && got("s9202").total === 255 && got("s9202").listRM === 250 && got("s9202").listQty === 2,
    "a Modification of the total alone, at the same size, keeps what stood when it is under the card: 250 stamped stands against 270: " + J(say("s9202")));
  ok(res.ok && got("s9203").qty === 2 && !("listRM" in got("s9203")) && !("listQty" in got("s9203")),
    "a row with no stamp gains none: " + J(say("s9203")));
  ok(res.ok && got("s9204").product === "oil" && got("s9204").qty === 5 && !("listRM" in got("s9204")) && !("listQty" in got("s9204")),
    "a row no longer salt loses its stamp, both keys deleted: " + J(say("s9204")));
  /* 6 to 10, a batch of their own */
  const fb2 = frozenBook();
  fb2.roster.push("CX1-ZED", "CX2-ZED");
  fb2.sales.push(row("s9211"), row("s9212"), row("s9213", { customer: "CX2-ZED", qty: 2, total: 260, listRM: 250, listQty: 2 }), row("s9214"), row("s9215"),
    row("s9216"), row("s9217", { customer: "CX2-ZED" }), row("s9218"));
  const correct = (id, rid, fields) => ({ id, status: "approved", collection: "sales", amends: rid, amendKind: "Correction", row: {},
    entry: { at: id, payload: { mode: "amend", kind: "Correction", direction: "SELL", date: "2031-01-03", fields } } });
  const steps = [modify(T(1), "s9211", 3, 330), correct(T(2), "s9212", { qty: 3, total: 330 }), correct(T(3), "s9213", { total: 255 }),
    modify(T(4), "s9214", 3, 330), modify(T(5), "s9215", 3, 330), correct(T(6), "s9216", { party: "CX2-ZED" }), correct(T(7), "s9217", { party: "CX2-ZED-R" }), correct(T(8), "s9218", { product: "oil" })];
  const one = ENG.applyBatch(fb2, { ok: true, count: steps.length, approved: steps }, { version: "v9999", rows: {} }, ctx);
  const two = one.ok ? ENG.applyBatch(one.book, { ok: true, count: 2, approved: [correct("2031-01-04T04:00:00.000Z", "s9214", { qty: 12.5, total: 1300 }),
    modify("2031-01-04T05:00:00.000Z", "s9215", 2, 260)] }, { version: "v9998", rows: {} }, ctx) : one;
  const g2 = (rid) => (two.ok ? two.book.sales.find((s) => s.rid === rid) : null) || {};
  const s2 = (...rids) => J(two.ok ? rids.map((x) => [g2(x).customer, g2(x).product, g2(x).qty, g2(x).total, g2(x).listRM, g2(x).listQty]) : two.problems || two.refused);
  const holds = (rid, qty, listRM, listQty) => g2(rid).qty === qty && g2(rid).listRM === listRM && g2(rid).listQty === listQty;
  const bareRow = (rid) => !!g2(rid).rid && !("listRM" in g2(rid)) && !("listQty" in g2(rid));
  ok(holds("s9211", 3, 1300, 12.5), "a Modification to a size no price can be read for keeps their price at the size it was taken, 1,300 at 12.5: " + s2("s9211"));
  ok(holds("s9212", 3, 1300, 12.5), "and so does a Correction: " + s2("s9212"));
  ok(holds("s9213", 2, 250, 2) && g2("s9213").total === 255, "a restated total for a customer with no cards keeps it, 250 at 2: " + s2("s9213"));
  ok(holds("s9214", 12.5, 1300, 12.5) && holds("s9215", 2, 270, 2),
    "put back to its first size the price is whole again, and the next size with a card takes that card: " + s2("s9214", "s9215"));
  ok(g2("s9216").customer === "CX2-ZED" && bareRow("s9216"), "moved to somebody else with no card, the price goes, since it was never theirs: " + s2("s9216"));
  ok(g2("s9217").customer === "CX2-ZED-R" && holds("s9217", 12.5, 1300, 12.5), "moved to the same person's -R account it stands, the price being theirs: " + s2("s9217"));
  ok(g2("s9218").product === "oil" && bareRow("s9218"), "corrected off salt, the price goes: " + s2("s9218"));
  /* 11 to 13 */
  const P3 = JSON.parse(J(PRICING));
  P3.byProduct.salt.cards["CX3-ZED"] = [[2, 280]];
  const ctx3 = Object.create(ctx, { pricing: { value: P3 } }), ctxNone = Object.create(ctx, { pricing: { value: null } });
  const fold = (book, xs, cx) => ENG.applyBatch(JSON.parse(J(book)), { ok: true, count: xs.length, approved: xs }, { version: "v9999", rows: {} }, cx);
  const fb3 = frozenBook();
  fb3.roster.push("CX1-ZED", "CX2-ZED", "CX3-ZED");
  const small = { qty: 2, total: 260, listRM: 250, listQty: 2 };
  fb3.sales.push(row("s9221", small), row("s9222", small));
  const of = (x, rid) => (x.ok ? x.book.sales.find((s) => s.rid === rid) : null) || {};
  const tell = (x, ...rids) => J(x.ok ? rids.map((q) => [of(x, q).customer, of(x, q).qty, of(x, q).listRM, of(x, q).listQty]) : x.problems || x.refused);
  const go = [correct(T(1), "s9221", { party: "CX3-ZED" }), correct(T(2), "s9222", { stream: "R2", assoc: "CX3-ZED" })];
  const r11 = fold(fb3, go, ctx3), a11 = of(r11, "s9221"), b11 = of(r11, "s9222");
  ok(a11.customer === "CX3-ZED" && a11.listRM === 280 && a11.listQty === 2, "moved to somebody else at the same size it takes their card, 280, never the first one's lower 250: " + tell(r11, "s9221"));
  ok(b11.customer === "CX3-ZED-R" && b11.listRM === 280 && b11.listQty === 2, "and so when only the associate is corrected: " + tell(r11, "s9222"));
  const r12 = r11.ok ? fold(r11.book, [correct("2031-01-04T01:00:00.000Z", "s9221", { party: "CX1-ZED" })], ctx3) : r11, a12 = of(r12, "s9221");
  ok(a12.customer === "CX1-ZED" && a12.listRM === 270 && a12.listQty === 2, "moved back by hand it takes the first owner's card, 270: " + tell(r12, "s9221"));
  const r13 = fold(fb3, go.slice(0, 1), ctxNone), a13 = of(r13, "s9221");
  ok(a13.customer === "CX3-ZED" && !("listRM" in a13) && !("listQty" in a13), "with no snapshot to hand a moved row still drops a price that was never theirs: " + tell(r13, "s9221"));
  ok(res.ok && got("s9205").qty === 2 && got("s9205").total === 280 && got("s9205").listRM === 270 && got("s9205").listQty === 2,
    "a Modification of the total alone, at the same size, takes the card when it is under what stood: 290 stamped falls to 270, listQty 2: " + J(say("s9205")));
}
