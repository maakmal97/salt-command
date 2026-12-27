/* test/signin-fast.mjs: A SIGN-IN WAITS FOR ITS STORE ONCE FOR EACH THING THAT DEPENDS ON THE LAST, AND FOR NOTHING TWICE (his yes, 27 Dec 2026).
 *
 * Each way in made eight to twelve reads and writes one after another, about a third of a second a write: 3 s for a remembered phone, 3.9 s for a
 * passkey. They go at once now (letIn in stmt/worker.js), and every one of them is still done before the answer. The store here answers nothing until
 * the Worker has asked for all it can ask for, then answers it together, six at a time as Cloudflare does (a question to another Worker is not one of
 * the six), and counts how often it had to: a ROUND is one wait on a phone.
 * Every token, name and key here is invented. Each check was proved red by its own mutation (test/signin-fast.mutations.json).
 *   F1  the rounds of each way in, the question to the Desk among them
 *   F2  when the answer leaves, nothing is under way and nothing is begun after it
 *   F3  what an open leaves: its session, the pointers, the count, the thirty days, the sessions the phone held before, and what it spent gone
 *   F4  a refusal still spends what it spent, and opens nothing
 *   F5  a store that fails: the session's own write fails the open, and nothing else does; what did not read is not written over
 *   F7  the maintenance switch, a remembered phone past its days, a code nobody made, the owner's own override and a right password after wrong ones
 *   F6  the same link, code or challenge presented twice: both are let in only when they arrive together, as before (KV is no lock); and a sign-out
 *       that lands on a sign-in under way loses to it in one or two of its waits, where it was six */
import { webcrypto } from "node:crypto";
import counter from "../stmt/worker.js";
import { sessKey, devPrefix, idOf, mintSignin, mintHandover } from "../stmt/signin.js";
import { mintChallenge, pkKey, pkdKey, b64u } from "../stmt/passkey.js";
import * as C from "../tools/stmt-crypto.mjs";

const J = JSON.stringify, U = "aaaa-2222", AT = "https://counter.fixture.test", BUILD = "0123456789abcdef.7", IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const WRAP = { salt: "s", iv: "i", ct: "c" }, enc = (s) => new TextEncoder().encode(s), beat = () => new Promise((r) => setTimeout(r, 4));

/* a store and a Desk that answer in rounds once `step` is set; `fail` names what refuses, by operation and key */
class Rounds {
  values = new Map(); ttl = new Map(); waiting = []; rounds = 0; begun = 0; step = false; fail = null; after = null; wrote = [];
  ask(name, work) {
    this.begun++; if (this.step && /^(put|del) /.test(name)) this.wrote.push(name.replace(/^(put|del) ([a-z-]+):.*$/, "$1 $2"));
    const run = async () => { if (this.fail && this.fail.test(name)) throw new Error("the store refused " + name.split(":")[0]); return work(); };
    return this.step ? new Promise((yes, no) => { this.waiting.push({ desk: name === "desk", go: () => run().then(yes, no) }); }) : run();
  }
  get(k, type) { return this.ask("get " + k, () => { const v = this.values.get(k) ?? null; return v === null || type !== "json" ? v : JSON.parse(v); }); }
  put(k, v, o) { return this.ask("put " + k, () => { this.values.set(k, v); this.ttl.set(k, (o || {}).expirationTtl || 0); }); }
  delete(k) { return this.ask("del " + k, () => { this.values.delete(k); }); }
  list({ prefix = "" } = {}) { return this.ask("list " + prefix, () => ({ keys: [...this.values.keys()].filter((n) => n.startsWith(prefix)).map((name) => ({ name })), list_complete: true })); }
  /* one request, answered round by round (asked for all it can ask for, nothing new for five beats, then six of them answered, and the Desk) */
  async through(go) {
    this.step = true; this.rounds = 0; let done = null; const end = go().then((r) => { done = { r }; }, (e) => { done = { e }; });
    for (let quiet = 0, seen = -1; !done;) { await beat(); if (this.waiting.length !== seen) { seen = this.waiting.length; quiet = 0; continue; } if (++quiet < 5 || !seen) continue;
      this.rounds++; quiet = 0; seen = -1; let six = 6; const now = this.waiting.filter((w) => w.desk || six-- > 0); this.waiting = this.waiting.filter((w) => !now.includes(w)); for (const w of now) w.go(); if (this.after) await this.after(this.rounds); }
    await end; const left = this.waiting.length, begun = this.begun; for (let i = 0; i < 6; i++) await beat(); const after = this.begun - begun; this.step = false; for (const w of this.waiting.splice(0)) w.go();
    if (done.e) return { status: "threw", rounds: this.rounds, left, after }; const body = await done.r.json().catch(() => ({})); return { status: done.r.status, body, rounds: this.rounds, left, after };
  }
  json(k) { const v = this.values.get(k); return v === undefined ? null : JSON.parse(v); }
}

export async function run({ ok }) {
  const pass = C.newPassword(), verifier = await C.makeVerifier(pass), pair = await webcrypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
  const spki = Buffer.from(await webcrypto.subtle.exportKey("spki", pair.publicKey)).toString("base64"), sha = async (b) => new Uint8Array(await webcrypto.subtle.digest("SHA-256", b));
  const REM = "r".repeat(32), DEV = "d".repeat(32), CID = b64u(enc("credential-one-00")), PK = await pkKey(CID), PKD = await pkdKey(PK, DEV), REMK = "rem:" + await idOf(REM), t0 = "2026-12-01T00:00:00.000Z";
  const ptr = async (k) => devPrefix(U) + await idOf(k), OLD = ["sess:one", "sess:two", "sess:three", "sess:four", "sess:five"];
  /* a site with one account, a phone it remembers, a passkey, and what each way in presents */
  const world = async (over = {}) => {
    const st = new Rounds(), env = { STMT: st, STMT_HANDOVER_KEY: "hand-over-key-fixture", STMT_MASTER: "the-owner-override-fixture", STMT_DESK_KEY: "desk-key-fixture", DESK: { fetch: () => st.ask("desk", () => Response.json({ ok: true, id: BUILD })) } };
    const set = (k, v) => st.values.set(k, J(v));
    if (!over.gone) set("u:" + U, { u: U, issued: "2026-12-01", verifier, wrap: WRAP, env: WRAP, seal: { kid: "k", v: 2, iv: "i", ct: "c" }, live: { at: new Date().toISOString(), buildId: BUILD, iv: "i", ct: "c" } });
    set("seen:" + U, { first: t0, last: t0, opens: 4, how: "password", log: [] });
    set(REMK, { u: U, wrap: WRAP, at: t0 }); set(await ptr(REMK), { key: REMK, how: "remember", at: t0, last: t0, sess: OLD[0], was: OLD.slice(1) });
    set(PK, { u: U, cid: CID, spki, alg: -8, share: "the-share", prfWrap: null, at: t0 }); set(PKD, { u: U, wrap: WRAP, at: t0 }); set(await ptr(PK), { key: PK, how: "passkey", cid: CID, at: t0, last: t0, label: "iPhone, Safari", kind: "phone", sess: OLD[0], was: [] });
    const post = (path, b) => st.through(() => counter.fetch(new Request(AT + path, { method: "POST", headers: { "content-type": "application/json", "user-agent": IPHONE, "X-Stmt-Can": "3", "CF-Connecting-IP": "203.0.113.7" }, body: J(b) }), env, { waitUntil() { throw new Error("nothing of an open is left for after the answer"); } }));
    const proof = async (challenge, bad) => { const cd = enc(J({ type: "webauthn.get", challenge, origin: AT, crossOrigin: false })), ad = new Uint8Array(37); ad.set(await sha(enc("counter.fixture.test"))); ad[32] = 5;
      const h = await sha(cd), data = new Uint8Array(69); data.set(ad); data.set(h, 37); const sig = new Uint8Array(await webcrypto.subtle.sign({ name: "Ed25519" }, pair.privateKey, data)); if (bad) sig[3] ^= 1;
      return { id: CID, challenge, clientData: b64u(cd), authData: b64u(ad), sig: b64u(sig), t: DEV }; };
    const ways = {
      remembered: () => post("/remember/open", { token: REM }),
      passkey: async (bad) => { const ch = await mintChallenge(env, { use: "open" }); return post("/passkey/open", await proof(ch, bad)); },
      link: async () => { const t = "L".repeat(32); await mintSignin(env, U, t, WRAP); return post("/open-link", { token: t, nonce: "nonce-0123456789abcd" }); },
      code: async () => { const m = await mintHandover(env, U, "H".repeat(32), WRAP); return post("/handover/open", { code: m.code }); },
      password: () => post("/open", { u: U, password: pass })
    };
    return { st, env, ways, post, proof };
  };
  const NAMES = ["remembered", "passkey", "link", "code", "password"];

  /* F1: the least of three, since a slow machine can only split a round and never join two */
  const most = { remembered: 4, passkey: 4, link: 4, code: 5, password: 4 }, took = {}, ended = [];
  for (const n of NAMES) for (let i = 0; i < 3 && !(took[n] <= most[n]); i++) { const w = await world(), r = await w.ways[n](); took[n] = Math.min(took[n] ?? 99, r.rounds); ended.push([n, r.status, r.left, r.after, !!(r.body && r.body.session)]); }
  ok(NAMES.every((n) => took[n] <= most[n]), "F1 the times a sign-in waits for its store, the switch's read first: " + J(took) + ", at most " + J(most));
  /* F2 */
  ok(ended.every((e) => J(e.slice(1)) === "[200,0,0,true]"), "F2 each opens, and when its answer leaves nothing is under way and nothing is begun after: " + J(ended));

  /* F3 */
  const left = {};
  for (const n of NAMES) { const w = await world(), r = await w.ways[n](), key = await sessKey(r.body.session), s = w.st.json(key), sp = w.st.json(await ptr(key)), seen = w.st.json("seen:" + U), keys = [...w.st.values.keys()];
    const phone = n === "remembered" ? w.st.json(await ptr(REMK)) : n === "passkey" ? w.st.json(await ptr(PK)) : null, how = { code: "code", link: "link" }[n] || n;
    left[n] = { session: !!s && s.u === U && s.how === how && w.st.ttl.get(key) === 900, pointer: !!sp && sp.key === key && sp.how === how && sp.label === "iPhone, Safari", seen: seen.opens === 5 && seen.how === how && seen.first === t0 && (n === "remembered" ? !seen.log.length : seen.log.length === 1 && seen.log[0].how === how),
      statement: r.body.liveStatement === undefined && r.body.liveStatus === "current" && !!r.body.live, phone: !phone || (phone.sess === key && J(phone.was) === J(n === "remembered" ? OLD.slice(0, 4) : OLD.slice(0, 1)) && phone.at === t0 && phone.last > t0),
      kept: n === "remembered" ? w.st.ttl.get(REMK) === 30 * 86400 && w.st.json(REMK).at === t0 : n === "passkey" ? w.st.json(PK).last > t0 && w.st.ttl.get(PK) > 360 * 86400 && w.st.json(PKD).at > t0 : true,
      spent: !keys.some((k) => /^(ho|pkc):/.test(k)) && keys.filter((k) => k.startsWith("ot:")).every((k) => w.st.json(k).spent && w.st.ttl.get(k) === 120) && keys.filter((k) => k.startsWith("dev:")).every((k) => !/^(ot|ho):/.test(w.st.json(k).key)) }; }
  ok(NAMES.every((n) => Object.values(left[n]).every(Boolean)), "F3 each leaves its session, the pointers, the count, the days and the phone's other sessions as it always did, and what it spent is gone: " + J(Object.fromEntries(NAMES.map((n) => [n, Object.keys(left[n]).filter((k) => !left[n][k])]))));

  /* F4 */
  const no = {}, wrote4 = {}, sessions = (w) => [...w.st.values.keys()].filter((k) => /^sess:/.test(k)).length, spentAll = (w) => ![...w.st.values.keys()].some((k) => /^(pkc|ho):/.test(k)) && [...w.st.values.keys()].filter((k) => k.startsWith("ot:")).every((k) => w.st.json(k).spent);
  { const w = await world(), r = await w.ways.passkey(true); wrote4.wrongFinger = w.st.wrote; no.wrongFinger = [r.status, sessions(w), !spentAll(w), w.st.json("seen:" + U).opens, r.left + r.after]; }
  { const w = await world(), r = await w.post("/passkey/open", await w.proof("c".repeat(43))); wrote4.madeUpChallenge = w.st.wrote; no.madeUpChallenge = [r.status, sessions(w), spentAll(w), w.st.json("seen:" + U).opens, r.left + r.after]; }
  { const w = await world(), ch = await mintChallenge(w.env, { use: "session", u: U }), r = await w.post("/passkey/open", await w.proof(ch)); wrote4.anotherUse = w.st.wrote; no.anotherUse = [r.status, sessions(w), !spentAll(w), w.st.json("seen:" + U).opens, r.left + r.after]; }
  for (const n of ["link", "code", "passkey", "remembered"]) { const w = await world({ gone: true }), r = await w.ways[n](); wrote4["noAccount " + n] = w.st.wrote; no["noAccount " + n] = [r.status, sessions(w), spentAll(w) && (n !== "remembered" || !w.st.values.has(REMK)), w.st.json("seen:" + U).opens, r.left + r.after]; }
  { const w = await world(), t = "L".repeat(32); await w.ways.link(); w.st.wrote = []; const r = await w.post("/open-link", { token: t, nonce: "another-0123456789ab" }); wrote4.linkTwice = w.st.wrote; no.linkTwice = [r.status, sessions(w) - 1, spentAll(w), w.st.json("seen:" + U).opens - 1, r.left + r.after]; }
  const beyond = Object.entries(wrote4).filter(([, l]) => l.some((x) => !/^(del pkc|put ot|del dev|del ho|del rem|put hofail)$/.test(x))).map(([k, l]) => [k, l]);
  ok(Object.values(no).every((x) => J(x) === "[401,0,true,4,0]") && !beyond.length, "F4 a wrong finger, a challenge made up or minted for something else, an account that is gone and a link opened twice: refused, no session, no count, nothing else written, and what was presented is spent before the answer, a challenge only by a signature that checks: " + J([no, beyond]));

  /* F7 */
  const held = {}; for (const n of NAMES) { const w = await world(); w.st.values.set("maint", J({ until: new Date(Date.now() + 3600e3).toISOString() })); const r = await w.ways[n](); held[n] = [r.status, w.st.wrote, sessions(w), w.st.json("seen:" + U).opens]; }
  ok(NAMES.every((n) => J(held[n]) === J([503, n === "passkey" ? ["del pkc"] : [], 0, 4])), "F7 under the switch nobody is let in and nothing is written, a link and a code kept for after, a passkey's challenge alone spent: " + J(held));
  const odd = {};
  { const w = await world(); w.st.values.set(REMK, J({ u: U, wrap: WRAP, at: t0, end: t0 })); const r = await w.ways.remembered(); odd.pastItsDays = [r.status, [...new Set(w.st.wrote)].sort(), sessions(w), w.st.json("seen:" + U).opens, !w.st.values.has(REMK)]; }
  { const w = await world(), r = await w.post("/handover/open", { code: "2345-6789" }); odd.noSuchCode = [r.status, w.st.wrote, sessions(w), w.st.json("seen:" + U).opens, w.st.values.get("hofail") === "1" && w.st.values.get("hofail:203.0.113.7") === "1"]; }
  { const w = await world(); w.st.values.set("mfail:203.0.113.7", "2"); const r = await w.post("/open", { u: U, password: "the-owner-override-fixture", master: "the-owner-override-fixture" }); odd.override = [r.status, w.st.wrote, sessions(w), w.st.json("seen:" + U).opens, r.body.byMaster === true && r.body.session === null]; }
  { const w = await world(), k = "fail:203.0.113.7:" + U; w.st.values.set(k, "3"); const r = await w.ways.password(); odd.afterWrongOnes = [r.status, w.st.wrote[0], sessions(w), w.st.json("seen:" + U).opens, !w.st.values.has(k)]; }
  ok(J(odd) === J({ pastItsDays: [401, ["del dev", "del rem"], 0, 4, true], noSuchCode: [401, ["put hofail", "put hofail"], 0, 4, true], override: [200, ["del mfail"], 0, 4, true], afterWrongOnes: [200, "del fail", 1, 5, true] }),
    "F7 a phone past its days is forgotten, a code nobody made is counted, the owner's override opens with no session and no count, and a right password forgets the wrong ones first: " + J(odd));

  /* F6: the second begins once the first has waited `lag` times; the last lag at which both are let in, or -1 */
  const again = {}, late = {}, twice = async (n, lag) => {
    const w = await world(), t = "L".repeat(32); let b, path;
    if (n === "link") { await mintSignin(w.env, U, t, WRAP); path = "/open-link"; b = (i) => ({ token: t, nonce: "nonce-number-" + i + "-0123" }); }
    if (n === "code") { const m = await mintHandover(w.env, U, "H".repeat(32), WRAP); path = "/handover/open"; b = () => ({ code: m.code }); }
    if (n === "passkey") { const pr = await w.proof(await mintChallenge(w.env, { use: "open" })); path = "/passkey/open"; b = () => pr; }
    const ask = (i) => counter.fetch(new Request(AT + path, { method: "POST", headers: { "content-type": "application/json", "X-Stmt-Can": "3", "CF-Connecting-IP": "203.0.113." + i }, body: J(b(i)) }), w.env, {}).then((r) => r.status);
    let two = null, go2; const second = new Promise((r) => { go2 = r; }); w.st.after = (r) => { if (r === lag && !two) { two = ask(2); go2(); } };
    const got = []; await w.st.through(async () => { const first = ask(1); if (lag === 0) { two = ask(2); go2(); } got.push(await first); if (!two) { two = ask(2); go2(); } await second; got.push(await two); return Response.json({}); }); return got; };
  for (const n of ["link", "code", "passkey"]) { let last = -1; for (let lag = 0; lag <= 2; lag++) { const g = await twice(n, lag); if (g[0] !== 200 && g[1] !== 200) last = 99; if (g[0] === 200 && g[1] === 200) last = lag; } again[n] = last; }
  /* everything of the account ended at one stroke, as Sign out everywhere ends it, once the sign-in has waited r times; the waits after which something of it is still signed in */
  for (const n of ["remembered", "passkey"]) { late[n] = []; for (let at = 1; at < 16; at++) { const w = await world(); let done = false; w.st.after = (r) => { if (r !== at) return; done = true;
      for (const k of [...w.st.values.keys()].filter((x) => x.startsWith("dev:"))) { const p = w.st.json(k); for (const x of [p.key, p.sess, k].concat(p.was || [])) w.st.values.delete(x); w.st.values.delete(PKD); } };
    await w.ways[n](); if (!done) break; if ([...w.st.values.keys()].some((k) => /^(sess|rem|pk):/.test(k))) late[n].push(at); } }
  ok(J(again) === J({ link: 0, code: 1, passkey: 1 }) && late.remembered.length <= 2 && late.passkey.length <= 1, "F6 presented twice, a second is let in only when it arrives with the first or one wait after it, never two; and a sign-out loses to a sign-in under way in two of its waits at most, one for a passkey: " + J([again, late]));

  /* F5 */
  const hurt = {}, tryWith = async (n, fail, look) => { const w = await world(), go = w.ways[n]; const kept = w.st.ask; w.st.ask = function (name, work) { this.fail = this.step ? fail : null; return kept.call(this, name, work); }; const r = await go(); w.st.fail = null; w.st.ask = kept; return [r.status, look ? await look(w) : true, r.left + r.after]; };
  for (const n of NAMES) hurt[n + ", its session"] = (await tryWith(n, /^put sess:/)).concat("threw");
  const opens = (r) => J(r) === "[200,true,0]", soft = {}, seenAs = (w) => w.st.json("seen:" + U).opens === 4;
  for (const n of NAMES) { soft[n + " seen put"] = await tryWith(n, /^put seen:/, seenAs); soft[n + " seen get"] = await tryWith(n, /^get seen:/, seenAs); soft[n + " pointers"] = await tryWith(n, /^put dev:/); }
  soft["remembered, the days"] = await tryWith("remembered", /^put rem:/, (w) => w.st.values.has(REMK)); soft["passkey, the year"] = await tryWith("passkey", /^put pkd?:/, (w) => w.st.json(PK).at === t0 && w.st.json(PKD).at === t0);
  soft["link, not burnt"] = await tryWith("link", /^put ot:/); soft["code, not burnt"] = await tryWith("code", /^del ho:/);
  soft["remembered, its pointer unread"] = await tryWith("remembered", /^get dev:/, async (w) => J(w.st.json(await ptr(REMK)).was) === J(OLD.slice(1))); soft["passkey, its pointer unread"] = await tryWith("passkey", /^get dev:/, async (w) => w.st.json(await ptr(PK)).sess === OLD[0]);
  const ch5 = await tryWith("passkey", /^del pkc:/, (w) => sessions(w) === 1);
  const pk5 = await tryWith("passkey", /^get pk:/, (w) => !spentAll(w) && sessions(w) === 0), tries = async () => { const w = await world(), k = "fail:203.0.113.7:" + U; w.st.values.set(k, "3"); const kept = w.st.ask; w.st.ask = function (name, work) { this.fail = this.step ? /^del fail:/ : null; return kept.call(this, name, work); };
    const r = await w.ways.password(); return [r.status, sessions(w) === 1 && w.st.values.get(k) === "3", r.left + r.after]; }, fail5 = await tries();
  ok(J([pk5, fail5]) === J([["threw", true, 0], [200, true, 0]]), "F5 a passkey that will not read fails the open with nothing written, and wrong tries that will not be forgotten lapse: " + J([pk5, fail5]));
  ok(Object.values(hurt).every((r) => r[0] === "threw") && J(ch5) === J([200, true, 0]) && Object.values(soft).every(opens), "F5 only the session's own write fails an open; whatever else the store refuses, they are in, and a count or a pointer that did not read is left as it was: "
    + J([Object.entries(hurt).filter(([, r]) => r[0] !== "threw"), ch5, Object.entries(soft).filter(([, r]) => !opens(r))]));

  /* the change-over: what the strict road minted, and may have spent where this one cannot see, waits out the time KV may lag, a challenge all it lives; this road's own opens at once, and nothing is asked of the object */
  const back = {}, now = Date.now, T0 = now(), asked = [];
  for (const n of ["link", "code", "passkey"]) { const w = await world(); w.env.VERSION = { timestamp: new Date(T0).toISOString() }; w.env.SIGNINS = { idFromName: (x) => x, get: () => ({ fetch: async () => { asked.push(n); return Response.json({}); } }) };
    let path, b; if (n === "link") { await mintSignin(w.env, U, "L".repeat(32), WRAP); path = "/open-link"; b = { token: "L".repeat(32), nonce: "nonce-0123456789abcd" }; }
    if (n === "code") { const m = await mintHandover(w.env, U, "H".repeat(32), WRAP); path = "/handover/open"; b = { code: m.code }; } if (n === "passkey") { path = "/passkey/open"; b = await w.proof(await mintChallenge(w.env, { use: "open" })); }
    const own = (await counter.fetch(new Request(AT + path, { method: "POST", headers: { "content-type": "application/json" }, body: J(b) }), w.env, {})).status, strict = async (ms) => { const v = await world(); v.env.VERSION = w.env.VERSION; let q = b;
      if (n === "link") await mintSignin(v.env, U, b.token, WRAP); if (n === "code") q = { code: (await mintHandover(v.env, U, "H".repeat(32), WRAP)).code }; if (n === "passkey") q = await v.proof(await mintChallenge(v.env, { use: "open" }));
      for (const [k, x] of v.st.values) if (/^(ot|ho|pkc):/.test(k)) v.st.values.set(k, J(Object.assign(JSON.parse(x), { road: "one" }))); Date.now = () => T0 + ms; try { return (await counter.fetch(new Request(AT + path, { method: "POST", headers: { "content-type": "application/json" }, body: J(q) }), v.env, {})).status; } finally { Date.now = now; } };
    back[n] = [own, await strict(1000), await strict(125000), await strict(301000)]; }
  ok(J(back) === J({ link: [200, 503, 200, 200], code: [200, 503, 200, 200], passkey: [200, 503, 503, 200] }) && !asked.length, "F8 the way back: its own link, code and challenge open at once, the strict road's wait two minutes from the deploy, a challenge five, and the object is asked nothing: " + J([back, asked]));
}
