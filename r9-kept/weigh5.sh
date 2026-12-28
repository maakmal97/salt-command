#!/bin/bash
# R9b's engine against R9a's answering by its JavaScript, in short parts that each report. weigh5.sh <parts at a time>
S=/tmp/claude-0/s/256147073536/scratchpad; O=$S/st/weigh5; cd $S/wt-r9b; export SALT_ENGINE=js SALT_ENGINE_STRICT=1
one() { local n=$1; shift; local t=$SECONDS; timeout 1500 node "$@" --against $S/wt-r9 > $O/$n.txt 2>&1; echo "exit $?, $((SECONDS-t)) s" >> $O/$n.txt; }
export -f one; export S O
{ for s in $(seq 3101 3112); do echo "fuzz-$s tools/engine-fuzz.mjs --rounds 6 --seed $s"; done
  echo "days-3201 tools/engine-days.mjs 40 3201"; echo "days-3202 tools/engine-days.mjs 40 3202 --odd"; echo "days-3203 tools/engine-days.mjs 40 3203 --held 25"; echo "days-3204 tools/engine-days.mjs 40 3204 --held 25 --odd --guard"; } | xargs -P "$1" -L 1 nice -n 10 bash -c 'one "$@"' _
echo done > $O/done.txt
