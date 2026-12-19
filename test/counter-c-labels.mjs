/* test/counter-c-labels.mjs: BOLDER LABELS (Counter Batch C, P1, item 20; his yes of 18 Oct 2026, 600 on his answer 1 of 20 Oct 2026).
 *
 * salt-ds 1.9.0 sets the eyebrow, the field label and the legend set as a label at 600, fields at 0.18em; the Desk's own section
 * label, its answer-box labels and its ledger column labels follow; the Counter carries the recipes through tools/stmt-style.mjs.
 * Each check reads the stylesheet as it ships; each was proved red by its own mutation (test/counter-c-labels.mutations.json).
 *   1  the vendored eyebrow at 600, its 0.24em kept
 *   2  the vendored field label at 600 and 0.18em
 *   3  the vendored legend set as a label at 600
 *   4  the Counter's carried eyebrow and field label at 600
 *   5  the Desk's own h2 at 600
 *   6  the Desk's answer-box label at 600 and 0.18em
 *   7  the Desk's ledger column label at 600 and 0.18em
 *   8  the master's DESIGN block is design/ as it stands: the h2 and the eyebrow at 600 in what the Desk serves
 * 17 Dec 2026, the move to Ambient, the Desk (K12): design/desk.css left with salt-ds, and the Desk's own label rules are carried in
 * design/desk/base.css, where older rules for the same selector stand before them; 5 to 7 read every rule for the selector in order
 * (the cascade's last word for each property), and 8 reads the master's DESIGN desk base block. The eyebrow is no longer the Desk's
 * (salt-ds left the master), so 8 holds the h2 alone, and 1 to 4 stay the Counter's.
 * 19 Dec 2026, the Desk's redesign (his word of 18 Dec 2026, "look at how ugly the Desk is on Ambient"): the Desk's labels speak in
 * Ambient's voice. A section's name is a heading (Ambient's title size at 700, bolder than the 600 he asked for on 20 Oct 2026), and
 * the answer-box and ledger column labels stay 600 but are no longer spaced capitals: 0.18em was salt-ds's measure for capitals in
 * mono, and Ambient draws a label in the page's face as it is written. 5 to 8 hold that; 1 to 4 are untouched. */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFileSync(join(REPO, f), "utf8").replace(/\r\n/g, "\n");
/* the declarations of the first rule whose selector list ends with `head` and opens a block */
export function rule(css, head) {
  const i = css.indexOf(head + " {") >= 0 ? css.indexOf(head + " {") : css.indexOf(head + "{");
  if (i < 0) return {};
  const body = css.slice(css.indexOf("{", i) + 1, css.indexOf("}", i)).replace(/\/\*[\s\S]*?\*\//g, "");
  const out = {};
  for (const m of body.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}
/* every rule whose selector is exactly `head`, merged in order: the last declaration of each property wins, as the cascade does */
export function rules(css, head) {
  const out = {};
  for (const m of css.matchAll(/(^|[}\n])\s*([^{}]+?)\s*\{([^{}]*)\}/g)) {
    if (m[2].trim() !== head) continue;
    for (const d of m[3].replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([\w-]+)\s*:\s*([^;]+)(;|$)/g)) out[d[1]] = d[2].trim();
  }
  return out;
}
const em = (v) => parseFloat(String(v).replace(/^\./, "0."));

export async function run({ ok }) {
  const ds = read("design/salt-ds.css");
  const eb = rule(ds, ".salt-eyebrow");
  ok(eb["font-weight"] === "600" && em(eb["letter-spacing"]) === 0.24, "the vendored eyebrow is 600 at 0.24em: " + JSON.stringify(eb));
  const fl = rule(ds, "label.salt-field__label");
  ok(fl["font-weight"] === "600" && em(fl["letter-spacing"]) === 0.18, "the vendored field label is 600 at 0.18em: " + JSON.stringify(fl));
  const lg = rule(ds, ".salt-options__legend--label");
  ok(lg["font-weight"] === "600", "the vendored legend set as a label is 600: " + JSON.stringify(lg));

  const { SITE_RECIPES } = await import(pathToFileURL(join(REPO, "stmt/statement-css.js")).href + "?" + Date.now());
  const ce = rule(SITE_RECIPES, ".salt-eyebrow"), cf = rule(SITE_RECIPES, "label.salt-field__label");
  ok(ce["font-weight"] === "600" && cf["font-weight"] === "600" && em(cf["letter-spacing"]) === 0.18,
    "the Counter carries the eyebrow and the field label at 600: " + JSON.stringify([ce["font-weight"], cf["font-weight"], cf["letter-spacing"]]));

  const desk = read("design/desk/base.css");
  const h2 = rules(desk, "h2");
  ok(h2["font-weight"] === "700" && h2["font-size"] === "var(--amb-text-title3)", "the Desk's section name (h2) is a heading, Ambient's title size at 700: " + JSON.stringify(h2));
  const qf = rules(desk, ".qfield label");
  ok(qf["font-weight"] === "600" && !("text-transform" in qf) && !("letter-spacing" in qf), "the Desk's answer-box label is 600, in Ambient's label voice (no spaced capitals): " + JSON.stringify(qf));
  const lc = rules(desk, ".lclabel");
  ok(lc["font-weight"] === "600" && !("text-transform" in lc) && !("letter-spacing" in lc), "the Desk's ledger column label is 600, in Ambient's label voice: " + JSON.stringify(lc));

  const master = readFileSync(process.env.SALT_MASTER || join(REPO, "master", "salt_command.html"), "utf8").replace(/\r\n/g, "\n");
  const block = (name) => { const a = master.indexOf("/* ==== DESIGN " + name + ":"); return a < 0 ? "" : master.slice(a, master.indexOf("END DESIGN " + name + " ==== */", a)); };
  const mh = rules(block("desk base"), "h2");
  ok(mh["font-weight"] === "700" && !master.includes("/* ==== DESIGN base:"), "the Desk serves the h2 at 700, and no salt-ds eyebrow: " + JSON.stringify(mh["font-weight"]));
}
