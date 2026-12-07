/* test/kv-road-retired.mjs: M1b (07 Dec 2026, his word "Retire it then"). THE COUNTER'S KV ORDER ROAD STAYS RETIRED.
 *
 * The order book (stmt/orderbook.js) is the one store. The way between the roads is gone: no move-in from KV, no minute's freeze, no
 * write behind to KV, no alarm, no hourly check and no compare; a database made before loses its empty `behind` table as the object is
 * made, and keeps every other row. Each check drives the real object (test/orderbook-harness.mjs) or the real Worker, and each is
 * proved red by its own mutation of a production file (test/kv-road-retired.mutations.json, run with tools/section.mjs). Every id,
 * code and word here is invented. */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const J = JSON.stringify;
const REPO = fileURLToPath(new URL("..", import.meta.url));
const U = "kq7w-z3xa", U2 = "mv8r-t2yb", AT = "2026-11-09T16:00:00.000Z";
const rid = (s) => (s + "x".repeat(32)).slice(0, 32);
const PLACE = { product: "salt", qty: 1, mode: "collect", unit: 120, total: 120, week: "" };

class KV {
  constructor() { this.m = new Map(); this.calls = 0; }
  async get(k, t) { this.calls++; if (!this.m.has(k)) return null; const r = this.m.get(k); return t === "json" ? JSON.parse(r) : r; }
  async put(k, v) { this.calls++; this.m.set(k, v); }
  async delete(k) { this.calls++; this.m.delete(k); }
  async list({ prefix = "" } = {}) { this.calls++; return { keys: [...this.m.keys()].filter((k) => k.startsWith(prefix)).sort().map((name) => ({ name })), list_complete: true }; }
}
/* a KV that throws on any use, and says what was asked of it */
const throwing = (asked) => new Proxy({}, { get: (t, k) => (...a) => { asked.push([String(k), a[0]]); throw new Error("KV touched: " + String(k)); } });
/* a key, or a listing's prefix, of the order road: an order, a claim, a thread, a request id, a chase, a shared mark or the road's own */
const ORDER_ROAD = /^(order:|aclaim:|thr:|rid:|chased:|last-|orderbook:)/;
const keyOf = (a) => (a && typeof a === "object" ? String(a.prefix || "") : String(a || ""));

export async function run({ ok }) {
  const H = await import("./orderbook-harness.mjs");
  const { OrderBook } = await import("../stmt/orderbook.js");
  const O = await import("../stmt/orders.js");
  const SW = (await import("../stmt/worker.js")).default;
  const { orderDumpFault } = await import("../src/backup.js");
  const quiet = console.log;
  console.log = (...x) => { if (!/^orderbook: /.test(x.join(" "))) quiet(...x); };   /* the ring's own lines, which a KV that throws provokes */
  try {
    const post = async (book, op, body) => {
      const r = await book.fetch(new Request("https://orderbook/" + op, { method: "POST", body: J(body || {}) }));
      return r.json();
    };

    /* 2 AND 3. THE OBJECT, ITS KV THROWING ON ANY USE, ANSWERS EVERY ONE OF ITS 31 OPS, SETS NO ALARM, AND HAS NO alarm() */
    const asked = [], h = H.orderBook({ STMT: throwing(asked), ORDER_STORE: "object" }), st = h.state;
    const made = H.liveSeam(h.book);
    const answers = {}, alarms = [];
    const gen = J(["kv-road-retired", "2026-12-07T00:00:00.000Z", "iv0"]);
    const IMP = { id: "20261110000000-i701", u: U, status: "done", product: "salt", qty: 2, total: 190, delivery: 15, mode: "deliver", forFriend: false, credit: 0,
      movedOn: "2026-11-11", at: AT, imported: true, rid: "s701", ledgerKey: "QZ7-XEN|2026-11-10|205", rateAsk: AT, payments: [], msgs: [], claimed: 0,
      history: [{ at: AT, status: "done", by: "import" }], paid: 205, moved: 2, queued: { ack: AT, paid: 205, moved: 2 } };
    const ask = async (op, body) => {
      let out;
      try {
        if (op === "live") {
          const r = await h.book.fetch(new Request("https://orderbook/live?as=owner", { headers: { Upgrade: "websocket" } }));
          out = { http: r.status, ok: r.status === 200 && r.headers.get("x-upgraded") === "1" };
        } else {
          const r = await h.book.fetch(new Request("https://orderbook/" + op, { method: "POST", body: op === "dump" ? undefined : J(body || {}) }));
          out = Object.assign({ http: r.status }, await r.json());
        }
      } catch (e) { out = { threw: String((e && e.message) || e) }; }
      if (!answers[op]) answers[op] = [];
      answers[op].push(out);
      alarms.push([op, st.alarmAt()]);
      return out;
    };
    try {
      await ask("live");
      await ask("dump");
      await ask("unlive", { u: U });
      await ask("fixture-account", { u: "0000-0000", generation: gen, actor: "read", seed: { claims: [], sales: [], orders: [] } });
      await ask("fixture-thread", { u: "0000-0000", generation: gen, actor: "read", seed: null });
      await ask("fixture-reset", { u: "0000-0000" });
      const o1 = (await ask("place", { u: U, body: PLACE, rid: rid("p1"), digest: "" })).order || {};
      const o2 = (await ask("place", { u: U, body: Object.assign({}, PLACE, { qty: 2, total: 230, unit: 115 }), rid: rid("p2"), digest: "" })).order || {};
      await ask("orders", { u: U });
      await ask("mine", { u: U });
      await ask("claims", { u: U });
      await ask("thread", { u: U });
      await ask("pools", {});
      await ask("last", {});
      await ask("otell", { k: "approve" });
      await ask("replacement", { u: U, id: o2.id, rid: rid("r1") });
      await ask("replace", { u: U, id: o2.id, body: Object.assign({}, PLACE, { qty: 1, total: 120, unit: 120, place: "", forFriend: false, digest: "", rid: rid("r1") }), rid: rid("r1"), digest: "" });
      await ask("desk", { u: U, id: o1.id, body: { status: "acknowledged" } });
      await ask("customer", { u: U, id: o1.id, action: "method", body: { method: "cod" }, rid: rid("m1") });
      await ask("deskseen", { u: U, id: o1.id, rid: rid("d1") });
      const cl = (await ask("aclaim", { u: U, body: { amount: 10, method: "tngbiz", account: "tngbiz" }, rid: rid("a1") })).order || {};
      await ask("adesk", { u: U, id: cl.id, body: { verdict: { kind: "received", amount: 10 } } });
      await ask("tsay", { u: U, body: { text: "Open on Sunday?" }, rid: rid("t1") });
      await ask("tdesk", { u: U, body: { message: "Yes, from nine." }, rid: rid("t2") });
      const pool = (await ask("popen", { body: { product: "salt", q: 1, target: 3 } })).order || {};
      await ask("pjoin", { u: U2, pool: pool.id, body: { q: 1, total: 120, unit: 120 }, rid: rid("j1"), digest: "" });
      await ask("pclose", { pool: pool.id, body: {} });
      await ask("chase", { u: U, hour: 495000 });
      await ask("rateask", { u: U, id: o1.id });
      await ask("import", { orders: [IMP] });
      await ask("unimport", { ids: [IMP.id] });
      await ask("drop", { u: U2 });
      await Promise.all([...(h.book.rings || [])]);
    } finally { made.restore(); }
    const OPS = ["live", "dump", "unlive", "fixture-account", "fixture-thread", "fixture-reset", "place", "orders", "mine", "claims", "thread", "pools", "last", "otell",
      "replacement", "replace", "desk", "customer", "deskseen", "aclaim", "adesk", "tsay", "tdesk", "popen", "pjoin", "pclose", "chase", "rateask", "import", "unimport", "drop"];
    const all = Object.entries(answers).flatMap(([op, list]) => list.map((x) => [op, x]));
    const unanswered = all.filter(([op, x]) => x.threw || x.http !== 200 || typeof x.ok !== "boolean" || x.error === "not found").map(([op, x]) => op + ": " + (x.threw || x.error || x.http));
    /* the writes landed, so the roads a write takes were all run, not refused at the door */
    const wrote = ["place", "replace", "desk", "customer", "aclaim", "adesk", "tsay", "tdesk", "popen", "pjoin", "pclose", "drop"].filter((op) => !(answers[op] || []).every((x) => x.ok === true));
    const imported = ((answers.import || [])[0] || {}).results, unimported = ((answers.unimport || [])[0] || {}).results;
    const road = asked.filter(([, a]) => ORDER_ROAD.test(keyOf(a)) || keyOf(a) !== "opush:");
    ok(OPS.length === 31 && J(Object.keys(answers).sort()) === J([...OPS].sort()) && !unanswered.length && !wrote.length
      && J(imported) === J([{ id: IMP.id, ok: true }]) && J(unimported) === J([{ id: IMP.id, ok: true }]) && (answers.chase || [])[0].fresh === true,
      "M1b 2: the object, its KV throwing on any use, answers each of its 31 ops, every write among them landing: " + J({ unanswered, wrote, imported, unimported, asked: asked.length }));
    ok(!road.length && asked.every(([m]) => m === "list"),
      "M1b 2: and the only KV it reaches is the ring's list of Salt Admin's own subscriptions, never an order, claim, thread, request id, chase or mark key: " + J(road.slice(0, 5)));
    const armed = alarms.filter(([, t]) => t != null);
    ok(!armed.length && alarms.length === all.length && typeof OrderBook.prototype.alarm === "undefined" && !("alarm" in h.book),
      "M1b 3: after every op, every write included, no alarm is set, and the class has no alarm() for one to call: " + J({ armed: armed.slice(0, 3), alarm: typeof OrderBook.prototype.alarm }));

    /* 4. A NEW OBJECT ON AN EMPTY DATABASE TAKES A PLACEMENT AT ONCE: no freeze, no move-in mark wanted */
    const s4 = H.objectState(), b4 = new OrderBook(s4, { ORDER_STORE: "object" });
    const p4 = await post(b4, "place", { u: U, body: PLACE, rid: rid("p4"), digest: "" });
    await Promise.all([...(b4.rings || [])]);
    const n4 = s4.db.prepare("SELECT COUNT(*) AS n FROM ord").get().n, m4 = s4.db.prepare("SELECT k FROM meta WHERE k GLOB 'movein:*'").all().map((r) => r.k);
    ok(p4.ok === true && !!p4.order && n4 === 1 && !m4.length && s4.alarmAt() == null,
      "M1b 4: a new object on an empty database takes a placement at once, writing no move-in mark and setting no alarm: " + J({ ok: p4.ok, error: p4.error, n4, m4 }));

    /* 5. A DATABASE OF THE OLD SHAPE: `behind` with rows, the three move-in marks, an order, its events and a mark */
    const s5 = H.objectState(), db5 = s5.db;
    new OrderBook(s5, {});
    db5.exec("CREATE TABLE IF NOT EXISTS behind (u TEXT NOT NULL, oid TEXT NOT NULL, PRIMARY KEY (u, oid))");
    const id5 = "20261004010101-ab12", o5 = { id: id5, u: U, at: AT, status: "placed", product: "salt", qty: 1, unit: 120, total: 120, mode: "collect", paid: 0, moved: 0,
      payments: [], msgs: [], history: [{ at: AT, status: "placed", by: "customer" }] };
    db5.prepare("INSERT INTO ev (eid, u, oid, kind, at, body) VALUES (?, ?, ?, ?, ?, ?)").run("copy:1:start:" + U + ":" + id5, U, id5, "copy", AT, J({ kind: "copy", at: AT, order: o5 }));
    db5.prepare("INSERT INTO ev (eid, u, oid, kind, at, body) VALUES (?, ?, ?, 'rid', ?, ?)").run("c:" + U + ":place:" + rid("o5"), U, id5, AT, J({ kind: "rid", at: AT }));
    db5.prepare("INSERT INTO ord (u, oid, at, doc) VALUES (?, ?, ?, ?)").run(U, id5, AT, J(o5));
    for (const [k, v] of [["movein:1", "1759626000000"], ["movein:done", "1"], ["movein:at", "2026-10-04T01:01:01.000Z"], ["last-placed", AT]])
      db5.prepare("INSERT INTO meta (k, v) VALUES (?, ?)").run(k, v);
    db5.prepare("INSERT INTO behind (u, oid) VALUES (?, ?)").run(U, id5);
    db5.prepare("INSERT INTO behind (u, oid) VALUES (?, ?)").run(U2, "20261004020202-cd34");
    /* every table and index but behind's, and each table's rows, read by the test */
    const shape = (db, keepBehind) => J(db.prepare("SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name").all()
      .filter((r) => keepBehind || r.tbl_name !== "behind")
      .map((r) => [r.type, r.name, r.sql, r.type === "table" ? db.prepare("SELECT * FROM \"" + r.name + "\"").all() : null]));
    const before5 = shape(db5, false), had = db5.prepare("SELECT COUNT(*) AS n FROM behind").get().n;
    new OrderBook(s5, {});
    const gone = !db5.prepare("SELECT name FROM sqlite_master WHERE tbl_name = 'behind'").all().length, after5 = shape(db5, true);
    new OrderBook(s5, {});
    const again5 = shape(db5, true);
    ok(had === 2 && gone && after5 === before5 && again5 === after5,
      "M1b 5: on a database of the old shape the object's constructor leaves no behind, changes no other row, the move-in marks kept, and a second construction changes nothing: "
      + J({ had, gone, same: after5 === before5, again: again5 === after5 }));

    /* 6. THE DUMP LISTS THE EIGHT TABLES, SAYS frozen: false, AND THE DESK'S OWN CHECK PASSES IT */
    const h6 = H.orderBook({ ORDER_STORE: "object" });
    const d6 = await (await h6.ns.get().fetch("https://orderbook/dump", { method: "POST" })).json();
    const t6 = (d6.tables || []).map((t) => t.name);
    ok(d6.ok === true && J(t6) === J(["acl", "ev", "fixture_account", "fixture_thread", "meta", "ord", "pool", "thr"]) && d6.frozen === false && orderDumpFault(d6, new Date()) === null,
      "M1b 6: the dump lists the eight tables, no behind, says frozen: false, and the Desk's orderDumpFault passes it: " + J({ tables: t6, frozen: d6.frozen, fault: orderDumpFault(d6, new Date()) }));

    /* 9. NO CHECK AND NO COMPARE: the ops are unknown to the object, the route to the Worker, and the hour asks the book for neither */
    const h9 = H.orderBook({ STMT: new KV(), ORDER_STORE: "object" });
    const c9 = await post(h9.book, "check", {}), k9 = await post(h9.book, "compare", {});
    ok(c9.ok === false && c9.status === 404 && c9.error === "not found" && J(k9) === J(c9),
      "M1b 9: the ops check and compare answer as any op the object does not know, 404: " + J([c9, k9]));
    const kv9 = new KV(), env9 = { STMT: kv9, STMT_DESK_KEY: "desk-key", ORDERBOOK: h9.ns, ORDER_STORE: "object" };
    const desk9 = async (path) => { const r = await SW.fetch(new Request("https://k7m3p2.example" + path, { headers: { "X-Stmt-Desk": "desk-key" } }), env9, {}); return [r.status, await r.text()]; };
    const sc = await desk9("/desk/orders/store-check"), unknown = await desk9("/desk/orders/qx-no-such-road");
    ok(sc[0] === 404 && J(sc) === J(unknown), "M1b 9: GET /desk/orders/store-check, keyed, answers as any desk path the Worker does not know: " + J({ storeCheck: sc, unknown }));
    const opsAsked = [], ns9 = { idFromName: (n) => h9.ns.idFromName(n), get: (id) => ({ fetch: (url, init) => { opsAsked.push(new URL(String(url && url.url ? url.url : url)).pathname.slice(1)); return h9.ns.get(id).fetch(url, init); } }) };
    const tickEnv = { STMT: kv9, ORDERBOOK: ns9, ORDER_STORE: "object+kv" };
    const waits = [];
    await SW.scheduled({ scheduledTime: Date.parse("2026-12-08T02:05:00Z") }, tickEnv, { waitUntil: (p) => waits.push(p) });
    await Promise.all(waits);
    ok(opsAsked.length > 0 && !opsAsked.includes("check") && !opsAsked.includes("compare"),
      "M1b 9: the hour's tick asks the book for its orders and asks no check, even with the old week-of-reading-both value set: " + J(opsAsked));

    /* 10. AN ORDER MOVED IN BEFORE M1b: a `copy` event first, a move-in `rid` event beside it, then moves; it is still the fold of its events */
    const h10 = H.orderBook({ STMT: new KV(), ORDER_STORE: "object" }), db10 = h10.db;
    const id10 = "20261005010101-cp01", o10 = { id: id10, u: U, at: AT, status: "placed", product: "salt", qty: 1, unit: 120, total: 120, mode: "collect", week: "", place: "",
      forFriend: false, paid: 0, payments: [], claimed: 0, moved: 0, history: [{ at: AT, status: "placed", by: "customer" }], msgs: [] };
    /* written as the move-in wrote them, row by row, so nothing here leans on the code under test */
    db10.prepare("INSERT INTO ev (eid, u, oid, kind, at, body) VALUES (?, ?, ?, ?, ?, ?)").run("copy:1:start:" + U + ":" + id10, U, id10, "copy", AT, J({ kind: "copy", at: AT, order: o10 }));
    db10.prepare("INSERT INTO ev (eid, u, oid, kind, at, body) VALUES (?, ?, ?, 'rid', ?, ?)").run("c:" + U + ":place:" + rid("o10"), U, id10, AT, J({ kind: "rid", at: AT }));
    db10.prepare("INSERT INTO ord (u, oid, at, doc) VALUES (?, ?, ?, ?)").run(U, id10, AT, J(o10));
    const m10 = [await post(h10.book, "desk", { u: U, id: id10, body: { status: "acknowledged" } }),
      await post(h10.book, "customer", { u: U, id: id10, action: "say", body: { text: "Ready on Friday?" }, rid: rid("s10") }),
      await post(h10.book, "desk", { u: U, id: id10, body: { handover: { units: 1 } } })];
    await Promise.all([...(h10.book.rings || [])]);
    const fold10 = () => {
      try {
        let o = null;
        for (const r of db10.prepare("SELECT body FROM ev WHERE u = ? AND oid = ? ORDER BY seq").all(U, id10)) o = O.applyEvent(o, JSON.parse(r.body)).order;
        return J(o);
      } catch (e) { return "the fold threw: " + e.message; }
    };
    const doc10 = db10.prepare("SELECT doc FROM ord WHERE u = ? AND oid = ?").get(U, id10).doc, f10 = fold10();
    const read10 = ((await post(h10.book, "mine", { u: U })).orders || []).find((o) => o.id === id10);
    const kinds10 = db10.prepare("SELECT kind FROM ev WHERE oid = ? ORDER BY seq").all(id10).map((r) => r.kind).join();
    ok(m10.every((x) => x.ok === true) && JSON.parse(doc10).moved === 1 && kinds10 === "copy,rid,status,say,handover" && f10 === doc10 && J(read10) === doc10,
      "M1b 10: an order whose first event is a copy, with a move-in rid event beside it, still equals the fold of its events after moves, and reads as it: "
      + J({ moves: m10.map((x) => x.ok || x.error), kinds: kinds10, fold: f10 === doc10 ? "equal" : f10.slice(0, 160) }));

    /* 11. IT STAYS RETIRED, IN TEXT: the tool is gone, and nothing the Worker, the Desk or the laptop runs names the way back */
    const WORDS = ["ORDER_MOVE_IN", "orderbook:road", "orderbook:check"];
    const files = [];
    const walk = (dir) => { for (const n of readdirSync(dir)) { const p = join(dir, n); if (n === "node_modules" || n.startsWith(".")) continue; if (statSync(p).isDirectory()) walk(p); else files.push(p); } };
    for (const d of ["stmt", "src", "tools"]) walk(join(REPO, d));
    for (const n of readdirSync(REPO)) if (/^wrangler.*\.jsonc$/.test(n)) files.push(join(REPO, n));
    const named = [];
    for (const f of files) { const text = readFileSync(f, "utf8"); for (const w of WORDS) if (text.includes(w)) named.push(f.slice(REPO.length) + ": " + w); }
    const alarmed = readFileSync(join(REPO, "stmt", "orderbook.js"), "utf8").includes("setAlarm");
    ok(!existsSync(join(REPO, "tools", "orders-kv.mjs")) && files.length > 50 && !named.length && !alarmed,
      "M1b 11: tools/orders-kv.mjs is gone, nothing under stmt/, src/, tools/ or a wrangler config names " + WORDS.join(", ") + ", and stmt/orderbook.js sets no alarm: "
      + J({ files: files.length, named, alarmed }));
  } finally { console.log = quiet; }
}
