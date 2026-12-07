/* test/mod-list.mjs: A MODIFICATION TAKES THEIR PRICE FOR THE NEW SIZE (the plan's row 1a, owed from v1584). Their own price is stamped on a salt
   sale at Accept (listRM over listQty, the drafter's listStamp), and a restated size or goods takes it again for the new size off the pricing
   snapshot the drafter read (engine/apply.mjs). A Correction always did; a Modification, which restates the size and the total as newQty and
   newTotal and carries no fields, left the row stamped at its old size, while the Median stamp beside it moved (test/partner-median.mjs).
   On the frozen book, in one fold (the `modify` items of test/partner-median.mjs), their card RM 150 at 1 unit, RM 270 at 2 and RM 1,300 at 12.5:
   1. A Modification from 12.5 units to 2 stamps their card at 2, RM 270, listQty 2.
   2. A Modification of the total alone, at the same size, keeps what stood when it is under the card: RM 250 stamped stands against RM 270.
   3. A row with no stamp gains none.
   4. A row no longer salt (an oil row carrying a stamp) loses it, both keys deleted, never left holding nothing.
   5. A Modification of the total alone, at the same size, takes the card when it is under what stood: RM 290 stamped falls to RM 270, listQty 2.
      With 2, the same size keeps the lower of the card and what stood; it also proves the same size is stamped again, not only a new size.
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
    "a Modification from 12.5 units to 2 stamps their card at 2 units, RM 270, and listQty 2, never the old size's RM 1,300 at 12.5: " + J(say("s9201")));
  ok(res.ok && got("s9202").qty === 2 && got("s9202").total === 255 && got("s9202").listRM === 250 && got("s9202").listQty === 2,
    "a Modification of the total alone, at the same size, keeps what stood when it is under the card: RM 250 stamped stands against RM 270: " + J(say("s9202")));
  ok(res.ok && got("s9203").qty === 2 && !("listRM" in got("s9203")) && !("listQty" in got("s9203")),
    "a row with no stamp gains none: " + J(say("s9203")));
  ok(res.ok && got("s9204").product === "oil" && got("s9204").qty === 5 && !("listRM" in got("s9204")) && !("listQty" in got("s9204")),
    "a row no longer salt loses its stamp, both keys deleted: " + J(say("s9204")));
  ok(res.ok && got("s9205").qty === 2 && got("s9205").total === 280 && got("s9205").listRM === 270 && got("s9205").listQty === 2,
    "a Modification of the total alone, at the same size, takes the card when it is under what stood: RM 290 stamped falls to RM 270, listQty 2: " + J(say("s9205")));
}
