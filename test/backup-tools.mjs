/* test/backup-tools.mjs: S0b of the Book plan. THE LAPTOP'S HALF: the key that opens a backup, and the drill that turns one back
 * into rows (tools/backup-key.mjs, tools/backup-open.mjs).
 *
 * The drill is the point: a real migrated SQLite is filled, backed up through the real Worker code to a fake bucket, opened with the
 * key the tool minted, turned into a restore script, and the script is run into a second, empty, migrated SQLite. Every table must come
 * back identical, including a value with quotes, a line break, an accent and a null. Every check was proved red by its own mutation
 * (test/backup-tools.mutations.json, run with tools/section.mjs). Every code, name and word here is invented. */
import { DatabaseSync } from "node:sqlite";
import { existsSync, readFileSync, readdirSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { signIns } from "./signins-harness.mjs";

class KV { constructor() { this.m = new Map(); } async put(k, v) { this.m.set(k, v); } async get(k, t) { if (!this.m.has(k)) return null; const r = this.m.get(k); return t === "json" ? JSON.parse(r) : r; } }
class R2 {
  constructor() { this.m = new Map(); }
  async put(k, b) { this.m.set(k, b); }
  async head(k) { const b = this.m.get(k); return b === undefined ? null : { size: new TextEncoder().encode(b).length }; }
  async list({ prefix = "" } = {}) { return { objects: [...this.m.keys()].filter((k) => k.startsWith(prefix)).sort().map((key) => ({ key })), truncated: false }; }
  async delete() {}
}

export async function run({ ok }) {
  const K = await import("../tools/backup-key.mjs"), O = await import("../tools/backup-open.mjs"), B = await import("../src/backup.js");
  const { vaultEncrypt, slipKeyOpen } = await import("../tools/seed-vault.mjs");
  const J = JSON.stringify, PASS = "a passphrase for the suite only", NOW = new Date("2026-10-24T18:30:00Z");
  const dir = mkdtempSync(join(tmpdir(), "backup-tools-"));
  try {
    /* A. THE KEY */
    const file = await K.mintBackupKey(PASS);
    ok(file.v === 1 && J(Object.keys(file.pub).sort()) === J(["crv", "kty", "x", "y"]) && !("d" in file.pub) && !/"d":/.test(J(file)) && file.vault.ct && file.vault.salt,
      "the key file holds a public half with no private part and the private half only as the passphrase's ciphertext: " + J(Object.keys(file)));
    const priv = await slipKeyOpen(PASS, file.vault);
    let wrongPass = "opened"; try { await slipKeyOpen("not the passphrase", file.vault); } catch (e) { wrongPass = "refused"; }
    ok(priv && priv.type === "private" && wrongPass === "refused", "the sealed private half opens with the passphrase and with nothing else");
    const probe = crypto.getRandomValues(new Uint8Array(40)), back = await B.backupOpen(priv, await B.backupSeal(file.pub, probe));
    ok(Buffer.compare(Buffer.from(back), Buffer.from(probe)) === 0, "a probe sealed to the public half with the backup protocol opens with the unsealed private half");

    /* B. WHAT THE MINT REFUSES */
    const names = await vaultEncrypt(PASS, { "CZ4-MK": "Test Person (Test Place)" });
    const pairOf = (n) => J({ ok: true, revision: 1, names: n, places: names, updated: "2026-10-24T00:00:00.000Z" });
    const dNo = mkdtempSync(join(dir, "no-pair-"));
    const rNo = await K.backupKeyRefusal(PASS, { dir: dNo });
    ok(Array.isArray(rNo) && /no local copy of the vault pair/.test(rNo[0]), "with no local vault pair there is nothing to check the passphrase against, so it refuses: " + J(rNo));
    const dPair = mkdtempSync(join(dir, "pair-")); writeFileSync(join(dPair, "salt_vault_pair.json"), pairOf(names));
    const rBad = await K.backupKeyRefusal("a different passphrase", { dir: dPair });
    ok(Array.isArray(rBad) && /does not open the names vault/.test(rBad[0]), "a passphrase that does not open the names vault is refused, so a typo cannot seal a key nobody can open: " + J(rBad));
    ok((await K.backupKeyRefusal(PASS, { dir: dPair })) === null, "the right passphrase and no key on file goes ahead");
    writeFileSync(join(dPair, K.KEY_FILE), J(file));
    const rHave = await K.backupKeyRefusal(PASS, { dir: dPair });
    ok(Array.isArray(rHave) && /already filed/.test(rHave[0]) && /unreadable/.test(rHave.join(" ")), "a key already on file is never replaced unasked: a new one would leave every backup unreadable: " + J(rHave));
    /* --force alone no longer replaces a key; his typed words go beside it */
    const rForce = await K.backupKeyRefusal(PASS, { dir: dPair, force: true }), rFew = await K.backupKeyRefusal(PASS, { dir: dPair, force: true, yes: "too few" });
    ok(Array.isArray(rForce) && /--yes/.test(rForce[0]) && /unreadable/.test(rForce.join(" ")) && Array.isArray(rFew),
      "--force alone is refused, and so are words of seven characters: a new key needs his own typed words beside it: " + J([rForce, rFew]));
    ok((await K.backupKeyRefusal(PASS, { dir: dPair, force: true, yes: "his own typed words" })) === null, "--force with his typed words goes past that one refusal");

    /* THE KEY IN SERVICE (M1b P5): wrangler.jsonc serves a key and the data home holds no file, so the file is lost or the folder is
       wrong; a new key would leave every backup sealed to the one in service unreadable, so it is refused unless he types his words */
    const dSvc = mkdtempSync(join(dir, "svc-")); writeFileSync(join(dSvc, "salt_vault_pair.json"), pairOf(names));
    const SVC = J(file.pub), rSvc = await K.backupKeyRefusal(PASS, { dir: dSvc, inService: SVC });
    ok(Array.isArray(rSvc) && /serves a backup key/.test(rSvc[0]) && rSvc[0].includes(dSvc) && /lost or the folder is wrong/.test(rSvc.join(" ")) && /off this disk/.test(rSvc.join(" ")),
      "a key in service with no key file is refused, naming the folder, and says to restore the file rather than mint: " + J(rSvc));
    ok((await K.backupKeyRefusal(PASS, { dir: dSvc, inService: SVC, force: true, yes: "his own typed words" })) === null,
      "and only --force with his typed words puts a new key in its place");
    const cfg = readFileSync(fileURLToPath(new URL("../wrangler.jsonc", import.meta.url)), "utf8"), live = K.keyInService(cfg);
    ok(typeof live === "string" && /"crv":"P-256"/.test(live) && K.keyInService('"BACKUP_PUBLIC_JWK": ""') === null && K.keyInService("{}") === null
      && K.keyInService('"BACKUP_PUBLIC_JWK": "\\x41"') !== null,
      "the key in service is read off wrangler.jsonc, an empty or absent one is none, and one that will not parse still counts as a key: " + J([live && live.slice(0, 30)]));
    /* AND THE TOOL READS IT, as he runs it, in a scratch folder: refused with no file; with --force and typed words it mints there */
    const tool = fileURLToPath(new URL("../tools/backup-key.mjs", import.meta.url)), dRun = mkdtempSync(join(dir, "run-"));
    writeFileSync(join(dRun, "salt_vault_pair.json"), pairOf(names));
    const keyRun = (args) => { const r = spawnSync(process.execPath, [tool, ...args], { env: Object.assign({}, process.env, { SALT_DATA: dRun, SALT_VAULT_PASS: PASS }), encoding: "utf8", timeout: 60000 }); return { status: r.status, out: (r.stdout || "") + (r.stderr || "") }; };
    const kr1 = keyRun([]);
    ok(kr1.status === 1 && /serves a backup key/.test(kr1.out) && !existsSync(join(dRun, K.KEY_FILE)),
      "the tool reads the key wrangler.jsonc serves and refuses to mint over it with no key file: " + J([kr1.status, kr1.out.slice(0, 120)]));
    const kr2 = keyRun(["--force", "--yes", "his own typed words"]);
    ok(kr2.status === 0 && /^MINTED/m.test(kr2.out) && existsSync(join(dRun, K.KEY_FILE)),
      "and with --force and his typed words it mints, into the folder it was given: " + J([kr2.status, kr2.out.slice(0, 120)]));

    /* C. THE RESTORE DRILL */
    const migrated = () => {
      const db = new DatabaseSync(":memory:"), m = new URL("../migrations/", import.meta.url);
      for (const f of readdirSync(m).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(new URL(f, m), "utf8"));
      return db;
    };
    const TABLES = B.BACKUP_TABLES, all = (db, t) => db.prepare("SELECT * FROM " + t).all(), same = (a, b) => TABLES.every((t) => J(all(a, t)) === J(all(b, t)));
    const db1 = migrated(), ins = (sql, ...a) => db1.prepare(sql).run(...a);
    const TRICKY = "it's a \"quoted\" line\nand a second line, with an accent: café, and a semicolon; --not a comment";
    ins("INSERT INTO draft(id,status,collection,entry,row,reasoning,drafter,drafted_at,party,qty,total) VALUES (?,?,?,?,?,?,?,?,?,?,?)", "d1", "approved", "sales", J({ n: 1 }), J({ note: TRICKY }), TRICKY, "arith", "2026-10-24T01:00:01Z", null, 2.5, 1234.56);
    ins("INSERT INTO draft(id,status,collection,entry,row,reasoning,drafter,drafted_at) VALUES (?,?,?,?,?,?,?,?)", "d2", "pending", "sales", "{}", "{}", "why", "arith", "2026-10-24T02:00:01Z");
    ins("INSERT INTO refused(id,entry,why,source,seen_at) VALUES (?,?,?,?,?)", "r1", "{}", "twin", "queue", "2026-10-24T03:00:00Z");
    ins("INSERT INTO preapproval(id,order_id,stage,hash,shown,at) VALUES (?,?,?,?,?,?)", "p1", "o-1", "ack", "h1", "{}", "2026-10-24T04:00:00Z");
    ins("INSERT INTO maker_request(id,operation,fingerprint) VALUES (?,?,?)", "m1", "hush", "f1");
    ins("INSERT INTO input_admission(id,fingerprint,resource,amount,snapshot,entry) VALUES (?,?,?,?,?,?)", "a1", "f2", "salt", 5, "s", "{}");
    ins("INSERT INTO input_admission_source(id,source) VALUES (?,?)", "a1", "src1");
    ins("INSERT INTO vault_pair(one,revision,names,places,updated) VALUES (1,?,?,?,?)", 3, J({ v: 1, ct: "AAAA" }), null, "2026-10-24T05:00:00Z");
    ins("INSERT INTO vault_receipt(id,fingerprint,revision,created_at,operation) VALUES (?,?,?,?,?)", "v1", "f3", 3, "2026-10-24T05:00:00Z", "seed");
    ins("INSERT INTO vault_outbox(id,entry) VALUES (?,?)", "v1", "{}");
    ins("INSERT INTO own_yes(id,request,hash,status,why,tapped_by,at,decided_at) VALUES (?,?,?,?,?,?,?,?)", "y1", "own:loan|y1", "a".repeat(64), "applied", null, "Counter Admin", "2026-10-24T06:00:00Z", "2026-10-24T06:00:01Z");
    const d1 = { prepare(sql) { const st = db1.prepare(sql); return { all: () => ({ results: st.all(), success: true }) }; },
      batch(s) { db1.exec("BEGIN"); try { const o = s.map((x) => x.all()); db1.exec("COMMIT"); return o; } catch (e) { db1.exec("ROLLBACK"); throw e; } } };
    const r2 = new R2(), res = await B.runBackup({ SALT_LEDGER: d1, SALT_QUEUE: new KV(), BACKUP: r2, BACKUP_PUBLIC_JWK: J(file.pub) }, NOW);
    const envelope = JSON.parse(r2.m.get(res.key));
    const dump = await O.openBackup(priv, envelope);
    ok(res.ok && dump.at === NOW.toISOString() && TABLES.every((t) => J(dump.tables[t]) === J(all(db1, t))),
      "a backup made by the Worker's code opens with the key the tool minted, and holds every table as the database held it: " + J(res.ok ? res.rows : res));
    const sql = O.restoreSql(dump), db2 = migrated();
    const exec = (db, text) => { try { db.exec(text); return "ran"; } catch (e) { return "threw: " + e.message; } };
    const first = exec(db2, sql);
    ok(first === "ran" && same(db1, db2) && all(db2, "draft").some((r) => r.reasoning === TRICKY), "THE DRILL: the restore script run into an empty, migrated database brings back every table identically, quotes, line break, accent and null included: " + first);
    const twice = exec(db2, sql);
    ok(/^threw/.test(twice) && same(db1, db2), "run again without --replace it fails on the first row that exists and changes nothing");
    db2.prepare("UPDATE draft SET status='rejected' WHERE id='d1'").run(); db2.prepare("DELETE FROM vault_outbox").run();
    ok(!same(db1, db2), "(the copy is now changed, so the next check means something)");
    const replaced = exec(db2, O.restoreSql(dump, { replace: true }));
    ok(replaced === "ran" && same(db1, db2), "with --replace the script deletes children first and inserts parents first, and a changed copy is put back exactly: " + replaced);
    const rep = O.restoreSql(dump, { replace: true }), plain = O.restoreSql(dump);
    ok(plain.startsWith("-- salt-backup restore script for the night of 2026-10-24T18:30:00.000Z (insert only)") && rep.includes("(REPLACE: deletes every table named below first)"),
      "the script says which night it restores and whether it deletes, in its first line");
    ok(!/DELETE/.test(plain) && rep.indexOf("DELETE FROM vault_outbox;") < rep.indexOf("DELETE FROM vault_receipt;") && rep.indexOf("DELETE FROM input_admission_source;") < rep.indexOf("DELETE FROM input_admission;"),
      "the insert-only script has no DELETE, and the replace script deletes a child table before its parent");
    ok(plain.indexOf("INSERT INTO input_admission (") < plain.indexOf("INSERT INTO input_admission_source (") && plain.indexOf("INSERT INTO vault_receipt (") < plain.indexOf("INSERT INTO vault_outbox ("),
      "parents are inserted before their children");
    /* a night filed before own_yes joined BACKUP_TABLES (its envelope names the nine tables it held) still opens and restores,
       own_yes coming back empty and the script saying so; an envelope that names own_yes while its sealed dump lacks it is still refused by name */
    const nine = TABLES.filter((t) => t !== "own_yes"), oldNight = { v: 1, at: NOW.toISOString(), tables: Object.fromEntries(nine.map((t) => [t, all(db1, t)])) };
    const oldEnv = { ...envelope, ...(await B.backupSeal(file.pub, new TextEncoder().encode(J(oldNight)))), tables: nine };
    let oldDump = null, oldWhy = ""; try { oldDump = await O.openBackup(priv, oldEnv); } catch (e) { oldWhy = e.message; }
    const db3 = migrated(), oldSql = oldDump ? O.restoreSql(oldDump) : "", oldRan = oldDump ? exec(db3, oldSql) : "not opened: " + oldWhy;
    ok(nine.length === TABLES.length - 1 && !!oldDump && J(oldDump.absent) === J(["own_yes"]) && oldRan === "ran" && nine.every((t) => J(all(db3, t)) === J(all(db1, t)))
      && all(db3, "own_yes").length === 0 && all(db1, "own_yes").length === 1 && oldSql.includes("-- own_yes: not in this backup")
      && O.restoreSql(oldDump, { replace: true }).includes("so it is restored empty; --replace empties it") && !oldSql.includes("--replace empties it"),
      "a night filed before own_yes was backed up opens, restores its nine tables exactly, own_yes empty, and the script says own_yes is not in it: " + oldRan);
    const fresh = await O.openBackup(priv, envelope);
    ok(J(fresh.absent) === "[]" && !O.restoreSql(fresh).includes("not in this backup"), "a night that holds every table names none as absent");
    let lies = "opened"; try { await O.openBackup(priv, { ...oldEnv, tables: TABLES }); } catch (e) { lies = /no table own_yes/.test(e.message) ? "refused" : "other: " + e.message; }
    ok(lies === "refused", "an envelope that names own_yes while its sealed dump lacks it is refused by name: " + lies);
    const noDraft = TABLES.filter((t) => t !== "draft"), thinNight = { v: 1, at: "x", tables: Object.fromEntries(noDraft.map((t) => [t, []])) };
    let early = "opened"; try { await O.openBackup(priv, { ...envelope, ...(await B.backupSeal(file.pub, new TextEncoder().encode(J(thinNight)))), tables: noDraft }); } catch (e) { early = /no table draft/.test(e.message) ? "refused" : "other: " + e.message; }
    ok(early === "refused", "only a table that joined late may be absent: a night whose envelope leaves out draft is still refused by name: " + early);
    /* and the phone's Backup check (engine/backup-open.mjs sealedVerdict) reads such a night as whole, the late table not in it, never Missing */
    const E = await import("../engine/backup-open.mjs");
    const vOld = await E.sealedVerdict(priv, oldEnv), oyOld = vOld.tables.find((t) => t.name === "own_yes");
    const vLie = await E.sealedVerdict(priv, { ...oldEnv, tables: TABLES }), oyLie = vLie.tables.find((t) => t.name === "own_yes");
    const vThin = await E.sealedVerdict(priv, { ...envelope, ...(await B.backupSeal(file.pub, new TextEncoder().encode(J(thinNight)))), tables: noDraft }), drThin = vThin.tables.find((t) => t.name === "draft");
    ok(vOld.ok && !!oyOld && oyOld.check === "Not in that night" && oyOld.ok === true && oyOld.rows === null && !vLie.ok && !!oyLie && oyLie.check === "Missing" && !vThin.ok && !!drThin && drThin.check === "Missing",
      "the phone's Backup check reads a night filed before own_yes joined as whole with own_yes not in that night, and as Missing one whose envelope names own_yes or that lacks draft: " + J([vOld.ok, oyOld, vLie.ok, oyLie, vThin.ok, drThin]));

    /* D. WHAT OPENING AND RESTORING REFUSE */
    let foreign = "opened"; try { await O.openBackup(priv, { ...envelope, app: "something-else" }); } catch (e) { foreign = "refused"; }
    let v2 = "opened"; try { await O.openBackup(priv, { ...envelope, v: 2 }); } catch (e) { v2 = "refused"; }
    ok(foreign === "refused" && v2 === "refused", "an object that is not a salt-backup v1 is refused before anything is opened");
    const ct = envelope.ct, flipped = ct.slice(0, 20) + (ct[20] === "A" ? "B" : "A") + ct.slice(21);
    let tampered = "opened"; try { await O.openBackup(priv, { ...envelope, ct: flipped }); } catch (e) { tampered = "refused"; }
    ok(tampered === "refused", "a backup with one character of its ciphertext changed does not open: the seal authenticates");
    const thin = { v: 1, at: "x", tables: Object.fromEntries(TABLES.slice(1).map((t) => [t, []])) };
    let missing = "opened"; try { await O.openBackup(priv, { ...envelope, ...(await B.backupSeal(file.pub, new TextEncoder().encode(J(thin)))) }); } catch (e) { missing = /no table draft/.test(e.message) ? "refused" : "other: " + e.message; }
    ok(missing === "refused", "a backup that opens but lacks a table is refused by name, not restored short: " + missing);
    const bad = (v) => { try { O.restoreSql({ at: "x", tables: { ...Object.fromEntries(TABLES.map((t) => [t, []])), draft: [{ id: v }] } }); return "written"; } catch (e) { return "refused"; } };
    ok(bad(NaN) === "refused" && bad(Infinity) === "refused" && bad({ a: 1 }) === "refused" && bad(Buffer.from("x")) === "refused" && bad("fine") === "written",
      "a value a script cannot carry exactly (NaN, a non-finite number, an object, bytes) stops the script rather than being written as something else");

    await orders({ ok, O, B, file, priv, dir, PASS, K });
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/* THE COUNTER'S ORDERS ON THE LAPTOP. An hour's export made by the Desk's own job through the Counter's real relay
   from a real order book opens with the key the tool minted, each table checked against its sealed hash, and THE DRILL restores it into a
   scratch order book, which dumps back equal, table by table. Three invented canaries stand for what must never reach the screen. */
class SKV {
  constructor() { this.m = new Map(); }
  async get(k, t) { if (!this.m.has(k)) return null; const r = this.m.get(k); return t === "json" ? JSON.parse(r) : r; }
  async put(k, v) { this.m.set(k, v); }
  async delete(k) { this.m.delete(k); }
  async list({ prefix = "" } = {}) { return { keys: [...this.m.keys()].filter((k) => k.startsWith(prefix)).sort().map((name) => ({ name })), list_complete: true }; }
}
async function orders({ ok, O, B, file, priv, dir, PASS, K }) {
  const H = await import("./orderbook-harness.mjs"), SW = (await import("../stmt/worker.js")).default;
  const { spawnSync } = await import("node:child_process");
  const { fileURLToPath } = await import("node:url");
  const J = JSON.stringify, SPOT = { lat: 9.87654, lng: 123.45678 }, LINE = "the zebra quartet hums at dusk", CODE = "QZ9-XWV";
  const TRICKY = "it's a \"quoted\" line\nand a second, café; --not a comment";
  const kv = new SKV(), h = H.orderBook({ STMT: kv, SIGNINS: signIns(kv) }), db = h.db;
  const ins = (q, ...a) => db.prepare(q).run(...a);
  ins("INSERT INTO ev (eid, u, oid, kind, at, body) VALUES (?, ?, ?, ?, ?, ?)", "c:t5y6-u7i8:place:r1", "t5y6-u7i8", "20261201020202-cd34", "place", "2026-12-01T02:02:02.000Z", J({ kind: "place", note: CODE }));
  ins("INSERT INTO ev (eid, u, oid, kind, at, body) VALUES (?, ?, ?, ?, ?, ?)", "c:q1w2-e3r4:place:r2", "q1w2-e3r4", "20261201010101-ab12", "place", "2026-12-01T01:01:01.000Z", J({ kind: "place", pointAt: SPOT }));
  ins("INSERT INTO ev (eid, u, oid, kind, at, body) VALUES (?, ?, ?, ?, ?, ?)", "c:q1w2-e3r4:thread:r3", "q1w2-e3r4", "thread", "say", "2026-12-01T05:00:00.000Z", J({ kind: "say", text: LINE }));
  ins("INSERT INTO ord (u, oid, at, doc) VALUES (?, ?, ?, ?)", "t5y6-u7i8", "20261201020202-cd34", "2026-12-01T02:02:02.000Z", J({ id: "20261201020202-cd34", u: "t5y6-u7i8", status: "pending", note: TRICKY }));
  ins("INSERT INTO ord (u, oid, at, doc) VALUES (?, ?, ?, ?)", "q1w2-e3r4", "20261201010101-ab12", "2026-12-01T04:00:00.000Z", J({ id: "20261201010101-ab12", u: "q1w2-e3r4", status: "ready", pointAt: SPOT, code: CODE }));
  ins("INSERT INTO thr (u, oid, at, doc) VALUES (?, ?, ?, ?)", "q1w2-e3r4", "thread", "2026-12-01T05:00:00.000Z", J({ id: "thread", u: "q1w2-e3r4", msgs: [{ t: LINE }] }));
  ins("INSERT INTO meta (k, v) VALUES (?, ?)", "last-placed", "2026-12-01T02:02:02.000Z|20261201020202-cd34");
  db.exec("CREATE TABLE later_x (k TEXT PRIMARY KEY, n INTEGER, r REAL, t TEXT, z)");
  ins("INSERT INTO later_x (k, n, r, t, z) VALUES (?, ?, ?, ?, ?)", "k1", 2 ** 40, 2.5, TRICKY, null);
  ins("INSERT INTO later_x (k, n, r, t, z) VALUES (?, ?, ?, ?, ?)", "k0", -3, 0.1, "", 7);
  db.exec("CREATE INDEX ix_later_t ON later_x (t)");
  db.exec("CREATE TABLE later_nokey (a TEXT, b INTEGER)");   /* no key: its rows come in the order they were written, and must go back so */
  ins("INSERT INTO later_nokey (a, b) VALUES (?, ?)", "second-by-name", 1);
  ins("INSERT INTO later_nokey (a, b) VALUES (?, ?)", "first-by-name", 2);
  db.exec("CREATE TABLE laterCase (Key TEXT PRIMARY KEY, Note TEXT)");   /* capitals in its name and columns: the Counter dumps such a table */
  ins("INSERT INTO laterCase (Key, Note) VALUES (?, ?)", "K1", "a later table");
  const cenv = { STMT: kv, SIGNINS: signIns(kv), STMT_DESK_KEY: "desk-key", ORDERBOOK: h.ns };
  const site = { async fetch(url, init) { return SW.fetch(new Request(url, init), cenv); } };
  const r2 = { m: new Map(), async put(k, b) { this.m.set(k, b); }, async head(k) { const b = this.m.get(k); return b === undefined ? null : { size: new TextEncoder().encode(b).length, customMetadata: {} }; },
    async list({ prefix = "" } = {}) { return { objects: [...this.m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })), truncated: false }; }, async delete() {} };
  const res = await B.runOrderExport({ BACKUP: r2, BACKUP_PUBLIC_JWK: J(file.pub), STMT_SITE: site, STMT_DESK_KEY: "desk-key", SALT_QUEUE: new SKV() }, new Date());
  const envelope = JSON.parse(r2.m.get(res.key) || "{}");
  const own = await (await h.ns.get().fetch("https://orderbook/dump", { method: "POST" })).json();

  /* E1. IT OPENS, CHECKED */
  let ex = null, why = "";
  try { ex = await O.openOrderExport(priv, envelope); } catch (e) { why = e.message; }
  ok(res.ok && ex && J(ex.dump.tables) === J(own.tables) && J(ex.dump.schema) === J(own.schema) && ex.at === res.at,
    "an hour made by the Desk's own job opens with the key the tool minted, each table checked against its sealed hash, and holds the order book as it stood: " + (why || J(res.ok ? res.rows : res)));

  /* E2. THE DRILL */
  const dr = ex ? await O.orderDrill(ex) : { equal: false, tables: [] };
  ok(dr.equal === true && dr.tables.length === own.tables.length && dr.tables.every((t) => t.equal) && dr.extra.length === 0 && dr.schemaEqual === true,
    "THE DRILL: restored into a scratch order book, every table dumps back equal to the export, the quoted, accented, big and real values and the null included, and the index is back: " + J(dr.tables.filter((t) => !t.equal)));
  ok(dr.orders && dr.orders.ord === 2 && dr.orders.answered === 2, "and the scratch book answers as many orders as ord holds: " + J(dr.orders));
  /* AN EXPORT FILED BEFORE THE DEPLOY lists the write behind's table, and thirty days of them are kept.
     Today's book does not drop behind, so an export listing it restores it as it stands, rows and all, and passes; and it
     deletes the move-in's three marks as it is made, so an export whose meta holds them passes with them taken out, while a
     meta that differs in any other row still fails, naming meta. */
  const varied = async (edit, after) => {
    const p = JSON.parse(J(ex || { dump: { tables: [], schema: [] }, hashes: {} }));
    edit(p.dump.tables);
    p.dump.tables.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    p.hashes = await B.orderTableHashes(p.dump.tables);
    if (after) after(p.dump.tables);
    return O.orderDrill(p);
  };
  const behind = (rows) => (tables) => tables.push({ name: "behind", sql: "CREATE TABLE behind (u TEXT NOT NULL, oid TEXT NOT NULL, PRIMARY KEY (u, oid))", cols: ["u", "oid"], rows });
  /* meta's rows go in at their place by key, as the dump orders them (ORDER BY its primary key) */
  const metaRows = (rows) => (tables) => {
    const m = tables.find((t) => t.name === "meta"), k = m ? m.cols.indexOf("k") : -1;
    if (m) { m.rows.push(...rows.map(([key, v]) => (k === 0 ? [key, v] : [v, key]))); m.rows.sort((a, b) => (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0)); }
  };
  const MARKS = [["movein:1", "7"], ["movein:at", "2026-10-04T01:01:01.000Z"], ["movein:done", "1"]];
  const before = await varied(behind([])), held = await varied(behind([["q1w2-e3r4", "20261201010101-ab12"]]));
  /* and a meta whose rows are not those its hash was sealed over is never let through by the marks' allowance */
  const marked = await varied(metaRows(MARKS)), other = await varied(metaRows(MARKS), metaRows([["zz-not-a-mark", "1"]]));
  /* keys that only look like a mark stay, as the constructor's GLOB 'movein:*' leaves them; and a meta its hash holds but the scratch book
     cannot restore as given (a number in v, which its TEXT column turns into words) still fails: the allowance reads the restore, not the seal */
  const near = await varied(metaRows([...MARKS, ["movein", "1"], ["moveinx:1", "1"]])), turned = await varied(metaRows([...MARKS, ["zz-a-number", 7]]));
  const unequal = (d) => d.tables.filter((t) => !t.equal).map((t) => t.name);
  ok(before.equal === true && (before.tables.find((t) => t.name === "behind") || {}).equal === true && held.equal === true && (held.tables.find((t) => t.name === "behind") || {}).equal === true,
    "an export filed before M1b, its behind listed, empty or holding a row, restores it as it stands and passes the drill: " + J([unequal(before), unequal(held)]));
  ok(marked.equal === true && (marked.tables.find((t) => t.name === "meta") || {}).equal === true && other.equal === false && J(unequal(other)) === J(["meta"]),
    "an export whose meta holds the three move-in marks passes on a scratch book that deletes them; one whose meta rows are not those its hash was sealed over fails, naming meta: " + J([unequal(marked), unequal(other)]));
  ok(near.equal === true && turned.equal === false && J(unequal(turned)) === J(["meta"]),
    "a key that only looks like a mark (movein, moveinx:1) is kept and passes; a meta its sealed hash holds whose restore differs in a row that is no mark fails, naming meta: " + J([unequal(near), unequal(turned)]));

  /* E3. WHAT OPENING REFUSES */
  const refused = async (env2) => { try { await O.openOrderExport(priv, env2); return "opened"; } catch (e) { return e.message; } };
  const reseal = async (plain2) => Object.assign({}, envelope, await B.backupSeal(file.pub, new TextEncoder().encode(J(plain2))));
  const ct = envelope.ct || "AAAA", flipped = ct.slice(0, 20) + (ct[20] === "A" ? "B" : "A") + ct.slice(21);
  const foreign = await refused({ ...envelope, app: "salt-backup" }), v2 = await refused({ ...envelope, v: 2 }), tampered = await refused({ ...envelope, ct: flipped });
  ok(foreign !== "opened" && v2 !== "opened" && tampered !== "opened", "an object that is not a salt-order-export v1, or whose ciphertext was changed, does not open: " + J([foreign, v2, tampered].map((x) => x.slice(0, 60))));
  const forged = JSON.parse(J(ex || { dump: { tables: [] }, hashes: {} }));
  const fo = forged.dump.tables.find((t) => t.name === "ord");
  if (fo) fo.rows[0][3] = J({ id: "x", u: "y", status: "completed" });
  const wrongRow = await refused(await reseal(forged));
  const lost = JSON.parse(J(ex || { dump: { tables: [] }, hashes: {} })); lost.dump.tables = lost.dump.tables.filter((t) => t.name !== "later_x");
  const lostTable = await refused(await reseal(lost));
  ok(/the table\(s\) ord do not match/.test(wrongRow) && /later_x do not match/.test(lostTable),
    "a dump whose rows or tables are not those the hashes were sealed over is refused, naming the table: " + J([wrongRow, lostTable]));

  const lc = ex && ex.dump.tables.find((t) => t.name === "laterCase");
  ok(res.ok && lc && J(lc.cols) === J(["Key", "Note"]) && J(lc.rows) === J([["K1", "a later table"]]),
    "a table added later whose name and columns carry capitals is filed by the Desk and opens on the laptop, as the Counter dumps it (one pattern for a name on both sides): " + J(res.ok ? lc && lc.name : res.error));

  /* E4. THE DRILL SAYS SO WHEN THE RESTORE IS NOT THE EXPORT */
  const odd = JSON.parse(J(ex || { dump: { tables: [] }, hashes: {} })), oev = odd.dump.tables.find((t) => t.name === "ev");
  if (oev) oev.rows[0][0] = String(oev.rows[0][0]);   /* a key written as text, which the table turns back into a number */
  odd.hashes = await B.orderTableHashes(odd.dump.tables);
  const dOdd = await O.orderDrill(odd);
  ok(dOdd.equal === false && J(dOdd.tables.filter((t) => !t.equal).map((t) => t.name)) === J(["ev"]),
    "a dump the scratch book cannot hold as it was given fails the drill, naming the one table: " + J(dOdd.tables.filter((t) => !t.equal)));

  /* E5. THE TOOL ITSELF, AS HE RUNS IT: names, counts and the verdict on the screen, nothing of a row */
  const kd = join(dir, "keyhome"); mkdirSync(kd);
  writeFileSync(join(kd, K.KEY_FILE), J(file));
  const f = join(dir, "orderexport.json"); writeFileSync(f, J(envelope));
  const tool = fileURLToPath(new URL("../tools/backup-open.mjs", import.meta.url));
  const run = spawnSync(process.execPath, [tool, f, "--drill"], { env: Object.assign({}, process.env, { SALT_DATA: kd, SALT_VAULT_PASS: PASS }), encoding: "utf8", timeout: 60000 });
  const out = (run.stdout || "") + (run.stderr || "");
  ok(run.status === 0 && /^OPENED: the Counter's orders/m.test(out) && own.tables.every((t) => new RegExp("^  " + t.name + " +" + t.rows.length + " row\\(s\\)$", "m").test(out))
    && /^DRILL: restored into a scratch order book; all \d+ tables equal, and it answers 2 orders, as ord holds\.$/m.test(out),
    "the tool opens the file, prints each table's name and row count, and the drill's verdict: " + J(out.split("\n").slice(0, 3)));
  ok(![String(SPOT.lat), LINE, CODE, "quoted"].some((c) => out.includes(c)), "and prints nothing of a row: no place, no line of a thread, no code");

  /* E6. THE DRILL RUNS ONE STATEMENT A CREATE: the seal is to a public key and proves nothing of who wrote the file, so a CREATE TABLE or
     CREATE INDEX carrying a second statement (ending the drill's transaction to ATTACH a file of its choosing) must write nothing here */
  const pd = mkdtempSync(join(tmpdir(), "salt-drill-plant-")), plantAt = (n) => join(pd, n + ".db");
  const tail = (n) => "; COMMIT; ATTACH DATABASE '" + plantAt(n) + "' AS planted; CREATE TABLE planted.t (x); BEGIN";
  const copy = () => JSON.parse(J(ex || { dump: { tables: [], schema: [] }, hashes: {} }));
  const viaTable = copy(), viaIndex = copy();
  const lx = viaTable.dump.tables.find((t) => t.name === "later_x"), ix = viaIndex.dump.schema.find((x) => x.name === "ix_later_t");
  if (lx) lx.sql += tail("table");
  if (ix) ix.sql += tail("index");
  const drilled = async (p) => { p.hashes = await B.orderTableHashes(p.dump.tables); try { return await O.orderDrill(await O.openOrderExport(priv, await reseal(p))); } catch (e) { return { threw: e.message }; } };
  const dT = await drilled(viaTable), dI = await drilled(viaIndex), planted = [existsSync(plantAt("table")), existsSync(plantAt("index"))];
  try { rmSync(pd, { recursive: true, force: true }); } catch (e) { /* a planted file still held open: the check below has spoken */ }
  ok(lx && ix && !planted[0] && !planted[1] && (dT.threw || dT.equal === false) && (dI.threw || dI.equal === false),
    "a CREATE TABLE or CREATE INDEX in the file carrying a second statement writes nothing on this laptop: the drill runs the first statement alone and says the restore is not the export: "
    + J({ planted, table: dT.threw || dT.equal, index: dI.threw || dI.equal }));
}
