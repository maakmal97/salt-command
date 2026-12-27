/* test/one-object-m5.mjs: ONE OBJECT M5 (docs/plan-one-object.html). THE SHADOW: THE NIGHTLY COPY AND THE PARITY READ.
 *
 * While ORDER_HOME is "shadow" the Counter's own object serves every order, and each night at 19:20 UTC (03:20 in Kuala Lumpur) the Desk
 * (src/shadow.js) takes the Counter's dump over its keyed binding, restores it into the Book, reads the Book's hash of each table against the
 * dump's, and asks the Counter's object and the Book's copy the same fixed list of reads (stmt/orderbook.js parityAnswer, PARITY_ALL and
 * PARITY_EACH), comparing them answer for answer. One record a night in KV, one line in the 09:00 digest. On the way the step found that a list
 * of every order, claim, thread or pool gave rows sharing one time in the order they were last written, which a copy does not keep; each list
 * now breaks such a tie by the account and the id (section A).
 *
 * Every check is read off an object's own database, off what reached a recording stand-in, off a digest the test computes itself with
 * node:crypto, or off the files, never off what the code under test computed, and every one was proved red by its own mutation
 * (test/one-object-m5.mutations.json). The explicit id after the time in one account's own list (ordersOf, claimsOf) is a guard kept and not
 * proved: the account's key already gives that order. Every id, code and word here is invented. */
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { signIns } from "./signins-harness.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify;
const asReq = (u, init) => (u instanceof Request && init === undefined ? u : new Request(u, init));
const idOf = (name) => ({ name, equals: (o) => !!o && o.name === name, toString: () => name });
const sha = (s) => createHash("sha256").update(s, "utf8").digest("hex");
const quiet = async (f) => { const l = console.log, e = console.error; console.log = () => {}; console.error = () => {}; try { return await f(); } finally { console.log = l; console.error = e; } };
const KEY = "m5-desk-key-zq7x-0123456789abcdef";
/* three invented accounts, in code order m4n5, q7w3, z9x2 */
const U1 = "q7w3-e8r4", U2 = "z9x2-c6v5", U3 = "m4n5-p6q7";
const T0 = "2026-10-01T00:00:00.000Z", T1 = "2026-10-02T00:00:00.000Z";

/* a JSONC file as wrangler reads it: comments out, strings kept whole */
function jsonc(text) {
  let out = "", i = 0, str = false;
  while (i < text.length) {
    const c = text[i], n = text[i + 1];
    if (str) { out += c; if (c === "\\") { out += n; i += 2; continue; } if (c === "\"") str = false; i++; continue; }
    if (c === "\"") { str = true; out += c; i++; continue; }
    if (c === "/" && n === "/") { while (i < text.length && text[i] !== "\n") i++; continue; }
    if (c === "/" && n === "*") { i = text.indexOf("*/", i + 2) + 2; continue; }
    out += c; i++;
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, "$1"));
}

/* THE COUNTER'S ROWS, written straight into its object's tables in an order that is NOT the key's, with ties in time in every table a whole
   list reads: three orders of one day and one of the next, two claims, two threads and two pools of one moment each. Every word is invented. */
function plant(db) {
  const put = (t, u, oid, at, doc) => db.prepare("INSERT INTO " + t + " (u, oid, at, doc) VALUES (?, ?, ?, ?)").run(u, oid, at, J(doc));
  put("ord", U2, "20261001000000-b2", T0, { id: "20261001000000-b2", u: U2, status: "done", qty: 2, note: "zq-order-b2" });
  put("ord", U1, "20261001000000-a3", T0, { id: "20261001000000-a3", u: U1, status: "done", qty: 1, note: "zq-order-a3" });
  put("ord", U1, "20261001000000-a1", T0, { id: "20261001000000-a1", u: U1, status: "pending", qty: 3, note: "zq-order-a1-\u00e9t\u00e9" });
  put("ord", U3, "20261002000000-c1", T1, { id: "20261002000000-c1", u: U3, status: "pending", qty: 1, note: "zq-order-c1" });
  put("acl", U2, "a20261001000000-c2", T0, { id: "a20261001000000-c2", state: "waiting", note: "zq-claim-c2" });
  put("acl", U1, "a20261001000000-c1", T0, { id: "a20261001000000-c1", state: "waiting", note: "zq-claim-c1" });
  put("thr", U1, "thread", T0, { id: "thread", msgs: [{ by: "customer", text: "zq-line-1" }] });
  put("thr", U3, "thread", T0, { id: "thread", msgs: [{ by: "customer", text: "zq-line-3" }] });
  put("pool", "", "p20261001000000-b", T0, { id: "p20261001000000-b", state: "open", joins: [{ u: U1, oid: "20261001000000-a1" }], note: "zq-pool-b" });
  put("pool", "", "p20261001000000-a", T0, { id: "p20261001000000-a", state: "open", joins: [], note: "zq-pool-a" });
  db.prepare("INSERT INTO ev (eid, u, oid, kind, at, body) VALUES (?, ?, ?, ?, ?, ?)").run("c:" + U1 + ":place:zq1", U1, "20261001000000-a1", "place", T0, J({ kind: "place" }));
  db.prepare("INSERT INTO meta (k, v) VALUES (?, ?)").run("m5-mark", "zq-mark");
}
const keyOrder = { ev: "seq", ord: "u, oid", acl: "u, oid", thr: "u, oid", pool: "u, oid", meta: "k", fixture_thread: "u", fixture_account: "u" };
const rowsOf = (db, t) => J(db.prepare("SELECT * FROM \"" + t + "\" ORDER BY " + keyOrder[t]).all());
const snapshot = (db, tables) => J(tables.map((t) => [t, rowsOf(db, t)]));

export async function run({ ok, KV }) {
  const H = await import("./orderbook-harness.mjs");
  const SB = await import("../stmt/orderbook.js"), O = await import("../stmt/orders.js");
  const BK = await import("../src/book.js"), BU = await import("../src/backup.js"), S = await import("../src/shadow.js");
  const { OrdersDoor } = await import("../src/door.js");
  const SW = (await import("../stmt/worker.js")).default;
  const { Book, BOOK_NAME, LIVE_SITE_NAME } = BK;
  const TABLES = [...SB.ORDER_TABLES];
  const tryIt = async (f) => { try { return await f(); } catch (e) { return { threw: String((e && e.message) || e) }; } };

  /* A SITE: the Counter's object over its own database, its rows planted */
  const siteOf = () => { const h = H.orderBook({}); plant(h.db); return h; };
  /* A DESK: the Book's namespace, each object on a database of its own, made only when asked */
  const deskOf = (extra = {}) => {
    const objects = {}, states = {}, paths = [];
    const env = Object.assign({ STMT_DESK_KEY: KEY, ORDER_HOME: "shadow", SALT_QUEUE: new KV() }, extra);
    const obj = (name) => {
      if (!objects[name]) { const s = H.objectState(); s.id = idOf(name); states[name] = s; objects[name] = new Book(s, env); }
      return objects[name];
    };
    env.BOOK = { idFromName: (n) => idOf(String(n)), get: (id) => ({ fetch: (u, init) => { const r = asReq(u, init); paths.push(id.name + " " + new URL(r.url).pathname); return obj(id.name).fetch(r); } }) };
    return { env, obj, states, paths };
  };
  /* THE COUNTER'S BINDING as the Desk sees it: every request to the real Counter Worker (stmt/worker.js) over a Counter's env on that site;
     `before` runs ahead of each, and may move the site or fail the road */
  const roadTo = (site, before = null, rewrite = null) => {
    const calls = [], cenv = { STMT: new KV(), SIGNINS: signIns(), STMT_DESK_KEY: KEY, ORDERBOOK: site.ns, ORDER_HOME: "shadow" };
    return { calls, fetch: async (u, init) => {
      const r = asReq(u, init), path = new URL(r.url).pathname;
      calls.push(path);
      if (before) await before(path, calls);
      const a = await SW.fetch(r, cenv);
      return rewrite ? new Response(rewrite(path, await a.text()), { status: a.status, headers: a.headers }) : a;
    } };
  };
  const ask = async (h, op, body) => (await h.ns.get().fetch("https://orderbook/" + op, { method: "POST", body: body === undefined ? undefined : J(body) })).text();
  const askBook = async (d, path, init) => { const r = await d.obj(BOOK_NAME).fetch(new Request("https://book" + path, init)); return { status: r.status, text: await r.text() }; };
  const parityOf = async (h) => JSON.parse(await ask(h, "parity"));

  /* ---- A. EVERY LIST IS IN ONE ORDER, WHEREVER ITS ROWS ARE: the same rows, restored into the Book in key order, answer as the Counter's ---- */
  {
    const site = siteOf(), d = deskOf();
    const dump = await ask(site, "dump");
    const rs = await askBook(d, "/orders/restore", { method: "POST", headers: { "content-type": "application/json" }, body: dump });
    ok(rs.status === 200 && JSON.parse(rs.text).ok === true, "M5a the Counter's dump restores into the Book: " + rs.text.slice(0, 160));
    const pairs = {};
    for (const op of ["orders", "claims", "thread", "pools"]) {
      const there = await ask(site, op, {});
      const here = await askBook(d, "/o/" + op, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      pairs[op] = { there, here: here.text };
    }
    const ids = (t, k) => (JSON.parse(t)[k] || []).map((x) => (x.msgs && x.msgs[0] && x.msgs[0].text) || x.id);
    ok(pairs.orders.there === pairs.orders.here, "M5a every order answers the same at the Counter and from its copy in the Book, ties in time and all: " + J([ids(pairs.orders.there, "orders"), ids(pairs.orders.here, "orders")]));
    ok(pairs.claims.there === pairs.claims.here, "M5a every claim answers the same at both: " + J([ids(pairs.claims.there, "claims"), ids(pairs.claims.here, "claims")]));
    ok(pairs.thread.there === pairs.thread.here, "M5a every thread answers the same at both: " + J([ids(pairs.thread.there, "threads"), ids(pairs.thread.here, "threads")]));
    ok(pairs.pools.there === pairs.pools.here, "M5a every pool answers the same at both: " + J([ids(pairs.pools.there, "pools"), ids(pairs.pools.here, "pools")]));
    ok(J(ids(pairs.orders.there, "orders")) === J(["20261002000000-c1", "20261001000000-a1", "20261001000000-a3", "20261001000000-b2"])
      && J(ids(pairs.claims.there, "claims")) === J(["a20261001000000-c1", "a20261001000000-c2"])
      && J(ids(pairs.thread.there, "threads")) === J(["zq-line-3", "zq-line-1"])
      && J(ids(pairs.pools.there, "pools")) === J(["p20261001000000-a", "p20261001000000-b"]),
      "M5a newest first, and a tie broken by the account and then the id, not by the order the rows were written: " + J(["orders", "claims", "thread", "pools"].map((k) => ids(pairs[k].there, k === "thread" ? "threads" : k))));
  }

  /* ---- B. THE PARITY READ: the fixed list, each answer's digest the text a request gets, the tables hashed as the Desk hashes a dump ---- */
  {
    const site = siteOf(), before = snapshot(site.db, TABLES);
    const logs = [], realLog = console.log;
    console.log = (...x) => logs.push(x.join(" "));
    let p, text;
    try { text = await ask(site, "parity"); p = JSON.parse(text); } finally { console.log = realLog; }
    const accounts = [U3, U1, U2];
    const want = ["orders", "claims", "thread", "pools"].map((op) => [op, {}]).concat(accounts.flatMap((u) => ["mine", "thread", "pools"].map((op) => [op, { u }])));
    ok(p && p.ok === true && p.v === 1 && p.kind === "orderbook-parity" && p.accounts === 3 && Array.isArray(p.reads)
      && J(p.reads.map((r) => r.op)) === J(want.map((w) => w[0])),
      "M5b the parity read answers the fixed list: every order, claim, thread and pool, then each of the 3 accounts' own mine, thread and pools: " + J(p && { accounts: p.accounts, ops: (p.reads || []).map((r) => r.op) }));
    const theirs = [];
    for (const [op, a] of want) theirs.push(await ask(site, op, a));
    const offAt = p && p.reads ? p.reads.findIndex((r, i) => r.h !== sha(theirs[i]) || r.n !== Buffer.byteLength(theirs[i])) : -2;
    ok(offAt === -1, "M5b each read's digest and size are those of the text that very request is answered with, accounts in code order: " + J({ offAt, op: offAt >= 0 ? want[offAt] && want[offAt][0] : null }));
    const dump = JSON.parse(await ask(site, "dump")), hashes = await BU.orderTableHashes(dump.tables);
    const tablesOff = TABLES.filter((n) => !p.tables || !p.tables[n] || p.tables[n].h !== hashes[n] || p.tables[n].rows !== dump.tables.find((t) => t.name === n).rows.length);
    ok(!tablesOff.length && Object.keys(p.tables || {}).length === TABLES.length,
      "M5b each order table is hashed as the Desk hashes the same table of a dump (src/backup.js orderTableHashes), with its row count: " + J(tablesOff));
    ok(snapshot(site.db, TABLES) === before && site.state.alarmAt() == null && !logs.length,
      "M5b the parity read reads only: every order table as it was, no alarm, nothing logged: " + J({ moved: snapshot(site.db, TABLES) !== before, alarm: site.state.alarmAt(), logs }));
    ok(![U1, U2, U3, "zq-"].some((w) => text.includes(w)), "M5b the answer holds digests, sizes and counts, never an account or a word of a row");
    const bare = H.orderBook({});
    bare.db.exec("DROP TABLE fixture_account");
    const r6 = await bare.ns.get().fetch("https://orderbook/parity", { method: "POST" }), b6 = await r6.json();
    ok(r6.status === 500 && b6.ok === false && /fixture_account/.test(b6.error) && !("reads" in b6), "M5b an order table missing, though no read asks it, fails the whole read, naming it: " + J(b6));
    const torn = siteOf();
    torn.db.prepare("UPDATE ord SET doc = ? WHERE oid = ?").run("zq-torn-doc{", "20261001000000-b2");
    const r7 = await torn.ns.get().fetch("https://orderbook/parity", { method: "POST" }), t7 = await r7.text();
    ok(r7.status === 500 && JSON.parse(t7).error === "the order tables could not be read" && !t7.includes("zq"),
      "M5b any other fault is said in fixed words, never the fault's own, which may quote the row it met: " + t7.slice(0, 160));
  }

  /* ---- C. THE ROADS: the Counter's keyed relay, the site's own object whatever ORDER_HOME says, the Book's own route and no door ---- */
  {
    const site = siteOf(), own = await parityOf(site);
    const env = { STMT: new KV(), SIGNINS: signIns(), STMT_DESK_KEY: KEY, ORDERBOOK: site.ns, ORDER_HOME: "shadow" };
    const call = async (host, { key = KEY, method = "POST", e = env } = {}) => {
      const r = await quiet(() => SW.fetch(new Request("https://" + host + "/desk/orders/parity", { method, headers: key ? { "X-Stmt-Desk": key } : {} }), e));
      const t = await r.text();
      let b = null; try { b = JSON.parse(t); } catch (x) { b = null; }
      return { status: r.status, body: b, cache: r.headers.get("cache-control") };
    };
    const good = await call("stmt");
    ok(good.status === 200 && good.body && J(good.body.reads) === J(own.reads) && J(good.body.tables) === J(own.tables) && /no-store/.test(good.cache || ""),
      "M5c the Desk's keyed POST over its binding gets the object's own parity read, never cached: " + J({ status: good.status, reads: good.body && good.body.reads && good.body.reads.length }));
    const [noKey, wrongKey, offHost, get, unbound] = [await call("stmt", { key: "" }), await call("stmt", { key: "not-the-key" }), await call("k7m3p2.example"),
      await call("stmt", { method: "GET" }), await call("stmt", { e: Object.assign({}, env, { ORDERBOOK: undefined }) })];
    ok(noKey.status === 401 && wrongKey.status === 401 && offHost.status === 403 && get.status === 405 && unbound.status === 503 && (unbound.body || {}).error === "no order book"
      && ![noKey, wrongKey, offHost, get, unbound].some((x) => x.body && x.body.reads),
      "M5c and nothing without the desk key, off the binding's own host, by GET, or with no object bound: " + J([noKey, wrongKey, offHost, get, unbound].map((x) => x.status)));
    const seen = [], door = { fetch: async (u, init) => { seen.push("door " + new URL(asReq(u, init).url).pathname); return Response.json({ ok: true, from: "door" }); } };
    const siteNs = { idFromName: (n) => ({ name: n }), get: () => ({ fetch: async (u, init) => { seen.push("site " + new URL(asReq(u, init).url).pathname); return Response.json({ ok: true, from: "site" }); } }) };
    const via = await tryIt(async () => (await O.orderParity({ ORDER_HOME: "book", ORDERS_DOOR: door, ORDERBOOK: siteNs })).json());
    ok(J(seen) === J(["site /parity"]) && via.from === "site", "M5c the relay reads the Counter's own object even once ORDER_HOME is book, never the door: " + J({ seen, via }));
    const d = deskOf();
    await askBook(d, "/orders/restore", { method: "POST", headers: { "content-type": "application/json" }, body: await ask(site, "dump") });
    const bp = await askBook(d, "/orders/parity", { method: "GET" }), bpb = JSON.parse(bp.text);
    const viaO = await askBook(d, "/o/parity", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    const viaDoor = await tryIt(async () => { const r = await OrdersDoor.fetch(new Request("https://orders/parity", { method: "POST", body: "{}" }), d.env); return { status: r.status, body: await r.text() }; });
    const onLive = await tryIt(async () => { const r = await d.obj(LIVE_SITE_NAME).fetch(new Request("https://book/orders/parity")); return { status: r.status }; });
    ok(bp.status === 200 && bpb.kind === "orderbook-parity" && J(bpb.reads) === J(own.reads),
      "M5c the Book answers its copy's parity read on its own route, the Counter's answer to the byte once restored: " + J({ status: bp.status, reads: bpb.reads && bpb.reads.length }));
    ok(viaO.status === 404 && !/reads/.test(viaO.text) && viaDoor.status === 404 && !/reads/.test(viaDoor.body || "") && onLive.status === 404,
      "M5c and never through /o/, never through the door, never on live-site: the parity read is the Desk's own work: " + J([viaO.status, viaDoor.status, onLive.status]));
  }

  /* ---- D. THE NIGHT (src/shadow.js runShadow) ---- */
  const NOW = new Date("2026-12-22T19:20:00Z"), NIGHT = "2026-12-23";
  const night = async (d, road, opts = {}) => quiet(() => S.runShadow(Object.assign(d.env, { STMT_SITE: road }), opts.now || NOW, opts.clock));
  {
    const site = siteOf(), d = deskOf(), road = roadTo(site);
    const rec = await night(d, road);
    const kept = await d.env.SALT_QUEUE.get(S.SHADOW_NIGHTS, "json"), keptText = J(kept);
    const total = TABLES.reduce((n, t) => n + site.db.prepare("SELECT COUNT(*) AS n FROM \"" + t + "\"").get().n, 0);
    ok(rec.equal === true && rec.ok === true && rec.night === NIGHT && rec.tries === 1 && rec.tables === TABLES.length && rec.rows === total && rec.accounts === 3 && rec.reads === 13,
      "M5d an equal night: 8 tables, every row, 3 accounts and 13 reads, the night named by its Kuala Lumpur date, on the first try: " + J(rec));
    const bookDb = d.states[BOOK_NAME] && d.states[BOOK_NAME].db;
    ok(!!bookDb && snapshot(bookDb, TABLES) === snapshot(site.db, TABLES), "M5d the Book's order tables hold the Counter's rows, read off its own database");
    ok(J(road.calls) === J(["/desk/orders/dump", "/desk/orders/parity"]), "M5d the Counter is asked its dump, then its parity read, and nothing else: " + J(road.calls));
    ok(J(d.paths) === J(["book /orders/restore", "book /orders/hash", "book /orders/parity"]), "M5d the Book is asked its restore, its hash and its parity read, on the book object, and nothing else: " + J(d.paths));
    ok(Array.isArray(kept) && kept.length === 1 && J(kept[0]) === J(rec) && ![U1, U2, U3, "zq-"].some((w) => keptText.includes(w)),
      "M5d the night is kept in KV, newest first, holding counts and no account or word of a row: " + keptText.slice(0, 200));
  }
  {
    const results = [];
    for (const home of ["site", "book", undefined]) {
      const site = siteOf(), extra = home === undefined ? {} : { ORDER_HOME: home }, d = deskOf(extra), road = roadTo(site);
      if (home === undefined) delete d.env.ORDER_HOME;
      const rec = await night(d, road);
      results.push({ home: home === undefined ? null : home, skipped: rec.skipped === true, asked: road.calls.length, kept: await d.env.SALT_QUEUE.get(S.SHADOW_NIGHTS), book: Object.keys(d.states).length });
    }
    ok(results.every((r) => r.skipped && r.asked === 0 && r.kept === null && r.book === 0),
      "M5d outside the shadow the night is skipped: the Counter is not asked, the Book is not touched and nothing is kept: " + J(results));
  }
  {
    /* a Counter that moves after its dump, once: the night is copied again and is equal on its second try */
    const site = siteOf(), d = deskOf();
    let moves = 0;
    const road = roadTo(site, (path) => { if (path === "/desk/orders/parity" && moves < 1) { moves++; site.db.prepare("INSERT INTO meta (k, v) VALUES (?, ?)").run("m5-moved-" + moves, "zq"); } });
    const rec = await night(d, road);
    ok(rec.equal === true && rec.tries === 2 && J(rec.before) === J(["moved"]) && J(road.calls) === J(["/desk/orders/dump", "/desk/orders/parity", "/desk/orders/dump", "/desk/orders/parity"]),
      "M5d a Counter that moved after its dump is copied again, and the second try's word stands: " + J({ equal: rec.equal, tries: rec.tries, before: rec.before, calls: road.calls }));
    const site2 = siteOf(), d2 = deskOf();
    let n2 = 0;
    const road2 = roadTo(site2, (path) => { if (path === "/desk/orders/parity") site2.db.prepare("INSERT INTO meta (k, v) VALUES (?, ?)").run("m5-moved-" + (++n2), "zq"); });
    const rec2 = await night(d2, road2);
    ok(rec2.equal === false && rec2.moved === true && rec2.tries === S.SHADOW_TRIES && S.SHADOW_TRIES === 3 && J(rec2.before) === J(["moved", "moved"]) && !rec2.differs,
      "M5d a Counter that moves on every try ends the night unequal after 3 tries, said as moving, never as a difference: " + J({ equal: rec2.equal, moved: rec2.moved, tries: rec2.tries, before: rec2.before }));
  }
  {
    /* a copy that answers one read differently, the tables equal: the read named by its place, and not tried again */
    /* each fault below is put on the Desk's own book object alone, never on a class: through the door (tools/door-run.mjs) the Counter's
       object is a Book as well */
    const site = siteOf(), d = deskOf(), road = roadTo(site), copy = d.obj(BOOK_NAME).orders(), was = copy.run;
    copy.run = function (op, a) { const out = was.call(this, op, a); return op === "pools" && a && a.u === U2 ? Object.assign({}, out, { zq: 1 }) : out; };
    const rec = await night(d, road);
    ok(rec.equal === false && rec.differs === "the read pools (13 of 13)" && rec.tries === 1 && !rec.before && !J(rec).includes(U2),
      "M5d a copy that answers one read differently is named by the read and its place in the list, never the account, and the night is not tried again: " + J(rec));
  }
  {
    /* a Book that moves between its hash and its read: the table named as its read found it */
    const site = siteOf(), d = deskOf(), road = roadTo(site), book = d.obj(BOOK_NAME), was = book.orderFetch;
    book.orderFetch = async function (request, url) {
      if (url.pathname === "/orders/parity") this.state.storage.sql.exec("DELETE FROM meta WHERE k = 'm5-mark'");
      return was.call(this, request, url);
    };
    const rec = await night(d, road);
    ok(rec.equal === false && rec.differs === "the table meta as the Book's read found it" && rec.tries === 1,
      "M5d a Book whose read is not of the tables just hashed is named by the table, though no read differs: " + J({ equal: rec.equal, differs: rec.differs }));
    /* a copy that answers a read too few: the list named, with both counts */
    const site2 = siteOf(), d2 = deskOf(), road2 = roadTo(site2), book2 = d2.obj(BOOK_NAME), was2 = book2.orderFetch;
    book2.orderFetch = async function (request, url) {
      const r = await was2.call(this, request, url);
      if (url.pathname !== "/orders/parity") return r;
      const b = await r.json();
      b.reads.pop();
      return Response.json(b);
    };
    const rec2 = await night(d2, road2);
    ok(rec2.equal === false && rec2.differs === "the list of reads (12 in the Book, 13 at the Counter)" && rec2.tries === 1,
      "M5d a copy that answers a read too few is named by the list's two counts: " + J({ equal: rec2.equal, differs: rec2.differs, error: rec2.error }));
  }
  {
    /* a restore that loses a row: the table named */
    const site = siteOf(), d = deskOf(), road = roadTo(site), book = d.obj(BOOK_NAME), was = book.restoreOrders;
    book.restoreOrders = function (dump) { const r = was.call(this, dump); this.state.storage.sql.exec("DELETE FROM ev"); return r; };
    const rec = await night(d, road);
    ok(rec.equal === false && rec.differs === "the table ev, in its rows" && rec.tries === 1 && J(road.calls) === J(["/desk/orders/dump"])
      && J(d.paths) === J(["book /orders/restore", "book /orders/hash", "book /orders/dump"]),
      "M5d a Book whose table does not hash as the dump's is named by the table and what of it differs, read off the Book's own dump, and its reads are not asked: " + J({ differs: rec.differs, calls: road.calls, book: d.paths }));
    /* the same, with the Book's dump not to be had: the table alone */
    const site4 = siteOf(), d4 = deskOf(), road4 = roadTo(site4), book4 = d4.obj(BOOK_NAME), wasR = book4.restoreOrders, wasF = book4.orderFetch;
    book4.restoreOrders = function (dump) { const r = wasR.call(this, dump); this.state.storage.sql.exec("DELETE FROM ev"); return r; };
    book4.orderFetch = async function (request, url) { if (url.pathname === "/orders/dump") throw new Error("zq-thrown"); return wasF.call(this, request, url); };
    const rec4 = await night(d4, road4);
    ok(rec4.equal === false && rec4.differs === "the table ev" && rec4.tries === 1 && !rec4.error,
      "M5d where the Book's own dump cannot be read the table is named alone, and the night still says it: " + J({ differs: rec4.differs, error: rec4.error }));
    /* a Counter whose table was made by other words: every row equal, the CREATE statement not */
    const site2 = siteOf(), d2 = deskOf();
    const road2 = roadTo(site2, null, (path, t) => {
      if (path !== "/desk/orders/dump") return t;
      const dump = JSON.parse(t);
      for (const tb of dump.tables) if (tb.name === "meta") tb.sql = tb.sql.replace("v TEXT NOT NULL", "v TEXT NOT NULL DEFAULT ''");
      return J(dump);
    });
    const rec2 = await night(d2, road2);
    ok(rec2.equal === false && rec2.differs === "the table meta, in its CREATE statement" && rec2.tries === 1,
      "M5d a table made at the Counter by other words is said so, its rows equal: " + J({ differs: rec2.differs, error: rec2.error }));
  }
  {
    /* THE LIVE FAULT of 23 to 26 Dec 2026: the Book's fixture_thread was made by an earlier build's words, a space short of the Counter's, so
       every night differed there with every row equal. The restore makes that table again by this build's words and the night is equal; every
       other table stands as it was made, ev's count with it; and the words are the live Counter's own */
    const LIVE = "CREATE TABLE fixture_thread (u TEXT PRIMARY KEY, generation TEXT NOT NULL, doc TEXT NOT NULL, receipts TEXT NOT NULL)";
    const site = siteOf(), d = deskOf(), road = roadTo(site);
    d.obj(BOOK_NAME).orders();
    const db = d.states[BOOK_NAME].db, wordsOf = (x, t) => x.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?").get(t).sql;
    const pages = () => J(db.prepare("SELECT name, rootpage FROM sqlite_master WHERE type = 'table' AND name NOT IN ('fixture_thread') ORDER BY name").all());
    db.exec("DROP TABLE fixture_thread");
    db.exec(LIVE.replace("fixture_thread (u", "fixture_thread(u"));
    db.exec("INSERT INTO ev (seq, eid, u, oid, kind, at, body) VALUES (9000, 'zq-old', 'zq', 'zq', 'zq', 'zq', '{}')");
    const old = wordsOf(db, "fixture_thread"), stood = pages();
    const rec = await night(d, road);
    ok(old !== LIVE && rec.equal === true && rec.tries === 1 && !rec.differs && wordsOf(db, "fixture_thread") === LIVE && wordsOf(site.db, "fixture_thread") === LIVE,
      "M5d a Book table made by an earlier build's words is made again by the restore, and the night is equal: " + J({ equal: rec.equal, differs: rec.differs, book: wordsOf(db, "fixture_thread") }));
    ok(pages() === stood && db.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'ev'").get().seq === 9000,
      "M5d and only that table: every other stands where it was made, and ev's count is not put back");
    ok(snapshot(db, TABLES) === snapshot(site.db, TABLES), "M5d with the Counter's rows in every table of the copy");
  }
  {
    const site = siteOf(), d = deskOf(), road = roadTo(site, () => { throw new Error("zq down"); });
    const rec = await night(d, road);
    ok(rec.equal === false && rec.tries === 3 && /did not answer its dump/.test(rec.error || "") && J(rec.before) === J(["failed: the Counter did not answer its dump", "failed: the Counter did not answer its dump"]),
      "M5d a road that fails is tried 3 times and the night says why: " + J(rec));
    const site3 = siteOf(), d3 = deskOf(), road3 = roadTo(site3, null, (path, t) => (path === "/desk/orders/parity" ? "zq-not-json{" : t));
    const rec3 = await night(d3, road3);
    ok(rec3.equal === false && rec3.error === "the Counter's parity read was not JSON" && !J(rec3).includes("zq"),
      "M5d a parity read that is not JSON is said in fixed words, never the parser's, which quote it: " + J({ error: rec3.error }));
    const site5 = siteOf(), d5 = deskOf();
    const road5 = roadTo(site5, null, (path, t) => { if (path !== "/desk/orders/parity") return t; const p = JSON.parse(t); p.reads[0].op = "zq a row's words"; return J(p); });
    const rec5 = await night(d5, road5);
    ok(rec5.equal === false && rec5.error === "the Counter's parity read did not answer" && !J(rec5).includes("zq"),
      "M5d a read whose name is not a word is refused, so a difference can never name anything an answer carried: " + J({ error: rec5.error, differs: rec5.differs }));
    const site6 = siteOf(), d6 = deskOf(), road6 = roadTo(site6), book6 = d6.obj(BOOK_NAME), was6 = book6.orderFetch;
    book6.orderFetch = async function (request, url) { if (url.pathname === "/orders/restore") throw new Error("zq-thrown at a row"); return was6.call(this, request, url); };
    const rec6 = await night(d6, road6);
    ok(rec6.equal === false && rec6.error === "the Book did not answer its restore" && !J(rec6).includes("zq"),
      "M5d a Book that throws is said in fixed words, never what it threw: " + J({ error: rec6.error }));
    const site2 = siteOf(), d2 = deskOf(), road2 = roadTo(site2);
    const rec2 = await night(d2, road2, { clock: () => Date.now() + 20 * 60000 });
    ok(rec2.equal === false && /minutes old/.test(rec2.error || "") && !Object.keys(d2.states).includes(BOOK_NAME),
      "M5d a dump the export's check refuses (20 minutes off the Desk's clock) is never restored: " + J({ error: rec2.error, book: Object.keys(d2.states) }));
  }
  {
    /* KV keeps the newest SHADOW_KEEP nights, one a night */
    const site = siteOf(), d = deskOf(), road = roadTo(site);
    for (let i = 0; i < 16; i++) await night(d, road, { now: new Date(NOW.getTime() + i * 86400000) });
    await night(d, road, { now: new Date(NOW.getTime() + 15 * 86400000 + 3600000) });
    const kept = await d.env.SALT_QUEUE.get(S.SHADOW_NIGHTS, "json");
    ok(Array.isArray(kept) && kept.length === 14 && S.SHADOW_KEEP === 14 && kept[0].night === "2027-01-07" && kept[13].night === "2026-12-25" && new Set(kept.map((x) => x.night)).size === 14,
      "M5d KV keeps the newest 14 nights, newest first, a night run twice kept once: " + J(kept && kept.map((x) => x.night)));
  }

  /* ---- E. THE RUN AND THE DIGEST'S LINE ---- */
  {
    const n = (night, equal = true, extra = {}) => Object.assign({ night, equal, ok: true, tables: 8, rows: 6820, reads: 214, accounts: 70 }, extra);
    ok(S.shadowRun([n("2026-12-23"), n("2026-12-22"), n("2026-12-20"), n("2026-12-19")]) === 2 && S.shadowRun([n("2026-12-23"), n("2026-12-22", false), n("2026-12-21")]) === 1
      && S.shadowRun([n("2026-12-23", false)]) === 0,
      "M5e a run is equal nights each the night before the next: a night missing or unequal ends it");
    const lineOf = async (nights, home = "shadow", at = "2026-12-23T01:00:00Z") => {
      const kv = new KV();
      if (nights) await kv.put(S.SHADOW_NIGHTS, J(nights));
      return S.shadowLine({ ORDER_HOME: home, SALT_QUEUE: kv }, new Date(at));
    };
    const week = Array.from({ length: 7 }, (_, i) => n(new Date(Date.parse("2026-12-23T00:00:00Z") - i * 86400000).toISOString().slice(0, 10)));
    const [three, seven, differs, failed, none, stale, outside] = [await lineOf(week.slice(0, 3)), await lineOf(week), await lineOf([n("2026-12-23", false, { differs: "the read pools (13 of 214)" })]),
      await lineOf([n("2026-12-23", false, { ok: false, error: "the Counter did not answer its dump" })]), await lineOf(null), await lineOf(week.slice(1)), await lineOf(week, "site")];
    ok(three && three.ring === false && three.line === "the shadow copy of last night: 8 tables, 6,820 rows and 214 reads, all equal; equal night 3 of 7",
      "M5e an equal night is one quiet line, the run counted: " + J(three));
    ok(seven && seven.ring === false && /7 equal nights in a row, the flip's first two gates hold$/.test(seven.line), "M5e the seventh says the gates hold: " + J(seven));
    ok(differs && differs.ring === true && differs.line === "the shadow copy of last night differs at the read pools (13 of 214); the run of equal nights starts again"
      && failed && failed.ring === true && /failed last night: the Counter did not answer its dump$/.test(failed.line),
      "M5e a difference or a failure rings, and says which: " + J([differs, failed]));
    ok(none && none.ring === true && /did not run last night$/.test(none.line) && stale && stale.ring === true && /did not run last night; the last was the night to 22 Dec 2026$/.test(stale.line),
      "M5e a night that did not run rings, naming the last that did: " + J([none, stale]));
    ok(outside === null, "M5e outside the shadow the digest says nothing of it");
  }

  /* ---- F. THE WIRING: the night on the export's 19:20 UTC tick alone, the line at 09:00 ---- */
  {
    const desk = (await import("../src/worker.js")).default;
    const tick = async (env, cron, iso) => {
      const waits = [], realL = console.log, realE = console.error, logs = [], realF = globalThis.fetch;
      console.log = (...x) => logs.push(x.join(" ")); console.error = () => {};
      globalThis.fetch = async () => new Response("", { status: 201 });
      try { await desk.scheduled({ cron, scheduledTime: Date.parse(iso) }, env, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits); }
      finally { console.log = realL; console.error = realE; globalThis.fetch = realF; }
      return logs;
    };
    const site = siteOf(), d = deskOf(), road = roadTo(site);
    d.env.STMT_SITE = road;
    const at19 = await tick(d.env, "20 * * * *", "2026-12-22T19:20:00Z");
    const after19 = road.calls.length;
    const at18 = await tick(d.env, "20 * * * *", "2026-12-22T18:20:00Z");
    ok(at19.some((l) => /^orders shadow: \{.*"equal":true/.test(l)) && after19 === 2 && !at18.some((l) => /^orders shadow/.test(l)) && road.calls.length === after19,
      "M5f the export's tick at 19:20 UTC runs the night after the hour's export, and at 18:20 it does not: " + J({ at19: at19.filter((l) => /shadow/.test(l)).map((l) => l.slice(0, 80)), calls: road.calls.length }));
    const db = new DatabaseSync(":memory:"), dir = new URL("../migrations/", import.meta.url);
    for (const f of readdirSync(dir).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(new URL(f, dir), "utf8"));
    const d1 = { prepare(sql) { const st = db.prepare(sql), bind = (a) => ({ all: () => ({ results: st.all(...a), success: true }), first: () => st.get(...a) ?? null, run: () => ({}) });
      return { ...bind([]), bind: (...a) => bind(a) }; } };
    const morning = Object.assign({}, d.env, { SALT_LEDGER: d1, BOOK: undefined });
    const at09 = await tick(morning, "0 1 * * *", "2026-12-23T01:00:00Z");
    const quiet9 = at09.find((l) => /^orders shadow digest: /.test(l));
    await morning.SALT_QUEUE.put(S.SHADOW_NIGHTS, J([{ night: "2026-12-23", equal: false, ok: true, tables: 8, rows: 12, reads: 13, accounts: 3, differs: "the read orders (1 of 13)" }]));
    const loud = await tick(morning, "0 1 * * *", "2026-12-23T01:00:00Z");
    ok(quiet9 === "orders shadow digest: the shadow copy of last night: 8 tables, 12 rows and 13 reads, all equal; equal night 1 of 7" && at09.includes("morning nudge: nothing worth saying")
      && loud.includes("orders shadow digest: the shadow copy of last night differs at the read orders (1 of 13); the run of equal nights starts again") && loud.includes("morning nudge: sending"),
      "M5f the 09:00 digest says the night in one line, quiet when it was equal and a banner when it was not: " + J({ quiet: at09.filter((l) => /shadow|nudge/.test(l)), loud: loud.filter((l) => /shadow|nudge/.test(l)) }));
  }

  /* ---- G. THE FILES: both Workers ship ORDER_HOME as "shadow" ---- */
  {
    const desk = jsonc(readFileSync(join(REPO, "wrangler.jsonc"), "utf8")), site = jsonc(readFileSync(join(REPO, "wrangler.stmt.jsonc"), "utf8"));
    ok(desk.vars && desk.vars.ORDER_HOME === "shadow" && site.vars && site.vars.ORDER_HOME === "shadow",
      "M5g both Workers ship ORDER_HOME as \"shadow\": the Counter's own object serves, the Desk copies it each night: " + J([desk.vars && desk.vars.ORDER_HOME, site.vars && site.vars.ORDER_HOME]));
    ok((desk.triggers && desk.triggers.crons || []).includes("20 * * * *") && S.SHADOW_HOUR_UTC === 19, "M5g the night rides the order export's hourly cron, at 19:20 UTC (03:20 in Kuala Lumpur)");
    const src = readFileSync(join(REPO, "src", "shadow.js"), "utf8"), urls = [...src.matchAll(/["'`](https:\/\/[^"'`]*)["'`]/g)].map((m) => m[1]);
    const allowed = ["https://book/orders/restore", "https://book/orders/hash", "https://book/orders/parity", "https://book/orders/dump", "https://stmt/desk/orders/"];
    ok(urls.length >= 5 && urls.every((u) => allowed.includes(u)) && !/env\.BOOK\b/.test(src.slice(src.indexOf("export function shadowRun"))),
      "M5g the night reaches the Book at its four order routes alone, never a ledger route, and the digest's line reads only KV: " + J(urls.filter((u) => !allowed.includes(u))));
  }
}
