/* src/backup.js: THE NIGHTLY BACKUP OF D1'S DECISIONS.
 *
 * D1 holds what git does not: the drafts and their decisions, the pre-approvals, the refusals, the maker requests, the input
 * admissions, the names and places vault pair, and his yeses given at Send (own_yes, migrations/0026; its switch, own_yes_mode, is a flag
 * and stays out, as the vault's are). Once a night the Desk Worker reads those
 * tables in ONE batch (a single transaction, so the dump is one moment, never a row from before a write and a row from after it),
 * seals the lot to a PUBLIC key it holds, and files the ciphertext in R2 under backup/<Kuala Lumpur date>.json. The private half is
 * on his laptop (tools/backup-key.mjs, sealed under the vault passphrase), so nothing on Cloudflare can open a backup, this Worker
 * included, and a leaked bucket reads as noise. The same primitives as a slip (docs/DESK.md): an ephemeral P-256 pair, ECDH,
 * HKDF-SHA-256 (no salt, info "salt-backup v1" so a slip key can never open a backup), AES-GCM-256, {epk, iv, ct} in base64.
 *
 * Not in the dump: entry, state and snapshot (the mirror of git's book, re-seeded at every fold) and the vault's own write gate
 * (flags that would lock a restored database). The newest 30 days stay; the day's key is overwritten if the job runs twice.
 * FAIL CLOSED, AND SAY SO: the object is read back (its size must be what was sent) before the night counts as done, and the result,
 * good or bad, is KV `backup:last`, which the morning digest reads (backupAlarm) so a backup that stops is heard of in a day, not
 * found at a restore. With no bucket or no public key bound the job does nothing and says so; it never invents either.
 * Beside it, sealed to the same key: the Book's own nightly export and the Counter's orders, hourly (runOrderExport below).
 * The primitives, the table list and the dump's checks are engine/backup-open.mjs, one copy that this file seals with, the
 * laptop's tool opens with and Salt Admin carries to open a copy on the phone; this file imports that and nothing else. */
import BACKUP_OPEN from "../engine/backup-open.mjs";
import { deskHeaders } from "../stmt/wire.js";
export const { BACKUP_TABLES, backupSeal, backupOpen, ORDEREXPORT_FRESH_MS, ORDEREXPORT_CORE, orderDumpFault, orderTableHashes } = BACKUP_OPEN;
const { jwkPub } = BACKUP_OPEN;
export const BACKUP_CRON = "30 18 * * *";            /* 02:30 in Kuala Lumpur, the quietest hour */
export const BACKUP_KEEP = 30;
export const BACKUP_LAST = "backup:last";
export const BACKUP_STALE_MS = 36 * 3600000;        /* a night missed is heard of at the next morning digest */
export const BACKUP_PREFIX = "backup/";
export const BOOKEXPORT_PREFIX = "bookexport/";
export const BOOKEXPORT_LAST = "bookexport:last";
const said = (e) => String((e && e.message) || e).replace(/\s+/g, " ").slice(0, 200);   /* a message, never a stack */

/* every table in one batch: one transaction, one moment. A statement that did not succeed fails the whole dump. */
export async function dumpTables(db) {
  const out = await db.batch(BACKUP_TABLES.map((t) => db.prepare("SELECT * FROM " + t)));
  if (!Array.isArray(out) || out.length !== BACKUP_TABLES.length) throw new Error("the dump batch answered " + (out && out.length) + " results for " + BACKUP_TABLES.length + " tables");
  const tables = {};
  out.forEach((r, i) => {
    if (!r || r.success === false || !Array.isArray(r.results)) throw new Error("the dump of " + BACKUP_TABLES[i] + " did not succeed");
    tables[BACKUP_TABLES[i]] = r.results;
  });
  return tables;
}

export const backupKeyFor = (now) => BACKUP_PREFIX + new Date(now.getTime() + 8 * 3600000).toISOString().slice(0, 10) + ".json";

function publicKeyOf(env) {
  let k; try { k = JSON.parse(env.BACKUP_PUBLIC_JWK); } catch (e) { throw new Error("BACKUP_PUBLIC_JWK is not JSON"); }
  if (!k || k.kty !== "EC" || k.crv !== "P-256" || typeof k.x !== "string" || typeof k.y !== "string" || "d" in k) throw new Error("BACKUP_PUBLIC_JWK is not a public P-256 key");
  return jwkPub(k);
}

/* every object under the prefix, across the listing's pages: its key, size and time */
async function objectsUnder(bucket, prefix) {
  const found = []; let cursor;
  for (;;) {
    const page = await bucket.list({ prefix, cursor });
    for (const o of page.objects || []) found.push(o);
    if (!page.truncated) break;
    cursor = page.cursor;
  }
  return found;
}
/* every key under the prefix, sorted */
async function keysUnder(bucket, prefix) {
  return (await objectsUnder(bucket, prefix)).map((o) => o.key).sort();
}
async function prune(bucket, keepKey, prefix = BACKUP_PREFIX) {
  const names = await keysUnder(bucket, prefix);
  const drop = names.slice(0, Math.max(0, names.length - BACKUP_KEEP)).filter((k) => k !== keepKey);
  if (drop.length) await bucket.delete(drop);
  return drop.length;
}

export async function runBackup(env, now = new Date()) {
  if (!env.BACKUP || !env.BACKUP_PUBLIC_JWK || !env.SALT_LEDGER) return { ok: false, skipped: true, why: !env.BACKUP ? "no bucket bound" : !env.BACKUP_PUBLIC_JWK ? "no public key set" : "no database bound" };
  const at = now.toISOString();
  try {
    const pub = publicKeyOf(env);
    const tables = await dumpTables(env.SALT_LEDGER);
    const rows = Object.fromEntries(BACKUP_TABLES.map((t) => [t, tables[t].length]));
    const sealed = await backupSeal(pub, new TextEncoder().encode(JSON.stringify({ v: 1, at, tables })));
    const body = JSON.stringify({ v: 1, app: "salt-backup", at, tables: BACKUP_TABLES, rows, ...sealed });
    const bytes = new TextEncoder().encode(body).length, key = backupKeyFor(now);
    await env.BACKUP.put(key, body, { httpMetadata: { contentType: "application/json" }, customMetadata: { at } });
    const head = await env.BACKUP.head(key);
    if (!head || head.size !== bytes) throw new Error("the object read back " + (head ? head.size : "missing") + " bytes, not the " + bytes + " sent");
    const pruned = await prune(env.BACKUP, key);
    const last = { ok: true, at, key, bytes, rows, pruned };
    if (env.SALT_QUEUE) await env.SALT_QUEUE.put(BACKUP_LAST, JSON.stringify(last));
    return last;
  } catch (e) {
    const last = { ok: false, at, error: said(e) };
    try { if (env.SALT_QUEUE) await env.SALT_QUEUE.put(BACKUP_LAST, JSON.stringify(last)); } catch (ignored) { /* the log below still says it */ }
    return last;
  }
}

/* S5a: THE BOOK'S OWN EXPORT, nightly, beside the D1 dump and sealed to the same public key (same primitives, same info string, so tools/backup-open.mjs opens either). Until S5 the
   Book is a copy of git's book plus the entries a tap booked; after it, it is the only copy, and its only other protection is the platform's 30 days of point-in-time recovery.
   The object carries the base as /read?base=1 answers it, the whole event log (every entry, open, folded or voided, as staged), the revision and the last loads. Read back before the
   night counts; the result is KV `bookexport:last`, which the morning digest reads. With no bucket, key or Book bound it does nothing and says so. */
export const bookExportKeyFor = (now) => BOOKEXPORT_PREFIX + new Date(now.getTime() + 8 * 3600000).toISOString().slice(0, 10) + ".json";
export async function runBookExport(env, now = new Date()) {
  if (!env.BACKUP || !env.BACKUP_PUBLIC_JWK || !env.BOOK) return { ok: false, skipped: true, why: !env.BACKUP ? "no bucket bound" : !env.BACKUP_PUBLIC_JWK ? "no public key set" : "no Book bound" };
  const at = now.toISOString();
  try {
    const pub = publicKeyOf(env);
    const r = await env.BOOK.get(env.BOOK.idFromName("book")).fetch(new Request("https://book/export"));
    const book = await r.json();
    if (!r.ok || !book || !book.ok) throw new Error("the Book would not export: " + said((book && book.error) || "HTTP " + r.status));
    const entries = book.entries.length;
    const sealed = await backupSeal(pub, new TextEncoder().encode(JSON.stringify({ v: 1, at, book })));
    const body = JSON.stringify({ v: 1, app: "salt-book-export", at, bookV: book.v, rev: book.rev, entries, ...sealed });
    const bytes = new TextEncoder().encode(body).length, key = bookExportKeyFor(now);
    await env.BACKUP.put(key, body, { httpMetadata: { contentType: "application/json" }, customMetadata: { at } });
    const head = await env.BACKUP.head(key);
    if (!head || head.size !== bytes) throw new Error("the object read back " + (head ? head.size : "missing") + " bytes, not the " + bytes + " sent");
    const pruned = await prune(env.BACKUP, key, BOOKEXPORT_PREFIX);
    const last = { ok: true, at, key, bytes, entries, rev: book.rev, bookV: book.v, pruned };
    if (env.SALT_QUEUE) await env.SALT_QUEUE.put(BOOKEXPORT_LAST, JSON.stringify(last));
    return last;
  } catch (e) {
    const last = { ok: false, at, error: said(e) };
    try { if (env.SALT_QUEUE) await env.SALT_QUEUE.put(BOOKEXPORT_LAST, JSON.stringify(last)); } catch (ignored) { /* the log still says it */ }
    return last;
  }
}
/* THE COUNTER'S ORDERS, HOURLY. The order book (stmt/orderbook.js, a Durable Object with its own SQLite) had
   no copy of ours. At minute 20 of every hour, on a schedule of its own, the Desk asks the Counter for the book's dump over its keyed binding
   (POST https://stmt/desk/orders/dump with STMT_DESK_KEY) and checks it before anything is sealed: a 200; at most ORDEREXPORT_CAP bytes, counted
   as they are read and before any parse; JSON; an orderbook-dump v1 stamped within ten minutes of the Desk's clock as the answer arrives (the
   clock read then, never the cron's scheduled time, so a cron the platform starts late does not refuse a good dump); every table a plain name
   with its CREATE TABLE and rows its columns long; ev, ord and meta among them. It hashes each table, seals the bytes it received to the
   backup's public key (the same primitives and info string, so tools/backup-open.mjs opens it with the same private half), files the lot as
   orderexport/<Kuala Lumpur date>.json, each hour overwriting the day's file, and reads it back for size before the hour counts. The newest
   30 days stay. The result is KV orderexport:last; a failed or skipped hour is also KV orderexport:fault, and a fall also
   orderexport:fell, which no good hour clears, so the next 09:00 digest hears of them however many good hours follow. With no bucket it does nothing; with no public key or no road to the Counter
   it records why and files nothing. NOTHING OF THE ANSWER IS ECHOED: an error is one of this file's own sentences (never a parse message, a
   thrown message or the Counter's body), the clear header holds table names and totals only, and no field of the answer becomes a key or a
   path. */
export const ORDEREXPORT_CRON = "20 * * * *";        /* minute 20: off the Counter's :00 chase, the 18:30 backup and the drafter's quarter-hours */
export const ORDEREXPORT_PREFIX = "orderexport/";
export const ORDEREXPORT_LAST = "orderexport:last";
export const ORDEREXPORT_FAULT = "orderexport:fault";   /* the newest hour that failed, was skipped or filed a fall: {at, error, filed?} */
export const ORDEREXPORT_FELL = "orderexport:fell";     /* the newest hour that refused or filed a fall, which no other fault overwrites */
export const ORDEREXPORT_FAULT_MS = 24 * 3600000;     /* a fault or fall this young is said at 09:00: the newest of each, at the next digest */
export const ORDEREXPORT_CAP = 16 * 1048576;          /* an estimate of what fits the Worker's 128 MB beside the parse, the seal and the base64 */
const DAY_KEY = /^orderexport\/\d{4}-\d{2}-\d{2}\.json$/;
export const orderExportKeyFor = (now) => ORDEREXPORT_PREFIX + new Date(now.getTime() + 8 * 3600000).toISOString().slice(0, 10) + ".json";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayWords = (ymd) => ymd.slice(8, 10) + " " + MONTHS[+ymd.slice(5, 7) - 1] + " " + ymd.slice(0, 4);
const klWhen = (t) => { const s = new Date(t + 8 * 3600000).toISOString(); return dayWords(s) + " " + s.slice(11, 16) + " MYT"; };

/* THE FALL GUARD: an emptied or rolled-back order book still answers a good dump, so a dump holding far fewer orders or events than the
   copy before it (more than ORDEREXPORT_FALL_ROWS and more than a tenth) is a fall, read against that copy's metadata. Within a day the
   hour is a failed one and the day's earlier copy stays. The day's first hour (no file for the day yet) is read against the newest earlier
   day's copy and files all the same, so nothing stops past the day, while that copy stays as it is. Either way the hour is
   KV orderexport:fault and orderexport:fell, which the next 09:00 digest says whatever hours follow, since a refusal can clear at the
   Kuala Lumpur day's end. */
export const ORDEREXPORT_FALL_ROWS = 20;
export function orderFall(meta, rows) {
  if (!meta) return null;
  for (const [t, word] of [["ord", "orders"], ["ev", "events"]]) {
    const was = Number(meta[t]), drop = was - rows[t];
    if (Number.isInteger(was) && drop > ORDEREXPORT_FALL_ROWS && drop > was / 10) return "the order book holds " + drop + " fewer " + word;
  }
  return null;
}
/* the newest earlier day's file and its head, or null: only keys this job writes, so nothing else in the bucket is read as a day */
async function dayBefore(bucket, key) {
  const earlier = (await keysUnder(bucket, ORDEREXPORT_PREFIX)).filter((k) => DAY_KEY.test(k) && k < key);
  if (!earlier.length) return null;
  const k = earlier[earlier.length - 1], head = await bucket.head(k);
  return head ? { day: k.slice(ORDEREXPORT_PREFIX.length, -5), head } : null;
}
/* the body, counted as it is read: past the cap the read is cancelled and nothing is parsed */
export async function readCapped(r, cap) {
  if (+r.headers.get("content-length") > cap) { try { await r.body.cancel(); } catch (e) { /* nothing to read */ } throw new Error("the dump is over the cap of " + cap + " bytes"); }
  if (!r.body) return new Uint8Array(0);
  const reader = r.body.getReader(), parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.byteLength;
    if (n > cap) { try { await reader.cancel(); } catch (e) { /* gone */ } throw new Error("the dump is over the cap of " + cap + " bytes"); }
    parts.push(value);
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.byteLength; }
  return out;
}
/* `now` is the cron's scheduled time (the key, the record, the day); `clock` the Desk's own, read as the answer arrives (the freshness) */
export async function runOrderExport(env, now = new Date(), clock = Date.now) {
  if (!env.BACKUP) return { ok: false, skipped: true, why: "no bucket bound" };
  const at = now.toISOString();
  const record = async (last, fall) => {
    try {
      if (env.SALT_QUEUE) await env.SALT_QUEUE.put(ORDEREXPORT_LAST, JSON.stringify(last));
      if (env.SALT_QUEUE) await env.SALT_QUEUE.put(ORDEREXPORT_FAULT, JSON.stringify({ at, error: last.error || last.why }));
      if (fall && env.SALT_QUEUE) await env.SALT_QUEUE.put(ORDEREXPORT_FELL, JSON.stringify({ at, error: last.error }));
    } catch (ignored) { /* the cron's log line still says it */ }
    return last;
  };
  if (!env.BACKUP_PUBLIC_JWK) return record({ ok: false, skipped: true, at, why: "no public key set" });
  if (!env.STMT_SITE || !env.STMT_DESK_KEY) return record({ ok: false, skipped: true, at, why: "no road to the Counter" });
  try {
    const pub = publicKeyOf(env), t0 = Date.now();
    let r;
    try { r = await env.STMT_SITE.fetch("https://stmt/desk/orders/dump", { method: "POST", headers: deskHeaders(env) }); }
    catch (e) { throw new Error("the Counter did not answer"); }
    if (r.status !== 200) { try { if (r.body) await r.body.cancel(); } catch (e) { /* nothing to read */ } throw new Error("the Counter answered http " + r.status); }
    const text = new TextDecoder().decode(await readCapped(r, ORDEREXPORT_CAP)), ms = Date.now() - t0;
    let dump;
    try { dump = JSON.parse(text); } catch (e) { throw new Error("the Counter's answer was not JSON"); }
    const fault = orderDumpFault(dump, new Date(clock()));
    if (fault) throw new Error(fault);
    const names = dump.tables.map((t) => t.name), rows = Object.fromEntries(dump.tables.map((t) => [t.name, t.rows.length]));
    const dumpAt = new Date(Date.parse(dump.at)).toISOString(), frozen = dump.frozen, hashes = await orderTableHashes(dump.tables);
    dump = null;
    const key = orderExportKeyFor(now), today = await env.BACKUP.head(key);
    let fellSince = null;
    if (today) {
      const fell = orderFall(today.customMetadata, rows);
      if (fell) throw Object.assign(new Error(fell + " than this day's earlier copy; the earlier copy kept"), { fall: true });
    } else {
      const prior = await dayBefore(env.BACKUP, key), fell = prior && orderFall(prior.head.customMetadata, rows);
      if (fell) fellSince = fell + " than the copy of " + dayWords(prior.day) + "; this hour filed all the same, that copy kept";
    }
    /* the bytes the Counter sent, sealed as they came: the plaintext is built around them, not from a second copy of the parse */
    const sealed = await backupSeal(pub, new TextEncoder().encode("{\"v\":1,\"app\":\"salt-order-export\",\"at\":" + JSON.stringify(at) + ",\"hashes\":" + JSON.stringify(hashes) + ",\"dump\":" + text + "}"));
    const body = JSON.stringify({ v: 1, app: "salt-order-export", at, dumpAt, tables: names, rows, ...sealed });
    const bytes = new TextEncoder().encode(body).length;
    await env.BACKUP.put(key, body, { httpMetadata: { contentType: "application/json" }, customMetadata: { at, ord: String(rows.ord), ev: String(rows.ev) } });
    const head = await env.BACKUP.head(key);
    if (!head || head.size !== bytes) throw new Error("the object read back " + (head ? head.size : "missing") + " bytes, not the " + bytes + " sent");
    const pruned = await prune(env.BACKUP, key, ORDEREXPORT_PREFIX);
    const last = { ok: true, at, key, bytes, rows, dumpAt, frozen, ms, pruned };
    if (fellSince && env.SALT_QUEUE) await env.SALT_QUEUE.put(ORDEREXPORT_FAULT, JSON.stringify({ at, error: fellSince, filed: true }));
    if (fellSince && env.SALT_QUEUE) await env.SALT_QUEUE.put(ORDEREXPORT_FELL, JSON.stringify({ at, filed: true, error: fellSince }));
    if (env.SALT_QUEUE) await env.SALT_QUEUE.put(ORDEREXPORT_LAST, JSON.stringify(last));
    return last;
  } catch (e) {
    return record({ ok: false, at, error: said(e) }, !!(e && e.fall));
  }
}

/* the morning digest's question for the orders. Silent with no bucket, as the backup's; else a sentence when a binding the job needs is
   missing (read here, so an old good record cannot hide it), when it never ran, when its last hour failed or was skipped, when its last
   good hour is more than three hours old, or when an hour in the 24 before the digest failed, was skipped or filed a fall, however many
   good hours came after it (orderexport:fault, the newest). A fall in those 24 hours is said first, from its own key (orderexport:fell),
   so a failed hour after it cannot hide it. It runs hourly, so three hours is two ticks missed, and a stop is
   heard of at the next 09:00. */
export const ORDEREXPORT_STALE_MS = 3 * 3600000;
export async function orderExportAlarm(env, now = new Date()) {
  if (!env.SALT_QUEUE || !env.BACKUP) return null;
  const heard = async (k) => {
    let f = null; try { f = await env.SALT_QUEUE.get(k, "json"); } catch (e) { /* unreadable: the rest still speaks */ }
    const ft = f ? Date.parse(f.at) : NaN;
    return Number.isFinite(ft) && now.getTime() - ft <= ORDEREXPORT_FAULT_MS ? "an order export " + (f.filed ? "filed a fall" : "failed") + " at " + klWhen(ft) + ": " + (f.error || "no reason recorded") : null;
  };
  const fall = await heard(ORDEREXPORT_FELL), state = (await orderExportNow(env, now)) || (await heard(ORDEREXPORT_FAULT));
  return [...new Set([fall, state].filter(Boolean))].join("; and ") || null;
}
/* the bindings and the last hour: a sentence, else null */
async function orderExportNow(env, now) {
  if (!env.BACKUP_PUBLIC_JWK) return "the order export has no public key to seal with";
  if (!env.STMT_SITE || !env.STMT_DESK_KEY) return "the order export has no road to the Counter";
  let last = null; try { last = await env.SALT_QUEUE.get(ORDEREXPORT_LAST, "json"); } catch (e) { /* unreadable reads as never run */ }
  if (!last) return "the order export has never run";
  if (!last.ok) return "the last order export failed: " + (last.error || last.why || "no reason recorded");
  const t = Date.parse(last.at);
  if (!Number.isFinite(t) || now.getTime() - t > ORDEREXPORT_STALE_MS) return "the last good order export is more than 3 hours old";
  return null;
}

export async function bookExportAlarm(env, now = new Date()) {
  if (!env.BACKUP || !env.SALT_QUEUE || !env.BOOK) return null;
  let last = null; try { last = await env.SALT_QUEUE.get(BOOKEXPORT_LAST, "json"); } catch (e) { /* unreadable reads as never run */ }
  if (!last) return "the Book export has never run";
  if (!last.ok) return "the last Book export failed: " + last.error;
  if (now.getTime() - Date.parse(last.at) > BACKUP_STALE_MS) return "the last Book export is more than 36 hours old";
  return null;
}

/* the morning digest's question: a sentence when the backup is not as it should be, else null. Quiet until a bucket is bound. */
export async function backupAlarm(env, now = new Date()) {
  if (!env.BACKUP || !env.SALT_QUEUE) return null;
  let last = null; try { last = await env.SALT_QUEUE.get(BACKUP_LAST, "json"); } catch (e) { /* unreadable reads as never run */ }
  if (!last) return "the backup has never run";
  if (!last.ok) return "the last backup failed: " + last.error;
  if (now.getTime() - Date.parse(last.at) > BACKUP_STALE_MS) return "the last backup is more than 36 hours old";
  return null;
}

/* THE PHONE'S ROAD TO A SEALED COPY. Salt Admin lists the copies kept and fetches one, still sealed, through the Counter's keyed maker bridge
   (/_internal/maker/backups and /_internal/maker/backup/<kind>/<date>, src/worker.js), and opens it on the phone with the key file and the
   one unlock (engine/backup-open.mjs). The bucket is bound here alone. A copy leaves as the ciphertext it was filed as: nothing here can
   open one and nothing here writes. The list is each kind's days, sizes and times, newest first, and the public key in service (never a
   private part), so the phone can tell a key file that is not this key. The fetch takes a kind and a date and builds the key from a fixed
   prefix, so no word of the request becomes a path, and a copy over BACKUP_FETCH_CAP is refused unread. */
export const BACKUP_KINDS = { backup: BACKUP_PREFIX, bookexport: BOOKEXPORT_PREFIX, orderexport: ORDEREXPORT_PREFIX };
export const BACKUP_FETCH_CAP = 32 * 1048576;
const BACKUP_DAY = /^\d{4}-\d{2}-\d{2}$/;
export async function backupList(env) {
  if (!env.BACKUP) return { ok: false, status: 503, error: "no bucket bound" };
  let pub = null;
  try { if (env.BACKUP_PUBLIC_JWK) pub = publicKeyOf(env); } catch (e) { pub = null; }
  const kinds = {};
  for (const [kind, prefix] of Object.entries(BACKUP_KINDS)) {
    const days = [];
    for (const o of await objectsUnder(env.BACKUP, prefix)) {
      const day = typeof o.key === "string" && o.key.startsWith(prefix) && o.key.endsWith(".json") ? o.key.slice(prefix.length, -5) : "";
      if (!BACKUP_DAY.test(day)) continue;
      const t = o.uploaded instanceof Date ? o.uploaded.getTime() : Date.parse(o.uploaded);
      days.push({ date: day, bytes: Number.isFinite(o.size) ? o.size : null, uploaded: Number.isFinite(t) ? new Date(t).toISOString() : null });
    }
    days.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    kinds[kind] = days.slice(0, BACKUP_KEEP);
  }
  return { ok: true, pub, kinds };
}
export async function backupFetch(env, kind, date) {
  const answer = (o, status) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  if (!Object.prototype.hasOwnProperty.call(BACKUP_KINDS, kind) || typeof date !== "string" || !BACKUP_DAY.test(date)) return answer({ ok: false, error: "not found" }, 404);
  if (!env.BACKUP) return answer({ ok: false, error: "no bucket bound" }, 503);
  const obj = await env.BACKUP.get(BACKUP_KINDS[kind] + date + ".json");
  if (!obj) return answer({ ok: false, error: "that copy is not kept" }, 404);
  if (!(obj.size <= BACKUP_FETCH_CAP)) { try { if (obj.body) await obj.body.cancel(); } catch (e) { /* nothing read */ } return answer({ ok: false, error: "that copy is over the cap" }, 413); }
  return new Response(obj.body, { status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}
