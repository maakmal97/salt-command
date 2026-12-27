# Salt Command

**An embeddable edge ordering, pricing and ledger engine with no runtime dependencies, built as a strict-compliance simulation.**

Salt Command demonstrates a complete, mobile-first ordering and ledger platform: one deterministic, auditable, white-label engine for commerce and
the back office, for a company to embed in its own stack.

> **Simulation notice.** All customer names, locations, products, purchases, orders and monetary figures in this repository are **fictional
> simulation data**. The live service is private and used by beta testers only. Every workflow, encryption boundary, access gate and audit
> check is held to production standard, so the code can be judged and embedded as it stands. Parties appear as codes only, and no real name,
> key or password is ever committed, in any form, hashed included.

## Why embed Salt Command

- **One pricing and ledger engine.** Pricing, position and the QR encoder (`engine/`, JavaScript and Rust compiled to WebAssembly) are compiled
  into the master and checked by CI. Nothing outside the master prices anything, so the front office and the back office cannot drift apart.
- **Privacy by design.** The repository and the cloud hold codes. The directory of names stays on the owner's devices and travels only as an
  AES-GCM envelope (`{v, salt, iv, ct}`).
- **No third-party loads at runtime.** Inline CSS and JavaScript, a self-only Content Security Policy, no CDN, and each device's own typeface.
- **White label, three surfaces.** Two Cloudflare Workers with D1, KV and Durable Objects serve:
  - **The Desk (`/desk`):** ledger, inventory cover, pricing and entry, on a phone or a laptop, behind Cloudflare Access and the Worker's own check.
  - **Salt Counter:** the customer's ordering and statement app. It names no product, brand or customer level: a product is a shape.
  - **Salt Admin:** orders, payments, stock and backups for the owner, with a staff page held to its own short list of acts (`stmt/staff.js`).
- **Payments checked twice.** Every road that books money reads what its row can still take (`rowRoom`), and booking it checks again (`payFault`),
  so two payments cannot fill the same room.
- **Accessible on any device.** The Ambient design system, light and dark following the device, text at 4.5:1 or better and tap targets of 44px.

## Architecture

| Layer | What it does | Where |
|---|---|---|
| **Master and Desk** | The whole Desk in one source file, built into `public/desk.html` | `master/`, `public/`, `src/` |
| **Engine** | Pricing, position, QR codes, device detection, sealed backups | `engine/`, `engine-rs/` |
| **Ledger** | The simulated orders and payments: a Durable Object, the Book, is the source; `ledger/book.json` is its daily export | `ledger/`, `src/book.js` |
| **Counter and Admin** | A second Worker for statements, ordering, Salt Admin and staff | `stmt/`, `wrangler.stmt.jsonc` |
| **Design** | Ambient, carried whole, and a thin layer for each surface | `design/`, `tools/designsync.mjs` |
| **Checks** | A gate before every deploy, a sharded suite, and checks proved by mutation | `tools/gate.mjs`, `test/` |

## Quick start

```bash
npm install               # once
npm run build             # master/salt_command.html -> public/desk.html
npm run dev               # build, then a local Worker
npm test                  # the full suite, split across processes, no network
npm run deploy            # build, gate, then deploy the Desk and the Counter
node tools/standing.mjs   # the standing state in seven lines (--offline skips Cloudflare)
```

A new Cloudflare account needs its KV namespace and its own owner-only Access application, with its team and audience in `wrangler.jsonc`,
before the first deploy, or the owner is locked out: [docs/DESK.md](docs/DESK.md), "First-time Cloudflare, and local work".

## Security and releases

- **Secrets stay out.** Vault files, backup keys and signing secrets live outside the repository (`DATA_DIR` in `tools/book.mjs`).
- **The gate and CI refuse** an external asset, a generated file that has drifted from its source, a colour literal outside the design tokens, and
  a local path or a sensitive string in a tracked file.
- **Every release is on record.** Each version is gated, logged in `master/changelog.json`, checked against the live `/rev`, and tested before or
  beside its deploy. Every screen says its version at the bottom right.

## Documentation

| Document | What it holds |
|---|---|
| [CLAUDE.md](CLAUDE.md) | The engineering rules (hard rules 1 to 8) and which check a push needs. Read it before editing anything |
| [MEMORY.md](MEMORY.md) | Workers, endpoints, migrations, switches and known reds, as they stand |
| [docs/DESK.md](docs/DESK.md) | The Desk: pricing, notifications, Access and the way from tap to deploy |
| [docs/STATEMENTS.md](docs/STATEMENTS.md) | Salt Counter and Salt Admin: orders, payments and statements |
| [docs/PRODUCTS.md](docs/PRODUCTS.md) | The products and their marks |
| [docs/DESIGN.md](docs/DESIGN.md) | Ambient, contrast and layout |
| [docs/WORKING.md](docs/WORKING.md) | Landing, the suite, sessions, and instruments that lie |
| [docs/BACKUP.md](docs/BACKUP.md) | The sealed backups and the drill that opens one |
| [docs/CLOUD_FOLD.md](docs/CLOUD_FOLD.md) | The old fold, kept as the way back |
| [docs/TRAPS.md](docs/TRAPS.md) | Known traps, by tool |
