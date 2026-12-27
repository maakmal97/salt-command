/* stmt/marks.js: THE MARKS, AS MARKUP. Lifted word for word out of stmt/page.js, which hands them on, so the Desk's Worker can draw a live
 * statement with the same marks (src/ob/marks.js, the generated copy: tools/ordersync.mjs) without carrying the whole page. */
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* ---- THE PRODUCT IS A MARK, NOT A WORD ---------------
 * "The products are only written as a symbol, the golden cube outline as salt and another one,
 * golden water droplet outline as well for oil." So nothing customer-facing names a product: a
 * cube outline for the one and a droplet outline for the other, both in brass, both drawn here
 * and nothing loaded. It is the same rule as the tier's mark: the customer holds the
 * thing, and the page shows the thing rather than saying what it is called.
 *
 * A PRODUCT WITH NO MARK GETS THE RING, not a blank: a third product added to the book without a
 * symbol would otherwise draw nothing at all, which reads as a fault rather than as an omission. */
export const PSYM = {
  salt: 'M12 2.6 L20.6 7.3 L20.6 16.7 L12 21.4 L3.4 16.7 L3.4 7.3 Z M12 12 L20.6 7.3 M12 12 L3.4 7.3 M12 12 L12 21.4',
  oil: 'M12 2.6 C12 2.6 20 8.6 20 13.4 A8 8 0 0 1 4 13.4 C4 8.6 12 2.6 12 2.6 Z',
  /* A rhombus for the one and a seamed capsule for the other, the owner's choice,
     drawn in the same hairline stroke as the cube and the droplet. The capsule carries its seam
     for the reason the cube carries its three inner edges: without it a stadium is a shape and
     with it it is a thing. Neither is literal, and neither is a word.
     EVERY MARK FILLS THE SAME SQUARE, 2.6 to 21.4 about the centre (12, 12), so the
     row reads as one set: the rhombus is square, the droplet round, the capsule
     on the diagonal (a level one is twice as wide as it is tall), the ring large. The
     capsule's ends are written a hair under half their chord, which a browser scales up to it, so each is an exact
     semicircle through its rounded ends and the capsule meets the square's sides. */
  candy: 'M12 2.6 L21.4 12 L12 21.4 L2.6 12 Z',
  rice: 'M12.84 19.64 L19.64 12.84 A5.99 5.99 0 0 0 11.16 4.36 L4.36 11.16 A5.99 5.99 0 0 0 12.84 19.64 Z M7.76 7.76 L16.24 16.24',
  /* the book keyed gas is a twelve-point starburst, an explosion, the owner's choice.
     It fills the same square (2.6 to 21.4 about the centre). */
  gas: 'M12 2.6 L13.99 4.56 L16.7 3.86 L17.44 6.56 L20.14 7.3 L19.44 10.01 L21.4 12 L19.44 13.99 L20.14 16.7 L17.44 17.44 L16.7 20.14 L13.99 19.44 L12 21.4 L10.01 19.44 L7.3 20.14 L6.56 17.44 L3.86 16.7 L4.56 13.99 L2.6 12 L4.56 10.01 L3.86 7.3 L6.56 6.56 L7.3 3.86 L10.01 4.56 Z',
  /* a flour sack, tied at the neck with its two ears standing above the tie, the same
     square (2.6 to 21.4 about the centre). */
  flour: 'M9 6.6 L7.6 2.6 L12 4.6 L16.4 2.6 L15 6.6 C19.4 8.8 21.4 13.6 21.4 17.2 C21.4 20 18.6 21.4 12 21.4 C5.4 21.4 2.6 20 2.6 17.2 C2.6 13.6 4.6 8.8 9 6.6 Z M9 6.6 L15 6.6',
  /* a round smiley, the same square (2.6 to 21.4 about the centre). The face
     is drawn clockwise and its two eyes and its grin the other way round, so a filled coin cuts them out of the face (the grin
     a curve, not an arc of an ellipse). Each
     eye stands clear of the face's edge by more than the hairline mark's stroke (Fable's review M1: at r 1.45 the stroked eye met the rim). */
  happy: 'M2.6 12 A9.4 9.4 0 0 1 21.4 12 A9.4 9.4 0 0 1 2.6 12 Z M6.2 7.1 A1.1 1.1 0 0 0 8.4 7.1 A1.1 1.1 0 0 0 6.2 7.1 Z M15.6 7.1 A1.1 1.1 0 0 0 17.8 7.1 A1.1 1.1 0 0 0 15.6 7.1 Z M7.4 17 C7.4 20.33 16.6 20.33 16.6 17 Z'
};
export const RING = 'M12 3.4 A8.6 8.6 0 1 1 11.99 3.4 Z';
/* A CONTROL STILL NEEDS A NAME, and the name is the SHAPE, never the product. A button holding
   only a decorative mark is unusable with a screen reader; an aria-label naming the product would
   put the word back for exactly the readers who cannot see that it was taken away. The shape is
   what is on the screen, so saying it aloud gives away no more than looking does. */
export const PSHAPE = { salt: "Cube", oil: "Droplet", candy: "Lozenge", rice: "Capsule", gas: "Starburst", flour: "Sack", happy: "Grin", _: "Ring" };
/* NO MARK CARRIES A LETTER OR A FIGURE: each book is its shape alone, drawn the
   same wherever it stands. A product with no mark keeps the Ring, and the aria stays the shape. */
/* ---- A BOOK MAY HAVE VARIANTS (rice: Black 200 and Jelly 100, ricejelly). Each variant is a book of
   its own on the Desk, with its own cost, price, stock and ledger; here it is drawn as its family's mark, the same shape and hue
   (PFAM: the variant's book to its family's), and it is that mark's ELEMENT, its name inside it, word and number, so
   two variants are never two identical marks (PVAR: the words a customer reads, never the family's word, which stays the mark). A reader hears the shape and the
   name. The Desk's registry is the source (ledger/book.json PRODUCTS[id].family and .variant, tools/product.mjs --of --variant); the suite
   holds these two to it. */
export const PFAM = { ricejelly: "rice" };
/* Happy, the seventh book; Fable's review M2: A LIVE STATEMENT LINE'S BOOK IS ITS PLACE IN THIS LIST (data-b), WHICH ONLY EVER GROWS.
   It was the marks then the variants, so a new mark moved every variant's place, and a page and a statement a run apart read Jelly 100's lines as
   the new book's. A new book, mark or variant, goes at the end; the suite holds it to PSYM and PFAM both ways and holds every place it had.
   tools/make_statements.mjs writes it and the page's BOOKIX reads it. */
export const BOOK_INDEX = Object.freeze(["salt", "oil", "candy", "rice", "gas", "flour", "ricejelly", "happy"]);
export const PVAR = { rice: "Black 200", ricejelly: "Jelly 100" };
export const famOf = (k) => (Object.hasOwn(PFAM, k) ? PFAM[k] : k);
/** a variant's name, the words beside its mark; "" for a book with none */
export const pvarOf = (product) => { const k = String(product || "").toLowerCase(); return Object.hasOwn(PVAR, k) ? PVAR[k] : ""; };
/* HIS WORD ("the v in pill, with tiny superscript and subscript"): A VARIANT'S MARK IS ITS FAMILY'S OWN COIN, the capsule
   as every rice coin, with its word as a superscript at the top left and its number as a subscript at the bottom right, never words beside it (which first drew it as an element of the periodic table). Ambient's element thumb (amb-thumb--element, 0.7.63) draws it; it is
   56px or more (the word and number need the capsule's free corners), so a 36px or 44px coin of a variant is drawn at 56. In a sentence the 20px mark
   carries the same word and number as a superscript and a subscript (markLead, markHtml). "Black 200" is { word: "Black", num: "200" }. */
export const pvarParts = (v) => { const m = /^(.*[^ ])[ ]+([0-9][0-9.,]*)$/.exec(String(v || "")); return m ? { word: m[1], num: m[2] } : { word: String(v || ""), num: "" }; };
/* THE SHORT MONTHS, NAMED ONCE. Node and every browser write "Sept" for September in en-GB, and
   the house writes Sep: the page, his page, the statement and the price list all read the month from here. */
export const MON3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** The mark for a product, as SVG source. `px` is the drawn size, 20 and over; the stroke stays
 *  hairline. The page's psym is its twin. */
export function psymSvg(product, px) {
  const d = PSYM[famOf(String(product || "").toLowerCase())] || RING;
  return '<svg class="psym" viewBox="0 0 24 24" width="' + px + '" height="' + px + '" aria-hidden="true" focusable="false">'
    + '<path d="' + d + '" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"/>'
    + "</svg>";
}
/** IN A CARD THE MARK IS A BUTTON WITH ITS CAPTION UNDER IT: the size in words, "2.5 units", drawn, and
 *  a reader told the shape and the size once (`.sr`). No shape word is drawn (the mark stands alone).
 *  The statement's lines are cards too; the page's mtile is its twin. */
export function mtileSvg(product, said, px) {
  const v = pvarOf(product);   /* a variant is its family's coin, its word and number in its corners, its name told to a reader, never in the caption */
  return '<span class="mtile"><span class="sr">' + esc(PSHAPE[famOf(String(product || "").toLowerCase())] || PSHAPE._) + (v ? " " + esc(v) + "," : "") + " " + esc(said)
    + "</span>" + (v ? markThumbHtml(product, "md") : psymSvg(product, px || 28)) + '<span class="mq" aria-hidden="true">' + esc(said) + "</span></span>";
}

/** THE MARK AS THE SYSTEM'S THUMB, as markup, for a document that runs no script (the live
 *  statement's lines). The book's hue is its index in PSYM's order less the Ring (amb-kind-N), the shape in ink, as the
 *  page's markThumb draws it; the shape is named by whatever holds it (an .amb-vh), never by a product word. */
export function markThumbHtml(product, size) {
  const k = famOf(String(product || "").toLowerCase()), b = Object.keys(PSYM).filter((x) => x !== "_").indexOf(k);   /* a variant is its family's mark and hue */
  const v = pvarOf(product);
  if (v) {   /* a variant is its family's coin, its word a superscript and its number a subscript */
    const e = pvarParts(v), z = size === "sm" || size === "md" ? "" : size;
    return '<span class="amb-thumb amb-thumb--ring amb-thumb--element' + (z ? " amb-thumb--" + z : "") + (b >= 0 && b < 6 ? " amb-kind-" + (b + 1) : "")
      + '" aria-hidden="true"><span class="amb-thumb__corner">' + esc(e.word) + '</span><svg class="amb-thumb__shape" viewBox="0 0 24 24" focusable="false"><path d="' + (PSYM[k] || RING) + '"/>'
      + "</svg>" + (e.num ? '<span class="amb-thumb__foot">' + esc(e.num) + "</span>" : "") + "</span>";   /* every variant's name carries its number (tools/product.mjs) */
  }
  return '<span class="amb-thumb amb-thumb--ring amb-thumb--mark' + (size ? " amb-thumb--" + size : "") + (b >= 0 && b < 6 ? " amb-kind-" + (b + 1) : "")
    + '" aria-hidden="true"><svg class="amb-thumb__shape" viewBox="0 0 24 24" focusable="false"><path d="' + (PSYM[k] || RING) + '"/>'
    + "</svg></span>";
}
