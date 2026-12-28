#!/bin/bash
# final-cmp.sh <tree> <tag> <AT> : every place drawn on today's book by the JavaScript and by the compiled page of <tree>, laptop and phone, the markup compared
S=/tmp/claude-0/s/256147073536/scratchpad; export TREE=$1/ TAG=$2 AT=$3; cd $S/lg3
for ph in "" --phone; do t=$2${ph:+p}; rm -rf $S/lc/$t; mkdir -p $S/lc/$t
 (timeout 280 node k9-now.mjs 0 js $ph long=240000 out=$S/lc/$t/js > $S/lc/$t/js.log 2>&1 &
  timeout 280 node k9-now.mjs 0 wasm $ph long=240000 out=$S/lc/$t/rs > $S/lc/$t/rs.log 2>&1 & wait)
 same=0; diff=0; for f in $S/lc/$t/js/*.html; do b=$(basename $f); if cmp -s $f $S/lc/$t/rs/$b; then same=$((same+1)); else diff=$((diff+1)); echo "   DIFFERS $t $b"; fi; done
 echo "$t: $(ls $S/lc/$t/js | wc -l) places by the JavaScript, $(ls $S/lc/$t/rs | wc -l) by the Rust, $same the same to the letter, $diff not; threw: $(grep -c THREW $S/lc/$t/js.log) | $(grep -c THREW $S/lc/$t/rs.log); letters $(cat $S/lc/$t/js/*.html | wc -c); $(head -1 $S/lc/$t/rs.log | cut -c1-160)"
done
