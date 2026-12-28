/* tools/engine-sides.mjs: TWO ENGINES ASKED THE SAME (docs/engine-port/engine-rs.md, The proofs).
 *
 * For a change that is to change no answer: the engine written another way, a newer compiler, a quicker crossing. A side is an engine by its modules, as
 * engine/ hands them out: this checkout's own; another revision's, read out of git into a folder of its own, so that the two share nothing; or this
 * one's as the Desk's page carries it. What a call did is said as one text, and two texts are alike or they are not. The askers are
 * tools/engine-fuzz.mjs (each export by itself), tools/engine-days.mjs (whole days of booking) and tools/engine-workerd.mjs (Cloudflare's own runtime). */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const MODULES = ["pinned", "rid", "expect", "sort", "oneoff", "pricing", "position", "snapshot", "book-inputs", "held", "vault-check", "stages", "apply"];

/* ---- a side ---- */

/** The engine of a folder that holds engine/, by its modules' names. */
export async function engineIn(folder) {
  const mods = {};
  for (const m of [...MODULES, "rules"]) mods[m] = await import(pathToFileURL(resolve(folder, "engine", m + ".mjs")).href);
  return mods;
}
/* a folder that goes when this process does */
function aside() { const dir = mkdtempSync(resolve(tmpdir(), "salt-engine-")); process.on("exit", () => rmSync(dir, { recursive: true, force: true })); return dir; }
/** A folder with another engine in it: `where` itself, or the revision of this repository it names, laid in a folder that goes when this process does. */
export function folderOf(where) {
  if (existsSync(resolve(where, "engine", "wasm.mjs"))) return resolve(where);
  const tar = spawnSync("git", ["archive", where, "engine", "engine-rs/pkg", "src", "stmt", "package.json", "wrangler.jsonc"], { cwd: REPO, maxBuffer: 2 ** 28 });
  if (tar.status !== 0) throw new Error(`no engine at ${where}: ${String(tar.stderr || tar.error).trim()}`);
  const dir = aside(), out = spawnSync("tar", ["-x", "-C", dir], { input: tar.stdout });
  if (out.status !== 0) throw new Error(`the engine at ${where} could not be laid out: ${String(out.stderr || out.error).trim()}`);
  return dir;
}
/** A folder with this checkout's engine in it, that of `crate` built loud: whatever a function gives back is written over at once, and it clears up after itself however little
 *  there is. So it answers as the one that ships only where nothing gives back what an answer still stands in. NEEDS RUST. */
export async function loudIn(crate) {
  const its = (await import("./wasm.mjs")).loudly(crate), dir = aside();
  for (const d of ["engine", "src", "stmt", "package.json", "wrangler.jsonc"]) cpSync(resolve(REPO, d), resolve(dir, d), { recursive: true });
  mkdirSync(resolve(dir, "engine-rs", "pkg"), { recursive: true });
  copyFileSync(its, resolve(dir, "engine-rs", "pkg", "salt_engine.wasm"));
  return dir;
}
/** The revision to compare with where none is named: the one this branch left master at. */
export const since = () => { const r = spawnSync("git", ["merge-base", "HEAD", "origin/master"], { cwd: REPO, encoding: "utf8" }); if (r.status !== 0) throw new Error("name a revision: --against <revision or folder>"); return r.stdout.trim(); };
/** This checkout's engine as the Desk's page carries it, built for speed: the three modules it has, asked by the road the Workers ask. */
export async function pageBuild() {
  const { held } = await import("../engine/twins.mjs"), { now } = await import("../engine/wasm.mjs"), mods = {};
  const page = new WebAssembly.Module(readFileSync(resolve(REPO, "engine-rs", "pkg", "salt_page.wasm"))), built = held(() => page, now);
  for (const name of built.exports().keys()) { const m = name.split(".")[0]; mods[m] ||= { default: built.face(m) }; }
  return mods;
}
/** Every function the engine exports, as "module.name", off the engine's own list; what a face adds of its own (the clock, a place's name) is not one. */
export async function functions() {
  const { exported } = await import("../engine/wasm.mjs");
  return exported().filter((n) => !/\.[A-Z][A-Z0-9_]*$/.test(n));
}
/** A side's function by its name, or undefined. */
export function fnOf(mods, name) {
  const at = name.indexOf("."), m = mods[name.slice(0, at)], k = name.slice(at + 1);
  return m && (m.default && k in m.default ? m.default[k] : m[k]);
}

/** Why a comparison with the engine of `folder` would say nothing: this checkout's binary is not its sources', or the two are one binary. [] where they can part. */
export async function idle(folder = null) {
  const { lockFaults } = await import("./wasm.mjs"), of = (d) => readFileSync(resolve(d, "engine-rs", "pkg", "salt_engine.wasm")), said = lockFaults(REPO);
  if (folder && !byJs && of(folder).equals(of(REPO))) said.push("the other engine is this one's binary, byte for byte");
  return said;
}

/* ---- an outcome ---- */

/** What a call did: what it gave, or what it threw by its kind and its words. */
export const did = (f) => { try { return { gave: f() }; } catch (e) { return { threw: `${e && e.name}: ${e && e.message}` }; } };
/** A value as one text: an object's keys in the order it holds them; undefined, NaN, -0 and a hole each for itself; and an object or a function met again by
 *  the number it first had, so that two texts are one only where the same objects stand in the same places. `known`, a Map: what is said by a name. */
export function tell(root, known = null) {
  const seen = new Map(), out = [];
  const list = (all, open, shut) => { out.push(open); let first = true; for (const x of all) { if (!first) out.push(","); first = false; go(x); } out.push(shut); };
  const go = (v) => {
    const t = typeof v;
    if (v === null || v === undefined || t === "boolean") out.push(String(v));
    else if (t === "string") out.push(JSON.stringify(v));
    else if (t === "number") out.push(Object.is(v, -0) ? "-0" : String(v));
    else if (t !== "object" && t !== "function") out.push(`<${t}>`);
    else if (known !== null && known.has(v)) out.push(`<${known.get(v)}>`);
    else if (seen.has(v)) out.push("#" + seen.get(v));
    else {
      seen.set(v, seen.size);
      if (t === "function") out.push("<function>");
      else if (v instanceof Date) out.push(`<Date ${+v}>`);
      else if (v instanceof Set) list(v, "<Set ", ">");
      else if (v instanceof Map) list([...v].flat(), "<Map ", ">");
      else if (Array.isArray(v)) { out.push("["); for (let i = 0; i < v.length; i++) { if (i) out.push(","); if (i in v) go(v[i]); else out.push("<hole>"); } out.push("]"); }
      else { out.push("{"); let first = true; for (const k of Object.keys(v)) { if (!first) out.push(","); first = false; out.push(JSON.stringify(k), ":"); go(v[k]); } out.push("}"); }
    }
  };
  go(root);
  return out.join("");
}
/* the words of a TypeError and of a SyntaxError are the runtime's, and may quote the source it ran, so of two engines written apart the kind is compared: but
   what is read of nothing is said in words that are fixed */
const RUNTIME = /"threw":"(?:(TypeError): (?!Cannot read properties of )|(SyntaxError): )(?:[^"\\]|\\.)*"/g;
const level = (text) => text.replace(RUNTIME, '"threw":"$1$2"');
/** One short sum of many outcomes: `add` each, `end` says it, in fours, for a tracked file holds no run of ten figures (test/pay-number.mjs). */
export const sumOf = () => { const h = createHash("sha256"); return { add: (text) => { h.update(level(text) + "\n"); }, end: () => h.digest("hex").slice(0, 12).replace(/.{4}(?=.)/g, "$&-") }; };
/** Whether two texts tell of one outcome. */
export const alike = (a, b) => a === b || level(a) === level(b);
/** Whether the other engine answers by the JavaScript it still has, as one from before that went does where the word is set. */
export const byJs = process.env.SALT_ENGINE === "js";
/** What this engine alone refused as something of the language that no compiled engine carries, in its own words; "" where it refused nothing, or the other did too.
 *  It is no difference from the JavaScript, which goes on where this one stops: the askers count it and say it. Of two compiled engines it is a difference like any other */
export const refusal = (mine, theirs) => { const said = (t) => (/engine \S+: not carried: (?:[^"\\]|\\.)*/.exec(t) || [""])[0]; return said(theirs) ? "" : said(mine).slice(0, 120); };
/** Where two texts part, with a little of each. */
export function apart(a, b, [one, other] = ["this engine", "the other"]) {
  [a, b] = [level(a), level(b)];
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const cut = (t) => (i > 120 ? "..." : "") + t.slice(Math.max(0, i - 120), i + 200);
  return `at character ${i}\n    ${one}: ${cut(a)}\n    ${other}: ${cut(b)}`;
}
