#!/usr/bin/env node
/* tools/engine-census.mjs: THE ENGINE CENSUS'S CALLS AND PROOFS TABLES (docs/plan-engine-rust.html).
 *
 * The census's Data and Hard spots tables are in docs/engine-port/census.json; its Calls and Proofs tables go stale as the
 * engine moves, so this tool writes them, to be read again on the day a stage starts rather than trusted from an old run. It changes no code and reads no network.
 *
 *   node tools/engine-census.mjs            write calls and proofs into docs/engine-port/census.json, keeping data and hardSpots
 *   node tools/engine-census.mjs --print    print the summary only
 *
 * Calls: every export of the twelve modules (qr and geo stay in JavaScript), with its parameters as written, the kind of
 * value it returned when the Desk called it, whether it changes an argument (seen in the Desk, or by a direct write in its own
 * body, each named), its callers by folder, and how many times one render of each Desk place called it. Class: "one figure, hot"
 * (a number, text or true/false, called 50 times or more in one place's render), "structure, hot" (anything else at that rate),
 * or "coarse". A member the Desk never reached in a render is "coarse" with no render count, and its callers say who uses it.
 *
 * Proofs: every mutation needle whose text is engine text: aimed at an engine/*.mjs file, or aimed at the master inside one of
 * its generated ENGINE blocks. Counted by module and by needle file. Then every place a test reads an engine file as text. */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { resolve, dirname, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";
import { registered } from "../engine/wasm.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(REPO, "docs", "engine-port", "census.json");
const MASTER = resolve(REPO, "master", "salt_command.html");
export const MODULES = ["pinned", "rid", "expect", "sort", "oneoff", "rules", "pricing", "position", "snapshot", "book-inputs", "stages", "apply"];
const GLOBALS = { pricing: "PRICING_ENGINE", position: "POSITION_ENGINE", snapshot: "SNAPSHOT_ENGINE", rules: "PRICING_RULES" };
const HOT = 50;
const rel = (p) => relative(REPO, p).split("\\").join("/");

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === "tmp" || e.name.startsWith(".")) continue;
    const p = resolve(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(mjs|js)$/.test(e.name)) out.push(p);
  }
  return out;
}
const parse = (file, text) => ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);

/* ---- the exports, read from the module itself: its named exports, and the members of its default object. Each function's own
   source text (Function.prototype.toString; its body's, where the switch of engine/wasm.mjs stands before it) is parsed for its
   parameters and its direct writes, so a member defined inside an
   IIFE is read exactly as the page receives it. ---- */
async function exportsOf(name) {
  const mod = await import(pathToFileURL(resolve(REPO, "engine", name + ".mjs")).href);
  const out = [];
  const read = (key, v, member) => {
    if (typeof v !== "function") return { name: key, kind: "value", member, params: null, writes: [] };
    const under = registered.get(name + "." + key);   /* an export under the switch is its wrapper: the body beside it is read */
    const src = Function.prototype.toString.call(under ? under.body : v);
    let fn = null;
    for (const wrap of [`(${src})`, `({${src}})`]) {
      const sf = parse("f.js", wrap);
      const seek = (n) => { if (fn) return; if (ts.isFunctionLike(n) && n.body) { fn = { n, sf }; return; } ts.forEachChild(n, seek); };
      seek(sf);
      if (fn && sf.parseDiagnostics && sf.parseDiagnostics.length === 0) break;
      fn = null;
    }
    if (!fn) return { name: key, kind: "function", member, params: null, writes: [] };
    return { name: key, kind: "function", member, params: fn.n.parameters.map((p) => p.getText(fn.sf).replace(/\s+/g, " ")), writes: directWrites(fn.n, fn.sf) };
  };
  for (const [k, v] of Object.entries(mod)) if (k !== "default") out.push(read(k, v, null));
  if (mod.default && typeof mod.default === "object") {
    const g = GLOBALS[name] || "default";
    for (const [k, v] of Object.entries(mod.default)) if (!out.some((e) => e.name === k)) out.push(read(k, v, g));
  }
  return out;
}

/* a write to a parameter in the function's own body: p.x = ..., p[i] = ..., delete p.x, p.push/splice/sort/..., Object.assign(p, ...).
   Direct only: a parameter handed to a helper that writes it is not seen here, which is why the Desk's own calls are watched too. */
const MUTATORS = new Set(["push", "pop", "shift", "unshift", "splice", "sort", "reverse", "fill", "copyWithin", "set", "add", "delete", "clear"]);
function directWrites(fn, sf) {
  const params = new Set();
  const bind = (n) => {
    if (ts.isIdentifier(n)) params.add(n.text);
    else if (ts.isObjectBindingPattern(n) || ts.isArrayBindingPattern(n)) n.elements.forEach((e) => e.name && bind(e.name));
  };
  (fn.parameters || []).forEach((p) => bind(p.name));
  const root = (e) => { while (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e) || ts.isParenthesizedExpression(e) || ts.isNonNullExpression?.(e)) e = e.expression; return ts.isIdentifier(e) ? e.text : null; };
  const shadow = new Set();
  const hits = new Set();
  const visit = (n) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && params.has(n.name.text)) shadow.add(n.name.text);
    if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment) {
      const l = n.left;
      if ((ts.isPropertyAccessExpression(l) || ts.isElementAccessExpression(l))) { const r = root(l); if (r && params.has(r)) hits.add(r); }
    }
    if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken)) {
      const o = n.operand; if (ts.isPropertyAccessExpression(o) || ts.isElementAccessExpression(o)) { const r = root(o); if (r && params.has(r)) hits.add(r); }
    }
    if (ts.isDeleteExpression(n)) { const r = root(n.expression); if (r && params.has(r)) hits.add(r); }
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)) {
      const m = n.expression.name.text;
      if (MUTATORS.has(m)) { const r = root(n.expression.expression); if (r && params.has(r)) hits.add(r); }
      if (n.expression.getText(sf) === "Object.assign" && n.arguments[0]) { const r = root(n.arguments[0]); if (r && params.has(r)) hits.add(r); }
    }
    ts.forEachChild(n, visit);
  };
  if (fn.body) visit(fn.body);
  return [...hits].filter((h) => !shadow.has(h)).sort();
}

/* ---- callers by folder: a file that imports the module, and names the export (through its import binding or the default's member) ---- */
function callers(table) {
  const files = ["src", "tools", "test", "stmt", "engine"].flatMap((d) => walk(resolve(REPO, d)));
  const byModule = Object.fromEntries(MODULES.map((m) => [m, {}]));
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    if (!/engine\//.test(text) && !file.includes("/engine/")) continue;
    const sf = parse(file, text);
    for (const st of sf.statements) {
      const spec = ts.isImportDeclaration(st) || (ts.isExportDeclaration(st) && st.moduleSpecifier) ? st.moduleSpecifier.text : null;
      if (!spec) continue;
      const m = /(?:^|\/)engine\/([\w-]+)\.mjs$/.exec(resolve(dirname(file), spec).split("\\").join("/"));
      if (!m || !MODULES.includes(m[1])) continue;
      if (rel(file) === `engine/${m[1]}.mjs`) continue;
      const names = new Map();   // local name -> export name ("*default" for the default or a namespace)
      const cl = st.importClause;
      if (cl) {
        if (cl.name) names.set(cl.name.text, "*default");
        if (cl.namedBindings && ts.isNamespaceImport(cl.namedBindings)) names.set(cl.namedBindings.name.text, "*default");
        if (cl.namedBindings && ts.isNamedImports(cl.namedBindings)) for (const el of cl.namedBindings.elements) names.set(el.name.text, (el.propertyName || el.name).text);
      }
      if (ts.isExportDeclaration(st)) {
        if (st.exportClause && ts.isNamedExports(st.exportClause)) for (const el of st.exportClause.elements) (byModule[m[1]][(el.propertyName || el.name).text] ||= new Set()).add(rel(file));
        else for (const e of table[m[1]]) (byModule[m[1]][e.name] ||= new Set()).add(rel(file));
        continue;
      }
      const seen = new Set();
      const look = (n) => {
        if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && names.get(n.expression.text) === "*default") seen.add(n.name.text);
        else if (ts.isIdentifier(n) && names.has(n.text) && names.get(n.text) !== "*default" && !ts.isImportSpecifier(n.parent)) seen.add(names.get(n.text));
        ts.forEachChild(n, look);
      };
      sf.statements.forEach((s) => s !== st && look(s));
      for (const s of seen) (byModule[m[1]][s] ||= new Set()).add(rel(file));
    }
  }
  /* the Desk: the master names a default's member as GLOBAL.member, outside the generated blocks */
  const master = readFileSync(MASTER, "utf8").replace(/\/\* ==== ENGINE (\w+): generated[\s\S]*?\/\* ==== END ENGINE \1 ==== \*\//g, "");
  for (const [mod, g] of Object.entries(GLOBALS)) {
    const re = new RegExp(`\\b${g}\\.(\\w+)`, "g");
    let x; while ((x = re.exec(master))) (byModule[mod][x[1]] ||= new Set()).add("master/salt_command.html");
  }
  return byModule;
}

/* ---- one render of each Desk place, with every engine member counted and its arguments compared before and after ---- */
export async function renders(table) {
  const { openMaster } = await import(pathToFileURL(resolve(REPO, "tools", "payload.mjs")).href);
  const counts = {};         // module.member -> place -> calls
  const kinds = {};          // module.member -> Set of result kinds
  const changed = {};        // module.member -> Set of argument positions seen changed
  let place = "open";
  const kindOf = (v) => v === null ? "null" : Array.isArray(v) ? "array" : v instanceof Date ? "date" : typeof v;
  const snap = (v) => { try { return JSON.stringify(v); } catch { return null; } };
  let depth = 0;
  const { w } = await openMaster(MASTER, {
    before(win) {
      /* the globals are const in the desk's script, so they are wrapped where they are made: each member is a function on the
         object the block returns, and the object is frozen nowhere, so a member can be swapped in place at the first chance */
      win.__censusWrap = (mod, obj) => {
        for (const k of Object.keys(obj)) {
          const f = obj[k];
          if (typeof f !== "function") continue;
          const key = `${mod}.${k}`;
          obj[k] = function (...args) {
            const outer = depth === 0;
            depth++;
            const before = outer ? args.map(snap) : null;
            try {
              const r = f.apply(this, args);
              (counts[key] ||= {})[place] = ((counts[key] || {})[place] || 0) + 1;
              (kinds[key] ||= new Set()).add(kindOf(r));
              if (outer) args.forEach((a, i) => { if (a && typeof a === "object" && before[i] !== null && snap(a) !== before[i]) (changed[key] ||= new Set()).add(i); });
              return r;
            } finally { depth--; }
          };
        }
      };
    },
  });
  for (const [mod, g] of Object.entries(GLOBALS)) w.eval(`__censusWrap(${JSON.stringify(mod)}, ${g})`);
  /* the open has already run; re-render it once so it is counted like any place */
  const views = w.eval("VIEWS.map(v => [v.id, ...v.parts])");
  for (const group of views) for (const id of group) {
    place = id;
    try { w.eval(`switchTab(${JSON.stringify(id)})`); } catch (e) { (counts.__errors ||= {})[id] = String(e && e.message || e); }
  }
  w.close();
  const places = views.flat();
  return { counts, kinds, changed, places };
}

/* ---- the proofs ---- */
function proofs() {
  const master = readFileSync(MASTER, "utf8");
  const blocks = [];
  const re = /\/\* ==== ENGINE (\w+): generated[\s\S]*?\/\* ==== END ENGINE \1 ==== \*\//g;
  let x; while ((x = re.exec(master))) blocks.push({ mod: x[1], start: x.index, end: x.index + x[0].length });
  const byModule = Object.fromEntries(MODULES.map((m) => [m, { onModule: 0, inMasterBlock: 0, files: {} }]));
  let total = 0, outside = 0, masterOther = 0;
  const textReads = [];
  const testDir = resolve(REPO, "test");
  for (const f of readdirSync(testDir).filter((n) => n.endsWith(".mutations.json")).sort()) {
    let list; try { list = JSON.parse(readFileSync(resolve(testDir, f), "utf8")); } catch { continue; }
    if (!Array.isArray(list)) continue;
    for (const m of list) {
      total++;
      const target = m.file ? m.file.split("\\").join("/") : "master/salt_command.html";
      const em = /^engine\/([\w-]+)\.mjs$/.exec(target);
      if (em && MODULES.includes(em[1])) {
        const b = byModule[em[1]]; b.onModule++; b.files[f] = (b.files[f] || 0) + 1; continue;
      }
      if (target === "master/salt_command.html" && typeof m.find === "string") {
        const at = master.indexOf(m.find);
        const blk = at >= 0 && blocks.find((k) => at >= k.start && at < k.end);
        if (blk && MODULES.includes(blk.mod)) { const b = byModule[blk.mod]; b.inMasterBlock++; b.files[f] = (b.files[f] || 0) + 1; continue; }
        masterOther++; continue;
      }
      outside++;
    }
  }
  /* a test that reads an engine file's TEXT, not its exports: readFileSync naming engine/... (or a join with "engine") */
  for (const file of walk(testDir)) {
    const text = readFileSync(file, "utf8");
    text.split("\n").forEach((line, i) => {
      if (/readFileSync|readFile\(/.test(line) && /engine["'`\/,\s]/.test(line) && !/salt_command|desk\.html/.test(line)) textReads.push({ file: rel(file), line: i + 1, code: line.trim().slice(0, 200) });
    });
  }
  const onEngine = MODULES.reduce((s, m) => s + byModule[m].onModule + byModule[m].inMasterBlock, 0);
  return { method: "Every entry of test/*.mutations.json: aimed at engine/<module>.mjs by its file, or aimed at the master (no file) with its find text inside that module's generated ENGINE block. A needle aimed at qr or geo, or at the master outside the blocks, is not the port's.", needles: total, onEngine, notEngine: outside + masterOther, byModule, textReads };
}

export async function census() {
  const table = Object.fromEntries(await Promise.all(MODULES.map(async (m) => [m, await exportsOf(m)])));
  const by = callers(table);
  const r = await renders(table);
  const calls = {};
  for (const m of MODULES) {
    calls[m] = table[m].map((e) => {
      const key = `${m}.${e.name}`;
      const per = r.counts[key] || null;
      const peak = per ? Math.max(...Object.values(per)) : 0;
      const kinds = r.kinds[key] ? [...r.kinds[key]].sort() : [];
      const figure = kinds.length && kinds.every((k) => ["number", "string", "boolean", "undefined", "null"].includes(k));
      const folders = {};
      for (const f of [...(by[m][e.name] || [])].sort()) (folders[f.split("/")[0]] ||= []).push(f);
      return {
        name: e.name, kind: e.kind, params: e.params,
        member: e.member || null,
        returns: kinds.length ? kinds : null,
        changesArgument: { inDesk: r.changed[key] ? [...r.changed[key]].sort() : [], inBody: e.writes },
        callers: Object.fromEntries(Object.entries(folders).map(([k, v]) => [k, v.length])),
        callerFiles: folders,
        perRender: per,
        class: peak >= HOT ? (figure ? "one figure, hot" : "structure, hot") : "coarse",
      };
    });
  }
  const changing = [];
  for (const m of MODULES) for (const c of calls[m]) if (c.changesArgument.inDesk.length || c.changesArgument.inBody.length) changing.push(`${m}.${c.name}`);
  return {
    calls: {
      method: `Exports read from each module's syntax (named exports, and the members of its default object). Callers: files under src, tools, test, stmt and engine that import the module and name the export, and the master naming GLOBAL.member outside its generated blocks. perRender: one openMaster window, every member of ${Object.values(GLOBALS).join(", ")} wrapped, then switchTab to each place in VIEWS order (${r.places.join(", ")}); a call made by another engine member is counted too. changesArgument.inDesk: an argument whose JSON text differed after an outermost call in that run; inBody: a parameter written directly in the export's own body (a helper's write is not seen). Hot: ${HOT} calls or more in one place's render. Modules the page does not inline (pinned, rid, expect, sort, oneoff, book-inputs, stages, apply) have no render counts: their class is coarse by construction, and their callers say who uses them.`,
      at: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
      places: r.places,
      renderErrors: r.counts.__errors || {},
      changing,
      modules: calls,
    },
    proofs: proofs(),
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const c = await census();
  const n = Object.values(c.calls.modules).reduce((s, l) => s + l.length, 0);
  const cls = {};
  for (const l of Object.values(c.calls.modules)) for (const e of l) cls[e.class] = (cls[e.class] || 0) + 1;
  console.log(`exports ${n}; ${Object.entries(cls).map(([k, v]) => `${k} ${v}`).join(", ")}; changing an argument ${c.calls.changing.length}: ${c.calls.changing.join(", ")}`);
  console.log(`needles ${c.proofs.needles}; on the twelve modules' text ${c.proofs.onEngine}; tests reading engine text ${c.proofs.textReads.length}`);
  if (Object.keys(c.calls.renderErrors).length) console.log("render errors:", JSON.stringify(c.calls.renderErrors));
  if (!process.argv.includes("--print")) {
    const cur = JSON.parse(readFileSync(OUT, "utf8"));
    delete cur.waits;
    writeFileSync(OUT, JSON.stringify({ ...cur, calls: c.calls, proofs: c.proofs }, null, 1) + "\n");
    console.log(`written: ${rel(OUT)}`);
  }
}
