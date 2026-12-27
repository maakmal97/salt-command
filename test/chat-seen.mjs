/* test/chat-seen.mjs: CHAT STEP 2b (/mnt/project-files/chat-step2/plan.md in the project, and
 * his "Accept all four" of the same day: seen ticks shown both ways): a line Seen once the other side has had it on screen, and a chat he pins first
 * in his list, on Salt Admin and Salt Counter (Ambient 0.7.61). Each check is red under its own mutation (test/chat-seen.mutations.json). Every
 * code, name and word is invented.
 *  A. the book and the relays
 *   1  a customer's seen on an order marks the moment of his newest line, read off the book's own copy (never the body); a second is none, and
 *      with no line of his it is none; his seen the same the other way
 *   2  a seen and a pin mark nothing (no last-touched, so no reconcile and no ring) and wake nobody, and a customer's seen never nudges the Desk
 *   3  a seen and a pin on their messages append no line and leave the thread's moment, which orders his list, where it was; a pin on an account
 *      with no thread makes one with no line; Unpin takes it off; a customer cannot pin
 *   4  the book's customer op answers a seen already marked as none and appends nothing
 *   5  their page is handed both seen moments on an order and on their messages, never his pin or his No reply needed
 *   6  the relays take seen and pin alone and refuse them beside a message: Salt Admin's thread relay (both halves), the order's move (both
 *      halves and the same-move check), and the thread relay sends them on alone with their id
 *  B. Salt Counter
 *   7  my line says Seen with two ticks once his seen reaches it, a newer one Sent with one; their messages the same
 *   8  the order open on a page that is hidden tells the book nothing; shown, it tells it once (POST /orders/<id>/seen), and a redraw does not again
 *   9  their messages already seen tell nothing; a new line of his while the sheet is open tells the book once ({seen: true} with its id)
 *  10  his read-only view tells the book nothing
 *  C. Salt Admin
 *  11  his lines say Seen by each conversation's own seen (their messages seen, the order not), Sent with one tick where not
 *  12  the list tells nothing; the chat opened tells the book once a conversation that has a line of theirs he has not seen, and a read that
 *      redraws it does not again; with the chat left for another place a new line of theirs tells nothing
 *  13  Pin sends {rid, pin: true} on their messages and the chat stands under Pinned, out of To do, still Waiting and still counted in the status
 *      line; Unpin sends pin: false and puts it back */
import { webcrypto } from "node:crypto";
import { decideCustomer, decideDesk, decideThread, applyEvent, customerView, threadView, marksOf, wakes } from "../stmt/orders.js";
import { nudgesDesk } from "../stmt/orderbook.js";
import { orderMoveFault, sameMove } from "../stmt/maker.js";
import { makerCommunicationFault, makerOrderFault } from "../src/maker.js";
import { threadRelay } from "../src/orders.js";
import { orderBook } from "./orderbook-harness.mjs";
import { richOwnerPage, enter, byAct } from "./maker-act.mjs";
import * as C from "../tools/stmt-crypto.mjs";
import desk from "../src/worker.js";
import counter from "../stmt/worker.js";
import { TEST_USER, TEST_PASS, fixKey, exampleThread } from "../stmt/testfix.js";
import { build, sealFixture } from "../tools/testfix.mjs";
import { signIns } from "./signins-harness.mjs";
const J = JSON.stringify;
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const U1 = "abcd-efgh";
const rid = (s) => (s + "x".repeat(32)).slice(0, 32);
const ago = (s) => new Date(Date.now() - s * 1e3).toISOString();
/* a line's state, as a reader and a test read it: its words, whether it is seen, and the glyph beside the word */
const stateOf = (li) => { const s = li && li.querySelector(".amb-msg__state"), u = s && s.querySelector("svg.amb-icon > use");
  return s ? [t(s), s.classList.contains("is-seen"), u ? u.getAttribute("href") : ""] : null; };

export async function run({ ok, pageWork }) {
  /* ---------------- A. the book and the relays ---------------- */
  {
    const AT0 = "2026-12-18T02:00:00.000Z", AT1 = "2026-12-18T03:00:00.000Z", AT2 = "2026-12-18T04:00:00.000Z", AT3 = "2026-12-18T05:00:00.000Z";
    const order = { id: "20261218100000-cs01", u: U1, at: AT0, status: "acknowledged", product: "salt", qty: 1, total: 100, delivery: 0, paid: 0, moved: 0, payments: [],
      history: [{ at: AT0, status: "placed", by: "customer" }], msgs: [{ at: AT0, by: "customer", text: "Is it in?" }, { at: AT1, by: "desk", text: "Yes." }, { at: AT2, by: "desk", text: "Come at six." }] };
    /* 1 */
    const c1 = decideCustomer(order, "seen", { upto: "d:2099-01-01T00:00:00.000Z" }, [order], AT3);
    const o1 = c1.ev ? applyEvent(JSON.parse(J(order)), c1.ev).order : null;
    const c2 = o1 ? decideCustomer(o1, "seen", { upto: "d:" + AT2 }, [o1], AT3) : null;
    const none = decideCustomer(Object.assign({}, order, { msgs: [order.msgs[0]] }), "seen", { upto: "d:" + AT2 }, [order], AT3);
    const d1 = decideDesk(order, { seen: true, upto: "c:" + AT0 }, AT3), o2 = d1.ev ? applyEvent(JSON.parse(J(o1 || order)), d1.ev).order : null, d2 = o2 ? decideDesk(o2, { seen: true, upto: "c:" + AT0 }, AT3) : null;
    /* Fable's review M2: the page names the newest line of the other side it drew; a line that landed after it is not marked */
    const shown = decideCustomer(order, "seen", { upto: "d:" + AT1 }, [order], AT3);
    const bad = [decideCustomer(order, "seen", {}, [order], AT3), decideCustomer(order, "seen", { upto: "c:" + AT0 }, [order], AT3), decideCustomer(order, "seen", { upto: AT2 }, [order], AT3),
      decideDesk(order, { seen: true }, AT3), decideDesk(order, { seen: true, upto: "d:" + AT1 }, AT3),
      decideCustomer(order, "seen", { upto: "d:" + AT2, text: "Hello." }, [order], AT3), decideCustomer(order, "seen", { upto: "d:no-such-line" }, [order], AT3)];
    const back = o2 ? applyEvent(JSON.parse(J(o2)), { kind: "seen", at: AT3, by: "customer", upto: AT1 }).order : null;
    ok(!!c1.ev && J(c1.ev) === J({ kind: "seen", at: AT3, by: "customer", upto: AT2 }) && !!o1 && J(o1.seen) === J({ customer: AT2 }) && J(c2) === J({ none: true }) && J(none) === J({ none: true })
      && !!d1.ev && d1.ev.by === "desk" && d1.ev.upto === AT0 && !!o2 && J(o2.seen) === J({ customer: AT2, desk: AT0 }) && J(d2) === J({ none: true }) && J(o2.msgs) === J(order.msgs) && J(o2.history) === J(order.history)
      && !!back && J(back.seen) === J({ customer: AT2, desk: AT0 })
      && !!shown.ev && shown.ev.upto === AT1 && bad.every((x) => x.status === 400 && !x.ev && !x.none),
      "A1 a seen marks the moment of the newest line of the other side at or before the line the page names, from the book's copy; a second and one with no such line are none; one naming no line, or a line of its own side, is refused; an older seen replayed moves nothing back: " + J([c1, o1 && o1.seen, c2, none, d1, o2 && o2.seen, d2, back && back.seen, shown, bad]));
    /* 2 */
    const tseen = { kind: "tseen", at: AT3, by: "customer", upto: AT1, u: U1 }, tpin = { kind: "tpin", at: AT3, on: true, u: U1 };
    const marks = [c1.ev, d1.ev, tseen, tpin].map((ev) => (ev ? J(marksOf(ev, order)) : "no event")), woke = [c1.ev, d1.ev, tseen, tpin].map((ev) => (ev ? wakes(ev, order, false) : "no event"));
    const nudge = [nudgesDesk("customer", { u: U1, action: "seen" }, { ok: true, order: { u: U1 } }), nudgesDesk("tsay", { u: U1, body: { seen: true } }, { ok: true, order: { u: U1 } }),
      nudgesDesk("customer", { u: U1, action: "say" }, { ok: true, order: { u: U1 } }), nudgesDesk("tsay", { u: U1, body: { text: "Hi" } }, { ok: true, order: { u: U1 } })];
    ok(marks.every((m) => m === "[]") && woke.every((w) => w === null) && J(nudge) === J([false, false, true, true]),
      "A2 a seen and a pin mark nothing and wake nobody, and a customer's seen never nudges the Desk (a line still does): " + J([marks, woke, nudge]));
    /* 3 */
    const thread = { id: "thread", u: U1, kind: "thread", at: AT1, msgs: [{ at: AT0, by: "customer", text: "Is Friday open?" }, { at: AT1, by: "desk", text: "Until five." }] };
    const ts = decideThread(thread, { seen: true, rid: rid("cs-ts"), upto: "d:" + AT1 }, "customer", AT3, U1), tf = ts.ev ? applyEvent(JSON.parse(J(thread)), ts.ev).order : null;
    const tp = decideThread(tf || thread, { pin: true }, "desk", AT3, U1), tpf = tp.ev ? applyEvent(JSON.parse(J(tf || thread)), tp.ev).order : null;
    const again = tpf ? decideThread(tpf, { pin: true }, "desk", AT3, U1) : null;
    const off = tpf ? decideThread(tpf, { pin: false }, "desk", AT3, U1) : null, offf = off && off.ev ? applyEvent(JSON.parse(J(tpf)), off.ev).order : null;
    const fresh = decideThread(null, { pin: true }, "desk", AT3, U1), freshf = fresh.ev ? applyEvent(null, fresh.ev).order : null;
    const theirs = decideThread(thread, { pin: true }, "customer", AT3, U1), mixed = decideThread(thread, { seen: true, upto: "c:" + AT0, message: "Hi" }, "desk", AT3, U1);
    const noLine = decideThread(thread, { seen: true, rid: rid("cs-tn") }, "desk", AT3, U1), pinUpto = decideThread(thread, { pin: true, upto: "c:" + AT0 }, "desk", AT3, U1);
    ok(!!tf && J(tf.msgs) === J(thread.msgs) && tf.at === AT1 && J(tf.seen) === J({ customer: AT1 }) && !!tpf && tpf.pin === AT3 && tpf.at === AT1 && J(tpf.msgs) === J(thread.msgs)
      && J(again) === J({ none: true }) && !!offf && !("pin" in offf) && offf.at === AT1 && !!freshf && freshf.pin === AT3 && J(freshf.msgs) === J([]) && freshf.u === U1
      && !!theirs.error && !theirs.ev && mixed.status === 400 && !mixed.ev && noLine.status === 400 && pinUpto.status === 400,
      "A3 a seen and a pin on their messages append no line and leave its moment; a pin makes their messages with no line; Unpin takes it off; a customer cannot pin: " + J([tf, tpf, again, offf, freshf, theirs.error, mixed, noLine, pinUpto]));
    /* 4 */
    const h = orderBook({});
    const ask = async (op, body) => { const r = await h.book.fetch(new Request("https://orderbook/" + op, { method: "POST", body: J(body) })); return Object.assign({ http: r.status }, await r.json()); };
    h.book.append(null, U1, order.id, { kind: "copy", at: AT0, order: JSON.parse(J(order)) }, null);
    const count = () => h.state.storage.sql.exec("SELECT COUNT(*) AS n FROM ev").toArray()[0].n;
    const n0 = count(), s1 = await ask("customer", { u: U1, id: order.id, action: "seen", body: { upto: "d:" + AT2 } }), n1 = count();
    let s2; try { s2 = await ask("customer", { u: U1, id: order.id, action: "seen", body: { upto: "d:" + AT2 } }); } catch (e) { s2 = { thrown: String(e && e.message) }; }
    const n2 = count();
    /* Fable's review L3: his seen on their messages already marked, under a fresh id, records nothing either */
    h.book.append(null, U1, "thread", { kind: "tsay", at: AT0, by: "customer", text: "Is Friday open?", u: U1 }, null);
    const t1 = await ask("tdesk", { u: U1, rid: rid("cs-t1"), body: { seen: true, upto: "c:" + AT0 } }), n3 = count();
    const t2 = await ask("tdesk", { u: U1, rid: rid("cs-t2"), body: { seen: true, upto: "c:" + AT0 } }), n4 = count();
    ok(s1.ok && !s1.none && J(s1.order.seen) === J({ customer: AT2 }) && n1 === n0 + 1 && s2.ok === true && s2.none === true && n2 === n1 && J(s2.order.seen) === J({ customer: AT2 })
      && t1.ok && !t1.none && t2.ok && t2.none === true && n4 === n3,
      "A4 the book answers a seen already marked as none and appends nothing, on an order and on their messages under a fresh id: " + J([s1.none, s1.order && s1.order.seen, s2, [n0, n1, n2], t1.none, t2.none, [n3, n4]]));
    /* 5 */
    const planted = Object.assign(JSON.parse(J(tpf || thread)), { quiet: AT1, seen: { customer: AT1, desk: AT0, extra: "desk only" } });
    const tvEmpty = threadView({ id: "thread", u: U1, kind: "thread", at: AT3, msgs: [], pin: AT3 });
    const tv = threadView(planted), cv = customerView(Object.assign(JSON.parse(J(order)), { seen: { customer: AT2, desk: AT0 } }));
    ok(J(tv.seen) === J({ customer: AT1, desk: AT0 }) && !("pin" in tv) && !("quiet" in tv) && !/desk only/.test(J(tv)) && J(cv.seen) === J({ customer: AT2, desk: AT0 }) && J(tvEmpty) === J({ at: null, msgs: [] }),
      "A5 their page is handed both seen moments, on an order and on their messages, never his pin or No reply needed, and messages a pin made with no line have no moment: " + J([tv, cv.seen, tvEmpty]));
    /* 6 */
    const R = rid("cs-relay"), LC = "c:2026-12-18T02:00:00.000Z", LD = "d:2026-12-18T03:00:00.000Z";
    const th6 = [makerCommunicationFault("thread", { rid: R, seen: true, upto: LC }), makerCommunicationFault("thread", { rid: R, pin: true }), makerCommunicationFault("thread", { rid: R, pin: false }),
      makerCommunicationFault("thread", { rid: R, seen: true, upto: LC, message: "Hi" }), makerCommunicationFault("thread", { rid: R, pin: "yes" }), makerCommunicationFault("thread", { rid: R, seen: false, upto: LC }),
      makerCommunicationFault("thread", { rid: R, seen: true, upto: LC, pin: true }), makerCommunicationFault("thread", { rid: R, pin: true, noReply: true }),
      makerCommunicationFault("thread", { rid: R, seen: true }), makerCommunicationFault("thread", { rid: R, seen: true, upto: LD }), makerCommunicationFault("thread", { rid: R, pin: true, upto: LC }),
      makerCommunicationFault("thread", { rid: R, message: "Hi", upto: LC })];
    const mv6 = [orderMoveFault("move", { rid: R, seen: true, upto: LC }), orderMoveFault("move", { rid: R, seen: true, upto: LC, message: "Hi" }), orderMoveFault("move", { rid: R, seen: false, upto: LC }),
      makerOrderFault("move", { rid: R, seen: true, upto: LC }), makerOrderFault("move", { rid: R, seen: true, upto: LC, noReply: true }), makerOrderFault("move", { rid: R, seen: "yes", upto: LC }),
      orderMoveFault("move", { rid: R, seen: true }), orderMoveFault("move", { rid: R, seen: true, upto: LD }), orderMoveFault("move", { rid: R, noReply: true, upto: LC }),
      makerOrderFault("move", { rid: R, seen: true }), makerOrderFault("move", { rid: R, seen: true, upto: LD }), makerOrderFault("move", { rid: R, message: "Hi", upto: LC })];
    const same6 = [sameMove("move", { seen: true, upto: LC }, { seen: true, upto: LC }), sameMove("move", { seen: true, upto: LC }, { noReply: true }), sameMove("move", { noReply: true }, { seen: true, upto: LC }),
      sameMove("move", { seen: true, upto: LC }, { seen: true, upto: "c:2026-12-18T04:00:00.000Z" })];
    const sent = [];
    const env = { STMT_DESK_KEY: "cs-key", STMT_SITE: { fetch: async (url, init) => { sent.push({ url: String(url), body: JSON.parse(init.body) }); return Response.json({ ok: true, thread: { u: U1, msgs: [] } }); } },
      SALT_QUEUE: { get: async () => ({}) } };
    const rs = await threadRelay(env, U1, { rid: R, seen: true, upto: LC }), rp = await threadRelay(env, U1, { rid: R, pin: false });
    /* Fable's review L5: the Desk's own route reaches the relay unchecked, so words beside a seen or a pin are refused there, never dropped */
    const rw = await threadRelay(env, U1, { rid: R, seen: true, upto: LC, message: "Hi" }), rq = await threadRelay(env, U1, { rid: R, pin: true, noReply: true }),
      rsp = await threadRelay(env, U1, { rid: R, seen: true, upto: LC, pin: true });
    ok(th6.slice(0, 3).every((x) => x === "") && th6.slice(3).every((x) => x !== "") && mv6.every((x, i) => (i === 0 || i === 3 ? x === "" : x !== ""))
      && J(same6) === J([true, false, false, false]) && rs.ok && rp.ok && rw.status === 400 && rq.status === 400 && rsp.status === 400
      && J(sent.map((x) => x.body)) === J([{ seen: true, upto: LC, rid: R }, { pin: false, rid: R }]) && sent.every((x) => /\/desk\/threads\/abcd-efgh$/.test(x.url)),
      "A6 the relays take seen with the line it names, and pin, alone, refuse them beside anything else and a line of the wrong side, and send them on alone with their id: " + J([th6, mv6, same6, sent, rw, rq, rsp]));
  }

  /* 7: the whole road, as the phone and Salt Admin take it: Salt Admin's request through the Desk to the Counter's book, the customer's own
     routes, and a practice account's fixture */
  {
    class Store {
      values = new Map();
      async get(key, type) { const v = this.values.get(key) ?? null; return v === null || type !== "json" ? v : JSON.parse(v); }
      async put(key, value) { this.values.set(key, value); }
      async delete(key) { this.values.delete(key); }
      async list({ prefix = "" } = {}) { return { keys: [...this.values.keys()].filter((n) => n.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; }
    }
    const store = new Store(), queue = new Store(), pushes = [];
    const team = "chat-seen-fixture", audience = "chat-seen-audience", kid = "chat-seen-key";
    const signing = await webcrypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
    const publicKey = await webcrypto.subtle.exportKey("jwk", signing.publicKey);
    const pushSigning = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const env = { STMT: store, SIGNINS: signIns(store), ACCESS_TEAM: team, ACCESS_AUD: audience, STMT_MASTER: "chat-seen-local-master",
      STMT_DESK_KEY: "chat-seen-desk-test-capability-0000001", COUNTER_MAKER_KEY: "chat-seen-maker-test-capability-000001",
      STMT_VAPID_PRIVATE_JWK: JSON.stringify(await webcrypto.subtle.exportKey("jwk", pushSigning.privateKey)), STMT_VAPID_PUBLIC_KEY: "chat-seen-public-push-key" };
    const harness = orderBook(env); env.ORDERBOOK = harness.ns;
    const deskEnv = { SALT_QUEUE: queue, COUNTER_MAKER_KEY: env.COUNTER_MAKER_KEY, STMT_DESK_KEY: env.STMT_DESK_KEY,
      STMT_SITE: { fetch: (url, init) => counter.fetch(new Request(url, init), env) } };
    env.DESK_MAKER = { fetch: (request) => desk.fetch(request, deskEnv, { waitUntil() {} }) };
    const owner_ = (await import("node:fs")).readFileSync(new URL("../stmt/maker.js", import.meta.url), "utf8").match(/OWNER_EMAIL = "([^"]+)"/)[1];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      if (String(url) === "https://" + team + ".cloudflareaccess.com/cdn-cgi/access/certs") return Response.json({ keys: [{ ...publicKey, kid }] });
      if (String(url) === "https://push.fixture.test/send") { pushes.push(init); return new Response(null, { status: 201 }); }
      throw new Error("Unexpected chat seen fixture request: " + url);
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
      const password = C.newPassword(), ck = await C.contentKey("chat-seen-fixture", U1);
      await store.put("u:" + U1, J({ u: U1, verifier: await C.makeVerifier(password), wrap: await C.wrapKey(password, ck), env: await C.encryptWith(ck, J({ statements: [] })) }));
      await store.put("push:" + U1 + ":fixture", J({ endpoint: "https://push.fixture.test/send" }));
      const me = as(await sessionOf(U1, password));
      /* their messages: a line of theirs, his answer, then each side's seen and his pin */
      await me("/thread", { text: "When can I collect?", rid: rid("cs-e2e-c1") });
      await owner("/all/maker/threads/" + U1, { message: "From nine.", rid: rid("cs-e2e-d1") });
      const pushed0 = pushes.length;
      const read0 = await me("/thread"), cLine = read0.thread.msgs.find((m) => m.by === "customer"), dLine = read0.thread.msgs.find((m) => m.by === "desk");
      const cs = await me("/thread", { seen: true, rid: rid("cs-e2e-cs"), upto: "d:" + dLine.at }), cs2 = await me("/thread", { seen: true, rid: rid("cs-e2e-cs2"), upto: "d:" + dLine.at });
      const ds = await owner("/all/maker/threads/" + U1, { rid: rid("cs-e2e-ds"), seen: true, upto: "c:" + cLine.at });
      const pin = await owner("/all/maker/threads/" + U1, { rid: rid("cs-e2e-pin"), pin: true });
      const listed = (await owner("/all/maker/threads")).threads.find((x) => x.u === U1);
      const theirView = await me("/thread");
      const unpin = await owner("/all/maker/threads/" + U1, { rid: rid("cs-e2e-unpin"), pin: false });
      const listed2 = (await owner("/all/maker/threads")).threads.find((x) => x.u === U1);
      const mixed = await owner("/all/maker/threads/" + U1, { rid: rid("cs-e2e-mix"), seen: true, upto: "c:" + cLine.at, message: "Hi" });
      /* an order: their seen by its own route, his by the order's move */
      const OAT = new Date(Date.now() - 3600e3).toISOString(), OBT = new Date(Date.now() - 1800e3).toISOString();
      const oid = "20261218090000-cse2";
      harness.book.append(null, U1, oid, { kind: "copy", at: OAT, order: { id: oid, u: U1, at: OAT, status: "acknowledged", product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, mode: "collect",
        paid: 0, moved: 0, payments: [], history: [{ at: OAT, status: "placed", by: "customer" }, { at: OAT, status: "acknowledged", by: "desk" }],
        msgs: [{ at: OAT, by: "customer", text: "Is it in?" }, { at: OBT, by: "desk", text: "Yes, after two." }] } }, null);
      const os = await me("/orders/" + oid + "/seen", { upto: "d:" + OBT });
      const om = await owner("/all/maker/orders/" + oid + "/move", { rid: rid("cs-e2e-om"), seen: true, upto: "c:" + OAT });
      const oBook = harness.book.order(U1, oid);
      const pushedSeen = pushes.length - pushed0;
      /* a practice account: the same three in its fixture */
      const fk = await C.contentKey("chat-seen-test-account", TEST_USER), fw = await C.wrapKey(TEST_PASS, fk);
      await store.put("u:" + TEST_USER, J({ u: TEST_USER, test: true, wrap: fw, verifier: await C.makeVerifier(TEST_PASS), env: await C.encryptWith(fk, J({ statements: [] })) }));
      await store.put(fixKey(TEST_USER), J(await sealFixture(build(new Date("2026-10-01T01:00:00.000Z")), { wrap: fw }, TEST_PASS)));
      const ex = as(await sessionOf(TEST_USER, TEST_PASS));
      await owner("/all/maker/threads/" + TEST_USER, { message: "An example answer.", rid: rid("cs-e2e-xd") });
      const xTheirs = (await exampleThread(env, TEST_USER)).msgs.filter((m) => m.by === "customer").pop();
      const xHis = (await exampleThread(env, TEST_USER)).msgs.filter((m) => m.by === "desk").pop();
      const xds = await owner("/all/maker/threads/" + TEST_USER, { rid: rid("cs-e2e-xds"), seen: true, upto: "c:" + xTheirs.at });
      const xcs = await ex("/thread", { seen: true, rid: rid("cs-e2e-xcs"), upto: "d:" + xHis.at });
      const xpin = await owner("/all/maker/threads/" + TEST_USER, { rid: rid("cs-e2e-xpin"), pin: true });
      const xt = await exampleThread(env, TEST_USER), xMine = xt.msgs.filter((m) => m.by === "desk").pop();
      /* and on Salt Admin's practice surface, which answers a practice account's messages itself */
      await ex("/thread", { text: "One more example question.", rid: rid("cs-e2e-xc2") });
      const xNew = (await exampleThread(env, TEST_USER)).msgs.filter((m) => m.by === "customer").pop();
      const tsSeen = await owner("/all/test/maker/threads/" + TEST_USER, { rid: rid("cs-e2e-tss"), seen: true, upto: "c:" + xNew.at });
      const tsUnpin = await owner("/all/test/maker/threads/" + TEST_USER, { rid: rid("cs-e2e-tsu"), pin: false });
      const tsMix = await owner("/all/test/maker/threads/" + TEST_USER, { rid: rid("cs-e2e-tsm"), seen: true, upto: "c:" + xNew.at, pin: true });
      /* a seen naming no line, and a pin naming one, are refused at the practice surface's own door, before the fixture spends a receipt */
      const tsNoLine = await owner("/all/test/maker/threads/" + TEST_USER, { rid: rid("cs-e2e-tsn"), seen: true });
      const tsPinUpto = await owner("/all/test/maker/threads/" + TEST_USER, { rid: rid("cs-e2e-tsp"), pin: true, upto: "c:" + xNew.at });
      const door = (x) => x.http === 400 && /^A reply needs its fixed request id/.test(String(x.error || ""));
      const xt2 = await exampleThread(env, TEST_USER);
      ok(cs.http === 200 && J(cs.thread && cs.thread.seen) === J({ customer: dLine.at }) && cs2.http === 200
        && ds.http === 200 && pin.http === 200 && !!listed && J(listed.seen) === J({ customer: dLine.at, desk: cLine.at }) && !!listed.pin && listed.msgs.length === 2
        && J(theirView.thread.seen) === J({ customer: dLine.at, desk: cLine.at }) && !("pin" in theirView.thread)
        && unpin.http === 200 && !!listed2 && !listed2.pin && mixed.http === 400
        && os.http === 200 && om.http === 200 && !!oBook && J(oBook.seen) === J({ customer: OBT, desk: OAT }) && J(oBook.msgs.map((m) => m.text)) === J(["Is it in?", "Yes, after two."])
        && pushedSeen === 0
        && xds.http === 200 && xcs.http === 200 && xpin.http === 200 && !!xTheirs && !!xMine && J(xt.seen) === J({ desk: xTheirs.at, customer: xMine.at }) && !!xt.pin
        && tsSeen.http === 200 && tsUnpin.http === 200 && !!tsUnpin.thread && tsUnpin.thread.u === TEST_USER && tsMix.http === 400 && door(tsNoLine) && door(tsPinUpto) && !!xNew && xNew.text === "One more example question." && !!xt2 && xt2.seen && xt2.seen.desk === xNew.at && !xt2.pin,
        "A7 the whole road: their seen and his on their messages and on an order reach the book, his pin stands in his list and never on their page, Unpin takes it off, "
        + "a seen beside a message is refused, nothing is pushed, and a practice account's fixture takes the same three, by the Desk and by Salt Admin's practice surface: "
        + J([cs.http, cs.thread && cs.thread.seen, cs2.http, ds.http, pin.http, listed && [listed.seen, listed.pin, listed.msgs.length], theirView.thread, unpin.http, listed2 && listed2.pin, mixed,
          os, om, oBook && oBook.seen, pushedSeen, xds, xcs, xpin, xt && [xt.seen, xt.pin], tsSeen, tsUnpin, tsMix, tsNoLine, tsPinUpto, xt2 && [xt2.seen, xt2.pin]]));
    } finally { globalThis.fetch = originalFetch; harness.db.close(); }
  }
  /* ---------------- B. Salt Counter ---------------- */
  {
    const P = await import("../stmt/page.js");
    const { JSDOM } = await import("jsdom");
    const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return !!f(); };
    const settle = () => new Promise((r) => setTimeout(r, 120));
    const answer = (status, j) => ({ ok: status < 300, status, json: async () => j });
    const A = ago(3600), B = ago(1800), Cn = ago(900), D = ago(600), E = ago(60);
    const O = { id: "20261218100000-cs02", product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, paid: 0, moved: 0, mode: "collect", status: "acknowledged",
      at: A, history: [{ at: A, status: "placed", by: "customer" }, { at: A, status: "acknowledged", by: "desk" }],
      msgs: [{ at: A, by: "customer", text: "Is it in today?" }, { at: B, by: "desk", text: "Yes, after two." }, { at: Cn, by: "customer", text: "Can I come at three?" }], seen: { desk: A } };
    const TH = { at: D, msgs: [{ at: A, by: "customer", text: "Is Friday open?" }, { at: Cn, by: "customer", text: "And Sunday?" }, { at: D, by: "desk", text: "Until five." }], seen: { desk: A, customer: D } };
    const u = U1, pass = "fixture-pass-cs", ck = await C.contentKey("test-secret", u);
    const prices = { at: new Date().toISOString(), week: { monday: "2026-12-14", label: "14 to 20 Dec 2026" }, soon: [], products: [{ product: "salt", unit: "unit", basis: "yours", rate: 10, orders: 1, sizes: [{ q: 1, price: 10 }] }] };
    const opened = { ok: true, assoc: false, wrap: await C.wrapKey(pass, ck), session: "sess-cs-abcdefghij",
      env: await C.encryptWith(ck, JSON.stringify({ statements: [] })), prices: await C.encryptWith(ck, JSON.stringify(prices)) };
    /* a second account signed in on the same phone after Log out, its thread's newest line of his older than the first account's (Fable's review L2) */
    const U2c = "wxyz-abcd", pass2 = "fixture-pass-cs2", ck2 = await C.contentKey("test-secret", U2c), F = ago(300), G = ago(400);
    const opened2 = { ok: true, assoc: false, wrap: await C.wrapKey(pass2, ck2), session: "sess-cs-klmnopqrst",
      env: await C.encryptWith(ck2, JSON.stringify({ statements: [] })), prices: await C.encryptWith(ck2, JSON.stringify(prices)) };
    const TH2 = { at: F, msgs: [{ at: G, by: "customer", text: "Hello from the second." }, { at: F, by: "desk", text: "Hello, second." }], seen: { customer: G } };
    let cur = u;
    const seenPosts = [];
    let hidden = false;
    const dom = new JSDOM(P.landingPage(u, "ncs", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
      try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
      win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
      win.Element.prototype.getClientRects = function () { for (let e = this; e; e = e.parentElement) if (e.hidden) return []; return [{ top: 0, left: 0, right: 1, bottom: 1, width: 1, height: 1 }]; };
      Object.defineProperty(win.document, "hidden", { configurable: true, get: () => hidden });
      win.fetch = async (path, init) => {
        const r = String(path), m = (init && init.method) || "GET";
        if (r === "/open") { cur = JSON.parse(init.body).u; return answer(200, cur === U2c ? opened2 : opened); }
        if (r === "/account") return answer(200, cur === U2c ? opened2 : opened);
        if (cur === U2c && r === "/orders" && m === "GET") return answer(200, { ok: true, orders: [], claims: [] });
        if (cur === U2c && r === "/thread") { if (m === "POST") seenPosts.push({ r, u: cur, body: JSON.parse(init.body) }); return answer(200, { ok: true, thread: JSON.parse(J(TH2)) }); }
        if (r === "/orders" && m === "GET") return answer(200, { ok: true, orders: [JSON.parse(J(O))], claims: [] });
        if (m === "POST" && r === "/orders/" + O.id + "/seen") { seenPosts.push({ r, body: JSON.parse(init.body) }); O.seen = Object.assign({}, O.seen, { customer: B }); return answer(200, { ok: true, order: JSON.parse(J(O)) }); }
        if (r === "/thread" && m === "GET") return answer(200, { ok: true, thread: JSON.parse(J(TH)) });
        /* a seen on their messages is answered ok, and the reads after it lag behind it (the page must not tell it again meanwhile) */
        if (r === "/thread" && m === "POST") { seenPosts.push({ r, body: JSON.parse(init.body) }); return answer(200, { ok: true, thread: JSON.parse(J(TH)) }); }
        return answer(404, { ok: false });
      };
    } });
    const w = dom.window, d = w.document;
    try {
      d.getElementById("un").value = u; d.getElementById("pw").value = pass;
      d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => d.querySelector("#pPrices .pmark"));
      /* 8: hidden, the order opened tells nothing */
      hidden = true;
      d.querySelector('button[data-t="order"]').click();
      await until(() => d.querySelector('#pOrder [data-row="' + O.id + '"]'));
      d.querySelector('#pOrder [data-row="' + O.id + '"]').click();
      await until(() => d.querySelector('#pOrder .oscreen[data-order="' + O.id + '"] [data-part="thread"] .amb-msg'));
      await settle();
      const whileHidden = seenPosts.length;
      hidden = false;
      d.querySelector('#pOrder [data-row="' + O.id + '"]').click();
      await until(() => seenPosts.length > 0); await settle();
      const firstPost = seenPosts.slice();
      d.querySelector('#pOrder [data-row="' + O.id + '"]').click(); await settle();
      ok(whileHidden === 0 && firstPost.length === 1 && firstPost[0].r === "/orders/" + O.id + "/seen" && J(firstPost[0].body) === J({ upto: "d:" + B }) && seenPosts.length === 1,
        "B8 the order open on a hidden page tells the book nothing; shown, it tells it once, naming his newest line drawn, and opening it again does not: " + J([whileHidden, seenPosts]));
      /* 7 */
      const scr = () => d.querySelector('#pOrder .oscreen[data-order="' + O.id + '"]');
      const line = (s) => [...scr().querySelectorAll('[data-part="thread"] li.amb-msg')].find((li) => t(li.querySelector(".amb-msg__text")).includes(s));
      const st7 = [stateOf(line("Is it in today")), stateOf(line("Can I come")), stateOf(line("Yes, after two"))];
      /* 9: their messages, already seen, tell nothing; a new line of his while it is open tells the book once */
      const sheet = d.getElementById("thSheet"), log = d.getElementById("thLog");
      const thLine = (s) => [...log.querySelectorAll("li.amb-msg")].find((li) => t(li.querySelector(".amb-msg__text")).includes(s));
      seenPosts.length = 0;
      d.querySelector('[data-thread="1"]').click();
      await until(() => !sheet.hidden && thLine("Until five.")); await settle();
      const quietOpen = seenPosts.length, st7t = [stateOf(thLine("Is Friday open")), stateOf(thLine("And Sunday"))];
      TH.msgs.push({ at: E, by: "desk", text: "And Saturday until one." }); TH.at = E;
      await until(() => thLine("And Saturday"), 400); await until(() => seenPosts.length > 0); await settle(); await settle();
      ok(J(st7) === J([["Seen", true, "#amb-checks"], ["Sent", false, "#amb-check"], null]) && J(st7t) === J([["Seen", true, "#amb-checks"], ["Sent", false, "#amb-check"]]),
        "B7 my line says Seen with two ticks once his seen reaches it, a newer one Sent with one, his own lines no state; their messages the same: " + J([st7, st7t]));
      ok(quietOpen === 0 && seenPosts.length === 1 && seenPosts[0].r === "/thread" && seenPosts[0].body.seen === true && /^[A-Za-z0-9_-]{16,64}$/.test(String(seenPosts[0].body.rid || ""))
        && J(Object.keys(seenPosts[0].body).sort()) === J(["rid", "seen", "upto"]) && seenPosts[0].body.upto === "d:" + E,
        "B9 their messages already seen tell nothing; a new line of his while they are open tells the book once, with an id and that line's: " + J([quietOpen, seenPosts]));
      /* 9b: his seen moving on, and nothing else, redraws the line */
      TH.seen = Object.assign({}, TH.seen, { desk: Cn });
      const turned = await until(() => J(stateOf(thLine("And Sunday"))) === J(["Seen", true, "#amb-checks"]), 400);
      await settle();
      ok(turned && seenPosts.length === 1, "B9b their messages redraw when his seen alone moves on, and a line already told is not told again while the reads lag: " + J([stateOf(thLine("And Sunday")), seenPosts.length]));
      /* 9c: Log out, then a second account on the same phone: its own line of his is told, though older than the first account's */
      d.getElementById("thX").click();
      const lockB = d.getElementById("lock"); lockB.click(); lockB.click();
      await until(() => !d.getElementById("gate").hidden); await settle();
      seenPosts.length = 0;
      d.getElementById("un").value = U2c; d.getElementById("pw").value = pass2;
      d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
      await until(() => d.querySelector('[data-thread="1"]') && !d.getElementById("tabs").hidden); await settle();
      d.querySelector('[data-thread="1"]').click();
      await until(() => !sheet.hidden && thLine("Hello, second.")); await until(() => seenPosts.length > 0); await settle();
      ok(cur === U2c && seenPosts.length === 1 && seenPosts[0].u === U2c && seenPosts[0].body.upto === "d:" + F,
        "B9c a second account signed in on the same phone after Log out tells its own line of his, though it is older than the line told for the first: " + J([cur, seenPosts]));
    } finally { w.close(); }
  }
  /* 10: his read-only view */
  {
    const ck = await C.contentKey("chat-seen-secret", U1);
    const list = { at: "2026-12-18T00:00:00.000Z", week: { monday: "2026-12-14", label: "This week" }, soon: [], digest: "cs-list",
      products: [{ product: "salt", unit: "unit", basis: "tier", sizes: [{ q: 1, price: 100 }] }] };
    const openedAs = { ok: true, byMaster: true, session: "", assoc: false, card: null, wrapMaster: await C.wrapKey("fixture-master", ck),
      env: await C.encryptWith(ck, JSON.stringify({ statements: [] })),
      prices: Object.assign({ at: list.at, week: list.week.monday, digest: list.digest }, await C.encryptWith(ck, JSON.stringify(list))) };
    const A = ago(3600), B = ago(1800);
    const O = { id: "20261218100000-cs03", u: U1, at: A, status: "acknowledged", product: "salt", qty: 1, unit: 100, total: 100, mode: "collect", paid: 0, payments: [], moved: 0,
      history: [{ at: A, status: "placed", by: "customer" }], msgs: [{ at: A, by: "customer", text: "When can I collect?" }, { at: B, by: "desk", text: "After six." }] };
    const extra = (route) => route === "/open" ? openedAs : route === "/all/orders/" + U1 ? { ok: true, orders: [O], claims: [], links: [], max: 0 } : undefined;
    const p = await richOwnerPage({ pageWork, extra });
    try {
      enter(p.d, "customers", "accounts"); await p.work.quiet();
      byAct(p.d, "acct.open", U1).click(); await p.work.quiet();
      p.posts.length = 0;
      byAct(p.d.getElementById("aopen"), "acct.view-as").click(); await p.work.quiet();
      const tab = p.d.querySelector('[data-t="order"]'); if (tab) { tab.click(); await p.work.quiet(); }
      const row = p.d.querySelector('#pOrder [data-row="' + O.id + '"]'); if (row) { row.click(); await p.work.quiet(); }
      await new Promise((r) => setTimeout(r, 120)); await p.work.quiet();
      const drawn = !!p.d.querySelector('#pOrder .oscreen[data-order="' + O.id + '"] [data-part="thread"] li.amb-msg');
      const told = p.posts.filter((x) => /\/seen$/.test(x.route) || (x.body && x.body.seen !== undefined));
      ok(drawn && told.length === 0, "B10 his read-only view tells the book nothing: " + J([drawn, told]));
    } finally { p.w.close(); }
  }

  /* ---------------- C. Salt Admin ---------------- */
  {
    const T1 = ago(7200), T2 = ago(3600), T2b = ago(2700), T2c = ago(2400), T3 = ago(1800), T4 = ago(600), T5 = ago(30), U2 = "wxyz-abcd", U4 = "mnop-qrst";
    const fix = { threads: [{ u: U1, msgs: [{ by: "customer", at: T1, text: "Is the price the same next week?" }, { by: "desk", at: T2, text: "Yes, the same." },
      { by: "desk", at: T2b, text: "We open at eight." }, { by: "customer", at: T3, text: "Good, two then" }],
      quiet: null, seen: { customer: T2 } }, { u: U2, msgs: [{ by: "customer", at: T1, text: "Any rice this week?" }], quiet: null },
      /* a thread a pin made with no line, then unpinned (Fable's review L1) */
      { u: "qrst-uvwx", msgs: [], quiet: null }] };
    const pins = [];
    const p = await richOwnerPage({ pageWork, threads: () => ({ ok: true, threads: JSON.parse(J(fix.threads)) }),
      review: (j) => {
        const a1 = j.orders.find((o) => o.id === "ord-a1");
        a1.msgs = [{ by: "customer", at: T2, text: "Can it come before nine?" }, { by: "desk", at: T2c, text: "Yes, before nine." }, { by: "desk", at: T4, text: "On the way at eight." }];
        a1.seen = { customer: T2c };
        /* a customer whose chat is an order alone, no thread yet: a pin makes their thread */
        const a2 = j.orders.find((o) => o.id === "ord-a2");
        a2.u = U4; a2.msgs = [{ by: "customer", at: T1, text: "Is it ready?" }, { by: "desk", at: T2, text: "Yes, at the counter." }];
        return j;
      },
      extra: (route, body) => {
        if (route === "/all/maker/threads/" + U1 && body && typeof body.pin === "boolean") {
          pins.push(body);
          if (body.pin) fix.threads[0].pin = new Date().toISOString(); else delete fix.threads[0].pin;
          return { ok: true, thread: JSON.parse(J(fix.threads[0])) };
        }
        if (route === "/all/maker/threads/" + U4 && body && typeof body.pin === "boolean") {
          pins.push(body);
          let th = fix.threads.find((x) => x.u === U4);
          if (!th) { th = { u: U4, msgs: [], quiet: null }; fix.threads.push(th); }
          if (body.pin) th.pin = new Date().toISOString(); else delete th.pin;
          return { ok: true, thread: JSON.parse(J(th)) };
        }
        return undefined;
      } });
    try {
      const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); };
      const told = () => p.posts.filter((x) => x.body && x.body.seen !== undefined);
      await p.work.quiet();
      p.posts.length = 0;
      enter(d, "customers", "messages"); await p.work.quiet(); await p.work.quiet();
      const listTold = told().length;
      /* the chat's seens go one after another (Fable's review L4): with their messages' seen held, the order's waits */
      const releaseSeen = p.hold("/all/maker/threads/" + U1);
      d.querySelector('#makerChatList [data-thread="' + U1 + '"] .amb-row__main').click();
      for (let i = 0; i < 100 && told().length < 1; i++) await new Promise((r) => setTimeout(r, 10));
      await new Promise((r) => setTimeout(r, 80));
      const oneAtATime = told().map((x) => x.route);
      releaseSeen(); await p.work.quiet(); await p.work.quiet();
      const pane = () => d.getElementById("makerChatOpen"), lineOf = (s) => [...d.getElementById("makerChatLines").children].find((li) => li.classList.contains("amb-msg") && t(li.querySelector(".amb-msg__text")).includes(s));
      /* 11 */
      const st11 = [stateOf(lineOf("Yes, the same")), stateOf(lineOf("We open at eight")), stateOf(lineOf("Yes, before nine")), stateOf(lineOf("On the way at eight")), stateOf(lineOf("Good, two then"))];
      const emptyRow = !!d.querySelector('#makerChatList [data-thread="qrst-uvwx"]');
      ok(J(st11) === J([["Seen", true, "#amb-checks"], ["Sent", false, "#amb-check"], ["Seen", true, "#amb-checks"], ["Sent", false, "#amb-check"], null]) && !emptyRow,
        "C11 his lines say Seen by each conversation's own seen (their messages and the order each to its own line), Sent with one tick after it, theirs no state; a thread with no line and no pin is no chat: " + J([st11, emptyRow]));
      /* 12 */
      const opened12 = told().map((x) => [x.route, Object.keys(x.body).sort().join(","), x.body.upto]);
      fix.threads[0].seen = { customer: T2b };
      p.intervals.filter((x) => x.ms === 2000 && !x.off).forEach((x) => x.f()); await p.work.quiet(); await p.work.quiet();
      const afterRead = told().length, st12 = stateOf(lineOf("We open at eight"));
      p.posts.length = 0;
      enter(d, "needs"); await p.work.quiet();
      fix.threads[0].msgs.push({ by: "customer", at: T5, text: "And a bag of sugar" });
      p.intervals.forEach((x) => { if (!x.off) x.f(); }); await p.work.quiet(); await p.work.quiet();
      const awayTold = told().length;
      ok(listTold === 0 && J(opened12.sort()) === J([["/all/maker/orders/ord-a1/move", "rid,seen,upto", "c:" + T2], ["/all/maker/threads/" + U1, "rid,seen,upto", "c:" + T3]]) && afterRead === 2 && awayTold === 0 && J(st12) === J(["Seen", true, "#amb-checks"])
        && J(oneAtATime) === J(["/all/maker/threads/" + U1]),
        "C12 the list tells nothing; the chat opened tells the book once a conversation with a line of theirs he has not seen, naming its newest line drawn, one after another, a read does not again (and redraws his line Seen when only their seen moved), and away from the chat a new line tells nothing: "
        + J([listTold, oneAtATime, opened12, afterRead, awayTold, st12]));
      /* 12b: their newest line already marked seen by him (another of his devices): opening the chat again tells nothing */
      fix.threads[0].seen = { customer: T2b, desk: T5 }; p.posts.length = 0;
      enter(d, "customers", "messages"); await p.work.quiet(); await p.work.quiet();
      await click(d.querySelector('#makerChatList [data-thread="' + U1 + '"] .amb-row__main')); await p.work.quiet();
      const reopenTold = told().map((x) => x.route);
      ok(reopenTold.length === 0 && !!lineOf("And a bag of sugar"), "C12b a line of theirs his seen already reaches tells nothing when the chat opens again: " + J(reopenTold));
      /* 13 */
      const pinB = () => pane().querySelector('[data-act="chat.pin"]');
      const before = [t(pinB()), !!d.querySelector('#makerChatList section[data-sev="now"] [data-thread="' + U1 + '"]')];
      /* Fable's review M1: a read of the list already under way when he taps Pin is not asked again, so the pill takes the pin from the answer */
      /* that read brings another change (his seen on another chat), so it is drawn when it lands */
      fix.threads[1].seen = { desk: T1 };
      const releaseRead = p.hold("/all/maker/threads");
      p.intervals.filter((x) => x.ms === 2000 && !x.off).forEach((x) => x.f());
      await new Promise((r) => setTimeout(r, 30));
      pinB().click();
      for (let i = 0; i < 100 && !(pins.length === 1 && !pinB().disabled); i++) await new Promise((r) => setTimeout(r, 10));
      const duringRead = [pins.length, t(pinB()), t(pane().querySelector('p.msg[role="status"]') || null)];
      releaseRead(); await p.work.quiet();
      const row = () => d.querySelector('#makerChatList [data-thread="' + U1 + '"]');
      /* the read begun before the pin lands after it: the pin stands over it */
      const afterStale = [t(pinB()), row() && row().closest("section").getAttribute("data-sev")];
      p.intervals.filter((x) => x.ms === 2000 && !x.off).forEach((x) => x.f()); await p.work.quiet(); await p.work.quiet();
      ok(J(duringRead.slice(0, 2)) === J([1, "Unpin"]) && J(afterStale) === J(["Unpin", "pin"]),
        "C13a Pin says Unpin at once, though a read of the list was under way when he tapped, and that read, landing after, leaves the chat pinned: " + J([duringRead, afterStale]));
      const pinned = [pins.length, pins[0] && pins[0].pin, row() && row().closest("section").getAttribute("data-sev"), d.querySelector("#makerChatList section").getAttribute("data-sev"),
        !d.querySelector('#makerChatList section[data-sev="now"] [data-thread="' + U1 + '"]'), /Waiting/.test(t(row())), t(d.getElementById("makerChatStatus")), t(pinB())];
      await click(pinB()); await p.work.quiet();
      const unpinned = [pins.length, pins[1] && pins[1].pin, row() && row().closest("section").getAttribute("data-sev"), !d.querySelector('#makerChatList section[data-sev="pin"]'), t(pinB())];
      ok(J(before) === J(["Pin", true]) && J(pinned) === J([1, true, "pin", "pin", true, true, "2 wait for your reply.", "Unpin"]) && /^[A-Za-z0-9_-]{16,64}$/.test(String(pins[0] && pins[0].rid))
        && J(unpinned) === J([2, false, "now", true, "Pin"]),
        "C13 Pin puts the chat first under Pinned, out of To do, still Waiting and still counted; Unpin puts it back: " + J([before, pinned, unpinned, pins]));
      /* 13b: a pin made on another of his phones reaches the pill and the list at the next read, and so does its Unpin; a pinned thread with no line is a chat */
      const emptyPinned = () => !!d.querySelector('#makerChatList section[data-sev="pin"] [data-thread="qrst-uvwx"]');
      fix.threads[0].pin = new Date().toISOString(); fix.threads[2].pin = new Date().toISOString();
      p.intervals.filter((x) => x.ms === 2000 && !x.off).forEach((x) => x.f()); await p.work.quiet(); await p.work.quiet();
      const elsewhere = [t(pinB()), row() && row().closest("section").getAttribute("data-sev"), emptyPinned()];
      delete fix.threads[0].pin; delete fix.threads[2].pin;
      p.intervals.filter((x) => x.ms === 2000 && !x.off).forEach((x) => x.f()); await p.work.quiet(); await p.work.quiet();
      const elsewhereOff = [t(pinB()), row() && row().closest("section").getAttribute("data-sev"), emptyPinned()];
      ok(J(elsewhere) === J(["Unpin", "pin", true]) && J(elsewhereOff) === J(["Pin", "now", false]) && pins.length === 2,
        "C13b a pin made on another of his phones, and its Unpin, reach the pill's word and the list at the next read, a pinned thread with no line standing under Pinned: " + J([elsewhere, elsewhereOff]));
      /* 13c: a chat that is an order alone, pinned while a read is under way: the pin makes their thread, and the read landing after leaves it pinned */
      const row4 = () => d.querySelector('#makerChatList [data-thread="' + U4 + '"]');
      await click(row4() && row4().querySelector(".amb-row__main")); await p.work.quiet();
      const pin4 = () => pane().querySelector('[data-act="chat.pin"]');
      const before4 = [t(pin4()), row4() && row4().closest("section").getAttribute("data-sev")];
      const release4 = p.hold("/all/maker/threads");
      p.intervals.filter((x) => x.ms === 2000 && !x.off).forEach((x) => x.f());
      await new Promise((r) => setTimeout(r, 30));
      pin4().click();
      for (let i = 0; i < 100 && !(pins.length === 3 && !pin4().disabled); i++) await new Promise((r) => setTimeout(r, 10));
      const during4 = [pins.length, t(pin4()), row4() && row4().closest("section").getAttribute("data-sev")];
      release4(); await p.work.quiet();
      const after4 = [t(pin4()), row4() && row4().closest("section").getAttribute("data-sev")];
      ok(J(before4) === J(["Pin", "watch"]) && J(during4) === J([3, "Unpin", "pin"]) && J(after4) === J(["Unpin", "pin"]),
        "C13c a chat that is an order alone, pinned while a read is under way, stands pinned at once and after that read lands: " + J([before4, during4, after4]));
    } finally { p.w.close(); }
  }
}
