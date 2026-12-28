#!/usr/bin/env python3
"""The night's corrections taken over into the removal's texts. Applied once (29 Dec 2026, Kuala Lumpur)."""
S="/tmp/claude-0/s/256147073536/scratchpad/"
def edit(p, pairs):
    t=open(S+p,encoding="utf8",newline="").read()
    for a,b in pairs:
        assert t.count(a)==1,(p,t.count(a),a[:80]); t=t.replace(a,b)
    open(S+p,"w",encoding="utf8",newline="").write(t)
edit("r9b/docs/engine-rs.md",[
("""A browser that runs no WebAssembly (an iPhone in Lockdown Mode) is told so in a sentence, in place of a page with nothing on it.
""","""A browser that runs no WebAssembly (an iPhone in Lockdown Mode), that does not know the policy's word (before Firefox 102 or Safari 16, of 2022), or that will not
start an engine this large on a page's own thread (before Chrome or Edge 115, of July 2023, or Samsung Internet 23, of October 2023; the bound was 4 KB until then and
is 8 MB since) is told so in a sentence, in place of a page with nothing on it. That page goes on looking for a newer build, so a mended Desk comes to it by itself. No
log shows it: who meets it has to say so. A browser from before 2021 may not read even the script that says it, and then shows a Desk that does nothing.
"""),
("""hundredth (`(100 of these so far)`), whoever catches the error: such a line is a fault to look into. The
JavaScript went on""","""hundredth (`(100 of these so far)`), whoever catches the error: such a line is a fault to look into. The log keeps seven days and no longer. The
JavaScript went on"""),
])
edit("r9b/docs/stands.html",[
("In Safari's own engine, for whoever opens it on an iPhone or a Mac, at a desktop's speed:","In Safari's engine, at a desktop's speed:"),
("A new version's first open also waits for the heavier page, about a tenth of a second at 10 Mbit/s.</p>","A new version's first open also waits for the heavier page, 0.12 s at 10 Mbit/s.</p>\n<p><strong>The browser it needs.</strong> Chrome or Edge 115, Samsung Internet 23, Firefox 102 or Safari 16, or newer: a phone or a computer brought up to date since late 2023. An older one is told so in a sentence.</p>"),
])
edit("r9b/land/ready9b.sh",[("FROM=${R9A:-9147534} TO=${R9B:-ca369a0}","FROM=${R9A:-76b1a27} TO=${R9B:-cb647b1}")])
print("mended")
