/* test/backup.mjs: S0b of the Book plan. THE NIGHTLY BACKUP OF D1'S DECISIONS (src/backup.js).
 *
 * The migrations are applied to a real in-memory SQLite, so the table list is checked against the schema and the dump is a real
 * transaction; R2 and KV are small fakes that can be made to fail. Every check was proved red by its own mutation
 * (test/backup.mutations.json, run with tools/section.mjs). Every id, code and word here is invented. */
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { signIns } from "./signins-harness.mjs";

class KV {
  constructor() { this.m = new Map(); this.puts = 0; }
  async put(k, v) { this.m.set(k, v); this.puts++; }
  async get(k, type) { if (!this.m.has(k)) return null; const raw = this.m.get(k); return type === "json" ? JSON.parse(raw) : raw; }
}
class R2 {
  constructor(page = 10) { this.m = new Map(); this.meta = new Map(); this.page = page; this.deletes = []; this.failPut = false; this.shortHead = false; this.puts = 0; }
  async put(k, body, opts) {
    if (this.failPut) { const e = new Error("R2 refused the write\nsecond line " + "z".repeat(400)); e.stack = "Error: x\n    at secretStackFrame (file:///x.js:1:1)"; throw e; }
    this.m.set(k, body); this.meta.set(k, (opts && opts.customMetadata) || {}); this.puts++;
  }
  async head(k) { const b = this.m.get(k); return b === undefined ? null : { size: new TextEncoder().encode(b).length - (this.shortHead ? 1 : 0), customMetadata: this.meta.get(k) || {} }; }
  async list({ prefix = "", cursor } = {}) {
    const keys = [...this.m.keys()].filter((k) => k.startsWith(prefix)).sort(), from = cursor ? +cursor : 0;
    return { objects: keys.slice(from, from + this.page).map((key) => ({ key })), truncated: from + this.page < keys.length, cursor: String(from + this.page) };
  }
  async delete(keys) { for (const k of [].concat(keys)) { this.m.delete(k); this.deletes.push(k); } }
}

export async function run({ ok }) {
  const B = await import("../src/backup.js");
  const { slipOpen } = await import("../tools/seed-vault.mjs");
  const ECDH = { name: "ECDH", namedCurve: "P-256" };
  const pair = await crypto.subtle.generateKey(ECDH, true, ["deriveBits"]);
  const privJwk = await crypto.subtle.exportKey("jwk", pair.privateKey), pubJwk = { kty: privJwk.kty, crv: privJwk.crv, x: privJwk.x, y: privJwk.y };
  const J = JSON.stringify, CANARY = "CANARY-PLAINTEXT-7731";
  const NOW = new Date("2026-10-24T18:30:00Z");   /* 02:30 on 25 Oct in Kuala Lumpur */

  /* a real schema, a few invented rows in every table, and a D1 that counts its batches and can be told to fail one */
  const world = async (opts = {}) => {
    const db = new DatabaseSync(":memory:"), dir = new URL("../migrations/", import.meta.url);
    for (const f of readdirSync(dir).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(new URL(f, dir), "utf8"));
    const ins = (sql, ...a) => db.prepare(sql).run(...a);
    ins("INSERT INTO draft(id,status,collection,entry,row,reasoning,drafter,drafted_at) VALUES (?,?,?,?,?,?,?,?)", "2026-10-24T01:00:00Z", "approved", "sales", J({ n: 1 }), J({ note: CANARY }), "why", "arith", "2026-10-24T01:00:01Z");
    ins("INSERT INTO draft(id,status,collection,entry,row,reasoning,drafter,drafted_at) VALUES (?,?,?,?,?,?,?,?)", "2026-10-24T02:00:00Z", "pending", "sales", J({ n: 2 }), J({}), "why", "arith", "2026-10-24T02:00:01Z");
    ins("INSERT INTO refused(id,entry,why,source,seen_at) VALUES (?,?,?,?,?)", "r1", J({}), "twin", "queue", "2026-10-24T03:00:00Z");
    ins("INSERT INTO preapproval(id,order_id,stage,hash,shown,at) VALUES (?,?,?,?,?,?)", "p1", "o-1", "ack", "h1", J({ shown: CANARY }), "2026-10-24T04:00:00Z");
    ins("INSERT INTO maker_request(id,operation,fingerprint) VALUES (?,?,?)", "m1", "hush", "f1");
    ins("INSERT INTO input_admission(id,fingerprint,resource,amount,snapshot,entry) VALUES (?,?,?,?,?,?)", "a1", "f2", "salt", 5, "s", J({}));
    ins("INSERT INTO input_admission_source(id,source) VALUES (?,?)", "a1", "src1");
    ins("INSERT INTO vault_pair(one,revision,names,places,updated) VALUES (1,?,?,?,?)", 3, J({ v: 1, ct: "AAAA-names" }), J({ v: 1, ct: "BBBB-places" }), "2026-10-24T05:00:00Z");
    ins("INSERT INTO vault_receipt(id,fingerprint,revision,created_at,operation) VALUES (?,?,?,?,?)", "v1", "f3", 3, "2026-10-24T05:00:00Z", "seed");
    ins("INSERT INTO vault_outbox(id,entry) VALUES (?,?)", "v1", J({}));
    ins("INSERT INTO own_yes(id,request,hash,status,why,tapped_by,at,decided_at) VALUES (?,?,?,?,?,?,?,?)", "y1", "own:loan|y1", "a".repeat(64), "applied", null, "Counter Admin", "2026-10-24T06:00:00Z", "2026-10-24T06:00:01Z");
    const d1 = { batches: 0, failIndex: -1,
      prepare(sql) { const st = db.prepare(sql); return { sql, all: () => ({ results: st.all(), success: true }) }; },
      batch(stmts) { d1.batches++; db.exec("BEGIN"); try { const out = stmts.map((s, i) => { const r = s.all(); if (i === d1.failIndex) r.success = false; return r; }); db.exec("COMMIT"); return out; } catch (e) { db.exec("ROLLBACK"); throw e; } } };
    const kv = new KV(), r2 = new R2(opts.page);
    const env = { SALT_LEDGER: d1, SALT_QUEUE: kv, BACKUP: r2, BACKUP_PUBLIC_JWK: J(pubJwk) };
    const direct = (t) => db.prepare("SELECT * FROM " + t).all();
    return { db, d1, kv, r2, env, direct };
  };
  const NINE = ["draft", "refused", "preapproval", "maker_request", "input_admission", "input_admission_source", "vault_pair", "vault_receipt", "vault_outbox", "own_yes"];   /* ten: his yeses given at Send */

  /* A. WHAT IS BACKED UP */
  const w0 = await world();
  const have = new Set(w0.db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name));
  ok(J(B.BACKUP_TABLES) === J(NINE) && NINE.every((t) => have.has(t)),
    "the backup covers exactly the ten tables that hold decisions, the vault pair and his yeses given at Send, and every one is in the migrated schema: " + J(B.BACKUP_TABLES));
  ok(!["entry", "state", "snapshot", "vault_write_gate", "vault_write_active", "vault_maintenance", "own_yes_mode"].some((t) => B.BACKUP_TABLES.includes(t)),
    "the git mirror and the vault's write-gate flags are not backed up: a restored flag would lock the database, and the mirror is re-seeded at every fold");
  const a = await B.runBackup(w0.env, NOW);
  ok(a.ok === true && w0.d1.batches === 1, "the dump is ONE batch, one transaction, so it is one moment: " + J({ ok: a.ok, batches: w0.d1.batches, err: a.error }));
  ok(a.key === "backup/2026-10-25.json" && w0.r2.m.has("backup/2026-10-25.json") && w0.r2.m.size === 1,
    "the object is filed under the Kuala Lumpur date, not the UTC one: " + J(a.key));
  ok(J(a.rows) === J(Object.fromEntries(NINE.map((t) => [t, w0.direct(t).length]))) && a.rows.draft === 2 && a.rows.vault_pair === 1,
    "the result counts every table's rows as the database holds them: " + J(a.rows));

  /* B. SEALED TO A PUBLIC KEY, OPENED ONLY BY THE PRIVATE ONE */
  const stored = w0.r2.m.get(a.key), env0 = JSON.parse(stored);
  const priv = await crypto.subtle.importKey("jwk", privJwk, ECDH, false, ["deriveBits"]);
  const back = JSON.parse(new TextDecoder().decode(await B.backupOpen(priv, env0)));
  ok(NINE.every((t) => J(back.tables[t]) === J(w0.direct(t))) && back.at === NOW.toISOString() && back.v === 1,
    "opened with the private half, the object returns every table exactly as the database holds it, stamped with the moment of the run");
  ok(!stored.includes(CANARY) && !stored.includes("AAAA-names") && !stored.includes("2026-10-24T01:00:00Z"),
    "the stored object holds no plaintext: no row text, no id, no timestamp of a row, not even the vault's own ciphertext");
  ok(env0.app === "salt-backup" && J(env0.tables) === J(NINE) && env0.rows.draft === 2 && env0.v === 1,
    "the clear header names the tables and counts the rows, and says nothing else of the content");
  ok(b64len(env0.iv) === 12 && b64len(env0.epk) === 65, "the iv is 12 bytes and the ephemeral key a 65-byte uncompressed P-256 point: " + J([b64len(env0.iv), b64len(env0.epk)]));
  const other = await crypto.subtle.generateKey(ECDH, true, ["deriveBits"]);
  let wrong = "opened"; try { await B.backupOpen(other.privateKey, env0); } catch (e) { wrong = "refused"; }
  ok(wrong === "refused", "another key cannot open the backup");
  let asSlip = "opened"; try { await slipOpen(priv, { epk: env0.epk, iv: env0.iv, ct: env0.ct }); } catch (e) { asSlip = "refused"; }
  ok(asSlip === "refused", "the slip protocol cannot open a backup even with the right private key: the HKDF label is the backup's own");

  /* C. WHAT IT REFUSES TO DO */
  const w1 = await world(); delete w1.env.BACKUP;
  const s1 = await B.runBackup(w1.env, NOW);
  ok(s1.ok === false && s1.skipped === true && w1.kv.puts === 0 && w1.d1.batches === 0,
    "with no bucket bound the job does nothing and says so: it reads nothing and writes nothing, not even a failure record: " + J(s1));
  const w2 = await world(); delete w2.env.BACKUP_PUBLIC_JWK;
  const s2 = await B.runBackup(w2.env, NOW);
  ok(s2.skipped === true && w2.r2.puts === 0, "with no public key set it files nothing: " + J(s2));
  const w3 = await world(); w3.env.BACKUP_PUBLIC_JWK = J(privJwk);
  const s3 = await B.runBackup(w3.env, NOW);
  ok(s3.ok === false && w3.r2.puts === 0 && /public/.test(s3.error), "a PRIVATE key pasted into the public setting is refused, and nothing is filed: " + J(s3));
  const w4 = await world(); w4.d1.failIndex = 4;
  const s4 = await B.runBackup(w4.env, NOW);
  ok(s4.ok === false && w4.r2.puts === 0 && /input_admission/.test(s4.error), "a table that did not read back fails the whole dump, naming it, and files nothing: " + J(s4));
  const w5 = await world(); w5.r2.shortHead = true;
  const s5 = await B.runBackup(w5.env, NOW);
  ok(s5.ok === false && /read back/.test(s5.error) && w5.r2.deletes.length === 0, "an object whose size is not what was sent is a failed night, not a good one: " + J(s5));

  /* D. A FAILED NIGHT IS RECORDED, KEEPS THE OLD BACKUPS, AND LEAKS NO STACK */
  const w6 = await world();
  for (let i = 0; i < 35; i++) await w6.r2.put("backup/2026-09-" + String(i + 1).padStart(2, "0") + ".json", "x");
  w6.r2.failPut = true; w6.r2.puts = 0;
  const f6 = await B.runBackup(w6.env, NOW), rec6 = await w6.kv.get(B.BACKUP_LAST, "json");
  ok(f6.ok === false && rec6 && rec6.ok === false && rec6.error === f6.error && w6.r2.deletes.length === 0 && w6.r2.m.size === 35,
    "a failed write is recorded in KV and prunes nothing: the old backups are what a restore would need: " + J({ deletes: w6.r2.deletes.length, size: w6.r2.m.size }));
  ok(!/\n/.test(f6.error) && f6.error.length <= 200 && !/secretStackFrame/.test(f6.error), "the recorded error is one line of at most 200 characters, never a stack");

  /* E. RETENTION AND REPEAT RUNS */
  const w7 = await world(5);
  for (let i = 0; i < 35; i++) await w7.r2.put("backup/2026-09-" + String(i + 1).padStart(2, "0") + ".json", "x");
  const r7 = await B.runBackup(w7.env, NOW), kept = [...w7.r2.m.keys()].sort();
  ok(r7.ok && kept.length === 30 && kept.includes("backup/2026-10-25.json") && !kept.includes("backup/2026-09-01.json") && kept.includes("backup/2026-09-35.json") && r7.pruned === 6,
    "the newest 30 stay across several pages of the listing, and the oldest six go: " + J({ kept: kept.length, pruned: r7.pruned }));
  const again = await B.runBackup(w7.env, new Date(NOW.getTime() + 600000));
  ok(again.ok && [...w7.r2.m.keys()].filter((k) => k === "backup/2026-10-25.json").length === 1 && w7.r2.m.size === 30, "a second run the same night overwrites the night's object and adds none");
  const rec = await w7.kv.get(B.BACKUP_LAST, "json");
  ok(rec.ok === true && rec.key === "backup/2026-10-25.json" && rec.bytes === new TextEncoder().encode(w7.r2.m.get(rec.key)).length && rec.rows.draft === 2,
    "the success record in KV carries the key, the byte count the bucket confirmed and the row counts: " + J(rec));

  /* F. THE MORNING DIGEST HEARS OF IT */
  const wA = await world(); delete wA.env.BACKUP;
  ok((await B.backupAlarm(wA.env, NOW)) === null, "with no bucket the alarm is silent: nothing was promised");
  const wB = await world();
  ok(/never run/.test(await B.backupAlarm(wB.env, NOW) || ""), "a bucket and no record reads as a backup that has never run");
  await wB.kv.put(B.BACKUP_LAST, J({ ok: false, at: NOW.toISOString(), error: "R2 said no" }));
  ok(/failed: R2 said no/.test(await B.backupAlarm(wB.env, NOW) || ""), "a failed last night is said, with its reason, even when it is fresh");
  await wB.kv.put(B.BACKUP_LAST, J({ ok: true, at: new Date(NOW.getTime() - 40 * 3600000).toISOString() }));
  ok(/36 hours/.test(await B.backupAlarm(wB.env, NOW) || ""), "a good record 40 hours old is said to be stale");
  await wB.kv.put(B.BACKUP_LAST, J({ ok: true, at: new Date(NOW.getTime() - 30 * 3600000).toISOString() }));
  ok((await B.backupAlarm(wB.env, NOW)) === null, "a good record 30 hours old is a night, not an alarm");

  await orders({ ok, B, world, priv, J });
}

/* THE COUNTER'S ORDERS, HOURLY (src/backup.js runOrderExport), through the real relay (stmt/worker.js) to the real
   order book (stmt/orderbook.js over node:sqlite), and against a Counter that answers wrongly in each way it can. Every id, code, place
   and word is invented; three canaries (a collection point's place, a line of a thread, a code) are looked for wherever the job writes. */
class CKV {
  constructor() { this.m = new Map(); }
  async get(k, t) { if (!this.m.has(k)) return null; const r = this.m.get(k); return t === "json" ? JSON.parse(r) : r; }
  async put(k, v) { this.m.set(k, v); }
  async delete(k) { this.m.delete(k); }
  async list({ prefix = "" } = {}) { return { keys: [...this.m.keys()].filter((k) => k.startsWith(prefix)).sort().map((name) => ({ name })), list_complete: true }; }
}
async function orders({ ok, B, world, priv, J }) {
  const H = await import("./orderbook-harness.mjs"), SW = (await import("../stmt/worker.js")).default;
  const SPOT = { lat: 9.87654, lng: 123.45678 }, LINE = "the zebra quartet hums at dusk", CODE = "QZ9-XWV";
  const CANARIES = [String(SPOT.lat), String(SPOT.lng), LINE, CODE];
  const leaks = (s) => CANARIES.filter((c) => String(s).includes(c));
  const U1 = "q1w2-e3r4", U2 = "t5y6-u7i8", A = "20261201010101-ab12", Bo = "20261201020202-cd34";
  /* a Counter: the real Worker over a real order book holding every kind of row; the Desk's binding is its fetch, counted */
  const counter = (over = {}) => {
    const kv = new CKV(), h = H.orderBook({ STMT: kv, SIGNINS: signIns(kv) }), db = h.db;
    const ev = (eid, u, oid, kind, at, body) => db.prepare("INSERT INTO ev (eid, u, oid, kind, at, body) VALUES (?, ?, ?, ?, ?, ?)").run(eid, u, oid, kind, at, J(body));
    const doc = (t, u, oid, at, d) => db.prepare("INSERT INTO " + t + " (u, oid, at, doc) VALUES (?, ?, ?, ?)").run(u, oid, at, J(d));
    ev("c:" + U2 + ":place:r1", U2, Bo, "place", "2026-12-01T02:02:02.000Z", { kind: "place", note: CODE });
    ev("c:" + U1 + ":place:r2", U1, A, "place", "2026-12-01T01:01:01.000Z", { kind: "place" });
    ev("s:x1", U1, A, "point", "2026-12-01T04:00:00.000Z", { kind: "point", pointAt: SPOT });
    ev("c:" + U1 + ":thread:r3", U1, "thread", "say", "2026-12-01T05:00:00.000Z", { kind: "say", text: LINE });
    doc("ord", U2, Bo, "2026-12-01T02:02:02.000Z", { id: Bo, u: U2, status: "pending", qty: 2 });
    doc("ord", U1, A, "2026-12-01T04:00:00.000Z", { id: A, u: U1, status: "ready", qty: 1, pointAt: SPOT, code: CODE });
    doc("thr", U1, "thread", "2026-12-01T05:00:00.000Z", { id: "thread", u: U1, msgs: [{ t: LINE }] });
    const env = Object.assign({ STMT: kv, SIGNINS: signIns(kv), STMT_DESK_KEY: "desk-key", ORDERBOOK: h.ns }, over);
    const site = { calls: 0, async fetch(url, init) { site.calls++; return SW.fetch(new Request(url, init), env); } };
    return { h, db, site };
  };
  /* a Counter that answers as it is told, the answer made afresh for each call */
  const fake = (answer) => { const site = { calls: 0, async fetch() { site.calls++; return answer(); } }; return site; };
  const dumpAt = (at, tweak) => {
    const d = { ok: true, v: 1, kind: "orderbook-dump", at, frozen: false, schema: [], tables: [
      { name: "ev", sql: "CREATE TABLE ev (seq INTEGER PRIMARY KEY, eid TEXT)", cols: ["seq", "eid"], rows: [[1, "e1"]] },
      { name: "meta", sql: "CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT)", cols: ["k", "v"], rows: [] },
      { name: "ord", sql: "CREATE TABLE ord (u TEXT, oid TEXT, PRIMARY KEY (u, oid))", cols: ["u", "oid"], rows: [["x", "o1"]] }] };
    if (tweak) tweak(d);
    return d;
  };
  const answer = (body, status = 200) => () => new Response(typeof body === "string" ? body : J(body), { status, headers: { "content-type": "application/json" } });
  const withSite = async (site, opts) => { const w = await world(opts); Object.assign(w.env, { STMT_SITE: site, STMT_DESK_KEY: "desk-key" }); return w; };
  const quiet = async (fn) => { const real = console.log, logs = []; console.log = (...x) => logs.push(x.join(" ")); try { return [await fn(), logs]; } finally { console.log = real; } };
  /* an hour run at a fixed scheduled time, the Desk's clock reading that time, or `late` ms after it as the answer arrives */
  const runAt = (env, at, late = 0) => B.runOrderExport(env, at, () => at.getTime() + late);
  const sha = async (t) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(J([t.name, t.sql, t.cols, t.rows])))), (b) => b.toString(16).padStart(2, "0")).join("");

  /* G1. A GOOD HOUR, END TO END */
  const c = counter(), w = await withSite(c.site), now = new Date();
  const [r, logs] = await quiet(() => B.runOrderExport(w.env, now));
  const key = "orderexport/" + new Date(now.getTime() + 8 * 3600000).toISOString().slice(0, 10) + ".json";
  ok(r.ok === true && r.key === key && w.r2.m.has(key) && c.site.calls === 1,
    "an hour's export asks the Counter once, over the keyed relay, and files the day's object under the Kuala Lumpur date: " + J({ ok: r.ok, key: r.key, err: r.error, calls: c.site.calls }));
  const stored = w.r2.m.get(key) || "", env0 = JSON.parse(stored || "{}");
  let plain = { dump: { tables: [] } };
  try { plain = JSON.parse(new TextDecoder().decode(await B.backupOpen(priv, env0))); } catch (e) { /* nothing filed there: the checks below say so */ }
  const own = await (await c.h.ns.get().fetch("https://orderbook/dump", { method: "POST" })).json();
  const listed = c.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all().map((x) => x.name).filter((n) => !n.startsWith("sqlite_"));
  ok(plain.v === 1 && plain.app === "salt-order-export" && plain.at === now.toISOString() && J(plain.dump.tables) === J(own.tables)
    && J(plain.dump.tables.map((t) => t.name)) === J(listed),
    "opened with the private half, the object is the order book's dump as the object gives it, every table it holds: " + J(plain.dump && plain.dump.tables.map((t) => t.name)));
  const rows0 = r.rows || {};
  ok(listed.every((n) => rows0[n] === c.db.prepare("SELECT COUNT(*) AS n FROM \"" + n + "\"").get().n) && rows0.ord === 2 && rows0.ev === 4,
    "the record counts each table's rows as the database holds them: " + J(r.rows));
  const want = {}; for (const t of plain.dump.tables) want[t.name] = await sha(t);
  ok(J(plain.hashes) === J(want), "each table's SHA-256 over its name, CREATE TABLE, columns and rows is sealed beside the dump, for the laptop to check");
  ok(env0.app === "salt-order-export" && env0.v === 1 && J(env0.tables) === J(listed) && J(env0.rows) === J(r.rows) && Math.abs(Date.parse(env0.dumpAt) - now.getTime()) < 60000
    && J(Object.keys(env0).sort()) === J(["app", "at", "ct", "dumpAt", "epk", "iv", "rows", "tables", "v"]),
    "the clear header names the tables, totals their rows and says when; nothing else of the content: " + J(Object.keys(env0)));
  const rec = await w.kv.get(B.ORDEREXPORT_LAST, "json");
  ok(rec && rec.ok === true && rec.key === key && rec.bytes === new TextEncoder().encode(stored).length && J(rec.rows) === J(r.rows) && rec.frozen === false && typeof rec.ms === "number" && rec.ms >= 0,
    "KV orderexport:last says the hour was good: its key, the bytes the bucket confirmed, the totals, frozen or not, the round trip: " + J(rec));
  ok(!leaks(stored).length && !leaks(J(w.r2.meta.get(key))).length && !leaks(J(rec)).length && !leaks(J(r)).length && !leaks(logs.join("\n")).length,
    "no collection point's place, line of a thread or code reaches the bucket's object, its metadata, the KV record, the result or a log: " + J({ stored: leaks(stored), rec: leaks(J(rec)), logs: leaks(logs.join("\n")) }));

  /* G2. WHAT IT REFUSES TO DO, AND SAYS */
  const NOW2 = new Date("2026-10-24T16:20:00Z");   /* 00:20 on 25 Oct in Kuala Lumpur */
  const good = () => fake(answer(dumpAt(NOW2.toISOString())));
  const wNo = await withSite(good()); delete wNo.env.BACKUP;
  const sNo = await runAt(wNo.env, NOW2);
  ok(sNo.ok === false && sNo.skipped === true && wNo.kv.puts === 0 && wNo.env.STMT_SITE.calls === 0,
    "with no bucket bound it does nothing and says so: no call to the Counter, no record: " + J(sNo));
  const skip = async (strip) => { const x = await withSite(good()); strip(x.env); const s = await runAt(x.env, NOW2); return { s, x, rec: await x.kv.get(B.ORDEREXPORT_LAST, "json") }; };
  const k1 = await skip((e) => delete e.BACKUP_PUBLIC_JWK), k2 = await skip((e) => delete e.STMT_SITE), k3 = await skip((e) => delete e.STMT_DESK_KEY);
  ok(k1.s.skipped && /no public key/.test(k1.s.why) && k1.rec && k1.rec.ok === false && k1.x.r2.puts === 0 && k1.x.env.STMT_SITE.calls === 0,
    "with a bucket but no public key it files nothing, asks nothing of the Counter, and records why: " + J(k1.rec));
  ok(k2.s.skipped && /no road to the Counter/.test(k2.s.why) && k2.rec && k2.rec.ok === false && k2.x.r2.puts === 0
    && k3.s.skipped && /no road to the Counter/.test(k3.s.why) && k3.rec && k3.rec.ok === false && k3.x.r2.puts === 0 && k3.x.env.STMT_SITE.calls === 0,
    "with no binding to the Counter, or no desk key, it files nothing and records that it has no road: " + J([k2.rec, k3.rec]));
  const fail = async (site, now2 = NOW2, prep) => { const x = await withSite(site); if (prep) prep(x); for (let i = 0; i < 3; i++) await x.r2.put("orderexport/2026-09-0" + (i + 1) + ".json", "x"); x.r2.puts = 0;
    const [s, l] = await quiet(() => runAt(x.env, now2)); return { s, l, x, rec: await x.kv.get(B.ORDEREXPORT_LAST, "json") }; };
  const cases = [
    ["a Counter that does not answer", fake(() => { throw new Error("connect failed near " + CODE); }), /^the Counter did not answer$/],
    ["a Counter that answers 500", fake(answer("server trouble " + CODE, 500)), /^the Counter answered http 500$/],
    ["a Counter that refuses the Desk's key", counter({ STMT_DESK_KEY: "another-key" }).site, /^the Counter answered http 401$/],
    ["a Counter with no order book bound", counter({ ORDERBOOK: undefined }).site, /^the Counter answered http 503$/],
    ["an answer that is not JSON", fake(answer("<html>" + CODE + "</html>")), /^the Counter's answer was not JSON$/],
    ["an answer that is not a dump", fake(answer({ ok: false, error: "no " + CODE })), /^the Counter's answer is not a dump$/],
    ["a dump of another kind", fake(answer(dumpAt(NOW2.toISOString(), (d) => { d.v = 2; }))), /not an orderbook-dump v1/],
    ["a dump twenty minutes old", fake(answer(dumpAt(new Date(NOW2.getTime() - 20 * 60000).toISOString()))), /^the dump is 20 minutes old$/],
    ["a dump stamped twenty minutes ahead", fake(answer(dumpAt(new Date(NOW2.getTime() + 20 * 60000).toISOString()))), /20 minutes ahead/],
    ["a dump without ev", fake(answer(dumpAt(NOW2.toISOString(), (d) => { d.tables = d.tables.filter((t) => t.name !== "ev"); }))), /^the dump lacks the table ev$/],
    ["a table whose name is not plain", fake(answer(dumpAt(NOW2.toISOString(), (d) => { d.tables[1].name = "x;" + CODE; }))), /^a table in the dump has no plain name$/],
    ["a row shorter than its columns", fake(answer(dumpAt(NOW2.toISOString(), (d) => { d.tables[2].rows.push(["only-one"]); }))), /^the table ord has a row that is not its columns long$/],
    ["a table carrying no CREATE TABLE", fake(answer(dumpAt(NOW2.toISOString(), (d) => { d.tables[0].sql = "DROP TABLE ev"; }))), /^the table ev carries no CREATE TABLE$/],
    ["a short write", good(), /read back/, (x) => { x.r2.shortHead = true; }]
  ];
  const seen = [];
  for (const [what, site, re, prep] of cases) {
    const f = await fail(site, NOW2, prep);
    const filed = f.x.r2.m.has("orderexport/2026-10-25.json");
    seen.push({ what, fine: f.s.ok === false && re.test(f.s.error || "") && f.rec && f.rec.ok === false && f.rec.error === f.s.error && (what === "a short write" ? f.x.r2.deletes.length === 0 : !filed) && f.x.r2.m.has("orderexport/2026-09-01.json"),
      leak: leaks(J(f.s) + J(f.rec) + f.l.join("\n")).length > 0, error: f.s.error });
  }
  ok(seen.every((x) => x.fine), "every way the Counter can fail (down, 500, the key refused, no order book bound, not JSON, not a dump, another kind, stale, ahead, no ev, a name that is not plain, a short row, no CREATE TABLE) and a short write is a failed hour: nothing filed, nothing pruned, KV says why: "
    + J(seen.filter((x) => !x.fine)));
  ok(!seen.some((x) => x.leak) && seen.every((x) => !/\n/.test(x.error || "") && (x.error || "").length <= 200),
    "and each reason is one of the job's own sentences, one line, never the Counter's words, a parse message or anything it threw: " + J(seen.filter((x) => x.leak).map((x) => x.what)));
  const prv = await world(); prv.env.BACKUP_PUBLIC_JWK = prv.env.BACKUP_PUBLIC_JWK.replace("}", ",\"d\":\"AAAA\"}"); Object.assign(prv.env, { STMT_SITE: good(), STMT_DESK_KEY: "desk-key" });
  const sPrv = await runAt(prv.env, NOW2);
  ok(sPrv.ok === false && /public/.test(sPrv.error) && prv.r2.puts === 0 && prv.env.STMT_SITE.calls === 0, "a private key pasted as the public one is refused before the Counter is asked: " + J(sPrv));
  /* a cron the platform starts late: the dump is stamped as the Counter answers, fresh by the Desk's clock as it arrives */
  const LATE = 15 * 60000, wL = await withSite(fake(answer(dumpAt(new Date(NOW2.getTime() + LATE).toISOString()))));
  const rL = await runAt(wL.env, NOW2, LATE), recL = await wL.kv.get(B.ORDEREXPORT_LAST, "json");
  ok(rL.ok === true && rL.key === "orderexport/2026-10-25.json" && recL && recL.ok === true && recL.at === NOW2.toISOString(),
    "a cron started fifteen minutes late files a dump that is fresh by the Desk's clock as the answer arrives, under the scheduled hour's day and time, never refused as ahead of the clock: "
    + J(rL.ok ? { key: rL.key, at: recL && recL.at } : rL.error));
  let pulled = 0;
  const huge = fake(() => new Response(new ReadableStream({ pull(ctl) { pulled++; if (pulled > 40) ctl.close(); else ctl.enqueue(new Uint8Array(1048576).fill(32)); } }), { status: 200 }));
  const fBig = await fail(huge);
  ok(fBig.s.ok === false && /over the cap/.test(fBig.s.error) && pulled <= 20 && !fBig.x.r2.m.has("orderexport/2026-10-25.json"),
    "an answer past the cap is cut off as it is read, before any parse, and is a failed hour: " + J({ error: fBig.s.error, mbRead: pulled }));

  /* G3. THIRTY DAYS, THE DAY'S FILE OVERWRITTEN, AND THE OTHER BACKUPS LEFT ALONE */
  const w7 = await withSite(good(), 5);
  for (let i = 0; i < 35; i++) await w7.r2.put("orderexport/2026-09-" + String(i + 1).padStart(2, "0") + ".json", "x");
  await w7.r2.put("backup/2026-09-01.json", "x"); await w7.r2.put("bookexport/2026-09-01.json", "x");
  const r7 = await runAt(w7.env, NOW2), kept = [...w7.r2.m.keys()].filter((k) => k.startsWith("orderexport/")).sort();
  ok(r7.ok && r7.key === "orderexport/2026-10-25.json" && kept.length === 30 && kept.includes(r7.key) && !kept.includes("orderexport/2026-09-01.json") && r7.pruned === 6
    && w7.r2.m.has("backup/2026-09-01.json") && w7.r2.m.has("bookexport/2026-09-01.json"),
    "the newest 30 days stay across pages of the listing, under the Kuala Lumpur date, and the night's backup and the Book's export are not touched: " + J({ key: r7.key, kept: kept.length, pruned: r7.pruned }));
  const first = w7.r2.m.get(r7.key);
  w7.env.STMT_SITE = fake(answer(dumpAt(new Date(NOW2.getTime() + 3600000).toISOString())));
  const r9 = await runAt(w7.env, new Date(NOW2.getTime() + 3600000));
  ok(r9.ok && r9.key === r7.key && w7.r2.m.get(r9.key) !== first && [...w7.r2.m.keys()].filter((k) => k.startsWith("orderexport/")).length === 30,
    "the next hour of the same day overwrites the day's file and adds none: " + J({ r9: r9.ok ? r9.key : r9.error }));
  /* a time the dump states in another form, with words in it, is written down as the Desk's own ISO form, never as given */
  const wT = await withSite(fake(answer(dumpAt("Sat Oct 24 2026 16:20:00 GMT+0000 (" + CODE + ")"))));
  const rT = await runAt(wT.env, NOW2), hT = JSON.parse(wT.r2.m.get("orderexport/2026-10-25.json") || "{}"), recT = await wT.kv.get(B.ORDEREXPORT_LAST, "json");
  ok(rT.ok && hT.dumpAt === "2026-10-24T16:20:00.000Z" && recT.dumpAt === hT.dumpAt && !leaks(wT.r2.m.get(rT.key)).length && !leaks(J(recT)).length,
    "the dump's own time is written down in the Desk's ISO form, so nothing it says beside the time reaches the header or the record: " + J({ ok: rT.ok || rT.error, dumpAt: hT.dumpAt }));

  /* G4. THE FALL GUARD: a book emptied or rolled back is not filed over the day's good copy */
  const sized = (ord, ev, at = NOW2) => fake(answer(dumpAt(at.toISOString(), (d) => {
    d.tables[0].rows = Array.from({ length: ev }, (_, i) => [i + 1, "e" + i]);
    d.tables[2].rows = Array.from({ length: ord }, (_, i) => ["x", "o" + i]);
  })));
  const fall = async (ord, ev, was, at = NOW2) => {
    const x = await withSite(sized(ord, ev, at));
    await x.r2.put("orderexport/2026-10-25.json", "the day's earlier copy", { customMetadata: { at: "2026-10-24T15:20:00.000Z", ord: String(was.ord), ev: String(was.ev) } });
    const s = await runAt(x.env, at);
    return { s, x, rec: await x.kv.get(B.ORDEREXPORT_LAST, "json"), day: x.r2.m.get("orderexport/2026-10-25.json") };
  };
  const f1 = await fall(50, 400, { ord: 100, ev: 400 }), f2 = await fall(100, 300, { ord: 100, ev: 400 });
  ok(f1.s.ok === false && /^the order book holds 50 fewer orders than this day's earlier copy; the earlier copy kept$/.test(f1.s.error) && f1.rec.ok === false && f1.day === "the day's earlier copy"
    && f2.s.ok === false && /holds 100 fewer events/.test(f2.s.error) && f2.day === "the day's earlier copy",
    "an hour whose book holds far fewer orders, or events, than the day's file is a failed hour, said, and the day's earlier copy is kept: " + J([f1.s.error, f2.s.error]));
  const f3 = await fall(85, 400, { ord: 100, ev: 400 }), f4 = await fall(975, 4000, { ord: 1000, ev: 4000 }), f5 = await fall(90, 400, { ord: 100, ev: 400 });
  ok(f3.s.ok && f4.s.ok && f5.s.ok && f3.day !== "the day's earlier copy",
    "a fall of 20 rows or fewer, or of no more than a tenth, files as usual: a test account dropped is not a lost book: " + J([f3.s.ok || f3.s.error, f4.s.ok || f4.s.error, f5.s.ok || f5.s.error]));
  const w9 = await withSite(sized(100, 400));
  const h1 = await runAt(w9.env, NOW2), kept1 = w9.r2.m.get("orderexport/2026-10-25.json");
  const later = new Date(NOW2.getTime() + 3600000);
  w9.env.STMT_SITE = sized(40, 400, later);
  const h2 = await runAt(w9.env, later);
  ok(h1.ok && h2.ok === false && /60 fewer orders/.test(h2.error) && w9.r2.m.get("orderexport/2026-10-25.json") === kept1,
    "the job's own file carries the counts the guard reads, so the next hour of a fallen book is refused against it: " + J([h1.ok || h1.error, h2.error]));
  const later2 = new Date(later.getTime() + 3600000);
  w9.env.STMT_SITE = sized(100, 400, later2);
  const h3 = await runAt(w9.env, later2), fault9 = await w9.kv.get(B.ORDEREXPORT_FAULT, "json");
  ok(h3.ok && fault9 && fault9.at === later.toISOString() && fault9.error === h2.error && !fault9.filed,
    "the refused hour is also KV orderexport:fault, its time and reason, and the good hour after it leaves that standing for the next digest: " + J(fault9));
  const fs1 = (await fail(fake(answer("x", 503)))).x, fsk = await skip((e) => delete e.STMT_SITE);
  const fF = await fs1.kv.get(B.ORDEREXPORT_FAULT, "json"), fK = await fsk.x.kv.get(B.ORDEREXPORT_FAULT, "json");
  ok(fF && fF.at === NOW2.toISOString() && fF.error === "the Counter answered http 503" && fK && fK.error === "no road to the Counter",
    "a failed hour of any kind, and a skipped one, is KV orderexport:fault too, in the job's own words: " + J([fF, fK]));
  /* THE DAY'S FIRST HOUR: read against the newest earlier day's copy; a fall files all the same, and is a fault */
  const nextDay = new Date(NOW2.getTime() + 86400000);   /* 00:20 on 26 Oct in Kuala Lumpur */
  const dayOne = async (ord, ev) => {
    const x = await withSite(sized(ord, ev, nextDay));
    await x.r2.put("orderexport/2026-10-20.json", "an older copy", { customMetadata: { at: "2026-10-20T15:20:00.000Z", ord: String(ord), ev: String(ev) } });
    await x.r2.put("orderexport/2026-10-25.json", "the day's earlier copy", { customMetadata: { at: "2026-10-25T15:20:00.000Z", ord: "100", ev: "400" } });
    await x.r2.put("orderexport/2026-10-25.json.old", "not a day's copy", { customMetadata: { at: "2026-10-25T15:30:00.000Z" } });
    await x.r2.put("orderexport/2026-10-27.json", "a day ahead", { customMetadata: { at: "2026-10-27T15:20:00.000Z", ord: String(ord), ev: String(ev) } });
    const s = await runAt(x.env, nextDay);
    return { s, x, fault: await x.kv.get(B.ORDEREXPORT_FAULT, "json"), day: x.r2.m.get("orderexport/2026-10-25.json"), filed: x.r2.m.get("orderexport/2026-10-26.json") };
  };
  const f6 = await dayOne(10, 40), f7 = await dayOne(100, 400);
  ok(f6.s.ok && f6.s.key === "orderexport/2026-10-26.json" && f6.day === "the day's earlier copy" && /"salt-order-export"/.test(f6.filed || "")
    && f6.fault && f6.fault.filed === true && f6.fault.at === nextDay.toISOString()
    && f6.fault.error === "the order book holds 90 fewer orders than the copy of 25 Oct 2026; this hour filed all the same, that copy kept",
    "the next day's first hour is read against the newest earlier day's copy (not an older one, a later one or a key the job never writes): a fall files all the same, the copy before it stays, and the fall is KV orderexport:fault: "
    + J({ ok: f6.s.ok || f6.s.error, key: f6.s.key, fault: f6.fault }));
  ok(f7.s.ok && f7.s.key === "orderexport/2026-10-26.json" && !f7.fault, "a first hour that has not fallen files with no fault: " + J({ ok: f7.s.ok || f7.s.error, fault: f7.fault }));
}
const b64len = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).length;
