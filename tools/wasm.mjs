#!/usr/bin/env node
/* tools/wasm.mjs: THE COMPILED ENGINE AND ITS LOCK (docs/plan-engine-rust.html).
 *
 * engine-rs/pkg holds two builds of the one crate, committed as the built Desk is: salt_engine.wasm, the whole engine for the Workers and Node,
 * and salt_page.wasm, the three modules the Desk's page asks (tools/engine-page.mjs). Beside them tools/wasm.lock.json: the compiler, a hash of
 * the crate's sources and a hash of each binary. The binaries of record are CI's, built on Linux with the compiler engine-rs/rust-toolchain.toml
 * fixes; a laptop build is for tests only (a Windows build can differ by bytes).
 *
 *   node tools/wasm.mjs --check        the sources and the binaries are the lock's; NEEDS NO RUST, so the gate runs it
 *   node tools/wasm.mjs --build        build the crate both ways, copy the binaries into pkg/, write the lock (a cloud or CI Linux build)
 *   node tools/wasm.mjs --reproduce    CI: build again and fail unless the bytes are the committed binaries' (the round trip of D6)
 *   node tools/wasm.mjs --tests        CI: the crate's own tests, on each build of TESTS below
 *   node tools/wasm.mjs --tests --breaks [list]   those tests under each break of test/engine-crate.mutations.json, or of another list, each on its own:
 *                                      every one must turn one red
 *   node tools/wasm.mjs --pull <run>   fetch CI's binaries from a run's artifact "salt-engine-wasm" with gh, refused unless the run names these sources
 *   node tools/wasm.mjs --pad <bytes>  R0 item 6 only: a binary padded with generated code to about that size, written to engine-rs/target/pad.wasm
 *
 * Under --build a mutation lane (tools/section.mjs) rebuilds a mutated crate the same way, into the lane's own checkout. */
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, mkdtempSync, copyFileSync, cpSync, rmSync, statSync } from "node:fs";
import { resolve, dirname, relative, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const CRATE = resolve(REPO, "engine-rs");
export const BINARY = resolve(CRATE, "pkg", "salt_engine.wasm");
export const LOCK = resolve(REPO, "tools", "wasm.lock.json");
const TARGET = "wasm32-unknown-unknown";
/** The crate's two builds: the binary's name in pkg/, its folder in target/, and what cargo is told. Neither reads the other's output. */
export const BUILDS = { engine: ["salt_engine.wasm", "release", ["--release"]], page: ["salt_page.wasm", "page", ["--profile", "page", "--features", "page"]] };
/** THE CRATE'S OWN TESTS, which say of its memory what no caller sees until a figure is wrong: on both builds as they ship, and on both with whatever
 * is given back written over at once and a region tidied however little it holds (`loud`). */
export const TESTS = [[], ["page"], ["loud"], ["page", "loud"]];
/* the builds a break is run on: the loud ones, or as they ship where the break is of how much is worth it (`ships` in its entry); the page's alone where only
   that build has the line (`page`) */
export const testsOf = (m) => TESTS.filter((t) => t.includes("loud") === !m.ships && (!m.page || t.includes("page")));
/* what a run of cargo test says: green, red (a test failed, the run fell over or never ended), or nothing, where the crate did not compile */
export const testSaid = (code, out) => (/^test result: ok\. [1-9]/m.test(out) && code === 0 ? "green" : /could not compile|^error: (?!test failed|process didn)/m.test(out) ? "nothing" : /^running [1-9]/m.test(out) ? "red" : "nothing");
/* a binary's hash and size as the lock names them */
const KEYS = { engine: ["binary", "bytes"], page: ["page", "pageBytes"] };
const pkg = (root, which) => join(root, "engine-rs", "pkg", BUILDS[which][0]);
const rel = (p) => relative(REPO, p).split("\\").join("/");

/* the crate's sources: every file under engine-rs but target/, pkg/ and the generated pad, in path order, line ends made LF so a
   Windows checkout hashes the same as CI's */
export function sourceFiles(root = CRATE) {
  /* git's list where there is one: tracked files and new ones not ignored, so build output and an ignored editor file never count */
  const git = spawnSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z", "."], { cwd: root, encoding: "utf8" });
  if (git.status === 0 && git.stdout) {
    return [...new Set(git.stdout.split("\0").filter(Boolean).map((r) => r.split("\\").join("/")))]
      .filter((r) => !r.startsWith("pkg/") && r !== "src/pad.rs" && existsSync(join(root, r))).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  }
  const out = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
      const p = join(d, e.name);
      const r = relative(root, p).split("\\").join("/");
      if (r === "target" || r === "pkg" || r === "src/pad.rs") continue;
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
  if (lock.sources !== sourcesHash(crate)) f.push("the crate's sources are not the ones its binaries were built from: build on a branch, then node tools/wasm.mjs --pull <run>");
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
  const td = targetDir || join(crate, "target");
  cargo(["build", ...how, "--locked", "--target", TARGET, "--target-dir", td, ...(features.length ? ["--features", features.join(",")] : [])], crate);
  return join(td, TARGET, dir, "salt_engine.wasm");
}
/* cargo test in a copy of the crate or in the crate itself: { said, out } */
function crateTests(crate, features) {
  return new Promise((done) => {
    const p = spawn("cargo", ["test", "--locked", "--lib", ...(features.length ? ["--features", features.join(",")] : [])], { cwd: crate, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    for (const s of [p.stdout, p.stderr]) s.on("data", (d) => { out += d; });
    const late = setTimeout(() => { out += "\nit never ended\n"; spawnSync("pkill", ["-P", String(p.pid)]); p.kill(); }, 120000);
    p.on("error", (e) => { clearTimeout(late); done({ said: "nothing", out: String(e) }); });
    p.on("close", (code) => { clearTimeout(late); done({ said: testSaid(code, out), out }); });
  });
}
const buildName = (t) => (t.length ? t.join(",") : "as it ships");
async function runTests() {
  let bad = 0;
  for (const t of TESTS) { const r = await crateTests(CRATE, t); if (r.said !== "green") { bad++; console.log(r.out.trim()); } console.log(`the crate's tests, ${buildName(t)}: ${r.said === "green" ? /^test result: ok\. (\d+ passed)/m.exec(r.out)[1] : r.said}`); }
  return bad;
}
async function runBreaks(file) {
  /* section.mjs reads BUILDS here, so it is asked for only when this module has run */
  const { mutate, pool } = await import("./section.mjs"), list = JSON.parse(readFileSync(file, "utf8")), tmp = mkdtempSync(join(tmpdir(), "salt-crate-"));
  let bad = 0;
  process.on("exit", () => rmSync(tmp, { recursive: true, force: true }));
  const runs = pool(list.map((m) => async (crate) => {
    const f = join(crate, relative(CRATE, resolve(REPO, m.file))), was = readFileSync(f, "utf8"), said = [];
    writeFileSync(f, mutate(was, m));
    try { for (const t of testsOf(m)) { const r = await crateTests(crate, t); said.push([t, r.said, (r.out.split("\n").find((l) => /panicked at|signal: |never ended|^error/.test(l)) || "").trim()]); } } finally { writeFileSync(f, was); }
    return said;
  }), 4, (n) => { const to = join(tmp, "lane" + n); cpSync(CRATE, to, { recursive: true, filter: (p) => p !== join(CRATE, "target") && p !== join(CRATE, "pkg") }); return to; });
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
  for (const which of Object.keys(BUILDS)) copyFileSync(build({ root, which }), pkg(root, which));
  return writeLock(root);
}

/* R0 item 6: functions generated until the binary reaches the size asked, so the page's compile is timed on code, not data */
function pad(bytes) {
  const want = Number(bytes);
  let n = Math.round(want / 400), out;
  for (let i = 0; i < 6; i++) {
    const fns = [];
    for (let k = 0; k < n; k++) fns.push(`#[no_mangle] pub extern "C" fn salt_pad_${k}(a: f64, b: i32) -> f64 { let mut x = a * ${k + 1}.5; for i in 0..b { x = if (x as i64 + i as i64) % ${k % 7 + 2} == 0 { x.sqrt() + ${k}.25 } else { x * 1.0001 - (i as f64) / ${k + 3}.0 }; } x }`);
    writeFileSync(join(CRATE, "src", "pad.rs"), "// generated by tools/wasm.mjs --pad, never committed\n" + fns.join("\n") + "\n");
    out = build({ features: ["pad"], targetDir: join(CRATE, "target", "pad") });
    const size = statSync(out).size;
    if (Math.abs(size - want) / want < 0.05) break;
    n = Math.max(1, Math.round(n * want / size));
  }
  const dest = join(CRATE, "target", "pad.wasm");
  copyFileSync(out, dest);
  rmSync(join(CRATE, "src", "pad.rs"));
  return { file: dest, bytes: statSync(dest).size };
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
    const lock = JSON.parse(readFileSync(LOCK, "utf8")), f = lockFaults(), OUT = process.env.SALT_WASM_OUT;
    for (const which of Object.keys(BUILDS)) {
      const out = build({ which, targetDir: join(tmpdir(), "salt-engine-reproduce") }), fresh = binaryHash(out), was = String(lock[KEYS[which][0]]);
      if (fresh !== was) f.push(`this build's ${BUILDS[which][0]} is ${fresh.slice(0, 12)}, the lock names ${was.slice(0, 12)}`);
      if (OUT) { mkdirSync(OUT, { recursive: true }); copyFileSync(out, join(OUT, BUILDS[which][0])); }
    }
    if (OUT) writeFileSync(join(OUT, "sources"), sourcesHash() + "\n");
    if (f.length) fail(f.join("\n"));
    console.log(`ok: CI's builds are the committed binaries, byte for byte (${lock.bytes} and ${lock.pageBytes} bytes)`);
  } else if (mode === "--tests" && (arg === undefined || arg === "--breaks")) {
    /* not awaited here: section.mjs, which the breaks ask for, waits for this module to have run */
    runTests().then((bad) => (bad ? fail("the crate's own tests are not green") : arg ? runBreaks(process.argv[4] || join(REPO, "test", "engine-crate.mutations.json")) : 0)).then((bad) => { if (bad) process.exitCode = 1; });
  } else if (mode === "--pull") {
    if (!arg) fail("usage: node tools/wasm.mjs --pull <run id>");
    const dir = join(tmpdir(), "salt-engine-pull-" + arg);
    rmSync(dir, { recursive: true, force: true });
    execFileSync("gh", ["run", "download", String(arg), "-n", "salt-engine-wasm", "-D", dir], { cwd: REPO, stdio: "inherit" });
    /* the run names the sources it built from; a run of other sources is refused, never locked against these */
    const built = existsSync(join(dir, "sources")) ? readFileSync(join(dir, "sources"), "utf8").trim() : null;
    if (built !== sourcesHash()) fail(`run ${arg} built ${built ? "sources " + built.slice(0, 12) : "no named sources"}, this checkout's are ${sourcesHash().slice(0, 12)}: pull the run of this commit`);
    for (const which of Object.keys(BUILDS)) copyFileSync(join(dir, BUILDS[which][0]), pkg(REPO, which));
    const lock = writeLock();
    console.log(`pulled run ${arg}: ${lock.bytes} bytes, ${lock.binary.slice(0, 12)}, and the page's ${lock.pageBytes}, ${lock.page.slice(0, 12)}; then node tools/engine.mjs --sync and npm run build (the desk's build id reads the binary since 20 Dec 2026) and commit engine-rs/pkg, tools/wasm.lock.json and public/ with the change`);
  } else if (mode === "--pad") {
    const r = pad(arg || 700000);
    console.log(`padded binary ${rel(r.file)}: ${r.bytes} bytes`);
  } else fail("usage: node tools/wasm.mjs --check | --build | --reproduce | --tests [--breaks [<list>]] | --pull <run> | --pad <bytes>");
}
