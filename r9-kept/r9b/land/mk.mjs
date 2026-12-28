/* R9b's landing notes and pull request body. node mk.mjs : writes notes.json and pr.md. Places: {{A}} {{MOVED}} {{TOLINES}} {{RETIRED}} {{RETIREDLIST}} {{BWORD}} {{BWORDDAY}} {{SUITE}} {{WEIGH}} {{QUIET}} */
import fs from "node:fs"; const D = new URL(".", import.meta.url).pathname;
const notes = {
  t: "ONE ENGINE, AND IT IS THE RUST ONE",
  n: [
    "<b>THE OLD ENGINE IS OUT.</b> Prices, the book, orders and folds are worked out once, by the Rust engine, on the server and on the Desk. Until now each booking was worked out by both and compared.",
    "<b>THE CHECKS MOVED WITH IT.</b> {{TOLINES}} deliberate faults now stand in the Rust's own lines, and each was seen to turn its check red.",
    "<b>A CHANGE TO A RULE IS MADE ONCE,</b> and every surface gets it.",
    "<b>NOTHING ELSE MOVES.</b> No price, amount, count or order changes.",
  ],
  kind: "fix",
  s: "The JavaScript engine is out: one engine, the Rust one, everywhere",
  body: `R9 of docs/plan-engine-rust.html, its second half, on his word of {{BWORDDAY}}: "{{BWORD}}".

engine/<module>.mjs are faces now: they hand on the exports of engine-rs/src/port/<module>.rs, which is the source. The translator, the switch SALT_ENGINE and
the second working of each booking go with the JavaScript. Both binaries are byte for byte those of {{A}}.

{{MOVED}} needles stood on the JavaScript's lines: {{TOLINES}} moved to the Rust's own, each seen red, and {{RETIRED}} retired by name (docs/engine-port/engine-rs.md).

The way back: the version before, which holds both engines.

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01WgyLGd4MG9DgYQVC4F9YRv`,
};
fs.writeFileSync(D + "notes.json", JSON.stringify(notes, null, 1) + "\n");
const pr = `**Waits for the owner's yes, by name, to the removal of the JavaScript engine.** The plan keeps it for fourteen quiet days after the switch.

The second half of R9 of \`docs/plan-engine-rust.html\`: the JavaScript bodies go, and the Rust is the one engine and the one source.

## What changes

- **\`engine/<module>.mjs\` are faces.** Pricing, position, snapshot, book-inputs, held, vault-check, stages, apply, pinned, expect, oneoff, rid and sort hand on the exports of \`engine-rs/src/port/<module>.rs\` by their old names, so no caller changes. \`engine/rules.mjs\` still sets the pricing tables, and \`tools/rulesync.mjs\` carries them into the crate.
- **A booking is worked out once**, and so is the Book's view: \`holding\` in \`src/book.js\` stays, the second working beside it goes.
- **\`SALT_ENGINE\` goes**, from \`wrangler.jsonc\`, the loader, the suite and CI: nothing is left to switch between. \`SALT_ENGINE_STRICT\` keeps one meaning, that a book held for a stretch is looked at at every call.
- **What cannot be handed over is refused by name** (\`engine sort.sortBook: not carried: a cycle\`), with nothing written, where the JavaScript answered. {{REFUSED}}
- **Gone**: \`tools/rustgen.mjs\`, \`rustform.mjs\` (the translator), \`engine-census.mjs\`, \`engine-record.mjs\`, \`suite-both.mjs\`, and \`test/spike/\` (this plan's own trial of 25 Dec). **New**: \`tools/words.mjs\`, \`tools/rulesync.mjs\`, \`tools/engine-sides.mjs\`, which asks this checkout's engine and another revision's the same questions.
- **A needle on \`engine-rs/\` is compiled in its lane** (\`tools/section.mjs\`), in a few seconds.
- **What the JavaScript answered is kept** (\`test/fixtures/engine-answers.json\`, section "Rust R4b"): one sum an export, over 61,677 calls recorded from the suite and the Desk's pages or made up for the lines those left out, and one a road of the booking law, over two hundred made-up days. A Rust that answers any of them otherwise is red, and a rule changed on purpose carries its new sums in the same change (\`node test/engine-answers.mjs --write\` names each that moved). Measured with small breaks, one at a time, in the twelve modules that work something out: of a first 4,003 it tells 3,981, and of a second and wider 14,117 it tells 13,674. The other 22 and 443 change no answer, each for a reason read in the code, and some four million questions made up at random parted none of the 443 (649 more, which only move a tolerance, were left out).
- **Three answers of the server's that only a refusal by the engine could reach are made safe**: a view of the Book cut short because the engine could not be asked is not kept for the next read (\`src/book.js\`), a draft it could not work out is set aside with its reason and tried again (\`src/drafter.js\`), and a product by a word every object has, \`constructor\`, is refused at the Counter's door (\`stmt/orders.js\`).
- **The crate's own tests run twice**, as it ships and with its memory written over the moment it is given back, and the pattern matcher reads every pattern the modules write or says so.

## The needles

{{MOVED}} stood on the JavaScript's lines. {{TOLINES}} moved to the Rust's own, each seen red by its section; {{RETIRED}} were retired:

{{RETIREDLIST}}

## Live changes

- The Desk and, with it, Salt Counter are deployed. No migration, no binding, no secret, no policy.
- Both binaries are {{A}}'s byte for byte: \`salt_engine.wasm\` sha256 beginning \`be5b2780a7e5\`, \`salt_page.wasm\` \`ff7cc8177ba3\`. So what answers live has been answering since then; what goes is the engine beside it.
- No price, amount, count or order changes, and no word on a screen but the version's own notes.

## The way back

The version before, which holds both engines. Nothing is stored in a new shape.

## Checks

- {{SUITE}}
- This tree against {{A}}'s, by its JavaScript: {{WEIGH}}
- {{QUIET}}

## How to bring it level with a newer master

The first commit holds the kit that made the kept source, the faces and the needles, and the second takes it out again. If \`engine/*.mjs\` has moved on master since: check out the first commit, run the kit on the new master (\`kit/README.md\`), and lay the result over the merge.

@@CLAUDE@@

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WgyLGd4MG9DgYQVC4F9YRv
`.replace("@@CLAUDE@@", () => fs.readFileSync(D + "claude-md.md", "utf8").trim());
fs.writeFileSync(D + "pr.md", pr);
const all = JSON.stringify(notes) + pr; console.log("dashes", (all.match(/[\u2013\u2014]/g) || []).length, "places", [...new Set(all.match(/\{\{[A-Z]+\}\}/g))].join(" "));
