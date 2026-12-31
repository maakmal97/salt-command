/* stmt/orderbook.js: THE ORDER BOOK, ONE DURABLE OBJECT FOR THE WHOLE SITE.
 *
 * WHY. An order kept as one KV record that several writers (the customer's page, the desk, the desk's
 * reconcile and return leg) read, change and write back whole can be erased: KV lets a location serve a copy
 * up to a minute old and takes one write a second per key, so any writer can erase what another has just
 * written (a line, a payment, a handover, a withdrawal, an acknowledgement, the ledger's marks) and nobody is told.
 *
 * ONE OBJECT FOR THE WHOLE SITE, not one per account: the desk reads every order at
 * once, and a customer's cap and the cash rule read all of theirs, so one place answers every question.
 *
 * WHAT IT HOLDS, in its own SQLite (the kind the free plan offers):
 *   ev    every move, appended and never changed, under its id (below)
 *   ord   each order as the fold of its events, kept beside them so a read is one select
 *   meta  the site's shared marks: last-placed, last-touched, last-said, last-theirs, and chased:<username>
 *   acl   each claim against an account, the fold of its events as `ord` is an order's: never an order, so no
 *         reader of orders sees one; named by an id no order takes (`a` and the moment)
 *   thr   each account's thread, one row an account under the oid `thread`, the fold of its events as `acl` is a
 *         claim's; never an order
 *
 * A MOVE IS ONE STEP NOBODY CAN COME BETWEEN. It is checked against the order as it stands (decide* in
 * stmt/orders.js), appended, folded and marked inside one synchronous
 * transaction: there is no await from the read to the write, so no other request is let in between.
 * Nothing is ever written back whole from an older copy, which is what erases.
 *
 * AN EVENT'S ID IS THE DEVICE'S. The page mints one per tap and sends it with the move, so a retry of the
 * same tap is found here and answered with the order as it stands, changing nothing: c:<username>:<order>:
 * <id> (c:<username>:place:<id> for a placement). A move with no id (the owner's desk's, which the relay does not
 * change) is given one here, s:<random>, and is simply not a retry. The ids are kept for good.
 *
 * NO KV ROAD. This book reads no KV and sets no alarm. A database made before the orders moved off KV keeps the
 * move-in's `copy` and `rid` events, which applyEvent still folds; its three `movein:*` rows in `meta` are
 * deleted as the object is made.
 *
 * THE LIVE SOCKETS. An open page holds a WebSocket to this object (the hibernation API: the object sleeps
 * between messages and the platform keeps the sockets), and every move it commits tells the sockets of the account it touched, and the
 * owner's, WHAT KIND of thing moved and its id, never a figure, a name or a word: the page then reads what it always read. The poll
 * stays as the net, at a minute. PROOF IS AT THE HANDSHAKE: the Worker has already read the session behind the page's subprotocol and
 * forwards `u`, so this object accepts proved sockets only and never reads KV for one. A socket past its session's life is closed at the
 * next tell, a Log out or Sign out everywhere closes every socket of the account (`unlive`), and a message from a socket only asks:
 * nothing it sends reaches run or append, and the third message that is not the ping closes it.
 *
 * A PLAIN CLASS WITH fetch(), not an RPC class: that would extend `cloudflare:workers`, which is not a
 * sibling file, and nothing under stmt/ imports anything else (the suite checks). It is also what lets the
 * suite drive it in Node, over node:sqlite, whose statements run synchronously exactly as the object's do.
 *
 * WHAT IT TAKES FROM ITS WORKER IS ARGUMENTS (docs/plan-one-object.html). Three ties and one
 * list, the `ties` beside (state, env): the ring (Salt Admin's devices, through this Worker's push keys), the nudge (the Desk, over this
 * Worker's bridge and its key), the sockets (where a committed move is told and an account's sockets are closed) and the tables (which
 * of the database's tables are this book's, for the dump). Given none, as the Counter constructs it, each is this Worker's own
 * (counterTies); the Desk's Book gives its own where the orders live in it. Nothing here
 * reads env but counterTies.
 */
import { BOOK_NAME, OPEN_STATES, LAST_PLACED, LAST_TOUCHED, LAST_SAID, LAST_THEIRS, decidePlace, decideReplace, decideCustomer, decideDesk,
  applyEvent, marksOf, wakes, isClaimId, decideAccountClaim, decideClaimDesk, rateAskable, THREAD_ID, isThreadId, decideThread, RID_RE,
  isPoolId, decidePoolOpen, decidePoolJoin, decidePoolClose, joinLive, poolUnits, POOL_SHOWN_DAYS, claimWaits, isAdvance, graceOver, SESSION_TTL, OWNER_TELL_KINDS } from "./orders.js";
import { START, slotLoad, slotsFull } from "./window.js";
import { TEST_USERS, TEST_FRESH } from "./testusers.js";
import { wakeOwner, onSheet } from "./push.js";

export { BOOK_NAME };
const MARKS = { last: LAST_PLACED, touched: LAST_TOUCHED, said: LAST_SAID, theirs: LAST_THEIRS };
/* S13 13.3: a refusal of the rules keeps its code and its slots, for the page to word (stmt/words.js) */
const no = (d, status) => Object.assign({ ok: false, error: d.error, status }, d.code ? { code: d.code } : {}, d.vars ? { vars: d.vars } : {});
/* the live sockets' caps, and the strikes a socket has before it is closed (Speed Wave 2 L2): 400 in all, 8 an account (the oldest closed
   for a ninth), 4 for the owner, and three messages that are not the ping */
export const LIVE_MAX = 400, LIVE_PER_USER = 8, LIVE_OWNER_MAX = 4, LIVE_STRIKES = 3;
/* chat step 5: the one note a socket may send beside the ping, that its side is writing: at most one a socket every TYPING_MS
   (the pages send one every three seconds at most), TYPING_MAX characters at most, naming a conversation (their messages, or an order by its
   id) and, from Salt Admin, the account it is for */
export const TYPING_MS = 2000, TYPING_MAX = 120;
const TYPING_C = /^(?:thread|[0-9]{14}-[a-z0-9]{1,8})$/, TYPING_U = /^[0-9a-z]{4}-[0-9a-z]{4}$/;
/* a typing note as a socket sent it, or null: text of TYPING_MAX characters at most holding a JSON object of exactly the keys its side sends,
   k "typing" and c a conversation, and from the owner's socket u an account as well */
export function typingOf(att, message) {
  if (!att || typeof message !== "string" || message.length > TYPING_MAX) return null;
  let m = null;
  try { m = JSON.parse(message); } catch (e) { return null; }
  if (!m || typeof m !== "object" || m.k !== "typing" || typeof m.c !== "string" || !TYPING_C.test(m.c)) return null;
  const owner = att.r === "owner";
  if (!owner && (att.r !== "c" || typeof att.u !== "string" || !att.u)) return null;
  if (Object.keys(m).length !== (owner ? 3 : 2)) return null;
  if (owner && (typeof m.u !== "string" || !TYPING_U.test(m.u))) return null;
  return owner ? { u: m.u, c: m.c } : { c: m.c };
}
/* AA10-KUL idea 4: HERE, the other note the owner's socket may send, {k:"here", on:true} while his
   Salt Admin shows on a screen and his switch is on, again every minute, and {k:"here", on:false} as it hides or the switch goes off (stmt/presence.js).
   The moment rides on that socket's attachment and nowhere else, and every customer's socket is told {k:"here", on}, on while any of his sockets said
   so within HERE_MS, so a page that dies without its off goes quiet on their side by itself (their page keeps the word HERE_MS at most). One on
   sooner than HERE_GAP_MS after that socket's last is dropped; an off is always taken. From a customer's socket it is a strike. */
export const HERE_MS = 150000, HERE_GAP_MS = 10000, HERE_MAX = 40;
/* a here note as the owner's socket sent it, or null: text of HERE_MAX characters at most holding a JSON object of exactly k "here" and on, true or false */
export function hereOf(att, message) {
  if (!att || att.r !== "owner" || typeof message !== "string" || message.length > HERE_MAX) return null;
  let m = null;
  try { m = JSON.parse(message); } catch (e) { return null; }
  if (!m || typeof m !== "object" || Array.isArray(m) || m.k !== "here" || typeof m.on !== "boolean" || Object.keys(m).length !== 2) return null;
  return { on: m.on };
}
/* the most orders one import batch carries (stmt/orders.js says the same) */
const IMPORT_MAX = 20;
/* a row's key as an order names it: V4a's tail on any product but salt, given to a key written before it (the engine's ovRekey, which stmt/ cannot import) */
const rowKey = (o) => { const k = o && o.ledgerKey; return typeof k === "string" && k ? (k.split("|").length === 3 && o.product && o.product !== "salt" ? k + "|" + o.product : k) : null; };
/* what a move on an imported order was, in words, for the refusal to take it back */
const TOUCH_WORD = (k) => ({ pay: "money", cash: "money", ledger: "money", verdict: "money", handover: "goods", claim: "a claim", say: "a message", rate: "a rating", rateask: "a rating" }[k]
  || (["restate", "lower", "window", "back", "winoffer", "winanswer", "offer", "price", "fix", "point", "writeoff", "method", "status"].includes(k) ? "terms (" + k + ")" : "a move (" + k + ")"));
/* S6 6.6: an account claim lives beside the orders, in its own table; Step 7: so does an account's thread, one a
   username; and a group order (the pool), one the site, whose u is empty */
const TABLE = (oid) => (isThreadId(oid) ? "thr" : isClaimId(oid) ? "acl" : isPoolId(oid) ? "pool" : "ord");

/* THE MOVES THAT TELL THE DESK, every customer's: an order or a basket placed, a change of theirs, a move of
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
  /* chat step 2b: that they have seen his lines is news to nobody at the Desk: their seen, on an order or on their thread, never nudges it */
  if (op === "customer" && a && a.action === "seen") return false;
  if (op === "tsay" && a && a.body && a.body.seen === true) return false;
  /* chat step 2c: nor an edit, a delete or a reaction of theirs, on an order or on their thread: the sockets tell, and his list redraws */
  if (op === "customer" && a && ["edit", "unsay", "react"].includes(a.action)) return false;
  if (op === "tsay" && a && a.body && (a.body.edit !== undefined || a.body.del !== undefined || a.body.react !== undefined)) return false;
  /* nor their Announcements switch, which is theirs and asks nothing of him */
  if (op === "tsay" && a && a.body && a.body.annOff !== undefined) return false;
  const u = (out.order && typeof out.order.u === "string" && out.order.u) || String((a && a.u) || "");
  return !TEST_USERS.includes(u);
}

/* THE COUNTER RINGS SALT ADMIN AT THE MOVE, so the ring does not wait for the
   Desk's pass (its marks, then /desk/owner-wake). The move that moves a banner mark rings Salt Admin from here, by
   the Desk's own rule (src/orders.js nudgeOrders): a placement is order, their act on last-theirs its word, a line said (a Place with a note is
   both, as the Desk rings both). With these guards:
   - THE KINDS ARE THIS MOVE'S OWN: the three marks before the write against after it, never the marks against what was rung, so a first move
     after a deploy rings only itself and an older failed ring is the Desk's to ring;
   - RUNG HOLDS ONLY WHAT A DEVICE TOOK, max-merged: a kind is written into `owner-rung` only when its wake reached a device, at the value this
     move wrote, never moving a mark backwards (a slow ring finishing after a later one);
   - PENDING WHILE IT RINGS: `last` answers `pending` from the write until the ring has ended, and the Desk then neither rings nor moves its own
     mark for a kind not yet rung; a ring past RING_STALE_MS counts as ended (an instance gone with it);
   - BOUNDED: every send still open at RING_MS is aborted (wakeOwner's deadline), so nothing lands after the ring has said what it reached;
   - ONLY THEN THE DESK: the nudge is sent after the ring, so the pass it starts reads what was rung.
   A failed ring writes nothing, and the Desk rings (an old Desk and a Salt Admin with no device the same). */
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

/* THE HOURLY DUMP, which the Desk asks for over its keyed binding, checks, seals to its public key and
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

/* THE PARITY READ'S FIXED LIST (OrderBook.parityAnswer). First what the Desk reads of every account at once (every
   order, every claim, every thread, every pool); then, for each account holding an order, a claim or a thread, in code order, what that
   account's page reads (its orders, claims and thread in one answer, its thread, its pools). Left out, and why: replacement and deskseen each
   answer one request id, which no list can name; last's marks are rows of meta, which the table hashes already hold, and its `pending` is
   whether this Worker's own ring is on its way, a moment, not a row; unlive closes sockets; dump and parity are the copy itself. One read of
   the list reads the clock: an account's pools leave out one closed POOL_SHOWN_DAYS before now, so a pool closed that long before the night,
   to within the seconds between the two objects' reads, would read as a difference; that window is taken as it is, and the night after is
   equal again. */
export const PARITY_KIND = "orderbook-parity";
export const PARITY_ALL = Object.freeze(["orders", "claims", "thread", "pools"]);
export const PARITY_EACH = Object.freeze(["mine", "thread", "pools"]);
export const parityReads = (accounts) => PARITY_ALL.map((op) => [op, {}]).concat(accounts.flatMap((u) => PARITY_EACH.map((op) => [op, { u }])));

/* One Object M2 (D4): THE BOOK'S OWN TABLES, BY NAME, each with the statement that makes it, in the order it is made. The one list: the
   constructor makes these and no other, and a Worker that holds this book in a database with tables of its own (the Desk's Book, M3) names
   them as its `tables`, so the dump never reads a table that is not an order table. The statements are kept as written, so a database made
   before reads the same in sqlite_master. A table added to the book is added here, and nowhere else. ev's AUTOINCREMENT keeps its count in
   SQLite's own sqlite_sequence, which the dump does not carry (M1) and which a database shared with another owner shares with its tables:
   a restore into such a database sets ev's row of it alone. */
export const ORDER_TABLE_SQL = {
  ev: "CREATE TABLE IF NOT EXISTS ev (seq INTEGER PRIMARY KEY AUTOINCREMENT, eid TEXT NOT NULL UNIQUE, u TEXT NOT NULL, oid TEXT NOT NULL, kind TEXT NOT NULL, at TEXT NOT NULL, body TEXT NOT NULL)",
  ord: "CREATE TABLE IF NOT EXISTS ord (u TEXT NOT NULL, oid TEXT NOT NULL, at TEXT NOT NULL, doc TEXT NOT NULL, PRIMARY KEY (u, oid))",
  meta: "CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)",
  acl: "CREATE TABLE IF NOT EXISTS acl (u TEXT NOT NULL, oid TEXT NOT NULL, at TEXT NOT NULL, doc TEXT NOT NULL, PRIMARY KEY (u, oid))",
  thr: "CREATE TABLE IF NOT EXISTS thr (u TEXT NOT NULL, oid TEXT NOT NULL, at TEXT NOT NULL, doc TEXT NOT NULL, PRIMARY KEY (u, oid))",
  pool: "CREATE TABLE IF NOT EXISTS pool (u TEXT NOT NULL, oid TEXT NOT NULL, at TEXT NOT NULL, doc TEXT NOT NULL, PRIMARY KEY (u, oid))",
  fixture_thread: "CREATE TABLE IF NOT EXISTS fixture_thread (u TEXT PRIMARY KEY, generation TEXT NOT NULL, doc TEXT NOT NULL, receipts TEXT NOT NULL)",
  fixture_account: "CREATE TABLE IF NOT EXISTS fixture_account (u TEXT PRIMARY KEY, generation TEXT NOT NULL, doc TEXT NOT NULL, receipts TEXT NOT NULL)"
};
export const ORDER_TABLES = Object.freeze(Object.keys(ORDER_TABLE_SQL));

/* One Object M2 (D3): THE TIES, the four things this book takes from the Worker it runs in (the header's last paragraph). A Worker that gives
   its own gives all four, each checked here, so no tie falls back to the Counter's by being left out:
   - ring(payload, { deadlineMs }): wakes Salt Admin's devices, answering (a promise of) wakeOwner's { ok, sent, failed };
   - nudge(): the call that tells the Desk which orders moved, a function of their ids answering (a promise of) a Response whose status
     is 202 when the Desk took it, or null where there is no Desk to tell; asked each time a nudge leaves, so a key or a binding set
     later is read then;
   - sockets: null for this object's own, or the place that holds them (the Desk's live-site, M3), which answers deliver(note), its
     promise held until it settles, and unlive({ u }), awaited before the sign-out is answered and answering an object, the sign-out's
     answer as its JSON (an answer of nothing throws there, which the Counter's caller reads as a sign-out that failed); where the
     sockets are elsewhere this object accepts none and sets no ping of its own;
   - tables: null for every table the database lists (the Counter's object, which holds nothing else), or a list of ORDER_TABLES.
   A tie that throws, or rejects, is a ring that reached nothing, a nudge not sent or a tell lost: never a move refused. Constructed with
   two arguments the book takes the Counter's ties; a third, even undefined, must be all four. */
export const TIES = Object.freeze(["ring", "nudge", "sockets", "tables"]);
export function counterTies(env) {
  const e = env || {};
  return {
    ring: (payload, opts) => wakeOwner(e, payload, opts),
    nudge: () => {
      const key = String(e.COUNTER_MAKER_KEY || "");
      if (!e.DESK_MAKER || key.length < 32) return null;
      return (ids) => e.DESK_MAKER.fetch(new Request("https://desk/_internal/maker/nudge", { method: "POST",
        headers: { "X-Counter-Maker-Key": key, "content-type": "application/json" }, body: JSON.stringify({ o: ids }) }));
    },
    sockets: null,
    tables: null
  };
}
export function tiesOf(ties) {
  if (!ties || typeof ties !== "object") throw new Error("the order book's ties are an object");
  for (const k of TIES) if (!Object.hasOwn(ties, k)) throw new Error("the order book is given no " + k + " tie");
  if (typeof ties.ring !== "function" || typeof ties.nudge !== "function") throw new Error("the ring and the nudge are functions");
  if (ties.sockets !== null && (!ties.sockets || typeof ties.sockets.deliver !== "function" || typeof ties.sockets.unlive !== "function"))
    throw new Error("the sockets are null or answer deliver and unlive");
  if (ties.tables !== null && (!Array.isArray(ties.tables) || !ties.tables.length || !ties.tables.every((t) => ORDER_TABLES.includes(t))))
    throw new Error("the tables are null or a list of the order book's own");
  return ties;
}

export class OrderBook {
  constructor(state, env, ties) {
    this.state = state;
    this.env = env;
    /* The runtime constructs a Durable Object with two arguments, (state, env), as it does the Counter's today; were it ever to pass a
       third, every order book request would throw here, which no construction in the suite can show */
    this.ties = arguments.length < 3 ? counterTies(env) : tiesOf(ties);
    const sql = state.storage.sql;
    for (const name of ORDER_TABLES) sql.exec(ORDER_TABLE_SQL[name]);
    /* One Object M2, second version: the move-in's three marks go, and nothing else.
       M1b's drop of the empty behind table is gone with it: every database passed it, and it would reach any table of that name in a
       database this book shares (the Book's, M3) */
    sql.exec("DELETE FROM meta WHERE k GLOB 'movein:*'");
    /* the page's ping is answered by the platform without waking this object; Node has neither name, so each is looked for first */
    if (!this.ties.sockets && typeof state.setWebSocketAutoResponse === "function" && typeof WebSocketRequestResponsePair === "function")
      state.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async fetch(request) {
    const url = new URL(request.url), op = url.pathname.slice(1);
    /* a socket is taken before the body is read: it holds no move and waits on none */
    if (op === "live") return this.live(request, url);
    /* the parity read the Desk compares each night, taken before the body is read as the dump is: it reads, and wakes nothing */
    if (op === "parity") return this.parityAnswer();
    /* the dump the Desk files sealed each hour, taken before the body is read: it reads, and wakes nothing */
    if (op === "dump") return this.dumpAnswer();
    let a = null;
    try { a = await request.json(); } catch (e) { a = null; }
    const args = a && typeof a === "object" ? a : {}, before = this.ringMarks();
    /* One Object M2: a sign-out where the sockets are another instance's is theirs to answer, awaited (run answers only what is here) */
    if (op === "unlive" && this.ties.sockets) return Response.json(await this.ties.sockets.unlive(args));
    const out = this.run(op, args);
    this.tell(op, args, out);
    const u = (out && out.order && typeof out.order.u === "string" && out.order.u) || String(args.u || "");
    const kinds = out && out.ok && !out.again && !out.none && !TEST_USERS.includes(u) ? ringKinds(before, this.ringMarks()) : [];
    const nudge = nudgesDesk(op, args, out);
    const oid = out && out.order && typeof out.order.id === "string" && TABLE(out.order.id) === "ord" ? out.order.id : "";
    if (kinds.length) this.ringThen(kinds, oid, nudge, out.order);
    else if (nudge) this.nudgeDesk(oid);
    return Response.json(out);
  }
  /* ---- the live sockets (Speed Wave 2 L2) ---- */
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
    if (this.ties.sockets || typeof this.state.acceptWebSocket !== "function" || typeof WebSocketPair !== "function") return new Response("No sockets here.", { status: 501 });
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
    /* AA10-KUL idea 4: a customer's page that opens while he is here is told so at once, after its hello, with how long his last word still
       stands (ms), so it keeps the word no longer than the book would */
    if (as === "c") { const left = this.hereLeft(born); if (left > 0) server.send(JSON.stringify({ k: "here", on: true, ms: left })); }
    return this.upgraded(client, as === "c");
  }
  /* A SOCKET ONLY ASKS. The ping is answered by the platform; the one other message taken is a typing note (chat step 5), relayed and
     never kept, and one sooner than TYPING_MS after the last is dropped (a page sends one every three seconds, and a stalled network
     can bring two together: dropping it costs no more than a ping, so it is never a strike); and from his socket alone, his here note (AA10-KUL
     idea 4), relayed as a kind and kept only on his socket's attachment; any other message is a strike, and the third closes the socket.
     Nothing here reaches run or append, and nothing is read from KV. */
  webSocketMessage(ws, message) {
    if (message === "ping") { try { ws.send("pong"); } catch (e) { /* closing */ } return; }
    const att = this.att(ws);
    if (!att) { this.shut(ws, 1008, "unknown socket"); return; }
    const note = typingOf(att, message), now = Date.now();
    if (note) {
      if (now - (att.typed || 0) < TYPING_MS) return;
      if (att.r === "c" && att.exp <= now) { this.shut(ws, 1008, "session ended"); return; }
      att.typed = now;
      try { ws.serializeAttachment(att); } catch (e) { /* closing */ }
      this.typing(att, note, now);
      return;
    }
    /* AA10-KUL idea 4: his here note, its moment on his socket's attachment, then every customer's socket told */
    const here = hereOf(att, message);
    if (here) {
      if (here.on && now - (att.here || 0) < HERE_GAP_MS) return;
      att.here = here.on ? now : 0;
      try { ws.serializeAttachment(att); } catch (e) { /* closing */ }
      this.hereTell(now);
      return;
    }
    att.strikes = (att.strikes || 0) + 1;
    if (att.strikes >= LIVE_STRIKES) { this.shut(ws, 1008, "this socket only listens"); return; }
    try { ws.serializeAttachment(att); } catch (e) { /* closing */ }
  }
  /* chat step 5: a typing note relayed, kinds and ids only. A customer's goes to the owner's sockets naming the account its own socket was
     opened for, never one the note names; the owner's goes to that account's sockets, each past its session's life closed instead. The
     sockets are this object's own: once a customer's socket lives elsewhere (One Object M4), the note crosses as the book's notes do. */
  typing(att, note, now) {
    try {
      if (att.r === "c") {
        const out = JSON.stringify({ k: "typing", u: att.u, c: note.c });
        for (const ws of this.socks("owner")) { try { ws.send(out); } catch (e) { /* a socket closing */ } }
        return;
      }
      const out = JSON.stringify({ k: "typing", c: note.c });
      for (const ws of this.socks("c")) {
        const a = this.att(ws);
        if (!a || a.u !== note.u) continue;
        if (a.exp <= now) { this.shut(ws, 1008, "session ended"); continue; }
        try { ws.send(out); } catch (e) { /* a socket closing */ }
      }
    } catch (e) { console.log("orderbook: a typing note failed: " + String((e && e.message) || e)); }
  }
  /* AA10-KUL idea 4: how long his word that he is here still stands, by his sockets' attachments (one closing left out), 0 when it does not;
     whether he is here; and every customer's socket told, kinds only, each past its session's life closed instead. Every signed-in customer's
     socket hears it, their messages open or not: it says on or off and nothing else, and only while his switch is on, since his page sends no
     on with it off and says off as it goes off (the book does not read the switch itself) */
  hereLeft(now, gone) {
    let left = 0;
    for (const ws of this.socks("owner")) {
      if (ws === gone) continue;
      const a = this.att(ws);
      if (a && a.r === "owner" && a.here > 0) left = Math.max(left, HERE_MS - (now - a.here));
    }
    return left > 0 ? left : 0;
  }
  hereNow(now, gone) { return this.hereLeft(now, gone) > 0; }
  hereTell(now, gone) {
    try {
      const out = JSON.stringify({ k: "here", on: this.hereNow(now, gone) });
      for (const ws of this.socks("c")) {
        const a = this.att(ws);
        if (!a) continue;
        if (a.exp <= now) { this.shut(ws, 1008, "session ended"); continue; }   /* past its session: closed, never told */
        try { ws.send(out); } catch (e) { /* a socket closing */ }
      }
    } catch (e) { console.log("orderbook: a here note failed: " + String((e && e.message) || e)); }
  }
  /* a socket of his that closes while it said he was here takes its word with it */
  webSocketClose(ws, code) { const a = this.att(ws); this.shut(ws, code && code !== 1005 && code !== 1006 ? code : 1000, "closed"); this.hereGone(ws, a); }
  webSocketError(ws) { const a = this.att(ws); this.shut(ws, 1011, "error"); this.hereGone(ws, a); }
  hereGone(ws, a) { const now = Date.now(); if (a && a.r === "owner" && a.here > 0 && now - a.here < HERE_MS) this.hereTell(now, ws); }
  /* what a committed move tells, KINDS AND IDS ONLY (amendment A5: by the answer's own account where it carries one, else the request's).
     Sent in the request that wrote it, after the transaction, one try a socket. A retry (`again`) and a move that changed nothing (`none`)
     tell nothing; a socket past its session's life is closed here instead of sent to. One Object M2: the note is worked out here and
     delivered where the sockets are, this object's own unless its ties name another place (the Desk's live-site, M3). */
  tell(op, a, out) {
    try {
      const note = this.noteOf(op, a, out);
      if (!note) return;
      if (!this.ties.sockets) { this.deliver(note); return; }
      /* the sockets elsewhere: their answer, a promise where it travels, is held until it settles, and a failure is logged, never thrown */
      const r = this.ties.sockets.deliver(note);
      if (r && typeof r.then === "function") {
        const job = Promise.resolve(r).catch((e) => console.log("orderbook: a tell failed: " + String((e && e.message) || e)));
        if (typeof this.state.waitUntil === "function") this.state.waitUntil(job);
      }
    } catch (e) { console.log("orderbook: a tell failed: " + String((e && e.message) || e)); }
  }
  /* the note: the kind, the id, the account, whether every customer is told (a pool) and a pool joined; undefined when nothing is told */
  noteOf(op, a, out) {
    if (!out || !out.ok || out.again || out.none) return;
    const idOf = (o) => (o && typeof o.id === "string" ? o.id : undefined), accountOf = (o) => (o && typeof o.u === "string" && o.u ? o.u : String(a.u || ""));
    let k, id, u = "", all = false, pool = null;
    if (op === "place" || op === "replace" || op === "customer" || op === "desk" || op === "rateask") { if (!out.order) return; k = "order"; id = idOf(out.order); u = accountOf(out.order); }
    else if (op === "pjoin") { k = "order"; id = idOf(out.order); u = accountOf(out.order); pool = idOf(out.pool); }
    else if (op === "aclaim" || op === "adesk") { if (!out.order) return; k = "claim"; id = idOf(out.order); u = accountOf(out.order); }
    else if (op === "tsay" || op === "tdesk") { k = "thread"; u = String(a.u || ""); }
    /* the Desk's word that a row was drafted, to the owner's sockets alone (u empty, so no customer's matches) */
    else if (op === "otell") { if (!out.otell) return; k = out.otell; }
    else if (op === "popen" || op === "pclose") { if (!out.order) return; k = "pool"; id = idOf(out.order); all = true; }
    else if (op === "fixture-account") {
      if (!["customer", "desk", "order", "replace", "deskorder", "pjoin", "place"].includes(a.actor)) return;
      k = a.actor === "customer" || a.actor === "desk" ? "claim" : "order"; u = String(a.u || "");
    }
    else if (op === "fixture-thread") { if (a.actor !== "customer" && a.actor !== "desk") return; k = "thread"; u = String(a.u || ""); }
    else return;
    return { k, id, u, all, pool };
  }
  /* the note delivered to this object's own sockets: by the live-site instance too, once the Desk holds the orders (M3) */
  deliver(note) {
    try {
      const { k, id, u, all, pool } = note;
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
  /* one kind's ring through the tie, started at once as wakeOwner always was; a throw or a rejection is a ring that reached nothing */
  ringOne(payload) {
    try { return Promise.resolve(this.ties.ring(payload, { deadlineMs: RING_MS })).catch(() => null); } catch (e) { return Promise.resolve(null); }
  }
  ringThen(kinds, o, nudge, order) {
    this.ringing = (this.ringing || 0) + 1; this.ringingAt = Date.now();
    const job = (async () => {
      const t0 = Date.now();
      try {
        const res = await Promise.all(kinds.map((r) => this.ringOne(o ? onSheet({ k: r.k, o }, order) : { k: r.k })));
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
  /* A CUSTOMER'S MOVE TELLS THE DESK AT ONCE, and the Desk runs the order pass its minute runs.
     One POST over the bridge, its key and the ids of the orders moved (below): no figure, name or word. Never awaited by the tap. While one is on its
     way another only marks, and one more is sent when it ends, so a burst is two calls. A refusal, a 404 from a Desk that has not shipped the
     route, or any failure is let go: the minute's pass is the net. A call older than NUDGE_STALE_MS blocks nothing. */
  /* AND IT NAMES THE ORDERS MOVED, ids alone ({o: [...]}, at most NUDGE_IDS_MAX a call, the rest in the
     next), gathered while a call is on its way, so the Desk's pass reconciles those orders and not every order waiting; a move that names no
     order (a line on the thread, a claim on the account) sends {o: []}, a pass with nothing to reconcile. Still never a figure, name or word. */
  nudgeDesk(id) {
    let send = null;
    try { send = this.ties.nudge(); } catch (e) { send = null; }
    if (!send) return null;
    if (!this.nudgeIds) this.nudgeIds = new Set();
    if (typeof id === "string" && NUDGE_ID_RE.test(id)) this.nudgeIds.add(id);
    if (this.nudging && Date.now() - this.nudgingAt > NUDGE_STALE_MS) this.nudging = null;
    if (this.nudging) { this.nudgeAgain = true; return this.nudging; }
    const job = (async () => {
      try {
        const ids = [...this.nudgeIds].slice(0, NUDGE_IDS_MAX);
        for (const x of ids) this.nudgeIds.delete(x);
        this.nudgeAgain = this.nudgeIds.size > 0;
        const r = await send(ids);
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

  /* every answer is { ok, ... } or { ok: false, error, status }, and nothing here awaits */
  run(op, a) {
    const at = new Date().toISOString();
    if (op === "unlive") return this.ties.sockets ? { ok: false, error: "the sockets are another instance's: a sign-out is asked through fetch", status: 500 } : this.unlive(a);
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
            /* a test account's Place, an ask or not, by decidePlace's own rules, into this fixture alone. ONE COUNT (the test surface): every open order the fixture holds, as the page counts them, so an account seeded at the
               limit is refused here as its page refuses it; 0000-0002 is the one with room */
            const open = doc.orders.filter((o) => OPEN_STATES.includes(o.status));
            const decision = decidePlace(a.u, a.body, open, at, a.digest, a.by === "desk" ? "desk" : "customer", null,
              { steps: a.steps || null, hours: a.hours || null, claimWaiting: doc.claims.some((c) => c.state === "waiting"), mine: doc.orders, off: a.off || null });
            if (decision.error) return no(decision, decision.status || 400);
            order = applyEvent(null, decision.ev).order;
            order.id = order.id.slice(0, 15) + "ex" + crypto.randomUUID().replace(/-/g, "").slice(0, 6);
            doc.orders.push(order);
          } else if (a.actor === "order" || a.actor === "replace") {
            const previous = doc.orders.find((o) => o.id === a.id);
            if (!previous) return { ok: false, error: "No such acceptance order.", status: 404 };
            const decision = a.actor === "replace" ? decideReplace(previous, a.body, doc.orders, at, a.digest, { off: a.off || null })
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
            /* a move of several events (handed over and paid) folds each in turn, as the book's desk move writes them */
            order = decision.none ? previous : (decision.evs || [decision.ev]).reduce((o, ev) => applyEvent(o, ev).order, previous);
            doc.orders[doc.orders.findIndex((o) => o.id === a.id)] = order;
          } else if (a.actor === "pjoin") {
            /* a join on an example pool: the book's own decidePoolJoin, the order and the join written together into this fixture */
            const pool = doc.pools.find((p) => p.id === a.id);
            const decision = decidePoolJoin(a.u, pool, a.body, doc.orders, at, a.digest, "customer", { off: a.off || null });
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
    /* THE TEST SURFACE'S RESET: a test account's two fixture rows dropped, so the next read seeds them
       afresh from the published fixture, revision 0 and no receipts; nothing is sealed again. A request id from before a Reset finds no
       receipt and replays as a new move. `empty` starts the fresh account with no orders, claims, sales or pools, under the publication
       it names, and is the fresh account's alone. It never stirs the real book: no event, no mark. */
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
    if (op === "orders") return { ok: true, orders: a.u ? this.ordersOf(String(a.u)) : this.all() };
    /* one customer's orders, claims and thread in ONE answer, what GET /orders hands their page every ten
       seconds; it read them as three round trips to this object. Each list is the one its own op answers, byte for byte */
    if (op === "mine") {
      const u = String(a.u || "");
      return { ok: true, orders: this.ordersOf(u), claims: this.claimsOf(u), thread: this.order(u, THREAD_ID) };
    }
    /* the hours that hold as many deliveries as may go out, and nothing of whose they are */
    if (op === "slots") return { ok: true, full: slotsFull(slotLoad(this.all(), Date.parse(at), START), START) };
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
      const d = decideAccountClaim(u, a.body, waiting, at, a.down);
      if (d.error) return no(d, d.status || 400);
      return this.append(eid, u, d.ev.claim.id, d.ev, null);
    }
    /* his Received or Not found on one, as one event (S6 11.14) */
    if (op === "adesk") {
      const u = String(a.u || ""), id = String(a.id || "");
      const claim = isClaimId(id) ? this.order(u, id) : null;
      const d = decideClaimDesk(claim, a.body, at);
      if (d.error) return { ok: false, error: d.error, status: d.status || 400 };
      if (a.admin) d.ev.admin = a.admin;   /* idea 6a: the admin code that acted, on the event alone (stmt/orders.js actedBy) */
      return this.append(null, u, id, d.ev, claim);
    }
    /* Step 7: THE ACCOUNT'S THREAD. One customer's (null for none yet), or every one newest first for the desk; a line of
       theirs under its device-minted id, so a retry lands once; his line or his No reply needed */
    if (op === "thread") {
      if (a.u) return { ok: true, thread: this.order(String(a.u), THREAD_ID) };
      return { ok: true, threads: this.state.storage.sql.exec("SELECT doc FROM thr ORDER BY at DESC, u, oid").toArray().map((r) => JSON.parse(r.doc)) };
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
        /* chat step 2b: a seen already marked records nothing, so a second device or a redraw adds no row (Fable's review L3) */
        if (request && !(a.body && a.body.seen === true)) this.state.storage.sql.exec("INSERT INTO ev (eid,u,oid,kind,at,body) VALUES (?,?,?,?,?,?)",
          eid, u, THREAD_ID, "tnoop", at, JSON.stringify({ kind: "tnoop", at, request }));
        return { ok: true, order: thread, none: true };
      }
      if (request) d.ev.request = request;
      if (op === "tdesk" && a.admin) d.ev.admin = a.admin;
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
      const d = decidePoolJoin(u, pool, a.body, this.ordersOf(u), at, a.digest, "customer", { off: a.off || null });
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
      /* and what this book rang Salt Admin for, and whether a ring is on its way (the ring, above the class) */
      out.rung = this.rung();
      if (this.ringPending()) out.pending = true;
      return out;
    }
    if (op === "place") {
      const u = String(a.u || ""), eid = a.rid ? "c:" + u + ":place:" + a.rid : null;
      const seen = eid ? this.event(eid) : null;
      if (seen) return { ok: true, order: this.order(seen.u, seen.oid), again: true };
      /* the grid's steps the record carries, and whether a payment they say they sent waits on him, on an order
         or against the account, which Negotiate reads; both read here, in the one step nobody comes between */
      const mine = this.ordersOf(u), overdue = mine.some((o) => isAdvance(o) && graceOver(o, at)), claimWaiting = mine.some(claimWaits)
        || this.state.storage.sql.exec("SELECT doc FROM acl WHERE u = ?", u).toArray().some((r) => JSON.parse(r.doc).state === "waiting");
      const d = decidePlace(u, a.body, mine.filter((o) => OPEN_STATES.includes(o.status)), at, a.digest, a.by === "desk" ? "desk" : "customer", null, { steps: a.steps || null, claimWaiting, overdue, hours: a.hours || null, mine, lights: a.lights || null, off: a.off || null,
        load: this.loadFor(a.body, at, (o) => o.u === u && !!o.sheet && o.sheet === a.body.sheet) });
      if (d.error) return no(d, 400);
      return this.append(eid, u, d.ev.order.id, d.ev, null);
    }
    if (op === "replace") {
      const u = String(a.u || ""), id = String(a.id || "");
      const eid = a.rid ? "c:" + u + ":" + id + ":replace:" + a.rid : null;
      const seen = eid ? this.event(eid) : null;
      if (seen) return { ok: true, order: this.order(u, seen.oid), again: true };
      const order = this.order(u, id);
      const d = decideReplace(order, a.body, this.ordersOf(u), at, a.digest, { steps: a.steps || null, hours: a.hours || null, lights: a.lights || null, off: a.off || null,
        load: this.loadFor(a.body, at, (o) => o.u === u && (o.id === id || !!order && !!order.sheet && o.sheet === order.sheet)) });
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
      const d = decideCustomer(order, a.action, a.body, this.ordersOf(u), at, a.down);
      if (d.error) return no(d, d.status || 400);
      /* chat step 2b: a move that changes nothing (a seen already marked) appends nothing; tell and the ring pass over none */
      if (d.none) return { ok: true, order, none: true };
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
      /* a move of several events lands whole in one transaction, the request id on its first, and
         says the newest wake of them (the cash's: complete), so the customer hears one thing */
      if (d.evs) {
        let out = null, wake = null;
        this.state.storage.transactionSync(() => {
          d.evs.forEach((ev, i) => {
            if (i === 0 && rd) ev.request = request;
            if (a.admin) ev.admin = a.admin;
            out = this.append(i === 0 ? rd : null, u, id, ev, out ? out.order : order, true);
            if (out.wake) wake = out.wake;
          });
        });
        return Object.assign(out, { wake });
      }
      if (rd) d.ev.request = request;
      if (a.admin) d.ev.admin = a.admin;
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
    /* AN OLDER SALE'S ORDER, BORN TOLD. One event an order under `import-<id>`, so a retry lands
       once; it moves no mark, wakes nobody and rings nothing (marksOf and wakes read nothing from it). Each order is refused with its reason
       and the batch goes on. */
    if (op === "import") {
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
      out = { ok: true, order: r.order, wake: wakes(ev, r.order, r.done) };   /* the wake and its S12 kind, or null */
      /* chat step 3: a photo line deleted names its photo back, where no line left in the conversation names it, so the Worker deletes the picture */
      /* chat step 5: an album line deleted names back each of its photos no line left names; a photo is named by a line's own or an album's */
      if (ev.kind === "saycut" || ev.kind === "tcut") {
        const left = (r.order && r.order.msgs) || [], named = (id) => left.some((m) => m && (m.pic === id || (Array.isArray(m.pics) && m.pics.includes(id))));
        if (typeof ev.pic === "string" && !named(ev.pic)) out.unpic = ev.pic;
        const gone = Array.isArray(ev.pics) ? ev.pics.filter((id) => typeof id === "string" && !named(id)) : [];
        if (gone.length) out.unpics = gone;
      }
    };
    if (withinTransaction) write();
    else this.state.storage.transactionSync(write);
    return out;
  }

  event(eid) { return this.state.storage.sql.exec("SELECT u, oid, body FROM ev WHERE eid = ?", eid).toArray()[0] || null; }
  doc(u, oid) { const r = this.state.storage.sql.exec("SELECT doc FROM " + TABLE(oid) + " WHERE u = ? AND oid = ?", u, oid).toArray()[0]; return r ? r.doc : null; }
  order(u, oid) { const d = this.doc(u, oid); return d == null ? null : JSON.parse(d); }
  /* EVERY LIST IS IN ONE ORDER, WHEREVER ITS ROWS ARE. Newest first, and a tie in `at` (imported sales of one day
     share theirs) broken by the key, the account and then the id. Before, a tie in a whole-table list came out in the order its rows were last
     written, which a copy of the rows (the restore into the Book, written in key order) does not keep, so the same rows answered in two orders.
     One account's list already came out in its key's order; it says so here. */
  ordersOf(u) { return this.state.storage.sql.exec("SELECT doc FROM ord WHERE u = ? ORDER BY at DESC, oid", u).toArray().map((r) => JSON.parse(r.doc)); }
  /* S6 6.6: the account claims, one customer's or all, newest first */
  claimsOf(u) { return this.state.storage.sql.exec("SELECT doc FROM acl WHERE u = ? ORDER BY at DESC, oid", u).toArray().map((r) => JSON.parse(r.doc)); }
  allClaims() { return this.state.storage.sql.exec("SELECT doc FROM acl ORDER BY at DESC, u, oid").toArray().map((r) => JSON.parse(r.doc)); }
  /* the pools, each with its units in read live, and with a customer named only what they may see, carrying their own join */
  pools(u) {
    const list = this.state.storage.sql.exec("SELECT doc FROM pool ORDER BY at DESC, u, oid").toArray().map((r) => JSON.parse(r.doc));
    const since = Date.now() - POOL_SHOWN_DAYS * 86400000;
    for (const p of list) {
      p.unitsIn = poolUnits(p, (uu, oid) => this.order(uu, oid));
      if (u) { const j = p.joins.find((x) => x.u === u && joinLive(this.order(x.u, x.oid))); p.mine = j ? j.oid : null; }
    }
    return u ? list.filter((p) => p.state === "open" || (p.mine && Date.parse(p.closedAt || p.at) >= since)) : list;
  }
  /* the deliveries of each hour as they stand, `own` left out; counted only for a Place that names an hour */
  loadFor(body, at, own) { return body && body.slot ? slotLoad(this.all().filter((o) => !own(o)), Date.parse(at), START) : null; }
  all() { return this.state.storage.sql.exec("SELECT doc FROM ord ORDER BY at DESC, u, oid").toArray().map((r) => JSON.parse(r.doc)); }
  /* THE PARITY READ. Each night the Desk restores this object's dump into the Book and
     asks this object and its copy there the same fixed list of reads (PARITY_ALL, PARITY_EACH, parityReads), comparing answer for answer. It
     takes no arguments, so both sides read the one list from the rows they hold. In ONE SYNCHRONOUS PASS, as the dump: each order table hashed
     as the Desk hashes a dump's table (SHA-256 over [name, sql, cols, rows] as JSON, orderTableHashes in engine/backup-open.mjs), then every read
     answered by run(), the very function a request reaches, as the text that request would be answered with; only the hashing waits, after. So
     the table hashes name the rows the answers were read from: equal to the dump's, the reads were of the rows copied; else this object moved
     since the dump and the Desk copies the night again. It reads only (no alarm, mark, tell, ring or log), and answers digests, sizes and
     counts, never a row, a name or an account. */
  async parityAnswer() {
    let read;
    try {
      const sql = this.state.storage.sql, at = new Date().toISOString();
      const made = new Map(sql.exec("SELECT name, sql FROM sqlite_master WHERE type = 'table'").toArray().map((t) => [t.name, t.sql]));
      const tables = ORDER_TABLES.map((name) => {
        if (!made.has(name)) throw new Error("the order table " + name + " is missing");
        const t = dumpTable(sql, { name, sql: made.get(name) });
        return { name, rows: t.rows.length, text: JSON.stringify([t.name, t.sql, t.cols, t.rows]) };
      });
      const accounts = sql.exec("SELECT u FROM ord UNION SELECT u FROM acl UNION SELECT u FROM thr ORDER BY u").toArray().map((r) => String(r.u));
      read = { at, accounts: accounts.length, tables, reads: parityReads(accounts).map(([op, a]) => ({ op, text: JSON.stringify(this.run(op, a)) })) };
    } catch (e) {
      /* in fixed words: a fault's own message may quote the row it met (a JSON error does), and this answer is kept in the Desk's KV */
      const m = String((e && e.message) || e);
      return Response.json({ ok: false, error: /^the order table [a-z_]+ is missing$/.test(m) ? m : "the order tables could not be read" }, { status: 500 });
    }
    const enc = new TextEncoder();
    const hex = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s))), (b) => b.toString(16).padStart(2, "0")).join("");
    const tables = {}, reads = [];
    for (const t of read.tables) tables[t.name] = { rows: t.rows, h: await hex(t.text) };
    for (const r of read.reads) reads.push({ op: r.op, n: enc.encode(r.text).length, h: await hex(r.text) });
    return Response.json({ ok: true, v: 1, kind: PARITY_KIND, at: read.at, accounts: read.accounts, tables, reads });
  }
  /* M1: THE DUMP, IN ONE SYNCHRONOUS PASS: no await from the first read to the answer, so no request comes between two reads and the dump
     is one moment, as a move is one step. It reads only: no alarm, no mark, no tell, no log. It takes no arguments, so nothing in a request
     chooses a table, a row or an account. `frozen` is false, always, since nothing moves in (M1b): kept so the Desk's check and the exports
     filed before read as they did, until M6 re-points the export. */
  dumpAnswer() {
    try {
      const sql = this.state.storage.sql, at = new Date().toISOString();
      const list = sql.exec("SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT GLOB 'sqlite_*' AND name NOT GLOB '_cf_*' AND name NOT GLOB '__cf_*' ORDER BY name").toArray();
      const only = this.ties.tables, tables = list.filter((t) => !only || only.includes(t.name)).map((t) => dumpTable(sql, t));
      const schema = sql.exec("SELECT type, name, tbl_name AS tbl, sql FROM sqlite_master WHERE type IN ('index', 'trigger', 'view') AND sql IS NOT NULL AND name NOT GLOB 'sqlite_*' AND tbl_name NOT GLOB '_cf_*' AND tbl_name NOT GLOB '__cf_*' ORDER BY type, name").toArray()
        .filter((s) => !only || only.includes(s.tbl)).map((s) => ({ type: s.type, name: s.name, table: s.tbl, sql: s.sql }));
      return Response.json({ ok: true, v: 1, kind: DUMP_KIND, at, frozen: false, tables, schema });
    } catch (e) {
      return Response.json({ ok: false, error: String((e && e.message) || e).slice(0, 200) }, { status: 500 });
    }
  }
  meta(k) { const r = this.state.storage.sql.exec("SELECT v FROM meta WHERE k = ?", k).toArray()[0]; return r ? r.v : null; }
  setMeta(k, v) { this.state.storage.sql.exec("INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)", k, String(v)); }
}
