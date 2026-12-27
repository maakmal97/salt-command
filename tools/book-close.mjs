#!/usr/bin/env node
/* tools/book-close.mjs: TAKE A BOOK OUT OF THE LIVE BOOK, ONCE, FROM THE CHAIN.
 *
 * The other half of tools/book-open.mjs. With the Book as the source, git's ledger/book.json is only the last export, so a product taken out
 * in a version comes back with the next one. A dispatch of cloud-commit.yml with `close_book: <id>` takes it out where it is held, by the
 * road `open_book` opened (tools/book-open.mjs says why each step):
 *   1  the day's export (book-export.mjs --day): the Book compacted and written as ledger/book.json
 *   2  book-open.mjs --check-base: the Book's base is that export, nothing booked in between, else refuse and dispatch again
 *   3  book-close.mjs --apply <id>: the book's registry and its settled loans off the export, then booksync --sync; `held` when it is not there
 *   4  ledger.mjs, build, gate, book-open.mjs --check-still, book-load.mjs --import, one commit
 * It is dispatched BEFORE the version that takes the book out of the code: the code reads a Book without the book, and not the other way about.
 *
 * WHAT IT TAKES is what tools/product.mjs --remove takes, by that function, and one thing more: a loan of the book's units, in kind, settled,
 * with no money on it and every unit back. Such a loan moves no figure once it is gone. A sale, a lot, a loan still open or with money on it,
 * and a count, self use or lost demand each refuse, and so does anything of the book's left behind: nothing is written in part.
 * The log says the id, the rids and the keys, never a figure or a party. */
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { writeBookFile } from "./booksync.mjs";
import { remove } from "./product.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BOOK = process.env.SALT_BOOK || resolve(REPO, "ledger", "book.json");
const ID = /^[a-z]{2,16}$/;

/** a loan of units, in kind, that is over: settled, no money either way, and every unit back */
export function over(l) {
  const back = (l.repaid || []).reduce((n, r) => n + (+r.kg || 0), 0);
  return l.status === "settled" && !(+l.valueRM) && !(l.repaid || []).some((r) => +r.rm) && +l.valueKg > 0 && Math.abs(back - l.valueKg) < 1e-6;
}

/* where `id` still stands in a book: as a key, or as a whole value */
function left(v, id, at = "") {
  if (v === id) return [at];
  if (Array.isArray(v)) return v.flatMap((x) => left(x, id, at));
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => (k === id ? [at || k] : left(x, id, at || k)));
  return [];
}

/** `book` with the book `id` taken out, and the rids of the loans that went with it; {held} where it is not there. Throws on a book that holds more than that */
export function close(book, id) {
  if (!ID.test(String(id || ""))) throw new Error("a book id is a plain lower-case word");
  if (id === "salt") throw new Error("salt is the original book and is never closed");
  if (!book || !book.PRODUCTS) throw new Error("not a book");
  if (!Object.hasOwn(book.PRODUCTS, id)) {
    const l = left(book, id);
    if (l.length) throw new Error(id + " is not a product, and still stands in " + [...new Set(l)].join(", "));
    return { book, held: true, loans: [] };
  }
  const out = JSON.parse(JSON.stringify(book)), its = (out.loans || []).filter((l) => l && l.product === id), open = its.filter((l) => !over(l));
  if (open.length) throw new Error(open.map((l) => l.rid).join(", ") + " is a loan of " + id + " that is open or has money on it");
  if (its.length) out.loans = out.loans.filter((l) => !its.includes(l));
  remove(out, id, false);
  const l = left(out, id);
  if (l.length) throw new Error(id + " still stands in " + [...new Set(l)].join(", "));
  return { book: out, held: false, loans: its.map((x) => x.rid) };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const a = process.argv.slice(2);
  try {
    if ((a[0] !== "--apply" && a[0] !== "--dry") || !a[1]) { console.error("usage: node tools/book-close.mjs --apply <id> | --dry <id>"); process.exit(2); }
    const r = close(JSON.parse(readFileSync(BOOK, "utf8")), a[1]);
    if (r.held) { console.log("held: the Book holds no " + a[1] + ", nothing written"); process.exit(0); }
    const said = a[1] + (r.loans.length ? " and its settled loans " + r.loans.join(", ") : "");
    if (a[0] === "--dry") { console.log("would close " + said); process.exit(0); }
    writeBookFile(r.book, BOOK);
    execFileSync(process.execPath, [resolve(REPO, "tools", "booksync.mjs"), "--sync"], { stdio: "inherit" });
    console.log("closed " + said);
  } catch (e) { console.error("REFUSED: " + (e && e.message || e)); process.exit(1); }
}
