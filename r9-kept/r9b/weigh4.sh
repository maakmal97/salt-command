#!/bin/bash
# weigh4.sh <out folder>: weigh.sh's eight runs, four at a time: R9b's engine against R9a's, answering by its JavaScript.
S=/tmp/claude-0/s/256147073536/scratchpad; O=$1; mkdir -p $O; cd $S/wt-r9b; export SALT_ENGINE=js SALT_ENGINE_STRICT=1
one() { local n=$1; shift; local t=$(date +%s); node "$@" --against $S/wt-r9 > $O/$n.txt 2>&1; echo "exit $?, $(( $(date +%s)-t )) s: $*" >> $O/$n.txt; }
one fuzz1 tools/engine-fuzz.mjs --rounds 200 --seed 3101 & one fuzz2 tools/engine-fuzz.mjs --rounds 200 --seed 3102 &
one fuzz3 tools/engine-fuzz.mjs --rounds 200 --seed 3103 & one fuzz4 tools/engine-fuzz.mjs --rounds 200 --seed 3104 & wait
one days1 tools/engine-days.mjs 60 3201 & one days2 tools/engine-days.mjs 60 3202 --odd &
one held1 tools/engine-days.mjs 60 3203 --held 25 & one held2 tools/engine-days.mjs 60 3204 --held 25 --odd --guard & wait
echo END > $O/end.txt
