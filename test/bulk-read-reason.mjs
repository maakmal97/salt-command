/* test/bulk-read-reason.mjs: 06 Dec 2026, Counter A step 0.1. THE PUBLISH SAYS WHY ITS BULK READ FELL BACK, BY A FIXED REASON CLASS, AND TIMES EACH PHASE.
 * The account bulk read fell back to a read a key on every run and threw its reason away; the run log is PUBLIC, so the reason is a word of a fixed list
 * and integers, never wrangler's output, a key, a value or any text of the store's answer (a parse or wrangler error can quote it).
 *   B1  the warning names each failure kind: wrangler-exit (with its exit status), parse (no object, and one that does not parse), shape, missing, value
 *   B2  a status that is not an integer reads "none", and nothing planted in an error, its streams, a key or a value reaches the log
 *   B3  the fallback still reads each record, and an answer that verifies warns of nothing
 *   B4  one phases line per publish: setup, export, seal, write, read-back, desk; a read-back that fails prints the phases it ran
 *   B5  the bulk read's warning reaches the publish's own log (the old words are gone)
 *   B6  the Book export times compact, fetch, notes, write, derive and derived in one line, and a failing step ends it, named
 * Every assertion is red under its own mutation (test/bulk-read-reason.mutations.json). */
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const PLANT = "sk-live-PLANTED-7f3a9c";
const ASKED = [{ key: "u:aaaa-bbbb", value: "v1" }, { key: "u:cccc-dddd", value: "v2" }];
const line = (kind, status, chars, keys, absent) => "::warning::the account bulk read did not verify every record (reason " + kind + ", exit status " + status
  + ", answer " + chars + " chars, " + keys + " keys back of 2 asked, " + absent + " absent); checking each account record separately";

export async function run({ ok }) {
  const P = await import("../tools/stmt-publish.mjs");
  const { phaseTimer } = await import("../tools/phases.mjs");
  const C = await import("../tools/stmt-crypto.mjs");
  const tmp = mkdtempSync(join(tmpdir(), "salt-bulk-reason-"));
  const tick = () => { let t = 0; return () => (t += 1000); };   /* a clock that takes one second a read */
  try {
    /* ---- B1, B2, B3: readAccountWrites against a wrangler that answers as told ---- */
    const attempt = (answer) => {
      const lines = [], was = console.log, spawned = [];
      console.log = (...m) => lines.push(m.join(" "));
      let got = null;
      try {
        got = P.readAccountWrites(ASKED, tmp, (cmd, argv) => {
          spawned.push(argv.slice(argv.indexOf("kv")).join(" "));
          if (argv.includes("bulk")) { if (answer instanceof Error) throw answer; return answer; }
          return "one-by-one:" + argv[argv.length - 1];
        });
      } finally { console.log = was; }
      return { lines, got, spawned, warns: lines.filter((l) => /^::warning::the account bulk read/.test(l)) };
    };
    const exit7 = attempt(Object.assign(new Error("Command failed: npx wrangler kv bulk get " + PLANT), { status: 7, stderr: "X [ERROR] " + PLANT, stdout: PLANT }));
    const exitStr = attempt(Object.assign(new Error("boom " + PLANT), { status: PLANT, signal: PLANT }));
    const noObject = "banner " + PLANT, noObjectAt = attempt(noObject);
    const broken = '{"u:aaaa-bbbb": ' + PLANT + "}", brokenAt = attempt(broken);
    const wrapped = JSON.stringify({ values: { "u:aaaa-bbbb": PLANT } }), wrappedAt = attempt(wrapped);
    const part = JSON.stringify({ "u:aaaa-bbbb": PLANT, other: PLANT }), partAt = attempt(part);
    const odd = JSON.stringify({ "u:aaaa-bbbb": { value: { s: PLANT } }, "u:cccc-dddd": null }), oddAt = attempt(odd);
    const good = attempt("\n" + JSON.stringify({ "u:aaaa-bbbb": "v1", "u:cccc-dddd": { value: "v2" } }, null, 2));

    ok(exit7.warns.length === 1 && exit7.warns[0] === line("wrangler-exit", 7, "none", "none", "none"),
      "B1: a wrangler that exits non-zero is named wrangler-exit, with its exit status and no answer: " + exit7.warns.join(" | "));
    ok(noObjectAt.warns.length === 1 && noObjectAt.warns[0] === line("parse", 0, noObject.length, "none", "none"),
      "B1: an answer with no JSON object in it is parse, with its length: " + noObjectAt.warns.join(" | "));
    ok(brokenAt.warns.length === 1 && brokenAt.warns[0] === line("parse", 0, broken.length, "none", "none"),
      "B1: an answer that does not parse is parse, with its length: " + brokenAt.warns.join(" | "));
    ok(wrappedAt.warns.length === 1 && wrappedAt.warns[0] === line("shape", 0, wrapped.length, 1, 2),
      "B1: an object that holds none of the keys asked is shape, with the keys that came back and the keys absent: " + wrappedAt.warns.join(" | "));
    ok(partAt.warns.length === 1 && partAt.warns[0] === line("missing", 0, part.length, 2, 1),
      "B1: an object that holds some of the keys asked is missing, with one key absent: " + partAt.warns.join(" | "));
    ok(oddAt.warns.length === 1 && oddAt.warns[0] === line("value", 0, odd.length, 2, 0),
      "B1: a record that is neither text nor null is value: " + oddAt.warns.join(" | "));
    ok(exitStr.warns.length === 1 && exitStr.warns[0] === line("wrangler-exit", "none", "none", "none", "none"),
      "B2: an exit status that is not an integer reads none, whatever text it carries: " + exitStr.warns.join(" | "));
    const everything = [exit7, exitStr, noObjectAt, brokenAt, wrappedAt, partAt, oddAt, good].flatMap((r) => r.lines).join("\n");
    ok(!/sk-live|PLANTED|7f3a9c|u:aaaa|cccc-dddd|banner/.test(everything) && everything.length > 0,
      "B2: nothing planted in an error's message, its streams, an answer, a key or a value reaches the log: " + everything.slice(0, 200));
    ok(good.warns.length === 0 && good.got.get("u:aaaa-bbbb") === "v1" && good.got.get("u:cccc-dddd") === "v2" && good.spawned.length === 1,
      "B3: an answer that verifies warns of nothing and costs the one spawn: " + good.warns.join(" | ") + " " + good.spawned.length);
    ok(exit7.got.get("u:aaaa-bbbb") === "one-by-one:u:aaaa-bbbb" && exit7.got.get("u:cccc-dddd") === "one-by-one:u:cccc-dddd" && exit7.spawned.length === 3,
      "B3: the fallback still reads each record by itself: " + exit7.spawned.join(" | "));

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
        if (op === "kv key get") { if (!s.has(arg)) throw Object.assign(new Error("404"), { status: 1, stderr: " - 404: Not Found" }); return s.get(arg); }
        if (op === "kv key put") { s.set(arg, readFileSync(a[a.indexOf("--path") + 1], "utf8")); return ""; }
        const file = JSON.parse(readFileSync(arg, "utf8"));
        if (op === "kv bulk put") { for (const x of file) s.set(x.key, x.value); return ""; }
        if (op === "kv bulk get") {
          if (bulk === "fails") throw Object.assign(new Error("beta"), { status: 1 });
          return "\n" + JSON.stringify(Object.fromEntries(file.map((k) => [k, bulk === "stale" ? "{}" : s.has(k) ? s.get(k) : null])), null, 2);
        }
        throw new Error("the stub does not know " + op);
      };
    };
    const publish = async (bulk, args = ["--no-prices", "--no-retire"]) => {
      const was = { SALT_STATEMENTS_DIR: process.env.SALT_STATEMENTS_DIR, STMT_KEY: process.env.STMT_KEY };
      const log = console.log, err = console.error, exit = process.exit, said = [];
      process.env.SALT_STATEMENTS_DIR = root; delete process.env.STMT_KEY;
      console.log = console.error = (...m) => said.push(m.join(" "));
      process.exit = (c) => { throw new Error("exit " + c); };
      try { await P.main(["node", "stmt-publish.mjs", ...args], { run: store(bulk), out, sleep: () => Promise.resolve(), clock: tick() }); said.push("returned"); }
      catch (e) { said.push("threw " + e.message); }
      finally {
        console.log = log; console.error = err; process.exit = exit;
        for (const k of Object.keys(was)) if (was[k] === undefined) delete process.env[k]; else process.env[k] = was[k];
      }
      return said;
    };
    const phasesOf = (said) => said.filter((l) => /^publish phases: /.test(l));
    const green = await publish("text"), fell = await publish("fails"), red = await publish("stale"), dry = await publish("text", ["--no-prices", "--dry", join(tmp, "dry")]);
    ok(green.includes("returned") && phasesOf(green).join() === "publish phases: setup 1.0 s, export 1.0 s, seal 1.0 s, write 1.0 s, read-back 1.0 s, desk 1.0 s, total 6.0 s"
      && green.indexOf(phasesOf(green)[0]) === green.length - 2,
      "B4: a publish says each phase in one line, last, in the order it ran them: " + phasesOf(green).join(" | "));
    ok(red.includes("threw exit 1") && phasesOf(red).join() === "publish phases: setup 1.0 s, export 1.0 s, seal 1.0 s, write 1.0 s, read-back 1.0 s, total 5.0 s"
      && red.findIndex((l) => /^::error::the bulk publish did not read back/.test(l)) < red.indexOf(phasesOf(red)[0]),
      "B4: a publish whose read-back fails says the phases it ran, up to the read-back, and not the desk's: " + phasesOf(red).join(" | "));
    ok(dry.includes("returned") && phasesOf(dry).join() === "publish phases: setup 1.0 s, export 1.0 s, seal 1.0 s, total 3.0 s",
      "B4: a dry run says the phases it ran, which stop at the seal: " + phasesOf(dry).join(" | "));
    ok(fell.includes("returned") && fell.filter((l) => l === line("wrangler-exit", 1, "none", "none", "none")).length === 1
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
    const { exportReport } = await import("../tools/book-export.mjs");
    const rep = exportReport(full), repCut = exportReport(cut);
    ok(rep.lines.length === 2 && rep.lines[1] === full.phases && /^Book export: rev 7, /.test(rep.lines[0]) && rep.summary.includes(full.phases)
      && repCut.lines[1] === cut.phases && /^::error::Book export FAILED at derived: /.test(repCut.lines[0]) && repCut.summary.includes(cut.phases),
      "B6: the run's log and step summary carry the phases line, a failed run's too: " + JSON.stringify(rep.lines.slice(1)));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
