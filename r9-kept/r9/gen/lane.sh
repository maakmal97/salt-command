#!/bin/bash
# lane.sh <lane> <steps> [NOT]: the port written with these steps in a tree of the lane's own, both binaries built there and held to the plain form's
S=/tmp/claude-0/s/256147073536/scratchpad; L=$S/r9/lanes/$1; mkdir -p $L/engine-rs
rm -rf $L/engine-rs; mkdir -p $L/engine-rs; (cd $S/wt-r9/engine-rs && tar cf - --exclude=./target .) | tar xf - -C $L/engine-rs
export NOT="$3" TREE=$S/wt-r9; O="[$2] not [$3]"
node $S/r9/gen/run.mjs $L $2 > $L/run.log 2>&1 || { echo "$O: run failed"; head -c 1500 $L/run.log; exit 1; }
cd $L/engine-rs
for x in "release server${REF:-2} " "page page${REF:-2} page"; do set -- $x
  cargo build --profile $1 --locked --target wasm32-unknown-unknown --target-dir $L/target ${3:+--features $3} > $L/$1.log 2>&1 || { echo "$O: $1 does not build"; grep -E -A9 '^error' $L/$1.log | head -${ERR:-40}; exit 1; }
  R=$(node $S/r9/gen/cmpw.mjs $L/target/wasm32-unknown-unknown/$1/salt_engine.wasm $S/r9/$2.wasm); O="$O | $2: $(echo $R | cut -c1-90)"
done
echo "$O ($(tail -1 $L/run.log))"
