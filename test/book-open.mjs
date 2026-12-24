/* test/book-open.mjs: tools/book-open.mjs, the chain's one-off road to open a book on the live Book (flour). It takes a book's
   registry from git's book before the day's export, puts it back on the export and nothing else, and says `held` where the export already
   opens it, so a second dispatch imports nothing. */
import { readFileSync } from "node:fs";
import { LIVE_BOOK } from "./frozen.mjs";

export async function run({ ok }) {
  const T = await import("../tools/book-open.mjs");
  const J = JSON.stringify;
  const git = JSON.parse(readFileSync(LIVE_BOOK, "utf8"));
  const reg = T.take(git, "flour");
  ok(reg.id === "flour" && reg.at === git.PROD_ORDER.indexOf("flour") && J(Object.keys(reg.maps).sort()) === J(T.OPEN_MAPS.filter((k) => git[k] && Object.hasOwn(git[k], "flour")).sort())
    && reg.maps.PRODUCTS.name === "Flour" && reg.maps.QUOTES.supplier === "SA5-BTR",
    "take reads flour's registry as git's book holds it, every map and its place in PROD_ORDER: " + J({ at: reg.at, maps: Object.keys(reg.maps) }));
  /* the export as the Book holds it today: git's book without flour */
  const exported = JSON.parse(J(git));
  for (const k of T.OPEN_MAPS) if (exported[k]) delete exported[k].flour;
  exported.PROD_ORDER = exported.PROD_ORDER.filter((p) => p !== "flour");
  const r = T.put(exported, reg);
  /* the day's export writes a map's keys in its own order (flour no longer last), and the Book keeps no key order, so "exactly"
     is every key's value as a set (T.differs) and PROD_ORDER as a list, never the JSON text, which failed on base once the export moved */
  ok(!r.held && T.differs(r.book, git).length === 0 && J(r.book.PROD_ORDER) === J(git.PROD_ORDER) && J(Object.keys(r.book).sort()) === J(Object.keys(git).sort()),
    "put on the export gives back git's book exactly, flour where it stood and nothing else moved: " + J(T.differs(r.book, git)));
  const sales = exported.sales.length;
  exported.sales.push({ rid: "s99999", customer: "CZ0-XX", total: 1 });
  const r2 = T.put(exported, reg);
  ok(r2.book.sales.length === sales + 1 && r2.book.sales === exported.sales && r2.book.PRODUCTS.flour && r2.book.PRODUCTS.salt === exported.PRODUCTS.salt,
    "a row the Book booked since git's copy stays as the export carries it: put adds the registry alone");
  const gasReg = T.take(git, "gas"), noGas = { ...git, PRODUCTS: { ...git.PRODUCTS }, PROD_ORDER: git.PROD_ORDER.filter((p) => p !== "gas") };
  delete noGas.PRODUCTS.gas;
  ok(J(T.put(noGas, gasReg).book.PROD_ORDER) === J(git.PROD_ORDER), "a book is put back where it stood in PROD_ORDER, not at the end: " + J(T.put(noGas, gasReg).book.PROD_ORDER));
  ok(T.put(git, reg).held === true && T.put(git, reg).book === git, "an export that already opens flour is held: nothing to write, nothing to import");
  /* a book the export already opens under another name takes git's words, and nothing else of it or of the book moves */
  const held = { ...git, PRODUCTS: { ...git.PRODUCTS, happy: { ...git.PRODUCTS.happy, name: "Happy", note: "An older note.", retired: true } } }, hreg = T.take(git, "happy"), r3 = T.put(held, hreg);
  ok(!r3.held && J(r3.said) === '["name","note"]' && r3.book.PRODUCTS.happy.name === "Smiley" && r3.book.PRODUCTS.happy.note === git.PRODUCTS.happy.note && r3.book.PRODUCTS.happy.retired === true
    && J(T.differs(r3.book, held)) === '["PRODUCTS"]' && r3.book.PRODUCTS.salt === git.PRODUCTS.salt && held.PRODUCTS.happy.name === "Happy",
    "an export that opens the book under another name or note takes git's words for it and keeps everything else as the Book has it: " + J([r3.said, r3.book.PRODUCTS.happy]));
  const refused = (f) => { try { f(); return false; } catch (e) { return true; } };
  ok(refused(() => T.take(git, "salt")) && refused(() => T.take(git, "nobook")) && refused(() => T.take(git, "Flour")) && refused(() => T.take(git, "fl our; rm"))
    && refused(() => T.put(exported, { id: "x", maps: {} }))
    && refused(() => T.take({ PRODUCTS: { "a b": {} }, PROD_ORDER: ["salt", "a b"] }, "a b")),
    "salt, a book git does not open, and an id that is not a plain lower-case word are refused, and so is a registry with no product");
  /* flour itself, his word: a sack lettered K, his board, SA5-BTR's two lots, the fewest units read at 6.25, and oil's at 5 */
  const P = await import("../stmt/page.js"), O = await import("../src/orders.js"), R = await import("../engine/rules.mjs"), D = R.default || R;
  const f = P.psymSvg("flour", 28);
  ok(P.PSHAPE.flour === "Sack" && !!P.PSYM.flour && !/<text/.test(f) && O.PRODUCT_WORDS.includes("flour"),
    "flour is a sack, nothing written in it, and the Counter's words name it");
  const tr = D.TIER_RULE.flour;
  ok(J(tr.fixed) === J({ "1": 200, "2.5": 400, "5": 750 }) && J(tr.rungs) === J([1, 2.5, 5]) && J(tr.grid.only) === J([1, 2.5, 5]) && tr.grid.min === 1 && tr.grid.max === 5
    && J(D.PRICE_ENGINE.sizesBy.flour) === J([1, 2.5, 5]),
    "flour's board is his: 200 for 1 unit, 400 for 2.5 and 750 for 5, ordered at those three sizes: " + J({ fixed: tr.fixed, grid: tr.grid }));
  ok(J(git.QUOTES.flour.tiers.map((t) => [t.qty, t.total])) === J([[6.25, 450], [12.5, 825]]) && git.QUOTES.flour.supplier === "SA5-BTR" && git.COST_RULE.flour.kind === "latestCogs",
    "SA5-BTR quotes flour at 6.25 unit for 450 and 12.5 for 825, and the book prices off its latest lot");
  const SO = await import("../stmt/orders.js");
  ok(SO.onStep(1, tr.grid) && SO.onStep(2.5, tr.grid) && SO.onStep(5, tr.grid) && !SO.onStep(2, tr.grid) && !SO.onStep(1.5, tr.grid) && !SO.onStep(0.5, tr.grid),
    "a customer orders flour at 1, 2.5 or 5 units and no size between");
  const E = (await import("../engine/pricing.mjs")).default;
  const pol = { LADDER: { ...D.LADDER, ...(D.LADDER_BY.flour || {}) }, floorTo: D.RULES.floorTo, minPerUnit: 0, timePerOrder: 0, lotFloor: {}, tierRule: tr };
  const C = { eff: 66, effEx: 66, landed: 66 };
  const board = [1, 2.5, 5].map((q) => E.quoteAt(q, C, pol)), partner = [1, 2.5, 5].map((q) => E.quoteAt(q, C, pol, "partner"));
  ok(J(board) === J([200, 400, 750]) && J(partner) === J([150, 375, 750]),
    "the engine quotes flour's board as he set it on a cost of 66 a unit, and a partner 150 a unit: " + J({ board, partner }));
  /* the base check before the import (Fable's H1): a tap the export carries that the base does not is a difference, named by key */
  const base = JSON.parse(J(exported)); base.sales.pop();
  const shuffled = { ...exported, sales: exported.sales.slice().reverse() };
  ok(J(T.differs(base, exported)) === J(["sales"]) && T.differs(shuffled, exported).length === 0 && T.differs(exported, exported).length === 0,
    "the base check names a key the export carries more than the Book's base, and reads a list as a set");
  ok(D.COST_MIN.flour === 6.25 && D.COST_MIN.oil === 5, "the fewest units a cost is read over: flour 6.25, oil 5 (his word of 17 Dec 2026): " + J(D.COST_MIN));
}
