/* the Rust the translator writes, read into a tree and written again: a lexer, a parser and a printer for that much of the language and no more */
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
