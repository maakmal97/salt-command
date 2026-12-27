/* test/retire-rekey.mjs: ledgerKeyOf IS THE READER OF AN ORDER'S LEDGER KEY (docs/plan-ledger-simplify.html item 1).
 * Nothing rewrites an old-shape order to give it its product tail; the roads read an order's key through ledgerKeyOf.
 *   R2  ledgerKeyOf gives an old shape its tail on another book and changes nothing else
 * The assertion is red under its own mutation (test/retire-rekey.mutations.json). Codes invented. */
import { ledgerKeyOf } from "../engine/stages.mjs";

export async function run({ ok }) {
  const OLDK = "CV9-KZ|2026-09-20|120";
  ok(ledgerKeyOf({ ledgerKey: OLDK, product: "oil" }) === OLDK + "|oil" && ledgerKeyOf({ ledgerKey: OLDK, product: "salt" }) === OLDK
      && ledgerKeyOf({ ledgerKey: OLDK + "|oil", product: "oil" }) === OLDK + "|oil" && ledgerKeyOf({}) === null,
    "R2 ledgerKeyOf gives an old shape on another book its tail and leaves salt's key and a tailed key as they are");
}
