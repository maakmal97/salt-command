/* how many of the engine's comments the generated Rust carries, and where those it does not carry stand */
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
const T = process.argv[2]; const ts = createRequire(path.join(T, "package.json"))("typescript"); const K = ts.SyntaxKind;
const MODULES = ["rules", "pinned", "expect", "oneoff", "rid", "sort", "pricing", "position", "snapshot", "book-inputs", "held", "vault-check", "stages", "apply"];
let tot = 0, bytes = 0, lost = 0, lostB = 0; const by = {};
for (const m of MODULES) {
  const text = fs.readFileSync(path.join(T, "engine", m + ".mjs"), "utf8"), sf = ts.createSourceFile(m, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const rust = fs.readFileSync(path.join(T, "engine-rs/src/port", m.replace(/-/g, "_") + ".rs"), "utf8").replace(/\s+/g, " ");
  const all = new Map();
  const visit = (n) => { for (const r of [...(ts.getLeadingCommentRanges(text, n.getFullStart()) || []), ...(ts.getTrailingCommentRanges(text, n.getEnd()) || [])]) if (!all.has(r.pos)) all.set(r.pos, { r, n }); n.getChildren(sf).forEach(visit); };
  visit(sf);
  /* a scanner's own walk, so that none is missed */
  const sc = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, text); void sc;
  let here = 0, gone = 0, goneB = 0;
  for (const { r, n } of all.values()) {
    const t = text.slice(r.pos, r.end), b = t.replace(/^\/[*/]+|\*+\/$/g, "").replace(/\/\*/g, "/ *").replace(/\s+/g, " ").trim();
    tot++; bytes += t.length; here++;
    if (rust.includes(b)) continue;
    lost++; lostB += t.length; gone++; goneB += t.length;
    /* where it stands: the nearest thing a printer could hang it on */
    let p = n; while (p && ![K.PropertyAssignment, K.ShorthandPropertyAssignment, K.SpreadAssignment, K.ArrayLiteralExpression, K.ObjectLiteralExpression, K.VariableDeclaration, K.Parameter, K.ConditionalExpression, K.BinaryExpression, K.CallExpression, K.Block, K.SourceFile].includes(p.kind) && !ts.isStatement(p)) p = p.parent;
    const key = (p ? K[p.kind] : "?"); (by[key] ||= []).push(`${m}:${sf.getLineAndCharacterOfPosition(r.pos).line + 1} ${b.slice(0, 90)}`);
  }
  console.log(m.padEnd(12), "comments", String(here).padStart(4), "not carried", String(gone).padStart(4), "letters", goneB);
}
console.log({ tot, bytes, lost, lostB });
for (const [k, v] of Object.entries(by).sort((a, b) => b[1].length - a[1].length)) { console.log(k, v.length); if (process.argv[3]) v.slice(0, +process.argv[3]).forEach((x) => console.log("    " + x)); }
