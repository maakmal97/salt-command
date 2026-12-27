/* engine/wasm-binary.worker.mjs: the compiled engine for the Workers, imported statically, as Cloudflare requires (engine/wasm.mjs). */
import mod from "../engine-rs/pkg/salt_engine.wasm";
export const binary = () => mod;
/* a Worker is told by its env (engineFrom), and until then, while its modules are read in, the JavaScript answers */
export const own = "js";
