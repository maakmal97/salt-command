#!/bin/bash
# ready.sh <tree on the switch's branch> <values.json> [land.mjs options]: PR #65 brought level with origin/master and landed as one version, up to the push, which it never makes.
set -eo pipefail
S=/tmp/claude-0/s/256147073536/scratchpad; T=$1; V=$2; shift 2; cd "$T"
[ -z "$(git status --porcelain | grep -v 'node_modules$')" ] || { echo "the tree is not clean"; exit 1; }
if ! git merge-base --is-ancestor origin/master HEAD; then
  git merge --no-edit origin/master > /tmp/m65.log 2>&1 || true
  left=$(git diff --name-only --diff-filter=U | grep -v '^public/desk.html$\|^public/rev.json$' || true); [ -z "$left" ] || { echo "conflicts to settle by hand: $left"; exit 1; }
  git checkout --theirs public/desk.html public/rev.json && git add public/desk.html public/rev.json && git commit --no-edit -q && echo "merged origin/master $(git rev-parse --short origin/master)"
fi
sha256sum engine-rs/pkg/salt_engine.wasm | cut -c1-12 | grep -q 536de80f4026 || { echo "the Workers' binary is not the one compared"; exit 1; }
git diff --quiet e65031b origin/master -- engine engine-rs src/book.js src/maker-inputs.js tools/rustgen.mjs tools/wasm.mjs || { echo "an engine file moved on master"; exit 1; }
python3 $S/land65/fill65.py "$T" "$V" $S/land65/notes.json
node tools/engine.mjs --sync | tail -2
(cd /home/user/ambient-ds && node scripts/build-page.mjs "$T/docs/plan-engine-rust.body.html" "$T/docs/plan-engine-rust.html" "Rust engine plan" | tail -1)
! grep -rn "{{[A-Z][A-Z]*}}\|{{[A-Z]}}\|{{R9}}" MEMORY.md wrangler.jsonc docs || exit 1
npm run build 2>&1 | tail -2
git add MEMORY.md wrangler.jsonc docs/engine-port/engine-rs.md docs/plan-engine-rust.body.html docs/plan-engine-rust.html master/salt_command.html public/desk.html public/rev.json public/_headers
node tools/land.mjs $S/land65/notes.json "$@"
