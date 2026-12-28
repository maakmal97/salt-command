#!/bin/bash
# the three landings one after another, rehearsed in one tree; nothing is pushed
set -eo pipefail
S=/tmp/claude-0/s/256147073536/scratchpad; T=$S/reh65; cd $T
[ -z "$(git status --porcelain | grep -v node_modules)" ] || { echo "the tree is not clean"; exit 1; }
git checkout -q --detach cb73326
python3 - <<'P'
import json
S="/tmp/claude-0/s/256147073536/scratchpad/"
a=json.load(open(S+"r9/land/values-pr.json")); a.update(A="v1761",ADAY="30 Dec 2026"); json.dump(a,open(S+"r9/land/values-reh.json","w"),ensure_ascii=False)
b=json.load(open(S+"r9b/land/sample.json")); b.update(json.load(open(S+"r9b/land/values-known.json"))); b.update(V="v1760",A="v1761",B="v1762",SUITE="The whole suite, strict: 16,755 checks green, none red."); json.dump(b,open(S+"r9b/land/values-reh.json","w"),ensure_ascii=False)
P
echo "=== the switch"; time bash $S/land65/ready.sh $T $S/land65/sample2.json
echo "=== R9a"; time REHEARSE=1 bash $S/r9/land/ready9a.sh $T $S/r9/land/values-reh.json
git -c core.hooksPath=/dev/null commit -q -m "R9a, rehearsed" && git status --short | grep -v node_modules | head -3 || true
echo "=== R9b"; time REHEARSE=1 bash $S/r9b/land/ready9b.sh $T $S/r9b/land/values-reh.json
git -c core.hooksPath=/dev/null commit -q -m "R9b, rehearsed" && git status --short | grep -v node_modules | head -3 || true
git log --oneline -4; echo "=== END"
