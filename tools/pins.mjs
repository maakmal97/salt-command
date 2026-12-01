#!/usr/bin/env node
/* tools/pins.mjs: WHICH CHECKS AND MUTATION NEEDLES PIN THIS TEXT (01 Dec 2026, the build-speed lane, fix 3).
 *
 *   node tools/pins.mjs "<old text>" ["<old text>" ...] [--root <checkout>]
 *
 * Before words, a class or a line of code is changed, name every check in test/*.mjs and every needle in a test/ mutation
 * manifest that holds it, so they are re-aimed with the change and the suite is not the first to find them (101 of 472 commits
 * to v1580 re-aimed a pin). Both sides are reduced to their letters and digits, lower case, each escape read as what it stands
 * for: `[.]`, `\.`, a quote style, a wrapped line, a regex's `\s*` or `\b` and a string's `\n` do not hide a pin. A needle is
 * named when it holds the text, or when the text holds the needle (four letters or digits at least), so a whole line of code
 * finds the short needles inside it. A check in a test module is found only when given words it holds: pass the smallest
 * piece the change moves. It prints, per line held: file:line, the section that runs it (verify.mjs's own; for a module, each
 * section that imports it, or imports a module that imports it, and "the prelude" for one verify.mjs's prelude imports; for a
 * manifest, its module's section, to rerun with --mutations, and "12 Oct 2026: every mutation needle", which goes red when a
 * needle no longer finds its line once) and the texts it holds; exit 1 when any line is held, 0 when none is, 2 on a text with
 * no letter or digit in it or a checkout it cannot read. A pin found is a thing to read, not always a thing to change: the
 * line may quote the text and not rest on it. Nothing is written. Its own section: test/pins.mjs, proved red by
 * test/pins.mutations.json. */
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/* A MUTATION MANIFEST BY ITS NAME: the one pattern, read by test/mutation-needles.mjs too, so this reads every manifest the
   suite checks, test/appointment-mutations.json among them (review of 01 Dec 2026) */
export const MANIFEST = /mutations?[.]json$/;
/* the section every needle answers to, whatever module its manifest proves */
export const NEEDLES = "12 Oct 2026: every mutation needle";
/* a verify.mjs line above its first section, or a module that prelude imports, runs in every section */
export const PRELUDE = "the prelude: every section";
/* a test file naming another: "./x.mjs", or "../test/x.mjs" as many sections write it */
const USES = /(?:\.\/|\.\.\/test\/)([\w.-]+\.(?:mjs|json))/g;
export const usesOf = (text) => new Set([...text.matchAll(USES)].map((m) => m[1]));
/* after a backslash: a regex class or word edge, or a string's control character, which stands between words as a gap */
const GAP = new Set(["s", "S", "d", "D", "w", "W", "b", "B", "n", "r", "t", "f", "v"]);

/* letters and digits only, lower case, with each kept character's line number (1-based) so a hit is placed in the original.
   Each escape is read as what it stands for: \s, \b, \n and the rest of GAP are a gap, \uXXXX, \u{...} and \xXX the character
   they name, \\ one backslash, which goes, so the letter after it stays (a path's \\salt keeps its s), and any other escape
   the character after the backslash. */
export function reduce(text) {
  let s = "", line = 1;
  const at = [];
  const keep = (c) => {
    const n = c.charCodeAt(0);
    if (n < 128 ? (n >= 97 && n <= 122) || (n >= 65 && n <= 90) || (n >= 48 && n <= 57) : /[\p{L}\p{N}]/u.test(c)) {
      for (const k of c.toLowerCase()) { s += k; at.push(line); }
    }
  };
  for (let i = 0; i < text.length; i++) {
    const c = String.fromCodePoint(text.codePointAt(i));
    i += c.length - 1;
    if (c === "\n") { line++; continue; }
    if (c === "\\") {
      const d = text[i + 1] || "";
      if (d === "\\" || GAP.has(d)) { i++; continue; }
      const m = d === "u" ? /^u(?:\{([0-9a-fA-F]{1,6})\}|([0-9a-fA-F]{4}))/.exec(text.slice(i + 1, i + 11)) : d === "x" ? /^x([0-9a-fA-F]{2})/.exec(text.slice(i + 1, i + 4)) : null;
      const cp = m ? parseInt(m[1] || m[2], 16) : -1;
      if (cp >= 0 && cp <= 0x10ffff) { keep(String.fromCodePoint(cp)); i += m[0].length; }
      continue;
    }
    keep(c);
  }
  return { s, at };
}

/* the sections of test/verify.mjs: [{ title, from, to, uses }] by line, uses being the test files each one names */
export function sectionsOf(text) {
  const lines = text.split("\n");
  const heads = [];
  lines.forEach((l, i) => {
    if (l.startsWith("section(")) heads.push({ title: (l.match(/^section\("((?:[^"\\]|\\.)*)"/) || [])[1] || l, from: i + 1 });
  });
  heads.forEach((h, k) => {
    h.to = k + 1 < heads.length ? heads[k + 1].from - 1 : lines.length;
    h.uses = usesOf(lines.slice(h.from - 1, h.to).join("\n"));
  });
  return heads;
}

/* every needle's holds under root: [{ file, line, sections, needles, name?, manifest? }] */
export function pins(root, needles) {
  const want = needles.map((n) => ({ n, r: reduce(n).s }));
  const bad = want.filter((w) => !w.r);
  if (bad.length) { const e = new Error("no letter or digit in: " + bad.map((w) => JSON.stringify(w.n)).join(", ")); e.code = "EMPTY"; throw e; }
  const dir = join(root, "test");
  const files = readdirSync(dir).filter((f) => /\.mjs$/.test(f) || MANIFEST.test(f)).filter((f) => !f.startsWith(".")).sort();
  const texts = new Map(files.map((f) => [f, readFileSync(join(dir, f), "utf8")]));
  const verifyText = texts.get("verify.mjs");
  if (verifyText === undefined) throw new Error("no test/verify.mjs under " + root);
  const sections = sectionsOf(verifyText);
  const first = sections.length ? sections[0].from : Infinity;
  const prelude = usesOf(verifyText.split("\n").slice(0, first - 1).join("\n"));
  /* which modules name each test file, one level: a harness shared by modules is run by their sections */
  const importers = new Map();
  for (const [f, text] of texts) if (/\.mjs$/.test(f) && f !== "verify.mjs") for (const u of usesOf(text)) if (u !== f) importers.set(u, [...(importers.get(u) || []), f]);
  const direct = (file) => sections.filter((s) => s.uses.has(file)).map((s) => s.title);
  const pre = (file) => (prelude.has(file) ? [PRELUDE] : []);
  const sectionsFor = (file) => [...new Set([...pre(file), ...direct(file), ...(importers.get(file) || []).flatMap((g) => [...pre(g), ...direct(g)])])];
  const out = [];
  const add = (file, line, sec, found, name, manifest = false) => {
    if (!found.length) return;
    const key = file + ":" + line;
    let row = out.find((r) => r.key === key);
    if (!row) out.push(row = { key, file, line, sections: sec, needles: [], name, manifest });
    for (const f of found) if (!row.needles.includes(f)) row.needles.push(f);
  };
  for (const [f, text] of texts) {
    const file = "test/" + f;
    if (MANIFEST.test(f)) {
      /* a manifest: the needle of each entry (its replacement is what the mutation writes, not what it rests on), placed at the
         line of its name; named when it holds a text, or a text holds it */
      let list;
      try { list = JSON.parse(text); } catch { continue; }
      if (!Array.isArray(list)) continue;
      const base = f.replace(/[.-]mutations?\.json$/, "");
      const sec = [...new Set([...sectionsFor(base + ".mjs"), ...direct(f)])];
      const raw = text.split("\n");
      for (const m of list) {
        if (!m || typeof m !== "object") continue;
        const r = reduce(String(m.find || "")).s;
        const found = want.filter((w) => r.includes(w.r) || (r.length >= 4 && w.r.includes(r))).map((w) => w.n);
        if (!found.length) continue;
        const nm = JSON.stringify(m.name);
        const at = raw.findIndex((l) => l.includes('"name": ' + nm) || l.includes('"name":' + nm));
        add(file, at < 0 ? 1 : at + 1, sec, found, m.name, true);
      }
    } else {
      const { s, at } = reduce(text);
      const sec = f === "verify.mjs" ? null : sectionsFor(f);
      for (const w of want) {
        for (let i = s.indexOf(w.r); i >= 0; i = i + 1 < s.length ? s.indexOf(w.r, i + 1) : -1) {
          const line = at[i];
          const here = sec || (line < first ? [PRELUDE] : sections.filter((x) => line >= x.from && line <= x.to).map((x) => x.title));
          add(file, line, here, [w.n]);
        }
      }
    }
  }
  return out.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line));
}

/* a row as printed: where, what runs it, which texts. A needle's row names its module's section, to rerun with --mutations
   on its manifest, and the needle section, which a stale needle turns red. */
export function say(r) {
  const s = r.sections.length ? r.sections.slice(0, 3).map((t) => '"' + t + '"').join(" | ") + (r.sections.length > 3 ? " (+" + (r.sections.length - 3) + " more)" : "") : "(no section found)";
  const run = r.manifest ? s + (r.sections.length ? " with --mutations " + r.file : "") + ', and "' + NEEDLES + '"' : s;
  return r.file + ":" + r.line + (r.name ? ' [needle "' + r.name + '"]' : "") + "  section: " + run + "  holds: " + r.needles.map((n) => JSON.stringify(n)).join(", ");
}

/* the closing line: how many lines, how many of the texts asked are pinned, and which are not */
export function closing(rows, asked) {
  const texts = [...new Set(asked)], held = new Set(rows.flatMap((r) => r.needles)), free = texts.filter((t) => !held.has(t));
  const n = (k, one, many) => k + " " + (k === 1 ? one : many);
  if (!rows.length) return "no check or needle pins " + (texts.length === 1 ? "that text" : "those texts");
  return n(rows.length, "line", "lines") + " pin " + held.size + " of " + n(texts.length, "text", "texts") + ": re-aim each with the change"
    + (free.length ? "; nothing pins " + free.map((t) => JSON.stringify(t)).join(", ") : "");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const rootAt = args.indexOf("--root");
  const root = rootAt >= 0 ? resolve(args.splice(rootAt, 2)[1] || ".") : REPO;   /* --root <dir>: another checkout, or the section's fixture */
  if (!args.length) { console.error('usage: node tools/pins.mjs "<old text>" ["<old text>" ...]'); process.exit(2); }
  let rows;
  try { rows = pins(root, args); } catch (e) { console.error("pins: " + e.message); process.exit(2); }
  for (const r of rows) console.log(say(r));
  console.log(closing(rows, args));
  process.exit(rows.length ? 1 : 0);
}
