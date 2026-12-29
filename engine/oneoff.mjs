/* engine/oneoff.mjs: a price he types outside the band is asked about once, then stands as a marked one-off. Written in
 * engine-rs/src/port/oneoff.rs, asked here (engine/wasm.mjs). Nothing under stmt/ imports it. */
import { faces } from "./wasm.mjs";
export const { ONE_OFF_BAD, ONE_OFF_CLEARED, bandRefusal, heldWords, markOf, markOk, oneOffFlag, outsideBand, reasonOf } = faces("oneoff");
