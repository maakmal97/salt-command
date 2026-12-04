/* test/times-of-day.mjs: THE FOUR TIMES OF DAY STAY RETIRED (CLAUDE.md rule 6: "the suite fails if any returns"). Their three checks sat inside
 * "two themes: Night and Tide", which is parked whole while Tide is off (test/tide-off.mjs), so from 19 Oct 2026 none of them ran (found by
 * Fable's review of 04 Dec 2026). They run here, whatever Tide does: no clock machinery in the master, none in the design layer, and no
 * design/salt-time.js. Each check is red under its own mutation (test/times-of-day.mutations.json). */
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

export const THEME = /data-time|salt-time|saltTime|railtheme|salt-theming|theme-fade|DESIGN time/;
export const CLOCK_FILE = "salt-time.js";

export async function run({ ok, REPO, FROZEN_MASTER }) {
  const m = readFileSync(process.env.SALT_MASTER || FROZEN_MASTER, "utf8");
  ok(!THEME.test(m), `the master carries no theme machinery of the clock: no clock script, no data-time rule, no picker of times (read ${(m.match(THEME) || ["none"])[0]})`);
  const css = ["salt-ds.css", "desk.css"].map((f) => readFileSync(join(REPO, "design", f), "utf8"));
  ok(!css.some((t) => THEME.test(t)), "nor do design/salt-ds.css and design/desk.css");
  ok(!existsSync(join(REPO, "design", CLOCK_FILE)), "and design/" + CLOCK_FILE + " is gone");
}
