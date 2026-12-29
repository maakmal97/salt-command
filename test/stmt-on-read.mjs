/* test/stmt-on-read.mjs: A STATEMENT SEALED AS IT IS READ (docs/plan-statement-on-read.md), the Desk, the Counter and the publish together.
 * The real Book, the Desk's Worker and the Counter's Worker, wired as live over stubbed stores, on the frozen book with invented accounts.
 *   R1  one set of rules: the Desk's builder writes the document the tool writes, every account of the frozen book at three moments, the day's
 *       turn among them, and its term, stages and marks are the tool's; and it never hands the engine every sale there is
 *   R2  the keys: the pair is the same on every run, the record's private half opens under the content key alone and matches the public half filed,
 *       the seal opens for its own account, stamp and day and for no other, and for neither a slip's nor a backup's label
 *   R3  the road: kv answers the build id as it always did; cloud answers the account's own statement at the Book's own revision; shadow builds it,
 *       says so in the log and hands over nothing; only_users keeps the cloud road to those accounts; a store with no table is kv
 *   R4  a tap: the statement carries the row the moment it books, sealed under the new stamp, where the old road reads updating
 *   R5  never a wrong "none": a code the roster has just lost, a username nobody holds, a bucket and a KV that does not answer are refused, and
 *       the Counter then does what it always did
 *   R6  the Counter: only for a page that can open it; on a key that is not the record's, a refusal, a fault or a silent Desk it is the old road,
 *       and yesterday's copy is not level once the day has turned; an admin code reads none; the brake sends the thirty-first ask down the old road
 *   R7  the poll: /account and /account/stamp give one `seen`, which a new moment does not move and a tap does, and the stamp carries no key and no ciphertext
 *   R8  the comparison: every account the same; a figure moved, a missing account, a key that does not open and a Book ahead are each told apart;
 *       a difference on the cloud road puts the old road back and wakes him, and the tally starts again
 *   R9  the switch: refused without his words, before the gate and to a name that is no account; back needs nothing; each write is read back
 *   R10 the copy the publish left is the answer while it is level: the Desk is told what the Counter holds and reads the Book only for another
 *       revision, day or build, and says so on the cloud road alone; it is believed only where the copy is in truth level
 * Every check is red under its own mutation (test/stmt-on-read.mutations.json). */
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { objectState } from "./orderbook-harness.mjs";
import { frozenBook } from "./frozen.mjs";
import { surface, Store } from "./test-surface-harness.mjs";
import { Book } from "../src/book.js";
import desk from "../src/worker.js";
import { buildLive, sealLive, stmtDay } from "../src/stmt-live.js";
import { bindBook } from "../src/book-read.js";
import STMT_SEAL from "../engine/stmt-seal.mjs";
import PRICING_RULES from "../engine/rules.mjs";
import POSITION from "../engine/position.mjs";
import * as C from "../tools/stmt-crypto.mjs";
import * as M from "../tools/make_statements.mjs";
import { mintSession } from "../stmt/orders.js";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify, BUILD = "0123456789abcdef", KEY = "stmt-on-read-key", V = "v1252";
const A = "ZZ1-AAA", B = "ZZ2-BBB", N = "ZZ3-NEW", ADM = "AZ4-ZZZ";
const USERS = { "aaaa-2222": A, "bbbb-3333": B, "cccc-4444": N, "dddd-5555": ADM };
const own = (o) => Object.entries(o);

export async function run({ ok }) {
  const book0 = () => { const b = frozenBook(); b.roster.push(A, B, N); b.sales.push({ rid: "s9001", customer: B, date: "2026-10-01", qty: 1, total: 100, cash: 40, deliveredQty: 1, product: "salt" }); return b; };
  const pairs = {}, cks = {};
  for (const u of Object.keys(USERS)) { cks[u] = await C.contentKey(KEY, u); pairs[u] = C.sealPair(cks[u]); }
  const keys = Object.fromEntries(own(pairs).map(([u, p]) => [u, p.pub]));
  const mapOf = (users, k, fx = 0, voids = 0) => ({ v: 1, fx, voids, accounts: Object.fromEntries(Object.keys(users).filter((u) => k[u]).map((u) => [u, { code: users[u], pub: k[u] }])) });
  const log = console.log, err = console.error;
  const hushed = async (f) => { const said = []; console.log = console.error = (...m) => said.push(m.join(" ")); try { return [await f(), said]; } finally { console.log = log; console.error = err; } };

  /* R1 */
  {
    const b = frozenBook(), codes = (b.roster || []).filter((c) => !c.endsWith("-R")); let same = 0, docs = 0; const differ = [];
    for (const at of ["2026-10-14T15:59:00Z", "2026-10-14T16:01:00Z", "2026-11-30T04:00:00Z"]) for (const c of codes) {
      const now = new Date(at), mine = buildLive(b, [], c, "aaaa-2222", BUILD + ".1", now), want = M.liveStatement(c, now, "aaaa-2222");
      if (J(mine) === J({ doc: want ? { ...want, buildId: BUILD + ".1" } : null })) { same++; if (want) docs++; } else differ.push(c + " " + at);
    }
    ok(codes.length > 30 && docs > 90 && !differ.length, "R1 the Desk writes the document the tool writes, for every account at three moments: " + J({ same, docs, differ: differ.slice(0, 3) }));
    /* a row of somebody else's that counts how often it is read: a statement hands the engine the rows of its own trips and never the whole list of sales */
    const looks = (alone, onTrip, whole) => {
      const b = frozenBook(), row = (rid, more) => b.sales.push({ rid, customer: A, date: "2026-10-01", qty: 1, total: 100, cash: 40, deliveredQty: 1, product: "salt", ...more }), trip = "t1759622400000"; let n = 0;
      b.roster.push(A); Object.defineProperty(b.sales[0], "seen", { get() { n++; return 1; }, enumerable: true, configurable: true });
      for (let i = 0; i < alone; i++) row("s9" + (100 + i)); for (let i = 0; i < onTrip; i++) row("s9" + (200 + i), { trip });
      const { doc } = buildLive(b, [], A, "aaaa-2222", BUILD + ".1", new Date("2026-10-14T04:00:00Z")); if (whole) POSITION.tripRows(b.sales, { trip }); return doc ? n : "no document";
    };
    const read = [looks(2, 0), looks(40, 0), looks(40, 3), looks(0, 2, true)];
    ok(J(read) === "[0,0,0,1]", "R1 a statement never hands the engine every sale there is, however many rows the account has, on a trip or not (the last is one such ask, seen): " + J(read));
    const R = PRICING_RULES.RULES;
    ok(R.holdDays === M.holdTerm() && J({ hide: R.hideDays, lock: R.lockDays, window: R.lateWindowDays }) === J(M.stageDays()), "R1 its term and stages are the master's, as the tool reads them: " + J([R.holdDays, M.holdTerm(), M.stageDays()]));
    ok(stmtDay(new Date("2026-10-14T15:59:59Z")) === "2026-10-14" && stmtDay(new Date("2026-10-14T16:00:00Z")) === "2026-10-15" && stmtDay(new Date("2026-10-14T16:00:00Z")) === M.klToday(new Date("2026-10-14T16:00:00Z")), "R1 the day turns at midnight in Kuala Lumpur, as the tool's does");
  }

  /* a statements folder as the publish reads one, and its records */
  const root = mkdtempSync(join(tmpdir(), "stmt-on-read-")), bookFile = join(root, "book.json");
  mkdirSync(join(root, "2026-12", "_kv"), { recursive: true });
  writeFileSync(join(root, "_users.json"), J(Object.fromEntries(own(USERS).map(([u, c]) => [c, u]))));
  writeFileSync(join(root, "_admins.json"), J({ [ADM]: 1 }));
  for (const u of Object.keys(USERS)) writeFileSync(join(root, "2026-12", "_kv", u + ".json"), J({ u, issued: "2026-12-01", wrap: { v: 2, salt: "x", iv: "x", ct: "x" }, env: await C.encryptWith(cks[u], J({ v: 1, issued: "2026-12-01", statements: [] })) }));
  const s = await surface();
  try {
    /* R2 */
    const now0 = new Date(), P = await import("../tools/stmt-publish.mjs");
    const plan = await P.planPublish(root, KEY, now0, [], null, null, null, { buildId: BUILD + ".1" }), rec = (u) => JSON.parse(plan.puts.find((x) => x.key === "u:" + u).value);
    const again = C.sealPair(await C.contentKey(KEY, "aaaa-2222")), other = C.sealPair(await C.contentKey("another", "aaaa-2222")), r2 = rec("aaaa-2222");
    const priv = JSON.parse(await C.decryptWith(cks["aaaa-2222"], r2.seal)), wrongCk = await C.decryptWith(cks["bbbb-3333"], r2.seal).then(() => "opened", () => "shut");
    ok(J(again) === J(pairs["aaaa-2222"]) && J(other.pub) !== J(again.pub) && J(plan.sealKeys) === J(keys) && J(priv) === J(again.priv) && r2.seal.kid === await STMT_SEAL.kidOf(again.pub)
      && wrongCk === "shut" && !J(plan.sealKeys).includes(again.priv.d) && !plan.puts.some((x) => x.value.includes(again.priv.d)),
    "R2 the pair is one on every run, its private half is in the record under the content key alone, and its public half alone is filed: " + J([wrongCk, Object.keys(plan.sealKeys).length]));
    const wrongKey = (await hushed(() => P.planPublish(root, "not-the-key", now0, [], null, null, null, { buildId: BUILD + ".1" })))[0];
    ok(J(wrongKey.sealKeys) === "{}" && P.keepSealKeys({}, USERS, { fx: 5 }, join(root, "k.json"), () => { throw new Error("asked"); }) === null, "R2 a run whose key opens no record makes no pair, and files none over those that stand");
    const { markAfter } = await import("../tools/roster-export.mjs"), marks = [markAfter({ seq: 9 }, { max: 12, events: [] }), markAfter({ seq: 9, fx: 4 }, { max: 12, events: [] }), markAfter({ seq: 9, fx: 4 }, { max: 12, voids: 2, events: [{ seq: 11 }, { seq: 10 }] })];
    let filed = "", puts = 0; const kvRun = (cmd, args) => { const a = [cmd].concat(args).join(" "); if (/kv key put/.test(a)) { puts++; filed = readFileSync(join(root, "k.json"), "utf8"); return ""; } if (!filed) throw new Error("404"); return filed; };
    writeFileSync(join(root, "_roster_export.json"), J(marks[2])); const fx = P.rosterMark(root), k1 = (await hushed(() => P.keepSealKeys(keys, USERS, fx, join(root, "k.json"), kvRun)))[0], k2 = P.keepSealKeys(keys, USERS, fx, join(root, "k.json"), kvRun);
    writeFileSync(join(root, "_roster_export.json"), J({ seq: 9 })); const fxOld = P.rosterMark(root); rmSync(join(root, "_roster_export.json")); const fxNone = P.rosterMark(root);
    ok(J(marks) === J([{ seq: 12, fx: 9 }, { seq: 12, fx: 4 }, { seq: 12, fx: 11, voids: 2 }]) && J([fx, fxOld, fxNone]) === J([{ fx: 11, voids: 2 }, { fx: 9 }, { fx: 0 }]) && k1 === "wrote" && k2 === "same" && puts === 1 && J(JSON.parse(filed)) === J({ v: 1, fx: 11, voids: 2, accounts: Object.fromEntries(Object.keys(USERS).sort().map((u) => [u, { code: USERS[u], pub: keys[u] }])) }),
      "R2 one value holds each account's code and key and what of the roster's entries they were made with, which a sale does not move, and it is written when it moves alone: " + J([marks, fx, fxOld, fxNone, k1, k2]));
    const doc = await STMT_SEAL.seal(again.pub, BUILD + ".1", "2026-10-14", "the text"), opens = (p, d) => STMT_SEAL.open(p, d).then((t) => t, () => "shut");
    const BO = (await import("../engine/backup-open.mjs")).default, asBackup = await crypto.subtle.importKey("jwk", { ...again.pub, ...again.priv }, { name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]);
    const got = [await opens(again.priv, doc), await opens(pairs["bbbb-3333"].priv, doc), await opens(again.priv, { ...doc, buildId: BUILD + ".2" }), await opens(again.priv, { ...doc, day: "2026-10-15" }), await opens(again.priv, { ...doc, v: 2 }),
      await BO.backupOpen(asBackup, doc).then(() => "opened", () => "shut"), await STMT_SEAL.seal(again.priv, "x", "y", "z").then(() => "sealed", () => "shut")];
    ok(J(got) === J(["the text", "shut", "shut", "shut", "shut", "shut", "shut"]), "R2 the seal opens for its own account, stamp and day, and for nothing else: " + J(got));
    ok((await import("../tools/sealsite.mjs")).matches(), "R2 the page carries the Desk's own seal");

    /* the Book, the Desk and the Counter, as live */
    const bk = new Book(objectState(), {}); let t = 0; bk.clock = () => "2026-10-28T10:00:" + String(10 + (t++ % 50)).padStart(2, "0") + ".000Z";
    const ns = { idFromName: (n) => n, get: () => ({ fetch: (r) => { paths.push(new URL(r.url).pathname); return bk.fetch(r); } }) }, paths = [];
    const pricing = { v: V, floors: { salt: { 1: 60 } }, sizes: [1] }, derived = { OPEN: { v: V, at: "2026-10-28T01:00:00.000Z", count: 0, byKey: {} }, TERMS: { creditDays: 7 }, REWARD: { stated: {} }, STOCK: { today: "2026-10-28", books: {} } };
    const load = (b) => bk.fetch(new Request("https://book/load", { method: "POST", body: J({ rev: "r", book: b, pricing, derived, v: V, stamped: "28 Oct 2026, 10:00 KL" }) })).then((r) => r.json());
    await load(book0());
    const db = new DatabaseSync(":memory:");
    for (const f of readdirSync(join(REPO, "migrations")).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(join(REPO, "migrations", f), "utf8"));
    const mkq = (a, sql) => { const st = db.prepare(sql); return { sql, run() { const x = st.run(...a); return { meta: { changes: Number(x.changes || 0) } }; }, first() { const x = st.get(...a); return x === undefined ? null : x; }, all() { return { results: st.all(...a) }; } }; };
    const D1 = { prepare(sql) { const o = mkq([], sql); o.bind = (...a) => mkq(a, sql); return o; }, batch(l) { return l.map((q) => (/^\s*select/i.test(q.sql) ? q.all() : q.run())); } };
    db.exec("UPDATE book_source SET mode='book'");
    const road = (mode, only = "") => db.prepare("UPDATE stmt_road SET mode=?, only_users=? WHERE one=1").run(mode, only);
    const queue = new Store(); await queue.put("stmt-users", J(USERS)); await queue.put("stmt-seal", J(mapOf(USERS, keys)));
    const deskEnv = { STMT_DESK_KEY: s.env.STMT_DESK_KEY, SALT_LEDGER: D1, BOOK: ns, SALT_QUEUE: queue, SALT_BOOK_KEY: "book-key-0123456789", REQUIRE_ACCESS: "0", ASSETS: { fetch: async () => Response.json({ id: BUILD, v: V }) } };
    const later = []; let asked = [], deskAnswer = null;
    const askDesk = (headers, e = deskEnv) => desk.fetch(new Request("https://salt.test/stmt/rev", { headers: { "X-Stmt-Desk": s.env.STMT_DESK_KEY, ...headers } }), e, { waitUntil: (p) => later.push(p) }).then(async (r) => ({ status: r.status, ...(await r.json()) }));
    s.env.DESK = { fetch: (r) => { asked.push(Object.fromEntries(r.headers)); return deskAnswer ? deskAnswer(r) : desk.fetch(r, deskEnv, { waitUntil: (p) => later.push(p) }); } };
    const rev = async () => (await (await bk.fetch(new Request("https://book/revno"))).json()).rev;
    const read = async (u, d) => JSON.parse(await STMT_SEAL.open(pairs[u].priv, d));

    /* R3 */
    const shipped = db.prepare("SELECT mode, only_users FROM stmt_road WHERE one=1").get(), id1 = BUILD + "." + await rev(), day = stmtDay(new Date());
    const kv = await askDesk({ "X-Stmt-Auth-User": "bbbb-3333" }), plain = await askDesk({});
    ok(shipped.mode === "kv" && shipped.only_users === "" && J(kv) === J({ status: 200, ok: true, id: id1 }) && J(plain) === J(kv), "R3 it ships as kv, and there an account asked for is answered with the build id alone: " + J([shipped, kv]));
    road("cloud");
    const [c1, said1] = await hushed(() => askDesk({ "X-Stmt-Auth-User": "bbbb-3333" })), d1 = c1.live ? await read("bbbb-3333", c1.live) : {};
    ok(c1.road === "cloud" && c1.id === id1 && c1.day === day && c1.live.buildId === id1 && c1.live.day === day && d1.buildId === id1 && d1.owed === 60 && /<table class="amb-table/.test(d1.body) && !J(c1).includes(B) && !/"owed"|"body"/.test(J(c1))
      && said1.some((x) => /^stmt live: sealed, \d+ ms$/.test(x)), "R3 on the cloud road the account's own statement, sealed, at the Book's revision, with no code and no figure in the clear: " + J([c1.id, c1.day, d1.owed, said1]));
    const none = (await hushed(() => askDesk({ "X-Stmt-Auth-User": "cccc-4444" })))[0], head = await askDesk({ "X-Stmt-Auth-User": "bbbb-3333", "X-Stmt-Head": "1" }), nokey = await desk.fetch(new Request("https://salt.test/stmt/rev", { headers: { "X-Stmt-Auth-User": "bbbb-3333" } }), deskEnv, {});
    ok(none.none === true && !none.live && J(head) === J({ status: 200, ok: true, id: id1, road: "cloud", day }) && nokey.status === 401, "R3 an account with nothing yet is none, a poll is answered the stamp and the road alone, and without the key nothing: " + J([none, head, nokey.status]));
    road("cloud", "aaaa-2222, bbbb-3333");
    const [inn, out] = (await hushed(async () => [await askDesk({ "X-Stmt-Auth-User": "bbbb-3333" }), await askDesk({ "X-Stmt-Auth-User": "cccc-4444" })]))[0];
    ok(!!inn.live && J(out) === J({ status: 200, ok: true, id: id1 }), "R3 kept to named accounts, those are served and any other is answered as before: " + J([!!inn.live, out]));
    road("shadow"); later.length = 0;
    const [sh, saidS] = await hushed(async () => { const r = await askDesk({ "X-Stmt-Auth-User": "bbbb-3333" }); await Promise.all(later); return r; });
    ok(J(sh) === J(plain) && later.length === 1 && saidS.some((x) => /^stmt live, shadow: sealed, \d+ ms$/.test(x)) && !saidS.join().includes("bbbb-3333"), "R3 in shadow it is built, its time is logged and nothing is handed over: " + J([sh, saidS]));
    const bare = await askDesk({ "X-Stmt-Auth-User": "bbbb-3333" }, { ...deskEnv, SALT_LEDGER: { ...D1, prepare: (q) => { if (/stmt_road/.test(q)) throw new Error("no such table: stmt_road"); return D1.prepare(q); } } }).catch((e) => String(e));
    ok(bare.id === id1 && !bare.road, "R3 a store with no such table is the old road: " + J(bare));
    bindBook(D1, ns);

    /* the Counter's records, sealed at the Book's revision as it stands */
    const publish = async (at = new Date()) => { const b = book0(); const p = await P.planPublish(root, KEY, at, [], null, null, null, { buildId: BUILD + "." + await rev() }); for (const x of p.puts) if (x.key.startsWith("u:")) await s.store.put(x.key, x.value); return b; };
    await publish();
    for (const u of Object.keys(USERS)) { const r = JSON.parse(s.store.values.get("u:" + u)); if (USERS[u] === B) { r.live = Object.assign({ at: new Date(Date.now() - 864e5).toISOString(), buildId: id1 }, await C.encryptWith(cks[u], J({ at: "x", body: "<p>the publish's copy</p>", owed: 60, buildId: id1 }))); delete r.liveNone; } s.store.values.set("u:" + u, J(r)); }
    const tok = {}; for (const u of Object.keys(USERS)) tok[u] = await mintSession(s.env, u);
    const get = async (u, path = "/account", can = "3") => { const r = await s.counter.fetch(new Request("https://counter.fixture.test" + path, { headers: { "X-Stmt-Session": tok[u], ...(can ? { "X-Stmt-Can": can } : {}) } }), s.env); const text = await r.text(); return { text, ...JSON.parse(text) }; };
    const openPage = async (u, live) => (live.v === 3 ? JSON.parse(await STMT_SEAL.open(JSON.parse(await C.decryptWith(cks[u], live.k)), live)) : JSON.parse(await C.decryptWith(cks[u], live)));

    /* R4 */
    road("cloud");
    const [r4a] = await hushed(() => get("bbbb-3333")), o4a = r4a.live ? await openPage("bbbb-3333", r4a.live) : {};
    const tap = await bk.fetch(new Request("https://book/tap", { method: "POST", body: J({ day, v: V, items: [{ id: "2031-01-02T01:00:00.000Z", status: "approved", collection: "sales", row: { customer: B, date: day, qty: 2, total: 200, cash: 0, deliveredQty: 2, product: "salt" } }] }) })).then((r) => r.json());
    const [r4b] = await hushed(() => get("bbbb-3333")), o4b = r4b.live ? await openPage("bbbb-3333", r4b.live) : {}, old4 = (await hushed(() => get("bbbb-3333", "/account", "")))[0];
    ok(tap.ok && r4a.liveStatus === "current" && r4a.live?.v === 3 && r4b.live?.v === 3 && o4a.owed === 60 && r4b.liveStatus === "current" && o4b.owed === 260 && o4b.buildId === BUILD + "." + await rev() && r4b.live.buildId === o4b.buildId && old4.liveStatus === "updating" && old4.live === null,
      "R4 the row is on their statement the moment it books, under the new stamp, where the old road reads updating: " + J([o4a.owed, o4b.owed, o4b.buildId, old4.liveStatus]));

    /* R5 */
    const refused = async (users, k, u, b = book0(), moved = []) => (await sealLive(b, moved, mapOf(users, k).accounts, u, id1, new Date()));
    const lost = book0(); lost.roster = lost.roster.filter((c) => c !== B); lost.sales = lost.sales.filter((x) => x.customer !== B);
    const r5 = [await refused(USERS, keys, "bbbb-3333", lost), await refused(USERS, keys, "eeee-6666"), await refused({ "bbbb-3333": A + "-R" }, keys, "bbbb-3333"), await refused(USERS, {}, "bbbb-3333"), await refused(USERS, keys, "constructor"), await refused(USERS, keys, "dddd-5555"), await refused(USERS, keys, "bbbb-3333", book0(), [B]), await refused(USERS, keys, "bbbb-3333", book0(), null)];
    ok(J(r5) === J([{ refuse: "not on the roster" }, { refuse: "no account" }, { refuse: "no account" }, { refuse: "no account" }, { refuse: "no account" }, { refuse: "not on the roster" }, { refuse: "moved" }, { refuse: "moved" }]), "R5 a code off the roster, a username nobody holds, a bucket, no key, an admin code and a code named since the map, or a Book that does not say, are refused, never none: " + J(r5));
    const faulty = [{ get: async () => { throw new Error("KV"); } }, new Store(), { get: async () => JSON.parse("{bbbb-3333 and ZZ2-BBB") }], down = [], saidDown = [];
    for (const q of faulty) { const [r, said] = await hushed(() => askDesk({ "X-Stmt-Auth-User": "bbbb-3333" }, { ...deskEnv, SALT_QUEUE: q })); down.push(r); saidDown.push(said.join()); }
    ok(down.every((r) => r.ok && r.refuse === "fault" && r.id === BUILD + "." + r.id.split(".")[1] && !r.live && !r.none) && /did not parse/.test(saidDown[2]) && !saidDown.join().includes("bbbb-3333"), "R5 a store that does not answer, holds nothing or holds nonsense is a refusal with the stamp, never none, and its text is not logged: " + J([down, saidDown]));
    /* a code renamed away, then given to someone else, before the publish that would move the account: Fable's case, on the Book itself */
    const os2 = new Book(objectState(), {}); let tick2 = 0; os2.clock = () => "2026-10-28T11:00:" + String(10 + (tick2++ % 50)).padStart(2, "0") + ".000Z";
    await os2.fetch(new Request("https://book/load", { method: "POST", body: J({ rev: "r", book: book0(), pricing, derived, v: V, stamped: "28 Oct 2026, 10:00 KL" }) }));
    const D2 = { prepare: (q) => D1.prepare(q), batch: (l) => D1.batch(l) }; bindBook(D2, { idFromName: (n) => n, get: () => ({ fetch: (r) => os2.fetch(r) }) });
    const tap2 = (items) => os2.fetch(new Request("https://book/tap", { method: "POST", body: J({ day, v: V, roster: true, items }) })).then((r) => r.json()), ask2 = async (u) => { const r = (await hushed(() => askDesk({ "X-Stmt-Auth-User": u }, { ...deskEnv, SALT_LEDGER: D2, BOOK: { idFromName: (n) => n, get: () => ({ fetch: (q) => os2.fetch(q) }) } })))[0]; return r.live ? "owes " + (await read(u, r.live)).owed : r.none ? "none" : r.refuse; };
    const idOf = (n) => "2031-01-03T0" + n + ":00:00.000Z", steps = [await ask2("bbbb-3333")];
    const did = [(await tap2([{ id: idOf(1), status: "approved", collection: "rename", row: { from: B, to: "ZZ5-CCC" }, entry: { at: idOf(1), payload: { mode: "rename", from: B, to: "ZZ5-CCC" } } }])).ok]; steps.push(await ask2("bbbb-3333"));
    did.push((await tap2([{ id: idOf(2), status: "approved", collection: "roster", row: { code: B, kind: "customer" } }])).ok); steps.push(await ask2("bbbb-3333"));
    did.push((await tap2([{ id: idOf(3), status: "approved", collection: "sales", row: { customer: B, date: day, qty: 7, total: 777, cash: 0, deliveredQty: 7, product: "salt" } }])).ok); steps.push(await ask2("bbbb-3333"), await ask2("aaaa-2222"));
    const after2 = await (await os2.fetch(new Request("https://book/read?moved=0"))).json(), bare2 = await (await os2.fetch(new Request("https://book/read"))).json(), junk = await (await os2.fetch(new Request("https://book/read?moved=1%20OR%201"))).json(), last = await (await os2.fetch(new Request("https://book/read?moved=2"))).json(), mid = await (await os2.fetch(new Request("https://book/read?moved=1"))).json();
    ok(J(did) === "[true,true,true]" && J(steps.slice(0, 4)) === J(["owes 60", "moved", "moved", "moved"]) && !/moved|fault/.test(steps[4]) && J(after2.moved.sort()) === J([B, "ZZ5-CCC"]) && J(last.moved) === "[]" && J(mid.moved) === J([B]) && !("moved" in bare2) && !("moved" in junk),
      "R5 a code renamed away and given to someone else before the next publish is refused at every step, and nobody else is: " + J([did, steps, after2.moved, last.moved]));
    await queue.put("stmt-seal", J(mapOf({ ...USERS, "bbbb-3333": "ZZ5-CCC", "cccc-4444": B }, keys, 2))); steps.push(await ask2("bbbb-3333"), await ask2("cccc-4444"));
    ok(steps[5] === "owes 60" && steps[6] === "owes 777", "R5 and once the publish has filed the new codes, each account is served its own again: " + J(steps.slice(5)));
    /* and taken back, in every order, under the map that holds them all (Fable's second and third reads) */
    const void2 = (ids) => os2.fetch(new Request("https://book/void", { method: "POST", body: J({ ids }) })).then((r) => r.json()), both5 = async () => [await ask2("bbbb-3333"), await ask2("cccc-4444"), await ask2("aaaa-2222")], undo = [];
    const undoIn = async (order) => { for (const ids of order) { await void2(ids.map(idOf)); undo.push(await both5()); } };
    const rows2 = () => [{ id: idOf(1), status: "approved", collection: "rename", row: { from: B, to: "ZZ5-CCC" }, entry: { at: idOf(1), payload: { mode: "rename", from: B, to: "ZZ5-CCC" } } }, { id: idOf(2), status: "approved", collection: "roster", row: { code: B, kind: "customer" } }];
    await void2([idOf(3)]); const lone = await both5(); await undoIn([[1], [2]]);
    let seq2 = 3, voided2 = 3; const refile = async () => { for (const it of rows2()) await tap2([it]); seq2 += 2; await queue.put("stmt-seal", J(mapOf({ ...USERS, "bbbb-3333": "ZZ5-CCC", "cccc-4444": B }, keys, seq2, voided2 - 1))); return both5(); };
    const file1 = await refile(); await undoIn([[2], [1]]); voided2 += 2; const file2 = await refile(); await undoIn([[1, 2]]);
    ok(lone[0] === "owes 60" && lone[1] === "none" && [file1, file2].every((f) => f[0] === "owes 60" && f[1] === "none") && undo.length === 5 && undo.every((u) => u[0] === "moved" && (u[1] === "moved" || u[1] === "none") && u[2] === lone[2]) && [undo[1], undo[3], undo[4]].every((u) => u[1] === "moved"),
      "R5 the rename and the registration taken back, the first first, the last first or both at once, and nobody is handed another's rows, nor anybody else refused: " + J([lone, undo, file1, file2]));
    await queue.put("stmt-seal", J(mapOf(USERS, keys, seq2, voided2 + 1))); const lifted = await both5(); await queue.put("stmt-seal", J({ ...mapOf(USERS, keys, seq2), voids: undefined })); const noCount = await ask2("bbbb-3333"); await queue.put("stmt-seal", J(mapOf(USERS, keys)));
    ok(lifted[0] === "owes 60" && noCount === "moved", "R5 and the next publish's map lifts it, while one that says nothing of any taken back is held to there having been none: " + J([lifted, noCount]));

    /* R6 */
    const nowId = BUILD + "." + await rev(), sealFor = (u, over = {}) => STMT_SEAL.seal(pairs[u].pub, nowId, day, J({ owed: 1, buildId: nowId })).then((d) => ({ ...d, ...over }));
    const kvCopy = async (at, id = nowId) => { const r = JSON.parse(s.store.values.get("u:bbbb-3333")); r.live = Object.assign({ at, buildId: id }, await C.encryptWith(cks["bbbb-3333"], J({ at, body: "<p>the publish's copy</p>", owed: 7, buildId: id }))); s.store.values.set("u:bbbb-3333", J(r)); };
    const answer = (body, status = 200) => { deskAnswer = async () => Response.json({ ok: true, id: nowId, road: "cloud", day, ...body }, { status }); };
    await kvCopy(new Date().toISOString());
    const six = {}, one = async (name, u = "bbbb-3333", can = "3", path = "/account") => { six[name] = (await hushed(() => get(u, path, can)))[0]; };
    asked = []; await one("cannot", "bbbb-3333", ""); const quiet = asked.length === 1 && !asked[0]["x-stmt-auth-user"];
    answer({ live: await sealFor("aaaa-2222") }); await one("otherKey");
    answer({ live: await sealFor("bbbb-3333", { buildId: BUILD + ".1" }) }); await one("otherStamp");
    answer({ refuse: "no key" }); await one("refused");
    let n6 = 0; deskAnswer = async (r) => { n6++; if (r.headers.get("X-Stmt-Auth-User")) throw new Error("silent"); return Response.json({ ok: true, id: nowId }); }; await one("silent");
    answer({ refuse: "fault" }); await kvCopy(new Date(Date.now() - 864e5).toISOString()); await one("yesterday");
    answer({ refuse: "not on the roster" }); await one("admin", "dddd-5555");
    const served = (r) => r.live && r.live.v !== 3 && r.live.ct ? "the copy" : r.live && r.live.v === 3 ? "the Desk's" : null;
    ok(quiet && ["cannot", "otherKey", "otherStamp", "refused", "silent"].every((k) => six[k].liveStatus === "current" && served(six[k]) === "the copy") && n6 === 3,
      "R6 a page that says nothing, a key not this record's, another stamp, a refusal and a Desk that does not answer are all the old road, the publish's copy: " + J(Object.fromEntries(own(six).map(([k, r]) => [k, [r.liveStatus, served(r)]]))));
    ok(six.yesterday.liveStatus === "updating" && six.yesterday.live === null && !six.yesterday.seen && six.admin.liveStatus === "none" && !!six.admin.seen, "R6 once the day has turned yesterday's copy is not level, and an admin code reads none: " + J([six.yesterday.liveStatus, six.admin.liveStatus]));
    /* the limit is AbortSignal's: the milliseconds asked for are kept and the wait is cut short, so the abort itself is what is seen */
    const alive = setTimeout(() => {}, 5000), realTimeout = AbortSignal.timeout, waits = []; AbortSignal.timeout = (ms) => { waits.push(ms); return realTimeout.call(AbortSignal, 20); };
    let slow; try { deskAnswer = (r) => (r.headers.get("X-Stmt-Auth-User") ? new Promise((_, no) => r.signal.addEventListener("abort", () => no(new Error("aborted")))) : Promise.resolve(Response.json({ ok: true, id: nowId }))); await kvCopy(new Date().toISOString()); slow = (await hushed(() => get("bbbb-3333")))[0]; } finally { AbortSignal.timeout = realTimeout; clearTimeout(alive); }
    ok(slow.liveStatus === "current" && served(slow) === "the copy" && J(waits) === "[4000,2000]", "R6 a Desk silent for four seconds is asked for the stamp alone, for two more, and then the copy answers: " + J([slow.liveStatus, waits]));
    deskAnswer = async (r) => { if (r.headers.get("X-Stmt-Auth-User") && !r.headers.get("X-Stmt-Head")) throw new Error("slow"); return Response.json({ ok: true, id: nowId, ...(r.headers.get("X-Stmt-Head") ? { road: "cloud", day } : {}) }); };
    const slowNow = (await hushed(() => get("bbbb-3333")))[0]; await kvCopy(new Date(Date.now() - 864e5).toISOString()); const slowOld = (await hushed(() => get("bbbb-3333")))[0]; await kvCopy(new Date().toISOString());
    ok(served(slowNow) === "the copy" && !!slowNow.seen && slowOld.liveStatus === "updating" && !slowOld.live, "R6 a Desk too slow for the document still says the day, and yesterday's copy is not level: " + J([slowNow.liveStatus, slowOld.liveStatus]));
    /* the brake counts by the clock's minute, for the whole process: another section opening the same account in that minute, or the minute turning
       under the loop, moved the thirty. The two loops run in one still minute of their own, two away and inside the same day */
    const wall6 = Date.now, t6 = wall6(), still6 = t6 + (stmtDay(new Date(t6 + 120000)) === stmtDay(new Date(t6)) ? 120000 : -120000);
    let braked; deskAnswer = null; const roads = [], late = s.store.values.get("u:bbbb-3333");
    try { Date.now = () => still6;
    await hushed(async () => { for (let i = 0; i < 34; i++) { asked = []; await get("aaaa-2222"); roads.push(asked[0]["x-stmt-auth-user"] ? (asked[0]["x-stmt-head"] ? "stamp" : "document") : "nobody"); } });
    await kvCopy(new Date(Date.now() - 864e5).toISOString()); await hushed(async () => { for (let i = 0; i < 34; i++) braked = await get("bbbb-3333"); }); s.store.values.set("u:bbbb-3333", late);
    } finally { Date.now = wall6; }
    ok(roads.filter((x) => x === "document").length === 30 && roads.slice(-4).every((x) => x === "stamp") && braked.liveStatus === "updating" && !braked.live, "R6 thirty documents a minute an account, then the stamp alone, and a copy of yesterday is not level there either: " + J([roads.filter((x) => x === "document").length, braked.liveStatus]));
    road("kv"); const same6 = async (can) => { const r = (await hushed(() => get("cccc-4444", "/account", can)))[0]; delete r.text; return J(r); }, sameSt = async (can) => { const r = (await hushed(() => get("bbbb-3333", "/account/stamp", can)))[0]; delete r.text; return J(r); };
    ok(await same6("3") === await same6("") && await sameSt("3") === await sameSt("") && !(await same6("3")).includes("seen"), "R6 on the old road a page that can is answered what one that cannot is, to the letter"); road("cloud");

    /* R10: the copy the publish left is the answer while it is level, and the Desk builds only once something has moved */
    {
    const build = () => paths.filter((p) => p === "/read").length;
    const lvl = async (u, before) => { if (before) await before(); asked = []; paths.length = 0; const [r, said] = await hushed(() => get(u)); return { st: r.liveStatus, from: served(r), seen: !!r.seen, built: build(), have: asked[0]["x-stmt-have"] || "", asks: asked.length, said: said.join(" ") }; };
    const now11 = BUILD + "." + await rev(), today = () => new Date().toISOString(), putNone = async (id) => { const r = JSON.parse(s.store.values.get("u:cccc-4444")); r.live = null; r.liveNone = id; s.store.values.set("u:cccc-4444", J(r)); };
    const a11 = await lvl("bbbb-3333", () => kvCopy(today(), now11));
    ok(a11.st === "current" && a11.from === "the copy" && a11.seen && a11.built === 0 && a11.have === now11 + "|" + day && a11.asks === 1 && !/sealed no statement/.test(a11.said) && /stmt live: level/.test(a11.said),
      "R10 a copy of today's at the Book's revision is served after one question, with no read of the Book: " + J([a11.st, a11.from, a11.built, a11.asks]));
    const b11 = [await lvl("bbbb-3333", () => kvCopy(today(), BUILD + ".1")), await lvl("bbbb-3333", () => kvCopy(new Date(Date.now() - 864e5).toISOString(), now11)), await lvl("bbbb-3333", () => kvCopy("no date", now11)), await lvl("bbbb-3333", () => kvCopy(today(), "f".repeat(16) + now11.slice(16)))];
    ok(b11.every((x) => x.st === "current" && x.from === "the Desk's" && x.built === 1) && b11[2].have === "", "R10 one of an older revision, of yesterday, with no day to read or of another build is not, and the Desk builds: " + J(b11.map((x) => [x.st, x.from, x.built])));
    const c11 = [await lvl("cccc-4444", () => putNone(now11)), await lvl("cccc-4444", () => putNone(BUILD + ".1"))];
    ok(c11.every((x) => x.st === "none" && x.seen && x.built === 1 && x.have === ""), "R10 an account the publish proved has none is asked in full, since midnight can give it one and its record keeps no day: " + J(c11.map((x) => [x.st, x.built])));
    /* the Desk answers level on the cloud road alone, and to nobody it is kept from */
    const with11 = { "X-Stmt-Auth-User": "bbbb-3333", "X-Stmt-Have": now11 + "|" + day }, plain11 = J({ status: 200, ok: true, id: now11 }), off11 = [];
    for (const [m, only] of [["kv", ""], ["shadow", ""], ["cloud", "aaaa-2222"]]) { road(m, only); off11.push((await hushed(() => askDesk(with11)))[0]); } road("cloud");
    const on11 = (await hushed(() => askDesk(with11)))[0], bare11 = (await hushed(() => askDesk({ "X-Stmt-Have": now11 + "|" + day })))[0];
    ok(off11.every((x) => J(x) === plain11) && J(bare11) === plain11 && J(on11) === J({ status: 200, ok: true, id: now11, road: "cloud", day, level: true }), "R10 level is said on the cloud road alone, to an account named and served there: " + J([off11, bare11, on11]));
    /* a build that fails while the Book moves: the copy is held to the Book as it stands after */
    await kvCopy(today(), BUILD + ".1"); let moved11 = false; const read11 = queue.get.bind(queue); queue.get = async (k, t) => { if (k !== "stmt-seal") return read11(k, t); if (!moved11) { moved11 = true; await kvCopy(today(), BUILD + "." + await rev());
      await bk.fetch(new Request("https://book/tap", { method: "POST", body: J({ day, v: V, items: [{ id: "2031-01-02T01:30:00.000Z", status: "approved", collection: "sales", row: { customer: A, date: day, qty: 1, total: 70, cash: 0, deliveredQty: 1, product: "salt" } }] }) })); } throw new Error("no store"); };
    const f11 = (await hushed(() => askDesk({ ...with11, "X-Stmt-Have": BUILD + ".1|" + day })))[0]; queue.get = read11;
    ok(moved11 && f11.refuse === "fault" && f11.id === BUILD + "." + await rev() && f11.id !== now11, "R10 a build that failed while the Book moved answers with the Book's revision after it, not before: " + J([f11.refuse, f11.id !== now11]));
    await kvCopy(today(), BUILD + ".1"); deskAnswer = async () => Response.json({ ok: true, id: now11, road: "cloud", day, level: true }); const [lie, lieSaid] = await hushed(() => get("bbbb-3333")); deskAnswer = null;
    ok(lie.liveStatus === "updating" && !lie.live && !lie.seen && /a copy called level that is not/.test(lieSaid.join(" ")), "R10 a Desk that calls level a copy that is not is not believed, and the log says so: " + J([lie.liveStatus, lieSaid.length]));
    asked = []; await hushed(() => get("bbbb-3333", "/account/stamp")); const poll = asked[0]["x-stmt-have"]; road("shadow"); later.length = 0; const sha = await lvl("bbbb-3333", async () => kvCopy(today(), BUILD + "." + await rev())); const [, saidL] = await hushed(() => Promise.all(later)); road("cloud"); await kvCopy(today(), BUILD + ".1");
    ok(poll === undefined && sha.st === "current" && sha.from === "the copy" && !sha.seen && sha.built === 1 && /stmt live, shadow: level, sealed, \d+ ms/.test(sha.said + saidL.join(" ")), "R10 a poll says nothing of what is held, and in shadow it is built all the same and the log says it was level: " + J([poll || null, sha.st, sha.built, saidL]));
    }

    /* R7 */
    const id7 = BUILD + "." + await rev();
    const [p1, st1, p2] = (await hushed(async () => [await get("bbbb-3333"), await get("bbbb-3333", "/account/stamp"), await get("bbbb-3333")]))[0];
    await bk.fetch(new Request("https://book/tap", { method: "POST", body: J({ day, v: V, items: [{ id: "2031-01-02T02:00:00.000Z", status: "approved", collection: "sales", row: { customer: A, date: day, qty: 1, total: 90, cash: 0, deliveredQty: 1, product: "salt" } }] }) }));
    const st2 = (await hushed(() => get("bbbb-3333", "/account/stamp")))[0], oldSt = await get("bbbb-3333", "/account/stamp", "");
    deskAnswer = async () => Response.json({ ok: true, id: st2.seen.split("|")[0], road: "cloud", day: "2031-01-01" }); const turned = await get("bbbb-3333", "/account/stamp"); deskAnswer = null;
    ok(!!p1.seen && p1.seen === id7 + "|" + day && st1.seen === p1.seen && p2.seen === p1.seen && st2.seen !== p1.seen && !oldSt.seen && turned.seen === st2.seen.split("|")[0] + "|2031-01-01", "R7 an open and a poll give one stamp, which another moment leaves and a tap or the day's turn moves; an older page is given none: " + J([p1.seen, st1.seen, st2.seen, oldSt.seen || null]));
    ok(!/"(ct|epk|k|kid|seal)"/.test(st1.text) && st1.live === null && !/"seal"/.test(p1.text), "R7 the stamp carries no key and no ciphertext, and the record's seal goes nowhere but beside the document: " + st1.text);

    /* R8 */
    const { compareRound } = await import("../tools/stmt-compare.mjs"), { move, readRoad, readTally, TALLY_KEY } = await import("../tools/stmt-road.mjs");
    const viewNow = async () => { const { unshape } = await import("../src/book.js"); return unshape(await (await bk.fetch(new Request("https://book/read"))).json()).book; };
    const store = new Map(), slept = []; let pushes = 0, d1Fails = false;
    const wr = (args) => { if (args[0] === "kv") { if (args[2] === "get") return store.has(args[3]) ? { code: 0, out: store.get(args[3]) } : { code: 1, out: "error - 404: not found" }; store.set(args[3], readFileSync(args[args.indexOf("--path") + 1], "utf8")); return { code: 0, out: "" }; }
      if (d1Fails) return { code: 1, out: "{\"error\":{\"text\":\"D1 is down\"}}" };
      const sql = JSON.parse(args[args.indexOf("--command") + 1]); return { code: 0, out: J([{ success: true, results: /^SELECT/i.test(sql) ? db.prepare(sql).all() : (db.exec(sql), []) }]) }; };
    let mine = await viewNow(); writeFileSync(bookFile, J(mine));
    const round = async (over = {}) => { const b = JSON.parse(readFileSync(bookFile, "utf8")), S = { ...M };
      const { statementEngine } = await import("../src/statement.js"), mk = await import("../stmt/marks.js"), w = await import("../stmt/words.js");
      Object.assign(S, statementEngine(b, { holdTerm: M.holdTerm, stageDays: M.stageDays }, { ...mk, ...w, statementCss: () => "" }));
      const f = async (url, init) => { if (String(url).includes("/push/send")) { pushes++; return Response.json({ ok: true }); } const r = await desk.fetch(new Request(url, init), over.env || deskEnv, {}); if (!over.touch) return r; const j = await r.json(); over.touch(j); return Response.json(j, { status: r.status }); };
      return (await hushed(async () => compareRound({ env: { STMT_KEY: KEY, SALT_BOOK_KEY: deskEnv.SALT_BOOK_KEY, SALT_BOOK_REV: String(over.rev || await rev()), PUSH_KEY: "p" }, root, bookFile, fetchImpl: f, run: wr, statements: async () => S, tries: 1, wait: 0, sleep: async (ms) => { slept.push(ms); if (over.lagged) over.lagged(); }, ...(over.clock ? { clock: over.clock } : {}) })))[0]; };
    road("kv"); await round(); const onKv = JSON.parse(store.get(TALLY_KEY)); store.delete(TALLY_KEY); road("shadow");
    const held = () => JSON.parse(store.get(TALLY_KEY)), g1 = await round(), g2 = await round(), same = held();
    await bk.fetch(new Request("https://book/tap", { method: "POST", body: J({ day, v: V, items: [{ id: "2031-01-02T03:00:00.000Z", status: "approved", collection: "sales", row: { customer: A, date: day, qty: 1, total: 95, cash: 0, deliveredQty: 1, product: "salt" } }] }) }));
    mine = await viewNow(); writeFileSync(bookFile, J(mine)); const g3 = await round(), tally = held();
    ok(g1.code === 0 && g1.compared.n === 4 && g1.compared.equal === 3 && g1.compared.none === 1 && g1.compared.refused === 1 && !g1.compared.bad.length && onKv.moves === 0 && onKv.runs === 1 && !slept.length && same.moves === 1 && same.runs === 2 && g2.code === 0 && g3.code === 0 && tally.moves === 2 && tally.runs === 3
      && !own(USERS).some(([u]) => (g1.lines.join() + g3.lines.join()).includes(u)), "R8 every account the same, an account with nothing yet and the admin code as they should be, and the tally counts a move of the Book, not the same revision twice and not a run on the old road: " + J([g1.lines, onKv, same, tally]));
    const ahead = await round({ rev: 1 }); ok(ahead.code === 0 && !ahead.compared && /not compared: the Book is at revision/.test(ahead.lines.join()) && held().runs === 3 && held().blind.faults === 0, "R8 a Book that has moved since the export is not compared, and says so: " + ahead.lines.join());
    const cases = { figure: () => { const b = JSON.parse(J(mine)); b.sales.find((x) => x.customer === B).total += 1; writeFileSync(bookFile, J(b)); }, back: () => writeFileSync(bookFile, J(mine)) };
    road("cloud"); cases.figure(); pushes = 0; const bad = await round(), after = readRoad(wr), t2 = held(); cases.back();
    ok(bad.code === 1 && J(bad.compared.bad) === J([{ code: B, why: "differs" }]) && after.mode === "kv" && pushes === 1 && t2.moves === 0 && t2.broke.codes.length === 1 && bad.lines.some((x) => x.startsWith("::error::") && x.includes(B)) && bad.lines.some((x) => /back on the old road, read back/.test(x)),
      "R8 one figure moved is named by its code, the old road is put back, he is woken and the tally starts again: " + J([bad.lines, after, pushes]));
    const why = async (touch) => (await round({ touch })).compared.bad.map((x) => x.why).join(), acc = (j, u) => j.accounts[u];
    const told = [await why((j) => { j.accounts["bbbb-3333"] = { none: true }; }), await why((j) => { acc(j, "bbbb-3333").live = acc(j, "aaaa-2222").live; }), await why((j) => { j.accounts["cccc-4444"] = { refuse: "no account" }; }), await why((j) => { j.accounts["eeee-6666"] = { none: true }; }), await why((j) => { j.accounts["dddd-5555"] = { none: true }; })];
    ok(J(told) === J(["none, and a statement here", "does not open with the account's key", "refused: no account", "answered for an account this checkout does not name", "sealed for a code the roster does not hold"]), "R8 a wrong none, another's document, a refusal, a stranger and an admin code sealed are each told apart: " + J(told));
    ok(J(slept) === "[65000]", "R8 a stranger is asked about once more after a minute, for the Desk's map may be that old, and no other fault is: " + J(slept));
    /* the map a minute old: right the second time is no difference; a code moved since is no difference and no pass */
    road("cloud"); store.delete(TALLY_KEY); pushes = 0; let old1 = true;
    const lag = await round({ touch: (j) => { if (old1) delete j.accounts["cccc-4444"]; }, lagged: () => { old1 = false; } }), afterLag = held(), behind = await round({ touch: (j) => { j.accounts["bbbb-3333"] = { refuse: "moved" }; } });
    ok(lag.code === 0 && lag.compared.equal === 3 && afterLag.moves === 1 && behind.code === 0 && !behind.compared && held().blind.faults === 1 && held().moves === 1 && readRoad(wr).mode === "cloud" && pushes === 0 && slept.length === 3, "R8 an account the Desk had not heard of yet is level the second time, and a code moved since its map is neither a difference nor a pass: " + J([lag.lines, behind.lines, held()]));
    /* a check that cannot be made: three in a row on the cloud road, or a day, is red and wakes him; on shadow it is a line */
    const noKey = { env: { ...deskEnv, SALT_BOOK_KEY: "another" } }, b2 = await round({ touch: (j) => { delete j.accounts["aaaa-2222"]; } }), mid8 = readRoad(wr).mode, b3 = await round(noKey), left = readRoad(wr).mode; road("shadow"); const quiet3 = await round(noKey), okAgain = await round(), cleared = held();
    ok(b2.code === 0 && b3.code === 1 && pushes === 1 && mid8 === "cloud" && left === "kv" && b3.lines.some((x) => x.startsWith("::error::")) && quiet3.code === 0 && okAgain.code === 0 && !cleared.blind, "R8 three checks in a row that could not be made, an account the map lacks among them, are red, wake him and put customers back while they are on the new road, and only then, and one that can clears the count: " + J([b2.lines, b3.lines, quiet3.lines]));
    road("cloud"); const soon = await round({ rev: 1 }), nextDay = await round({ rev: 1, clock: () => new Date(Date.now() + 25 * 3600000) }), backAt = readRoad(wr).mode; road("shadow");
    ok(soon.code === 0 && nextDay.code === 1 && pushes === 2 && backAt === "kv", "R8 a Book always ahead of the check is no fault, until a day has passed with none compared: " + J([soon.lines, nextDay.lines]));
    /* a tally that does not read is never written over by a run that has nothing against it, and a fault it cannot count is not waited on */
    const kept8 = store.get(TALLY_KEY); store.set(TALLY_KEY, kept8 + "\n[WARNING] a word from wrangler"); const chatty = readTally(wr); store.set(TALLY_KEY, "not a tally"); const unread = await round(), afterUnread = store.get(TALLY_KEY); road("cloud"); pushes = 0; const lostRed = await round(noKey), lostAt = readRoad(wr).mode; store.set(TALLY_KEY, kept8); road("shadow");
    ok(J(chatty) === kept8 && unread.code === 0 && unread.lines.some((x) => /did not read, so this run is not counted/.test(x)) && afterUnread === "not a tally" && lostRed.code === 1 && lostAt === "kv" && pushes === 1, "R8 a tally that does not read is not written over, and a check that cannot be made or counted puts customers back at once: " + J([unread.lines, lostRed.lines]));
    /* a code registered with no spare account free has a line and no record */
    const uf = join(root, "_users.json"), was8 = readFileSync(uf, "utf8"); writeFileSync(uf, J({ ...JSON.parse(was8), "ZZ7-NEW": "ffff-7777" })); const noRec = await round(); writeFileSync(uf, was8);
    ok(noRec.code === 0 && noRec.compared && noRec.compared.n === 4 && !noRec.compared.behind.length, "R8 a code with a username and no record is nobody's statement yet, and no fault: " + J(noRec.lines));
    const locks = async (q, h) => (await desk.fetch(new Request("https://salt.test/book/statements" + q, { headers: h }), deskEnv, {})).status, at = "?at=" + encodeURIComponent(new Date().toISOString()), hk = { "X-Book-Key": deskEnv.SALT_BOOK_KEY };
    const codes = [await locks(at, {}), await locks(at, { "X-Book-Key": "no" }), await locks("", hk), await locks("?at=2026-01-01T00:00:00Z", hk), await locks(at, hk)];
    const unbound = await desk.fetch(new Request("https://salt.test/book/statements" + at, { headers: hk }), { ...deskEnv, BOOK: undefined, SALT_LEDGER: { prepare: (q) => D1.prepare(q), batch: (l) => D1.batch(l) } }, {}), said8 = [unbound.status, (await unbound.json()).error];
    ok(J(codes) === J([401, 401, 400, 400, 200]) && J(said8) === J([503, "the Book is not bound"]), "R8 the Desk answers every account only to the Book's key, only for a moment near now, and with no Book says so: " + J([codes, said8]));

    /* the chain's wiring: the comparison never fails chain, which the suite waits on, and its red is a job of its own */
    const wf = readFileSync(join(REPO, ".github", "workflows", "cloud-commit.yml"), "utf8").replace(/\r\n/g, "\n"), step = wf.split(/\n(?=      - )/).find((x) => x.includes("run: node tools/stmt-compare.mjs")) || "", job = (/\n  compared:\n[\s\S]*?(?=\n  \S)/.exec(wf) || [""])[0];
    ok(/\n        id: compare\n/.test(step) && /\n        continue-on-error: true\n/.test(step) && /\n      compared: \$\{\{ steps\.compare\.outcome \}\}\n/.test(wf) && /\n    needs: chain\n    if: always\(\) && needs\.chain\.outputs\.compared == 'failure'\n/.test(job) && /\n          exit 1/.test(job)
      && wf.indexOf("run: node tools/stmt-compare.mjs") > wf.indexOf("node tools/stmt-publish.mjs\n"), "R8 the chain compares after the publish, a red comparison does not stop the suite on the live build, and the run is red for it");

    /* R9 */
    const mv = (...a) => move(a, wr), keep = (o) => store.set(TALLY_KEY, J(o)), full = { since: "x", moves: 7, runs: 9 };
    road("shadow"); keep(full); const nope = [mv("--go"), mv("--go", "yes", "--only", "Someone"), mv("--go", "yes", "--only"), mv("--go", "yes", "--back")].map((x) => x.ok); keep({ ...full, moves: 6, runs: 40 }); nope.push(mv("--go", "yes").ok); store.delete(TALLY_KEY); nope.push(mv("--go", "yes").ok); keep({ ...full, blind: { since: "x", faults: 1 } }); nope.push(mv("--go", "yes").ok); const still = readRoad(wr).mode;
    keep(full); const pilot = mv("--go", "yes", "--only", "aaaa-2222,bbbb-3333"), at1 = readRoad(wr), all = mv("--go", "his words"), at2 = readRoad(wr), said9 = JSON.parse(store.get(TALLY_KEY));
    d1Fails = true; const failed = mv("--back").ok; d1Fails = false; store.delete(TALLY_KEY); const backed = mv("--back"), at3 = readRoad(wr), early = mv("--go", "now", "--early"), at4 = readRoad(wr);
    ok(nope.every((x) => x === false) && still === "shadow", "R9 no words, a name that is no account, two things at once, six moves however many runs, no tally, or a last run that could not compare: nothing moves: " + J([nope, still]));
    ok(pilot.ok && J(at1) === J({ mode: "cloud", only: "aaaa-2222,bbbb-3333" }) && all.ok && J(at2) === J({ mode: "cloud", only: "" }) && !failed && backed.ok && J(at3) === J({ mode: "kv", only: "" }) && early.ok && at4.mode === "cloud" && said9.go.words === "his words" && said9.go.early === false && said9.moves === 7 && JSON.parse(store.get(TALLY_KEY)).go.early === true, "R9 to a few, to everyone, back with nothing asked, a store that will not answer is a failure, and his words are kept: " + J([said9.go, at1, at2, failed, at3, at4]));
  } finally { s.close(); rmSync(root, { recursive: true, force: true }); }
}
