/* stmt/staff.js: STAFF ACCOUNTS (idea 6b of the plan for AA10-KUL; his pick "Hand over, cash, chats": "Staff sign in on their own Counter
 * account, see open orders, mark hand-overs, take cash on delivery and answer chats. No approvals, prices, accounts or names.").
 *
 * WHO. An ordinary Counter account whose code is an admin code at tier 2 (statements/_admins.json, stmt/admins.js), signed in at the Counter's own door
 * with its password or its passkey; POST /admin/enter hands it a key of its own (the cookie STAFF_COOKIE, on /staff alone) under the owner's key's own
 * rules: twelve hours from the sign-in, five minutes away. The key opens /staff and nothing else: /all asks for the owner's Access and, with its door
 * on, a tier 1 key, and staffDoor asks for a tier 2 key whose account's published record is still tier 2 and whose code the roster still names.
 *
 * WHAT. Two reads and five acts, each named in handleStaff; every other address under /staff is not found. The Desk is reached through staffDesk, an
 * allowlist of its own and far narrower than Salt Admin's (stmt/maker.js deskCall), under the staff code (MAKER_BY), so the Desk and the order book
 * file who acted. NOTHING HERE imports handleMaker, and nothing under /staff reaches it.
 *
 * WHAT THEY SEE. A customer by code alone (never the username, which signs in); an order's mark, units, way, window and place, and what is still owed.
 * What is owed is told at Ready alone, where cash is taken: on an unpaid order that is its whole sum, goods and delivery. Never a price list, a cost,
 * a level, another account's money, a sealed photo or pin. A delivery's place is the customer's own words, which the
 * one who delivers needs; a customer who types a name there shows it, as they do to the owner. An order or a line of a supplier's (an S code) is his alone.
 *
 * TIGHTER THAN HIS OWN TAPS. A hand-over only adds units, and cash is never more than is owed (his own tap takes more and opens a refund); neither is
 * taken on an order not at Ready, one a claim of theirs or a row he rejected waits on, one written off or off the book, or on a figure that moved since
 * the page drew it: the order book holds the act to the figures it was measured on (stmt/orders.js MOVED_SAYS), so two of them at once, or one beside
 * his own, land one. No close, no cancel, no price, no other's line edited or deleted. An act books as his own tap does: preapproved by the staff code,
 * and a row the drafter reads otherwise still waits under his Approve.
 *
 * A REQUEST SENT AGAIN IS ANSWERED ONCE. Each act carries the page's own request id, down to the order book, which takes it once. The act is filed at
 * stfr:<id> before the Desk is asked, so another act under the same id is refused; one the order book holds already passes the checks above, which it
 * moved itself, and the Desk answers it again. The page keeps an act whose answer was lost, on the device, and offers that one alone on its order until
 * it is answered.
 * The same act is filed at stfl:<newest first> once the Desk took it, for ninety days, codes and figures alone: what his Shop reads (staffLog).
 */
import { MAKER_BY, STAFF_COOKIE, ADMIN_KEY_RE, ADMIN_CODE_RE, adminTier, cookieOf, withinDay, keepFor, staffGone } from "./admins.js";
import { DOC_OPEN, SITE_STYLE, BODY_OPEN, ambScript, markThumbHtml, LINKS_JS, pvarOf, famOf, PSHAPE } from "./page.js";
import { ST } from "./words.js";
import LINKS from "./links.js";
import { AT_VERSION } from "./version.js";
import { OPEN_STATES, allOrders, allThreads, awaitingAnswer, lineView, deskSeen, MOVED_SAYS } from "./orders.js";
import { accountRecord, isTest } from "./testfix.js";

const HEAD = { "cache-control": "no-store", "x-robots-tag": "noindex, nofollow, noarchive", "referrer-policy": "no-referrer", "x-content-type-options": "nosniff" };
const say = (obj, status = 200, more) => new Response(JSON.stringify(obj), { status, headers: Object.assign({ "content-type": "application/json; charset=utf-8" }, HEAD, more || {}) });
const no = (key, status = 409, more) => say(Object.assign({ ok: false, error: ST["st." + key] }, more || {}), status);
const noMethod = () => say({ ok: false, error: "method not allowed" }, 405);

const CUSTOMER_RE = /^C[A-Z0-9]*[0-9]-[A-Z0-9-]+$/;
const ID_RE = /^[0-9]{14}-[a-z0-9]{1,8}$/;
const RID_RE = /^[A-Za-z0-9_-]{16,40}$/;   /* under the Desk's 64, so an id may stand behind it (No reply needed, one a conversation) */
export const REQ_KEY = (rid) => "stfr:" + rid;
export const LOG_KEY = (at, rid) => "stfl:" + String(9e15 - Date.parse(at)).padStart(16, "0") + ":" + rid;
export const REQ_TTL = 24 * 3600, LOG_TTL = 90 * 86400;
export const LINES = 50, CHAT_DAYS = 30, BODY_MAX = 4096;
export const STAFF_KEEP_MS = 120000, STAFF_POLL_MS = 15000, STAFF_ARM_MS = 5000;

/** The staff key of this request as {k, u, code, at}, or null. `keys` is how the Counter files a key (stmt/worker.js admKey and admLive). */
export async function staffDoor(request, env, keys) {
  const key = cookieOf(request, STAFF_COOKIE);
  if (!ADMIN_KEY_RE.test(key)) return null;
  const k = await keys.file(key), rec = await env.STMT.get(k, "json");
  if (!rec || rec.tier !== 2 || typeof rec.u !== "string" || !withinDay(rec, Date.now())) return null;
  if (!(await env.STMT.get(keys.live(k)))) return null;
  /* still staff: a code taken off statements/_admins.json loses the door at the next publish */
  if (adminTier(await accountRecord(env, rec.u)) !== 2) return null;
  const row = rosterOf(await env.STMT.get("roster", "json")).find((r) => r.username === rec.u);
  return row && ADMIN_CODE_RE.test(row.code) ? { k, u: rec.u, code: row.code, at: rec.at } : null;
}
const rosterOf = (list) => (Array.isArray(list) ? list : []).filter((r) => r && typeof r.username === "string" && typeof r.code === "string");
/* the customers staff may see, both ways round: a customer code of its own (never a reward account, a supplier, an admin or a test account) */
async function customers(env) {
  const codeOf = {}, userOf = {};
  for (const r of rosterOf(await env.STMT.get("roster", "json")))
    if (CUSTOMER_RE.test(r.code) && !/-R$/.test(r.code) && !isTest(r.username)) { codeOf[r.username] = r.code; userOf[r.code] = r.username; }
  return { codeOf, userOf };
}

/** THE ONE WAY FROM /staff TO THE DESK. Its own list: three taps and a line on an order, and a line on a chat. */
const DESK = [/^\/orders\/[0-9]{14}-[a-z0-9]{1,8}\/(handed|cash|handpaid|move)$/, /^\/threads\/[a-z0-9]{4}-[a-z0-9]{4}$/];
export async function staffDesk(env, code, path, body) {
  const secret = String(env.COUNTER_MAKER_KEY || "");
  if (secret.length < 32 || !env.DESK_MAKER || !ADMIN_CODE_RE.test(code) || !DESK.some((re) => re.test(path))) return { ok: false, status: 503 };
  let r, b;
  try {
    r = await env.DESK_MAKER.fetch(new Request("https://desk/_internal/maker" + path, { method: "POST",
      headers: { "content-type": "application/json", "X-Counter-Maker-Key": secret, [MAKER_BY]: code }, body: JSON.stringify(body) }));
    b = await r.json();
  } catch (e) { return { ok: false, status: 502 }; }
  return r.ok && b && b.ok === true ? { ok: true, body: b }
    : { ok: false, status: r.ok ? 502 : r.status, code: b && typeof b.code === "string" ? b.code : undefined, error: b && typeof b.error === "string" ? b.error : undefined };
}

/* ---- WHAT THEY SEE ---------------------------------------------------------------------------------------------------- */
const num = (v) => (Number.isFinite(+v) ? +v : 0);
const cents = (v) => +num(v).toFixed(2);
/** What is owed in cash: the goods and the delivery, less what is paid, their credit and what they say they sent (stmt/owner.js paidDue). */
export const owedOf = (o) => Math.max(0, cents(num(o.total) + num(o.delivery) - num(o.paid) - num(o.credit) - num(o.claimed)));
const claims = (o) => num(o.claimed) > 0.004 || (o.payments || []).some((p) => p && p.claim === "waiting");
const mine = (o, codeOf) => !!o && ID_RE.test(String(o.id || "")) && o.side !== "purchase" && !o.test && !!codeOf[o.u];
const klDay = (now) => new Date(now + 8 * 3600000).toISOString().slice(0, 10);
/** Why no hand-over or cash is taken on this order here, a key of ST, or "" where both are. */
export function shutWhy(o) {
  if (o.status !== "ready") return "notReady";
  if (o.imported === true || o.writtenOff || o.closed || !o.ledgerKey) return "his";
  if (claims(o)) return "claim";
  return "";
}
/** Which of the three taps the order takes now: units left, cash owed, and both in one (stmt/owner.js handPaidOffer's own tests). */
export function taps(o, now) {
  if (shutWhy(o)) return { handed: false, cash: false, both: false };
  const left = +(num(o.qty) - num(o.moved)).toFixed(3), due = owedOf(o), q = o.queued || {}, rowOn = String(o.ledgerKey).split("|")[1] || "";
  const redates = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(o.wantBy || "") && !(num(q.moved) > 0) && (!rowOn || klDay(now) > rowOn);
  const cash = due > 0.004;
  /* an order that pays before its hand-over: the goods wait for the money */
  return { handed: left > 0.0004 && !(o.prepay && cash), cash, both: left > 0.0004 && cash && !(num(o.moved) > 0.0004) && !(num(q.moved) > 0.0004) && !redates };
}
export function orderView(o, code, now) {
  const v = pvarOf(o.product);
  return { id: o.id, code, status: o.status, mark: markThumbHtml(o.product, "md"), shape: (PSHAPE[famOf(String(o.product || "").toLowerCase())] || PSHAPE._) + (v ? " " + v : ""),
    qty: num(o.qty), moved: num(o.moved), left: Math.max(0, +(num(o.qty) - num(o.moved)).toFixed(3)), mode: o.mode === "deliver" ? "deliver" : "collect",
    ...(o.mode === "deliver" && o.place ? { place: String(o.place) } : {}), ...(o.mode !== "deliver" && o.point ? { point: String(o.point) } : {}),
    ...(o.slot ? { slot: String(o.slot), span: String(o.slotSpan || "") } : {}), ...(o.wantBy ? { wantBy: String(o.wantBy) } : {}),
    ...(o.status === "ready" ? { owed: owedOf(o) } : {}), ...(claims(o) ? { claim: true } : {}), ...(o.prepay ? { prepay: true } : {}), why: shutWhy(o), taps: taps(o, now) };
}
/* a line as staff read it: its words and those it answers, or what it is where it is sealed for him alone (a photo, a PDF, a voice note) */
const LINE = (m) => {
  const v = lineView(m), what = v.doc ? "pdf" : v.aud ? "voice" : v.pic || v.pics ? "photo" : "";
  return { at: String(v.at || ""), us: v.by !== "customer", ...(what ? { what } : { text: String(v.text || "") }), ...(v.edited ? { edited: true } : {}),
    ...(v.re && !v.re.gone && v.re.text ? { re: { us: v.re.by !== "customer", text: String(v.re.text) } } : {}) };
};
/** Every customer's conversations in one: their messages and each order's, as [{on, msgs, waits}] by username. */
function talks(orders, threads, codeOf) {
  const by = {};
  const add = (u, on, x) => { const msgs = ((x && x.msgs) || []).filter((m) => m && m.at); if (msgs.length) (by[u] = by[u] || []).push({ on, msgs, waits: awaitingAnswer(x) }); };
  for (const t of threads) if (t && codeOf[t.u]) add(t.u, "", t);
  for (const o of orders) if (mine(o, codeOf)) add(o.u, o.id, o);
  return by;
}
const lastAt = (t) => String(t.msgs[t.msgs.length - 1].at);
export function chatView(list, code) {
  const lines = list.flatMap((t) => t.msgs.map(LINE)).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)).slice(-LINES);
  return { code, waits: list.some((t) => t.waits), at: lines[lines.length - 1].at, lines };   /* at: what No reply needed names as read */
}
/** Where a reply goes, as Salt Admin's does (stmt/owner.js chatDefaultTo): the conversation of their newest line that waits, else the newest line's,
 *  else their messages ("" ). */
export function replyTo(list) {
  const newest = (l) => l.slice().sort((a, b) => (lastAt(a) < lastAt(b) ? 1 : -1))[0];
  const t = newest((list || []).filter((x) => x.waits)) || newest(list || []);
  return t ? t.on : "";
}
async function book(env) {
  const [orders, threads, who] = await Promise.all([allOrders(env, true), allThreads(env), customers(env)]);
  return { orders, threads, who };
}
const RANK = { ready: 0, acknowledged: 1, placed: 2 };
export async function staffData(env, now = Date.now()) {
  const { orders, threads, who } = await book(env);
  const open = orders.filter((o) => mine(o, who.codeOf) && OPEN_STATES.includes(o.status) && !o.writtenOff)
    .sort((a, b) => (RANK[a.status] - RANK[b.status]) || String(a.slot || a.wantBy || "9").localeCompare(String(b.slot || b.wantBy || "9")) || (a.id < b.id ? -1 : 1))
    .map((o) => orderView(o, who.codeOf[o.u], now));
  const since = new Date(now - CHAT_DAYS * 86400000).toISOString(), by = talks(orders, threads, who.codeOf);
  const chats = Object.keys(by).map((u) => chatView(by[u], who.codeOf[u])).filter((c) => c.waits || c.at >= since)
    .sort((a, b) => (b.waits - a.waits) || (a.at < b.at ? 1 : -1));
  return { orders: open, chats };
}

/* ---- WHAT THEY DO ----------------------------------------------------------------------------------------------------- */
const only = (b, keys) => Object.keys(b).length === keys.length && keys.every((k) => Object.hasOwn(b, k));
const fig = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1000000;
const near = (a, b, e) => Math.abs(a - b) < e;
/** The figures of one act on an order as the page sends them and the Desk takes them, or null: `qty` the running total handed over, `from` the units it
 *  showed handed over, `owed` the cash it showed owed. */
export function actBody(action, b) {
  if (action === "handed" && only(b, ["rid", "qty", "from"]) && fig(b.qty) && fig(b.from)) return { qty: b.qty, from: b.from };
  if (action === "cash" && only(b, ["rid", "amount", "owed"]) && fig(b.amount) && fig(b.owed) && near(b.amount, cents(b.amount), 1e-9)) return { amount: b.amount, owed: b.owed };
  if (action === "handpaid" && only(b, ["rid", "qty", "amount"]) && fig(b.qty) && fig(b.amount)) return { qty: b.qty, amount: b.amount };
  return null;
}
/** Why this act is refused on the order as it stands now, a key of ST, or "". */
export function actFault(o, action, b, now) {
  const why = shutWhy(o), t = taps(o, now), due = owedOf(o);
  if (why) return why;
  if (action === "handed") {
    if (o.prepay && t.cash) return "prepay";
    if (!near(b.from, num(o.moved), 0.0004)) return "moved";
    return !t.handed || !(b.qty > num(o.moved) + 0.0004) || b.qty > num(o.qty) + 0.0004 ? "unitsNo" : "";
  }
  if (action === "cash") {
    if (!near(b.owed, due, 0.005)) return "moved";
    return !t.cash || !(b.amount > 0.004) || b.amount > due + 0.004 ? "cashNo" : "";
  }
  if (!t.both) return "apart";
  return !near(b.qty, num(o.qty), 0.0004) || !near(b.amount, due, 0.005) ? "moved" : "";
}
/* the act a request id stands for: filed before the Desk is asked, and the same act or none when it comes again */
const filed = (env, rid) => env.STMT.get(REQ_KEY(rid), "json");
const same = (rec, act) => !!rec && ["u", "on", "a"].every((k) => rec[k] === act[k]) && JSON.stringify(rec.b) === JSON.stringify(act.b);
async function logAct(env, who, rid, act, c) {
  const figs = act.a === "handed" ? { qty: act.b.qty } : act.a === "cash" ? { amount: act.b.amount } : act.a === "handpaid" ? { qty: act.b.qty, amount: act.b.amount } : {};
  try { await env.STMT.put(LOG_KEY(act.at, rid), "1", { expirationTtl: LOG_TTL, metadata: Object.assign({ at: act.at, by: who.code, c, a: act.a }, act.on ? { id: act.on } : {}, figs) }); }
  catch (e) { /* the order book holds who acted on its event; this list is a reading of it */ }
}
async function orderAct(env, who, id, action, b) {
  const body = b && RID_RE.test(String(b.rid || "")) ? actBody(action, b) : null;
  if (!body) return no("bad", 400);
  const act = { u: who.u, on: id, a: action, b: body };
  const was = await filed(env, b.rid);
  if (was && !same(was, act)) return no("bad", 409);
  const [orders, people] = await Promise.all([allOrders(env, true), customers(env)]);
  const o = orders.find((x) => x && x.id === id);
  if (!mine(o, people.codeOf)) return no("gone", 404);
  /* does the order book hold it already? Then the checks are passed, since it moved the order itself. Filed and not held is a request whose answer was
     lost on the way: it goes on to the Desk, where its yes may stand, and the order book holds it to what it was measured on */
  const seen = await deskSeen(env, o.u, id, b.rid).catch(() => null), landed = !!(seen && seen.seen);
  const fault = was || landed ? "" : actFault(o, action, b, Date.now());
  if (fault) return no(fault);
  act.at = was ? was.at : new Date().toISOString();
  if (!was) await env.STMT.put(REQ_KEY(b.rid), JSON.stringify(act), { expirationTtl: REQ_TTL });
  const r = await staffDesk(env, who.code, "/orders/" + id + "/" + action, Object.assign({}, body, { rid: b.rid }, action === "handpaid" ? { owed: body.amount } : {}));
  if (!r.ok) return r.status >= 500 || r.code === "unsure" || r.code === "recording" ? no("unsure", 503, { unsure: true })
    : no(r.code === "redate" ? "apart" : r.code === "rejected" ? "his" : r.error === MOVED_SAYS ? "moved" : "desk", 409);
  await logAct(env, who, b.rid, act, people.codeOf[o.u]);
  return say({ ok: true });
}
async function chatAct(env, who, code, b) {
  const text = b && typeof b.message === "string" ? b.message.trim() : "", none = !!b && b.noReply === true && typeof b.at === "string" && only(b, ["rid", "noReply", "at"]);
  if (!b || !RID_RE.test(String(b.rid || "")) || !(none || only(b, ["rid", "message"]) && text && LINKS.fits(text, 200))) return no("bad", 400);
  const { orders, threads, who: people } = await book(env), u = people.userOf[code] || "";
  if (!u) return no("gone", 404);
  const list = talks(orders, threads, people.codeOf)[u] || [];
  const act = { u: who.u, on: "", a: none ? "noReply" : "say", b: none ? { c: code } : { c: code, text } };
  const was = await filed(env, b.rid);
  /* where it went the first time is where it goes again: a line that landed may have moved where the next would go */
  const to = was ? was.to : none ? list.filter((t) => t.waits).map((t) => t.on) : [replyTo(list)];
  if (was && !same(was, act)) return no("bad", 409);
  if (!to.length) return no("answered");
  /* a line of theirs the page never showed is not answered by No reply needed */
  if (none && !was && list.some((t) => t.waits && t.msgs.some((x) => x.by === "customer" && x.at > b.at))) return no("newer");
  act.at = was ? was.at : new Date().toISOString();
  if (!was) await env.STMT.put(REQ_KEY(b.rid), JSON.stringify(Object.assign({}, act, { to })), { expirationTtl: REQ_TTL });
  for (const on of to) {
    const rid = none ? b.rid + "-" + (on || "t") : b.rid;
    const r = await staffDesk(env, who.code, on ? "/orders/" + on + "/move" : "/threads/" + u, none ? { rid, noReply: true } : { rid, message: text });
    /* the Desk's word check is the one refusal whose words are for whoever typed the line */
    if (!r.ok) return r.status >= 500 || r.code === "recording" ? no("unsure", 503, { unsure: true })
      : r.status === 400 && r.error ? say({ ok: false, error: r.error.charAt(0).toUpperCase() + r.error.slice(1, 200) + "." }, 400) : no("desk", 409);
  }
  await logAct(env, who, b.rid, act, code);
  return say({ ok: true });
}

/* ---- WHAT HE READS ---------------------------------------------------------------------------------------------------- */
/** The acts of staff as they tapped them, newest first, for his Shop (GET /all/maker/staff): the last twenty, and each code's cash taken since midnight in Kuala Lumpur.
 *  `more` says the day held more than was read, so no figure is ever said short. */
export async function staffLog(env, now = Date.now()) {
  const day = klDay(now), acts = [], cash = {}, met = new Set();
  let cursor, more = false;
  for (let i = 0; i < 5; i++) {
    const page = await env.STMT.list({ prefix: "stfl:", limit: 1000, ...(cursor ? { cursor } : {}) });
    let past = false;
    for (const k of page.keys) {
      const m = k.metadata, rid = k.name.split(":")[2];
      if (!m || !m.at || !m.by || met.has(rid)) continue;   /* a request filed twice, where the store had not shown the first yet, is one act */
      met.add(rid);
      if (acts.length < 20) acts.push(m);
      if (klDay(Date.parse(m.at)) !== day) { past = true; continue; }
      if (num(m.amount) > 0) cash[m.by] = cents(num(cash[m.by]) + num(m.amount));
    }
    if (past || page.list_complete || !page.cursor) return { acts, cash };
    cursor = page.cursor; more = i === 4;
  }
  return more ? { acts, cash, more: true } : { acts, cash };
}

/* ---- THE DOOR --------------------------------------------------------------------------------------------------------- */
async function readBody(request) {
  if (!/^application\/json\b/i.test(String(request.headers.get("content-type") || ""))) return null;
  try { const t = await request.text(), b = t.length <= BODY_MAX ? JSON.parse(t) : null; return b && typeof b === "object" && !Array.isArray(b) ? b : null; } catch (e) { return null; }
}
/** Every address under /staff. `keys`: {file, live} as staffDoor's, `drop(env, k, u)` ends a key, `nonce()` a page's nonce. null: not found. */
export async function handleStaff(request, env, url, keys) {
  if (!env.STMT) return say({ ok: false, error: "no KV binding" }, 500);
  /* the page's address with a slash after it is the page, on a GET alone: the Worker strips the slash to route, and this read the address again */
  const m = request.method, get = m === "GET" || m === "HEAD", p = get && url.pathname === "/staff/" ? "/staff" : url.pathname;
  const who = await staffDoor(request, env, keys);
  if (p === "/staff") {
    if (!get) return noMethod();
    /* no key: to the Counter's door, which comes back here once they have signed in, and stops there where a key was just made and is not held */
    if (!who) return new Response(null, { status: 302, headers: Object.assign({ location: url.searchParams.has("from") ? "/admin?retry=1" : "/admin" }, HEAD) });
    const nonce = keys.nonce();
    return new Response(m === "HEAD" ? null : staffPage(nonce, who.code), { headers: Object.assign({ "content-type": "text/html; charset=utf-8",
      "content-security-policy": "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; img-src 'self' data:; connect-src 'self'; manifest-src 'none'; "
        + "style-src 'nonce-" + nonce + "'; script-src 'nonce-" + nonce + "'" }, HEAD) });
  }
  if (!who) return no("out", 401, { out: true });
  if (p === "/staff/data") return get ? say(Object.assign({ ok: true }, await staffData(env))) : noMethod();
  const act = /^\/staff\/order\/([0-9]{14}-[a-z0-9]{1,8})\/(handed|cash|handpaid)$/.exec(p), chat = /^\/staff\/chat\/([A-Z0-9-]{3,25})$/.exec(p);
  if (!act && !chat && p !== "/staff/keep" && p !== "/staff/leave") return null;
  if (m !== "POST") return noMethod();
  const b = await readBody(request);
  if (!b) return no("bad", 400);
  if (act) return orderAct(env, who, act[1], act[2], b);
  if (chat) return chatAct(env, who, chat[1], b);
  if (p === "/staff/keep") {
    /* the liveness alone, never past twelve hours from the sign-in, as the owner's (stmt/admins.js keepFor) */
    const ttl = keepFor(who, Date.now());
    if (ttl) await env.STMT.put(keys.live(who.k), "1", { expirationTtl: ttl });
    return say({ ok: true });
  }
  await keys.drop(env, who.k, who.u);
  return say({ ok: true }, 200, { "set-cookie": staffGone() });
}

/* ---- THE PAGE --------------------------------------------------------------------------------------------------------- */
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
/* the page's script: no backtick and no lone backslash, as every script spliced from a template literal. Everything a customer wrote is put in as text;
   the one markup it takes is an order's mark, which the Worker drew from the product */
const STAFF_JS = `
(function(){
  /*__LINKS__*/
  var W=__WORDS__, KEEP=__KEEP__, POLL=__POLL__, ARM=__ARM__;
  var root=document.getElementById('stfMain'), note=document.getElementById('stfSay'), tabs=document.getElementById('stfTabs');
  var data=null, view='orders', open=null, drawn='', typed={}, sent={}, busy=false, armed=null, seq=0, HELD='stf-held-'+document.getElementById('stfCode').textContent;
  /* AN ACT ON AN ORDER WHOSE ANSWER WAS LOST IS HELD ON THIS DEVICE, codes and figures alone, and is the one thing its order offers until it is answered:
     by order id, {rid, path, body, ask}. Read again before each use, since another tab may have held one; in memory alone where the device keeps nothing */
  var held={}, kept=true;
  function reheld(){ if(kept) try{ held=JSON.parse(localStorage.getItem(HELD)||'{}')||{}; }catch(e){} }
  function hold(id,h){ reheld(); if(h) held[id]=h; else delete held[id]; try{ localStorage.setItem(HELD,JSON.stringify(held)); kept=true; }catch(e){ kept=false; } }
  function w(k,s){ return String(W['st.'+k]||'').replace(/[{]([a-z]+)[}]/g,function(m,x){ return s&&s[x]!=null?String(s[x]):m; }); }
  function el(tag,cls,text){ var n=document.createElement(tag); if(cls) n.className=cls; if(text!=null) n.textContent=text; return n; }
  function put(p){ for(var i=1;i<arguments.length;i++) if(arguments[i]) p.appendChild(arguments[i]); return p; }
  function icon(name){ var t=document.createElement('template'); t.innerHTML='<svg class="amb-icon" aria-hidden="true"><use href="#amb-'+name+'"/></svg>'; return t.content.firstChild; }
  function rm(v){ v=Number(v)||0; var c=Math.abs(v-Math.round(v))>0.004; return v.toLocaleString('en-GB',{minimumFractionDigits:c?2:0,maximumFractionDigits:2}); }
  function units(q){ return q+' '+(q>1?w('units'):w('unit')); }
  function said(t){ note.textContent=t||''; }
  function when(iso,o){ try{ return new Date(iso).toLocaleString('en-GB',Object.assign({timeZone:'Asia/Kuala_Lumpur'},o)); }catch(e){ return ''; } }
  function clock(iso){ return when(iso,{hour:'2-digit',minute:'2-digit',hour12:false}); }
  function day(iso){ return when(iso,{weekday:'short',day:'numeric',month:'short'}); }
  function dayOf(ymd){ return day(ymd+'T04:00:00Z'); }
  function mint(){ var a=new Uint8Array(15), s=''; crypto.getRandomValues(a); a.forEach(function(x){ s+=('0'+x.toString(16)).slice(-2); }); return s; }
  function out(){ location.replace('/admin'); }
  async function call(path,body){
    try{
      var r=await fetch(path,body?{method:'POST',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'}), j=await r.json();
      if(r.status===401){ out(); return {ok:false,unsure:true,error:w('out')}; }
      if(j&&j.error==='maintenance') return {ok:false,unsure:true,error:w('maint')};
      return j||{ok:false,unsure:true};
    }catch(e){ return {ok:false,unsure:true}; }
  }
  /* the newest read asked for is the one drawn: an older answer that comes after it is let go */
  async function load(){
    var n=++seq, j=await call('/staff/data');
    if(n!==seq) return;
    if(j.ok){
      reheld();
      /* an act held on an order that left the list has no place to be tapped again, so it goes again here, under its id, until it is answered */
      var gone=Object.keys(held).filter(function(id){ return !j.orders.some(function(o){ return o.id===id; }); });
      for(var i=0;i<gone.length;i++){
        var h=held[gone[i]], g=await call(h.path,Object.assign({rid:h.rid},h.body));
        if(!g.unsure){ hold(gone[i],null); said(g.ok?w('heldDone'):g.error||w('desk')); }
      }
      if(n!==seq) return;
      data=j;
      if(note.getAttribute('data-off')){ note.removeAttribute('data-off'); said(''); }
      draw();
    }
    else if(j.unsure||j.error){ note.setAttribute('data-off','1'); said(w('offline')); if(!data){ root.textContent=''; } }
  }
  function windowOf(o){
    if(o.slot){ var s=String(o.span||'').split('-'); return dayOf(o.slot.slice(0,10))+(s[1]?', '+w('between',{a:s[0],b:s[1]}):''); }
    return o.wantBy?dayOf(o.wantBy):'';
  }
  function where(o){ return o.mode==='deliver'?w('deliver'):o.point?w('collectAt',{p:o.point}):w('collect'); }
  function pill(text,go,quiet){ var b=el('button','amb-pill amb-pill--block'+(quiet?' amb-pill--quiet':''),text); b.type='button'; b.disabled=busy; b.addEventListener('click',function(){ go(b); }); return b; }
  /* AN ACT ASKS ONCE: the first tap arms it and says what it will record, a second within ARM sends it, and left alone it lets go */
  function arm(b,ask,go){
    if(busy) return;
    if(armed&&armed.b===b){ clearTimeout(armed.t); armed=null; go(); return; }
    disarm();
    armed={b:b,word:b.textContent,t:setTimeout(disarm,ARM)}; b.textContent=ask;
  }
  function disarm(){ if(!armed) return; clearTimeout(armed.t); armed.b.textContent=armed.word; armed=null; }
  /* a request whose answer was lost is sent again as it was, under its own id: the Counter answers it once (stmt/staff.js) */
  async function send(key,path,body,done){
    if(busy) return;
    var was=sent[key], text=JSON.stringify(body);
    if(!was||was.text!==text) was=sent[key]={rid:mint(),text:text};
    busy=true; said(w('sending')); draw(true);
    var j=await call(path,Object.assign({rid:was.rid},body));
    if(!j.unsure) delete sent[key];
    await settled(j,done);
  }
  /* an act on an order: held before it is sent, so a page closed under it holds it too, and let go once it is answered */
  async function record(id,h,done){
    if(busy) return;
    /* another tab of this device holds an act on this order: that one is answered first */
    reheld(); if(held[id]&&held[id].rid!==h.rid){ said(w('unsure')); draw(true); return; }
    hold(id,h); busy=true; said(w('sending')); draw(true);
    var j=await call(h.path,Object.assign({rid:h.rid},h.body));
    if(!j.unsure) hold(id,null);
    await settled(j,done,id);
  }
  async function settled(j,done,id){
    /* the taps stay shut until the order is read again, so none is offered on the figures before this act */
    await load();
    busy=false;
    if(j.ok) done(); else if(!(id&&j.unsure&&!held[id])) said(j.error||w(j.unsure?'unsure':'desk'));
    draw(true);
  }
  function field(key,label,value,mode){
    var l=el('label','amb-field'), i=el('input','amb-input');
    i.id='stf-'+key; i.inputMode=mode||'decimal'; i.autocomplete='off'; i.value=typed[key]!=null?typed[key]:value; i.disabled=busy;
    i.addEventListener('input',function(){ typed[key]=i.value; disarm(); });
    return put(l,el('span','amb-field__label',label),i);
  }
  function read(key){ var i=document.getElementById('stf-'+key), t=i?i.value.replace(/ /g,''):''; return /^([0-9]+|[0-9]{1,3}(,[0-9]{3})+)([.][0-9]+)?$/.test(t)?Number(t.replace(/,/g,'')):NaN; }
  function setting(list,name,value){ if(value===''||value==null) return; var d=el('div','amb-setting'); list.appendChild(put(el('li'),put(d,el('span','amb-setting__name',name),el('span','amb-setting__value',value)))); }
  function back(title){
    var bar=el('div','stf-bar'), b=el('button','amb-circle'); b.type='button'; b.setAttribute('aria-label',w('back')); b.appendChild(icon('back'));
    b.addEventListener('click',function(){ go(null); });
    return put(bar,b,el('h2','amb-section',title));
  }
  function go(x){ disarm(); open=x; typed={}; said(''); drawn=''; draw(true); scrollTo(0,0); var h=root.querySelector('button,h2'); if(x&&h) h.focus({preventScroll:true}); }
  function row(mark,title,sub,trail,act,tap){
    var b=el('button','amb-row'), t=el('span','amb-row__text'), end=el('span','amb-row__trail amb-row__trail--stack'); b.type='button';
    if(mark){ var x=document.createElement('template'); x.innerHTML=mark; b.appendChild(x.content.firstChild); }
    put(t,el('span','amb-row__title',title),el('span','amb-row__sub',sub));
    if(trail) end.appendChild(el('span','amb-row__age',trail)); if(act) end.appendChild(el('span','amb-row__act',act));
    b.addEventListener('click',tap); return put(b,t,end);
  }
  function drawOrders(){
    var groups=[['ready','gReady'],['acknowledged','gAgreed'],['placed','gPlaced']], any=false;
    groups.forEach(function(g){
      var list=data.orders.filter(function(o){ return o.status===g[0]; }); if(!list.length) return; any=true;
      var ul=el('div','amb-list amb-list--card');
      list.forEach(function(o){
        ul.appendChild(row(o.mark,o.code,o.shape+', '+(o.status!=='ready'?units(o.qty):o.left>0?units(o.left):w('allOut'))+', '+[where(o),windowOf(o)].filter(Boolean).join(', '),
          held[o.id]?w('heldL'):o.owed>0?rm(o.owed)+' '+w('owed'):o.claim?w('claimL'):o.owed===0?w('paid'):'','',function(){ go({order:o.id}); }));
      });
      put(root,el('h2','amb-section',w(g[1])),ul);
    });
    if(!any) root.appendChild(el('p','amb-empty',w('noOrders')));
  }
  function drawOrder(o){
    put(root,back(o.code));
    var box=el('div','amb-settings'), ul=el('ul','amb-settings__list'); box.appendChild(ul);
    setting(ul,w('product'),o.shape+', '+units(o.qty));
    setting(ul,w('state'),w(o.status==='ready'?'gReady':o.status==='acknowledged'?'gAgreed':'gPlaced'));
    setting(ul,w('way'),where(o)); setting(ul,w('place'),o.place); setting(ul,w('when'),windowOf(o));
    if(o.status==='ready') setting(ul,w('outH'),w('of',{a:o.moved,b:o.qty}));
    if(o.claim) setting(ul,w('payH'),w('claimL'));
    if(o.owed!=null&&(o.owed>0||!o.claim)) setting(ul,w('owedH'),o.owed>0?rm(o.owed):w('paid'));
    root.appendChild(box);
    var path='/staff/order/'+o.id+'/', h=held[o.id], ok=function(word){ return function(){ typed={}; said(word); }; };
    if(h){
      put(root,el('p','amb-basis',w('held',{a:h.ask})),pill(w('again'),function(){ record(o.id,h,ok(w('heldDone'))); }));
      root.appendChild(pill(w('chat'),function(){ view='chats'; press(); go({chat:o.code}); },true)); return;
    }
    function take(ask,action,body,word){ record(o.id,{rid:mint(),path:path+action,body:body,ask:ask},ok(word)); }
    if(o.prepay&&o.owed>0) root.appendChild(el('p','amb-basis',w('prepay')));
    if(o.why) root.appendChild(el('p','amb-basis',w(o.why)));
    else if(!o.taps.handed&&!o.taps.cash&&!o.taps.both) root.appendChild(el('p','amb-basis',w('settled')));
    if(o.taps.both) root.appendChild(pill(w('both',{m:rm(o.owed)}),function(b){
      var ask=w('bothAsk',{u:units(o.qty),m:rm(o.owed)}); arm(b,w('twice',{a:ask}),function(){ take(ask,'handpaid',{qty:o.qty,amount:o.owed},w('bothDone')); });
    }));
    if(o.taps.handed){
      root.appendChild(field('units',w('unitsNow'),String(o.left)));
      root.appendChild(pill(w('handed'),function(b){
        var n=read('units'); if(!(n>0)||n>o.left+0.0004){ said(w('unitsBad',{a:o.left})); return; }
        var ask=w('handedAsk',{u:units(n)}); arm(b,w('twice',{a:ask}),function(){ take(ask,'handed',{qty:Number((o.moved+n).toFixed(3)),from:o.moved},w('handedDone')); });
      },o.taps.both));
    }
    if(o.taps.cash){
      root.appendChild(field('cash',w('cashNow'),String(o.owed)));
      root.appendChild(pill(w('cashB'),function(b){
        var n=read('cash'); if(!(n>0.004)||n>o.owed+0.004||Math.abs(n*100-Math.round(n*100))>0.000001){ said(w('cashBad',{m:rm(o.owed)})); return; }
        var ask=w('cashAsk',{m:rm(n)}); arm(b,w('twice',{a:ask}),function(){ take(ask,'cash',{amount:n,owed:o.owed},w('cashDone')); });
      },o.taps.both));
    }
    root.appendChild(pill(w('chat'),function(){ view='chats'; press(); go({chat:o.code}); },true));
  }
  function words(l){ return l.what?w(l.what):l.text; }
  function drawChats(){
    if(!data.chats.length){ root.appendChild(el('p','amb-empty',w('noChats'))); return; }
    var ul=el('div','amb-list amb-list--card');
    data.chats.forEach(function(c){
      var l=c.lines[c.lines.length-1], today=day(c.at)===day(new Date().toISOString());
      ul.appendChild(row('',c.code,(l.us?w('us')+': ':'')+LINKS.plain(words(l)),today?clock(c.at):day(c.at),c.waits?w('waits'):'',function(){ go({chat:c.code}); }));
    });
    root.appendChild(ul);
  }
  function drawChat(code){
    var c=data.chats.filter(function(x){ return x.code===code; })[0], ol=el('ol','amb-thread'), last='';
    root.appendChild(back(code));
    ((c&&c.lines)||[]).forEach(function(l){
      var d=day(l.at); if(d!==last){ last=d; ol.appendChild(el('li','amb-thread__day',d)); }
      var li=el('li','amb-msg'+(l.us?' amb-msg--mine':''));
      var p=el('p','amb-msg__text');
      if(l.re){ p.appendChild(put(el('span','amb-msg__quote'),el('b','amb-msg__quote-who',l.re.us?w('us'):code),el('span','amb-msg__quote-text',l.re.text))); }
      if(l.what) p.appendChild(document.createTextNode(words(l))); else LINKS.draw(p,l.text,w('location'));
      ol.appendChild(put(li,p,put(el('p','amb-msg__meta'),el('span','',l.us?w('us'):code),l.edited?el('span','',w('edited')):null,el('time','',clock(l.at)))));
    });
    root.appendChild(c?ol:el('p','amb-empty',w('noLines')));
    var key='say'+code, box=el('div','amb-compose'), t=el('textarea','amb-input'), b=el('button','amb-circle amb-circle--lg');
    t.id='stf-'+key; t.rows=1; t.setAttribute('aria-label',w('reply')); t.placeholder=w('reply'); t.value=typed[key]||''; t.disabled=busy; LINKS.hold(t,200);
    t.addEventListener('input',function(){ typed[key]=t.value; });
    b.type='button'; b.setAttribute('aria-label',w('send')); b.disabled=busy; b.appendChild(icon('send'));
    b.addEventListener('click',function(){ var m=t.value.trim(); if(!m) return; send(key,'/staff/chat/'+code,{message:m},function(){ delete typed[key]; said(w('sent')); }); });
    root.appendChild(put(box,t,b));
    if(c&&c.waits) root.appendChild(pill(w('noReply'),function(){ send('none'+code,'/staff/chat/'+code,{noReply:true,at:c.at},function(){ said(w('noReplyDone')); }); },true));
  }
  function press(){ tabs.querySelectorAll('button').forEach(function(b){ b.setAttribute('aria-pressed',String(b.value===view)); }); }
  /* drawn again only where what it shows changed, the field being typed in kept with its words and its cursor; never under an armed tap */
  function draw(force){
    if(!data) return;
    var o=open&&open.order?data.orders.filter(function(x){ return x.id===open.order; })[0]:null;
    var mark=JSON.stringify([view,open,busy,open?(open.order?o:data.chats.filter(function(x){ return x.code===open.chat; })):view==='orders'?data.orders:data.chats]);
    var n=data.chats.filter(function(c){ return c.waits; }).length, count=document.getElementById('stfN');
    count.textContent=n||''; count.hidden=!n;
    if(mark===drawn&&!force) return;
    if(armed&&!force){ return; }
    drawn=mark; disarm();
    var f=document.activeElement, id=f&&f.id&&f.id.indexOf('stf-')===0?f.id:'', at=id&&f.selectionStart;
    root.textContent='';
    if(open&&open.order){ if(o) drawOrder(o); else { put(root,back(w('order')),el('p','amb-empty',w('done'))); } }
    else if(open) drawChat(open.chat); else if(view==='orders') drawOrders(); else drawChats();
    var g=id&&document.getElementById(id); if(g&&!g.disabled){ g.focus({preventScroll:true}); try{ g.setSelectionRange(at,at); }catch(e){} }
  }
  tabs.querySelectorAll('button').forEach(function(b){ b.addEventListener('amb:change',function(){ view=b.value; go(null); }); });
  document.getElementById('stfLeave').addEventListener('click',async function(){ await call('/staff/leave',{}); location.replace('/'); });
  function keep(hiding){ try{ fetch('/staff/keep',{method:'POST',cache:'no-store',keepalive:!!hiding,headers:{'content-type':'application/json'},body:'{}'}).then(function(r){ if(r.status===401&&!hiding) out(); }).catch(function(){}); }catch(e){} }
  setInterval(function(){ if(!document.hidden) keep(false); },KEEP);
  setInterval(function(){ if(!document.hidden&&!busy) load(); },POLL);
  document.addEventListener('visibilitychange',function(){ keep(document.hidden); if(!document.hidden&&!busy) load(); });
  load();
})();
`;
export function staffPage(nonce, code) {
  const w = (k) => esc(ST["st." + k]);
  const tab = (v, k, on, more) => '<button type="button" class="amb-segment__opt" value="' + v + '" aria-pressed="' + on + '">' + w(k) + (more || "") + "</button>";
  return DOC_OPEN
    + '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
    + '<meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer">'
    + "<title>Salt Counter</title>"
    + '<style nonce="' + nonce + '">' + SITE_STYLE + "</style></head>" + BODY_OPEN
    + '<div class="amb-shell" data-mood="lagoon"><main class="amb-screen"' + AT_VERSION + '>'
    + '<header class="amb-hero amb-hero--compact amb-mesh"><h1 class="amb-hero__title">' + w("title") + '</h1><p class="amb-hero__sub" id="stfCode">' + esc(code) + "</p></header>"
    + '<div class="amb-stack amb-wrap stf"><div class="amb-segment" id="stfTabs" role="group" aria-label="' + w("views") + '">' + tab("orders", "orders", "true")
    + tab("chats", "chats", "false", ' <span class="amb-segment__count" id="stfN" hidden></span>') + "</div>"
    + '<p class="amb-field__hint stf-say" id="stfSay" role="status" aria-live="polite" data-off="1">' + w("reading") + "</p>"
    + '<div class="amb-stack stf-main" id="stfMain"></div>'
    + '<button type="button" class="amb-pill amb-pill--quiet amb-pill--block" id="stfLeave">' + w("leave") + "</button></div>"
    + "</main></div>" + ambScript(nonce)
    + '<script nonce="' + nonce + '">' + STAFF_JS.replace("/*__LINKS__*/", () => LINKS_JS).replace("__WORDS__", () => JSON.stringify(ST).replace(/</g, "\\u003c"))
      .replace("__KEEP__", String(STAFF_KEEP_MS)).replace("__POLL__", String(STAFF_POLL_MS)).replace("__ARM__", String(STAFF_ARM_MS))
    + "</script></body></html>";
}
