/* test/landing-tools.mjs: THE LANDING TOOLS, tools/patch.mjs, tools/bump.mjs AND tools/land.mjs.
 * Each tool runs as a child over temporary folders and git repositories; the checkout's own git, master and changelog are
 * never written (the bump runs on a SALT_MASTER copy, its "origin" a temporary repository). Each check is red under its own
 * mutation (test/landing-tools.mutations.json):
 *   1  patch applies pairs in order over two files and says so
 *   2  patch refuses a needle found twice, apart or overlapping, and writes neither file
 *   3  patch --ref proves the pairs on the ref's files and writes nothing
 *   4  patch --make widens the context until each needle is once, and its pairs rebuild the working files exactly; an added
 *      file is named to be taken whole
 *   5  bump takes origin's number plus one, not this master's: the entry, the stamp and the changelog, the rest byte for byte
 *   6  bump refuses a second run under a number the changelog already holds, writing nothing
 *   7  bump refuses notes carrying an em dash, writing nothing
 *   8  land STOPS when origin moved under HEAD, touching nothing
 *   9  land STOPS on a tracked file changed but not staged, before the version
 *  10  land patches, bumps off origin and commits "vNNN: <subject>", the tree clean after
 *  11  land never pushes: no ref of origin moves, and the guarded push is printed with the landed sha
 *  12  patch reads one file named two ways as one, and refuses a file outside the repository
 *  13  bump dates its entry DD Mon YYYY, a day under ten written with its nought
 *  14  land refuses --no-build on a checkout holding tools/build.mjs, before writing anything
 *  15  land STOPS on a file neither tracked nor ignored, before writing anything
 *  16  land refuses notes with no title, or an em dash in the commit's body, before writing anything
 *  18  bump raises the version every screen shows off origin's, by the notes' kind, on the site, its carried copy and the Desk's screen
 *  19  bump refuses notes with no kind, writing nothing
 *  20  land takes the page's policy, which the engine's sync writes where the switch has moved, as its own work, and still STOPS on a stray
 *  17  no build writes a folder since the Desk serves no face, so a file in public/fonts/ is a stray like any other
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, copyFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { strays } from "../tools/land.mjs";
import { raise, onScreen } from "../tools/version.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TOOL = (n) => join(REPO, "tools", n + ".mjs");
const J = JSON.stringify;
const hash = (f) => createHash("sha256").update(readFileSync(f)).digest("hex");
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/* a child's environment: no git override from the caller, a fixed author, files checked out as written (a global
   core.autocrlf would turn a clone's LF into CRLF), no book or master unless named */
const ENV = (() => {
  const e = { ...process.env, GIT_AUTHOR_NAME: "landing test", GIT_AUTHOR_EMAIL: "test@example.invalid", GIT_COMMITTER_NAME: "landing test", GIT_COMMITTER_EMAIL: "test@example.invalid",
    GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "core.autocrlf", GIT_CONFIG_VALUE_0: "false" };
  for (const k of Object.keys(e)) if (/^GIT_(DIR|WORK_TREE|INDEX_FILE|OBJECT_DIRECTORY|COMMON_DIR|PREFIX)$/.test(k) || k === "SALT_MASTER" || k === "SALT_BOOK") delete e[k];
  return e;
})();
const sh = (cmd, args, env = {}) => { const r = spawnSync(cmd, args, { encoding: "utf8", env: { ...ENV, ...env }, maxBuffer: 1 << 28 }); return { code: r.status, out: r.stdout || "", err: (r.stderr || "") + (r.error ? String(r.error) : "") }; };
const node = (tool, args, env) => sh(process.execPath, [TOOL(tool), ...args], env);
const git = (dir, ...args) => { const r = sh("git", ["-C", dir, ...args]); if (r.code !== 0) throw new Error("git " + args.join(" ") + ": " + r.err); return r.out.trim(); };
const put = (f, s) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, s); };
const read = (f) => readFileSync(f, "utf8");
const evolutionOf = (s) => { const a = s.indexOf("const evolution="), b = s.indexOf("}];", a); return JSON.parse(s.slice(a + "const evolution=".length, b + 2)); };
const stampOf = (s) => (/const LAST_UPDATED='([^']*)';/.exec(s) || [])[1];
/* the master with its evolution and stamp statements blanked, to compare the rest byte for byte */
const rest = (s) => { const a = s.indexOf("const evolution="), b = s.indexOf("}];", a); return (s.slice(0, a) + s.slice(b + 3)).replace(/const LAST_UPDATED='[^']*';/, "").replace(/(id="deskcol") data-amb-version="[^"]*"/, "$1"); };

export async function run({ ok }) {
  const T = mkdtempSync(join(tmpdir(), "salt-landing-"));
  const live = join(REPO, "master", "salt_command.html"), liveHash = hash(live), liveLog = join(REPO, "master", "changelog.json"), liveLogHash = hash(liveLog);
  try {
    /* ---- patch ---- */
    const P = join(T, "p");
    put(join(P, "a.txt"), "one\ntwo\nthree\n"); put(join(P, "b.txt"), "x\n");
    put(join(T, "pairs1.json"), J([{ file: "a.txt", find: "two", replace: "TWO" }, { file: "a.txt", find: "TWO\nthree", replace: "TWO\nTHREE" }, { file: "b.txt", find: "x", replace: "y" }]));
    const p1 = node("patch", [join(T, "pairs1.json"), "--repo", P]);
    /* 1 */
    ok(p1.code === 0 && read(join(P, "a.txt")) === "one\nTWO\nTHREE\n" && read(join(P, "b.txt")) === "y\n" && /3 pairs over 2 files, every needle once/.test(p1.out),
      "patch applies its pairs in order over two files and says so: " + J([p1.code, p1.out, p1.err]));

    put(join(P, "c.txt"), "same\nsame\n");
    put(join(T, "pairs2.json"), J([{ file: "b.txt", find: "y", replace: "z" }, { file: "c.txt", find: "same", replace: "other" }]));
    const p2 = node("patch", [join(T, "pairs2.json"), "--repo", P]);
    /* 2 */
    put(join(P, "o.txt"), "aXaXa\n");
    put(join(T, "pairs2o.json"), J([{ file: "b.txt", find: "y", replace: "z" }, { file: "o.txt", find: "aXa", replace: "b" }]));
    const p2o = node("patch", [join(T, "pairs2o.json"), "--repo", P]);
    ok(p2.code === 1 && /c\.txt: found more than once/.test(p2.err) && read(join(P, "b.txt")) === "y\n" && read(join(P, "c.txt")) === "same\nsame\n"
       && p2o.code === 1 && /o\.txt: found more than once/.test(p2o.err) && read(join(P, "o.txt")) === "aXaXa\n" && read(join(P, "b.txt")) === "y\n",
      "patch refuses a needle found twice, its second copy apart or overlapping the first, and writes neither file, the good pair before it included: " + J([p2.code, p2.err.trim(), p2o.code, p2o.err.trim(), read(join(P, "b.txt"))]));

    /* 12: one file named two ways is one file; a file outside the repository is refused */
    put(join(T, "pairs12.json"), J([{ file: "a.txt", find: "one", replace: "ONE" }, { file: "./a.txt", find: "ONE\nTWO", replace: "1\n2" }]));
    const p12 = node("patch", [join(T, "pairs12.json"), "--repo", P]);
    const outside = [J([{ file: "../outside.txt", find: "x", replace: "y" }]), J([{ file: join(P, "b.txt"), find: "y", replace: "z" }])].map((s, i) => {
      put(join(T, "pairs12-" + i + ".json"), s); return node("patch", [join(T, "pairs12-" + i + ".json"), "--repo", P]); });
    ok(p12.code === 0 && read(join(P, "a.txt")) === "1\n2\nTHREE\n" && /2 pairs over 1 files/.test(p12.out)
       && outside.every((r) => r.code === 1 && /inside the repository/.test(r.err)) && read(join(P, "b.txt")) === "y\n",
      "patch reads one file named two ways as one, and refuses a file outside the repository or named absolutely: " + J([p12.code, p12.out.trim(), p12.err.trim(), outside.map((r) => [r.code, r.err.trim()])]));

    const G = join(T, "g");
    mkdirSync(G); git(G, "init", "-q", "-b", "master");
    put(join(G, "a.txt"), "one\ntwo\n"); git(G, "add", "a.txt"); git(G, "commit", "-q", "-m", "base");
    put(join(G, "a.txt"), "one\nTWO\n");
    put(join(T, "pairs3.json"), J([{ file: "a.txt", find: "two", replace: "2" }]));
    const p3 = node("patch", [join(T, "pairs3.json"), "--ref", "HEAD", "--repo", G]);
    /* 3 */
    ok(p3.code === 0 && /every needle once on HEAD, nothing written/.test(p3.out) && read(join(G, "a.txt")) === "one\nTWO\n",
      "patch --ref proves the pairs on the ref's files and writes nothing: " + J([p3.code, p3.out, p3.err]));

    /* --make: a block that repeats, a change inside its second copy, a last line with no newline, an added file */
    const block = "same1\nsame2\nsame3\nTARGET\nsame4\nsame5\nsame6\n";
    const M = join(T, "m");
    mkdirSync(M); git(M, "init", "-q", "-b", "master");
    const baseFiles = { "r.txt": "x\n" + block + "y\n" + block + "z\n", "e.txt": "p\nq", "keep.txt": "k\n" };
    for (const [f, s] of Object.entries(baseFiles)) put(join(M, f), s);
    git(M, "add", "-A"); git(M, "commit", "-q", "-m", "base");
    const base = git(M, "rev-parse", "HEAD");
    put(join(M, "r.txt"), "x\n" + block + "y\n" + block.replace("TARGET", "CHANGED") + "z\n"); put(join(M, "e.txt"), "p\nQ"); put(join(M, "d.txt"), "new\n");
    git(M, "add", "d.txt");
    const p4 = node("patch", ["--make", base, "--repo", M]);
    let made = []; try { made = JSON.parse(p4.out); } catch (e) { /* the check below says so */ }
    const R = join(T, "rebuilt");
    for (const [f, s] of Object.entries(baseFiles)) put(join(R, f), s);
    put(join(T, "pairs4.json"), J(made));
    const p4b = made.length ? node("patch", [join(T, "pairs4.json"), "--repo", R]) : { code: -1, out: "", err: "" };
    /* 4 */
    ok(p4.code === 0 && p4b.code === 0 && made.length === 2 && J(made.map((p) => p.file)) === J(["e.txt", "r.txt"]) && made[1].find.split("\n").length > block.split("\n").length + 1
      && read(join(R, "r.txt")) === read(join(M, "r.txt")) && read(join(R, "e.txt")) === "p\nQ" && /take whole: A d\.txt/.test(p4.err),
      "patch --make widens the context until each needle is once, its pairs rebuild the working files exactly, and an added file is named to be taken whole: " + J([p4.code, p4.err.trim(), made.map((p) => [p.file, p.find.split("\n").length]), p4b.code, p4b.err]));

    /* ---- bump, on a copy of the master, its origin a temporary repository at three versions ahead ---- */
    const src = read(process.env.SALT_MASTER || live), L = +(/const evolution=\[\{"v":"v(\d+)"/.exec(src) || [])[1];
    const B = join(T, "b"), BM = join(B, "master", "salt_command.html"), BL = join(B, "master", "changelog.json");
    put(BM, src); copyFileSync(join(REPO, "master", "changelog.json"), BL);
    const O = join(T, "o");
    mkdirSync(O); git(O, "init", "-q", "-b", "master");
    put(join(O, "master", "salt_command.html"), src.replace('const evolution=[{"v":"v' + L + '"', 'const evolution=[{"v":"v' + (L + 3) + '"'));
    const SAYS = (v) => 'export const APP_VERSION = "' + v + '";\n', VF = ["stmt/version.js", "src/ob/version.js"].map((f) => join(O, f));
    for (const f of VF) put(f, SAYS("v4.7.9"));
    git(O, "add", "-A"); git(O, "commit", "-q", "-m", "origin took three numbers");
    for (const f of VF) put(f, SAYS("v4.6.2"));   /* this checkout's, behind origin's */ git(O, "update-ref", "refs/remotes/origin/master", "HEAD");
    const notes = { t: "THE LANDING TOOLS ARE TRACKED", n: ["<b>LANDING.</b> one command."], kind: "minor" };
    put(join(T, "notes.json"), J(notes));
    const logBefore = JSON.parse(read(BL));
    const t0 = Date.now();
    const b1 = node("bump", [join(T, "notes.json"), "--repo", O], { SALT_MASTER: BM });
    const after = read(BM), ev = (() => { try { return evolutionOf(after); } catch (e) { return null; } })(), log = JSON.parse(read(BL));
    const kl = new Date(t0 + 8 * 3600e3), day = String(kl.getUTCDate()).padStart(2, "0") + " " + MON[kl.getUTCMonth()] + " " + kl.getUTCFullYear();
    const st = stampOf(after) || "", sm = /^(\d{2}) ([A-Z][a-z]{2}) (\d{4}), (\d{2}):(\d{2}) KL$/.exec(st);
    const stampMs = sm ? Date.UTC(+sm[3], MON.indexOf(sm[2]), +sm[1], +sm[4] - 8, +sm[5]) : NaN;
    /* 5 */
    ok(L > 0 && b1.code === 0 && b1.out.startsWith("v" + (L + 4) + " ") && J(ev) === J([{ v: "v" + (L + 4), app: "v4.8.0", d: day, t: notes.t, n: notes.n }])
      && Math.abs(stampMs - t0) < 3 * 60e3 && J(log[0]) === J(ev[0]) && log.length === logBefore.length + 1 && rest(after) === rest(src),
      "bump takes origin's number plus one (v" + (L + 4) + "), not this master's: the one entry, the stamp in Kuala Lumpur time and the changelog, the rest of the master byte for byte: " + J([b1.code, b1.out.trim(), b1.err.trim(), ev && ev[0] && ev[0].v, st, log[0] && log[0].v]));

    /* 18 */
    const three = ["major", "minor", "fix"].map((k) => raise("v4.7.9", k));
    ok(J(three) === J(["v5.0.0", "v4.8.0", "v4.7.10"]) && J(VF.map(read)) === J([SAYS("v4.8.0"), SAYS("v4.8.0")]) && onScreen(after) === "v4.8.0" && /v4\.8\.0 on every screen/.test(b1.out),
      "bump raises the version every screen shows off origin's (v4.7.9 and a minor is v4.8.0; a major v5.0.0, a fix v4.7.10), on the site, its carried copy and the Desk's screen: " + J([three, VF.map(read), onScreen(after), b1.out.trim()]));
    const h1 = hash(BM), hl1 = hash(BL);
    put(join(T, "notes2.json"), J({ t: "A SECOND TRY", n: ["again"], kind: "fix" }));
    const b2 = node("bump", [join(T, "notes2.json"), "--repo", O], { SALT_MASTER: BM });
    /* 6 */
    ok(b2.code === 1 && /already in/.test(b2.err) && hash(BM) === h1 && hash(BL) === hl1,
      "bump refuses a second run under a number the changelog already holds, writing nothing: " + J([b2.code, b2.err.trim()]));

    put(join(T, "notes3.json"), J({ t: "A TITLE \u2014 WITH A DASH", n: ["x"], kind: "fix" }));
    put(BM, src); copyFileSync(join(REPO, "master", "changelog.json"), BL);
    const h0 = hash(BM);
    const b3 = node("bump", [join(T, "notes3.json"), "--repo", O], { SALT_MASTER: BM });
    /* 7 */
    ok(b3.code === 1 && /em dash/.test(b3.err) && hash(BM) === h0,
      "bump refuses notes carrying an em dash, writing nothing: " + J([b3.code, b3.err.trim()]));

    /* 19 */
    put(join(T, "notes19.json"), J({ t: "NO KIND", n: ["x"] })); const says19 = J(VF.map(read));
    const b19 = node("bump", [join(T, "notes19.json"), "--repo", O], { SALT_MASTER: BM });
    ok(b19.code === 1 && /need a kind, major, minor, fix/.test(b19.err) && hash(BM) === h0 && J(VF.map(read)) === says19,
      "bump refuses notes with no kind, writing nothing: " + J([b19.code, b19.err.trim()]));

    /* 13: a fixed clock, the 5th of a month in Kuala Lumpur, so the day's nought is proved whatever today is */
    const fixed = Date.UTC(2026, 2, 4, 20, 30);   /* 04:30 on 05 Mar 2026 in Kuala Lumpur */
    const b13 = sh(process.execPath, ["--input-type=module", "-e", "import { bump } from " + J(pathToFileURL(TOOL("bump")).href) + "; console.log(JSON.stringify(bump({ notes: "
      + J(notes) + ", repo: " + J(O) + ", master: " + J(BM) + ", now: " + fixed + " })));"]);
    const e13 = (() => { try { return evolutionOf(read(BM))[0]; } catch (e) { return null; } })();
    ok(b13.code === 0 && !!e13 && e13.d === "05 Mar 2026" && stampOf(read(BM)) === "05 Mar 2026, 04:30 KL" && JSON.parse(read(BL))[0].d === "05 Mar 2026",
      "bump dates its entry DD Mon YYYY, the 5th written 05, as its stamp is: " + J([b13.code, b13.err.trim().slice(0, 200), e13 && e13.d, stampOf(read(BM))]));

    /* ---- land, in a clone of a bare origin the fold has moved on, with --no-build (nothing here is a desk) ---- */
    const OB = join(T, "origin.git"), S = join(T, "seed"), W = join(T, "w");
    const mini = (v, t) => "<script>\nconst evolution=[" + J({ v, d: "1 Dec 2026", t, n: [t.toLowerCase()] }) + "];\nconst LAST_UPDATED='01 Dec 2026, 10:00 KL';\n</script>\n<main class=\"amb-screen amb-screen--docked\" id=\"deskcol\" data-amb-version=\"v2.0.0\"></main>\n";
    mkdirSync(OB); git(OB, "init", "-q", "--bare", "-b", "master");
    mkdirSync(S); git(S, "init", "-q", "-b", "master");
    put(join(S, "master", "salt_command.html"), mini("v100", "BASE"));
    put(join(S, "master", "changelog.json"), J([{ v: "v100", d: "1 Dec 2026", t: "BASE", n: ["base"] }], null, 1) + "\n");
    put(join(S, "stmt", "version.js"), SAYS("v2.0.0")); put(join(S, "src", "a.js"), "alpha\nbeta\n"); put(join(S, "src", "b.js"), "bee\n");
    git(S, "add", "-A"); git(S, "commit", "-q", "-m", "v100: base"); git(S, "push", "-q", OB, "HEAD:refs/heads/master");
    git(T, "clone", "-q", OB, W);
    put(join(S, "master", "salt_command.html"), mini("v101", "THE FOLD"));
    put(join(S, "master", "changelog.json"), J([{ v: "v101", d: "1 Dec 2026", t: "THE FOLD", n: ["the fold"] }, { v: "v100", d: "1 Dec 2026", t: "BASE", n: ["base"] }], null, 1) + "\n");
    git(S, "commit", "-q", "-am", "v101: the fold"); git(S, "push", "-q", OB, "HEAD:refs/heads/master");
    const osha = git(OB, "rev-parse", "master"), head0 = git(W, "rev-parse", "HEAD"), refs0 = git(OB, "for-each-ref");
    put(join(T, "lnotes.json"), J({ t: "LANDED", n: ["<b>LANDED.</b> a step."], kind: "fix", s: "A step lands on the fold", body: "Co-Authored-By: test <test@example.invalid>" }));
    put(join(T, "lpairs.json"), J([{ file: "src/a.js", find: "beta", replace: "gamma" }]));
    const landArgs = [join(T, "lnotes.json"), "--pairs", join(T, "lpairs.json"), "--no-build", "--repo", W];
    const untouched = () => git(W, "rev-parse", "HEAD") === head0 && read(join(W, "src", "a.js")) === "alpha\nbeta\n" && evolutionOf(read(join(W, "master", "salt_command.html")))[0].v === "v100";

    /* 14: a checkout holding tools/build.mjs is a desk, and every landing moves its master */
    put(join(W, "tools", "build.mjs"), "// a desk\n");
    const l14 = node("land", landArgs);
    rmSync(join(W, "tools"), { recursive: true, force: true });
    ok(l14.code === 1 && /--no-build on a desk checkout/.test(l14.err) && untouched() && git(W, "status", "--porcelain") === "",
      "land refuses --no-build on a checkout holding tools/build.mjs, before writing anything: " + J([l14.code, l14.err.trim()]));

    const l1 = node("land", landArgs);
    /* 8 */
    ok(l1.code === 1 && /STOP.*origin moved/.test(l1.err) && /take whole only the step's files origin did not touch/.test(l1.err) && /test\/verify\.mjs among them, as --pairs/.test(l1.err)
       && untouched() && git(W, "status", "--porcelain") === "",
      "land STOPS when origin moved under HEAD, touching nothing, and says to take whole only what origin did not touch and carry the rest as pairs: " + J([l1.code, l1.err.trim(), git(W, "status", "--porcelain")]));

    git(W, "checkout", "-q", "-B", "master", "origin/master");   /* the landing's own step, and level again should a run above have committed */
    /* 15: a file neither tracked nor ignored, such as a peer's handoff */
    put(join(W, "master", "_to_fold.json"), "[]\n");
    const l15 = node("land", landArgs);
    const at15 = [git(W, "rev-parse", "HEAD") === osha, read(join(W, "src", "a.js")), evolutionOf(read(join(W, "master", "salt_command.html")))[0].v];
    rmSync(join(W, "master", "_to_fold.json"), { force: true });
    git(W, "reset", "-q", "--hard", "origin/master");
    ok(l15.code === 1 && /neither tracked nor ignored: master\/_to_fold\.json/.test(l15.err) && J(at15) === J([true, "alpha\nbeta\n", "v101"]),
      "land STOPS on a file neither tracked nor ignored, before writing anything: " + J([l15.code, l15.err.trim(), at15]));
    put(join(W, "src", "b.js"), "a peer's edit\n");
    const l2 = node("land", landArgs);
    /* 9 */
    ok(l2.code === 1 && /not staged: src\/b\.js/.test(l2.err) && evolutionOf(read(join(W, "master", "salt_command.html")))[0].v === "v101" && read(join(W, "src", "a.js")) === "alpha\nbeta\n",
      "land STOPS on a tracked file changed but not staged, before any pair or the version: " + J([l2.code, l2.err.trim(), evolutionOf(read(join(W, "master", "salt_command.html")))[0].v, read(join(W, "src", "a.js"))]));
    git(W, "checkout", "--", "src/b.js");

    /* 16: notes with no title, or an em dash in the commit's body, are refused before a pair is written */
    const level = () => [git(W, "rev-parse", "HEAD") === osha, read(join(W, "src", "a.js")), evolutionOf(read(join(W, "master", "salt_command.html")))[0].v, git(W, "status", "--porcelain")];
    put(join(T, "lnotes-t.json"), J({ t: "", n: ["<b>LANDED.</b> a step."], kind: "fix", s: "A step lands on the fold", body: "Co-Authored-By: test <test@example.invalid>" }));
    put(join(T, "lnotes-dash.json"), J({ t: "LANDED", n: ["<b>LANDED.</b> a step."], kind: "fix", s: "A step lands on the fold", body: "A body \u2014 with a dash" }));
    const l16t = node("land", [join(T, "lnotes-t.json"), ...landArgs.slice(1)]), at16t = level();
    git(W, "reset", "-q", "--hard", "origin/master");
    const l16d = node("land", [join(T, "lnotes-dash.json"), ...landArgs.slice(1)]), at16d = level();
    git(W, "reset", "-q", "--hard", "origin/master");
    const clean = J([true, "alpha\nbeta\n", "v101", ""]);
    ok(l16t.code === 1 && /title t/.test(l16t.err) && J(at16t) === clean && l16d.code === 1 && /em dash/.test(l16d.err) && J(at16d) === clean,
      "land refuses notes with no title, or an em dash in the commit's body, before writing anything: " + J([l16t.code, l16t.err.trim(), at16t, l16d.code, l16d.err.trim(), at16d]));

    const l3 = node("land", landArgs);
    const sha = git(W, "rev-parse", "HEAD"), subj = git(W, "log", "-1", "--format=%s");
    const wev = evolutionOf(read(join(W, "master", "salt_command.html")))[0], wlog = JSON.parse(read(join(W, "master", "changelog.json")));
    /* 10 */
    ok(l3.code === 0 && subj === "v102: A step lands on the fold" && git(W, "rev-parse", "HEAD~1") === osha && git(W, "status", "--porcelain") === ""
      && read(join(W, "src", "a.js")) === "alpha\ngamma\n" && wev.v === "v102" && wev.t === "LANDED" && wlog[0].v === "v102" && wlog.length === 3
      && J(git(W, "show", "--name-only", "--format=", "HEAD").split("\n").sort()) === J(["master/changelog.json", "master/salt_command.html", "src/a.js", "stmt/version.js"]),
      "land patches, bumps off origin's number and commits the files it wrote as vNNN: <subject>, the tree clean after: " + J([l3.code, subj, l3.err.trim(), git(W, "status", "--porcelain"), wev.v, wlog.length, read(join(W, "src", "a.js")), git(W, "show", "--name-only", "--format=", "HEAD")]));
    /* 11 */
    ok(l3.code === 0 && git(OB, "for-each-ref") === refs0 && git(OB, "rev-parse", "master") === osha && l3.out.includes("-eq '" + osha + "') { git -C \"" + W + "\" push origin " + sha + ":master }") && /Not pushed/.test(l3.out),
      "land never pushes: no ref of origin moves, and the push is printed guarded on its master with the landed sha: " + J([git(OB, "for-each-ref") === refs0, l3.out.split("\n").slice(-2)]));

    /* 20: a desk whose tools are stand-ins, with the switch's one word moved and staged and nothing else */
    const D = join(T, "d"), WRITES = (f) => "import { writeFileSync } from 'node:fs'; writeFileSync(new URL('../" + f + "', import.meta.url), 'written by the run\\n');\n";
    git(T, "clone", "-q", OB, D);
    for (const n of ["booksync", "geosync", "designsync", "ledger", "gate"]) put(join(D, "tools", n + ".mjs"), "\n");
    put(join(D, "tools", "engine.mjs"), WRITES("public/_headers")); put(join(D, "tools", "build.mjs"), WRITES("public/desk.html"));
    for (const f of ["public/_headers", "public/desk.html", "wrangler.jsonc", "src/c.js"]) put(join(D, f), "as it was\n");
    git(D, "add", "-A"); git(D, "commit", "-q", "-m", "a desk");
    const desk = git(D, "rev-parse", "HEAD"), moved = () => { git(D, "reset", "-q", "--hard", desk); put(join(D, "wrangler.jsonc"), "the one word moved\n"); git(D, "add", "wrangler.jsonc"); return node("land", [join(T, "lnotes.json"), "--repo", D]); };
    const l20 = moved(), took = git(D, "show", "--name-only", "--format=", "HEAD").split("\n").sort();
    put(join(D, "tools", "gate.mjs"), WRITES("src/c.js")); git(D, "add", "tools/gate.mjs"); git(D, "commit", "-q", "-m", "a gate that writes");
    const l20s = (() => { const at = git(D, "rev-parse", "HEAD"); put(join(D, "wrangler.jsonc"), "moved again\n"); git(D, "add", "wrangler.jsonc"); const r = node("land", [join(T, "lnotes.json"), "--repo", D]); return { ...r, stood: git(D, "rev-parse", "HEAD") === at }; })();
    ok(l20.code === 0 && J(took) === J(["master/changelog.json", "master/salt_command.html", "public/_headers", "public/desk.html", "stmt/version.js", "wrangler.jsonc"])
      && l20s.code === 1 && /did not write changed under it: src\/c\.js\. A peer/.test(l20s.err) && l20s.stood,
      "land takes the policy the engine's sync writes as its own work where the switch has moved, and STOPS on a file nobody named: " + J([l20.code, l20.err.trim().slice(0, 300), took, l20s.code, l20s.err.trim().slice(0, 300), l20s.stood]));

    /* 17 */
    const mine = new Set(["public/desk.html"]), changed = ["public/fonts/a.woff2", "src/x.js", "public/desk.html"];
    /* designsync no longer copies faces into public/fonts/, so the build owns no folder */
    ok(J(strays(changed, mine, true)) === J(["public/fonts/a.woff2", "src/x.js"]) && J(strays(changed, mine, false)) === J(["public/fonts/a.woff2", "src/x.js"]),
      "a file in public/fonts/ is a stray, build or no build, since no build writes a folder: " + J([strays(changed, mine, true), strays(changed, mine, false)]));
  } finally {
    rmSync(T, { recursive: true, force: true });
    if (hash(live) !== liveHash || hash(liveLog) !== liveLogHash) throw new Error("landing-tools: the checkout's master or changelog changed under the test");
  }
}
