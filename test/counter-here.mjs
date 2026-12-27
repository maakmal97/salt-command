/* test/counter-here.mjs: COUNTER IS HERE. A line at the
 * head of each customer's messages on Salt Counter, under the name Counter: Here now while his Salt Admin is open and showing, told over the live
 * sockets and kept nowhere; else, while the Counter is open, his usual reply time, measured each hour; while it is closed, when it opens. His switch
 * under Shop's Now turns it off. Each check is red under its own mutation (test/counter-here.mutations.json). Every code, name and word is invented.
 *  A. the book
 *   1  his here note reaches every customer's socket as {k:"here", on:true}, none of his own, strikes nothing, appends nothing, and keeps its moment on
 *      his socket's attachment alone
 *   2  a second on sooner than HERE_GAP_MS from that socket is dropped, relaying and striking nothing; at the gap it goes again
 *   3  his off says on while another socket of his is here, off once none is; an off is never dropped; a customer's socket past its session is closed
 *   4  a customer's socket opened while he is here is told so after its hello; one opened HERE_MS after his last word is told nothing
 *   5  anything else of that kind is a strike and relays nothing: from a customer, not JSON, another kind, on not true or false, a key more or short,
 *      a list, past HERE_MAX; the third closes the socket
 *   6  a socket of his that closes or fails while it said he was here tells every customer he is not; one stale or not here tells nothing; the closing
 *      socket is never counted
 *  B. the measure
 *   7  a wait runs from their first line after his last to his next line in that conversation; an announcement answers nothing; his No reply needed,
 *      his reaction and a move of his on an order end it unmeasured; a line and a move at one moment take the line first
 *   8  the median of the last 30 by his reply, in open minutes, up to the next 5, never under 5; both moments in the weekly hours; nine is nothing;
 *      test accounts and group orders left out
 *   9  what /hours carries: {mins, n} while under three hours old and whole; nothing at all while his switch is off
 *  10  GET /hours carries presence with the reply time alone, none while his switch is off, and answers when the store cannot be read
 *  11  the hourly cron files it over every order and every thread; a throw in it is logged and skips neither the confirm time nor the chase
 *  12  his route: GET reads the switch and the filed figure, POST {on} alone sets it, anything else is refused, the practice surface has no such route
 *  C. Salt Counter
 *  13  the head stands straight before their lines, Counter its title, hidden while /hours carries no presence, even on his here note
 *  14  open: Here now while his word stands, his usual reply time when it goes, by his off or HERE_KEEP_MS after his last word; nothing measured and
 *      not here, the head hides
 *  15  closed: Back at the time it opens, with the day when it is not today, Closed now with none; here or not
 *  D. Salt Admin
 *  16  once the socket says hello and the switch reads on, the page tells the book he is here, again every minute, reading the switch at most every
 *      five minutes; hidden it says he is not and then nothing; shown again it says he is; the switch read off, it says he is not and stops
 *  17  What customers see holds Their messages: one Switch and the reply time; the Switch posts {on} and the page tells the book at once */
import { webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import { HERE_MS, HERE_GAP_MS, HERE_MAX, hereOf } from "../stmt/orderbook.js";
import { orderBook, liveSeam } from "./orderbook-harness.mjs";
import { richOwnerPage, byAct } from "./maker-act.mjs";
import { installSockets, clockOf } from "./live-fakes.mjs";
import * as C from "../tools/stmt-crypto.mjs";
import { signIns } from "./signins-harness.mjs";
const A = "abcd-efgh", B = "jkmn-pqrs", D = "tvwx-yz23";
const J = JSON.stringify, t = (n) => (n ? n.textContent.replace(/\s+/g, " ").trim() : "");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OWNER_ID = { email: (readFileSync(new URL("../stmt/maker.js", import.meta.url), "utf8").match(/const OWNER_EMAIL = "([^"]+)"/) || [])[1] };

class KV {
  constructor(refuse = () => false) { this.m = new Map(); this.refuse = refuse; }
  async put(k, v) { if (this.refuse("put", k)) throw new Error("fixture: the store refused " + k); this.m.set(k, v); }
  async get(k, type) { if (this.refuse("get", k)) throw new Error("fixture: the store refused " + k); if (!this.m.has(k)) return null; const raw = this.m.get(k); return type === "json" ? JSON.parse(raw) : raw; }
  async delete(k) { this.m.delete(k); }
  async list({ prefix = "" } = {}) { return { keys: [...this.m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; }
}

export async function run({ ok, pageWork }) {
  try { await book(ok); } catch (e) { ok(false, "the book stopped on an error: " + (e && e.stack)); }
  try { await measure(ok); } catch (e) { ok(false, "the measure stopped on an error: " + (e && e.stack)); }
  try { await counterPage(ok, pageWork); } catch (e) { ok(false, "Salt Counter stopped on an error: " + (e && e.stack)); }
  try { await ownerPage(ok, pageWork); } catch (e) { ok(false, "Salt Admin stopped on an error: " + (e && e.stack)); }
}

/* ---------------- A. the book ---------------- */
async function book(ok) {
  const realNow = Date.now, base = realNow();
  let shift = 0;
  Date.now = () => base + shift;
  const harness = orderBook({}), made = liveSeam(harness.book);
  const ON = J({ k: "here", on: true }), OFF = J({ k: "here", on: false });
  try {
    const open = async (q) => { const before = made.length; await harness.book.fetch(new Request("https://orderbook/live?" + q, { headers: { Upgrade: "websocket" } })); return made.length > before ? made[made.length - 1] : null; };
    const evs = () => harness.db.prepare("SELECT count(*) n FROM ev").get().n;
    const a1 = await open("as=c&u=" + A), a2 = await open("as=c&u=" + A), b1 = await open("as=c&u=" + B), o1 = await open("as=owner"), o2 = await open("as=owner");
    const all = [a1, a2, b1, o1, o2], clear = () => all.forEach((w) => { w.sent.length = 0; });
    const said = (w) => w.kinds().filter((m) => m && m.k !== "hello");
    const told = (on, ws = [a1, a2, b1]) => ws.every((w) => J(said(w)) === J([{ k: "here", on }]));
    const ev0 = evs();
    clear();
    /* 1 */
    harness.book.webSocketMessage(o1, ON);
    ok(told(true) && o1.sent.length === 0 && o2.sent.length === 0 && o1.att.here === base && !o2.att.here && !o1.att.strikes && !o1.closed && evs() === ev0
      && [a1, a2, b1].every((w) => w.att.here === undefined),
      "A1 his here note reaches every customer's socket as a kind, none of his own, strikes nothing, appends nothing, its moment on his socket alone: " + J([a1.sent, o2.sent, o1.att, evs() - ev0]));
    /* 2 */
    clear(); shift += HERE_GAP_MS - 1;
    harness.book.webSocketMessage(o1, ON);
    const soon = [a1.sent.length, o1.att.strikes || 0, o1.att.here === base];
    shift += 1;
    harness.book.webSocketMessage(o1, ON);
    ok(J(soon) === J([0, 0, true]) && told(true) && o1.att.here === base + HERE_GAP_MS && !o1.att.strikes,
      "A2 a second on sooner than " + HERE_GAP_MS + " ms from that socket is dropped, relaying and striking nothing; at the gap it goes again: " + J([soon, a1.sent, o1.att]));
    /* 3 */
    clear(); harness.book.webSocketMessage(o2, ON);
    const both = told(true);
    clear(); harness.book.webSocketMessage(o1, OFF);
    const oneLeft = [told(true), o1.att.here];
    clear(); harness.book.webSocketMessage(o2, OFF);   /* straight after its on: an off is never held by the gap */
    const none = [told(false), o2.att.here];
    clear();
    a2.serializeAttachment({ ...a2.deserializeAttachment(), exp: Date.now() - 1 });
    shift += HERE_GAP_MS; harness.book.webSocketMessage(o1, ON);
    ok(both && J(oneLeft) === J([true, 0]) && J(none) === J([true, 0]) && told(true, [a1, b1]) && a2.closed && a2.closed.code === 1008 && /session/.test(a2.closed.reason) && a2.sent.length === 0,
      "A3 his off says on while another socket of his is here and off once none is, never held by the gap; a customer's socket past its session is closed instead: " + J([both, oneLeft, none, a2.closed, a1.sent]));
    /* 4 */
    const here1 = o1.att.here;
    const c1 = await open("as=c&u=" + D);
    shift = here1 - base + HERE_MS - 1;
    const c2 = await open("as=c&u=" + D);
    shift += 1;
    const c3 = await open("as=c&u=" + D);
    ok(J(c1.kinds()) === J([{ k: "hello" }, { k: "here", on: true, ms: HERE_MS }]) && J(c2.kinds()) === J([{ k: "hello" }, { k: "here", on: true, ms: 1 }]) && J(c3.kinds()) === J([{ k: "hello" }]),
      "A4 a customer's socket opened while he is here is told so after its hello, with how long his word still stands, up to " + HERE_MS + " ms after his last word, and nothing at it: " + J([c1.kinds(), c2.kinds(), c3.kinds()]));
    /* 5 */
    const bad = [["not JSON", "here"], ["another kind", J({ k: "there", on: true })], ["on as words", J({ k: "here", on: "true" })], ["on as a number", J({ k: "here", on: 1 })],
      ["a key more", J({ k: "here", on: true, u: A })], ["a key short", J({ k: "here" })], ["a list", J(["here", true])], ["null", "null"], ["past the bound", ON + " ".repeat(HERE_MAX)]];
    const failed = bad.filter(([, m]) => hereOf({ r: "owner" }, m) !== null).map(([n]) => n);
    const fromThem = [hereOf({ r: "c", u: A }, ON), hereOf(null, ON), hereOf({ r: "x" }, ON), hereOf({ r: "owner" }, 7)];
    const good = [hereOf({ r: "owner" }, ON), hereOf({ r: "owner" }, OFF), hereOf({ r: "owner" }, ON + " ".repeat(HERE_MAX - ON.length))];
    clear(); [c1, c2, c3].forEach((w) => { w.sent.length = 0; });
    shift += HERE_GAP_MS;
    harness.book.webSocketMessage(b1, ON); harness.book.webSocketMessage(b1, OFF);
    const twoStrikes = [b1.closed, b1.att.strikes, [a1, c1, o1, o2].every((w) => w.sent.length === 0)];
    harness.book.webSocketMessage(o2, J({ k: "here", on: "yes" }));
    const ownerStrike = [o2.att.strikes, o2.att.here, [a1, c1].every((w) => w.sent.length === 0)];
    harness.book.webSocketMessage(b1, J({ k: "here", on: true, x: 1 }));
    ok(failed.length === 0 && J(fromThem) === J([null, null, null, null]) && J(good) === J([{ on: true }, { on: false }, { on: true }])
      && J(twoStrikes) === J([null, 2, true]) && J(ownerStrike) === J([1, 0, true]) && b1.closed && b1.closed.code === 1008 && evs() === ev0,
      "A5 any other note of that kind, or one from a customer's socket, is a strike and relays nothing; the third closes the socket; nothing is appended: " + J([failed, fromThem, good, twoStrikes, ownerStrike, b1.closed]));
    /* 6 */
    clear(); [c1, c2, c3].forEach((w) => { w.sent.length = 0; });
    shift += HERE_GAP_MS;
    harness.book.webSocketMessage(o2, ON);
    const now6 = Date.now();
    const goneRead = [harness.book.hereNow(now6), harness.book.hereNow(now6, o2), harness.book.hereNow(now6, o1)];
    clear(); [c1, c2, c3].forEach((w) => { w.sent.length = 0; });
    harness.book.webSocketClose(o1, 1001);   /* o1's word is stale by now: its close tells nothing */
    const staleClose = [a1.sent.length, c1.sent.length, !!o1.closed];
    harness.book.webSocketClose(c3, 1001);   /* a customer's socket closing tells nothing either */
    const theirClose = a1.sent.length;
    harness.book.webSocketClose(o2, 1001);
    const closed = [told(false, [a1, c1, c2]), !!o2.closed];
    clear(); [c1, c2].forEach((w) => { w.sent.length = 0; });
    const o3 = await open("as=owner");
    harness.book.webSocketMessage(o3, ON);
    clear(); [c1, c2].forEach((w) => { w.sent.length = 0; });
    harness.book.webSocketError(o3);
    const failedSock = [told(false, [a1, c1, c2]), o3.closed && o3.closed.code];
    ok(J(goneRead) === J([true, false, true]) && J(staleClose) === J([0, 0, true]) && theirClose === 0 && J(closed) === J([true, true]) && J(failedSock) === J([true, 1011]),
      "A6 a socket of his that closes or fails while it said he was here tells every customer he is not; one whose word is stale, or a customer's, tells nothing; the closing socket is never counted: "
      + J([goneRead, staleClose, theirClose, closed, failedSock]));
  } finally { Date.now = realNow; made.restore(); }
}

/* ---------------- B. the measure ---------------- */
async function measure(ok) {
  const P = await import("../stmt/presence.js");
  const { TEST_USERS } = await import("../stmt/testusers.js");
  /* the Counter open 09:00 to 18:00 Kuala Lumpur, every day: 01:00 to 10:00 UTC */
  const WEEK = { days: Array.from({ length: 7 }, () => ({ open: "09:00", close: "18:00" })) };
  const T0 = Date.parse("2026-10-12T01:30:00Z"), M = 60000, iso = (x) => (typeof x === "string" ? x : new Date(x).toISOString());
  const th = (at, x = {}) => Object.assign({ at: iso(at), by: "customer", text: "When is it ready?" }, x), hi = (at, x = {}) => Object.assign({ at: iso(at), by: "desk", text: "Ready at two." }, x);
  /* one conversation a wait of `mins` from `from`, an hour apart a day, six a day */
  const conv = (u, from, mins) => ({ u, msgs: [th(from), hi(from + mins * M)] });
  const many = (mins, u = A, start = T0) => mins.map((m, k) => conv(u, start + Math.floor(k / 6) * 86400000 + (k % 6) * 3600000, m));
  const cfg = { schedule: WEEK };
  /* 7 */
  const w = (c) => J(P.waitsOf(c).map(([a, b]) => [(a - T0) / M, (b - T0) / M]));
  const cases = [
    ["their two lines, then his", { msgs: [th(T0), th(T0 + 2 * M), hi(T0 + 12 * M)] }, [[0, 12]]],
    ["an announcement between", { msgs: [th(T0), hi(T0 + M, { ann: "a-1" }), hi(T0 + 20 * M)] }, [[0, 20]]],
    ["his No reply needed", { quiet: iso(T0 + 5 * M), msgs: [th(T0), th(T0 + 5 * M), hi(T0 + 30 * M), th(T0 + 40 * M), hi(T0 + 45 * M)] }, [[40, 45]]],
    ["his reaction", { msgs: [th(T0, { rx: { desk: "\u{1F44D}" } }), hi(T0 + 10 * M)] }, []],
    ["their reaction only", { msgs: [th(T0, { rx: { customer: "\u{1F44D}" } }), hi(T0 + 10 * M)] }, [[0, 10]]],
    ["a move of his", { msgs: [th(T0), hi(T0 + 60 * M)], history: [{ at: iso(T0 - M), status: "placed", by: "customer" }, { at: iso(T0 + 10 * M), status: "acknowledged", by: "desk" }] }, []],
    ["a move of theirs", { msgs: [th(T0), hi(T0 + 15 * M)], history: [{ at: iso(T0 + 5 * M), status: "cancelled", by: "customer" }] }, [[0, 15]]],
    ["a line and a move at one moment", { msgs: [th(T0), hi(T0 + 10 * M)], history: [{ at: iso(T0 + 10 * M), status: "acknowledged", by: "desk" }] }, [[0, 10]]],
    ["his line first, then a photo of his", { msgs: [hi(T0), th(T0 + 5 * M), hi(T0 + 8 * M, { text: "", pic: "p-1" })] }, [[5, 8]]],
    ["a line with no moment", { msgs: [th("soon"), th(T0), hi(T0 + 3 * M)] }, [[0, 3]]]
  ].map(([n, c, want]) => [n, w(c), J(want)]).filter(([, got, want]) => got !== want);
  ok(cases.length === 0 && J(P.waitsOf(null)) === "[]" && J(P.waitsOf({ msgs: "x" })) === "[]",
    "B7 a wait runs from their first line after his last to his next line; an announcement answers nothing; his No reply needed, his reaction and a move of his end it unmeasured; "
    + "a line and a move at one moment take the line first: " + J(cases));
  /* 8 */
  const odd = P.replyWithin(many([1, 1, 1, 1, 1, 6, 20, 20, 20, 20, 20]), cfg), even = P.replyWithin(many([1, 1, 1, 1, 4, 8, 20, 20, 20, 20]), cfg);
  const zero = P.replyWithin(many(Array(10).fill(0)), cfg), nine = P.replyWithin(many(Array(9).fill(10)), cfg);
  const steps = [0, 4, 5, 6, 11, 15].map(P.stepUp).join();
  const left = P.replyWithin(many(Array(10).fill(10)).concat(many(Array(5).fill(200), TEST_USERS[0]), [Object.assign(conv(A, T0, 300), { kind: "pool" }), Object.assign(conv(A, T0, 300), { pool: "p-1" })]), cfg);
  /* out of hours: their line at 08:50 or his at 18:10 is left out */
  const out = P.replyWithin(many(Array(10).fill(10)).concat([conv(A, Date.parse("2026-10-12T00:50:00Z"), 30), conv(A, Date.parse("2026-10-12T09:50:00Z"), 20)]), cfg);
  /* a night closed between: 17:50 to 09:10 the next morning is 20 open minutes */
  const night = P.replyWithin(Array.from({ length: 10 }, (_, k) => conv(A, Date.parse("2026-10-12T09:50:00Z") + k * 86400000, 920)), cfg);
  /* the last 30 by his reply: 30 newer of 10, 30 older of 100 */
  const last = P.replyWithin(many(Array(30).fill(100)).concat(many(Array(30).fill(10), A, T0 + 20 * 86400000)), cfg);
  ok(J(odd) === J({ mins: 10, n: 11 }) && J(even) === J({ mins: 10, n: 10 }) && J(zero) === J({ mins: 5, n: 10 }) && nine === null && steps === "5,5,5,10,15,15"
    && J(left) === J({ mins: 10, n: 10 }) && J(out) === J({ mins: 10, n: 10 }) && J(night) === J({ mins: 20, n: 10 }) && J(last) === J({ mins: 10, n: 30 }),
    "B8 the median of the last 30 by his reply, in open minutes, up to the next 5 and never under 5, both moments in hours; nine is nothing; test accounts and group orders left out: "
    + J([odd, even, zero, nine, steps, left, out, night, last]));
  /* 9 */
  const now = Date.now(), fresh = { mins: 10, n: 12, at: iso(now - 3600000), extra: "x" };
  const views = [P.replyView(fresh, now), P.replyView({ ...fresh, at: iso(now - 3 * 3600000 - 1000) }, now), P.replyView({ ...fresh, at: iso(now + 120000) }, now),
    P.replyView({ ...fresh, mins: 7 }, now), P.replyView({ ...fresh, mins: 0 }, now), P.replyView({ ...fresh, n: 9 }, now), P.replyView({ ...fresh, n: 31 }, now),
    P.replyView({ ...fresh, n: "12" }, now), P.replyView({ mins: 10, n: 12 }, now), P.replyView(null, now)];
  const pv = [P.presenceView(null, fresh, now), P.presenceView("2026-12-21T01:00:00.000Z", fresh, now), P.presenceView(null, { n: 0, at: iso(now) }, now)];
  ok(J(views) === J([{ mins: 10, n: 12 }, null, null, null, null, null, null, null, null, null]) && J(pv) === J([{ presence: { reply: { mins: 10, n: 12 } } }, {}, { presence: {} }]),
    "B9 /hours carries {mins, n} while under three hours old and whole, and nothing at all while his switch is off: " + J([views, pv]));
  /* 10 */
  const stmtW = (await import("../stmt/" + "worker.js")).default;
  const kp = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const envOf = async (kv, bk) => ({ ORDERBOOK: bk.ns, STMT: kv, SIGNINS: signIns(kv), STMT_VAPID_PUBLIC_KEY: "pubc", STMT_VAPID_PRIVATE_JWK: J(await webcrypto.subtle.exportKey("jwk", kp.privateKey)), STMT_VAPID_SUBJECT: "mailto:a@b.test" });
  const hoursOf = async (env) => (await (await stmtW.fetch(new Request("https://counter.fixture.test/hours"), env, { waitUntil() {} })).json());
  const kv1 = new KV(), env1 = await envOf(kv1, orderBook({}));
  await kv1.put("maker:hours", J({ schedule: WEEK }));
  await kv1.put("reply:within", J(fresh));
  const h1 = await hoursOf(env1);
  await kv1.put("reply:within", J({ n: 4, at: iso(now) }));
  const h2 = await hoursOf(env1);
  await kv1.put("presence:off", iso(now));
  const h3 = await hoursOf(env1);
  const kv2 = new KV((op, k) => op === "get" && /^(presence|reply):/.test(k)), env2 = await envOf(kv2, orderBook({}));
  const h4 = await hoursOf(env2);
  ok(J(h1.presence) === J({ reply: { mins: 10, n: 12 } }) && J(h2.presence) === J({}) && !("presence" in h3) && typeof h3.open === "boolean" && !("presence" in h4) && typeof h4.open === "boolean",
    "B10 GET /hours carries presence with the reply time alone, an empty presence with none measured, none while his switch is off, and answers when the store cannot be read: " + J([h1.presence, h2.presence, h3.presence, h4]));
  /* 11 */
  const logs = [], hits = [], realFetch = globalThis.fetch;
  const tick = async (at, env) => {
    const waits = [], realLog = console.log;
    console.log = (...x) => { logs.push(x.join(" ")); };
    try { await stmtW.scheduled({ cron: "0 * * * *", scheduledTime: Date.parse(at) }, env, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits); }
    finally { console.log = realLog; }
  };
  globalThis.fetch = async (url) => { hits.push(String(url)); return new Response("", { status: 201 }); };
  try {
    /* ten orders a wait of 10 minutes each, a thread of two more, and a test account's of 300 left out */
    const kv = new KV((op, k) => op === "put" && k === "confirm:within"), bk = orderBook({}), env = await envOf(kv, bk);
    await kv.put("maker:hours", J({ schedule: WEEK }));
    many(Array(10).fill(10)).concat(many([300], TEST_USERS[0])).forEach((c, k) => {
      const id = "20261012" + String(100000 + k) + "-h" + k, at = c.msgs[0].at;
      bk.book.append(null, c.u, id, { kind: "copy", at, order: { id, u: c.u, at, status: "placed", qty: 1, total: 100, history: [{ at, status: "placed", by: "customer" }], msgs: c.msgs } }, null);
    });
    const thread = { id: "thread", u: B, kind: "thread", at: iso(T0), msgs: [th(T0 + 86400000), hi(T0 + 86400000 + 10 * M), th(T0 + 2 * 86400000), hi(T0 + 2 * 86400000 + 10 * M)] };
    bk.db.prepare("INSERT INTO thr (u, oid, at, doc) VALUES (?,?,?,?)").run(B, "thread", thread.at, J(thread));
    await tick("2026-10-20T17:00:00Z", env);    /* 01:00 MYT: no chase slot; the confirm time's own write refused */
    const filed = await kv.get("reply:within", "json");
    const confirmFailed = logs.some((l) => /^confirm FAILED/.test(l));
    const kv3 = new KV((op, k) => op === "put" && k === "reply:within"), bk3 = orderBook({}), env3 = await envOf(kv3, bk3);
    bk3.book.append(null, "aaaa-bbbb", "20261019000000-a1", { kind: "copy", at: "2026-10-19T02:00:00Z", order: { id: "20261019000000-a1", u: "aaaa-bbbb", at: "2026-10-19T02:00:00Z", status: "acknowledged", qty: 2, total: 200,
      delivery: 0, paid: 50, moved: 2, movedOn: "2026-10-19", rateAsk: "2026-10-19T12:00:00Z",
      history: [{ at: "2026-10-19T02:00:00Z", status: "placed" }, { at: "2026-10-19T02:30:00Z", status: "acknowledged" }] } }, null);
    await kv3.put("push:aaaa-bbbb:aa11", J({ endpoint: "https://push.example/aaaa-bbbb", at: "2026-10-19T00:00:00Z" }));
    logs.length = 0;
    await tick("2026-10-20T02:00:00Z", env3);   /* 10:00 MYT, a chase slot; the reply time's write refused */
    ok(filed && filed.mins === 10 && filed.n === 12 && filed.at === "2026-10-20T17:00:00.000Z" && confirmFailed
      && logs.some((l) => /^reply time FAILED/.test(l)) && hits.includes("https://push.example/aaaa-bbbb") && !(await kv3.get("reply:within")) && !!(await kv3.get("confirm:within")),
      "B11 the hourly cron files the reply time over every order and every thread, test accounts left out; a throw in either measure is logged and skips neither the other nor the chase: "
      + J([filed, confirmFailed, logs.map((l) => l.slice(0, 30)), hits]));
  } finally { globalThis.fetch = realFetch; }
  /* 12 */
  const { handleMaker } = await import("../stmt/maker.js");
  const kv4 = new KV(), env4 = { STMT: kv4, SIGNINS: signIns(kv4) };
  await kv4.put("reply:within", J({ mins: 15, n: 20, at: "2026-12-21T01:00:00.000Z" }));
  const call = async (method, body, path = "/all/maker/presence", opts) => {
    const r = await handleMaker(new Request("https://counter.test" + (opts ? "/all/test/maker/presence" : path), { method, body: body === undefined ? undefined : typeof body === "string" ? body : J(body), headers: { "content-type": "application/json" } }), env4, path, OWNER_ID, opts);
    return [r.status, await r.json()];
  };
  const g1 = await call("GET");
  const p1 = await call("POST", { on: false }), offAt = await kv4.get("presence:off");
  const g2 = await call("GET");
  const p2 = await call("POST", { on: true }), offAfter = await kv4.get("presence:off");
  const refused = [await call("POST", { on: "no" }), await call("POST", { on: false, x: 1 }), await call("POST", {}), await call("PUT", { on: true })].map(([s, b]) => [s, b.ok]);
  const stillOn = await kv4.get("presence:off");
  const practice = await call("GET", undefined, "/all/maker/presence", { test: true });
  const stranger = await handleMaker(new Request("https://counter.test/all/maker/presence"), env4, "/all/maker/presence", { email: "someone@example.test" });
  ok(J(g1) === J([200, { ok: true, presence: { on: true, reply: { mins: 15, n: 20, at: "2026-12-21T01:00:00.000Z" } } }]) && p1[0] === 200 && p1[1].presence.on === false && /^\d{4}-\d\d-\d\dT/.test(String(offAt))
    && g2[1].presence.on === false && p2[1].presence.on === true && offAfter === null && J(refused) === J([[400, false], [400, false], [400, false], [405, false]]) && stillOn === null
    && practice[0] === 404 && stranger.status === 403,
    "B12 his route: GET reads the switch and the filed figure, POST {on} alone sets it at once, anything else is refused and changes nothing; the practice surface has no such route: "
    + J([g1, p1, offAt, g2[1], p2[1], offAfter, refused, practice, stranger.status]));
}

/* ---------------- C. Salt Counter ---------------- */
async function counterPage(ok, pageWork) {
  const P = await import("../stmt/page.js");
  const { JSDOM } = await import("jsdom");
  const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await sleep(15); return !!f(); };
  const answer = (status, j) => ({ ok: status < 300, status, json: async () => j });
  const u = A, pass = "fixture-pass-hr", ck = await C.contentKey("test-secret", u);
  const prices = { at: new Date().toISOString(), week: { monday: "2026-12-14", label: "14 to 20 Dec 2026" }, soon: [], products: [{ product: "salt", unit: "unit", basis: "yours", rate: 10, orders: 1, sizes: [{ q: 1, price: 10 }] }] };
  const opened = { ok: true, assoc: false, wrap: await C.wrapKey(pass, ck), session: "sess-hr-abcdefghij", liveStatus: "none",
    env: await C.encryptWith(ck, J({ statements: [] })), prices: await C.encryptWith(ck, J(prices)) };
  const TH = { at: new Date(Date.now() - 600000).toISOString(), seen: {}, msgs: [{ at: new Date(Date.now() - 600000).toISOString(), by: "desk", text: "Open until five." }] };
  let hours = { ok: true, open: true, nextChange: null };
  const socks = [];
  let clock, shift = 0;
  const dom = new JSDOM(P.landingPage(u, "nhr", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
    try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
    win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = function () {};
    const now = win.Date.now.bind(win.Date); win.Date.now = () => now() + shift;
    installSockets(win, socks); clock = clockOf(win);
    win.fetch = async (path, init) => {
      const r = String(path), m = (init && init.method) || "GET";
      if (r === "/open" || r === "/account") return answer(200, opened);
      if (r === "/orders" && m === "GET") return answer(200, { ok: true, orders: [], claims: [], thread: JSON.parse(J(TH)) });
      if (r === "/thread" && m === "GET") return answer(200, { ok: true, thread: JSON.parse(J(TH)) });
      if (r === "/pools") return answer(200, { ok: true, pools: [] });
      if (r === "/hours") return answer(200, JSON.parse(J(hours)));
      return answer(200, { ok: true });
    };
    pageWork(win);
  } });
  const w = dom.window, d = w.document;
  try {
    d.getElementById("un").value = u; d.getElementById("pw").value = pass;
    d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
    await until(() => !d.getElementById("tabs").hidden && socks.length === 1);
    let s = socks[0];
    const opener = d.querySelector('#aGlance [data-glance="thread"]') || d.querySelector("#hThread [data-thread]");
    if (opener) opener.click();
    await until(() => !d.getElementById("thSheet").hidden && d.querySelectorAll("#thLog li.amb-msg").length === 1);
    const head = () => d.getElementById("thHead"), sub = () => d.getElementById("thHere");
    const state = () => [head().hidden, t(sub())];
    /* the hours read again as the page's poll does */
    const reread = async (h) => { hours = h; const was = J(state()); clock.ints.filter((i) => !i.off && i.f.name === "refresh").forEach((i) => i.f()); await until(() => J(state()) !== was, 60); await sleep(30); };
    /* 13 */
    const placed = !!head() && head().tagName === "HEADER" && head().className === "amb-thread__head" && head().nextElementSibling === d.getElementById("thLog")
      && head().parentElement === d.getElementById("thBody") && t(head().querySelector(".amb-thread__who > h3.amb-thread__title")) === "Counter"
      && head().querySelector(".amb-thread__who > p.amb-thread__sub") === sub();
    s.open(); s.receive({ k: "hello" });
    clock.capture = true; s.receive({ k: "here", on: true }); clock.capture = false;
    const offSwitch = state();
    ok(placed && J(offSwitch) === J([true, ""]),
      "C13 the head stands straight before their lines, Counter its title, and hides while /hours carries no presence, even on his here note: " + J([placed, offSwitch, head() && head().outerHTML.slice(0, 160)]));
    /* 14 */
    await reread({ ok: true, open: true, nextChange: null, presence: { reply: { mins: 10, n: 12 } } });
    const hereKept = state();
    s.receive({ k: "here", on: false });
    const offNote = state();
    clock.capture = true; s.receive({ k: "here", on: true }); clock.capture = false;
    const hereAgain = state();
    const lapse = clock.touts.filter((x) => !x.off && x.ms === 150050);
    shift += 149000; lapse.forEach((x) => { x.off = false; clock.fire(x); });
    const at149 = state();
    shift += 1100; lapse.forEach((x) => { x.off = false; clock.fire(x); });
    const at150 = state();
    /* a socket that opens while he is here is told how long his word still stands: kept that long, never past the page's own 150 s */
    clock.capture = true; s.receive({ k: "here", on: true, ms: 30000 }); clock.capture = false;
    const joinTold = state(), joinLapse = clock.touts.filter((x) => !x.off && x.ms === 30050);
    shift += 30100; joinLapse.forEach((x) => { x.off = false; clock.fire(x); });
    const joinGone = state(), t0 = clock.touts.length;
    clock.capture = true; s.receive({ k: "here", on: true, ms: 9e9 }); clock.capture = false;
    const capped = clock.touts.slice(t0).map((x) => x.ms);
    /* the socket lost while he is here: the word stands to its lapse, and a socket made again starts with none, the book saying it again if it stands */
    clock.capture = true; s.drop(); const retry = clock.pending(1000); clock.capture = false;
    const dropped = state();
    retry.forEach((x) => clock.fire(x));
    s = socks[socks.length - 1]; s.open(); s.receive({ k: "hello" });
    const remade = [state(), socks.length];
    const join = [joinTold, joinLapse.length, joinGone, capped, dropped, remade];
    await reread({ ok: true, open: true, nextChange: null, presence: { reply: { mins: 75, n: 30 } } });
    const longer = state();
    await reread({ ok: true, open: true, nextChange: null, presence: {} });
    const noneMeasured = state();
    ok(J(hereKept) === J([false, "Here now"]) && J(offNote) === J([false, "Usually replies within 10 minutes"]) && J(hereAgain) === J([false, "Here now"]) && lapse.length === 2
      && J(at149) === J([false, "Here now"]) && J(at150) === J([false, "Usually replies within 10 minutes"]) && J(longer) === J([false, "Usually replies within 1 hour 15 minutes"])
      && J(noneMeasured) === J([true, ""]) && J(join) === J([[false, "Here now"], 1, [false, "Usually replies within 10 minutes"], [150050], [false, "Here now"], [[false, "Usually replies within 10 minutes"], 2]]),
      "C14 open: Here now while his word stands, his usual reply time when it goes by his off, 150 s after his last word or as long as the book said it stands, or a socket made again; nothing measured and not here, the head hides: "
      + J([hereKept, offNote, hereAgain, lapse.length, at149, at150, join, longer, noneMeasured]));
    /* 15 */
    const kl = (iso) => { const p = {}; new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kuala_Lumpur", day: "2-digit", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date(iso)).forEach((x) => { p[x.type] = x.value; }); return p; };
    const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const today = new Date(w.Date.now()).toISOString(), later = new Date(w.Date.now() + 2 * 86400000).toISOString(), kt = kl(today), kd = kl(later);
    await reread({ ok: true, open: false, nextChange: today, nextOpen: today, presence: {} });
    const backToday = state();
    clock.capture = true; s.receive({ k: "here", on: true }); clock.capture = false;
    const backHere = state();
    await reread({ ok: true, open: false, nextChange: later, nextOpen: later, presence: { reply: { mins: 10, n: 12 } } });
    const backLater = state();
    await reread({ ok: true, open: false, nextChange: null, nextOpen: null, presence: {} });
    const closedNow = state();
    await reread({ ok: true, open: true, nextChange: null });
    const switchedOff = state();
    ok(J(backToday) === J([false, "Back at " + kt.hour + ":" + kt.minute]) && J(backHere) === J(backToday)
      && J(backLater) === J([false, "Back at " + kd.hour + ":" + kd.minute + ", " + kd.day + " " + MON[+kd.month - 1] + " " + kd.year]) && J(closedNow) === J([false, "Closed now"])
      && J(switchedOff) === J([true, ""]),
      "C15 closed: Back at the time it opens, with the day when it is not today, Closed now with none, here or not; his switch turned off takes the head away while he is here: "
      + J([backToday, backHere, backLater, closedNow, switchedOff]));
  } finally { w.close(); }
}

/* ---------------- D. Salt Admin ---------------- */
async function ownerPage(ok, pageWork) {
  const sw = { on: true, reply: null, reads: 0 };
  const p = await richOwnerPage({ pageWork, extra: (route, body) => {
    if (route !== "/all/maker/presence") return undefined;
    if (body) sw.on = body.on; else sw.reads++;
    return { ok: true, presence: { on: sw.on, reply: sw.reply } };
  } });
  let shift = 0, hid = false;
  const now = p.w.Date.now.bind(p.w.Date), held = now(); p.w.Date.now = () => held + shift;   /* the page's clock held still, so only the moves below move it */
  Object.defineProperty(p.d, "hidden", { configurable: true, get: () => hid });
  try {
    const d = p.d, quiet = () => p.work.quiet();
    await quiet();
    const s = p.sockets[0], notes = () => s.sent.filter((x) => x !== "ping");
    const ON = J({ k: "here", on: true }), OFF = J({ k: "here", on: false });
    /* the beat is a timer armed as the socket comes up: fire the one standing, as its minute passing would */
    const armed = () => p.timers.filter((x) => !x.off && x.f.name === "hereBeat" && x.ms === 60000);
    const beat = async () => { armed().forEach((x) => { x.off = true; x.f(); }); await quiet(); await quiet(); };
    const show = async (h) => { hid = h; d.dispatchEvent(new p.w.Event("visibilitychange")); await quiet(); await quiet(); };
    /* 16 */
    s.open(); await quiet();
    const beforeHello = [notes().length, sw.reads, armed().length];
    s.receive({ k: "hello" }); await quiet(); await quiet();
    const hello = [notes().slice(), sw.reads, armed().length];
    shift += 60000; await beat();
    const minute = [notes().length, notes()[1], sw.reads, armed().length];
    await show(true);
    const hidden = notes().slice(2);
    await beat();
    const hiddenBeat = notes().length;
    shift += 30000; await show(false);
    const shown = [notes().slice(3), sw.reads];
    sw.on = false; shift += 30000; await beat();
    const readOff = [notes().slice(4), sw.reads];
    await beat();
    const stopped = notes().length;
    ok(J(beforeHello) === J([0, 0, 0]) && J(hello) === J([[ON], 1, 1]) && J(minute) === J([2, ON, 2, 1]) && J(hidden) === J([OFF]) && hiddenBeat === 3 && J(shown) === J([[ON], 2])
      && J(readOff) === J([[OFF], 3]) && stopped === 5,
      "D16 once hello comes and the switch reads on, the page tells the book he is here, again every minute, reading the switch at most every minute; hidden it says he is not, "
      + "then nothing; shown it says he is; the switch read off, it says he is not and stops: " + J([beforeHello, hello, minute, hidden, hiddenBeat, shown, readOff, stopped]));
    /* 18 */
    sw.on = true; shift += 60000; await beat();
    const back = [notes().slice(5), sw.reads];
    shift = 90000 + 600000 - 1; await beat();
    const nearly = notes().length;
    shift += 1; await beat();
    const idle = [notes().slice(7), sw.reads];
    await beat();
    const idleAgain = notes().length;
    d.dispatchEvent(new p.w.Event("pointerdown", { bubbles: true })); await quiet(); await quiet();
    const touched = [notes().slice(8), sw.reads];
    d.dispatchEvent(new p.w.Event("keydown", { bubbles: true })); await quiet(); await quiet();
    const touchedAgain = notes().length;
    ok(J(back) === J([[ON], 4]) && nearly === 7 && J(idle) === J([[OFF], 5]) && idleAgain === 8 && J(touched) === J([[ON], 5]) && touchedAgain === 9,
      "D18 untouched for ten minutes the next beat says he is not and reads nothing, then nothing; a touch says he is at once, and a touch while he is not idle says nothing: "
      + J([back, nearly, idle, idleAgain, touched, touchedAgain]));
    /* 17 */
    sw.on = true; sw.reply = { mins: 10, n: 12, at: new Date(p.w.Date.now() - 600000).toISOString() };
    shift += 60001;
    await p.click(byAct(d, "nav.shop")); await p.click(byAct(d, "part.shop.seen")); await quiet();
    const card = d.getElementById("makerSeen"), groups = card ? [...card.querySelectorAll(".amb-settings")] : [];
    const g = groups.find((x) => t(x.querySelector("h3.amb-settings__head")) === "Their messages");
    const toggle = () => byAct(d, "presence.switch");
    const rows = g ? [...g.querySelectorAll(".amb-setting")].map((r) => t(r.querySelector(".amb-setting__name")) + "=" + t(r.querySelector(".amb-setting__value"))) : [];
    const drawn = [!!g && groups.indexOf(g) === groups.length - 1, !!toggle() && g.contains(toggle()) && toggle().getAttribute("role") === "switch" && toggle().checked === true && !toggle().disabled, rows.join("|"),
      /Here now while Salt Admin is open/.test(t(g && g.querySelector(".amb-settings__foot")))];
    if (!g || !toggle()) { ok(false, "D17 What customers see holds Their messages, last: one Switch and the reply time: no such group or Switch: " + J([drawn, groups.map((x) => t(x.querySelector("h3")))])); return; }
    await beat();
    const saidOn = notes().slice(9);
    const posts0 = p.posts.length;
    await p.click(toggle()); await quiet();
    const off = [p.posts.slice(posts0).map((x) => [x.route, x.body]), notes().slice(10), toggle().checked, /Nothing at the head/.test(t(g.isConnected ? g.querySelector(".amb-settings__foot") : d.querySelector("#makerPresence .amb-settings__foot"))),
      t(d.getElementById("makerSeenMessage"))];
    await p.click(toggle()); await quiet();
    const backOn = [p.posts.slice(posts0 + 1).map((x) => [x.route, x.body]), notes().slice(11), toggle().checked];
    ok(J(drawn) === J([true, true, "Show when you are here=|Reply time=10 min", true]) && J(saidOn) === J([ON])
      && J(off) === J([[["/all/maker/presence", { on: false }]], [OFF], false, true, "Customers see nothing at the head of their messages within a minute."])
      && J(backOn) === J([[["/all/maker/presence", { on: true }]], [ON], true]),
      "D17 What customers see holds Their messages, last: one Switch and the reply time; the Switch posts {on} and the page tells the book at once: " + J([drawn, saidOn, off, backOn]));
    /* 19 */
    const sent0 = s.sent.length, reads0 = sw.reads;
    s.drop(); await quiet();
    const beatGone = armed().length;
    shift += 60001; await show(true); await show(false);
    d.dispatchEvent(new p.w.Event("pointerdown", { bubbles: true })); await quiet(); await quiet();
    ok(beatGone === 0 && s.sent.length === sent0 && sw.reads === reads0,
      "D19 a socket that goes takes the beat with it, and with it down the page reads and says nothing, hidden, shown or touched: " + J([beatGone, s.sent.slice(sent0), sw.reads - reads0]));
  } finally { p.w.close(); }
}
