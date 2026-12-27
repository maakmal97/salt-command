/* test/rice-variants.mjs: A BOOK MAY HAVE VARIANTS (rice is Black 200, the book as it was, and Jelly 100, a second book,
 * ricejelly, with its own cost, price, stock and ledger). On the Desk each is a book named in full (Rice Black 200, Rice Jelly 100) in its
 * family's hue; on Salt Admin a variant's chip is its full name; on the Counter a variant is drawn in its family's shape and hue, and its mark is its family's own coin, the capsule and its V, its word tiny at the top left and its
 * number at the bottom right (Ambient's element thumb), and in a sentence the 20px mark carries the word as a superscript and the number
 * as a subscript, never its name written beside the mark, so the two are never two identical marks; the chain's open_book road carries the
 * family's names with the new book.
 *   1  the registry: both books in rice's family, named and ordered together, one hue
 *   2  the Counter's PFAM and PVAR are the registry's, both ways
 *   3  one shape and hue for the family, each variant its own word and number in the coin's corners, and a variant never moves a later book's hue
 *   4  a card's caption is its size alone, its coin and its reader's words name the variant; the family's word never reaches the Counter
 *   4b a statement's rows and its lines still to collect draw a variant as its coin, a reader told its name
 *   5  Jelly 100's board, sizes, buying lot and quote are his
 *   6  the Counter drawn: Prices heads and order rows draw each variant as its coin and name its family's shape, Capsule; the variant's own
 *      name is told to a reader after the shape, once, and never written (27 Dec 2026, the owner's yes: before it no shape word was drawn)
 *   6b a 20px mark in a sentence carries a variant's word as a superscript and its number as a subscript, hidden, the reader told its name
 *   7  Salt Admin: a variant's chip is its full name in the family's hue, and the Desk's sentences say the variant's own name
 *   8  the Desk: prodKind counts families, so ricejelly wears rice's hue and gas and flour keep theirs
 *   9  tools/product.mjs and tools/book-open.mjs: a variant is opened after its family, its family's names travel with it
 * Each was proved red by its own mutation (test/rice-variants.mutations.json). Every code and name is invented. */
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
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
    && book.PROD_ORDER.indexOf("ricejelly") === book.PROD_ORDER.indexOf("rice") + 1 && canon({ ...book.PROD_OPENING.ricejelly, stated: null }) === canon({ qty: 0, costPerKg: null, stated: null }),   /* stated is his last count, which he may take on any day */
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

  /* ---- 3 one mark, one hue; nothing after it moves ---- */
  const kind = (h) => (h.match(/amb-kind-(\d)/) || [])[1];
  /* a variant's mark is its family's coin, the shape every rice coin
     draws, its word at the top left and its number at the bottom right; read as word|number, and the shape it draws */
  const elOf = (h) => { const m = /^<span class="amb-thumb amb-thumb--ring amb-thumb--element( amb-thumb--lg)?( amb-kind-\d)?" aria-hidden="true"><span class="amb-thumb__corner">([^<]*)<\/span><svg class="amb-thumb__shape" viewBox="0 0 24 24" focusable="false"><path d="([^"]+)"\/><\/svg>(?:<span class="amb-thumb__foot">([^<]*)<\/span>)?<\/span>$/.exec(h); return m ? [m[3], m[5] || ""].join("|") : ""; };
  const shapeIn = (h) => (/<path d="([^"]+)"/.exec(h) || [])[1] || "";
  ok(P.psymSvg("ricejelly", 28) === P.psymSvg("rice", 28) && !/<text/.test(P.psymSvg("ricejelly", 28))
    && !!shapeIn(P.psymSvg("rice", 28)) && ["rice", "ricejelly"].every((k) => ["md", "sm", "lg", ""].every((z) => shapeIn(P.markThumbHtml(k, z)) === shapeIn(P.psymSvg("rice", 28))))
    && elOf(P.markThumbHtml("rice", "md")) === "Black|200" && elOf(P.markThumbHtml("ricejelly", "md")) === "Jelly|100" && elOf(P.markThumbHtml("ricejelly", "sm")) === "Jelly|100" && elOf(P.markThumbHtml("ricejelly")) === "Jelly|100"
    && !/amb-thumb--(md|sm)/.test(P.markThumbHtml("ricejelly", "md") + P.markThumbHtml("rice", "sm")) && /amb-thumb--lg/.test(P.markThumbHtml("rice", "lg")) && !/amb-thumb--element/.test(P.markThumbHtml("salt", "md") + P.markThumbHtml("gas", "md"))
    && J(P.pvarParts("Black 200")) === J({ word: "Black", num: "200" }) && J(P.pvarParts("Jelly")) === J({ word: "Jelly", num: "" })
    && kind(P.markThumbHtml("ricejelly", "md")) === "4" && kind(P.markThumbHtml("rice", "md")) === "4" && kind(P.markThumbHtml("gas", "md")) === "5" && kind(P.markThumbHtml("flour", "md")) === "6"
    && kind(P.AMB.kindChip("ricejelly", "x")) === "4" && kind(P.AMB.kindChip("gas", "x")) === "5" && kind(P.AMB.kindChip("flour", "x")) === "6",
    "each rice is rice's own coin in rice's hue (kind 4), the capsule with Black and 200 or Jelly and 100 in its corners, 56px at the least (a 44px or 36px coin drawn at 56), a book with no variant keeps its mark, and gas and flour keep kinds 5 and 6: " + J([P.markThumbHtml("ricejelly", "md"), P.markThumbHtml("rice", "sm")]));

  /* every variant's name is one its coin holds: a word of five letters or figures at most, then its number of four (tools/product.mjs refuses the rest) */
  ok(Object.values(P.PVAR).length >= 2 && Object.values(P.PVAR).every((v) => /^[A-Za-z0-9]{1,5} [0-9][0-9.,]{0,3}$/.test(v) && P.pvarParts(v).num),
    "every variant's name fits its coin's corners, a word at the top left and a number at the bottom right: " + J(P.PVAR));

  /* ---- 4 a card's caption names the variant; the family's word stays the mark ---- */
  const t = P.mtileSvg("ricejelly", "4 units"), s = P.mtileSvg("salt", "1 unit"), b = P.mtileSvg("rice", "5 units");
  ok(/<span class="mq" aria-hidden="true">4 units<\/span>/.test(t) && /<span class="sr">Capsule Jelly 100, 4 units<\/span>/.test(t) && /amb-thumb__corner">Jelly</.test(t)
    && /<span class="mq" aria-hidden="true">5 units<\/span>/.test(b) && /amb-thumb__corner">Black</.test(b) && /<span class="mq" aria-hidden="true">1 unit<\/span>/.test(s) && /<span class="sr">Cube 1 unit<\/span>/.test(s)
    && !O.wordsIn(t + b, O.PRODUCT_WORDS).length && P.pvarOf("RiceJelly") === "Jelly 100" && P.pvarOf("salt") === "",
    "a card says only its size under the mark, Jelly 100's and Black 200's coin telling them apart and a reader told Capsule Jelly 100, 4 units, and no product word: " + J([t, b]));

  /* ---- 4b the statement: a variant's row and its line still to collect draw its element and tell a reader its name, never write it ---- */
  {
    const fx = (rid, product, qty, total) => ({ rid, date: "2026-12-10", customer: "CX9-RV", product, qty, total, cost: 4, cash: total, deliveredQty: 0 });
    const bk = JSON.parse(J(book)); bk.sales.push(fx("rvs1", "rice", 5, 40), fx("rvs2", "ricejelly", 4, 75), fx("rvs3", "salt", 1, 100));
    const sdir = mkdtempSync(join(tmpdir(), "rv-st-")), prev = process.env.SALT_BOOK;
    writeFileSync(join(sdir, "book.json"), J(bk)); process.env.SALT_BOOK = join(sdir, "book.json");
    let M; try { M = await import(new URL("../tools/make_statements.mjs?rice-variants", import.meta.url).href); }
    finally { if (prev === undefined) delete process.env.SALT_BOOK; else process.env.SALT_BOOK = prev; rmSync(sdir, { recursive: true, force: true }); }
    const { JSDOM: SJ } = await import("jsdom"), tx = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
    const sd = new SJ(String((M.liveStatement("CX9-RV", new Date("2026-12-12T00:00:00Z")) || {}).body)).window.document;
    const elOf = (t) => (t && /amb-thumb--element/.test(t.className) ? [":scope > .amb-thumb__corner", ":scope > .amb-thumb__foot"].map((c) => tx(t.querySelector(c))).join("|") : "");
    const drawnOf = (n) => { const c = n.cloneNode(true); c.querySelectorAll(".amb-thumb--element, .amb-vh, svg").forEach((x) => x.remove()); return tx(c); };
    const rowsS = [...sd.querySelectorAll('td[data-label="Quantity"]')].map((c) => tx(c.querySelector(".amb-vh")) + " / " + tx(c.querySelector(".stm-size")) + " / " + elOf(c.querySelector(".amb-thumb")));
    const owed = [...sd.querySelectorAll(".amb-settings.owed li")].map((c) => tx(c.querySelector(".amb-vh")) + " / " + tx(c.querySelector(".amb-setting__name")) + " / " + elOf(c.querySelector(".amb-thumb")));
    const named = Object.values(P.PVAR).filter((v) => drawnOf(sd.body).includes(v));
    ok(J(rowsS.slice().sort()) === J(["Capsule Black 200, / 5 units / Black|200", "Capsule Jelly 100, / 4 units / Jelly|100", "Cube / 1 unit / "]) && owed.includes("Capsule Jelly 100, / 4 units / Jelly|100")
      && owed.includes("Capsule Black 200, / 5 units / Black|200") && !named.length,
      "on a statement each rice's row and its line still to collect is its coin and its size, a reader told Capsule Jelly 100, and no variant written: " + J({ rowsS, owed, named }));
  }

  /* ---- 5 his figures ---- */
  const tr = D.TIER_RULE.ricejelly, SO = await import("../stmt/orders.js");
  ok(!!tr && J(tr.fixed) === J({ "1": 20, "4": 75, "7": 100 }) && J(tr.rungs) === J([1, 4, 7]) && J(D.PRICE_ENGINE.sizesBy.ricejelly) === J([1, 4, 7])
    && J(tr.partner.rates) === J([[1, 14]]) && D.COST_MIN.ricejelly === 7 && J(D.LADDER_BY.ricejelly) === J(D.LADDER_BY.rice)
    && J(book.QUOTES.ricejelly.tiers.map((x) => [x.qty, x.total])) === J([[7, 70]]) && book.QUOTES.ricejelly.supplier === book.QUOTES.rice.supplier && book.COST_RULE.ricejelly.kind === "latestCogs",
    "Jelly 100 is 20 for 1 unit, 75 for 4 and 100 for 7, a partner 14 a unit, bought 7 at a time at 70 from rice's own supplier: " + J({ fixed: tr && tr.fixed, quote: book.QUOTES.ricejelly }));
  const E = (await import("../engine/pricing.mjs")).default;
  const pol = { LADDER: { ...D.LADDER, ...(D.LADDER_BY.ricejelly || {}) }, floorTo: D.RULES.floorTo, minPerUnit: 0, timePerOrder: 0, lotFloor: {}, tierRule: tr };
  const C = { eff: 10, effEx: 10, landed: 10 }, sizes = tr.grid.only || [], ask = sizes.map((q) => E.quoteAt(q, C, pol));
  ok(J(ask) === J([20, 75, 100, 198, 296, 394, 492, 590, 688, 786, 884, 982]) && ask.every((x, i) => i === 0 || x > ask[i - 1]) && SO.onStep(7, tr.grid) && SO.onStep(14, tr.grid) && !SO.onStep(6, tr.grid) && !SO.onStep(2, tr.grid)
    && sizes[0] === 1 && sizes[1] === 4 && sizes.slice(2).every((q, i) => q === 7 * (i + 1)),
    "a customer orders Jelly 100 at 1, 4, 7 and then in sevens, 198 for 14 to 982 for 70 (a rate that never rises, down to the whole number), and every size they can order costs more than the one before it: " + J(sizes.map((q, i) => q + ":" + ask[i])));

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
    ({ product: p, unit: "unit", basis: "yours", rate: r, orders: 1, sizes: [{ q: 1, price: r }], ...(p === "ricejelly" ? { supply: { light: "red" } } : {}) })) };   /* no Jelly 100 on hand: Home lights it */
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
    /* the coin's word, letter and number, read apart (the letter in its shape); anything drawn in the heading outside its thumb is words beside the mark */
    const lines = (t) => (t && /amb-thumb--element/.test(t.className) ? [":scope > .amb-thumb__corner", ":scope > .amb-thumb__foot"].map((c) => tx(t.querySelector(c))).join("|") : "");
    const beside = (h) => { const c = bare(h); c.querySelectorAll(".amb-thumb, [data-light], .amb-vh").forEach((n) => n.remove()); return tx(c); };   /* a book's light (Pre-order) is its own chip, not a name */
    const hd = heads.map((h) => { const t = h.querySelector(".amb-thumb"); return { said: h.getAttribute("aria-label"), beside: beside(h), name: tx(h.querySelector(".pmark__name[data-named]")), el: lines(t), kind: kind(t.className), md: /amb-thumb--md/.test(t.className) }; });
    ok(hd.length === 3 && J(hd.map((x) => x.beside)) === J(["Cube", "Capsule", "Capsule"]) && J(hd.map((x) => x.name)) === J(["Cube", "Capsule Black 200", "Capsule Jelly 100"])
      && hd[0].el === "" && hd[0].md && hd[1].el === "Black|200" && hd[2].el === "Jelly|100" && !hd[1].md && !hd[2].md
      && hd[1].kind === "4" && hd[2].kind === "4" && hd[2].said === "Capsule Jelly 100, Pre-order" && hd[1].said === "Capsule Black 200" && hd[0].said === "Cube",
      "on Prices each rice is rice's coin in its hue, Black 200 and Jelly 100 at 56px, named Capsule beside it and no variant written, a reader told which, and salt is its 44px mark named Cube: " + J(hd));
    d.querySelector('button[data-t="order"]').click();
    await until(() => d.querySelectorAll("#pOrder [data-row]").length === 3);
    /* a row's title as drawn, as read, and its coin */
    const drawnT = (r) => { const c = r.querySelector(".amb-row__title").cloneNode(true); c.querySelectorAll(".amb-vh").forEach((n) => n.remove()); return tx(c); };
    const rows = Object.fromEntries([...d.querySelectorAll("#pOrder [data-row]")].map((r) => [r.getAttribute("data-row").slice(-4), drawnT(r) + " / " + lines(r.querySelector(".amb-thumb"))]));
    ok(rows.rv01 === "Capsule, 4 units / Jelly|100" && rows.rv02 === "Capsule, 5 units / Black|200" && rows.rv03 === "Cube, 1 unit / ",
      "an order of each rice says Capsule and its size and its coin says which, Jelly 100 and Black 200, and a salt order Cube and its size: " + J(rows));
    /* the row's name, which a reader hears in place of its words, tells the two apart too, and so does the order's own screen */
    const said = Object.fromEntries([...d.querySelectorAll("#pOrder [data-row]")].map((r) => [r.getAttribute("data-row").slice(-4), r.getAttribute("aria-label") || ""]));
    d.querySelector('#pOrder [data-row$="rv01"]').click();
    await until(() => d.querySelector("section.oscreen"));
    const scr = (d.querySelector("section.oscreen") || { getAttribute: () => "" }).getAttribute("aria-label") || "";
    const band = [...d.querySelectorAll("section.oscreen .mtile > .sr")].map(tx);   /* the order's band, the client's mtile: its reader's words as mtileSvg's */
    ok(/, Jelly 100, 4 units,/.test(said.rv01) && /, Black 200, 5 units,/.test(said.rv02) && /, 1 unit,/.test(said.rv03) && /^Your order of Jelly 100, 4 units,/.test(scr) && band.length >= 1 && band.every((b) => b === "Capsule Jelly 100, 4 units"),
      "and a reader hears Jelly 100, 4 units in the row's name, the order's screen and its band: " + J({ said, scr, band }));
    d.querySelector('button[data-t="home"]').click();
    /* the element is hidden from a reader, so the title beside it names the variant, once: no second hidden name in the row. An order's row under Orders,
       the latest open order in Needs you (nothing waits on them) and Home's light */
    const told = (r) => (r ? tx(r.querySelector(".amb-row__title")) + (r.querySelector(".amb-row__text > .amb-vh") ? " + " + tx(r.querySelector(".amb-row__text > .amb-vh")) : "") : "none");
    const vh = Object.fromEntries([...d.querySelectorAll("#pOrder [data-row]")].map((r) => [r.getAttribute("data-row").slice(-4), told(r)]));
    const lead = d.querySelector("#hNeeds [data-row]"), top = lead ? told(lead) + " / " + lines(lead.querySelector(".amb-thumb")) : "none";
    const sup = [...d.querySelectorAll("[data-sup]")].map((r) => r.getAttribute("data-sup") + ": " + told(r) + " / " + lines(r.querySelector(".amb-thumb")));
    ok(vh.rv01 === "Capsule Jelly 100, 4 units" && vh.rv02 === "Capsule Black 200, 5 units" && vh.rv03 === "Cube, 1 unit" && top === "Capsule Jelly 100, 4 units / Jelly|100" && J(sup) === J(["ricejelly: Capsule Jelly 100 / Jelly|100"]),
      "and a reader hears each variant once, in the row's own title, on an order's row, Home's Needs you and Home's light: " + J({ vh, top, sup }));
    /* the twins draw one element: every element on the page is the markup's own for its book and size, class for class and line for line */
    const byWord = Object.fromEntries(Object.entries(P.PVAR).map(([k, v]) => [P.pvarParts(v).word, k]));
    /* read as markup parsed in this page, the reader's name and the svg's focusable (the server's alone, as on every coin) set aside */
    const canonOf = (n) => { const c = n.cloneNode(true); c.removeAttribute("data-shape"); c.querySelectorAll("[focusable]").forEach((x) => x.removeAttribute("focusable")); return c.outerHTML; };
    const twinOf = (h) => { const tp = d.createElement("template"); tp.innerHTML = h; return tp.content.firstElementChild ? canonOf(tp.content.firstElementChild) : ""; };
    const els = [...d.querySelectorAll(".amb-thumb--element")], twinOff = els.filter((t) => canonOf(t) !== twinOf(P.markThumbHtml(byWord[tx(t.querySelector(".amb-thumb__corner"))], /amb-thumb--lg/.test(t.className) ? "lg" : "")));
    ok(els.length >= 6 && !twinOff.length, "and each of the page's " + els.length + " elements is the markup's own for its book and size: " + J(twinOff.slice(0, 2).map((t) => t.outerHTML)));
    /* the words drawn outside an element never name a variant: no heading, size, row or light writes Black 200 or Jelly 100 */
    const drawn = (() => { const c = bare(d.body); c.querySelectorAll(".amb-thumb--element, .amb-vh, .sr, svg").forEach((n) => n.remove()); return tx(c); })();
    const named = Object.values(P.PVAR).filter((v) => drawn.includes(v));
    ok(!named.length, "and nothing drawn outside an element names a variant, on Prices, Order and Home: " + J({ named, near: named.map((v) => drawn.slice(Math.max(0, drawn.indexOf(v) - 60), drawn.indexOf(v) + 30)) }));
    const all = seen(d.body).replace(/Salt Counter/g, "");   /* the app's one name, twelve characters */
    ok(!O.wordsIn(all, O.PRODUCT_WORDS).length && !/ricejelly/i.test(bare(d.body).innerHTML.replace(/data-[a-z-]+="[^"]*"/g, "")),
      "and the Counter draws no product word and never the variant's book id: " + J(O.wordsIn(all, O.PRODUCT_WORDS)));
  } finally { dom.window.close(); }

  /* ---- 6b a 20px mark in a sentence carries a variant's word as a superscript and its number as a subscript ---- */
  {
    const KB = await import("./counter-b-kit.mjs");
    const G = KB.done("rvg1", KB.ago(3), { product: "ricejelly", qty: 1, total: 20, rwd: "given" }), S = KB.done("rvg2", KB.ago(4), { rwd: "given" });
    const A = KB.ord("rvg3", "acknowledged", KB.ago(2), { product: "ricejelly", qty: 4, total: 75 });
    const pg6 = await KB.open({ ok, pageWork, orders: [G, S, A], card: { products: [{ product: "ricejelly", unit: "unit", loyal: { next: 0.5 } }] } });
    try {
      const d6 = pg6.d;
      /* a row whose title does not name its book (Home's next reward) has the coin's name said ahead of the title */
      const rrow = d6.querySelector('#hReward [data-reward="loyal"]'), heard = rrow ? KB.txt(rrow.querySelector(".amb-row__text > .amb-vh")) : "no row";
      ok(heard === "Capsule Jelly 100,", "and a row titled by something else than its book, Home's next reward, tells a reader the shape and the variant: " + J(heard));
      const screen = async (id) => { d6.querySelector('button[data-t="order"]').click(); await pg6.settle(); const row = () => d6.querySelector('#pOrder [data-row="' + id + '"]');
        if (!row()) { const later = d6.querySelector("#pOrder .olater"); if (later) later.click(); await KB.until(row, 60); }
        if (!row()) return null; row().click(); await KB.until(() => d6.querySelector('#pOrder .oscreen[data-order="' + id + '"]'), 60); return d6.querySelector('#pOrder .oscreen[data-order="' + id + '"]'); };
      /* word|the mark and its size|number|what a reader hears|both hidden: the superscript, the mark, the subscript and the reader's words, in that order */
      const formOf = (n) => { const sp = n && n.querySelector("sup.pvs"); if (!sp) return n && n.querySelector("svg.psym") ? "no superscript" : "none"; const m = sp.nextElementSibling, sb = m && m.nextElementSibling, sr = sb && sb.nextElementSibling;
        return [tx(sp), m && m.matches("svg.psym") ? "mark " + m.getAttribute("width") : "?", sb && sb.matches("sub.pvs") ? tx(sb) : "?", sr && sr.matches(".sr") ? tx(sr) : sr && sr.matches("[data-named]") ? "named " + tx(sr) : "?", sp.getAttribute("aria-hidden") === "true" && sb && sb.getAttribute("aria-hidden") === "true" ? "hidden" : "heard"].join("|"); };
      const gl = ((await screen("rvg1")) || { querySelector: () => null }).querySelector(".orwd"), sl = ((await screen("rvg2")) || { querySelector: () => null }).querySelector(".orwd");
      const as = await screen("rvg3"), pb = as && as.querySelector('[data-back="pay:rvg3"]');
      if (pb) pb.click();
      await KB.until(() => [...d6.querySelectorAll("sup.pvs")].some((x) => !x.closest(".oscreen")), 60);
      const note = [...d6.querySelectorAll("sup.pvs")].map((x) => x.parentElement).find((x) => !x.closest(".oscreen")) || null;
      const forms = { reward: formOf(gl), salt: formOf(sl), pay: formOf(note), said: note ? KB.txt(note) : "" };
      ok(forms.reward === "Jelly|mark 20|100|Capsule Jelly 100,|hidden" && forms.pay === "Jelly|mark 20|100|named Capsule Jelly 100|hidden" && forms.salt === "no superscript"
        && !/Jelly 100/.test(KB.txt(gl)) && /^Jelly ?100 ?Capsule Jelly 100, 4 units, ordered/.test(forms.said) && note.querySelectorAll("[data-named] > .amb-vh").length === 1,
        "a variant's 20px mark in a sentence carries Jelly as a superscript and 100 as a subscript, both hidden and the reader told Capsule Jelly 100, on a reward line (markLead); the pay sheet's note (markHtml) writes Capsule after it, Jelly 100 for the reader alone, and salt's mark stands alone: " + J(forms));
    } finally { pg6.close(); }
  }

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
  /* a refusal names its reason; the master is a copy too, so a run that is not refused writes nothing real */
  const tmpM = join(dir, "salt_command.html");
  writeFileSync(tmpM, readFileSync(FROZEN_MASTER, "utf8"));
  const refused = (args, why) => { try { execFileSync(process.execPath, [new URL("../tools/product.mjs", import.meta.url).pathname, ...args], { env: { ...process.env, SALT_BOOK: tmp, SALT_MASTER: tmpM }, stdio: "pipe" }); return false; } catch (e) { return /REFUSED/.test(String(e.stderr)) && (!why || why.test(String(e.stderr))); } };
  ok(refused(["--add", "ricered", "--of", "rice", "--variant", "Jelly 100"]) && refused(["--add", "candyx", "--of", "candy", "--variant", "Sour 3"]) && refused(["--add", "rx", "--of", "rice"])
    && refused(["--remove", "rice"], /first book of a family that still holds/) && refused(["--label", "ricejelly", "Gold 1"])
    && refused(["--add", "ricejas", "--of", "rice", "--variant", "Jasmin 5"], /one word of five letters/) && refused(["--add", "ricejas", "--of", "rice", "--variant", "Jas 50000"], /one word of five letters/)
    && refused(["--add", "ricejas", "--of", "rice", "--variant", "Fine Long 5"], /one word of five letters/) && refused(["--add", "ricejas", "--of", "rice", "--variant", "Gold"], /one word of five letters/)
    && refused(["--add", "ricebr", "--of", "rice", "--variant", "Brown 5"], /too wide for its coin's corner/) && refused(["--label", "salt", "Fine 1"], /drawn as a Cube/) && readFileSync(tmp, "utf8") === J(book),
    "a variant's name already in the family, a family never labelled, a variant with no name or one its coin cannot hold (a word over five, a number over four, two words, no number, a word wider than its corner), a family drawn as anything but a capsule, removing a family's first book while it has a variant, and labelling a variant are each refused, the book unwritten");
  ok(Object.values(P.PVAR).every((v) => PR.variantFault(v) === null) && PR.variantFault("White 5") === null && /too wide/.test(PR.variantFault("Sweet 5") || "") && PR.familyShapeFault("rice") === null,
    "every variant's name on the book fits its coin's corner by width too (Black 2,668 and Jelly 2,224 thousandths, White 2,722 the widest that fits, Sweet refused), and rice, a capsule, takes variants: " + J(Object.values(P.PVAR).map((v) => [v, PR.variantFault(v)])));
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
