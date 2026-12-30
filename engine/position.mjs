/* engine/position.mjs: THE POSITION ENGINE: what a row of the book has paid, moved and owes, the ledger's walk, cover, the commitments and the
 * credits. Written in engine-rs/src/port/position.rs, asked here and on the Desk's page by the same names (engine/wasm.mjs). How a place's name is
 * read and what the names' vault keeps stay JavaScript's, for Salt Admin's page carries them (engine/names.mjs), and are handed on with the clock. */
import * as ENGINE from "./wasm.mjs";
import NAMES_ENGINE from "./names.mjs";
/* a pattern crosses as its source */
const POSITION_ENGINE = Object.assign(ENGINE.faces("position", { TRIP_RE: { back: (source) => new RegExp(source) } }), NAMES_ENGINE, { now: ENGINE.now, setNow: ENGINE.setNow });
export default POSITION_ENGINE;
