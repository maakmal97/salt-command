/* engine.mjs: keep the engine inlined in the master equal to the engine module.
 *
 * WHY A COPY EXISTS AT ALL. The desk is one self-contained page: it opens from disk, loads
 * nothing, and the build fails on any external script. So the desk cannot import
 * engine/pricing.mjs at runtime. It carries the file's text instead, between two markers, and
 * this tool is what puts it there and what proves it is still there unchanged.
 *
 *   node tools/engine.mjs --sync    write engine/pricing.mjs into the master between the markers
 *   node tools/engine.mjs --check   exit 1 if the block in the master is not the module
 *
 * THE MODULE IS THE SOURCE. Edit engine/pricing.mjs, run --sync, build. An edit inside the
 * markers in the master is overwritten by the next --sync and fails --check in CI until then.
 * The transformation is the module's import lines and its final `export default`, dropped because the
 * desk's script is classic, not a module. Nothing else is rewritten, so what the tests import is byte
 * for byte what the desk runs.
 *
 * ON THE COMPILED ENGINE. Where the Workers' switch has the page's group at wasm (SALT_ENGINE in wrangler.jsonc), pricing, position and
 * snapshot go in as the engine built from engine-rs (tools/engine-page.mjs), and public/_headers lets the page compile WebAssembly. Both
 * follow the switch: --sync writes them and --check refuses either out of step. */
import { readFileSync, writeFileSync, existsSync, realpathSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FACES, OPENS, SHUTS, compiledBlocks, pageRuns, policy } from "./engine-page.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MASTER = resolve(REPO, "master", "salt_command.html");
const ENGINES = [
  /* how a place's name is read and what the names' vault keeps, which stay JavaScript (stmt/maker-geo.js carries them): before the position engine, that hands them on */
  { name: "names", file: resolve(REPO, "engine", "names.mjs") },
  { name: "pricing", file: resolve(REPO, "engine", "pricing.mjs") },
  { name: "position", file: resolve(REPO, "engine", "position.mjs") },
  /* the QR encoder, because the desk draws one on the board sheet he hands a customer and
     the statements build draws one from the same text. Two encoders would drift. */
  { name: "qr", file: resolve(REPO, "engine", "qr.mjs") },
  /* the distance, because Salt Admin says the one the Desk measures for the fee (stmt/geo.js carries it) */
  { name: "geo", file: resolve(REPO, "engine", "geo.mjs") },
  /* the device and the way to notifications and an install there, because the Desk, Salt Admin and the Counter each
     tell it (stmt/device.js carries it) */
  { name: "device", file: resolve(REPO, "engine", "device.mjs") },
  /* the theme a person chooses, because the Desk, Salt Admin and the Counter each ask it (stmt/look.js carries it) */
  { name: "look", file: resolve(REPO, "engine", "look.mjs") },
  /* the count of what is opened and tapped, because the Desk, Salt Admin and the Counter each keep it (stmt/tally.js carries it) */
  { name: "tally", file: resolve(REPO, "engine", "tally.mjs"), after: "look" },
  /* S1c-i: the pricing rule tables, so a Worker imports what the desk inlines */
  { name: "rules", file: resolve(REPO, "engine", "rules.mjs") },
  /* S1c-ii: the cost glue the pricing snapshot reads. It imports the two engines, which are globals of the same names in the
     desk, so its import lines are dropped from the block; a first insert goes after the pricing block, in the desk's script */
  { name: "snapshot", file: resolve(REPO, "engine", "snapshot.mjs"), after: "pricing" },
  /* the measures the Desk and Salt Admin read of the book (lead times first). It
     imports the position engine, a global of that name in the desk, so it goes in after the position block; it prices nothing */
  { name: "measure", file: resolve(REPO, "engine", "measure.mjs"), after: "position" },
];

const BEGIN = (n) => `/* ==== ENGINE ${n}: generated from engine/${n}.mjs by tools/engine.mjs. Edit the module, never this block. ==== */`;
const END = SHUTS, HEADERS = resolve(REPO, "public", "_headers");

function blockFor(e, text = readFileSync(e.file, "utf8")) {
  const src = text.replace(/\r\n/g, "\n");
  const lines = src.replace(/\n+$/, "").split("\n").filter((l) => !/^import (?:\w+|\{ twin \}) from "\.\/\w+\.mjs";$/.test(l));
  const last = lines[lines.length - 1];
  /* the last line is the export, through the switch where the module is under it (engine/wasm.mjs): the page runs the module itself */
  if (!/^export default (?:\w+|twin\("[A-C]", "\w+", \w+(?:, \[(?:"\w+"(?:, )?)+\](?:, \w+)?)?\));$/.test(last)) {
    throw new Error(`engine/${e.name}.mjs must end with a single 'export default NAME;' line, found: ${last}`);
  }
  return BEGIN(e.name) + "\n" + lines.slice(0, -1).join("\n") + "\n" + END(e.name);
}

function locate(master, e) {
  const b = master.indexOf(OPENS(e.name));
  const en = master.indexOf(END(e.name));
  if (b < 0 && en < 0) return null;
  if (b < 0 || en < b) throw new Error(`the ${e.name} engine markers in the master are damaged`);
  if (master.indexOf(OPENS(e.name), b + 1) >= 0) throw new Error(`the ${e.name} BEGIN marker appears twice`);
  return { start: b, end: en + END(e.name).length };
}

/** A master on either engine, made one on the modules: what the compiled page is held against (test/engine-page.mjs), the switch thrown or not.
 *  `texts` gives a module's text in place of its file's, by name: a mutation of a rule, seen by the page (tools/section.mjs). */
export function modulePage(master, texts = {}) {
  for (const [name] of FACES) {
    const e = ENGINES.find((x) => x.name === name), at = locate(master, e);
    if (!at) throw new Error(`the master carries no ${name} block`);
    master = master.slice(0, at.start) + blockFor(e, texts[name]) + master.slice(at.end);
  }
  return master;
}

function main() {
  const mode = process.argv[2];
  let master = readFileSync(MASTER, "utf8");
  let problems = 0;
  const runs = pageRuns(), compiled = runs ? compiledBlocks(master) : {};
  if (runs && FACES.some(([n]) => !ENGINES.some((e) => e.name === n))) throw new Error("a module the page asks has no block in the master");
  for (const e of ENGINES) {
    const want = compiled[e.name] || blockFor(e), whose = compiled[e.name] ? "the engine built from engine-rs" : `engine/${e.name}.mjs`;
    const at = locate(master, e);
    if (mode === "--sync") {
      if (at) {
        master = master.slice(0, at.start) + want + master.slice(at.end);
      } else {
        /* first time: straight after the desk's script opens, so the engine exists before
           anything that could call it */
        if (e.after) {
          const pa = locate(master, ENGINES.find((x) => x.name === e.after));
          if (!pa) throw new Error(`the ${e.after} engine must be in the master before ${e.name}`);
          master = master.slice(0, pa.end) + "\n" + want + master.slice(pa.end);
        } else {
          const anchor = "\n<script>\n";
          const i = master.indexOf(anchor);
          if (i < 0) throw new Error("could not find the desk's <script> to insert the engine after");
          master = master.slice(0, i + anchor.length) + want + "\n" + master.slice(i + anchor.length);
        }
      }
      console.log(`  ok    ${e.name}: inlined ${want.split("\n").length} lines into the master`);
    } else if (mode === "--check") {
      if (!at) { console.log(`  FAIL  ${e.name}: the master carries no inlined engine. Run: node tools/engine.mjs --sync`); problems++; continue; }
      const have = master.slice(at.start, at.end);
      if (have !== want) {
        console.log(`  FAIL  ${e.name}: the block in the master differs from ${whose}. Run: node tools/engine.mjs --sync`);
        problems++;
      } else {
        console.log(`  ok    ${e.name}: the master's inlined engine is ${compiled[e.name] ? whose : "the module"}, byte for byte`);
      }
    } else {
      console.log("usage: node tools/engine.mjs --sync | --check");
      process.exit(2);
    }
  }
  /* the page's policy lets it compile WebAssembly exactly where it carries some */
  const headers = readFileSync(HEADERS, "utf8"), due = policy(headers, runs);
  if (!/^\s*Content-Security-Policy: [^\n]*script-src 'self' 'unsafe-inline'/m.test(headers)) { console.log("  FAIL  public/_headers: the page's policy is not where it was"); problems++; }
  else if (mode === "--check" && due !== headers) { console.log(`  FAIL  public/_headers: the policy ${runs ? "does not let the page run the compiled engine it carries" : "allows WebAssembly and the page carries none"}. Run: node tools/engine.mjs --sync`); problems++; }
  if (mode === "--sync") { writeFileSync(MASTER, master); if (due !== headers) writeFileSync(HEADERS, due); }
  if (problems) process.exit(1);
}

const here = fileURLToPath(import.meta.url);
if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(here)) main();
