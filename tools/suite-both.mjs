#!/usr/bin/env node
/* tools/suite-both.mjs: R4 OF THE RUST PLAN, THE SUITE WITH BOTH ENGINES (docs/plan-engine-rust.html).
 *
 * The suite as npm test runs it, every shard with SALT_ENGINE=both and SALT_ENGINE_STRICT=1: each call any test makes to an export
 * under the switch runs the JavaScript and the compiled body and throws on any difference in what they print, so every engine call
 * in every test file is a comparison with no corpus to keep. A group the engine has not ported runs its JavaScript alone, so the run
 * proves exactly the exports engine/wasm.mjs's registered map holds. Arguments are npm test's (--part, --jobs, --tier).
 *
 *   npm run test:both
 *   npm run test:both -- --record <folder>             nothing thrown: every difference, and calls for the fuzz, kept (tools/engine-record.mjs)
 *   node tools/suite-both.mjs --part 1/3 --jobs 2      (as CI would)
 *
 * A shell-free way to set the two variables, so the laptop's PowerShell and the runner's bash run the same command. */
import { spawnSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2), at = args.indexOf("--record"), env = { ...process.env, SALT_ENGINE: "both", SALT_ENGINE_STRICT: "1" };
if (at >= 0) {
  env.ENGINE_RECORD = resolve(args.splice(at, 2)[1] || "engine-record");
  env.NODE_OPTIONS = `${env.NODE_OPTIONS || ""} --import=${pathToFileURL(resolve(REPO, "tools", "engine-record.mjs")).href}`.trim();
}
const r = spawnSync(process.execPath, [resolve(REPO, "tools", "suite-split.mjs"), ...args], { cwd: REPO, stdio: "inherit", env });
process.exit(r.status == null ? 1 : r.status);
