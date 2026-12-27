/* test/one-object-m4.mjs: ONE OBJECT M4 (docs/plan-one-object.html). THE COUNTER'S DOOR TO THE BOOK, DORMANT.
 *
 * stmt/orders.js home(env) is the one place an order request finds its object: the Counter's own while ORDER_HOME is anything but "book"
 * (it ships as "site"), the Desk's Book through the service ORDERS_DOOR (entrypoint OrdersDoor, src/door.js) once it is "book". The dump stays
 * on the Counter's own object whatever the switch says (D4). Salt Admin's owner-only GET /all/maker/orders-door and the hourly cron ask the
 * door to answer from the Book (doorPing), so the road is known to stand before any order takes it. A check across the shipped code refuses
 * the old binding's name anywhere but the two lines of home's own, so M8's removal of the binding sends no road to a 503.
 *
 * Every check is read off what reached a recording stand-in, off an object's own database, or off the files, never off what the code under
 * test computed, and every one was proved red by its own mutation (test/one-object-m4.mutations.json). Every id, code and word is invented. */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify;
const asReq = (u, init) => (u instanceof Request && init === undefined ? u : new Request(u, init));
const U1 = "q7w3-e8r4", U2 = "z9x2-c6v5";

/* a JSONC file as wrangler reads it: comments out, strings kept whole */
export function jsonc(text) {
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

/* every shipped JavaScript file: stmt/ at its top, src/ to the end */
function shipped() {
  const files = [];
  const walk = (d, deep) => {
    for (const f of readdirSync(d).sort()) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) { if (deep) walk(p, true); }
      else if (/\.(m?js)$/.test(f)) files.push(p);
    }
  };
  walk(join(REPO, "stmt"), false);
  walk(join(REPO, "src"), true);
  return files;
}

/* THE TWO LINES THAT MAY NAME THE OLD BINDING (home's own, in stmt/orders.js and its carried copy src/ob/orders.js) */
export const SITE_LINES = Object.freeze([
  "const siteObject = (env) => env.ORDERBOOK.get(env.ORDERBOOK.idFromName(BOOK_NAME));",
  "export const onBook = (env) => !!(env && (orderHome(env) === \"book\" ? env.ORDERS_DOOR : env.ORDERBOOK));"
]);
/** Every line of shipped code naming the old binding, as { file, line, text }. */
export function bindingLines() {
  const found = [];
  for (const f of shipped()) {
    const lines = readFileSync(f, "utf8").split("\n");
    lines.forEach((t, i) => { if (/ORDERBOOK/.test(t)) found.push({ file: relative(REPO, f).split("\\").join("/"), line: i + 1, text: t.trim() }); });
  }
  return found;
}

export async function run({ ok, KV }) {
  const O = await import("../stmt/orders.js");
  const TF = await import("../stmt/testfix.js");
  const { handleMaker } = await import("../stmt/maker.js");
  const { refusal } = await import("../stmt/words.js");
  const { OrdersDoor } = await import("../src/door.js");
  const { LIVE_SITE_NAME } = await import("../src/book.js");
  const { OrderBook: DoorBook } = await import("./door-book.mjs");
  const { OrderBook: SiteBook } = await import("../stmt/orderbook.js");
  const H = await import("./orderbook-harness.mjs");
  /* a throw is an answer too, so a check reads it rather than the run crashing */
  const tryIt = async (f) => { try { return await f(); } catch (e) { return { threw: String((e && e.message) || e) }; } };
  const OWNER = { email: (readFileSync(join(REPO, "stmt", "maker.js"), "utf8").match(/const OWNER_EMAIL = "([^"]+)"/) || [])[1] };

  /* A DOOR THAT RECORDS what reaches it and answers each operation as the Book would, in shape */
  const recordingDoor = (answers = {}) => {
    const seen = [];
    return {
      seen,
      async fetch(u, init) {
        const r = asReq(u, init), url = new URL(r.url), op = url.pathname.slice(1);
        let body = null;
        if (r.method === "POST") { const t = await r.text(); try { body = t ? JSON.parse(t) : null; } catch (e) { body = t; } }
        seen.push({ method: r.method, path: url.pathname, query: url.search, upgrade: r.headers.get("Upgrade"), body });
        if (op === "ping") return Response.json(answers.ping || { ok: true, from: "book" });
        if (op === "live") return new Response("upgraded at the door", { status: 200 });
        return Response.json(Object.hasOwn(answers, op) ? answers[op] : { ok: true, orders: [], threads: [], account: { orders: [], claims: [], pools: [] }, order: { msgs: [] } });
      }
    };
  };
  /* THE OLD BINDING AS A TRIPWIRE: any touch is recorded, and throws */
  const tripwire = () => {
    const touched = [];
    return { touched, idFromName(n) { touched.push("id " + n); throw new Error("the Counter's own object was asked"); },
      get(id) { touched.push("get"); throw new Error("the Counter's own object was asked"); } };
  };
  /* THE OLD BINDING, RECORDING: what reached it, answered as its object would, in shape */
  const recordingSite = () => {
    const seen = [];
    return { seen, idFromName: (n) => ({ name: n }), get: () => ({ fetch: async (u, init) => {
      const r = asReq(u, init), url = new URL(r.url);
      let body = null;
      if (r.method === "POST") { const t = await r.text(); try { body = t ? JSON.parse(t) : null; } catch (e) { body = t; } }
      seen.push({ method: r.method, path: url.pathname, body });
      return Response.json({ ok: true, orders: [], dump: "site" });
    } }) };
  };

  /* ---- A. THE SWITCH: only "book" and "shadow" are read as themselves; anything else, unread or misspelt, is the site's own ---- */
  {
    const as = (v) => O.orderHome(v === undefined ? {} : { ORDER_HOME: v });
    ok(as("book") === "book" && as("shadow") === "shadow", "M4a ORDER_HOME reads \"book\" and \"shadow\" as themselves: " + J([as("book"), as("shadow")]));
    const others = [undefined, "", "site", "Book", "BOOK", " book", "book ", "shadows", "Shadow", true, 1];
    const read = others.map(as);
    ok(read.every((h) => h === "site") && O.orderHome(null) === "site" && O.orderHome(undefined) === "site",
      "M4a any other ORDER_HOME, and none, is the site's own object: " + J(read));
  }

  /* ---- B. THE ROADS UNDER "book": every order request at the door, by the same address the object took; the old binding never asked ---- */
  {
    const door = recordingDoor(), old = tripwire(), env = { ORDER_HOME: "book", ORDERS_DOOR: door, ORDERBOOK: old };
    await tryIt(() => O.ordersOf(env, U1));
    const a = door.seen[0] || {};
    ok(door.seen.length === 1 && a.method === "POST" && a.path === "/orders" && J(a.body) === J({ u: U1 }) && !old.touched.length,
      "M4b under book a customer's orders are asked at the door, POST /orders with their account, and the Counter's own object is not asked: " + J({ seen: door.seen, old: old.touched }));
    door.seen.length = 0;
    await tryIt(() => O.allOrders(env, true));
    ok(door.seen.length === 1 && door.seen[0].path === "/orders" && !old.touched.length, "M4b under book every order is asked at the door: " + J(door.seen));
    door.seen.length = 0;
    const up = await tryIt(() => O.liveConnect(env, new Request("https://counter.test/live", { headers: { Upgrade: "websocket" } }), "c", U1));
    const l = door.seen[0] || {};
    ok(door.seen.length === 1 && l.method === "GET" && l.path === "/live" && l.query === "?as=c&u=" + U1 && l.upgrade === "websocket" && up.status === 200 && !old.touched.length,
      "M4b under book a customer's socket goes to the door as GET /live with its upgrade and the account the Counter proved: " + J({ seen: door.seen, status: up.status }));
    door.seen.length = 0;
    const dropped = await O.liveDrop(env, U1);
    ok(dropped === true && door.seen.length === 1 && door.seen[0].path === "/unlive" && J(door.seen[0].body) === J({ u: U1 }), "M4b under book a sign-out closes the sockets through the door: " + J(door.seen));
    door.seen.length = 0;
    const said = await tryIt(() => O.sayThread(env, U1, { text: "zq a line", rid: "zq-rid-0001" }));
    ok(!said.error && !said.threw && door.seen.length === 1 && door.seen[0].path === "/tsay" && door.seen[0].body.u === U1, "M4b under book a line of theirs is a move at the door: " + J(door.seen));
    /* the dump stays the Counter's own object's, whatever the switch says (D4: the door carries none) */
    const site = recordingSite(), door2 = recordingDoor();
    const d = await tryIt(() => O.orderDump({ ORDER_HOME: "book", ORDERS_DOOR: door2, ORDERBOOK: site }));
    const dumped = d instanceof Response ? await d.json() : d;
    ok(site.seen.length === 1 && site.seen[0].path === "/dump" && site.seen[0].method === "POST" && !door2.seen.length && dumped.dump === "site",
      "M4b under book the dump is still taken from the Counter's own object, never the door: " + J({ site: site.seen, door: door2.seen }));
    /* under anything else every road is the Counter's own object, and the door is not asked */
    for (const h of [undefined, "site", "shadow", "Book"]) {
      const s = recordingSite(), dr = recordingDoor(), e = Object.assign({ ORDERS_DOOR: dr, ORDERBOOK: s }, h === undefined ? {} : { ORDER_HOME: h });
      await tryIt(() => O.ordersOf(e, U1));
      await tryIt(() => O.liveConnect(e, new Request("https://counter.test/live", { headers: { Upgrade: "websocket" } }), "c", U1));
      ok(s.seen.length >= 1 && s.seen[0].path === "/orders" && !dr.seen.length, "M4b with ORDER_HOME " + J(h === undefined ? null : h) + " the orders are the Counter's own object's and the door is not asked: " + J({ site: s.seen, door: dr.seen }));
    }
  }

  /* ---- C. WHETHER A STORE IS BOUND reads the home's own binding, so an unbound home is refused in words, as an unbound store always was ---- */
  {
    const d = recordingDoor(), s = recordingSite();
    const cases = [
      [{ ORDER_HOME: "book" }, false], [{ ORDER_HOME: "book", ORDERS_DOOR: d }, true], [{ ORDER_HOME: "book", ORDERBOOK: s }, false],
      [{ ORDERS_DOOR: d }, false], [{ ORDERBOOK: s }, true], [{ ORDER_HOME: "shadow", ORDERS_DOOR: d }, false], [{ ORDER_HOME: "shadow", ORDERBOOK: s }, true]
    ];
    const got = cases.map(([e]) => O.onBook(e));
    ok(cases.every(([, want], i) => got[i] === want), "M4c a store is bound when the home's own binding is: " + J(got));
    const off = await O.sayThread({ ORDER_HOME: "book", ORDERBOOK: s }, U1, { text: "zq", rid: "zq-rid-0002" });
    ok(off.error === refusal("threadOff").error && off.status === 503 && !s.seen.length, "M4c under book with no door a line is refused in words and the Counter's own object is not asked: " + J(off));
  }

  /* ---- D. THE TEST ACCOUNTS' SIX GUARDS read the home's own binding too: with the door, each reaches it; without, each refuses as before ---- */
  {
    const U = TF.TEST_USER;
    const fixed = async () => {
      const kv = new KV();
      await kv.put("u:" + U, J({ u: U, test: true, wrap: { salt: "zq-salt-m4" } }));
      await kv.put(TF.fixKey(U), J({ v: TF.FIX_VERSION, salt: "zq-salt-m4", prices: { digest: "" }, claims: [], orders: [], pools: [] }));
      return kv;
    };
    /* with the door and NO old binding at all, so a guard that still read the old binding refuses here (the review's Low 6): each "with" half
       is then as much a check as its "without" half; a touch of the old binding throws, and tryIt reads the throw as no answer */
    const withDoor = async () => { const door = recordingDoor(); return { door, env: { ORDER_HOME: "book", ORDERS_DOOR: door, STMT: await fixed() } }; };
    const without = async () => ({ ORDER_HOME: "book", ORDERBOOK: recordingSite(), STMT: await fixed() });
    const reached = (door, op) => door.seen.some((x) => x.path === "/" + op);
    {
      const { door, env } = await withDoor(), r = await tryIt(() => TF.exampleAccount(env, U)), n = await tryIt(async () => TF.exampleAccount(await without(), U));
      ok(r.ok === true && reached(door, "fixture-account") && n.ok === false && n.error === "Acceptance claim storage is unavailable." && n.status === 503, "M4d exampleAccount reaches the door under book, and refuses with none: " + J({ r: r.ok, n, seen: door.seen.map((x) => x.path) }));
    }
    {
      const { door, env } = await withDoor(), r = await tryIt(() => TF.exampleReset(env, U)), n = await tryIt(async () => TF.exampleReset(await without(), U));
      ok(r.ok === true && reached(door, "fixture-reset") && n.ok === false && n.error === "Acceptance storage is unavailable." && n.status === 503, "M4d exampleReset reaches the door under book, and refuses with none: " + J({ r: r.ok, n, seen: door.seen.map((x) => x.path) }));
    }
    {
      const { door, env } = await withDoor(), r = await tryIt(() => TF.examplePlace(env, U, { product: "salt", qty: 1 })), n = await tryIt(async () => TF.examplePlace(await without(), U, { product: "salt", qty: 1 }));
      ok(reached(door, "fixture-account") && n.error === refusal("askStore").error && n.status === 503, "M4d examplePlace reaches the door under book, and refuses with none: " + J({ r: r.error || "ok", n, seen: door.seen.map((x) => x.path) }));
    }
    {
      const { door, env } = await withDoor(), r = await tryIt(() => TF.examplePools(env, U)), n = await tryIt(async () => TF.examplePools(await without(), U));
      ok(Array.isArray(r) && reached(door, "fixture-account") && Array.isArray(n) && !n.length, "M4d examplePools reaches the door under book, and answers none with none: " + J({ seen: door.seen.map((x) => x.path) }));
    }
    {
      const { door, env } = await withDoor(), r = await tryIt(() => TF.exampleJoin(env, U, "zq-pool", { units: 1 })), n = await tryIt(async () => TF.exampleJoin(await without(), U, "zq-pool", { units: 1 }));
      ok(reached(door, "fixture-account") && n.error === O.POOL_NO_BOOK && n.status === 503, "M4d exampleJoin reaches the door under book, and refuses with none: " + J({ r: r.error || "ok", n, seen: door.seen.map((x) => x.path) }));
    }
    {
      const { door, env } = await withDoor(), r = await tryIt(() => TF.exampleDeskSay(env, U, { message: "zq" })), n = await tryIt(async () => TF.exampleDeskSay(await without(), U, { message: "zq" }));
      ok(reached(door, "fixture-thread") && n.error === refusal("threadOff").error && n.status === 503, "M4d exampleDeskSay reaches the door under book, and refuses with none: " + J({ r: r.error || "ok", n, seen: door.seen.map((x) => x.path) }));
    }
  }

  /* ---- E. END TO END: the Counter's code under "book" through the real door into the Desk's Book, read off the Book's own database ---- */
  const deskWith = (counter) => {
    const state = H.objectState(), stand = new DoorBook(state, counter);
    const door = { asked: 0, fetch: (u, init) => { door.asked++; return OrdersDoor.fetch(asReq(u, init), stand.desk); } };
    return { state, stand, door };
  };
  const rows = (st, t, u) => st.db.prepare("SELECT COUNT(*) AS n FROM \"" + t + "\" WHERE u = ?").get(u).n;
  {
    const old = tripwire(), counter = { ORDER_HOME: "book", ORDERBOOK: old, STMT: new KV() };
    const { state, stand, door } = deskWith(counter);
    counter.ORDERS_DOOR = door;
    const said = await tryIt(() => O.sayThread(counter, U1, { text: "zq-line-through-the-door", rid: "zq-rid-0003" }));
    await stand.settle();
    const lines = (said.thread && said.thread.msgs) || [];
    ok(!said.error && !said.threw && lines.some((m) => m.text === "zq-line-through-the-door") && rows(state, "thr", U1) === 1 && rows(state, "ev", U1) >= 1 && door.asked >= 1 && !old.touched.length,
      "M4e under book a line of theirs lands in the Desk's Book through the door, read off the Book's own database, and the Counter's own object is not asked: " + J({ error: said.error, thr: rows(state, "thr", U1), ev: rows(state, "ev", U1), asked: door.asked, old: old.touched }));
    const back = await tryIt(() => O.threadOf(counter, U1));
    ok(!!back && Array.isArray(back.msgs) && back.msgs.some((m) => m.text === "zq-line-through-the-door"), "M4e under book the line is read back through the door: " + J(back && back.msgs));
    const ping = await O.doorPing(counter);
    ok(ping.ok === true && ping.from === "book" && ping.status === 200 && typeof ping.ms === "number", "M4e the door answers the ping from the Book: " + J(ping));
    const site = Object.assign({}, counter, { ORDER_HOME: "site" }), pingSite = await O.doorPing(site);
    ok(pingSite.ok === true && pingSite.from === "book", "M4e the ping asks the door whatever ORDER_HOME says: " + J(pingSite));
  }
  {
    /* the same line under "site" lands in the Counter's own object, and the Book is not asked */
    const sst = H.objectState(), sob = new SiteBook(sst, {});
    let siteAsked = 0;
    const counter = { ORDER_HOME: "site", STMT: new KV(), ORDERBOOK: { idFromName: (n) => ({ name: n }), get: () => ({ fetch: (u, init) => { siteAsked++; return sob.fetch(asReq(u, init)); } }) } };
    const { state, door } = deskWith(counter);
    counter.ORDERS_DOOR = door;
    const said = await tryIt(() => O.sayThread(counter, U2, { text: "zq-line-at-home", rid: "zq-rid-0004" }));
    ok(!said.error && !said.threw && rows(sst, "thr", U2) === 1 && siteAsked >= 1 && door.asked === 0 && rows(state, "thr", U2) === 0,
      "M4e under site a line of theirs lands in the Counter's own object and the door is not asked: " + J({ error: said.error, thr: rows(sst, "thr", U2), siteAsked, asked: door.asked }));
  }
  {
    /* a customer's socket under "book" through the REAL door to a recording Book namespace (the review's Low 4): what reaches live-site is the
       request as the Counter made it, a GET to /live with its upgrade and the account the Counter proved, and nothing reaches the book object */
    const reached = [];
    const bookNs = { idFromName: (n) => ({ name: n }), get: (id) => ({ fetch: async (u, init) => {
      const r = asReq(u, init), url = new URL(r.url);
      reached.push({ to: id && id.name, method: r.method, path: url.pathname, query: url.search, upgrade: r.headers.get("Upgrade") });
      return new Response("upgraded at live-site", { status: 200 });
    } }) };
    const env = { ORDER_HOME: "book", ORDERS_DOOR: { fetch: (u, init) => OrdersDoor.fetch(asReq(u, init), { BOOK: bookNs }) } };
    const up = await tryIt(() => O.liveConnect(env, new Request("https://counter.test/live", { headers: { Upgrade: "websocket" } }), "c", U1));
    const at = reached[0] || {};
    ok(reached.length === 1 && at.to === LIVE_SITE_NAME && at.method === "GET" && at.path === "/live" && at.query === "?as=c&u=" + U1 && at.upgrade === "websocket" && up.status === 200,
      "M4e under book a customer's socket passes the real door to live-site as GET /live with its upgrade and the proved account, and no other object is asked: " + J({ reached, status: up.status }));
  }

  /* ---- F. THE PING NEVER THROWS, and is true only on the Book's own word ---- */
  {
    const none = await O.doorPing({});
    ok(none.ok === false && none.error === "no door is bound", "M4f with no door bound the ping says so: " + J(none));
    const notBook = await O.doorPing({ ORDERS_DOOR: recordingDoor({ ping: { ok: true, from: "site" } }) });
    ok(notBook.ok === false, "M4f an answer that is not the Book's is no answer: " + J(notBook));
    const shut = await O.doorPing({ ORDERS_DOOR: { fetch: (u, init) => OrdersDoor.fetch(asReq(u, init), {}) } });
    ok(shut.ok === false && shut.status === 503 && shut.error === "the orders are not here", "M4f a Desk with no Book answers the ping as the door words it: " + J(shut));
    let threw = null, broke;
    try { broke = await O.doorPing({ ORDERS_DOOR: { fetch: async () => { throw new Error("zq the binding is gone"); } } }); } catch (e) { threw = e; }
    ok(!threw && broke.ok === false && /zq the binding is gone/.test(broke.error), "M4f a door that throws is an answer, never a throw: " + J({ broke, threw: threw && String(threw) }));
    const words = await O.doorPing({ ORDERS_DOOR: { fetch: async () => new Response("not json", { status: 200 }) } });
    ok(words.ok === false && words.status === 200, "M4f an answer that is not JSON is no answer: " + J(words));
    /* A DOOR THAT NEVER ANSWERS is answered by the clock (the review's Medium 1): raced here against 2 s of the test's own, so a ping with no
       limit fails this check rather than holding the run */
    const never = { fetch: () => new Promise(() => {}) };
    const t0 = Date.now(), late = await Promise.race([O.doorPing({ ORDERS_DOOR: never }, 50), new Promise((res) => setTimeout(() => res({ held: true }), 2000))]);
    ok(late.ok === false && /did not answer within 50 ms/.test(late.error || "") && Date.now() - t0 < 1500, "M4f a door that never answers is no answer once the limit passes: " + J(late));
    ok(Number.isInteger(O.DOOR_PING_MS) && O.DOOR_PING_MS >= 1000 && O.DOOR_PING_MS <= 10000, "M4f the ping's own limit is a few seconds, well inside the hour: " + O.DOOR_PING_MS);
  }

  /* ---- G. SALT ADMIN'S ROUTE: his alone, a GET, the ping's answer as it came ---- */
  {
    const counter = { ORDER_HOME: "site", STMT: new KV() };
    const { stand, door } = deskWith(counter);
    counter.ORDERS_DOOR = door;
    const P = "/all/maker/orders-door", ask = (method, who) => handleMaker(new Request("https://counter.test" + P, { method }), counter, P, who);
    const r = await ask("GET", OWNER), b = await r.json();
    ok(!!OWNER.email && r.status === 200 && b.ok === true && b.from === "book" && door.asked === 1, "M4g Salt Admin's GET /all/maker/orders-door is answered by the Book through the door: " + J({ status: r.status, b, asked: door.asked }));
    const other = await ask("GET", { email: "someone@zq.invalid" }), posted = await ask("POST", OWNER);
    ok(other.status === 403 && posted.status === 405 && door.asked === 1, "M4g anyone else is refused and a POST is not a ping, and neither reaches the door: " + J({ other: other.status, posted: posted.status, asked: door.asked }));
    const bare = { ORDER_HOME: "site", STMT: new KV() }, nr = await handleMaker(new Request("https://counter.test" + P), bare, P, OWNER), nb = await nr.json();
    ok(nr.status === 503 && nb.ok === false && nb.error === "no door is bound", "M4g with no door bound his route says so: " + J({ status: nr.status, nb }));
    await stand.settle();
  }

  /* ---- H. THE CRON ASKS THE DOOR EVERY HOUR and logs its answer as one line, before the chase's slot return ---- */
  {
    const counter = (await import("../stmt/worker.js")).default;
    const tick = async (env, when) => {
      const logs = [], was = console.log, waits = [];
      console.log = (...a) => logs.push(a.join(" "));
      try { await counter.scheduled({ scheduledTime: Date.parse(when) }, env, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits); }
      finally { console.log = was; }
      return logs;
    };
    const sst = H.objectState(), sob = new SiteBook(sst, {});
    const siteNs = { idFromName: (n) => ({ name: n }), get: () => ({ fetch: (u, init) => sob.fetch(asReq(u, init)) }) };
    const door = recordingDoor();
    /* 02:30 in Kuala Lumpur: no chase slot, so the tick returns at the slot */
    const logs = await tick({ STMT: new KV(), ORDERBOOK: siteNs, ORDERS_DOOR: door }, "2026-12-22T18:30:00Z");
    const line = logs.find((l) => l.startsWith("orders door: "));
    let said = null;
    try { said = line ? JSON.parse(line.slice("orders door: ".length)) : null; } catch (e) { said = null; }
    ok(door.seen.length === 1 && door.seen[0].path === "/ping" && door.seen[0].method === "POST" && said && said.ok === true && said.from === "book",
      "M4h the hourly tick asks the door once and logs its answer as one line: " + J({ seen: door.seen, line }));
    const bare = await tick({ STMT: new KV(), ORDERBOOK: siteNs }, "2026-12-22T18:30:00Z");
    const bl = bare.find((l) => l.startsWith("orders door: "));
    ok(!!bl && /"ok":false/.test(bl) && /no door is bound/.test(bl) && !bare.some((l) => /^orders door FAILED/.test(l)), "M4h with no door bound the tick logs that as its answer, never as a failure: " + J(bare));
    /* A BOOK THAT DOES NOT ANSWER NEVER HOLDS THE REST OF THE TICK (the review's Medium 1): the ping is a wait of its own, so while the door is
       held every other wait the tick made has settled; let the door go and the ping's line follows */
    let release = null;
    const held = { asked: 0, fetch: () => { held.asked++; return new Promise((res) => { release = () => res(Response.json({ ok: true, from: "book" })); }); } };
    const hlogs = [], was = console.log, waits = [];
    console.log = (...a) => hlogs.push(a.join(" "));
    let settled = [];
    try {
      await counter.scheduled({ scheduledTime: Date.parse("2026-12-22T18:30:00Z") }, { STMT: new KV(), ORDERBOOK: siteNs, ORDERS_DOOR: held }, { waitUntil: (p) => waits.push(p) });
      const marks = waits.map(() => false);
      waits.forEach((p, i) => p.then(() => { marks[i] = true; }, () => { marks[i] = true; }));
      for (let i = 0; i < 40 && marks.filter(Boolean).length < waits.length - 1; i++) await new Promise((res) => setTimeout(res, 25));
      settled = marks.slice();
      const before = hlogs.some((l) => l.startsWith("orders door: "));
      if (release) release();
      await Promise.race([Promise.all(waits), new Promise((res) => setTimeout(res, 2000))]);
      settled.push(before);
    } finally { console.log = was; }
    const pingLine = hlogs.find((l) => l.startsWith("orders door: ")) || "";
    ok(held.asked === 1 && waits.length >= 2 && settled.slice(0, waits.length).filter(Boolean).length === waits.length - 1 && settled[waits.length] === false && /"ok":true/.test(pingLine),
      "M4h while the door is held every other wait of the tick settles, and the ping's line comes once the door answers: " + J({ waits: waits.length, settled, asked: held.asked, pingLine }));
  }

  /* ---- I. THE FILES: the old binding named only by home's own two lines; the door bound; the switch shipped as "site"; the Desk first ---- */
  {
    const found = bindingLines();
    const want = ["stmt/orders.js", "src/ob/orders.js"].flatMap((f) => SITE_LINES.map((t) => f + " " + t));
    const got = found.map((x) => x.file + " " + x.text);
    ok(got.length === want.length && want.every((w) => got.includes(w)),
      "M4i no shipped code names the old binding but home's own two lines in stmt/orders.js and its copy (M8 removes the binding): " + J(found.filter((x) => !want.includes(x.file + " " + x.text))));
    const desk = jsonc(readFileSync(join(REPO, "wrangler.jsonc"), "utf8")), site = jsonc(readFileSync(join(REPO, "wrangler.stmt.jsonc"), "utf8"));
    const bound = (site.services || []).filter((s) => s.binding === "ORDERS_DOOR");
    ok(bound.length === 1 && bound[0].service === desk.name && bound[0].entrypoint === "OrdersDoor",
      "M4i the Counter binds the Desk's OrdersDoor as ORDERS_DOOR: " + J(bound));
    const deskMain = await import("../" + desk.main);
    ok(deskMain.OrdersDoor === OrdersDoor, "M4i the Desk's main module exports the door the Counter is bound to: " + desk.main);
    /* M5 moved both to "shadow", where the Counter's own object still serves (test/one-object-m5.mjs holds the value itself); only M6 ships "book" */
    ok(desk.vars && site.vars && desk.vars.ORDER_HOME === site.vars.ORDER_HOME && ["site", "shadow"].includes(site.vars.ORDER_HOME),
      "M4i both Workers ship one ORDER_HOME, and never \"book\" before the flip: " + J([desk.vars && desk.vars.ORDER_HOME, site.vars && site.vars.ORDER_HOME]));
    ok(((site.durable_objects && site.durable_objects.bindings) || []).some((b) => b.name === "ORDERBOOK" && b.class_name === "OrderBook"),
      "M4i the Counter keeps its own object bound until M8");
    const wf = readFileSync(join(REPO, ".github", "workflows", "cloud-commit.yml"), "utf8");
    const deskAt = wf.search(/run: npx wrangler deploy\s*\n/), siteAt = wf.indexOf("npx wrangler deploy -c wrangler.stmt.jsonc");
    ok(deskAt > 0 && siteAt > deskAt, "M4i the chain's file names the Desk's deploy step before the Counter's (read by place in the file, not off a run), so the door is there before its binding: " + J({ deskAt, siteAt }));
  }
}
