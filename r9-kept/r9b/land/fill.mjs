/* fill.mjs <values.json> : R9b's landing notes and pull request text with their places filled, written beside them as notes.filled.json and pr.filled.md. A place left open stops it (OPEN=1 lets it stand). */
import { readFileSync, writeFileSync } from "node:fs"; import { execFileSync } from "node:child_process";
const D = new URL(".", import.meta.url).pathname, V = JSON.parse(readFileSync(process.argv[2], "utf8"));
execFileSync(process.execPath, [D + "mk.mjs"], { stdio: "ignore" });
for (const [from, to] of [["notes.json", "notes.filled.json"], ["pr.md", "pr.filled.md"]]) {
  let t = readFileSync(D + from, "utf8"); const js = from.endsWith("json");
  for (const [k, v] of Object.entries(V)) t = t.split(`{{${k}}}`).join(js ? JSON.stringify(v).slice(1, -1) : v);
  const left = [...new Set(t.match(/\{\{[A-Z]+\}\}/g) || [])]; if (left.length && !process.env.OPEN) { console.error(from, "open:", left.join(" ")); process.exit(1); }
  if (/[\u2013\u2014]/.test(t)) { console.error(from, "a dash"); process.exit(1); }
  if (js) JSON.parse(t); writeFileSync(D + to, t);
}
console.log("the landing's texts are filled");
