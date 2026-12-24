/* engine/wasm.mjs: THE ONE LOADER OF THE RUST ENGINE (docs/plan-engine-rust.html, D5 and D7).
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
/* The Worker's own setting (wrangler.jsonc vars SALT_ENGINE, R5's seven days at both): read off each entry's env, at the top of fetch,
   scheduled and the Book's constructor. A setting already made on globalThis (a test's, a page's) is kept, and nothing here makes the
   run strict. src/door.js forwards only and reads none of group A; it takes the call when One Object M4 gives it work. */
export function engineFrom(env) {
  if (globalThis.SALT_ENGINE == null && env && typeof env.SALT_ENGINE === "string" && env.SALT_ENGINE.trim()) globalThis.SALT_ENGINE = env.SALT_ENGINE.trim();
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

/* R5: a ported export called by name. Its arguments cross as JSON; the answer is the result, or the TypeError the JavaScript body
   throws on the same arguments, with its text. A call the engine cannot read (text that is not JSON) throws, and so counts as a
   difference at both. */
const dec = new TextDecoder();
/* JSON has no NaN, Infinity or -0: each crosses as {"\u0000n": its text}, both ways, so a figure the JavaScript holds is the one Rust reads */
const WIRE = "\u0000n";
const toWire = (k, v) => (typeof v === "number" && (!Number.isFinite(v) || Object.is(v, -0)) ? { [WIRE]: Object.is(v, -0) ? "-0" : String(v) } : v);
/* nor undefined, which JSON leaves out of an object and writes as null in an array: a key's undefined value or an array's undefined
   element crosses as {"\u0000u": 1}, both ways, so a key that is there but undefined is still there */
const UNDEF = "\u0000u";
const fromWire = (k, v) => (v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === 1 && typeof v[WIRE] === "string" ? Number(v[WIRE]) : v);
/* What the crate cannot hold is never sent: a lone surrogate (Rust text is UTF-8, which has none), a key of the caller's that starts
   with "\u0000" (the wire's own figures would be read as one), an array with a hole (the language skips it, the wire would not), a
   value that is not data (a function, a symbol, a BigInt, an object that is not plain or has its own toJSON, such as a Date or a Set),
   and anything JSON refuses (a cycle). Such a call is answered by the JavaScript body, at both counted as not compared and, strict,
   thrown (as an argument that cannot be copied is) */
export class NotCarried extends Error {}
const LONE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;
const ours = new WeakSet();   /* the wire's own objects, whose one key starts with \u0000 by design */
const own = (o) => { ours.add(o); return o; };
const PLAIN = new Set([Object.prototype, null]);
const toCall = function (k, v) {
  if (k.charCodeAt(0) === 0 && !ours.has(this)) throw new NotCarried("a key that starts with \\u0000");
  const raw = this[k];
  if (typeof raw === "function" || typeof raw === "symbol" || typeof raw === "bigint") throw new NotCarried("a value that is not data");
  if (raw && typeof raw === "object" && (Array.isArray(raw) ? Object.keys(raw).length !== raw.length : !PLAIN.has(Object.getPrototypeOf(raw)) || typeof raw.toJSON === "function"))
    throw new NotCarried(Array.isArray(raw) ? "an array with a hole" : "an object that is not plain");
  if (LONE.test(k) || (typeof v === "string" && LONE.test(v))) throw new NotCarried("a lone surrogate");
  if (v === undefined) return own({ [UNDEF]: 1 });
  const w = toWire(k, v);
  return w !== v ? own(w) : w;
};
/* JSON.parse's reviver deletes a key it is answered undefined for, so a Rust undefined is read as UNSET and set back after */
const UNSET = Object.freeze({});
const undo = (v) => { if (v && typeof v === "object") for (const k of Object.keys(v)) { if (v[k] === UNSET) v[k] = undefined; else undo(v[k]); } };
export function callRust(name, args) {
  let text;
  try { text = JSON.stringify({ a: args }, toCall); } catch (e) { throw new NotCarried(`engine ${name}: not carried: ${e instanceof NotCarried ? e.message : "JSON refuses it: " + e.message}`); }
  const len = withText(name, (np, nl) => withText(text, (ap, al) => engine().salt_call(np, nl, ap, al)));
  if (len < 0) throw new Error(`engine ${name}: the compiled engine could not read the call`);
  let unset = false;
  const res = JSON.parse(dec.decode(new Uint8Array(engine().memory.buffer, engine().salt_out(), len)), (k, v) => {
    if (v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === 1 && v[UNDEF] === 1) { unset = true; return UNSET; }
    return fromWire(k, v);
  });
  if (unset) undo(res);
  if ("t" in res) throw (/^engine[: ]/.test(res.t) ? new Error(res.t) : new TypeError(res.t));
  return res.r;
}

const counts = new Map();
export const differences = () => Object.fromEntries(counts);
/* every export under the switch, by name, with its group: tools/engine-fuzz.mjs drives each one that has a recipe (R4) */
export const registered = new Map();
/* printed through the wire so NaN, Infinity and -0 are each themselves, never null or 0, and a key there but undefined is not one that
   is absent, in the comparison (R5, Fable) */
const toShow = (k, v) => (v === undefined ? { [UNDEF]: 1 } : toWire(k, v));
const show = (v) => { try { return v === undefined ? "undefined" : JSON.stringify(v, toShow); } catch (e) { return "unprintable: " + e.message; } };
const copy = (v) => (v && typeof v === "object" ? structuredClone(v) : v);
/* one export under the switch: name for the count, the group it switches with, its two bodies. `leaves`: the export changes none of
   its arguments, so at both the Rust body reads them as they are, uncopied, and only the answers are compared (R5: a copy and two
   printings of the whole of sales on every new record id cost 20 ms an open entry, Fable) */
export function switched(group, name, jsBody, rustBody, { leaves = false } = {}) {
  const one = function (...args) {
    const mode = engineMode(group);
    if (mode === "js") return jsBody.apply(this, args);
    if (mode === "wasm") {
      try { return rustBody.apply(this, args); } catch (e) { if (e instanceof NotCarried) return jsBody.apply(this, args); throw e; }
    }
    /* an argument the comparison cannot copy (a function, a symbol) is no difference and no new error: at both the caller gets
       exactly what js gives, the export is counted as not compared, and the suite (strict) is told which */
    let mine;
    try { mine = leaves ? args : args.map(copy); } catch (e) {
      counts.set(name + " not compared", (counts.get(name + " not compared") || 0) + 1);
      if (strict()) throw new Error(`engine ${name}: an argument cannot be copied for the comparison: ${e.message}`);
      return jsBody.apply(this, args);
    }
    let r, rErr = null, j, jErr = null;
    try { r = rustBody.apply(this, mine); } catch (e) { rErr = e; if (e instanceof WebAssembly.RuntimeError) inst = null; }
    if (rErr instanceof NotCarried) {
      const nc = name + " not compared";
      counts.set(nc, (counts.get(nc) || 0) + 1);
      if (strict()) throw new Error(rErr.message);
      return jsBody.apply(this, args);
    }
    try { j = jsBody.apply(this, args); } catch (e) { jErr = e; }
    const a = jErr ? "throws " + String(jErr && jErr.message) : show(j) + (leaves ? "" : " " + show(args));
    const b = rErr ? "throws " + String(rErr && rErr.message) : show(r) + (leaves ? "" : " " + show(mine));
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
  /* the export itself, so the suite can tell a module that exports it from one that only made it (R5's E1) */
  registered.set(name, { group, fn: one });
  return one;
}
