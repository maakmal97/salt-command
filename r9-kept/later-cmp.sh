#!/bin/bash
# later-cmp.sh <n> [--phone] : every place drawn on a book n x 60 days on, by today's page and by the compiled one, the markup compared
S=/tmp/claude-0/s/256147073536/scratchpad; cd $S/lg3; n=$1; ph=$2; t=n$n${ph:+p}
rm -rf $S/lc/$t; mkdir -p $S/lc/$t
(timeout 280 node k9.mjs $n js $ph long=240000 out=$S/lc/$t/js > $S/lc/$t/js.log 2>&1 &
timeout 280 node k9.mjs $n wasm $ph long=240000 out=$S/lc/$t/rs > $S/lc/$t/rs.log 2>&1 & wait)
same=0; diff=0; for f in $S/lc/$t/js/*.html; do b=$(basename $f); if cmp -s $f $S/lc/$t/rs/$b; then same=$((same+1)); else diff=$((diff+1)); echo "   DIFFERS $t $b"; fi; done
echo "$t: $(ls $S/lc/$t/js | wc -l) places by the JavaScript, $(ls $S/lc/$t/rs | wc -l) by the Rust, $same the same to the letter, $diff not; threw: $(grep -c THREW $S/lc/$t/js.log) | $(grep -c THREW $S/lc/$t/rs.log); $(tail -1 $S/lc/$t/rs.log)"
