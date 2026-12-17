/* test/book-open.mjs: tools/book-open.mjs, the chain's one-off road to open a book on the live Book (17 Dec 2026, flour). It takes a book's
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
  ok(!r.held && J(r.book) === J(git), "put on the export gives back git's book exactly, flour where it stood and nothing else moved");
  const sales = exported.sales.length;
  exported.sales.push({ rid: "s99999", customer: "CZ0-XX", total: 1 });
  const r2 = T.put(exported, reg);
  ok(r2.book.sales.length === sales + 1 && r2.book.sales === exported.sales && r2.book.PRODUCTS.flour && r2.book.PRODUCTS.salt === exported.PRODUCTS.salt,
    "a row the Book booked since git's copy stays as the export carries it: put adds the registry alone");
  const gasReg = T.take(git, "gas"), noGas = { ...git, PRODUCTS: { ...git.PRODUCTS }, PROD_ORDER: git.PROD_ORDER.filter((p) => p !== "gas") };
  delete noGas.PRODUCTS.gas;
  ok(J(T.put(noGas, gasReg).book.PROD_ORDER) === J(git.PROD_ORDER), "a book is put back where it stood in PROD_ORDER, not at the end: " + J(T.put(noGas, gasReg).book.PROD_ORDER));
  ok(T.put(git, reg).held === true && T.put(git, reg).book === git, "an export that already opens flour is held: nothing to write, nothing to import");
  const refused = (f) => { try { f(); return false; } catch (e) { return true; } };
  ok(refused(() => T.take(git, "salt")) && refused(() => T.take(git, "nobook")) && refused(() => T.take(git, "Flour")) && refused(() => T.take(git, "fl our; rm"))
    && refused(() => T.put(exported, { id: "x", maps: {} }))
    && refused(() => T.take({ PRODUCTS: { "a b": {} }, PROD_ORDER: ["salt", "a b"] }, "a b")),
    "salt, a book git does not open, and an id that is not a plain lower-case word are refused, and so is a registry with no product");
  /* flour itself, his word of 17 Dec 2026: a sack lettered K, his board, SA5-BTR's two lots, the fewest units read at 6.25, and oil's at 5 */
  const P = await import("../stmt/page.js"), O = await import("../src/orders.js"), R = await import("../engine/rules.mjs"), D = R.default || R;
  const f = P.psymSvg("flour", 28);
  ok(P.PLET.flour === "K" && P.PSHAPE.flour === "Sack" && !!P.PSYM.flour && />K<\/text>/.test(f) && O.PRODUCT_WORDS.includes("flour"),
    "flour is a sack lettered K, and the Counter's words name it");
  const tr = D.TIER_RULE.flour;
  ok(J(tr.fixed) === J({ "1": 200, "2.5": 400, "5": 750 }) && J(tr.rungs) === J([1, 2.5, 5]) && J(tr.grid.only) === J([1, 2.5, 5]) && tr.grid.min === 1 && tr.grid.max === 5
    && J(D.PRICE_ENGINE.sizesBy.flour) === J([1, 2.5, 5]),
    "flour's board is his: RM200 for 1 unit, RM400 for 2.5 and RM750 for 5, ordered at those three sizes: " + J({ fixed: tr.fixed, grid: tr.grid }));
  ok(J(git.QUOTES.flour.tiers.map((t) => [t.qty, t.total])) === J([[6.25, 450], [12.5, 825]]) && git.QUOTES.flour.supplier === "SA5-BTR" && git.COST_RULE.flour.kind === "latestCogs",
    "SA5-BTR quotes flour at 6.25 unit for RM450 and 12.5 for RM825, and the book prices off its latest lot");
  ok(D.COST_MIN.flour === 6.25 && D.COST_MIN.oil === 5, "the fewest units a cost is read over: flour 6.25, oil 5 (his word of 17 Dec 2026): " + J(D.COST_MIN));
}
