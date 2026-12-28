#!/bin/bash
# crtest.sh : the crate's own tests on each build, beside each other
S=/tmp/claude-0/s/256147073536/scratchpad; cd ${1:-$S/wt-mem}/engine-rs
for f in "" "--features loud" "--features page,loud"; do (t=$S/crate-target-t$(echo "$f" | tr -dc a-z); CARGO_TARGET_DIR=$t timeout 600 cargo test --locked --lib $f > $t.log 2>&1; echo "== cargo test $f: exit $?"; grep "^test \|panicked\|left:\|right:\|^error\|warning: unused\|SIG" $t.log | cut -c1-220) & done; wait
