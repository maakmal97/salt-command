/* base.mjs <tree> <kept dir>: keptOf gives, module by module, what run2.mjs wrote; how long each takes */
import fs from "node:fs"; import path from "node:path";
process.env.TREE = process.argv[2]; const kept = process.argv[3], G = "/tmp/claude-0/s/256147073536/scratchpad/r9/gen";
const { generate } = await import(G + "/gen.mjs"), K = await import(G + "/kept.mjs");
const src = (m) => fs.readFileSync(`${process.env.TREE}/engine/${m}.mjs`, "utf8"), files = generate(src), read = new Map(), all = new Map();
for (const [p, text] of files) if (p.includes("/port/") && !p.endsWith("/mod.rs")) { const m = path.basename(p, ".rs"); read.set(m, K.parse(text)); all.set(m, K.tables(read.get(m))); }
for (const [m, items] of read) { const t = Date.now(), text = K.keptOf(m, items, all, src(m.replace(/_/g, "-"))); console.log(m, text === fs.readFileSync(path.join(kept, m + ".rs"), "utf8") ? "same" : "OTHER", Date.now() - t, "ms"); }
