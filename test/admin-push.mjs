/* test/admin-push.mjs: SALT ADMIN'S OWN NOTIFICATIONS (P2 and P3).
 * The Desk wakes Salt Admin over the service binding (POST /desk/owner-wake { k, o? }); the Counter seals { k, o } to each subscription filed
 * under opush: and answers { ok, devices, sent, failed }; Admin's own worker (GET /all/sw.js, scope /all) shows the banner and a tap opens the
 * place that answers it; the bell on Shop > This device turns it on and off from a tap. Phones are real keys: the wake is sealed to them and read
 * back here. Every code, name and endpoint is invented. Every assertion was proved red by its own mutation (test/admin-push.mutations.json).
 *   A  the wake: refused without the Desk's key, for a kind it does not know and for a bad order id; devices 0 with none subscribed; sealed {k, o}
 *      and nothing else, one topic a kind, reported as devices and sent; a gone endpoint (410) pruned; a failing one counted and kept
 *   B  the store: subscribe and unsubscribe sit inside the gate, refuse what is not https or has no keys, file at opush: and never push:;
 *      a customer's listings and its alerts count read push: alone; no fixture road wakes Admin
 *   C  the worker: /all/sw.js behind both locks with Service-Worker-Allowed: /all; each kind its title, a tag and renotify; an unknown or missing
 *      payload the fixed banner; no name rides; a tap focuses an open Admin and tells it where, else opens it there
 *   Which alerts, his own words, the icons and what comes first: each proved red by test/admin-alerts.mutations.json.
 *   D  the bell: asked from a tap alone, registers /all/sw.js at /all, files the subscription, says On, turns off, never touches a registration
 *      that is not Admin's, says On on opening when already subscribed, opens the place a banner names; not drawn on the test surface or the door */
import vm from "node:vm";
import { surface } from "./test-surface-harness.mjs";
import { ADMIN_SW_JS, ADMIN_NEWS, ADMIN_FALLBACK } from "../stmt/admin-sw.js";
import { listSubs, endpointId, wakeEveryone, OWNER_KINDS, OWNER_LEVEL } from "../stmt/push.js";
import { ALERT_ICON_B64 } from "../stmt/icons.js";
import * as O from "../stmt/orders.js";
import { richOwnerPage } from "./maker-act.mjs";

const b64u = (a) => Buffer.from(a).toString("base64url");
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const te = new TextEncoder();
const hk = async (salt, ikm, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info },
  await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), n * 8));
/* a phone: its keys as the page files them, and RFC 8291's receiving side to read what is sealed to it */
async function phone() {
  const kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const pub = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16));
  const read = async (msg) => {
    const salt = msg.slice(0, 16), idlen = msg[20], asPub = msg.slice(21, 21 + idlen), ct = msg.slice(21 + idlen);
    const asKey = await crypto.subtle.importKey("raw", asPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
    const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: asKey }, kp.privateKey, 256));
    const ikm = await hk(auth, secret, cat(te.encode("WebPush: info"), [0], pub, asPub), 32);
    const cek = await hk(salt, ikm, cat(te.encode("Content-Encoding: aes128gcm"), [0]), 16), nonce = await hk(salt, ikm, cat(te.encode("Content-Encoding: nonce"), [0]), 12);
    const pt = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce }, await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]), ct));
    let end = pt.length - 1; while (end > 0 && pt[end] === 0) end--;
    return JSON.parse(new TextDecoder().decode(pt.slice(0, end)));
  };
  return { keys: { p256dh: b64u(pub), auth: b64u(auth) }, read, pub };
}

/* a browser's IndexedDB as Salt Admin uses it: one store, one record, answered a moment later. `box.v` is what it holds; `fault`: "open" cannot be
   opened, "write" takes no write, "hang" never answers */
function idbOf(box) {
  const later = (f) => setTimeout(f, 0);
  return { open() {
    const q = {};
    if (box.fault === "hang") return q;
    later(() => {
      if (box.fault === "open") return q.onerror && q.onerror();
      q.result = { createObjectStore() {}, close() {}, transaction: (n, mode) => {
        const x = { objectStore: () => ({ get: () => ({ get result() { return box.v; } }), put: (v) => { if (box.fault !== "write") box.v = JSON.parse(JSON.stringify(v)); return {}; } }) };
        later(() => (box.fault === "write" && mode === "readwrite" ? x.onabort() : x.oncomplete())); return x;
      } };
      if (q.onupgradeneeded) q.onupgradeneeded();
      q.onsuccess();
    });
    return q;
  } };
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ORDER = "20261019010000-ab1";

export async function run({ ok, pageWork }) {
  const s = await surface();
  try {
    const vp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    Object.assign(s.env, { STMT_VAPID_PUBLIC_KEY: "admin-push-public", STMT_VAPID_SUBJECT: "mailto:a@b.test",
      STMT_VAPID_PRIVATE_JWK: JSON.stringify(await crypto.subtle.exportKey("jwk", vp.privateKey)) });
    /* push endpoints answer as told; everything else is the harness's own */
    const base = globalThis.fetch, hits = [], status = {};
    globalThis.fetch = async (url, init) => {
      const u = String(url);
      if (u.startsWith("https://push.example/")) { hits.push({ u, h: init.headers, body: init.body }); return new Response("", { status: status[u] || 201 }); }
      return base(url, init);
    };
    /* KV's bulk read, which the sheet uses, answers a Map; the harness's store reads one key */
    const one = s.store.get.bind(s.store);
    s.store.get = async (k, t) => (Array.isArray(k) ? new Map(await Promise.all(k.map(async (x) => [x, await one(x, t)]))) : one(k, t));
    const KEY = s.env.STMT_DESK_KEY;
    const wake = async (body, key = KEY, method = "POST") => {
      const r = await s.counter.fetch(new Request("https://counter.fixture.test/desk/owner-wake", {
        method, headers: { ...(key ? { "X-Stmt-Desk": key } : {}), "content-type": "application/json" }, ...(method === "POST" ? { body: JSON.stringify(body) } : {}) }), s.env);
      return { status: r.status, j: await r.json().catch(() => null) };
    };
    const sub = async (body, auth = s.jwt, path = "/all/push/subscribe") => {
      const r = await s.owner(path, body, auth); return { status: r.status, j: await r.json().catch(() => null) };
    };
    const A = await phone(), B = await phone(), C = await phone();
    const EA = "https://push.example/admin-a", EB = "https://push.example/admin-b", EC = "https://push.example/admin-c";
    const keysOf = (store) => [...store.values.keys()];

    /* ---- A. THE WAKE ---- */
    const noKey = await wake({ k: "order" }, ""), badKey = await wake({ k: "order" }, "not-the-desk-key");
    ok(noKey.status === 401 && badKey.status === 401 && hits.length === 0,
      "POST /desk/owner-wake is refused without the Desk's key and with another, and nothing is sent: " + JSON.stringify([noKey.status, badKey.status, hits.length]));
    const get = await wake(null, KEY, "GET");
    ok(get.status === 405, "the wake answers only POST: " + get.status);
    const badKind = await wake({ k: "hello" }), noKind = await wake({}), badOrder = await wake({ k: "pay", o: "a b/../c" }), longOrder = await wake({ k: "pay", o: "x".repeat(41) });
    ok(badKind.status === 400 && noKind.status === 400, "a kind outside order, pay, cancel, said, rate, take, pass and approve is refused: " + JSON.stringify([badKind.status, noKind.status]));
    ok(badOrder.status === 400 && longOrder.status === 400, "an order id that is not a short id is refused: " + JSON.stringify([badOrder.status, longOrder.status]));
    const empty = await wake({ k: "order" });
    ok(empty.status === 200 && same(empty.j, { ok: true, devices: 0, sent: 0, failed: 0 }) && hits.length === 0,
      "with no subscription the answer is devices 0 and nothing is sent: " + JSON.stringify(empty));

    /* ---- B (first half). SUBSCRIPTIONS ---- */
    const none = await sub({ endpoint: EA, keys: A.keys }, ""), other = await sub({ endpoint: EA, keys: A.keys }, await s.token("someone@example.test"));
    ok(none.status === 401 && other.status === 401 && keysOf(s.store).filter((k) => k.startsWith("opush:")).length === 0,
      "subscribe is inside the gate: refused without the Access JWT and for another email, and nothing is filed: " + JSON.stringify([none.status, other.status]));
    const httpEp = await sub({ endpoint: "http://push.example/x", keys: A.keys }), httpOff = await sub({ endpoint: "http://push.example/x" }, s.jwt, "/all/push/unsubscribe"),
      longEp = await sub({ endpoint: "https://push.example/" + "x".repeat(1000), keys: A.keys }), noEp = await sub({ keys: A.keys });
    ok(httpEp.status === 400 && httpOff.status === 400 && noEp.status === 400, "an endpoint that is not https, or missing, is refused by subscribe and unsubscribe: " + JSON.stringify([httpEp.status, httpOff.status, noEp.status]));
    ok(longEp.status === 400, "an endpoint over 1000 characters is refused: " + longEp.status);
    const noKeys = await sub({ endpoint: EA }), badKeys = await sub({ endpoint: EA, keys: { p256dh: "short", auth: "short" } });
    ok(noKeys.status === 400 && badKeys.status === 400 && keysOf(s.store).filter((k) => k.startsWith("opush:")).length === 0,
      "a subscription without its two keys, or with keys that are not a P-256 key and sixteen secret bytes, is refused and nothing is filed: " + JSON.stringify([noKeys.status, badKeys.status]));
    const getSub = await s.owner("/all/push/subscribe", undefined, s.jwt, "GET");
    ok(getSub.status === 405, "subscribe answers only POST: " + getSub.status);
    const okA = await sub({ endpoint: EA, keys: A.keys }), okB = await sub({ endpoint: EB, keys: B.keys });
    const idA = await endpointId(EA), recA = JSON.parse(s.store.values.get("opush:" + idA) || "null");
    ok(okA.status === 200 && okA.j.ok === true && recA && recA.endpoint === EA && same(recA.keys, A.keys) && typeof recA.at === "string" && okB.status === 200,
      "a valid subscription is filed at opush:<hash of the endpoint> with its endpoint, its keys and its time: " + JSON.stringify([okA.status, recA]));
    ok(keysOf(s.store).filter((k) => k.startsWith("opush:")).length === 2 && keysOf(s.store).every((k) => !k.startsWith("push:")),
      "Admin's subscriptions are filed under opush: and never under push:: " + JSON.stringify(keysOf(s.store).filter((k) => /push/.test(k))));

    /* ---- A (second half). SEND ---- */
    const sent = await wake({ k: "pay", o: ORDER });
    const reads = await Promise.all(hits.map((x) => (x.u === EA ? A : B).read(x.body)));
    ok(sent.status === 200 && same(sent.j, { ok: true, devices: 2, sent: 2, failed: 0 }) && hits.length === 2,
      "a wake is sent to each subscription under opush: and reports devices and sent: " + JSON.stringify([sent, hits.length]));
    ok(reads.length === 2 && reads.every((r) => same(r, { k: "pay", o: ORDER })),
      "what is sealed to each phone is { k, o } and nothing else, read back with the phone's own keys: " + JSON.stringify(reads));
    hits.length = 0;
    const SHEET = "sheet-0123456789abcdef";
    await wake({ k: "pay", o: ORDER, s: SHEET }); const withS = await Promise.all(hits.map((x) => (x.u === EA ? A : B).read(x.body))); hits.length = 0;
    const badS = await wake({ k: "pay", o: ORDER, s: "a name" }), lessS = await Promise.all(hits.map((x) => (x.u === EA ? A : B).read(x.body)));
    ok(withS.length === 2 && withS.every((r) => same(r, { k: "pay", o: ORDER, s: SHEET })) && badS.status === 200 && lessS.length === 2 && lessS.every((r) => same(r, { k: "pay", o: ORDER })),
      "a wake that names the order's sheet seals it beside the order, and anything that is no sheet's id is left out: " + JSON.stringify([withS, lessS]));
    ok(hits.every((x) => /^a-pay-[0-9a-f]{16}$/.test(x.h.Topic) && x.h.Topic.length <= 32 && x.h["Content-Encoding"] === "aes128gcm"),
      "each wake takes a topic of its kind and order within the push service's 32 characters: " + JSON.stringify(hits.map((x) => x.h.Topic)));
    ok(hits.every((x) => /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=admin-push-public$/.test(x.h.Authorization)),
      "each wake is signed with the site's own VAPID pair: " + JSON.stringify(hits.map((x) => x.h.Authorization)));
    hits.length = 0;
    const bare = await wake({ k: "approve" });
    const bareRead = await A.read(hits.find((x) => x.u === EA).body);
    ok(bare.j && bare.j.sent === 2 && same(bareRead, { k: "approve" }) && hits.every((x) => x.h.Topic === "a-approve"),
      "a kind with no order id is sealed as { k } alone under the topic of the kind: " + JSON.stringify([bareRead, hits.map((x) => x.h.Topic)]));
    /* a third phone that fails, a second that is gone */
    hits.length = 0;
    await sub({ endpoint: EC, keys: C.keys });
    status[EB] = 410; status[EC] = 500;
    const mixed = await wake({ k: "said" });
    ok(mixed.j && mixed.j.devices === 2 && mixed.j.sent === 1 && mixed.j.failed === 1 && !s.store.values.has("opush:" + await endpointId(EB)),
      "an endpoint the push service says is gone (410) is deleted and no longer counted among the devices: " + JSON.stringify([mixed.j, keysOf(s.store).filter((k) => k.startsWith("opush:")).length]));
    ok(s.store.values.has("opush:" + await endpointId(EC)), "an endpoint that merely failed (500) is counted as failed and kept");
    status[EC] = 201;

    /* ---- WHICH ALERTS: a kind turned off on a phone is never sent to it ---- */
    const badOff = [await sub({ endpoint: EC, keys: C.keys, off: ["hello"] }), await sub({ endpoint: EC, keys: C.keys, off: "rate" }), await sub({ endpoint: EC, keys: C.keys, off: new Array(9).fill("rate") })];
    ok(badOff.every((x) => x.status === 400) && !JSON.parse(s.store.values.get("opush:" + await endpointId(EC))).off,
      "a list of kinds turned off that names another kind, is no list or is too long is refused and files nothing: " + JSON.stringify(badOff.map((x) => x.status)));
    await sub({ endpoint: EC, keys: C.keys, off: ["rate", "rate", "said"] });
    ok(same(JSON.parse(s.store.values.get("opush:" + await endpointId(EC))).off, ["rate", "said"]), "the kinds a phone turned off are filed with its subscription, each once");
    hits.length = 0; const offOne = await wake({ k: "said" });
    ok(same(hits.map((x) => x.u), [EA]) && same(offOne.j, { ok: true, devices: 2, sent: 2, failed: 0 }), "a kind turned off on one phone rings the other alone: " + JSON.stringify([hits.map((x) => x.u), offOne.j]));
    hits.length = 0; await wake({ k: "order" });
    ok(hits.length === 2, "and every other kind still rings both: " + hits.length);
    hits.length = 0; await sub({ endpoint: EA, keys: A.keys, off: ["said"] }); const offAll = await wake({ k: "said" });
    ok(hits.length === 0 && offAll.j.sent === 2 && offAll.j.failed === 0, "turned off on every phone, nothing is sent and the Desk is not left to ring for it: " + JSON.stringify([hits.length, offAll.j]));
    await sub({ endpoint: EA, keys: A.keys }); status[EA] = 500; hits.length = 0; const offFail = await wake({ k: "said" }); status[EA] = 201;
    ok(hits.length === 1 && offFail.j.sent === 0 && offFail.j.failed === 1, "off on one phone and failed on the one that wants it counts as unreached, so the Desk rings: " + JSON.stringify(offFail.j));
    await sub({ endpoint: EC, keys: C.keys });
    ok(!("off" in JSON.parse(s.store.values.get("opush:" + await endpointId(EC)))), "filed again with none off, the phone hears every kind again");
    /* ---- WHAT COMES FIRST ---- */
    const urgent = {};
    for (const k of OWNER_KINDS) { hits.length = 0; await wake({ k }); urgent[k] = hits[0].h.Urgency; }
    ok(same(Object.keys(OWNER_LEVEL).sort(), [...OWNER_KINDS].sort()) && same(Object.keys(OWNER_LEVEL).filter((k) => OWNER_LEVEL[k] === 1).sort(), ["approve", "order", "pay"])
      && OWNER_KINDS.every((k) => urgent[k] === (k === "rate" ? "normal" : "high")),
      "every kind has its level, orders, payments and rows to approve first, and a rating alone goes at normal urgency: " + JSON.stringify(urgent));
    /* ---- THE ICONS ---- */
    const pic = async (n, method = "GET") => s.counter.fetch(new Request("https://counter.fixture.test/alert-" + n + ".png", { method }), s.env);
    const sizeOf = (b) => [b.toString("latin1", 1, 4), b.readUInt32BE(16), b[25]], pics = {};
    for (const k of OWNER_KINDS.concat("badge")) { const r = await pic(k); pics[k] = r.status === 200 && r.headers.get("content-type") === "image/png" ? sizeOf(Buffer.from(await r.arrayBuffer())) : r.status; }
    ok(OWNER_KINDS.every((k) => same(pics[k], ["PNG", 192, 2])) && same(pics.badge, ["PNG", 96, 6]) && new Set(Object.values(ALERT_ICON_B64)).size === 9,
      "each kind has an icon of its own at 192 px, and the status bar's mark is 96 px on clear, all served outside the gate: " + JSON.stringify(pics));
    const noPic = await pic("constructor").catch((e) => ({ status: 200, why: e.message })), postPic = await pic("order", "POST");
    ok(noPic.status !== 200 && postPic.status === 405, "a name that is no alert is no picture, and an icon answers GET alone: " + JSON.stringify([noPic.status, postPic.status]));

    /* ---- B (second half). THE CUSTOMER'S SIDE NEVER READS opush: ---- */
    const CU = "abcd-efgh", EU = "https://push.example/customer-u";
    await s.store.put("u:" + CU, JSON.stringify({ u: CU }));
    await s.store.put("push:" + CU + ":k1", JSON.stringify({ endpoint: EU, at: "2026-10-01T00:00:00Z", keys: (await phone()).keys }));
    const listed = await listSubs(s.env), listedU = await listSubs(s.env, CU);
    ok(listed.length === 1 && listed[0].endpoint === EU && listedU.length === 1,
      "a listing of the customers' subscriptions holds push: records alone: " + JSON.stringify(listed.map((x) => x.endpoint)));
    hits.length = 0;
    await wakeEveryone(s.env);
    ok(hits.length === 1 && hits[0].u === EU, "a notice to everybody reaches the customer's phone and none of Admin's: " + JSON.stringify(hits.map((x) => x.u)));
    const sheet = await (await s.owner("/all/sheet", undefined, s.jwt, "GET")).json();
    const row = (sheet.accounts || []).find((a) => a.username === CU);
    ok(row && row.alerts === 1, "the per-account alerts count reads push: records alone, so Admin's phones are no account's alerts: " + JSON.stringify(row && row.alerts));
    const off = await sub({ endpoint: EA }, s.jwt, "/all/push/unsubscribe");
    ok(off.status === 200 && !s.store.values.has("opush:" + idA) && s.store.values.has("opush:" + await endpointId(EC)),
      "unsubscribe deletes that endpoint's record and no other: " + JSON.stringify([off.status, keysOf(s.store).filter((k) => k.startsWith("opush:")).length]));

    /* ---- SEND A TEST: one banner to the phone that asked, on either surface, and to no other ---- */
    {
      const EX = "https://push.example/test-one", EY = "https://push.example/test-two", PX = await phone(), PY = await phone(), T = "/all/push/test";
      await sub({ endpoint: EX, keys: PX.keys }); await sub({ endpoint: EY, keys: PY.keys });
      const shut = await sub({ endpoint: EX }, "", T), wrongVerb = await s.owner(T, undefined, s.jwt, "GET"), noDesk = await wake({ k: "test" });
      ok(shut.status === 401 && wrongVerb.status === 405 && noDesk.status === 400,
        "Salt Admin's test is inside the gate, answers POST alone, and is no kind the Desk may send: " + JSON.stringify([shut.status, wrongVerb.status, noDesk.status]));
      hits.length = 0;
      const t1 = await sub({ endpoint: EX }, s.jwt, T), read = hits.length ? await PX.read(hits[0].body) : null;
      ok(t1.j && t1.j.ok && t1.j.sent === 1 && hits.length === 1 && hits[0].u === EX && same(read, { k: "test" }),
        "a test rings the phone that asked and no other of his, sealed as { k: test } and nothing else: " + JSON.stringify([t1.j, hits.map((x) => x.u), read]));
      const t2 = await sub({ endpoint: EX }, s.jwt, T);
      ok(t2.j && t2.j.wait === true && t2.j.sent === 0 && hits.length === 1, "a second test at once is told to wait and sends nothing: " + JSON.stringify([t2.j, hits.length]));
      status[EY] = 410;
      const t3 = await sub({ endpoint: EY }, s.jwt, T), t4 = await sub({ endpoint: "https://push.example/never-filed" }, s.jwt, T);
      ok(t3.j.gone === 1 && !s.store.values.has("opush:" + await endpointId(EY)) && t4.j.gone === 1 && hits.length === 2,
        "a phone its push service has given up on, or one never filed, is answered gone, its record dropped: " + JSON.stringify([t3.j, t4.j, hits.length]));
      /* the Counter's own, on a session: that account's record of that phone alone */
      const V = "0000-0002", ses = await O.mintSession(s.env, V), EV = "https://push.example/counter-v", PV = await phone();
      await s.store.put("push:" + V + ":" + await endpointId(EV), JSON.stringify({ endpoint: EV, at: "2026-10-01T00:00:00Z", keys: PV.keys }));
      const ask = async (ep, token) => { const r = await s.counter.fetch(new Request("https://counter.fixture.test/push/test", { method: "POST",
        headers: Object.assign({ "content-type": "application/json" }, token ? { "X-Stmt-Session-Token": token } : {}), body: JSON.stringify({ endpoint: ep }) }), s.env); return { status: r.status, j: await r.json().catch(() => null) }; };
      hits.length = 0;
      const c0 = await ask(EV, ""), c1 = await ask(EV, ses), c2 = await ask(EU, ses);
      ok(c0.status >= 400 && c1.j && c1.j.sent === 1 && c2.j && c2.j.gone === 1 && hits.length === 1 && hits[0].u === EV && same(await PV.read(hits[0].body), { k: "test" }),
        "the Counter's test needs a session, rings that account's own phone and never another account's: " + JSON.stringify([c0.status, c1, c2, hits.map((x) => x.u)]));
      hits.length = 0;
      for (const e of [EX, EY]) await sub({ endpoint: e }, s.jwt, "/all/push/unsubscribe");
    }

    /* a fixture move wakes Admin never */
    const tok = await O.mintSession(s.env, "0000-0002"), at = new Date(Date.now() - 3600e3).toISOString();
    await s.putFixture("0000-0002", { orders: [], makerOrders: [], prices: { digest: "admin-push" }, thread: { u: "0000-0002", msgs: [{ at, by: "maker", text: "Hello there" }] } });
    hits.length = 0; const bridged = s.bridge.length;
    const said = await s.owner("/all/test/c/thread", { text: "Hello back", rid: "admin-push-fixture-0001-padded" }, s.jwt, "POST", { "X-Stmt-Session": tok });
    ok(said.status === 200 && hits.filter((x) => x.u.includes("admin-")).length === 0 && s.bridge.length === bridged,
      "a test account's move under /all/test wakes Salt Admin never: " + JSON.stringify([said.status, hits.map((x) => x.u), s.bridge.length - bridged]));

    /* ---- C. THE WORKER ---- */
    const swAt = (auth) => s.counter.fetch(new Request("https://counter.fixture.test/all/sw.js", { headers: auth ? { "cf-access-jwt-assertion": auth } : {} }), s.env);
    const swNone = await swAt(""), swOther = await swAt(await s.token("someone@example.test")), swOwner = await swAt(s.jwt);
    const swBody = await swOwner.text();
    ok(swNone.status === 401 && swOther.status === 401 && !(await swNone.text()).includes("showNotification"),
      "/all/sw.js is refused without the Access JWT and for another email, and hands over nothing: " + JSON.stringify([swNone.status, swOther.status]));
    ok(swOwner.status === 200 && swOwner.headers.get("Service-Worker-Allowed") === "/all",
      "/all/sw.js inside the gate carries Service-Worker-Allowed: /all, so it may be registered at scope /all: " + JSON.stringify([swOwner.status, swOwner.headers.get("Service-Worker-Allowed")]));
    ok(/^text\/javascript/.test(swOwner.headers.get("content-type")) && swBody === ADMIN_SW_JS, "it is served as text/javascript and is the worker's own script: " + swOwner.headers.get("content-type"));
    ok(swOwner.headers.get("cache-control") === "no-store", "it is never cached: " + swOwner.headers.get("cache-control"));
    const swPost = await s.owner("/all/sw.js", {}, s.jwt, "POST");
    ok(swPost.status === 405, "it answers GET alone: " + swPost.status);

    const shown = [], opened = [], handlers = {};
    let clients = [];
    const ctx = { URL, Promise, JSON, Object, setTimeout,
      self: { registration: { showNotification: (t, o) => { shown.push([t, o]); return Promise.resolve(); } },
        addEventListener: (e, f) => { handlers[e] = f; }, skipWaiting() {}, clients: { claim() {},
          matchAll: async () => clients, openWindow: async (u) => { opened.push(u); } } } };
    vm.runInNewContext(ADMIN_SW_JS, ctx);
    const push = async (data, throws) => {
      let p;
      try { handlers.push({ data: data === null ? null : { json: () => { if (throws) throw new Error("not json"); return data; } }, waitUntil: (x) => { p = x; } }); await p; }
      catch (e) { shown.push(["THREW", String(e.message)]); }
      return shown[shown.length - 1];
    };
    const got = {};
    for (const k of Object.keys(ADMIN_NEWS)) got[k] = await push({ k });
    const titles = { order: "New order", pay: "A customer says they paid", cancel: "A customer cancelled", said: "A customer wrote", rate: "A customer rated an order",
      take: "A customer took your price", pass: "A customer said no to your price", approve: "Rows to approve" };
    ok(Object.keys(titles).every((k) => got[k] && got[k][0] === titles[k] && got[k][1].body === ADMIN_NEWS[k][1] && got[k][1].body.length > 10 && got[k][1].icon === "/alert-" + k + ".png" && got[k][1].badge === "/alert-badge.png"),
      "each kind shows its own title, a body that says where to act, its own icon and Salt Admin's mark for the status bar: " + JSON.stringify(Object.keys(got).map((k) => [k, got[k] && got[k][0]])));
    ok(Object.keys(titles).every((k) => got[k][1].tag === "admin-" + k) && new Set(Object.keys(titles).map((k) => got[k][1].tag)).size === 8 && Object.keys(got).every((k) => got[k][1].renotify === (k !== "rate")),
      "each kind takes a tag of its own so it replaces itself, and every banner but a rating's rings again: " + JSON.stringify(Object.values(got).map((g) => g[1].tag)));
    ok(Object.keys(titles).every((k) => got[k][1].silent === (OWNER_LEVEL[k] === 3) && got[k][1].requireInteraction === (OWNER_LEVEL[k] === 1)) && got.test[1].silent === false && got.test[1].requireInteraction === false,
      "an order, a payment and rows to approve stay until answered where the browser allows it, and a rating comes in silence: " + JSON.stringify(Object.keys(got).map((k) => [k, got[k][1].silent, got[k][1].requireInteraction])));
    /* ---- HIS OWN WORDS, off this phone's store, with the site knowing nothing of them ---- */
    const box = { v: { off: ["cancel", "nonsense"], words: { order: ["Order in", "Go and see"], pay: ["", "Check the bank"], said: ["x".repeat(80), "y".repeat(200)], zzz: ["a", "b"] } } };
    Object.assign(ctx, { indexedDB: idbOf(box), clearTimeout });
    const mine = { order: await push({ k: "order", o: ORDER }), pay: await push({ k: "pay" }), said: await push({ k: "said" }), take: await push({ k: "take" }) };
    ok(mine.order[0] === "Order in" && mine.order[1].body === "Go and see" && mine.order[1].data.want === "#order/" + ORDER, "his own title and line are shown, and a tap still opens the order: " + JSON.stringify(mine.order));
    ok(mine.pay[0] === titles.pay && mine.pay[1].body === "Check the bank" && mine.take[0] === titles.take, "a box left empty and a kind he has not worded keep the usual words: " + JSON.stringify([mine.pay[0], mine.take[0]]));
    ok(mine.said[0].length === 60 && mine.said[1].body.length === 120, "a title is held to 60 letters and a line to 120: " + JSON.stringify([mine.said[0].length, mine.said[1].body.length]));
    const tell = async (data) => { let p; const n = shown.length; handlers.message({ data, waitUntil: (x) => { p = x; } }); await p; return shown.length > n ? shown[shown.length - 1] : null; };
    const trial = await tell({ salt: "show", k: "order" }), strays = [await tell({ salt: "show", k: "zzz" }), await tell({ k: "order" }), await tell(null)];
    ok(trial && trial[0] === "Order in" && trial[1].tag === "admin-test" && trial[1].icon === "/alert-order.png" && trial[1].requireInteraction === false && trial[1].data.hash === "#shop/device" && strays.every((x) => x === null),
      "asked to show one as it will come, the worker draws it under the test's own tag, and answers no other message: " + JSON.stringify([trial, strays]));
    const faults = [], soon = (p) => Promise.race([p, new Promise((r) => setTimeout(() => r(["NOTHING IN 3 S"]), 3000))]);
    for (const f of ["open", "hang"]) { box.fault = f; faults.push((await soon(push({ k: "order" })))[0]); }
    ok(same(faults, [titles.order, titles.order]), "a store that cannot be opened, or never answers, still shows the banner in the usual words: " + JSON.stringify(faults));
    delete box.fault; delete ctx.indexedDB;
    const withOrder = await push({ k: "order", o: ORDER }), otherOrder = await push({ k: "order", o: "20261019010000-ab2" });
    ok(withOrder[1].tag === "admin-order-" + ORDER && otherOrder[1].tag !== withOrder[1].tag && withOrder[1].data.hash === "#orders" && withOrder[1].data.want === "#order/" + ORDER,
      "a new order takes a tag of its own order, so two orders are two banners: " + JSON.stringify([withOrder[1].tag, otherOrder[1].tag]));
    const unknown = await push({ k: "zzz" }), missing = await push(null), garbled = await push(undefined, true);
    ok([unknown, missing, garbled].every((x) => x[0] === ADMIN_FALLBACK[0] && x[1].body === ADMIN_FALLBACK[1] && x[1].tag === "admin-update") && ADMIN_FALLBACK[0] === "Something needs you",
      "an unknown kind, no payload and a payload that will not parse are the fixed Something needs you: " + JSON.stringify([unknown[0], missing[0], garbled[0]]));
    ok(got.test[0] === "Test notification" && got.test[1].tag === "admin-test" && got.test[1].data.hash === "#shop/device", "a test says it is one, and a tap opens This device: " + JSON.stringify(got.test));
    /* a subscription the browser took away and gave back is made and filed again by the worker, no page open */
    {
      const calls = [], subs = []; let p;
      ctx.atob = atob; ctx.Uint8Array = Uint8Array;
      ctx.self.registration.pushManager = { subscribe: async (o) => { subs.push(o); return { endpoint: "https://push.example/again", toJSON: () => ({ keys: A.keys }) }; } };
      ctx.fetch = async (u, o) => { calls.push([u, o]); return { json: async () => ({ ok: true, key: "AAAA", configured: true }) }; };
      handlers.pushsubscriptionchange({ waitUntil: (x) => { p = x; } }); await p;
      ctx.indexedDB = idbOf({ v: { off: ["rate"], words: {} } }); let p2;
      handlers.pushsubscriptionchange({ waitUntil: (x) => { p2 = x; } }); await p2; delete ctx.indexedDB;
      const again = JSON.parse(calls.splice(2)[1][1].body); subs.pop();
      ok(same(again.off, ["rate"]), "and what he turned off goes with it, so a new address does not ring for it: " + JSON.stringify(again.off));
      ok(subs.length === 1 && subs[0].userVisibleOnly === true && calls.length === 2 && calls[1][0] === "/all/push/subscribe" && same(JSON.parse(calls[1][1].body), { endpoint: "https://push.example/again", keys: A.keys }),
        "a subscription the browser replaced is made again by the worker and filed with the site: " + JSON.stringify(calls.map((c) => c[0])));
    }
    const lean = await push({ k: "pay", o: ORDER, name: "Zed Tester", code: "CX1-ZED", amount: 987654, product: "salt" });
    ok(!JSON.stringify(lean).match(/Zed|CX1|987654|salt/) && lean[0] === titles.pay,
      "a payload that carries a name, a code, an amount or a product shows none of them: " + JSON.stringify(lean));
    /* a cancellation is under Ended, a rating under Done, rows under Approve */
    const place = { order: "#orders", pay: "#orders/payments", cancel: "#orders/ended", said: "#customers/messages", rate: "#orders/done", take: "#orders", pass: "#orders", approve: "#orders/approve" };
    ok(Object.keys(place).every((k) => got[k][1].data.hash === place[k]),
      "each kind's tap is addressed to the place that answers it: " + JSON.stringify(Object.keys(got).map((k) => [k, got[k][1].data.hash])));

    const click = async (data) => {
      let p, closed = false;
      handlers.notificationclick({ notification: { close() { closed = true; }, data }, waitUntil: (x) => { p = x; } }); await p; return closed;
    };
    const told = [], focused = [];
    const win = (url) => ({ url, postMessage: (m) => told.push([url, m]), focus: async () => { focused.push(url); } });
    clients = [win("https://counter.fixture.test/all/test"), win("https://counter.fixture.test/all#needs")];
    const closed = await click({ hash: "#orders/payments", order: "" });
    ok(closed && focused.length === 1 && focused[0] === "https://counter.fixture.test/all#needs" && opened.length === 0,
      "a tap closes the banner and focuses the open Salt Admin window, not the test surface: " + JSON.stringify([closed, focused, opened]));
    ok(told.length === 1 && same(told[0][1], { salt: "admin", hash: "#orders/payments", want: "" }),
      "and tells that window where to go: " + JSON.stringify(told));
    clients = [win("https://counter.fixture.test/all/test")]; focused.length = 0;
    await click({ hash: "#customers/messages", order: "" });
    ok(opened.length === 1 && opened[0] === "/all#customers/messages" && focused.length === 0,
      "with no Salt Admin window open, a tap opens /all at the place that answers it: " + JSON.stringify([opened, focused]));

    /* ---- D. THE BELL ---- */
    const KEYB = b64u(A.pub);
    const bell = async (opts = {}) => {
      const st = { asked: 0, regs: [], subscribed: [], unsub: 0, sub: opts.sub || null, reg: null, listeners: [], order: [], inTap: [], tapping: false, told: [], perm: opts.perm || "default", answer: opts.answer || "granted" };
      /* stale: the phone's subscription was made with a key the site no longer publishes */
      const made = new Uint8Array(Buffer.from(KEYB, "base64url")); if (opts.stale) made[made.length - 1] ^= 1;
      const SUB = { endpoint: "https://push.example/admin-bell", options: { applicationServerKey: made.buffer }, toJSON: () => ({ keys: { p256dh: A.keys.p256dh, auth: A.keys.auth } }),
        unsubscribe: async () => { st.unsub++; st.sub = null; return true; } };
      if (opts.sub) st.sub = SUB;
      /* redundant: the worker's install fails, so it goes redundant and never activates */
      const dying = () => { const w = { state: "installing", addEventListener: (t, f) => { w.state = "redundant"; f(); } }; return w; };
      /* hang: the worker stays installing, so only the 15 s limit frees the switch */
      const stuck = () => ({ state: "installing", addEventListener: () => {} });
      const cold = (fresh) => fresh && (opts.redundant || opts.hang);
      const REG = (scope, fresh) => ({ scope, installing: cold(fresh) ? (opts.hang ? stuck() : dying()) : null, waiting: null, active: cold(fresh) ? null : { state: "activated", postMessage: (m) => st.told.push(m) },
        pushManager: { getSubscription: async () => st.sub, subscribe: async (o) => { if (opts.subFail) throw new Error("Registration failed - push service not available"); st.subscribed.push(o); st.sub = SUB; return SUB; } } });
      const p = await richOwnerPage({ pageWork,
        before(w) {
          if (opts.box) w.indexedDB = idbOf(opts.box);
          if (opts.want) w.localStorage.setItem("salt-admin-push", "1");
          w.PushManager = function PushManager() {};
          /* the order of the ask and the key's fetch, read back: the ask must come in the tap's own moment, before any wait */
          w.Notification = { get permission() { return st.perm; }, requestPermission: () => { st.asked++; st.order.push("ask"); st.inTap.push(st.tapping); st.perm = st.answer === "default" ? "default" : st.answer; return Promise.resolve(st.answer); } };
          if (opts.ua) Object.defineProperty(w.navigator, "userAgent", { value: opts.ua, configurable: true });
          if (opts.brave) Object.defineProperty(w.navigator, "brave", { value: {}, configurable: true });
          if (opts.standalone) w.matchMedia = (q) => ({ matches: /standalone/.test(q), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
          Object.defineProperty(w.navigator, "serviceWorker", { configurable: true, value: {
            addEventListener: (t, f) => st.listeners.push([t, f]),
            register: async (url, o) => { st.regs.push([url, o]); st.reg = REG("https://counter.fixture.test/all", true); return st.reg; },
            getRegistration: async () => (opts.rootReg ? REG("https://counter.fixture.test/") : st.reg || (opts.sub ? REG("https://counter.fixture.test/all") : undefined)) } });
        },
        failRoutes: (opts.keyFails ? ["/push/key"] : []).concat(opts.fileFails ? ["/all/push/subscribe"] : []),
        extra: (route) => (route === "/push/key" ? (st.order.push("key"), { ok: true, key: opts.siteOff ? null : (st.keyNow || KEYB), configured: !opts.siteOff }) : route === "/all/push/test" ? (opts.tests || []).shift() || { ok: true, sent: 1, gone: 0, failed: 0 } : route.startsWith("/all/push/") ? { ok: true } : undefined) });
      await p.work.quiet();
      /* opening registers Admin's worker (an install needs one); st.open keeps it, st.regs what a tap registers after */
      st.open = st.regs; st.regs = [];
      st.p = p; st.state = () => p.d.getElementById("alertState").textContent;
      st.on = p.d.getElementById("alertOn"); st.off = p.d.getElementById("alertOff"); st.sw = p.d.getElementById("alertSwitch");
      st.posts = () => p.posts.filter((x) => x.route.startsWith("/all/push/"));
      /* a tap, with the moment it lasts marked: the browser's question must be put inside it, before any wait */
      st.tap = () => { st.tapping = true; try { st.sw.click(); } finally { st.tapping = false; } };
      return st;
    };
    const b1 = await bell();
    /* one Switch, off without colour; it presses Turn on or Turn off, kept hidden */
    ok(b1.state() === "Off" && b1.sw.checked === false && b1.on.hidden && b1.off.hidden && b1.on.getAttribute("data-act") === "alerts.on" && b1.off.getAttribute("data-act") === "alerts.off"
      && b1.asked === 0 && b1.regs.length === 0 && b1.posts().length === 0,
      "Shop > This device draws Notifications Off with Turn on, and opening the page asks nothing and files nothing: " + JSON.stringify([b1.state(), b1.asked, b1.regs, b1.posts()]));
    /* opening registers Admin's own worker at /all, with no question, since Samsung Internet's
       install mark and Chrome's Install appear only for a page with a worker that handles fetch */
    ok(same(b1.open, [["/all/sw.js", { scope: "/all" }]]) && b1.asked === 0,
      "16 Dec 2026: opening registers Admin's own worker at /all and asks nothing, so the browser can offer an install: " + JSON.stringify(b1.open));
    b1.tap(); await b1.p.work.quiet();
    ok(b1.asked === 1 && same(b1.regs, [["/all/sw.js", { scope: "/all" }]]),
      "the tap asks the browser once and registers Admin's own worker at scope /all: " + JSON.stringify([b1.asked, b1.regs]));
    const subOpts = b1.subscribed[0], filed = b1.posts();
    ok(b1.subscribed.length === 1 && subOpts.userVisibleOnly === true && Buffer.from(subOpts.applicationServerKey).toString("base64url") === KEYB,
      "it subscribes with the Counter's VAPID key from /push/key: " + JSON.stringify(b1.subscribed.length));
    ok(filed.length === 1 && filed[0].route === "/all/push/subscribe" && same(filed[0].body, { endpoint: "https://push.example/admin-bell", keys: A.keys }),
      "it files the endpoint and both keys at /all/push/subscribe: " + JSON.stringify(filed));
    ok(b1.state() === "On" && b1.sw.checked === true && !b1.sw.disabled, "and says On, the switch on: " + b1.state());
    b1.sw.click(); await b1.p.work.quiet();
    ok(same(b1.posts().map((x) => x.route), ["/all/push/subscribe", "/all/push/unsubscribe"]) && same(b1.posts()[1].body, { endpoint: "https://push.example/admin-bell" }) && b1.unsub === 1 && b1.state() === "Off" && b1.sw.checked === false,
      "Turn off tells the site to forget the endpoint, drops the phone's own subscription and says Off: " + JSON.stringify([b1.posts().map((x) => x.route), b1.unsub, b1.state()]));
    const b2 = await bell({ answer: "denied" });
    b2.sw.click(); await b2.p.work.quiet();
    ok(b2.asked === 1 && b2.regs.length === 0 && b2.posts().length === 0 && b2.state() === "Off" && /blocked here/.test(b2.p.d.getElementById("alertNote").textContent),
      "a refusal at the browser's question registers nothing, files nothing and says why: " + JSON.stringify([b2.regs, b2.posts(), b2.p.d.getElementById("alertNote").textContent]));
    /* ---- a Samsung Galaxy's installed Salt Admin ---- */
    ok(same(b1.inTap, [true]), "the tap asks the browser inside the tap's own moment, before any wait: " + JSON.stringify(b1.inTap));
    const DROID = "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36";
    const b5 = await bell({ answer: "denied", ua: DROID, standalone: true });
    b5.sw.click(); await b5.p.work.quiet();
    ok(b5.state() === "Off" && !b5.sw.disabled && /App info, then Notifications/.test(b5.p.d.getElementById("alertNote").textContent),
      "refused in the installed app on Android, the note names App info, where an installed app keeps its own switch: " + b5.p.d.getElementById("alertNote").textContent);
    const b6 = await bell({ perm: "denied", ua: DROID, standalone: true });
    b6.sw.click(); await b6.p.work.quiet();
    ok(b6.asked === 0 && /App info/.test(b6.p.d.getElementById("alertNote").textContent) && !b6.sw.disabled,
      "a phone already refused is not asked again and is told the way back: " + JSON.stringify([b6.asked, b6.order, b6.p.d.getElementById("alertNote").textContent]));
    const b7 = await bell({ answer: "default" });
    b7.sw.click(); await b7.p.work.quiet();
    ok(b7.regs.length === 0 && /closed without an answer/.test(b7.p.d.getElementById("alertNote").textContent),
      "a question closed without an answer is not called a refusal: " + b7.p.d.getElementById("alertNote").textContent);
    /* ---- every device and browser its own way, from the device engine (test/device-ways.mjs holds the engine's matrix) ---- */
    const FOX = "Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0";
    const BRAVE = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
    const bF = await bell({ answer: "denied", ua: FOX });
    bF.sw.click(); await bF.p.work.quiet();
    const nF = bF.p.d.getElementById("alertNote").textContent, kF = bF.p.d.getElementById("keepNoteA");
    ok(/Firefox, tap the lock at the left of the address bar and allow Notifications, or open the menu, Settings, Site permissions, Notifications/.test(nF) && !/App info/.test(nF),
      "refused in Firefox on Android, the note names Firefox's own Site permissions, not an app's App info: " + nF);
    ok(!kF.hidden && /To save Salt Admin as an app: Tap the three dots, then Add app to Home screen/.test(kF.textContent),
      "and until Salt Admin is saved there, the row under it says how Firefox on Android saves it: " + kF.textContent);
    const bB = await bell({ answer: "granted", ua: BRAVE, brave: true, subFail: true });
    bB.sw.click(); await bB.p.work.quiet();
    ok(/Use Google services for push messaging/.test(bB.p.d.getElementById("alertNote").textContent),
      "allowed in Brave on a computer but refused by its push service, the note says to allow Google's push service: " + bB.p.d.getElementById("alertNote").textContent);
    ok(b5.p.d.getElementById("keepNoteA").hidden, "and an installed Salt Admin is not told how to install itself");
    const b8 = await bell({ redundant: true });
    b8.sw.click(); await b8.p.work.quiet();
    ok(b8.state() === "Off" && !b8.sw.disabled && b8.posts().length === 0 && /did not start the notification worker/.test(b8.p.d.getElementById("alertNote").textContent),
      "a worker that fails its install frees the switch and says so, where it held it for good: " + JSON.stringify([b8.state(), b8.sw.disabled, b8.p.d.getElementById("alertNote").textContent]));
    const b9 = await bell({ hang: true });
    b9.sw.click(); await b9.p.work.quiet();
    const held9 = b9.sw.disabled, limit9 = b9.p.timers.filter((t) => !t.off && t.ms === 15000);
    limit9.forEach((t) => t.f()); await b9.p.work.quiet();
    ok(held9 && limit9.length === 1 && b9.state() === "Off" && !b9.sw.disabled && b9.posts().length === 0 && /did not start the notification worker/.test(b9.p.d.getElementById("alertNote").textContent),
      "a worker that never starts holds the switch for 15 s only, then frees it and says so: " + JSON.stringify([held9, limit9.length, b9.state(), b9.sw.disabled]));
    /* ---- the site's key is read on opening; a site with none is not asked for, and a changed key is subscribed again ---- */
    const b10 = await bell({ siteOff: true });
    b10.tap(); await b10.p.work.quiet();
    ok(b10.order[0] === "key" && b10.asked === 0 && b10.regs.length === 0 && /not set up on the site/.test(b10.p.d.getElementById("alertNote").textContent) && !b10.sw.disabled,
      "a site already read as having no key is not asked for: the question is kept for when it can be answered: " + JSON.stringify([b10.order, b10.asked]));
    const b11 = await bell({ perm: "granted", sub: true, stale: true });
    ok(b11.asked === 0 && b11.unsub === 1 && b11.subscribed.length === 1 && same(b11.posts().map((x) => x.route), ["/all/push/unsubscribe", "/all/push/subscribe"]) && b11.state() === "On",
      "a phone subscribed with a key the site no longer publishes is dropped on the site, subscribed again and filed on opening, asking nothing: " + JSON.stringify([b11.unsub, b11.subscribed.length, b11.posts().map((x) => x.route)]));
    const b12 = await bell({ answer: "granted", sub: true, stale: true });
    b12.tap(); await b12.p.work.quiet();
    ok(b12.unsub === 1 && b12.subscribed.length === 1 && b12.state() === "On",
      "and Turn on does the same with a stale subscription, where it reused it and said On for a phone that never rang: " + JSON.stringify([b12.unsub, b12.subscribed.length, b12.state()]));
    /* the key is read afresh at the tap, and a failed read on opening only skips the comparison */
    const b13 = await bell();
    const K2 = b64u(new Uint8Array(65).fill(7)); b13.keyNow = K2;
    b13.tap(); await b13.p.work.quiet();
    ok(b13.subscribed.length === 1 && Buffer.from(b13.subscribed[0].applicationServerKey).toString("base64url") === K2 && b13.state() === "On",
      "a key changed since the page opened is the one Turn on subscribes with: " + JSON.stringify(b13.subscribed.length));
    const b14 = await bell({ perm: "granted", sub: true, keyFails: true });
    ok(b14.state() === "On" && same(b14.posts().map((x) => x.route), ["/all/push/subscribe"]),
      "a key that cannot be read on opening still says On and files the phone again: " + JSON.stringify([b14.state(), b14.posts().map((x) => x.route)]));
    const b3 = await bell({ perm: "granted", sub: true });
    ok(b3.asked === 0 && b3.state() === "On" && b3.regs.length === 0 && same(b3.posts().map((x) => x.route), ["/all/push/subscribe"]),
      "a phone already subscribed says On on opening, asks nothing and files its subscription again: " + JSON.stringify([b3.state(), b3.asked, b3.posts().map((x) => x.route)]));
    /* ---- HIS CHOICE IS KEPT: turned on, it is on again at the next opening, whatever the browser did with the subscription ---- */
    const kept = (b) => b.p.w.localStorage.getItem("salt-admin-push"), noteOf = (b) => b.p.d.getElementById("alertNote").textContent,
      lineOf = (b) => b.p.d.querySelector('[data-shopval="device"]').textContent, rowOf = (b) => b.p.d.getElementById("alertTestRow");
    const k1 = await bell(); const k1was = [kept(k1), rowOf(k1).hidden];
    k1.tap(); await k1.p.work.quiet(); const k1on = [kept(k1), rowOf(k1).hidden, lineOf(k1)];
    k1.sw.click(); await k1.p.work.quiet();
    ok(same(k1was, [null, true]) && same(k1on, ["1", false, "Alerts on"]) && kept(k1) === null && rowOf(k1).hidden && lineOf(k1) === "Alerts off",
      "Turn on keeps the choice on the device and offers Send a test, Turn off forgets both, and Settings' own line says the same each time: " + JSON.stringify([k1was, k1on, kept(k1), lineOf(k1)]));
    ok(lineOf(b3) === "Alerts on" && kept(b3) === "1", "opened again already on, Settings' own line says Alerts on, where it stayed at off: " + lineOf(b3));
    const k2 = await bell({ perm: "granted", want: true });
    ok(k2.state() === "On" && k2.sw.checked && k2.asked === 0 && k2.subscribed.length === 1 && same(k2.posts().map((x) => x.route), ["/all/push/subscribe"]),
      "turned on before, its subscription dropped by the browser: opening subscribes and files it again, asks nothing and says On: " + JSON.stringify([k2.state(), k2.subscribed.length, k2.posts().map((x) => x.route)]));
    const k3 = await bell({ perm: "granted" });
    ok(k3.state() === "Off" && k3.subscribed.length === 0 && k3.posts().length === 0, "a phone allowed for the Counter alone, never turned on here, is left off: " + JSON.stringify([k3.state(), k3.subscribed.length]));
    const k4 = await bell({ perm: "default", want: true }), k5 = await bell({ perm: "denied", want: true, ua: DROID, standalone: true });
    ok([k4, k5].every((b) => b.state() === "Off" && b.asked === 0 && /has since stopped them/.test(noteOf(b))) && /App info/.test(noteOf(k5)) && kept(k4) === "1",
      "turned on before and the browser now says no: Off, why, and the way back, with nothing asked: " + JSON.stringify([noteOf(k4), noteOf(k5)]));
    k4.perm = "granted"; k4.p.d.dispatchEvent(new k4.p.w.Event("visibilitychange")); await k4.p.work.quiet();
    ok(k4.state() === "On" && k4.asked === 0 && noteOf(k4) === "", "allowed again in the phone's settings, coming back to the page puts it back on and clears the line: " + JSON.stringify([k4.state(), noteOf(k4)]));
    const k6 = await bell({ perm: "granted", sub: true, want: true, fileFails: true });
    ok(k6.state() === "On" && /not checked with the site/.test(noteOf(k6)), "a phone still subscribed that cannot reach the site says On, and that it was not checked: " + JSON.stringify([k6.state(), noteOf(k6)]));
    /* ---- WHICH ALERTS, AND IN WHAT WORDS ---- */
    {
      const box = { v: undefined }, g = await bell({ perm: "granted", sub: true, want: true, box }), D = g.p.d, val = () => D.getElementById("alertPickVal").textContent, say = () => D.getElementById("alertSay").textContent, told = () => D.getElementById("alertKindSay").textContent;
      const settle = async (b = g) => { for (let i = 0; i < 4; i++) { await new Promise((r) => setTimeout(r, 15)); await b.p.work.quiet(); } };
      await settle();
      const off = await bell();
      ok(off.p.d.getElementById("alertPickRow").hidden && !D.getElementById("alertPickRow").hidden && val() === "All 8", "Alerts and wording is offered once they are on, and says all 8 ring: " + val());
      D.getElementById("alertPick").click(); await settle();
      const sws = [...D.querySelectorAll('#alertSheet [data-act="alerts.kind"]')], sw = (k) => sws.find((x) => x.getAttribute("data-key") === k);
      const heads = [...D.querySelectorAll("#alertSheet .amb-settings")].map((x) => [x.querySelector(".amb-settings__head").textContent, [...x.querySelectorAll("input")].map((i) => i.getAttribute("data-key"))]);
      ok(same(heads, [["First, on a solid icon", ["order", "pay", "approve"]], ["Next", ["said", "take", "pass", "cancel"]], ["Without a sound", ["rate"]]]) && sws.length === OWNER_KINDS.length && sws.every((x) => x.checked && !x.disabled),
        "the sheet lists every kind once, in the order they come, each with its switch on: " + JSON.stringify(heads));
      const n0 = g.posts().length; sw("rate").click(); await settle();
      const f1 = g.posts().slice(n0);
      ok(f1.length === 1 && f1[0].route === "/all/push/subscribe" && same(f1[0].body.off, ["rate"]) && same(box.v.off, ["rate"]) && !sw("rate").checked && !sw("rate").disabled && val() === "7 of 8" && /is off on this phone/.test(told()),
        "a switch turned off is kept on the phone and filed with its subscription, and the row says 7 of 8: " + JSON.stringify([f1.map((x) => x.body.off), box.v, val(), told()]));
      sw("rate").click(); await settle();
      ok(!("off" in g.posts().at(-1).body) && box.v.off.length === 0 && val() === "All 8", "turned on again, nothing is off and the site is told so: " + JSON.stringify([g.posts().at(-1).body.off, box.v.off]));
      const T = D.getElementById("alertWordTitle"), L = D.getElementById("alertWordLine"), K = D.getElementById("alertWordKind"), go = D.querySelector('[data-act="alerts.word-save"]');
      const pickKind = async (k) => { K.value = k; K.dispatchEvent(new g.p.w.Event("change")); await settle(); };
      await pickKind("pay");
      ok(T.value === "" && T.placeholder === titles.pay && L.placeholder === ADMIN_NEWS.pay[1], "a kind he has not worded shows the usual words behind the empty boxes: " + JSON.stringify([T.placeholder, L.placeholder]));
      const n1 = g.posts().length; T.value = "  Money in  "; go.click(); await settle();
      ok(same(box.v.words, { pay: ["Money in", ""] }) && same(g.told, [{ salt: "show", k: "pay" }]) && /^Saved[.]/.test(say()),
        "Save and show it keeps the words on the phone and asks the worker for the banner: " + JSON.stringify([box.v.words, g.told, say()]));
      ok(g.posts().length === n1 && !g.p.posts.some((x) => /Money in/.test(JSON.stringify(x))), "and the words are sent nowhere: " + (g.posts().length - n1));
      await pickKind("order"); const other = T.value; await pickKind("pay");
      ok(other === "" && T.value === "Money in", "each kind keeps its own words: " + JSON.stringify([other, T.value]));
      sw("said").click(); await settle();
      ok(same(box.v, { off: ["said"], words: { pay: ["Money in", ""] } }), "a switch changes no words: " + JSON.stringify(box.v));
      go.click(); await settle();
      ok(same(box.v.off, ["said"]), "and saving words turns nothing on: " + JSON.stringify(box.v));
      box.fault = "write"; sw("take").click(); await settle();
      ok(sw("take").checked && /would not keep/.test(told()), "a browser that will not keep the choice puts the switch back and says so: " + told());
      const cbox = { v: undefined }, c = await bell({ perm: "granted", sub: true, want: true, box: cbox, fileFails: true });
      await settle(c); c.p.d.getElementById("alertPick").click(); await settle(c);
      const cs = c.p.d.querySelector('#alertSheet [data-key="rate"]'); cs.click(); await settle(c);
      ok(cs.checked && same(cbox.v.off, []) && c.p.d.getElementById("alertKindSay").textContent.length > 0, "a choice the site did not take is put back on the phone too: " + JSON.stringify([cs.checked, cbox.v]));
      c.p.d.querySelector('[data-act="alerts.close"]').click();
      ok(!c.p.d.getElementById("alertSheet"), "Close takes the sheet away");
    }
    /* ---- SEND A TEST ---- */
    const tb = (b) => b.p.d.getElementById("alertTest"), testsOf = (b) => b.posts().filter((x) => x.route === "/all/push/test");
    const q1 = await bell({ perm: "granted", sub: true, ua: DROID, standalone: true });
    tb(q1).click(); await q1.p.work.quiet();
    ok(testsOf(q1).length === 1 && same(testsOf(q1)[0].body, { endpoint: "https://push.example/admin-bell" }) && /^Test sent[.]/.test(noteOf(q1)) && /App info/.test(noteOf(q1)) && !tb(q1).disabled,
      "Send a test names this phone's own subscription, says it was sent, and where the phone keeps its switch if none shows: " + noteOf(q1));
    const q2 = await bell({ perm: "granted", sub: true, tests: [{ ok: true, sent: 0, gone: 1 }] });
    tb(q2).click(); await q2.p.work.quiet();
    ok(q2.unsub === 1 && q2.subscribed.length === 1 && testsOf(q2).length === 2 && /^Test sent[.]/.test(noteOf(q2)) && q2.state() === "On",
      "a subscription the push service has given up on is made again and tested once more: " + JSON.stringify([q2.unsub, testsOf(q2).length, noteOf(q2)]));
    const q3 = await bell({ perm: "granted", sub: true, tests: [{ ok: true, sent: 0, gone: 0, failed: 1 }] });
    tb(q3).click(); await q3.p.work.quiet();
    ok(testsOf(q3).length === 1 && /did not take the test/.test(noteOf(q3)), "a test the push service refuses is never called sent: " + noteOf(q3));
    const b4 = await bell({ perm: "granted", sub: true, rootReg: true });
    ok(b4.state() === "Off" && b4.posts().length === 0, "a registration at the root, the customer's, is never taken for Admin's: " + JSON.stringify([b4.state(), b4.posts().length]));
    const msg = b3.listeners.find((l) => l[0] === "message");
    msg[1]({ data: { salt: "admin", hash: "#orders/payments" } }); await b3.p.work.quiet();
    ok(b3.p.w.location.hash === "#orders/payments", "a banner's tap is told to the open page, which opens the place it names: " + b3.p.w.location.hash);
    msg[1]({ data: { salt: "admin", hash: "#nowhere" } }); msg[1]({ data: { salt: "news", order: "x" } }); await b3.p.work.quiet();
    ok(b3.p.w.location.hash === "#orders/payments", "an address the page does not know, and a message that is not Admin's, move nothing: " + b3.p.w.location.hash);

    const pageOf = async (path, auth) => (await s.counter.fetch(new Request("https://counter.fixture.test" + path, { headers: auth ? { "cf-access-jwt-assertion": auth } : {} }), s.env)).text();
    const admin = await pageOf("/all", s.jwt), tester = await pageOf("/all/test/admin", s.jwt), door = await pageOf("/");
    ok(admin.includes('id="alertOn"') && !tester.includes('id="alertOn"') && !door.includes('id="alertOn"') && !door.includes("/all/sw.js") && !door.includes("opush"),
      "the bell is drawn on Salt Admin and on neither the test surface nor the customer's door, which carries none of its script: " + JSON.stringify([admin.includes('id="alertOn"'), tester.includes('id="alertOn"'), door.includes('id="alertOn"')]));
  } finally { s.close(); }
}
