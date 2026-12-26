/* test/publish-level.mjs: A PUBLISH WHOSE INPUTS DID NOT MOVE STANDS DOWN, AND ONLY A GOOD RUN LEAVES A LEVEL.
 * Before any work the publish reads the level of its last good run, kept in the site's store, against the level now: a digest each of the
 * build, the Book, the day, the restock dates, the issue, the test accounts, the statements, the code that builds them and how it runs.
 *   L1  nothing moved, no part moves; each input moving alone moves its part alone: the build (public/rev.json, the master), the Book (its
 *       revision, its file), the day, the restock dates, the store's issue, the test accounts (one remade, one made), the statements (a
 *       record's bytes, a file added), the code (a byte of a module the publish imports, of package-lock.json, of either wrangler config),
 *       how it runs (retiring; keyed; a key that does not open the newest issue's records); the publish's own output and the laptop's
 *       own files beside the statements are no input
 *   L2  the code is every file reached by following the imports: tools/book.mjs, reached only by a late import, is hashed and a byte of it
 *       moves the code; a file newly imported is hashed with no list edited; a late import of no fixed path, an import of a file that is not
 *       there and a module that does not parse leave the code unknown, and an unknown part never matches; a comment, a string or a regex
 *       names no import, and a package or one of node's own modules is not followed as a file
 *   L3  through main: a first run, no level held and none to clear, publishes and records its level; the next, nothing moved, stands down
 *       in one read, sealing and writing nothing
 *   L4  a run that fails its read-back leaves no level, so the run after it publishes, its inputs moved back
 *   L5  a run whose bulk put fails leaves no level; a level that will not clear (a failed delete, read back as held) stops the run before
 *       any write
 *   L6  a run in which a read failed (a test account, the store's issue), or that sealed under a wrong key, records no level; a key changed
 *       alone after a good run never stands down
 *   L7  what is recorded is the store as the publish read it: a test account remade after the check is not moved again
 *   L8  a failed delete is read back: a get's 404 goes on, a get that fails otherwise stops before any write
 *   L9  a level check that throws publishes in full and records no level, though nothing moved
 *   L10 nothing planted in the level's bulk answer, its stderr, a value it holds, or the clear's, read-back's or put's errors reaches the log
 *   L11 a restock date or a last light that does not parse is said by a fixed class, never its value; a failure whose
 *       [ERROR] wrangler coloured, split by escape codes, is said in wrangler's words
 *   L12 the keys beside the account records are read back, once, as they were put: one lost or another value after a
 *       bulk put that exited 0 leaves the run green and records no level, so the run after it publishes and records; a read-back that
 *       fails records no level, said by a fixed class and nothing planted in it
 *   L13 a run whose account record reads back as a later publish's records no level
 *   P1  (`priced`, its own section) a priced run whose restock dates and stock lights did not read names both and records no level
 *   P2  a priced run records the dates its lists carry, moved after the check, so the run after it stands down
 *   P3  a priced run whose restock light did not read records no level
 *   P4  the tripwire: a priced run's every read of a store is a level input or a named non-input
 *   P5  a priced run whose supply, associates' report or cards did not read records no level
 *   P6  a priced run that records its level reads back every key it put beside the account records, the guest board
 *       among them
 * Every assertion is red under its own mutation (test/publish-level.mutations.json, test/publish-level-priced.mutations.json). */
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { FROZEN_BOOK, FROZEN_MASTER } from "./frozen.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const at = (...p) => join(REPO, ...p);
const K = "key-level", USERS = { "CZ9-AAA": "aaaa-bbbb", "CZ9-BBB": "cccc-dddd" };
const NOW = new Date("2026-12-06T04:00:00Z"), NEXT = new Date("2026-12-07T04:00:00Z");   /* the level's day, pinned */
const bare = (a) => a.slice(3).filter((x, i, r) => !x.startsWith("--") && !["--binding", "--prefix", "--path"].includes(r[i - 1]));
const notFound = () => Object.assign(new Error("Command failed"), { status: 1, stdout: "", stderr: "X [ERROR] get failed - 404: Not Found\n" });
const failed = () => Object.assign(new Error("Command failed"), { status: 1, stdout: "", stderr: "X [ERROR] fetch failed\n" });
/* every file as it is, but the ones named, read with one byte more */
const bump = (...named) => (f) => named.some((n) => resolve(n) === resolve(f)) ? Buffer.concat([readFileSync(f), Buffer.from(" ")]) : readFileSync(f);
/* what a call prints, kept out of the section's output */
const quiet = async (fn) => { const log = console.log; console.log = () => {}; try { return await fn(); } finally { console.log = log; } };

/* a statements root holding two accounts sealed under K, the publish's output inside it as a lane's may be */
async function setup(tmp) {
  const C = await import("../tools/stmt-crypto.mjs");
  const root = join(tmp, "stmts"), issue = join(root, "2026-09");
  mkdirSync(join(issue, "_kv"), { recursive: true });
  writeFileSync(join(root, "_users.json"), JSON.stringify(USERS));
  for (const u of Object.values(USERS)) {
    const ck = await C.contentKey(K, u);
    writeFileSync(join(issue, "_kv", u + ".json"), JSON.stringify({ u, issued: "2026-09-01", issues: ["2026-09-01"], verifier: await C.makeVerifier("pw-" + u),
      wrap: await C.wrapKey("pw-" + u, ck), env: await C.encryptWith(ck, JSON.stringify({ statements: [] })) }) + "\n");
  }
  return { root, issue, out: join(root, "out") };
}
/* the store as wrangler drives it: a get of a key it does not hold answers wrangler's 404, and a delete of one exits 0, as the REST
   delete answers success (round 1: a delete's failure carries no 404 in wrangler's words); `fail(op, key, keys)` answers a call with
   an error to throw, "stale" (a bulk read answering the records before the put), {answer} (text it prints) or nothing. Every read of
   either store is kept in `reads` (P4): its key (a list's prefix), its call, and whether this run wrote that key before reading it */
const world = (init = {}) => ({ site: new Map(Object.entries(init)), desk: new Map(), calls: [], reads: [], wrote: new Set() });
const wranglerOf = (w, fail = () => null) => (cmd, argv) => {
  const a = argv.slice(argv[1] === "-c" ? 3 : 1), store = a.includes("SALT_QUEUE") ? "desk" : "site", s = w[store], op = a.slice(0, 3).join(" "), [arg] = bare(a);
  const keys = op.startsWith("kv bulk") ? JSON.parse(readFileSync(arg, "utf8")) : null, prefix = op === "kv key list" ? a[a.indexOf("--prefix") + 1] : null;
  w.calls.push(keys ? op : op + " " + (prefix || arg));
  for (const k of op === "kv bulk get" ? keys : op === "kv key get" ? [arg] : prefix ? [prefix] : [])
    w.reads.push({ store, op, key: k, call: w.calls.length - 1, after: w.wrote.has(store + " " + k) });
  const f = fail(op, arg, keys);
  if (f === "stale") return "\n" + JSON.stringify(Object.fromEntries(keys.map((k) => [k, "{}"])), null, 2);
  if (f && typeof f.answer === "string") return f.answer;
  if (f) throw f;
  const put = (k, v) => { s.set(k, v); w.wrote.add(store + " " + k); };
  if (op === "kv key get") { if (!s.has(arg)) throw notFound(); return s.get(arg); }
  if (op === "kv key put") { put(arg, readFileSync(a[a.indexOf("--path") + 1], "utf8")); return ""; }
  if (op === "kv key delete") { s.delete(arg); return ""; }
  if (op === "kv key list") return "banner\n" + JSON.stringify([...s.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })));
  if (op === "kv bulk put") { for (const x of keys) put(x.key, x.value); return ""; }
  if (op === "kv bulk delete") { for (const k of keys) s.delete(k); return ""; }
  if (op === "kv bulk get") return "\n" + JSON.stringify(Object.fromEntries(keys.map((k) => [k, s.has(k) ? s.get(k) : null])), null, 2);
  throw new Error("the stub does not know " + op);
};
/* the whole publish through main against a world, the level's day pinned; `wrap` wraps the stub, `book` is main's reader of the Book */
async function publish(P, root, out, w, { args = ["--no-prices", "--no-retire"], key = null, fail, wrap = (r) => r, now = NOW, lit, book } = {}) {
  const said = [], from = w.calls.length;
  w.reads = []; w.wrote = new Set();
  const was = { SALT_STATEMENTS_DIR: process.env.SALT_STATEMENTS_DIR, STMT_KEY: process.env.STMT_KEY, SALT_BOOK_REV: process.env.SALT_BOOK_REV };
  const log = console.log, err = console.error, exit = process.exit;
  process.env.SALT_STATEMENTS_DIR = root;
  delete process.env.SALT_BOOK_REV;
  if (key) process.env.STMT_KEY = key; else delete process.env.STMT_KEY;
  console.log = console.error = (...m) => said.push(m.join(" "));
  process.exit = (c) => { throw new Error("exit " + c); };
  try { await P.main(["node", "stmt-publish.mjs", ...args], { run: wrap(wranglerOf(w, fail)), out, sleep: () => Promise.resolve(), now, ...(lit ? { lit } : {}), ...(book ? { book } : {}) }); said.push("returned"); }
  catch (e) { said.push("threw " + e.message); }
  finally {
    console.log = log; console.error = err; process.exit = exit;
    for (const k of Object.keys(was)) if (was[k] === undefined) delete process.env[k]; else process.env[k] = was[k];
  }
  return { said, calls: w.calls.slice(from) };
}
/* lines for a failed check's words, and never one carrying an address */
const shown = (lines) => lines.filter((l) => !l.includes("://")).join(" | ");
const NO_LEVEL = (why) => "this run records no level (" + why + "), so the next run publishes in full";
/* what a call says, kept out of the section's output, beside what it answers */
const heard = async (fn) => {
  const log = console.log, err = console.error, lines = [];
  console.log = console.error = (...m) => lines.push(m.join(" "));
  try { return { value: await fn(), lines }; } finally { console.log = log; console.error = err; }
};
/* an invented marker, short enough that V8 quotes it whole in a parse error, planted where the public log must never reach */
const PLANT = "Kq7Zp";
const planted = () => Object.assign(new Error("Command failed " + PLANT), { status: 1, stdout: PLANT, stderr: "X [ERROR] " + PLANT + "\n" });

export async function run({ ok }) {
  const P = await import("../tools/stmt-publish.mjs");
  const { TEST_USERS } = await import("../stmt/testfix.js");
  const tmp = mkdtempSync(join(tmpdir(), "salt-level-"));
  try {
    const { root, issue, out } = await setup(tmp);
    const [T0, T1] = TEST_USERS;
    const rec = (n) => JSON.stringify({ u: T0, test: false, n });   /* no live test record, so no fixture is sealed for it */

    /* ---- L1: levelCheck against a store holding the last good run's level ---- */
    /* the book and the master the level reads, the suite's frozen pair (test/frozen.mjs), named here as the publish takes them */
    const ENV = { SALT_BOOK_REV: "1086", SALT_BOOK: FROZEN_BOOK, SALT_MASTER: FROZEN_MASTER };
    const MASTER = FROZEN_MASTER, BOOK = FROZEN_BOOK;
    const w1 = world({ issue: "2026-09-01", expected: '{"salt":"2026-12-10"}', ["u:" + T0]: rec(1) });
    const check = (o = {}) => quiet(() => P.levelCheck(Object.assign({ root, outDir: out, run: wranglerOf(w1), key: K, noRetire: true, prices: true, now: NOW, env: ENV }, o)));
    const first = await check();
    w1.site.set(P.LEVEL_KEY, JSON.stringify(first.parts));
    const held = await check();
    ok(first.read && !first.held && first.moved.join() === P.LEVEL_PARTS.join() && held.read && held.held && held.moved.length === 0
      && P.LEVEL_PARTS.every((p) => /^[0-9a-f]{64}$/.test(held.parts[p])),
      "L1: with no level held every part moves; with the last good run's held and nothing moved, none does: " + JSON.stringify({ first: first.moved, held: held.moved }));
    const alone = async (what, o, want, change = () => {}, undo = () => {}) => {
      change();
      try { const r = await check(o); ok(r.moved.join() === want, "L1: " + what + " moves the " + want + " alone: " + r.moved.join()); }
      finally { undo(); }
    };
    await alone("a byte of the Desk's build id file", { read: bump(at("public", "rev.json")) }, "build");
    await alone("a byte of the master", { read: bump(MASTER) }, "build");
    await alone("the Book's revision", { env: Object.assign({}, ENV, { SALT_BOOK_REV: "1087" }) }, "book");
    await alone("a byte of the book file", { read: bump(BOOK) }, "book");
    await alone("the day", { now: NEXT }, "day");
    await alone("a restock date", {}, "restock", () => w1.site.set("expected", '{"salt":"2026-12-11"}'), () => w1.site.set("expected", '{"salt":"2026-12-10"}'));
    await alone("the store's issue", {}, "issue", () => w1.site.set("issue", "2026-10-01"), () => w1.site.set("issue", "2026-09-01"));
    await alone("a test account remade", {}, "tests", () => w1.site.set("u:" + T0, rec(2)), () => w1.site.set("u:" + T0, rec(1)));
    await alone("a test account made", {}, "tests", () => w1.site.set("u:" + T1, rec(3)), () => w1.site.delete("u:" + T1));
    await alone("a byte of a record in the issue", { read: bump(join(issue, "_kv", "aaaa-bbbb.json")) }, "statements");
    await alone("a file added beside the statements", {}, "statements", () => writeFileSync(join(root, "_added.json"), "{}"), () => rmSync(join(root, "_added.json")));
    await alone("a byte of a module the publish imports", { read: bump(at("tools", "stmt-crypto.mjs")) }, "code");
    await alone("a byte of package-lock.json", { read: bump(at("package-lock.json")) }, "code");
    await alone("a byte of the site's wrangler config", { read: bump(at("wrangler.stmt.jsonc")) }, "code");
    await alone("a byte of the desk's wrangler config", { read: bump(at("wrangler.jsonc")) }, "code");
    await alone("a run that retires", { noRetire: false }, "mode");
    await alone("a key that does not open the newest issue's records", { key: "another-key" }, "mode");
    const unkeyed = await check({ key: "" });
    ok(unkeyed.moved.includes("mode"), "L1: a run with no key moves how it runs, so a key set later publishes: " + unkeyed.moved.join());
    writeFileSync(join(out, "put.json"), "[]");
    const own = await check();
    ok(own.moved.length === 0, "L1: the publish's own output is no input: " + own.moved.join());
    writeFileSync(join(root, "_secrets.json"), '{"key":"x"}'); writeFileSync(join(issue, "_passwords.json"), "{}"); writeFileSync(join(issue, "_send_x.html"), "x");
    const laptop = await check();
    rmSync(join(root, "_secrets.json")); rmSync(join(issue, "_passwords.json")); rmSync(join(issue, "_send_x.html"));
    ok(laptop.moved.length === 0, "L1: the laptop's own files beside the statements are no input: " + laptop.moved.join());

    /* ---- L2: the code, by following the imports ---- */
    const real = await P.codeFiles(), names = real.files.map((f) => f[0]);
    ok(real.faults.length === 0 && ["tools/stmt-publish.mjs", "tools/make_statements.mjs", "tools/book.mjs", "tools/testfix.mjs", "tools/stmt-account.mjs"].every((f) => names.includes(f)),
      "L2: the walk from the publish reaches its late imports, tools/book.mjs among them: " + names.length + " files " + real.faults.join("; "));
    await alone("a byte of tools/book.mjs, reached only by a late import", { read: bump(at("tools", "book.mjs")) }, "code");
    const tree = join(tmp, "tree"), put = (name, lines) => writeFileSync(join(tree, name), lines.join("\n") + "\n"), walkOf = (name, read) => P.codeFiles(join(tree, name), read);
    const short = (r) => r.files.map((f) => f[0].split("/").pop()).join();
    mkdirSync(tree, { recursive: true });
    put("e.mjs", ['import { a } from "./a.mjs";', "export const e = a;"]);
    put("a.mjs", ["export const a = 1;", 'export const later = () => import("./b.mjs");']);
    put("b.mjs", ["export const b = 2;"]);
    const e1 = await walkOf("e.mjs"), e2 = await walkOf("e.mjs", bump(join(tree, "b.mjs")));
    ok(e1.faults.length === 0 && short(e1) === "a.mjs,b.mjs,e.mjs" && JSON.stringify(e1.files) !== JSON.stringify(e2.files),
      "L2: a file newly imported, late, is hashed with no list edited, and a byte of it moves the walk: " + short(e1) + " " + e1.faults.join());
    put("c.mjs", ['const n = "./b.mjs";', "export const g = () => import(n);"]);
    const c1 = await walkOf("c.mjs"), cl = await check({ entry: join(tree, "c.mjs") });
    ok(c1.faults.length === 1 && /c\.mjs: a late import of no fixed path, line 2$/.test(c1.faults[0]) && cl.parts.code === null && cl.moved.join() === "code",
      "L2: a late import of no fixed path leaves the code unknown, and an unknown part never matches: " + c1.faults.join() + " / " + cl.moved.join());
    put("d.mjs", ['import "./gone.mjs";']);
    const d1 = await walkOf("d.mjs");
    ok(d1.faults.length === 1 && /gone\.mjs does not read$/.test(d1.faults[0]), "L2: an import of a file that is not there leaves the code unknown: " + d1.faults.join());
    put("p.mjs", ['import "./b.mjs";', "export const = 1;"]);
    const p1 = await walkOf("p.mjs");
    ok(p1.faults.some((f) => /p\.mjs: does not parse$/.test(f)), "L2: a module that does not parse leaves the code unknown: " + p1.faults.join());
    put("q.mjs", ['/* import "./gone1.mjs" */', '// export * from "./gone2.mjs";',
      "const s = 'import(\"./gone3.mjs\")', r = /[\"'`]/g, t = `require(\"./gone4.cjs\")`;", 'import "./b.mjs";', "export { s, r, t };"]);
    const q1 = await walkOf("q.mjs");
    ok(q1.faults.length === 0 && short(q1) === "b.mjs,q.mjs", "L2: a comment, a string or a regex names no import: " + short(q1) + " " + q1.faults.join());
    put("k.mjs", ['import { JSDOM } from "jsdom";', 'import "node:fs";', 'import "path";', "export { JSDOM };"]);
    const k1 = await walkOf("k.mjs");
    ok(k1.faults.length === 0 && short(k1) === "k.mjs", "L2: a package or one of node's own modules is not followed as a file: " + short(k1) + " " + k1.faults.join());

    /* ---- L3: through main, unpriced, against a store of its own ---- */
    const w3 = world();
    const r1 = await publish(P, root, out, w3), lvl1 = w3.site.get(P.LEVEL_KEY);
    ok(r1.said.includes("returned") && r1.said.includes("no level is held from a good run, so this run publishes in full") && r1.calls.includes("kv bulk put")
      && r1.calls.includes("kv key delete " + P.LEVEL_KEY) && typeof lvl1 === "string" && r1.said.some((l) => /^recorded this run's level/.test(l)),
      "L3: a first run, no level held and none to clear (its delete exits 0), publishes and records its level after its last write: " + shown(r1.said.slice(-3)));
    const r2 = await publish(P, root, out, w3);
    ok(r2.said.includes("returned") && r2.calls.join() === "kv bulk get" && w3.site.get(P.LEVEL_KEY) === lvl1
      && r2.said.some((l) => l.startsWith("none of the publish's inputs has moved since its last good run"))
      && r2.said.some((l) => /^publish phases: level \d+\.\d s, total \d+\.\d s$/.test(l)),
      "L3: the next run, nothing moved, stands down in one read, sealing and writing nothing, and says its phases: " + r2.calls.join() + " | " + shown(r2.said.slice(-2)));

    /* ---- L4: a read-back that fails, its inputs moved (a file beside the statements) and then moved back ---- */
    const note = join(root, "_note.json"), stale = (op, arg, keys) => op === "kv bulk get" && keys.every((k) => k.startsWith("u:")) ? "stale" : null;
    writeFileSync(note, "{}");
    const r3 = await publish(P, root, out, w3, { fail: stale }), left3 = w3.site.has(P.LEVEL_KEY);
    rmSync(note);
    const r4 = await publish(P, root, out, w3);
    ok(r3.said.includes("threw exit 1") && r3.said.some((l) => /^::error::the bulk publish did not read back/.test(l)) && !left3
      && r4.said.includes("returned") && r4.calls.includes("kv bulk put") && w3.site.has(P.LEVEL_KEY),
      "L4: a run that fails its read-back leaves no level, so the run after it publishes, its inputs moved back: " + JSON.stringify({ left3, r4: r4.calls.length }));

    /* ---- L5: a bulk put that fails; a level that will not clear ---- */
    writeFileSync(note, "{}");
    const r5 = await publish(P, root, out, w3, { fail: (op) => op === "kv bulk put" ? failed() : null }), left5 = w3.site.has(P.LEVEL_KEY);
    rmSync(note);
    const r6 = await publish(P, root, out, w3);
    ok(r5.said.some((l) => l.startsWith("threw")) && r5.calls.includes("kv bulk put") && !left5 && r6.calls.includes("kv bulk put"),
      "L5: a run whose bulk put fails leaves no level, cleared before the write, so the run after it publishes: " + JSON.stringify({ left5 }));
    const lvl6 = w3.site.get(P.LEVEL_KEY);
    writeFileSync(note, "{}");
    const r7 = await publish(P, root, out, w3, { fail: (op) => op === "kv key delete" ? failed() : null });
    rmSync(note);
    ok(r7.said.includes("threw exit 1") && r7.said.some((l) => /^::error::the level was not cleared before the write \(reason wrangler-exit\)/.test(l))
      && !r7.calls.includes("kv bulk put") && typeof lvl6 === "string" && w3.site.get(P.LEVEL_KEY) === lvl6,
      "L5: a level that will not clear stops the run before any write, the store and its level as they were: " + r7.calls.join());

    /* ---- L6: a read that failed, a wrong key ---- */
    const w6 = world();
    const r8 = await publish(P, root, out, w6, { fail: (op, arg) => op === "kv key get" && arg === "u:" + T0 ? failed() : null }), left8 = w6.site.has(P.LEVEL_KEY);
    const r9 = await publish(P, root, out, w6);
    ok(r8.said.includes("returned") && !left8 && r8.said.includes(NO_LEVEL("a test account did not read")) && r9.calls.includes("kv bulk put"),
      "L6: a run whose read of a test account failed records no level, and the run after it publishes: " + shown(r8.said.filter((l) => /level/.test(l))));
    const w7 = world();
    const r10 = await publish(P, root, out, w7, { fail: (op, arg) => op === "kv key get" && arg === "issue" ? failed() : null });
    ok(r10.said.includes("returned") && !w7.site.has(P.LEVEL_KEY) && r10.said.includes(NO_LEVEL("the issue did not read")),
      "L6: a run whose read of the store's issue failed records no level: " + shown(r10.said.filter((l) => /level/.test(l))));
    const w8 = world();
    const r11 = await publish(P, root, out, w8, { key: "another-key" }), left11 = w8.site.has(P.LEVEL_KEY);
    const r12 = await publish(P, root, out, w8, { key: K });
    ok(r11.said.includes("threw exit 1") && r11.said.some((l) => /^::error::STMT_KEY here is not the key/.test(l)) && !left11
      && r11.said.includes(NO_LEVEL("an account is sealed under another key")) && r12.said.includes("returned") && r12.calls.includes("kv bulk put"),
      "L6: a run that sealed under a wrong key records no level, so the run with the right key publishes: " + JSON.stringify({ left11, r12: r12.calls.length }));
    const w8m = world(), r12m = await publish(P, root, out, w8m, { key: K, fail: (op, arg) => op === "kv key put" && arg === "stmt-seal" ? failed() : null }), left12m = w8m.site.has(P.LEVEL_KEY);
    ok(r12m.said.includes("returned") && !left12m && r12m.said.includes(NO_LEVEL("the desk's map of the accounts did not read")) && r12m.said.some((l) => /^::warning::the desk's map of the accounts did not reach its store/.test(l)),
      "L6: a run whose map of the accounts did not reach the desk's store is a good publish that records no level, so the next run writes it: " + shown(r12m.said.filter((l) => /level|map/.test(l))));
    const lvl12 = w8.site.get(P.LEVEL_KEY), r12b = await publish(P, root, out, w8, { key: "another-key" });
    ok(typeof lvl12 === "string" && r12b.said.includes("moved since the publish's last good run: mode") && r12b.said.includes("threw exit 1")
      && r12b.said.some((l) => /^::error::STMT_KEY here is not the key/.test(l)) && !w8.site.has(P.LEVEL_KEY),
      "L6: a key changed alone after a good run moves how it runs, so the run seals, fails red and leaves no level, never standing down: " + shown(r12b.said.filter((l) => /level|moved/.test(l))));

    /* ---- L7: a test account remade between the check and the fixture's read ---- */
    const w9 = world({ ["u:" + T0]: rec(1) });
    let remade = false;
    const r13 = await publish(P, root, out, w9, { wrap: (inner) => (cmd, argv, o) => {
      const answer = inner(cmd, argv, o);
      if (!remade && argv.includes("bulk")) { remade = true; w9.site.set("u:" + T0, rec(2)); }
      return answer;
    } });
    const r14 = await publish(P, root, out, w9);
    ok(remade && r13.said.some((l) => /^recorded this run's level/.test(l)) && r14.said.includes("returned") && r14.calls.join() === "kv bulk get",
      "L7: what is recorded is the store as the publish read it, a test account remade after the check, so the next run stands down: " + r14.calls.join());

    /* ---- L8: a delete that fails is read back; none held goes on, and a get that fails other than a 404 stops before any write ---- */
    const w13 = world();
    const r15 = await publish(P, root, out, w13, { fail: (op) => op === "kv key delete" ? failed() : null });
    ok(r15.said.includes("returned") && r15.calls.includes("kv key get " + P.LEVEL_KEY) && r15.calls.includes("kv bulk put") && w13.site.has(P.LEVEL_KEY),
      "L8: a delete that fails, read back to a get's 404 (no level held), goes on, and the run publishes and records its level: " + r15.calls.filter((c) => c.includes(P.LEVEL_KEY)).join());
    const w14 = world();
    const r16 = await publish(P, root, out, w14, { fail: (op, arg) => op === "kv key delete" || (op === "kv key get" && arg === P.LEVEL_KEY) ? failed() : null });
    ok(r16.said.includes("threw exit 1") && !r16.calls.includes("kv bulk put") && r16.said.some((l) => /^::error::the level was not cleared before the write \(reason wrangler-exit\)/.test(l)),
      "L8: a delete that fails, read back by a get that fails other than a 404, stops the run before any write: " + r16.calls.filter((c) => !c.startsWith("kv key get u:")).join());

    /* ---- L9: a level check that throws (here a day that does not read) publishes in full and records no level ---- */
    const w15 = world();
    await publish(P, root, out, w15);
    const lvl15 = w15.site.get(P.LEVEL_KEY);
    const r17 = await publish(P, root, out, w15, { now: { valueOf() { throw new Error("a day that does not read"); } } });
    ok(typeof lvl15 === "string" && r17.said.includes("returned") && r17.calls.includes("kv bulk put") && !w15.site.has(P.LEVEL_KEY)
      && r17.said.includes("::warning::the level was not worked out (reason other), so this run publishes in full and records no level")
      && r17.said.includes(NO_LEVEL("unknown: build, book, day, statements, code, mode")),
      "L9: a level check that throws, nothing moved since a good run, publishes in full and records no level: " + shown(r17.said.filter((l) => /level/.test(l))));

    /* ---- L10: nothing planted in the level's bulk answer, its stderr, a value it holds, or the clear's, the read-back's or the
       level's put's errors reaches the log, which is public ---- */
    const levelRead = (op, keys) => op === "kv bulk get" && keys.includes(P.LEVEL_KEY);
    const answering = (text) => (op, arg, keys) => levelRead(op, keys) ? { answer: text } : null;
    const s1 = await publish(P, root, out, world(), { fail: (op, arg, keys) => levelRead(op, keys) ? planted() : null });
    const s2 = await publish(P, root, out, world(), { fail: answering('\n{"' + P.LEVEL_KEY + '": ' + PLANT + "}") });
    const s3 = await publish(P, root, out, world(), { fail: answering("\n" + JSON.stringify({ [P.LEVEL_KEY]: { v: PLANT } })) });
    const s4 = await heard(() => P.levelCheck({ root, outDir: out, run: wranglerOf(world({ [P.LEVEL_KEY]: PLANT + "{", expected: '{"salt": ' + PLANT + "}" })),
      key: K, noRetire: true, prices: true, now: NOW, env: ENV }));
    const s5 = await publish(P, root, out, world(), { fail: (op, arg) => op === "kv key delete" || (op === "kv key get" && arg === P.LEVEL_KEY) ? planted() : null });
    const s6 = await publish(P, root, out, world(), { fail: (op, arg) => op === "kv key put" && arg === P.LEVEL_KEY ? planted() : null });
    const lines = [s1.said, s2.said, s3.said, s4.lines, s5.said, s6.said].flat(), has = (said, re) => said.some((l) => re.test(l));
    ok(!lines.join("\n").includes(PLANT)
      && has(s1.said, /^::warning::the level and the store's inputs did not read \(reason wrangler-exit\)/)
      && has(s2.said, /^::warning::the level and the store's inputs did not read \(reason parse\)/)
      && has(s3.said, /^::warning::the level and the store's inputs did not read \(reason shape\)/)
      && s4.value.read && !s4.value.held && s4.value.parts.restock === null
      && has(s5.said, /^::error::the level was not cleared before the write \(reason wrangler-exit\)/)
      && has(s6.said, /^::warning::the level was not written \(reason wrangler-exit\)/),
      "L10: nothing planted in the level's bulk answer, its stderr, a value it holds, or the clear's, the read-back's or the level's put's errors reaches the log: "
      + shown(lines.filter((l) => l.includes(PLANT) || / \(reason /.test(l))));

    /* ---- L11: a restock date or a last light that does not parse is a failed read, said by a fixed class and never its value; a
       failure of wrangler's own is said in its words, as before ---- */
    const named = [];
    const l11 = await heard(() => {
      P.readExpected(() => '{"salt": ' + PLANT + "}", named); P.readStockLights(() => '{"salt": ' + PLANT + "}", named);
      P.readExpected(() => { throw failed(); }, named);
    });
    ok(l11.lines.length === 3 && l11.lines.slice(0, 2).every((l) => /did not read, .*: reason parse$/.test(l)) && /: fetch failed$/.test(l11.lines[2])
      && !l11.lines.join("\n").includes(PLANT) && named.join() === "the restock dates,the stock lights,the restock dates",
      "L11: a restock date or a last light that does not parse is said by a fixed class, never its value, and wrangler's own failure in its words: " + shown(l11.lines));
    /* Fable's review: wrangler colours its [ERROR] line even into a pipe, splitting "[ERROR]" with escape codes (tools/cloudflare.mjs) */
    const coloured = () => Object.assign(new Error("Command failed"), { status: 1, stdout: "",
      stderr: "\x1b[31mX \x1b[41;31m[\x1b[41;97mERROR\x1b[41;31m]\x1b[0m fetch failed\n" });
    const l11c = await heard(() => P.readExpected(() => { throw coloured(); }, []));
    ok(l11c.lines.length === 1 && /^::warning::the restock dates did not read, .*: fetch failed$/.test(l11c.lines[0]),
      "L11: a failure whose [ERROR] wrangler coloured, split by escape codes, is said in wrangler's words, not the fixed class: " + shown(l11c.lines));

    /* ---- L12: the keys beside the account records (here the issue, the sheet and the roster), read back once as they were put. A
       bulk put that exits 0 having lost one, or with another value standing, leaves the run green with no level ---- */
    const afterPut = (w, change) => (inner) => (cmd, argv, o) => {
      const answer = inner(cmd, argv, o);
      if (argv.includes("bulk") && argv.includes("put")) change(w.site);
      return answer;
    };
    const w16 = world();
    const r18 = await publish(P, root, out, w16, { wrap: afterPut(w16, (s) => s.delete("roster")) }), left18 = w16.site.has(P.LEVEL_KEY);
    const r19 = await publish(P, root, out, w16);
    ok(r18.said.includes("returned") && !left18 && r18.said.includes(NO_LEVEL("1 key(s) beside the account records did not read back as written"))
      && r19.said.includes("returned") && r19.calls.includes("kv bulk put") && r19.said.some((l) => /^recorded this run's level/.test(l)),
      "L12: a key beside the account records lost by a bulk put that exited 0 leaves the run green with no level, so the run after it publishes and records: "
      + shown(r18.said.filter((l) => /level/.test(l))) + " / " + JSON.stringify({ left18 }));
    const w17 = world();
    const r20 = await publish(P, root, out, w17, { wrap: afterPut(w17, (s) => s.set("sheet", "{}")) });
    ok(r20.said.includes("returned") && !w17.site.has(P.LEVEL_KEY) && r20.said.includes(NO_LEVEL("1 key(s) beside the account records did not read back as written")),
      "L12: a key beside the account records holding another value than the one put records no level: " + shown(r20.said.filter((l) => /level/.test(l))));
    const w18 = world(), besideRead = (op, keys) => op === "kv bulk get" && keys.includes("roster");
    const r21 = await publish(P, root, out, w18, { fail: (op, arg, keys) => besideRead(op, keys) ? planted() : null });
    ok(r21.said.includes("returned") && !w18.site.has(P.LEVEL_KEY) && !r21.said.join("\n").includes(PLANT)
      && r21.said.includes("::warning::the keys beside the account records did not read back (reason wrangler-exit), so this run records no level")
      && r21.said.includes(NO_LEVEL("the keys beside the account records did not read back")),
      "L12: a read-back of the keys beside the account records that fails records no level, said by a fixed class and nothing planted in it: "
      + shown(r21.said.filter((l) => l.includes(PLANT) || /level|read back/.test(l))));

    /* ---- L13: a run whose account record reads back as a later publish's, its live statement stamped a minute after ours. A live
       statement needs rows on the book, so the first account here is one the frozen book carries (its code only) ---- */
    const E = (await import("../engine/position.mjs")).default;
    const liveCode = JSON.parse(readFileSync(FROZEN_BOOK, "utf8")).sales.map((s) => s.customer).find((c) => c && !E.isBucket(c));
    const w19 = world();
    const later = afterPut(w19, (s) => {
      const r = JSON.parse(s.get("u:aaaa-bbbb"));
      r.live = Object.assign({}, r.live, { at: new Date(Date.parse(r.live.at) + 6e4).toISOString() });
      s.set("u:aaaa-bbbb", JSON.stringify(r));
    });
    writeFileSync(join(root, "_users.json"), JSON.stringify({ [liveCode]: "aaaa-bbbb", "CZ9-BBB": "cccc-dddd" }));
    let r22;
    try { r22 = await publish(P, root, out, w19, { key: K, wrap: later }); }
    finally { writeFileSync(join(root, "_users.json"), JSON.stringify(USERS)); }
    ok(r22.said.includes("returned") && r22.said.some((l) => /^read back 2 real account records from the store, 1 of them already replaced by a later publish$/.test(l))
      && r22.said.includes(NO_LEVEL("1 account record(s) already replaced by a later publish")) && !w19.site.has(P.LEVEL_KEY),
      "L13: a run whose account record reads back as a later publish's records no level, since the store then holds that run's content: "
      + shown(r22.said.filter((l) => /level|read back/.test(l))));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

/* THE PRICED ROAD, its own section: each publish here opens the master in jsdom */
export async function priced({ ok }) {
  const P = await import("../tools/stmt-publish.mjs");
  const tmp = mkdtempSync(join(tmpdir(), "salt-level-priced-"));
  try {
    const { root, out } = await setup(tmp);
    const wa = world({ expected: '{"salt":"2026-12-10"}' });
    const ra = await publish(P, root, out, wa, { args: ["--no-retire"], key: K,
      fail: (op, arg) => op === "kv key get" && (arg === "expected" || arg === "stocklights") ? failed() : null });
    ok(ra.said.includes("returned") && ra.calls.includes("kv bulk put") && !wa.site.has(P.LEVEL_KEY)
      && ra.said.includes(NO_LEVEL("the restock dates, the stock lights did not read")),
      "P1: a priced run whose restock dates and stock lights did not read publishes, names both and records no level: " + shown(ra.said.filter((l) => /level/.test(l))));
    const wb = world({ expected: '{"salt":"2026-12-10"}' });
    let moved = false;
    const rb = await publish(P, root, out, wb, { args: ["--no-retire"], key: K, wrap: (inner) => (cmd, argv, o) => {
      const answer = inner(cmd, argv, o);
      if (!moved && argv.includes("bulk")) { moved = true; wb.site.set("expected", '{"salt":"2026-12-12"}'); }
      return answer;
    } });
    const rbReads = wb.reads, rbPut = readFileSync(join(out, "put.json"), "utf8");
    const rc = await publish(P, root, out, wb, { args: ["--no-retire"], key: K });
    ok(moved && rb.calls.includes("kv key get expected") && rb.said.some((l) => /^recorded this run's level/.test(l)) && rc.said.includes("returned") && rc.calls.join() === "kv bulk get",
      "P2: a priced run records the dates its lists carry, moved after the check, so the run after it stands down: " + rc.calls.join());
    /* ---- P6 (Fable's review): that run, which recorded its level, read back every key it put beside the account records ---- */
    const besidePut = JSON.parse(rbPut).map((x) => x.key).filter((k) => !k.startsWith("u:")).sort().join();
    const besideBack = rbReads.filter((r) => r.op === "kv bulk get" && r.after && !r.key.startsWith("u:")).map((r) => r.key).sort().join();
    ok(besideBack === besidePut && !besideBack.split(",").includes("guestboard") && besideBack.split(",").includes("issue"),
      "P6: a priced run that records its level reads back every key it put beside the account records, and puts no guest board (gone 17 Dec 2026): " + besideBack + " of " + besidePut);
    const wc = world({ expected: '{"salt":"2026-12-10"}' });
    const rd = await publish(P, root, out, wc, { args: ["--no-retire"], key: K, lit: () => { throw new Error("no light"); } });
    ok(rd.said.includes("returned") && rd.calls.includes("kv bulk put") && !wc.site.has(P.LEVEL_KEY) && rd.said.includes(NO_LEVEL("the restock light did not read")),
      "P3: a priced run whose restock light did not read records no level: " + shown(rd.said.filter((l) => /level/.test(l))));

    /* ---- P4: THE TRIPWIRE. A priced run that retires, so every road that reads a store is taken, reads each key of either store as
       a level input (the keys of its first call, the level's one bulk read) or as one named here as no input. A read added outside
       the level is red until its key joins the level (tools/stmt-publish.mjs, LEVEL_STORE_KEYS) or is named here, with the reason. */
    const NOT_INPUTS = {
      "a read-back, a key this run wrote before reading it (the account records, the desk's two keys)": (r) => r.after,
      "the u:, fail: and sent: lists, which feed the retirement alone": (r) => r.store === "site" && r.op === "kv key list" && ["u:", "fail:", "sent:"].includes(r.key),
      "the last stock lights, which feed the wake alone": (r) => r.store === "site" && r.op === "kv key get" && r.key === "stocklights",
      "the accounts' public seal keys, read to leave out a write that would change nothing": (r) => r.store === "desk" && r.op === "kv key get" && r.key === "stmt-seal",
    };
    const wt = world({ expected: '{"salt":"2026-12-10"}', issue: "2026-09-01" });
    const rt = await publish(P, root, out, wt, { args: [], key: K });
    const first = wt.reads.length ? wt.reads[0].call : -1, inputs = new Set(wt.reads.filter((r) => r.call === first && r.op === "kv bulk get").map((r) => r.key));
    const why = (r) => Object.keys(NOT_INPUTS).find((n) => NOT_INPUTS[n](r)) || null;
    const astray = wt.reads.filter((r) => !(r.store === "site" && inputs.has(r.key)) && !why(r));
    ok(rt.said.includes("returned") && rt.calls[0] === "kv bulk get" && inputs.has(P.LEVEL_KEY) && rt.calls.includes("kv bulk put")
      && Object.keys(NOT_INPUTS).every((n) => wt.reads.some((r) => why(r) === n)) && astray.length === 0,
      "P4: a priced run's every read of a store is a level input or a named non-input (a read-back of its own write, the u:, fail: and sent: lists, the last stock lights, the public seal keys): "
      + (astray.map((r) => r.store + " " + r.op + " " + r.key).join(", ") || "none astray") + " of " + wt.reads.length + " reads");

    /* ---- P5: a priced run whose supply, associates' report or cards did not read records no level, each named ---- */
    const broken = (over) => async () => Object.assign({}, await import("../tools/book.mjs"), over);
    const we = world({ expected: '{"salt":"2026-12-10"}' });
    const re = await publish(P, root, out, we, { args: ["--no-retire"], key: K, book: broken({ supplySnapshot: () => null,
      associateSnapshot: () => { throw new Error("no report"); }, customerCard: () => { throw new Error("no card"); } }) });
    ok(re.said.includes("returned") && re.calls.includes("kv bulk put") && !we.site.has(P.LEVEL_KEY)
      && re.said.includes(NO_LEVEL("the restock light, the associates' report, the customer cards did not read")),
      "P5: a priced run whose supply, associates' report and customer cards did not read publishes, names each and records no level: " + shown(re.said.filter((l) => /level/.test(l))));
    const wf = world({ expected: '{"salt":"2026-12-10"}' });
    const rf = await publish(P, root, out, wf, { args: ["--no-retire"], key: K, book: broken({
      associateSnapshot: () => ({ products: [{ product: "salt", rows: [{ id: "CZ9-AAA" }] }] }), associateCard: () => { throw new Error("no card"); } }) });
    ok(rf.said.includes("returned") && rf.calls.includes("kv bulk put") && !wf.site.has(P.LEVEL_KEY) && rf.said.includes(NO_LEVEL("the associate cards did not read")),
      "P5: a priced run whose associate cards did not read records no level: " + shown(rf.said.filter((l) => /level/.test(l))));
    /* ---- P7: an associate or a partner with an open cash loan their sales clear gets a card though no row of the report names them; their loans
       not read is named and records no level ---- */
    const wl = world({ expected: '{"salt":"2026-12-10"}' }), made = [];
    const rl = await publish(P, root, out, wl, { args: ["--no-retire"], key: K, book: broken({ associateSnapshot: () => ({ products: [] }), customerCard: () => null,
      loanCardParties: () => ["CZ7-PART"], associateCard: (w, code) => { made.push(code); return { at: "2026-12-21T00:00:00.000Z", products: [], loans: [{ date: "2026-12-21", lent: 60, back: 0, bySales: 0, owed: 60, cleared: 0.25 }] }; } }) });
    const wn = world({ expected: '{"salt":"2026-12-10"}' });
    const rn = await publish(P, root, out, wn, { args: ["--no-retire"], key: K, book: broken({ associateSnapshot: () => ({ products: [] }), customerCard: () => null,
      loanCardParties: () => { throw new Error("no loans"); } }) });
    ok(rl.said.includes("returned") && JSON.stringify(made) === JSON.stringify(["CZ7-PART"]) && rl.said.some((l) => /^and 1 associate\(s\) carry their own card/.test(l))
      && rn.said.includes("returned") && !wn.site.has(P.LEVEL_KEY) && rn.said.includes(NO_LEVEL("the loan cards did not read")),
      "P7: one with an open loan their sales clear gets a card though the report names them not, and their loans not read records no level: " + shown([...rl.said, ...rn.said].filter((l) => /level|card/.test(l))));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
