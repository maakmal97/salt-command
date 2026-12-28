/* engine/wasm.mjs: THE ONE LOADER OF THE ENGINE (docs/plan-engine-rust.html, D5).
 *
 * THE ENGINE IS WRITTEN IN RUST, engine-rs/, and compiled to WebAssembly. What it prices, books and decides has its one source there, and each
 * engine/<module>.mjs that names it is a face: the exports of engine-rs/src/port/<module>.rs, asked by their own names (`faces`).
 *
 * One file for every runtime. Only where the compiled module comes from differs: "#salt-engine-binary" in package.json is chosen at import time,
 * the Workers' condition importing engine-rs/pkg/salt_engine.wasm statically (a Worker may not compile a module from bytes), Node's reading the
 * file. The Desk's page carries this text, engine/twins.mjs and a build of its own (tools/engine-page.mjs). A call crosses by engine/twins.mjs. */
import { binary } from "#salt-engine-binary";
import { held } from "./twins.mjs";

/* THE ENGINE'S CLOCK, its one read of the present: the device's, unless `setNow` has fixed it (a number of milliseconds, a Date or an ISO instant
   with its zone, since one without is read in the host's; null sets it going again). It answers what stood there before, so a test puts it back.
   Never outside a test: an isolate serves many requests, so a set clock would hold for all of them (the R2 (c) section refuses a setNow(
   outside engine/ and test/, but in the tools that hold two engines to one instant). engine/position.mjs hands both on. */
let fixed = null;
export const now = () => (fixed != null ? fixed : Date.now());
export function setNow(t) {
  const was = fixed, v = t == null ? null : new Date(t instanceof Date ? t.getTime() : t).getTime();
  if (v != null && !isFinite(v)) throw new Error("setNow: not an instant");
  fixed = v;
  return was;
}

/* A call the engine could not carry is an error of its caller's, who may catch it and say nothing. So the log hears of it, by the export's name and the kind of
   thing it was and never by what was asked about: the first of each, and each hundredth. The suite, which asks such things by the thousand, is spared it. */
const heard = new Map(), tell = (why) => { const n = (heard.get(why) || 0) + 1; heard.set(why, n); if (!strict() && (n === 1 || n % 100 === 0)) console.error(`${why} (${n} of these so far)`); };
/* what the engine asks of the page it runs on, where it runs on one (engine/twins.mjs) */
const compiled = held(binary, now, globalThis.ENGINE_PAGE, tell);
/** The instance's own exports, made on the first call that needs it; whether one stands; and what the engine exports, as "module.name". */
export const engine = () => compiled.engine();
export const made = () => compiled.made();
export const exported = () => [...compiled.exports().keys()];

/** `f`, in which nothing writes into `things` but the calls it makes of the engine (one booking, or a replay of many): they are looked over once and
 *  not again at each call. The suite (SALT_ENGINE_STRICT) looks all the same, and throws where another hand has written. */
export const holding = (things, f) => compiled.hold(things, f, strict());
const strict = () => String(globalThis.SALT_ENGINE_STRICT ?? globalThis.process?.env?.SALT_ENGINE_STRICT ?? "") === "1";

/* a name asked of a face that the crate does not export is refused where it is asked for, never `undefined` in some caller's hand */
const NONE = new Proxy({}, { get: (_, k) => { throw new Error(`engine: no such export: ${String(k)}`); } });
/** The face of one module, every export the crate lists under its name (engine-rs/src/port/mod.rs), to be taken apart by name: `face` in
 *  engine/twins.mjs, which says what `laws` is. */
export const faces = (module, laws) => compiled.face(module, Object.create(NONE), laws);
