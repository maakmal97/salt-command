#!/usr/bin/env node
/* tools/rulesync.mjs: THE PRICING RULE TABLES, CARRIED INTO THE RUST ENGINE (R5 of docs/plan-engine-rust.html).
 *
 * engine/rules.mjs is the one source: tables and no code. The crate carries the same tables as engine-rs/src/rules.json, the module's
 * default export written by JSON.stringify, key order kept, and answers them through salt_rules(). Edit the module, then sync, then
 * rebuild the binary (node tools/wasm.mjs --build) and the desk (npm run build); the suite fails while the copy differs.
 *
 *   node tools/rulesync.mjs --sync    write engine-rs/src/rules.json from engine/rules.mjs
 *   node tools/rulesync.mjs --check   exit 1 if it is not what the module gives */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const RULES_JSON = resolve(REPO, "engine-rs", "src", "rules.json");
export async function rulesText(repo = REPO) {
  const mod = await import(pathToFileURL(resolve(repo, "engine", "rules.mjs")).href);
  return JSON.stringify(mod.default) + "\n";
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const want = await rulesText();
  if (process.argv.includes("--sync")) { writeFileSync(RULES_JSON, want); console.log(`wrote ${RULES_JSON.slice(REPO.length + 1)} (${want.length} bytes)`); }
  else if (process.argv.includes("--check")) {
    const have = existsSync(RULES_JSON) ? readFileSync(RULES_JSON, "utf8") : null;
    if (have !== want) { console.error("engine-rs/src/rules.json is not engine/rules.mjs: node tools/rulesync.mjs --sync, then node tools/wasm.mjs --build and npm run build"); process.exit(1); }
    console.log("engine-rs/src/rules.json is engine/rules.mjs");
  } else { console.error("usage: node tools/rulesync.mjs --sync | --check"); process.exit(2); }
}
