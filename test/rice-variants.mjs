/* test/rice-variants.mjs: A BOOK MAY HAVE VARIANTS (18 Dec 2026, his word: rice is Black 200, the book as it was, and Jelly 100, a second book,
 * ricejelly, with its own cost, price, stock and ledger). On the Desk each is a book named in full (Rice Black 200, Rice Jelly 100) in its
 * family's hue; on the Counter and Salt Admin a variant is drawn as its family's mark, letter and hue, its name beside the mark wherever a
 * line is drawn, so the two are never two identical marks; the chain's open_book road carries the family's names with the new book.
 *   1  the registry: both books in rice's family, named and ordered together, one hue
 *   2  the Counter's PFAM and PVAR are the registry's, both ways
 *   3  one mark, letter and hue for the family, and a variant never moves a later book's hue (gas stays kind 5, flour kind 6)
 *   4  a card's caption and a statement's index name the variant; the family's word never reaches the Counter
 *   5  Jelly 100's board, sizes, buying lot and quote are his
 *   6  the Counter drawn: Prices heads, order rows and Home name each variant beside the one mark
 *   7  Salt Admin: a variant's chip is its full name in the family's hue, and the Desk's sentences say the variant's own name
 *   8  the Desk: prodKind counts families, so ricejelly wears rice's hue and gas and flour keep theirs
 *   9  tools/product.mjs and tools/book-open.mjs: a variant is opened after its family, its family's names travel with it
 * Each was proved red by its own mutation (test/rice-variants.mutations.json). Every code and name is invented. */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { webcrypto } from "node:crypto";
import { LIVE_BOOK, FROZEN_MASTER } from "./frozen.mjs";
import { richOwnerPage } from "./maker-act.mjs";

export async function run({ ok, pageWork }) {
  const J = JSON.stringify;
  const canon = (o) => J(Object.keys(o).sort().map((k) => [k, o[k]]));
  const book = JSON.parse(readFileSync(LIVE_BOOK, "utf8"));
  const P = await import("../stmt/page.js");
  const O = await import("../src/orders.js");
  const R = await import("../engine/rules.mjs"), D = R.default || R;

  /* ---- 1 the registry ---- */
  const rice = book.PRODUCTS.rice, jel = book.PRODUCTS.ricejelly;
  ok(!!rice && !!jel && rice.family === "rice" && rice.variant === "Black 200" && rice.name === "Rice Black 200"
    && jel.family === "rice" && jel.variant === "Jelly 100" && jel.name === "Rice Jelly 100" && jel.accent === rice.accent && !jel.retired && jel.reward === false
    && book.PROD_ORDER.indexOf("ricejelly") === book.PROD_ORDER.indexOf("rice") + 1 && J(book.PROD_OPENING.ricejelly) === J({ qty: 0, costPerKg: null, stated: null }),
    "rice is Black 200 and ricejelly Jelly 100, one family named in full on the Desk, in rice's hue, side by side in PROD_ORDER, Jelly 100 opening with nothing on hand: "
    + J({ rice: rice && rice.name, jelly: jel && jel.name, order: book.PROD_ORDER }));

  /* ---- 2 the Counter's tables are the registry's ---- */
  const fam = {}, vars = {};
  for (const [id, p] of Object.entries(book.PRODUCTS)) {
    if (!p || p.retired) continue;
    if (p.family && p.family !== id) fam[id] = p.family;
    if (p.variant) vars[id] = p.variant;
  }
  ok(canon(P.PFAM) === canon(fam) && canon(P.PVAR) === canon(vars) && Object.values(P.PFAM).every((f) => Object.hasOwn(P.PSYM, f)) && Object.keys(P.PFAM).every((k) => !Object.hasOwn(P.PSYM, k)),
    "PFAM and PVAR are the registry's families and variants, both ways, and a variant has no mark of its own, only its family's: " + J({ PFAM: P.PFAM, PVAR: P.PVAR, fam, vars }));

  /* ---- 3 one mark, one letter, one hue; nothing after it moves ---- */
  const kind = (h) => (h.match(/amb-kind-(\d)/) || [])[1];
  ok(P.psymSvg("ricejelly", 28) === P.psymSvg("rice", 28) && />V<\/text>/.test(P.psymSvg("ricejelly", 28)) && P.markThumbHtml("ricejelly", "md") === P.markThumbHtml("rice", "md")
    && kind(P.markThumbHtml("ricejelly", "md")) === "4" && kind(P.markThumbHtml("gas", "md")) === "5" && kind(P.markThumbHtml("flour", "md")) === "6"
    && kind(P.AMB.kindChip("ricejelly", "x")) === "4" && kind(P.AMB.kindChip("gas", "x")) === "5" && kind(P.AMB.kindChip("flour", "x")) === "6",
    "Jelly 100 is rice's capsule lettered V in rice's hue (kind 4), and gas and flour keep kinds 5 and 6: " + J([kind(P.markThumbHtml("ricejelly", "md")), kind(P.AMB.kindChip("ricejelly", "x"))]));

  /* ---- 4 a card's caption names the variant; the family's word stays the mark ---- */
  const t = P.mtileSvg("ricejelly", "4 units"), s = P.mtileSvg("salt", "1 unit"), b = P.mtileSvg("rice", "5 units");
  ok(/<span class="mq" aria-hidden="true">Jelly 100, 4 units<\/span>/.test(t) && /<span class="sr">Capsule Jelly 100, 4 units<\/span>/.test(t)
    && /<span class="mq" aria-hidden="true">Black 200, 5 units<\/span>/.test(b) && /<span class="mq" aria-hidden="true">1 unit<\/span>/.test(s)
    && !O.wordsIn(t + b, O.PRODUCT_WORDS).length && P.pvarOf("RiceJelly") === "Jelly 100" && P.pvarOf("salt") === "",
    "a card says Jelly 100, 4 units and Black 200, 5 units under the one capsule, a book with no variant only its size, and no product word: " + J([t.replace(/<svg[\s\S]*<\/svg>/, "")]));

  /* ---- 5 his figures ---- */
  const tr = D.TIER_RULE.ricejelly, SO = await import("../stmt/orders.js");
  ok(!!tr && J(tr.fixed) === J({ "1": 20, "4": 75, "7": 100 }) && J(tr.rungs) === J([1, 4, 7]) && J(D.PRICE_ENGINE.sizesBy.ricejelly) === J([1, 4, 7])
    && J(tr.partner.rates) === J([[1, 14]]) && D.COST_MIN.ricejelly === 7 && J(D.LADDER_BY.ricejelly) === J(D.LADDER_BY.rice)
    && J(book.QUOTES.ricejelly.tiers.map((x) => [x.qty, x.total])) === J([[7, 70]]) && book.QUOTES.ricejelly.supplier === book.QUOTES.rice.supplier && book.COST_RULE.ricejelly.kind === "latestCogs",
    "Jelly 100 is RM20 for 1 unit, RM75 for 4 and RM100 for 7, a partner RM14 a unit, bought 7 at a time at RM70 from rice's own supplier: " + J({ fixed: tr && tr.fixed, quote: book.QUOTES.ricejelly }));
  const E = (await import("../engine/pricing.mjs")).default;
  const pol = { LADDER: { ...D.LADDER, ...(D.LADDER_BY.ricejelly || {}) }, floorTo: D.RULES.floorTo, minPerUnit: 0, timePerOrder: 0, lotFloor: {}, tierRule: tr };
  const C = { eff: 10, effEx: 10, landed: 10 }, sizes = tr.grid.only || [], ask = sizes.map((q) => E.quoteAt(q, C, pol));
  ok(J(ask) === J([20, 75, 100, 198, 296, 394, 492, 590, 688, 786, 884, 982]) && ask.every((x, i) => i === 0 || x > ask[i - 1]) && SO.onStep(7, tr.grid) && SO.onStep(14, tr.grid) && !SO.onStep(6, tr.grid) && !SO.onStep(2, tr.grid)
    && sizes[0] === 1 && sizes[1] === 4 && sizes.slice(2).every((q, i) => q === 7 * (i + 1)),
    "a customer orders Jelly 100 at 1, 4, 7 and then in sevens, RM198 for 14 to RM982 for 70 (a rate that never rises, down to the ringgit), and every size they can order costs more than the one before it: " + J(sizes.map((q, i) => q + ":" + ask[i])));

  /* ---- 6 the Counter, drawn ---- */
  const { JSDOM } = await import("jsdom");
  const Cr = await import("../tools/stmt-crypto.mjs");
  const tx = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
  /* what a reader sees: the words, no drawing's letter and no script */
  const bare = (e) => { const c = e.cloneNode(true); c.querySelectorAll("script, style, template").forEach((n) => n.remove()); return c; };
  const seen = (e) => { if (!e) return ""; const c = bare(e); c.querySelectorAll("svg").forEach((n) => n.remove()); return tx(c); };
  const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return !!f(); };
  const iso = (m) => new Date(Date.now() - m * 60e3).toISOString();
  const answer = (status, j) => ({ ok: status < 300, status, json: async () => j });
  const ord = (id, x) => Object.assign({ id, product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, paid: 0, moved: 0, mode: "collect", status: "placed",
    at: iso(300), history: [{ at: iso(300), status: "placed", by: "customer" }], msgs: [] }, x);
  const orders = [ord("20261218090001-rv01", { product: "ricejelly", qty: 4, unit: 18.75, total: 75 }), ord("20261218090002-rv02", { product: "rice", qty: 5, unit: 7, total: 35, at: iso(400) }),
    ord("20261218090003-rv03", { at: iso(500) })];
  const u = "rvar-test", pass = "fixture-pass-rv", ck = await Cr.contentKey("test-secret", u);
  const prices = { at: new Date().toISOString(), week: { monday: "2026-12-14", label: "14 to 20 Dec 2026" }, soon: [], products: [["salt", 100], ["rice", 8], ["ricejelly", 20]].map(([p, r]) =>
    ({ product: p, unit: "unit", basis: "yours", rate: r, orders: 1, sizes: [{ q: 1, price: r }] })) };
  const opened = { ok: true, assoc: false, wrap: await Cr.wrapKey(pass, ck), session: "sess-rv-abcdefghij",
    env: await Cr.encryptWith(ck, J({ statements: [] })), prices: await Cr.encryptWith(ck, J(prices)) };
  const dom = new JSDOM(P.landingPage(u, "nrv1", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
    try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
    win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
    win.fetch = async (path, init) => {
      const p = String(path), m = (init && init.method) || "GET";
      if (p === "/open" || p === "/account") return answer(200, opened);
      if (p === "/orders" && m === "GET") return answer(200, { ok: true, orders: JSON.parse(J(orders)), claims: [] });
      return answer(404, { ok: false });
    };
  } });
  try {
    const w = dom.window, d = w.document;
    d.getElementById("un").value = u; d.getElementById("pw").value = pass;
    d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
    await until(() => d.querySelectorAll("#pPrices .pmark").length >= 3);
    const heads = [...d.querySelectorAll("#pPrices .pmark")];
    const hd = heads.map((h) => ({ said: h.getAttribute("aria-label"), drawn: seen(h), kind: kind(h.querySelector(".amb-thumb").className), v: tx(h.querySelector(".amb-thumb__letter")) }));
    ok(hd.length === 3 && hd[0].drawn === "" && hd[1].drawn === "Black 200" && hd[2].drawn === "Jelly 100" && hd[1].kind === "4" && hd[2].kind === "4"
      && hd[1].v === "V" && hd[2].v === "V" && hd[2].said === "Capsule Jelly 100" && hd[0].said === "Cube",
      "on Prices each rice is the one capsule lettered V in rice's hue with its name beside it, Black 200 and Jelly 100, and salt is its mark alone: " + J(hd));
    d.querySelector('button[data-t="order"]').click();
    await until(() => d.querySelectorAll("#pOrder [data-row]").length === 3);
    const rows = Object.fromEntries([...d.querySelectorAll("#pOrder [data-row]")].map((r) => [r.getAttribute("data-row").slice(-4), tx(r.querySelector(".amb-row__title"))]));
    ok(rows.rv01 === "Jelly 100, 4 units" && rows.rv02 === "Black 200, 5 units" && rows.rv03 === "1 unit",
      "an order of each rice says its name with its size, Jelly 100, 4 units and Black 200, 5 units, and a salt order its size alone: " + J(rows));
    /* the row's name, which a reader hears in place of its words, tells the two apart too (the review of 18 Dec 2026), and so does the order's own screen */
    const said = Object.fromEntries([...d.querySelectorAll("#pOrder [data-row]")].map((r) => [r.getAttribute("data-row").slice(-4), r.getAttribute("aria-label") || ""]));
    d.querySelector('#pOrder [data-row$="rv01"]').click();
    await until(() => d.querySelector("section.oscreen"));
    const scr = (d.querySelector("section.oscreen") || { getAttribute: () => "" }).getAttribute("aria-label") || "";
    ok(/, Jelly 100, 4 units,/.test(said.rv01) && /, Black 200, 5 units,/.test(said.rv02) && /, 1 unit,/.test(said.rv03) && /^Your order of Jelly 100, 4 units,/.test(scr),
      "and a reader hears Jelly 100, 4 units in the row's name and the order's screen: " + J({ said, scr }));
    d.querySelector('button[data-t="home"]').click();
    const all = seen(d.body).replace(/Salt Counter/g, "");   /* the app's one name, twelve characters */
    ok(!O.wordsIn(all, O.PRODUCT_WORDS).length && !/ricejelly/i.test(bare(d.body).innerHTML.replace(/data-[a-z-]+="[^"]*"/g, "")),
      "and the Counter draws no product word and never the variant's book id: " + J(O.wordsIn(all, O.PRODUCT_WORDS)));
  } finally { dom.window.close(); }

  /* ---- 7 Salt Admin ---- */
  const deskSpeaks = (j) => ({ ...j, drafts: j.drafts.map((x) => ({ ...x, flags: ["Rice Jelly 100 is below its reorder point; ricejelly has no lot.", "Rice Black 200 sold out. Rice has no cost."] })) });
  const pg = await richOwnerPage({ pageWork, probe: true, review: deskSpeaks });
  try {
    const word = pg.w.__owner("bookWord"), noBook = pg.w.__owner("noBook"), chip = pg.w.__owner("nBook('ricejelly')");
    ok(word("ricejelly") === "Rice Jelly 100" && word("rice") === "Rice Black 200" && word("salt") === "Salt" && word("flour") === "Flour"
      && tx(chip) === "Rice Jelly 100" && kind(chip.className) === "4" && kind(pg.w.__owner("nBook('flour')").className) === "6",
      "a book's chip on Salt Admin is its family's word and its variant, Rice Jelly 100 and Rice Black 200, in rice's hue, flour still kind 6: " + J([word("ricejelly"), word("rice"), chip.className]));
    const a1 = noBook("Rice Jelly 100 is below its reorder point; ricejelly has no lot."), a2 = noBook("Rice Black 200 sold out. Rice has no cost."), a3 = noBook("price, spared, ricer, rice jelly 1000");
    ok(a1 === "Jelly 100 is below its reorder point; Jelly 100 has no lot." && a2 === "Black 200 sold out. The book has no cost." && a3 === "price, spared, ricer, the book jelly 1000",
      "a Desk sentence names a variant by its own name, by full name or book id, and the family's word alone is still the book: " + J([a1, a2, a3]));
  } finally { pg.w.close(); }

  /* ---- 8 the Desk's hue ---- */
  const msrc = readFileSync(FROZEN_MASTER, "utf8");   /* the code under test, a mutation copy included; the books are the live ones */
  const grab = (name) => { const m = msrc.match(new RegExp("function " + name + "\\(pr\\)\\{[^\\n]*\\}")); return m ? m[0] : ""; };
  const desk = new Function("PRODUCTS", "PROD_ORDER", grab("prodFam") + "\n" + grab("prodKind") + "\nreturn prodKind;")(book.PRODUCTS, book.PROD_ORDER);
  ok(desk("ricejelly") === " amb-kind-4" && desk("rice") === " amb-kind-4" && desk("gas") === " amb-kind-5" && desk("flour") === " amb-kind-6" && desk("salt") === " amb-kind-1",
    "on the Desk both rices wear kind 4, gas and flour keep 5 and 6, the Counter's order: " + J(["salt", "rice", "ricejelly", "gas", "flour"].map(desk)));

  /* ---- 9 the tools ---- */
  const PR = await import("../tools/product.mjs"), T = await import("../tools/book-open.mjs");
  const quiet = (f) => { const l = console.log; console.log = () => {}; try { return f(); } finally { console.log = l; } };
  const copy = JSON.parse(J(book));
  for (const k of T.OPEN_MAPS) delete copy[k].ricejelly;
  copy.PROD_ORDER = copy.PROD_ORDER.filter((p) => p !== "ricejelly");
  copy.PRODUCTS.candy = { ...copy.PRODUCTS.candy };
  quiet(() => { PR.add(copy, "ricejelly", null, "n", "2026-12-19", "rice", "Jelly 100"); PR.label(copy, "candy", "Mint 5"); PR.add(copy, "candysour", null, "n", "2026-12-19", "candy", "Sour 3"); });
  ok(copy.PRODUCTS.ricejelly.name === "Rice Jelly 100" && copy.PRODUCTS.ricejelly.accent === copy.PRODUCTS.rice.accent && copy.PROD_ORDER.indexOf("ricejelly") === copy.PROD_ORDER.indexOf("rice") + 1
    && copy.PRODUCTS.candy.name === "Candy Mint 5" && copy.PRODUCTS.candy.family === "candy" && copy.PRODUCTS.candysour.name === "Candy Sour 3" && copy.PROD_ORDER.indexOf("candysour") === copy.PROD_ORDER.indexOf("candy") + 1
    && PR.familyWord(copy.PRODUCTS.candysour) === "Candy" && J(PR.familyOf(copy, "candy")) === J(["candy", "candysour"]),
    "--label names a family's first book and --of --variant opens the next one after it, in its hue, named the family's word and the variant: " + J(copy.PROD_ORDER));
  const dir = mkdtempSync(join(tmpdir(), "rv-")), tmp = join(dir, "book.json");
  writeFileSync(tmp, J(book));
  /* a refusal names its reason; the master is a copy too, so a run that is not refused writes nothing real (the review of 18 Dec 2026) */
  const tmpM = join(dir, "salt_command.html");
  writeFileSync(tmpM, readFileSync(FROZEN_MASTER, "utf8"));
  const refused = (args, why) => { try { execFileSync(process.execPath, [new URL("../tools/product.mjs", import.meta.url).pathname, ...args], { env: { ...process.env, SALT_BOOK: tmp, SALT_MASTER: tmpM }, stdio: "pipe" }); return false; } catch (e) { return /REFUSED/.test(String(e.stderr)) && (!why || why.test(String(e.stderr))); } };
  ok(refused(["--add", "ricered", "--of", "rice", "--variant", "Jelly 100"]) && refused(["--add", "candyx", "--of", "candy", "--variant", "Sour 3"]) && refused(["--add", "rx", "--of", "rice"])
    && refused(["--remove", "rice"], /first book of a family that still holds/) && refused(["--label", "ricejelly", "Gold 1"]) && readFileSync(tmp, "utf8") === J(book),
    "a variant's name already in the family, a family never labelled, a variant with no name, removing a family's first book while it has a variant, and labelling a variant are each refused, the book unwritten");
  const reg = T.take(book, "ricejelly");
  const exported = JSON.parse(J(book));
  for (const k of T.OPEN_MAPS) delete exported[k].ricejelly;
  exported.PROD_ORDER = exported.PROD_ORDER.filter((p) => p !== "ricejelly");
  exported.PRODUCTS.rice = { ...exported.PRODUCTS.rice, name: "Rice" };
  delete exported.PRODUCTS.rice.family; delete exported.PRODUCTS.rice.variant;
  const put = T.put(exported, reg);
  ok(J(reg.kin) === J({ rice: { name: "Rice Black 200", family: "rice", variant: "Black 200" } }) && !put.held && T.differs(put.book, book).length === 0 && J(put.book.PROD_ORDER) === J(book.PROD_ORDER)
    && put.book.PRODUCTS.rice.note === book.PRODUCTS.rice.note && T.put(book, reg).held === true,
    "opening Jelly 100 on the live Book also names rice Black 200 there, and nothing else of rice's moves: " + J({ kin: reg.kin, differs: T.differs(put.book, book) }));
  /* a variant whose family's first book was never labelled (a hand edit) is refused, never opened with its family unnamed */
  const unl = JSON.parse(J(book)); delete unl.PRODUCTS.rice.family;
  let unlWhy = ""; try { T.take(unl, "ricejelly"); } catch (e) { unlWhy = e.message; }
  ok(/does not name itself/.test(unlWhy), "and a variant whose family's first book does not name itself is refused at the take: " + J(unlWhy));
}
