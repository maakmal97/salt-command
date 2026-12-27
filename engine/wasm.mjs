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
 *   both  the JavaScript body answers, on the caller's own arguments; the Rust one runs on the arguments as they crossed before the
 *         call, and the raw text of the two answers is compared (key order included), with what each left of the arguments. A
 *         difference throws where SALT_ENGINE_STRICT is 1 (the suite), and is otherwise counted in differences()
 *   wasm  the Rust body only, which no group may reach without his typed word (D8)
 *
 * Group A is pinned, rid, sort, expect and oneoff (R4, R5); B is pricing, position, snapshot and book-inputs (R6, R7); C is held,
 * vault-check, stages and apply (R8). The tables of engine/rules.mjs are compiled in with them. */
import { binary } from "#salt-engine-binary";
import { link, listen, opened, take, teller, thrown, NotCarried } from "./wire.mjs";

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
/* The Worker's own setting (wrangler.jsonc vars SALT_ENGINE): read off each entry's env, at the top of fetch,
   scheduled and the Book's constructor. A setting already made on globalThis (a test's, a page's) is kept, and nothing here makes the
   run strict. src/door.js forwards only and asks the engine nothing; it takes the call when One Object M4 gives it work. */
export function engineFrom(env) {
  if (globalThis.SALT_ENGINE == null && env && typeof env.SALT_ENGINE === "string" && env.SALT_ENGINE.trim()) globalThis.SALT_ENGINE = env.SALT_ENGINE.trim();
}
const strict = () => String(globalThis.SALT_ENGINE_STRICT != null ? globalThis.SALT_ENGINE_STRICT : env().SALT_ENGINE_STRICT || "") === "1";

/* ---- A WHOLE MODULE UNDER THE SWITCH ----
 *
 * Each module of the engine is written in Rust from its JavaScript by tools/rustgen.mjs, function for function, and hands its exports here
 * once, on its last lines. A call crosses by engine/wire.mjs. At both:
 *
 *   - the two answers are compared as the wire's text, which says of every object in one whether it is the caller's own or new;
 *   - the engine's clock stands still for both, so a moment that passes between them is no difference;
 *   - while a JavaScript body runs, what it calls of the engine runs as JavaScript and is not compared again: it is inside this call's
 *     own comparison already. */
const counts = new Map();
export const differences = () => Object.fromEntries(counts);
/* every export under the switch, by name, with its group and its JavaScript body: tools/engine-fuzz.mjs drives each one (R4), and
   tools/engine-census.mjs reads the body */
export const registered = new Map();

const ENV = env().SALT_ENGINE;
let modes = null, modesOf;
const modeOf = (group) => {
  const raw = globalThis.SALT_ENGINE != null ? globalThis.SALT_ENGINE : ENV;
  if (!modes || raw !== modesOf) { modesOf = raw; modes = { A: engineMode("A"), B: engineMode("B"), C: engineMode("C") }; }
  return modes[group];
};
let inside = false;
/* a bench's own settings (tools/engine-fuzz.mjs), never a Worker's or the suite's. `only(name)`: what a JavaScript body calls in another module
   is compared as well where it answers true, so of two answers that differ the innermost export names itself. `told(name, why, text)`: a
   difference is told, not thrown, so one run finds them all. `call(name, text)`: every call compared, with its arguments as they crossed.
   `run(f)`: calls `f`, the JavaScript body, under a time, and throws what has `late` where it does not come back: there is nothing to compare */
export const deep = { only: null, told: null, call: null, run: null };
/* the engine's own clock (now and setNow of engine/position.mjs), which a test can set and a comparison holds still */
let present = null;
const whole = link(binary, () => (present ? present.now() : Date.now()));
export const compiled = whole;
/* the instance, made on the first call that needs it; whether one stands */
export const engine = () => whole.engine();
export const made = () => whole.made();

const tally = (name) => { counts.set(name, (counts.get(name) || 0) + 1); return counts.get(name); };
/* a refusal's words are compared; what the runtime itself says of a value that is not there is compared where the words are fixed, and by
   its kind where they quote the source */
const alike = (a, b) => a === b || (a[0] === b[0] && (a[0] === "\u0003" || (a[0] === "\u0001" && !/^.Cannot read properties of /.test(a))));
/* two texts from a little before the place they part */
const apart = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; const f = Math.max(0, i - 160), cut = (t) => (f ? "..." : "") + t.slice(f, i + 240); return `${cut(a)}, Rust ${cut(b)} (from character ${i})`; };
const differs = (name, why, text) => { if (deep.told) deep.told(name, why, text); else throw new Error(`engine ${name}: ${why}`); };
/* THE JAVASCRIPT'S OUTCOME IN THE WIRE'S WORDS, BESIDE THE RUST'S: the answer or what was thrown, then each of the caller's objects the Rust
   says it changed, as the JavaScript left it, all by one hand so that one new object in two of them is one there too. `was` is every object
   as it stood before, where what the JavaScript changed and the Rust did not touch is to be found as well. Null when the two agree. */
function apartIn(call, out, jErr, said, was, all) {
  const t = teller(call), threw = out[0] === "t" || out[0] === "u";
  let js;
  try { js = jErr ? JSON.stringify(thrown(jErr.e)) : t.say(said); } catch (e) { if (!(e instanceof NotCarried)) throw e; js = e.message; }
  const verb = jErr ? "threw" : "gave";
  if (threw !== !!jErr) return `JavaScript ${verb} ${js.slice(0, 600)}, Rust ${threw ? "threw" : "gave"} ${out.slice(2, 600)}`;
  const met = out.startsWith(js, 2) && (out[2 + js.length] === "," || out.length === 3 + js.length);
  if (!met && !(threw && alike(JSON.parse(js), JSON.parse(out.slice(1))[0]))) return `JavaScript ${verb} ${apart(js, out.slice(2))}`;
  if (!all) return null;
  const held = JSON.parse(out.slice(1)), seen = new Set();
  for (let i = 1; i < held.length; i++) {
    const n = held[i][0], js2 = t.held(call.objs[n - 1]), r = JSON.stringify(held[i][1]);
    seen.add(n - 1);
    if (js2 !== r && JSON.stringify(JSON.parse(js2)) !== r) return `argument object ${n}: JavaScript left ${apart(js2, r)}`;
  }
  /* the first object is the list the arguments crossed in, which is the wire's */
  for (let i = 1; i < was.length; i++) if (!seen.has(i)) { const now = teller(call).held(call.objs[i]); if (now !== was[i]) return `argument object ${i + 1}: JavaScript left ${apart(now, was[i])}, which is as it was`; }
  return null;
}
/* THE SHADOW'S ALLOWANCE, never the suite's, which compares every call. A call compared crosses with all it was handed, and some are handed the
   whole book: a request that made a hundred of those would spend its seconds on the comparison. So an isolate may spend so many characters
   in one stretch and earns them back as time passes. A Worker's clock stands still while it computes, so no stretch of work can spend more
   than the whole of it. What is passed over is counted and said. */
const WHOLE = 6e6, EARNED = 4e3, CALL = 2e3;   /* characters; characters a millisecond; what a call costs however little it carries */
let left = WHOLE, at = 0, passed = 0;
function afford() {
  const t = Date.now();
  left = Math.min(WHOLE, left + Math.max(0, t - at) * EARNED);
  at = t;
  return left > 0;
}
let pace = null, whose = null;
/** How the calls `f` makes are compared, at `both` and outside the suite: `"always"`, whatever has been spent, and `"never"`. `id` names a
 *  difference found meanwhile, and what is compared under one is said in a line of its own: a real order is counted by it. */
export function comparing(how, f, id = null) {
  const was = [pace, whose], before = id && !strict() ? shadowed() : null;
  [pace, whose] = [how, id];
  try { return f(); } finally {
    [pace, whose] = was;
    if (before) { const c = shadowed(), n = c.compared - before.compared, x = c.notCompared - before.notCompared; if (n || x) console.log(`engine both: entry ${id}: ${n} compared, ${c.differ - before.differ} differ, ${x} not compared`); }
  }
}
/* THE JAVASCRIPT ANSWERS, THE RUST BESIDE IT. Whatever the shadow does or fails to do, the caller gets what the JavaScript alone would have
   given it: a call that cannot cross, and any fault of the comparison's own, is counted as not compared, and only the suite is told. */
function compared(name, body, self, args, law) {
  if (!strict()) {
    if (pace === "never") return body.apply(self, args);
    if (!afford() && pace !== "always") { passed++; return body.apply(self, args); }
  }
  /* a getter that throws is a test's own way of asking what a fault costs: it is no fault of the comparison's */
  const call = opened(), lost = (e) => { tally(name + " not compared"); if (strict() && !(e && e.getter)) differs(name, String((e && e.message) || e), null); };
  let text, heard, was = null;
  /* what a call changes is compared as well by the suite, and always for an export whose work is the change (`law.changes`) */
  const all = strict() || !!(law && law.changes);
  try {
    text = take(sent(args, law), call);
    if (!strict()) left -= CALL + text.length;
    if (all) was = call.objs.map((o) => teller(call).held(o));
    heard = call.fns.length ? listen(args, call, law && law.asks) : { args, off: null };
  } catch (e) { lost(e); return body.apply(self, args); }
  if (deep.call) deep.call(name, text);
  const within = inside;
  let j, jErr = null, clock, why = null;
  inside = !deep.only;
  if (present) clock = present.setNow(present.now());
  try {
    try { j = deep.run ? deep.run(() => body.apply(self, heard.args)) : body.apply(self, heard.args); } catch (e) { if (e && e.late) throw e; jErr = { e }; } finally { if (heard.off) heard.off(); }
    inside = true;
    try {
      const out = whole.run(name, text, call);
      why = call.strayed || (call.asked && call.next < call.asked.length ? `the caller's functions are asked ${call.asked.length} times by the JavaScript, ${call.next} by the Rust` : null)
        || apartIn(call, out, jErr, !jErr && law && law.out ? law.out(j) : j, was, all);
      if (call.lost) why = { lost: call.lost }; else done(name, why);
    } catch (e) { if (call.strayed && !call.lost) done(name, why = call.strayed); else why = { lost: call.lost || e }; }
  } finally { inside = within; if (present) present.setNow(clock); }
  if (why && why.lost) lost(why.lost);
  else if (why && strict()) differs(name, why, text);
  if (jErr) throw jErr.e;
  /* a function handed back as it was handed in is the caller's own again */
  return call.ears && call.ears.has(j) ? call.fns[call.ears.get(j)] : j;
}
/* The days at both are read from these lines in the Worker's log: how many calls were compared, so that no difference says something, and a
   difference by its export's name, its count and, on a tap, the entry's id: never its arguments, which can carry a row (D7, R8). */
let compares = 0;
/** What this isolate's shadow has done so far. */
export const shadowed = () => { const c = [...counts], sum = (f) => c.reduce((t, [k, m]) => t + (k.endsWith(" not compared") === f ? m : 0), 0); return { compared: compares, differ: sum(false), notCompared: sum(true), passed }; };
function done(name, why) {
  compares++;
  const n = why ? tally(name) : 0;
  if (strict()) return;
  if (why && (whose || n === 1 || n % 100 === 0)) console.warn(`engine both: ${name} differs${whose ? " at entry " + whose : ""} (${n} in this isolate)`);
  if (/^10*$/.test(String(compares))) { const c = shadowed(); console.log(`engine both: ${c.compared} compared, ${c.differ} differ, ${c.notCompared} not compared, ${c.passed} passed over (this isolate)`); }
}
/* an export's arguments as they cross; what reads them for it may throw (a context read off a file that is not there): the JavaScript answers */
const sent = (args, law) => { if (!law || !law.into) return args; try { return law.into(...args); } catch (e) { throw new NotCarried("not carried: " + String((e && e.message) || e)); } };
const answered = (name, args, law) => { const r = whole.call(name, sent(args, law)); return law && law.back ? law.back(r) : r; };
/* a call the compiled engine gave up after it had asked the caller's own functions something: the JavaScript body has the same answers first, so a
   mint is never asked twice for one row */
function handedBack(given, body, self, args, law) {
  const call = opened();
  call.given = given;
  let heard;
  try { take(sent(args, law), call); heard = listen(args, call); } catch { return body.apply(self, args); }
  try { return body.apply(self, heard.args); } finally { heard.off(); }
}
/** The exports of one module, each under the switch by its own name. What is no function is itself, and so is the clock, which is JavaScript's
 *  alone: the compiled engine asks this side for the time. `laws` says, for an export that crosses with something beside its arguments, what
 *  goes (`into`), how the JavaScript's answer is said to be compared (`out`), what the caller gets (`back`), how a question put to a function of
 *  the caller's is said to be compared (`asks`), and that its work is a change to what it is handed (`changes`); a list of names says the
 *  last alone. A module loaded a second time in one process, as a test may under a query, leaves the names and the clock to the first. */
export function twin(group, module, exports, laws = {}) {
  const out = {};
  if (Array.isArray(laws)) laws = Object.fromEntries(laws.map((k) => [k, { changes: true }]));
  if (exports.setNow) present ||= exports;
  for (const [key, body] of Object.entries(exports)) {
    if (typeof body !== "function" || (exports.setNow && (key === "now" || key === "setNow"))) { out[key] = body; continue; }
    const name = module + "." + key, law = laws[key];
    const one = function (...args) {
      const mode = inside ? "js" : modeOf(group);
      if (mode === "both") return deep.only && !deep.only(name) ? body.apply(this, args) : compared(name, body, this, args, law);
      /* the Rust body answers for the one word that asks for it: whatever else the switch says, or fails to say, is the JavaScript */
      if (mode !== "wasm") return body.apply(this, args);
      try { return answered(name, args, law); } catch (e) { if (e instanceof NotCarried) { tally(name + " answered by the JavaScript"); return e.given ? handedBack(e.given, body, this, args, law) : body.apply(this, args); } throw e; }
    };
    if (!registered.has(name)) registered.set(name, { group, fn: one, body });
    out[key] = one;
  }
  return out;
}
