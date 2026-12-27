/* stmt/presence.js: COUNTER IS HERE.
 *
 * A line at the head of each customer's messages on Salt Counter, under the name Counter (Ambient's thread head): "Here now" while his Salt
 * Admin is open and showing on a screen of his and he has used it in the last 10 minutes, told over the live sockets and kept nowhere
 * (stmt/orderbook.js hereOf); otherwise, while the
 * Counter is open, "Usually replies within 10 minutes" from his reply times; while it is closed, when it opens. His switch, under Shop's Now,
 * turns the whole line off: KV presence:off holds the moment he turned it off, and while it stands GET /hours carries no presence, so their
 * page draws no line, and his pages tell the book nothing.
 *
 * The reply time is measured as the confirm time is (stmt/confirm.js): the hourly cron files it at KV reply:within as {mins, n, at}, or {n: 0, at}
 * under ten, and GET /hours carries {mins, n} while it is under three hours old, so a stuck cron shows nothing rather than an old figure. A wait,
 * in one conversation (an order's, or their messages), runs from the first line of theirs after his last line to his next line there, words or a
 * photo. An announcement answers nothing. His No reply needed (`quiet`, the moment of their line it answered), his reaction on a line of theirs
 * and, on an order, any move of his (a step on its history by the desk) end the wait with nothing measured, so an order's note answered by his
 * Accept is not a reply days later. `quiet` keeps only his last No reply needed, so one before it, then words of his, measures from the first.
 * Both moments inside the weekly hours as they stand now, the time between them in open minutes alone (stmt/hours.js openMinutes), the test
 * accounts left out; the median of the last 30, up to the next 5 minutes, never under 5. It names nobody and prices nothing. */
import { hoursStatus, openMinutes } from "./hours.js";
import { isTest } from "./testusers.js";
import { median } from "./confirm.js";

export const PRESENCE_OFF_KEY = "presence:off";
export const REPLY_KEY = "reply:within";
export const REPLY_LAST = 30;
export const REPLY_MIN = 10;
export const REPLY_STEP = 5;
export const REPLY_FRESH_MS = 3 * 3600e3;

const ms = (s) => { const t = Date.parse(String(s || "")); return Number.isFinite(t) ? t : null; };
/** Minutes up to the next 5, never under 5. */
export const stepUp = (m) => Math.max(REPLY_STEP, Math.ceil(m / REPLY_STEP - 1e-9) * REPLY_STEP);

/** Each wait his words answered in one conversation, as [their moment, his moment]: its lines and, on an order, his moves, in time order. */
export function waitsOf(conv) {
  if (!conv || typeof conv !== "object") return [];
  const quiet = typeof conv.quiet === "string" ? conv.quiet : null, steps = [];
  for (const m of Array.isArray(conv.msgs) ? conv.msgs : []) {
    const at = m && ms(m.at);
    if (at === null) continue;
    if (m.by === "customer") steps.push({ at, k: "theirs", quiet: (quiet !== null && String(m.at).slice(0, 40) === quiet) || !!(m.rx && m.rx.desk) });
    else if (m.by === "desk") steps.push({ at, k: typeof m.ann === "string" ? "ann" : "his" });
  }
  for (const h of Array.isArray(conv.history) ? conv.history : []) {
    const at = h && h.by === "desk" ? ms(h.at) : null;
    if (at !== null) steps.push({ at, k: "move" });
  }
  /* a line and a move at the same moment: the line first, so his words in the same tap as a move still answer */
  const rank = { theirs: 0, his: 1, ann: 2, move: 3 };
  steps.sort((a, b) => a.at - b.at || rank[a.k] - rank[b.k]);
  const out = [];
  let from = null;
  for (const s of steps) {
    if (s.k === "theirs") { if (from === null) from = s.at; if (s.quiet) from = null; }
    else if (s.k === "his") { if (from !== null) out.push([from, s.at]); from = null; }
    else if (s.k === "move") from = null;
  }
  return out;
}

/** {mins, n} over `convs` (every order and every thread) on the weekly hours `cfg.schedule`, or null under REPLY_MIN. */
export function replyWithin(convs, cfg) {
  const sched = cfg && cfg.schedule != null ? cfg.schedule : null;
  const inHours = (t) => hoursStatus({ schedule: sched, manual: null }, t).open;
  const taken = [];
  for (const c of convs || []) {
    if (!c || typeof c !== "object" || c.kind === "pool" || c.pool || isTest(c.u)) continue;
    for (const [from, to] of waitsOf(c)) {
      if (!inHours(from) || !inHours(to)) continue;
      taken.push({ to, mins: openMinutes({ schedule: sched }, from, to) });
    }
  }
  if (taken.length < REPLY_MIN) return null;
  const last = taken.sort((a, b) => b.to - a.to).slice(0, REPLY_LAST);
  return { mins: stepUp(median(last.map((x) => x.mins))), n: last.length };
}

/** What GET /hours carries of a filed figure: {mins, n} while fresh and whole, else nothing. */
export function replyView(v, now = Date.now()) {
  if (!v || typeof v !== "object") return null;
  const at = ms(v.at);
  if (at === null || now - at > REPLY_FRESH_MS || now < at - 60000) return null;
  if (!Number.isInteger(v.mins) || v.mins < REPLY_STEP || v.mins % REPLY_STEP || !Number.isInteger(v.n) || v.n < REPLY_MIN || v.n > REPLY_LAST) return null;
  return { mins: v.mins, n: v.n };
}

/** What GET /hours carries: nothing while his switch is off; else presence, with the reply time while it stands. */
export function presenceView(off, filed, now = Date.now()) {
  if (off) return {};
  const reply = replyView(filed, now);
  return { presence: reply ? { reply } : {} };
}
