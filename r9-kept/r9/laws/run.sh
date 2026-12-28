#!/bin/bash
# run.sh [test name] : the laws, on the crate in $S/r9/laws/engine-rs
S=/tmp/claude-0/s/256147073536/scratchpad
cd $S/r9/laws && cp laws.rs engine-rs/src/laws.rs && cd engine-rs && (time CARGO_TARGET_DIR=$S/r9/laws/target nice -n 5 cargo test --offline ${FEAT:-} ${1:-laws} -- --nocapture --test-threads 1) > $S/r9/laws/out.txt 2>&1
grep -n "^error" -A 12 $S/r9/laws/out.txt | head -90; grep -n "^warning" -A 6 $S/r9/laws/out.txt | head -30; tail -${2:-30} $S/r9/laws/out.txt | cut -c1-${3:-1800}
