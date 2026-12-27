/* engine/wire.mjs: HOW A CALL CROSSES TO THE COMPILED ENGINE AND BACK (docs/plan-engine-rust.html, D4 and D5). engine-rs/src/rt/wire.rs is
 * the other half.
 *
 * A call's arguments go as one JSON list and its answer comes back as one. What JSON cannot say is a text that begins "\u0000":
 *
 *   u          undefined               d<ms>   a Date
 *   N I J Z    NaN, Infinity, -Infinity, -0    f<n>    the caller's own function, by number
 *   r<n>       an object of the arguments      o<n>    an object of this same answer, met before
 *   s<text>    a text that itself begins "\u0000"
 *   S, M       a list's first element: the rest is a Set's values, a Map's keys and values in turn
 *
 * An object's number is its place in the order the brackets open, the list itself being 1. So an object handed in and handed back is the
 * caller's own object again, one the call changed is written back into the caller's own, and one held in two places is one object in both.
 * A Date has no number: one handed back is a new one of the same time.
 *
 * What cannot cross (a cycle, a list with a hole or a named key, an object of a class or with a hidden key, a symbol, a getter that throws) is
 * refused as NotCarried before anything runs, and the JavaScript body answers. So it does where the compiled engine meets something of the
 * language it does not hold, where its memory runs out, on any fault of its own, and where it threw a TypeError or another of the language's
 * own, whose words quote the JavaScript's source: nothing has been written back by then.
 *
 * A function the caller hands in answers, and may keep a count of its own. What it writes on an object of the call's own is not seen. */

export class NotCarried extends Error { given = null; getter = false; }
const refuse = (why) => { throw new NotCarried("not carried: " + why); };

/* a plain object of this realm or another's: its prototype is nobody's, or the one every plain object has */
const ROOT = Object.prototype, foreign = (p) => Object.getPrototypeOf(p) === null && ROOT.hasOwnProperty.call(p, "isPrototypeOf");
const figure = (v) => (v === 0 ? (1 / v < 0 ? '"\\u0000Z"' : "0") : v - v === 0 ? String(v) : v !== v ? '"\\u0000N"' : v > 0 ? '"\\u0000I"' : '"\\u0000J"');
const words = (v) => JSON.stringify(v.charCodeAt(0) === 0 ? "\u0000s" + v : v);
const date = (v) => `"\\u0000d${+v}"`;
/* a Date, a Set and a Map, of this realm or another's */
const other = (x, p, what) => p !== ROOT && p !== null && !Array.isArray(x) && ROOT.toString.call(x) === what;
const isDate = (x, p) => p === Date.prototype || other(x, p, "[object Date]");
const isSet = (x, p = Object.getPrototypeOf(x)) => p === Set.prototype || other(x, p, "[object Set]"), isMap = (x, p = Object.getPrototypeOf(x)) => p === Map.prototype || other(x, p, "[object Map]");

/** What one call holds on this side: the caller's objects by number (`at` finds the number again), and the functions handed in. `asked`, at
 *  `both` alone, is what the JavaScript body has already asked those functions, in order, with what each gave; `given`, at `wasm`, is the same
 *  of the compiled engine, kept for a call it then hands back. `strayed` is a difference found on the way, `lost` a fault of the listening's. */
export const opened = () => ({ objs: [], at: new Map(), fns: [], oops: null, asked: null, ears: null, next: 0, strayed: null, lost: null, given: [] });

/* a key of its own on what has none, or a hole in a list: neither is said by what the wire writes of it */
const named = (x, keys) => { if (Reflect.ownKeys(x).length !== keys) refuse("a list with a hole, or a key of its own on what has none"); };
/** What a caller's function gave back, as the wire writes it. An object of the arguments it cannot say to be that one. */
const given = (r, call) => { const c = { ...opened(), fns: call.fns }, text = take(r, c); if (c.objs.some((x) => call.at.has(x))) refuse("a caller's function gives back an object of the arguments"); return text; };

/** `v` as the wire writes it for a call to read. Every object under it is entered in `call`. */
export function take(v, call) {
  try { return written(v, call); } catch (e) {
    if (e instanceof NotCarried) throw e;
    /* nothing here throws of itself: a getter of the caller's did, or what was handed in is deeper than the runtime's own stack */
    throw Object.assign(new NotCarried("not carried: reading it threw: " + String((e && e.message) || e)), { getter: true });
  }
}
function written(v, call) {
  const { objs, at, fns } = call, upto = [0], clean = [true];
  /* first whether each object, and all it holds, is what JSON says already: it is then written by the runtime's own JSON.stringify */
  const look = (x) => {
    switch (typeof x) {
      case "string": return x.charCodeAt(0) !== 0;
      case "number": return x === 0 ? 1 / x > 0 : x - x === 0;
      case "boolean": return true;
      case "undefined": case "function": return false;
      case "object": break;
      default: refuse("a " + typeof x);
    }
    if (x === null) return true;
    const met = at.get(x);
    if (met !== undefined) { if (upto[met] === 0) refuse("a cycle"); return false; }
    const p = Object.getPrototypeOf(x);
    if (isDate(x, p)) { named(x, 0); return false; }
    const n = objs.push(x);
    at.set(x, n);
    upto[n] = 0;
    let ok = true;
    if (Array.isArray(x)) {
      named(x, x.length + 1);
      for (let i = 0; i < x.length; i++) { const y = x[i]; if (y === undefined && !(i in x)) refuse("a list with a hole"); if (!look(y)) ok = false; }
    } else if (p === ROOT || p === null) {
      let keys = 0;
      for (const k in x) { if (k === "__proto__") refuse("a key named __proto__"); keys++; if (!look(x[k])) ok = false; }
      if (Reflect.ownKeys(x).length !== keys) refuse("an object with a hidden key");
    } else if (isSet(x, p)) { named(x, 0); for (const y of x) look(y); ok = false; }
    else if (isMap(x, p)) { named(x, 0); for (const [k, y] of x) { look(k); look(y); } ok = false; }
    else if (foreign(p)) { for (const k of Object.keys(x)) { if (k === "__proto__") refuse("a key named __proto__"); if (!look(x[k])) ok = false; } }
    else refuse("an object that is not plain");
    upto[n] = objs.length;
    clean[n] = ok;
    return ok;
  };
  if (look(v)) return JSON.stringify(v);
  let c = 0;   /* how many objects have been written, so an object met again is known by its number */
  const say = (x) => {
    switch (typeof x) {
      case "string": return words(x);
      case "number": return figure(x);
      case "boolean": return x ? "true" : "false";
      case "undefined": return '"\\u0000u"';
      case "function": { let i = fns.indexOf(x); if (i < 0) i = fns.push(x) - 1; return `"\\u0000f${i}"`; }
      default:
    }
    if (x === null) return "null";
    const n = at.get(x);
    if (n === undefined) return date(x);
    if (n <= c) return `"\\u0000r${n}"`;
    if (clean[n]) { c = upto[n]; return JSON.stringify(x); }
    c = n;
    return body(x, say);
  };
  return say(v);
}
/* what an object holds, each value as `say` writes it */
function body(x, say) {
  if (Array.isArray(x)) { let s = "["; for (let i = 0; i < x.length; i++) s += (i ? "," : "") + say(x[i]); return s + "]"; }
  const p = Object.getPrototypeOf(x);
  if (p !== ROOT && isSet(x, p)) { let s = '["\\u0000S"'; for (const y of x) s += "," + say(y); return s + "]"; }
  if (p !== ROOT && isMap(x, p)) { let s = '["\\u0000M"'; for (const [k, y] of x) s += "," + say(k) + "," + say(y); return s + "]"; }
  let s = "{", any = false;
  for (const k of Object.keys(x)) { s += (any ? "," : "") + JSON.stringify(k) + ":" + say(x[k]); any = true; }
  return s + "}";
}

/** An answer of the JavaScript's in the words the compiled engine would use for the same one (`told` counts the brackets, the list's own
 *  being the first): the caller's objects by number, one met twice by its place here. At `both` the two texts are compared. */
export function teller(call) {
  const mine = new Map();
  let made = 1;
  const say = (x) => {
    switch (typeof x) {
      case "string": return words(x);
      case "number": return figure(x);
      case "boolean": return x ? "true" : "false";
      case "undefined": return '"\\u0000u"';
      case "function": { const i = call.ears && call.ears.has(x) ? call.ears.get(x) : call.fns.indexOf(x); if (i < 0) refuse("a function cannot cross"); return `"\\u0000f${i}"`; }
      case "object": break;
      default: refuse("a " + typeof x);
    }
    if (x === null) return "null";
    const p = Object.getPrototypeOf(x);
    if (isDate(x, p)) return date(x);
    const n = call.at.get(x);
    if (n !== undefined) return `"\\u0000r${n}"`;
    const m = mine.get(x);
    if (m !== undefined) return `"\\u0000o${m}"`;
    if (!Array.isArray(x) && p !== ROOT && p !== null && !isSet(x, p) && !isMap(x, p) && !foreign(p)) refuse("an object that is not plain");
    mine.set(x, ++made);
    return body(x, say);
  };
  return { say, held: (x) => { made += 2; return body(x, say); } };
}

/** THE CALLER'S FUNCTIONS ARE CALLED BY ONE ENGINE ALONE. One may do more than answer (the Book's own mint keeps every rid it hands out), so at
 *  `both` the JavaScript body calls it, through an ear that writes down what was asked and what was given, and the compiled engine is told
 *  the same answers in the same order: a question the JavaScript did not ask, or one it put otherwise, is a difference. Answers the arguments
 *  as the JavaScript body is to have them, and `off`, which takes the ears off again. `asks` says how a question is said, where the two
 *  engines put it at different lengths. */
export function listen(args, call, asks) {
  const { fns } = call, back = [];
  call.asked = [];
  call.ears = new Map();
  const ear = (no) => { const f = hear(no); call.ears.set(f, no); return f; };
  /* a fault of the listening's own is kept for the comparison to tell, and the caller never feels it */
  const quietly = (f, lost = true) => { try { f(); } catch (e) { if (lost) call.lost ||= e; } };
  const hear = (no) => function (...a) {
    const q = { no, said: null, gave: "t\u0004not answered" };
    call.asked.push(q);
    quietly(() => { const t = teller(call); q.said = "n[" + (asks ? asks(a) : a).map((x) => t.say(x)).join(",") + "]"; }, false);
    let r;
    /* what the compiled engine asked before it handed the call back is not asked again */
    const g = call.given[0];
    try {
      if (g && g.no === no) { call.given.shift(); if (g.e) throw g.e.e; r = g.r; } else r = fns[no].apply(this, a);
    } catch (e) { q.gave = "t" + thrown(e); throw e; }
    quietly(() => { q.gave = "p" + given(r, call); });
    return typeof r === "function" ? ear(fns.indexOf(r)) : r;
  };
  const found = new Set(), on = (f) => { const no = fns.indexOf(f); if (no < 0) return null; found.add(no); return ear(no); };
  const theirs = args.map((a) => (typeof a === "function" && on(a)) || a);
  const off = () => { for (const f of back) quietly(f); };
  try { for (const a of args) if (a && typeof a === "object" && !Array.isArray(a) && Object.isExtensible(a)) for (const k in a) {
    /* its own key or one it inherits (a context made over another): over an inherited one the ear stands in front, and is taken away */
    const was = Object.getOwnPropertyDescriptor(a, k), f = a[k], e = typeof f === "function" && (!was || was.configurable) && on(f);
    if (e) { Object.defineProperty(a, k, { value: e, writable: true, enumerable: true, configurable: true }); back.push(() => { if (a[k] === e) { if (was) Object.defineProperty(a, k, was); else delete a[k]; } }); }
  } } catch (e) { off(); throw e; }
  if (found.size !== fns.length) { off(); refuse("a function held deeper than an argument's own keys"); }
  return { args: theirs, off };
}
/* one question of the compiled engine's, answered as the JavaScript was */
function replayed(call, no, text) {
  const q = call.asked[call.next++];
  if (!q || q.no !== no) { call.strayed ||= `the caller's function ${no} is asked ${text.slice(0, 200)} by the Rust alone`; return "t\u0004asked by the Rust alone"; }
  if (text[0] === "n" && q.said !== null && text !== q.said) call.strayed ||= `the caller's function ${no} is asked ${q.said.slice(0, 200)} by the JavaScript, ${text.slice(0, 200)} by the Rust`;
  return q.gave;
}

/** The values of an answer's text, its marks undone. */
export function read(text, call, marks = true) {
  const all = JSON.parse(text);
  if (!marks) return all;
  const made = [];
  const go = (v) => {
    if (typeof v === "string") return v.charCodeAt(0) === 0 ? mark(v) : v;
    if (v === null || typeof v !== "object") return v;
    const n = made.push(v) - 1;
    if (Array.isArray(v)) {
      if (v[0] === "\u0000S") { const s = made[n] = new Set(); for (let i = 1; i < v.length; i++) s.add(go(v[i])); return s; }
      if (v[0] === "\u0000M") { const m = made[n] = new Map(); for (let i = 1; i < v.length; i += 2) { const k = go(v[i]); m.set(k, go(v[i + 1])); } return m; }
      for (let i = 0; i < v.length; i++) { const x = v[i], y = go(x); if (y !== x) v[i] = y; }
      return v;
    }
    for (const k of Object.keys(v)) { const x = v[k], y = go(x); if (y !== x) v[k] = y; }
    return v;
  };
  const mark = (v) => {
    const rest = v.slice(2);
    switch (v[1]) {
      case "u": return undefined;
      case "N": return NaN;
      case "I": return Infinity;
      case "J": return -Infinity;
      case "Z": return -0;
      case "d": return new Date(+rest);
      case "f": return call.fns[+rest];
      case "r": return call.objs[+rest - 1];
      case "o": return made[+rest - 1];
      case "s": return rest;
      default: throw new Error("engine: a mark not known");
    }
  };
  return go(all);
}

/** What the call left in one of the caller's objects, written into that object: its keys in the order the call left them. What stands there
 *  already is not written again. */
export function restore(to, from) {
  if (from instanceof Set) { to.clear(); for (const x of from) to.add(x); return; }
  if (from instanceof Map) { to.clear(); for (const [k, x] of from) to.set(k, x); return; }
  const put = (k) => { const x = to[k], y = from[k]; if (!Object.hasOwn(to, k) || !(Object.is(x, y) || (y instanceof Date && x instanceof Date && Object.is(+x, +y)))) to[k] = y; };
  if (Array.isArray(to)) { if (to.length !== from.length) to.length = from.length; for (let i = 0; i < from.length; i++) put(i); return; }
  const was = Object.keys(to), now = Object.keys(from);
  if (!was.every((k, i) => now[i] === k)) for (const k of was) delete to[k];
  for (const k of now) put(k);
}

const KINDS = [["\u0001", TypeError], ["\u0002", RangeError], ["\u0003", SyntaxError]];
/** What was thrown, as the compiled engine says it, and back. */
export const thrown = (e) => {
  try { const k = KINDS.find(([, K]) => e instanceof K); return (k ? k[0] : e instanceof NotCarried ? "\u0004" : "") + String((e && e.message) ?? e); } catch { return "what was thrown has no words"; }
};
export const error = (text) => { const k = KINDS.find(([c]) => text[0] === c); return k ? new k[1](text.slice(1)) : new Error(text); };

/* a call that leaves the arena larger than this is its instance's last: what an instance has grown to it never gives back */
const ROOM = 48 << 20;

/** The compiled engine behind one module. `now` is the clock it is told. */
export function link(module, now = Date.now) {
  const enc = new TextEncoder(), dec = new TextDecoder("utf-8", { ignoreBOM: true });
  let made = null, names = null;
  const calls = [];   /* the calls now running, the innermost last: a function handed in may call the engine again */
  const open = () => {
    let x = null;
    const said = (p, n) => dec.decode(new Uint8Array(x.memory.buffer, p, n));
    const give = (s) => { const b = enc.encode(s), p = x.salt_room(b.length); new Uint8Array(x.memory.buffer, p, b.length).set(b); return b.length; };
    const host = {
      pow: Math.pow,
      log: Math.log,
      now: () => now(),
      date: (p, n) => Date.parse(said(p, n)),
      text: (what, p, n) => { const s = said(p, n); return give(what === 0 ? s.normalize("NFD") : what === 1 ? s.normalize("NFC") : what === 2 ? s.toLowerCase() : s.toUpperCase()); },
      said: (t) => give(String(new Date(t))),
      attempt: (step) => { try { x.salt_step(step); return 0; } catch { return 1; } },
      outside: (no, p, n) => {
        const call = calls[calls.length - 1], text = said(p, n);
        if (call.asked) return give(replayed(call, no, text));
        const q = { no, r: undefined, e: null }, f = call.fns[no];
        let a;
        try { a = read(text.slice(1), call); } catch (e) { return give("t\u0004" + thrown(e)); }
        call.given.push(q);
        try { q.r = f(...a); } catch (e) { q.e = { e }; const text = thrown(e); call.oops = { text, e }; return give("t" + text); }
        try { return give("p" + given(q.r, call)); } catch (e) { return give("t" + thrown(e)); }
      },
    };
    x = new WebAssembly.Instance(module(), { host }).exports;
    return x;
  };
  const engine = () => (made ||= open());
  /** The number of an export by its name, "pricing.priceFloor". */
  const numbered = (name) => {
    if (!names) { const e = engine(), n = e.salt_exports(); names = new Map(dec.decode(new Uint8Array(e.memory.buffer, e.salt_answer(), n)).split("\n").map((w, i) => [w, i])); }
    return names.get(name);
  };
  /** One call on arguments already written: the answer's text as the engine wrote it, its first letter `p` or `m` (answered), `t` or `u` (threw). */
  const run = (name, text, call) => {
    let e = null, whole = false;
    calls.push(call);
    try {
      const no = numbered(name);
      if (no === undefined) refuse("no such export");
      e = engine();
      const b = enc.encode(text), ptr = e.salt_alloc(b.length);
      new Uint8Array(e.memory.buffer, ptr, b.length).set(b);
      const n = e.salt_go(no, ptr, b.length), out = dec.decode(new Uint8Array(e.memory.buffer, e.salt_answer(), n));
      whole = out[0] !== "x";
      if (!whole) refuse(out.slice(1));
      e.salt_free(ptr, b.length);
      return out;
    } catch (x) {
      /* what the engine and the caller's functions throw comes back as text: anything else is a fault on the way, a memory that cannot grow among them */
      throw x instanceof NotCarried ? x : new NotCarried("not carried: " + thrown(x));
    } finally { calls.pop(); if (e && (!whole || e.salt_held() > ROOM) && made === e) made = null; }
  };
  /** The answer itself: what the call changed is written back into the caller's own objects, then it answers or throws as the engine did. */
  const settle = (out, call) => {
    let all;
    try { all = read(out.slice(1), call, out[0] === "m" || out[0] === "u"); } catch (e) { throw new NotCarried("not carried: " + thrown(e)); }
    const threw = out[0] === "t" || out[0] === "u", theirs = threw && call.oops && call.oops.text === all[0];
    if (threw && !theirs && KINDS.some(([c]) => all[0][0] === c)) refuse("the language's own refusal: " + all[0].slice(1));
    /* one that will not be written is known before any is: the JavaScript body then meets it in its own place and its own words */
    for (let i = 1; i < all.length; i++) if (!Object.isExtensible(call.objs[all[i][0] - 1])) refuse("a frozen object is changed");
    for (let i = 1; i < all.length; i++) restore(call.objs[all[i][0] - 1], all[i][1]);
    if (!threw) return all[0];
    throw theirs ? call.oops.e : error(all[0]);
  };
  return { engine, made: () => made !== null, numbered, run, settle, names: () => { numbered(""); return [...names.keys()]; }, call: (name, args) => {
    const call = opened();
    try { return settle(run(name, take(args, call), call), call); } catch (e) { if (e instanceof NotCarried && call.given.length) e.given = call.given; throw e; }
  } };
}
