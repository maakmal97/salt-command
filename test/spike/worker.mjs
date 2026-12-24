/* R0 of the Rust plan: the smallest Worker that imports engine/pinned.mjs as the Desk's src/book.js does, with the switch at both,
   strict. Run by test/spike/r0.mjs under wrangler dev; never deployed. */
globalThis.SALT_ENGINE = "both";
globalThis.SALT_ENGINE_STRICT = "1";
const t0 = Date.now();
import { isPinned } from "../../engine/pinned.mjs";
import { engine, differences } from "../../engine/wasm.mjs";
export default {
  async fetch() {
    const a = performance.now();
    engine();
    const made = performance.now() - a;
    const cases = ["CJ4-OKR", "CJ4-OKR-R", "CJ4-OKRX", "x", null, "SA5-BTR-2-ABC"];
    const got = cases.map((c) => isPinned(c));
    return Response.json({ got, made, differences: differences(), since: Date.now() - t0 });
  },
};
