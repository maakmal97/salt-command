/* engine/pinned.mjs: the codes the Desk's own logic quotes, which no rename booked by a tap may take. Written in
 * engine-rs/src/port/pinned.rs, asked here (engine/wasm.mjs). */
import { faces } from "./wasm.mjs";
export const { PINNED_CODES, isPinned } = faces("pinned");
