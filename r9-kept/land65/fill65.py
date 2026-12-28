#!/usr/bin/env python3
"""fill65.py <tree> <values.json> <notes.json out>: PR #65 made ready to land. The account of the owner's yes put right (his words of 28 Dec 2026, typed in another session of his, in place of the "Yes to all" of the
27th), the open places filled, and the landing notes. Every needle once or nothing is written. Values: V DAY ORDERS COUNT FROM TO R9."""
import json, os, re, sys
T, V, OUT = sys.argv[1], json.load(open(sys.argv[2], encoding="utf8")), sys.argv[3]
def fill(s):
    for k, v in V.items(): s = s.replace("{{%s}}" % k, str(v))
    return s
E = {}
def edit(p, a, b): E.setdefault(p, []).append((a, b))
edit("MEMORY.md", '''- His words of 27 Dec 2026: "No need for 7 days. 7 orders is enough", then "Yes to all" (read as the plan's open asks: `docs/plan-engine-rust.html`). {{ORDERS}} real
  orders were booked at `both` with no difference ({{FROM}} to {{TO}}), then all three groups went over in one version.
''', '''- His words: "No need for 7 days. 7 orders is enough" (27 Dec 2026); and on 28 Dec 2026, asked whether the Rust engine is switched on for the live Desk and order bookings,
  the Desk's security setting with it, once seven real orders match with no difference: "Yes." {{ORDERS}} real orders were booked at `both` with no difference ({{FROM}}
  to {{TO}}), then all three groups went over in one version.
''')
P = "docs/plan-engine-rust.body.html"
edit(P, '''<p><strong>Your words of 27 Dec 2026:</strong> "Complete Rust now and push to deploy"; "No need for 7 days. 7 orders is enough"; "Yes to all".</p>''',
 '''<p><strong>Your words:</strong> "Complete Rust now and push to deploy" and "No need for 7 days. 7 orders is enough" (27 Dec 2026). On 28 Dec 2026 you were asked, "Once seven real orders match with no difference, do you want the Rust engine switched on for the live Desk and order bookings, including that change to the Desk's security setting?", and answered "Yes."</p>''')
edit(P, '''<p><strong>How they are read:</strong> each group ran beside the JavaScript for seven real orders with no difference, then went over to Rust. "Yes to all" was taken as the asks still open on this page: the Desk's policy may allow WebAssembly (Ask 2), R6's line stands (Ask 5), and the three cut-overs go ahead once their seven orders are clean. Say so if you meant something narrower. The fourteen quiet days before the old JavaScript is deleted (R9) were not named, so they stand.</p>''',
 '''<p><strong>How they are read:</strong> the two engines ran side by side for seven real orders with no difference, then all three groups went over to Rust in one version, and the Desk's policy allows WebAssembly with it (Ask 2). The fourteen quiet days before the old JavaScript is deleted (R9) were not named, so they stand.</p>''')
edit(P, '''<strong>Taken as allowed</strong> by your "Yes to all" of 27 Dec 2026; it went in with the page of R7, in {{V}}.''', '''<strong>Allowed</strong> by your "Yes." of 28 Dec 2026, to a question that named it; it went in with the page of R7, in {{V}}.''')
edit(P, '''ready to use in 3.2 s against 3.3, the longest single block 1.3 s against 1.4, and the 13 places opened one after another in 4.8 s against 6.0 the first time and 4.2 s against 5.2 the second. In Safari's own engine, which an iPhone runs, at a desktop's speed:''', '''the 13 places opened one after another in 4.8 s against 6.0 the first time and 4.2 s against 5.2 the second, no place slower; the Desk itself ready as soon as before (3.5 s, twenty openings of each in turn), and the longest single block as it opens 1.46 s against 1.51. In Safari's own engine, for whoever opens it on an iPhone or a Mac, at a desktop's speed:''')
edit(P, '''<strong>Taken as yes</strong> by the same word.''', '''<strong>Not needed in the end</strong>: R6 came in within it (Where it stands).''')
new = {}
for p, l in E.items():
    t = open(os.path.join(T, p), encoding="utf8").read()
    for a, b in l:
        assert t.count(a) == 1, (p, t.count(a), a[:90]); t = t.replace(a, b)
    new[p] = t
for p in ["wrangler.jsonc", "docs/engine-port/engine-rs.md"]: new[p] = open(os.path.join(T, p), encoding="utf8").read()
for p in new:
    new[p] = fill(new[p]); left = re.findall(r"\{\{[A-Z][A-Z0-9]*\}\}", new[p]); assert not left, (p, left)
    assert "Yes to all" not in new[p], p
    assert not re.search("[\u2013\u2014]", new[p]) or re.search("[\u2013\u2014]", open(os.path.join(T, p), encoding="utf8").read()), p
for p, t in new.items(): open(os.path.join(T, p), "w", encoding="utf8", newline="\n").write(t)
notes = {
 "t": "THE RUST ENGINE ANSWERS, ON THE SERVER AND ON THE DESK",
 "n": [
  "<b>ONE NEW ENGINE.</b> Every price, the book, each order and each fold are now worked out by the engine in Rust, on the server and on the Desk itself. No figure and no word on a screen changes: every place of the Desk was drawn by both engines and compared to the letter.",
  "<b>{{UP}} REAL ORDERS FIRST.</b> Both engines booked them whole, from {{FROM}} to {{TO}}, with no difference between the two.",
  "<b>QUICKER FROM SCREEN TO SCREEN.</b> On the test phone the Desk's 13 places open one after another in 4.8 s where they took 6.0. The Desk itself opens in the time it did before, and its page is 206 KB heavier to fetch, once a version.",
  "<b>AND AS THE BOOK GROWS.</b> With fourteen more months in it, on the laptop's test, Clients opens in 0.9 s where the old engine would take 1.3, and Pricing in 1.4 s where it would take 2.2. The Desk itself would then open a tenth of a second later.",
  "<b>THE OLD ENGINE STILL CHECKS THE NEW ONE</b> each time an order is booked, until it is taken out for good. One word puts it back.",
  "<b>NOTHING ELSE MOVES.</b> No price, amount, count or order changes.",
 ],
 "kind": "minor", "s": "The Rust engine answers, on the server and on the Desk",
 "body": """R6 to R8 of docs/plan-engine-rust.html, on his "Yes." of 28 Dec 2026. SALT_ENGINE goes from both to wasm for all three groups in one version, after {{COUNT}} real
orders booked at both since v1750 with no difference ({{FROM}} to {{TO}}). The Worker, the tools, the folds, the suite and the Desk's page follow that one word, and
the page's policy gains 'wasm-unsafe-eval', which allows WebAssembly and no eval (Ask 2).

On the page the engine's memory is cleared as a screen is drawn (engine-rs/src/rt/sweep.rs), so a book fourteen months longer is drawn within the memory a
phone allows; the Workers' binary is the one compared on the orders, byte for byte.

Until R9 a booking and the Book's view are still worked out by the JavaScript as well and compared before one goes on the record. The way back: SALT_ENGINE at
js in wrangler.jsonc, node tools/engine.mjs --sync, a build and the next version.

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01WgyLGd4MG9DgYQVC4F9YRv""",
}
V["UP"] = V["ORDERS"].upper(); done = {k: ([fill(x) for x in v] if isinstance(v, list) else fill(v)) for k, v in notes.items()}
assert "{{" not in json.dumps(done); json.dump(done, open(OUT, "w", encoding="utf8"), ensure_ascii=False, indent=1); print("filled", ", ".join(new))
