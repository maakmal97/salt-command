#!/bin/bash
# bash make.sh: fills the time in, builds the page with Ambient's own builder, and puts the search line after the title
set -e
NEXT="${1:-I count the orders again at 22:00.}"
S=/tmp/claude-0/s/256147073536/scratchpad/board
ISO=$(TZ=Asia/Kuala_Lumpur date +%Y-%m-%dT%H:%M+08:00); CLOCK=$(TZ=Asia/Kuala_Lumpur date +%H:%M); DAY=$(TZ=Asia/Kuala_Lumpur date +"%d %b %Y")
sed -e "s/{{ISO}}/$ISO/" -e "s/{{CLOCK}}/$CLOCK/" -e "s/{{DAY}}/$DAY/g" -e "s/{{NEXT}}/$NEXT/" $S/body.html > $S/filled.html
cd /tmp/claude-0/s/256147073536/scratchpad/board/amb && node scripts/build-page.mjs $S/filled.html $S/index.html "Rust Progress Board" --artifact
python3 - <<'PY'
p="/tmp/claude-0/s/256147073536/scratchpad/board/index.html"
t=open(p,encoding="utf8").read(); i=t.index("</title>")+8
t=t[:i]+'\n<meta name="claude:search" content="A progress board in plain words for one piece of work: moving an app\'s engine, the part that works out prices, stock and bookings, from JavaScript to Rust. It says since when the new engine is live, and shows seven stages with the one under way, one question waiting for an answer, what is being worked on now, and what has changed. A status page to read, not a form.">'+t[i:]
t=t.replace("<!DOCTYPE html>\n",'<!DOCTYPE html>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<style>html,body{margin:0}</style>\n',1)
assert t.count('name="viewport"')==1
open(p,"w",encoding="utf8").write(t)
PY
head -c 700 $S/index.html; echo; wc -c < $S/index.html
