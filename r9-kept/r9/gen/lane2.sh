#!/bin/bash
# lane2.sh <lane> <port dir>: a port as it stands in a folder, both binaries built from it, their sums said
S=/tmp/claude-0/s/256147073536/scratchpad; L=$S/r9/lanes/$1; rm -rf $L/engine-rs; mkdir -p $L/engine-rs; (cd ${TREE:-$S/wt-r9}/engine-rs && tar cf - --exclude=./target .) | tar xf - -C $L/engine-rs
cp $2/*.rs $L/engine-rs/src/port/
cd $L/engine-rs
for x in "release " "page page"; do set -- $x
  cargo build --profile $1 --locked --target wasm32-unknown-unknown --target-dir $L/target ${2:+--features $2} > $L/$1.log 2>&1 || { echo "$1 does not build"; grep -E -A9 '^error' $L/$1.log | head -${ERR:-40}; exit 1; }
  sha256sum $L/target/wasm32-unknown-unknown/$1/salt_engine.wasm | cut -c1-12; wc -c < $L/target/wasm32-unknown-unknown/$1/salt_engine.wasm
done
