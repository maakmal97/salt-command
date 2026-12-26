/* test/stmt-on-read-page.mjs: THE PAGE OPENS A STATEMENT THE DESK SEALED (docs/plan-statement-on-read.md), the real page in a window
 * against a stubbed Worker that answers as the Counter does on the cloud road.
 *   P1  signed in, the account draws the statement sealed to its public key; every road into the account says the page can open one
 *   P2  a poll whose stamp has not moved reads nothing more; one that has moved re-reads and draws the new statement, in one read
 *   P3  a document whose stamp inside is not the one beside it, or that does not open, is the place held for it with Try again, never an old one
 *   P4  a statement that is not level gives no stamp, so the next poll asks again, and the usual kind still opens as it did
 * Every check is red under its own mutation (test/stmt-on-read-page.mutations.json). Invented accounts only. */
import { webcrypto } from "node:crypto";
import STMT_SEAL from "../engine/stmt-seal.mjs";

const wait = async (f, n = 400) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return !!f(); };

export async function run({ ok, pageWork }) {
  const C = await import("../tools/stmt-crypto.mjs"), { landingPage } = await import("../stmt/page.js"), { JSDOM, VirtualConsole } = await import("jsdom");
  const PASS = "fixture-pass-or-1", U = "abcd-efgh", DAY = "2026-12-27", BUILD = "c".repeat(16), J = JSON.stringify;
  const ck = await C.contentKey("test-secret", U), pair = C.sealPair(ck), k = await C.encryptWith(ck, J(pair.priv));
  const reply = (status, j) => ({ ok: status < 400, status, type: "basic", json: async () => j });
  const state = { rev: 7, marker: "Statement seven", inner: null, road: "cloud", spoil: false }, n = { account: 0, stamp: 0 }, cans = {};
  const id = () => BUILD + "." + state.rev;
  const live = async () => {
    const doc = { at: "2026-12-27T02:00:00.000Z", buildId: state.inner || id(), body: "<p>" + state.marker + "</p>", owed: 0, pay: null };
    if (state.road === "cloud") { const d = Object.assign(await STMT_SEAL.seal(pair.pub, id(), DAY, J(doc)), { k }); if (state.spoil) d.ct = d.ct.slice(0, -8) + "AAAAAAA="; return { live: d, liveStatus: "current", seen: id() + "|" + DAY }; }
    return { live: Object.assign({ at: doc.at, buildId: id() }, await C.encryptWith(ck, J(doc))), liveStatus: "current" };
  };
  const envC = await C.encryptWith(ck, J({ v: 1, issued: "2026-09-01", statements: [] }));
  const account = async () => ({ ok: true, u: U, issued: "2026-09-01", assoc: false, card: null, env: envC, ...(await live()), prices: null });
  const errs = [], vc = new VirtualConsole(), intervals = [];
  vc.on("jsdomError", (e) => errs.push(String(e.message || e)));
  const dom = new JSDOM(landingPage(U, "nor", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(win) {
      try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
      win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
      win.addEventListener("error", (e) => errs.push(String(e.message)));
      const real = win.setInterval.bind(win); win.setInterval = (f, ms) => { const i = real(f, ms); intervals.push({ f, ms }); return i; };
      win.fetch = async (path, init) => {
        const p = String(path), h = (init && init.headers) || {}; cans[p] = h["X-Stmt-Can"] || "";
        if (p === "/open") return reply(200, { byMaster: false, wrap: await C.wrapKey(PASS, ck), wrapMaster: null, session: "sess-or", ...(await account()) });
        if (p === "/account") { n.account++; return reply(200, await account()); }
        if (p === "/account/stamp") { n.stamp++; const l = await live(); return reply(200, { ok: true, issued: "2026-09-01", liveStatus: "current", ...(l.seen ? { seen: l.seen, live: null } : { live: { at: l.live.at, buildId: l.live.buildId } }), prices: null, card: null }); }
        if (p === "/orders") return reply(200, { ok: true, orders: [], claims: [] });
        if (p === "/hours") return reply(200, { open: true });
        if (p === "/bulletin") return reply(200, { ok: true, lines: [], mode: "run" });
        if (p === "/thread") return reply(200, { ok: true, thread: { at: null, msgs: [] } });
        return reply(404, { ok: false });
      };
    } });
  const w = dom.window, d = w.document, work = pageWork(w);
  try {
    d.getElementById("un").value = U; d.getElementById("pw").value = PASS;
    d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
    await wait(() => !d.getElementById("tabs").hidden); await work.quiet();
    const settle = async () => { await work.quiet(); await new Promise((r) => setTimeout(r, 60)); await work.quiet(); };
    const tick = async () => { const t = intervals.filter((i) => i.ms === 10000).pop(); if (t) t.f(); await settle(); return !!t; };
    const shown = () => (d.getElementById("out").textContent || "").replace(/\s+/g, " ");
    await settle();
    ok(/Statement seven/.test(shown()) && cans["/open"] === "3", "P1 the account draws the statement sealed to it, and the open said the page can: " + J([shown().slice(0, 80), cans["/open"], errs.slice(0, 2)]));
    const src = landingPage(U, "nor", null), roads = ["/passkey/open", "/handover/open", "/open", "/remember/open"].map((p) => { const i = src.indexOf("fetch('" + p + "'"); return i > 0 && /headers:CAN,/.test(src.slice(i, i + 130)); });
    const links = src.split("fetch('/open-link'").slice(1).map((x) => [/peek:true/.test(x.slice(0, 200)), /headers:CAN,/.test(x.slice(0, 130))]);
    ok(roads.every(Boolean) && links.length === 2 && links.every(([peek, can]) => peek !== can), "P1 every road into the account says so, the peek of a link aside: " + J([roads, links]));

    const a0 = n.account; await tick(); const a1 = n.account, s1 = n.stamp;
    state.rev = 8; state.marker = "Statement eight"; await tick(); const a2 = n.account; await tick(); const a3 = n.account;
    ok(a1 === a0 && s1 > 0 && a2 === a0 + 1 && a3 === a2 && /Statement eight/.test(shown()) && !/Statement seven/.test(shown()) && cans["/account"] === "3" && cans["/account/stamp"] === "3",
      "P2 an unmoved stamp reads nothing more, and a moved one is one read and the new statement: " + J([a0, a1, a2, a3, shown().slice(0, 60)]));

    state.rev = 9; state.inner = BUILD + ".8"; state.marker = "Statement wrong"; await tick(); const wrong = shown();
    state.rev = 10; state.inner = null; state.spoil = true; state.marker = "Statement spoiled"; await tick(); const spoiled = shown();
    ok(!/Statement (wrong|eight|seven)/.test(wrong) && !/Statement/.test(spoiled.replace(/Statement of account/gi, "")) && /could not/i.test(wrong) && /could not/i.test(spoiled), "P3 a stamp inside that is not the one beside it, or a document that does not open, is said and nothing old is drawn: " + J([wrong.slice(0, 90), spoiled.slice(0, 90)]));

    state.spoil = false; state.road = "kv"; state.rev = 11; state.marker = "Statement eleven"; await tick(); const usual = shown(), a5 = n.account; await tick(); const a6 = n.account;
    state.rev = 12; state.marker = "Statement twelve"; await tick(); const next = shown();
    ok(/Statement eleven/.test(usual) && a6 === a5 && /Statement twelve/.test(next) && n.account === a5 + 1, "P4 the usual kind still opens, settles, and is followed when it is published again: " + J([usual.slice(0, 60), next.slice(0, 60), a5, a6, n.account]));
    const fetch0 = w.fetch; let level = false;
    w.fetch = async (p, init) => { const r = await fetch0(p, init); if (String(p) === "/account/stamp") { const j = await r.json(); return reply(200, { ...j, live: null, seen: id() + "|" + DAY }); } if (String(p) === "/account") { const j = await r.json(); return reply(200, level ? { ...j, seen: id() + "|" + DAY } : j); } return r; };
    const b0 = n.account; await tick(); const b1 = n.account; await tick(); const b2 = n.account; level = true; await tick(); const b3 = n.account; await tick();
    ok(b1 === b0 + 1 && b2 === b1 + 1 && b3 === b2 + 1 && n.account === b3, "P4 a statement that is not level is asked again at each poll, and one that is settles: " + J([b0, b1, b2, b3, n.account]));
    ok(!errs.length, "the page threw nothing: " + J(errs.slice(0, 3)));
  } finally { w.close(); }
}
