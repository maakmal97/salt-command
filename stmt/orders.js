/* stmt/orders.js: THE ORDER BOOK ON THE STATEMENTS SITE.
 *
 * A customer who has opened his statement can place an order: a size off his own price list,
 * collected or delivered, and the total the list quoted. That is the third thing the site does,
 * after the statements and the price list, and this file is the whole of its state machine.
 *
 * WHAT AN ORDER IS. One record, order:<username>:<id>, in this site's own store:
 *   { id, u, product, qty, mode, unit, total, week, at, status, history[], method?, account?,
 *     paid, payments[], claimed, moved, movedOn, movedAt?, queued?, ledgerKey?, msgs[], rating?, rateAsk? }
 * Plaintext, unlike everything else here, and the reason is stated rather than hidden: the
 * record is written at runtime by the customer, and this Worker holds no key to seal it with.
 * It carries a size, a quoted total and a state; no name, no code, no address. The desk code
 * that names the account is resolved on the ledger's own Worker from its own store, so nothing
 * here says which account on the book a username is.
 *
 * WHERE IT LIVES. In the site's one Durable Object (stmt/orderbook.js),
 * as the fold of its events, the record above being what each fold gives. ONE STATE MACHINE: every move is
 * checked by a decide* function and folded by applyEvent, below. The KV road, the record read and written
 * back whole, is retired (M1b): with no order book bound a move is refused and a read fails.
 *
 * THE STATES, AND WHO MOVES THEM:
 *   placed        the customer, on the page
 *   acknowledged  the owner, from the phone: agreed, the delivery charge set, and the moment the
 *                 pending row is queued for the ledger
 *   ready         the owner: ready to collect, or ready to deliver (`mode` says which)
 *   done          both sides are complete: paid in full and handed over in full
 *   declined      the owner, at any open state
 *   cancelled     either side, at any stage until the goods move
 *
 * MONEY AND GOODS ARE TWO TRACKS, NOT ONE STATE. He may
 * deliver first or be paid first, and the order keeps both: `paid` is the money he has confirmed and
 * `claimed` what the customer says they sent and he has not (S6, below), `moved` and `movedOn` are
 * what he says he handed over. `done` is neither side's tap: it is what the record reads when both
 * are complete. The ledger says the
 * same thing in its own words, Open · Advance for goods out and money owed, Open · Deferred for
 * money in and goods owed, and it says it because each step queued its own entry.
 *
 * PAYMENT IS OFFERED FROM acknowledged. The customer picks the rail (cash on collection or delivery,
 * DuitNow Transfer to a named account, a DuitNow QR to save, JomPAY, or the Touch 'n Go Business
 * code) and the page hands him one link into QR Command. The choice is written back so the owner
 * can see how the money is coming. The list of accounts is stmt/pay.js, generated from the pay
 * master, and a choice naming an account that list does not carry, or a rail that account does
 * not run, is refused.
 *
 * THE QUOTE IS THE CUSTOMER'S CLAIM. The price list is sealed under his content key and opened in
 * his browser, so the Worker cannot check the total against it. It stores what was sent; the owner
 * reads the quoted rate against the floor on the phone before acknowledging, and the drafter
 * flags it again against the book when the sale is queued. Nothing here prices.
 *
 * WHERE IT IS GOING STAYS HERE. A delivery order carries `place`, a general location the customer
 * types: a neighbourhood, not an address. It is shown on his card and it does NOT ride into the
 * ledger row's note, because a note reaches the committed book and free text a customer typed is
 * the one thing here that could carry a street.
 *
 * A SESSION IS THE PASSWORD, ONCE. /open mints a token on a correct password (sess:<sha256(token)>, fifteen
 * minutes, the page drops it when it locks); the order routes take the token and nothing else.
 */
import { PAY_ACCOUNTS } from "./pay.js";
import { isDown } from "./paystate.js";
import { wakeCustomer, onSheet, SHEET_RE } from "./push.js";
import { idOf, liveProof, sessKey } from "./signin.js";
import { sessionToken } from "./wire.js";
import { refusal, clip } from "./words.js";
import LINKS from "./links.js";
import { SLIP_ID_RE } from "./slip.js";
import { accountRecord } from "./testfix.js";
import { slotTake, SLOT_RE, SPAN_RE, START, startNeed, slotStart, leadMs } from "./window.js";
import { hoursConfig } from "./hours.js";
import { booksOff } from "./books.js";
import { isPointCode } from "./points.js";
import { isTest } from "./testusers.js";
import { codeOf } from "./admins.js";

export const SESSION_TTL = 900;
export const OPEN_STATES = ["placed", "acknowledged", "ready"];
export const MODES = ["collect", "deliver"];
export const METHODS = ["cod", "transfer", "qr", "jompay", "tngbiz"];
/* exported for the page, which says the limit before the form (S4 4.6); this is still the one that refuses */
export const MAX_OPEN = 5;
/* V4b: ONE SHEET, SEVERAL PRODUCTS, ONE ORDER A PRODUCT (his Q3), placed together under
   the sheet's id. A sheet counts once against MAX_OPEN, so a line joining a sheet already open is never the sixth; it
   carries one line a product, and no more lines than the limit. */
export const openCount = (open) => new Set((open || []).map((o) => (o && o.sheet) || (o && o.id))).size;
/* the states from which the ledger already holds a row, so a later step has something to
   amend, and the states in which money may be paid. Acknowledged is the line between them. */
export const ROWED = ["acknowledged", "ready", "done"];
export const PAYABLE = ["acknowledged", "ready"];
/* The newest placement's moment, so the desk can ask "anything new?" with one read a minute rather
   than listing every order ever placed. Not under order:, so no listing sees it. */
export const LAST_PLACED = "last-placed";
/* and the moment of the newest CHANGE of any kind, so the desk's every-minute reconcile asks
   one question before it lists anything. A payment the customer made moves this and not that. */
export const LAST_TOUCHED = "last-touched";
/* AND A MARK ONLY THEIR OWN MOVES WRITE. `last-touched` is written by his moves as well,
 * because the reconcile has to list after a handover too, so waking him on it would have woken him
 * for his own taps. This one is written by a PAYMENT and a WITHDRAWAL and by nothing else: choosing
 * how to pay is not news, and a line they wrote already has `last-said`.
 * IT CARRIES WHAT HAPPENED, not only when: the moment first, so it still compares as a string, then
 * the word. The desk cannot ask afterwards, because by then the order reads the same either way. */
export const LAST_THEIRS = "last-theirs";
/* ---- WHAT A CUSTOMER WRITES ON AN ORDER ----------------
 * A customer may chat about an order or leave a comment, and both are one thing: a THREAD on the
 * order, `msgs[]`, each { at, by, text }.
 * A line typed at placement is simply its first message, so there is one list to read and not a
 * comment field beside a conversation.
 *
 * IT NEVER RIDES INTO A LEDGER NOTE. Like `place`, it is free text a customer types: a note reaches
 * the committed book and what a customer typed could carry a street, a name or anything else. The
 * entries the desk queues are built from fixed words and figures, and the suite asserts that nothing
 * a customer wrote reaches one.
 *
 * A HUNDRED AN ORDER, TWO HUNDRED CHARACTERS EACH (a link counting as a few, however long), and the count is of THEIR OWN lines, so an answer
 * never uses up their allowance. It was twenty until 27 Dec 2026, on the thought that an order is not a
 * channel; it is one, and a customer in the middle of talking was refused twenty-four times over (his yes
 * that day to fixing it). A hundred bounds what one account can file on one order and is met by nobody
 * talking. The line at placement is shorter, 140, because it is an aside on a form and not a reply.
 */
export const MSG_MAX = 200;
export const MSG_CAP = 100;
export const NOTE_MAX = 140;
export const LAST_SAID = "last-said";
/* one reader for both: collapsed to single spaces, trimmed, cut to length. Whitespace is where a
   long silent block hides, and a line drawn on the page has to be one line. A link counts as a few letters and is never cut: it goes
   whole or not at all (engine/links.mjs clip), so a map's own link, longer than a message, arrives and opens. */
export const cleanMsg = (s, max) => LINKS.clip(String(s == null ? "" : s).replace(/\s+/g, " ").trim(), max);
/* a message as a quote keeps it: its links said short, then its first letters, never half of a pair */
const quoteText = (s) => LINKS.clip(LINKS.plain(s), QUOTE_MAX);
/* ONE ID FOR A LINE, AND A QUOTE. A line has no id of its own; it is named by who said it and
   its moment, "c:" and the moment for theirs, "d:" and the moment for his (the moment is the book's, one a request, so two
   lines of one side in one conversation never share it; the first match wins if they ever did). A reply may quote one line
   of its OWN conversation, the order's or the account's thread: the page sends the line's id alone (`re`), and the book
   writes the snapshot, who said it and its first QUOTE_MAX characters, into the event, so a quote never carries words the
   page typed. An id of the wrong shape is refused; one the conversation no longer holds (trimmed by THREAD_KEEP) sends the
   line without its quote, since losing their words over a quote is the worse fault. The two pages carry lineId inline.
   Sent again under one id: his sealed replies (tdesk, and the desk op on an order) are held by their whole request, so the same
   id with another quote is refused; a customer's line (say, tsay) is answered again by its id alone, the first landing kept, as
   their lines always were (it is their own retry, and nothing in it is forged). */
export const QUOTE_MAX = 80;
export const LID_RE = /^[cd]:[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]{8,12}Z$/;
export const lineId = (m) => (m && m.by === "desk" ? "d" : "c") + ":" + String((m && m.at) || "");
export const lineAt = (msgs, lid) => {
  if (typeof lid !== "string" || !LID_RE.test(lid)) return -1;
  const by = lid[0] === "d" ? "desk" : "customer", at = lid.slice(2);
  return (msgs || []).findIndex((m) => m && m.at === at && m.by === by);
};
/* the quote a body names: undefined for none (absent or null), null for an id of the wrong shape, false for a line the
   conversation does not hold, else the snapshot the event carries */
export const quoteOf = (msgs, re) => {
  if (re === undefined || re === null) return undefined;
  if (typeof re !== "string" || !LID_RE.test(re)) return null;
  const i = lineAt(msgs, re);
  if (i < 0) return false;
  const m = msgs[i];
  return { id: re, by: m.by === "desk" ? "desk" : "customer", text: quoteText(m.text) };
};
/* A PHOTO LINE. A line of theirs may carry, in place of its words, the id of a
   photo sealed on their phone to his slip key (`pic`: the first 16 bytes of the ciphertext's SHA-256 in hex; the Worker files the ciphertext,
   stmt/photo.js, and swaps it for the id before the book is asked, so a body reaching here that names `pic` came from that swap). Its words are
   PIC_WORDS, so every reader of words (a quote, a wake, the nudge, his waiting list, Needs you) says "Photo" as it stands. A photo line is never
   edited; its delete carries the id, and the book names it back (`unpic`) where no line left in the conversation names it, so the Worker
   deletes the picture. CHAT STEP 4: his photo to them rides the same way on his two roads, the id alone beside its request id
   (stmt/maker.js takes his sealed photo off for it, stmt/photo.js takeOutPhoto), recorded as his line with the words PIC_WORDS. */
export const PIC_WORDS = "Photo";
const PIC_ALONE = { error: "a photo goes on its own; send the words next", status: 400 };
/* SEVERAL PHOTOS AT ONCE ARE ONE LINE, an album. A line may name, in place of one photo,
   two to PICS_MAX photos in their order (`pics`, each id as `pic` is, none twice; the Worker swaps the sealed photos for them, stmt/photo.js), and its
   words are picsWords ("3 photos"), so every reader of words says how many. It counts as one line against the caps, is never edited, and its
   delete names its photos, which the book names back (`unpics`) where no line left names them. */
export const PICS_MAX = 10;
export const picsWords = (n) => n + " photos";
const picsOk = (a) => Array.isArray(a) && a.length >= 2 && a.length <= PICS_MAX && a.every((id) => typeof id === "string" && SLIP_ID_RE.test(id)) && new Set(a).size === a.length;
/* CHAT STEP 5 (files both ways, built on the card's recommended "PDFs, up to 10 MB"): A PDF LINE. A line may carry, beside its `pic`, the
   number of bytes sealed (`doc`, DOC_MIN to DOC_MAX: the PDF, its name and the name's length, all sealed together, stmt/photo.js), which makes it a PDF
   line: its words are FILE_WORDS, so every reader of words says "PDF", and every other rule of a photo line holds (never edited, its delete names
   its id back). Never on an album. */
export const FILE_WORDS = "PDF";
export const DOC_MIN = 8;
export const DOC_MAX = 10 * 1024 * 1024 + 2 + 4 * 120;
const docOk = (n) => Number.isInteger(n) && n >= DOC_MIN && n <= DOC_MAX;
/* CHAT STEP 5 (voice notes both ways, built on the card's recommended "Up to 2 minutes" while his pick is open): A VOICE LINE. A line may
   carry, beside its `pic`, its length in whole seconds (`aud`, 1 to AUD_MAX, which the Worker works out from the bytes sealed, stmt/photo.js), which
   makes it a voice line: its words are VOICE_WORDS, so every reader of words says "Voice note", and every other rule of a photo line holds (never
   edited, its delete names its id back). Never on an album, never beside a PDF's size. */
export const VOICE_WORDS = "Voice note";
export const AUD_MAX = 120;
const audOk = (n) => Number.isInteger(n) && n >= 1 && n <= AUD_MAX;
/* the photo, album, PDF or voice note a body names: null for none, { id }, { id, doc }, { id, aud } or { ids }, or the refusal (an id of another shape,
   both, a PDF's size or a voice note's length that is not one, both of those, or words or a quote beside it) */
const picOf = (body) => {
  if (!body || (body.pic === undefined && body.pics === undefined)) return null;
  if (body.pics !== undefined ? body.pic !== undefined || !picsOk(body.pics) : typeof body.pic !== "string" || !SLIP_ID_RE.test(body.pic)) return Object.assign(refusal("photoBad"), { status: 400 });
  if (body.doc !== undefined && (body.pics !== undefined || !docOk(body.doc))) return Object.assign(refusal("photoBad"), { status: 400 });
  if (body.aud !== undefined && (body.pics !== undefined || body.doc !== undefined || !audOk(body.aud))) return Object.assign(refusal("photoBad"), { status: 400 });
  if (cleanMsg(body.text, MSG_MAX) || (body.re != null && body.re !== "")) return Object.assign(refusal(body.aud !== undefined ? "voiceAlone" : body.doc !== undefined ? "fileAlone" : "photoAlone"), { status: 400 });
  return body.pics !== undefined ? { ids: body.pics.slice() } : body.doc !== undefined ? { id: body.pic, doc: body.doc } : body.aud !== undefined ? { id: body.pic, aud: body.aud } : { id: body.pic };
};
/* the words of a photo line, an album line, a PDF line or a voice line, and the fields it carries */
const picText = (p) => p.ids ? picsWords(p.ids.length) : p.doc ? FILE_WORDS : p.aud ? VOICE_WORDS : PIC_WORDS;
const picOn = (p) => !p ? {} : p.ids ? { pics: p.ids } : p.doc ? { pic: p.id, doc: p.doc } : p.aud ? { pic: p.id, aud: p.aud } : { pic: p.id };
/* ONE WHITELIST FOR A LINE a customer's page is handed, the order's and the thread's alike: a field the desk adds to a line
   later stays on the desk until it is named here, as CUSTOMER_FIELDS promises for the order */
export const lineView = (m) => {
  const v = { at: m && m.at, by: m && m.by, text: m && m.text };
  /* chat step 3: the id of the photo a line of theirs is, so their page draws its own copy while it holds one, and says Photo sent after */
  if (m && typeof m.pic === "string" && SLIP_ID_RE.test(m.pic)) v.pic = m.pic;
  if (m && picsOk(m.pics)) v.pics = m.pics.slice();   /* chat step 5: an album's ids, in their order */
  if (v.pic && docOk(m.doc)) v.doc = m.doc;   /* chat step 5: that the line is a PDF, and the bytes sealed */
  else if (v.pic && audOk(m.aud)) v.aud = m.aud;   /* chat step 5: or a voice note, and its length in seconds */
  if (m && m.re && typeof m.re === "object") v.re = m.re.gone === true ? { id: m.re.id, by: m.re.by, gone: true } : { id: m.re.id, by: m.re.by, text: m.re.text };
  /* chat step 2c: that a line was edited (the moment of its last edit), and the one reaction each side left on it */
  if (m && typeof m.edited === "string") v.edited = m.edited;
  /* Tell customers: that his line is an announcement, never its id */
  if (m && typeof m.ann === "string") v.ann = true;
  const rx = m && m.rx && typeof m.rx === "object" ? m.rx : null, r = {};
  if (rx) for (const side of ["customer", "desk"]) if (RX.includes(rx[side])) r[side] = rx[side];
  if (Object.keys(r).length) v.rx = r;
  return v;
};
/* their own lines, which is what the cap counts */
export const saidBy = (o, who) => ((o && o.msgs) || []).filter((m) => m && m.by === who).length;
/* CHAT STEP 2c (a 15 minute edit window, a deleted line vanishes). A SIDE MAY EDIT OR
   DELETE ITS OWN LINE for EDIT_MS after its moment, never the note typed with an order (the order was placed with it), and either side may leave
   ONE REACTION of RX on any line, one's own too, or take it back. The record stays whole: the first `say` keeps its words in the `ev` table and
   the edit or the cut is a later event beside it; only the fold and the view change. An edit carries its new words into every quote of the line;
   a cut takes the line out of the conversation, leaves each quote of it as gone (no words), and a line of theirs cut is kept as its moment in
   `cut` (the desk's, never in a view), so the caps count it and cannot be dodged by deleting. His reaction on their newest line, while it waits,
   is his No reply needed too (`quiet`). None of the three moves a mark, wakes or nudges: the sockets tell, and the other side redraws. */
export const EDIT_MS = 15 * 60 * 1000;
export const RX = [[0x1F44D], [0x2764, 0xFE0F], [0x1F602], [0x1F62E], [0x1F622], [0x1F64F]].map((c) => String.fromCodePoint(...c));
export const CUT_KEEP = 40;
const LINE_BAD = { error: "name the message by its id", code: "lineGone", status: 400 };
/* the line a side may still change: { i, m }, or the refusal */
export function lineOwn(doc, lid, by, at, placedAt) {
  if (typeof lid !== "string" || !LID_RE.test(lid)) return LINE_BAD;
  const msgs = (doc && doc.msgs) || [], i = lineAt(msgs, lid);
  if (i < 0) return Object.assign(refusal("lineGone"), { status: 409 });
  if (msgs[i].by !== by) return Object.assign(refusal("lineNotYours"), { status: 403 });
  if ((placedAt && msgs[i].at === placedAt) || !(Date.parse(at) - Date.parse(msgs[i].at) <= EDIT_MS))
    return Object.assign(refusal("lineLate", { n: EDIT_MS / 60000 }), { status: 409 });
  return { i, m: msgs[i] };
}
/* an edit, a delete or a reaction, by either side, on an order or on the thread: { ev }, { none } or the refusal. `act` is "edit", "del" or "react";
   the kinds are the order's (sayedit, saycut, react) or, with `t`, the thread's (tedit, tcut, treact) */
export function decideLine(doc, act, lid, body, by, at, t, placedAt) {
  const k = { edit: t ? "tedit" : "sayedit", del: t ? "tcut" : "saycut", react: t ? "treact" : "react" }[act];
  if (act === "react") {
    if (typeof lid !== "string" || !LID_RE.test(lid)) return LINE_BAD;
    const emoji = body && body.emoji, msgs = (doc && doc.msgs) || [], i = lineAt(msgs, lid);
    if (emoji !== "" && !RX.includes(emoji)) return Object.assign(refusal("rxBad"), { status: 400 });
    if (i < 0) return Object.assign(refusal("lineGone"), { status: 409 });
    if (String((msgs[i].rx && msgs[i].rx[by]) || "") === emoji) return { none: true };
    return { ev: { kind: k, at, by, line: lid, emoji } };
  }
  const own = lineOwn(doc, lid, by, at, placedAt);
  if (own.error) return own;
  /* chat step 3: a photo line's delete names its photo, so the picture goes with it; a photo line is never edited */
  if (act === "del") return { ev: Object.assign({ kind: k, at, by, line: lid }, typeof own.m.pic === "string" ? { pic: own.m.pic } : {}, Array.isArray(own.m.pics) ? { pics: own.m.pics.slice() } : {}) };
  if (own.m.pic !== undefined || own.m.pics !== undefined) return Object.assign(refusal("picEdit"), { status: 409 });
  /* an edit's words are text: any other kind is refused, never made a string (an array of words reads as none to the Desk's lock) */
  if (typeof (body && body.text) !== "string") return Object.assign(refusal("sayEmpty"), { status: 400 });
  const text = cleanMsg(body && body.text, MSG_MAX);
  if (!text) return Object.assign(refusal("sayEmpty"), { status: 400 });
  return text === own.m.text ? { none: true } : { ev: { kind: k, at, by, line: lid, text } };
}
/* the fold of the three, on a copy's msgs (an order or the thread); a line not there any more (a replay after a cut) changes nothing */
export function foldLine(doc, ev) {
  const msgs = doc.msgs || [], i = lineAt(msgs, ev.line);
  if (i < 0) return doc;
  const m = msgs[i];
  if (ev.kind === "sayedit" || ev.kind === "tedit") {
    doc.msgs = msgs.map((x, j) => j === i ? Object.assign({}, x, { text: ev.text, edited: ev.at })
      : x && x.re && x.re.id === ev.line && x.re.gone !== true ? Object.assign({}, x, { re: { id: x.re.id, by: x.re.by, text: quoteText(ev.text) } }) : x);
    /* their edit of a line he had let stand (his No reply needed, or his reaction) waits on him again: the words are new to him */
    if (ev.by === "customer" && doc.quiet && String(doc.quiet) >= String(m.at)) delete doc.quiet;
  } else if (ev.kind === "saycut" || ev.kind === "tcut") {
    doc.msgs = msgs.filter((x, j) => j !== i).map((x) => x && x.re && x.re.id === ev.line ? Object.assign({}, x, { re: { id: x.re.id, by: x.re.by, gone: true } }) : x);
    if (m.by === "customer") doc.cut = (doc.cut || []).concat([String(m.at)]).slice(-CUT_KEEP);
    /* Tell customers: his announcement deleted still counts for its day and its week (annRoom), so a delete never makes room for another */
    if (ev.kind === "tcut" && m.by === "desk" && typeof m.ann === "string") {
      const now = Date.parse(ev.at);
      doc.annCut = (doc.annCut || []).concat([String(m.at)]).filter((c) => !(now - Date.parse(c) >= ANN_KEEP_MS)).slice(-CUT_KEEP);
    }
  } else {
    const rx = Object.assign({}, m.rx || {});
    if (ev.emoji) rx[ev.by] = ev.emoji; else delete rx[ev.by];
    const c = Object.assign({}, m);
    if (Object.keys(rx).length) c.rx = rx; else delete c.rx;
    doc.msgs = msgs.map((x, j) => (j === i ? c : x));
    /* his reaction on their newest line, while it waits, answers it as No reply needed would */
    if (ev.by === "desk" && ev.emoji && i === msgs.length - 1 && m.by === "customer") doc.quiet = String(m.at).slice(0, 40);
  }
  return doc;
}
export const LINE_KINDS = ["sayedit", "saycut", "react", "tedit", "tcut", "treact"];

const isNum = (v) => typeof v === "number" && Number.isFinite(v);

const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
  .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/* ---- THE STORE (one store) -------------------------------------
 * Every order is in the one Durable Object, as appended events; there is no KV road and no switch for
 * one. THE BINDING IS THE STORE: a guard that words its own
 * refusal reads whether it is bound (`onBook`); every other move answers busy, and every read throws, without it.
 * The object is one name for the whole site, BOOK_NAME, so every request reaches the same one.
 *
 * WHERE THE ORDERS ARE (docs/plan-one-object.html). `ORDER_HOME` names it. "book" is the Desk's Book,
 * reached only through its door, the service ORDERS_DOOR (entrypoint OrdersDoor, src/door.js), by the very requests the site's own object takes;
 * any other value, "shadow" (the Desk copies this site's object into the Book each night and compares) or none at all, is this site's own
 * object, so a value that cannot be read leaves the orders where they are. Every order request goes through home(env); the dump alone names
 * the site's object by itself (siteObject), since the Desk's copy is taken from there and the door carries no dump. The suite
 * refuses the binding's name anywhere else, so removing the binding sends no road to a 503. A home that is not bound answers as an unbound
 * store always has: onBook is false, the refusals worded, every other move busy and every read thrown. */
export const BOOK_NAME = "site";
export const orderHome = (env) => (env && env.ORDER_HOME === "book" ? "book" : env && env.ORDER_HOME === "shadow" ? "shadow" : "site");
const siteObject = (env) => env.ORDERBOOK.get(env.ORDERBOOK.idFromName(BOOK_NAME));
export const home = (env) => (orderHome(env) === "book" ? env.ORDERS_DOOR : siteObject(env));
export const onBook = (env) => !!(env && (orderHome(env) === "book" ? env.ORDERS_DOOR : env.ORDERBOOK));
/* S13 13.3: a refusal carries its code and its slots on from the book to the route, and the route to the page */
const coded = (r, status) => Object.assign({ error: r.error, status }, r.code ? { code: r.code } : {}, r.vars ? { vars: r.vars } : {});
async function book(env, op, a) {
  const r = await home(env).fetch("https://orderbook/" + op, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(a || {}) });
  return r.json();
}
/* a move on the order book: its answer, or the book's refusal as the route's own */
async function bookMove(env, op, a) {
  let r;
  try { r = await book(env, op, a); }
  catch (e) { console.log("orders: the order book did not answer " + op + ": " + String((e && e.message) || e)); return Object.assign(refusal("busy"), { status: 503 }); }
  if (!r || !r.ok) return r && r.error ? coded(r, r.status || 503) : Object.assign(refusal("busy"), { status: 503 });
  return r;
}
/* THE ADMIN CODE THAT ACTED. The Desk names it beside its key on his line, his move and his
   answer on a claim made from Salt Admin (DESK_BY in stmt/admins.js); it rides to the order book beside the body, never in it, so a retry's request is the same, and
   is filed on the move's event alone as `admin`: never on the order, the thread or anything their page is handed. Anything not shaped as an admin
   code is filed as nothing, as is a move the Desk makes by itself. */
const actedBy = (v) => { const c = codeOf(v); return c ? { admin: c } : {}; };
export const fixtureThreadMove = (env, a) => bookMove(env, "fixture-thread", a);
export const fixtureAccountMove = (env, a) => bookMove(env, "fixture-account", a);
/* the test surface's Reset: a test account's two fixture rows dropped, or the fresh one's started empty (stmt/orderbook.js) */
export const fixtureReset = (env, a) => bookMove(env, "fixture-reset", a);
/** Whether Salt Admin's move under `rid` is on this order already, and the request it was made with. */
export const deskSeen = (env, u, id, rid) => onBook(env) ? bookMove(env, "deskseen", { u, id, rid })
  : Promise.resolve({ ok: false, error: "A move with a request id needs the order book.", status: 503 });
/* THE DESK TELLS AN OPEN SALT ADMIN THAT A ROW WAS DRAFTED. A drafted row was told to Salt Desk's pages
   alone (the Book's live object), so Salt Admin's To approve waited for its poll. The order book sends the kind to the owner's sockets only, a
   kind and nothing else; with no order book bound nobody is told. Salt Admin re-reads Needs you on any kind it hears. */
export const OWNER_TELL_KINDS = ["approve"];
export async function ownerTell(env, k) {
  if (!OWNER_TELL_KINDS.includes(k)) return { ok: false, error: "an unknown kind", status: 400 };
  if (!onBook(env)) return { ok: true, told: false };
  try { const r = await book(env, "otell", { k }); return { ok: true, told: !!(r && r.ok) }; } catch (e) { return { ok: true, told: false }; }
}

/* the session is dropped when a reader logs out, rather than left to expire. The page used
   to forget its token and the record sat in the store for the rest of its fifteen minutes. */
export async function dropSession(env, token) {
  if (!token || !env.STMT) return false;
  await env.STMT.delete(await sessKey(token));
  return true;
}

/** A fresh session for `u`: the token is the only thing the page holds after the password. Minted on its own, an open can
 *  name the session in what it writes beside it. */
export const newSessionToken = () => b64url(crypto.getRandomValues(new Uint8Array(24)));
export async function mintSession(env, u, how, tok = newSessionToken()) {
  await env.STMT.put(await sessKey(tok), JSON.stringify({ u, how, at: new Date().toISOString(), live: await idOf(await liveProof(tok)) }), { expirationTtl: SESSION_TTL });
  return tok;
}

/** The username a session token names, or "". One read for the header (sessionUser) and for the socket's subprotocol (Speed Wave 2 L2). */
export async function sessionOfToken(env, token) {
  const tok = String(token || "");
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(tok)) return "";
  const s = await env.STMT.get(await sessKey(tok), "json");
  return (s && typeof s.u === "string") ? s.u : "";
}
/** The username a request's session names, or "". */
export async function sessionUser(request, env) {
  return sessionOfToken(env, sessionToken(request));
}
/** The username the live socket's own word names, or "". A socket's one header for a proof is its subprotocol, which Cloudflare's logs keep in clear, so the page
 *  sends no token there: the token's hash, which finds the session, and a second hash only its holder can make, whose own hash the session keeps. Read out of a
 *  log the word opens a socket while its session lives, fifteen minutes, and a socket says what kind of thing moved and nothing else, for fifteen more at most, as
 *  every socket always could; read out of the store it opens nothing. */
export const SOCKET_WORD = /^s[.]([0-9a-f]{64})[.]([0-9a-f]{64})$/;
export async function sessionOfSocket(env, word) {
  const m = SOCKET_WORD.exec(String(word || ""));
  if (!m) return "";
  const s = await env.STMT.get("sess:" + m[1], "json");
  return s && typeof s.u === "string" && typeof s.live === "string" && s.live === await idOf(m[2]) ? s.u : "";
}

/* SPEED WAVE 2 L2, THE LIVE SOCKET'S TWO ROADS INTO THE BOOK. The Worker has proved who is asking (a session at the
   handshake, or the owner past Access) and builds the object's address itself, so nothing in the page's own address reaches `as` or `u`.
   The upgrade is forwarded with its own headers, which carry the upgrade. */
export function liveConnect(env, request, as, u) {
  /* M4: through the door the upgrade lands on the Book's live-site (D5), by the same address */
  return home(env).fetch(new Request("https://orderbook/live?as=" + as + (u ? "&u=" + encodeURIComponent(u) : ""), request));
}
/** A Log out or Sign out everywhere closes the account's sockets. Never throws: the sign-out has happened either way. */
export async function liveDrop(env, u) {
  if (!u || !onBook(env)) return false;
  try { const r = await book(env, "unlive", { u }); return !!(r && r.ok); }
  catch (e) { console.log("orders: the live sockets were not closed: " + String((e && e.message) || e)); return false; }
}

/* every order on the site, newest first */
async function everyOrder(env) {
  return (await book(env, "orders", {})).orders || [];
}

/* WAVE 1, ITEM 1: TURNED-AWAY DEMAND, READ FROM THE BOOK. Nothing new is written for it:
   a Decline or a Cancel is already kept for good with its history. The Desk asks for the orders turned away and the pre-orders since a day, each
   cut here to what it counts, so his words on the order (its note, its messages), its place, its pin and its rail never leave the site.
   A test account, an imported order and anything a test fixture holds are left out. */
const WHY_SAID = { "We cannot deliver there.": "place", "Our prices have changed.": "price", "We do not have enough in hand this week.": "stock" };
/** The reason's key of one history line: its own key; before it, the three fixed sentences by exact match, a lapsed price,
 *  any other words as his own, and no words as none. */
export function turnWhy(h) {
  if (!h || typeof h !== "object") return "none";
  if (WHY_KEYS.includes(h.why)) return h.why;
  const n = typeof h.note === "string" ? h.note.trim() : "";
  if (!n) return "none";
  if (Object.hasOwn(WHY_SAID, n)) return WHY_SAID[n];
  if (/^price /.test(n)) return "price";
  return "own";
}
/** One order as the turned-away reading carries it, or null when it is neither turned away nor a pre-order. */
export function turnedCut(o) {
  if (!o || typeof o !== "object" || isTest(o.u) || o.imported === true) return null;
  const hist = Array.isArray(o.history) ? o.history : [];
  const closed = o.status === "declined" || o.status === "cancelled";
  if (!closed && o.pre !== true) return null;
  /* the turn is the first line of the last run of the order's own status: a later bookkeeping line on a closed order never moves it */
  let t = null;
  if (closed) { const lines = hist.filter((h) => h && !h.inner && typeof h.status === "string");
    for (let i = lines.length - 1; i >= 0 && lines[i].status === o.status; i--) t = lines[i]; }
  /* goods once handed over and taken back, or cancelled by a fix, were sold, not turned away */
  const once = hist.some((h) => h && (h.fix === true || typeof h.note === "string" && / unit taken back$/.test(h.note)));
  return { u: String(o.u || ""), id: String(o.id || ""), product: String(o.product || ""), qty: +o.qty || 0, total: +o.total || 0,
    at: String(o.at || ""), status: String(o.status || ""), moved: +o.moved || 0, movedOn: o.movedOn || null, pre: o.pre === true,
    replacement: !!o.replacement, once,
    turn: t ? { at: String(t.at || ""), by: t.by === "customer" ? "customer" : "desk", why: turnWhy(t), book: t.book === true,
      lapse: typeof t.note === "string" && /^price /.test(t.note.trim()) } : null };
}
/** Every order turned away or placed as a pre-order since a day (YYYY-MM-DD), newest first. */
export async function turnedOrders(env, since) {
  const from = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(String(since || "")) ? String(since) : "";
  /* a closed order counts from the day it was turned away, an open pre-order from the day it was placed */
  return (await everyOrder(env)).map(turnedCut).filter((c) => c && (!from || String((c.turn && c.turn.at) || c.at) >= from));
}

/** The customer's own orders, newest first. */
export const ordersOf = async (env, u) => (await book(env, "orders", { u })).orders || [];

/* THE BOOK'S WHOLE DUMP, for the Desk's hourly copy sealed to its key. The one place under stmt/ that names
   the op, called only by the keyed relay (POST /desk/orders/dump); the object's answer is handed back as it came, unread. */
export function orderDump(env) {
  /* M4: always this site's own object, whatever ORDER_HOME says; the door carries no dump (D4) */
  return siteObject(env).fetch("https://orderbook/dump", { method: "POST" });
}
/* THE PARITY READ of this site's own object, which the Desk compares each night with its copy in the Book: digests,
   sizes and counts, never a row. Called only by the keyed relay (POST /desk/orders/parity); as the dump, always this site's own object, whatever
   ORDER_HOME says, and handed back unread. */
export function orderParity(env) {
  return siteObject(env).fetch("https://orderbook/parity", { method: "POST" });
}

/* ONE OBJECT M4: THE DOOR ASKED TO ANSWER FROM THE BOOK, whatever ORDER_HOME says, so the road is known to stand before any order takes it:
   Salt Admin's owner-only GET /all/maker/orders-door and the hourly cron (its line in the Worker's log) ask it. It makes no table and moves
   nothing; the answer is the Book's own word that it is the Book. Never throws, and never waits past `limit` (a stuck Book is an answer
   too): {ok, from, status, ms}, or {ok: false, error, ms}. */
export const DOOR_PING_MS = 5000;
export async function doorPing(env, limit = DOOR_PING_MS) {
  const t0 = Date.now(), door = env && env.ORDERS_DOOR;
  if (!door || typeof door.fetch !== "function") return { ok: false, error: "no door is bound", ms: 0 };
  let timer = null;
  try {
    const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error("the door did not answer within " + limit + " ms")), limit); });
    const r = await Promise.race([door.fetch("https://orderbook/ping", { method: "POST" }), late]);
    let b = null;
    try { b = await r.json(); } catch (e) { b = null; }
    const ms = Date.now() - t0;
    if (b && b.ok === true && b.from === "book") return { ok: true, from: "book", status: r.status, ms };
    return { ok: false, error: String((b && b.error) || "the door answered " + r.status).slice(0, 200), status: r.status, ms };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e).slice(0, 200), ms: Date.now() - t0 };
  } finally {
    clearTimeout(timer);
  }
}

/* WHAT A CUSTOMER'S OWN PAGE IS HANDED. The record also carries the desk's
   bookkeeping: `ledgerKey`, which names a roster code when this file says nothing here says which
   account a username is, `queued` and `sync`. Their order list and every answer to a move of theirs
   carry this view instead. A WHITELIST, so a field the desk adds later stays on the desk until it is
   named here; and a desk mark, which changes none of these, no longer redraws their page.
   F10: `rating` is theirs and travels; `rateAsk`, the moment they were asked, is the desk's and does not. */
export const CUSTOMER_FIELDS = ["id", "u", "at", "status", "product", "qty", "unit", "mode", "place", "forFriend", "prepay", "sheet", "week",
  "total", "asked", "delivery", "paid", "payments", "claimed", "moved", "movedOn", "method", "account", "history", "msgs", "closed", "rowOn", "rating", "wantBy", "replacement", "replaces", "pool",
  "slot", "slotSpan", "point", "rwd", "credit", "changed", "winOffer", "seen"];   /* seen: how far each side has read, two moments */   /* winOffer: a later window he asks their yes for */   /* changed: the newest change of his and what the order was before it */   /* credit: their refunds spent on this order at his Accept, paid already */   /* rwd: "cross" or "given", one word, never a figure */
/* WHERE AN ORDER WAITS. The point's code travels (Details reads "Collected at Point A2"
   after); its place, the snapshot taken at Ready (pointAt), only while the order waits at it: Ready, to collect, with goods still to
   hand over. A fix undo or an amendment can set Ready on an order owing only money, and a customer who owes money is not waiting there. */
export const atPoint = (o) => !!o && o.status === "ready" && o.mode === "collect" && owedUnits(o) > 0.004
  && !!o.pointAt && Number.isFinite(o.pointAt.lat) && Number.isFinite(o.pointAt.lng);
/* and the Desk never reads a point's place: every road that hands it the raw order (stmt/worker.js) hands it this */
export const deskOrderView = (o) => {
  if (!o || typeof o !== "object" || o.pointAt === undefined) return o;
  const c = Object.assign({}, o); delete c.pointAt; return c;
};
/* the place a move carries, resolved before it reached the book from his list (or the test accounts'), or none */
const pointAtOf = (b) => b && b.pointAt && typeof b.pointAt === "object" && Number.isFinite(b.pointAt.lat) && Number.isFinite(b.pointAt.lng)
  ? { lat: +b.pointAt.lat, lng: +b.pointAt.lng } : null;
export const customerView = (o) => {
  const v = {};
  for (const k of CUSTOMER_FIELDS) if (o && o[k] !== undefined) v[k] = o[k];
  if (Array.isArray(v.msgs)) v.msgs = v.msgs.map(lineView);   /* chat step 2a: each line through its own whitelist */
  if (atPoint(o)) v.pointAt = { lat: o.pointAt.lat, lng: o.pointAt.lng };
  /* S6 fix: the day its row is on the book as, read off the key, so the page can tell which part of To pay now is this
     order's and never asks for its money twice. The key itself names a roster code and never travels. */
  const day = o && typeof o.ledgerKey === "string" ? o.ledgerKey.split("|")[1] : "";
  if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(day || "")) v.rowOn = day;
  /* S6: a claim's `queued` names the desk's entry for it, which is the desk's bookkeeping */
  /* a line in the book's own words (`inner`: a write-off, the book's figures, an order opened again) is the desk's alone */
  if (Array.isArray(v.history)) v.history = v.history.filter((h) => !(h && h.inner));
  /* a reason's key is the Desk's count; their page reads his words (note), never the key. A pre-order's
     stamp (pre) is left off by the whitelist above, so no customer reads a stock state off their own order */
  if (Array.isArray(v.history)) v.history = v.history.map((h) => { if (!h || h.why === undefined && h.fix === undefined) return h; const c = Object.assign({}, h); delete c.why; delete c.fix; return c; });
  if (Array.isArray(v.payments)) v.payments = v.payments.map((p) => { if (!p || !p.queued) return p; const c = Object.assign({}, p); delete c.queued; return c; });
  /* a negotiation, through its own whitelist (priceView) */
  if (o && o.price) v.price = priceView(o.price);
  /* that the exact spot is shared, never its id: the id names a sealed record they have no road to */
  if (o && o.pin) v.pinned = true;
  /* an older sale entered by the Desk is never asked how it was; the flag says so and names nothing else */
  if (o && o.imported === true) v.norate = true;
  return v;
};

/** Every order still open, or all of them with `all`, across every customer: the desk's read. */
/* AN ORDER WAITING FOR AN ANSWER IS STILL THE OWNER'S TO LOOK AT. The owner's card lists the OPEN orders, and
   a customer may write on any order at any stage, so without this a question asked about a closed one
   would reach a record nothing on the desk draws. The test is the thread's LAST line: theirs,
   and it is waiting; the owner's, and it is not. Answering is what takes a closed order off the card again. */
/* S11 11.6: and a line he marked as needing no reply is answered: `quiet` holds the moment of the last line
   of theirs he let stand, so a later one of theirs waits again. It is the desk's, never on the customer's page. */
export const awaitingAnswer = (o) => {
  const m = (o && o.msgs) || [], l = m[m.length - 1];
  return !!(l && l.by === "customer" && !(o.quiet && String(o.quiet) >= String(l.at)));
};
export async function allOrders(env, all) {
  const list = await everyOrder(env);
  /* S6 fix: and one a claim waits on, which money he recorded another way may have completed: it is his to answer */
  /* F10: and one rated in the last RATE_UNTIL days, which his nudge has just told him of: a rating he is woken for and
     cannot find is a feature he reads as missing */
  const since = new Date(Date.now() - RATE_UNTIL * 86400000).toISOString();
  return all ? list : list.filter((o) => OPEN_STATES.includes(o.status) || awaitingAnswer(o) || claimWaits(o) || ratedSince(o, since));
}

/* ---- A CLAIM IS NOT A PAYMENT --------------------------
 * "I have sent it" is the customer's word and STAYS their word until his Received: an entry on the order's
 * payments[] with `claim: "waiting"`, summed as `claimed`, and never added to `paid`. His verdict answers ONE
 * claim, named by its moment: received adds it to paid, not found takes it off claimed, and the entry keeps
 * the answer ("received", "notfound"). Each claim is queued for the ledger as its own Fulfilment, flagged as
 * a claim for his check, and `queued` on the entry names that entry: so the ledger hears of the money once,
 * by that entry, whether he answers before it is queued or after. */
export const VERDICTS = ["received", "notfound"];
/* F13: a claim may carry one slip, named by the id the Worker filed its ciphertext under; anything else is no slip */
export const slipOf = (x) => (x && typeof x.slip === "string" && SLIP_ID_RE.test(x.slip) ? { slip: x.slip } : {});
export const claimedOf = (o) => +(((o && o.payments) || []).filter((p) => p && p.claim === "waiting")
  .reduce((n, p) => n + (+p.amount || 0), 0)).toFixed(2);
/** Each claim the ledger has not been told of: waiting for his check, or received; never one not found. */
export const claimsToQueue = (o) => ((o && o.payments) || []).filter((p) => p && (p.claim === "waiting" || (p.claim === "received" && !p.covered)) && !p.queued);
/** Money he confirmed that the ledger has not been told of, less a received claim, which its own entry tells. */
export const paidUntold = (o) => +((+o.paid || 0) - (+((o.queued || {}).paid) || 0)
  - claimsToQueue(o).filter((p) => p.claim === "received").reduce((n, p) => n + (+p.amount || 0), 0)).toFixed(2);

/* ---- WHAT THE LEDGER HAS NOT BEEN TOLD -----------------------------------------------
 * The desk queues an entry per stage and writes back what it queued. This is the difference, read
 * off the record alone, and it is the ONE place that decides a stage is owed, so the desk's every
 * road reads the same list and a step cannot be queued twice by two of them.
 *   ack     the pending row: the order is agreed and no row exists yet
 *   claim   each claim not yet queued, as a Fulfilment of its own for the owner's check
 *   pay     never listed: money reaches the ledger only by the owner's Received (the claim's own entry) or
 *           Cash received, each checked by rowRoom at the tap, so a reconcile pay job could only book a second time what a tap had
 *           booked (paidUntold stays, as the tell's figure and the one rule of what a received claim has told)
 *   move    the goods handed over, as a RUNNING TOTAL, because a Correction states rather than adds
 *   close   the row restated at what was handed over, which states the goods moved as well
 *   cancel  the row withdrawn, and only where a row was made
 * A state that never reached `acknowledged` owes nothing: there is no row to amend. */
export function orderWork(o) {
  const q = (o && o.queued) || {}, jobs = [];
  if (!o) return jobs;
  /* nothing was ever told, and the order ended before it was agreed: there is nothing to undo */
  if (!q.ack && !ROWED.includes(o.status)) return jobs;
  if (!q.ack) jobs.push("ack");
  if (claimsToQueue(o).length) jobs.push("claim");
  /* no "pay" job. Money he confirmed is booked by his own tap (Received, Cash received), which reads rowRoom; a stored order whose
     paid runs ahead of what was told is no stage owed, and his Received on a claim of theirs stays the road. */
  /* S11 11.9: a close restates what was handed over with the size, so it is the one entry owed for both */
  const closing = !!(o.closed && !q.close);
  if (Math.abs(+(o.moved || 0) - +(q.moved || 0)) > 0.0004 && !closing) jobs.push("move");
  if (closing) jobs.push("close");
  /* the money goes first, so the fold has a payment to refund when it reads the cancellation */
  if (["cancelled", "declined"].includes(o.status) && !q.cancel) jobs.push("cancel");
  return jobs;
}

/* ---- WHO IS CHASED, AND WHEN ------------------
 * An advance is the book's own word for goods out ahead of the money, so that is the test, READ AS
 * THE ENGINE READS IT: the share of the goods handed over above the share of what is
 * owed that is paid (engine/position.mjs, txStat's Open · Advance). So only GOODS RECEIVED are chased:
 * a customer who has paid for the 2 of 5 units they hold is not asked about the 3 still to come, and
 * one who has been handed nothing is not chased at all.
 *
 * EVERY HOUR FROM 08:00 TO 22:00, the owner's choice, from THE DAY AFTER the goods
 * moved, PAUSED while a claim of theirs waits, and STOPPED when what they received is paid, which is
 * the same test going false (the owner's cash, recorded on the desk, comes back through the return leg). The wait
 * and the hours keep a customer paying cash at the counter from being asked within minutes or through the night. The cap is
 * one wake a slot per CUSTOMER, not per order, and its words are its own ("A payment is due").
 */
export const aheadOnGoods = (o) => {
  const owed = +o.total + (+o.delivery || 0), paidF = owed > 0 ? ((+o.paid || 0) + (+o.credit || 0)) / owed : 0;
  const movedF = +o.qty > 0 ? (+o.moved || 0) / +o.qty : 0;
  return movedF > paidF + 1e-9 && dueOf(o) > 0.004;
};
export const isAdvance = (o) => !!o && ROWED.includes(o.status) && !o.writtenOff && aheadOnGoods(o);   /* a write-off is never chased (approachable) */
/** An hour in whole hours since the epoch: the same hour twice is the same bucket, and no clock is read twice. */
export const hourOf = (at) => Math.floor(new Date(at).getTime() / 3600000);
/* The hours, Kuala Lumpur's (UTC+8, no summer time). The cron stays hourly and this decides: a slot is its hour's
   bucket, or null for every other hour. V5: every hour from 08:00 to 22:00, in
   place of D5's two. */
export const CHASE_HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];
const klHour = (at) => new Date(new Date(at).getTime() + 8 * 3600000).getUTCHours();
export const chaseSlot = (at) => {
  const t = new Date(at).getTime();
  return CHASE_HOURS.includes(klHour(t)) ? hourOf(t) : null;
};
/* TAPERED: hourly on days 1 to 3 after the handover, the days before each stage
   of the Counter's close, then three a day. The day is counted from the oldest handover among the customer's unpaid
   orders (movedOn, a Kuala Lumpur date), the handover being day 0 as the provisioning ladder counts it. */
export const CHASE_HOURLY_DAYS = 3;
export const CHASE_LATE_HOURS = [10, 14, 18];
export const chaseDay = (orders, at) => {
  const first = orders.map((o) => o.movedOn).filter(Boolean).sort()[0];
  return first ? Math.round((Date.parse(klDay(at)) - Date.parse(first)) / 864e5) : null;
};
export const chaseDue = (orders, at) => {
  const d = chaseDay(orders, at);
  return d !== null && (d <= CHASE_HOURLY_DAYS || CHASE_LATE_HOURS.includes(klHour(at)));
};
/* A DAY'S GRACE: chased from the day after the last handover (movedOn, a Kuala Lumpur date), never the
   day the goods moved; an order that carries no such day is not chased. */
export const graceOver = (o, at) => !!o.movedOn && o.movedOn < klDay(at);
/* PAUSED WHILE A CLAIM WAITS: a figure they say they sent that he has not answered (S6 6.5). His Received or
   Not found answers it, and the chase runs again only if something is still owed. */
export const claimWaits = (o) => claimedOf(o) > 0.004;

/** Every customer owed a chase at this moment, with the orders that make it, newest order first. */
export async function toChase(env, at = new Date()) {
  const by = new Map();
  /* S6 6.6: and a claim against the account, which may be this very money, pauses every order of theirs */
  const sent = new Set((await allClaims(env)).map((c) => c.u));
  for (const o of await everyOrder(env)) {
    if (!isAdvance(o) || !graceOver(o, at) || claimWaits(o) || sent.has(o.u)) continue;
    if (!by.has(o.u)) by.set(o.u, []);
    by.get(o.u).push(o);
  }
  return [...by.entries()].map(([u, orders]) => ({ u, orders }));
}

/* THE CHASE MARK (S10): the slot a customer was last woken in, its hour bucket (chaseSlot). It lives in the order book
   beside the orders it follows, chased:<username> in its meta. True when this slot's wake is still to be sent, and the
   mark is then already written. */
export async function markChased(env, u, hour) {
  return !!(await book(env, "chase", { u, hour })).fresh;
}

/* ---- HOW WAS YOUR ORDER? ----------------------------------------------------------
 * One rating an order, one to five stars and nothing else (a word goes on the thread). It is ASKED ONCE, at the first
 * chase slot two days after the last handover (movedOn), of an order whose goods are all handed over; the ask is written
 * on the order as its own event (`rateAsk`, the desk's, never on their page), so a tick firing twice asks once. It is
 * asked only while the handover is under RATE_UNTIL days old, so an order from before this existed is never asked about.
 * A phone with no push meets the same ask as a card on Home. IT PRICES NOTHING: no entry, row or note reads it. */
export const RATE_AFTER = 2;
export const RATE_UNTIL = 14;
const daysBefore = (day, n) => new Date(Date.parse(day + "T00:00:00Z") - n * 86400000).toISOString().slice(0, 10);
/** rated at or after this moment */
export const ratedSince = (o, since) => !!(o && o.rating && String(o.rating.at || "") >= since);
/** every unit handed over, on an order still standing */
export const handedAll = (o) => !!o && (+o.moved || 0) > 0 && owedUnits(o) <= 0.004 && !["declined", "cancelled"].includes(o.status);
/** still to be rated and never asked: what the ask's own event checks, with no clock */
export const rateAskable = (o) => handedAll(o) && !o.rating && !o.rateAsk;
/** askable at this moment: two days after the handover, and not yet RATE_UNTIL days */
export const rateDue = (o, at) => {
  if (!rateAskable(o) || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(String(o.movedOn || ""))) return false;
  const today = klDay(at);
  /* plan version 4 (Fable's review): a sale he dated back is asked from the day it was placed, never at once */
  const day = o.on && o.at && klDay(o.at) > o.movedOn ? klDay(o.at) : o.movedOn;
  return day <= daysBefore(today, RATE_AFTER) && day > daysBefore(today, RATE_UNTIL);
};
/** Every customer with an order to ask about at this moment, newest order first. */
export async function toRate(env, at = new Date()) {
  const by = new Map();
  for (const o of await everyOrder(env)) {
    if (!rateDue(o, at)) continue;
    if (!by.has(o.u)) by.set(o.u, []);
    by.get(o.u).push(o);
  }
  return [...by.entries()].map(([u, orders]) => ({ u, orders }));
}
/** The ask written on the order, once: true when this call wrote it. */
export async function markRateAsk(env, u, id) {
  const r = await book(env, "rateask", { u, id });
  return !!(r && r.ok && r.fresh);
}

/** Every order with a stage the ledger has not been told about, each carrying what it owes. */
export async function ordersOwing(env) {
  /* S6 6.5: and what to tell of the money, read here by the one rule, so the desk never works it out twice */
  return (await everyOrder(env)).map((o) => Object.assign({ work: orderWork(o), tell: { pay: paidUntold(o),
    claims: claimsToQueue(o).map((p) => ({ at: p.at, amount: p.amount, method: p.method || null, account: p.account || null })) } }, o))
    .filter((o) => o.work.length > 0);
}

/** What the customer sent, checked field by field. Returns { order } or { error }. */
/* FUTURE-DATED ORDERS: a customer may say the day they want it by, tomorrow to WANT_DAYS days on in Kuala
   Lumpur, or leave it for as soon as it can come. It is a day they asked for and nothing more: the row is dated at the
   acknowledgement as ever, and the term and the chase count from the handover, so nothing that prices or chases reads it. */
export const WANT_DAYS = 60;
export function wantByFault(v, at) {
  if (v === undefined || v === null || v === "") return "";
  if (typeof v !== "string" || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(v) || klDay(v + "T04:00:00Z") !== v) return "wantBy";
  const today = klDay(at || new Date().toISOString());
  const last = klDay(new Date(Date.parse(today + "T04:00:00Z") + WANT_DAYS * 864e5).toISOString());
  return v > today && v <= last ? "" : "wantBy";
}
/* ---- ANY QUANTITY, AND NEGOTIATE ------------------------------------------------------
 * A customer may order any quantity on their book's grid, {min, step, max}, which the publish writes in the clear beside the
 * list's stamp (tools/pricelist.mjs priceSteps): the page reads the price off the sealed grid and this checks only that the
 * size is a point of it, the stamp being what holds the total to the list. Over the max the only way in is Negotiate.
 * NEGOTIATE is an order placed with `ask`: a size and, if they want, a figure of their own (a number, nothing else), and the
 * order waits in `price` for his offer, which they take or decline. AN OPEN OFFER FREEZES THE ORDER: nothing amends or
 * cancels it, by either side, until it is taken, declined, withdrawn or past its `until`, read at the moment of each move and
 * by no clock elsewhere. The customer reads `price` through priceView alone. */
export const ASK_OPEN_MAX = 2;
export const OFFER_HOURS = 48;
export const stepsOk = (g) => !!g && isNum(g.min) && isNum(g.step) && isNum(g.max) && g.min > 0 && g.step > 0 && g.max >= g.min;
/** Whether a size is a point of the grid: from min to max, a whole number of steps from min. THE ORDER STEP IS THE GRID'S STEP: salt a quarter, oil ten, candy and rice one. `past` lifts the max alone, for a Negotiate ask, whose size is
 *  still a whole number of steps from min and never under it. */
export const onStep = (q, g, past = false) => {
  if (!stepsOk(g) || !isNum(q)) return false;
  const k = (q - g.min) / g.step;
  return q >= g.min - 1e-9 && (past || q <= g.max + 1e-9) && Math.abs(k - Math.round(k)) < 1e-6 && sizeAllowed(q, g);
};
/** A grid with `multiples` (no book uses it) takes a size only if it is a whole number of one of them. */
export const sizeAllowed = (q, g) => {
  /* `only` (salt: halves to 5, then 6.25 and 12.5) is the sizes orderable up to the max; past it Negotiate takes any step */
  if (Array.isArray(g.only) && g.only.length && q <= g.max + 1e-9 && !g.only.some((x) => isNum(x) && Math.abs(x - q) < 1e-6)) return false;
  return !Array.isArray(g.multiples) || !g.multiples.length || g.multiples.some((m) => isNum(m) && m > 0 && Math.abs(q / m - Math.round(q / m)) < 1e-6);
};
/** An offer of his still open at `at`: offered, and `at` not past its `until`. */
/* a later window waits on their answer (winOffer), and still stands: the order a delivery at the window it
   was asked from, with goods to come. An earlier window is one before theirs, or on or before the day they wanted; where they asked for none (as
   soon as possible) every window is later */
export const winOpen = (o) => !!(o && o.winOffer && o.winOffer.state === "offered" && PAYABLE.includes(o.status));
export const winStands = (o) => !!o && o.mode === "deliver" && owedUnits(o) > 0.004 && !!o.winOffer && (o.winOffer.was || null) === (o.slot || null);
export const winEarlier = (o, slot) => (o.slot ? slot < o.slot : o.wantBy ? slot.slice(0, 10) <= o.wantBy : false);
export const offerOpen = (o, at) => !!(o && o.price && o.price.state === "offered" && o.price.offer
  && String(at || new Date().toISOString()) <= String(o.price.offer.until));
/** An ask still waiting on his answer or on theirs: asked, or offered and open. */
export const askOpen = (o, at) => !!(o && o.price && o.price.from !== "accept" && OPEN_STATES.includes(o.status) && (o.price.state === "asked" || offerOpen(o, at)));
/** What the customer reads of a negotiation, his whitelist: {state, id, total, delivery: null, until}, delivery being set at the
 *  acknowledgement as ever. Never a floor, a cost, a margin, a digest, a drift or anything else of the desk's. */
export const priceView = (p) => {
  if (!p || typeof p !== "object") return null;
  const v = { state: ["asked", "offered", "taken", "passed", "withdrawn"].includes(p.state) ? p.state : "asked" };
  /* and its id, which their Yes or No thanks names back, so an answer reaches only the offer they were shown */
  if (p.offer && ["offered", "taken", "passed"].includes(p.state)) Object.assign(v, { id: p.offer.id, total: p.offer.total,
    delivery: p.offer.termsChanged === true && typeof p.offer.delivery === "number" ? p.offer.delivery : null, until: p.offer.until },
    p.offer.termsChanged === true && typeof p.offer.qty === "number" ? { qty: p.offer.qty } : {},
    p.offer.termsChanged === true && typeof p.offer.mode === "string" ? { mode: p.offer.mode } : {},
    p.offer.termsChanged === true && p.offer.slot ? { slot: p.offer.slot, slotSpan: p.offer.slotSpan || null } : {});
  /* version 2: his Accept for their yes, the whole order as he would agree it: goods, delivery and the window with its span */
  if (p.from === "accept") Object.assign(v, { from: "accept" }, p.offer && ["offered", "taken", "passed"].includes(p.state)
    ? { delivery: p.offer.delivery, slot: p.offer.slot || null, slotSpan: p.offer.slotSpan || null } : {});
  return v;
};
/* a product goes by a word of small letters, and never by one that every object there is has a thing under (`constructor`), which would be read as a product */
const productWord = (s) => /^[a-z]{1,20}$/.test(s) && !(s in {});
export function checkPlacement(body, open, at, poolOk = false, steps = null, hours = null, mine = []) {
  if (!body || typeof body !== "object") return { error: "expected an order" };
  const product = String(body.product || "").trim();
  if (!productWord(product)) return { error: "the product is not one the list carries" };
  const qty = body.qty;
  if (!isNum(qty) || qty <= 0 || qty > 1000) return { error: "the size has to be a number above zero" };
  const ask = body.ask === true;
  /* a size off the book's step, or over its max, is not a size the list quotes; over the max, Negotiate alone */
  const g = steps && steps[product], past = stepsOk(g) && qty > g.max + 1e-9;
  if (past && !ask) return refusal("overMax", { n: g.max });
  if (stepsOk(g) && !onStep(qty, g, past)) return Array.isArray(g.multiples) && g.multiples.length ? refusal("offMult", { l: g.multiples.join(" or ") }) : Array.isArray(g.only) && g.only.length && qty <= g.max + 1e-9 ? refusal("offOnly", {}) : refusal("offStep", { s: g.step, n: g.min });
  const mode = String(body.mode || "");
  if (!MODES.includes(mode)) return { error: "collected or delivered, one or the other" };
  const total = past ? 0 : body.total, unit = past ? 0 : body.unit;
  if (past && ((body.total !== undefined && body.total !== 0) || (body.unit !== undefined && body.unit !== 0))) return { error: "a size over the list is asked for, never quoted" };
  if (!past && (!isNum(total) || !(total > 0) || total > 1000000)) return { error: "the total is not a figure the list quoted" };   /* 0 was accepted */
  if (!isNum(unit) || unit < 0) return { error: "the unit rate is not a figure the list quoted" };
  /* Negotiate: a figure of their own is a number and nothing else; one order a negotiation, never a sheet's line, never a
     group order's, and never a friend's order, which books to a bucket that is not its own person */
  if (ask && body.propose !== undefined && body.propose !== null && (!isNum(body.propose) || !(body.propose > 0) || body.propose > 1000000)) return refusal("askFigure");
  if (ask && body.forFriend === true) return refusal("askFriend");
  if (ask && (body.sheet || body.pool !== undefined)) return refusal("askSheet");
  const week = clip(body.week || "", 40);
  /* a delivery says roughly where it is going. One line, no punctuation a street needs, and
     never a figure of its own: it tells him which way to drive and nothing else. */
  const place = clip(String(body.place || "").replace(/\s+/g, " ").trim(), 60);
  /* AND THE EXACT SPOT, if they share it: sealed on their phone (stmt/pin.js), here only its id, which the
     Worker set when it took the sealed pin off the body. A delivery with a pin needs no area words; one without, as ever */
  const pin = typeof body.pin === "string" && SLIP_ID_RE.test(body.pin) ? body.pin : "";
  if (body.pin !== undefined && body.pin !== "" && (!pin || mode !== "deliver")) return refusal("pinBad");
  if (mode === "deliver" && place.length < 2 && !pin) return refusal("placeWhere");
  /* an associate's own order and one placed on behalf of a
     friend are no longer told apart by what they buy, so they tick it. IT IS TAKEN FROM ANYONE AND
     CHECKED BY NOBODY HERE: this site holds no roster and knows no codes, so it records the claim
     and the DESK decides where the row books, exactly as it does with the quoted total. An account
     that is not an associate has no tick to send, and a tick it sent anyway would reach a desk that
     has no bucket to book it to and would refuse it. */
  const forFriend = body.forFriend === true;
  /* and anything they want to say with it, optional on every order, collect or deliver */
  const note = cleanMsg(body.note, NOTE_MAX);
  if (wantByFault(body.wantBy, at)) return refusal("wantBy", { n: WANT_DAYS });
  const wantBy = body.wantBy ? body.wantBy : "";
  /* A DELIVERY'S WINDOW (stmt/window.js): as soon as it can when none is sent, else
     one hour of a day, taken while its end is ahead and it is not wholly outside the Counter's hours read now; its
     span, the part inside them, is written beside it, so every reader says what the customer was told. A day is a
     collection's; a window is a delivery's */
  let slot = "", span = "";
  if (body.slot !== undefined && body.slot !== null && body.slot !== "") {
    if (mode !== "deliver" || wantBy) return { error: "a time window is for a delivery, in place of a day" };
    const t = slotTake(body.slot, hours, Date.parse(at));
    if (t.error) return refusal("slot");
    slot = t.slot; span = t.span;
  }
  /* a group order is joined, never placed: a body naming one is read only where the join asks (poolOk), and it is collected, alone */
  const pool = poolOk && typeof body.pool === "string" && isPoolId(body.pool) ? body.pool : "";
  if (body.pool !== undefined && (!poolOk || !pool)) return { error: "a group order is joined from its own card" };
  if (pool && (mode !== "collect" || body.sheet)) return { error: "a group order is collected, and is one order" };
  const sheet = typeof body.sheet === "string" && SHEET_RE.test(body.sheet) ? body.sheet : "";
  if (body.sheet !== undefined && body.sheet !== "" && !sheet) return { error: "the sheet is not one this page made" };
  const lines = sheet ? open.filter((o) => o.sheet === sheet) : [];
  if (lines.some((o) => o.product === product)) return refusal("sheetTwice");
  if (lines.length >= MAX_OPEN) return refusal("openMax", { n: openCount(open) });
  if (!lines.length && openCount(open) >= MAX_OPEN) return refusal("openMax", { n: openCount(open) });
  /* Salt Admin A to C, P6: ORDER AGAIN'S TAG, the order it was placed again from, kept only when it names one of the account's own
     orders, done and owing nothing; anything else is dropped without a word, since the tag is his to read and prices nothing */
  const againSrc = typeof body.againOf === "string" && body.againOf ? (mine || []).find((o) => o && o.id === body.againOf && o.status === "done" && dueOf(o) <= 0.004) : null;
  return { order: Object.assign({ product, qty, mode, unit: +unit.toFixed(2), total: +total.toFixed(2), week,
    place: mode === "deliver" ? place : "", forFriend }, sheet ? { sheet } : {}, wantBy ? { wantBy } : {}, slot ? { slot, slotSpan: span } : {}, pin ? { pin } : {}, pool ? { pool } : {}, againSrc ? { againOf: againSrc.id } : {}), note,
    ask: ask ? Object.assign({ state: "asked", at }, isNum(body.propose) ? { proposed: +body.propose.toFixed(2) } : {}) : null };
}

/* WHAT IS STILL OWED ON AN ORDER, and what is still to be handed over. Both read the record alone:
   the site prices nothing and the ledger is not here. `due` carries the delivery charge, because
   that is what the customer is asked for. */
export const dueOf = (o) => +((+o.total + (+o.delivery || 0)) - (+o.paid || 0) - (+o.credit || 0)).toFixed(2);   /* less their credit, paid at his Accept */
export const owedUnits = (o) => +((+o.qty) - (+o.moved || 0)).toFixed(3);

/* CASH ON DELIVERY IS NOT OFFERED TO SOMEONE ALREADY HOLDING GOODS THEY HAVE NOT PAID FOR. That is an advance in the book's words, and offering to settle it at
   the door is how an advance becomes two. Their own orders answer it; nothing here reads the book.
   The order being paid counts as well: it was left out, so cash was still offered on
   the very order whose goods were out ahead of its money. */
export const hasUnpaidAdvance = (orders) => (orders || []).some(
  (o) => !["cancelled", "declined"].includes(o.status) && aheadOnGoods(o));

/* A RETRY LANDS ONCE. Place and I have paid are the two taps that ADD: a second
   placement is a second order and a second payment is paid twice. The page mints a request id per
   review and per payment and sends it with the tap, so a retry of the same tap (an answer lost on the
   way back, a second tap after "not placed") carries the same one. It is the event's own id in the order
   book (S10 10.4), unique there for good, so a repeat is found for certain and answered with the order as it
   stands, changing nothing. No id, taken as before. */
export const RID_RE = /^[A-Za-z0-9_-]{16,64}$/;
/* item 3A: a row's rid on the book (tools/rid.mjs mints s001 and on), never a request id (RID_RE) */
export const ROW_RID_RE = /^[a-z][0-9]{1,6}$/;
export const ridOf = (body) => (body && typeof body.rid === "string" && RID_RE.test(body.rid) ? body.rid : "");

/* ---- A MOVE IS AN EVENT (S10 10.4, D10) --------------------------------------------------------
 * Every move is checked against the order AS IT STANDS by a decide* function, and what passes is one
 * EVENT carrying the move's resolved effect: the rail picked, the figure paid, the state reached, never
 * the request. applyEvent folds one event into the order and reads nothing else, so an order is the fold
 * of its events however often they are replayed. The order book appends the event under its id and folds
 * it in, in one step no other writer can come between.
 * The kinds: place, status, method, pay (before S6), claim (S6 6.5), say, mark, ledger, handover, cash (S11 11.8), and copy
 * (an order moved in from KV before M1b: none is made now, and the book still folds the ones it holds). */
/* A REAL ORDER'S ID NEVER STARTS ITS TAIL WITH "ex". That is the shape of an example order (stmt/testfix.js EXAMPLE_ID), which
   Salt Admin's roads send to the practice fixtures, so a real order minted with it could not be acted on there; about one tail in 500 began so */
export const mintOrderId = (at) => {
  let tail;
  do { tail = b64url(crypto.getRandomValues(new Uint8Array(4))).toLowerCase().replace(/[^a-z0-9]/g, "x"); } while (tail.startsWith("ex"));
  return at.replace(/[-:.TZ]/g, "").slice(0, 14) + "-" + tail;
};

/* S4 4.2: THE LIST MOVED. Place carries the stamp of the list the page quoted from, and `digest` is the stamp on the
   account's record now (tools/pricelist.mjs priceDigest): two strings compared, and nothing here reads a price. It is
   checked after the order's own checks, so a 409 says the price and nothing else is in the way. A body with no stamp at
   all is a page loaded before the stamp existed (the Counter's page sends one on every Place since S4, empty included): it has nothing to re-quote
   with, so a refusal would hold it until a reload it has no way to ask for, and it places as it did, the desk's
   acknowledgement the check behind its total, as for every quoted total. */
export const PRICES_MOVED = refusal("pricesMoved").error;

/** A placement, checked against the customer's open orders and the account's list now. Returns { ev } or { error }.
 *  V5b2: Place stamps nothing about paying in advance. V3's unit cap is retired on the
 *  Counter, and whether an order is paid in advance is the desk Worker's to decide at Accept, from the book (V5b2a). */
/* A PLACEMENT WITH NO STAMP IS REFUSED, as a moved one is, so it re-quotes off the list as it
   stands: the stamp is what holds a total typed at any quantity to the sealed grid. `ctx` carries the grid's steps in the
   clear (the account's record) and whether a claim of theirs waits, which Negotiate reads. */
/* PLAN VERSION 4 (parts 3c and 3e): HIS DAY OF THE SALE AND HIS END BUYER, set on his road alone. The day is bounded here as the
   engine's onFault bounds it (ON_SINCE and ON_DAYS, held equal by the suite), the newest lot's day and their newest salt row left to
   the Desk, which reads the book; the end buyer is a roster code's shape on an order for a friend, the Desk checking the roster. The
   day holds only on the day he placed it (onLive, as the engine's), where Handed over and paid now runs. */
const onLive = (o, at) => !!(o && o.on && o.at) && klDay(at) === klDay(o.at);
export const ON_SINCE = "2026-10-21", ON_DAYS = 30;
const BUYER_RE = /^[A-Z]{1,3}[0-9]{1,2}-[A-Z0-9]{1,6}$/;
export function onFaultSite(on, today) {
  const d = new Date(String(on) + "T00:00:00Z");
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(String(on || "")) || isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== on) return "the day of the sale is a date";
  const back = new Date(today + "T00:00:00Z"); back.setUTCDate(back.getUTCDate() - ON_DAYS);
  if (on > today) return "the day of the sale cannot be after today";
  if (on < back.toISOString().slice(0, 10)) return "a sale is dated at most " + ON_DAYS + " days back";
  if (on < ON_SINCE) return "a sale is dated 21 Oct 2026 or after";
  return "";
}
export function decidePlace(u, body, open, at, digest, by = "customer", pool = null, ctx = {}) {
  const c = checkPlacement(body, open, at, !!pool, ctx && ctx.steps, ctx && ctx.hours, (ctx && ctx.mine) || []);
  if (c.error) return c;
  if (body && (body.on !== undefined || body.buyer !== undefined)) {
    if (by !== "desk") return { error: "a day of the sale or an end buyer is set by us alone" };
    if (body.on !== undefined) { const f = onFaultSite(body.on, klDay(at)); if (f) return { error: f }; c.order.on = body.on; }
    if (body.buyer !== undefined) {
      if (!c.order.forFriend || !BUYER_RE.test(String(body.buyer))) return { error: "an end buyer is named by code, on an order for a friend" };
      c.order.buyer = body.buyer;
    }
  }
  /* a book he has turned off is on no customer's list; his own order for them is not held by it */
  if (by !== "desk" && ctx && Array.isArray(ctx.off) && ctx.off.includes(c.order.product)) return refusal("bookOff");
  /* THE HOUR OF A DELIVERY OF THEIRS (stmt/window.js, THE CLOCK): over START.big of goods, a sheet's lines together, it names one; it is asked for
     far enough ahead, ten minutes allowed for a sheet left open; and an hour with START.max in it takes no more (`ctx.load`, counted by the order
     book without this sheet's own lines). His own order for them is not held: it may be on its way already */
  if (by !== "desk" && c.order.mode === "deliver") {
    const big = open.filter((o) => c.order.sheet && o.sheet === c.order.sheet).reduce((t, o) => t + (+o.total || 0), c.order.total) > START.big + 0.004;
    if (big && !c.order.slot) return refusal("slotNeed", { c: START.big });
    const own = ctx && ctx.own, same = !!own && own.slot === c.order.slot && (!big || +own.total > START.big + 0.004);   /* an amendment keeps the hour it has, unless it grows past START.big */
    if (c.order.slot && !same && slotStart(c.order.slot) - Date.parse(at) < leadMs(big, START) - 600000) return refusal(big ? "slotBig" : "slotLead", { n: big ? START.bigLead : START.lead, c: START.big });
    if (c.order.slot && ctx && ctx.load && ctx.load[c.order.slot] >= START.max) return refusal("slotFull");
  }
  /* a stamped list is checked whatever the page sends, a Place with no stamp included; a list published with none has
     nothing to check */
  if (digest ? body.digest !== String(digest) : body.digest !== undefined && String(body.digest || "") !== "") return refusal("pricesMoved");
  if (c.ask) {
    /* two asks open at once an account, and none while a payment they say they sent waits on him */
    const n = open.filter((o) => askOpen(o, at)).length;
    if (n >= ASK_OPEN_MAX) return refusal("askMax", { n });
    if (ctx && ctx.claimWaiting) return refusal("askClaim");
    /* nor while goods of theirs are past their grace unpaid, read off their own orders, so the
       Worker holds the line the page's overdue gate draws without unsealing anything */
    if (ctx && ctx.overdue) return refusal("askOverdue");
  }
  const order = Object.assign({ id: mintOrderId(at), u, at, status: "placed", paid: 0, payments: [], moved: 0, movedOn: null,
    msgs: c.note ? [{ at, by, text: c.note }] : [],   /* the line they typed with the order is its first message */
    history: [{ at, status: "placed", by }] }, c.order, c.ask ? { price: c.ask } : {});
  /* an order placed while its own book's light was red is a pre-order, stamped once
     here and never changed. It holds and refuses nothing (out of stock is a pre-order); the Desk counts it,
     and the customer's read of the order never carries it (customerView). No lights read, no stamp. */
  if (ctx && ctx.lights && typeof ctx.lights === "object" && ctx.lights[order.product] === "red") order.pre = true;
  return { ev: { kind: "place", at, order } };
}

export function decideReplace(order, body, mine, at, digest, ctx = {}) {
  if (!order) return Object.assign(refusal("noOrder"), { status: 404 });
  /* an offer of his open on it freezes it, and an offer they took is on its way to its row */
  if (offerOpen(order, at)) return Object.assign(refusal("offerOpen"), { status: 409 });
  if (order.price && order.price.state === "taken") return Object.assign(refusal("amendClosed"), { status: 409 });
  if (order.pool) return Object.assign(refusal("amendClosed"), { status: 409 });   /* a group order is joined as it stands: leave it by Cancel */
  if (order.status !== "placed" || order.reviewed || order.ledgerKey || (order.queued || {}).ack
    || (+order.paid || 0) > 0 || (+order.moved || 0) > 0 || claimWaits(order))
    return Object.assign(refusal("amendClosed"), { status: 409 });
  const fields = ["product", "qty", "mode", "unit", "total", "place", "forFriend", "rid", "week", "digest", "wantBy", "slot"];
  if (!body || typeof body !== "object" || Object.keys(body).some((key) => !fields.includes(key))
    || !ridOf(body) || typeof body.digest !== "string" || body.product !== order.product)
    return Object.assign(refusal("amendShape"), { status: 400 });
  /* an amendment keeps the exact spot the order shared, while it is still delivered */
  const next = Object.assign({}, body, order.sheet ? { sheet: order.sheet } : {}, order.pin && body.mode === "deliver" ? { pin: order.pin } : {});
  const placed = decidePlace(order.u, next, mine.filter((item) => item.id !== order.id && OPEN_STATES.includes(item.status)), at, digest, "customer", null, Object.assign({}, ctx, { own: order }));
  if (placed.error) return placed;
  placed.ev.order.replaces = order.id;
  return { cancel: { kind: "status", at, status: "cancelled", by: "customer", replacement: placed.ev.order.id }, place: placed.ev };
}

const SAID_AS = { done: "cancelDone", cancelled: "cancelCancelled", declined: "cancelDeclined" };
/** The customer's own moves: a rail, a payment, a line, or a withdrawal before anything is on the road.
 *  `mine` is their orders, which the cash rule reads. Returns { ev } or { error, status }. */
/* CHAT STEP 2b (seen ticks shown both ways). WHERE ONE SIDE HAS READ TO: `seen` on an order or on the
   account's thread, { customer?, desk? }, each the moment of the other side's newest line that side has had on screen. A page names the
   newest line of the other side it showed (`upto`, the line's id, LID_RE: "d:" for his, "c:" for theirs); the moment is the book's own, the
   newest line of the other side at or before it, so no page writes a moment, a line that landed after the page drew is never marked, and none moves back. "" when there is nothing to mark: no such line, or that line already marked. */
export const seenLid = (lid, by) => typeof lid === "string" && LID_RE.test(lid) && lid[0] === (by === "desk" ? "c" : "d");
export const seenUpto = (doc, by, lid) => {
  const other = by === "desk" ? "customer" : "desk", m = (doc && doc.msgs) || [], cap = String(lid || "").slice(2);
  for (let i = m.length - 1; i >= 0; i--) if (m[i] && m[i].by === other && String(m[i].at) <= cap) {
    const upto = String(m[i].at).slice(0, 40);
    return String((doc.seen && doc.seen[by]) || "") >= upto ? "" : upto;
  }
  return "";
};
const SEEN_LID = { error: "a seen names the newest line of the other side shown", status: 400 };
/* the fold of a seen: the side's moment, never moved backwards (a replay of an older event changes nothing) */
const seenAfter = (seen, by, upto) => (String((seen && seen[by]) || "") >= upto ? seen : Object.assign({}, seen || {}, { [by]: upto }));
export function decideCustomer(order, action, body, mine, at, down = null) {
  if (!order) return Object.assign(refusal("noOrder"), { status: 404 });
  /* chat step 2b: they have seen his lines on this order; a repeat, or no line of his, is none and appends nothing */
  if (action === "seen") {
    if (!body || !seenLid(body.upto, "customer") || Object.keys(body).some((k) => k !== "upto")) return SEEN_LID;
    const upto = seenUpto(order, "customer", body.upto); return upto ? { ev: { kind: "seen", at, by: "customer", upto } } : { none: true };
  }
  /* chat step 2c: their edit of a line of theirs, their delete of one, their reaction on any line; each names the line, and nothing else rides */
  if (action === "edit" || action === "unsay" || action === "react") {
    const keys = { edit: ["line", "text", "rid"], unsay: ["line", "rid"], react: ["line", "emoji", "rid"] }[action];
    if (!body || Object.keys(body).some((k) => !keys.includes(k))) return LINE_BAD;
    return decideLine(order, action === "unsay" ? "del" : action, body.line, body, "customer", at, false, order.at);
  }
  if (action === "cancel") {
    /* either side may withdraw at any stage UNTIL THE GOODS MOVE.
       What was paid is refunded, which the ledger raises when the cancellation folds. */
    /* S5 5.3 (D11): the refusals the page shows are in the customer's words, never the desk's states */
    if (["done", "cancelled", "declined"].includes(order.status)) return Object.assign(refusal(SAID_AS[order.status]), { status: 409 });
    if ((+order.moved || 0) > 0) return Object.assign(refusal("cancelMoved"), { status: 409 });
    /* S6 fix: NOT WHILE A CLAIM WAITS. A cancelled order is off his card, so nothing could answer it and it waited for good */
    if (claimWaits(order)) return Object.assign(refusal("cancelClaim", { rm: claimedOf(order).toFixed(2) }), { status: 409 });
    /* nor while an offer of his is open on it: they answer it first, Accept or No thanks */
    if (offerOpen(order, at)) return Object.assign(refusal("offerOpen"), { status: 409 });
    return { ev: { kind: "status", at, status: "cancelled", by: "customer" } };
  }
  /* THEIR ANSWER TO HIS OFFER. Accept takes it while it is open and the order is still the one it was made for;
     No thanks declines it. Either is one event under the tap's own id, so a retry lands once. Taken, the desk Worker drafts
     its row at the offer's figure and his yes, recorded when he offered, is spent only on an exact match (D6). */
  /* THEIR ANSWER TO A LATER WINDOW, asked after Accept (winOffer). Yes takes it while it is open and
     the order still waits at the window it was asked from, a delivery with goods to come; No thanks keeps theirs. Read before the price's answer,
     which an order agreed by an offer would otherwise give (Fable's review) */
  if ((action === "take" || action === "pass") && winOpen(order)) {
    const w = order.winOffer;
    if (body && body.offer != null && String(body.offer) !== String(w.id)) return Object.assign(refusal("offerChanged"), { status: 409 });
    if (action === "take" && String(at) > String(w.until)) return Object.assign(refusal("offerLapsed"), { status: 409 });
    if (action === "take" && !winStands(order)) return Object.assign(refusal("offerVoid"), { status: 409 });
    return { ev: { kind: "winanswer", at, state: action === "take" ? "taken" : "passed", by: "customer", offer: w.id } };
  }
  if (action === "take" || action === "pass") {
    const p = order.price;
    if (!p || p.state !== "offered" || !p.offer || order.status !== "placed") return Object.assign(refusal("offerNone"), { status: 409 });
    /* THEIR ANSWER NAMES THE OFFER THEY WERE SHOWN. One he replaced while their tap was on its way answers nothing:
       they are told it changed and read the new one. A page from before this version names none and answers the open offer */
    if (body && body.offer != null && String(body.offer) !== String(p.offer.id)) return Object.assign(refusal("offerChanged"), { status: 409 });
    if (action === "take" && String(at) > String(p.offer.until)) return Object.assign(refusal("offerLapsed"), { status: 409 });
    if (action === "take" && (p.offer.product !== order.product
      || Math.abs(+(p.offer.wasQty === undefined ? p.offer.qty : p.offer.wasQty) - +order.qty) > 0.0004
      || p.offer.wasMode !== undefined && p.offer.wasMode !== order.mode)) return Object.assign(refusal("offerVoid"), { status: 409 });
    /* version 2: No thanks to his Accept withdraws the order, at no cost: nothing is paid before it is agreed */
    /* No thanks closes the ask. The order stands at its listed price; past the grid it has none, and is cancelled */
    return { ev: Object.assign({ kind: "price", at, state: action === "take" ? "taken" : "passed", by: "customer", offer: p.offer.id },
      action === "pass" && (!(+order.total > 0) || p.from === "accept") ? { cancel: true } : {}) };
  }
  if (action === "method") {
    if (!PAYABLE.includes(order.status)) return Object.assign(refusal("methodEarly"), { status: 409 });
    const r = pickRail(order, body, mine, down);
    if (r.error) return r;
    return { ev: { kind: "method", at, method: r.method, account: r.account } };
  }
  if (action === "pay") {
    /* THE CUSTOMER TYPES WHAT THEY SENT. The site takes no money
       and no rail tells it anything, so what is recorded is their word. S6 6.5 (D7): it is a CLAIM,
       never paid, until his Received; claims accumulate, and together they may not pass what is owed. */
    if (!PAYABLE.includes(order.status)) return Object.assign(refusal("payEarly"), { status: 409 });
    const amount = body && body.amount;
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) return Object.assign(refusal("payHowMuch"), { status: 400 });
    const due = +(dueOf(order) - claimedOf(order)).toFixed(2);
    if (due <= 0.004) return Object.assign(refusal("paySent"), { status: 409 });
    if (amount > due + 0.004) return Object.assign(refusal("payOver", { rm: due.toFixed(2) }), { status: 400 });
    let method = order.method || null, account = order.account || null;
    if (body && body.method) {
      const r = pickRail(order, body, mine, down);
      if (r.error) return r;
      method = r.method; account = r.account;
    }
    if (!method) return Object.assign(refusal("payHow"), { status: 400 });
    /* cash is his to record when he takes it (S11 11.8), so it can never count twice */
    if (method === "cod") return Object.assign(refusal("payCash"), { status: 409 });
    /* F13: and the slip the Worker filed for it, by its id alone (stmt/slip.js takeSlip); one a claim */
    return { ev: Object.assign({ kind: "claim", at, amount: +amount.toFixed(2), method, account }, slipOf(body)) };
  }
  if (action === "say") {
    /* ON ANY ORDER, at any stage. A question about an order that has been withdrawn or
       completed is still a question about that order, and sending them somewhere else to ask it
       is how a conversation leaves the record it belongs to. */
    /* chat step 3: or a photo of theirs in place of the words, its id alone (stmt/photo.js takePhoto), recorded as the words "Photo" */
    const pic = picOf(body);
    if (pic && pic.error) return pic;
    const text = pic ? picText(pic) : cleanMsg(body && body.text, MSG_MAX);
    if (!text) return Object.assign(refusal("sayEmpty"), { status: 400 });
    /* chat step 2c: a line of theirs they deleted still counts, so the cap cannot be dodged by deleting */
    if (saidBy(order, "customer") + ((order.cut || []).length) >= MSG_CAP) return Object.assign(refusal("sayCap", { n: MSG_CAP }), { status: 409 });
    const q = quoteOf(order.msgs, body && body.re);   /* chat step 2a: the line it answers, looked up on this order */
    if (q === null) return Object.assign(refusal("reBad"), { status: 400 });
    return { ev: Object.assign({ kind: "say", at, by: "customer", text }, picOn(pic), q ? { re: q } : {}) };
  }
  if (action === "rate") {
    /* F10: one rating, one to five stars, once every unit is with them; a second is refused, never a change of mind */
    if (order.imported === true) return Object.assign(refusal("rateNone"), { status: 409 });
    if (!handedAll(order)) return Object.assign(refusal("rateEarly"), { status: 409 });
    if (order.rating) return Object.assign(refusal("rated"), { status: 409 });
    const n = body && body.stars;
    if (!Number.isInteger(n) || n < 1 || n > 5) return Object.assign(refusal("rateStars"), { status: 400 });
    return { ev: { kind: "rate", at, stars: n } };
  }
  return { error: "not found", status: 404 };
}

/** Fix 4: one correction of a line the desk wrote, checked. Returns { ev } or { error, status }. */
export const FIX_ID_RE = /^[a-z0-9-]{1,40}$/;
/* every refusal of a fix begins so, and the desk keeps a refusal only when it does: a Counter deployed a minute behind the
   desk answers a fix it cannot read as an unknown move, which is no answer to the fix (src/orders.js sendFixes) */
export const FIX_REFUSED = "fix refused: ";
export function decideFix(order, f, at) {
  if (!f || typeof f !== "object" || !FIX_ID_RE.test(String(f.id || ""))) return { error: FIX_REFUSED + "a fix names itself", status: 400 };
  /* AN UNDO ON THE BOOK, followed here. The desk took back the newest move on the order's row, a payment or a handover,
     and says how much of each; what the order holds comes down by that much, the payment's line with it (his cash, or their claim he
     received, the newest of that amount; with none, the ledger told the order of it and only the figure moves), and what the ledger has
     been told comes down with it, so the reconcile has nothing to book again. Never more than the order holds: that is refused, once. */
  if (f.undo === true) {
    const pay = f.unpay, move = f.unmove;
    if ((pay === undefined && move === undefined) || (pay !== undefined && !(isNum(pay) && pay > 0.004)) || (move !== undefined && !(isNum(move) && move > 0.0004)))
      return { error: FIX_REFUSED + "an undo takes back a payment or a handover, by its figure", status: 400 };
    if (pay !== undefined && pay > (+order.paid || 0) + 0.004) return { error: FIX_REFUSED + "the order holds less than that payment", status: 409 };
    if (move !== undefined && move > (+order.moved || 0) + 0.0004) return { error: FIX_REFUSED + "the order holds less than that handover", status: 409 };
    const line = pay === undefined ? null : (order.payments || []).slice().reverse()
      .find((p) => p && Math.abs((+p.amount || 0) - pay) < 0.005 && (p.by === "desk" || p.claim === "received"));
    return { ev: { kind: "fix", at, fix: Object.assign({ id: f.id, undo: true }, pay !== undefined ? { unpay: +pay.toFixed(2) } : {},
      move !== undefined ? { unmove: +move.toFixed(3) } : {}, line ? { line: line.at } : {}) } };
  }
  const line = (order.payments || []).find((p) => p && p.by === "desk" && p.at === f.line);
  if (!line) return { error: FIX_REFUSED + "this order has no line of the desk's at " + String(f.line || "no moment"), status: 409 };
  const fix = { id: f.id, line: line.at };
  if (f.method !== undefined) {
    const a = PAY_ACCOUNTS.find((x) => x.key === f.account);
    if (f.unpay || f.method === "cod" || !METHODS.includes(f.method) || !a || !a[f.method]) return { error: FIX_REFUSED + "a line is restated to a way and an account that take it", status: 400 };
    fix.method = f.method; fix.account = a.key;
  } else if (f.unpay !== true) return { error: FIX_REFUSED + "a fix restates a line or takes it back", status: 400 };
  else fix.unpay = true;
  if (f.unmove === true || f.cancel !== undefined) {
    const note = clip(String(f.cancel || "").replace(/\s+/g, " ").trim(), 120);
    if (!fix.unpay || f.unmove !== true || !note) return { error: FIX_REFUSED + "an order is cancelled by a fix only with its line and its handover taken back, and his reason", status: 400 };
    if ((+order.paid || 0) - line.amount > 0.004 || (+order.claimed || 0) > 0.004) return { error: FIX_REFUSED + "money would still be on it: that is a cancellation for the desk's own Cancel", status: 409 };
    fix.unmove = true; fix.cancel = note;
  }
  return { ev: { kind: "fix", at, fix } };
}

/* A STAFF TAP NAMES WHAT IT WAS MEASURED ON, the units it showed handed over or the cash it showed owed, and the order book
   holds it to that in the one step nobody comes between: two of them on one order at once, or one beside his own tap, land one and refuse the other,
   and so does a claim of theirs that arrived since. His own taps name nothing and are taken as before. */
export const MOVED_SAYS = "the order moved since this was measured: read it again";
const measured = (order, was, now, e) => claimWaits(order) || !isNum(was) || Math.abs(was - (+now || 0)) >= e;
/* HIS ACCEPT AND AN OFFER OF HIS NEVER BOTH LAND. Accept reserves the order, then records its yes, which lets
   every waiting yes on the order go: an offer filed from his other device in between lost its yes. Now the reservation is refused while an offer is
   open or taken, and an offer while a reservation is fresh, for REVIEW_LEASE_MS, so an Accept that failed after reserving holds offers back for two
   minutes, never for good. An order reserved before this version has no moment and holds nothing */
export const REVIEW_LEASE_MS = 120000;
const reviewing = (o, at) => !!(o && o.reviewed && o.reviewedAt && Date.parse(at) - Date.parse(o.reviewedAt) < REVIEW_LEASE_MS);
/* HANDED OVER AND PAID, IN ONE STEP. The Desk books it as ONE Fulfilment
   carrying the cash and the units (engine/stages.mjs handPaidTap), its own entry, so here it is three events the order book writes in one transaction:
   the handover of every unit, the cash, and the ledger's mark of the goods moved to the whole size (the cash event moves the mark of the money itself),
   so the reconcile owes no move for goods the Fulfilment already carries. Only exactly that: the whole size handed over with nothing out before, told
   or not (the mark would swallow an untold one, and the entry adds its units beside a told one), exactly what is owed paid and no claim of theirs
   waiting. Anything else is the two moves, each with its own rules. Their one wake is the cash's, complete (wakes). The Desk sends it under Salt
   Admin's request id, kept on the first event, so a lost answer asked again is answered once. */
function decideHandPaid(order, body, at) {
  const h = body.handover, c = body.cash, q = order.queued || {};
  if (!PAYABLE.includes(order.status)) return { error: "nothing is handed over and paid on an order that is " + order.status, status: 409 };
  if (!h || typeof h !== "object" || Object.keys(h).some((k) => k !== "units" && k !== "mode") || !c || typeof c !== "object" || Object.keys(c).some((k) => k !== "amount"))
    return { error: "handed over and paid is every unit and the cash, nothing else", status: 400 };
  if (!isNum(h.units) || Math.abs(h.units - (+order.qty)) > 0.0004) return { error: "handed over and paid hands over all " + order.qty + " units ordered", status: 400 };
  if (!((+order.qty) - (+order.moved || 0) > 0.0004)) return { error: "every unit is handed over already", status: 409 };
  /* only before any unit is handed over, told or not, as the Desk's handPaidTap: its entry adds the units to the row */
  if ((+order.moved || 0) > 0.0004 || (+q.moved || 0) > 0.0004) return { error: "part of this order is handed over already: record the rest as a handover, then the cash", status: 409 };
  if (claimWaits(order) || claimedOf(order) > 0.004) return { error: "a payment they say they sent waits on this order: answer it first, Received or Not found", status: 409 };
  const due = dueOf(order);
  if (!(due > 0.004) || !isNum(c.amount) || Math.abs(c.amount - due) > 0.004) return { error: "handed over and paid takes exactly the " + Math.max(0, due).toFixed(2) + " owed", status: 409 };
  const handover = { kind: "handover", at, units: +(+h.units).toFixed(3) };
  if (MODES.includes(h.mode)) handover.mode = h.mode;
  return { evs: [handover, { kind: "cash", at, amount: +(+c.amount).toFixed(2) }, { kind: "mark", at, mark: { moved: +(+h.units).toFixed(3) } }] };
}
/** The owner's moves, from the phone through the desk's Worker. Returns { ev }, { evs } for one move of several events the order
 *  book writes in one transaction (handed over and paid), { none } when there is nothing to record, or { error, status }. */
export function decideDesk(order, body, at) {
  if (!order) return { error: "no such order", status: 404 };
  /* chat step 4: his photo on the order's conversation, its id alone (the request id is the book's, taken off before), his line with the words
     "Photo"; it answers no line and is never edited, as theirs */
  /* chat step 5: or his album, its ids alone */
  /* chat step 5: or his PDF, its id and the bytes sealed; or his voice note, its id and its length */
  if (body && (body.pic !== undefined || body.pics !== undefined)) {
    if (Object.keys(body).some((k) => k !== "pic" && k !== "pics" && k !== "doc" && k !== "aud")) return PIC_ALONE;
    const pic = picOf(body);
    if (pic.error) return pic;
    return { ev: Object.assign({ kind: "say", at, by: "desk", text: picText(pic) }, picOn(pic)) };
  }
  /* chat step 2c: his edit of a line of his (its words in `message`, so the Desk's lock reads them as it reads a reply), his delete of one,
     his reaction on any line; each alone beside what it needs, first, so nothing else in a body rides with one */
  if (body && (body.edit !== undefined || body.del !== undefined || body.react !== undefined || body.emoji !== undefined)) {
    const act = body.edit !== undefined ? "edit" : body.del !== undefined ? "del" : "react";
    const keys = { edit: ["edit", "message"], del: ["del"], react: ["react", "emoji"] }[act];
    if (Object.keys(body).some((k) => !keys.includes(k))) return { error: "an edit, a delete or a reaction goes alone", status: 400 };
    return decideLine(order, act, body[act], { text: body.message, emoji: body.emoji }, "desk", at, false, order.at);
  }
  if (body && body.reserveReview) {
    /* a desk that names no window reserves an order that has none: absent is nothing, as before windows */
    const terms = body.reserveReview && typeof body.reserveReview === "object" && !Array.isArray(body.reserveReview) && !("slot" in body.reserveReview)
      ? Object.assign({ slot: null }, body.reserveReview) : body.reserveReview;
    const fields = ["status", "product", "qty", "total", "mode", "place", "forFriend", "wantBy", "slot"];
    if (order.status !== "placed" || !terms || typeof terms !== "object" || Array.isArray(terms)
      || Object.keys(terms).length !== fields.length || fields.some((key) => terms[key] !== (order[key] ?? null)))
      return { error: "the order changed before its review could be reserved", status: 409 };
    if (offerOpen(order, at) || (order.price && order.price.state === "taken")) return { error: "an offer is open on this order, waiting on their answer", status: 409 };
    /* a reservation inside its lease is the one there; an older one is renewed, so the lease runs from this Accept */
    return reviewing(order, at) ? { none: true } : { ev: { kind: "mark", at, mark: { reviewed: true } } };
  }
  /* the desk's own bookkeeping, not a move. It is what the ledger has been told, written
     back by the reconcile the moment it queues a stage, and it is the only thing that stops a
     stage being queued twice. It never moves the order and never wakes anybody. */
  if (body && body.mark) {
    const m = body.mark, c = {};
    if (typeof m.ledgerKey === "string" && m.ledgerKey) c.ledgerKey = m.ledgerKey;
    /* THE ROW'S RID, SET ONCE. The desk stamps the rid of the row the order follows; a rid the
       order holds moves only by a mark naming it as `ridWas` beside the new one, never by a fresh stamp, so a stale pass never points an order at another row */
    if (m.rid !== undefined) {
      if (typeof m.rid !== "string" || !ROW_RID_RE.test(m.rid) || (m.ridWas !== undefined && (typeof m.ridWas !== "string" || !ROW_RID_RE.test(m.ridWas))))
        return { error: "a row's rid is a letter and its number", status: 400 };
      if (order.rid && order.rid !== m.rid && m.ridWas !== order.rid) return { error: "the order names another row already", status: 409 };
      if (!order.rid && m.ridWas !== undefined) return { error: "the order names no row to move from", status: 409 };
      if (order.rid !== m.rid) { c.rid = m.rid; if (m.ridWas !== undefined) c.ridWas = m.ridWas; }
    }
    /* AN ORDER FOLLOWS ITS ROW. A row moved between the associate's own code and their resale bucket takes
       its key with it and the side it books to, which the page pairs To pay now by: the desk states both (tellSite) */
    if (typeof m.forFriend === "boolean") c.forFriend = m.forFriend;
    if (heldOk(m.wayHeld)) c.wayHeld = heldOf(m.wayHeld);
    /* the reward word from the book: given, or null to clear a cross that no longer holds; nothing else */
    if (m.rwd === "given" || m.rwd === null) c.rwd = m.rwd;
    for (const k of ["ack", "cancel", "close", "redate"]) if (m[k]) c[k] = String(m[k]).slice(0, 40);
    for (const k of ["paid", "moved"]) if (typeof m[k] === "number" && Number.isFinite(m[k])) c[k] = +m[k].toFixed(3);
    /* S6 6.5: each claim queued, by its moment, with the entry that tells the ledger of it */
    if (Array.isArray(m.claims)) c.claims = m.claims.slice(0, 20).filter((x) => x && typeof x.at === "string" && typeof x.draft === "string")
      .map((x) => ({ at: x.at.slice(0, 40), draft: x.draft.slice(0, 40) }));
    /* and what the desk made of its last pass over this order, so his card can say the
       truth: queued, waiting for its row, or failed, with the reason and when it was last written. The
       desk writes it only when it changes. It never reaches the customer's page, which reads history
       and figures alone. `rejected` is his own Reject under Approve on a row this order made. */
    if (m.sync && typeof m.sync === "object" && ["queued", "waiting", "failed", "rejected"].includes(m.sync.state))
      c.sync = { state: m.sync.state, why: String(m.sync.why || "").slice(0, 200), at: String(m.sync.at || at).slice(0, 40) };
    return { ev: { kind: "mark", at, mark: c } };
  }
  /* A LINE THE DESK WROTE BY MISTAKE, taken back or restated (his answers on three orders of one
     account, where Cash received was tapped by mistake). The desk's committed list sends each correction once, named by
     its id, and the order book keeps the id, so a repeat is answered and never applied twice. It names one payment line
     of the desk's by its moment, and either restates its way (money that came by a transfer) or takes it back; taking
     it back may also take back the handover and cancel the order with his reason, only when that leaves nothing paid
     and nothing handed over, since a cancellation with money or goods on it is his Cancel and the fold's refund. What
     the ledger has been told comes down with it, so the reconcile has nothing to queue: none of it reaches the book. */
  if (body && body.fix) return decideFix(order, body.fix, at);
  /* WHAT THE BOOK ALREADY HOLDS, COMING BACK THE OTHER WAY.
   * Money and goods are two tracks and the site has only ever heard one end of each: the customer
   * types what they paid, he types what he handed over HERE. When he takes the payment in cash and
   * enters it on the desk instead, this order kept saying nothing was paid, the page told them so,
   * and the hourly chase asked them again every hour for money he already had. It happened.
   * IT ONLY EVER RAISES. A customer's own word is never erased by a row that has not caught up, and
   * the figure comes with the MARK moved to match, or the desk's next pass would queue an entry for
   * a payment that is already on the row and count it twice. */
  if (body && body.ledger) {
    const L = body.ledger, ev = { kind: "ledger", at };
    if (isNum(L.paid) && L.paid > (+order.paid || 0) + 0.004) ev.paid = L.paid;
    if (isNum(L.moved) && L.moved > (+order.moved || 0) + 0.0004) ev.moved = L.moved;
    /* their credit, ONLY EVER LOWERED, when the fold found less open refund than the Accept spent and cut the row's */
    if (isNum(L.credit) && L.credit >= 0 && L.credit < (+order.credit || 0) - 0.004) ev.credit = +L.credit.toFixed(2);
    return ev.paid === undefined && ev.moved === undefined && ev.credit === undefined ? { none: true } : { ev };
  }
  /* S6 6.5 and 11.14 (D7): HIS ANSWER TO ONE CLAIM, named by its moment. The desk sends the figure it showed him, and
     this checks that it is that claim's and that it still waits: received makes it money he has confirmed, not found
     takes it off what they say they sent. */
  if (body && body.verdict) {
    const v = body.verdict;
    if (!VERDICTS.includes(v.kind)) return { error: "a claim is answered received or not found", status: 400 };
    const p = (order.payments || []).find((x) => x && x.claim === "waiting" && x.at === v.claim);
    if (!p) return { error: "no claim of theirs waits under that name", status: 409 };
    if (!isNum(v.amount) || Math.abs(v.amount - p.amount) > 0.004) return { error: "that claim is " + p.amount.toFixed(2) + ", not " + (isNum(v.amount) ? v.amount.toFixed(2) : "a figure"), status: 409 };
    /* S6 fix: RECEIVED, ON THE BOOK ALREADY. Money he recorded another way since (a transfer typed on the desk, carried back
       here) covers it: it becomes received and books nothing, paid already carrying it. Only where the claim is more than
       is still owed; below that it is a Received like any other. */
    if (v.covered === true) {
      if (v.kind !== "received") return { error: "only a claim received can be on the book already", status: 400 };
      if (!(p.amount > dueOf(order) + 0.004)) return { error: dueOf(order).toFixed(2) + " is still owed on this order, which this claim fits: answer it Received", status: 409 };
      return { ev: { kind: "verdict", at, verdict: "received", covered: true, claim: p.at, amount: p.amount } };
    }
    /* money he recorded another way since (the return leg, his cash) may already cover it: received, it would count twice */
    if (v.kind === "received" && p.amount > dueOf(order) + 0.004) return { error: "only " + Math.max(0, dueOf(order)).toFixed(2) + " is owed on this order now, less than this claim: answer it Received, on the book already, if you recorded it, or Not found", status: 409 };
    return { ev: { kind: "verdict", at, verdict: v.kind, claim: p.at, amount: p.amount } };
  }
  /* S11 11.6: NO REPLY NEEDED. A "thanks" had to be answered to leave his card. This answers it without a
     word: the moment of their last line is kept as `quiet`, bookkeeping like a mark, so it moves nothing, sends
     nothing, wakes nobody and never reaches their page. With no line of theirs waiting there is nothing to mark. */
  if (body && body.noReply === true) {
    const m = order.msgs || [], l = m[m.length - 1];
    if (!l || l.by !== "customer") return { none: true };
    return { ev: { kind: "mark", at, mark: { quiet: String(l.at).slice(0, 40) } } };
  }
  /* chat step 2b: he has seen their lines on this order, read from the book's own newest line of theirs; a repeat is none */
  if (body && body.seen === true) {
    if (!seenLid(body.upto, "desk")) return SEEN_LID;
    const upto = seenUpto(order, "desk", body.upto); return upto ? { ev: { kind: "seen", at, by: "desk", upto } } : { none: true };
  }
  /* THE OWNER'S ANSWER ON THE ORDER. It is a move of the owner's like any other, so it wakes them; it is not
     a state, so nothing about the order changes but the thread. There is no cap on the owner's own lines: the
     cap counts theirs, and the owner answering customers is not a thing to ration. */
  if (body && typeof body.message === "string") {
    const text = cleanMsg(body.message, MSG_MAX);
    if (!text) return { error: "write something first", status: 400 };
    const q = quoteOf(order.msgs, body.re);   /* chat step 2a: the line he answers, looked up on this order */
    if (q === null) return Object.assign(refusal("reBad"), { status: 400 });
    return { ev: Object.assign({ kind: "say", at, by: "desk", text }, q ? { re: q } : {}) };
  }
  /* S11 11.8: CASH HE TOOK AT THE HANDOVER, recorded from the desk's Cash to record row. It is a payment like
     theirs, adding to what is paid, so the chase stops the moment it is paid; it is his, so it never marks theirs
     and is kept `by: "desk"`. Its Fulfilment is the desk's own (the Cash received tap books it, S11 11.12), so the
     ledger's mark of the money moves with it, by the same figure, and the reconcile never queues it a second time. */
  /* HANDED OVER AND PAID, ONE STEP (decideHandPaid). Before the cash and the handover alone, so a
     body carrying both is never read as either */
  if (body && body.handover && body.cash) return decideHandPaid(order, body, at);
  if (body && body.cash) {
    if (!PAYABLE.includes(order.status)) return { error: "cash is recorded on an agreed order, not one that is " + order.status, status: 409 };
    const a = body.cash.amount;
    if (!isNum(a) || a <= 0) return { error: "say how much was received", status: 400 };
    if (body.cash.owed !== undefined && measured(order, body.cash.owed, dueOf(order) - claimedOf(order), 0.005)) return { error: MOVED_SAYS, status: 409 };
    const due = +(dueOf(order) - claimedOf(order)).toFixed(2);   /* S6: less what they say they sent, which he answers apart */
    /* cash past what is owed is taken and the ledger raises the refund for it; beside a claim, or with nothing owed, refused */
    if (a > due + 0.004 && (claimedOf(order) > 0.004 || dueOf(order) <= 0.004))
      return { error: "that is more than the " + due.toFixed(2) + " outstanding on this order", status: 400 };
    return { ev: { kind: "cash", at, amount: +a.toFixed(2) } };
  }
  /* EVERYTHING ON AN AGREED ORDER IS AMENDABLE, the size, the goods' price and the delivery
     charge. The desk checked the floor and stated the figures; the site prices nothing, so it holds only what makes the
     order true: not under what is out, no charge on a collection, no waiting claim. Under what they have paid is taken
, as a close under it is: the ledger raises the refund for the difference when the amendment folds. */
  /* A SETTLED ORDER TAKES ALL ITS ROW STATES (the return leg's `book`), its money and goods included, which may come down:
     the book is the record once nothing of the site's is on its way to it. Owing after it, the order opens again at the state it held before. */
  if (body && body.restate && body.restate.book === true) {
    const r = body.restate, told = order.queued || {};
    if (!ROWED.includes(order.status)) return { error: "only an agreed order takes the book's figures whole", status: 409 };
    const fig = (v, lo) => isNum(v) && v >= lo && v <= 1000000;
    /* the book's way, sent only where row and order contradict (engine rowWay), as the agreed order's restate takes it */
    if (r.mode !== undefined && !MODES.includes(r.mode)) return { error: "the way is collect or deliver", status: 400 };
    const bm = r.mode !== undefined ? r.mode : order.mode;
    if (!fig(r.qty, 0.0005) || !fig(r.total, 0.005) || !fig(r.delivery, 0) || !fig(r.paid, 0) || !fig(r.moved, 0) || r.moved > r.qty + 0.0004
      || (r.delivery > 0 && bm !== "deliver")) return { error: "the book's figures are not an order's", status: 400 };
    if (claimWaits(order)) return { error: "a payment they say they sent waits on this order: answer it first, Received or Not found", status: 409 };
    if ((+order.paid || 0) > (+told.paid || 0) + 0.004 || (+order.moved || 0) > (+told.moved || 0) + 0.0004) return { error: "the order holds a move the book has not heard yet", status: 409 };
    if (Math.abs(r.qty - order.qty) < 0.0004 && Math.abs(r.total - order.total) < 0.004 && Math.abs(r.delivery - (+order.delivery || 0)) < 0.004
      && Math.abs(r.paid - (+order.paid || 0)) < 0.004 && Math.abs(r.moved - (+order.moved || 0)) < 0.0004 && bm === order.mode) return { none: true };
    /* the book's figures are told (changed or a discount, tellOf) only where what they buy moves (size, goods, delivery, way); money and goods
       handed over coming down on the book stay the desk's bookkeeping, as they were */
    const terms = Math.abs(r.qty - order.qty) >= 0.0004 || Math.abs(r.total - order.total) >= 0.004 || Math.abs(r.delivery - (+order.delivery || 0)) >= 0.004 || bm !== order.mode;
    return { ev: Object.assign({ kind: "restate", at, book: true, qty: +r.qty.toFixed(3), total: +r.total.toFixed(2), delivery: +r.delivery.toFixed(2), paid: +r.paid.toFixed(2), moved: +r.moved.toFixed(3) }, bm !== order.mode ? { mode: bm } : {},
      terms ? { tell: tellOf(order, r.qty, r.total, r.delivery, bm), was: wasOf(order) } : {}) };
  }
  if (body && body.restate) {
    if (!PAYABLE.includes(order.status) && order.status !== "done") return { error: "an order that is " + order.status + " cannot be amended", status: 409 };
    const r = body.restate, q = r.qty, t = r.total, d = r.delivery;
    /* the way rides on the restate too (the desk's restateTap), and the charge is held to the way it leaves */
    if (r.mode !== undefined && !MODES.includes(r.mode)) return { error: "the way is collect or deliver", status: 400 };
    const m = r.mode !== undefined ? r.mode : order.mode;
    if (order.pool && m !== order.mode) return { error: "a group order is collect only", status: 409 };
    if (!isNum(q) || !(q > 0) || q > 1000000 || q < (+order.moved || 0) - 0.0004) return { error: "the size has to be above nothing and not under what is handed over", status: 400 };
    if (!isNum(t) || !(t > 0) || t > 1000000) return { error: "the goods' price has to be a figure above nothing", status: 400 };
    if (!isNum(d) || d < 0 || d > 1000000 || (d > 0 && m !== "deliver")) return { error: "the delivery charge is a figure from nothing, and nothing on a collection", status: 400 };
    if (claimWaits(order)) return { error: "a payment they say they sent waits on this order: answer it first, Received or Not found", status: 409 };
    if (Math.abs(q - order.qty) < 0.0004 && Math.abs(t - order.total) < 0.004 && Math.abs(d - (+order.delivery || 0)) < 0.004 && m === order.mode) return { none: true };
    if (r.tell !== undefined && r.tell !== true) return { error: "a restate is told or not", status: 400 };
    /* his tap and the book's change alike take the one rule (Fable's review: "corrected" says a step was taken back by mistake, untrue of a
       price cut on Record); an undo keeps its own corrected, in wakes */
    const tell = r.undo === true ? null : tellOf(order, q, t, d, m);
    return { ev: Object.assign({ kind: "restate", at, qty: +q.toFixed(3), total: +t.toFixed(2), delivery: +d.toFixed(2) }, m !== order.mode ? { mode: m } : {}, m !== order.mode && heldOk(r.held, m) ? { held: heldOf(r.held) } : {}, r.undo === true ? { undo: true } : {},
      tell ? { tell, was: wasOf(order) } : {}) };
  }
  /* what he handed over, in units, whichever way it went. It is its own step and its own
     entry, because goods and money move apart: he may deliver before an amount arrives. */
  if (body && body.handover) {
    if (!ROWED.includes(order.status)) return { error: "nothing is handed over on an order that is " + order.status, status: 409 };
    const n = body.handover.units;
    if (typeof n !== "number" || !Number.isFinite(n) || n < 0 || n > order.qty + 0.004)
      return { error: "the units handed over have to be a figure from zero to the " + order.qty + " ordered", status: 400 };
    if (body.handover.from !== undefined && measured(order, body.handover.from, order.moved, 0.0005)) return { error: MOVED_SAYS, status: 409 };
    const ev = { kind: "handover", at, units: n };
    if (MODES.includes(body.handover.mode)) ev.mode = body.handover.mode;
    /* S11 11.9: CLOSE AT WHAT WAS HANDED OVER. A short delivery could never complete: nothing amended the
       size, so it held an open slot and was chased for goods never sent. Closing restates the order at what
       went: the size becomes the units handed over and the goods' total is the figure THE DESK STATES
       (its engine's closeGoods), which this only checks lies between nothing and what was agreed: the
       site prices nothing. The delivery charge stands. Its row is a Correction (src/orders.js). */
    if (body.handover.close === true && n < order.qty - 0.004) {
      if (!(n > 0)) return { error: "nothing was handed over, so there is nothing to close at: cancel it instead", status: 400 };
      if (!PAYABLE.includes(order.status)) return { error: "an order that is " + order.status + " cannot be closed short", status: 409 };
      const t = body.handover.total;
      if (!isNum(t) || t < 0 || t > (+order.total) + 0.004) return { error: "a close states the goods' total, from nothing to the " + (+order.total).toFixed(2) + " agreed", status: 400 };
      ev.close = true;
      ev.total = +t.toFixed(2);
    }
    return { ev };
  }
  /* HIS OFFER on an order whose price they asked for, the goods alone, filed by the desk Worker once it has
     drafted the row at it (never under the floor) and recorded his yes: one live offer an order, a new one replacing the
     old, open OFFER_HOURS. The site keeps the figure and the moment it lapses, bound to the order's product and size, and
     never the digest, which is the desk's. Withdrawn, it is no longer theirs to take. */
  if (body && body.offer !== undefined && reviewing(order, at)) return { error: "your Accept on this order is on its way: if it does not go through, offer again in two minutes", status: 409 };
  if (body && body.offer !== undefined && body.offer && body.offer.kind === "accept") return acceptOfferEv(order, body.offer, at);
  if (body && body.offer !== undefined) {
    const f = body.offer;
    if (!order.price || order.status !== "placed") return { error: "no price was asked for on this order, so there is nothing to offer", status: 409 };
    if (order.price.state === "taken") return { error: "they have taken your offer already", status: 409 };
    if (!["asked", "offered"].includes(order.price.state)) return { error: "the ask is closed: the order stands at its listed price", status: 409 };
    if (!f || typeof f !== "object" || typeof f.id !== "string" || !/^[A-Za-z0-9_|:.-]{1,80}$/.test(f.id) || !isNum(f.total) || !(f.total > 0) || f.total > 1000000
      || typeof f.until !== "string" || !(Date.parse(f.until) > Date.parse(at)))
      return { error: "an offer is a figure for the goods, its own name and when it lapses", status: 400 };
    if (f.delivery !== undefined && (!isNum(f.delivery) || f.delivery > 1000000)
      || f.qty !== undefined && (!isNum(f.qty) || !(f.qty > 0) || f.qty > 1000)
      || f.mode !== undefined && !MODES.includes(f.mode)
      || f.slot !== undefined && f.slot !== null && (typeof f.slot !== "string" || !SLOT_RE.test(f.slot))
      || f.slotSpan !== undefined && f.slotSpan !== null && (typeof f.slotSpan !== "string" || !SPAN_RE.test(f.slotSpan))
      || f.termsChanged !== undefined && typeof f.termsChanged !== "boolean"
      || f.mode !== undefined && (f.delivery === undefined || f.mode === "collect" && f.delivery !== 0 || f.mode === "deliver" && f.delivery < 0)
      || f.mode !== undefined && f.wasMode !== order.mode
      || f.qty !== undefined && f.wasQty !== order.qty
      || f.slot != null && f.mode !== "deliver")
      return { error: "the offer's terms are not valid", status: 400 };
    return { ev: { kind: "offer", at, offer: Object.assign({ id: f.id, total: +f.total.toFixed(2), until: new Date(Date.parse(f.until)).toISOString(),
      product: order.product, qty: order.qty }, f.delivery !== undefined ? { delivery: +f.delivery.toFixed(2) } : {},
      f.qty !== undefined ? { qty: f.qty } : {}, f.mode !== undefined ? { mode: f.mode } : {},
      f.termsChanged === true ? { termsChanged: true } : {},
      f.wasQty !== undefined ? { wasQty: f.wasQty } : {}, f.wasMode !== undefined ? { wasMode: f.wasMode } : {},
      f.slot !== undefined ? { slot: f.slot } : {}, f.slotSpan !== undefined ? { slotSpan: f.slotSpan } : {}) } };
  }
  if (body && body.withdraw === true) {
    /* THEIR YES REACHED THE BOOK FIRST, AND THE EARLIER MOVE WINS, said in words on the Desk's road and on the practice one */
    if (order.price && order.price.state === "taken") return { error: "they said yes before your withdraw reached them: its row is drafted at your offer", status: 409 };
    if (!order.price || order.price.state !== "offered") return { error: "no offer of yours is open on this order", status: 409 };
    return { ev: Object.assign({ kind: "price", at, state: "withdrawn", by: "desk", offer: order.price.offer ? order.price.offer.id : null },
      !(+order.total > 0) && !(+order.paid > 0) ? { cancel: true } : {}) };
  }
  /* WHAT THE BOOK ENDED, THE ORDER ENDS. The return leg (src/orders.js tellSite) sends a row cancelled on the book as the
     order's cancellation, which queues nothing, the row being cancelled already; and a row written off as the order written off, which takes
     it out of every chase and into Ended, or back again when the write-off is undone. Neither while a claim of theirs waits. */
  if (body && body.bookEnd !== undefined) {
    const e = body.bookEnd;
    if (!ROWED.includes(order.status)) return { error: "only an agreed order follows its row's end", status: 409 };
    if (claimWaits(order)) return { error: "a payment they say they sent waits on this order: answer it first, Received or Not found", status: 409 };
    if (e === "cancelled") {
      if ((+order.moved || 0) > 0.0004) return { error: "the goods are already out, so the book's cancellation is not this order's", status: 409 };
      return { ev: { kind: "status", at, status: "cancelled", by: "desk", book: true } };
    }
    if (e === "writtenOff" || e === "restored") {
      if ((e === "writtenOff") === !!order.writtenOff) return { none: true };
      return { ev: { kind: "writeoff", at, on: e === "writtenOff" } };
    }
    return { error: "the book ends an order by a cancellation or a write-off", status: 400 };
  }
  /* WHAT IS PAID OR HANDED OVER, TAKEN BACK, from Salt Admin's Change sheet: the desk drafted
     the Correction of the row at his tap (the engine's lowerTap) and the order comes down with it now, told as changed. The figures are the
     NEW ones, never above what the order holds; a retry that already landed finds nothing to lower and is answered as none (Fable's review) */
  if (body && body.lower !== undefined) {
    const l = body.lower;
    if (!ROWED.includes(order.status)) return { error: "nothing is taken back on an order that is " + order.status, status: 409 };
    if (!l || typeof l !== "object" || Array.isArray(l) || (l.paid === undefined && l.moved === undefined) || (l.tell !== undefined && l.tell !== true)
      || (l.paid !== undefined && (!isNum(l.paid) || l.paid < 0)) || (l.moved !== undefined && (!isNum(l.moved) || l.moved < 0))
      || (l.wasPaid !== undefined && (l.paid === undefined || !isNum(l.wasPaid))) || (l.wasMoved !== undefined && (l.moved === undefined || !isNum(l.wasMoved))))
      return { error: "a take-back names what is paid or handed over after it", status: 400 };
    /* the desk's names what it was measured on (Fable's review): the order already at the figures is the retry, anything else moved is a refusal */
    if (l.wasPaid !== undefined || l.wasMoved !== undefined) {
      const at2 = (v, now, e) => v === undefined || Math.abs(v - (+now || 0)) < e;
      if (at2(l.paid, order.paid, 0.005) && at2(l.moved, order.moved, 0.0005)) return { none: true };
      if (!at2(l.wasPaid, order.paid, 0.005) || !at2(l.wasMoved, order.moved, 0.0005))
        return { error: "the order moved since this take-back was measured: read it again", status: 409 };
    }
    if ((l.paid !== undefined && l.paid > (+order.paid || 0) + 0.004) || (l.moved !== undefined && l.moved > (+order.moved || 0) + 0.0004))
      return { none: true };   /* a payment or handover since: this lower is no longer the order's, and the row heals it */
    const dp = l.paid !== undefined && l.paid < (+order.paid || 0) - 0.004, dm = l.moved !== undefined && l.moved < (+order.moved || 0) - 0.0004;
    if (!dp && !dm) return { none: true };
    if (claimWaits(order)) return { error: "a payment they say they sent waits on this order: answer it first, Received or Not found", status: 409 };
    return { ev: Object.assign({ kind: "lower", at }, dp ? { paid: +l.paid.toFixed(2) } : {}, dm ? { moved: +l.moved.toFixed(3) } : {}, l.tell ? { tell: "changed" } : {}) };
  }
  /* A NEW WINDOW AFTER ACCEPT, on a delivery with goods still to come. Earlier than the one they
     have is told as changed; later (or any window where they asked for as soon as possible, or after the day they wanted) is asked as an offer they
     answer, theirs standing until they say yes. A new one replaces an offer still open. The span is cut to his hours by deskBody. */
  if (body && body.slot !== undefined && body.status === undefined) {
    if (!PAYABLE.includes(order.status)) return { error: "a window is changed on an agreed order, not one that is " + order.status, status: 409 };
    if (order.mode !== "deliver") return { error: "only a delivery has a window", status: 409 };
    if (owedUnits(order) <= 0.004) return { error: "everything on this order is handed over, so it waits for no window", status: 409 };
    if (typeof body.slot !== "string" || !SLOT_RE.test(body.slot) || typeof body.slotSpan !== "string" || !SPAN_RE.test(body.slotSpan))
      return { error: "a window is a day and one hour of it", status: 400 };
    if (order.slot === body.slot && winOpen(order)) return { ev: { kind: "winanswer", at, state: "withdrawn", by: "desk", offer: order.winOffer.id } };
    if (order.slot === body.slot) return { none: true };
    if (winEarlier(order, body.slot)) return { ev: { kind: "window", at, slot: body.slot, slotSpan: body.slotSpan, tell: "changed" } };
    const starts = Date.parse(body.slot.slice(0, 10) + "T00:00:00Z") - 8 * 3600000 + (+body.slot.slice(11, 13)) * 3600000;
    const until = Math.min(Date.parse(at) + OFFER_HOURS * 3600000, starts);   /* never past the window's own start (Fable's review) */
    if (!(until > Date.parse(at))) return { error: "that window has begun: choose another", status: 400 };
    return { ev: { kind: "winoffer", at, offer: { id: "w" + Date.parse(at).toString(36), slot: body.slot, slotSpan: body.slotSpan,
      until: new Date(until).toISOString(), was: order.slot || null, wasSpan: order.slotSpan || null } } };
  }
  /* A READY ORDER GOES BACK TO AGREED while nothing is handed over,
     told as changed; a collection's point goes with it, Ready naming one again */
  if (body && body.back === true && body.status === undefined) {
    if (order.status !== "ready") return { error: "only a ready order goes back to agreed", status: 409 };
    if ((+order.moved || 0) > 0.0004) return { error: "goods are handed over already, so it stays ready: take them back first", status: 409 };
    return { ev: { kind: "back", at, tell: "changed" } };
  }
  if (body && body.winWithdraw === true) {
    if (order.winOffer && order.winOffer.state === "taken") return { error: "they said yes to that window before your withdraw reached them", status: 409 };
    if (!winOpen(order)) return { error: "no window of yours waits on their answer", status: 409 };
    return { ev: { kind: "winanswer", at, state: "withdrawn", by: "desk", offer: order.winOffer.id } };
  }
  /* COUNTER BATCH A: CHANGE POINT, his move on an order waiting at one, with goods still to hand over; its own request id, the same
     checks as Ready's. It makes no ledger stage, and is undone by changing it back. */
  if (body && body.point !== undefined && body.status === undefined) {
    if (!isPointCode(body.point)) return { error: "a point's code is one capital letter and one or two digits", status: 400 };
    if (order.status !== "ready" || order.mode !== "collect") return { error: "only an order ready to collect waits at a point", status: 409 };
    if (owedUnits(order) <= 0.004) return { error: "everything on this order is handed over, so it waits at no point", status: 409 };
    const where = pointAtOf(body);
    if (!where) return Object.assign(refusal("pointUnknown"), { status: 400 });
    if (order.point === body.point && order.pointAt && order.pointAt.lat === where.lat && order.pointAt.lng === where.lng) return { none: true };
    return { ev: { kind: "point", at, point: body.point, pointAt: where } };
  }
  const status = String((body && body.status) || "");
  /* its own states only: a bare NEXT[status] read "constructor" or "__proto__" off Object.prototype, and
     .includes threw on it where any other unknown state is refused */
  if (!Object.hasOwn(NEXT, status)) return { error: "not a state the desk sets", status: 400 };
  /* an open offer freezes the order for him too: he withdraws it first. And an order whose price was asked for
     is agreed only by an offer they took */
  if ((status === "declined" || status === "cancelled") && offerOpen(order, at)) return { error: "an offer is open on this order: withdraw it first", status: 409 };
  if (status === "acknowledged" && order.price && order.price.from === "accept" && offerOpen(order, at)) return { error: "an offer is open on this order, waiting on their answer", status: 409 };
  if (status === "acknowledged" && order.price && order.price.from !== "accept" && ["asked", "offered"].includes(order.price.state)) return { error: "they asked for a price on this order: it is agreed by an offer they take", status: 409 };
  /* Step 1b (his 1.13 and 1.14): READY AGAIN FOR THE REST. A part handed over tells them "We will notify you
     when the rest of your order is ready", so while units are still owed on an order at ready, Ready is his to tap again,
     and it tells them so; with nothing handed over, or nothing left, it stays a state reached once */
  const again = status === "ready" && order.status === "ready" && (+order.moved || 0) > 0 && owedUnits(order) > 0.004;
  if (!again && !NEXT[status].includes(order.status)) return { error: "an order that is " + order.status + " cannot become " + status, status: 409 };
  if (status === "cancelled" && (+order.moved || 0) > 0) return { error: "the goods are already out, so this cannot be cancelled", status: 409 };
  if (status === "cancelled" && claimWaits(order)) return { error: "a payment they say they sent waits on this order: answer it first, Received or Not found", status: 409 };
  /* PAYMENT FIRST (the owner's words of 31 Dec 2026): a delivery, and an order paid in advance, is not made ready until START.share of its goods is
     paid. Its handover is a fact and is still recorded */
  if (status === "ready" && !again && (order.prepay || (body && MODES.includes(body.mode) ? body.mode : order.mode) === "deliver") && startNeed(order, START) > 0) return { error: PAID_FIRST, status: 409 };
  /* Salt Admin's moves (`maker`): Ready only on an acknowledged order. Cancel takes a paid
     order, as the Desk's own does: the fold raises the refund from what was paid. Held here so a retry,
     answered earlier from its request id, is never refused for the order having moved on */
  if (body && body.maker === true && status === "ready" && order.status !== "acknowledged") return { error: "only an acknowledged order can be marked ready", status: 409 };
  /* A DELIVERY THAT CARRIES A CHARGE IS NOT READY TO COLLECT. Ready changed the way and left the charge standing, so the order's row, a delivery by its
     charge, made it a delivery again within minutes and they were told twice. The way and its charge change together, in the Change sheet */
  if (status === "ready" && order.mode === "deliver" && body && body.mode === "collect" && (+order.delivery || 0) > 0.004) return { error: READY_CHARGED, status: 409 };
  /* Step 2: THE PRICE HE SETS ON THIS ONE ORDER is sent at the acknowledgement alone, and at no
     other move: the desk checked it against the floor, and the site prices nothing, so it takes a positive figure to 2 dp */
  if (body && body.total !== undefined && status !== "acknowledged") return { error: "a price is set only when the order is acknowledged", status: 400 };
  if (body && body.total !== undefined && (!isNum(body.total) || !(body.total > 0) || body.total > 1000000)) return { error: "the price set has to be a figure above nothing", status: 400 };
  const ev = { kind: "status", at, status, by: "desk" };
  if (status === "acknowledged" && body && body.mode !== undefined && !MODES.includes(body.mode))
    return { error: "the way is collect or deliver", status: 400 };
  if (status === "acknowledged" && body && body.qty !== undefined && (!isNum(body.qty) || !(body.qty > 0) || body.qty > 1000))
    return { error: "the size has to be a number above zero", status: 400 };
  if ((status === "ready" || status === "acknowledged") && body && MODES.includes(body.mode)) ev.mode = body.mode;
  if (status === "acknowledged" && body && isNum(body.qty)) ev.qty = body.qty;
  /* COUNTER BATCH A: A COLLECTION IS READY AT A POINT. Ready to collect names one of his points and keeps
     its place as it stands now (a snapshot: editing the point later moves no order); Ready again for the rest keeps the one it has
     unless he names another. A point never rides on a delivery, a Decline or a Cancel. */
  if (status === "ready" && (ev.mode || order.mode) === "collect") {
    if (body && body.point !== undefined || !again) {
      if (!body || body.point === undefined) return Object.assign(refusal("pointNeeded"), { status: 400 });
      if (!isPointCode(body.point)) return { error: "a point's code is one capital letter and one or two digits", status: 400 };
      const where = pointAtOf(body);
      if (!where) return Object.assign(refusal("pointUnknown"), { status: 400 });
      ev.point = body.point; ev.pointAt = where;
    }
  } else if (body && body.point !== undefined) return { error: "a point goes only with Ready to collect", status: 400 };
  if (status === "acknowledged" && body && isNum(body.total) && Math.abs(body.total - (+order.total || 0)) > 0.004) ev.total = +body.total.toFixed(2);
  /* delivery is a figure the owner types, at the acknowledgement, because
     that is where the order becomes a row and the row carries the charge inside its total. */
  if (status === "acknowledged") {
    const d = body && typeof body.delivery === "number" && Number.isFinite(body.delivery) && body.delivery >= 0 ? +body.delivery.toFixed(2) : 0;
    ev.delivery = (ev.mode || order.mode) === "deliver" ? d : 0;
    /* V5b2: the desk decides paid in advance at Accept, from the book; its verdict is the order's from then on */
    if (body && typeof body.prepay === "boolean") ev.prepay = body.prepay;
    if (body && body.rwd === "cross") ev.rwd = "cross";   /* the reward word his Accept carries */
    /* their credit his Accept spent, booked on the row as paid and kept here apart from `paid` */
    if (body && isNum(body.credit) && body.credit > 0.004) ev.credit = +Math.min(body.credit, (+(isNum(ev.total) ? ev.total : order.total) || 0) + (+ev.delivery || 0)).toFixed(2);
    /* the window he chose for a delivery that asked for none, its span cut to the hours by deskMove.
       Anything else is left out, never refused: the row is approved already, and the acknowledgement must not stall */
    if (body && typeof body.slot === "string" && SLOT_RE.test(body.slot) && typeof body.slotSpan === "string" && SPAN_RE.test(body.slotSpan)
      && ev.delivery !== undefined && (ev.mode || order.mode) === "deliver"
      && ((!order.slot && !order.wantBy) || (order.price && order.price.state === "taken" && order.price.offer && order.price.offer.slot === body.slot))) {
      ev.slot = body.slot; ev.slotSpan = body.slotSpan;   /* version 2: or the window of the offer they said yes to */
    }
    /* V3: a day or window clears only when this very change makes the way collect; a collect order keeps what it has */
    if (ev.mode === "collect" && order.mode !== "collect") { ev.clearSlot = true; ev.clearWantBy = true; }
  }
  /* S11 11.7: a decline or a cancellation of his carries its reason, which their page reads beside Not taken or
     Cancelled by us; one line, as every line they read is. The desk's relay has put it through siteWords. */
  if (body && typeof body.note === "string" && cleanMsg(body.note, MSG_MAX)) ev.note = cleanMsg(body.note, MSG_MAX);
  /* the reason's key beside its words, on a Decline or a Cancel only, and only one of the four; anything
     else is dropped, never refused, so a retry answered from its request id cannot fail on it */
  if ((status === "declined" || status === "cancelled") && body && WHY_KEYS.includes(body.why)) ev.why = body.why;
  return { ev };
}
/** The keys a turned-away order's reason carries: a place the owner cannot deliver to, a price lapsed or changed, stock
 *  (kept for orders declined with it, though no tile offers it), and the owner's own words. */
export const WHY_KEYS = ["place", "price", "stock", "own"];

/** One event folded into the order (null before a placement). Returns { order, done }, `done` when this
 *  event completed it. The order passed in is changed in place, except by a place or a copy. */
export function applyEvent(order, ev) {
  const at = ev.at;
  let done = false;
  if (ev.kind === "place" || ev.kind === "copy" || ev.kind === "import") return { order: JSON.parse(JSON.stringify(ev.order)), done };
  if (ev.kind === "aclaim") return { order: JSON.parse(JSON.stringify(ev.claim)), done };   /* S6 6.6: an account claim, its own record */
  if (ev.kind === "tsay" || ev.kind === "tmark" || ev.kind === "tseen" || ev.kind === "tpin" || ev.kind === "tedit" || ev.kind === "tcut" || ev.kind === "treact" || ev.kind === "tann") return { order: foldThread(order, ev), done };   /* Step 7: the account's thread */
  if (ev.kind === "popen" || ev.kind === "pjoin" || ev.kind === "pclose") return { order: foldPool(order, ev), done };   /* a group order */
  if (ev.kind === "status") {
    if (ev.replacement) order.replacement = ev.replacement;
    if (ev.mode) { if (ev.mode !== order.mode) delete order.wayHeld; order.mode = ev.mode; }
    if (ev.qty !== undefined) order.qty = ev.qty;
    if (ev.clearSlot) { delete order.slot; delete order.slotSpan; }
    if (ev.clearWantBy) delete order.wantBy;
    if (ev.delivery !== undefined) order.delivery = ev.delivery;
    if (ev.prepay === true) order.prepay = true; else if (ev.prepay === false) delete order.prepay;
    if (ev.rwd === "cross" && order.rwd !== "given") order.rwd = "cross";
    if (isNum(ev.credit)) order.credit = ev.credit;
    if (ev.slot) { order.slot = ev.slot; order.slotSpan = ev.slotSpan; }
    /* Step 2: the goods at the price he set on this order, what they were quoted kept beside it as `asked` */
    if (isNum(ev.total)) { if (order.asked === undefined) order.asked = order.total; order.total = ev.total; }
    order.status = ev.status;
    const h = { at, status: ev.status, by: ev.by };
    if (ev.note) h.note = ev.note;
    if (ev.why) h.why = ev.why;   /* Wave 1, item 1: the reason's key rides the history line, and nowhere else on the order */
    /* the code on the history line, never the place: the history travels whole */
    if (ev.point) { order.point = ev.point; order.pointAt = { lat: ev.pointAt.lat, lng: ev.pointAt.lng }; h.point = ev.point; }
    /* the book cancelled the row already: its cancellation is owed to no one, so the reconcile queues none */
    if (ev.book) { order.queued = Object.assign({}, order.queued || {}, { cancel: "book" }); h.book = true; }
    order.history.push(h);
  } else if (ev.kind === "lower") {
    /* the order holds less, and what the ledger was told with it, so the reconcile books nothing; the payment
       lines stay (the Bill reads one Paid line when they no longer add up). Told as changed, the terms' own was kept for backTo (Fable's review) */
    const q = Object.assign({}, order.queued || {}), was = { paid: +(+order.paid || 0).toFixed(2), moved: +(+order.moved || 0).toFixed(3) };
    if (isNum(ev.paid)) {
      const d = +((+order.paid || 0) - ev.paid).toFixed(2);
      order.paid = ev.paid; q.paid = +Math.max(0, (+q.paid || 0) - d).toFixed(2);
      order.history.push({ at, status: order.status, by: "desk", note: "payment of " + d.toFixed(2) + " taken back" });
    }
    if (isNum(ev.moved)) {
      const d = +((+order.moved || 0) - ev.moved).toFixed(3);
      order.moved = ev.moved; q.moved = +Math.max(0, (+q.moved || 0) - d).toFixed(3);
      if (!(order.moved > 0.0004)) { delete order.movedOn; delete order.movedAt; }
      order.history.push({ at, status: order.status, by: "desk", note: d + " unit taken back" });
    }
    order.queued = q;
    if (ev.tell) order.changed = Object.assign({ at, kind: "changed", lower: true, was: (order.changed && order.changed.was) || wasOf(order) },
      order.changed && !order.changed.lower ? { prev: order.changed } : order.changed && order.changed.prev ? { prev: order.changed.prev } : {},
      isNum(ev.paid) ? { wasPaid: was.paid } : {}, isNum(ev.moved) ? { wasMoved: was.moved } : {});
    if (order.status === "done" && (dueOf(order) > 0.004 || owedUnits(order) > 0.004)) {
      const back = order.history.filter((h) => h && h.status && h.status !== "done").slice(-1)[0];
      order.status = order.moved > 0.0004 ? "ready" : back ? back.status : "ready";
      order.history.push({ at, status: order.status, by: "desk", inner: true, note: "open again: what was taken back leaves it owing" });
    }
    if (order.winOffer && order.winOffer.state === "offered" && !winStands(order)) order.winOffer = Object.assign({}, order.winOffer, { state: "void", voidAt: at });
    done = settle(order, at);
  } else if (ev.kind === "window") {
    /* an earlier window, told; any window offer still open is answered by it */
    const wasSlot = order.slot || null, wasSpan = order.slotSpan || null;
    order.slot = ev.slot; order.slotSpan = ev.slotSpan; delete order.wantBy;
    if (order.winOffer && order.winOffer.state === "offered") order.winOffer = Object.assign({}, order.winOffer, { state: "void", voidAt: at });
    order.changed = Object.assign({ at, kind: "changed", was: (order.changed && order.changed.was) || wasOf(order), wasSlot }, wasSpan ? { wasSpan } : {});
    order.history.push({ at, status: order.status, by: "desk", note: "window moved earlier, to " + ev.slot });
  } else if (ev.kind === "back") {
    order.status = "acknowledged"; delete order.point; delete order.pointAt;
    order.changed = { at, kind: "changed", was: (order.changed && order.changed.was) || wasOf(order), wasReady: true };
    order.history.push({ at, status: "acknowledged", by: "desk", note: "back to agreed", back: true });   /* their page counts Ready from after the mark */
  } else if (ev.kind === "winoffer") {
    order.winOffer = Object.assign({}, ev.offer, { state: "offered", at });
    order.history.push({ at, status: order.status, by: "desk", note: "a later window asked for " + ev.offer.slot });
  } else if (ev.kind === "winanswer") {
    const w = Object.assign({}, order.winOffer || {}, { state: ev.state, [ev.state + "At"]: at });
    if (ev.state === "taken") { order.slot = w.slot; order.slotSpan = w.slotSpan; delete order.wantBy; }
    order.winOffer = w;
    order.history.push({ at, status: order.status, by: ev.by, note: "window " + ev.state });
  } else if (ev.kind === "point") {
    order.point = ev.point; order.pointAt = { lat: ev.pointAt.lat, lng: ev.pointAt.lng };
    order.history.push({ at, status: order.status, by: "desk", point: ev.point, note: "point moved to " + ev.point });
  } else if (ev.kind === "writeoff") {
    if (ev.on) order.writtenOff = at; else delete order.writtenOff;
    order.history.push({ at, status: order.status, by: "desk", inner: true, note: ev.on ? "written off on the book" : "the write-off undone on the book" });
  } else if (ev.kind === "method") {
    order.method = ev.method; order.account = ev.account; order.methodAt = at;
    order.history.push({ at, status: order.status, by: "customer", method: ev.method, account: ev.account });
  } else if (ev.kind === "pay") {
    order.paid = +((+order.paid || 0) + ev.amount).toFixed(2); order.method = ev.method; order.account = ev.account;
    order.payments = (order.payments || []).concat([{ at, amount: +ev.amount.toFixed(2), method: ev.method, account: ev.account }]);
    order.history.push({ at, status: order.status, by: "customer", method: ev.method, account: ev.account, note: "paid " + ev.amount.toFixed(2) });
    done = settle(order, at);
  } else if (ev.kind === "claim") {   /* S6 6.5: their word, waiting for his; paid does not move */
    order.method = ev.method; order.account = ev.account;
    order.payments = (order.payments || []).concat([Object.assign({ at, amount: ev.amount, method: ev.method, account: ev.account, claim: "waiting" }, slipOf(ev))]);
    order.claimed = claimedOf(order);
    order.history.push({ at, status: order.status, by: "customer", method: ev.method, account: ev.account, note: "sent " + ev.amount.toFixed(2) });
  } else if (ev.kind === "verdict" && order.kind === "account") {   /* S6 6.6: his answer to a claim against the account */
    if (order.state === "waiting") { order.state = ev.verdict; order.answered = at; if (ev.covered) order.covered = true;
      order.history.push({ at, by: "desk", note: (ev.verdict === "received" ? "received " : "not found ") + (+order.amount).toFixed(2) }); }
  } else if (ev.kind === "verdict") {   /* S6: his answer to one claim, which keeps its record */
    const p = (order.payments || []).find((x) => x && x.claim === "waiting" && x.at === ev.claim);
    /* S6 11.14: NOT FOUND, IN ONE EVENT: the claim leaves what they say they sent, and its entry's name leaves the claim,
       because that entry is filed rejected and the ledger was never told; paid never moved, so nothing lowers it */
    if (p && ev.covered) {   /* S6 fix: on the book already, so paid, which carries it, never moves, and its entry never lands */
      order.payments = order.payments.map((x) => { if (x !== p) return x; const c = Object.assign({}, x, { claim: "received", covered: true, answered: at }); delete c.queued; return c; });
      order.claimed = claimedOf(order);
      order.history.push({ at, status: order.status, by: "desk", note: "received " + p.amount.toFixed(2) });
      done = settle(order, at);
    } else if (p && ev.verdict === "notfound") {
      order.payments = order.payments.map((x) => { if (x !== p) return x; const c = Object.assign({}, x, { claim: "notfound", answered: at }); delete c.queued; return c; });
      order.claimed = claimedOf(order);
      order.history.push({ at, status: order.status, by: "desk", note: "not found " + p.amount.toFixed(2) });
    } else if (p) {
      order.payments = order.payments.map((x) => (x === p ? Object.assign({}, x, { claim: ev.verdict, answered: at }) : x));
      order.claimed = claimedOf(order);
      order.paid = +((+order.paid || 0) + p.amount).toFixed(2);
      /* a claim already queued told the ledger by its own entry, so the ledger's mark of the money moves with it */
      if (p.queued) order.queued = Object.assign({}, order.queued || {}, { paid: +((+((order.queued || {}).paid) || 0) + p.amount).toFixed(2) });
      order.history.push({ at, status: order.status, by: "desk", note: "received " + p.amount.toFixed(2) });
      done = settle(order, at);
    }
  } else if (ev.kind === "cash") {
    order.paid = +((+order.paid || 0) + ev.amount).toFixed(2);
    /* by the amount, not to what is paid: a claim of theirs not yet queued stays owed to the ledger as their own */
    order.queued = Object.assign({}, order.queued || {}, { paid: +((+((order.queued || {}).paid) || 0) + ev.amount).toFixed(2) });
    if (!order.method) order.method = "cod";
    order.payments = (order.payments || []).concat([{ at, amount: ev.amount, method: "cod", account: null, by: "desk" }]);
    order.history.push({ at, status: order.status, by: "desk", method: "cod", note: "paid " + ev.amount.toFixed(2) + " in cash" });
    done = settle(order, at);
  } else if (ev.kind === "offer" && ev.offer.kind === "accept") {   /* version 2: his Accept, for their yes */
    order.price = { state: "offered", from: "accept", offer: Object.assign({}, ev.offer), offeredAt: at };
    order.history.push({ at, status: order.status, by: "desk", note: "price confirm" });
  } else if (ev.kind === "offer") {   /* his offer, replacing any before it */
    order.price = Object.assign({}, order.price || { state: "asked" }, { state: "offered", offer: Object.assign({}, ev.offer), offeredAt: at });
    order.history.push({ at, status: order.status, by: "desk", note: "price offered " + (+ev.offer.total).toFixed(2) });
  } else if (ev.kind === "price") {   /* their Accept or No thanks, or his withdrawal */
    order.price = Object.assign({}, order.price || {}, { state: ev.state, [ev.state + "At"]: at });
    if (ev.cancel) order.status = "cancelled";   /* past the grid there is no listed price to fall back on */
    order.history.push({ at, status: order.status, by: ev.by, note: "price " + ev.state + (ev.cancel ? ", order cancelled" : "") });
  } else if (ev.kind === "rate") {   /* F10: their stars; nothing else on the order moves */
    order.rating = { stars: ev.stars, at };
  } else if (ev.kind === "rateask") {   /* F10: asked, once, at a slot; the desk's, never on their page */
    order.rateAsk = at;
  } else if (ev.kind === "say") {
    order.msgs = ((order.msgs) || []).concat([Object.assign({ at, by: ev.by, text: ev.text }, ev.pic ? { pic: ev.pic } : {}, ev.pic && docOk(ev.doc) ? { doc: ev.doc } : ev.pic && audOk(ev.aud) ? { aud: ev.aud } : {}, Array.isArray(ev.pics) ? { pics: ev.pics.slice() } : {}, ev.re ? { re: ev.re } : {})]);
  } else if (ev.kind === "sayedit" || ev.kind === "saycut" || ev.kind === "react") {   /* chat step 2c: a line edited, deleted or reacted to */
    foldLine(order, ev);
  } else if (ev.kind === "seen") {   /* chat step 2b: how far a side has read; nothing else on the order moves */
    order.seen = seenAfter(order.seen, ev.by, ev.upto);
  } else if (ev.kind === "mark") {
    const m = ev.mark, q = Object.assign({}, order.queued || {});
    if (m.reviewed === true) { order.reviewed = true; order.reviewedAt = at; }
    if (m.ledgerKey) order.ledgerKey = m.ledgerKey;
    /* item 3A: set once, or moved from the rid it names (decideDesk weighed it; a replay over a moved order changes nothing) */
    if (typeof m.rid === "string" && (!order.rid || order.rid === m.ridWas)) order.rid = m.rid;
    if (typeof m.forFriend === "boolean") order.forFriend = m.forFriend;
    if (m.wayHeld) order.wayHeld = m.wayHeld;
    if (m.rwd === "given") order.rwd = "given"; else if (m.rwd === null && order.rwd === "cross") delete order.rwd;   /* given is terminal */
    /* WHAT THE LEDGER HAS BEEN TOLD OF THE MONEY ONLY RISES (S10 10.2): the reconcile marks what it read, and the
       return leg may have raised the order to the book's figure in the same minute; lowered, the next pass would
       queue the difference a second time. The goods are stated, not added, so their mark is set as read. */
    for (const k of ["ack", "cancel", "close", "redate", "paid", "moved"]) if (m[k] !== undefined) q[k] = k === "paid" ? Math.max(+q.paid || 0, m[k]) : m[k];
    if (m.sync) order.sync = m.sync;
    if (m.quiet) order.quiet = m.quiet;   /* S11 11.6: a line he said needs no reply */
    /* S6 6.5: a claim queued is named by its entry, once; one he has received by then is money the ledger is now told of */
    for (const c of m.claims || []) {
      const p = (order.payments || []).find((x) => x && x.claim && x.at === c.at && !x.queued);
      if (!p) continue;
      order.payments = order.payments.map((x) => (x === p ? Object.assign({}, x, { queued: c.draft }) : x));
      if (p.claim === "received") q.paid = +((+q.paid || 0) + p.amount).toFixed(2);
    }
    order.queued = q;
  } else if (ev.kind === "fix") {
    /* fix 4: the line, the lines of the history written with it (its cash note, and the done it completed), and what
       the ledger was told, all at once; an order the line had completed is open again at the state it held before */
    const f = ev.fix, q = Object.assign({}, order.queued || {}), line = (order.payments || []).find((p) => p && p.at === f.line && (f.undo ? true : p.by === "desk"));
    if (f.undo) {
      /* plan 4: the undo's figures come off what the order holds and what the ledger was told; the line goes, and a line says so */
      if (f.unpay) {
        if (line) order.payments = order.payments.filter((p) => p !== line);
        order.paid = +Math.max(0, (+order.paid || 0) - f.unpay).toFixed(2);
        q.paid = +Math.max(0, (+q.paid || 0) - f.unpay).toFixed(2);
        order.claimed = claimedOf(order);
        order.history.push({ at, status: order.status, by: "desk", note: "payment of " + f.unpay.toFixed(2) + " taken back" });
      }
      if (f.unmove) {
        order.moved = +Math.max(0, (+order.moved || 0) - f.unmove).toFixed(3);
        q.moved = +Math.max(0, (+q.moved || 0) - f.unmove).toFixed(3);
        if (!(order.moved > 0.0004)) { delete order.movedOn; delete order.movedAt; }
        order.history.push({ at, status: order.status, by: "desk", note: f.unmove + " unit taken back" });
      }
    }
    if (line && f.method && !f.undo) {
      order.payments = order.payments.map((p) => (p === line ? Object.assign({}, p, { method: f.method, account: f.account }) : p));
      order.history = order.history.map((h) => (h && h.at === f.line && h.by === "desk" && h.method
        ? Object.assign({}, h, { method: f.method, account: f.account, note: "paid " + (+line.amount).toFixed(2) }) : h));
    }
    if (line && f.unpay && !f.undo) {
      order.payments = order.payments.filter((p) => p !== line);
      order.paid = +Math.max(0, (+order.paid || 0) - line.amount).toFixed(2);
      q.paid = +Math.max(0, (+q.paid || 0) - line.amount).toFixed(2);
      order.history = order.history.filter((h) => !h || h.at !== f.line);
    }
    if (f.unmove && !f.undo) {
      order.moved = 0; q.moved = 0; delete order.movedOn; delete order.movedAt;
      order.history = order.history.filter((h) => !h || !/^[0-9.]+ unit (delivered|collected)$/.test(String(h.note || "")));
    }
    if (f.cancel) {
      order.status = "cancelled"; q.cancel = at;
      order.history.push({ at, status: "cancelled", by: "desk", note: f.cancel, fix: true });   /* Wave 1: goods once sold, not turned away */
    } else if (order.status === "done" && (dueOf(order) > 0.004 || owedUnits(order) > 0.004)) {
      const was = order.history.filter((h) => h && h.status && h.status !== "done").slice(-1)[0];
      order.status = was ? was.status : "ready";
    }
    order.queued = q;
  } else if (ev.kind === "ledger") {
    const q = Object.assign({}, order.queued || {});
    let told = false;
    if (isNum(ev.paid) && ev.paid > (+order.paid || 0) + 0.004) {
      const was = +order.paid || 0;
      order.paid = +ev.paid.toFixed(2); q.paid = order.paid; told = true;
      order.history.push({ at, status: order.status, by: "desk", note: "payment of " + (order.paid - was).toFixed(2) + " recorded" });
    }
    if (isNum(ev.moved) && ev.moved > (+order.moved || 0) + 0.0004) {
      order.moved = +ev.moved.toFixed(3); q.moved = order.moved; told = true;
      order.movedOn = onLive(order, at) ? order.on : klDay(at);   /* plan version 4: an order dated the day of the sale is handed over that day */   /* the day of the LAST handover, as Site orders writes it: the chase's grace runs from it (S12-R1) */
      order.history.push({ at, status: order.status, by: "desk", note: order.moved + " unit " + (order.mode === "deliver" ? "delivered" : "collected") });
    }
    if (isNum(ev.credit) && ev.credit < (+order.credit || 0) - 0.004) {
      order.credit = ev.credit; if (!(order.credit > 0.004)) delete order.credit;
      order.history.push({ at, status: order.status, by: "desk", inner: true, note: "their credit on this order is now " + (+ev.credit).toFixed(2) });
    }
    /* a take-back he rejected under Approve heals by this raise; the Bill's line about it goes with it */
    const c = order.changed;
    if (told && c && c.lower && (c.wasPaid === undefined || Math.abs((+order.paid || 0) - c.wasPaid) < 0.005)
      && (c.wasMoved === undefined || Math.abs((+order.moved || 0) - c.wasMoved) < 0.0005)) { if (c.prev) order.changed = c.prev; else delete order.changed; }
    if (told) { order.queued = q; done = settle(order, at); }
  } else if (ev.kind === "restate") {
    /* never `closed`: that record says the order was closed short, which the customer's page reads as such */
    order.qty = ev.qty; order.total = ev.total; order.delivery = ev.delivery;
    if (ev.mode) { order.mode = ev.mode; if (ev.held) order.wayHeld = ev.held; else delete order.wayHeld; }   /* the way, amended with the charge, and the drafted change it stands on */
    if (order.winOffer && order.winOffer.state === "offered" && !winStands(order)) order.winOffer = Object.assign({}, order.winOffer, { state: "void", voidAt: at });
    /* the newest told change, for their Bill; an undo, or a change that puts the order back as it was before the last one (a change
       he rejected), takes the line away rather than leave it saying what is no longer so (Fable's review) */
    if (ev.undo || backTo(order, ev.qty, ev.total, ev.delivery, order.mode)) delete order.changed;
    else if (ev.tell && ev.was) order.changed = { at, kind: ev.tell, was: ev.was };
    order.history.push({ at, status: order.status, by: "desk", note: "amended to " + ev.qty + " unit, " + ev.total.toFixed(2) + " goods, " + ev.delivery.toFixed(2) + " delivery" + (ev.mode ? ", to " + ev.mode : "") });
    if (ev.book) {
      /* the book's money and goods, and what the ledger has been told of them with it, so the reconcile queues nothing for them */
      const q = Object.assign({}, order.queued || {});
      order.paid = ev.paid; q.paid = ev.paid; order.moved = ev.moved; q.moved = ev.moved; order.queued = q;
      if (order.moved <= 0.0004) { delete order.movedOn; delete order.movedAt; }
      order.history.push({ at, status: order.status, by: "desk", inner: true, note: "the book's figures: " + ev.paid.toFixed(2) + " paid, " + ev.moved + " unit handed over" });
    }
    /* his answer: a completed order keeps Amend, and figures that leave it owing money or goods open it again */
    if (order.status === "done" && (dueOf(order) > 0.004 || owedUnits(order) > 0.004)) {
      const was = order.history.filter((h) => h && h.status && h.status !== "done").slice(-1)[0];
      order.status = order.moved > 0.0004 ? "ready" : was ? was.status : "ready";   /* goods out: it was at Ready */
      order.history.push({ at, status: order.status, by: "desk", inner: true, note: "open again: " + (ev.book ? "the book's figures leave" : "the amendment leaves") + " it owing" });
    }
    done = settle(order, at);
  } else if (ev.kind === "handover") {
    /* a close at what is already out moves nothing, so the handover keeps its day and no handover is written */
    const moves = !(ev.close && order.movedOn && Math.abs(+ev.units - (+order.moved || 0)) < 0.0004);
    if (order.wayHeld && ev.units > (+order.moved || 0) + 0.0004) order.wayHeld = Object.assign({}, order.wayHeld, { out: true });   /* goods gone out this way: while they are out, the change turned down since does not take it back */
    order.moved = +ev.units.toFixed(3);
    if (moves) {
      order.movedOn = onLive(order, at) ? order.on : klDay(at);   /* plan version 4: or the day of the sale he set */
      order.movedAt = at;   /* the moment, for the desk to stamp the Correction with */
    }
    if (ev.mode) order.mode = ev.mode;
    if (order.winOffer && order.winOffer.state === "offered" && !winStands(order)) order.winOffer = Object.assign({}, order.winOffer, { state: "void", voidAt: at });
    if (moves) order.history.push({ at, status: order.status, by: "desk", note: order.moved + " unit " + (order.mode === "deliver" ? "delivered" : "collected") });
    if (ev.close) {   /* S11 11.9: the size and the goods' total restated at what went, the old ones kept */
      order.closed = { at, qty: order.qty, total: order.total };
      order.qty = order.moved; order.total = ev.total;
      order.history.push({ at, status: order.status, by: "desk", note: "closed at " + order.qty + " unit of the " + order.closed.qty + " ordered" });
    }
    done = settle(order, at);
  }
  return { order, done };
}

/* WHAT A MOVE TELLS THE REST OF THE SITE: the shared marks it moves, each [key, value] in the order they
   are written, and whether it wakes the customer. A placement marks new business; every move but the
   desk's own bookkeeping marks a change; a line of theirs marks `last-said`; money in and an order taken
   back mark `last-theirs`, and so does a rating (F10); the ask is the desk's own, and marks nothing; his moves wake
   them, and of theirs only a payment that completes. */
export function marksOf(ev, order) {
  /* chat step 2b: a seen and a pin are bookkeeping too: they mark nothing, so nothing is listed again, rung or reconciled */
  if (ev.kind === "mark" || ev.kind === "copy" || ev.kind === "import" || ev.kind === "rateask" || ev.kind === "tmark" || ev.kind === "popen" || ev.kind === "pjoin" || ev.kind === "pclose"
    || ev.kind === "seen" || ev.kind === "tseen" || ev.kind === "tpin" || ev.kind === "tann" || LINE_KINDS.includes(ev.kind)) return [];   /* chat step 2c: an edit, a delete, a reaction */
  const at = ev.at;
  /* Step 7: a line of theirs on the account's thread wakes him as a line on an order does; it touches no order, so the
     reconcile is not sent to list them */
  if (ev.kind === "tsay") return ev.by === "customer" ? [[LAST_SAID, at]] : [];
  if (ev.kind === "place") return [[LAST_PLACED, at], [LAST_TOUCHED, at]].concat(order && order.msgs && order.msgs.length ? [[LAST_SAID, at]] : []);
  const k = [[LAST_TOUCHED, at]];
  if (ev.kind === "say" && ev.by === "customer") k.push([LAST_SAID, at]);
  if (ev.kind === "pay" || ev.kind === "claim" || ev.kind === "aclaim") k.push([LAST_THEIRS, at + "|pay"]);
  if (ev.kind === "status" && ev.by === "customer") k.push([LAST_THEIRS, at + "|cancel"]);
  if (ev.kind === "rate") k.push([LAST_THEIRS, at + "|rate"]);   /* F10: his minute nudge says a customer rated an order */
  /* their answer to his offer, which his nudge names; taken, the desk's pass drafts its row */
  if (ev.kind === "winanswer" && ev.by === "customer") k.push([LAST_THEIRS, at + "|" + (ev.state === "taken" ? "take" : "pass")]);
  if (ev.kind === "price" && ev.by === "customer") k.push([LAST_THEIRS, at + "|" + (ev.state === "taken" ? "take" : "pass")]);
  return k;
}
/* S12 12.2: WHAT KIND OF NEWS EACH MOVE OF HIS IS, for the banner, whose words are NEWS in stmt/sw.js.
   A handover says delivered or collected by the order's own mode, and "part" while units are still to come. */
const STATUS_NEWS = { done: "complete", declined: "declined", cancelled: "cancelled" };
const handedNews = (o) => (+o.moved > 0 ? (owedUnits(o) > 0.004 ? "part-" : "") + (o.mode === "deliver" ? "delivered" : "collected") : null);
/* Step 1b: WHICH OF A KIND'S SENTENCES IS TRUE NOW. Something still owed that no claim of
   theirs covers; else a claim of theirs waiting on his Received; else paid. Read off the order the move folded into,
   so a Ready or a handover says what the customer's page says at that moment. */
export const payCase = (o) => (dueOf(o) - claimedOf(o) > 0.004 ? "owed" : claimWaits(o) ? "waiting" : "paid");
/* A CHANGE OF HIS TO AN ORDER IS TOLD. A discount
   when they owe less for the same or more units and it does not turn a delivery into a collection; every other change of what they buy is
   "changed". Fewer units, or a free delivery added, says changed: discount is about money alone. */
export function tellOf(order, qty, total, delivery, mode) {
  if (backTo(order, qty, total, delivery, mode)) return "changed";   /* a change put back (one he rejected) is never a discount */
  const before = (+order.total || 0) + (+order.delivery || 0), after = total + delivery;
  const fewer = qty < (+order.qty || 0) - 0.0004, lostDelivery = order.mode === "deliver" && mode === "collect";
  return after < before - 0.004 && !fewer && !lostDelivery ? "discount" : "changed";
}
/* figures that put an order back as it was before its newest told change */
export function backTo(order, qty, total, delivery, mode) {
  const w = order && order.changed && order.changed.was;
  return !!w && Math.abs(qty - w.qty) < 0.0004 && Math.abs(total - w.total) < 0.004 && Math.abs(delivery - w.delivery) < 0.004
    && (mode === "deliver" ? "deliver" : "collect") === w.mode;
}
/* what an order was before a change of its terms, kept on it for their Bill: the size, the goods, the delivery and the way */
export const wasOf = (o) => ({ qty: +o.qty, total: +(+o.total || 0).toFixed(2), delivery: +(+o.delivery || 0).toFixed(2), mode: o.mode === "deliver" ? "deliver" : "collect" });
/* the acknowledgement splits by case: paid in advance (`prepay`, the desk's verdict at Accept, V5b2a) pays now; else on
   credit, due at Ready (V2) */
const ackNews = (o) => (o && (o.prepay || o.mode === "deliver" && startNeed(o, START) > 0) ? "confirmed" : "confirmed-credit");   /* a delivery is not begun until START.share is in, so it asks as plainly */
const readyNews = (o) => "ready-" + (o.mode === "deliver" ? "deliver" : "collect");
/* a handover of all of it takes a case, since delivered or collected is complete only when nothing is owed */
function handedWake(order, o) {
  const k = handedNews(order);
  return k && !k.startsWith("part-") ? { k, o, v: payCase(order) } : { k, o };
}

/* THE WAKE A MOVE SENDS, { k, o }: its kind (S12 12.2) and the order a tap opens, or null for none. Read off the event
   and the order it folded into: a payment the book carried back is "paid", else
   the goods it carried back; a handover names what was handed over; his state, its news; his line, a reply; and a
   payment of theirs that completes the order, complete. A handover of nothing still wakes, with no kind, as it did.
   An order placed on a sheet adds the sheet's id (`s`, onSheet). */
export const wakes = (ev, order, done) => onSheet(wakeOf(ev, order, done), order);
function wakeOf(ev, order, done) {
  const o = (order && order.id) || "";
  if (ev.kind === "import") return null;   /* an older sale's order is born told and wakes nobody */
  if (ev.kind === "ledger") return ev.paid !== undefined ? { k: "paid", o } : handedWake(order, o);
  if (ev.kind === "handover") return handedWake(order, o);
  /* plan 4: a move of his taken back on the book, or a change of terms undone, is told by its own banner, its body the case */
  if ((ev.kind === "fix" && ev.fix && ev.fix.undo) || (ev.kind === "restate" && ev.undo)) return { k: "corrected", o, v: payCase(order) };
  /* a take-back and an earlier window are told as changed; a later window asks their yes */
  if ((ev.kind === "lower" || ev.kind === "window" || ev.kind === "back") && ev.tell === "changed") return { k: "changed", o, v: payCase(order) };
  if (ev.kind === "winoffer") return { k: "confirm", o };
  if (ev.kind === "winanswer") return null;
  /* a change of what they buy, his or the book's, told as changed or a discount */
  if (ev.kind === "restate" && ["changed", "discount"].includes(ev.tell)) return { k: ev.tell, o, v: payCase(order) };
  /* a group order closed tells each joiner; poolClose puts each one's own order in o. A retry that only records what was left wakes nobody */
  if (ev.kind === "pclose") return ev.again ? null : { k: "pool-closed", o: "" };
  /* Step 1b: his reason at Decline or Cancel is the banner's body; his line on the order is, in quotation marks, under
     a banner of its own (its moment names it) */
  if (ev.kind === "status" && ev.by === "desk") {
    if (ev.status === "acknowledged") return { k: ackNews(order), o };
    if (ev.status === "ready") return { k: readyNews(order), o, v: payCase(order) };
    const w = { k: STATUS_NEWS[ev.status], o };
    if (ev.note && (ev.status === "declined" || ev.status === "cancelled")) w.t = ev.note;
    return w;
  }
  if (ev.kind === "say" && ev.by === "desk") return { k: "reply", o, t: ev.text, m: ev.at };
  /* Counter Batch A: a point changed, in fixed words; the banner names no point */
  if (ev.kind === "point") return { k: "point-moved", o };
  /* his offer, its own kind (news.offer): never the figure, the product or a name */
  if (ev.kind === "offer") return { k: ev.offer && ev.offer.kind === "accept" ? "confirm" : "offer", o };
  /* Step 7: his line on the account's thread, its own kind; a tap opens the thread, never an order */
  if (ev.kind === "tsay" && ev.by === "desk") return { k: "message", o: "", t: ev.text, m: ev.at };
  if (ev.kind === "pay" && done) return { k: "complete", o };
  if (ev.kind === "cash") return { k: done ? "complete" : "paid", o };   /* S11 11.8: his cash is their payment received */
  /* S6: his Received, and his Not found (11.14), whose own words the service worker has; an account's claim opens no order */
  if (ev.kind === "verdict") return { k: ev.verdict === "notfound" ? "notfound" : done ? "complete" : "paid", o: order && order.kind === "account" ? "" : o };
  return null;
}

/* THE ORDER IMPORT'S TWO ROADS INTO THE BOOK, refused in its own words with no order book
   bound, since only the book keeps an event under a request id, which is what lets a retry land once. A batch of up to IMPORT_MAX built orders, each answered {id, ok, why?}; the
   Desk builds them (engine/stages.mjs importOf), this file only carries them. */
export const IMPORT_MAX = 20;
const IMPORT_NO_BOOK = "An order import needs the order book.";
export async function importOrders(env, list) {
  if (!onBook(env)) return { error: IMPORT_NO_BOOK, status: 503 };
  if (!Array.isArray(list) || !list.length || list.length > IMPORT_MAX) return { error: "send 1 to " + IMPORT_MAX + " orders", status: 400 };
  const r = await bookMove(env, "import", { orders: list });
  return r.error ? r : { results: r.results };
}
export async function unimportOrders(env, ids) {
  if (!onBook(env)) return { error: IMPORT_NO_BOOK, status: 503 };
  if (!Array.isArray(ids) || !ids.length || ids.length > IMPORT_MAX) return { error: "send 1 to " + IMPORT_MAX + " ids", status: 400 };
  const r = await bookMove(env, "unimport", { ids });
  return r.error ? r : { results: r.results };
}

/** The marks as the desk reads them, one question a minute (/desk/orders/last). */
export async function orderMarks(env) {
  const r = await book(env, "last", {});
  /* the book's ring rides beside its marks (stmt/orderbook.js, the ring); with none rung the Desk rings */
  return Object.assign({ last: r.last, touched: r.touched, said: r.said, theirs: r.theirs },
    r.rung && typeof r.rung === "object" && !Array.isArray(r.rung) && Object.keys(r.rung).length ? { rung: r.rung } : {}, r.pending === true ? { pending: true } : {});
}
/** Every order of one account gone from the book (his test account, unmade), its claims and its thread with them. */
export async function dropOrders(env, u) {
  return (await book(env, "drop", { u })).dropped || 0;
}

/* the books' lights the last publish sealed (`stocklights`, tools/stmt-publish.mjs), read once a placement so the
   book can stamp a pre-order. Unread, missing or malformed is null: no stamp, and never a refusal. */
export async function stockLightsNow(env) {
  try {
    const v = env && env.STMT ? await env.STMT.get("stocklights", "json") : null;
    return v && typeof v === "object" && !Array.isArray(v) ? v : null;
  } catch (e) { return null; }
}

/** The hours with no room left, for a page to leave off its list; the order book counts again at Place. */
export const fullHours = async (env) => (await book(env, "slots", {})).full || [];
export async function placeOrder(env, u, body, by = "customer") {
  /* S4 4.2: the account's list as it stands; a moved list is answered with itself, sealed, for the page to re-open */
  const rec = await accountRecord(env, u), prices = (rec && rec.prices) || null, digest = (prices && prices.digest) || "";   /* the test account's fixture list */
  const moved = (r) => (r.error === PRICES_MOVED ? Object.assign({}, r, { status: 409, prices }) : r);
  /* the grid's steps in the clear beside the stamp; Negotiate needs the order book, whose one step reads their claims */
  const steps = (prices && prices.steps) || null;
  if (body && body.ask === true && !onBook(env)) return Object.assign(refusal("askStore"), { status: 503 });
  /* the Counter's hours as they stand, which a delivery's window is taken against (stmt/window.js); the three reads at once */
  const [hours, lights, off] = await Promise.all([hoursConfig(env), stockLightsNow(env), by === "desk" ? null : booksOff(env)]);
  const rid = ridOf(body), r = await bookMove(env, "place", { u, body, rid, digest, by, steps, hours, lights, off });
  if (r.error) return moved(r);
  return r.again ? { order: r.order, again: true } : { order: r.order };   /* a replay says so, so his route wakes their phone once */
}

export async function replaceOrder(env, u, id, body) {
  if (!onBook(env)) return Object.assign(refusal("amendStore"), { status: 503 });
  const receipt = await bookMove(env, "replacement", { u, id, rid: ridOf(body) });
  if (receipt.error) return receipt;
  if (receipt.order) return { order: receipt.order };
  const account = await accountRecord(env, u);
  if (!account) return Object.assign(refusal("noOrder"), { status: 404 });
  if (!account.live || !body || !body.buildId || account.live.buildId !== body.buildId)
    return Object.assign(refusal("amendPrices"), { status: 409 });
  const digest = account.prices && account.prices.digest || "";
  const replacement = Object.assign({}, body);
  delete replacement.buildId;
  const [hours, lights, off] = await Promise.all([hoursConfig(env), stockLightsNow(env), booksOff(env)]);
  const result = await bookMove(env, "replace", { u, id, body: replacement, rid: ridOf(body), digest, steps: (account.prices && account.prices.steps) || null,
    hours, lights, off });
  if (result.error === PRICES_MOVED) return Object.assign({}, result, { status: 409, prices: account.prices || null });
  return result.error ? result : { order: result.order };
}

/** The customer's own moves: a rail at ready, or a withdrawal before anything is on the road. `down`: the flags the Worker just judged the
 *  account by (payDownKept), carried beside the body and never in it, so the book judges it by the same ones. */
export async function customerMove(env, u, id, action, body, down = null) {
  const r = await bookMove(env, "customer", Object.assign({ u, id, action, body, rid: ridOf(body) }, down ? { down } : {}));
  if (r.error) return r;
  /* a payment that completes the order is the one customer move worth waking the phone for,
     because it is the only one whose answer arrives after they have put the phone down. Every
     other move of theirs happens with the page in front of them. */
  if (r.wake) await wakeCustomer(env, u, r.wake);
  return Object.assign({ order: r.order }, r.unpic ? { unpic: r.unpic } : {}, r.unpics ? { unpics: r.unpics } : {});   /* chat step 3: a photo line deleted, its photo for the Worker to delete (step 5: or an album's) */
}

/* The rail, checked against the pay master, with the one rail his rules withhold: on an order paid in advance (V3),
   since paying at the door is not paying in advance, and while goods are out unpaid. An account is up or down by `down`,
   the flags the pay sheet draws by, so one it offers is one that is taken; with none read, by the flag stmt/pay.js carries. */
function pickRail(order, body, mine, down) {
  const method = String((body && body.method) || "");
  if (!METHODS.includes(method)) return Object.assign(refusal("railNone"), { status: 400 });
  if (method === "cod" && order && order.prepay)
    return Object.assign(refusal("cashPrepay"), { status: 409 });
  /* cash at the door starts no clock: a delivery is paid START.share first, and the rest may be cash */
  if (method === "cod" && order && order.mode === "deliver" && startNeed(order, START) > 0)
    return Object.assign(refusal("cashStart"), { status: 409 });
  if (method === "cod" && hasUnpaidAdvance(mine))
    return Object.assign(refusal("cashWithheld"), { status: 409 });
  let account = null;
  if (method === "transfer" || method === "qr" || method === "jompay") {
    const key = String((body && body.account) || "");
    const a = PAY_ACCOUNTS.find((x) => x.key === key && !isDown(x, down));
    if (!a || !a[method]) return Object.assign(refusal("railAccount"), { status: 400 });
    account = a.key;
  } else if (method === "tngbiz") {
    const a = PAY_ACCOUNTS.find((x) => x.key === "tngbiz" && !isDown(x, down) && x.qr);
    if (!a) return Object.assign(refusal("tngOff"), { status: 400 });
    account = a.key;
  }
  return { method, account };
}

/* BOTH SIDES COMPLETE IS `done`, AND NOBODY TAPS IT. Paid in full and handed over in full,
   whichever arrives second, and the customer is told the words he chose. */
function settle(order, at) {
  if (!PAYABLE.includes(order.status)) return false;
  if (dueOf(order) > 0.004 || owedUnits(order) > 0.004) return false;
  order.status = "done";
  order.history.push({ at, status: "done", by: "site" });
  return true;
}

/* a window sent with the acknowledgement, its span the part inside the hours read now; one wholly outside them
   is his choice and stands whole; one already past is left off. Its own span is never taken from the desk. */
async function ackSlot(env, body) {
  const b = Object.assign({}, body), now = Date.now();
  delete b.slot; delete b.slotSpan;
  const t = slotTake(body.slot, await hoursConfig(env), now), k = t.error ? slotTake(body.slot, null, now) : t;
  return k.error ? b : Object.assign(b, { slot: k.slot, slotSpan: k.span });
}
/* VERSION 2: HIS ACCEPT FOR THEIR YES, on a placed order with no ask of theirs, or one whose offer for their yes is closed; the
   whole order as he would agree it, bound to its product and size, and its window's span cut to the hours by deskMove */
function acceptOfferEv(order, f, at) {
  if (!order || order.status !== "placed") return { error: "only a placed order is agreed", status: 409 };
  const p = order.price;
  if (p && (p.from === "accept" ? p.state === "taken" || offerOpen(order, at) : !["passed", "withdrawn"].includes(p.state)))
    return { error: "an offer or an ask is open on this order", status: 409 };
  const qty = f.qty === undefined ? order.qty : f.qty, mode = f.mode === undefined ? order.mode : f.mode;
  const deliver = mode === "deliver";
  if (typeof f.id !== "string" || !/^[A-Za-z0-9_|:.-]{1,80}$/.test(f.id) || !isNum(f.total) || !(f.total > 0) || f.total > 1000000
    || !isNum(f.delivery) || f.delivery < 0 || (!deliver && f.delivery !== 0) || !isNum(qty) || !(qty > 0) || qty > 1000 || !MODES.includes(mode)
    || f.wasQty !== undefined && f.wasQty !== order.qty || f.wasMode !== undefined && f.wasMode !== order.mode
    || typeof f.until !== "string" || !(Date.parse(f.until) > Date.parse(at)))
    return { error: "an offer for their yes is a figure for the goods, a delivery charge, its own name and when it lapses", status: 400 };
  if (f.slot != null && (!deliver || typeof f.slot !== "string" || !SLOT_RE.test(f.slot) || typeof f.slotSpan !== "string" || !SPAN_RE.test(f.slotSpan)))
    return { error: "a window is a day and one hour of it, on a delivery", status: 400 };
  return { ev: { kind: "offer", at, offer: { id: f.id, kind: "accept", total: +f.total.toFixed(2), delivery: +f.delivery.toFixed(2),
    slot: f.slot || null, slotSpan: f.slot ? f.slotSpan : null, until: new Date(Date.parse(f.until)).toISOString(), product: order.product, qty, mode,
    termsChanged: true, wasQty: f.wasQty === undefined ? order.qty : f.wasQty, wasMode: f.wasMode === undefined ? order.mode : f.wasMode } } };
}
/* THE DRAFTED CHANGE AN ORDER'S WAY STANDS ON (src/orders.js wayOwed), the desk's bookkeeping and never the customer's: the tap's moment, the way
   before it, the way it made. A way set by anything else takes it off */
const heldOk = (h, now) => !!h && typeof h.at === "string" && Number.isFinite(Date.parse(h.at)) && MODES.includes(h.was) && MODES.includes(h.now) && (now === undefined || h.now === now);
const heldOf = (h) => ({ at: h.at.slice(0, 40), was: h.was, now: h.now, ...(h.out === true ? { out: true } : {}) });
export const PAID_FIRST = "60% of this order is paid first: record its payment, then mark it ready";
export const READY_CHARGED = "this delivery carries a charge: make it a collection in the Change sheet first, then mark it ready";
const NEXT = { acknowledged: ["placed"], ready: ["acknowledged", "placed"], done: ["ready", "acknowledged"],
  declined: OPEN_STATES, cancelled: OPEN_STATES };

/** A desk move's body as the order book takes it: an acknowledgement's window and an offer's, each with its span cut to the Counter's
 *  hours (ackSlot). One road for a real order (deskMove) and an example one (the test surface, stmt/maker.js). Returns { body } or
 *  { error, status }. */
export async function deskBody(env, body) {
  if (body && body.status === "acknowledged" && body.slot !== undefined) body = await ackSlot(env, body);
  /* a new window after Accept, its span cut to the hours; one already past is refused */
  if (body && body.status === undefined && body.slot !== undefined) {
    const s = await ackSlot(env, body);
    if (!s.slot) return { error: "that window has passed: choose another", status: 400 };
    body = s;
  }
  if (body && body.offer && body.offer.slot) {
    const s = await ackSlot(env, { slot: body.offer.slot });
    if (!s.slot) return { error: "that window has passed: choose another", status: 400 };
    body = Object.assign({}, body, { offer: Object.assign({}, body.offer, { slot: s.slot, slotSpan: s.slotSpan }) });
  }
  return { body };
}

/** The owner's moves, from the phone through the desk's Worker. Every change wakes the customer. */
export async function deskMove(env, u, id, body, pointAt, admin) {
  const shaped = await deskBody(env, body);
  if (shaped.error) return shaped;
  body = shaped.body;
  /* the point's place rides beside the body, never in it: the request kept under the id is the body, and a retry is
     answered from it before the place is looked at (Counter Batch A) */
  const r = await bookMove(env, "desk", Object.assign({ u, id, body }, pointAt !== undefined ? { pointAt } : {}, actedBy(admin)));
  if (r.error) return r;
  /* chat step 4: his photo line deleted names its photo, for the Worker to delete */
  const unpic = Object.assign(r.unpic ? { unpic: r.unpic } : {}, r.unpics ? { unpics: r.unpics } : {});
  if (!r.wake) return Object.assign({ order: r.order }, r.again ? { again: true } : {}, unpic);
  const push = await wakeCustomer(env, u, r.wake);
  return Object.assign({ order: r.order, push }, unpic);
}

/* ---- A CLAIM AGAINST THE ACCOUNT ----------------------------
 * What they owe on rows he entered on the desk has no order to claim it on, so "I have sent it" is also said
 * against the ACCOUNT: its own record, NEVER AN ORDER and never touching one, in its own table in the order book,
 * where it is appended as its own event like every move. { id, u, kind:
 * "account", at, amount, method, account, state, history }: waiting until his Received or Not found, which the desk
 * draws against the engine's oldest-first allocation of the rows (S11 11.15). Cash is never theirs to declare. The
 * site knows no book, so it cannot weigh the figure against what is owed: the desk does, row by row. */
export const CLAIM_ID_RE = /^a[0-9]{14}-[a-z0-9]{1,8}$/;
export const isClaimId = (id) => CLAIM_ID_RE.test(String(id || ""));
const MAX_CLAIMS = 5;
/** Their claim against the account, checked. `waiting` is their claims still waiting. `down`: as customerMove's.
 *  Returns { ev } or { error, status }. */
export function decideAccountClaim(u, body, waiting, at, down = null) {
  const amount = body && body.amount;
  if (!isNum(amount) || amount <= 0 || amount > 1000000) return Object.assign(refusal("claimHowMuch"), { status: 400 });
  if (String((body && body.method) || "") === "cod") return Object.assign(refusal("payCash"), { status: 409 });
  const r = pickRail(null, body, [], down);
  if (r.error) return r;
  if (waiting.length >= MAX_CLAIMS) return Object.assign(refusal("claimsMax", { n: waiting.length }), { status: 409 });
  const claim = { id: "a" + mintOrderId(at), u, kind: "account", at, amount: +amount.toFixed(2), method: r.method, account: r.account,
    state: "waiting", history: [{ at, by: "customer", note: "sent " + amount.toFixed(2) }] };
  Object.assign(claim, slipOf(body));
  return { ev: { kind: "aclaim", at, claim } };
}
/* what their page is handed: `claim` carries the state again, the word an order's claim uses (agreed with the page) */
export const claimView = (c) => ({ id: c.id, at: c.at, amount: c.amount, method: c.method, account: c.account, state: c.state, claim: c.state,
  answered: c.answered || undefined, slip: c.slip || undefined });
/** Their claims against the account, newest first. */
export const claimsOf = async (env, u) => (await book(env, "claims", { u })).claims || [];
/** Every account claim still waiting, or all of them with `all`: the desk's read. */
export async function allClaims(env, all) {
  const list = (await book(env, "claims", {})).claims || [];
  return all ? list : list.filter((c) => c.state === "waiting");
}
/** His answer to a claim against the account, at the figure the desk showed him. Returns { ev } or { error, status }. */
export function decideClaimDesk(claim, body, at) {
  if (!claim) return { error: "no such claim", status: 404 };
  const v = body && body.verdict;
  if (!v || !VERDICTS.includes(v.kind)) return { error: "a claim is answered received or not found", status: 400 };
  if (claim.state !== "waiting") return { error: "that claim is answered already", status: 409 };
  if (!isNum(v.amount) || Math.abs(v.amount - claim.amount) > 0.004) return { error: "that claim is " + (+claim.amount).toFixed(2) + ", not " + (isNum(v.amount) ? v.amount.toFixed(2) : "a figure"), status: 409 };
  if (v.covered === true && v.kind !== "received") return { error: "only a claim received can be on the book already", status: 400 };
  return { ev: Object.assign({ kind: "verdict", at, verdict: v.kind, claim: claim.id, amount: claim.amount }, v.covered === true ? { covered: true } : {}) };
}
/* S6 11.14 (D7, D10): NOT FOUND IS ONE EVENT IN THE ORDER BOOK, never a record read, changed and written back whole, which is
   what the judges ruled out for a figure that falls. */
/** POST /desk/claims/<u>/<id> {verdict}: his Received or Not found on a claim against the account; it wakes them. */
export async function deskClaim(env, u, id, body, admin) {
  const r = await bookMove(env, "adesk", Object.assign({ u, id, body }, actedBy(admin)));
  if (r.error) return r;
  return { claim: r.order, push: r.wake ? await wakeCustomer(env, u, r.wake) : null };
}

/** POST /account/claim: their word that they sent a figure against the account. A retry under its id lands once. `down`: as customerMove's. */
export async function claimAccount(env, u, body, down = null) {
  const r = await bookMove(env, "aclaim", Object.assign({ u, body, rid: ridOf(body) }, down ? { down } : {}));
  return r.error ? r : { claim: r.order };
}

export const klDay = (iso) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kuala_Lumpur" });

/* ---- F4: THE RESTOCK DATE ------------------------------------------------------------
 * KV `expected`, {<book>: "YYYY-MM-DD"}: the day he expects each book's next lot, set from the desk's Enter. It holds no
 * figure and no name; the publish reads it and seals it with the light. `on` null clears a book; a day in the past is
 * refused, a real calendar day within a year is kept, and a day already passed is dropped from the map at every set. */
/** The days today or ahead (Kuala Lumpur), a passed one dropped: what every read answers and what a write keeps. */
export function expectedLive(cur, at) {
  const today = klDay(at || new Date().toISOString()), next = {};
  for (const [k, v] of Object.entries(cur && typeof cur === "object" ? cur : {})) if (typeof v === "string" && v >= today) next[k] = v;
  return next;
}
export function expectedSet(cur, product, on, at) {
  const today = klDay(at || new Date().toISOString());
  if (typeof product !== "string" || !/^[a-z][a-z0-9]{0,15}$/.test(product)) return { error: "name a book" };
  const next = expectedLive(cur, at);
  if (on === null) { delete next[product]; return { expected: next }; }
  if (typeof on !== "string" || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(on) || klDay(on + "T04:00:00Z") !== on) return { error: "send the day as YYYY-MM-DD, or null to clear" };
  if (on < today) return { error: "that day has passed" };
  if (Date.parse(on) - Date.parse(today) > 366 * 864e5) return { error: "that is more than a year ahead" };
  next[product] = on;
  return { expected: next };
}

/* ---- STEP 7: THE ACCOUNT'S THREAD (one thread per account) -----------------------------------
 * A question that is about no one order has somewhere to go: one thread an account, beside the order threads, which it
 * copies. { id: "thread", u, kind: "thread", at, msgs[], quiet? }: each line { at, by, text }, 200 characters, the
 * last 200 lines kept. Theirs are capped at 100 a Kuala Lumpur day (20 until 27 Dec 2026), counted by `at`; his are not. His No reply needed is
 * `quiet`, the moment of their line it answers, as on an order. IT NEVER RIDES INTO A LEDGER NOTE: nothing that
 * queues an entry reads it. IN THE ORDER BOOK ONLY: its own table and its own events (oid `thread`); with no order
 * book bound the thread is paused, never kept anywhere else.
 * A -R bucket and a guest board have no session, so no thread; a test account's lives in its fixture. */
export const THREAD_ID = "thread";
export const THREAD_KEEP = 200;
export const THREAD_DAY_CAP = 100;
export const isThreadId = (id) => id === THREAD_ID;
/* AN ANNOUNCEMENT IS HIS LINE on each chosen customer's thread, sent from Salt Admin
   one customer at a time under the announcement's own request id (so a retry lands once on each), and kept on the line as `ann`, that id, which their
   page sees only as true. It is a line like any of his: they can reply, react and quote it. The book refuses it to a customer whose Announcements
   switch is off (`annOff` on their thread, the moment they turned it off, theirs alone to set) and past ANN_DAY on one Kuala Lumpur day or ANN_WEEK in
   the last seven days, counted by the announcements on their thread and those he deleted (`annCut`, their moments, kept eight days), so no page can
   send more and a delete never makes room for another. */
export const ANN_DAY = 1;
export const ANN_WEEK = 2;
export const ANN_WEEK_MS = 7 * 864e5;
export const ANN_KEEP_MS = 8 * 864e5;
/* his announcements on a thread that still stand, and the reason the book would refuse one more at `at` (a refusal's code), or "" */
export const annLines = (t) => ((t && t.msgs) || []).filter((m) => m && m.by === "desk" && typeof m.ann === "string");
export const annRoom = (t, at) => {
  if (t && t.annOff) return "annOff";
  const a = annLines(t).map((m) => String(m.at)).concat((t && Array.isArray(t.annCut) ? t.annCut : []).map(String)), day = klDay(at), now = Date.parse(at);
  if (a.filter((m) => klDay(m) === day).length >= ANN_DAY) return "annToday";
  if (a.filter((m) => now - Date.parse(m) < ANN_WEEK_MS).length >= ANN_WEEK) return "annWeek";
  return "";
};
/* their lines on the thread on one Kuala Lumpur day, which the cap counts */
export const threadToday = (t, at) => ((t && t.msgs) || []).filter((m) => m && m.by === "customer" && klDay(m.at) === klDay(at)).length
  + ((t && t.cut) || []).filter((c) => klDay(c) === klDay(at)).length;   /* chat step 2c: and the lines of theirs that day they deleted */
/** A line on the thread, theirs (`by` "customer") or his ("desk"), or his No reply needed. Returns { ev }, { none } or
 *  { error, status }. */
export function decideThread(thread, body, by, at, u) {
  /* chat step 2b: a side has seen the other's lines, alone in its body; the moment is the book's (seenUpto), a repeat none */
  if (body && body.seen !== undefined) {
    if (body.seen !== true || ["text", "message", "noReply", "pin", "re", "edit", "del", "react", "emoji", "pic", "pics", "ann", "annOff"].some((k) => body[k] !== undefined)) return { error: "seen is true and goes alone", status: 400 };
    const side = by === "desk" ? "desk" : "customer";
    if (!seenLid(body.upto, side)) return SEEN_LID;
    const upto = seenUpto(thread, side, body.upto);
    return upto ? { ev: { kind: "tseen", at, by: side, upto, u: String(u || (thread && thread.u) || "") } } : { none: true };
  }
  /* chat step 2b: his pin on their chat, the Desk's own and never on their page; the same pin again is none */
  /* chat step 4: his photo on their chat, its id alone beside its request id, his line with the words "Photo" */
  /* chat step 5: or his album, its ids alone beside its request id */
  /* chat step 5: or his PDF, its id and the bytes sealed beside its request id; or his voice note, its id and its length */
  if (by === "desk" && body && (body.pic !== undefined || body.pics !== undefined)) {
    if (Object.keys(body).some((k) => k !== "pic" && k !== "pics" && k !== "doc" && k !== "aud" && k !== "rid")) return PIC_ALONE;
    const pic = picOf(body);
    if (pic.error) return pic;
    return { ev: Object.assign({ kind: "tsay", at, by: "desk", text: picText(pic), u: String(u || (thread && thread.u) || "") }, picOn(pic)) };
  }
  if (by === "desk" && body && body.pin !== undefined) {
    if (typeof body.pin !== "boolean" || ["message", "noReply", "re", "upto", "edit", "del", "react", "emoji", "ann", "annOff"].some((k) => body[k] !== undefined)) return { error: "pin is true or false and goes alone", status: 400 };
    return !!(thread && thread.pin) === body.pin ? { none: true } : { ev: { kind: "tpin", at, on: body.pin, u: String(u || (thread && thread.u) || "") } };
  }
  /* chat step 2c: an edit of a line of one's own (theirs in `text`, his in `message`), a delete of one, a reaction on any line, each alone beside
     what it needs */
  if (body && (body.edit !== undefined || body.del !== undefined || body.react !== undefined || body.emoji !== undefined)) {
    const side = by === "desk" ? "desk" : "customer", words = side === "desk" ? "message" : "text";
    const act = body.edit !== undefined ? "edit" : body.del !== undefined ? "del" : "react";
    const keys = { edit: ["edit", words, "rid"], del: ["del", "rid"], react: ["react", "emoji", "rid"] }[act];
    if (Object.keys(body).some((k) => !keys.includes(k))) return { error: "an edit, a delete or a reaction goes alone", status: 400 };
    const d = decideLine(thread, act, body[act], { text: body[words], emoji: body.emoji }, side, at, true, null);
    if (d.ev) d.ev.u = String(u || (thread && thread.u) || "");
    return d;
  }
  /* Tell customers: their Announcements switch, alone beside its request id; theirs only, and the same again is none */
  if (body && body.annOff !== undefined) {
    if (by === "desk" || typeof body.annOff !== "boolean" || Object.keys(body).some((k) => !["annOff", "rid"].includes(k)))
      return { error: "the announcements switch is theirs, true or false and alone", status: 400 };
    return !!(thread && thread.annOff) === body.annOff ? { none: true } : { ev: { kind: "tann", at, off: body.annOff, u: String(u || (thread && thread.u) || "") } };
  }
  /* Tell customers: his announcement is one message of his under its request id, quoting nothing, and only where the switch and the limits leave room */
  if (body && body.ann !== undefined) {
    if (by !== "desk" || body.ann !== true || body.re !== undefined || body.noReply !== undefined || !ridOf(body))
      return Object.assign(refusal("annBad"), { status: 400 });
    const room = annRoom(thread, at);
    if (room) return Object.assign(refusal(room, room === "annWeek" ? { n: ANN_WEEK } : undefined), { status: 409 });
  }
  if (by === "desk" && body && body.noReply === true) {
    const m = (thread && thread.msgs) || [], l = m[m.length - 1];
    if (!l || l.by !== "customer") return { none: true };
    return { ev: { kind: "tmark", at, quiet: String(l.at).slice(0, 40) } };
  }
  /* chat step 3: a photo of theirs in place of the words, its id alone (stmt/photo.js takePhoto), recorded as the words "Photo" */
  const pic = by === "desk" ? null : picOf(body);
  if (pic && pic.error) return pic;
  const text = pic ? picText(pic) : cleanMsg(body && (by === "desk" ? body.message : body.text), MSG_MAX);
  if (!text) return Object.assign(refusal("sayEmpty"), { status: 400 });
  if (by !== "desk" && threadToday(thread, at) >= THREAD_DAY_CAP) return Object.assign(refusal("threadCap", { n: THREAD_DAY_CAP }), { status: 409 });
  const q = quoteOf(thread && thread.msgs, body && body.re);   /* chat step 2a: the line it answers, looked up on this thread */
  if (q === null) return Object.assign(refusal("reBad"), { status: 400 });
  return { ev: Object.assign({ kind: "tsay", at, by: by === "desk" ? "desk" : "customer", text, u: String(u || (thread && thread.u) || "") }, picOn(pic), q ? { re: q } : {},
    by === "desk" && body.ann === true ? { ann: ridOf(body) } : {}) };
}
function foldThread(t, ev) {
  t = t ? JSON.parse(JSON.stringify(t)) : { id: THREAD_ID, u: ev.u || "", kind: "thread", at: ev.at, msgs: [] };
  if (ev.kind === "tmark") { t.quiet = ev.quiet; return t; }
  /* chat step 2b: a seen and a pin append no line and leave the thread's moment, which orders his list, where it was */
  if (ev.kind === "tseen") { t.seen = seenAfter(t.seen, ev.by, ev.upto); return t; }
  if (ev.kind === "tpin") { if (ev.on) t.pin = ev.at; else delete t.pin; return t; }
  /* Tell customers: their switch, a moment kept while it is off; a thread it makes has no line, so no moment on either page */
  if (ev.kind === "tann") { if (ev.off) t.annOff = ev.at; else delete t.annOff; return t; }
  /* chat step 2c: an edit, a delete, a reaction: the line changes, and the thread's moment, which orders his list, stays where it was */
  if (ev.kind === "tedit" || ev.kind === "tcut" || ev.kind === "treact") return foldLine(t, ev);
  t.msgs = (t.msgs || []).concat([Object.assign({ at: ev.at, by: ev.by, text: ev.text }, ev.pic ? { pic: ev.pic } : {}, ev.pic && docOk(ev.doc) ? { doc: ev.doc } : ev.pic && audOk(ev.aud) ? { aud: ev.aud } : {}, Array.isArray(ev.pics) ? { pics: ev.pics.slice() } : {}, ev.re ? { re: ev.re } : {}, typeof ev.ann === "string" ? { ann: ev.ann } : {})]).slice(-THREAD_KEEP);
  t.at = ev.at;
  return t;
}
/** What their page is handed: the lines, never whose or his marks. */
export const threadView = (t) => Object.assign({ at: (t && t.msgs && t.msgs.length && t.at) || null, msgs: ((t && t.msgs) || []).map(lineView) },
  /* chat step 2b: how far each side has read, two moments; his pin and his No reply needed stay his, and messages a pin made with no line
     have no moment on their page (Fable's review L1) */
  t && t.seen ? { seen: Object.assign({}, typeof t.seen.customer === "string" ? { customer: t.seen.customer } : {}, typeof t.seen.desk === "string" ? { desk: t.seen.desk } : {}) } : {},
  /* Tell customers: their own switch, off or not, never the moment */
  t && t.annOff ? { annOff: true } : {});
const threadOff = () => Object.assign(refusal("threadOff"), { status: 503 });
/** Their thread, or null for none yet; null with no order book bound, as none is kept elsewhere. */
export async function threadOf(env, u) {
  if (!onBook(env)) return null;
  const r = await book(env, "thread", { u });
  return (r && r.thread) || null;
}
/** One customer's orders, claims and thread, what GET /orders hands their page: ONE round trip to the book (*  it was three, `ordersOf`, `claimsOf` and `threadOf`, every ten seconds for every open page), each list exactly what its
 *  own reader answers. */
export async function accountBook(env, u) {
  const r = await book(env, "mine", { u });
  return { orders: (r && r.orders) || [], claims: (r && r.claims) || [], thread: (r && r.thread) || null };
}
/** Every account's thread, newest first: the desk's read. */
export async function allThreads(env) {
  if (!onBook(env)) return [];
  const r = await book(env, "thread", {});
  return (r && r.threads) || [];
}
/** POST /thread {text, rid}: a line of theirs. A retry under its id lands once. */
export async function sayThread(env, u, body) {
  if (!onBook(env)) return threadOff();
  const r = await bookMove(env, "tsay", { u, body, rid: ridOf(body) });
  return r.error ? r : Object.assign({ thread: r.order }, r.unpic ? { unpic: r.unpic } : {}, r.unpics ? { unpics: r.unpics } : {});
}
/** POST /desk/threads/<u> {message} or {noReply}: his line, which wakes them, or his No reply needed. */
export async function deskThread(env, u, body, admin) {
  if (!onBook(env)) return threadOff();
  if (body && body.rid !== undefined && !ridOf(body)) return { error: "Invalid reply request id.", status: 400 };
  const r = await bookMove(env, "tdesk", Object.assign({ u, body, rid: ridOf(body) }, actedBy(admin)));
  if (r.error) return r;
  return Object.assign({ thread: r.order, push: r.wake ? await wakeCustomer(env, u, r.wake) : null }, r.unpic ? { unpic: r.unpic } : {}, r.unpics ? { unpics: r.unpics } : {});
}

/* ---- THE POOL, A GROUP ORDER ---------------------------------------------------------------
 * He opens one for a product and a size with a target in units; a customer joins at their own sealed list price for that
 * size, COLLECT ONLY; it closes when HE taps Close, never on reaching the target (D2), and then each joined order goes
 * to the acknowledgement like any other (stmt/maker.js). { id, kind: "pool", at, product, q, target, closesOn?, state:
 * "open" | "closed", closedAt?, closeLeft?, joins: [{ u, oid, at }] }. THE UNITS IN ARE NEVER STORED: they are the live
 * joined orders' sizes, a cancelled or declined join leaving them, so no figure can be left behind by a move on an order.
 * IN THE ORDER BOOK ONLY, as the account's thread is: its own table (u is empty) and its own events under the pool's id;
 * with no order book bound it is refused (POOL_NO_BOOK). A JOIN IS ONE STEP: the order and the join are appended together or not at all. */
export const POOL_ID_RE = /^p[0-9]{14}-[a-z0-9]{1,8}$/;
export const isPoolId = (id) => POOL_ID_RE.test(String(id || ""));
export const POOL_NO_BOOK = "A group order needs the order book.";
export const POOL_SHOWN_DAYS = 14;
const poolNoBook = () => ({ error: POOL_NO_BOOK, status: 503 });
/** a joined order that still stands: one withdrawn or declined is out of the pool */
export const joinLive = (o) => !!o && !["cancelled", "declined"].includes(o.status);
/** the units in, read live: `orderOf(u, oid)` is the joined order */
export const poolUnits = (p, orderOf) => +((p.joins || []).reduce((n, j) => { const o = orderOf(j.u, j.oid); return n + (joinLive(o) ? +o.qty || 0 : 0); }, 0)).toFixed(3);
/** Opening one: a product, a size, a target of at least that size, and the day it closes if he sets one. Returns { ev } or { error, status }. */
export function decidePoolOpen(body, at) {
  const fields = ["product", "q", "target", "closesOn"];
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some((k) => !fields.includes(k)))
    return { error: "a group order is a product, a size, a target and, if you like, the day it closes", status: 400 };
  if (!productWord(String(body.product || ""))) return { error: "the product is not one the list carries", status: 400 };
  if (!isNum(body.q) || !(body.q > 0) || body.q > 1000) return { error: "the size has to be a number above zero", status: 400 };
  if (!isNum(body.target) || body.target < body.q || body.target > 100000) return { error: "the target has to be at least the size", status: 400 };
  const closes = body.closesOn === undefined || body.closesOn === null || body.closesOn === "";
  if (!closes && wantByFault(body.closesOn, at)) return { error: "the closing day is from tomorrow to " + WANT_DAYS + " days on", status: 400 };
  const pool = Object.assign({ id: "p" + mintOrderId(at), kind: "pool", at, product: body.product, q: body.q, target: body.target, state: "open", joins: [] },
    closes ? {} : { closesOn: body.closesOn });
  return { ev: { kind: "popen", at, pool } };
}
/** A customer joining: `mine` is their orders, `body` is { q, total, unit, forFriend, digest }. One twice is refused, one after the
 *  close, and one with no such pool. Returns { place } for the order the join makes, or { error, status }. */
export function decidePoolJoin(u, pool, body, mine, at, digest, by = "customer", ctx = {}) {
  if (!pool) return Object.assign(refusal("poolNone"), { status: 404 });
  if (pool.state !== "open") return Object.assign(refusal("poolClosed"), { status: 409 });
  if ((mine || []).some((o) => o.pool === pool.id && joinLive(o))) return Object.assign(refusal("poolTwice"), { status: 409 });
  if (!body || typeof body !== "object" || body.q !== pool.q) return { error: "the size is not this group order's", status: 400 };
  const placed = decidePlace(u, { product: pool.product, qty: pool.q, mode: "collect", total: body.total, unit: body.unit,
    forFriend: body.forFriend === true, pool: pool.id, digest: body.digest }, (mine || []).filter((o) => OPEN_STATES.includes(o.status)), at, digest, by, pool, ctx);
  if (placed.error) return Object.assign({ status: 400 }, placed);
  return { place: placed.ev };
}
/** His Close: the pool closed once, its joiners to be acknowledged. A close of a closed pool changes nothing, except `left`, the
 *  orders its first close could not acknowledge, which is written on it (an empty list clears it). Returns { ev }, { none } or { error, status }. */
export function decidePoolClose(pool, body, at) {
  if (!pool) return Object.assign(refusal("poolNone"), { status: 404 });
  const left = body && Array.isArray(body.left) ? body.left.slice(0, 200).filter((x) => x && OID_SHAPE.test(String(x.id || "")))
    .map((x) => ({ id: String(x.id), why: clip(String(x.why || "").replace(/\s+/g, " ").trim(), 200) })) : null;
  if (pool.state === "open") return { ev: Object.assign({ kind: "pclose", at }, left ? { left } : {}) };
  return left ? { ev: { kind: "pclose", at, left, again: true } } : { none: true };
}
const OID_SHAPE = /^[0-9]{14}-[a-z0-9]{1,8}$/;
function foldPool(p, ev) {
  if (ev.kind === "popen") return JSON.parse(JSON.stringify(ev.pool));
  p = JSON.parse(JSON.stringify(p));
  if (ev.kind === "pjoin") { p.joins = (p.joins || []).concat([{ u: ev.u, oid: ev.oid, at: ev.at }]); return p; }
  if (p.state !== "closed") { p.state = "closed"; p.closedAt = ev.at; }
  if (ev.left) { if (ev.left.length) p.closeLeft = ev.left; else delete p.closeLeft; }
  return p;
}
/** What their page is handed of a pool: no joins, no names, and the one of theirs that stands, if any. */
export const poolView = (p) => Object.assign({ id: p.id, product: p.product, q: p.q, target: p.target, state: p.state, unitsIn: p.unitsIn || 0, joined: p.mine || null },
  p.closesOn ? { closesOn: p.closesOn } : {});
/** The pools their page shows: open ones, and a closed one they joined for a fortnight after it closed. [] with no order book bound.
 *  One on a book the owner has turned off is left out, unless they are in it (stmt/books.js). */
export async function poolsOf(env, u) {
  if (!onBook(env)) return [];
  const [r, off] = await Promise.all([book(env, "pools", { u }), booksOff(env)]);
  return ((r && r.pools) || []).filter((p) => p.mine || !(off || []).includes(p.product));
}
/** Every pool, with its joins and what could not be acknowledged at its close: the maker's read. */
export async function allPools(env) {
  if (!onBook(env)) return [];
  const r = await book(env, "pools", {});
  return (r && r.pools) || [];
}
/** POST /all/maker/pools: open one. */
export async function poolOpen(env, body) {
  if (!onBook(env)) return poolNoBook();
  const r = await bookMove(env, "popen", { body });
  return r.error ? r : { pool: r.order };
}
/** POST /pools/<id>/join: their join at their own list price, one order, collect. A retry under its id lands once. */
export async function poolJoin(env, u, id, body) {
  if (!onBook(env)) return poolNoBook();
  const rec = await accountRecord(env, u), prices = (rec && rec.prices) || null, digest = (prices && prices.digest) || "";
  const rid = ridOf(body), r = await bookMove(env, "pjoin", { u, pool: id, body, rid, digest, off: await booksOff(env) });
  if (r.error) return r.error === PRICES_MOVED ? Object.assign({}, r, { status: 409, prices }) : r;
  return { order: r.order, pool: r.pool };
}
/** POST /all/maker/pools/<id>/close: the pool closed, each joiner told once, and the orders still to acknowledge answered.
 *  `body.left` records the ones a close could not acknowledge. */
export async function poolClose(env, id, body) {
  if (!onBook(env)) return poolNoBook();
  const r = await bookMove(env, "pclose", { pool: id, body });
  if (r.error) return r;
  if (r.wake && !r.again) for (const j of r.joined) await wakeCustomer(env, j.u, { k: r.wake.k, o: j.id });
  return { pool: r.order, joined: r.joined, closed: !r.none && !r.again };
}
