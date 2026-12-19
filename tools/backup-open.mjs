#!/usr/bin/env node
/* tools/backup-open.mjs: OPEN A NIGHTLY BACKUP, AND TURN IT BACK INTO ROWS (S0b of the Book plan). LAPTOP ONLY.
 *
 *   node tools/backup-open.mjs <backup.json>                      what it holds: the night, and each table's row count
 *   node tools/backup-open.mjs <backup.json> --out <file.json>    and the opened tables, as plaintext JSON
 *   node tools/backup-open.mjs <backup.json> --sql <file.sql>     and a restore script: INSERT statements, parents before children
 *   ... --sql <file.sql> --replace                                 the script first DELETES each table, children first
 *   node tools/backup-open.mjs <orderexport.json> [--out <file.json>] [--drill]
 *                                                                  the Counter's orders (M1): each table checked against the hash sealed
 *                                                                  beside it, its name and row count printed; --drill restores the dump into
 *                                                                  a scratch order book and compares every table after
 *
 * <backup.json> is an object from the R2 bucket (npx wrangler r2 object get <bucket>/backup/<date>.json --file <backup.json>).
 * The passphrase is asked for here, hidden, and opens the data home's salt_backupkey.json (tools/backup-key.mjs). THE OUTPUTS ARE
 * PLAINTEXT: the decisions and the vault pair's ciphertext as the database held them. Write them under test\tmp or %TEMP%,
 * never into the repo or a synced folder, and delete them when the drill or the restore is done; an existing file is never
 * overwritten.
 *
 * A RESTORE IS A DRILL FIRST. Run the script against a scratch D1 or a copy (npx wrangler d1 execute <db> --file <file.sql>),
 * compare it with the live tables, and only then, on his word, against the real one. Without --replace the script only inserts, so
 * it fails on the first row that already exists and changes nothing it cannot add; with --replace it is destructive by design.
 * The git mirror (entry, state, snapshot) is not in a backup: a fold re-seeds it. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { slipKeyOpen, promptHidden } from "./seed-vault.mjs";
import { backupOpen, BACKUP_TABLES, orderDumpFault, orderTableHashes } from "../src/backup.js";
import { KEY_FILE } from "./backup-key.mjs";
import { DATA_DIR } from "./book.mjs";

/* the envelope the Worker filed, opened with the private half: {v, at, tables: {name: [rows]}} */
export async function openBackup(privKey, envelope) {
  if (!envelope || envelope.app !== "salt-backup" || envelope.v !== 1) throw new Error("this is not a salt-backup v1 object");
  const plain = JSON.parse(new TextDecoder().decode(await backupOpen(privKey, envelope)));
  if (!plain || plain.v !== 1 || !plain.tables) throw new Error("the backup opened but holds no tables");
  for (const t of BACKUP_TABLES) if (!Array.isArray(plain.tables[t])) throw new Error("the backup holds no table " + t);
  return plain;
}

/* S5a: the Book's own nightly export (src/backup.js runBookExport), sealed to the same key: {v, at, book: {v, stamped, at, rev, base, entries, loads}} */
export async function openBookExport(privKey, envelope) {
  if (!envelope || envelope.app !== "salt-book-export" || envelope.v !== 1) throw new Error("this is not a salt-book-export v1 object");
  const plain = JSON.parse(new TextDecoder().decode(await backupOpen(privKey, envelope)));
  const b = plain && plain.book;
  if (!plain || plain.v !== 1 || !b || !b.base || !b.base.rows || !b.base.state || !Array.isArray(b.entries)) throw new Error("the Book export opened but holds no base or no event log");
  return plain;
}

/* M1 (02 Dec 2026): the Counter's orders, sealed hourly by the Desk (src/backup.js runOrderExport): {v, app, at, hashes, dump}. The dump is
   checked as the Desk checked it (its clock aside: an old file is still a good one), and every table against the hash sealed beside it, so
   a table changed, added or lost since the hour it was taken is named, not opened as good. */
export async function openOrderExport(privKey, envelope) {
  if (!envelope || envelope.app !== "salt-order-export" || envelope.v !== 1) throw new Error("this is not a salt-order-export v1 object");
  const plain = JSON.parse(new TextDecoder().decode(await backupOpen(privKey, envelope)));
  const fault = plain && plain.v === 1 && plain.app === "salt-order-export" && plain.hashes && typeof plain.hashes === "object" ? orderDumpFault(plain.dump, null) : "it holds no dump";
  if (fault) throw new Error("the order export opened but " + fault);
  const names = plain.dump.tables.map((t) => t.name), hashes = await orderTableHashes(plain.dump.tables);
  const off = names.filter((n) => hashes[n] !== plain.hashes[n]).concat(Object.keys(plain.hashes).filter((n) => !names.includes(n)));
  if (off.length) throw new Error("the table(s) " + off.join(", ") + " do not match the hash sealed beside them");
  return plain;
}

/* THE ORDERS' DRILL, laptop only: the dump restored into a scratch order book (the suite's harness: node:sqlite in memory, and an empty env,
   so no KV, no binding and no road out). Each table is made from its own CREATE TABLE, its rows put in in dump order in one transaction, then
   its indexes, triggers and views. The scratch object is asked for its own dump, and every table's hash is compared with the one sealed in
   the export; and for its orders, counted against the rows of ord. No restore road exists on the live Counter: that is M3's.
   ONE STATEMENT EACH (finding of 02 Dec 2026): the file's SQL is run with prepare().run(), which compiles and runs its first statement
   only, never exec(), which runs them all. The seal is to a PUBLIC key and proves nothing of who wrote the file, so a CREATE TABLE
   carrying "; COMMIT; ATTACH DATABASE ..." would otherwise write a file of its choosing on this laptop. A tail so cut off leaves the table's
   own SQL shorter than the export's, so its hash differs and the drill names it. */
/* the prefix of the move-in's marks, which the order book deletes from meta as it is made (One Object M2, second version) */
export const MOVEIN_MARK = "movein:";
export async function orderDrill(plain) {
  const { objectState } = await import("../test/orderbook-harness.mjs");
  const { OrderBook } = await import("../stmt/orderbook.js");
  const d = plain.dump, state = objectState(), db = state.db, q = (n) => "\"" + n + "\"";
  db.exec("BEGIN");
  try {
    for (const t of d.tables) db.prepare(t.sql).run();
    for (const t of d.tables) {
      if (!t.rows.length) continue;
      const st = db.prepare("INSERT INTO " + q(t.name) + " (" + t.cols.map(q).join(", ") + ") VALUES (" + t.cols.map(() => "?").join(", ") + ")");
      for (const r of t.rows) st.run(...r);
    }
    for (const s of d.schema) db.prepare(s.sql).run();
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
  const book = new OrderBook(state, {});
  const again = await (await book.fetch(new Request("https://orderbook/dump", { method: "POST" }))).json();
  if (!again.ok) throw new Error("the scratch order book would not dump: " + again.error);
  const mine = await orderTableHashes(again.tables);
  /* One Object M2, second version (19 Dec 2026, his answer A2): today's book deletes the move-in's three marks as it is made, so an export
     filed before that deploy lists them in meta and the scratch book does not: meta is equal when it is the export's meta with the rows whose
     key starts movein: taken out (the constructor's GLOB 'movein:*'), its rows first held to the hash sealed over them, and any other row of
     meta that differs still fails the drill. M1b's drop
     of `behind` went in the same version, so an export that lists behind, empty or not, restores it as it stands and is compared as any table. */
  const unmarked = async (t) => {
    const k = t.cols.indexOf("k");
    return k < 0 ? null : (await orderTableHashes([{ ...t, rows: t.rows.filter((r) => !String(r[k]).startsWith(MOVEIN_MARK)) }]))[t.name];
  };
  const tables = [];
  for (const t of d.tables)
    tables.push({ name: t.name, rows: t.rows.length, equal: mine[t.name] === plain.hashes[t.name]
      || (t.name === "meta" && (await orderTableHashes([t])).meta === plain.hashes.meta && mine.meta === await unmarked(t)) });
  const extra = again.tables.filter((t) => !(t.name in plain.hashes)).map((t) => ({ name: t.name, rows: t.rows.length }));
  const schemaEqual = JSON.stringify(again.schema) === JSON.stringify(d.schema);
  const ord = (d.tables.find((t) => t.name === "ord") || { rows: [] }).rows.length, answered = book.run("orders", {}).orders.length;
  return { equal: tables.every((t) => t.equal) && extra.every((t) => !t.rows) && schemaEqual && answered === ord, tables, extra, schemaEqual, orders: { ord, answered } };
}

const lit = (v) => {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") { if (!Number.isFinite(v)) throw new Error("a non-finite number cannot be restored"); return String(v); }
  if (typeof v === "boolean") return v ? "1" : "0";
  if (typeof v === "string") return "'" + v.replace(/'/g, "''") + "'";
  throw new Error("a " + typeof v + " cannot be restored");
};

/* the rows as SQL, parents before children (BACKUP_TABLES is in that order); replace deletes first, children first */
export function restoreSql(dump, { replace = false } = {}) {
  const out = ["-- salt-backup restore script for the night of " + dump.at + (replace ? " (REPLACE: deletes every table named below first)" : " (insert only)"), ""];
  if (replace) { for (const t of [...BACKUP_TABLES].reverse()) out.push("DELETE FROM " + t + ";"); out.push(""); }
  for (const t of BACKUP_TABLES)
    for (const row of dump.tables[t]) {
      const cols = Object.keys(row);
      out.push("INSERT INTO " + t + " (" + cols.join(", ") + ") VALUES (" + cols.map((c) => lit(row[c])).join(", ") + ");");
    }
  return out.join("\n") + "\n";
}

async function main() {
  const [file, ...rest] = process.argv.slice(2);
  if (!file || file.startsWith("--")) { console.error("usage: node tools/backup-open.mjs <backup.json> [--out file.json] [--sql file.sql [--replace]] | <orderexport.json> [--out file.json] [--drill]"); process.exit(2); }
  const arg = (flag) => { const i = rest.indexOf(flag); return i < 0 ? null : rest[i + 1]; };
  const outFile = arg("--out"), sqlFile = arg("--sql"), replace = rest.includes("--replace"), drill = rest.includes("--drill");
  for (const f of [outFile, sqlFile].filter(Boolean)) if (existsSync(f)) { console.error("REFUSED: " + f + " exists; this tool never overwrites."); process.exit(1); }
  const keyFile = join(process.env.SALT_DATA || DATA_DIR, KEY_FILE);
  if (!existsSync(keyFile)) { console.error("REFUSED: no backup key at " + keyFile + ". It is minted by tools/backup-key.mjs."); process.exit(1); }
  const pass = process.env.SALT_VAULT_PASS || await promptHidden("vault passphrase (hidden): ");
  if (!pass) { console.error("No terminal to ask, so SET SALT_VAULT_PASS first. It is never stored or printed."); process.exit(2); }
  const key = JSON.parse(readFileSync(keyFile, "utf8"));
  const envelope = JSON.parse(readFileSync(file, "utf8"));
  if (envelope && envelope.app === "salt-book-export") {
    const ex = await openBookExport(await slipKeyOpen(pass, key.vault), envelope), b = ex.book;
    console.log("OPENED: the Book export of " + ex.at + ", version " + b.v + ", revision " + b.rev + ".");
    for (const [c, rows] of Object.entries(b.base.rows)) console.log("  " + c.padEnd(24) + String(rows.length).padStart(7) + " row(s)");
    console.log("  entries (the event log)".padEnd(26) + String(b.entries.length).padStart(5) + ", open " + b.entries.filter((e) => !e.folded_at && !e.voided_at).length + ", folded " + b.entries.filter((e) => e.folded_at).length + ", voided " + b.entries.filter((e) => e.voided_at).length);
    if (outFile) { writeFileSync(outFile, JSON.stringify(ex, null, 1), { flag: "wx" }); console.log("WROTE (plaintext): " + outFile); }
    return;
  }
  /* M1: the Counter's orders. Names and counts only on the screen; the rows go to --out alone */
  if (envelope && envelope.app === "salt-order-export") {
    const ex = await openOrderExport(await slipKeyOpen(pass, key.vault), envelope), d = ex.dump;
    console.log("OPENED: the Counter's orders filed at " + ex.at + (d.frozen ? " (the book was mid move-in, dumped as it stood)" : "") + "; every table matches the hash sealed beside it.");
    for (const t of d.tables) console.log("  " + t.name.padEnd(24) + String(t.rows.length).padStart(7) + " row(s)");
    if (outFile) { writeFileSync(outFile, JSON.stringify(ex, null, 1), { flag: "wx" }); console.log("WROTE (plaintext): " + outFile); }
    if (drill) {
      const r = await orderDrill(ex);
      for (const t of r.tables) if (!t.equal) console.log("  DIFFERS after the restore: " + t.name);
      for (const t of r.extra) if (t.rows) console.log("  came back with rows, though the export has no such table: " + t.name);
      if (!r.schemaEqual) console.log("  the indexes, triggers or views differ after the restore");
      if (r.orders.answered !== r.orders.ord) console.log("  the scratch book answers " + r.orders.answered + " orders where ord holds " + r.orders.ord);
      console.log(r.equal ? "DRILL: restored into a scratch order book; all " + r.tables.length + " tables equal, and it answers " + r.orders.answered + " orders, as ord holds."
        : "DRILL FAILED: the restore is not the export (above).");
      if (!r.equal) process.exitCode = 1;
    }
    return;
  }
  const dump = await openBackup(await slipKeyOpen(pass, key.vault), envelope);
  console.log("OPENED: the backup of " + dump.at + ".");
  for (const t of BACKUP_TABLES) console.log("  " + t.padEnd(24) + String(dump.tables[t].length).padStart(7) + " row(s)");
  if (outFile) { writeFileSync(outFile, JSON.stringify(dump, null, 1), { flag: "wx" }); console.log("WROTE (plaintext): " + outFile); }
  if (sqlFile) { writeFileSync(sqlFile, restoreSql(dump, { replace }), { flag: "wx" }); console.log("WROTE (plaintext): " + sqlFile + (replace ? "  (REPLACE)" : "  (insert only)")); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch((e) => { console.error(e.message); process.exitCode = 1; });
