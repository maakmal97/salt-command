/* tools/engine-page.mjs: THE COMPILED ENGINE AS THE DESK'S PAGE CARRIES IT (docs/plan-engine-rust.html, D6).
 *
 * The page is one file that opens with no signal, so the engine goes in it whole, in the block tools/engine.mjs writes ahead of the three faces that
 * ask it: engine/twins.mjs and engine/wasm.mjs as they stand, and the page's own build of the crate (engine-rs/pkg/salt_page.wasm: its three modules
 * alone, built for speed), deflated and written in letters. public/_headers lets the page compile WebAssembly ('wasm-unsafe-eval', which allows no
 * eval); tools/engine.mjs --check refuses a policy that would not.
 *
 * The compressor is not the same on every machine, so nothing compares what it writes: the block's text is unpacked and the bytes are compared. */
import { readFileSync } from "node:fs";
import { deflateRawSync } from "node:zlib";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { LETTERS, unpack } from "../engine/twins.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BINARY = resolve(REPO, "engine-rs", "pkg", "salt_page.wasm");
const REFUSED = "The Desk cannot open here: this browser does not run its engine, WebAssembly. Update the browser, or turn Lockdown Mode off.";

export const pack = (bytes) => {
  const z = deflateRawSync(bytes, { level: 9, memLevel: 9 });
  let s = "";
  for (let i = 0; i < z.length; i += 3) { const v = z[i] << 16 | (z[i + 1] || 0) << 8 | (z[i + 2] || 0); s += LETTERS[v >> 18] + LETTERS[v >> 12 & 63] + LETTERS[v >> 6 & 63] + LETTERS[v & 63]; }
  if (!Buffer.from(unpack(s, bytes.length)).equals(bytes)) throw new Error("the page would not get its engine back as it was built");
  return s;
};
/* the binary as a page already carries it, where it is this one: no two compressors write it alike, and one page is not another for that */
const standing = (text, bytes) => {
  const m = /^const BINARY="([^"]*)";$/m.exec(text);
  if (!m) return null;
  try { return Buffer.from(unpack(m[1], bytes.length)).equals(bytes) ? m[1] : null; } catch { return null; }
};
/* a module's text for a classic script: its imports are names that stand there already, and nothing is handed out of it */
const classic = (name) => readFileSync(resolve(REPO, "engine", name), "utf8").replace(/\r\n/g, "\n").replace(/^import .*\n/gm, "").replace(/^export /gm, "").replace(/\n+$/, "");

/** The block's text: ENGINE, with what engine/wasm.mjs hands the faces and the instance itself. `had` is a master that may carry it already. */
export function pageLoader(had = "") {
  const bytes = readFileSync(BINARY);
  return `/* what the engine asks of the page (engine/twins.mjs): the script below names them once the book stands */
window.ENGINE_PAGE={state:()=>0,memo:()=>null,book:()=>[]};
const ENGINE=(function(){
${classic("twins.mjs")}
const BINARY="${standing(had, bytes) || pack(bytes)}";
let module=null;
const binary=()=>module||(module=new WebAssembly.Module(unpack(BINARY,${bytes.length})));
${classic("wasm.mjs")}
/* opened here and now: a browser that runs no WebAssembly (Lockdown Mode turns it off) is told so, in place of a page with nothing on it. One
   refuses the module, another the instance. The page's look for a newer build (tools/build.mjs) waits for SALT_CLOUD, which the Desk's own part would
   have set and is not run, so it is set here: a mended Desk then comes by itself, where the worker's cache would show this one once more */
try{engine();}catch(e){const p=document.createElement("p");p.className="amb-empty";p.textContent=${JSON.stringify(REFUSED)};document.body.replaceChildren(p);window.SALT_CLOUD=true;throw e;}
return {faces,now,setNow,engine};
})();`;
}
