/* engine/oneoff.mjs: A PRICE HE TYPES OUTSIDE THE BAND IS ASKED ONCE, THEN STANDS AS A MARKED ONE-OFF. On a book whose pricing rule carries a band, a goods total he types at Accept, in an offer or in an amendment
 * of an agreed order that is under the Floor or over the Ceiling at its size is refused once, saying by how much and what it means in figures;
 * sent again with his reason it goes through as any Accept or amendment does, and the sale's ROW carries `oneOff: {why, side, by}`, the mark the
 * evidence readers leave out (their usual, the suggested %). EVERY BOOK
 * takes the under side the same way, asked once and then marked with his reason; only a book with a band has a Ceiling to ask about.
 *
 * The reason is HIS text about HIS order. It lives on the entry, the draft, the ledger row and his own roads; nothing here is sent to the site,
 * and no customer's view of an order or statement names it.
 *
 * PURE, and it imports only the one loader, engine/wasm.mjs (R5), so the taps (engine/stages.mjs), the drafter (src/drafter.js) and the booking law (engine/apply.mjs, which must
 * not reach the drafter) read one copy. It is NOT in tools/engine.mjs's list, so the master's ENGINE block does not carry it, and nothing under
 * stmt/ imports it. It prices nothing: the Floor and the Ceiling are handed in (the drafter's floorFor and bandFor). */
import { switched, callRust } from "./wasm.mjs";
const rm = (n) => (Math.abs(n - Math.round(n)) < 0.005 ? String(Math.round(n)) : (+n).toFixed(2));

/* a reason is one line of his, 3 to 120 characters once trimmed; no < or > (a note on this book can be drawn as markup) and no control character */
export const ONE_OFF_BAD = "the reason is one line of 3 to 120 characters, with no < or >";
const lineOk = (t) => typeof t === "string" && t === t.trim() && t.length >= 3 && t.length <= 120 && !/[<>\u0000-\u001f\u007f\u2028\u2029]/.test(t);
/** The reason a request carries: { why: null } with none, { why } trimmed, or { error } for anything that is not one. */
function reasonOf(b) {
  if (!b || b.oneOff === undefined || b.oneOff === null) return { why: null };
  const t = typeof b.oneOff === "string" ? b.oneOff.trim() : null;
  return lineOk(t) ? { why: t } : { error: ONE_OFF_BAD };
}

/** Where a goods total sits against the band at its size: null inside it, or with no Floor known AT the size (`fl` is floorFor's answer); else
 *  { side, by, floor, ceiling }, amount to 2 dp. A book with no band (`band` null) has a Floor and no Ceiling, so only its under side is asked. */
function outsideBand(total, fl, band) {
  if (!fl || !fl.exact || typeof total !== "number" || !Number.isFinite(total)) return null;
  const floor = +(+fl.floor).toFixed(2), ceiling = band && Number.isFinite(+band.ceiling) && +band.ceiling > 0 ? +(+band.ceiling).toFixed(2) : null;
  if (total < floor - 0.005) return { side: "under", by: +(floor - total).toFixed(2), floor, ceiling };
  if (ceiling != null && total > ceiling + 0.005) return { side: "over", by: +(total - ceiling).toFixed(2), floor, ceiling };
  return null;
}
/** The refusal that asks: by how much, and what it means in figures. `underFloor` stays on the under side, for the readers that knew it.
 *  A partner's own figure is held to his partner price at every size (the drafter's heldFor, `fl.held` "partner"),
 *  and the words name it. Under it is a loss only where the figure is also under what the order costs (`fl.cost`, COGS at the size, which at 12.5
 *  units is his price itself), and then the words say the loss. `floor` stays the Floor itself and his figure is `held`.
 *  A partner's order for a friend, on his -R account from the scheme's friend day, is held to the middle price
 *  (`fl.held` "friend", the Median Price at its size, a stated board's own price), named "their friend price" the same way. */
function bandRefusal(out, fl, qty) {
  const partner = out.side === "under" && !!fl && !!heldWords(fl.held) ? fl.held : null;
  const typed = +(out.floor - out.by).toFixed(2);
  const loss = partner && typeof fl.cost === "number" && Number.isFinite(fl.cost) && typed < fl.cost - 0.005 ? +(fl.cost - typed).toFixed(2) : null;
  const error = partner
    ? rm(out.by) + " under " + heldWords(partner) + " of " + rm(out.floor) + " at " + qty + " unit" + (loss != null ? ": a loss of " + rm(loss) + " on this order" : "") + ". Give a reason and it stands as a one-off."
    : out.side === "under"
    ? rm(out.by) + " under the Floor of " + rm(out.floor) + " at " + qty + " unit" + (fl && fl.on ? ", which stands on " + fl.on : ": a loss of " + rm(out.by) + " on this order") + ". Give a reason and it stands as a one-off."
    : rm(out.by) + " over the Ceiling of " + rm(out.ceiling) + " at " + qty + " unit. Give a reason and it stands as a one-off.";
  const r = Object.assign({ ok: false, status: 409 }, out.side === "under" ? { underFloor: true, floor: { rm: fl.floor, at: fl.at, exact: fl.exact } } : {},
    partner ? { floor: { rm: fl.trueFloor != null ? fl.trueFloor : fl.floor, at: fl.at, exact: fl.exact }, held: { rm: out.floor, mark: partner, under: true } } : {},
    { outside: { side: out.side, by: out.by, floor: out.floor, ceiling: out.ceiling }, error });
  /* Fable's re-check: `underFloor` rides only on an ask under the Floor itself, never on one under his partner price and over the Floor */
  if (partner && !(typed < (fl.trueFloor != null ? fl.trueFloor : fl.floor) - 0.005)) delete r.underFloor;
  return r;
}

/** The mark a row carries, and whether a value is one: exactly why, side and by. */
const markOf = (out, why) => ({ why, side: out.side, by: out.by });
const markOk = (m) => !!m && typeof m === "object" && !Array.isArray(m) && Object.keys(m).sort().join() === "by,side,why"
  && lineOk(m.why) && (m.side === "under" || m.side === "over") && typeof m.by === "number" && Number.isFinite(m.by) && m.by > 0 && m.by <= 1000000;
/** The words a held mark names: "partner" his partner price, "friend" the middle price a partner's order for a friend is held to; null for the Floor itself. The one copy the refusals and the one-off line read. */
const heldWords = (mark) => (mark === "partner" ? "their partner price" : mark === "friend" ? "their friend price" : null);
/** The line the Approve card and his yes's digest carry beside the row. `held` is the drafter's heldFor mark for the row's account at its size:
 *  "partner" names his partner price on the under side, "friend" the friend price. */
const oneOffFlag = (m, held) => "One-off: " + rm(m.by) + (m.side === "under" ? (heldWords(held) ? " under " + heldWords(held) : " under the Floor") : " over the Ceiling") + ", his reason: " + m.why.replace(/[.]+$/, "") + ".";
export const ONE_OFF_CLEARED = "No longer outside its price, so the one-off mark comes off this row.";

/* R5 of docs/plan-engine-rust.html: each export answered under the switch of engine/wasm.mjs, group A, by its twin in
   engine-rs/src/group_a.rs. Unset, the switch is js and the bodies above are the only ones that run; at both the Rust body runs on a
   copy and what each prints is compared. The bodies keep their names, so a call inside this file stays JavaScript. */
const A = (name, js) => switched("A", "oneoff." + name, js, (...args) => callRust("oneoff." + name, args), { leaves: true });
const reasonOfA = A("reasonOf", reasonOf), outsideBandA = A("outsideBand", outsideBand), bandRefusalA = A("bandRefusal", bandRefusal),
  markOfA = A("markOf", markOf), markOkA = A("markOk", markOk), heldWordsA = A("heldWords", heldWords), oneOffFlagA = A("oneOffFlag", oneOffFlag);
export { reasonOfA as reasonOf, outsideBandA as outsideBand, bandRefusalA as bandRefusal, markOfA as markOf, markOkA as markOk, heldWordsA as heldWords,
  oneOffFlagA as oneOffFlag };
