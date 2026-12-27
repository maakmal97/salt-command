/* engine/wasm-binary.node.mjs: the compiled engine for Node, read from the committed file on first use (engine/wasm.mjs). */
import { readFileSync } from "node:fs";
let mod = null;
export const binary = () => (mod ||= new WebAssembly.Module(readFileSync(new URL("../engine-rs/pkg/salt_engine.wasm", import.meta.url))));
