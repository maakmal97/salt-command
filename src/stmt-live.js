/* src/stmt-live.js: ONE ACCOUNT'S LIVE STATEMENT, BUILT AND SEALED AS IT IS READ (docs/plan-statement-on-read.md).
 *
 * The Counter asks for the account in front of it, on the keyed question it always asked (/stmt/rev, over the service binding), and the
 * Desk builds that one document from the Book as it stands and seals it to that account's public key. Nothing is stored, so nothing can
 * fall behind the Book. This Worker holds no private half and no content key: what it seals it cannot open.
 * The document is engine/statement.mjs's, the one the publish seals, drawn with the site's own marks and words (src/ob/, generated). The
 * Book's rows and its revision come from one read, so the stamp and the figures are one moment's.
 * WHAT IT WILL NOT DO. Anything it cannot be sure of answers no document and a word for why, and the Counter then serves the account by
 * the road it always had (the publish's copy, under its stamp): a username the store does not name with a key ("no account"), a code the Book's
 * roster does not hold ("not on the roster"), or a code that a registration or a rename has named since the publish made its map, or one taken
 * back since ("moved"): the code may be somebody else's by now, and its rows with it.
 * THE MAP is one value the publish writes (KV stmt-seal): each account's code and public key, and what it was made with: `fx`, the last roster entry of the
 * Book, and `voids`, how many had been taken back. It is read BEFORE the Book, which is then asked what has moved since, so a map from an older publish, or an edge's older copy of it,
 * is always caught out by the Book it is used with.
 * THE ROAD is one row in D1 (migrations/0027): kv, the old road alone; shadow, the document is built on each real open and thrown away,
 * its time logged; cloud, it is served, to the usernames in `only` where that names any and to everyone where it is empty. */
import { statementEngine } from "../engine/statement.mjs";
import STMT_SEAL from "../engine/stmt-seal.mjs";
import POSITION_ENGINE from "../engine/position.mjs";
import PRICING_RULES from "../engine/rules.mjs";
import { psymSvg, markThumbHtml, PSHAPE, MON3, PFAM, pvarOf, BOOK_INDEX } from "./ob/marks.js";
import { EN, fill } from "./ob/words.js";
import { unshape } from "./book.js";

const RULES = PRICING_RULES.RULES;
export const SEAL_KEYS = "stmt-seal";   /* KV: {v: 1, fx, voids, accounts: {username: {code, pub: {kty, crv, x, y}}}} (tools/stmt-publish.mjs keepSealKeys) */
const RULE = { holdTerm: () => RULES.holdDays, stageDays: () => ({ hide: RULES.hideDays, lock: RULES.lockDays, window: RULES.lateWindowDays }) };
const DRAW = { psymSvg, markThumbHtml, PSHAPE, MON3, PFAM, pvarOf, BOOK_INDEX, EN, fill, statementCss: () => "" };
const own = (o, k) => (o && typeof o === "object" && Object.hasOwn(o, k) ? o[k] : null);

/** the Kuala Lumpur day of a moment, the statement's own window */
export const stmtDay = (now) => new Date(now.getTime() + 8 * 3600000).toISOString().slice(0, 10);

/** One account's document over a book: { doc } the plaintext object, or null for an account with nothing to show; or { refuse }. `moved` is the Book's list. Pure. */
export function buildLive(book, moved, code, u, id, now) {
  if (typeof code !== "string" || !code || POSITION_ENGINE.isBucket(code)) return { refuse: "no account" };
  if (!Array.isArray(moved) || moved.includes(code)) return { refuse: "moved" };
  if (!Array.isArray(book.roster) || !book.roster.includes(code)) return { refuse: "not on the roster" };
  const doc = statementEngine(book, RULE, DRAW).liveStatement(code, now, u);
  return { doc: doc ? Object.assign({}, doc, { buildId: id }) : null };
}

/** The account sealed: { live } the sealed document, { none: true }, or { refuse }. `accounts` is the publish's map. */
export async function sealLive(book, moved, accounts, u, id, now) {
  const a = own(accounts, u);
  if (!a || !STMT_SEAL.isPub(a.pub)) return { refuse: "no account" };
  const b = buildLive(book, moved, a.code, u, id, now);
  if (b.refuse) return b;
  return b.doc ? { live: await STMT_SEAL.seal(a.pub, id, stmtDay(now), JSON.stringify(b.doc)) } : { none: true };
}

/** The road's row, { mode, only }; anything unreadable is the old road. */
export async function stmtRoad(db) {
  try {
    const r = await db.prepare("SELECT mode, only_users FROM stmt_road WHERE one=1").first();
    const mode = r && (r.mode === "shadow" || r.mode === "cloud") ? r.mode : "kv";
    return { mode, only: r && typeof r.only_users === "string" && r.only_users.trim() ? r.only_users.trim().split(/[ ,]+/) : null };
  } catch (e) { return { mode: "kv", only: null }; }
}
/** Whether this account's statement is served by the Desk. */
export const servedLive = (road, u) => road.mode === "cloud" && (!road.only || road.only.includes(u));

/** The publish's map, then the Book and what has moved since that map, in that order. A store that does not answer, or holds no map, throws: the old road.
 *  `read(path)` answers the Book's view and its revision (src/book-read.js fromBook). */
async function both(env, read) {
  const m = await env.SALT_QUEUE.get(SEAL_KEYS, "json");
  if (!m || m.v !== 1 || !Number.isInteger(m.fx) || m.fx < 0 || !m.accounts || typeof m.accounts !== "object") throw new Error("no map of the accounts");
  const res = await read("read?moved=" + m.fx + (Number.isInteger(m.voids) ? "." + m.voids : ""));
  if (!res) throw new Error("the Book is not bound");
  return { accounts: m.accounts, res, book: unshape(res).book };
}
/** What a fault is called where someone else may read it: never a store's own text, which a parse error quotes. */
export const faultWord = (e) => (e instanceof SyntaxError ? "a store's answer did not parse" : String((e && e.message) || "a fault").slice(0, 120));

/** One account off the live Book: { rev, live | none | refuse }. */
export async function liveOf(env, read, u, build, now = new Date()) {
  const { accounts, res, book } = await both(env, read);
  return Object.assign({ rev: res.rev }, await sealLive(book, res.moved, accounts, u, build + "." + res.rev, now));
}

/** Every account at one moment, for the publish's comparison (GET /book/statements): { id, rev, day, open, stuck, accounts: {u: {live} | {none} | {refuse}} }. */
export async function allLive(env, read, build, now) {
  const { accounts, res, book } = await both(env, read), id = build + "." + res.rev, out = {};
  for (const u of Object.keys(accounts)) out[u] = await sealLive(book, res.moved, accounts, u, id, now);
  return { id, rev: res.rev, day: stmtDay(now), open: Array.isArray(res.booked) ? res.booked.length : 0, stuck: Array.isArray(res.stuck) ? res.stuck.length : 0, accounts: out };
}
