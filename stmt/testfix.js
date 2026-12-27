/* stmt/testfix.js: HIS TEST ACCOUNTS, AND WHAT THEY SHOW (the fixture: they show
 * every feature a customer sees, EXACTLY as a customer sees it, for his acceptance tests).
 *
 * THE TEST ACCOUNT: one account he can open anywhere, that counts nowhere, and
 * that he can destroy with one tap. ITS NAME IS THE POINT: zeros are not in the alphabet a real username is drawn from,
 * so this one cannot collide with an account and cannot be arrived at by mistyping one. A SECOND, 0000-0001, stands
 * locked (a second account, not a switch): a one is outside the alphabet as well. A THIRD,
 * 0000-0002, stands fresh, with room to order (the test surface). All three open with the same
 * zeros, and their names are one list, stmt/testusers.js.
 *
 * THE FIXTURE. The publish builds an invented account for each (tools/testfix.mjs): the first open, a claim of theirs
 * waiting, every case a customer sees; the second locked, only for paying; the third fresh, two orders open and room for
 * three more. Each is sealed under its own account's key and put at
 * fixKey(u). Here it is LAID OVER that account as it is read, and never written anywhere an order, a claim or a link
 * lives: its orders are not in the order book or under order:, its claims not under aclaim:, its links not under g:.
 * So every reader that counts (the desk's reconcile, his lists, the chase, the report card) cannot see it, by
 * construction. `salt` ties it to the account it was sealed for; an account unmade and made again has a new key, and a
 * fixture sealed for the old one is not served.
 * EVERY TAP A CUSTOMER HAS WORKS ON IT: a move on an example order, a claim against the account, a link minted or
 * withdrawn, a Place (examplePlace, on every road since the test surface), each by the order book's own decide and apply,
 * written back into that account's fixture and nowhere else, a retry answered once. Salt Admin's moves on an example
 * order compose the Desk's bodies into decideDesk here too (stmt/maker.js exampleAction), and exampleReset deletes the
 * account's rows so the next read reseeds them (the test surface at /all/test). Until the first publish seals one, a claim or a link is refused, never made for real. The next
 * publish seals the examples afresh. Every move and read of an example lives in the order book's isolated fixture
 * rows (fixture_account, fixture_thread), which no real event or mark reads; a new publication resets their generation.
 * WITH NO ORDER BOOK BOUND a move on an example is refused and a read of them fails, as a customer's are: nothing falls back to the KV fixture, which holds only what the publish sealed and the links.
 */
import { customerView, claimView, ridOf, onBook, fixtureThreadMove, fixtureAccountMove, fixtureReset, joinLive, poolUnits, POOL_NO_BOOK } from "./orders.js";
import { refusal } from "./words.js";
import { cleanList } from "./paycodes.js";
import { hoursConfig } from "./hours.js";
import { booksOff } from "./books.js";

import { TEST_USER, TEST_LOCKED, TEST_FRESH, TESTS, TEST_USERS, isTest } from "./testusers.js";
export { TEST_USER, TEST_LOCKED, TEST_FRESH, TESTS, TEST_USERS, isTest };
export const TEST_PASS = "0000-0000-0000-0000";
export const FIX_VERSION = 22;   /* 22: what they sent went to an account the invented details give, so Pay opens on the one they last used; 21: a later window asked after Accept, a handover taken back and a ready order back to agreed, the order-changes plan's version 4; 19: invented pay details (a code, an account number, a JomPAY biller and Ref-1) in place of the paynum number, `pay`; 18: rice Low on stock, the restock light's fourth step; 17: the associate's card counts two first-week orders of people they brought in; 16: an order he placed on their page, Placed for you (Order as them); 15: 0000-0002 holds 15 of credit and an order 25 of it paid at our confirmation; 14: 0000-0002 a plain customer, the share of their next loyalty unit and an order that brings it; 13: the associate reward, an order that takes them over and a unit given; 12: Order again's tag, an order naming the done one it was placed again from */   /* 11: the third account, 0000-0002, fresh with room to order (the test surface); 10: two orders ready at a collection point, one moved to another; 9: an invented account number for the pay sheet, so the publish seals the fixture afresh (Phase 7b); 8: the look, asked at every sign-in; 7: his Accept for their yes, a raise and another window waiting on them, and one lapsed */
export const fixKey = (u) => "testfix:" + u;

/** The fixture for this account as read, or null: a test account's alone, and only the one it was sealed for. */
export async function fixtureOf(env, u, rec) {
  if (!isTest(u) || !rec || rec.test !== true || !rec.wrap) return null;
  let fix = null;
  try { fix = await env.STMT.get(fixKey(u), "json"); } catch (e) { fix = null; }
  return fix && fix.v === FIX_VERSION && fix.salt === rec.wrap.salt ? fix : null;
}
const fixNow = async (env, u) => (isTest(u) ? fixtureOf(env, u, await env.STMT.get("u:" + u, "json")) : null);
const keep = (env, u, fix) => env.STMT.put(fixKey(u), JSON.stringify(fix));
/* a test account with no fixture yet makes nothing real: it waits for the publish */
const soon = () => Object.assign(refusal("testSoon"), { status: 409 });

/** The account's record, u:<username>, as every customer road reads it: a test account's with its fixture over it. */
export async function accountRecord(env, u) {
  const rec = await env.STMT.get("u:" + u, "json");
  const fix = await fixtureOf(env, u, rec);
  if (!fix) return rec;
  return Object.assign({}, rec, { assoc: fix.assoc === true, env: fix.env || rec.env, live: fix.live || null, prices: fix.prices || rec.prices || null,
    card: fix.card || null });
}

/** Their orders and claims with the fixture's beside them, newest first, as GET /orders hands them over. */
export async function withExamples(env, u, orders, claims) {
  const fix = await fixNow(env, u);
  if (!fix) return { orders, claims };
  const newest = (a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0);
  const state = await exampleAccount(env, u);
  if (!state.ok) throw new Error(state.error);
  return { orders: orders.concat(state.account.orders.map(customerView)).sort(newest),
    claims: claims.concat(state.account.claims.map(claimView)).sort(newest) };
}

export async function exampleAccount(env, u, move = {}) {
  const fix = await fixNow(env, u);
  if (!fix) return Object.assign({ ok: false }, soon());
  if (!onBook(env)) return { ok: false, error: "Acceptance claim storage is unavailable.", status: 503 };
  const generation = JSON.stringify([fix.salt, fix.at || "", fix.env?.iv || ""]);
  if (move.expectedGeneration !== undefined && move.expectedGeneration !== generation)
    return { ok: false, error: "The acceptance publication changed. Preview it again.", status: 409 };
  const result = await fixtureAccountMove(env, {
    u, generation, seed: { claims: fix.claims || [], sales: fix.makerBook?.sales || [],
      orders: fix.makerOrders || fix.orders || [], pools: fix.pools || [] },
    actor: "read", ...move
  });
  return { ...result, generation, orders: result.account?.orders || [], prepared: !!fix.makerBook };
}

/** THE TEST SURFACE'S RESET: the account's fixture rows go, and its next read seeds them from the publication; Start empty, the fresh
 *  account's alone, writes one with nothing in it under the publication it stands on. Links stay in the KV fixture until the next
 *  publish (Ask 8). */
export async function exampleReset(env, u, empty = false) {
  if (!isTest(u)) return { ok: false, error: "Only a test account is reset.", status: 400 };
  if (empty && u !== TEST_FRESH) return { ok: false, error: "Start empty is the fresh account's alone.", status: 400 };
  if (!onBook(env)) return { ok: false, error: "Acceptance storage is unavailable.", status: 503 };
  const fix = empty ? await fixNow(env, u) : null;
  if (empty && !fix) return Object.assign({ ok: false }, soon());
  return fixtureReset(env, { u, empty: empty === true, ...(fix ? { generation: JSON.stringify([fix.salt, fix.at || "", fix.env?.iv || ""]) } : {}) });
}

/** An example order's id: shown by a test account alone. */
export const EXAMPLE_ID = /^[0-9]{14}-ex[a-z0-9]{2,6}$/;
export const isExample = (u, id) => isTest(u) && EXAMPLE_ID.test(String(id || ""));

/** A move of theirs on an example order, by the order book's own rules, written back into the fixture; a retry once. */
export async function exampleMove(env, u, id, action, body) {
  const result = await exampleAccount(env, u, { actor: "order", id, action, body,
    request: { id, action, body }, rid: ridOf(body) || crypto.randomUUID() });
  return result.ok ? { order: customerView(result.order) } : { error: result.error, status: result.status };
}

export async function exampleReplace(env, u, id, body) {
  const fix = await fixNow(env, u);
  if (!fix) return soon();
  if (!body || typeof body !== "object" || Array.isArray(body)
    || Object.hasOwn(body, "total") || Object.hasOwn(body, "unit"))
    return Object.assign(refusal("amendShape"), { status: 400 });
  const i = fix.orders.findIndex((order) => order.id === id);
  if (i < 0) return Object.assign(refusal("noOrder"), { status: 404 });
  const rid = ridOf(body);
  const product = (fix.prices && fix.prices.products || []).find((item) => item.product === body.product);
  const quote = product && product.sizes.find((size) => size.q === body.qty);
  if (!quote) return Object.assign(refusal("amendPrices"), { status: 409 });
  const priced = Object.assign({}, body, { total: quote.price, unit: +(quote.price / quote.q).toFixed(2) });
  const result = await exampleAccount(env, u, { actor: "replace", id, body: priced,
    digest: fix.prices?.digest || "", off: await booksOff(env), request: { id, body }, rid: rid || crypto.randomUUID() });
  return result.ok ? { order: customerView(result.order) } : { error: result.error, status: result.status,
    ...(result.code ? { code: result.code } : {}), ...(result.vars ? { vars: result.vars } : {}) };
}

/** EVERY PLACE BY A TEST ACCOUNT (the test surface, his answer; an ask alone before it): into its fixture alone, by
    decidePlace's own rules over every open order the fixture holds, the page's own count, and the Counter's hours, so a window is
    taken as on the real road; a retry once. No desk ever sees it, and no mark of the book's is moved. A moved list is answered
    with the fixture's own sealed list, as placeOrder answers a customer's. */
export async function examplePlace(env, u, body, by = "customer") {
  const fix = await fixNow(env, u);
  if (!fix) return soon();
  if (!onBook(env)) return Object.assign(refusal("askStore"), { status: 503 });
  const p = fix.prices || {};
  const result = await exampleAccount(env, u, { actor: "place", body, digest: p.digest || "", steps: p.steps || null,
    hours: await hoursConfig(env), off: by === "desk" ? null : await booksOff(env), request: body, rid: ridOf(body) || crypto.randomUUID(), by: by === "desk" ? "desk" : "customer" });
  return result.ok ? { order: result.order } : Object.assign({ error: result.error, code: result.code, vars: result.vars, status: result.status },
    result.code === "pricesMoved" ? { status: 409, prices: fix.prices || null } : {});
}

/** Their claim against a test account, into its fixture: it waits there, as a customer's waits on him; a retry once. */
export async function exampleClaim(env, u, body) {
  const fix = await fixNow(env, u);
  if (!fix) return soon();
  const result = await exampleAccount(env, u, { actor: "customer", request: body, rid: ridOf(body) || crypto.randomUUID() });
  return result.ok ? { claim: result.claim } : { error: result.error, status: result.status };
}

/** A test account's group orders, from its fixture alone (a real pool is never shown to one): the units in are the fixture's own
 *  invented others (`seedUnits`) and the live orders joined in it. [] with no fixture, and with no order book bound.
 *  One on a book he has turned off is left out unless they are in it, as poolsOf leaves a customer's; `every` is his own read. */
export async function examplePools(env, u, every = false) {
  const fix = await fixNow(env, u);
  if (!fix || !onBook(env)) return [];
  const state = await exampleAccount(env, u);
  if (!state.ok) throw new Error(state.error);
  const orders = state.account.orders, off = every ? [] : (await booksOff(env)) || [];
  return (state.account.pools || []).map((p) => {
    const mine = (p.joins || []).find((j) => j.u === u && joinLive(orders.find((o) => o.id === j.oid)));
    return Object.assign({}, p, { mine: mine ? mine.oid : null, unitsIn: +((+p.seedUnits || 0) + poolUnits(p, (uu, oid) => orders.find((o) => o.id === oid))).toFixed(3) });
  }).filter((p) => p.mine || !off.includes(p.product));
}
/** Their join on a fixture pool, by the book's own rules, in their fixture alone; a retry once. */
export async function exampleJoin(env, u, id, body) {
  const fix = await fixNow(env, u);
  if (!fix) return soon();
  if (!onBook(env)) return { error: POOL_NO_BOOK, status: 503 };
  const result = await exampleAccount(env, u, { actor: "pjoin", id, body, digest: (fix.prices && fix.prices.digest) || "", off: await booksOff(env),
    request: { id, body }, rid: ridOf(body) || crypto.randomUUID() });
  return result.ok ? { order: customerView(result.order) } : { error: result.error, status: result.status,
    ...(result.code ? { code: result.code } : {}), ...(result.vars ? { vars: result.vars } : {}) };
}

/** Step 7: the fixture's thread, or null: a test account's thread lives there alone, so the desk's Chat never lists it. */
export async function exampleThread(env, u) {
  const fix = await fixNow(env, u);
  if (!fix) return null;
  const result = await fixtureThreadMove(env, fixtureThreadArgs(u, fix, "read"));
  if (result.error) throw new Error(result.error);
  return result.thread;
}
/* chat step 2a: a line's quote (`re`, the id of the line it answers) rides with its words, whatever its shape, so the book
   refuses a wrong one here as on a customer's own road */
const reOf = (body) => body && body.re !== undefined ? { re: body.re } : {};
/* chat step 3: a photo line's id rides in place of the words, as on a real account's thread (the photo itself is never filed for a practice account) */
const picArg = (body) => Object.assign(body && body.pic !== undefined ? { pic: body.pic } : {}, body && body.pics !== undefined ? { pics: body.pics } : {},   /* chat step 5: or an album's ids */
  body && body.doc !== undefined ? { doc: body.doc } : {},   /* chat step 5 (files both ways): and a PDF's bytes sealed, so a practice account's PDF line says PDF too */
  body && body.aud !== undefined ? { aud: body.aud } : {});   /* chat step 5 (voice notes both ways): and a voice note's length, so its line says Voice note */
/* chat step 2b: a seen, either side's, and his pin carry no words and go alone, as on a real account's thread */
/* chat step 2c: an edit of a line of one's own (its words in `text` or `message`), a delete, a reaction: the line's id and what it needs, nothing else */
const lineMoveOf = (actor, body) => {
  const words = actor === "customer" ? "text" : "message";
  return body.edit !== undefined ? { edit: body.edit, [words]: body[words] } : body.del !== undefined ? { del: body.del } : { react: body.react, emoji: body.emoji };
};
const fixtureThreadArgs = (u, fix, actor, body) => ({
  u, actor, body: body && (body.edit !== undefined || body.del !== undefined || body.react !== undefined) ? lineMoveOf(actor, body)
    : body && body.seen === true ? (actor === "customer" ? { seen: true, upto: body.upto } : { seen: true, upto: body.upto, rid: ridOf(body) })
    : actor === "desk" && body && typeof body.pin === "boolean" ? { pin: body.pin, rid: ridOf(body) }
    /* Tell customers: their Announcements switch alone, and his announcement as a reply with its mark, so the book's own rules answer a practice account too */
    : actor === "customer" && body && body.annOff !== undefined ? { annOff: body.annOff }
    : actor === "customer" ? Object.assign({ text: body && body.text }, picArg(body), reOf(body))
    : body && body.noReply === true ? { noReply: true, rid: ridOf(body) } : Object.assign({ message: body && body.message, rid: ridOf(body) }, reOf(body), body && body.ann !== undefined ? { ann: body.ann } : {}),
  rid: ridOf(body),
  generation: JSON.stringify([fix.salt, fix.at || "", fix.env && fix.env.iv || ""]),
  seed: fix.thread || null
});
/** A line of theirs on a test account's thread, into its fixture by the book's own rules; a retry once. */
export async function exampleSay(env, u, body) {
  const fix = await fixNow(env, u);
  if (!fix) return soon();
  return fixtureThreadMove(env, fixtureThreadArgs(u, fix, "customer", body));
}

export async function exampleDeskSay(env, u, body) {
  if (!onBook(env)) return Object.assign(refusal("threadOff"), { status: 503 });
  const fix = await fixNow(env, u);
  if (!fix) return soon();
  return fixtureThreadMove(env, fixtureThreadArgs(u, fix, "desk", body));
}

/** The INVENTED pay details the sheet shows a test account: the fixture's `pay` = {accounts: [{key, payload, acct, bank, biller, ref1}], down: {key: bool}},
 *  the accounts through the same whitelist as Salt QR's file (a payload must still pass its checksum), `down` only real booleans, and
 *  {accounts: [], down: null} with no fixture. Salt QR is never read for a test account, so none of his payloads, numbers or codes can reach one. */
export async function examplePay(env, u) {
  const fix = await fixNow(env, u), p = fix && fix.pay && typeof fix.pay === "object" ? fix.pay : null;
  if (!p) return { accounts: [], down: null };
  const down = {};
  if (p.down && typeof p.down === "object" && !Array.isArray(p.down)) for (const k of Object.keys(p.down)) if (typeof p.down[k] === "boolean") down[k] = p.down[k];
  return { accounts: cleanList(p.accounts), down };
}

/** THE TEST ACCOUNTS' COLLECTION POINT, invented and never one of his: "Z9" and "Z8", on public squares.
 *  Salt Admin offers it, and only it, at Ready on an example order, and stmt/maker.js resolves an example order's point from it,
 *  so no real point's place is ever written into a fixture. */
export const EXAMPLE_POINTS = Object.freeze([Object.freeze({ code: "Z9", lat: 3.14786, lng: 101.69369 }), Object.freeze({ code: "Z8", lat: 3.1579, lng: 101.7123 })]);

/** The fixture's bulletin, for a test account while he has none of his own set. */
export async function exampleBulletin(env, u) {
  const fix = await fixNow(env, u);
  return (fix && fix.bulletin) || null;
}
