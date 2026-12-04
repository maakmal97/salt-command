/* test/retire-rekey.mjs: ledgerKeyOf IS THE READER OF AN ORDER'S LEDGER KEY (21 Nov 2026, docs/plan-ledger-simplify.html item 1).
 * The per-minute rekeyOrders that gave an old-shape order its product tail is gone; the roads read an order's key through ledgerKeyOf.
 *   R2  ledgerKeyOf gives an old shape its tail on another book and changes nothing else
 * 04 Dec 2026 (his answer, with Fable's agreement): R1, that the minute no longer lists every order or writes `orders:keyed`, guarded code
 * that is gone from src, stmt, engine, tools, the master and the workflows, with nothing left to read the mark, and is cut.
 * The assertion is red under its own mutation (test/retire-rekey.mutations.json). Codes invented. */
import { ledgerKeyOf } from "../engine/stages.mjs";

export async function run({ ok }) {
  const OLDK = "CV9-KZ|2026-09-20|120";
  ok(ledgerKeyOf({ ledgerKey: OLDK, product: "oil" }) === OLDK + "|oil" && ledgerKeyOf({ ledgerKey: OLDK, product: "salt" }) === OLDK
      && ledgerKeyOf({ ledgerKey: OLDK + "|oil", product: "oil" }) === OLDK + "|oil" && ledgerKeyOf({}) === null,
    "R2 ledgerKeyOf gives an old shape on another book its tail and leaves salt's key and a tailed key as they are");
}
