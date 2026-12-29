/* the lines that differ, and the smallest find that stands once in the file as it is kept */
export function hunks(a, b) {
  let p = 0, q = 0; const A = a.split("\n"), B = b.split("\n");
  while (p < A.length && p < B.length && A[p] === B[p]) p++;
  while (q < A.length - p && q < B.length - p && A[A.length - 1 - q] === B[B.length - 1 - q]) q++;
  const X = A.slice(p, A.length - q), Y = B.slice(p, B.length - q), H = [];
  if (X.length * Y.length > 3e7) return [{ at: p, was: X, now: Y }];
  const W = Y.length + 1, L = new Uint32Array((X.length + 1) * W);
  for (let i = X.length - 1; i >= 0; i--) for (let j = Y.length - 1; j >= 0; j--) L[i * W + j] = X[i] === Y[j] ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
  let i = 0, j = 0, h = null;
  while (i < X.length || j < Y.length) {
    if (i < X.length && j < Y.length && X[i] === Y[j]) { h = null; i++; j++; continue; }
    if (!h) H.push(h = { at: p + i, was: [], now: [] });
    if (j < Y.length && (i >= X.length || L[i * W + j + 1] >= L[(i + 1) * W + j])) h.now.push(Y[j++]); else h.was.push(X[i++]);
  }
  return H;
}
/* what one stretch of Rust must have changed in it to say what another does, token by token: how either is laid out, its comments, and a name's mark as unused are none of it */
const toks = (x) => { const l = []; for (const g of x.matchAll(/\/\/[^\n]*|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)'|\w+(?:\.\d+)?|[^\s\w]/g)) if (!g[0].startsWith("//")) l.push({ t: g[0], s: g.index, e: g.index + g[0].length }); return l.filter((k, i) => !(k.t === "," && l[i + 1] && /^[)\]}]$/.test(l[i + 1].t))); };
const alike = (a, b) => a === b || b === "_" + a;
export function edits(was, now) {
  const A = toks(was), B = toks(now), out = []; let p = 0, q = 0;
  while (p < A.length && p < B.length && alike(A[p].t, B[p].t)) p++;
  while (q < A.length - p && q < B.length - p && alike(A[A.length - 1 - q].t, B[B.length - 1 - q].t)) q++;
  const X = A.slice(p, A.length - q), Y = B.slice(p, B.length - q), W = Y.length + 1, L = new Uint32Array((X.length + 1) * W);
  for (let i = X.length - 1; i >= 0; i--) for (let j = Y.length - 1; j >= 0; j--) L[i * W + j] = alike(X[i].t, Y[j].t) ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
  const runs = []; let i = 0, j = 0, h = null;
  while (i < X.length || j < Y.length) {
    if (i < X.length && j < Y.length && alike(X[i].t, Y[j].t)) { h = null; i++; j++; continue; }
    if (!h) runs.push(h = { i, i2: i, j, j2: j });
    if (j < Y.length && (i >= X.length || L[i * W + j + 1] >= L[(i + 1) * W + j])) { j++; h.j2 = j; } else { i++; h.i2 = i; }
  }
  /* two runs with a token or two between them are one */
  const near = []; for (const r of runs) { const l = near[near.length - 1]; if (l && r.i - l.i2 <= 2 && r.j - l.j2 === r.i - l.i2) { l.i2 = r.i2; l.j2 = r.j2; } else near.push({ ...r }); }
  /* the room round what is put in is the made text's own; a line's end stays where the kept text has one */
  const NL = /\n/, room = (g, old) => (NL.test(g) ? (NL.test(old) ? old : " ") : g);
  for (const r of near) {
    const lo = p + r.i, hi = p + r.i2, jo = p + r.j, ji = p + r.j2;
    const s0 = lo > 0 ? A[lo - 1].e : 0, s1 = lo < A.length ? A[lo].s : was.length, e1 = hi > 0 ? A[hi - 1].e : 0, e0 = hi < A.length ? A[hi].s : was.length;
    const g0 = now.slice(jo > 0 ? B[jo - 1].e : 0, jo < B.length ? B[jo].s : now.length), g1 = now.slice(ji > 0 ? B[ji - 1].e : 0, ji < B.length ? B[ji].s : now.length);
    const put = r.j2 > r.j ? now.slice(B[jo].s, B[ji - 1].e).replace(/\s*\n\s*/g, " ") : "";
    /* a comma that only a line's end asked for, before a bracket that now stands on the same line */
    if (r.i2 > r.i && put) {
      const w0 = was.slice(s0, s1), w1 = was.slice(e1, e0), left = !w0 && g0 ? room(g0, "") : w0 && !g0 ? null : "", right = !w1 && g1 && ji < B.length ? room(g1, "") : "";
      out.push({ s: left === null ? s0 : s1, e: e1, put: (left || "") + put + right });
    } else if (put) {
      const old = was.slice(s0, s1);
      out.push({ s: s0, e: s1, put: room(g0, old) + put + (s1 < was.length ? room(g1, old) : was.slice(s1)) });
    } else {
      const w0 = was.slice(s0, s1), w1 = was.slice(e1, e0);
      if (/^\s*$/.test(w0) && /^\s*$/.test(w1)) out.push({ s: s0, e: e0, put: g0 === "" ? "" : NL.test(w1) ? w1 : NL.test(w0) ? w0 : " " }); else out.push({ s: s1, e: e1, put: "" });
    }
  }
  return out;
}
const times = (t, x) => { let n = 0; for (let i = t.indexOf(x); i >= 0 && n < 2; i = t.indexOf(x, i + 1)) n++; return n; };
/* a place in the made-up base, in the file as it is kept: the hand's own edits of words lie between */
const shift = (off, line) => { let d = 0; for (const h of off) { if (h.at + h.was.length <= line) d += h.now.length - h.was.length; else if (h.at <= line) return null; } return line + d; };
const WORD = /[\w]/;
/* what a module takes by name, line by line of its `use`: what the change brings in is written whole where it stands, what it no longer needs may stay */
const USE = /^use /, names = (l) => { const g = /^use ([\w:]*?)(?:::)?\{(.*)\};$/.exec(l); return g ? g[2].split(", ").map((n) => [n, g[1]]) : []; };
const whole = (head, n) => (head === "crate::rt" ? (n === "words::k" ? null : `crate::rt::${n}`) : head === "super" ? `super::${n}` : `crate::${n}`);
export function needleOf({ text, now, off }, made) {
  const A = text.split("\n").filter((l) => USE.test(l)).flatMap(names), B = made.split("\n").filter((l) => USE.test(l)).flatMap(names), brought = B.filter(([n, h]) => !A.some(([m, g]) => m === n && g === h));
  let H = hunks(text, made).filter((h) => !(h.was.concat(h.now).every((l) => USE.test(l) || !l.trim()) && h.was.some((l) => USE.test(l))));
  const why = [];
  for (const [n, h] of brought) {
    const full = whole(h, n); if (!full) { why.push("brings in " + n); continue; }
    const mac = h === "crate", word = new RegExp(mac ? `(?<![\\w:!])${n}!` : /^[A-Z]/.test(n) ? `(?<![\\w:.])${n}\\b(?!:)` : `(?<![\\w:.])${n}::`, "g"), put = mac ? full + "!" : /^[A-Z]/.test(n) ? full : full + "::";
    H = H.map((x) => ({ ...x, now: x.now.map((l) => l.replace(word, put)) }));
  }
  const K = now.split("\n"), starts = [0]; for (let i = 0; i < now.length; i++) if (now[i] === "\n") starts.push(i + 1);
  const out = [];
  for (const h of H) {
    const at = shift(off, h.at); if (at === null || h.was.some((l, i) => K[at + i] !== l)) return { hunks: H, one: null, why: "the hand's own words stand there" };
    const s = starts[at], e = h.was.length ? starts[at + h.was.length] ?? now.length + 1 : starts[at];
    out.push(...edits(now.slice(s, e), h.now.map((l) => l + "\n").join("")).map((x) => ({ s: s + x.s, e: s + x.e, put: x.put })));
  }
  H = out.map((o) => ({ was: [now.slice(o.s, o.e)], now: [o.put] }));
  if (!out.length) return { hunks: H, one: null };
  const s0 = out[0].s, e0 = Math.max(out[out.length - 1].e, s0); let put = "", p = s0;
  for (const o of out) { put += now.slice(p, o.s) + o.put; p = o.e; }
  const was = now.slice(s0, e0);
  if (e0 - s0 > 700) return { hunks: H, one: null, why: `${out.length} edits over ${e0 - s0} letters` };
  let a = 0; while (a < was.length && a < put.length && was[a] === put[a]) a++;
  let z = 0; while (z < was.length - a && z < put.length - a && was[was.length - 1 - z] === put[put.length - 1 - z]) z++;
  while (a > 0 && WORD.test(was[a - 1]) && (WORD.test(was[a] || "") || WORD.test(put[a] || ""))) a--;
  while (z > 0 && WORD.test(was[was.length - z]) && (WORD.test(was[was.length - z - 1] || "") || WORD.test(put[put.length - z - 1] || ""))) z--;
  /* a line taken out whole goes with its own indent and end, not with half of its neighbour's */
  let s = s0 + a, e = e0 - z; const mid = put.slice(a, put.length - z);
  /* let out a word at a time on either side: of the shortest that stand once and can be read, the one on the fewest lines */
  const L = [s], R = [e];
  const left = () => { let l = L[L.length - 1]; if (l === 0) return; l--; if (/\s/.test(now[l])) while (l > 0 && /\s/.test(now[l - 1])) l--; else while (l > 0 && WORD.test(now[l]) && WORD.test(now[l - 1])) l--; L.push(l); };
  const right = () => { let r = R[R.length - 1]; if (r >= now.length) return; r++; if (/\s/.test(now[r - 1])) while (r < now.length && /\s/.test(now[r])) r++; else while (r < now.length && WORD.test(now[r - 1]) && WORD.test(now[r])) r++; R.push(r); };
  const good = (l, r) => { const x = now.slice(l, r); return x.trim().length >= 16 && (x.match(/\w+/g) || []).length >= 2 && times(now, x) === 1; };
  let best = null, first = Infinity;
  for (let k = 0; k < 160 && k <= first + 8; k++) {
    while (L.length <= k && L[L.length - 1] > 0) left(); while (R.length <= k && R[R.length - 1] < now.length) right();
    for (let i = 0; i <= k; i++) { const l = L[i], r = R[k - i]; if (l === undefined || r === undefined || !good(l, r)) continue;
      const x = now.slice(l, r), cost = k + 12 * ((x.match(/\n/g) || []).length) + (/^\s|\s$/.test(x) ? 1 : 0) + (/^[\w"]/.test(x) ? 0 : 1); if (!best || cost < best.cost) best = { cost, l, r }; if (first === Infinity) first = k; }
  }
  if (!best) return { hunks: H, one: null, why: "nothing about it stands once" };
  const { l, r } = best, find = now.slice(l, r), replace = now.slice(l, s) + mid + now.slice(e, r);
  const ok = times(now, find) === 1 && now.replace(find, () => replace) === now.slice(0, s0) + put + now.slice(e0);
  if (!ok) why.push("the find does not make the change");
  return { hunks: H, one: ok && !why.length ? { find, replace } : null, ...(why.length ? { why: why.join("; ") } : {}), size: find.length };
}
