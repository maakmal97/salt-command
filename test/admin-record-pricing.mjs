/* test/admin-record-pricing.mjs: SALT ADMIN RECORD, PRICING IN HIS ORDER. What is proved here, red under its
 * own mutation (test/admin-record-pricing.mutations.json):
 *   1  Pricing stands in his order: Printed sizes, then Desk reminders (Their % and Partner are on the account card); Pricing is a part of Settings, its two rows opening their forms
 * Drawn by the maker harness (test/maker-act.mjs). */
import { richOwnerPage, byAct } from "./maker-act.mjs";

const J = JSON.stringify;

export async function run({ ok, pageWork }) {
  const p = await richOwnerPage({ pageWork });
  try {
    await p.work.quiet();
    const d = p.d;
    byAct(d, "nav.shop").click(); await p.work.quiet(); byAct(d, "part.shop.pricing").click(); await p.work.quiet();
    const order = [...d.querySelectorAll('[data-in="shop.pricing"] .amb-settings__list [data-act]')].map((r) => r.getAttribute("data-act"));
    ok(J(order) === J(["shop.sizes", "shop.reminders"]), "Settings, Pricing stands as Printed sizes, then Desk reminders, and draws no row for Their % or Partner: " + J(order));
  } finally { p.w.close(); }
}
