/* stmt/orderbook.js: THE ORDER BOOK, ONE DURABLE OBJECT FOR THE WHOLE SITE (S10, D10, his answer of 24 Sep 2026).
 *
 * WHY. Every site order was one KV record that three writers read, changed and wrote back whole: the
 * customer's page, his desk, and the desk's reconcile and return leg. KV lets a location serve a copy up
 * to a minute old and takes one write a second per key, so any of them could erase what another had just
 * written, and nobody was told. The study of 24 Sep 2026 played six such erasures through the real code:
 * a line, a payment, a handover, a withdrawal, an acknowledgement and the ledger's own marks.
 *
 * ONE OBJECT FOR THE WHOLE SITE, not one per account (his answer to D10): the desk reads every order at
 * once, and a customer's cap and the cash rule read all of theirs, so one place answers every question.
 *
 * WHAT IT HOLDS, in its own SQLite (the kind the free plan offers):
 *   ev    every move, appended and never changed, under its id (below)
 *   ord   each order as the fold of its events, kept beside them so a read is one select
 *   meta  the site's shared marks: last-placed, last-touched, last-said, last-theirs, and chased:<username>
 *   acl   each claim against an account (S6 6.6), the fold of its events as `ord` is an order's: never an order, so no
 *         reader of orders sees one; named by an id no order takes (`a` and the moment), written behind to aclaim:
 *   thr   each account's thread (Step 7), one row an account under the oid `thread`, the fold of its events as `acl` is a
 *         claim's; never an order; written behind to thr:<username>, and read by nothing on the KV road
 *
 * A MOVE IS ONE STEP NOBODY CAN COME BETWEEN. It is checked against the order as it stands (decide* in
 * stmt/orders.js, the same functions the KV road runs), appended, folded and marked inside one synchronous
 * transaction: there is no await from the read to the write, so no other request is let in between.
 * Nothing is ever written back whole from an older copy, which is what every one of the six erasures was.
 *
 * AN EVENT'S ID IS THE DEVICE'S. The page mints one per tap and sends it with the move, so a retry of the
 * same tap is found here and answered with the order as it stands, changing nothing: c:<username>:<order>:
 * <id> (c:<username>:place:<id> for a placement). A move with no id (his desk's, which the relay does not
 * change) is given one here, s:<random>, and is simply not a retry. The ids are kept for good.
 *
 * MOVING IN (S10 10.3): A ONE-MINUTE FREEZE, A COPY, AND KV KEPT BEHIND. The first request after a deploy
 * that names this object (ORDER_STORE) finds it not yet moved in for ORDER_MOVE_IN's generation, and:
 *   1. copies every KV order in as a `copy` event, and the shared and chase marks beside them;
 *   2. refuses every move for a minute with FROZEN, reads answered from the copy, so a Worker still
 *      running the old code during the rollout is the only writer, and it writes KV;
 *   3. at the end of the minute (the alarm, or the first request after it) copies again whatever the KV
 *      record says that the copy does not, and is moved in. Moves are taken from then on.
 * ONCE A GENERATION: the generation is stored when it is done, so a second deploy does nothing. IDEMPOTENT:
 * a copy's id names the generation, the pass and the order, and an order already the same is skipped, so a
 * pass run twice (the object restarted halfway) appends nothing new. REVERSIBLE: the move-in only reads KV,
 * and this book writes every order it changes to its KV key behind it (below), so setting ORDER_STORE to "kv"
 * is the old road with a current store. Coming back after one is ORDER_MOVE_IN raised by one: the move-in
 * then runs again and takes what the KV road wrote. FORGETTING THAT IS SAFE (S10 fix DS1): every order the
 * KV road writes while this book is bound marks KV orderbook:road (ROAD_KEY), and a book that finds a mark
 * later than its own move-in moves in again before it answers, a round of the same generation, `<gen>@<mark>`.
 * A KV record the book has already held is behind it, not ahead, so a return keeps the book's own and
 * writes it behind rather than take the older one.
 *
 * WRITTEN BEHIND BY THE BOOK ALONE (S10 fixes R1, P1, DS2). On ORDER_STORE "object+kv" every order a move
 * changes is named in `behind`, and the alarm writes its CURRENT doc to its KV key a second and more later.
 * KV takes one write a second per key and the reconcile makes two moves on one order inside a second, so the
 * Worker's own put after each answer lost the second; here moves inside a second are one write, a put KV
 * refuses stays named and is tried again a second later, and no older copy can land after a newer one,
 * because the book is the one writer of order keys and always writes what it holds now.
 *
 * KV IS NEVER WRITTEN OVER WITH WHAT THE BOOK HAS NOT HELD (S10 fixes DS1, R2, P2, DS2). A KV record the book
 * never held was written by something else, the old code during the rollout or the KV road after a flip back,
 * and it is the only copy of that move: a write behind leaves it, and the hourly check names it `kvAhead`. The
 * check is the book's own (`check`), so each KV record is compared with what the book holds at that moment,
 * and it writes nothing itself: a record KV holds behind the book is named for the write behind. While the
 * book is moving in the check stands down, because KV is then the old code's and the end pass still to read.
 *
 * THE LIVE SOCKETS (Speed Wave 2 L2, 21 Oct 2026). An open page holds a WebSocket to this object (the hibernation API: the object sleeps
 * between messages and the platform keeps the sockets), and every move it commits tells the sockets of the account it touched, and the
 * owner's, WHAT KIND of thing moved and its id, never a figure, a name or a word: the page then reads what it always read. The poll
 * stays as the net, at a minute. PROOF IS AT THE HANDSHAKE: the Worker has already read the session behind the page's subprotocol and
 * forwards `u`, so this object accepts proved sockets only and never reads KV for one. A socket past its session's life is closed at the
 * next tell, a Log out or Sign out everywhere closes every socket of the account (`unlive`), and a message from a socket only asks:
 * nothing it sends reaches run, append or moveIn, and the third message that is not the ping closes it.
 *
 * A PLAIN CLASS WITH fetch(), not an RPC class: that would extend `cloudflare:workers`, which is not a
 * sibling file, and nothing under stmt/ imports anything else (the suite checks). It is also what lets the
 * suite drive it in Node, over node:sqlite, whose statements run synchronously exactly as the object's do.
 */
import { BOOK_NAME, OPEN_STATES, LAST_PLACED, LAST_TOUCHED, LAST_SAID, LAST_THEIRS, FROZEN, ROAD_KEY, decidePlace, decideReplace, decideCustomer, decideDesk,
  applyEvent, marksOf, wakes, isClaimId, decideAccountClaim, decideClaimDesk, rateAskable, THREAD_ID, isThreadId, decideThread, RID_RE,
  isPoolId, decidePoolOpen, decidePoolJoin, decidePoolClose, joinLive, poolUnits, POOL_SHOWN_DAYS, claimWaits, isAdvance, graceOver, SESSION_TTL, OWNER_TELL_KINDS } from "./orders.js";
import { TEST_USERS, TEST_FRESH } from "./testusers.js";
import { wakeOwner } from "./push.js";

export { BOOK_NAME };
const MARKS = { last: LAST_PLACED, touched: LAST_TOUCHED, said: LAST_SAID, theirs: LAST_THEIRS };
/* S13 13.3: a refusal of the rules keeps its code and its slots, for the page to word (stmt/words.js) */
const no = (d, status) => Object.assign({ ok: false, error: d.error, status }, d.code ? { code: d.code } : {}, d.vars ? { vars: d.vars } : {});
export const FREEZE_MS = 60000;
/* past KV's cache life, counted from the END of the start copy (S10 fix DS3): a key the start pass read is
   served from this location's cache for a minute after THAT read, so an end inside the minute reads the start
   pass's own value back and misses what the old code wrote since */
export const FREEZE_SPARE_MS = 5000;
/* how often a moved-in book looks for the KV road's mark: at once in a new instance, which is what a deploy (the
   flip back included) makes; then once a minute while the instance is younger than ROAD_YOUNG_MS, which covers a
   rollout's tail of old code writing KV; then once in ROAD_OLD_MS, since only a laptop's wrangler dev on the kv
   road (it binds the live KV) can mark it then. About 100 reads a day on a long-lived instance, not 1,440; a mark
   written then is seen up to fifteen minutes later instead of one */
const ROAD_MS = 60000;
const ROAD_YOUNG_MS = 15 * 60000;
const ROAD_OLD_MS = 15 * 60000;
/* a write behind waits past KV's one write a second per key */
export const BEHIND_MS = 1100;
/* the live sockets' caps, and the strikes a socket has before it is closed (Speed Wave 2 L2): 400 in all, 8 an account (the oldest closed
   for a ninth), 4 for the owner, and three messages that are not the ping */
export const LIVE_MAX = 400, LIVE_PER_USER = 8, LIVE_OWNER_MAX = 4, LIVE_STRIKES = 3;
/* a KV record as this book would write it, or null */
const norm = (raw) => { try { const o = JSON.parse(raw); return o && typeof o === "object" ? JSON.stringify(o) : null; } catch (e) { return null; } };
/* what writes: refused while the book is moving in. Not "drop": his test account unmade is gone from KV first,
   so no pass brings it back, and it reaches the book from the kv road too (S10 fix P3), where it must neither
   wait on a move-in nor start one */
/* 20 Nov 2026: the most orders one import batch carries (stmt/orders.js says the same) */
const IMPORT_MAX = 20;
/* a row's key as an order names it: V4a's tail on any product but salt, given to a key written before it (the engine's ovRekey, which stmt/ cannot import) */
const rowKey = (o) => { const k = o && o.ledgerKey; return typeof k === "string" && k ? (k.split("|").length === 3 && o.product && o.product !== "salt" ? k + "|" + o.product : k) : null; };
/* what a move on an imported order was, in words, for the refusal to take it back */
const TOUCH_WORD = (k) => ({ pay: "money", cash: "money", ledger: "money", verdict: "money", handover: "goods", claim: "a claim", say: "a message", rate: "a rating", rateask: "a rating" }[k]
  || (["restate", "lower", "window", "back", "winoffer", "winanswer", "offer", "price", "fix", "point", "writeoff", "method", "status"].includes(k) ? "terms (" + k + ")" : "a move (" + k + ")"));
const WRITES = ["place", "replace", "customer", "desk", "chase", "aclaim", "adesk", "rateask", "tsay", "tdesk", "popen", "pjoin", "pclose", "import", "unimport"];
/* S6 6.6: an account claim lives beside the orders, in its own table and under its own KV prefix; Step 7: so does an
   account's thread, one a username; and a group order (the pool), one the site, whose u is empty and which KV never holds */
const TABLE = (oid) => (isThreadId(oid) ? "thr" : isClaimId(oid) ? "acl" : isPoolId(oid) ? "pool" : "ord");
const KVKEY = (u, oid) => (isThreadId(oid) ? "thr:" + u : (isClaimId(oid) ? "aclaim:" : "order:") + u + ":" + oid);

/* 18 Nov 2026 (docs/plan-nudge.html): THE MOVES THAT TELL THE DESK, every customer's: an order or a basket placed, a change of theirs, a move of
   theirs on an order (I have sent it, a withdrawal, No thanks, a rating), a claim on the account, a line on its thread, a join. Never the Desk's own
   writes (desk, adesk, tdesk, popen, pclose, and a Place it made, `by` desk), the site's own marks (chase, rateask), a practice account's (their
   moves land in their fixture alone, and one named here is passed over too), their Yes to an offer (`take`, told by its own call, takeNudge), a
   refusal, a retry or a move that changed nothing. */
export const NUDGE_OPS = ["place", "replace", "customer", "aclaim", "tsay", "pjoin"];
export const NUDGE_STALE_MS = 60000, NUDGE_IDS_MAX = 50;
const NUDGE_ID_RE = /^[0-9]{14}-[a-z0-9]{1,8}$/;
export function nudgesDesk(op, a, out) {
  if (!out || !out.ok || out.again || out.none) return false;
  if (!NUDGE_OPS.includes(op) || (a && a.by === "desk")) return false;
  if (op === "customer" && a && a.action === "take") return false;
  const u = (out.order && typeof out.order.u === "string" && out.order.u) || String((a && a.u) || "");
  return !TEST_USERS.includes(u);
}

/* 19 Nov 2026 (docs/plan-ring.html, his answer "Counter rings, with guards"): THE COUNTER RINGS SALT ADMIN AT THE MOVE. Measured on v1547, the
   Desk's pass took about 5 s to ring him (its marks, then /desk/owner-wake). Now the move that moves a banner mark rings Salt Admin from here, by
   the Desk's own rule (src/orders.js nudgeOrders): a placement is order, their act on last-theirs its word, a line said (a Place with a note is
   both, as the Desk rings both). With the guards of Fable's review of 19 Nov 2026:
   - THE KINDS ARE THIS MOVE'S OWN: the three marks before the write against after it, never the marks against what was rung, so a first move
     after the deploy rings only itself and an older failed ring is the Desk's to ring;
   - RUNG HOLDS ONLY WHAT A DEVICE TOOK, max-merged: a kind is written into `owner-rung` only when its wake reached a device, at the value this
     move wrote, never moving a mark backwards (a slow ring finishing after a later one);
   - PENDING WHILE IT RINGS: `last` answers `pending` from the write until the ring has ended, and the Desk then neither rings nor moves its own
     mark for a kind not yet rung; a ring past RING_STALE_MS counts as ended (an instance gone with it);
   - BOUNDED: every send still open at RING_MS is aborted (wakeOwner's deadline), so nothing lands after the ring has said what it reached;
   - ONLY THEN THE DESK: the nudge is sent after the ring, so the pass it starts reads what was rung.
   A failed ring writes nothing, and the Desk rings as it did (the KV road, an old Desk and a Salt Admin with no device the same). */
export const RING_MS = 3000, RING_STALE_MS = 10000, RUNG = "owner-rung";
export const THEIRS_KINDS = ["pay", "cancel", "rate", "take", "pass"];
const RING_MARKS = { last: LAST_PLACED, said: LAST_SAID, theirs: LAST_THEIRS };
const momentOf = (m) => String(m || "").split("|")[0];
export function ringKinds(before, after) {
  const b = before || {}, a = after || {}, out = [];
  if (a.last && a.last > (b.last || "")) out.push({ k: "order", key: "last", v: a.last });
  if (a.theirs && a.theirs !== b.theirs) { const word = String(a.theirs).split("|")[1]; if (THEIRS_KINDS.includes(word)) out.push({ k: word, key: "theirs", v: a.theirs }); }
  if (a.said && a.said > (b.said || "")) out.push({ k: "said", key: "said", v: a.said });
  return out;
}
export function rungAfter(stored, rang, nowTheirs) {
  const out = Object.assign({}, stored && typeof stored === "object" ? stored : {});
  for (const r of rang || []) {
    const old = out[r.key];
    if (r.key === "theirs") { if (!old || momentOf(r.v) > momentOf(old) || (momentOf(r.v) === momentOf(old) && r.v === nowTheirs)) out.theirs = r.v; }
    else if (!old || r.v > old) out[r.key] = r.v;
  }
  return out;
}

/* M1 (02 Dec 2026, docs/BACKUP.md): THE HOURLY DUMP, which the Desk asks for over its keyed binding, checks, seals to its public key and
   files in R2 (src/backup.js runOrderExport). Every table sqlite_master lists, so one added later is in it unasked, but SQLite's own
   (sqlite_*) and the platform's (_cf_*, __cf_*, which no SQL may read); each with its CREATE TABLE, its columns and its rows as arrays in
   primary-key order (rowid where it has none); then every index, trigger and view, put back after the rows. GLOB, never LIKE, whose `_`
   is a wildcard. A name or a value it cannot carry exactly (a quote in a name, bytes, a whole number past 2^53, which the platform may
   already have rounded) fails the whole dump, naming the table: no table is ever skipped quietly. A name is DUMP_NAME, the same pattern as
   the Desk's TABLE_NAME (src/backup.js), so the Desk never refuses a table for its name; a virtual table it does refuse (docs/BACKUP.md). */
export const DUMP_KIND = "orderbook-dump";
const DUMP_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
const dq = (n) => "\"" + n + "\"";
function dumpTable(sql, t) {
  if (!DUMP_NAME.test(t.name)) throw new Error("a table's name is not one the dump can quote");
  const info = sql.exec("SELECT name, pk FROM pragma_table_info(?) ORDER BY cid", t.name).toArray();
  const cols = info.map((c) => c.name);
  if (!cols.length || !cols.every((c) => DUMP_NAME.test(c))) throw new Error("the table " + t.name + " has a column the dump cannot quote");
  const keys = info.filter((c) => c.pk > 0).sort((x, y) => x.pk - y.pk).map((c) => dq(c.name));
  const rows = sql.exec("SELECT " + cols.map(dq).join(", ") + " FROM " + dq(t.name) + " ORDER BY " + (keys.length ? keys.join(", ") : "rowid")).toArray()
    .map((r) => cols.map((c) => {
      const v = r[c];
      if (v === null || typeof v === "string" || (typeof v === "number" && Number.isFinite(v) && (!Number.isInteger(v) || Number.isSafeInteger(v)))) return v;
      throw new Error("the table " + t.name + " holds a value the dump cannot carry exactly");
    }));
  return { name: t.name, sql: t.sql, cols, rows };
}

export class OrderBook {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.born = Date.now();   /* the instance's age sets how often it looks for the KV road's mark (roadCheck) */
    const sql = state.storage.sql;
    sql.exec("CREATE TABLE IF NOT EXISTS ev (seq INTEGER PRIMARY KEY AUTOINCREMENT, eid TEXT NOT NULL UNIQUE, u TEXT NOT NULL, oid TEXT NOT NULL, kind TEXT NOT NULL, at TEXT NOT NULL, body TEXT NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS ord (u TEXT NOT NULL, oid TEXT NOT NULL, at TEXT NOT NULL, doc TEXT NOT NULL, PRIMARY KEY (u, oid))");
    sql.exec("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS behind (u TEXT NOT NULL, oid TEXT NOT NULL, PRIMARY KEY (u, oid))");
    sql.exec("CREATE TABLE IF NOT EXISTS acl (u TEXT NOT NULL, oid TEXT NOT NULL, at TEXT NOT NULL, doc TEXT NOT NULL, PRIMARY KEY (u, oid))");
    sql.exec("CREATE TABLE IF NOT EXISTS thr (u TEXT NOT NULL, oid TEXT NOT NULL, at TEXT NOT NULL, doc TEXT NOT NULL, PRIMARY KEY (u, oid))");
    sql.exec("CREATE TABLE IF NOT EXISTS pool (u TEXT NOT NULL, oid TEXT NOT NULL, at TEXT NOT NULL, doc TEXT NOT NULL, PRIMARY KEY (u, oid))");
    sql.exec("CREATE TABLE IF NOT EXISTS fixture_thread(u TEXT PRIMARY KEY, generation TEXT NOT NULL, doc TEXT NOT NULL, receipts TEXT NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS fixture_account (u TEXT PRIMARY KEY, generation TEXT NOT NULL, doc TEXT NOT NULL, receipts TEXT NOT NULL)");
    /* the page's ping is answered by the platform without waking this object; Node has neither name, so each is looked for first */
    if (typeof state.setWebSocketAutoResponse === "function" && typeof WebSocketRequestResponsePair === "function")
      state.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async fetch(request) {
    const url = new URL(request.url), op = url.pathname.slice(1);
    /* a socket is taken before the body is read and before any move-in: it holds no move and waits on none */
    if (op === "live") return this.live(request, url);
    /* M1 (02 Dec 2026): the dump the Desk files sealed each hour, taken before the body is read and before any move-in: it reads, and wakes nothing */
    if (op === "dump") return this.dumpAnswer();
    let a = null;
    try { a = await request.json(); } catch (e) { a = null; }
    if (op !== "drop" && op !== "unlive" && op !== "fixture-thread" && op !== "fixture-account" && op !== "fixture-reset") await this.moveIn(true);
    if (op === "check") return Response.json(await this.check());
    if (op === "compare") return Response.json(await this.compare());
    const args = a && typeof a === "object" ? a : {}, before = this.ringMarks();
    const out = this.run(op, args);
    this.tell(op, args, out);
    const u = (out && out.order && typeof out.order.u === "string" && out.order.u) || String(args.u || "");
    const kinds = out && out.ok && !out.again && !out.none && !TEST_USERS.includes(u) ? ringKinds(before, this.ringMarks()) : [];
    const nudge = nudgesDesk(op, args, out);
    const oid = out && out.order && typeof out.order.id === "string" && TABLE(out.order.id) === "ord" ? out.order.id : "";
    if (kinds.length) this.ringThen(kinds, oid, nudge);
    else if (nudge) this.nudgeDesk(oid);
    if (op !== "fixture-account" && op !== "fixture-reset" && out.ok && out.order && !out.again && !out.none && !isPoolId(out.order.id) && this.writesKv()) await this.arm();
    return Response.json(out);
  }
  /* ---- the live sockets (Speed Wave 2 L2, 21 Oct 2026) ---- */
  /* the 101 answer, as one seam: Node's Response refuses that status, so the suite replaces this one method. `echo` answers the
     subprotocol the customer's page offered; a browser fails the handshake when none is echoed */
  upgraded(client, echo) {
    return new Response(null, { status: 101, webSocket: client, headers: echo ? { "Sec-WebSocket-Protocol": "stmt" } : {} });
  }
  socks(tag) { return typeof this.state.getWebSockets === "function" ? this.state.getWebSockets(tag) : []; }
  att(ws) { try { return ws.deserializeAttachment() || null; } catch (e) { return null; } }
  shut(ws, code, why) { try { ws.close(code, why); } catch (e) { /* already closed */ } }
  /* The Worker has proved the session at the handshake and names `u` here (as=c); the owner's is `as=owner`, past Access. Nothing in a
     customer's address reaches `as`: the Worker builds this address itself. */
  live(request, url) {
    if (String(request.headers.get("Upgrade") || "").toLowerCase() !== "websocket") return new Response("Expected a WebSocket upgrade.", { status: 426 });
    if (typeof this.state.acceptWebSocket !== "function" || typeof WebSocketPair !== "function") return new Response("No sockets here.", { status: 501 });
    const as = url.searchParams.get("as") === "owner" ? "owner" : "c", u = String(url.searchParams.get("u") || "");
    if (as === "c" && !u) return new Response("A socket names its account.", { status: 400 });
    if (this.socks().length >= LIVE_MAX) return new Response("Too many open pages.", { status: 503 });
    const born = Date.now(), cap = as === "owner" ? LIVE_OWNER_MAX : LIVE_PER_USER;
    const mine = this.socks(as).map((ws) => ({ ws, att: this.att(ws) })).filter((x) => x.att && (as === "owner" || x.att.u === u)).sort((x, y) => x.att.born - y.att.born);
    for (let i = 0; i <= mine.length - cap; i++) this.shut(mine[i].ws, 1008, "replaced by a newer page");
    const [client, server] = Object.values(new WebSocketPair());
    this.state.acceptWebSocket(server, [as]);
    server.serializeAttachment(as === "owner" ? { r: "owner", born } : { r: "c", u, born, exp: born + SESSION_TTL * 1000 });
    server.send(JSON.stringify({ k: "hello" }));
    return this.upgraded(client, as === "c");
  }
  /* A SOCKET ONLY ASKS. The ping is answered by the platform; any other message is a strike, and the third closes the socket. Nothing
     here reaches run, append or moveIn, and nothing is read from KV. */
  webSocketMessage(ws, message) {
    if (message === "ping") { try { ws.send("pong"); } catch (e) { /* closing */ } return; }
    const att = this.att(ws);
    if (!att) { this.shut(ws, 1008, "unknown socket"); return; }
    att.strikes = (att.strikes || 0) + 1;
    if (att.strikes >= LIVE_STRIKES) { this.shut(ws, 1008, "this socket only listens"); return; }
    try { ws.serializeAttachment(att); } catch (e) { /* closing */ }
  }
  webSocketClose(ws, code) { this.shut(ws, code && code !== 1005 && code !== 1006 ? code : 1000, "closed"); }
  webSocketError(ws) { this.shut(ws, 1011, "error"); }
  /* what a committed move tells, KINDS AND IDS ONLY (amendment A5: by the answer's own account where it carries one, else the request's).
     Sent in the request that wrote it, after the transaction, one try a socket. A retry (`again`) and a move that changed nothing (`none`)
     tell nothing; a socket past its session's life is closed here instead of sent to. */
  tell(op, a, out) {
    try {
      if (!out || !out.ok || out.again || out.none) return;
      const idOf = (o) => (o && typeof o.id === "string" ? o.id : undefined), accountOf = (o) => (o && typeof o.u === "string" && o.u ? o.u : String(a.u || ""));
      let k, id, u = "", all = false, pool = null;
      if (op === "place" || op === "replace" || op === "customer" || op === "desk" || op === "rateask") { if (!out.order) return; k = "order"; id = idOf(out.order); u = accountOf(out.order); }
      else if (op === "pjoin") { k = "order"; id = idOf(out.order); u = accountOf(out.order); pool = idOf(out.pool); }
      else if (op === "aclaim" || op === "adesk") { if (!out.order) return; k = "claim"; id = idOf(out.order); u = accountOf(out.order); }
      else if (op === "tsay" || op === "tdesk") { k = "thread"; u = String(a.u || ""); }
      /* 19 Nov 2026 (docs/plan-ring.html): the Desk's word that a row was drafted, to the owner's sockets alone (u empty, so no customer's matches) */
      else if (op === "otell") { if (!out.otell) return; k = out.otell; }
      else if (op === "popen" || op === "pclose") { if (!out.order) return; k = "pool"; id = idOf(out.order); all = true; }
      else if (op === "fixture-account") {
        if (!["customer", "desk", "order", "replace", "deskorder", "pjoin", "place"].includes(a.actor)) return;
        k = a.actor === "customer" || a.actor === "desk" ? "claim" : "order"; u = String(a.u || "");
      }
      else if (op === "fixture-thread") { if (a.actor !== "customer" && a.actor !== "desk") return; k = "thread"; u = String(a.u || ""); }
      else return;
      const now = Date.now(), body = (x) => JSON.stringify(Object.assign({ k: x.k }, x.id ? { id: x.id } : {}));
      const mine = body({ k, id }), poolMsg = pool ? body({ k: "pool", id: pool }) : null;
      for (const ws of this.socks("c")) {
        const att = this.att(ws);
        if (!att) continue;
        if (att.exp <= now) { this.shut(ws, 1008, "session ended"); continue; }
        try {
          if (all || att.u === u) ws.send(mine);
          if (poolMsg) ws.send(poolMsg);
        } catch (e) { /* a socket closing */ }
      }
      for (const ws of this.socks("owner")) {
        try {
          ws.send(JSON.stringify(Object.assign({ k, u }, id ? { id } : {})));
          if (pool) ws.send(JSON.stringify({ k: "pool", u, id: pool }));
        } catch (e) { /* a socket closing */ }
      }
    } catch (e) { console.log("orderbook: a tell failed: " + String((e && e.message) || e)); }
  }
  /* the ring (above the class): the marks it reads, whether one is on its way, what was rung, and the ring itself, then the nudge */
  ringMarks() { const o = {}; for (const [k, key] of Object.entries(RING_MARKS)) o[k] = this.meta(key); return o; }
  ringPending() { return (this.ringing || 0) > 0 && Date.now() - (this.ringingAt || 0) < RING_STALE_MS; }
  rung() { try { const r = JSON.parse(this.meta(RUNG) || "{}"); return r && typeof r === "object" && !Array.isArray(r) ? r : {}; } catch (e) { return {}; } }
  ringThen(kinds, o, nudge) {
    this.ringing = (this.ringing || 0) + 1; this.ringingAt = Date.now();
    const job = (async () => {
      const t0 = Date.now();
      try {
        const res = await Promise.all(kinds.map((r) => wakeOwner(this.env || {}, o ? { k: r.k, o } : { k: r.k }, { deadlineMs: RING_MS }).catch(() => null)));
        const rang = kinds.filter((r, i) => res[i] && res[i].ok && res[i].sent > 0);
        if (rang.length) this.setMeta(RUNG, JSON.stringify(rungAfter(this.rung(), rang, this.meta(LAST_THEIRS))));
        /* said when a device was there to ring, so a Salt Admin with none logs nothing a move */
        if (res.some((x) => x && (x.sent > 0 || x.failed > 0)) || res.some((x) => !x || !x.ok))
          console.log("orderbook: rang Salt Admin " + JSON.stringify({ kinds: kinds.map((r) => r.k), sent: res.map((x) => (x && x.sent) || 0), ms: Date.now() - t0 }));
      } catch (e) { console.log("orderbook: the ring failed: " + String((e && e.message) || e) + "; the Desk rings"); }
      finally { this.ringing = Math.max(0, (this.ringing || 0) - 1); }
      if (nudge) await this.nudgeDesk(o);
      this.rings.delete(job);
    })();
    if (typeof this.state.waitUntil === "function") this.state.waitUntil(job);
    /* the rings on their way, each with its nudge: what a test settles on, and nothing reads them otherwise */
    if (!this.rings) this.rings = new Set();
    this.rings.add(job);
    return job;
  }
  /* 18 Nov 2026 (docs/plan-nudge.html, his answer A): A CUSTOMER'S MOVE TELLS THE DESK AT ONCE, and the Desk runs the order pass its minute runs.
     One POST over the bridge, its key and the ids of the orders moved (below, 19 Nov 2026): no figure, name or word. Never awaited by the tap. While one is on its
     way another only marks, and one more is sent when it ends, so a burst is two calls. A refusal, a 404 from a Desk that has not shipped the
     route, or any failure is let go: the minute's pass is the net. A call older than NUDGE_STALE_MS blocks nothing. */
  /* 19 Nov 2026 (docs/plan-ring.html): AND IT NAMES THE ORDERS MOVED, ids alone ({o: [...]}, at most NUDGE_IDS_MAX a call, the rest in the
     next), gathered while a call is on its way, so the Desk's pass reconciles those orders and not every order waiting; a move that names no
     order (a line on the thread, a claim on the account) sends {o: []}, a pass with nothing to reconcile. Still never a figure, name or word. */
  nudgeDesk(id) {
    const env = this.env || {}, key = String(env.COUNTER_MAKER_KEY || "");
    if (!env.DESK_MAKER || key.length < 32) return null;
    if (!this.nudgeIds) this.nudgeIds = new Set();
    if (typeof id === "string" && NUDGE_ID_RE.test(id)) this.nudgeIds.add(id);
    if (this.nudging && Date.now() - this.nudgingAt > NUDGE_STALE_MS) this.nudging = null;
    if (this.nudging) { this.nudgeAgain = true; return this.nudging; }
    const job = (async () => {
      try {
        const ids = [...this.nudgeIds].slice(0, NUDGE_IDS_MAX);
        for (const x of ids) this.nudgeIds.delete(x);
        this.nudgeAgain = this.nudgeIds.size > 0;
        const r = await env.DESK_MAKER.fetch(new Request("https://desk/_internal/maker/nudge", { method: "POST",
          headers: { "X-Counter-Maker-Key": key, "content-type": "application/json" }, body: JSON.stringify({ o: ids }) }));
        if (!r || r.status !== 202) console.log("orderbook: the Desk did not take the nudge" + (r ? " (http " + r.status + ")" : "") + "; the minute's pass follows");
        try { if (r && r.body && typeof r.body.cancel === "function") await r.body.cancel(); } catch (e) { /* nothing to read */ }
      } catch (e) { console.log("orderbook: the nudge failed: " + String((e && e.message) || e) + "; the minute's pass follows"); }
      finally { if (this.nudging === job) this.nudging = null; }
      if (this.nudgeAgain) { this.nudgeAgain = false; await this.nudgeDesk(); }
    })();
    this.nudging = job; this.nudgingAt = Date.now();
    if (typeof this.state.waitUntil === "function") this.state.waitUntil(job);
    return job;
  }
  /* A Log out or a Sign out everywhere: every socket of the account closes, and a live device reconnects with the session it holds now */
  unlive(a) {
    const u = String(a.u || "");
    if (!u) return { ok: false, error: "name the account", status: 400 };
    let n = 0;
    for (const ws of this.socks("c")) { const att = this.att(ws); if (att && att.u === u) { this.shut(ws, 1008, "signed out"); n++; } }
    return { ok: true, closed: n };
  }

  /* the end of the minute, with or without a request to notice it; once moved in, the writes behind */
  async alarm() {
    await this.moveIn(false);
    if (this.frozen()) {
      const end = +(this.meta("movein:" + this.want()) || 0);
      if (end) await this.state.storage.setAlarm(end);
      return;
    }
    await this.writeBehind();
  }

  /* ---- written behind (S10 fixes R1, P1, DS2) ---- */
  writesKv() { return !!(this.env && this.env.STMT) && this.env.ORDER_STORE === "object+kv"; }
  async arm() {
    const t = Date.now() + BEHIND_MS, cur = await this.state.storage.getAlarm();
    if (cur == null || cur <= Date.now() || cur > t) await this.state.storage.setAlarm(t);
  }
  /* "object" is the store that has stopped writing KV (10.5): nothing is written behind and nothing is armed, and a
     row left in `behind` from the week of reading both is cleared so no later pass recreates an old key. "kv" is not
     retired: its alarm still writes what was pending after the flip. */
  retired() { return !!(this.env && this.env.ORDER_STORE === "object"); }
  async writeBehind() {
    const kv = this.env && this.env.STMT;
    if (this.retired()) { this.state.storage.sql.exec("DELETE FROM behind"); return; }
    if (!kv) return;
    let left = 0;
    for (const { u, oid } of this.state.storage.sql.exec("SELECT u, oid FROM behind").toArray()) {
      const key = KVKEY(u, oid);
      let raw, doc;
      try { raw = norm(await kv.get(key)); }
      catch (e) { left++; console.log("orderbook: " + key + " not read, tried again in a second: " + String((e && e.message) || e)); continue; }
      doc = this.doc(u, oid);
      if (doc == null || raw === doc) { this.unbehind(u, oid); continue; }
      if (raw != null && !this.held(u, oid, raw)) {
        this.unbehind(u, oid);
        console.log("orderbook: " + key + " in KV is a state the book never held; left as it is");
        continue;
      }
      try { await kv.put(key, doc); }
      catch (e) { left++; console.log("orderbook: " + key + " not written behind, tried again in a second: " + String((e && e.message) || e)); continue; }
      /* a move taken while the put was on its way leaves the order named: the next pass writes it */
      if (this.doc(u, oid) === doc) this.unbehind(u, oid); else left++;
    }
    if (left) await this.arm();
  }
  unbehind(u, oid) { this.state.storage.sql.exec("DELETE FROM behind WHERE u = ? AND oid = ?", u, oid); }
  behind(u, oid) { this.state.storage.sql.exec("INSERT OR IGNORE INTO behind (u, oid) VALUES (?, ?)", u, oid); }
  isBehind(u, oid) { return this.state.storage.sql.exec("SELECT 1 FROM behind WHERE u = ? AND oid = ?", u, oid).toArray().length > 0; }
  /* whether the order ever stood as `raw` in this book: its events folded one at a time, compared after each */
  held(u, oid, raw) {
    let o = null;
    for (const r of this.state.storage.sql.exec("SELECT body FROM ev WHERE u = ? AND oid = ? ORDER BY seq", u, oid).toArray()) {
      o = applyEvent(o, JSON.parse(r.body)).order;
      if (JSON.stringify(o) === raw) return true;
    }
    return false;
  }

  /* ---- the hourly check (S10 10.3; fixes DS1, R2, P2, DS2, P1) ---- */
  async check() {
    if (this.retired()) { this.state.storage.sql.exec("DELETE FROM behind"); return { ok: true, retired: true }; }
    if (this.frozen()) return { ok: false, frozen: true, error: FROZEN, code: "frozen", status: 503 };
    const kv = this.env && this.env.STMT;
    if (!kv) return { ok: false, error: "no KV", status: 500 };
    const seen = new Set(), repaired = [], kvAhead = [], kvOnly = [], bookOnly = [];
    let same = 0, pending = 0, cursor;
    do {
      const page = await kv.list({ prefix: "order:", cursor });
      for (const k of page.keys) {
        const raw = norm(await kv.get(k.name)), o = raw && JSON.parse(raw);
        if (!o || !o.id || !o.u) continue;
        seen.add(o.u + ":" + o.id);
        const doc = this.doc(o.u, o.id);   /* read after KV answered: a move taken meanwhile is in it */
        if (doc == null) kvOnly.push(o.id);
        else if (raw === doc) same++;
        else if (!this.held(o.u, o.id, raw)) kvAhead.push(o.id);
        else if (this.isBehind(o.u, o.id)) pending++;
        else { this.behind(o.u, o.id); repaired.push(o.id); }
      }
      cursor = page.list_complete ? null : page.cursor;
    } while (cursor);
    const all = this.state.storage.sql.exec("SELECT u, oid FROM ord").toArray();
    for (const r of all) if (!seen.has(r.u + ":" + r.oid)) { if (this.isBehind(r.u, r.oid)) pending++; else bookOnly.push(r.oid); }
    if (repaired.length) await this.arm();
    return { ok: true, orders: all.length, same, pending, repaired, kvAhead, kvOnly, bookOnly };
  }

  /* ---- the retirement compare (10.5): every KV order, claim and thread against the book, and NOTHING written ----
     Read by `tools/orders-kv.mjs --check` before the old keys are deleted. A KV record the book holds, or has held and
     moved past, is `same` or `pending` (the book has all of it; under a store that writes no KV nothing is on its way,
     so every record the book has moved past is `pending`); `kvAhead` is a state the book never held and `kvOnly` a record
     the book lacks: either is the only copy of something, and either stops a deletion. `bookOnly` is a book record with no
     KV key, which a deletion cannot lose. `retired` says the store is object: only then is a compare final. NOTE: like every
     request to the book it first runs `moveIn`, so a newer `orderbook:road` mark (a kv-road write after a flip back) can
     start a move-in and its minute of 503s before this answers; it never writes KV. */
  async compare() {
    const kv = this.env && this.env.STMT;
    if (!kv) return { ok: false, error: "no KV", status: 500 };
    if (this.frozen()) return { ok: false, frozen: true, error: FROZEN, code: "frozen", status: 503 };
    const seen = new Set(), kvAhead = [], kvOnly = [], bookOnly = [];
    let same = 0, pending = 0, cursor;
    for (const prefix of ["order:", "aclaim:", "thr:"]) {
      cursor = undefined;
      do {
        const page = await kv.list({ prefix, cursor });
        for (const k of page.keys) {
          const raw = norm(await kv.get(k.name)), o = raw && JSON.parse(raw);
          if (!o || !o.id || !o.u) { kvOnly.push(k.name); continue; }
          seen.add(o.u + ":" + o.id);
          const doc = this.doc(o.u, o.id);
          if (doc == null) kvOnly.push(k.name);
          else if (raw === doc) same++;
          else if (!this.held(o.u, o.id, raw)) kvAhead.push(k.name);
          else pending++;
        }
        cursor = page.list_complete ? null : page.cursor;
      } while (cursor);
    }
    let orders = 0;
    for (const t of ["ord", "acl", "thr"])
      for (const r of this.state.storage.sql.exec("SELECT u, oid FROM " + t).toArray()) { orders++; if (!seen.has(r.u + ":" + r.oid)) bookOnly.push(r.oid); }
    return { ok: true, retired: this.retired(), orders, same, pending, kvAhead, kvOnly, bookOnly };
  }

  /* ---- moving in (S10 10.3) ---- */
  gen() { return String((this.env && this.env.ORDER_MOVE_IN) || "1"); }
  /* the round this book is to be moved in for: the generation, or a later round of it the KV road's mark asked for */
  want() { const w = this.meta("movein:want"), g = this.gen(); return w && w.split("@")[0] === g ? w : g; }
  frozen() { return this.meta("movein:done") !== this.want(); }
  async roadCheck() {
    const kv = this.env && this.env.STMT, now = Date.now();
    const every = now - this.born < ROAD_YOUNG_MS ? ROAD_MS : ROAD_OLD_MS;
    if (!kv || (this.roadAt && now - this.roadAt < every)) return;
    this.roadAt = now;
    let road = null;
    try { road = await kv.get(ROAD_KEY); } catch (e) { return; }
    if (road && road > (this.meta("movein:at") || "")) this.setMeta("movein:want", this.gen() + "@" + road);
  }
  /* a request looks for the KV road's mark first; the alarm does not, so a write behind still retrying after a
     flip to "kv" never starts a move-in the site is not using */
  async moveIn(road) {
    if (road && !this.frozen()) await this.roadCheck();
    if (!this.frozen()) return;
    /* one run at a time: a request arriving while a pass reads KV waits for the same pass */
    if (!this.moving) this.moving = this.movePass().finally(() => { this.moving = null; });
    return this.moving;
  }
  async movePass() {
    const gen = this.want(), until = +(this.meta("movein:" + gen) || 0);
    if (!until) {
      const c = await this.copy(gen, "start");
      const end = Date.now() + FREEZE_MS + FREEZE_SPARE_MS;
      this.setMeta("movein:" + gen, String(end));
      await this.state.storage.setAlarm(end);
      console.log("orderbook: moving in, generation " + gen + ", frozen for a minute: " + JSON.stringify(c));
    } else if (Date.now() >= until) {
      const c = await this.copy(gen, "end");
      this.setMeta("movein:done", gen);
      this.setMeta("movein:at", new Date().toISOString());
      console.log("orderbook: moved in, generation " + gen + ": " + JSON.stringify(c));
    }
  }
  /* every KV order in, as an event of its own, and the shared and chase marks beside them: at either pass the
     later of KV's and the book's, so a chase the KV road marked while the book was frozen is not sent twice */
  async copy(gen, pass) {
    const kv = this.env && this.env.STMT;
    if (!kv) return { orders: 0, took: 0 };
    let cursor, orders = 0, took = 0;
    for (const prefix of ["order:", "aclaim:", "thr:"]) {   /* S6 6.6: and the account claims the KV road took; Step 7: and the threads written behind */
      cursor = undefined;
      do {
        const page = await kv.list({ prefix, cursor });
        for (const k of page.keys) {
          let o = null;
          try { o = JSON.parse(await kv.get(k.name)); } catch (e) { o = null; }
          if (!o || !o.id || !o.u || isClaimId(o.id) !== (prefix === "aclaim:") || isThreadId(o.id) !== (prefix === "thr:")) continue;
          orders++;
          if (this.takeIn(o, "copy:" + gen + ":" + pass + ":" + o.u + ":" + o.id)) took++;
        }
        cursor = page.list_complete ? null : page.cursor;
      } while (cursor);
    }
    for (const key of Object.values(MARKS)) { const v = await kv.get(key), b = this.meta(key); if (v != null && (b == null || v > b)) this.setMeta(key, v); }
    const ch = await kv.list({ prefix: "chased:" });
    for (const k of ch.keys) { const v = await kv.get(k.name), b = this.meta(k.name); if (v != null && (b == null || +v > +b)) this.setMeta(k.name, v); }
    /* A RETRY ACROSS THE SWITCH LANDS ONCE (S10 fix DS4): the KV road files the id of a placement or a payment at
       rid:<username>:<id> for a day, and a page keeps its id through a lost answer, so each live one is filed here
       under both ids a repeat is looked for by, an event that folds to nothing */
    const rids = await kv.list({ prefix: "rid:" });
    for (const k of rids.keys) {
      const [, u, rid] = k.name.split(":");
      let seen = null;
      try { seen = JSON.parse(await kv.get(k.name)); } catch (e) { seen = null; }
      if (!u || !rid || !seen || !seen.id || this.doc(u, seen.id) == null) continue;
      const body = JSON.stringify({ kind: "rid", at: new Date().toISOString() });
      for (const eid of ["c:" + u + ":place:" + rid, "c:" + u + ":" + seen.id + ":" + rid])
        this.state.storage.sql.exec("INSERT OR IGNORE INTO ev (eid, u, oid, kind, at, body) VALUES (?, ?, ?, 'rid', ?, ?)", eid, u, seen.id, new Date().toISOString(), body);
    }
    return { orders, took };
  }
  takeIn(o, eid) {
    const cur = this.doc(o.u, o.id), raw = JSON.stringify(o);
    if (cur === raw) return false;
    /* KV holds a state this book has held: KV is behind, so the book's stands and is written behind */
    if (cur != null && this.held(o.u, o.id, raw)) { if (this.writesKv()) this.behind(o.u, o.id); return false; }
    if (this.event(eid)) return false;
    this.append(eid, o.u, o.id, { kind: "copy", at: new Date().toISOString(), order: o }, null);
    return true;
  }

  /* every answer is { ok, ... } or { ok: false, error, status }, and nothing here awaits */
  run(op, a) {
    const at = new Date().toISOString();
    if (op === "unlive") return this.unlive(a);
    if (op === "fixture-account") {
      if (!TEST_USERS.includes(a.u) || typeof a.generation !== "string"
        || a.generation.length > 1024 || !["read", "customer", "desk", "receipt", "orderreceipt", "order", "replace", "deskorder", "pjoin", "place"].includes(a.actor))
        return { ok: false, error: "An acceptance account needs its publication.", status: 400 };
      return this.state.storage.transactionSync(() => {
        const sql = this.state.storage.sql;
        const row = sql.exec("SELECT generation,doc,receipts FROM fixture_account WHERE u=?", a.u).toArray()[0];
        if (row && row.generation !== a.generation && JSON.parse(row.generation)[1] >= JSON.parse(a.generation)[1])
          return { ok: false, error: "The acceptance account changed. Read its latest publication.", status: 409 };
        const doc = row && row.generation === a.generation ? JSON.parse(row.doc)
          : { claims: a.seed?.claims || [], sales: a.seed?.sales || [], orders: a.seed?.orders || [], revision: 0 };
        if (!doc.pools) doc.pools = JSON.parse(JSON.stringify(a.seed?.pools || []));   /* a group order's examples, in this fixture alone */
        const receipts = row && row.generation === a.generation ? JSON.parse(row.receipts) : {};
        if (a.actor !== "read") {
          if (typeof a.rid !== "string" || !RID_RE.test(a.rid))
            return { ok: false, error: "An acceptance move needs its immutable request id.", status: 400 };
          /* a receipt look-up names the actor whose receipt it reads: "receipt" a claim answer's, "orderreceipt" an example order's move */
          const key = (a.actor === "receipt" ? "desk" : a.actor === "orderreceipt" ? "deskorder" : a.actor) + ":" + a.rid, request = JSON.stringify(a.request);
          if (!request || request.length > 4096)
            return { ok: false, error: "The acceptance request is too large.", status: 400 };
          if (Object.hasOwn(receipts, key)) {
            const receipt = receipts[key];
            if (receipt.request !== request)
              return { ok: false, error: "That request id already names different content.", status: 409 };
            return { ok: true, account: doc, claim: doc.claims.find((c) => c.id === receipt.id),
              order: doc.orders.find((o) => o.id === receipt.id), again: true, found: true };
          }
          if (a.actor === "receipt" || a.actor === "orderreceipt") return { ok: true, found: false, account: doc };
          if (Object.keys(receipts).length >= 400)
            return { ok: false, error: "Publish fresh acceptance cases before more claims.", status: 409 };
          let claim;
          let order;
          if (a.actor === "place") {
            /* a test account's Place, an ask or not, by decidePlace's own rules, into this fixture alone. ONE COUNT (the test surface,
               his answer of 18 Oct 2026): every open order the fixture holds, as the page counts them, so an account seeded at the
               limit is refused here as its page refuses it; 0000-0002 is the one with room */
            const open = doc.orders.filter((o) => OPEN_STATES.includes(o.status));
            const decision = decidePlace(a.u, a.body, open, at, a.digest, a.by === "desk" ? "desk" : "customer", null,
              { steps: a.steps || null, hours: a.hours || null, claimWaiting: doc.claims.some((c) => c.state === "waiting"), mine: doc.orders });
            if (decision.error) return no(decision, decision.status || 400);
            order = applyEvent(null, decision.ev).order;
            order.id = order.id.slice(0, 15) + "ex" + crypto.randomUUID().replace(/-/g, "").slice(0, 6);
            doc.orders.push(order);
          } else if (a.actor === "order" || a.actor === "replace") {
            const previous = doc.orders.find((o) => o.id === a.id);
            if (!previous) return { ok: false, error: "No such acceptance order.", status: 404 };
            const decision = a.actor === "replace" ? decideReplace(previous, a.body, doc.orders, at, a.digest)
              : decideCustomer(previous, a.action, a.body, doc.orders, at);
            if (decision.error) return no(decision, decision.status || 400);
            if (a.actor === "replace") {
              decision.place.order.id = decision.place.order.id.slice(0, 15) + "ex" + crypto.randomUUID().replace(/-/g, "").slice(0, 6);
              decision.cancel.replacement = decision.place.order.id;
              applyEvent(previous, decision.cancel);
              order = applyEvent(null, decision.place).order;
              doc.orders.push(order);
            } else order = decision.none ? previous : applyEvent(previous, decision.ev).order;
            doc.orders[doc.orders.findIndex((o) => o.id === a.id)] = previous;
          } else if (a.actor === "deskorder") {
            /* Salt Admin's move on an example order: the order book's own decideDesk, in this fixture alone */
            const previous = doc.orders.find((o) => o.id === a.id);
            if (!previous) return { ok: false, error: "No such acceptance order.", status: 404 };
            const decision = decideDesk(previous, a.pointAt !== undefined ? Object.assign({}, a.body, { pointAt: a.pointAt }) : a.body, at);
            if (decision.error) return no(decision, decision.status || 400);
            order = decision.none ? previous : applyEvent(previous, decision.ev).order;
            doc.orders[doc.orders.findIndex((o) => o.id === a.id)] = order;
          } else if (a.actor === "pjoin") {
            /* a join on an example pool: the book's own decidePoolJoin, the order and the join written together into this fixture */
            const pool = doc.pools.find((p) => p.id === a.id);
            const decision = decidePoolJoin(a.u, pool, a.body, doc.orders, at, a.digest);
            if (decision.error) return no(decision, decision.status || 400);
            order = applyEvent(null, decision.place).order;
            order.id = order.id.slice(0, 15) + "ex" + crypto.randomUUID().replace(/-/g, "").slice(0, 6);
            doc.orders.push(order);
            pool.joins = (pool.joins || []).concat([{ u: a.u, oid: order.id, at }]);
          } else if (a.actor === "customer") {
            const decision = decideAccountClaim(a.u, a.request, doc.claims.filter((c) => c.state === "waiting"), at);
            if (decision.error) return no(decision, decision.status || 400);
            claim = applyEvent(null, decision.ev).order;
            doc.claims.push(claim);
          } else {
            if (a.revision !== doc.revision)
              return { ok: false, error: "The acceptance rows changed. Preview them again.", status: 409, differs: true };
            claim = doc.claims.find((c) => c.id === a.id);
            const decision = decideClaimDesk(claim, a.body, at);
            if (decision.error) return no(decision, decision.status || 400);
            if (a.body.verdict.kind === "received" && !a.body.verdict.covered) {
              for (const allocated of a.rows || []) {
                const sale = doc.sales.find((s) => s.rid === allocated.rid);
                if (!sale || !(allocated.rm > 0) || !Number.isFinite(allocated.rm))
                  return { ok: false, error: "The acceptance allocation cannot be applied.", status: 409 };
              }
              for (const allocated of a.rows || []) {
                const sale = doc.sales.find((s) => s.rid === allocated.rid);
                sale.cash = +((+sale.cash || 0) + allocated.rm).toFixed(2);
              }
            }
            claim = applyEvent(claim, decision.ev).order;
            doc.claims[doc.claims.findIndex((c) => c.id === a.id)] = claim;
          }
          doc.revision++;
          receipts[key] = { request, id: claim ? claim.id : order.id };
          sql.exec("INSERT OR REPLACE INTO fixture_account (u,generation,doc,receipts) VALUES (?,?,?,?)",
            a.u, a.generation, JSON.stringify(doc), JSON.stringify(receipts));
          return { ok: true, account: doc, claim, order };
        }
        if (!row || row.generation !== a.generation)
          sql.exec("INSERT OR REPLACE INTO fixture_account (u,generation,doc,receipts) VALUES (?,?,?,?)",
            a.u, a.generation, JSON.stringify(doc), JSON.stringify(receipts));
        return { ok: true, account: doc };
      });
    }
    /* THE TEST SURFACE'S RESET (his answers of 18 Oct 2026): a test account's two fixture rows dropped, so the next read seeds them
       afresh from the published fixture, revision 0 and no receipts; nothing is sealed again. A request id from before a Reset finds no
       receipt and replays as a new move. `empty` starts the fresh account with no orders, claims, sales or pools, under the publication
       it names, and is the fresh account's alone. It never stirs the real book: no moveIn, no arm, no event, no mark. */
    if (op === "fixture-reset") {
      if (!TEST_USERS.includes(a.u)) return { ok: false, error: "Only a test account is reset.", status: 400 };
      if (a.empty === true && (a.u !== TEST_FRESH || typeof a.generation !== "string" || a.generation.length > 1024))
        return { ok: false, error: "Start empty is the fresh account's alone, under its publication.", status: 400 };
      this.state.storage.transactionSync(() => {
        const sql = this.state.storage.sql;
        sql.exec("DELETE FROM fixture_account WHERE u = ?", a.u);
        sql.exec("DELETE FROM fixture_thread WHERE u = ?", a.u);
        if (a.empty === true) sql.exec("INSERT INTO fixture_account (u,generation,doc,receipts) VALUES (?,?,?,?)", a.u, a.generation,
          JSON.stringify({ claims: [], sales: [], orders: [], pools: [], revision: 0 }), "{}");
      });
      return { ok: true, reset: a.u, empty: a.empty === true };
    }
    if (op === "fixture-thread") {
      if (!TEST_USERS.includes(a.u) || typeof a.generation !== "string"
        || a.generation.length > 1024 || !["read", "customer", "desk"].includes(a.actor))
        return { ok: false, error: "A fixture thread needs its account and publication.", status: 400 };
      return this.state.storage.transactionSync(() => {
        const sql = this.state.storage.sql;
        const row = sql.exec("SELECT generation, doc, receipts FROM fixture_thread WHERE u=?", a.u).toArray()[0];
        if (row && row.generation !== a.generation && JSON.parse(row.generation)[1] >= JSON.parse(a.generation)[1])
          return { ok: false, error: "The acceptance fixture changed. Read its latest publication before retry.", status: 409 };
        let thread = row && row.generation === a.generation ? JSON.parse(row.doc) : a.seed || null;
        const receipts = row && row.generation === a.generation ? JSON.parse(row.receipts) : {};
        const key = a.actor + ":" + a.rid, request = a.actor === "desk" ? JSON.stringify(a.body) : null;
        if (a.actor !== "read") {
          if (!a.rid) return { ok: false, error: "A fixture line needs its request id.", status: 400 };
          if (request && request.length > 4096)
            return { ok: false, error: "The fixture reply is too large.", status: 400 };
          if (Object.hasOwn(receipts, key)) {
            if (a.actor === "desk" && receipts[key] !== request)
              return { ok: false, error: "That reply id already names different content.", status: 409 };
            return { ok: true, thread, again: true };
          }
          if (Object.keys(receipts).length >= 400)
            return { ok: false, error: "Refresh this acceptance fixture before more replies.", status: 409 };
          const d = decideThread(thread, a.body, a.actor, at, a.u);
          if (d.error) return no(d, d.status || 400);
          let wake = null;
          if (!d.none) {
            const result = applyEvent(thread, d.ev);
            thread = result.order; wake = wakes(d.ev, thread, result.done);
          }
          receipts[key] = request;
          sql.exec("INSERT OR REPLACE INTO fixture_thread (u,generation,doc,receipts) VALUES (?,?,?,?)",
            a.u, a.generation, JSON.stringify(thread), JSON.stringify(receipts));
          return { ok: true, thread, wake };
        }
        if (!row || row.generation !== a.generation)
          sql.exec("INSERT OR REPLACE INTO fixture_thread (u,generation,doc,receipts) VALUES (?,?,?,?)",
            a.u, a.generation, JSON.stringify(thread), JSON.stringify(receipts));
        return { ok: true, thread };
      });
    }
    if (WRITES.includes(op) && this.frozen()) return { ok: false, error: FROZEN, code: "frozen", status: 503, frozen: true };
    if (op === "orders") return { ok: true, orders: a.u ? this.ordersOf(String(a.u)) : this.all() };
    /* 06 Oct 2026: one customer's orders, claims and thread in ONE answer, what GET /orders hands their page every ten
       seconds; it read them as three round trips to this object. Each list is the one its own op answers, byte for byte */
    if (op === "mine") {
      const u = String(a.u || "");
      return { ok: true, orders: this.ordersOf(u), claims: this.claimsOf(u), thread: this.order(u, THREAD_ID) };
    }
    if (op === "replacement") {
      const u = String(a.u || ""), id = String(a.id || "");
      const seen = a.rid ? this.event("c:" + u + ":" + id + ":replace:" + a.rid) : null;
      return { ok: true, order: seen ? this.order(u, seen.oid) : null };
    }
    /* S6 6.6: the account claims, one customer's or all, newest first */
    if (op === "claims") return { ok: true, claims: a.u ? this.claimsOf(String(a.u)) : this.allClaims() };
    if (op === "aclaim") {
      const u = String(a.u || ""), eid = a.rid ? "c:" + u + ":aclaim:" + a.rid : null;
      const seen = eid ? this.event(eid) : null;
      if (seen) return { ok: true, order: this.order(seen.u, seen.oid), again: true };
      const waiting = this.state.storage.sql.exec("SELECT doc FROM acl WHERE u = ?", u).toArray().map((r) => JSON.parse(r.doc)).filter((c) => c.state === "waiting");
      const d = decideAccountClaim(u, a.body, waiting, at);
      if (d.error) return no(d, d.status || 400);
      return this.append(eid, u, d.ev.claim.id, d.ev, null);
    }
    /* his Received or Not found on one, as one event (S6 11.14) */
    if (op === "adesk") {
      const u = String(a.u || ""), id = String(a.id || "");
      const claim = isClaimId(id) ? this.order(u, id) : null;
      const d = decideClaimDesk(claim, a.body, at);
      if (d.error) return { ok: false, error: d.error, status: d.status || 400 };
      return this.append(null, u, id, d.ev, claim);
    }
    /* Step 7: THE ACCOUNT'S THREAD. One customer's (null for none yet), or every one newest first for the desk; a line of
       theirs under its device-minted id, so a retry lands once; his line or his No reply needed */
    if (op === "thread") {
      if (a.u) return { ok: true, thread: this.order(String(a.u), THREAD_ID) };
      return { ok: true, threads: this.state.storage.sql.exec("SELECT doc FROM thr ORDER BY at DESC").toArray().map((r) => JSON.parse(r.doc)) };
    }
    if (op === "tsay" || op === "tdesk") {
      const u = String(a.u || ""), eid = a.rid ? (op === "tdesk" ? "d:" : "c:") + u + ":" + THREAD_ID + ":" + a.rid : null;
      if (!u) return { ok: false, error: "a line names an account", status: 400 };
      const thread = this.order(u, THREAD_ID);
      const seen = eid && this.event(eid), request = op === "tdesk" && a.rid ? JSON.stringify(a.body) : null;
      if (seen) {
        if (request && JSON.parse(seen.body).request !== request)
          return { ok: false, error: "That reply id already names different content.", status: 409 };
        return { ok: true, order: thread, again: true };
      }
      const d = decideThread(thread, a.body, op === "tdesk" ? "desk" : "customer", at, u);
      if (d.error) return no(d, d.status || 400);
      if (d.none) {
        if (request) this.state.storage.sql.exec("INSERT INTO ev (eid,u,oid,kind,at,body) VALUES (?,?,?,?,?,?)",
          eid, u, THREAD_ID, "tnoop", at, JSON.stringify({ kind: "tnoop", at, request }));
        return { ok: true, order: thread, none: true };
      }
      if (request) d.ev.request = request;
      return this.append(eid, u, THREAD_ID, d.ev, thread);
    }
    /* THE POOL, A GROUP ORDER: every pool newest first with its units in read live off the orders (never stored); with a
       customer named, the open ones and a closed one they joined in the last POOL_SHOWN_DAYS, each carrying their own
       standing join as `mine`. The join is ONE transaction: the order and the join are appended together, or neither is. */
    if (op === "pools") return { ok: true, pools: this.pools(a.u ? String(a.u) : null) };
    if (op === "popen") {
      const d = decidePoolOpen(a.body, at);
      if (d.error) return no(d, d.status || 400);
      return this.append(null, "", d.ev.pool.id, d.ev, null);
    }
    if (op === "pjoin") {
      const u = String(a.u || ""), pid = String(a.pool || ""), eid = a.rid ? "c:" + u + ":place:" + a.rid : null;
      const seen = eid ? this.event(eid) : null;
      if (seen) return { ok: true, order: this.order(seen.u, seen.oid), pool: this.order("", pid), again: true };
      const pool = isPoolId(pid) ? this.order("", pid) : null;
      const d = decidePoolJoin(u, pool, a.body, this.ordersOf(u), at, a.digest, "customer");
      if (d.error) return no(d, d.status || 400);
      return this.state.storage.transactionSync(() => {
        const placed = this.append(eid, u, d.place.order.id, d.place, null, true);
        const joined = this.append(null, "", pid, { kind: "pjoin", at, u, oid: d.place.order.id }, pool, true);
        return { ok: true, order: placed.order, pool: joined.order };
      });
    }
    if (op === "pclose") {
      const pid = String(a.pool || ""), pool = isPoolId(pid) ? this.order("", pid) : null;
      const d = decidePoolClose(pool, a.body, at);
      if (d.error) return no(d, d.status || 400);
      const out = d.none ? { ok: true, order: pool, none: true } : Object.assign(this.append(null, "", pid, d.ev, pool), d.ev.again ? { again: true } : {});
      /* the orders to acknowledge: every joiner's that still stands, by id, with its state */
      out.joined = pool.joins.map((j) => ({ j, o: this.order(j.u, j.oid) })).filter((x) => joinLive(x.o)).map((x) => ({ u: x.j.u, id: x.j.oid, status: x.o.status }));
      return out;
    }
    if (op === "otell") return { ok: true, otell: OWNER_TELL_KINDS.includes(a.k) ? a.k : null };
    if (op === "last") {
      const out = { ok: true };
      for (const [k, key] of Object.entries(MARKS)) out[k] = this.meta(key);
      /* 19 Nov 2026: and what this book rang Salt Admin for, and whether a ring is on its way (the ring, above the class) */
      out.rung = this.rung();
      if (this.ringPending()) out.pending = true;
      return out;
    }
    if (op === "place") {
      const u = String(a.u || ""), eid = a.rid ? "c:" + u + ":place:" + a.rid : null;
      const seen = eid ? this.event(eid) : null;
      if (seen) return { ok: true, order: this.order(seen.u, seen.oid), again: true };
      /* 05 Oct 2026: the grid's steps the record carries, and whether a payment they say they sent waits on him, on an order
         or against the account, which Negotiate reads; both read here, in the one step nobody comes between */
      const mine = this.ordersOf(u), overdue = mine.some((o) => isAdvance(o) && graceOver(o, at)), claimWaiting = mine.some(claimWaits)
        || this.state.storage.sql.exec("SELECT doc FROM acl WHERE u = ?", u).toArray().some((r) => JSON.parse(r.doc).state === "waiting");
      const d = decidePlace(u, a.body, mine.filter((o) => OPEN_STATES.includes(o.status)), at, a.digest, a.by === "desk" ? "desk" : "customer", null, { steps: a.steps || null, claimWaiting, overdue, hours: a.hours || null, mine });
      if (d.error) return no(d, 400);
      return this.append(eid, u, d.ev.order.id, d.ev, null);
    }
    if (op === "replace") {
      const u = String(a.u || ""), id = String(a.id || "");
      const eid = a.rid ? "c:" + u + ":" + id + ":replace:" + a.rid : null;
      const seen = eid ? this.event(eid) : null;
      if (seen) return { ok: true, order: this.order(u, seen.oid), again: true };
      const order = this.order(u, id);
      const d = decideReplace(order, a.body, this.ordersOf(u), at, a.digest, { steps: a.steps || null, hours: a.hours || null });
      if (d.error) return no(d, d.status || 400);
      return this.state.storage.transactionSync(() => {
        this.append(null, u, id, d.cancel, order, true);
        return this.append(eid, u, d.place.order.id, d.place, null, true);
      });
    }
    if (op === "customer") {
      const u = String(a.u || ""), id = String(a.id || ""), eid = a.rid ? "c:" + u + ":" + id + ":" + a.rid : null;
      const order = this.order(u, id);
      if (eid && order && this.event(eid)) return { ok: true, order, again: true };
      const d = decideCustomer(order, a.action, a.body, this.ordersOf(u), at);
      if (d.error) return no(d, d.status || 400);
      return this.append(eid, u, id, d.ev, order);
    }
    if (op === "deskseen") {
      const u = String(a.u || ""), id = String(a.id || ""), rid = String(a.rid || "");
      if (!RID_RE.test(rid)) return { ok: false, error: "name the request id", status: 400 };
      const seen = this.event("d:" + u + ":" + id + ":rid:" + rid);
      return { ok: true, seen: !!seen, request: seen ? JSON.parse(seen.body).request || null : null, order: this.order(u, id) };
    }
    if (op === "desk") {
      const u = String(a.u || ""), id = String(a.id || "");
      const order = this.order(u, id);
      /* fix 4: a correction from the desk's committed list is one event under its own id: a repeat is answered, never applied */
      const fx = a.body && a.body.fix && typeof a.body.fix.id === "string" ? "d:" + u + ":" + id + ":fix:" + a.body.fix.id : null;
      if (fx && order && this.event(fx)) return { ok: true, order, again: true };
      /* Salt Admin's move carries an immutable id: a retry is answered once, and the same id with other content refused */
      const rid = a.body && typeof a.body.rid === "string" && RID_RE.test(a.body.rid) ? a.body.rid : null;
      const rd = rid ? "d:" + u + ":" + id + ":rid:" + rid : null;
      const body = rid ? Object.fromEntries(Object.entries(a.body).filter(([k]) => k !== "rid")) : a.body;
      const request = rid ? JSON.stringify(body) : null;
      const seen = rd ? this.event(rd) : null;
      if (seen) {
        if (JSON.parse(seen.body).request !== request)
          return { ok: false, error: "That request id already names different content.", status: 409 };
        return { ok: true, order, again: true };
      }
      /* Counter Batch A: the point's place is a sibling of the body, joined only now, after the retry was answered, so a retry of a
         landed Ready whose point he has since removed is still answered again, and the stored request is never the place */
      const d = decideDesk(order, a.pointAt !== undefined ? Object.assign({}, body, { pointAt: a.pointAt }) : body, at);
      if (d.error) return { ok: false, error: d.error, status: d.status || 400, ...(d.code ? { code: d.code } : {}) };
      if (d.none) return { ok: true, order, none: true };
      if (rd) d.ev.request = request;
      return this.append(d.ev.kind === "fix" ? fx : rd, u, id, d.ev, order);
    }
    /* THE CHASE MARK lives here with the orders it follows: true when this slot's wake (S12 12.3) is still to be
       sent, and the mark is then written; a mark two hours old is dropped, as its KV lapse dropped it */
    if (op === "chase") {
      const u = String(a.u || ""), hour = Math.floor(+a.hour);
      if (!u || !Number.isFinite(hour)) return { ok: false, error: "a chase names a customer and an hour", status: 400 };
      if (this.meta("chased:" + u) === String(hour)) return { ok: true, fresh: false };
      this.state.storage.transactionSync(() => {
        this.setMeta("chased:" + u, String(hour));
        this.state.storage.sql.exec("DELETE FROM meta WHERE k LIKE 'chased:%' AND CAST(v AS INTEGER) < ?", hour - 1);
      });
      return { ok: true, fresh: true };
    }
    /* F10: HOW WAS YOUR ORDER, ASKED ONCE. The site's slot has chosen the order by its clock (rateDue); here, in the one
       step nobody comes between, the ask is written only if it still may be, so a tick firing twice asks once */
    if (op === "rateask") {
      const u = String(a.u || ""), id = String(a.id || "");
      const order = this.order(u, id);
      if (!rateAskable(order)) return { ok: true, fresh: false };
      return Object.assign(this.append(null, u, id, { kind: "rateask", at }, order), { fresh: true });
    }
    /* 20 Nov 2026 (docs/plan-order-import.html, Part 2): AN OLDER SALE'S ORDER, BORN TOLD. One event an order under `import-<id>`, so a retry lands
       once; it moves no mark, wakes nobody and rings nothing (marksOf and wakes read nothing from it). Each order is refused with its reason
       and the batch goes on. The object road only. */
    if (op === "import") {
      if (!/^object/.test(String((this.env && this.env.ORDER_STORE) || ""))) return { ok: false, error: "An order import needs the order book.", status: 503 };
      const list = Array.isArray(a.orders) ? a.orders : [];
      if (!list.length || list.length > IMPORT_MAX) return { ok: false, error: "send 1 to " + IMPORT_MAX + " orders", status: 400 };
      const results = [];
      for (const o of list) {
        const id = o && typeof o.id === "string" ? o.id : "", refuse = (why) => results.push({ id, ok: false, why });
        if (!o || typeof o !== "object" || !/^[0-9]{14}-[a-z0-9]{1,8}$/.test(id)) { refuse("not an order of the site's shape"); continue; }
        const eid = "i:import-" + id;
        if (!RID_RE.test("import-" + id)) { refuse("no request id can be made from its id"); continue; }
        if (this.event(eid)) { results.push({ id, ok: true, again: true }); continue; }
        const q = o.queued && typeof o.queued === "object" ? o.queued : {};
        if (typeof o.u !== "string" || !o.u) refuse("it names no account");
        else if (TEST_USERS.includes(o.u)) refuse("a test account");
        else if (o.imported !== true) refuse("it is not marked imported");
        else if (o.status !== "done") refuse("it is not done");
        else if (typeof q.ack !== "string" || !q.ack) refuse("it carries no acknowledgement");
        else if (o.closed || q.close || q.redate || q.cancel) refuse("it carries a close, a redate or a cancellation");
        else if (typeof o.rid !== "string" || !o.rid || typeof o.ledgerKey !== "string" || !o.ledgerKey) refuse("it names no row");
        else if (+q.paid !== +o.paid || +q.moved !== +o.moved) refuse("what the ledger was told differs from what the order holds");
        else {
          const key = rowKey(o), all = this.all();
          const held = all.some((x) => x.id === id) ? "an order already has its id" : all.some((x) => rowKey(x) === key || (x.rid && x.rid === o.rid)) ? "an order already names its row" : "";
          if (held) refuse(held);
          else { this.append(eid, o.u, id, { kind: "import", at: o.at || at, order: o }, null); results.push({ id, ok: true }); }
        }
      }
      return { ok: true, results };
    }
    /* takes an imported order back, only while nothing has touched it since: its one event is its import */
    if (op === "unimport") {
      if (!/^object/.test(String((this.env && this.env.ORDER_STORE) || ""))) return { ok: false, error: "An order import needs the order book.", status: 503 };
      const ids = Array.isArray(a.ids) ? a.ids : [];
      if (!ids.length || ids.length > IMPORT_MAX) return { ok: false, error: "send 1 to " + IMPORT_MAX + " ids", status: 400 };
      const sql = this.state.storage.sql, results = [];
      for (const raw of ids) {
        const id = String(raw || ""), row = sql.exec("SELECT u, doc FROM ord WHERE oid = ?", id).toArray()[0];
        if (!row) { results.push({ id, ok: false, why: "no such order" }); continue; }
        const evs = sql.exec("SELECT kind FROM ev WHERE u = ? AND oid = ?", row.u, id).toArray();
        /* the pass's own marks (the reward word) are bookkeeping and go with it; any other move names what it was */
        const moved = evs.map((e) => e.kind).filter((k) => k !== "import" && k !== "mark");
        if (evs.filter((e) => e.kind === "import").length !== 1) { results.push({ id, ok: false, why: "it was not imported" }); continue; }
        if (moved.length) { results.push({ id, ok: false, why: "a move has touched it since its import: " + TOUCH_WORD(moved[0]) }); continue; }
        this.state.storage.transactionSync(() => {
          sql.exec("DELETE FROM ev WHERE u = ? AND oid = ?", row.u, id);
          sql.exec("DELETE FROM ord WHERE u = ? AND oid = ?", row.u, id);
          sql.exec("DELETE FROM behind WHERE u = ? AND oid = ?", row.u, id);
        });
        results.push({ id, ok: true });
      }
      return { ok: true, results };
    }
    /* his test account, unmade: its orders and their events go with it */
    if (op === "drop") {
      const u = String(a.u || "");
      const n = this.ordersOf(u).length;
      this.state.storage.transactionSync(() => {
        this.state.storage.sql.exec("DELETE FROM ev WHERE u = ?", u);
        this.state.storage.sql.exec("DELETE FROM ord WHERE u = ?", u);
        this.state.storage.sql.exec("DELETE FROM acl WHERE u = ?", u);
        this.state.storage.sql.exec("DELETE FROM thr WHERE u = ?", u);
        this.state.storage.sql.exec("DELETE FROM behind WHERE u = ?", u);
        this.state.storage.sql.exec("DELETE FROM fixture_thread WHERE u = ?", u);
        this.state.storage.sql.exec("DELETE FROM fixture_account WHERE u = ?", u);
      });
      return { ok: true, dropped: n };
    }
    return { ok: false, error: "not found", status: 404 };
  }

  /* the event, the order it folds into and the marks it moves, as one transaction */
  append(eid, u, oid, ev, order, withinTransaction = false) {
    const sql = this.state.storage.sql;
    let out = null;
    const write = () => {
      const r = applyEvent(order, ev);
      sql.exec("INSERT INTO ev (eid, u, oid, kind, at, body) VALUES (?, ?, ?, ?, ?, ?)",
        eid || "s:" + crypto.randomUUID(), u, oid, ev.kind, ev.at, JSON.stringify(ev));
      sql.exec("INSERT OR REPLACE INTO " + TABLE(oid) + " (u, oid, at, doc) VALUES (?, ?, ?, ?)", u, oid, String(r.order.at || ev.at), JSON.stringify(r.order));
      for (const [k, v] of marksOf(ev, r.order)) this.setMeta(k, v);
      if (ev.kind !== "copy" && !isPoolId(oid) && this.writesKv()) sql.exec("INSERT OR IGNORE INTO behind (u, oid) VALUES (?, ?)", u, oid);
      out = { ok: true, order: r.order, wake: wakes(ev, r.order, r.done) };   /* the wake and its S12 kind, or null */
    };
    if (withinTransaction) write();
    else this.state.storage.transactionSync(write);
    return out;
  }

  event(eid) { return this.state.storage.sql.exec("SELECT u, oid, body FROM ev WHERE eid = ?", eid).toArray()[0] || null; }
  doc(u, oid) { const r = this.state.storage.sql.exec("SELECT doc FROM " + TABLE(oid) + " WHERE u = ? AND oid = ?", u, oid).toArray()[0]; return r ? r.doc : null; }
  order(u, oid) { const d = this.doc(u, oid); return d == null ? null : JSON.parse(d); }
  ordersOf(u) { return this.state.storage.sql.exec("SELECT doc FROM ord WHERE u = ? ORDER BY at DESC", u).toArray().map((r) => JSON.parse(r.doc)); }
  /* S6 6.6: the account claims, one customer's or all, newest first */
  claimsOf(u) { return this.state.storage.sql.exec("SELECT doc FROM acl WHERE u = ? ORDER BY at DESC", u).toArray().map((r) => JSON.parse(r.doc)); }
  allClaims() { return this.state.storage.sql.exec("SELECT doc FROM acl ORDER BY at DESC").toArray().map((r) => JSON.parse(r.doc)); }
  /* the pools, each with its units in read live, and with a customer named only what they may see, carrying their own join */
  pools(u) {
    const list = this.state.storage.sql.exec("SELECT doc FROM pool ORDER BY at DESC").toArray().map((r) => JSON.parse(r.doc));
    const since = Date.now() - POOL_SHOWN_DAYS * 86400000;
    for (const p of list) {
      p.unitsIn = poolUnits(p, (uu, oid) => this.order(uu, oid));
      if (u) { const j = p.joins.find((x) => x.u === u && joinLive(this.order(x.u, x.oid))); p.mine = j ? j.oid : null; }
    }
    return u ? list.filter((p) => p.state === "open" || (p.mine && Date.parse(p.closedAt || p.at) >= since)) : list;
  }
  all() { return this.state.storage.sql.exec("SELECT doc FROM ord ORDER BY at DESC").toArray().map((r) => JSON.parse(r.doc)); }
  /* M1: THE DUMP, IN ONE SYNCHRONOUS PASS: no await from the first read to the answer, so no request comes between two reads and the dump
     is one moment, as a move is one step. It reads only: no move-in, no road check, no alarm, no mark, no tell, no log. It takes no
     arguments, so nothing in a request chooses a table, a row or an account. `frozen` says the book was mid move-in, dumped as it stood. */
  dumpAnswer() {
    try {
      const sql = this.state.storage.sql, at = new Date().toISOString();
      const list = sql.exec("SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT GLOB 'sqlite_*' AND name NOT GLOB '_cf_*' AND name NOT GLOB '__cf_*' ORDER BY name").toArray();
      const tables = list.map((t) => dumpTable(sql, t));
      const schema = sql.exec("SELECT type, name, tbl_name AS tbl, sql FROM sqlite_master WHERE type IN ('index', 'trigger', 'view') AND sql IS NOT NULL AND name NOT GLOB 'sqlite_*' AND tbl_name NOT GLOB '_cf_*' AND tbl_name NOT GLOB '__cf_*' ORDER BY type, name").toArray()
        .map((s) => ({ type: s.type, name: s.name, table: s.tbl, sql: s.sql }));
      return Response.json({ ok: true, v: 1, kind: DUMP_KIND, at, frozen: this.frozen(), tables, schema });
    } catch (e) {
      return Response.json({ ok: false, error: String((e && e.message) || e).slice(0, 200) }, { status: 500 });
    }
  }
  meta(k) { const r = this.state.storage.sql.exec("SELECT v FROM meta WHERE k = ?", k).toArray()[0]; return r ? r.v : null; }
  setMeta(k, v) { this.state.storage.sql.exec("INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)", k, String(v)); }
}
