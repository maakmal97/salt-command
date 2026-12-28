/* tools/rustform.mjs: THE RUST AS IT IS TO BE KEPT (R9 of docs/plan-engine-rust.html).
 *
 * tools/rustgen.mjs writes the JavaScript's own steps in Rust, one call after another. This says the same in fewer words: an object, a list and a
 * text as they are laid out (`obj!`, `list!`, `cat!`), what is asked of a value as its own method, a pattern's names together (`take!`), what a
 * module works out once beside its name. When the JavaScript goes, what stands here is the engine's source, so the form is settled while the
 * JavaScript is still beside it to say whether anything changed; and this file goes with the translator.
 *
 * Every step does the same thing in the same order. Each was held to the binary the plain text makes. */

/* ---------------------------------------------------------------- the Rust read
 * a lexer, a parser and a printer for as much of the language as the translator writes, and no more */
const RULES = [
  ["mark", /\/\*@(\d+):(\d+)\*\//y], ["doc", /\/\/[/!][^\n]*/y], ["com", /\/\/[^\n]*|\/\*[\s\S]*?\*\//y],
  ["str", /r(#*)"[\s\S]*?"\1|"(?:[^"\\]|\\[\s\S])*"/y], ["char", /'(?:[^'\\]|\\(?:u\{[0-9a-fA-F]+\}|x[0-9a-fA-F]{2}|.))'/y], ["life", /'[A-Za-z_]\w*/y],
  ["num", /\d[\d_]*(?:\.\d[\d_]*)?(?:e[+-]?\d+)?(?:_?[fiu]\d+|usize)?/y], ["id", /r#[A-Za-z_]\w*|[A-Za-z_]\w*/y],
  ["p", /::|->|=>|&&|\|\||==|!=|<=|>=|\+=|-=|\*=|\/=|\.\.=|\.\.|[^\s\w]/y],
];
export function lex(src) {
  const out = []; let i = 0;
  scan: while (i < src.length) {
    if (/\s/.test(src[i])) { i++; continue; }
    for (const [k, re] of RULES) { re.lastIndex = i; const m = re.exec(src); if (m) { out.push(k === "mark" ? { k, v: m[0], at: [+m[1], +m[2]], i } : { k, v: m[0], i }); i = re.lastIndex; continue scan; } }
    throw new Error("a letter not known: " + src.slice(i, i + 60));
  }
  return out;
}
const PREC = { "||": 1, "&&": 2, "==": 3, "!=": 3, "<": 3, ">": 3, "<=": 3, ">=": 3, ">>": 7, "+": 8, "-": 8, "*": 9, "/": 9, "%": 9 };
const BLOCKLIKE = new Set(["if", "for", "while", "loop", "block", "unsafe"]);
export class Parser {
  constructor(src) { this.src = src; this.t = lex(src); this.i = 0; }
  bad(why) { const x = this.t[this.i]; throw new Error(`${why} at: ${x ? this.src.slice(Math.max(0, x.i - 120), x.i) + " >>> " + this.src.slice(x.i, x.i + 120) : "the end"}`); }
  get at() { return this.t[this.i]; }
  is(v, n = 0) { const x = this.t[this.i + n]; return !!x && x.v === v && x.k !== "str" && x.k !== "char"; }
  eat(v) { if (!this.is(v)) this.bad(`wanted ${v}`); return this.t[this.i++]; }
  opt(v) { if (this.is(v)) { this.i++; return true; } return false; }
  name() { const x = this.at; if (!x || x.k !== "id") this.bad("wanted a name"); this.i++; return x.v; }
  marks() { const m = []; while (this.at?.k === "mark") m.push(this.t[this.i++].at); return m; }
  /* a type, as its text, up to a stop at its own depth */
  type(...stops) {
    let d = 0; const from = this.i;
    for (;;) {
      const x = this.at; if (!x) this.bad("a type without an end");
      if (d === 0 && x.k === "p" && stops.includes(x.v)) break;
      if (x.v === "<" || x.v === "(" || x.v === "[") d++; else if (x.v === ">" || x.v === ")" || x.v === "]") d--;
      this.i++;
    }
    return this.t.slice(from, this.i).map((x) => x.v).join(" ").replace(/ ?(::|<|>|\(|\)|\[|\]|,|;) ?/g, (m, p) => (p === "," || p === ";" ? p + " " : p)).replace(/& /g, "&").replace(/>->/g, "> ->").replace(/\)->/g, ") ->").replace(/\) ?\+/g, ") +").replace(/V\+/g, "V +").replace(/ $/, "");
  }
  file() { const out = []; while (this.at) out.push(this.item()); return out; }
  raw(end) { const from = this.at.i; while (!this.is(end)) this.i++; const to = this.t[this.i++]; return this.src.slice(from, to.i + to.v.length); }
  item() {
    const mk = this.marks(), x = this.at;
    if (!x) return { k: "end", mk };
    if (x.k === "doc" || x.k === "com") { this.i++; return { k: x.k, t: x.v, mk }; }
    if (x.v === "#") { const t = this.raw("]"); return { k: "raw", t, mk }; }
    if (x.v === "use" || (x.v === "pub" && this.is("type", 1)) || (x.v === "pub" && this.is("mod", 1))) return { k: "raw", t: this.raw(";"), mk };
    const pub = this.opt("pub");
    if (this.opt("const")) { const name = this.name(); this.eat(":"); const ty = this.type("="); this.eat("="); const e = this.expr(); this.eat(";"); return { k: "const", pub, name, ty, e, mk }; }
    if (this.opt("static")) { const mut = this.opt("mut"), name = this.name(); this.eat(":"); const ty = this.type("="); this.eat("="); const e = this.expr(); this.eat(";"); return { k: "static", pub, mut, name, ty, e, mk }; }
    if (this.is("fn")) return { ...this.fn(pub), mk };
    this.bad("an item not known");
  }
  fn(pub) {
    this.eat("fn"); const name = this.name(); let gen = "";
    if (this.is("<")) { const from = this.i; let d = 0; do { if (this.is("<")) d++; else if (this.is(">")) d--; this.i++; } while (d); gen = this.src.slice(this.t[from].i, this.t[this.i - 1].i + 1); }
    this.eat("("); const ps = [];
    while (!this.is(")")) { const mut = this.opt("mut"), n = this.name(); this.eat(":"); ps.push({ mut, name: n, ty: this.type(",", ")") }); this.opt(","); }
    this.eat(")");
    const ret = this.opt("->") ? this.type("{") : null;
    return { k: "fn", pub, name, gen, ps, ret, body: this.block() };
  }
  block() {
    this.eat("{"); const ss = [];
    while (!this.is("}")) { const s = this.stmt(); if (s) ss.push(s); }
    this.eat("}");
    return { k: "block", ss };
  }
  stmt() {
    const mk = this.marks(), x = this.at;
    if (x.k === "com" || x.k === "doc") { this.i++; return { k: "com", t: x.v, mk }; }
    if (this.is("}")) return mk.length ? { k: "none", mk } : null;
    if (this.opt("let")) {
      const mut = this.opt("mut"); let pat;
      if (this.is("(")) { const from = this.i; while (!this.is(")")) this.i++; this.i++; pat = this.t.slice(from, this.i).map((y) => y.v).join(" ").replace(/\( /g, "(").replace(/ \)/g, ")").replace(/ ,/g, ","); } else pat = this.name();
      const ty = this.opt(":") ? this.type("=", ";") : null, e = this.opt("=") ? this.expr() : null; this.eat(";");
      return { k: "let", mut, pat, ty, e, mk };
    }
    if (this.is("fn")) return { ...this.fn(false), mk };
    const e = this.expr(true);
    if (this.opt(";")) return { k: "semi", e, sc: true, mk };
    if (this.is("}")) return { k: "tail", e, mk };
    if (BLOCKLIKE.has(e.k)) return { k: "semi", e, mk };
    this.bad("a statement without an end");
  }
  expr(stmt) {
    const mk = this.marks(); let a;
    if (stmt && (this.is("if") || this.is("for") || this.is("while") || this.is("loop") || this.is("{") || this.is("unsafe") || this.at.k === "life")) a = this.primary(); else a = this.bin(1);
    for (const op of ["=", "+=", "-=", "*=", "/="]) if (this.is(op)) { this.i++; a = { k: "assign", op, a, b: this.expr() }; break; }
    if (mk.length) a = { ...a, mk: [...mk, ...(a.mk || [])] };
    return a;
  }
  bin(min) {
    let a = this.unary();
    for (;;) {
      if (this.is("as")) { this.i++; a = { k: "cast", e: a, ty: this.name() }; continue; }
      const two = this.is(">") && this.is(">", 1) && this.t[this.i + 1].i === this.at.i + 1, w = two ? ">>" : this.at?.v, p = this.at?.k === "p" ? PREC[w] : 0;
      if (!p || p < min) return a;
      const op = w; this.i += two ? 2 : 1; a = { k: "bin", op, a, b: this.bin(p + 1) };
    }
  }
  unary() {
    const mk = this.marks(); let a;
    if (this.opt("!")) a = { k: "un", op: "!", e: this.unary() }; else if (this.opt("-")) a = { k: "un", op: "-", e: this.unary() }; else if (this.opt("*")) a = { k: "un", op: "*", e: this.unary() };
    else if (this.opt("&")) a = { k: "un", op: this.opt("mut") ? "&mut " : "&", e: this.unary() };
    else a = this.post(this.primary());
    return mk.length ? { ...a, mk: [...mk, ...(a.mk || [])] } : a;
  }
  args(end) { const out = []; while (!this.is(end)) { out.push(this.expr()); if (!this.opt(",")) break; } this.eat(end); return out; }
  post(a) {
    for (;;) {
      if (this.is(".")) { this.i++; const x = this.t[this.i++]; if (x.k === "num") { a = { k: "field", o: a, n: x.v }; continue; } if (this.opt("(")) a = { k: "meth", o: a, m: x.v, a: this.args(")") }; else a = { k: "field", o: a, n: x.v }; continue; }
      if (this.is("(")) { this.i++; a = { k: "call", f: a, a: this.args(")") }; continue; }
      if (this.is("[")) { this.i++; const i = this.expr(); if (this.opt("..")) { this.eat("]"); a = { k: "from", o: a, i }; continue; } this.eat("]"); a = { k: "index", o: a, i }; continue; }
      return a;
    }
  }
  primary() {
    const x = this.at;
    if (x.k === "num") { this.i++; return { k: "num", t: x.v }; }
    if (x.k === "str") { this.i++; return { k: "str", t: x.v }; }
    if (x.k === "char") { this.i++; return { k: "char", t: x.v }; }
    if (x.k === "life") {
      this.i++; this.eat(":"); const e = this.primary(); return { ...e, lab: x.v };
    }
    if (x.v === "(") { this.i++; if (this.opt(")")) return { k: "tup", a: [] }; const e = this.expr(); if (this.opt(")")) return e; this.eat(","); return { k: "tup", a: [e, ...this.args(")")] }; }
    if (x.v === "[") { this.i++; if (this.opt("]")) return { k: "arr", a: [] }; const e = this.expr(); if (this.opt(";")) { const n = this.expr(); this.eat("]"); return { k: "rep", v: e, n }; } if (this.opt("]")) return { k: "arr", a: [e] }; this.eat(","); return { k: "arr", a: [e, ...this.args("]")] }; }
    if (x.v === "{") return this.block();
    if (x.v === "|" || x.v === "||" || x.v === "move") return this.closure();
    if (x.k !== "id") this.bad("an expression not known");
    if (this.opt("if")) {
      let c;
      if (this.opt("let")) { this.eat("Some"); this.eat("("); const n = this.name(); this.eat(")"); this.eat("="); c = { k: "some", n, e: this.bin(1) }; } else c = this.expr();
      const t = this.block(); let e = null;
      if (this.opt("else")) e = this.is("if") ? this.primary() : this.block();
      return { k: "if", c, t, e };
    }
    if (this.opt("for")) { const mut = this.opt("mut"), pat = this.name(); this.eat("in"); const it = this.expr(); return { k: "for", mut, pat, it, body: this.block() }; }
    if (this.opt("while")) { const c = this.expr(); return { k: "while", c, body: this.block() }; }
    if (this.opt("loop")) return { k: "loop", body: this.block() };
    if (this.opt("unsafe")) return { k: "unsafe", body: this.block() };
    if (this.opt("return")) return { k: "ret", e: this.is(";") || this.is("}") ? null : this.expr() };
    if (this.is("break") || this.is("continue")) { this.i++; return { k: x.v, lab: this.at.k === "life" ? this.t[this.i++].v : null }; }
    let t = this.name();
    if (this.is("!") && this.is("(", 1)) {
      this.i += 2;
      if (t === "s" || t === "key") { const w = this.at; if (w.k !== "str") this.bad("a word that is no text"); this.i++; this.eat(")"); return { k: t === "s" ? "word" : "key", t: w.v }; }
      return { k: "mac", name: t, a: this.args(")") };
    }
    while (this.is("::")) { this.i++; t += "::" + this.name(); }
    return { k: "path", t };
  }
  closure() {
    const move = this.opt("move"), ps = [];
    if (!this.opt("||")) { this.eat("|"); while (!this.is("|")) { const mut = this.opt("mut"), name = this.name(), ty = this.opt(":") ? this.type(",", "|") : null; ps.push({ mut, name, ty }); this.opt(","); } this.eat("|"); }
    const ret = this.opt("->") ? this.type("{") : null;
    return { k: "closure", move, ps, ret, body: ret ? this.block() : this.expr() };
  }
}

/* ---- written again ---- */
export const LEVEL = { bin: 0, un: 11, cast: 10, assign: 0, if: 0, block: 0, closure: 0, ret: 0, break: 0, continue: 0, for: 0, while: 0, loop: 0, unsafe: 0 };
export class Printer {
  /* `hooks.over(node)` the text to stand over a statement, a field or an element, `hooks.after(node)` what stands at its end, on its line */
  constructor(hooks = {}) { this.h = hooks; }
  level(n) { return n.k === "bin" ? PREC[n.op] : LEVEL[n.k] ?? 12; }
  e(n, min = 0) { const t = this.text(n); return this.level(n) < min ? `(${t})` : t; }
  list(a) { return a.map((x) => this.e(x)).join(", "); }
  text(n) {
    if (this.h.meet) this.h.meet(n);
    switch (n.k) {
      case "num": case "str": case "char": case "path": return n.t;
      case "word": return `s!(${n.t})`;
      case "key": return `key!(${n.t})`;
      case "mac": return `${n.name}!(${this.list(n.a)})`;
      case "call": return `${this.e(n.f, 12)}(${this.list(n.a)})`;
      case "meth": return `${this.e(n.o, 12)}.${n.m}(${this.list(n.a)})`;
      case "field": return `${this.e(n.o, 12)}.${n.n}`;
      case "index": return `${this.e(n.o, 12)}[${this.e(n.i)}]`;
      case "from": return `${this.e(n.o, 12)}[${this.e(n.i)}..]`;
      case "un": return n.op + this.e(n.e, 11);
      case "bin": { const p = PREC[n.op], cmp = p === 3; let a = this.e(n.a, cmp ? p + 1 : p); if (n.op === "<" && n.a.k === "cast") a = `(${a})`; return `${a} ${n.op} ${this.e(n.b, p + 1)}`; }
      case "cast": return `${this.e(n.e, 11)} as ${n.ty}`;
      case "assign": return `${this.e(n.a, 12)} ${n.op} ${this.e(n.b)}`;
      case "arr": return `[${this.list(n.a)}]`;
      case "rep": return `[${this.e(n.v)}; ${this.e(n.n)}]`;
      case "tup": return `(${this.list(n.a)}${n.a.length === 1 ? "," : ""})`;
      case "if": return `if ${n.c.k === "some" ? `let Some(${n.c.n}) = ${this.e(n.c.e, 3)}` : this.e(n.c)} ${this.block(n.t)}${n.e ? ` else ${n.e.k === "if" ? this.text(n.e) : this.block(n.e)}` : ""}`;
      case "block": return `${n.lab ? n.lab + ": " : ""}${this.block(n)}`;
      case "unsafe": return `unsafe ${this.block(n.body)}`;
      case "for": return `${n.lab ? n.lab + ": " : ""}for ${n.mut ? "mut " : ""}${n.pat} in ${this.e(n.it)} ${this.block(n.body)}`;
      case "while": return `${n.lab ? n.lab + ": " : ""}while ${this.e(n.c)} ${this.block(n.body)}`;
      case "loop": return `${n.lab ? n.lab + ": " : ""}loop ${this.block(n.body)}`;
      case "ret": return n.e ? `return ${this.e(n.e)}` : "return";
      case "break": case "continue": return n.k + (n.lab ? " " + n.lab : "");
      case "closure": return `${n.move ? "move " : ""}|${n.ps.map((p) => (p.mut ? "mut " : "") + p.name + (p.ty ? ": " + p.ty : "")).join(", ")}|${n.ret ? ` -> ${n.ret} ${this.block(n.body.k === "block" ? n.body : { k: "block", ss: [{ k: "tail", e: n.body }] })}` : " " + this.e(n.body)}`;
      default: if (this.h.text) { const t = this.h.text(n, this); if (t !== undefined) return t; } throw new Error("not written: " + n.k);
    }
  }
  block(n) { return n.ss.length ? `{\n${n.ss.map((s) => this.stmt(s)).join("\n")}\n}` : "{}"; }
  stmt(s) {
    const t = this.stmtText(s);
    return (this.h.over ? this.h.over(s) : "") + t + (this.h.after ? this.h.after(s) : "");
  }
  stmtText(s) {
    if (this.h.meet) this.h.meet(s);
    switch (s.k) {
      case "com": return s.t;
      case "none": return "";
      case "let": return `let ${s.mut ? "mut " : ""}${s.pat}${s.ty ? ": " + s.ty : ""}${s.e ? " = " + this.e(s.e) : ""};`;
      case "semi": return this.e(s.e) + (s.sc || !BLOCKLIKE.has(s.e.k) ? ";" : "");
      case "tail": return this.e(s.e);
      case "fn": return this.fn(s);
      default: if (this.h.text) { const t = this.h.text(s, this); if (t !== undefined) return t; } throw new Error("a statement not written: " + s.k);
    }
  }
  fn(f) { return `${f.pub ? "pub " : ""}fn ${f.name}${f.gen}(${f.ps.map((p) => `${p.mut ? "mut " : ""}${p.name}: ${p.ty}`).join(", ")})${f.ret ? " -> " + f.ret : ""} ${this.block(f.body)}`; }
  item(x) {
    if (this.h.meet) this.h.meet(x);
    switch (x.k) {
      case "end": return "";
      case "raw": case "doc": case "com": return x.t;
      case "const": return `${x.pub ? "pub " : ""}const ${x.name}: ${x.ty} = ${this.e(x.e)};`;
      case "static": return `${x.pub ? "pub " : ""}static ${x.mut ? "mut " : ""}${x.name}: ${x.ty} = ${this.e(x.e)};`;
      case "fn": return this.fn(x);
      default: if (this.h.text) { const t = this.h.text(x, this); if (t !== undefined) return t; } throw new Error("an item not written: " + x.k);
    }
  }
}
/* every node of a tree under `n`, its own first; `f` may answer another node in its place, met after what is under it */
export function kids(n) {
  switch (n.k) {
    case "call": return [["f"], ["a", 1]]; case "meth": return [["o"], ["a", 1]]; case "field": return [["o"]]; case "index": case "from": return [["o"], ["i"]];
    case "un": case "cast": return [["e"]]; case "bin": case "assign": return [["a"], ["b"]]; case "arr": case "tup": case "mac": return [["a", 1]]; case "rep": return [["v"], ["n"]];
    case "if": return [["c"], ["t"], ["e"]]; case "some": return [["e"]]; case "block": return [["ss", 1]]; case "unsafe": case "loop": case "fn": case "closure": return [["body"]];
    case "for": return [["it"], ["body"]]; case "while": return [["c"], ["body"]]; case "ret": case "semi": case "tail": case "let": case "const": case "static": case "table": return [["e"]];
    case "obj": return [["fs", 1]]; case "f": return [["v"], ["ck"]]; case "list": case "cat": return [["a", 1]]; case "spread": return [["e"]]; case "take": return [["e"], ["ns", 1]]; case "tn": return [["def"]];
    default: return [];
  }
}
export function rewrite(n, f) {
  if (!n) return n;
  const m = { ...n };
  for (const [key, many] of kids(n)) if (m[key]) m[key] = many ? m[key].map((x) => rewrite(x, f)).filter(Boolean) : rewrite(m[key], f);
  return f(m);
}
export function visit(n, f) { if (!n) return; if (f(n) === false) return; for (const [key, many] of kids(n)) if (n[key]) { if (many) n[key].forEach((x) => visit(x, f)); else visit(n[key], f); } }

/* ---------------------------------------------------------------- the steps */
const P = (t) => ({ k: "path", t }), isP = (n, t) => !!n && n.k === "path" && n.t === t, isC = (n, t) => !!n && n.k === "call" && isP(n.f, t);
const M = (o, m, ...a) => ({ k: "meth", o: o.k === "un" && o.table ? marked(o.e, o) : o, m, a }), isT = (x) => typeof x === "string" && /^t_\d+$/.test(x);
const marked = (to, from) => (from?.mk?.length ? { ...to, mk: [...from.mk, ...(to.mk || [])] } : to);
const bareOf = (n) => { const { mk, ...r } = n; return r; };
/* a figure or a yes/no goes in where a value does */
const free = (n) => (isC(n, "V::num") || isC(n, "V::bool") ? marked(n.a[0], n) : n.k === "mac" && n.name === "val" ? marked(n.a[0], n) : n);
const freeEnd = (c) => (c.k === "closure" && !c.ps.length ? { ...c, body: free(c.body) } : c);
const refd = (n) => (n.k === "un" && n.op === "&" && n.e.k === "arr" ? n.e.a : null);
const keyName = (n) => (n.k === "path" && n.t.startsWith("k::") ? n.t.slice(3) : n.k === "key" ? n.t : null);
const bad = (why, n) => { throw new Error(why + ": " + new Printer({ text: (x) => `<${x.k}>` }).e(n).slice(0, 300)); };

/* ---- what is said twice, once ---- */
function logic(n) {
  if (n.k === "un" && n.op === "!" && n.e.k === "un" && n.e.op === "!") return marked(n.e.e, n);
  if (n.k === "bin" && n.op === "&&" && isP(n.a, "true")) return n.b;
  if (n.k === "if" && isP(n.c, "true") && n.e?.k === "block" && n.t.ss.length === 1 && n.t.ss[0].k === "tail") return n.t.ss[0].e;
  if (n.k === "if" && n.e?.k === "block" && !n.e.lab && n.e.ss.length === 1 && n.e.ss[0].k === "tail" && n.e.ss[0].e.k === "if") return { ...n, e: marked(n.e.ss[0].e, n.e.ss[0]) };
  return n;
}
/* ---- objects, lists and texts as they are laid out ---- */
function literals(n) {
  const field = (key, v) => ({ k: "f", key, v: free(bareOf(v)), mk: v.mk });
  if (isC(n, "js::objects::lit")) { const ks = refd(n.a[0]).map(keyName), vs = refd(n.a[1]); return { k: "obj", fs: ks.map((w, i) => field(w, vs[i])), how: "lit" }; }
  if (isC(n, "js::objects::new") && n.a[0].t === "0") return { k: "obj", fs: [] };
  if (isC(n, "js::arrays::new") && n.a[0].t === "0") return { k: "list", a: [] };
  if (isC(n, "js::arrays::of") && refd(n.a[0])) return { k: "list", a: refd(n.a[0]).map(free) };
  if (isC(n, "js::arrays::listed")) return { k: "list", spread: true, a: [{ k: "spread", e: n.a[0] }] };
  if (isC(n, "js::cat")) return { k: "cat", a: refd(n.a[0]).map(free) };
  if (n.k !== "block" || n.lab || n.ss.length < 2 || n.ss[0].k !== "let" || !isT(n.ss[0].pat)) return n;
  const o = n.ss[0].pat, e = n.ss[0].e, last = n.ss[n.ss.length - 1];
  if (last.k !== "tail" || !isP(last.e, o)) return n;
  const mid = n.ss.slice(1, -1);
  if (isC(e, "js::objects::new") || isC(e, "js::objects::copy") || (e.k === "obj" && !e.fs.length)) {
    const fs = isC(e, "js::objects::copy") ? [{ k: "spread", e: bareOf(e.a[0]), mk: e.a[0].mk }] : [], want = isC(e, "js::objects::copy") ? +e.a[1].t + 1 : +e.a[0].t;
    for (let i = 0; i < mid.length; i++) {
      const s = mid[i];
      if (s.k === "let") {   /* a key worked out */
        const put = mid[++i];
        if (s.e.k !== "meth" || s.e.m !== "text" || !isC(put.e, "js::put") || !isP(put.e.a[1], s.pat)) return n;
        fs.push({ k: "f", ck: free(s.e.o), v: free(put.e.a[2]), mk: s.mk }); continue;
      }
      const c = s.e;
      if (s.k !== "semi" || !isP(c.a?.[0], o)) return n;
      if (isC(c, "js::objects::set")) fs.push({ k: "f", key: keyName(c.a[1]), v: free(c.a[2]), mk: s.mk });
      else if (isC(c, "js::objects::assign")) fs.push({ k: "spread", e: c.a[1], mk: s.mk }); else return n;
    }
    if (fs.length !== want) bad("an object of another size", n);
    return { k: "obj", fs, how: "set" };
  }
  if (isC(e, "js::arrays::new")) {
    const a = [];
    for (const s of mid) { const c = s.e; if (s.k !== "semi" || !isP(c.a?.[0], o)) return n; if (isC(c, "js::arrays::push")) a.push(marked(free(c.a[1]), s)); else if (isC(c, "js::arrays::extend")) a.push({ k: "spread", e: c.a[1], mk: s.mk }); else return n; }
    if (a.length !== +e.a[0].t) bad("a list of another size", n);
    return { k: "list", spread: true, a };
  }
  return n;
}
/* ---- what is asked of a value, as its own ---- */
const PLAIN = {
  "js::at": "at", "js::nth": "nth", "js::is_n": "is_n", "js::on": "on", "js::drop_key": "delete", "js::objects::has": "has", "js::finite": "finite", "js::is_object": "is_object", "js::key_of": "key",
  "js::objects::keys_of": "keys", "js::objects::values_of": "values", "js::objects::entries_of": "entries", "js::funcs::call": "call",
  "js::arrays::length": "len", "js::arrays::map": "map", "js::arrays::filter": "filter", "js::arrays::some": "some", "js::arrays::every": "every", "js::arrays::find": "find", "js::arrays::find_index": "find_index",
  "js::arrays::for_each": "for_each", "js::arrays::for_each_placed": "for_each_placed", "js::arrays::reduce_n": "sum", "js::arrays::flat_map": "flat_map", "js::arrays::sort": "sort", "js::arrays::sort_text": "sort_text",
  "js::arrays::join": "join", "js::arrays::slice": "slice", "js::arrays::concat": "concat", "js::arrays::Iter::of": "iter",
};
const LAST = { "js::objects::set": "set", "js::put": "put", "js::same": "same", "js::lt": "lt", "js::gt": "gt", "js::le": "le", "js::ge": "ge", "js::arrays::push_to": "push", "js::arrays::reduce": "reduce", "js::arrays::includes": "includes", "js::arrays::index_of": "index_of" };
const TEXTS = { "js::text::trim": "trim", "js::text::split": "split", "js::text::lower": "lower", "js::text::upper": "upper", "js::text::starts": "starts" };
const MAYBE = { "js::or": "or", "js::and": "and", "js::nn": "nn", "js::given": "given" };
function methods(n) {
  if (n.k !== "call" || n.f.k !== "path") return n;
  const f = n.f.t, [o, ...a] = n.a;
  if (Object.hasOwn(PLAIN, f)) return M(o, PLAIN[f], ...a);
  if (Object.hasOwn(LAST, f)) return M(o, LAST[f], ...a.slice(0, -1), free(a[a.length - 1]));
  if (Object.hasOwn(MAYBE, f)) return M(o, MAYBE[f], freeEnd(a[0]));
  if (f === "js::add") return { ...n, a: n.a.map(free) };
  if (f === "js::or0" && o.k === "meth" && o.m === "n") return M(o.o, "n0");
  if ((f === "js::fix" || f === "js::fixed") && isC(o, "js::figure") && isP(o.a[1], "k::toFixed")) return M(o.a[0], f.slice(4), ...a);
  const own = (x) => (isC(x, "js::own") ? x.a[0] : x);
  if (Object.hasOwn(TEXTS, f)) return M(own(o), TEXTS[f], ...a);
  if (f === "js::regex::replace") return M(own(n.a[2]), "replace", n.a[0], n.a[1], n.a[3]);
  return n;
}
/* ---- a function handed straight over says no more than its names ---- */
function closures(n) {
  if (n.k === "un" && n.op === "&" && n.e.k === "closure") {
    const c = n.e, body = c.body.k === "block" && !c.body.lab && c.body.ss.length === 1 && c.body.ss[0].k === "tail" ? marked(c.body.ss[0].e, c.body.ss[0]) : c.body;
    return { ...n, e: { ...c, ps: c.ps.map((p) => ({ ...p, ty: null })), ret: null, body } };
  }
  if (isC(n, "js::tidy")) return { ...n, a: [{ ...n.a[0], ret: null }] };
  return n;
}
function lets(n) { return n.k === "let" && n.ty && (n.ty === "V" || /^&Cell</.test(n.ty)) && n.e && !(n.e.k === "path" && n.e.t === "None") ? { ...n, ty: null } : n; }
/* ---- a function's last word is its answer ---- */
function tails(n) {
  const end = (b) => { if (b?.k !== "block" || !b.ss.length) return b; const s = b.ss[b.ss.length - 1]; return s.k === "semi" && s.e.k === "ret" && s.e.e ? { ...b, ss: [...b.ss.slice(0, -1), { k: "tail", e: s.e.e, mk: s.mk }] } : b; };
  if (n.k === "fn" || (n.k === "closure" && n.body.k === "block")) return { ...n, body: end(n.body) };
  return n;
}

/* how often a name is read under a node */
export function uses(n, name) { let c = 0; visit(n, (x) => { if (x.k === "path" && x.t === name) c++; if (x.k === "obj") for (const f of x.fs) if (f.short === name) c++; }); return c; }

/* ---- a pattern's names together ---- */
function takes(b, param) {
  /* one line of a pattern on `t`: what it names, or null */
  const read = (s, t, first) => {
    if (s.k !== "let" || s.mut || !s.e) return null;
    let e = s.e, def = null, ty = null;
    if (s.ty) return null;
    if (e.k === "meth" && e.m === "given") { def = e.a[0].body; e = e.o; }
    if (e.k === "meth" && e.m === "get" && e.a.length === 1) {
      const key = keyName(e.a[0]); if (!key || key.startsWith('"')) return null;
      if (isC(e.o, "js::must") && isP(e.o.a[0], t) && isP(e.o.a[1], "k::" + key)) return first ? { k: "tn", key, as: s.pat, def, mk: s.mk, must: true } : null;
      return isP(e.o, t) ? { k: "tn", key, as: s.pat, def, mk: s.mk } : null;
    }
    if (isC(e, "js::item") && isP(e.a[0], t) && !def) return { k: "tn", i: +e.a[1].t, as: s.pat, mk: s.mk };
    if (isC(e, "js::objects::without") && isP(e.a[0], t)) return { k: "tn", rest: refd(e.a[1]).map(keyName), as: s.pat, mk: s.mk };
    return null;
  };
  const run = (ss, from, t) => {
    const ns = []; let i = from;
    for (; i < ss.length; i++) { const x = read(ss[i], t, !ns.length); if (!x || (ns.length && (x.i === undefined) !== (ns[0].i === undefined))) break; ns.push(x); if (x.rest) { i++; break; } }
    return [ns, i];
  };
  const ok = (ns) => ns.length && (ns[0].i !== undefined ? ns.every((x, i) => x.i === i) : ns[0].must && ns.every((x, i) => !x.rest || JSON.stringify(x.rest) === JSON.stringify(ns.slice(0, i).map((y) => y.key))));
  const out = [];
  for (let i = 0; i < b.ss.length; i++) {
    const s = b.ss[i];
    if (param && i === 0) { const [ns, j] = run(b.ss, 0, param); if (ok(ns)) { out.push({ k: "take", e: P(param), ns: ns.map((x) => ({ ...x, mk: null })), mk: ns.flatMap((x) => x.mk || []) }); i = j - 1; continue; } }
    if (s.k === "let" && isT(s.pat) && !s.mut && s.e) {
      const [ns, j] = run(b.ss, i + 1, s.pat);
      if (ok(ns)) {
        const rest = { k: "block", ss: b.ss.slice(j) };
        if (!uses(rest, s.pat)) { out.push({ k: "take", e: s.e, ns: ns.map((x) => ({ ...x, mk: null })), mk: [...(s.mk || []), ...ns.flatMap((x) => x.mk || [])] }); i = j - 1; continue; }
      }
    }
    out.push(s);
  }
  return { ...b, ss: out };
}
function take(n) {
  if (n.k === "fn" || (n.k === "closure" && n.body.k === "block")) {
    let body = n.body;
    for (const p of n.ps) if (isT(p.name)) {
      /* under the region or the tidy a function may open first */
      const inner = body.ss.length === 1 && body.ss[0].k === "tail" && isC(body.ss[0].e, "js::tidy") ? "tidy" : null;
      if (inner) { const c = body.ss[0].e.a[0]; body = { ...body, ss: [{ ...body.ss[0], e: { ...body.ss[0].e, a: [{ ...c, body: takesIn(c.body, p.name) }] } }] }; } else body = takesIn(body, p.name);
    }
    return { ...n, body };
  }
  return n.k === "block" ? takes(n) : n;
}
function takesIn(b, t) {
  /* the pattern's lines may stand after others' (a region opened, another parameter's) */
  for (let i = 0; i < b.ss.length; i++) if (uses({ k: "block", ss: [b.ss[i]] }, t)) return { ...b, ss: [...b.ss.slice(0, i), ...takes({ k: "block", ss: b.ss.slice(i) }, t).ss] };
  return b;
}

/* ---- names for what the translator numbered, each function its own ---- */
function names(f) {
  if (f.k !== "fn") return f;
  const used = new Set(f.ps.map((p) => p.name));
  visit(f, (x) => { if (x.k === "path") used.add(x.t.split("::")[0]); if (x.k === "let") for (const w of x.pat.match(/\w+/g)) used.add(w); if (x.k === "closure") x.ps.forEach((p) => used.add(p.name)); if (x.k === "for") used.add(x.pat); if (x.k === "take") x.ns.forEach((y) => used.add(y.as)); if (x.k === "f" && x.key) used.add(x.key); if (x.k === "fn") { used.add(x.name); x.ps.forEach((p) => used.add(p.name)); } });
  const to = new Map(), fresh = (...ws) => { for (const w of ws) if (!used.has(w)) { used.add(w); return w; } const w = ws[ws.length - 1]; for (let i = 2; ; i++) if (!used.has(w + i)) { used.add(w + i); return w + i; } };
  const shape = (body, t) => { let r = null; visit(body, (x) => { if (x.k === "take" && isP(x.e, t)) r = x.ns[0].i !== undefined ? "pair" : "args"; }); return r; };
  visit(f, (x) => {
    if (x.k === "fn" || x.k === "closure") for (const p of x.ps) if (isT(p.name)) to.set(p.name, shape(x.body, p.name) === "pair" ? fresh("pair", "e") : x.k === "fn" ? fresh("args", "given") : fresh("x", "one"));
    if (x.k === "for" && isT(x.pat)) to.set(x.pat, shape(x.body, x.pat) === "pair" ? fresh("pair", "e") : fresh("x", "one"));
    if (x.k === "let") for (const w of x.pat.match(/\bt_\d+\b/g) || []) to.set(w, isC(x.e, "js::host::attempt") ? fresh("ok") : x.mut && isP(x.e, "None") ? fresh("out") : fresh("t"));
  });
  const nm = (w) => to.get(w) ?? w;
  return rewrite(f, (x) => {
    if (x.k === "path" && to.has(x.t)) return { ...x, t: to.get(x.t) };
    if (x.k === "let") return { ...x, pat: x.pat.replace(/\bt_\d+\b/g, nm) };
    if (x.k === "for") return { ...x, pat: nm(x.pat) };
    if (x.k === "fn" || x.k === "closure") return { ...x, ps: x.ps.map((p) => ({ ...p, name: nm(p.name) })) };
    return x;
  });
}
/* ---- a way out of the loop it stands in needs no name ---- */
function labels(f) {
  if (f.k !== "fn") return f;
  const far = new Set(), at = [];
  const walk = (n) => {
    if (!n) return;
    const loop = ["for", "while", "loop"].includes(n.k), box = n.k === "block" && n.lab;
    if (n.k === "closure" || n.k === "fn") { const was = at.splice(0); for (const [k, many] of kids(n)) many ? n[k].forEach(walk) : walk(n[k]); at.push(...was); return; }
    if ((n.k === "break" || n.k === "continue") && n.lab) { const top = at[at.length - 1]; if (!(top.lab === n.lab && top.loop)) far.add(n.lab); }
    if (loop || box) at.push({ lab: n.lab, loop });
    for (const [k, many] of kids(n)) if (n[k]) many ? n[k].forEach(walk) : walk(n[k]);
    if (loop || box) at.pop();
  };
  walk(f.body);
  const to = new Map(); let loops = 0, turns = 0;
  visit(f.body, (n) => { if (n.lab && far.has(n.lab) && !to.has(n.lab) && !["break", "continue"].includes(n.k)) to.set(n.lab, n.k === "block" ? "'turn" + (turns++ ? turns : "") : "'each" + (loops++ ? loops : "")); });
  return rewrite(f, (n) => (n.lab ? { ...n, lab: to.get(n.lab) || null } : n));
}
function paths(n) { if (n.k === "path") { const m = /^js::(arrays|dates|funcs|host|json|objects|regex|sets|text)::(.*)$/.exec(n.t); if (m) return { ...n, t: `${m[1]}::${m[2]}` }; } return n; }

/* ---- said the short way: x += y, a figure read where it stands, a block that holds nothing of its own ---- */
const OPS = new Set(["+", "-", "*", "/"]);
function plain(n) {
  if (n.k === "assign" && n.op === "=" && n.a.k === "path" && n.b.k === "bin" && OPS.has(n.b.op) && isP(n.b.a, n.a.t)) return { ...n, op: n.b.op + "=", b: n.b.b };
  if ((n.k === "closure" || n.k === "fn") && n.body.k === "block") {
    let ss = n.body.ss;
    const heads = [];
    for (const s of ss) { if (s.k === "let" && !s.mut && s.ty === "f64" && n.ps.some((p) => p.name === s.pat) && s.e.k === "meth" && s.e.m === "n" && isP(s.e.o, s.pat)) heads.push(s); else break; }
    let rest = { k: "block", ss: ss.slice(heads.length) }, left = [];
    for (const s of heads) { if (uses(rest, s.pat) === 1 && !within(rest, s.pat)) rest = rewrite(rest, (x) => (isP(x, s.pat) ? { ...s.e, mk: x.mk } : x)); else left.push(s); }
    if (left.length !== heads.length) {
      const body = { ...n.body, ss: [...left, ...rest.ss] };
      return { ...n, body: n.k === "closure" && !n.ret && body.ss.length === 1 && body.ss[0].k === "tail" ? marked(body.ss[0].e, body.ss[0]) : body };
    }
  }
  if (n.k === "block") {
    const ss = n.ss.flatMap((s, i) => (((s.k === "semi" && !s.sc) || (s.k === "tail" && i < n.ss.length - 1)) && s.e.k === "block" && !s.e.lab && !s.e.ss.some((x) => ["let", "fn", "take", "tail"].includes(x.k)) ? (s.e.ss.length ? [{ ...s.e.ss[0], mk: [...(s.mk || []), ...(s.e.ss[0].mk || [])] }, ...s.e.ss.slice(1)] : [{ k: "none", mk: s.mk }]) : [s]));
    return { ...n, ss };
  }
  return n;
}
/* whether a name is read inside a function made on the way: a figure read there is read each time */
function within(n, name) { let yes = false; visit(n, (x) => { if (x.k === "closure" && uses(x, name)) yes = true; if (["for", "while", "loop"].includes(x.k) && uses(x, name)) yes = true; }); return yes; }

/* ---- what a module works out once, beside its name ---- */
export function tablesOf(items) {
  const start = items.find((x) => x.k === "fn" && x.name === "start"), t = new Map();
  if (start) for (const s of start.body.ss) if (s.k === "semi" || s.k === "tail") { const u = s.e.k === "unsafe" ? s.e.body.ss : []; for (const a of u) if ((a.k === "semi" || a.k === "tail") && a.e.k === "assign" && /__$/.test(a.e.a.t)) t.set(a.e.a.t.slice(0, -2), a.e.b); }
  return t;
}
function tables(items, of, all) {
  const known = (t) => { const m = /^(?:(\w+)::)?(\w+)$/.exec(t); return !!m && (m[1] ? all.get(m[1])?.has(m[2]) : of.has(m[2])); };
  const read = (n) => rewrite(n, (x) => {
    if (x.k === "meth" && x.o.k === "un" && x.o.table) return { ...x, o: x.o.e };
    if (x.k === "call" && x.f.k === "path" && !x.a.length && known(x.f.t)) return { k: "un", op: "*", e: P(x.f.t), table: true, mk: x.mk };
    return x;
  });
  const bool = (n) => isP(n, "true") || isP(n, "false"), out = [];
  for (const it of items) {
    const w = it.k === "static" && /__$/.test(it.name) ? it.name.slice(0, -2) : null;
    if (w && of.has(w)) { out.push(bool(of.get(w)) ? { k: "const", pub: true, name: w, ty: "bool", e: of.get(w), mk: it.mk } : { k: "table", pub: true, name: w, e: read(of.get(w)), mk: it.mk }); continue; }
    if (it.k === "fn" && of.has(it.name)) { if (it.mk) out.push({ k: "end", mk: it.mk }); continue; }
    if (it.k === "fn" && it.name === "start") { const ts = [...of].filter(([, e]) => !bool(e)).map(([w]) => w); out.push({ ...it, body: { k: "block", ss: ts.length ? [{ k: "tail", e: { k: "call", f: P("js::fill"), a: [{ k: "un", op: "&", e: { k: "arr", a: ts.map((w) => ({ k: "un", op: "&", e: P(w) })) } }] } }] : [] } }); continue; }
    out.push(read(it));
  }
  return out.map((x) => rewrite(x, (y) => (y.k === "un" && y.table && [...all].some(([m, t]) => y.e.t.startsWith(m + "::") && bool(t.get(y.e.t.slice(m.length + 2))) || (y.k === "un" && y.table && bool(of.get(y.e.t)))) ? { ...y.e, mk: y.mk } : y)));
}

/** One module's items through every step in turn; `all` holds each module's tables (`tablesOf`), by its name. A mark (`mk`) stays with what takes its node's place. */
export function form(items, all = new Map(), mod = "") {
  return tables(items, all.get(mod) || new Map(), all).map((it) => {
    for (const f of [logic, literals, methods, closures, lets, tails, take, plain]) it = each(it, f);
    return each(labels(names(it)), paths);
  });
}
const each = (it, f) => rewrite(it, (m) => { const r = f(m); return r !== m && m.mk?.length && !(r.mk || []).some((x) => x[0] === m.mk[0][0] && x[1] === m.mk[0][1]) ? { ...r, mk: [...m.mk, ...(r.mk || [])] } : r; });

/* ---- written so that rustfmt can lay it out: a literal as a struct's, a macro as a call, each as wide as what it stands for. `flat`: a literal on one line ---- */
export class Writer extends Printer {
  constructor(hooks = {}, flat = false) { super(hooks); this.stand = new Map(); this.back = new Map(); this.nl = flat ? " " : "\n"; }
  key(t) {
    if (!t.startsWith('"')) return t;
    if (!this.stand.has(t)) { const n = this.stand.size.toString(36), w = ("q" + n + "zzzzzzzzzzzzzzzz").slice(0, Math.max(t.length, n.length + 1)); this.stand.set(t, w); this.back.set(w, t); }
    return this.stand.get(t);
  }
  each(a, f) { const flat = this.nl === " "; return a.map((x, i) => (this.h.over ? this.h.over(x) : "") + f(x) + (flat && i === a.length - 1 ? "" : ",") + (this.h.after ? this.h.after(x) : "")).join(this.nl); }
  text(n) {
    if (n.k === "un" && n.op === "&" && n.e.k === "closure") { if (this.h.meet) this.h.meet(n); return "&" + this.e(n.e); }
    if (["obj", "list", "cat", "spread"].includes(n.k) && this.h.meet) this.h.meet(n);
    if (n.k === "obj") {
      if (!n.fs.length) return "obj_ {}";
      let i = 0;
      const part = (x) => (x.k === "word" ? x.t : this.e(x)), said = this.each(n.fs, (f) => {
        if (f.k === "spread") return `_s${++i}: ${this.e(f.e)}`;
        if (f.ck) return `_k${++i}: (${part(f.ck)}, ${part(f.v)})`;
        return isP(f.v, f.key) ? f.key : `${this.key(f.key)}: ${part(f.v)}`;
      });
      return `obj_ {${this.nl}${said}${this.nl}}`;
    }
    if (n.k === "spread") return `..${this.e(n.e, 1)}`;
    const nl = this.nl === " " ? "" : this.nl, parts = () => this.each(n.a, (x) => (x.k === "word" ? x.t : this.e(x)));
    if (n.k === "list") return n.a.length ? `${n.spread ? "sprd_" : "lis"}([${nl}${parts()}${nl}])` : "lis([])";
    if (n.k === "cat") return `ca([${nl}${parts()}${nl}])`;
    return super.text(n);
  }
  item(x) {
    if (x.k !== "table") return super.item(x);
    if (this.h.meet) this.h.meet(x);
    return `${x.pub ? "pub " : ""}static ${x.name}: js::Table = js::Table::of(|| ${this.e(x.e)});`;
  }
  stmtText(s) {
    if (s.k !== "take") return super.stmtText(s);
    if (this.h.meet) this.h.meet(s);
    const part = (x) => (x.k === "word" ? x.t : this.e(x));
    if (s.ns[0].i !== undefined) return `take_(${this.e(s.e)}, [${s.ns.map((x) => x.as).join(", ")}]);`;
    return `take_(${[this.e(s.e), ...s.ns.map((x) => (x.rest ? ".." + x.as : (x.key === x.as ? x.key : `${x.key} as ${x.as}`) + (x.def ? " = " + part(free(x.def)) : "")))].join(", ")});`;
  }
}
/* and back, on what rustfmt has laid out */
export function unstand(src, back) {
  const t = lex(src), out = []; let at = 0; const drop = new Set(), stack = [];
  const put = (x, w) => { out.push(src.slice(at, x.i), w); at = x.i + x.v.length; };
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (x.k === "p" && "([{".includes(x.v)) stack.push({ i });
    if (x.k === "p" && ")]}".includes(x.v)) { const o = stack.pop(); if (o.mac) { put(x, ""); let j = i + 1; if (t[j]?.v === ")") { put(t[j], "]"); drop.add(j); const p = stack.pop(); if (!p.call) throw new Error("brackets"); i = j; } else if (t[j]?.v === "," && t[j + 1]?.v === ")") { put(t[j], ""); put(t[j + 1], "]"); stack.pop(); i = j + 1; } else throw new Error("a list's end"); } else if (o.key) put(x, ""); continue; }
    if (x.k !== "id") continue;
    if (x.v === "obj_") { put(x, "obj!"); continue; }
    if (x.v === "take_") { put(x, "take!"); continue; }
    if (x.v === "V" ) continue;
    if (["lis", "sprd_", "ca"].includes(x.v) && t[i + 1]?.v === "(" && t[i + 2]?.v === "[") { put(x, { lis: "list!", sprd_: "spread!", ca: "cat!" }[x.v]); put(t[i + 1], ""); stack.push({ i: i + 1, call: true }); stack.push({ i: i + 2, mac: true }); i += 2; continue; }
    if (back.has(x.v) && t[i + 1]?.v === ":") { put(x, back.get(x.v)); continue; }
    if (/^_s\d+$/.test(x.v) && t[i + 1]?.v === ":") { put(x, ".."); out.push(""); at = t[i + 2].i; i++; continue; }
    if (/^_k\d+$/.test(x.v) && t[i + 1]?.v === ":" && t[i + 2]?.v === "(") {
      /* `_k: (key, v)` is `[key]: v` */
      put(x, "["); at = t[i + 3].i; let d = 0, j = i + 3; for (; ; j++) { if ("([{".includes(t[j].v) && t[j].k === "p") d++; if (")]}".includes(t[j].v) && t[j].k === "p") d--; if (d === 0 && t[j].v === ",") break; }
      const head = src.slice(at, t[j].i); out.push(head, "]: "); at = t[j + 1].i; stack.push({ i, key: true }); i = j; continue;
    }
  }
  out.push(src.slice(at));
  return out.join("");
}

/* set in by its brackets, for a reader: this text is written by a tool until R9, and rustfmt lays it out when it is kept. A line stands one step
   in from the line that opened what it is in, and one that closes stands level with it */
function setIn(text) {
  const at = new Map(), open = []; let line = 0, from = 0, shuts = true;
  const turn = (to) => { for (; from < to; from++) if (text[from] === "\n") { line++; shuts = true; } };
  for (const x of lex(text)) {
    turn(x.i);
    if (x.k === "p" && ")]}".includes(x.v)) { const was = open.pop(); if (shuts) at.set(line, was); }
    else { shuts = false; if (!at.has(line)) at.set(line, open.length ? open[open.length - 1] + 1 : 0); }
    if (x.k === "p" && "([{".includes(x.v)) open.push(at.get(line));
    turn(x.i + x.v.length);
  }
  /* a line within a text of the code's own is left as it is */
  return text.split("\n").map((l, i) => (l && at.has(i) ? "    ".repeat(at.get(i)) + l : l)).join("\n");
}
/** What the translator made, each module of it in this form; the table of exports and the words are as they were. */
export function formed(files) {
  const read = new Map(), all = new Map(), mod = (p) => /\/port\/(\w+)\.rs$/.exec(p)?.[1];
  for (const [p, text] of files) { const m = mod(p); if (!m || m === "mod") continue; const items = new Parser(text).file(); read.set(p, items); all.set(m, tablesOf(items)); }
  for (const [p, items] of read) {
    const w = new Writer({}, true), out = [], small = (x) => ["raw", "const", "static", "table"].includes(x.k); let was = null;
    for (const x of form(items, all, mod(p))) { const t = w.item(x); if (!t) continue; out.push((was && was.k !== "doc" && !(small(was) && small(x)) ? "\n" : "") + t); was = x; }
    files.set(p, setIn(unstand(out.join("\n") + "\n", w.back)));
  }
  return files;
}
