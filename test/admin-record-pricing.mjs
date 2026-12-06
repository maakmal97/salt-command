/* test/admin-record-pricing.mjs: SALT ADMIN RECORD, P8, PRICING IN HIS ORDER (25 Oct 2026; his canvas Salt Admin Record and his Ask G). What is proved here, red under its
 * own mutation (test/admin-record-pricing.mutations.json):
 *   1  Pricing stands in his order: Printed sizes, then Desk reminders (Their % and Partner moved to the account card on 26 Oct 2026); 06 Dec 2026, Vendors part 8: Pricing is a part of Settings, its two rows opening their forms, and Record's menu is retired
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
