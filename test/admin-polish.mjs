/* test/admin-polish.mjs: SALT ADMIN'S POLISH (docs/POLISH.md A1 to A7, his yes of 26 Dec 2026).
 * What is proved here, each check red under its own mutation (test/admin-polish.mutations.json): the ledes, the rows' cards and thumbs, an open record's
 * head, Settings' list and what its rows say, Approve's filled pill, and the list alone with nothing open. */
import { richOwnerPage, byAct, enter } from "./maker-act.mjs";
import { SITE_CSS } from "../stmt/statement-css.js";
const t = (e) => (e ? e.textContent.trim() : ""), J = JSON.stringify;

export async function run({ ok, pageWork }) {
  const p = await richOwnerPage({ pageWork });
  try {
    const d = p.d, go = async (pl, pa) => { enter(d, pl, pa); await p.work.quiet(); }, tap = async (e) => { if (e) e.click(); await p.work.quiet(); };
    await p.work.quiet();
    /* A1 */
    const lede = {};
    for (const [pl, pa, id] of [["orders", "todo", "makerReviewStatus"], ["customers", "accounts", "mFoot"], ["customers", "messages", "makerChatStatus"]]) {
      await go(pl, pa); const b = d.getElementById(id);
      lede[id] = [t(b.querySelector(".amb-lede__figure")), t(b.querySelector(".amb-lede__line")), !!b.closest(".amb-lede--beside")];
    }
    ok(Object.values(lede).every(([f, l, b]) => /^[0-9][0-9,.]*$/.test(f) && /^[a-z]/.test(l) && /[.]$/.test(l) && b), "Orders, Customers and Messages each lead with one figure and its line: " + J(lede));
    await go("orders", "approve");
    ok(!d.querySelector("#makerReviewStatus .amb-lede__figure") && t(d.getElementById("makerReviewStatus")) === "Rows to approve", "a part's name is words alone, never a figure");
    /* A5 */
    const ap = d.querySelector('#makerDrafts [data-act="draft.approve"]'), rj = d.querySelector('#makerDrafts [data-act="draft.reject"]');
    ok(!!ap && !ap.classList.contains("amb-pill--quiet") && rj.classList.contains("amb-pill--quiet") && ap.getAttribute("aria-pressed") === "false", "on a card not decided Approve is the filled pill and Reject the quiet one, neither chosen");
    await tap(rj);
    ok(d.querySelector('#makerDrafts [data-act="draft.approve"]').classList.contains("amb-pill--quiet") && !d.querySelector('#makerDrafts [data-act="draft.reject"]').classList.contains("amb-pill--quiet"), "once Reject is chosen the fill is Reject's");
    await tap(d.querySelector('[data-act="approve.clear"]'));
    /* A2 */
    await go("orders", "todo");
    const orows = [...d.querySelectorAll('#makerOrderList section[data-in="orders.todo"] li.ordcard')];
    ok(orows.length > 2 && orows.every((r) => r.parentElement.matches("ul.amb-list--card")) && orows.some((r) => r.querySelector(".ordrow > .amb-thumb"))
      && !orows.some((r) => / Sale$/.test(t(r.querySelector(".amb-row__sub")))) && orows.filter((r) => r.querySelector(".ordrow").getAttribute("data-key").startsWith("lot:")).every((r) => / Purchase$/.test(t(r.querySelector(".amb-row__sub")))),
      "an order is a row on a card by its shape, and only a purchase says its side: " + orows.map((r) => t(r.querySelector(".amb-row__sub"))).join(" | "));
    await go("customers", "accounts");
    const arows = [...d.querySelectorAll("#rlist li[data-u]")];
    ok(arows.length > 1 && arows.every((r) => r.parentElement.matches("ul.amb-list--card") && t(r.querySelector(".arow__open > .amb-thumb--round")) === t(r.querySelector(".acode")).slice(0, 2).toUpperCase()),
      "an account is a row on a card, its round thumb its code's first two letters");
    /* A6 and A3 */
    const split = d.querySelector("#oAccts > .asplit");
    ok(split.classList.contains("amb-split--alone") && d.getElementById("aopen").hidden, "with nothing open the list stands alone");
    await tap(d.querySelector('#rlist [data-act="acct.open"]'));
    const head = d.querySelector("#aopen > header.arec");
    ok(!split.classList.contains("amb-split--alone") && !!head && !!head.querySelector('button[data-act="acct.back"]') && t(head.querySelector("h2")) !== "", "an account opened gives the panes back, its head the way back and who it is: " + t(head));
    await tap(byAct(d, "acct.back"));
    ok(split.classList.contains("amb-split--alone"), "and going back stands the list alone again");
    await go("orders", "todo"); const os = d.getElementById("oSplit"), a0 = os.classList.contains("amb-split--alone");
    await tap(d.querySelector('#makerOrderList [data-act="order.open"][data-key="ord-p3"]'));
    const card = d.querySelector("#makerReview .ocard"), kids = card ? [...card.children].map((c) => c.classList) : [], at = (c) => kids.findIndex((k) => k.contains(c));
    ok(a0 && !os.classList.contains("amb-split--alone") && at("odecide") > 0 && at("odecide") < at("ordsteps"), "a placed order opens on its figures, its steps after them: " + kids.map((k) => k[0]).join());
    /* A4 */
    await go("shop", ""); await tap(byAct(d, "nav.shop"));
    const say = Object.fromEntries([...d.querySelectorAll("#shopList [data-shopval]")].map((n) => [n.getAttribute("data-shopval"), t(n)]));
    ok(/^(Open|Closed|Paused)/.test(say.hours) && /^(None|[0-9]+)$/.test(say.points) && /up$/.test(say.notice) && say.pricing && say.help, "Settings' rows say what each part is set to: " + J(say));
    const css = SITE_CSS.replace(/\s+/g, " ");
    ok(/@container amb \(max-width: 719[.]98px\) \{ [.]adm [.]aplace:has\([.]open:not\(\[hidden\]\)\) > :is\([.]amb-hero, [.]amb-head, [.]amb-lede\)[^}]*display: none/.test(css), "on a phone the place's title, parts and lede give way to an open record");
    /* A7: one whole row stands over the bar on a phone held sideways, so the first head of each list is a reader's alone; the rule names heads the page draws */
    const side = (/@media \(max-height: 479[.]98px\) and \(max-width: 959[.]98px\) \{ (.*?) \{ position: absolute; width: 1px;[^}]*clip: rect/.exec(css) || ["", ""])[1].replace(/\.adm /g, "");
    await go("customers", "messages"); await go("vendors", "vendors"); await p.work.quiet();
    const firsts = side ? [...d.querySelectorAll(side)] : [];
    ok(["rlist", "makerChatList"].every((id) => firsts.filter((h) => h.closest("#" + id)).length === 1) && /#vlist/.test(side) && firsts.every((h) => t(h) !== ""), "held sideways the first head of Accounts, Messages and Vendors gives its room to the row, once a list, and is still read: " + J([side, firsts.map(t)]));
    const low = (/@media \(max-height: 379[.]98px\) and \(max-width: 959[.]98px\) \{(.*?)\} \}/.exec(css) || ["", ""])[1], hits = [...low.matchAll(/([^{}]+) \{/g)].map((m) => m[1].trim());
    ok(hits.length === 6 && hits.every((h) => !!d.querySelector(h.replace(/^[.]adm /, ""))) && /@media \(max-height: 339[.]98px\) and \(max-width: 959[.]98px\) \{ [.]adm [.]aplace > [.]amb-hero \{ position: absolute;/.test(css)
      && /and \(max-width: 719[.]98px\) \{ [.]adm [.]ordcard > [.]amb-row__trail \{ flex-direction: row;/.test(css), "a shorter phone held sideways draws the rooms in and, under 340px, gives up the title's line, each rule naming what the page draws: " + J(hits));
    ok(/[.]olater, [.]paywhat \{[^}]*letter-spacing: 0; text-transform: none; \}/.test(css), "the Counter's two fold heads, the earlier orders and What this pays, are in sentence case");
  } catch (e) { ok(false, "admin-polish stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }
}
