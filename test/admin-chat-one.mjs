/* test/admin-chat-one.mjs: SALT ADMIN, ONE CHAT A CUSTOMER (18 Dec 2026, his words "all messages from a single customer appears in one, consolidated" and
 * "make sure the chat has as many features like Telegram as much as possible"). Each check is red under its own mutation (test/admin-chat-one.mutations.json):
 *   1  Messages lists a customer once, however many of their orders they wrote on: one row, its last line tagged with the order it was said on, and how
 *      many of their lines wait beside Reply
 *   2  the open chat holds their messages and every order's lines in time order, an order's line tagged with its reference
 *   3  the box answers where they last wrote (the newest line of theirs that waits), and the choice of where it answers lists their messages and each order
 *   4  choosing their messages moves the box there and keeps his words
 *   5  Send on an order is the order's move with his message, and the answer names any other conversation of theirs that still waits
 *   6  No reply needed clears the whole chat: every conversation of theirs that waits is marked
 *   7  the search finds a chat by words said in it, its row showing that line, and says so when nothing holds them
 *   8  a line that lands while he has scrolled up is counted on the pill that takes him to the newest, and the pill takes him there
 *   9  the open chat marks only a roster code for the vault to name (data-who), so the unlock names the customer in its head and the page settles: the pane once
 *      carried the username there, and the painter, finding no name for it, took the head's name away as fast as it put it back, and the page never came to rest
 *  10  (review of 18 Dec 2026) Reply on Needs you's card for their message opens the chat with the box on their messages, though their newest waiting line is on an order:
 *      only a tap on their row in Messages opens it where they last wrote
 *  11  (review) from a laptop's width the chat scrolls in its own column, and the pill reads that column: a line of theirs that lands there is counted (his own is not), and
 *      the pill takes him down it
 *  12  (review) a waiting row's age and words are their line that waits, never a newer line of his on another conversation
 * Drawn by the maker harness (test/maker-act.mjs). */
import { richOwnerPage, enter, unlockPage } from "./maker-act.mjs";

const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const J = JSON.stringify;
const U1 = "abcd-efgh", U3 = "tvwx-yz23";
const T0 = "2026-10-09T02:00:00.000Z", T1 = "2026-10-09T03:00:00.000Z", T2 = "2026-10-09T04:00:00.000Z", T3 = "2026-10-09T05:00:00.000Z", T4 = "2026-10-09T06:00:00.000Z";

export async function run({ ok, pageWork }) {
  const fix = { threads: [
    { u: U1, msgs: [{ by: "customer", at: T1, text: "Is the price the same next week?" }], quiet: null },
    { u: U3, msgs: [{ by: "customer", at: T0, text: "Before noon please" }, { by: "desk", at: T1, text: "Goes out Friday morning." }], quiet: null }
  ] };
  const p = await richOwnerPage({ pageWork, threads: () => ({ ok: true, threads: JSON.parse(J(fix.threads)) }),
    review: (j) => {
      const r1 = j.orders.find((o) => o.id === "ord-r1"), a1 = j.orders.find((o) => o.id === "ord-a1");
      r1.msgs = [{ by: "customer", at: T0, text: "Can I collect at five?" }, { by: "desk", at: T2, text: "Yes, five is fine." }];
      a1.msgs = [{ by: "customer", at: T3, text: "Did my payment arrive?" }];
      return j;
    } });
  try {
    const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); };
    await p.work.quiet();
    enter(d, "customers", "messages"); await p.work.quiet(); await p.work.quiet();
    const rows = () => [...d.querySelectorAll("#makerChatList .athrow")];
    const row = (u) => d.querySelector('#makerChatList [data-thread="' + u + '"]');
    const pane = () => d.getElementById("makerChatOpen");
    const box = () => pane().querySelector("form.amb-compose textarea");
    const to = () => pane().querySelector('select[data-act="chat.to"]');
    const ref = (id) => { const o = [...d.querySelectorAll('#makerChatLines [data-order]')].find((x) => x.getAttribute("data-order") === id); return o ? t(o.querySelector(".chattag")) : ""; };
    /* 1 */
    const w = row(U1), n = w && w.querySelector(".amb-row__trail .amb-chip");
    ok(rows().length === 2 && d.querySelectorAll('#makerChatList [data-thread="' + U1 + '"]').length === 1 && !d.querySelector("#makerChatList [data-order-thread]")
      && !!n && t(n) === "2" && /^Waiting \d+ d, owes RM 100 · Order [^:]+: Did my payment arrive[?]$/.test(t(w.querySelector(".amb-row__sub")))
      && /2 waiting/.test(w.querySelector(".amb-row__main").getAttribute("aria-label")),
      "a customer is one row, their last line tagged with its order and their lines waiting counted beside Reply: " + J([rows().length, n && t(n), w && t(w.querySelector(".amb-row__sub"))]));
    await click(w.querySelector(".amb-row__main"));
    /* 2 */
    const lines = [...d.querySelectorAll("#makerChatLines li.amb-msg")];
    ok(J(lines.map((b) => t(b.querySelector(".amb-msg__text")))) === J(["Can I collect at five?", "Is the price the same next week?", "Yes, five is fine.", "Did my payment arrive?"])
      && J(lines.map((b) => b.getAttribute("data-order"))) === J(["ord-r1", null, "ord-r1", "ord-a1"])
      && /^Order /.test(ref("ord-r1")) && /^Order /.test(ref("ord-a1")) && ref("ord-r1") !== ref("ord-a1") && !lines[1].querySelector(".chattag"),
      "the chat holds their messages and every order's lines in time order, each order's line tagged: " + J(lines.map(t)));
    /* 3 */
    const opts = [...to().options].map((o) => [o.value, o.textContent]);
    ok(pane().getAttribute("data-key") === "o:ord-a1" && box().getAttribute("data-act") === "order.reply-text" && box().getAttribute("data-key") === "ord-a1" && to().value === "ord-a1"
      && !to().closest(".chatto").hidden && opts[0][0] === "" && opts[0][1] === "Their messages, waiting" && opts.some((o) => o[0] === "ord-r1") && opts.some((o) => o[0] === "ord-a1" && /, waiting$/.test(o[1])),
      "the box answers where they last wrote, and where it answers lists their messages and each order: " + J([pane().getAttribute("data-key"), opts.slice(0, 4)]));
    /* 4 */
    box().value = "Checking now"; box().dispatchEvent(new p.w.Event("input", { bubbles: true }));
    to().value = ""; to().dispatchEvent(new p.w.Event("change", { bubbles: true })); await p.work.quiet();
    ok(pane().getAttribute("data-key") === U1 && box().getAttribute("data-act") === "chat.reply" && box().value === "Checking now" && pane().querySelector('[data-act="chat.send"]'),
      "choosing their messages moves the box there and keeps his words: " + J([pane().getAttribute("data-key"), box().getAttribute("data-act"), box().value]));
    /* 5 */
    to().value = "ord-a1"; to().dispatchEvent(new p.w.Event("change", { bubbles: true })); await p.work.quiet();
    p.posts.length = 0;
    await click(pane().querySelector('[data-act="order.reply"]'));
    const sent = p.posts.filter((x) => /\/move$/.test(x.route)), said = t(pane().querySelector('p[role="status"]'));
    ok(sent.length === 1 && sent[0].route === "/all/maker/orders/ord-a1/move" && sent[0].body.message === "Checking now" && /^Reply sent[.] Their messages still waits[.]$/.test(said) && box().value === "",
      "Send on an order is its move with his message, and the answer names their messages still waiting: " + J([sent.map((x) => x.route), said]));
    /* 6 */
    p.posts.length = 0;
    await click(pane().querySelector('[data-act="order.no-reply"]')); await p.work.quiet();
    const quiets = p.posts.map((x) => [x.route, x.body && (x.body.noReply === true)]);
    ok(quiets.some((x) => x[0] === "/all/maker/orders/ord-a1/move" && x[1]) && quiets.some((x) => x[0] === "/all/maker/threads/" + U1 && x[1]) && !quiets.some((x) => /ord-r1/.test(x[0])),
      "No reply needed marks every conversation of theirs that waits, and none that is answered: " + J(quiets));
    await click(pane().querySelector('[data-act="chat.close"]'));
    /* 7 */
    const q = d.getElementById("chatq");
    q.value = "PAYMENT"; q.dispatchEvent(new p.w.Event("input", { bubbles: true }));
    const found = rows();
    q.value = "zzz nothing"; q.dispatchEvent(new p.w.Event("input", { bubbles: true }));
    const none = t(d.querySelector("#makerChatList .amb-empty"));
    q.value = ""; q.dispatchEvent(new p.w.Event("input", { bubbles: true }));
    ok(found.length === 1 && found[0].getAttribute("data-thread") === U1 && /Did my payment arrive/.test(t(found[0])) && none === 'No chat holds "zzz nothing".' && rows().length === 2,
      "the search finds a chat by words said in it and says so when nothing holds them: " + J([found.map((r) => r.getAttribute("data-thread")), none]));
    /* 10 */
    enter(d, "needs"); await p.work.quiet();
    const card = [...d.querySelectorAll('[data-act="need.reply"]')].find((b) => b.getAttribute("data-key") === "m:" + U1);
    await click(card);
    ok(!!card && pane().getAttribute("data-key") === U1 && box().getAttribute("data-act") === "chat.reply" && to().value === "",
      "Reply on Needs you's card for their message opens the chat on their messages, though their newest waiting line is on an order: " + J([!!card, pane().getAttribute("data-key"), box() && box().getAttribute("data-act")]));
    await click(pane().querySelector('[data-act="chat.close"]'));
    /* 8 */
    await click(row(U1).querySelector(".amb-row__main"));
    const frame = d.querySelector("#roster > .amb-screen"), jump = d.getElementById("chatJump");
    let top = 0;
    Object.defineProperty(frame, "scrollHeight", { configurable: true, get: () => 2000 });
    Object.defineProperty(frame, "clientHeight", { configurable: true, get: () => 400 });
    Object.defineProperty(frame, "scrollTop", { configurable: true, get: () => top, set: (v) => { top = v; } });
    top = 100; frame.dispatchEvent(new p.w.Event("scroll"));
    const up = !jump.hidden && t(jump) === "Newest";
    fix.threads[0].msgs.push({ by: "customer", at: T4, text: "Also, two more units please" });
    p.intervals.filter((x) => !x.off).forEach((x) => x.f()); await p.work.quiet(); await p.work.quiet();
    const counted = !jump.hidden && t(jump) === "1 new line" && top === 100;
    await click(jump);
    ok(up && counted && top === 2000 && jump.hidden,
      "scrolled up, the pill says Newest; a line that lands is counted on it and he is left where he was; the pill takes him to the newest and goes: " + J([up, counted, t(jump), top]));
    /* 11: the column beside the list scrolls (Ambient's panes from 960px); the page's own screen is left at its end, so only the column can say he has scrolled up */
    const side = d.getElementById("chatside");
    let ctop = 0;
    side.style.overflowY = "auto";
    Object.defineProperty(side, "scrollHeight", { configurable: true, get: () => 3000 });
    Object.defineProperty(side, "clientHeight", { configurable: true, get: () => 500 });
    Object.defineProperty(side, "scrollTop", { configurable: true, get: () => ctop, set: (v) => { ctop = v; } });
    ctop = 200; side.dispatchEvent(new p.w.Event("scroll"));
    const cup = !jump.hidden;
    fix.threads[0].msgs.push({ by: "customer", at: "2026-10-09T07:00:00.000Z", text: "And a receipt please" }, { by: "desk", at: "2026-10-09T07:30:00.000Z", text: "Sent with the goods." });
    p.intervals.filter((x) => !x.off).forEach((x) => x.f()); await p.work.quiet(); await p.work.quiet();
    const ccounted = !jump.hidden && t(jump) === "1 new line" && ctop === 200;
    await click(jump);
    ok(cup && ccounted && ctop === 3000 && jump.hidden,
      "from a laptop's width the pill reads the chat's own column: scrolled up there it shows, a line that lands is counted, and it takes him down the column: " + J([cup, ccounted, t(jump), ctop]));
  } finally { p.w.close(); }
  /* 9 */
  const v = await richOwnerPage({ pageWork, slip: true,
    threads: () => ({ ok: true, threads: [{ u: U1, msgs: [{ by: "customer", at: T1, text: "Is the price the same next week?" }], quiet: null }] }),
    review: (j) => { j.orders.find((o) => o.id === "ord-a1").msgs = [{ by: "customer", at: T2, text: "Did my payment arrive?" }, { by: "desk", at: T3, text: "Yes, it came in." }]; return j; } });
  try {
    const d = v.d;
    await v.work.quiet();
    enter(d, "customers", "messages"); await v.work.quiet(); await v.work.quiet();
    /* 12 */
    const wrow = d.querySelector('#makerChatList [data-thread="' + U1 + '"]'), wsub = t(wrow && wrow.querySelector(".amb-row__sub"));
    ok(!!wrow && wrow.closest('[data-sev="now"]') && /^Waiting \d+ d, owes RM 100 · Is the price the same next week[?]$/.test(wsub),
      "a waiting row's age and words are their line that waits, not his newer reply on an order: " + J(wsub));
    const main = wrow && wrow.querySelector(".amb-row__main");
    if (main) main.click();
    await v.work.quiet();
    const pane = d.getElementById("makerChatOpen");
    const marks = [pane, ...pane.querySelectorAll("[data-who]")].filter((n) => n.hasAttribute("data-who")).map((n) => n.getAttribute("data-who"));
    const codes = marks.length > 0 && marks.every((c) => /^[A-Z]+[0-9]+-[A-Z0-9-]+$/.test(c));
    let named = "";
    /* the unlock is only tried once the marks are codes: with the username marked, the painter's loop never yields and the section would hang, not fail */
    if (codes) { await unlockPage(v.w, v.work, v.slipPass); await v.work.quiet(); named = t(pane.querySelector(".chathead [data-who] .maker-name")); }
    ok(codes && named === "Invented Person (Pudu)",
      "the open chat marks only a roster code for the vault to name, so the unlock names the customer in its head and the page settles: " + J([marks, named]));
  } finally { v.w.close(); }
}
