# The kit that made this branch, for bringing it level with a newer master

It stands in the first commit of the branch and is taken out by the second, so it never reaches master. It wrote the kept Rust from the
JavaScript and moved each needle to its Rust line. If `engine/*.mjs` (not `rules.mjs`) or a needle on it has moved on master since this branch
was last level, the branch must take that change over, or it would undo it.

The proof at the end is short: **both binaries of this branch are, byte for byte, those master builds from its own sources.**

## Where the parts are

| Path | What it does |
|---|---|
| `gen/mkgen.py <master tree> gen/gen.mjs` | makes the converter from that tree's `tools/rustgen.mjs`, with a mark for each place in the JavaScript |
| `TREE=<master tree> node gen/run2.mjs <out dir>` | writes `<out dir>/<module>.rs`, the kept form, with the JavaScript's notes. Needs `rustfmt +1.97.0` |
| `needles/move.mjs <master tree> <this branch's engine-rs/src/port> <part> <parts> <out.json> [only]` | each break of `engine/*.mjs`, made there, translated, and read back as a find and a replace in this branch's Rust. About 2 s a break |
| `needles/alts.mjs`, `needles/hand.mjs`, `needles/more.json`, `needles/rest.json` | the breaks said another way first, those written by hand, and those retired |
| `needles/write.mjs <master tree> <this tree> <out dir> [--apply]` | puts them into the lists, each where it stands |
| `needles/sections.mjs <this tree> <master tree>`, then `needles/prove.mjs <this tree> <out dir> <jobs>` | runs each moved break by its own section and says which are red; `--road` takes in the engine's own lists as well. A break is built into both binaries, as `tools/section.mjs` does it |

## Taking a change of the engine over

1. Two worktrees of master: `OLD`, the commit this branch was last level with, and `NEW`, today's.
2. The kept form of each: `python3 kit/gen/mkgen.py <tree> kit/gen/gen.mjs`, then `TREE=<tree> node kit/gen/run2.mjs <out>`, once for each.
3. Merge master here. In `engine/<module>.mjs` keep this branch's faces; in the generated files take either side, step 6 writes them.
4. The difference of the two kept forms, laid over this branch's Rust: `git diff --no-index <out OLD> <out NEW>`, applied to `engine-rs/src/port` with `git apply -3`.
   An export that is new needs its line in `EXPORTS` (`engine-rs/src/port/mod.rs`) and its name in the face.
5. The needles that are new or moved: `needles/move.mjs` with `only`, then `needles/write.mjs --apply`, then `needles/prove.mjs`.
6. `node tools/wasm.mjs --build`, `node tools/engine.mjs --sync`, `npm run build`.
7. `sha256sum engine-rs/pkg/*.wasm` here and in `NEW` (after `node tools/wasm.mjs --build` there): the same two sums, or something was not taken over.
8. `node test/engine-answers.mjs --write` puts what the changed rules answer on record, and `SALT_ENGINE=js node test/engine-answers.mjs --against NEW` holds that record to the
   JavaScript there: it says none, or the two engines part.
