/* engine/backup-open.mjs: A SEALED COPY OPENED AND CHECKED, ONE COPY.
 *
 * The Desk seals three kinds of copy to one public key (src/backup.js): the D1 decisions nightly (backup/), the Book's own export
 * nightly (bookexport/) and the Counter's orders hourly (orderexport/). The private half is in salt_backupkey.json, sealed under the
 * vault passphrase. The primitives, the three openers and the checks are here once, so a copy opens without the laptop:
 * src/backup.js seals with them, the laptop's tool (tools/backup-open.mjs) opens with them, and Salt Admin carries this file's function as text (stmt/backup-open.js, written by node tools/backupsite.mjs
 * --sync, which the gate checks) to open one copy on the phone with the key file and the one unlock. The same primitives as a slip
 * (docs/DESK.md, F13): an ephemeral P-256 pair, ECDH, HKDF-SHA-256 (no salt, info "salt-backup v1" so a slip key can never open a
 * backup), AES-GCM-256, {epk, iv, ct} in base64.
 *
 * sealedVerdict answers NAMES, COUNTS AND VERDICTS ONLY, never a row, a value or a parse message: what the phone shows is a table of
 * table names, row counts and one word each, and nothing opened leaves the function. Every sentence it throws is its own.
 * Everything here reads only globalThis.crypto, TextEncoder, TextDecoder, btoa and atob, and nothing here imports anything. No
 * backtick and no backslash anywhere in this file: Salt Admin carries it inside its own script. */
const BACKUP_OPEN=(function(){
const INFO = "salt-backup v1";
const ECDH = { name: "ECDH", namedCurve: "P-256" };
const wc = globalThis.crypto;
const b64e = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
/* a plain loop, not Uint8Array.from over the string, which builds a list of every character first: on a phone a copy of 9 MB cost about 220 MB that way */
const b64d = (s) => { const bin = atob(s), out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; };
const jwkPub = (k) => ({ kty: k.kty, crv: k.crv, x: k.x, y: k.y });

async function aes(priv, pubKey) {
  const bits = await wc.subtle.deriveBits({ name: "ECDH", public: pubKey }, priv, 256);
  const hk = await wc.subtle.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
  return wc.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: new TextEncoder().encode(INFO) },
    hk, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function backupSeal(pubJwk, bytes) {
  const eph = await wc.subtle.generateKey(ECDH, true, ["deriveBits"]);
  const key = await aes(eph.privateKey, await wc.subtle.importKey("jwk", jwkPub(pubJwk), ECDH, false, []));
  const iv = wc.getRandomValues(new Uint8Array(12));
  const ct = await wc.subtle.encrypt({ name: "AES-GCM", iv }, key, bytes);
  return { epk: b64e(new Uint8Array(await wc.subtle.exportKey("raw", eph.publicKey))), iv: b64e(iv), ct: b64e(new Uint8Array(ct)) };
}
/* the laptop's half, the phone's and the suite's; the Worker never calls it */
async function backupOpen(privKey, sealed) {
  const key = await aes(privKey, await wc.subtle.importKey("raw", b64d(sealed.epk), ECDH, false, []));
  return new Uint8Array(await wc.subtle.decrypt({ name: "AES-GCM", iv: b64d(sealed.iv) }, key, b64d(sealed.ct)));
}

/* D1's decisions, parents before children (a restore inserts in this order) */
const BACKUP_TABLES = ["draft", "refused", "preapproval", "maker_request", "input_admission", "input_admission_source",
  "vault_pair", "vault_receipt", "vault_outbox", "own_yes"];
/* a table that joined BACKUP_TABLES after nights were already filed. A night's envelope names, in the clear, the
   tables it held; a LATE table it does not name is not in that night, so opening gives it back empty (listed in absent) and the check on the phone
   says so, where any other table a night lacks is still refused, or Missing, by name */
const LATE = ["own_yes"];

const ORDEREXPORT_FRESH_MS = 10 * 60000;       /* a dump stamped further than this from the Desk's clock is stale or replayed */
const ORDEREXPORT_CORE = ["ev", "ord", "meta"]; /* a minimum, not a list: a table added later passes through */
const TABLE_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;         /* the one pattern on both sides: stmt/orderbook.js DUMP_NAME is the same */

/* a sentence when d is not a dump to seal, else null; a null now skips the clock (the laptop opening an old one) */
function orderDumpFault(d, now) {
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
async function orderTableHashes(tables) {
  const out = {};
  for (const t of tables) {
    const h = new Uint8Array(await wc.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([t.name, t.sql, t.cols, t.rows]))));
    out[t.name] = Array.from(h, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return out;
}

/* the envelope the Worker filed, opened with the private half: {v, at, tables: {name: [rows]}} */
async function openBackup(privKey, envelope) {
  if (!envelope || envelope.app !== "salt-backup" || envelope.v !== 1) throw new Error("this is not a salt-backup v1 object");
  const plain = JSON.parse(new TextDecoder().decode(await backupOpen(privKey, envelope)));
  if (!plain || plain.v !== 1 || !plain.tables) throw new Error("the backup opened but holds no tables");
  const held = Array.isArray(envelope.tables) ? envelope.tables : null, absent = [];
  for (const t of BACKUP_TABLES) {
    if (Array.isArray(plain.tables[t])) continue;
    if (held && !held.includes(t) && LATE.includes(t)) { plain.tables[t] = []; absent.push(t); continue; }
    throw new Error("the backup holds no table " + t);
  }
  plain.absent = absent;
  return plain;
}

/* S5a: the Book's own nightly export (src/backup.js runBookExport), sealed to the same key: {v, at, book: {v, stamped, at, rev, base, entries, loads}} */
async function openBookExport(privKey, envelope) {
  if (!envelope || envelope.app !== "salt-book-export" || envelope.v !== 1) throw new Error("this is not a salt-book-export v1 object");
  const plain = JSON.parse(new TextDecoder().decode(await backupOpen(privKey, envelope)));
  const b = plain && plain.book;
  if (!plain || plain.v !== 1 || !b || !b.base || !b.base.rows || !b.base.state || !Array.isArray(b.entries)) throw new Error("the Book export opened but holds no base or no event log");
  return plain;
}

/* the Counter's orders, sealed hourly by the Desk (src/backup.js runOrderExport): {v, app, at, hashes, dump}. The dump is
   checked as the Desk checked it (its clock aside: an old file is still a good one), and every table against the hash sealed beside it, so
   a table changed, added or lost since the hour it was taken is named, not opened as good. */
async function openOrderExport(privKey, envelope) {
  if (!envelope || envelope.app !== "salt-order-export" || envelope.v !== 1) throw new Error("this is not a salt-order-export v1 object");
  const plain = JSON.parse(new TextDecoder().decode(await backupOpen(privKey, envelope)));
  const fault = plain && plain.v === 1 && plain.app === "salt-order-export" && plain.hashes && typeof plain.hashes === "object" ? orderDumpFault(plain.dump, null) : "it holds no dump";
  if (fault) throw new Error("the order export opened but " + fault);
  const names = plain.dump.tables.map((t) => t.name), hashes = await orderTableHashes(plain.dump.tables);
  const off = names.filter((n) => hashes[n] !== plain.hashes[n]).concat(Object.keys(plain.hashes).filter((n) => !names.includes(n)));
  if (off.length) throw new Error("the table(s) " + off.join(", ") + " do not match the hash sealed beside them");
  return plain;
}

/* one sealed copy, any of the three kinds, opened with the private key and answered as
   {kind, at, ok, tables: [{name, rows, check, ok}], entries, rev, revOk}: a table's name, its row count and one word, and for the
   Book its entries, its revision and whether the revision matches the header. Never a row. Orders: every table against the hash sealed beside it and the count in the clear header, and a
   table the hashes or the header name that the dump lacks is Missing. Decisions: every table the Desk dumps, counted against the
   header. Book: the event log and the revision against the header, and each collection of the base counted. A thrown sentence is
   this function's own (verdict: true on the error); an unknown copy, a key that does not open it and a copy that opens but is not
   whole are each told apart. */
const KINDS = { "salt-backup": "backup", "salt-book-export": "bookexport", "salt-order-export": "orderexport" };
const said = (m) => Object.assign(new Error(m), { verdict: true });
const whole = (why) => said("Opened, but not a whole copy: " + why + ".");
const count = (n) => (Number.isInteger(n) && n >= 0 ? n : null);
const named = (n) => typeof n === "string" && TABLE_NAME.test(n);
async function sealedVerdict(privKey, envelope) {
  const e = envelope && typeof envelope === "object" && !Array.isArray(envelope) ? envelope : null;
  const kind = e && e.v === 1 && Object.prototype.hasOwnProperty.call(KINDS, e.app) ? KINDS[e.app] : null;
  if (!kind || typeof e.epk !== "string" || typeof e.iv !== "string" || typeof e.ct !== "string") throw said("That is not a sealed copy.");
  let bytes;
  try { bytes = await backupOpen(privKey, e); } catch (x) { throw said("This key did not open that copy."); }
  let plain;
  try { plain = JSON.parse(new TextDecoder().decode(bytes)); } catch (x) { throw whole("it is not JSON"); }
  bytes = null;
  if (!plain || typeof plain !== "object" || plain.v !== 1) throw whole("it is not a v1 copy");
  const t = Date.parse(plain.at), at = typeof plain.at === "string" && Number.isFinite(t) ? new Date(t).toISOString() : null;
  const head = e.rows && typeof e.rows === "object" ? e.rows : {};
  const tables = [];
  let entries = null, rev = null, revOk = true;
  if (kind === "backup") {
    if (!plain.tables || typeof plain.tables !== "object") throw whole("it holds no tables");
    for (const n of BACKUP_TABLES) {
      const rows = Array.isArray(plain.tables[n]) ? plain.tables[n].length : null, want = count(head[n]);
      if (rows === null && LATE.includes(n) && Array.isArray(e.tables) && !e.tables.includes(n)) { tables.push({ name: n, rows: null, check: "Not in that night", ok: true }); continue; }
      tables.push(rows === null ? { name: n, rows: null, check: "Missing", ok: false }
        : { name: n, rows, check: want === rows ? "Count matches" : "Count differs", ok: want === rows });
    }
    const extra = Object.keys(plain.tables).filter((n) => !BACKUP_TABLES.includes(n));
    for (const n of extra.filter(named)) tables.push({ name: n, rows: Array.isArray(plain.tables[n]) ? plain.tables[n].length : null, check: "Not expected", ok: false });
    if (extra.some((n) => !named(n))) tables.push({ name: "(no plain name)", rows: null, check: "Not expected", ok: false });
  } else if (kind === "bookexport") {
    const b = plain.book;
    if (!b || typeof b !== "object" || !b.base || !b.base.rows || typeof b.base.rows !== "object" || !b.base.state || !Array.isArray(b.entries)) throw whole("it holds no base or no event log");
    entries = b.entries.length;
    rev = count(b.rev);
    revOk = rev !== null && count(e.rev) === rev;
    const wantE = count(e.entries);
    tables.push({ name: "entries", rows: entries, check: wantE === entries ? "Count matches" : "Count differs", ok: wantE === entries });
    const cols = Object.keys(b.base.rows).sort();
    for (const n of cols.filter(named)) {
      const rows = Array.isArray(b.base.rows[n]) ? b.base.rows[n].length : null;
      tables.push({ name: n, rows, check: rows === null ? "Not a list" : "Counted", ok: rows !== null });
    }
    if (cols.some((n) => !named(n))) tables.push({ name: "(no plain name)", rows: null, check: "Not expected", ok: false });
  } else {
    const fault = plain.app === "salt-order-export" && plain.hashes && typeof plain.hashes === "object" && !Array.isArray(plain.hashes) ? orderDumpFault(plain.dump, null) : "it holds no dump";
    if (fault) throw whole(fault);
    const names = plain.dump.tables.map((x) => x.name), hashes = await orderTableHashes(plain.dump.tables);
    for (const x of plain.dump.tables) {
      const rows = x.rows.length, want = count(head[x.name]);
      const sealedOk = hashes[x.name] === plain.hashes[x.name], countOk = !(x.name in head) || want === rows;
      tables.push({ name: x.name, rows, check: !sealedOk ? "Differs" : !countOk ? "Count differs" : "Matches", ok: sealedOk && countOk });
    }
    const listed = Object.keys(plain.hashes).concat(Array.isArray(e.tables) ? e.tables : []);
    const lost = listed.filter((n, i) => !names.includes(n) && listed.indexOf(n) === i);
    for (const n of lost.filter(named)) tables.push({ name: n, rows: null, check: "Missing", ok: false });
    if (lost.some((n) => !named(n))) tables.push({ name: "(no plain name)", rows: null, check: "Missing", ok: false });
  }
  return { kind, at, ok: revOk && tables.length > 0 && tables.every((x) => x.ok), tables, entries, rev, revOk };
}

return { INFO, ECDH, jwkPub, aes, backupSeal, backupOpen, BACKUP_TABLES, ORDEREXPORT_FRESH_MS, ORDEREXPORT_CORE, TABLE_NAME, orderDumpFault,
  orderTableHashes, openBackup, openBookExport, openOrderExport, sealedVerdict };
})();
export default BACKUP_OPEN;
export const { INFO, ECDH, jwkPub, aes, backupSeal, backupOpen, BACKUP_TABLES, ORDEREXPORT_FRESH_MS, ORDEREXPORT_CORE, TABLE_NAME, orderDumpFault,
  orderTableHashes, openBackup, openBookExport, openOrderExport, sealedVerdict } = BACKUP_OPEN;
