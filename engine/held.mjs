/* engine/held.mjs: what a figure is held to (the Floor, the band, the least a card may be) and the book as a pending row will leave it.
 * Written in engine-rs/src/port/held.rs, asked here (engine/wasm.mjs). */
import { faces } from "./wasm.mjs";
export const { bandFor, floorFor, heldFor, klToday, leastFor, partnerResale, quotedFloor, withPending } = faces("held");
