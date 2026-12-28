/* engine/snapshot.mjs: the costs, margins and boards a price list is struck on, of a book and its rules handed over whole. Written in
 * engine-rs/src/port/snapshot.rs, asked here and on the Desk's page by the same names (engine/wasm.mjs). */
import * as ENGINE from "./wasm.mjs";
const SNAPSHOT_ENGINE = { ...ENGINE.faces("snapshot") };
export default SNAPSHOT_ENGINE;
