/* test/from-queue.mjs: 08 Dec 2026, the laptop leftovers' review. THE CLOUD QUEUE'S RECOVERY ROAD, DRIVEN FOR REAL.
 *
 * tools/drafts.mjs --from-queue drafts the drained cloud queue file, the road kept when the laptop's own salt_queue.json went with
 * its desk server. A check on its source text was green through three real breaks (the file looked for outside the data home, a
 * misspelt name, the drain writing another file), so the road is run: tools/drain.mjs --keep writes the file into a scratch data
 * home through an npx that answers an empty KV list and refuses everything else, and --from-queue there must reach the mirror read
 * (the refusal); with the laptop's retired file alone it has nothing to draft. Each break is red by its own mutation
 * (test/from-queue.mutations.json). Scratch folders only, never the data home. */
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, delimiter } from "node:path";
import { spawnSync } from "node:child_process";

export async function run({ ok, REPO }) {
  const base = mkdtempSync(join(tmpdir(), "salt-from-queue-"));
  try {
    const bin = join(base, "bin"); mkdirSync(bin);
    writeFileSync(join(bin, "shim.mjs"), "const a = process.argv.slice(2).join(' ');\n"
      + "if (/kv key list/.test(a)) { process.stdout.write('[]'); process.exit(0); }\n"
      + "process.stderr.write('the suite refuses: ' + a.slice(0, 60) + '\\n'); process.exit(1);\n");
    writeFileSync(join(bin, "npx.cmd"), "@node \"%~dp0shim.mjs\" %*\r\n");
    writeFileSync(join(bin, "npx"), "#!/bin/sh\nexec node \"$(dirname \"$0\")/shim.mjs\" \"$@\"\n");
    chmodSync(join(bin, "npx"), 0o755);
    const pathWith = bin + delimiter + (process.env.PATH || process.env.Path || "");
    const env = (data) => {
      const e = { ...process.env };
      for (const k of ["CI", "GITHUB_ACTIONS", "WORKERS_CI", "CLAUDE_CODE_REMOTE", "SALT_DATA", "SALT_MASTER", "SALT_BOOK", "SALT_SECTION_LOG"]) delete e[k];
      return Object.assign(e, { PATH: pathWith, Path: pathWith, SALT_DATA: data });
    };
    const node = (args, data) => {
      const r = spawnSync(process.execPath, args, { cwd: REPO, encoding: "utf8", env: env(data), timeout: 60000 });
      return { status: r.status, out: (r.stdout || "") + (r.stderr || "") };
    };
    const tail = (r) => r.out.trim().split("\n").slice(-2).join(" | ").slice(0, 200);

    /* the drained file: drain --keep writes it, and --from-queue reads it and goes on to the mirror, which the shim refuses */
    const drained = join(base, "drained"); mkdirSync(drained);
    const dr = node([join(REPO, "tools", "drain.mjs"), "--keep"], drained);
    const fq = node([join(REPO, "tools", "drafts.mjs"), "--from-queue"], drained);
    ok(dr.status === 0 && fq.status === 1 && /the suite refuses: wrangler d1 execute/.test(fq.out) && !/nothing to draft/.test(fq.out),
      "--from-queue drafts the file the drain wrote into the data home, going on to read the mirror: "
      + JSON.stringify({ drain: dr.status, files: readdirSync(drained), fromQueue: fq.status, said: tail(fq) }));

    /* the laptop's retired file alone: never read */
    const laptop = join(base, "laptop"); mkdirSync(laptop);
    writeFileSync(join(laptop, "salt_queue.json"), JSON.stringify({ updated: "2026-01-03T00:00:00.000Z", queue: [{ at: "2026-01-03T00:00:00.000Z", raw: "2026-01-02 salt for RM 77" }] }));
    const lq = node([join(REPO, "tools", "drafts.mjs"), "--from-queue"], laptop);
    ok(lq.status === 0 && /nothing to draft/.test(lq.out) && !/wrangler d1 execute/.test(lq.out),
      "with the laptop's retired salt_queue.json alone in the data home, --from-queue has nothing to draft: " + JSON.stringify([lq.status, tail(lq)]));
  } finally { rmSync(base, { recursive: true, force: true }); }
}
