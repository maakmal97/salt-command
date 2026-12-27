#!/usr/bin/env node
/* tools/book-open.mjs: OPEN A BOOK ON THE LIVE BOOK, ONCE, FROM THE CHAIN.
 *
 * With the Book as the source a new product is a book edit, and a book edit is an import (docs/PRODUCTS.md section 10): git's
 * ledger/book.json is only the last export, so the version that opens a book carries its registry in git and the Book never sees it.
 * The laptop's road (`book-load.mjs --import`) needs the Book's key, which the laptop no longer keeps. The chain
 * holds it, and holds the lock, so a dispatch of cloud-commit.yml with `open_book` does it there:
 *   1  --take <id> <file>   BEFORE the day's export: the book's registry entries as the version wrote them in git (PRODUCTS, PROD_OPENING,
 *                           COUNT_ON, PRICE_SET, COST_RULE, QUOTES, and its place in PROD_ORDER), to a file. Refused for an id the git book does
 *                           not open, for salt, and for an id that is not a plain lower-case word.
 *   2  the day's export (book-export.mjs --day): the Book compacted and written as ledger/book.json, which drops the git registry
 *   3  --put <file>         AFTER it: those entries put back on the exported book, nothing else changed, then booksync --sync. If the exported
 *                           book already opens the id the Book has it, so nothing is written and it says `held` (the step then skips the import).
 *                           Where git's version words it differently (its name or its note, SAY_KEYS), those words are
 *                           carried onto the exported book and nothing else of it, so the same dispatch renames a book the Book holds.
 *   4  --check-base         BEFORE the put: the Book's BASE (no open entries) read again and held against the export on disk. The export is the
 *                           view, base and open entries; a tap booked between the compaction and the export's fetch is in the file and still open
 *                           on the Book, so importing it as the base would book it twice. Any difference refuses, by
 *                           key name only, and nothing is imported: dispatch again.
 *   5  ledger.mjs, build, gate, then `book-load.mjs --import`: the Book's base becomes the export plus the new book. A tap booked after the
 *      check stays an open entry on top of the new base, as at every load, so nothing is lost. The workflow commits the export and the
 *      opened book once, after the import, so a failure before it leaves git's registry where --take finds it.
 *      --check-still <file>  straight before the import of a list that corrects rows (tools/book-fix.mjs): the Book's VIEW held against
 *                           the export's own copy. The base cannot show a tap booked since, which stays an open entry; the view does, and a tap on
 *                           a row the list corrects would stick or count twice on the new base.
 * Every write is the book's own renderer. The log says the id and the keys, never a row. */
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { writeBookFile } from "./booksync.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BOOK = process.env.SALT_BOOK || resolve(REPO, "ledger", "book.json");
export const OPEN_MAPS = ["PRODUCTS", "PROD_OPENING", "COUNT_ON", "PRICE_SET", "COST_RULE", "QUOTES"];
const ID = /^[a-z]{2,16}$/;
const SAY_KEYS = ["name", "note"];

/** the registry of one book as `book` holds it: {id, at, maps}; throws on a book that cannot be opened this way */
export function take(book, id) {
  if (!ID.test(String(id || ""))) throw new Error("a book id is a plain lower-case word");
  if (id === "salt") throw new Error("salt is the original book and is never opened");
  if (!book || !book.PRODUCTS || !book.PRODUCTS[id]) throw new Error(id + " is not a book in git's ledger/book.json: open it in a version first (tools/product.mjs --add)");
  const at = (book.PROD_ORDER || []).indexOf(id);
  if (at < 0) throw new Error(id + " is not in PROD_ORDER");
  const maps = {};
  for (const k of OPEN_MAPS) if (book[k] && Object.hasOwn(book[k], id)) maps[k] = book[k][id];
  /* a book that opens a family's next variant also carries its family's names, since labelling the first
     variant renames a book the Book already holds (rice to "Rice Black 200"); only KIN_KEYS of each, nothing that prices or holds a row */
  const fam = book.PRODUCTS[id].family, kin = {};
  if (fam && fam !== id && !(book.PRODUCTS[fam] && book.PRODUCTS[fam].family === fam))
    throw new Error(id + " names the family " + fam + ", whose first book does not name itself: label it first (tools/product.mjs --label " + fam + ")");
  if (fam) for (const q of Object.keys(book.PRODUCTS)) if (q !== id && book.PRODUCTS[q] && book.PRODUCTS[q].family === fam)
    kin[q] = Object.fromEntries(KIN_KEYS.filter((k) => Object.hasOwn(book.PRODUCTS[q], k)).map((k) => [k, book.PRODUCTS[q][k]]));
  return Object.keys(kin).length ? { id, at, maps, kin } : { id, at, maps };
}
export const KIN_KEYS = ["name", "family", "variant"];

/** `book` with the taken registry put back, and nothing else changed; {book, held} where held means the book already opens it; {said} the words git
 *  changed on a book it already opens, carried and nothing else */
export function put(book, reg) {
  if (!reg || !ID.test(String(reg.id || "")) || !reg.maps || !reg.maps.PRODUCTS) throw new Error("not a taken registry");
  const has = book.PRODUCTS && book.PRODUCTS[reg.id], said = has ? SAY_KEYS.filter((k) => Object.hasOwn(reg.maps.PRODUCTS, k) && has[k] !== reg.maps.PRODUCTS[k]) : [];
  if (said.length) return { book: { ...book, PRODUCTS: { ...book.PRODUCTS, [reg.id]: { ...has, ...Object.fromEntries(said.map((k) => [k, reg.maps.PRODUCTS[k]])) } } }, held: false, said };
  if (book.PRODUCTS && book.PRODUCTS[reg.id]) return { book, held: true };
  const out = { ...book };
  for (const k of OPEN_MAPS) if (Object.hasOwn(reg.maps, k)) out[k] = { ...(book[k] || {}), [reg.id]: reg.maps[k] };
  const order = (book.PROD_ORDER || []).filter((p) => p !== reg.id);
  order.splice(Math.min(reg.at, order.length), 0, reg.id);
  if (order[0] !== "salt") throw new Error("salt leads PROD_ORDER");
  out.PROD_ORDER = order;
  /* the family's other books take their names and family from git, and nothing else of theirs moves */
  if (reg.kin) for (const [q, f] of Object.entries(reg.kin)) {
    if (!(book.PRODUCTS || {})[q]) throw new Error(q + ", of " + reg.id + "'s family, is not a book on the Book");
    const keep = { ...book.PRODUCTS[q] };
    for (const k of KIN_KEYS) if (Object.hasOwn(f, k)) keep[k] = f[k];
    out.PRODUCTS[q] = keep;
  }
  return { book: out, held: false };
}

/* a value with its keys sorted and every list read as a set of its members (the Book keeps no row order), for comparing two books */
const canon = (v) => Array.isArray(v) ? JSON.stringify(v.map(canon).sort())
  : v && typeof v === "object" ? "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + canon(v[k])).join(",") + "}" : JSON.stringify(v);
/** the book keys on which `a` and `b` differ, names only */
export function differs(a, b) {
  return [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].filter((k) => canon((a || {})[k]) !== canon((b || {})[k])).sort();
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const a = process.argv.slice(2);
  try {
    if (a[0] === "--take" && a[1] && a[2]) {
      const reg = take(JSON.parse(readFileSync(BOOK, "utf8")), a[1]);
      writeFileSync(a[2], JSON.stringify(reg));
      console.log("took " + reg.id + ": " + Object.keys(reg.maps).join(", ") + " and PROD_ORDER at " + reg.at);
    } else if (a[0] === "--check-base" || (a[0] === "--check-still" && a[1])) {
      const still = a[0] === "--check-still";
      await import("./cloudflare.mjs");
      const { fetchBookSource } = await import("./book-source.mjs");
      const base = process.env.SALT_BASE || "https://salt-command.qyts8mh72kyg.workers.dev";
      const got = await fetchBookSource(base, process.env, { view: still });
      if (got.error) throw new Error("the Book's " + (still ? "view" : "base") + " was not read: " + got.error);
      const d = differs(got.book, JSON.parse(readFileSync(still ? a[1] : BOOK, "utf8")));
      if (d.length && still) throw new Error("the Book moved while the run worked, so nothing is imported; dispatch again. Keys: " + d.join(", "));
      if (d.length) throw new Error("the Book's base is not the export (an entry was booked while it ran), so nothing is imported; dispatch again. Keys: " + d.join(", "));
      console.log(still ? "nothing was booked while the run worked" : "the Book's base is the export: nothing open in between");
    } else if (a[0] === "--put" && a[1]) {
      const reg = JSON.parse(readFileSync(a[1], "utf8"));
      const r = put(JSON.parse(readFileSync(BOOK, "utf8")), reg);
      if (r.held) { console.log("held: the Book already opens " + reg.id + ", nothing written"); process.exit(0); }
      writeBookFile(r.book, BOOK);
      execFileSync(process.execPath, [resolve(REPO, "tools", "booksync.mjs"), "--sync"], { stdio: "inherit" });
      if (r.said) { console.log("reworded " + reg.id + " on the exported book: " + r.said.join(", ")); process.exit(0); }
      console.log("put " + reg.id + " back on the exported book: " + Object.keys(reg.maps).join(", ") + " and PROD_ORDER" + (reg.kin ? "; its family's names on " + Object.keys(reg.kin).join(", ") : ""));
    } else {
      console.error("usage: node tools/book-open.mjs --take <id> <file> | --check-base | --check-still <file> | --put <file>");
      process.exit(2);
    }
  } catch (e) { console.error("REFUSED: " + (e && e.message || e)); process.exit(1); }
}
