import POSITION_ENGINE from "../engine/position.mjs";
import LINKS from "../engine/links.mjs";
import { siteWords, needsYes, slotOf } from "./orders.js";

/* a line's id, as stmt/orders.js LID_RE writes it: who said it, then its moment (chat step 2a) */
const LID_RE = /^[cd]:[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]{8,12}Z$/;
/* chat step 2b: his seen names the newest line of theirs his page showed, by its id (stmt/orders.js seenLid) */
const SEEN_C = (lid) => typeof lid === "string" && LID_RE.test(lid) && lid[0] === "c";
/* chat step 4: his photo, by its id alone (the Counter took the sealed photo off for it and files it, stmt/photo.js takeOutPhoto).
   A bare id from the Desk's own page would record a Photo line with nothing filed behind it: it stores nothing, behind his own locks. */
const PIC_RE = /^[0-9a-f]{32}$/;
/* chat step 5 (his pick "One line, as an album"): or his album, two to ten ids in their order, none twice, beside its request id */
const PICS_OK = (a) => Array.isArray(a) && a.length >= 2 && a.length <= 10 && a.every((id) => typeof id === "string" && PIC_RE.test(id)) && new Set(a).size === a.length;
/* chat step 5 (files both ways): or his PDF, its id and the bytes sealed (`doc`: the PDF, its name and the name's length, 8 bytes to
   10 MB and 482) beside its request id */
const DOC_OK = (n) => Number.isInteger(n) && n >= 8 && n <= 10 * 1024 * 1024 + 2 + 4 * 120;
/* chat step 5 (voice notes both ways): or his voice note, its id and its length in whole seconds (`aud`, 1 to 120), never beside a PDF's size */
const AUD_OK = (n) => Number.isInteger(n) && n >= 1 && n <= 120;
const picAlone = (body) => Object.keys(body).length === 2 + (body.doc !== undefined ? 1 : 0) + (body.aud !== undefined ? 1 : 0) && typeof body.rid === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(body.rid)
  && typeof body.pic === "string" && PIC_RE.test(body.pic) && (body.doc === undefined || DOC_OK(body.doc)) && (body.aud === undefined || (body.doc === undefined && AUD_OK(body.aud)))
  ? "" : "A photo goes alone, by its id, beside its request id.";
const picsAlone = (body) => Object.keys(body).length === 2 && typeof body.rid === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(body.rid) && PICS_OK(body.pics)
  ? "" : "Photos go alone, by their ids, beside their request id.";
export function makerCommunicationFault(kind, body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return "Send a JSON object.";
  if (kind === "thread") {
    /* chat step 4: his photo, its id alone beside its request id */
    if (body.pic !== undefined) return picAlone(body);
    if (body.pics !== undefined) return picsAlone(body);
    if (Object.keys(body).some((key) => !["rid", "message", "noReply", "re", "seen", "upto", "pin", "edit", "del", "react", "emoji", "ann"].includes(key))
      || typeof body.rid !== "string" || !/^[A-Za-z0-9_-]{16,64}$/.test(body.rid))
      return "A reply needs its fixed request id and only message or noReply.";
    /* an announcement is a message marked true, quoting and editing nothing */
    if (body.ann !== undefined && (body.ann !== true || typeof body.message !== "string" || ["re", "edit", "noReply", "seen", "pin", "del", "react", "emoji"].some((key) => body[key] !== undefined)))
      return "An announcement is one message, marked true, quoting nothing.";
    /* chat step 2b: that he has seen their lines (true, with the id of the newest line of theirs his page showed), or his pin
       on their chat (true or false), each alone in its body; the two together fail one or the other, since a seen names a line and a pin none */
    const seenOrPin = ["seen", "pin"].filter((key) => body[key] !== undefined);
    if (seenOrPin.length) {
      if (["message", "noReply", "re", "edit", "del", "react", "emoji"].some((key) => body[key] !== undefined)
        || (body.seen !== undefined && (body.seen !== true || !SEEN_C(body.upto))) || (body.pin !== undefined && (typeof body.pin !== "boolean" || body.upto !== undefined)))
        return "Seen is true with the newest line of theirs shown, and a pin is true or false, each alone.";
      return "";
    }
    if (body.upto !== undefined) return "Only a seen names the newest line shown.";
    /* chat step 2c: his delete of a line of his, or his reaction on a line (one of the six, or empty to take it back), each alone in
       its body and naming the line by its id; his edit is a reply's body with the line it changes in `edit` and no quote */
    if (body.del !== undefined || body.react !== undefined || body.emoji !== undefined) {
      if (["message", "noReply", "re", "edit"].some((key) => body[key] !== undefined)
        || (body.del !== undefined) === (body.react !== undefined) || (body.react !== undefined) !== (body.emoji !== undefined)
        || body.del !== undefined && (typeof body.del !== "string" || !LID_RE.test(body.del))
        || body.react !== undefined && (typeof body.react !== "string" || !LID_RE.test(body.react) || typeof body.emoji !== "string" || body.emoji.length > 8))
        return "A delete names one line, and a reaction one line and its reaction, each alone.";
      return "";
    }
    if (body.edit !== undefined && (typeof body.edit !== "string" || !LID_RE.test(body.edit) || body.re !== undefined || body.noReply !== undefined))
      return "An edit names one line of his, beside its new words.";
    /* chat step 2a: the line a reply answers, by its id alone (stmt/orders.js LID_RE), only beside a message */
    if (body.re !== undefined && (typeof body.message !== "string" || typeof body.re !== "string" || !LID_RE.test(body.re)))
      return "A quote names one line of their messages, beside a reply.";
    if (body.noReply === true && body.message === undefined) return "";
    if (body.noReply !== undefined || typeof body.message !== "string"
      || !body.message.trim() || !LINKS.fits(body.message, 200))
      return "Send one nonempty message of at most 200 characters, or noReply.";
    return "";
  }
  if (kind === "bulletin") {
    if (Object.keys(body).some((key) => !["lines", "confirmed"].includes(key))
      || !Array.isArray(body.lines) || body.lines.length > 8
      || body.lines.some((line) => typeof line !== "string" || !line.trim() || line.length > 120))
      return "A notice holds at most eight nonempty lines of 120 characters each.";
    if (body.lines.length && body.confirmed !== true) return "Confirm before waking every customer.";
    if (body.confirmed !== undefined && typeof body.confirmed !== "boolean") return "Confirmation must be a boolean.";
    return "";
  }
  return "That communication action is not available.";
}

export function makerStockCount(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)
    || Object.keys(body).some((key) => !["at", "product", "date", "qty"].includes(key)))
    return { error: "A stock count carries only its timestamp, product, date and units." };
  if (typeof body.at !== "string" || !Number.isFinite(Date.parse(body.at)) || new Date(body.at).toISOString() !== body.at)
    return { error: "A stock count needs its canonical request timestamp." };
  if (typeof body.product !== "string" || !/^[a-z]{1,20}$/.test(body.product))
    return { error: "Choose a product." };
  if (typeof body.date !== "string" || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(body.date)
    || !Number.isFinite(Date.parse(body.date)) || new Date(body.date).toISOString().slice(0, 10) !== body.date)
    return { error: "A count needs a real date in YYYY-MM-DD." };
  if (typeof body.qty !== "number" || !Number.isFinite(body.qty) || body.qty < 0 || body.qty > 1000000)
    return { error: "Counted units must be a finite non-negative number." };
  return { entry: POSITION_ENGINE.stockCountEntry(body) };
}

/* THE COUNTER TEST SURFACE (Ask 2): ONE STATELESS READ for a move on an example order. Three rules live
   only here, and a copy of any would drift: the words a customer may be sent (siteWords), what needs their yes at Accept (slotOf and
   needsYes) and the goods a close at what was handed over comes to (the engine's closeGoods). The Counter sends the order's terms and
   the move, and this answers all three from the Desk's own code; it reads no state and writes nothing. Returns { status, body }. */
export function fixtureCheck(body, now) {
  const order = body && body.order, move = body && body.move;
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some((key) => !["order", "move"].includes(key))
    || !order || typeof order !== "object" || Array.isArray(order) || !move || typeof move !== "object" || Array.isArray(move)
    || Object.keys(order).some((key) => !["total", "qty", "mode", "slot", "wantBy"].includes(key))
    || Object.keys(move).some((key) => !["texts", "total", "slot", "close"].includes(key)))
    return { status: 400, body: { ok: false, error: "Send only the order's terms and the move." } };
  const num = (x) => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= 1000000;
  if (!num(order.total) || !num(order.qty) || !(order.qty > 0) || !["collect", "deliver"].includes(order.mode)
    || [order.slot, order.wantBy].some((x) => x != null && (typeof x !== "string" || x.length > 40))
    || move.total !== undefined && !num(move.total) || move.close !== undefined && (!num(move.close) || move.close > order.qty)
    || move.slot !== undefined && move.slot !== null && move.slot !== "" && typeof move.slot !== "string"
    || move.texts !== undefined && (!Array.isArray(move.texts) || move.texts.length > 4 || move.texts.some((t) => typeof t !== "string" || t.length > 240)))
    return { status: 400, body: { ok: false, error: "The order's terms or the move are not figures this check reads." } };
  for (const text of move.texts || []) {
    const why = siteWords(text);
    if (why) return { status: 400, body: { ok: false, error: "that text says something " + why } };
  }
  const o = { total: order.total, qty: order.qty, mode: order.mode, slot: order.slot || null, wantBy: order.wantBy || "" };
  const win = slotOf({ slot: move.slot }, o, now || new Date());
  if (win.error) return { status: win.status || 400, body: { ok: false, error: win.error } };
  return { status: 200, body: { ok: true, yes: needsYes(o, { total: move.total, slot: win.slot }), slot: win.slot,
    close: move.close !== undefined ? POSITION_ENGINE.closeGoods(order.total, order.qty, move.close) : null } };
}

export function makerKeyMatches(request, env) {
  const expected = String(env && env.COUNTER_MAKER_KEY || "");
  const supplied = String(request.headers.get("X-Counter-Maker-Key") || "");
  if (expected.length < 32 || supplied.length !== expected.length) return false;
  let different = 0;
  for (let i = 0; i < expected.length; i++) different |= expected.charCodeAt(i) ^ supplied.charCodeAt(i);
  return different === 0;
}

export function makerOrderFault(action, body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return "Send a JSON object.";
  /* chat step 4: his photo on an order's conversation, its id alone beside its request id */
  if (action === "move" && body.pic !== undefined) return picAlone(body);
  if (action === "move" && body.pics !== undefined) return picsAlone(body);   /* chat step 5: or his album */
  const fields = {
    /* oneOff, his reason for a price outside the band, on the four roads where he types one */
    preview: ["delivery", "total", "qty", "mode", "slot", "oneOff"],
    accept: ["delivery", "total", "qty", "mode", "hash", "slot", "oneOff"],
    /* version 2: his Accept sent for their yes, and taken back; each under its tap's immutable id */
    offer: ["delivery", "total", "qty", "mode", "hash", "slot", "rid", "oneOff"],
    withdraw: ["rid"],
    /* from and owed: what a staff tap was measured on, never sent by his own */
    handed: ["qty", "close", "rid", "from"],
    /* due: what Salt Admin showed owed when he took it, held to in the order book as a staff tap's owed is (engine/stages.mjs cashTap) */
    cash: ["amount", "rid", "owed", "due"],
    /* handed over and paid in one tap, every unit and exactly what is owed */
    handpaid: ["amount", "qty", "rid", "owed"],
    received: ["amount", "claim", "covered", "rid"],
    again: ["stage", "rid", "drop"],
    restate: ["qty", "total", "delivery", "rid", "undo", "oneOff", "mode"],
    notfound: ["rid", "claim", "amount"],
    /* why: the key of the reason tile he picked, beside its words, on a Decline or a Cancel */
    move: ["rid", "status", "note", "message", "noReply", "mode", "point", "slot", "winWithdraw", "back", "why", "re", "seen", "upto", "edit", "del", "react", "emoji"],
    /* what is paid or handed over, taken back, with his reason */
    lower: ["paid", "moved", "why", "rid"],
    amend: ["u", "product", "qty", "mode", "place", "forFriend", "rid", "week", "digest", "wantBy", "slot"],
    take: [],
    /* whether a cash hold kept on his device is stale, named by the cash's own request id; read only */
    hold: ["rid"]
  };
  if (!Object.hasOwn(fields, action) || Object.keys(body).some((key) => !fields[action].includes(key)))
    return "Unsupported order action fields.";
  if (action === "amend") {
    if (typeof body.u !== "string" || !/^[a-z0-9-]{1,40}$/.test(body.u)
      || typeof body.rid !== "string" || !/^[A-Za-z0-9_-]{16,64}$/.test(body.rid)
      || typeof body.digest !== "string" || !body.digest || body.digest.length > 128
      || typeof body.product !== "string" || !/^[a-z]{1,20}$/.test(body.product)
      || !(body.qty > 0) || typeof body.forFriend !== "boolean"
      || !["collect", "deliver"].includes(body.mode))
      return "An amendment needs the account, product, figures, mode, list digest and request id.";
    for (const key of ["place", "week", "wantBy"])
      if (body[key] !== undefined && (typeof body[key] !== "string" || body[key].length > 240))
        return "Amendment text fields must be bounded strings.";
  }
  for (const key of ["delivery", "total", "qty", "amount", "unit", "paid", "moved", "from", "owed", "due"]) {
    if (body[key] !== undefined && (typeof body[key] !== "number" || !Number.isFinite(body[key])
      || body[key] < 0 || body[key] > 1000000)) return "Order figures must be finite, non-negative numbers.";
  }
  if (["preview", "accept", "offer"].includes(action) && body.qty !== undefined && (body.qty <= 0 || body.qty > 1000))
    return "The size has to be a number above zero.";
  if (["preview", "accept", "offer"].includes(action) && body.mode !== undefined && !["collect", "deliver"].includes(body.mode))
    return "The way is collect or deliver.";
  /* a delivery's time window, written as stmt/window.js writes it (SLOT_RE there) */
  if (body.slot !== undefined && body.slot !== "" && (typeof body.slot !== "string" || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}T(00|04|08|12|16|20)$/.test(body.slot)))
    return "A time window is a day and one of the six four-hour windows.";
  /* its length and its line are the tap's to refuse, in one sentence (engine/oneoff.mjs reasonOf) */
  if (body.oneOff !== undefined && typeof body.oneOff !== "string") return "A reason is a line of text.";
  if (body.close !== undefined && typeof body.close !== "boolean") return "Close must be a boolean.";
  if (body.covered !== undefined && typeof body.covered !== "boolean") return "Covered must be a boolean.";
  if (body.hash !== undefined && (typeof body.hash !== "string" || !/^[a-f0-9]{64}$/.test(body.hash)))
    return "Accept needs the preview digest.";
  if (body.claim !== undefined && (typeof body.claim !== "string" || !Number.isFinite(Date.parse(body.claim))))
    return "Claim must name its timestamp.";
  if (action === "accept" && body.hash === undefined) return "Accept needs the preview digest.";
  if (body.covered !== undefined && (action !== "received" || body.covered !== true || body.claim === undefined))
    return "Received, on the book already, answers one named claim.";
  if (action === "restate" && body.mode !== undefined && !["collect", "deliver"].includes(body.mode)) return "The way is collect or deliver.";
  if (action === "restate" && body.qty === undefined && body.total === undefined && body.delivery === undefined && body.mode === undefined) return "Say which figure changes.";
  if (action === "restate" && (body.qty !== undefined && !(body.qty > 0) || body.total !== undefined && !(body.total > 0))) return "A size and a price are above nothing.";
  if (action === "restate" && body.undo !== undefined && (!Number.isInteger(body.undo) || body.undo < 1 || body.qty === undefined || body.total === undefined || body.delivery === undefined)) return "An undo names its step and the figures it puts back.";
  if (action === "handed" && body.qty === undefined) return "Say how many units were handed over.";
  if (["cash", "received"].includes(action) && !(body.amount > 0)) return "Say how much was received.";
  if (action === "handpaid" && (!(body.amount > 0) || !(body.qty > 0))) return "Say the units handed over and the cash received.";
  if (action === "again" && body.drop === true && body.stage !== undefined && !["cancel", "move", "amend"].includes(body.stage)) return "Not needed covers a cancellation, handover or amendment.";
  if (action === "again" && body.drop !== true && !["pay", "cash", "move", "cancel", "amend"].includes(body.stage)) return "Choose a stage to offer again.";
  if (action === "offer" && body.hash === undefined) return "An offer needs the preview digest.";
  if (action === "lower" && body.paid === undefined && body.moved === undefined) return "Say what is taken back.";
  if (action === "lower" && (typeof body.why !== "string" || body.why.length > 200)) return "A take-back carries his reason, one line.";
  if (["notfound", "move", "handed", "again", "cash", "handpaid", "received", "restate", "offer", "withdraw", "lower", "hold"].includes(action)
    && (typeof body.rid !== "string" || !/^[A-Za-z0-9_-]{16,64}$/.test(body.rid)))
    return "Send the action's immutable request id.";
  if (action === "notfound" && (body.claim === undefined || !(body.amount > 0)))
    return "Name the claim and its amount.";
  if (action === "move") {
    /* Counter Batch A: a collection point alone is a fourth move, Change point; the code's shape only is checked here, and
       whether it is on his list by the Counter, which alone holds it. The Desk never sees a point's place */
    /* a new window alone, and its offer withdrawn, are a fifth and a sixth */
    const kinds = [body.status !== undefined, body.message !== undefined, body.noReply !== undefined, body.point !== undefined && body.status === undefined,
      body.slot !== undefined, body.winWithdraw !== undefined, body.back !== undefined, body.seen !== undefined, body.del !== undefined, body.react !== undefined].filter(Boolean).length;
    if (kinds !== 1) return "Send one move: a status, a reply, No reply needed, a collection point or a window.";
    if (body.slot !== undefined && (typeof body.slot !== "string" || !body.slot)) return "A time window is a day and one of the six four-hour windows.";
    if (body.winWithdraw !== undefined && body.winWithdraw !== true) return "Withdraw the window is true or absent.";
    if (body.back !== undefined && body.back !== true) return "Back to Agreed is true or absent.";
    if (body.point !== undefined && (typeof body.point !== "string" || !/^[A-Z][0-9]{1,2}$/.test(body.point)))
      return "A collection point is one capital letter and one or two digits.";
    if (body.point !== undefined && body.status !== undefined && !(body.status === "ready" && body.mode === "collect"))
      return "A collection point goes only with Ready to collect, or alone.";
    if (body.status === "ready" && body.mode === "collect" && body.point === undefined) return "Ready to collect names its collection point.";
    if (body.status !== undefined && !["ready", "declined", "cancelled"].includes(body.status))
      return "Choose Ready, Decline or Cancel.";
    if (body.message !== undefined && (typeof body.message !== "string" || !body.message.trim() || !LINKS.fits(body.message, 200)))
      return "A reply is 1 to 200 characters.";
    if (body.why !== undefined && (!["declined", "cancelled"].includes(body.status) || !["place", "price", "stock", "own"].includes(body.why)))
      return "A reason's key goes only with Decline or Cancel: place, price, stock or own.";
    if (body.noReply !== undefined && body.noReply !== true) return "No reply needed is true or absent.";
    if (body.seen !== undefined && body.seen !== true) return "Seen is true or absent.";   /* chat step 2b */
    if ((body.seen !== undefined) !== (body.upto !== undefined) || body.seen !== undefined && !SEEN_C(body.upto)) return "A seen names the newest line of theirs shown, and only a seen does.";
    /* chat step 2c: his edit of a line of his (its new words in `message`, no quote), his delete of one, his reaction on one (one of
       the six, or empty to take it back): each names the line by its id; whose line it is and its fifteen minutes are the Counter's book's to say */
    if (body.edit !== undefined && (body.message === undefined || body.re !== undefined || typeof body.edit !== "string" || !LID_RE.test(body.edit)))
      return "An edit names one line of his, beside its new words.";
    if (body.del !== undefined && (typeof body.del !== "string" || !LID_RE.test(body.del))) return "A delete names one line.";
    if ((body.react !== undefined) !== (body.emoji !== undefined)
      || body.react !== undefined && (typeof body.react !== "string" || !LID_RE.test(body.react) || typeof body.emoji !== "string" || body.emoji.length > 8))
      return "A reaction names one line and its reaction, or an empty one to take it back.";
    /* chat step 2a: the line a reply answers, by its id alone, only beside the reply; the Counter's book takes its words */
    if (body.re !== undefined && (body.message === undefined || typeof body.re !== "string" || !LID_RE.test(body.re)))
      return "A quote names one line of the order, beside a reply.";
    if (body.note !== undefined && (!["declined", "cancelled"].includes(body.status)
      || typeof body.note !== "string" || !body.note.trim() || body.note.length > 140))
      return "A reason goes only with Decline or Cancel, up to 140 characters.";
    if (body.mode !== undefined && (body.status !== "ready" || !["collect", "deliver"].includes(body.mode)))
      return "Collected or delivered goes only with Ready.";
  }
  return "";
}
