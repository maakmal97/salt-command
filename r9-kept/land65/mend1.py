"""The last readers' findings on the switch's texts, and the needle that would have stood in the way back. mend1.py <tree>"""
import json, sys, os
T = sys.argv[1]
def edit(p, pairs):
    f = os.path.join(T, p); t = open(f, encoding="utf-8", newline="").read()
    for a, c in pairs:
        assert t.count(a) == 1, (p, t.count(a), a[:90]); t = t.replace(a, c)
    open(f, "w", encoding="utf-8", newline="").write(t); print("  ", p, len(pairs))

edit("MEMORY.md", [
 ("""- **The Rust answers alone since v1760 (29 Dec 2026)**: in the Desk's Worker, in the tools, the folds and the suite, and on the Desk's page. Every module of `engine/` that
  prices, books or reads the book is in it (`engine-rs/`), written from the JavaScript by `tools/rustgen.mjs`. The JavaScript is still the source a rule is changed in,
  and answers for the few things that cannot be handed over. How it is made, crossed and proved: `docs/engine-port/engine-rs.md`.""",
  """- **The Rust answers alone since v1760 (29 Dec 2026)**: in the Desk's Worker, in the tools, the folds and the suite, and on the Desk's page. Fourteen modules of `engine/`,
  all that prices and books, are in it (`engine-rs/`), written from the JavaScript by `tools/rustgen.mjs`; `measure.mjs`, the measures drawn from their answers, stays
  JavaScript. The JavaScript is still the source a rule is changed in, and answers for the few things that cannot be handed over. How it is made, crossed and proved:
  `docs/engine-port/engine-rs.md`."""),
 ("""Quiet means no line in the
  Desk Worker's log that says `answered by the JavaScript`, and no page that says it cannot run. Each booking has its own line there: `engine wasm: entry <id>`.""",
  """Quiet means no line
  of the engine's in the Desk Worker's log that says `differs` or `answered by the JavaScript`, and no page that says it cannot run: no log shows that one, so he is
  asked. The log keeps seven days, so it is read once a week and each reading written on R9's pull request. Each booking has its own line there: `engine wasm: entry <id>`."""),
])
edit("docs/engine-port/engine-rs.md", [
 ("""What it costs, in Node (27 Dec 2026): the live book""", """What it costs, in Node (27 and 28 Dec 2026): the live book"""),
 ("""A view of twenty open entries takes 9 ms in JavaScript and 70 at `both` or at `wasm`, a booking
3, 31 and 16, each working out what the next section says.""", """A view of twenty open entries takes 8 ms in JavaScript, 61 at `both` and 57 at `wasm`, a
booking 3, 26 and 14, each working out what the next section says."""),
 ("""A browser that runs no WebAssembly (an iPhone in Lockdown Mode) is told so in a sentence, in place of a page with nothing on it.""",
  """A browser that runs no WebAssembly (an iPhone in Lockdown Mode), or that does not know the policy's word (before Chrome 97, Samsung Internet 18, Firefox 102 or
Safari 16, all of 2022), is told so in a sentence, in place of a page with nothing on it. No log shows it: who meets it has to say so."""),
 ("""**None of these for fourteen days is what R9 waits for** |""", """**None of these, and none that says `differs`, for fourteen days is what R9 waits for** |"""),
 ("""A Worker asks the engine some two thousand things while it starts, where its log keeps nothing: those lines are said by its first request.""",
  """A Worker asks the engine some two thousand things while it starts, where its log keeps nothing: those lines are said by its first request. Cloudflare keeps the log for
seven days and no longer, so the fourteen are read once a week, each reading written on R9's pull request."""),
 ("""the compiled page against today's, place by place and call by call""", """the compiled page against the same page on the JavaScript, place by place and call by call"""),
])
edit("docs/plan-engine-rust.body.html", [
 ("""Group A's count starts again: its Rust, first written by hand, left out half a sentence of one refusal, and is now written by the same tool as the rest. Rust answers since v1760""",
  """Group A's Rust, first written by hand, had left out half a sentence of one refusal, so it is now written by the same tool as the rest and was counted again with them. Rust answers since v1760"""),
 ("""Since v1750 a booking, and the Book's view of the open entries, are also worked out whole by the old JavaScript and compared before anything is written, until R9. With it, booking one entry takes the server 16 ms against 3, and the view of 20 open entries 73 ms against 9""",
  """Since v1750 both engines work a booking, and the Book's view of the open entries, out whole, and the two are compared before anything is written, until R9. With it, booking one entry takes the server 14 ms against 3, and the view of 20 open entries 57 ms against 8"""),
 ("""The Workers and Node take this same road in place of text, so what was compared on your orders is what the page runs.""",
  """The Workers and Node take this same road in place of text, so it is the road your orders were compared on. The page has a build of the engine to itself, made for speed and clearing its memory as it goes: the suite compares that one, place by place and to the letter, and no real order has."""),
 ("""each cut-over's seven-day count""", """each cut-over's count of seven real orders"""),
])
edit("test/engine-page.mutations.json", [
 ('''  "name": "P7 the page carries the engine and the policy will not have it",
  "file": "public/_headers",
  "find": "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval';",
  "replace": "script-src 'self' 'unsafe-inline';"''',
  '''  "name": "P7 the policy says the word once more than the switch asks, wherever the switch stands",
  "file": "public/_headers",
  "find": "; style-src 'self'",
  "replace": " 'wasm-unsafe-eval'; style-src 'self'"'''),
])
