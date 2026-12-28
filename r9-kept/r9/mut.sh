#!/bin/bash
# mut.sh <tree> <out dir> <jobs> <title|list>...: each section with its breaks, one after another
T=$1; O=$2; J=$3; shift 3; mkdir -p $O
for x in "$@"; do t="${x%%|*}"; m="${x##*|}"; n=$(basename $m .json); cd $T; node tools/section.mjs "$t" --mutations $m --jobs $J > $O/$n.log 2>&1; echo "$n exit $? $(date -u +%T)" >> $O/done.txt; done
echo END >> $O/done.txt
