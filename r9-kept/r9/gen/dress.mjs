/* the JavaScript's comments and blank lines, each hung on what stands in the Rust for the code it was written by */
const { visit, kids } = await import(process.env.TREE + "/tools/rustform.mjs");

/* every comment of a source, in order: where it stands, its lines, whether it has its line to itself and whether an empty line stands over it */
export function commentsOf(js, ts) {
  const sf = ts.createSourceFile("m", js, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS), all = new Map();
  const seek = (n) => { for (const r of [...(ts.getLeadingCommentRanges(js, n.getFullStart()) || []), ...(ts.getTrailingCommentRanges(js, n.getEnd()) || [])]) all.set(r.pos, r); n.getChildren(sf).forEach(seek); };
  seek(sf);
  const list = [...all.values()].sort((a, b) => a.pos - b.pos).filter((r) => !js.slice(r.pos, r.end).startsWith("#!"));
  const mask = js.split(""); for (const r of list) for (let i = r.pos; i < r.end; i++) if (mask[i] !== "\n") mask[i] = " ";
  const code = mask.join("");
  const lines = (t) => {
    let ls = (t.startsWith("//") ? t.slice(2) : t.slice(2, -2)).replace(/\r/g, "").split("\n");
    const stars = ls.length > 1 && ls.slice(1).every((l) => /^\s*\*/.test(l) || !l.trim());
    if (stars) ls = ls.map((l, i) => (i ? l.replace(/^\s*\*/, "") : l));
    if (ls.length > 1) { const w = Math.min(...ls.slice(1).filter((l) => l.trim()).map((l) => /^\s*/.exec(l)[0].length)); ls = ls.map((l, i) => (i ? l.slice(Math.min(w, /^\s*/.exec(l)[0].length)) : l)); }
    ls = ls.map((l) => l.replace(/\s+$/, "")); ls[0] = ls[0].replace(/^[\s*]+/, "");
    while (ls.length > 1 && !ls[ls.length - 1].trim()) ls.pop();
    while (ls.length > 1 && !ls[0].trim()) ls.shift();
    return ls;
  };
  const cs = list.map((r) => {
    const line0 = js.lastIndexOf("\n", r.pos - 1) + 1, line1 = js.indexOf("\n", r.end) < 0 ? js.length : js.indexOf("\n", r.end);
    return { s: r.pos, e: r.end, lines: lines(js.slice(r.pos, r.end)), first: !code.slice(line0, r.pos).trim(), last: !code.slice(r.end, line1).trim(), slash: js.startsWith("//", r.pos) };
  });
  return { cs, code };
}
/* a comment goes to rustfmt as a tag and is written in its place after, when the room it has is known */
const tag = (c) => `// @@${c.no}@@`, doc = (c) => `/// @@${c.no}@@`;
/* its lines at a width: as they were written where they fit, else its words set again, a line that opens a paragraph or a list kept its own */
export function lay(ls, width) {
  if (ls.every((l) => l.length <= width)) return ls;
  const paras = [];
  for (const l of ls) { const opens = !l.trim() || /^(\s|[-*] |\d+\. )/.test(l), last = paras[paras.length - 1]; if (opens || !last || !last.join("").trim()) paras.push([l]); else last.push(l); }
  const out = [];
  for (const q of paras) {
    if (q.length === 1 && q[0].length <= width) { out.push(q[0]); continue; }
    const hang = /^\s*(?:[-*] |\d+\. )?/.exec(q[0])[0], pad = " ".repeat(hang.length); let l = "";
    for (const w of q.join(" ").trim().split(/ +/)) { if (l && (l + " " + w).length > width) { out.push(l); l = pad + w; } else l = l ? l + " " + w : (hang.trim() ? w : pad + w); }
    out.push(l);
  }
  return out;
}

/* `leave(text)` a comment that goes with what it speaks of; `lifted` the numbers of those that did not fit at the end of their line */
export function dress(items, js, ts, leave = () => false, upped = new Set()) {
  const { cs: every, code } = commentsOf(js, ts), left = [], cs = every.filter((c) => !leave(c.lines.join(" ")));
  every.forEach((c, i) => { c.no = i; });
  const short = (c) => c.lines.length === 1 && c.lines[0].length <= 110 && !upped.has(c.no);
  /* what a comment can stand by: an item, a statement, a field, an element; and every mark under it that is nobody else's */
  const slots = [], byStart = new Map(), byEnd = new Map();
  const slot = (n, item) => { const x = { n, item, deep: 0, s: Infinity, e: -1 }; slots.push(x); return x; };
  const walk = (n, at) => {
    if (!n) return;
    for (const [s, e] of n.mk || []) if (at) {
      at.s = Math.min(at.s, s); at.e = Math.max(at.e, e);
      (byStart.get(s) || byStart.set(s, []).get(s)).push({ at, s, e }); (byEnd.get(e) || byEnd.set(e, []).get(e)).push({ at, s, e });
    }
    for (const [key, many] of kids(n)) {
      if (!n[key]) continue;
      if (many && ((n.k === "block" && key === "ss") || (n.k === "obj" && key === "fs") || (["list", "cat"].includes(n.k) && key === "a"))) for (const x of n[key]) { const y = slot(x); y.deep = (at?.deep || 0) + 1; y.up = at; walk(x, y); if (y.up && y.e >= 0) { y.up.s = Math.min(y.up.s, y.s); y.up.e = Math.max(y.up.e, y.e); } }
      else if (many) n[key].forEach((x) => walk(x, at)); else walk(n[key], at);
    }
  };
  for (const it of items) walk(it, slot(it, true));
  const outer = (ms) => ms.reduce((a, b) => (b.at.deep < a.at.deep ? b : a)).at;
  const heads = new Map(), ends = new Map(), below = new Map(), gaps = new Set();
  const put = (m, n, c) => { (m.get(n) || m.set(n, []).get(n)).push(c); };
  const next = (i) => { while (i < code.length && /[\s]/.test(code[i])) i++; return i; };
  const prev = (i) => { i--; while (i >= 0 && /[\s,;]/.test(code[i])) i--; return i; };
  const around = (c) => slots.filter((x) => x.s <= c.s && x.e >= c.e).sort((a, b) => b.deep - a.deep)[0];
  let head = null;
  for (const c of cs) {
    if (!code.slice(0, c.s).trim() && !head) { head = c; continue; }   /* the file's own */
    let p = next(c.e);
    const el = /^(\}\s*)?else\s*\{?/.exec(code.slice(p));
    if (el && !byStart.has(p)) p = next(p + el[0].length);
    let o = c.s - 1; while (o >= 0 && /\s/.test(code[o])) o--;
    if (c.first || !c.last || "{([".includes(code[o] || " ")) {   /* over what comes next, a branch's own first line where it stands at the branch's head */
      if (byStart.has(p)) { put(heads, outer(byStart.get(p)).n, c); continue; }
      if (c.first && /[}\])]/.test(code[p] || "}")) { const q = prev(c.s) + 1; if (byEnd.has(q) || byEnd.has(q + 1)) { put(below, outer(byEnd.get(q) || byEnd.get(q + 1)).n, c); continue; } }
    } else {   /* at the end of a line: what ends there */
      const q = prev(c.s) + 1; let m = byEnd.get(q);
      for (let i = q; !m && i <= c.s; i++) m = byEnd.get(i);
      if (m) { put(ends, outer(m).n, c); continue; }
    }
    /* over a thing that is written in place wherever it is read (a pattern, a clock): what stands next */
    const x = around(c), after = slots.filter((y) => y.s >= c.e && (x ? y.up === x : y.item)).sort((a, b) => a.s - b.s || a.deep - b.deep)[0];
    if (after && (!x || c.first || "{([".includes(code[o] || " "))) { put(heads, after.n, c); c.moved = true; } else if (x) { put(heads, x.n, c); c.lifted = true; } else left.push(c);
  }
  /* an empty line over a slot: over its first comment, or over itself */
  for (const x of slots) if (x.s < Infinity) { const h = heads.get(x.n)?.[0], at = h && h.s < x.s ? h.s : x.s, was = js.slice(0, at), gap = /\n[ \t]*\n[ \t]*$/.test(was); if (gap && !gaps.has(x.up?.n && x.up.s === x.s ? x.up.n : null)) gaps.add(x.n); }
  const items_ = new Set(items);
  return {
    head, left, moved: cs.filter((c) => c.moved), lifted: cs.filter((c) => c.lifted),
    over: (n) => {
      const cs = heads.get(n) || [], es = (ends.get(n) || []).filter((c) => !short(c)), item = items_.has(n), all = [...cs, ...es].sort((a, b) => a.s - b.s);
      return (gaps.has(n) && !item ? "\n" : "") + all.map((c) => (item ? doc(c) : tag(c)) + "\n").join("");
    },
    after: (n) => (ends.get(n) || []).filter(short).map((c) => " " + tag(c)).join("") + (below.get(n) || []).map((c) => "\n" + tag(c)).join(""),
    has: (n) => heads.has(n) || ends.has(n), gap: (n) => gaps.has(n), cs: every, dropped: every.filter((c) => leave(c.lines.join(" "))),
  };
}
