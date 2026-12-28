/* engine.mjs: keep what the Desk's page carries of the engine equal to its source.
 *
 * WHY A COPY EXISTS AT ALL. The desk is one self-contained page: it opens from disk, loads
 * nothing, and the build fails on any external script. So the desk cannot import engine/ at
 * runtime. It carries each file's text instead, between two markers, and this tool is what
 * puts it there and what proves it is still there unchanged.
 *
 *   node tools/engine.mjs --sync    write the engine's blocks into the master between the markers
 *   node tools/engine.mjs --check   exit 1 if a block in the master is not its source
 *
 * THE ENGINE IS engine-rs/, compiled. What prices, walks and books is edited there (engine-rs/src/port) and built by node tools/wasm.mjs --build; then this
 * tool, then the build. engine/pricing.mjs, position.mjs and snapshot.mjs are faces that ask it, and one block more, `wasm`, is the engine itself, in the
 * build of it that is made for a page, with the road to it (tools/engine-page.mjs). public/_headers must let the page compile WebAssembly, and --check
 * refuses one that does not. The rest of engine/ that the page carries is JavaScript, and is edited where it is.
 *
 * An edit inside the markers in the master is overwritten by the next --sync and fails --check in CI until then. A file goes in as it is, less its import
 * lines and its final `export default`, for the desk's script is classic, not a module: what the tests import is byte for byte what the desk runs. */
import { readFileSync, writeFileSync, existsSync, realpathSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { pageLoader } from "./engine-page.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MASTER = resolve(REPO, "master", "salt_command.html");
const ENGINES = [
  /* how a place's name is read and what the names' vault keeps, which stay JavaScript (stmt/maker-geo.js carries them): before the position engine, that hands them on */
  { name: "names", file: resolve(REPO, "engine", "names.mjs") },
  /* the engine itself, compiled, before the three that ask it */
  { name: "wasm", loader: true, after: "qr" },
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

const OPENS = (n) => `/* ==== ENGINE ${n}: `, END = (n) => `/* ==== END ENGINE ${n} ==== */`, HEADERS = resolve(REPO, "public", "_headers");
/* the policy the page is served under, with the word that lets it compile its engine */
const ALLOWS = /^\s*Content-Security-Policy: [^\n]*script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'/m;

/* a block whole. `had` is the master as it stands, for the loader keeps the binary's letters where they are this binary's already */
function blockFor(e, had) {
  if (e.loader) return OPENS(e.name) + "generated from engine/twins.mjs, engine/wasm.mjs and engine-rs by tools/engine-page.mjs. Edit those, never this block. ==== */\n" + pageLoader(had) + "\n" + END(e.name);
  const src = readFileSync(e.file, "utf8").replace(/\r\n/g, "\n");
  const lines = src.replace(/\n+$/, "").split("\n").filter((l) => !/^import (?:\w+|\* as ENGINE) from "\.\/\w+\.mjs";$/.test(l));
  const last = lines[lines.length - 1];
  if (!/^export default \w+;$/.test(last)) throw new Error(`engine/${e.name}.mjs must end with a single 'export default NAME;' line, found: ${last}`);
  return OPENS(e.name) + `generated from engine/${e.name}.mjs by tools/engine.mjs. Edit the module, never this block. ==== */\n` + lines.slice(0, -1).join("\n") + "\n" + END(e.name);
}

function locate(master, e) {
  const b = master.indexOf(OPENS(e.name));
  const en = master.indexOf(END(e.name));
  if (b < 0 && en < 0) return null;
  if (b < 0 || en < b) throw new Error(`the ${e.name} engine markers in the master are damaged`);
  if (master.indexOf(OPENS(e.name), b + 1) >= 0) throw new Error(`the ${e.name} BEGIN marker appears twice`);
  return { start: b, end: en + END(e.name).length };
}

function main() {
  const mode = process.argv[2];
  let master = readFileSync(MASTER, "utf8");
  let problems = 0;
  for (const e of ENGINES) {
    const want = blockFor(e, master), whose = e.loader ? "the engine built from engine-rs, or its road" : `engine/${e.name}.mjs`;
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
        console.log(`  ok    ${e.name}: the master's inlined engine is ${e.loader ? "the one built from engine-rs" : "the module"}, byte for byte`);
      }
    } else {
      console.log("usage: node tools/engine.mjs --sync | --check");
      process.exit(2);
    }
  }
  if (mode === "--check" && !ALLOWS.test(readFileSync(HEADERS, "utf8"))) { console.log("  FAIL  public/_headers: the policy does not let the page run the engine it carries: script-src needs 'wasm-unsafe-eval'"); problems++; }
  if (mode === "--sync") writeFileSync(MASTER, master);
  if (problems) process.exit(1);
}

const here = fileURLToPath(import.meta.url);
if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(here)) main();
