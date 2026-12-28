/* read and written again, nothing changed: the letters must be the same but for brackets and white space */
import fs from "node:fs"; import { Parser, Printer } from "./rs.mjs";
const T = process.env.TREE; const { generate } = await import("./gen.mjs");
const files = generate((m) => fs.readFileSync(`${T}/engine/${m}.mjs`, "utf8"));
const out = process.argv[2]; let bad = 0;
for (const [p, text] of files) {
  if (!p.includes("/port/") || p.endsWith("/mod.rs")) continue;
  const items = new Parser(text).file(), w = new Printer(), said = items.map((x) => w.item(x)).join("\n") + "\n";
  const bare = (s) => s.replace(/\/\*@\d+:\d+\*\//g, "").replace(/[\s()]+/g, "").replace(/,(?=[\]}])/g, "");
  const a = bare(text), b = bare(said);
  if (a !== b) { bad++; let i = 0; while (a[i] === b[i]) i++; console.log(p, "\n  ", a.slice(i - 80, i + 80), "\n  ", b.slice(i - 80, i + 80)); }
  if (out) fs.writeFileSync(`${out}/${p}`, said);
}
console.log("files not the same:", bad);
