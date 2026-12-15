#!/usr/bin/env node
/* tools/suite-both.mjs: R4 OF THE RUST PLAN, THE SUITE WITH BOTH ENGINES (docs/plan-engine-rust.html; 15 Dec 2026).
 *
 * The suite as npm test runs it, every shard with SALT_ENGINE=both and SALT_ENGINE_STRICT=1: each call any test makes to an export
 * under the switch runs the JavaScript and the compiled body and throws on any difference in what they print, so every engine call
 * in every test file is a comparison with no corpus to keep. A group the engine has not ported runs its JavaScript alone, so the run
 * proves exactly the exports engine/wasm.mjs's registered map holds. Arguments are npm test's (--part, --jobs, --tier).
 *
 *   npm run test:both
 *   node tools/suite-both.mjs --part 1/3 --jobs 2      (as CI would)
 *
 * A shell-free way to set the two variables, so the laptop's PowerShell and the runner's bash run the same command. */
import { spawnSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const r = spawnSync(process.execPath, [resolve(REPO, "tools", "suite-split.mjs"), ...process.argv.slice(2)], {
  cwd: REPO, stdio: "inherit", env: { ...process.env, SALT_ENGINE: "both", SALT_ENGINE_STRICT: "1" },
});
process.exit(r.status == null ? 1 : r.status);
