/* test/backup-cron.mjs: S0b of the Book plan. THE DESK'S SCHEDULE AND THE NIGHTLY BACKUP (src/worker.js, src/backup.js).
 *
 * The backup has a cron of its own and runs nothing else; the every-minute work never runs it; and the 09:00 morning digest, which
 * pushes only when something is worth saying, hears of a backup that failed or stopped. The Worker is the real one over a real
 * migrated SQLite; R2 and KV are fakes. Every check was proved red by its own mutation (test/backup-cron.mutations.json, run with
 * tools/section.mjs). Every id and word here is invented. */
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";

class KV {
  constructor() { this.m = new Map(); }
  async put(k, v) { this.m.set(k, v); }
  async get(k, type) { if (!this.m.has(k)) return null; const raw = this.m.get(k); return type === "json" ? JSON.parse(raw) : raw; }
  async delete(k) { this.m.delete(k); }
  async list({ prefix = "" } = {}) { return { keys: [...this.m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; }
}
class R2 {
  constructor() { this.m = new Map(); this.puts = 0; }
  async put(k, body, opts) { this.m.set(k, body); this.meta = this.meta || new Map(); this.meta.set(k, (opts && opts.customMetadata) || {}); this.puts++; }
  async head(k) { const b = this.m.get(k); return b === undefined ? null : { size: new TextEncoder().encode(b).length, customMetadata: (this.meta && this.meta.get(k)) || {} }; }
  async list({ prefix = "" } = {}) { return { objects: [...this.m.keys()].filter((k) => k.startsWith(prefix)).sort().map((key) => ({ key })), truncated: false }; }
  async delete(keys) { for (const k of [].concat(keys)) this.m.delete(k); }
}

export async function run({ ok }) {
  const desk = (await import("../src/worker.js")).default, B = await import("../src/backup.js");
  const ECDH = { name: "ECDH", namedCurve: "P-256" };
  const pair = await crypto.subtle.generateKey(ECDH, true, ["deriveBits"]), pj = await crypto.subtle.exportKey("jwk", pair.publicKey);
  const sig = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const vapid = { VAPID_PUBLIC_KEY: "pub", VAPID_SUBJECT: "mailto:a@b.test", VAPID_PRIVATE_JWK: JSON.stringify(await crypto.subtle.exportKey("jwk", sig.privateKey)) };
  const J = JSON.stringify;

  const world = async (withBucket = true) => {
    const db = new DatabaseSync(":memory:"), dir = new URL("../migrations/", import.meta.url);
    for (const f of readdirSync(dir).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(new URL(f, dir), "utf8"));
    const d1 = { prepare(sql) { const st = db.prepare(sql), bind = (a) => ({ all: () => ({ results: st.all(...a), success: true }), first: () => st.get(...a) ?? null, run: () => ({}) });
        return { ...bind([]), bind: (...a) => bind(a) }; },
      batch(stmts) { db.exec("BEGIN"); try { const out = stmts.map((s) => s.all()); db.exec("COMMIT"); return out; } catch (e) { db.exec("ROLLBACK"); throw e; } } };
    const kv = new KV(), r2 = new R2(), calls = { assets: 0 };
    const env = Object.assign({ SALT_LEDGER: d1, SALT_QUEUE: kv, REQUIRE_ACCESS: "0", BACKUP_PUBLIC_JWK: J(pj),
      ASSETS: { fetch: async () => { calls.assets++; return new Response("{}", { status: 404 }); } } }, vapid);
    if (withBucket) env.BACKUP = r2;
    return { env, kv, r2, calls };
  };
  const tick = async (env, cron, iso) => {
    const waits = [], realL = console.log, logs = [], realF = globalThis.fetch, hit = [];
    console.log = (...x) => logs.push(x.join(" "));
    globalThis.fetch = async (u) => { hit.push(String(u)); return new Response("", { status: 201 }); };
    try { await desk.scheduled({ cron, scheduledTime: Date.parse(iso) }, env, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits); }
    finally { console.log = realL; globalThis.fetch = realF; }
    return { logs, pushes: hit.filter((u) => u.startsWith("https://push.example/")) };
  };

  /* A. THE BACKUP'S OWN CRON RUNS THE BACKUP AND NOTHING ELSE */
  ok(B.BACKUP_CRON === "30 18 * * *" && !B.BACKUP_CRON.startsWith("0 1 "), "the backup's cron is 18:30 UTC, 02:30 in Kuala Lumpur, and is not the 09:00 digest's: " + B.BACKUP_CRON);
  const a = await world();
  const ra = await tick(a.env, B.BACKUP_CRON, "2026-10-24T18:30:00Z");
  const last = await a.kv.get(B.BACKUP_LAST, "json");
  ok(a.r2.m.has("backup/2026-10-25.json") && last && last.ok === true && ra.logs.some((l) => /^backup: .*"ok":true/.test(l)),
    "the backup cron files the night's object, records it and logs it: " + J({ keys: [...a.r2.m.keys()], last, logs: ra.logs.slice(0, 3) }));
  ok(a.calls.assets === 0, "and runs none of the every-minute work: the minute's read of the build id never happens (" + a.calls.assets + " reads)");
  const b = await world();
  await tick(b.env, "* * * * *", "2026-10-24T18:30:00Z");
  ok(b.r2.puts === 0 && !(await b.kv.get(B.BACKUP_LAST)), "the every-minute cron never runs the backup, even at 18:30 UTC, even with a bucket bound");
  const c = await world(false);
  const rc = await tick(c.env, B.BACKUP_CRON, "2026-10-24T18:30:00Z");
  ok(rc.logs.some((l) => /backup: .*skipped.*no bucket bound/.test(l)) && !(await c.kv.get(B.BACKUP_LAST)) && c.calls.assets === 0,
    "with no bucket bound the backup cron says so in the log, records nothing and runs nothing else: " + J(rc.logs.slice(0, 3)));

  /* A2. M1 (02 Dec 2026): THE ORDERS HAVE AN HOURLY CRON OF THEIR OWN, WHICH RUNS THEM AND NOTHING ELSE */
  /* the Counter stamps its dump with its own clock as it answers; the Desk checks that against its own clock as the answer arrives */
  const counterAt = () => ({ calls: 0, async fetch(url) {
    if (!/\/desk\/orders\/dump$/.test(String(url))) return Response.json({ ok: false, error: "not here" }, { status: 404 });
    this.calls++;
    return Response.json({ ok: true, v: 1, kind: "orderbook-dump", at: new Date().toISOString(), frozen: false, schema: [], tables: [
    { name: "ev", sql: "CREATE TABLE ev (seq INTEGER PRIMARY KEY)", cols: ["seq"], rows: [[1]] }, { name: "meta", sql: "CREATE TABLE meta (k TEXT PRIMARY KEY)", cols: ["k"], rows: [] },
    { name: "ord", sql: "CREATE TABLE ord (oid TEXT PRIMARY KEY)", cols: ["oid"], rows: [["o1"]] }] }); } });
  const withRoad = async () => { const w = await world(); Object.assign(w.env, { STMT_SITE: counterAt(), STMT_DESK_KEY: "desk-key" }); return w; };
  ok(B.ORDEREXPORT_CRON === "20 * * * *" && ![B.BACKUP_CRON, "* * * * *", "0 1 * * *"].includes(B.ORDEREXPORT_CRON),
    "the orders' cron is minute 20 of every hour, off the Counter's hourly chase at minute 0, and is none of the Desk's other three: " + B.ORDEREXPORT_CRON);
  const o = await withRoad();
  const ro = await tick(o.env, B.ORDEREXPORT_CRON, "2026-10-24T16:20:00Z");
  const olast = await o.kv.get(B.ORDEREXPORT_LAST, "json");
  ok(o.r2.m.has("orderexport/2026-10-25.json") && olast && olast.ok === true && ro.logs.some((l) => /^order export: .*"ok":true/.test(l)) && o.env.STMT_SITE.calls === 1,
    "the orders' cron files the hour's object under the Kuala Lumpur day, records it and logs it: " + J({ keys: [...o.r2.m.keys()], olast, logs: ro.logs.slice(0, 3) }));
  ok(o.calls.assets === 0 && ![...o.r2.m.keys()].some((k) => k.startsWith("backup/")) && !(await o.kv.get(B.BACKUP_LAST)),
    "and runs none of the every-minute work and not the night's backup: " + J({ assets: o.calls.assets, keys: [...o.r2.m.keys()] }));
  const om = await withRoad();
  await tick(om.env, "* * * * *", "2026-10-24T16:20:00Z");
  const ob = await withRoad();
  await tick(ob.env, B.BACKUP_CRON, "2026-10-24T18:30:00Z");
  ok(om.env.STMT_SITE.calls === 0 && !(await om.kv.get(B.ORDEREXPORT_LAST)) && ob.env.STMT_SITE.calls === 0 && !(await ob.kv.get(B.ORDEREXPORT_LAST)),
    "the every-minute cron at minute 20 and the night's backup cron never ask the Counter for its orders");

  /* B. THE MORNING DIGEST HEARS OF A BACKUP THAT FAILED OR STOPPED */
  /* since M1 the orders' export is bound and had a good hour 40 minutes ago unless a case says otherwise, so each case speaks of one thing */
  const ORDERS_FRESH = { ok: true, at: "2026-10-25T00:20:05Z" };
  const digest = async (record, withBucket = true, orders = ORDERS_FRESH, road = true) => {
    const w = await world(withBucket);
    if (road) Object.assign(w.env, { STMT_SITE: { fetch: async () => new Response("{}", { status: 404 }) }, STMT_DESK_KEY: "desk-key" });
    await w.kv.put("push:aa11", J({ endpoint: "https://push.example/his-phone" }));
    if (record) await w.kv.put(B.BACKUP_LAST, J(record));
    if (orders) await w.kv.put(B.ORDEREXPORT_LAST, J(orders));
    return tick(w.env, "0 1 * * *", "2026-10-25T01:00:00Z");
  };
  const fresh = { ok: true, at: "2026-10-24T18:30:05Z" }, stale = { ok: true, at: "2026-10-23T02:00:00Z" }, failed = { ok: false, at: "2026-10-24T18:30:05Z", error: "R2 said no" };
  const d0 = await digest(fresh), d1 = await digest(stale), d2 = await digest(failed), d3 = await digest(null), d4 = await digest(stale, false);
  ok(d0.pushes.length === 0 && d0.logs.some((l) => /nothing worth saying/.test(l)), "a good backup from last night leaves the digest quiet: " + J(d0.logs.slice(0, 3)));
  ok(d1.pushes.length === 1 && d1.logs.some((l) => /backup alarm: .*36 hours/.test(l)), "a backup more than 36 hours old makes the digest worth sending: " + J(d1.logs.slice(0, 3)));
  ok(d2.pushes.length === 1 && d2.logs.some((l) => /backup alarm: the last backup failed: R2 said no/.test(l)), "a failed backup makes the digest worth sending, and the log says why");
  ok(d3.pushes.length === 1 && d3.logs.some((l) => /never run/.test(l)), "a bucket with no record yet makes the digest worth sending: it has never run");
  ok(d4.pushes.length === 0, "with no bucket bound the digest says nothing of backups, however old the record: nothing was promised");

  /* B2. M1 (02 Dec 2026): THE MORNING DIGEST HEARS OF THE ORDERS' EXPORT WHEN AN HOUR FAILED OR IT STOPPED; a good backup throughout */
  const said = (d, re) => d.pushes.length === 1 && d.logs.some((l) => re.test(l));
  const o1 = await digest(fresh, true, { ok: true, at: "2026-10-25T00:00:05Z" }), o4 = await digest(fresh, true, { ok: true, at: "2026-10-24T21:59:00Z" });
  ok(o1.pushes.length === 0 && d0.pushes.length === 0, "a good hour within the last three leaves the digest quiet: " + J(o1.logs.slice(0, 3)));
  ok(said(o4, /^order export alarm: the last good order export is more than 3 hours old$/),
    "a last good hour more than three hours old makes the digest worth sending, so an hourly job that stops is heard of at the next 09:00: " + J(o4.logs.slice(0, 3)));
  const oF = await digest(fresh, true, { ok: false, at: "2026-10-25T00:20:05Z", error: "the Counter answered http 503" });
  const oS = await digest(fresh, true, { ok: false, skipped: true, at: "2026-10-25T00:20:05Z", why: "no road to the Counter" });
  const oN = await digest(fresh, true, null), oR = await digest(fresh, true, ORDERS_FRESH, false), oT = await digest(fresh, true, { ok: true, at: "an hour ago" });
  ok(said(oF, /^order export alarm: the last order export failed: the Counter answered http 503$/) && said(oS, /^order export alarm: the last order export failed: no road to the Counter$/),
    "a failed hour, or one skipped, makes the digest worth sending, and the log says why, in the job's own words: " + J([oF.logs.slice(0, 2), oS.logs.slice(0, 2)]));
  ok(said(oN, /^order export alarm: the order export has never run$/) && said(oR, /^order export alarm: the order export has no road to the Counter$/),
    "a bucket with no record makes it worth sending, and so does a Desk with no road to the Counter, whatever good record it holds: " + J([oN.logs.slice(0, 2), oR.logs.slice(0, 2)]));
  ok(said(oT, /more than 3 hours old/), "a good record whose time does not read is stale, never fresh: " + J(oT.logs.slice(0, 2)));
  const oB = await digest(fresh, false, { ok: false, at: "2026-10-20T00:20:05Z", error: "x" }, false);
  ok(oB.pushes.length === 0, "with no bucket bound the digest says nothing of the orders: nothing was promised");
  const qv = { get: async (k) => (k === B.ORDEREXPORT_LAST ? { ok: true, at: "2026-10-25T00:20:05Z" } : null) };
  const noKey = await B.orderExportAlarm({ BACKUP: {}, SALT_QUEUE: qv, STMT_SITE: {}, STMT_DESK_KEY: "desk-key" }, new Date("2026-10-25T01:00:00Z"));
  const allSet = await B.orderExportAlarm({ BACKUP: {}, SALT_QUEUE: qv, STMT_SITE: {}, STMT_DESK_KEY: "desk-key", BACKUP_PUBLIC_JWK: "{}" }, new Date("2026-10-25T01:00:00Z"));
  ok(noKey === "the order export has no public key to seal with" && allSet === null, "a bucket with no public key is said, whatever good record KV holds: " + J([noKey, allSet]));

  /* B3. M1, finding of 02 Dec 2026: AN HOUR THAT FAILED OR FELL IS HEARD OF AT THE NEXT 09:00, HOWEVER MANY GOOD HOURS FOLLOW IT. The hours
     run through the Desk's own cron against a Counter whose book holds n orders and n events, or is down; the digest is 09:00 on 25 Oct. */
  const hours = async (steps) => {
    const w = await world(), site = { n: 0, async fetch() {
      if (site.n === "down") return new Response("", { status: 503 });
      const rows = Array.from({ length: site.n }, (_, i) => [i + 1]);
      return Response.json({ ok: true, v: 1, kind: "orderbook-dump", at: new Date().toISOString(), frozen: false, schema: [], tables: [
        { name: "ev", sql: "CREATE TABLE ev (seq INTEGER PRIMARY KEY)", cols: ["seq"], rows }, { name: "meta", sql: "CREATE TABLE meta (k TEXT PRIMARY KEY)", cols: ["k"], rows: [] },
        { name: "ord", sql: "CREATE TABLE ord (oid TEXT PRIMARY KEY)", cols: ["oid"], rows: rows.map((r) => ["o" + r[0]]) }] }); } };
    Object.assign(w.env, { STMT_SITE: site, STMT_DESK_KEY: "desk-key" });
    await w.kv.put("push:aa11", J({ endpoint: "https://push.example/his-phone" }));
    await w.kv.put(B.BACKUP_LAST, J(fresh));
    for (const [iso, n] of steps) { site.n = n; await tick(w.env, B.ORDEREXPORT_CRON, iso); }
    return Object.assign(await tick(w.env, "0 1 * * *", "2026-10-25T01:00:00Z"), { w });
  };
  const alarmOf = (d) => (d.logs.find((l) => /^order export alarm: /.test(l)) || "").replace(/^order export alarm: /, "");
  /* the fall refused at 10:20, every hour to 23:20 refused, and from 00:20 the next day the fallen book filed as good hours */
  const hA = await hours([["2026-10-24T01:20:00Z", 100], ["2026-10-24T02:20:00Z", 5], ["2026-10-24T15:20:00Z", 5], ["2026-10-24T16:20:00Z", 5], ["2026-10-25T00:20:00Z", 5]]);
  const metaA = hA.w.r2.meta && hA.w.r2.meta.get("orderexport/2026-10-24.json");
  ok(hA.pushes.length === 1 && /^an order export (failed|filed a fall) at /.test(alarmOf(hA)) && metaA && metaA.ord === "100",
    "a book that fell at 10:20 and was filed as good hours from 00:20 the next day still makes the 09:00 digest worth sending, and the copy from before the fall stays: " + J({ alarm: alarmOf(hA), kept: metaA }));
  /* the fall refused at 10:20 and the book back at 11:20, then good hours to 08:20: only the fault can speak */
  const hB = await hours([["2026-10-24T01:20:00Z", 100], ["2026-10-24T02:20:00Z", 5], ["2026-10-24T03:20:00Z", 100], ["2026-10-24T16:20:00Z", 100], ["2026-10-25T00:20:00Z", 100]]);
  /* the down hour is 09:20, the first after a digest, so its fault is 23h40m old at the next: the window's lower edge (Fable re-check, 02 Dec 2026) */
  const hB2 = await hours([["2026-10-24T01:20:00Z", "down"], ["2026-10-24T02:20:00Z", 100], ["2026-10-25T00:20:00Z", 100]]);
  ok(said(hB, /^order export alarm: an order export failed at 24 Oct 2026 10:20 MYT: the order book holds 95 fewer orders than this day's earlier copy; the earlier copy kept$/)
    && said(hB2, /^order export alarm: an order export failed at 24 Oct 2026 09:20 MYT: the Counter answered http 503$/),
    "an hour refused for a fall, or failed, with good hours after it, is still said at the next 09:00, with its Kuala Lumpur time and its reason: " + J([alarmOf(hB), alarmOf(hB2)]));
  /* good to 23:20, the book fallen at 00:20 the next day, the day's first hour */
  const hC = await hours([["2026-10-24T15:20:00Z", 100], ["2026-10-24T16:20:00Z", 5], ["2026-10-25T00:20:00Z", 5]]);
  ok(said(hC, /^order export alarm: an order export filed a fall at 25 Oct 2026 00:20 MYT: the order book holds 95 fewer orders than the copy of 24 Oct 2026; this hour filed all the same, that copy kept$/),
    "a fall first seen at the day's first hour, across midnight, is filed and said at the next 09:00: " + J(alarmOf(hC)));
  /* M1, Opus re-check of 02 Dec 2026: A FALL IS NOT HIDDEN BY A FAILED HOUR AFTER IT. A fall filed at 00:20, a 503 at 03:20, good at 08:20;
     and a fall refused at 10:20, good at 11:20, a 503 at 15:20, good hours to 08:20. Each digest names the fall first, then the 503. */
  const hE = await hours([["2026-10-24T15:20:00Z", 100], ["2026-10-24T16:20:00Z", 5], ["2026-10-24T19:20:00Z", "down"], ["2026-10-25T00:20:00Z", 5]]);
  ok(said(hE, /^order export alarm: an order export filed a fall at 25 Oct 2026 00:20 MYT: the order book holds 95 fewer orders than the copy of 24 Oct 2026; this hour filed all the same, that copy kept; and an order export failed at 25 Oct 2026 03:20 MYT: the Counter answered http 503$/),
    "a fall filed at the day's first hour and a failed hour after it are both said at 09:00, the fall first: " + J(alarmOf(hE)));
  const hF = await hours([["2026-10-24T01:20:00Z", 100], ["2026-10-24T02:20:00Z", 5], ["2026-10-24T03:20:00Z", 100], ["2026-10-24T07:20:00Z", "down"], ["2026-10-25T00:20:00Z", 100]]);
  ok(said(hF, /^order export alarm: an order export failed at 24 Oct 2026 10:20 MYT: the order book holds 95 fewer orders than this day's earlier copy; the earlier copy kept; and an order export failed at 24 Oct 2026 15:20 MYT: the Counter answered http 503$/),
    "a fall refused within the day, a good hour, then a failed hour: the 09:00 digest still names the fall, and the failed hour after it: " + J(alarmOf(hF)));
  /* failed at 08:20 on 24 Oct, said by that morning's digest 40 minutes later; good hours since */
  const hD = await hours([["2026-10-24T00:20:00Z", "down"], ["2026-10-24T01:20:00Z", 100], ["2026-10-25T00:20:00Z", 100]]);
  ok(hD.pushes.length === 0 && !alarmOf(hD), "a fault more than 24 hours old, which the morning before already heard, is not said again: " + J(hD.logs.slice(0, 3)));

  /* C. THE CONFIG: THE CRON AND THE BUCKET ARRIVE TOGETHER, OR NOT AT ALL */
  const cfg = JSON.parse(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, ""));
  const hasCron = (cfg.triggers.crons || []).includes(B.BACKUP_CRON), hasBucket = (cfg.r2_buckets || []).some((x) => x.binding === "BACKUP");
  ok(hasCron === hasBucket, "wrangler.jsonc lists the backup cron if and only if it binds the BACKUP bucket: a cron with no bucket logs and does nothing, a bucket with no cron is never written: " + J({ hasCron, hasBucket }));
  const hasOrders = (cfg.triggers.crons || []).includes(B.ORDEREXPORT_CRON);
  ok(hasOrders === hasBucket && hasOrders, "and lists the orders' hourly cron beside that bucket, which their files go into: " + J({ hasOrders, hasBucket }));
}
