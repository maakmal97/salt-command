/* test/announce.mjs: TELL CUSTOMERS (his pick "Door on, then Tell customers" on the AA10-KUL plan, https://claude.ai/artifact/XGYNpL1usa5dAF6gvb48Kr):
 * one message of his from Salt Admin, sent as his line into each chosen customer's chat and marked Announcement on both pages; the book skips a
 * customer whose Announcements switch is off and one who had one that Kuala Lumpur day or two in seven days; the customer's switch sits beside
 * Notifications on Salt Counter. Each check is red under its own mutation (test/announce.mutations.json). Every code, name and word is invented.
 *  A. the book and the relays
 *   1  his announcement is his line with its request id kept as `ann`; their page sees only true; it wakes them as his line does; a plain line has none
 *   2  an announcement is his alone, marked true, under its request id, quoting nothing and beside nothing else
 *   3  the book's room: the switch off, one on their Kuala Lumpur day, two in seven days; a deleted one no longer counts; his plain line always goes
 *   4  their switch is theirs alone, true or false and alone; it keeps a moment, moves no moment of the thread, marks, wakes and nudges nobody
 *   5  in the order book: an announcement lands once under its id, a different body under the same id is refused, the room answers with its code
 *   6  the relays: Salt Admin's thread relay takes it alone beside a message, and the Desk's sends it on and brings back only the room's three codes
 *   7  the whole road: Salt Admin through the Desk to the book, their routes, the audience read, and a practice account's fixture
 *   8  the audience: each code's last day, its books in the Desk's order and its count, a bucket's sale its customer's, nothing called off or to come
 *  B. Salt Counter
 *   9  the Announcements switch beside Notifications: on, off and on again on the thread's own road, a refusal said on the row; the chip on his line
 *  C. Salt Admin
 *  10  Tell customers under the Messages notice: Who, Book and Pick, the count with who the book will skip, Send asks a second tap, one request a
 *      customer under one id, a skip by the book's code counted, a failure sent again under the same id to those not yet answered; the tag on the line */
import { webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import { decideThread, applyEvent, threadView, lineView, marksOf, wakes, annRoom, annLines, ANN_DAY, ANN_WEEK, RX } from "../stmt/orders.js";
import { nudgesDesk } from "../stmt/orderbook.js";
import { makerCommunicationFault } from "../src/maker.js";
import { threadRelay, ANN_CODES } from "../src/orders.js";
import { makerAudience } from "../src/maker-inputs.js";
import { orderBook } from "./orderbook-harness.mjs";
import { richOwnerPage, enter } from "./maker-act.mjs";
import * as C from "../tools/stmt-crypto.mjs";
import desk from "../src/worker.js";
import counter from "../stmt/worker.js";
import { TEST_USER, TEST_PASS, fixKey, exampleThread } from "../stmt/testfix.js";
import { build, sealFixture } from "../tools/testfix.mjs";
import { EN } from "../stmt/words.js";
import { signIns } from "./signins-harness.mjs";
const J = JSON.stringify;
const copy = (x) => JSON.parse(J(x));
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const U1 = "abcd-efgh", U2 = "jkmn-pqrs";
const rid = (s) => (s + "x".repeat(32)).slice(0, 32);
const ago = (s) => new Date(Date.now() - s * 1e3).toISOString();
const code = (x) => [x.status || 200, x.code || (x.ev ? "ev" : x.none ? "none" : "?")];

export async function run({ ok, pageWork }) {
  /* ---------------- A. the book and the relays ---------------- */
  {
    /* 01:00 on 20 Dec in Kuala Lumpur, 17:00 on 19 Dec in UTC: a line at 23:30 KL the evening before is another day there, one at 00:30 KL is the same */
    const NOW = "2026-12-19T17:00:00.000Z", H = (h) => new Date(Date.parse(NOW) - h * 36e5).toISOString(), R = rid("an-a"), R2 = rid("an-b");
    const base = { id: "thread", u: U1, kind: "thread", at: H(30), msgs: [{ at: H(30), by: "customer", text: "Is Friday open?" }, { at: H(29), by: "desk", text: "Until five." }] };
    /* 1 */
    const a1 = decideThread(base, { message: "We open on Sunday.", ann: true, rid: R }, "desk", NOW, U1), f1 = a1.ev ? applyEvent(copy(base), a1.ev).order : null;
    const plain = decideThread(base, { message: "A plain line.", rid: R }, "desk", NOW, U1);
    const view1 = f1 ? threadView(f1) : null, w1 = a1.ev ? wakes(a1.ev, f1) : null;
    ok(!!a1.ev && J(a1.ev) === J({ kind: "tsay", at: NOW, by: "desk", text: "We open on Sunday.", u: U1, ann: R }) && !!f1 && f1.at === NOW && f1.msgs[2].ann === R
      && !!view1 && view1.msgs[2].ann === true && !J(view1).includes(R) && !("ann" in view1.msgs[1]) && lineView(f1.msgs[2]).ann === true
      && !!plain.ev && !("ann" in plain.ev) && !!w1 && w1.k === "message" && w1.t === "We open on Sunday.",
      "A1 his announcement is his line with its request id kept as ann, their page sees only true, it wakes them as his line does, and a plain line carries none: "
      + J([a1.ev, f1 && f1.msgs[2], view1 && view1.msgs, plain.ev, w1]));
    /* 2 */
    const bad2 = [decideThread(base, { text: "From me.", ann: true, rid: R }, "customer", NOW, U1), decideThread(base, { message: "x", ann: "yes", rid: R }, "desk", NOW, U1),
      decideThread(base, { message: "x", ann: true, re: "c:" + H(30), rid: R }, "desk", NOW, U1), decideThread(base, { noReply: true, ann: true, rid: R }, "desk", NOW, U1),
      decideThread(base, { message: "x", ann: true }, "desk", NOW, U1), decideThread(base, { message: "x", ann: false, rid: R }, "desk", NOW, U1)].map(code);
    const beside = [decideThread(base, { pin: true, ann: true }, "desk", NOW, U1), decideThread(base, { seen: true, upto: "c:" + H(30), ann: true }, "desk", NOW, U1),
      decideThread(base, { edit: "d:" + H(29), message: "x", ann: true, rid: R }, "desk", NOW, U1), decideThread(base, { annOff: true, ann: true, rid: R }, "desk", NOW, U1)];
    ok(J(bad2) === J([[400, "annBad"], [400, "annBad"], [400, "annBad"], [400, "annBad"], [400, "annBad"], [400, "annBad"]])
      && beside.every((x) => x.status === 400 && !x.ev) && decideThread(base, { message: "x", ann: true, rid: R }, "desk", NOW, U1).error === undefined
      && EN["e.annBad"] === decideThread(base, { message: "x", ann: "yes", rid: R }, "desk", NOW, U1).error,
      "A2 an announcement is his alone, marked true, under its request id and quoting nothing; beside a pin, a seen, an edit or the switch it is refused: " + J([bad2, beside]));
    /* 3 */
    const withAnn = (ats, extra = {}) => Object.assign(copy(base), { msgs: base.msgs.concat(ats.map((at, i) => ({ at, by: "desk", text: "Notice " + i, ann: rid("an-old-" + i) }))) }, extra);
    const rooms = [annRoom(withAnn([]), NOW), annRoom(withAnn([], { annOff: H(2) }), NOW), annRoom(withAnn([H(0.5)]), NOW), annRoom(withAnn([H(1.5)]), NOW),
      annRoom(withAnn([H(30), H(80)]), NOW), annRoom(withAnn([H(30), H(24 * 7.5)]), NOW), annRoom(withAnn([H(24 * 7 + 1), H(1.5)]), NOW)];
    const late = decideThread(withAnn([H(0.5)]), { message: "x", ann: true, rid: R2 }, "desk", NOW, U1), week = decideThread(withAnn([H(30), H(80)]), { message: "x", ann: true, rid: R2 }, "desk", NOW, U1);
    const off = decideThread(withAnn([], { annOff: H(2) }), { message: "x", ann: true, rid: R2 }, "desk", NOW, U1);
    const offPlain = decideThread(withAnn([], { annOff: H(2) }), { message: "A reply of his own.", rid: R2 }, "desk", NOW, U1), dayPlain = decideThread(withAnn([H(0.5)]), { message: "x", rid: R2 }, "desk", NOW, U1);
    /* the one today deleted: it still counts for its day, and one deleted in the week for the week (Fable's review M2: a delete never makes room) */
    const today = withAnn([H(0.1)]), cut = decideThread(today, { del: "d:" + H(0.1), rid: R }, "desk", NOW, U1), after = cut.ev ? applyEvent(copy(today), cut.ev).order : null;
    const again3 = after ? decideThread(after, { message: "x", ann: true, rid: R2 }, "desk", NOW, U1) : null;
    const cutRooms = [annRoom(withAnn([H(50)], { annCut: [H(30)] }), NOW), annRoom(withAnn([], { annCut: [H(24 * 7.5)] }), NOW), annRoom(withAnn([], { annCut: [H(0.5)] }), NOW)];
    const oldCut = Object.assign(withAnn([H(0.1)]), { annCut: [H(24 * 9), H(30)] }), cut2 = decideThread(oldCut, { del: "d:" + H(0.1), rid: R }, "desk", NOW, U1);
    const after2 = cut2.ev ? applyEvent(copy(oldCut), cut2.ev).order : null;
    ok(J(rooms) === J(["", "annOff", "annToday", "", "annWeek", "", ""]) && J(code(late)) === J([409, "annToday"]) && J(code(week)) === J([409, "annWeek"]) && J(code(off)) === J([409, "annOff"])
      && week.error === EN["e.annWeek"].replace("{n}", String(ANN_WEEK)) && off.error === EN["e.annOff"] && ANN_DAY === 1 && ANN_WEEK === 2
      && !!offPlain.ev && !!dayPlain.ev && !!after && annLines(after).length === 0 && J(after.annCut) === J([H(0.1)]) && J(again3 && code(again3)) === J([409, "annToday"])
      && J(cutRooms) === J(["annWeek", "", "annToday"]) && !!after2 && J(after2.annCut) === J([H(30), H(0.1)]) && !("annCut" in threadView(after)),
      "A3 the book's room: the switch off, one on their Kuala Lumpur day (00:30 there counts, 23:30 the evening before does not), two in seven days (seven and a half days back does not); "
      + "one he deleted still counts for its day and its week, kept eight days and never on their page, and his plain line always goes: "
      + J([rooms, code(late), code(week), code(off), week.error, !!offPlain.ev, !!dayPlain.ev, after && after.annCut, again3 && code(again3), cutRooms, after2 && after2.annCut]));
    /* 4 */
    const s1 = decideThread(base, { annOff: true, rid: R }, "customer", NOW, U1), g1 = s1.ev ? applyEvent(copy(base), s1.ev).order : null;
    const s2 = g1 ? decideThread(g1, { annOff: true, rid: R2 }, "customer", NOW, U1) : null, s3 = g1 ? decideThread(g1, { annOff: false, rid: R2 }, "customer", H(-1), U1) : null;
    const g3 = s3 && s3.ev ? applyEvent(copy(g1), s3.ev).order : null;
    const bad4 = [decideThread(base, { annOff: true, rid: R }, "desk", NOW, U1), decideThread(base, { annOff: "off", rid: R }, "customer", NOW, U1),
      decideThread(base, { annOff: true, text: "x", rid: R }, "customer", NOW, U1)].map((x) => [x.status, !!x.ev]);
    const fresh = s1.ev ? applyEvent(null, s1.ev).order : null;
    const nudge = [nudgesDesk("tsay", { u: U1, body: { annOff: true, rid: R } }, { ok: true, order: { u: U1 } }), nudgesDesk("tsay", { u: U1, body: { text: "x", rid: R } }, { ok: true, order: { u: U1 } })];
    ok(!!s1.ev && J(s1.ev) === J({ kind: "tann", at: NOW, off: true, u: U1 }) && !!g1 && g1.annOff === NOW && g1.at === base.at && g1.msgs.length === 2
      && J(threadView(g1)).includes('"annOff":true') && !J(threadView(g1)).includes(NOW) && !!s2 && s2.none === true && !!s3 && !!s3.ev && s3.ev.off === false && !!g3 && !("annOff" in g3)
      && !("annOff" in threadView(base)) && J(bad4) === J([[400, false], [400, false], [400, false]]) && J(marksOf(s1.ev, base)) === J([]) && wakes(s1.ev, g1) === null
      && !!fresh && J(threadView(fresh)) === J({ at: null, msgs: [], annOff: true }) && J(nudge) === J([false, true]),
      "A4 their switch is theirs, true or false and alone, keeps its moment and never shows it, moves no moment of the thread, marks, wakes and nudges nobody, and a thread it makes "
      + "has no line: " + J([s1.ev, g1, s2, s3 && s3.ev, g3, bad4, fresh && threadView(fresh), nudge]));
    /* 5 */
    const h = orderBook({});
    const ask = async (op, body) => { const r = await h.book.fetch(new Request("https://orderbook/" + op, { method: "POST", body: J(body) })); return Object.assign({ http: r.status }, await r.json()); };
    const rows = () => h.state.storage.sql.exec("SELECT kind, body FROM ev WHERE oid=? ORDER BY seq", "thread").toArray().map((r) => [r.kind, JSON.parse(r.body).ann || JSON.parse(r.body).off]);
    const AR = rid("an-book-1"), body5 = { message: "We open on Sunday.", ann: true, rid: AR };
    const b1 = await ask("tdesk", { u: U1, body: body5, rid: AR }), n1 = rows().length;
    const b2 = await ask("tdesk", { u: U1, body: body5, rid: AR }), n2 = rows().length;
    const b3 = await ask("tdesk", { u: U1, body: Object.assign({}, body5, { message: "We open on Monday." }), rid: AR });
    const b4 = await ask("tdesk", { u: U1, body: { message: "And on Monday.", ann: true, rid: rid("an-book-2") }, rid: rid("an-book-2") });
    const c1 = await ask("tsay", { u: U2, body: { annOff: true, rid: rid("an-sw-1") }, rid: rid("an-sw-1") });
    const b5 = await ask("tdesk", { u: U2, body: { message: "We open on Sunday.", ann: true, rid: AR }, rid: AR });
    const th1 = h.book.order(U1, "thread"), th2 = h.book.order(U2, "thread");
    ok(b1.ok && n2 === n1 && b2.ok && b2.again === true && !b3.ok && b3.status === 409 && !b4.ok && b4.status === 409 && b4.code === "annToday" && c1.ok && !b5.ok && b5.status === 409 && b5.code === "annOff"
      && !!th1 && th1.msgs.length === 1 && th1.msgs[0].ann === AR && !!th2 && typeof th2.annOff === "string" && th2.msgs.length === 0
      && J(rows()) === J([["tsay", AR], ["tann", true]]),
      "A5 in the order book an announcement lands once under its id, a different body under the same id is refused, a second that day and one to a customer who turned "
      + "them off are refused with the room's code: " + J([b1.ok, [n1, n2], b2.again, b3, b4, c1.ok, b5, th1, th2, rows()]));
    h.db.close();
    /* 6 */
    const LD = "d:2026-12-19T16:58:00.000Z", LC = "c:2026-12-19T16:50:00.000Z", E = RX[0];
    const fOk = [{ rid: R, message: "We open on Sunday.", ann: true }].map((b) => makerCommunicationFault("thread", b));
    const fBad = [{ rid: R, message: "x", ann: false }, { rid: R, message: "x", ann: "true" }, { rid: R, ann: true }, { rid: R, message: "x", ann: true, re: LC },
      { rid: R, message: "x", ann: true, edit: LD }, { rid: R, noReply: true, ann: true }, { rid: R, ann: true, seen: true, upto: LC }, { rid: R, ann: true, pin: true },
      { rid: R, ann: true, del: LD }, { rid: R, ann: true, react: LC, emoji: E }, { rid: R, message: "x", ann: true, emoji: E }].map((b) => makerCommunicationFault("thread", b));
    const sent = [];
    let answer6 = null;
    const env = { STMT_DESK_KEY: "an-key", SALT_QUEUE: { get: async () => ({}) },
      STMT_SITE: { fetch: async (url, init) => { sent.push({ url: String(url), body: JSON.parse(init.body) }); return answer6 ? Response.json(answer6.body, { status: answer6.status }) : Response.json({ ok: true, thread: { u: U1, msgs: [] } }); } } };
    const rOk = await threadRelay(env, U1, { rid: R, message: "We open on Sunday.", ann: true });
    const rBad = [];
    for (const b of [{ rid: R, message: "x", ann: false }, { rid: R, message: "x", ann: true, re: LC }, { rid: R, message: "x", ann: true, edit: LD }, { rid: R, noReply: true, ann: true },
      { rid: R, ann: true }, { rid: R, ann: true, seen: true, upto: LC }, { rid: R, ann: true, pin: true }]) rBad.push((await threadRelay(env, U1, b)).status);
    const nSent = sent.length;
    const relayed = [];
    for (const [status, b, ann] of [[409, { ok: false, error: EN["e.annToday"], code: "annToday" }, true], [409, { ok: false, error: EN["e.annOff"], code: "annOff" }, true],
      [400, { ok: false, error: "write something to send", code: "sayEmpty" }, true], [409, { ok: false, error: EN["e.annToday"], code: "annToday" }, false]]) {
      answer6 = { status, body: b };
      const r = await threadRelay(env, U1, Object.assign({ rid: R, message: "We open on Sunday." }, ann ? { ann: true } : {}));
      relayed.push([r.status, r.code === undefined ? null : r.code]);
    }
    answer6 = null;
    ok(fOk.every((x) => x === "") && fBad.every((x) => x !== "") && rOk.ok && J(sent[0] && sent[0].body) === J({ message: "We open on Sunday.", rid: R, ann: true }) && /\/desk\/threads\/abcd-efgh$/.test(sent[0].url)
      && rBad.every((s) => s === 400) && nSent === 1 && J(relayed) === J([[409, "annToday"], [409, "annOff"], [400, null], [409, null]]) && J(ANN_CODES) === J(["annOff", "annToday", "annWeek"]),
      "A6 Salt Admin's thread relay takes an announcement alone beside its message; the Desk's relay sends it on with its mark, refuses it beside a quote, an edit, No reply needed, a seen or a pin, "
      + "and brings back only the room's three codes, and only for an announcement: " + J([fOk, fBad, sent, rBad, relayed]));
  }

  /* 7: the whole road: Salt Admin through the Desk to the Counter's book, their routes, the audience read, and a practice account's fixture */
  {
    class Store {
      values = new Map();
      async get(key, type) { const v = this.values.get(key) ?? null; return v === null || type !== "json" ? v : JSON.parse(v); }
      async put(key, value) { this.values.set(key, value); }
      async delete(key) { this.values.delete(key); }
      async list({ prefix = "" } = {}) { return { keys: [...this.values.keys()].filter((n) => n.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; }
    }
    const store = new Store(), queue = new Store(), pushes = [];
    const team = "announce-fixture", audience = "announce-audience", kid = "announce-key";
    const signing = await webcrypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
    const publicKey = await webcrypto.subtle.exportKey("jwk", signing.publicKey);
    const pushSigning = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const env = { STMT: store, SIGNINS: signIns(store), ACCESS_TEAM: team, ACCESS_AUD: audience, STMT_MASTER: "announce-local-master",
      STMT_DESK_KEY: "announce-desk-test-capability-00000001", COUNTER_MAKER_KEY: "announce-maker-test-capability-0000001",
      STMT_VAPID_PRIVATE_JWK: JSON.stringify(await webcrypto.subtle.exportKey("jwk", pushSigning.privateKey)), STMT_VAPID_PUBLIC_KEY: "announce-public-push-key" };
    const harness = orderBook(env); env.ORDERBOOK = harness.ns;
    const deskEnv = { SALT_QUEUE: queue, COUNTER_MAKER_KEY: env.COUNTER_MAKER_KEY, STMT_DESK_KEY: env.STMT_DESK_KEY,
      STMT_SITE: { fetch: (url, init) => counter.fetch(new Request(url, init), env) } };
    env.DESK_MAKER = { fetch: (request) => desk.fetch(request, deskEnv, { waitUntil() {} }) };
    const owner_ = readFileSync(new URL("../stmt/maker.js", import.meta.url), "utf8").match(/OWNER_EMAIL = "([^"]+)"/)[1];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      if (String(url) === "https://" + team + ".cloudflareaccess.com/cdn-cgi/access/certs") return Response.json({ keys: [{ ...publicKey, kid }] });
      if (String(url) === "https://push.fixture.test/send") { pushes.push(init); return new Response(null, { status: 201 }); }
      throw new Error("Unexpected announce fixture request: " + url);
    };
    try {
      const header = Buffer.from(J({ alg: "RS256", kid })).toString("base64url");
      const claims = Buffer.from(J({ iss: "https://" + team + ".cloudflareaccess.com", aud: [audience], email: owner_, exp: Math.floor(Date.now() / 1000) + 600 })).toString("base64url");
      const jwt = header + "." + claims + "." + Buffer.from(await webcrypto.subtle.sign("RSASSA-PKCS1-v1_5", signing.privateKey, new TextEncoder().encode(header + "." + claims))).toString("base64url");
      const owner = async (path, body) => { const r = await counter.fetch(new Request("https://counter.fixture.test" + path, { method: body === undefined ? "GET" : "POST",
        headers: { "cf-access-jwt-assertion": jwt, "content-type": "application/json" }, ...(body === undefined ? {} : { body: J(body) }) }), env); return Object.assign({ http: r.status }, await r.json().catch(() => ({}))); };
      const sessionOf = async (u, password) => (await (await counter.fetch(new Request("https://counter.fixture.test/open", { method: "POST", headers: { "content-type": "application/json" },
        body: J({ u, password }) }), env)).json()).session;
      const as = (session) => async (path, body) => { const r = await counter.fetch(new Request("https://counter.fixture.test" + path, { method: body === undefined ? "GET" : "POST",
        headers: { "X-Stmt-Session": session, "content-type": "application/json" }, ...(body === undefined ? {} : { body: J(body) }) }), env); return Object.assign({ http: r.status }, await r.json().catch(() => ({}))); };
      const account = async (u) => {
        const password = C.newPassword(), ck = await C.contentKey("announce-fixture", u);
        await store.put("u:" + u, J({ u, verifier: await C.makeVerifier(password), wrap: await C.wrapKey(password, ck), env: await C.encryptWith(ck, J({ statements: [] })) }));
        await store.put("push:" + u + ":fixture", J({ endpoint: "https://push.fixture.test/send" }));
        return as(await sessionOf(u, password));
      };
      const one = await account(U1), two = await account(U2);
      const n = { i: 0 }, R = () => rid("an-e2e-" + (++n.i)), AR = rid("an-e2e-ann");
      await one("/thread", { text: "When do you open?", rid: R() });
      const p0 = pushes.length;
      const sentA = await owner("/all/maker/threads/" + U1, { message: "We open on Sunday.", ann: true, rid: AR });
      const p1 = pushes.length;
      const retry = await owner("/all/maker/threads/" + U1, { message: "We open on Sunday.", ann: true, rid: AR });
      const p2 = pushes.length;
      const second = await owner("/all/maker/threads/" + U1, { message: "And on Monday.", ann: true, rid: R() });
      const roster = await owner("/all/maker/threads/" + U1, { message: "Ask CX1-ZED.", ann: true, rid: R() });
      const quoted = await owner("/all/maker/threads/" + U1, { message: "x", ann: true, re: "c:2026-12-19T00:00:00.000Z", rid: R() });
      const theirs = await one("/thread");
      const listed = (await owner("/all/maker/threads")).threads.find((x) => x.u === U1);
      /* the second customer turns them off on their own road, then on again */
      const offA = await two("/thread", { annOff: true, rid: R() }), offRead = await two("/thread"), offOrders = await two("/orders");
      const toOff = await owner("/all/maker/threads/" + U2, { message: "We open on Sunday.", ann: true, rid: AR });
      const plainToOff = await owner("/all/maker/threads/" + U2, { message: "Your order is ready.", rid: R() });
      const deskSide = await two("/thread", { annOff: true, ann: true, rid: R() });
      const onA = await two("/thread", { annOff: false, rid: R() });
      const toOn = await owner("/all/maker/threads/" + U2, { message: "We open on Sunday.", ann: true, rid: AR });
      const aud = await owner("/all/maker/audience");
      /* a practice account: the same in its fixture, by Salt Admin's practice surface */
      const fk = await C.contentKey("announce-test-account", TEST_USER), fw = await C.wrapKey(TEST_PASS, fk);
      await store.put("u:" + TEST_USER, J({ u: TEST_USER, test: true, wrap: fw, verifier: await C.makeVerifier(TEST_PASS), env: await C.encryptWith(fk, J({ statements: [] })) }));
      await store.put(fixKey(TEST_USER), J(await sealFixture(build(new Date("2026-10-01T01:00:00.000Z")), { wrap: fw }, TEST_PASS)));
      const ex = as(await sessionOf(TEST_USER, TEST_PASS));
      const xAud = await owner("/all/test/maker/audience");
      const xAnn = await owner("/all/test/maker/threads/" + TEST_USER, { message: "A practice notice.", ann: true, rid: R() });
      const xThread = await exampleThread(env, TEST_USER), xLine = xThread && xThread.msgs.filter((m) => m.by === "desk").pop();
      const xOff = await ex("/thread", { annOff: true, rid: R() }), xView = await ex("/thread");
      const xAgain = await owner("/all/test/maker/threads/" + TEST_USER, { message: "A second practice notice.", ann: true, rid: R() });
      const xQuote = await owner("/all/test/maker/threads/" + TEST_USER, { message: "x", ann: "yes", rid: R() });
      const annLine = theirs.thread && theirs.thread.msgs.find((m) => m.by === "desk");
      const listedAnn = listed && listed.msgs.find((m) => m.by === "desk");
      ok(sentA.http === 200 && p1 === p0 + 1 && retry.http === 200 && p2 === p1 && second.http === 409 && second.code === "annToday" && second.error === EN["e.annToday"]
        && roster.http === 400 && quoted.http === 400 && !!annLine && annLine.ann === true && annLine.text === "We open on Sunday." && !J(theirs.thread).includes(AR)
        && theirs.thread.msgs.filter((m) => m.by === "desk").length === 1 && !!listedAnn && listedAnn.ann === AR,
        "A7 Salt Admin's announcement reaches the book through the Desk and wakes them once, a retry under its id lands nothing more, a second that day comes back with its code, "
        + "and their page sees it marked, never its id: " + J([sentA.http, p1 - p0, retry.http, p2 - p1, second, roster.http, quoted.http, theirs.thread, listedAnn]));
      ok(offA.http === 200 && offA.thread.annOff === true && offRead.thread.annOff === true && !!offOrders.thread && offOrders.thread.annOff === true
        && toOff.http === 409 && toOff.code === "annOff" && plainToOff.http === 200 && deskSide.http === 400 && onA.http === 200 && !("annOff" in onA.thread) && toOn.http === 200
        && aud.http === 503 && aud.error === "The Desk mirror is required.",
        "A7b their switch turns off and on by their own road and their page reads it; while it is off an announcement comes back with its code and his own line still goes; "
        + "the audience is read from the Desk: " + J([offA, offRead.thread, offOrders.thread, toOff, plainToOff.http, deskSide, onA, toOn.http, aud]));
      ok(xAud.http === 200 && xAud.test === true && J(xAud.reading.codes) === J({}) && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(xAud.reading.today)
        && xAnn.http === 200 && !!xLine && typeof xLine.ann === "string" && xLine.text === "A practice notice." && xOff.http === 200 && xView.thread.annOff === true
        && xView.thread.msgs.some((m) => m.ann === true) && xAgain.http === 409 && xAgain.code === "annOff" && xQuote.http === 400 && /^A reply needs its fixed request id/.test(String(xQuote.error || "")),
        "A7c a practice account: Salt Admin's practice surface reads no audience, sends an announcement into its fixture and refuses one not marked true at its door, and the fixture's switch and room answer as the book's: "
        + J([xAud, xAnn.http, xLine, xOff.http, xView.thread, xAgain, xQuote]));
    } finally { globalThis.fetch = originalFetch; harness.db.close(); }
  }

  /* 8: the audience */
  {
    const book = { version: 7, state: { PROD_ORDER: ["salt", "oil", "rice"] }, sales: [
      { customer: "CX1-ZED", product: "oil", date: "2026-12-01" }, { customer: "CX1-ZED", date: "2026-12-10" }, { customer: "CX1-ZED-R", product: "rice", date: "2026-12-12" },
      { customer: "CX2-ZED", product: "rice", date: "2026-11-02", cancelled: true }, { customer: "CX3-ZED", product: "salt", date: "2026-12-25" },
      { customer: "CX4-ZED", product: "rice", date: "2026-10-05" }, { customer: "", product: "salt", date: "2026-12-01" }, { customer: "CX5-ZED", product: "salt", date: "5 Dec" }, null] };
    const r = makerAudience(book, "2026-12-20");
    ok(J(r) === J({ today: "2026-12-20", books: ["salt", "oil", "rice"], codes: { "CX1-ZED": { last: "2026-12-12", books: ["salt", "oil", "rice"], n: 3 }, "CX4-ZED": { last: "2026-10-05", books: ["rice"], n: 1 } } })
      && !!makerAudience({ state: {} }, "2026-12-20").error && !!makerAudience(book, "20 Dec").error,
      "A8 the audience is each code's last day, its books in the Desk's order and how many, a sale to its bucket its own; nothing called off, to come or undated, no code and "
      + "no mirror: " + J(r));
  }

  /* ---------------- B. Salt Counter ---------------- */
  {
    const P = await import("../stmt/page.js");
    const { JSDOM } = await import("jsdom");
    const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return !!f(); };
    const settle = () => new Promise((r) => setTimeout(r, 120));
    const answer = (status, j) => ({ ok: status < 300, status, json: async () => j });
    const TA = ago(7200), TB = ago(3600), TC = ago(600);
    const TH = { at: TC, msgs: [{ at: TA, by: "customer", text: "When do you open?" }, { at: TB, by: "desk", text: "From nine." }, { at: TC, by: "desk", text: "We open on Sunday.", ann: true }] };
    const u = U1, pass = "fixture-pass-an", ck = await C.contentKey("test-secret", u);
    const prices = { at: new Date().toISOString(), week: { monday: "2026-12-14", label: "14 to 20 Dec 2026" }, soon: [], products: [{ product: "salt", unit: "unit", basis: "yours", rate: 10, orders: 1, sizes: [{ q: 1, price: 10 }] }] };
    const opened = { ok: true, assoc: false, wrap: await C.wrapKey(pass, ck), session: "sess-an-abcdefghij",
      env: await C.encryptWith(ck, JSON.stringify({ statements: [] })), prices: await C.encryptWith(ck, JSON.stringify(prices)) };
    const posts = [];
    let refuseNext = null;
    const dom = new JSDOM(P.landingPage(u, "nce", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
      try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
      win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
      win.Element.prototype.getClientRects = function () { for (let e = this; e; e = e.parentElement) if (e.hidden) return []; return [{ top: 0, left: 0, right: 1, bottom: 1, width: 1, height: 1 }]; };
      win.fetch = async (path, init) => {
        const r = String(path), m = (init && init.method) || "GET", body = init && init.body ? JSON.parse(init.body) : null;
        if (r === "/open" || r === "/account") return answer(200, opened);
        if (r === "/orders" && m === "GET") return answer(200, { ok: true, orders: [], claims: [], thread: copy(TH) });
        if (r === "/thread" && m === "GET") return answer(200, { ok: true, thread: copy(TH) });
        if (r === "/thread" && m === "POST") {
          posts.push(body);
          if (refuseNext) { const x = refuseNext; refuseNext = null; return answer(x.status, Object.assign({ ok: false }, x.body)); }
          if (body.annOff !== undefined) { if (body.annOff) TH.annOff = true; else delete TH.annOff; }
          return answer(200, { ok: true, thread: copy(TH) });
        }
        return answer(404, { ok: false });
      };
    } });
    const w = dom.window, d = w.document;
    try {
      d.getElementById("un").value = u; d.getElementById("pw").value = pass;
      d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      const row = () => [...d.querySelectorAll("#devRows li")].find((li) => t(li.querySelector(".amb-setting__name")) === "Announcements");
      const sw = () => row() && row().querySelector("input.amb-switch"), flag = () => t(row() && row().querySelector('.amb-vh[role="status"]'));
      const names = () => [...d.querySelectorAll("#devRows li .amb-setting__name")].map(t);
      await until(() => !d.getElementById("thisDevice").hidden && sw()); await settle();
      const on0 = [sw() && sw().checked, flag(), sw() && sw().getAttribute("role"), sw() && sw().getAttribute("aria-label"), names().indexOf("Announcements") === names().indexOf("Notifications") + 1];
      sw().click();
      await until(() => posts.length === 1 && sw() && !sw().checked); await settle();
      const off1 = [sw().checked, flag(), posts[0] && Object.keys(posts[0]).sort(), posts[0] && posts[0].annOff];
      sw().click();
      await until(() => posts.length === 2 && sw() && sw().checked); await settle();
      const on2 = [sw().checked, flag(), posts[1] && posts[1].annOff];
      refuseNext = { status: 503, body: { error: "the account's thread is paused just now", code: "threadOff" } };
      sw().click();
      await until(() => posts.length === 3 && flag() === EN["e.threadOff"]); await settle();
      const no3 = [sw().checked, flag(), sw().disabled];
      ok(J(on0) === J([true, EN["ann.devOn"], "switch", "Announcements", true]) && J(off1) === J([false, EN["ann.devOff"], ["annOff", "rid"], true]) && J(on2) === J([true, EN["ann.devOn"], false])
        && J(no3) === J([true, EN["e.threadOff"], false]) && posts.every((x) => /^[A-Za-z0-9_-]{16,64}$/.test(String(x.rid || ""))) && new Set(posts.map((x) => x.rid)).size === 3,
        "B9 the Announcements switch stands after Notifications, on until they turn it off; each turn goes on the thread's own road under its own id and the switch shows what the "
        + "book answered; a refusal is said on the row and the switch stays where the book has it: " + J([on0, off1, on2, no3, posts]));
      /* his line sent to many says so on their page */
      const sheet = d.getElementById("thSheet"), log = d.getElementById("thLog");
      const thLine = (s) => [...log.querySelectorAll("li.amb-msg")].find((li) => t(li.querySelector(".amb-msg__text")).includes(s));
      d.querySelector('[data-thread="1"]').click();
      await until(() => !sheet.hidden && thLine("We open on Sunday")); await settle();
      const chips = (s) => (thLine(s) ? [...thLine(s).querySelectorAll(".amb-msg__meta .amb-chip")].map(t) : null);
      ok(!!chips("We open on Sunday") && chips("We open on Sunday").filter((x) => x === EN["msg.ann"]).length === 1 && !!chips("From nine") && !chips("From nine").includes(EN["msg.ann"]) && EN["msg.ann"] === "Announcement",
        "B9b his announcement carries Announcement in its meta on their page; his plain line does not: " + J([chips("We open on Sunday"), chips("From nine")]));
    } finally { w.close(); }
  }

  /* ---------------- C. Salt Admin ---------------- */
  {
    const U3 = "tvwx-yz23", U4 = "4567-89ab", U5 = "5678-9cde";
    const day = (n) => new Date(Date.now() + 8 * 36e5 - n * 864e5).toISOString().slice(0, 10);
    const OLDANN = ago(3 * 86400), T1 = ago(4 * 86400);
    const threads = [{ u: U1, quiet: null, msgs: [{ by: "customer", at: T1, text: "When do you open?" }, { by: "desk", at: OLDANN, text: "We open on Sunday.", ann: rid("an-adm-old") }] },
      { u: U3, quiet: null, annOff: ago(86400), msgs: [{ by: "customer", at: T1, text: "Thanks." }] }];
    const reading = { today: day(0), books: ["salt", "oil", "rice"], codes: { "CX1-ZED": { last: day(3), books: ["salt"], n: 2 }, "CX4-ZED": { last: day(60), books: ["oil"], n: 1 },
      "CX5-ZED": { last: day(10), books: ["salt", "oil"], n: 4 } } };
    const plan = { fail: new Set([U4]), skip: { [U5]: "annToday" } };
    const p = await richOwnerPage({ pageWork, threads: () => ({ ok: true, threads: copy(threads) }),
      sheetAnswer: (j) => ({ ...j, accounts: j.accounts.concat([{ username: U5, code: "CX5-ZED", account: true, t: { owed: 0, toGet: 0, refund: 0, pend: 0 }, flag: "clear", seen: { opens: 1 } },
        { username: "6789-abcd", code: "SX1-ZED", account: true, seen: { opens: 1 } }, { username: "789a-bcde", code: "CX1-ZED-R", account: true, seen: { opens: 1 } }]) }),
      extra: (route, body) => {
        if (route === "/all/maker/audience") return { ok: true, reading: copy(reading) };
        const m = /^\/all\/maker\/threads\/([a-z0-9-]+)$/.exec(route);
        if (m && body && body.ann === true) {
          if (plan.fail.has(m[1])) { plan.fail.delete(m[1]); return { refuse: "The Counter could not be reached." }; }
          if (plan.skip[m[1]]) return { refuse: EN["e." + plan.skip[m[1]]], detail: { code: plan.skip[m[1]] } };
          return { ok: true, thread: { u: m[1], msgs: [] } };
        }
        return undefined;
      } });
    try {
      const d = p.d, w = p.w, click = async (e) => { if (e) e.click(); await p.work.quiet(); };
      await p.work.quiet();
      enter(d, "customers", "messages"); await p.work.quiet(); await p.work.quiet();
      const tell = d.querySelector('[data-in="customers.messages"] [data-act="chat.tell"]');
      await click(tell); await p.work.quiet(); await p.work.quiet();
      const sh = () => d.getElementById("vSheet"), count = () => t(sh() && sh().querySelector(".tellcount")), send = () => sh() && sh().querySelector('[data-act="chat.tell-send"]');
      const said = () => t(sh() && sh().querySelector(".tellsaid")), msg = () => d.getElementById("tellMsg");
      const whoB = (k) => sh() && sh().querySelector('[data-act="chat.tell-who"][data-key="' + k + '"]');
      const sends = () => p.posts.filter((x) => /^\/all\/maker\/threads\/[a-z0-9-]+$/.test(x.route));
      const typeIn = (v) => { const m = msg(); if (!m) return; m.value = v; m.dispatchEvent(new w.Event("input", { bubbles: true })); };
      /* 10 */
      const first = [t(sh() && sh().querySelector(".amb-sheet__title")), count(), send() && send().getAttribute("aria-disabled"), t(send()),
        sh() && [...sh().querySelectorAll('[data-act="chat.tell-who"]')].map((b) => [b.getAttribute("data-key"), t(b), b.getAttribute("aria-pressed")]),
        sh() && [...sh().querySelectorAll('[data-act="chat.tell-pick"]')].map((b) => b.getAttribute("aria-label"))];
      await click(whoB("lately")); const lately = count();
      await click(whoB("quiet")); const quiet = count();
      await click(whoB("book")); const noBook = count(), bookKeys = sh() ? [...sh().querySelectorAll('[data-act="chat.tell-book"]')].map((b) => b.getAttribute("data-key")) : null;
      await click(sh() && sh().querySelector('[data-act="chat.tell-book"][data-key="oil"]')); const oil = count();
      await click(whoB("pick")); const pick0 = count();
      await click(sh() && sh().querySelector('[data-act="chat.tell-pick"][data-key="' + U3 + '"]')); await click(sh() && sh().querySelector('[data-act="chat.tell-pick"][data-key="' + U4 + '"]'));
      const pick2 = count();
      await click(whoB("all"));
      typeIn("  We open   on Sunday.  ");
      const ready = [send() && send().getAttribute("aria-disabled"), t(send()), t(d.getElementById("tellMsgH"))];
      await click(send()); const armed = [t(send()), sends().length];
      typeIn("  We open   on Sunday. "); const disarmed = t(send());
      await click(send()); await click(send()); await p.work.quiet(); await p.work.quiet();
      const run1 = sends().map((x) => [x.route.split("/").pop(), J(Object.keys(x.body).sort()), x.body.message, x.body.ann]);
      const said0 = () => t(sh() && sh().querySelector(".tellsaid") && sh().querySelector(".tellsaid").firstChild), raw = () => t(sh() && sh().querySelector(".tellsaid .rraw"));
      const id1 = sends().map((x) => x.body.rid), line1 = said0(), raw1 = raw(), status1 = t(d.getElementById("makerChatStatus"));
      await click(send()); await click(send()); await p.work.quiet(); await p.work.quiet();
      const run2 = sends().slice(run1.length).map((x) => [x.route.split("/").pop(), x.body.rid]), line2 = said(), raw2 = raw();
      /* that run left no failure, so the same words sent again are a new announcement (Fable's review M1) */
      await click(send()); await click(send()); await p.work.quiet(); await p.work.quiet();
      const run3 = sends().slice(run1.length + run2.length).map((x) => [x.route.split("/").pop(), x.body.rid]);
      typeIn("A new notice."); await click(send()); await click(send()); await p.work.quiet(); await p.work.quiet();
      const id3 = sends().slice(run1.length + run2.length + run3.length).map((x) => x.body.rid);
      ok(!!tell && tell.closest(".amb-lede__acts") !== null && tell.closest(".amb-lede").querySelector("#makerChatStatus") !== null   /* beside the place's own sentence (26 Dec 2026) */
        && J(first) === J(["Tell customers", "3 customers. Skipped: 1 turned announcements off.", "true", "Send to 3",
          [["all", "Everyone", "true"], ["lately", "Bought lately", "false"], ["quiet", "Quiet", "false"], ["book", "Bought a book", "false"], ["pick", "Pick", "false"]],
          ["CX1-ZED", "CX3-ZED", "CX4-ZED", "CX5-ZED"]])
        && lately === "2 customers." && quiet === "1 customer." && noBook === "Choose a book. 0 customers." && J(bookKeys) === J(["salt", "oil"]) && oil === "2 customers."
        && pick0 === "0 customers." && pick2 === "1 customer. Skipped: 1 turned announcements off."
        && J(ready) === J(["false", "Send to 3", "24 of 200"]) && J(armed) === J(["Tap again to send to 3", 0]) && disarmed === "Send to 3",
        "C10 Tell customers stands beside the Messages lede; its sheet counts Everyone, Bought lately, Quiet, a book and Pick off the audience and their chats, says who the book "
        + "will skip, and Send waits for words and a second tap: " + J([first, lately, quiet, noBook, bookKeys, oil, pick0, pick2, ready, armed, disarmed]));
      ok(J(run1) === J([[U1, J(["ann", "message", "rid"]), "We open on Sunday.", true], [U4, J(["ann", "message", "rid"]), "We open on Sunday.", true], [U5, J(["ann", "message", "rid"]), "We open on Sunday.", true]])
        && new Set(id1).size === 1 && /^ann-[a-z0-9]+-[0-9a-f]{16}$/.test(id1[0]) && id1[0].length <= 64
        && line1 === "Sent to 1 customer. Skipped: 1 turned announcements off, 1 had one today. Not sent to 1: tap Send to try them again." && status1 === line1
        && raw1 === "The Counter could not be reached."
        && J(run2) === J([[U4, id1[0]]]) && line2 === "Sent to 2 customers. Skipped: 1 turned announcements off, 1 had one today." && raw2 === ""
        && J(run3.map((x) => x[0])) === J([U1, U4, U5]) && new Set(run3.map((x) => x[1])).size === 1 && run3[0][1] !== id1[0]
        && id3.length === 3 && new Set(id3).size === 1 && id3[0] !== id1[0] && id3[0] !== run3[0][1],
        "C10b Send goes one request a customer under one id, the words as said once; a customer the book skips by its code is counted with the others, a failure is said with its "
        + "reason, and Send again goes under the same id to that customer alone, the line counting the whole announcement; once none failed, the same words again take a new id, "
        + "and so do new words: " + J([run1, id1, line1, raw1, status1, run2, line2, raw2, run3, id3]));
      /* the tag on his announcement in the chat */
      await click(d.querySelector('[data-act="vend.sheet-close"]'));
      await click(d.querySelector('#makerChatList [data-thread="' + U1 + '"] .amb-row__main')); await p.work.quiet();
      const lineOf = (s) => [...d.getElementById("makerChatLines").children].find((li) => li.classList.contains("amb-msg") && t(li.querySelector(".amb-msg__text")).includes(s));
      const tags = (s) => (lineOf(s) ? [...lineOf(s).querySelectorAll(".amb-msg__meta .chattag")].map(t) : null);
      ok(J(tags("We open on Sunday")) === J(["Announcement"]) && J(tags("When do you open")) === J([]),
        "C10c his announcement carries Announcement in its meta in his chat; their line does not: " + J([tags("We open on Sunday"), tags("When do you open")]));
    } finally { p.w.close(); }
    /* C10d: the count read off their chats, one today and two this week (one of them deleted, kept as annCut), and words the Desk refuses for every
       customer, said with the reason and no Send again (Fable's review L1 and M3) */
    {
      const NOWISH = new Date(Date.now() - 1000).toISOString();
      const threads2 = [{ u: U1, quiet: null, msgs: [{ by: "desk", at: NOWISH, text: "Closed on Friday.", ann: rid("an-adm-today") }] },
        { u: U3, quiet: null, annCut: [ago(2 * 86400)], msgs: [{ by: "desk", at: ago(3 * 86400), text: "Open late.", ann: rid("an-adm-week") }] }];
      const q = await richOwnerPage({ pageWork, threads: () => ({ ok: true, threads: copy(threads2) }),
        sheetAnswer: (j) => ({ ...j, accounts: j.accounts.concat([{ username: U5, code: "CX5-ZED", account: true, t: { owed: 0, toGet: 0, refund: 0, pend: 0 }, flag: "clear", seen: { opens: 1 } }]) }),
        extra: (route, body) => {
          if (route === "/all/maker/audience") return { ok: true, reading: { today: day(0), books: [], codes: {} } };
          if (/^\/all\/maker\/threads\/[a-z0-9-]+$/.test(route) && body && body.ann === true) return { refuse: "Those words name a customer's code.", status: 400 };
          return undefined;
        } });
      try {
        const d = q.d, w = q.w, click = async (e) => { if (e) e.click(); await q.work.quiet(); };
        await q.work.quiet();
        enter(d, "customers", "messages"); await q.work.quiet(); await q.work.quiet();
        await click(d.querySelector('[data-in="customers.messages"] [data-act="chat.tell"]')); await q.work.quiet(); await q.work.quiet();
        const sh = () => d.getElementById("vSheet"), m = d.getElementById("tellMsg"), sendB = () => sh() && sh().querySelector('[data-act="chat.tell-send"]');
        const count0 = t(sh() && sh().querySelector(".tellcount"));
        if (m) { m.value = "Ring CX4-ZED."; m.dispatchEvent(new w.Event("input", { bubbles: true })); }
        await click(sendB()); await click(sendB()); await q.work.quiet(); await q.work.quiet();
        const tried = q.posts.filter((x) => /^\/all\/maker\/threads\/[a-z0-9-]+$/.test(x.route)).map((x) => x.route.split("/").pop());
        const sd = sh() && sh().querySelector(".tellsaid"), line = t(sd && sd.firstChild), raw = t(sd && sd.querySelector(".rraw"));
        ok(count0 === "2 customers. Skipped: 1 had one today, 1 had two this week." && J(tried) === J([U4, U5])
          && line === "Sent to 0 customers. Skipped: 1 had one today, 1 had two this week. Not sent to 2: the Counter refused the words. Change them to send again."
          && raw === "Those words name a customer's code.",
          "C10d the sheet reads one today and two this week off their chats, a deleted one counted; words the Desk refuses for every customer are said with the reason, "
          + "and the line asks for other words, not Send again: " + J([count0, tried, line, raw]));
      } finally { q.w.close(); }
    }
  }
}
