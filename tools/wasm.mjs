#!/usr/bin/env node
/* tools/wasm.mjs: THE COMPILED ENGINE AND ITS LOCK (docs/plan-engine-rust.html).
 *
 * engine-rs/pkg holds two builds of the one crate, committed as the built Desk is: salt_engine.wasm, the whole engine for the Workers and Node,
 * and salt_page.wasm, the three modules the Desk's page asks (tools/engine-page.mjs). Beside them tools/wasm.lock.json: the compiler, a hash of
 * the crate's sources and a hash of each binary. The binaries of record are CI's, built on Linux with the compiler engine-rs/rust-toolchain.toml
 * fixes; a laptop build is for tests only (a Windows build can differ by bytes).
 *
 *   node tools/wasm.mjs --check        the sources and the binaries are the lock's; NEEDS NO RUST, so the gate runs it
 *   node tools/wasm.mjs --build        write the crate's tables and words again (tools/rulesync.mjs, tools/words.mjs), build it both ways, copy the
 *                                      binaries into pkg/, write the lock (a cloud or CI Linux build)
 *   node tools/wasm.mjs --reproduce    CI: build again and fail unless the bytes are the committed binaries' (the round trip of D6)
 *   node tools/wasm.mjs --tests        CI: the crate's own tests, on each build of TESTS below, and every export asked of the engine built loud
 *   node tools/wasm.mjs --tests --breaks [list]   the same under each break of test/engine-crate.mutations.json, or of another list, each on its own:
 *                                      every one must turn one red
 *
 * A CHANGE TO A RULE: the Rust in engine-rs/src/port, or a figure in engine/rules.mjs; this tool's --build; node tools/engine.mjs --sync, which puts the
 * page's build in the master; npm run build. */
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, mkdtempSync, copyFileSync, cpSync, rmSync, statSync, utimesSync } from "node:fs";
import { resolve, dirname, relative, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { sync as rules } from "./rulesync.mjs";
import { sync as words } from "./words.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const CRATE = resolve(REPO, "engine-rs");
export const BINARY = resolve(CRATE, "pkg", "salt_engine.wasm");
export const LOCK = resolve(REPO, "tools", "wasm.lock.json");
const TARGET = "wasm32-unknown-unknown";
/** The crate's two builds: the binary's name in pkg/, its folder in target/, and what cargo is told. Neither reads the other's output. */
export const BUILDS = { engine: ["salt_engine.wasm", "release", ["--release"]], page: ["salt_page.wasm", "page", ["--profile", "page", "--features", "page"]] };
const FEATURES = { engine: [], page: ["--features", "page"] };
/** THE CRATE'S OWN TESTS, which say of its memory what no caller sees until a figure is wrong: on the build as it ships, and with whatever is given back
 * written over at once and a region tidied however little it holds (`loud`). The page's build is the same code, answering for fewer modules. */
export const TESTS = [[], ["loud"]];
/* Those tests are of the runtime and of three laws. A module may still give back what its answer stands in, or keep in a variable of its own what a region it closed had made:
 * loud, that is a wrong answer at once and not one day, so each export is asked of that build and of the engine that ships (tools/engine-fuzz.mjs --loud) */
export const ASKED = ["asked"];
/* the build a break is run on: the loud one, or as it ships where the break is of how much is worth it (`ships` in its entry), or the loud one asked (`asked`) */
export const testsOf = (m) => (m.asked ? [ASKED] : TESTS.filter((t) => t.includes("loud") === !m.ships));
/* what a run of cargo test says: green, red (a test failed, the run fell over or never ended), or nothing, where the crate did not compile */
export const testSaid = (code, out) => (/^test result: ok\. [1-9]/m.test(out) && code === 0 ? "green" : /could not compile|^error: (?!test failed|process didn)/m.test(out) ? "nothing" : /^running [1-9]/m.test(out) ? "red" : "nothing");
/* and what a run of the asking says: red is a call answered otherwise, or an engine that never came back */
export const askedSaid = (code, out) => (code === 0 && /^[1-9]\d* calls /m.test(out) ? "green" : /^DIFF |^it never ended/m.test(out) ? "red" : "nothing");
/* a binary's hash and size as the lock names them */
const KEYS = { engine: ["binary", "bytes"], page: ["page", "pageBytes"] };
const pkg = (root, which) => join(root, "engine-rs", "pkg", BUILDS[which][0]);

/* the crate's sources: every file under engine-rs but target/ and pkg/, in path order, line ends made LF so a Windows checkout hashes the same as CI's */
export function sourceFiles(root = CRATE) {
  /* git's list where there is one: tracked files and new ones not ignored, so build output and an ignored editor file never count */
  const git = spawnSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z", "."], { cwd: root, encoding: "utf8" });
  if (git.status === 0 && git.stdout) {
    return [...new Set(git.stdout.split("\0").filter(Boolean).map((r) => r.split("\\").join("/")))]
      .filter((r) => !r.startsWith("pkg/") && existsSync(join(root, r))).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  }
  const out = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
      const p = join(d, e.name);
      const r = relative(root, p).split("\\").join("/");
      if (r === "target" || r === "pkg") continue;
      if (e.isDirectory()) walk(p); else out.push(r);
    }
  };
  walk(root);
  return out;
}
export function sourcesHash(root = CRATE) {
  const h = createHash("sha256");
  for (const r of sourceFiles(root)) h.update(r + "\0" + readFileSync(join(root, r), "utf8").replace(/\r\n/g, "\n") + "\0");
  return h.digest("hex");
}
export const binaryHash = (file = BINARY) => createHash("sha256").update(readFileSync(file)).digest("hex");
export const toolchain = (root = CRATE) => /channel\s*=\s*"([^"]+)"/.exec(readFileSync(join(root, "rust-toolchain.toml"), "utf8"))[1];

/* what is wrong between the crate, its binaries and the lock: [] when they agree */
export function lockFaults(root = REPO) {
  const crate = join(root, "engine-rs"), lockFile = join(root, "tools", "wasm.lock.json");
  if (!existsSync(lockFile)) return ["tools/wasm.lock.json is missing"];
  const lock = JSON.parse(readFileSync(lockFile, "utf8"));
  const f = [];
  if (lock.toolchain !== toolchain(crate)) f.push(`the lock was built with ${lock.toolchain}, the crate fixes ${toolchain(crate)}`);
  if (lock.sources !== sourcesHash(crate)) f.push("the crate's sources are not the ones its binaries were built from: node tools/wasm.mjs --build, then node tools/engine.mjs --sync, then npm run build");
  for (const which of Object.keys(BUILDS)) {
    const bin = pkg(root, which), name = "engine-rs/pkg/" + BUILDS[which][0];
    if (!existsSync(bin)) f.push(name + " is missing");
    else if (lock[KEYS[which][0]] !== binaryHash(bin)) f.push(name + " is not the binary the lock names");
  }
  return f;
}

function cargo(args, cwd = CRATE) {
  return execFileSync("cargo", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}
/* build into its own target folder, so a lane or a reproduce never reads another build's output */
export function build({ root = REPO, which = "engine", features = [], targetDir } = {}) {
  const crate = join(root, "engine-rs"), [, dir, how] = BUILDS[which];
  const td = targetDir || join(crate, "target"), now = new Date();
  /* cargo goes by a file's time: a source put back with its old time would be answered by the build before it */
  utimesSync(join(crate, "src", "lib.rs"), now, now);
  cargo(["build", ...how, "--locked", "--target", TARGET, "--target-dir", td, ...(features.length ? ["--features", features.join(",")] : [])], crate);
  return join(td, TARGET, dir, "salt_engine.wasm");
}
/** What tools write of the crate's sources, written again where it is not so: the pricing tables, then every key and word the sources name. */
export function settle(root = REPO) { rules(root); words(root); }
/** One of the two builds the quick way (profile quick: a second or two, the same answers), put in pkg/ of a mutation lane (tools/section.mjs), which nothing
 * ships. The compiler's first complaint where it refuses. */
export function quickly(root, which) {
  const crate = join(root, "engine-rs"), td = join(crate, "target");
  return new Promise((done, no) => {
    const p = spawn("cargo", ["build", "--profile", "quick", ...FEATURES[which], "--locked", "--target", TARGET, "--target-dir", td], { cwd: crate, stdio: ["ignore", "ignore", "pipe"] });
    let said = "";
    p.stderr.on("data", (d) => { said += d; });
    p.on("error", no);
    p.on("close", (code) => {
      if (code !== 0) return no(new Error((said.split("\n").find((l) => /^error/.test(l)) || said.trim().split("\n").pop() || "cargo said nothing").trim()));
      copyFileSync(join(td, TARGET, "quick", "salt_engine.wasm"), pkg(root, which));
      done();
    });
  });
}
/** The engine of a crate built loud, the quick way, in that crate's target/: where the binary is. */
export function loudly(crate = CRATE) {
  const td = join(crate, "target");
  cargo(["build", "--profile", "quick", "--features", "loud", "--locked", "--target", TARGET, "--target-dir", td], crate);
  return join(td, TARGET, "quick", "salt_engine.wasm");
}
/* cargo test, or the asking, of a copy of the crate or of the crate itself: { said, out } */
function crateTests(crate, features, limit = features === ASKED ? 300000 : 1200000) {
  const says = features === ASKED ? askedSaid : testSaid;
  return new Promise((done) => {
    const p = features === ASKED ? spawn("node", ["tools/engine-fuzz.mjs", "--loud", crate, "--rounds", "1", "--book", "test/fixtures/book-frozen.json"], { cwd: REPO, stdio: ["ignore", "pipe", "pipe"] })
      : spawn("cargo", ["test", "--locked", "--lib", ...(features.length ? ["--features", features.join(",")] : [])], { cwd: crate, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    for (const s of [p.stdout, p.stderr]) s.on("data", (d) => { out += d; });
    const late = setTimeout(() => { out += "\nit never ended\n"; spawnSync("pkill", ["-P", String(p.pid)]); p.kill(); }, limit);
    p.on("error", (e) => { clearTimeout(late); done({ said: "nothing", out: String(e) }); });
    p.on("close", (code) => { clearTimeout(late); done({ said: says(code, out), out }); });
  });
}
const buildName = (t) => (t.length ? t.join(",") : "as it ships");
async function runTests() {
  let bad = 0;
  /* every test that is written is run: one whose module is named no more would go without a word (one of them is not the loud build's) */
  const written = sourceFiles().filter((f) => f.endsWith(".rs")).reduce((n, f) => n + (readFileSync(join(CRATE, f), "utf8").match(/^\s*#\[test\]/gm) || []).length, 0);
  for (const t of TESTS) { const r = await crateTests(CRATE, t), n = +(/^test result: ok\. (\d+) passed/m.exec(r.out) || [])[1], due = written - (t.includes("loud") ? 1 : 0); if (r.said === "green" && n !== due) r.said = `${n} ran of the ${due} that are written`; if (r.said !== "green") { bad++; console.log(r.out.trim()); } console.log(`the crate's tests, ${buildName(t)}: ${r.said === "green" ? /^test result: ok\. (\d+ passed)/m.exec(r.out)[1] : r.said}`); }
  const r = await crateTests(CRATE, ASKED);
  if (r.said !== "green") { bad++; console.log(r.out.trim().slice(0, 4000)); }
  console.log(`every export of the engine built loud, beside the one that ships: ${r.said === "green" ? /^(\d+) calls/m.exec(r.out)[1] + " calls answered the same" : r.said}`);
  return bad;
}
async function runBreaks(file) {
  /* section.mjs reads BUILDS here, so it is asked for only when this module has run */
  const { mutate, pool } = await import("./section.mjs"), list = JSON.parse(readFileSync(file, "utf8")), tmp = mkdtempSync(join(tmpdir(), "salt-crate-"));
  if (!list.length) throw new Error("no breaks in " + file);
  let bad = 0;
  /* how long a lane may take: five times what it took unmutated, its first build in that, and never under two minutes */
  const may = new Map();
  process.on("exit", () => rmSync(tmp, { recursive: true, force: true }));
  const runs = pool(list.map((m) => async (crate) => {
    const f = join(crate, relative(CRATE, resolve(REPO, m.file))), was = readFileSync(f, "utf8"), said = [];
    writeFileSync(f, mutate(was, m));
    try { for (const t of testsOf(m)) { const r = await crateTests(crate, t, may.get(crate)); said.push([t, r.said, (r.out.split("\n").find((l) => /panicked at|signal: |never ended|^error|^DIFF /.test(l)) || "").trim()]); } } finally { writeFileSync(f, was); }
    return said;
  }), 4, async (n) => {
    const to = join(tmp, "lane" + n), t0 = Date.now();
    cpSync(CRATE, to, { recursive: true, filter: (p) => p !== join(CRATE, "target") && p !== join(CRATE, "pkg") });
    for (const t of list.some((m) => m.asked) ? [...TESTS, ASKED] : TESTS) if ((await crateTests(to, t)).said !== "green") throw new Error(`lane ${n} is not green unmutated, so no break proves anything`);
    may.set(to, Math.max(120000, 5 * (Date.now() - t0)));
    return to;
  });
  for (const [i, m] of list.entries()) {
    const said = await runs[i], red = said.every(([, s]) => s === "red");
    if (!red) bad++;
    console.log(`${red ? "red      " : "UNNOTICED"} ${m.name}: ${said.map(([t, s, why]) => `${buildName(t)} ${s} ${why.replace(/^.*panicked at /, "")}`.trim()).join(" | ").slice(0, 220)}`);
  }
  console.log(bad ? `${bad} of ${list.length} breaks proved nothing` : `each of ${list.length} breaks turned a test red`);
  return bad;
}
function writeLock(root = REPO) {
  const crate = join(root, "engine-rs"), lock = { toolchain: toolchain(crate), target: TARGET, sources: sourcesHash(crate) };
  for (const which of Object.keys(BUILDS)) { const [hash, size] = KEYS[which], bin = pkg(root, which); lock[hash] = binaryHash(bin); lock[size] = statSync(bin).size; }
  writeFileSync(join(root, "tools", "wasm.lock.json"), JSON.stringify(lock, null, 1) + "\n");
  return lock;
}
export function buildAndLock(root = REPO) {
  mkdirSync(join(root, "engine-rs", "pkg"), { recursive: true });
  settle(root);
  const was = sourcesHash(join(root, "engine-rs"));
  for (const which of Object.keys(BUILDS)) copyFileSync(build({ root, which }), pkg(root, which));
  if (sourcesHash(join(root, "engine-rs")) !== was) throw new Error("the crate was written in while it was built: no lock is written, build again");
  return writeLock(root);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, arg] = process.argv.slice(2);
  const fail = (m) => { console.error(m); process.exit(1); };
  if (mode === "--check") {
    const f = lockFaults();
    if (f.length) fail(f.join("\n"));
    const lock = JSON.parse(readFileSync(LOCK, "utf8"));
    console.log(`ok: engine-rs is its lock (${lock.toolchain}, ${lock.bytes} bytes, the page's ${lock.pageBytes})`);
  } else if (mode === "--build") {
    const lock = buildAndLock();
    for (const which of Object.keys(BUILDS)) console.log(`built engine-rs/pkg/${BUILDS[which][0]}: ${lock[KEYS[which][1]]} bytes, ${lock[KEYS[which][0]].slice(0, 12)}`);
  } else if (mode === "--reproduce") {
    const lock = JSON.parse(readFileSync(LOCK, "utf8")), f = lockFaults(), own = mkdtempSync(join(tmpdir(), "salt-engine-reproduce-"));
    process.on("exit", () => rmSync(own, { recursive: true, force: true }));
    for (const which of Object.keys(BUILDS)) {
      const out = build({ which, targetDir: own }), fresh = binaryHash(out), was = String(lock[KEYS[which][0]]);
      if (fresh !== was) f.push(`this build's ${BUILDS[which][0]} is ${fresh.slice(0, 12)}, the lock names ${was.slice(0, 12)}`);
    }
    if (f.length) fail(f.join("\n"));
    console.log(`ok: CI's builds are the committed binaries, byte for byte (${lock.bytes} and ${lock.pageBytes} bytes)`);
  } else if (mode === "--tests" && (arg === undefined || arg === "--breaks")) {
    /* not awaited here: section.mjs, which the breaks ask for, waits for this module to have run */
    runTests().then((bad) => (bad ? fail("the crate's own tests are not green") : arg ? runBreaks(process.argv[4] || join(REPO, "test", "engine-crate.mutations.json")) : 0)).then((bad) => { if (bad) process.exitCode = 1; });
  } else fail("usage: node tools/wasm.mjs --check | --build | --reproduce | --tests [--breaks [<list>]]");
}
