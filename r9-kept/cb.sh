#!/bin/bash
# cb.sh <tree> <out.wasm> <release|page> [features...]: one build of the crate into a target folder of its own
S=/tmp/claude-0/s/256147073536/scratchpad; T=$1; O=$2; P=$3; shift 3; F=$(IFS=,; echo "$*")
cd $T/engine-rs && nice -n 5 cargo build --profile $P --locked --target wasm32-unknown-unknown --target-dir $S/crate-mem ${F:+--features $F} > $S/cb.log 2>&1 || { grep -E -A7 '^error' $S/cb.log | head -60; exit 1; }
grep -E -A5 '^warning' $S/cb.log | head -20
cp $S/crate-mem/wasm32-unknown-unknown/$P/salt_engine.wasm $O && stat -c %s $O && sha256sum $O | cut -c1-12
