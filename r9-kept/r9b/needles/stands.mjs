/* stands.mjs <tree>: every needle of every list, does its find stand exactly once in its file; what does not, by file */
import fs from "node:fs"; const T = process.argv[2], files = new Map(), bad = new Map(); let n = 0;
const src = (f) => { if (!files.has(f)) files.set(f, fs.existsSync(`${T}/${f}`) ? fs.readFileSync(`${T}/${f}`, "utf8").replace(/\r\n/g, "\n") : null); return files.get(f); };
const OLD = /^engine\/(pinned|rid|sort|expect|oneoff|pricing|position|snapshot|book-inputs|held|vault-check|stages|apply)\.mjs$/;
for (const l of fs.readdirSync(T + "/test").filter((x) => /mutations\.json$/.test(x)).sort()) for (const m of JSON.parse(fs.readFileSync(`${T}/test/${l}`, "utf8"))) {
  const f = m.file || "master/salt_command.html", t = src(f); n++; let c = 0; if (t !== null) for (let i = t.indexOf(m.find); i >= 0 && c < 2; i = t.indexOf(m.find, i + 1)) c++;
  if (c !== 1) { const k = OLD.test(f) ? "the thirteen old bodies" : f; if (!bad.has(k)) bad.set(k, []); bad.get(k).push(`${l}: ${m.name} (${t === null ? "no file" : c})`); }
}
console.log(n, "needles"); for (const [k, v] of bad) { console.log(v.length, k); if (k !== "the thirteen old bodies") for (const x of v.slice(0, 40)) console.log("   ", x); }
const left = {}; for (const l of fs.readdirSync(T + "/test").filter((x) => /mutations\.json$/.test(x))) for (const m of JSON.parse(fs.readFileSync(`${T}/test/${l}`, "utf8"))) if (OLD.test(m.file || "")) left[l] = (left[l] || 0) + 1;
console.log("lists that still aim at the old bodies:", Object.keys(left).length, "breaks", Object.values(left).reduce((a, b) => a + b, 0));
