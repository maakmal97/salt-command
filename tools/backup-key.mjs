#!/usr/bin/env node
/* tools/backup-key.mjs: THE KEY THAT OPENS THE NIGHTLY BACKUP (S0b of the Book plan). LAPTOP ONLY.
 *
 * The Worker seals each night's dump to a PUBLIC key (src/backup.js); only the private half can open one, so the private half
 * never goes near Cloudflare. It is minted here and sealed under the VAULT PASSPHRASE, the same envelope the slip key uses, so the
 * one passphrase he already holds opens it and no new secret is invented:
 *
 *   node tools/backup-key.mjs           mint the first one; writes salt_backupkey.json into the data home (DATA_DIR, tools/book.mjs)
 *                                       and prints the public half for wrangler.jsonc
 *   node tools/backup-key.mjs --force --yes "<his own typed words>"
 *                                       replace the key (an old file is kept aside); EVERY BACKUP SEALED TO THE OLD KEY IS THEN
 *                                       UNREADABLE, so it is refused unasked, and --force alone is refused too
 *
 * It is refused unless the passphrase opens the names vault in the data home's salt_vault_pair.json (pull-vault first), so a typo
 * cannot seal a key nobody can open. The passphrase is asked for here, hidden and twice, and is never printed, stored or sent; the
 * agent never receives it (SALT_VAULT_PASS in the environment still works for an unattended run). Nothing is sent anywhere: the
 * public half is printed for him to put in wrangler.jsonc, and the file stays on the laptop. Keep a copy of the file somewhere that
 * is not this disk: it is ciphertext, and without it, or the passphrase, no backup can be opened.
 *
 * A KEY IN SERVICE WITH NO FILE IS REFUSED (M1b P5, 07 Dec 2026, his word "make them stop loudly"). This minted whenever the file
 * was not in the folder it looked in, so a lost file or a wrong folder (the data home moved that day) would have put a new key in
 * place of the one wrangler.jsonc serves and left every backup sealed to it unreadable. It reads the key in service first; a new key
 * then needs --force AND his typed words (--yes, eight characters at least, as tools/flip.mjs --go), which he types in his own
 * terminal and an agent never supplies. A missing data home is refused, never created. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { slipKeyMint, slipKeyOpen, vaultDecrypt, keepAside, promptHidden } from "./seed-vault.mjs";
import { backupSeal, backupOpen } from "../src/backup.js";
import { DATA_DIR, noDataHome } from "./book.mjs";

export const KEY_FILE = "salt_backupkey.json";
const DATA = () => process.env.SALT_DATA || DATA_DIR;
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/* THE KEY IN SERVICE: the public half wrangler.jsonc gives the Worker to seal each night's backup to, or null when none is set.
   Read by its line, as the tools read the configs, since the file is JSONC; a value that will not parse still counts as a key. */
export function keyInService(text) {
  const m = /"BACKUP_PUBLIC_JWK"\s*:\s*("(?:[^"\\]|\\.)*")/.exec(String(text || ""));
  if (!m) return null;
  let v; try { v = JSON.parse(m[1]); } catch (e) { v = m[1]; }
  return String(v).trim() ? v : null;
}

/* A fresh pair, proved before it is filed: a probe sealed to the public half with the BACKUP protocol opens with the private half
   the passphrase unseals. Answers the file's content: {v, updated, pub, vault}. */
export async function mintBackupKey(pass) {
  const e = await slipKeyMint(pass);
  const probe = crypto.getRandomValues(new Uint8Array(32));
  const back = await backupOpen(await slipKeyOpen(pass, e.vault), await backupSeal(e.pub, probe));
  if (Buffer.compare(Buffer.from(back), Buffer.from(probe)) !== 0) throw new Error("the backup key did not round-trip");
  return { v: 1, updated: e.updated, pub: e.pub, vault: e.vault };
}

/* The lines to refuse with, or null to go on. `inService` is the key wrangler.jsonc serves (keyInService), or null; `yes` is his
   typed words, which a new key in place of one filed or in service needs beside --force. */
export async function backupKeyRefusal(pass, { dir = DATA(), force = false, yes = null, inService = null } = {}) {
  if (!existsSync(dir)) return noDataHome(dir);
  const pairFile = join(dir, "salt_vault_pair.json");
  if (!existsSync(pairFile)) return ["REFUSED: no local copy of the vault pair at " + pairFile + ".", "  Run  node tools/pull-vault.mjs  first, so the passphrase can be checked against the names vault."];
  let names; try { names = JSON.parse(readFileSync(pairFile, "utf8").replace(/^﻿/, "")).names; } catch (e) { names = null; }
  if (!names) return ["REFUSED: the local vault pair holds no names envelope to check the passphrase against."];
  try { await vaultDecrypt(pass, names); } catch (e) {
    return ["REFUSED: this passphrase does not open the names vault, and the backup key is sealed under the same one. Nothing was written."];
  }
  const filed = existsSync(join(dir, KEY_FILE));
  if (!filed && !inService) return null;   /* the first key: none filed and none in service */
  if (!force && filed)
    return ["REFUSED: a backup key is already filed in " + join(dir, KEY_FILE) + ".", "  A new one leaves every backup sealed to it unreadable. Nothing was written.",
      "  To replace it all the same:  node tools/backup-key.mjs --force --yes \"<your own words>\""];
  if (!force)
    return ["REFUSED: wrangler.jsonc serves a backup key, and there is no key file in the data home, " + dir + ".",
      "  The file is lost or the folder is wrong. A new key leaves every backup sealed to the one in service unreadable. Nothing was written.",
      "  Restore " + KEY_FILE + " into that folder from its copy off this disk, or set SALT_DATA to the folder that holds it.",
      "  Only if no copy is left anywhere:  node tools/backup-key.mjs --force --yes \"<your own words>\""];
  if (typeof yes !== "string" || yes.trim().length < 8)
    return ["REFUSED: --force replaces the backup key only with your own typed words beside it:  --yes \"<eight characters at least>\".",
      "  Every backup sealed to the key it replaces is then unreadable. Nothing was written."];
  return null;
}

async function main() {
  const force = process.argv.includes("--force"), at = process.argv.indexOf("--yes"), yes = at >= 0 ? process.argv[at + 1] : null;
  const dir = DATA();
  /* the folder first, so no passphrase is asked for a run that can only be refused */
  if (!existsSync(dir)) { console.error(noDataHome(dir).join("\n")); process.exit(1); }
  let pass = process.env.SALT_VAULT_PASS;
  if (!pass) {
    pass = await promptHidden("vault passphrase (hidden): ");
    if (pass != null) {
      const again = await promptHidden("again, to be sure: ");
      if (pass !== again) { console.error("The two entries differ. Nothing was written."); process.exit(2); }
    }
  }
  if (!pass) { console.error("No terminal to ask, so SET SALT_VAULT_PASS to the passphrase first. It is never stored or printed."); process.exit(2); }
  const inService = keyInService(readFileSync(join(REPO, "wrangler.jsonc"), "utf8"));
  const refusal = await backupKeyRefusal(pass, { dir, force, yes, inService });
  if (refusal) { console.error(refusal.join("\n")); process.exit(1); }
  const file = await mintBackupKey(pass);
  const aside = keepAside(join(dir, KEY_FILE));
  writeFileSync(join(dir, KEY_FILE), JSON.stringify(file, null, 1));
  console.log("MINTED: the backup key is in " + join(dir, KEY_FILE) + (aside ? " (the old one kept at " + aside + ")" : "") + ". Its private half is sealed under the vault passphrase.");
  console.log("\nThe public half, for wrangler.jsonc  \"vars\"  as BACKUP_PUBLIC_JWK (one line, as a string):\n");
  console.log(JSON.stringify(JSON.stringify(file.pub)));
  console.log("\nKeep a copy of " + KEY_FILE + " off this disk. It is ciphertext; without it or the passphrase no backup can be opened.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch((e) => { console.error(e.message); process.exitCode = 1; });
