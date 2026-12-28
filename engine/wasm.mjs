/* engine/wasm.mjs: THE ONE LOADER OF THE RUST ENGINE (docs/plan-engine-rust.html, D5 and D7).
 *
 * One file for every runtime. How it gets the compiled module is chosen at import time by the imports condition of
 * "#salt-engine-binary" in package.json: the Workers' condition imports engine-rs/pkg/salt_engine.wasm statically (a Worker may
 * not compile a module from bytes), Node's reads the file. The page and jsdom will decode it from the ENGINE block (R7).
 *
 * THE SWITCH (D7). SALT_ENGINE is js, both or wasm, for every group at once ("both") or per group ("A=both,B=js"), and a group it does not
 * name is js, which runs exactly as before this file existed: the module is not even instantiated. Read from globalThis.SALT_ENGINE first (a
 * Worker sets it), else the process's environment; with neither, Node runs the engine that answers in the live Worker (wasm-binary.node.mjs).
 *
 *   js    the JavaScript body only
 *   both  the JavaScript body answers, on the caller's own arguments; the Rust one runs on them as they were handed over before the
 *         call, and the two answers are compared to the letter (key order included), with what each left of the arguments. A
 *         difference throws where SALT_ENGINE_STRICT is 1 (the suite), and is otherwise counted in differences()
 *   wasm  the Rust body only, which no group may reach without his typed word (D8)
 *
 * Group A is pinned, rid, sort, expect and oneoff (R4, R5); B is pricing, position, snapshot and book-inputs (R6, R7); C is held,
 * vault-check, stages and apply (R8). The tables of engine/rules.mjs are compiled in with them. */
import { binary, own } from "#salt-engine-binary";
import { held, isDate, plain, refuse, thrown, NotCarried } from "./twins.mjs";

const env = () => (typeof process !== "undefined" && process && process.env) || {};
/** What a setting says of a group. */
export function modeIn(setting, group) {
  const raw = String(setting || "js").trim();
  if (!raw.includes("=")) return ["js", "both", "wasm"].includes(raw) ? raw : "js";
  for (const part of raw.split(",")) {
    const [g, m] = part.split("=").map((s) => s.trim());
    if (g === group && ["js", "both", "wasm"].includes(m)) return m;
  }
  return "js";
}
export const engineMode = (group) => modeIn(globalThis.SALT_ENGINE ?? env().SALT_ENGINE ?? own, group);
/* The Worker's own setting (wrangler.jsonc vars SALT_ENGINE): read off each entry's env, at the top of fetch,
   scheduled and the Book's constructor, and followed where it moves, for an isolate can outlive a deploy that changes nothing else. A setting
   made on globalThis by another hand (a test's, a page's) is kept, and nothing here makes the
   run strict. src/door.js forwards only and asks the engine nothing; it takes the call when One Object M4 gives it work. */
let mine = null;
export function engineFrom(env) {
  const word = env && typeof env.SALT_ENGINE === "string" ? env.SALT_ENGINE.trim() : "";
  if (word && (globalThis.SALT_ENGINE == null || globalThis.SALT_ENGINE === mine)) globalThis.SALT_ENGINE = mine = word;
  for (const [how, line] of early.splice(0)) console[how](line);
}
/* A Worker asks the engine some two thousand things while it starts. Its clock stands at nought there and its log keeps nothing: what would be said waits for the
   first request, which says it (`engineFrom`). */
const early = [];
const tell = (how, line) => { if (clock()) console[how](line); else early.push([how, line]); };
/* the kind of thing that kept a call from crossing, never a word of what was asked about; and of a fault of the engine's own, what stopped the machine */
const kind = (e) => { const [its, why] = String((e && e.message) || e).replace(/[\u0000-\u001f]/g, "").replace(/^((not carried|engine): )+/, "").split(/: | '| \(/); return why && its === "a fault of the engine's own" ? `${its}: ${why}` : its; };
/* one of its sort is said the first time and each hundredth */
const due = (n) => n === 1 || n % 100 === 0;
const strict = () => String(globalThis.SALT_ENGINE_STRICT != null ? globalThis.SALT_ENGINE_STRICT : env().SALT_ENGINE_STRICT || "") === "1";

/* ---- A WHOLE MODULE UNDER THE SWITCH ----
 *
 * Each module of the engine is written in Rust from its JavaScript by tools/rustgen.mjs, function for function, and hands its exports here
 * once, on its last lines. A call crosses by engine/twins.mjs. At both:
 *
 *   - the two answers are compared in words (`teller`), which say of every object in one whether it is the caller's own or new;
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
/* `twice`: whether something is being worked out by both engines, and the one that answers for every group meanwhile, whatever the switch says */
let doubled = false, alone = null;
const modeOf = (group) => {
  if (alone !== null) return alone;
  const raw = globalThis.SALT_ENGINE != null ? globalThis.SALT_ENGINE : ENV;
  if (!modes || raw !== modesOf) { modesOf = raw; modes = { A: engineMode("A"), B: engineMode("B"), C: engineMode("C") }; }
  return modes[group];
};
let inside = false;
/* a bench's own settings (tools/engine-fuzz.mjs), never a Worker's or the suite's. `only(name)`: what a JavaScript body calls in another module
   is compared as well where it answers true, so of two answers that differ the innermost export names itself. `told(name, why)`: a
   difference is told, not thrown, so one run finds them all. `call(name, args)`: every call compared, with its arguments before either ran.
   `run(f)`: calls `f`, the JavaScript body, under a time, and throws what has `late` where it does not come back: there is nothing to compare */
export const deep = { only: null, told: null, call: null, run: null };
/* the engine's own clock (now and setNow of engine/position.mjs), which a test can set and a comparison holds still */
let present = null;
const clock = () => (present ? present.now() : Date.now());
const whole = held(binary, clock);
export const compiled = whole;
/* the instance, made on the first call that needs it; whether one stands */
export const engine = () => whole.engine();
export const made = () => whole.made();
/* a call compared inside another (a bench's `only`, or a getter that asks the engine while it is handed over) goes to an engine of its own, so the
   other's arguments stay as they were lent */
const roads = [whole];
let level = 0;

const tally = (name) => { counts.set(name, (counts.get(name) || 0) + 1); return counts.get(name); };
/* WHAT THE RUST GAVE BACK AT wasm, and the JavaScript body answered in its place. The Worker's log says it by the export's name and the kind of thing that could not be
   handed over, never by what was asked about, the first of each export and each hundredth: the JavaScript can go (R9) once no such line is left. */
const BACK = " answered by the JavaScript";
function fell(name, e) {
  const n = tally(name + BACK);
  if (!strict() && due(n)) tell("warn", `engine: ${name}${BACK}: ${kind(e)} (${n} in this isolate)`);
}
const fallen = () => [...counts].reduce((t, [k, m]) => t + (k.endsWith(BACK) ? m : 0), 0);
/* a refusal's words are compared; what the runtime itself says of a value that is not there is compared where the words are fixed, and by
   its kind where they quote the source */
const alike = (a, b) => a === b || (a[0] === b[0] && (a[0] === "\u0003" || (a[0] === "\u0001" && !/^.Cannot read properties of /.test(a))));
/* two texts from a little before the place they part */
const apart = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; const f = Math.max(0, i - 160), cut = (t) => (f ? "..." : "") + t.slice(f, i + 240); return `${cut(a)}, Rust ${cut(b)} (from character ${i})`; };
const differs = (name, why) => { if (deep.told) deep.told(name, why); else throw new Error(`engine ${name}: ${why}`); };

/* AN OUTCOME IN WORDS, as JSON writes them, so that two are compared to the letter. What JSON cannot say is a text that begins "\u0000": `u` is
   undefined, `N` `I` `J` `Z` the figures NaN, Infinity, -Infinity and -0, `d` a Date by its time, `f` a function of the caller's by its number,
   `r` one of the arguments' own objects by its number (its place in the order the brackets open, the list of arguments being 1), `o` an object
   of this same outcome by its own, `s` a text that itself begins so, and `S` or `M` as a list's first element: a Set, a Map */
const figure = (v) => (v === 0 ? (1 / v < 0 ? '"\\u0000Z"' : "0") : v - v === 0 ? String(v) : v !== v ? '"\\u0000N"' : v > 0 ? '"\\u0000I"' : '"\\u0000J"');
export function teller(road, ears = null) {
  const mine = new Map();
  let told = 1;
  const say = (x) => {
    switch (typeof x) {
      case "string": return JSON.stringify(x.charCodeAt(0) === 0 ? "\u0000s" + x : x);
      case "number": return figure(x);
      case "boolean": return x ? "true" : "false";
      case "undefined": return '"\\u0000u"';
      case "function": { const i = road.fn((ears && ears.get(x)) || x); if (i < 0) refuse("a function cannot cross"); return `"\\u0000f${i}"`; }
      case "object": break;
      default: refuse("a " + typeof x);
    }
    if (x === null) return "null";
    const set = x instanceof Set, map = x instanceof Map;
    if (!Array.isArray(x) && !set && !map && !plain(Object.getPrototypeOf(x))) { if (isDate(x)) return `"\\u0000d${+x}"`; refuse("an object that is not plain"); }
    const n = road.own(x), m = n || mine.get(x);
    if (m !== undefined) return `"\\u0000${n ? "r" : "o"}${m}"`;
    mine.set(x, ++told);
    return holds(x);
  };
  const holds = (x) => {
    if (Array.isArray(x)) { let s = "["; for (let i = 0; i < x.length; i++) s += (i ? "," : "") + say(x[i]); return s + "]"; }
    if (x instanceof Set) { let s = '["\\u0000S"'; for (const y of x) s += "," + say(y); return s + "]"; }
    if (x instanceof Map) { let s = '["\\u0000M"'; for (const [k, y] of x) s += "," + say(k) + "," + say(y); return s + "]"; }
    let s = "{", any = false;
    for (const k of Object.keys(x)) { s += (any ? "," : "") + JSON.stringify(k) + ":" + say(x[k]); any = true; }
    return s + "}";
  };
  return { say, holds };
}

/* THE CALLER'S FUNCTIONS ARE CALLED BY ONE ENGINE ALONE. One may do more than answer (the Book's own mint keeps every rid it hands out), so at
   `both` the JavaScript body calls it, through an ear that writes down what was asked and what was given, and the compiled engine is told the
   same answers in the same order: a question the JavaScript did not ask, or one it put otherwise, is a difference. `hear(f)` makes the ear of
   one of `fns`. Answers the arguments as the JavaScript body is to have them, `off`, which takes the ears off again, and how many of the
   functions were found: an argument's own, or under a key of one. */
function listen(args, fns, hear) {
  const found = new Set(), back = [], ear = (f) => { if (!fns.includes(f)) return null; found.add(f); return hear(f); };
  const off = () => { for (const f of back) try { f(); } catch { /* the caller never feels the listening */ } };
  const theirs = args.map((a) => (typeof a === "function" && ear(a)) || a);
  try { for (const a of args) if (a && typeof a === "object" && !Array.isArray(a) && Object.isExtensible(a)) for (const k in a) {
    /* its own key or one it inherits (a context made over another): over an inherited one the ear stands in front, and is taken away */
    const was = Object.getOwnPropertyDescriptor(a, k), f = a[k], e = typeof f === "function" && (!was || was.configurable) && ear(f);
    if (e) { Object.defineProperty(a, k, { value: e, writable: true, enumerable: true, configurable: true }); back.push(() => { if (a[k] === e) { if (was) Object.defineProperty(a, k, was); else delete a[k]; } }); }
  } } catch (e) { off(); throw e; }
  return { args: theirs, off, found: found.size };
}
/* the ears of one call at `both`: what the JavaScript body asks the caller's functions, and what each gave, kept for the Rust. `asks` says how a
   question is said, where the two engines put it at different lengths */
function hearing(road, asks) {
  const call = { asked: [], next: 0, ears: new Map(), lost: null, strayed: null };
  const said = (a) => { const t = teller(road, call.ears); return a.map((x) => t.say(x)).join(","); };
  call.hear = (f) => {
    const ear = function (...a) {
      const q = { f, said: null, r: undefined, e: null };
      call.asked.push(q);
      try { q.said = said(asks ? asks(a) : a); } catch { /* what cannot be said is not compared */ }
      try { q.r = f.apply(this, a); } catch (e) { q.e = { e }; throw e; }
      /* a fault of the listening's own is kept for the comparison to tell */
      try { road.given(q.r); } catch (e) { call.lost ||= e; }
      return typeof q.r === "function" ? call.hear(q.r) : q.r;
    };
    call.ears.set(ear, f);
    return ear;
  };
  /* one question of the Rust's, answered as the JavaScript was */
  call.answer = (f, a) => {
    const q = call.asked[call.next++];
    let now = null;
    try { now = said(a); } catch { /* the same */ }
    if (!q || q.f !== f) { call.strayed ||= `the caller's function ${road.fn(f)} is asked ${String(now).slice(0, 200)} by the Rust alone`; throw new NotCarried("asked by the Rust alone"); }
    if (q.said !== null && now !== null && q.said !== now) call.strayed ||= `the caller's function ${road.fn(f)} is asked ${q.said.slice(0, 200)} by the JavaScript, ${now.slice(0, 200)} by the Rust`;
    if (q.e) throw q.e.e;
    return q.r;
  };
  return call;
}

/* THE JAVASCRIPT'S OUTCOME BESIDE THE RUST'S: the answer or what was thrown, then each of the caller's objects the Rust changed, as the
   JavaScript left it, all by one hand so that one new object in two of them is one there too. `all`: what the JavaScript changed and the Rust
   did not touch is looked for as well, in every object lent. Null when the two agree. */
function apartIn(road, lent, call, out, jErr, said, all) {
  const J = teller(road, call.ears), R = teller(road, call.ears), short = (f) => { try { return f(); } catch (e) { if (!(e instanceof NotCarried)) throw e; return e.message; } };
  const js = short(() => (jErr ? thrown(jErr.e) : J.say(said))), rs = short(() => (out.threw ? out.said : R.say(out.said))), verb = jErr ? "threw" : "gave";
  if (out.threw !== !!jErr) return `JavaScript ${verb} ${js.slice(0, 600)}, Rust ${out.threw ? "threw" : "gave"} ${rs.slice(0, 600)}`;
  if (js !== rs && !(jErr && alike(js, rs))) return `JavaScript ${verb} ${apart(js, rs)}`;
  for (const [x, now] of out.left) { const a = short(() => J.holds(x)), b = short(() => R.holds(now)); if (a !== b) return `argument object ${road.own(x)}: JavaScript left ${apart(a, b)}`; }
  /* the first object is the list the arguments were handed over in, which is this loader's */
  if (all) for (let i = 1; i < lent.met; i++) { const x = lent.objs[i], was = road.was(x); if (was) return `argument object ${i + 1}: JavaScript left ${apart(short(() => J.holds(x)), short(() => R.holds(was)))}, which is as it was`; }
  return null;
}
/* THE SHADOW'S ALLOWANCE, never the suite's, which compares every call. All a call was handed is looked at, and some are handed the whole
   book: a request that made a thousand of those would spend its seconds on the comparison. So an isolate may spend so much in one stretch and
   earns it back as time passes. A Worker's clock stands still while it computes, so what is spent is counted in what was done, and no stretch
   can spend more than the whole of it. What is passed over is counted and said. */
const WHOLE = 6e4, EARNED = 40, CALL = 5, LOOK = 0.33, SEND = 3.3, LETTER = 5e-4;   /* microseconds of work: the whole; what a millisecond earns; and what is spent on a call however little it carries, on each object looked at, on each one sent, and on each character of a new text */
let left = WHOLE, at = 0, passed = 0;
function afford() {
  const t = Date.now();
  left = Math.min(WHOLE, left + Math.max(0, t - at) * EARNED);
  at = t;
  return left > 0;
}
let pace = null, whose = null;
/** How the calls `f` makes are compared, at `both` and outside the suite: `"always"`, whatever has been spent, and `"never"`. `id` names a
 *  difference found meanwhile, and what is compared under one is said in a line of its own: a real order is counted by it. At `wasm` a first
 *  booking says in that line that the Rust booked it, and how many of its calls the JavaScript had to answer. */
export function comparing(how, f, id = null) {
  const was = [pace, whose], before = id && !strict() && alone === null ? shadowed() : null, given = before && fallen();
  [pace, whose] = [how, id];
  try { return f(); } finally {
    [pace, whose] = was;
    if (before) { const c = shadowed(), n = c.compared - before.compared, x = c.notCompared - before.notCompared; if (n || x) tell("log", `engine both: entry ${id}: ${n} compared, ${c.differ - before.differ} differ, ${x} not compared`);
      else if (how === "always" && modeOf("C") === "wasm") tell("log", `engine wasm: entry ${id}: booked by the Rust, ${fallen() - given} of its calls by the JavaScript`); }
  }
}
/** WHAT GOES ON THE RECORD IS WORKED OUT BY BOTH ENGINES, WHOLE. A call compared by itself says nothing of how the Rust does over many of them with a book held in
 *  between, which is how it works where it answers alone. So a booking, and the Book's view of its open entries, are worked out a second time, `f` making afresh whatever it
 *  writes in, and the two outcomes are compared to the letter: at `both` the second time is the Rust's alone, as it will be after the switch; at `wasm` it is the JavaScript's,
 *  for as long as that is here (R9). Where they differ the answer is the JavaScript's, in either place, and the log says so. `what` names the work, `more` says which. */
export function twice(what, f, more = "") {
  const all = ["A", "B", "C"].map(modeOf), mode = all[0];
  if (inside || doubled || mode === "js" || !all.every((m) => m === mode)) return f();
  const by = (engine) => { doubled = true; alone = engine; try { return { r: f(), e: null }; } catch (e) { return { r: null, e: { e } }; } finally { doubled = false; alone = null; } };
  const still = present ? present.setNow(present.now()) : null;
  let first, second, n, why = null;
  try { first = by(null); n = fallen(); second = by(mode === "both" ? "wasm" : "js"); n = fallen() - n; } finally { if (present) present.setNow(still); }
  const [js, rust] = mode === "both" ? [first, second] : [second, first], words = (o) => (o.e ? thrown(o.e.e) : JSON.stringify(o.r));
  try {
    const a = words(js), b = words(rust);
    if (!js.e !== !rust.e) why = `the JavaScript ${js.e ? "threw " + a : "gave an answer"}, the Rust ${rust.e ? "threw " + b : "gave one"}`; else if (a !== b && !(js.e && alike(a, b))) why = "the JavaScript's is " + apart(a, b);
  } catch (e) { why = String((e && e.message) || e); }
  if (why && strict()) differs(what + more, why);
  if (!strict()) {
    const m = why ? tally(what) : rounds[what] = (rounds[what] || 0) + 1, line = `engine ${mode}: ${what}${more}`;
    if (why) tell("error", mode === "both" ? `${line} by the Rust alone: differs (${m} in this isolate)` : `${line}: differs from the JavaScript's, which is given (${m} in this isolate)`);
    else if (mode === "both") tell("log", `${line} by the Rust alone: the same, ${n} of its calls by the JavaScript`);
    else if (due(m)) tell("log", `${line} by the JavaScript as well: the same (${m} in this isolate)`);
  }
  const given = why ? js : first;
  if (given.e) throw given.e.e;
  return given.r;
}
const rounds = {};
/* THE JAVASCRIPT ANSWERS, THE RUST BESIDE IT. Whatever the shadow does or fails to do, the caller gets what the JavaScript alone would have
   given it: a call that cannot cross, and any fault of the comparison's own, is counted as not compared, and only the suite is told. */
function compared(name, export_, body, self, args, law) {
  if (!strict()) {
    if (pace === "never") return body.apply(self, args);
    if (!afford() && pace !== "always") { passed++; return body.apply(self, args); }
  }
  /* a getter that throws is a test's own way of asking what a fault costs: it is no fault of the comparison's */
  const lost = (e) => {
    const n = tally(name + " not compared");
    if (strict()) { if (!(e && e.getter)) differs(name, String((e && e.message) || e)); } else if (due(n)) tell("warn", `engine both: ${name} not compared: ${kind(e)} (${n} in this isolate)`);
  };
  /* what a call changes is compared as well by the suite, and always for an export whose work is the change (`law.changes`) */
  const all = strict() || !!(law && law.changes);
  let road = null, lent, call, theirs;
  level++;
  try {
    const its = export_();
    road = (roads[level - 1] ||= held(binary, clock)).beside();
    const go = sent(args, law);
    lent = road.lend(go, Math.min(go.length, its[1]));
    if (!strict()) left -= CALL + LOOK * lent.met + SEND * lent.sent + LETTER * lent.spent;
    call = hearing(road, law && law.asks);
    if (deep.call) deep.call(name, go);
    theirs = lent.fns.length ? listen(args, lent.fns, call.hear) : { args, off: null, found: 0 };
    if (theirs.found !== lent.fns.length) { theirs.off(); refuse("a function held deeper than an argument's own keys"); }
    lent.no = its[0];
  } catch (e) { level--; if (road) road.end(); lost(e); return body.apply(self, args); }
  const within = inside;
  let j, jErr = null, at, why = null;
  inside = !deep.only;
  if (present) at = present.setNow(present.now());
  try {
    try { j = deep.run ? deep.run(() => body.apply(self, theirs.args)) : body.apply(self, theirs.args); } catch (e) { if (e && e.late) throw e; jErr = { e }; } finally { if (theirs.off) theirs.off(); }
    inside = true;
    try {
      const out = road.run(lent.no, lent, call.answer);
      why = call.strayed || (call.next < call.asked.length ? `the caller's functions are asked ${call.asked.length} times by the JavaScript, ${call.next} by the Rust` : null)
        || apartIn(road, lent, call, out, jErr, !jErr && law && law.out ? law.out(j) : j, all);
      if (call.lost) why = { lost: call.lost }; else done(name, why);
    } catch (e) { if (call.strayed && !call.lost) done(name, why = call.strayed); else why = { lost: call.lost || e }; }
  } finally { road.end(); level--; inside = within; if (present) present.setNow(at); }
  if (why && why.lost) lost(why.lost);
  else if (why && strict()) differs(name, why);
  if (jErr) throw jErr.e;
  /* a function handed back as it was handed in is the caller's own again */
  return call.ears.get(j) || j;
}
/* The days at both are read from these lines in the Worker's log: how many calls were compared, so that no difference says something, and a
   difference by its export's name, its count and, on a tap, the entry's id: never its arguments, which can carry a row (D7, R8). */
let compares = 0;
/** What this isolate's shadow has done so far. */
export const shadowed = () => { const c = [...counts].filter(([k]) => !k.endsWith(BACK)), sum = (f) => c.reduce((t, [k, m]) => t + (k.endsWith(" not compared") === f ? m : 0), 0); return { compared: compares, differ: sum(false), notCompared: sum(true), passed }; };
function done(name, why) {
  compares++;
  const n = why ? tally(name) : 0;
  if (strict()) return;
  if (why && (whose || due(n))) tell("warn", `engine both: ${name} differs${whose ? " at entry " + whose : ""} (${n} in this isolate)`);
  if (compares % 1000 === 0 || /^10{0,2}$/.test(String(compares))) { const c = shadowed(); tell("log", `engine both: ${c.compared} compared, ${c.differ} differ, ${c.notCompared} not compared, ${c.passed} passed over (this isolate)`); }
}
/* an export's arguments as they cross; what reads them for it may throw (a context read off a file that is not there): the JavaScript answers. What it asks of the
   engine to do so is no call of the caller's: the JavaScript body answers it, compared with nothing */
const sent = (args, law) => {
  if (!law || !law.into) return args;
  const within = inside;
  inside = true;
  try { return law.into(...args); } catch (e) { throw new NotCarried("not carried: " + String((e && e.message) || e)); } finally { inside = within; }
};
const answered = (export_, args, law) => { const its = export_(), go = sent(args, law), r = whole.ask(its[0], go, Math.min(go.length, its[1])); return law && law.back ? law.back(r) : r; };
/* a call the compiled engine gave up after it had asked the caller's own functions something: the JavaScript body has the same answers first, so a
   mint is never asked twice for one row */
function handedBack(given, body, self, args) {
  const before = given.slice(), hear = (f) => (...a) => {
    const q = before[0] && before[0].f === f ? before.shift() : null, r = q ? null : f(...a);
    if (q && q.e) throw q.e.e;
    const got = q ? q.r : r;
    return typeof got === "function" ? hear(got) : got;
  };
  let theirs;
  try { theirs = listen(args, given.map((q) => q.f), hear); } catch { return body.apply(self, args); }
  try { return body.apply(self, theirs.args); } finally { theirs.off(); }
}
/** `f`, in which nothing writes into `things` but the calls it makes of the engine (one booking, or a replay of many): where the compiled engine answers
 *  for every group they are looked over once and not again at each call. The suite looks all the same, and throws where another hand has written. */
export function holding(things, f) {
  if (inside || modeOf("A") !== "wasm" || modeOf("B") !== "wasm" || modeOf("C") !== "wasm") return f();
  return whole.hold(things, f, strict());
}
/** The exports of one module, each under the switch by its own name. What is no function is itself, and so is the clock, which is JavaScript's
 *  alone: the compiled engine asks this side for the time. `laws` says, for an export that crosses with something beside its arguments, what
 *  goes (`into`), how the JavaScript's answer is said to be compared (`out`), what the caller gets (`back`), how a question put to a function of
 *  the caller's is said to be compared (`asks`), and that its work is a change to what it is handed (`changes`); a list of names says the
 *  last alone. `on`: what the module hands on of another that stays JavaScript's (engine/names.mjs), which is itself too. A module loaded a second
 *  time in one process, as a test may under a query, leaves the names and the clock to the first. */
export function twin(group, module, exports, laws = {}, on = {}) {
  const out = {};
  if (Array.isArray(laws)) laws = Object.fromEntries(laws.map((k) => [k, { changes: true }]));
  if (exports.setNow) present ||= exports;
  for (const [key, body] of Object.entries(exports)) {
    if (typeof body !== "function" || on[key] === body || (exports.setNow && (key === "now" || key === "setNow"))) { out[key] = body; continue; }
    const name = module + "." + key, law = laws[key];
    /* its number in the compiled engine, and how many arguments it reads there */
    let its = null;
    const export_ = () => (its ||= whole.exports().get(name) || refuse("no such export"));
    const one = function (...args) {
      const mode = inside ? "js" : modeOf(group);
      if (mode === "both") return deep.only && !deep.only(name) ? body.apply(this, args) : compared(name, export_, body, this, args, law);
      /* the Rust body answers for the one word that asks for it: whatever else the switch says, or fails to say, is the JavaScript */
      if (mode !== "wasm") return body.apply(this, args);
      try { return answered(export_, args, law); } catch (e) { if (e instanceof NotCarried) { fell(name, e); whole.loose(); return e.given ? handedBack(e.given, body, this, args) : body.apply(this, args); } throw e; }
    };
    if (!registered.has(name)) registered.set(name, { group, fn: one, body });
    out[key] = one;
  }
  return out;
}
