/* engine/book-inputs.mjs: the pricing snapshot of a book alone, with no page. Written in engine-rs/src/port/book_inputs.rs, asked here
 * (engine/wasm.mjs). WHERE IT MUST NOT RUN: inside the Book's own request, which it would hold for its whole length. */
import { faces } from "./wasm.mjs";
export const { DEFAULT_PROD, inputsFromBook, klToday, pricingDiffer, pricingFromBook } = faces("book-inputs");
