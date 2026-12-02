/* src/backup.js: THE NIGHTLY BACKUP OF D1'S DECISIONS (S0b of the Book plan, F9; his word of 25 Oct 2026, "start on S0b backup").
 *
 * D1 holds what git does not: the drafts and their decisions, the pre-approvals, the refusals, the maker requests, the input
 * admissions, and the names and places vault pair. Until this job they were in no export. Once a night the Desk Worker reads those
 * tables in ONE batch (a single transaction, so the dump is one moment, never a row from before a write and a row from after it),
 * seals the lot to a PUBLIC key it holds, and files the ciphertext in R2 under backup/<Kuala Lumpur date>.json. The private half is
 * on his laptop (tools/backup-key.mjs, sealed under the vault passphrase), so nothing on Cloudflare can open a backup, this Worker
 * included, and a leaked bucket reads as noise. The same primitives as a slip (docs/DESK.md, F13): an ephemeral P-256 pair, ECDH,
 * HKDF-SHA-256 (no salt, info "salt-backup v1" so a slip key can never open a backup), AES-GCM-256, {epk, iv, ct} in base64.
 *
 * Not in the dump: entry, state and snapshot (the mirror of git's book, re-seeded at every fold) and the vault's own write gate
 * (flags that would lock a restored database). The newest 30 days stay; the day's key is overwritten if the job runs twice.
 * FAIL CLOSED, AND SAY SO: the object is read back (its size must be what was sent) before the night counts as done, and the result,
 * good or bad, is KV `backup:last`, which the morning digest reads (backupAlarm) so a backup that stops is heard of in a day, not
 * found at a restore. With no bucket or no public key bound the job does nothing and says so; it never invents either.
 * Beside it, sealed to the same key: the Book's own nightly export (S5a) and the Counter's orders, hourly (M1, runOrderExport below).
 * Nothing here imports anything. */
export const BACKUP_TABLES = ["draft", "refused", "preapproval", "maker_request", "input_admission", "input_admission_source",
  "vault_pair", "vault_receipt", "vault_outbox"];
export const BACKUP_CRON = "30 18 * * *";            /* 02:30 in Kuala Lumpur, the quietest hour */
export const BACKUP_KEEP = 30;
export const BACKUP_LAST = "backup:last";
export const BACKUP_STALE_MS = 36 * 3600000;        /* a night missed is heard of at the next morning digest */
export const BACKUP_PREFIX = "backup/";
export const BOOKEXPORT_PREFIX = "bookexport/";
export const BOOKEXPORT_LAST = "bookexport:last";
const INFO = "salt-backup v1";
const ECDH = { name: "ECDH", namedCurve: "P-256" };
const wc = globalThis.crypto;
const b64e = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const b64d = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const jwkPub = (k) => ({ kty: k.kty, crv: k.crv, x: k.x, y: k.y });
const said = (e) => String((e && e.message) || e).replace(/\s+/g, " ").slice(0, 200);   /* a message, never a stack */

async function aes(priv, pubKey) {
  const bits = await wc.subtle.deriveBits({ name: "ECDH", public: pubKey }, priv, 256);
  const hk = await wc.subtle.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
  return wc.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: new TextEncoder().encode(INFO) },
    hk, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
export async function backupSeal(pubJwk, bytes) {
  const eph = await wc.subtle.generateKey(ECDH, true, ["deriveBits"]);
  const key = await aes(eph.privateKey, await wc.subtle.importKey("jwk", jwkPub(pubJwk), ECDH, false, []));
  const iv = wc.getRandomValues(new Uint8Array(12));
  const ct = await wc.subtle.encrypt({ name: "AES-GCM", iv }, key, bytes);
  return { epk: b64e(new Uint8Array(await wc.subtle.exportKey("raw", eph.publicKey))), iv: b64e(iv), ct: b64e(new Uint8Array(ct)) };
}
/* the laptop's half (tools/backup-open.mjs) and the suite's; the Worker never calls it */
export async function backupOpen(privKey, sealed) {
  const key = await aes(privKey, await wc.subtle.importKey("raw", b64d(sealed.epk), ECDH, false, []));
  return new Uint8Array(await wc.subtle.decrypt({ name: "AES-GCM", iv: b64d(sealed.iv) }, key, b64d(sealed.ct)));
}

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

/* every key under the prefix, across the listing's pages, sorted */
async function keysUnder(bucket, prefix) {
  const names = []; let cursor;
  for (;;) {
    const page = await bucket.list({ prefix, cursor });
    for (const o of page.objects || []) names.push(o.key);
    if (!page.truncated) break;
    cursor = page.cursor;
  }
  return names.sort();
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
/* M1 (02 Dec 2026, docs/BACKUP.md): THE COUNTER'S ORDERS, HOURLY. The order book (stmt/orderbook.js, a Durable Object with its own SQLite) had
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
export const ORDEREXPORT_FRESH_MS = 10 * 60000;       /* a dump stamped further than this from the Desk's clock is stale or replayed */
export const ORDEREXPORT_CORE = ["ev", "ord", "meta"]; /* a minimum, not a list: a table added later passes through */
const TABLE_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;         /* the one pattern on both sides: stmt/orderbook.js DUMP_NAME is the same */
const DAY_KEY = /^orderexport\/\d{4}-\d{2}-\d{2}\.json$/;
export const orderExportKeyFor = (now) => ORDEREXPORT_PREFIX + new Date(now.getTime() + 8 * 3600000).toISOString().slice(0, 10) + ".json";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayWords = (ymd) => ymd.slice(8, 10) + " " + MONTHS[+ymd.slice(5, 7) - 1] + " " + ymd.slice(0, 4);
const klWhen = (t) => { const s = new Date(t + 8 * 3600000).toISOString(); return dayWords(s) + " " + s.slice(11, 16) + " MYT"; };

/* a sentence when `d` is not a dump to seal, else null; `now` null skips the clock (the laptop opening an old one) */
export function orderDumpFault(d, now) {
  if (!d || typeof d !== "object" || Array.isArray(d) || d.ok !== true) return "the Counter's answer is not a dump";
  if (d.v !== 1 || d.kind !== "orderbook-dump") return "the dump is not an orderbook-dump v1";
  const t = Date.parse(d.at);
  if (typeof d.at !== "string" || !Number.isFinite(t)) return "the dump carries no time";
  if (now && Math.abs(now.getTime() - t) > ORDEREXPORT_FRESH_MS)
    return t < now.getTime() ? "the dump is " + Math.round((now.getTime() - t) / 60000) + " minutes old" : "the dump is stamped " + Math.round((t - now.getTime()) / 60000) + " minutes ahead of the Desk's clock";
  if (typeof d.frozen !== "boolean") return "the dump does not say whether the book was frozen";
  if (!Array.isArray(d.tables) || !d.tables.length) return "the dump holds no tables";
  const seen = new Set();
  for (const x of d.tables) {
    if (!x || typeof x.name !== "string" || !TABLE_NAME.test(x.name)) return "a table in the dump has no plain name";
    if (seen.has(x.name)) return "the table " + x.name + " is in the dump twice";
    seen.add(x.name);
    if (typeof x.sql !== "string" || !/^CREATE TABLE /i.test(x.sql)) return "the table " + x.name + " carries no CREATE TABLE";
    if (!Array.isArray(x.cols) || !x.cols.length || !x.cols.every((c) => typeof c === "string" && /^[A-Za-z_][A-Za-z0-9_]*$/.test(c))) return "the table " + x.name + " names no plain columns";
    if (!Array.isArray(x.rows) || !x.rows.every((r) => Array.isArray(r) && r.length === x.cols.length)) return "the table " + x.name + " has a row that is not its columns long";
  }
  for (const c of ORDEREXPORT_CORE) if (!seen.has(c)) return "the dump lacks the table " + c;
  if (!Array.isArray(d.schema) || !d.schema.every((s) => s && typeof s.sql === "string" && /^CREATE (UNIQUE )?(INDEX|TRIGGER|VIEW) /i.test(s.sql))) return "the dump's indexes, triggers and views are not a list of CREATE statements";
  return null;
}
/* each table's SHA-256 over [name, sql, cols, rows] as JSON, sealed beside the dump: the laptop recomputes it at open and after the drill */
export async function orderTableHashes(tables) {
  const out = {};
  for (const t of tables) {
    const h = new Uint8Array(await wc.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([t.name, t.sql, t.cols, t.rows]))));
    out[t.name] = Array.from(h, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return out;
}
/* THE FALL GUARD: an emptied or rolled-back order book still answers a good dump, so a dump holding far fewer orders or events than the
   copy before it (more than ORDEREXPORT_FALL_ROWS and more than a tenth) is a fall, read against that copy's metadata. Within a day the
   hour is a failed one and the day's earlier copy stays. The day's first hour (no file for the day yet) is read against the newest earlier
   day's copy and files all the same, so nothing stops past the day, while that copy stays as it is. Either way the hour is
   KV orderexport:fault and orderexport:fell, which the next 09:00 digest says whatever hours follow (finding of 02 Dec 2026: a refusal cleared at the
   Kuala Lumpur day's end was heard of only between 00:20 and 08:20). */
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
async function readCapped(r, cap) {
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
    try { r = await env.STMT_SITE.fetch("https://stmt/desk/orders/dump", { method: "POST", headers: { "X-Stmt-Desk": env.STMT_DESK_KEY } }); }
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

/* M1: the morning digest's question for the orders. Silent with no bucket, as the backup's; else a sentence when a binding the job needs is
   missing (read here, so an old good record cannot hide it), when it never ran, when its last hour failed or was skipped, when its last
   good hour is more than three hours old, or when an hour in the 24 before the digest failed, was skipped or filed a fall, however many
   good hours came after it (orderexport:fault, the newest). A fall in those 24 hours is said first, from its own key (orderexport:fell),
   so a failed hour after it cannot hide it (finding of 02 Dec 2026). It runs hourly, so three hours is two ticks missed, and a stop is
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
