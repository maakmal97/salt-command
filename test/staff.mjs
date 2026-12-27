/* test/staff.mjs: STAFF ACCOUNTS (idea 6b of the plan for AA10-KUL; his pick "Hand over, cash, chats"): stmt/staff.js, its door in the Counter
 * Worker, tier 3, his Shop's reading and tools/staff-account.mjs. Every code, username and word is invented. Each check is red under its own mutation
 * (test/staff.mutations.json).
 *  A. the pieces
 *   T1  what an order takes: units left, cash owed, both in one, and why none is taken; owed nets paid, credit and what they say they sent
 *   T2  an act is refused past the units, past what is owed, on a figure that moved, ahead of a prepayment, and with a field the page does not send
 *   T3  staffDesk goes to its own list of the Desk's addresses alone, under the staff code
 *   T4  the tool binds the last free spare at tier 2, stops at tier 3 keeping the line, gives the tier back on the same account, and refuses the rest
 *  B. the door (the real Counter Worker)
 *   T5  no key: to the sign-in and 401; a staff key from /admin/enter opens the page and the read
 *   T6  what shuts it: the owner's key, no liveness, the day over, tier 3, a code off the roster, Log out, Leave; keep renews the liveness alone
 *   T7  a staff key opens nothing under /all, with the owner's own Access beside it or without
 *   T8  a stopped account is given no key, told of no door, and still trades nothing
 *   T9  every other address under /staff is not found, an act is a POST, and a body that is not JSON is refused
 *  C. both Workers, the Desk's D1 and the order book
 *   T10 what they see: customers' open orders by code, never a username, a total, a price or his own; a reward, cancelled or written-off order is not there
 *   T11 a hand-over, cash and both in one land on the order and book preapproved by the staff code
 *   T12 the same request again adds nothing; another act under it is refused; an answer lost is said as unsure and its retry lands once
 *   T13 a row he rejected on the order shuts it to staff
 *   T14 a reply goes where their waiting line is, under the staff code and not on their page; the word check's words come back; No reply needed answers it
 *   T15 his Shop's reading: the acts newest first with the day's cash by code, a GET alone, saying where more was recorded than read
 *   T18 two staff at once land one; a request that never landed is held to its figures; a lost answer or one still going is not confirmed, and lands once
 *   T20 the desk's minute pass books a staff yes only once the order book says its step landed, and once
 *   T21 his own Cash and Handed over, which name no figure they were measured on: an answer lost on its way to the Desk and the same
 *       tap sent again records once, his yes kept; a cash whose step the order book never took is booked by no pass before it lands; and a hand-over sent again
 *       after the order moved is said as recorded already, never as sent
 *   T22 his cash names what he saw owed: the same cash from another phone, or a staff account's, while his is not confirmed is counted
 *       once; and a close sent again after the order's total changed is refused, never made at the old figure
 *  D. the pages
 *   T16 the staff page draws their words as text, asks once before an act, sends the figures it showed, and goes to the sign-in on a 401
 *   T19 an act whose answer was lost is held on the device and sent again as it was, across a reload; what is not confirmed is never drawn as paid
 *   T17 his Shop draws the Staff group from the reading, and reads nothing where the roster holds no staff code */
import { webcrypto } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import counter from "../stmt/worker.js";
import { orderBook } from "./orderbook-harness.mjs";
import { handleMaker } from "../stmt/maker.js";
import { idOf } from "../stmt/signin.js";
import { mintSession } from "../stmt/orders.js";
import * as S from "../stmt/staff.js";
import { ST } from "../stmt/words.js";
import { landingPage } from "../stmt/page.js";
import { richOwnerPage } from "./maker-act.mjs";
import { staffPlan } from "../tools/staff-account.mjs";
import { POOL_LOW } from "../tools/stmt-pool.mjs";
import { signIns } from "./signins-harness.mjs";

const J = JSON.stringify;
const OWNER_EMAIL = (readFileSync(new URL("../stmt/maker.js", import.meta.url), "utf8").match(/const OWNER_EMAIL = "([^"]+)"/) || [])[1];
const OWNER_ID = { email: OWNER_EMAIL };
const CODE = "AY3-QQ", CODE2 = "AZ4-RR", OWN = "AX9-ZZZ";
const tick = () => new Promise((r) => setTimeout(r, 0));
/* counted, since two requests at once would each put back what the other had silenced */
let hush = 0, spoke = null;
const quiet = async (f) => { if (!hush++) { spoke = console.log; console.log = () => {}; } try { return await f(); } finally { if (!--hush) console.log = spoke; } };
let n = 0;
const rid = () => "staffTap" + String(++n).padStart(16, "0");

/* KV as these roads use it: the options kept, metadata on the listing, a limit and a cursor */
class Kv {
  values = new Map(); opts = new Map();
  async get(k, type) { const v = this.values.get(k) ?? null; return v === null || type !== "json" ? v : JSON.parse(v); }
  async put(k, v, o) { this.values.set(k, v); this.opts.set(k, o || {}); }
  async delete(k) { this.values.delete(k); this.opts.delete(k); }
  async list({ prefix = "", limit = 1000, cursor } = {}) {
    const all = [...this.values.keys()].filter((k) => k.startsWith(prefix)).sort(), from = cursor ? Number(cursor) : 0, page = all.slice(from, from + limit), end = from + page.length;
    return { keys: page.map((name) => { const o = this.opts.get(name) || {}; return o.metadata ? { name, metadata: o.metadata } : { name }; }), list_complete: end >= all.length, ...(end < all.length ? { cursor: String(end) } : {}) };
  }
}

export async function run({ ok, skip, pageWork }) {
  /* ---------------- A ---------------- */
  const NOW = Date.parse("2026-12-22T04:00:00.000Z");
  const base = (more) => Object.assign({ id: "20261221030000-aa1", u: "cusa-aaaa", product: "salt", status: "ready", mode: "collect", qty: 3, total: 285, delivery: 10, paid: 0, moved: 0,
    ledgerKey: "CX1-AB|2026-12-21|295", payments: [] }, more);
  {
    const t = (o) => { const x = S.taps(o, NOW); return [x.handed, x.cash, x.both].map(Number).join(""); };
    const got = { fresh: t(base()), part: t(base({ moved: 1 })), out: t(base({ moved: 3 })), paid: t(base({ paid: 295 })), done: t(base({ moved: 3, paid: 295 })), prepay: t(base({ prepay: true })),
      prepaid: t(base({ prepay: true, paid: 295 })), later: t(base({ wantBy: "2026-12-22" })), laterSame: t(base({ wantBy: "2026-12-22", ledgerKey: "CX1-AB|2026-12-22|295" })), told: t(base({ queued: { moved: 1 } })) };
    const why = { placed: S.shutWhy(base({ status: "placed" })), agreed: S.shutWhy(base({ status: "acknowledged" })), older: S.shutWhy(base({ imported: true })), off: S.shutWhy(base({ writtenOff: true })),
      closed: S.shutWhy(base({ closed: { qty: 2 } })), noRow: S.shutWhy(base({ ledgerKey: "" })), claim: S.shutWhy(base({ payments: [{ claim: "waiting", amount: 5 }] })), claimed: S.shutWhy(base({ claimed: 5 })), open: S.shutWhy(base()) };
    const owed = [S.owedOf(base()), S.owedOf(base({ paid: 100, credit: 20, claimed: 30 })), S.owedOf(base({ paid: 400 }))];
    ok(J(got) === J({ fresh: "111", part: "110", out: "010", paid: "100", done: "000", prepay: "011", prepaid: "100", later: "110", laterSame: "111", told: "110" })
      && J(why) === J({ placed: "notReady", agreed: "notReady", older: "his", off: "his", closed: "his", noRow: "his", claim: "claim", claimed: "claim", open: "" })
      && t(base({ claimed: 5 })) === "000" && J(owed) === J([295, 145, 0]),
      "T1 an order at Ready takes units left, cash owed and both in one, each only where it can; one not ready, his to settle or with a claim waiting takes none; owed nets paid, credit and claimed: " + J([got, why, owed]));
    const f = (o, a, b) => S.actFault(o, a, b, NOW);
    const faults = { ok: f(base(), "handed", { qty: 1, from: 0 }), past: f(base(), "handed", { qty: 4, from: 0 }), back: f(base({ moved: 2 }), "handed", { qty: 2, from: 2 }), stale: f(base({ moved: 1 }), "handed", { qty: 2, from: 0 }),
      prepay: f(base({ prepay: true }), "handed", { qty: 1, from: 0 }), cashOk: f(base(), "cash", { amount: 295, owed: 295 }), cashOver: f(base(), "cash", { amount: 296, owed: 295 }), cashNone: f(base(), "cash", { amount: 0, owed: 295 }),
      cashStale: f(base({ paid: 100 }), "cash", { amount: 50, owed: 295 }), bothOk: f(base(), "handpaid", { qty: 3, amount: 295 }), bothStale: f(base(), "handpaid", { qty: 3, amount: 200 }), bothQty: f(base(), "handpaid", { qty: 2, amount: 295 }),
      bothPart: f(base({ moved: 1 }), "handpaid", { qty: 3, amount: 295 }), shut: f(base({ status: "acknowledged" }), "cash", { amount: 1, owed: 295 }) };
    const bodies = [S.actBody("handed", { rid: "x", qty: 1, from: 0 }), S.actBody("handed", { rid: "x", qty: 1, from: 0, close: true }), S.actBody("handed", { rid: "x", qty: 1 }), S.actBody("cash", { rid: "x", amount: 1.234, owed: 5 }),
      S.actBody("cash", { rid: "x", amount: -1, owed: 5 }), S.actBody("cash", { rid: "x", amount: "5", owed: 5 }), S.actBody("handpaid", { rid: "x", qty: 3, amount: 5 }), S.actBody("accept", { rid: "x" })];
    ok(J(faults) === J({ ok: "", past: "unitsNo", back: "unitsNo", stale: "moved", prepay: "prepay", cashOk: "", cashOver: "cashNo", cashNone: "cashNo", cashStale: "moved", bothOk: "", bothStale: "moved", bothQty: "moved", bothPart: "apart", shut: "notReady" })
      && J(bodies) === J([{ qty: 1, from: 0 }, null, null, null, null, null, { qty: 3, amount: 5 }, null]),
      "T2 an act past the units or past what is owed, on a figure that moved since the page drew it, ahead of a prepayment or with a field the page does not send (close among them) is refused: " + J([faults, bodies]));
  }
  {
    const sent = [], env = { COUNTER_MAKER_KEY: "staff-fixture-key-0123456789abcdef", DESK_MAKER: { fetch: async (r) => { sent.push([new URL(r.url).pathname, r.headers.get("X-Counter-Maker-By"), r.method]); return Response.json({ ok: true }); } } };
    const id = "20261221030000-aa1", yes = ["/orders/" + id + "/handed", "/orders/" + id + "/cash", "/orders/" + id + "/handpaid", "/orders/" + id + "/move", "/threads/cusa-aaaa"];
    const no = ["/orders/" + id + "/accept", "/orders/" + id + "/offer", "/orders/" + id + "/hold", "/orders/" + id + "/amend", "/orders/" + id + "/received", "/drafts", "/drafts/approve", "/order-again", "/inputs/roster", "/threads/cusa-aaaa/x", "/vault", "/orders/" + id + "/cash/../accept"];
    const a = [], b = [];
    for (const p of yes) a.push((await S.staffDesk(env, CODE, p, {})).ok);
    for (const p of no) b.push((await S.staffDesk(env, CODE, p, {})).status);
    const plain = await S.staffDesk(env, "CX1-AB", yes[0], {}), short = await S.staffDesk({ ...env, COUNTER_MAKER_KEY: "short" }, CODE, yes[0], {});
    ok(a.every((x) => x === true) && b.every((x) => x === 503) && plain.status === 503 && short.status === 503 && sent.length === yes.length && sent.every((x) => x[1] === CODE && x[2] === "POST"),
      "T3 staff reach the Desk at their own five addresses alone, under the staff code; an accept, an offer, a price, an approval, a new ID and the vault are never asked: " + J([a, b, plain.status, sent]));
  }
  {
    const free = Array.from({ length: POOL_LOW }, (_, i) => "sp" + String(i).padStart(2, "0") + "-aaaa"), users = { [OWN]: "awna-aaaa", "CX1-AB": "cusa-aaaa" }, admins = { [OWN]: 1 };
    const why = (f) => { try { f(); return ""; } catch (e) { return e.message; } };
    const a = staffPlan(users, admins, free, CODE, false), b = staffPlan(a.users, a.admins, free, CODE, true), c = staffPlan(b.users, b.admins, free, CODE, false);
    const bad = [why(() => staffPlan(users, admins, free, "CY3-QQ", false)), why(() => staffPlan(users, admins, free.slice(1), CODE, false)), why(() => staffPlan(users, admins, free, OWN, true)), why(() => staffPlan(a.users, a.admins, free, CODE, false)),
      why(() => staffPlan(users, admins, free, CODE, true)), why(() => staffPlan(b.users, b.admins, free, CODE, true)), why(() => staffPlan({ ...users, [CODE]: "cusb-aaaa" }, admins, free, CODE, false))];
    ok(a.users[CODE] === free[free.length - 1] && J(Object.keys(a.users)) === J([OWN, CODE, "CX1-AB"].sort()) && a.admins[CODE] === 2 && b.users[CODE] === a.users[CODE] && b.admins[CODE] === 3 && c.users[CODE] === a.users[CODE] && c.admins[CODE] === 2
      && [/not a staff code/, /top the pool up/, /owner's own account/, /staff account already/, /no staff account/, /stopped already/, /holds an account and no tier/].every((re, i) => re.test(bad[i])) && !users[CODE],
      "T4 a staff code takes the last free spare at tier 2, never the next customer's; stopped, it keeps its account at tier 3 and may be given its tier back; another code's shape, a low pool, the owner's own and a second go are refused: " + J([a.users, a.admins, b.admins, c.admins, bad]));
  }

  /* ---------------- B, C: both Workers, the Desk's D1, the order book ---------------- */
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import("node:sqlite")); } catch (e) { /* older runtime */ }
  if (!DatabaseSync) { if (skip) skip("node:sqlite is unavailable here, so the staff roads were not driven"); return; }
  const O = await import("../stmt/orders.js"), deskW = (await import("../src/worker.js")).default;
  const db = new DatabaseSync(":memory:"), REPO = join(import.meta.dirname, "..");
  for (const f of readdirSync(join(REPO, "migrations")).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(join(REPO, "migrations", f), "utf8"));
  const D1 = { prepare(sql) { const st = db.prepare(sql);
    const mk = (a) => ({ run() { const r = st.run(...a); return { meta: { changes: Number(r.changes || 0) } }; }, first() { const r = st.get(...a); return r === undefined ? null : r; }, all() { return { results: st.all(...a) }; } });
    const self = mk([]); self.bind = (...a) => mk(a); return self; },
    batch(list) { db.exec("BEGIN IMMEDIATE"); try { const o = list.map((s) => s.run()); db.exec("COMMIT"); return o; } catch (e) { db.exec("ROLLBACK"); throw e; } } };
  const CUST = { "CN4-NA": "naac-cdef", "CN5-NB": "nbac-cdef", "CN4-NA-R": "nrac-cdef", "CN6-NC": "ncac-cdef", "CN7-ND": "ndac-cdef", "CN8-NE": "neac-cdef", "CN9-NF": "nfac-cdef", "CN10-NG": "ngac-cdef", "CN11-NH": "nhac-cdef", "CN12-NJ": "njac-cdef", "CN13-NK": "nkac-cdef", "CN14-NL": "nyac-cdef", "CN15-NM": "nmac-cdef", "CN16-NP": "npac-cdef", "CN17-NQ": "nqac-cdef", "CN18-NR": "nxac-cdef", "CN19-NS": "nsac-cdef", "CN20-NT": "ntac-cdef", "CN21-NU": "nwac-cdef", "CN22-NV": "nvac-cdef", "CN23-NW": "n2ac-cdef", "CN24-NX": "n3ac-cdef", "CN25-NY": "n4ac-cdef", "CN26-NZ": "n5ac-cdef", "CN27-PA": "n6ac-cdef", "CN28-PB": "n7ac-cdef", "CN29-PC": "n8ac-cdef", "CN30-PD": "n9ac-cdef", "CN31-PE": "naad-cdef", "CN32-PF": "nbad-cdef", "CN33-PG": "ncad-cdef", "CN34-PH": "ndad-cdef", "CN35-PJ": "nead-cdef", "CN36-PK": "nfad-cdef", "CN37-PL": "ngad-cdef", "CN38-PM": "qaac-cdef", "CN39-PN": "qbac-cdef", "CN40-PQ": "qcac-cdef", "CN41-PR": "qdac-cdef", "CN42-PS": "qeac-cdef", "CN43-PT": "qfac-cdef", "CN44-PU": "qgac-cdef", "CN45-PV": "qhac-cdef", "CN46-PW": "qjac-cdef", "CN47-PX": "qkac-cdef", "CN48-PY": "qmac-cdef", "CN49-PZ": "qnac-cdef", "CN50-QA": "qpac-cdef", "CN51-QB": "qqac-cdef", "CN52-QC": "qrac-cdef", "SN4-NZ": "nzac-cdef" }, U = CUST["CN4-NA"], V = CUST["CN5-NB"], STAFF = "stfa-aaaa", OWNER = "awna-aaaa";
  const setState = (k, doc) => db.prepare("INSERT OR REPLACE INTO state (key,doc) VALUES (?,?)").run(k, J(doc));
  setState("roster", Object.keys(CUST));
  setState("PRICING", { v: "v900", takenAt: "2026-10-01T00:00:00.000Z", tierNames: ["Ambassador", "Titanium", "Platinum", "Gold", "Silver"], profileRule: { smallUpTo: 1, bigFrom: 3 },
    byProduct: { salt: { stockCost: 56, floors: { "1": { floor: 80 }, "2": { floor: 150 }, "3": { floor: 215 } }, inputs: null, sizes: [1, 2, 3] } } });
  setState("OPEN", { byKey: {}, position: {} });
  db.prepare("INSERT INTO snapshot (one,v,stamped) VALUES (1,'v900',NULL)").run();
  const skv = new Kv(), dkv = new Kv();
  await dkv.put("stmt-users", J(Object.fromEntries(Object.entries(CUST).map(([c, u]) => [u, c]))));
  const deskJobs = [], dctx = { waitUntil(p) { deskJobs.push(Promise.resolve(p).catch(() => {})); } };
  const KEY = "staff-bridge-key-0123456789abcdef", team = "staff-fixture", audience = "staff-audience", kid = "staff-key";
  const asked = []; let cut = 0;   /* cut: that many of the Desk's answers are lost after it acted */
  const F = { dead: 0, siteCut: 0, siteDead: 0, siteSays: 0, onStep: null, gate: null };   /* the Desk never reached; the order book's answers to the Desk lost, or it never reached; its answer held back */
  const senv = { STMT: skv, SIGNINS: signIns(skv), STMT_DESK_KEY: "desk-key", COUNTER_MAKER_KEY: KEY, ACCESS_TEAM: team, ACCESS_AUD: audience, STMT_MASTER: "staff-local-master", ADMIN_DOOR: "",
    DESK_MAKER: { fetch: async (req) => { asked.push(new URL(req.url).pathname); if (F.dead) { F.dead--; throw new Error("the Desk was never reached"); } const r = await deskW.fetch(req, denv, dctx); if (cut) { cut--; throw new Error("connection lost"); } return r; } } };
  const ob = orderBook(senv); senv.ORDERBOOK = ob.ns;
  const denv = { SALT_QUEUE: dkv, SALT_LEDGER: D1, STMT_DESK_KEY: "desk-key", SALT_WRITE_KEY: "k-fixture", REQUIRE_ACCESS: "0", COUNTER_MAKER_KEY: KEY,
    ASSETS: { fetch: async () => new Response(J({ id: "rev-fixture" }), { headers: { "content-type": "application/json" } }) },
    STMT_SITE: { fetch: async (url, init) => { const step = init && init.method === "POST" && /[/]desk[/]orders[/]/.test(String(url)) && /"(cash|handover)"/.test(String(init.body));
      if (step && F.gate) await F.gate; if (step && F.onStep) { const f = F.onStep; F.onStep = null; f(); } if (step && F.siteSays) return new Response(JSON.stringify({ error: "x" }), { status: F.siteSays, headers: { "content-type": "application/json" } }); if (step && F.siteDead) { F.siteDead--; throw new Error("the book was never reached"); }
      const r = await counter.fetch(new Request(url, init), senv); if (step && F.siteCut) { F.siteCut--; throw new Error("the book's answer was lost"); } return r; } } };
  const settle = async () => { for (let i = 0; i < 60; i++) { if (ob.book.rings && ob.book.rings.size) await Promise.all([...ob.book.rings]); if (ob.book.nudging) await ob.book.nudging;
    for (let k = 0; k < 20 && deskJobs.length; k++) await deskJobs.shift(); await tick(); if (!ob.book.nudging && !(ob.book.rings && ob.book.rings.size) && !deskJobs.length) break; } };
  const signing = await webcrypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  const publicKey = await webcrypto.subtle.exportKey("jwk", signing.publicKey), originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url) === "https://" + team + ".cloudflareaccess.com/cdn-cgi/access/certs") return Response.json({ keys: [{ ...publicKey, kid }] });
    throw new Error("Unexpected staff fixture request: " + url);
  };
  try {
    const header = Buffer.from(J({ alg: "RS256", kid })).toString("base64url");
    const claims = Buffer.from(J({ iss: "https://" + team + ".cloudflareaccess.com", aud: [audience], email: OWNER_EMAIL, exp: Math.floor(Date.now() / 1000) + 600 })).toString("base64url");
    const jwt = header + "." + claims + "." + Buffer.from(await webcrypto.subtle.sign("RSASSA-PKCS1-v1_5", signing.privateKey, new TextEncoder().encode(header + "." + claims))).toString("base64url");
    const call = async (env, path, { method = "GET", session, access, cookie, body, type = "application/json" } = {}) => quiet(() => counter.fetch(new Request("https://counter.fixture.test" + path, { method, redirect: "manual",
      headers: { "content-type": type, ...(session ? { "X-Stmt-Session": session } : {}), ...(access ? { "cf-access-jwt-assertion": jwt } : {}), ...(cookie ? { cookie } : {}) },
      ...(body === undefined ? {} : { body: typeof body === "string" ? body : J(body) }) }), env, { waitUntil(p) { deskJobs.push(Promise.resolve(p).catch(() => {})); } }));
    const roster = [{ code: OWN, username: OWNER }, { code: CODE, username: STAFF }, ...Object.entries(CUST).map(([code, username]) => ({ code, username }))];
    await skv.put("roster", J(roster));
    await skv.put("u:" + OWNER, J({ u: OWNER, admin: 1 })); await skv.put("u:" + STAFF, J({ u: STAFF, admin: 2 }));
    for (const u of Object.values(CUST)) await skv.put("u:" + u, J({ u }));
    const enter = async (u, how = "password") => { const session = await mintSession(senv, u, how), r = await call(senv, "/admin/enter", { method: "POST", session, body: {} }), set = r.headers.get("set-cookie") || "";
      return { r, session, set, cookie: set.split(";")[0], key: (/=([A-Za-z0-9_-]{32})(;|$)/.exec(set) || [])[1] || "" }; };
    const me = await enter(STAFF), admK = "adm:" + (await idOf(me.key)), liveK = "admk:" + admK.slice(4);

    /* T5 */
    const bare = await call(senv, "/staff"), back = await call(senv, "/staff?from=admin"), bareData = await call(senv, "/staff/data"), bareAct = await call(senv, "/staff/keep", { method: "POST", body: {} });
    const page = await call(senv, "/staff", { cookie: me.cookie }), html = await page.text(), data = await call(senv, "/staff/data", { cookie: me.cookie }), dataJ = await data.json();
    const csp = page.headers.get("content-security-policy") || "";
    ok(bare.status === 302 && bare.headers.get("location") === "/admin" && back.headers.get("location") === "/admin?retry=1" && bareData.status === 401 && (await bareData.json()).out === true && bareAct.status === 401
      && me.r.status === 200 && /^salt_stf=/.test(me.set) && page.status === 200 && html.includes(CODE) && !html.includes(STAFF) && /default-src 'none'/.test(csp) && /frame-ancestors 'none'/.test(csp) && !/unsafe/.test(csp)
      && page.headers.get("cache-control") === "no-store" && data.status === 200 && dataJ.ok === true && J([dataJ.orders, dataJ.chats]) === "[[],[]]",
      "T5 /staff with no key goes to the Counter's sign-in and its read answers 401; the key a staff sign-in is given opens the page, under a policy of its own, and the read: "
      + J([bare.status, back.headers.get("location"), bareData.status, bareAct.status, me.r.status, page.status, csp.slice(0, 40), data.status]));

    /* T6 */
    const opens = async (cookie) => (await call(senv, "/staff/data", { cookie })).status;
    const own = await enter(OWNER), asStaff = await opens("salt_stf=" + own.key);
    const live = skv.values.get(liveK); await skv.delete(liveK); const noLive = await opens(me.cookie); skv.values.set(liveK, live);
    const recWas = skv.values.get(admK); skv.values.set(admK, J(Object.assign(JSON.parse(recWas), { at: new Date(Date.now() - 13 * 3600e3).toISOString() }))); const dayOver = await opens(me.cookie); skv.values.set(admK, J(Object.assign(JSON.parse(recWas), { tier: 1 }))); const asOne = await opens(me.cookie); skv.values.set(admK, recWas);
    await skv.put("u:" + STAFF, J({ u: STAFF, admin: 3 })); const stopped = await opens(me.cookie); await skv.put("u:" + STAFF, J({ u: STAFF, admin: 2 }));
    await skv.put("roster", J(roster.filter((r) => r.code !== CODE))); const offRoster = await opens(me.cookie); await skv.put("roster", J(roster));
    skv.opts.delete(liveK); const keep = await call(senv, "/staff/keep", { method: "POST", cookie: me.cookie, body: {} }), ttl = (skv.opts.get(liveK) || {}).expirationTtl, kept = skv.values.get(admK);
    const again = await opens(me.cookie);
    const two = await enter(STAFF), leave = await call(senv, "/staff/leave", { method: "POST", cookie: two.cookie, body: {} }), left = await opens(two.cookie), stillMe = await opens(me.cookie);
    const three = await enter(STAFF), out = await call(senv, "/logout", { method: "POST", session: three.session, body: {} }), loggedOut = await opens(three.cookie);
    ok(asStaff === 401 && asOne === 401 && noLive === 401 && dayOver === 401 && stopped === 401 && offRoster === 401 && again === 200,
      "T6 the door shuts on the owner's key and one filed at another tier, five minutes with no keep, twelve hours from the sign-in, tier 3 and a code off the roster, and opens once each is put back: " + J([asStaff, asOne, noLive, dayOver, stopped, offRoster, again]));
    ok(keep.status === 200 && ttl === 300 && skv.values.get(admK) === undefined && kept === recWas && leave.status === 200 && /^salt_stf=; Path=\/staff; Max-Age=0/.test(leave.headers.get("set-cookie") || "")
      && left === 401 && stillMe === 200 && out.status === 200 && loggedOut === 401 && await opens(me.cookie) === 401,
      "T6 a keep renews the liveness for five minutes and writes no record back; Leave ends this browser's key and clears its cookie, no other's; the Counter's Log out ends every key of the account: "
      + J([keep.status, ttl, kept === recWas, leave.status, left, stillMe, out.status, loggedOut]));

    /* T7 */
    const on = Object.assign({}, senv, { ADMIN_DOOR: "1" }), k7 = await enter(STAFF), asOwner = "salt_adm=" + k7.key;
    const all = [];
    for (const [env, o] of [[senv, {}], [on, { access: true }], [senv, { access: false }]]) for (const p of ["/all", "/all/maker/orders", "/all/maker/staff"]) all.push((await call(env, p, { ...o, cookie: k7.cookie + "; " + asOwner })).status);
    ok(all.every((x) => x === 401 || x === 302 || x === 403), "T7 a staff key, sent as either cookie, opens nothing under /all: not without the owner's Access, and not beside it with the door on: " + J(all));

    /* T8 */
    await skv.put("u:" + STAFF, J({ u: STAFF, admin: 3 }));
    const shut = await enter(STAFF), shutJ = await shut.r.json(), acct = await (await call(senv, "/account", { session: shut.session })).json(), trade = await call(senv, "/orders", { method: "POST", session: shut.session, body: { product: "salt", qty: 1 } }), tradeJ = await trade.json();
    await skv.put("u:" + STAFF, J({ u: STAFF, admin: 2 }));
    ok(shut.r.status === 403 && shutJ.code === "adminNot" && !shut.key && acct.ok === true && acct.admin === 0 && !acct.adminLabel && trade.status === 403 && tradeJ.code === "adminTrade",
      "T8 a stopped staff account is given no key, its page is told of no door, and it still places nothing: " + J([shut.r.status, shutJ.code, acct.admin, trade.status, tradeJ.code]));

    /* T9 */
    const C = (await enter(STAFF)).cookie, id0 = "20261221030000-aa1";
    const odd = [];
    for (const p of ["/staff/", "/staff/orders", "/staff/order/" + id0 + "/accept", "/staff/order/" + id0 + "/offer", "/staff/order/" + id0, "/staff/roster", "/staff/chat/", "/staffroom", "/staff/maker/drafts"]) odd.push((await call(senv, p, { method: "POST", cookie: C, body: {} })).status);
    const gets = []; for (const p of ["/staff/order/" + id0 + "/cash", "/staff/chat/CN4-NA", "/staff/keep", "/staff/leave"]) gets.push((await call(senv, p, { cookie: C })).status);
    const plain = [(await call(senv, "/staff/chat/CN4-NA", { method: "POST", cookie: C, type: "text/plain", body: J({ rid: rid(), message: "Hello" }) })).status, (await call(senv, "/staff/leave", { method: "POST", cookie: C, type: "text/plain", body: "{}" })).status,
      (await call(senv, "/staff/chat/CN4-NA", { method: "POST", cookie: C, body: "not json" })).status, (await call(senv, "/staff/chat/CN4-NA", { method: "POST", cookie: C, body: { rid: rid(), message: "x".repeat(5000) } })).status];
    /* the page's own address with a slash after it is the page: the Worker strips the slash to route, and the door read the address again
       and missed itself (401 signed out, 404 signed in). A GET alone: POST /staff/ stays not found, above. */
    const slash = [(await call(senv, "/staff/", { cookie: C })).status, (await call(senv, "/staff", { cookie: C })).status, (await call(senv, "/staff/", {})).status, (await call(senv, "/staff", {})).status];
    ok(J(slash) === "[200,200,302,302]", "T9 /staff/ with its slash opens as /staff does, signed in and signed out: " + J(slash));
    ok(odd.every((x) => x === 404) && gets.every((x) => x === 405) && plain.every((x) => x === 400) && await opens(C) === 200 && asked.length === 0,
      "T9 any other address under /staff is not found, each act is a POST, and a body that is not JSON, or not sent as JSON, or too long is refused with nothing asked of the Desk: " + J([odd, gets, plain, asked]));

    /* ---------------- C ---------------- */
    const maker = async (p, body, by = OWN) => { const r = await quiet(() => handleMaker(new Request("https://counter.test" + p, body === undefined ? {} : { method: "POST", body: J(body) }), senv, p, OWNER_ID, by ? { by } : {})); const j = await r.json(); await settle(); return { status: r.status, body: j }; };
    const place = async (u, more) => { const o = await quiet(() => O.placeOrder(senv, u, { product: "salt", qty: 2, mode: "collect", place: "", unit: 100, total: 200, week: "", rid: rid(), ...more })); await settle(); if (!o.order) throw new Error("the fixture order was refused: " + J(o)); return o.order; };
    const fails = [];
    const accepted = async (u, more) => { const o = await place(u, more), dv = more && more.mode === "deliver" ? { delivery: 10 } : {}, pv = await maker("/all/maker/orders/" + o.id + "/preview", dv), ac = await maker("/all/maker/orders/" + o.id + "/accept", { ...dv, hash: pv.body.hash });
      if (pv.body.error || ac.body.error) fails.push([pv.body.error, ac.body.error]); return o.id; };
    const ready = async (u, more) => { const id = await accepted(u, more); ob.book.run("desk", { u, id, body: { status: "ready", point: "Z9" }, pointAt: { lat: 3.14786, lng: 101.69369 } }); await settle(); return id; };
    const act = async (path, body) => { const r = await call(senv, "/staff/" + path, { method: "POST", cookie: C, body }), j = await r.json(); await settle(); return { status: r.status, ...j }; };
    const see = async () => (await call(senv, "/staff/data", { cookie: C })).json();
    const rowsOf = (id) => db.prepare("SELECT status, decided_by, entry FROM draft ORDER BY id").all().filter((d) => J(JSON.parse(d.entry)).includes(id)).map((d) => ({ status: d.status, by: d.decided_by, e: JSON.parse(d.entry) }));
    const yesBy = (id) => db.prepare("SELECT stage, tapped_by FROM preapproval WHERE order_id=? ORDER BY at").all(id).filter((x) => x.stage !== "ack").map((x) => x.stage + ":" + x.tapped_by);
    const evs = (u, id) => ob.db.prepare("SELECT kind, body FROM ev WHERE u=? AND oid=? ORDER BY rowid").all(u, id).map((r) => [r.kind, JSON.parse(r.body)]);

    /* T10 */
    const sup = await place(CUST["SN4-NZ"]), a1 = await ready(U), a2 = await accepted(U, { mode: "deliver", place: "Block C lobby" }), a3 = await place(V), gone = await place(V), rew = await place(CUST["CN4-NA-R"]), off = await ready(V);
    ob.book.run("desk", { u: V, id: gone.id, body: { status: "cancelled" } }); ob.book.append(null, V, off, { kind: "writeoff", at: new Date().toISOString(), on: true }, ob.book.order(V, off)); await settle();
    const v1 = await see(), raw = J(v1), o1 = v1.orders.find((o) => o.id === a1), o2 = v1.orders.find((o) => o.id === a2), o3 = v1.orders.find((o) => o.id === a3.id);
    const names = Object.keys(Object.assign({}, ...v1.orders)).sort();
    ok(!fails.length && J(v1.orders.map((o) => o.id)) === J([a1, a2, a3.id]) && o1.code === "CN4-NA" && o1.owed === 200 && o1.qty === 2 && o1.left === 2 && o1.point === "Z9" && J(o1.taps) === J({ handed: true, cash: true, both: true })
      && o2.place === "Block C lobby" && o2.why === "notReady" && !("owed" in o2) && !("owed" in o3) && !raw.includes(U) && !raw.includes(V) && !raw.includes(STAFF) && !/"(total|unit|price|paid|credit|u|username|payments|pin|ledgerKey|history)"/.test(raw)
      && !raw.includes(gone.id) && !raw.includes(rew.id) && !raw.includes(sup.id) && !raw.includes("SN4-NZ") && !raw.includes(off)
      && J(names) === J(["code", "id", "left", "mark", "mode", "moved", "owed", "place", "point", "qty", "shape", "status", "taps", "why"]),
      "T10 staff see each customer's open orders by code, Ready first, with units, way, place and what is owed; never a username, a total, a price or what was paid, and no reward account's, supplier's, cancelled or written-off order: " + J([fails, v1.orders.map((o) => o.id), names, o1 && o1.taps, off]));

    /* T11 */
    const h1 = await act("order/" + a1 + "/handed", { rid: rid(), qty: 1, from: 0 }), d1 = ob.book.order(U, a1);
    const c1 = await act("order/" + a1 + "/cash", { rid: rid(), amount: 50, owed: 200 }), d2 = ob.book.order(U, a1), b1 = await ready(V, { qty: 3, total: 300 }), hp = await act("order/" + b1 + "/handpaid", { rid: rid(), qty: 3, amount: 300 }), d3 = ob.book.order(V, b1);
    const y1 = yesBy(a1), y3 = yesBy(b1), e1 = evs(U, a1).filter((x) => x[1].admin === CODE).map((x) => x[0]), e3 = evs(V, b1).filter((x) => x[1].admin === CODE).map((x) => x[0]);
    const over = [await act("order/" + a1 + "/handed", { rid: rid(), qty: 3, from: 1 }), await act("order/" + a1 + "/cash", { rid: rid(), amount: 151, owed: 150 }), await act("order/" + a1 + "/cash", { rid: rid(), amount: 10, owed: 200 }),
      await act("order/" + a2 + "/cash", { rid: rid(), amount: 10, owed: 210 }), await act("order/" + a3.id + "/handed", { rid: rid(), qty: 1, from: 0 }), await act("order/" + off + "/cash", { rid: rid(), amount: 10, owed: 200 }),
      await act("order/" + rew.id + "/handed", { rid: rid(), qty: 1, from: 0 }), await act("order/" + a1 + "/handed", { rid: "short", qty: 2, from: 1 })];
    const d4 = ob.book.order(U, a1);
    ok(h1.ok === true && c1.ok === true && hp.ok === true && d1.moved === 1 && d2.paid === 50 && d3.moved === 3 && d3.paid === 300 && d3.status === "done" && J(y1) === J(["move:" + CODE, "cash:" + CODE]) && J(y3) === J(["cash:" + CODE])
      && J(e1) === J(["handover", "cash"]) && e3.length >= 2 && J(over.map((x) => [x.status, x.error])) === J([[409, ST["st.unitsNo"]], [409, ST["st.cashNo"]], [409, ST["st.moved"]], [409, ST["st.notReady"]], [409, ST["st.notReady"]], [409, ST["st.his"]], [404, ST["st.gone"]], [400, ST["st.bad"]]])
      && d4.moved === 1 && d4.paid === 50,
      "T11 a hand-over, cash and both in one land on the order and are preapproved under the staff code, which is on each event; past the units, past what is owed, a moved figure, an order not ready, one of his to settle and a reward order are refused and move nothing: "
      + J([h1, c1, hp, d1.moved, d2.paid, d3.status, y1, y3, e1, e3, over, d4.moved, d4.paid]));

    /* T12 */
    const r12 = rid(), b12 = { rid: r12, amount: 25, owed: 150 }, first = await act("order/" + a1 + "/cash", b12), twice = await act("order/" + a1 + "/cash", b12), other = await act("order/" + a1 + "/cash", { rid: r12, amount: 30, owed: 125 }), otherOrder = await act("order/" + off + "/cash", b12);
    const p12 = ob.book.order(U, a1).paid;
    const lostRid = rid(), lostBody = { rid: lostRid, amount: 5, owed: 125 }; cut = 1;
    const lost = await act("order/" + a1 + "/cash", lostBody), found = await act("order/" + a1 + "/cash", lostBody), p13 = ob.book.order(U, a1).paid, cash12 = evs(U, a1).filter((x) => x[0] === "cash").length;
    skv.values.delete(S.REQ_KEY(lostRid)); const unseen = await act("order/" + a1 + "/cash", lostBody), p14 = ob.book.order(U, a1).paid;
    const reqTtl = (skv.opts.get(S.REQ_KEY(lostRid)) || {}).expirationTtl;
    ok(first.ok && twice.ok && p12 === 75 && other.status === 409 && other.error === ST["st.bad"] && otherOrder.status === 409 && lost.status === 503 && lost.unsure === true && found.ok === true && p13 === 80 && unseen.ok === true && p14 === 80 && cash12 === 3 && reqTtl === 86400,
      "T12 the same request sent again adds nothing; another figure or another order under it is refused; an answer lost after the Desk acted is said as not sure, and its retry is answered with one payment on the order: " + J([first, twice, p12, other, otherOrder.status, lost, found, p13, cash12, reqTtl]));

    /* T13 */
    const e13 = { orderId: a1, status: "Handover", at: new Date().toISOString(), payload: {} };
    db.prepare("INSERT INTO draft (id,status,collection,entry,row,reasoning,party,drafter,drafted_at,decided_by) VALUES ('zz-rejected','rejected','sales',?,'{}','x','CN4-NA','fixture',?,?)").run(J(e13), e13.at, OWN);
    const shut13 = [await act("order/" + a1 + "/handed", { rid: rid(), qty: 2, from: 1 }), await act("order/" + a1 + "/cash", { rid: rid(), amount: 5, owed: 120 })], still = ob.book.order(U, a1);
    db.prepare("DELETE FROM draft WHERE id='zz-rejected'").run();
    /* a handed over and paid row he rejected: the same tap from staff never offers it again */
    const hp13 = await ready(CUST["CN14-NL"], { qty: 1, total: 90 }), e14 = { orderId: hp13, status: "Payment", counter: true, at: new Date().toISOString(), type: "SELL", payload: { cash: 90, kg: 1 } };
    db.prepare("INSERT INTO draft (id,status,collection,entry,row,reasoning,party,drafter,drafted_at,decided_by) VALUES ('zz-both','rejected','sales',?,'{}','x','CN14-NL','fixture',?,?)").run(J(e14), e14.at, OWN);
    const late13 = await act("order/" + hp13 + "/handpaid", { rid: rid(), qty: 1, amount: 90 }), o13 = ob.book.order(CUST["CN14-NL"], hp13), left13 = db.prepare("SELECT status FROM draft WHERE id='zz-both'").all().map((x) => x.status); db.prepare("DELETE FROM draft WHERE id='zz-both'").run();
    const open13 = await act("order/" + a1 + "/handed", { rid: rid(), qty: 2, from: 1 });
    ok(shut13.every((x) => x.status === 409 && x.error === ST["st.his"]) && still.moved === 1 && still.paid === 80 && late13.status === 409 && late13.error === ST["st.his"] && o13.moved === 0 && o13.paid === 0 && J(left13) === J(["rejected"]) && open13.ok === true && ob.book.order(U, a1).moved === 2,
      "T13 a row he rejected on the order shuts it to staff until he settles it, handed over and paid among them, which would offer the row again: " + J([shut13, still.moved, late13, left13, [o13.moved, o13.paid], open13]));

    /* T14 */
    const say = async (u, text) => { await quiet(() => O.sayThread(senv, u, { text, rid: rid() })); await settle(); };
    await say(V, "Are you open on Sunday?"); const ask14 = (await O.threadOf(senv, V)).msgs.slice(-1)[0];
    const w0 = (await see()).chats.find((c) => c.code === "CN5-NB"), sr = rid(), said = await act("chat/CN5-NB", { rid: sr, message: "Yes, from ten" }), saidAgain = await act("chat/CN5-NB", { rid: sr, message: "Yes, from ten" });
    await quiet(() => O.sayThread(senv, V, { text: "And Monday?", re: O.lineId(ask14), rid: rid() })); await settle(); const q14 = (await see()).chats.find((c) => c.code === "CN5-NB").lines.slice(-1)[0]; await act("chat/CN5-NB", { rid: rid(), message: "Monday too" });
    const w1 = (await see()).chats.find((c) => c.code === "CN5-NB"), th = await O.threadOf(senv, V), theirs = J(O.threadView(th));
    const lineEv = ob.db.prepare("SELECT body FROM ev WHERE u=?").all(V).map((x) => JSON.parse(x.body)).filter((x) => x.text === "Yes, from ten");
    const banned = await act("chat/CN5-NB", { rid: rid(), message: "Our gold price" }), long = await act("chat/CN5-NB", { rid: rid(), message: "x".repeat(201) }), nobody = await act("chat/CZ9-NO", { rid: rid(), message: "Hello" }), proto = await act("chat/CONSTRUCTOR", { rid: rid(), message: "Hello" });
    const none0 = await act("chat/CN5-NB", { rid: rid(), noReply: true, at: w1.at }), noAt = await act("chat/CN5-NB", { rid: rid(), noReply: true });
    await say(V, "Thank you"); const c1n = (await see()).chats.find((c) => c.code === "CN5-NB"), n1 = c1n.waits; await tick(); await tick(); await say(V, "And one more thing");
    const newer = await act("chat/CN5-NB", { rid: rid(), noReply: true, at: c1n.at }), still14 = (await see()).chats.find((c) => c.code === "CN5-NB"), none1 = await act("chat/CN5-NB", { rid: rid(), noReply: true, at: still14.at }), n2 = (await see()).chats.find((c) => c.code === "CN5-NB").waits;
    ok(w0 && w0.waits === true && w0.lines.some((l) => l.text === "Are you open on Sunday?" && l.us === false) && said.ok && saidAgain.ok && w1.waits === false && w1.lines.filter((l) => l.text === "Yes, from ten" && l.us).length === 1
      && lineEv.length === 1 && lineEv[0].admin === CODE && theirs.includes("Yes, from ten") && !theirs.includes(CODE) && banned.status === 400 && /names a level/.test(banned.error) && J(q14.re) === J({ us: false, text: "Are you open on Sunday?" }) && long.status === 400 && long.error === ST["st.bad"] && nobody.status === 404 && proto.status === 404
      && none0.status === 409 && none0.error === ST["st.answered"] && noAt.status === 400 && n1 === true && newer.status === 409 && newer.error === ST["st.newer"] && still14.waits === true && none1.ok === true && n2 === false,
      "T14 a reply lands once on the customer's messages under the staff code, which their page is never handed, and a line that answers another carries it; the word check's own words come back; No reply needed answers what waits, and is refused where nothing does or where a line of theirs is newer than the page showed: "
      + J([w0, q14, said, saidAgain, w1 && w1.waits, lineEv, banned, long.status, nobody.status, proto.status, none0, n1, newer, still14.waits, none1, n2]));
    ok(J([S.replyTo([{ on: "", msgs: [{ at: "2026-12-22T01" }], waits: true }, { on: "o1", msgs: [{ at: "2026-12-22T02" }], waits: true }, { on: "o2", msgs: [{ at: "2026-12-22T03" }], waits: false }]),
      S.replyTo([{ on: "", msgs: [{ at: "2026-12-22T01" }], waits: false }, { on: "o2", msgs: [{ at: "2026-12-22T03" }], waits: false }]), S.replyTo([])]) === J(["o1", "o2", ""]),
      "T14 a reply goes to the conversation of their newest line that waits, else the newest there is, else their messages");

    /* T15 */
    const read = await maker("/all/maker/staff"), post = await maker("/all/maker/staff", {}), log = await S.staffLog(senv), pubAll = await call(senv, "/all/maker/staff");
    const acts = read.body.acts || [], logTtl = [...skv.opts.entries()].filter(([k]) => k.startsWith("stfl:")).map(([, o]) => o.expirationTtl);
    const many = new Kv(), day = new Date().toISOString(), yday = new Date(Date.now() - 86400e3).toISOString();
    const key = (at, i) => S.LOG_KEY(at, "many" + String(i).padStart(12, "0"));
    for (let i = 0; i < 1100; i++) await many.put(key(day, i), "1", { metadata: { at: day, by: CODE, c: "CN4-NA", a: "cash", amount: 1 } });
    await many.put(key(yday, 9001), "1", { metadata: { at: yday, by: CODE, c: "CN4-NA", a: "cash", amount: 500 } });
    await many.put(key(new Date(Date.parse(day) + 1000).toISOString(), 0), "1", { metadata: { at: day, by: CODE, c: "CN4-NA", a: "cash", amount: 1 } });   /* one request filed twice */
    const big = await S.staffLog({ STMT: many, SIGNINS: signIns(many) }); for (let i = 1100; i < 5001; i++) await many.put(key(day, i), "1", { metadata: { at: day, by: CODE, c: "CN4-NA", a: "cash", amount: 1 } }); const huge = await S.staffLog({ STMT: many, SIGNINS: signIns(many) });
    ok(read.status === 200 && post.status === 405 && pubAll.status !== 200 && J(acts) === J(log.acts) && acts.length === 9 && acts.every((x, i) => !i || acts[i - 1].at >= x.at) && acts.every((x) => x.by === CODE) && J(acts.map((x) => x.a)) === J(["noReply", "say", "say", "handed", "cash", "cash", "handpaid", "cash", "handed"])
      && J(read.body.cash) === J({ [CODE]: 380 }) && !J(acts).includes("Yes, from ten") && logTtl.every((x) => x === 90 * 86400) && big.acts.length === 20 && big.cash[CODE] === 1100 && !big.more && huge.cash[CODE] === 4999 && huge.more === true,
      "T15 his reading holds each act once, newest first, by code and figure alone, with the cash each code took since midnight; it is a GET behind his own door, and says so where the day held more than was read: "
      + J([read.status, post.status, pubAll.status, acts, read.body.cash, big.cash, big.more, huge.cash, huge.more]));

    /* T18 */
    const STAFF2 = "stfb-aaaa"; await skv.put("roster", J(roster.concat({ code: CODE2, username: STAFF2 }))); await skv.put("u:" + STAFF2, J({ u: STAFF2, admin: 2 }));
    const Cb = (await enter(STAFF2)).cookie, raw18 = async (cookie, path, body) => { const r = await call(senv, "/staff/" + path, { method: "POST", cookie, body }); return { status: r.status, ...(await r.json()) }; };
    const tap = async (path, body, cookie = C) => { const j = await raw18(cookie, path, body); await settle(); return j; }, both18 = async (...l) => { const r = await Promise.all(l); await settle(); return r.map((x) => x.ok ? "ok" : x.error).sort(); };
    /* a customer each: two orders of one customer, day and sum would share a ledger key */
    const own18 = ["CN6-NC", "CN7-ND", "CN8-NE", "CN9-NF", "CN10-NG", "CN11-NH", "CN12-NJ", "CN13-NK", "CN16-NP", "CN17-NQ", "CN18-NR", "CN19-NS", "CN20-NT", "CN21-NU", "CN22-NV", "CN23-NW", "CN24-NX", "CN25-NY", "CN26-NZ", "CN27-PA", "CN28-PB", "CN29-PC", "CN30-PD", "CN31-PE", "CN32-PF", "CN33-PG", "CN34-PH", "CN35-PJ", "CN36-PK", "CN37-PL", "CN38-PM", "CN39-PN", "CN40-PQ", "CN41-PR", "CN42-PS", "CN43-PT", "CN44-PU", "CN45-PV", "CN46-PW", "CN47-PX", "CN48-PY", "CN49-PZ", "CN50-QA", "CN51-QB", "CN52-QC"]; const who18 = {}, R = async () => { const u = CUST[own18.shift()], id = await ready(u, { qty: 3, total: 300 }); who18[id] = u; return id; }, at18 = (id) => { const o = ob.book.order(who18[id], id); return [o.moved, o.paid]; }, evN = (id) => evs(who18[id], id).filter((x) => /^(cash|handover)$/.test(x[0])).length;
    const p18 = (id, a) => "order/" + id + "/" + a, waits18 = (id) => db.prepare("SELECT status FROM preapproval WHERE order_id=? AND stage='cash'").all(id).filter((x) => x.status !== "void").length, moves18 = (id) => db.prepare("SELECT status FROM preapproval WHERE order_id=? AND stage='move'").all(id).length;
    const q1 = await R(), cashes = await both18(raw18(C, p18(q1, "cash"), { rid: rid(), amount: 300, owed: 300 }), raw18(Cb, p18(q1, "cash"), { rid: rid(), amount: 50, owed: 300 })), paid18 = at18(q1)[1], n18 = [evN(q1), waits18(q1)];
    const q2 = await R(), hands = await both18(raw18(C, p18(q2, "handed"), { rid: rid(), qty: 2, from: 0 }), raw18(Cb, p18(q2, "handed"), { rid: rid(), qty: 1, from: 0 })), moved18 = at18(q2)[0], live18 = db.prepare("SELECT status FROM preapproval WHERE order_id=? AND stage='move'").all(q2).filter((x) => x.status !== "void").length;
    ok(J(cashes) === J([ST["st.moved"], "ok"].sort()) && (paid18 === 300 || paid18 === 50) && J(n18) === "[1,1]" && J(hands) === J([ST["st.moved"], "ok"].sort()) && live18 === 1 && (moved18 === 2 || moved18 === 1) && evN(q2) === 1,
      "T18 two staff who tap at once on the figures both were shown land one between them, cash or units, and the other is told the order has changed, with no yes left of theirs, the first one's standing: " + J([cashes, paid18, n18, hands, moved18, live18, evN(q2)]));
    /* the two taps on one millisecond of the Desk's clock: each files its own yes, so the later is told the order changed and never "not confirmed" */
    const last18 = () => { own18.unshift(own18.pop()); return R(); };   /* the checks below read which customer each order is of, so these two take theirs from the end */
    const qz = await last18(), qy = await last18(), RealDate = globalThis.Date, ms18 = RealDate.now(); let oneMs, twoMs;
    globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(ms18); } static now() { return ms18; } };
    try { oneMs = await both18(raw18(C, p18(qz, "cash"), { rid: rid(), amount: 300, owed: 300 }), raw18(Cb, p18(qz, "cash"), { rid: rid(), amount: 50, owed: 300 }));
      twoMs = await both18(raw18(C, p18(qy, "handed"), { rid: rid(), qty: 2, from: 0 }), raw18(Cb, p18(qy, "handed"), { rid: rid(), qty: 1, from: 0 })); }
    finally { globalThis.Date = RealDate; }
    const said18 = J([ST["st.moved"], "ok"].sort());
    /* the figure on each yes left standing: it is the one that landed, never the other's */
    const yes18 = [[qz, "cash", (x) => x.cash.amount], [qy, "move", (x) => x.handover.units]].map(([id, stage, fig]) => db.prepare("SELECT status,shown FROM preapproval WHERE order_id=? AND stage=?").all(id, stage).filter((x) => x.status !== "void").map((x) => fig(JSON.parse(x.shown).site)));
    ok(J(oneMs) === said18 && J(twoMs) === said18 && evN(qz) === 1 && evN(qy) === 1 && J(yes18) === J([[at18(qz)[1]], [at18(qy)[0]]]),
      "T18 two staff who tap in the same millisecond land one between them too, and the other is told the order has changed, never that it is not confirmed: " + J([oneMs, twoMs, evN(qz), evN(qy), yes18]));
    const q3 = await R(), b3 = { rid: rid(), amount: 100, owed: 300 }, h3 = { rid: rid(), qty: 1, from: 0 }; F.dead = 1; const d3a = await tap(p18(q3, "cash"), b3); F.dead = 1; const d3b = await tap(p18(q3, "handed"), h3), none3 = at18(q3);
    await tap(p18(q3, "cash"), { rid: rid(), amount: 250, owed: 300 }, Cb); await tap(p18(q3, "handed"), { rid: rid(), qty: 2, from: 0 }, Cb); const late = [await tap(p18(q3, "cash"), b3), await tap(p18(q3, "handed"), h3)], end3 = at18(q3);
    const q4 = await R(), b4 = { rid: rid(), amount: 100, owed: 300 }; F.dead = 1; await tap(p18(q4, "cash"), b4); const h4 = { rid: rid(), qty: 1, from: 0 }; F.dead = 1; await tap(p18(q4, "handed"), h4);
    ob.book.append(null, who18[q4], q4, { kind: "claim", at: new Date().toISOString(), amount: 300, method: "transfer", account: "x" }, ob.book.order(who18[q4], q4));
    const claimed = await tap(p18(q4, "cash"), b4), claimedH = await tap(p18(q4, "handed"), h4), v4 = (await see()).orders.find((o) => o.id === q4), end4 = at18(q4);
    ok(d3a.unsure === true && d3b.unsure === true && J(none3) === "[0,0]" && late.every((x) => x.status === 409 && x.error === ST["st.moved"]) && J(end3) === "[2,250]" && evN(q3) === 2 && claimed.status === 409 && !claimed.unsure && claimedH.error === ST["st.moved"] && J(end4) === "[0,0]" && v4.claim === true && v4.owed === 0 && v4.why === "claim" && !v1.orders.some((o) => "claim" in o),
      "T18 a request the Desk never took is held to the figures it was measured on when it comes again: other money, other units or a claim since then refuse it and nothing moves; a claim is told as one, never as paid alone: "
      + J([d3a.unsure, d3b.unsure, none3, late, end3, evN(q3), claimed, claimedH, end4, v4 && [v4.claim, v4.owed, v4.why]]));
    const q7 = await R(), b7 = { rid: rid(), amount: 100, owed: 300 }; F.siteDead = 2; const d7 = await tap(p18(q7, "cash"), b7); F.siteDead = 0; const held7 = waits18(q7); await tap(p18(q7, "cash"), { rid: rid(), amount: 40, owed: 300 }, Cb); const back7 = await tap(p18(q7, "cash"), b7);
    const q8 = await R(), b8 = { rid: rid(), amount: 100, owed: 300 }; F.siteDead = 2; const d8 = await tap(p18(q8, "cash"), b8); F.siteDead = 0; const now8 = await tap(p18(q8, "cash"), b8);
    ok(d7.unsure === true && held7 === 1 && back7.status === 409 && back7.error === ST["st.moved"] && at18(q7)[1] === 40 && waits18(q7) === 1 && d8.unsure === true && now8.ok === true && at18(q8)[1] === 100 && evN(q8) === 1 && waits18(q8) === 1,
      "T18 a yes whose step never reached the order book is let go when the request comes again on an order that moved, and lands once on one that did not: " + J([d7, held7, back7, at18(q7), waits18(q7), d8, now8, at18(q8), evN(q8), waits18(q8)]));
    const q5 = await R(), lost5 = []; for (const [a, b] of [["cash", { rid: rid(), amount: 60, owed: 300 }], ["handed", { rid: rid(), qty: 1, from: 0 }]]) { F.siteCut = 2; const x = await tap(p18(q5, a), b); F.siteCut = 0; const y = await tap(p18(q5, a), b), z = await tap(p18(q5, a), b); lost5.push([x.unsure, y.ok, z.ok]); }
    const q6 = await R(), b6 = { rid: rid(), amount: 70, owed: 300 }; let open6; F.gate = new Promise((r) => { open6 = r; }); const going = raw18(C, p18(q6, "cash"), b6); for (let i = 0; i < 40; i++) await tick();
    const mid6 = await raw18(C, p18(q6, "cash"), b6); open6(); F.gate = null; const first6 = await going; await settle(); const last6 = await tap(p18(q6, "cash"), b6);
    ok(J(lost5) === J([[true, true, true], [true, true, true]]) && J(at18(q5)) === "[1,60]" && evN(q5) === 2 && waits18(q5) === 1 && moves18(q5) === 1 && mid6.status === 503 && mid6.unsure === true && first6.ok && last6.ok && at18(q6)[1] === 70 && evN(q6) === 1,
      "T18 the order book's answer lost on its way to the Desk, or the same request sent while the first is still going, is said as not confirmed, and sent again lands once: " + J([lost5, at18(q5), evN(q5), waits18(q5), moves18(q5), mid6, first6, last6, at18(q6), evN(q6)]));

    /* T20 */
    const POS = (await import("../engine/position.mjs")).default, { ordersPass } = await import("../src/worker.js");
    /* the order's row on the book, as the export after its approval leaves it, so the pass may book what waits on it */
    const onBook = (id) => { const o = ob.book.order(who18[id], id), row = JSON.parse(db.prepare("SELECT row FROM draft WHERE collection='sales' AND id=?").get(o.queued.ack).row), seq = db.prepare("SELECT COUNT(*) AS n FROM entry WHERE collection='sales'").get().n + 1;
      db.prepare("INSERT INTO entry (collection,seq,hash,date,party,product,status,qty,total,doc) VALUES ('sales',?,?,?,?,'salt',?,?,?,?)").run(seq, "h" + seq, row.date, row.customer || "x", row.status || null, row.qty, row.total, J(row));
      const byKey = {}; for (const r of db.prepare("SELECT doc FROM entry WHERE collection='sales'").all()) { const x = JSON.parse(r.doc), l = POS.ledgerRow(x, "S", "salt"), k = POS.ovKey(x); if (POS.openable(l)) byKey[k] = Object.assign(l, { key: k }); }
      setState("OPEN", { byKey, position: {} }); };
    const pass = async () => { await quiet(() => ordersPass(denv, dctx)); await settle(); };
    const booked = (id) => db.prepare("SELECT entry FROM draft WHERE status IN ('approved','pending')").all().map((x) => JSON.parse(x.entry)).filter((e) => e.orderId === id && e.counter).reduce((a, e) => a + (+e.payload.cash || 0), 0);
    const cash20 = (id, amount, cookie) => { const b = { rid: rid(), amount, owed: 300 }; return tap(p18(id, "cash"), b, cookie).then((r) => [r, b]); };
    const r1 = await R(); onBook(r1); F.siteDead = 2; const [u1, b1n] = await cash20(r1, 100); F.siteDead = 0; await cash20(r1, 100, Cb); await pass(); const re1 = await tap(p18(r1, "cash"), b1n); await pass();
    const r2 = await R(); onBook(r2); F.siteDead = 2; const [u2] = await cash20(r2, 100); F.siteDead = 0; ob.book.run("desk", { u: who18[r2], id: r2, body: { status: "cancelled" } }); await pass(); await pass();
    const r3 = await R(); onBook(r3); F.siteDead = 2; const both3 = { rid: rid(), qty: 3, amount: 300 }, u3 = await tap(p18(r3, "handpaid"), both3); F.siteDead = 0; await cash20(r3, 300, Cb); await pass(); await pass();
    ok(u1.unsure && u2.unsure && u3.unsure && J([booked(r1), at18(r1)[1]]) === "[100,100]" && re1.status === 409 && J([booked(r2), at18(r2)[1], waits18(r2)]) === "[0,0,0]" && J([booked(r3), at18(r3)[1]]) === "[300,300]",
      "T20 the desk's pass books no staff cash whose step the order book refused or never took: the same sum taken by another since, a cancelled order, whose yes is let go, and handed over and paid beside cash: " + J([u1, re1, booked(r1), at18(r1), booked(r2), at18(r2), waits18(r2), u3, booked(r3), at18(r3)]));
    const r4 = await R(); onBook(r4); F.siteCut = 2; const [u4, b4n] = await cash20(r4, 60); F.siteCut = 0; F.siteDead = 9; await pass(); const wait4 = [booked(r4), waits18(r4)]; F.siteDead = 0; await pass(); await pass(); const back4 = await tap(p18(r4, "cash"), b4n);
    const r5 = await R(); onBook(r5); F.siteDead = 2; const [u5] = await cash20(r5, 70); F.siteDead = 0; await pass(); await pass();
    const r6 = await R(), b6n = { rid: rid(), amount: 80, owed: 300 }; F.siteCut = 2; const u6 = await tap(p18(r6, "cash"), b6n); F.siteCut = 0; const e6 = { orderId: r6, status: "Handover", at: new Date().toISOString(), payload: {} };
    db.prepare("INSERT INTO draft (id,status,collection,entry,row,reasoning,party,drafter,drafted_at,decided_by) VALUES ('zz-six','rejected','sales',?,'{}','x','CN4-NA','fixture',?,?)").run(J(e6), e6.at, OWN); const back6 = await tap(p18(r6, "cash"), b6n); db.prepare("DELETE FROM draft WHERE id='zz-six'").run();
    ok(u4.unsure && J(wait4) === "[0,1]" && back4.ok && J([booked(r4), at18(r4)[1], evN(r4)]) === "[60,60,1]" && u5.unsure && J([booked(r5), at18(r5)[1], evN(r5)]) === "[70,70,1]" && u6.unsure && back6.ok && at18(r6)[1] === 80,
      "T20 one the order book holds already, or takes when the pass asks, is booked once; with no answer it waits for the next minute; and sent again it is answered as recorded, though he rejected another row since: " + J([u4, wait4, back4, u6, booked(r4), at18(r4), evN(r4), booked(r5), at18(r5), evN(r5), back6, at18(r6)]));

    /* the third review: a no that is not the order book's, a yes let go while its step was landing, and the same request filed twice */
    const rms = await last18(); onBook(rms); let ownMs, staffMs;
    globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(ms18); } static now() { return ms18; } };
    /* his tap is held at the order book's door while the staff one lands, so both yeses are filed on one moment and both steps are taken */
    try { let openMs; F.gate = new Promise((r) => { openMs = r; }); const his = maker("/all/maker/orders/" + rms + "/cash", { rid: rid(), amount: 100 });
      for (let i = 0; i < 60; i++) await tick(); F.gate = null; staffMs = await raw18(C, p18(rms, "cash"), { rid: rid(), amount: 100, owed: 300 }); openMs(); ownMs = await his; await settle(); }
    finally { globalThis.Date = RealDate; }
    await pass(); await pass(); await pass();
    ok(staffMs.ok === true && ownMs.status === 200 && at18(rms)[1] === 200 && booked(rms) === 200,
      "T20 his own cash and a staff cash of the same sum in the same millisecond are two payments on the Counter and two on the book: " + J([staffMs, ownMs.status, at18(rms), booked(rms)]));
    const r9 = await R(); onBook(r9); F.siteCut = 2; await cash20(r9, 90); F.siteCut = 0; F.siteSays = 401; await pass(); F.siteSays = 404; await pass(); const relay9 = denv.STMT_SITE; denv.STMT_SITE = undefined; await pass(); denv.STMT_SITE = relay9; const wait9 = [booked(r9), waits18(r9)]; F.siteSays = 0; await pass(); await pass();
    const drop = (id) => () => db.prepare("UPDATE preapproval SET status='void' WHERE order_id=? AND stage='cash' AND status='waiting'").run(id);
    const r10 = await R(); onBook(r10); F.onStep = drop(r10); await cash20(r10, 80); await pass(); await pass();
    const r11 = await R(), b11 = { rid: rid(), amount: 70, owed: 300 }; onBook(r11); F.siteDead = 2; await tap(p18(r11, "cash"), b11); F.siteDead = 0; F.onStep = drop(r11); await tap(p18(r11, "cash"), b11); await pass(); await pass();
    ok(J(wait9) === "[0,1]" && J([booked(r9), at18(r9)[1]]) === "[90,90]" && J([booked(r10), at18(r10)[1]]) === "[80,80]" && J([booked(r11), at18(r11)[1]]) === "[70,70]",
      "T20 cash that landed is always booked: a yes is let go only on the order book's own no, never on a pass with no relay to ask it by, and one let go while its step was landing waits again: " + J([wait9, booked(r9), at18(r9), booked(r10), at18(r10), booked(r11), at18(r11)]));
    const rheld = await R(), bheld = { rid: rid(), amount: 60, owed: 300 }; onBook(rheld); const runheld = denv.SALT_LEDGER.prepare; let heldheld = 0;
    denv.SALT_LEDGER.prepare = function (q) { const st = runheld.call(this, q); if (/^INSERT INTO preapproval/.test(q) && !heldheld) { heldheld = 1; const bind = st.bind.bind(st);
      st.bind = (...a) => { const s2 = bind(...a), go = s2.run.bind(s2); s2.run = async () => { const s = JSON.parse(a[5]); db.prepare("INSERT INTO preapproval (id,order_id,u,stage,hash,shown,entry,status,tapped_by,at) VALUES (?,?,?,?,?,?,?,'waiting',?,?)").run(a[0] + "x", a[1], a[2], a[3], a[4], J(s), a[6], a[7], a[8]); return go(); }; return s2; }; } return st; };
    const firstheld = await tap(p18(rheld, "cash"), bheld); denv.SALT_LEDGER.prepare = runheld; const waitsheld = waits18(rheld), thenheld = await tap(p18(rheld, "cash"), bheld); await pass(); await pass();
    ok(heldheld === 1 && firstheld.unsure && waitsheld === 1 && thenheld.ok && J([booked(rheld), at18(rheld)[1], evN(rheld)]) === "[60,60,1]", "T20 a request held up while the same one filed its yes files no second, and its next send is answered by the first: " + J([firstheld, waitsheld, thenheld, booked(rheld), at18(rheld), evN(rheld)]));
    const r7 = await R(), live7 = () => db.prepare("SELECT status FROM preapproval WHERE order_id=? AND stage='move'").all(r7).filter((x) => x.status === "waiting").length, hand7 = (b) => tap(p18(r7, "handed"), b);
    await hand7({ rid: rid(), qty: 1, from: 0 }); await hand7({ rid: rid(), qty: 2, from: 1 }); const one7 = live7(); F.siteCut = 2; const n7 = { rid: rid(), qty: 3, from: 2 }, lost7 = await hand7(n7); F.siteCut = 0; const two7 = live7(), redo7 = await hand7(n7);
    ok(one7 === 1 && lost7.unsure && two7 === 2 && redo7.ok && live7() === 1 && at18(r7)[0] === 3, "T18 a hand-over's yes takes the place of the one before it once it lands, on the first go or when it is sent again, and never before: " + J([one7, lost7, two7, redo7, live7(), at18(r7)]));

    /* T21: his own two, from Salt Admin */
    {
    const his = (id, a, b) => maker("/all/maker/orders/" + id + "/" + a, b), yes21 = (id, stage) => db.prepare("SELECT status FROM preapproval WHERE order_id=? AND stage=?").all(id, stage).map((x) => x.status);
    const s1 = await R(); onBook(s1); const c1 = { rid: rid(), amount: 100 }; F.siteCut = 2; const l1 = await his(s1, "cash", c1); F.siteCut = 0; const k1 = yes21(s1, "cash"), g1 = await his(s1, "cash", c1), g1b = await his(s1, "cash", c1); await pass(); await pass();
    const s2 = await R(); onBook(s2); const c2 = { rid: rid(), amount: 100 }; F.siteCut = 1; const l2 = await his(s2, "cash", c2); F.siteCut = 0; await pass(); const c2n = await his(s2, "cash", { rid: rid(), amount: 100 }); await pass(); await pass();
    ok(l1.status === 503 && l1.body.code === undefined && /not confirmed/.test(l1.body.error || "") && J(k1) === J(["waiting"]) && g1.status === 200 && g1b.status === 200 && J([booked(s1), at18(s1)[1], evN(s1)]) === "[100,100,1]" && yes21(s1, "cash").length === 1,
      "T21 his cash whose answer was lost is not confirmed, his yes kept, and sent again it is recorded once on the Counter and once on the book: " + J([l1, k1, g1.status, g1b.status, booked(s1), at18(s1), evN(s1), yes21(s1, "cash")]));
    ok(l2.status === 200 && c2n.status === 200 && J([booked(s2), at18(s2)[1], evN(s2)]) === "[200,200,2]",
      "T21 one answer lost is asked again by itself and he sees it recorded; a second cash of the same sum is a tap of its own, both counted: " + J([l2, c2n.status, booked(s2), at18(s2), evN(s2)]));
    const s3 = await R(), h3n = { rid: rid(), qty: 3 }; onBook(s3); F.siteCut = 2; const l3 = await his(s3, "handed", h3n); F.siteCut = 0; const k3 = yes21(s3, "move"), out3 = at18(s3)[0], g3 = await his(s3, "handed", h3n);
    ok(l3.status === 503 && J(k3) === J(["waiting"]) && out3 === 3 && g3.status === 200 && J([at18(s3)[0], evN(s3)]) === "[3,1]" && J(yes21(s3, "move")) === J(["waiting"]),
      "T21 his hand-over whose answer was lost keeps his yes, and sent again it is recorded once: " + J([l3, k3, out3, g3, at18(s3), evN(s3), yes21(s3, "move")]));
    const s4 = await R(); onBook(s4); F.siteDead = 9; const l4 = await his(s4, "cash", { rid: rid(), amount: 100 }); await pass(); const wait21 = [booked(s4), yes21(s4, "cash")]; F.siteDead = 0; ob.book.run("desk", { u: who18[s4], id: s4, body: { status: "cancelled" } }); await pass(); await pass();
    const s5 = await R(); onBook(s5); F.siteDead = 2; const l5 = await his(s5, "cash", { rid: rid(), amount: 100 }); F.siteDead = 0; await pass(); await pass();
    ok(l4.status === 503 && J(wait21) === J([0, ["waiting"]]) && J([booked(s4), at18(s4)[1], yes21(s4, "cash")]) === J([0, 0, ["void"]]) && l5.status === 503 && J([booked(s5), at18(s5)[1], evN(s5)]) === "[100,100,1]",
      "T21 his cash the order book never took is not booked before it lands: it waits while there is no answer, is let go on a cancelled order, and else lands and is booked once with no tap of his: "
        + J([l4.status, wait21, booked(s4), at18(s4), yes21(s4, "cash"), l5.status, booked(s5), at18(s5), evN(s5)]));
    const s6 = await R(), h6n = { rid: rid(), qty: 3 }; onBook(s6); F.siteCut = 2; await his(s6, "handed", h6n); F.siteCut = 0; await his(s6, "handed", { rid: rid(), qty: 1 }); const g6 = await his(s6, "handed", h6n), at6 = at18(s6)[0], g6b = await his(s6, "handed", { rid: rid(), qty: 3 });
    ok(g6.status === 409 && g6.body.fresh === true && /recorded once already/.test(g6.body.error || "") && at6 === 1 && g6b.status === 200 && at18(s6)[0] === 3,
      "T21 a hand-over sent again after another moved the order is said as recorded already, moves nothing and lets its request id go, so his next tap moves it: " + J([g6, at6, g6b.status, at18(s6)]));
    const s8 = await R(), h8n = { rid: rid(), qty: 1, from: 0 }; F.siteCut = 2; const l8 = await tap(p18(s8, "handed"), h8n); F.siteCut = 0; await tap(p18(s8, "handed"), { rid: rid(), qty: 2, from: 1 }, Cb); const g8 = await tap(p18(s8, "handed"), h8n);
    ok(l8.unsure === true && g8.ok === true && at18(s8)[0] === 2, "T21 a staff hand-over in the same place is answered as recorded, as before: it names what it was measured on: " + J([l8, g8, at18(s8)]));
    const s7 = await R(), c7n = { rid: rid(), amount: 100 }; onBook(s7); F.siteCut = 2; await his(s7, "cash", c7n); F.siteCut = 0; db.prepare("UPDATE preapproval SET status='void', entry_at='rejected-fixture' WHERE order_id=? AND stage='cash'").run(s7); const g7 = await his(s7, "cash", c7n);
    const o7 = await his(s7, "cash", { rid: rid(), amount: 900000 }), h7n = { rid: rid(), qty: 1 }; F.siteCut = 2; const u7 = await his(s7, "handed", h7n); F.siteCut = 0;
    ok(g7.status === 409 && g7.body.code === "split" && J([at18(s7)[1], evN(s7)]) === "[100,2]" && u7.status === 503 && u7.body.code === undefined && o7.body.code === undefined,
      "T21 cash whose yes the Desk let go once it was queued is never sent again and says so by its code, the one word that crosses for cash: " + J([g7, at18(s7), evN(s7), o7, u7]));
    }
    /* T22: what he saw owed goes with his cash, and a close goes again only at the figures it was worked out at */
    {
    const his = (id, a, b) => maker("/all/maker/orders/" + id + "/" + a, b), yes22 = (id, stage) => db.prepare("SELECT status FROM preapproval WHERE order_id=? AND stage=?").all(id, stage).map((x) => x.status);
    const cash = (amount, due) => ({ rid: rid(), amount, due }), gone = (r) => r.status === 409 && r.body.code === "moved" && /what they owe moved/.test(r.body.error || "");
    const lost = async (id, b, a = "cash") => { F.siteDead = 2; const r = await his(id, a, b); F.siteDead = 0; return r.status; };
    /* the same cash from another phone while the first is not confirmed: the pass, then Retry; and Retry before any pass */
    const m1 = await R(); onBook(m1); const b1 = cash(100, 300), a1 = await lost(m1, b1), o1 = await his(m1, "cash", cash(100, 300)); await pass(); await pass(); const r1b = await his(m1, "cash", b1); await pass();
    const m2 = await R(); onBook(m2); const b2 = cash(100, 300), a2 = await lost(m2, b2), o2 = await his(m2, "cash", cash(100, 300)), r2b = await his(m2, "cash", b2); await pass(); await pass();
    ok(J([a1, o1.status, a2, o2.status]) === J([503, 200, 503, 200]) && gone(r1b) && gone(r2b) && J([booked(m1), at18(m1)[1], evN(m1), booked(m2), at18(m2)[1], evN(m2)]) === "[100,100,1,100,100,1]",
      "T22 the same cash recorded from a second phone while the first is not confirmed is counted once, on the Counter and on the book, and the first one's Retry says what they owe moved: " + J([a1, o1, r1b, a2, r2b, booked(m1), at18(m1), evN(m1), booked(m2), at18(m2), evN(m2), yes22(m1, "cash"), yes22(m2, "cash")]));
    const m3 = await R(); onBook(m3); const b3 = cash(300, 300), a3 = await lost(m3, b3); await tap(p18(m3, "cash"), { rid: rid(), amount: 100, owed: 300 }); await pass(); await pass(); const r3b = await his(m3, "cash", b3);
    const m4 = await R(); onBook(m4); const b4 = cash(300, 300), a4 = await lost(m4, b4); await his(m4, "cash", cash(300, 300)); await pass(); const r4b = await his(m4, "cash", b4); await pass();
    ok(a3 === 503 && gone(r3b) && a4 === 503 && gone(r4b) && J([booked(m3), at18(m3)[1], booked(m4), at18(m4)[1], evN(m4)]) === "[100,100,300,300,1]",
      "T22 cash a staff account took meanwhile, and an order paid in full meanwhile, let the unconfirmed one go in the same words: " + J([r3b, r4b, booked(m3), at18(m3), booked(m4), at18(m4), evN(m4)]));
    /* another cash lands between the Desk's read and the order book */
    const m5 = await R(); onBook(m5); F.onStep = () => ob.book.run("desk", { u: who18[m5], id: m5, body: { cash: { amount: 100 } } }); const r5b = await his(m5, "cash", cash(100, 300)); F.onStep = null;
    const mA = await R(); onBook(mA); const bA = cash(100, 300), aA = await lost(mA, bA); ob.book.run("desk", { u: who18[mA], id: mA, body: { cash: { amount: 100 } } }); const rA = await his(mA, "cash", bA);
    ok(gone(r5b) && at18(m5)[1] === 100 && J(yes22(m5, "cash")) === J(["void"]) && aA === 503 && gone(rA) && at18(mA)[1] === 100 && J(yes22(mA, "cash")) === J(["void"]),
      "T22 cash another's cash comes before in the order book, on its first send or its Retry, is refused by the same code and its yes let go: " + J([r5b, at18(m5), yes22(m5, "cash"), rA, at18(mA), yes22(mA, "cash")]));
    /* what is unmoved lands as before: a lost answer once, more than is owed as a refund, and a body from before this version */
    const m6 = await R(); onBook(m6); const b6 = cash(350, 300); F.siteCut = 2; const a6 = await his(m6, "cash", b6); F.siteCut = 0; const r6b = await his(m6, "cash", b6); await pass(); await pass();
    const m7 = await R(); onBook(m7); const a7 = await lost(m7, cash(100, 300)); await pass(); const n7 = await his(m7, "cash", { rid: rid(), amount: 50 }), x7 = await his(m7, "cash", { rid: rid(), amount: 50, due: "300" });
    ok(a6.status === 503 && r6b.status === 200 && J([booked(m6), at18(m6)[1], evN(m6)]) === "[350,350,1]" && a7 === 503 && n7.status === 200 && at18(m7)[1] === 150 && evN(m7) === 2 && x7.status === 400,
      "T22 cash on an order nothing moved lands once as before, its answer lost, more than is owed, by the pass alone or naming no figure; a figure that is no number is refused: " + J([a6.status, r6b, booked(m6), at18(m6), evN(m6), n7.status, at18(m7), evN(m7), x7]));
    /* landed, its answer lost, and the Counter's door says no to the second ask: not the order book's word, so his yes stands and is booked */
    const mC = await R(); onBook(mC); const bC = cash(100, 300); F.siteCut = 1; F.onStep = () => { F.onStep = () => { F.siteSays = 403; }; }; const aC = await his(mC, "cash", bC); F.siteCut = 0; F.siteSays = 0; F.onStep = null; const kC = yes22(mC, "cash"), rC = await his(mC, "cash", bC); await pass(); await pass();
    ok(aC.status === 503 && J(kC) === J(["waiting"]) && rC.status === 200 && J([booked(mC), at18(mC)[1], evN(mC)]) === "[100,100,1]",
      "T22 cash that landed, its answer lost and its second ask turned away at the door, is not confirmed rather than refused, and is recorded once and booked: " + J([aC, kC, rC, booked(mC), at18(mC), evN(mC)]));
    /* the order done meanwhile, its yes still waiting: the first Retry says it */
    const mD = await R(); onBook(mD); const bD = cash(300, 300), aD = await lost(mD, bD); ob.book.run("desk", { u: who18[mD], id: mD, body: { handover: { units: 3, mode: ob.book.order(who18[mD], mD).mode }, cash: { amount: 300 } } }); const rD = await his(mD, "cash", bD);
    /* the pass told no in the same moment lets the yes go under the Retry: refused as moved, never as the two disagreeing */
    const mF = await R(); onBook(mF); const bF = cash(100, 300), aF = await lost(mF, bF); ob.book.run("desk", { u: who18[mF], id: mF, body: { cash: { amount: 100 } } }); F.onStep = () => db.prepare("UPDATE preapproval SET status='void' WHERE order_id=? AND stage='cash'").run(mF); const rF = await his(mF, "cash", bF); F.onStep = null;
    ok(aF === 503 && gone(rF) && at18(mF)[1] === 100, "T22 a yes the pass let go while its Retry was on its way is refused as moved, never as the Desk and the Counter disagreeing: " + J([aF, rF, at18(mF)]));
    ok(aD === 503 && ob.book.order(who18[mD], mD).status === "done" && gone(rD) && at18(mD)[1] === 300, "T22 cash whose order was completed meanwhile lets its hold go on the first Retry: " + J([aD, ob.book.order(who18[mD], mD).status, rD, at18(mD)]));
    /* a close that never landed, its order's total changed since; one that landed, or nothing changed, goes as it was */
    const total = (id, t) => ob.book.run("desk", { u: who18[id], id, body: { restate: { qty: 3, total: t, delivery: 0 } } }), shut = () => ({ rid: rid(), qty: 2, close: true }), cl = (id) => { const o = ob.book.order(who18[id], id); return [!!o.closed, o.total]; };
    const m8 = await R(); onBook(m8); const b8 = shut(), a8 = await lost(m8, b8, "handed"), t8 = total(m8, 450), r8b = await his(m8, "handed", b8), mid8 = cl(m8), yes8 = yes22(m8, "move"), n8 = await his(m8, "handed", shut());
    const m9 = await R(); onBook(m9); const b9 = shut(); const a9 = await lost(m9, b9, "handed"), r9b = await his(m9, "handed", b9), r9c = await his(m9, "handed", b9);
    const mB = await R(); onBook(mB); const bB = shut(); F.siteCut = 2; await his(mB, "handed", bB); F.siteCut = 0; ob.book.run("desk", { u: who18[mB], id: mB, body: { restate: { qty: 2, total: 250, delivery: 0 } } }); const rB = await his(mB, "handed", bB);
    const mE = await R(); onBook(mE); const bE = shut(), aE = await lost(mE, bE, "handed"); await his(mE, "handed", { rid: rid(), qty: 2.5, close: true }); ob.book.run("desk", { u: who18[mE], id: mE, body: { restate: { qty: 2.5, total: 300, delivery: 0 } } }); const rE = await his(mE, "handed", bE);
    ok(a8 === 503 && r8b.status === 409 && r8b.body.fresh === true && /figures changed/.test(r8b.body.error || "") && J(yes8) === J(["void"]) && J(mid8) === J([false, 450]) && n8.status === 200 && J(cl(m8)) === J([true, 300]) && a9 === 503 && r9b.status === 200 && r9c.status === 200 && J(cl(m9)) === J([true, 200]) && evN(m9) === 1 && rB.status === 200 && J(cl(mB)) === J([true, 250]) && aE === 503 && rE.body.fresh === true && J([ob.book.order(who18[mE], mE).qty, cl(mE)[1]]) === "[2.5,300]",
      "T22 a close sent again after the order's total changed is refused and lets its request id go, so his next tap closes at the figures as they are; one nothing changed under closes once, and one that had closed before a change is told so: " + J([rB, cl(mB), rE, cl(mE), yes8, a8, t8 && t8.ok, r8b, mid8, n8, cl(m8), a9, r9b.status, r9c.status, cl(m9), evN(m9)]));
    }

    /* ---------------- D ---------------- */
    const { JSDOM, VirtualConsole } = await import("jsdom");
    const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
    await say(U, "<img src=x onerror=alert(1)> hello"); const c1b = await ready(U, { qty: 1, total: 100 });
    let went = 0, sendBack = null, mid = null, posts = [], lose = 0;   /* lose: that many answers to a tap never reach the page */
    const openPage = (dev = new Map()) => {   /* dev: the device's store, one for every tab of it */
      let work; const vc = new VirtualConsole(); vc.on("jsdomError", (e) => { if (/navigation/i.test(e.message)) went++; });
     const dom = new JSDOM(S.staffPage("fixture-nonce", CODE), { url: "https://site.test/staff", runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc, beforeParse(win) {
      Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = function () {}; Object.defineProperty(win, "localStorage", { configurable: true, value: { getItem: (k) => dev.has(k) ? dev.get(k) : null, setItem: (k, v) => { dev.set(k, String(v)); } } });
      win.fetch = async (path, init) => { const m = (init && init.method) || "GET"; if (m === "POST") posts.push([String(path), JSON.parse(init.body)]);
        if (sendBack) return sendBack(String(path), m);
        const r = await call(senv, String(path), { method: m, cookie: C, ...(m === "POST" ? { body: init.body } : {}) }), j = await r.json(); await settle(); if (m === "POST" && mid) { mid(); mid = null; } if (m === "POST" && lose) { lose--; throw new TypeError("Failed to fetch"); } return { ok: r.ok, status: r.status, json: async () => j }; };
      work = pageWork(win);
    } }); return { dom, work }; };
    const { dom, work } = openPage();
    try {
      const d = dom.window.document, main = d.getElementById("stfMain"), btn = (re) => [...main.querySelectorAll("button")].find((b) => re.test(t(b))), click = async (b) => { if (b) b.click(); await work.quiet(); };
      await work.quiet();
      const heads = [...main.querySelectorAll("h2")].map(t), rows = [...main.querySelectorAll(".amb-row")].length, count = t(d.getElementById("stfN"));
      const tab = async (v) => { d.querySelector('#stfTabs button[value="' + v + '"]').dispatchEvent(new dom.window.CustomEvent("amb:change")); await work.quiet(); };
      await tab("chats"); const listed = [t(main).includes("<img src=x"), main.querySelectorAll("img").length]; await tab("orders");
      await click(btn(/CN4-NA.*100 owed/));
      const cashIn = d.getElementById("stf-cash"); cashIn.value = "40"; cashIn.dispatchEvent(new dom.window.Event("input"));
      await click(btn(/^Cash taken$/)); const askedOnce = [posts.length, !!btn(/^Tap again: 40 cash taken$/)];
      await click(btn(/^Tap again/)); const p1 = posts.slice(), owedNow = ob.book.order(U, c1b).paid, sayNow = t(d.getElementById("stfSay"));
      const bad = d.getElementById("stf-cash"); if (bad) { bad.value = "61"; bad.dispatchEvent(new dom.window.Event("input")); } await click(btn(/^Cash taken$/)); const tooMuch = [posts.length, t(d.getElementById("stfSay"))];
      await click(btn(/^Messages with this customer$/));
      const linesDrawn = [...main.querySelectorAll(".amb-msg__text")].map((e) => e.textContent), imgs = main.querySelectorAll("img").length, box = main.querySelector("textarea");
      box.value = "Hello back"; box.dispatchEvent(new dom.window.Event("input")); await click(main.querySelector(".amb-compose button")); const p2 = posts[posts.length - 1];
      sendBack = async () => { throw new Error("offline"); }; const b2 = main.querySelector("textarea"); b2.value = "One more"; b2.dispatchEvent(new dom.window.Event("input")); await click(main.querySelector(".amb-compose button"));
      await click(main.querySelector(".amb-compose button")); const rids = posts.slice(-2).map((x) => x[1].rid), kept = main.querySelector("textarea").value, unsure = t(d.getElementById("stfSay"));
      sendBack = async () => ({ ok: false, status: 401, json: async () => ({ ok: false, out: true }) }); const w0b = went; await click(main.querySelector(".amb-compose button")); const outNow = went - w0b;
      ok(heads.length >= 1 && rows >= 3 && count === "1" && J(askedOnce) === J([0, true]) && p1.length === 1 && p1[0][0] === "/staff/order/" + c1b + "/cash" && p1[0][1].amount === 40 && p1[0][1].owed === 100 && /^[a-f0-9]{30}$/.test(p1[0][1].rid) && owedNow === 40 && sayNow === ST["st.cashDone"]
        && tooMuch[0] === 1 && /60/.test(tooMuch[1]) && linesDrawn.some((x) => x.includes("<img src=x")) && imgs === 0 && J(listed) === "[true,0]" && p2[0] === "/staff/chat/CN4-NA" && p2[1].message === "Hello back" && rids[0] === rids[1] && kept === "One more" && unsure === ST["st.unsure"] && w0b === 0 && outNow >= 1,
        "T16 the staff page asks once before it records, sends the figures it showed, refuses more than is owed itself, draws a customer's markup as text, keeps a line whose answer was lost and sends it again under the same request, and goes to the sign-in on a 401: "
        + J([heads, rows, count, askedOnce, p1, owedNow, sayNow, tooMuch, linesDrawn, imgs, listed, p2, rids, kept, unsure, w0b, outNow]));
    } finally { dom.window.close(); }

    /* T19 */
    sendBack = null; posts = []; went = 0; const c2b = await ready(U, { qty: 3, total: 330 }), dms = [];
    const pg = async (dev = new Map()) => { const { dom, work } = openPage(dev), d = dom.window.document, main = d.getElementById("stfMain"); dms.push(dom); await work.quiet();
      const btn = (re) => [...main.querySelectorAll("button")].find((b) => re.test(t(b)));
      return { d, main, btn, back: () => main.querySelector(".stf-bar button").click(), text: () => t(main), said: () => t(d.getElementById("stfSay")), click: async (re) => { const b = btn(re); if (b) b.click(); await work.quiet(); return !!b; },
        type: (k, v) => { const i = d.getElementById("stf-" + k); if (i) { i.value = v; i.dispatchEvent(new dom.window.Event("input")); } }, kept: () => Object.fromEntries(dev) }; };
    try {
      const a = await pg(); await a.click(/CN4-NA.*330 owed/); a.type("cash", "2,50"); await a.click(/^Cash taken$/); const comma = [posts.length, a.said()];
      a.type("cash", "50"); await a.click(/^Cash taken$/); lose = 1; await a.click(/^Tap again/); const heldSay = a.said(), only1 = [!!a.btn(/^Send it again$/), !!a.btn(/Cash taken|Handed over/), a.text().includes("50 cash taken")], paidA = ob.book.order(U, c2b).paid, store = a.kept();
      const b = await pg(new Map(Object.entries(store))), listed = !!b.btn(/CN4-NA.*Not confirmed/); await b.click(/CN4-NA.*Not confirmed/); const only2 = [!!b.btn(/^Send it again$/), !!b.btn(/Cash taken|Handed over/)];
      sendBack = async (p, m) => ({ ok: false, status: 503, json: async () => ({ ok: false, error: "maintenance" }) }); await b.click(/^Send it again$/); const shut = [b.said(), !!b.btn(/^Send it again$/)]; sendBack = null;
      await b.click(/^Send it again$/); const doneSay = b.said(), paidB = ob.book.order(U, c2b).paid, after = [!!b.btn(/^Cash taken$/), J(Object.values(b.kept()))], sentAll = posts.map((x) => J(x));
      ok(comma[0] === 0 && /up to 330/.test(comma[1]) && heldSay === ST["st.unsure"] && J(only1) === J([true, false, true]) && paidA === 50 && listed && J(only2) === J([true, false]) && J(shut) === J([ST["st.maint"], true])
        && doneSay === ST["st.heldDone"] && paidB === 50 && after[0] === true && after[1] === J(["{}"]) && sentAll.length === 3 && new Set(sentAll).size === 1 && !J(store).includes(U),
        "T19 a part of the cash whose answer was lost is held on the device and is the one thing its order offers, on a page opened again too and through a maintenance answer, and goes again exactly as it was, landing once: "
        + J([comma, heldSay, only1, paidA, listed, only2, shut, doneSay, paidB, after, sentAll, store]));
      posts = []; const c = await pg(); await c.click(/CN4-NA.*280 owed/); await c.click(/^Handed over and paid/); lose = 1; await c.click(/^Tap again/); const full = ob.book.order(U, c2b), gone19 = [c.said(), c.text().includes(ST["st.done"]), J(Object.values(c.kept()))], twice19 = posts.map((x) => J(x)), filed19 = (await S.staffLog(senv)).acts.find((x) => x.id === c2b && x.a === "handpaid" && x.amount === 280);
      const q = await ready(U, { qty: 1, total: 120 }); await act("order/" + q + "/handed", { rid: rid(), qty: 1, from: 0 }); await quiet(() => O.sayThread(senv, U, { text: "When?", rid: rid() })); await settle();
      const e = await pg(), left0 = !!e.btn(/all handed over.*120 owed/), claimRow = !!e.btn(/CN9-NF.*Sent, not confirmed/); await e.click(/CN9-NF.*Sent, not confirmed/); const claimIn = e.text();
      ok(full.status === "done" && J(gone19) === J([ST["st.heldDone"], true, J(["{}"])]) && twice19.length === 2 && new Set(twice19).size === 1 && !!filed19 && left0 && claimRow && claimIn.includes("Sent, not confirmed") && !/Owed ?Paid/.test(claimIn) && claimIn.includes(ST["st.claim"]) && !e.btn(/^Cash taken$/),
        "T19 an order that completed under a lost answer sends what was held again itself, once, so his reading has it, and lets it go; the list says all handed over where no unit is left, and a payment a customer says they sent reads as not confirmed, never as paid: " + J([full.status, gone19, twice19.length, filed19, left0, claimRow, claimIn]));
      /* two tabs of one device, each open before the other's act */
      const X = CUST["CN14-NL"], Y = CUST["CN15-NM"], x1 = await ready(X, { qty: 2, total: 210 }), y1 = await ready(Y, { qty: 2, total: 230 }), dev = new Map(), t1 = await pg(dev), t2 = await pg(dev); posts = [];
      await t2.click(/CN14-NL.*210 owed/); await t1.click(/CN14-NL.*210 owed/); t1.type("cash", "100"); await t1.click(/^Cash taken$/); lose = 1; await t1.click(/^Tap again/);
      t2.type("cash", "100"); await t2.click(/^Cash taken$/); await t2.click(/^Tap again/); const second = [posts.length, t2.said(), !!t2.btn(/^Send it again$/), ob.book.order(X, x1).paid];
      t2.back(); await t2.click(/CN15-NM.*230 owed/); await t2.click(/^Cash taken$/); await t2.click(/^Tap again/); const still = JSON.parse(Object.values(t1.kept())[0]); 
      ok(J(second) === J([1, ST["st.unsure"], true, 100]) && ob.book.order(Y, y1).paid === 230 && J(Object.keys(still)) === J([x1]) && still[x1].body.amount === 100,
        "T19 two tabs of one device hold one act on an order between them: the second offers the first's, sends none of its own, and an act on another order leaves it held: " + J([second, ob.book.order(Y, y1).paid, still]));
      /* the first tab holds another act while the second's answer is on its way: letting go of one keeps the other */
      const key19 = [...dev.keys()][0]; mid = () => dev.set(key19, J({ ...JSON.parse(dev.get(key19)), "another-order": { rid: rid(), path: "/x", body: {}, ask: "x" } }));
      t2.back(); await t2.click(/CN14-NL.*2 units/); await t2.click(/^Send it again$/); const left19 = Object.keys(JSON.parse(dev.get(key19)));
      ok(ob.book.order(X, x1).paid === 100 && J(left19) === J(["another-order"]), "T19 an act answered in one tab leaves what another tab held meanwhile: " + J([ob.book.order(X, x1).paid, left19]));
      ok(!fails.length, "T19 every order these checks tap on was agreed first, so none of them passes on an order nobody could act on: " + J(fails));
    } finally { dms.forEach((x) => x.window.close()); }
  } finally { globalThis.fetch = originalFetch; db.close(); }

  /* T17 */
  {
    const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : ""), at = new Date().toISOString();
    const shop = async (codes, answer) => {
      let reads = 0;
      const p = await richOwnerPage({ pageWork, landing: (u, nn, o) => landingPage(u, nn, { ...o, accounts: o.accounts.concat(codes.map((code, i) => ({ code, username: "adm" + i + "-aaaa" }))) }),
        extra: (route) => { if (route === "/all/maker/staff") { reads++; return answer; } } });
      return { p, reads: () => reads };
    };
    const reading = { ok: true, acts: [{ at, by: CODE, c: "CN4-NA", a: "cash", id: "x", amount: 40 }, { at, by: CODE, c: "CN5-NB", a: "handpaid", id: "y", qty: 3, amount: 300 }, { at, by: CODE, c: "CN5-NB", a: "say" }], cash: { [CODE]: 340 } };
    const one = await shop([OWN, CODE], reading), two = await shop([OWN], reading), nil = await shop([OWN, CODE], { ok: true, acts: [], cash: {} });
    const seen = [];
    for (const x of [one, two, nil]) {
      const { p } = x, d = p.d, nav = d.querySelector('[data-act="nav.shop"]');
      await p.work.quiet(); await p.click(nav); await p.work.quiet();
      const g = d.querySelector("#makerStaff");
      seen.push([x.reads(), !!g && !g.hidden && !!g.childElementCount, t(g)]); p.w.close();
    }
    ok(seen[0][0] === 1 && seen[0][1] && seen[0][2].includes(CODE) && /340/.test(seen[0][2]) && seen[0][2].includes("CN4-NA") && seen[0][2].includes("CN5-NB") && seen[1][0] === 0 && !seen[1][1] && seen[2][0] === 1 && !seen[2][1],
      "T17 Shop names each staff account's cash today and its last acts, asks nothing where he is the only admin code, and stays away while staff have done nothing: " + J(seen));
  }
}
