/* test/data-home.mjs: M1b P5 (07 Dec 2026, his word "make them stop loudly"). THE DATA HOME, AND THE GUARDS THAT STOP.
 *
 * The laptop's data moved that day from the retired project folder to System\Code\Vault\salt, which is tools/book.mjs's default
 * now. A missing directory refuses the name check on the laptop (the gate and the suite's own scan alike), a failed drain or an
 * unreadable queue file stops tools/update.mjs before it builds, and no tool makes the data home: each refuses, naming the folder.
 * Every tool is driven for real, in scratch folders only (never the data home), with npx, npm and git answering nothing that
 * reaches Cloudflare or a remote. Each check is proved red by its own mutation of a production file
 * (test/data-home.mutations.json, run with tools/section.mjs); the one on the suite's own section 1e was proved by hand on a copy
 * of the checkout, since a mutation of test/verify.mjs is not trusted to the lanes. Every name here is invented. */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, chmodSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join, delimiter } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

const REPO = fileURLToPath(new URL("..", import.meta.url));
const OFF = ["CI", "GITHUB_ACTIONS", "WORKERS_CI", "CLAUDE_CODE_REMOTE"];
const HOME = join(homedir(), "Claude", "System", "Code", "Vault", "salt");
/* every file M1b changed, as filed on 08 Dec 2026 (git diff --name-only against the v1588 it was cut from): section I reads each
   that is still in the tree */
const M1B_FILES = [
  ".claude/skills/update-names-id/SKILL.md", ".github/copilot-instructions.md", ".gitignore", "CLAUDE.md", "MEMORY.md",
  "README.md", "design/site.css", "docs/BACKUP.md", "docs/DESK.md", "docs/NOTES.md", "docs/STATEMENTS.md", "docs/TRAPS.md",
  "docs/one-object/m0-lists.json", "docs/plan-one-object.body.html", "docs/plan-one-object.html", "docs/surfaces.html",
  "src/orders.js", "src/worker.js", "stmt/orderbook.js", "stmt/orders.js", "stmt/page.js", "stmt/statement-css.js",
  "stmt/testfix.js", "stmt/words.js", "stmt/worker.js", "test/admin-customers-v3.mjs", "test/admin-door.mjs",
  "test/admin-flow.mjs", "test/admin-maintenance.mjs", "test/admin-trips.mjs", "test/assoc-reward-verdict.mjs",
  "test/backup-tools.mjs", "test/backup-tools.mutations.json", "test/backup.mjs", "test/counter-c-confirm.mjs",
  "test/counter-c-pin-seal.mjs", "test/counter-points.mjs", "test/counter-remind.mjs", "test/data-home.mjs",
  "test/data-home.mutations.json", "test/delivery-accept-window.mjs", "test/delivery-pin.mjs", "test/delivery-yes.mjs",
  "test/desk-informs.mjs", "test/desk-nudge.mjs", "test/friend-roads.mjs", "test/instant.mjs", "test/kv-road-retired.mjs",
  "test/kv-road-retired.mutations.json", "test/live-counter.mjs", "test/live-counter.mutations.json", "test/loyalty-verdict.mjs",
  "test/maker-addid-drift.mjs", "test/maker-amend.mjs", "test/maker-cash-purchase.mjs", "test/maker-claim-covered.mjs",
  "test/maker-claims.mjs", "test/maker-communications.mjs", "test/maker-order-controls.mjs", "test/maker-orders.mjs",
  "test/maker-queue-withdrawal.mjs", "test/negotiate.mjs", "test/offer-race.mjs", "test/order-as-them.mjs",
  "test/order-as-them.mutations.json", "test/order-export-tools.mutations.json", "test/order-import-book.mjs",
  "test/order-import-book.mutations.json", "test/order-stream-v3.mjs", "test/order-stream-v4.mjs", "test/order-stream-v5.mjs",
  "test/order-stream-v7-ui.mjs", "test/orderbook-dump.mjs", "test/orderbook-dump.mutations.json", "test/orderbook-harness.mjs",
  "test/partner-friend.mjs", "test/partner-held.mjs", "test/partner-reward.mjs", "test/pay-claim-down.mjs", "test/place-head.mjs",
  "test/place-head.mutations.json", "test/pool.mjs", "test/price-band-oneoff.mjs", "test/refund-credit-p3.mjs",
  "test/s10-book.mutations.json", "test/s11-preview-stores-nothing.mutations.json", "test/suite-costs.json",
  "test/test-surface-fixture.mjs", "test/test-surface-harness.mjs", "test/test-surface-moves.mjs",
  "test/test-surface-moves.mutations.json", "test/verify.mjs", "tools/backup-key.mjs", "tools/backup-open.mjs", "tools/book.mjs",
  "tools/changelog.mjs", "tools/drafts.mjs", "tools/drain.mjs", "tools/flip.mjs", "tools/ledger.mjs", "tools/orders-kv.mjs",
  "tools/preflight.mjs", "tools/pull-vault.mjs", "tools/seed-vault.mjs", "tools/update.mjs", "wrangler.jsonc",
  "wrangler.stmt.jsonc"
];

export async function run({ ok }) {
  const J = JSON.stringify;
  const B = await import("../tools/book.mjs"), P = await import("../tools/preflight.mjs");
  const base = mkdtempSync(join(tmpdir(), "salt-datahome-")), empty = join(base, "empty");
  const gone = (n) => join(base, "gone-" + n);   /* a data home that is not there, one a check, so no check reads another's folder */
  mkdirSync(empty);
  /* the laptop as it stands: no mark of CI, no data home of its own, nothing of the suite's own run */
  const laptop = (extra = {}) => {
    const e = { ...process.env };
    for (const k of [...OFF, "SALT_DATA", "SALT_VAULT_PASS", "SALT_SECTION_LOG", "SALT_MASTER", "SALT_BOOK"]) delete e[k];
    return Object.assign(e, extra);
  };
  const node = (args, env) => { const r = spawnSync(process.execPath, args, { cwd: REPO, encoding: "utf8", env, timeout: 60000 }); return { status: r.status, out: (r.stdout || "") + (r.stderr || "") }; };
  try {
    /* A. THE DATA HOME IS VAULT\SALT BY DEFAULT, AND SALT_DATA STILL OVERRIDES IT */
    const dataDir = (env) => node(["--input-type=module", "-e", "import { DATA_DIR } from " + J(pathToFileURL(join(REPO, "tools", "book.mjs")).href) + "; process.stdout.write(DATA_DIR);"], env).out;
    const unset = dataDir(laptop()), set = dataDir(laptop({ SALT_DATA: "Q:/elsewhere/salt" }));
    ok(unset === HOME && set === "Q:/elsewhere/salt", "M1b P5 a: a process started without SALT_DATA reads the data home in Vault, and SALT_DATA still names another: " + J([unset, set]));

    /* B, C. THE GATE'S NAME CHECK: refused on the laptop with no directory, before the master is opened; off the laptop, the note.
       The master named here does not exist, so a run that went past the verdict says so at once rather than opening one for a minute. */
    const led = (extra) => node([join(REPO, "tools", "ledger.mjs"), "--check"], laptop({ SALT_DATA: empty, SALT_MASTER: join(base, "no-master.html"), ...extra }));
    const lap = led({});
    ok(lap.status !== 0 && /^REFUSED: salt_bio\.json is not in the data home/m.test(lap.out) && lap.out.includes(empty) && /SALT_DATA/.test(lap.out)
      && /node tools\/pull-vault\.mjs/.test(lap.out) && /Never set CI on the laptop/.test(lap.out) && !/set CI=true/.test(lap.out) && !/the master is not readable/.test(lap.out),
      "M1b P5 b: on the laptop the gate's name check refuses when salt_bio.json is not in the data home, naming the file, the folder and the fixes, and never to set CI on the laptop, before it opens the master: " + J([lap.status, lap.out.slice(0, 160)]));
    const ci = led({ CI: "true" });
    ok(ci.out.includes("note  salt_bio.json is not on this machine, so the name check did not run") && !/REFUSED/.test(ci.out) && /the master is not readable/.test(ci.out),
      "M1b P5 c: a machine marked CI stands the name check down with the note it always printed, and the run goes on: " + J(ci.out.slice(0, 160)));

    /* D. ONE VERDICT, STATED ONCE: book.mjs's, read by the gate (B, C) and by the suite's own scan (below) */
    const v = B.nameScanVerdict;
    ok(v(true, {}) === "scan" && v(true, { CI: "true" }) === "scan" && v(false, {}) === "refuse"
      && ["CI", "GITHUB_ACTIONS", "WORKERS_CI", "CLAUDE_CODE_REMOTE"].every((k) => v(false, { [k]: "1" }) === "skip"),
      "M1b P5 d: the name check scans wherever the directory is, stands down without it on a machine marked CI, GitHub Actions, Workers Builds or a cloud session, and refuses without it anywhere else: "
      + J([v(true, {}), v(false, {}), ...OFF.map((k) => v(false, { [k]: "1" }))]));
    const words = B.nameScanRefusal("Q:/where/it/looked").join("\n");
    ok(/salt_bio\.json/.test(words) && words.includes("Q:/where/it/looked") && /SALT_DATA/.test(words) && /pull-vault/.test(words) && /Never set CI on the laptop/.test(words) && !/set CI=true/.test(words),
      "M1b P5 d: the refusal names the file, the folder it looked in, SALT_DATA and pull-vault, and says never to set CI on the laptop (08 Dec 2026: it told him to set CI=true)");
    /* the suite's section 1e, run as a shard runs it, on the laptop with an empty data home: a failed check, never a skip */
    const { readSuite, runShard } = await import("../tools/suite-split.mjs");
    const suite = readSuite(readFileSync(join(REPO, "test", "verify.mjs"), "utf8"));
    const s1e = suite && suite.blocks.find((b) => b.title === "The public desk carries no name and no place");
    const lines = [], r1e = s1e ? await runShard(suite, "datahome-1e-" + process.pid, [s1e], (l) => lines.push(l),
      { CI: "", GITHUB_ACTIONS: "", WORKERS_CI: "", CLAUDE_CODE_REMOTE: "", SALT_DATA: empty, SALT_SECTION_LOG: "" }, REPO) : null;
    const said = lines.join("\n");
    ok(!!(r1e && r1e.res && r1e.res.fail >= 1 && /FAIL: REFUSED: salt_bio\.json is not in the data home/.test(said) && said.includes(empty) && !/SKIP:/.test(said)),
      "M1b P5 d: the suite's public-desk name scan asks the same verdict, and on the laptop with no directory it fails, naming the folder, rather than skipping: " + J([r1e && r1e.res, said.slice(0, 160)]));

    /* THE P5 REVIEW, ROUND 1. A marker set to "", "0" or "false" marks nothing; a directory that holds no names is refused on the
       laptop as a missing one is, by the gate and by section 1e alike; and the gate itself shows the refusal, which it lost while the
       refusal went to stderr (the gate keeps a failed step's stdout alone) */
    ok(["", "0", "false", "FALSE"].every((x) => v(false, { CI: x }) === "refuse") && v(false, { CI: "true" }) === "skip" && v(false, { WORKERS_CI: "1" }) === "skip",
      "M1b P5 review: CI set to nothing, 0 or false is no mark, so the scan does not stand down for it: " + J(["", "0", "false"].map((x) => v(false, { CI: x }))));
    const none = join(base, "no-names"); mkdirSync(none); writeFileSync(join(none, "salt_bio.json"), J({ bio: {} }));
    const emptyLap = led({ SALT_DATA: none }), emptyCi = led({ SALT_DATA: none, CI: "true" });
    ok(B.namesIn(J({ bio: {} })) === 0 && B.namesIn(J({ bio: { "CZ9-A": { raw: "Zed" } } })) === 1 && B.namesIn("not json") === 0
      && emptyLap.status !== 0 && /^REFUSED: salt_bio\.json in the data home, .* holds no names/m.test(emptyLap.out) && emptyLap.out.includes(none) && !/the master is not readable/.test(emptyLap.out)
      && !/holds no names/.test(emptyCi.out) && /the master is not readable/.test(emptyCi.out),
      "M1b P5 review: on the laptop a directory that holds no names is refused before the master opens, naming the folder, and off the laptop it is scanned as it stands: " + J([emptyLap.status, emptyLap.out.slice(0, 140)]));
    const linesN = [], rN = s1e ? await runShard(suite, "datahome-1e-none-" + process.pid, [s1e], (l) => linesN.push(l),
      { CI: "", GITHUB_ACTIONS: "", WORKERS_CI: "", CLAUDE_CODE_REMOTE: "", SALT_DATA: none, SALT_SECTION_LOG: "" }, REPO) : null;
    const saidN = linesN.join("\n");
    ok(!!(rN && rN.res && rN.res.fail >= 1 && /FAIL: REFUSED: salt_bio\.json in the data home, .* holds no names/.test(saidN)),
      "M1b P5 review: and the suite's public-desk name scan fails on the laptop with a directory that holds no names, never 0 checked: " + J([rN && rN.res, saidN.slice(0, 160)]));
    /* only the name step decides here: the gate's two steps that read a checkout beside this one stand down, Ambient's (AMBIENT_DS)
       and Salt QR's (QR_REPO), so a design system or a QR moved on beside the main checkout cannot fail the gate first and hide the
       refusal (the P4 and P5 re-check, 08 Dec 2026) */
    const gate = node([join(REPO, "tools", "gate.mjs")], laptop({ SALT_DATA: empty, AMBIENT_DS: join(base, "no-ambient-ds"), QR_REPO: join(base, "no-qr-command") }));
    ok(gate.status !== 0 && /FAIL {2}the extract is the book/.test(gate.out) && /salt_bio\.json is not in the data home/.test(gate.out) && gate.out.includes(empty),
      "M1b P5 review: the gate itself, on the laptop with no directory, fails on the extract and names salt_bio.json and the folder: " + J([gate.status, gate.out.trim().split("\n").slice(-6)]));

    /* E. THE UPDATE STOPS: a failed drain, or a queue file it cannot read, before anything is built */
    const dv = (code, o = {}) => P.drainVerdict(code, { dir: "Q:/the/home", ...o });
    const fails = dv(2);
    ok(dv(0).stop === false && dv(0).level === "ok" && fails.stop === true && fails.level === "fail" && fails.text.includes("Q:/the/home") && /--no-drain/.test(fails.text)
      && dv(null, { noDrain: true }).level === "skip" && dv(null, { noDrain: true }).stop === false && dv(1, { dry: true }).stop === false,
      "M1b P5 e: a drain that answers 0 goes on, any other answer stops the run naming the data home and --no-drain, and a skipped or dry drain is a skip: " + J([dv(0), fails, dv(null, { noDrain: true })]));
    const qv = (j, dry) => P.queueVerdict("cloud", "Q:/the/home/salt_queue_cloud.json", j, { dry });
    ok(qv({ queue: [] }, false).stop === false && qv(null, false).stop === true && qv(null, false).text.includes("Q:/the/home/salt_queue_cloud.json")
      && qv(null, true).stop === false && qv(null, true).level === "warn",
      "M1b P5 e: a queue file that cannot be read stops a run that touches anything, naming the file, and only warns on a dry run: " + J([qv(null, false), qv(null, true)]));
    /* update.mjs itself, as he runs it. npx answers the source flag (d1) and an empty KV list and nothing else; npm fails, so nothing is
       ever built; git has no repository, so nothing is fetched; the master is a scratch one, so a run that went past an unreadable
       queue file prints the steps after it (3b ACCOUNTS among them), which the check below refuses */
    const bin = join(base, "bin"); mkdirSync(bin);
    writeFileSync(join(bin, "shim.mjs"), "const a = process.argv.slice(2).join(' ');\n"
      + "if (a.includes('book_source')) { process.stdout.write(JSON.stringify([{ results: [{ mode: 'd1' }], success: true }])); process.exit(0); }\n"
      + "if (/kv key list/.test(a)) { process.stdout.write('[]'); process.exit(0); }\n"
      + "process.stderr.write('the suite answers nothing from Cloudflare: ' + a.slice(0, 80) + '\\n'); process.exit(1);\n");
    writeFileSync(join(bin, "npx.cmd"), "@node \"%~dp0shim.mjs\" %*\r\n");
    writeFileSync(join(bin, "npx"), "#!/bin/sh\nexec node \"$(dirname \"$0\")/shim.mjs\" \"$@\"\n");
    writeFileSync(join(bin, "npm.cmd"), "@exit /b 1\r\n");
    writeFileSync(join(bin, "npm"), "#!/bin/sh\nexit 1\n");
    chmodSync(join(bin, "npx"), 0o755); chmodSync(join(bin, "npm"), 0o755);
    const master = join(base, "master.html"), nogit = join(base, "nogit"); mkdirSync(nogit);
    writeFileSync(master, "<script>\nconst evolution=[{v:'v1',n:[]}];\nconst QUEUE_COMMITTED = '2026-01-01T00:00:00.000Z';\nconst sales=[\n{date:'2026-01-02',total:77}\n];\n</script>\n");
    const pathWith = bin + delimiter + (process.env.PATH || process.env.Path || "");
    const update = (args, data) => node([join(REPO, "tools", "update.mjs"), ...args], laptop({ PATH: pathWith, Path: pathWith, GIT_DIR: nogit,
      SALT_MASTER: master, SALT_URL: "http://127.0.0.1:9", SALT_DATA: data }));
    const u1 = update([], gone("drain"));
    ok(u1.status === 1 && /FAIL  the drain failed \(exit \d+\)/.test(u1.out) && u1.out.includes(gone("drain")) && /--no-drain/.test(u1.out) && !/^3  QUEUES$/m.test(u1.out) && !/^4  BUILD$/m.test(u1.out)
      && !existsSync(gone("drain")),
      "M1b P5 e: update.mjs stops on a failed drain, naming the data home and --no-drain, before it reads the queues or builds: " + J([u1.status, u1.out.slice(-240)]));
    const qd = join(base, "queues"); mkdirSync(qd);
    /* 08 Dec 2026: the laptop's own salt_queue.json went with its desk server; update.mjs reads the drained cloud queue alone, so an
       unreadable laptop file beside it is never read, and an unreadable cloud file stops the run */
    writeFileSync(join(qd, "salt_queue.json"), "{ not json");
    writeFileSync(join(qd, "salt_queue_cloud.json"), "{ not json");
    const u2 = update(["--no-drain"], qd);
    ok(u2.status === 1 && /FAIL  cloud queue unreadable at/.test(u2.out) && u2.out.includes(join(qd, "salt_queue_cloud.json")) && !u2.out.includes(join(qd, "salt_queue.json")) && !/PENDING/.test(u2.out) && !/Refusing to go on/.test(u2.out) && !/^3b  ACCOUNTS$/m.test(u2.out),
      "M1b P5 e: update.mjs stops on the cloud queue file it cannot read, naming it, before the replay check, and never reads the laptop's retired queue file: " + J([u2.status, u2.out.slice(-240)]));
    /* 08 Dec 2026 (the review): the laptop's retired file unreadable beside a cloud file holding the entry the scratch master's row
       matches. The cloud file is read and the replay check refuses to go on; the laptop file is read neither before the cloud
       file nor after it */
    const qe = join(base, "queues-replay"); mkdirSync(qe);
    writeFileSync(join(qe, "salt_queue.json"), "{ not json");
    writeFileSync(join(qe, "salt_queue_cloud.json"), J({ updated: "2026-01-03T00:00:00.000Z", queue: [{ at: "2026-01-03T00:00:00.000Z", raw: "2026-01-02 salt for RM 77" }] }));
    const u3 = update(["--no-drain"], qe);
    ok(u3.status === 1 && /already looks COMMITTED/.test(u3.out) && /Refusing to go on/.test(u3.out) && !u3.out.includes(join(qe, "salt_queue.json")) && !/laptop queue/.test(u3.out),
      "M1b P5 e: with the cloud file read, the replay check refuses an entry the ledger already carries, and the laptop's retired file, unreadable beside it, is never read: " + J([u3.status, u3.out.slice(-240)]));

    /* H. THE LAPTOP'S NAMES PAGE IS RETIRED (M1b P7a): a name is filed on the phone and reaches the laptop by pull-vault alone. The
       skill's words are proved red by hand on a copy of the checkout that carries .claude, which a mutation lane leaves out. */
    ok(!("PROJECT_DIR" in B), "M1b P7a: tools/book.mjs names no project folder; the data home is the one place the laptop's data is named");
    const skillPath = join(REPO, ".claude", "skills", "update-names-id", "SKILL.md");
    if (!existsSync(skillPath)) console.log("  SKIP: the update-names-id skill is not in this copy of the checkout (a mutation lane leaves .claude out)");
    else {
      const skill = readFileSync(skillPath, "utf8");
      ok(/node tools\/pull-vault\.mjs\n/.test(skill) && /\*\*The agent never asks for, receives, relays or stores the\s+passphrase, and it must never be\s+typed into the chat\.\*\*/.test(skill)
        && !/serve_desk/.test(skill),
        "M1b P7a: the update-names-id skill brings a name in by pull-vault, keeps the rule that the agent never asks for, receives, relays or stores the passphrase, and names no Names page");
    }

    /* I. THE REPO IS PUBLIC (the review of P6 and P7a, 08 Dec 2026): no file this version changed spells a Windows user folder, a
       drive's or Git Bash's; the data home's default is built from the home folder (tools/book.mjs). The list is M1b's own, as filed. */
    const USER_DIR = /(?:\b[a-z]:|\/[a-z])[\\/]+users[\\/]+(?!<)[^\\/\s"'`<>]+/i;
    const spelt = M1B_FILES.filter((f) => existsSync(join(REPO, f)) && USER_DIR.test(readFileSync(join(REPO, f), "utf8")));
    ok(spelt.length === 0 && M1B_FILES.filter((f) => existsSync(join(REPO, f))).length > 90,
      "M1b review: no file M1b changed spells a Windows user folder, the data home's default included: " + J(spelt));

    /* G. NO TOOL MAKES THE DATA HOME: each refuses a folder that is not there, naming it, and leaves it not there */
    const K = await import("../tools/backup-key.mjs"), PASS = "a passphrase for the suite only";
    const keyIn = await K.backupKeyRefusal(PASS, { dir: gone("key-check") });
    ok(Array.isArray(keyIn) && keyIn[0].includes(gone("key-check")) && /does not exist/.test(keyIn[0]) && !existsSync(gone("key-check")),
      "M1b P5 g: the backup key's checks refuse a data home that is not there, naming it, and do not make it: " + J(keyIn));
    /* SALT_VAULT_PASS is given here, so the run reaches the checks at once; no other tool below is given one */
    const keyRun = node([join(REPO, "tools", "backup-key.mjs")], laptop({ SALT_DATA: gone("key"), SALT_VAULT_PASS: PASS }));
    ok(keyRun.status === 1 && keyRun.out.includes(gone("key")) && /the data home .* does not exist/.test(keyRun.out) && !existsSync(gone("key")),
      "M1b P5 g: the backup key tool refuses a data home that is not there before it asks anything, naming it, and does not make it: " + J([keyRun.status, keyRun.out.slice(0, 160)]));
    const slipRun = node([join(REPO, "tools", "seed-vault.mjs"), "--slip-key"], laptop({ SALT_DATA: gone("slip"), PATH: pathWith, Path: pathWith }));
    ok(slipRun.status === 2 && slipRun.out.includes(gone("slip")) && /the data home .* does not exist/.test(slipRun.out) && !existsSync(gone("slip")),
      "M1b P5 g: the slip key's seed refuses a data home that is not there before it takes the lock, naming it, and does not make it: " + J([slipRun.status, slipRun.out.slice(0, 160)]));
    /* 08 Dec 2026 (the review): the cloud queue's recovery road refuses a data home that is not there, never "nothing to draft" */
    const fqRun = node([join(REPO, "tools", "drafts.mjs"), "--from-queue"], laptop({ SALT_DATA: gone("fq"), PATH: pathWith, Path: pathWith }));
    ok(fqRun.status === 1 && fqRun.out.includes(gone("fq")) && /the data home .* does not exist/.test(fqRun.out) && !/nothing to draft/.test(fqRun.out) && !existsSync(gone("fq")),
      "M1b P5 g: --from-queue refuses a data home that is not there, naming it, and does not make it: " + J([fqRun.status, fqRun.out.slice(0, 160)]));
    const F = await import("../tools/flip.mjs");
    let way = null; try { F.realIo({}).writeFile(join(gone("way"), "flip-way-back.json"), "{}"); way = "written"; } catch (e) { way = e.message; }
    ok(way !== "written" && way.includes(gone("way")) && /does not exist/.test(way) && !existsSync(gone("way")),
      "M1b P5 g: the flip's way back is refused into a data home that is not there, naming it, and the folder is not made: " + J(way));
  } finally { rmSync(base, { recursive: true, force: true }); }
}
