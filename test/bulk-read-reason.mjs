/* test/bulk-read-reason.mjs: 06 Dec 2026, Counter A step 0.1. THE PUBLISH SAYS WHY ITS BULK READ FELL BACK, BY A FIXED REASON CLASS, AND TIMES EACH PHASE.
 * The account bulk read fell back to a read a key on every run and threw its reason away; the run log is PUBLIC, so the reason is a word of a fixed list
 * and integers, never wrangler's output, a key, a value or any text of the store's answer (a parse or wrangler error can quote it).
 *   B1  the warning names each failure kind: wrangler-exit (with its exit status), buffer (Node cut the answer off, its partial length kept), signal, spawn,
 *       parse (no object, and one that does not parse), shape, missing, value
 *   B2  a status that is not an integer and a signal that is not a signal's name read "none", a throwing getter cannot break the fallback, and nothing planted in
 *       an error, its streams, a key or a value reaches the log
 *   B3  the fallback still reads each record, an answer that verifies warns of nothing, and the bulk get's stderr is piped so wrangler's words cannot reach the log
 *   B4  one phases line per publish: level (step 0.3), setup, book, restock, cards, seal, fixtures, write, read-back, desk, each lap holding the wrangler reads its name says (the
 *       clock counts spawns); a read-back that fails prints the phases it ran
 *   B5  the bulk read's warning reaches the publish's own log (the old words are gone)
 *   B6  the Book export times compact, fetch, notes, write, derive and derived in one line, and a failing step ends it, named
 *   B7  the export's report goes to the log line by line and to the step summary's file when the run has one, and to no file when it has none
 *   B8  (step 0.2) the bulk read takes the whole answer: 100 records, each as long as the largest read live, through a real child process, verify in
 *       the one spawn, where Node's default 1 MiB cut it and 100 single reads followed; the single reads take the same cap, and so does the desk's
 *       read-back, a value past 1 MiB reading back whole from a real child process
 *   B9  (step 0.2) the answer is read in the remote store's own shape, each key to its text or null: an entry wrapped as {value} is refused, reason value
 * Every assertion is red under its own mutation (test/bulk-read-reason.mutations.json). */
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";

const PLANT = "sk-live-PLANTED-7f3a9c";
const ASKED = [{ key: "u:aaaa-bbbb", value: "v1" }, { key: "u:cccc-dddd", value: "v2" }];
const line = (kind, o = {}) => "::warning::the account bulk read did not verify every record (reason " + kind + ", exit status " + (o.status ?? "none")
  + ", signal " + (o.signal ?? "none") + ", answer " + (o.chars ?? "none") + " chars, stderr " + (o.errs ?? "none") + " chars, " + (o.keys ?? "none")
  + " keys back of 2 asked, " + (o.absent ?? "none") + " absent); checking each account record separately";

export async function run({ ok }) {
  const P = await import("../tools/stmt-publish.mjs");
  const { phaseTimer } = await import("../tools/phases.mjs");
  const C = await import("../tools/stmt-crypto.mjs");
  const tmp = mkdtempSync(join(tmpdir(), "salt-bulk-reason-"));
  const tick = () => { let t = 0; return () => (t += 1000); };   /* a clock that takes one second a read */
  try {
    /* ---- B1, B2, B3: readAccountWrites against a wrangler that answers as told ---- */
    const attempt = (answer) => {
      const lines = [], was = console.log, spawned = [], bulk = [];
      console.log = (...m) => lines.push(m.join(" "));
      let got = null;
      try {
        got = P.readAccountWrites(ASKED, tmp, (cmd, argv, opts) => {
          spawned.push(argv.slice(argv.indexOf("kv")).join(" "));
          if (argv.includes("bulk")) { bulk.push(opts); if (answer instanceof Error) throw answer; return answer; }
          return "one-by-one:" + argv[argv.length - 1];
        });
      } finally { console.log = was; }
      return { lines, got, spawned, bulk, warns: lines.filter((l) => /^::warning::the account bulk read/.test(l)) };
    };
    const exit7 = attempt(Object.assign(new Error("Command failed: npx wrangler kv bulk get " + PLANT), { status: 7, stderr: "X [ERROR] " + PLANT, stdout: PLANT }));
    const BIG = 1048576, buffer = attempt(Object.assign(new Error("spawnSync npx ENOBUFS " + PLANT), { code: "ENOBUFS", signal: "SIGTERM", status: null, stdout: PLANT + "z".repeat(BIG), stderr: "" }));
    const killed = attempt(Object.assign(new Error("killed " + PLANT), { status: null, signal: "SIGKILL", stdout: "", stderr: PLANT }));
    const noStart = attempt(Object.assign(new Error("spawn " + PLANT), { code: "ENOENT", status: null, signal: null })), noRight = attempt(Object.assign(new Error("spawn " + PLANT), { code: "EACCES", status: null }));
    const both = attempt(Object.assign(new Error("both " + PLANT), { status: 1, signal: "SIGTERM" }));
    const planted = attempt(Object.assign(new Error("odd " + PLANT), { code: PLANT, status: 3 }));
    const trap = Object.assign(new Error("trap " + PLANT), { signal: "SIGTERM", code: "ENOBUFS" });
    Object.defineProperty(trap, "status", { get() { throw new Error(PLANT); } });
    const trapped = attempt(trap);
    const exitStr = attempt(Object.assign(new Error("boom " + PLANT), { status: PLANT, signal: PLANT }));
    const noObject = "banner " + PLANT, noObjectAt = attempt(noObject);
    const broken = '{"u:aaaa-bbbb": ' + PLANT + "}", brokenAt = attempt(broken);
    const wrapped = JSON.stringify({ values: { "u:aaaa-bbbb": PLANT } }), wrappedAt = attempt(wrapped);
    const part = JSON.stringify({ "u:aaaa-bbbb": PLANT, other: PLANT }), partAt = attempt(part);
    const odd = JSON.stringify({ "u:aaaa-bbbb": { value: { s: PLANT } }, "u:cccc-dddd": null }), oddAt = attempt(odd);
    const good = attempt("\n" + JSON.stringify({ "u:aaaa-bbbb": "v1", "u:cccc-dddd": "v2" }, null, 2));

    ok(exit7.warns.length === 1 && exit7.warns[0] === line("wrangler-exit", { status: 7, chars: PLANT.length, errs: ("X [ERROR] " + PLANT).length }),
      "B1: a wrangler that exits non-zero is named wrangler-exit, with its exit status and the lengths of its streams: " + exit7.warns.join(" | "));
    ok(buffer.warns.length === 1 && buffer.warns[0] === line("buffer", { signal: "SIGTERM", chars: PLANT.length + BIG, errs: 0 }),
      "B1: an answer Node cut off at its buffer (ENOBUFS, status none) is named buffer, with the signal and the length it had reached: " + buffer.warns.join(" | "));
    ok(killed.warns.length === 1 && killed.warns[0] === line("signal", { signal: "SIGKILL", chars: 0, errs: PLANT.length }),
      "B1: a process ended by a signal, with no status, is named signal, with the signal's name: " + killed.warns.join(" | "));
    ok(noStart.warns.length === 1 && noStart.warns[0] === line("spawn") && noRight.warns.length === 1 && noRight.warns[0] === line("spawn"),
      "B1: a process that did not start (ENOENT, EACCES) is named spawn: " + noStart.warns.concat(noRight.warns).join(" | "));
    ok(both.warns.length === 1 && both.warns[0] === line("wrangler-exit", { status: 1, signal: "SIGTERM" }),
      "B1: a process that exited with a status is wrangler-exit even when a signal's name is on the error: " + both.warns.join(" | "));
    ok(planted.warns.length === 1 && planted.warns[0] === line("wrangler-exit", { status: 3 }),
      "B1: a code of no kind the list knows leaves the class at wrangler-exit: " + planted.warns.join(" | "));
    ok(noObjectAt.warns.length === 1 && noObjectAt.warns[0] === line("parse", { status: 0, chars: noObject.length }),
      "B1: an answer with no JSON object in it is parse, with its length: " + noObjectAt.warns.join(" | "));
    ok(brokenAt.warns.length === 1 && brokenAt.warns[0] === line("parse", { status: 0, chars: broken.length }),
      "B1: an answer that does not parse is parse, with its length: " + brokenAt.warns.join(" | "));
    ok(wrappedAt.warns.length === 1 && wrappedAt.warns[0] === line("shape", { status: 0, chars: wrapped.length, keys: 1, absent: 2 }),
      "B1: an object that holds none of the keys asked is shape, with the keys that came back and the keys absent: " + wrappedAt.warns.join(" | "));
    ok(partAt.warns.length === 1 && partAt.warns[0] === line("missing", { status: 0, chars: part.length, keys: 2, absent: 1 }),
      "B1: an object that holds some of the keys asked is missing, with one key absent: " + partAt.warns.join(" | "));
    ok(oddAt.warns.length === 1 && oddAt.warns[0] === line("value", { status: 0, chars: odd.length, keys: 2, absent: 0 }),
      "B1: a record that is neither text nor null is value: " + oddAt.warns.join(" | "));
    ok(exitStr.warns.length === 1 && exitStr.warns[0] === line("wrangler-exit"),
      "B2: an exit status that is not an integer and a signal that is not a signal's name read none, whatever text they carry: " + exitStr.warns.join(" | "));
    ok(trapped.warns.length === 1 && trapped.warns[0] === line("wrangler-exit") && trapped.spawned.length === 3 && trapped.got.get("u:aaaa-bbbb") === "one-by-one:u:aaaa-bbbb",
      "B2: an error that throws when it is read cannot break the fallback, and is named wrangler-exit: " + trapped.warns.join(" | ") + " " + trapped.spawned.length);
    const everything = [exit7, buffer, killed, noStart, noRight, both, planted, trapped, exitStr, noObjectAt, brokenAt, wrappedAt, partAt, oddAt, good].flatMap((r) => r.lines).join("\n");
    ok(!/sk-live|PLANTED|7f3a9c|u:aaaa|cccc-dddd|banner/.test(everything) && everything.length > 0,
      "B2: nothing planted in an error's message, its streams, an answer, a key or a value reaches the log: " + everything.slice(0, 200));
    ok(good.warns.length === 0 && good.got.get("u:aaaa-bbbb") === "v1" && good.got.get("u:cccc-dddd") === "v2" && good.spawned.length === 1,
      "B3: an answer that verifies warns of nothing and costs the one spawn: " + good.warns.join(" | ") + " " + good.spawned.length);
    ok([good, exit7, buffer].every((r) => r.bulk.length === 1 && Array.isArray(r.bulk[0].stdio) && r.bulk[0].stdio.join() === "ignore,pipe,pipe"),
      "B3: the bulk get's stderr is piped, never inherited, so wrangler's own words cannot reach the public log: " + JSON.stringify(exit7.bulk));
    ok(buffer.got.get("u:cccc-dddd") === "one-by-one:u:cccc-dddd" && buffer.spawned.length === 3,
      "B3: a buffer overrun still falls back to reading each record by itself: " + buffer.spawned.join(" | "));
    ok(exit7.got.get("u:aaaa-bbbb") === "one-by-one:u:aaaa-bbbb" && exit7.got.get("u:cccc-dddd") === "one-by-one:u:cccc-dddd" && exit7.spawned.length === 3,
      "B3: the fallback still reads each record by itself: " + exit7.spawned.join(" | "));

    /* ---- B8, B9 (step 0.2): the whole answer, in the store's own shape ---- */
    /* the live answer, 06 Dec 2026: one object, pretty-printed, first character "{", each key asked to its text; 100 records came to 1,215,386 chars
       and a record ran to 84,614. Here each of 100 is that long and carries quotes (escaped in the answer), so the answer is past 8 MiB. */
    const many = Array.from({ length: 100 }, (_, i) => ({ key: "u:" + String(i).padStart(4, "0") + "-zzzz", value: JSON.stringify({ i, env: "q\"".repeat(28000) }) }));
    const liveFile = join(tmp, "live-answer.txt"), liveAnswer = JSON.stringify(Object.fromEntries(many.map((r) => [r.key, r.value])), null, 2) + "\n";
    writeFileSync(liveFile, liveAnswer);
    const whole = { lines: [], spawned: [], opts: [] };
    {
      const was = console.log;
      console.log = (...m) => whole.lines.push(m.join(" "));
      try {
        /* the publish's own options (its buffer cap among them) on a real child that prints the answer, as wrangler would */
        whole.got = P.readAccountWrites(many, tmp, (cmd, argv, opts) => {
          whole.spawned.push(argv.includes("bulk") ? "bulk" : "one"); whole.opts.push(opts);
          if (!argv.includes("bulk")) return "one-by-one";
          return execFileSync(process.execPath, ["-e", "process.stdout.write(require('fs').readFileSync(process.argv[1], 'utf8'))", liveFile], { ...opts, shell: false });
        });
      } finally { console.log = was; }
    }
    ok(liveAnswer.length > 8 * 1048576 && whole.spawned.join() === "bulk" && !whole.lines.some((l) => /bulk read/.test(l))
      && many.every((r) => whole.got.get(r.key) === r.value),
      "B8: an answer of 100 records past 8 MiB, from a real child process, verifies whole in the one spawn: " + liveAnswer.length + " chars, "
      + whole.spawned.length + " spawns, " + whole.lines.filter((l) => /bulk read/.test(l)).join(" | "));
    ok(exit7.bulk.length === 1 && exit7.bulk[0].maxBuffer === P.WRANGLER_MAX_BUFFER && P.WRANGLER_MAX_BUFFER >= 64 * 1048576,
      "B8: the bulk get's buffer cap is the publish's own, 64 MiB, not Node's 1 MiB: " + exit7.bulk.map((o) => o.maxBuffer).join());
    const single = [];
    {
      /* the fallback's warning is this check's own, kept out of the section's output */
      const was = console.log;
      console.log = () => {};
      try { P.readAccountWrites(ASKED, tmp, (cmd, argv, opts) => { if (argv.includes("bulk")) throw Object.assign(new Error("beta"), { status: 1 }); single.push(opts.maxBuffer); return "x"; }); }
      finally { console.log = was; }
    }
    ok(single.length === 2 && single.every((n) => n === P.WRANGLER_MAX_BUFFER),
      "B8: the fallback's single reads take the same cap, so a record past 1 MiB is not cut either: " + single.join());
    /* the desk's read-back takes the cap too: its key read through a real child process that prints a value past 1 MiB, with no wait to retry on */
    const deskValue = "d".repeat(1048576 + 4096), deskFile = join(tmp, "desk-answer.txt"), deskOpts = [];
    writeFileSync(deskFile, deskValue + "\n");
    const deskBack = P.deskReadBack("zz-desk", deskValue, (cmd, argv, opts) => {
      deskOpts.push(opts.maxBuffer);
      return execFileSync(process.execPath, ["-e", "process.stdout.write(require('fs').readFileSync(process.argv[1], 'utf8'))", deskFile], { ...opts, shell: false });
    }, () => {}, []);
    ok(deskBack === true && deskOpts.length === 1,
      "B8: the desk's read-back takes the whole answer, a value past 1 MiB from a real child process reading back in the one read: " + deskBack + ", " + deskOpts.length + " reads");
    const wrappedValue = JSON.stringify({ "u:aaaa-bbbb": { value: "v1" }, "u:cccc-dddd": { value: "v2" } }, null, 2), wrappedValueAt = attempt(wrappedValue);
    const nulls = JSON.stringify({ "u:aaaa-bbbb": "v1", "u:cccc-dddd": null }, null, 2), nullsAt = attempt(nulls);
    ok(wrappedValueAt.warns.length === 1 && wrappedValueAt.warns[0] === line("value", { status: 0, chars: wrappedValue.length, keys: 2, absent: 0 })
      && wrappedValueAt.spawned.length === 3 && wrappedValueAt.got.get("u:aaaa-bbbb") === "one-by-one:u:aaaa-bbbb",
      "B9: an entry wrapped as {value}, a shape the remote store does not answer, is refused and each record read by itself: " + wrappedValueAt.warns.join(" | "));
    ok(nullsAt.warns.length === 0 && nullsAt.spawned.length === 1 && nullsAt.got.get("u:aaaa-bbbb") === "v1" && nullsAt.got.get("u:cccc-dddd") === null,
      "B9: a key the store does not hold answers null in the one spawn, read as absent, with no fallback: " + nullsAt.warns.join(" | ") + " " + nullsAt.spawned.length);

    /* ---- B4, B5: the whole publish through main against a store that answers as told ---- */
    const root = join(tmp, "stmts"), dir = join(root, "2026-09"), out = join(tmp, "out");
    mkdirSync(join(dir, "_kv"), { recursive: true });
    mkdirSync(out, { recursive: true });
    const K = "key-reason", users = { "CZ9-AAA": "aaaa-bbbb", "CZ9-BBB": "cccc-dddd" };
    writeFileSync(join(root, "_users.json"), JSON.stringify(users));
    for (const u of Object.values(users)) {
      const pw = "pw-" + u, ck = await C.contentKey(K, u);
      writeFileSync(join(dir, "_kv", u + ".json"), JSON.stringify({ u, issued: "2026-09-01", issues: ["2026-09-01"],
        verifier: await C.makeVerifier(pw), wrap: await C.wrapKey(pw, ck), env: await C.encryptWith(ck, JSON.stringify({ statements: [] })) }) + "\n");
    }
    const bare = (a) => a.slice(3).filter((x, i, r) => !x.startsWith("--") && !["--binding", "--prefix", "--path"].includes(r[i - 1]));
    /* the store as wrangler drives it: `bulk` is "text" (as the store holds), "fails" (the process fails) or "stale" (the old records) */
    const store = (bulk) => {
      const site = new Map([["issue", "2026-09-01"]]), desk = new Map();
      return (cmd, argv) => {
        const a = argv.slice(argv[1] === "-c" ? 3 : 1), s = a.includes("SALT_QUEUE") ? desk : site, op = a.slice(0, 3).join(" "), [arg] = bare(a);
        /* a key the store does not hold, in wrangler's own words (step 0.3: anything else is a failed read, and a run with one records no level) */
        if (op === "kv key get") { if (!s.has(arg)) throw Object.assign(new Error("404"), { status: 1, stderr: "X [ERROR] get failed - 404: Not Found" }); return s.get(arg); }
        if (op === "kv key put") { s.set(arg, readFileSync(a[a.indexOf("--path") + 1], "utf8")); return ""; }
        if (op === "kv key delete") { s.delete(arg); return ""; }   /* step 0.3: the level, cleared before the write */
        const file = JSON.parse(readFileSync(arg, "utf8"));
        if (op === "kv bulk put") { for (const x of file) s.set(x.key, x.value); return ""; }
        if (op === "kv bulk get") {
          if (bulk === "fails") throw Object.assign(new Error("beta"), { status: 1 });
          return "\n" + JSON.stringify(Object.fromEntries(file.map((k) => [k, bulk === "stale" ? "{}" : s.has(k) ? s.get(k) : null])), null, 2);
        }
        throw new Error("the stub does not know " + op);
      };
    };
    /* the clock counts wrangler spawns, a second each, so a lap's length is the number of reads its phase held: which phase a read falls in is proved, not read off the source */
    const publish = async (bulk, args = ["--no-prices", "--no-retire"]) => {
      let spawns = 0;
      const drive = store(bulk), counted = (cmd, argv, opts) => { spawns++; return drive(cmd, argv, opts); };
      const was = { SALT_STATEMENTS_DIR: process.env.SALT_STATEMENTS_DIR, STMT_KEY: process.env.STMT_KEY };
      const log = console.log, err = console.error, exit = process.exit, said = [];
      process.env.SALT_STATEMENTS_DIR = root; delete process.env.STMT_KEY;
      console.log = console.error = (...m) => said.push(m.join(" "));
      process.exit = (c) => { throw new Error("exit " + c); };
      try { await P.main(["node", "stmt-publish.mjs", ...args], { run: counted, out, sleep: () => Promise.resolve(), clock: () => spawns * 1000 }); said.push("returned"); }
      catch (e) { said.push("threw " + e.message); }
      finally {
        console.log = log; console.error = err; process.exit = exit;
        for (const k of Object.keys(was)) if (was[k] === undefined) delete process.env[k]; else process.env[k] = was[k];
      }
      return said;
    };
    const phasesOf = (said) => said.filter((l) => /^publish phases: /.test(l));
    const green = await publish("text"), fell = await publish("fails"), red = await publish("stale"), dry = await publish("text", ["--no-prices", "--dry", join(tmp, "dry")]);
    const { TEST_USERS } = await import("../stmt/testfix.js"), T = TEST_USERS.length;
    const sec = (n) => n + ".0 s", phased = (o, total) => "publish phases: " + Object.entries(o).map(([k, n]) => k + " " + sec(n)).concat("total " + sec(total)).join(", ");
    /* an unpriced run opens no master and reads no restock date, so those three laps hold nothing; the level and the store's inputs are
       read once (level, step 0.3), the issue once (setup), each test account's fixture once, the level cleared and the bulk put (write),
       the desk's two keys put and read back, the keys beside the account records read back (step 0.3, Fable's review) and the level
       written (desk) */
    const greenAt = { level: 1, setup: 1, book: 0, restock: 0, cards: 0, seal: 0, fixtures: T, write: 2, "read-back": 1, desk: 6 };
    ok(green.includes("returned") && phasesOf(green).join() === phased(greenAt, 11 + T) && green.indexOf(phasesOf(green)[0]) === green.length - 2,
      "B4: a publish says each phase in one line, last, in the order it ran them, each holding the wrangler reads its name says: " + phasesOf(green).join(" | "));
    const reads = Number((red.join("\n").match(/after (\d+) reads/) || [])[1]);
    ok(red.includes("threw exit 1") && reads > 1 && phasesOf(red).join() === phased({ level: 1, setup: 1, book: 0, restock: 0, cards: 0, seal: 0, fixtures: T, write: 2, "read-back": reads }, 4 + T + reads)
      && red.findIndex((l) => /^::error::the bulk publish did not read back/.test(l)) < red.indexOf(phasesOf(red)[0]),
      "B4: a publish whose read-back fails says the phases it ran, up to the read-back, and not the desk's: " + phasesOf(red).join(" | "));
    ok(dry.includes("returned") && phasesOf(dry).join() === phased({ level: 0, setup: 0, book: 0, restock: 0, cards: 0, seal: 0, fixtures: 0 }, 0),
      "B4: a dry run says the phases it ran, which stop at the fixtures: " + phasesOf(dry).join(" | "));
    /* where every bulk read fails, the read-back of the keys beside the account records fails too, so no level is written (desk 5) */
    ok(fell.includes("returned") && phasesOf(fell).join() === phased({ ...greenAt, "read-back": 3, desk: 5 }, 12 + T),
      "B4: the fallback's single reads fall in the read-back, which is where they run: " + phasesOf(fell).join(" | "));
    ok(fell.includes("returned") && fell.filter((l) => l === line("wrangler-exit", { status: 1 })).length === 1
      && !fell.some((l) => /did not verify every record; checking/.test(l)),
      "B5: the bulk read's warning reaches the publish's own log with its reason class, and the old words are gone: " + fell.filter((l) => /bulk read/.test(l)).join(" | "));

    /* ---- the phase timer itself ---- */
    const t = phaseTimer(tick());
    t.lap("one"); t.lap("two");
    ok(t.line("x") === "x: one 1.0 s, two 1.0 s, total 2.0 s", "B4: a phase timer says its laps and their total in one line: " + t.line("x"));

    /* ---- B6: the Book export through exportBook against a Desk that answers as told ---- */
    const { exportBook } = await import("../tools/book-export.mjs");
    const xroot = join(tmp, "export");
    mkdirSync(join(xroot, "ledger"), { recursive: true });
    const reply = (status, body) => ({ status, json: async () => body });
    const desk = (failAt) => async (url, init) => {
      const p = new URL(url).pathname;
      if (p === failAt) return reply(500, { error: "down" });
      if (p === "/book/compact") return reply(200, { ok: true, compacted: 1, closed: 1 });
      if (p === "/book/ledger") return reply(200, { ok: true, rev: 7, v: "x", book: { sales: [], purchases: [], loans: [] }, tapped: [] });
      if (p === "/book/derived") return reply(200, { ok: true, changed: 1 });
      return reply(404, { error: "no" });
    };
    const tools = (cmd) => { if (cmd === "ledger.mjs") writeFileSync(join(xroot, "ledger", "ledger.json"), JSON.stringify({ v: "x", ledger: { PRICING: { v: "x" } } })); };   /* book-read-ok: a temporary checkout's own files, written by the tool under test */
    const common = { base: "https://salt.test", env: { SALT_BOOK_KEY: "bk" }, root: xroot, run: tools, tries: 1, wait: 0, now: new Date("2026-12-06T10:00:00.000Z") };
    const full = await exportBook({ ...common, day: true, fetchImpl: desk(), clock: tick() });
    ok(full.ok && full.phases === "Book export phases: compact 1.0 s, fetch 1.0 s, notes 1.0 s, write 1.0 s, derive 1.0 s, derived 1.0 s, total 6.0 s",
      "B6: the Book export says each phase in one line: " + full.phases);
    const cut = await exportBook({ ...common, day: true, fetchImpl: desk("/book/derived"), clock: tick() });
    ok(!cut.ok && cut.step === "derived" && cut.phases === "Book export phases: compact 1.0 s, fetch 1.0 s, notes 1.0 s, write 1.0 s, derive 1.0 s, derived (failed) 1.0 s, total 6.0 s",
      "B6: a step that fails ends the line, named: " + cut.phases);
    const { exportReport, emitReport } = await import("../tools/book-export.mjs");
    const rep = exportReport(full), repCut = exportReport(cut);
    ok(rep.lines.length === 2 && rep.lines[1] === full.phases && /^Book export: rev 7, /.test(rep.lines[0]) && rep.summary.includes(full.phases)
      && repCut.lines[1] === cut.phases && /^::error::Book export FAILED at derived: /.test(repCut.lines[0]) && repCut.summary.includes(cut.phases),
      "B6: the run's log and step summary carry the phases line, a failed run's too: " + JSON.stringify(rep.lines.slice(1)));
    /* B7: what the CLI does with the report, driven with a log and a file of its own */
    const emit = (r, env) => { const logged = [], appended = []; emitReport(r, env, (l) => logged.push(l), (path, text) => appended.push([path, text])); return { logged, appended }; };
    const withFile = emit(full, { GITHUB_STEP_SUMMARY: "summary.md" }), failedWithFile = emit(cut, { GITHUB_STEP_SUMMARY: "summary.md" }), noFile = emit(full, {});
    ok(withFile.logged.length === 2 && withFile.logged.join("\n") === rep.lines.join("\n") && withFile.appended.length === 1 && withFile.appended[0][0] === "summary.md" && withFile.appended[0][1] === rep.summary,
      "B7: the report goes to the log line by line and the summary to the step summary's file: " + JSON.stringify(withFile));
    ok(failedWithFile.logged.join("\n") === repCut.lines.join("\n") && failedWithFile.appended.length === 1 && failedWithFile.appended[0][1] === repCut.summary,
      "B7: a failed run's report goes out the same way: " + JSON.stringify(failedWithFile.logged));
    ok(noFile.logged.length === 2 && noFile.appended.length === 0,
      "B7: a run with no step summary file logs and appends to none: " + JSON.stringify(noFile));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
