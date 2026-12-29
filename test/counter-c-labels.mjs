/* test/counter-c-labels.mjs: BOLDER LABELS (600), on the Desk.
 *
 * The Desk's labels speak in Ambient's voice. A section's name is a heading (Ambient's title size at Ambient's title weight, 400 since 0.8.0), and
 * the answer-box and ledger column labels are 600 but not spaced capitals: Ambient draws a label in the page's face as it is written.
 * The Counter's labels are Ambient's parts, so no label of its own is read here.
 * Each check reads the stylesheet as it ships; each was proved red by its own mutation (test/counter-c-labels.mutations.json).
 *   1  the Desk's own h2 a heading at Ambient's title weight
 *   2  the Desk's answer-box label at 600, no spaced capitals
 *   3  the Desk's ledger column label at 600, no spaced capitals
 *   4  the master's DESIGN block is design/ as it stands: the h2 at that weight in what the Desk serves
 * The Desk's own label rules are carried in design/desk/base.css, where older rules for the same selector stand before them; 1 to 3
 * read every rule for the selector in order (the cascade's last word for each property), and 4 reads the master's DESIGN desk base
 * block. */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFileSync(join(REPO, f), "utf8").replace(/\r\n/g, "\n");
/* every rule whose selector is exactly `head`, merged in order: the last declaration of each property wins, as the cascade does */
export function rules(css, head) {
  const out = {};
  for (const m of css.matchAll(/(^|[}\n])\s*([^{}]+?)\s*\{([^{}]*)\}/g)) {
    if (m[2].trim() !== head) continue;
    for (const d of m[3].replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([\w-]+)\s*:\s*([^;]+)(;|$)/g)) out[d[1]] = d[2].trim();
  }
  return out;
}

export async function run({ ok }) {
  const desk = read("design/desk/base.css");
  const h2 = rules(desk, "h2");
  ok(h2["font-weight"] === "var(--amb-weight-title)" && /--amb-weight-title:\s*400;/.test(read("design/ambient/app.css")) && h2["font-size"] === "var(--amb-text-title3)", "the Desk's section name (h2) is a heading, Ambient's title size at Ambient's title weight, 400: " + JSON.stringify(h2));
  const qf = rules(desk, ".qfield label");
  ok(qf["font-weight"] === "600" && !("text-transform" in qf) && !("letter-spacing" in qf), "the Desk's answer-box label is 600, in Ambient's label voice (no spaced capitals): " + JSON.stringify(qf));
  const lc = rules(desk, ".lclabel");
  ok(lc["font-weight"] === "600" && !("text-transform" in lc) && !("letter-spacing" in lc), "the Desk's ledger column label is 600, in Ambient's label voice: " + JSON.stringify(lc));

  const master = readFileSync(process.env.SALT_MASTER || join(REPO, "master", "salt_command.html"), "utf8").replace(/\r\n/g, "\n");
  const block = (name) => { const a = master.indexOf("/* ==== DESIGN " + name + ":"); return a < 0 ? "" : master.slice(a, master.indexOf("END DESIGN " + name + " ==== */", a)); };
  const mh = rules(block("desk base"), "h2");
  ok(mh["font-weight"] === "var(--amb-weight-title)" && !master.includes("/* ==== DESIGN base:"), "the Desk serves the h2 at Ambient's title weight, and no salt-ds eyebrow: " + JSON.stringify(mh["font-weight"]));
}
