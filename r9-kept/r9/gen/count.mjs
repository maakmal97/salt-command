/* what shapes stand in the tree: blocks made of temporaries, and literals with keys that are no names */
import fs from "node:fs"; import { Parser, Printer, visit } from "./rs.mjs";
const T = process.env.TREE; const { generate } = await import("./gen.mjs");
const files = generate((m) => fs.readFileSync(`${T}/engine/${m}.mjs`, "utf8")), pr = new Printer();
const isT = (x) => typeof x === "string" && /^t_\d+$/.test(x), path = (n, t) => n && n.k === "path" && n.t === t, call = (n, t) => n && n.k === "call" && path(n.f, t);
const shapes = new Map(), eg = new Map(); let litKeys = 0, lits = 0;
for (const [p, text] of files) {
  if (!p.includes("/port/") || p.endsWith("/mod.rs")) continue;
  for (const it of new Parser(text).file()) visit(it, (n) => {
    if (call(n, "js::objects::lit")) { lits++; if (n.a[0].e.a.some((x) => x.k === "key")) { litKeys++; } }
    if (n.k === "block" && n.ss[0]?.k === "let" && (isT(n.ss[0].pat) || /t_\d/.test(n.ss[0].pat))) {
      const said = n.ss.map((s) => s.k === "let" ? `let ${/^t_/.test(s.pat) ? "T" : s.pat} = ${s.e.k === "call" ? pr.e(s.e.f) : s.e.k}` : s.k === "semi" ? (s.e.k === "call" ? pr.e(s.e.f) : s.e.k) : s.k === "tail" ? "tail " + (s.e.k === "path" && isT(s.e.t) ? "T" : s.e.k) : s.k).join("; ");
      const key = said.replace(/(js::objects::(set|assign); )+/g, "SET* ").replace(/(js::arrays::(push|extend); )+/g, "PUT* ").slice(0, 200);
      shapes.set(key, (shapes.get(key) || 0) + 1); if (!eg.has(key)) eg.set(key, p.split("/").pop() + " " + pr.block(n).replace(/\s+/g, " ").slice(0, 300));
    }
  });
}
console.log({ lits, litKeys });
for (const [k, v] of [...shapes].sort((a, b) => b[1] - a[1])) console.log(v, k, "\n      ", eg.get(k));
