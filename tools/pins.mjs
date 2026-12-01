#!/usr/bin/env node
/* tools/pins.mjs: WHICH CHECKS AND MUTATION NEEDLES PIN THIS TEXT (01 Dec 2026, the build-speed lane, fix 3).
 *
 *   node tools/pins.mjs "<old text>" ["<old text>" ...] [--root <checkout>]
 *
 * Before words, a class or a line of code is changed, name every check in test/*.mjs and every needle in test/*.mutations.json
 * that holds it, so they are re-aimed with the change and the suite is not the first to find them (101 of 472 commits to v1580
 * re-aimed a pin). Both sides are reduced to their letters and digits, lower case, so `[.]`, `\.`, a quote style, a wrapped line
 * or a changed gap does not hide a pin. It prints, per line held: file:line, the section that runs it (test/verify.mjs's own, or
 * the section that imports the module; a manifest's by its module) and the needles it holds; exit 1 when any line is held,
 * 0 when none is, 2 on a needle with no letter or digit in it. A pin found is a thing to read, not always a thing to change:
 * the line may quote the text and not rest on it. Nothing is written. Its own section: test/pins.mjs, proved red by
 * test/pins.mutations.json. */
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/* letters and digits only, lower case, with each kept character's line number (1-based) so a hit is placed in the original */
export function reduce(text) {
  let s = "";
  const at = [];
  let line = 1;
  for (const c of text) {
    if (c === "\n") { line++; continue; }
    const n = c.charCodeAt(0);
    if (n < 128 ? (n >= 97 && n <= 122) || (n >= 65 && n <= 90) || (n >= 48 && n <= 57) : /[\p{L}\p{N}]/u.test(c)) {
      for (const k of c.toLowerCase()) { s += k; at.push(line); }
    }
  }
  return { s, at };
}

/* the sections of test/verify.mjs: [{ title, from, to }] by line, and the modules each one imports */
export function sectionsOf(text) {
  const lines = text.split("\n");
  const heads = [];
  lines.forEach((l, i) => {
    if (l.startsWith("section(")) heads.push({ title: (l.match(/^section\("((?:[^"\\]|\\.)*)"/) || [])[1] || l, from: i + 1 });
  });
  heads.forEach((h, k) => {
    h.to = k + 1 < heads.length ? heads[k + 1].from - 1 : lines.length;
    h.uses = new Set([...lines.slice(h.from - 1, h.to).join("\n").matchAll(/\.\/([\w.-]+\.(?:mjs|json))/g)].map((m) => m[1]));
  });
  return heads;
}

const names = (sections, file) => sections.filter((s) => s.uses.has(file)).map((s) => s.title);

/* every needle's holds under root: [{ file, line, sections, needles, name? }] */
export function pins(root, needles) {
  const want = needles.map((n) => ({ n, r: reduce(n).s }));
  const bad = want.filter((w) => !w.r);
  if (bad.length) { const e = new Error("no letter or digit in: " + bad.map((w) => JSON.stringify(w.n)).join(", ")); e.code = "EMPTY"; throw e; }
  const dir = join(root, "test");
  const verifyText = readFileSync(join(dir, "verify.mjs"), "utf8");
  const sections = sectionsOf(verifyText);
  const files = readdirSync(dir).filter((f) => /\.mjs$/.test(f) || /\.mutations?\.json$/.test(f)).filter((f) => !f.startsWith(".")).sort();
  const out = [];
  const add = (file, line, sec, found, name) => {
    if (!found.length) return;
    const key = file + ":" + line;
    let row = out.find((r) => r.key === key);
    if (!row) out.push(row = { key, file, line, sections: sec, needles: [], name });
    for (const f of found) if (!row.needles.includes(f)) row.needles.push(f);
  };
  for (const f of files) {
    const text = f === "verify.mjs" ? verifyText : readFileSync(join(dir, f), "utf8");
    const file = "test/" + f;
    if (/\.json$/.test(f)) {
      /* a manifest: the needle of each entry (its replacement is what the mutation writes, not what it rests on), placed at the line of its name */
      let list;
      try { list = JSON.parse(text); } catch { continue; }
      if (!Array.isArray(list)) continue;
      const base = f.replace(/\.mutations?\.json$/, "");
      const sec = new Set([...names(sections, base + ".mjs"), ...names(sections, f)]);
      const raw = text.split("\n");
      for (const m of list) {
        if (!m || typeof m !== "object") continue;
        const r = reduce(String(m.find || "")).s;
        const found = want.filter((w) => r.includes(w.r)).map((w) => w.n);
        if (!found.length) continue;
        const nm = JSON.stringify(m.name);
        const at = raw.findIndex((l) => l.includes('"name": ' + nm) || l.includes('"name":' + nm));
        add(file, at < 0 ? 1 : at + 1, [...sec], found, m.name);
      }
    } else {
      const { s, at } = reduce(text);
      const sec = f === "verify.mjs" ? null : names(sections, f);
      for (const w of want) {
        for (let i = s.indexOf(w.r); i >= 0; i = i + 1 < s.length ? s.indexOf(w.r, i + 1) : -1) {
          const line = at[i];
          const here = sec || sections.filter((x) => line >= x.from && line <= x.to).map((x) => x.title);
          add(file, line, here, [w.n]);
        }
      }
    }
  }
  return out.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line));
}

/* a row as printed: where, what runs it, which needles */
export function say(r) {
  const s = r.sections.length ? r.sections.slice(0, 3).map((t) => '"' + t + '"').join(" | ") + (r.sections.length > 3 ? " (+" + (r.sections.length - 3) + " more)" : "") : "(no section found)";
  return r.file + ":" + r.line + (r.name ? ' [needle "' + r.name + '"]' : "") + "  section: " + s + "  holds: " + r.needles.map((n) => JSON.stringify(n)).join(", ");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const rootAt = args.indexOf("--root");
  const root = rootAt >= 0 ? resolve(args.splice(rootAt, 2)[1] || ".") : REPO;   /* --root <dir>: another checkout, or the section's fixture */
  if (!args.length) { console.error('usage: node tools/pins.mjs "<old text>" ["<old text>" ...]'); process.exit(2); }
  let rows;
  try { rows = pins(root, args); } catch (e) { console.error("pins: " + e.message); process.exit(2); }
  for (const r of rows) console.log(say(r));
  console.log(rows.length ? rows.length + " line" + (rows.length === 1 ? "" : "s") + " pin " + args.length + " text" + (args.length === 1 ? "" : "s") + ": re-aim each with the change" : "no check or needle pins " + (args.length === 1 ? "that text" : "those texts"));
  process.exit(rows.length ? 1 : 0);
}
