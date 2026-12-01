/* test/orderbook-dump.mjs: M1 (02 Dec 2026). THE ORDER BOOK'S DUMP, AND THE COUNTER'S KEYED RELAY FOR IT (stmt/orderbook.js dumpAnswer,
 * stmt/orders.js orderDump, stmt/worker.js POST /desk/orders/dump).
 *
 * The object is the real one over node:sqlite (test/orderbook-harness.mjs) and the Worker the real one, over a KV fake that counts every
 * call. Each check is read off the database by the test's own queries, never off what the dump computed. Every check was proved red by its
 * own mutation (test/orderbook-dump.mutations.json, run with tools/section.mjs). Every id, code, place and word here is invented. */
import { readFileSync, readdirSync } from "node:fs";

class KV {
  constructor() { this.m = new Map(); this.calls = 0; }
  async get(k, t) { this.calls++; if (!this.m.has(k)) return null; const r = this.m.get(k); return t === "json" ? JSON.parse(r) : r; }
  async put(k, v) { this.calls++; this.m.set(k, v); }
  async delete(k) { this.calls++; this.m.delete(k); }
  async list({ prefix = "" } = {}) { this.calls++; return { keys: [...this.m.keys()].filter((k) => k.startsWith(prefix)).sort().map((name) => ({ name })), list_complete: true }; }
}

export async function run({ ok }) {
  const H = await import("./orderbook-harness.mjs");
  const SW = (await import("../stmt/worker.js")).default;
  const J = JSON.stringify;
  const U1 = "q1w2-e3r4", U2 = "t5y6-u7i8", A = "20261201010101-ab12", B = "20261201020202-cd34", C = "20261201030303-ef56";
  const SPOT = { lat: 9.87654, lng: 123.45678 }, LINE = "the zebra quartet hums at dusk", CODE = "QZ9-XWV";

  /* every kind of row; the order rows written out of key order, so the order rowid gives is not the key's */
  const plant = (db) => {
    const ev = (eid, u, oid, kind, at, body) => db.prepare("INSERT INTO ev (eid, u, oid, kind, at, body) VALUES (?, ?, ?, ?, ?, ?)").run(eid, u, oid, kind, at, J(body));
    const doc = (t, u, oid, at, d) => db.prepare("INSERT INTO " + t + " (u, oid, at, doc) VALUES (?, ?, ?, ?)").run(u, oid, at, J(d));
    ev("c:" + U2 + ":place:r1", U2, B, "place", "2026-12-01T02:02:02.000Z", { kind: "place", note: CODE });
    ev("c:" + U1 + ":place:r2", U1, A, "place", "2026-12-01T01:01:01.000Z", { kind: "place" });
    ev("s:x1", U1, A, "point", "2026-12-01T04:00:00.000Z", { kind: "point", pointAt: SPOT });
    ev("c:" + U1 + ":thread:r3", U1, "thread", "say", "2026-12-01T05:00:00.000Z", { kind: "say", text: LINE });
    doc("ord", U2, B, "2026-12-01T02:02:02.000Z", { id: B, u: U2, status: "pending", product: "salt", qty: 2 });
    doc("ord", U1, A, "2026-12-01T04:00:00.000Z", { id: A, u: U1, status: "ready", product: "salt", qty: 1, pointAt: SPOT, code: CODE });
    doc("thr", U1, "thread", "2026-12-01T05:00:00.000Z", { id: "thread", u: U1, msgs: [{ t: LINE }] });
    db.prepare("INSERT INTO meta (k, v) VALUES (?, ?)").run("last-placed", "2026-12-01T02:02:02.000Z|" + B);
  };
  /* the database as it stands, every table sqlite_master lists (sqlite_sequence included), read by the test */
  const snapshot = (db) => J(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all()
    .map((t) => [t.name, db.prepare("SELECT * FROM \"" + t.name + "\"").all()]));
  const dumpOf = async (h) => (await h.ns.get().fetch("https://orderbook/dump", { method: "POST" })).json();
  const asObjects = (t) => t.rows.map((r) => Object.fromEntries(t.cols.map((c, i) => [c, r[i]])));
  const sorted = (rows) => rows.map((r) => J(r)).sort();
  /* one moment: every event's order is in a table, and every order has its events */
  const whole = (d) => {
    const rows = (n) => { const t = d.tables.find((x) => x.name === n); return t ? asObjects(t) : []; };
    const owners = new Set(["ord", "acl", "thr", "pool"].flatMap((n) => rows(n).map((r) => r.u + "|" + r.oid)));
    const evs = new Set(rows("ev").map((r) => r.u + "|" + r.oid));
    return rows("ev").every((r) => owners.has(r.u + "|" + r.oid)) && rows("ord").every((r) => evs.has(r.u + "|" + r.oid));
  };

  /* A. EVERY TABLE THE OBJECT HOLDS, AS IT HOLDS IT */
  const kv = new KV(), h = H.orderBook({ STMT: kv, ORDER_STORE: "object", ORDER_MOVE_IN: "1" });
  plant(h.db);
  h.db.exec("CREATE TABLE later_x (k TEXT PRIMARY KEY, v TEXT)");
  h.db.prepare("INSERT INTO later_x (k, v) VALUES (?, ?)").run("k1", "it's a \"quoted\" line\nand a second, café; --");
  h.db.exec("CREATE INDEX ix_later_v ON later_x (v)");
  h.db.exec("CREATE TABLE _cf_KV (key TEXT PRIMARY KEY, value BLOB)");
  h.db.prepare("INSERT INTO _cf_KV (key, value) VALUES (?, ?)").run("platform", "x");
  const d = await dumpOf(h);
  const listed = h.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all().map((r) => r.name)
    .filter((n) => !n.startsWith("sqlite_") && !n.startsWith("_cf_"));
  ok(d.ok === true && d.v === 1 && d.kind === "orderbook-dump" && J(d.tables.map((t) => t.name)) === J(listed) && listed.includes("later_x") && listed.includes("ev"),
    "the dump holds every table sqlite_master lists, a table made after the object was built included, in name order: " + J(d.ok ? d.tables.map((t) => t.name) : d));
  ok(!d.tables.some((t) => t.name.startsWith("sqlite_") || t.name.startsWith("_cf_")),
    "and leaves out SQLite's own tables and the platform's _cf_ table, which the platform refuses to any SQL: " + J(d.tables.map((t) => t.name)));
  ok(listed.every((n) => { const t = d.tables.find((x) => x.name === n); return t && J(sorted(asObjects(t))) === J(sorted(h.db.prepare("SELECT * FROM \"" + n + "\"").all())); }),
    "each table's rows are every row the database holds, value for value, the quoted, two-line, accented one included");
  ok(listed.every((n) => { const t = d.tables.find((x) => x.name === n); return t && t.sql === h.db.prepare("SELECT sql FROM sqlite_master WHERE name = ?").get(n).sql; }),
    "each table carries its own CREATE TABLE, as sqlite_master holds it, so a restore makes the same table");
  const ord = d.tables.find((t) => t.name === "ord"), firstByRowid = h.db.prepare("SELECT u FROM ord ORDER BY rowid").all()[0].u;
  ok(ord && J(asObjects(ord).map((r) => r.u)) === J([U1, U2]) && firstByRowid === U2,
    "rows come in primary-key order, not the order they were written: " + J({ dump: ord && asObjects(ord).map((r) => r.u), rowidFirst: firstByRowid }));
  ok(J(d.schema) === J([{ type: "index", name: "ix_later_v", table: "later_x", sql: "CREATE INDEX ix_later_v ON later_x (v)" }]),
    "an index made later is carried, to be put back after the rows: " + J(d.schema));

  /* B. ONE MOMENT: A WRITE THAT IS WAITING WHILE THE DUMP READS LANDS WHOLLY BEFORE OR WHOLLY AFTER IT */
  const sqlo = h.state.storage.sql, realExec = sqlo.exec;
  let armed = true, landed = false;
  const write = () => {
    h.state.storage.transactionSync(() => {
      h.db.prepare("INSERT INTO ev (eid, u, oid, kind, at, body) VALUES (?, ?, ?, ?, ?, ?)").run("c:" + U2 + ":place:r9", U2, C, "place", "2026-12-01T06:00:00.000Z", J({ kind: "place" }));
      h.db.prepare("INSERT INTO ord (u, oid, at, doc) VALUES (?, ?, ?, ?)").run(U2, C, "2026-12-01T06:00:00.000Z", J({ id: C, u: U2, status: "pending" }));
    });
    landed = true;
  };
  sqlo.exec = function (q, ...b) { if (armed && /FROM "ev"/.test(q)) { armed = false; queueMicrotask(write); } return realExec.call(this, q, ...b); };
  let d1;
  try { d1 = await dumpOf(h); } finally { sqlo.exec = realExec; }
  const d2 = await dumpOf(h), has = (dd, n, oid) => asObjects(dd.tables.find((t) => t.name === n)).some((r) => r.oid === oid);
  ok(landed && d1.ok && whole(d1) && !has(d1, "ord", C) && !has(d1, "ev", C),
    "a move waiting while the dump reads lands after it, never between two tables: every event's order is in the dump and every order has its events: " + J({ landed, whole: d1.ok && whole(d1), ordC: d1.ok && has(d1, "ord", C), evC: d1.ok && has(d1, "ev", C) }));
  ok(d2.ok && whole(d2) && has(d2, "ord", C) && has(d2, "ev", C), "and the next dump holds that move whole: a write between two dumps shows in the second only");

  /* C. IT ONLY READS: NO MOVE-IN, NO ROAD CHECK, NO ALARM, NO MARK, EVEN ON A BOOK FROZEN MID MOVE-IN */
  const kvF = new KV();
  await kvF.put("order:" + U1 + ":" + A, J({ id: A, u: U1, status: "pending", at: "2026-12-01T01:01:01.000Z" }));
  const fz = H.orderBook({ STMT: kvF, ORDER_STORE: "object+kv", ORDER_MOVE_IN: "2" }, { movedIn: false });
  kvF.calls = 0;
  const fz0 = snapshot(fz.db), alarm0 = fz.state.alarmAt();
  const df = await dumpOf(fz);
  ok(df.ok === true && df.frozen === true && kvF.calls === 0 && fz.state.alarmAt() === alarm0 && alarm0 == null && snapshot(fz.db) === fz0,
    "a dump of a book not yet moved in says frozen and reads no KV, sets no alarm and changes no table, meta included: " + J({ ok: df.ok, frozen: df.frozen, kv: kvF.calls, alarm: fz.state.alarmAt() }));
  const quiet = console.log;
  console.log = (...x) => { if (!/^orderbook: /.test(x.join(" "))) quiet(...x); };
  try { await fz.ns.get().fetch("https://orderbook/orders", { method: "POST", body: "{}" }); } finally { console.log = quiet; }
  ok(kvF.calls > 0 && fz.state.alarmAt() != null && snapshot(fz.db) !== fz0,
    "(the control: any other request to that book starts its move-in, reading KV, setting the alarm and writing meta, so the three instruments see it)");
  const kvM = new KV(), mv = H.orderBook({ STMT: kvM, ORDER_STORE: "object+kv", ORDER_MOVE_IN: "1" });
  plant(mv.db);
  const mv0 = snapshot(mv.db), dm = await dumpOf(mv);
  const roadReads = kvM.calls, mv1 = snapshot(mv.db), mvAlarm = mv.state.alarmAt();
  await mv.ns.get().fetch("https://orderbook/orders", { method: "POST", body: "{}" });
  ok(dm.ok && dm.frozen === false && roadReads === 0 && kvM.calls > 0 && mv1 === mv0 && mvAlarm == null,
    "a moved-in book's dump says not frozen and makes no road check, where an ordinary read does: " + J({ dumpReads: roadReads, readReads: kvM.calls }));

  /* D. WHAT IT REFUSES TO CARRY */
  h.db.exec("CREATE TABLE later_bytes (k TEXT PRIMARY KEY, b BLOB)");
  h.db.prepare("INSERT INTO later_bytes (k, b) VALUES (?, ?)").run("k1", new Uint8Array([1, 2, 3]));
  const rb = await h.ns.get().fetch("https://orderbook/dump", { method: "POST" }), db0 = await rb.json();
  ok(rb.status === 500 && db0.ok === false && /later_bytes/.test(db0.error) && !("tables" in db0),
    "a table holding a value the dump cannot carry exactly (bytes) fails the whole dump, naming the table, rather than carry it as something else: " + J(db0));
  h.db.exec("DROP TABLE later_bytes");
  /* a whole number past 2^53: a REAL here, since the harness's SQLite will not hand over an INTEGER that large, where the platform's may round it */
  h.db.exec("CREATE TABLE later_big (k TEXT PRIMARY KEY, r REAL)");
  h.db.prepare("INSERT INTO later_big (k, r) VALUES (?, ?)").run("k1", 2 ** 60);
  const rg = await h.ns.get().fetch("https://orderbook/dump", { method: "POST" }), dg = await rg.json();
  ok(rg.status === 500 && dg.ok === false && /later_big/.test(dg.error) && !("tables" in dg),
    "a whole number past 2^53, which a JSON number may already have lost, fails the whole dump, naming the table: " + J(dg));
  h.db.exec("DROP TABLE later_big");

  /* E. THE RELAY: THE DESK'S KEY, ON THE DESK'S BINDING, POST, NEVER CACHED, THE OBJECT'S ANSWER HANDED ON */
  const env = { STMT: kv, STMT_DESK_KEY: "desk-key", ORDERBOOK: h.ns, ORDER_STORE: "object", ORDER_MOVE_IN: "1" };
  const logs = [], realLog = console.log;
  const call = async (host, { key = "desk-key", method = "POST", e = env } = {}) => {
    const headers = key ? { "X-Stmt-Desk": key } : {};
    const r = await SW.fetch(new Request("https://" + host + "/desk/orders/dump", { method, headers }), e);
    const text = await r.text();
    let body = null; try { body = JSON.parse(text); } catch (x) { body = null; }
    return { status: r.status, body, text, cache: r.headers.get("cache-control"), type: r.headers.get("content-type") };
  };
  console.log = (...x) => logs.push(x.join(" "));
  let good, noKey, wrongKey, unset, offHost, get, kvRoad, down;
  try {
    good = await call("stmt");
    noKey = await call("stmt", { key: "" });
    wrongKey = await call("stmt", { key: "not-the-key" });
    unset = await call("stmt", { e: Object.assign({}, env, { STMT_DESK_KEY: "" }) });
    offHost = await call("k7m3p2.example");
    get = await call("stmt", { method: "GET" });
    kvRoad = await call("stmt", { e: Object.assign({}, env, { ORDER_STORE: "kv" }) });
  } finally { console.log = realLog; }
  const goodLogs = logs.splice(0);
  const own = await dumpOf(h);
  ok(good.status === 200 && good.body && good.body.ok === true && J(good.body.tables) === J(own.tables) && J(good.body.schema) === J(own.schema) && /json/.test(good.type),
    "the Desk's keyed POST over its binding gets the object's dump as the object gave it: " + J({ status: good.status, tables: good.body && good.body.tables && good.body.tables.length }));
  ok(/no-store/.test(good.cache || ""), "and the answer is never cached: " + good.cache);
  ok(noKey.status === 401 && wrongKey.status === 401 && unset.status === 401 && ![noKey, wrongKey, unset].some((x) => x.text.includes(CODE) || x.text.includes("tables")),
    "no key, a wrong key, or no key set on the Counter is refused, and the refusal carries nothing of the book: " + J([noKey.status, wrongKey.status, unset.status]));
  ok(offHost.status === 403 && !offHost.text.includes(CODE) && !offHost.text.includes("tables"),
    "the right key on any host but the Desk's binding is refused, so a leaked key alone cannot take the dump from the internet: " + J({ status: offHost.status, body: offHost.body }));
  ok(get.status === 405 && kvRoad.status === 503 && !get.text.includes(CODE) && !kvRoad.text.includes(CODE),
    "a GET is refused, and on the KV road, with no order book, it answers 503: " + J([get.status, kvRoad.status]));
  ok(!goodLogs.some((l) => /desk dump/.test(l) || l.includes(CODE) || l.includes(LINE) || l.includes(String(SPOT.lat))),
    "and nothing is logged, a row or a count, for a dump handed on or a refusal: " + J(goodLogs.slice(0, 3)));
  const thrower = { idFromName: (n) => n, get: () => ({ fetch: async () => { throw new Error("the object fell over holding " + CODE); } }) };
  console.log = (...x) => logs.push(x.join(" "));
  try { down = await call("stmt", { e: Object.assign({}, env, { ORDERBOOK: thrower }) }); } finally { console.log = realLog; }
  const downLogs = logs.splice(0);
  ok(down.status === 503 && !down.text.includes(CODE) && downLogs.length === 1 && /^desk dump: the order book did not answer$/.test(downLogs[0]),
    "an object that does not answer is a 503, logged as one fixed line that carries nothing of what it threw: " + J({ status: down.status, logs: downLogs }));

  /* F. ONLY THE RELAY NAMES THE OP: no customer road, and no other road of the Desk's, can reach the dump */
  const dir = new URL("../stmt/", import.meta.url), names = {};
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".js"))) {
    const n = (readFileSync(new URL(f, dir), "utf8").match(/(["'`])dump\1|orderbook\/dump/g) || []).length;
    if (n) names[f] = n;
  }
  ok(J(names) === J({ "orderbook.js": 1, "orders.js": 1 }),
    "under stmt/ the op is named twice: where the object answers it and in the one helper the relay calls: " + J(names));
  const worker = readFileSync(new URL("../stmt/worker.js", import.meta.url), "utf8");
  ok((worker.match(/\borderDump\(/g) || []).length === 1 && /if \(p === "\/desk\/orders\/dump"\) \{[^]*?orderDump\(env\)/.test(worker),
    "and the Counter calls that helper once, from the keyed relay alone");
}
