#!/bin/bash
# many.sh <seeds each> <seed>... : the laws in an optimised build, a process a seed
S=/tmp/claude-0/s/256147073536/scratchpad; N=$1; shift
cd $S/r9/laws/engine-rs && CARGO_PROFILE_TEST_OPT_LEVEL=2 CARGO_TARGET_DIR=$S/r9/laws/target-o cargo test --offline --no-run ${FEAT:-} > $S/r9/laws/many-build.txt 2>&1 || { tail -5 $S/r9/laws/many-build.txt; exit 1; }
B=$(grep -o "/[^ )]*deps/salt_engine-[0-9a-f]*" $S/r9/laws/many-build.txt | tail -1)
for sd in "$@"; do (time SEED=$sd SEEDS=$N $B laws --nocapture --test-threads 1) > $S/r9/laws/many-$sd.txt 2>&1 & done; wait
for sd in "$@"; do grep -h "test result\|drawn from\|real" $S/r9/laws/many-$sd.txt | tr '\n' ' '; echo; done
