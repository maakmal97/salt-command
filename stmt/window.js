/* A DELIVERY'S TIME WINDOW. A delivery is wanted as soon as it can come, or in one hour of one day
 * in Kuala Lumpur (the owner's word of 31 Dec 2026; six four-hour windows before it), any hour of the next seven days whose start is
 * still ahead and which is not wholly outside the Counter's hours (the weekly schedule and the manual override Counter
 * Admin sets, KV maker:hours). An hour partly inside the hours is offered, and its span is the part inside: "Delivery will be between
 * 09:30 and 10:00". A window is a request, never a promise: he manages it. An order placed before that day keeps the four hours its
 * span says, and every reader says the span.
 *
 * THE CLOCK (the owner's words of 31 Dec 2026). Nothing is begun on a delivery, or on an order paid in advance, until at least START.share of its goods is
 * paid: that moment is when its clock starts (startedAt), a transfer counting from when they sent it once it is received. An hour is asked for at
 * least START.lead hours ahead, START.bigLead over START.big of goods (a sheet's lines together), where as soon as possible is not offered. So
 * an hour is held while the clock starts no later than that long before it (payBy); one paid for later is not held (slotKept) and gives up its
 * place. No more than START.max deliveries go out in an hour (slotLoad): a sheet of several books is one, and one wanted as soon as possible
 * takes the first hour with room after its clock and its lead.
 *
 * slotSpan, slotNext, slotsOn and the clock's functions are ES5 and call nothing outside themselves but each other and stmt/hours.js openParts, the one rule
 * of the weekly hours, carried beside them: the Counter's page carries their source as it is, so the sheet
 * offers exactly what the Worker takes. No backslash, no backtick, no arrow function, let or const in any; the suite reads
 * them for those.
 *
 * A span past midnight opens the next day's early windows (Fri 09:00 to 02:00 opens Sat 00 and 01). A window holding two open stretches is said from the first's start to the last's end, as the
 * manual override is. A page cached before this offers fewer windows than the Worker takes, never more; where it
 * offered one, the Worker writes its own span, which may be the wider. A day of several spans, open all day (24:00) and the dated
 * days reach the windows through openParts as they reach everything else. A page cached before them
 * reads a day of several spans or a 24:00 close as closed, so it offers fewer windows; it does not know the dated days, so on one it
 * offers the weekday's windows, and the Worker's slotTake, on the new rule, refuses a slot the date shuts at Place. */
import { openParts } from "./hours.js";
export const WINDOWS = Array.from({ length: 24 }, (_, h) => h);
export const START = { share: 0.6, lead: 1, bigLead: 6, big: 250, max: 3 };
export const SLOT_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3])$/;
export const SPAN_RE = /^([01][0-9]|2[0-4]):[0-5][0-9]-([01][0-9]|2[0-4]):[0-5][0-9]$/;
export const SLOT_DAYS = 7;

/** The part of a window inside the Counter's hours, as {from, to} in minutes of its day, or null when it is wholly outside
 *  them (closed: not offered). `cfg` is the stored hours ({schedule: {days: [7 of {open, close} or null]}, manual: {open,
 *  until}}), null for none set (every window open); `at` is now, in ms, which says whether the manual override still runs. */
export function slotSpan(slot, cfg, at) {
  var m = /^([0-9]{4}-[0-9]{2}-[0-9]{2})T([0-9]{2})$/.exec(String(slot || ""));
  if (!m) return null;
  var H = 3600000, base = Date.parse(m[1] + "T00:00:00Z") - 8 * H;
  if (!(base === base)) return null;
  var a = base + (+m[2]) * H, b = a + H, parts = [];
  function spanTake(lo, hi) { if (lo < a) lo = a; if (hi > b) hi = b; if (hi > lo) parts.push([lo, hi]); }
  var days = cfg && cfg.schedule && cfg.schedule.days, open = days && days.length === 7 ? openParts(days, a, b, cfg.schedule.dates) : [[a, b]];
  var man = cfg && cfg.manual, until = man && typeof man.open === "boolean" ? Date.parse(man.until) : NaN;
  var cut = a;
  if (until === until && until > at) {
    if (man.open) spanTake(a, until);
    cut = until > a ? until : a;
  }
  for (var j = 0; j < open.length; j++) spanTake(cut > open[j][0] ? cut : open[j][0], open[j][1]);
  if (!parts.length) return null;
  var lo = parts[0][0], hi = parts[0][1];
  for (var i = 1; i < parts.length; i++) { if (parts[i][0] < lo) lo = parts[i][0]; if (parts[i][1] > hi) hi = parts[i][1]; }
  return { from: Math.round((lo - base) / 60000), to: Math.round((hi - base) / 60000) };
}

/** The next occurrence of window `w` (its first hour) at `at`: {slot, span}, or null when none is open in the next seven
 *  days. `span` is "HH:MM-HH:MM", the part inside the hours. */
export function slotNext(w, cfg, at) {
  var H = 3600000;
  function nextHm(n) { var h = Math.floor(n / 60), x = n % 60; return (h < 10 ? "0" : "") + h + ":" + (x < 10 ? "0" : "") + x; }
  for (var k = 0; k <= 7; k++) {
    var day = new Date(at + 8 * H + k * 24 * H).toISOString().slice(0, 10);
    var start = Date.parse(day + "T00:00:00Z") - 8 * H + w * H;
    if (start <= at) continue;
    if (start - at > 7 * 24 * H) break;
    var slot = day + "T" + (w < 10 ? "0" : "") + w, sp = slotSpan(slot, cfg, at);
    if (sp) return { slot: slot, span: nextHm(sp.from) + "-" + nextHm(sp.to) };
  }
  return null;
}

/** Every hour of `day` offered at `at`, each {slot, span}: its start still ahead, no more than seven days off, and not wholly outside the hours. */
export function slotsOn(day, cfg, at) {
  var H = 3600000, out = [];
  function onHm(n) { var h = Math.floor(n / 60), x = n % 60; return (h < 10 ? "0" : "") + h + ":" + (x < 10 ? "0" : "") + x; }
  for (var w = 0; w < 24; w++) {
    var start = Date.parse(day + "T00:00:00Z") - 8 * H + w * H;
    if (!(start > at) || start - at > 7 * 24 * H) continue;
    var slot = day + "T" + (w < 10 ? "0" : "") + w, sp = slotSpan(slot, cfg, at);
    if (sp) out.push({ slot: slot, span: onHm(sp.from) + "-" + onHm(sp.to) });
  }
  return out;
}

/** The Worker's check at Place: a window it writes, whose end is still ahead, no more than eight days off, and not wholly
 *  outside the hours read at that moment. It does not insist on the next occurrence, so a sheet opened before a boundary
 *  still places after it. Returns {slot, span} or {error: "slot"}. */
export function slotTake(slot, cfg, at) {
  if (typeof slot !== "string" || !SLOT_RE.test(slot)) return { error: "slot" };
  const day = slot.slice(0, 10), w = +slot.slice(11, 13);
  const start = Date.parse(day + "T00:00:00Z") - 8 * 3600000 + w * 3600000;
  if (!Number.isFinite(start) || new Date(start + 8 * 3600000).toISOString().slice(0, 10) !== day) return { error: "slot" };
  if (start + 3600000 <= at || start - at > (SLOT_DAYS + 1) * 86400000) return { error: "slot" };
  const sp = slotSpan(slot, cfg, at);
  if (!sp) return { error: "slot" };
  const hm = (n) => String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");
  return { slot, span: hm(sp.from) + "-" + hm(sp.to) };
}

/** THE CLOCK. `S` is START; `big` whether the order, its sheet's lines together, is over S.big of goods. */
export function slotStart(slot) { return Date.parse(String(slot || "").slice(0, 10) + "T00:00:00Z") + (+String(slot || "").slice(11, 13) - 8) * 3600000; }
export function leadMs(big, S) { return (big ? S.bigLead : S.lead) * 3600000; }
/** What is still to come in before the clock starts, 0 once it has. */
export function startNeed(o, S) {
  var left = +((+o.total || 0) * S.share - (+o.paid || 0) - (+o.credit || 0)).toFixed(2);
  return left > 0.004 ? left : 0;
}
/** The moment enough was paid, in ms, or null while it is not: the payment that reached it, else the Accept their credit was spent at. */
export function startedAt(o, S) {
  if (!(+o.total > 0) || startNeed(o, S) > 0) return null;
  var need = +((+o.total) * S.share).toFixed(2), got = +o.credit || 0, ack = NaN;
  (o.history || []).forEach(function (h) { if (h && h.status === "acknowledged" && !(ack === ack)) ack = Date.parse(h.at); });
  if (!(ack === ack)) ack = Date.parse(o.at);
  if (got >= need - 0.004) return ack;
  var lines = (o.payments || []).filter(function (p) { return p && !p.covered && (!p.claim || p.claim === "received"); }).slice()
    .sort(function (a, b) { return Date.parse(a.at) - Date.parse(b.at); });
  for (var i = 0; i < lines.length; i++) { got += +lines[i].amount || 0; if (got >= need - 0.004) return Date.parse(lines[i].at); }
  return lines.length ? Date.parse(lines[lines.length - 1].at) : ack;
}
/** The last moment the clock may start for the hour asked for to be held, in ms; null with no hour. An hour the owner agreed to nearer than that (they
 *  decide, 31 Dec 2026) is held until it begins. */
export function payBy(o, big, S) {
  if (!o.slot) return null;
  var from = slotStart(o.slot), by = from - leadMs(big, S), agreed = NaN;
  (o.history || []).forEach(function (h) { if (h && (h.status === "acknowledged" && !(agreed === agreed) || /^window (moved|taken)/.test(h.note || ""))) agreed = Date.parse(h.at); });
  return agreed > by ? from : by;
}
/** Whether the hour asked for is held: null with none, true while there is time to pay for it or it was paid for in time, and
 *  once the owner has made the order ready, paid for or not. */
export function slotKept(o, big, now, S) {
  if (o.slot && o.status === "ready") return true;
  var by = payBy(o, big, S), at = startedAt(o, S);
  return by === null ? null : (at === null ? now : at) <= by;
}
/** The deliveries of each hour still to go out, {slot: how many}, over every order given. An hour not held takes no place. */
export function slotLoad(orders, now, S) {
  var by = {}, load = {}, soon = [], H = 3600000;
  (orders || []).forEach(function (o) {
    if (!o || o.mode !== "deliver" || ["placed", "acknowledged", "ready"].indexOf(o.status) < 0 || !((+o.qty || 0) - (+o.moved || 0) > 0.0004)) return;
    var k = o.sheet ? o.u + "|" + o.sheet : o.id;
    (by[k] = by[k] || []).push(o);
  });
  Object.keys(by).forEach(function (k) {
    var g = by[k], o = g[0], sum = 0, at = null, all = true;
    g.forEach(function (x) { var t = startedAt(x, S); sum += +x.total || 0; if (t === null) all = false; else if (at === null || t > at) at = t; });
    var big = sum > S.big + 0.004;
    if (o.slot) { if (slotStart(o.slot) + H > now && g.some(function (x) { return slotKept(x, big, now, S); })) load[o.slot] = (load[o.slot] || 0) + 1; }
    else if (all && !o.wantBy) soon.push(at + leadMs(big, S));
  });
  soon.sort(function (a, b) { return a - b; }).forEach(function (t) {
    var h = Math.ceil(t / H) * H, key = function () { return new Date(h + 8 * H).toISOString().slice(0, 13); };
    while (h + H <= now || (load[key()] || 0) >= S.max) h += H;
    load[key()] = (load[key()] || 0) + 1;
  });
  return load;
}
/** The hours that hold as many as may go out, in order. */
export function slotsFull(load, S) { return Object.keys(load || {}).filter(function (k) { return load[k] >= S.max; }).sort(); }
