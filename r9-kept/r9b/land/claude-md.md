## Lines of `CLAUDE.md` proposed as text

The engine's sources have moved, and `CLAUDE.md` names them in four places. It is not edited here: these are the words to put in, if you say yes.

1. Hard rule 1, the table of generated blocks, the row `ENGINE`

   Now: "`engine/pricing.mjs`, `position.mjs`, `qr.mjs`" with the sync "`node tools/engine.mjs --sync`"

   Proposed: "`engine-rs/` and `engine/rules.mjs`, compiled first by `node tools/wasm.mjs --build`; `engine/names.mjs`, `qr.mjs` and the rest of the page's own modules" with the same sync

2. Hard rule 1, "One pricing engine"

   Now: "Nothing outside the master prices anything: two engines drift. A view never changes a pricing rule; report it."

   Proposed: "It is `engine-rs/`, compiled, the same for the Worker, the tools, the folds and the page, and nothing else prices or books anything: two engines drift. A rule is changed in `engine-rs/src/port`, a pricing table in `engine/rules.mjs` (`docs/engine-port/engine-rs.md`). A view never changes a pricing rule; report it."

3. "Working on it", the commands

   Proposed, one line more: "`node tools/wasm.mjs --build`   # after any edit to `engine-rs/` or `engine/rules.mjs`, then `engine.mjs --sync` and the build"

4. "Which check a push needs", the list under Full

   Proposed: "`engine/`, `engine-rs/`, `src/`, ..." (an unlisted path is Full already, so nothing changes but the reading).
