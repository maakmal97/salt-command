/* tools/engine-page.mjs: THE COMPILED ENGINE AS THE DESK'S PAGE CARRIES IT (R7 and D6 of docs/plan-engine-rust.html).
 *
 * The page is one file that opens with no signal, so the engine goes in it whole: engine/twins.mjs, the page's own build of the crate
 * (engine-rs/pkg/salt_page.wasm: its three modules alone, built for speed) deflated and written in letters, and for each of the three modules
 * a face under the name its JavaScript had, with the same members. What a module exports that is data, and the clock, stay JavaScript's.
 *
 * ONE SWITCH (D7). The page runs the compiled engine when the Workers' group B does: SALT_ENGINE in wrangler.jsonc. tools/engine.mjs --sync then
 * writes these blocks into the master in place of the three modules, and public/_headers lets the page compile WebAssembly ('wasm-unsafe-eval',
 * which allows no eval); back at js or both it writes the modules and takes the word out of the policy. --check holds the three together.
 * Before the switch is thrown test/engine-page.mjs opens the compiled page all the same.
 *
 * The compressor is not the same on every machine, so nothing compares what it writes: the block's text is unpacked and the bytes are compared. */
import { readFileSync } from "node:fs";
import { deflateRawSync } from "node:zlib";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { LETTERS, unpack } from "../engine/twins.mjs";
import PRICING from "../engine/pricing.mjs";
import POSITION from "../engine/position.mjs";
import SNAPSHOT from "../engine/snapshot.mjs";
import NAMES from "../engine/names.mjs";
import { modeIn } from "../engine/wasm.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BINARY = resolve(REPO, "engine-rs", "pkg", "salt_page.wasm");
/** The modules the page asks the compiled engine, in the order they stand in the master, and their names there. */
export const FACES = [["position", "POSITION_ENGINE", POSITION], ["pricing", "PRICING_ENGINE", PRICING], ["snapshot", "SNAPSHOT_ENGINE", SNAPSHOT]];
const CLOCK = "now:function(){return ENGINE_AT!=null?ENGINE_AT:Date.now();},setNow:function(t){const was=ENGINE_AT,v=t==null?null:new Date(t instanceof Date?t.getTime():t).getTime();"
  + "if(v!=null&&!isFinite(v))throw new Error('setNow: not an instant');ENGINE_AT=v;return was;}";

const REFUSED = "The Desk cannot open here: this browser does not run its engine, WebAssembly. Update the browser, or turn Lockdown Mode off.";

export const pack = (bytes) => {
  const z = deflateRawSync(bytes, { level: 9, memLevel: 9 });
  let s = "";
  for (let i = 0; i < z.length; i += 3) { const v = z[i] << 16 | (z[i + 1] || 0) << 8 | (z[i + 2] || 0); s += LETTERS[v >> 18] + LETTERS[v >> 12 & 63] + LETTERS[v >> 6 & 63] + LETTERS[v & 63]; }
  if (!Buffer.from(unpack(s, bytes.length)).equals(bytes)) throw new Error("the page would not get its engine back as it was built");
  return s;
};
const said = (v) => (v instanceof RegExp ? String(v) : JSON.stringify(v));
/* the binary as a page already carries it, where it is this one: no two compressors write it alike, and one page is not another for that */
const standing = (text, bytes) => {
  const m = /^const BINARY="([^"]*)";$/m.exec(text);
  if (!m) return null;
  try { return Buffer.from(unpack(m[1], bytes.length)).equals(bytes) ? m[1] : null; } catch { return null; }
};

/** Whether the page runs the compiled engine, by the Workers' own switch. */
export const pageRuns = (config = readFileSync(resolve(REPO, "wrangler.jsonc"), "utf8")) => modeIn((/^\s*"SALT_ENGINE":\s*"([^"]*)"/m.exec(config) || [])[1], "B") === "wasm";
/** The page's policy (public/_headers) as it is to be: with WebAssembly allowed where the page carries the compiled engine, and nowhere else. */
export const policy = (headers, on) => headers.replace(/^(\s*Content-Security-Policy: [^\n]*?script-src 'self' 'unsafe-inline')(?: 'wasm-unsafe-eval')?/m, (__, a) => a + (on ? " 'wasm-unsafe-eval'" : ""));

/** The text of each block, by the module it stands for: the loader goes with the first. `had` is a master that may carry them already. */
export function pageBlocks(had = "") {
  const made = {}, bytes = readFileSync(BINARY), twins = readFileSync(resolve(REPO, "engine", "twins.mjs"), "utf8").replace(/\r\n/g, "\n").replace(/^export /gm, "").replace(/\n+$/, "");
  for (const [mod, name, its] of FACES) {
    /* what it hands on of the names' module is that module's, which the master carries as it is */
    const own = Object.keys(its).filter((k) => !(k in NAMES)), names = own.filter((k) => typeof its[k] === "function" && k !== "now" && k !== "setNow"), data = own.filter((k) => typeof its[k] !== "function").map((k) => k + ":" + said(its[k]));
    made[mod] = `const ${name}=ENGINE_DESK.face(${JSON.stringify(mod)},${JSON.stringify(names.join(" "))}.split(" "),{${[...(own.length < Object.keys(its).length ? ["...NAMES_ENGINE"] : []), ...data, ...(its.setNow ? [CLOCK] : [])].join(",")}});`;
  }
  made[FACES[0][0]] = `let ENGINE_AT=null;   /* the instant the clock is set to, or nothing */
/* what the engine asks of the page (engine/twins.mjs): the script below names them once the book stands */
window.ENGINE_PAGE={state:()=>0,memo:()=>null,book:()=>[]};
const ENGINE_DESK=(function(){
${twins}
const BINARY="${standing(had, bytes) || pack(bytes)}";
let module=null;
const desk=held(()=>module||(module=new WebAssembly.Module(unpack(BINARY,${bytes.length}))),()=>POSITION_ENGINE.now(),window.ENGINE_PAGE);
/* opened here and now: a browser that runs no WebAssembly (Lockdown Mode turns it off) is told so, in place of a page with nothing on it. One
   refuses the module, another the instance. The page's look for a newer build (tools/build.mjs) waits for SALT_CLOUD, which the Desk's own part would
   have set and is not run, so it is set here: a mended Desk then comes by itself, where the worker's cache would show this one once more */
try{desk.engine();}catch(e){const p=document.createElement("p");p.className="amb-empty";p.textContent=${JSON.stringify(REFUSED)};document.body.replaceChildren(p);window.SALT_CLOUD=true;throw e;}
return desk;
})();
` + made[FACES[0][0]];
  return made;
}

/** What opens and shuts a block in the master, whichever engine it carries. */
export const OPENS = (n) => `/* ==== ENGINE ${n}: `, SHUTS = (n) => `/* ==== END ENGINE ${n} ==== */`;
/** Each compiled block whole, as tools/engine.mjs writes and checks it. */
export const compiledBlocks = (had) => Object.fromEntries(Object.entries(pageBlocks(had)).map(([mod, text]) => [mod, OPENS(mod) + "compiled, written by tools/engine-page.mjs from engine-rs. Edit engine/, never this block. ==== */\n" + text + "\n" + SHUTS(mod)]));
/** A master on either engine, made one on the compiled. */
export function compiledPage(master) {
  for (const [mod, text] of Object.entries(compiledBlocks(master))) {
    const from = master.indexOf(OPENS(mod)), to = master.indexOf(SHUTS(mod));
    if (from < 0 || to < from) throw new Error(`the master carries no ${mod} block`);
    master = master.slice(0, from) + text + master.slice(to + SHUTS(mod).length);
  }
  return master;
}
