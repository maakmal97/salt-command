#!/bin/bash
# both.sh <tree>: both binaries of the tree's crate, held to those of the plain generated form (a place in the source named by a panic aside)
S=/tmp/claude-0/s/256147073536/scratchpad; T=$1; n=0
$S/cb.sh $T $S/r9/s.wasm release > $S/r9/s.log 2>&1 || { cat $S/r9/s.log; exit 1; }
$S/cb.sh $T $S/r9/p.wasm page page > $S/r9/p.log 2>&1 || { cat $S/r9/p.log; exit 1; }
for x in "s server1" "p page1"; do set -- $x; echo "$2:"; node $S/r9/gen/cmpw.mjs $S/r9/$1.wasm $S/r9/$2.wasm || n=1; done
exit $n
