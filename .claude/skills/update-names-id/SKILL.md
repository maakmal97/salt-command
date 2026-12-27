---
name: update-names-id
description: Update Names & ID. The owner's workflow for a real name against a roster code. He files the name on the phone (Add ID, Amend ID), where it is sealed into the vault; the laptop then pulls the vault, so its directory, the gate and the suite's name scan know every name. Use when he says "update names", "add a name to an ID", "update Names & ID", "pull the names" or asks to seed the vault. Laptop only.
---

# Update Names & ID

The owner's workflow, written down 28 Aug 2026 on his instruction and rewritten on 07 Dec 2026 (M1b), when the laptop's Names
page was retired. He types the name; the agent does everything around it. The point of the shape is rule 2
of CLAUDE.md: **plaintext names never reach the cloud.** A name is filed on the phone and sealed there into the vault's AES-GCM
ciphertext; the laptop's directory, `salt_bio.json` in the data home, is brought level by pulling that ciphertext down and
opening it here, with the passphrase, in his own terminal.

## Where this may run, and where it must not

- **A native Claude Code session on Windows, on the laptop, only.** The directory (`salt_bio.json`, in the data home
  `%USERPROFILE%\Claude\System\Code\Vault\salt`, `DATA_DIR` in `tools/book.mjs`) exists nowhere else, by design.
- **Refuse from a cloud session**: there is no directory there to bring level. Say so and point him at the laptop.
- **No git anywhere in this workflow.** Nothing here touches a repo file: the directory sits outside the repo and the vault
  is the D1 pair. If the session is a mounted sandbox (Cowork), refuse entirely per CLAUDE.md; but since this workflow never
  runs git, the mount rule is belt and braces, not the reason.

## The steps

1. **He files the name on the phone.** Add ID for a new party, Amend ID for a name or a place that changed, on the Desk. The
   phone seals the name into the vault before the ID is queued (v528, v628). The agent does nothing here: wait for his word.
   Silence is not done.

2. **Pull, in his own terminal.** Tell him to run, in any PowerShell at the repo:

   ```
   node tools/pull-vault.mjs
   ```

   It asks for the passphrase itself, hidden, opens the vault here, and adds every code the directory lacks. Where the vault
   spells a name differently it takes the vault's, because Amend ID on the phone writes there (v628), and keeps the old
   spelling beside it as `was`. **The agent never asks for, receives, relays or stores the passphrase, and it must never be
   typed into the chat.** That is why the agent does not run this command itself: the prompt has to reach his fingers, not a
   transcript. (Unattended runs still work the old way, `SALT_VAULT_PASS` in the environment.)

3. **Prove it landed.** The proof is the pull's own line (what it added and what it amended), then the name check, which reads
   the same directory: `node tools/ledger.mjs --check` prints "no real name or place from the directory appears in the master
   (N checked, ...)". N counts the distinct names and places left once the check drops words under three letters,
   placeholders, words that collide with the desk's own and official area names, so it is not the directory's count; the gate
   runs the same check, and suite section 1e scans with the same file. Never print a name, or the pull's file, back into the
   conversation.

4. **Close up.** Say it plainly: the name is in the vault, sealed, and in the laptop's directory; the desk shows it after the
   passphrase, hiding it again when the app leaves the foreground. Nothing was committed, because nothing in the repo changed.

## Seeding the names: recovery only

`node tools/seed-vault.mjs` pushes the laptop's directory up as the names vault. Since the phone files every name, it serves one
case alone: the cloud vault lost, and rebuilt from the laptop's copy. Pull first whenever the cloud vault is there, or the
laptop's older directory would be pushed over what the phone filed. He runs it in his own terminal: the tool prompts for the
passphrase itself, hidden, asked twice, and pushes only the ciphertext to the vault pair in D1, and the passphrase rule above
holds word for word. The proof is its own `SEEDED:` line ("versioned ciphertext pair confirmed at revision N"). The vault is
behind Cloudflare Access, so a bare `curl` of `/vault` answers 302 to the Access login and proves nothing. A failed push names
its own fix in the tool's output (`npx wrangler whoami`, the maintenance gate). Never print the envelope back into the
conversation beyond the revision and the count the tool reported.

## Places, the vault's second envelope (F14, 28 Sep 2026)

The vault is two envelopes under one passphrase: names and places, both in the D1 vault pair (KV `vault` and `vault-addr` are recovery material only).
A place is `{addr, lat, lng, src, at}` under the party's code, and his base point is `_base`. On the
phone, Add ID and Amend ID file a place from a Maps or Waze link. On the laptop the places live in
the data home's `salt_addr.json`, `{updated, addr: {<code>: {...}, _base: {...}}}`, beside `salt_bio.json`
and never in the repo. **The agent never opens `salt_addr.json`**: the tools read it, and they print
codes and counts, never a place.

- **Pull first**, as for names: `node tools/pull-vault.mjs --addr`. The phone's entry wins where it
  differs, and the file's old one is kept beside it as `was`, which the seed never reads.
- **He edits the file himself**, if at all. An entry needs a point (`lat` and `lng`) or an `addr`.
- **Seed** in his own terminal, the same passphrase as the names, hidden or in
  `$env:SALT_VAULT_PASS`: `node tools/seed-vault.mjs --addr`. It is refused unless the passphrase
  opens the live names vault, and while the live places hold a code the file lacks or an entry filed
  on the phone since the pull, with a later `at` (pull first).
- **Prove it landed** by the tool's own `SEEDED:` line. The places' read is keyed, so `/vault/addr`
  answers 401 to `curl`; that is the gate, not a fault.

## The slip key, the vault's third envelope (F13, 29 Sep 2026)

The slip key in KV `vault-key` is sealed under the same passphrase, and one unlock opens it with the
names and the places. **He mints it once**, in his own terminal: `node tools/seed-vault.mjs
--slip-key`. It is refused unless the passphrase opens the live names vault, and while a key is
already filed (a new one loses every slip sealed to the old). Its one `SEEDED:` line, printed only
once the key, the copy and the Counter's public half have all landed, is the proof. `node tools/pull-vault.mjs --slip-key`
proves the passphrase opens it and copies the ciphertext to the data home's `salt_slipkey.json`. **The agent
never opens that file either.**

## Why the passphrase step is his and stays his

The phone-side rule is that the passphrase never leaves the browser; the laptop-side rule is
the same one wearing gloves: it never enters the agent. A passphrase pasted into chat is a
passphrase in a stored transcript, which is the one place it can never be unsaid.
