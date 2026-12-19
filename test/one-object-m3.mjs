/* test/one-object-m3.mjs: ONE OBJECT M3 (19 Dec 2026, docs/plan-one-object.html). THE DESK'S BOOK HOLDS THE ORDERS, DORMANT.
 *
 * The Book (src/book.js) runs the order book's generated copy (src/ob/orderbook.js) on the book object alone, with the Desk's own ties; its
 * order routes, the Desk's dump, restore and hash of the order tables, the customers' sockets on live-site, and the Counter's one door,
 * OrdersDoor (src/door.js). Nothing calls any of it until M4. The second run of every order test through the door is tools/door-run.mjs
 * (CI's job door); this file holds what that run cannot see: the tables each object makes and when, what the door passes and refuses, the
 * dump with ledger rows beside it, the restore's one transaction, the hash, no alarm, live-site's sockets, and the ring and the nudge as the
 * Desk sends them. Every check is read off each object's own database or off what reached a recording stand-in, never off what the code
 * under test computed, and every check was proved red by its own mutation (test/one-object-m3.mutations.json). Every id, code and word here
 * is invented. */
import { readFileSync, writeFileSync, readdirSync, mkdtempSync, rmSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const quiet = async (f) => { const l = console.log; console.log = () => {}; try { return await f(); } finally { console.log = l; } };
const idOf = (name) => ({ name, equals: (o) => !!o && o.name === name, toString: () => name });
const asReq = (u, init) => (u instanceof Request && init === undefined ? u : new Request(u, init));
const post = (body) => ({ method: "POST", headers: { "content-type": "application/json" }, body: typeof body === "string" ? body : J(body) });
const KEY = "m3-desk-key-zq7x-0123456789abcdef";
const MAKER = "m3-maker-key-zq7x-0123456789abcdefghij";

export async function run({ ok }) {
  const H = await import("./orderbook-harness.mjs");
  const BK = await import("../src/book.js"), { OrdersDoor } = await import("../src/door.js");
  const OB = await import("../src/ob/orderbook.js"), BU = await import("../src/backup.js");
  const { Book, BOOK_NAME, PITR_NAME, LIVE_NAME, LIVE_SITE_NAME, BOOK_TABLES, BOOK_OTHER_NAMES } = BK;
  const ORDER = [...OB.ORDER_TABLES].sort();
  const tables = (st) => st.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT GLOB 'sqlite_*' ORDER BY name").all().map((r) => r.name);
  const count = (st, t) => st.db.prepare("SELECT COUNT(*) AS n FROM \"" + t + "\"").get().n;
  const states = [];

  /* A DESK: the Book's namespace over objects each on a database of its own, STMT_SITE recording what the ring sends, the Desk's own fetch
     where a check gives one; every request to live-site held until a check settles them */
  const deskOf = ({ deskFetch = null, maker = MAKER, site = true, siteAnswer = { ok: true, devices: 1, sent: 1, failed: 0 } } = {}) => {
    const objects = {}, st = {}, sent = [], pending = new Set();
    const env = {
      BOOK: {
        idFromName: (n) => idOf(String(n)),
        get: (id) => ({ fetch: (u, init) => { const p = obj(id.name).fetch(asReq(u, init)); pending.add(p); p.finally(() => pending.delete(p)).catch(() => {}); return p; } })
      },
      STMT_DESK_KEY: KEY,
      COUNTER_MAKER_KEY: maker
    };
    if (site) env.STMT_SITE = { fetch: async (u, init) => { const r = asReq(u, init); sent.push({ url: r.url, method: r.method, key: r.headers.get("X-Stmt-Desk"), body: await r.json() }); return Response.json(siteAnswer); } };
    const obj = (name) => {
      if (!objects[name]) {
        const s = H.objectState();
        s.id = idOf(name);
        if (deskFetch) s.exports = { default: { fetch: deskFetch } };
        st[name] = s; states.push(s);
        objects[name] = new Book(s, env);
      }
      return objects[name];
    };
    /* a throw is an answer too: a check reads it as one, never as a run that crashed */
    const ask = async (name, path, init) => { try { const r = await obj(name).fetch(new Request("https://book" + path, init)); return { status: r.status, body: await r.json().catch(() => null) }; } catch (e) { return { status: "threw", body: String(e.message) }; } };
    const door = async (path, init) => { try { const r = await OrdersDoor.fetch(new Request("https://orders" + path, init), env); return { status: r.status, body: r.headers.get("x-upgraded") ? "upgraded" : await r.json().catch(() => null) }; } catch (e) { return { status: "threw", body: String(e.message) }; } };
    const settle = async () => { while (pending.size) await Promise.allSettled([...pending]); };
    return { env, obj, st, sent, ask, door, settle };
  };
  /* order rows written straight into the tables the copy made, as an order book's own would stand; the values are invented */
  const plantOrders = (s, tag) => {
    s.db.prepare("INSERT INTO meta (k, v) VALUES (?, ?)").run("m3-" + tag, "v-" + tag);
    s.db.prepare("INSERT INTO ord (u, oid, at, doc) VALUES (?, ?, ?, ?)").run("q1w2-e3r4", "20261219010101-ab" + tag, "2026-12-19T01:01:01.000Z", J({ id: "20261219010101-ab" + tag, status: "pending", note: "zq-order-" + tag }));
    s.db.prepare("INSERT INTO ev (eid, u, oid, kind, at, body) VALUES (?, ?, ?, ?, ?, ?)").run("c:q1w2-e3r4:place:" + tag, "q1w2-e3r4", "20261219010101-ab" + tag, "place", "2026-12-19T01:01:01.000Z", J({ kind: "place" }));
  };
  /* ledger rows in the Book's own tables, beside the orders */
  const plantLedger = (s) => {
    s.db.prepare("INSERT INTO rows (coll, key, doc, h, booked_at) VALUES (?, ?, ?, ?, ?)").run("sales", "m3-s1", J({ note: "zq-ledger-row" }), "h1", "2026-12-19T00:00:00.000Z");
    s.db.prepare("INSERT INTO state (k, doc, h, booked_at) VALUES (?, ?, ?, ?)").run("PRICING", J({ note: "zq-ledger-state" }), "h2", "2026-12-19T00:00:00.000Z");
    s.db.prepare("INSERT INTO booked (draft_id, item, rids, day, at) VALUES (?, ?, ?, ?, ?)").run("m3-d1", "{}", "[]", "2026-12-19", "2026-12-19T00:00:00.000Z");
  };
  const ledgerOf = (s) => J(["rows", "state", "booked"].map((t) => s.db.prepare("SELECT * FROM \"" + t + "\"").all()));
  const seqOf = (s, n) => (s.db.prepare("SELECT seq FROM sqlite_sequence WHERE name = ?").get(n) || {}).seq ?? null;

  /* M3a. A NAME CLASH REFUSES TO START: the Book, given an order book whose tables take one of its names, throws before a table is made
     (a child process, its copy's ORDER_TABLES lengthened by a module hook; nothing in the repo is edited) */
  {
    const dir = mkdtempSync(join(tmpdir(), "m3-clash-"));
    try {
      const copy = pathToFileURL(join(REPO, "src", "ob", "orderbook.js")).href, book = pathToFileURL(join(REPO, "src", "book.js")).href;
      const tried = {};
      for (const extra of [null, "rows", "live_rev", "loads", "booked_draft"]) {
        const fake = join(dir, "fake-" + (extra || "none") + ".mjs"), main = join(dir, "main-" + (extra || "none") + ".mjs");
        writeFileSync(fake, "export * from " + J(copy) + ";\nimport { ORDER_TABLES as T } from " + J(copy) + ";\nexport const ORDER_TABLES = Object.freeze(" + (extra ? "[...T, " + J(extra) + "]" : "[...T]") + ");\n");
        writeFileSync(main, [
          "import { registerHooks } from \"node:module\";",
          "registerHooks({ resolve(s, c, next) { const r = next(s, c); return r.url === " + J(copy) + " && c.parentURL === " + J(book) + " ? { ...r, url: " + J(pathToFileURL(fake).href) + ", shortCircuit: true } : r; } });",
          "const { Book } = await import(" + J(book) + ");",
          "const { objectState } = await import(" + J(pathToFileURL(join(REPO, "test", "orderbook-harness.mjs")).href) + ");",
          "const s = objectState();",
          "let out;",
          "try { new Book(s, {}); out = { made: true }; } catch (e) { out = { threw: e.message }; }",
          "out.tables = s.db.prepare(\"SELECT name FROM sqlite_master WHERE type = 'table'\").all().length;",
          "console.log(JSON.stringify(out));"
        ].join("\n"));
        const r = spawnSync(process.execPath, [main], { encoding: "utf8", timeout: 30000 });
        try { tried[extra || "none"] = JSON.parse(String(r.stdout).trim().split("\n").pop()); } catch (e) { tried[extra || "none"] = { error: String(r.stderr).slice(0, 200) }; }
      }
      const refused = (n) => tried[n] && /an order table takes a name the Book holds: /.test(tried[n].threw || "") && tried[n].threw.endsWith(n) && tried[n].tables === 0;
      ok(tried.none && tried.none.made === true && refused("rows") && refused("live_rev") && refused("loads") && refused("booked_draft"),
        "One Object M3a: the Book refuses to start, before it makes a table, where an order table would take a name it holds (rows, loads, live_rev, its index booked_draft), and starts where none does: " + J(tried));
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }

  /* M3b. THE SIX TABLES ARE THE ONES schema() MAKES, THE OTHER NAMES EVERY OTHER NAME THE CLASS MAKES (the live object's live_rev made by a
     tell of the build), AND NO ORDER TABLE IS AMONG THEM */
  {
    const d = deskOf();
    d.obj(PITR_NAME);
    await d.ask(LIVE_NAME, "/rev", post({ id: "a1b2c3d4e5f60718" }));
    const names = (st) => st.db.prepare("SELECT name FROM sqlite_master WHERE type IN ('table', 'index') AND name NOT GLOB 'sqlite_*' ORDER BY name").all().map((r) => r.name);
    const others = [...new Set([...names(d.st[PITR_NAME]), ...names(d.st[LIVE_NAME])])].filter((n) => !BOOK_TABLES.includes(n)).sort();
    ok(J(tables(d.st[PITR_NAME])) === J([...BOOK_TABLES].sort()) && J(others) === J([...BOOK_OTHER_NAMES].sort())
      && !OB.ORDER_TABLES.some((t) => BOOK_TABLES.includes(t) || BOOK_OTHER_NAMES.includes(t)),
      "One Object M3b: BOOK_TABLES is what every object of the class makes, BOOK_OTHER_NAMES every other name it makes (an index, the live object's table), and no order table takes one of them: " + J({ tables: tables(d.st[PITR_NAME]), others }));
  }

  /* M3c. THE ORDER TABLES ARE THE BOOK OBJECT'S ALONE, MADE ON ITS FIRST ORDER REQUEST AND NOT BEFORE */
  {
    const d = deskOf(), bookOnly = J([...BOOK_TABLES].sort());
    d.obj(BOOK_NAME);
    const atStart = tables(d.st[BOOK_NAME]);
    const ping = await d.ask(BOOK_NAME, "/orders/ping", { method: "POST" });
    const afterPing = tables(d.st[BOOK_NAME]);
    const others = {};
    for (const n of [PITR_NAME, LIVE_NAME, LIVE_SITE_NAME, "m3-other"]) {
      const o = await d.ask(n, "/o/orders", post({})), dump = await d.ask(n, "/orders/dump", { method: "GET" }), hash = await d.ask(n, "/orders/hash", { method: "GET" });
      const ping2 = await d.ask(n, "/orders/ping", { method: "POST" });
      others[n] = { o: o.status, dump: dump.status, hash: hash.status, ping: ping2.status, orderTables: tables(d.st[n]).filter((t) => OB.ORDER_TABLES.includes(t)) };
    }
    const first = await d.ask(BOOK_NAME, "/o/orders", post({}));
    ok(J(atStart) === bookOnly && ping.status === 200 && ping.body && ping.body.ok === true && ping.body.from === BOOK_NAME && J(afterPing) === bookOnly,
      "One Object M3c: a book object started holds the Book's six tables and no order table, and the ping answers from it and makes none: " + J({ atStart, ping, afterPing }));
    ok(Object.values(others).every((x) => x.o === 404 && x.dump === 404 && x.hash === 404 && x.ping === 404 && !x.orderTables.length),
      "One Object M3c: no other object of the class answers an order route or makes an order table (the recovery test, the Desk's live object, live-site, any other name): " + J(others));
    ok(first.status === 200 && J(first.body) === J({ ok: true, orders: [] }) && J(tables(d.st[BOOK_NAME])) === J([...new Set([...BOOK_TABLES, ...ORDER])].sort()),
      "One Object M3c: the book object's first order request makes the eight order tables beside the Book's, by the copy's own statements: " + J({ first, tables: tables(d.st[BOOK_NAME]) }));
  }

  /* M3d. /o/ CARRIES THE ORDER BOOK'S OPERATIONS AND NOTHING ELSE: no dump, no socket, nothing but a POST */
  {
    const d = deskOf();
    d.obj(BOOK_NAME); plantLedger(d.st[BOOK_NAME]);
    const before = ledgerOf(d.st[BOOK_NAME]);
    const dump = await d.ask(BOOK_NAME, "/o/dump", post({})), get = await d.ask(BOOK_NAME, "/o/orders", { method: "GET" });
    const live = await d.ask(BOOK_NAME, "/o/live", { method: "POST", headers: { Upgrade: "websocket" } });
    const load = await d.ask(BOOK_NAME, "/o/load", post({ book: { sales: [] } })), rev = await d.ask(BOOK_NAME, "/o/rev", post({}));
    ok(dump.status === 404 && !(dump.body && "tables" in dump.body) && get.status === 404 && live.status === 404,
      "One Object M3d: the book object's /o/ refuses the dump (its one road is /orders/dump), a socket and any request but a POST: " + J([dump.status, get.status, live.status]));
    ok(load.body && load.body.ok === false && load.body.status === 404 && rev.body && rev.body.ok === false && rev.body.status === 404 && ledgerOf(d.st[BOOK_NAME]) === before,
      "One Object M3d: a name under /o/ that is a Book route and no order operation (load, rev) reaches the copy, which answers not found, and no ledger table moves: " + J([load.body, rev.body]));
  }

  /* M3e. THE DOOR: what it passes, where, and what it refuses before the Book is asked */
  {
    const calls = [];
    const rec = { idFromName: (n) => idOf(String(n)), get: (id) => ({ fetch: async (u, init) => { const r = asReq(u, init); calls.push([id.name, r.method, new URL(r.url).pathname + new URL(r.url).search]); return Response.json({ ok: true }); } }) };
    const env = { BOOK: rec };
    const at = async (path, init) => { const n = calls.length, r = await OrdersDoor.fetch(new Request("https://orders" + path, init), env); return { status: r.status, call: calls.slice(n) }; };
    const passed = {
      orders: await at("/orders", post({})), load: await at("/load", post({})), restore: await at("/restore", post({})), hash: await at("/hash", post({})),
      dump: await at("/dump", post({})), fixture: await at("/fixture-reset", post({})), ping: await at("/ping", post({})),
      live: await at("/live?as=c&u=q1w2-e3r4", { method: "GET", headers: { Upgrade: "websocket" } })
    };
    const refused = {
      get: await at("/orders", { method: "GET" }), upper: await at("/Orders", post({})), slash: await at("/o/orders", post({})), dots: await at("/..%2Fload", post({})),
      empty: await at("/", post({})), long: await at("/" + "a".repeat(33), post({})), liveNoUp: await at("/live", { method: "GET" }), livePost: await at("/live", { method: "POST", headers: { Upgrade: "websocket" } })
    };
    const none = await OrdersDoor.fetch(new Request("https://orders/orders", post({})), {}).catch((e) => ({ status: "threw" }));
    const toBook = (r, path) => r.status === 200 && J(r.call) === J([[BOOK_NAME, "POST", path]]);
    ok(toBook(passed.orders, "/o/orders") && toBook(passed.load, "/o/load") && toBook(passed.restore, "/o/restore") && toBook(passed.hash, "/o/hash") && toBook(passed.dump, "/o/dump")
      && toBook(passed.fixture, "/o/fixture-reset") && toBook(passed.ping, "/orders/ping") && J(passed.live.call) === J([[LIVE_SITE_NAME, "GET", "/live?as=c&u=q1w2-e3r4"]]),
      "One Object M3e: the door hands every operation's name to the book object under /o/ alone, the ping to /orders/ping, and a socket's upgrade to live-site as it came: " + J(passed));
    ok(Object.values(refused).every((r) => (r.status === 404 || r.status === 426) && !r.call.length) && refused.liveNoUp.status === 426 && refused.livePost.status === 426 && none.status === 503,
      "One Object M3e: the door refuses, before any object is asked, a request that is not a POST, a name that is not an operation's, and a socket that is not a GET upgrade; with no Book it answers 503: " + J(Object.fromEntries(Object.entries(refused).map(([k, v]) => [k, v.status]))));
    const all = calls.map((c) => c[2]);
    ok(calls.every((c) => (c[0] === BOOK_NAME && (c[2].startsWith("/o/") || c[2] === "/orders/ping")) || (c[0] === LIVE_SITE_NAME && c[2].startsWith("/live"))),
      "One Object M3e: nothing the door asks lands outside /o/, /orders/ping and live-site's /live, so no route of the Book that reads or writes a ledger table is reachable through it: " + J(all));
    const d = deskOf();
    d.obj(BOOK_NAME); plantLedger(d.st[BOOK_NAME]);
    const before = ledgerOf(d.st[BOOK_NAME]);
    const dd = await d.door("/dump", post({})), dl = await d.door("/load", post({ book: { sales: [{ rid: "s1" }] } }));
    ok(dd.status === 404 && !(dd.body && "tables" in dd.body) && dl.body && dl.body.ok === false && ledgerOf(d.st[BOOK_NAME]) === before,
      "One Object M3e: through the door a dump is refused and a ledger route's name reaches nothing of the ledger: " + J({ dump: dd.status, load: dl.body }));
  }

  /* M3f. THE DUMP TAKES THE ORDER TABLES ALONE, WITH LEDGER ROWS BESIDE THEM; M3g. THE HASH IS THE BACKUP'S, TABLE BY TABLE */
  {
    const d = deskOf();
    await d.ask(BOOK_NAME, "/o/orders", post({}));
    const s = d.st[BOOK_NAME];
    plantOrders(s, "f1"); plantLedger(s);
    s.db.exec("CREATE INDEX m3_ledger_ix ON rows (h)");
    const r = await d.ask(BOOK_NAME, "/orders/dump", { method: "GET" }), text = J(r.body);
    const names = r.body && r.body.tables ? r.body.tables.map((t) => t.name) : null;
    ok(r.status === 200 && r.body.ok === true && J(names) === J(ORDER) && r.body.schema.every((x) => OB.ORDER_TABLES.includes(x.table)),
      "One Object M3f: the Book's dump, with ledger rows and a ledger index present, holds the eight order tables and no other, and an index only on one of them: " + J({ names, schema: r.body && r.body.schema }));
    ok(!/zq-ledger-row|zq-ledger-state|m3_ledger_ix/.test(text) && /zq-order-f1/.test(text) && r.body.tables.every((t) => t.rows.length === count(s, t.name)),
      "One Object M3f: and nothing of a ledger row reaches it, while every order row does, table by table as the database holds them");
    const h = await d.ask(BOOK_NAME, "/orders/hash", { method: "GET" }), want = await BU.orderTableHashes(r.body.tables);
    ok(h.status === 200 && h.body.ok === true && J(Object.keys(h.body.hashes).sort()) === J(ORDER) && J(h.body.hashes) === J(want)
      && ORDER.every((t) => h.body.rows[t] === count(s, t)) && /^[0-9a-f]{64}$/.test(h.body.hashes.ord),
      "One Object M3g: the hash is one SHA-256 an order table, the backup's own (orderTableHashes), with each table's rows as the database counts them: " + J(h.body && h.body.rows));
  }

  /* M3h. A RESTORE REPLACES EVERY ORDER TABLE IN ONE TRANSACTION AND TOUCHES NOTHING ELSE */
  {
    const a = deskOf(), b = deskOf();
    await a.ask(BOOK_NAME, "/o/orders", post({})); await b.ask(BOOK_NAME, "/o/orders", post({}));
    const sa = a.st[BOOK_NAME], sb = b.st[BOOK_NAME];
    plantOrders(sa, "a1"); plantOrders(sa, "a2"); plantOrders(sb, "b1"); plantLedger(sb);
    const dumpA = (await a.ask(BOOK_NAME, "/orders/dump", { method: "GET" })).body, hashA = (await a.ask(BOOK_NAME, "/orders/hash", { method: "GET" })).body.hashes;
    const hashB = async () => J((await b.ask(BOOK_NAME, "/orders/hash", { method: "GET" })).body.hashes);
    const ledger0 = ledgerOf(sb), booked0 = seqOf(sb, "booked"), b0 = await hashB();
    const copy = () => JSON.parse(J(dumpA)), tbl = (x, n) => x.tables.find((t) => t.name === n);
    const tries = {
      missing: (x) => { x.tables = x.tables.filter((t) => t.name !== "pool"); },
      extra: (x) => { x.tables.push({ name: "rows", sql: "", cols: ["coll"], rows: [] }); },
      twice: (x) => { x.tables[x.tables.length - 1] = JSON.parse(J(x.tables[0])); },
      kind: (x) => { x.kind = "book-dump"; },
      version: (x) => { x.v = 2; },
      notOk: (x) => { x.ok = false; },
      cols: (x) => { const t = tbl(x, "meta"); t.cols = [...t.cols].reverse(); t.rows = t.rows.map((r) => [...r].reverse()); },
      fewer: (x) => { const t = tbl(x, "ord"); t.cols = t.cols.slice(0, 3); t.rows = t.rows.map((r) => r.slice(0, 3)); },
      object: (x) => { tbl(x, "meta").rows[0][1] = { v: 1 }; },
      bool: (x) => { tbl(x, "meta").rows[0][1] = true; },
      numberInText: (x) => { tbl(x, "meta").rows[0][1] = 5; },
      unsafeWhole: (x) => { tbl(x, "ev").rows[0][0] = 2 ** 60; },
      fraction: (x) => { tbl(x, "ev").rows[0][0] = 1.5; },
      textInWhole: (x) => { tbl(x, "ev").rows[0][0] = "1"; },
      short: (x) => { tbl(x, "ord").rows[0] = tbl(x, "ord").rows[0].slice(1); }
    };
    const refused = {};
    for (const [k, f] of Object.entries(tries)) { const x = copy(); f(x); const r = await b.ask(BOOK_NAME, "/orders/restore", post(x)); refused[k] = r.status + ":" + ((await hashB()) === b0 ? "kept" : "MOVED"); }
    const notJson = await b.ask(BOOK_NAME, "/orders/restore", post("{not json"));
    const big = await b.ask(BOOK_NAME, "/orders/restore", post(" ".repeat(BK.MAX_RESTORE_BYTES + 1)));
    refused.notJson = notJson.status + ":" + ((await hashB()) === b0 ? "kept" : "MOVED");
    refused.big = big.status + ":" + ((await hashB()) === b0 ? "kept" : "MOVED");
    /* the cap counts bytes: under it in characters and over it in bytes is refused, and so is a length the request names past it */
    const wide = await b.ask(BOOK_NAME, "/orders/restore", post("\u00e9".repeat(BK.MAX_RESTORE_BYTES / 2 + 1)));
    refused.wide = wide.status + ":" + ((await hashB()) === b0 ? "kept" : "MOVED");
    const named = await b.ask(BOOK_NAME, "/orders/restore", { method: "POST", headers: { "content-type": "application/json", "content-length": String(BK.MAX_RESTORE_BYTES + 1) }, body: "{}" });
    refused.named = named.status + ":" + ((await hashB()) === b0 ? "kept" : "MOVED");
    ok(Object.entries(refused).every(([k, v]) => v === (["big", "wide", "named"].includes(k) ? "413:kept" : "400:kept")),
      "One Object M3h: a restore refuses, before a row moves, a dump that names other tables than the eight, another kind or version, other columns, a value it cannot carry (a number in a text column, a whole number past 2^53, a fraction or words in a whole-number one), a row of the wrong length, words that are not JSON, and one past its size in bytes: " + J(refused));
    /* a fault inside the transaction: the last table in the dump's order holds a key twice, so every table written before it goes back */
    const dup = copy(), last = dup.tables[dup.tables.length - 1];
    last.rows = [["0000-0000", "x1", "2026-12-19T00:00:00.000Z", "{}"], ["0000-0000", "x1", "2026-12-19T00:00:00.000Z", "{}"]];
    const rb = await b.ask(BOOK_NAME, "/orders/restore", post(dup));
    ok(last.name === ORDER[ORDER.length - 1] && rb.status === 409 && rb.body.ok === false && (await hashB()) === b0 && count(sb, "acl") + count(sb, "ev") > 0,
      "One Object M3h: a restore that fails inside its transaction, on the last table it writes, leaves every order table as it was: " + J({ status: rb.status, error: rb.body && rb.body.error }));
    /* the dump's own statements are never run: a CREATE TABLE and an index in it make nothing */
    const planted = copy();
    tbl(planted, "meta").sql = "CREATE TABLE m3_planted (x TEXT)";
    planted.schema = [{ type: "index", name: "m3_planted_ix", table: "meta", sql: "CREATE INDEX m3_planted_ix ON rows (h)" }];
    const good = await b.ask(BOOK_NAME, "/orders/restore", post(planted));
    const madeNothing = !tables(sb).includes("m3_planted") && !sb.db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'm3_planted_ix'").get();
    ok(good.status === 200 && good.body.ok === true && (await hashB()) === J(hashA) && ORDER.every((t) => good.body.rows[t] === count(sa, t)) && madeNothing && count(sb, "meta") === 2,
      "One Object M3h: a good restore replaces the eight order tables with the dump's rows, so the hashes are the source's, the old order rows gone, and runs none of the dump's statements: " + J({ status: good.status, rows: good.body && good.body.rows, madeNothing }));
    ok(ledgerOf(sb) === ledger0 && seqOf(sb, "booked") === booked0 && booked0 !== null && J(tables(sb)) === J([...new Set([...BOOK_TABLES, ...ORDER])].sort()),
      "One Object M3h: and no ledger table, row or count moves: the Book's rows, state, booked and booked's count in sqlite_sequence are as they were: " + J({ booked0, booked: seqOf(sb, "booked") }));
  }

  /* M3i. LIVE-SITE HOLDS THE CUSTOMERS' SOCKETS: a socket through the door lands there and not on the book object, a move through the door is
     told there, and a sign-out closes it there */
  {
    const d = deskOf();
    d.obj(BOOK_NAME);
    const made = H.liveSeam(d.obj(LIVE_SITE_NAME).siteOrders());
    try {
      const U = "q1w2-e3r4";
      const c = await d.door("/live?as=c&u=" + U, { method: "GET", headers: { Upgrade: "websocket" } });
      const o = await d.door("/live?as=owner", { method: "GET", headers: { Upgrade: "websocket" } });
      const atSite = d.st[LIVE_SITE_NAME].getWebSockets().length, atBook = d.st[BOOK_NAME].getWebSockets().length;
      const said = await quiet(async () => { const r = await d.door("/tsay", post({ u: U, rid: "m3r1", body: { text: "a line from the zq test" } })); await d.settle(); await Promise.allSettled([...(d.obj(BOOK_NAME).orders().rings || [])]); return r; });
      const cs = made[0], os = made[1], cKinds = cs ? cs.kinds() : [], oKinds = os ? os.kinds() : [];
      ok(c.body === "upgraded" && o.body === "upgraded" && atSite === 2 && atBook === 0,
        "One Object M3i: a customer's and the owner's socket through the door are accepted by live-site, and the book object holds none: " + J({ c: c.body, o: o.body, atSite, atBook }));
      ok(said.status === 200 && said.body.ok === true && cKinds.some((m) => m && m.k === "thread") && oKinds.some((m) => m && m.k === "thread" && m.u === U) && count(d.st[BOOK_NAME], "thr") === 1 && count(d.st[LIVE_SITE_NAME], "thr") === 0,
        "One Object M3i: a move through the door is written on the book object and told on live-site, to the account's socket and the owner's, kinds and ids alone: " + J({ cKinds, oKinds }));
      const out = await d.door("/unlive", post({ u: U }));
      ok(out.status === 200 && J(out.body) === J({ ok: true, closed: 1 }) && cs && cs.closed && cs.closed.code === 1008 && !os.closed,
        "One Object M3i: a sign-out through the door is answered by live-site, which closes that account's socket and no other: " + J({ out: out.body, closed: cs && cs.closed }));
    } finally { made.restore(); }
  }

  /* M3j. THE RING GOES BACK TO THE COUNTER OVER THE BINDING, ON THE SHARED KEY, WITH THE ORDER BOOK'S DEADLINE; M3k. THE NUDGE IS A CALL INSIDE
     THE DESK, ON THE MAKER KEY, NAMING THE ORDERS */
  {
    const d = deskOf();
    const rang = await d.obj(BOOK_NAME).orders().ringOne({ k: "order", o: "20261219010101-ab12" });
    const n = deskOf({ site: false }), lone = await n.obj(BOOK_NAME).orders().ringOne({ k: "order" });
    ok(rang && rang.ok === true && rang.sent === 1 && J(d.sent) === J([{ url: "https://stmt/desk/owner-wake", method: "POST", key: KEY, body: { k: "order", o: "20261219010101-ab12", ms: OB.RING_MS } }]),
      "One Object M3j: the Book's ring is one POST to the Counter's /desk/owner-wake over STMT_SITE, on the shared key, carrying the kind, the order and the order book's deadline, and answers the Counter's word: " + J({ rang, sent: d.sent }));
    ok(lone && lone.ok === false && lone.sent === 0,
      "One Object M3j: with no binding to the Counter the ring answers that it reached nothing, and throws nothing: " + J(lone));
    /* the ring's own bound: a Counter that answers late (one that does not honour the deadline) is let go at the deadline and RING_GRACE_MS */
    const slow = deskOf({ site: false });
    slow.env.STMT_SITE = { fetch: () => sleep(2500).then(() => Response.json({ ok: true, devices: 1, sent: 1, failed: 0 })) };
    const t0 = Date.now(), late = await slow.obj(BOOK_NAME).ringCounter({ k: "order" }, { deadlineMs: 50 }), took = Date.now() - t0;
    ok(late && late.ok === false && late.sent === 0 && /did not answer in time/.test(late.error || "") && took >= 1000 && took < 2000 && BK.RING_GRACE_MS === 1000,
      "One Object M3j: the ring holds its own bound, the deadline it names and a second, so a Counter that answers later is let go then, the ring answering that it reached nothing: " + J({ late, took }));
    const capped = deskOf();
    await capped.obj(BOOK_NAME).ringCounter({ k: "order" }, { deadlineMs: BK.RING_CAP_MS + 1 });
    await capped.obj(BOOK_NAME).ringCounter({ k: "order" }, { deadlineMs: BK.RING_CAP_MS });
    ok(J(capped.sent.map((x) => x.body)) === J([{ k: "order" }, { k: "order", ms: BK.RING_CAP_MS }]) && BK.RING_CAP_MS === 60000,
      "One Object M3j: and it names no deadline past a minute, the longest the Counter takes: " + J(capped.sent.map((x) => x.body)));
    const asked = [];
    const deskFetch = async (r) => { asked.push({ url: r.url, method: r.method, key: r.headers.get("X-Counter-Maker-Key"), body: await r.json() }); return new Response(null, { status: 202 }); };
    const k = deskOf({ deskFetch });
    await quiet(() => k.obj(BOOK_NAME).orders().nudgeDesk("20261219010101-ab12"));
    const noExports = deskOf(), shortKey = deskOf({ deskFetch, maker: "short" });
    const nx = noExports.obj(BOOK_NAME).orders().nudgeDesk("20261219010101-ab12"), sk = shortKey.obj(BOOK_NAME).orders().nudgeDesk("20261219010101-ab12");
    ok(J(asked) === J([{ url: "https://desk/_internal/maker/nudge", method: "POST", key: MAKER, body: { o: ["20261219010101-ab12"] } }]) && nx === null && sk === null,
      "One Object M3k: the nudge is the Desk's own fetch to its nudge route on COUNTER_MAKER_KEY, naming the order, and none leaves where the Desk has no such fetch or the key is short: " + J({ asked, nx, sk }));
  }

  /* M3l. NO ALARM, NO WAIT: across every object above none was set, the class has no alarm, the copy names none, and an order request answers
     at once (the 65 s move-in wait is gone with M1b) */
  {
    const d = deskOf(), t0 = Date.now(), r = await d.door("/orders", post({})), took = Date.now() - t0;
    const ob = readdirSync(join(REPO, "src", "ob")).filter((f) => f.endsWith(".js")).filter((f) => /\bsetAlarm\s*\(|\bblockConcurrencyWhile\s*\(|\balarm\s*\(/.test(readFileSync(join(REPO, "src", "ob", f), "utf8")));
    ok(states.length > 10 && states.every((s) => s.alarmAt() === null) && d.st[BOOK_NAME].alarmAt() === null && typeof Book.prototype.alarm === "undefined" && !ob.length,
      "One Object M3l: no object of the class set an alarm, the class has no alarm handler, and no file of the copy sets or waits on one: " + J({ objects: states.length, set: states.filter((s) => s.alarmAt() !== null).length, ob }));
    ok(r.status === 200 && r.body.ok === true && took < 2000,
      "One Object M3l: a fresh book object's first order request through the door answers at once, with nothing to wait on: " + J({ took }));
  }

  /* M3n. THE SECOND RUN ITSELF (tools/door-run.mjs): the switch swaps the harness's order book for the Desk's and nothing else, the sections
     it takes are those that build an order book through the harness, and a failure passes only where test/door-differs.json names it */
  {
    const DR = await import("../tools/door-run.mjs");
    const probe = join(mkdtempSync(join(tmpdir(), "m3-door-")), "probe.mjs");
    writeFileSync(probe, "const H = await import(" + J(pathToFileURL(join(REPO, "test", "orderbook-harness.mjs")).href) + ");\n"
      + "const OB = await import(" + J(pathToFileURL(join(REPO, "stmt", "orderbook.js")).href) + ");\n"
      + "const make = H.orderBook, h = make({});\nconsole.log(JSON.stringify({ door: !!h.book.desk, original: typeof OB.OrderBook === 'function' && !('desk' in new OB.OrderBook(H.objectState(), {})) }));\n");
    const go = (env) => { const r = spawnSync(process.execPath, [probe], { encoding: "utf8", timeout: 60000, env: Object.assign({}, process.env, { NODE_OPTIONS: "" }, env) }); try { return JSON.parse(String(r.stdout).trim().split("\n").pop()); } catch (e) { return { error: String(r.stderr).slice(0, 200) }; } };
    const switched = go(DR.doorEnv({})), plain = go({});
    rmSync(dirname(probe), { recursive: true, force: true });
    ok(switched.door === true && switched.original === true && plain.door === false && plain.original === true,
      "One Object M3n: the second run's switch gives the harness the Desk's Book behind its door, and leaves the Counter's order book to every other importer; without it the harness has the Counter's: " + J({ switched, plain }));
    /* the call is spelt in two pieces, so this file is not itself taken for an order test by the run it checks */
    const CALL = "order" + "Book";
    const src = { "a.mjs": 'import { orderBook } from "./orderbook-harness.mjs";\n' + CALL + '({});', "b.mjs": 'import "./a.mjs";', "c.mjs": 'import { objectState } from "./orderbook-harness.mjs";\nobjectState();', "orderbook-harness.mjs": "export const x = 1;" };
    const blocks = [
      { title: "direct", text: 'const H = await import("../test/orderbook-harness.mjs"); H.' + CALL + '({});' },
      { title: "through", text: 'await import("./b.mjs");' },
      { title: "state only", text: 'await import("./c.mjs");' },
      { title: "unrelated", text: "ok(true, 'x');" }
    ];
    const picked = DR.doorSections(blocks, DR.reachesHarness(src)).map((b) => b.title);
    ok(J(picked) === J(["direct", "through"]),
      "One Object M3n: the run takes a section that builds an order book through the harness itself or through what it imports, to the end, and no other: " + J(picked));
    const named = { section: "S", check: "the check that differs by design", why: "a reason long enough to read as one" };
    const v1 = DR.verdict([{ section: "S", check: "the check that differs by design: [1]" }], [named]), v2 = DR.verdict([{ section: "S", check: "another check" }], [named]), v3 = DR.verdict([], [named]);
    const bad = (x) => { try { DR.readDiffers(J(x)); return false; } catch (e) { return true; } };
    ok(!v1.unexpected.length && !v1.stale.length && v2.unexpected.length === 1 && v2.stale.length === 1 && !v3.unexpected.length && v3.stale.length === 1
      && bad([{ section: "S", check: "short", why: named.why }]) && bad([named, named]) && bad([{ section: "S", check: named.check, why: "" }]) && !bad([named]),
      "One Object M3n: a failure passes only where a named difference matches its section and its message's start, a named difference no failure matches is refused, and the list is refused when a name is short, has no reason or is given twice: " + J({ v1, v2, v3 }));
    const counts = [DR.unread(2, [{}, {}]), DR.unread(3, [{}, {}]), DR.unread(1, [{}, {}]), DR.unread(0, [])];
    ok(J(counts) === J([false, true, true, false]),
      "One Object M3n: and the run is refused where the shards counted more or fewer failed checks than the FAIL lines it read: " + J(counts));
  }

  /* M3m. THE COUNTER'S /desk/owner-wake HONOURS THE DEADLINE THE BOOK SENDS, a whole number of milliseconds up to a minute, and no other */
  {
    const SW = await import("../stmt/worker.js"), PU = await import("../stmt/push.js");
    const store = new Map(), kv = {
      async get(k, t) { const v = store.has(k) ? store.get(k) : null; return v === null || t !== "json" ? v : JSON.parse(v); },
      async put(k, v) { store.set(k, v); }, async delete(k) { store.delete(k); },
      async list({ prefix = "" } = {}) { return { keys: [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; }
    };
    const vp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const ph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
    const b64u = (a) => Buffer.from(a).toString("base64url");
    const EP = "https://push.example/m3-never";
    await kv.put("opush:" + await PU.endpointId(EP), J({ endpoint: EP, keys: { p256dh: b64u(new Uint8Array(await crypto.subtle.exportKey("raw", ph.publicKey))), auth: b64u(crypto.getRandomValues(new Uint8Array(16))) }, at: "2026-12-19T00:00:00.000Z" }));
    const env = { STMT: kv, STMT_DESK_KEY: KEY, STMT_VAPID_PUBLIC_KEY: "m3-public", STMT_VAPID_SUBJECT: "mailto:a@b.test", STMT_VAPID_PRIVATE_JWK: J(await crypto.subtle.exportKey("jwk", vp.privateKey)) };
    const base = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      if (!String(url).startsWith("https://push.example/")) return base(url, init);
      const signal = init && init.signal;
      return new Promise((res, rej) => { if (signal) { if (signal.aborted) rej(new Error("aborted")); signal.addEventListener("abort", () => rej(new Error("aborted"))); } });
    };
    try {
      const wake = async (body) => {
        const r = new Request("https://stmt/desk/owner-wake", { method: "POST", headers: { "X-Stmt-Desk": KEY, "content-type": "application/json" }, body: J(body) });
        const t0 = Date.now(), out = await Promise.race([SW.handleDesk(r, env, "/desk/owner-wake", "POST").then(async (x) => ({ status: x.status, body: await x.json() })), sleep(1500).then(() => "unbounded")]);
        return { out, ms: Date.now() - t0 };
      };
      const bounded = await wake({ k: "order", ms: 120 }), none = await wake({ k: "order" }), words = await wake({ k: "order", ms: "120" });
      ok(bounded.out !== "unbounded" && bounded.out.status === 200 && bounded.out.body.failed === 1 && bounded.out.body.sent === 0 && bounded.ms < 1500,
        "One Object M3m: the Counter's owner-wake ends a wake at the deadline the Book sends, a send still open then counted failed: " + J(bounded));
      ok(none.out === "unbounded" && words.out === "unbounded" && SW.OWNER_WAKE_MS_MAX === 60000,
        "One Object M3m: and a wake that names no deadline, the Desk's own, or one in words, waits on its sends as it did (the longest deadline taken is a minute): " + J({ none: none.out, words: words.out }));
      const taken = [1, 120, 60000, 60001, 0, -5, 1.5, "120", null, true].map((ms) => SW.wakeDeadline({ k: "order", ms }));
      ok(J(taken) === J([1, 120, 60000, 0, 0, 0, 0, 0, 0, 0]) && SW.wakeDeadline(null) === 0 && SW.wakeDeadline({ k: "order" }) === 0,
        "One Object M3m: the deadline taken is a whole number of milliseconds from 1 to a minute, and none for anything else (past a minute, nought, below it, a fraction, words, null, true, absent): " + J(taken));
    } finally { globalThis.fetch = base; }
  }
}
