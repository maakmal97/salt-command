/* stmt/books.js: A BOOK CUSTOMERS SEE, OR DO NOT ("I will need a build where I can turn a book on or off, so that whether
 * customer can see them or not. For now, I want to set Happy, which is to be renamed to Smiley, to off. Everything else stays on").
 *
 * KV `books:off` on the Counter's store holds {off: [ids], at}, written by /all/maker/books (stmt/maker.js) from his switches under Shop's Now and
 * always whole, so two taps close together never merge a stale half. Never written, or not whole, it reads as BOOKS_OFF_FIRST, his word of the day
 * it shipped. While a book is off:
 *  - every answer that opens or re-reads an account carries `off` (stmt/worker.js), and the page cuts the book out of the price list, the books
 *    coming back, Order again and the associate's card (stmt/page.js booksCut); /account/stamp carries it too, so an open page follows on its poll;
 *  - their group orders on it are left out, but one they already joined;
 *  - an order, a change to an order or a join a customer sends for it is refused `bookOff` (stmt/orders.js decidePlace), which a page opened before
 *    his tap meets. An order he places for them is not: he sells what he likes.
 * What they already ordered, and their statement, stay as they are. The list is ids alone: it names nobody and prices nothing. */
import { QUOTE_BOOKS } from "./quotes.js";

export const BOOKS_OFF_KEY = "books:off";
export const BOOKS_OFF_FIRST = Object.freeze(["happy"]);

const whole = (list) => Array.isArray(list) && list.every((b) => QUOTE_BOOKS.includes(b)) && new Set(list).size === list.length;
/** The books off in a stored value, in the list's own order. */
export function offOf(v) {
  const list = v && typeof v === "object" && whole(v.off) ? v.off : BOOKS_OFF_FIRST;
  return QUOTE_BOOKS.filter((b) => list.includes(b));
}
/** A POST's body, {off: [ids]} and nothing else: {off} in the list's order, or {error}. */
export function checkOff(body) {
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length !== 1 || !whole(body.off))
    return { error: "Send only off, the books customers do not see, each once." };
  return { off: QUOTE_BOOKS.filter((b) => body.off.includes(b)) };
}
/** The books off now, or null where the store cannot be read: nothing is hidden or refused on a guess. */
export async function booksOff(env) {
  try { return env && env.STMT ? offOf(await env.STMT.get(BOOKS_OFF_KEY, "json")) : null; }
  catch (e) { return null; }
}
