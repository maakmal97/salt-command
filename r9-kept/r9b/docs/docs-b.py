#!/usr/bin/env python3
"""The docs as they stand once the JavaScript engine is gone. docs-b.py <tree> <values.json>; OPEN=1 lets places stay open. Every change is by its heading or its row, so it can be
run again on a newer master."""
import json, os, re, sys
tree, vals = sys.argv[1], json.load(open(sys.argv[2], encoding="utf8"))
here = os.path.dirname(os.path.abspath(__file__))
def rd(p): return open(os.path.join(tree, p), encoding="utf8").read()
def wr(p, t):
    for k, v in vals.items(): t = t.replace("{{%s}}" % k, v)
    open(os.path.join(tree, p), "w", encoding="utf8", newline="\n").write(t)
def sub(t, pat, new, what, n=1, flags=re.S):
    got = re.findall(pat, t, flags)
    assert len(got) == n, "%s: found %d times" % (what, len(got))
    return re.sub(pat, lambda m: new, t, flags=flags)

# ---- the engine's own page
wr("docs/engine-port/engine-rs.md", open(os.path.join(here, "engine-rs.md"), encoding="utf8").read())

# ---- MEMORY.md, its section on the engine
t = rd("MEMORY.md")
t = sub(t, r"## The Rust engine\n.*?(?=\n## )", """## The Rust engine
- **What prices, books and reads the book is `engine-rs/`, compiled**: one engine for the Desk's Worker, the tools, the folds, the suite and the Desk's page. The JavaScript it
  was written from went at {{B}} ({{BDAY}}), on his word of {{BWORDDAY}}: "{{BWORD}}". `engine/<module>.mjs` are faces that hand on its exports; `engine/rules.mjs` still
  sets the pricing tables. How it is changed, crossed and proved: `docs/engine-port/engine-rs.md`.
- **After any edit to `engine-rs/` or `engine/rules.mjs`**: `node tools/wasm.mjs --build`, `node tools/engine.mjs --sync`, `npm run build`. The gate refuses a step left out.
- **No switch is left**: `SALT_ENGINE` is read by nothing but the tools that set an older engine beside this one. The way back is the version before, which holds both.
- What cannot be handed to it is refused with an error that begins `engine <module>.<function>: not carried:`, and nothing has been written. One in the Desk Worker's log (the
  first of each kind and each hundredth) is a fault to look into.
""", "MEMORY.md's section")
wr("MEMORY.md", t)

# ---- DESK.md, the rows of the files that carry a rule
t = rd("docs/DESK.md")
t = sub(t, r"\| `engine-rs/src/port/\*\.rs`, `engine-rs/src/rt/words\.rs` \|[^\n]*\n\| `engine/wasm\.mjs`, `engine/twins\.mjs` \|[^\n]*\n\| `tools/engine-page\.mjs` \|[^\n]*\n",
"""| `engine-rs/src/port/*.rs`, `engine/rules.mjs` | The ONE source of what prices, books and reads the book, and of the tables it prices by. After an edit: `tools/wasm.mjs --build`, `tools/engine.mjs --sync`, `npm run build` (`docs/engine-port/engine-rs.md`) |
| `engine-rs/src/port/rules.rs`, `engine-rs/src/rt/words.rs` | GENERATED, the first from `engine/rules.mjs` by `tools/rulesync.mjs`, the second from the crate's own sources by `tools/words.mjs`; `tools/wasm.mjs --build` runs both. Never edit them |
| `engine/wasm.mjs`, `engine/twins.mjs` | The ONE loader of the compiled engine, and the ONE way a call crosses, in a Worker, in Node and on the page. The other `engine/<module>.mjs` it answers for are faces: they hand on their exports by name and hold no rule |
| `tools/engine-page.mjs` | The engine as the page carries it, written into the master by `tools/engine.mjs --sync`; `public/_headers` must let the page run it (`'wasm-unsafe-eval'`), and `--check` refuses one that does not |
""", "DESK.md's rows")
wr("docs/DESK.md", t)

# ---- WORKING.md, the engine and the build id
t = rd("docs/WORKING.md")
t = sub(t, r"a binary from\s+`node tools/wasm\.mjs --pull` or `--build` is followed by `npm run build` too\.", """a binary from
  `node tools/wasm.mjs --build` is followed by `npm run build` too.""", "WORKING.md's --pull")
t = sub(t, r"\*\*An edit to one of the engine's own modules is\s+written in Rust as well\*\*.*?\(`docs/engine-port/engine-rs\.md`\)\.",
"""**An edit to the engine is made in
  `engine-rs/`, or in `engine/rules.mjs` for a pricing table** ({{BDAY}}): `node tools/wasm.mjs --build`, `node tools/engine.mjs --sync`, then
  `npm run build`, or the gate refuses it (`docs/engine-port/engine-rs.md`).""", "WORKING.md's line")
wr("docs/WORKING.md", t)

# ---- TRAPS.md
t = rd("docs/TRAPS.md")
t = sub(t, r"exports no `createProgram`, which `tools/freenames\.mjs`[^\n]*? call \(", "exports no `createProgram`, which `tools/freenames.mjs` calls; `tools/maker-geosync.mjs`, `tools/rulesync.mjs`, `tools/stmt-publish.mjs` and `test/desk-tap.mjs` use the package too (", "TRAPS.md's TypeScript")
wr("docs/TRAPS.md", t)

# ---- r3.md, the dated record's head
t = rd("docs/engine-port/r3.md")
t = sub(t, r"\nStage R3 of `docs/plan-engine-rust\.html`\. Nothing is switched to these yet\. They are the parts of the language that the Rust engine must reproduce before it can be compared with the old engine byte for byte\.",
"\nStage R3 of `docs/plan-engine-rust.html`. Nothing was switched to these yet when this was written. They are the parts of the language that the Rust engine had to reproduce before it could be compared with the old engine byte for byte.", "r3.md's opening")
wr("docs/engine-port/r3.md", t)

# ---- the plan's page: where it stands
p = "docs/plan-engine-rust.body.html"
t = rd(p)
t = sub(t, r'<span class="amb-chip amb-chip--glass">Plan 3 of 3, [^<]*</span>', '<span class="amb-chip amb-chip--glass">Plan 3 of 3, done {{BDAY}}</span>', "the plan's chip")
t = sub(t, r'<p class="amb-hero__time">.*?</p>', '<p class="amb-hero__time">Done. The Rust answers alone since {{V}}, {{DAY}}, and the old JavaScript is out since {{B}}, {{BDAY}}. {{ORDERS}} real orders were booked both ways first with no difference between the two.</p>', "the plan's time")
t = sub(t, r'<section class="amb-sec" id="stands">.*?</section>', open(os.path.join(here, "stands.html"), encoding="utf8").read().rstrip("\n"), "the plan's section")
wr(p, t)

if not os.environ.get("OPEN"):
    for f in ["MEMORY.md", "docs/DESK.md", "docs/WORKING.md", "docs/TRAPS.md", "docs/engine-port/engine-rs.md", "docs/engine-port/r3.md", p]:
        left = re.findall(r"\{\{[A-Z][A-Z0-9]*\}\}", rd(f)); assert not left, (f, left)
print("the docs are written")
