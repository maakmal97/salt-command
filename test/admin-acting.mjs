/* test/admin-acting.mjs: THE CODE THAT ACTED, FILED IN PLACE OF "Counter Admin" (idea 6a of the plan for AA10-KUL).
 * Salt Admin's calls that write name the admin code that made them (stmt/admins.js actingCode); the Desk files that code wherever it filed the words
 * "Counter Admin" (src/acting.js), and names it on to the site, whose order book files it on the event alone. Their page is never handed it.
 * Each check is red under its own mutation (test/admin-acting.mutations.json). Every code, username and word is invented.
 *  A. the pieces
 *   G1  actingCode: with the door off, the roster's admin code whose record is tier 1 (staff and a customer code passed over); with it on, the door's
 *       account's code; none answering is null. codeOf takes an admin code alone, trimmed
 *   G2  the Desk reads the code a call names, else "Counter Admin"; it names a code on to the site and nothing else; his own yes's words follow its code
 *  B. the Counter's /all road (the real Counter Worker, Access checked)
 *   G3  with the door off, a call that writes names the owner's code to the Desk beside the key, and a read names none; with the door on, the door's code
 *  C. the Desk's road (the real Counter bridge and Desk Worker on an in-memory D1, test/maker-trades.mjs world)
 *   G4  Approve and Reject file the code as decided_by; with none named, or a customer code forged on the header, "Counter Admin"
 *   G5  Approve all files the code on each card
 *   G6  his own yes is filed under the code, and its spend books "preapproved by" the code; with none, "preapproved by Counter Admin"
 *  D. both Workers and the order book
 *   G7  his line from Salt Admin is filed with the code on its event, and his reply on an order too; with none named, no code
 *   G8  the code is on no document of the order book, and their page's thread and order hold no trace of it
 *   G9  a code the site is handed that is no admin code ("Counter Admin", a customer code) is filed as none
 *   G10 a retry of his line under the same request id, named by another code, is answered again: no second line, the first code kept
 *   G11 his Received on a claim of theirs files the code on his yes (one a row) and its rows are booked preapproved by it, and the claim's event carries it, no
 *       document; a Received naming none files Counter Admin and no code
 *   G13 his reply sent again under another code adds nothing and keeps the first code; his offer and its Withdraw, his Accept, and Not found on a
 *       claim and on an order each carry the code on his yes (where the road files one) and on the event
 *   G14 the Desk's own phone routes (Received on a claim, an offer) keep their tap's words; a word that reads as an admin code is filed as "phone"
 *       and names nobody to the site
 *  E. the book alone
 *   G12 a move it writes as several events (Hand over and paid) files the code on each, never on the order
 *  Elsewhere: hand-paid's H10 drives Hand over and paid's yes through the Desk's route under a code, and H11 its step sent again after a dropped
 *  connection, which goes under the code of the tap whose yes holds it. The Accept's own step to the site is sent by the Desk's afterApproval with no
 *  code (the yes carries it), so its "status" event names none */
import { webcrypto } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import counter from "../stmt/worker.js";
import { Store } from "./maker-order-controls.mjs";
import { orderBook } from "./orderbook-harness.mjs";
import { world } from "./maker-trades.mjs";
import { handleMaker } from "../stmt/maker.js";
import { actingCode, codeOf, ADMIN_TIERS } from "../stmt/admins.js";
import { idOf } from "../stmt/signin.js";
import { makerBy, byHead, ADMIN_BY } from "../src/acting.js";
import { ownBy, OWN_BY } from "../src/own-yes.js";
import { signIns } from "./signins-harness.mjs";

const J = JSON.stringify;
const OWNER_EMAIL = (readFileSync(new URL("../stmt/maker.js", import.meta.url), "utf8").match(/const OWNER_EMAIL = "([^"]+)"/) || [])[1];
const OWNER_ID = { email: OWNER_EMAIL };
const CODE = "AX9-ZZZ", STAFF_CODE = "AY3-QQ", OTHER = "AZ2-KL";
const tick = () => new Promise((r) => setTimeout(r, 0));
const quiet = async (f) => { const l = console.log; console.log = () => {}; try { return await f(); } finally { console.log = l; } };
let n = 0;
const rid = () => ("actingTap" + (++n) + "0".repeat(24)).slice(0, 24);

export async function run({ ok, skip }) {
  /* ---------------- A. the pieces ---------------- */
  {
    const roster = [{ code: STAFF_CODE, username: "stfa-aaaa" }, { code: "CX9-ZZZ", username: "cusa-aaaa" }, { code: CODE, username: "awna-aaaa" }, { username: "nocd-aaaa" }];
    const tiers = { "stfa-aaaa": ADMIN_TIERS.staff, "cusa-aaaa": ADMIN_TIERS.owner, "awna-aaaa": ADMIN_TIERS.owner };
    const tierOf = async (u) => tiers[u] || 0;
    const off = await actingCode(roster, null, tierOf), onOwner = await actingCode(roster, { u: "awna-aaaa" }, tierOf), onStaff = await actingCode(roster, { u: "stfa-aaaa" }, tierOf);
    const onNone = await actingCode(roster, { u: "gone-aaaa" }, tierOf), noOwner = await actingCode(roster.slice(0, 2), null, tierOf), noRoster = await actingCode(null, null, tierOf);
    const codes = [" " + CODE + " ", CODE, "Counter Admin", "CX9-ZZZ", "", null, undefined, CODE + "; x", "aX9-ZZZ"].map(codeOf);
    ok(off === CODE && onOwner === CODE && onStaff === STAFF_CODE && onNone === null && noOwner === null && noRoster === null
      && J(codes) === J([CODE, CODE, null, null, null, null, null, null, null]),
      "G1 with the door off the code acting is the roster's admin code whose record is tier 1, staff and a customer code passed over; with it on, the door's account's; none is null; codeOf takes an admin code alone: "
      + J([off, onOwner, onStaff, onNone, noOwner, noRoster, codes]));
  }
  {
    const req = (v) => new Request("https://desk/x", { headers: v === undefined ? {} : { "X-Counter-Maker-By": v } });
    const read = [CODE, "CX9-ZZZ", "Counter Admin", undefined].map((v) => makerBy(req(v)));
    const heads = [CODE, ADMIN_BY, "phone", "preapproved by " + CODE, null].map((v) => J(byHead(v)));
    ok(J(read) === J([CODE, ADMIN_BY, ADMIN_BY, ADMIN_BY]) && ADMIN_BY === "Counter Admin"
      && J(heads) === J([J({ "X-Desk-Admin": CODE }), "{}", "{}", "{}", "{}"])
      && ownBy(CODE) === "preapproved by " + CODE && ownBy(null) === OWN_BY && ownBy("Counter Admin") === OWN_BY && ownBy("CX9-ZZZ") === OWN_BY,
      "G2 the Desk reads the code a call names, else Counter Admin; it names an admin code on to the site and nothing else; his own yes's words follow its code: " + J([read, heads, ownBy(CODE), ownBy(null)]));
  }

  /* ---------------- B. the Counter's /all road ---------------- */
  {
    const store = new Store(), team = "acting-fixture", audience = "acting-audience", kid = "acting-key";
    const signing = await webcrypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
    const publicKey = await webcrypto.subtle.exportKey("jwk", signing.publicKey);
    const seen = [];
    const DESK_MAKER = { fetch: async (req) => { seen.push({ path: new URL(req.url).pathname, method: req.method, by: req.headers.get("X-Counter-Maker-By") });
      return new Response(J({ ok: true, drafts: [], orders: [], refused: [] }), { headers: { "content-type": "application/json" } }); } };
    const envOff = { ORDERBOOK: orderBook({}).ns, STMT: store, SIGNINS: signIns(store), ACCESS_TEAM: team, ACCESS_AUD: audience, STMT_MASTER: "acting-master", ADMIN_DOOR: "",
      COUNTER_MAKER_KEY: "acting-fixture-key-0123456789abcdef", DESK_MAKER };
    const envOn = Object.assign({}, envOff, { ADMIN_DOOR: "1" });
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      if (String(url) === "https://" + team + ".cloudflareaccess.com/cdn-cgi/access/certs") return Response.json({ keys: [{ ...publicKey, kid }] });
      throw new Error("Unexpected acting fixture request: " + url);
    };
    try {
      const header = Buffer.from(J({ alg: "RS256", kid })).toString("base64url");
      const claims = Buffer.from(J({ iss: "https://" + team + ".cloudflareaccess.com", aud: [audience], email: OWNER_EMAIL, exp: Math.floor(Date.now() / 1000) + 600 })).toString("base64url");
      const jwt = header + "." + claims + "." + Buffer.from(await webcrypto.subtle.sign("RSASSA-PKCS1-v1_5", signing.privateKey, new TextEncoder().encode(header + "." + claims))).toString("base64url");
      const call = (env, path, { method = "GET", cookie, body } = {}) => counter.fetch(new Request("https://counter.fixture.test" + path, {
        method, redirect: "manual", headers: { "content-type": "application/json", "cf-access-jwt-assertion": jwt, ...(cookie ? { cookie: "salt_adm=" + cookie } : {}) },
        ...(body === undefined ? {} : { body: J(body) }) }), env, { waitUntil() {} });
      await store.put("roster", J([{ code: STAFF_CODE, username: "stfa-aaaa" }, { code: CODE, username: "awna-aaaa" }, { code: "CQ1-ABC", username: "cqaa-aaaa" }]));
      await store.put("u:awna-aaaa", J({ u: "awna-aaaa", admin: 1 }));
      await store.put("u:stfa-aaaa", J({ u: "stfa-aaaa", admin: 2 }));
      await store.put("u:cqaa-aaaa", J({ u: "cqaa-aaaa" }));
      const draftAt = "2026-12-21T01:00:00.000Z";
      const s0 = seen.length;
      const wrote = await call(envOff, "/all/maker/drafts/" + encodeURIComponent(draftAt) + "/approve", { method: "POST", body: {} });
      const readIt = await call(envOff, "/all/maker/drafts");
      const off = seen.slice(s0);
      const key = "K".repeat(32);
      await store.put("adm:" + (await idOf(key)), J({ u: "awna-aaaa", tier: 1, at: new Date().toISOString() }));
      await store.put("admk:" + (await idOf(key)), "1");
      const s1 = seen.length;
      const wroteOn = await call(envOn, "/all/maker/drafts/" + encodeURIComponent(draftAt) + "/reject", { method: "POST", body: {}, cookie: key });
      const on = seen.slice(s1);
      ok(wrote.status === 200 && readIt.status === 200 && off.length === 2 && off[0].method === "POST" && off[0].by === CODE && off[1].method === "GET" && off[1].by === null
        && wroteOn.status === 200 && on.length === 1 && on[0].by === CODE,
        "G3 with the door off a Salt Admin call that writes names the owner's code to the Desk and a read names none; with the door on, the door's account's code: " + J([wrote.status, readIt.status, off, wroteOn.status, on]));
    } finally { globalThis.fetch = originalFetch; }
  }

  /* ---------------- C. the Desk's road ---------------- */
  {
    const deskW = (await import("../src/worker.js")).default;
    const wd = world();
    try {
      const counterEnv = { COUNTER_MAKER_KEY: wd.desk.COUNTER_MAKER_KEY, DESK_MAKER: { fetch: (r) => deskW.fetch(r, wd.desk, { waitUntil() {} }) } };
      const maker = async (p, body, by) => { const r = await handleMaker(new Request("https://counter.test" + p, { method: "POST", body: J(body) }), counterEnv, p, OWNER_ID, by ? { by } : {});
        return { status: r.status, body: await r.json() }; };
      let t = 0;
      const out = (kg) => ({ at: new Date(Date.UTC(2026, 11, 20, 1, 0, 0) + 1000 * ++t).toISOString(), product: "salt", date: new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10), kg, note: null });
      const loss = async (kg) => { const r = await maker("/all/maker/inputs/nonrev", out(kg)); return r.status === 200 ? r.body.draft : null; };
      const row = (id) => wd.sqlite.prepare("SELECT status, decided_by FROM draft WHERE id=?").get(id) || {};
      const [d1, d2, d3, d4] = [await loss(0.5), await loss(0.75), await loss(1), await loss(1.25)];
      const a1 = await maker("/all/maker/drafts/" + encodeURIComponent(d1) + "/approve", {}, CODE);
      const a2 = await maker("/all/maker/drafts/" + encodeURIComponent(d2) + "/reject", {}, CODE);
      const a3 = await maker("/all/maker/drafts/" + encodeURIComponent(d3) + "/reject", {});
      const forged = await deskW.fetch(new Request("https://desk/_internal/maker/drafts/" + encodeURIComponent(d4) + "/reject", { method: "POST",
        headers: { "X-Counter-Maker-Key": wd.desk.COUNTER_MAKER_KEY, "X-Counter-Maker-By": "CX9-ZZZ", "content-type": "application/json" }, body: "{}" }), wd.desk, { waitUntil() {} });
      ok(!!d1 && !!d4 && a1.status === 200 && a2.status === 200 && a3.status === 200 && forged.status === 200
        && row(d1).status === "approved" && row(d1).decided_by === CODE && row(d2).status === "rejected" && row(d2).decided_by === CODE
        && row(d3).decided_by === "Counter Admin" && row(d4).decided_by === "Counter Admin",
        "G4 Approve and Reject from Salt Admin file the code that acted as decided_by; none named, or a customer code forged on the header, files Counter Admin: "
        + J([a1.status, a2.status, a3.status, forged.status, row(d1), row(d2), row(d3), row(d4)]));
      const [m1, m2] = [await loss(1.5), await loss(1.75)];
      const many = await maker("/all/maker/drafts/decide-many", { approve: [m1], reject: [m2] }, OTHER);
      ok(many.status === 200 && row(m1).status === "approved" && row(m1).decided_by === OTHER && row(m2).status === "rejected" && row(m2).decided_by === OTHER,
        "G5 Approve all files the code that acted on each card it decides: " + J([many.status, many.body.decided, row(m1), row(m2)]));
      /* G6: his own yes */
      wd.sqlite.exec("UPDATE own_yes_mode SET mode='on' WHERE one=1");
      const own = async (kg, by) => {
        const body = out(kg), read = await maker("/all/maker/inputs/nonrev/reading", body, by);
        const sent = await maker("/all/maker/inputs/nonrev", { ...body, yes: read.body.hash }, by);
        const y = wd.sqlite.prepare("SELECT tapped_by, status FROM own_yes WHERE id=?").get(body.at) || {};
        return { sent: sent.status, state: sent.body.status, yes: y, row: row(body.at) };
      };
      const withCode = await own(2, CODE), without = await own(2.25);
      ok(withCode.sent === 200 && withCode.state === "approved" && withCode.yes.tapped_by === CODE && withCode.yes.status === "applied" && withCode.row.decided_by === "preapproved by " + CODE
        && without.sent === 200 && without.state === "approved" && without.yes.tapped_by === "Counter Admin" && without.row.decided_by === "preapproved by Counter Admin",
        "G6 his own yes is filed under the code his Send was made with and its spend books preapproved by that code; with none, preapproved by Counter Admin: " + J([withCode, without]));
    } finally { wd.sqlite.close(); }
  }

  /* ---------------- D. both Workers and the order book ---------------- */
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import("node:sqlite")); } catch (e) { /* older runtime */ }
  if (!DatabaseSync) { if (skip) skip("node:sqlite is unavailable here, so the order book was not driven"); return; }
  {
    const O = await import("../stmt/orders.js");
    const deskW = (await import("../src/worker.js")).default, stmtW = counter;
    const REPO = join(import.meta.dirname, "..");
    const db = new DatabaseSync(":memory:");
    for (const f of readdirSync(join(REPO, "migrations")).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(join(REPO, "migrations", f), "utf8"));
    const D1 = { prepare(sql) { const st = db.prepare(sql);
      const mk = (a) => ({ run() { const r = st.run(...a); return { meta: { changes: Number(r.changes || 0) } }; },
        first() { const r = st.get(...a); return r === undefined ? null : r; }, all() { return { results: st.all(...a) }; } });
      const self = mk([]); self.bind = (...a) => mk(a); return self; },
      batch(list) { db.exec("BEGIN IMMEDIATE"); try { const o = list.map((s) => s.run()); db.exec("COMMIT"); return o; } catch (e) { db.exec("ROLLBACK"); throw e; } } };
    const CODES = ["CN4-NA", "CN5-NB"], US = ["naac-cdef", "nbac-cdef"];
    const PRICING = { v: "v900", takenAt: "2026-10-01T00:00:00.000Z", tierNames: ["Ambassador", "Titanium", "Platinum", "Gold", "Silver"], profileRule: { smallUpTo: 1, bigFrom: 3 },
      byProduct: { salt: { stockCost: 56, floors: { "1": { floor: 80 }, "2": { floor: 150 }, "3": { floor: 215 } }, inputs: null, sizes: [1, 2, 3] } } };
    const setState = (k, doc) => db.prepare("INSERT OR REPLACE INTO state (key,doc) VALUES (?,?)").run(k, J(doc));
    setState("roster", CODES); setState("PRICING", PRICING); setState("OPEN", { byKey: {}, position: {} });
    db.prepare("INSERT INTO snapshot (one,v,stamped) VALUES (1,'v900',NULL)").run();
    const skv = new Store(), dkv = new Store();
    await dkv.put("stmt-users", J(Object.fromEntries(US.map((u, i) => [u, CODES[i]]))));
    const assets = { fetch: async () => new Response(J({ id: "rev-fixture" }), { headers: { "content-type": "application/json" } }) };
    const deskJobs = [], dctx = { waitUntil(p) { deskJobs.push(Promise.resolve(p).catch(() => {})); } };
    const KEY = "acting-bridge-key-0123456789abcdef";
    let forwarded = 0;
    const senv = { STMT: skv, SIGNINS: signIns(skv), STMT_DESK_KEY: "desk-key", COUNTER_MAKER_KEY: KEY,
      DESK_MAKER: { fetch: async (req) => { if (++forwarded > 400) return new Response("{}", { status: 503 }); return deskW.fetch(req, denv, dctx); } } };
    const ob = orderBook(senv);
    senv.ORDERBOOK = ob.ns;
    const denv = { SALT_QUEUE: dkv, SALT_LEDGER: D1, STMT_DESK_KEY: "desk-key", SALT_WRITE_KEY: "k-fixture", REQUIRE_ACCESS: "0", ASSETS: assets, COUNTER_MAKER_KEY: KEY,
      STMT_SITE: { fetch: async (url, init) => stmtW.fetch(new Request(url, init), senv) } };
    const settle = async () => { for (let i = 0; i < 60; i++) { if (ob.book.rings && ob.book.rings.size) await Promise.all([...ob.book.rings]); if (ob.book.nudging) await ob.book.nudging;
      for (let k = 0; k < 20 && deskJobs.length; k++) await deskJobs.shift(); await tick(); if (!ob.book.nudging && !(ob.book.rings && ob.book.rings.size) && !deskJobs.length) break; } };
    const maker = async (p, body, by) => { const r = await handleMaker(new Request("https://counter.test" + p, { method: "POST", body: J(body) }), senv, p, OWNER_ID, by ? { by } : {});
      const j = await r.json(); await settle(); return { status: r.status, body: j }; };
    const evs = (u) => ob.db.prepare("SELECT eid, oid, kind, body FROM ev WHERE u=? ORDER BY rowid").all(u).map((r) => ({ eid: r.eid, oid: r.oid, kind: r.kind, body: JSON.parse(r.body) }));
    try {
      const order = await quiet(async () => { const o = (await O.placeOrder(senv, US[0], { product: "salt", qty: 2, mode: "collect", place: "", unit: 100, total: 200, week: "", rid: rid() })).order; await settle(); return o; });
      /* G7 */
      const e0 = evs(US[0]).length;
      const lineRid = rid();
      const line = await quiet(() => maker("/all/maker/threads/" + US[0], { message: "Friday is fine", rid: lineRid }, CODE));
      const replyRid = rid();
      const reply = await quiet(() => maker("/all/maker/orders/" + order.id + "/move", { message: "Ready on Friday", rid: replyRid }, CODE));
      const bare = await quiet(() => maker("/all/maker/threads/" + US[0], { message: "See you then", rid: rid() }));
      const fresh = evs(US[0]).slice(e0);
      const lineEv = fresh.find((e) => e.oid !== order.id && e.body.text === "Friday is fine"), replyEv = fresh.find((e) => e.oid === order.id);
      const bareEv = fresh.find((e) => e.body.text === "See you then");
      ok(line.status === 200 && reply.status === 200 && bare.status === 200 && !!lineEv && lineEv.body.admin === CODE && !!replyEv && replyEv.body.admin === CODE
        && !!bareEv && !("admin" in bareEv.body),
        "G7 his line and his reply on an order from Salt Admin are filed with the code that acted on their event, and a line naming none with no code: "
        + J([line.status, reply.status, bare.status, lineEv, replyEv, bareEv]));
      /* G8 */
      const tables = ob.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name <> 'ev'").all().map((r) => r.name);
      const docs = tables.filter((t) => ob.db.prepare("SELECT * FROM \"" + t + "\"").all().some((r) => J(r).includes(CODE)));
      const thread = await O.threadOf(senv, US[0]);
      const orderDoc = ob.db.prepare("SELECT doc FROM ord WHERE u=? AND oid=?").get(US[0], order.id);
      const theirs = J(O.threadView(thread)), theirOrder = J(orderDoc ? O.customerView(JSON.parse(orderDoc.doc)) : null);
      ok(tables.length > 0 && docs.length === 0 && theirs.includes("Friday is fine") && !theirs.includes(CODE) && theirOrder.includes("Ready on Friday") && !theirOrder.includes(CODE),
        "G8 the code is on no document of the order book, and their page's thread and order hold no trace of it: " + J([tables, docs, theirs.length, theirOrder.length]));
      /* G9 */
      const forge = async (v, text) => { const r = await stmtW.fetch(new Request("https://site.test/desk/threads/" + US[0], { method: "POST",
        headers: { "content-type": "application/json", "X-Stmt-Desk": "desk-key", "X-Desk-Admin": v }, body: J({ message: text, rid: rid() }) }), senv); await settle(); return r.status; };
      const f1 = await quiet(() => forge("Counter Admin", "Forged one")), f2 = await quiet(() => forge("CX9-ZZZ", "Forged two"));
      const forged = evs(US[0]).filter((e) => /^Forged/.test(e.body.text || ""));
      ok(f1 === 200 && f2 === 200 && forged.length === 2 && forged.every((e) => !("admin" in e.body)),
        "G9 a code the site is handed that is no admin code, Counter Admin or a customer code, is filed as none: " + J([f1, f2, forged]));
      /* G10 */
      const e1 = evs(US[0]).length;
      const again = await quiet(() => maker("/all/maker/threads/" + US[0], { message: "Friday is fine", rid: lineRid }, OTHER));
      const after = evs(US[0]), kept = after.find((e) => e.eid === lineEv.eid);
      ok(again.status === 200 && after.length === e1 && !!kept && kept.body.admin === CODE && (await O.threadOf(senv, US[0])).msgs.filter((m) => m.text === "Friday is fine").length === 1,
        "G10 a retry of his line under the same request id, named by another code, is answered again: no second line, the first code kept: " + J([again.status, after.length - e1, kept && kept.body.admin]));
      /* G11: a claim of theirs against the account, Received from Salt Admin (claimReceived's yes, moveClaim, deskClaim and the book's adesk) */
      let seq = 0;
      const putSale = (row) => db.prepare("INSERT INTO entry (collection,seq,hash,doc) VALUES (?,?,?,?)").run("sales", 9000 + seq, "acting-h" + (++seq), J(row));
      putSale({ rid: "s20", customer: CODES[1], date: "2026-09-02", qty: 1, total: 50, cash: 0, deliveredQty: 1, deliveredOn: "2026-09-02" });
      putSale({ rid: "s21", customer: CODES[1], date: "2026-09-10", qty: 1, total: 60, cash: 0, deliveredQty: 1, deliveredOn: "2026-09-10" });
      const claimDrafts = (id) => db.prepare("SELECT status,decided_by,entry FROM draft").all().filter((d) => JSON.parse(d.entry).claimId === id);
      const received = async (amount, r, by) => {
        const c = (await O.claimAccount(senv, US[1], { amount, method: "transfer", account: "wise" })).claim;
        const route = "/all/maker/claims/" + US[1] + "/" + c.id;
        const pv = await maker(route + "/preview", {});
        const yes = await maker(route + "/received", { hash: pv.body.hash, rid: r }, by);
        const pre = db.prepare("SELECT tapped_by FROM preapproval WHERE order_id=?").all(c.id).map((x) => x.tapped_by);
        return { status: yes.status, error: yes.body.error, pre, ds: claimDrafts(c.id).map((d) => [d.status, d.decided_by]), ev: evs(US[1]).filter((e) => e.oid === c.id).map((e) => e.body.admin || null) };
      };
      const named = await quiet(() => received(80, "acting-claim-received-01", CODE)), none = await quiet(() => received(30, "acting-claim-received-02"));
      const claimDocs = ob.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name <> 'ev'").all().map((x) => x.name)
        .filter((t) => ob.db.prepare("SELECT * FROM \"" + t + "\"").all().some((x) => J(x).includes(CODE)));
      ok(named.status === 200 && named.ds.length === 2 && named.ds.every((d) => d[0] === "approved" && d[1] === "preapproved by " + CODE) && J(named.pre) === J([CODE, CODE])
        && named.ev.includes(CODE) && none.status === 200 && none.ds.length === 1 && none.ds[0][1] === OWN_BY && J(none.pre) === J([ADMIN_BY]) && none.ev.every((x) => x === null)
        && claimDocs.length === 0,
        "G11 his Received on a claim from Salt Admin files the code on his yes, books its rows preapproved by it and files it on the claim's event alone; a Received naming none, Counter Admin and no code: "
        + J({ named, none, claimDocs }));
      /* G13: the other roads his taps take, each under the code: a reply sent again under another code, an offer and its Withdraw, an Accept,
         Not found on a claim and on an order */
      const preBy = (id) => db.prepare("SELECT stage, tapped_by FROM preapproval WHERE order_id=? ORDER BY at").all(id).map((x) => [x.stage, x.tapped_by]);
      const evOf = (u, id) => evs(u).filter((e) => e.oid === id).map((e) => [e.kind, e.body.admin || null]);
      const eR = evs(US[0]).length;
      const replyAgain = await quiet(() => maker("/all/maker/orders/" + order.id + "/move", { message: "Ready on Friday", rid: replyRid }, OTHER));
      const afterR = evs(US[0]).length;
      const asked = await quiet(async () => { const o = (await O.placeOrder(senv, US[0], { product: "salt", qty: 2, mode: "collect", place: "", unit: 100, total: 200, week: "", ask: true, propose: 180, rid: rid() })).order; await settle(); return o; });
      const pvO = await quiet(() => maker("/all/maker/orders/" + asked.id + "/preview", { total: 160 }));
      const offer = await quiet(() => maker("/all/maker/orders/" + asked.id + "/offer", { total: 160, delivery: 0, hash: pvO.body.offerHash, rid: rid() }, CODE));
      const withdraw = await quiet(() => maker("/all/maker/orders/" + asked.id + "/withdraw", { rid: rid() }, CODE));
      const pvA = await quiet(() => maker("/all/maker/orders/" + order.id + "/preview", {}));
      const accept = await quiet(() => maker("/all/maker/orders/" + order.id + "/accept", { hash: pvA.body.hash }, CODE));
      const c3 = (await O.claimAccount(senv, US[1], { amount: 20, method: "transfer", account: "wise" })).claim;
      const nfc = await quiet(() => maker("/all/maker/claims/" + US[1] + "/" + c3.id + "/notfound", { amount: 20, rid: rid() }, CODE));
      const paidAt = new Date().toISOString();   /* their word that they paid, put straight on the accepted order */
      ob.book.append(null, US[0], order.id, { kind: "claim", at: paidAt, amount: 50, method: "transfer", account: "wise" }, ob.book.order(US[0], order.id));
      const nfo = await quiet(() => maker("/all/maker/orders/" + order.id + "/notfound", { claim: paidAt, amount: 50, rid: rid() }, CODE));
      const g13 = { replyAgain: [replyAgain.status, afterR - eR], pvO: [pvO.status, pvO.body.error], offer: [offer.status, offer.body.error], withdraw: [withdraw.status, withdraw.body.error],
        pvA: [pvA.status, pvA.body.error], accept: [accept.status, accept.body.error], nfc: [nfc.status, nfc.body.error], nfo: [nfo.status, nfo.body.error],
        askedPre: preBy(asked.id), askedEv: evOf(US[0], asked.id), orderPre: preBy(order.id), orderEv: evOf(US[0], order.id), claimEv: evOf(US[1], c3.id) };
      const has = (list, pair) => list.some((x) => J(x) === J(pair));
      const keptReply = evs(US[0]).find((e) => e.eid === replyEv.eid);
      ok(replyAgain.status === 200 && afterR === eR && !!keptReply && keptReply.body.admin === CODE
        && [pvO, offer, withdraw, pvA, accept, nfc, nfo].every((r) => r.status === 200)
        && has(g13.askedPre, ["ack", CODE]) && has(g13.askedEv, ["offer", CODE]) && has(g13.askedEv, ["price", CODE])
        && has(g13.orderPre, ["ack", CODE]) && J(g13.orderEv[g13.orderEv.length - 1]) === J(["verdict", CODE])
        && has(g13.claimEv, ["verdict", CODE]),
        "G13 his reply sent again under another code adds nothing and keeps the first code; his offer, its Withdraw, his Accept and Not found on a claim and on an order "
        + "each carry the code that acted, on his yes and on the event: " + J(Object.assign(g13, { kept: keptReply && keptReply.body.admin })));
      /* G14 (the review's L1): the Desk's own phone routes take their tap's word from the body; a word that reads as an admin code is filed as "phone"
         and names nobody to the site, and plain words are kept as they were */
      const phone = async (path, body) => { const r = await deskW.fetch(new Request("https://salt-command.example" + path, { method: "POST",
        headers: { "content-type": "application/json", "X-Salt-Key": "k-fixture" }, body: J(body || {}) }), denv, dctx); const j = await r.json(); await settle(); return { status: r.status, body: j }; };
      putSale({ rid: "s22", customer: CODES[1], date: "2026-09-12", qty: 1, total: 40, cash: 0, deliveredQty: 1, deliveredOn: "2026-09-12" });
      putSale({ rid: "s23", customer: CODES[1], date: "2026-09-14", qty: 1, total: 25, cash: 0, deliveredQty: 1, deliveredOn: "2026-09-14" });
      const phoneReceived = async (amount, word) => {
        const c = (await O.claimAccount(senv, US[1], { amount, method: "transfer", account: "wise" })).claim;
        const pv = await quiet(() => phone("/claims/" + c.id + "/preview", {}));
        const yes = await quiet(() => phone("/claims/" + c.id + "/received", { hash: pv.body.hash, by: word }));
        return { status: yes.status, error: yes.body.error, pre: preBy(c.id).map((x) => x[1]), ev: evOf(US[1], c.id) };
      };
      const pc = await phoneReceived(40, CODE), pw = await phoneReceived(25, "Desk phone");
      const asked2 = await quiet(async () => { const o = (await O.placeOrder(senv, US[0], { product: "salt", qty: 2, mode: "collect", place: "", unit: 100, total: 200, week: "", ask: true, propose: 170, rid: rid() })).order; await settle(); return o; });
      const pv2 = await quiet(() => phone("/orders/" + asked2.id + "/preview", { total: 150 }));
      const offer2 = await quiet(() => phone("/orders/" + asked2.id + "/offer", { total: 150, delivery: 0, hash: pv2.body.offerHash, rid: rid(), by: CODE }));
      const g14 = { pc, pw, offer2: [pv2.status, offer2.status, offer2.body.error], asked2Pre: preBy(asked2.id), asked2Ev: evOf(US[0], asked2.id) };
      ok(pc.status === 200 && pc.pre.length > 0 && pc.pre.every((x) => x === "phone") && pc.ev.length > 0 && pc.ev.every((x) => x[1] === null)
        && pw.status === 200 && pw.pre.length > 0 && pw.pre.every((x) => x === "Desk phone") && pw.ev.every((x) => x[1] === null)
        && pv2.status === 200 && offer2.status === 200 && has(g14.asked2Pre, ["ack", "phone"]) && has(g14.asked2Ev, ["offer", null]) && !J(g14.asked2Ev).includes(CODE),
        "G14 the Desk's own routes keep their tap's words, and a word that reads as an admin code is filed as phone and names nobody to the site: " + J(g14));
    } finally { db.close(); }
  }

  /* ---------------- E. a move the book writes as several events ---------------- */
  {
    const { decidePlace } = await import("../stmt/orders.js");
    const ready = (tag) => {
      const h = orderBook({}), u = "abcd-ac" + tag, when = new Date().toISOString();
      const order = decidePlace(u, { product: "salt", qty: 3, total: 285, unit: 95, mode: "collect", place: "", forFriend: false, week: "", digest: "ac", rid: "acting-fixture-place-" + tag }, [], when, "ac").ev.order;
      order.id = "20261221030000-a" + tag;
      h.book.append(null, u, order.id, { kind: "place", at: when, order }, null);
      h.book.run("desk", { u, id: order.id, body: { status: "acknowledged", mode: "collect" } });
      h.book.run("desk", { u, id: order.id, body: { status: "ready", point: "Z9" }, pointAt: { lat: 3.14786, lng: 101.69369 } });
      return { h, u, order };
    };
    const a = ready("aa"), b = ready("bb");
    const paid = (w, admin) => w.h.book.run("desk", Object.assign({ u: w.u, id: w.order.id,
      body: { handover: { units: 3, mode: "collect" }, cash: { amount: 285 }, rid: "acting-hand-paid-request-" + w.u.slice(-2) } }, admin ? { admin } : {}));
    const ra = paid(a, CODE), rb = paid(b);
    const last3 = (w) => w.h.db.prepare("SELECT body FROM ev WHERE oid=? ORDER BY rowid").all(w.order.id).map((r) => JSON.parse(r.body)).slice(-3);
    const ka = last3(a), kb = last3(b), docA = J(a.h.book.order(a.u, a.order.id));
    ok(ra && !ra.error && rb && !rb.error && ka.length === 3 && ka.every((e) => e.admin === CODE) && kb.length === 3 && kb.every((e) => !("admin" in e))
      && !docA.includes(CODE) && docA.includes("285"),
      "G12 Hand over and paid, three events in one step, files the code on each of them and never on the order; named by none, no code: "
      + J({ ra: ra && (ra.error || ra.ok), rb: rb && (rb.error || rb.ok), ka: ka.map((e) => [e.kind, e.admin || null]), kb: kb.map((e) => [e.kind, e.admin || null]) }));
    a.h.db.close(); b.h.db.close();
  }
}
