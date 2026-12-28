#!/usr/bin/env python3
"""What R9a's landing changes in the standing texts. docs-a.py <tree> <values.json: A, ADAY>"""
import json, os, sys
tree, V = sys.argv[1], json.load(open(sys.argv[2], encoding="utf8"))
def edit(p, pairs):
    f = os.path.join(tree, p); t = open(f, encoding="utf8", newline="").read()
    for a, c in pairs:
        assert t.count(a) == 1, (p, t.count(a), a[:90])
        for k, v in V.items(): c = c.replace("{{%s}}" % k, v)
        t = t.replace(a, c)
    open(f, "w", encoding="utf8", newline="").write(t)
edit("MEMORY.md", [("""- **Left: R9**, the JavaScript's own bodies taken out. It waits for the plan's fourteen quiet days, to 12 Jan 2027, which his words did not name. Quiet means no line
""", """- **R9's first half is {{A}} ({{ADAY}})**: the engine in the form that stays, its memory cleared as it works in the Workers' build too. Both binaries moved there. A change
  of the engine's after it moves them again, and the second half's work is then to be taken over that change first.
- **Left: R9's second half**, the JavaScript's own bodies taken out. It waits for the plan's fourteen quiet days, to 12 Jan 2027, which his words did not name. Quiet means no line
""")])
edit("docs/plan-engine-rust.body.html", [('<th scope="row">R9</th><td data-label="Done">Nothing: it waits for fourteen quiet days, to 12 Jan 2027</td><td data-label="Left">The old bodies, and every needle moved to its Rust line</td>',
  '<th scope="row">R9</th><td data-label="Done">The first half, live since {{A}}: the engine in the form that stays, still checked by the old one, and the three laws asked of books made up at random at every run of the checks</td><td data-label="Left">The old bodies, and every needle moved to its Rust line, after fourteen quiet days, to 12 Jan 2027</td>')])
print("the standing texts are written")
