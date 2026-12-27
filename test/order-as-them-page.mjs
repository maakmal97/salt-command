/* test/order-as-them-page.mjs: ORDER AS THEM ON THE PAGE. Salt Admin's
 * Order for them opens the customer's own page by the master, as View as them does, with ordering live: Orders says he is ordering for
 * them and offers New order; the sheet has no note and no Negotiate; Place goes to /all/maker/customers/<u>/orders with their list's own
 * total and stamp, never to their /orders; Pay stays off. View as them stays read only. There is no box of his own for it. Every username
 * and figure is invented. */
import { startAt } from "./counter-b-kit.mjs";
import { richOwnerPage, byAct, enter } from "./maker-act.mjs";
import * as C from "../tools/stmt-crypto.mjs";
import { SLIP_PUB } from "./counter-b-kit.mjs";

const U1 = "abcd-efgh";

export async function run({ ok, pageWork }) {
  const placed = { id: "20261102120000-oath", u: U1, at: "2026-11-02T04:00:00.000Z", status: "placed", product: "salt", qty: 1, mode: "collect", total: 100,
    unit: 100, paid: 0, payments: [], moved: 0, history: [{ at: "2026-11-02T04:00:00.000Z", status: "placed", by: "desk" }], msgs: [] };
  /* their account as /open answers his master: the statement, their sealed list and the master's wrap */
  const ck = await C.contentKey("order-as-them-secret", U1);
  const list = { at: "2026-11-02T00:00:00.000Z", week: { monday: "2026-10-27", label: "This week" }, soon: [], digest: "as-them-list",
    products: [{ product: "salt", unit: "unit", basis: "tier", sizes: [{ q: 1, price: 100 }, { q: 5, price: 450 }] }] };
  const opened = { ok: true, byMaster: true, session: "", assoc: false, card: null, wrapMaster: await C.wrapKey("fixture-master", ck),
    env: await C.encryptWith(ck, JSON.stringify({ statements: [{ issued: "2026-11-01", label: "November", body: "<p>Statement</p>" }] })),
    prices: Object.assign({ at: list.at, week: list.week.monday, digest: list.digest }, await C.encryptWith(ck, JSON.stringify(list))) };
  let refuseOpen = 0, agreed = { accepted: true };
  const extra = (route) => route === "/open" && refuseOpen > 0 ? (refuseOpen--, { refuse: "Busy, try again." }) : route === "/open" ? opened
    : route === "/all/maker/slip/key" ? { ok: true, key: SLIP_PUB }   /* a real P-256 public key: every delivery seals its address */
    : route === "/all/maker/inputs" ? { ok: true, catalog: { parties: ["CA5-SEN", "CS6-BS-R", "CB1-XY"] } }
    : route === "/all/maker/geo/search" ? { ok: true, places: [{ name: "Taman Ulvar", where: "Cheras", lat: 3.0811, lng: 101.7402 }] }
    : route === "/all/maker/customers/" + U1 + "/orders" ? { ok: true, order: placed, agreed }
    : route === "/all/orders/" + U1 ? { ok: true, orders: [placed], claims: [], links: [], max: 0 } : undefined;
  const openAs = async (p, act) => {
    enter(p.d, "customers", "accounts"); await p.work.quiet();
    byAct(p.d, "acct.open", U1).click(); await p.work.quiet();
    byAct(p.d.getElementById("aopen"), act).click(); await p.work.quiet();
    const tab = p.d.querySelector('[data-t="order"]'); if (tab) { tab.click(); await p.work.quiet(); }
  };
  const lead = (p) => [...p.d.querySelectorAll("#pOrder .otop .onote")].map((n) => n.textContent).join(" | ");

  /* B1 to B4: Order for them */
  let p = await richOwnerPage({ pageWork, extra });
  try {
    await openAs(p, "acct.order-for");
    const nb = p.d.getElementById("oNew");
    ok(/Placed for you/.test(p.d.getElementById("pOrder").textContent),
      "B6 an order he placed says Placed for you on its card, on their own page");
    const rowSay = [...p.d.querySelectorAll('#pOrder [data-row="' + placed.id + '"] .amb-row__sub')].map((n) => n.textContent.replace(/\s+/g, " ").trim());
    ok(rowSay.length === 1 && rowSay[0] === "Placed for you", "B6 and its row says the state once, a state and its words in one: " + JSON.stringify(rowSay));
    ok(!!nb && /ordering for them/.test(lead(p)) && !p.d.getElementById("makerFor"),
      "B1 Order for them opens their own page with New order and says he is ordering for them; the old box is gone: " + JSON.stringify([!!nb, lead(p)]));
    await startAt(p.d); await p.work.quiet();   /* plan version 8: New order lands on Order; the sheet opens at a size tapped there */
    ok(!p.d.getElementById("oAddNote") && !p.d.getElementById("oSay"), "B2 the sheet has no note on Order as them");
    /* a delivery goes through Add a spot on his sheet too (one kept for this order alone); a spot of theirs saved on his device is never read or written */
    p.w.localStorage.setItem("salt-spots:" + U1, JSON.stringify([{ id: "t1", label: "Veloria", addr: "1 Jalan Contoh", pt: null }]));
    const way = p.d.querySelector("[data-k='mode:1']");
    if (way) { way.click(); await p.work.quiet(); }
    const slips = p.wire.map((x) => x.split(" ")[0]).filter((r) => /slip/.test(r));
    ok(!!p.d.getElementById("spAdd") && !p.d.querySelector("#osheet [data-k^='spot:']") && !p.d.getElementById("oWhere"),
      "B8 on Deliver Add a spot is offered, with no saved spot of theirs on his device listed and no inline area field: " + JSON.stringify([!!p.d.getElementById("spAdd"), !!p.d.querySelector("#osheet [data-k^='spot:']")]));
    p.d.getElementById("spAdd").click(); await p.work.quiet();
    const slips2 = p.wire.map((x) => x.split(" ")[0]).filter((r) => /slip/.test(r));
    ok(slips2.includes("/all/maker/slip/key") && !slips2.includes("/slip/key"), "B8 and the spot's key is read through his route, never theirs: " + JSON.stringify(slips2));
    p.d.querySelector("#osheet [data-k='back']") && p.d.querySelector("#osheet [data-k='back']").click();
    await p.work.quiet();
    const back = p.d.querySelector("[data-k='mode:0']");
    if (back) { back.click(); await p.work.quiet(); }
    const go = p.d.getElementById("oGo");
    go.click(); await p.work.quiet();
    ok(!p.d.getElementById("oAskGo") && !!p.d.getElementById("oPlace"), "B3 the check offers Place and no Negotiate");
    const before = p.posts.length;
    p.d.getElementById("oPlace").click(); await p.work.quiet();
    const sent = p.posts.slice(before);
    const mine = sent.filter((x) => x.route === "/all/maker/customers/" + U1 + "/orders"), theirs = sent.filter((x) => x.route === "/orders");
    const b = mine[0] && mine[0].body;
    ok(mine.length === 1 && !theirs.length && !!b && !("note" in b) && b.digest === "as-them-list" && b.product === "salt" && b.total > 0 && /^[A-Za-z0-9_-]{16,}$/.test(b.rid || ""),
      "B4 Place goes through his route with their list's total and stamp and no note, never their /orders: " + JSON.stringify(sent.map((x) => [x.route, x.body])));
    const said = p.d.getElementById("oActSaid");
    ok(!!said && said.textContent === "Agreed for them at the price shown.", "B10 v2: Sent says his Place was agreed for them: " + (said && said.textContent));
  } catch (e) { ok(false, "Order as them stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }

  /* on Order as them a delivery with an area typed reaches Review and Place,
     since his sheet draws no saved spot of theirs to pick; the order goes as a delivery to that area */
  p = await richOwnerPage({ pageWork, extra });
  try {
    await openAs(p, "acct.order-for");
    await startAt(p.d); await p.work.quiet();
    /* a browser puts an emptied body back at its top, which jsdom does not,
       so the body here is given a scroll position that emptying resets; a choice keeps the sheet where it was, and a new step starts at its top */
    const sb = p.d.querySelector("#osheet .amb-sheet__body"), tc = Object.getOwnPropertyDescriptor(p.w.Node.prototype, "textContent");
    let y = 0;
    Object.defineProperty(sb, "scrollTop", { configurable: true, get: () => y, set: (v) => { y = Math.max(0, +v || 0); } });
    Object.defineProperty(sb, "textContent", { configurable: true, get() { return tc.get.call(this); }, set(v) { y = 0; tc.set.call(this, v); } });
    sb.scrollTop = 300;
    p.d.querySelector("[data-k='mode:1']").click(); await p.work.quiet();
    ok(sb.scrollTop === 300, "B12 a choice tapped on the sheet keeps it where it was scrolled, never back at its top: " + sb.scrollTop);
    /* Use my location stands on a customer's own delivery; on Order as them his phone is not where they are, so it is not drawn */
    ok(!!p.d.getElementById("spAdd") && !p.d.getElementById("spHere"), "Order as them offers Add a spot and no Use my location: his phone's location is not theirs");
    /* nor does the line waiting for a spot tell him to use it */
    const waits = p.d.querySelector("#osheet .osheet__foot")?.textContent || "";
    ok(/Pick where it is going, or add a spot[.]/.test(waits) && !/use your location/.test(waits), "B12c and the line waiting for a spot offers no location either: " + waits);
    /* a delivery is a name and an address through Add a spot (kept for this order alone on his device) */
    p.d.getElementById("spAdd").click(); await p.work.quiet();
    /* nor in the spot's own editor */
    ok(!!p.d.getElementById("spAddr") && !p.d.getElementById("oPinHere"), "B12b and Add a spot on Order as them offers no Use my location either: " + !!p.d.getElementById("oPinHere"));
    for (const [id, v] of [["spName", "Orlen"], ["spAddr", "5 Jalan Orlen, Taman Contoh"]]) { const x = p.d.getElementById(id); x.value = v; x.dispatchEvent(new p.w.Event("input", { bubbles: true })); }
    await p.work.quiet();
    p.d.getElementById("spUse").click(); await p.work.quiet();
    const go = p.d.getElementById("oGo"), foot = p.d.querySelector("#osheet .ototal");
    ok(!!go && go.getAttribute("aria-disabled") !== "true" && !/Pick where it is going/.test(foot ? foot.textContent : "") && String(p.w.localStorage.getItem("salt-spots:" + U1) || "").indexOf("Orlen") < 0,
      "B11 a delivery with a spot added reaches Review on Order as them, the spot kept for this order alone, never on his device: " + JSON.stringify([!!go && go.getAttribute("aria-disabled"), foot && foot.textContent]));
    sb.scrollTop = 300;
    go.click(); await p.work.quiet();
    ok(sb.scrollTop === 0, "B12 and Review's check, a new step, opens at its top: " + sb.scrollTop);
    const before = p.posts.length;
    p.d.getElementById("oPlace").click(); await p.work.quiet();
    const b = (p.posts.slice(before).find((x) => x.route === "/all/maker/customers/" + U1 + "/orders") || {}).body;
    ok(!!b && b.mode === "deliver" && b.place === "Orlen" && !!b.pin && !JSON.stringify(b).includes("Jalan Orlen"), "B11 and Place sends it as a delivery to the spot's name, its address sealed: " + JSON.stringify(b));
  } catch (e) { ok(false, "Order as them's delivery stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }

  /* B13 (Add a spot is a name and an address or a point, the place search left the Counter): on Order as them a pasted map link is read
     to a point on the phone and becomes the spot, sealed to his key; the old B13 (the search through his own road) and B14 (a point standing for the area) are retired */
  p = await richOwnerPage({ pageWork, extra });
  try {
    await openAs(p, "acct.order-for");
    await startAt(p.d); await p.work.quiet();
    p.d.querySelector("[data-k='mode:1']").click(); await p.work.quiet();
    p.d.getElementById("spAdd").click(); await p.work.quiet();
    for (const [id, v] of [["spName", "Work"], ["spAddr", "https://www.google.com/maps?q=3.0738,101.7255"]]) { const x = p.d.getElementById(id); x.value = v; x.dispatchEvent(new p.w.Event("input", { bubbles: true })); await p.work.quiet(); }
    const off = p.d.getElementById("oPinOff");
    p.d.getElementById("spUse").click(); await p.work.quiet();
    p.d.getElementById("oGo").click(); await p.work.quiet();
    const before = p.posts.length;
    p.d.getElementById("oPlace").click(); await p.work.quiet();
    const b13 = (p.posts.slice(before).find((x) => x.route === "/all/maker/customers/" + U1 + "/orders") || {}).body;
    ok(!!off && !!b13 && b13.place === "Work" && !!b13.pin && !JSON.stringify(b13).includes("3.0738"),
      "B13 a pasted map link on Order as them is read to a point, becomes the spot and leaves sealed: " + JSON.stringify([!!off, b13 && b13.place, !!(b13 && b13.pin)]));
  } catch (e) { ok(false, "Order as them's pasted link stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }

  /* B5: View as them stays read only */
  p = await richOwnerPage({ pageWork, extra });
  try {
    await openAs(p, "acct.view-as");
    ok(!p.d.getElementById("oNew") && /Read only/.test(lead(p)), "B5 View as them stays read only: no New order, the read-only line: " + lead(p));
  } catch (e) { ok(false, "View as them stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }

  /* View as them reads the Counter's hours too, so its status row says open or closed and when
     that changes, never an empty row */
  /* 22:00 on today's Kuala Lumpur day (UTC+8, no summer time), never the UTC day's 14:00, which from 00:00 to 08:00 MYT falls on the KL day before
     and reads "until <date>, 22:00" (red on CI from 189b9bf7) */
  const kl = new Date(Date.now() + 8 * 3600e3), at22 = new Date(Date.UTC(kl.getUTCFullYear(), kl.getUTCMonth(), kl.getUTCDate(), 14, 0, 0));
  p = await richOwnerPage({ pageWork, extra: (route) => route === "/hours" ? { ok: true, open: true, source: "weekly", nextChange: at22.toISOString() } : extra(route) });
  try {
    await openAs(p, "acct.view-as");
    const co = p.d.getElementById("cOpen"), cw = p.d.getElementById("cWhen");
    ok(p.wire.some((w) => w.startsWith("/hours")) && !!co && !co.hidden && /^Open$/.test(co.textContent.trim()) && !!cw && !cw.hidden && /^until \d\d:\d\d$/.test(cw.textContent),
      "B5b View as them reads the hours, and its status row says Open and until when: " + JSON.stringify([co && co.textContent, cw && cw.textContent, p.wire.filter((w) => /hours/.test(w))]));
  } catch (e) { ok(false, "View as them's hours stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }

  /* B9: an Order for them whose open was refused leaves nothing behind: an account then opened at the door is read only */
  p = await richOwnerPage({ pageWork, extra });
  try {
    refuseOpen = 1;
    enter(p.d, "customers", "accounts"); await p.work.quiet();
    byAct(p.d, "acct.open", U1).click(); await p.work.quiet();
    byAct(p.d.getElementById("aopen"), "acct.order-for").click(); await p.work.quiet();
    const f = p.d.getElementById("f"), un = p.d.getElementById("un"), pw = p.d.getElementById("pw");
    un.value = U1; pw.value = "fixture-master";
    f.dispatchEvent(new p.w.Event("submit", { bubbles: true, cancelable: true })); await p.work.quiet();
    ok(!p.d.getElementById("oNew") && /Read only/.test(lead(p)), "B9 a refused Order for them leaves no ordering for the next open at the door: " + lead(p));
  } catch (e) { ok(false, "the refused open stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }

  /* B13 to B15, plan version 3: Handed over and paid now on his sheet */
  agreed = { accepted: true, handed: true, paid: true };
  p = await richOwnerPage({ pageWork, extra });
  try {
    await openAs(p, "acct.order-for");
    await startAt(p.d); await p.work.quiet();
    const sw = p.d.getElementById("oNow");
    ok(!!sw && sw.getAttribute("role") === "switch" && sw.getAttribute("aria-checked") === "false" && p.d.getElementById("oNowH").textContent === "Handed over and paid now",
      "B13 his sheet offers Handed over and paid now as a switch, off until he turns it on: " + (sw && sw.outerHTML));
    sw.click(); await p.work.quiet();
    const on = p.d.getElementById("oNow");
    p.d.querySelector("[data-k='mode:1']").click(); await p.work.quiet();
    const onDeliver = p.d.getElementById("oNow");
    p.d.querySelector("[data-k='mode:0']").click(); await p.work.quiet();
    ok(on && on.getAttribute("aria-checked") === "true" && !onDeliver, "B14 it turns on, and a delivery offers none: " + [on && on.getAttribute("aria-checked"), !!onDeliver]);
    p.d.getElementById("oGo").click(); await p.work.quiet();
    const sheetBox = p.d.querySelector('[aria-labelledby="oshT"]'), told = !!sheetBox && /Handed over and paid as soon as it is placed\./.test(sheetBox.textContent);
    const before = p.posts.length;
    p.d.getElementById("oPlace").click(); await p.work.quiet();
    const b = (p.posts.slice(before).find((x) => x.route === "/all/maker/customers/" + U1 + "/orders") || {}).body;
    const said = p.d.getElementById("oActSaid");
    ok(told && b && b.now === true && !!said && said.textContent === "Agreed, paid and handed over.",
      "B15 the check says it before Place, Place carries now, and Sent says agreed, paid and handed over: " + JSON.stringify([told, b && b.now, said && said.textContent]));
  } catch (e) { ok(false, "handed and paid now stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }

  /* B16: agreed but not handed over says the Desk's reason */
  agreed = { accepted: true, handed: false, why: "a payment they say they sent waits on this order." };
  p = await richOwnerPage({ pageWork, extra });
  try {
    await openAs(p, "acct.order-for");
    await startAt(p.d); await p.work.quiet();
    p.d.getElementById("oNow").click(); await p.work.quiet();
    p.d.getElementById("oGo").click(); await p.work.quiet();
    p.d.getElementById("oPlace").click(); await p.work.quiet();
    const said = p.d.getElementById("oActSaid");
    ok(!!said && said.textContent === "Agreed for them, not yet paid and handed over: a payment they say they sent waits on this order.",
      "B16 agreed but not paid and handed over says the Desk's reason on Sent: " + (said && said.textContent));
  } catch (e) { ok(false, "the unhanded Place stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }

  /* B17: paid but not handed over says so; B18: the switch is asked afresh on every sheet */
  agreed = { accepted: true, handed: false, paid: true, why: "the Desk did not answer in time." };
  p = await richOwnerPage({ pageWork, extra });
  try {
    await openAs(p, "acct.order-for");
    await startAt(p.d); await p.work.quiet();
    p.d.getElementById("oNow").click(); await p.work.quiet();
    p.d.querySelector("[data-k='close']").click(); await p.work.quiet();
    await startAt(p.d); await p.work.quiet();
    const fresh = p.d.getElementById("oNow");
    ok(!!fresh && fresh.getAttribute("aria-checked") === "false", "B18 a sheet closed with the switch on opens again with it off: " + (fresh && fresh.getAttribute("aria-checked")));
    fresh.click(); await p.work.quiet();
    p.d.getElementById("oGo").click(); await p.work.quiet();
    p.d.getElementById("oPlace").click(); await p.work.quiet();
    const said = p.d.getElementById("oActSaid");
    ok(!!said && said.textContent === "Agreed and paid, not yet handed over: the Desk did not answer in time.", "B17 paid but not handed over says so on Sent: " + (said && said.textContent));
  } catch (e) { ok(false, "the paid Place stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }

  /* B12 v2: agreed paid in advance says so on Sent */
  agreed = { accepted: true, prepay: true };
  p = await richOwnerPage({ pageWork, extra });
  try {
    await openAs(p, "acct.order-for");
    await startAt(p.d); await p.work.quiet();
    p.d.getElementById("oGo").click(); await p.work.quiet();
    p.d.getElementById("oPlace").click(); await p.work.quiet();
    const said = p.d.getElementById("oActSaid");
    ok(!!said && said.textContent === "Agreed for them at the price shown, to be paid before handover.", "B12 v2: agreed paid in advance says so on Sent: " + (said && said.textContent));
  } catch (e) { ok(false, "the prepay Place stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }

  /* B11 v2: a Place that was not agreed says why on Sent */
  agreed = { accepted: false, why: "Set its delivery charge under Orders to agree it." };
  p = await richOwnerPage({ pageWork, extra });
  try {
    await openAs(p, "acct.order-for");
    await startAt(p.d); await p.work.quiet();
    p.d.getElementById("oGo").click(); await p.work.quiet();
    p.d.getElementById("oPlace").click(); await p.work.quiet();
    const said = p.d.getElementById("oActSaid");
    ok(!!said && said.textContent === "Placed for them, not yet agreed: Set its delivery charge under Orders to agree it.",
      "B11 v2: a Place not agreed says so on Sent, with the Desk's reason: " + (said && said.textContent));
  } catch (e) { ok(false, "the waiting Place stopped on an error: " + (e && e.stack)); } finally { p.w.close(); agreed = { accepted: true }; }

  /* B7: Salt Admin's Orders row of an order he placed, still placed, says You placed */
  p = await richOwnerPage({ pageWork, extra, review: (j) => Object.assign({}, j, { orders: j.orders.concat([placed]) }) });
  try {
    enter(p.d, "orders", "todo"); await p.work.quiet();
    ok(/You placed/.test(p.d.getElementById("oSplit").textContent), "B7 his Orders row of an order he placed says You placed");
  } catch (e) { ok(false, "his Orders stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }

  /* B19 to B22, plan version 4: the day of the sale under Handed over and paid now, and their customer on an associate's order for a friend */
  const klNow = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kuala_Lumpur" });
  const yday = (() => { const d = new Date(klNow + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); })();
  const floorDay = (() => { const d = new Date(klNow + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() - 30); const b = d.toISOString().slice(0, 10); return b > "2026-10-21" ? b : "2026-10-21"; })();
  agreed = { accepted: true, handed: true, paid: true };
  p = await richOwnerPage({ pageWork, extra });
  try {
    await openAs(p, "acct.order-for");
    await startAt(p.d); await p.work.quiet();
    const off = p.d.getElementById("oOn");
    p.d.getElementById("oNow").click(); await p.work.quiet();
    const day = p.d.getElementById("oOn");
    ok(!off && !!day && day.type === "date" && day.value === klNow && day.max === klNow && day.min === floorDay && /Day of the sale/.test(p.d.querySelector('label[for="oOn"]').textContent),
      "B19 the day of the sale is asked only with Handed over and paid now on: today by default, back 30 days and to 21 Oct 2026 at most: " + JSON.stringify([!!off, day && [day.value, day.min, day.max]]));
    day.value = yday; day.dispatchEvent(new p.w.Event("change")); await p.work.quiet();
    p.d.getElementById("oGo").click(); await p.work.quiet();
    const sheetBox = p.d.querySelector('[aria-labelledby="oshT"]'), said = !!sheetBox && /Day of the sale/.test(sheetBox.textContent);
    const before = p.posts.length;
    p.d.getElementById("oPlace").click(); await p.work.quiet();
    const b = (p.posts.slice(before).find((x) => x.route === "/all/maker/customers/" + U1 + "/orders") || {}).body;
    ok(said && b && b.now === true && b.on === yday, "B20 a day back is said on the check and Place carries it with now: " + JSON.stringify([said, b && b.now, b && b.on]));
  } catch (e) { ok(false, "the day of the sale stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }
  p = await richOwnerPage({ pageWork, extra });
  try {
    await openAs(p, "acct.order-for");
    await startAt(p.d); await p.work.quiet();
    p.d.getElementById("oNow").click(); await p.work.quiet();
    p.d.getElementById("oGo").click(); await p.work.quiet();
    const before = p.posts.length;
    p.d.getElementById("oPlace").click(); await p.work.quiet();
    const b = (p.posts.slice(before).find((x) => x.route === "/all/maker/customers/" + U1 + "/orders") || {}).body;
    ok(b && b.now === true && b.on === undefined, "B21 today, left as it is, sends no day: the sale is dated as it is agreed: " + JSON.stringify(b));
  } catch (e) { ok(false, "today's sale stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }
  opened.assoc = true;
  p = await richOwnerPage({ pageWork, extra });
  try {
    await openAs(p, "acct.order-for");
    await startAt(p.d); await p.work.quiet();
    p.d.querySelector('#osheet button[data-k="for:0"]').click(); await p.work.quiet();
    const mine = p.d.getElementById("oBuyer");
    p.d.querySelector('#osheet button[data-k="for:1"]').click(); await p.work.quiet();
    const sel = p.d.getElementById("oBuyer"), opts = sel ? [...sel.options].map((x) => x.value) : [];
    ok(!mine && !!sel && JSON.stringify(opts) === JSON.stringify(["", "CA5-SEN", "CB1-XY"]) && sel.options[0].textContent === "Not named",
      "B22 on an associate's order for a friend he names their customer from the roster, the resale accounts left out, or Not named; for themselves none is asked: " + JSON.stringify([!!mine, opts]));
    sel.value = "CB1-XY"; sel.dispatchEvent(new p.w.Event("change")); await p.work.quiet();
    p.d.getElementById("oGo").click(); await p.work.quiet();
    const sheetBox = p.d.querySelector('[aria-labelledby="oshT"]'), said = !!sheetBox && /Their customer\s*CB1-XY/.test(sheetBox.textContent);
    const before = p.posts.length;
    p.d.getElementById("oPlace").click(); await p.work.quiet();
    const b = (p.posts.slice(before).find((x) => x.route === "/all/maker/customers/" + U1 + "/orders") || {}).body;
    ok(said && b && b.forFriend === true && b.buyer === "CB1-XY", "B23 their customer is said on the check and Place carries it: " + JSON.stringify([said, b && b.forFriend, b && b.buyer]));
  } catch (e) { ok(false, "their customer stopped on an error: " + (e && e.stack)); } finally { p.w.close(); opened.assoc = false; }
}
