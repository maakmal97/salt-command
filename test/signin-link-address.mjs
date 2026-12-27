/* test/signin-link-address.mjs: A SIGN-IN LINK KEEPS ITS TOKEN OUT OF EVERY ADDRESS THE SITE IS ASKED FOR (his yes, 27 Dec 2026).
 *
 * Workers Logs keep the address of every request and hide the long ids in it by guesswork. A link was /s/<token>, so its token was in that address;
 * it is /s#<token> now, and what follows the # stays in the browser. Every token and username here is invented. Each check was proved red by its own
 * mutation (test/signin-link-address.mutations.json).
 *   A1  the link his page is handed: /s, then the token after the #, in the words and the QR alike
 *   A2  opened and signed in with, driven through the Worker: the token is in no address and no header, only in the body of /open-link
 *   A3  a link of the old form still opens, and leaves the address bar's path before a reload could send it again
 *   A4  a link cut short lands on the door, which says part of it is missing, and asks the site nothing
 *   A5  a second link opened over the first in the same tab asks for its page afresh
 *   A6  a banner tapped while the page is on a link brings that page forward
 *   A7  the site answers /s and an old link with the same door, and any other path under it with its 404 */
import { webcrypto } from "node:crypto";
import counter from "../stmt/worker.js";
import QR from "../stmt/qr.js";
import { newSignin } from "../stmt/signin.js";
import { SW_JS } from "../stmt/sw.js";
import * as C from "../tools/stmt-crypto.mjs";
import { surface } from "./test-surface-harness.mjs";

const J = JSON.stringify, U = "aaaa-2222", AT = "https://counter.fixture.test";

export async function run({ ok }) {
  const { JSDOM, VirtualConsole } = await import("jsdom");
  const s = await surface(), wins = [], ck = await C.contentKey("link-address-secret", U);
  const until = async (f, n = 200) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 20)); return !!f(); };
  /* a browser's own part: the page is asked for without what follows the #, and every request after it is noted as a log would keep it */
  const open = async (url) => {
    const seen = [], nav = [], ask = async (path, init = {}) => {
      const r = new Request(new URL(path, AT), init); seen.push({ path: new URL(r.url).pathname, url: r.url, headers: J([...r.headers]), body: String(init.body || "") });
      return counter.fetch(r, s.env, { waitUntil() {} }); };
    const bare = new URL(url); bare.hash = "";
    const page = await ask(bare.href), html = await page.text(), vc = new VirtualConsole();
    vc.on("jsdomError", (e) => { const m = String((e && e.message) || e); if (/navigation/i.test(m)) nav.push(m); });
    const dom = new JSDOM(html, { url, runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc, beforeParse(win) {
      Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
      win.fetch = async (path, init) => { const r = await ask(path, init); return { ok: r.ok, status: r.status, headers: r.headers, json: () => r.json(), text: () => r.text() }; };
    } });
    const w = dom.window, none = { hidden: true, disabled: true, textContent: "", click() {} }, $ = (id) => w.document.getElementById(id) || none; wins.push(w);   /* a 404 has none of the page's parts: the check fails, and does not throw */
    return { w, $, seen, nav, status: page.status, at: () => w.location.pathname + w.location.search + w.location.hash };
  };
  const ready = (p) => until(() => !p.$("link").hidden && !p.$("linkGo").disabled), go = (p) => { p.$("linkGo").click(); return until(() => !p.$("tabs").hidden); };
  const tells = (p, tok) => p.seen.filter((q) => (q.url + q.headers).includes(tok)).map((q) => q.path);
  try {
    await s.store.put("roster", J([{ code: "CX0-AA", username: U }]));
    await s.store.put("u:" + U, J({ u: U, issued: "2026-12-01", wrap: { v: 2 }, env: await C.encryptWith(ck, J({ statements: [] })) }));
    const mint = async () => { const token = newSignin(); return { token, ...await (await s.owner("/all/signin/" + U, { token, wrap: await C.wrapKey(token, ck) })).json() }; };

    /* A1 */
    const a = await mint(), at = new URL(a.url || AT);
    ok(a.ok && a.url === AT + "/s#" + a.token && !(at.pathname + at.search).includes(a.token) && a.msg.includes(a.url + "\n") && J(a.qr) === J(QR.qrMatrix(a.url)) && a.msg.split(a.token).length === 2,
      "A1 the link is /s and then the token after the #, in the words and the QR alike: " + J([at.pathname, at.hash.length, a.ok]));

    /* A2 */
    const p = await open(a.url), up = await ready(p), before = p.at(), inside = await go(p), sent = p.seen.filter((q) => q.body.includes(a.token)).map((q) => q.path);
    ok(up && inside && before === "/s#" + a.token && p.at() === "/" && p.seen[0].path === "/s" && p.seen.length > 2, "A2 it opens the account it was made for, and the address is clean after: " + J([up, inside, p.at(), p.seen.map((q) => q.path)]));
    ok(!tells(p, a.token).length && sent.length >= 2 && sent.every((x) => x === "/open-link"), "A2 the token is in no address and no header the site was sent, only in the body of the opening: " + J([tells(p, a.token), sent]));

    /* A3 */
    const b = await mint(), old = await open(AT + "/s/" + b.token), upOld = await ready(old), atOld = old.at(), long = old.w.history.length;
    ok(old.status === 200 && upOld && atOld === "/s#" + b.token && long === 1, "A3 a link of the old form opens on its page, its address rewritten at once with no entry added: " + J([old.status, upOld, atOld.slice(0, 3), long]));
    ok(await go(old) && old.at() === "/" && J(tells(old, b.token)) === J(["/s/" + b.token]), "A3 and signs in, the site sent its token in an address only that first time: " + tells(old, b.token).length);

    /* A4 */
    const c = await mint(), shorts = ["/s", "/s#", "/s#" + c.token.slice(0, 12), "/s#" + c.token + "."], shut = [];
    for (const x of shorts) { const q = await open(AT + x); await until(() => !q.$("gate").hidden); shut.push([!q.$("gate").hidden && q.$("link").hidden, q.at(), /^Part of that link is missing[.]/.test(q.$("msg").textContent), q.seen.some((r) => r.path === "/open-link")]); }
    ok(shut.every((r) => J(r) === J([true, "/", true, false])), "A4 no token, part of one, or one with a mark on its end: the door, at its own address, saying part of the link is missing, and nothing asked: " + J(shut));

    /* A5 */
    const d = await mint(), two = await open(c.url); await ready(two); const still = two.nav.length;
    two.w.location.hash = "#" + d.token; const moved = await until(() => two.nav.length > still, 50);
    const home = await open(AT + "/"); await until(() => !home.$("gate").hidden); const quiet = home.nav.length; home.w.location.hash = "#thread"; await new Promise((r) => setTimeout(r, 60));
    ok(still === 0 && moved && home.nav.length === quiet, "A5 another link opened over one still waiting asks for the page afresh, and the door's address may change without a load: " + J([still, moved, home.nav.length - quiet]));

    /* A6 */
    const tap = async (url) => { const on = {}, told = []; let opened = "", front = false, p6;
      const client = { url, postMessage: (m) => told.push(m), focus: async () => { front = true; } };
      const self = { addEventListener: (k, f) => { on[k] = f; }, registration: { scope: AT + "/" }, location: { href: AT + "/sw.js" }, skipWaiting() {},
        clients: { matchAll: async () => [client], openWindow: async (u) => { opened = u; }, claim() {} } };
      new Function("self", "caches", "fetch", SW_JS)(self, {}, async () => Response.json({}));
      on.notificationclick({ notification: { close() {}, data: { url: "./#thread", thread: true } }, waitUntil: (x) => { p6 = x; } }); await p6; return [front, told.length, opened]; };
    const taps = [await tap(AT + "/s#" + d.token), await tap(AT + "/s/" + d.token), await tap(AT + "/"), await tap(AT + "/staff")];
    ok(J(taps) === J([[true, 1, ""], [true, 1, ""], [true, 1, ""], [false, 0, "./#thread"]]), "A6 a banner tapped with a link's page open brings that page forward, as the door is, and another page opens the Counter anew: " + J(taps));

    /* A7 */
    const get = (path, method = "GET") => counter.fetch(new Request(AT + path, { method }), s.env, { waitUntil() {} }), text = async (path) => (await (await get(path)).text()).replace(/nonce="[^"]*"/g, "");
    const codes = []; for (const [path, m] of [["/s"], ["/s/"], ["/s", "HEAD"], ["/s", "POST"], ["/s/" + d.token], ["/s/" + d.token, "POST"], ["/s/CX0-AA"], ["/s/a/b"], ["/sx"], ["/s." + d.token]]) codes.push((await get(path, m)).status);
    ok(J(codes) === J([200, 200, 200, 405, 200, 405, 404, 404, 404, 404]) && await text("/s") === await text("/s/" + d.token) && !(await text("/s/" + d.token)).includes(d.token),
      "A7 /s and an old link serve the one door, naming no token, and nothing else under it answers: " + J(codes));
    const says = []; for (const path of ["/s", "/s/" + d.token]) { const r = await get(path); says.push(r.headers.get("referrer-policy"), r.headers.get("cache-control")); }
    ok(says.every((v, i) => (i % 2 ? /no-store/ : /^no-referrer$/).test(v || "")), "A7 and neither tells a browser it may name the page's address to anyone, or keep the page: " + J(says));
  } finally { await new Promise((r) => setTimeout(r, 200)); for (const w of wins) { try { w.close(); } catch (e) { /* best effort */ } } s.close(); }
}
