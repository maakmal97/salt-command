import { allOrders, allThreads, deskSeen, placeOrder, customerView, RID_RE, LID_RE, seenLid, onBook, allPools, poolOpen, poolClose, deskBody, klDay, dueOf, expectedSet, doorPing } from "./orders.js";

/* plan version 3, part 3d: ONE SHEET, ONE TRIP, AGREED IN ONE REQUEST. His Agree on a delivered sheet's first line still standing goes on to agree
   every other line still Placed, each through the Desk's own preview and Accept at no delivery (its one charge rides the first line) and the window
   he chose for it where the line asked none, so the trip's rows are drafted on one day. A line that does not agree says why and stays Placed. */
const sheetLines = (o, orders) => (o && o.mode === "deliver" && o.sheet ? (orders || []).filter((x) => x && x.u === o.u && x.sheet === o.sheet && x.mode === "deliver"
  && !["cancelled", "declined"].includes(x.status)).sort((a, b) => String(a.id).localeCompare(String(b.id))) : []);
/* A ROW UNDER WHAT ITS ACCOUNT IS HELD TO IS NEVER AGREED BLIND (rule 5). The Desk's preview says so in `held.under`
   (the Floor, or a partner's own price on his own order), never in a flag's words, which name a partner's price apart; a preview with no `held`
   (a Desk not yet updated) is read as under, so the order waits for him. heldSays names what it is under, in his words */
const heldUnder = (pv) => !(pv && pv.held && typeof pv.held === "object" && pv.held.under === false);
/* a partner's order for a friend is held to their friend price, the middle price at its size */
const heldSays = (pv) => { const mark = pv && pv.held && pv.held.mark; return mark === "partner" ? "their partner price" : mark === "friend" ? "their friend price" : "today's Floor"; };
async function sheetFollow(env, o, slot) {
  const lines = sheetLines(o, await allOrders(env, true));
  if (lines.length < 2 || lines[0].id !== o.id) return null;
  const out = [];
  for (const f of lines.slice(1).filter((x) => x.status === "placed")) {
    try {
      const body = Object.assign({ total: +f.total, delivery: 0 }, slot && !f.slot && !f.wantBy ? { slot } : {});
      const pv = await deskCall(env, "/_internal/maker/orders/" + f.id + "/preview", "POST", body);
      if (heldUnder(pv)) { out.push({ id: f.id, accepted: false, why: "Its price is under " + heldSays(pv) + ", so agree it on its own." }); continue; }
      const ac = await deskCall(env, "/_internal/maker/orders/" + f.id + "/accept", "POST", Object.assign({}, body, { hash: pv.hash }));
      out.push(ac.approved ? { id: f.id, accepted: true } : { id: f.id, accepted: false, why: ac.differs ? "Its row differs, so it waits under Approve." : "Its row is being drafted." });
    } catch (error) { out.push({ id: f.id, accepted: false, why: oneSentence(error && error.message || error) }); }
  }
  return out;
}
import { accountRecord, exampleAccount, examplePlace, examplePools, exampleThread, exampleDeskSay, isTest, isExample, EXAMPLE_ID, TEST_USERS, EXAMPLE_POINTS } from "./testfix.js";
import { CAL_KEY, readCalendar, applyCalendar } from "./calendar.js";
import { POINTS_KEY, readPoints, validatePoints, resolvePoint, isPointCode } from "./points.js";
import { hoursStatus, validateManualHours, validateWeeklyHours, HOURS_KEY, windowHours, openMinutes, plainWeek, openParts } from "./hours.js";
import { slotSpan, WINDOWS } from "./window.js";
import { CONFIRM_KEY, confirmWithin, confirmView } from "./confirm.js";
import { staffLog } from "./staff.js";
import { PRESENCE_OFF_KEY, REPLY_KEY, replyWithin, presenceView } from "./presence.js";
import { BOOKS_OFF_KEY, offOf, checkOff } from "./books.js";
import { MAINT_KEY, maintSet, maintOf } from "./maintenance.js";
import { readPin, takePin, keepPin } from "./pin.js";
import { readPhoto, readPhotoOut, takeOutPhoto, keepPhotosOut, readKeys, PHOTO_BODY_MAX, PICS_MAX, DOC_MIN, DOC_MAX, VOICE_SEC_MAX } from "./photo.js";
import { slipPub } from "./slip.js";
import { wakeCustomer, onSheet } from "./push.js";
import { mapsOpen, placeSearch } from "./place.js";
import { codeOf, MAKER_BY } from "./admins.js";
import LINKS from "./links.js";

const OWNER_EMAIL = "maakmal97@icloud.com";
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-robots-tag": "noindex, nofollow, noarchive"
};
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: HEADERS });
/* chat step 4: his photo line recorded while the store refused its picture */
const PHOTO_UNKEPT = "The photo could not be filed just now.";

const allowedOwner = (identity) =>
  !!identity && typeof identity.email === "string" && identity.email.trim().toLowerCase() === OWNER_EMAIL;

/* his order controls, the same shape the Desk's makerOrderFault holds, checked here too because an example order never
   reaches the Desk's route */
export function orderMoveFault(action, body) {
  /* chat step 4: his photo on an order's conversation, its id alone beside its request id, as takeOutPhoto leaves it */
  /* chat step 5: or his PDF, its id and the bytes sealed (`doc`) beside its request id */
  /* chat step 5 (voice notes both ways): or his voice note, its id and its length in whole seconds (`aud`), never beside a PDF's size */
  if (action === "move" && body.pic !== undefined)
    return Object.keys(body).length === 2 + (body.doc !== undefined ? 1 : 0) + (body.aud !== undefined ? 1 : 0) && RID_RE.test(String(body.rid || "")) && typeof body.pic === "string" && /^[0-9a-f]{32}$/.test(body.pic)
      && (body.doc === undefined || docShape(body.doc)) && (body.aud === undefined || (body.doc === undefined && audShape(body.aud))) ? "" : "A photo goes alone, by its id.";
  /* chat step 5: or his album, its ids alone in their order beside its request id */
  if (action === "move" && body.pics !== undefined)
    return Object.keys(body).length === 2 && RID_RE.test(String(body.rid || "")) && picsShape(body.pics) ? "" : "Photos go alone, by their ids.";
  const fields = action === "notfound" ? ["rid", "claim", "amount"] : action === "restate" ? ["rid", "qty", "total", "delivery", "undo", "oneOff", "mode"]
    : action === "lower" ? ["rid", "paid", "moved", "why"] : ["rid", "status", "note", "message", "noReply", "mode", "point", "slot", "winWithdraw", "back", "why", "re", "seen", "upto", "edit", "del", "react", "emoji"];
  if (Object.keys(body).some((key) => !fields.includes(key))) return "Unsupported order action fields.";
  if (!RID_RE.test(String(body.rid || ""))) return "Send the action's immutable request id.";
  if (action === "restate") {
    const figs = ["qty", "total", "delivery"].filter((key) => body[key] !== undefined);
    /* the way may change with the figures, or alone */
    if (body.mode !== undefined && body.mode !== "collect" && body.mode !== "deliver") return "The way is collect or deliver.";
    if (!figs.length && body.mode === undefined) return "Say which figure changes.";
    if (figs.some((key) => typeof body[key] !== "number" || !Number.isFinite(body[key]) || body[key] < 0 || body[key] > 1000000)) return "Order figures must be finite, non-negative numbers.";
    if (body.undo !== undefined && (!Number.isInteger(body.undo) || body.undo < 1 || figs.length !== 3)) return "An undo names its step and the figures it puts back.";
    /* his reason for a goods total outside the price band; the Desk reads its line and its length */
    if (body.oneOff !== undefined && (typeof body.oneOff !== "string" || body.oneOff.length > 200)) return "A reason is a line of text.";
    return body.qty === 0 || body.total === 0 ? "A size and a price are above nothing." : "";
  }
  /* what is paid or handed over, taken back, with his reason; the Desk measures it */
  if (action === "lower") {
    const figs = ["paid", "moved"].filter((key) => body[key] !== undefined);
    if (!figs.length) return "Say what is taken back.";
    if (figs.some((key) => typeof body[key] !== "number" || !Number.isFinite(body[key]) || body[key] < 0 || body[key] > 1000000)) return "Order figures must be finite, non-negative numbers.";
    return typeof body.why === "string" && body.why.length <= 200 ? "" : "A take-back carries his reason, one line.";
  }
  if (action === "notfound")
    return typeof body.claim === "string" && Number.isFinite(Date.parse(body.claim))
      && typeof body.amount === "number" && Number.isFinite(body.amount) && body.amount > 0 ? "" : "Name the claim and its amount.";
  /* Counter Batch A: a point alone is a fourth move, Change point; beside a status it is Ready to collect's */
  const kinds = ["status", "message", "noReply", "slot", "winWithdraw", "back", "seen", "del", "react"].filter((key) => body[key] !== undefined).length + (body.point !== undefined && body.status === undefined ? 1 : 0);
  if (kinds !== 1) return "Send one move: a status, a reply, No reply needed, a collection point or a window.";
  /* chat step 2c: his edit of a line of his (its new words in `message`), his delete of one, his reaction on one, each naming the line */
  if (body.edit !== undefined && (body.message === undefined || body.re !== undefined || typeof body.edit !== "string" || !LID_RE.test(body.edit)))
    return "An edit names one line of his, beside its new words.";
  if (body.del !== undefined && (typeof body.del !== "string" || !LID_RE.test(body.del))) return "A delete names one line.";
  if ((body.react !== undefined) !== (body.emoji !== undefined) || body.react !== undefined && (typeof body.react !== "string" || !LID_RE.test(body.react) || typeof body.emoji !== "string"))
    return "A reaction names one line and its reaction, or an empty one to take it back.";
  /* a new window after Accept, and his window offer withdrawn */
  if (body.slot !== undefined && (typeof body.slot !== "string" || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3])$/.test(body.slot))) return "A time window is a day and one hour of it.";
  if (body.winWithdraw !== undefined && body.winWithdraw !== true) return "Withdraw the window is true or absent.";
  if (body.back !== undefined && body.back !== true) return "Back to Agreed is true or absent.";
  if (body.point !== undefined && !isPointCode(body.point)) return "A collection point is one capital letter and one or two digits.";
  if (body.point !== undefined && body.status !== undefined && !(body.status === "ready" && body.mode === "collect"))
    return "A collection point goes only with Ready to collect, or alone.";
  if (body.status === "ready" && body.mode === "collect" && body.point === undefined) return "Ready to collect names its collection point.";
  if (body.status !== undefined && !["ready", "declined", "cancelled"].includes(body.status)) return "Choose Ready, Decline or Cancel.";
  if (body.message !== undefined && (typeof body.message !== "string" || !body.message.trim() || !LINKS.fits(body.message, 200)))
    return "A reply is 1 to 200 characters.";
  if (body.noReply !== undefined && body.noReply !== true) return "No reply needed is true or absent.";
  if (body.seen !== undefined && body.seen !== true) return "Seen is true or absent.";   /* chat step 2b: he has seen their lines on the order */
  if ((body.seen !== undefined) !== (body.upto !== undefined) || body.seen !== undefined && !seenLid(body.upto, "desk")) return "A seen names the newest line of theirs shown, and only a seen does.";
  /* chat step 2a: the line a reply answers, by its id alone, only beside the reply; the book takes its words */
  if (body.re !== undefined && (body.message === undefined || typeof body.re !== "string" || !LID_RE.test(body.re)))
    return "A quote names one line of the order, beside a reply.";
  if (body.note !== undefined && (!["declined", "cancelled"].includes(body.status)
    || typeof body.note !== "string" || !body.note.trim() || body.note.length > 140))
    return "A reason goes only with Decline or Cancel, up to 140 characters.";
  /* the reason tile's key beside its words, as the Desk's makerOrderFault holds it */
  if (body.why !== undefined && (!["declined", "cancelled"].includes(body.status) || !["place", "price", "stock", "own"].includes(body.why)))
    return "A reason's key goes only with Decline or Cancel: place, price, stock or own.";
  if (body.mode !== undefined && (body.status !== "ready" || !["collect", "deliver"].includes(body.mode)))
    return "Collected or delivered goes only with Ready.";
  return "";
}

/* chat step 5: a PDF's bytes sealed, its name and the name's length with it (stmt/photo.js DOC_MIN to DOC_MAX) */
const docShape = (n) => Number.isInteger(n) && n >= DOC_MIN && n <= DOC_MAX;
/* chat step 5: a voice note's length in whole seconds (stmt/photo.js audOf, 1 to VOICE_SEC_MAX) */
const audShape = (n) => Number.isInteger(n) && n >= 1 && n <= VOICE_SEC_MAX;
/* chat step 5: an album's ids, two to PICS_MAX, none twice */
const picsShape = (a) => Array.isArray(a) && a.length >= 2 && a.length <= PICS_MAX && a.every((id) => typeof id === "string" && /^[0-9a-f]{32}$/.test(id)) && new Set(a).size === a.length;
/* whether a request the order book kept under this id is the move now asked for (exported for the suite) */
export function sameMove(action, body, kept) {
  if (!kept || typeof kept !== "object") return false;
  if (action === "notfound") return !!kept.verdict && kept.verdict.kind === "notfound" && kept.verdict.claim === body.claim
    && Math.abs(+kept.verdict.amount - body.amount) <= 0.004 && Object.keys(kept).length === 1;
  /* chat step 4: his photo is the same move only as the same photo, alone */
  /* chat step 5: and his PDF only as the same PDF, its bytes sealed the same; his voice note only as the same voice note, as long */
  if (body.pic !== undefined || kept.pic !== undefined) return kept.pic === body.pic && kept.doc === body.doc && kept.aud === body.aud
    && Object.keys(kept).length === 1 + (kept.doc !== undefined ? 1 : 0) + (kept.aud !== undefined ? 1 : 0)
    && Object.keys(body).length === 1 + (body.doc !== undefined ? 1 : 0) + (body.aud !== undefined ? 1 : 0);
  /* chat step 5: his album is the same move only as the same photos in the same order, alone */
  if (body.pics !== undefined || kept.pics !== undefined) return picsShape(kept.pics) && picsShape(body.pics) && kept.pics.length === body.pics.length
    && kept.pics.every((id, i) => id === body.pics[i]) && Object.keys(kept).length === 1 && Object.keys(body).length === 1;
  const keys = ["status", "note", "message", "noReply", "mode", "point", "slot", "winWithdraw", "back", "why", "re", "seen", "upto", "edit", "del", "react", "emoji"];
  /* the Desk adds `maker` to a status move; it is the Desk's own, never the owner's content */
  return Object.keys(kept).every((key) => keys.includes(key) || key === "maker") && keys.every((key) => kept[key] === body[key]);
}

async function bodyOf(request, max = 1048576) {
  const text = await request.text();
  if (text.length > max) return { error: "request is too large", status: 413 };
  try {
    const body = JSON.parse(text);
    return body && typeof body === "object" && !Array.isArray(body) ? { body } : { error: "send a JSON object", status: 400 };
  } catch (e) { return { error: "send JSON", status: 400 }; }
}

async function deskCall(env, path, method, body) {
  const secret = String(env.COUNTER_MAKER_KEY || "");
  if (secret.length < 32 || !env.DESK_MAKER) throw new Error("The private Desk maker bridge is not configured.");
  const allowed = path === "/_internal/maker/drafts" && method === "GET"
    || path === "/_internal/maker/queue" && method === "GET"
    || path === "/_internal/maker/trade-cover" && method === "POST"
    || path === "/_internal/maker/trade-reading" && method === "POST"
    || path === "/_internal/maker/trip-split" && method === "POST"
    || path === "/_internal/maker/undo" && method === "POST"
    || path === "/_internal/maker/inputs" && method === "GET"
    || path === "/_internal/maker/vault" && method === "GET"
    || path === "/_internal/maker/vault/addr" && method === "GET"
    || path === "/_internal/maker/vault/pair" && method === "GET"
    || path === "/_internal/maker/geo/expand" && method === "POST"
    || path === "/_internal/maker/threads" && method === "GET"
    || path === "/_internal/maker/bulletin" && ["GET", "POST"].includes(method)
    || path === "/_internal/maker/claims" && method === "GET"
    || path === "/_internal/maker/vault/key" && method === "GET"
    || path === "/_internal/maker/backups" && method === "GET"
    || /^\/_internal\/maker\/slips\/[a-z0-9]{4}-[a-z0-9]{4}\/[0-9a-f]{32}$/.test(path) && method === "GET"
    || /^\/_internal\/maker\/claims\/[a-z0-9]{4}-[a-z0-9]{4}\/a[0-9]{14}-[a-z0-9]{1,8}\/(preview|received|notfound)$/.test(path) && method === "POST"
    || TEST_USERS.includes(path.split("/")[4]) && /^\/_internal\/maker\/fixture-claims\/[0-9]{4}-[0-9]{4}\/a[0-9]{14}-[a-z0-9]{1,8}\/preview$/.test(path) && method === "POST"
    || /^\/_internal\/maker\/threads\/[a-z0-9]{4}-[a-z0-9]{4}$/.test(path) && method === "POST"
    || path === "/_internal/maker/offsets" && method === "GET"
    || /^\/_internal\/maker\/reward\/[A-Za-z0-9%._-]{3,160}$/.test(path) && method === "GET"
    || /^\/_internal\/maker\/customer-reading\/[A-Za-z0-9%._-]{3,160}$/.test(path) && method === "GET"
    || /^\/_internal\/maker\/(reward-of|customer-of)\/[A-Z][A-Z0-9-]{2,24}$/.test(path) && method === "GET"
    || (path === "/_internal/maker/vendors" || /^\/_internal\/maker\/vendor-of\/[A-Z][A-Z0-9-]{2,24}$/.test(path)) && method === "GET"
    || path === "/_internal/maker/turned" && method === "GET"
    || path === "/_internal/maker/week" && method === "GET"
    || path === "/_internal/maker/margins" && method === "GET"
    || path === "/_internal/maker/cash" && method === "GET"
    || path === "/_internal/maker/audience" && method === "GET"
    || /^\/_internal\/maker\/drift-preview\/[A-Z][A-Z0-9-]{2,24}\/[a-z]{2,12}\/-?[0-9]{1,3}$/.test(path) && method === "GET"
    || path === "/_internal/maker/ledger" && ["GET", "POST"].includes(method)
    || path === "/_internal/maker/stock" && method === "GET"
    || path === "/_internal/maker/expected" && method === "POST"
    || path === "/_internal/maker/inputs/offset" && method === "POST"
    || path === "/_internal/maker/inputs/stock-count" && method === "POST"
    || /^\/_internal\/maker\/inputs\/(sale|purchase|tier-set|partner|edit|house-sizes|hush|targets|plan|loan|repay|gift|nonrev|redeem|add-id|appoint-existing|amend-id|place|ledger-amend|trip-pay|trip-join)$/.test(path) && method === "POST"
    /* an entry of his own read before its Send, writing nothing */
    || /^\/_internal\/maker\/inputs\/(purchase|stock-count|loan|repay|gift|nonrev|redeem|offset|trip-pay|ledger-amend|add-id)\/reading$/.test(path) && method === "POST"
    || /^\/_internal\/maker\/drafts\/[^/]+\/(approve|reject)$/.test(path) && method === "POST"
    || path === "/_internal/maker/drafts/decide-many" && method === "POST"
    || /^\/_internal\/maker\/queue\/[^/]+\/withdraw$/.test(path) && method === "POST"
    || /^\/_internal\/maker\/orders\/[0-9]{14}-[a-z0-9]{1,8}\/(preview|accept|offer|withdraw|handed|cash|handpaid|received|again|notfound|move|restate|lower|hold)$/.test(path) && method === "POST"
    || (path === "/_internal/maker/order-again" || path === "/_internal/maker/words" || path === "/_internal/maker/fixture-check") && method === "POST";
  if (!allowed) throw new Error("That Desk maker operation is not available.");
  const response = await env.DESK_MAKER.fetch(new Request("https://desk" + path, {
    method,
    headers: {
      "X-Counter-Maker-Key": secret,
      /* idea 6a: the admin code that acted, which the Desk files where it filed "Counter Admin" (src/acting.js) */
      ...(codeOf(env.MAKER_BY) ? { [MAKER_BY]: codeOf(env.MAKER_BY) } : {}),
      ...(body === undefined ? {} : { "content-type": "application/json" })
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  }));
  let result;
  try { result = await response.json(); } catch (e) { throw new Error("The Desk maker route returned an unreadable response."); }
  /* the test surface's two Desk reads, and the glance's stock, on a Desk that has not shipped them: said plainly, never a 404 of the Counter's own */
  if (response.status === 404 && result && result.error === "not found" && /^\/_internal\/maker\/(fixture-(check|claims)|stock$|expected$)/.test(path))
    throw Object.assign(new Error("The Desk is not updated yet."), { status: 503 });
  if (!response.ok || !result || result.ok !== true)
    throw Object.assign(new Error(result && result.error || "The Desk maker operation failed."),
      { status: response.ok ? 502 : response.status, state: result && result.state,
        /* a price outside the band, asked once: the figures Salt Admin draws its Reason field from */
        outside: result && result.outside, underFloor: !!(result && result.underFloor === true),
        twin: result && result.twin, queuedTwin: result && result.queuedTwin, restate: result && result.restate, fresh: !!(result && result.fresh === true),
        /* a lot's units received refused as moved, with the Desk's figure the next tap is sent with */
        stale: !!(result && result.stale === true), received: result && Number.isFinite(result.received) ? result.received : undefined,
        /* a cash hold's refusal keeps the Desk's code, as a practice order's answer carries it. The
           hold's alone: no other Desk code has ever crossed here, and a vault conflict's would wake a branch of Salt Admin's on the names road */
        code: /\/hold$/.test(path) && result && typeof result.code === "string" ? result.code
          /* and whether a handed over and paid was surely refused, or not confirmed, by four words alone */
          : /\/handpaid$/.test(path) && result && ["final", "redate", "unsure", "split"].includes(result.code) ? result.code
          /* and whether a cash held for Retry is settled by no Retry (the Desk let its yes go, or what they owe moved), by two words alone */
          : /\/orders\/[^/]+\/cash$/.test(path) && result && ["split", "moved"].includes(result.code) ? result.code
          /* and why a customer was skipped by an announcement, by three words alone */
          : /^\/_internal\/maker\/threads\/[a-z0-9]{4}-[a-z0-9]{4}$/.test(path) && result && ["annOff", "annToday", "annWeek"].includes(result.code) ? result.code : undefined,
        /* his own entry's Send refused because what he read moved, nothing queued: the page clears it to be read again */
        differs: /^\/_internal\/maker\/inputs\/[a-z-]+$/.test(path) && !!(result && result.differs === true) });
  return result;
}

/* ONE SEALED COPY, RELAYED UNREAD. The Desk answers the ciphertext it filed (src/backup.js backupFetch); its body is passed on
   as it came, never parsed or held whole, so a copy of 9 MB costs this Worker the stream and no more. Not deskCall, which reads JSON. Any
   answer but a 200 is cancelled and said in this file's own words: not kept, or not fetched. */
async function backupRelay(env, what, date) {
  const secret = String(env.COUNTER_MAKER_KEY || "");
  if (secret.length < 32 || !env.DESK_MAKER) throw new Error("The private Desk maker bridge is not configured.");
  if (!/^(backup|bookexport|orderexport)$/.test(what) || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)) return json({ ok: false, error: "not found" }, 404);
  const response = await env.DESK_MAKER.fetch(new Request("https://desk/_internal/maker/backup/" + what + "/" + date,
    { method: "GET", headers: { "X-Counter-Maker-Key": secret } }));
  if (response.status === 200 && response.body) return new Response(response.body, { status: 200, headers: HEADERS });
  try { if (response.body) await response.body.cancel(); } catch (e) { /* nothing to read */ }
  return response.status === 404 ? json({ ok: false, error: "That copy is not kept." }, 404) : json({ ok: false, error: "The copy could not be fetched." }, 502);
}

export async function customerAmend(env, u, id, body) {
  if (!onBook(env)) return { error: "Atomic order storage is unavailable.", code: "amendStore", status: 503 };
  const secret = String(env.COUNTER_MAKER_KEY || "");
  if (!env.DESK_MAKER || secret.length < 32)
    return { error: "The private Desk maker bridge is not configured.", code: "amendBridge", status: 503 };
  const fields = ["product", "qty", "mode", "place", "forFriend", "rid", "week", "digest", "wantBy", "slot"];
  if (!/^[0-9]{14}-[a-z0-9]{1,8}$/.test(id) || !body || typeof body !== "object" || Array.isArray(body)
    || Object.keys(body).some((key) => !fields.includes(key)))
    return { error: "Send only the replacement order fields.", code: "amendShape", status: 400 };
  const response = await env.DESK_MAKER.fetch(new Request("https://desk/_internal/maker/orders/" + id + "/amend", {
    method: "POST", headers: { "X-Counter-Maker-Key": secret, "content-type": "application/json" },
    body: JSON.stringify(Object.assign({}, body, { u }))
  }));
  const result = await response.json();
  return response.ok && result.ok ? { order: result.order }
    : { ...result, error: result.error || "The amendment could not be recorded.",
      code: result.code || (response.status === 409 ? "amendClosed" : response.status === 400 ? "amendShape"
        : response.status === 404 ? "noOrder" : "amendBridge"), status: response.status };
}

/** Negotiate: their Accept on his offer, told to the desk at once (best effort; the desk's minute pass follows it anyway). */
export async function takeNudge(env, id) {
  const secret = String(env.COUNTER_MAKER_KEY || "");
  if (!env.DESK_MAKER || secret.length < 32 || !/^[0-9]{14}-[a-z0-9]{1,8}$/.test(id)) return null;
  const response = await env.DESK_MAKER.fetch(new Request("https://desk/_internal/maker/orders/" + id + "/take", {
    method: "POST", headers: { "X-Counter-Maker-Key": secret, "content-type": "application/json" }, body: "{}"
  }));
  return response.ok;
}

/* Salt Admin A to C, P3: and the confirm figure as the cron filed it ({mins, n, at}, {n: 0, at} under ten, or null), raw,
   so his page says how many are measured and how old it is; it names nobody. Spread on the GET and on every POST answer, so a save keeps it. */
async function rawConfirm(env) {
  try { return (await env.STMT.get(CONFIRM_KEY, "json")) || null; } catch (e) { return null; }
}
async function readHours(env) {
  const value = await env.STMT.get(HOURS_KEY, "json"), confirm = await rawConfirm(env), maint = await readMaint(env);
  if (!value) return { config: null, status: hoursStatus(null), confirm, maint };
  if (value.schedule != null) {
    const schedule = validateWeeklyHours(value.schedule);
    if (schedule.error) throw new TypeError("Stored operating hours are invalid: " + schedule.error);
    /* a dated day that has passed is pruned from what is read, and from the store at the next write */
    return { config: Object.assign({}, value, { schedule: plainWeek(schedule, Date.now()) }), status: hoursStatus(value), confirm, maint };
  }
  return { config: value, status: hoursStatus(value), confirm, maint };
}
async function readMaint(env) {
  return maintOf(await env.STMT.get(MAINT_KEY, "json"));
}

/* WHAT CUSTOMERS WOULD SEE on a week not yet saved, from the one rule and nothing else: the
   Counter open or closed and its next change (the override in force kept), and for each of the next seven Kuala Lumpur days its open
   stretches in words and the delivery windows it would offer with their spans. A read (GET ?preview=), so nothing is stored. */
export function hoursPreview(week, manual, now) {
  const cfg = { schedule: week, manual: manual || null }, status = hoursStatus(cfg, now), H = 3600000, out = [];
  const hm = (t) => new Date(t + 8 * H).toISOString().slice(11, 16);
  for (let k = 0; k < 7; k++) {
    const date = new Date(now + 8 * H + k * 24 * H).toISOString().slice(0, 10), base = Date.parse(date + "T00:00:00Z") - 8 * H;
    const said = openParts(week.days, base, base + 24 * H, week.dates).map(([a, b]) => hm(a) + " to " + (b - base >= 24 * H ? "24:00" : hm(b))).join(", ") || "Closed";
    const windows = WINDOWS.map((w) => { const s = slotSpan(date + "T" + String(w).padStart(2, "0"), { schedule: week, manual: null }, now); return s && { w, span: hm(base + s.from * 60000) + "-" + (s.to >= 1440 ? "24:00" : hm(base + s.to * 60000)) }; }).filter(Boolean);
    out.push({ date, said, windows });
  }
  return { status, week: out };
}

async function makerHours(request, env, method) {
  if (!env.STMT) return json({ ok: false, error: "no Counter store" }, 503);
  if (method === "GET") {
    const asked = new URL(request.url).searchParams.get("preview");
    if (asked !== null) {
      let body = null;
      try { body = JSON.parse(asked); } catch (e) { body = null; }
      const now = Date.now(), week = validateWeeklyHours(body, now);
      if (week.error) return json({ ok: false, error: week.error }, 400);
      const held = await env.STMT.get(HOURS_KEY, "json");
      return json({ ok: true, preview: hoursPreview(plainWeek(week, now), held && held.manual, now) });
    }
    const result = await readHours(env);
    return json({ ok: true, config: result.config, status: result.status, confirm: result.confirm, maint: result.maint });
  }
  if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
  const parsed = await bodyOf(request);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
  const current = await readHours(env);
  const body = parsed.body;
  if (body.clearManual === true && Object.keys(body).length === 1) {
    const next = Object.assign({}, current.config || {});
    delete next.manual;
    await env.STMT.put(HOURS_KEY, JSON.stringify(next));
    return json({ ok: true, config: next, status: hoursStatus(next), confirm: current.confirm, maint: current.maint });
  }
  if (Object.keys(body).length === 1 && body.manual && typeof body.manual === "object") {
    const manual = validateManualHours(body.manual);
    if (manual.error) return json({ ok: false, error: manual.error }, 400);
    const next = Object.assign({}, current.config || {}, { manual });
    await env.STMT.put(HOURS_KEY, JSON.stringify(next));
    return json({ ok: true, config: next, status: hoursStatus(next), confirm: current.confirm, maint: current.maint });
  }
  if (Object.keys(body).length === 1 && body.schedule) {
    const now = Date.now(), schedule = validateWeeklyHours(body.schedule, now);
    if (schedule.error) return json({ ok: false, error: schedule.error }, 400);
    const next = Object.assign({}, current.config || {}, { schedule: plainWeek(schedule, now) });
    await env.STMT.put(HOURS_KEY, JSON.stringify(next));
    return json({ ok: true, config: next, status: hoursStatus(next), confirm: current.confirm, maint: current.maint });
  }
  return json({ ok: false, error: "Set a weekly schedule, a temporary open/closed override, or clear the override." }, 400);
}

/* HIS COLLECTION POINTS, Counter KV maker:points, as the hours are: written here directly, no Desk
   hop, one shape a POST (the whole list), checked by validatePoints. The answer carries the test accounts' invented list beside his,
   which his page offers at Ready on an example order and nowhere else. Removing a code an open order sits at is allowed: the order
   keeps its own copy. */
async function makerPoints(request, env, method) {
  if (!env.STMT) return json({ ok: false, error: "no Counter store" }, 503);
  if (method === "GET") return json({ ok: true, points: await readPoints(env), examples: EXAMPLE_POINTS });
  if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
  const parsed = await bodyOf(request);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
  const next = validatePoints(parsed.body);
  if (next.error) return json({ ok: false, error: next.error }, 400);
  await env.STMT.put(POINTS_KEY, JSON.stringify(next));
  return json({ ok: true, points: next, examples: EXAMPLE_POINTS });
}

/* HIS MAINTENANCE SWITCH, under Shop hours. POST {until} puts the Counter under maintenance at once until that time
   (stmt/maintenance.js maintSet: any time later than now), POST {off: true} lifts it at once; GET reads it. Written here directly, as the
   hours are; the key lapses a day after its time, and the guard ignores it once that time has passed. Salt Admin (/all) is never held. Under it customers
   cannot sign in and see the notice at the door; anyone already in can change nothing (stmt/maintenance.js). */
async function makerMaint(request, env, method) {
  if (!env.STMT) return json({ ok: false, error: "no Counter store" }, 503);
  if (method === "GET") return json({ ok: true, maint: await readMaint(env) });
  if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
  const parsed = await bodyOf(request);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
  if (parsed.body.off === true && Object.keys(parsed.body).length === 1) {
    await env.STMT.delete(MAINT_KEY);
    return json({ ok: true, maint: null });
  }
  const next = maintSet(parsed.body);
  if (next.error) return json({ ok: false, error: next.error }, 400);
  await env.STMT.put(MAINT_KEY, JSON.stringify(next), { expiration: Math.ceil(Date.parse(next.until) / 1000) + 86400 });
  return json({ ok: true, maint: next });
}

/* HIS CALENDAR OF MARKS (stmt/calendar.js). GET reads the list; POST {add: {name, from, to}} or {remove: id} stands at once, no Approve (it prices nothing). */
async function makerCalendar(request, env, method) {
  if (!env.STMT) return json({ ok: false, error: "no Counter store" }, 503);
  if (method === "GET") return json({ ok: true, calendar: await readCalendar(env) });
  if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
  const parsed = await bodyOf(request);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
  const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  const mint = () => [...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const next = applyCalendar(await readCalendar(env), parsed.body, today, mint);
  if (next.error) return json({ ok: false, error: next.error }, 400);
  await env.STMT.put(CAL_KEY, JSON.stringify(next.cal));
  return json({ ok: true, calendar: next.cal });
}

/* ---- THE TEST SURFACE: EVERY MOVE ON AN EXAMPLE ORDER (Asks 2, 6 and 7) ----------------------------------
 * One road for example orders, on /all and /all/test alike. Each tap composes the body the Desk would send and runs it through the order
 * book's own decideDesk in the account's fixture alone (actor deskorder), so every rule a real order keeps holds here, and nothing is
 * queued, drafted, approved or folded. Three rules live only on the Desk, and the one stateless read, fixture-check, answers them: the
 * word check, what needs their yes at Accept and a close's goods. Nothing prices: the fixture's prices are invented, so no floor is
 * asked for. Pay first is his switch here, since paid in advance is read off the real book. A retry under an id lands once. */
async function exampleFind(env, id) {
  for (const u of TEST_USERS) {
    const fixture = await exampleAccount(env, u);
    if (!fixture.ok) {
      if (fixture.status === 409) continue;
      return { response: json(fixture, fixture.status || 503) };
    }
    const found = fixture.orders.find((o) => o.id === id);
    if (found && isExample(u, id)) return { u, found };
  }
  return { response: json({ ok: false, error: "order not found" }, 404) };
}
const fixtureTerms = (o) => ({ total: +o.total || 0, qty: +o.qty, mode: o.mode, slot: o.slot || null, wantBy: o.wantBy || null });
const fixtureCheck = (env, o, move) => deskCall(env, "/_internal/maker/fixture-check", "POST", { order: fixtureTerms(o), move });
async function digestOf(value) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(value))));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const EXAMPLE_FIELDS = { preview: ["delivery", "total", "slot", "prepay"], accept: ["delivery", "total", "slot", "prepay", "rwd", "hash", "rid"],
  offer: ["delivery", "total", "slot", "hash", "rid"], withdraw: ["rid"], handed: ["qty", "close", "rid"], cash: ["amount", "rid", "due"], handpaid: ["amount", "qty", "rid"], received: ["amount", "claim", "rid"], hold: ["rid"] };
const OFFER_MS = 48 * 3600e3;
async function exampleAction(env, id, action, body) {
  if (action === "again") return json({ ok: false, error: "An example order has no rejected row to offer again." }, 409);
  const fields = EXAMPLE_FIELDS[action];
  if (!fields || Object.keys(body).some((key) => !fields.includes(key))) return json({ ok: false, error: "Unsupported order action fields." }, 400);
  for (const key of ["delivery", "total", "qty", "amount", "due"])   /* due: what his page showed owed, read as a figure and held to nothing on a practice order */
    if (body[key] !== undefined && (typeof body[key] !== "number" || !Number.isFinite(body[key]) || body[key] < 0 || body[key] > 1000000))
      return json({ ok: false, error: "Order figures must be finite, non-negative numbers." }, 400);
  if (body.prepay !== undefined && typeof body.prepay !== "boolean" || body.close !== undefined && typeof body.close !== "boolean"
    || body.slot !== undefined && body.slot !== "" && typeof body.slot !== "string" || body.hash !== undefined && typeof body.hash !== "string")
    return json({ ok: false, error: "Unsupported order action fields." }, 400);
  const f = await exampleFind(env, id);
  if (f.response) return f.response;
  const { u, found: o } = f;
  let rid = body.rid, move = null;
  /* A PRACTICE ORDER'S CASH HOLD IS JUDGED HERE, by the Desk's rule (engine/stages.mjs holdStale, whose closed and claim
     tests are copied here by hand: a change there is made here) on the fixture alone, which has no book, no yes and no request record of the Desk's:
     stale once the order is done, cancelled, declined or written off with no claim of theirs waiting, refused in the Desk's own words. Recorded is the order book's:
     cash that landed keeps a receipt under the hold's id, so a look-up of other content under that id is refused as that; any other refusal, a publication
     changed between reads among them, is no answer, so the hold stands (503). Read only: nothing is written to the fixture */
  if (action === "hold") {
    if (!RID_RE.test(String(rid || ""))) return json({ ok: false, error: "Send the action's immutable request id." }, 400);
    if (!(o.writtenOff || o.status === "done" || o.status === "cancelled" || o.status === "declined")) return json({ ok: false, code: "open", error: "the order is still open, so its cash hold stands" }, 409);
    if ((o.payments || []).some((p) => p && p.claim === "waiting") || (+o.claimed || 0) > 0.004)
      return json({ ok: false, code: "onWay", error: "money is on its way to this order, so its cash hold stands" }, 409);
    const kept = await exampleAccount(env, u, { actor: "orderreceipt", rid, request: { id, action, body } });
    const landed = !kept.ok && kept.status === 409 && kept.error === "That request id already names different content.";
    if (!kept.ok && !landed) return json({ ok: false, error: kept.error || "The order book could not be read." }, kept.status === 409 ? 503 : kept.status || 503);
    return json({ ok: true, stale: true, recorded: landed, test: true });
  }
  if (["preview", "accept", "offer"].includes(action)) {
    const delivery = o.mode === "deliver" ? (typeof body.delivery === "number" ? +body.delivery.toFixed(2) : null) : 0;
    if (delivery == null) return json({ ok: false, error: "choose the delivery charge first" }, 400);
    const total = typeof body.total === "number" && body.total > 0 ? +body.total.toFixed(2) : +o.total;
    const check = await fixtureCheck(env, o, Object.assign({ total }, body.slot ? { slot: body.slot } : {}));
    const terms = { id, status: o.status, step: (o.history || []).length, total, delivery, slot: check.slot || null, prepay: body.prepay === true };
    const hash = await digestOf(terms);
    if (action === "preview") return json({ ok: true, test: true, hash, offerHash: hash, quote: total, delivery, slot: check.slot || null,
      needsYes: check.yes === true, prepay: terms.prepay, chargeChosen: true, flags: [] });
    /* Accept carries no id of its own on his page: it is named by the figures he agreed (the hash he was shown), so a retry after the
       order has moved on is still the same tap */
    rid = rid || (action === "accept" && /^[0-9a-f]{64}$/.test(String(body.hash || "")) ? "acc" + body.hash.slice(0, 40) : rid);
    const seen = await exampleSeen(env, u, id, action, body, rid);
    if (seen) return seen;
    if (body.hash !== hash) return json({ ok: false, differs: true, error: "The figures changed since the card drew them. Read them again." }, 409);
    const until = new Date(Date.now() + OFFER_MS).toISOString();
    if (action === "accept") {
      if (check.yes) return json({ ok: false, needsYes: true, error: "this raises their price or changes their window: send it to them for their yes" }, 409);
      move = Object.assign({ status: "acknowledged", delivery, prepay: terms.prepay }, Math.abs(total - (+o.total || 0)) > 0.004 ? { total } : {},
        check.slot ? { slot: check.slot } : {});
    } else if (o.price && o.price.from !== "accept" && ["asked", "offered"].includes(o.price.state)) move = { offer: { id: String(rid || ""), total, until } };
    else {
      if (!check.yes) return json({ ok: false, error: "nothing here needs their yes: Accept it" }, 409);
      move = { offer: { id: String(rid || ""), kind: "accept", total, delivery, slot: check.slot || null, until } };
    }
  } else {
    const seen = await exampleSeen(env, u, id, action, body, rid);
    if (seen) return seen;
    if (action === "withdraw") move = { withdraw: true };
    if (action === "cash") move = { cash: { amount: body.amount } };
    /* handed over and paid, the order book's own one step (decideHandPaid), which holds every unit and exactly what is owed */
    if (action === "handpaid") move = { handover: { units: body.qty, mode: o.mode }, cash: { amount: body.amount } };
    if (action === "handed") {
      if (typeof body.qty !== "number") return json({ ok: false, error: "Say how many units were handed over." }, 400);
      const closing = body.close === true && body.qty < +o.qty - 0.004;
      if (!closing && Math.abs(body.qty - (+o.moved || 0)) < 0.0004) return json({ ok: false, error: "that is what the order already says was handed over" }, 409);
      move = { handover: Object.assign({ units: body.qty, mode: o.mode }, closing ? { close: true, total: (await fixtureCheck(env, o, { close: body.qty })).close } : {}) };
    }
    if (action === "received") {
      const waiting = (o.payments || []).filter((p) => p && p.claim === "waiting");
      const p = body.claim ? waiting.find((x) => x.at === body.claim) : waiting[0];
      if (!p) return json({ ok: false, error: "nothing they recorded is waiting to be received here" }, 409);
      if (typeof body.amount !== "number" || Math.abs(p.amount - body.amount) > 0.004) return json({ ok: false, error: "That claim amount has changed." }, 409);
      move = { verdict: { kind: "received", claim: p.at, amount: p.amount } };
    }
  }
  const shaped = await deskBody(env, move);
  if (shaped.error) return json({ ok: false, error: shaped.error }, shaped.status || 400);
  const result = await exampleAccount(env, u, { actor: "deskorder", id, rid, request: { id, action, body }, body: shaped.body });
  return json(result.ok ? { ok: true, order: result.order, test: true, ...(result.again ? { again: true } : {}) } : result, result.ok ? 200 : result.status || 503);
}
/* a tap the order book already holds under its id is answered from it, before anything is read again; other content under it is refused */
async function exampleSeen(env, u, id, action, body, rid) {
  if (!RID_RE.test(String(rid || ""))) return json({ ok: false, error: "Send the action's immutable request id." }, 400);
  const r = await exampleAccount(env, u, { actor: "orderreceipt", rid, request: { id, action, body } });
  if (!r.ok) return json(r, r.status || 503);
  return r.found ? json({ ok: true, order: r.order, test: true, again: true }) : null;
}

function internalOperation(path) {
  if (path === "/all/maker/trade-cover") return { kind: "trade-cover" };
  if (path === "/all/maker/trade-reading") return { kind: "trade-reading" };
  if (path === "/all/maker/trip-split") return { kind: "trip-split" };
  if (path === "/all/maker/undo") return { kind: "undo" };
  if (path === "/all/maker/review") return { kind: "review" };
  if (path === "/all/maker/queue") return { kind: "queue" };
  const withdrawal = /^\/all\/maker\/queue\/([^/]+)\/withdraw$/.exec(path);
  if (withdrawal) return { kind: "queue-withdraw", id: withdrawal[1] };
  if (path === "/all/maker/hours") return { kind: "hours" };
  if (path === "/all/maker/points") return { kind: "points" };
  if (path === "/all/maker/maintenance") return { kind: "maintenance" };
  /* AA10-KUL idea 4: his Counter is here switch, and the reply time beside it */
  if (path === "/all/maker/presence") return { kind: "presence" };
  /* the Counter's door to the Book asked to answer, a read that moves nothing (stmt/orders.js doorPing) */
  if (path === "/all/maker/orders-door") return { kind: "orders-door" };
  /* the books customers do not see */
  if (path === "/all/maker/books") return { kind: "books" };
  /* idea 6b: what staff recorded, read alone (stmt/staff.js staffLog) */
  if (path === "/all/maker/staff") return { kind: "staff" };
  if (path === "/all/maker/calendar") return { kind: "calendar" };
  if (path === "/all/maker/inputs") return { kind: "inputs" };
  if (path === "/all/maker/vault") return { kind: "vault" };
  if (path === "/all/maker/vault/addr") return { kind: "vault-addr" };
  if (path === "/all/maker/vault/pair") return { kind: "vault-pair" };
  if (path === "/all/maker/geo/expand") return { kind: "geo-expand" };
  /* a short Google or Apple link opened for its point, and the OpenStreetMap search as he types (stmt/place.js) */
  if (path === "/all/maker/geo/open") return { kind: "geo-open" };
  if (path === "/all/maker/geo/search") return { kind: "geo-search" };
  if (path === "/all/maker/threads") return { kind: "threads" };
  if (path === "/all/maker/bulletin") return { kind: "bulletin" };
  if (path === "/all/maker/claims") return { kind: "claims" };
  if (path === "/all/maker/pools") return { kind: "pools" };
  const pool = /^\/all\/maker\/pools\/(p[0-9]{14}-[a-z0-9]{1,8})\/close$/.exec(path);
  if (pool) return { kind: "pool-close", id: pool[1] };
  if (path === "/all/maker/vault/key") return { kind: "slip-key" };
  /* Salt Admin's Backup check: the copies kept, and one copy fetched still sealed */
  if (path === "/all/maker/backups") return { kind: "backups" };
  const sealedCopy = /^\/all\/maker\/backup\/(backup|bookexport|orderexport)\/([0-9]{4}-[0-9]{2}-[0-9]{2})$/.exec(path);
  if (sealedCopy) return { kind: "backup", what: sealedCopy[1], date: sealedCopy[2] };
  const slip = /^\/all\/maker\/slips\/([a-z0-9]{4}-[a-z0-9]{4})\/([0-9a-f]{32})$/.exec(path);
  if (slip) return { kind: "slip", u: slip[1], id: slip[2] };
  const spot = /^\/all\/maker\/pins\/([a-z0-9]{4}-[a-z0-9]{4})\/([0-9a-f]{32})$/.exec(path);
  if (spot) return { kind: "pin", u: spot[1], id: spot[2] };
  /* chat step 3: a photo a customer sent in a conversation, as filed (stmt/photo.js) */
  const pic = /^\/all\/maker\/pics\/([a-z0-9]{4}-[a-z0-9]{4})\/([0-9a-f]{32})$/.exec(path);
  if (pic) return { kind: "pic", u: pic[1], id: pic[2] };
  /* chat step 4: a photo of his, as filed apart from theirs (stmt/photo.js opicKey) */
  const opic = /^\/all\/maker\/opics\/([a-z0-9]{4}-[a-z0-9]{4})\/([0-9a-f]{32})$/.exec(path);
  if (opic) return { kind: "opic", u: opic[1], id: opic[2] };
  /* chat step 4: the public halves their phones filed, which his photo to them is sealed to (stmt/photo.js) */
  const pkeys = /^\/all\/maker\/pkeys\/([a-z0-9]{4}-[a-z0-9]{4})$/.exec(path);
  if (pkeys) return { kind: "pkeys", u: pkeys[1] };
  const claim = /^\/all\/maker\/claims\/([a-z0-9]{4}-[a-z0-9]{4})\/(a[0-9]{14}-[a-z0-9]{1,8})\/(preview|received|notfound)$/.exec(path);
  if (claim) return { kind: "claim", u: claim[1], id: claim[2], action: claim[3] };
  const thread = /^\/all\/maker\/threads\/([a-z0-9]{4}-[a-z0-9]{4})$/.exec(path);
  if (thread) return { kind: "thread", u: thread[1] };
  if (path === "/all/maker/offsets") return { kind: "offsets" };
  const rwd = /^\/all\/maker\/reward\/([A-Za-z0-9%._-]{3,160})$/.exec(path);
  if (rwd) return { kind: "reward", key: rwd[1] };
  const cust = /^\/all\/maker\/customer-reading\/([A-Za-z0-9%._-]{3,160})$/.exec(path);
  if (cust) return { kind: "customer-reading", key: cust[1] };
  const of = /^\/all\/maker\/(reward-of|customer-of)\/([A-Z][A-Z0-9-]{2,24})$/.exec(path);
  if (of) return { kind: "reading-of", which: of[1], code: of[2] };
  /* the vendors' list and one vendor's page, by owner code */
  if (path === "/all/maker/vendors") return { kind: "vendors" };
  /* turned-away demand and the pre-orders, a read */
  if (path === "/all/maker/turned") return { kind: "turned" };
  if (path === "/all/maker/week") return { kind: "week" };   /* the week, a read */
  if (path === "/all/maker/margins") return { kind: "margins" };   /* what each sale made, a read */
  if (path === "/all/maker/cash") return { kind: "cash" };   /* the 30-day cash plan, a read */
  if (path === "/all/maker/audience") return { kind: "audience" };   /* who bought what and when last, a read */
  const vendor = /^\/all\/maker\/vendor-of\/([A-Z][A-Z0-9-]{2,24})$/.exec(path);
  if (vendor) return { kind: "vendor-of", code: vendor[1] };
  const prev = /^\/all\/maker\/drift-preview\/([A-Z][A-Z0-9-]{2,24})\/([a-z]{2,12})\/(-?[0-9]{1,3})$/.exec(path);
  if (prev) return { kind: "drift-preview", code: prev[1], product: prev[2], pct: prev[3] };
  if (path === "/all/maker/ledger") return { kind: "ledger" };
  if (path === "/all/maker/stock") return { kind: "stock" };
  if (path === "/all/maker/expected") return { kind: "expected" };   /* his restock day, set from Salt Admin */
  if (path === "/all/maker/inputs/offset") return { kind: "input", input: "offset" };
  if (path === "/all/maker/inputs/stock-count") return { kind: "stock-count" };
  const input = /^\/all\/maker\/inputs\/(sale|purchase|tier-set|partner|edit|house-sizes|hush|targets|plan|loan|repay|gift|nonrev|redeem|add-id|appoint-existing|amend-id|place|ledger-amend|trip-pay|trip-join)$/.exec(path);
  if (input) return { kind: "input", input: input[1] };
  /* the drafts an entry of his own would make, read before its Send (src/own-yes.js); a new customer's too (idea 5) */
  const own = /^\/all\/maker\/inputs\/(purchase|stock-count|loan|repay|gift|nonrev|redeem|offset|trip-pay|ledger-amend|add-id)\/reading$/.exec(path);
  if (own) return { kind: "input-reading", input: own[1] };
  const customer = /^\/all\/maker\/customers\/([a-z0-9]{4}-[a-z0-9]{4})\/orders$/.exec(path);
  if (customer) return { kind: "place", u: customer[1] };
  /* the public half of his slip key, which their page in his hands seals a spot to, as /slip/key answers theirs */
  if (path === "/all/maker/slip/key") return { kind: "slip-pub" };
  if (/^\/all\/maker\/drafts$/.test(path)) return { kind: "drafts" };
  if (path === "/all/maker/drafts/decide-many") return { kind: "decide-many" };
  const dm = /^\/all\/maker\/drafts\/([^/]+)\/(approve|reject)$/.exec(path);
  if (dm) return { kind: "draft-decision", id: dm[1], decision: dm[2] };
  const om = /^\/all\/maker\/orders\/([0-9]{14}-[a-z0-9]{1,8})\/(preview|accept|offer|withdraw|handed|cash|handpaid|received|again|hold)$/.exec(path);
  if (om) return { kind: "order-action", id: om[1], action: om[2] };
  const mm = /^\/all\/maker\/orders\/([0-9]{14}-[a-z0-9]{1,8})\/(move|notfound|restate|lower)$/.exec(path);
  if (mm) return { kind: "order-move", id: mm[1], action: mm[2] };
  return null;
}

/* plan version 2: HIS PLACE IS HIS ACCEPT. The Desk's own preview, then its Accept with that preview's digest and no
   price of his, so the row is drafted at the total the sheet showed and his yes is the pre-approval that approves it where it lands (D6), as a
   group order's close does. A delivery is agreed only at a charge he chooses, which the sheet never shows, so it stays Placed for him to set; a
   row that differs from the preview waits under Approve. Nothing here throws: what did not agree says why, and the order stands Placed. */
/* Fable's review of version 2: a row the preview flags under today's Floor is never agreed blind (rule 5), it waits for him under Orders; a verdict of
   paid in advance is said on Sent; and an answer lost after the Accept landed is settled by the order as it stands (a replay of the same request). */
const oneSentence = (s) => { const t = String(s == null ? "" : s).slice(0, 200), m = /^.*?[.!?](?=\s|$)/.exec(t); return (m ? m[0] : t).trim(); };
/* a delivery whose charge he chose with it (the New sale sheet) is agreed at that charge, the preview and the Accept naming the same one */
async function asPlaced(env, o, reread, charge) {
  const deliver = o.mode === "deliver";
  if (deliver && charge === undefined) return { accepted: false, why: "Set its delivery charge under Orders to agree it." };
  const at = deliver ? { delivery: charge } : {};
  try {
    const pv = await deskCall(env, "/_internal/maker/orders/" + o.id + "/preview", "POST", at);
    if (heldUnder(pv)) return { accepted: false, why: "Its list price is under " + heldSays(pv) + ", so agree it under Orders." };
    const ac = await deskCall(env, "/_internal/maker/orders/" + o.id + "/accept", "POST", Object.assign({ hash: pv.hash }, at));
    if (ac.approved) return pv.prepay ? { accepted: true, prepay: true } : { accepted: true };
    return { accepted: false, why: ac.differs ? "Its row differs from the price you saw, so it waits under Approve." : "Its row is being drafted, so it is agreed once it lands." };
  } catch (error) {
    try { const now = reread ? await reread() : null; if (now && now.order && now.order.status !== "placed") return { accepted: true }; } catch (e) { /* said below */ }
    return { accepted: false, why: oneSentence(error && error.message || error) };
  }
}

/* plan version 3: HANDED OVER AND PAID NOW, the stall's sale on the one stream. Once agreed, the order as it stands (their credit at
   the Accept counted) is paid what it owes through the Desk's own Cash received, first, so a verdict of paid in advance never holds the goods, and
   then handed over whole through its own handover tap, each under a request id fixed by the Place's, so a retry books nothing twice. Their rows
   fold as every stage's do, in order; nothing new is booked here. A step that did not record says why, and the order keeps what landed. */
/* `owes` (the New sale sheet's Yes, owes): the goods went and no money came, so the handover alone is recorded and what it owes stands on the order */
async function handedPaid(env, o, rid, reread, owes) {
  const base = String(rid).slice(0, 58);
  let paid = false;   /* Fable's review: the cash that landed is said, and a replay goes on to the handover */
  try {
    const now = await reread(), ord = now && now.order;
    if (!ord || !ord.id) throw new Error("The order could not be read again.");
    const owed = dueOf(ord);
    if (owed > 0.004 && !owes) await deskCall(env, "/_internal/maker/orders/" + o.id + "/cash", "POST", { amount: owed, due: owed, rid: base + "-cash" });
    paid = !owes || !(owed > 0.004);
    if (+ord.qty - (+ord.moved || 0) > 0.0004) await deskCall(env, "/_internal/maker/orders/" + o.id + "/handed", "POST", { qty: +ord.qty, rid: base + "-hand" });
    return { handed: true, paid };
  } catch (error) { return { handed: false, paid, why: oneSentence(error && error.message || error) }; }
}

/* THE GLANCE'S STOCK, the Desk's STOCK figures a book as they came (the desk measured them; nothing here does),
   and beside each the day he expects its next lot from this site's own KV `expected` (F4, set from the Desk's Stock), kept only while it is
   today or later in Kuala Lumpur: expectedSet drops a passed day only when the next one is set. */
/* the practice page's turned-away demand, invented: one decline for place, one of theirs, one pre-order waiting */
const EXAMPLE_TURNED = { since: "2026-11-19", until: "2026-12-18", days: 30,
  rows: [{ id6: "a1b2c3", code: "TEST", product: "salt", units: 2.5, rm: 230, at: "2026-12-16T03:00:00Z", day: "2026-12-16", kind: "declined", why: "place", pre: false, short: false },
    { id6: "d4e5f6", code: "TEST", product: "salt", units: 5, rm: 450, at: "2026-12-10T05:00:00Z", day: "2026-12-10", kind: "cancelledByThem", why: "none", pre: true, short: false }],
  preOrders: [{ id6: "d4e5f6", code: "TEST", product: "salt", units: 5, at: "2026-12-09T05:00:00Z", waitedDays: null },
    { id6: "g7h8j9", code: "TEST", product: "salt", units: 2.5, at: "2026-12-15T05:00:00Z", waitedDays: null }],
  byBook: { salt: { orders: 2, units: 7.5, rm: 680, byWhy: { place: 1, none: 1 } } }, pre: { orders: 2, units: 7.5, waiting: 1, waitingUnits: 2.5 } };
/* the practice page's week, invented: salt alone, eight weeks to the week of 14 Dec, a target of 1,000 */
const EXAMPLE_WEEK = (function () {
  const weeks = ["2026-12-14", "2026-12-07", "2026-11-30", "2026-11-23", "2026-11-16", "2026-11-09", "2026-11-02", "2026-10-26"];
  const row = (week, i) => ({ week, partial: i === 0, units: 20 - i, revenue: 1800 - i * 50, margin: 820 - i * 20, noCost: 0, cashIn: 1700 - i * 40, undatedPays: 0,
    cover: i === 0 ? 6 : null, turned: { orders: i === 0 ? 1 : 0, units: i === 0 ? 2.5 : 0 }, fresh: i === 1 ? 1 : 0, lapsed: i === 2 ? 1 : 0,
    freshCodes: i === 1 ? ["TEST"] : [], lapsedCodes: i === 2 ? ["TEST"] : [] });
  const salt = weeks.map(row), all = salt.map((w) => Object.assign({}, w, { units: null, cover: null, turned: { orders: w.turned.orders, units: null } }));
  return { today: "2026-12-18", weeks, days: 5, books: { salt }, all, targets: { v: 1, at: null, books: { salt: { marginRM: 1000 } }, all: null },
    against: { salt: { marginRM: 1000, pct: 82, lastPct: 80 }, all: null }, wow: { salt: 3, all: 3 },
    /* Wave 1, item 5: invented figures, one kept week and one rebuilt */
    forecast: { salt: { next7: 21, n: 2, scored: 2, mape: 15, bias: -14, last: { week: "2026-12-07", on: "2026-12-07", kind: "kept", forecast: 17, actual: 20, err: -3, pct: -15 },
      rows: [{ week: "2026-12-07", on: "2026-12-07", kind: "kept", forecast: 17, actual: 20, err: -3, pct: -15 }, { week: "2026-11-30", on: "2026-11-30", kind: "rebuilt", forecast: 18.4, actual: 21.5, err: -3.1, pct: -14 }] } } };
})();
const EXAMPLE_STOCK = { ok: true, today: null, books: { salt: { shelf: 12, free: 9, commit: 5, coverDays: 6, transit: 20, light: "green" } } };
/* A RESTOCK DAY FROM SALT ADMIN is the book and the day alone, the day a YYYY-MM-DD or null to clear;
   the day's own rules (today or later in Kuala Lumpur, within a year) are the Counter's, in expectedSet, and the book's the Desk's, against its mirror */
function expectedFault(b) {
  const k = Object.keys(b || {});
  return k.length === 2 && k.includes("product") && k.includes("on") ? null : "Send only the book and the day.";
}
const EXAMPLE_DAY = () => klDay(new Date(Date.now() + 3 * 864e5).toISOString());

function stockWithDates(desk, expected, test) {
  const today = klDay(new Date().toISOString()), books = {}, by = {};
  for (const [p, b] of Object.entries(desk && desk.books && typeof desk.books === "object" ? desk.books : {})) {
    books[p] = { shelf: b && b.shelf, free: b && b.free, commit: b && b.commit, coverDays: b && b.coverDays, transit: b && b.transit,
      ...(b && (b.light === "green" || b.light === "yellow" || b.light === "amber" || b.light === "red") ? { light: b.light } : {}) };   /* the five figures and the light, nothing else */
    const v = expected && typeof expected === "object" ? expected[p] : null;
    by[p] = typeof v === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(v) && v >= today ? v : null;
  }
  return { ok: true, ...(test ? { test: true } : {}), today: desk && desk.today || null, books, by };
}

/* the practice page's cash plan, invented: four days that move money out of thirty, one dip under nought */
const EXAMPLE_CASH = (() => {
  const day = (d) => new Date(Date.parse("2026-12-18T00:00:00Z") + d * 864e5).toISOString().slice(0, 10);
  const L = (d, dir, rm, label, sure, book) => ({ day: day(d), dir, rm, label, sure, book });
  const moves = { 0: [L(0, "out", 825, "Supplier bill SA5-BTR", "booked", "salt")], 2: [L(2, "in", 260, "Receivable CY4-KLC", "booked", "salt"), L(2, "in", 310, "Expected sales", "estimate", "salt")],
    5: [L(5, "out", 1300, "Next lot", "plan", "salt")], 9: [L(9, "in", 1500, "Open order", "agreed", "salt")] };
  let cash = 1200;
  const rows = [];
  for (let d = 0; d <= 30; d++) {
    const ls = moves[d] || [], tin = ls.filter((x) => x.dir === "in").reduce((a, x) => a + x.rm, 0), tout = ls.filter((x) => x.dir === "out").reduce((a, x) => a + x.rm, 0);
    cash = +(cash + tin - tout).toFixed(2);
    rows.push({ d, day: day(d), in: tin, out: tout, cash, lines: ls });
  }
  return { today: day(0), rows, known: true, opening: 1200, cashOn: day(0), run: null, low: { day: day(5), rm: -355 }, lowSure: { day: day(0), rm: 375 }, under: { day: day(5), rm: -355 },
    end: 1145, inAll: 2070, outAll: 2125, nextLot: { day: day(5), rm: 1300, after: -355 }, nextLotPlan: { book: "salt", day: day(5), rm: 1300, units: 25 }, forecastToday: true, ordersRead: true,
    undated: [{ dir: "in", rm: 175, label: "Loan to collect CS6-PER", sure: "booked", book: null, rid: "l003" }], notes: [], loans: [{ rid: "l003", party: "CS6-PER", direction: "out", day: null }] };
})();

/* THE TEST SURFACE: what Salt Admin may do under /all/test, on the example orders and the test accounts
   alone. Every other kind, every real order and every real username answers 404; the reads come from the fixtures and call no Desk route;
   a reply on a test account's thread is written in-process and wakes nobody (Fable's review). */
const TEST_KINDS = { review: ["GET"], "order-action": ["POST"], "order-move": ["POST"], claim: ["POST"], claims: ["GET"], thread: ["POST"],
  turned: ["GET"], week: ["GET"], cash: ["GET"], audience: ["GET"], threads: ["GET"], pools: ["GET"], hours: ["GET"], points: ["GET"], stock: ["GET"], expected: ["POST"], place: ["POST"], "slip-pub": ["GET"], calendar: ["GET", "POST"] };
async function testMaker(request, env, op) {
  const method = request.method;
  if (!Object.hasOwn(TEST_KINDS, op.kind) || !TEST_KINDS[op.kind].includes(method)) return json({ ok: false, error: "not found" }, 404);
  if ((op.kind === "order-action" || op.kind === "order-move") && !EXAMPLE_ID.test(op.id)) return json({ ok: false, error: "not found" }, 404);
  if ((op.kind === "claim" || op.kind === "thread" || op.kind === "place") && !isTest(op.u)) return json({ ok: false, error: "not found" }, 404);
  const fixtures = async (read) => {
    const out = [];
    for (const u of TEST_USERS) {
      const fixture = await exampleAccount(env, u);
      if (!fixture.ok) { if (fixture.status === 409) continue; throw Object.assign(new Error(fixture.error), { status: fixture.status || 503 }); }
      out.push(...read(u, fixture));
    }
    return out;
  };
  if (op.kind === "review") {
    const orders = await fixtures((u, f) => f.orders.map((o) => ({ ...o, u: o.u || u, test: true })));
    return json({ ok: true, test: true, orders, drafts: [], refused: [], queue: [], unreadable: [], trips: [], sameDay: [], rows: [], refunds: {} });
  }
  /* the glance's stock: one fixed example book and a day three days on, nothing real read and no Desk called */
  /* the practice calendar is an invented one; Add and Remove answer by the real rules against it and store nothing (his marks are never written from /all/test) */
  if (op.kind === "calendar") {
    const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10), day = (n) => new Date(Date.parse(today) + n * 864e5).toISOString().slice(0, 10);
    const example = { v: 1, list: [{ id: "e0e0e0e0e0e0", name: "Payday", from: day(10), to: day(12) }] };
    if (method === "GET") return json({ ok: true, test: true, calendar: example });
    const parsed = await bodyOf(request);
    if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
    const next = applyCalendar(example, parsed.body, today, () => "e1e1e1e1e1e1");
    if (next.error) return json({ ok: false, error: next.error }, 400);
    return json({ ok: true, test: true, calendar: next.cal });
  }
  if (op.kind === "stock") return json(stockWithDates(EXAMPLE_STOCK, { salt: EXAMPLE_DAY() }, true));
  /* a restock day set on the practice page answers by the Counter's own rules against the example book and its day, and stores nothing */
  if (op.kind === "expected") {
    const parsed = await bodyOf(request);
    if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
    const fault = expectedFault(parsed.body);
    if (fault) return json({ ok: false, error: fault }, 400);
    if (!Object.hasOwn(EXAMPLE_STOCK.books, parsed.body.product)) return json({ ok: false, error: "that is not one of the book's products" }, 400);
    const r = expectedSet({ salt: EXAMPLE_DAY() }, parsed.body.product, parsed.body.on, new Date().toISOString());
    if (r.error) return json({ ok: false, error: r.error }, 400);
    return json({ ok: true, test: true, expected: r.expected });
  }
  if (op.kind === "turned") return json({ ok: true, test: true, reading: EXAMPLE_TURNED });
  if (op.kind === "week") return json({ ok: true, test: true, reading: EXAMPLE_WEEK });
  if (op.kind === "cash") return json({ ok: true, test: true, reading: EXAMPLE_CASH });
  /* Tell customers: the practice accounts have bought nothing real, so no audience but Everyone and Pick holds one */
  if (op.kind === "audience") return json({ ok: true, test: true, reading: { today: klDay(new Date().toISOString()), books: [], codes: {} } });
  if (op.kind === "claims") return json({ ok: true, test: true, claims: await fixtures((u, f) => f.account.claims.map((c) => ({ ...c, test: true }))) });
  if (op.kind === "pools") {
    const pools = [];
    for (const u of TEST_USERS) pools.push(...(await examplePools(env, u, true)).map((p) => ({ ...p, test: true })));
    return json({ ok: true, test: true, pools });
  }
  if (op.kind === "threads") {
    const threads = [];
    for (const u of TEST_USERS) { const t = await exampleThread(env, u); if (t) threads.push(Object.assign({}, t, { u, code: "TEST", test: true })); }
    return json({ ok: true, test: true, threads });
  }
  if (op.kind === "thread") {
    const parsed = await bodyOf(request);
    if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
    const b = parsed.body;
    /* chat step 2b: that he has seen a practice account's lines, or his pin on its chat, alone in its body */
    const sp = b && typeof b === "object" && !Array.isArray(b) && Object.keys(b).every((k) => ["rid", "seen", "upto", "pin"].includes(k)) && RID_RE.test(String(b.rid || ""))
      && (b.seen === true ? seenLid(b.upto, "desk") && b.pin === undefined : typeof b.pin === "boolean" && b.upto === undefined);
    /* chat step 2c: his delete of a line of his on a practice account's chat, or his reaction on one of its lines, alone in its body; his edit rides
       as a reply does, its new words in `message` beside the line it names */
    const dr = !sp && b && typeof b === "object" && !Array.isArray(b) && RID_RE.test(String(b.rid || ""))
      && (Object.keys(b).every((k) => ["rid", "del"].includes(k)) && typeof b.del === "string" && LID_RE.test(b.del)
        || Object.keys(b).every((k) => ["rid", "react", "emoji"].includes(k)) && typeof b.react === "string" && LID_RE.test(b.react) && typeof b.emoji === "string");
    const ed = b && b.edit !== undefined ? b.re === undefined && typeof b.edit === "string" && LID_RE.test(b.edit) && typeof b.message === "string" : true;
    /* an announcement to a practice account rides as a reply marked true, quoting and editing nothing, and the book's own
       limits answer it in the fixture */
    const an = b && b.ann !== undefined ? b.ann === true && typeof b.message === "string" && b.re === undefined && b.edit === undefined : true;
    if (!sp && !dr && (!ed || !an || Object.keys(b).some((k) => !["rid", "message", "noReply", "re", "edit", "ann"].includes(k)) || !RID_RE.test(String(b.rid || ""))
      || (b.noReply === true) === (typeof b.message === "string") || typeof b.message === "string" && (!b.message.trim() || !LINKS.fits(b.message, 200))
      || b.re !== undefined && (typeof b.message !== "string" || typeof b.re !== "string" || !LID_RE.test(b.re))))
      return json({ ok: false, error: "A reply needs its fixed request id and one message of 1 to 200 characters (with the line it answers, if any), or No reply needed." }, 400);
    if (typeof b.message === "string") await fixtureCheck(env, { total: 0, qty: 1, mode: "collect" }, { texts: [b.message] });
    const r = await exampleDeskSay(env, op.u, b);
    return r.error ? json({ ok: false, error: r.error, ...(r.code ? { code: r.code } : {}) }, r.status || 400) : json({ ok: true, test: true, thread: r.thread });
  }
  return null;   /* the moves and the claim road: the ordinary handlers, which keep example ids and test accounts on their own roads */
}

export async function handleMaker(request, env, pathname, verifiedIdentity, opts = {}) {
  if (!allowedOwner(verifiedIdentity)) return json({ ok: false, error: "Admin access required" }, 403);
  if (!pathname.startsWith("/all/maker/")) return json({ ok: false, error: "not found" }, 404);
  const op = internalOperation(pathname);
  if (!op) return json({ ok: false, error: "not found" }, 404);
  /* the code that acted rides with every Desk call this request makes (deskCall), held beside the
     bindings for this request alone, never in a shared place */
  if (codeOf(opts.by)) env = Object.create(env, { MAKER_BY: { value: codeOf(opts.by) } });
  const method = request.method;
  try {
    if (opts.test === true) {
      const answered = await testMaker(request, env, op);
      if (answered) return answered;
    }
    if (op.kind === "trade-cover") {
      if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      const parsed = await bodyOf(request);
      if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
      return json(await deskCall(env, "/_internal/maker/trade-cover", "POST", parsed.body));
    }
    if (op.kind === "trade-reading") {
      /* and as a GET, the Bill's read of what an order's goods cost, a read that sends nothing: its query is the same body,
         the four fields and a day, nothing else carried */
      if (method === "GET") {
        const q = new URL(request.url).searchParams, body = { direction: q.get("direction") || "", product: q.get("product") || "", qty: Number(q.get("qty")), total: Number(q.get("total")) };
        if (q.get("date")) body.date = q.get("date");
        return json(await deskCall(env, "/_internal/maker/trade-reading", "POST", body));
      }
      if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      const parsed = await bodyOf(request);
      if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
      return json(await deskCall(env, "/_internal/maker/trade-reading", "POST", parsed.body));
    }
    /* plan 3: one payment for an order of several books, split by the Desk before anything is sent; a read */
    if (op.kind === "trip-split") {
      if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      const parsed = await bodyOf(request);
      if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
      if (Object.keys(parsed.body).some((key) => !["trip", "amount"].includes(key)))
        return json({ ok: false, error: "Send only the order and the amount." }, 400);
      return json(await deskCall(env, "/_internal/maker/trip-split", "POST", parsed.body));
    }
    /* plan 4: one sale's History and the undo of its newest move, read by the Desk; a read, nothing is sent */
    if (op.kind === "undo") {
      if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      const parsed = await bodyOf(request);
      if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
      if (Object.keys(parsed.body).length !== 1 || !["rid", "order"].includes(Object.keys(parsed.body)[0]))
        return json({ ok: false, error: "Send only the row or the order." }, 400);
      return json(await deskCall(env, "/_internal/maker/undo", "POST", parsed.body));
    }
    if (op.kind === "hours") return await makerHours(request, env, method);
    if (op.kind === "points") return await makerPoints(request, env, method);
    if (op.kind === "maintenance") return await makerMaint(request, env, method);
    if (op.kind === "presence") return await makerPresence(request, env, method);
    if (op.kind === "orders-door") {
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      const r = await doorPing(env);
      return json(r, r.ok ? 200 : 503);
    }
    if (op.kind === "books") return await makerBooks(request, env, method);
    if (op.kind === "staff") return method === "GET" ? json(Object.assign({ ok: true }, await staffLog(env))) : json({ ok: false, error: "method not allowed" }, 405);
    if (op.kind === "calendar") return await makerCalendar(request, env, method);
    /* THE POOL, A GROUP ORDER: his read of every one, his opening of one (a product, a size, a target, a closing day), and his
       Close. Close is the order book's first (each joiner told once), then each joined order is previewed and accepted through
       the Desk, as his own Accept on its card would be; a joined order the Desk will not accept is written on the pool as
       closeLeft with its reason, the rest carry on, and Close again retries only those. Under the target it still closes. */
    if (op.kind === "pools") {
      if (method === "GET") return json({ ok: true, pools: await allPools(env) });
      if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      const parsed = await bodyOf(request);
      if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
      const r = await poolOpen(env, parsed.body);
      return r.error ? json({ ok: false, error: r.error, ...(r.code ? { code: r.code } : {}) }, r.status || 400) : json({ ok: true, pool: r.pool });
    }
    if (op.kind === "pool-close") {
      if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      const parsed = await bodyOf(request);
      if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
      if (Object.keys(parsed.body).length) return json({ ok: false, error: "Close takes an empty object." }, 400);
      const first = await poolClose(env, op.id, {});
      if (first.error) return json({ ok: false, error: first.error, ...(first.code ? { code: first.code } : {}) }, first.status || 400);
      /* the first close answers every order still to acknowledge; a Close again only the ones it could not */
      const left = new Set(((first.pool && first.pool.closeLeft) || []).map((x) => x.id));
      const todo = first.joined.filter((j) => j.status === "placed" && (first.closed || !left.size || left.has(j.id)));
      const accepted = [], failed = [];
      for (const j of todo) {
        try {
          const pv = await deskCall(env, "/_internal/maker/orders/" + j.id + "/preview", "POST", {});
          const ac = await deskCall(env, "/_internal/maker/orders/" + j.id + "/accept", "POST", { hash: pv.hash });
          if (ac.differs) failed.push({ id: j.id, why: "its row differs from the preview and waits under Approve" });
          else accepted.push(j.id);
        } catch (error) { failed.push({ id: j.id, why: String(error && error.message || error).slice(0, 200) }); }
      }
      let pool = first.pool;
      if (JSON.stringify(failed) !== JSON.stringify((pool && pool.closeLeft) || [])) {
        const written = await poolClose(env, op.id, { left: failed });
        if (written.pool) pool = written.pool;
      }
      return json({ ok: true, pool, accepted, left: failed });
    }
    /* Salt Admin A to C, P4: A DELIVERY'S SAVED SPOT, as filed: ciphertext off the Counter's own store, no Desk hop, opened in
       his browser after the one unlock. Read with keep false, so looking never keeps a finished delivery's spot past its 30 days. */
    if (op.kind === "pin") {
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      const pin = env.STMT ? await readPin(env, op.u, op.id, false) : null;
      return pin ? json({ ok: true, pin }) : json({ ok: false, error: "that location is not kept" }, 404);
    }
    /* A PHOTO A CUSTOMER SENT, as filed: ciphertext off the Counter's own store, no Desk hop, opened in his
       browser after the one unlock, as a delivery's spot is. Deleted by them inside its minutes, or past its 30 days, it is not kept. */
    if (op.kind === "pic") {
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      const photo = env.STMT ? await readPhoto(env, op.u, op.id) : null;
      return photo ? json({ ok: true, photo }) : json({ ok: false, error: "that photo is not kept" }, 404);
    }
    /* chat step 4: his own photo, sealed once and wrapped for him beside their phones, read back from where his alone are filed */
    if (op.kind === "opic") {
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      const photo = env.STMT ? await readPhotoOut(env, op.u, op.id) : null;
      return photo ? json({ ok: true, photo }) : json({ ok: false, error: "that photo of his is not kept" }, 404);
    }
    /* THE KEYS THEIR PHONES MADE, which his photo to them is sealed to in his browser; none for a practice account,
       which is sent no photo */
    if (op.kind === "pkeys") {
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return json({ ok: true, keys: env.STMT && !isTest(op.u) ? await readKeys(env, op.u) : [] });
    }
    /* THE BACKUP CHECK. The copies the Desk keeps (days, sizes, the public key in
       service), and one copy relayed still sealed: opened only on his phone, with the key file and the one unlock. Never on the test surface. */
    if (op.kind === "backups") {
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return json(await deskCall(env, "/_internal/maker/backups", "GET"));
    }
    if (op.kind === "backup") {
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return await backupRelay(env, op.what, op.date);
    }
    if (op.kind === "slip" || op.kind === "slip-key" || op.kind === "claims") {
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      if (op.kind === "slip-key") return json(await deskCall(env, "/_internal/maker/vault/key", "GET"));
      if (op.kind === "slip") return json(await deskCall(env, "/_internal/maker/slips/" + op.u + "/" + op.id, "GET"));
      const result = await deskCall(env, "/_internal/maker/claims", "GET");
      if (!Array.isArray(result.claims)) return json({ ok: false, error: "The Desk claim list was unreadable." }, 502);
      for (const u of TEST_USERS) {
        const fixture = await exampleAccount(env, u);
        if (!fixture.ok) {
          if (fixture.status === 409) continue;
          return json(fixture, fixture.status || 503);
        }
        result.claims.push(...fixture.account.claims.map((claim) => ({ ...claim, test: true })));
      }
      return json(result);
    }
    if (op.kind === "claim") {
      if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      const parsed = await bodyOf(request);
      if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
      const body = parsed.body;
      const fields = op.action === "preview" ? [] : op.action === "received" ? ["hash", "covered", "rid"] : ["amount", "rid"];
      if (Object.keys(body).some((key) => !fields.includes(key))
        || op.action !== "preview" && (!RID_RE.test(String(body.rid || ""))
          || op.action === "received" && (typeof body.hash !== "string"
            || body.covered !== undefined && typeof body.covered !== "boolean")
          || op.action === "notfound" && (typeof body.amount !== "number" || !Number.isFinite(body.amount))))
        return json({ ok: false, error: "Send the claim preview and its immutable action id." }, 400);
      if (!isTest(op.u)) return json(await deskCall(env,
        "/_internal/maker/claims/" + op.u + "/" + op.id + "/" + op.action, "POST", body));
      const intention = { id: op.id, action: op.action, body };
      if (op.action !== "preview") {
        const receipt = await exampleAccount(env, op.u, { actor: "receipt", rid: body.rid, request: intention });
        if (!receipt.ok) return json(receipt, receipt.status || 503);
        if (receipt.found) return json({ ok: true, claim: receipt.claim, again: true, test: true });
      }
      const snapshot = await exampleAccount(env, op.u);
      if (!snapshot.ok) return json(snapshot, snapshot.status || 503);
      const preview = await deskCall(env, "/_internal/maker/fixture-claims/" + op.u + "/" + op.id + "/preview",
        "POST", snapshot);
      if (!preview.claim || !Number.isFinite(preview.claim.amount) || !Number.isFinite(preview.left)
        || typeof preview.hash !== "string" || !Array.isArray(preview.rows))
        return json({ ok: false, error: "The Desk claim preview was unreadable." }, 502);
      if (op.action === "preview") return json(preview);
      if (op.action === "notfound" && Math.abs(body.amount - preview.claim.amount) > 0.004)
        return json({ ok: false, error: "That claim amount has changed." }, 409);
      if (op.action === "received" && body.hash !== preview.hash)
        return json({ ok: false, error: "The acceptance rows changed. Preview them again.", differs: true }, 409);
      if (op.action === "received" && (body.covered ? preview.left <= 0.004 : preview.left > 0.004))
        return json({ ok: false, error: body.covered ? "Their rows owe all of it." : "Part of this claim exceeds what the rows owe." }, 409);
      const result = await exampleAccount(env, op.u, { actor: "desk", id: op.id,
        rid: body.rid, request: intention, revision: preview.revision, expectedGeneration: preview.generation, rows: preview.rows,
        body: { verdict: { kind: op.action === "received" ? "received" : "notfound",
          amount: preview.claim.amount, ...(body.covered ? { covered: true } : {}) } } });
      return json(result.ok ? { ok: true, claim: result.claim, test: true } : result, result.ok ? 200 : result.status || 503);
    }
    if (op.kind === "threads" || op.kind === "thread" || op.kind === "bulletin") {
      const read = method === "GET" && op.kind !== "thread";
      if (!read && !(method === "POST" && op.kind !== "threads"))
        return json({ ok: false, error: "method not allowed" }, 405);
      const parsed = read ? {} : await bodyOf(request, op.kind === "thread" ? PHOTO_BODY_MAX : undefined);
      if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
      /* HIS PHOTO ON THEIR CHAT, sealed in his browser (stmt/photo.js): swapped for its id here, so the Desk and the book
         see the id alone, and filed once the recorded line names it; a retry under the same request id files it then if the first did not.
         A practice account is sent none, and a body naming an id itself is refused. */
      if (op.kind === "thread" && ["photo", "pic", "photos", "pics", "file", "doc", "voice", "aud"].some((k) => k in parsed.body)) {
        if (isTest(op.u)) return json({ ok: false, error: "A practice account is sent no photo." }, 400);
        const ph = await takeOutPhoto(parsed.body);
        if (ph.error) return json({ ok: false, error: ph.error }, ph.status || 400);
        const result = await deskCall(env, "/_internal/maker/threads/" + op.u, "POST", ph.body);
        /* a line recorded whose photo the store refused answers 503: Salt Admin keeps the photo and sends it again under its request id */
        const filed = result && result.ok ? await keepPhotosOut(env, op.u, ph, result.thread) : false;   /* chat step 5: or each of his album */
        if (filed === null) return json({ ok: false, error: PHOTO_UNKEPT }, 503);
        return json(result);
      }
      const route = op.kind === "bulletin" ? "/bulletin" : "/threads" + (op.u ? "/" + op.u : "");
      return json(await deskCall(env, "/_internal/maker" + route, method, parsed.body));
    }
    if (op.kind === "geo-open" || op.kind === "geo-search") {
      if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      const parsed = await bodyOf(request);
      if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
      const field = op.kind === "geo-open" ? "url" : "q";
      if (Object.keys(parsed.body).length !== 1 || typeof parsed.body[field] !== "string")
        return json({ ok: false, error: op.kind === "geo-open" ? "Send only the map link." : "Send only the words." }, 400);
      /* his search keeps what it found ten minutes and, where Photon fails, asks Geoapify with the Worker's own secret
         GEOAPIFY_KEY (stmt/place.js; trimmed, so one pasted with a space or a line end still works); a refusal while Photon rests says
         how long is left, so the page asks again then. Every field of his place search sends here, the delivery spot's Place it among them */
      const out = op.kind === "geo-open" ? await mapsOpen(parsed.body.url, fetch)
        : await placeSearch(parsed.body.q, fetch, { keep: true, key: env && typeof env.GEOAPIFY_KEY === "string" ? env.GEOAPIFY_KEY.trim() : undefined });
      return json(out.ok ? out : { ok: false, error: out.error, ...(out.after ? { after: out.after } : {}) }, out.ok ? 200 : out.status);
    }
    if (op.kind === "geo-expand") {
      if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      const parsed = await bodyOf(request);
      if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
      if (Object.keys(parsed.body).length !== 1 || typeof parsed.body.url !== "string")
        return json({ ok: false, error: "Send only the short map link." }, 400);
      return json(await deskCall(env, "/_internal/maker/geo/expand", "POST", parsed.body));
    }
    if (op.kind === "stock") {
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      const desk = await deskCall(env, "/_internal/maker/stock", "GET");
      let expected = {};
      try { expected = (await env.STMT.get("expected", "json")) || {}; } catch (e) { expected = {}; }   /* a failed read drops the dates, never the figures */
      return json(stockWithDates(desk, expected, false));
    }
    /* his restock day through the Desk, which checks the book against its mirror, relays the day to this Worker's own
       store (KV expected, by expectedSet's rules) and asks for a publish; the Desk's own Restock date card did the same until now */
    if (op.kind === "expected") {
      if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      const parsed = await bodyOf(request);
      if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
      const fault = expectedFault(parsed.body);
      if (fault) return json({ ok: false, error: fault }, 400);
      return json(await deskCall(env, "/_internal/maker/expected", "POST", { product: parsed.body.product, on: parsed.body.on }));
    }
    if (op.kind === "ledger") {
      if (method !== "GET" && method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      return json(await deskCall(env, "/_internal/maker/ledger", method, method === "POST" ? {} : undefined));
    }
    if (op.kind === "reward") {
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return json(await deskCall(env, "/_internal/maker/reward/" + op.key, "GET"));
    }
    if (op.kind === "reading-of") {   /* an account's reward and This customer by its code, reads that write nothing */
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return json(await deskCall(env, "/_internal/maker/" + op.which + "/" + op.code, "GET"));
    }
    if (op.kind === "turned") {   /* turned-away demand, a read that writes nothing */
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return json(await deskCall(env, "/_internal/maker/turned", "GET"));
    }
    if (op.kind === "week") {   /* the week, a read that writes nothing */
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return json(await deskCall(env, "/_internal/maker/week", "GET"));
    }
    if (op.kind === "margins") {   /* what each sale made and whether salt is due a count, a read that writes nothing */
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return json(await deskCall(env, "/_internal/maker/margins", "GET"));
    }
    if (op.kind === "cash") {   /* the cash plan, a read that writes nothing */
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return json(await deskCall(env, "/_internal/maker/cash", "GET"));
    }
    if (op.kind === "audience") {   /* who bought what and when last, a read that writes nothing */
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return json(await deskCall(env, "/_internal/maker/audience", "GET"));
    }
    if (op.kind === "vendors" || op.kind === "vendor-of") {   /* the vendors' readings, reads that write nothing */
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return json(await deskCall(env, "/_internal/maker/" + (op.kind === "vendors" ? "vendors" : "vendor-of/" + op.code), "GET"));
    }
    if (op.kind === "customer-reading") {   /* This customer, a read that writes nothing */
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return json(await deskCall(env, "/_internal/maker/customer-reading/" + op.key, "GET"));
    }
    if (op.kind === "drift-preview") {   /* Their % shown live before Approve, a read that writes nothing */
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return json(await deskCall(env, "/_internal/maker/drift-preview/" + op.code + "/" + op.product + "/" + op.pct, "GET"));
    }
    if (op.kind === "offsets") {
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return json(await deskCall(env, "/_internal/maker/offsets", "GET"));
    }
    if (op.kind === "inputs") {
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return json(await deskCall(env, "/_internal/maker/inputs", "GET"));
    }
    if (op.kind === "vault" || op.kind === "vault-addr" || op.kind === "vault-pair") {
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return json(await deskCall(env, "/_internal/maker/vault" + (op.kind === "vault-addr" ? "/addr" : op.kind === "vault-pair" ? "/pair" : ""), "GET"));
    }
    if (op.kind === "stock-count" || op.kind === "input") {
      if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      const parsed = await bodyOf(request);
      if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
      return json(await deskCall(env, "/_internal/maker/inputs/" + (op.input || "stock-count"), "POST", parsed.body));
    }
    if (op.kind === "input-reading") {
      if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      const parsed = await bodyOf(request);
      if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
      return json(await deskCall(env, "/_internal/maker/inputs/" + op.input + "/reading", "POST", parsed.body));
    }
    if (op.kind === "slip-pub") {
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return json({ ok: true, key: await slipPub(env) });
    }
    /* his Place, made on their own page opened by the master, carries what a
       customer's Place carries (a sheet's line, a delivery window, a sealed spot, Order again, a day) into the same placeOrder, stamped
       "desk". It refuses a note (his words reach them on the order's thread, which the Desk checks), an ask or a figure of his own, and a
       group order. The sealed spot is taken off the body for its id and filed once the order names it, as on their road; a test
       account's is dropped and its order goes to its fixture. */
    if (op.kind === "place") {
      if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      const parsed = await bodyOf(request);
      if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
      const fields = ["product", "qty", "mode", "unit", "total", "place", "forFriend", "rid", "week", "digest", "wantBy", "sheet", "slot", "pin", "againOf", "now", "on", "buyer", "owes", "delivery"];
      if (Object.keys(parsed.body).some((key) => !fields.includes(key)) || !RID_RE.test(String(parsed.body.rid || ""))
        || typeof parsed.body.digest !== "string" || typeof parsed.body.forFriend !== "boolean")
        return json({ ok: false, error: "Send a quoted order and its request id, without private fields." }, 400);
      /* the New sale sheet: the delivery charge he chose with the sale, so a delivery is agreed in the same request */
      const charge = parsed.body.delivery;
      if (charge !== undefined && (parsed.body.mode !== "deliver" || typeof charge !== "number" || !Number.isFinite(charge) || charge < 0 || charge > 1000 || Math.abs(charge * 100 - Math.round(charge * 100)) > 1e-6))
        return json({ ok: false, error: "A delivery charge is a figure from 0 to 1,000, on a delivery." }, 400);
      /* plan version 3: Handed over and paid now, his alone, for a collected order, or a delivery that names its charge */
      if (parsed.body.now !== undefined && (typeof parsed.body.now !== "boolean" || parsed.body.now && parsed.body.mode !== "collect" && charge === undefined))
        return json({ ok: false, error: "Handed over and paid now is for an order collected here, or a delivery with its charge." }, 400);
      if (parsed.body.owes !== undefined && (typeof parsed.body.owes !== "boolean" || parsed.body.owes && parsed.body.now !== true))
        return json({ ok: false, error: "They owe it is for a sale handed over now." }, 400);
      /* plan version 4 (Fable's F2): a day of the sale only on a sale handed over and paid now, so its handover and its payment take that day too;
         the order book bounds it (onFaultSite) and the Desk's preview holds it to the book's newest lot */
      if (parsed.body.on !== undefined && parsed.body.now !== true)
        return json({ ok: false, error: "A sale is dated another day only when it is handed over and paid now." }, 400);
      if (!env.STMT) return json({ ok: false, error: "no Counter store" }, 503);
      const account = await accountRecord(env, op.u);
      if (!account) return json({ ok: false, error: "account not found" }, 404);
      const tp = await takePin(parsed.body);
      if (tp.error) return json({ ok: false, error: tp.error, ...(tp.code ? { code: tp.code } : {}) }, tp.status || 400);
      const body = tp.body, handNow = body.now === true, owes = body.owes === true;
      delete body.now; delete body.owes; delete body.delivery;   /* his word on this Place, never the order's: the order book keeps what a customer's Place keeps */
      if (isTest(op.u) && body.pin) delete body.pin;
      /* a test account's order goes to its fixture on this road too, never the book (the test surface, Ask 4) */
      const result = isTest(op.u) ? await examplePlace(env, op.u, body, "desk") : await placeOrder(env, op.u, body, "desk");
      if (!result.order) return json({ ok: false, ...result }, result.status || 400);
      if (tp.pin && !isTest(op.u)) await keepPin(env, op.u, tp.pin, result.order.pin);
      /* his answer C: their phone is told, in fixed words, once the order is recorded; a practice account wakes nobody, and a replay of the same
         request wakes nobody. Before the Accept (Fable's review of version 2): its banner, Order confirmed with the pay case, is the one they keep */
      if (!isTest(op.u) && !result.again) await wakeCustomer(env, op.u, onSheet({ k: "placed", o: result.order.id }, result.order));
      /* plan version 2, his answer B: HIS PLACE IS HIS ACCEPT, agreed at the total the sheet showed (asPlaced); a replay agrees nothing again and
         answers what the order says, agreed once it has moved on */
      const reread = () => placeOrder(env, op.u, body, "desk");
      const agreed = isTest(op.u) ? { accepted: false, why: "A practice order waits for you to agree it under Orders." }
        : result.again ? (result.order.status === "done" ? { accepted: true, handed: true, paid: true } : result.order.status !== "placed" ? { accepted: true } : null)
        : await asPlaced(env, result.order, reread, charge);
      /* plan version 3: and, agreed, handed over and paid in the same request (handedPaid); a replay of it finishes what the first left (Fable's
         review), its two steps answered from their first answer by their fixed request ids */
      if (handNow && agreed && agreed.accepted && !agreed.handed) Object.assign(agreed, await handedPaid(env, result.order, parsed.body.rid, reread, owes));
      return json(Object.assign({ ok: true, order: customerView(result.order) }, agreed ? { agreed } : {}));
    }
    if (op.kind === "review") {
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      if (!env.STMT) return json({ ok: false, error: "no Counter store" }, 503);
      const [orders, drafts, queue] = await Promise.all([
        allOrders(env, true), deskCall(env, "/_internal/maker/drafts", "GET"),
        deskCall(env, "/_internal/maker/queue", "GET")
      ]);
      if (!Array.isArray(queue.entries)) return json({ ok: false, error: "The server-held queue was unreadable." }, 502);
      /* a move he rejected under Approve, offered again from here: the Desk's own againOf names the stages */
      /* open orders first, then the rest: a cancellation he rejected leaves the order cancelled, still offered again */
      const open = (o) => !["declined", "cancelled", "done"].includes(o.status);
      const ids = [...orders.filter(open), ...orders.filter((o) => !open(o))].map((o) => o.id).slice(0, 200);
      const againRes = ids.length ? await deskCall(env, "/_internal/maker/order-again", "POST", { ids }) : {}, again = againRes.again || {}, whole = againRes.whole || {};
      for (const o of orders) if (Array.isArray(again[o.id]) && again[o.id].length) { o.again = again[o.id]; if (whole[o.id] === true) o.againWhole = true; }
      /* the acceptance accounts' orders, from their serialized fixture alone, marked so no real road is offered */
      for (const u of TEST_USERS) {
        const fixture = await exampleAccount(env, u);
        if (!fixture.ok) {
          if (fixture.status === 409) continue;
          return json(fixture, fixture.status || 503);
        }
        orders.push(...fixture.orders.map((o) => ({ ...o, u: o.u || u, test: true })));
      }
      /* plan 1: a queue key the Desk could not read is named, never read as an empty queue (src/worker.js makerQueueReview) */
      const unreadable = Array.isArray(queue.unreadable) ? queue.unreadable.filter((k) => typeof k === "string" && /^q:[A-Za-z0-9._-]{1,80}$/.test(k)).slice(0, 20) : [];
      /* plan 3: the orders of several books the Desk read with the drafts, or that it could not read them */
      /* every live row of the book is an order here; a row a live site order holds is drawn as that order, by its key */
      const live = orders.filter((o) => !o.test && !["declined", "cancelled"].includes(o.status) && typeof o.ledgerKey === "string");
      const held = new Set(live.map((o) => o.ledgerKey));
      /* a change of the
         goods or the delivery moves the row's key (party|day|goods and delivery), and the Desk's minute pass moves the order's ledgerKey after it
         (followRows). In between, an order whose key is on no row of the book is holding the row at the key its own figures now give */
      const deskKeys = new Set([...(Array.isArray(drafts.rows) ? drafts.rows : []), ...[drafts.trips, drafts.sameDay].flatMap((cs) => Array.isArray(cs) ? cs : []).flatMap((c) => Array.isArray(c.lines) ? c.lines : [])]
        .map((r) => r && r.key).filter((k) => typeof k === "string"));
      for (const o of live) {
        const part = o.ledgerKey.split("|");
        if (deskKeys.has(o.ledgerKey) || part.length < 3) continue;
        part[2] = String((+o.total || 0) + (+o.delivery || 0));
        if (part.length === 3 && o.product && o.product !== "salt") part.push(o.product);   /* a key from before books other than salt carried their tail */
        held.add(part.join("|"));
      }
      /* a trip or a buyer's day whose every line a live site order holds is those orders, not a card of its own (CI5-PER's three
         orders stood in Out or paid twice, once each and once as the trip, the trip at 0) */
      const heldAll = (c) => Array.isArray(c.lines) && c.lines.length > 0 && c.lines.every((l) => l && held.has(l.key));
      const trips = (Array.isArray(drafts.trips) ? drafts.trips : []).filter((c) => !heldAll(c)), sameDay = (Array.isArray(drafts.sameDay) ? drafts.sameDay : []).filter((c) => !heldAll(c));
      const rows = Array.isArray(drafts.rows) ? drafts.rows.filter((r) => r && !held.has(r.key)) : [];
      /* a placed order's minutes waited in Counter hours, measured at this read, and the Desk's road factor,
         so Salt Admin says the distance the fee is measured on; the points stay in his browser */
      const readAt = Date.now();
      let hoursCfg = null;
      try { hoursCfg = await env.STMT.get(HOURS_KEY, "json"); } catch (e) { hoursCfg = null; }
      withWaited(orders, hoursCfg, readAt);
      const roadFactor = typeof drafts.roadFactor === "number" && drafts.roadFactor > 0 ? drafts.roadFactor : null;
      return json({ ok: true, orders, drafts: drafts.drafts || [], refused: drafts.refused || [], queue: queue.entries, unreadable, trips, sameDay, rows, roadFactor, hours: hoursCfg, readAt: new Date(readAt).toISOString(), refunds: drafts.refunds && typeof drafts.refunds === "object" ? drafts.refunds : {},
        ...(typeof drafts.tripsError === "string" || !Array.isArray(drafts.trips) ? { tripsError: drafts.tripsError || "Orders of several books could not be read." } : {}) });
    }
    if (op.kind === "queue") {
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return json(await deskCall(env, "/_internal/maker/queue", "GET"));
    }
    if (op.kind === "queue-withdraw") {
      if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      const parsed = await bodyOf(request);
      if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
      if (Object.keys(parsed.body).length !== 1 || !/^[0-9a-f]{64}$/.test(parsed.body.fingerprint || ""))
        return json({ ok: false, error: "Send only the server-held entry fingerprint." }, 400);
      let id;
      try { id = decodeURIComponent(op.id); }
      catch { return json({ ok: false, error: "Invalid queue timestamp." }, 400); }
      if (!Number.isFinite(Date.parse(id)) || new Date(id).toISOString() !== id)
        return json({ ok: false, error: "Invalid queue timestamp." }, 400);
      return json(await deskCall(env, "/_internal/maker/queue/" + encodeURIComponent(id) + "/withdraw", "POST", parsed.body));
    }
    if (op.kind === "drafts") {
      if (method !== "GET") return json({ ok: false, error: "method not allowed" }, 405);
      return json(await deskCall(env, "/_internal/maker/drafts", "GET"));
    }
    /* every card he ticked, one Confirm. The body is checked here as the Desk checks it
       (lists of stamped draft ids, 1 to 50 in all, none twice, nothing else) and carried as it came; the Desk decides. */
    if (op.kind === "decide-many") {
      if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      const parsed = await bodyOf(request);
      if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
      const b = parsed.body, a = b.approve === undefined ? [] : b.approve, r = b.reject === undefined ? [] : b.reject;
      const stamp = (id) => typeof id === "string" && Number.isFinite(Date.parse(id)) && new Date(id).toISOString() === id;
      if (Object.keys(b).some((k) => k !== "approve" && k !== "reject") || !Array.isArray(a) || !Array.isArray(r))
        return json({ ok: false, error: "Send the cards to approve and to reject." }, 400);
      const all = a.concat(r);
      if (!all.length || all.length > 50 || !all.every(stamp) || new Set(all).size !== all.length)
        return json({ ok: false, error: "Between 1 and 50 cards, each once." }, 400);
      return json(await deskCall(env, "/_internal/maker/drafts/decide-many", "POST", { approve: a, reject: r }));
    }
    if (op.kind === "draft-decision") {
      if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      const parsed = await bodyOf(request);
      if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
      if (Object.keys(parsed.body).length) return json({ ok: false, error: "Draft decisions take an empty object." }, 400);
      const id = decodeURIComponent(op.id);
      if (!Number.isFinite(Date.parse(id)) || new Date(id).toISOString() !== id)
        return json({ ok: false, error: "Invalid draft timestamp." }, 400);
      const safeId = encodeURIComponent(id);
      return json(await deskCall(env, "/_internal/maker/drafts/" + safeId + "/" + op.decision, "POST", {}));
    }
    if (op.kind === "order-action") {
      if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      const parsed = await bodyOf(request);
      if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
      /* the test surface: an example order's every move, in its fixture alone (exampleAction) */
      if (EXAMPLE_ID.test(op.id)) return await exampleAction(env, op.id, op.action, parsed.body);
      const done = await deskCall(env, "/_internal/maker/orders/" + op.id + "/" + op.action, "POST", parsed.body);
      if (op.action === "accept" && done && done.approved) {
        const order = (await allOrders(env, true)).find((x) => x.id === op.id);
        const sheet = order ? await sheetFollow(env, order, parsed.body && parsed.body.slot) : null;
        if (sheet && sheet.length) done.sheet = sheet;
      }
      return json(done);
    }
    if (op.kind === "order-move") {
      if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
      const parsed = await bodyOf(request, op.action === "move" ? PHOTO_BODY_MAX : undefined);
      if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
      let body = parsed.body, photo = null;   /* chat step 5: what takeOutPhoto took off, one photo or an album */
      /* HIS PHOTO ON AN ORDER'S CONVERSATION, as on their chat: swapped for its id before anything else reads the move,
         filed once the order names it. Never on a practice order. */
      if (["photo", "pic", "photos", "pics", "file", "doc", "voice", "aud"].some((k) => k in body)) {
        if (op.action !== "move" || EXAMPLE_ID.test(op.id)) return json({ ok: false, error: "A photo goes on a real order's conversation alone." }, 400);
        const ph = await takeOutPhoto(body);
        if (ph.error) return json({ ok: false, error: ph.error }, ph.status || 400);
        body = ph.body; photo = ph.photo || ph.photos ? ph : null;
      }
      const fault = orderMoveFault(op.action, body);
      if (fault) return json({ ok: false, error: fault }, 400);
      const { rid, ...rest } = body;
      if (EXAMPLE_ID.test(op.id)) {
        /* an example order moves in its account's serialized fixture alone, by the order book's own decideDesk */
        let u = null, found = null;
        for (const t of TEST_USERS) {
          const fixture = await exampleAccount(env, t);
          if (!fixture.ok) {
            if (fixture.status === 409) continue;
            return json(fixture, fixture.status || 503);
          }
          found = fixture.orders.find((o) => o.id === op.id);
          if (found) { u = t; break; }
        }
        if (!found || !isExample(u, op.id)) return json({ ok: false, error: "order not found" }, 404);
        /* the words through the Desk's one stateless read for example orders (the test surface), as every other move of theirs */
        const texts = [rest.message, rest.note].filter((text) => typeof text === "string");
        if (texts.length) await fixtureCheck(env, found, { texts });
        let move = rest;
        if (rest.status) move = { ...rest, maker: true };   /* the same rules as a real order's, held by the order book */
        if (op.action === "restate") move = { restate: { qty: rest.qty !== undefined ? rest.qty : found.qty, total: rest.total !== undefined ? rest.total : found.total, delivery: rest.delivery !== undefined ? rest.delivery : +(found.delivery || 0), ...(rest.mode !== undefined ? { mode: rest.mode } : {}), ...(rest.undo === undefined ? { tell: true } : {}) } };
        /* an example order's take-back is the order book's alone: the practice row is the fixture's, so the order's own figures are the measure */
        if (op.action === "lower") move = { lower: { ...(rest.paid !== undefined ? { paid: rest.paid } : {}), ...(rest.moved !== undefined ? { moved: rest.moved } : {}), tell: true } };
        if (op.action === "notfound") {
          const waiting = (found.payments || []).find((p) => p && p.claim === "waiting" && p.at === rest.claim);
          if (!waiting) return json({ ok: false, error: "That claim is not waiting any more." }, 409);
          if (Math.abs(waiting.amount - rest.amount) > 0.004) return json({ ok: false, error: "That claim amount has changed." }, 409);
          move = { verdict: { kind: "notfound", claim: waiting.at, amount: waiting.amount } };
        }
        /* Counter Batch A: an example order's point is the test accounts' own, resolved here, never from his list; its place
           rides beside the move and never into the request kept under the id */
        const pointAt = rest.point !== undefined ? resolvePoint(EXAMPLE_POINTS, rest.point) : undefined;
        const result = await exampleAccount(env, u, { actor: "deskorder", id: op.id, rid,
          request: { id: op.id, action: op.action, body: rest }, body: move, ...(pointAt !== undefined ? { pointAt } : {}) });
        return json(result.ok ? { ok: true, order: result.order, test: true, ...(result.again ? { again: true } : {}) } : result,
          result.ok ? 200 : result.status || 503);
      }
      const order = (await allOrders(env, true)).find((item) => item.id === op.id);
      if (!order) return json({ ok: false, error: "order not found" }, 404);
      /* an amendment is a queued row: the Desk's own once-per-id guard answers its retry */
      if (op.action === "restate") return json(await deskCall(env, "/_internal/maker/orders/" + op.id + "/restate", "POST", body));
      if (op.action === "lower") return json(await deskCall(env, "/_internal/maker/orders/" + op.id + "/lower", "POST", body));
      /* the order book keeps the request id: a retry that already landed is answered from it, other content refused */
      const seen = await deskSeen(env, order.u, op.id, rid);
      if (!seen.ok) return json({ ok: false, error: seen.error || "The order book could not be read." }, seen.status || 503);
      if (seen.seen) {
        let same = false;
        try { same = sameMove(op.action, rest, JSON.parse(seen.request)); } catch (e) { same = false; }
        if (same && photo && (await keepPhotosOut(env, order.u, photo, seen.order)) === null) return json({ ok: false, error: PHOTO_UNKEPT }, 503);
        return same ? json({ ok: true, order: seen.order, again: true })
          : json({ ok: false, error: "That request id already names different content." }, 409);
      }
      const moved = await deskCall(env, "/_internal/maker/orders/" + op.id + "/" + op.action, "POST", body);
      if (photo && moved && moved.ok && (await keepPhotosOut(env, order.u, photo, moved.order)) === null) return json({ ok: false, error: PHOTO_UNKEPT }, 503);
      return json(moved);
    }
  } catch (error) {
    const status = Number.isInteger(error && error.status) ? error.status : 503;
    return json({ ok: false, error: String(error && error.message || error),
      ...(typeof error.state === "string" ? { state: error.state } : {}),
      ...(typeof error.code === "string" ? { code: error.code } : {}),   /* a cash hold's refusal, its code kept by deskCall */
      ...(error.twin ? { twin: error.twin } : {}),
      ...(error.queuedTwin ? { queuedTwin: error.queuedTwin } : {}),
      ...(error.restate && typeof error.restate === "object" ? { restate: error.restate } : {}),
      ...(error.outside && typeof error.outside === "object" ? { outside: error.outside } : {}),
      ...(error.underFloor === true ? { underFloor: true } : {}),
      ...(error.fresh === true ? { fresh: true } : {}),
      ...(error.stale === true ? { stale: true } : {}),
      ...(error.differs === true ? { differs: true } : {}),
      ...(Number.isFinite(error.received) ? { received: error.received } : {}) }, status);
  }
  return json({ ok: false, error: "not found" }, 404);
}

/** each real placed order's minutes waited in Counter hours at a read, for Salt Admin's meter; an order the
 *  hours cannot measure keeps the wall clock on his page. Practice orders and every other stage are left as they are. */
export function withWaited(orders, hoursCfg, now) {
  for (const o of orders || []) if (o && o.status === "placed" && !o.test) {
    try { const w = openMinutes(hoursCfg, Date.parse(o.at), now); if (Number.isFinite(w)) o.waitedOpen = Math.floor(w); } catch (e) { /* the wall clock stands */ }
  }
  return orders;
}

export async function publicHours(env) {
  const value = env.STMT ? await env.STMT.get(HOURS_KEY, "json") : null;
  if (!value) return Object.assign(hoursStatus(null), { config: windowHours(null) }, await confirmOf(env), await presenceOf(env));
  if (value.schedule != null) {
    const valid = validateWeeklyHours(value.schedule);
    if (valid.error) throw new TypeError("Stored operating hours are invalid: " + valid.error);
  }
  /* and the hours themselves, the weekly days and a manual override, so the order sheet offers the delivery
     windows the Worker takes (stmt/window.js): opening hours, which the page said in words already */
  return Object.assign(hoursStatus(value), { config: windowHours(value) }, await confirmOf(env), await presenceOf(env));
}
/* AA10-KUL idea 4: Counter is here. Nothing while his switch is off; else presence, with his reply time while the cron's figure
   is fresh (stmt/presence.js). A store that cannot be read says nothing, as the confirm time does */
async function presenceOf(env) {
  try { return env.STMT ? presenceView(await env.STMT.get(PRESENCE_OFF_KEY), await env.STMT.get(REPLY_KEY, "json")) : {}; }
  catch (e) { return {}; }
}
/** The hourly cron's second measure: his reply time over every order and every thread, on the weekly hours as they stand, filed at KV
 *  reply:within as {mins, n, at}, or {n: 0, at} under ten (stmt/presence.js replyWithin). */
export async function fileReply(env, now = new Date()) {
  const hours = (await env.STMT.get(HOURS_KEY, "json")) || {};
  const v = replyWithin((await allOrders(env, true)).concat(await allThreads(env)), hours);
  const rec = Object.assign(v || { n: 0 }, { at: now.toISOString() });
  await env.STMT.put(REPLY_KEY, JSON.stringify(rec));
  return rec;
}
/* AA10-KUL idea 4: HIS SWITCH, under Shop's Now. GET reads it and the reply time as the cron filed it ({mins, n, at}, {n: 0, at}, or null),
   raw, so his page says how many are measured and how old it is; POST {on} alone sets it at once (off is the moment he turned it off, on
   deletes it), answered with what was written. */
async function makerPresence(request, env, method) {
  if (!env.STMT) return json({ ok: false, error: "no Counter store" }, 503);
  const reply = async () => { try { return (await env.STMT.get(REPLY_KEY, "json")) || null; } catch (e) { return null; } };
  if (method === "GET") return json({ ok: true, presence: { on: !(await env.STMT.get(PRESENCE_OFF_KEY)), reply: await reply() } });
  if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
  const parsed = await bodyOf(request);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
  if (typeof parsed.body.on !== "boolean" || Object.keys(parsed.body).length !== 1) return json({ ok: false, error: "Send only on, true or false." }, 400);
  if (parsed.body.on) await env.STMT.delete(PRESENCE_OFF_KEY);
  else await env.STMT.put(PRESENCE_OFF_KEY, new Date().toISOString());
  return json({ ok: true, presence: { on: parsed.body.on, reply: await reply() } });
}
/* THE BOOKS CUSTOMERS SEE (stmt/books.js), his switches under Shop's Now. GET reads the ones off; POST {off: [ids]} files the
   whole list at once, answered with what was written. A store that cannot be read is an error here, never a guess of what is on. */
async function makerBooks(request, env, method) {
  if (!env.STMT) return json({ ok: false, error: "no Counter store" }, 503);
  if (method === "GET") return json({ ok: true, off: offOf(await env.STMT.get(BOOKS_OFF_KEY, "json")) });
  if (method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
  const parsed = await bodyOf(request);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.status);
  const v = checkOff(parsed.body);
  if (v.error) return json({ ok: false, error: v.error }, 400);
  await env.STMT.put(BOOKS_OFF_KEY, JSON.stringify({ off: v.off, at: new Date().toISOString() }));
  return json({ ok: true, off: v.off });
}
/* the measured confirm time, {mins, n} and nothing else, while the cron's figure is fresh */
async function confirmOf(env) {
  try { const c = confirmView(env.STMT ? await env.STMT.get(CONFIRM_KEY, "json") : null); return c ? { confirm: c } : {}; }
  catch (e) { return {}; }
}
/** The hourly cron's measure: every order (cancelled ones too, for a replacement's root) on the weekly hours as they stand,
 *  filed at KV confirm:within as {mins, n, at}, or {n: 0, at} under ten. */
export async function fileConfirm(env, now = new Date()) {
  const hours = (await env.STMT.get(HOURS_KEY, "json")) || {};
  const v = confirmWithin(await allOrders(env, true), hours);
  const rec = Object.assign(v || { n: 0 }, { at: now.toISOString() });
  await env.STMT.put(CONFIRM_KEY, JSON.stringify(rec));
  return rec;
}
