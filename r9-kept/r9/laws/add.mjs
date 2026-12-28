/* add.mjs <tree>: the laws' breaks at the end of the crate's own list, in that list's hand */
import { readFileSync, writeFileSync } from "node:fs";
const [tree] = process.argv.slice(2), f = tree + "/test/engine-crate.mutations.json", src = readFileSync(f, "utf8");
const list = JSON.parse(src), add = JSON.parse(readFileSync(new URL("./breaks.json", import.meta.url), "utf8")).filter((a) => !list.some((m) => m.name === a.name));
const all = [...list, ...add];
/* the same hand as the file's own: read its first entry back both ways */
const hands = [(l) => JSON.stringify(l, null, 1) + "\n", (l) => JSON.stringify(l, null, 2) + "\n", (l) => "[\n" + l.map((m) => " " + JSON.stringify(m)).join(",\n") + "\n]\n", (l) => "[\n" + l.map((m) => "  " + JSON.stringify(m)).join(",\n") + "\n]\n", (l) => "[\n" + l.map((m) => JSON.stringify(m)).join(",\n") + "\n]\n"];
const hand = hands.find((h) => h(list) === src);
if (!hand) { console.log("the list's own hand is another"); process.exit(1); }
writeFileSync(f, hand(all)); console.log(`${list.length} and ${add.length}: ${all.length}`);
