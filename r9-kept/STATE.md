# R9, kept safe until it lands

What the last stage of the engine in Rust needs beside its commits. None of it is for master, and none of it is in a tree that lands: this commit is a parent of the branch that
carries R9's first half and nothing more. It takes the place of the one kept behind #65 (`pull/65/head`, `275ea8c`), whose scripts are of the day before.

- The switch is live since v1760 (`5dca729`, #65, 28 Dec 2026, 16:52:22 UTC).
- `76b1a27` is R9a, the engine in the form that stays, checked by the JavaScript, laid over the finished switch; as landed it is v1761, the commit above this one.
- `cb647b1` is R9b, the JavaScript taken out, laid over R9a. Its landing was rehearsed over v1761 on 28 Dec 2026: the same two binaries (`be5b2780a7e5`, `ff7cc8177ba3`), the
  gate green, and the sections of `t-r9b-land.txt`. The whole suite was green on its last form before the switch's own last mends (`ca369a0`, 16,755 checks).
- It lands after the quiet days, on the owner's yes by name: `r9b/land/ready9b.sh <tree on a master that holds R9a> <values.json>`. The values still open are named in its first
  lines; `values-known.json` holds the rest, and `chain.sh` rehearses it whole. `r9b/land/claude-md.md` is what is proposed for `CLAUDE.md`, as text.
- If a rule of the engine's changes in the JavaScript before then, it is taken over into the Rust first: `r9b/mkkit.py`, `r9b/kit/README.md`.
- The quiet days are read from the live log by `count-wasm.js` (Cloudflare's API, once a week at the least: the log keeps seven days), and each reading is written on the pull
  request of R9's.

To bring it back into an empty scratch folder S: fetch the branch, or the pull request's head, which stays when the branch is gone; `git branch r9a-next 76b1a27`,
`git branch r9b-next cb647b1`; and this folder's files under S by the paths they have here. The scripts name S by its whole path in their first lines.
