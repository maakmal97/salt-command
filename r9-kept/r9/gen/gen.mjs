/* tools/rustgen.mjs: THE ENGINE'S JAVASCRIPT, WRITTEN IN RUST (R6 to R8 of docs/plan-engine-rust.html).
 *
 *   node tools/rustgen.mjs --sync     write engine-rs/src/port/*.rs and engine-rs/src/rt/words.rs from engine/*.mjs
 *   node tools/rustgen.mjs --check    refuse where either is not what the JavaScript says today (the gate and CI)
 *   node tools/rustgen.mjs --types    what each function's figures were proved to be
 *
 * WHY A TRANSLATOR. The Rust has to answer byte for byte what the JavaScript answers, in the branches no test reaches too, and until R9 a
 * change is still made in the JavaScript. So the Rust of these modules is generated, as the master's ENGINE block is: the source is
 * engine/<module>.mjs, its reasons stay beside it there, and a change there with no sync here is refused. At R9 the Rust becomes the source
 * and this file goes.
 *
 * WHAT IT WRITES. The same functions under the same names, in the language's own terms (engine-rs/src/rt): a value is `V`, and wherever it can
 * be PROVED that a value is a number or a yes/no the Rust holds an `f64` or a `bool`. Nothing is assumed: a proof is one of
 *   natural   every value the name is ever given is a number (a literal, arithmetic, `+x`, a call that answers numbers)
 *   demand    every use of the name reads it as a number, so reading it once, where it is given, is the same
 * WHAT IT REFUSES. A form it does not know, with the file and the line: never a guess. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module"; const ts = createRequire(process.env.TREE + "/package.json")("typescript");

const K = ts.SyntaxKind;
const ROOT = process.env.TREE;
/* in the order each needs the one before it */
export const MODULES = ["rules", "pinned", "expect", "oneoff", "rid", "sort", "pricing", "position", "snapshot", "book-inputs", "held", "vault-check", "stages", "apply"];
const rustMod = (m) => m.replace(/-/g, "_");

/* what engine-rs/src/rt/regex.rs reads of a pattern: with every class and every escape it knows taken out, nothing is left but plain letters,
   groups, alternatives, the two anchors and whole repeats */
const READS = /\[\^?(?:\\(?:[ds]|u[0-9a-fA-F]{4}|[^A-Za-z0-9])|[^\\\]\u0080-\uffff])*\]|\\(?:[ds]|u[0-9a-fA-F]{4}|[^A-Za-z0-9])/g;
const READABLE = /^(?!.*[*+?}][?])(?!.*\((?![?][:=]|[^?]|$))[^.\\[\]\u0080-\uffff]*$/;

class Refused extends Error {}
const mark = (n) => (n && typeof n.pos === "number" && n.pos >= 0 && n.getStart ? `/*@${n.getStart()}:${n.end}*/` : "");
const where = (n) => { const sf = n.getSourceFile(); const p = sf.getLineAndCharacterOfPosition(n.getStart()); return `${sf.fileName}:${p.line + 1}`; };
const refuse = (n, why) => { throw new Refused(`${where(n)}: ${why}: ${n.getText().slice(0, 140).replace(/\s+/g, " ")}`); };

/* ---------------------------------------------------------------- names and scopes */

class Sym {
  constructor(name, kind, decl, fn, mod) { Object.assign(this, { name, kind, decl, fn, mod, refs: [], writes: [], init: null, type: null, fnInfo: null, alias: null, level: false }); }
}
const isFn = (n) => n.kind === K.FunctionDeclaration || n.kind === K.FunctionExpression || n.kind === K.ArrowFunction;
const ASSIGN = new Set([K.EqualsToken, K.PlusEqualsToken, K.MinusEqualsToken, K.AsteriskEqualsToken, K.SlashEqualsToken]);
const strip = (n) => { while (n && n.kind === K.ParenthesizedExpression) n = n.expression; return n; };
const up = (n) => { let p = n.parent, c = n; while (p.kind === K.ParenthesizedExpression) { c = p; p = p.parent; } return [p, c]; };

/* one function: its parameters, what it answers, and where it stands */
class Fn {
  constructor(node, mod, outer) { Object.assign(this, { node, mod, outer, params: [], ret: null, sym: null, level: false, exported: false, asValue: false, calls: [], rec: false }); }
}

class Module {
  constructor(name, text) {
    this.name = name; this.rust = rustMod(name);
    this.sf = ts.createSourceFile(`engine/${name}.mjs`, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    this.exports = new Map();   /* name -> { sym } or { node } */
    this.imports = new Map();
    this.syms = []; this.fns = []; this.statements = []; this.object = null;
  }
}

function bindModule(M, all) {
  /* the body: an engine is `const X=(function(){ ... return {...}; })();`, the rest are plain modules */
  const top = M.sf.statements;
  const iife = top.find((s) => s.kind === K.VariableStatement && s.declarationList.declarations.length === 1
    && strip(s.declarationList.declarations[0].initializer)?.kind === K.CallExpression
    && isFn(strip(strip(s.declarationList.declarations[0].initializer).expression) || {}));
  const scope = { up: null, map: new Map(), fn: null };
  const outerScope = scope;
  M.scope = scope;
  for (const s of top) if (s.kind === K.ImportDeclaration) {
    const from = path.basename(s.moduleSpecifier.text, ".mjs"), c = s.importClause;
    const named = (local, name) => { const y = new Sym(local.text, "import", local, null, M); y.from = [from, name]; y.level = true; scope.map.set(local.text, y); };
    if (c.name) named(c.name, "default");
    if (c.namedBindings) for (const e of c.namedBindings.elements) named(e.name, (e.propertyName || e.name).text);
  }
  /* the last lines of a module under the switch hand its exports to it (engine/wasm.mjs `twin`): the loader's, not the engine's */
  const handed = (s) => s.kind === K.ExpressionStatement && strip(s.expression).kind === K.BinaryExpression && /^twin\(/.test(strip(strip(s.expression).right).getText());
  let body = top.filter((s) => s.kind !== K.ImportDeclaration && !handed(s)), root = null;
  if (iife) {
    M.object = iife.declarationList.declarations[0].name.text;
    root = strip(strip(iife.declarationList.declarations[0].initializer).expression);
    body = root.body.statements;
  }
  M.root = root;
  const enclosing = (n) => { for (let p = n.parent; p; p = p.parent) if (isFn(p)) return p === root ? null : p.fnInfo; return null; };
  M.enclosing = enclosing;

  const declare = (sc, id, kind, fn) => {
    const y = new Sym(id.text, kind, id, fn, M);
    y.level = fn === null; y.scope = sc;
    if (sc.map.has(id.text) && sc.map.get(id.text).kind !== "import") refuse(id, "declared twice in one scope");
    sc.map.set(id.text, y); M.syms.push(y); id.sym = y;
    return y;
  };
  const patternNames = (p, f) => { if (p.kind === K.Identifier) f(p); else for (const e of p.elements) if (e.kind !== K.OmittedExpression) patternNames(e.name, f); };
  const find = (sc, name) => { for (let s = sc; s; s = s.up) if (s.map.has(name)) return s.map.get(name); return null; };

  const hoist = (stmts, sc, fn) => {
    for (const s of stmts) {
      if (s.kind === K.FunctionDeclaration) { const y = declare(sc, s.name, "fn", fn); s.symDecl = y; }
      if (s.kind === K.VariableStatement) for (const d of s.declarationList.declarations) patternNames(d.name, (id) => {
        const y = declare(sc, id, s.declarationList.flags & ts.NodeFlags.Const || (fn === null && s.modifiers?.length) ? "const" : "let", fn);
        if (d.name === id) { y.init = d.initializer || null; y.bare = !d.initializer; } else y.pattern = d;
      });
    }
  };
  const fnScope = (node, sc) => {
    const outer = enclosing(node);
    const f = new Fn(node, M, outer);
    node.fnInfo = f; M.fns.push(f);
    const inner = { up: sc, map: new Map(), fn: f };
    for (const p of node.parameters) {
      const q = { node: p, rest: !!p.dotDotDotToken, def: p.initializer || null, sym: null, type: null };
      if (p.name.kind === K.Identifier) { q.sym = declare(inner, p.name, "param", f); q.sym.param = q; }
      else patternNames(p.name, (id) => { const y = declare(inner, id, "param", f); y.pattern = p; });
      f.params.push(q);
    }
    for (const p of node.parameters) { if (p.initializer) walk(p.initializer, inner, f); if (p.name.kind !== K.Identifier) walkPattern(p.name, inner, f); }
    if (node.body.kind === K.Block) { hoist(node.body.statements, inner, f); for (const s of node.body.statements) walk(s, inner, f); }
    else walk(node.body, inner, f);
    return f;
  };
  const walkPattern = (p, sc, fn) => { for (const e of p.elements) if (e.kind !== K.OmittedExpression) { if (e.initializer) walk(e.initializer, sc, fn); if (e.name.kind !== K.Identifier) walkPattern(e.name, sc, fn); } };
  const use = (id, sc) => {
    const y = find(sc, id.text);
    id.sym = y;
    if (y) y.refs.push(id);
    return y;
  };
  const walk = (n, sc, fn) => {
    if (!n) return;
    switch (n.kind) {
      case K.Identifier: use(n, sc); return;
      case K.PropertyAccessExpression: walk(n.expression, sc, fn); return;
      case K.PropertyAssignment: if (n.name.kind === K.ComputedPropertyName) walk(n.name.expression, sc, fn); walk(n.initializer, sc, fn); return;
      case K.ShorthandPropertyAssignment: use(n.name, sc); return;
      case K.FunctionDeclaration: { const f = fnScope(n, sc); f.sym = n.symDecl; n.symDecl.fnInfo = f; return; }
      case K.ArrowFunction: case K.FunctionExpression: fnScope(n, sc); return;
      case K.VariableDeclaration: walk(n.initializer, sc, fn); if (n.name.kind !== K.Identifier) walkPattern(n.name, sc, fn); return;
      case K.Block: { const s2 = { up: sc, map: new Map(), fn }; hoist(n.statements, s2, fn); for (const s of n.statements) walk(s, s2, fn); return; }
      case K.SwitchStatement: {
        walk(n.expression, sc, fn);
        const s2 = { up: sc, map: new Map(), fn };
        for (const c of n.caseBlock.clauses) hoist(c.statements, s2, fn);
        for (const c of n.caseBlock.clauses) { walk(c.expression, s2, fn); for (const s of c.statements) walk(s, s2, fn); }
        return;
      }
      case K.ForStatement: case K.ForOfStatement: {
        const s2 = { up: sc, map: new Map(), fn };
        const i = n.initializer;
        if (i && i.kind === K.VariableDeclarationList) for (const d of i.declarations) patternNames(d.name, (id) => { const y = declare(s2, id, i.flags & ts.NodeFlags.Const ? "const" : "let", fn); y.loop = n; if (n.kind === K.ForOfStatement) { y.pattern = d; y.each = d.name === id; } else y.init = d.initializer || null; });
        if (n.kind === K.ForOfStatement) { walk(n.expression, sc, fn); if (i.declarations[0].name.kind !== K.Identifier) walkPattern(i.declarations[0].name, s2, fn); }
        else { if (i) { if (i.kind === K.VariableDeclarationList) for (const d of i.declarations) walk(d.initializer, s2, fn); else walk(i, s2, fn); } walk(n.condition, s2, fn); walk(n.incrementor, s2, fn); }
        walk(n.statement, s2, fn);
        return;
      }
      case K.CatchClause: { const s2 = { up: sc, map: new Map(), fn }; if (n.variableDeclaration) declare(s2, n.variableDeclaration.name, "catch", fn); hoist(n.block.statements, s2, fn); for (const s of n.block.statements) walk(s, s2, fn); return; }
      default: ts.forEachChild(n, (c) => walk(c, sc, fn));
    }
  };
  hoist(body, scope, null);
  M.statements = [...body];
  for (const s of body) walk(s, scope, null);

  /* a name given a function and never given another is that function */
  for (const y of M.syms) {
    for (const r of y.refs) {
      const [p, c] = up(r);
      if (p.kind === K.BinaryExpression && ASSIGN.has(p.operatorToken.kind) && p.left === c) y.writes.push(p);
      if ((p.kind === K.PrefixUnaryExpression || p.kind === K.PostfixUnaryExpression) && (p.operator === K.PlusPlusToken || p.operator === K.MinusMinusToken)) y.writes.push(p);
    }
    const init = strip(y.init);
    if (init && isFn(init) && !y.writes.length) { y.fnInfo = init.fnInfo; init.fnInfo.sym = y; }
  }
  /* what it exports */
  const put = (name, e) => M.exports.set(name, e);
  if (root) {
    const ret = body.find((s) => s.kind === K.ReturnStatement);
    M.statements = M.statements.filter((s) => s !== ret);
    for (const p of strip(ret.expression).properties) {
      if (p.kind === K.ShorthandPropertyAssignment) put(p.name.text, { sym: p.name.sym });
      else if (p.kind === K.PropertyAssignment) put(p.name.text, strip(p.initializer).kind === K.Identifier ? { sym: strip(p.initializer).sym } : { node: strip(p.initializer) });
      /* what it hands on of a module that stays JavaScript's (engine/names.mjs) is no export of its own */
      else if (p.kind === K.SpreadAssignment && p.expression.sym?.kind === "import" && !MODULES.includes(p.expression.sym.from[0])) continue;
      else refuse(p, "an export in a form not known");
    }
  } else {
    for (const s of body) {
      const exp = ts.canHaveModifiers(s) && ts.getModifiers(s)?.some((m) => m.kind === K.ExportKeyword);
      if (exp && s.kind === K.FunctionDeclaration) put(s.name.text, { sym: s.symDecl });
      if (exp && s.kind === K.VariableStatement) for (const d of s.declarationList.declarations) patternNames(d.name, (id) => put(id.text, { sym: id.sym }));
      if (s.kind === K.ExportDeclaration) for (const e of s.exportClause.elements) { const from = (e.propertyName || e.name).text; put(e.name.text, { sym: find(scope, from) }); }
      if (s.kind === K.ExportAssignment) { const o = strip(s.expression); const y = o.sym; M.object = o.text; const lit = strip(y?.init); if (lit?.kind === K.ObjectLiteralExpression) { M.table = y; for (const p of lit.properties) if (p.kind === K.ShorthandPropertyAssignment) put(p.name.text, { sym: p.name.sym }); else put(p.name.text, { node: strip(p.initializer) }); } }
    }
    M.statements = M.statements.filter((s) => s.kind !== K.ExportDeclaration && s.kind !== K.ExportAssignment);
  }
  void outerScope; void all;
}

/* ---------------------------------------------------------------- what a value is
 * N a number (f64), B a yes/no (bool), U nothing at all (a function that answers none); every other is a `V`, and its letter says what is known of
 * it: arr obj text date set map fn re, or V for anything. null: nothing has been found out yet. */

const join = (a, b) => (a === null ? b : b === null ? a : a === b ? a : "V");
const held = (t) => t !== "N" && t !== "B" && t !== "U";
const ALWAYS = new Set(["arr", "obj", "date", "set", "map", "fn", "re"]);

/* the library's methods: what each answers, and what its callback is handed and must answer */
const CB = { map: [["V", "N"], "V"], flatMap: [["V", "N"], "V"], filter: [["V", "N"], "B"], some: [["V", "N"], "B"], every: [["V", "N"], "B"], find: [["V", "N"], "B"], findIndex: [["V", "N"], "B"],
  forEach: [["V", "N"], "U"], sort: [["V", "V"], "N"] };
/* every method the language gives a value: one the translation has no word for is refused when it is written, not when it runs */
const THEIRS = new Set([Array, String, Map, Set, Date, Number, Object, Function, RegExp].flatMap((C) => Object.getOwnPropertyNames(C.prototype)));
const METHOD = { map: "arr", flatMap: "arr", filter: "arr", sort: "arr", reverse: "arr", splice: "arr", split: "arr", some: "B", every: "B", find: "V", findIndex: "N", forEach: "U", join: "text",
  push: "N", pop: "V", shift: "V", includes: "B", indexOf: "N", toFixed: "text", toISOString: "text", getTime: "N", getUTCDay: "N", getUTCDate: "N", setUTCDate: "N", trim: "text", replace: "text",
  toLowerCase: "text", toUpperCase: "text", normalize: "text", padStart: "text", charAt: "text", charCodeAt: "N", startsWith: "B", endsWith: "B", test: "B", exec: "V", has: "B", get: "V", add: "set", set: "map",
  values: "arr", keys: "arr", entries: "arr", delete: "B", fill: "arr", hasOwnProperty: "B", toString: "text" };
const GLOBAL = { "Object.keys": "arr", "Object.values": "arr", "Object.entries": "arr", "Object.fromEntries": "obj", "Object.create": "obj", "Object.hasOwn": "B", "Object.defineProperty": "V", "Array.isArray": "B",
  "Array.from": "arr", "Number.isFinite": "B", "Number.isInteger": "B", "Number.isSafeInteger": "B", "JSON.parse": "V", "JSON.stringify": "V", "Date.parse": "N", "Date.now": "N" };
const PLAIN = { String: "text", Number: "N", Boolean: "B", isFinite: "B", isNaN: "B", structuredClone: "V" };
const LEVEL_GLOBALS = new Set(["Math", "Object", "Array", "JSON", "Number", "String", "Date", "Boolean", "Map", "Set", "WeakMap", "WeakSet", "Error", "BigInt", "Infinity", "NaN", "undefined", "isFinite", "isNaN", "structuredClone", "TypeError"]);
/* a site written by hand: the source text it stands for, whole, so an edit of one is refused until it is looked at again */
const SPECIAL = new Map([
  [`"t" + String(h % (10n ** 16n)).padStart(16, "0")`, { c: "h", t: "text" }],
  [`/^[0-9a-f]+$/i.test(o.sheet) ? BigInt("0x" + o.sheet) : [...o.sheet].reduce((n, c) => (n * 131n + BigInt(c.charCodeAt(0))) % (10n ** 18n), 0n)`, { c: "crate::hand::trip_name(o.get(k::sheet))", t: "text" }],
]);

class World {
  constructor(read) {
    this.mods = new Map();
    for (const m of MODULES) this.mods.set(m, new Module(m, read(m)));
    for (const M of this.mods.values()) bindModule(M, this);
    this.words = new Set([""]);
    this.names = new Set();
    this.fns = [...this.mods.values()].flatMap((M) => M.fns);
    this.syms = [...this.mods.values()].flatMap((M) => M.syms);
    this.link();
  }

  /* ---- what a name stands for, across the modules ---- */

  /* the module whose engine object an expression names, or null */
  engineOf(n) {
    n = strip(n);
    if (n?.kind !== K.Identifier || !n.sym) return null;
    const y = n.sym;
    if (y.kind === "import") { const M = this.mods.get(y.from[0]); if (!M) return null; if (y.from[1] === "default") return M; return null; }
    if (y.kind === "const" && !y.writes.length && y.init && y.init !== n && strip(y.init).kind === K.Identifier) return this.engineOf(y.init);
    return null;
  }
  /* the symbol an expression stands for once every other name for it is followed: { sym } or { node } or null */
  target(n) {
    n = strip(n);
    if (!n) return null;
    if (n.kind === K.PropertyAccessExpression) { const M = this.engineOf(n.expression); if (!M) return null; const e = M.exports.get(n.name.text); if (!e) refuse(n, "the module exports no such name"); return this.follow(e); }
    if (n.kind === K.Identifier && n.sym) return this.follow({ sym: n.sym });
    return null;
  }
  follow(e) {
    for (let i = 0; i < 20 && e.sym; i++) {
      const y = e.sym;
      if (y.kind === "import") {
        const M = this.mods.get(y.from[0]);
        if (!M) return { outside: y };
        if (y.from[1] === "default") return { engine: M };
        const x = M.exports.get(y.from[1]);
        if (!x) throw new Refused(`${M.sf.fileName}: exports no ${y.from[1]}`);
        e = x; continue;
      }
      /* `const { A, B } = ENGINE` */
      if (y.level && y.pattern && y.pattern.name?.kind === K.ObjectBindingPattern) { const M = this.engineOf(y.pattern.initializer); if (M) { const el = y.pattern.name.elements.find((x) => x.name === y.decl); const x = M.exports.get((el.propertyName || el.name).text); if (!x) refuse(y.decl, "the module exports no such name"); e = x; continue; } }
      if (y.level && y.kind === "const" && y.init && !y.writes.length) {
        const i = strip(y.init);
        if (i.kind === K.Identifier && i.sym) { if (i.sym.kind === "import" && !this.mods.get(i.sym.from[0])) return e; e = { sym: i.sym }; continue; }
        if (i.kind === K.PropertyAccessExpression && this.engineOf(i.expression)) { e = this.engineOf(i.expression).exports.get(i.name.text); if (!e) refuse(i, "the module exports no such name"); continue; }
      }
      return e;
    }
    return e;
  }
  /* the function an expression names, or null */
  fnOf(n) { const t = this.target(n); if (!t) return null; if (t.sym) return t.sym.fnInfo; if (t.node && isFn(t.node)) return t.node.fnInfo; return null; }

  link() {
    /* nothing under a site written by hand is looked at */
    const bySite = (n) => { for (let p = n; p; p = p.parent) if (p.special) return true; return false; };
    for (const M of this.mods.values()) { const seek = (n) => { const s = SPECIAL.get(n.getText?.()); if (s) { n.special = s; s.met = true; return; } ts.forEachChild(n, seek); }; for (const s of M.statements) seek(s); }
    for (const [text, s] of SPECIAL) if (!s.met) throw new Refused("a site written by hand is no longer in the source: " + text.slice(0, 100));
    this.bySite = bySite;
    /* what only the switch's own lines read (rid's ridOnly) is the loader's, as they are */
    for (const M of this.mods.values()) {
      M.dropped = new Set();
      for (const s of M.statements) if (s.kind === K.VariableStatement) for (const d of s.declarationList.declarations) if (d.name.sym && !d.name.sym.refs.length && ![...M.exports.values()].some((e) => e.sym === d.name.sym)) M.dropped.add(d);
    }
    const inDropped = (n) => { if (bySite(n)) return true; for (let p = n; p; p = p.parent) if (p.kind === K.VariableDeclaration && n.getSourceFile().mod?.dropped.has(p)) return true; return false; };
    for (const M of this.mods.values()) M.sf.mod = M;
    this.inDropped = inDropped;
    this.fns = this.fns.filter((f) => !inDropped(f.node));
    this.syms = this.syms.filter((y) => !inDropped(y.decl));
    for (const M of this.mods.values()) M.fns = M.fns.filter((f) => !inDropped(f.node));
    for (const y of this.syms) y.refs = y.refs.filter((r) => !inDropped(r));

    for (const f of this.fns) {
      const y = f.sym;
      f.level = !!(y ? y.level : !f.outer && ![...f.mod.exports.values()].every((e) => e.node !== f.node));
      f.returns = [];
      const seek = (n) => { if (isFn(n)) return; if (n.kind === K.ReturnStatement) f.returns.push(n); ts.forEachChild(n, seek); };
      if (f.node.body.kind === K.Block) ts.forEachChild(f.node.body, seek);
    }
    for (const M of this.mods.values()) for (const [name, e] of M.exports) { const t = this.follow(e); const f = t.sym ? t.sym.fnInfo : t.node && isFn(t.node) ? t.node.fnInfo : null; if (f) { f.exported = true; if (!f.name) f.name = f.sym ? f.sym.name : name; f.level = true; } }

    /* every call, and every place a function stands as a value */
    this.callbacks = new Map();   /* a function literal handed straight to a library method -> its method's call */
    const visit = (n) => {
      if (n.kind === K.CallExpression) {
        const f = this.fnOf(n.expression);
        if (f) f.calls.push(n);
        const m = strip(n.expression);
        if (!f && m.kind === K.PropertyAccessExpression && (CB[m.name.text] || m.name.text === "reduce")) for (const a of n.arguments) { const l = strip(a); if (isFn(l)) this.callbacks.set(l, n); }
      }
      ts.forEachChild(n, visit);
    };
    for (const M of this.mods.values()) for (const s of M.statements) if (!inDropped(s)) visit(s);
    for (const y of this.syms) if (y.fnInfo || y.kind === "param") y.uses = y.refs.map((r) => this.useOf(r));
    this.callables();
    for (const y of this.syms) {
      if (y.level || !y.writes.length) continue;
      const inner = y.refs.filter((r) => y.mod.enclosing(r) !== y.fn);
      if (!inner.length) continue;
      const outerWrite = y.writes.some((w) => y.mod.enclosing(w) !== y.fn);
      const kept = inner.some((r) => { for (let f = y.mod.enclosing(r); f && f !== y.fn; f = f.outer) if (!this.callbacks.has(f.node)) return true; return false; });
      y.cell = outerWrite || kept;
      if (y.cell && y.loop && y.loop.kind === K.ForStatement && outerWrite) refuse(y.decl, "a loop's own counter written inside a function");
      if (y.cell && y.loop && !outerWrite) {   /* each turn's function keeps that turn's figure: a copy, true while the turn leaves the figure alone */
        if (y.writes.some((w) => w.pos >= y.loop.statement.pos && w.end <= y.loop.statement.end)) refuse(y.decl, "a loop's own name written in its body and kept by a function there");
        y.cell = false;
      }
    }
    /* a local function read before it is made: by itself, or by one made earlier */
    for (const f of this.fns) if (f.sym && !f.level) f.rec = f.sym.refs.some((r) => r.pos < f.node.end);
  }

  /* how a name standing for a function is used: called, handed to a library method, handed to a function that only calls it, asked whether it is there, or held */
  useOf(r) {
    const [p, c] = up(r);
    if (p.kind === K.CallExpression && p.expression === c) return "call";
    if (p.kind === K.CallExpression) {
      const m = strip(p.expression);
      if (!this.fnOf(p.expression) && m.kind === K.PropertyAccessExpression && (CB[m.name.text] || m.name.text === "reduce") && p.arguments[0] === c) return "callback";
      return "arg";
    }
    if (p.kind === K.PrefixUnaryExpression && p.operator === K.ExclamationToken) return "ask";
    if (p.kind === K.BinaryExpression && p.operatorToken.kind === K.AmpersandAmpersandToken && p.left === c) return "ask";
    if (p.kind === K.ConditionalExpression && p.condition === c) return "ask";
    if (p.kind === K.IfStatement && p.expression === c) return "ask";
    return "value";
  }
  /* a parameter that is only ever called: a Rust closure crosses for it, never a function held as a value */
  callables() {
    const cand = new Set();
    for (const f of this.fns) for (const q of f.params) if (q.sym && !q.def && q.sym.uses?.length && q.sym.uses.includes("call") && q.sym.uses.every((u) => u === "call" || u === "ask" || u === "arg")) cand.add(q);
    const argParam = (r) => { const [p, c] = up(r); const f = this.fnOf(p.expression); return f ? f.params[p.arguments.indexOf(c)] : null; };
    for (let again = true; again;) {
      again = false;
      for (const q of cand) {
        const f = q.sym.fn;
        const ok = q.sym.refs.every((r, i) => q.sym.uses[i] !== "arg" || cand.has(argParam(r)))
          && (f.calls.length || f.exported) && !(f.sym && f.sym.uses?.some((u) => u === "value" || u === "callback" || u === "arg"))
          && f.calls.every((c) => { const a = strip(c.arguments[f.params.indexOf(q)]); return !a || isFn(a) || !!this.fnOf(a) || (a.kind === K.Identifier && a.sym?.param && cand.has(a.sym.param)); });
        if (!ok) { cand.delete(q); again = true; }
      }
    }
    for (const q of cand) {
      const f = q.sym.fn, at = f.params.indexOf(q);
      q.callable = { params: [], ret: null, optional: q.sym.uses.includes("ask") || f.calls.some((c) => !c.arguments[at]) };
      q.sym.callable = q.callable;
    }
    for (const f of this.fns) if (f.sym) f.asValue = f.sym.uses?.some((u, i) => { if (u === "value") return !this.isExportRef(f.sym.refs[i]); if (u === "arg") { const q = argParam(f.sym.refs[i]); return !q?.callable; } return false; });
  }
  isExportRef(r) { const [p] = up(r); return p.kind === K.ShorthandPropertyAssignment || p.kind === K.ExportSpecifier || (p.kind === K.PropertyAssignment && p.parent.parent.kind === K.ReturnStatement && p.parent.parent.parent === r.getSourceFile().mod.root?.body); }
}

/* ---------------------------------------------------------------- the proofs */

class Types {
  constructor(W) { this.W = W; this.demand = new Set(); this.solve(); }

  solve() {
    for (let round = 0; round < 4; round++) {
      this.natural();
      const was = this.demand.size;
      this.demands();
      if (this.demand.size === was && round > 0) break;
    }
    this.natural();
    for (const y of this.W.syms) if (y.type === null) y.type = "V";
    for (const f of this.W.fns) { if (f.ret === null) f.ret = "V"; for (const q of f.params) if (q.callable && q.callable.ret === null) q.callable.ret = "V"; }
  }

  /* NATURAL: from nothing known upward, until nothing more is found out */
  natural() {
    const W = this.W;
    for (const y of W.syms) y.type = this.demand.has(y) ? "N" : null;
    for (const f of W.fns) { f.ret = null; for (const q of f.params) if (q.callable) { q.callable.ret = null; q.callable.params = []; } }
    for (let again = true, i = 0; again; i++) {
      if (i > 60) throw new Refused("the proofs do not settle");
      again = false;
      const set = (o, k, t) => { const n = join(o[k], t); if (n !== o[k]) { o[k] = n; again = true; } };
      for (const y of W.syms) if (!this.demand.has(y)) set(y, "type", this.symType(y));
      for (const f of W.fns) {
        set(f, "ret", this.retType(f));
        for (const q of f.params) if (q.callable) this.callableType(f, q, set);
      }
    }
  }
  symType(y) {
    if (y.fnInfo) return "fn";
    if (y.callable) return "fn";
    let t = null;
    if (y.kind === "param") {
      const f = y.fn, q = y.param;
      if (!q) return "V";                                            /* out of a pattern */
      if (q.rest) return "arr";
      const at = f.params.indexOf(q);
      const cb = W_callback(this.W, f);
      if (cb) { t = this.handed(cb, f, at); }
      else if (this.asCallable(f)) { const c = this.asCallable(f); t = at < c.length ? c[at] : "V"; }
      else if (f.exported || f.asValue || !f.sym) return "V";
      else for (const c of f.calls) { const a = c.arguments[at]; t = join(t, a ? this.of(a) : "V"); }
      if (f.sym?.uses && !f.exported) for (const [i, u] of f.sym.uses.entries()) {
        const [p, c] = up(f.sym.refs[i]);
        if (u === "callback") t = join(t, this.handed(p, f, at));
        if (u === "arg") { const g = this.W.fnOf(p.expression)?.params[p.arguments.indexOf(c)]?.callable; if (g) t = join(t, at < g.params.length ? g.params[at] : "V"); }
      }
      if (q.def) t = t === "N" || t === null ? this.of(q.def) : "V";
    } else if (y.pattern || y.kind === "catch" || y.kind === "import") t = "V";
    else if (y.kind === "fn") return "fn";
    else t = y.init ? this.of(y.init) : "V";
    for (const w of y.writes) t = join(t, this.written(w, y));
    return t;
  }
  written(w, y) {
    if (w.kind !== K.BinaryExpression) return "N";
    const o = w.operatorToken.kind;
    if (o === K.EqualsToken) return this.of(w.right);
    if (o === K.PlusEqualsToken) return this.plus(y.type, this.of(w.right));
    return "N";
  }
  /* what a library method hands its callback at a place */
  handed(call, f, at) {
    const m = strip(call.expression).name.text;
    if (m === "reduce") return at === 0 ? this.running(call) : at === 1 ? "V" : at === 2 ? "N" : "arr";
    if (m === "forEach" && ["map", "set"].includes(this.of(strip(call.expression).expression))) return "V";
    return at < 2 ? CB[m][0][at] : "arr";
  }
  /* a reduce's running value: a number where it starts as one and every turn answers one */
  running(call) {
    if (call.arguments.length < 2) refuse(call, "a reduce with no start");
    const l = strip(call.arguments[0]);
    const f = isFn(l) ? l.fnInfo : this.W.fnOf(l);
    return join(this.of(call.arguments[1]), f ? (f.ret === "U" ? "V" : f.ret) : "V");
  }
  /* a function literal handed to a function that only calls it takes what that one's calls give */
  asCallable(f) {
    const [p, c] = up(f.node);
    if (p.kind !== K.CallExpression || p.expression === c) return null;
    const g = this.W.fnOf(p.expression), q = g?.params[p.arguments.indexOf(c)];
    return q?.callable ? q.callable.params : null;
  }
  callableType(f, q, set) {
    const c = q.callable, at = f.params.indexOf(q);
    q.sym.refs.forEach((r, i) => {
      const [p, a] = up(r);
      if (q.sym.uses[i] === "call") p.arguments.forEach((x, j) => { while (c.params.length <= j) c.params.push(null); set(c.params, j, this.of(x)); });
      if (q.sym.uses[i] === "arg") { const g = this.W.fnOf(p.expression).params[p.arguments.indexOf(a)].callable; g.params.forEach((t, j) => { while (c.params.length <= j) c.params.push(null); set(c.params, j, t); }); set(g, "ret", c.ret); set(c, "ret", g.ret); }
    });
    if (f.exported) { set(c, "ret", "V"); c.params.forEach((_, j) => { if (c.params[j] !== null && held(c.params[j])) set(c.params, j, "V"); }); }
    for (const call of f.calls) { const a = strip(call.arguments[at]); if (!a) continue; const g = isFn(a) ? a.fnInfo : this.W.fnOf(a); if (g) { set(c, "ret", g.ret === "U" ? "V" : g.ret); if (!isFn(a)) c.params.forEach((_, j) => set(c.params, j, "V")); } }
  }
  retType(f) {
    if (f.node.body.kind !== K.Block) return this.of(f.node.body);
    let t = null;
    for (const r of f.returns) t = join(t, r.expression ? this.of(r.expression) : "V");
    if (!f.returns.some((r) => r.expression)) return "U";
    if (falls(f.node.body)) t = join(t, "V");
    return t === "U" ? "V" : t;
  }
  plus(a, b) {
    if (a === null || b === null) return null;
    if (a === "text" || b === "text") return "text";
    return (a === "N" || a === "B") && (b === "N" || b === "B") ? "N" : "V";
  }

  /* what an expression answers */
  of(n) {
    n = strip(n);
    if (n.special) return n.special.t;
    switch (n.kind) {
      case K.NumericLiteral: return "N";
      case K.StringLiteral: case K.NoSubstitutionTemplateLiteral: case K.TemplateExpression: case K.TypeOfExpression: return "text";
      case K.TrueKeyword: case K.FalseKeyword: case K.DeleteExpression: return "B";
      case K.NullKeyword: return "V";
      case K.RegularExpressionLiteral: return "re";
      case K.ObjectLiteralExpression: return "obj";
      case K.ArrayLiteralExpression: return "arr";
      case K.ArrowFunction: case K.FunctionExpression: return "fn";
      case K.Identifier: return this.ident(n);
      case K.PrefixUnaryExpression: return n.operator === K.ExclamationToken ? "B" : "N";
      case K.PostfixUnaryExpression: return "N";
      case K.ConditionalExpression: return join(this.of(n.whenTrue), this.of(n.whenFalse));
      case K.NewExpression: { const t = { Date: "date", Set: "set", Map: "map", WeakMap: "map", WeakSet: "set", Array: "arr" }[n.expression.text]; if (!t) refuse(n, "a new of a kind not known"); return t; }
      case K.BinaryExpression: return this.binary(n);
      case K.PropertyAccessExpression: {
        const t = this.W.target(n);
        if (t) return this.entry(t);
        const o = this.of(n.expression);
        if (n.name.text === "length" && (o === "arr" || o === "text")) return "N";
        if (n.name.text === "size" && (o === "set" || o === "map")) return "N";
        return "V";
      }
      case K.ElementAccessExpression: return "V";
      case K.CallExpression: return this.call(n);
      default: refuse(n, `a form not known (${K[n.kind]})`);
    }
  }
  entry(t) {
    if (t.sym) return t.sym.fnInfo ? "fn" : t.sym.type;
    if (t.node) return this.of(t.node);
    return "V";
  }
  ident(n) {
    if (!n.sym) { if (n.text === "undefined") return "V"; if (n.text === "NaN" || n.text === "Infinity") return "N"; if (LEVEL_GLOBALS.has(n.text)) return "fn"; refuse(n, "a name nothing declares"); }
    const t = this.W.follow({ sym: n.sym });
    if (t.engine || t.outside) return "V";
    return this.entry(t);
  }
  binary(n) {
    const o = n.operatorToken.kind;
    switch (o) {
      case K.PlusToken: return this.plus(this.of(n.left), this.of(n.right));
      case K.MinusToken: case K.AsteriskToken: case K.SlashToken: case K.PercentToken: case K.AsteriskAsteriskToken: case K.GreaterThanGreaterThanToken: return "N";
      case K.LessThanToken: case K.GreaterThanToken: case K.LessThanEqualsToken: case K.GreaterThanEqualsToken: case K.InKeyword: case K.InstanceOfKeyword:
      case K.EqualsEqualsToken: case K.EqualsEqualsEqualsToken: case K.ExclamationEqualsToken: case K.ExclamationEqualsEqualsToken: return "B";
      case K.AmpersandAmpersandToken: { const a = this.of(n.left); return ALWAYS.has(a) ? this.of(n.right) : join(a, this.of(n.right)); }
      case K.BarBarToken: { const a = this.of(n.left); return ALWAYS.has(a) ? a : join(a, this.of(n.right)); }
      case K.QuestionQuestionToken: { const a = this.of(n.left); return a === "V" || a === null ? join(a, this.of(n.right)) : a; }
      case K.CommaToken: return this.of(n.right);
      case K.EqualsToken: return this.of(n.right);
      case K.PlusEqualsToken: return this.plus(this.of(n.left), this.of(n.right));
      case K.MinusEqualsToken: case K.AsteriskEqualsToken: case K.SlashEqualsToken: return "N";
      default: refuse(n, `an operator not known (${K[o]})`);
    }
  }
  call(n) {
    const c = strip(n.expression);
    const f = this.W.fnOf(c);
    if (f) return f.ret === "U" ? "V" : f.ret;
    if (c.kind === K.Identifier) {
      if (c.sym?.callable) return c.sym.callable.ret === "U" ? "V" : c.sym.callable.ret;
      if (!c.sym && PLAIN[c.text]) return PLAIN[c.text];
      if (!c.sym) refuse(n, "a call of a name not known");
      return "V";
    }
    if (c.kind !== K.PropertyAccessExpression) return "V";
    const base = strip(c.expression), m = c.name.text;
    if (base.kind === K.Identifier && !base.sym) {
      if (base.text === "Math") return "N";
      const g = `${base.text}.${m}`;
      if (GLOBAL[g]) return GLOBAL[g];
      if (g === "Object.assign") { const t = this.of(n.arguments[0]); return t; }
      if (g === "Object.freeze") return this.of(n.arguments[0]);
      if (LEVEL_GLOBALS.has(base.text)) refuse(n, "a library call not known");
    }
    if ((m === "apply" || m === "call") && base.kind === K.PropertyAccessExpression) { if (/^Math\./.test(base.getText())) return "N"; if (base.name.text === "hasOwnProperty") return "B"; }
    if (m === "reduce") return this.running(n);
    if (m === "slice" || m === "concat") { const t = this.of(base); return t === "arr" || t === "text" ? t : t === null ? null : "V"; }
    return METHOD[m] || "V";
  }

  /* DEMAND: every use of the name reads it as a number, so it is read once where it is given */
  demands() {
    const W = this.W, D = new Set();
    for (const y of W.syms) {
      if (y.level || y.fnInfo || y.callable || !y.refs.length || y.type === "N" || y.type === "B" || y.kind === "fn" || y.kind === "import" || y.kind === "catch") continue;
      if (y.kind === "param" && (!y.param || y.param.rest)) continue;
      D.add(y);
    }
    const num = (n) => { n = strip(n); return (n.kind === K.Identifier && n.sym && D.has(n.sym)) || this.of(n) === "N"; };
    const reads = (n) => {
      const [p, c] = up(n);
      switch (p.kind) {
        case K.PrefixUnaryExpression: return p.operator === K.PlusToken || p.operator === K.MinusToken || p.operator === K.PlusPlusToken || p.operator === K.MinusMinusToken;
        case K.PostfixUnaryExpression: return true;
        case K.ConditionalExpression: return p.condition !== c && reads(p);
        case K.BinaryExpression: {
          const o = p.operatorToken.kind, other = p.left === c ? p.right : p.left;
          if ([K.MinusToken, K.AsteriskToken, K.SlashToken, K.PercentToken, K.AsteriskAsteriskToken, K.GreaterThanGreaterThanToken, K.MinusEqualsToken, K.AsteriskEqualsToken, K.SlashEqualsToken].includes(o)) return true;
          /* two texts compare as texts, so the other side has to be a number on its own account: a pair that only vouch for each other are not */
          if ([K.LessThanToken, K.GreaterThanToken, K.LessThanEqualsToken, K.GreaterThanEqualsToken].includes(o)) return this.of(other) === "N";
          if (o === K.EqualsToken) return p.left === c ? stands(p) : strip(p.left).kind === K.Identifier && num(p.left) && stands(p);
          return false;                                                  /* `+` and `+=` join texts: neither side is read as a number */
        }
        case K.CallExpression: {
          if (p.expression === c) return false;
          const at = p.arguments.indexOf(c), m = strip(p.expression), f = W.fnOf(m);
          if (f) { const q = f.params[at]; return !!(q && q.sym && !q.def && !q.rest && !q.callable && (q.sym.type === "N" || D.has(q.sym))); }
          if (m.kind === K.Identifier && !m.sym) return ["isFinite", "isNaN", "Number"].includes(m.text);
          if (m.kind === K.PropertyAccessExpression && strip(m.expression).kind === K.Identifier && !strip(m.expression).sym && strip(m.expression).text === "Math") return true;
          if (m.kind === K.PropertyAccessExpression && (m.name.text === "toFixed" || (m.name.text === "slice" && at === 0))) return true;
          return false;
        }
        default: return false;
      }
    };
    /* an assignment whose own value nobody reads */
    const stands = (n) => { const [p] = up(n); return p.kind === K.ExpressionStatement || (p.kind === K.ForStatement && p.condition !== n) || (p.kind === K.BinaryExpression && p.operatorToken.kind === K.CommaToken && p.left === n) || reads(n); };
    for (let again = true; again;) { again = false; for (const y of D) if (!y.refs.every(reads)) { D.delete(y); again = true; } }
    for (const y of D) this.demand.add(y);
  }
}
function W_callback(W, f) { return W.callbacks.get(f.node) || null; }

/* whether running off the end of a block is possible, so that a function may answer undefined */
function falls(n) {
  switch (n.kind) {
    case K.Block: { for (const s of n.statements) if (!falls(s)) return false; return true; }
    case K.ReturnStatement: case K.ThrowStatement: case K.ContinueStatement: case K.BreakStatement: return false;
    case K.IfStatement: return !n.elseStatement || falls(n.thenStatement) || falls(n.elseStatement);
    case K.TryStatement: return falls(n.tryBlock) || falls(n.catchClause.block);
    default: return true;
  }
}

/* whether a statement holds a way back of its own */
function returns(n) { let yes = false; const visit = (x) => { if (isFn(x)) return; if (x.kind === K.ReturnStatement) yes = true; else ts.forEachChild(x, visit); }; visit(n); return yes; }

/* ---------------------------------------------------------------- the writing */

const RUST = new Set("abstract as async await become box break const continue do dyn else enum extern final fn for gen if impl in let loop macro match mod move mut override priv pub ref return static struct trait try type typeof unsafe unsized use virtual where while yield".split(" "));
/* names a Rust `let` cannot take: what this module's head brings in as a constant or a tuple struct */
const TAKEN = new Set(["V", "K", "UNDEF", "NULL", "TRUE", "FALSE", "NAN", "EMPTY", "Some", "None", "Ok", "Err", "self", "super", "crate", "Self"]);
const ident = (w) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(w) && w !== "_" && !["self", "super", "crate", "Self"].includes(w);
const raw = (w) => (RUST.has(w) ? "r#" + w : w);
const rep = (t) => (t === "N" ? "f64" : t === "B" ? "bool" : "V");
const R = (t) => (t === "N" || t === "B" ? t : "V");
const quoted = (w) => '"' + [...w].map((c) => { const n = c.codePointAt(0); return c === '"' ? '\\"' : c === "\\" ? "\\\\" : c === "\n" ? "\\n" : c === "\r" ? "\\r" : c === "\t" ? "\\t" : n < 32 || (n > 126 && n < 161) || (n >= 0x2000 && n < 0x2070) || n === 0xfeff ? `\\u{${n.toString(16)}}` : c; }).join("") + '"';
const figure = (n) => { let t = n.text; if (/^\./.test(t)) t = "0" + t; if (/^\d+$/.test(t)) return t.length > 15 ? String(Number(t)) + (/e/.test(String(Number(t))) ? "" : ".0") : t + ".0"; if (/^\d+\.$/.test(t)) return t + "0"; if (!/^\d+(\.\d+)?(e[+-]?\d+)?$/.test(t)) refuse(n, "a figure in a form not known"); return t; };
/* the brackets round a whole expression, taken off where nothing needs them */
const bare = (c) => {
  while (c[0] === "(" && c[c.length - 1] === ")") {
    let d = 0, i = 0, q = false;
    for (; i < c.length; i++) { const x = c[i]; if (q) { if (x === "\\") i++; else if (x === '"') q = false; continue; } if (x === '"') q = true; else if (x === "(") d++; else if (x === ")" && --d === 0) break; }
    if (i !== c.length - 1) return c;
    if (/^\(\)|^\([^()]*,/.test(c)) return c;
    c = c.slice(1, -1).trim();
  }
  return c;
};
/* what the loader and the switch keep in JavaScript, and the few functions written by hand in Rust */
const HAND = { "position.now": ["js::host::now()", "N"] };
const SKIP = new Set(["position.setNow"]);
/* what is called inside the engine and never from outside it: the clock is the host's, and a function cannot cross back as an answer */
const WITHIN = new Set(["position.now", "rid.nextRid", "rid.nextRidReserving"]);
/* the booking law's exports, answered through engine-rs/src/hand.rs: a plan's attribution and the caller's own functions cross beside them */
const BY_HAND = { "apply.movesOf": "moves_of", "apply.planBatch": "plan_batch", "apply.applyBatch": "apply_batch", "apply.applyEntry": "apply_entry", "apply.applyInto": "apply_into" };
/* the text of each word, so that every one the Rust names is in words.rs */
const OWN_WORDS = ["undefined", "null", "false", "true", ",", "[object Object]", "[object Set]", "[object Map]", "function", "object", "boolean", "string", "number", "_of", "engine"];
/* the fields of a row of the book, and what the code asks a row for: 64, and the first of the names (see where the words are written) */
const ROW = ("date qty rid total customer cash road cost note deliveredQty deliveredOn amend paidOn handover mod delivery listQty listRM product trip medQty medRM rev cancelled cancelledOn "
  + "settledRM settledKg rebate rebateKg goodwill oneOff auto rewardOf ref refKg given rwdRate rwdStep rwdLoyal defaulted defaultedOn agreedOn coverRM coverUnits settle credit paidSplit "
  + "downstream orderCode loyal status supplier receivedOn receivedQty freight expectedOn inTransit pending undone unpriced waived advanceUnits kind kg").split(" ");
/* what every object of the language answers to without holding it: the first words of all, so that asking whether a key is one is a comparison (rt/objects.rs) */
const INBORN = ["__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__", "__proto__", "constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString", "valueOf"];
const OWN_KEYS = ["answer", "by", "length", "size", "push", "pop", "shift", "forEach", "map", "filter", "some", "every", "find", "findIndex", "reduce", "sort", "reverse", "join", "slice", "concat", "indexOf", "includes", "splice", "flatMap", "add",
  "set", "get", "has", "values", "getTime", "toISOString", "getUTCDay", "getUTCDate", "setUTCDate", "trim", "toLowerCase", "split", "replace", "startsWith", "toFixed", "fill"];

class Rust {
  constructor(W) {
    this.W = W; this.T = new Types(W);
    this.words = new Set(OWN_WORDS); this.keys = new Set([...OWN_KEYS, ...ROW]);
    this.temp = 0; this.fnStack = []; this.refused = [];
    for (const M of W.mods.values()) this.settle(M);
  }
  word(w) { this.words.add(w); return `s!(${quoted(w)})`; }
  k(w) { this.keys.add(w); return ident(w) ? "k::" + raw(w) : `key!(${quoted(w)})`; }
  t1() { return "t_" + ++this.temp; }

  /* ---- what each level name is in the Rust ---- */
  settle(M) {
    for (const y of M.syms) if (y.level && !this.W.inDropped(y.decl) && !y.fnInfo && !(y.pattern && y.pattern.name?.kind === K.ObjectBindingPattern && this.W.engineOf(y.pattern.initializer))) {
      const i = strip(y.init);
      const alias = y.init && !y.writes.length && this.W.follow({ sym: y }).sym !== y;
      if (alias) y.form = "alias";
      else if (y.kind === "import" || y.kind === "fn") y.form = y.kind;
      else if (i?.kind === K.RegularExpressionLiteral) y.form = "regex";
      else if (i?.kind === K.NewExpression && /^Weak/.test(i.expression.text)) y.form = "call";
      else if (y.writes.length) y.form = "state";
      else if (y.type === "N" && this.constant(i)) y.form = "const";
      else if (y.type === "text" && i.kind === K.StringLiteral) y.form = "const";
      else y.form = "static";
    }
    M.consts = new Set(M.syms.filter((y) => y.level && ["const"].includes(y.form)).map((y) => y.name));
  }
  constant(n) { n = strip(n); if (n.kind === K.NumericLiteral) return true; if (n.kind === K.PrefixUnaryExpression && n.operator === K.MinusToken) return this.constant(n.operand); return n.kind === K.BinaryExpression && [K.AsteriskToken, K.SlashToken, K.PlusToken, K.MinusToken].includes(n.operatorToken.kind) && this.constant(n.left) && this.constant(n.right); }

  /* a name as the Rust spells it, from the module being written */
  name(y) {
    if (y.level) return (y.mod === this.M ? "" : y.mod.rust + "::") + raw(y.name);
    let n = y.name;
    if (TAKEN.has(n) || this.M.consts.has(n)) n += "_";
    if (n === "_") n = "_u";
    return raw(n.replace(/\$/g, "S_"));
  }
  /* a level function's name: its own, or the export's where it has none */
  fnName(f) { return (f.mod === this.M ? "" : f.mod.rust + "::") + raw(f.sym ? f.sym.name : f.name); }

  /* ---- a value of one kind as another ---- */
  to(code, from, want) {
    if (from === want) return code;
    if (from === "N") { if (want === "V") return /^\(?-?[\d.e-]+\)?$/.test(code) ? `val!(${bare(code)})` : `V::num(${bare(code)})`; return /^[\d.]+$/.test(code) ? String(Number(code) !== 0) : `js::t(${bare(code)})`; }
    if (from === "B") { if (want === "V") return code === "true" ? "TRUE" : code === "false" ? "FALSE" : `V::bool(${bare(code)})`; return `js::nb(${bare(code)})`; }
    if (want === "N") return code === "UNDEF" ? "NAN" : code === "NULL" ? "0.0" : `${this.recv(code)}.n()`;
    return code === "UNDEF" || code === "NULL" ? "false" : `${this.recv(code)}.t()`;
  }
  /* code a method can be called on */
  recv(code) { return /^[A-Za-z_][\w:]*!?(\(|$)|^[A-Za-z_][\w]*(\.|$)|^\(/.test(code) && !/^(if|match|move|unsafe)\b/.test(code) ? code : `(${code})`; }

  num(n) { return this.ex(n, "N"); }
  yes(n) { return this.ex(n, "B"); }
  val(n) { return this.ex(n, "V"); }

  ex(n, want) {
    n = strip(n);
    if (n.special) return this.to(n.special.c, "V", want);
    switch (n.kind) {
      case K.ConditionalExpression: return `(if ${bare(this.yes(n.condition))} { ${mark(n.whenTrue)}${bare(this.ex(n.whenTrue, want))} } else { ${mark(n.whenFalse)}${bare(this.ex(n.whenFalse, want))} })`;
      case K.BinaryExpression: { const o = n.operatorToken.kind; if ([K.BarBarToken, K.AmpersandAmpersandToken, K.QuestionQuestionToken].includes(o)) return this.logic(n, o, want); if (o === K.CommaToken) return `{ ${this.stand(n.left)} ${this.ex(n.right, want)} }`; break; }
      case K.PrefixUnaryExpression:
        if (n.operator === K.PlusToken) { const x = strip(n.operand); const f = this.fixed(x); return this.to(f || this.num(x), "N", want); }
        break;
      case K.Identifier: if (n.sym?.fnInfo || n.sym?.callable) { if (want === "B") return n.sym.callable?.optional ? `${this.name(n.sym)}.is_some()` : "true"; } break;
      default:
    }
    const t = this.T.of(n);
    if (want === "N") { const f = this.fixed(n); if (f) return f; }
    if (want === "B" && ALWAYS.has(t)) { const c = this.natural(n); return /^[\w:]+$/.test(c) ? "true" : `{ ${c}; true }`; }
    return this.to(this.natural(n), R(t), want);
  }
  /* `x.toFixed(d)` read as a number: no text is made */
  fixed(n) {
    n = strip(n);
    if (n.kind !== K.CallExpression) return null;
    const m = strip(n.expression);
    if (m.kind !== K.PropertyAccessExpression || m.name.text !== "toFixed" || this.W.fnOf(m)) return null;
    return `js::fix(${bare(this.figureOf(m.expression, "toFixed"))}, ${this.digits(n.arguments[0])})`;
  }
  digits(a) { return !a ? "0" : strip(a).kind === K.NumericLiteral ? String(Number(strip(a).text)) : `js::places(${bare(this.num(a))})`; }
  /* what must already be a number, or the language refuses the call */
  figureOf(n, name) { return R(this.T.of(n)) === "N" ? this.num(n) : `js::figure(${bare(this.val(n))}, ${this.k(name)})`; }

  logic(n, o, want) {
    const a = n.left, b = n.right, A = R(this.T.of(a)), t = this.T.of(n);
    if (o === K.BarBarToken) {
      if (want === "B") return `(${this.yes(a)} || ${mark(b)}${this.yes(b)})`;
      if (A === "B") return `(if ${bare(this.yes(a))} { ${want === "V" ? "TRUE" : "1.0"} } else { ${bare(this.ex(b, want))} })`;
      if (ALWAYS.has(this.T.of(a))) return this.ex(a, want);
      if (want === "N" || R(t) === "N") {
        const z = strip(b).kind === K.NumericLiteral && Number(strip(b).text) === 0;
        const c = A === "N" ? (z ? `js::or0(${bare(this.num(a))})` : `js::or_n(${bare(this.num(a))}, || ${bare(this.num(b))})`) : z ? `js::n_or0(${bare(this.val(a))})` : `js::n_or(${bare(this.val(a))}, || ${bare(this.num(b))})`;
        return this.to(c, "N", want);
      }
      return `js::or(${bare(this.val(a))}, || ${bare(this.val(b))})`;
    }
    if (o === K.AmpersandAmpersandToken) {
      if (want === "B") return `(${this.yes(a)} && ${mark(b)}${this.yes(b)})`;
      if (A === "B") return `(if ${bare(this.yes(a))} { ${bare(this.ex(b, want))} } else { ${want === "V" ? "FALSE" : "0.0"} })`;
      if (want === "N") return A === "N" ? `js::and_n(${bare(this.num(a))}, || ${bare(this.num(b))})` : `js::n_and(${bare(this.val(a))}, || ${bare(this.num(b))})`;
      return `js::and(${bare(this.val(a))}, || ${bare(this.val(b))})`;
    }
    if (A !== "V") return this.ex(a, want);
    return this.to(`js::nn(${bare(this.val(a))}, || ${bare(this.val(b))})`, "V", want);
  }

  /* an expression in its own kind */
  natural(n) {
    switch (n.kind) {
      case K.NumericLiteral: return figure(n);
      case K.StringLiteral: case K.NoSubstitutionTemplateLiteral: return n.text === "" ? "EMPTY" : this.word(n.text);
      case K.TemplateExpression: { const p = []; if (n.head.text) p.push(this.word(n.head.text)); for (const s of n.templateSpans) { p.push(bare(this.val(s.expression))); if (s.literal.text) p.push(this.word(s.literal.text)); } return `js::cat(&[${p.join(", ")}])`; }
      case K.TrueKeyword: return "true";
      case K.FalseKeyword: return "false";
      case K.NullKeyword: return "NULL";
      case K.Identifier: return this.ident(n);
      case K.ObjectLiteralExpression: return this.object(n);
      case K.ArrayLiteralExpression: return this.array(n);
      case K.ArrowFunction: case K.FunctionExpression: return this.held(n.fnInfo);
      case K.TypeOfExpression: return `js::type_of(${bare(this.val(n.expression))})`;
      case K.DeleteExpression: return `{ ${this.drop(n)}; true }`;
      case K.PrefixUnaryExpression: case K.PostfixUnaryExpression: return this.unary(n);
      case K.BinaryExpression: return this.binary(n);
      case K.NewExpression: return this.make(n);
      case K.PropertyAccessExpression: return this.read(n);
      case K.ElementAccessExpression: return this.at(n);
      case K.CallExpression: return this.call(n);
      default: refuse(n, `a form not written yet (${K[n.kind]})`);
    }
  }
  ident(n) {
    const y = n.sym;
    if (!y) { if (n.text === "undefined") return "UNDEF"; if (n.text === "NaN") return "NAN"; if (n.text === "Infinity") return "f64::INFINITY"; refuse(n, "a library's name as a value"); }
    const t = this.W.follow({ sym: y });
    if (t.engine && [...t.engine.exports.values()].every((e) => { const x = this.W.follow(e); return x.sym && !x.sym.fnInfo; })) { t.engine.whole = true; return `${t.engine === this.M ? "" : t.engine.rust + "::"}whole()`; }
    if (t.engine || t.outside) refuse(n, "a module as a value");
    if (t.node) return this.natural(t.node);
    const z = t.sym;
    if (z.fnInfo) return this.held(z.fnInfo, z);
    if (z.callable) refuse(n, "a function handed in, as a value");
    if (z.level) { if (z.form === "regex") refuse(n, "a pattern as a value"); return this.name(z) + (z.form === "const" ? "" : "()"); }
    return z.cell ? `${this.name(z)}.get()` : this.name(z);
  }
  isUndef(n) { n = strip(n); return n.kind === K.Identifier && !n.sym && n.text === "undefined"; }
  textOf(n) { n = strip(n); if (n.kind === K.StringLiteral || n.kind === K.NoSubstitutionTemplateLiteral) return n.text; if (n.kind === K.Identifier && n.sym) { const t = this.W.follow({ sym: n.sym }); if (t.sym?.level && t.sym.form === "const" && t.sym.type === "text") return strip(t.sym.init).text; } return null; }

  /* ---- objects and lists ---- */
  keyOf(p) { const m = p.name; if (m.kind === K.ComputedPropertyName) return null; return m.kind === K.NumericLiteral ? String(Number(m.text)) : m.text; }
  object(n) {
    const ps = n.properties, plain = (p) => p.kind === K.ShorthandPropertyAssignment || (p.kind === K.PropertyAssignment && p.name.kind !== K.ComputedPropertyName);
    const value = (p) => bare(this.val(p.kind === K.ShorthandPropertyAssignment ? p.name : p.initializer));
    if (!ps.length) return "js::objects::new(0)";
    const names = ps.filter(plain).map((p) => this.keyOf(p));
    if (ps.every(plain) && new Set(names).size === names.length && !names.some((w) => /^\d+$/.test(w))) return `js::objects::lit(&[${names.map((w) => this.k(w)).join(", ")}], &[${ps.map((p) => mark(p) + value(p)).join(", ")}])`;
    const o = this.t1(), out = [];
    let i = 0;
    if (ps[0].kind === K.SpreadAssignment) { out.push(`let ${o} = js::objects::copy(${mark(ps[0])}${bare(this.val(ps[0].expression))}, ${ps.length - 1});`); i = 1; } else out.push(`let ${o} = js::objects::new(${ps.length});`);
    for (; i < ps.length; i++) {
      const p = ps[i];
      if (p.kind === K.SpreadAssignment) out.push(`${mark(p)}js::objects::assign(${o}, ${bare(this.val(p.expression))});`);
      else if (plain(p)) out.push(`${mark(p)}js::objects::set(${o}, ${this.k(this.keyOf(p))}, ${value(p)});`);
      else if (p.kind === K.PropertyAssignment) { const c = this.t1(); out.push(`${mark(p)}let ${c} = ${bare(this.val(p.name.expression))}.text(); js::put(${o}, ${c}, ${value(p)});`); } else refuse(p, "a property in a form not known");
    }
    return `{ ${out.join(" ")} ${o} }`;
  }
  array(n) {
    const es = n.elements;
    if (es.some((e) => e.kind === K.OmittedExpression)) refuse(n, "a list with a hole");
    if (!es.some((e) => e.kind === K.SpreadElement)) return es.length ? `js::arrays::of(&[${es.map((e) => mark(e) + bare(this.val(e))).join(", ")}])` : "js::arrays::new(0)";
    if (es.length === 1) return `js::arrays::listed(${bare(this.val(es[0].expression))})`;
    const a = this.t1();
    return `{ let ${a} = js::arrays::new(${es.length}); ${es.map((e) => mark(e) + (e.kind === K.SpreadElement ? `js::arrays::extend(${a}, ${bare(this.val(e.expression))});` : `js::arrays::push(${a}, ${bare(this.val(e))});`)).join(" ")} ${a} }`;
  }

  /* ---- reading ---- */
  read(n) {
    const t = this.W.target(n), w = n.name.text;
    if (t) { if (t.node) return isFn(t.node) ? this.held(t.node.fnInfo) : this.natural(t.node); const z = t.sym; if (z.fnInfo) return this.held(z.fnInfo, z); return this.name(z) + (z.form === "const" ? "" : "()"); }
    if (w === "_of") return `js::objects::hidden(${bare(this.val(n.expression))})`;
    if (!n.questionDotToken && this.optional(n.expression)) refuse(n, "a read past an optional one: it throws where the optional one is there and holds nothing");
    if (n.questionDotToken) { const x = this.t1(); return `{ let ${x} = ${bare(this.val(n.expression))}; if ${x}.nil() { UNDEF } else { ${x}.get(${this.k(w)}) } }`; }
    const o = this.T.of(n.expression);
    if (w === "length" && o === "arr") return `js::arrays::length(${bare(this.val(n.expression))})`;
    if (w === "length" && o === "text") return `js::text::length(${bare(this.val(n.expression))})`;
    if (w === "size" && (o === "set" || o === "map")) return `js::sets::count(${bare(this.val(n.expression))})`;
    if (strip(n.expression).kind === K.Identifier && !strip(n.expression).sym && !this.isUndef(n.expression)) refuse(n, "a library's own figure not known");
    return `${this.recv(this.val(n.expression))}.get(${this.k(w)})`;
  }
  /* whether a chain begun with `?.` is still being read: `a?.b.c` is nothing at all where `a` is nothing */
  optional(n) { for (n = strip(n); n.kind === K.PropertyAccessExpression || n.kind === K.ElementAccessExpression; n = n.expression) if (n.questionDotToken) return true; return false; }
  at(n) {
    const a = strip(n.argumentExpression), w = this.textOf(a);
    if (n.questionDotToken || this.optional(n.expression)) refuse(n, "an optional place");
    if (w !== null) return `${this.recv(this.val(n.expression))}.get(${this.k(w)})`;
    const o = bare(this.val(n.expression));
    return R(this.T.of(a)) === "N" ? `js::nth(${o}, ${bare(this.num(a))})` : `js::at(${o}, ${bare(this.val(a))})`;
  }

  /* ---- operators ---- */
  unary(n) {
    const o = n.operator;
    if (o === K.ExclamationToken) { const x = strip(n.operand); if (x.kind === K.PrefixUnaryExpression && x.operator === K.ExclamationToken) return this.yes(x.operand); const c = this.yes(n.operand); return c === "true" ? "false" : c === "false" ? "true" : `!${/^[\w:.!]+(\([^()]*\))?$|^\(/.test(c) ? c : `(${c})`}`; }
    if (o === K.MinusToken) return `(-${this.recv(this.num(n.operand))})`;
    if (o === K.PlusPlusToken || o === K.MinusMinusToken) {
      const d = o === K.PlusPlusToken ? "+" : "-", x = strip(n.operand);
      if (x.kind === K.Identifier && this.T.of(x) === "N") {
        const was = this.t1(), c = this.ident(x), y = this.W.follow({ sym: x.sym }).sym;
        return n.kind === K.PostfixUnaryExpression ? `{ let ${was} = ${c}; ${this.store(y, `${was} ${d} 1.0`)}; ${was} }` : `{ let ${was} = ${c} ${d} 1.0; ${this.store(y, was)}; ${was} }`;
      }
      refuse(n, "a step written as a value");
    }
    refuse(n, "a sign not known");
  }
  binary(n) {
    const o = n.operatorToken.kind, a = n.left, b = n.right;
    const sign = { [K.MinusToken]: "-", [K.AsteriskToken]: "*", [K.SlashToken]: "/" }[o];
    if (sign) return `(${this.num(a)} ${sign} ${this.num(b)})`;
    const A = R(this.T.of(a)), B = R(this.T.of(b));
    switch (o) {
      case K.PercentToken: return `js::rem(${bare(this.num(a))}, ${bare(this.num(b))})`;
      case K.AsteriskAsteriskToken: return `js::pow(${bare(this.num(a))}, ${bare(this.num(b))})`;
      case K.GreaterThanGreaterThanToken: if (strip(b).kind !== K.NumericLiteral) refuse(n, "a shift by a figure not written here"); return `((js::int32(${bare(this.num(a))}) >> ${strip(b).text}) as f64)`;
      case K.PlusToken: return this.plus(n);
      case K.LessThanToken: case K.GreaterThanToken: case K.LessThanEqualsToken: case K.GreaterThanEqualsToken: {
        const s = { [K.LessThanToken]: ["<", "lt"], [K.GreaterThanToken]: [">", "gt"], [K.LessThanEqualsToken]: ["<=", "le"], [K.GreaterThanEqualsToken]: [">=", "ge"] }[o];
        return A !== "V" || B !== "V" ? `(${this.num(a)} ${s[0]} ${this.num(b)})` : `js::${s[1]}(${bare(this.val(a))}, ${bare(this.val(b))})`;
      }
      case K.EqualsEqualsEqualsToken: return this.same(n, a, b, false);
      case K.ExclamationEqualsEqualsToken: return this.same(n, a, b, true);
      case K.EqualsEqualsToken: return this.alike(n, a, b, false);
      case K.ExclamationEqualsToken: return this.alike(n, a, b, true);
      case K.InKeyword: return this.textOf(a) !== null ? `js::is_in(${this.word(this.textOf(a))}, ${bare(this.val(b))})` : `js::is_in(${bare(this.val(a))}, ${bare(this.val(b))})`;
      case K.InstanceOfKeyword: { const c = strip(b).text; if (!["Date"].includes(c)) refuse(n, "an instanceof not known"); return A === "V" ? `js::dates::is(${bare(this.val(a))})` : "false"; }
      default: return this.assign(n);
    }
  }
  /* a + b: numbers where both are; else a chain is one text from the first part known to be text on */
  plus(n) {
    if (this.T.of(n) === "N") return `(${this.num(n.left)} + ${this.num(n.right)})`;
    const parts = this.parts(n);
    return parts ? `js::cat(&[${parts.join(", ")}])` : `js::add(${bare(this.val(n.left))}, ${bare(this.val(n.right))})`;
  }
  /* the parts of what is one text, as they are written, or null where it may be a sum */
  parts(n) {
    n = strip2(n);
    if (n.kind === K.TemplateExpression) { const p = []; if (n.head.text) p.push(this.word(n.head.text)); for (const s of n.templateSpans) { p.push(bare(this.val(s.expression))); if (s.literal.text) p.push(this.word(s.literal.text)); } return p; }
    if (!isJoined(n) || this.T.of(n) !== "text") return null;
    const parts = [];
    const walk = (x) => { x = strip2(x); if (x.kind === K.BinaryExpression && x.operatorToken.kind === K.PlusToken && !x.special && this.T.of(x) === "text") { const l = strip2(x.left); if (l.kind === K.BinaryExpression && l.operatorToken.kind === K.PlusToken && this.T.of(l) === "text") walk(l); else parts.push(l); parts.push(x.right); } else parts.push(x); };
    walk(n);
    return parts.map((p) => mark(p) + bare(this.val(p)));
  }
  same(n, a, b, not) {
    const say = (c) => (not ? (c === "true" ? "false" : c === "false" ? "true" : /^\(.* == .*\)$/.test(c) && !/ == .* == /.test(c) ? c.replace(" == ", " != ") : `!${c}`) : c);
    const ka = strip(a), kb = strip(b);
    if (ka.kind === K.TypeOfExpression && this.textOf(b) !== null) return this.typeIs(ka.expression, this.textOf(b), say, n);
    if (kb.kind === K.TypeOfExpression && this.textOf(a) !== null) return this.typeIs(kb.expression, this.textOf(a), say, n);
    const A = R(this.T.of(a)), B = R(this.T.of(b));
    if (A === B && A !== "V") return say(`(${this.ex(a, A)} == ${this.ex(b, B)})`);
    for (const [x, y, X] of [[a, b, A], [b, a, B]]) {
      const l = strip(y), sure = X !== "V";
      if (this.isUndef(l) || l.kind === K.NullKeyword || l.kind === K.TrueKeyword || l.kind === K.FalseKeyword || this.textOf(l) !== null) {
        if (sure) return say(this.simple(x) ? "false" : `{ ${this.ex(x, X)}; false }`);
        const c = this.recv(this.val(x));
        if (this.isUndef(l)) return say(`${c}.is_undef()`);
        if (l.kind === K.NullKeyword) return say(`${c}.is_null()`);
        if (this.textOf(l) !== null) return say(`${c}.is(${bare(this.val(l))})`);
        return say(`(${c} == ${l.kind === K.TrueKeyword ? "TRUE" : "FALSE"})`);
      }
    }
    if (A === "V" && B === "N") return say(`js::is_n(${bare(this.val(a))}, ${bare(this.num(b))})`);
    if (A === "N" && B === "V") return say(`js::n_is(${bare(this.num(a))}, ${bare(this.val(b))})`);
    /* a text made of parts only to be compared is not made. The other side is worked out first, as it stands or where that shows nowhere */
    for (const [x, y] of [[a, b], [b, a]]) if (isJoined(strip2(y)) && (y === b || (this.still(a) && this.still(b))) && this.T.of(y) === "text") return say(`js::is_cat(${bare(this.val(x))}, &[${this.parts(y).join(", ")}])`);
    return say(`js::same(${bare(this.val(a))}, ${bare(this.val(b))})`);
  }
  alike(n, a, b, not) {
    for (const [x, y] of [[a, b], [b, a]]) if (strip(y).kind === K.NullKeyword || this.isUndef(y)) {
      const y2 = strip(x);
      if (y2.kind === K.Identifier && y2.sym?.callable) return `${this.name(y2.sym)}.is_${not ? "some" : "none"}()`;
      if (R(this.T.of(x)) !== "V") return this.simple(x) ? String(not) : `{ ${this.natural(strip(x))}; ${not} }`;
      return `${not ? "!" : ""}${this.recv(this.val(x))}.nil()`;
    }
    const A = R(this.T.of(a)), B = R(this.T.of(b));
    if (A === B && A !== "V") return `(${this.ex(a, A)} ${not ? "!=" : "=="} ${this.ex(b, B)})`;
    return `${not ? "!" : ""}js::alike(${bare(this.val(a))}, ${bare(this.val(b))})`;
  }
  typeIs(x, w, say, n) {
    const i = strip(x), t = this.T.of(i);
    if (i.kind === K.Identifier && i.sym?.callable) return say(w === "function" ? (i.sym.callable.optional ? `${this.name(i.sym)}.is_some()` : "true") : "false");
    if (R(t) !== "V") { const c = String(w === (t === "N" ? "number" : "boolean")); return say(this.simple(i) ? c : `{ ${this.natural(i)}; ${c} }`); }
    const c = this.val(i);
    switch (w) {
      case "string": return say(`${this.recv(c)}.is_text()`);
      case "number": return say(`${this.recv(c)}.is_num()`);
      case "boolean": return say(`${this.recv(c)}.is_bool()`);
      case "undefined": return say(`${this.recv(c)}.is_undef()`);
      case "object": return say(`js::is_object(${bare(c)})`);
      case "function": return say(`js::funcs::is(${bare(c)})`);
      default: refuse(n, "a kind not known");
    }
  }
  /* nothing happens in reading it, so it need not be read */
  simple(n) { n = strip(n); return n.kind === K.Identifier || n.kind === K.NumericLiteral || n.kind === K.StringLiteral || (n.kind === K.PrefixUnaryExpression && this.simple(n.operand)); }

  /* ---- making ---- */
  make(n) {
    const a = n.arguments || [];
    switch (n.expression.text) {
      case "Date":
        if (a.length > 1) refuse(n, "a Date of parts");
        if (!a.length) return "js::dates::new(js::host::now())";
        return R(this.T.of(a[0])) === "N" ? `js::dates::new(${bare(this.num(a[0]))})` : `js::dates::from(${bare(this.val(a[0]))})`;
      case "Set": case "WeakSet": return a.length ? `js::sets::set_of(${bare(this.val(a[0]))})` : "js::sets::new_set()";
      case "Map": case "WeakMap": return a.length ? `js::sets::map_of(${bare(this.val(a[0]))})` : "js::sets::new_map()";
      default: refuse(n, "a new of a kind not known");
    }
  }

  /* ---- functions ---- */
  sigType(q) { if (!q.sym || q.rest) return "V"; const t = R(q.sym.type); return q.def ? (t === "N" && !this.T.demand.has(q.sym) ? "N" : "V") : t; }
  callableSig(c) { return { params: c.params.map((t) => R(t || "V")), ret: c.ret === "U" ? "U" : R(c.ret || "V") }; }
  typeSig(s) { return `dyn Fn(${s.params.map(rep).join(", ")})${s.ret === "U" ? "" : " -> " + rep(s.ret)}`; }
  retOf(f) { return f.ret === "U" ? "U" : R(f.ret); }

  /* what a function's own parameters are, once called: the pattern taken apart, the default given, the kind it is read as */
  opening(f, sig, outer) {
    const names = [], lines = [];
    f.params.forEach((q, i) => {
      if (i >= sig.length) { if (outer?.receiver && i === sig.length && q.sym) { if (q.sym.refs.length) lines.push(`let ${this.name(q.sym)} = ${outer.receiver};`); return; } if (q.def && q.sym) { lines.push(this.binding(q.sym, bare(this.ex(q.def, R(q.sym.type))), R(q.sym.type))); return; } if (q.sym && !q.sym.refs.length) return; refuse(q.node, "a parameter nothing gives"); }
      const t = sig[i];
      if (!q.sym) { const p = this.t1(); names.push(`${p}: ${rep(t)}`); lines.push(...this.pattern(q.node.name, q.def ? `js::given(${p}, || ${bare(this.val(q.def))})` : p)); return; }
      const w = this.name(q.sym), T = R(q.sym.type);
      if (q.callable) { const s = this.typeSig(this.callableSig(q.callable)); names.push(`${w}: ${q.callable.optional ? `Option<&${s}>` : `&${s}`}`); return; }
      const uses = q.sym.refs.length > 0, plain = t === T && !q.def && !q.sym.cell;
      names.push(`${uses ? (plain && q.sym.writes.length ? "mut " : "") + w : "_" + (w.startsWith("r#") ? w.slice(2) : w)}: ${rep(t)}`);
      if (!uses || plain) return;
      const given = q.def ? `js::given(${w}, || ${bare(this.val(q.def))})` : w;
      lines.push(this.binding(q.sym, bare(this.to(given, t, T)), T));
    });
    for (let i = f.params.length; i < sig.length; i++) names.push(`_: ${rep(sig[i])}`);
    return { names, lines };
  }
  binding(y, code, t) { const w = this.name(y), T = rep(t); return y.cell ? `let ${w}: &Cell<${T}> = &Cell::new(${code});` : `let ${y.writes.length ? "mut " : ""}${w}: ${T} = ${code};`; }
  inside(f, ret, lines) {
    this.fnStack.push({ f, ret, loops: [] });
    const b = f.node.body;
    if (b.kind === K.Block) { lines.push(...this.block(b.statements)); if (ret !== "U" && falls(b)) lines.push(ret === "V" ? "UNDEF" : refuse(b, "an end with nothing to answer")); }
    else lines.push(ret === "U" ? this.stand(b) : bare(this.ex(b, ret)));
    this.fnStack.pop();
    return lines;
  }
  wrap(lines) { return lines.length === 1 && !lines[0].includes("\n") && lines[0].length < 160 ? `{ ${lines[0]} }` : `{\n${lines.map((l) => tab(l)).join("\n")}\n}`; }
  closure(f, sig, ret, how = {}) {
    const { names, lines } = this.opening(f, sig, how);
    this.inside(f, ret, lines);
    const body = !how.page ? this.wrap(lines) : ret === "V" ? `{ js::tidy(|| -> V ${this.wrap(lines)}) }` : this.wrap(["let _r = js::Region::new();", ...lines]);
    return `${how.move ? "move " : ""}|${names.join(", ")}|${ret === "U" ? "" : " -> " + rep(ret)} ${body}`;
  }
  /* a function handed to one that only calls it, in the kinds that one gives and wants */
  handOver(node, sig, ret, how) {
    const l = strip(node);
    if (isFn(l)) return this.closure(l.fnInfo, sig, ret, how);
    const f = this.W.fnOf(l), names = sig.map((t, i) => `a${i}`);
    const head = (used) => `|${names.map((w, i) => `${i < used ? w : "_"}: ${rep(sig[i])}`).join(", ")}|${ret === "U" ? "" : " -> " + rep(ret)}`;
    if (f) {
      if (f.params.some((q) => q.callable)) refuse(node, "a function that takes one, handed on");
      const args = f.params.map((q, i) => { const T = this.sigType(q); if (q.rest) refuse(node, "a rest handed on"); return i < sig.length ? bare(this.to(names[i], sig[i], T)) : i === sig.length && how?.receiver ? how.receiver : T === "N" ? "NAN" : "UNDEF"; });
      const r = this.retOf(f), c = this.called(f, args);
      return `${head(f.params.length)} { ${ret === "U" ? c + ";" : r === "U" ? `${c}; UNDEF` : bare(this.to(c, r, ret))} }`;
    }
    if (l.kind === K.Identifier && l.sym?.callable) {
      const s = this.callableSig(l.sym.callable), c = `${l.sym.callable.optional ? `js::called(${this.name(l.sym)})` : this.name(l.sym)}(${s.params.map((t, i) => (i < sig.length ? bare(this.to(names[i], sig[i], t)) : t === "N" ? "NAN" : "UNDEF")).join(", ")})`;
      return `${head(s.params.length)} { ${ret === "U" ? c + ";" : s.ret === "U" ? `${c}; UNDEF` : bare(this.to(c, s.ret, ret))} }`;
    }
    const lib = { "Boolean": (a) => [a, null], "String": (a, t) => [this.to(a, t, "V") + ".text()", "V"], "Number": (a, t) => [this.to(a, t, "N"), "N"], "Number.isFinite": (a, t) => [t === "N" ? `${a}.is_finite()` : `js::finite(${a})`, "B"], "Array.isArray": (a, t) => [t === "V" ? `${a}.is_arr()` : "false", "B"], "Number.isInteger": (a, t) => [`js::whole(${this.to(a, t, "V")})`, "B"] }[l.getText()];
    if (lib && !(l.kind === K.Identifier && l.sym)) { const [c, t] = lib("a0", sig[0]); return `${head(1)} { ${bare(this.to(c, t || sig[0], ret === "V" && !t ? "B" : ret))} }`; }
    /* a list's method tells it the place and the list as well, which a function of the caller's may read */
    refuse(node, R(this.T.of(l)) !== "V" ? "not a function" : "a function held as a value, handed on bare: write what it is asked, (x) => f(x)");
  }
  /* a function as a value */
  held(f, y) {
    const call = (args) => { const c = this.called(f, args), r = this.retOf(f); return r === "U" ? `{ ${c}; UNDEF }` : bare(this.to(c, r, "V")); };
    if (f.params.some((q) => q.callable)) refuse(f.node, "a function that takes one, as a value");
    if (y || f.level) return `js::funcs::new(Box::new(move |a: &[V]| -> V { ${call(f.params.map((q, i) => (q.rest ? `js::arrays::of(a.get(${i}..).unwrap_or(&[]))` : bare(this.to(`js::arg(a, ${i})`, "V", this.sigType(q))))))} }))`;
    const { names, lines } = this.opening(f, f.params.map(() => "V"));
    const first = names.map((w, i) => { const [, m, x] = /^(mut )?(.*): V$/.exec(w); return f.params[i].rest ? `let ${x} = js::arrays::of(a.get(${i}..).unwrap_or(&[]));` : `let ${m || ""}${x} = js::arg(a, ${i});`; });
    this.inside(f, "V", lines);
    return `js::funcs::new(Box::new(move |${names.length ? "a" : "_"}: &[V]| -> V ${this.wrap([...first, ...lines])}))`;
  }
  /* the call of a function of the engine's, its arguments written already */
  called(f, args) { return `${f.level ? this.fnName(f) : this.name(f.sym)}(${[...(f.lift || []).map((y) => this.name(y)), ...args].join(", ")})`; }

  args(f, n) {
    const a = [...n.arguments];
    if (a.some((x) => x.kind === K.SpreadElement)) { if (f.params[0]?.rest && a.length === 1) return [`js::arrays::listed(${bare(this.val(a[0].expression))})`]; refuse(n, "a list spread over a function's parameters"); }
    const out = f.params.map((q, i) => {
      if (q.rest) return i < a.length ? `js::arrays::of(&[${a.slice(i).map((x) => bare(this.val(x))).join(", ")}])` : "js::arrays::new(0)";
      const T = this.sigType(q);
      if (q.callable) return this.pass(q.callable, a[i], n);
      return a[i] ? bare(this.ex(a[i], T)) : T === "N" ? "NAN" : T === "V" ? "UNDEF" : refuse(n, "a yes or no not given");
    });
    for (const x of a.slice(f.params.length)) if (!f.params.at(-1)?.rest && !this.still(x)) refuse(x, "an argument the function does not take");
    return out;
  }
  /* working it out does nothing and cannot fail, whatever its names hold */
  quiet(n) {
    n = strip(n);
    if (n.kind === K.SpreadElement) return this.quiet(n.expression);
    if (n.kind === K.PrefixUnaryExpression) return this.quiet(n.operand);
    if (n.kind === K.ArrayLiteralExpression) return n.elements.every((e) => this.quiet(e));
    return isFn(n) || this.simple(n) || n.kind === K.TrueKeyword || n.kind === K.FalseKeyword || n.kind === K.NullKeyword;
  }
  /* reading it does nothing and cannot fail */
  still(n) { n = strip(n); return this.simple(n) || (n.kind === K.PropertyAccessExpression && this.still(n.expression)) || (n.kind === K.ObjectLiteralExpression && n.properties.every((p) => p.kind === K.PropertyAssignment && this.still(p.initializer))) || n.kind === K.TrueKeyword || n.kind === K.FalseKeyword || n.kind === K.NullKeyword; }
  pass(c, arg) {
    if (!arg) return "None";
    const s = this.callableSig(c), l = strip(arg);
    if (l.kind === K.Identifier && l.sym?.callable) { const o = l.sym.callable.optional, w = this.name(l.sym); return o === c.optional ? w : o ? `js::called(${w})` : `Some(${w})`; }
    /* on the page what it makes goes as it answers, before the one it is handed to can write that answer into something older */
    const own = isFn(l) ? l.fnInfo : null, f = `&${this.handOver(arg, s.params, s.ret, { page: own && s.ret !== "U" && makes(this.T, this.W, own) && keeps(this.W, own) })}`;
    return c.optional ? `Some(${f})` : f;
  }

  /* ---- calls ---- */
  call(n) {
    const c = this.callRaw(n);
    return c.ret === "U" ? `{ ${c.code}; UNDEF }` : c.code;
  }
  callRaw(n) {
    if (n.questionDotToken) refuse(n, "an optional call");
    const c = strip(n.expression), f = this.W.fnOf(c), a = n.arguments;
    const some = () => { if (a.some((x) => x.kind === K.SpreadElement)) refuse(n, "a list spread over a call"); return a.map((x) => bare(this.val(x))).join(", "); };
    if (f) return { code: this.called(f, this.args(f, n)), ret: this.retOf(f) };
    if (c.kind === K.Identifier) {
      if (c.sym?.callable) {
        const s = this.callableSig(c.sym.callable), w = c.sym.callable.optional ? `js::called(${this.name(c.sym)})` : this.name(c.sym);
        return { code: `${w}(${s.params.map((t, i) => (a[i] ? bare(this.ex(a[i], t)) : t === "N" ? "NAN" : "UNDEF")).join(", ")})`, ret: s.ret };
      }
      if (c.sym) return { code: `js::funcs::call(${bare(this.val(c))}, &[${some()}])` };
      const t = a[0] ? R(this.T.of(a[0])) : "V";
      switch (c.text) {
        case "String": return { code: !a[0] ? "EMPTY" : t === "N" ? `js::text::of_number(${bare(this.num(a[0]))})` : `${this.recv(this.val(a[0]))}.text()` };
        case "Number": return { code: a[0] ? this.num(a[0]) : "0.0" };
        case "Boolean": return { code: a[0] ? this.yes(a[0]) : "false" };
        case "isFinite": return { code: `${this.recv(this.num(a[0]))}.is_finite()` };
        case "isNaN": return { code: `${this.recv(this.num(a[0]))}.is_nan()` };
        case "structuredClone": return { code: `js::objects::clone(${bare(this.val(a[0]))})` };
        default: refuse(n, "a library call not known");
      }
    }
    if (c.kind === K.PropertyAccessExpression) return this.method(n, c, some);
    return { code: `js::funcs::call(${bare(this.val(c))}, &[${some()}])` };
  }
  library(n, base, m, a, some) {
    const one = (i = 0) => bare(this.val(a[i])), num = (i = 0) => bare(this.num(a[i])), t0 = a[0] && a[0].kind !== K.SpreadElement ? R(this.T.of(a[0])) : "V";
    switch (`${base}.${m}`) {
      case "Math.max": case "Math.min":
        if (a.length === 1 && a[0].kind === K.SpreadElement) return `js::${m}_of(${bare(this.val(a[0].expression))})`;
        if (a.some((x) => x.kind === K.SpreadElement)) { const e = this.array({ kind: K.ArrayLiteralExpression, elements: a, getText: () => n.getText(), getSourceFile: () => n.getSourceFile(), getStart: () => n.getStart() }); return `js::${m}_of(${e})`; }
        if (!a.length) return m === "max" ? "f64::NEG_INFINITY" : "f64::INFINITY";
        return a.slice(1).reduce((c, x) => `js::${m}(${c}, ${bare(this.num(x))})`, a.length === 1 ? num() : bare(this.num(a[0])));
      case "Math.abs": case "Math.floor": case "Math.ceil": case "Math.round": case "Math.sqrt": case "Math.log": return `js::${m}(${num()})`;
      case "Math.pow": return `js::pow(${num()}, ${num(1)})`;
      case "Object.keys": return `js::objects::keys_of(${one()})`;
      case "Object.values": return `js::objects::values_of(${one()})`;
      case "Object.entries": return `js::objects::entries_of(${one()})`;
      case "Object.fromEntries": return `js::objects::from_entries(${one()})`;
      case "Object.create": if (strip(a[0]).kind !== K.NullKeyword || a.length > 1) refuse(n, "an object made from another"); return "js::objects::new(0)";
      case "Object.freeze": return one();
      case "Object.hasOwn": return this.own(a[0], a[1]);
      case "Object.assign":
        if (a.length === 1) return one();
        if (a.some((x) => x.kind === K.SpreadElement)) refuse(n, "a list spread over Object.assign");
        if (strip(a[0]).kind === K.ObjectLiteralExpression && !strip(a[0]).properties.length) return `js::objects::merge(&[${a.slice(1).map((x) => bare(this.val(x))).join(", ")}])`;
        return `js::objects::assign_all(${one()}, &[${a.slice(1).map((x) => bare(this.val(x))).join(", ")}])`;
      case "Object.defineProperty": {
        const d = strip(a[2]), v = d.kind === K.ObjectLiteralExpression && d.properties.find((p) => p.name?.text === "value"), w = this.textOf(a[1]);
        if (!v) refuse(n, "a property described in a form not known");
        const all = ["enumerable", "writable", "configurable"].every((x) => d.properties.some((p) => p.name.text === x && p.initializer.kind === K.TrueKeyword));
        if (w === "_of" && d.properties.length === 1) return `js::objects::hide(${one()}, ${bare(this.val(v.initializer))})`;
        if (!all) refuse(n, "a property that is not a plain one");
        return `{ let ${this.t1()} = (); js::put(${one()}, ${bare(this.val(a[1]))}, ${bare(this.val(v.initializer))}); UNDEF }`.replace(/let t_\d+ = \(\); /, "");
      }
      case "Array.isArray": return t0 === "V" ? `${this.recv(this.val(a[0]))}.is_arr()` : "false";
      case "Number.isFinite": return t0 === "N" ? `${this.recv(this.num(a[0]))}.is_finite()` : `js::finite(${one()})`;
      case "Number.isInteger": return `js::whole(${one()})`;
      case "Number.isSafeInteger": return `js::safe_whole(${one()})`;
      case "JSON.parse": return `js::json::parse(${one()})`;
      case "JSON.stringify":
        if (a.length === 1) return `js::json::stringify(${one()})`;
        if (a.length === 2 && isFn(strip(a[1]))) return `js::json::stringify_with(${one()}, &${this.handOver(a[1], ["V", "V"], "V", {})})`;
        refuse(n, "a stringify in a form not known"); break;
      case "Date.parse": return `js::date_parse(${one()})`;
      case "Date.now": return "js::host::now()";
      default: refuse(n, "a library call not known");
    }
    void some;
  }
  own(o, key) { const w = this.textOf(key); return w !== null ? `js::objects::has(${bare(this.val(o))}, ${this.k(w)})` : `js::objects::has(${bare(this.val(o))}, js::key_of(${bare(this.val(key))}))`; }
  pattern_(n) { n = strip(n); if (n.kind === K.RegularExpressionLiteral) return n; if (n.kind === K.Identifier && n.sym) { const t = this.W.follow({ sym: n.sym }), i = strip(t.sym?.init); if (t.sym?.kind === "const" && i?.kind === K.RegularExpressionLiteral) return i; } if (n.kind === K.PropertyAccessExpression) { const t = this.W.target(n), i = strip(t?.sym?.init); if (i?.kind === K.RegularExpressionLiteral) return i; } return null; }
  regex(n) { const [src, flags] = this.patternOf(n), y = this.headed(n); return `${y ? this.name(y) : src}, "${flags}"`; }
  patternOf(n) { const [, src, flags] = /^\/([\s\S]*)\/([a-z]*)$/.exec(n.text); if (/[^gi]/.test(flags)) refuse(n, "a pattern's flag not known"); if (!READABLE.test(src.replace(READS, ""))) refuse(n, "a pattern in a form the crate's matcher does not read (engine-rs/src/rt/regex.rs)"); const h = src.includes('"#') ? "##" : src.includes('"') ? "#" : ""; return [`r${h}"${src}"${h}`, flags]; }
  /* the name a pattern goes by at its module's head, or null */
  headed(n) { const [d] = up(n), y = d.kind === K.VariableDeclaration ? d.name.sym : null; return y && y.level && y.form === "regex" ? y : null; }

  method(n, c, some) {
    const m = c.name.text, base = strip(c.expression), a = n.arguments, D = (code, ret) => ({ code, ret });
    if (c.questionDotToken || this.optional(c.expression)) refuse(n, "an optional call");
    if (base.kind === K.Identifier && !base.sym && LEVEL_GLOBALS.has(base.text)) return D(this.library(n, base.text, m, a, some));
    const said = base.getText();
    if (m === "apply" && (said === "Math.max" || said === "Math.min")) return D(`js::${said.slice(5)}_of(${bare(this.val(a[1]))})`);
    if (m === "call" && said === "Object.prototype.hasOwnProperty") return D(this.own(a[0], a[1]));
    const re = this.pattern_(base);
    if (re) {
      if (m === "test") return D(`js::regex::test(${this.regex(re)}, ${bare(this.val(a[0]))})`);
      if (m === "exec") return D(`js::regex::exec(${this.regex(re)}, ${bare(this.val(a[0]))})`);
      refuse(n, "a pattern's method not known");
    }
    const t = this.T.of(base), T = R(t);
    if (m === "toFixed") return D(`js::fixed(${bare(this.figureOf(base, m))}, ${this.digits(a[0])})`);
    if (m === "hasOwnProperty") return D(this.own(base, a[0]));
    if (!METHOD[m] && !["reduce", "slice", "concat"].includes(m) && THEIRS.has(m)) refuse(n, `the language's own '${m}', which has no word here`);
    if (!METHOD[m] && !["reduce", "slice", "concat"].includes(m)) return D(`js::funcs::call(${bare(this.recv(this.val(base)))}.get(${this.k(m)}), &[${some()}])`);
    if (T !== "V") refuse(n, "a method of a number or a yes/no");
    if (base.kind === K.NewExpression && base.expression.text === "Array" && m === "fill") return D(`js::arrays::filled(${bare(this.num(base.arguments[0]))}, ${bare(this.val(a[0]))})`);
    /* one that is not there is refused before what the method is given is worked out */
    const x0 = bare(this.val(base)), x = t === "V" && !a.every((y) => this.quiet(y)) ? `js::on(${x0}, ${this.k(m)})` : x0, one = (i = 0) => bare(this.val(a[i])), text = () => (t === "text" ? x : `js::own(${x}, ${this.k(m)})`);
    const both = (fn) => `js::arrays::${fn}(${x}`;
    switch (m) {
      case "map": case "flatMap": case "filter": case "some": case "every": case "find": case "findIndex": case "forEach": case "sort": {
        if (m === "sort" && !a.length) return D(`js::arrays::sort_text(${x})`);
        if (a.length !== 1) refuse(n, "a callback and more");
        const [sig0, ret] = CB[m], tables = m === "forEach" && (t === "map" || t === "set");
        const l = strip(a[0]), third = isFn(l) ? l.fnInfo.params.length > sig0.length : (this.W.fnOf(l)?.params.length || 0) > sig0.length;
        const recv = third ? this.t1() : x;
        const f = this.handOver(a[0], tables ? ["V", "V"] : sig0, ret, { receiver: third ? recv : null });
        /* what a Set and a Map tell a forEach second is no place but the key: one that reads it is written apart */
        const placed = (isFn(l) ? l.fnInfo.params.length : this.W.fnOf(l)?.params.length ?? 2) > 1;
        const fn = { flatMap: "flat_map", findIndex: "find_index", forEach: placed ? "for_each_placed" : "for_each" }[m] || m;
        const code = `${tables ? "js::sets::walk" : `js::arrays::${fn}`}(${recv}, &${f})`;
        const all = third ? `{ let ${recv} = ${x}; ${code}${ret === "U" ? "; UNDEF" : ""} }` : code;
        return D(all, ret === "U" && all === code ? "U" : undefined);
      }
      case "reduce": {
        const r = this.T.running(n) === "N" ? "N" : "V";
        const l = strip(a[0]), third = isFn(l) && l.fnInfo.params.length > 3, recv = third ? this.t1() : x;
        const f = this.handOver(a[0], [r, "V", "N"], r, { receiver: third ? recv : null });
        const code = `js::arrays::reduce${r === "N" ? "_n" : ""}(${recv}, &${f}, ${bare(this.ex(a[1], r))})`;
        return D(third ? `{ let ${recv} = ${x}; ${code} }` : code);
      }
      case "push":
        if (a.length === 1 && a[0].kind === K.SpreadElement) return D(`js::arrays::push_from(${x}, ${bare(this.val(a[0].expression))})`);
        if (a.length === 1) return D(`js::arrays::push_to(${x}, ${one()})`);
        return D(`js::arrays::push_all(${x}, &[${some()}])`);
      case "pop": case "shift": case "reverse": return D(`js::arrays::${m}(${x})`);
      case "splice": if (a.length < 2) refuse(n, "a splice to the end"); return D(`js::arrays::splice(${x}, ${bare(this.num(a[0]))}, ${bare(this.num(a[1]))}, &[${a.slice(2).map((y) => bare(this.val(y))).join(", ")}])`);
      case "join": return D(`js::arrays::join(${x}, ${a[0] ? one() : "UNDEF"})`);
      case "concat": if (a.some((y) => y.kind === K.SpreadElement)) refuse(n, "a list spread over concat"); return D(`js::arrays::concat(${x}, &[${some()}])`);
      case "slice": return D(`js::arrays::slice(${x}, ${a[0] ? bare(this.num(a[0])) : "0.0"}, ${!a[1] ? "f64::INFINITY" : R(this.T.of(a[1])) === "N" ? bare(this.num(a[1])) : `js::end(${one(1)})`})`);
      case "includes": case "indexOf": if (a.length > 1) refuse(n, "a search from a place"); return D(`${both(m === "includes" ? m : "index_of")}, ${one()})`);
      case "has": return D(`js::sets::has(${x}, ${one()})`);
      case "get": return D(`js::sets::map_get(${x}, ${one()})`);
      case "set": return D(`js::sets::map_set(${x}, ${one()}, ${one(1)})`);
      case "add": return D(`js::sets::add(${x}, ${one()})`);
      case "delete": return D(`js::sets::delete(${x}, ${one()})`);
      case "keys": case "values": if (a.length) refuse(n, "a method in a form not known"); return D(`js::sets::${m}(${x})`);
      case "entries": return D(`js::sets::pairs(${x})`);
      case "getTime": return D(`js::dates::get_time(${x})`);
      case "getUTCDay": return D(`js::dates::day_of_week(${x})`);
      case "getUTCDate": return D(`js::dates::day_of_month(${x})`);
      case "setUTCDate": return D(`js::dates::set_day_of_month(${x}, ${bare(this.num(a[0]))})`);
      case "toISOString": return D(`js::dates::to_iso(${x})`);
      case "trim": return D(`js::text::trim(${text()})`);
      case "toLowerCase": return D(`js::text::lower(${text()})`);
      case "toUpperCase": return D(`js::text::upper(${text()})`);
      case "normalize": return D(`js::text::normalize(${text()}, ${one()})`);
      case "split": if (a.length > 1 || this.pattern_(a[0])) refuse(n, "a split in a form not known"); return D(`js::text::split(${text()}, ${one()})`);
      case "startsWith": return D(`js::text::starts(${text()}, ${one()})`);
      case "endsWith": return D(`js::text::ends(${text()}, ${one()})`);
      case "padStart": return D(`js::text::pad_start(${text()}, ${bare(this.num(a[0]))}, ${a[1] ? one(1) : this.word(" ")})`);
      case "charAt": return D(`js::text::char_at(${text()}, ${bare(this.num(a[0]))})`);
      case "charCodeAt": return D(`js::text::code_at(${text()}, ${bare(this.num(a[0]))})`);
      case "replace": {
        const r = this.pattern_(a[0]), w = this.textOf(a[1]);
        if (isFn(strip(a[1])) || (w === null && this.T.of(a[1]) === "fn")) refuse(n, "a replace by a function");
        const tame = (x) => { x = strip(x); const c = this.textOf(x); return c !== null ? !c.includes("$") : this.T.of(x) === "N" || (x.kind === K.BinaryExpression && x.operatorToken.kind === K.PlusToken && tame(x.left) && tame(x.right)); };
        if (!tame(a[1])) refuse(n, "a replace by a text that may name a group");
        return D(r ? `js::regex::replace(${this.regex(r)}, ${text()}, ${one(1)})` : `js::regex::replace_text(${text()}, ${one()}, ${one(1)})`);
      }
      default: refuse(n, "a method not written yet");
    }
  }

  /* ---- storing ---- */
  store(y, code) {
    if (y.level) return `unsafe { ${this.name(y)}__ = ${code} }`;
    return y.cell ? `${this.name(y)}.set(${code})` : `${this.name(y)} = ${code}`;
  }
  drop(n) {
    const x = strip(n.expression);
    if (x.kind === K.PropertyAccessExpression) return `js::drop_key(${bare(this.val(x.expression))}, ${this.k(x.name.text)});`;
    const w = this.textOf(x.argumentExpression);
    return `js::drop_key(${bare(this.val(x.expression))}, ${w !== null ? this.k(w) : `js::key_of(${bare(this.val(x.argumentExpression))})`});`;
  }
  /* an assignment as a statement; `value`: the name its value is also left under, in the kind the whole expression answers */
  assign(n, stands) {
    const o = n.operatorToken.kind, x = strip(n.left), r = n.right, kind = R(this.T.of(n));
    if (!ASSIGN.has(o)) refuse(n, "an operator not known");
    const sign = { [K.PlusEqualsToken]: "+", [K.MinusEqualsToken]: "-", [K.AsteriskEqualsToken]: "*", [K.SlashEqualsToken]: "/" }[o];
    const made = (was, wasKind) => {   /* the new value, in `kind` */
      if (!sign) return bare(this.ex(r, kind));
      if (kind === "N") return `${this.to(was, wasKind, "N")} ${sign} ${this.num(r)}`;
      return this.T.of(x) === "text" || this.T.of(r) === "text" ? `js::cat(&[${bare(this.to(was, wasKind, "V"))}, ${bare(this.val(r))}])` : `js::add(${bare(this.to(was, wasKind, "V"))}, ${bare(this.val(r))})`;
    };
    if (x.kind === K.Identifier) {
      const y = this.W.follow({ sym: x.sym }).sym, Y = R(y.type), was = sign ? this.ident(x) : null;
      if (stands) return `${this.store(y, sign ? bare(this.to(made(was, Y), kind, Y)) : bare(this.ex(r, Y)))};`;
      const v = this.t1();
      return `{ let ${v} = ${made(was, Y)}; ${this.store(y, bare(this.to(v, kind, Y)))}; ${v} }`;
    }
    if (x.kind === K.PropertyAccessExpression) {
      const key = this.k(x.name.text), base = strip(x.expression);
      if (!sign && stands) return `js::objects::set(${bare(this.val(base))}, ${key}, ${bare(this.val(r))});`;
      const simple = base.kind === K.Identifier, b = simple ? bare(this.val(base)) : this.t1(), v = this.t1();
      const head = simple ? "" : `let ${b} = ${bare(this.val(base))}; `;
      if (stands) return head ? `{ ${head}js::objects::set(${b}, ${key}, ${bare(this.to(made(`${b}.get(${key})`, "V"), kind, "V"))}); }` : `js::objects::set(${b}, ${key}, ${bare(this.to(made(`${b}.get(${key})`, "V"), kind, "V"))});`;
      return `{ ${head}let ${v} = ${made(`${b}.get(${key})`, "V")}; js::objects::set(${b}, ${key}, ${bare(this.to(v, kind, "V"))}); ${v} }`;
    }
    if (x.kind === K.ElementAccessExpression) {
      const e = x.argumentExpression;
      if (!sign && stands) return `js::put(${bare(this.val(x.expression))}, ${bare(this.val(e))}, ${bare(this.val(r))});`;
      const b = this.t1(), i = this.t1(), v = this.t1(), head = `let (${b}, ${i}) = (${bare(this.val(x.expression))}, ${bare(this.val(e))});`;
      if (stands) return `{ ${head} js::put(${b}, ${i}, ${bare(this.to(made(`js::at(${b}, ${i})`, "V"), kind, "V"))}); }`;
      return `{ ${head} let ${v} = ${made(`js::at(${b}, ${i})`, "V")}; js::put(${b}, ${i}, ${bare(this.to(v, kind, "V"))}); ${v} }`;
    }
    refuse(n, "a place not known");
  }

  /* ---- statements ---- */
  /* an expression whose value nobody reads */
  stand(n) {
    n = strip(n);
    if (n.kind === K.BinaryExpression) {
      const o = n.operatorToken.kind;
      if (ASSIGN.has(o)) return this.assign(n, true);
      if (o === K.CommaToken) return `${this.stand(n.left)} ${this.stand(n.right)}`;
      if (o === K.AmpersandAmpersandToken) return `if ${bare(this.yes(n.left))} { ${this.stand(n.right)} }`;
      if (o === K.BarBarToken) return `if !${this.recv(this.yes(n.left))} { ${this.stand(n.right)} }`;
    }
    if (n.kind === K.ConditionalExpression) return `if ${bare(this.yes(n.condition))} { ${this.stand(n.whenTrue)} } else { ${this.stand(n.whenFalse)} }`;
    if (n.kind === K.DeleteExpression) return this.drop(n);
    if (n.kind === K.CallExpression) return `${this.callRaw(n).code};`;
    if ((n.kind === K.PrefixUnaryExpression || n.kind === K.PostfixUnaryExpression) && (n.operator === K.PlusPlusToken || n.operator === K.MinusMinusToken)) {
      const d = n.operator === K.PlusPlusToken ? "+" : "-", x = strip(n.operand);
      if (x.kind === K.Identifier) { const y = this.W.follow({ sym: x.sym }).sym, Y = R(y.type); return `${this.store(y, bare(this.to(`${this.to(this.ident(x), Y, "N")} ${d} 1.0`, "N", Y)))};`; }
      if (x.kind === K.PropertyAccessExpression) { const base = strip(x.expression), b = base.kind === K.Identifier ? bare(this.val(base)) : this.t1(), key = this.k(x.name.text), c = `js::objects::set(${b}, ${key}, V::num(${b}.get(${key}).n() ${d} 1.0));`; return base.kind === K.Identifier ? c : `{ let ${b} = ${bare(this.val(base))}; ${c} }`; }
      const b = this.t1(), i = this.t1();
      return `{ let (${b}, ${i}) = (${bare(this.val(x.expression))}, ${bare(this.val(x.argumentExpression))}); js::put(${b}, ${i}, V::num(js::at(${b}, ${i}).n() ${d} 1.0)); }`;
    }
    if (this.simple(n) || n.kind === K.NullKeyword) return "";
    return `let _ = ${this.natural(n)};`;
  }
  block(stmts) { const out = []; for (const s of stmts) { const c = this.stmt(s); if (c) out.push(mark(s) + c); } return out; }
  /* the reasons that stand over a statement */
  said(s) {
    const all = s.getSourceFile().text;
    return (ts.getLeadingCommentRanges(all, s.getFullStart()) || []).map((r) => { const t = all.slice(r.pos, r.end); return r.kind === K.SingleLineCommentTrivia ? "// " + t.slice(2).trim() : "/* " + t.slice(2, -2).trim().replace(/\/\*/g, "/ *").replace(/\*\//g, "* /") + " */"; });
  }
  inner(s) { return this.wrap(s.kind === K.Block ? this.block(s.statements) : this.block([s])); }
  get fn() { return this.fnStack[this.fnStack.length - 1]; }
  stmt(s) {
    switch (s.kind) {
      case K.VariableStatement: return s.declarationList.declarations.flatMap((d, i) => { const l = this.declared(d); if (i && l.length) l[0] = mark(d) + l[0]; return l; }).filter(Boolean).join("\n");
      case K.ExpressionStatement: return this.stand(s.expression);
      case K.EmptyStatement: return "";
      case K.Block: return this.inner(s);
      case K.FunctionDeclaration: return this.local(s.fnInfo);
      case K.IfStatement: { let c = `if ${bare(this.yes(s.expression))} ${this.inner(s.thenStatement)}`; if (s.elseStatement) c += ` else ${s.elseStatement.kind === K.IfStatement ? this.stmt(s.elseStatement) : this.inner(s.elseStatement)}`; return c; }
      case K.ReturnStatement: return this.leave(s);
      case K.ThrowStatement: { const e = strip(s.expression); if (e.kind !== K.NewExpression || e.expression.text !== "Error") refuse(s, "a throw of a kind not known"); return `js::host::throw(${bare(this.val(e.arguments[0]))});`; }
      case K.BreakStatement: case K.ContinueStatement: {
        if (s.label) refuse(s, "a label");
        const go = s.kind === K.ContinueStatement, L = this.fn.loops.findLast((l) => !go || !l.sw);
        if (!L) refuse(s, "a way out of a loop that is not here");
        if (go) { L.go = true; return L.step ? `break 'n${L.id};` : `continue 'c${L.id};`; }
        L.out = true; return `break 'c${L.id};`;
      }
      case K.WhileStatement: { const L = this.loop(); const b = this.wrap(["js::host::turn();", ...this.block(s.statement.kind === K.Block ? s.statement.statements : [s.statement])]); this.fn.loops.pop(); return `${L.out || L.go ? `'c${L.id}: ` : ""}while ${bare(this.yes(s.expression))} ${b}`; }
      case K.ForStatement: return this.count(s);
      case K.ForOfStatement: return this.each(s);
      case K.TryStatement: return this.attempt(s);
      case K.SwitchStatement: return this.choose(s);
      default: refuse(s, `a statement not known (${K[s.kind]})`);
    }
  }
  loop(more) { const L = { id: ++this.temp, ...more }; this.fn.loops.push(L); return L; }
  leave(s) {
    const { ret } = this.fn, v = s.expression ? (ret === "U" ? null : bare(this.ex(s.expression, ret))) : ret === "U" ? null : ret === "V" ? "UNDEF" : refuse(s, "a return with nothing in it");
    const does = s.expression && ret === "U" ? this.stand(s.expression) + " " : "";
    return `${does}return${v === null ? "" : " " + v};`;
  }
  /* try { } catch { }: the body runs in the host's own try, and what it returns is carried out of it */
  attempt(s) {
    if (s.finallyBlock || s.catchClause.variableDeclaration?.name.sym?.refs.length) refuse(s, "a catch that reads what was thrown");
    const falls_ = falls(s.tryBlock), answers = !falls_ || returns(s.tryBlock), mine = this.fn.loops, ret = this.fn.ret;
    if (answers && ret === "V") {
      /* a try that answers: what it answers, or what its catch does. One that may go on past its end says so by answering nothing */
      this.fn.loops = [];
      const lines = this.block(s.tryBlock.statements), end = s.catchClause.block.statements, back = end.length === 1 && end[0].kind === K.ReturnStatement && end[0].expression;
      this.fn.loops = mine;
      const asked = `js::host::trying(|| -> V ${this.wrap(falls_ ? [...lines, "UNDEF"] : lines)})`;
      if (!falls_ && back && strip(back).kind === K.NullKeyword) return `return ${asked}.unwrap_or(NULL);`;
      if (falls_ && !end.length) { const t = this.t1(); return `let ${t} = ${asked}.unwrap_or(UNDEF);\nif !${t}.is_undef() { return ${t}; }`; }
      refuse(s, "a try in a form not known");
    }
    if (answers) refuse(s, "a try that answers where no value is asked");
    this.fn.loops = [];
    const ok = this.t1(), body = this.wrap(this.block(s.tryBlock.statements));
    this.fn.loops = mine;
    const caught = this.block(s.catchClause.block.statements), lines = [`let ${ok} = js::host::attempt(|| ${body});`];
    if (caught.length) lines.push(`if !${ok} ${this.wrap(caught)}`); else lines[0] = `js::host::attempt(|| ${body});`;
    return lines.join("\n");
  }
  count(s) {
    const lines = [], i = s.initializer;
    if (i) lines.push(...(i.kind === K.VariableDeclarationList ? i.declarations.flatMap((d) => this.declared(d)) : [this.stand(i)]));
    const L = this.loop({ step: true });
    const body = s.statement.kind === K.Block ? this.block(s.statement.statements) : this.block([s.statement]);
    this.fn.loops.pop();
    const step = s.incrementor ? this.stand(s.incrementor) : "";
    const inner = L.go ? [`'n${L.id}: ${this.wrap(body)}`, step] : [...(body.some((l) => /^(\/\*@\d+:\d+\*\/)*let /.test(l)) ? [this.wrap(body)] : body), step];
    lines.push(`${L.out ? `'c${L.id}: ` : ""}${s.condition ? `while ${bare(this.yes(s.condition))}` : "loop"} ${this.wrap(["js::host::turn();", ...inner.filter(Boolean)])}`);
    return this.wrap(lines);
  }
  each(s) {
    const d = s.initializer.declarations[0], e0 = strip(s.expression), walked = e0.kind === K.CallExpression && strip(e0.expression).kind === K.PropertyAccessExpression && /^(keys|values|entries)$/.test(strip(e0.expression).name.text) && strip(e0.expression).expression.getText() !== "Object";
    if (walked) refuse(e0, "a Map's or a list's own keys, values or entries walked, where what is added on the way is met as well");
    const list = bare(this.val(s.expression));
    const L = this.loop();
    const lines = []; let w;
    if (d.name.kind === K.Identifier) { const y = d.name.sym, T = R(y.type); w = this.name(y); if (T !== "V" || y.cell) lines.push(this.binding(y, bare(this.to(w, "V", T)), T)); else if (y.writes.length) w = "mut " + w; } else { w = this.t1(); lines.push(...this.pattern(d.name, w)); }
    lines.push(...(s.statement.kind === K.Block ? this.block(s.statement.statements) : this.block([s.statement])));
    this.fn.loops.pop();
    return `${L.out || L.go ? `'c${L.id}: ` : ""}for ${w} in js::arrays::Iter::of(${list}) ${this.wrap(lines)}`;
  }
  choose(s) {
    const L = this.loop({ sw: true }), t = this.t1(), lines = [`let ${t} = ${bare(this.val(s.expression))};`];
    let tests = [], cs = s.caseBlock.clauses, last = false;
    for (const c of cs) {
      if (c.kind === K.DefaultClause) { if (c !== cs[cs.length - 1]) refuse(c, "a default that is not last"); last = true; } else { const w = this.textOf(c.expression); tests.push(w !== null ? `${t}.is(${bare(this.val(c.expression))})` : `js::same(${t}, ${bare(this.val(c.expression))})`); }
      if (!c.statements.length) continue;
      const body = this.block(c.statements), through = c.statements.every(falls);
      if (through && c !== cs[cs.length - 1]) refuse(c, "a case that runs into the next");
      lines.push(mark(c) + (last ? this.wrap(body) : `if ${tests.join(" || ")} ${this.wrap(body)}`));
      tests = [];
    }
    this.fn.loops.pop();
    return `${L.out ? `'c${L.id}: ` : ""}${this.wrap(lines)}`;
  }

  /* ---- names given ---- */
  declared(d) {
    if (d.name.kind !== K.Identifier) {
      if (this.W.engineOf(d.initializer)) return [];
      const w = this.t1();
      return [`let ${w} = ${bare(this.val(d.initializer))};`, ...this.pattern(d.name, w)];
    }
    const y = d.name.sym;
    if (y.fnInfo) return [this.local(y.fnInfo)];
    if (!y.level && y.kind === "const" && y.init && this.W.engineOf(y.init)) return [];
    if (!y.level && this.pattern_(d.name)) return [];
    const T = R(y.type);
    return [this.binding(y, d.initializer ? bare(this.ex(d.initializer, T)) : T === "V" ? "UNDEF" : refuse(d, "a name with no value yet"), T)];
  }
  pattern(p, src, deep = false) {
    const out = [];
    let at = src;
    if (!/^\w+$/.test(src)) { at = this.t1(); out.push(`let ${at} = ${src};`); }
    p.elements.forEach((e, i) => {
      if (e.kind === K.OmittedExpression) return;
      if (e.dotDotDotToken) {
        if (p.kind !== K.ObjectBindingPattern) refuse(e, "the rest of a list's pattern");
        const gone = p.elements.slice(0, i).map((x) => this.k((x.propertyName || x.name).text));
        out.push(this.binding(e.name.sym, `js::objects::without(${at}, &[${gone.join(", ")}])`, "V"));
        return;
      }
      const key = p.kind === K.ObjectBindingPattern ? (e.propertyName || e.name).text : null;
      let c = key !== null ? `${!deep && out.length <= (at === src ? 0 : 1) ? `js::must(${at}, ${this.k(key)})` : at}.get(${this.k(key)})` : `js::item(${at}, ${i})`;
      if (e.initializer) c = `js::given(${c}, || ${bare(this.val(e.initializer))})`;
      if (e.name.kind !== K.Identifier) { out.push(...this.pattern(e.name, c, true)); return; }
      const y = e.name.sym, T = R(y.type);
      out.push(this.binding(y, bare(this.to(c, "V", T)), T));
    });
    return out;
  }
  /* a function made inside another: a closure over copies of what it reads, or an item of its own where it is called before it is made */
  local(f) {
    const w = this.name(f.sym), ret = this.retOf(f), sig = f.params.map((q) => (q.callable ? null : this.sigType(q)));
    if (!f.sym.refs.length) return "";
    if (!f.rec) return `let ${w} = ${this.closure(f, sig, ret, { move: true, page: ret !== "U" && makes(this.T, this.W, f) && (walks(f.node.body) || left(this.W, f)) && keeps(this.W, f) })};`;
    const { names, lines } = this.opening(f, sig);
    this.inside(f, ret, lines);
    const kinds = [], held = f.lift.map((y) => {
      if (y.fnInfo) { const g = "F" + (kinds.length + 1); kinds.push(`${g}: Fn(${y.fnInfo.params.map((q) => (q.callable ? refuse(f.node, "a lifted function that takes one") : rep(this.sigType(q)))).join(", ")})${this.retOf(y.fnInfo) === "U" ? "" : " -> " + rep(this.retOf(y.fnInfo))} + Copy`); return `${this.name(y)}: ${g}`; }
      if (y.callable) return `${this.name(y)}: ${y.callable.optional ? `Option<&${this.typeSig(this.callableSig(y.callable))}>` : `&${this.typeSig(this.callableSig(y.callable))}`}`;
      return `${this.name(y)}: ${y.cell ? `&Cell<${rep(R(y.type))}>` : rep(R(y.type))}`;
    });
    return `fn ${w}${kinds.length ? `<${kinds.join(", ")}>` : ""}(${[...held, ...names].join(", ")})${ret === "U" ? "" : " -> " + rep(ret)} ${this.wrap(lines)}`;
  }
}
const strip2 = strip;
/* `a + b`, or a template with something in it */
const isJoined = (n) => n.kind === K.TemplateExpression || (n.kind === K.BinaryExpression && n.operatorToken.kind === K.PlusToken && !n.special);
const tab = (s) => s.split("\n").map((l) => (l ? "    " + l : l)).join("\n");

/* ---------------------------------------------------------------- the files */

/* what a function reads of the function it stands in: the names an item of its own is handed */
function captured(W, f) {
  const got = new Map();
  const seek = (g, met) => {
    if (met.has(g)) return; met.add(g);
    const visit = (n) => {
      if (n.kind === K.Identifier && n.sym && !n.sym.level && n.parent && !(n.parent.kind === K.PropertyAccessExpression && n.parent.name === n) && !(n.parent.kind === K.PropertyAssignment && n.parent.name === n)) {
        const y = n.sym;
        const own = y.decl.pos >= f.node.pos && y.decl.end <= f.node.end;
        if (!own && y !== f.sym) { if (y.fnInfo?.rec) seek(y.fnInfo, met); else if (!(y.kind === "const" && W.engineOf(y.init)) && strip(y.init)?.kind !== K.RegularExpressionLiteral) got.set(y, true); }
      }
      ts.forEachChild(n, visit);
    };
    visit(g.node);
  };
  seek(f, new Set());
  return [...got.keys()].filter((y) => !(y.decl.pos >= f.node.pos && y.decl.end <= f.node.end));
}
/* whether a function's body goes round, by a loop or by a list's own walk: what it makes on the way is then worth giving back when it answers */
const WALKS = new Set(["map", "flatMap", "filter", "forEach", "reduce", "sort", "some", "every", "find", "findIndex"]);
function walks(n) {
  if ([K.ForStatement, K.ForOfStatement, K.ForInStatement, K.WhileStatement, K.DoStatement].includes(n.kind)) return true;
  if (n.kind === K.CallExpression && n.expression.kind === K.PropertyAccessExpression && WALKS.has(n.expression.name.text)) return true;
  let yes = false;
  ts.forEachChild(n, (x) => { yes ||= walks(x); });
  return yes;
}
/* whether anything a function calls goes round, however far down */
function round(W, f, met = new Set()) {
  if (f.round !== undefined) return f.round;
  if (met.has(f)) return false;
  met.add(f);
  if (walks(f.node.body)) return f.round = true;
  let yes = false;
  const visit = (n) => { if (yes) return; if (n.kind === K.CallExpression) { const g = W.fnOf(n.expression); if (g && round(W, g, met)) { yes = true; return; } } ts.forEachChild(n, visit); };
  visit(f.node.body);
  return met.size > 1 && !yes ? yes : f.round = yes;
}
/* whether a function that does not go round itself is left something by one that does, and answers something else */
function left(W, f) {
  let yes = false;
  const own = (n) => { n = strip(n); return n.kind === K.CallExpression && W.fnOf(n.expression) ? n.arguments : null; };
  const visit = (n) => {
    if (yes) return;
    if (n.kind === K.ReturnStatement && n.expression) { const args = own(n.expression); if (args) { args.forEach(visit); return; } }
    if (n.kind === K.CallExpression) { const g = W.fnOf(n.expression); if (g && R(g.ret) === "V" && round(W, g)) { yes = true; return; } }
    ts.forEachChild(n, visit);
  };
  const body = f.node.body, args = body.kind === K.Block ? null : own(body);
  if (args) args.forEach(visit); else visit(body);
  return yes;
}
/* whether a function made inside another keeps what it makes to itself: neither it nor any function it asks sets a name of the one it stands in, which no barrier sees */
function keeps(W, f, met = new Set()) {
  if (met.has(f)) return true;
  met.add(f);
  if (f.params.some((q) => q.callable)) return false;
  const own = (y) => y.decl.pos >= f.node.pos && y.decl.end <= f.node.end;
  let yes = true;
  const visit = (n) => {
    if (!yes) return;
    if (n.kind === K.Identifier && n.sym && !n.sym.level && n.sym.decl && !own(n.sym)) {
      const y = n.sym;
      if (y.callable || (y.writes || []).some((w) => w.pos >= f.node.pos && w.end <= f.node.end) || (y.fnInfo && !keeps(W, y.fnInfo, met))) { yes = false; return; }
    }
    ts.forEachChild(n, visit);
  };
  visit(f.node);   /* what it is handed where nothing is said, too */
  return yes;
}
/* whether a function's own body makes anything in the arena */
function makes(T, W, f) {
  let yes = false;
  const visit = (n) => {
    if (yes) return;
    /* a text compared and nothing else is never made (`same`) */
    if (n.kind === K.BinaryExpression && [K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken].includes(n.operatorToken.kind) && isJoined(strip(n.right)) && T.of(n.right) === "text") {
      visit(n.left);
      const y = strip(n.right);
      if (y.kind === K.TemplateExpression) for (const s of y.templateSpans) visit(s.expression); else { const walk = (x) => { x = strip(x); if (isJoined(x) && T.of(x) === "text" && x.kind === K.BinaryExpression) { walk(x.left); walk(x.right); } else visit(x); }; walk(y); }
      return;
    }
    if ([K.ObjectLiteralExpression, K.ArrayLiteralExpression, K.TemplateExpression, K.NewExpression, K.ArrowFunction, K.FunctionExpression].includes(n.kind)) { yes = true; return; }
    if (n.kind === K.CallExpression) {
      const g = W.fnOf(n.expression), m = strip(n.expression);
      if (g) { if (R(g.ret) === "V") yes = true; } else if (m.kind === K.PropertyAccessExpression && (/^(slice|concat|split|replace|toFixed|toISOString|trim|toLowerCase|toUpperCase|normalize|padStart|charAt|map|filter|join|keys|values|entries|assign|stringify|parse)$/.test(m.name.text))) yes = true;
      else if (m.kind !== K.PropertyAccessExpression) yes = !["isFinite", "isNaN", "Number", "Boolean"].includes(m.text);
    }
    if (n.kind === K.BinaryExpression && n.operatorToken.kind === K.PlusToken && T.of(n) !== "N") yes = true;
    ts.forEachChild(n, visit);
  };
  visit(f.node.body);
  return yes;
}

Object.assign(Rust.prototype, {
  /* a refusal is kept and the next function read, so that one run names them all */
  item(f, over) { try { return this.itemOf(f, over); } catch (e) { if (!(e instanceof Refused)) throw e; this.refused.push(e.message); this.fnStack = []; return ""; } },
  itemOf(f, over) {
    const id = `${f.mod.name}.${f.sym ? f.sym.name : f.name}`;
    if (SKIP.has(id)) return "";
    const ret = this.retOf(f), sig = f.params.map((q) => (q.callable ? null : this.sigType(q)));
    const head = (names) => `pub fn ${this.fnName(f)}(${names.join(", ")})${ret === "U" ? "" : " -> " + rep(ret)}`;
    if (HAND[id]) return [...over, `${head([])} { ${bare(this.to(HAND[id][0], HAND[id][1], ret))} }`].join("\n");
    const { names, lines } = this.opening(f, sig);
    /* what a function makes is given back when it returns, but for its answer: where it goes round itself, and where it calls one that does, since what that
       one left goes too. One that is handed a function is not written so: that function may keep what it is told in a variable of its caller's */
    const tidy = !f.params.some((q) => q.callable) && makes(this.T, this.W, f), whole = tidy && ret === "V" && (walks(f.node.body) || left(this.W, f));
    if (tidy && ret !== "V") lines.unshift("let _r = js::Region::new();");
    this.inside(f, ret, lines);
    return [...over, whole ? `${head(names)} { js::tidy(|| -> V ${this.wrap(lines)}) }` : `${head(names)} ${this.wrap(lines)}`].join("\n");
  },
  file(M) {
    this.M = M; this.temp = 0;
    const out = [], start = [];
    const only = (y) => y.refs.length > 0 && y.refs.every((r) => { for (let f = M.enclosing(r); f; f = f.outer) { const id = `${M.name}.${f.sym?.name || f.name}`; if (SKIP.has(id) || HAND[id]) return true; } return false; });
    for (const s of M.statements) {
      const over = [mark(s)];
      if (s.kind === K.FunctionDeclaration) { out.push(this.item(s.fnInfo, over)); continue; }
      if (s.kind === K.ExpressionStatement) { this.fnStack.push({ ret: "U", loops: [] }); start.push(this.stand(s.expression)); this.fnStack.pop(); continue; }
      if (s.kind !== K.VariableStatement) refuse(s, "a statement of the module's own not known");
      let told = over;
      for (const d of s.declarationList.declarations) {
        if (M.dropped.has(d)) continue;
        if (!told.length) told = [mark(d)];
        if (d.name.kind !== K.Identifier) { if (this.W.engineOf(d.initializer)) continue; refuse(d, "a pattern at the head of a module"); }
        const y = d.name.sym;
        if (y.fnInfo) { out.push(this.item(y.fnInfo, told)); told = []; continue; }
        if (y.form === "alias" || only(y)) { continue; }
        if (y.form === "regex") { out.push([...told, `pub const ${this.name(y)}: &str = ${this.patternOf(strip(y.init))[0]};`].join("\n")); told = []; continue; }
        for (const n of y.writes) if (M.enclosing(n)) refuse(n, "a module's own name set by a function");   /* it would stand from one call to the next, and point at what the first had made */
        const w = this.name(y), T = R(y.type);
        this.fnStack.push({ ret: "U", loops: [] });
        const init = d.initializer ? bare(this.ex(d.initializer, T)) : "UNDEF";
        this.fnStack.pop();
        if (y.form === "const") out.push([...told, `pub const ${w}: ${rep(T)} = ${init};`].join("\n"));
        else if (y.form === "call") out.push([...told, `static mut ${w}__: V = UNDEF;`, `pub fn ${w}() -> V { unsafe { if ${w}__.is_undef() { ${w}__ = js::stays(${init}); } ${w}__ } }`].join("\n"));
        else { out.push([...told, `static mut ${w}__: ${rep(T)} = ${T === "N" ? "0.0" : T === "B" ? "false" : "UNDEF"};`, `pub fn ${w}() -> ${rep(T)} { unsafe { ${w}__ } }`].join("\n")); start.push(`unsafe { ${w}__ = ${init}; }`); }
        told = [];
      }
    }
    for (const [name, e] of M.exports) if (e.node && isFn(e.node)) { e.node.fnInfo.name = name; out.push(this.item(e.node.fnInfo, [mark(e.node.parent)])); }
    if (M.whole) {
      const es = [...M.exports].map(([w, e]) => { const z = this.W.follow(e).sym; return [this.k(w), bare(this.to(this.name(z) + (z.form === "const" ? "" : "()"), R(z.type), "V"))]; });
      out.push(["/// The module itself, where it is handed on as a value.", "static mut whole__: V = UNDEF;", "pub fn whole() -> V { unsafe { whole__ } }"].join("\n"));
      start.push(`unsafe { whole__ = js::objects::lit(&[${es.map((x) => x[0]).join(", ")}], &[${es.map((x) => x[1]).join(", ")}]); }`);
    }
    const own = M.syms.filter((y) => y.level && y.form === "call" && !this.W.inDropped(y.decl)).map((y) => `${this.name(y)}__`);
    const uses = [...this.W.mods.values()].filter((X) => X !== M && out.concat(start).some((t) => t.includes(X.rust + "::"))).map((X) => X.rust);
    return [`//! ${M.name}: engine/${M.name}.mjs, written in Rust by tools/rustgen.mjs. Edit the JavaScript, then \`node tools/rustgen.mjs --sync\`.`, "",
      ...(uses.length ? [`use super::{${uses.join(", ")}};`] : []),
      "use crate::rt::{self as js, arrays, dates, funcs, host, json, objects, regex, sets, text, words::k, EMPTY, FALSE, NAN, NULL, TRUE, UNDEF, V};", "use crate::{cat, key, list, obj, s, spread, take, val};", "use std::cell::Cell;", "",
      ...out.filter(Boolean).flatMap((t) => [t, ""]),
      "/// What the module works out once, when the engine starts.", `pub fn start() ${this.wrap(start.length ? start : ["{}"])}`,
      ...(own.length ? ["/// What it keeps for one call alone: `v` in its place, and what stood there answered.", `pub fn own(v: [V; ${own.length}]) -> [V; ${own.length}] { unsafe { [${own.map((w, i) => `std::mem::replace(&mut ${w}, v[${i}])`).join(", ")}] } }`] : []), ""].join("\n");
  },
  /* the functions the JavaScript may ask for, by name, and what a module exports that is none: asked for with nothing. The rule tables stay engine/rules.mjs's */
  exported() {
    /* beside its name, how many arguments an export reads: a page hands over no more (rt/hold.rs). MOST where it reads what it is given */
    /* the modules the Desk's page asks: its own build answers for these alone (engine-rs/Cargo.toml, feature page) */
    const out = [], MOST = 16, PAGE = ["pricing", "position", "snapshot"];
    for (const name of MODULES) {
      const M = this.W.mods.get(name);
      for (const [w, e] of M.exports) {
        const t = this.W.follow(e), f = t.sym ? t.sym.fnInfo : isFn(t.node || {}) ? t.node.fnInfo : null, z = t.sym;
        if (!f && z && z.level && z.mod === M && name !== "rules" && ["const", "static", "regex"].includes(z.form)) {
          this.M = { consts: new Set() };
          if (z.form === "regex" && this.patternOf(strip(z.init))[1]) refuse(z.decl, "a pattern with a flag, handed on");
          const held = z.form === "regex" ? `s!(${this.name(z)})` : z.form === "static" ? "*" + this.name(z) : bare(this.to(this.name(z), R(z.type), "V"));
          if (z.form === "regex") this.words.add(/^\/([\s\S]*)\/$/.exec(strip(z.init).text)[1]);
          out.push(`    #[cfg(not(feature = "page"))] ("${name}.${w}", 0, |_| ${held}),`); continue;
        }
        if (!f || SKIP.has(`${name}.${w}`) || WITHIN.has(`${name}.${w}`) || f.mod !== M) continue;
        const at = PAGE.includes(name) ? "    " : `    #[cfg(not(feature = "page"))] `;
        if (BY_HAND[`${name}.${w}`]) { out.push(`${at}("${name}.${w}", ${MOST}, crate::hand::${BY_HAND[`${name}.${w}`]}),`); continue; }
        this.M = { consts: new Set() };
        const args = f.params.map((q, i) => {
          if (q.rest) return `js::arrays::of(a.get(${i}..).unwrap_or(&[]))`;
          if (!q.callable) return bare(this.to(`js::arg(a, ${i})`, "V", this.sigType(q)));
          const s = this.callableSig(q.callable), c = `&|${s.params.map((t2, j) => `x${j}: ${rep(t2)}`).join(", ")}|${s.ret === "U" ? "" : " -> " + rep(s.ret)} { ${bare(this.to(`js::funcs::call(js::arg(a, ${i}), &[${s.params.map((t2, j) => bare(this.to(`x${j}`, t2, "V"))).join(", ")}])`, "V", s.ret === "U" ? "V" : s.ret))}${s.ret === "U" ? ";" : ""} }`;
          return q.callable.optional ? `if js::funcs::is(js::arg(a, ${i})) { Some(${c}) } else { None }` : c;
        });
        const r = this.retOf(f), call = `${M.rust}::${raw(f.sym ? f.sym.name : f.name)}(${args.join(", ")})`;
        out.push(`${at}("${name}.${w}", ${f.params.some((q) => q.rest) ? MOST : f.params.length}, |a| ${r === "U" ? `{ ${call}; UNDEF }` : bare(this.to(call, r, "V"))}),`);
      }
    }
    return out;
  },
  files() {
    const files = new Map();
    for (const f of this.W.fns) if (f.rec) f.lift = captured(this.W, f);
    for (const M of this.W.mods.values()) files.set(`engine-rs/src/port/${M.rust}.rs`, this.file(M));
    for (const M of this.W.mods.values()) if (M.whole) files.set(`engine-rs/src/port/${M.rust}.rs`, this.file(M));
    if (this.refused.length) throw new Refused(this.refused.join("\n"));
    const exps = this.exported();
    const own = [...this.W.mods.values()].flatMap((M) => { const n = /pub fn own\(v: \[V; (\d+)\]\)/.exec(files.get(`engine-rs/src/port/${M.rust}.rs`)); return n ? [[M.rust, +n[1]]] : []; });
    files.set("engine-rs/src/port/mod.rs", [`//! port: the engine's modules, each written in Rust from its JavaScript by tools/rustgen.mjs, and the functions the JavaScript may ask for.`, "",
      "#![allow(non_snake_case, non_upper_case_globals, unused_variables, unused_assignments, unused_imports, unused_mut, unused_parens, unused_braces, unreachable_code, static_mut_refs, clippy::all)]", "",
      ...[...this.W.mods.values()].map((M) => `pub mod ${M.rust};`), "", "use crate::rt::{self as js, NAN, UNDEF, V};", "use crate::s;", "",
      "/// Each module's own tables and constants, in the order one needs another.", `pub fn start() { ${[...this.W.mods.values()].map((M) => `${M.rust}::start();`).join(" ")} }`,
      "/// What the modules keep for one call alone. A call takes it at its start and puts back at its end what stood there: it may itself have been",
      "/// made by a function of the caller's that another call is asking.",
      `pub type Own = (${own.map(([, n]) => `[V; ${n}],`).join(" ")});`,
      `pub fn own(v: Option<Own>) -> Own { let v = v.unwrap_or((${own.map(([, n]) => `[UNDEF; ${n}],`).join(" ")})); (${own.map(([m], i) => `${m}::own(v.${i}),`).join(" ")}) }`, "",
      "pub static EXPORTS: &[(&str, u32, fn(&[V]) -> V)] = &[", ...exps, "];", ""].join("\n"));
    /* the words: the fields of a row first, then the other keys, then the rest. An object says which keys it has not by a mask of 64 bits, a key's bit
       being its number's last six (rt/objects.rs), so no two of a row's fields share one and what a row has not is never looked for */
    const keys = [...ROW, ...[...this.keys].filter((w) => !INBORN.includes(w) && !ROW.includes(w)).sort()], rest = [...this.words].filter((w) => !this.keys.has(w) && w !== "" && !INBORN.includes(w)).sort();
    const all = ["", ...INBORN, ...keys, ...rest], order = all.map((w, i) => [Buffer.from(w), i]).sort((a, b) => Buffer.compare(a[0], b[0])).map((x) => x[1]);
    const lines = (xs, n) => { const out = []; for (let i = 0; i < xs.length; i += n) out.push("    " + xs.slice(i, i + n).join(", ") + ","); return out; };
    files.set("engine-rs/src/rt/words.rs", ["//! Every key and word the engine's code names, written by tools/rustgen.mjs: a word's place here is its atom's number.", "",
      `pub const WORDS: [&str; ${all.length}] = [`, ...lines(all.map(quoted), 12), "];", "/// Their places in the order of their bytes, for the look up while compiling.", `pub static ORDER: [u16; ${all.length}] = [`, ...lines(order.map(String), 24), "];",
      "/// How many of the first are the names every object of the language answers to.", `pub const INBORN: u32 = ${INBORN.length};`,
      "/// The keys that are names.", "#[allow(non_upper_case_globals)]", "pub mod k {", "    use super::super::K;", ...[...INBORN.filter((w) => this.keys.has(w)), ...keys].map((w) => [w, all.indexOf(w)]).filter(([w]) => ident(w)).map(([w, i]) => `    pub const ${raw(w)}: K = K(${i});`), "}", ""].join("\n"));
    return files;
  },
});

export function generate(read) { return new Rust(new World(read)).files(); }

const main = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (main) {
  let files;
  try { files = generate((m) => fs.readFileSync(path.join(ROOT, "engine", m + ".mjs"), "utf8")); }
  catch (e) { if (!(e instanceof Refused)) throw e; console.error("rustgen refuses:\n" + e.message); process.exit(1); }
  const check = process.argv.includes("--check");
  let off = 0;
  for (const [p, text] of files) {
    const at = path.join(ROOT, p), was = fs.existsSync(at) ? fs.readFileSync(at, "utf8") : null;
    if (was === text) continue;
    off++;
    if (check) console.error(`${p} is not what engine/ says: node tools/rustgen.mjs --sync`);
    else { fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, text); console.log("wrote " + p + " (" + text.length + " bytes)"); }
  }
  if (check && off) process.exit(1);
  if (check) console.log("engine-rs/src/port is engine/, in Rust");
}
