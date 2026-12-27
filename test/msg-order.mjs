/* test/msg-order.mjs: A CUSTOMER'S MESSAGE BECOMES AN ORDER (his yes of 27 Dec 2026). On Salt Admin a line of theirs offers Make an order;
 * it opens their own page by the master, as Order for them does, with what they wrote read into the order sheet. Every code, name, word and
 * figure is invented.
 *  A. what a line is read as (msgRead): a size only beside a unit word or a shape's name, or alone; last time only when they say so; a question, a
 *     refusal, a second figure or a second shape reads as nothing; an unknown word is never at the check
 *  B. the page: where it is offered, the check, the facts said over it, the way back, Place, Shop where no size was read, the form where the way
 *     was not said, an associate, and an open that is refused */
import { richOwnerPage, byAct, enter } from "./maker-act.mjs";
import { stepTo, startAt, open as openCounter } from "./counter-b-kit.mjs";
import * as C from "../tools/stmt-crypto.mjs";

const J = JSON.stringify, U1 = "abcd-efgh", ROUTE = "/all/maker/customers/" + U1 + "/orders";
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const AT = { old: "2026-11-01T04:00:00.000Z", msg: "2026-11-05T04:00:00.000Z", late: "2026-11-06T04:00:00.000Z" };

export async function run({ ok, pageWork }) {
  const past = (id, o) => Object.assign({ id, u: U1, at: AT.old, status: "complete", product: "salt", qty: 2, moved: 2, mode: "collect", total: 200, unit: 100, paid: 200, payments: [],
    history: [{ at: AT.old, status: "placed", by: "customer" }], msgs: [] }, o);
  const LAST = past("20261101120000-last"), AFTER = past("20261106120000-aftr", { at: AT.late, status: "placed", moved: 0, paid: 0, qty: 5, total: 450 });
  const ck = await C.contentKey("msg-order-secret", U1);
  const list = { at: "2026-11-02T00:00:00.000Z", week: { monday: "2026-10-27", label: "This week" }, soon: [], digest: "msg-order-list",
    products: [{ product: "salt", unit: "unit", basis: "tier", sizes: [{ q: 1, price: 105 }, { q: 2, price: 200 }, { q: 5, price: 450 }] },
      { product: "oil", unit: "unit", basis: "tier", sizes: [{ q: 1, price: 40 }, { q: 3, price: 111 }] }] };
  const opened = { ok: true, byMaster: true, session: "", assoc: false, card: null, wrapMaster: await C.wrapKey("fixture-master", ck),
    env: await C.encryptWith(ck, J({ statements: [{ issued: "2026-11-01", label: "November", body: "<p>Statement</p>" }] })),
    prices: Object.assign({ at: list.at, week: list.week.monday, digest: list.digest }, await C.encryptWith(ck, J(list))) };
  /* a page on Salt Admin with the chat open: their lines, and the orders their account answers */
  const mk = async (o = {}) => {
    const st = { orders: o.orders || [LAST], refuse: false, assoc: !!o.assoc };
    const lines = (o.lines || []).map((m, i) => Object.assign({ by: "customer", at: AT.msg.replace("04:00", "04:0" + i) }, typeof m === "string" ? { text: m } : m));
    const p = await richOwnerPage({ pageWork, probe: true, threads: () => ({ ok: true, threads: [{ u: U1, quiet: null, msgs: JSON.parse(J(lines)) }] }),
      ...(o.sheetAnswer ? { sheetAnswer: o.sheetAnswer } : {}), ...(o.review ? { review: o.review } : {}),
      extra: (route) => route === "/open" ? (st.refuse ? { refuse: "Busy, try again." } : Object.assign({}, opened, { assoc: st.assoc }))
        : route === ROUTE ? { ok: true, order: past("20261107120000-made", { status: "placed", moved: 0 }), agreed: { accepted: true } }
        : route === "/all/orders/" + U1 ? { ok: true, orders: st.orders, claims: [], links: [], max: 0 } : undefined });
    const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); await p.work.quiet(); };
    await p.work.quiet(); enter(d, "customers", "messages"); await p.work.quiet(); await p.work.quiet();
    await click(d.querySelector('#makerChatList [data-thread="' + U1 + '"] .amb-row__main'));
    const lineOf = (s) => [...(d.getElementById("makerChatLines") || { children: [] }).children].find((li) => li.classList.contains("amb-msg") && t(li.querySelector(".amb-msg__text")).includes(s));
    const acts = (s) => { const li = lineOf(s); return li ? [...li.querySelectorAll(".amb-msg__acts [data-act]")].map((b) => b.getAttribute("data-act").replace("chat.line-", "")).filter((x) => x !== "react") : null; };
    const make = async (s) => { const li = lineOf(s); await click(li && li.querySelector('[data-act="chat.line"]')); await click(li && li.querySelector('[data-act="chat.line-order"]')); };
    const sheet = () => d.getElementById("osheet"), rows = () => (sheet() ? [...sheet().querySelectorAll(".amb-setting")].map((r) => t(r.querySelector(".amb-setting__name")) + "|" + t(r.querySelector(".amb-setting__value"))) : []);
    const chat = () => ({ list: !d.getElementById("roster").hidden, open: !!d.getElementById("makerChatLines"), who: t(d.querySelector("#makerChatOpen .amb-thread__title")) });
    return { p, d, st, click, lineOf, acts, make, sheet, rows, chat, sent: () => p.posts.filter((x) => x.route !== "/open" && !(x.body && x.body.seen)) };
  };

  /* ---- A: what a line is read as ---- */
  {
    const X = await mk({ lines: ["Hello"] });
    try {
      const all = [{ p: "salt", s: "cube", v: "" }, { p: "oil", s: "droplet", v: "" }, { p: "rice", s: "capsule", v: "black 200" }, { p: "ricejelly", s: "capsule", v: "jelly 100" }];
      const shapes = ["cube", "droplet", "lozenge", "capsule", "starburst", "sack", "ring"], last = { product: "oil", q: 3, mode: "collect" };
      const read = (text, books = all, was = last) => { const r = X.p.w.__owner("(function(a){ a=JSON.parse(a); return JSON.stringify(msgRead(a[0],a[1],a[2],a[3])); })(" + J(J([text, books, shapes, was])) + ")"), o = JSON.parse(r);
        return [o.product, o.q, o.way, o.sure].join(); };
      const holds = (name, cases) => { const got = cases.map((c) => [c[0], read(c[0], ...c.slice(2)), c[1]]), bad = got.filter((g) => g[1] !== g[2]); ok(cases.length > 0 && bad.length === 0, name + (bad.length ? ": " + J(bad) : "")); };
      const one = all.slice(0, 1), NONE = ",,,false";
      holds("A1 last time speaks only when they say it whole: the product, the size where they give none, and collect where it was collected",
        [["2 units please, same as last time", "oil,2,last,true"], ["Same as last time", "oil,3,last,true"], ["macam biasa", "oil,3,last,true"], ["The usual please", "oil,3,last,true"], ["same again", "oil,3,last,true"],
          ["same as last time", "oil,3,,false", all, { product: "oil", q: 3, mode: "deliver" }], ["same as last time", NONE, all, null], ["2 cubes, collect as last time", "salt,2,said,true"]]);
      holds("A2 a size stands before a unit word, beside a shape's name, or alone, and nowhere else: a unit with its figure after it is an address",
        [["2 cubes, collect", "salt,2,said,true"], ["cube 2, pick up please", "salt,2,said,true"], ["2.5 units cube ambil", "salt,2.5,said,true"], ["3", "salt,3,,false", one], ["3 please, collect", "salt,,said,false", one],
          ["2 kg collect", "salt,,said,false", one], ["2 units, collect", ",2,said,false"], ["2 units, collect", "salt,2,said,true", one],
          ["collect, unit 12", "salt,,said,false", one], ["deliver to unit 2", "salt,,,false", one], ["2x cube, collect", "salt,,said,false"]]);
      holds("A3 a variant's own figure is its name and never a size, and a shape two of them share names neither",
        [["2 units Black 200, pick up", "rice,2,said,true"], ["jelly 100, 4 units collect", "ricejelly,4,said,true"], ["black 200 collect", "rice,,said,false"], ["2 capsules collect", ",2,said,false"], ["2 cubes black 200", NONE]]);
      holds("A4 a question, a refusal, a second figure or a second shape reads as nothing at all",
        ["2 cubes, collect?", "not 2 cubes", "don't send 2 cubes", "don\u2019t send 2 cubes", "Jangan 2 cubes", "cancel my 2 cubes", "change to 2 cubes", "2 cubes or 3 cubes", "1,000 units cube", "1/2 cube", "2 units cube and droplet", ".5 cube collect", "cube .25 collect", "x nak 2 cube", "xnak 2 cube ambil", "takde 2 cube", "kurang 2 cube", "less 2 cubes"].map((x) => [x, NONE]));
      holds("A5 a word not known never reaches the check, in any script, a link among them with nothing of its own read, and a last time told with one in the way is not taken",
        [["2 cubes for Ali, collect", "salt,2,said,false"], ["2 cubes, collect https://maps.app.goo.gl/9?q=3", "salt,2,said,false"], ["2 cubes collect \u8bf7", "salt,2,said,false"], ["same as Ali", NONE], ["same day please", NONE], ["cube before Friday", "salt,,,false"], ["the usual price please", NONE],
          ["collect order #5", "salt,,said,false", one], ["# 5 collect", "salt,,said,false", one], ["order #2 collect", ",,said,false"]]);
      holds("A5b a line that may speak of an order they already have opens the form and never the check, and asking to have some is still an order",
        [["can i collect my 2 cubes", "salt,2,said,false"], ["collect the 2 cubes", "salt,2,said,false"], ["have you 2 cubes to collect", "salt,2,said,false"], ["i have 2 cubes to collect", "salt,2,said,false"], ["can i have my 2 cubes, collect", "salt,2,said,false"],
          ["Can I have 2 cubes, collect, thank you", "salt,2,said,true"], ["My usual please", "oil,3,last,true"]]);
      holds("A6 a delivery is never chosen for them, and a shape their list does not sell is no other product",
        [["deliver 2 cubes", "salt,2,,false"], ["Hantar 2 cubes, same as last time", "salt,2,,false"], ["2 rings, collect", ",2,said,false", one]]);
    } catch (e) { ok(false, "the reading stopped on an error: " + (e && e.stack)); } finally { X.p.w.close(); }
  }

  /* ---- B1: where it is offered ---- */
  {
    const X = await mk({ lines: ["2 units please, same as last time", { by: "desk", text: "Yes, of course." }] });
    try {
      const theirs = X.acts("2 units please"), his = X.acts("Yes, of course");
      X.p.w.__owner("OWNER.master=''; drawMakerThreadLines(true,true)");
      const noMaster = X.acts("2 units please");
      ok(J(theirs) === J(["order", "reply", "copy"]) && !!his && !his.includes("order") && J(noMaster) === J(["reply", "copy"]),
        "B1 Make an order leads what a line of theirs does, never on his own line, and never without the master Order for them opens with: " + J([theirs, his, noMaster]));
    } catch (e) { ok(false, "B1 stopped on an error: " + (e && e.stack)); } finally { X.p.w.close(); }
    const N = await mk({ lines: ["2 units please"], sheetAnswer: (j) => { j.accounts.forEach((a) => { if (a.username === U1) a.account = false; }); return j; } });
    try { ok(J(N.acts("2 units please")) === J(["reply", "copy"]), "B1b nor where their account is not made yet: " + J(N.acts("2 units please"))); } catch (e) { ok(false, "B1b stopped on an error: " + (e && e.stack)); } finally { N.p.w.close(); }
  }

  /* ---- B2 and B3: the check, and back to the chat with nothing sent ---- */
  {
    const X = await mk({ lines: ["Hello there", "2 units please, same as last time"] });
    try {
      const { d } = X, box0 = d.querySelector("#makerChatOpen form.amb-compose textarea"); box0.value = "One moment"; box0.dispatchEvent(new X.p.w.Event("input", { bubbles: true }));
      await X.make("2 units please");
      const s = X.sheet(), said = t(d.getElementById("oMsg")), title = t(d.getElementById("oshT")), line = s ? [t(s.querySelector(".amb-row__title")), t(s.querySelector(".amb-row__sub"))] : [], go = t(d.getElementById("oPlace"));
      ok(!!s && title === "Make an order" && / wrote: 2 units please, same as last time$/.test(said) && J(line) === J(["Cube, 2 units", "Read from the message"])
        && X.rows().includes("Price|200.00100.00 a unit") && X.rows().includes("How they get it|Collect, as last time") && go === "Place it, 200.00" && !d.getElementById("oMsgSay") && X.sent().length === 0,
        "B2 a line that says all of it opens at the check at their own price, what they wrote over it, with nothing sent: " + J([title, said, line, X.rows(), go, t(d.getElementById("oMsgSay")), X.sent().map((x) => x.route)]));
      const bar = [t(d.getElementById("whoacct")) + " " + t(d.getElementById("cd")), d.getElementById("vas").hidden, t(d.getElementById("lock")), !!d.querySelector("#barw > .amb-notice[data-said] > #lock")];
      ok(/ wrote: 2 units please, same as last time$/.test(bar[0]) && bar[1] && bar[2] === "Back to the chat" && bar[3], "B2b the bar over their page says the message and the way back to the chat, marked as holding their words so a phone gives them its width: " + J(bar));
      await X.click(s && s.querySelector('[data-k="close"]'));
      const c = X.chat(), li = X.lineOf("2 units please"), box = d.querySelector("#makerChatOpen form.amb-compose textarea");
      ok(!X.sheet() && X.p.w.__owner("actMsg===null") && c.list && c.open && !!li && li.contains(d.activeElement) && li.querySelector(".amb-msg__acts").hidden && box && box.value === "One moment" && X.sent().length === 0 && X.p.w.location.hash === "#customers/messages",
        "B3 closing it goes back to the chat at the line, its menu shut, the words in his box kept, nothing sent and the address theirs, so a reload stays there: " + J([X.p.w.location.hash, !!X.sheet(), c, !!li && li.contains(d.activeElement), !!li && li.querySelector(".amb-msg__acts").hidden, box && box.value, X.sent().length]));
      /* the next account he opens is not this message's */
      enter(d, "customers", "accounts"); await X.p.work.quiet(); byAct(d, "acct.open", U1).click(); await X.p.work.quiet(); await X.click(byAct(d.getElementById("aopen"), "acct.view-as"));
      const v = [t(d.getElementById("lock")), d.getElementById("vas").hidden, t(d.getElementById("cd")), !!X.sheet() || !!d.querySelector("[data-said]")]; await X.click(d.getElementById("lock"));
      ok(J(v) === J(["Back to accounts", false, "", false]) && X.p.w.__owner("partNow") === "accounts", "B3b and View as them after it is as it was, its way back to Accounts: " + J([v, X.p.w.__owner("partNow")]));
    } catch (e) { ok(false, "B2 stopped on an error: " + (e && e.stack)); } finally { X.p.w.close(); }
  }

  /* ---- B4: Place goes through his route, and Sent goes back to the chat ---- */
  {
    const X = await mk({ lines: ["2 units please, same as last time"] });
    try {
      const { d } = X; await X.make("2 units please"); await X.click(d.getElementById("oPlace"));
      const b = X.sent(), sent = b.filter((x) => x.route === ROUTE), y = sent[0] && sent[0].body, words = t(X.sheet());
      const back = d.getElementById("oMsgBack"), see = d.getElementById("oSee");
      ok(b.length === 1 && !!y && y.product === "salt" && y.qty === 2 && y.mode === "collect" && y.total === 200 && y.digest === "msg-order-list" && !("note" in y)
        && /It is under their orders now[.]/.test(words) && !/We confirm it/.test(words) && !!back && !see,
        "B4 Place sends one order through his route at their list's total, none of their words with it, and Sent offers the chat: " + J([b.map((x) => [x.route, x.body]), words, !!back, !!see]));
      await X.click(back); const c = X.chat();
      ok(!X.sheet() && c.list && c.open, "B4b Back to the chat goes there: " + J([!!X.sheet(), c]));
    } catch (e) { ok(false, "B4 stopped on an error: " + (e && e.stack)); } finally { X.p.w.close(); }
  }

  /* ---- B5: what he should know before another order is made of it ---- */
  {
    const X = await mk({ lines: ["Hello there"], orders: [LAST, AFTER, past("ord-a1", { at: AT.old.replace("T04", "T05"), status: "acknowledged", moved: 0, paid: 0 })],
      review: (j) => { const a = j.orders.find((o) => o.id === "ord-a1"); a.at = AT.old; a.msgs = [{ by: "customer", at: AT.msg, text: "2 cubes, collect" }]; return j; } });
    try {
      const { d } = X; X.p.w.__owner("odLeft=function(){ return 250.5; }; sentWaiting=function(){ return 0; }");
      await X.make("2 cubes, collect"); const say = t(d.getElementById("oMsgSay")), ref = X.p.w.__owner("orderRef('20261106120000-aftr')"), on = X.p.w.__owner("orderRef('ord-a1')");
      ok(!!X.sheet() && say === "Said on order " + on + ", which is still open. This makes another. Order " + ref + " was placed after this message. They have 250.50 overdue, so their own page takes no order from them.",
        "B5 the sheet says the line was said on an order still open, that one was placed since, and that they are overdue: " + J(say));
      X.p.w.__owner("sentWaiting=function(){ return 300; }; sheetDraw()"); const s2 = t(d.getElementById("oMsgSay"));
      ok(!!s2 && !/overdue/.test(s2), "B5b a payment they sent that waits on him holds nothing, so it is not said: " + J(s2));
    } catch (e) { ok(false, "B5 stopped on an error: " + (e && e.stack)); } finally { X.p.w.close(); }
  }

  /* ---- B6: last time is one order, before the message ---- */
  {
    const two = [past("20261102120000-one", { at: AT.old.replace("01T", "02T"), sheet: "s9" }), past("20261102120000-two", { at: AT.old.replace("01T", "02T"), product: "oil", qty: 1, sheet: "s9" })];
    const got = [];
    for (const orders of [[LAST, AFTER], [LAST, ...two], [LAST, past("20261103120000-cncl", { at: AT.old.replace("01T", "03T"), product: "oil", qty: 3, status: "cancelled" })]]) {
      const X = await mk({ lines: ["same as last time"], orders });
      try { await X.make("same as last time"); got.push(X.sheet() ? t(X.sheet().querySelector(".amb-row__title")) : "Shop"); } catch (e) { got.push("stopped: " + (e && e.message)); } finally { X.p.w.close(); }
    }
    ok(J(got) === J(["Cube, 2 units", "Shop", "Cube, 2 units"]), "B6 last time is their newest order before the message: never one placed since, never one of several placed together, never a cancelled one: " + J(got));
  }

  /* ---- B7: no size to stand on is chosen on Shop, the words staying with him ---- */
  {
    const X = await mk({ lines: ["How are the cubes today?"] });
    try {
      const { d } = X; await X.make("How are the cubes");
      const at = [!!X.sheet(), X.p.w.__owner("tab"), t(d.getElementById("cd")), t(d.getElementById("lock"))];
      stepTo(d, "Cube", 5); const pane = [...d.querySelectorAll("#pPrices [data-st='add'], [data-st='add']")][0]; await X.click(pane); await X.click(d.getElementById("bkGo"));
      const form = [t(d.getElementById("oshT")), / wrote: How are the cubes today[?]$/.test(t(d.getElementById("oMsg"))), !!d.getElementById("oMsgUnits")];
      await X.click(X.sheet() && X.sheet().querySelector('[data-k="close"]')); const shut = [!!X.sheet(), X.chat().list];
      await X.click(d.getElementById("lock")); const c = X.chat();
      ok(!at[0] && at[1] === "prices" && at[2] === "How are the cubes today?" && at[3] === "Back to the chat" && J(form) === J(["Make an order", true, false]) && J(shut) === J([false, false]) && c.list && c.open && X.sent().length === 0,
        "B7 a line with no size opens their Shop with the words in the bar, the sheet he opens there carries them, closing it stays on Shop, and the bar goes back to the chat: " + J([at, form, shut, c]));
    } catch (e) { ok(false, "B7 stopped on an error: " + (e && e.stack)); } finally { X.p.w.close(); }
  }

  /* ---- B8: the way not said is asked, and the units can still be changed ---- */
  {
    const X = await mk({ lines: ["5 cubes for Ali"] });
    try {
      const { d } = X; await X.make("5 cubes for Ali");
      const pressed = X.sheet() ? [...X.sheet().querySelectorAll('[data-k^="mode:"]')].map((b) => b.getAttribute("aria-pressed")).join() : "", place = !!d.getElementById("oPlace"), line = X.sheet() ? t(X.sheet().querySelector("[data-sheet-lines] .amb-row__title")) : "";
      const onWay = d.activeElement && d.activeElement.getAttribute("data-k"), asks = X.sheet() ? [...X.sheet().querySelectorAll('[data-k^="mode:"], [data-k^="when:"], [data-k^="win:"]')].map(t).slice(0, 2).join() : "";
      await X.click(d.getElementById("oMsgUnits")); const val = [X.p.w.__owner("tab"), !!X.sheet(), X.p.w.__owner("draft.stq&&+draft.stq.salt"), t(d.getElementById("lock"))];
      ok(asks === "They collect,Deliver to them" && pressed === "false,false" && !place && line === "Cube, 5 units" && onWay === "mode:0" && J(val) === J(["prices", false, 5, "Back to the chat"]),
        "B8 a line that does not say how they get it opens the form with its size read and the way unchosen, in hand and asked as his to answer, and Change the units opens Shop at that size: " + J([asks, pressed, place, line, onWay, val]));
    } catch (e) { ok(false, "B8 stopped on an error: " + (e && e.stack)); } finally { X.p.w.close(); }
    const A = await mk({ lines: ["2 cubes, collect"], assoc: true });
    try {
      await A.make("2 cubes, collect"); const f = A.sheet() ? [...A.sheet().querySelectorAll('[data-k^="for:"]')].map((b) => t(b) + " " + b.getAttribute("aria-pressed")).join() : "";
      ok(!!A.sheet() && f === "Them false,A friend false" && !A.d.getElementById("oPlace"), "B8b an associate is always asked who it is for, however whole the line: " + J([f, !!A.d.getElementById("oPlace")]));
    } catch (e) { ok(false, "B8b stopped on an error: " + (e && e.stack)); } finally { A.p.w.close(); }
  }

  /* ---- B8c: a link in the line is said as the chat says it, never spelled out ---- */
  {
    const L = await mk({ lines: ["5 cubes to https://maps.app.goo.gl/AbCdEfGhIjKlMnOp12"] });
    try {
      await L.make("5 cubes to"); const bar = t(L.d.getElementById("cd")), over = t(L.d.getElementById("oMsg")), said = L.p.w.__owner("LINKS.plain('5 cubes to https://maps.app.goo.gl/AbCdEfGhIjKlMnOp12')");
      ok(!!L.sheet() && said !== "" && !/https|GhIj/.test(said) && bar === said && over.endsWith(" wrote: " + said), "B8c a link in what they wrote stands as the chat's own words for it, over the sheet and in the bar: " + J([bar, over]));
    } catch (e) { ok(false, "B8c stopped on an error: " + (e && e.stack)); } finally { L.p.w.close(); }
  }

  /* ---- B8d: none of it is on a customer's own page, whose script has no Salt Admin in it ---- */
  {
    const K = await openCounter({ ok, pageWork, orders: [] });
    try {
      await startAt(K.d); const c0 = K.d.querySelector("[data-k='mode:0']"); if (c0) { c0.click(); await K.settle(); }
      const go = K.d.getElementById("oGo"); if (go) { go.click(); await K.settle(); }
      const s = K.d.getElementById("osheet"), words = t(s), place = t(K.d.getElementById("oPlace"));
      ok(!!s && !!place && t(K.d.getElementById("oshT")) === "Check your order" && /You collect/.test(words) && !/Read from the message|wrote:|They /.test(words) && !K.d.getElementById("oMsg"),
        "B8d a customer's own order is checked as it was, in their words and with none of his: " + J([t(K.d.getElementById("oshT")), place, words.slice(0, 160)]));
    } catch (e) { ok(false, "B8d a customer's own check stopped on an error: " + (e && e.stack)); } finally { K.close(); }
  }

  /* ---- B9: an open that is refused leaves him in the chat, told, and leaves nothing for the next ---- */
  {
    const X = await mk({ lines: ["2 units please, same as last time"] });
    try {
      const { d } = X; X.st.refuse = true; await X.make("2 units please");
      const c = X.chat(), said = t(d.getElementById("rmsg")), left = X.p.w.__owner("[actMsg,actWant].join()");
      ok(!X.sheet() && c.list && c.open && /Busy|refused|again/i.test(said) && left === ",false", "B9 a refused open stays in the chat and says why, and the message is let go: " + J([!!X.sheet(), c, said, left]));
    } catch (e) { ok(false, "B9 stopped on an error: " + (e && e.stack)); } finally { X.p.w.close(); }
  }
}
