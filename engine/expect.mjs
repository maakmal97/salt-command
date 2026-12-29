/* engine/expect.mjs: a Correction that takes back names the row it was measured on, and is refused where that row has moved. Written in
 * engine-rs/src/port/expect.rs, asked here (engine/wasm.mjs). */
import { faces } from "./wasm.mjs";
export const { expectFault, recvOf } = faces("expect");
