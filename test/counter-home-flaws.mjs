/* test/counter-home-flaws.mjs: THE COUNTER'S HOME, FOUR FLAWS FIXED (his "Fix all four" on the flaws his screenshot showed).
 *
 *   W1  the Worker answers "none" for a record the publish marked liveNone for the live Desk build, and the stamp says the same
 *   W2  a record with no live document and no mark still reads "updating" (a publish without the key, or the wrong one: C15)
 *   W3  a live document wins over a mark: current, never none
 *   W4  a mark from another build reads updating (a first order folded and deployed, not yet published), and with the Desk unread, unavailable
 *   P1  the publish marks a record with no row and no refund, and an admin code's, liveNone with its build, once its key is proved
 *   P2  a record with a live document carries no mark, and a run with no key, the wrong key or no build id, or a record with no code, marks nothing
 *   C1  the page reads "none" as a new account: no place held, a new account's own words, nothing about updating, no issue drawn
 *   C2  "updating" is a plain notice in the new words, no Try again, and the Statement row on Account says Updating
 *   C3  a statement that could not be verified keeps the warning's care
 * The Today card's head (the fourth flaw) is held in test/counter-today.mjs; Closed giving way last is Ambient's (0.7.64), its audit in
 * ambient-ds. Each check is red under its own mutation (test/counter-home-flaws.mutations.json, run with tools/section.mjs). Every username,
 * code, key and figure here is invented. */
import { webcrypto } from "node:crypto";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import { surface } from "./test-surface-harness.mjs";
import { FROZEN_BOOK } from "./frozen.mjs";
import * as O from "../stmt/orders.js";

const UPDATING = "Your statement is being brought up to date. It will show here in a minute.";
const t = (e) => { if (!e) return ""; const c = e.cloneNode(true); c.querySelectorAll("svg,script,style").forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, " ").trim(); };
const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return f(); };

export async function run({ ok, pageWork }) {
  const C = await import("../tools/stmt-crypto.mjs");

  /* ---- W1 to W3: the Worker's verdict ---- */
  const s = await surface();
  try {
    const BUILD = "d".repeat(16), U = "hmnp-qrst", host = "https://counter.fixture.test";
    s.env.DESK = { fetch: async () => Response.json({ ok: true, id: BUILD }) };
    const sealed = (extra) => Object.assign({ iv: "iv-fixture", ct: "ct-fixture" }, extra);
    const tok = await O.mintSession(s.env, U);
    const ask = async (path) => {
      const r = await s.counter.fetch(new Request(host + path, { headers: { "X-Stmt-Session": tok } }), s.env);
      const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch (e) { /* not json */ }
      return { status: r.status, text, j };
    };
    await s.store.put("u:" + U, JSON.stringify({ issued: "2026-12-01", env: sealed(), liveNone: BUILD }));
    const n1 = await ask("/account/stamp"), n2 = await ask("/account");
    ok(n1.status === 200 && n1.j.liveStatus === "none" && n1.j.live === null && n2.status === 200 && n2.j.liveStatus === "none" && n2.j.live === null,
      "W1 a record the publish marked as having no statement reads none, on the stamp and on the account: " + n1.text);
    await s.store.put("u:" + U, JSON.stringify({ issued: "2026-12-01", env: sealed() }));
    const u1 = await ask("/account/stamp");
    ok(u1.j && u1.j.liveStatus === "updating" && u1.j.live === null,
      "W2 a record with no live document and no mark still reads updating, never as an empty account: " + u1.text);
    await s.store.put("u:" + U, JSON.stringify({ issued: "2026-12-01", env: sealed(), live: sealed({ at: "2026-12-20T03:00:00.000Z", buildId: BUILD }), liveNone: BUILD }));
    const c1 = await ask("/account/stamp");
    ok(c1.j && c1.j.liveStatus === "current" && !!c1.j.live && c1.j.live.buildId === BUILD,
      "W3 a live document wins over a mark left beside it: current, not none: " + c1.text);
    /* the review's M1: the mark is the build's, as a live document's stamp is, so a deploy after a first order folded reads updating until the publish runs */
    await s.store.put("u:" + U, JSON.stringify({ issued: "2026-12-01", env: sealed(), liveNone: "f".repeat(16) }));
    const o1 = await ask("/account/stamp");
    await s.store.put("u:" + U, JSON.stringify({ issued: "2026-12-01", env: sealed(), liveNone: true }));
    const o2 = await ask("/account/stamp");
    await s.store.put("u:" + U, JSON.stringify({ issued: "2026-12-01", env: sealed(), liveNone: BUILD }));
    s.env.DESK = { fetch: async () => { throw new Error("fixture: the Desk could not be reached"); } };
    const o3 = await ask("/account/stamp");
    ok(o1.j && o1.j.liveStatus === "updating" && o2.j && o2.j.liveStatus === "updating" && o3.j && o3.j.liveStatus === "unavailable" && o3.j.live === null,
      "W4 a mark from another build, or a mark that names no build, reads updating, and with the Desk unread unavailable, never none: " + [o1.j && o1.j.liveStatus, o2.j && o2.j.liveStatus, o3.j && o3.j.liveStatus]);
  } finally { s.close(); }

  /* ---- P1, P2: the publish marks it, only where its key is proved ---- */
  const { liveRecords } = await import("../tools/make_statements.mjs");
  const bookFile = process.env.SALT_BOOK || FROZEN_BOOK;   /* the book tools/make_statements.mjs reads: frozen.mjs set SALT_BOOK first */
  const book = JSON.parse(readFileSync(bookFile, "utf8"));
  const withRows = (book.sales || []).filter((r) => r && r.customer && !r.cancelled && r.date && !/-R$/.test(r.customer)).map((r) => r.customer)[0];
  const root = mkdtempSync(join(tmpdir(), "home-flaws-"));
  try {
    const KEY = "home-flaws-key", month = join(root, "2026-12", "_kv");
    mkdirSync(month, { recursive: true });
    const users = { "ZQ9-NEW": "jkmn-pqrs", "ZQ9-ADM": "tvwx-yz23" };
    if (withRows) users[withRows] = "4567-89ab";
    writeFileSync(join(root, "_users.json"), JSON.stringify(users));
    /* and a record whose username no code holds (a spare): never marked, since no code means no statement was looked for */
    for (const u of [...Object.values(users), "cdef-ghjk"]) {
      const ck = await C.contentKey(KEY, u);
      writeFileSync(join(month, u + ".json"), JSON.stringify({ u, issued: "2026-12-01", wrap: { fixture: true },
        env: await C.encryptWith(ck, JSON.stringify({ v: 1, issued: "2026-12-01", statements: [] })) }));
    }
    const now = new Date("2026-12-20T04:00:00Z");
    const lr = await liveRecords(root, KEY, now, null, null, "e".repeat(16), null, { "ZQ9-ADM": { tier: 1 } });
    const by = (u) => lr.records.find((r) => r.u === u) || {};
    ok(by("jkmn-pqrs").liveNone === "e".repeat(16) && !by("jkmn-pqrs").live && by("tvwx-yz23").liveNone === "e".repeat(16) && !by("tvwx-yz23").live,
      "P1 the publish marks a record with no row and no refund, and an admin code's, as having no statement, with the build it publishes for: " + JSON.stringify([by("jkmn-pqrs").liveNone, by("tvwx-yz23").liveNone]));
    const spare = lr.records.find((r) => r.u === "cdef-ghjk"), nob = await liveRecords(root, KEY, now, null, null, null, null, { "ZQ9-ADM": { tier: 1 } });
    ok(!!spare && !("liveNone" in spare) && nob.records.length === lr.records.length && nob.records.every((r) => !("liveNone" in r)),
      "P2 a record no code holds is never marked, and nor is any record in a run with no build id: " + JSON.stringify([!!spare && "liveNone" in spare, nob.records.map((r) => "liveNone" in r)]));
    if (withRows) ok(!!by("4567-89ab").live && !("liveNone" in by("4567-89ab")),
      "P2 a record the publish sealed a live statement into carries no mark: " + JSON.stringify(Object.keys(by("4567-89ab"))));
    else ok(false, "P2 the book holds no sale to seal a live statement from, so the record with one went unchecked");
    const wrong = await liveRecords(root, "not-this-key", now, null, null, "e".repeat(16), null, { "ZQ9-ADM": { tier: 1 } });
    const bare = await liveRecords(root, "", now, null, null, "e".repeat(16), null, { "ZQ9-ADM": { tier: 1 } });
    ok(wrong.wrongKey.length === Object.keys(users).length && wrong.records.every((r) => !("liveNone" in r)) && bare.records.length === Object.keys(users).length + 1 && bare.records.every((r) => !("liveNone" in r)),
      "P2 and a run with the wrong key, or none, marks nothing, so such a record stays updating: " + JSON.stringify([wrong.wrongKey.length, bare.records.map((r) => "liveNone" in r)]));
  } finally { rmSync(root, { recursive: true, force: true }); }

  /* ---- C1 to C3: the page ---- */
  const P = await import("../stmt/page.js");
  const wins = [];
  const counter = async (status) => {
    const u = "bcdf-ghjk", pass = "fixture-pass-hf", ck = await C.contentKey("home-flaws-key", u);
    /* an old sealed issue in the bundle, so a page that held a place for "none" would draw it as acct.later, and one that fell back would draw ISSUE */
    const body = { ok: true, assoc: false, wrap: await C.wrapKey(pass, ck), session: "sess-hf", liveStatus: status, live: null,
      env: await C.encryptWith(ck, JSON.stringify({ v: 1, issued: "2026-09-01", statements: [{ issued: "2026-09-01", label: "01 Sep 2026", body: "<p>ISSUE ONE</p>" }] })) };
    let work;
    const dom = new JSDOM(P.landingPage(u, "nhf", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
      try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
      win.scrollTo = () => {}; win.open = () => null;
      win.fetch = async (path, init) => {
        const p = String(path), m = (init && init.method) || "GET";
        const j = (p === "/open" || p === "/account") ? body : (p === "/orders" && m === "GET") ? { ok: true, orders: [], claims: [] } : (p === "/links" ? { ok: true, links: [], max: 3 } : null);
        return { ok: !!j, status: j ? 200 : 404, json: async () => j || { ok: false } };
      };
      work = pageWork(win);
    } });
    wins.push(dom.window);
    const d = dom.window.document;
    d.getElementById("un").value = u; d.getElementById("pw").value = pass;
    d.getElementById("f").dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
    await until(() => !d.getElementById("tabs").hidden && !!d.getElementById("payHead"));
    await work.quiet();
    return d;
  };
  try {
    const dn = await counter("none"), hn = dn.getElementById("payHead"), on = dn.getElementById("out");
    const allN = t(dn.body);
    ok(!!hn && !hn.hidden && !dn.querySelector("[data-unread]") && /Nothing on your account yet/.test(t(hn)) && !/updating|brought up to date|will show here after the next update/i.test(allN) && !/ISSUE/.test(allN)
      && !dn.querySelector('#aGlance [data-glance="stmt"]'),
      "C1 none reads as a new account: no place held, a new account's own words, nothing about updating, no issue drawn: " + t(hn) + " | " + t(on));
    const du = await counter("updating"), nu = du.querySelector('#payHead [data-unread="acct.updating"]'), ou = du.querySelector('#out [data-unread="acct.updating"]');
    const gu = du.querySelector('#aGlance [data-glance="stmt"] .amb-setting__value');
    ok(!!nu && nu.classList.contains("amb-notice") && !nu.classList.contains("amb-notice--warn") && t(nu) === UPDATING && !nu.querySelector("button")
      && !!ou && !ou.classList.contains("amb-notice--warn") && t(ou) === UPDATING,
      "C2 updating is a plain notice in the new words, with no Try again, on Home and on Account: " + (nu && nu.className) + " | " + t(nu));
    ok(!!gu && t(gu) === "Updating",
      "C2 and the Statement row on Account says Updating, not Not read: " + t(gu));
    const dv = await counter("unavailable"), nv = dv.querySelector('#payHead [data-unread="acct.unavailable"]');
    const gv = dv.querySelector('#aGlance [data-glance="stmt"] .amb-setting__value');
    ok(!!nv && nv.classList.contains("amb-notice--warn") && !!gv && t(gv) === "Not read",
      "C3 a statement that could not be verified keeps the warning's care, and its row says Not read: " + (nv && nv.className) + " | " + t(gv));
  } finally { wins.forEach((w) => { try { w.close(); } catch (e) { /* closed */ } }); }
}
