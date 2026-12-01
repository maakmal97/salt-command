/* test/pins.mjs: THE PIN PRE-CHECK NAMES EVERY CHECK AND NEEDLE THAT HOLDS THE TEXT A CHANGE WILL MOVE (01 Dec 2026, the build-speed lane, fix 3).
 *
 * tools/pins.mjs <old text>... lists, before the suite runs, each line of test/*.mjs and each needle of a test/ mutation manifest that holds that
 * text, with the section that runs it, so a re-aim is made with the change and not found by a red suite (101 of 472 commits to v1580 re-aimed a
 * pin). It reduces both sides to letters and digits, each escape read as what it stands for, so `[.]`, `\.`, a regex's `\s*`, a string's `\n`, a
 * quote style or a wrapped line do not hide one. Drawn here over a small checkout in a temp folder: test modules, a harness two levels down, a
 * module the prelude imports, manifests named with a dot and with a hyphen, a shard file and a verify.mjs of a prelude and three sections; each
 * check is red under its own mutation (test/pins.mutations.json). Checks 12 to 15 and the wider 10 and 11 follow the review of 01 Dec 2026:
 *   1  a pin written with its dots in brackets is found, in the module and in the section's own lines
 *   2  a pin wrapped over two lines is found, at the line it starts on
 *   3  case does not hide a pin, and a near miss is not one
 *   4  a module's line is placed under the section that imports it, a verify.mjs line under the section it stands in
 *   5  a manifest's needle is found at its entry's name, under its module's section; the replacement it writes is not a pin
 *   6  every line holding the text is listed, not the first
 *   7  two needles on one line are one row naming both; a needle that is nowhere is not named
 *   8  a shard file (a dot file the suite writes and deletes) is never read
 *   9  a text with no letter or digit is refused, not matched everywhere
 *  10  the command: exit 1 and the rows when a pin is held, saying how many of the texts are pinned and which are not; exit 0 and a word
 *      when none is; exit 2 when asked nothing, given a text with no letter or digit, or a checkout it cannot read
 *  11  a row says where, which section and what it holds; a needle's row names its module's section to rerun with --mutations and the
 *      needle section, and says so when no section runs its module
 *  12  a manifest named with a hyphen is read, under its module's section
 *  13  an escape is read as what it stands for: a regex's \s and a string's \n are gaps, a \. and a [.] each hide nothing on a line of
 *      their own, \u and \x name their character, and \\ is one backslash, so the letter after it stays
 *  14  a needle inside a whole line of code given is named, one of fewer than four letters and digits is not
 *  15  a module named as ../test/, one imported by a module a section runs, one the prelude imports and a prelude line each have their section */
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { pins, say, NEEDLES, PRELUDE } from "../tools/pins.mjs";

const TOOL = fileURLToPath(new URL("../tools/pins.mjs", import.meta.url));
const J = JSON.stringify;

export async function run({ ok }) {
  const root = mkdtempSync(join(tmpdir(), "pins-"));
  try {
    mkdirSync(join(root, "test"));
    const put = (f, text) => writeFileSync(join(root, "test", f), text);
    const S = "section(";
    const ALPHA = "Alpha: the shelf says its cover (01 Dec 2026)", BETA = "Beta: the rail has its count", GAMMA = "Gamma: the door, through its harness";
    /* the shape of the real verify.mjs: a prelude importing a module, then sections opening at column 0, each importing the module it runs */
    put("verify.mjs", [
      'import { kit } from "./kit.mjs";',                                                              /* line 1: a prelude import */
      'const PRE = "Prelude door words";',                                                            /* line 2: a prelude line */
      S + '"' + ALPHA + '");',
      "await (async () => {",
      '  await (await import("./alpha.mjs")).run({ ok });',
      '  ok(shown === "Stock cover: [.] 3 units", "the shelf reads Stock cover");',                  /* line 6 */
      "})();",
      "",
      S + '"' + BETA + '");',
      "await (async () => {",
      '  await (await import("./beta.mjs")).run({ ok });',
      '  ok(rail === "Rail count", "the rail");',                                                     /* line 12 */
      "})();",
      "",
      S + '"' + GAMMA + '");',
      "await (async () => {",
      '  await (await import("../test/gamma.mjs")).run({ ok });',                                      /* named as ../test/ */
      "})();",
      "",
      "console.log(`\\n${pass} passed`);",
      ""].join("\n"));
    put("alpha.mjs", [
      "export async function run({ ok }) {",
      '  ok(text === "stock cover" + "[.] 3 units", "brackets");',                                    /* line 2: a bracketed dot */
      '  ok(a === "unrelated", "nothing here");',
      '  ok(wrapped === "Stock " +',                                                                   /* line 4: the head of a wrap */
      '    "cover: 3 units", "wrapped");',
      '  ok(late === "The Stock Cover 3 units again", "the third");',                                  /* line 6 */
      '  ok(escaped === "Stock cover \\. 3  units", "an escaped dot");',                               /* line 7: \. */
      '  ok(/Stock\\s+cover:\\s*3 units/.test(x), "a regex gap");',                                    /* line 8: \s */
      '  ok(nl === "Stock cover:\\n3 units", "a string\'s newline");',                                 /* line 9: \n */
      '  ok(u === "Stock\\u0020cover 3 \\x75nits", "named characters");',                              /* line 10: \u and \x */
      '  ok(p === "C:\\\\salt door", "a path");',                                                      /* line 11: \\ then a letter */
      "}",
      ""].join("\n"));
    put("beta.mjs", ["export async function run({ ok }) {", '  ok(rail === "Rail count", "the rail");', "}", ""].join("\n"));
    put("beta.mutations.json", J([
      { name: "the shelf is not covered", file: "src/shelf.js", find: "Stock cover: 3", replace: "Stock level: 3" },
      { name: "the rail is not counted", file: "src/rail.js", find: "Rail count", replace: "Rail total" },
      { name: "a mutation that writes the words", file: "src/rail.js", find: "Cover reads", replace: "Rail count and Stock cover: 3 units" },
      { name: "a short needle", file: "src/rail.js", find: "go()", replace: "stop()" }], null, 1));
    put("lonely.mutations.json", J([{ name: "a manifest no section runs", find: "Stock cover 3 units", replace: "x" }], null, 1));
    put("gamma.mjs", ['import { door } from "./harness.mjs";', "export async function run({ ok }) {", '  ok(door() === "Gamma door 7", "the door");', "}", ""].join("\n"));
    put("harness.mjs", ['export const door = () => "Harness door words";', ""].join("\n"));
    put("kit.mjs", ['export const kit = () => "Kit door words";', ""].join("\n"));
    put("gamma-mutations.json", J([{ name: "a hyphen-named manifest", file: "src/g.js", find: "Gamma door 7", replace: "Gamma door 8" }], null, 1));
    put(".shard-0.mjs", 'ok(true, "Stock cover: 3 units");\n');

    const got = pins(root, ["Stock cover 3 units"]);
    const at = (rows, file, line) => rows.find((r) => r.file === file && r.line === line);
    /* 1 */
    const a2 = at(got, "test/alpha.mjs", 2), v6 = at(got, "test/verify.mjs", 6);
    ok(!!a2 && !!v6 && a2.needles.length === 1 && a2.needles[0] === "Stock cover 3 units",
      "a pin written with its dot in brackets is found, in the module and in verify.mjs's own lines: " + J(got.map((r) => r.file + ":" + r.line)));
    /* 2 */
    const a4 = at(got, "test/alpha.mjs", 4);
    ok(!!a4 && !at(got, "test/alpha.mjs", 5), "a pin wrapped over two lines is found at the line it starts on: " + J(got.filter((r) => r.file === "test/alpha.mjs").map((r) => r.line)));
    /* 3 */
    /* the manifests' rows aside: a text holding a needle names it too (check 14), and this one holds two */
    const upper = pins(root, ["STOCK COVER 3 UNITS AGAIN"]).filter((r) => !r.manifest), near = pins(root, ["Stock level 3 units"]);
    ok(upper.length === 1 && upper[0].line === 6 && near.length === 0, "case does not hide a pin, and a near miss is not one: " + J([upper.map((r) => r.line), near.length]));
    /* 4 */
    ok(!!a2 && !!v6 && J(a2.sections) === J([ALPHA]) && J(v6.sections) === J([ALPHA])
      && J(pins(root, ["Rail count"]).filter((r) => !r.file.endsWith(".json")).map((r) => r.sections)) === J([[BETA], [BETA]]),
    "a module's line is under the section that imports it and a verify.mjs line under the section it stands in, not under another: " + J([a2 && a2.sections, v6 && v6.sections]));
    /* 5 */
    const m = pins(root, ["Rail count"]).filter((r) => r.file === "test/beta.mutations.json"), shelf = pins(root, ["Stock cover 3"]).filter((r) => r.file === "test/beta.mutations.json");
    ok(m.length === 1 && m[0].name === "the rail is not counted" && m[0].line === 9 && J(m[0].sections) === J([BETA]) && shelf.length === 1 && shelf[0].name === "the shelf is not covered",
      "a manifest's needle is found at its entry's name under its module's section, and the replacement a mutation writes is not a pin: " + J([m.map((r) => [r.name, r.line]), shelf.map((r) => r.name)]));
    /* 6 */
    const alpha = got.filter((r) => r.file === "test/alpha.mjs").map((r) => r.line);
    ok(J(alpha) === J([2, 4, 6, 7, 8, 9, 10]), "every line holding the text is listed, not the first: " + J(alpha));
    /* 7 */
    const two = pins(root, ["Stock cover", "Rail count", "nowhere at all"]), row = at(two, "test/alpha.mjs", 2), miss = two.some((r) => r.needles.includes("nowhere at all"));
    const both = pins(root, ["Stock cover", "cover 3 units"]).filter((r) => r.file === "test/alpha.mjs" && r.line === 2);
    ok(!!row && J(row.needles) === J(["Stock cover"]) && two.filter((r) => r.file === "test/verify.mjs" && r.line === 6).length === 1 && !miss
      && both.length === 1 && J(both[0].needles) === J(["Stock cover", "cover 3 units"]),
    "two needles on one line are one row naming both, and a needle that is nowhere is named in none: " + J(two.map((r) => [r.file, r.line, r.needles])));
    /* 8 */
    ok(!got.some((r) => r.file.includes(".shard-")) && !pins(root, ["Stock cover"]).some((r) => r.file.includes(".shard-")), "a shard file is never read: " + J(got.map((r) => r.file)));
    /* 9 */
    let code = null;
    try { pins(root, ["...", "  "]); } catch (e) { code = e.code; }
    ok(code === "EMPTY", "a text with no letter or digit is refused, not matched everywhere: " + code);
    /* 10 */
    const cli = (...a) => spawnSync(process.execPath, [TOOL, "--root", root, ...a], { encoding: "utf8" });
    const hit = cli("Stock cover 3 units"), none = cli("nothing of this anywhere"), bare = spawnSync(process.execPath, [TOOL], { encoding: "utf8" });
    const dots = cli("..."), half = cli("Stock cover 3 units", "nothing of this anywhere");
    const empty = mkdtempSync(join(tmpdir(), "pins-empty-")), lost = spawnSync(process.execPath, [TOOL, "--root", empty, "Stock cover"], { encoding: "utf8" });
    rmSync(empty, { recursive: true, force: true });
    ok(hit.status === 1 && /test\/alpha\.mjs:2 /.test(hit.stdout) && /pin 1 of 1 text: /.test(hit.stdout) && none.status === 0 && /no check or needle pins that text/.test(none.stdout) && bare.status === 2,
      "the command exits 1 with its rows when a pin is held, 0 with a word when none is, 2 when asked nothing: " + J([hit.status, none.status, bare.status]));
    ok(dots.status === 2 && dots.stdout === "" && /no letter or digit/.test(dots.stderr) && lost.status === 2 && lost.stdout === "",
      "the command exits 2 with nothing on its output for a text with no letter or digit and for a checkout it cannot read: " + J([dots.status, dots.stdout, lost.status, lost.stderr.trim().slice(0, 80)]));
    ok(half.status === 1 && / pin 1 of 2 texts: re-aim each with the change; nothing pins "nothing of this anywhere"\n$/.test(half.stdout),
      "the closing line counts the texts a line pins, not every text asked, and names those nothing pins: " + J(half.stdout.split("\n").slice(-2)));
    /* 11 */
    const lone = at(got, "test/lonely.mutations.json", 3);
    ok(!!lone && J(lone.sections) === "[]" && /\(no section found\), and "12 Oct 2026: every mutation needle"/.test(say(lone)) && !!a2 && /^test\/alpha\.mjs:2 {2}section: "Alpha: the shelf says its cover \(01 Dec 2026\)" {2}holds: "Stock cover 3 units"$/.test(say(a2)),
      "a row says where, the section and what it holds, and says so when no section runs the file: " + (lone && say(lone)));
    ok(NEEDLES === "12 Oct 2026: every mutation needle" && m.length === 1 && say(m[0]) === 'test/beta.mutations.json:9 [needle "the rail is not counted"]  section: "' + BETA + '" with --mutations test/beta.mutations.json, and "' + NEEDLES + '"  holds: "Rail count"',
      "a needle's row names its module's section, to rerun with --mutations on its manifest, and the needle section a stale needle turns red: " + (m.length ? say(m[0]) : "no row"));
    /* 12 */
    const g = pins(root, ["Gamma door 7"]).filter((r) => r.file === "test/gamma-mutations.json");
    ok(g.length === 1 && g[0].name === "a hyphen-named manifest" && J(g[0].sections) === J([GAMMA]),
      "a manifest named with a hyphen is read, under its module's section: " + J(g.map((r) => [r.name, r.sections])));
    /* 13 */
    ok(!!at(got, "test/alpha.mjs", 8) && !!at(got, "test/alpha.mjs", 9),
      "a regex's \\s and a string's \\n between words are gaps, not letters: " + J(alpha));
    ok(!!at(got, "test/alpha.mjs", 2) && !!at(got, "test/alpha.mjs", 7),
      "a bracketed dot and an escaped dot, each on a line of its own, hide nothing: " + J(alpha));
    const path = pins(root, ["salt door"]).filter((r) => r.file === "test/alpha.mjs").map((r) => r.line);
    ok(!!at(got, "test/alpha.mjs", 10) && J(path) === J([11]),
      "\\u and \\x name their character, and \\\\ is one backslash, so the letter after it stays: " + J([alpha, path]));
    /* 14 */
    const line = pins(root, ['if (rail === "Rail count" && ready) { go(); }']).filter((r) => r.file === "test/beta.mutations.json");
    ok(J(line.map((r) => r.name)) === J(["the rail is not counted"]),
      "a needle inside a whole line of code given is named, and one of fewer than four letters and digits is not: " + J(line.map((r) => r.name)));
    /* 15 */
    const where = (text, file) => (pins(root, [text]).find((r) => r.file === file) || { sections: null }).sections;
    const sec = { gamma: where("Gamma door 7", "test/gamma.mjs"), harness: where("Harness door words", "test/harness.mjs"), kit: where("Kit door words", "test/kit.mjs"),
      preludeLine: where("Prelude door words", "test/verify.mjs") };
    ok(J(sec.gamma) === J([GAMMA]), "a module a section names as ../test/ is under that section: " + J(sec.gamma));
    ok(J(sec.harness) === J([GAMMA]), "a module imported by a module a section runs is under that section: " + J(sec.harness));
    ok(J(sec.kit) === J([PRELUDE]) && J(sec.preludeLine) === J([PRELUDE]),
      "a module the prelude imports, and a line of the prelude, run in every section: " + J([sec.kit, sec.preludeLine]));
  } finally { rmSync(root, { recursive: true, force: true }); }
}
