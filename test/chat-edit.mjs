/* test/chat-edit.mjs: CHAT STEP 2c (/mnt/project-files/chat-step2/plan.md in the project, and
 * his "Accept all four" of the same day: a 15 minute edit window, a reaction counts as No reply needed, a deleted line vanishes): a line of one's own
 * changed or taken away within fifteen minutes, and a reaction, one of six, on any line, on Salt Admin and Salt Counter (Ambient 0.7.61). Each check is
 * red under its own mutation (test/chat-edit.mutations.json). Every code, name and word is invented.
 *  A. the book and the relays
 *   1  an edit of a line of one's own changes its words and says when, carries them into each quote of it, and keeps its moment; the note an order
 *      was placed with, a line past its fifteen minutes, a line of the other side, a line not there and a body with more in it are refused
 *   2  a delete takes the line out and leaves each quote of it gone, with no words; a line of theirs deleted still counts against their caps
 *   3  a reaction is one of the six, one a side on a line, taken back by an empty one; his, on their newest line while it waits, is his No reply needed
 *   4  none of the three marks, wakes or nudges
 *   5  their page is handed edited, the reactions and a gone quote, never what was cut or his No reply needed
 *   6  their messages take the same three, each alone, and keep the moment that orders his list
 *   7  the book keeps the first words in its record beside the edit and the delete, and a retry lands once
 *   8  the relays take each alone with the line it names: Salt Admin's thread relay (both halves), the order's move (both halves and the same-move
 *      check), and the thread relay sends it on alone, an edit's words through the same lock as a reply's
 *   9  the whole road: their routes, his through the Desk, and a practice account's fixture and Salt Admin's practice surface
 *  B. Salt Counter
 *  10  a line's acts: the six reactions first (mine pressed), Reply, Copy, then Edit and Delete on a line of mine still in its fifteen minutes,
 *      never the note the order was placed with; each side's reaction drawn under the line, saying whose
 *  11  a reaction sends the line and the emoji, and a tap on the chosen one takes it back
 *  12  Edit puts the line over the box with its words, sends an edit and never a new line, the line says edited, a quote of it follows, and the box
 *      takes back what it held; Cancel the edit does the same with nothing sent
 *  13  Delete asks a second tap, then the line goes and a quote of it says Message deleted
 *  14  a refusal: past its fifteen minutes the words go back in the box as a new line; another refusal keeps the line over the box
 *  15  their messages: the same three, each under its own id
 *  C. Salt Admin
 *  16  his line's acts and what a line shows: Edited before the time, the reactions theirs then his, a gone quote, Edit and Delete only on his line
 *      still in its fifteen minutes
 *  17  a reaction on their messages and on an order, each to its own road, and taken back
 *  18  Edit sends the line and its new words, kept on no phone, and the box takes back what it held
 *  19  Delete asks a second tap, then sends the line alone
 *  D. the six are one list: the Counter's and Salt Admin's are the book's, written by code point, never as a character in the page */
import { webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import { decideCustomer, decideDesk, decideThread, decideLine, foldLine, lineOwn, applyEvent, customerView, threadView, lineView, marksOf, wakes,
  threadToday, RX, EDIT_MS, MSG_CAP, THREAD_DAY_CAP, LINE_KINDS, QUOTE_MAX, CUT_KEEP, awaitingAnswer } from "../stmt/orders.js";
import { nudgesDesk } from "../stmt/orderbook.js";
import { orderMoveFault, sameMove } from "../stmt/maker.js";
import { makerCommunicationFault, makerOrderFault } from "../src/maker.js";
import { threadRelay } from "../src/orders.js";
import { orderBook } from "./orderbook-harness.mjs";
import { richOwnerPage, enter } from "./maker-act.mjs";
import * as C from "../tools/stmt-crypto.mjs";
import desk from "../src/worker.js";
import counter from "../stmt/worker.js";
import { TEST_USER, TEST_PASS, fixKey, exampleThread } from "../stmt/testfix.js";
import { build, sealFixture } from "../tools/testfix.mjs";
import { EN } from "../stmt/words.js";
import { signIns } from "./signins-harness.mjs";
const J = JSON.stringify;
const copy = (x) => JSON.parse(J(x));
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const U1 = "abcd-efgh";
const rid = (s) => (s + "x".repeat(32)).slice(0, 32);
const ago = (s) => new Date(Date.now() - s * 1e3).toISOString();
/* a line's acts, as a reader meets them: each control's data-line-act (the Counter) or data-act (Salt Admin), in order */
const actsOf = (li, attr) => (li ? [...li.querySelectorAll(".amb-msg__acts [" + attr + "]")].map((b) => b.getAttribute(attr)) : null);
const chipsOf = (li) => (li ? [...li.querySelectorAll(".amb-msg__rx > .amb-chip")].map(t) : null);
/* a control that may be missing under a mutation: a missing one is a failed check, never a crash */
const q = (el, sel) => (el ? el.querySelector(sel) : null);
const tap = (el) => { if (el) el.click(); };
const pressedOf = (li) => (li ? [...li.querySelectorAll(".amb-react__opt")].map((b) => b.getAttribute("aria-pressed") === "true") : null);

export async function run({ ok, pageWork }) {
  /* ---------------- A. the book and the relays ---------------- */
  {
    const NOW = "2026-12-19T05:00:00.000Z", T = (min) => new Date(Date.parse(NOW) - min * 60e3).toISOString(), P0 = T(60), R = rid("ce-a");
    const order = { id: "20261219100000-ce01", u: U1, at: P0, status: "acknowledged", product: "salt", qty: 1, total: 100, delivery: 0, paid: 0, moved: 0, payments: [],
      history: [{ at: P0, status: "placed", by: "customer" }],
      msgs: [{ at: P0, by: "customer", text: "Placed with this note." }, { at: T(30), by: "desk", text: "An old line of his." }, { at: T(20), by: "customer", text: "An old line of theirs." },
        { at: T(10), by: "customer", text: "Can I come at three?" }, { at: T(5), by: "desk", text: "Yes, at three.", re: { id: "c:" + T(10), by: "customer", text: "Can I come at three?" } },
        { at: T(2), by: "desk", text: "Bring the slip." }] };
    /* 1 */
    const e1 = decideCustomer(order, "edit", { line: "c:" + T(10), text: "Can I come at four?", rid: R }, [order], NOW);
    const o1 = e1.ev ? applyEvent(copy(order), e1.ev).order : null;
    const same = o1 ? decideCustomer(o1, "edit", { line: "c:" + T(10), text: "Can I come at four?", rid: R }, [o1], NOW) : null;
    const fresh = Object.assign(copy(order), { at: T(3), msgs: [{ at: T(3), by: "customer", text: "A note placed just now." }] });
    const code = (x) => [x.status, x.code || (x.ev ? "ev" : x.none ? "none" : "?")];
    const bad1 = [decideCustomer(fresh, "edit", { line: "c:" + T(3), text: "Changed.", rid: R }, [fresh], NOW), decideCustomer(order, "edit", { line: "c:" + T(20), text: "Changed.", rid: R }, [order], NOW),
      decideCustomer(order, "edit", { line: "d:" + T(2), text: "Changed.", rid: R }, [order], NOW), decideCustomer(order, "edit", { line: "c:" + T(11), text: "Changed.", rid: R }, [order], NOW),
      decideCustomer(order, "edit", { line: "x", text: "Changed.", rid: R }, [order], NOW), decideCustomer(order, "edit", { line: "c:" + T(10), text: "   ", rid: R }, [order], NOW),
      decideCustomer(order, "edit", { line: "c:" + T(10), text: "Changed.", rid: R, re: "d:" + T(2) }, [order], NOW),
      decideCustomer(order, "edit", { line: "c:" + T(10), text: 5, rid: R }, [order], NOW)].map(code);
    const late = decideCustomer(order, "edit", { line: "c:" + T(20), text: "Changed.", rid: R }, [order], NOW);
    /* a long edit stands whole on its line and is cut to a quote's length in the line that quotes it */
    const longE = decideCustomer(order, "edit", { line: "c:" + T(10), text: "Can I come at " + "four, ".repeat(25) + "please?", rid: R }, [order], NOW);
    const ol = longE.ev ? applyEvent(copy(order), longE.ev).order : null;
    /* the window is fifteen minutes to the millisecond, from the line's own moment */
    const edge = { msgs: [{ at: T(15), by: "customer", text: "On the edge." }] }, edgeAt = new Date(Date.parse(NOW) + 1).toISOString();
    const inside = lineOwn(edge, "c:" + T(15), "customer", NOW, null), past = lineOwn(edge, "c:" + T(15), "customer", edgeAt, null);
    const d1 = decideDesk(order, { edit: "d:" + T(2), message: "Bring the slip, please." }, NOW), od = d1.ev ? applyEvent(copy(order), d1.ev).order : null;
    const badD = [decideDesk(order, { edit: "c:" + T(10), message: "Changed." }, NOW), decideDesk(order, { edit: "d:" + T(30), message: "Changed." }, NOW),
      decideDesk(order, { edit: "d:" + T(2), message: "Changed.", re: "c:" + T(10) }, NOW), decideDesk(order, { edit: "d:" + T(2), message: "Changed.", noReply: true }, NOW),
      decideDesk(order, { edit: "d:" + T(2), message: ["CX1-ZED"] }, NOW)].map(code);
    ok(!!e1.ev && J(e1.ev) === J({ kind: "sayedit", at: NOW, by: "customer", line: "c:" + T(10), text: "Can I come at four?" }) && !!o1 && o1.msgs.length === 6
      && J(o1.msgs[3]) === J({ at: T(10), by: "customer", text: "Can I come at four?", edited: NOW }) && J(o1.msgs[4].re) === J({ id: "c:" + T(10), by: "customer", text: "Can I come at four?" })
      && J(o1.msgs.filter((m, i) => i !== 3 && i !== 4)) === J(order.msgs.filter((m, i) => i !== 3 && i !== 4)) && J(same) === J({ none: true })
      && J(bad1) === J([[409, "lineLate"], [409, "lineLate"], [403, "lineNotYours"], [409, "lineGone"], [400, "lineGone"], [400, "sayEmpty"], [400, "lineGone"], [400, "sayEmpty"]]) && J(late.vars) === J({ n: 15 })
      && !inside.error && inside.i === 0 && past.code === "lineLate"
      && !!ol && ol.msgs[3].text.length > QUOTE_MAX && ol.msgs[4].re.text.length <= QUOTE_MAX && ol.msgs[3].text.startsWith(ol.msgs[4].re.text.replace(/\W+$/, ""))
      && !!d1.ev && d1.ev.by === "desk" && d1.ev.kind === "sayedit" && !!od && od.msgs[5].text === "Bring the slip, please." && od.msgs[5].edited === NOW
      && J(badD) === J([[403, "lineNotYours"], [409, "lineLate"], [400, "?"], [400, "?"], [400, "sayEmpty"]]),
      "A1 an edit of a line of one's own changes its words, says when, carries them into its quotes and keeps its moment; the same words are none; the note an order was placed with, "
      + "a line past its fifteen minutes (to the millisecond), the other side's, one not there, an empty edit and a body with more are refused: " + J([e1, o1 && o1.msgs, same, bad1, late.vars, inside, past.code, d1, badD]));
    /* 2 */
    const c1 = decideCustomer(order, "unsay", { line: "c:" + T(10), rid: R }, [order], NOW), oc = c1.ev ? applyEvent(copy(order), c1.ev).order : null;
    const again = oc ? (() => { try { return applyEvent(copy(oc), c1.ev).order; } catch (e) { return "threw: " + e.message; } })() : null;
    const dc = decideDesk(order, { del: "d:" + T(2) }, NOW), odc = dc.ev ? applyEvent(copy(order), dc.ev).order : null;
    const badC = [decideCustomer(order, "unsay", { line: "c:" + P0, rid: R }, [order], NOW), decideCustomer(order, "unsay", { line: "d:" + T(5), rid: R }, [order], NOW),
      decideCustomer(order, "unsay", { line: "c:" + T(10), rid: R, text: "Hi" }, [order], NOW), decideDesk(order, { del: "d:" + T(2), message: "Hi" }, NOW)].map(code);
    const theirs = (n, cut) => Object.assign(copy(order), { msgs: Array.from({ length: n }, (_, i) => ({ at: T(59 - i), by: "customer", text: "Line " + i })) }, cut ? { cut } : {});
    const capCut = decideCustomer(theirs(MSG_CAP - 1, [T(1)]), "say", { text: "One more.", rid: R }, [order], NOW), capOk = decideCustomer(theirs(MSG_CAP - 1), "say", { text: "One more.", rid: R }, [order], NOW);
    const fullCut = c1.ev ? applyEvent(Object.assign(copy(order), { cut: Array.from({ length: CUT_KEEP }, (_, i) => T(100 + i)) }), c1.ev).order.cut : null;
    const todayCut = threadToday({ msgs: [{ at: T(1), by: "customer", text: "Hi" }, { at: T(2), by: "desk", text: "Hi" }], cut: [T(3), "2026-12-17T05:00:00.000Z"] }, NOW);
    ok(!!c1.ev && J(c1.ev) === J({ kind: "saycut", at: NOW, by: "customer", line: "c:" + T(10) }) && !!oc && oc.msgs.length === 5 && !oc.msgs.some((m) => m.at === T(10))
      && J(oc.msgs.find((m) => m.at === T(5)).re) === J({ id: "c:" + T(10), by: "customer", gone: true }) && J(oc.cut) === J([T(10)]) && J(again) === J(oc)
      && !!dc.ev && dc.ev.kind === "saycut" && dc.ev.by === "desk" && !!odc && odc.msgs.length === 5 && !("cut" in odc)
      && J(badC) === J([[409, "lineLate"], [403, "lineNotYours"], [400, "lineGone"], [400, "?"]])
      && capCut.status === 409 && capCut.code === "sayCap" && !!capOk.ev && todayCut === 2
      && CUT_KEEP === 40 && !!fullCut && fullCut.length === CUT_KEEP && fullCut[0] === T(101) && fullCut[CUT_KEEP - 1] === T(10),
      "A2 a delete takes the line out and leaves each quote of it gone with no words; a replay changes nothing; his line deleted leaves nothing behind, theirs is kept as its moment, "
      + "so their caps count it (an order's twenty and their messages' day): " + J([c1, oc, dc.ev, odc && odc.cut, badC, code(capCut), code(capOk), todayCut]));
    /* 3 */
    const r1 = decideCustomer(order, "react", { line: "d:" + T(2), emoji: RX[0], rid: R }, [order], NOW), or1 = r1.ev ? applyEvent(copy(order), r1.ev).order : null;
    const rSame = or1 ? decideCustomer(or1, "react", { line: "d:" + T(2), emoji: RX[0], rid: R }, [or1], NOW) : null;
    const rBack = or1 ? decideCustomer(or1, "react", { line: "d:" + T(2), emoji: "", rid: R }, [or1], NOW) : null, orb = rBack && rBack.ev ? applyEvent(copy(or1), rBack.ev).order : null;
    const rNone = decideCustomer(order, "react", { line: "d:" + T(2), emoji: "", rid: R }, [order], NOW);
    const rOwnOld = decideCustomer(order, "react", { line: "c:" + T(20), emoji: RX[5], rid: R }, [order], NOW);
    const badR = [decideCustomer(order, "react", { line: "d:" + T(2), emoji: "x", rid: R }, [order], NOW), decideCustomer(order, "react", { line: "d:" + T(2), emoji: String.fromCodePoint(0x1F600), rid: R }, [order], NOW),
      decideCustomer(order, "react", { line: "d:" + T(4), emoji: RX[0], rid: R }, [order], NOW), decideCustomer(order, "react", { line: "d:" + T(2), emoji: RX[0], rid: R, text: "Hi" }, [order], NOW),
      decideDesk(order, { react: "c:" + T(10), emoji: RX[0], message: "Hi" }, NOW), decideDesk(order, { react: "c:" + T(10) }, NOW), decideDesk(order, { emoji: RX[0] }, NOW),
      decideCustomer(order, "react", { line: "x", emoji: RX[0], rid: R }, [order], NOW)].map(code);
    /* his reaction on their newest line, while it waits, is his No reply needed; on any other line, or theirs, or taken back, it is not */
    const wait = Object.assign(copy(order), { msgs: order.msgs.concat([{ at: T(1), by: "customer", text: "Is that all?" }]) });
    const quietOf = (o, body, by) => { const d = by === "desk" ? decideDesk(o, body, NOW) : decideCustomer(o, "react", Object.assign({ rid: R }, body), [o], NOW); return d.ev ? applyEvent(copy(o), d.ev).order.quiet : "no event"; };
    const q = [quietOf(wait, { react: "c:" + T(1), emoji: RX[5] }, "desk"), quietOf(wait, { react: "c:" + T(10), emoji: RX[5] }, "desk"), quietOf(order, { react: "d:" + T(2), emoji: RX[5] }, "desk"),
      quietOf(wait, { line: "c:" + T(1), emoji: RX[5] }, "customer"), quietOf(Object.assign(copy(wait), { quiet: T(1) }), { react: "c:" + T(1), emoji: RX[2] }, "desk"),
      quietOf(Object.assign(copy(wait), { msgs: wait.msgs.map((m, i) => (i === 6 ? Object.assign({}, m, { rx: { desk: RX[0] } }) : m)) }), { react: "c:" + T(1), emoji: "" }, "desk")];
    ok(!!r1.ev && J(r1.ev) === J({ kind: "react", at: NOW, by: "customer", line: "d:" + T(2), emoji: RX[0] }) && !!or1 && J(or1.msgs[5].rx) === J({ customer: RX[0] }) && !("quiet" in or1)
      && J(rSame) === J({ none: true }) && !!orb && !("rx" in orb.msgs[5]) && J(orb.msgs) === J(order.msgs) && J(rNone) === J({ none: true }) && !!rOwnOld.ev
      && J(badR) === J([[400, "rxBad"], [400, "rxBad"], [409, "lineGone"], [400, "lineGone"], [400, "?"], [400, "rxBad"], [400, "lineGone"], [400, "lineGone"]])
      && J(q) === J([T(1), undefined, undefined, undefined, T(1), undefined]),
      "A3 a reaction is one of the six, one a side, on any line (an old one of one's own too), taken back by an empty one; the same again is none; his on their newest waiting line is his No reply needed, "
      + "and not on another line, on his own, theirs, or taken back: " + J([r1, or1 && or1.msgs[5], rSame, orb && orb.msgs[5], rNone, badR, q]));
    /* 3b: their edit of a line he let stand waits on him again; his own edit, or theirs of a line after his word, leaves it */
    const stood = Object.assign(copy(wait), { quiet: T(1) });
    const fq = (o, body, by) => { const d = by === "desk" ? decideDesk(o, body, NOW) : decideCustomer(o, "edit", Object.assign({ rid: R }, body), [o], NOW); return d.ev ? applyEvent(copy(o), d.ev).order : null; };
    const reWait = fq(stood, { line: "c:" + T(1), text: "Actually, cancel it please." }, "customer");
    const hisEdit = fq(stood, { edit: "d:" + T(2), message: "Bring the slip, please." }, "desk");
    const olderQuiet = fq(Object.assign(copy(wait), { quiet: T(20) }), { line: "c:" + T(1), text: "Is that all, then?" }, "customer");
    ok(!awaitingAnswer(stood) && !!reWait && !("quiet" in reWait) && awaitingAnswer(reWait) && !!hisEdit && hisEdit.quiet === T(1) && !awaitingAnswer(hisEdit)
      && !!olderQuiet && olderQuiet.quiet === T(20),
      "A3b their edit of a line he let stand (No reply needed or his reaction) waits on him again; his own edit, or theirs of a line after his word, leaves it: "
      + J([reWait && reWait.quiet, hisEdit && hisEdit.quiet, olderQuiet && olderQuiet.quiet]));
    /* 4 */
    const tev = { kind: "tedit", at: NOW, by: "customer", line: "c:" + T(10), text: "Hi", u: U1 }, tcut = { kind: "tcut", at: NOW, by: "desk", line: "d:" + T(2), u: U1 }, treact = { kind: "treact", at: NOW, by: "desk", line: "c:" + T(10), emoji: RX[0], u: U1 };
    const evs = [e1.ev, d1.ev, c1.ev, dc.ev, r1.ev, tev, tcut, treact];
    const marks = evs.map((ev) => (ev ? J(marksOf(ev, order)) : "no event")), woke = evs.map((ev) => (ev ? wakes(ev, order, false) : "no event"));
    const nudge = [nudgesDesk("customer", { u: U1, action: "edit" }, { ok: true, order: { u: U1 } }), nudgesDesk("customer", { u: U1, action: "unsay" }, { ok: true, order: { u: U1 } }),
      nudgesDesk("customer", { u: U1, action: "react" }, { ok: true, order: { u: U1 } }), nudgesDesk("tsay", { u: U1, body: { edit: "c:" + T(1), text: "Hi" } }, { ok: true, order: { u: U1 } }),
      nudgesDesk("tsay", { u: U1, body: { del: "c:" + T(1) } }, { ok: true, order: { u: U1 } }), nudgesDesk("tsay", { u: U1, body: { react: "d:" + T(1), emoji: RX[0] } }, { ok: true, order: { u: U1 } }),
      nudgesDesk("customer", { u: U1, action: "say" }, { ok: true, order: { u: U1 } }), nudgesDesk("tsay", { u: U1, body: { text: "Hi" } }, { ok: true, order: { u: U1 } })];
    ok(marks.every((m) => m === "[]") && woke.every((w) => w === null) && J(nudge) === J([false, false, false, false, false, false, true, true]) && J(LINE_KINDS) === J(["sayedit", "saycut", "react", "tedit", "tcut", "treact"]),
      "A4 an edit, a delete and a reaction mark nothing and wake nobody, and theirs never nudges the Desk (a line still does): " + J([marks, woke, nudge]));
    /* 5 */
    const lv = lineView({ at: T(5), by: "desk", text: "Yes.", re: { id: "c:" + T(10), by: "customer", gone: true, text: "planted" }, edited: NOW, rx: { customer: RX[1], desk: "x", other: RX[0] }, cut: true });
    const lv2 = lineView({ at: T(5), by: "desk", text: "Yes.", rx: { desk: "x" }, edited: 5 });
    const cv = customerView(Object.assign(copy(oc), { quiet: T(1) })), tv = threadView({ id: "thread", u: U1, kind: "thread", at: T(2), msgs: [{ at: T(2), by: "customer", text: "Hi", edited: NOW }], cut: [T(3)], quiet: T(2) });
    ok(J(lv) === J({ at: T(5), by: "desk", text: "Yes.", re: { id: "c:" + T(10), by: "customer", gone: true }, edited: NOW, rx: { customer: RX[1] } }) && J(lv2) === J({ at: T(5), by: "desk", text: "Yes." })
      && !("cut" in cv) && !("quiet" in cv) && J(cv.msgs.find((m) => m.at === T(5)).re) === J({ id: "c:" + T(10), by: "customer", gone: true })
      && J(tv) === J({ at: T(2), msgs: [{ at: T(2), by: "customer", text: "Hi", edited: NOW }] }),
      "A5 their page is handed edited, each side's reaction of the six and a gone quote with no words, never a reaction outside the six, what was cut or his No reply needed: " + J([lv, lv2, cv.msgs, tv]));
    /* 6 */
    const thread = { id: "thread", u: U1, kind: "thread", at: T(2), msgs: [{ at: T(10), by: "customer", text: "Is Friday open?" },
      { at: T(5), by: "desk", text: "Until five.", re: { id: "c:" + T(10), by: "customer", text: "Is Friday open?" } }, { at: T(2), by: "customer", text: "And Sunday?" }] };
    const te = decideThread(thread, { edit: "c:" + T(10), text: "Is Friday open late?", rid: R }, "customer", NOW, U1), tf = te.ev ? applyEvent(copy(thread), te.ev).order : null;
    const tde = decideThread(thread, { edit: "d:" + T(5), message: "Until six.", rid: R }, "desk", NOW, U1);
    const tc = decideThread(thread, { del: "c:" + T(2), rid: R }, "customer", NOW, U1), tcf = tc.ev ? applyEvent(copy(thread), tc.ev).order : null;
    const tr = decideThread(thread, { react: "c:" + T(2), emoji: RX[0], rid: R }, "desk", NOW, U1), trf = tr.ev ? applyEvent(copy(thread), tr.ev).order : null;
    const badT = [decideThread(thread, { edit: "d:" + T(5), text: "Until six.", rid: R }, "desk", NOW, U1), decideThread(thread, { edit: "c:" + T(10), message: "Hi", rid: R }, "customer", NOW, U1),
      decideThread(thread, { edit: "c:" + T(10), text: "Hi", re: "d:" + T(5), rid: R }, "customer", NOW, U1), decideThread(thread, { del: "c:" + T(2), rid: R }, "desk", NOW, U1),
      decideThread(thread, { seen: true, upto: "d:" + T(5), del: "c:" + T(2) }, "customer", NOW, U1), decideThread(thread, { pin: true, react: "c:" + T(2), emoji: RX[0] }, "desk", NOW, U1),
      decideThread(thread, { del: "c:" + T(2), react: "c:" + T(2), emoji: RX[0] }, "customer", NOW, U1), decideThread(thread, { emoji: RX[0], rid: R }, "desk", NOW, U1),
      decideThread(thread, { edit: "d:" + T(5), message: ["CX1-ZED"], rid: R }, "desk", NOW, U1)].map(code);
    const tq = Object.assign(copy(thread), { quiet: T(2) }), te2 = decideThread(tq, { edit: "c:" + T(2), text: "And Sunday, too?", rid: R }, "customer", NOW, U1);
    const tqf = te2.ev ? applyEvent(copy(tq), te2.ev).order : null;
    const many = (n, cut) => ({ id: "thread", u: U1, kind: "thread", at: T(1), msgs: Array.from({ length: n }, (_, i) => ({ at: T(40 - i), by: "customer", text: "Line " + i })), cut });
    const tCap = decideThread(many(THREAD_DAY_CAP - 1, [T(45)]), { text: "One more.", rid: R }, "customer", NOW, U1), tCapOk = decideThread(many(THREAD_DAY_CAP - 1, ["2026-12-17T05:00:00.000Z"]), { text: "One more.", rid: R }, "customer", NOW, U1);
    ok(!!te.ev && J(te.ev) === J({ kind: "tedit", at: NOW, by: "customer", line: "c:" + T(10), text: "Is Friday open late?", u: U1 }) && !!tf && tf.at === T(2) && tf.msgs[0].text === "Is Friday open late?" && tf.msgs[0].edited === NOW
      && tf.msgs[1].re.text === "Is Friday open late?" && !!tde.ev && tde.ev.by === "desk" && tde.ev.text === "Until six."
      && J(tc.ev) === J({ kind: "tcut", at: NOW, by: "customer", line: "c:" + T(2), u: U1 }) && J(tr.ev) === J({ kind: "treact", at: NOW, by: "desk", line: "c:" + T(2), emoji: RX[0], u: U1 })
      && !!tcf && tcf.msgs.length === 2 && J(tcf.cut) === J([T(2)]) && tcf.at === T(2) && !!trf && trf.quiet === T(2) && J(trf.msgs[2].rx) === J({ desk: RX[0] }) && trf.at === T(2)
      && J(badT) === J([[400, "?"], [400, "?"], [400, "?"], [403, "lineNotYours"], [400, "?"], [400, "?"], [400, "?"], [400, "lineGone"], [400, "sayEmpty"]]) && tCap.code === "threadCap" && !!tCapOk.ev
      && !!tqf && !("quiet" in tqf),
      "A6 their messages take an edit (theirs in text, his in message), a delete and a reaction, each alone, and keep the moment that orders his list; a line of theirs deleted counts in that day's cap: "
      + J([te, tf, tde.ev, tcf, trf, badT, code(tCap), code(tCapOk)]));
    /* 7 */
    const h = orderBook({});
    const ask = async (op, body) => { const r = await h.book.fetch(new Request("https://orderbook/" + op, { method: "POST", body: J(body) })); return Object.assign({ http: r.status }, await r.json()); };
    const OAT = ago(3600), oid = "20261219100000-ce07";
    h.book.append(null, U1, oid, { kind: "copy", at: OAT, order: { id: oid, u: U1, at: OAT, status: "acknowledged", product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, mode: "collect",
      paid: 0, moved: 0, payments: [], history: [{ at: OAT, status: "placed", by: "customer" }], msgs: [{ at: OAT, by: "customer", text: "Placed with this note." }] } }, null);
    const rows = () => h.state.storage.sql.exec("SELECT kind, body FROM ev WHERE oid=? ORDER BY seq", oid).toArray().map((r) => [r.kind, JSON.parse(r.body).text || JSON.parse(r.body).emoji || ""]);
    const said = await ask("customer", { u: U1, id: oid, action: "say", body: { text: "A line to change.", rid: rid("ce-h1") }, rid: rid("ce-h1") });
    const lid = "c:" + (said.order && said.order.msgs[1] && said.order.msgs[1].at);
    const ed = await ask("customer", { u: U1, id: oid, action: "edit", body: { line: lid, text: "A line changed.", rid: rid("ce-h2") }, rid: rid("ce-h2") });
    const n1 = rows().length, ed2 = await ask("customer", { u: U1, id: oid, action: "edit", body: { line: lid, text: "A line changed.", rid: rid("ce-h2") }, rid: rid("ce-h2") }), n2 = rows().length;
    const cut = await ask("customer", { u: U1, id: oid, action: "unsay", body: { line: lid, rid: rid("ce-h3") }, rid: rid("ce-h3") });
    const book = h.book.order(U1, oid);
    ok(said.ok && ed.ok && ed.order.msgs[1].text === "A line changed." && typeof ed.order.msgs[1].edited === "string" && ed2.ok && ed2.again === true && n2 === n1
      && cut.ok && !!book && book.msgs.length === 1 && J(book.cut) === J([lid.slice(2)])
      && J(rows()) === J([["copy", ""], ["say", "A line to change."], ["sayedit", "A line changed."], ["saycut", ""]]),
      "A7 the book keeps the first words in its record beside the edit and the delete, a retry under the same id lands once, and the line is gone from the order: " + J([said.ok, ed.order && ed.order.msgs, ed2.again, [n1, n2], book, rows()]));
    h.db.close();
    /* 8 */
    const LD = "d:2026-12-19T04:58:00.000Z", LC = "c:2026-12-19T04:50:00.000Z", E = RX[0];
    const thOk = [{ rid: R, del: LD }, { rid: R, react: LC, emoji: E }, { rid: R, react: LC, emoji: "" }, { rid: R, edit: LD, message: "Until six." }].map((b) => makerCommunicationFault("thread", b));
    const thBad = [{ rid: R, del: LD, message: "x" }, { rid: R, del: LD, react: LC, emoji: E }, { rid: R, react: LC }, { rid: R, emoji: E }, { rid: R, del: "x" }, { rid: R, del: 5 },
      { rid: R, react: LC, emoji: "x".repeat(9) }, { rid: R, react: LC, emoji: 5 }, { rid: R, react: "x", emoji: E }, { rid: R, edit: LD, message: "x", re: LC }, { rid: R, edit: "x", message: "y" },
      { rid: R, edit: LD, noReply: true }, { rid: R, edit: LD }, { rid: R, seen: true, upto: LC, del: LD }, { rid: R, pin: true, react: LC, emoji: E }, { rid: R, del: LD, edit: LD }, { rid: R, del: LD, noReply: true },
      { rid: R, del: LD, emoji: E }].map((b) => makerCommunicationFault("thread", b));
    const mvOk = [{ rid: R, edit: LD, message: "x" }, { rid: R, del: LD }, { rid: R, react: LC, emoji: E }, { rid: R, react: LC, emoji: "" }];
    const mvBad = [{ rid: R, edit: LD }, { rid: R, edit: LD, message: "x", re: LC }, { rid: R, edit: 5, message: "x" }, { rid: R, del: "x" }, { rid: R, del: LD, message: "x" }, { rid: R, react: LC },
      { rid: R, emoji: E }, { rid: R, react: LC, emoji: 1 }, { rid: R, react: "x", emoji: E }, { rid: R, del: LD, react: LC, emoji: E }, { rid: R, del: LD, noReply: true },
      { rid: R, edit: "x", message: "x" }, { rid: R, edit: LD, noReply: true }, { rid: R, message: "x", emoji: E }];
    const mv = [mvOk.map((b) => orderMoveFault("move", b)), mvBad.map((b) => orderMoveFault("move", b)), mvOk.map((b) => makerOrderFault("move", b)),
      mvBad.concat([{ rid: R, react: LC, emoji: "x".repeat(9) }]).map((b) => makerOrderFault("move", b))];
    const same8 = [sameMove("move", { edit: LD, message: "a" }, { edit: LD, message: "a" }), sameMove("move", { edit: LD, message: "a" }, { edit: LD, message: "b" }),
      sameMove("move", { react: LC, emoji: E }, { react: LC, emoji: "" }), sameMove("move", { del: LD }, { del: LC }), sameMove("move", { del: LD }, { del: LD }),
      sameMove("move", { react: LC, emoji: E }, { react: LC, emoji: E })];
    const sent = [];
    const env = { STMT_DESK_KEY: "ce-key", STMT_SITE: { fetch: async (url, init) => { sent.push({ url: String(url), body: JSON.parse(init.body) }); return Response.json({ ok: true, thread: { u: U1, msgs: [] } }); } },
      SALT_QUEUE: { get: async () => ({}) } };
    const rOk = [await threadRelay(env, U1, { rid: R, del: LD }), await threadRelay(env, U1, { rid: R, react: LC, emoji: E }), await threadRelay(env, U1, { rid: R, edit: LD, message: "Until six." })];
    const rBad = [];
    for (const b of [{ rid: R, del: LD, message: "x" }, { rid: R, del: LD, react: LC, emoji: E }, { rid: R, react: LC }, { rid: R, emoji: E }, { rid: R, del: LD, emoji: E },
      { rid: R, edit: LD, message: "x", re: LC }, { rid: R, edit: LD, noReply: true }, { rid: R, edit: 5, message: "x" }, { rid: R, edit: LD, message: "Ask CX1-ZED for it." },
      { rid: R, seen: true, upto: LC, del: LD }, { rid: R, pin: true, react: LC, emoji: E }]) rBad.push((await threadRelay(env, U1, b)).status);
    ok(thOk.every((x) => x === "") && thBad.every((x) => x !== "") && mv[0].every((x) => x === "") && mv[1].every((x) => x !== "") && mv[2].every((x) => x === "") && mv[3].every((x) => x !== "")
      && J(same8) === J([true, false, false, false, true, true]) && rOk.every((x) => x.ok) && rBad.every((s) => s === 400)
      && J(sent.map((x) => x.body)) === J([{ del: LD, rid: R }, { react: LC, emoji: E, rid: R }, { message: "Until six.", rid: R, edit: LD }]) && sent.every((x) => /\/desk\/threads\/abcd-efgh$/.test(x.url)),
      "A8 the relays take an edit, a delete and a reaction each alone with the line it names, refuse anything beside them, and the thread relay sends each on alone with its id, "
      + "an edit's words through the reply's lock: " + J([thOk, thBad, mv, same8, sent, rBad]));
  }

  /* 9: the whole road, as the phone and Salt Admin take it: Salt Admin's request through the Desk to the Counter's book, the customer's own routes,
     and a practice account's fixture */
  {
    class Store {
      values = new Map();
      async get(key, type) { const v = this.values.get(key) ?? null; return v === null || type !== "json" ? v : JSON.parse(v); }
      async put(key, value) { this.values.set(key, value); }
      async delete(key) { this.values.delete(key); }
      async list({ prefix = "" } = {}) { return { keys: [...this.values.keys()].filter((n) => n.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; }
    }
    const store = new Store(), queue = new Store(), pushes = [];
    const team = "chat-edit-fixture", audience = "chat-edit-audience", kid = "chat-edit-key";
    const signing = await webcrypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
    const publicKey = await webcrypto.subtle.exportKey("jwk", signing.publicKey);
    const pushSigning = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const env = { STMT: store, SIGNINS: signIns(store), ACCESS_TEAM: team, ACCESS_AUD: audience, STMT_MASTER: "chat-edit-local-master",
      STMT_DESK_KEY: "chat-edit-desk-test-capability-0000001", COUNTER_MAKER_KEY: "chat-edit-maker-test-capability-000001",
      STMT_VAPID_PRIVATE_JWK: JSON.stringify(await webcrypto.subtle.exportKey("jwk", pushSigning.privateKey)), STMT_VAPID_PUBLIC_KEY: "chat-edit-public-push-key" };
    const harness = orderBook(env); env.ORDERBOOK = harness.ns;
    const deskEnv = { SALT_QUEUE: queue, COUNTER_MAKER_KEY: env.COUNTER_MAKER_KEY, STMT_DESK_KEY: env.STMT_DESK_KEY,
      STMT_SITE: { fetch: (url, init) => counter.fetch(new Request(url, init), env) } };
    env.DESK_MAKER = { fetch: (request) => desk.fetch(request, deskEnv, { waitUntil() {} }) };
    const owner_ = readFileSync(new URL("../stmt/maker.js", import.meta.url), "utf8").match(/OWNER_EMAIL = "([^"]+)"/)[1];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      if (String(url) === "https://" + team + ".cloudflareaccess.com/cdn-cgi/access/certs") return Response.json({ keys: [{ ...publicKey, kid }] });
      if (String(url) === "https://push.fixture.test/send") { pushes.push(init); return new Response(null, { status: 201 }); }
      throw new Error("Unexpected chat edit fixture request: " + url);
    };
    try {
      const header = Buffer.from(J({ alg: "RS256", kid })).toString("base64url");
      const claims = Buffer.from(J({ iss: "https://" + team + ".cloudflareaccess.com", aud: [audience], email: owner_, exp: Math.floor(Date.now() / 1000) + 600 })).toString("base64url");
      const jwt = header + "." + claims + "." + Buffer.from(await webcrypto.subtle.sign("RSASSA-PKCS1-v1_5", signing.privateKey, new TextEncoder().encode(header + "." + claims))).toString("base64url");
      const owner = async (path, body) => { const r = await counter.fetch(new Request("https://counter.fixture.test" + path, { method: body === undefined ? "GET" : "POST",
        headers: { "cf-access-jwt-assertion": jwt, "content-type": "application/json" }, ...(body === undefined ? {} : { body: J(body) }) }), env); return Object.assign({ http: r.status }, await r.json().catch(() => ({}))); };
      const sessionOf = async (u, password) => (await (await counter.fetch(new Request("https://counter.fixture.test/open", { method: "POST", headers: { "content-type": "application/json" },
        body: J({ u, password }) }), env)).json()).session;
      const as = (session) => async (path, body) => { const r = await counter.fetch(new Request("https://counter.fixture.test" + path, { method: body === undefined ? "GET" : "POST",
        headers: { "X-Stmt-Session": session, "content-type": "application/json" }, ...(body === undefined ? {} : { body: J(body) }) }), env); return Object.assign({ http: r.status }, await r.json().catch(() => ({}))); };
      const password = C.newPassword(), ck = await C.contentKey("chat-edit-fixture", U1);
      await store.put("u:" + U1, J({ u: U1, verifier: await C.makeVerifier(password), wrap: await C.wrapKey(password, ck), env: await C.encryptWith(ck, J({ statements: [] })) }));
      await store.put("push:" + U1 + ":fixture", J({ endpoint: "https://push.fixture.test/send" }));
      const me = as(await sessionOf(U1, password));
      const n = { i: 0 }, R = () => rid("ce-e2e-" + (++n.i));
      /* their messages: a line of theirs and his answer, then each side's edit, reaction and delete */
      await me("/thread", { text: "When can I collect?", rid: R() });
      await owner("/all/maker/threads/" + U1, { message: "From nine.", rid: R() });
      const read0 = await me("/thread"), cAt = read0.thread.msgs.find((m) => m.by === "customer").at, dAt = read0.thread.msgs.find((m) => m.by === "desk").at;
      const pushed0 = pushes.length;
      const ce = await me("/thread", { edit: "c:" + cAt, text: "When can I collect it?", rid: R() });
      const de = await owner("/all/maker/threads/" + U1, { rid: R(), edit: "d:" + dAt, message: "From ten." });
      const dr = await owner("/all/maker/threads/" + U1, { rid: R(), react: "c:" + cAt, emoji: RX[5] });
      const cr = await me("/thread", { react: "d:" + dAt, emoji: RX[1], rid: R() });
      const roster = await owner("/all/maker/threads/" + U1, { rid: R(), edit: "d:" + dAt, message: "Ask CX1-ZED." });
      const listed = (await owner("/all/maker/threads")).threads.find((x) => x.u === U1);
      const theirView = await me("/thread");
      const dd = await owner("/all/maker/threads/" + U1, { rid: R(), del: "d:" + dAt });
      const cd = await me("/thread", { del: "c:" + cAt, rid: R() });
      const after = await me("/thread");
      const mix = await owner("/all/maker/threads/" + U1, { rid: R(), del: "d:" + dAt, react: "c:" + cAt, emoji: RX[0] });
      const pushedT = pushes.length;
      /* an order: their line and his by their own roads, then each side's three */
      const OAT = ago(3600), oid = "20261219090000-cee2";
      harness.book.append(null, U1, oid, { kind: "copy", at: OAT, order: { id: oid, u: U1, at: OAT, status: "acknowledged", product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, mode: "collect",
        paid: 0, moved: 0, payments: [], history: [{ at: OAT, status: "placed", by: "customer" }, { at: OAT, status: "acknowledged", by: "desk" }],
        msgs: [{ at: OAT, by: "customer", text: "Placed with this note." }] } }, null);
      const osay = await me("/orders/" + oid + "/say", { text: "Is it in?", rid: R() });
      const oCat = osay.order && osay.order.msgs[1] && osay.order.msgs[1].at;
      const placedNote = await me("/orders/" + oid + "/edit", { line: "c:" + OAT, text: "Changed.", rid: R() });
      const oce = await me("/orders/" + oid + "/edit", { line: "c:" + oCat, text: "Is it in yet?", rid: R() });
      const omsg = await owner("/all/maker/orders/" + oid + "/move", { rid: R(), message: "Yes, after two." });
      const oDat = harness.book.order(U1, oid).msgs.find((m) => m.by === "desk").at;
      const pushed1 = pushes.length;
      const ode = await owner("/all/maker/orders/" + oid + "/move", { rid: R(), edit: "d:" + oDat, message: "Yes, after three." });
      const ocr = await me("/orders/" + oid + "/react", { line: "d:" + oDat, emoji: RX[0], rid: R() });
      const ocd = await me("/orders/" + oid + "/unsay", { line: "c:" + oCat, rid: R() });
      const oRoster = await owner("/all/maker/orders/" + oid + "/move", { rid: R(), edit: "d:" + oDat, message: "Ask CX1-ZED." });
      const pushedO = pushes.length;
      /* their next line, which his reaction answers as No reply needed */
      const osay2 = await me("/orders/" + oid + "/say", { text: "Thanks.", rid: R() }), oCat2 = osay2.order && osay2.order.msgs[osay2.order.msgs.length - 1].at;
      const pushed2 = pushes.length;
      const odr = await owner("/all/maker/orders/" + oid + "/move", { rid: R(), react: "c:" + oCat2, emoji: RX[0] });
      const odd = await owner("/all/maker/orders/" + oid + "/move", { rid: R(), del: "d:" + oDat });
      const oBook = harness.book.order(U1, oid);
      /* a practice account: the same in its fixture, by the Desk and by Salt Admin's practice surface */
      const fk = await C.contentKey("chat-edit-test-account", TEST_USER), fw = await C.wrapKey(TEST_PASS, fk);
      await store.put("u:" + TEST_USER, J({ u: TEST_USER, test: true, wrap: fw, verifier: await C.makeVerifier(TEST_PASS), env: await C.encryptWith(fk, J({ statements: [] })) }));
      await store.put(fixKey(TEST_USER), J(await sealFixture(build(new Date("2026-10-01T01:00:00.000Z")), { wrap: fw }, TEST_PASS)));
      const ex = as(await sessionOf(TEST_USER, TEST_PASS));
      await owner("/all/maker/threads/" + TEST_USER, { message: "An example answer.", rid: R() });
      await ex("/thread", { text: "A practice question.", rid: R() });
      const xt0 = await exampleThread(env, TEST_USER), xHis = xt0.msgs.filter((m) => m.by === "desk").pop(), xTheirs = xt0.msgs.filter((m) => m.by === "customer").pop();
      const xde = await owner("/all/maker/threads/" + TEST_USER, { rid: R(), edit: "d:" + xHis.at, message: "An example answer, changed." });
      const xdr = await owner("/all/maker/threads/" + TEST_USER, { rid: R(), react: "c:" + xTheirs.at, emoji: RX[0] });
      const xce = await ex("/thread", { edit: "c:" + xTheirs.at, text: "A practice question, changed.", rid: R() });
      const xcr = await ex("/thread", { react: "d:" + xHis.at, emoji: RX[1], rid: R() });
      const xt1 = await exampleThread(env, TEST_USER);
      const xLine = (by) => xt1.msgs.filter((m) => m.by === by).pop();
      await owner("/all/maker/threads/" + TEST_USER, { message: "A second answer.", rid: R() });
      const xHis2 = (await exampleThread(env, TEST_USER)).msgs.filter((m) => m.by === "desk").pop();
      const tsEdit = await owner("/all/test/maker/threads/" + TEST_USER, { rid: R(), edit: "d:" + xHis2.at, message: "A second answer, changed." });
      const tsReact = await owner("/all/test/maker/threads/" + TEST_USER, { rid: R(), react: "c:" + xTheirs.at, emoji: "" });
      const tsDel = await owner("/all/test/maker/threads/" + TEST_USER, { rid: R(), del: "d:" + xHis2.at });
      const door = (x) => x.http === 400 && /^A reply needs its fixed request id/.test(String(x.error || ""));
      const tsMix = await owner("/all/test/maker/threads/" + TEST_USER, { rid: R(), del: "d:" + xHis.at, react: "c:" + xTheirs.at, emoji: RX[0] });
      const tsEditRe = await owner("/all/test/maker/threads/" + TEST_USER, { rid: R(), edit: "d:" + xHis.at, message: "Hi", re: "c:" + xTheirs.at });
      const xcd = await ex("/thread", { del: "c:" + xTheirs.at, rid: R() });
      const xt2 = await exampleThread(env, TEST_USER);
      const cLine = listed && listed.msgs.find((m) => m.by === "customer"), dLine = listed && listed.msgs.find((m) => m.by === "desk");
      ok(ce.http === 200 && de.http === 200 && dr.http === 200 && cr.http === 200 && roster.http === 400 && !!cLine && cLine.text === "When can I collect it?" && typeof cLine.edited === "string"
        && J(cLine.rx) === J({ desk: RX[5] }) && !!dLine && dLine.text === "From ten." && J(dLine.rx) === J({ customer: RX[1] }) && listed.quiet === undefined
        && J(theirView.thread.msgs.map((m) => [m.text, !!m.edited, m.rx])) === J([["When can I collect it?", true, { desk: RX[5] }], ["From ten.", true, { customer: RX[1] }]])
        && dd.http === 200 && cd.http === 200 && J(after.thread.msgs) === J([]) && mix.http === 400 && pushedT === pushed0,
        "A9 their messages: their edit and his, each side's reaction and each side's delete reach the book and both pages, his words through the lock, nothing pushed, and two at once refused: "
        + J([ce.http, de.http, dr.http, cr.http, roster, listed, theirView.thread, dd.http, cd.http, after.thread, mix, pushedT - pushed0]));
      ok(osay.http === 200 && placedNote.http === 409 && placedNote.code === "lineLate" && oce.http === 200 && omsg.http === 200 && ode.http === 200 && ocr.http === 200 && ocd.http === 200 && oRoster.http === 400
        && odr.http === 200 && odd.http === 200 && !!oBook && J(oBook.msgs.map((m) => m.text)) === J(["Placed with this note.", "Thanks."]) && J(oBook.cut) === J([oCat]) && oBook.quiet === oCat2
        && J(oBook.msgs[1].rx) === J({ desk: RX[0] }) && pushes.length === pushed2 && pushedO === pushed1,
        "A9b an order: their edit (never the note it was placed with), his through the Desk, their reaction and delete, his reaction (their newest line answered) and his delete, nothing pushed: "
        + J([osay.http, placedNote, oce.http, omsg.http, ode, ocr.http, ocd, oRoster, odr, odd, oBook && [oBook.msgs, oBook.cut, oBook.quiet], pushedO - pushed1, pushes.length - pushed2]));
      ok(xde.http === 200 && xdr.http === 200 && xce.http === 200 && xcr.http === 200 && xLine("desk").text === "An example answer, changed." && J(xLine("desk").rx) === J({ customer: RX[1] })
        && xLine("customer").text === "A practice question, changed." && J(xLine("customer").rx) === J({ desk: RX[0] })
        && tsEdit.http === 200 && tsReact.http === 200 && tsDel.http === 200 && door(tsMix) && door(tsEditRe) && xcd.http === 200
        /* a line is named by its side and its moment, as the edit's "d:" and "c:" name it: his first answer and their question can share a millisecond */
        && !xt2.msgs.some((m) => (m.by === "desk" && m.at === xHis2.at) || (m.by === "customer" && m.at === xTheirs.at)) && !xt2.msgs.some((m) => m.rx && m.rx.desk) && xt2.msgs.some((m) => m.text === "An example answer, changed."),
        "A9c a practice account's fixture takes the three from both sides, by the Desk and by Salt Admin's practice surface, which refuses two at once and an edit with a quote at its door: "
        + J([xde, xdr, xce, xcr, xt1.msgs, tsEdit.http, tsReact.http, tsDel.http, tsMix, tsEditRe, xcd.http, xt2.msgs]));
    } finally { globalThis.fetch = originalFetch; harness.db.close(); }
  }

  /* ---------------- B. Salt Counter ---------------- */
  {
    const P = await import("../stmt/page.js");
    const { JSDOM } = await import("jsdom");
    const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return !!f(); };
    const settle = () => new Promise((r) => setTimeout(r, 120));
    const answer = (status, j) => ({ ok: status < 300, status, json: async () => j });
    const A = ago(3600), B = ago(1800), OLD = ago(1500), FRESH2 = ago(240), FRESH = ago(120), HIS = ago(60);
    const O = { id: "20261219100000-ce02", product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, paid: 0, moved: 0, mode: "collect", status: "acknowledged",
      at: A, history: [{ at: A, status: "placed", by: "customer" }, { at: A, status: "acknowledged", by: "desk" }], seen: { customer: HIS, desk: FRESH },
      msgs: [{ at: A, by: "customer", text: "Placed with this note." }, { at: B, by: "desk", text: "Yes, after two." }, { at: OLD, by: "customer", text: "An old line of mine." },
        { at: FRESH2, by: "customer", text: "A second fresh line." }, { at: FRESH, by: "customer", text: "Can I come at three?", rx: { desk: RX[0] } },
        { at: HIS, by: "desk", text: "Yes, at three.", re: { id: "c:" + FRESH, by: "customer", text: "Can I come at three?" }, rx: { customer: RX[1] } }] };
    /* a second order placed five minutes ago: its note is inside fifteen minutes and still takes no Edit or Delete; a line after it does */
    const P2 = ago(300), P2L = ago(200);
    const O2 = { id: "20261219100000-ce03", product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, paid: 0, moved: 0, mode: "collect", status: "acknowledged",
      at: P2, history: [{ at: P2, status: "placed", by: "customer" }, { at: P2, status: "acknowledged", by: "desk" }], seen: { customer: P2L, desk: P2L },
      msgs: [{ at: P2, by: "customer", text: "A note placed just now." }, { at: P2L, by: "customer", text: "And a line after it." }] };
    const TA = ago(2000), TB = ago(90);
    const TH = { at: TB, msgs: [{ at: TA, by: "desk", text: "Until five." }, { at: TB, by: "customer", text: "Is Friday open?" }], seen: { customer: TA, desk: TB } };
    const u = U1, pass = "fixture-pass-ce", ck = await C.contentKey("test-secret", u);
    const prices = { at: new Date().toISOString(), week: { monday: "2026-12-14", label: "14 to 20 Dec 2026" }, soon: [], products: [{ product: "salt", unit: "unit", basis: "yours", rate: 10, orders: 1, sizes: [{ q: 1, price: 10 }] }] };
    const opened = { ok: true, assoc: false, wrap: await C.wrapKey(pass, ck), session: "sess-ce-abcdefghij",
      env: await C.encryptWith(ck, JSON.stringify({ statements: [] })), prices: await C.encryptWith(ck, JSON.stringify(prices)) };
    const posts = [];
    let shift = 0, refuseNext = null;
    /* the stub answers by the book's own rules (decideLine and foldLine), at a clock a test may move on */
    const move = (doc, act, lid, body, th) => {
      if (refuseNext) { const r = refuseNext; refuseNext = null; return answer(r.status, Object.assign({ ok: false }, r.body)); }
      const d = decideLine(doc, act, lid, body, "customer", new Date(Date.now() + shift).toISOString(), th, th ? null : doc.at);
      if (d.error) return answer(d.status, Object.assign({ ok: false }, d));
      if (d.ev) foldLine(doc, d.ev);
      return answer(200, th ? { ok: true, thread: copy(doc) } : { ok: true, order: copy(doc) });
    };
    const dom = new JSDOM(P.landingPage(u, "nce", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
      try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
      win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
      win.Element.prototype.getClientRects = function () { for (let e = this; e; e = e.parentElement) if (e.hidden) return []; return [{ top: 0, left: 0, right: 1, bottom: 1, width: 1, height: 1 }]; };
      Object.defineProperty(win.navigator, "clipboard", { configurable: true, value: { writeText: async () => {} } });
      win.fetch = async (path, init) => {
        const r = String(path), m = (init && init.method) || "GET", body = init && init.body ? JSON.parse(init.body) : null;
        if (r === "/open" || r === "/account") return answer(200, opened);
        if (r === "/orders" && m === "GET") return answer(200, { ok: true, orders: [copy(O), copy(O2)], claims: [] });
        const om = r.match(/^\/orders\/([^/]+)\/([a-z]+)$/);
        if (m === "POST" && om) {
          posts.push({ r, body });
          if (om[2] === "edit") return move(O, "edit", body.line, { text: body.text }, false);
          if (om[2] === "unsay") return move(O, "del", body.line, {}, false);
          if (om[2] === "react") return move(O, "react", body.line, { emoji: body.emoji }, false);
          return answer(200, { ok: true, order: copy(O) });
        }
        if (r === "/thread" && m === "GET") return answer(200, { ok: true, thread: copy(TH) });
        if (r === "/thread" && m === "POST") {
          posts.push({ r, body });
          if (body.edit !== undefined) return move(TH, "edit", body.edit, { text: body.text }, true);
          if (body.del !== undefined) return move(TH, "del", body.del, {}, true);
          if (body.react !== undefined) return move(TH, "react", body.react, { emoji: body.emoji }, true);
          return answer(200, { ok: true, thread: copy(TH) });
        }
        return answer(404, { ok: false });
      };
    } });
    const w = dom.window, d = w.document;
    try {
      d.getElementById("un").value = u; d.getElementById("pw").value = pass;
      d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => d.querySelector("#pPrices .pmark"));
      d.querySelector('button[data-t="order"]').click();
      await until(() => d.querySelector('#pOrder [data-row="' + O.id + '"]'));
      d.querySelector('#pOrder [data-row="' + O.id + '"]').click();
      const scr = () => d.querySelector('#pOrder .oscreen[data-order="' + O.id + '"]');
      await until(() => scr() && scr().querySelector('[data-part="thread"] .amb-msg')); await settle();
      const line = (s) => [...scr().querySelectorAll('[data-part="thread"] li.amb-msg')].find((li) => t(li.querySelector(".amb-msg__text")).includes(s));
      const act = (s, a) => line(s) && line(s).querySelector('[data-line-act="' + a + '"]');
      const say = () => scr().querySelector("input[data-say]"), ref = () => scr().querySelector(".osay .amb-compose__ref"), saidLine = () => t(scr().querySelector("[data-said]"));
      const RXA = ["rx1", "rx2", "rx3", "rx4", "rx5", "rx6"], posted = () => posts.filter((x) => !/\/seen$/.test(x.r));
      /* 10 */
      const acts10 = ["Placed with this note", "An old line of mine", "Can I come at three", "Yes, at three"].map((s) => actsOf(line(s), "data-line-act"));
      const row = q(line("Yes, at three"), ".amb-react");
      const names = row ? [...row.querySelectorAll(".amb-react__opt")].map((b) => b.getAttribute("aria-label")) : null;
      const delB = act("Can I come at three", "del"), lastAct = q(line("Can I come at three"), ".amb-msg__acts").lastElementChild;
      ok(J(acts10) === J([RXA.concat(["reply", "copy"]), RXA.concat(["reply", "copy"]), RXA.concat(["reply", "copy", "edit", "del"]), RXA.concat(["goto", "reply", "copy"])])
        && !!row && row.getAttribute("role") === "group" && row.getAttribute("aria-label") === "React" && row === row.parentNode.firstElementChild
        && J(names) === J(["Thumbs up", "Love", "Laughing", "Surprised", "Sad", "Thank you"]) && J([...row.querySelectorAll(".amb-react__opt")].map(t)) === J(RX)
        && J(pressedOf(line("Yes, at three"))) === J([false, true, false, false, false, false]) && J(pressedOf(line("Can I come at three"))) === J([false, false, false, false, false, false])
        && J(chipsOf(line("Yes, at three"))) === J([RX[1] + ", from you"]) && J(chipsOf(line("Can I come at three"))) === J([RX[0] + ", from us"])
        && delB === lastAct && delB.classList.contains("amb-menu__item--danger") && t(delB) === "Delete" && t(act("Can I come at three", "edit")) === "Edit"
        && q(line("Yes, at three"), ".amb-msg__rx").previousElementSibling.classList.contains("amb-msg__meta"),
        "B10 a line's acts are the six reactions (mine pressed), Reply and Copy, and Edit and Delete (last, danger) only on a line of mine in its fifteen minutes that is not the order's note; "
        + "each side's reaction stands under the meta saying whose: " + J([acts10, names, pressedOf(line("Yes, at three")), chipsOf(line("Yes, at three")), chipsOf(line("Can I come at three"))]));
      /* 11 */
      tap(act("Can I come at three", "rx4"));
      await until(() => posted().length === 1 && J(chipsOf(line("Can I come at three"))).includes("from you")); await settle();
      const react1 = [posted()[0] && posted()[0].r, posted()[0] && Object.keys(posted()[0].body).sort(), posted()[0] && posted()[0].body.line, posted()[0] && posted()[0].body.emoji,
        chipsOf(line("Can I come at three")), pressedOf(line("Can I come at three"))];
      tap(act("Can I come at three", "rx4"));
      await until(() => posted().length === 2 && !J(chipsOf(line("Can I come at three"))).includes("from you")); await settle();
      ok(J(react1) === J(["/orders/" + O.id + "/react", ["emoji", "line", "rid"], "c:" + FRESH, RX[3], [RX[0] + ", from us", RX[3] + ", from you"], [false, false, false, true, false, false]])
        && posted()[1].body.emoji === "" && /^[A-Za-z0-9_-]{16,64}$/.test(String(posted()[1].body.rid || "")) && posted()[1].body.rid !== posted()[0].body.rid
        && J(chipsOf(line("Can I come at three"))) === J([RX[0] + ", from us"]) && J(pressedOf(line("Can I come at three"))) === J([false, false, false, false, false, false]),
        "B11 a reaction sends the line and the emoji under its own id and is drawn as mine, and a tap on the chosen one takes it back: " + J([react1, posted().map((x) => x.body)]));
      /* 12: Cancel the edit first, then the edit sent */
      say().value = "Half typed"; say().dispatchEvent(new w.Event("input", { bubbles: true }));
      tap(act("Can I come at three", "edit"));
      await until(() => ref() && say().value === "Can I come at three?");
      const editing = [say().value, t(ref() && q(ref(), ".amb-compose__ref-text")), ref() && q(ref(), "button").getAttribute("aria-label")];
      tap(q(ref(), "button"));
      await until(() => !ref() && say().value === "Half typed");
      const cancelled = [say().value, !!ref(), posted().length];
      tap(act("Can I come at three", "edit"));
      await until(() => ref() && say().value === "Can I come at three?");
      say().value = "Can I come at four?"; say().dispatchEvent(new w.Event("input", { bubbles: true }));
      say().form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => posted().length === 3 && line("Can I come at four")); await until(() => say().value === "Half typed"); await settle();
      const sent12 = posted()[2], meta12 = t(line("Can I come at four") && q(line("Can I come at four"), ".amb-msg__meta > span"));
      const quote12 = t(line("Yes, at three") && q(line("Yes, at three"), ".amb-msg__quote-text"));
      ok(J(editing) === J(["Can I come at three?", "Editing your message Can I come at three?", "Cancel the edit"]) && J(cancelled) === J(["Half typed", false, 2])
        && !!sent12 && sent12.r === "/orders/" + O.id + "/edit" && J(Object.keys(sent12.body).sort()) === J(["line", "rid", "text"]) && sent12.body.line === "c:" + FRESH && sent12.body.text === "Can I come at four?"
        && !posts.some((x) => /\/say$/.test(x.r)) && /^You, edited \d\d:\d\d$/.test(meta12) && quote12 === "Can I come at four?" && say().value === "Half typed" && !ref() && !line("Can I come at three?"),
        "B12 Edit stands the line over the box with its words, Cancel the edit puts back what the box held, and the edit is sent as an edit (never a new line), the line says edited, "
        + "its quote follows and the box takes back what it held: " + J([editing, cancelled, sent12, meta12, quote12, say().value]));
      /* 13 */
      tap(act("Can I come at four", "del")); await settle();
      const armed = [t(act("Can I come at four", "del")), posted().length];
      tap(act("Can I come at four", "del"));
      await until(() => posted().length === 4 && !line("Can I come at four")); await settle();
      const quote13 = line("Yes, at three") && q(line("Yes, at three"), ".amb-msg__quote");
      ok(J(armed) === J(["Delete for both of us", 3]) && posted()[3].r === "/orders/" + O.id + "/unsay" && J(Object.keys(posted()[3].body).sort()) === J(["line", "rid"]) && posted()[3].body.line === "c:" + FRESH
        && !line("Can I come at four") && !!quote13 && t(quote13.querySelector(".amb-msg__quote-text")) === "Message deleted" && t(quote13.querySelector(".amb-msg__quote-who")) === "You",
        "B13 Delete asks a second tap, its words saying it goes for both, then sends the line alone, the line goes and its quote says Message deleted: " + J([armed, posted()[3], t(quote13)]));
      /* 14: past its fifteen minutes (the book's clock moved on) the words go back as a new line; another refusal keeps the line over the box */
      tap(act("A second fresh line", "edit"));
      await until(() => ref() && say().value === "A second fresh line.");
      say().value = "A second line, changed."; say().dispatchEvent(new w.Event("input", { bubbles: true }));
      shift = 20 * 60e3;
      say().form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => posted().length === 5 && say().value === "A second line, changed. Half typed"); await settle();
      const lateOut = [say().value, !!ref(), saidLine(), t(q(line("A second fresh line"), ".amb-msg__text"))];
      shift = 0;
      say().value = "Half typed"; say().dispatchEvent(new w.Event("input", { bubbles: true }));
      tap(act("A second fresh line", "edit"));
      await until(() => ref() && say().value === "A second fresh line.");
      say().value = "Second, changed."; say().dispatchEvent(new w.Event("input", { bubbles: true }));
      refuseNext = { status: 400, body: { error: "write something to send", code: "sayEmpty" } };
      say().form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => posted().length === 6 && ref()); await settle();
      const keptOut = [say().value, t(ref() && q(ref(), ".amb-compose__ref-text")), saidLine() !== ""];
      ok(J(lateOut) === J(["A second line, changed. Half typed", false, "A message can be changed for 15 minutes after it is sent.", "A second fresh line."])
        && J(keptOut) === J(["Second, changed.", "Editing your message A second fresh line.", true]),
        "B14 an edit refused past its fifteen minutes puts its words back in the box as a new line would go, with the book's reason; another refusal keeps the line over the box: " + J([lateOut, keptOut]));
      tap(q(ref(), "button")); await settle();
      /* 15: their messages */
      const sheet = d.getElementById("thSheet"), log = d.getElementById("thLog"), thIn = d.getElementById("thIn") || d.querySelector("#thForm input, #thForm textarea");
      const thLine = (s) => [...log.querySelectorAll("li.amb-msg")].find((li) => t(li.querySelector(".amb-msg__text")).includes(s));
      d.querySelector('[data-thread="1"]').click();
      await until(() => !sheet.hidden && thLine("Until five.")); await settle();
      const acts15 = [actsOf(thLine("Until five."), "data-line-act"), actsOf(thLine("Is Friday open"), "data-line-act")];
      posts.length = 0;
      tap(q(thLine("Until five."), '[data-line-act="rx6"]'));
      await until(() => posted().length === 1 && chipsOf(thLine("Until five.")).length === 1); await settle();
      /* past its fifteen minutes the words go back into the box as a new line would, before what it held */
      thIn.value = "Also Sunday"; thIn.dispatchEvent(new w.Event("input", { bubbles: true }));
      tap(q(thLine("Is Friday open"), '[data-line-act="edit"]'));
      await until(() => !d.getElementById("thRef").hidden && thIn.value === "Is Friday open?");
      thIn.value = "Is Friday open, then?"; thIn.dispatchEvent(new w.Event("input", { bubbles: true }));
      shift = 20 * 60e3;
      d.getElementById("thForm").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => posted().length === 2 && thIn.value === "Is Friday open, then? Also Sunday"); await settle();
      const thLate = [thIn.value, d.getElementById("thRef").hidden, t(q(thLine("Is Friday open"), ".amb-msg__text"))];
      shift = 0; thIn.value = ""; thIn.dispatchEvent(new w.Event("input", { bubbles: true }));
      tap(q(thLine("Is Friday open"), '[data-line-act="edit"]'));
      await until(() => !d.getElementById("thRef").hidden && thIn.value === "Is Friday open?");
      const thEditing = [t(d.getElementById("thRefT")), d.getElementById("thRefX").getAttribute("aria-label")];
      thIn.value = "Is Friday open late?"; thIn.dispatchEvent(new w.Event("input", { bubbles: true }));
      d.getElementById("thForm").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => posted().length === 3 && thLine("Is Friday open late")); await settle();
      const thMeta = t(q(thLine("Is Friday open late"), ".amb-msg__meta > span"));
      tap(q(thLine("Is Friday open late"), '[data-line-act="del"]')); await settle();
      tap(q(thLine("Is Friday open late"), '[data-line-act="del"]'));
      await until(() => posted().length === 4 && !thLine("Is Friday open late")); await settle();
      const b15 = posted().map((x) => [x.r, Object.keys(x.body).sort().join(","), x.body.react || x.body.edit || x.body.del, x.body.emoji !== undefined ? x.body.emoji : x.body.text]);
      ok(J(acts15) === J([RXA.concat(["reply", "copy"]), RXA.concat(["reply", "copy", "edit", "del"])]) && J(chipsOf(thLine("Until five."))) === J([RX[5] + ", from you"])
        && J(thEditing) === J(["Editing your message Is Friday open?", "Cancel the edit"]) && /^You, edited \d\d:\d\d$/.test(thMeta)
        && J(thLate) === J(["Is Friday open, then? Also Sunday", true, "Is Friday open?"])
        && J(b15) === J([["/thread", "emoji,react,rid", "d:" + TA, RX[5]], ["/thread", "edit,rid,text", "c:" + TB, "Is Friday open, then?"], ["/thread", "edit,rid,text", "c:" + TB, "Is Friday open late?"],
          ["/thread", "del,rid", "c:" + TB, undefined]])
        && posted().every((x) => /^[A-Za-z0-9_-]{16,64}$/.test(String(x.body.rid || ""))) && !thLine("Is Friday open"),
        "B15 their messages take a reaction, an edit and a delete, each under its own id, the edit over the box and the line saying edited; an edit past its fifteen minutes goes back "
        + "into the box before what it held: " + J([acts15, thLate, thEditing, thMeta, b15]));
      /* 15b: the second order's note, placed five minutes ago */
      d.querySelector('#pOrder [data-row="' + O2.id + '"]').click();
      const scr2 = () => d.querySelector('#pOrder .oscreen[data-order="' + O2.id + '"]');
      await until(() => scr2() && scr2().querySelectorAll('[data-part="thread"] li.amb-msg').length === 2); await settle();
      const line2 = (s) => [...scr2().querySelectorAll('[data-part="thread"] li.amb-msg')].find((li) => t(li.querySelector(".amb-msg__text")).includes(s));
      const acts15b = ["A note placed just now", "And a line after it"].map((s) => actsOf(line2(s), "data-line-act"));
      ok(J(acts15b) === J([RXA.concat(["reply", "copy"]), RXA.concat(["reply", "copy", "edit", "del"])]),
        "B15b the note an order was placed with takes no Edit or Delete even inside its fifteen minutes, where the line after it does: " + J(acts15b));
    } finally { w.close(); }
  }

  /* ---------------- C. Salt Admin ---------------- */
  {
    const T1 = ago(7200), TOLD = ago(1700), TD = ago(120), TQ = ago(60), TGONE = ago(200), A1 = ago(5000), A1D = ago(90);
    const fix = { threads: [{ u: U1, quiet: null, seen: { customer: TQ }, msgs: [{ by: "customer", at: T1, text: "Is the price the same next week?" },
      { by: "desk", at: TOLD, text: "Yes, the same." }, { by: "desk", at: TD, text: "We open at eight.", edited: ago(100) },
      { by: "customer", at: TQ, text: "Good, two then", re: { id: "d:" + TGONE, by: "desk", gone: true }, rx: { desk: RX[0], customer: RX[5] } }] }] };
    const order = { rx: null, gone: false, refuse: false };
    const p = await richOwnerPage({ pageWork, threads: () => ({ ok: true, threads: copy(fix.threads) }),
      review: (j) => {
        const a1 = j.orders.find((o) => o.id === "ord-a1");
        a1.at = A1;
        a1.msgs = [{ by: "customer", at: A1, text: "Can it come before nine?" }].concat(order.gone ? [] : [Object.assign({ by: "desk", at: A1D, text: "Yes, before nine." }, order.rx ? { rx: { desk: order.rx } } : {})]);
        return j;
      },
      extra: (route, body) => {
        if (route === "/all/maker/threads/" + U1 && body && (body.react !== undefined || body.del !== undefined || body.edit !== undefined)) {
          const th = fix.threads[0], at = new Date().toISOString();
          const dd = body.react !== undefined ? decideLine(th, "react", body.react, { emoji: body.emoji }, "desk", at, true, null)
            : body.del !== undefined ? decideLine(th, "del", body.del, {}, "desk", at, true, null) : decideLine(th, "edit", body.edit, { text: body.message }, "desk", at, true, null);
          if (dd.error) return { refuse: dd.error };
          if (dd.ev) foldLine(th, dd.ev);
          return { ok: true, thread: copy(th) };
        }
        if (route === "/all/maker/orders/ord-a1/move" && body) {
          if (order.refuse) { order.refuse = false; return { refuse: "The order book could not be read." }; }
          if (body.react !== undefined) order.rx = body.emoji || null;
          if (body.del !== undefined) order.gone = true;
        }
        return undefined;
      } });
    try {
      const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); };
      await p.work.quiet();
      enter(d, "customers", "messages"); await p.work.quiet(); await p.work.quiet();
      await click(d.querySelector('#makerChatList [data-thread="' + U1 + '"] .amb-row__main')); await p.work.quiet();
      const pane = () => d.getElementById("makerChatOpen"), box = () => pane().querySelector("form.amb-compose textarea"), status = () => t(pane().querySelector('p.msg[role="status"]'));
      const refLine = () => pane().querySelector("form.amb-compose > .amb-compose__ref");
      const lineOf = (s) => [...d.getElementById("makerChatLines").children].find((li) => li.classList.contains("amb-msg") && t(li.querySelector(".amb-msg__text")).includes(s));
      const ROW = ["chat.line-react", "chat.line-react", "chat.line-react", "chat.line-react", "chat.line-react", "chat.line-react"];
      /* 16 */
      const acts16 = ["We open at eight", "Yes, the same", "Good, two then", "Yes, before nine", "Is the price"].map((s) => actsOf(lineOf(s), "data-act"));
      const metaEdited = lineOf("We open at eight") && [...lineOf("We open at eight").querySelectorAll(".amb-msg__meta > *")].map((x) => x.tagName.toLowerCase() + ":" + t(x));
      const goneQ = lineOf("Good, two then") && q(lineOf("Good, two then"), ".amb-msg__quote");
      const delA = lineOf("We open at eight") && q(lineOf("We open at eight"), '[data-act="chat.line-delete"]');
      const rowA = lineOf("Good, two then") && q(lineOf("Good, two then"), ".amb-react");
      ok(J(acts16) === J([ROW.concat(["chat.line-reply", "chat.line-copy", "chat.line-edit", "chat.line-delete"]), ROW.concat(["chat.line-reply", "chat.line-copy"]), ROW.concat(["chat.line-order", "chat.line-reply", "chat.line-copy"]),
        ROW.concat(["chat.line-reply", "chat.line-copy", "chat.line-edit", "chat.line-delete"]), ROW.concat(["chat.line-order", "chat.line-reply", "chat.line-copy"])])
        && !!metaEdited && metaEdited.length === 4 && metaEdited[0] === "span:You" && metaEdited[1] === "span:Edited" && /^time:/.test(metaEdited[2]) && metaEdited[3] === "span:Seen"
        && !q(lineOf("Yes, the same"), ".amb-msg__meta").textContent.includes("Edited")
        && !!goneQ && t(goneQ.querySelector(".amb-msg__quote-text")) === "Message deleted" && t(goneQ.querySelector(".amb-msg__quote-who")) === "You"
        && J(chipsOf(lineOf("Good, two then"))) === J([RX[5] + ", from CX1-ZED", RX[0] + ", from you"]) && J(pressedOf(lineOf("Good, two then"))) === J([true, false, false, false, false, false])
        && !!rowA && rowA.getAttribute("role") === "group" && rowA.getAttribute("aria-label") === "React" && J([...rowA.querySelectorAll("button")].map((b) => b.getAttribute("aria-label"))) === J(["Thumbs up", "Love", "Laughing", "Surprised", "Sad", "Thank you"])
        && J([...rowA.querySelectorAll("button")].map((b) => b.getAttribute("data-key"))) === J([1, 2, 3, 4, 5, 6].map((n) => "c:" + TQ + "#" + n))
        && !!delA && delA.classList.contains("amb-menu__item--danger") && delA === delA.parentNode.lastElementChild && t(delA) === "Delete",
        "C16 a line of his in its fifteen minutes carries Edit and Delete (last, danger), an older one only the reactions, Reply and Copy, and theirs those after Make an order; Edited stands before the time, "
        + "a gone quote says Message deleted, and the reactions are theirs then his, his pressed, each of the six keyed by the line and its place: " + J([acts16, metaEdited, t(goneQ), chipsOf(lineOf("Good, two then"))]));
      /* 17 */
      p.posts.length = 0;
      await click(q(lineOf("Good, two then"), '[data-line-act="rx3"]')); await p.work.quiet();
      const th17 = [chipsOf(lineOf("Good, two then")), pressedOf(lineOf("Good, two then")), status()];
      await click(q(lineOf("Good, two then"), '[data-line-act="rx3"]')); await p.work.quiet();
      const back17 = [chipsOf(lineOf("Good, two then")), status()];
      order.refuse = true;
      await click(q(lineOf("Yes, before nine"), '[data-line-act="rx1"]')); await p.work.quiet(); await p.work.quiet();
      const no17 = [chipsOf(lineOf("Yes, before nine"))];
      await click(q(lineOf("Yes, before nine"), '[data-line-act="rx1"]')); await p.work.quiet(); await p.work.quiet();
      const or17 = [chipsOf(lineOf("Yes, before nine"))];
      const reacts17 = p.posts.filter((x) => x.body && (x.body.react !== undefined));
      const mv17 = reacts17.map((x) => [x.route, Object.keys(x.body).sort().join(","), x.body.react, x.body.emoji]);
      const rids17 = reacts17.filter((x) => /orders/.test(x.route)).map((x) => x.body.rid);
      ok(J(mv17) === J([["/all/maker/threads/" + U1, "emoji,react,rid", "c:" + TQ, RX[2]], ["/all/maker/threads/" + U1, "emoji,react,rid", "c:" + TQ, ""],
        ["/all/maker/orders/ord-a1/move", "emoji,react,rid", "d:" + A1D, RX[0]], ["/all/maker/orders/ord-a1/move", "emoji,react,rid", "d:" + A1D, RX[0]]])
        && J(th17) === J([[RX[5] + ", from CX1-ZED", RX[2] + ", from you"], [false, false, true, false, false, false], "Reacted."]) && J(back17) === J([[RX[5] + ", from CX1-ZED"], "Reaction taken back."])
        && J(no17) === J([[]]) && J(or17) === J([[RX[0] + ", from you"]]) && rids17.length === 2 && !!rids17[0] && !!rids17[1] && rids17[0] !== rids17[1],
        "C17 a reaction on their messages and on an order each goes its own road with the line and the emoji, is drawn as his, and a second tap takes it back; "
        + "a reaction the order's road refused is drawn as nothing, and the same tap again goes under a new request id: " + J([mv17, rids17, th17, back17, no17, or17]));
      /* 18 */
      box().value = "Half typed"; box().dispatchEvent(new p.w.Event("input", { bubbles: true }));
      await click(q(lineOf("We open at eight"), '[data-act="chat.line-edit"]')); await p.work.quiet();
      const editing18 = [pane().getAttribute("data-key"), box().value, !!refLine() && !refLine().hidden, t(refLine() && refLine().querySelector(".amb-compose__ref-text")),
        refLine() && refLine().querySelector('[data-act="chat.re-cancel"]').getAttribute("aria-label")];
      box().value = "We open at nine."; box().dispatchEvent(new p.w.Event("input", { bubbles: true }));
      p.posts.length = 0;
      await click(pane().querySelector('[data-act="chat.send"]')); await p.work.quiet(); await p.work.quiet();
      const sent18 = p.posts.filter((x) => x.route === "/all/maker/threads/" + U1).map((x) => x.body);
      const kept = Object.keys(p.w.localStorage).filter((k) => /^saltMakerChat/.test(k) && /We open at nine/.test(p.w.localStorage.getItem(k) || ""));
      ok(J(editing18) === J([U1, "We open at eight.", true, "Editing your line We open at eight.", "Cancel the edit"]) && sent18.length === 1 && J(Object.keys(sent18[0]).sort()) === J(["edit", "message", "rid"])
        && sent18[0].edit === "d:" + TD && sent18[0].message === "We open at nine." && kept.length === 0 && box().value === "Half typed" && refLine().hidden && status() === "Line changed."
        && !!lineOf("We open at nine") && /Edited/.test(t(q(lineOf("We open at nine"), ".amb-msg__meta"))),
        "C18 Edit puts his line's words in the box under the line it changes, Send sends the line and its new words (kept on no phone), and the box takes back what it held: " + J([editing18, sent18, kept, box().value, status()]));
      /* 19 */
      p.posts.length = 0;
      await click(q(lineOf("We open at nine"), '[data-act="chat.line-delete"]'));
      const armed19 = [t(q(lineOf("We open at nine"), '[data-act="chat.line-delete"]')), p.posts.length];
      await click(q(lineOf("We open at nine"), '[data-act="chat.line-delete"]')); await p.work.quiet();
      const del19 = p.posts.filter((x) => x.body && x.body.del !== undefined).map((x) => [x.route, Object.keys(x.body).sort().join(","), x.body.del]);
      await click(q(lineOf("Yes, before nine"), '[data-act="chat.line-delete"]'));
      await click(q(lineOf("Yes, before nine"), '[data-act="chat.line-delete"]')); await p.work.quiet(); await p.work.quiet();
      const del19o = p.posts.filter((x) => x.body && x.body.del !== undefined).map((x) => x.route);
      ok(J(armed19) === J(["Delete for both of you", 0]) && J(del19) === J([["/all/maker/threads/" + U1, "del,rid", "d:" + TD]]) && !lineOf("We open at nine")
        && J(del19o) === J(["/all/maker/threads/" + U1, "/all/maker/orders/ord-a1/move"]) && !lineOf("Yes, before nine") && status() === "Line deleted.",
        "C19 Delete asks a second tap, then sends the line alone on its own conversation's road, and the line goes: " + J([armed19, del19, del19o, status()]));
    } finally { p.w.close(); }
  }

  /* ---------------- D. the six are one list ---------------- */
  {
    const src = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
    const lists = (f) => [...src(f).matchAll(/(\[\[0x[0-9A-F]+\](?:,\s*\[0x[0-9A-F]+(?:,\s*0x[0-9A-F]+)?\])*\])\.map/g)].map((m) => JSON.parse(m[1].replace(/0x[0-9A-F]+/g, (h) => String(parseInt(h, 16))))
      .map((c) => String.fromCodePoint(...c)));
    const page = lists("stmt/page.js"), own = lists("stmt/owner.js"), book = lists("stmt/orders.js");
    const raw = ["stmt/page.js", "stmt/owner.js", "stmt/words.js"].filter((f) => /[\u{1F000}-\u{1FFFF}\u2764\uFE0F]/u.test(src(f)));
    const names = src("stmt/owner.js").match(/CHAT_RX_NAMES=(\[[^\]]+\])/), ownNames = names ? JSON.parse(names[1].replace(/'/g, '"')) : null;
    ok(page.length === 1 && own.length === 1 && book.length === 1 && J(page[0]) === J(RX) && J(own[0]) === J(RX) && J(book[0]) === J(RX) && RX.length === 6 && EDIT_MS === 15 * 60 * 1000
      && raw.length === 0 && J(ownNames) === J([1, 2, 3, 4, 5, 6].map((i) => EN["rx." + i])),
      "D20 the Counter's six reactions and Salt Admin's are the book's, by code point, named alike, and no page carries one as a character: " + J([page, own, book, raw, ownNames]));
  }
}
