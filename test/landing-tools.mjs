/* test/landing-tools.mjs: THE LANDING TOOLS, tools/patch.mjs, tools/bump.mjs AND tools/land.mjs (01 Dec 2026, build speed fix 7).
 * Each tool runs as a child over temporary folders and git repositories; the checkout's own git, master and changelog are
 * never written (the bump runs on a SALT_MASTER copy, its "origin" a temporary repository). Each check is red under its own
 * mutation (test/landing-tools.mutations.json):
 *   1  patch applies pairs in order over two files and says so
 *   2  patch refuses a needle found twice, and writes neither file
 *   3  patch --ref proves the pairs on the ref's files and writes nothing
 *   4  patch --make widens the context until each needle is once, and its pairs rebuild the working files exactly; an added
 *      file is named to be taken whole
 *   5  bump takes origin's number plus one, not this master's: the entry, the stamp and the changelog, the rest byte for byte
 *   6  bump refuses a second run under a number the changelog already holds, writing nothing
 *   7  bump refuses notes carrying an em dash, writing nothing
 *   8  land STOPS when origin moved under HEAD, touching nothing
 *   9  land STOPS on a tracked file changed but not staged, before the version
 *  10  land patches, bumps off origin and commits "vNNN: <subject>", the tree clean after
 *  11  land never pushes: origin stays where it was, and the guarded push is printed with the landed sha
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, copyFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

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
const rest = (s) => { const a = s.indexOf("const evolution="), b = s.indexOf("}];", a); return (s.slice(0, a) + s.slice(b + 3)).replace(/const LAST_UPDATED='[^']*';/, ""); };

export async function run({ ok }) {
  const T = mkdtempSync(join(tmpdir(), "salt-landing-"));
  const live = join(REPO, "master", "salt_command.html"), liveHash = hash(live);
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
    ok(p2.code === 1 && /c\.txt: found 2 times/.test(p2.err) && read(join(P, "b.txt")) === "y\n" && read(join(P, "c.txt")) === "same\nsame\n",
      "patch refuses a needle found twice and writes neither file, the good pair before it included: " + J([p2.code, p2.err.trim(), read(join(P, "b.txt"))]));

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
    git(O, "add", "-A"); git(O, "commit", "-q", "-m", "origin took three numbers"); git(O, "update-ref", "refs/remotes/origin/master", "HEAD");
    const notes = { t: "THE LANDING TOOLS ARE TRACKED", n: ["<b>LANDING.</b> one command."] };
    put(join(T, "notes.json"), J(notes));
    const logBefore = JSON.parse(read(BL));
    const t0 = Date.now();
    const b1 = node("bump", [join(T, "notes.json"), "--repo", O], { SALT_MASTER: BM });
    const after = read(BM), ev = (() => { try { return evolutionOf(after); } catch (e) { return null; } })(), log = JSON.parse(read(BL));
    const kl = new Date(t0 + 8 * 3600e3), day = kl.getUTCDate() + " " + MON[kl.getUTCMonth()] + " " + kl.getUTCFullYear();
    const st = stampOf(after) || "", sm = /^(\d{2}) ([A-Z][a-z]{2}) (\d{4}), (\d{2}):(\d{2}) KL$/.exec(st);
    const stampMs = sm ? Date.UTC(+sm[3], MON.indexOf(sm[2]), +sm[1], +sm[4] - 8, +sm[5]) : NaN;
    /* 5 */
    ok(L > 0 && b1.code === 0 && b1.out.startsWith("v" + (L + 4) + " ") && J(ev) === J([{ v: "v" + (L + 4), d: day, t: notes.t, n: notes.n }])
      && Math.abs(stampMs - t0) < 3 * 60e3 && J(log[0]) === J(ev[0]) && log.length === logBefore.length + 1 && rest(after) === rest(src),
      "bump takes origin's number plus one (v" + (L + 4) + "), not this master's: the one entry, the stamp in Kuala Lumpur time and the changelog, the rest of the master byte for byte: " + J([b1.code, b1.out.trim(), b1.err.trim(), ev && ev[0] && ev[0].v, st, log[0] && log[0].v]));

    const h1 = hash(BM), hl1 = hash(BL);
    put(join(T, "notes2.json"), J({ t: "A SECOND TRY", n: ["again"] }));
    const b2 = node("bump", [join(T, "notes2.json"), "--repo", O], { SALT_MASTER: BM });
    /* 6 */
    ok(b2.code === 1 && /already in/.test(b2.err) && hash(BM) === h1 && hash(BL) === hl1,
      "bump refuses a second run under a number the changelog already holds, writing nothing: " + J([b2.code, b2.err.trim()]));

    put(join(T, "notes3.json"), J({ t: "A TITLE \u2014 WITH A DASH", n: ["x"] }));
    put(BM, src); copyFileSync(join(REPO, "master", "changelog.json"), BL);
    const h0 = hash(BM);
    const b3 = node("bump", [join(T, "notes3.json"), "--repo", O], { SALT_MASTER: BM });
    /* 7 */
    ok(b3.code === 1 && /em dash/.test(b3.err) && hash(BM) === h0,
      "bump refuses notes carrying an em dash, writing nothing: " + J([b3.code, b3.err.trim()]));

    /* ---- land, in a clone of a bare origin the fold has moved on, with --no-build (nothing here is a desk) ---- */
    const OB = join(T, "origin.git"), S = join(T, "seed"), W = join(T, "w");
    const mini = (v, t) => "<script>\nconst evolution=[" + J({ v, d: "1 Dec 2026", t, n: [t.toLowerCase()] }) + "];\nconst LAST_UPDATED='01 Dec 2026, 10:00 KL';\n</script>\n";
    mkdirSync(OB); git(OB, "init", "-q", "--bare", "-b", "master");
    mkdirSync(S); git(S, "init", "-q", "-b", "master");
    put(join(S, "master", "salt_command.html"), mini("v100", "BASE"));
    put(join(S, "master", "changelog.json"), J([{ v: "v100", d: "1 Dec 2026", t: "BASE", n: ["base"] }], null, 1) + "\n");
    put(join(S, "src", "a.js"), "alpha\nbeta\n"); put(join(S, "src", "b.js"), "bee\n");
    git(S, "add", "-A"); git(S, "commit", "-q", "-m", "v100: base"); git(S, "push", "-q", OB, "HEAD:refs/heads/master");
    git(T, "clone", "-q", OB, W);
    put(join(S, "master", "salt_command.html"), mini("v101", "THE FOLD"));
    put(join(S, "master", "changelog.json"), J([{ v: "v101", d: "1 Dec 2026", t: "THE FOLD", n: ["the fold"] }, { v: "v100", d: "1 Dec 2026", t: "BASE", n: ["base"] }], null, 1) + "\n");
    git(S, "commit", "-q", "-am", "v101: the fold"); git(S, "push", "-q", OB, "HEAD:refs/heads/master");
    const osha = git(OB, "rev-parse", "master"), head0 = git(W, "rev-parse", "HEAD");
    put(join(T, "lnotes.json"), J({ t: "LANDED", n: ["<b>LANDED.</b> a step."], s: "A step lands on the fold", body: "Co-Authored-By: test <test@example.invalid>" }));
    put(join(T, "lpairs.json"), J([{ file: "src/a.js", find: "beta", replace: "gamma" }]));
    const landArgs = [join(T, "lnotes.json"), "--pairs", join(T, "lpairs.json"), "--no-build", "--repo", W];

    const l1 = node("land", landArgs);
    /* 8 */
    ok(l1.code === 1 && /STOP.*origin moved/.test(l1.err) && git(W, "rev-parse", "HEAD") === head0 && read(join(W, "src", "a.js")) === "alpha\nbeta\n" && git(W, "status", "--porcelain") === "",
      "land STOPS when origin moved under HEAD, touching nothing: " + J([l1.code, l1.err.trim(), git(W, "status", "--porcelain")]));

    git(W, "checkout", "-q", "-B", "master", "origin/master");   /* the landing's own step, and level again should a run above have committed */
    put(join(W, "src", "b.js"), "a peer's edit\n");
    const l2 = node("land", landArgs);
    /* 9 */
    ok(l2.code === 1 && /not staged: src\/b\.js/.test(l2.err) && evolutionOf(read(join(W, "master", "salt_command.html")))[0].v === "v101" && read(join(W, "src", "a.js")) === "alpha\nbeta\n",
      "land STOPS on a tracked file changed but not staged, before any pair or the version: " + J([l2.code, l2.err.trim(), evolutionOf(read(join(W, "master", "salt_command.html")))[0].v, read(join(W, "src", "a.js"))]));
    git(W, "checkout", "--", "src/b.js");

    const l3 = node("land", landArgs);
    const sha = git(W, "rev-parse", "HEAD"), subj = git(W, "log", "-1", "--format=%s");
    const wev = evolutionOf(read(join(W, "master", "salt_command.html")))[0], wlog = JSON.parse(read(join(W, "master", "changelog.json")));
    /* 10 */
    ok(l3.code === 0 && subj === "v102: A step lands on the fold" && git(W, "rev-parse", "HEAD~1") === osha && git(W, "status", "--porcelain") === ""
      && read(join(W, "src", "a.js")) === "alpha\ngamma\n" && wev.v === "v102" && wev.t === "LANDED" && wlog[0].v === "v102" && wlog.length === 3
      && J(git(W, "show", "--name-only", "--format=", "HEAD").split("\n").sort()) === J(["master/changelog.json", "master/salt_command.html", "src/a.js"]),
      "land patches, bumps off origin's number and commits the files it wrote as vNNN: <subject>, the tree clean after: " + J([l3.code, subj, l3.err.trim(), git(W, "status", "--porcelain"), wev.v, wlog.length, read(join(W, "src", "a.js")), git(W, "show", "--name-only", "--format=", "HEAD")]));
    /* 11 */
    ok(l3.code === 0 && git(OB, "rev-parse", "master") === osha && l3.out.includes("-eq '" + osha + "') { git -C \"" + W + "\" push origin " + sha + ":master }") && /Not pushed/.test(l3.out),
      "land never pushes: origin stays at the fold's commit, and the push is printed guarded on it with the landed sha: " + J([git(OB, "rev-parse", "master") === osha, l3.out.split("\n").slice(-2)]));
  } finally {
    rmSync(T, { recursive: true, force: true });
    if (hash(live) !== liveHash) throw new Error("landing-tools: the checkout's master changed under the test");
  }
}
