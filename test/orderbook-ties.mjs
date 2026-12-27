/* test/orderbook-ties.mjs: ONE OBJECT M2, FIRST VERSION (docs/plan-one-object.html D3 and D4). THE ORDER BOOK'S TIES TO ITS
 * WORKER ARE ARGUMENTS.
 *
 * stmt/orderbook.js takes three ties and one list beside (state, env): the ring, the nudge, the sockets and the tables. Constructed as the
 * Counter constructs it, with two arguments, each is the Counter's own (counterTies) and every file that drives the book through
 * test/orderbook-harness.mjs passes as before, the harness unchanged. Here the book is given ties of its own, as the Desk's Book will give
 * them (M3): the sockets on another instance, answering by promise. Each check reads that the book used the tie it was given and never the
 * Counter's, that a sign-out waits for the sockets' own answer, that a tie that throws or rejects refuses no move, that a book whose sockets
 * are elsewhere accepts none and sets no ping, that a list of tables keeps every other table of the database out of the dump, that the
 * constructor makes exactly the tables it names by the statements pinned here, and that a tie left out or of the wrong shape is refused.
 * The object is the real one over node:sqlite; every check was proved red by its own mutation (test/orderbook-ties.mutations.json). Every
 * id and word is invented. */
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { signIns } from "./signins-harness.mjs";

class Store {
  values = new Map();
  async get(key, type) { const v = this.values.get(key) ?? null; return v === null || type !== "json" ? v : JSON.parse(v); }
  async put(key, value) { this.values.set(key, value); }
  async delete(key) { this.values.delete(key); }
  async list({ prefix = "" } = {}) { return { keys: [...this.values.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; }
}

const J = JSON.stringify;
const tick = () => new Promise((r) => setTimeout(r, 0));
const quiet = async (f, logs) => { const l = console.log; console.log = (...x) => { if (logs) logs.push(x.join(" ")); }; try { return await f(); } finally { console.log = l; } };
let n = 0;
const rid = () => ("tiesTap" + (++n) + "0".repeat(24)).slice(0, 24);
/* the eight statements, by name, each the words the live Counter's own database keeps (read off its sqlite_master, 26 Dec 2026): a statement
   changed changes what an older database's sqlite_master reads, so this moves only on purpose */
const STATEMENTS_SHA = "9578fbd2c39e379c";

export async function run({ ok, skip }) {
  let H = null;
  try { H = await import("./orderbook-harness.mjs"); } catch (e) { /* no node:sqlite */ }
  if (!H) { if (skip) skip("node:sqlite is unavailable here, so the ties were not driven through the order book"); return; }
  const OB = await import("../stmt/orderbook.js"), O = await import("../stmt/orders.js");
  const { OrderBook, ORDER_TABLES, ORDER_TABLE_SQL, TIES, tiesOf, RING_MS } = OB;
  const post = (book, op, a) => book.fetch(new Request("https://orderbook/" + op, { method: "POST", body: J(a || {}) }));
  /* a book over a fresh object state with the ties given, reached through a namespace as the Counter's helpers reach it */
  const made = (ties, env, wrap) => {
    const st = H.objectState(), held = [];
    st.waitUntil = (p) => { held.push(p); };
    if (wrap) wrap(st);
    const e = env || { STMT: new Store(), SIGNINS: signIns() };
    const book = new OrderBook(st, e, ties);
    e.ORDERBOOK = { idFromName: (x) => ({ name: x }), get: () => ({ fetch: (url, init) => book.fetch(new Request(url, init)) }) };
    const busy = () => book.nudging || (book.rings && book.rings.size);
    const settle = async () => { for (let i = 0; i < 50 && busy(); i++) { if (book.rings) await Promise.allSettled([...book.rings]); if (book.nudging) await Promise.allSettled([book.nudging]); await tick(); } await Promise.allSettled(held); await tick(); };
    return { st, book, env: e, held, settle };
  };
  const place = (env, u) => O.placeOrder(env, u, { product: "salt", qty: 2, mode: "collect", place: "", unit: 100, total: 200, week: "", rid: rid() });

  /* T1. THE TABLES THE BOOK MAKES ARE THE ONES IT NAMES, BY THE STATEMENTS PINNED HERE: on a fresh database the constructor makes
     ORDER_TABLES and no other table of its own (SQLite's sqlite_sequence aside), each as sqlite_master keeps ORDER_TABLE_SQL's statement,
     and the eight statements are the ones the book made before M2 (their hash) */
  {
    const st = H.objectState();
    new OrderBook(st, {});
    const rows = st.db.prepare("SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT GLOB 'sqlite_*' ORDER BY name").all();
    const names = rows.map((t) => t.name), want = [...ORDER_TABLES].sort();
    const same = rows.every((t) => ORDER_TABLE_SQL[t.name] && ORDER_TABLE_SQL[t.name].replace("CREATE TABLE IF NOT EXISTS ", "CREATE TABLE ") === t.sql);
    const sha = createHash("sha256").update(ORDER_TABLES.map((t) => t + "\n" + ORDER_TABLE_SQL[t]).join("\n")).digest("hex").slice(0, 16);
    ok(J(names) === J(want) && same && sha === STATEMENTS_SHA && ORDER_TABLES.length === 8 && Object.isFrozen(ORDER_TABLES),
      "M2 T1: the constructor makes the eight tables ORDER_TABLES names and no other, each by its own statement, the statements the book made before: " + J({ names, same, sha }));
  }

  /* T2. GIVEN ITS OWN TIES, THE BOOK USES THEM, NEVER THE COUNTER'S. The env carries no bridge, no key and no push keys, so the Counter's
     nudge would answer null and its ring would reach no device: whatever is recorded came through the ties given. The sockets answer by
     promise, as an instance across a binding does. */
  {
    const rang = [], nudged = [], told = [], unlived = [];
    let open; const gate = new Promise((r) => { open = r; }), PENDING = {};
    let nudgeAsked = 0, localSocks = 0;
    const ties = {
      ring: async (payload, opts) => { rang.push({ payload, opts }); return { ok: true, sent: 1, failed: 0 }; },
      nudge: () => { nudgeAsked++; return async (ids) => { nudged.push(ids); return new Response(null, { status: 202 }); }; },
      sockets: { deliver: (note) => { told.push(note); return gate; }, unlive: async (a) => { await tick(); unlived.push(a); return { ok: true, closed: 7 }; } },
      tables: [...ORDER_TABLES]
    };
    const { book, env, held, settle } = made(ties, null, (st) => { const g = st.getWebSockets; st.getWebSockets = (tag) => { localSocks++; return g(tag); }; });
    const U = "tiaa-bcde";
    const placed = await quiet(() => place(env, U));
    /* the ring and the nudge run out; the tell is held at its gate, so the one job still pending is the tell's, held by waitUntil */
    for (let i = 0; i < 50 && (book.nudging || (book.rings && book.rings.size)); i++) { if (book.rings) await Promise.allSettled([...book.rings]); if (book.nudging) await Promise.allSettled([book.nudging]); await tick(); }
    const pendingHeld = (await Promise.all(held.map((p) => Promise.race([p.then(() => null, () => null), new Promise((r) => setTimeout(() => r(PENDING), 5))])))).filter((x) => x === PENDING).length;
    open(); await quiet(settle);
    const id = placed && placed.order && placed.order.id;
    ok(!!id && rang.length === 1 && J(rang[0].payload) === J({ k: "order", o: id }) && rang[0].opts && rang[0].opts.deadlineMs === RING_MS,
      "M2 T2: a customer's Place rings through the ring it was given, with the order's id and the ring's deadline: " + J({ id: !!id, rang }));
    ok(!!book.meta(O.LAST_PLACED) && JSON.parse(book.meta(OB.RUNG) || "{}").last === book.meta(O.LAST_PLACED),
      "M2 T2: and the device the ring said it reached is written as rung, as the Counter's ring is: " + book.meta(OB.RUNG));
    ok(nudgeAsked === 1 && J(nudged) === J([[id]]),
      "M2 T2: the Desk is nudged through the nudge it was given, once, naming the order: " + J({ nudgeAsked, nudged }));
    ok(J(told) === J([{ k: "order", id, u: U, all: false, pool: null }]) && localSocks === 0 && pendingHeld === 1,
      "M2 T2: the move is told to the sockets it was given, kind, id and account, its answer held until it settles beside the ring's, and this object's own sockets are never read: " + J({ told, localSocks, pendingHeld }));
    const un = await (await post(book, "unlive", { u: U })).json();
    ok(J(un) === J({ ok: true, closed: 7 }) && J(unlived) === J([{ u: U }]) && localSocks === 0,
      "M2 T2: a sign-out waits for the sockets' own answer and hands it on: " + J({ un, unlived }));
    const direct = book.run("unlive", { u: U });
    ok(direct && direct.ok === false && unlived.length === 1 && localSocks === 0,
      "M2 T2: and the synchronous run never answers a sign-out for sockets it does not hold: " + J(direct));
  }

  /* T3. A TIE THAT THROWS OR REJECTS REFUSES NO MOVE: a ring that throws at once, a nudge that throws, sockets whose tell rejects. The Place
     is answered, the ring's job ends and leaves the set, nothing is written as rung, the tell's failure is logged and the job held for it
     settles. And a ring that answers a plain value, no promise, is still read. */
  {
    const logs = [];
    const ties = {
      ring: () => { throw new Error("ring down"); },
      nudge: () => { throw new Error("nudge down"); },
      sockets: { deliver: () => Promise.reject(new Error("tell down")), unlive: async () => ({ ok: true, closed: 0 }) },
      tables: null
    };
    const { book, env, held, settle } = made(ties);
    const placed = await quiet(async () => { const r = await place(env, "tibb-bcde"); await settle(); return r; }, logs);
    const settled = await Promise.allSettled(held);
    ok(placed && placed.order && !(book.rings && book.rings.size) && !book.meta(OB.RUNG) && settled.every((x) => x.status === "fulfilled")
      && logs.some((l) => /a tell failed: tell down/.test(l)),
      "M2 T3: a ring and a nudge that throw and a tell that rejects refuse no move: the Place stands, the ring's job ends, nothing is rung, the tell's failure is logged: " + J({ placed: !!(placed && placed.order), rings: book.rings && book.rings.size, rung: book.meta(OB.RUNG), settled: settled.map((x) => x.status), logs }));
    const plain = made({ ring: () => ({ ok: true, sent: 1, failed: 0 }), nudge: () => null, sockets: null, tables: null });
    await quiet(async () => { await place(plain.env, "ticc-bcde"); await plain.settle(); });
    ok(!!plain.book.meta(O.LAST_PLACED) && JSON.parse(plain.book.meta(OB.RUNG) || "{}").last === plain.book.meta(O.LAST_PLACED),
      "M2 T3: a ring that answers a plain value, no promise, is read as a promise's: the device it reached is rung: " + plain.book.meta(OB.RUNG));
    let asked = 0;
    const none = made({ ring: async () => ({ ok: true, sent: 0, failed: 0 }), nudge: () => { asked++; return null; }, sockets: null, tables: null }).book;
    const r = none.nudgeDesk("20261218101010-ab12");
    ok(r === null && asked === 1 && !none.nudging && !(none.nudgeIds && none.nudgeIds.size),
      "M2 T3: with no Desk to tell, a nudge asks its tie once, sends nothing and keeps no id: " + J({ r, asked }));
    /* a ring that rejects, by promise, for one kind loses no other kind's ring */
    const two = made({ ring: (p) => (p.k === "order" ? Promise.reject(new Error("ring rejected")) : Promise.resolve({ ok: true, sent: 1, failed: 0 })), nudge: () => null, sockets: null, tables: null });
    await quiet(() => two.book.ringThen([{ k: "order", key: "kOne", v: "vOne" }, { k: "thread", key: "kTwo", v: "vTwo" }], "", false));
    const rungTwo = JSON.parse(two.book.meta(OB.RUNG) || "{}");
    ok(rungTwo.kTwo === "vTwo" && !Object.hasOwn(rungTwo, "kOne"),
      "M2 T3: a ring that rejects for one kind loses no other kind's: the kind it reached is rung, the one it did not is not: " + J(rungTwo));
    /* and a tell that throws at once, not by promise, refuses no move either */
    const tlogs = [];
    const thrown = made({ ring: async () => ({ ok: true, sent: 1, failed: 0 }), nudge: () => null, sockets: { deliver: () => { throw new Error("tell thrown"); }, unlive: async () => ({ ok: true, closed: 0 }) }, tables: null });
    const tplaced = await quiet(async () => { const r = await place(thrown.env, "tidd-bcde"); await thrown.settle(); return r; }, tlogs);
    ok(tplaced && tplaced.order && tlogs.some((l) => /a tell failed: tell thrown/.test(l)) && JSON.parse(thrown.book.meta(OB.RUNG) || "{}").last === thrown.book.meta(O.LAST_PLACED),
      "M2 T3: a tell that throws at once, not by promise, refuses no move: the Place stands, the failure is logged and the ring after it still runs: " + J({ placed: !!(tplaced && tplaced.order), rung: thrown.book.meta(OB.RUNG), tlogs }));
  }

  /* T4. WHERE THE SOCKETS ARE ANOTHER INSTANCE'S, THIS ONE ACCEPTS NONE AND SETS NO PING: a socket it took would never be told */
  {
    const hadPair = Object.hasOwn(globalThis, "WebSocketRequestResponsePair"), wasPair = globalThis.WebSocketRequestResponsePair;
    globalThis.WebSocketRequestResponsePair = class { constructor(a, b) { this.request = a; this.response = b; } };
    try {
      const away = made({ ring: async () => ({}), nudge: () => null, sockets: { deliver() {}, unlive: async () => ({ ok: true, closed: 0 }) }, tables: null });
      const home = H.objectState(); new OrderBook(home, {});
      const seam = H.liveSeam(away.book);
      let r;
      try { r = await away.book.fetch(new Request("https://orderbook/live?as=c&u=tidd-bcde", { headers: { Upgrade: "websocket" } })); } finally { seam.restore(); }
      ok(r.status === 501 && seam.length === 0 && away.st.autoResponse() === null && !!home.autoResponse() && home.autoResponse().request === "ping",
        "M2 T4: a book whose sockets are elsewhere answers a socket 501 and sets no ping, while the Counter's sets its own: " + J({ status: r.status, made: seam.length, away: away.st.autoResponse(), home: !!home.autoResponse() }));
    } finally { if (hadPair) globalThis.WebSocketRequestResponsePair = wasPair; else delete globalThis.WebSocketRequestResponsePair; }
  }

  /* T5. THE TABLES ARE THE BOOK'S OWN: in a database that holds a table of another's (a ledger's rows, with an index), the dump of a book
     given ORDER_TABLES carries the order tables alone, its own index and none of the other's; the Counter's book (tables null) still
     carries every table its database lists, as M1 built it */
  {
    const plant = (st) => {
      st.db.exec("CREATE TABLE rows (k TEXT PRIMARY KEY, list TEXT NOT NULL, doc TEXT NOT NULL)");
      st.db.exec("CREATE INDEX ix_rows_list ON rows (list)");
      st.db.prepare("INSERT INTO rows (k, list, doc) VALUES (?, ?, ?)").run("r1", "sales", J({ total: 123 }));
    };
    const s1 = H.objectState(); plant(s1);
    const own = new OrderBook(s1, {}, { ring: async () => ({}), nudge: () => null, sockets: null, tables: [...ORDER_TABLES] });
    s1.db.exec("CREATE INDEX ix_ord_at ON ord (at)");
    const d1 = await (await own.fetch(new Request("https://orderbook/dump", { method: "POST" }))).json();
    const names1 = (d1.tables || []).map((t) => t.name), schema1 = (d1.schema || []).map((s) => s.name);
    ok(d1.ok === true && J(names1) === J([...ORDER_TABLES].sort()) && J(schema1) === J(["ix_ord_at"]) && !J(d1).includes("sales"),
      "M2 T5: a book given its tables dumps those alone, with its own index and no table or index of the database's other owner: " + J({ names1, schema1 }));
    const s2 = H.objectState(); plant(s2);
    const site = new OrderBook(s2, {});
    const d2 = await (await site.fetch(new Request("https://orderbook/dump", { method: "POST" }))).json();
    const names2 = (d2.tables || []).map((t) => t.name), schema2 = (d2.schema || []).map((s) => s.table);
    ok(d2.ok === true && names2.includes("rows") && schema2.includes("rows") && names2.length === ORDER_TABLES.length + 1,
      "M2 T5: the Counter's book, given no list, still dumps every table its database lists, as M1 built it: " + J({ names2, schema2 }));
  }

  /* T6. A TIE LEFT OUT, OR OF THE WRONG SHAPE, IS REFUSED AT CONSTRUCTION, so nothing falls back to the Counter's by omission; a third
     argument given as undefined is not two arguments */
  {
    const good = () => ({ ring: async () => ({}), nudge: () => null, sockets: null, tables: null });
    const why = (f) => { try { f(); return null; } catch (e) { return String(e.message); } };
    const refused = (mutate) => { const t = good(); mutate(t); return why(() => new OrderBook(H.objectState(), {}, t)); };
    const cases = {
      noRing: refused((t) => { delete t.ring; }),
      noNudge: refused((t) => { delete t.nudge; }),
      noSockets: refused((t) => { delete t.sockets; }),
      noTables: refused((t) => { delete t.tables; }),
      ringNotFn: refused((t) => { t.ring = {}; }),
      nudgeNotFn: refused((t) => { t.nudge = null; }),
      socketsNoDeliver: refused((t) => { t.sockets = { unlive: () => ({}) }; }),
      socketsNoUnlive: refused((t) => { t.sockets = { deliver: () => {} }; }),
      tablesLedger: refused((t) => { t.tables = [...ORDER_TABLES, "rows"]; }),
      tablesEmpty: refused((t) => { t.tables = []; }),
      notObject: why(() => new OrderBook(H.objectState(), {}, null)),
      undefinedThird: why(() => new OrderBook(H.objectState(), {}, undefined))
    };
    const allRefused = Object.values(cases).every((m) => typeof m === "string" && m.length > 0);
    const objectWords = cases.notObject === "the order book's ties are an object" && cases.undefinedThird === cases.notObject;
    const fine = why(() => tiesOf(good())) === null && why(() => new OrderBook(H.objectState(), {})) === null;
    ok(allRefused && objectWords && fine && J(TIES) === J(["ring", "nudge", "sockets", "tables"]),
      "M2 T6: each tie left out, a ring or nudge that is no function, sockets that cannot deliver or unlive, a table not the book's or none, no object and an undefined third argument are refused; four good ties and two arguments pass: " + J(cases));
  }

  /* T7. NOTHING IN THE CLASS READS env: the Worker's own names are read in counterTies alone, so a Worker that gives its own ties gives
     the book nothing of the Counter's to read */
  {
    const src = readFileSync(new URL("../stmt/orderbook.js", import.meta.url), "utf8");
    const cls = src.slice(src.indexOf("export class OrderBook {"));
    const reads = (cls.match(/\benv\b[.\[]|this\.env\b(?! = env;)/g) || []);
    ok(cls.length > 1000 && reads.length === 0 && /^export function counterTies\(env\)/m.test(src),
      "M2 T7: the class reads nothing of env (it keeps it, and passes it to counterTies); the Counter's names are read in counterTies alone: " + J(reads));
  }
}
