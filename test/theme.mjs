/* test/theme.mjs: THE THEME EACH PERSON CHOOSES (his word of 27 Dec 2026).
 *
 * On Salt Counter, Salt Admin and the Desk a person is asked once for a colour, Lagoon, Flare, Dusk or Slate, and for Light, Dark or System; the choice stays on
 * the device and with the account, and is changed from Account, Settings or the Desk's Theme. One engine does it (engine/look.mjs), so each part is held once on its
 * own and once where each surface uses it. jsdom has no showModal, so a stand-in opens the sheet; a page without one is never asked, which T3.9 holds.
 *   T1  what is kept, and what a device's copy and the account's say to do
 *   T2  the account's copy: its road takes a theme and nothing else
 *   T3  Salt Counter: asked once in, tried, let go, kept, painted before the page, taken on another device, its row in Account, Log out
 *   T4  Salt Admin: asked as it opens, kept at /all/look, its row in Settings; the test surface and the owner's door ask nothing
 *   T5  the Desk: asked once live, kept with the write key and on the device alone without it, its control at the top and under More
 *   T6  the Workers: each road behind its own lock, each person's own record (Salt Admin's is in test/admin-door.mjs)
 *   T7  no copy a service worker keeps answers for it
 * Every assertion is red under its own mutation (test/theme.mutations.json). Every code, name and password here is invented. */
import { webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { signIns } from "./signins-harness.mjs";
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify, tick = () => new Promise((r) => setTimeout(r, 25));
const until = async (f, n = 400) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return f(); };
const AT = "2026-12-27T03:00:00.000Z", LATER = "2026-12-28T03:00:00.000Z";

export async function run({ ok }) {
  const L = (await import("../engine/look.mjs")).default;
  const { landingPage } = await import("../stmt/page.js"), { EN } = await import("../stmt/words.js");
  const { testShell } = await import("../stmt/testsurface.js");
  const C = await import("../tools/stmt-crypto.mjs");
  const { JSDOM, VirtualConsole } = await import("jsdom");

  /* ---- T1 ---- */
  const m = (o) => Object.assign({ mood: "dusk", mode: "dark", at: AT, who: "a", due: false }, o), t = { mood: "flare", mode: "light", at: AT };
  const said = [L.turn(null, null, "a"), L.turn(null, t, "a"), L.turn(m(), null, "a"), L.turn(m({ due: true }), { ...t, at: LATER }, "a"), L.turn(m(), { ...t, at: LATER }, "a"), L.turn(m(), t, "a"),
    L.turn(m({ who: null }), null, "a"), L.turn(m({ who: "b", due: true }), null, "a"), L.turn(m({ who: "b" }), t, "a")];
  ok(J(said) === J(["ask", "take", "send", "send", "take", "rest", "ask", "ask", "take"]),
    "T1.1 neither copy asks; the account's is taken where the device has none, or an older one; a choice that never got through goes up; another person's is no answer for this one: " + J(said));
  const bad = [null, "dusk", {}, { mood: "night", mode: "dark" }, { mood: "dusk", mode: "tide" }, { mood: "dusk" }].map((v) => L.lookOf(v));
  ok(bad.every((v) => v === null) && J(L.lookOf({ mood: "dusk", mode: "system", at: 5, more: 1 })) === J({ mood: "dusk", mode: "system", at: "" }) && J(L.MOODS) === J(["lagoon", "flare", "dusk", "slate"]) && J(L.MODES) === J(["light", "dark", "system"]),
    "T1.2 a theme is one of the four colours and one of the three modes, and nothing else is read as one: " + J(bad));

  /* ---- T2 ---- */
  const kv = { m: new Map(), get: async (k, ty) => (kv.m.has(k) ? (ty === "json" ? JSON.parse(kv.m.get(k)) : kv.m.get(k)) : null), put: async (k, v) => { kv.m.set(k, v); } };
  const post = (b) => L.road(kv, "k", "POST", async () => b, "a", AT);
  const none = await L.road(kv, "k", "GET", null, "a"), no = [];
  for (const b of [null, [], { mood: "dusk" }, { mood: "red", mode: "dark" }, { mood: "dusk", mode: "dark", at: LATER }, { mood: "dusk", mode: "dark", name: "x" }]) no.push((await post(b)).status);
  const empty = kv.m.size, kept = await post({ mood: "dusk", mode: "dark" }), back = await L.road(kv, "k", "GET", null, "a"), put = await L.road(kv, "k", "PUT", null, "a");
  const broken = await L.road({ get: async () => { throw new Error("down"); } }, "k", "GET", null, "a");
  ok(none.status === 200 && none.body.ok && none.body.look === null && none.body.who === "a" && no.every((s) => s === 400) && empty === 0 && put.status === 405 && broken.status === 503 && broken.body.ok === false,
    "T2.1 with none kept the road says so by name; anything but a colour and a mode is refused and writes nothing; no other method; a store that fails is a 503, never none kept: " + J([none.body, no, empty, put.status, broken.status]));
  ok(kept.status === 200 && kept.body.look.mood === "dusk" && kept.body.look.mode === "dark" && kept.body.look.at === AT && J(back.body.look) === J(kept.body.look) && J(Object.keys(JSON.parse(kv.m.get("k"))).sort()) === J(["at", "mode", "mood"]),
    "T2.2 a theme is kept with the moment the Worker hands in, and read back as it was kept: " + J(back.body));

  /* ---- a page of the site: its storage and its account's copy live outside it, so it can be opened again ---- */
  const U = "ctab-cdef", V = "ctab-cdeg", PASS = "fixture-pass-th-1", ck = await C.contentKey("test-secret", U);
  const wrap = await C.wrapKey(PASS, ck), env = await C.encryptWith(ck, J({ statements: [{ issued: "2026-09-01", label: "September", body: "<p>Statement</p>" }] }));
  const wins = [];
  const open = async ({ html, at = "", kept = {}, cloud = {}, user = U, modal = true, fail = false, wait = true, before = null }) => {
    const vc = new VirtualConsole(), errs = [], asked = []; vc.on("jsdomError", (e) => errs.push(String(e && e.message || e)));
    const dom = new JSDOM(html, { url: "https://site.test/" + at, runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc, beforeParse(win) {
      try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
      win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
      if (modal) { win.HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); }; win.HTMLDialogElement.prototype.close = function () { if (!this.hasAttribute("open")) return; this.removeAttribute("open"); this.dispatchEvent(new win.Event("close")); }; }
      for (const [k, v] of Object.entries(kept)) win.localStorage.setItem(k, v);
      win.fetch = async (path, init) => {
        const p = String(path).replace(/^[/]all[/]test[/]c(?=[/])/, "") /* the test surface's own road to the same answers */, me = (init && init.method) || "GET", h = (init && init.headers) || {}, reply = (status, j) => ({ ok: status === 200, status, type: "basic", json: async () => j });
        if (p === "/open") return reply(200, { ok: true, wrap, env, session: "sess-" + J(JSON.parse(init.body).u) });
        if (p === "/orders" && me === "GET") return reply(200, { ok: true, orders: [] });
        if (p === "/logout") return reply(200, { ok: true });
        if (p === "/account/look" || p === "/all/look") {
          asked.push([me, p, init && init.body ? JSON.parse(init.body) : null]);
          if (fail) return reply(503, { ok: false });
          const who = p === "/all/look" ? "" : JSON.parse(String(h["X-Stmt-Session"] || h["X-Stmt-Session-Token"] || 'sess-""').slice(5));
          if (me === "POST") { cloud[who] = Object.assign(JSON.parse(init.body), { at: LATER }); }
          return reply(200, { ok: true, look: cloud[who] || null, who });
        }
        return reply(404, { ok: false });
      };
      if (before) before(win);
    } });
    const w = dom.window, d = w.document, h = d.documentElement; wins.push(w);
    const g = { w, d, h, errs, asked, first: [h.getAttribute("data-mood"), h.getAttribute("data-theme")], sheet: () => d.getElementById("themeSheet"), on: () => [h.getAttribute("data-mood"), h.getAttribute("data-theme")],
      signin: async (u = user) => { d.getElementById("un").value = u; d.getElementById("pw").value = PASS; d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await until(() => !d.getElementById("tabs").hidden); await tick(); await tick(); },
      pick: (mood, mode) => { const i = g.sheet().querySelector('[data-act="theme.mood.' + mood + '"]'); i.checked = true; i.dispatchEvent(new w.Event("change", { bubbles: true })); g.sheet().querySelector('[data-act="theme.mode.' + mode + '"]').click(); },
      act: (a) => { const b = d.querySelector('[data-act="' + a + '"]'); if (b) b.click(); return !!b; }, ls: (k) => JSON.parse(w.localStorage.getItem(k) || "null") };
    if (wait && d.getElementById("un") && !at) { await g.signin(); await until(() => asked.length > 0); await tick(); await tick(); }   /* a signed-in page always reads the theme: the event is waited for, never a length of time */
    return g;
  };
  try {
    /* ---- T3 ---- */
    const page = () => landingPage("", "nth", null), cloud = {};
    const A = await open({ html: page(), cloud });
    await until(() => A.sheet());
    const s = A.sheet(), radios = s ? [...s.querySelectorAll("input[type=radio]")] : [], modes = s ? [...s.querySelectorAll("#themeMode button")] : [];
    ok(!!s && s.hasAttribute("open") && radios.map((r) => r.closest("label").textContent.trim()).join() === "Lagoon,Flare,Dusk,Slate" && modes.map((b) => b.textContent).join() === "Light,Dark,System"
      && radios.filter((r) => r.checked).map((r) => r.value).join() === "lagoon" && modes.filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.value).join() === "system"
      && s.querySelector("#themeT").textContent === EN["theme.h"] && s.getAttribute("aria-labelledby") === "themeT" && A.errs.length === 0,
      "T3.1 signed in with nothing chosen, they are asked: the four colours by name, Light, Dark or System, on what the page stands in: " + J([!!s, radios.length, modes.length, A.errs.slice(0, 2)]));
    if (!s) return;
    A.pick("flare", "dark"); const tried = A.on(), kept0 = A.ls("salt-theme"), posts0 = A.asked.filter((x) => x[0] === "POST").length;
    A.act("theme.close"); await tick();
    ok(J(tried) === J(["flare", "dark"]) && kept0 === null && posts0 === 0 && J(A.on()) === J([null, null]) && !A.sheet() && A.ls("salt-theme") === null,
      "T3.2 a tap wears the theme at once and keeps nothing; shut without Done, the page goes back to what it was: " + J([tried, kept0, posts0, A.on()]));
    A.d.querySelector('button[data-t="stmt"]').click(); await tick();
    const row = () => A.d.querySelector('#thisDevice [data-act="account.theme"]'), say = () => row() && [...row().querySelectorAll("span")].map((x) => x.textContent).filter(Boolean).slice(0, 2).join(": ");
    const before = say(); A.act("account.theme"); await tick(); const byRow = !!A.sheet(); if (byRow) { A.pick("flare", "dark"); A.act("theme.done"); } await until(() => A.ls("salt-theme") && A.ls("salt-theme").due === false);
    ok(before === "Theme: Lagoon, System" && byRow && say() === "Theme: Flare, Dark", "T3.3 Account's Theme says what is set and opens the sheet, and says the new one once it is Done: " + J([before, byRow, say()]));
    ok(J(A.on()) === J(["flare", "dark"]) && J(A.ls("salt-theme")) === J({ mood: "flare", mode: "dark", at: LATER, who: U, due: false }) && J(A.asked.filter((x) => x[0] === "POST")) === J([["POST", "/account/look", { mood: "flare", mode: "dark" }]]),
      "T3.4 Done keeps it on the device under their name and sends the account the colour and the mode, once: " + J([A.ls("salt-theme"), A.asked]));
    const kept = { "salt-theme": A.w.localStorage.getItem("salt-theme") };
    const B = await open({ html: page(), cloud, kept }), bAsk = !!B.sheet();
    ok(J(B.first) === J(["flare", "dark"]) && !bAsk && J(B.on()) === J(["flare", "dark"]) && B.asked.filter((x) => x[0] === "POST").length === 0,
      "T3.5 opened again it is worn before anything is drawn, and nobody is asked twice: " + J([B.first, bAsk]));
    const D = await open({ html: page(), cloud }); await until(() => D.on()[0] === "flare");
    ok(J(D.first) === J([null, null]) && !D.sheet() && J(D.on()) === J(["flare", "dark"]) && (D.ls("salt-theme") || {}).who === U, "T3.6 on another device their own theme comes with the account, unasked: " + J([D.first, D.on(), !!D.sheet()]));
    /* System takes the device's own: no theme on the root */
    D.d.querySelector('button[data-t="stmt"]').click(); await tick(); D.act("account.theme"); D.pick("slate", "system"); const sys = D.on(); D.act("theme.close");
    ok(J(sys) === J(["slate", null]) && J(D.on()) === J(["flare", "dark"]), "T3.7 System leaves light and dark to the device, and a theme let go is the kept one again: " + J([sys, D.on()]));
    const E = await open({ html: page(), fail: true });
    ok(!E.sheet() && E.asked.length > 0 && J(E.on()) === J([null, null]), "T3.8 a read that fails asks nothing and changes nothing: " + J([!!E.sheet(), E.asked.length]));
    const F = await open({ html: page(), modal: false });
    ok(!F.sheet() && F.asked.length > 0, "T3.9 a browser that cannot hold a sheet open is never asked: " + J([!!F.sheet(), F.asked.length]));
    /* another sheet is up as the answer comes */
    const G = await open({ html: page(), before: (win) => { win.addEventListener("DOMContentLoaded", () => { const x = win.document.createElement("dialog"); x.id = "other"; x.setAttribute("open", ""); win.document.body.appendChild(x); }); } });
    const held = !G.sheet() && G.asked.length > 0; G.d.getElementById("other").close(); await until(() => G.sheet());
    ok(held && !!G.sheet(), "T3.10 the ask waits for a sheet already up, and comes as that one shuts: " + J([held, !!G.sheet()]));
    /* Log out, then somebody else on the same phone */
    const out = B.d.querySelector("#lock"); B.d.querySelector('button[data-t="stmt"]').click(); await tick(); if (out) { out.click(); await tick(); if (!B.d.getElementById("tabs").hidden) out.click(); } await until(() => B.d.getElementById("tabs").hidden); await tick();
    const left = B.ls("salt-theme"), stays = B.on(); await B.signin(V); await until(() => B.sheet());
    ok(!!left && left.who === null && J(stays) === J(["flare", "dark"]) && !!B.sheet() && cloud[U].mood === "flare" && !cloud[V], "T3.11 signed out, the colours stay on the door and are nobody's, so the next person is asked for their own: " + J([left, stays, !!B.sheet(), Object.keys(cloud)]));

    /* ---- T4 ---- */
    const admin = () => landingPage("", "nta", { master: "m", accounts: [] }), acloud = {};
    const N = await open({ html: admin(), at: "all", cloud: acloud }); await until(() => N.sheet());
    N.act("nav.shop"); await tick();   /* Settings says what each part is set to as it is entered */
    const rowN = () => N.d.querySelector('#shopList [data-act="shop.theme"]'), nBefore = rowN() && rowN().textContent;
    const lead = N.sheet() && N.sheet().querySelector(".amb-sheet__body p").textContent;
    if (N.sheet()) { N.pick("dusk", "light"); N.act("theme.done"); await until(() => N.ls("salt-admin-theme") && N.ls("salt-admin-theme").due === false); }
    ok(!!lead && /Settings/.test(lead) && J(N.on()) === J(["dusk", "light"]) && J(N.asked) === J([["GET", "/all/look", null], ["POST", "/all/look", { mood: "dusk", mode: "light" }]]) && N.ls("salt-theme") === null && N.errs.length === 0,
      "T4.1 Salt Admin asks as it opens and keeps its own, apart from the Counter's: " + J([lead, N.on(), N.asked, N.errs.slice(0, 2)]));
    ok(!!rowN() && !rowN().hasAttribute("data-part") && /Lagoon, System/.test(nBefore) && /Dusk, Light/.test(rowN().textContent) && (rowN().click(), !!N.sheet()), "T4.2 its row in Settings says what is set and opens the sheet: " + J([nBefore, rowN() && rowN().textContent]));
    N.act("theme.close");
    const O = await open({ html: admin(), at: "all", cloud: acloud, kept: { "salt-admin-theme": N.w.localStorage.getItem("salt-admin-theme"), "salt-theme": J({ mood: "flare", mode: "dark", at: AT, who: U, due: false }) } }); await until(() => O.asked.length > 0); await tick(); await tick();
    ok(J(O.first) === J(["dusk", "light"]) && !O.sheet() && J(O.on()) === J(["dusk", "light"]), "T4.3 opened again it wears its own theme, not the Counter's, and asks nothing: " + J([O.first, O.on()]));
    const P = await open({ html: landingPage(U, "ntt", null, undefined, { base: "/all/test/c", u: "" }), at: "all/test/c", wait: false, kept: { "salt-admin-theme": J({ mood: "slate", mode: "dark", at: AT, who: "", due: false }) } });
    await P.signin(); await tick(); const inP = !P.d.getElementById("tabs").hidden;
    ok(inP && J(P.first) === J(["slate", "dark"]) && P.asked.length === 0 && !P.sheet() && !P.d.querySelector('[data-act="account.theme"]') && !/SaltLook/.test(testShell("nts", {})), "T4.4 the test surface wears his theme, has no control of it, and neither reads nor asks: " + J([inP, P.first, P.asked, !!P.sheet()]));
    const Q = await open({ html: page(), at: "admin", wait: false }); await Q.signin().catch(() => {}); await tick();
    ok(!Q.sheet() && Q.asked.length === 0, "T4.5 the owner's door asks nothing on its way to Salt Admin: " + J([!!Q.sheet(), Q.asked]));
  } finally { for (const w of wins) try { w.close(); } catch (e) { /* shut already */ } }

  /* ---- T5 ---- */
  const { openMaster } = await import("../tools/payload.mjs");
  const desk = async ({ key = "k", kept = null, cloud = { look: null }, phone = false } = {}) => {
    const sent = [];
    const { w } = await openMaster(process.env.SALT_MASTER || undefined, { before: (win, st) => {
      if (key) st.set("saltWriteKey", key); if (kept) st.set("salt-desk-theme", J(kept));
      win.HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); }; win.HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
    } });
    const d = w.document, first = [d.documentElement.getAttribute("data-mood"), d.documentElement.getAttribute("data-theme")];
    await tick(); const early = !!d.getElementById("themeSheet");
    w.fetch = async (p, init) => {
      const me = (init && init.method) || "GET"; if (String(p) !== "look") return { ok: false, status: 404, json: async () => ({}) };
      sent.push([me, ((init && init.headers) || {})["X-Salt-Key"] || null, init && init.body ? JSON.parse(init.body) : null]);
      if (me === "POST") cloud.look = Object.assign(JSON.parse(init.body), { at: LATER });
      return { ok: true, status: 200, json: async () => ({ ok: true, look: cloud.look, who: "" }) };
    };
    if (phone) w.eval("PHONE_MQ.matches=true;render()");
    w.eval("window.SALT_CLOUD=true;qSyncState='server';renderRole();THEME.settle('')"); if (key) await until(() => sent.length > 0); await tick(); await tick();
    return { w, d, first, early, sent, cloud, on: () => [d.documentElement.getAttribute("data-mood"), d.documentElement.getAttribute("data-theme")], sheet: () => d.getElementById("themeSheet"), ls: () => JSON.parse(w.localStorage.getItem("salt-desk-theme") || "null"),
      pick: (a, b) => { const i = d.querySelector('#themeSheet [value="' + a + '"]'); i.checked = true; i.dispatchEvent(new w.Event("change", { bubbles: true })); d.querySelector('[data-act="theme.mode.' + b + '"]').click(); }, done: () => d.getElementById("themeGo").click() };
  };
  const master = readFileSync(process.env.SALT_MASTER || join(REPO, "master", "salt_command.html"), "utf8");
  const X = await desk();
  try {
    const checked = X.sheet() && X.sheet().querySelector("[name=themeMood]:checked").value;
    ok(!X.early && J(X.first) === J(["slate", null]) && !!X.sheet() && checked === "slate" && /if\(!cloudMode\(\)\)\{\n[^\n]*\n[^\n]*\n\s*bookMissed\(\);return;\}\s*THEME\.settle\(''\);/.test(master), "T5.1 the Desk asks once it is live and never before, standing on Slate until then: " + J([X.early, X.first, checked]));
    X.pick("flare", "dark"); X.done(); await until(() => X.ls() && X.ls().due === false);
    ok(J(X.on()) === J(["flare", "dark"]) && J(X.sent) === J([["GET", "k", null], ["POST", "k", { mood: "flare", mode: "dark" }]]) && J(X.ls()) === J({ mood: "flare", mode: "dark", at: LATER, who: "", due: false }) && X.w.eval("deskScheme()") === "dark",
      "T5.2 the choice is kept on the device and sent with the write key, and what the Desk draws in is the theme's own light or dark: " + J([X.on(), X.sent, X.ls()]));
    const b = X.d.querySelector('#deskEnd > [data-dl="theme"]'); if (b) b.click();
    ok(!!b && b.getAttribute("aria-label") === "Theme" && !!X.sheet() && X.sheet().querySelector("[name=themeMood]:checked").value === "flare", "T5.3 a control at the end of the status opens it again, on what is set: " + J([b && b.outerHTML.slice(0, 90)]));
  } finally { X.w.close(); }
  const Y = await desk({ key: "", phone: true });
  try {
    if (Y.sheet()) { Y.pick("lagoon", "light"); Y.done(); } await tick(); await tick();
    ok(Y.sent.length === 0 && J(Y.on()) === J(["lagoon", "light"]) && (Y.ls() || {}).mood === "lagoon", "T5.4 with no write key it is asked and kept on the device alone, and nothing is sent: " + J([Y.sent, Y.ls()]));
    Y.d.getElementById("deskMore").click(); const r = [...Y.d.querySelectorAll("#deskMenu [data-dm], #deskMenu button")].find((x) => /^Theme/.test(x.textContent.trim())), words = r && r.textContent.trim(); if (r) r.click();
    ok(words === "Theme, Lagoon, Light" && !!Y.sheet(), "T5.5 on a phone More says what is set and opens it: " + J([words, !!Y.sheet()]));
  } finally { Y.w.close(); }
  const Z = await desk({ kept: { mood: "dusk", mode: "light", at: AT, who: "", due: false }, cloud: { look: { mood: "lagoon", mode: "dark", at: LATER } } });
  try { ok(J(Z.first) === J(["dusk", "light"]) && !Z.sheet() && J(Z.on()) === J(["lagoon", "dark"]), "T5.6 the device's theme is worn from the first, and a newer one from another device takes its place unasked: " + J([Z.first, Z.on()])); } finally { Z.w.close(); }

  /* ---- T6: each Worker hands the engine the moment, so what is kept carries it ---- */
  const lately = (v) => /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v) && Math.abs(Date.now() - Date.parse(v)) < 60000;
  const store = { m: new Map(), get: async (k, ty) => (store.m.has(k) ? (ty === "json" ? JSON.parse(store.m.get(k)) : store.m.get(k)) : null), put: async (k, v) => { store.m.set(k, String(v)); }, delete: async (k) => { store.m.delete(k); }, list: async () => ({ keys: [], list_complete: true }) };
  const deskW = (await import("../src/worker.js")).default, denv = { REQUIRE_ACCESS: "0", SALT_WRITE_KEY: "wk", SALT_QUEUE: store };
  const call = async (method, headers, body, e = denv) => { const r = await deskW.fetch(new Request("https://salt.test/look", { method, headers, ...(body ? { body: J(body) } : {}) }), e, { waitUntil() {} }); let b = null; try { b = await r.json(); } catch (x) { b = null; } return { status: r.status, b }; };
  const k0 = await call("GET", {}), k1 = await call("POST", {}, { mood: "dusk", mode: "dark" }), wrote0 = store.m.size, H = { "X-Salt-Key": "wk", "content-type": "application/json" };
  const k2 = await call("GET", H), k3 = await call("POST", H, { mood: "dusk", mode: "dark" }), k4 = await call("POST", H, { mood: "x", mode: "dark" }), k5 = await call("GET", H), k6 = await call("GET", H, null, { ...denv, SALT_QUEUE: undefined });
  ok(k0.status === 401 && k1.status === 401 && wrote0 === 0 && k2.status === 200 && k2.b.look === null && k3.status === 200 && k4.status === 400 && k5.b.look.mood === "dusk" && lately(k5.b.look.at) && k6.status === 503 && store.m.has("look"),
    "T6.1 the Desk's /look needs the write key to read and to write, and keeps one record with the moment it was: " + J([k0.status, k1.status, wrote0, k2.status, k3.status, k4.status, k5.b, k6.status]));
  const stmtW = (await import("../stmt/worker.js")).default, { mintSession } = await import("../stmt/orders.js"), { orderBook } = await import("./orderbook-harness.mjs");
  const senv = { STMT: store, SIGNINS: signIns(store), ORDERBOOK: orderBook({}).ns, STMT_MASTER: "theme-local-master", ADMIN_DOOR: "" };
  for (const u of [U, V]) await store.put("u:" + u, J({ u }));
  const [sU, sV] = [await mintSession(senv, U, "password"), await mintSession(senv, V, "password")];
  const acct = async (method, session, body) => { const r = await stmtW.fetch(new Request("https://counter.fixture.test/account/look", { method, headers: { "content-type": "application/json", ...(session ? { "X-Stmt-Session": session } : {}) }, ...(body ? { body: J(body) } : {}) }), senv, { waitUntil() {} }); let b = null; try { b = await r.json(); } catch (x) { b = null; } return { status: r.status, b }; };
  const c0 = await acct("GET", null), c1 = await acct("POST", null, { mood: "flare", mode: "dark" }), c2 = await acct("POST", sU, { mood: "flare", mode: "dark" }), c3 = await acct("GET", sU), c4 = await acct("GET", sV), c5 = await acct("POST", sV, { mood: "flare", mode: "dark", u: U });
  ok(c0.status === 401 && c1.status === 401 && c2.status === 200 && c3.b.look.mood === "flare" && lately(c3.b.look.at) && c3.b.who === U && c4.status === 200 && c4.b.look === null && c4.b.who === V && c5.status === 400 && store.m.has("look:" + U) && !store.m.has("look:" + V),
    "T6.2 the Counter's /account/look answers a signed-in account its own theme, and no one else's: " + J([c0.status, c1.status, c2.status, c3.b, c4.b, c5.status]));

  /* ---- T7 ---- */
  const { keeps } = await import("./desk-live-reads.mjs");
  ok(!(await keeps("/look")) && !(await keeps("/lookout")), "T7.1 the Desk's service worker never keeps the theme's answer, so another device's choice is read");
}
