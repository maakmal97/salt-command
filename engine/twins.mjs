/* engine/twins.mjs: THE ROAD TO THE COMPILED ENGINE, one for the Workers, for Node and for the Desk's page (docs/plan-engine-rust.html, D4 and
 * D5). engine-rs/src/rt/hold.rs is the other half.
 *
 * What is asked about stands on both sides, a TWIN, and goes by its address. Nothing crosses as text but a word met for the first time: a value
 * is laid down as its own sixty-four bits, an object as its keys and its values, and an answer is read where it lies in the engine's memory. An
 * object handed in and handed back is the caller's own object again, one the call changed is written back into the caller's own, and one held
 * in two places is one object in both.
 *
 * WHAT A TWIN IS TRUSTED FOR. Nothing, but in two places named below: at each call every object handed over is looked at, down to the last,
 * and what has changed since is sent into the twin that stands. In a Worker and in Node what stands is let go of when the stretch of work it
 * was handed over in ends, so no twin outlives a wait. There a stretch in which nothing but the engine writes into a book may name it
 * (`hold`): it is looked over once and taken as it stands to the stretch's end, and the suite, which looks all the same, throws where another
 * hand has written. A page names its book (`page.book()`). That is looked over whole, and what
 * has changed in it sent, when the render's cache (`page.memo()`) is a new one and when `page.state()` moves, which the page raises wherever it
 * changes the book; between those looks, inside the render, a book object is taken as it stands. A question asked with no cache open trusts
 * nothing, as in a Worker. So no render, no recompute() and no bare question reads an older book than the page's, whatever a writer forgot. What
 * a page has been answered of one object of the book is kept as long as that trust lasts, and no longer (`face`). The cache is the engine's to
 * write in: its twin is the engine's own, and nothing of it is written back. When it is another one, or what was made beside the book has
 * grown past ROOM, all but the book is let go.
 *
 * WHAT CANNOT CROSS is refused as NotCarried before anything runs: a cycle, a list with a hole or a key of its own, an object of a class or with a
 * hidden key, a symbol, a getter that throws. So is a call that meets something of the language the engine does not hold, whose memory runs
 * out or that meets any fault of the engine's own, and by then nothing of the caller's has been written to. Behind the loader the JavaScript
 * body then answers. A page has none, so there it is an error like another.
 *
 * A getter of an object handed in may ask the engine in its turn. One that is asked for itself meanwhile answers undefined, which is what a
 * reader who never asks for it would have read. A function handed in is asked with the caller's own objects, or with copies of them as they
 * then stand where the call has changed any. It answers: what it writes on an object of the call's own is not seen. */

const WORD = 0xfff9, ATOM = 0xfffa, TEXT = 0xfffb, LIST = 0xfffc, THING = 0xfffd, MORE = 0xfffe;   /* the kinds of a value: rt/mod.rs */
const ARGS = 16, ROOM = 12 << 20, MOST = 48 << 20, SHORT = 40;   /* the most a call is handed; bytes that stand beside a book; bytes an instance may have grown to; the most letters of a short text */
export class NotCarried extends Error { given = null; getter = false; }
export const refuse = (why) => { throw new NotCarried("not carried: " + why); };
/* what the suite throws of a book that is held: no fault of what was handed over, so nothing answers in its place */
class Strayed extends Error {}

const KINDS = [["\u0001", TypeError], ["\u0002", RangeError], ["\u0003", SyntaxError]];
/** What was thrown, as the engine says it, and back. */
export const thrown = (e) => {
  try { const k = KINDS.find(([, K]) => e instanceof K); return (k ? k[0] : e instanceof NotCarried ? "\u0004" : "") + String((e && e.message) ?? e); } catch { return "what was thrown has no words"; }
};
export const error = (text) => { const k = KINDS.find(([c]) => text[0] === c); return k ? new k[1](text.slice(1)) : new Error(text); };

/* a plain object of this realm or another's: its prototype is nobody's, or the one every plain object has */
const ROOT = Object.prototype, kindOf = (x) => ROOT.toString.call(x).slice(8, -1);
const foreign = (p) => Object.getPrototypeOf(p) === null && ROOT.hasOwnProperty.call(p, "isPrototypeOf");
export const plain = (p) => p === ROOT || p === null || foreign(p);
export const isDate = (x) => x instanceof Date || kindOf(x) === "Date", isSet = (x) => x instanceof Set || kindOf(x) === "Set", isMap = (x) => x instanceof Map || kindOf(x) === "Map";

/* a half of a pair standing alone is written as its own three bytes, which no encoder of the platform's does */
const LONE = /[\ud800-\udfff]/u;
const enc = new TextEncoder(), dec = new TextDecoder("utf-8", { ignoreBOM: true });
const written = (s) => {
  if (!LONE.test(s)) return enc.encode(s);
  const out = [];
  for (const c of s) { const n = c.codePointAt(0); if (n >= 0xd800 && n < 0xe000) out.push(0xed, 0x80 | (n >> 6 & 63), 0x80 | (n & 63)); else out.push(...enc.encode(c)); }
  return Uint8Array.from(out);
};
const spoken = (b) => {
  const s = dec.decode(b);
  if (!s.includes("\ufffd")) return s;
  let out = "", from = 0;
  for (let i = 0; i + 2 < b.length; i++) if (b[i] === 0xed && b[i + 1] >= 0xa0) { out += dec.decode(b.subarray(from, i)) + String.fromCharCode(0xd000 | (b[i + 1] & 63) << 6 | (b[i + 2] & 63)); from = i + 3; i += 2; }
  return out + dec.decode(b.subarray(from));
};

/** What the engine asks of whatever runs it (rt/host.rs). `x()` answers its exports, `room(n)` there a place for n bytes of a text answer. */
export const asked = (x, now, outside) => {
  const said = (p, n) => spoken(new Uint8Array(x().memory.buffer, p, n));
  const give = (s) => { const b = written(s), p = x().salt_room(b.length); new Uint8Array(x().memory.buffer, p, b.length).set(b); return b.length; };
  return {
    pow: Math.pow,
    log: Math.log,
    now: () => now(),
    date: (p, n) => Date.parse(said(p, n)),
    text: (what, p, n) => { const s = said(p, n); return give(what === 0 ? s.normalize("NFD") : what === 1 ? s.normalize("NFC") : what === 2 ? s.toLowerCase() : s.toUpperCase()); },
    said: (t) => give(String(new Date(t))),
    attempt: (step) => { try { x().salt_step(step); return 0; } catch { return 1; } },
    outside: (no, p, n) => give(outside(no, n)),
  };
};

/** What a call left in one of the caller's objects, written into that object: its keys in the order the call left them. What stands there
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

/* ---- the binary as a page carries it: deflated (RFC 1951), six bits a letter ---- */

/* no vowel, so no word and no name can stand in it by chance; nothing a page, a string or a comment gives a meaning to */
export const LETTERS = "bcdfghjklmnpqrstvwxzBCDFGHJKLMNPQRSTVWXZ0123456!%()+,-.:;=?@^_|~";
/** `size` bytes out of the text the page carries. */
export const unpack = (text, size) => {
  const six = new Uint8Array(128), src = new Uint8Array(text.length * 3 / 4 + 8), out = new Uint8Array(size);
  for (let i = 0; i < 64; i++) six[LETTERS.charCodeAt(i)] = i;
  for (let i = 0, j = 0; i < text.length; i += 4) {
    const v = six[text.charCodeAt(i)] << 18 | six[text.charCodeAt(i + 1)] << 12 | six[text.charCodeAt(i + 2)] << 6 | six[text.charCodeAt(i + 3)];
    src[j++] = v >> 16; src[j++] = v >> 8; src[j++] = v;
  }
  let at = 0, held = 0, bits = 0, n = 0, last = 0;
  const fail = () => { throw new Error("engine: the page's binary is not as it was written"); };
  const take = (k) => { while (bits < k) { held |= src[at++] << bits; bits += 8; } const v = held & (1 << k) - 1; held >>>= k; bits -= k; return v; };
  /* a code's table: at every reading of as many bits as its longest word has, the symbol it begins with and how many bits that takes */
  const table = (lens) => {
    const next = new Uint16Array(17), max = lens.reduce((a, b) => (a > b ? a : b), 1), t = new Uint16Array(1 << max);
    for (const l of lens) if (l) next[l + 1]++;
    for (let l = 1; l < 16; l++) next[l + 1] = next[l + 1] + next[l] << 1;
    for (let s = 0; s < lens.length; s++) {
      const l = lens[s];
      if (!l) continue;
      let c = next[l]++, r = 0;
      for (let i = 0; i < l; i++) { r = r << 1 | c & 1; c >>= 1; }
      for (; r < t.length; r += 1 << l) t[r] = s << 4 | l;
    }
    return t;
  };
  const read = (t) => { while (bits < 15) { held |= src[at++] << bits; bits += 8; } const v = t[held & t.length - 1], l = v & 15; held >>>= l; bits -= l; return v >> 4; };
  /* a length or a distance: its least, and the bits that say how much more */
  const steps = (count, first, every) => { const least = [], more = []; let v = first; for (let i = 0; i < count; i++) { const b = Math.max(0, (i / every | 0) - 1); least.push(v); more.push(b); v += 1 << b; } return [least, more]; };
  const [lenLeast, lenMore] = steps(28, 3, 4), [farLeast, farMore] = steps(30, 1, 2);
  lenLeast.push(258); lenMore.push(0);
  const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  while (!last) {
    if (at > src.length) fail();
    last = take(1);
    const kind = take(2);
    if (kind === 0) { at -= bits >> 3; held = bits = 0; const l = src[at] | src[at + 1] << 8; at += 4; out.set(src.subarray(at, at + l), n); at += l; n += l; continue; }
    if (kind === 3) fail();
    let lits = 288;
    const lens = [];
    if (kind === 1) for (let i = 0; i < 318; i++) lens.push(i < 144 || (i > 279 && i < 288) ? 8 : i < 256 ? 9 : i < 280 ? 7 : 5);   /* the code the format itself names */
    else {
      lits = take(5) + 257;
      const all = lits + take(5) + 1, own = new Array(19).fill(0);
      for (let i = take(4) + 4, j = 0; j < i; j++) own[ORDER[j]] = take(3);
      const words = table(own);
      while (lens.length < all) {
        const s = read(words);
        if (at > src.length) fail();
        if (s < 16) { lens.push(s); continue; }
        const v = s === 16 ? lens[lens.length - 1] : 0;
        for (let k = s === 16 ? 3 + take(2) : s === 17 ? 3 + take(3) : 11 + take(7); k > 0; k--) lens.push(v);
      }
    }
    const lit = table(lens.slice(0, lits)), far = table(lens.slice(lits));
    for (;;) {
      const s = read(lit);
      if (n > size || at > src.length) fail();
      if (s < 256) { out[n++] = s; continue; }
      if (s === 256) break;
      const l = lenLeast[s - 257] + take(lenMore[s - 257]), f = read(far), d = farLeast[f] + take(farMore[f]);
      for (const end = n + l; n < end; n++) out[n] = out[n - d];
    }
  }
  if (n !== size) fail();
  return out;
};

/** The engine behind whatever asks it. `module()` answers the compiled module, `now()` the clock it is told, and `page`, where a page asks, what
 *  the note above says. */
export function held(module, now, page = null) {
  let numbers = null, cur = null, due = false, timed = false;   /* the exports by name; the instance that answers; whether it is to be cleared at the stretch's end; whether a call has read the clock or the zone */
  let edition = 1;                                                  /* the book as it stands, by a number that moves with any change in it */
  const road = () => (cur === null ? (cur = world()) : cur);
  const clear = () => { due = false; if (cur !== null) cur.clear(); };

  /* ONE INSTANCE, AND ALL THAT STANDS IN IT. A fault, or a memory grown too large, is its last: whoever is still inside keeps it to the end of
     its own call, and the next call opens another */
  const world = () => {
    let U, D, B, seat = 0, seats = 0;                               /* its memory as words, figures and bytes; the desk */
    let state, memo = null;                                         /* the book's state and the render's cache as they stood last */
    let at, book, near;                                             /* an object's twin, and the object at an address: the book's, and the rest */
    let texts, labels, extra, names, lasting;                       /* a text's atom or address; a key's atom; those not the book's; an atom's text, and how many of those last */
    let fns;                                                        /* the caller's functions, by the number the engine asks for them by */
    let gen = 1, turn = 0, deep = 0, booking = false, trusts = false;   /* booking: the book itself is being sent or looked over; trusts: a book object is taken as it stands */
    let wary = false, under = false;                                /* the suite's, while a book is held: it is looked at all the same; what is looked at now is of the book */
    let top = 0, base = 0, level = 0, whole = 0, mixed = false;     /* the end of all that stands, and of the book; 1 once a book stands; its size as first sent; some of it above what may go */
    let met = 0, sent = 0, spent = 0;                               /* of one call: the objects met, those sent, and the characters its new words came to */
    let objs = null, heard = null, lent = 0;                        /* of a call made beside the JavaScript: the caller's objects and functions in the order they were met, and how many of the first are its arguments' */
    let hear = null, asks = null, oops = null;                      /* who answers for the caller's functions; what they have been asked, with what each gave; the last thing one threw */
    let faulty = false;

    const host = asked(() => X, now, (no, n) => called(no, n));
    for (const k of ["now", "date", "said"]) { const f = host[k]; host[k] = (a, b) => { timed = true; return f(a, b); }; }
    const X = new WebAssembly.Instance(module(), { host }).exports;
    const see = () => { const b = X.memory.buffer; U = new Uint32Array(b); D = new Float64Array(b); B = new Uint8Array(b); };
    const need = (n) => { if (n > seats) { seat = X.salt_desk(n) >>> 2; seats = n; if (!U.length) see(); } };
    /* nothing of the caller's stands */
    const forget = () => { at = new WeakMap(); book = new Map(); near = new Map(); texts = new Map(); labels = new Map(); extra = []; names = []; lasting = 0; fns = []; gen++; };
    const stood = () => { X.salt_stood(); if (!U.length) see(); top = U[seat + 2]; };
    const over = () => { faulty = true; if (cur === me) cur = null; };

    see();
    need(4 * ARGS);
    X.salt_level();
    stood();
    const floor = base = top;                                       /* the end of the engine's own constants */
    forget();
    if (numbers === null) { const n = X.salt_exports(); if (!U.length) see(); numbers = new Map(spoken(B.subarray(X.salt_answer(), X.salt_answer() + n)).split("\n").map((w, i) => [w.split(" ")[0], [i, +w.split(" ")[1]]])); }

    /* ---- handing over ---- */

    const word = (s, key) => {
      const all = key ? labels : texts;
      let n = all.get(s);
      if (n === undefined) {
        /* most are a code or a day, written here letter by letter: nothing is made for them */
        let l = s.length;
        if (l <= SHORT) {
          const p = X.salt_room(l);
          if (!U.length) see();
          for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c > 127) l = SHORT + 1; B[p + i] = c; }
        }
        if (l > SHORT) { const b = written(s), p = X.salt_room(l = b.length); if (!U.length) see(); B.set(b, p); }
        const a = X.salt_hold_text(l, key) >>> 0;
        if (!U.length) see();
        n = a >= 2 ** 31 ? a - 2 ** 31 : -a;
        all.set(s, n);
        spent += l;
        if (page !== null && !booking) extra.push(s);
      }
      return n;
    };
    /* what a value needs before it can be laid down: its twin, or its text's place. A getter read on the way may ask the engine in its turn, and
       that call uses the desk, so nothing is laid down until everything is ready */
    const ready = (v) => {
      switch (typeof v) {
        case "string": word(v, 0); return null;
        case "object": return v === null ? null : twin(v);
        case "function": return twin(v);
        case "symbol": case "bigint": return refuse("a " + typeof v);
        default: return null;
      }
    };
    const lay = (i, v, t) => {
      const j = seat + 2 * i;
      switch (typeof v) {
        case "number": D[j >> 1] = v; return;
        case "string": { const n = word(v, 0); U[j] = n < 0 ? -n : n; U[j + 1] = (n < 0 ? TEXT : ATOM) << 16; return; }
        case "undefined": case "boolean": U[j] = v === undefined ? 0 : v ? 3 : 2; U[j + 1] = WORD << 16; return;
        default: if (v === null) { U[j] = 1; U[j + 1] = WORD << 16; } else { U[j] = t.lo; U[j + 1] = t.tag << 16; }
      }
    };
    /** The twin of `x`, holding what `x` holds now. `t.path` is the call, by how deep it stands in others, that is on its way through `x`: met again
     *  by the same one, it is a cycle; by one a getter of its own asks, it is not. */
    const twin = (x) => {
      const t = at.get(x);
      return t === undefined || (t.gen !== gen && t.gen !== 0) ? send(x, null) : seen(x, t);
    };
    /* met in this call: numbered in the order the objects' brackets would open, the list of arguments being 1 */
    const meet = (x, t) => { t.turn = turn; t.num = ++met; if (objs !== null) objs.push(x); };
    const seen = (x, t) => {
      if (t.path === deep + 1) refuse("a cycle");
      if (t.turn === turn || (trusts && t.gen === 0 && !wary)) return t;
      if (t.keys === "function") { t.turn = turn; if (heard !== null) heard.push(x); return t; }
      if (t.keys === "date") { t.turn = turn; return Object.is(+x, t.vals) && Reflect.ownKeys(x).length === 0 ? t : send(x, t); }
      meet(x, t);
      if (t.own) return t;
      const was = t.path, up = under;
      t.path = deep + 1;
      if (wary && t.gen === 0) under = true;
      try { if (same(x, t)) return t; if (under) mine(x, t); return send(x, t); } finally { t.path = was; under = up; }
    };
    /* of a book held, what is not as it was sent is as the engine left it, or another hand has written there */
    const parts = (y) => (Array.isArray(y) ? y : y instanceof Set ? [...y] : (y instanceof Map ? [...y] : Object.entries(y)).flat(1));
    const mine = (x, t) => {
      const a = parts(x), b = parts(fill(blank(t.lo, t.tag), t.lo, t.tag));
      if (a.length !== b.length || !a.every((v, i) => Object.is(v, b[i]) || (isDate(v) && isDate(b[i]) && Object.is(+v, +b[i])))) throw new Strayed("engine: what was held for a stretch has been written to by another hand than the engine's");
    };
    /* whether the twin of what an object holds is still where it was */
    const kid = (v, k) => { const lo = k.lo; return (k.gen === gen || k.gen === 0 ? seen(v, k) : twin(v)).lo === lo; };
    /* whether an object holds what was last sent of it. Each object in it is looked at the same way, and sent into its own twin where it has changed */
    const same = (x, t) => {
      const { keys, vals, kids } = t;
      if (vals === null || t.tag === MORE) return false;
      if (t.tag === LIST) {
        const n = vals.length;
        if (x.length !== n) return false;
        for (let i = 0; i < n; i++) { const v = x[i]; if (!Object.is(v, vals[i]) || (v === undefined && !(i in x)) || (kids !== null && kids[i] && !kid(v, kids[i]))) return false; }
        return true;
      }
      /* `t.now` is the key on its way: a getter that asks for itself meanwhile answers undefined */
      const was = t.now;
      let i = 0;
      try {
        for (const k in x) {
          if (keys[i] !== k) return false;
          let v;
          if (k !== was) { t.now = k; v = x[k]; t.now = was; }
          if (t.vals === null || !Object.is(v, t.vals[i]) || (t.kids !== null && t.kids[i] && !kid(v, t.kids[i]))) return false;
          i++;
        }
      } finally { t.now = was; }
      return i === keys.length;
    };
    const bare = (x, own) => { if (Reflect.ownKeys(x).length !== own) refuse("a list with a hole, or a key of its own on what has none"); };
    const send = (x, t) => {
      const fresh = t === null;
      if (fresh) at.set(x, t = { lo: 0, tag: 0, gen: booking ? 0 : gen, turn: 0, num: 0, own: false, path: 0, now: null, keys: null, vals: null, kids: null });
      let keys = null, vals, a, n;
      sent++;
      if (t.gen === 0) edition++;
      if (typeof x === "function") {
        t.turn = turn;
        if (heard !== null) heard.push(x);
        t.no = fns.push(x) - 1;
        a = X.salt_hold_outside(t.no);
        keys = "function";
        vals = null;
        t.tag = MORE;
      } else if (Array.isArray(x)) {
        if (fresh) meet(x, t);
        n = x.length;
        vals = x.slice();
        bare(x, n + 1);
        for (let i = 0; i < n; i++) if (vals[i] === undefined && !(i in x)) refuse("a list with a hole");
        t.tag = LIST;
      } else if (plain(Object.getPrototypeOf(x))) {
        if (fresh) meet(x, t);
        keys = Object.keys(x);
        n = keys.length;
        vals = new Array(n);
        if (Reflect.ownKeys(x).length !== n) refuse("an object with a hidden key");
        const was = t.now;
        try { for (let i = 0; i < n; i++) { const k = keys[i]; if (k === "__proto__") refuse("a key named __proto__"); vals[i] = k === was ? undefined : x[t.now = k]; } } finally { t.now = was; }
        t.tag = THING;
      } else if (isDate(x)) {
        bare(x, 0);
        t.turn = turn;
        vals = +x;
        a = X.salt_hold_date(vals);
        keys = "date";
        t.tag = MORE;
      } else if (isSet(x) || isMap(x)) {
        if (fresh) meet(x, t);
        bare(x, 0);
        keys = isSet(x) ? "set" : "map";
        vals = keys === "set" ? [...x] : [...x].flat(1);
        n = vals.length;
        t.tag = MORE;
      } else refuse("an object that is not plain");
      let kids = null;
      if (a === undefined) {
        /* what it holds first: each may be laid down on the same desk */
        const was = t.path;
        t.path = deep + 1;
        try { for (let i = 0; i < n; i++) { const k = ready(vals[i]); if (k !== null) (kids ||= new Array(n).fill(null))[i] = k; } } finally { t.path = was; }
        const own = t.tag === THING ? n : 0;
        need(ARGS + own + n);
        for (let i = 0; i < own; i++) { const k = word(keys[i], 1), j = seat + 2 * (ARGS + i); U[j] = k; U[j + 1] = ATOM << 16; }
        for (let i = 0; i < n; i++) lay(ARGS + own + i, vals[i], kids !== null ? kids[i] : null);
        a = t.tag === THING ? X.salt_hold_object(n) : t.tag === LIST ? X.salt_hold_list(n) : X.salt_hold_pairs(n, keys === "map" ? 1 : 0);
      }
      if (!U.length) see();
      if (t.lo > floor) X.salt_become(t.tag, t.lo, a); else { t.lo = a; (booking ? book : near).set(a, x); }
      t.keys = keys;
      t.vals = vals;
      t.kids = kids;
      return t;
    };

    /* ---- what stands: a page's book, and what stands beside it ---- */

    /* the whole book looked over, and what has changed in it sent. Where nothing stands beside it, the book as it now is becomes what is kept */
    const look = () => {
      const was = sent;
      booking = true;
      trusts = false;
      try { for (const x of page.book()) if (x) twin(x); } finally { booking = false; trusts = true; }
      if (sent === was) return;
      if (near.size) { mixed = true; return; }
      level = X.salt_level();
      stood();
      base = top;
      lasting = U[seat + 3];
      if (!whole) whole = base - floor;
    };
    /* all of it let go */
    const drop = () => { X.salt_let_go(0); forget(); level = whole = 0; mixed = false; stood(); base = top; };
    /* all but the book let go; the book too where part of it lies above what goes, or where what it once held has come to more than itself */
    const back = () => {
      if (mixed || base - floor > 2 * whole + ROOM / 4 || !X.salt_let_go(level)) { drop(); return; }
      gen++;
      near = new Map();
      fns = [];
      for (const s of extra) { texts.delete(s); labels.delete(s); }
      extra = [];
      stood();
      if (!level) base = top;
    };
    const begin = () => {
      turn++;
      met = 1;
      if (page === null) {
        if (top - base > ROOM) drop();
        if (!due) { due = true; queueMicrotask(clear); }
        return;
      }
      const s = page.state(), m = page.memo();
      if (m === memo && top - base <= ROOM) { if (m !== null && s !== state) look(); } else {
        back();
        memo = m;
        trusts = false;
        /* what the page keeps in it is its own affair: the engine begins on an empty one */
        if (m) { look(); const lo = X.salt_hold_object(0); X.salt_own(THING, lo); near.set(lo, m); at.set(m, { lo, tag: THING, gen, turn: 0, num: 0, own: true, path: 0, now: null, keys: null, vals: null, kids: null }); }
      }
      state = s;
    };

    /* ---- reading back ---- */

    const bytes = (p, n) => {
      if (n > SHORT) return spoken(B.subarray(p, p + n));
      let s = "";
      for (let i = p; i < p + n; i++) { const c = B[i]; if (c > 127) return spoken(B.subarray(p, p + n)); s += String.fromCharCode(c); }
      return s;
    };
    const name = (id) => {
      let s = names[id];
      if (s === undefined) { const p = X.salt_atom(id) >>> 2; s = bytes(U[p], U[p + 1]); if (id < lasting) names[id] = s; }
      return s;
    };
    let news = null, copying = false;   /* the new objects of one answer, by where they lie: one it holds in two places is one object. copying: the caller's own are read as new ones too */
    /** The value whose bits lie at word `i`. */
    const value = (i) => {
      const hi = U[i + 1] >>> 16, lo = U[i];
      if (hi < WORD) return D[i >> 1];
      if (hi === WORD) return lo === 0 ? undefined : lo === 1 ? null : lo === 3;
      if (hi === ATOM) return name(lo);
      if (hi === TEXT) return bytes(lo + 16, U[lo >> 2]);
      const own = copying ? undefined : book.get(lo) || near.get(lo);
      if (own !== undefined && (lent === 0 || at.get(own).num <= lent)) return own;
      return (news !== null && news.get(lo)) || made(lo, hi);
    };
    /* an object the caller has not met. One that stands is its twin from now on, looked at like any other */
    const made = (lo, hi) => {
      const kind = hi === MORE ? U[lo >> 2] : 0;
      if (kind === 4) { if (U[(lo >> 2) + 2] === 1) return fns[U[(lo >> 2) + 1]]; refuse("a function cannot cross"); }
      const x = hi === LIST ? [] : hi === THING ? {} : kind === 3 ? new Date(D[(lo >> 3) + 1]) : kind === 1 ? new Set() : new Map();
      if (lo < top && !copying && lent === 0) { near.set(lo, x); at.set(x, { lo, tag: hi, gen, turn: 0, num: 0, own: false, path: 0, now: null, keys: null, vals: null, kids: null }); } else (news ||= new Map()).set(lo, x);
      if (kind !== 3) fill(x, lo, hi);
      return x;
    };
    const blank = (lo, hi) => (hi === LIST ? [] : hi === THING ? {} : U[lo >> 2] === 2 ? new Map() : new Set());
    /* what lies at an address, written into `x`, which holds nothing: a list's elements, an object's keys and values, a Set's or a Map's own */
    const fill = (x, lo, hi) => {
      const p = lo >> 2;
      if (hi === LIST) { const from = U[p] >> 2, n = U[p + 1]; for (let i = 0; i < n; i++) x.push(value(from + 2 * i)); }
      else if (hi === THING) { const k = U[p + 2] >> 2, from = k + U[p + 4], n = U[p + 3]; for (let i = 0; i < n; i++) x[name(U[k + i])] = value(from + 2 * i); }
      else for (let j = U[p + 1] >> 2, end = j + 4 * U[p + 2]; j < end; j += 4) {
        if (U[j + 1] >>> 16 === WORD && U[j] === 9) continue;   /* a place whose key was deleted */
        if (U[p] === 2) x.set(value(j), value(j + 2)); else x.add(value(j));
      }
      return x;
    };
    /* the caller's objects the call changed, each with what it now holds. Whatever comes of that, its twin is no longer what was sent */
    const left = () => {
      const n = X.salt_changed(), all = [];
      if (!U.length) see();
      seats = 0;
      need(4 * ARGS);
      for (let i = 0; i < n; i++) all.push([U[seat + 2 * i], U[seat + 2 * i + 1] >>> 16]);
      return all.map(([lo, hi]) => {
        const x = book.get(lo) || near.get(lo);
        at.get(x).vals = null;
        edition++;
        return [x, fill(blank(lo, hi), lo, hi)];
      });
    };

    /* ---- a call ---- */

    /* the engine asks one of the caller's functions: what it is handed, `n` values, lies on the desk, and there its answer goes */
    const called = (no, n) => {
      if (!U.length) see();
      let r;
      try {
        news = null;
        copying = U[seat + 2 * n] !== 0 && lent === 0;
        const a = [];
        try { for (let i = 0; i < n; i++) a.push(value(seat + 2 * i)); } finally { news = null; copying = false; }
        r = hear !== null ? hear(fns[no], a) : theirs(fns[no], a);
      } catch (e) { const text = thrown(e); oops = { text, e }; return "t" + text; }
      if (typeof r === "string") return "s" + r;
      try { const t = ready(r); lay(0, r, t); return "p"; } catch (e) { if (e instanceof WebAssembly.RuntimeError) over(); return "t\u0004" + thrown(e); }
    };
    /* what a function of the caller's gave is kept: a call then handed back asks it nothing twice */
    const theirs = (f, a) => {
      const q = { f, r: undefined, e: null };
      if (page === null) (asks ||= []).push(q);
      try { return q.r = f(...a); } catch (e) { q.e = { e }; throw e; }
    };
    /* the first `n` of the arguments, each ready to be laid */
    const hand = (args, n) => {
      const kids = new Array(n);
      try { for (let i = 0; i < n; i++) kids[i] = ready(args[i]); } catch (e) {
        if (e instanceof WebAssembly.RuntimeError) { over(); refuse("no memory left"); }
        /* nothing here throws of itself: a getter of the caller's did, or what was handed in is deeper than the runtime's own stack */
        if (page !== null || e instanceof NotCarried || e instanceof Strayed) throw e;
        throw Object.assign(new NotCarried("not carried: reading it threw: " + String((e && e.message) || e)), { getter: true });
      }
      return kids;
    };
    /* the export run on what has been handed over: 0 and 1 it answered, 2 it threw */
    const go = (no, args, kids, n) => {
      for (let i = 0; i < n; i++) lay(i, args[i], kids[i]);
      let how;
      try { how = X.salt_ask(no, n); } catch (e) { over(); throw new NotCarried("not carried: " + thrown(e)); }
      if (!U.length) see();
      top = U[seat + 2];
      if (page === null) lasting = U[seat + 3];
      news = null;
      if (how === 3 || faulty) { const why = how > 1 ? words().replace(/^\u0004/, "") : "a fault on the way"; over(); refuse(why); }
      return how;
    };
    /** `f` in a stretch of a Worker's work in which nothing but the engine writes into `things`: they are looked over whole here, what has changed in them is
     *  sent, and until `f` ends they are taken as they stand, for what the engine changes in them is in its twins already. What cannot cross is
     *  held of nothing, and each call then says so for itself. `guard`: they are looked at all the same, and what another hand has written throws. */
    const hold = (things, f, guard) => {
      if (trusts || deep > 0) return f();
      begin();
      deep++;
      booking = true;
      let held = true;
      try { hand(things, things.length); } catch (e) { if (!(e instanceof NotCarried)) throw e; held = false; } finally { booking = false; deep--; }
      trusts = held;
      wary = held && guard;
      try { return f(); } finally { trusts = wary = false; }
    };
    const loose = () => { trusts = wary = false; };
    const words = () => { const p = X.salt_answer(); return spoken(B.subarray(p, p + X.salt_answer_len())); };
    /* an instance grown too large answers no more than the call it is in */
    const closed = () => { if (--deep === 0 && X.salt_held() > MOST) over(); };
    /** One call, by the export's number, on the first `n` of `args`. */
    const ask = (no, args, n) => {
      if (deep === 0) begin(); else turn++;
      deep++;
      const was = asks, threw = oops;
      asks = oops = null;
      try {
        const how = go(no, args, hand(args, n), n);
        try {
          const lo = U[seat], hi = U[seat + 1], all = U[seat + 4] ? left() : null, text = how === 2 ? words() : null;
          /* the language's own refusal quotes the source, and what stands behind the loader has it to quote. Nothing has been written yet, and
             what will not be written to is known before anything is: the JavaScript body then meets it in its own place and its own words */
          if (page === null) {
            if (text !== null && !(oops !== null && oops.text === text) && KINDS.some(([c]) => text[0] === c)) refuse("the language's own refusal: " + text.slice(1));
            if (all !== null) for (const [x] of all) if (!Object.isExtensible(x)) refuse("a frozen object is changed");
          }
          if (all !== null) { for (const [x, now] of all) restore(x, now); U[seat] = lo; U[seat + 1] = hi; }
          if (text !== null) throw oops !== null && oops.text === text ? oops.e : error(text);
          return value(seat);
        } finally { news = null; if (how === 1) X.salt_asked(); }
      } catch (e) { if (asks !== null && e instanceof NotCarried) e.given = asks; throw e; } finally { asks = was; oops = threw; closed(); }
    };

    /* ---- BESIDE THE JAVASCRIPT (engine/wasm.mjs, at `both`): the same call, nothing of it written into the caller's own ---- */

    const beside = {
      /** The arguments handed over as they now stand. `objs` are the caller's objects in the order their brackets open, the list of arguments
       *  the first; `fns` the functions met. Closed by `end`. */
      lend: (args, n) => {
        begin();
        deep++;
        objs = [args];
        heard = [];
        sent = spent = 0;
        const kids = hand(args, n);
        lent = objs.length;
        return { args, n, kids, objs, fns: heard, met: lent, sent, spent };
      },
      /** What a function of the caller's gave the JavaScript body, handed over as it was given: the engine is given the same. */
      given: (r) => { if (typeof r !== "string") ready(r); return r; },
      /** The engine on the arguments as they were lent. `answer` speaks for the caller's functions. */
      run: (no, call, answer) => {
        hear = answer;
        const how = go(no, call.args, call.kids, call.n);
        try {
          const said = how === 2 ? words() : value(seat);
          return { threw: how === 2, said, left: U[seat + 4] ? left().filter(([x]) => at.get(x).num <= lent) : [] };
        } finally { news = null; if (how === 1) X.salt_asked(); }
      },
      end: () => { objs = heard = hear = null; lent = 0; closed(); },
      /** An argument's own number, or 0; a function's, or -1. */
      own: (x) => { const t = at.get(x); return t !== undefined && t.gen === gen && t.turn === turn && t.num <= lent ? t.num : 0; },
      fn: (f) => { const t = at.get(f); return t !== undefined && t.gen === gen ? t.no : -1; },
      /** What the caller's object held when it was lent, where it holds something else now; or null. One the engine changed is not asked about. */
      was: (x) => {
        const { keys, vals, kids, tag } = at.get(x);
        if (vals === null) return null;
        const old = vals.map((v, i) => (kids !== null && kids[i] && kids[i].keys === "date" ? new Date(kids[i].vals) : v));
        const is = (v, i) => Object.is(v, old[i]) || (old[i] instanceof Date && typeof v === "object" && v !== null && isDate(v) && Object.is(+v, +old[i]));
        const now = tag === LIST ? x : tag === THING ? Object.values(x) : keys === "set" ? [...x] : [...x].flat(1);
        if (now.length === old.length && old.every((__, i) => is(now[i], i)) && (tag !== THING || Object.keys(x).every((k, i) => k === keys[i]))) return null;
        return tag === LIST ? old : tag === THING ? Object.fromEntries(keys.map((k, i) => [k, old[i]])) : keys === "set" ? new Set(old) : new Map(old.flatMap((k, i) => (i % 2 ? [] : [[k, old[i + 1]]])));
      },
    };
    /* the edition a question would be answered of, where the book would be taken as it stands, and `x`, if any is named, is the book's; or 0 */
    const stands = (x) => (trusts && page.memo() === memo && page.state() === state && (x === undefined || at.get(x).gen === 0) ? edition : 0);
    const me = { ask, hold, loose, clear: drop, beside, exports: X, stands };
    return me;
  };

  /** An export's number and how many arguments it reads, by its name. */
  const exports = () => { road(); return numbers; };
  const ask = (no, args, n) => road().ask(no, args, n);
  /** A module's face on the page: its functions, each asked of the engine by its name, added to `own`, what is data or the clock. Most of what a
   *  page asks is one small question of every row there is, over and over: whose a code is, what a lot was paid. So what is asked of one word, of two,
   *  or of one object of the book while the book is taken as it stands, is asked once. The answer is kept unless it is an object, which the page may
   *  write in, or came of the clock or the zone. */
  const face = (mod, names, own) => {
    const NONE = {}, word = (v) => typeof v === "string" || v === undefined || v === null || typeof v === "boolean";
    for (const k of names) {
      let e = null, many = 0, rows = null, of = 0;
      const one = new Map(), two = new Map(), put = (args) => { if (e === null) e = exports().get(mod + "." + k); timed = false; return ask(e[0], args, e[1]); };
      const keep = (all, key, r) => { if (!timed && (typeof r !== "object" || r === null) && typeof r !== "function") all.set(key, r === undefined ? NONE : r); };
      const row = (a, args) => {
        const w = cur, now = w === null ? 0 : w.stands();
        if (now === 0) return put(args);
        if (now !== of) { rows = new WeakMap(); of = now; }
        const was = rows.get(a);
        if (was !== undefined) return was === NONE ? undefined : was;
        const r = put(args);
        if (cur === w && w.stands(a) === of) keep(rows, a, r);
        return r;
      };
      own[k] = function (a, b) {
        const n = arguments.length;
        if (n === 1 && typeof a === "object" && a !== null) return row(a, arguments);
        const all = n === 1 && word(a) ? one : n === 2 && word(a) && word(b) ? two.get(a) || two.set(a, new Map()).get(a) : null;
        if (all === null) return put(arguments);
        const key = n === 1 ? a : b, was = all.get(key);
        if (was !== undefined) return was === NONE ? undefined : was;
        const r = put(arguments);
        if (++many > 5000) { one.clear(); two.clear(); many = 0; } else keep(all, key, r);
        return r;
      };
    }
    return own;
  };
  /** `loose()`: the JavaScript has answered in the engine's place, and may have written where a book is held: from here it is looked at again. */
  return { ask, face, exports, hold: (things, f, guard) => road().hold(things, f, guard), loose: () => { if (cur !== null) cur.loose(); }, beside: () => road().beside, engine: () => road().exports, made: () => cur !== null };
}
