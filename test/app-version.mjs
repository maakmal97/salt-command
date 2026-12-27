/* test/app-version.mjs: EVERY SCREEN SAYS THE ONE VERSION (stmt/version.js), drawn by Ambient from one attribute, and no screen shows
 * the build's own number. Each check is red under its own mutation (test/app-version.mutations.json).
 *   1  every screen of every page the site serves carries it: the Counter's doors and its app, Salt Admin's, the staff page, the
 *      test shell, the two shut doors and the maintenance page
 *   2  the Desk's screen carries the same one, in the master and in the page as built
 *   3  the carried stylesheet draws it, and the maintenance page's cut of it does
 *   4  the Desk's status line says the day and the book's stamp and no build number
 *   5  tools/version.mjs --check refuses a master whose screen says another, and --sync puts it right
 *   6  no mutation needle carries the version, or the next bump would break it
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify;
const screens = (html) => html.match(/<main class="amb-screen[^>]*>/g) || [];

export async function run({ ok }) {
  const { APP_VERSION } = await import("../stmt/version.js");
  const P = await import("../stmt/page.js"), S = await import("../stmt/staff.js"), T = await import("../stmt/testsurface.js"), M = await import("../stmt/maintenance.js");
  const pages = { counter: P.landingPage(null, "n", false, null, false, null), admin: P.landingPage(null, "n", true, null, false, null), "the test account": P.landingPage(null, "n", false, null, true, null),
    "a spent link": P.shutPage("n"), "no page": P.notFoundPage("n"), "the test shell": T.testShell("n", {}), "the staff page": S.staffPage("n", "AA1-AA"), maintenance: M.ambPage("t", "h", "w", "") };
  const at = ' data-amb-version="' + APP_VERSION + '"', without = [];
  let n = 0;
  for (const [name, html] of Object.entries(pages)) {
    const all = screens(html);
    n += all.length;
    if (!all.length || all.some((x) => !x.includes(at))) without.push(name + " " + all.filter((x) => !x.includes(at)).length + " of " + all.length);
  }
  ok(/^v\d+\.\d+\.\d+$/.test(APP_VERSION) && !without.length && n >= 14, "every screen of every page the site serves says " + APP_VERSION + " (" + n + " screens on " + Object.keys(pages).length + " pages): " + J(without));

  const MASTER = process.env.SALT_MASTER || join(REPO, "master", "salt_command.html"), master = readFileSync(MASTER, "utf8");
  const desk = screens(master).concat(process.env.SALT_MASTER ? [] : screens(readFileSync(join(REPO, "public", "desk.html"), "utf8")));
  ok(desk.length >= 1 && desk.every((x) => x.includes(at)), "the Desk's screen says the same one, in the master and as built: " + J(desk));

  const { AMB_CSS, AMB_MAINT_CSS } = await import("../stmt/statement-css.js");
  const drawn = (css) => /\.amb-screen\[data-amb-version\]::after\s*\{\s*content: attr\(data-amb-version\)/.test(css);
  ok(drawn(AMB_CSS) && drawn(AMB_MAINT_CSS) && drawn(master), "the stylesheet the site, the maintenance page and the Desk each carry draws it: " + J([drawn(AMB_CSS), drawn(AMB_MAINT_CSS), drawn(master)]));

  const line = (/document\.getElementById\('meta'\)\.innerHTML=[^\n]*/.exec(master) || [""])[0];
  ok(/dhasat/.test(line) && /dhupd/.test(line) && !/evolution|verChip|dver|\bver\b/.test(line), "the Desk's status line says the day and the book's stamp, and no build number: " + J(line.slice(0, 200)));

  const dir = mkdtempSync(join(tmpdir(), "app-version-")), copy = join(dir, "m.html");
  try {
    const tool = (...a) => spawnSync(process.execPath, [join(REPO, "tools", "version.mjs"), ...a], { encoding: "utf8", env: { ...process.env, SALT_MASTER: copy } });
    const saying = (v) => master.replace(/(id="deskcol") data-amb-version="[^"]*"/, '$1 data-amb-version="' + v + '"');
    writeFileSync(copy, saying("v1.9.9"));
    const red = tool("--check"), put = tool("--sync"), green = tool("--check");
    ok(red.status === 1 && /says v1\.9\.9/.test(red.stdout) && put.status === 0 && green.status === 0 && readFileSync(copy, "utf8") === saying(APP_VERSION),
      "tools/version.mjs --check refuses a Desk whose screen says another version, and --sync puts it right and moves nothing else: " + J([red.status, red.stdout.trim(), put.status, green.status]));
  } finally { rmSync(dir, { recursive: true, force: true }); }

  const T0 = join(REPO, "test"), held = readdirSync(T0).filter((f) => f.endsWith(".mutations.json") && readFileSync(join(T0, f), "utf8").includes(APP_VERSION));
  ok(!held.length, "no mutation needle carries the version, which the next bump moves: " + J(held));
}
