/* test/door-register.mjs: THE SECOND RUN'S ONE SWITCH (One Object M3). Loaded with node --import (tools/door-run.mjs, through NODE_OPTIONS), it points
 * test/orderbook-harness.mjs's import of ../stmt/orderbook.js at test/door-book.mjs, the Desk's Book behind its door, and changes nothing else:
 * the harness is not edited, and every other module that imports the Counter's order book still gets it. */
import { registerHooks } from "node:module";

const HARNESS = new URL("./orderbook-harness.mjs", import.meta.url).href;
const ORIGINAL = new URL("../stmt/orderbook.js", import.meta.url).href;
export const DOOR_BOOK = new URL("./door-book.mjs", import.meta.url).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    const r = nextResolve(specifier, context);
    return context.parentURL === HARNESS && r.url === ORIGINAL ? { ...r, url: DOOR_BOOK, shortCircuit: true } : r;
  }
});
