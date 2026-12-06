/* test/admin-friend-words.mjs: SALT ADMIN AND THE COUNTER'S MAKER READ A PARTNER'S ORDER FOR A FRIEND (05 Dec 2026, his decision). A partner's order for a friend (his -R
 * account) is held to the middle price at its size (the Median on salt, the board's own price on oil, candy, rice, gas), from a day the master names, and the Desk
 * Worker answers it in new words: the held mark is "friend", the refusals and the One-off line name "their friend price", the reward reading's order carries `friend`,
 * and Salt Admin's sale reading takes `stream`. Salt Admin (stmt/owner.js) and the Counter's maker (stmt/maker.js) read them; each check is red under its own mutation
 * (test/admin-friend-words.mutations.json):
 *   1  the Desk's refusal under a friend price reads in plain words with both figures, as the partner price's does
 *   2  the Approve card asks on a flag under a friend price, as it does under the Floor and a partner price
 *   3  the Floor tile reads a held mark "friend" as it reads "partner": the quote meets, or is under, their friend price, the held figure shown; "partner" still reads partner
 *   4  the reward hint of an order under the Median reads "counts at or over" for an order for a friend and "counts only over" for his own
 *   5  Record's price fill, an R2 sale, asks the Desk's reading as R2, so the card it fills is the friend price; a sale of his own sends none
 *   6  Record's reading box, an R2 sale, asks as R2 on the associate's account; a sale of his own asks on the party and sends no stream
 *   7  the maker's sheet-follow says what a held order is under in his words, "their friend price", and a partner's and the Floor's unchanged
 *   8  the customer's page and the door carry no friend price: the owner's script travels only on his route (D11)
 * The Desk's own sentences (the refusal) are made by the Desk's functions here, never typed. Drawn by the maker harness (test/maker-act.mjs). */
import { richOwnerPage, enter, byAct, cardOf, changeSheet, tileGroup, wakeForms } from "./maker-act.mjs";
import { floorRefusal } from "../engine/stages.mjs";
import { landingPage } from "../stmt/page.js";
import { readFileSync } from "node:fs";

const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const J = JSON.stringify;

export async function run({ ok, pageWork }) {
  /* 1 */
  const sheet = await richOwnerPage({ pageWork, review: (j) => { for (const o of j.orders) if (o.id === "ord-r1") Object.assign(o, { qty: 3, total: 300 }); return j; } });
  try {
    const d = sheet.d, part = async (name) => { byAct(d, "part.orders." + name).click(); await sheet.work.quiet(); };
    byAct(d, "nav.orders").click(); await sheet.work.quiet();
    await part("open"); const r = byAct(d, "order.open", "ord-r1"); if (r) r.click(); await sheet.work.quiet();
    const say = () => (cardOf(d, "ord-r1").querySelector("[data-maker-say]") || { textContent: "" }).textContent;
    const fl = { floor: 285, at: 3, exact: true, trueFloor: 280 };
    const desk = { friend: floorRefusal(100, { ...fl, held: "friend" }, 3).error, partner: floorRefusal(100, { ...fl, held: "partner" }, 3).error };
    sheet.refuse["/all/maker/orders/ord-r1/restate"] = desk.friend;
    await changeSheet(sheet, cardOf(d, "ord-r1"), { total: 100 });
    const friendWords = say();
    sheet.refuse["/all/maker/orders/ord-r1/restate"] = desk.partner;
    await changeSheet(sheet, cardOf(d, "ord-r1"), { total: 100 });
    const partnerWords = say();
    ok(/their friend price/.test(desk.friend) && /^RM 100(?:[.]00)? is below their friend price of RM 285(?:[.]00)? for 3 units[.] Enter RM 285(?:[.]00)? or more[.]/.test(friendWords)
      && !/The Counter could not do that/.test(friendWords) && /^RM 100(?:[.]00)? is below their partner price of RM 285(?:[.]00)? for 3 units[.]/.test(partnerWords),
    "the Desk's own refusal under a friend price (engine/stages.mjs floorRefusal) names both figures in plain words, and a partner price's still reads as the partner price: " + J([desk, friendWords, partnerWords]));
  } finally { sheet.w.close(); }

  /* 2 */
  const flagged = { id: "2026-12-05T13:10:00.000Z", status: "pending", collection: "sales", party: "AX1-ZED-R", product: "salt", qty: 12.5, total: 1135,
    entry: { at: "2026-12-05T13:10:00.000Z", type: "SELL", party: "AX1-ZED-R", makerRequest: "f".repeat(64) }, row: { qty: 12.5, total: 1135 }, cost: { total: 750 }, margin: { rm: 385, pct: 34 },
    /* the drafter's flag for a partner's order for a friend (src/drafter.js, flag 3), as it words it */
    flags: ["RM 1135 for the goods is RM 5 under their friend price of RM 1140: the Median Price at this size."] };
  const ap = await richOwnerPage({ pageWork, review: (j) => ({ ...j, drafts: [flagged], queue: [] }) });
  try {
    const d = ap.d;
    await ap.work.quiet();
    byAct(d, "nav.orders").click(); await ap.work.quiet(); byAct(d, "part.orders.approve").click(); await ap.work.quiet();
    const c = d.querySelector('#makerDrafts [data-maker-card="draft:' + flagged.id + '"]');
    const lines = c ? [...c.querySelectorAll(":scope > .amb-task__flags .apflag")].map((x) => x.textContent.trim()) : [];
    ok(flagged.flags.length === 1 && J(lines) === J([flagged.flags[0].split(": ")[0] + "."]) && /under their friend price of RM 1140[.]$/.test(lines[0] || ""),
      "the Approve card asks on the drafter's own flag under a friend price (src/drafter.js), as it does under the Floor: " + J([flagged.flags, lines]));
  } finally { ap.w.close(); }

  /* 3 */
  let held = { rm: 150, mark: "friend", under: false };
  const preview = (body) => ({ ok: true, hash: "a".repeat(64), offerHash: "b".repeat(64), quote: body.total, delivery: 0, card: 190, floor: { rm: 100, at: 2, exact: true },
    margin: { rm: 40, pct: 20 }, cost: { total: 160 }, usual: { rate: 95 }, flags: [], row: { qty: 2, total: body.total }, held });
  const fp = await richOwnerPage({ pageWork, extra: (route, body) => route === "/all/maker/orders/ord-p1/preview" ? preview(body) : undefined });
  try {
    const d = fp.d;
    await fp.work.quiet();
    byAct(d, "nav.orders").click(); await fp.work.quiet();
    const row = byAct(d, "order.open", "ord-p1"); if (row) row.click(); await fp.work.quiet();
    const card = () => cardOf(d, "ord-p1"), floorTile = () => [...card().querySelectorAll(".amb-tile")].find((k) => t(k.querySelector(".amb-tile__label")) === "Floor");
    const delta = () => { const k = floorTile(); return k ? t(k.querySelector(".amb-tile__delta")) : "no tile"; };
    const set = async (v) => { const f = byAct(card(), "order.total"); f.value = String(v); f.dispatchEvent(new fp.w.Event("input", { bubbles: true })); f.dispatchEvent(new fp.w.Event("change", { bubbles: true })); await fp.work.quiet(); };
    const meets = delta(), figure = floorTile() && t(floorTile().querySelector(".amb-tile__figure"));
    held = { rm: 250, mark: "friend", under: true }; await set(201);
    const under = delta();
    held = { rm: 250, mark: "partner", under: true }; await set(202);
    const partner = delta();
    ok(meets === "the quote meets their friend price of RM 150.00" && figure === "RM 100.00" && under === "the quote is under their friend price of RM 250.00"
      && partner === "the quote is under their partner price of RM 250.00",
    "the Floor tile reads a held friend price as it reads a partner's, the Floor itself still its figure, and a partner's mark still says partner: " + J([meets, figure, under, partner]));
  } finally { fp.w.close(); }

  /* 4 */
  const mk = (id, key) => ({ u: "abcd-efgh", product: "salt", delivery: 0, paid: 0, msgs: [], payments: [], history: [], id, status: "acknowledged", qty: 1, total: 100, mode: "collect", at: "2026-12-10T02:00:00.000Z", ledgerKey: key });
  const reading = (order) => ({ ok: true, reading: { associate: true, departed: false, times: 10, rate: 58, step: 580, progress: 300, next: 0.52, given: 20, net: 38, unit: null, order } });
  const routes = {
    ["/all/maker/reward/" + encodeURIComponent("PX1-ZED|2026-12-10|100")]: reading({ rid: "s1", margin: 0, paid: false, step: 580, reaches: false, short: 280, under: true, friend: true }),
    ["/all/maker/reward/" + encodeURIComponent("PX2-ZED|2026-12-10|100")]: reading({ rid: "s2", margin: 0, paid: false, step: 580, reaches: false, short: 280, under: true })
  };
  const rw = await richOwnerPage({ pageWork, review: (j) => ({ ...j, orders: (j.orders || []).concat([mk("ord-f1", "PX1-ZED|2026-12-10|100"), mk("ord-f2", "PX2-ZED|2026-12-10|100")]) }), extra: (route) => routes[route] });
  try {
    const d = rw.d, click = async (e) => { if (e) e.click(); await rw.work.quiet(); };
    await rw.work.quiet();
    await click(byAct(d, "nav.orders")); await click(byAct(d, "part.orders.open"));
    const notes = [];
    for (const id of ["ord-f1", "ord-f2"]) { await click(byAct(d, "order.open", id)); notes.push(t(rw.card(id).querySelector("[data-reward] .orwdnote"))); }
    ok(notes[0] === "A partner’s order for a friend counts at or over the day’s Median." && notes[1] === "A partner’s order counts only over the day’s Median.",
      "an order for a friend under the Median says it counts at or over it, and his own order says only over: " + J(notes));
  } finally { rw.w.close(); }

  /* 5 and 6 */
  const asked = [];
  const rp = await richOwnerPage({ pageWork, extra: (route, body) => {
    if (route === "/all/maker/trade-reading") { asked.push(body); return { ok: true, reading: { direction: "sale", product: body.product, qty: body.qty, card: { rm: 1140, note: "their friend price at 12.5 unit" } } }; }
    return undefined;
  } });
  try {
    await rp.work.quiet();
    const d = rp.d, w = rp.w, quiet = () => rp.work.quiet();
    /* 06 Dec 2026, Vendors part 8: Record is retired; the forms are drawn on the first home that opens one, so New customer's row wakes them and each form is read where it stands */ await wakeForms(d, rp.work);
    const f = d.querySelector('#makerInputs section.maker-input[data-form="sale-or-purchase"]');
    const A = (a) => byAct(f, a);
    const fire = (c, type) => c.dispatchEvent(new w.Event(type, { bubbles: true }));
    const put = async (act, v) => { const c = A(act); c.value = v; fire(c, "input"); fire(c, "change"); await quiet(); };
    const tap = async (label, v) => { const g = tileGroup(f, label); const b = g && [...g.querySelectorAll("button")].find((x) => x.getAttribute("data-value") === v); if (b) b.click(); await quiet(); return !!b; };
    const dir = byAct(f, "record.trade.direction", "sale"); if (dir) dir.click(); await quiet();
    const book = () => asked.filter((b) => b.total === undefined);
    /* a sale of his own: no stream */
    await put("record.trade.party", "AX1-ZED"); await put("record.trade.units", "12.5");
    const own = book().at(-1);
    /* an R2 sale: the associate's account, stream R2 */
    const picked = await tap("Associate", "R2");
    const assoc = A("record.trade.associate"); assoc.value = "AX1-ZED"; fire(assoc, "change"); await quiet();
    await put("record.trade.units", "12");
    await put("record.trade.units", "12.5");
    const r2 = book().at(-1);
    ok(picked && !!own && own.party === "AX1-ZED" && !("stream" in own) && !!r2 && r2.party === "AX1-ZED" && r2.stream === "R2",
      "Record's price fill asks the reading on the associate with stream R2 for an R2 sale, and with no stream for a sale of his own: " + J([picked, own, r2]));
    /* a date before the friend day prices on that date, and a change of date fills again */
    const before = book().length;
    await put("record.trade.date", "2026-11-05");
    const dated = book().at(-1);
    ok(!("date" in r2) && book().length > before && !!dated && dated.date === "2026-11-05" && dated.stream === "R2",
      "Record's price fill sends the form's date, so a sale dated before the friend day is priced as the Desk holds it, and a change of date asks again: " + J([r2, dated, book().length - before]));
    /* the reading box: a total is typed */
    await put("record.trade.total", "1135");
    const boxAsk = asked.filter((b) => b.total === 1135);
    const lastBox = boxAsk.at(-1);
    await tap("Associate", "");
    await put("record.trade.party", "CX1-ZED"); await put("record.trade.total", "1136");
    const ownBox = asked.filter((b) => b.total === 1136).at(-1);
    ok(!!lastBox && lastBox.stream === "R2" && lastBox.party === "AX1-ZED" && !!ownBox && ownBox.party === "CX1-ZED" && !("stream" in ownBox),
      "Record's reading box asks as R2 on the associate for an R2 sale, and on the party with no stream for a sale of his own: " + J([lastBox, ownBox]));
  } finally { rp.w.close(); }

  /* 7 */
  const src = readFileSync(new URL("../stmt/maker.js", import.meta.url), "utf8");
  const at = src.indexOf("const heldSays"), says = Function(src.slice(at, src.indexOf("\n", at)) + "; return heldSays;")();
  const got = [says({ held: { mark: "friend" } }), says({ held: { mark: "partner" } }), says({ held: { mark: null } }), says({})];
  ok(J(got) === J(["their friend price", "their partner price", "today's Floor", "today's Floor"]),
    "the sheet-follow names a held friend order's figure as their friend price, a partner's as their partner price and anything else as today's Floor: " + J(got));

  /* 8 */
  const seen = [landingPage("abcd-efgh", "check-nonce", null), landingPage("", "check-nonce", null)];
  ok(seen.every((h) => h.length > 1000 && !/friend price/i.test(h)) && /friend price/i.test(landingPage("", "check-nonce", { master: "x", accounts: [] })),
    "the customer's page and the door carry no friend price, while his own page does: " + J(seen.map((h) => (h.match(/friend price/gi) || []).length)));
}
