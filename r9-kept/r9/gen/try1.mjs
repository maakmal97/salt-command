import fs from "node:fs";
const T = process.env.TREE, { generate } = await import("./gen.mjs");
const files = generate((m) => fs.readFileSync(`${T}/engine/${m}.mjs`, "utf8"));
let same = 0, off = 0;
for (const [p, text] of files) {
  if (!p.includes("/port/")) continue;
  const plain = (s) => s.replace(/\/\*@\d+:\d+\*\//g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "").replace(/\s+/g, "");
  const a = plain(text), b = plain(fs.readFileSync(`${T}/${p}`, "utf8"));
  if (a === b) same++; else { off++; let i = 0; while (a[i] === b[i]) i++; console.log(p, a.slice(i - 80, i + 80), "|||", b.slice(i - 80, i + 80)); }
}
console.log(same, off, [...files.values()].join("").match(/\/\*@/g).length, "marks");
