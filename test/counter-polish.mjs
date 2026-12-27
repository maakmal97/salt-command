/* test/counter-polish.mjs: THE COUNTER'S PLACES OPEN ON THEIR PURPOSE (26 Dec 2026; docs/STATEMENTS.md, "The polish of 26 Dec 2026").
 *
 * Each check observes a signed-in page's window (the kit's, jsdom), at the desk's width and with the window narrowed to a phone's; the geometry itself
 * is measured in a real browser. Proved red by test/counter-polish.mutations.json. Every account, code and figure here is invented.
 *   P1  one Pay, under its figure at every width, with nothing over the tabs; live on a locked account (27 Dec 2026: the dock's bar of 26 Dec, and the foot
 *       beside it, are gone)
 *   P2  Open is said once, and the username on Account alone
 *   P3  Shop: one line over the list, holding the whole delivery sentence; a card led by its price
 *   P4  Orders leads with what is owed, New order in the lede through every redraw, the list alone until an order opens
 *   P5  the Pay sheet says its figure in the title and on the row that copies it, nowhere else
 *   P6  Account runs from the balance to the device */
import { open, ord, ago, done, txt } from "./counter-b-kit.mjs";

export async function run({ ok, pageWork }) {
  const { EN } = await import("../stmt/words.js");
  const inHalf = new Date(Date.now() + 3 * 36e5).toISOString();
  /* three hours on in Kuala Lumpur, as the page says it: the time alone today, and its day before it from 21:00, when it is tomorrow */
  const kl = (ms) => new Date(ms + 8 * 36e5).toISOString(), at = kl(Date.parse(inHalf)), M = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  const said3h = (at.slice(0, 10) === kl(Date.now()).slice(0, 10) ? "" : at.slice(8, 10) + " " + M[+at.slice(5, 7) - 1] + " " + at.slice(0, 4) + ", ") + at.slice(11, 16);
  const hours = { ok: true, open: true, until: inHalf, nextChange: inHalf, status: { open: true, source: "schedule" }, config: { schedule: null, manual: null } };
  const narrow = (w, to) => { Object.defineProperty(w, "innerWidth", { value: to, configurable: true }); w.dispatchEvent(new w.Event("resize")); };
  const orders = [ord("pp000001", "placed", ago(2)), ord("pp000002", "ready", ago(30), { qty: 2.5, total: 250 }), ord("pp000003", "ready", ago(40), { product: "oil", total: 40 }), done("pp000004", ago(400))];

  const A = await open({ ok, pageWork, orders, late: 1, hours });
  try {
    const { w, d } = A, pays = () => [...d.querySelectorAll("#payNow")];
    /* how many Pays, where the first stands, what the dock holds, and any bar or foot */
    const stands = () => [pays().length, pays()[0] && pays()[0].parentNode.id, [...d.querySelector("#tabs > .amb-dock").children].map((n) => n.tagName).join(), d.querySelectorAll("#hLive, #homeFoot, .amb-mini").length];
    const due = txt(d.querySelector("#payHead .amb-lede__figure")), wide = stands();
    narrow(w, 390);
    ok(JSON.stringify([wide, stands()]) === '[[1,"payHead","NAV",0],[1,"payHead","NAV",0]]' && due.length > 0 && txt(pays()[0]) === "Pay" && pays()[0].getAttribute("aria-label") === "Pay " + due,
      "P1 one Pay, under its figure on a desk and on a phone, saying Pay and telling a reader what, with nothing over the tabs: " + JSON.stringify([wide, stands()]));
    pays()[0].click();
    ok(!d.getElementById("paySheet").hidden && txt(d.getElementById("payT")) === "Pay " + due, "P1 the Pay opens the pay sheet on the whole of it: " + txt(d.getElementById("payT")));

    const body = d.getElementById("payBody"), plate = d.getElementById("payAmtRow"), rest = body.cloneNode(true);
    rest.querySelector("#payAmtRow").remove(); const inv = rest.querySelector("#payInv"); if (inv) inv.remove();
    ok(plate && txt(plate).includes(due) && !txt(rest).includes(due) && !body.querySelector(".amb-tile") && txt(body.querySelector(".payfor")).startsWith(EN["pay.now"])
      && [...body.querySelectorAll(".payseg button")].map(txt).join() === EN["pay.all"] + "," + EN["pay.part"],
      "P5 the sheet's figure is in its title and on the row that copies it, and nowhere else: " + txt(rest).slice(0, 120));
    d.getElementById("payX") ? d.getElementById("payX").click() : d.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

    const kick = d.getElementById("cKick"), said = txt(d.getElementById("placeT").closest("header")) + " " + txt(d.getElementById("today"));
    ok(kick && !kick.hidden && txt(kick) === "Open until " + said3h && said.split(EN["today.open"]).length === 2 && d.getElementById("todayNote").hidden && txt(d.getElementById("todayNote")) === "",
      "P2 Open is said once, over the title with its time, and an account that can only pay is not told to order now: " + said);
    const user = "abcd-efgh", where = ["#cHead", "#pHome", "#pPrices", "#pOrder"].filter((s) => txt(d.querySelector(s)).includes(user)), who = d.querySelector('#aGlance [data-glance="who"]');
    ok(!where.length && who && txt(who) === EN["who.lead"] + user, "P2 the username stands on Account alone: " + JSON.stringify([where, who && txt(who)]));

    const kids = [...d.getElementById("acct").children].map((n) => n.id || n.className.split(" ")[0]).join(), sub = d.querySelector('#aGlance [data-glance="owed"] .amb-setting__sub');
    ok(kids === "aGlance,acct__main,aHelp,thisDevice" && sub && txt(sub).length > 2, "P6 Account runs balance, statement, help, device, and a value's qualifier is its own line: " + kids + " " + (sub && txt(sub)));
  } finally { A.close(); }

  /* nothing past its term, so Shop takes an order */
  const B = await open({ ok, pageWork, orders, hours });
  try {
    const { d } = B;
    const fold = d.querySelector("#pPrices > .prfold"), pane = d.querySelector("#pPrices .pane"), top = pane && pane.firstElementChild, row = pane && pane.querySelector(".strow");
    ok(fold && fold === d.getElementById("pPrices").firstElementChild && !fold.open && txt(fold.querySelector("summary")).endsWith(EN["pr.extra"]) && /^As at /.test(txt(fold.querySelector("summary")))
      && txt(fold.querySelector(".amb-disclose__body")).includes(EN.deliv), "P3 one line heads Shop, shut over the whole delivery sentence: " + (fold && txt(fold).slice(0, 80)));
    ok(top && top.classList.contains("ptop") && top.querySelector("h2.pmark") && /^\d/.test(txt(top.querySelector(".stfig"))) && top.querySelector('[data-st="q"]') && !top.querySelector("h2 .stfig")
      && row.querySelector(".amb-stepper") && row.querySelector('[data-st="add"]'), "P3 a card is led by its mark and price, then the stepper and Add on one row: " + (top && txt(top)));
    ok(!["Salt", "Oil"].some((x) => txt(d.getElementById("pPrices")).includes(x)), "P3 and no card names a product");

    const list = () => d.querySelector("#pOrder .olistcol"), lede = () => list().firstElementChild, split = d.getElementById("oPanes");
    const isLede = () => lede().classList.contains("amb-lede") && lede().contains(d.getElementById("oNew"));
    ok(isLede() && txt(lede().querySelector(".amb-lede__figure")) === "290.00" && txt(lede().querySelector(".amb-lede__line")) === "to pay on 2 orders" && !txt(list()).includes(EN["ord.lead"]),
      "P4 Orders leads with what is owed, New order beside it and no instructions: " + txt(lede()));
    const alone = split.classList.contains("amb-split--alone");
    d.querySelector('#pOrder [data-row="pp000002"]').click(); const opened = split.classList.contains("amb-split--alone"), kept = isLede();
    d.querySelector('#pOrder [data-row="pp000001"]').click();
    ok(alone && !opened && kept && isLede() && d.querySelectorAll("#oNew").length === 1, "P4 the list stands alone until an order opens, and New order outlives every redraw: " + JSON.stringify([alone, opened, kept, isLede()]));
  } finally { B.close(); }

  const L = await open({ ok, pageWork, orders, late: 5 });
  try {
    narrow(L.w, 390); const b = L.d.getElementById("payNow");
    ok(L.d.getElementById("hAgain").hasAttribute("inert") && !!b && !b.closest("[inert], .lockd") && !b.disabled, "P1 on a locked account the rest of Home is greyed and the Pay is live");
  } finally { L.close(); }

  const N = await open({ ok, pageWork, orders: [], hours: { ...hours, open: false, nextChange: null, nextOpen: inHalf, status: { open: false, source: "schedule" } } });
  try {
    narrow(N.w, 390);
    ok(!N.d.getElementById("payNow") && !N.d.querySelector("#hLive, #homeFoot, .amb-mini") && !!N.d.getElementById("payHead"), "P1 with nothing to pay there is no Pay, and nothing over the tabs");
    ok(txt(N.d.getElementById("cKick")) === "Closed, opens " + said3h && txt(N.d.getElementById("todayNote")) === EN["today.closedB"], "P2 closed says so with when it opens, once: " + txt(N.d.getElementById("cKick")));
    ok(txt(N.d.getElementById("oTop")).includes(EN["ord.lead"]) && N.d.getElementById("oNew") && !N.d.querySelector("#pOrder .oledeb"), "P4 who has not ordered is told how it goes, with New order under it");
  } finally { N.close(); }
}
