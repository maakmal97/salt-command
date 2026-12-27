/* src/book.js: THE BOOK, A SHADOW DURABLE OBJECT BESIDE GIT (S2a of the Book plan).
 *
 * WHAT IT IS. A copy of the folded book, loaded at each fold. Git (ledger/book.json) stays the source. Since S3 the desk's readers may READ it
 * instead of the D1 mirror: the one-row flag in D1 (migrations/0018, shipped at 'd1') says whether they do, and a Book that trails the mirror is never
 * read (src/book-read.js, docs/DESK.md "The Book: read"). The fold, the drafter's writes and the Counter still never ask it a question. Its way back is the
 * flag, one statement and no deploy; the class itself goes with a new migration tag that deletes it (wrangler.jsonc), nothing else.
 *
 * NO RULE LIVES HERE. The load books the folded rows verbatim; the fold (tools/fold.mjs over engine/apply.mjs) already
 * applied every rule to them, so a second copy of a rule would be the thing that drifts (CLAUDE.md rule 1). Since S4a
 * a TAP can book an ENTRY here, beside the base, and it does so by calling the engine's own planBatch and applyEntry (bookEntry
 * below), never a rule of its own: the entries sit in the `booked` table, the base stays git's book as of the latest load, and
 * the view (base plus the open entries replayed in booked order, their minted rids forced) is what `/read` answers while any is open.
 * Nothing calls `tap` until S4d. A load closes the entries the fold took (docs/DESK.md, "The Book: tap").
 *
 * WHAT IT HOLDS, in its own SQLite:
 *   rows    each row of every array in the book (sales, purchases, COUNTS, loans, roster ...), under the collection and a
 *           key: the row's rid where it has one, else its own content hash. `booked_at` is the moment THE LOAD first booked
 *           the row and is never moved; `revised_at` the moment a rid row's content last changed; `gone_at` the moment a
 *           load no longer carried it (a row is kept, not deleted, so a row that returns keeps its booked_at).
 *   state   every other key of the book (STATED_STOCK, PROD_OPENING, NOTES, PRICING ...), one JSON document each, with the
 *           same stamps. PRICING is not in book.json (it is derived from it, ledger/ledger.json), so the load carries it.
 *   loads   one line a load: when, what changed, and the digest of what it carried.
 *
 * WHAT A LOAD ANSWERS (S2b). Counts and digests, never a row or a value: the CI service token reaches the route and
 * the Actions log is public. `added` counts rows AND documents booked, which is why S2a's first load said "433 rows, 450 booked"
 * (433 rows and 17 documents); `docs` is the live document count beside `rows`. `readback` is the PARITY half: read back out of
 * this object's own SQLite after the load commits, per collection the live rows' count and a digest over each row's sha256
 * RECOMPUTED FROM ITS STORED doc (never the stored h, so a row the store mangled shows), and per document the digest of its stored
 * doc. tools/book-load.mjs computes the same from git's files by its own hand and names any collection or document that differs.
 *
 * A LOAD IS IDEMPOTENT. It is one synchronous transaction that books what the object does not hold, revises what changed
 * and marks what is gone, so the same book loaded twice, or a retried or replayed fold, changes nothing the second time:
 * the counts say 0, no stamp moves. The hashes are taken BEFORE the transaction (crypto.subtle is async, and nothing may be
 * awaited inside it). The chain runs one at a time (its concurrency group), so loads arrive in order.
 *
 * RECOVERY (S2c). The platform keeps 30 days of this object's history and restores it to a bookmark: arm the
 * bookmark, abort, and the next start opens the storage as it stood there. That is proved on a SECOND object of this class,
 * PITR_NAME, never on the live Book: the `pitr` verbs answer only on the object whose id IS the test name's (an allowlist, so the
 * live Book and any third name are refused), and the Worker's route names the test object and nothing else (tools/book-pitr.mjs
 * loads the book at an earlier fold, then the tip, restores to the first and back to the second, each read back against git by
 * book-load's own hand). The live Book is only READ for it: `/window` says whether its first load is still in the platform's
 * reach, and each load answers its exact bookmark, which the fold's log keeps, so a restore by hand lands on a fold and not near
 * one. Restoring the live Book has no route: docs/DESK.md, "The Book: recovery", is the hand step, his yes first.
 *
 * THE DESK'S LIVE OBJECT (Speed Wave 2 L1). The object named LIVE_NAME is this same class holding no book: it accepts the
 * Desk page's WebSocket (hibernating, tag "desk", at most 16, the oldest closed) and tells every one the KIND of thing that moved:
 * "orders", "drafts", or "rev" when the build the Worker serves is not the build it last told of. Nothing else crosses: no id, no
 * row, no figure. On that object /load, /pitr and /window answer 404, and on every other name /live, /tell and /rev do; a socket
 * message only asks (the ping is answered, a third other message closes it) and never reaches a load or a recovery verb.
 *
 * A PLAIN CLASS WITH fetch(), like stmt/orderbook.js: nothing here imports from stmt/ and the suite drives it over node:sqlite.
 */
import { planBatch, applyEntry, applyRename, movesOf } from "../engine/apply.mjs";
import POSITION_ENGINE from "../engine/position.mjs";   /* CONTACT_KINDS, the one list of the contact log's edit kinds */
import { isPinned } from "../engine/pinned.mjs";
import { nextRid } from "../engine/rid.mjs";
import { sortBook } from "../engine/sort.mjs";
import { engineFrom, comparing, holding, twice } from "../engine/wasm.mjs";
import PRICING_RULES from "../engine/rules.mjs";
/* the order book's GENERATED copy (tools/ordersync.mjs; never edited here) and the hash the hourly backup seals */
import { OrderBook, ORDER_TABLES, ORDER_TABLE_SQL, DUMP_KIND } from "./ob/orderbook.js";
import { orderTableHashes } from "./backup.js";
import { deskHeaders } from "../stmt/wire.js";
export const BOOK_NAME = "book";
export const PITR_NAME = "book-pitr-test";
/* a THIRD object of this class holds the Desk's live sockets and nothing else (see the header's last paragraph) */
export const LIVE_NAME = "live";
export const LIVE_MAX = 16, LIVE_STRIKES = 3, LIVE_KINDS = ["orders", "drafts"];
/* One Object M3 (docs/plan-one-object.html D5): a FOURTH object of this class holds the customers' sockets, told after each order write; no customer's
   connection lands on the object that holds the ledger */
export const LIVE_SITE_NAME = "live-site";
/* the six tables schema() makes in every object of this class (live_rev is the live object's own, made by /rev); the suite holds this list to what
   schema() makes, and the constructor refuses to start where an order table would take one of these names (M3: the orders share the book's database) */
export const BOOK_TABLES = Object.freeze(["rows", "state", "snap", "booked", "outbox", "loads"]);
/* and every other name the class makes in a database, which an order table may not take either: schema()'s index, and the live object's table */
export const BOOK_OTHER_NAMES = Object.freeze(["booked_draft", "live_rev"]);
/* the largest order store a restore takes: the order data is hundreds of orders (D6), so this is a bound, not a size */
export const MAX_RESTORE_BYTES = 16 * 1024 * 1024;
/* the ring's own bound past the deadline it names, and the longest deadline it names (the Counter's OWNER_WAKE_MS_MAX) */
export const RING_GRACE_MS = 1000, RING_CAP_MS = 60000;
const REV_RE = /^[0-9a-f]{16}$/;
/* THE LISTS THE MIRROR KEEPS AS ROWS (tools/book.mjs COLLECTIONS, pinned equal by the suite; src/ cannot import tools/),
   the derived documents ledger/ledger.json adds to the book, and the one key the mirror never carried */
export const COLLECTIONS = ["sales", "purchases", "loans", "contacts", "selfUseLog", "lostDemand", "customerRefunds", "ONE_OFFS"];
export const DERIVED = ["OPEN", "TERMS", "REWARD", "STOCK", "FORECAST", "FORECAST_LOG"];
export const NOT_MIRRORED = ["NOTES"];
const ARRAYS = "__arrays";   /* {array key: its length}, so an empty list is still a fact and a read can rebuild every list the book had */
const VERSION_RE = /^v(\d+)$/;
/* the platform's bookmarks are "mostly alphanumeric" with dashes, about 61 characters */
export const BOOKMARK_RE = /^[0-9a-zA-Z-]{16,128}$/;
const DAY = 86400000;
export const MAX_LOAD_BYTES = 8 * 1024 * 1024;

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
export async function sha(text) { return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))); }

/* the same JSON with every object's keys in order, so a row hashes the same however the file spelled it */
export function canon(v) {
  if (Array.isArray(v)) return "[" + v.map(canon).join(",") + "]";
  if (v && typeof v === "object") return "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + canon(v[k])).join(",") + "}";
  return JSON.stringify(v === undefined ? null : v);
}

/* The book as the load carries it -> what the transaction books: rows [{coll, key, doc, h}], state [{k, doc, h}], the digest. */
export async function prepare(book, pricing, meta) {
  if (!book || typeof book !== "object" || Array.isArray(book)) throw new Error("a book object is required");
  if (!Array.isArray(book.sales) || !book.sales.length || !Array.isArray(book.purchases) || !book.purchases.length)
    throw new Error("a book with sales and purchases is required; a load of less is refused rather than mark every row gone");
  const rows = [], state = [], arrays = {};
  for (const coll of Object.keys(book).sort()) {
    const v = book[coll];
    if (!Array.isArray(v)) { const doc = canon(v); state.push({ k: coll, doc, h: await sha(doc) }); continue; }
    arrays[coll] = v.length;
    const seen = new Set();
    let seq = 0;
    for (const r of v) {
      const doc = canon(r), h = await sha(doc);
      const base = r && typeof r === "object" && typeof r.rid === "string" && r.rid ? "r:" + r.rid : "h:" + h;
      let key = base;
      for (let n = 2; seen.has(key); n++) key = base + "#" + n;
      seen.add(key);
      rows.push({ coll, key, doc, h, seq: seq++ });
    }
  }
  { const doc = canon(arrays); state.push({ k: ARRAYS, doc, h: await sha(doc) }); }
  /* S3: the documents ledger/ledger.json derives from the book, and the version they are for. A caller that sends none (the recovery test) loads a Book that cannot be read. */
  const snap = meta && typeof meta.v === "string" && meta.v ? { v: meta.v, stamped: meta.stamped == null ? null : String(meta.stamped) } : null;
  if (snap && meta.derived && typeof meta.derived === "object")
    for (const k of DERIVED) if (meta.derived[k] !== undefined && meta.derived[k] !== null) { const doc = canon(meta.derived[k]); state.push({ k, doc, h: await sha(doc) }); }
  /* PRICING.takenAt is minted per extract (tools/book.mjs), so it moves on every chain run with nothing else changed; it is
     left out, here and in S2b's compare, or every replayed fold would read as a revision */
  if (pricing !== undefined && pricing !== null) { const { takenAt, ...steady } = pricing; const doc = canon(steady); state.push({ k: "PRICING", doc, h: await sha(doc) }); }
  state.sort((a, b) => (a.k < b.k ? -1 : 1));
  rows.sort((a, b) => (a.coll + "\u0000" + a.key < b.coll + "\u0000" + b.key ? -1 : 1));
  const digest = await sha(rows.map((r) => r.coll + "|" + r.key + "|" + r.h).join("\n") + "\n--\n" + state.map((s) => s.k + "|" + s.h).join("\n"));
  return { rows, state, digest, snap };
}

/* S5e: WHAT A READ ANSWERS -> the book as ledger/book.json holds it, and the derived documents beside it. Every array (a collection or a plain list: the roster, the counts) is a book key of its own,
   every other state document too; the five derived documents (and PRICING) are handed back apart, as ledger.json carries them. No rule lives here: it puts back what `prepare` took apart. */
export function unshape(res) {
  const rows = res.rows || {}, state = res.state || {}, arrays = state[ARRAYS] || {}, book = {}, derived = {};
  for (const k of Object.keys(arrays)) book[k] = rows[k] || [];
  for (const [k, doc] of Object.entries(state)) {
    if (k === ARRAYS) continue;
    if (DERIVED.includes(k) || k === "PRICING") derived[k] = doc; else book[k] = doc;
  }
  return { book, derived };
}

/* a version such as "v1252" as a number, or null where it does not read so (a stale-load check then cannot judge, and lets the load through) */
export const versionNo = (v) => { const m = VERSION_RE.exec(String(v == null ? "" : v)); return m ? +m[1] : null; };

/* S3: what a read answers -> what readBook builds on, the mirror's own shape. Rows of a collection come back in book order (seq);
   every list that is not a COLLECTION is one document in the mirror's state (PROD_ORDER, COUNTS, roster ...), rebuilt from its rows,
   and `__collections` is what the mirror writes. NOTES is the one book key the mirror never held. */
export function shape(res) {
  const rows = res.rows || {}, state = {};
  const arrays = (res.state && res.state[ARRAYS]) || {};
  for (const [k, doc] of Object.entries(res.state || {})) if (k !== ARRAYS && !NOT_MIRRORED.includes(k) && !COLLECTIONS.includes(k)) state[k] = doc;
  for (const k of Object.keys(arrays)) if (!COLLECTIONS.includes(k) && !NOT_MIRRORED.includes(k)) state[k] = rows[k] || [];
  state.__collections = COLLECTIONS.filter((c) => c in arrays);
  const colls = {};
  for (const c of COLLECTIONS) colls[c] = rows[c] || [];
  return { rows: colls, state, version: res.v == null ? null : res.v, stamped: res.stamped == null ? null : res.stamped, at: res.at || null };
}

/* ---- S4a: THE BOOKED ENTRIES. A tap books an ENTRY here, beside the base; the base (`rows`, `state`) stays git's book as of the latest load
   and is written by a load alone. The VIEW is the base with the unfolded entries replayed through the engine's own planBatch and applyEntry (no second copy
   of the law lives in this file), each with its minted rids FORCED, so a replay never mints again. Nothing calls `tap` until S4d; see docs/DESK.md. ---- */
export const FOLD_ONLY = ["roster", "rename"];   /* a username comes from the spare pool in git, a rename re-keys files: the fold's alone, until the roster flag (D1 book_roster, shipped off) is on */
export const TAP_MAX = 50;
const ISO_ID = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/;
const DAY_RE = /^\d{4}-\d\d-\d\d$/;
/* the books whose rule carries a % or a drift: the fold reads the same off the master's TIER_RULE lines (pinned equal by the suite) */
export const DRIFT_BOOKS = Object.keys(PRICING_RULES.TIER_RULE).filter((k) => { const r = PRICING_RULES.TIER_RULE[k]; return !!r && (r.drift !== undefined || r.pct !== undefined); });
/* a code written into the desk's own logic is "pinned" and its rename is left for a hand fold: engine/pinned.mjs is the master's scan written down (the suite scans the master against it) */

/* what planBatch and applyEntry read beside the book: the reward scheme and the pricing snapshot are the Book's own derived documents */
export function lawCtx(derived, day) {
  const rw = derived.REWARD && derived.REWARD.stated ? { stated: derived.REWARD.stated, ...(derived.TERMS ? { terms: derived.TERMS } : {}) } : null;
  const pricing = derived.PRICING && derived.PRICING.byProduct ? derived.PRICING : null;
  return { today: day, pinnedInMaster: isPinned, driftBooks: DRIFT_BOOKS, reward: rw, pricing };
}

/* why an item is the fold's alone, or null: a roster entry or a rename (unless the roster flag is on: `rosterOn`); a Counter trade naming a party the book does not hold yet (its Add ID has to book first) */
export function foldOnlyWhy(item, book, rosterOn) {
  if (!rosterOn && FOLD_ONLY.includes(item.collection)) return item.collection + " is booked by the fold";
  const pl = item.entry && item.entry.payload;
  if (["sales", "purchases"].includes(item.collection) && pl && pl.mode === "new" && item.entry.makerRequest) {
    const have = new Set(book.roster || []);
    const miss = [pl.party, pl.assoc, pl.downstream].filter((c) => typeof c === "string" && c && !have.has(c));
    if (miss.length) return "names a party the book does not hold yet";
  }
  return null;
}

/* the party codes a row names (a sale's customer, a purchase's supplier, a Counter trade's party, associate and end buyer): what a rename can have retired */
const NAMING = ["customer", "party", "supplier", "assoc", "downstream"];
export function namedCodes(item) {
  const out = new Set(), take = (o) => { if (o && typeof o === "object") for (const k of NAMING) if (typeof o[k] === "string" && o[k]) out.add(o[k]); };
  take(item && item.row); take(item && item.entry && item.entry.payload);
  return [...out];
}

/* the codes an entry's effects registered or renamed, both ends */
const fxCodes = (fx) => [...((fx && fx.roster) || []).filter((r) => r.register).map((r) => r.code), ...((fx && fx.renames) || []).flatMap((rn) => [rn.from, rn.to, ...(rn.pairs || []).flat()])].filter((c) => typeof c === "string");

/* ONE ENTRY BOOKED INTO `book` IN PLACE, by the engine's own plan and applyEntry. `forced` is the rids a first booking minted, in the order it minted them; with none the rids
   are minted on the book as it stands and returned. A refusal leaves the book as it was (the plan is pure); a throw mid-apply is the caller's to contain (a tap books on a clone, the view starts again with a copy an entry).
   With the Rust engine at `both` (engine/wasm.mjs) a first booking is always booked both ways and compared, and one replayed is not: it was when it was first booked, and a
   view replays every open entry, each of which would carry the whole book across. At `wasm` the book is held for the length of it (`holding`): NOTHING IN bookOne WRITES INTO
   THE BOOK BUT THE ENGINE'S OWN CALLS, and a line added there that does is thrown out by the suite. */
export const bookEntry = (book, item, ctx, forced) => comparing(Array.isArray(forced) ? "never" : "always", () => holding([book, ctx.pricing, ctx.reward], () => bookOne(book, item, ctx, forced)), item && item.id);
function bookOne(book, item, ctx, forced) {
  /* a replay forces the rids the first booking minted; if the base now holds one of them under another row (a stranger's row, minted by the fold), this entry cannot stand */
  if (Array.isArray(forced)) for (const rid of forced) if (["sales", "purchases", "loans"].some((c) => (book[c] || []).some((x) => x && x.rid === rid))) return { ok: false, why: "its rid " + rid + " is held by another row" };
  const staged = { approved: [item] };
  const notes = { version: "the tap", rows: { [item.id]: { what: "", note: "" } } };
  const p = planBatch(book, staged, notes, ctx);
  if (p.refused.length) return { ok: false, why: p.refused.map((x) => x.why).join("; ") };
  const minted = [], queue = Array.isArray(forced) ? forced.slice() : null;
  const mint = (rows, prefix) => {
    const f = nextRid(rows, prefix);
    return (n) => { const r = queue && queue.length ? queue.shift() : f(n); minted.push(r); return r; };
  };
  const effects = { renames: [], roster: [] };
  for (const it of p.items) {
    const r = applyEntry(book, it, { nextRid: mint, staged, notes, moves: movesOf(p, it), reward: ctx.reward, today: ctx.today, pricing: ctx.pricing });
    for (const rn of r.renames) { applyRename(book, rn); effects.renames.push({ from: rn.from, to: rn.to, pairs: rn.pairs, geo: rn.geo || null }); }   /* S5: a rename re-keys the book where it stands, by the engine's own applyRename (the fold's batch runs the same) */
    if (it.roster) effects.roster.push({ code: it.roster.code, kind: (item.row || {}).kind || null, register: !!it.roster.register });
  }
  return { ok: true, minted, effects: effects.renames.length || effects.roster.length ? effects : null };
}

/* the money fields of a row for a tap-against-fold comparison: notes are the fold's to write, so every `note` is left out */
const noNote = (v) => canon(JSON.parse(JSON.stringify(v === undefined ? null : v), (k, x) => (k === "note" ? undefined : x)));
/* what an entry moves and the fold also writes the same way: the stock, the counts, the loans and the two lists; a document a hand edit of the master may move between loads is not compared */
const TAP_PURE = ["STATED_STOCK", "PROD_OPENING", "COUNTS", "COUNT_ON", "loans", "sales", "purchases"];
/* S5: and, when a roster entry or a rename was among the folded, what the road writes: the roster, the associates and partners, the places and the starting %s (a rename re-keys sales and purchases too, already compared) */
const ROSTER_PURE = ["roster", "associates", "partners", "PLACED", "TIER_OF", "INTRODUCTIONS"];   /* INTRODUCTIONS: an Add ID files a referee's first week (R3, Fable's review) */
/* S5f-5: and, when an edit entry was among the folded, the refunds it marked paid or took off (a refund carries no rid, so it is keyed by its content: an edit is the one entry that changes or removes rows of such a list, and the strict load below allows exactly that many rows to go) */
const EDIT_PURE = ["customerRefunds", "MARKET", "contacts"];   /* and his market switch and re-anchored points, and the contact log's one row a note or a delivery mark */
/* THE TAP CHECK: the view as it stood before a load against the view after it, for the entries the load folded. If the fold and the tap run one law the view does not move.
   Always the rows the entries minted; and, when the batch was nothing but entries (`pure`), every list and document but the notes and the watermark (stock, counts, loans). Names only. */
export function tapDiffer(pre, post, folded, pure) {
  const differ = [];
  for (const rid of [...new Set(folded.flatMap((e) => e.rids))]) {
    const coll = rid[0] === "s" ? "sales" : rid[0] === "p" ? "purchases" : rid[0] === "l" ? "loans" : null;
    if (!coll) continue;
    const a = (pre.book[coll] || []).find((r) => r && r.rid === rid), b = (post.book[coll] || []).find((r) => r && r.rid === rid);
    if (!b) differ.push(rid + " (not in the base)");
    else if (!a) differ.push(rid + " (not in the view)");
    else if (noNote(a) !== noNote(b)) differ.push(rid);
  }
  /* S5: an Add ID or a rename the load folded (by D1's word or by its effects) is checked against the new base's roster, in any load: the code it registered is there (unless a later folded rename moved it on), the codes it renamed are moved */
  const rosterPost = new Set(post.book.roster || []), moved = new Set(folded.flatMap((e) => ((e.fx && e.fx.renames) || []).flatMap((rn) => (rn.pairs || []).map((p) => p[0]))));
  for (const e of folded) {
    if (!e.fx) continue;
    for (const x of e.fx.roster || []) if (x.register && !moved.has(x.code) && !rosterPost.has(x.code)) differ.push("roster " + x.code + " (not in the base)");
    for (const rn of e.fx.renames || []) for (const [f, t] of rn.pairs || []) if (rosterPost.has(f) || !rosterPost.has(t)) differ.push("roster " + f + " to " + t + " (not moved in the base)");
  }
  if (pure) for (const k of TAP_PURE.concat(folded.some((e) => e.coll === "roster" || e.coll === "rename") ? ROSTER_PURE : [], folded.some((e) => e.coll === "edit") ? EDIT_PURE : [])) {
    const a = pre.book[k], b = post.book[k];
    if (Array.isArray(a) && Array.isArray(b)) { const key = (l) => l.map(noNote).sort().join("|"); if (key(a) !== key(b)) differ.push(k); }
    else if (noNote(a) !== noNote(b)) differ.push(k);
  }
  return differ;
}

/* S5a: a strict load that would change the view, and a dry run's own unwinding: thrown inside a transaction so it rolls back, caught by compact */
class Refused extends Error {}
class DryRun extends Error { constructor(r) { super("dry run"); this.r = r; } }

export class Book {
  constructor(state, env) {
    engineFrom(env);   /* the engine's switch (wrangler.jsonc vars), in each Book object */
    /* One Object M3 (D1): the order tables are made in this same database under the names they have on the Counter, so none may be a name this
       class takes there: a clash refuses to start, before a table is made, on every object of the class */
    const clash = ORDER_TABLES.filter((t) => BOOK_TABLES.includes(t) || BOOK_OTHER_NAMES.includes(t));
    if (clash.length) throw new Error("an order table takes a name the Book holds: " + clash.join(", "));
    this.state = state;
    this.env = env;
    this.clock = () => new Date().toISOString();
    this.schema();
    /* the page's ping is answered by the platform without waking this object; Node has neither name, so each is looked for first */
    if ((this.isLive() || this.isLiveSite()) && typeof state.setWebSocketAutoResponse === "function" && typeof WebSocketRequestResponsePair === "function")
      state.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  /* the three tables; again after the test's deleteAll, which drops the whole database, tables included */
  schema() {
    const sql = this.state.storage.sql;
    sql.exec("CREATE TABLE IF NOT EXISTS rows (coll TEXT NOT NULL, key TEXT NOT NULL, doc TEXT NOT NULL, h TEXT NOT NULL, booked_at TEXT NOT NULL, revised_at TEXT, gone_at TEXT, PRIMARY KEY (coll, key))");
    sql.exec("CREATE TABLE IF NOT EXISTS state (k TEXT PRIMARY KEY, doc TEXT NOT NULL, h TEXT NOT NULL, booked_at TEXT NOT NULL, revised_at TEXT)");
    /* S3: the row's place in its list, and the Book's one snapshot (version, stamp, the moment of the load that wrote them). A Book that
       held rows before S3 gains the column; its rows read NULL until the next load sets them. */
    try { sql.exec("ALTER TABLE rows ADD COLUMN seq INTEGER"); } catch (e) { if (!/duplicate column/i.test(String((e && e.message) || e))) throw e; }
    sql.exec("CREATE TABLE IF NOT EXISTS snap (one INTEGER PRIMARY KEY CHECK (one = 1), v TEXT NOT NULL, stamped TEXT, at TEXT NOT NULL)");
    /* S5a: THE BOOK'S REVISION. A monotonic count that moves with anything the Book holds that a reader could see differently: a load that changed a row or a document or closed an
       entry, a tap that booked an entry, a void that took one back, a compaction. Unlike the version (a git version, which stops moving once approvals are not versions) it moves with
       money. Nothing reads it yet. A Book that held a snapshot before S5a gains the column at 0. */
    try { sql.exec("ALTER TABLE snap ADD COLUMN rev INTEGER NOT NULL DEFAULT 0"); } catch (e) { if (!/duplicate column/i.test(String((e && e.message) || e))) throw e; }
    /* S5f-4: THE REVISION THE DERIVED DOCUMENTS (PRICING, OPEN, TERMS, REWARD, STOCK) WERE COMPUTED AT. A load carries them, so it sets this to the revision it leaves; a tap, a void and a compaction move `rev` and leave it, so
       `rev - derived_rev` is how far the documents trail the book. With the Book as the source the readers' staleness flags say so (src/book-read.js); in the old world nothing reads it. A Book before this gains the column at 0. */
    try { sql.exec("ALTER TABLE snap ADD COLUMN derived_rev INTEGER NOT NULL DEFAULT 0"); } catch (e) { if (!/duplicate column/i.test(String((e && e.message) || e))) throw e; }
    /* S4a: the entries a tap booked. The view replays the unfolded, unvoided ones in seq order; a load marks the ones it folded. A voided one is kept, not deleted. */
    sql.exec("CREATE TABLE IF NOT EXISTS booked (seq INTEGER PRIMARY KEY AUTOINCREMENT, draft_id TEXT NOT NULL, item TEXT NOT NULL, rids TEXT NOT NULL, day TEXT NOT NULL, at TEXT NOT NULL, folded_at TEXT, voided_at TEXT)");
    sql.exec("CREATE INDEX IF NOT EXISTS booked_draft ON booked (draft_id)");
    /* S5 (the roster road): WHAT AN ENTRY DID TO THE FILES GIT HOLDS BESIDE THE BOOK, as the Book applied it: { renames: [{from, to, pairs, geo}], roster: [{code, kind, register}] }, NULL for any other entry.
       The flip's export step (tools/roster-export.mjs) reads it to move the statement username, the place override and the suite's fixtures exactly as the fold did. A Book that held entries before gains the column. */
    try { sql.exec("ALTER TABLE booked ADD COLUMN effects TEXT"); } catch (e) { if (!/duplicate column/i.test(String((e && e.message) || e))) throw e; }
    /* S6: THE OUTBOX. A tap that booked a sale (or an amendment of one) leaves a row here in the SAME transaction; the Desk's drain (src/outbox.js) answers it with one forced pass of the return leg,
       which tells every order what the ledger says, and marks the rows it covered sent. A row is a durable "something booked: tell the orders", never a message: the leg's own messages are
       state, raise-only, and idempotent, so a row drained twice tells nothing twice. Nothing reads it while the flag (D1 book_outbox) is off. */
    sql.exec("CREATE TABLE IF NOT EXISTS outbox (seq INTEGER PRIMARY KEY AUTOINCREMENT, draft_id TEXT NOT NULL, at TEXT NOT NULL, sent_at TEXT, tries INTEGER NOT NULL DEFAULT 0, err TEXT)");
    sql.exec("CREATE TABLE IF NOT EXISTS loads (seq INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, rev TEXT, digest TEXT NOT NULL, added INTEGER NOT NULL, revised INTEGER NOT NULL, gone INTEGER NOT NULL, returned INTEGER NOT NULL, rows INTEGER NOT NULL)");
  }

  /* One synchronous transaction; see the header. `p` is prepare()'s result. */
  load(p, rev, opts = {}) {
    const sql = this.state.storage.sql, at = this.clock();
    return this.state.storage.transactionSync(() => {
      /* S3: A LOAD OF AN OLDER VERSION IS REFUSED. Readers key "on its way" off the moment of the latest load, so a
         laptop run posting last version's book would advance it past a payment the Book does not hold. An equal version is the
         idempotent replay; a version that does not read as vNNNN is let through. */
      if (p.snap) {
        const was = sql.exec("SELECT v FROM snap WHERE one = 1").toArray()[0], a = was && versionNo(was.v), b = versionNo(p.snap.v);
        if (a !== null && b !== null && b < a) return { ok: false, stale: true, error: "the Book is at " + was.v + " and refuses a load of " + p.snap.v };
      }
      /* S4a: the view as it stood before this load, for the tap check below (only while an entry is open) */
      const evs = this.events(), pre = opts.pre || (evs.length ? this.viewOf(evs) : null);   /* S5a: compaction hands in the view it already built */
      const n = { added: 0, revised: 0, gone: 0, returned: 0 };
      const held = new Map();
      for (const r of sql.exec("SELECT coll, key, h, gone_at, seq FROM rows").toArray()) held.set(r.coll + "\u0000" + r.key, r);
      const fresh = new Map();   /* the rows this load put in under a key the live base did not hold (new, or back from gone), by list: what a renamed row may have become */
      for (const r of p.rows) {
        const was = held.get(r.coll + "\u0000" + r.key);
        held.delete(r.coll + "\u0000" + r.key);
        if (!was || was.gone_at) (fresh.get(r.coll) || fresh.set(r.coll, []).get(r.coll)).push(r.doc);
        if (!was) { sql.exec("INSERT INTO rows (coll, key, doc, h, booked_at, seq) VALUES (?, ?, ?, ?, ?, ?)", r.coll, r.key, r.doc, r.h, at, r.seq); n.added++; continue; }
        if (was.h !== r.h) { sql.exec("UPDATE rows SET doc = ?, h = ?, revised_at = ?, gone_at = NULL, seq = ? WHERE coll = ? AND key = ?", r.doc, r.h, at, r.seq, r.coll, r.key); n.revised++; continue; }
        if (was.gone_at) { sql.exec("UPDATE rows SET gone_at = NULL WHERE coll = ? AND key = ?", r.coll, r.key); n.returned++; }
        /* a place in the list is not a revision of the row */
        if (was.seq !== r.seq) sql.exec("UPDATE rows SET seq = ? WHERE coll = ? AND key = ?", r.seq, r.coll, r.key);
      }
      n.goneOther = 0;   /* rows gone outside customerRefunds, and keys of the state that left: an edit entry may take refunds and nothing else */
      const goneRows = [];
      for (const r of held.values()) if (!r.gone_at) { sql.exec("UPDATE rows SET gone_at = ? WHERE coll = ? AND key = ?", at, r.coll, r.key); n.gone++; goneRows.push(r); if (r.coll !== "customerRefunds") n.goneOther++; }
      const keep = new Set(p.state.map((s) => s.k));
      for (const s of p.state) {
        const was = sql.exec("SELECT h FROM state WHERE k = ?", s.k).toArray()[0];
        if (!was) { sql.exec("INSERT INTO state (k, doc, h, booked_at) VALUES (?, ?, ?, ?)", s.k, s.doc, s.h, at); n.added++; }
        else if (was.h !== s.h) { sql.exec("UPDATE state SET doc = ?, h = ?, revised_at = ? WHERE k = ?", s.doc, s.h, at, s.k); n.revised++; }
      }
      /* a key the book no longer carries leaves with it (PRICING, and the derived documents, are the load's own, and stay when a load omits them) */
      for (const r of sql.exec("SELECT k FROM state").toArray()) if (!keep.has(r.k) && r.k !== "PRICING" && !DERIVED.includes(r.k)) { sql.exec("DELETE FROM state WHERE k = ?", r.k); n.gone++; n.goneOther++; }
      const prevSnap = sql.exec("SELECT rev, derived_rev FROM snap WHERE one = 1").toArray()[0] || {}, prevRev = prevSnap.rev || 0, prevDerived = prevSnap.derived_rev || 0;
      if (p.snap) sql.exec("INSERT OR REPLACE INTO snap (one, v, stamped, at) VALUES (1, ?, ?, ?)", p.snap.v, p.snap.stamped, at);
      /* S4a: THE ENTRIES THIS LOAD FOLDED. One is folded when D1 says its draft is committed (`opts.folded`, ids the Worker checked) or when the new base holds every rid it minted;
         the rest stay open and are replayed on the new base. The view before and after is compared for the folded ones (tapDiffer). */
      let tap = null, movedBy = [];
      if (evs.length) {
        const said = new Set(opts.folded || []), clash = [];
        const heldDoc = new Map(sql.exec("SELECT key, doc FROM rows WHERE gone_at IS NULL AND key LIKE 'r:%'").toArray().map((r) => [r.key, r.doc]));
        /* a rid the base holds closes an entry only if the row under it is the one the entry booked (party, date, qty, total): a stranger's row under the same rid
           leaves the entry open, and the replay then refuses it (its rid is held), so it is named stuck and clashing, never closed by another row's money */
        const byRid = (e) => {
          const rs = JSON.parse(e.rids);
          if (!rs.length || !rs.every((x) => heldDoc.has("r:" + x))) return false;
          const it = JSON.parse(e.item), own = ["sales", "purchases", "loans"].includes(it.collection) && !it.amends ? it.row || {} : null;
          if (!own) return false;   /* an amendment mints no row of its own to compare (only generated ones): D1's word alone closes it */
          const base = JSON.parse(heldDoc.get("r:" + rs[0]));
          const alike = ["customer", "supplier", "party", "date", "qty", "total", "kg", "rm"].every((k) => own[k] === undefined || canon(own[k]) === canon(base[k]));
          if (!alike) clash.push(e.draft_id);
          return alike;
        };
        /* an Add ID or a rename mints no rid, so D1's word is not the only way it closes: the new base holds the code it registered, or has moved the codes it renamed (what its effects record) */
        const rosterNow = new Set(sql.exec("SELECT doc FROM rows WHERE coll = 'roster' AND gone_at IS NULL").toArray().map((x) => JSON.parse(x.doc)));
        const byEffect = (e) => {
          const fx = e.effects ? JSON.parse(e.effects) : null;
          if (!fx) return false;
          const regs = (fx.roster || []).filter((x) => x.register), rns = fx.renames || [];
          if (!regs.length && !rns.length) return false;
          return regs.every((x) => rosterNow.has(x.code)) && rns.every((rn) => (rn.pairs || []).every(([f, t]) => !rosterNow.has(f) && rosterNow.has(t)));
        };
        const done = evs.filter((e) => said.has(e.draft_id) || byRid(e) || byEffect(e));
        for (const e of done) sql.exec("UPDATE booked SET folded_at = ? WHERE seq = ?", at, e.seq);
        movedBy = done.flatMap((e) => { const fx = e.effects ? JSON.parse(e.effects) : null; return ((fx && fx.renames) || []).map((rn) => ({ pairs: rn.pairs || [] })); });   /* in booked order */
        const rest = evs.filter((e) => !done.includes(e)), post = this.viewOf(rest);
        tap = { folded: done.length, open: rest.length, edits: done.filter((e) => { const it = JSON.parse(e.item); return it.collection === "edit" && !POSITION_ENGINE.CONTACT_KINDS.includes((it.row || {}).kind); }).length, stuck: post.stuck.map((s) => s.id), clash,
          differ: done.length ? tapDiffer(pre, post, done.map((e) => ({ rids: JSON.parse(e.rids), coll: JSON.parse(e.item).collection, fx: e.effects ? JSON.parse(e.effects) : null })), !!opts.pure && !rest.length) : [] };
      }
      /* A RENAME MOVES ROWS THAT CARRY NO RID. A roster code, an associate, a partner: a list of plain codes is keyed by its content, so a rename this load folds takes the
         old code's row out and puts the new one's in, and the strict check below read that as a row lost (the day's export refused, gone 1, CN3-TBC to CN3-PJ). A row gone is MOVED,
         not lost, only when the folded renames, applied to it by the engine's own applyRename in booked order, change it AND it then matches a row this load put into the same list
         (new, or back from gone), each such row matched once (Opus's review: a twin lost beside its moved twin, or a row the base already held, excuses nothing). A row with a rid is
         revised under its own key, never moved (some loans and refunds have none, and move); anything else gone refuses. */
      n.renamed = 0; n.renamedOther = 0;
      if (movedBy.length && goneRows.length) {
        for (const r of goneRows) {
          const doc = sql.exec("SELECT doc FROM rows WHERE coll = ? AND key = ?", r.coll, r.key).toArray()[0].doc, box = { row: JSON.parse(doc) };
          for (const rn of movedBy) applyRename(box, rn);
          const moved = canon(box.row), pool = fresh.get(r.coll) || [], i = moved === doc ? -1 : pool.indexOf(moved);
          if (i >= 0) { pool.splice(i, 1); n.renamed++; if (r.coll !== "customerRefunds") n.renamedOther++; }
        }
      }
      /* S5a: a strict load (compaction) is refused, and the whole transaction with it, when the view it would write is not the view that was read, or when it would lose a row */
      if (opts.strict && (!tap || tap.differ.length || tap.stuck.length || tap.open || n.goneOther - n.renamedOther > 0 || n.gone - n.renamed > (tap ? tap.edits : 0) || !tap.folded))
        throw new Refused("compaction refused: " + JSON.stringify(tap ? { differ: tap.differ, stuck: tap.stuck, open: tap.open, gone: n.gone, renamed: n.renamed, folded: tap.folded } : { entries: 0 }));
      const moved = n.added + n.revised + n.gone + n.returned > 0 || !!(tap && tap.folded);
      /* S5f-4: a load's derived documents are as fresh as the revision it leaves; a compaction rewrites the documents it already held, so it leaves where they were computed (`keepDerived`) */
      if (p.snap) sql.exec("UPDATE snap SET rev = ?, derived_rev = ? WHERE one = 1", prevRev + (moved ? 1 : 0), opts.keepDerived ? prevDerived : prevRev + (moved ? 1 : 0));
      const live = sql.exec("SELECT COUNT(*) AS c FROM rows WHERE gone_at IS NULL").toArray()[0].c;
      const docs = sql.exec("SELECT COUNT(*) AS c FROM state").toArray()[0].c;
      sql.exec("INSERT INTO loads (at, rev, digest, added, revised, gone, returned, rows) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", at, rev == null ? null : String(rev), p.digest, n.added, n.revised, n.gone, n.returned, live);
      const out = { ok: true, at, rev: rev == null ? null : String(rev), bookRev: p.snap ? prevRev + (moved ? 1 : 0) : prevRev, digest: p.digest, rows: live, docs, ...n, ...(tap ? { tap } : {}) };
      if (opts.dry) throw new DryRun(out);   /* S5a: a dry compaction is a load that unwinds, so nothing it did stays */
      return out;
    });
  }

  /* THE READ-BACK (S2b): what this object holds, out of its own SQLite. Live rows only (a gone row is kept, not counted). Each
     digest is the first 16 hex of a sha256: a collection's over its rows' own sha256 in sorted order, a document's over its doc. */
  async readback() {
    const sql = this.state.storage.sql, rows = {}, state = {};
    const by = new Map();
    /* S3: `order` is a digest over the same row hashes IN THE BOOK'S ORDER (seq), so a reader's order is in parity as well as its rows */
    for (const r of sql.exec("SELECT coll, doc FROM rows WHERE gone_at IS NULL ORDER BY coll, seq").toArray()) {
      if (!by.has(r.coll)) by.set(r.coll, []);
      by.get(r.coll).push(await sha(r.doc));
    }
    for (const [coll, hs] of by) rows[coll] = { n: hs.length, digest: (await sha(hs.slice().sort().join("\n"))).slice(0, 16), order: (await sha(hs.join("\n"))).slice(0, 16) };
    for (const r of sql.exec("SELECT k, doc FROM state").toArray()) state[r.k] = (await sha(r.doc)).slice(0, 16);
    return { rows, state };
  }

  /* S2c: the exact point after what was just written. sync() first, so the bookmark cannot sit before a load still held behind the
     output gate. null where the storage keeps no history (the suite's plain harness). */
  async mark() {
    const s = this.state.storage;
    if (typeof s.getCurrentBookmark !== "function") return null;
    await s.sync();
    return s.getCurrentBookmark();
  }

  /* the load, its read-back and its bookmark as one piece: no other request may land between them while the hashes are awaited */
  held(p, rev, opts) {
    return this.state.blockConcurrencyWhile(async () => { const r = this.load(p, rev, opts); if (!r.ok) return r; return { ...r, readback: await this.readback(), bookmark: await this.mark() }; });
  }

  /* S2c: only the test object answers a recovery verb. An allowlist on its id, failing closed when the namespace is not to hand. */
  isTest() {
    const ns = this.env && this.env.BOOK, id = this.state.id;
    if (!ns || typeof ns.idFromName !== "function" || !id || typeof id.equals !== "function") return false;
    return id.equals(ns.idFromName(PITR_NAME));
  }

  /* L1: only the live object answers a socket route. The same allowlist on its id as isTest, failing closed on any missing piece. */
  isLive() {
    try { return this.state.id.equals(this.env.BOOK.idFromName(LIVE_NAME)) === true; } catch (e) { return false; }
  }
  /* One Object M3: the orders answer on the book object alone and the customers' sockets on live-site alone, by the same allowlist on the id */
  isBook() {
    try { return this.state.id.equals(this.env.BOOK.idFromName(BOOK_NAME)) === true; } catch (e) { return false; }
  }
  isLiveSite() {
    try { return this.state.id.equals(this.env.BOOK.idFromName(LIVE_SITE_NAME)) === true; } catch (e) { return false; }
  }

  /* ---- ONE OBJECT M3 (docs/plan-one-object.html): THE ORDERS IN THE BOOK, DORMANT ----
     The order book is the Counter's (stmt/orderbook.js), run here from its generated copy with this Worker's ties in place of the Counter's. Nothing
     calls any of it until the Counter is given the door (M4) and the copy is filled (M5); until then no order table exists in the live Book, since the
     copy, which makes them with the Counter's own CREATE statements, is built on the first order request and not when the object starts. */
  /* the copy on the book object, built once an object lives: it makes the eight order tables, clears the move-in marks and sets no alarm (M1b) */
  orders() {
    if (!this.isBook()) throw new Error("the orders are the book object's alone");
    if (!this.ob) this.ob = new OrderBook(this.state, this.env, this.orderTies());
    return this.ob;
  }
  /* the copy on live-site, for its sockets alone: its tables stay empty, nothing rings or nudges from here, and it is told by the book object */
  siteOrders() {
    if (!this.isLiveSite()) throw new Error("the customers' sockets are live-site's alone");
    if (!this.sob) this.sob = new OrderBook(this.state, this.env, { ring: () => null, nudge: () => null, sockets: null, tables: ORDER_TABLES });
    return this.sob;
  }
  /* the Desk's own ties (D3): the ring back to the Counter over the binding that exists, the nudge a call inside this Worker, the sockets
     live-site's, and the order tables by name, so a dump, a restore or a hash never reaches a ledger table in this database (D4) */
  orderTies() {
    return {
      ring: (payload, opts) => this.ringCounter(payload, opts),
      nudge: () => {
        const key = String((this.env && this.env.COUNTER_MAKER_KEY) || ""), desk = this.state.exports && this.state.exports.default;
        if (!desk || typeof desk.fetch !== "function" || key.length < 32) return null;
        return (ids) => desk.fetch(new Request("https://desk/_internal/maker/nudge", { method: "POST",
          headers: { "X-Counter-Maker-Key": key, "content-type": "application/json" }, body: JSON.stringify({ o: ids }) }));
      },
      sockets: {
        deliver: (note) => this.toLiveSite("/deliver", note).then((r) => { if (r && r.body && typeof r.body.cancel === "function") return r.body.cancel(); }),
        unlive: async (a) => (await this.toLiveSite("/unlive", { u: String((a && a.u) || "") })).json()
      },
      tables: ORDER_TABLES
    };
  }
  /* Salt Admin's devices, woken by the Counter as before: its /desk/owner-wake on the shared key, carrying the order book's deadline (stmt/worker.js).
     The ring keeps its own bound as well, the deadline and RING_GRACE_MS (RING_CAP_MS where it names none), so a Counter that does not honour
     `ms` (one deployed before the Desk) never holds a move's ring, or the nudge after it, longer than that: past it the ring answers that it
     reached nothing, as a ring that throws does. */
  /* not an async function, so the copy's Promise.resolve takes the race itself and a ring settles in as few turns as the Counter's own (a
     customer's burst of moves is still one nudge more, test/desk-nudge.mjs N4, run through the door) */
  ringCounter(payload, opts) {
    const env = this.env || {};
    if (!env.STMT_SITE || !env.STMT_DESK_KEY) return Promise.resolve({ ok: false, error: "no binding to the Counter", devices: 0, sent: 0, failed: 0 });
    const ms = opts && Number.isInteger(opts.deadlineMs) && opts.deadlineMs > 0 && opts.deadlineMs <= RING_CAP_MS ? opts.deadlineMs : 0;
    let timer = null;
    const late = new Promise((res) => { timer = setTimeout(() => res({ ok: false, error: "the Counter did not answer in time", devices: 0, sent: 0, failed: 0 }), (ms || RING_CAP_MS) + RING_GRACE_MS); });
    const asked = env.STMT_SITE.fetch("https://stmt/desk/owner-wake", { method: "POST",
      headers: Object.assign(deskHeaders(env), { "content-type": "application/json" }), body: JSON.stringify(Object.assign({}, payload, ms ? { ms } : {})) })
      .then((r) => r.json());
    const done = () => clearTimeout(timer);
    asked.then(done, done);
    return Promise.race([asked, late]);
  }
  toLiveSite(path, body) {
    const ns = this.env.BOOK;
    return ns.get(ns.idFromName(LIVE_SITE_NAME)).fetch("https://book" + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  }

  /* THE BOOK OBJECT'S ORDER ROUTES, inside the Desk Worker. /o/<op> is what the door (src/door.js) passes on, the order book's own operations and
     nothing else: the copy answers "not found" to any other, the dump is refused here so that its one road is /orders/dump, and a socket is
     live-site's. /orders/ping answers from this object and makes no table. /orders/dump, /orders/restore and /orders/hash are the Desk's own work
     (D4), reached through the BOOK binding and never through the door, and each takes the order tables alone; so is /orders/parity (M5). */
  async orderFetch(request, url) {
    const path = url.pathname, no = (status, error) => Response.json({ ok: false, error }, { status });
    if (!this.isBook()) return no(404, "not found");
    if (path === "/orders/ping") return Response.json({ ok: true, from: BOOK_NAME });
    if (path.startsWith("/o/")) {
      const op = path.slice(3);
      if (request.method !== "POST" || op === "dump" || op === "live") return no(404, "not found");
      if (op === "parity") return no(404, "not found");   /* M5: the parity read is the Desk's own work, as the dump is: /orders/parity */
      return this.orders().fetch(new Request("https://orderbook/" + op, { method: "POST", headers: { "content-type": "application/json" }, body: await request.text() }));
    }
    if (path === "/orders/dump" && (request.method === "GET" || request.method === "POST")) return this.orders().dumpAnswer();
    /* One Object M5: the copy's parity read, which src/shadow.js compares each night with the Counter's own object's */
    if (path === "/orders/parity" && (request.method === "GET" || request.method === "POST")) return this.orders().parityAnswer();
    if (path === "/orders/hash" && request.method === "GET") {
      const d = await this.orders().dumpAnswer().json();
      if (!d || !d.ok) return Response.json(d || { ok: false, error: "the order tables could not be read" }, { status: 500 });
      return Response.json({ ok: true, at: d.at, hashes: await orderTableHashes(d.tables), rows: Object.fromEntries(d.tables.map((t) => [t.name, t.rows.length])) });
    }
    if (path === "/orders/restore" && request.method === "POST") {
      /* the cap counts bytes, as sent: a length the request names is refused before its body is read */
      if (Number(request.headers.get("content-length") || 0) > MAX_RESTORE_BYTES) return no(413, "the order store is too large");
      const bytes = await request.arrayBuffer();
      if (bytes.byteLength > MAX_RESTORE_BYTES) return no(413, "the order store is too large");
      let dump = null;
      try { dump = JSON.parse(new TextDecoder().decode(bytes)); } catch (e) { return no(400, "send the order book's dump"); }
      const r = this.restoreOrders(dump);
      return Response.json(r, { status: r.ok ? 200 : r.status || 400 });
    }
    return no(404, "not found");
  }
  /* A RESTORE REPLACES EVERY ORDER TABLE IN ONE TRANSACTION, from a dump of the order book (its own, or the Counter's over STMT_SITE). The dump
     names exactly the eight order tables, each with this database's own columns in their order; its CREATE statements and its schema are never
     run, so nothing in it can make, alter or reach another table. Any fault refuses before a row moves, and a throw inside rolls every table back. */
  restoreOrders(dump) {
    const bad = (error) => ({ ok: false, error, status: 400 });
    if (!dump || typeof dump !== "object" || dump.ok !== true || dump.v !== 1 || dump.kind !== DUMP_KIND || !Array.isArray(dump.tables)) return bad("send the order book's dump");
    const names = dump.tables.map((t) => t && t.name);
    if (names.length !== ORDER_TABLES.length || new Set(names).size !== names.length || !ORDER_TABLES.every((n) => names.includes(n)))
      return bad("a restore names exactly the order tables: " + ORDER_TABLES.join(", "));
    this.orders();   /* the tables made, by the copy's own statements, where this is the first order request */
    const sql = this.state.storage.sql;
    for (const t of dump.tables) {
      const info = sql.exec("SELECT name, type FROM pragma_table_info(?) ORDER BY cid", t.name).toArray(), cols = info.map((c) => c.name);
      if (!Array.isArray(t.cols) || t.cols.length !== cols.length || t.cols.some((c, i) => c !== cols[i])) return bad("the table " + t.name + " has other columns here");
      /* each value as the dump writes it from this column (stmt/orderbook.js dumpTable): text in a TEXT column, a whole number it carries
         exactly in an INTEGER one, or null; a number bound to a TEXT column would be stored as other words than it was read with */
      const fits = info.map((c) => (String(c.type).toUpperCase() === "TEXT" ? (v) => typeof v === "string"
        : String(c.type).toUpperCase() === "INTEGER" ? (v) => Number.isSafeInteger(v) : () => false));
      if (!Array.isArray(t.rows) || !t.rows.every((r) => Array.isArray(r) && r.length === cols.length && r.every((v, i) => v === null || fits[i](v))))
        return bad("the table " + t.name + " holds a row a restore cannot carry");
    }
    /* ev's count in sqlite_sequence is not in the dump (M1): after a restore it is the larger of this database's own and the largest seq
       restored, so a seq the source freed at its tail may be handed out again here; no line of the order book reads seq. The Book's own count
       there (booked's) is not touched. */
    const counts = {};
    try {
      this.state.storage.transactionSync(() => {
        for (const t of dump.tables) {
          sql.exec('DELETE FROM "' + t.name + '"');
          /* a table made here by an earlier build's words is made again by this one's, so a copy is held to the Counter's to the letter: the
             statement is the copy's own, never the dump's */
          const made = sql.exec("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?", t.name).toArray()[0].sql;
          if (made !== ORDER_TABLE_SQL[t.name].replace("CREATE TABLE IF NOT EXISTS ", "CREATE TABLE ")) {
            sql.exec('DROP TABLE "' + t.name + '"');
            sql.exec(ORDER_TABLE_SQL[t.name]);
          }
          const put = 'INSERT INTO "' + t.name + '" (' + t.cols.map((c) => '"' + c + '"').join(", ") + ") VALUES (" + t.cols.map(() => "?").join(", ") + ")";
          for (const r of t.rows) sql.exec(put, ...r);
          counts[t.name] = t.rows.length;
        }
      });
    } catch (e) {
      return { ok: false, error: "the restore was refused and no order table moved: " + String((e && e.message) || e).slice(0, 200), status: 409 };
    }
    return { ok: true, rows: counts };
  }
  /* LIVE-SITE'S ROUTES: a customer's socket (the door passes the upgrade and nothing else), a note told by the book object, a sign-out's close */
  async siteFetch(request, url) {
    const path = url.pathname, no = () => Response.json({ ok: false, error: "not found" }, { status: 404 });
    if (path === "/live") return this.siteOrders().fetch(request);
    if (request.method !== "POST" || (path !== "/deliver" && path !== "/unlive")) return no();
    let b = null;
    try { b = await request.json(); } catch (e) { b = null; }
    if (!b || typeof b !== "object") return Response.json({ ok: false, error: "send JSON" }, { status: 400 });
    if (path === "/unlive") { const r = this.siteOrders().unlive(b); return Response.json(r, { status: r.ok ? 200 : r.status || 400 }); }
    this.siteOrders().deliver(b);
    return Response.json({ ok: true });
  }

  /* the 101 answer, as one seam: Node's Response refuses that status, so the suite replaces this one method */
  upgraded(client) { return new Response(null, { status: 101, webSocket: client }); }
  socks() { return typeof this.state.getWebSockets === "function" ? this.state.getWebSockets("desk") : []; }
  att(ws) { try { return ws.deserializeAttachment() || null; } catch (e) { return null; } }
  shut(ws, code, why) { try { ws.close(code, why); } catch (e) { /* already closed */ } }
  tellAll(msg) { let n = 0; for (const ws of this.socks()) { try { ws.send(msg); n++; } catch (e) { /* closing */ } } return n; }

  /* L1: THE LIVE OBJECT'S THREE ROUTES. The Worker has proved the owner before it forwards (ownerAccess, whatever REQUIRE_ACCESS says). */
  async liveFetch(request, url) {
    const path = url.pathname, no = () => Response.json({ ok: false, error: "not found" }, { status: 404 });
    if (path === "/live" && request.method === "GET") {
      if (String(request.headers.get("Upgrade") || "").toLowerCase() !== "websocket") return new Response("Expected a WebSocket upgrade.", { status: 426 });
      if (typeof this.state.acceptWebSocket !== "function" || typeof WebSocketPair !== "function") return new Response("No sockets here.", { status: 501 });
      const mine = this.socks().map((ws) => ({ ws, att: this.att(ws) })).sort((x, y) => ((x.att && x.att.born) || 0) - ((y.att && y.att.born) || 0));
      for (let i = 0; i <= mine.length - LIVE_MAX; i++) this.shut(mine[i].ws, 1008, "replaced by a newer page");
      const [client, server] = Object.values(new WebSocketPair());
      this.state.acceptWebSocket(server, ["desk"]);
      server.serializeAttachment({ born: Date.now() });
      server.send(JSON.stringify({ k: "hello" }));
      return this.upgraded(client);
    }
    if (request.method !== "POST" || (path !== "/tell" && path !== "/rev")) return no();
    let body = null;
    try { body = await request.json(); } catch (e) { body = null; }
    if (path === "/tell") {
      if (!body || !LIVE_KINDS.includes(body.k)) return Response.json({ ok: false, error: "a tell is orders or drafts" }, { status: 400 });
      return Response.json({ ok: true, sent: this.tellAll(JSON.stringify({ k: body.k })) });
    }
    if (!body || typeof body.id !== "string" || !REV_RE.test(body.id)) return Response.json({ ok: false, error: "a build id is 16 hex characters" }, { status: 400 });
    const sql = this.state.storage.sql;
    sql.exec("CREATE TABLE IF NOT EXISTS live_rev (one INTEGER PRIMARY KEY CHECK (one = 1), id TEXT NOT NULL)");
    const was = sql.exec("SELECT id FROM live_rev WHERE one = 1").toArray()[0];
    if (!was || was.id !== body.id) sql.exec("INSERT OR REPLACE INTO live_rev (one, id) VALUES (1, ?)", body.id);
    const changed = !!was && was.id !== body.id;
    return Response.json({ ok: true, changed, sent: changed ? this.tellAll(JSON.stringify({ k: "rev" })) : 0 });
  }

  /* A SOCKET ONLY ASKS. The ping is answered by the platform; any other message is a strike, and the third closes the socket. */
  webSocketMessage(ws, message) {
    if (this.isLiveSite()) return this.siteOrders().webSocketMessage(ws, message);   /* M3: a customer's socket is the copy's to answer */
    if (message === "ping") { try { ws.send("pong"); } catch (e) { /* closing */ } return; }
    const att = this.att(ws);
    if (!att) { this.shut(ws, 1008, "unknown socket"); return; }
    att.strikes = (att.strikes || 0) + 1;
    if (att.strikes >= LIVE_STRIKES) { this.shut(ws, 1008, "this socket only listens"); return; }
    try { ws.serializeAttachment(att); } catch (e) { /* closing */ }
  }
  webSocketClose(ws, code) { if (this.isLiveSite()) return this.siteOrders().webSocketClose(ws, code); this.shut(ws, code && code !== 1005 && code !== 1006 ? code : 1000, "closed"); }
  webSocketError(ws) { if (this.isLiveSite()) return this.siteOrders().webSocketError(ws); this.shut(ws, 1011, "error"); }

  /* S3: THE READ. Everything a reader of the book needs, in one synchronous pass of the Book's own SQLite (so it never sees half a load: a
     load is one transaction, and held() keeps the read-back's awaits from interleaving). Docs are stored as JSON text, so the answer is
     put together as text and the Worker parses it once. Rows of a list come back in the book's order (seq). Not a route: the Worker
     reaches it through the binding, only readBook and readcheck ask, and the answer carries cost, so it is never in CI_ROUTES. */
  readText(base = false) {
    const sql = this.state.storage.sql;
    const snap = sql.exec("SELECT v, stamped, at, rev, derived_rev FROM snap WHERE one = 1").toArray()[0];
    if (!snap) return null;
    /* S4a: with entries open the answer is the VIEW (base plus the entries, `booked` naming them), memoised on the load and the open entries; `base` asks for the base alone (the readcheck) */
    if (!base) { const v = this.viewFor(snap); if (v) return v.text; }
    const by = new Map();
    for (const r of sql.exec("SELECT coll, doc FROM rows WHERE gone_at IS NULL ORDER BY coll, seq").toArray()) {
      if (!by.has(r.coll)) by.set(r.coll, []);
      by.get(r.coll).push(r.doc);
    }
    const rows = [...by].map(([c, docs]) => JSON.stringify(c) + ":[" + docs.join(",") + "]").join(",");
    const state = sql.exec("SELECT k, doc FROM state ORDER BY k").toArray().map((r) => JSON.stringify(r.k) + ":" + r.doc).join(",");
    return '{"ok":true,"v":' + JSON.stringify(snap.v) + ',"stamped":' + JSON.stringify(snap.stamped) + ',"at":' + JSON.stringify(snap.at) + ',"rev":' + (snap.rev || 0) + ',"derivedRev":' + (snap.derived_rev || 0) + ',"rows":{' + rows + '},"state":{' + state + "}}";
  }
  /* THE CODES A MAP OF ACCOUNTS CANNOT SPEAK FOR (docs/plan-statement-on-read.md), the map made with every registration and rename up to entry `after`, when `voids` of
     them had been taken back. A code can be renamed away and given to someone else before the next publish, so: every code one booked since names; and where the count of
     those taken back is no longer the map's (one it holds has been undone, in whatever order), every code of every one taken back. Read in the same pass as the book it goes with. */
  movedCodes(after, voids) {
    const all = this.state.storage.sql.exec("SELECT seq, effects, voided_at FROM booked WHERE effects IS NOT NULL").toArray(), gone = all.filter((x) => x.voided_at);
    return [...new Set(all.filter((x) => !x.voided_at && x.seq > after).concat(gone.length === voids ? [] : gone).flatMap((x) => fxCodes(JSON.parse(x.effects))))];
  }
  /* S5d: the Book's revision and nothing else: one row, no view built (the page's /rev poll asks it) */
  revno() {
    const s = this.state.storage.sql.exec("SELECT rev, derived_rev FROM snap WHERE one = 1").toArray()[0];
    return s ? { ok: true, rev: s.rev || 0, derivedRev: s.derived_rev || 0 } : null;
  }
  /* S3: the Book's version and the moment of its latest load, and nothing else (cheap; for a caller that holds a book already or needs only the bound) */
  snapshot() {
    const snap = this.state.storage.sql.exec("SELECT v, stamped, at, rev, derived_rev FROM snap WHERE one = 1").toArray()[0];
    if (!snap) return null;
    const v = this.viewFor(snap);
    return { ok: true, v: snap.v, stamped: snap.stamped, at: snap.at, rev: snap.rev || 0, derivedRev: snap.derived_rev || 0, booked: v ? v.view.booked : [], stuck: v ? v.view.stuck.map((s) => s.id) : [] };
  }

  /* ---- S4a: the booked entries ---- */
  events() { return this.state.storage.sql.exec("SELECT seq, draft_id, item, rids, day, at, effects FROM booked WHERE folded_at IS NULL AND voided_at IS NULL ORDER BY seq").toArray(); }

  /* the base as the engine's book object (derived documents kept apart), out of the Book's own SQLite */
  baseBook() {
    const sql = this.state.storage.sql, book = {}, derived = {}, arrays = {};
    for (const r of sql.exec("SELECT k, doc FROM state").toArray()) {
      const doc = JSON.parse(r.doc);
      if (r.k === ARRAYS) Object.assign(arrays, doc);
      else if (DERIVED.includes(r.k) || r.k === "PRICING") derived[r.k] = doc;
      else book[r.k] = doc;
    }
    for (const k of Object.keys(arrays)) book[k] = [];
    for (const r of sql.exec("SELECT coll, doc FROM rows WHERE gone_at IS NULL ORDER BY coll, seq").toArray()) (book[r.coll] = book[r.coll] || []).push(JSON.parse(r.doc));
    return { book, derived };
  }

  /* THE VIEW: the base with each open entry replayed in booked order on the book as the earlier ones left it. An entry the base can no longer take (the plan refuses it,
     or the apply throws) is left OUT of the view and of `booked` and named in `stuck`, so its draft counts as on its way once and the readcheck says so; the read never fails. */
  /* ONE BOOK, NOT A COPY AN ENTRY. Until then each entry was applied to its own structuredClone of the whole book, a copy for every entry since the last compaction, so Salt Admin
     slowed as a day's entries grew (the other part was the reward's opening, rewardFold in engine/apply.mjs). A refusal writes nothing, since the plan is pure, so the entries go onto the one book.
     An apply that throws half way does write, so the first throw drops this replay and works the view again with a copy an entry, as before: once, however many throw.
     What it comes to is the record, so where the compiled engine is asked at all the whole of it is worked out by both and the two books are compared (`twice`, engine/wasm.mjs). */
  viewOf(evs) { const view = () => this.replay(evs, false) || this.replay(evs, true); return evs.length ? twice("a view", view, ` of ${evs.length} open`) : view(); }
  replay(evs, copies) {
    const { book: base, derived } = this.baseBook(), booked = [], stuck = [];
    let book = base;
    const all = () => {
      for (const e of evs) {
        const on = copies ? structuredClone(book) : book;
        let r;
        try { r = bookEntry(on, JSON.parse(e.item), lawCtx(derived, e.day), JSON.parse(e.rids)); } catch (err) { if (!copies) return null; r = { ok: false, why: String((err && err.message) || err) }; }
        if (r.ok) { book = on; booked.push(e.draft_id); } else stuck.push({ id: e.draft_id, why: r.why });
      }
      if (booked.length) sortBook(book);
      return { book, derived, booked, stuck };
    };
    /* the one book is held for all of them: nothing here writes into it but the engine */
    return copies ? all() : holding([base, derived.PRICING, derived.REWARD, derived.TERMS], all);
  }

  /* the view's `/read` text, or null with no open entry; memoised on the load's moment and the open entries' seqs */
  viewFor(snap) {
    const evs = this.events();
    if (!evs.length) { this.memo = null; return null; }
    const key = this.state.storage.sql.exec("SELECT COALESCE(MAX(seq), 0) AS m FROM loads").toArray()[0].m + "|" + evs.map((e) => e.seq).join(",") + "|" + (snap.rev || 0) + "|" + (snap.derived_rev || 0);   /* S5f-4: the revision is in the answer, so it is in the key */
    if (this.memo && this.memo.key === key) return this.memo;
    const view = this.viewOf(evs), rows = {}, state = {}, arrays = {};
    for (const [k, v] of Object.entries(view.book)) { if (Array.isArray(v)) { arrays[k] = v.length; if (v.length) rows[k] = v; } else state[k] = v; }
    state[ARRAYS] = arrays; Object.assign(state, view.derived);
    const text = JSON.stringify({ ok: true, v: snap.v, stamped: snap.stamped, at: snap.at, rev: snap.rev || 0, derivedRev: snap.derived_rev || 0, rows, state, booked: view.booked, stuck: view.stuck.map((s) => s.id) });
    this.memo = { key, text, view };
    return this.memo;
  }

  /* BOOK THE ENTRIES OF ONE TAP (a trip is one call: every item or none). One synchronous transaction, nothing awaited. The answers:
       { ok: true, booked: [{id, rids, seq, again?}] }   booked (an item already booked answers its own rids again: idempotent by draft id)
       { ok: true, foldOnly: [{id, why}] }               nothing booked: the fold's alone (a trip with one such row is all the fold's)
       { ok: false, refused: [{id, why}] }  409          the law refuses; nothing written
       { ok: false, fallback: true }                     the Book cannot book now (behind the mirror, no snapshot, an entry stuck): the caller approves as today */
  tap(body) {
    const items = body && body.items, day = body && body.day, bad = (error) => ({ ok: false, status: 400, error });
    if (!Array.isArray(items) || !items.length || items.length > TAP_MAX) return bad("send 1 to " + TAP_MAX + " items");
    if (!DAY_RE.test(String(day))) return bad("day is YYYY-MM-DD");
    for (const it of items) if (!it || typeof it !== "object" || typeof it.id !== "string" || !ISO_ID.test(it.id) || typeof it.collection !== "string" || it.status !== "approved") return bad("an item is a staged approved row");
    if (new Set(items.map((i) => i.id)).size !== items.length) return bad("an item is named twice");
    const sql = this.state.storage.sql;
    return this.state.storage.transactionSync(() => {
      const snap = sql.exec("SELECT v FROM snap WHERE one = 1").toArray()[0];
      if (!snap) return { ok: false, status: 503, fallback: true, error: "the Book holds no snapshot yet" };
      if (body.v != null) { const a = versionNo(snap.v), b = versionNo(body.v); if (a !== null && b !== null && a < b) return { ok: false, status: 409, fallback: true, behind: true, error: "the Book is at " + snap.v + ", behind " + body.v }; }
      const evs = this.events(), have = new Map(evs.map((e) => [e.draft_id, e]));
      /* a draft whose entry a load already closed is taken: booked again it would count twice (an amendment has no twin guard) */
      const closed = new Map();
      for (const i of items) { const c = sql.exec("SELECT rids, seq FROM booked WHERE draft_id = ? AND folded_at IS NOT NULL ORDER BY seq DESC LIMIT 1", i.id).toArray()[0]; if (c && !have.has(i.id)) closed.set(i.id, c); }
      const missing = items.filter((i) => !have.has(i.id) && !closed.has(i.id));
      const out = items.filter((i) => have.has(i.id) || closed.has(i.id)).map((i) => (have.has(i.id)
        ? { id: i.id, rids: JSON.parse(have.get(i.id).rids), seq: have.get(i.id).seq, again: true }
        : { id: i.id, rids: JSON.parse(closed.get(i.id).rids), seq: closed.get(i.id).seq, again: true, folded: true }));
      if (!missing.length) return { ok: true, booked: out };
      const view = this.viewOf(evs);
      if (view.stuck.length) return { ok: false, status: 409, fallback: true, stuck: view.stuck.map((s) => s.id), error: "an earlier entry is stuck" };
      let book = view.book;
      /* S5: A CODE A RENAME RETIRED IS REFUSED. A row that names it (a sale drafted before the rename and approved after) would land under a code the book no longer holds, or be re-keyed only while the
         rename is still open and not once it is folded: the result would depend on the timing. The entries on file (open or folded, never voided) and this trip's own renames say which codes are retired;
         a code put back on the roster since is not. */
      const retired = new Map();
      for (const x of sql.exec("SELECT effects FROM booked WHERE effects IS NOT NULL AND voided_at IS NULL").toArray()) for (const rn of (JSON.parse(x.effects).renames || [])) for (const [f, t] of (rn.pairs || [])) retired.set(f, t);
      const foldOnly = missing.map((it) => ({ id: it.id, why: foldOnlyWhy(it, book, body.roster === true) })).filter((x) => x.why);
      if (foldOnly.length) return { ok: true, foldOnly };
      const planned = [];
      for (const it of missing) {
        const gone = namedCodes(it).find((c) => retired.has(c) && !(book.roster || []).includes(c));
        if (gone) return { ok: false, status: 409, refused: [{ id: it.id, why: gone + " is now " + retired.get(gone) + ": a rename moved it, so this row names a code the book no longer holds" }] };
        /* on a copy of the book and of the entry, for the plan fills in what the entry leaves unsaid (a pending row's day), and what goes on file is the entry as it was booked */
        const on = () => { const next = structuredClone(book), own = structuredClone(it); return { next, own, r: bookEntry(next, own, lawCtx(view.derived, day), null) }; };
        let next, own, r;
        try { ({ next, own, r } = twice("a booking", on)); } catch (err) { return { ok: false, status: 500, fallback: true, error: "the entry could not be booked: " + String((err && err.message) || err).slice(0, 200) }; }
        if (!r.ok) return { ok: false, status: 409, refused: [{ id: it.id, why: r.why }] };
        book = next; planned.push({ it: own, rids: r.minted, effects: r.effects });
        if (r.effects) for (const rn of r.effects.renames) for (const [f, t] of rn.pairs || []) retired.set(f, t);
      }
      const at = this.clock();
      sql.exec("UPDATE snap SET rev = rev + 1 WHERE one = 1");
      for (const x of planned) {
        sql.exec("INSERT INTO booked (draft_id, item, rids, day, at, effects) VALUES (?, ?, ?, ?, ?, ?)", x.it.id, JSON.stringify(x.it), JSON.stringify(x.rids), day, at, x.effects ? JSON.stringify(x.effects) : null);
        if (x.it.collection === "sales") sql.exec("INSERT INTO outbox (draft_id, at) VALUES (?, ?)", x.it.id, at);   /* S6: only a sale can move an order */
      }
      const seqOf = (id) => sql.exec("SELECT seq FROM booked WHERE draft_id = ? AND folded_at IS NULL AND voided_at IS NULL", id).toArray()[0].seq;
      return { ok: true, booked: out.concat(planned.map((x) => ({ id: x.it.id, rids: x.rids, seq: seqOf(x.it.id) }))) };
    });
  }

  /* S5a: EVERY ENTRY the Book ever booked, open, folded or voided, in booked order, with the item as staged: the event log a daily export replays. */
  allEvents() { return this.state.storage.sql.exec("SELECT seq, draft_id, item, rids, day, at, folded_at, voided_at, effects FROM booked ORDER BY seq").toArray().map((e) => ({ ...e, item: JSON.parse(e.item), rids: JSON.parse(e.rids), effects: e.effects ? JSON.parse(e.effects) : null })); }

  /* S5a: THE EXPORT: the base, the whole event log, the last loads and the revision, as one answer for the nightly sealed export (src/backup.js). Binding only, never a route. */
  async exportAll() {
    const sql = this.state.storage.sql, snap = sql.exec("SELECT v, stamped, at, rev, derived_rev FROM snap WHERE one = 1").toArray()[0];
    if (!snap) return { ok: false, status: 503, error: "the Book holds no snapshot yet" };
    return { ok: true, v: snap.v, stamped: snap.stamped, at: snap.at, rev: snap.rev || 0, derivedRev: snap.derived_rev || 0, base: JSON.parse(this.readText(true)),
      entries: this.allEvents(), outbox: sql.exec("SELECT seq, draft_id, at, sent_at, tries, err FROM outbox ORDER BY seq").toArray(), loads: sql.exec("SELECT seq, at, rev, digest, added, revised, gone, returned, rows FROM loads ORDER BY seq DESC LIMIT 30").toArray() };
  }

  /* S5a: COMPACTION. (A row with no rid is keyed by its content, so a replay that edits one in place reads as one row gone and one added. A rename does, to a code the base holds (the
     roster, the associates, a loan with no rid), and `load` accounts for those rows as moved; any other entry kind that does refuses, and the dry rehearsal is the alarm.) The Book's own view (the base with every open entry replayed) becomes the new base, by the SAME load path (prepare, load) as a git load, with every open entry marked
     folded in that transaction. STRICT: the load's own tap check must find the view unchanged, no entry stuck, and no row lost, or the whole transaction is thrown away. `dry` prepares it,
     reads the same checks off the plan and writes nothing: what the chain asks after every fold. Entries are kept (the event log), only closed. */
  compact(dry, expect) {
    return this.state.blockConcurrencyWhile(async () => {
      const sql = this.state.storage.sql, snap = sql.exec("SELECT v, stamped FROM snap WHERE one = 1").toArray()[0];
      if (!snap) return { ok: false, status: 503, error: "the Book holds no snapshot yet" };
      const evs = this.events();
      if (!evs.length) return { ok: true, compacted: 0, open: 0, dry: !!dry };
      /* a caller that checked its drafts approved names them; an entry opened since is not one it checked, so it is not sealed into the base */
      if (Array.isArray(expect)) { const known = new Set(expect), fresh = evs.filter((e) => !known.has(e.draft_id)).map((e) => e.draft_id); if (fresh.length) return { ok: false, status: 409, error: "an entry was booked since the drafts were checked, so the Book is not compacted", fresh }; }
      const view = this.viewOf(evs);
      if (view.stuck.length) return { ok: false, status: 409, error: "an entry is stuck, so the view is not whole", stuck: view.stuck.map((s) => s.id) };
      const { PRICING, ...rest } = view.derived;
      const closed = evs.map((e) => e.draft_id);
      /* S5f-2: THE WATERMARK MOVES WITH THE CLOSE. QUEUE_COMMITTED is the newest queue entry the base holds (a draft's id is its queue entry's `at`); the fold moves it to the newest id it folds, and a replay
         never does. A compaction that closed entries and left it behind would have the page count a phone's queued entry twice: the new base holds it, the entry is no longer open (so BOOKED_IDS does not
         name it) and it is not under the old mark. Never lowered, so an equal or newer mark is kept. */
      const newest = closed.reduce((a, id) => (id > a ? id : a), ""), mark = typeof view.book.QUEUE_COMMITTED === "string" ? view.book.QUEUE_COMMITTED : "";
      if (newest > mark) view.book.QUEUE_COMMITTED = newest;
      const p = await prepare(view.book, PRICING, { v: snap.v, stamped: snap.stamped, derived: rest });
      const opts = { folded: closed, pure: true, strict: true, pre: view, keepDerived: true };
      if (dry) {
        /* the same plan, run as a load that unwinds inside its own transaction: nothing is written, and the strict checks decide */
        try { this.load(p, "compact-dry", { ...opts, dry: true }); return { ok: false, status: 500, dry: true, error: "a dry compaction returned without unwinding" }; }   /* a load that returns here would be a real one */
        catch (e) {
          if (e instanceof DryRun) return { ok: true, dry: true, compactable: evs.length, closed, rows: e.r.rows, digest: e.r.digest, revised: e.r.revised, added: e.r.added };
          if (e instanceof Refused) return { ok: false, status: 409, dry: true, error: e.message };
          throw e;
        }
      }
      try {
        const r = this.load(p, "compact", opts);
        /* `closed` is the draft ids this closed: the flip marks exactly those committed in D1 in the same step, or the readers count their money twice (the base holds the row and, with the entry closed, the draft is no longer excluded from "on its way"). A retry after a failure past the commit answers compacted 0 and open 0: that is success. */
        return { ok: true, compacted: r.tap.folded, closed, at: r.at, bookRev: r.bookRev, digest: r.digest, rows: r.rows, revised: r.revised, added: r.added, readback: await this.readback(), bookmark: await this.mark() };
      } catch (e) { if (e instanceof Refused) return { ok: false, status: 409, error: e.message }; throw e; }
    });
  }

  /* S5f-6: THE DERIVED DOCUMENTS, REFRESHED BETWEEN LOADS. With the Book as the source nothing loads between imports, so the documents computed from the book (PRICING, OPEN, TERMS, REWARD, STOCK) are refreshed here, by the
     chain's export step, which computes them over the book it exported at revision `forRev`. They change no row and move no `rev` (a statement's stamp must not change because a document did); they set
     `derived_rev` to `forRev`, which can never go back (an older computation never replaces a newer one) nor run ahead of the book. The readers' staleness flags (src/book-read.js bookOf) read `rev - derived_rev`. */
  async derived(body) {
    const KEYS = ["PRICING", ...DERIVED];
    if (!body || typeof body !== "object" || !body.derived || typeof body.derived !== "object" || !Number.isInteger(body.forRev) || body.forRev < 0) return { ok: false, status: 400, error: "send {derived, forRev}" };
    const docs = [];
    for (const k of Object.keys(body.derived)) {
      if (!KEYS.includes(k)) return { ok: false, status: 400, error: k + " is not a derived document" };
      const v = body.derived[k];
      if (!v || typeof v !== "object" || Array.isArray(v)) return { ok: false, status: 400, error: k + " is a document" };
      const doc = canon(k === "PRICING" ? (({ takenAt, ...steady }) => steady)(v) : v);
      docs.push({ k, doc, h: await sha(doc) });
    }
    const sql = this.state.storage.sql, at = this.clock();
    return this.state.storage.transactionSync(() => {
      const s = sql.exec("SELECT rev, derived_rev FROM snap WHERE one = 1").toArray()[0];
      if (!s) return { ok: false, status: 503, error: "the Book holds no snapshot yet" };
      if (body.forRev > (s.rev || 0)) return { ok: false, status: 409, error: "those documents are for revision " + body.forRev + ", ahead of the Book at " + (s.rev || 0) };
      if (body.forRev < (s.derived_rev || 0)) return { ok: false, status: 409, stale: true, error: "the Book's documents are already computed at revision " + (s.derived_rev || 0) + ", newer than " + body.forRev };
      let changed = 0;
      for (const d of docs) {
        const was = sql.exec("SELECT h FROM state WHERE k = ?", d.k).toArray()[0];
        if (!was) { sql.exec("INSERT INTO state (k, doc, h, booked_at) VALUES (?, ?, ?, ?)", d.k, d.doc, d.h, at); changed++; }
        else if (was.h !== d.h) { sql.exec("UPDATE state SET doc = ?, h = ?, revised_at = ? WHERE k = ?", d.doc, d.h, at, d.k); changed++; }
      }
      sql.exec("UPDATE snap SET derived_rev = ? WHERE one = 1", body.forRev);
      this.memo = null;
      return { ok: true, changed, derivedRev: body.forRev, rev: s.rev || 0 };
    });
  }

  /* S5f-6: A ROW'S NOTE FOLLOWS ITS ROW. A tap books a row with a blank note; the daily export job writes the note behind it (the notes are prose, never law), here, one note a rid, only into a
     row of sales, purchases or loans whose note is still blank (a note a person wrote is never replaced), at most 200 a call and 600 characters each. Rows change, so the revision moves once and the view is rebuilt. */
  async notes(body) {
    const n = body && typeof body === "object" && body.notes && typeof body.notes === "object" && !Array.isArray(body.notes) ? Object.entries(body.notes) : null;
    if (!n || !n.length || n.length > 200 || n.some(([rid, t]) => !/^[a-z]\d{3,6}$/.test(rid) || typeof t !== "string" || !t.trim() || t.length > 600)) return { ok: false, status: 400, error: "send {notes: {rid: text}}, 1 to 200 notes of 600 characters at most" };
    const sql = this.state.storage.sql, at = this.clock(), plan = [];
    for (const [rid, text] of n) {
      const row = sql.exec("SELECT coll, key, doc, h, seq FROM rows WHERE key = ? AND gone_at IS NULL AND coll IN ('sales','purchases','loans')", "r:" + rid).toArray()[0];
      if (!row) continue;
      const doc = JSON.parse(row.doc);
      if (typeof doc.note === "string" && doc.note.trim()) continue;
      doc.note = text.trim();
      const d = canon(doc);
      plan.push({ coll: row.coll, key: row.key, doc: d, h: await sha(d), was: row.h });
    }
    return this.state.storage.transactionSync(() => {
      /* the row read before the hash was awaited is the row written over: one a load or a compaction changed in between is left (`h` must still be the one read) */
      let wrote = 0;
      for (const p of plan) { sql.exec("UPDATE rows SET doc = ?, h = ?, revised_at = ? WHERE coll = ? AND key = ? AND h = ?", p.doc, p.h, at, p.coll, p.key, p.was); const chk = sql.exec("SELECT h FROM rows WHERE coll = ? AND key = ?", p.coll, p.key).toArray()[0]; if (chk && chk.h === p.h) wrote++; }
      if (plan.length && wrote) { sql.exec("UPDATE snap SET rev = rev + 1 WHERE one = 1"); this.memo = null; }
      return { ok: true, written: wrote, skipped: n.length - wrote };
    });
  }

  /* take back the open entries of these drafts (a rejection): folded ones stay, a voided one is kept */
  void(ids) {
    if (!Array.isArray(ids) || ids.some((i) => typeof i !== "string" || !ISO_ID.test(i))) return { ok: false, status: 400, error: "send draft ids" };
    const sql = this.state.storage.sql, at = this.clock();
    return this.state.storage.transactionSync(() => {
      let n = 0;
      for (const id of ids) n += sql.exec("SELECT COUNT(*) AS c FROM booked WHERE draft_id = ? AND folded_at IS NULL AND voided_at IS NULL", id).toArray()[0].c;
      for (const id of ids) sql.exec("UPDATE booked SET voided_at = ? WHERE draft_id = ? AND folded_at IS NULL AND voided_at IS NULL", at, id);
      if (n) sql.exec("UPDATE snap SET rev = rev + 1 WHERE one = 1");
      return { ok: true, voided: n };
    });
  }

  /* S2c, READ ONLY on any object: whether the first load is still inside the platform's 30 days (29, to keep off the edge).
     Counts, two times and a verdict; nothing is armed. A load's `at` is taken a moment before its commit, and the platform refuses
     a time before the database existed (live), so the first load
     is read a minute after its stamp; loads are hours apart. A refusal is answered, never thrown. */
  async window() {
    const s = this.state.storage;
    const w = s.sql.exec("SELECT MIN(at) AS first, COUNT(*) AS n FROM loads").toArray()[0];
    if (!w.n || typeof s.getBookmarkForTime !== "function") return { ok: true, loads: w.n, reachable: false };
    const first = Date.parse(w.first);
    if (!Number.isFinite(first)) return { ok: true, loads: w.n, reachable: false };
    const floor = Date.now() - 29 * DAY, since = first + 60000 >= floor ? "first" : "29 days";
    const from = Math.max(first + 60000, floor);
    try {
      const then = await s.getBookmarkForTime(from), now = await s.getCurrentBookmark();
      return { ok: true, loads: w.n, first: w.first, from: new Date(from).toISOString(), since,
        reachable: typeof then === "string" && BOOKMARK_RE.test(then) && then <= now };
    } catch (e) { return { ok: false, loads: w.n, first: w.first, error: String((e && e.message) || e).slice(0, 200) }; }
  }

  /* S2c: THE RECOVERY TEST'S VERBS, on the test object alone (see the header). `restart` aborts the object, so its own answer
     rarely arrives: the Worker's route answers for it. */
  async pitr(text) {
    if (!this.isTest()) return Response.json({ ok: false, error: "the recovery test runs on the test object alone, never the live Book" }, { status: 403 });
    let body;
    try { body = JSON.parse(text); } catch (e) { return Response.json({ ok: false, error: "not JSON" }, { status: 400 }); }
    const s = this.state.storage, verb = body && body.verb;
    if (verb === "clear") { await s.deleteAll(); this.schema(); return Response.json({ ok: true, cleared: true }); }
    if (verb === "load") {
      let p;
      try { p = await prepare(body.book, body.pricing); } catch (e) { return Response.json({ ok: false, error: String((e && e.message) || e) }, { status: 400 }); }
      return Response.json(await this.held(p, body.rev));
    }
    if (verb === "arm") {
      const bm = String(body.bookmark || "");
      if (!BOOKMARK_RE.test(bm)) return Response.json({ ok: false, error: "not a bookmark" }, { status: 400 });
      return Response.json({ ok: true, undo: await s.onNextSessionRestoreBookmark(bm) });
    }
    if (verb === "restart") { this.state.abort("the recovery test restarts the test object"); return Response.json({ ok: true, restarted: true }); }
    if (verb === "readback") {
      const loads = s.sql.exec("SELECT COUNT(*) AS c FROM loads").toArray()[0].c;
      return Response.json({ ok: true, loads, readback: await this.readback(), bookmark: await this.mark() });
    }
    return Response.json({ ok: false, error: "no such verb" }, { status: 400 });
  }

  /* The routes. Cost is in the request, never in the answer: counts, digests and bookmarks only. */
  async fetch(request) {
    const url = new URL(request.url);
    if (this.isLive()) return this.liveFetch(request, url);
    /* One Object M3: live-site answers its own three routes and nothing else; the order routes answer on the book object alone (orderFetch) */
    if (this.isLiveSite()) return this.siteFetch(request, url);
    if (url.pathname.startsWith("/o/") || url.pathname.startsWith("/orders/")) return this.orderFetch(request, url);
    if (url.pathname === "/window" && request.method === "GET") return Response.json(await this.window());
    /* S3: the reads answer on the live Book alone; the recovery test's object is never read by a reader */
    /* S4a: the booked entries' verbs answer on the live Book alone, like the reads, and are never a route of the Worker */
    if (url.pathname === "/outbox" || url.pathname === "/outbox/done" || url.pathname === "/outbox/fail") {
      if (this.isTest()) return Response.json({ ok: false, error: "not found" }, { status: 404 });
      const sql = this.state.storage.sql;
      if (url.pathname === "/outbox" && request.method === "GET") return Response.json({ ok: true, pending: sql.exec("SELECT seq, draft_id, at, tries FROM outbox WHERE sent_at IS NULL ORDER BY seq").toArray() });
      if (request.method !== "POST") return Response.json({ ok: false, error: "not found" }, { status: 404 });
      let b = null; try { b = JSON.parse(await request.text()); } catch (e) { b = null; }
      const seqs = b && Array.isArray(b.seqs) && b.seqs.length <= 500 && b.seqs.every((n) => Number.isInteger(n)) ? b.seqs : null;
      if (!seqs) return Response.json({ ok: false, error: "send seqs, a list of integers" }, { status: 400 });
      const at = this.clock(), mark = url.pathname === "/outbox/done"
        ? (n) => sql.exec("UPDATE outbox SET sent_at = ?, err = NULL WHERE seq = ? AND sent_at IS NULL", at, n)
        : (n) => sql.exec("UPDATE outbox SET tries = tries + 1, err = ? WHERE seq = ? AND sent_at IS NULL", String(b.err || "").slice(0, 200), n);
      this.state.storage.transactionSync(() => { for (const n of seqs) mark(n); });
      return Response.json({ ok: true, marked: seqs.length });
    }
    if ((url.pathname === "/events" && request.method === "GET") || ((url.pathname === "/tap" || url.pathname === "/void" || url.pathname === "/compact") && request.method === "POST") || (url.pathname === "/export" && request.method === "GET")) {
      if (this.isTest()) return Response.json({ ok: false, error: "not found" }, { status: 404 });
      if (url.pathname === "/compact") { let eb = null; if (request.method === "POST") { try { eb = JSON.parse(await request.text() || "null"); } catch (e) { eb = null; } } const r = await this.compact(url.searchParams.get("dry") === "1", eb && Array.isArray(eb.expect) ? eb.expect : undefined); return Response.json(r, { status: r.status || (r.ok ? 200 : 409) }); }
      if (url.pathname === "/export") { const r = await this.exportAll(); return Response.json(r, { status: r.status || (r.ok ? 200 : 503) }); }
      if (url.pathname === "/events" && url.searchParams.get("all") === "1") { const s = this.state.storage.sql.exec("SELECT at, rev FROM snap WHERE one = 1").toArray()[0]; return Response.json({ ok: true, at: s ? s.at : null, rev: s ? s.rev : 0, entries: this.allEvents() }); }
      if (url.pathname === "/events") { const s = this.state.storage.sql.exec("SELECT at FROM snap WHERE one = 1").toArray()[0]; return Response.json({ ok: true, at: s ? s.at : null, ids: this.events().map((e) => e.draft_id) }); }
      let body = null;
      try { body = JSON.parse(await request.text()); } catch (e) { body = null; }
      const r = url.pathname === "/tap" ? this.tap(body) : this.void(body && body.ids);
      return Response.json(r, { status: r.status || (r.ok ? 200 : 400) });
    }
    if ((url.pathname === "/read" || url.pathname === "/at" || url.pathname === "/revno") && request.method === "GET") {
      if (this.isTest()) return Response.json({ ok: false, error: "not found" }, { status: 404 });
      let out = url.pathname === "/read" ? this.readText(url.searchParams.get("base") === "1") : url.pathname === "/revno" ? this.revno() : this.snapshot();
      const map = /^(\d{1,9})(?:\.(\d{1,9}))?$/.exec(url.searchParams.get("moved") || "");   /* <entry>.<taken back>; no count is a map made when none had been */
      if (typeof out === "string" && map) out = out.slice(0, -1) + ',"moved":' + JSON.stringify(this.movedCodes(Number(map[1]), Number(map[2] || 0))) + "}";
      if (!out) return Response.json({ ok: false, error: "the Book holds no snapshot yet" }, { status: 503 });
      return typeof out === "string" ? new Response(out, { headers: { "content-type": "application/json" } }) : Response.json(out);
    }
    if ((url.pathname === "/derived" || url.pathname === "/notes") && request.method === "POST") {
      if (this.isTest()) return Response.json({ ok: false, error: "not found" }, { status: 404 });
      let vb = null;
      try { vb = JSON.parse(await request.text()); } catch (e) { vb = null; }
      const r = url.pathname === "/derived" ? await this.derived(vb) : await this.notes(vb);
      return Response.json(r, { status: r.status || (r.ok ? 200 : 400) });
    }
    const isLoad = url.pathname === "/load" && request.method === "POST", isPitr = url.pathname === "/pitr" && request.method === "POST";
    if (!isLoad && !isPitr) return Response.json({ ok: false, error: "not found" }, { status: 404 });
    const text = await request.text();
    if (text.length > MAX_LOAD_BYTES) return Response.json({ ok: false, error: "the load is too large" }, { status: 413 });
    if (isPitr) return this.pitr(text);
    let body, p;
    try { body = JSON.parse(text); p = await prepare(body && body.book, body && body.pricing, body && { v: body.v, stamped: body.stamped, derived: body.derived }); }
    catch (e) { return Response.json({ ok: false, error: String((e && e.message) || e) }, { status: 400 }); }
    /* S4a: the ids the Worker found committed among the open entries, and whether the batch was nothing but entries (the tap check's second half) */
    const folded = (url.searchParams.get("folded") || "").split(",").filter((x) => ISO_ID.test(x));
    const r = await this.held(p, body.rev, { folded, pure: url.searchParams.get("pure") === "1" });
    return Response.json(r, { status: r.ok ? 200 : 409 });
  }
}
