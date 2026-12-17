#!/usr/bin/env node
/* tools/book-open.mjs: OPEN A BOOK ON THE LIVE BOOK, ONCE, FROM THE CHAIN (17 Dec 2026, his pick "One-off import from GitHub" for flour).
 *
 * With the Book as the source a new product is a book edit, and a book edit is an import (docs/PRODUCTS.md section 10): git's
 * ledger/book.json is only the last export, so the version that opens a book carries its registry in git and the Book never sees it.
 * The laptop's road (`book-load.mjs --import`) needs the Book's key, which the laptop no longer keeps (rotated 10 Nov 2026). The chain
 * holds it, and holds the lock, so a dispatch of cloud-commit.yml with `open_book` does it there:
 *   1  --take <id> <file>   BEFORE the day's export: the book's registry entries as the version wrote them in git (PRODUCTS, PROD_OPENING,
 *                           COUNT_ON, PRICE_SET, COST_RULE, QUOTES, and its place in PROD_ORDER), to a file. Refused for an id the git book does
 *                           not open, for salt, and for an id that is not a plain lower-case word.
 *   2  the day's export (book-export.mjs --day): the Book compacted and written as ledger/book.json, which drops the git registry
 *   3  --put <file>         AFTER it: those entries put back on the exported book, nothing else changed, then booksync --sync. If the exported
 *                           book already opens the id the Book has it, so nothing is written and it says `held` (the step then skips the import).
 *   4  ledger.mjs, build, gate, then `book-load.mjs --import`: the Book's base becomes the export plus the new book. A tap booked after the
 *      compaction stays an open entry on top of the new base, as at every load, so nothing is lost.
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

/** the registry of one book as `book` holds it: {id, at, maps}; throws on a book that cannot be opened this way */
export function take(book, id) {
  if (!ID.test(String(id || ""))) throw new Error("a book id is a plain lower-case word");
  if (id === "salt") throw new Error("salt is the original book and is never opened");
  if (!book || !book.PRODUCTS || !book.PRODUCTS[id]) throw new Error(id + " is not a book in git's ledger/book.json: open it in a version first (tools/product.mjs --add)");
  const at = (book.PROD_ORDER || []).indexOf(id);
  if (at < 0) throw new Error(id + " is not in PROD_ORDER");
  const maps = {};
  for (const k of OPEN_MAPS) if (book[k] && Object.hasOwn(book[k], id)) maps[k] = book[k][id];
  return { id, at, maps };
}

/** `book` with the taken registry put back, and nothing else changed; {book, held} where held means the book already opens it */
export function put(book, reg) {
  if (!reg || !ID.test(String(reg.id || "")) || !reg.maps || !reg.maps.PRODUCTS) throw new Error("not a taken registry");
  if (book.PRODUCTS && book.PRODUCTS[reg.id]) return { book, held: true };
  const out = { ...book };
  for (const k of OPEN_MAPS) if (Object.hasOwn(reg.maps, k)) out[k] = { ...(book[k] || {}), [reg.id]: reg.maps[k] };
  const order = (book.PROD_ORDER || []).filter((p) => p !== reg.id);
  order.splice(Math.min(reg.at, order.length), 0, reg.id);
  if (order[0] !== "salt") throw new Error("salt leads PROD_ORDER");
  out.PROD_ORDER = order;
  return { book: out, held: false };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const a = process.argv.slice(2);
  try {
    if (a[0] === "--take" && a[1] && a[2]) {
      const reg = take(JSON.parse(readFileSync(BOOK, "utf8")), a[1]);
      writeFileSync(a[2], JSON.stringify(reg));
      console.log("took " + reg.id + ": " + Object.keys(reg.maps).join(", ") + " and PROD_ORDER at " + reg.at);
    } else if (a[0] === "--put" && a[1]) {
      const reg = JSON.parse(readFileSync(a[1], "utf8"));
      const r = put(JSON.parse(readFileSync(BOOK, "utf8")), reg);
      if (r.held) { console.log("held: the Book already opens " + reg.id + ", nothing written"); process.exit(0); }
      writeBookFile(r.book, BOOK);
      execFileSync(process.execPath, [resolve(REPO, "tools", "booksync.mjs"), "--sync"], { stdio: "inherit" });
      console.log("put " + reg.id + " back on the exported book: " + Object.keys(reg.maps).join(", ") + " and PROD_ORDER");
    } else {
      console.error("usage: node tools/book-open.mjs --take <id> <file> | --put <file>");
      process.exit(2);
    }
  } catch (e) { console.error("REFUSED: " + (e && e.message || e)); process.exit(1); }
}
