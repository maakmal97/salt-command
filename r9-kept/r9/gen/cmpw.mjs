/* cmpw.mjs <a.wasm> <b.wasm>: the same but for the line and the column a panic names in a source file of the crate's own */
import fs from "node:fs";
const [a, b] = process.argv.slice(2).map((f) => fs.readFileSync(f));
if (a.length !== b.length) { let i = 0; while (a[i] === b[i]) i++; console.log(`  ${a.length} bytes against ${b.length}, apart from byte ${i} on`); process.exit(1); }
const leb = (s, i) => { let r = 0, k = 0, x; do { x = s[i++]; r += (x & 127) * 2 ** k; k += 7; } while (x & 128); return [r, i]; };
const segs = (s) => {
  const out = []; let i = 8;
  while (i < s.length) {
    const id = s[i++]; let n; [n, i] = leb(s, i); const end = i + n;
    if (id === 11) { let c, j; [c, j] = leb(s, i); while (c--) { let f, at = 0, k, len; [f, j] = leb(s, j); if (f !== 0) throw new Error("a segment of a kind not known"); j++; k = 0; let x, sh = 0; do { x = s[j++]; k += (x & 127) * 2 ** sh; sh += 7; } while (x & 128); j++; [len, j] = leb(s, j); out.push({ at: k, from: j, len }); j += len; } }
    i = end;
  }
  return out;
};
const A = segs(a), where = (at) => { const z = A.find((x) => at >= x.at && at < x.at + x.len); return z ? z.from + at - z.at : -1; };
let places = new Set(), other = 0;
for (let i = 0; i < a.length; i++) {
  if (a[i] === b[i]) continue;
  let ok = false;
  const z = A.find((x) => i >= x.from && i < x.from + x.len);
  if (z) {
    const mem = z.at + i - z.from;
    for (const back of [2, 3]) {
      const m = (mem & ~3) - back * 4, f = where(m); if (f < 0) continue;
      const p = where(a.readUInt32LE(f)), n = a.readUInt32LE(f + 4);
      if (p >= 0 && n > 5 && n < 60) { const t = a.toString("latin1", p, p + n); if (/^src\/[\w/]+\.rs$/.test(t) && a.readUInt32LE(f) === b.readUInt32LE(f)) { ok = true; places.add(`${t}:${a.readUInt32LE(f + 8)}:${a.readUInt32LE(f + 12)}`); } }
    }
  }
  if (!ok) other++;
}
console.log(other ? `  ${other} bytes apart that are no panic's place` : `  the same${places.size ? `, ${places.size} panics' places aside (${[...places].join(" ")})` : ""}`);
process.exit(other ? 1 : 0);
