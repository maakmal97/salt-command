/* tools/app-icons.mjs: THE THREE SALT APPS' ICONS, ASKED OF AMBIENT.
 *
 * Ambient draws every app's icon from one recipe (ambient-ds, scripts/app-icons.mjs, since 0.7.90; his word of 27 Dec 2026,
 * "one colour per group"): each app's mark in white on a disc of glass over its group's mesh. The three Salt apps are one
 * group and stand on Flare: Salt Desk's cube, Salt Admin's ring with a keyhole, Salt Counter's ring and dot. Nothing is
 * drawn here. Neither the ring nor the keyhole names the business (CLAUDE.md, no brand on the customer's page).
 *
 * Run by hand when Ambient's recipe changes: it needs the global Playwright, which CI does not have, so it writes files the
 * repo keeps and nothing reads it at build time.
 *   design/icons/counter-512.png, admin-512.png   the home-screen tiles, 512 px RGB, read by tools/stmt-icon.mjs
 *   design/icons/counter-tab.png, admin-tab.png   the browser tab's, 128 px RGBA with clear corners
 *   design/icons/alert-<kind>.png, alert-badge.png   Salt Admin's alerts, 192 px, and its status bar mark, 96 px on clear
 *   public/icon-180.png, icon-192.png, icon-512.png, icon-512-maskable.png, icon-tab.png   Salt Desk's
 * The rows are written unfiltered (--plain), so the suite's readers need no unfilter. Every mark stands inside the zone
 * Android keeps under any mask, so one tile serves as both "any" and "maskable". Then run
 * `node tools/stmt-icon.mjs --sync` and bump public/sw.js.
 *
 *   AMBIENT_DS=<a checkout of ambient-ds> node tools/app-icons.mjs      (../ambient-ds where it is not set)
 */
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DS = resolve(process.env.AMBIENT_DS || join(REPO, "..", "ambient-ds"));
const ask = (app, folder, ...files) => execFileSync("node", [join(DS, "scripts", "app-icons.mjs"), "--png", app, join(REPO, folder), ...files, "--plain"], { stdio: "inherit" });

for (const app of ["counter", "admin"]) ask(app, "design/icons", app + "-512=512", app + "-tab=128t");
/* SALT ADMIN'S ALERTS, an icon a kind (stmt/push.js OWNER_KINDS), so an order is told from a payment at a glance; the ones that come first
   (OWNER_LEVEL 1) on the solid disc. And its mark alone for a phone's status bar. Their rows are filtered, which halves them */
import { OWNER_LEVEL } from "../stmt/push.js";
const ALERT_GLYPH = { order: "inbox", pay: "card", approve: "doc", said: "reply", take: "check", pass: "minus", cancel: "close", rate: "star" };
execFileSync("node", [join(DS, "scripts", "app-icons.mjs"), "--png", "admin", join(REPO, "design/icons"), "alert-badge=96b",
  ...Object.keys(OWNER_LEVEL).map((k) => `alert-${k}=192:${ALERT_GLYPH[k]}${OWNER_LEVEL[k] === 1 ? "!" : ""}`)], { stdio: "inherit" });
ask("desk", "public", "icon-180=180", "icon-192=192", "icon-512=512", "icon-512-maskable=512", "icon-tab=128t");
