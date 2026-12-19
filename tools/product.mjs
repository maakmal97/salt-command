#!/usr/bin/env node
/* product.mjs — REGISTERING A PRODUCT IS A COMMAND, NOT SURGERY (v778).
 *
 * The desk has traded two products since v228 and had never added a third. Oil did not arrive
 * through a workflow: it pre-dated the repo and was carried in at v339 when the book left the
 * desk, so there was no precedent to copy and "add a product" meant hand-editing the book in
 * six places and hoping none was missed. This is that job, stated once.
 *
 *   node tools/product.mjs --list
 *   node tools/product.mjs --add candy --name Candy [--note "..."] [--since 2026-09-22]
 *   node tools/product.mjs --label rice "Black 200"                       (the first variant of a family: below, at add)
 *   node tools/product.mjs --add ricejelly --of rice --variant "Jelly 100" [--note "..."] [--since ...]
 *   node tools/product.mjs --rename gas rice [--orders-done]
 *   node tools/product.mjs --retire gas
 *   node tools/product.mjs --unretire gas
 *   node tools/product.mjs --remove prep [--with-rows]
 *
 * Every one writes ledger/book.json and then runs booksync --sync, because the master's BOOK
 * block is generated and a book edited without a sync fails CI until somebody notices.
 *
 * WHAT IT DOES NOT DO. It does not give a product a hue or a mark: those are design decisions
 * and they live in design/salt-ds.css and stmt/page.js, where a colour and a drawing belong.
 * A product with neither still works; it draws in the fallback and says so. It does not price
 * anything: a new book has no cost, so the fold refuses its first sale and asks for the first
 * lot by hand, which is v228's own bootstrap rule and not a gap.
 *
 * WHY --retire REFUSES A BOOK WITH ROWS. `retired` is read by prodLive() in the master, which
 * feeds PROD_IDS, which every consolidated total reads. Hiding a book that had a past would
 * therefore quietly drop its revenue out of the whole-book figures, and nothing would say so.
 * So the flag is only ever allowed on a book with nothing on it. Retiring a book that traded
 * is a different question, with an answer somebody has to choose; this refuses rather than
 * guesses.
 *
 * --remove TAKES A BOOK OUT ALTOGETHER (his word of 10 Nov 2026, PrEP): every map key, PROD_ORDER, every customer's %
 * on it, and the book's own lines in NOTES. A book with money on it (a sale, a lot or a loan) is always refused: that is
 * revenue, cost and cash in every consolidated total, and its history is his to decide. A book whose only rows are stock
 * records (a count, self use, lost demand) is refused too unless --with-rows says he chose to delete them with it. A note
 * naming this book and another is refused rather than cut, so no other book's record is touched. The hue and the mark are
 * design and leave by their own roads (salt-ds, stmt/page.js PSYM, PSHAPE, PLET). */
import { readFileSync, writeFileSync } from "node:fs";
import PRICING_RULES from "../engine/rules.mjs";
import { execFileSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { writeBookFile } from "./booksync.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BOOK = process.env.SALT_BOOK || resolve(REPO, "ledger", "book.json");

/* the keys that are a map of product to something */
const MAPS = ["PRODUCTS", "PROD_OPENING", "COUNT_ON", "PRICE_SET", "COST_RULE", "QUOTES"];
/* the collections whose rows carry a product, and where an absent field means salt */
const ROWS = ["sales", "purchases", "loans", "COUNTS", "selfUseLog", "lostDemand"];

const read = () => JSON.parse(readFileSync(BOOK, "utf8"));
/* the book's own renderer, one row per line: a plain JSON.stringify rewrote all 8,000 lines of it (15 Oct 2026) */
const write = (b) => writeBookFile(b, BOOK);
const die = (m) => { console.error("REFUSED: " + m); process.exit(1); };

function sync() {
  execFileSync(process.execPath, [resolve(REPO, "tools", "booksync.mjs"), "--sync"], { stdio: "inherit" });
}

/* Every row on the book that belongs to this product. An absent product field means salt, so
   salt owns every row that names nothing: see docs/PRODUCTS.md section 6. */
function rowsOf(b, id) {
  let n = 0;
  for (const k of ROWS) for (const r of (b[k] || [])) if (((r && r.product) || "salt") === id) n++;
  return n;
}

function list(b) {
  const order = b.PROD_ORDER || [];
  for (const id of Object.keys(b.PRODUCTS || {})) {
    const p = b.PRODUCTS[id];
    const at = order.indexOf(id);
    console.log(
      "  " + id.padEnd(10) +
      (p.name || "").padEnd(10) +
      (p.retired ? "RETIRED  " : "live     ") +
      String(rowsOf(b, id)).padStart(4) + " rows   " +
      (at < 0 ? "not in PROD_ORDER" : "order " + at) +
      (b.QUOTES && b.QUOTES[id] ? "   quoted" : "   no quote"));
  }
}

/* 18 DEC 2026, HIS WORD (rice: "Black 200" and "Jelly 100", each its own cost and selling price): A VARIANT IS A BOOK IN A FAMILY.
   Everything a book has (lots, cost, the board, stock, counts, the ledger, every Desk figure) is the variant's own, so a variant is a
   book like any other; what it shares with its family is how it is drawn: the family's mark, letter and hue on the Counter and
   Salt Admin, its own name inside the mark as an element (stmt/page.js PFAM and PVAR; 19 Dec 2026), and its accent on the Desk. Three fields on PRODUCTS say so:
   `family`, the id of the family's first book (the root names itself), `variant`, the name a customer reads ("Black 200"), and
   `name`, the family's word and the variant, which is what the Desk, the switch and every sentence of it read ("Rice Black 200").
   --label names the first variant of a family on a book that already trades (no row moves: its id and keys stay); --add with --of
   and --variant opens the next one, after the family's last book in PROD_ORDER. */
/* 19 Dec 2026: the Counter draws a variant as an element of the periodic table (Ambient's element thumb), its word at the top left and its number at the
   bottom right, so a name is one word of six letters or figures at most, then a space and a number of four characters at most: "Black 200", "Jelly 100" */
const VARIANT = /^[A-Za-z0-9]{1,6} [0-9][0-9.,]{0,3}$/;
const VARIANT_SAID = "one word of six letters or figures at most, then a space and a number of four characters at most, as";
/** the family's word: a book's name less its own variant, or its name where it has none */
export function familyWord(p) {
  const n = String((p && p.name) || ""), v = p && p.variant;
  return v && n.endsWith(" " + v) ? n.slice(0, -(v.length + 1)) : n;
}
/** the books of a family in PROD_ORDER, the root first */
export function familyOf(b, root) {
  return (b.PROD_ORDER || []).filter((p) => b.PRODUCTS[p] && (p === root || b.PRODUCTS[p].family === root));
}
function label(b, id, v) {
  const p = b.PRODUCTS[id];
  if (!p) die(`${id} is not a product on this book.`);
  if (p.family && p.family !== id) die(`${id} is a variant of ${p.family}; --label names a family's first book.`);
  if (!VARIANT.test(String(v || ""))) die(`"${v}" is not a variant's name: ${VARIANT_SAID} "Black 200" (the Counter draws it as an element).`);
  const word = familyWord(p);
  p.family = id; p.variant = v; p.name = word + " " + v;
  console.log(`labelled ${id}: the first of the ${word} family, named ${p.name} on the Desk and ${v} inside its element on the Counter. No row moves.`);
}

function add(b, id, name, note, since, of, variant) {
  if (!/^[a-z][a-z0-9]{1,19}$/.test(id)) die(`"${id}" is not a product id: lower case, letters and digits, 2 to 20 characters. The site's own order check uses the same shape.`);
  if (b.PRODUCTS && b.PRODUCTS[id]) die(`${id} is already a product on this book.`);
  const root = of ? b.PRODUCTS[of] : null;
  if (of && (!root || root.family !== of)) die(`${of} is not the first book of a family: name its variant with --label ${of} "<name>" first.`);
  if (of && !VARIANT.test(String(variant || ""))) die(`a variant needs --variant "<name>": ${VARIANT_SAID} "Jelly 100" (the Counter draws it as an element).`);
  if (of && familyOf(b, of).some((p) => b.PRODUCTS[p].variant === variant)) die(`the ${familyWord(root)} family already has a variant named ${variant}.`);
  if (of) name = familyWord(root) + " " + variant;
  if (!name) die("a product needs a --name; it is what the desk calls it on the switch.");

  b.PRODUCTS[id] = {
    id, name, unit: "unit",
    accent: of ? root.accent : `var(--salt-product-${id})`,
    since: since || new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10),
    retired: false,
    /* v781: a new book does not earn. Who earns is a field rather than a string comparison, and
       turning it on is his decision, not a side effect of opening a book. */
    reward: false,
    note: note || `Opened by tools/product.mjs. No lot, no sale and no count yet, so the fold will refuse a sale on it until its first lot is entered by hand.`,
  };
  if (of) { b.PRODUCTS[id].family = of; b.PRODUCTS[id].variant = variant; }
  /* a variant stands after its family's last book, so the family reads together wherever books are listed in order */
  if (of) b.PROD_ORDER.splice(b.PROD_ORDER.indexOf(familyOf(b, of).filter((p) => p !== id).pop()) + 1, 0, id);
  else b.PROD_ORDER.push(id);
  b.PROD_OPENING[id] = { qty: 0, costPerKg: null, stated: null };
  b.COUNT_ON[id] = null;
  b.PRICE_SET[id] = { prices: {}, hide: [] };
  b.COST_RULE[id] = { kind: "latestCogs", note: "His settled rule of 05 Oct 2026, every book alike: COGS off the latest purchase, quote plus trip freight over its units; the floor is that times the size and nothing else." };
  b.QUOTES[id] = null;
  console.log(`added ${id} (${name}): registered in ${MAPS.length} maps and PROD_ORDER.`);
  /* 25 Nov 2026, his answer to the small-lot plan's one ask: a book COST_MIN does not name prices off its latest lot alone, so say so */
  if (!(+((PRICING_RULES.COST_MIN || {})[id]) > 0))
    console.log(`  NO SMALL-LOT MINIMUM: COST_MIN in engine/rules.mjs does not name ${id}, so this book prices off its latest lot alone until a version names it there.`);
  /* Say what is actually missing, not what usually is: a hue and a mark may already have been
     drawn before the book was opened, and a reminder that is wrong is worse than none. */
  const has = (f, needle) => { try { return readFileSync(resolve(REPO, f), "utf8").includes(needle); } catch (e) { return false; } };
  if (of) {
    console.log(`  a variant of ${of}: drawn with ${of}'s hue (${root.accent}), mark and letter.`);
    if (!has("stmt/page.js", `${id}: "${of}"`)) console.log(`  NO FAMILY ON THE COUNTER: add ${id}: "${of}" to PFAM and ${id}: "${variant}" to PVAR in stmt/page.js (and "${familyWord(root)}" beside ${of} where PVAR names its first variant), or the Counter draws it as the Ring with no name.`);
    return;
  }
  if (!has("design/salt-ds.css", `--salt-product-${id}:`))
    console.log(`  NO HUE: add --salt-product-${id} upstream in the design system, then designsync --pull --sync and stmt-style --sync. An undefined var() resolves to nothing, so the accent would go missing in silence.`);
  if (!has("stmt/page.js", `${id}: '`))
    console.log(`  no mark: add PSYM.${id} and PSHAPE.${id} in stmt/page.js, or the Counter draws it as the Ring.`);
}

function rename(b, from, to, done) {
  if (!b.PRODUCTS[from]) die(`${from} is not a product on this book.`);
  if (b.PRODUCTS[to]) die(`${to} is already a product on this book.`);
  if (!/^[a-z][a-z0-9]{1,19}$/.test(to)) die(`"${to}" is not a product id: lower case, letters and digits, 2 to 20 characters.`);
  if (from === "salt") die("salt is the book's default: a row that names no product is salt, so re-keying it would silently re-attribute every row that names nothing. See docs/PRODUCTS.md section 6.");
  /* V4a (28 Sep 2026): a row's key names its product off salt, so renaming a book moves the key of every sale and lot on
     it, while an order on the site, an entry queued, a draft, a yes waiting and a staged fold hold the key as it was.
     Nothing here can see those, so a book with rows is renamed only on his word that none is left. */
  const keyed = ["sales", "purchases"].reduce((n, k) => n + (b[k] || []).filter((r) => r && r.product === from).length, 0);
  if (keyed && !done) die(`${from} has ${keyed} sale(s) and lot(s) on the book, and a row's key names its product: renaming moves every one of those keys, while an unfinished site order of ${from}, and anything of it queued, drafted, waiting for your yes or staged, keeps the old key and would never find its row again. When none is left, run it again with --orders-done.`);

  for (const k of MAPS) {
    if (!b[k] || !(from in b[k])) continue;
    const v = b[k][from];
    delete b[k][from];
    b[k][to] = v;
  }
  if (b.PRODUCTS[to]) {
    b.PRODUCTS[to].id = to;
    if (b.PRODUCTS[to].accent === `var(--salt-product-${from})`) b.PRODUCTS[to].accent = `var(--salt-product-${to})`;
  }
  b.PROD_ORDER = (b.PROD_ORDER || []).map((p) => (p === from ? to : p));
  /* a family's first book renamed: every book of the family names the new id (18 Dec 2026) */
  for (const p of Object.values(b.PRODUCTS)) if (p && p.family === from) p.family = to;

  let moved = 0;
  for (const k of ROWS) for (const r of (b[k] || [])) if (r && r.product === from) { r.product = to; moved++; }
  let tiers = 0;
  for (const code of Object.keys(b.TIER_OF || {})) {
    const t = b.TIER_OF[code];
    if (t && from in t) { t[to] = t[from]; delete t[from]; tiers++; }
  }
  console.log(`renamed ${from} to ${to}: ${moved} rows, ${tiers} customer tiers, and every map key.`);
  /* 25 Nov 2026 (review of the small lot): COST_MIN is a rule a version sets, keyed by the book's name, so a rename leaves it on the old name */
  const min = PRICING_RULES.COST_MIN || {};
  if (+min[from] > 0 && !(+min[to] > 0))
    console.log(`  NO SMALL-LOT MINIMUM: COST_MIN in engine/rules.mjs names ${from} (${min[from]}) and not ${to}, so ${to} prices off its latest lot alone until a version names it there.`);
}

const MONEY = ["sales", "purchases", "loans"];
function remove(b, id, withRows) {
  if (!b.PRODUCTS[id]) die(`${id} is not a product on this book.`);
  if (id === "salt") die("salt is the book's default: a row that names no product is salt, so it cannot be removed. See docs/PRODUCTS.md section 6.");
  const kin = Object.keys(b.PRODUCTS).filter((p) => p !== id && b.PRODUCTS[p].family === id);
  if (kin.length) die(`${id} is the first book of a family that still holds ${kin.join(", ")}: remove those first.`);
  const money = MONEY.reduce((n, k) => n + (b[k] || []).filter((r) => ((r && r.product) || "salt") === id).length, 0);
  if (money) die(`${id} has ${money} sale(s), lot(s) or loan(s). Removing it would take revenue, cost or cash out of every consolidated total; that history needs his word, and this refuses rather than guesses.`);
  const stock = rowsOf(b, id);
  if (stock && !withRows) die(`${id} has ${stock} stock row(s) (a count, self use or lost demand). Run it again with --with-rows only on his word that they go with the book.`);
  const others = Object.keys(b.PRODUCTS).filter((p) => p !== id);
  const word = (p) => new RegExp("\\b" + p + "\\b", "i");
  let notes = 0;
  for (const k of Object.keys(b.NOTES || {})) {
    const v = b.NOTES[k];
    if (!Array.isArray(v)) { if (typeof v === "string" && word(id).test(v)) die(`NOTES.${k} is one note naming ${id}: cut it by hand.`); continue; }
    const keep = [];
    for (const s of v) {
      const t = typeof s === "string" ? s : JSON.stringify(s);
      if (!word(id).test(t)) { keep.push(s); continue; }
      const also = others.filter((p) => p !== "salt" && word(p).test(t));
      if (also.length) die(`a note in NOTES.${k} names ${id} and ${also.join(", ")}: cut it by hand, so no other book's record moves.`);
      notes++;
    }
    b.NOTES[k] = keep;
  }
  let maps = 0;
  for (const k of MAPS) if (b[k] && id in b[k]) { delete b[k][id]; maps++; }
  b.PROD_ORDER = (b.PROD_ORDER || []).filter((p) => p !== id);
  let tiers = 0;
  for (const code of Object.keys(b.TIER_OF || {})) { const t = b.TIER_OF[code]; if (t && id in t) { delete t[id]; tiers++; } }
  let rows = 0;
  for (const k of ROWS) if (Array.isArray(b[k])) { const n = b[k].length; b[k] = b[k].filter((r) => ((r && r.product) || "salt") !== id); rows += n - b[k].length; }
  console.log(`removed ${id}: ${maps} map keys, PROD_ORDER, ${tiers} customer %, ${rows} stock row(s), ${notes} note(s).`);
}

function retire(b, id, on) {
  if (!b.PRODUCTS[id]) die(`${id} is not a product on this book.`);
  if (on) {
    const n = rowsOf(b, id);
    if (n) die(`${id} has ${n} row(s) on the book. Retiring it would take them out of PROD_IDS and out of every consolidated total with nothing to say so. Retiring a book that traded is a different question and needs your word on what its history should do.`);
    const o = b.PROD_OPENING[id] || {};
    if (o.qty || o.stated != null) die(`${id} carries an opening (${JSON.stringify(o)}). Clear it first, or it is a book with a position that nothing shows.`);
  }
  b.PRODUCTS[id].retired = !!on;
  console.log(`${id} is now ${on ? "RETIRED: off the switch, the Enter form, the tier grid and the parity scan, and still in the book" : "live again"}.`);
}

const a = process.argv.slice(2);
const flag = (n) => { const i = a.indexOf(n); return i < 0 ? null : (a[i + 1] || null); };

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const b = read();
  b.PRODUCTS = b.PRODUCTS || {}; b.PROD_ORDER = b.PROD_ORDER || [];
  for (const k of MAPS) b[k] = b[k] || {};

  if (a.includes("--list") || !a.length) { list(b); process.exit(0); }
  else if (a.includes("--add")) add(b, flag("--add"), flag("--name"), flag("--note"), flag("--since"), flag("--of"), flag("--variant"));
  else if (a.includes("--label")) { const i = a.indexOf("--label"); label(b, a[i + 1], a[i + 2]); }
  else if (a.includes("--rename")) { const i = a.indexOf("--rename"); rename(b, a[i + 1], a[i + 2], a.includes("--orders-done")); }
  else if (a.includes("--retire")) retire(b, flag("--retire"), true);
  else if (a.includes("--unretire")) retire(b, flag("--unretire"), false);
  else if (a.includes("--remove")) remove(b, flag("--remove"), a.includes("--with-rows"));
  else die("no command. One of --list, --add, --label, --rename, --retire, --unretire, --remove.");

  write(b);
  sync();
  console.log("book written and the master's BOOK block synced. Build and run the suite.");
}

export { rowsOf, remove, add, label, MAPS, ROWS };
