/* put.mjs: an entry of a list of breaks changed where it stands, the rest of the file byte for byte as it is.
   spans(text) -> [{ s, e, keys: Map(key -> { ks, vs, ve }) }], one for each object of the top list */
export function spans(text) {
  const out = []; let i = text.indexOf("[") + 1;
  const str = (j) => { for (j++; text[j] !== '"'; j++) if (text[j] === "\\") j++; return j + 1; };
  const ws = (j) => { while (/\s/.test(text[j])) j++; return j; };
  const val = (j) => { if (text[j] === '"') return str(j); if (text[j] === "{" || text[j] === "[") { let d = 0; for (;; ) { const c = text[j]; if (c === '"') { j = str(j); continue; } if (c === "{" || c === "[") d++; if (c === "}" || c === "]") { d--; if (!d) return j + 1; } j++; } } while (!/[,\]}\s]/.test(text[j])) j++; return j; };
  for (;;) {
    i = ws(i); if (text[i] === "]") return out; if (text[i] === ",") { i++; continue; }
    const o = { s: i, keys: new Map() }; i = ws(i + 1);
    while (text[i] !== "}") {
      if (text[i] === ",") { i = ws(i + 1); continue; }
      const ks = i, ke = str(i), k = JSON.parse(text.slice(ks, ke)); i = ws(ke); i = ws(i + 1); const vs = i; i = val(i); o.keys.set(k, { ks, vs, ve: i }); i = ws(i);
    }
    o.e = ++i; out.push(o);
  }
}
/* the words of a value as these lists write them: letters as they are, but for the marks the suite sweeps for, which go by their number */
export const quoted = (s) => JSON.stringify(s).replace(/[\u2013\u2014\u007f-\u009f\u2028\u2029]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
/** `changes`: Map(place in the list -> { name?, file?, find?, replace?, page?, note?, section? } or null to take the entry out). A key the entry has not is put after its `name` (file,
 *  page, section) or at its end; one that is undefined in the change stays as it is; `page: false` takes the key out. */
export function put(text, changes) {
  const S = spans(text), cuts = [];
  for (const [i, c] of changes) {
    const o = S[i]; if (!o) throw new Error("no entry " + i);
    if (c === null) {
      /* with its comma: the one after it, or, for the last, the one before */
      let e = o.e, s = o.s; const after = /^\s*,/.exec(text.slice(e));
      if (after) { e += after[0].length; const g = /^[ \t]*\r?\n?[ \t]*/.exec(text.slice(e)); e += g[0].length; } else { const before = /,\s*$/.exec(text.slice(0, s)); if (before) s = before.index; }
      cuts.push([s, e, ""]); continue;
    }
    for (const [k, v] of Object.entries(c)) {
      if (v === undefined) continue; const at = o.keys.get(k);
      if (v === false) { if (at) { const g = /^\s*,\s*/.exec(text.slice(at.ve)); if (g) cuts.push([at.ks, at.ve + g[0].length, ""]); else { const b = /,\s*$/.exec(text.slice(0, at.ks)); cuts.push([b.index, at.ve, ""]); } } continue; }
      const w = v === true ? "true" : quoted(v);
      if (at) cuts.push([at.vs, at.ve, w]);
      else { const n = o.keys.get("name"), next = [...o.keys.values()].filter((x) => x.ks > n.ve).sort((a, b) => a.ks - b.ks)[0], gap = next ? /^\s*/.exec(text.slice(text.indexOf(",", n.ve) + 1))[0] : " "; cuts.push([n.ve, n.ve, `,${gap}${JSON.stringify(k)}: ${w}`]); }
    }
  }
  cuts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); let out = "", p = 0;
  for (const [s, e, w] of cuts) { if (s < p) throw new Error("two changes at one place"); out += text.slice(p, s) + w; p = e; }
  return out + text.slice(p);
}
if (process.argv[2] === "try") {
  const fs = await import("node:fs"), T = process.argv[3]; let n = 0, m = 0;
  for (const f of fs.readdirSync(T + "/test").filter((x) => /mutations\.json$/.test(x))) {
    const t = fs.readFileSync(`${T}/test/${f}`, "utf8"), l = JSON.parse(t), s = spans(t); n++;
    if (s.length !== l.length) throw new Error(f + " spans " + s.length + " of " + l.length);
    s.forEach((o, i) => { m++; if (JSON.stringify(JSON.parse(t.slice(o.s, o.e))) !== JSON.stringify(l[i])) throw new Error(f + " " + i); for (const [k, v] of o.keys) if (JSON.stringify(JSON.parse(t.slice(v.vs, v.ve))) !== JSON.stringify(l[i][k])) throw new Error(f + " " + i + " " + k); });
    const L = l.length, a = new Map([[0, { file: "x/y.rs", find: 'a "b"\n\u2014', replace: "", page: true }], ...(L > 2 ? [[1, null]] : []), ...(L > 3 ? [[L - 1, null]] : [])]);
    const got = JSON.parse(put(t, a)), want = l.map((x, i) => (i === 0 ? { ...x, file: "x/y.rs", find: 'a "b"\n\u2014', replace: "", page: true } : x)).filter((x, i) => !(L > 2 && i === 1) && !(L > 3 && i === L - 1)), sort = (x) => JSON.stringify(x.map((y) => Object.fromEntries(Object.entries(y).sort())));
    if (sort(got) !== sort(want)) throw new Error(f + " put");
    const withPage = l.findIndex((x) => x.page); if (withPage >= 0) { const g = JSON.parse(put(t, new Map([[withPage, { page: false }]]))); if ("page" in g[withPage] || g.length !== L) throw new Error(f + " page"); }
  }
  console.log(n, "lists,", m, "entries read and put back alike");
}
