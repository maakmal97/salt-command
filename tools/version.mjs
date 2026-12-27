#!/usr/bin/env node
/* tools/version.mjs: THE VERSION EVERY SCREEN SHOWS.
 *
 * It lives in stmt/version.js (the site imports it) and is written on the Desk's screen in the master, the one attribute
 * Ambient draws it from. v1710 and the like stay the build's own number, which the fold, rev.json and the changelog count by and
 * no screen shows. A version made by hand says which kind it is and raises this one: major for a new look or a new way of
 * working, minor for something new he can use, fix for a repair. tools/bump.mjs calls raise(); nothing else moves it.
 *
 *   node tools/version.mjs            say it
 *   node tools/version.mjs --check    exit 1 where the master's screen says another (the gate and CI)
 *   node tools/version.mjs --sync     write it on the master's screen
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const HOME = "stmt/version.js";
/* the copy tools/ordersync.mjs carries for the order book, raised with it, since the build id reads src/ob */
export const COPIES = [HOME, "src/ob/version.js"];
export const KINDS = ["major", "minor", "fix"];
const SAID = /(export const APP_VERSION = ")(v\d+\.\d+\.\d+)(";)/;
const SCREEN = /(<main class="amb-screen amb-screen--docked" id="deskcol")(?: data-amb-version="([^"]*)")?(>)/;

/* the version a stmt/version.js says, or null */
export const versionIn = (text) => (SAID.exec(text || "") || [])[2] || null;
/* the one the Desk's screen says, or null */
export const onScreen = (master) => (SCREEN.exec(master || "") || [])[2] || null;

/* the next one: a figure goes up by one and those after it go back to nought */
export function raise(v, kind) {
  const m = /^v(\d+)\.(\d+)\.(\d+)$/.exec(v || ""), i = KINDS.indexOf(kind);
  if (!m) throw new Error("version: not a v and three figures: " + v);
  if (i < 0) throw new Error("version: the kind is " + KINDS.join(", ") + ", not " + kind);
  return "v" + [1, 2, 3].map((k, j) => (j < i ? +m[k] : j === i ? +m[k] + 1 : 0)).join(".");
}
/* a stmt/version.js, or a master, saying v */
export function say(text, v) {
  if (!SAID.test(text)) throw new Error("version: " + HOME + " has no APP_VERSION");
  return text.replace(SAID, (_, a, b, c) => a + v + c);
}
export function draw(master, v) {
  if (!SCREEN.test(master)) throw new Error("version: the master has no screen to write the version on");
  return master.replace(SCREEN, (_, a, b, c) => a + ' data-amb-version="' + v + '"' + c);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  const MASTER = process.env.SALT_MASTER || join(REPO, "master", "salt_command.html");
  const v = versionIn(readFileSync(join(REPO, HOME), "utf8")), src = readFileSync(MASTER, "utf8"), on = onScreen(src);
  if (!v) { console.log("  FAIL  " + HOME + " says no version"); process.exit(1); }
  if (process.argv.includes("--sync")) {
    if (on !== v) writeFileSync(MASTER, draw(src, v));
    console.log("  ok    every screen says " + v);
  } else if (process.argv.includes("--check")) {
    if (on !== v) { console.log("  FAIL  the Desk's screen says " + on + " and " + HOME + " " + v + ". Run: node tools/version.mjs --sync"); process.exit(1); }
    console.log("  ok    every screen says " + v);
  } else console.log(v);
}
