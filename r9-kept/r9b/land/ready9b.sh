#!/bin/bash
# ready9b.sh <tree standing on a master that holds the switch and R9a> <values.json> [land.mjs options]: the removal laid over it and landed as one version, up to the push, which it never makes.
# REHEARSE=1 stops at the gate. The values: V DAY ORDERS A B BDAY BWORD BWORDDAY BWORDLINE MDAY OBJECTS SEND LOOK CALL VIEW BOOKING MOVED TOLINES RETIRED RETIREDLIST REFUSED SUITE WEIGH QUIET
set -eo pipefail
S=/tmp/claude-0/s/256147073536/scratchpad; T=$1; V=$2; shift 2; cd "$T"
[ -z "$(git status --porcelain)" ] || { echo "the tree is not clean"; exit 1; }
FROM=${R9A:-9147534} TO=${R9B:-ca369a0} ENGINE=be5b2780a7e5 PAGE=ff7cc8177ba3
sum() { sha256sum engine-rs/pkg/$1.wasm | cut -c1-12; }
[ "$(sum salt_engine)" = $ENGINE ] && [ "$(sum salt_page)" = $PAGE ] || { echo "master's binaries are not R9a's: an engine change landed since, take it over first (kit/README.md)"; exit 1; }
# a change of the engine's own since R9a is not in what this lays down, and would be undone without a word
for f in $(git diff --name-only $FROM -- engine engine-rs/src tools/rustgen.mjs tools/rustform.mjs); do echo "moved since R9a, look at it before this goes on: $f"; MOVED=1; done
[ -z "$MOVED" ] || [ -n "$SEEN" ] || exit 1
GEN=(engine-rs/pkg tools/wasm.lock.json master/salt_command.html public docs/engine-port/engine-rs.md wrangler.jsonc)
git diff --binary --full-index $FROM $TO -- . $(printf ":(exclude)%s " "${GEN[@]}") > $S/r9b/land/r9b.patch
git apply --3way --index $S/r9b/land/r9b.patch || { git status --short | grep "^U\|^AA\|^.U"; exit 1; }
# the switch's own line, whose note was filled as it landed
python3 - "$T/wrangler.jsonc" <<'PY'
import re,sys
p=sys.argv[1]; t=open(p,encoding="utf8").read(); n,k=re.subn(r"\t\t// The Rust engine's switch \((?:[^\n]*\n\t\t//)*[^\n]*\n\t\t\"SALT_ENGINE\": \"wasm\",\n","",t)
assert k==1 and "SALT_ENGINE" not in n,(k,"the switch's line is not as it landed"); open(p,"w",encoding="utf8",newline="").write(n)
PY
python3 $S/r9b/docs/docs-b.py "$T" "$V"
node $S/r9b/land/fill.mjs "$V"
(cd /home/user/ambient-ds && node scripts/build-page.mjs "$T/docs/plan-engine-rust.body.html" "$T/docs/plan-engine-rust.html" "Rust engine plan" | tail -1)
node tools/wasm.mjs --build | tail -2
[ "$(sum salt_engine)" = $ENGINE ] && [ "$(sum salt_page)" = $PAGE ] || { echo "THE BINARIES MOVED: $(sum salt_engine) $(sum salt_page)"; exit 1; }
node tools/engine.mjs --sync | tail -1
node tools/maker-geosync.mjs --sync | tail -1
node tools/ordersync.mjs --sync | tail -1
npm run build 2>&1 | tail -1
git add $(git diff --name-only); git status --short | grep -v "^[AMDR]  " | head || true
git diff --cached --name-only -- engine-rs/pkg | grep wasm && { echo "a binary would move"; exit 1; } || true
[ -z "$REHEARSE" ] || { node tools/gate.mjs | tail -4; exit 0; }
node tools/land.mjs $S/r9b/land/notes.filled.json "$@"
