#!/bin/bash
# weigh.sh <out>: R9b's engine against R9a's, by its JavaScript, on more seeds: every export by itself, then days, then held stretches. One at a time, at a low priority.
S=/tmp/claude-0/s/256147073536/scratchpad; cd $S/wt-r9b; export SALT_ENGINE=js SALT_ENGINE_STRICT=1; O=$1; : > $O
run() { echo "== $*" >> $O; local t=$(date +%s); nice -n 10 node "$@" --against $S/wt-r9 >> $O 2>&1; echo "exit $?, $(( $(date +%s)-t )) s" >> $O; }
for s in 3101 3102 3103 3104; do run tools/engine-fuzz.mjs --rounds 200 --seed $s; done
run tools/engine-days.mjs 60 3201; run tools/engine-days.mjs 60 3202 --odd
run tools/engine-days.mjs 60 3203 --held 25; run tools/engine-days.mjs 60 3204 --held 25 --odd --guard
echo END >> $O
