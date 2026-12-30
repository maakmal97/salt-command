/* test/backup-phone.mjs: SALT ADMIN OPENS ONE SEALED COPY ON THE PHONE (engine/backup-open.mjs,
 * src/backup.js backupList and backupFetch, stmt/maker.js backupRelay, stmt/owner.js backupSheet; docs/BACKUP.md "On the phone").
 *
 * A sealed copy can be checked on the phone, with no laptop. Shop > This device > Backup check lists the copies the Desk keeps, takes the key file
 * (salt_backupkey.json) from the phone, opens its private half with the one unlock, fetches one copy still sealed and checks every table. Each check is
 * red under its own mutation (test/backup-phone.mutations.json, run with tools/section.mjs). What is proved here:
 *   E  the one opener (engine/backup-open.mjs): a copy of each kind answered as names, counts and a word, never a row; a count or a hash that differs, a
 *      table lost, a key that does not open it, a thing that is no sealed copy and a copy that is not whole, each told apart in its own sentence; and the
 *      Desk's seal, the laptop's tool and the opener are one copy
 *   S  Salt Admin carries that opener as text (stmt/backup-open.js), the same verdict, and the sync refuses what a page cannot hold
 *   D  the Desk lists each kind's days, newest first, the public key and no private part, and answers one copy as filed; a key built from a fixed prefix,
 *      so a path off the pattern never reaches the bucket; GET only; not kept and over the cap refused; nothing written
 *   C  the Counter: owner only, the list through the keyed bridge, one copy relayed unread, the Desk's other answers in its own words, GET only, never on
 *      the test surface
 *   P  the page: the row in This device and not on the test surface; the copies listed on opening; the key file taken and checked; locked, nothing
 *      fetched; a check of each kind drawn as a table and one line; the refusals in their own words; a lock or a close drops what a check holds; and
 *      nothing opened leaves the phone: no request carries the key, the password or a row, nothing kept in storage, nothing written to the console
 * Every code, name, key and row here is invented. */
import { webcrypto } from "node:crypto";
import { richOwnerPage, byAct, slipFixture } from "./maker-act.mjs";
import E from "../engine/backup-open.mjs";

const wc = webcrypto, ECDH = { name: "ECDH", namedCurve: "P-256" };
const b64 = (v) => Buffer.from(v).toString("base64");
const ROW_WORD = "INVENTED-ROW-7Q";   /* a value inside a row: never in a verdict, the page or a request */
const DAY = "2026-12-20", DAY0 = "2026-12-19";

/* the key file as tools/backup-key.mjs writes it: the private JWK sealed under the vault password (PBKDF2-SHA-256 x150000, AES-GCM) beside the public half */
async function keyFile(pass) {
  const pair = await wc.subtle.generateKey(ECDH, true, ["deriveBits"]);
  const jwk = await wc.subtle.exportKey("jwk", pair.privateKey), pub = await wc.subtle.exportKey("jwk", pair.publicKey);
  const base = await wc.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
  const salt = wc.getRandomValues(new Uint8Array(16)), iv = wc.getRandomValues(new Uint8Array(12));
  const aes = await wc.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 150000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const ct = await wc.subtle.encrypt({ name: "AES-GCM", iv }, aes, new TextEncoder().encode(JSON.stringify(jwk)));
  const file = { v: 1, updated: "2026-10-25T00:00:00.000Z", pub: { kty: pub.kty, crv: pub.crv, x: pub.x, y: pub.y }, vault: { v: 1, salt: b64(salt), iv: b64(iv), ct: b64(ct) } };
  return { pair, jwk, pub: file.pub, file, text: JSON.stringify(file) };
}

/* the three copies, filed as src/backup.js files them: the clear header, then the seal of the plaintext */
async function decisions(pub, o = {}) {
  const tables = Object.fromEntries(E.BACKUP_TABLES.map((t, i) => [t, Array.from({ length: i + 1 }, (_, j) => ({ id: t + "-" + j, why: j ? "invented" : ROW_WORD }))]));
  if (o.drop) delete tables[o.drop];
  const rows = Object.fromEntries(E.BACKUP_TABLES.map((t) => [t, (tables[t] || []).length]));
  if (o.headOff) rows[o.headOff] += 1;
  const plain = o.plain || JSON.stringify({ v: 1, at: "2026-12-19T18:30:00.000Z", tables });
  return { v: 1, app: "salt-backup", at: "2026-12-19T18:30:00.000Z", tables: E.BACKUP_TABLES, rows, ...(await E.backupSeal(pub, new TextEncoder().encode(plain))) };
}
async function bookCopy(pub, o = {}) {
  const book = { v: 1, rev: 1632, at: "2026-12-19T18:30:00.000Z", base: { rows: { sales: [{ rid: ROW_WORD }, { rid: "s2" }], purchases: [{ rid: "p1" }] }, state: { a: 1 } },
    entries: [{ id: "e1", note: ROW_WORD }, { id: "e2" }, { id: "e3" }], loads: [] };
  const sealed = await E.backupSeal(pub, new TextEncoder().encode(JSON.stringify({ v: 1, at: book.at, book })));
  return { v: 1, app: "salt-book-export", at: book.at, bookV: 1, rev: o.rev ?? 1632, entries: o.entries ?? 3, ...sealed };
}
async function ordersCopy(pub, o = {}) {
  const T = (name, cols, rows) => ({ name, sql: "CREATE TABLE " + name + " (" + cols.join(", ") + ")", cols, rows });
  const dump = { ok: true, v: 1, kind: "orderbook-dump", at: "2026-12-20T06:19:00.000Z", frozen: false, schema: [],
    tables: [T("ev", ["id", "k"], [[1, "a"], [2, "b"]]), T("ord", ["id", "u"], [["o1", ROW_WORD]]), T("meta", ["k", "v"], [["x", "1"]]), T("chat", ["id"], [[1], [2], [3]])] };
  const hashes = await E.orderTableHashes(dump.tables);
  if (o.lost) hashes.gone = "0".repeat(64);
  if (o.tamper) dump.tables[3].rows.push([4]);
  const rows = Object.fromEntries(dump.tables.map((t) => [t.name, t.rows.length]));
  if (o.tamper) rows.chat -= 1;
  if (o.headOff) rows.ev += 1;
  const at = "2026-12-20T06:20:00.000Z";
  const sealed = await E.backupSeal(pub, new TextEncoder().encode(JSON.stringify({ v: 1, app: "salt-order-export", at, hashes, dump })));
  return { v: 1, app: "salt-order-export", at, dumpAt: dump.at, tables: dump.tables.map((t) => t.name), rows, ...sealed };
}
const fails = async (fn) => { try { await fn(); return null; } catch (e) { return e; } };

export async function run({ ok, pageWork }) {
  const fix = await slipFixture(), PASS = fix.pass;
  const K = await keyFile(PASS), OTHER = await keyFile(PASS), WRONGPASS = await keyFile("invented-other-pass");

  /* ---- E: the one opener ---- */
  const dc = await decisions(K.pub), v1 = await E.sealedVerdict(K.pair.privateKey, dc);
  ok(v1.kind === "backup" && v1.ok === true && v1.tables.length === E.BACKUP_TABLES.length && v1.tables.every((t, i) => t.name === E.BACKUP_TABLES[i] && t.rows === i + 1 && t.check === "Count matches" && t.ok)
    && v1.at === "2026-12-19T18:30:00.000Z" && !JSON.stringify(v1).includes(ROW_WORD),
    "E1 a copy of the decisions opens to every table of the list, each counted against the clear header, and the answer is names, counts and words, never a row: " + JSON.stringify(v1.tables.slice(0, 2)));
  const vOff = await E.sealedVerdict(K.pair.privateKey, await decisions(K.pub, { headOff: "refused", drop: "vault_outbox" }));
  const offRow = vOff.tables.find((t) => t.name === "refused"), lostRow = vOff.tables.find((t) => t.name === "vault_outbox");
  ok(!vOff.ok && offRow.check === "Count differs" && !offRow.ok && lostRow.check === "Missing" && lostRow.rows === null && vOff.tables.filter((t) => !t.ok).length === 2,
    "E2 a count that differs from the header and a table the copy lacks are each named, and the copy is not good: " + JSON.stringify([offRow, lostRow]));
  const vo = await E.sealedVerdict(K.pair.privateKey, await ordersCopy(K.pub));
  const vt = await E.sealedVerdict(K.pair.privateKey, await ordersCopy(K.pub, { tamper: true, lost: true }));
  const vh = await E.sealedVerdict(K.pair.privateKey, await ordersCopy(K.pub, { headOff: true }));
  ok(vo.ok && vo.kind === "orderexport" && vo.tables.map((t) => t.name + ":" + t.rows + ":" + t.check).join() === "ev:2:Matches,ord:1:Matches,meta:1:Matches,chat:3:Matches"
    && !vt.ok && vt.tables.find((t) => t.name === "chat").check === "Differs" && vt.tables.find((t) => t.name === "gone").check === "Missing"
    && vt.tables.filter((t) => t.ok).length === 3 && !vh.ok && vh.tables.find((t) => t.name === "ev").check === "Count differs" && !JSON.stringify([vo, vt]).includes(ROW_WORD),
    "E3 the orders: every table against the hash sealed beside it and the header's count; a table changed after it was hashed Differs, one the hashes name and the dump lacks is Missing, a header count off is Count differs: " + JSON.stringify(vt.tables));
  const vb = await E.sealedVerdict(K.pair.privateKey, await bookCopy(K.pub));
  const vbE = await E.sealedVerdict(K.pair.privateKey, await bookCopy(K.pub, { entries: 4 })), vbR = await E.sealedVerdict(K.pair.privateKey, await bookCopy(K.pub, { rev: 1631 }));
  ok(vb.ok && vb.kind === "bookexport" && vb.entries === 3 && vb.rev === 1632 && vb.revOk && vb.tables.map((t) => t.name + ":" + t.rows + ":" + t.check).join() === "entries:3:Count matches,purchases:1:Counted,sales:2:Counted"
    && !vbE.ok && vbE.tables[0].check === "Count differs" && !vbR.ok && vbR.revOk === false && vbR.tables.every((t) => t.ok) && !JSON.stringify(vb).includes(ROW_WORD),
    "E4 the Book: its event log against the header, its revision against the header, each collection of its base counted: " + JSON.stringify([vb.tables, vbR.revOk]));
  const eKey = await fails(() => E.sealedVerdict(OTHER.pair.privateKey, dc));
  ok(eKey && eKey.verdict === true && eKey.message === "This key did not open that copy.", "E5 a key that does not open the copy says so in the opener's own sentence: " + (eKey && eKey.message));
  const eApp = await fails(() => E.sealedVerdict(K.pair.privateKey, { ...dc, app: "salt-other" })), eCt = await fails(() => E.sealedVerdict(K.pair.privateKey, { ...dc, ct: 7 })), eNull = await fails(() => E.sealedVerdict(K.pair.privateKey, null));
  ok([eApp, eCt, eNull].every((e) => e && e.verdict === true && e.message === "That is not a sealed copy."),
    "E6 an object of no known kind, one with no ciphertext and nothing at all are not a sealed copy: " + [eApp, eCt, eNull].map((e) => e && e.message).join(" | "));
  const notJson = await fails(async () => E.sealedVerdict(K.pair.privateKey, await decisions(K.pub, { plain: "not json {" + ROW_WORD })));
  const noTables = await fails(async () => E.sealedVerdict(K.pair.privateKey, await decisions(K.pub, { plain: JSON.stringify({ v: 1, at: "x" }) })));
  const badDump = await fails(async () => E.sealedVerdict(K.pair.privateKey, { ...(await ordersCopy(K.pub)), ...(await E.backupSeal(K.pub, new TextEncoder().encode(JSON.stringify({ v: 1, app: "salt-order-export", hashes: {}, dump: { ok: true, v: 1, kind: "orderbook-dump", at: "2026-12-20T06:19:00.000Z", frozen: false, tables: [] } })))) }));
  ok(notJson && notJson.message === "Opened, but not a whole copy: it is not JSON." && !notJson.message.includes(ROW_WORD) && noTables && noTables.message === "Opened, but not a whole copy: it holds no tables."
    && badDump && badDump.message === "Opened, but not a whole copy: the dump holds no tables." && [notJson, noTables, badDump].every((e) => e.verdict === true),
    "E7 a copy that opens but is not whole says why in the opener's own words, never a parse message or the plaintext: " + [notJson, noTables, badDump].map((e) => e && e.message).join(" | "));
  const B = await import("../src/backup.js"), O = await import("../tools/backup-open.mjs");
  ok(B.backupSeal === E.backupSeal && B.backupOpen === E.backupOpen && B.orderDumpFault === E.orderDumpFault && B.BACKUP_TABLES === E.BACKUP_TABLES
    && O.openBackup === E.openBackup && O.openBookExport === E.openBookExport && O.openOrderExport === E.openOrderExport,
    "E8 the Desk's seal, the laptop's three openers and the phone's are one copy: src/backup.js and tools/backup-open.mjs hand on the engine's own functions");

  /* ---- S: carried into Salt Admin ---- */
  const site = await import("../tools/backupsite.mjs"), carried = await import("../stmt/backup-open.js");
  const P = new Function("return " + carried.BACKUP_OPEN_JS)(), pv = await P.sealedVerdict(K.pair.privateKey, dc);
  ok(site.matches() && JSON.stringify(pv) === JSON.stringify(v1) && carried.BACKUP_OPEN_JS === site.engineText(),
    "S1 stmt/backup-open.js is the engine's function as text, and run as the page runs it, it gives the engine's verdict");
  const src = (await import("node:fs")).readFileSync(site.SOURCE, "utf8"), refuse = (s) => { try { site.engineText(s); return null; } catch (e) { return e.message; } };
  const marks = [refuse(src.replace("const INFO", "const INFO2 = `x`;\nconst INFO")), refuse(src.replace("const INFO", "const S = \"a\\\\b\";\nconst INFO")),
    refuse(src.replace("const INFO", "const T = \"</script>\";\nconst INFO")), refuse(src.replace("\nconst BACKUP_OPEN=", "\nconst BACKUP_OPEN_=")),
    refuse(src.replace("const INFO", "import x from \"./y.mjs\";\nconst INFO"))];
  ok(marks.every(Boolean) && refuse(src) === null, "S2 the sync refuses a backtick, a backslash, a script tag, an import and a lost shape, and takes the engine as it is: " + marks.join(" | "));

  /* ---- D: the Desk ---- */
  const desk = (await import("../src/worker.js")).default, KEY = "k".repeat(40);
  const bucketOf = (objs) => {
    const asked = { list: [], get: [], put: 0, del: 0 };
    return { asked, list: async ({ prefix, cursor }) => { asked.list.push(prefix); const all = objs.filter((o) => o.key.startsWith(prefix)); const at = cursor ? +cursor : 0;
        return { objects: all.slice(at, at + 2), truncated: at + 2 < all.length, cursor: String(at + 2) }; },
      get: async (k) => { asked.get.push(k); const o = objs.find((x) => x.key === k); if (!o) return null;
        let cancelled = false; const body = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(o.body)); c.close(); }, cancel() { cancelled = true; o.cancelled = true; } });
        return { size: o.size ?? Buffer.byteLength(o.body), body, get cancelled() { return cancelled; } }; },
      put: async () => { asked.put++; }, delete: async () => { asked.del++; }, head: async () => null };
  };
  const obj = (key, body, t) => ({ key, body, size: Buffer.byteLength(body), uploaded: new Date(t) });
  const days = Array.from({ length: 31 }, (_, i) => "2026-11-" + String(i % 30 + 1).padStart(2, "0")).slice(0, 30).concat(["2026-12-01"]);
  const objs = [obj("backup/" + DAY0 + ".json", "{\"a\":0}", "2026-12-19T18:31:00Z"), obj("backup/" + DAY + ".json", JSON.stringify(dc), "2026-12-20T18:31:00Z"),
    obj("backup/notes.txt", "x", "2026-12-20T00:00:00Z"), obj("backup/" + DAY + ".json.bak", "x", "2026-12-20T00:00:00Z"), obj("other/" + DAY + ".json", "x", "2026-12-20T00:00:00Z"),
    obj("bookexport/" + DAY + ".json", "{\"b\":1}", "2026-12-20T18:35:00Z"), obj("orderexport/" + DAY + ".json", "{\"o\":1}", "2026-12-20T06:20:30Z")]
    .concat(days.map((d) => obj("orderexport/" + d + ".json", "{}", d + "T00:20:00Z")));
  const pubEnv = JSON.stringify({ ...K.pub, kty: "EC" });
  const envOf = (bucket, extra = {}) => ({ COUNTER_MAKER_KEY: KEY, BACKUP: bucket, BACKUP_PUBLIC_JWK: pubEnv, ...extra });
  const call = (path, env, o = {}) => desk.fetch(new Request("https://desk" + path, { method: o.method || "GET", headers: o.key === false ? {} : { "X-Counter-Maker-Key": KEY } }), env, { waitUntil() {} });
  const bk1 = bucketOf(objs), noKey = await call("/_internal/maker/backups", envOf(bk1), { key: false }), noBucket = await call("/_internal/maker/backups", envOf(null));
  ok(noKey.status === 404 && noBucket.status === 503 && bk1.asked.list.length === 0, "D1 the list asks the maker key (404 without it) and a bucket (503 with none), and lists nothing for either: " + noKey.status + " " + noBucket.status);
  const listed = await (await call("/_internal/maker/backups", envOf(bk1))).json();
  ok(listed.ok && listed.kinds.backup.map((n) => n.date).join() === DAY + "," + DAY0 && listed.kinds.backup[0].bytes === Buffer.byteLength(JSON.stringify(dc)) && listed.kinds.backup[0].uploaded === "2026-12-20T18:31:00.000Z"
    && listed.kinds.bookexport.length === 1 && listed.kinds.orderexport.length === 30 && listed.kinds.orderexport[0].date === DAY && listed.kinds.orderexport[29].date === "2026-11-03"
    && listed.pub && listed.pub.x === K.pub.x && listed.pub.y === K.pub.y && !("d" in listed.pub) && Object.keys(listed.kinds).join() === "backup,bookexport,orderexport",
    "D2 the list is each kind's days only (no other key in the bucket), newest first, at most 30, with each size and time, and the public key in service with no private part: " + JSON.stringify(listed.kinds.backup));
  const bk2 = bucketOf(objs), got = await call("/_internal/maker/backup/backup/" + DAY, envOf(bk2)), gotText = await got.text();
  ok(got.status === 200 && gotText === JSON.stringify(dc) && got.headers.get("cache-control") === "no-store" && /json/.test(got.headers.get("content-type")) && bk2.asked.get.join() === "backup/" + DAY + ".json",
    "D3 one copy is answered as it was filed, byte for byte, not kept by any cache, from the one key its kind's prefix and its date make: " + bk2.asked.get.join());
  const bk3 = bucketOf(objs), postL = await call("/_internal/maker/backups", envOf(bk3), { method: "POST" }), postC = await call("/_internal/maker/backup/backup/" + DAY, envOf(bk3), { method: "POST" });
  ok(postL.status === 405 && postC.status === 405 && bk3.asked.list.length === 0 && bk3.asked.get.length === 0, "D4 GET only: a POST to the list or to a copy is refused, and the bucket is not asked: " + postL.status + " " + postC.status);
  const offs = ["/_internal/maker/backup/notes/" + DAY, "/_internal/maker/backup/backup/2026-12-2", "/_internal/maker/backup/backup/2026-12-20.json", "/_internal/maker/backup/backup/..%2F" + DAY,
    "/_internal/maker/backup/backup", "/_internal/maker/backup/BACKUP/" + DAY];
  const bk4 = bucketOf(objs), offAns = await Promise.all(offs.map((p) => call(p, envOf(bk4))));
  /* and backupFetch itself, below the route: a kind it does not file or a date off the pattern never makes a key */
  const direct = await Promise.all([["notes", DAY], ["__proto__", DAY], ["constructor", DAY], ["backup", "2026-12-2"], ["backup", "../" + DAY], ["backup", DAY + ".json"], ["backup", null]]
    .map(([k, dd]) => B.backupFetch(envOf(bk4), k, dd)));
  ok(offAns.every((r) => r.status === 404) && direct.every((r) => r.status === 404) && bk4.asked.get.length === 0 && bk4.asked.list.length === 0,
    "D5 a path off the pattern (another kind, a short date, a suffix, a dot path, no date, capitals) is not found, at the route and in backupFetch itself, and never reaches the bucket: " + offAns.concat(direct).map((r) => r.status).join() + " " + bk4.asked.get.join());
  const bigObjs = objs.concat([{ key: "bookexport/" + DAY0 + ".json", body: "{}", size: 33 * 1048576, uploaded: new Date() }]);
  const bk5 = bucketOf(bigObjs), gone = await call("/_internal/maker/backup/bookexport/2026-12-18", envOf(bk5)), big = await call("/_internal/maker/backup/bookexport/" + DAY0, envOf(bk5));
  const goneJ = await gone.json(), bigJ = await big.json();
  ok(gone.status === 404 && goneJ.error === "that copy is not kept" && big.status === 413 && bigJ.error === "that copy is over the cap" && bigObjs[bigObjs.length - 1].cancelled === true,
    "D6 a night not kept is 404, and a copy over the cap is refused unread, its body cancelled: " + gone.status + " " + big.status);
  ok([bk1, bk2, bk3, bk4, bk5].every((b) => b.asked.put === 0 && b.asked.del === 0), "D7 neither route writes or deletes anything in the bucket");

  /* ---- C: the Counter ---- */
  const { handleMaker } = await import("../stmt/maker.js"), OWNER = { email: "maakmal97@icloud.com" };
  const deskCalls = [];
  const deskWith = (answer) => ({ fetch: async (req) => { deskCalls.push({ url: req.url, method: req.method, key: req.headers.get("X-Counter-Maker-Key") }); return answer(req); } });
  const cEnv = (answer) => ({ COUNTER_MAKER_KEY: KEY, DESK_MAKER: deskWith(answer) });
  const cCall = (path, env, o = {}) => handleMaker(new Request("https://counter.test" + path, { method: o.method || "GET" }), env, path, o.who === undefined ? OWNER : o.who, o.opts || {});
  const listBody = { ok: true, pub: K.pub, kinds: { backup: [{ date: DAY, bytes: 9, uploaded: "2026-12-20T18:31:00.000Z" }], bookexport: [], orderexport: [] } };
  deskCalls.length = 0;
  const cl = await cCall("/all/maker/backups", cEnv(() => new Response(JSON.stringify(listBody), { status: 200 })));
  const clJ = await cl.json();
  ok(cl.status === 200 && clJ.kinds.backup[0].date === DAY && deskCalls.length === 1 && deskCalls[0].url === "https://desk/_internal/maker/backups" && deskCalls[0].method === "GET" && deskCalls[0].key === KEY,
    "C1 the list goes through the keyed bridge to the Desk's list and comes back as the Desk answered it: " + JSON.stringify(deskCalls));
  deskCalls.length = 0;
  const stranger = await cCall("/all/maker/backups", cEnv(() => new Response("{}")), { who: { email: "someone@example.test" } });
  const strangerC = await cCall("/all/maker/backup/backup/" + DAY, cEnv(() => new Response("{}")), { who: null });
  ok(stranger.status === 403 && strangerC.status === 403 && deskCalls.length === 0, "C2 only the owner: anyone else is refused before the Desk is asked: " + stranger.status + " " + strangerC.status);
  deskCalls.length = 0;
  const raw = "not json {" + ROW_WORD + "}", cc = await cCall("/all/maker/backup/orderexport/" + DAY, cEnv(() => new Response(raw, { status: 200 })));
  const ccText = await cc.text();
  ok(cc.status === 200 && ccText === raw && cc.headers.get("cache-control") === "no-store" && deskCalls.length === 1 && deskCalls[0].url === "https://desk/_internal/maker/backup/orderexport/" + DAY
    && deskCalls[0].method === "GET" && deskCalls[0].key === KEY,
    "C3 one copy is fetched from the Desk through the keyed bridge and relayed unread, byte for byte, whatever it holds, not kept by any cache: " + JSON.stringify(deskCalls));
  let cancelled404 = false;
  const c404 = await cCall("/all/maker/backup/backup/" + DAY, cEnv(() => new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode("desk words " + ROW_WORD)); }, cancel() { cancelled404 = true; } }), { status: 404 })));
  const c500 = await cCall("/all/maker/backup/backup/" + DAY, cEnv(() => new Response("desk trace " + ROW_WORD, { status: 500 })));
  const c404J = await c404.json(), c500J = await c500.json();
  ok(c404.status === 404 && c404J.error === "That copy is not kept." && cancelled404 && c500.status === 502 && c500J.error === "The copy could not be fetched." && !JSON.stringify([c404J, c500J]).includes(ROW_WORD),
    "C4 the Desk's other answers are cancelled, never relayed, and said in the Counter's own words: " + JSON.stringify([c404J, c500J]));
  deskCalls.length = 0;
  const cPost = await cCall("/all/maker/backup/backup/" + DAY, cEnv(() => new Response("{}")), { method: "POST" }), cPostL = await cCall("/all/maker/backups", cEnv(() => new Response("{}")), { method: "POST" });
  const cOff = await cCall("/all/maker/backup/notes/" + DAY, cEnv(() => new Response("{}"))), cOff2 = await cCall("/all/maker/backup/backup/20261220", cEnv(() => new Response("{}")));
  ok(cPost.status === 405 && cPostL.status === 405 && cOff.status === 404 && cOff2.status === 404 && deskCalls.length === 0,
    "C5 GET only, and a path off the pattern is not found, neither asking the Desk: " + [cPost.status, cPostL.status, cOff.status, cOff2.status].join());
  deskCalls.length = 0;
  const tList = await cCall("/all/maker/backups", cEnv(() => new Response(JSON.stringify(listBody))), { opts: { test: true } });
  const tCopy = await cCall("/all/maker/backup/backup/" + DAY, cEnv(() => new Response("{}")), { opts: { test: true } });
  ok(tList.status === 404 && tCopy.status === 404 && deskCalls.length === 0, "C6 never on the test surface: both are not found there, and the Desk is not asked: " + tList.status + " " + tCopy.status);

  /* ---- P: the page ---- */
  const { landingPage } = await import("../stmt/page.js");
  const ownerHtml = landingPage("", "n1", { master: "m", accounts: [] }), testHtml = landingPage("", "n2", { master: "m", accounts: [] }, null, true);
  ok(/data-act="backup\.sheet"[^>]*>\s*<span class="amb-setting__name">Backup check</.test(ownerHtml) && ownerHtml.indexOf('data-act="backup.sheet"') > ownerHtml.indexOf('id="alertRow"') && !/data-act="backup\.sheet"[^>]*>\s*<span/.test(testHtml),
    "P1 Shop > This device has the Backup check row after Notifications, and the test surface has none");

  let list = { ok: true, pub: K.pub, kinds: { backup: [{ date: DAY, bytes: 9182073, uploaded: "2026-12-20T18:31:00.000Z" }, { date: DAY0, bytes: 9100000, uploaded: "2026-12-19T18:31:00.000Z" }],
    bookexport: [{ date: DAY, bytes: 4968595, uploaded: "2026-12-20T18:35:00.000Z" }], orderexport: [{ date: DAY, bytes: 3746969, uploaded: "2026-12-20T06:20:30.000Z" }] } };
  const copies = { ["backup/" + DAY]: JSON.stringify(dc), ["backup/" + DAY0]: JSON.stringify(await decisions(OTHER.pub)), ["bookexport/" + DAY]: JSON.stringify(await bookCopy(K.pub)),
    ["orderexport/" + DAY]: JSON.stringify(await ordersCopy(K.pub, { tamper: true })) };
  const copyWire = [], copySent = [], held = {};
  let copyMode = "ok";
  const answerCopy = async (path, init) => {
    copyWire.push(path);
    copySent.push(path + " " + JSON.stringify(init || {}));
    answerCopy.signal = init && init.signal;
    const k = path.slice("/all/maker/backup/".length);
    if (held[k]) await held[k];
    const text = (s, status, h = {}) => ({ ok: status >= 200 && status < 300, status, type: "basic", headers: { get: (n) => h[n.toLowerCase()] ?? null }, body: null, text: async () => s, json: async () => JSON.parse(s) });
    if (copyMode === "401") return text("{}", 401);
    if (copyMode === "500") return text("{\"ok\":false}", 500);
    if (copyMode === "big") return text("{}", 200, { "content-length": String(25 * 1048576) });
    if (copyMode === "stream") {
      let pulled = 0;
      const body = new ReadableStream({ pull(c) { pulled++; c.enqueue(new Uint8Array(1048576)); }, cancel() { answerCopy.cancelled = true; } }, { highWaterMark: 0 });
      answerCopy.pulled = () => pulled;
      return { ok: true, status: 200, type: "basic", headers: { get: () => null }, body };
    }
    return copies[k] ? text(copies[k], 200) : text("{\"ok\":false,\"error\":\"That copy is not kept.\"}", 404);
  };
  const consoleUsed = [];
  const open = async () => {
    const p = await richOwnerPage({ pageWork, slip: true,
      extra: (route) => (route === "/all/maker/backups" ? (list.refuse ? { refuse: list.refuse, status: 503 } : list) : undefined),
      before: (w) => {
        let harness = null, mine = null;
        mine = (path, init) => (String(path).startsWith("/all/maker/backup/") ? answerCopy(String(path), init) : harness(path, init));
        Object.defineProperty(w, "fetch", { configurable: true, get: () => mine,
          set: (f) => { if (!harness) harness = f; else Object.defineProperty(w, "fetch", { configurable: true, writable: true, value: f }); } });
        for (const k of ["log", "info", "warn", "error", "debug"]) { const was = w.console[k]; w.console[k] = (...a) => { consoleUsed.push(k + ": " + a.join(" ")); }; void was; }
      } });
    await p.work.quiet();
    const d = p.d;
    p.sheet = () => d.getElementById("backupSheet");
    p.say = () => (d.getElementById("backupSay") || { textContent: "" }).textContent;
    p.fileSay = () => (d.getElementById("backupFileSay") || { textContent: "" }).textContent;
    p.night = () => d.getElementById("backupNight");
    p.tap = async (c) => { c.click(); await p.work.quiet(); };
    p.openSheet = async () => { await p.tap(byAct(d, "backup.sheet")); };
    p.choose = async (text, name = "salt_backupkey.json") => {
      const input = d.getElementById("backupFile");
      Object.defineProperty(input, "files", { configurable: true, get: () => [new p.w.File([text], name, { type: "application/json" })] });
      input.dispatchEvent(new p.w.Event("change", { bubbles: true }));
      await p.work.quiet(); await new Promise((r) => setTimeout(r, 20)); await p.work.quiet();
    };
    p.unlock = async () => {
      const ask = byAct(p.sheet(), "vault.unlock");
      if (!ask) return;   /* names already open on this phone */
      await p.tap(ask);
      d.getElementById("vaultPass").value = PASS;
      await p.tap(byAct(d, "vault.open"));
    };
    p.go = async () => { await p.tap(byAct(d, "backup.go")); for (let i = 0; i < 40 && /^(Opening|Fetching)/.test(p.say()); i++) { await new Promise((r) => setTimeout(r, 25)); await p.work.quiet(); } };
    p.kind = async (k) => { await p.tap(byAct(p.sheet(), "backup.kind", k)); };
    p.rows = () => [...p.sheet().querySelectorAll("#backupOut tbody tr")].map((tr) => [...tr.children].map((c) => c.textContent).join("|"));
    p.tones = () => [...p.sheet().querySelectorAll("#backupOut tbody td:last-child")].map((td) => td.className);
    /* every key and value in both stores, so a value written under a key already there is seen too */
    p.store = () => JSON.stringify([p.w.localStorage, p.w.sessionStorage].map((st) => Array.from({ length: st.length }, (_, i) => st.key(i)).sort().map((k) => [k, st.getItem(k)])));
    return p;
  };

  const p = await open(), d = p.d, storeBefore = p.store(), wireAt = () => p.wire.length + copyWire.length;
  await p.openSheet();
  const opts = [...p.night().options].map((o) => o.value + "=" + o.textContent);
  ok(p.sheet() && p.sheet().hasAttribute("open") && d.getElementById("backupT").textContent === "Backup check" && p.wire.some((x) => x.startsWith("/all/maker/backups GET"))
    && opts.join(" | ") === DAY + "=20 Dec 2026, 9.2 MB | " + DAY0 + "=19 Dec 2026, 9.1 MB" && byAct(p.sheet(), "backup.kind", "backup").getAttribute("aria-pressed") === "true"
    && /One sealed copy, opened on this phone\. Nothing opened leaves it\./.test(p.sheet().querySelector(".amb-basis").textContent),
    "P2 Backup check opens a Sheet that lists the copies kept as it opens: Decisions first, its nights newest first with day and size: " + opts.join(" | "));
  await p.kind("orderexport");
  const oOpts = [...p.night().options].map((o) => o.textContent);
  await p.kind("backup");
  ok(oOpts.join() === "20 Dec 2026, 14:20, 3.7 MB" && byAct(p.sheet(), "backup.kind", "backup").getAttribute("aria-pressed") === "true" && p.night().value === DAY,
    "P3 the hourly orders say the hour beside the day (Kuala Lumpur time), and the night chosen follows the copy chosen: " + oOpts.join());
  await p.choose("{\"v\":1}");
  const notKey = p.fileSay();
  await p.choose(K.text + " ".repeat(9000));
  const tooBig = p.fileSay();
  await p.choose(OTHER.text);
  const notService = p.fileSay();
  await p.tap(byAct(d, "backup.go"));
  const notServiceGo = p.say(), copiesBefore = copyWire.length;
  await p.choose(K.text);
  ok(notKey === "That file is not a backup key." && tooBig === "That file is not a backup key." && notService === "This key file is not the key in service." && notServiceGo === "This key file is not the key in service."
    && p.fileSay() === "Key file chosen." && copiesBefore === 0,
    "P4 the key file is checked on the phone: not a key, a key padded over 8 KB or not the key in service is said, and a check with the wrong key fetches nothing: " + [notKey, tooBig, notService, p.fileSay()].join(" | "));
  await p.tap(byAct(d, "backup.go"));
  ok(p.say() === "Unlock names first." && copyWire.length === 0 && p.sheet().querySelector("[data-vault-gate]") && byAct(p.sheet(), "vault.unlock"),
    "P5 with names locked the Sheet shows the one Unlock, and Open and check says to unlock first and fetches nothing: " + p.say());
  await p.unlock();
  ok(!!p.sheet() && p.fileSay() === "Key file chosen." && /open on this phone/.test((p.sheet().querySelector("[data-vault-gate]") || { textContent: "" }).textContent), "P6 the one unlock opens names under the Sheet, which keeps the key file");
  /* the fixture's night holds every table of the list, table i with i + 1 rows */
  const NT = E.BACKUP_TABLES.length, NR = NT * (NT + 1) / 2;
  const wire0 = p.wire.length, console0 = consoleUsed.length;
  await p.go();
  const r1 = p.rows();
  ok(p.say() === NT + " tables, " + NR + " rows. Every count matches." && r1.length === NT && r1[0] === "draft|1|Count matches" && r1[8] === "vault_outbox|9|Count matches" && p.tones().every((c) => c === "amb-pos")
    && /Taken 20 Dec 2026, 02:30\./.test(p.sheet().querySelector("#backupOut").textContent) && copyWire.join() === "/all/maker/backup/backup/" + DAY,
    "P7 Open and check fetches that one copy and draws each table, its rows and its word, and one line: " + p.say() + " " + r1.slice(0, 2).join(" ; "));
  const sent = p.wire.slice(wire0).concat(copySent).join("\n"), page = d.body.innerHTML;
  ok(!sent.includes(K.jwk.d) && !sent.includes(K.file.vault.ct) && !sent.includes(PASS) && !sent.includes(ROW_WORD) && p.wire.length === wire0 && !page.includes(ROW_WORD) && !page.includes(K.jwk.d)
    && p.store() === storeBefore && consoleUsed.length === console0,
    "P8 nothing opened leaves the phone: the only request is the sealed copy's GET, none carries the key, the password or a row, no row is drawn, nothing is kept in storage, nothing goes to the console: " + p.wire.slice(wire0).join(" | "));
  await p.kind("orderexport"); await p.go();
  const ro = p.rows();
  ok(p.say() === "1 of 4 tables does not match." && ro.join(" ; ") === "ev|2|Matches ; ord|1|Matches ; meta|1|Matches ; chat|4|Differs" && p.tones().join() === "amb-pos,amb-pos,amb-pos,amb-neg",
    "P9 the orders: a table that does not match its hash is drawn Differs in the negative tone, and the line counts it: " + p.say() + " " + ro.join(" ; "));
  await p.kind("bookexport"); await p.go();
  ok(p.say() === "3 entries, revision 1,632. Counts match." && p.rows().join(" ; ") === "entries|3|Count matches ; purchases|1|Counted ; sales|2|Counted",
    "P10 the Book: its entries and revision in the line, its log and collections in the table: " + p.say());
  const bookWas = copies["bookexport/" + DAY];
  copies["bookexport/" + DAY] = JSON.stringify(await bookCopy(K.pub, { rev: 1631 })); await p.go();
  const revOnly = p.say();
  copies["bookexport/" + DAY] = JSON.stringify(await bookCopy(K.pub, { rev: 1631, entries: 4 })); await p.go();
  const revAndCount = p.say();
  copies["bookexport/" + DAY] = bookWas;
  ok(revOnly === "The revision differs." && revAndCount === "The revision differs. 1 of 3 counts does not match.",
    "P10b a Book whose revision is off says so alone, with no space left over, and beside a count that does not match: " + [revOnly, revAndCount].join(" | "));
  await p.kind("backup");
  p.night().value = DAY0; p.night().dispatchEvent(new p.w.Event("change", { bubbles: true })); await p.work.quiet();
  const otherWas = copies["backup/" + DAY0];
  copies["backup/" + DAY0] = JSON.stringify(dc); await p.go();
  const misfiled = p.say(), misRows = p.rows().length;
  copies["backup/" + DAY0] = otherWas;
  ok(misfiled === "Taken on 20 Dec 2026, not the night asked for. " + NT + " tables, " + NR + " rows. Every count matches." && misRows === NT,
    "P17 a copy filed under a night that is not its own day (Kuala Lumpur time) says so before its line, its tables still drawn: " + misfiled);
  await p.go();
  const otherKey = p.say();
  list.kinds.backup.unshift({ date: "2026-12-21", bytes: 10, uploaded: "2026-12-21T18:31:00.000Z" });
  copyMode = "500";
  await p.go(); const s500 = p.say();
  copyMode = "big"; await p.go(); const sBig = p.say();
  copyMode = "ok"; delete copies["backup/" + DAY0]; await p.go(); const s404 = p.say();
  ok(otherKey === "This key did not open that copy." && s500 === "The copy could not be fetched. Nothing was opened." && sBig === "That copy is too large to open here. Nothing was opened." && s404 === "That night is not kept."
    && p.rows().length === 0,
    "P11 a copy sealed to another key, a fetch that fails, a copy over the phone's 24 MB and a night not kept are each said in their own words, with no table drawn: " + [otherKey, s500, sBig, s404].join(" | "));
  copyMode = "stream"; answerCopy.cancelled = false; await p.go();
  ok(p.say() === "That copy is too large to open here. Nothing was opened." && answerCopy.cancelled === true && !!answerCopy.pulled && answerCopy.pulled() <= 26,
    "P12 a copy with no size said is counted as it comes and stopped past the phone's 24 MB, the read cancelled: " + p.say() + " after " + (answerCopy.pulled ? answerCopy.pulled() : 0) + " MB");
  copyMode = "ok";
  /* a lock while a copy is on its way stops the check, and the late answer draws nothing */
  p.night().value = DAY; p.night().dispatchEvent(new p.w.Event("change", { bubbles: true })); await p.work.quiet();
  let release; held["backup/" + DAY] = new Promise((r) => { release = r; });
  /* the copy is held on its way, so the page's work is not quiet until it lands: a few turns of the loop stand in for quiet() here */
  const turns = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 5)); };
  byAct(d, "backup.go").click(); for (let i = 0; i < 50 && p.say() !== "Fetching."; i++) await turns();   /* the key opens first, slowly on a busy machine */
  const midSay = p.say();
  const now13 = p.w.Date.now;
  Object.defineProperty(d, "hidden", { configurable: true, get: () => true }); d.dispatchEvent(new p.w.Event("visibilitychange")); await turns(); const hidSay = p.say();
  p.w.Date.now = () => now13.call(p.w.Date) + 1800000; d.dispatchEvent(new p.w.Event("visibilitychange")); await turns(); p.w.Date.now = now13;
  Object.defineProperty(d, "hidden", { configurable: true, get: () => false });
  const lockedSay = p.say();
  delete held["backup/" + DAY]; release(); await new Promise((r) => setTimeout(r, 40)); await p.work.quiet();
  ok(midSay === "Fetching." && hidSay === "Fetching." && lockedSay === "Stopped when names locked. Nothing was kept." && p.say() === lockedSay && p.rows().length === 0 && p.fileSay() === "Key file chosen."
    && !!answerCopy.signal && answerCopy.signal.aborted === true,
    "P13 the page hidden while a copy is on its way leaves the check going, and names locking thirty minutes on aborts the fetch and stops the check; the copy that lands after draws nothing; the key file stays for the next try: " + [midSay, lockedSay, p.say()].join(" | "));
  await p.tap(byAct(p.sheet(), "backup.close"));
  const closed = !p.sheet();
  await p.openSheet();
  await p.tap(byAct(d, "backup.go"));
  ok(closed && p.fileSay() === "" && p.say() === "Choose the key file first.", "P14 closing the Sheet drops the key file: opened again, it asks for the file first: " + p.say());
  await p.tap(byAct(p.sheet(), "backup.close"));

  /* a key file the names password does not open (the service's key, sealed under another password), and a lapsed sign-in */
  list = { ...list, pub: WRONGPASS.pub };
  await p.openSheet(); await p.choose(WRONGPASS.text); await p.unlock(); await p.go();
  const wrongPass = p.say();
  list = { ...list, pub: K.pub };
  await p.tap(byAct(p.sheet(), "backup.close"));
  await p.openSheet(); await p.choose(K.text); await p.unlock();
  copyMode = "401"; await p.go();
  ok(wrongPass === "The names password does not open this key file." && p.say() === "Sign in again." && !d.getElementById("aEnded").hidden,
    "P15 a key file the names password does not open says so, and a lapsed sign-in says to sign in again and shows the lapse: " + [wrongPass, p.say()].join(" | "));
  const sentAll = p.wire.slice(wire0).concat(copySent).join("\n");
  ok([K, OTHER, WRONGPASS].every((k) => !sentAll.includes(k.jwk.d) && !sentAll.includes(k.file.vault.ct)) && !sentAll.includes(PASS) && !sentAll.includes(ROW_WORD)
    && p.store() === storeBefore && consoleUsed.length === console0 && !d.body.innerHTML.includes(ROW_WORD),
    "P8b after every kind, every refusal, a lock and a lapse: still no key, password or row sent or drawn, nothing kept in storage, nothing in the console: " + consoleUsed.slice(console0).join(" | "));
  copyMode = "ok";
  list = { refuse: "The Desk could not be reached." };
  const q = await open();
  await q.openSheet();
  ok(q.say() === "Backups could not be listed." && [...q.night().options].map((o) => o.textContent).join() === "Backups could not be listed.",
    "P16 a list that fails says so, in the select and the status line: " + q.say());
}
