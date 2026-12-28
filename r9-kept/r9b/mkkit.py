#!/usr/bin/env python3
"""mkkit.py <R9b tree>: lays the kit (scratchpad r9b/kit/README.md, r9/gen, r9b/needles) into <tree>/kit, its fixed paths taken out. The first commit of R9b's branch carries it, the second takes it out."""
import os, re, sys, shutil
S = "/tmp/claude-0/s/256147073536/scratchpad"; T = sys.argv[1]; K = T + "/kit"
os.makedirs(K + "/gen", exist_ok=True); os.makedirs(K + "/needles", exist_ok=True)
def put(src, dst, *pairs):
    t = open(src, encoding="utf8").read()
    for a, b in pairs:
        assert t.count(a) == 1, (src, t.count(a), a)
        t = t.replace(a, b)
    assert S not in t and "/tmp/" not in t and "/root/" not in t and "/home/" not in t, (src, "a path of this machine")
    assert not re.search("[\u2013\u2014]", t), (src, "a dash")
    open(dst, "w", encoding="utf8", newline="\n").write(t)
put(S + "/r9b/kit/README.md", K + "/README.md")
for f in ["mkgen.py", "dress.mjs", "run2.mjs", "kept.mjs"]: put(f"{S}/r9/gen/{f}", f"{K}/gen/{f}")
G = '"' + S + '/r9/gen"'
put(S + "/r9b/needles/move.mjs", K + "/needles/move.mjs", (G, 'new URL("../gen", import.meta.url).pathname'))
put(S + "/r9b/needles/alts.mjs", K + "/needles/alts.mjs", ('process.env.TREE || "' + S + '/wt-r9"', "process.env.TREE"))
put(S + "/r9b/needles/hand.mjs", K + "/needles/hand.mjs", ('process.argv[2] || "' + S + '/wt-r9b"', "process.argv[2]"))
for f in ["needle.mjs", "put.mjs", "write.mjs", "sections.mjs", "prove.mjs", "show.mjs"]: put(f"{S}/r9b/needles/{f}", f"{K}/needles/{f}")
for f in ["alts.json", "more.json", "rest.json"]:
    if os.path.exists(f"{S}/r9b/needles/{f}"): shutil.copy(f"{S}/r9b/needles/{f}", f"{K}/needles/{f}")
print("kit laid:", sum(len(f) for _, _, f in os.walk(K)), "files,", sum(os.path.getsize(os.path.join(d, x)) for d, _, f in os.walk(K) for x in f) // 1024, "KB")
