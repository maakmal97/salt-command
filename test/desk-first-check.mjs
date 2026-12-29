/* test/desk-first-check.mjs: THE DESK'S FIRST LOOK FOR THE LIVE BOOK, AND THE BOOK IT KEEPS (29 Dec 2026).
 * Until that day every open waited ten seconds: the look taken at the page's load ran before the ping had said this is the cloud desk, asked nothing, and the next was the poll's. No check saw it, because
 * every one set SALT_CLOUD before the page loaded. SO THE BUILT DESK IS OPENED HERE AS A PHONE OPENS IT: the ping answers after the load, and nothing advances a timer.
 *   F1  the look is taken when the ping answers, once, and the live socket opens then
 *   F2  what was read is kept with its time and builds; the next open draws it first, says its time, asks again, and gives way to the answer
 *   F3  a kept book that is not this build's, whole, or no older is refused, and one never stands over a live answer
 *   F4  a new build waits for the read, and what it opens on is kept before the page goes
 *   F5  the words: checking, no answer, live; a refused key clears the store; a desk with no key keeps and says nothing
 *   F6  a phone's own roads: a look, a ping or a read lost to its network, a return inside a read, hours away, a read that hangs, a slow store
 * Every assertion is red under its own mutation (test/desk-first-check.mutations.json). */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LIVE_BOOK } from "./frozen.mjs";

const J = JSON.stringify, nap = (ms) => new Promise((r) => setTimeout(r, ms));
const never = (signal) => new Promise((_, no) => signal.addEventListener("abort", () => no(new Error("aborted"))));   /* a connection that died: nothing until the ask is given up */
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await nap(10); } return false; };

/* one store of records under their keys, answered a moment later; `box.hang` never answers, `box.late` answers after that many ms */
export function storeOf(box) {
  const copy = (v) => (v === undefined ? undefined : JSON.parse(J(v)));
  return { open() {
    const q = {}; box.opens = (box.opens || 0) + 1;
    if (box.hang) return q;
    setTimeout(() => {
      q.result = { createObjectStore() {}, close() {}, transaction(n, mode) {
        const x = {}, work = [];
        x.objectStore = () => ({ get: (k) => { const g = {}; work.push(() => { g.result = copy(box.v[k]); }); return g; },
          put: (v, k) => { const c = copy(v); work.push(() => { box.v[k] = c; box.log.push("keep " + k); }); }, clear: () => { work.push(() => { box.v = {}; box.log.push("clear"); }); } });
        setTimeout(() => { if (mode === "readwrite" || work.length) work.forEach((f) => f()); x.oncomplete(); }, 0);
        return x;
      } };
      if (q.onupgradeneeded) q.onupgradeneeded();
      q.onsuccess();
    }, box.late || 0);
    return q;
  } };
}

export async function run({ ok, root }) {
  const { JSDOM, VirtualConsole } = await import("jsdom");
  const built = readFileSync(join(root, "public", "desk.html"), "utf8"), BUILD = /var SALT_BUILD_ID="([0-9a-f]{16})"/.exec(built)[1];
  const base = JSON.parse(readFileSync(LIVE_BOOK, "utf8")); delete base.NOTES;
  const bookAt = (stock) => Object.assign(JSON.parse(J(base)), { STATED_STOCK: stock });
  const wins = [];
  /* the built desk, opened. `s` is the server: rev, stock, id (the build /rev names), slow (ms before the Book answers), book (its status), drop
     ({rev, ping: how many are lost first}, bare: how many /rev answers carry no revision), hello (the socket's). `fast` runs every wait of ten seconds or more twenty times over */
  const open = async (s, box, key = "k-fixture", fast = false) => {
    const t = { asked: [], socks: [], paces: [], loadAt: 0, pingAt: 0, first: null };
    const at = (p) => t.asked.filter((x) => x.p === p);
    const dom = new JSDOM(s.page || built, { url: "https://salt-command.example/", runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: new VirtualConsole(),
      beforeParse(w) {
        const m = new Map(key ? [["saltWriteKey", key]] : []);
        const stub = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } };
        for (const k of ["localStorage", "sessionStorage"]) Object.defineProperty(w, k, { value: stub, configurable: true });
        w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
        w.scrollTo = () => {}; w.HTMLCanvasElement.prototype.getContext = () => null;
        w.WebSocket = class { constructor(u) { t.socks.push(String(u)); if (s.hello) real(() => this.onmessage({ data: '{"k":"hello"}' }), 20); } send() {} close() {} };
        const real = w.setTimeout.bind(w), every = w.setInterval.bind(w), gone = (k) => !!s.drop && s.drop[k] > 0 && s.drop[k]-- > 0;
        Object.defineProperty(w.document, "hidden", { get: () => !!s.hidden, configurable: true });
        w.setInterval = (f, ms, ...x) => { if (ms === 10000 || ms === 60000) t.paces.push(ms); return every(f, fast && ms >= 10000 ? ms / 20 : ms, ...x); };
        if (fast) w.setTimeout = (f, ms, ...x) => real(f, ms >= 10000 ? ms / 20 : ms, ...x);
        if (box === "throws") Object.defineProperty(w, "indexedDB", { get() { throw new Error("denied"); } }); else if (box) w.indexedDB = storeOf(box);
        /* a store that hangs, with its own two second limit gone too: only the first draw's hold is left to free the Desk */
        if (box && box.hang) { w.setTimeout = (f, ms, ...x) => (ms === 2000 ? 0 : real(f, ms, ...x)); }
        w.addEventListener("load", () => { t.loadAt = Date.now(); });
        w.fetch = async (path, init) => {
          const p = String(path); t.asked.push({ p, t: Date.now() });
          const say = (b, status = 200) => ({ ok: status === 200, status, json: async () => b, text: async () => J(b) });
          if (p === "queue/ping") { while (!t.loadAt) await nap(5); await nap(150); if (gone("ping")) throw new Error("no network"); if (gone("pingHung")) await never(init.signal); t.pingAt = Date.now(); return say({ ok: true, cloud: true }); }
          if (p === "rev") { await nap(s.revSlow || 0); if (gone("rev")) throw new Error("no network"); return say({ ok: true, v: "v9", id: s.id || BUILD, ...(gone("bare") ? {} : { rev: s.rev }) }); }
          if (p === "book/page") { await (s.hung ? never(init.signal) : nap(s.slow || 20)); if (gone("book")) throw new Error("no network"); if (box && box.log) box.log.push("answer"); return s.book ? say({ ok: false }, s.book) : say({ ok: true, v: "v9", stamped: "", at: "", rev: s.rev, booked: [], book: bookAt(s.stock) }); }
          return say({ ok: false }, 404);
        };
      } });
    const w = dom.window; wins.push(w); t.w = w; t.at = at;
    t.read = () => ({ stock: w.eval("BOOK_STATED"), rev: w.eval("BOOK_REV"), words: w.document.querySelector("#meta .dhupd").textContent, kick: w.document.getElementById("deskKick").textContent, role: w.document.getElementById("deskRole").textContent.trim() });
    w.saltFresh = () => { t.busy = w.eval("bookBusy"); if (box) box.log.push("reload"); t.fresh = (t.fresh || 0) + 1; };
    t.drawn = await until(() => w.document.getElementById("sec-today").innerHTML !== ""); t.first = t.read();
    return t;
  };
  const clock = "\\d\\d:\\d\\d KL", box = { v: {}, log: [] };
  try {
    /* F1, and the first half of F2: a device that has kept nothing */
    const a = await open({ rev: 7, stock: 41.5 }, box);
    ok(a.first.rev === null && new RegExp("^updated (\\d\\d [A-Z][a-z]{2}( \\d{4})?, )?" + clock + ", checking$").test(a.first.words) && a.first.kick === "U" + a.first.words.slice(1),
      "F5.1 before the live Book has answered the Desk says how old its figures are, on the row and over the title, and never Live: " + J(a.first));
    const mark = new Date(Date.parse(base.QUEUE_COMMITTED) + 8 * 36e5).toISOString().slice(11, 16);
    ok(a.first.words.includes(mark + " KL"), "F5.2 the book built into the page is good to its own mark, not to the version's stamp: " + J([a.first.words, mark]));
    ok(await until(() => a.at("rev").length > 0, 3000) && a.pingAt > a.loadAt && a.at("rev")[0].t - a.pingAt < 1000, "F1.1 the ping answers after the load, and the Book's revision is asked for then, not at the next poll: " + J([a.loadAt && a.pingAt - a.loadAt, a.at("rev").map((x) => x.t - a.pingAt)]));
    ok(await until(() => a.w.eval("BOOK_REV") === 7, 3000) && a.read().stock === 41.5, "F1.2 and the live Book is on screen: " + J(a.read()));
    ok(a.socks.length === 1 && /\/live$/.test(a.socks[0]), "F1.3 the live socket opens with it: " + J(a.socks));
    a.w.saltOnline(); a.w.dispatchEvent(new a.w.Event("load")); await nap(60);
    ok(a.at("rev").length === 1 && a.at("book/page").length === 1 && a.socks.length === 1, "F1.4 once only, however often it is called: " + J([a.at("rev").length, a.at("book/page").length, a.socks.length]));
    ok(new RegExp("^updated " + clock + "$").test(a.read().words) && /^Live \d\d:\d\d/.test(a.read().kick) && a.read().role === "Live", "F5.3 live, the row says the time it was last known to be so, and the row and the title say Live: " + J(a.read()));
    await until(() => box.v.seen);
    ok(box.v.book && box.v.book.book.STATED_STOCK === 41.5 && box.v.seen.rev === 7 && J(box.v.seen.builds) === J([BUILD, BUILD]) && Math.abs(Date.now() - box.v.seen.at) < 20000, "F2.1 what was read is kept, with its time and the builds it may be drawn on: " + J(box.v.seen));

    /* F2: the next open, the Book having moved and answering slowly */
    box.v.seen.at = Date.now() - 3 * 60000; const at3 = new Date(box.v.seen.at + 8 * 36e5).toISOString().slice(11, 16); box.log.length = 0;
    const b = await open({ rev: 8, stock: 52, slow: 400 }, box);
    ok(b.first.stock === 41.5 && b.first.words.includes(at3 + " KL, checking") && b.first.rev === null, "F2.2 a refresh opens on the last live figures, with their time, and takes no revision from them: " + J([b.first, at3]));
    ok(await until(() => b.pingAt && b.read().role !== "Read only", 3000) && b.w.eval("BOOK_REV") === null && b.read().role === "Not live", "F5.7 the cloud has answered and the Book has not: the row says Not live: " + J(b.read()));
    ok(await until(() => b.w.eval("BOOK_REV") === 8, 4000) && b.at("book/page").length === 1 && b.read().stock === 52, "F2.3 the live Book is asked for all the same and stands in their place: " + J(b.read()));

    /* F3 */
    const take = (k, rev = "null", before = "") => b.w.eval("(k=>{const r=BOOK_REV,s=BOOK_SEEN;BOOK_REV=" + rev + ";" + before + "try{return bookKeptTake(k);}finally{BOOK_REV=r;BOOK_SEEN=s;}})").call(b.w, k && JSON.parse(J(k)));
    await until(() => box.v.seen.rev === 8); const good = JSON.parse(J(box.v)), but = (f) => { const k = JSON.parse(J(good)); f(k); return take(k); };
    ok(take(good) === true, "F3.1 the kept book as written is taken");
    const no = { "another build's": but((k) => { k.seen.builds = ["0000000000000000"]; }), "a time to come": but((k) => { k.seen.at = Date.now() + 9e5; }), "another revision's": but((k) => { k.seen.rev = 3; }), "a shape to come": but((k) => { k.seen.v = 2; }),
      "older than the page": but((k) => { k.book.book.QUEUE_COMMITTED = "2000-01-01T00:00:00.000Z"; }), "half a book": but((k) => { delete k.book.book.sales; }), "no book": but((k) => { delete k.book; }), nothing: take(null) };
    for (const [n, r] of Object.entries(no)) ok(r === false, "F3.2 " + n + " is refused: " + J(r));
    ok(take(good, "9") === false, "F3.3 and none is taken once a live answer has landed");

    /* F4: a new build, with the Book moved and then not */
    box.log.length = 0; const srv = { rev: 9, stock: 60, id: "abcdefabcdef0123", slow: 60 };
    const c = await open(srv, box);
    ok(await until(() => c.fresh > 0, 4000) && J(box.log.filter((x) => x !== "keep seen")) === J(["answer", "keep book", "reload"]) && J(box.v.seen.builds) === J([BUILD, "abcdefabcdef0123"]),
      "F4.1 a new build waits until the Book is read and kept for it, and then loads: " + J([box.log, box.v.seen.builds]));
    srv.id = "fedcbafedcba3210"; box.log.length = 0; const n0 = c.fresh; c.w.document.dispatchEvent(new c.w.Event("visibilitychange"));
    ok(await until(() => c.fresh > n0, 4000) && J(box.log) === J(["keep seen", "reload"]) && box.v.seen.builds[1] === "fedcbafedcba3210", "F4.2 with the Book not moved nothing is read again, and the kept one is named for the new build first: " + J([box.log, box.v.seen.builds]));
    srv.rev = 10; srv.book = 503; srv.id = "abababababababab"; box.log.length = 0; const n1 = c.fresh; c.w.document.dispatchEvent(new c.w.Event("visibilitychange"));
    ok(await until(() => c.fresh > n1, 4000), "F4.3 a read that fails does not hold the new build back: " + J(box.log));
    ok(/, no answer$/.test(c.read().words) && /, no answer$/.test(c.read().kick) && c.read().role === "Not live", "F5.4 and the Desk says it had no answer and is not live, with the time its figures are good to: " + J(c.read()));

    const again = (x) => x.w.document.dispatchEvent(new x.w.Event("visibilitychange")), n2 = c.fresh; again(c); await nap(300); const held = c.fresh;
    c.w.eval("sessionStorage.setItem('saltFreshFor','abababababababab '+(Date.now()-10001))"); again(c);
    ok(held === n2 && await until(() => c.fresh === n2 + 1, 3000), "F4.4 a reload that brought the old build back is not made twice within ten seconds, and is after: " + J([n2, held, c.fresh]));

    /* F5: a refused key, and none */
    const d = await open({ rev: 11, stock: 70, book: 401 }, box);
    ok(await until(() => !box.v.book, 4000) && await until(() => /, no answer$/.test(d.read().words), 2000), "F5.5 a refused key clears what this device keeps: " + J([Object.keys(box.v), d.read()]));
    const bare = { v: JSON.parse(J(good)), log: [] }, e = await open({ rev: 12, stock: 80 }, bare, ""); await until(() => e.pingAt, 4000); await until(() => e.at("rev").length, 2000); await nap(60);
    ok(e.read().stock === base.STATED_STOCK && !e.at("book/page").length && !bare.log.length && !bare.opens && !/checking|no answer/.test(e.read().words) && !/Updated/.test(e.read().kick), "F5.6 with no write key nothing kept is opened, drawn or written, and the words are the stamp's: " + J([e.read(), bare.log, bare.opens || 0]));

    /* a store that hangs holds the first draw for a quarter of a second and no more */
    const h = await open({ rev: 13, stock: 90 }, { v: {}, log: [], hang: true });
    ok(h.drawn && h.first.stock === base.STATED_STOCK && await until(() => h.w.eval("BOOK_REV") === 13, 4000), "F2.4 a store that never answers holds neither the first draw nor the live Book: " + J([h.drawn, h.first]));

    /* F6 */
    const live = (x, rev) => x.w.eval("BOOK_REV") === rev, says = (x, re) => re.test(x.read().words) && re.test(x.read().kick) && x.read().role !== "Live";
    for (const [n, drop] of [["a look lost to the network", { rev: 1 }], ["a look answered with no revision", { bare: 1 }], ["a read lost to the network", { book: 1 }]]) {
      const srv6 = { rev: 20, stock: 33, hello: true, drop }, x = await open(srv6, { v: {}, log: [] }, undefined, true);
      ok(await until(() => says(x, /, no answer$/), 3000) && x.socks.length === 1 && !x.paces.includes(60000) && await until(() => live(x, 20), 3000), "F6.1 " + n + " is taken again in ten seconds, not at the socket's slow pace: " + J([x.paces, x.read()]));
      ok(await until(() => x.paces.at(-1) === 60000, 2000) && x.read().role === "Live", "F6.1 and once the Book has answered the pace is the socket's: " + J([x.paces, x.read().role]));
      if (!("rev" in drop)) continue;
      const k = x.paces.length; srv6.drop = { rev: 1 }; again(x);
      ok(await until(() => x.paces[k] === 10000, 2000) && await until(() => x.paces.at(-1) === 60000 && x.read().role === "Live", 3000), "F6.1 a later look lost brings the ten seconds back until the Book has answered: " + J(x.paces.slice(k - 1)));
    }
    const p = await open({ rev: 21, stock: 34, drop: { ping: 1 } }, { v: {}, log: [] }, undefined, true);
    ok(await until(() => says(p, /, no answer$/), 3000) && await until(() => live(p, 21), 4000) && p.at("queue/ping").length === 2 && p.socks.length === 1, "F6.2 a ping lost to the network is sent again, once, and the Desk goes live: " + J([p.at("queue/ping").length, p.at("rev").length, p.read()]));

    const ps = { rev: 27, stock: 41, drop: { ping: 1 }, hidden: true }, ph = await open(ps, { v: {}, log: [] }, undefined, true); await until(() => ph.at("queue/ping").length); await nap(1300);
    const away = ph.at("queue/ping").length; ps.hidden = false; ps.drop.pingHung = 1;
    ok(away === 1 && await until(() => ph.at("queue/ping").length === 2, 2000) && await until(() => live(ph, 27), 5000) && ph.at("queue/ping").length === 3, "F6.2 never while the Desk is out of sight, and one that hangs is given up and sent again: " + J([away, ph.at("queue/ping").length, ph.read()]));

    const undated = built.replace("const QUEUE_COMMITTED=" + J(base.QUEUE_COMMITTED), 'const QUEUE_COMMITTED=""'), um = await open({ rev: 30, stock: 42, drop: { ping: 1 }, page: undated }, { v: {}, log: [] }, undefined, true);
    ok(undated !== built && /^updated \d\d [A-Z][a-z]{2} \d{4}, \d\d:\d\d KL, checking$/.test(um.first.words) && await until(() => live(um, 30), 4000), "F6.10 a built-in book whose mark is no date is dated by the version's stamp, and a lost ping is still sent again: " + J([um.first, um.read()]));

    const g = { rev: 22, stock: 35, slow: 700 }, gb = { v: {}, log: [] }, x = await open(g, gb);
    await until(() => x.at("book/page").length); g.id = "aaaabbbbccccdddd"; again(x); await nap(200); const cutShort = x.fresh || 0;
    ok(!cutShort && await until(() => x.fresh === 1, 4000) && x.at("book/page").length === 1 && J(gb.log.filter((e) => e !== "keep seen")) === J(["answer", "keep book", "reload"]) && gb.v.seen.builds[1] === g.id, "F6.3 a second look inside the read waits for it, and the build only it was told of is named before the page goes: " + J([cutShort, gb.log, gb.v.seen]));
    g.id = BUILD; g.rev = 23; g.stock = 36; again(x);
    ok(await until(() => says(x, /, checking$/), 2000) && x.read().stock === 35 && await until(() => live(x, 23) && x.read().role === "Live", 4000), "F6.4 the Book has moved on: the Desk is not Live until the read lands: " + J(x.read()));
    x.w.eval("BOOK_SEEN=Date.now()-3*36e5;deskFigures()"); g.revSlow = 300; again(x); const back = x.read();
    ok(/, checking$/.test(back.words) && /, checking$/.test(back.kick) && back.role === "Not live" && await until(() => x.read().role === "Live", 4000), "F6.5 back after three hours the Desk says of when its figures are, from the first moment, and Live once it has asked: " + J([back, x.read()]));

    const m0 = x.at("book/page").length, l0 = x.at("rev").length; g.rev = 28; g.revSlow = 0; again(x); await until(() => x.at("book/page").length > m0); again(x); await until(() => x.at("rev").length === l0 + 2); await nap(60); g.rev = 29;
    ok(await until(() => live(x, 29), 4000) && (await nap(900), x.at("book/page").length === m0 + 1) && x.read().role === "Live", "F6.9 a look that waited out a read which brought a newer Book than it was told of reads nothing more: " + J([m0, x.at("book/page").length]));

    const hs = { rev: 24, stock: 37, hung: true, id: "eeee0000eeee0000" }, y = await open(hs, { v: {}, log: [] }, undefined, true);
    ok(await until(() => y.fresh === 1, 4000) && y.busy === true, "F6.6 a read that hangs holds a new build back ten seconds and no more, not until the read is given up: " + J([y.fresh || 0, y.busy]));
    ok(await until(() => y.at("book/page").length > 1, 6000), "F6.6 and it is given up, so the next look can read: " + y.at("book/page").length);
    const tw = await open({ rev: 31, stock: 43, hello: true, id: "dddd0000dddd0000" }, { v: {}, log: [] }, undefined, true); await until(() => tw.fresh === 1 && live(tw, 31)); const p0 = tw.paces.length; again(tw);
    ok(await until(() => tw.paces.slice(p0).includes(10000), 3000) && tw.fresh === 1 && tw.read().role === "Live", "F4.5 with the socket up, a reload that brought the old build back is tried again in ten seconds and not a minute: " + J([tw.paces, tw.fresh, tw.read().role]));

    const lb = { v: JSON.parse(J(good)), log: [], late: 500 }; const z = await open({ rev: 25, stock: 38, slow: 3000 }, lb); let draws = 0; const render = z.w.render; z.w.render = () => { draws++; return render(); };
    ok(z.first.stock === base.STATED_STOCK && await until(() => z.read().stock === good.book.book.STATED_STOCK, 2500) && draws === 1 && z.w.eval("BOOK_REV") === null && await until(() => live(z, 25), 6000), "F6.7 a store slower than a quarter of a second does not hold the first draw, and its book is drawn when it comes: " + J([z.first.stock, draws, z.read()]));
    const u = await open({ rev: 26, stock: 39 }, "throws");
    ok(u.drawn && await until(() => live(u, 26), 4000), "F6.8 a browser that throws on the store's name still opens and goes live: " + J([u.drawn, u.read()]));
  } finally { for (const w of wins) { try { w.close(); } catch (e) { /* best effort */ } } }
}
