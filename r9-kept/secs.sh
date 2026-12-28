#!/bin/bash
# the sections whose titles begin with the lines of a file, each on its own, N at a time: secs.sh <tree> <titles file> <jobs> <out dir> ; the engine by SALT_ENGINE and SALT_ENGINE_STRICT
T=$1; F=$2; N=$3; O=$4; mkdir -p "$O"; rm -f "$O"/*.log
i=0; while IFS= read -r t; do [ -z "$t" ] && continue; i=$((i+1)); printf '%s\0%s\0' "$i" "$t"; done < "$F" | xargs -0 -n 2 -P "$N" bash -c 'cd "$0" && node tools/section.mjs "$3" > "$1/$2.log" 2>&1; echo "exit $?" >> "$1/$2.log"' "$T" "$O"
python3 - "$O" "$F" <<'P'
import sys,re,glob,os
o,f=sys.argv[1:3]; ts=[t.rstrip("\n") for t in open(f,encoding="utf8") if t.strip()]; p=x=0
for i,t in enumerate(ts,1):
    s=open(f"{o}/{i}.log",encoding="utf8",errors="replace").read(); m=re.findall(r"(\d+) passed, (\d+) failed, ([\d.]+) s",s); e=re.findall(r"^exit (\d+)",s,re.M)
    a,b=(int(m[-1][0]),int(m[-1][1])) if m else (0,-1); p+=a; x+=max(b,0)
    if b!=0 or e[-1:]!=["0"]:
        print("FELL",t[:110],m[-1:] or "no count","exit",e[-1:])
        for l in s.splitlines():
            if "FAIL" in l: print("   ",l[:700])
print(len(ts),"sections",p,"passed",x,"failed")
P
