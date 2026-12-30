/* the sign-in lock, the page side.
 * The Worker side (a five-minute admin key, renewed at /all/keep, minted by a passkey too) is test/admin-door.mjs, item 10.
 *   A  a phone holding a passkey for an account opens on the door, never by itself: no remembered open is asked, the key it still remembered
 *      goes (here and on the site), and the door says it is locked, names the face or the finger on the passkey's control and fills the username
 *   B  the face opens it; away five minutes or more it is locked again on its return, the account out of sight and the session gone; the face
 *      again puts it back where it was; away less than five minutes it re-reads as before
 *   C  a phone that cannot keep a passkey is never offered the lock and never locked
 *   D  on a locked phone the password still signs in, and the tick remembers nothing
 *   E  a sign-in by password, link or code offers the lock in one Sheet: Not now leaves the phone as it was; Turn on saves a passkey, burns the
 *      remembered key and locks the phone; a passkey the account has that this phone cannot find turns the button to Save a new passkey
 *   F  Salt Admin's door: an unlocked phone is offered the lock before /admin/enter, whichever way it is answered; a locked phone says Salt
 *      Admin asks each time, and its face goes straight on to /admin/enter
 *   G  his page with the door on sends him back on a fresh open and on a return after five minutes away, keeps the key while it is in view, and
 *      takes the door's way back once; with the door off nothing of it runs */
import { webcrypto } from "node:crypto";

const U = "abcd-efgh", PASS = "2345-6789-abcd-efgh";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const REM_T = "r".repeat(32), PK_T = "T".repeat(32);
const b64 = (u8) => Buffer.from(u8).toString("base64");
const b64u = (u8) => b64(u8).replace(/[+]/g, "-").replace(/[/]/g, "_").replace(/=+$/, "");

/* the page's pkSeal, as the Worker's record of a passkey's wrap holds it: HKDF over the phone's half and the Worker's share, then AES-GCM */
async function seal(half, share, ck) {
  const s = Buffer.from(share.replace(/-/g, "+").replace(/_/g, "/"), "base64"), ikm = new Uint8Array(half.length + s.length);
  ikm.set(half, 0); ikm.set(s, half.length);
  const base = await webcrypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveKey"]);
  const k = await webcrypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: new TextEncoder().encode("salt-counter passkey v1") },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  return { v: 3, iv: b64(iv), ct: b64(new Uint8Array(await webcrypto.subtle.encrypt({ name: "AES-GCM", iv }, k, ck))) };
}

export async function run({ ok, pageWork }) {
  const P = await import("../stmt/page.js");
  const C = await import("../tools/stmt-crypto.mjs");
  const { JSDOM, VirtualConsole } = await import("jsdom");
  const ck = await C.contentKey("signin-lock-secret", U), env = await C.encryptWith(ck, JSON.stringify({ statements: [] }));
  const half = webcrypto.getRandomValues(new Uint8Array(32)), SHARE = b64u(webcrypto.getRandomValues(new Uint8Array(16)));
  const wrapPw = await C.wrapKey(PASS, ck), pkWrap = await seal(half, SHARE, ck);
  const LINK = "L".repeat(32), QR = "Q".repeat(24), wrapLink = await C.wrapKey(LINK, ck), wrapQr = await C.wrapKey(QR, ck);
  const PKREC = JSON.stringify({ u: U, c: "cred-1", t: PK_T, k: b64(half) }), REMREC = JSON.stringify({ u: U, t: REM_T, k: b64(new Uint8Array(32)) });
  const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
  const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return f(); };
  const wins = [];

  /* a Counter page (or Salt Admin's door, at /admin) with a phone's memory, a browser that keeps passkeys (keys) or none, and the site */
  const page = async ({ at = "/", stored = {}, keys = true, has = [], get = "ok", admin = 0, once = false } = {}) => {
    const st = { posts: [], creates: 0, gets: 0, nav: [] }, store = new Map(Object.entries(stored));
    let skew = 0, vis = "visible", work;
    const vc = new VirtualConsole();
    vc.on("jsdomError", (e) => { const m = String((e && e.message) || e); if (/navigation/i.test(m)) st.nav.push(m); });
    const opened = (session, extra) => Object.assign({ ok: true, u: U, env, session, prices: null }, admin ? { admin, adminLabel: "Salt Admin" } : {}, extra);
    const dom = new JSDOM(P.landingPage("", "nlock", null), { url: "https://site.test" + at, runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc,
      beforeParse(win) {
        try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
        Object.defineProperty(win.navigator, "userAgent", { value: IPHONE, configurable: true });
        Object.defineProperty(win, "localStorage", { configurable: true, value: {
          getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)),
          removeItem: (k) => store.delete(k), clear: () => store.clear(), key: () => null, get length() { return store.size; } } });
        win.scrollTo = () => {}; win.open = () => null; win.HTMLElement.prototype.scrollIntoView = function () {};
        const now = win.Date.now.bind(win.Date);
        win.Date.now = () => now() + skew;
        Object.defineProperty(win.document, "visibilityState", { configurable: true, get: () => vis });
        Object.defineProperty(win.document, "hidden", { configurable: true, get: () => vis !== "visible" });
        if (keys) {
          win.PublicKeyCredential = function PublicKeyCredential() {};
          win.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = async () => true;
          const bytes = (n) => new win.Uint8Array([n, n + 1, n + 2]).buffer;
          Object.defineProperty(win.navigator, "credentials", { configurable: true, value: {
            create: async () => { st.creates++;
              return { id: "cred-new", rawId: bytes(1), getClientExtensionResults: () => ({}),
                response: { clientDataJSON: bytes(2), getPublicKey: () => bytes(3), getAuthenticatorData: () => bytes(4), getPublicKeyAlgorithm: () => -7 } }; },
            get: async () => { st.gets++;
              if (get !== "ok") throw Object.assign(new Error("No passkey was found."), { name: "NotAllowedError" });
              return { id: "cred-1", getClientExtensionResults: () => ({}), response: { clientDataJSON: bytes(1), authenticatorData: bytes(4), signature: bytes(7) } }; } } });
        }
        win.fetch = async (path, init) => {
          const p = String(path), body = init && init.body ? JSON.parse(init.body) : null;
          st.posts.push({ p, body, session: ((init && init.headers) || {})["X-Stmt-Session-Token"] || "", keepalive: !!(init && init.keepalive) });
          const ans = (status, j) => ({ ok: status < 300, status, json: async () => j });
          if (p === "/open") return ans(200, opened("sess-pw", { byMaster: false, wrap: wrapPw }));
          if (p === "/open-link") return body && body.peek ? ans(200, { ok: true, u: U }) : ans(200, opened("sess-link", { wrap: wrapLink }));
          if (p === "/handover/open") return ans(200, opened("sess-code", { wrap: wrapQr, token: QR }));
          if (p === "/remember/open") return ans(500, { ok: false, error: "fault" });
          if (p === "/remember") return ans(200, { ok: true, token: REM_T, days: 30 });
          if (p === "/passkey/challenge") return ans(200, { ok: true, challenge: "AAAAAAAAAAAAAAAAAAAAAA" });
          if (p === "/passkey/new") return ans(200, { ok: true, challenge: "BBBBBBBBBBBBBBBBBBBBBB", share: SHARE, user: "dXNlcg", has });
          if (p === "/passkey/save") return ans(200, { ok: true, t: PK_T });
          if (p === "/passkey/link") return ans(200, { ok: true, share: SHARE, roams: false });
          if (p === "/passkey/wrap") return ans(200, { ok: true, t: PK_T });
          if (p === "/passkey/open") return ans(200, once ? { ok: true, once: true, u: U, share: SHARE } : opened("sess-pk", { wrap: pkWrap, share: SHARE }));
          if (p === "/admin/enter") return ans(200, { ok: true, go: "/all" });
          if (p === "/account") return ans(200, { ok: true, env });
          return ans(200, { ok: true, orders: [], claims: [] });
        };
        work = pageWork(win);
      } });
    wins.push(dom.window);
    const W = dom.window, D = W.document, $ = (id) => D.getElementById(id);
    await work.quiet();
    const g = { W, D, $, st, store, work,
      quiet: () => work.quiet(),
      inside: () => !$("tabs").hidden && $("gate").hidden,
      door: () => !$("gate").hidden && $("tabs").hidden,
      sheet: () => { const s = $("faceSheet"); return s && !s.hidden && s.open !== false ? s : null; },
      after: (n) => st.posts.slice(n),
      has: (path, from = 0) => st.posts.slice(from).filter((x) => x.p === path),
      signIn: async ({ tick = false } = {}) => {
        $("un").value = U; $("pw").value = PASS; $("rem").checked = tick;
        $("f").dispatchEvent(new W.Event("submit", { bubbles: true, cancelable: true }));
        await until(() => !$("tabs").hidden); await work.quiet();
      },
      face: async () => { $("pkGo").click(); await until(() => !$("tabs").hidden); await work.quiet(); },
      restored: async (ms) => {
        vis = "hidden"; D.dispatchEvent(new W.Event("visibilitychange")); await work.quiet();
        skew += ms;
        const ev = new W.Event("pageshow"); Object.defineProperty(ev, "persisted", { value: true }); W.dispatchEvent(ev); await work.quiet();
        vis = "visible";
      },
      away: async (ms) => {
        vis = "hidden"; D.dispatchEvent(new W.Event("visibilitychange")); await work.quiet();
        skew += ms;
        vis = "visible"; D.dispatchEvent(new W.Event("visibilitychange")); await work.quiet();
      } };
    return g;
  };
  const LOCKED = "This phone is locked. Open it with your face or fingerprint, or sign in with your password.";
  const LOCKED_ADMIN = "Each time this opens, it asks for your face or fingerprint. Or sign in with your password.";

  try {
    /* A. a locked phone opens on the door */
    const a = await page({ stored: { "salt-stmt-passkey": PKREC, "salt-stmt-remember": REMREC } });
    const burnt = a.has("/logout").filter((x) => x.body && x.body.token === REM_T);
    ok(a.door() && a.has("/remember/open").length === 0 && burnt.length === 1 && !a.store.has("salt-stmt-remember") && a.store.has("salt-stmt-passkey"),
      "A: a phone holding a passkey for the account opens on the door, never by itself: no remembered open is asked and the key it still remembered goes from the phone and the site: "
      + JSON.stringify({ door: a.door(), posts: a.st.posts.map((x) => x.p) }));
    ok(!a.$("pkGo").hidden && t(a.$("pkGo")) === "Open with face or fingerprint" && t(a.$("msg")) === LOCKED && a.$("un").value === U,
      "A: the door says the phone is locked, names the face or the finger on the passkey's control and fills the username for the password: "
      + JSON.stringify([t(a.$("pkGo")), t(a.$("msg")), a.$("un").value]));

    const a0 = await page({ stored: { "salt-stmt-passkey": JSON.stringify({ u: U, c: "cred-1", t: PK_T }), "salt-stmt-remember": REMREC } });
    ok(a0.has("/remember/open").length === 1 && a0.store.has("salt-stmt-remember") && t(a0.$("msg")) !== LOCKED,
      "A: a passkey record that holds no half of this phone's key cannot open it, so it locks nothing and the remembered phone opens as before");

    /* B. the face opens it; five minutes away locks it again; the face puts it back where it was; under five minutes re-reads */
    await a.face();
    const opens = a.has("/passkey/open");
    ok(a.inside() && opens.length === 1 && opens[0].body.t === PK_T && opens[0].body.id === "cred-1",
      "B: the face opens the account by the passkey's own road: " + JSON.stringify({ inside: a.inside(), opens: opens.map((x) => x.body && x.body.id) }));
    const stmtTab = a.D.querySelector('#tabs button[data-t="stmt"]');
    if (stmtTab) { stmtTab.click(); await a.quiet(); }
    const placeBefore = a.$("tabs").getAttribute("data-place");
    const n1 = a.st.posts.length;
    await a.away(301000);
    /* the count of what was tapped goes as the page is left, before the lock, so it is the first of these and the only one of its kind */
    const went = a.after(n1).map((x) => x.p), left = went.indexOf("/tally") <= 0 && went.lastIndexOf("/tally") <= 0;
    const after1 = a.after(n1).filter((x) => x.p !== "/all/keep" && x.p !== "/tally");
    ok(a.door() && a.$("barw").hidden && t(a.$("msg")) === LOCKED && t(a.$("pkGo")) === "Open with face or fingerprint"
      && left && after1.every((x) => !x.session) && a.has("/account", n1).length === 0 && a.has("/passkey/challenge", n1).length === 1,
      "B: back after five minutes away, the phone is locked again: the account out of sight, the door asking for the face, nothing re-read and no request carries the session: "
      + JSON.stringify({ door: a.door(), said: t(a.$("msg")), after: after1.map((x) => x.p + (x.session ? "+session" : "")) }));
    await a.face();
    ok(a.inside() && placeBefore === "stmt" && a.$("tabs").getAttribute("data-place") === "stmt" && a.has("/passkey/open").length === 2,
      "B: the face again puts the account back where it was: " + JSON.stringify([placeBefore, a.$("tabs").getAttribute("data-place")]));
    const n2 = a.st.posts.length;
    await a.away(200000);
    ok(a.inside() && a.has("/account", n2).some((x) => x.session === "sess-pk"),
      "B: away less than five minutes, it re-reads as before and stays open: " + JSON.stringify(a.after(n2).map((x) => x.p)));
    await a.restored(301000);
    ok(a.door() && t(a.$("msg")) === LOCKED, "B: a page the browser brings back from its cache after five minutes away is locked again too");

    /* C. a phone that cannot keep a passkey */
    const c = await page({ keys: false });
    await c.signIn({ tick: true });
    await c.away(600000);
    ok(c.inside() && !c.sheet() && c.has("/passkey/new").length === 0 && c.has("/account").length >= 1,
      "C: a phone that cannot keep a passkey is never offered the lock, and ten minutes away it re-reads as ever: " + JSON.stringify({ inside: c.inside(), posts: c.st.posts.map((x) => x.p) }));

    /* D. the password on a locked phone */
    const d = await page({ stored: { "salt-stmt-passkey": PKREC }, has: ["cred-1"] });
    await d.signIn({ tick: true });
    ok(d.inside() && d.has("/remember").length === 0 && !d.store.has("salt-stmt-remember") && !d.sheet() && d.store.has("salt-stmt-passkey")
      && d.has("/passkey/new").length === 1,
      "D: on a locked phone the password still signs in, the tick remembers nothing and the lock is not offered again: " + JSON.stringify(d.st.posts.map((x) => x.p)));
    /* the review's M1: the passkey this phone holds is no longer the account's (removed elsewhere, Sign out everywhere): the lock is let go */
    const d2 = await page({ stored: { "salt-stmt-passkey": PKREC } });
    ok(d2.door() && t(d2.$("msg")) === LOCKED, "D: a phone whose passkey the account no longer has still opens on the locked door");
    await d2.signIn({ tick: true });
    ok(d2.inside() && !d2.store.has("salt-stmt-passkey") && d2.has("/remember").length === 1 && d2.store.has("salt-stmt-remember") && !!d2.sheet(),
      "D: and once the password signs in, the lock whose passkey the account no longer has is let go: the tick remembers the phone and the lock is offered again: "
      + JSON.stringify({ pk: d2.store.has("salt-stmt-passkey"), posts: d2.st.posts.map((x) => x.p), sheet: !!d2.sheet() }));
    /* the same with the tick left off: nothing is remembered, so the offer alone reads the passkeys and lets the lock go */
    const d3 = await page({ stored: { "salt-stmt-passkey": PKREC } });
    await d3.signIn({ tick: false });
    ok(d3.inside() && !d3.store.has("salt-stmt-passkey") && d3.has("/remember").length === 0 && !!d3.sheet(),
      "D: with the tick left off, the offer itself lets go of a lock whose passkey the account no longer has, and offers the lock again: "
      + JSON.stringify({ pk: d3.store.has("salt-stmt-passkey"), posts: d3.st.posts.map((x) => x.p), sheet: !!d3.sheet() }));

    /* the second review's L-b: a passkey used before the lock is read again at the next sign-in, so one removed meanwhile is let go */
    const d4 = await page({ stored: { "salt-stmt-passkey": PKREC } });
    await d4.face();
    await d4.away(301000);
    await d4.signIn({ tick: false });
    ok(d4.door() === false && !d4.store.has("salt-stmt-passkey") && !!d4.sheet(),
      "D: a passkey that opened the phone and was removed before the lock came back is let go at the password sign-in: "
      + JSON.stringify({ pk: d4.store.has("salt-stmt-passkey"), sheet: !!d4.sheet(), posts: d4.st.posts.map((x) => x.p) }));

    /* E. the offer */
    const e1 = await page();
    await e1.signIn({ tick: true });
    const s1 = e1.sheet();
    ok(!!s1 && t(e1.$("faceT")) === "Open with your face or fingerprint" && /Each open on this phone will ask for your face or fingerprint/.test(t(s1))
      && t(e1.$("faceGo")) === "Turn on" && t(e1.$("faceNo")) === "Not now" && e1.has("/remember").length === 1,
      "E: a password sign-in offers the lock in one Sheet, Turn on and Not now: " + JSON.stringify({ sheet: s1 ? t(s1) : null, h: t(e1.$("faceT")), go: t(e1.$("faceGo")), no: t(e1.$("faceNo")), posts: e1.st.posts.map((x) => x.p) }));
    e1.$("faceNo").click(); await e1.quiet();
    await e1.away(600000);
    ok(!e1.sheet() && e1.st.creates === 0 && e1.store.has("salt-stmt-remember") && !e1.store.has("salt-stmt-passkey") && e1.inside(),
      "E: Not now shuts it and leaves the phone as it was, remembered and never locked: " + JSON.stringify({ creates: e1.st.creates, inside: e1.inside() }));

    const e2 = await page();
    await e2.signIn({ tick: true });
    e2.$("faceGo").click(); await e2.quiet();
    const pk2 = JSON.parse(e2.store.get("salt-stmt-passkey") || "null"), saved = e2.has("/passkey/save");
    ok(!e2.sheet() && e2.st.creates === 1 && saved.length === 1 && !!saved[0].body.wrap && !!pk2 && pk2.u === U && pk2.c === "cred-new" && pk2.t === PK_T && !!pk2.k
      && e2.has("/logout").some((x) => x.body && x.body.token === REM_T) && !e2.store.has("salt-stmt-remember"),
      "E: Turn on saves a passkey, keeps it on the phone and burns the remembered key, here and on the site: " + JSON.stringify({ pk: pk2 && pk2.c, posts: e2.st.posts.map((x) => x.p) }));
    await e2.away(301000);
    ok(e2.door() && t(e2.$("msg")) === LOCKED, "E: and from then on the phone is locked: back after five minutes away it asks for the face");

    const e3 = await page({ has: ["cred-1"], get: "none" });
    await e3.signIn();
    e3.$("faceGo").click(); await e3.quiet();
    const say3 = e3.$("faceSay");
    ok(!!e3.sheet() && e3.st.gets === 1 && e3.st.creates === 0 && t(e3.$("faceGo")) === "Save a new passkey" && t(say3) === "Not turned on yet. Try again, or tap Not now." && say3.classList.contains("bad"),
      "E: where the account's passkey cannot be found on this phone, the Sheet stays, says so and offers to save a new one: " + JSON.stringify([t(e3.$("faceGo")), t(say3)]));
    e3.$("faceGo").click(); await e3.quiet();
    ok(!e3.sheet() && e3.st.creates === 1 && !!e3.store.get("salt-stmt-passkey"), "E: and the next tap saves one and locks the phone");
    const e3b = await page({ has: ["cred-1"] });
    await e3b.signIn({ tick: true });
    e3b.$("faceGo").click(); await e3b.quiet();
    const pk3 = JSON.parse(e3b.store.get("salt-stmt-passkey") || "null");
    ok(!e3b.sheet() && e3b.st.gets === 1 && e3b.st.creates === 0 && e3b.has("/passkey/link").length === 1 && e3b.has("/passkey/wrap").length === 1
      && !!pk3 && pk3.c === "cred-1" && e3b.has("/logout").some((x) => x.body && x.body.token === REM_T) && !e3b.store.has("salt-stmt-remember"),
      "E: where the account already has a passkey this phone finds, Turn on uses it, and the phone is locked the same way: " + JSON.stringify(e3b.st.posts.map((x) => x.p)));
    const e6 = await page({ stored: { "salt-stmt-remember": REMREC }, once: true });
    e6.$("pkGo").click(); await e6.quiet();
    await e6.signIn();
    const pk6 = JSON.parse(e6.store.get("salt-stmt-passkey") || "null");
    ok(e6.inside() && !!pk6 && pk6.c === "cred-1" && e6.has("/passkey/wrap").length === 1 && !e6.store.has("salt-stmt-remember")
      && e6.has("/logout").some((x) => x.body && x.body.token === REM_T) && !e6.sheet(),
      "E: a passkey this phone had nothing for, followed by the password once, files this phone's wrap and locks it, the remembered key gone, nothing offered: " + JSON.stringify(e6.st.posts.map((x) => x.p)));

    const e4 = await page({ at: "/s#" + LINK });
    await until(() => !e4.$("linkGo").disabled);
    e4.$("linkGo").click();
    await until(() => !e4.$("tabs").hidden); await e4.quiet();
    ok(e4.inside() && !!e4.sheet(), "E: a sign-in link offers the lock too");
    const e5 = await page({ at: "/app#qr." + QR });
    await until(() => !e5.$("tabs").hidden); await e5.quiet();
    ok(e5.inside() && e5.has("/handover/open").length === 1 && !!e5.sheet(), "E: and so does a code: " + JSON.stringify(e5.st.posts.map((x) => x.p)));

    /* F. Salt Admin's door */
    const f1 = await page({ at: "/admin", admin: 1 });
    await f1.signIn();
    const early = f1.has("/admin/enter").length;
    ok(!!f1.sheet() && early === 0, "F: at Salt Admin's door an unlocked phone is offered the lock before its key is asked for: " + JSON.stringify(f1.st.posts.map((x) => x.p)));
    f1.$("faceNo").click(); await f1.quiet();
    ok(!f1.sheet() && f1.has("/admin/enter").length === 1 && f1.has("/admin/enter")[0].session === "sess-pw" && f1.st.nav.length >= 1,
      "F: Not now goes on to the key and to Salt Admin: " + JSON.stringify({ enter: f1.has("/admin/enter").length, nav: f1.st.nav.length }));
    const f2 = await page({ at: "/admin", admin: 1 });
    await f2.signIn();
    f2.$("faceGo").click(); await f2.quiet();
    ok(!f2.sheet() && f2.st.creates === 1 && f2.has("/admin/enter").length === 1 && !!f2.store.get("salt-stmt-passkey"),
      "F: Turn on saves the passkey, then goes on to Salt Admin");
    const f3 = await page({ at: "/admin", admin: 1, stored: { "salt-stmt-passkey": PKREC } });
    ok(f3.door() && t(f3.$("msg")) === LOCKED_ADMIN && t(f3.$("pkGo")) === "Open with face or fingerprint",
      "F: on a locked phone Salt Admin's door says it asks each time it opens: " + JSON.stringify(t(f3.$("msg"))));
    await f3.face();
    await until(() => f3.has("/admin/enter").length > 0); await f3.quiet();
    ok(f3.has("/admin/enter").length === 1 && f3.has("/admin/enter")[0].session === "sess-pk" && f3.has("/passkey/new").length === 0 && !f3.sheet(),
      "F: and the face goes straight on to Salt Admin's key, nothing offered: " + JSON.stringify(f3.st.posts.map((x) => x.p)));
    const f4 = await page({ at: "/admin", admin: 1, once: true });
    f4.$("pkGo").click(); await f4.quiet();
    await f4.signIn();
    await until(() => f4.has("/admin/enter").length > 0); await f4.quiet();
    ok(f4.has("/passkey/wrap").length === 1 && !!f4.store.get("salt-stmt-passkey") && f4.has("/admin/enter").length === 1 && !f4.sheet()
      && f4.st.posts.findIndex((x) => x.p === "/passkey/wrap") < f4.st.posts.findIndex((x) => x.p === "/admin/enter"),
      "F: a passkey that found nothing, then the password once, files this phone's wrap first and then goes on to Salt Admin, nothing offered: " + JSON.stringify(f4.st.posts.map((x) => x.p)));
  } finally { for (const w of wins.splice(0)) w.close(); }

  /* G. his page with the door on */
  const owner = async ({ door = true, query = "", navType = "navigate", keep = null, leaveMs = 0 } = {}) => {
    const st = { posts: [], nav: [], ticks: [], cleared: [], navAt: 0, leftAt: 0 };
    let skew = 0, vis = "visible", work;
    const vc = new VirtualConsole();
    vc.on("jsdomError", (e) => { const m = String((e && e.message) || e); if (/navigation/i.test(m)) { st.nav.push(m); if (!st.navAt) st.navAt = Date.now(); } });
    const dom = new JSDOM(P.landingPage("", "nown", { master: "fixture-master", accounts: [], door }).replace("  function fmtWhen(v){", "  window.__owner=function(s){return eval(s);};\n  function fmtWhen(v){"), { url: "https://site.test/all" + query, runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc,
      beforeParse(win) {
        try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
        win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = function () {};
        const now = win.Date.now.bind(win.Date);
        win.Date.now = () => now() + skew;
        win.performance.getEntriesByType = (k) => (k === "navigation" && navType ? [{ type: navType }] : []);
        const si = win.setInterval.bind(win), ci = win.clearInterval.bind(win);
        win.setInterval = (f, ms, ...a) => { const id = si(f, ms, ...a); if (ms === 120000) st.ticks.push({ id, f }); return id; };
        win.clearInterval = (id) => { st.cleared.push(id); return ci(id); };
        Object.defineProperty(win.document, "visibilityState", { configurable: true, get: () => vis });
        Object.defineProperty(win.document, "hidden", { configurable: true, get: () => vis !== "visible" });
        win.fetch = async (path, init) => {
          st.posts.push({ p: String(path), method: (init && init.method) || "GET", keepalive: !!(init && init.keepalive), redirect: init && init.redirect });
          /* keep: how /all/keep answers (a key outlived: 401, or Access's redirect); leaveMs: a Leave that answers late */
          if (keep && String(path) === "/all/keep") return Object.assign({ ok: false, status: 0, type: "basic", json: async () => ({ ok: false }) }, keep);
          if (leaveMs && String(path) === "/all/leave") return new Promise((r) => setTimeout(() => { st.leftAt = Date.now(); r({ ok: true, status: 200, json: async () => ({ ok: true }) }); }, leaveMs));
          return { ok: true, status: 200, json: async () => ({ ok: true, accounts: [], refs: [], tiers: [], claims: [], threads: [], pools: [], lines: [], orders: [], drafts: [], queue: [] }) };
        };
        work = pageWork(win);
      } });
    wins.push(dom.window);
    const W = dom.window, D = W.document;
    await work.quiet();
    await until(() => st.posts.some((x) => x.p === "/all/leave") ? st.nav.length > 0 : true);
    const of = (path, from = 0) => st.posts.slice(from).filter((x) => x.p === path && x.method === "POST");
    return { W, D, st, of, quiet: () => work.quiet(),
      restored: async (ms) => { skew += ms; const ev = new W.Event("pageshow"); Object.defineProperty(ev, "persisted", { value: true }); W.dispatchEvent(ev); await work.quiet();
        await until(() => st.posts.some((x) => x.p === "/all/leave") ? st.nav.length > 0 : true); },
      tick: async () => { for (const k of st.ticks) k.f(); await work.quiet(); },
      hide: async () => { vis = "hidden"; D.dispatchEvent(new W.Event("visibilitychange")); await work.quiet(); },
      show: async (ms) => { skew += ms; vis = "visible"; D.dispatchEvent(new W.Event("visibilitychange")); await work.quiet(); await until(() => st.posts.some((x) => x.p === "/all/leave") ? st.nav.length > 0 : true); } };
  };
  try {
    const g1 = await owner({});
    ok(g1.of("/all/leave").length === 1 && g1.D.body.classList.contains("ended") && g1.st.nav.length >= 1,
      "G: with the door on, a fresh open of his page burns this browser's key and goes back to the door: " + JSON.stringify({ posts: g1.of("/all/leave").length, nav: g1.st.nav.length }));
    const g2 = await owner({ query: "?from=admin" });
    ok(g2.of("/all/leave").length === 0 && !g2.D.body.classList.contains("ended") && g2.W.location.search === "",
      "G: the door's own way back stays, and the address loses it, so it is taken once: " + JSON.stringify(g2.W.location.href));
    await g2.hide();
    const kept = g2.of("/all/keep");
    ok(kept.length === 1 && kept[0].keepalive === true, "G: as the page hides it renews the key once, sent so the page's going cannot drop it: " + JSON.stringify(kept));
    await g2.show(120000);
    ok(g2.of("/all/leave").length === 0 && g2.of("/all/keep").length === 2 && g2.of("/all/keep")[1].keepalive === false,
      "G: back within five minutes it stays and renews the key again");
    await g2.tick();
    const inView = g2.of("/all/keep").length;
    await g2.hide(); const hid = g2.of("/all/keep").length; await g2.tick();
    ok(g2.st.ticks.length === 1 && inView === 3 && g2.of("/all/keep").length === hid,
      "G: every two minutes in view it renews the key, and not while hidden: " + JSON.stringify({ ticks: g2.st.ticks.length, inView, hid, after: g2.of("/all/keep").length }));
    await g2.show(60000);
    await g2.hide();
    await g2.show(301000);
    ok(g2.of("/all/leave").length === 1 && g2.D.body.classList.contains("ended") && g2.st.cleared.includes(g2.st.ticks[0].id),
      "G: back after five minutes away it goes back to the door, and stops renewing");
    const g5 = await owner({ query: "?from=admin" });
    await g5.hide(); await g5.restored(301000);
    ok(g5.of("/all/leave").length === 1, "G: so does a page the browser brings back from its cache after five minutes away");
    /* names inside their thirty minutes go as the door comes, and so does an unlock still being read */
    const OPEN = "makerVaultTurn++; makerVault={base:null,names:{},places:{},slip:null}; makerVaultAt=Date.now(); 1";
    const g9 = await owner({ query: "?from=admin" });
    g9.W.__owner(OPEN); await g9.hide(); const stays = g9.W.__owner("!!makerVault");
    await g9.show(301000);
    ok(stays === true && g9.of("/all/leave").length === 1 && g9.W.__owner("!!makerVault") === false, "G: names open as he leaves are locked when the door comes, five minutes on");
    const g10 = await owner({ query: "?from=admin", keep: { status: 401 } });
    g10.W.__owner("makerVaultTurn=1; 1"); await g10.tick();
    ok(g10.of("/all/leave").length === 1 && g10.W.__owner("makerVaultTurn") > 1, "G: an unlock still being read as the door comes lands on nothing");
    const g3 = await owner({ navType: "reload" });
    ok(g3.of("/all/leave").length === 0 && !g3.D.body.classList.contains("ended"), "G: a reload is not an open: the page stays");
    /* the review's M2: a keep the key has outlived, answered 401 or by Access's redirect, takes the page back to the door while in view */
    for (const [name, ans] of [["401", { status: 401 }], ["Access's redirect", { status: 0, type: "opaqueredirect" }]]) {
      const g6 = await owner({ query: "?from=admin", keep: ans });
      await g6.tick();
      await until(() => g6.st.nav.length > 0);
      ok(g6.of("/all/keep").length === 1 && g6.of("/all/keep")[0].redirect === "manual" && g6.of("/all/leave").length === 1 && g6.D.body.classList.contains("ended") && g6.st.nav.length >= 1,
        "G: a keep answered " + name + " while the page is in view goes back to the door: " + JSON.stringify({ keep: g6.of("/all/keep"), leave: g6.of("/all/leave").length, nav: g6.st.nav.length }));
    }
    const g7 = await owner({ query: "?from=admin", keep: { status: 401 } });
    await g7.hide();
    ok(g7.of("/all/keep").length === 1 && g7.of("/all/leave").length === 0 && !g7.D.body.classList.contains("ended"),
      "G: the keep sent as the page hides is not acted on: the return decides");
    /* the review's L4: a Leave that hangs does not hold the page: the door comes within three seconds */
    const g8 = await owner({ leaveMs: 4500 });
    await until(() => g8.st.nav.length > 0 && g8.st.leftAt > 0, 500);
    ok(g8.st.nav.length >= 1 && g8.st.navAt > 0 && g8.st.leftAt > 0 && g8.st.navAt < g8.st.leftAt,
      "G: a Leave that answers late does not hold the page: it goes to the door first: " + JSON.stringify({ nav: g8.st.nav.length, early: g8.st.leftAt - g8.st.navAt }));
    const g4 = await owner({ door: false });
    await g4.hide(); await g4.show(600000);
    ok(g4.of("/all/leave").length === 0 && g4.of("/all/keep").length === 0 && !g4.D.body.classList.contains("ended"),
      "G: with the door off nothing of it runs: no leave, no keep, ten minutes away included");
  } finally { for (const w of wins.splice(0)) w.close(); }
}
