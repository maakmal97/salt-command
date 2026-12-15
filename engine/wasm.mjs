/* engine/wasm.mjs: THE ONE LOADER OF THE RUST ENGINE (docs/plan-engine-rust.html, D5 and D7; R0, 15 Dec 2026).
 *
 * One file for every runtime. How it gets the compiled module is chosen at import time by the imports condition of
 * "#salt-engine-binary" in package.json: the Workers' condition imports engine-rs/pkg/salt_engine.wasm statically (a Worker may
 * not compile a module from bytes), Node's reads the file. The page and jsdom will decode it from the ENGINE block (R7).
 *
 * THE SWITCH (D7). SALT_ENGINE is js, both or wasm, for every group at once ("both") or per group ("A=both,B=js"); unset is js,
 * which is the engine of record and runs exactly as before this file existed: the module is not even instantiated. Read from
 * globalThis.SALT_ENGINE first (a Worker or a page sets it), else the process's environment.
 *
 *   js    the JavaScript body only
 *   both  the JavaScript body answers, on the caller's own arguments; the Rust one runs on a copy taken before the call, and the
 *         raw text each prints is compared (key order included), with the arguments after the call for an export that changes
 *         them. A difference throws where SALT_ENGINE_STRICT is 1 (the suite), and is otherwise counted in differences()
 *   wasm  the Rust body only, which no group may reach without his typed word (D8) */
import { binary } from "#salt-engine-binary";

const env = () => (typeof process !== "undefined" && process && process.env) || {};
export function engineMode(group) {
  const raw = String((globalThis.SALT_ENGINE != null ? globalThis.SALT_ENGINE : env().SALT_ENGINE) || "js").trim();
  if (!raw.includes("=")) return ["js", "both", "wasm"].includes(raw) ? raw : "js";
  for (const part of raw.split(",")) {
    const [g, m] = part.split("=").map((s) => s.trim());
    if (g === group && ["js", "both", "wasm"].includes(m)) return m;
  }
  return "js";
}
const strict = () => String(globalThis.SALT_ENGINE_STRICT != null ? globalThis.SALT_ENGINE_STRICT : env().SALT_ENGINE_STRICT || "") === "1";

let inst = null;
export const made = () => inst !== null;
/* the instance, made on the first call that needs it: synchronous, as every engine export is */
export function engine() {
  if (!inst) inst = new WebAssembly.Instance(binary(), {}).exports;
  return inst;
}
const enc = new TextEncoder();
/* text into the engine's memory for one call, given back after it whatever the call does */
export function withText(text, fn) {
  const e = engine();
  const bytes = enc.encode(text);
  const ptr = e.salt_alloc(bytes.length);
  let trapped = false;
  try {
    new Uint8Array(e.memory.buffer, ptr, bytes.length).set(bytes);
    return fn(ptr, bytes.length);
  } catch (err) {
    trapped = err instanceof WebAssembly.RuntimeError;
    throw err;
  } finally {
    /* a trap leaves the module's stack and allocator where the panic left them: the instance is dropped, never freed into */
    if (trapped) inst = null; else e.salt_free(ptr, bytes.length);
  }
}

const counts = new Map();
export const differences = () => Object.fromEntries(counts);
/* every export under the switch, by name, with its group: tools/engine-fuzz.mjs drives each one that has a recipe (R4) */
export const registered = new Map();
const show = (v) => { try { return v === undefined ? "undefined" : JSON.stringify(v); } catch (e) { return "unprintable: " + e.message; } };
const copy = (v) => (v && typeof v === "object" ? structuredClone(v) : v);
/* one export under the switch: name for the count, the group it switches with, its two bodies */
export function switched(group, name, jsBody, rustBody) {
  registered.set(name, { group });
  return function (...args) {
    const mode = engineMode(group);
    if (mode === "js") return jsBody.apply(this, args);
    if (mode === "wasm") return rustBody.apply(this, args);
    /* an argument the comparison cannot copy (a function, a symbol) is no difference and no new error: at both the caller gets
       exactly what js gives, the export is counted as not compared, and the suite (strict) is told which */
    let mine;
    try { mine = args.map(copy); } catch (e) {
      counts.set(name + " not compared", (counts.get(name + " not compared") || 0) + 1);
      if (strict()) throw new Error(`engine ${name}: an argument cannot be copied for the comparison: ${e.message}`);
      return jsBody.apply(this, args);
    }
    let r, rErr = null, j, jErr = null;
    try { r = rustBody.apply(this, mine); } catch (e) { rErr = e; if (e instanceof WebAssembly.RuntimeError) inst = null; }
    try { j = jsBody.apply(this, args); } catch (e) { jErr = e; }
    const a = jErr ? "throws " + String(jErr && jErr.message) : show(j) + " " + show(args);
    const b = rErr ? "throws " + String(rErr && rErr.message) : show(r) + " " + show(mine);
    if (a !== b) {
      counts.set(name, (counts.get(name) || 0) + 1);
      if (strict()) throw new Error(`engine ${name}: JavaScript gave ${a.slice(0, 300)}, Rust gave ${b.slice(0, 300)}`);
      /* the Workers' seven days are read from this line in the Worker's log: the export's name and its count, never its arguments,
         which can carry a row (D7, R8: named by entry id, never by row) */
      if (counts.get(name) === 1 || counts.get(name) % 100 === 0) console.warn(`engine both: ${name} differs (${counts.get(name)} in this isolate)`);
    }
    if (jErr) throw jErr;
    return j;
  };
}
