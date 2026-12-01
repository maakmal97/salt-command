/* test/pins.mjs: THE PIN PRE-CHECK NAMES EVERY CHECK AND NEEDLE THAT HOLDS THE TEXT A CHANGE WILL MOVE (01 Dec 2026, the build-speed lane, fix 3).
 *
 * tools/pins.mjs <old text>... lists, before the suite runs, each line of test/*.mjs and each needle of test/*.mutations.json that holds that text,
 * with the section that runs it, so a re-aim is made with the change and not found by a red suite (101 of 472 commits to v1580 re-aimed a pin). It
 * reduces both sides to letters and digits, so `[.]`, `\.`, a quote style or a wrapped line do not hide one. Drawn here over a small checkout in a
 * temp folder, two test modules, a manifest, a shard file and a verify.mjs of two sections; each check is red under its own mutation
 * (test/pins.mutations.json):
 *   1  a pin written with its dots in brackets and its figure spaced differently is found, in the module and in the section's own lines
 *   2  a pin wrapped over two lines is found, at the line it starts on
 *   3  case does not hide a pin, and a near miss is not one
 *   4  a module's line is placed under the section that imports it, a verify.mjs line under the section it stands in
 *   5  a manifest's needle is found at its entry's name, under its module's section; the replacement it writes is not a pin
 *   6  every line holding the text is listed, not the first
 *   7  two needles on one line are one row naming both; a needle that is nowhere is not named
 *   8  a shard file (a dot file the suite writes and deletes) is never read
 *   9  a text with no letter or digit is refused, not matched everywhere
 *  10  the command: exit 1 and the rows when a pin is held, exit 0 and a word when none, exit 2 when asked nothing
 *  11  a row says where, which section and what it holds, and says so when no section runs the file */
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { pins, say } from "../tools/pins.mjs";

const TOOL = fileURLToPath(new URL("../tools/pins.mjs", import.meta.url));
const J = JSON.stringify;

export async function run({ ok }) {
  const root = mkdtempSync(join(tmpdir(), "pins-"));
  try {
    mkdirSync(join(root, "test"));
    const put = (f, text) => writeFileSync(join(root, "test", f), text);
    const S = "section(";
    /* the shape of the real verify.mjs: a section opens at column 0 and imports the module it runs */
    put("verify.mjs", [
      S + '"Alpha: the shelf says its cover (01 Dec 2026)");',
      "await (async () => {",
      '  await (await import("./alpha.mjs")).run({ ok });',
      '  ok(shown === "Stock cover: [.] 3 units", "the shelf reads Stock cover");',
      "})();",
      "",
      S + '"Beta: the rail has its count");',
      "await (async () => {",
      '  await (await import("./beta.mjs")).run({ ok });',
      '  ok(rail === "Rail count", "the rail");',
      "})();",
      "",
      "console.log(`\\n${pass} passed`);",
      ""].join("\n"));
    put("alpha.mjs", [
      "export async function run({ ok }) {",
      '  ok(text === "stock cover" + "[.] 3 units", "the line reads Stock cover \\\\. 3  units");',   /* line 2 */
      '  ok(a === "unrelated", "nothing here");',
      '  ok(wrapped === "Stock " +',                                                                   /* line 4: the head of a wrap */
      '    "cover: 3 units", "wrapped");',
      '  ok(late === "The Stock Cover 3 units again", "the third");',                                  /* line 6 */
      "}",
      ""].join("\n"));
    put("beta.mjs", ["export async function run({ ok }) {", '  ok(rail === "Rail count", "the rail");', "}", ""].join("\n"));
    put("beta.mutations.json", J([
      { name: "the shelf is not covered", file: "src/shelf.js", find: "Stock cover: 3", replace: "Stock level: 3" },
      { name: "the rail is not counted", file: "src/rail.js", find: "Rail count", replace: "Rail total" },
      { name: "a mutation that writes the words", file: "src/rail.js", find: "Cover reads", replace: "Rail count and Stock cover: 3 units" }], null, 1));
    put("lonely.mutations.json", J([{ name: "a manifest no section runs", find: "Stock cover 3 units", replace: "x" }], null, 1));
    put(".shard-0.mjs", 'ok(true, "Stock cover: 3 units");\n');

    const got = pins(root, ["Stock cover 3 units"]);
    const at = (rows, file, line) => rows.find((r) => r.file === file && r.line === line);
    /* 1 */
    const a2 = at(got, "test/alpha.mjs", 2), v4 = at(got, "test/verify.mjs", 4);
    ok(!!a2 && !!v4 && a2.needles.length === 1 && a2.needles[0] === "Stock cover 3 units",
      "a pin written with its dots in brackets, escaped or its figure spaced differently is found, in the module and in verify.mjs's own lines: " + J(got.map((r) => r.file + ":" + r.line)));
    /* 2 */
    const a4 = at(got, "test/alpha.mjs", 4);
    ok(!!a4 && !at(got, "test/alpha.mjs", 5), "a pin wrapped over two lines is found at the line it starts on: " + J(got.filter((r) => r.file === "test/alpha.mjs").map((r) => r.line)));
    /* 3 */
    const upper = pins(root, ["STOCK COVER 3 UNITS AGAIN"]), near = pins(root, ["Stock level 3 units"]);
    ok(upper.length === 1 && upper[0].line === 6 && near.length === 0, "case does not hide a pin, and a near miss is not one: " + J([upper.map((r) => r.line), near.length]));
    /* 4 */
    ok(J(a2.sections) === J(["Alpha: the shelf says its cover (01 Dec 2026)"]) && J(v4.sections) === J(["Alpha: the shelf says its cover (01 Dec 2026)"])
      && J(pins(root, ["Rail count"]).filter((r) => r.file !== "test/beta.mutations.json").map((r) => r.sections)) === J([["Beta: the rail has its count"], ["Beta: the rail has its count"]]),
    "a module's line is under the section that imports it and a verify.mjs line under the section it stands in, not under another: " + J([a2.sections, v4.sections]));
    /* 5 */
    const m = pins(root, ["Rail count"]).filter((r) => r.file === "test/beta.mutations.json"), shelf = pins(root, ["Stock cover 3"]).filter((r) => r.file === "test/beta.mutations.json");
    ok(m.length === 1 && m[0].name === "the rail is not counted" && m[0].line === 9 && J(m[0].sections) === J(["Beta: the rail has its count"]) && shelf.length === 1 && shelf[0].name === "the shelf is not covered",
      "a manifest's needle is found at its entry's name under its module's section, and the replacement a mutation writes is not a pin: " + J([m.map((r) => [r.name, r.line]), shelf.map((r) => r.name)]));
    /* 6 */
    const alpha = got.filter((r) => r.file === "test/alpha.mjs").map((r) => r.line);
    ok(J(alpha) === J([2, 4, 6]), "every line holding the text is listed, not the first: " + J(alpha));
    /* 7 */
    const two = pins(root, ["Stock cover", "Rail count", "nowhere at all"]), row = at(two, "test/alpha.mjs", 2), miss = two.some((r) => r.needles.includes("nowhere at all"));
    const both = pins(root, ["Stock cover", "cover 3 units"]).filter((r) => r.file === "test/alpha.mjs" && r.line === 2);
    ok(!!row && J(row.needles) === J(["Stock cover"]) && two.filter((r) => r.file === "test/verify.mjs" && r.line === 4).length === 1 && !miss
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
    ok(hit.status === 1 && /test\/alpha\.mjs:2 /.test(hit.stdout) && /pin 1 text/.test(hit.stdout) && none.status === 0 && /no check or needle pins that text/.test(none.stdout) && bare.status === 2,
      "the command exits 1 with its rows when a pin is held, 0 with a word when none is, 2 when asked nothing: " + J([hit.status, none.status, bare.status]));
    /* 11 */
    const lone = at(got, "test/lonely.mutations.json", 3);
    ok(!!lone && J(lone.sections) === "[]" && /\(no section found\)/.test(say(lone)) && /^test\/alpha\.mjs:2 {2}section: "Alpha: the shelf says its cover \(01 Dec 2026\)" {2}holds: "Stock cover 3 units"$/.test(say(a2)),
      "a row says where, the section and what it holds, and says so when no section runs the file: " + (lone && say(lone)));
  } finally { rmSync(root, { recursive: true, force: true }); }
}
