/* test/pool-cloud.mjs: THE SPARE ACCOUNTS ARE TOPPED UP IN THE CLOUD (18 Dec 2026; the laptop that minted them was lost on 17 Dec, his pick "Accounts first").
 *   P1  with no statements/_secrets.json and only STMT_KEY in the environment the pool refuses, naming both secrets, and writes nothing
 *   P2  with both secrets in the environment and no file it mints, and each spare is whole: marked spare in a batch of its own, its pwMaster
 *       opens under the master to a password that answers its verifier and unwraps its key, and its bundle opens under the key STMT_KEY
 *       derives for its username, which is the key every publish seals that account's statement under
 *   P3  and no plain password is written there: the laptop's _passwords.json is not made in the cloud
 *   P4  a top-up is due only while fewer than POOL_LOW spares are free (poolDue)
 *   P5  the command line's --if-low stands down while the pool has room, needing no secret and minting nothing, and goes on once it is low
 *   P6  the day's export tops the pool up in cloud-commit.yml after the export and before the deploy and the publish, without stopping the
 *       run on a failure, and STMT_MASTER reaches that one step and no other step of any workflow; without both secrets it stands down,
 *       a failure aborts any rebase and puts the checkout back, it stages statements/ alone, and a mint_pool dispatch forces the export
 *       (on the live Book only), mints whatever the count and starts no early suite
 *   P7  the account mint (--mint), which writes plain passwords for Send, refuses in the cloud even with both secrets, and writes nothing
 * Every assertion is red under its own mutation (test/pool-cloud.mutations.json). */
import { mintPool, mintAccounts, poolDue } from "../tools/stmt-account.mjs";
import { POOL_LOW, freeSpares } from "../tools/stmt-pool.mjs";
import * as C from "../tools/stmt-crypto.mjs";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync, rmSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const J = JSON.stringify;
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export async function run({ ok }) {
  const root = mkdtempSync(join(tmpdir(), "pool-cloud-")), dir = join(root, "2026-12"), kv = join(dir, "_kv");
  mkdirSync(kv, { recursive: true });
  const K = "key-cloud-18", M = "master-cloud-18";
  /* one customer's record for the two proofs to stand on: the master unwraps it and the key opens it */
  const uHave = "cccc-dddd", pwHave = "pw-have-18", ckHave = await C.contentKey(K, uHave);
  writeFileSync(join(kv, uHave + ".json"), J({ u: uHave, issued: "2026-12-01", issues: ["2026-12-01"],
    verifier: await C.makeVerifier(pwHave), wrap: await C.wrapKey(pwHave, ckHave), wrapMaster: await C.wrapKey(M, ckHave),
    pwMaster: await C.encryptText(M, pwHave), env: await C.encryptWith(ckHave, J({ v: 1, issued: "2026-12-01", statements: [] })) }) + "\n");
  const users = { "CZ9-HAVE": uHave };
  writeFileSync(join(root, "_users.json"), J(users));
  const count = () => readdirSync(kv).length;
  const was = { key: process.env.STMT_KEY, master: process.env.STMT_MASTER };
  const put = (k, v) => { if (v === undefined) delete process.env[k]; else process.env[k] = v; };
  try {
    /* P1 */
    put("STMT_KEY", K); put("STMT_MASTER", undefined);
    let why = "";
    try { await mintPool(root, { count: 2 }); } catch (e) { why = String(e.message); }
    ok(/STMT_KEY and STMT_MASTER are not both in the environment/.test(why) && count() === 1 && !existsSync(join(root, "_secrets.json")),
      "P1 in the cloud with the key and no master the pool refuses, naming both secrets, and writes nothing: " + J({ why, records: count() }));

    /* P2 */
    put("STMT_MASTER", M);
    let did = { wrote: 0, minted: [], plain: null };
    try { did = await mintPool(root, { count: 2 }); } catch (e) { did.why = String(e.message); }
    const whole = [];
    for (const u of did.minted) {
      try {
        const rec = JSON.parse(readFileSync(join(kv, u + ".json"), "utf8"));
        const pw = await C.decryptText(M, rec.pwMaster);
        const opened = JSON.parse(await C.decryptWith(await C.unwrapKey(pw, rec.wrap), rec.env));
        const derived = JSON.parse(await C.decryptWith(await C.contentKey(K, u), rec.env));
        whole.push(rec.spare === true && rec.batch === 1 && rec.u === u && C.USERNAME_RE.test(u) && await C.checkVerifier(pw, rec.verifier)
          && !!(await C.unwrapKey(M, rec.wrapMaster)) && opened.statements.length === 0 && derived.v === 1 && rec.issued === "2026-12-01");
      } catch (e) { whole.push("threw " + e.message); }
    }
    ok(did.wrote === 2 && whole.length === 2 && whole.every((x) => x === true) && freeSpares(root, users).length === 2,
      "P2 with both secrets in the environment and no file it mints two whole spares, each opening by its sealed password and under the key the publish derives: " + J({ wrote: did.wrote, why: did.why, whole }));

    /* P3 */
    ok(!existsSync(join(dir, "_passwords.json")) && did.plain === false,
      "P3 and no plain password is written in the cloud: no _passwords.json, each password only as its pwMaster: " + J({ file: existsSync(join(dir, "_passwords.json")), plain: did.plain }));

    /* P7 */
    let refused = "";
    const kvBefore = count();
    try { await mintAccounts(root, { roster: [{ code: "CZ9-NEW1", name: "x" }] }); } catch (e) { refused = String(e.message); }
    ok(/the account mint runs on the laptop/.test(refused) && count() === kvBefore && !existsSync(join(dir, "_passwords.json"))
      && JSON.stringify(JSON.parse(readFileSync(join(root, "_users.json"), "utf8"))) === J(users),
      "P7 the account mint refuses in the cloud with both secrets set, and writes no record, no password and no username: " + J({ refused, records: [kvBefore, count()] }));

    /* P4 */
    const at = poolDue(root, 2), under = poolDue(root, 3), real = poolDue(root);
    ok(at.free === 2 && at.due === false && under.due === true && real.due === (2 < POOL_LOW) && POOL_LOW === 10,
      "P4 a top-up is due only while fewer than the low mark are free: two free against a mark of 2 is not due, against 3 it is: " + J({ at, under, real }));

    /* P5 */
    const cli = (args, env) => spawnSync(process.execPath, [join(REPO, "tools", "stmt-account.mjs"), ...args],
      { cwd: REPO, encoding: "utf8", env: { ...process.env, SALT_STATEMENTS_DIR: root, STMT_KEY: "", STMT_MASTER: "", ...env } });
    /* forty-eight spares more, free as the pool counts them (marked spare, held by no code), so the pool has room: fifty free */
    const alpha = "23456789abcdefghjkmnpqrstvwxyz";
    for (let i = 0; i < 48; i++) {
      const u = "zz" + alpha[Math.floor(i / 30)] + alpha[i % 30] + "-zzzz";
      writeFileSync(join(kv, u + ".json"), J({ u, spare: true, batch: 2 }) + "\n");
    }
    const roomy = cli(["--pool", "--if-low", "--check"], {}), before = count();
    for (const f of readdirSync(kv).filter((f) => f !== uHave + ".json").slice(0, 46)) rmSync(join(kv, f));
    const low = cli(["--pool", "--if-low", "--check"], { STMT_KEY: K, STMT_MASTER: M });
    ok(roomy.status === 0 && /50 spare accounts free, 10 or more: no top-up is due/.test(roomy.stdout) && before === 51
      && low.status === 0 && /only 4 spare accounts free, under 10: topping up to 50/.test(low.stdout) && /would mint 46 spare account\(s\)/.test(low.stdout),
      "P5 --if-low stands down with room, with no secret given and nothing minted, and goes on to the top-up once four are left: "
      + J({ roomy: [roomy.status, roomy.stdout.trim(), roomy.stderr.trim().slice(-160)], low: [low.status, low.stdout.trim(), low.stderr.trim().slice(-160)] }));
  } finally {
    put("STMT_KEY", was.key); put("STMT_MASTER", was.master);
    rmSync(root, { recursive: true, force: true });
  }

  /* P6 */
  const wf = readFileSync(join(REPO, ".github", "workflows", "cloud-commit.yml"), "utf8");
  const steps = wf.split(/\n(?=      - name: )/);
  const named = (n) => steps.findIndex((s) => s.startsWith("      - name: " + n + "\n"));
  const topUp = named("Top up the spare accounts"), exp = named("Export the Book to git (the day's record)"), open = named("Open the book on the live Book");
  const deploy = named("Deploy the statements site"), publish = named("Publish the statements, live");
  const step = topUp >= 0 ? steps[topUp] : "";
  const others = readdirSync(join(REPO, ".github", "workflows")).filter((f) => /\.ya?ml$/.test(f))
    .flatMap((f) => readFileSync(join(REPO, ".github", "workflows", f), "utf8").split(/\n(?=\s*- name: )/))
    .filter((s) => s !== step && /secrets\.STMT_MASTER/.test(s)).length;
  ok(topUp > exp && topUp > open && exp >= 0 && open >= 0 && topUp < deploy && topUp < publish
    && /\n        if: steps\.plan\.outputs\.export == '1'\n        continue-on-error: true\n/.test(step)
    && /STMT_MASTER: \$\{\{ secrets\.STMT_MASTER \}\}/.test(step)
    && /\n          if \[ -z "\$\{STMT_KEY:-\}" \] \|\| \[ -z "\$\{STMT_MASTER:-\}" \]; then\n/.test(step)
    && /\n          trap 'git rebase --abort 2>\/dev\/null \|\| true; git reset -q --hard "\$before"; git clean -fdq statements\/; /.test(step)
    && /\n          if \[ "\$\{MINT_POOL:-\}" = "true" \]; then node tools\/stmt-account\.mjs --pool; else node tools\/stmt-account\.mjs --pool --if-low; fi\n/.test(step)
    && /\n          git add statements\/\n/.test(step) && !/git add -A/.test(step)
    && /\[ "\$\{\{ inputs\.mint_pool \}\}" = "true" \]; then export=1\n/.test(wf)
    && /\[ "\$\{\{ inputs\.mint_pool \}\}" = "true" \] && \[ "\$\{\{ steps\.source\.outputs\.mode \}\}" != "book" \]; then echo "::error::[^\n]*exit 1; fi\n/.test(wf)
    && /!inputs\.open_book && !inputs\.mint_pool\)/.test(wf)
    && others === 0 && /mint_pool:\n        description:/.test(wf),
    "P6 the day's export tops the pool up after the export and before the deploy and the publish, never stopping the run, and the master reaches that step alone: "
    + J({ topUp, exp, open, deploy, publish, others }));
}
