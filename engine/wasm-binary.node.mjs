/* engine/wasm-binary.node.mjs: the compiled engine for Node, read from the committed file on first use, and the engine Node runs where nothing says
   otherwise (engine/wasm.mjs). */
import { readFileSync } from "node:fs";
let mod = null;
/** The switch as a wrangler.jsonc sets it, with the engine that answers there: at `both` that is the JavaScript, and the comparison is the Worker's alone. */
export const answering = (config) => ((/^\s*"SALT_ENGINE":\s*"([^"]*)"/m.exec(config) || [])[1] || "js").replace(/\bboth\b/g, "js");
export const own = answering(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8"));
export const binary = () => (mod ||= new WebAssembly.Module(readFileSync(new URL("../engine-rs/pkg/salt_engine.wasm", import.meta.url))));
