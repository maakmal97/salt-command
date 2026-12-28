/* R9a's landing notes and pull request body. node mk.mjs : writes notes.json and pr.md beside this file. Places to fill: {{A}} its version, {{ADAY}} its day */
import fs from "node:fs"; const D = new URL(".", import.meta.url).pathname;
const notes = {
  t: "THE RUST ENGINE AS IT WILL STAY, STILL CHECKED BY THE OLD ONE",
  n: [
    "<b>THE ENGINE ON THE SERVER CLEARS ITS MEMORY AS IT WORKS,</b> as the Desk's already does. Pricing the whole book takes 7 MB where it took 15, so there is room for a book many times longer.",
    "<b>THREE LAWS ARE ASKED OF MADE-UP BOOKS AT EVERY RUN OF THE CHECKS.</b> What stands on a shelf is what came in less what went out; an undo gives the same book back; and no payment goes past what its row can take. 300 books are made up for each.",
    "<b>A QUESTION THAT GOES WRONG COSTS THE DESK NOTHING IT HAD.</b> Were the engine to stop half way through a screen, the screen would be finished on the figures it began with, and the log would say what stopped it. No screen has done so; it was found by reading.",
    "<b>THIS IS THE ENGINE THAT STAYS.</b> The old one still works out every booking beside it, and the two are compared before one goes on the record. It is taken out in a later version, on your yes.",
    "<b>NOTHING ELSE MOVES.</b> No price, amount, count or order changes.",
  ],
  kind: "fix",
  s: "The Rust engine in the form that stays, still checked by the JavaScript",
  body: `R9 of docs/plan-engine-rust.html, its first half. Everything of R9 that changes the binary lands here, while the JavaScript still stands beside it, so what runs
through the quiet days is byte for byte what is left when the JavaScript goes.

The Workers' build clears its memory as the page's does and is one text with it. The Rust says the language's own refusals itself, where it left them to the
JavaScript. A question of the page's that ends in a fault loses nothing the render had kept, and the log says what stopped the machine. cargo test asks
three laws of books made up at random. The translator writes the Rust laid out to be read, with the notes of the JavaScript in it.

The way back: the version before.

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01WgyLGd4MG9DgYQVC4F9YRv`,
};
fs.writeFileSync(D + "notes.json", JSON.stringify(notes, null, 1) + "\n");
const pr = `The first half of R9 of \`docs/plan-engine-rust.html\`: the Rust engine in the form it keeps, landed while the JavaScript still checks every booking. The second half, the JavaScript taken out, is a pull request of its own after the quiet days, and its binaries are these byte for byte.

## What changes

- **The Workers' build clears its memory as it works**, as the page's has since the switch, so the two are one text and differ only in the modules they answer for. Pricing the whole live book takes 7 MB where it took 15, in no more time.
- **The language's own refusals are said by the Rust** (a thing asked of nothing, a call of what is no function, a list too long, an object that will not be written in), where it handed such a call to the JavaScript. The words are the language's to the letter where they are fixed.
- **Three laws, asked of books made up at random** (\`engine-rs/src/laws.rs\`, 300 books each at every run of \`cargo test\`): a shelf is what came in less what went out; an undo, or a cancellation taken back, gives the same book; no payment goes past what its row can take.
- **A question of the page's that ends in a fault costs the page nothing it had** (\`engine/twins.mjs\`, for the page's block and the Workers' road alike): what a render had already kept is handed to the new instance, and a book that could not be handed over is asked for whole at the next question. No page has met either; both were found by reading, and each has its check and its breaks.
- **The live log says what stopped the machine** where a call ends in a fault (\`a fault of the engine's own: Maximum call stack size exceeded\`), where it said only that one had.
- **The Rust is laid out to be read**: \`tools/rustform.mjs\` writes it with the JavaScript's own notes, one statement a line.
- **\`engine/names.mjs\`**: a place's name as it is typed and what the names' vault keeps, moved out of \`engine/position.mjs\` word for word. It is JavaScript's alone, as the QR encoder is.

## Live changes

- The Desk and, with it, Salt Counter are deployed. No migration, no binding, no secret, no policy.
- Both binaries move: \`engine-rs/pkg/salt_engine.wasm\` 1,101,710 bytes, sha256 beginning \`be5b2780a7e5\`, and \`salt_page.wasm\` 908,691 bytes, \`ff7cc8177ba3\`.
- \`SALT_ENGINE\` stays \`wasm\`. A booking and the Book's view are still worked out by the JavaScript as well and compared before one goes on the record.
- No price, amount, count or order changes, and no word on a screen but the version's own notes.

## The way back

The version before, or \`SALT_ENGINE\` at \`js\`, as at the switch. Nothing is stored in a new shape.

## Checks

- The whole suite, strict, with the compiled engine answering: 16,744 checks green, none red. With both answering, one commit before the last: 16,738 green and one red, the link that opens strictly once, a check of time that passed twice when run alone.
- Every break of the engine's own lists seen red: the crossing, the page, the twins, the held book, the language's figures, and the crate's memory and laws.
- The two engines asked the same: {{FUZZ}}
- The three laws over more than 100,000 made-up books on other seeds.
- The page and the Workers' build answer alike, and the frozen book is drawn as it was.
- The Desk's own page with its engine knocked over between questions, {{KNOCKS}} times over thirteen places: every place drawn the same to the letter as by a page left alone.
- {{PHONE}}

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WgyLGd4MG9DgYQVC4F9YRv
`;
fs.writeFileSync(D + "pr.md", pr);
const all = JSON.stringify(notes) + pr; console.log("dashes", (all.match(/[\u2013\u2014]/g) || []).length, "places", [...new Set(all.match(/\{\{[A-Z]+\}\}/g))].join(" "));
