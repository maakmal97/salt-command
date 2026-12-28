/* more.mjs <kept tree>: writes more.json, the breaks said by hand once the mover had ended, and those that go, each with what took its place. Each find is seen to stand once. */
import fs from "node:fs"; const T = process.argv[2], P = (m) => "engine-rs/src/port/" + m + ".rs", OWN = "V::num(1.0)";
const clock = (name, file, find, replace) => ({ manifest: "engine-r2c.mutations.json", name, to: name.replace("reads the wall clock", "reads an instant of its own"), file: P(file), find, replace });
const entry = (f, head, tidy) => clock(`C1: ${f} reads the wall clock`, "stages", head + (tidy ? "    js::tidy(|| {\n        " : "    ") + "let at = atOf(now);", head + (tidy ? "    js::tidy(|| {\n        " : "    ") + `let at = atOf(now.or(|| ${OWN}));`);
const gone = (manifest, names, why) => names.map((name) => ({ manifest, name, gone: true, why }));
const MORE = [
  { manifest: "engine-r2a.mutations.json", name: "A4: klToday reads the wall clock", to: "A4: klToday reads an instant of its own", file: P("held"), find: "js::add(position::now(), 8.0 * 3600000.0)", replace: `js::add(${OWN}, 8.0 * 3600000.0)` },
  entry("amendEntry", "pub fn amendEntry(order: V, code: V, figs: V, was: V, now: V, mode: V) -> V {\n", true),
  entry("pendingEntry", "pub fn pendingEntry(order: V, code: V, now: V) -> V {\n", false),
  entry("payEntry", "pub fn payEntry(order: V, code: V, amount: f64, now: V, cash: V) -> V {\n", false),
  entry("handoverEntry", "pub fn handoverEntry(order: V, code: V, units: f64, now: V) -> V {\n", true),
  entry("closeEntry", "pub fn closeEntry(order: V, code: V, now: V) -> V {\n", true),
  entry("cancelEntry", "pub fn cancelEntry(order: V, code: V, why: V, now: V) -> V {\n", false),
  clock("C1: stageAt reads the wall clock", "stages", "            d\n        } else {\n            atOf(now)", `            d\n        } else {\n            atOf(now.or(|| ${OWN}))`),
  clock("C1: klDate reads the wall clock", "stages", "let t: f64 = dates::get_time(atOf(now));", `let t: f64 = dates::get_time(atOf(now.or(|| ${OWN})));`),
  clock("C1: loyaltyWalk reads the wall clock", "position", "js::add(now(), 8.0 * 3600000.0)", `js::add(${OWN}, 8.0 * 3600000.0)`),
  ...gone("engine-r2b.mutations.json", ["L3: textOrder reads the language tables again", "L3: textOrder reads Intl's collator"], "no such name: the crate has no language tables, and what it may ask of its host is a closed list (L3)"),
  /* those whose thing is held now by a break of the section's own, on the file it now stands in, or by the compiler */
  ...gone("engine-r2a.mutations.json", ["A1: the fold takes the vault check from src/ again", "A1: the stages take withPending, heldFor and bandFor from the drafter again", "A1: held.mjs reaches its sibling by a path that leaves engine/", "A1: a bare import of a src/ file for its side effect", "A1: a dynamic import of a src/ file", "A1: a dynamic import by a template string, which the scan cannot follow"],
    "a face imports the loader alone and the crate nothing but its own source: a crate it does not list, or a module that is not there, does not compile (E0432), and the section's new breaks of A1 hold the faces"),
  ...gone("engine-r2a.mutations.json", ["A3: a second heldFor in another engine file"], "two functions of one name in a module do not compile (E0428); in another module, the section's new break of A3 holds it"),
  ...gone("engine-r2c.mutations.json", ["C2: setNow returns nothing", "C2: null keeps the set clock", "C2: a value that is no instant is taken", "C2: a value that is no instant clears the clock", "C2: a Date is read as no instant"],
    "the clock is the loader's now, engine/wasm.mjs: the section's new breaks of C2 are the same five there"),
  ...gone("engine-r2c.mutations.json", ["C4: the booking law reads the wall clock", "C4: the booking law makes a Date of the present"], "the crate has no clock to read: it asks its host's in one place, and the section's new breaks of C4 hold that"),
  ...gone("engine-r5.mutations.json", ["R5 reservedRids left outside the switch", "R5 oneoff goes under group B's switch"], "there is no switch"),
];
const bad = []; for (const h of MORE) { const l = JSON.parse(fs.readFileSync(`${T}/test/${h.manifest}`, "utf8")).filter((m) => m.name === h.name).length, n = h.gone ? 1 : fs.readFileSync(`${T}/${h.file}`, "utf8").split(h.find).length - 1; if (l !== 1 || n !== 1) bad.push([h.name, l, n]); }
fs.writeFileSync(new URL("./more.json", import.meta.url), JSON.stringify(MORE, null, 1)); console.log(MORE.length, "written;", bad.length ? "NOT AS THEY SHOULD BE: " + JSON.stringify(bad) : "each stands once");
