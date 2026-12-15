/* test/cash-hold-stale.mjs: A27 (his answer of 06 Dec 2026, docs/plan-combined.body.html row 1b): A STALE CASH HOLD IS DISCARDED, A LIVE ONE REFUSED.
   Salt Admin keeps a cash tap whose answer it did not hear on the one device that sent it (saltMakerCash:<id>), and that hold shuts the order's card and the
   device's Orders poll. The Desk now says whether a hold is stale (engine/stages.mjs holdStale, src/orders.js holdOrder, POST /_internal/maker/orders/<id>/hold
   {rid}): only once the order is done, cancelled, declined or written off and no money is on its way to it by any road. Read only: nothing is written or
   booked.
   H1 the rule, pure: stale for done, cancelled and written off with nothing on its way, recorded where the hold's own request holds an answer; refused for
      each of six causes (the order open, money on its way to its row, a payment on its way naming the order by its id, a claim of theirs waiting or
      claimed, each alone, a yes of his live at pay or cash, the hold's own request mid-record) and with no book read; a declined order is closed too (his answer of 07 Dec 2026), stale with nothing on its way
      and refused under the same test with money on its way; the room is read by the order's key and its row's rid.
   H2 through the Desk (both Workers wired as live, the migrated schema on node:sqlite): an open order answers 409; a written-off one stale, and a
      declined one; a done one with a pending cash draft on its row 409, with a yes of his waiting at cash, waiting at pay or differing at cash 409, with
      its cash still being kept by makerOrderOnce itself 409, and stale and recorded once that cash lands; a record under the hold's id that is no cash
      is not the cash's; a cancelled one with a cash drafted naming it 409, whatever row it finds; a store that will not answer, and a mirror with no
      snapshot, are 503, never stale. Every answer leaves draft, preapproval, maker_request, the site's orders and the Desk's store as they were, reads
      alone.
   H3 the bridge takes hold and no other new word, on the Counter and on the Desk, and the Desk takes only the request id with it; a real order's refusal
      keeps its code across the bridge, and no other road's code crosses; a practice order is answered on the Counter in the Desk's words, no Desk route
      called, recorded only where its cash landed under that id, never on any other refusal of the order book's; a practice order declined is stale.
   H4 to H7 Salt Admin's Discard hold: drawn under a hold on an order done, cancelled, declined or written off, never an open one's; asked on the Sheet;
      forgotten only on the Desk's stale, never said not recorded where the order as read is paid to the hold's figure; on any refusal the hold stays,
      Retry cash and Discard hold drawn and live; Keep it sends nothing.
   H8 (15 Dec 2026) the hold's controls are drawn at whatever stage the order stands, Agreed or placed as at Ready, Discard hold where it is written off.
   Every code, username and order id is invented (rule 2). Mutations: test/cash-hold-stale.mutations.json. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const J = JSON.stringify;
const OPEN = "the order is still open, so its cash hold stands", ONWAY = "money is on its way to this order, so its cash hold stands";
const RECORDING = "the cash is still being recorded: try again in a minute", UNREAD = "the book could not be read, so the cash hold stands: try again in a minute";

export async function run({ ok, skip }) {
  const ST = await import("../engine/stages.mjs");
  const REPO = join(import.meta.dirname, "..");

  /* ---- H1. THE RULE, PURE. A fake room answers what is on its way to the row (null: no row on the book), and records how it was asked ---- */
  const base = { id: "20261207090000-hs0", u: "hold-ab01", code: "CH1-ZED", product: "salt", status: "done", qty: 2, total: 100, delivery: 0, paid: 100, moved: 2,
    payments: [], claimed: 0, ledgerKey: "CH1-ZED|2026-12-01|100", rid: "s9801" };
  const asked = [];
  const roomOf = (on) => (key, own) => { asked.push([key, own]); return on === null ? null : { owes: 100, on, left: Math.max(0, 100 - on) }; };
  const hold = (patch, ctx) => ST.holdStale(Object.assign({}, base, patch), Object.assign({ room: roomOf(0), live: false, request: null }, ctx || {}));
  const WO = "2026-12-06T08:00:00.000Z";
  const stale = [hold({}), hold({ status: "cancelled", moved: 0 }), hold({ status: "ready", writtenOff: WO }), hold({ status: "acknowledged", writtenOff: WO, moved: 0 }),
    hold({ status: "declined", writtenOff: WO, moved: 0 }), hold({}, { room: roomOf(null) }), hold({}, { request: { operation: "order-cash", response: J({ ok: true }) } })];
  ok(stale.slice(0, 6).every((v) => J(v) === J({ stale: true, recorded: false })) && J(stale[6]) === J({ stale: true, recorded: true }),
    "H1 a hold is stale for a done, a cancelled and a written-off order (a declined one written off among them) with nothing on its way (a row not on the book reading as nought), and recorded where its own request holds an answer: " + J(stale));
  const opens = ["placed", "acknowledged", "ready"].map((status) => hold({ status, moved: 0 }));
  ok(opens.every((v) => v.status === 409 && v.code === "open" && v.error === OPEN && !v.stale),
    "H1 an open order's hold is not stale: placed, agreed and ready are each refused 409 with the open words: " + J(opens));
  /* his answer of 07 Dec 2026: a declined order is closed, as done, cancelled and written off are, under the same test of money on its way */
  const declined = hold({ status: "declined", moved: 0 });
  ok(J(declined) === J({ stale: true, recorded: false }),
    "H1 a declined order's hold with nothing on its way is stale, as a done, cancelled or written-off order's: " + J(declined));
  const PAYW = [{ at: "2026-12-06T09:00:00.000Z", amount: 20, claim: "waiting" }];
  const declinedOnWay = [hold({ status: "declined", moved: 0 }, { room: roomOf(12.5) }), hold({ status: "declined", moved: 0, payments: PAYW, claimed: 20 }),
    hold({ status: "declined", moved: 0 }, { live: true }), hold({ status: "declined", moved: 0 }, { request: { operation: "order-cash", response: null } })];
  ok(declinedOnWay.slice(0, 3).every((v) => v.status === 409 && v.code === "onWay" && v.error === ONWAY && !v.stale)
    && declinedOnWay[3].status === 409 && declinedOnWay[3].code === "recording" && !declinedOnWay[3].stale,
    "H1 a declined order's hold is refused 409 with money on its way: to its row, a claim of theirs waiting, a yes of his live, or its own cash mid-record: " + J(declinedOnWay));
  const onRow = hold({}, { room: roomOf(12.5) });
  ok(onRow.status === 409 && onRow.code === "onWay" && onRow.error === ONWAY,
    "H1 money on its way to the order's row refuses the hold, 409: " + J(onRow));
  const claimed = hold({ payments: [{ at: "2026-12-06T09:00:00.000Z", amount: 20, claim: "waiting" }], claimed: 20 });
  ok(claimed.status === 409 && claimed.code === "onWay" && claimed.error === ONWAY,
    "H1 a claim of theirs waiting on the order refuses the hold, 409: " + J(claimed));
  const waitingAlone = hold({ payments: [{ at: "2026-12-06T09:00:00.000Z", amount: 20, claim: "waiting" }], claimed: 0 });
  ok(waitingAlone.status === 409 && waitingAlone.code === "onWay",
    "H1 a payment of theirs waiting refuses the hold though the order's claimed figure reads nought: " + J(waitingAlone));
  const claimedAlone = hold({ payments: [], claimed: 20 });
  ok(claimedAlone.status === 409 && claimedAlone.code === "onWay",
    "H1 a claimed figure on the order refuses the hold though no payment of theirs reads waiting: " + J(claimedAlone));
  const live = hold({}, { live: true });
  ok(live.status === 409 && live.code === "onWay" && live.error === ONWAY,
    "H1 a yes of his live at pay or cash refuses the hold, 409: " + J(live));
  /* the review of 07 Dec 2026: a payment on its way that names the order by its id refuses the hold whatever row it finds, the room reading a live row's alone */
  const byId = [hold({ status: "cancelled", moved: 0 }, { room: roomOf(null), named: true }), hold({}, { named: true })];
  ok(byId.every((v) => v.status === 409 && v.code === "onWay" && v.error === ONWAY && !v.stale),
    "H1 a payment on its way that names the order by its id refuses the hold, 409, a cancelled order's with no row on the book among them: " + J(byId));
  const mid = hold({}, { request: { operation: "order-cash", response: null } });
  ok(mid.status === 409 && mid.code === "recording" && mid.error === RECORDING,
    "H1 the hold's own request still being recorded refuses the hold, 409: " + J(mid));
  const unread = hold({}, { room: null });
  ok(unread.status === 503 && unread.code === "unread" && unread.error === UNREAD,
    "H1 with no book read the hold is refused 503, never stale: " + J(unread));
  asked.length = 0;
  hold({}); hold({ rid: undefined, ledgerKey: "CH1-ZED|2026-12-02|100" });
  ok(J(asked) === J([["CH1-ZED|2026-12-01|100", { at: "", payload: { rid: "s9801" } }], ["CH1-ZED|2026-12-02|100", null]]),
    "H1 the room is read by the order's key and its row's rid, the rid's row first, as Cash received reads it: " + J(asked));

  /* ---- H4 TO H7. SALT ADMIN'S DISCARD HOLD, on the harness of test/maker-cash-undo.mjs: the owner page in jsdom on a fake clock and fake timers, a hold kept on
     this device as a lost answer leaves it (restored as Retry cash), the review answering one order, and the Desk's answer to /hold chosen per case ---- */
  const { JSDOM } = await import("jsdom");
  const { webcrypto } = await import("node:crypto");
  const { cashPage, cashAnswer } = await import("./maker-cash-undo.mjs");
  const { byAct, cardOf } = await import("./maker-act.mjs");
  const HID = "20261207100000-hw1", HRID = "0123456789abcdef0123456789abcdef", HKEY = "saltMakerCash:" + HID;
  const KEPT = J({ v: 1, id: HID, body: J({ rid: HRID, amount: 50 }), beforePaid: 0, confirmed: false });
  const answered = (body, status) => () => Response.json(body, { status: status || 200 });
  const d0 = (doc, id) => { const e = doc.getElementById(id); return e ? e.textContent : null; };
  const admin = async (patch, answer, kept) => {
    const order = Object.assign({ id: HID, u: "abcd-efgh", product: "salt", qty: 1, total: 50, paid: 0, moved: 0, delivery: 0, status: "ready", mode: "collect",
      history: [], payments: [], msgs: [] }, patch || {});
    const posts = [], reads = [], intervals = [];
    let now = 0;
    const dom = new JSDOM(cashPage(), { url: "https://counter.fixture.test/all", runScripts: "dangerously", pretendToBeVisual: true,
      beforeParse(w) {
        w.localStorage.setItem(HKEY, kept || KEPT);
        Object.defineProperty(w, "crypto", { value: webcrypto });
        w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder; w.scrollTo = () => {};
        w.Date.now = () => now;
        w.setTimeout = () => 0; w.clearTimeout = () => {};
        w.setInterval = (f) => { intervals.push({ f, off: false }); return intervals.length; };
        w.clearInterval = (id) => { if (intervals[id - 1]) intervals[id - 1].off = true; };
        w.fetch = async (path, init) => {
          path = String(path);
          if (init && init.method === "POST") { posts.push({ path, body: JSON.parse(init.body) }); return (answer || answered({ ok: true, stale: true, recorded: false }))(path); }
          if (path === "/all/maker/review") { reads.push(now); return Response.json({ ok: true, drafts: [], orders: [order] }); }
          return Response.json(cashAnswer(path));
        };
      } });
    const w = dom.window, d = w.document;
    const quiet = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };
    byAct(d, "nav.orders").click(); await quiet();
    const card = () => cardOf(d, HID);
    card(); await quiet();
    const act = (a) => { const c = card(); return c ? byAct(c, a) : null; };
    return { w, d, posts, reads, card, act, quiet, order,
      tick: async () => { now += 60000; for (const t of intervals.slice()) if (!t.off) t.f(); await quiet(); await quiet(); },
      kept: () => w.localStorage.getItem(HKEY),
      note: () => (card()?.querySelector("[data-maker-cash-status]")?.textContent || ""),
      said: () => (card()?.querySelector("[data-maker-say]")?.textContent || ""),
      sheet: () => d.getElementById("ynSheet"),   /* the Sheet is taken out of the page when it comes down */
      discard: async () => { const b = act("order.cash-discard"); if (b) b.click(); await quiet(); },
      go: async () => { const b = d.getElementById("ynGo"); if (b) b.click(); await quiet(); await quiet(); },
      shut: (a) => { const b = act(a); return !!b && b.disabled === true; } };
  };
  const shape = (p) => ({ retry: !!p.act("order.cash-retry"), discard: !!p.act("order.cash-discard") });
  const seen = {};
  for (const [name, patch] of [["written off", { writtenOff: WO }], ["done", { status: "done", paid: 50, moved: 1 }], ["cancelled", { status: "cancelled" }],
    ["open", {}], ["declined", { status: "declined" }]]) {
    const p = await admin(patch);
    try {
      const b = p.act("order.cash-discard");
      seen[name] = Object.assign(shape(p), b ? { ember: b.matches(".amb-action.amb-action--danger") && !b.matches(".amb-pill"), inRows: !!b.closest(".ocashrows"), live: !b.disabled, words: b.textContent } : {},
        name === "written off" ? { shut: p.shut("order.amend") && p.shut("order.handed") } : {});
    } finally { p.w.close(); }
  }
  ok(["written off", "done", "cancelled", "declined"].every((k) => { const v = seen[k]; return v.retry && v.discard && v.ember && v.inRows && v.live && v.words === "Discard hold"; })
    && seen["written off"].shut,
    "H4 a hold restored on an order written off, done, cancelled or declined draws Retry cash and Discard hold, an ember row of the held cash's list and live while the card is shut: " + J(seen));
  ok(seen.open.retry && !seen.open.discard,
    "H4 a hold restored on an open order draws Retry cash and no Discard hold: " + J({ open: seen.open }));
  /* 15 Dec 2026 (owed since v1587, the Opus review of its part 4): H8 a hold sits wherever the order now stands, not at Ready alone. An order moved back to
     Agreed elsewhere, or placed, or Agreed and written off there, draws the hold's Retry cash (and its Discard hold where written off), live, every other
     control of the card shut, as at Ready */
  const away = {};
  for (const [name, patch] of [["agreed", { status: "acknowledged" }], ["agreed, written off", { status: "acknowledged", writtenOff: WO }], ["placed", { status: "placed" }],
    ["agree again", { status: "acknowledged", again: ["ack"] }], ["ready, agree again", { again: ["ack"] }]]) {
    const p = await admin(patch);
    try {
      const c = p.card(), r = p.act("order.cash-retry"), x = p.act("order.cash-discard");
      const others = c ? [...c.querySelectorAll("button,input,select")].filter((n) => !n.hasAttribute("data-maker-cash-retry") && !n.hasAttribute("data-maker-cash-discard")) : [];
      away[name] = Object.assign(shape(p), { retryLive: !!r && !r.disabled, discardLive: !!x && !x.disabled, inRows: !!r && !!r.closest(".ocashrows"),
        others: others.length, othersShut: others.every((n) => n.disabled), note: p.note() });
    } finally { p.w.close(); }
  }
  ok(["agreed", "placed", "agree again", "ready, agree again"].every((k) => { const v = away[k]; return v.retry && v.retryLive && v.inRows && !v.discard && v.others > 0 && v.othersShut; }),
    "H8 a hold on an order moved back to Agreed, placed, or with its Accept rejected and offered again (Agreed or Ready), draws Retry cash, live in the held cash's rows, no Discard hold, and every other control of the card shut, Agree again among them: " + J(away));
  ok(away["agreed, written off"].retry && away["agreed, written off"].retryLive && away["agreed, written off"].discard && away["agreed, written off"].discardLive
    && away["agreed, written off"].othersShut,
    "H8 a hold on an order Agreed and written off draws Retry cash and Discard hold, both live, every other control shut: " + J(away["agreed, written off"]));
  /* the review of 15 Dec 2026: Retry cash landing on an Agreed order leaves the line it lands with on the card, as at Ready, once the read shows the cash paid */
  const h8r = await admin({ status: "acknowledged" }, (path) => Response.json(path.endsWith("/cash") ? { ok: true } : { ok: false, error: "fixture" }, { status: path.endsWith("/cash") ? 200 : 409 }));
  let h8rs = null;
  try {
    h8r.order.paid = 50;
    const b = h8r.act("order.cash-retry"); if (b) b.click(); await h8r.quiet(); await h8r.quiet();
    h8rs = { posts: h8r.posts.map((x) => x.path.split("/").pop()), kept: h8r.kept(), note: h8r.note(), held: shape(h8r) };
  } finally { h8r.w.close(); }
  ok(!!h8rs && J(h8rs.posts) === J(["cash"]) && h8rs.kept === null && h8rs.note === "Recorded: RM 50.00 in cash. RM 0.00 still owed." && !h8rs.held.retry,
    "H8 Retry cash landing on an Agreed order clears the hold and the card says what was recorded, as at Ready: " + J(h8rs));

  const h5 = await admin({ writtenOff: WO });
  let h5a = null, h5b = null;
  try {
    const shutBefore = h5.shut("order.amend") && h5.shut("order.handed");
    const readsHeld = h5.reads.length; await h5.tick(); const pollHeld = h5.reads.length - readsHeld;
    await h5.discard();
    const sheet = h5.sheet();
    h5a = { posts: h5.posts.length, title: sheet && sheet.querySelector(".amb-sheet__title")?.textContent, lines: sheet ? [...sheet.querySelectorAll(".amb-sheet__body p")].map((x) => x.textContent) : [],
      go: d0(h5.d, "ynGo"), keep: d0(h5.d, "ynKeep") };
    await h5.go();
    const readsFree = h5.reads.length; await h5.tick(); const pollFree = h5.reads.length - readsFree;
    h5b = { posts: h5.posts, kept: h5.kept(), held: shape(h5), live: !h5.shut("order.amend") && !h5.shut("order.handed") && !!h5.act("order.amend") && !!h5.act("order.handed"),
      said: h5.said(), note: h5.note(), shutBefore, pollHeld, pollFree };
  } finally { h5.w.close(); }
  ok(!!h5a && h5a.posts === 0 && h5a.title === "Discard this cash hold?" && J(h5a.lines) === J(["RM 50.00 in cash, not confirmed.", "Discarding records nothing."])
    && h5a.go === "Discard it" && h5a.keep === "Keep it",
    "H5 Discard hold asks on the Sheet first, sending nothing: Discard this cash hold?, RM 50.00 in cash, not confirmed., Discarding records nothing., Discard it or Keep it: " + J(h5a));
  ok(!!h5b && J(h5b.posts) === J([{ path: "/all/maker/orders/" + HID + "/hold", body: { rid: HRID } }]),
    "H5 Discard it sends one POST, to /hold with the hold's own request id, and none to /cash: " + J(h5b && h5b.posts));
  ok(!!h5b && h5b.kept === null && !h5b.held.retry && !h5b.held.discard && h5b.shutBefore && h5b.live && h5b.said === "Discarded: RM 50.00 in cash, not recorded." && h5b.note === ""
    && h5b.pollHeld === 0 && h5b.pollFree === 1,
    "H5 on the Desk's stale the hold is gone from this device, the card's controls are live again, it says what went, and the Orders poll that the hold had stopped reads again: " + J(h5b));
  const h5r = await admin({ status: "done", paid: 50, moved: 1 }, answered({ ok: true, stale: true, recorded: true }));
  let h5rs = "";
  try { await h5r.discard(); await h5r.go(); h5rs = [h5r.said(), h5r.kept()]; } finally { h5r.w.close(); }
  ok(J(h5rs) === J(["Discarded here. RM 50.00 is recorded already.", null]),
    "H5 where the Desk says the cash was recorded, the card says it was discarded here and RM 50.00 is recorded already: " + J(h5rs));
  /* the review of 07 Dec 2026: the Desk's record of the cash can be gone where the cash itself landed (a tap that failed after the Counter took it), so where
     the order as read is paid to the hold's own figure, RM 50.00 over the RM 0 it stood at, not recorded is never said */
  const h5p = await admin({ status: "done", paid: 50, moved: 1 });
  let h5ps = "";
  try { await h5p.discard(); await h5p.go(); h5ps = [h5p.said(), h5p.kept(), h5p.posts.length]; } finally { h5p.w.close(); }
  ok(J(h5ps) === J(["Discarded here. Check the order's paid figure.", null, 1]),
    "H5 where the Desk says not recorded but the order as read is paid to the hold's own figure, the card says it was discarded here and to check the order's paid figure: " + J(h5ps));

  const refusals = [["409, the order still open", answered({ ok: false, error: OPEN }, 409), "Hold kept: the order is still open."],
    ["409, money on its way", answered({ ok: false, error: ONWAY }, 409), "Hold kept: money is on its way to this order."],
    ["409, the cash still being recorded", answered({ ok: false, error: RECORDING }, 409), "Hold kept: the cash is still being recorded. Try in a minute."],
    ["503, the book not read", answered({ ok: false, error: UNREAD }, 503), "Hold kept: the book could not be read. Try in a minute."],
    /* review of Part 4: a 200 that does not say stale is no yes, so nothing is forgotten (the guard on result.stale) */
    ["200, ok and no stale", answered({ ok: true }), "The Counter could not do that. Try again."],
    ["200, stale false", answered({ ok: true, stale: false }), "The Counter could not do that. Try again."],
    ["a lost answer", () => { throw new Error("fixture: the answer was lost"); }, "Not sent. Check the connection and try again."],
    ["401, the sign-in ended", answered({ ok: false, error: "Admin access required" }, 401), "Your sign-in has ended."]];
  const h6 = [];
  for (const [name, answer, words] of refusals) {
    const p = await admin({ writtenOff: WO }, answer);
    try {
      await p.discard(); await p.go();
      const r = { name, posts: p.posts.map((x) => x.path.split("/").pop()), kept: p.kept() === KEPT, retry: !!p.act("order.cash-retry"), discard: !!p.act("order.cash-discard"),
        note: p.note(), ended: p.d.body.classList.contains("ended"),
        /* the re-check of Part 4: drawn is not enough, each must be live once the Discard it answered is over */
        retryLive: !!p.act("order.cash-retry") && !p.shut("order.cash-retry"), discardLive: !!p.act("order.cash-discard") && !p.shut("order.cash-discard") };
      r.ok = J(r.posts) === J(["hold"]) && r.kept && r.retry && r.discard && r.note === words && r.ended === (name.indexOf("401") === 0);
      h6.push(r);
    } finally { p.w.close(); }
  }
  ok(h6.length === refusals.length && h6.every((r) => r.ok),
    "H6 on a 409, a 503, a 200 that does not say stale, a lost answer or a 401 the hold stays on this device byte for byte, Retry cash and Discard hold stand, and the card says why in plain words: " + J(h6.filter((r) => !r.ok).concat(h6.length ? [] : ["none run"])));
  ok(h6.length === refusals.length && h6.every((r) => r.retryLive),
    "H6 after each refusal Retry cash is live again, not left shut by the Discard it answered: " + J(h6.filter((r) => !r.retryLive).map((r) => r.name).concat(h6.length ? [] : ["none run"])));
  ok(h6.length === refusals.length && h6.every((r) => r.discardLive),
    "H6 after each refusal Discard hold is live again, to be asked once more: " + J(h6.filter((r) => !r.discardLive).map((r) => r.name).concat(h6.length ? [] : ["none run"])));

  /* a hold whose cash the Desk confirmed, kept until a read includes it (Refresh cash): on a done order it may be discarded too, and the Sheet says it was recorded */
  const h4c = await admin({ status: "done", paid: 50, moved: 1 }, null, J({ v: 1, id: HID, body: J({ rid: HRID, amount: 50 }), beforePaid: 50, confirmed: true }));
  let h4cr = null;
  try {
    const refresh = h4c.act("order.cash-retry");
    await h4c.discard(); const sheet = h4c.sheet();
    h4cr = { refresh: refresh && refresh.textContent, discard: !!h4c.act("order.cash-discard"), lines: sheet ? [...sheet.querySelectorAll(".amb-sheet__body p")].map((x) => x.textContent) : [] };
  } finally { h4c.w.close(); }
  ok(!!h4cr && h4cr.refresh === "Refresh cash" && h4cr.discard && J(h4cr.lines) === J(["RM 50.00 in cash, recorded.", "Discarding records nothing."]),
    "H4 a confirmed hold on a done order draws Refresh cash and Discard hold, and its Sheet says the RM 50.00 in cash was recorded: " + J(h4cr));

  const h7 = await admin({ writtenOff: WO });
  let h7r = null;
  try {
    await h7.discard(); const up = !!h7.sheet();
    const keep = h7.d.getElementById("ynKeep"); if (keep) keep.click(); await h7.quiet();
    await h7.discard(); const x = h7.d.getElementById("ynX"); if (x) x.click(); await h7.quiet();
    h7r = { up, posts: h7.posts.length, kept: h7.kept() === KEPT, held: shape(h7), down: !h7.sheet() };
  } finally { h7.w.close(); }
  ok(!!h7r && h7r.up && h7r.posts === 0 && h7r.kept && h7r.held.retry && h7r.held.discard && h7r.down,
    "H7 Keep it, or the Sheet's close, sends nothing and leaves the hold as it was: " + J(h7r));

  /* ---- H2 AND H3, THROUGH BOTH WORKERS: the Counter and its order book, the maker bridge and the Desk, the Desk's D1 the migrated schema on node:sqlite ---- */
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import("node:sqlite")); } catch (e) { /* older runtime */ }
  if (!DatabaseSync) { if (skip) skip("node:sqlite is unavailable here, so the hold was not driven through the Workers"); return; }
  const O = await import("../stmt/orders.js");
  const { makerOrderOnce } = await import("../src/maker-request.js");
  const { surface } = await import("./test-surface-harness.mjs");
  const s = await surface();
  try {
    const db = new DatabaseSync(":memory:");
    for (const f of readdirSync(join(REPO, "migrations")).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(join(REPO, "migrations", f), "utf8"));
    /* the Desk's D1: every statement the Desk runs is kept, and the store can be made to fail its book read */
    const said = [];
    let down = false;
    s.deskEnv.SALT_LEDGER = { prepare(sql) {
      const st = db.prepare(sql);
      const mk = (a) => ({
        async run() { said.push(sql); const r = st.run(...a); return { meta: { changes: Number(r.changes || 0) } }; },
        async first() { said.push(sql); if (down && /FROM entry/.test(sql)) throw new Error("fixture: the store will not answer"); const r = st.get(...a); return r === undefined ? null : r; },
        async all() { said.push(sql); if (down && /FROM entry/.test(sql)) throw new Error("fixture: the store will not answer"); return { results: st.all(...a) }; } });
      const self = mk([]); self.bind = (...a) => mk(a); return self;
    } };
    const U = "hold-ab01", CODE = "CH1-ZED", at = new Date(Date.now() - 3600e3).toISOString(), digest = "hold-list";
    await s.queue.put("stmt-users", J({ [U]: CODE }));
    db.prepare("INSERT INTO snapshot (one,v,stamped) VALUES (1,'v900',NULL)").run();
    db.prepare("INSERT INTO state (key,doc) VALUES ('roster',?)").run(J([CODE]));
    let seq = 0, n = 0;
    const row = (rid, date, patch) => db.prepare("INSERT INTO entry (collection,seq,hash,doc) VALUES ('sales',?,?,?)")
      .run(seq++, "h" + seq, J(Object.assign({ rid, customer: CODE, product: "salt", date, qty: 2, total: 100, cash: 0, deliveredQty: 0 }, patch || {})));
    /* an order of theirs on the order book, moved by the Desk's own steps, its row named by key and rid as the reconcile marks it */
    const IDS = ["20261207090001-hs1", "20261207090002-hs2", "20261207090003-hs3", "20261207090004-hs4", "20261207090005-hs5", "20261207090006-hs6", "20261207090007-hs7",
      "20261207090008-hs8", "20261207090009-hs9", "20261207090010-hs10", "20261207090011-hs11"];
    const make = (steps, mark) => {
      const order = O.decidePlace(U, { product: "salt", qty: 2, total: 100, unit: 50, mode: "collect", place: "", forFriend: false, week: "", digest,
        rid: "hold-place-" + (++n) + "-padding-pad" }, [], at, digest).ev.order;
      order.id = IDS[n - 1];
      s.harness.book.append(null, U, order.id, { kind: "place", at, order }, null);
      for (const body of steps.slice(0, 1)) s.harness.book.run("desk", { u: U, id: order.id, body });
      if (mark) s.harness.book.append(null, U, order.id, { kind: "mark", at, mark }, s.harness.book.order(U, order.id));
      for (const body of steps.slice(1)) s.harness.book.run("desk", { u: U, id: order.id, body });
      return order.id;
    };
    const ACK = { status: "acknowledged", mode: "deliver", delivery: 0 }, READY = { status: "ready", maker: true };   /* a delivery is ready with no point named */
    const keyOf = (d) => CODE + "|" + d + "|100";
    row("s9801", "2026-12-01"); row("s9802", "2026-12-02", { defaulted: true }); row("s9803", "2026-12-03", { cash: 0, deliveredQty: 2 });
    row("s9804", "2026-12-04", { cash: 100, deliveredQty: 2 }); row("s9805", "2026-12-05", { cash: 100, deliveredQty: 2 }); row("s9806", "2026-12-06", { cash: 100, deliveredQty: 2 });
    row("s9807", "2026-12-07", { cash: 100, deliveredQty: 2 }); row("s9808", "2026-11-30", { cash: 100, deliveredQty: 2 });
    const idOpen = make([ACK, READY], { ledgerKey: keyOf("2026-12-01"), rid: "s9801" });
    const idOff = make([ACK, READY, { bookEnd: "writtenOff" }], { ledgerKey: keyOf("2026-12-02"), rid: "s9802" });
    const DONE = [ACK, READY, { cash: { amount: 100 } }, { handover: { units: 2, mode: "deliver" } }];
    const idDraft = make(DONE, { ledgerKey: keyOf("2026-12-03"), rid: "s9803" });
    const idLive = make(DONE, { ledgerKey: keyOf("2026-12-04"), rid: "s9804" });
    const idMid = make(DONE, { ledgerKey: keyOf("2026-12-05"), rid: "s9805" });
    const idRec = make(DONE, { ledgerKey: keyOf("2026-12-06"), rid: "s9806" });
    const idCan = make([ACK, { status: "cancelled", maker: true }], null);
    const idPay = make(DONE, { ledgerKey: keyOf("2026-12-07"), rid: "s9807" });
    const idDiff = make(DONE, { ledgerKey: keyOf("2026-11-30"), rid: "s9808" });
    const idDec = make([{ status: "declined" }], null);   /* declined before it was agreed: no row, nothing paid */
    const idCanPaid = make([ACK, { status: "cancelled", maker: true }], null);   /* cancelled before its row, as idCan, a cash naming it on its way */
    const ALL = [idOpen, idOff, idDraft, idLive, idMid, idRec, idCan, idPay, idDiff, idDec, idCanPaid];
    const states = ALL.map((id) => { const o = s.harness.book.order(U, id) || {}; return [o.status, !!o.writtenOff, o.paid, o.moved]; });
    /* the money facts: a cash on idDraft's row drafted and not folded, typed on the Desk and naming no order, so the row's room alone reads it; a cash of
       RM 50 drafted naming idCanPaid by its id, under a key no row on the book carries (the review of 07 Dec 2026); a yes of his waiting at cash on idLive,
       waiting at pay on idPay (a claim answered Received, nothing drafted yet) and differing at cash on idDiff */
    const RID = (k) => ("holdCashRequest" + k + "0000000000000000").slice(0, 32);
    const pending = (id, entry) => db.prepare("INSERT INTO draft (id,status,collection,entry,row,reasoning,flags,party,drafter,drafted_at) VALUES (?,'pending','sales',?,'{}','fixture','[]',?,'orders',?)")
      .run(id, J(Object.assign({ at: id, type: "SELL", party: CODE, status: "Payment" }, entry)), CODE, id);
    pending("2026-12-07T01:00:00.000Z", { payload: { mode: "amend", kind: "Fulfilment", direction: "SELL", party: CODE, rid: "s9803", orderKey: keyOf("2026-12-03"), cash: 100 } });
    pending("2026-12-07T01:00:01.000Z", { orderId: idCanPaid, counter: true,
      payload: { mode: "amend", kind: "Fulfilment", direction: "SELL", party: CODE, orderKey: keyOf("2026-11-29"), cash: 50 } });
    const yes = (oid, stage, status) => db.prepare("INSERT INTO preapproval (id,order_id,u,stage,hash,shown,entry,status,at) VALUES (?,?,?,?,'h','{}',NULL,?,?)")
      .run(oid + "|" + stage + "|" + at, oid, U, stage, status, at);
    yes(idLive, "cash", "waiting"); yes(idPay, "pay", "waiting"); yes(idDiff, "cash", "differs");
    ok(J(states) === J([["ready", false, 0, 0], ["ready", true, 0, 0], ["done", false, 100, 2], ["done", false, 100, 2], ["done", false, 100, 2], ["done", false, 100, 2],
      ["cancelled", false, 0, 0], ["done", false, 100, 2], ["done", false, 100, 2], ["declined", false, 0, 0], ["cancelled", false, 0, 0]]),
      "H2 the fixture: an order ready, one ready and written off, six done (paid and handed over), two cancelled before their row and one declined, on the order book: " + J(states));
    /* the hold's own cash, kept by makerOrderOnce itself under its request id, its road held open until the check lets it land; and a handover kept and
       answered under another id, so a record under a hold's id that is no cash */
    let began = null, land = null;
    const begun = new Promise((r) => { began = r; }), landing = new Promise((r) => { land = r; });
    const midOnce = makerOrderOnce(s.deskEnv.SALT_LEDGER, RID(5), "cash", { id: idMid, amount: 100 }, () => { began(); return landing; });
    await begun;
    const handed = await makerOrderOnce(s.deskEnv.SALT_LEDGER, RID(6), "handed", { id: idRec, qty: 2 }, async () => ({ ok: true, order: { id: idRec } }));

    /* each answer is read alone: what it said to the store, and every table, the site's orders and the Desk's KV before and after it */
    const table = (t) => J(db.prepare("SELECT * FROM " + t + " ORDER BY 1").all());
    const snap = () => ({ draft: table("draft"), preapproval: table("preapproval"), maker_request: table("maker_request"),
      orders: J(ALL.map((id) => s.harness.book.order(U, id))), kv: s.queue.writes });
    const heard = [], moved = [];
    const ask = async (id, rid) => {
      const b = snap(), n0 = said.length;
      const r = await s.deskCall("/_internal/maker/orders/" + id + "/hold", { rid }), j = await r.json().catch(() => ({}));
      heard.push(...said.slice(n0));
      const a = snap();
      for (const k of Object.keys(b)) if (J(a[k]) !== J(b[k])) moved.push(id + " " + k);
      return { status: r.status, j };
    };
    const aOpen = await ask(idOpen, RID(1)), aOff = await ask(idOff, RID(2)), aDraft = await ask(idDraft, RID(3)), aLive = await ask(idLive, RID(4));
    const aPay = await ask(idPay, RID(8)), aDiff = await ask(idDiff, RID(9));
    const aMid = await ask(idMid, RID(5));
    land({ ok: true, order: { id: idMid } });
    const midLanded = await midOnce;
    const aRec = await ask(idMid, RID(5)), aOther = await ask(idRec, RID(6)), aCan = await ask(idCan, RID(7)), aDec = await ask(idDec, RID(15));
    const aNamed = await ask(idCanPaid, RID(16));
    down = true; const aDown = await ask(idOff, RID(2)); down = false;
    /* the review of 07 Dec 2026: a mirror with no snapshot is one being seeded, as previewAck reads it, never a book with no row */
    db.prepare("DELETE FROM snapshot").run(); const aSeed = await ask(idOff, RID(2)); db.prepare("INSERT INTO snapshot (one,v,stamped) VALUES (1,'v900',NULL)").run();
    ok(aOpen.status === 409 && aOpen.j.code === "open" && aOpen.j.error === OPEN,
      "H2 through the Desk an open order's hold is refused 409, the order still open: " + J(aOpen));
    ok(aOff.status === 200 && J(aOff.j) === J({ ok: true, stale: true, recorded: false }) && aCan.status === 200 && J(aCan.j) === J({ ok: true, stale: true, recorded: false }),
      "H2 through the Desk a written-off order's hold is stale with nothing on its way, and so is a cancelled one's whose row never reached the book: " + J([aOff, aCan]));
    ok(aDec.status === 200 && J(aDec.j) === J({ ok: true, stale: true, recorded: false }),
      "H2 through the Desk a declined order's hold is stale with nothing on its way, as a cancelled one's (his answer of 07 Dec 2026): " + J(aDec));
    ok(aDraft.status === 409 && aDraft.j.code === "onWay" && aDraft.j.error === ONWAY,
      "H2 through the Desk a done order's hold is refused 409 while a cash of RM 100 drafted on its row, naming no order, waits under Approve: " + J(aDraft));
    ok(aLive.status === 409 && aLive.j.code === "onWay",
      "H2 through the Desk a done order's hold is refused 409 while a yes of his waits at cash: " + J(aLive));
    ok(aPay.status === 409 && aPay.j.code === "onWay" && aPay.j.error === ONWAY,
      "H2 through the Desk a done order's hold is refused 409 while a yes of his waits at pay, their claim answered Received and nothing drafted yet: " + J(aPay));
    ok(aDiff.status === 409 && aDiff.j.code === "onWay" && aDiff.j.error === ONWAY,
      "H2 through the Desk a done order's hold is refused 409 while a yes of his at cash differs from its row: " + J(aDiff));
    ok(aMid.status === 409 && aMid.j.code === "recording" && aMid.j.error === RECORDING && !!midLanded && midLanded.ok === true
      && aRec.status === 200 && J(aRec.j) === J({ ok: true, stale: true, recorded: true }),
      "H2 through the Desk the hold's own cash, kept by makerOrderOnce under its id with no answer yet, refuses it 409; once that cash lands the hold is stale and recorded: "
        + J([aMid, midLanded, aRec]));
    ok(!!handed && handed.ok === true && aOther.status === 200 && J(aOther.j) === J({ ok: true, stale: true, recorded: false }),
      "H2 through the Desk a record under the hold's id that is no cash (a handover's, answered) is not the cash's: the hold is stale and not recorded: " + J([handed, aOther]));
    ok(aDown.status === 503 && aDown.j.code === "unread" && aDown.j.error === UNREAD,
      "H2 through the Desk a book that will not answer refuses the hold 503, never stale: " + J(aDown));
    ok(aNamed.status === 409 && aNamed.j.code === "onWay" && aNamed.j.error === ONWAY,
      "H2 through the Desk a cancelled order's hold is refused 409 while a cash of RM 50 drafted naming it waits under Approve, under a key no row on the book carries: " + J(aNamed));
    ok(aSeed.status === 503 && aSeed.j.code === "unread" && aSeed.j.error === UNREAD,
      "H2 through the Desk a mirror with no snapshot, one being seeded, refuses the hold 503, never stale: " + J(aSeed));
    const writes = heard.filter((q) => !/^\s*(SELECT|WITH)\b/i.test(q));
    ok(heard.length > 0 && writes.length === 0 && moved.length === 0,
      "H2 every answer leaves draft, preapproval, maker_request, the site's orders and the Desk's store as they were, no statement but a read run: "
        + J({ read: heard.length, writes, moved }));

    /* ---- H3. THE BRIDGE TAKES hold AND NO OTHER NEW WORD ---- */
    const NEAR = ["holds", "unhold", "discard", "drop", "forget", "release", "Hold"];
    const b0 = s.bridge.length;
    const via = await s.owner("/all/maker/orders/" + idOff + "/hold", { rid: RID(2) }), viaJ = await via.json().catch(() => ({}));
    const crossed = s.bridge.slice(b0);
    const nearCounter = [];
    for (const w of NEAR) { const b1 = s.bridge.length, r = await s.owner("/all/maker/orders/" + idOff + "/" + w, { rid: RID(2) }); nearCounter.push([w, r.status, s.bridge.length - b1]); }
    ok(via.status === 200 && J(viaJ) === J({ ok: true, stale: true, recorded: false }) && J(crossed) === J(["/_internal/maker/orders/" + idOff + "/hold"])
      && nearCounter.every(([, st, b]) => st === 404 && b === 0),
      "H3 Salt Admin's hold crosses the bridge to the Desk's own answer, and no near word does: " + J({ status: via.status, j: viaJ, crossed, nearCounter }));
    const nearDesk = [];
    for (const w of NEAR) { const r = await s.deskCall("/_internal/maker/orders/" + idOff + "/" + w, { rid: RID(2) }); nearDesk.push([w, r.status, (await r.json().catch(() => ({}))).error]); }
    const extra = await s.deskCall("/_internal/maker/orders/" + idOff + "/hold", { rid: RID(2), amount: 50 }), bare = await s.deskCall("/_internal/maker/orders/" + idOff + "/hold", {});
    const extraJ = await extra.json(), bareJ = await bare.json();
    ok(nearDesk.every(([, st, e]) => st === 404 && e === "not found") && extra.status === 400 && extraJ.error === "Unsupported order action fields."
      && bare.status === 400 && bareJ.error === "Send the action's immutable request id.",
      "H3 the Desk's gate answers 404 to every near word, and its hold takes the request id and nothing else: " + J({ nearDesk, extra: [extra.status, extraJ.error], bare: [bare.status, bareJ.error] }));
    /* a real order's refusal reaches Salt Admin with the Desk's code, as a practice order's answer carries it; and only the hold's code crosses: a vault
       conflict's (src/worker.js handleVaultInput), answered here by the Desk's side of the bridge, is dropped as it always has been */
    const viaOpen = await s.owner("/all/maker/orders/" + idOpen + "/hold", { rid: RID(1) }), viaOpenJ = await viaOpen.json().catch(() => ({}));
    ok(viaOpen.status === 409 && viaOpenJ.code === "open" && viaOpenJ.error === OPEN,
      "H3 a real order's refusal of the hold reaches Salt Admin with the Desk's code, as a practice order's does: " + J({ status: viaOpen.status, j: viaOpenJ }));
    const deskFetch = s.env.DESK_MAKER.fetch;
    s.env.DESK_MAKER.fetch = (request) => new URL(request.url).pathname === "/_internal/maker/inputs/add-id"
      ? Response.json({ ok: false, code: "vaultConflict", error: "fixture: the vault changed" }, { status: 409 }) : deskFetch(request);
    let vault = null;
    try { const r = await s.owner("/all/maker/inputs/add-id", { at: "2026-12-07T01:00:00.000Z" }); vault = { status: r.status, j: await r.json().catch(() => ({})) }; }
    finally { s.env.DESK_MAKER.fetch = deskFetch; }
    ok(!!vault && vault.status === 409 && vault.j.error === "fixture: the vault changed" && !Object.hasOwn(vault.j, "code"),
      "H3 only the hold's code crosses the bridge: a vault conflict's code on Add ID is dropped as before, that road not this part's: " + J(vault));

    /* a practice order: answered on the Counter, in the Desk's words, recorded where its cash landed under the hold's id */
    const ex = Object.assign(O.decidePlace("0000-0002", { product: "salt", qty: 1, total: 100, unit: 100, mode: "collect", place: "", forFriend: false, week: "", digest,
      rid: "hold-practice-0001-pad" }, [], at, digest).ev.order, { id: "20261207090000-exhd1", status: "ready", mode: "collect" });
    const exNo = Object.assign(O.decidePlace("0000-0002", { product: "salt", qty: 1, total: 100, unit: 100, mode: "collect", place: "", forFriend: false, week: "", digest,
      rid: "hold-practice-0002-pad" }, [], at, digest).ev.order, { id: "20261207090000-exhd2", status: "declined", mode: "collect" });
    await s.putFixture("0000-0002", { makerOrders: [ex, exNo], orders: [ex, exNo], prices: { digest } });
    const pr = async (action, body, oid) => { const r = await s.owner("/all/maker/orders/" + (oid || ex.id) + "/" + action, body); return { status: r.status, j: await r.json().catch(() => ({})) }; };
    const b2 = s.bridge.length;
    const pOpen = await pr("hold", { rid: RID(10) }), pDeclined = await pr("hold", { rid: RID(14) }, exNo.id);
    const pCash = await pr("cash", { amount: 100, rid: RID(11) }), pHand = await pr("handed", { qty: 1, rid: RID(12) });
    const pRec = await pr("hold", { rid: RID(11) }), pNot = await pr("hold", { rid: RID(13) });
    const holdsCrossed = s.bridge.slice(b2).filter((p) => /\/hold$/.test(p));
    ok(pOpen.status === 409 && pOpen.j.code === "open" && pOpen.j.error === OPEN && pCash.status === 200 && pHand.status === 200 && (pHand.j.order || {}).status === "done"
      && pRec.status === 200 && J(pRec.j) === J({ ok: true, stale: true, recorded: true, test: true }) && pNot.status === 200 && J(pNot.j) === J({ ok: true, stale: true, recorded: false, test: true })
      && holdsCrossed.length === 0,
      "H3 a practice order's hold is answered on the Counter with no Desk route called: refused while it is ready, in the Desk's words; once done, stale, and recorded only under the id its cash landed by: "
        + J({ pOpen, pCash: [pCash.status, pCash.j.error], pHand: [pHand.status, pHand.j.error, (pHand.j.order || {}).status], pRec, pNot, holdsCrossed }));
    ok(pDeclined.status === 200 && J(pDeclined.j) === J({ ok: true, stale: true, recorded: false, test: true }),
      "H3 a practice order declined, no claim of theirs waiting, is stale on the Counter as the Desk rules a declined order (his answer of 07 Dec 2026): " + J(pDeclined));
    /* the order book refusing the look-up for anything but other content under the hold's id is no answer: another reader wrote the practice account under a
       newer publication between the Counter's two reads, so the look-up is refused 409 as changed; the hold stands, 503, never read as recorded */
    const OrderBookRun = s.harness.book.run;
    let newer = false;
    s.harness.book.run = function (op, a) {
      if (op === "fixture-account" && a && a.actor === "orderreceipt" && !newer) {
        newer = true;
        const g = JSON.parse(a.generation);
        OrderBookRun.call(this, "fixture-account", Object.assign({}, a, { actor: "read", generation: J([g[0], "2099-01-01T00:00:00.000Z", g[2]]) }));
      }
      return OrderBookRun.call(this, op, a);
    };
    let pMoved = null;
    try { pMoved = await pr("hold", { rid: RID(11) }); } finally { delete s.harness.book.run; }
    ok(newer && !!pMoved && pMoved.status === 503 && pMoved.j.ok === false && !pMoved.j.stale && !("recorded" in pMoved.j),
      "H3 a practice order's hold is read as recorded on no refusal of the order book's but other content under its id: a publication moved between reads answers 503 and the hold stands: "
        + J(pMoved));
  } finally { s.close(); }
}
