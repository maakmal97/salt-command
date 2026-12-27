/* test/fold-away.mjs: WHAT IS RARELY USED IS FOLDED, NEVER GONE (his yes of 27 Dec 2026).
 *
 * A week of use showed parts of Salt Admin nobody opened. They stand under a shut head that names them, one on Settings and one on a customer's card, so the
 * screens hold what is used and everything else is one tap further.
 *   F1  Settings: Calendar, Group orders, Pricing and Practice are under Rarely used, shut, its head naming the four, and every other part stands in the list
 *   F2  each folded row still opens its own part, and each address still opens it without the fold
 *   F3  a customer's card: Give and set is shut and names its four rows, keyed by the code, and stays as he left it on the next card
 * Every assertion is red under its own mutation (test/fold-away.mutations.json). Every code and figure is invented. */
import { richOwnerPage, byAct } from "./maker-act.mjs";

const J = JSON.stringify, RARE = ["calendar", "group", "pricing", "practice"];
const settle = async (p) => { await p.work.quiet(); await new Promise((r) => setTimeout(r, 20)); };

export async function run({ ok, pageWork }) {
  const p = await richOwnerPage({ pageWork });
  try {
    byAct(p.d, "nav.shop").click(); await settle(p);
    const box = p.d.getElementById("shopRare"), head = box && byAct(box, "shop.rare"), parts = (n) => [...n.querySelectorAll("[data-part]")].map((b) => b.getAttribute("data-part"));
    const under = box ? parts(box) : [], all = parts(p.d.getElementById("shopList")), above = all.filter((k) => !under.includes(k)), says = head ? head.textContent.replace(/\s+/g, " ").trim() : "";
    ok(!!box && !box.open && J(under) === J(RARE) && J(above) === J(["hours", "points", "seen", "notice", "market", "help", "device"]) && says === "Rarely usedCalendar, Group orders, Pricing, Practice",
      "F1 Settings holds what is used, and Calendar, Group orders, Pricing and Practice stand under one shut head that names them: " + J([box && box.open, under, above, says]));
    const went = [];
    for (const k of RARE) { byAct(p.d, "part.shop." + k).click(); await settle(p); went.push([p.w.location.hash, p.d.getElementById("shopHeadT").textContent, p.d.getElementById("shopList").hidden]); byAct(p.d, "shop.back").click(); await settle(p); }
    ok(J(went) === J([["#shop/calendar", "Calendar", true], ["#shop/group", "Group orders", true], ["#shop/pricing", "Pricing", true], ["#shop/practice", "Practice", true]]), "F2 each folded row opens its own part: " + J(went));
  } finally { p.w.close(); }
  const at = [];
  for (const k of RARE) { const q = await richOwnerPage({ pageWork, hash: "#shop/" + k }); try { await settle(q); at.push(q.d.getElementById("shopHeadT").textContent); } finally { q.w.close(); } }
  ok(J(at) === J(["Calendar", "Group orders", "Pricing", "Practice"]), "F2b and each address still opens it, with the fold never touched: " + J(at));

  const c = await richOwnerPage({ pageWork });
  try {
    byAct(c.d, "nav.customers").click(); await settle(c);
    const users = [...new Set([...c.d.querySelectorAll('[data-act="acct.open"]')].map((b) => b.getAttribute("data-key")))], give = () => c.d.querySelector("#aopen details.agive"), seen = [];
    const card = async (u) => { byAct(c.d, "acct.open", u).click(); await settle(c); return give(); };
    for (const u of users) { const g = await card(u); if (g) seen.push(u); if (seen.length === 2) break; }
    const g1 = await card(seen[0]), shut = g1 && !g1.open, code = g1 && byAct(g1, "acct.give").getAttribute("data-key"), rows = g1 ? [...g1.querySelectorAll("button")].map((b) => [b.getAttribute("data-act"), b.getAttribute("data-key") === code]) : [], line = g1 && g1.querySelector(".amb-disclose__line").textContent;
    if (g1) { g1.open = true; g1.dispatchEvent(new c.w.Event("toggle")); } const g2 = await card(seen[1]), kept = g2 && g2 !== g1 && g2.open;
    if (g2) { g2.open = false; g2.dispatchEvent(new c.w.Event("toggle")); } const g3 = await card(seen[0]), back = g3 && !g3.open;
    ok(seen.length === 2 && shut && !!code && J(rows) === J([["acct.gift", true], ["acct.rewards", true], ["acct.offsets", true], ["acct.associate", true]]) && line === "Gift, Rewards, Offsets, Make an associate" && kept && back,
      "F3 a customer's card folds Give and set, naming its four rows, each keyed by their code, and the next card keeps it as he left it: " + J([seen.length, shut, rows, line, kept, back]));
  } finally { c.w.close(); }
}
