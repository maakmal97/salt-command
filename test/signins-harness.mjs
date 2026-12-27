/* test/signins-harness.mjs: THE OBJECTS THAT DECIDE WHAT IS SPENT AND COUNT THE WRONG TRIES (stmt/signins.js), IN NODE, for the suite.
 *
 * A SIGNINS namespace: each name its own object over its own in-memory database, as the platform gives one name one object. A request waits its
 * turn at the door of its object only while a storage call is under way, which here is never, so what the object does between two waits is all that
 * makes it safe, as on the platform. `restart()` evicts every object: new ones over the same storage. */
import { objectState } from "./orderbook-harness.mjs";
import { SignIns } from "../stmt/signins.js";

const ofStore = new WeakMap();
/** A namespace of its own; given a store, `kv`, the one that goes with it, whichever env carries the two */
export function signIns(kv, fresh = false) {
  if (kv && !fresh) { if (!ofStore.has(kv)) ofStore.set(kv, signIns(kv, true)); return ofStore.get(kv); }
  const kvOf = kv;
  const made = new Map(), asked = [];
  const at = (name) => { if (!made.has(name)) { const state = objectState(); made.set(name, { state, object: new SignIns(state) }); } return made.get(name); };
  return {
    made, asked,
    idFromName: (name) => ({ name }),
    get: (id) => ({ fetch: (url, init) => { asked.push([id.name, new URL(url).pathname.slice(1)]); return at(id.name).object.fetch(new Request(url, init)); } }),
    restart() { for (const m of made.values()) m.object = new SignIns(m.state); },
    /** every row of a table across the objects, for a test to read */
    rows: (table) => [...made.values()].flatMap((m) => m.state.db.prepare("SELECT * FROM " + table).all()),
    /** the wrong tries counted against a key now: on this road, KV's own count */
    tries(id) { const box = kvOf && (kvOf.m || kvOf.values || kvOf.now); return parseInt((box && box.get(id)) || "0", 10) || 0; },
    /** a count put there by hand, on whichever object the key's address names */
    async set(who, id, n) { const { beginTry } = await import("../stmt/once.js"); for (let i = 0; i < n; i++) { const t = await beginTry({ SIGNINS: this }, who, [[id, 1e6]]); await t.settle({ miss: [id] }); } }
  };
}
