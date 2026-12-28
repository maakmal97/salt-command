# mkgen.py <tree>: tools/rustgen.mjs of that tree with a mark before each statement, property, element, operand and item: where in the JavaScript it stands
import sys
T=sys.argv[1]; OUT=sys.argv[2]
t=open(T+"/tools/rustgen.mjs",encoding="utf8").read()
def sub(a,b,n=1):
    global t
    if t.count(a)!=n: raise SystemExit(f"{t.count(a)} of: {a[:120]}")
    t=t.replace(a,b)
sub('const where = (n) =>','const mark = (n) => (n && typeof n.pos === "number" && n.pos >= 0 && n.getStart ? `/*@${n.getStart()}:${n.end}*/` : "");\nconst where = (n) =>')
# statements
sub('block(stmts) { const out = []; for (const s of stmts) { out.push(...this.said(s)); const c = this.stmt(s); if (c) out.push(c); } return out; }',
    'block(stmts) { const out = []; for (const s of stmts) { const c = this.stmt(s); if (c) out.push(mark(s) + c); } return out; }')
sub('case K.VariableStatement: return s.declarationList.declarations.flatMap((d) => this.declared(d)).join("\\n");',
    'case K.VariableStatement: return s.declarationList.declarations.flatMap((d, i) => { const l = this.declared(d); if (i && l.length) l[0] = mark(d) + l[0]; return l; }).filter(Boolean).join("\\n");')
sub('body.some((l) => /^let /.test(l))','body.some((l) => /^(\\/\\*@\\d+:\\d+\\*\\/)*let /.test(l))')
# a switch's cases
sub('lines.push(last ? this.wrap(body) : `if ${tests.join(" || ")} ${this.wrap(body)}`);','lines.push(mark(c) + (last ? this.wrap(body) : `if ${tests.join(" || ")} ${this.wrap(body)}`));')
# properties
sub('&[${ps.map(value).join(", ")}])`;','&[${ps.map((p) => mark(p) + value(p)).join(", ")}])`;')
sub('if (p.kind === K.SpreadAssignment) out.push(`js::objects::assign(${o}, ${bare(this.val(p.expression))});`);','if (p.kind === K.SpreadAssignment) out.push(`${mark(p)}js::objects::assign(${o}, ${bare(this.val(p.expression))});`);')
sub('else if (plain(p)) out.push(`js::objects::set(','else if (plain(p)) out.push(`${mark(p)}js::objects::set(')
sub('out.push(`let ${c} = ${bare(this.val(p.name.expression))}.text(); js::put(${o}, ${c}, ${value(p)});`);','out.push(`${mark(p)}let ${c} = ${bare(this.val(p.name.expression))}.text(); js::put(${o}, ${c}, ${value(p)});`);')
sub('out.push(`let ${o} = js::objects::copy(${bare(this.val(ps[0].expression))}, ${ps.length - 1});`)','out.push(`let ${o} = js::objects::copy(${mark(ps[0])}${bare(this.val(ps[0].expression))}, ${ps.length - 1});`)')
# elements
sub('`js::arrays::of(&[${es.map((e) => bare(this.val(e))).join(", ")}])` : "js::arrays::new(0)";','`js::arrays::of(&[${es.map((e) => mark(e) + bare(this.val(e))).join(", ")}])` : "js::arrays::new(0)";')
sub('es.map((e) => (e.kind === K.SpreadElement ? `js::arrays::extend(${a}, ${bare(this.val(e.expression))});` : `js::arrays::push(${a}, ${bare(this.val(e))});`)).join(" ")','es.map((e) => mark(e) + (e.kind === K.SpreadElement ? `js::arrays::extend(${a}, ${bare(this.val(e.expression))});` : `js::arrays::push(${a}, ${bare(this.val(e))});`)).join(" ")')
# operands
sub('if (want === "B") return `(${this.yes(a)} || ${this.yes(b)})`;','if (want === "B") return `(${this.yes(a)} || ${mark(b)}${this.yes(b)})`;')
sub('if (want === "B") return `(${this.yes(a)} && ${this.yes(b)})`;','if (want === "B") return `(${this.yes(a)} && ${mark(b)}${this.yes(b)})`;')
sub('return parts.map((p) => bare(this.val(p)));','return parts.map((p) => mark(p) + bare(this.val(p)));')
# the branches of a choice
sub('return `(if ${bare(this.yes(n.condition))} { ${bare(this.ex(n.whenTrue, want))} } else { ${bare(this.ex(n.whenFalse, want))} })`;','return `(if ${bare(this.yes(n.condition))} { ${mark(n.whenTrue)}${bare(this.ex(n.whenTrue, want))} } else { ${mark(n.whenFalse)}${bare(this.ex(n.whenFalse, want))} })`;')
# items
sub('const over = this.said(s);','const over = [mark(s)];')
sub('for (const d of s.declarationList.declarations) {\n        if (M.dropped.has(d)) continue;','for (const d of s.declarationList.declarations) {\n        if (M.dropped.has(d)) continue;\n        if (!told.length) told = [mark(d)];')
sub('for (const [name, e] of M.exports) if (e.node && isFn(e.node)) { e.node.fnInfo.name = name; out.push(this.item(e.node.fnInfo, [])); }','for (const [name, e] of M.exports) if (e.node && isFn(e.node)) { e.node.fnInfo.name = name; out.push(this.item(e.node.fnInfo, [mark(e.node.parent)])); }')
import re
t,n=re.subn(r'const ROOT = [^;]*;','const ROOT = process.env.TREE;',t,count=1); assert n==1
t,n=re.subn(r'import ts from "typescript";','import { createRequire } from "node:module"; const ts = createRequire(process.env.TREE + "/package.json")("typescript");',t); assert n==1
# the plain text, with its marks: the form is given to it by run2.mjs
sub('import { formed } from "./rustform.mjs";\n','')
sub('return formed(new Rust(new World(read)).files());','return new Rust(new World(read)).files();')
open(OUT,"w",encoding="utf8").write(t)
