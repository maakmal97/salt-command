/* engine/pricing.mjs: THE PRICING ENGINE: the cost stack, the Floor, the ladder, the tiers and the boards. Written in
 * engine-rs/src/port/pricing.rs, asked here and on the Desk's page by the same names (engine/wasm.mjs), so nothing outside it prices anything. */
import * as ENGINE from "./wasm.mjs";
const PRICING_ENGINE = { ...ENGINE.faces("pricing") };
export default PRICING_ENGINE;
