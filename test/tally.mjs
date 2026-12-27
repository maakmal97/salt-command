/* test/tally.mjs: WHAT IS OPENED AND TAPPED, COUNTED (his yes of 27 Dec 2026).
 *
 * Salt Counter, Salt Admin and the Desk count each place opened and each control tapped, by the control's name in the code, a day at a time, so that what nobody
 * uses is seen before it is folded away. One engine does it (engine/tally.mjs). What matters most is what it must never hold: anybody.
 *   A1  a control is named from the code alone, never from what it says or carries
 *   A2  what is counted: a person's own taps, a place and a sheet as they open, nought for what was there and not tapped
 *   A3  when it is sent, and that a send which fails loses nothing and says nothing
 *   A4  the road: counts add up, a bad row is dropped, a day is Kuala Lumpur's, a store that is not there stops nothing
 *   A5  the three pages: each sends its own road, the test surface none, and nothing of the person is in a send
 *   A6  the three Workers' roads, each behind its own lock
 * Every assertion is red under its own mutation (test/tally.mutations.json). Every code, name and password here is invented. */
import { webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { signIns } from "./signins-harness.mjs";
const J = JSON.stringify, tick = () => new Promise((r) => setTimeout(r, 25));
const until = async (f, n = 400) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return f(); };

/* the store as D1 answers it, over SQLite itself, on the schema the live one was made with */
export function tallyStore() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../migrations/tally/0001_tally.sql", import.meta.url), "utf8"));
  return { db, rows: () => db.prepare("SELECT day,app,place,name,n FROM tally ORDER BY day,app,place,name").all().map((r) => [r.day, r.app, r.place, r.name, r.n]),
    prepare: (sql) => ({ bind: (...a) => ({ run: async () => db.prepare(sql).run(Object.fromEntries(a.map((v, i) => ["?" + (i + 1), v]))) }) }) };
}

export async function run({ ok }) {
  const T = (await import("../engine/tally.mjs")).default;
  const { JSDOM, VirtualConsole } = await import("jsdom");
  const wins = [];
  try {
    /* ---- A1 ---- */
    const N = new JSDOM('<body><button id="a" data-act="acct.open-card" data-key="ctab-cdef">Astrid 1,200.00</button><button class="b" onclick="setProdView(\'salt\')">Salt</button>'
      + '<button class="c" id="pwShow">Show</button><button class="d" id="row-ctab-cdef" data-u="ctab-cdef" data-order="20261227090000-ab12">Open</button><button class="e amb-pill" data-wl="msg.send">Send</button>'
      + '<button class="amb-pill szrow is-on" data-q="1">1 unit</button><details class="amb-disclose prfold"><summary class="amb-disclose__head">As at 27 Dec</summary></details><button class="amb-circle" data-amb-close>x</button>'
      + '<button class="amb-pill">CQ5-HAR</button><button class="amb-pill" id="CQ5HAR">y</button></body>');
    wins.push(N.window);
    const all = [...N.window.document.querySelectorAll("button,summary")].map((e) => T.nameOf(e));
    ok(J(all) === J(["acct.open-card", "setprodview", "pwshow", "order", "msg.send", "q", "prfold", "close", "other", "other"]),
      "A1.1 a control is named by its act, the function it calls, its id where that is letters alone, its word's key, the name of its first data attribute, its own class, or other, and never by a word on it or a value it carries: " + J(all));

    /* ---- A2 and A3, on a page of its own ---- */
    const D = new JSDOM('<body><main><button id="one">1</button><button id="two">2</button><button id="gone" hidden>3</button><select id="pick"><option>a</option></select><a id="away" href="#x">4</a></main>'
      + '<nav class="amb-tabbar"><button id="tab">Home</button></nav><dialog id="paySheet"><button id="pay">Pay</button></dialog></body>', { pretendToBeVisual: true });
    const w = D.window, d = w.document, at = { p: "home" }, sent = []; wins.push(w);
    let may = true, answer = async () => true, now = Date.parse("2026-12-27T02:00:00Z");
    {
      const E = (0, eval)("(" + String(T.client) + ")")();
      w.Element.prototype.checkVisibility = function () { return !this.closest("[hidden]") && !(this.closest("dialog") && !this.closest("dialog").open); };
      const Y = E.begin({ doc: d, now: () => now, place: () => at.p, may: () => may, send: (b) => { sent.push(b.c.map((x) => x.join("|")).sort()); return answer(b); } });
      const $ = (i) => d.getElementById(i), held = () => J(Object.entries(Y.waiting()).map(([k, v]) => k + "|" + v).sort());
      Y.at(); Y.at(); const opened = held();
      $("one").click(); const byPage = held();
      Y.hit($("one")); Y.hit($("one")); Y.hit($("tab"));
      ok(opened === J(["home||1"]) && byPage === opened && held() === J(["home|away|0", "home|one|2", "home|pick|0", "home|two|0", "home||1"]),
        "A2.1 a place is counted once as it opens, a tap each time, what was on screen and not tapped at nought, what was hidden or the dock's not at all, and a tap the page made itself is nobody's: " + J([opened, byPage, held()]));
      $("paySheet").setAttribute("open", ""); await tick(); Y.hit($("pay")); $("paySheet").removeAttribute("open"); await tick(); Y.hit($("two"));
      ok(/"paysheet\|\|1"/.test(held()) && /"paysheet\|pay\|1"/.test(held()) && /"home\|two\|1"/.test(held()) && /"home\|\|1"/.test(held()),
        "A2.2 a sheet is a place of its own while it is up, opened once, and its going is not the place under it opened again: " + held());
      at.p = "orders"; Y.at(); at.p = "home"; Y.at();
      ok(/"orders\|\|1"/.test(held()) && /"home\|\|2"/.test(held()), "A2.3 a place gone to and come back from is opened again: " + held());

      const vis = (v) => { Object.defineProperty(d, "visibilityState", { value: v, configurable: true }); d.dispatchEvent(new w.Event("visibilitychange")); };
      const before = held(), n0 = sent.length; may = false; vis("hidden"); const kept = held(); may = true; vis("visible"); vis("hidden"); await tick();
      ok(n0 === 0 && kept === before && sent.length === 1 && J(sent[0]) === before && held() === "[]", "A3.1 it goes once as the page is left, whole; while it may not go it waits: " + J([n0, sent, held()]));
      vis("visible"); const soon = held(); vis("hidden"); now += 6 * 60000; vis("visible");
      ok(soon === "[]" && held() === J(["home||1"]), "A3.2 back within five minutes is the same visit, and after them the place is opened again: " + J([soon, held()]));
      answer = async () => false; Y.hit($("one")); await tick(); const lost = sent.length, back = held(); answer = async () => { throw new Error("down"); }; vis("hidden"); await tick(); const back2 = held(); answer = async () => true; vis("hidden"); await tick();
      ok(lost === 2 && back === J(["home|one|1", "home||1"]) && back2 === back && held() === "[]", "A3.3 a tap over a minute after the last send sends too; one refused or lost is kept whole for the next, and nothing is said: " + J([lost, back, back2, held()]));
      for (let i = 0; i < 500; i++) { at.p = "p" + i; Y.at(); }
      ok(Object.keys(Y.waiting()).length === 400, "A3.4 a page holds four hundred counts and no more: " + Object.keys(Y.waiting()).length);
    }

    /* ---- A4 ---- */
    const S = tallyStore(), ms = Date.parse("2026-12-27T16:30:00Z") /* 00:30 on the 28th in Kuala Lumpur */, post = (c, app = "desk", db = S, t = ms) => T.road(db, app, "POST", async () => (c === undefined ? null : { c }), t);
    const r1 = await post([["today", "", 1], ["today", "bell", 2], ["today", "never", 0]]), r2 = await post([["today", "", 1], ["today", "bell", 3], ["today", "never", 0]]), r3 = await post([["today", "bell", 4]], "admin");
    ok(r1.status === 200 && r1.body.kept === 3 && r2.status === 200 && r3.status === 200
      && J(S.rows()) === J([["2026-12-28", "admin", "today", "bell", 4], ["2026-12-28", "desk", "today", "", 2], ["2026-12-28", "desk", "today", "bell", 5], ["2026-12-28", "desk", "today", "never", 0]]),
      "A4.1 counts add up under the day in Kuala Lumpur, each app's apart, and nought stays nought: " + J(S.rows()));
    const full = S.rows().length;
    const bad = await post([["Today", "bell", 1], ["today", "Astrid Lind", 1], ["today", "bell", 1.5], ["today", "bell", -1], ["today", "bell", 1001], ["today", "bell"], "today", ["", "bell", 1], ["today", null, 1], ["today", "0000-0002", 1], ["today", "x".repeat(49), 1]]);
    const no = []; for (const c of [undefined, "x", [], Array.from({ length: 401 }, () => ["a", "", 1])]) no.push((await post(c)).status);
    const get = await T.road(S, "desk", "GET", async () => ({ c: [["a", "", 1]] }), ms);
    ok(bad.status === 200 && bad.body.kept === 0 && J(no) === J([400, 400, 400, 400]) && get.status === 405 && S.rows().length === full,
      "A4.2 a row that is not a place, a name and a whole count is dropped, a send that is no list of them is refused, nothing is read back, and none of it writes: " + J([bad, no, get.status, S.rows().length]));
    const none = await post([["today", "", 1]], "desk", null), down = await post([["today", "", 1]], "desk", { prepare() { throw new Error("down"); } });
    ok(none.status === 200 && none.body.kept === 0 && down.status === 503 && down.body.ok === false, "A4.3 with no store bound nothing is kept and nothing fails; a store that is down says so, so the page keeps its counts: " + J([none, down.status]));
    for (let i = 0; i < 11; i++) await post(Array.from({ length: 400 }, (x, k) => ["n" + i, "k" + k, 1]), "counter");
    const most = S.rows().filter((r) => r[1] === "counter").length;
    ok(most === 4000, "A4.4 one app files four thousand names in a day at most: " + most);
    await post([["old", "", 1]], "desk", S, ms - 121 * 86400000); await post([["held", "", 1]], "desk", S, ms - 120 * 86400000); await T.prune(S, ms); await T.prune(undefined, ms);
    const left = S.rows().map((r) => r[2]); ok(!left.includes("old") && left.includes("held") && left.includes("today"), "A4.5 a count is let go after 120 days and not before: " + J([left.includes("old"), left.includes("held")]));

    /* ---- A5: the pages ---- */
    const { landingPage } = await import("../stmt/page.js"), { testShell } = await import("../stmt/testsurface.js"), C = await import("../tools/stmt-crypto.mjs");
    const U = "ctab-cdef", PASS = "fixture-pass-ta-1", ck = await C.contentKey("test-secret", U), wrap = await C.wrapKey(PASS, ck), sealed = await C.encryptWith(ck, J({ statements: [{ issued: "2026-09-01", label: "September", body: "<p>Statement</p>" }] }));
    const open = async (html, path) => {
      const vc = new VirtualConsole(), errs = [], tallied = []; vc.on("jsdomError", (e) => errs.push(String(e && e.message || e)));
      const dom = new JSDOM(html, { url: "https://site.test/" + path, runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc, beforeParse(win) {
        try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
        win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
        win.localStorage.setItem("salt-theme", J({ mood: "dusk", mode: "dark", at: "", who: U, due: false })); win.localStorage.setItem("salt-admin-theme", J({ mood: "dusk", mode: "dark", at: "", who: "", due: false }));
        win.fetch = async (p, init) => { const a = String(p).replace(/^[/]all[/]test[/]c(?=[/])/, ""), reply = (status, j) => ({ ok: status === 200, status, type: "basic", headers: { get: () => null }, json: async () => j });
          if (/tally$/.test(a)) { tallied.push({ p: a, init }); return reply(200, { ok: true }); }
          if (a === "/open") return reply(200, { ok: true, wrap, env: sealed, session: "sess-fixture" });
          if (a === "/orders") return reply(200, { ok: true, orders: [] });
          return reply(404, { ok: false }); };
      } });
      const win = dom.window, doc = win.document; wins.push(win);
      return { win, doc, errs, tallied, leave: async () => { Object.defineProperty(doc, "visibilityState", { value: "hidden", configurable: true }); doc.dispatchEvent(new win.Event("visibilitychange")); await tick(); },
        signin: async () => { doc.getElementById("un").value = U; doc.getElementById("pw").value = PASS; doc.getElementById("f").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true })); await until(() => !doc.getElementById("tabs").hidden); await tick(); } };
    };
    const A = await open(landingPage("", "nta", null), ""); await A.leave(); const door = A.tallied.length; await A.signin();
    A.doc.querySelector('button[data-t="stmt"]').click(); await A.leave();
    const a = A.tallied[0] || { init: { body: '{"c":[]}', headers: {} } }, ac = JSON.parse(a.init.body), places = ac.c.filter((r) => r[1] === "").map((r) => r[0]);
    ok(door === 0 && A.tallied.length === 1 && a.p === "/tally" && a.init.method === "POST" && a.init.keepalive === true && a.init.headers["X-Stmt-Session-Token"] === "sess-fixture"
      && J(places) === J(["home", "account"]) && J(Object.keys(ac)) === J(["c"]) && !a.init.body.includes(U) && A.errs.length === 0,
      "A5.1 the Counter sends nothing before anyone is in, then counts Home and Account on the session, and the send carries counts alone: " + J([door, A.tallied.length, a.p, places, A.errs.slice(0, 2)]));
    const B = await open(landingPage("", "ntb", { master: "m", accounts: [] }), "all#customers"); await tick(); await B.leave();
    const b = B.tallied[0] || { init: { body: '{"c":[]}', headers: {} } }, bp = JSON.parse(b.init.body).c.filter((r) => r[1] === "").map((r) => r[0]);
    ok(B.tallied.length === 1 && b.p === "/all/tally" && !("X-Stmt-Session-Token" in b.init.headers) && bp.length > 0 && bp.every((p) => /^(needs|orders|customers|vendors|shop)[.]/.test(p)) && bp.some((p) => /^customers[.]/.test(p)),
      "A5.2 Salt Admin counts its places by name and part and sends its own road: " + J([B.tallied.length, b.p, bp, B.errs.slice(0, 2)]));
    const P = await open(landingPage(U, "ntc", null, undefined, { base: "/all/test/c", u: "" }), "all/test/c"); await P.signin(); await P.leave();
    ok(!P.doc.getElementById("tabs").hidden && P.tallied.length === 0 && !P.win.SaltTally && !/SaltTally/.test(testShell("ntd", {})), "A5.3 the test surface counts nothing: " + J([P.tallied.length, typeof P.win.SaltTally]));
    const { openMaster } = await import("../tools/payload.mjs"), M = await openMaster(process.env.SALT_MASTER || undefined), dsent = [];
    try {
      const mw = M.w, hide = async () => { Object.defineProperty(mw.document, "visibilityState", { value: "hidden", configurable: true }); mw.document.dispatchEvent(new mw.Event("visibilitychange")); await tick(); };
      mw.fetch = async (p, init) => { if (String(p) === "tally") dsent.push(init); return { ok: true, status: 200, json: async () => ({ ok: true }) }; };
      mw.eval("window.SALT_CLOUD=false;switchTab('money')"); await hide(); const offline = dsent.length;
      mw.eval("window.SALT_CLOUD=true;switchTab('stock')"); await hide();
      const dp = dsent[0] ? JSON.parse(dsent[0].body).c.map((r) => r[0]) : [];
      ok(offline === 0 && dsent.length === 1 && dsent[0].method === "POST" && dp.includes("money") && dp.includes("stock"), "A5.4 the Desk counts its views and sends them only where it is the cloud's: " + J([offline, dsent.length, dp]));
    } finally { M.w.close(); }

    /* ---- A6: the Workers ---- */
    const kv = { m: new Map(), get: async (k, ty) => (kv.m.has(k) ? (ty === "json" ? JSON.parse(kv.m.get(k)) : kv.m.get(k)) : null), put: async (k, v) => { kv.m.set(k, String(v)); }, delete: async (k) => { kv.m.delete(k); }, list: async () => ({ keys: [], list_complete: true }) };
    const W = tallyStore(), stmtW = (await import("../stmt/worker.js")).default, { mintSession } = await import("../stmt/orders.js"), { orderBook } = await import("./orderbook-harness.mjs");
    const senv = { STMT: kv, SIGNINS: signIns(kv), TALLY: W, ORDERBOOK: orderBook({}).ns, STMT_MASTER: "tally-local-master", ADMIN_DOOR: "" }; await kv.put("u:" + U, J({ u: U }));
    const sess = await mintSession(senv, U, "password"), send = async (path, headers, type = "application/json") => (await stmtW.fetch(new Request("https://counter.fixture.test" + path, { method: "POST", headers: { "content-type": type, ...headers }, body: J({ c: [["home", "", 1]] }) }), senv, { waitUntil() {} })).status;
    const s0 = await send("/tally", {}), s1 = await send("/all/tally", {}), s2 = await send("/tally", { "X-Stmt-Session": sess }), s3 = await send("/tally", { "X-Stmt-Session": sess }, "text/plain");
    ok(s0 === 401 && s1 === 401 && s2 === 200 && s3 === 400 && J(W.rows().map((r) => r.slice(1))) === J([["counter", "home", "", 1]]),
      "A6.1 the Counter's road needs a session and Salt Admin's its Access, only JSON is read, and what is kept says the app and nobody: " + J([s0, s1, s2, s3, W.rows()]));
    const { surface } = await import("./test-surface-harness.mjs"), X = await surface(), XT = tallyStore();
    try { X.env.TALLY = XT; const r = await X.owner("/all/tally", { c: [["needs.todo", "", 1]] }); ok(r.status === 200 && J(XT.rows().map((q) => q.slice(1))) === J([["admin", "needs.todo", "", 1]]), "A6.2 past Access, Salt Admin's counts are kept as its own: " + J([r.status, XT.rows()])); }
    finally { if (X.close) await X.close(); }
    const deskW = (await import("../src/worker.js")).default, V = tallyStore(), dk = async (env, type = "application/json") => (await deskW.fetch(new Request("https://salt.test/tally", { method: "POST", headers: { "content-type": type }, body: J({ c: [["today", "", 1]] }) }), env, { waitUntil() {} })).status;
    const e0 = await dk({ REQUIRE_ACCESS: "1", ACCESS_TEAM: "t", ACCESS_AUD: "a", SALT_WRITE_KEY: "wk", TALLY: V }), e1 = await dk({ REQUIRE_ACCESS: "0", SALT_WRITE_KEY: "wk", TALLY: V }), e2 = await dk({ REQUIRE_ACCESS: "0", SALT_WRITE_KEY: "wk", TALLY: V }, "text/plain");
    ok(e0 >= 401 && e0 <= 403 && e1 === 200 && e2 === 400 && J(V.rows().map((r) => r.slice(1))) === J([["desk", "today", "", 1]]), "A6.3 the Desk's road stands behind the Desk's own gate and reads only JSON: " + J([e0, e1, e2, V.rows()]));
  } finally { for (const x of wins) try { x.close(); } catch (e) { /* shut already */ } }
}
