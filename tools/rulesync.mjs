#!/usr/bin/env node
/* tools/rulesync.mjs: THE PRICING TABLES IN THE ENGINE, from the one place they are set (engine/rules.mjs).
 *
 * The page, the Workers and the tools read the tables off the module; the engine carries them compiled. This writes engine-rs/src/port/rules.rs from the
 * module's own text, so a figure is changed in one file and its reason stands beside it there.
 *
 *   node tools/rulesync.mjs --sync     write the Rust; then node tools/wasm.mjs --build, which does this first
 *   node tools/rulesync.mjs --check    exit 1 where the Rust is not what the module says (the gate; it needs no Rust)
 *
 * A TABLE HOLDS WHAT IS WRITTEN IN IT: objects, lists, words, figures, true, false, null, another table by its name, words joined by a plus and Number()
 * of them. Anything worked out is refused with its line: it belongs in a function of the crate. */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FROM = join("engine", "rules.mjs"), TO = join("engine-rs", "src", "port", "rules.rs"), WIDE = 160;

/** The module's text written in Rust. */
export function written(text) {
  /* asked for as a table is written, never as this file loads: tools/wasm.mjs imports it, and CI's job for the crate installs no package */
  const ts = createRequire(import.meta.url)("typescript"), K = ts.SyntaxKind;
  const file = ts.createSourceFile("rules.mjs", text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS), tables = [], plain = new Map(), whole = [];
  const refuse = (n, why) => { throw new Error(`engine/rules.mjs:${file.getLineAndCharacterOfPosition(n.getStart()).line + 1}: ${why}: ${n.getText().slice(0, 80)}`); };
  const word = (s) => JSON.stringify(s).replace(/\\u([0-9a-f]{4})/g, "\\u{$1}").replace(/[\u007f-\u00a0\u2000-\u206f\ufeff]/g, (c) => `\\u{${c.charCodeAt(0).toString(16)}}`);
  const figure = (n) => { const t = String(Number(n.text)); return /^\d+$/.test(t) ? t + ".0" : /^\d+\.\d+$/.test(t) ? t : refuse(n, "a figure in a form not known"); };
  const key = (n) => (ts.isIdentifier(n) ? (n.text === "ref" ? "r#ref" : n.text) : ts.isStringLiteral(n) ? word(n.text) : ts.isNumericLiteral(n) ? word(String(Number(n.text))) : refuse(n, "a key worked out"));
  const joined = (n) => (ts.isBinaryExpression(n) && n.operatorToken.kind === K.PlusToken ? [...joined(n.left), ...joined(n.right)] : ts.isStringLiteral(n) ? [word(n.text)] : refuse(n, "only words are joined"));
  const named = (n) => (plain.has(n.text) ? n.text : tables.some((t) => t.name === n.text) ? "*" + n.text : refuse(n, "no table above it has that name"));
  /* a value as [open, its parts, close], or the text of it; one in quotes, a figure or a word of the language as it stands */
  const value = (n) => {
    if (ts.isParenthesizedExpression(n)) return value(n.expression);
    if (ts.isStringLiteral(n)) return word(n.text);
    if (ts.isNumericLiteral(n)) return figure(n);
    if (ts.isPrefixUnaryExpression(n) && n.operator === K.MinusToken && ts.isNumericLiteral(n.operand)) return "-" + figure(n.operand);
    if (n.kind === K.TrueKeyword || n.kind === K.FalseKeyword || n.kind === K.NullKeyword) return n.getText().toUpperCase();
    if (ts.isIdentifier(n)) return named(n);
    if (ts.isBinaryExpression(n)) return ["cat![", joined(n), "]"];
    if (ts.isCallExpression(n) && n.expression.getText() === "Number" && n.arguments.length === 1) return `cat![${joined(n.arguments[0]).join(", ")}].n()`;
    if (ts.isArrayLiteralExpression(n)) return n.elements.length ? ["list![", n.elements.map(value), "]"] : "list![]";
    if (ts.isObjectLiteralExpression(n)) n.properties.reduce((met, p) => { const k = p.name && p.name.text; return met.has(k) ? refuse(p, "a key met twice in one table: JavaScript keeps the last, the engine the first") : met.add(k); }, new Set());
    if (ts.isObjectLiteralExpression(n)) return n.properties.length ? ["obj! {", n.properties.map((p) => (ts.isPropertyAssignment(p) ? [key(p.name) + ": ", value(p.initializer)]
      : ts.isShorthandPropertyAssignment(p) ? (named(p.name) === p.name.text ? p.name.text : [p.name.text + ": ", named(p.name)]) : refuse(p, "a part of an object not known"))), "}"] : "obj! {}";
    return refuse(n, "worked out, and a table holds what is written in it");
  };
  /* laid out: whole on its line where it fits, else a part a line */
  const flat = (v) => (typeof v === "string" ? v : v.length === 2 ? v[0] + flat(v[1]) : v[0] === "obj! {" ? `obj! { ${v[1].map(flat).join(", ")} }` : v[0] + v[1].map(flat).join(", ") + v[2]);
  const lay = (v, pad, lead) => {
    const one = flat(v);
    if (typeof v === "string" || pad.length + lead + one.length < WIDE) return one;
    if (v.length === 2) return v[0] + lay(v[1], pad, v[0].length);
    return v[0] + "\n" + v[1].map((x) => `${pad}    ${lay(x, pad + "    ", 0)},\n`).join("") + pad + v[2];
  };
  const out = [];
  for (const s of file.statements) {
    if (ts.isExportAssignment(s)) continue;
    if (!ts.isVariableStatement(s) || !(s.declarationList.flags & ts.NodeFlags.Const) || s.declarationList.declarations.length !== 1) refuse(s, "the module holds tables, each a const of its own");
    const d = s.declarationList.declarations[0], name = d.name.text, i = d.initializer;
    whole.push(name);
    if (ts.isNumericLiteral(i)) { plain.set(name); out.push(`pub const ${name}: f64 = ${figure(i)};`); continue; }
    if (i.kind === K.TrueKeyword || i.kind === K.FalseKeyword) { plain.set(name); out.push(`pub const ${name}: bool = ${i.getText()};`); continue; }
    out.push(`pub static ${name}: js::Table = js::Table::of(|| ${lay(value(i), "", 0)});`);
    tables.push({ name });
  }
  const said = file.statements.find((s) => ts.isExportAssignment(s)), last = whole[whole.length - 1];
  if (!said || said.expression.getText() !== last) throw new Error("engine/rules.mjs must end by exporting the object of all its tables");
  const parts = whole.filter((n) => n !== last).map((n) => (plain.has(n) ? n : [n + ": ", "*" + n]));
  return ["//! rules: the pricing tables, written by tools/rulesync.mjs from engine/rules.mjs, where each figure stands with its reason. Change it there, then", "//! node tools/wasm.mjs --build.", "",
    "use crate::rt::{self as js, FALSE, NULL, TRUE};", "use crate::{cat, list, obj};", "", ...out.flatMap((t) => [t, ""]),
    "/// The tables by name, where they are handed on together.", `pub static whole: js::Table = js::Table::of(|| ${lay(["obj! {", parts, "}"], "", 0)});`, "",
    "/// What the module works out once, when the engine starts.", `pub fn start() { js::fill(&[${[...tables.map((t) => t.name), "whole"].map((n) => "&" + n).join(", ")}]) }`, ""].join("\n");
}

const lf = (p) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
/** The Rust as the module would have it, written where it is not; whether it was. */
export function sync(root = REPO) {
  const due = written(lf(join(root, FROM)));
  if (lf(join(root, TO)) === due) return true;
  writeFileSync(join(root, TO), due);
  return false;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2];
  if (mode === "--sync") console.log(sync() ? "engine-rs/src/port/rules.rs is what engine/rules.mjs says" : "wrote engine-rs/src/port/rules.rs: now node tools/wasm.mjs --build");
  else if (mode === "--check") {
    if (lf(join(REPO, TO)) !== written(lf(join(REPO, FROM)))) { console.error("engine-rs/src/port/rules.rs is not what engine/rules.mjs says: node tools/wasm.mjs --build"); process.exit(1); }
    console.log("ok: the engine's pricing tables are engine/rules.mjs");
  } else { console.error("usage: node tools/rulesync.mjs --sync | --check"); process.exit(2); }
}
