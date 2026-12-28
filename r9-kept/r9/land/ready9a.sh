#!/bin/bash
# ready9a.sh <tree standing on a master that holds the switch> <values.json: A ADAY> [land.mjs options]: R9a laid over it and landed as one version, up to the push, which it never makes.
set -eo pipefail
S=/tmp/claude-0/s/256147073536/scratchpad; T=$1; V=$2; shift 2; cd "$T"
[ -z "$(git status --porcelain)" ] || { echo "the tree is not clean"; exit 1; }
FROM=${R9A_FROM:-f13b058} TO=${R9A:-76b1a27}
GEN=(engine-rs/pkg tools/wasm.lock.json master/salt_command.html public)
git diff --binary --full-index $FROM $TO -- . $(printf ":(exclude)%s " "${GEN[@]}") > $S/r9/land/r9a.patch
git apply --3way --index $S/r9/land/r9a.patch || { git status --short | grep "^U\|^AA\|^.U"; exit 1; }
python3 - "$T" "$V" <<'PY'
import sys,json,re
T,V=sys.argv[1],json.load(open(sys.argv[2])); p=T+"/docs/engine-port/engine-rs.md"; t=open(p,encoding="utf8").read()
for k,v in V.items(): t=t.replace("{{%s}}"%k,v)
assert not re.findall(r"\{\{[A-Z]+\}\}",t),re.findall(r"\{\{[A-Z]+\}\}",t); open(p,"w",encoding="utf8",newline="\n").write(t)
PY
python3 $S/r9/land/docs-a.py "$T" "$V"
(cd /home/user/ambient-ds && node scripts/build-page.mjs "$T/docs/plan-engine-rust.body.html" "$T/docs/plan-engine-rust.html" "Rust engine plan" | tail -1)
node tools/rustgen.mjs --sync | tail -1
node tools/wasm.mjs --build | tail -2
sha256sum engine-rs/pkg/salt_engine.wasm engine-rs/pkg/salt_page.wasm
node tools/engine.mjs --sync | tail -1
node tools/maker-geosync.mjs --sync | tail -1   # it reads the names off the master, so after the engine's blocks
node tools/ordersync.mjs --sync | tail -1
npm run build 2>&1 | tail -1
git add $(git diff --name-only) ; git status --short | grep -v "^[AMDR]  " | head || true
[ -z "$REHEARSE" ] || { node tools/gate.mjs | tail -4; exit 0; }
node tools/land.mjs $S/r9/land/notes.json "$@"
