/* test/strictly-once.mjs: A LINK, A CODE, ITS KEY AND A PASSKEY'S CHALLENGE OPEN ONCE, AND A HUNDRED WRONG TRIES AT ONCE ARE TEN (his "make one-time codes
 * and links work strictly once", 27 Dec 2026).
 *
 * The store here is KV as it behaves at the worst moment: what was written or deleted is not seen by a read until `settle()`, so every request sent before
 * that finds the link unspent and the count at nothing, whatever order they come in. Only stmt/signins.js can tell them apart. Every token, name and key
 * here is invented. Each check was proved red by its own mutation (test/strictly-once.mutations.json).
 *   O1  twenty at the same instant from twenty addresses: one opens, and with a store that never catches up a later one does not either
 *   O2  the page that spent a link asks again and is let in again for two minutes, and nobody else is
 *   O3  a hundred wrong passwords at once: ten looked at, ninety told too many; the right one is refused after them; the same for codes, an address and the site
 *   O4  a right password lets go of its own try and forgets the wrong ones; tries under way are not wrong tries
 *   O5  the deciding object unbound, throwing, refusing or silent: 503 in words that say what to do, nothing spent, nothing written, no session; a kept
 *       phone opens all the same; and once it is back the same link, code and password open
 *   O6  an answer lost on the way back: the same request asked again is the same request, so one open, one count
 *   O7  evicted between two requests, it remembers; and what has lapsed is dropped, an address with it
 *   O8  the change-over: what the version before minted waits out the two minutes in which KV may not show it spent (a challenge the five it lives), then opens once; what this one minted
 *       opens at once; and a spent copy KV will not drop is tried again, since a version without the object would go by it
 *   O9  Log out ends an unopened code there and then, whatever KV still shows (Sign out everywhere, links and all: test/verify.mjs, S9 9.4)
 *   O11 an object so slow that a request gives up on it: what it took all the same is given back, before or after, so the customer's next try opens; and one
 *       the page has since taken over is not given back
 *   O12 hanging up mid-try costs the one who does it: their address, never the site's hundred beyond their ten, and never the owner's override
 *   O10 a stranger's made-up answer to a challenge, or a link and a code that are not there, asks the object nothing it keeps */
import { webcrypto } from "node:crypto";
import counter from "../stmt/worker.js";
import { idOf, mintSignin, mintHandover } from "../stmt/signin.js";
import { mintChallenge, pkKey, pkdKey, b64u } from "../stmt/passkey.js";
import { SignIns, AGAIN_MS, TRY_MS, HOLD_MS } from "../stmt/signins.js";
import { CHANGE_MS, ROAD } from "../stmt/once.js";
import { refusal } from "../stmt/words.js";
import { signIns } from "./signins-harness.mjs";
import { objectState } from "./orderbook-harness.mjs";
import * as C from "../tools/stmt-crypto.mjs";

const J = JSON.stringify, U = "aaaa-2222", AT = "https://counter.fixture.test", WRAP = { salt: "s", iv: "i", ct: "c" }, enc = (s) => new TextEncoder().encode(s);
const tally = (l) => J(Object.fromEntries(Object.entries(l.reduce((a, x) => Object.assign(a, { [x]: (a[x] || 0) + 1 }), {})).sort()));

/* an answer that never comes is a failure here, never a run that hangs */
const clock = globalThis.setTimeout, soon = (p, ms = 4000) => { let t; return Promise.race([p, new Promise((yes) => { t = clock(() => yes(Response.json({}, { status: 599 })), ms); })]).finally(() => clearTimeout(t)); };

/* KV that never catches up until it is told to */
class Lagging {
  seen = new Map(); now = new Map(); wrote = [];
  async get(k, type) { await null; const v = this.seen.get(k) ?? null; return v === null || type !== "json" ? v : JSON.parse(v); }
  async put(k, v) { await null; if (this.no && this.no(k)) throw new Error("one write a second to a key"); this.wrote.push("put " + k.split(":")[0]); this.now.set(k, v); }
  async delete(k) { await null; this.wrote.push("del " + k.split(":")[0]); this.now.delete(k); }
  async list({ prefix = "" } = {}) { return { keys: [...this.seen.keys()].filter((n) => n.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; }
  settle() { this.seen = new Map(this.now); this.wrote = []; }
}

export async function run({ ok }) {
  const pass = C.newPassword(), verifier = await C.makeVerifier(pass), pair = await webcrypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
  const spki = Buffer.from(await webcrypto.subtle.exportKey("spki", pair.publicKey)).toString("base64"), sha = async (b) => new Uint8Array(await webcrypto.subtle.digest("SHA-256", b));
  const CID = b64u(enc("credential-one-00")), PK = await pkKey(CID), DEV = "d".repeat(32), REM = "r".repeat(32);
  const world = async () => {
    const kv = new Lagging(), si = signIns(), env = { STMT: kv, SIGNINS: si, STMT_HANDOVER_KEY: "hand-over-key-fixture", STMT_MASTER: "the-owner-override-fixture" }, set = (k, v) => kv.now.set(k, J(v));
    set("u:" + U, { u: U, issued: "2026-12-01", verifier, wrap: WRAP, env: WRAP });
    set(PK, { u: U, cid: CID, spki, alg: -8, share: "the-share", prfWrap: null, at: "2026-12-01T00:00:00.000Z" }); set(await pkdKey(PK, DEV), { u: U, wrap: WRAP }); set("rem:" + await idOf(REM), { u: U, wrap: WRAP, at: new Date().toISOString() });
    const post = async (path, b, from = 7, by = env) => { const r = await soon(counter.fetch(new Request(AT + path, { method: "POST", headers: { "content-type": "application/json", "CF-Connecting-IP": "203.0.113." + from }, body: J(b) }), by, {})); return { status: r.status, body: await r.json() }; };
    const proof = async (challenge) => { const cd = enc(J({ type: "webauthn.get", challenge, origin: AT, crossOrigin: false })), ad = new Uint8Array(37); ad.set(await sha(enc("counter.fixture.test"))); ad[32] = 5;
      const h = await sha(cd), data = new Uint8Array(69); data.set(ad); data.set(h, 37); return { id: CID, challenge, clientData: b64u(cd), authData: b64u(ad), sig: b64u(new Uint8Array(await webcrypto.subtle.sign({ name: "Ed25519" }, pair.privateKey, data))), t: DEV }; };
    /* what each way in presents, and what the i-th to present it sends */
    const ways = {
      link: async () => { await mintSignin(env, U, "L".repeat(32), WRAP); return ["/open-link", (i) => ({ token: "L".repeat(32), nonce: "nonce-number-" + i + "-0123" })]; },
      code: async (key = "H".repeat(32)) => { const m = await mintHandover(env, U, key, WRAP); return ["/handover/open", () => ({ code: m.code })]; },
      key: async () => { await mintHandover(env, U, "H".repeat(32), WRAP); return ["/handover/open", () => ({ token: "H".repeat(32) })]; },
      both: async () => { const m = await mintHandover(env, U, "H".repeat(32), WRAP); return ["/handover/open", (i) => (i % 2 ? { code: m.code } : { token: "H".repeat(32) })]; },
      passkey: async () => { const p = await proof(await mintChallenge(env, { use: "open" })); return ["/passkey/open", () => p]; }
    };
    kv.settle();
    return { kv, si, env, post, ways, sessions: () => [...kv.now.keys()].filter((k) => k.startsWith("sess:")).length };
  };
  const WAYS = ["link", "code", "key", "both", "passkey"], upTo = (n) => Array.from({ length: n }, (_, i) => i);

  /* O1 */
  const once = {};
  for (const n of WAYS) { const w = await world(), [path, b] = await w.ways[n](); w.kv.settle();
    const all = await Promise.all(upTo(20).map((i) => w.post(path, b(i), i + 1))), late = await w.post(path, b(33), 33); once[n] = [tally(all.map((r) => r.status)), late.status, w.sessions()]; }
  ok(WAYS.every((n) => J(once[n]) === J(['{"200":1,"401":19}', 401, 1])), "O1 a link, a code, its key, the two together and a passkey's challenge, each used by twenty at the same instant with a store that has caught up with none of it: one gets in, and one session is made: " + J(once));

  /* O2 */
  { const w = await world(), [path, b] = await w.ways.link(); w.kv.settle(); const first = await w.post(path, b(1)), again = await w.post(path, b(1)), other = await w.post(path, b(2)), none = await w.post(path, { token: b(1).token });
    w.kv.settle(); const after = await w.post(path, b(1)), now = Date.now; let late; Date.now = () => now() + AGAIN_MS + 1; try { late = await w.post(path, b(1)); } finally { Date.now = now; }
    ok(J([first, again, other, none, after, late].map((r) => r.status)) === J([200, 200, 401, 401, 200, 401]), "O2 the page that spent a link is let in again for two minutes if its answer was lost, by its own nonce, and no other page is: " + J([first, again, other, none, after, late].map((r) => r.status))); }

  /* O3 */
  { const w = await world(), wrong = await Promise.all(upTo(100).map(() => w.post("/open", { u: U, password: C.newPassword() }))), right = await w.post("/open", { u: U, password: pass }), elsewhere = await w.post("/open", { u: U, password: pass }, 8);
    const kv = JSON.parse(w.kv.now.get("fail:203.0.113.7:" + U) || "0"), ten = w.si.tries("fail:203.0.113.7:" + U), his = await w.post("/open", { u: U, password: "the-owner-override-fixture", master: "the-owner-override-fixture" });
    ok(tally(wrong.map((r) => r.status)) === '{"401":10,"429":90}' && ten === 10 && right.status === 429 && elsewhere.status === 200 && kv === 10 && his.status === 200 && his.body.byMaster === true && !w.kv.now.has("fail:203.0.113.7:" + U), "O3 a hundred wrong passwords at once from one address: ten are looked at and ninety are not, the right one is refused after them, another address is not, and Salt Admin's list has the ten until his override opens it there: "
      + J([tally(wrong.map((r) => r.status)), ten, right.status, elsewhere.status, kv, his.status])); }
  { const w = await world(), names = upTo(60).map((i) => "bbbb-" + "23456789abcdefghjkmnpqrstvwxyz"[i % 30].repeat(2) + (i < 30 ? "22" : "33")), many = await Promise.all(names.map((u) => w.post("/open", { u, password: C.newPassword() })));
    const owner = await world(), bad = await Promise.all(upTo(50).map((i) => owner.post("/open", { u: U, password: "x", master: "not the override " + i }))), his = await owner.post("/open", { u: U, password: "the-owner-override-fixture", master: "the-owner-override-fixture" });
    ok(tally(many.map((r) => r.status)) === '{"401":30,"429":30}' && tally(bad.map((r) => r.status)) === '{"401":10,"429":40}' && owner.si.tries("mfail:203.0.113.7") === 10 && his.status === 429, "O3 sixty accounts tried at once from one address stop at thirty, and fifty wrong overrides at ten, after which the right one waits too: "
      + J([tally(many.map((r) => r.status)), tally(bad.map((r) => r.status)), owner.si.tries("mfail:203.0.113.7"), his.status])); }
  { const w = await world(), code = (i) => "2345-678" + "23456789abcdefghjkmnpqrstvwxyz"[i % 30], one = await Promise.all(upTo(50).map((i) => w.post("/handover/open", { code: code(i) }))), site = [];
    for (let a = 1; a < 25; a++) site.push(...await Promise.all(upTo(6).map((i) => w.post("/handover/open", { code: code(i) }, 100 + a))));
    const [path, b] = await w.ways.code(), k = (await w.ways.key())[1]; w.kv.settle(); const shut = await w.post(path, b(1), 200), key = await w.post(path, k(1), 200);
    ok(tally(one.map((r) => r.status)) === '{"401":10,"429":40}' && tally(site.map((r) => r.status)) === '{"401":90,"429":54}' && w.si.tries("hofail") === 100 && shut.status === 429 && key.status === 200, "O3 wrong codes stop at ten from an address and at a hundred across the site, whatever is sent at once, and a key is neither held up nor counted: "
      + J([tally(one.map((r) => r.status)), tally(site.map((r) => r.status)), w.si.tries("hofail"), shut.status, key.status])); }

  /* O4 */
  { const w = await world(), id = "fail:203.0.113.7:" + U; for (let i = 0; i < 9; i++) await w.post("/open", { u: U, password: C.newPassword() }); const was = w.si.tries(id), right = await w.post("/open", { u: U, password: pass }), then = w.si.tries(id), ip = w.si.tries("ipfail:203.0.113.7");
    const all = await Promise.all(upTo(9).map(() => w.post("/open", { u: U, password: pass }))), code = await w.ways.code(); w.kv.settle(); const c = await w.post(code[0], code[1](1));
    ok(was === 9 && right.status === 200 && then === 0 && ip === 9 && all.every((r) => r.status === 200) && c.status === 200 && w.si.rows("held").length === 0 && w.si.tries("hofail") === 0 && w.si.tries("ipfail:203.0.113.7") === 9,
      "O4 a right password after nine wrong ones opens and forgets them, the address's own count stands, nine right ones at once all open, a right code counts nothing, and nothing is left held: " + J([was, right.status, then, ip, tally(all.map((r) => r.status)), c.status, w.si.rows("held").length])); }

  /* O5 */
  const words = refusal("signinOff").error, down = { unbound: (e) => { delete e.SIGNINS; }, throwing: (e) => { e.SIGNINS = { idFromName: (n) => n, get: () => ({ fetch: async () => { throw new Error("down"); } }) }; },
    refusing: (e) => { e.SIGNINS = { idFromName: (n) => n, get: () => ({ fetch: async () => new Response("no", { status: 500 }) }) }; } }, off = {}, silent = {};
  const fresh = async (w) => { const o = {}; for (const n of ["link", "code", "key", "passkey"]) o[n] = await w.ways[n](); w.kv.settle(); return Object.assign(o, { password: ["/open", () => ({ u: U, password: pass })], wrong: ["/open", () => ({ u: U, password: C.newPassword() })], miss: ["/handover/open", () => ({ code: "2345-6789" })] }); };
  const err = console.error; let said = 0; console.error = () => { said++; };
  try {
    for (const [why, cut] of Object.entries(down)) { const w = await world(), all = await fresh(w), si = w.env.SIGNINS; cut(w.env); const got = {};
      for (const [n, [path, b]] of Object.entries(all)) { const r = await w.post(path, b(1)); got[n] = [r.status, r.body.error === words && r.body.code === "signinOff" && !r.body.session && !r.body.wrap]; }
      const wrote = w.kv.wrote.slice(), kept = await w.post("/remember/open", { token: REM }), one = w.sessions(); w.env.SIGNINS = si;
      const back = {}; for (const n of ["link", "code", "passkey", "password"]) back[n] = (await w.post(all[n][0], all[n][1](1))).status;
      off[why] = [Object.values(got).every((x) => J(x) === "[503,true]"), wrote.length, kept.status, one, Object.values(back).every((s) => s === 200), J(got), J(back)]; }
    { const w = await world(), [path, b] = await w.ways.link(); w.kv.settle(); const si = w.env.SIGNINS, set = globalThis.setTimeout; w.env.SIGNINS = { idFromName: (n) => n, get: () => ({ fetch: () => new Promise(() => {}) }) };
      globalThis.setTimeout = (f, ms, ...a) => set(f, ms > 1000 ? 5 : ms, ...a); let r; try { r = await w.post(path, b(1)); } finally { globalThis.setTimeout = set; } w.env.SIGNINS = si; silent.first = [r.status, r.body.code]; silent.back = (await w.post(path, b(1))).status; }
  } finally { console.error = err; }
  ok(Object.values(off).every((o) => J(o.slice(0, 5)) === "[true,0,200,1,true]") && J(silent) === J({ first: [503, "signinOff"], back: 200 }) && said > 0, "O5 where what decides is not bound, throws, refuses or never answers, nobody is let in, nothing is written or spent, the words say to try again, a kept phone opens as ever, and once it is back the same link, code, passkey and password open: " + J([off, silent]));

  /* O6 */
  { const lost = {}; for (const n of ["link", "code", "passkey"]) { const w = await world(), [path, b] = await w.ways[n](); w.kv.settle(); const si = w.env.SIGNINS; let cut = 0; const seen = [];
      w.env.SIGNINS = { idFromName: si.idFromName, get: (id) => ({ fetch: async (url, init) => { const r = await si.get(id).fetch(url, init); seen.push(url); if (/take$/.test(url) && !cut++) throw new Error("the answer was lost"); return r; } }) };
      console.error = () => {}; try { lost[n] = [(await w.post(path, b(1))).status, (await w.post(path, b(2), 9)).status, w.sessions()]; } finally { console.error = err; } }
    const w = await world(), si = w.env.SIGNINS; let cut = 0; w.env.SIGNINS = { idFromName: si.idFromName, get: (id) => ({ fetch: async (url, init) => { const r = await si.get(id).fetch(url, init); if (cut++ % 2 === 0) throw new Error("the answer was lost"); return r; } }) };
    for (let i = 0; i < 3; i++) await w.post("/open", { u: U, password: C.newPassword() });
    ok(["link", "code", "passkey"].every((n) => J(lost[n]) === "[200,401,1]") && si.tries("fail:203.0.113.7:" + U) === 3 && si.rows("held").length === 0, "O6 an answer lost on its way back is asked for again by the same request: it opens once, and three wrong passwords count three: " + J([lost, si.tries("fail:203.0.113.7:" + U), si.rows("held").length])); }

  /* O7 */
  { const w = await world(), [path, b] = await w.ways.code(); w.kv.settle(); const first = await w.post(path, b(1)); for (let i = 0; i < 6; i++) await w.post("/open", { u: U, password: C.newPassword() }); w.si.restart();
    const again = await w.post(path, b(2), 9), more = await Promise.all(upTo(9).map(() => w.post("/open", { u: U, password: C.newPassword() })));
    const state = objectState(), o = new SignIns(state), go = (op, body) => o.fetch(new Request("https://signins/" + op, { method: "POST", body: J(body) })).then((r) => r.json()), now = Date.now, rows = () => ["spent", "tries", "held"].map((t) => state.db.prepare("SELECT COUNT(*) AS n FROM " + t).get().n);
    await go("take", { id: "ot:one", req: "a" }); await go("take", { id: "ho:one", req: "a" }); await go("hold", { req: "b", ids: [{ id: "fail:x", max: 10 }] }); await go("settle", { req: "b", miss: ["fail:x"] }); await go("hold", { req: "c", ids: [{ id: "fail:x", max: 2 }] });
    const alarm = state.alarmAt() > now(), atStart = rows(), at = async (ms, swept = true) => { Date.now = () => now() + ms; try { if (swept) await o.alarm(); return [rows(), (await go("hold", { req: "d" + ms, ids: [{ id: "fail:x", max: 2 }] })).ids[0]].concat([await go("settle", { req: "d" + ms })].slice(1)); } finally { Date.now = now; } };
    const full = await go("hold", { req: "e", ids: [{ id: "fail:x", max: 2 }] }), lapsed = await at(HOLD_MS + 1), unswept = await at(HOLD_MS + TRY_MS + 1000, false), quarter = await at(TRY_MS * 2 + HOLD_MS * 2), days = await at(3 * 864e5 + 1), gone = await at(4 * 864e5 + 1);
    ok(first.status === 200 && again.status === 401 && tally(more.map((r) => r.status)) === '{"401":4,"429":5}' && alarm && J(atStart) === "[2,1,1]" && full.ids[0].ok === false && unswept[1].n === 0 && J([lapsed, quarter, days, gone]) === J([[[2, 1, 1], { ok: false, n: 2 }], [[2, 0, 0], { ok: true, n: 0 }], [[1, 0, 0], { ok: true, n: 0 }], [[0, 0, 0], { ok: true, n: 0 }]]),
      "O7 evicted, it remembers what was spent and how many were wrong; a try never settled is a wrong one in a minute, a wrong one is forgotten in fifteen, an address goes with it, and a spent link is remembered past the three days one lives: " + J([first.status, again.status, tally(more.map((r) => r.status)), alarm, atStart, full.ids[0], lapsed, unswept, quarter, days, gone])); }

  /* O8 */
  { const now = Date.now, T0 = now(), legacy = (w) => { for (const [k, v] of w.kv.now) if (/^(ot|ho|pkc):/.test(k)) { const o = JSON.parse(v); delete o.road; w.kv.now.set(k, J(o)); } w.kv.settle(); }, change = {};
    try { console.error = () => {};
      for (const n of ["link", "code", "key", "passkey"]) { const w = await world(); w.env.VERSION = { timestamp: new Date(T0).toISOString() }; const [path, b] = await w.ways[n](); legacy(w);
        const early = await w.post(path, b(1)), wrote = w.kv.wrote.length + w.si.rows("spent").length; let mid = 503; if (n === "passkey") { Date.now = () => T0 + CHANGE_MS + 1000; mid = (await w.post(path, b(1))).status; } Date.now = () => T0 + CHANGE_MS * (n === "passkey" ? 2.5 : 1) + 1000; const then = await w.post(path, b(1)), twice = await w.post(path, b(2), 9); Date.now = now;
        const own = await world(); own.env.VERSION = { timestamp: new Date(T0).toISOString() }; const [p2, b2] = await own.ways[n](); own.kv.settle(); change[n] = [early.status === mid ? early.status : [early.status, mid], early.body.code, wrote, then.status, twice.status, (await own.post(p2, b2(1))).status]; }
    } finally { Date.now = now; console.error = err; }
    const w = await world(), [path, b] = await w.ways.link(); w.kv.settle(); let no = 1; w.kv.no = (k) => k.startsWith("ot:") && no-- > 0; const slow = await w.post(path, b(1)), copy = JSON.parse([...w.kv.now].find(([k]) => k.startsWith("ot:"))[1]);
    ok(Object.values(change).every((c) => J(c) === J([503, "signinOff", 0, 200, 401, 200])) && slow.status === 200 && !!copy.spent && copy.road === ROAD, "O8 for two minutes after a deploy a link, a code or a challenge the version before minted is asked to wait, unspent, and then opens once; this version's own opens at once; and a spent copy KV refused is written again before the answer: " + J([change, slow.status, !!copy.spent])); }

  /* O9: Sign out everywhere is behind Access and is held in test/verify.mjs, S9 9.4 */
  { const w = await world(), [path, b] = await w.ways.code(); w.kv.settle(); const o = await counter.fetch(new Request(AT + "/logout", { method: "POST", headers: { "content-type": "application/json" }, body: J({ handover: ["H".repeat(32)] }) }), w.env, {}), left = await w.post(path, b(1));
    ok(o.status === 200 && left.status === 401, "O9 Log out ends the code its page made there and then, while the store still shows it: " + J([o.status, left.status])); }

  /* O10 */
  { const w = await world(), [path, b] = await w.ways.passkey(); w.kv.settle(); const p = b(1), bad = Object.assign({}, p, { sig: p.sig.slice(0, 20) + (p.sig[20] === "A" ? "B" : "A") + p.sig.slice(21) });
    const got = [(await w.post(path, bad)).status, (await w.post("/open-link", { token: "Z".repeat(32), nonce: "nonce-number-1-0123" })).status, (await w.post("/handover/open", { token: "Z".repeat(32) })).status], asked = w.si.asked.length, right = (await w.post(path, p)).status;
    ok(J(got) === "[401,401,401]" && asked === 0 && right === 200, "O10 a signature that does not check, a link and a key that are not there are refused without asking the object that decides, and the challenge is still the passkey's own: " + J([got, asked, right])); }

  /* O11 */
  { const slow = {}, set = globalThis.setTimeout, quick = (f, ms, ...a) => set(f, ms > 900 ? 6 : ms, ...a);
    for (const n of ["link", "code", "passkey"]) for (const late of [false, true]) { const w = await world(), [path, b] = await w.ways[n](); w.kv.settle(); const si = w.env.SIGNINS, waiting = []; let first;
      w.env.SIGNINS = { idFromName: si.idFromName, get: (id) => ({ fetch: (url, init) => { const go = () => si.get(id).fetch(url, init); if (!/take$/.test(url) || /untake$/.test(url)) return go(); if (late) waiting.push(go); else go(); return new Promise(() => {}); } }) };
      console.error = () => {}; globalThis.setTimeout = quick; try { first = (await w.post(path, b(1))).status; } finally { globalThis.setTimeout = set; console.error = err; } for (const go of waiting) await go(); w.env.SIGNINS = si;
      slow[n + (late ? ", taken after" : "")] = [first, (await w.post(path, b(2), 9)).status, (await w.post(path, b(3), 10)).status]; }
    /* the same of a try held unheard: ten slow answers are nobody's wrong ones */
    const held = {}; for (const late of [false, true]) { const w = await world(), si = w.env.SIGNINS, waiting = []; w.env.SIGNINS = { idFromName: si.idFromName, get: (id) => ({ fetch: (url, init) => { const go = () => si.get(id).fetch(url, init); if (!/hold$/.test(url)) return go(); if (late) waiting.push(go); else go(); return new Promise(() => {}); } }) };
      let firsts; console.error = () => {}; globalThis.setTimeout = quick; try { firsts = await Promise.all(upTo(12).map(() => w.post("/open", { u: U, password: pass }))); } finally { globalThis.setTimeout = set; console.error = err; } for (const go of waiting) await go(); w.env.SIGNINS = si;
      const now = Date.now; Date.now = () => now() + HOLD_MS + 1000; try { held[late ? "held after" : "held before"] = [tally(firsts.map((r) => r.status)), (await w.post("/open", { u: U, password: pass })).status, w.si.tries("ipfail:203.0.113.7")]; } finally { Date.now = now; } }
    const o = new SignIns(objectState()), go = (op, body) => o.fetch(new Request("https://signins/" + op, { method: "POST", body: J(body) })).then((r) => r.json()), took = [];
    took.push((await go("take", { id: "ot:x", req: "a", page: "p" })).ok, (await go("take", { id: "ot:x", req: "b", page: "p" })).ok); await go("untake", { id: "ot:x", req: "a" }); took.push((await go("take", { id: "ot:x", req: "c", page: "q" })).ok);
    ok(Object.values(slow).every((x) => J(x) === "[503,200,401]") && J(took) === "[true,true,false]" && Object.values(held).every((x) => J(x) === J(['{"503":12}', 200, 0])), "O11 a link, a code and a challenge taken by a request that never heard so open at the customer's next try, once, one its own page has asked again for is not given back, and twelve tries our own slowness lost count as none: " + J([slow, took, held])); }

  /* O12 */
  { /* one hung up on never settles: the object that counts hears nothing after the holding. Every one is waited for, never a time: a slow machine had some of
       the passwords still being checked when a wait of 60 ms was over, so they settled as plain wrong ones, which the owner's opening then forgot */
    const w = await world(), si = w.si, now = Date.now, hungUp = Object.assign({}, w.env, { SIGNINS: { idFromName: si.idFromName, get: (id) => ({ fetch: async (url, init) => (/settle$/.test(url) ? Response.json({ n: {} }) : si.get(id).fetch(url, init)) }) } });
    await Promise.all([...upTo(60).map((i) => w.post("/handover/open", { code: "2345-678" + "23456789ab"[i % 10] }, 50, hungUp)), ...upTo(12).map(() => w.post("/open", { u: U, password: C.newPassword() }, 51, hungUp))]);
    const held = w.si.rows("held").filter((h) => h.id === "hofail").length, [path, b] = await w.ways.code(); w.kv.settle(); const other = await w.post(path, b(1), 60), his = await w.post("/open", { u: U, password: "the-owner-override-fixture", master: "the-owner-override-fixture" }, 51), locked = {};
    Date.now = () => now() + HOLD_MS + 1000; try { const [p2, b2] = await w.ways.code("K".repeat(32)); w.kv.settle(); locked.them = (await w.post(p2, b2(1), 50)).status; locked.pass = (await w.post("/open", { u: U, password: pass }, 51)).status; locked.others = (await w.post(p2, b2(1), 61)).status; } finally { Date.now = now; }
    ok(held === 10 && other.status === 200 && his.status === 200 && his.body.byMaster === true && J(locked) === J({ them: 429, pass: 429, others: 200 }), "O12 sixty codes from one address, each hung up on before it was settled, take ten of the site's hundred and shut nobody else out, and after a minute they are that address's ten wrong ones; and the owner's override opens past twelve customers' tries hung up beside it: " + J([held, other.status, his.status, locked])); }
}
