# R9, kept safe until it lands

What the later versions of the engine in Rust need beside their commits. None of it is for master, and none of it is in a tree that lands: this commit is a parent of the
switch's branch and nothing more.

- `9147534` is R9a: the engine in the form that stays, checked by the JavaScript. The whole suite is green on it (16,744 checks). It lands once the switch has been live and
  quiet for a while: `r9/land/ready9a.sh <tree on a master that holds the switch> <values.json>`.
- `ca369a0` is R9b: the JavaScript taken out. The whole suite is green on it (16,755 checks). It lands after the quiet days, on the owner's yes by name:
  `r9b/land/ready9b.sh <tree on a master that holds R9a> <values.json>`.
- The switch itself: `land65/ready.sh <tree on its branch> <values.json>`, once `count.js` says seven clean orders. `chain.sh` rehearses all three in one tree.

To bring it back into an empty scratch folder S: fetch the branch (or `pull/65/head`, which stays when the branch is gone), `git branch r9-local 9147534`,
`git branch r9b-local ca369a0`, a worktree of each (`S/wt-r9`, `S/wt-r9b`), and this folder's files under S by the paths they have here. The scripts name S by its whole path in their
first lines. `r9b/mkkit.py` lays the kit that takes a later rule of the JavaScript over into the Rust.
