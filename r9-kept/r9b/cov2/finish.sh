#!/bin/bash
# finish.sh pick | add | first | second : the calls for every break the record misses, picked, put on record, and both families measured again
S=/tmp/claude-0/s/256147073536/scratchpad; H=$S/r9b/cov2; cd $H
case "$1" in
pick) SETS=../cov/mine12.mjs,../cov/mine13.mjs; for k in 1 2 3 4 5 6 7 8 9; do [ -f h/$k/calls.mjs ] && SETS=$SETS,h/$k/calls.mjs; done
  rm -f fin.*; for p in 0 1 2; do (node pickb3.mjs gtree state0.json fin $p/3 0 11 --from from-all.json,h/extra.json --sets $SETS > $S/st/fin-$p.out 2>&1; echo "exit $?" >> $S/st/fin-$p.out) & done; wait; tail -qn 2 $S/st/fin-0.out; tail -qn 2 $S/st/fin-1.out; tail -qn 2 $S/st/fin-2.out ;;
add) node ../cov/addcalls.mjs $S/wt-r9b fin.0.json fin.1.json fin.2.json h/two-more.json ../cov/four.0.json ../cov/nine-pick.json ;;
first) cd ../cov; bash mkgtree.sh; for p in 0 1 2; do (node told.mjs gtree told6-$p.json $p/3 --asmade --calls 9000 > $S/st/told6-$p.out 2>&1; echo "exit $?" >> $S/st/told6-$p.out) & done; wait; for p in 0 1 2; do tail -qn 2 $S/st/told6-$p.out; done ;;
second) python3 -c "
import json;st=json.load(open('$H/state0.json'));json.dump([int(n) for n,r in st.items() if not r.get('by')],open('$H/untold0.json','w'))"
  bash mkgtree2.sh; for p in 0 1 2; do (node told.mjs gtree toldc-$p.json $p/3 --asmade --calls 9000 --most 5000 --only untold0.json > $S/st/toldc-$p.out 2>&1; echo "exit $?" >> $S/st/toldc-$p.out) & done; wait; for p in 0 1 2; do tail -qn 2 $S/st/toldc-$p.out; done ;;
esac
